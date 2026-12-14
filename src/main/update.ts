// 检查 GitHub 上有没有新版本，有就把安装包下载下来运行它；三个自动更新的开关和下载结果也记在这边。
import { app, net, powerMonitor } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

// 发版本时把安装包传到这个仓库的 Releases 里
const REPO = 'heronbo111/bwiki-editor';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';
const IDLE_SEC = 10 * 60; // 十分钟没动鼠标键盘才算空闲

export interface UpdateInfo {
  current: string;
  latest: string;
  newer: boolean;
  url: string;
  asset: string | null;
  notes: string;
  packaged: boolean;
}

export interface UpdatePrefs {
  startup: boolean; // 启动时检查新版本
  autoDownload: boolean; // 有新版本自动下载
  idleInstall: boolean; // 空闲时自动安装
}

export interface UpdateView extends UpdatePrefs {
  packaged: boolean;
  lastCheck: string;
  lastResult: string;
  ready: string; // 已经下好、还没装的安装包
}

interface Stored extends UpdatePrefs {
  lastCheck: string;
  lastResult: string;
  ready: string;
}

type Notify = (view: UpdateView, info: UpdateInfo | null) => void;

function file(): string {
  return path.join(app.getPath('userData'), 'update.json');
}

function read(): Stored {
  let raw: Partial<Stored> = {};
  try {
    raw = JSON.parse(fs.readFileSync(file(), 'utf8'));
  } catch {
    // 第一次跑还没有这个文件
  }
  const text = (v: unknown): string => (typeof v === 'string' ? v : '');
  return {
    startup: raw.startup !== false,
    autoDownload: raw.autoDownload !== false,
    idleInstall: raw.idleInstall === true,
    lastCheck: text(raw.lastCheck),
    lastResult: text(raw.lastResult),
    ready: text(raw.ready) && fs.existsSync(text(raw.ready)) ? text(raw.ready) : '',
  };
}

function write(s: Stored): void {
  fs.writeFileSync(file(), JSON.stringify(s, null, 1));
}

export function view(): UpdateView {
  const s = read();
  return {
    startup: s.startup,
    autoDownload: s.autoDownload,
    idleInstall: s.idleInstall,
    packaged: app.isPackaged,
    lastCheck: s.lastCheck,
    lastResult: s.lastResult,
    ready: s.ready,
  };
}

export function setPrefs(prefs: Partial<UpdatePrefs>): UpdateView {
  const s = read();
  if (typeof prefs.startup === 'boolean') s.startup = prefs.startup;
  if (typeof prefs.autoDownload === 'boolean') s.autoDownload = prefs.autoDownload;
  if (typeof prefs.idleInstall === 'boolean') s.idleInstall = prefs.idleInstall;
  write(s);
  if (s.ready && s.idleInstall) watchIdle();
  return view();
}

function parts(version: string): number[] {
  return version.replace(/^v/i, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
}

// a 比 b 新就返回真
function newerThan(a: string, b: string): boolean {
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d < 0;
  }
  return false;
}

export async function check(repo = REPO): Promise<UpdateInfo> {
  const s = read();
  s.lastCheck = new Date().toISOString();
  try {
    const res = await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': UA },
    });
    if (res.status === 404) throw new Error('还没有发布过版本');
    if (!res.ok) throw new Error(`GitHub 返回了 ${res.status}`);
    const d = (await res.json()) as any;
    const latest = String(d.tag_name ?? '').replace(/^v/i, '');
    const asset = (d.assets ?? []).find((a: any) => /\.exe$/i.test(a.name));
    const info: UpdateInfo = {
      current: app.getVersion(),
      latest,
      newer: newerThan(app.getVersion(), latest),
      url: String(d.html_url ?? ''),
      asset: asset?.browser_download_url ?? null,
      notes: String(d.body ?? ''),
      packaged: app.isPackaged,
    };
    s.lastResult = info.newer ? `有新版本 ${latest}` : `已经是最新版（${info.current}）`;
    if (!info.newer) s.ready = '';
    return info;
  } catch (e) {
    s.lastResult = e instanceof Error ? e.message : String(e);
    throw e;
  } finally {
    write(s);
  }
}

export async function download(url: string): Promise<string> {
  // 只认 GitHub 上的安装包，别的地址不碰
  if (!/^https:\/\/(github\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)\//.test(url)) {
    throw new Error('这个地址不是 GitHub 上的安装包');
  }
  const res = await net.fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`安装包没下下来（${res.status}）`);
  const target = path.join(app.getPath('temp'), 'bwiki-editor-setup.exe');
  await fsp.writeFile(target, Buffer.from(await res.arrayBuffer()));
  const s = read();
  s.ready = target;
  write(s);
  return target;
}

// 安装包自己会装到原来的位置，装完把现在的软件关掉
export function install(onError: (message: string) => void): void {
  const s = read();
  if (!s.ready) throw new Error('还没有下载好的安装包');
  const target = s.ready;
  s.ready = '';
  write(s);
  const child = spawn(target, ['/S'], { detached: true, stdio: 'ignore' });
  child.once('spawn', () => app.quit());
  child.once('error', (e) => {
    const now = read();
    now.lastResult = `安装包打不开：${e.message}`;
    write(now);
    onError(now.lastResult);
  });
  child.unref();
}

let idleTimer: NodeJS.Timeout | null = null;

function stopIdle(): void {
  if (idleTimer) clearInterval(idleTimer);
  idleTimer = null;
}

// 每分钟看一眼：十分钟没人动鼠标键盘，就把下好的安装包装上
function watchIdle(): void {
  if (idleTimer) return;
  idleTimer = setInterval(() => {
    const s = read();
    if (!s.idleInstall || !s.ready) {
      stopIdle();
      return;
    }
    if (powerMonitor.getSystemIdleTime() < IDLE_SEC) return;
    stopIdle();
    try {
      install(() => undefined);
    } catch {
      // 安装包不见了或者没下好：不再等
    }
  }, 60_000);
}

// 启动时查一次：有新版就按开关自动下载，装好了等空闲了自己装
export async function startup(notify: Notify): Promise<void> {
  const s = read();
  if (s.ready && s.idleInstall) watchIdle();
  if (!s.startup) return;
  let info: UpdateInfo;
  try {
    info = await check();
  } catch {
    notify(view(), null);
    return;
  }
  if (!info.newer) {
    notify(view(), null);
    return;
  }
  const { autoDownload, idleInstall } = read();
  if (!autoDownload || !info.packaged || !info.asset) {
    notify(view(), info);
    return;
  }
  notify(view(), info);
  try {
    await download(info.asset);
  } catch {
    notify(view(), info);
    return;
  }
  notify(view(), info);
  if (idleInstall) watchIdle();
}
