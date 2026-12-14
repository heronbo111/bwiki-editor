// 页面和主进程之间的桥：页面只能调这里列出来的几件事。
import { contextBridge, ipcRenderer } from 'electron';

interface Reply {
  ok: boolean;
  data?: unknown;
  message?: string;
}

// 提交成功带回新版本号；页面被别人先改了带回 conflict
type EditResult = { revid: number } | { conflict: true };

interface ImageFile {
  name: string;
  bytes: Uint8Array;
}

async function invoke<T>(name: string, ...args: unknown[]): Promise<T> {
  const reply = (await ipcRenderer.invoke(name, ...args)) as Reply;
  if (!reply?.ok) throw new Error(reply?.message ?? '操作没成功');
  return reply.data as T;
}

contextBridge.exposeInMainWorld('bwiki', {
  version: () => invoke<string>('bwiki:version'),
  account: () => invoke('bwiki:account'),
  loginPassword: (username: string, password: string) => invoke('bwiki:login-password', username, password),
  loginCookie: (cookie: string) => invoke('bwiki:login-cookie', cookie),
  loginWindow: () => invoke('bwiki:login-window'),
  logout: () => invoke('bwiki:logout'),
  pages: () => invoke('bwiki:pages'),
  revs: () => invoke('bwiki:revs'),
  encore: () => invoke('bwiki:encore'),
  lists: () => invoke('bwiki:lists'),
  kuro: () => invoke('bwiki:kuro'),
  next: (kuro?: unknown) => invoke('bwiki:next', kuro),
  nextRefresh: (kuro?: unknown) => invoke('bwiki:next-refresh', kuro),
  nextSet: (kind: string, input: unknown) => invoke('bwiki:next-set', kind, input),
  nextClear: (kind: string) => invoke('bwiki:next-clear', kind),
  poolImages: (input: unknown) =>
    invoke<{ role: Record<string, string>; weapon: Record<string, string> }>('bwiki:pool-images', input),
  wallpaperRefresh: (have: string[]) =>
    invoke<{ items: { id: string; name: string; src: string; addedAt: string }[]; added: string[]; checked: boolean }>(
      'bwiki:wallpaper-refresh',
      have,
    ),
  wallpaperRemove: (id: string) =>
    invoke<{ id: string; name: string; src: string; addedAt: string }[]>('bwiki:wallpaper-remove', id),
  poolText: (input: unknown) => invoke<string>('bwiki:pool-text', input),
  permText: (input: unknown) => invoke<string>('bwiki:perm-text', input),
  aion: (text: string) => invoke('bwiki:aion', text),
  calText: (text: string) => invoke('bwiki:cal-text', text),
  autoGet: (me?: string) => invoke('bwiki:auto-get', me),
  autoSet: (on: boolean) => invoke('bwiki:auto-set', on),
  autoRun: () => invoke('bwiki:auto-run'),
  onAuto: (fn: (report: { at: string; dryRun: boolean; lines: string[] }) => void) => {
    ipcRenderer.on('bwiki:auto-event', (_event, report) => fn(report));
  },
  win: (action: string) => invoke<{ fullscreen: boolean; maximized: boolean }>('bwiki:win', action),
  onWinState: (fn: (state: { fullscreen: boolean; maximized: boolean }) => void) => {
    ipcRenderer.on('bwiki:win-state', (_event, state) => fn(state));
  },
  edit: (input: { title: string; text: string; baserevid: number; summary: string }) =>
    invoke<EditResult>('bwiki:edit', input),
  compare: (fromrev: number, torev: number) => invoke('bwiki:compare', fromrev, torev),
  codexList: (kind: 'category' | 'prefix', name: string) => invoke<string[]>('bwiki:codex-list', kind, name),
  page: (title: string) =>
    invoke<{ title: string; revid: number; text: string; time: string; user: string }>('bwiki:page', title),
  images: (titles: string[]) =>
    invoke<Record<string, { url: string; thumb: string }>>('bwiki:images', titles),
  pickImage: () => invoke<ImageFile | null>('bwiki:pick-image'),
  fetchImage: (url: string) => invoke<ImageFile>('bwiki:fetch-image', url),
  upload: (name: string, bytes: Uint8Array, overwrite: boolean) =>
    invoke<{ filename: string; url: string }>('bwiki:upload', name, bytes, overwrite),
  checkUpdate: () => invoke('bwiki:update-check'),
  downloadUpdate: (url: string) => invoke<string>('bwiki:update-download', url),
  installUpdate: () => invoke<void>('bwiki:update-install'),
  updateGet: () =>
    invoke<{
      startup: boolean;
      autoDownload: boolean;
      idleInstall: boolean;
      packaged: boolean;
      lastCheck: string;
      lastResult: string;
      ready: string;
    }>('bwiki:update-get'),
  updateSet: (prefs: { startup?: boolean; autoDownload?: boolean; idleInstall?: boolean }) =>
    invoke<{
      startup: boolean;
      autoDownload: boolean;
      idleInstall: boolean;
      packaged: boolean;
      lastCheck: string;
      lastResult: string;
      ready: string;
    }>('bwiki:update-set', prefs),
  onUpdate: (
    fn: (event: {
      view: {
        startup: boolean;
        autoDownload: boolean;
        idleInstall: boolean;
        packaged: boolean;
        lastCheck: string;
        lastResult: string;
        ready: string;
      };
      info: {
        current: string;
        latest: string;
        newer: boolean;
        url: string;
        asset: string | null;
        notes: string;
        packaged: boolean;
      } | null;
    }) => void,
  ) => {
    ipcRenderer.on('bwiki:update-event', (_event, payload) => fn(payload));
  },
});
