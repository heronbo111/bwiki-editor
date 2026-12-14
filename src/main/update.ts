// 检查 GitHub 上有没有新版本，有就把安装包下载下来运行它。
import { app, net } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

// 发版本时把安装包传到这个仓库的 Releases 里
const REPO = 'heronbo111/bwiki-editor';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';

export interface UpdateInfo {
  current: string;
  latest: string;
  newer: boolean;
  url: string;
  asset: string | null;
  notes: string;
  packaged: boolean;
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
  const res = await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': UA },
  });
  if (res.status === 404) throw new Error('还没有发布过版本');
  if (!res.ok) throw new Error(`GitHub 返回了 ${res.status}`);
  const d = (await res.json()) as any;
  const latest = String(d.tag_name ?? '').replace(/^v/i, '');
  const asset = (d.assets ?? []).find((a: any) => /\.exe$/i.test(a.name));
  return {
    current: app.getVersion(),
    latest,
    newer: newerThan(app.getVersion(), latest),
    url: String(d.html_url ?? ''),
    asset: asset?.browser_download_url ?? null,
    notes: String(d.body ?? ''),
    packaged: app.isPackaged,
  };
}

export async function download(url: string): Promise<string> {
  const res = await net.fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`安装包没下下来（${res.status}）`);
  const file = path.join(app.getPath('temp'), 'bwiki-editor-setup.exe');
  await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

// 安装包自己会装到原来的位置，装完把现在的软件关掉
export function install(file: string): void {
  const child = spawn(file, ['/S'], { detached: true, stdio: 'ignore' });
  child.unref();
  app.quit();
}
