// 开发时用：把软件起起来，通过软件自带的调试通道看页面。只给 tools 目录下的脚本用，不进应用代码。
import { spawn, spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 等线上数据读完、页面画完
const READY =
  "typeof LIVE!=='undefined'&&!!LIVE.version&&document.querySelectorAll('#view-dash .tile').length===4&&!document.getElementById('scan').classList.contains('on')";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  const port = 9377;
  let ws = null;
  // 自检用一个单独的临时目录，不跟你正在用的那个窗口抢缓存，也不往里写东西
  const profile = path.join(os.tmpdir(), 'bwiki-selfcheck');
  const child = spawn(
    path.join(root, 'node_modules/electron/dist/electron.exe'),
    ['.', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`],
    { cwd: root, stdio: 'ignore', windowsHide: true },
  );
  const close = () => {
    ws?.close();
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  };

  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(500);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find(
        (t) => t.type === 'page' && t.url.endsWith('bwiki-editor/dist/renderer/index.html'),
      );
    } catch {
      // 软件还没起来
    }
  }
  if (!target) {
    close();
    throw new Error('没等到软件窗口');
  }

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  let seq = 0;
  const pending = new Map();
  const problems = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const p = pending.get(d.id);
      pending.delete(d.id);
      if (d.error) p.reject(new Error(d.error.message));
      else p.resolve(d.result);
      return;
    }
    if (d.method === 'Runtime.exceptionThrown') {
      problems.push('异常：' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text));
    } else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') {
      problems.push('报错：' + d.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    }
    return r.result.value;
  };

  const shot = async (file) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(file, Buffer.from(r.data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');

  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    await sleep(500);
    ready = await ev(READY).catch(() => false);
  }
  return { ev, shot, problems, close, ready };
}
