
interface Account {
  id: number;
  name: string;
  groups: string[];
}

interface Revision {
  revid: number;
  time: string;
  user: string;
  comment: string;
}

interface PageData {
  title: string;
  revid: number;
  text: string;
  time: string;
  user: string;
  revisions: Revision[];
}

interface EditInput {
  title: string;
  text: string;
  baserevid: number;
  summary: string;
}

type EditResult = { revid: number } | { conflict: true };

interface PoolPeriod {
  start: string;
  end: string;
  pools: { title: string; five: string }[];
  four: string[];
  ended: boolean;
}

interface KuroData {
  role: PoolPeriod | null;
  weapon: PoolPeriod | null;
  activities: { title: string; start: string; end: string }[];
  warnings: string[];
  fetchedAt: string;
}

// 下一期卡池的预存：来源是官方公告或手动填
interface NextView {
  role: PoolPeriod | null;
  weapon: PoolPeriod | null;
  source: Record<'role' | 'weapon', 'notice' | 'manual' | ''>;
  savedAt: Record<'role' | 'weapon', string>;
  warnings: string[];
  checked: boolean;
}

type NextPools = Omit<NextView, 'warnings' | 'checked'>;

interface NextInput {
  start: string;
  end: string;
  pools: { title: string; five: string }[];
  four: string[];
}

// 卡池页上实际在用的头像：名字 → 图片地址
interface PoolImages {
  role: Record<string, string>;
  weapon: Record<string, string>;
}

interface PoolPageInput {
  revid: number;
  text: string;
}

interface Wallpaper {
  id: string;
  name: string;
  src: string;
  addedAt: string;
}

interface WallpaperRefresh {
  items: Wallpaper[];
  added: string[];
  checked: boolean;
}

interface PoolFields {
  start: string;
  end: string;
  pools: { name: string; five: string }[];
  four: string[];
}

interface AionRow {
  label: string;
  on: string;
  src: string;
  same: boolean;
  keep?: boolean;
}

interface AionPlan {
  status: 'same' | 'ready' | 'missing' | 'blocked' | 'unreadable';
  expired: boolean;
  rows: AionRow[];
  missing: string[];
  notes: string[];
  hints: string[];
  summary: string;
  newText: string;
}

interface AionData {
  plan: AionPlan;
}

interface CalRow {
  title: string;
  state: 'same' | 'time' | 'add' | 'skip';
  on: string;
  src: string;
}

interface CalPlan {
  status: 'same' | 'ready' | 'unreadable';
  rows: CalRow[];
  note: string;
  summary: string;
  newText: string;
}

interface AutoView {
  state: { enabled: boolean; owner: string; lastCheck: string; lastResult: string; log: string[] };
  allowed: boolean;
  me: string;
}

interface AutoReport {
  at: string;
  dryRun: boolean;
  lines: string[];
}

interface LoadResult {
  pages: Record<string, PageData>;
  aionPage: PageData;
  encore: { modules: Record<string, Record<string, string>>; warnings: string[] };
  lists: { roles: [string, number, string | number][]; weapons: [string, number, string | number][] };
  account: Account | null;
  kuro: KuroData;
  next: NextView;
  aion: AionData | null;
  aionError: string;
  auto: AutoView | null;
  cal?: CalPlan | null;
  poolImg?: PoolImages;
}

interface ImageFile {
  name: string;
  bytes: Uint8Array;
}

interface UpdateInfo {
  current: string;
  latest: string;
  newer: boolean;
  url: string;
  asset: string | null;
  notes: string;
  packaged: boolean;
}

interface UpdatePrefs {
  startup: boolean;
  autoDownload: boolean;
  idleInstall: boolean;
}

interface UpdateView extends UpdatePrefs {
  packaged: boolean;
  lastCheck: string;
  lastResult: string;
  ready: string;
}

// 主进程那边自动更新有了动静：查完了、下好了，或者安装包打不开
interface UpdateEvent {
  view: UpdateView;
  info: UpdateInfo | null;
}

interface WinState {
  fullscreen: boolean;
  maximized: boolean;
}

interface Bridge {
  version(): Promise<string>;
  account(): Promise<Account | null>;
  loginPassword(username: string, password: string): Promise<Account>;
  loginCookie(cookie: string): Promise<Account>;
  loginWindow(): Promise<Account>;
  logout(): Promise<void>;
  pages(): Promise<{ pages: Record<string, PageData>; aionPage: PageData; account: Account | null }>;
  revs(): Promise<Record<string, Revision[]>>;
  encore(): Promise<LoadResult['encore']>;
  lists(): Promise<LoadResult['lists']>;
  kuro(): Promise<KuroData>;
  next(kuro?: KuroData | null): Promise<NextView>;
  nextRefresh(kuro?: KuroData | null): Promise<NextView>;
  nextSet(kind: string, input: NextInput): Promise<NextPools>;
  nextClear(kind: string): Promise<NextPools>;
  poolImages(input: { role: PoolPageInput; weapon: PoolPageInput }): Promise<PoolImages>;
  wallpaperRefresh(have: string[]): Promise<WallpaperRefresh>;
  wallpaperRemove(id: string): Promise<Wallpaper[]>;
  poolText(input: { kind: string; text: string; fields: PoolFields }): Promise<string>;
  permText(input: { name: string; text: string; fields: Record<string, string> }): Promise<string>;
  aion(text: string): Promise<AionData>;
  calText(text: string): Promise<CalPlan>;
  autoGet(me?: string): Promise<AutoView>;
  autoSet(on: boolean): Promise<AutoView>;
  autoRun(): Promise<AutoReport>;
  onAuto(fn: (report: AutoReport) => void): void;
  win(action: string): Promise<WinState>;
  onWinState(fn: (state: WinState) => void): void;
  edit(input: EditInput): Promise<EditResult>;
  compare(fromrev: number, torev: number): Promise<unknown>;
  codexList(kind: 'category' | 'prefix', name: string): Promise<string[]>;
  page(title: string): Promise<PageData>;
  images(titles: string[]): Promise<Record<string, { url: string; thumb: string }>>;
  pickImage(): Promise<ImageFile | null>;
  fetchImage(url: string): Promise<ImageFile>;
  upload(name: string, bytes: Uint8Array, overwrite: boolean): Promise<{ filename: string; url: string }>;
  checkUpdate(): Promise<UpdateInfo>;
  downloadUpdate(url: string): Promise<string>;
  installUpdate(): Promise<void>;
  updateGet(): Promise<UpdateView>;
  updateSet(prefs: Partial<UpdatePrefs>): Promise<UpdateView>;
  onUpdate(fn: (event: UpdateEvent) => void): void;
}

type Method = 'bot' | 'win' | 'cookie';

interface Live {
  account: Account | null;
  version: string;
  method: Method;
  loadAll(): Promise<LoadResult>;
  revs(): Promise<Record<string, Revision[]>>;
  edit(input: EditInput): Promise<EditResult>;
  accountPanel(): string;
  openLogin(): void;
  showAccount(me: Account | null): void;
  poolImages(input: { role: PoolPageInput; weapon: PoolPageInput }): Promise<PoolImages>;
  wallpaperRefresh(have: string[]): Promise<WallpaperRefresh>;
  wallpaperRemove(id: string): Promise<Wallpaper[]>;
  poolText(kind: string, text: string, fields: PoolFields): Promise<string>;
  permText(name: string, text: string, fields: Record<string, string>): Promise<string>;
  updateGet(): Promise<UpdateView>;
  updateSet(prefs: Partial<UpdatePrefs>): Promise<UpdateView>;
  onUpdate(fn: (event: UpdateEvent) => void): void;
  next(kuro?: KuroData | null): Promise<NextView>;
  nextRefresh(kuro?: KuroData | null): Promise<NextView>;
  nextSet(kind: string, input: NextInput): Promise<NextPools>;
  nextClear(kind: string): Promise<NextPools>;
  aion(text: string): Promise<AionData>;
  calText(text: string): Promise<CalPlan>;
  autoGet(me?: string): Promise<AutoView>;
  autoSet(on: boolean): Promise<AutoView>;
  autoRun(): Promise<AutoReport>;
  onAuto(fn: (report: AutoReport) => void): void;
  win(action: string): Promise<WinState>;
  onWinState(fn: (state: WinState) => void): void;
}

declare global {
  interface Window {
    bwiki: Bridge;
    LIVE: Live;
  }
}

declare function esc(value: unknown): string;
declare function toast(message: string): void;
declare function renderSet(): void;
declare function go(view: string): void;
declare function openModal(html: string, narrow?: boolean): void;
declare function closeModal(): void;

const bwiki = window.bwiki;

// 已经下好、还没装的安装包
let upReady = '';

const METHODS: [Method, string][] = [
  ['bot', '机器人密码'],
  ['win', '登录小窗'],
];
const BOT_PAGE = 'https://wiki.biligame.com/wutheringwaves/index.php?title=Special:BotPasswords';

const LIVE: Live = {
  account: null,
  version: '',
  method: 'bot',
  loadAll,
  revs: () => bwiki.revs(),
  edit: (input) => bwiki.edit(input),
  accountPanel,
  openLogin: loginDialog,
  showAccount,
  poolText: (kind, text, fields) => bwiki.poolText({ kind, text, fields }),
  permText: (name, text, fields) => bwiki.permText({ name, text, fields }),
  next: (kuro) => bwiki.next(kuro),
  nextRefresh: (kuro) => bwiki.nextRefresh(kuro),
  nextSet: (kind, input) => bwiki.nextSet(kind, input),
  nextClear: (kind) => bwiki.nextClear(kind),
  poolImages: (input) => bwiki.poolImages(input),
  wallpaperRefresh: (have) => bwiki.wallpaperRefresh(have),
  wallpaperRemove: (id) => bwiki.wallpaperRemove(id),
  updateGet: () => bwiki.updateGet(),
  updateSet: (prefs) => bwiki.updateSet(prefs),
  onUpdate: (fn) => bwiki.onUpdate(fn),
  aion: (text) => bwiki.aion(text),
  calText: (text) => bwiki.calText(text),
  autoGet: (me) => bwiki.autoGet(me),
  autoSet: (on) => bwiki.autoSet(on),
  autoRun: () => bwiki.autoRun(),
  onAuto: (fn) => bwiki.onAuto(fn),
  win: (action) => bwiki.win(action),
  onWinState: (fn) => bwiki.onWinState(fn),
};
window.LIVE = LIVE;

function value(id: string): string {
  return (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? '';
}

function setAccount(me: Account | null): void {
  LIVE.account = me;
  // 登录账号变了：设置页的无人值守开关能不能用也跟着变
  window.dispatchEvent(new CustomEvent('bwiki:account'));
  showAccount(me);
}

// 只把登录状态摆到顶栏上，不惊动别的
function showAccount(me: Account | null): void {
  LIVE.account = me;
  const chip = document.getElementById('accChip');
  if (!chip) return;
  chip.classList.toggle('ok', !!me);
  chip.dataset.live = me ? 'goSet' : 'openLogin';
  chip.lastElementChild!.textContent = me ? `已登录 · ${me.name}` : '未登录';
}

async function loadAll(): Promise<LoadResult> {
  const first = bwiki.pages();
  const kuroP = bwiki.kuro().catch((e: Error) => ({
    role: null,
    weapon: null,
    activities: [],
    warnings: [`库街区没取到数据：${e.message}`],
    fetchedAt: '',
  }));
  const [all, encore, lists, version, kuro, auto, next] = await Promise.all([
    first,
    bwiki.encore().catch((e: Error) => ({ modules: {}, warnings: [`常驻活动的数据没取到：${e.message}`] })),
    bwiki.lists().catch(() => ({ roles: [], weapons: [] })),
    bwiki.version(),
    kuroP,
    // 无人值守能不能用要看登录的是谁，等账号读回来再问
    first.then((r) => bwiki.autoGet(r.account?.name ?? '')).catch(() => null),
    // 下一期预存要拿库街区这一期来对，等它读回来再问
    kuroP
      .then((k) => bwiki.next(k))
      .catch((e: Error) => ({
        role: null,
        weapon: null,
        source: { role: '', weapon: '' } as NextView['source'],
        savedAt: { role: '', weapon: '' },
        warnings: [`下一期预存没读到：${e.message}`],
        checked: false,
      })),
  ]);
  // 配置页的比对要用页面正文和库街区数据，两个都齐了再做
  const aion = await bwiki
    .aion(all.aionPage.text)
    .then((v) => ({ v, e: '' }), (e: Error) => ({ v: null, e: e.message }));
  LIVE.version = version;
  const ver = document.querySelector('.ver span');
  if (ver) ver.textContent = `v${version}`;
  setAccount(all.account);
  if (!all.account) {
    // 开机时机器人密码登录排在读页面后面：等它跑完再问一次账号，问到了就把顶栏改成已登录
    void bwiki
      .account()
      .then((me) => {
        if (me && !LIVE.account) setAccount(me);
      })
      .catch(() => undefined);
  }
  return {
    pages: all.pages,
    aionPage: all.aionPage,
    encore,
    lists,
    account: all.account,
    kuro,
    next,
    aion: aion.v,
    aionError: aion.e,
    auto,
  };
}

function accountPanel(): string {
  const me = LIVE.account;
  if (me) {
    return `<div class="panel"><div class="panel-h"><span class="panel-t">登录</span></div><div class="panel-b"><dl class="kv"><dt>账号</dt><dd>${esc(me.name)}</dd><dt>状态</dt><dd><span class="chip ok"><i class="dot"></i><span>已登录</span></span></dd></dl><div class="mt16"><button class="btn sec sm" data-live="logout"><span>退出登录</span></button></div></div></div>`;
  }
  return `<div class="panel"><div class="panel-h"><span class="panel-t">登录</span></div><div class="panel-b"><button class="btn pri sm" data-live="openLogin"><span>登录</span></button></div></div>`;
}

function loginDialog(): void {
  const m = LIVE.method;
  const seg = METHODS.map(
    ([k, t]) =>
      `<span class="seg-it${m === k ? ' on' : ''}" data-live="method" data-m="${k}"><span>${t}</span></span>`,
  ).join('');
  const paste = `<button class="linkbtn" data-live="method" data-m="cookie"><span>已经有登录信息？直接粘贴</span></button>`;
  let body: string;
  let foot: string;
  if (m === 'bot') {
    body = `<ol class="lg-steps"><li><span>去 BWiki 的机器人密码页，点「创建」，起个名字，权限勾上编辑页面、新建页面、上传文件这几项。</span><a class="btn sec sm lk" href="${BOT_PAGE}" target="_blank" rel="noopener"><span>去机器人密码页</span></a></li><li><span>把「用户名@机器人名」和生成的那串密码填在下面。</span></li></ol>
      <div class="row g2f"><label class="field"><span>用户名</span><input class="inp" id="lg-name" placeholder="用户名@机器人名" autocomplete="off" spellcheck="false"></label><label class="field"><span>机器人密码</span><input class="inp" id="lg-pass" type="password" autocomplete="off"></label></div>`;
    foot = `<span class="dlg-stat">${paste}</span><button class="btn ghost" data-live="closeDlg"><span>取消</span></button><button class="btn pri" data-live="loginBot"><span>登录</span></button>`;
  } else if (m === 'win') {
    body = `<p class="lg-tip">点下面的按钮，应用里会开一个小窗，BWiki 自己的登录框会弹出来，密码登录或短信登录都行。登录完小窗自己关掉。</p><button class="btn pri" data-live="loginWin"><span>打开登录小窗</span></button>`;
    foot = `<span class="dlg-stat">${paste}</span><button class="btn ghost" data-live="closeDlg"><span>取消</span></button>`;
  } else {
    body = `<label class="field"><span>浏览器里的登录信息</span><textarea class="inp area" id="lg-cookie" rows="3" placeholder="SESSDATA=…; gamecenter_wiki__session=…" spellcheck="false"></textarea></label>`;
    foot = `<span class="dlg-stat"><button class="linkbtn" data-live="method" data-m="bot"><span>返回</span></button></span><button class="btn ghost" data-live="closeDlg"><span>取消</span></button><button class="btn pri" data-live="loginCookie"><span>登录</span></button>`;
  }
  openModal(
    `<div class="dlg-h"><span class="dlg-t">登录</span><button class="xbtn" data-live="closeDlg"><i class="ico i-close"></i></button></div><div class="dlg-b lg"><div class="seg lg-seg">${seg}</div>${body}<p class="lg-msg" id="lg-msg"></p></div><div class="dlg-f">${foot}</div>`,
    true,
  );
  document.querySelector<HTMLElement>('#dlg .lg input,#dlg .lg textarea')?.focus();
}

async function login(job: () => Promise<Account>): Promise<void> {
  const btn = document.querySelector<HTMLButtonElement>('#dlg .dlg-f .btn.pri');
  const msg = document.getElementById('lg-msg');
  if (btn) btn.disabled = true;
  if (msg) msg.textContent = '正在登录…';
  try {
    const me = await job();
    closeModal();
    setAccount(me);
    toast(`登录成功：${me.name}`);
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e);
    const m = document.getElementById('lg-msg');
    if (m) {
      m.textContent = text;
      m.classList.add('bad');
    }
    toast(text);
  } finally {
    if (btn) btn.disabled = false;
    renderSet();
  }
}

function logout(): Promise<void> {
  return bwiki
    .logout()
    .then(() => {
      setAccount(null);
      toast('已退出登录');
    })
    .catch((e: Error) => toast(e.message))
    .finally(renderSet);
}

function updateDialog(body: string, foot: string): void {
  openModal(
    `<div class="dlg-h"><span class="dlg-t">检查更新</span><button class="xbtn" data-live="closeDlg"><i class="ico i-close"></i></button></div><div class="dlg-b lg"><p class="lg-tip" id="up-msg">${body}</p></div><div class="dlg-f">${foot}</div>`,
    true,
  );
}

function upMsg(text: string, bad = false): void {
  const m = document.getElementById('up-msg');
  if (!m) return;
  m.textContent = text;
  m.classList.toggle('bad', bad);
}

// 设置页的自动更新面板听到动静自己重画；没带状态来就重新问一遍
function pushUpdate(view: UpdateView | null): void {
  if (view) upReady = view.ready;
  window.dispatchEvent(new CustomEvent('bwiki:update', { detail: view }));
}

// 有新版本：能装就给「下载并安装」，装不了就给下载页的链接
function showNewVersion(info: UpdateInfo): void {
  const foot =
    info.packaged && info.asset
      ? `<button class="btn ghost" data-live="closeDlg"><span>以后再说</span></button><button class="btn pri" data-live="installUpdate" data-url="${esc(info.asset)}"><i class="ico i-download"></i><span>下载并安装</span></button>`
      : `<button class="btn ghost" data-live="closeDlg"><span>关闭</span></button><a class="btn pri lk" href="${esc(info.url)}" target="_blank" rel="noopener"><span>去下载页</span></a>`;
  updateDialog(`检测完毕：有新版本 ${info.latest}，现在用的是 ${info.current}。`, foot);
}

// 安装包已经下好：现在装，还是等空闲了自己装
function showReady(latest: string): void {
  updateDialog(
    `新版本 ${latest} 已经下好了。现在安装会关掉软件，装完自己重新打开。`,
    '<button class="btn ghost" data-live="closeDlg"><span>以后再说</span></button><button class="btn pri" data-live="installReady"><span>现在安装</span></button>',
  );
}

async function checkUpdate(): Promise<void> {
  updateDialog('正在检查有没有新版本…', '<button class="btn ghost" data-live="closeDlg"><span>取消</span></button>');
  const done = '<button class="btn pri" data-live="closeDlg"><span>知道了</span></button>';
  try {
    const info = await bwiki.checkUpdate();
    if (!info.newer) updateDialog(`检测完毕：现在用的 ${info.current} 就是最新版。`, done);
    else showNewVersion(info);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    // 查完了、只是网上还没有版本，也算检测完毕
    updateDialog(why === '还没有发布过新版本' ? `检测完毕：${why}。` : `没查成：${why}`, done);
  } finally {
    pushUpdate(null);
  }
}

async function installUpdate(url: string): Promise<void> {
  upMsg('正在下载新版本，下完会自己装上并重启…');
  try {
    await bwiki.downloadUpdate(url);
    await bwiki.installUpdate();
  } catch (e) {
    upMsg(e instanceof Error ? e.message : String(e), true);
  }
}

async function installReady(): Promise<void> {
  if (!upReady) return;
  updateDialog('正在安装，装完请重新打开软件…', '<button class="btn ghost" data-live="closeDlg"><span>关闭</span></button>');
  try {
    await bwiki.installUpdate();
  } catch (e) {
    upMsg(e instanceof Error ? e.message : String(e), true);
  }
}

// 启动时主进程查完更新：有新版就按开关下载，下好了再告诉页面
bwiki.onUpdate(({ view, info }) => {
  pushUpdate(view);
  if (!info) {
    if (view.lastResult.startsWith('安装包打不开')) toast(view.lastResult);
    return;
  }
  if (!info.newer) return;
  if (view.ready) {
    if (view.idleInstall) toast(`新版本 ${info.latest} 下好了，十分钟没人动鼠标键盘就自己装上`);
    else showReady(info.latest);
  } else if (view.autoDownload && info.packaged && info.asset) toast(`有新版本 ${info.latest}，正在下载…`);
  else showNewVersion(info);
});

document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-live]');
  if (!t) return;
  const act = t.dataset.live;
  if (act === 'goSet') go('set');
  else if (act === 'openLogin') loginDialog();
  else if (act === 'closeDlg') closeModal();
  else if (act === 'method') {
    LIVE.method = t.dataset.m as Method;
    loginDialog();
  } else if (act === 'loginBot') void login(() => bwiki.loginPassword(value('lg-name'), value('lg-pass')));
  else if (act === 'loginCookie') void login(() => bwiki.loginCookie(value('lg-cookie')));
  else if (act === 'loginWin') void login(() => bwiki.loginWindow());
  else if (act === 'logout') void logout();
  else if (act === 'checkUpdate') void checkUpdate();
  else if (act === 'installUpdate') void installUpdate(t.dataset.url!);
  else if (act === 'installReady') void installReady();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !document.getElementById('mask')?.classList.contains('on')) return;
  if (!(e.target as HTMLElement).closest('#dlg .lg input')) return;
  document.querySelector<HTMLButtonElement>('#dlg .dlg-f .btn.pri')?.click();
});

export {};
