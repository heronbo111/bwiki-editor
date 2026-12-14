// 主进程：开窗口，把页面要用的读写、登录、取数接到一起。
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import { AION_PAGE, planAion } from './aion';
import * as auto from './auto';
import { CAL_PAGE, planCal } from './calpage';
import { fetchLists, fetchModules } from './encore';
import { fetchImage, readImageFile } from './image';
import { loginWithCookie, loginWithPassword, loginWithWindow, logout, restore } from './identity';
import { fetchPools, type KuroData } from './kuro';
import * as nextpool from './nextpool';
import { fetchNoticePools } from './notice';
import { patchModule } from './permpage';
import { patchPool, type PoolFields, type PoolKind } from './poolpage';
import { fetchPoolImages, type PoolPageInput } from './poolimg';
import * as update from './update';
import * as wallpapers from './wallpapers';
import * as wiki from './wiki';

const PAGES = ['首页/常驻活动', CAL_PAGE, '首页/角色轮换池', '首页/武器轮换池'];
const REVISION_COUNT = 20;

let main: BrowserWindow | null = null;
let restored: Promise<unknown> = Promise.resolve();

function createWindow(): void {
  main = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    frame: false, // 系统标题栏不要，最小化、全屏、关闭放在页面右上角
    backgroundColor: '#0b0d12',
    autoHideMenuBar: true,
    title: 'BWiki 编辑器',
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  // 窗口大小状态变了就告诉页面，中间那个按钮换图标
  const pushWin = (): void => {
    main?.webContents.send('bwiki:win-state', winState());
  };
  main.on('enter-full-screen', pushWin);
  main.on('leave-full-screen', pushWin);
  main.on('maximize', pushWin);
  main.on('unmaximize', pushWin);
  // 页面里点「去 BWiki 看」这类链接，交给系统默认的浏览器打开
  main.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\/(wiki\.biligame\.com|github\.com)\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  void main.loadFile(path.join(__dirname, '../renderer/index.html'));
  // 页面加载完再查更新：这时页面已经能收到结果了
  main.webContents.once('did-finish-load', () => {
    void update.startup(updateReport);
  });
}

type Reply = { ok: true; data: unknown } | { ok: false; message: string };

function winState(): { fullscreen: boolean; maximized: boolean } {
  return { fullscreen: !!main?.isFullScreen(), maximized: !!main?.isMaximized() };
}

// 出了错也照常回话，页面那边自己拿 message 提示
function handle(name: string, job: (...args: any[]) => Promise<unknown>): void {
  ipcMain.handle(name, async (_event, ...args: any[]) => {
    try {
      return { ok: true, data: await job(...args) } as Reply;
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) } as Reply;
    }
  });
}

function register(): void {
  handle('bwiki:version', async () => app.getVersion());
  handle('bwiki:account', async () => {
    await restored;
    return wiki.account();
  });
  handle('bwiki:login-password', (username: string, password: string) =>
    loginWithPassword(username, password),
  );
  handle('bwiki:login-cookie', (cookie: string) => loginWithCookie(cookie));
  handle('bwiki:login-window', async () => loginWithWindow(main!));
  handle('bwiki:logout', () => logout());
  // 对外四页和 Aion 配置页的正文一个请求读回来，顺带把登录账号带回来
  handle('bwiki:pages', async () => {
    const [all, account] = await Promise.all([
      wiki.readPages([...PAGES, AION_PAGE]),
      wiki.account(),
    ]);
    return { pages: Object.fromEntries(PAGES.map((t) => [t, all[t]])), aionPage: all[AION_PAGE], account };
  });
  // 修订记录一页一个请求，排在正文后面慢慢补，不让开头的读取等它
  handle('bwiki:revs', async () => {
    const out: Record<string, wiki.Revision[]> = {};
    await Promise.all(PAGES.map(async (t) => (out[t] = await wiki.readRevisions(t, REVISION_COUNT))));
    return out;
  });
  handle('bwiki:encore', () => fetchModules());
  handle('bwiki:lists', () => fetchLists());
  handle('bwiki:kuro', () => fetchPools());
  // 下一期预存：页面把刚读到的库街区数据带过来，收拾预存时要用
  handle('bwiki:next', (kuro?: KuroData | null) => nextpool.refresh(kuro));
  handle('bwiki:next-refresh', async (kuro?: KuroData | null) => {
    await fetchNoticePools(true);
    return nextpool.refresh(kuro);
  });
  handle('bwiki:next-set', async (kind: PoolKind, input: nextpool.NextInput) => nextpool.set(kind, input));
  handle('bwiki:next-clear', async (kind: PoolKind) => nextpool.clear(kind));
  handle('bwiki:pool-images', (input: Record<PoolKind, PoolPageInput>) => fetchPoolImages(input));
  // have 是自带壁纸里的角色名：这些角色已经有了，不再收同一个人的图
  handle('bwiki:wallpaper-refresh', (have?: unknown) =>
    wallpapers.refresh(Array.isArray(have) ? have.filter((x) => typeof x === 'string') : []),
  );
  handle('bwiki:wallpaper-remove', async (id: string) => wallpapers.remove(id));
  handle('bwiki:pool-text', async (input: { kind: PoolKind; text: string; fields: PoolFields }) =>
    patchPool(input.text, input.kind, input.fields),
  );
  handle('bwiki:perm-text', async (input: { name: string; text: string; fields: Record<string, string> }) =>
    patchModule(input.text, input.name, input.fields),
  );
  handle('bwiki:aion', async (text: string) => {
    const kuro = await fetchPools();
    return { plan: await planAion(text, kuro) };
  });
  handle('bwiki:cal-text', async (text: string) => planCal(text, await fetchPools()));
  handle('bwiki:auto-get', (me?: string) => auto.view(me));
  handle('bwiki:auto-set', (on: boolean) => auto.setEnabled(on));
  handle('bwiki:auto-run', () => auto.run(true));
  // 页面右上角那三个窗口按钮：最小化、全屏/窗口化、关闭；顶栏双击是最大化；state 只读状态
  handle('bwiki:win', async (action: string) => {
    if (main && action !== 'state') {
      if (action === 'min') main.minimize();
      else if (action === 'full') main.setFullScreen(!main.isFullScreen());
      else if (action === 'max') main.isMaximized() ? main.unmaximize() : main.maximize();
      else if (action === 'close') main.close();
    }
    return winState();
  });
  handle('bwiki:edit', async (input: wiki.EditInput) => {
    let result: { revid: number };
    try {
      result = await wiki.edit(input);
    } catch (e) {
      // 页面被别人先改了：不算出错，回页面一声就行
      if (e instanceof wiki.WikiError && e.code === 'editconflict') return { conflict: true };
      throw e;
    }
    await wiki.purge([input.title]).catch(() => undefined);
    return result;
  });
  handle('bwiki:compare', (fromrev: number, torev: number) => wiki.compare(fromrev, torev));
  handle('bwiki:codex-list', (kind: 'category' | 'prefix', name: string) =>
    kind === 'category' ? wiki.categoryPages(name) : wiki.prefixPages(name),
  );
  handle('bwiki:page', (title: string) => wiki.readPage(title, 0));
  handle('bwiki:images', (titles: string[]) => wiki.imageInfo(titles));
  handle('bwiki:pick-image', async () => {
    const picked = await dialog.showOpenDialog(main!, {
      properties: ['openFile'],
      filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
    });
    return picked.canceled || !picked.filePaths[0] ? null : readImageFile(picked.filePaths[0]);
  });
  handle('bwiki:fetch-image', (url: string) => fetchImage(url));
  handle('bwiki:upload', (name: string, bytes: Uint8Array, overwrite: boolean) =>
    wiki.upload(name, bytes, overwrite),
  );
  handle('bwiki:update-check', () => update.check());
  handle('bwiki:update-download', (url: string) => update.download(url));
  handle('bwiki:update-get', async () => update.view());
  handle('bwiki:update-set', async (prefs: update.UpdatePrefs) => update.setPrefs(prefs));
  handle('bwiki:update-install', async () => {
    update.install((message) => updateReport({ ...update.view(), lastResult: message }));
  });
}

// 自动更新查完、下载完，或者安装包打不开，都告诉页面一声
function updateReport(view: update.UpdateView, info: update.UpdateInfo | null = null): void {
  main?.webContents.send('bwiki:update-event', { view, info });
}

// 无人值守查完一遍，把结果告诉页面
function report(r: auto.AutoReport): void {
  main?.webContents.send('bwiki:auto-event', r);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!main) return;
    if (main.isMinimized()) main.restore();
    main.focus();
  });
  app.whenReady().then(() => {
    register();
    createWindow();
    restored = restore();
    auto.start(report);
  });
  app.on('window-all-closed', () => app.quit());
}
