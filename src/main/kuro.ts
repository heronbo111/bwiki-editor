// 库街区官方 WIKI 的当期数据：角色池、武器池、版本活动，编号都换成了名字。
// 这些接口不用登录，请求头带上 wiki_type、source 和一串设备码就行。

const API = 'https://api.kurobbs.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';
const CACHE_MS = 5 * 60 * 1000;

export interface PoolPeriod {
  start: string; // 2026-12-03 10:00
  end: string; // 2026-12-21 11:59
  pools: { title: string; five: string }[];
  four: string[];
  ended: boolean; // 库街区上这一期也已经结束，说明它还没挂出新一期
}

export interface KuroData {
  role: PoolPeriod | null;
  weapon: PoolPeriod | null;
  activities: { title: string; start: string; end: string }[];
  warnings: string[];
  fetchedAt: string;
}

const DEVCODE = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

async function post(path: string, form: Record<string, string> = {}): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: 'https://wiki.kurobbs.com/mc/home',
      wiki_type: '9',
      source: 'h5',
      devcode: DEVCODE,
    },
    body: new URLSearchParams(form).toString(),
  });
  if (!res.ok) throw new Error(`库街区返回了 ${res.status}`);
  const data = (await res.json()) as { code: number; msg?: string; data?: any };
  if (data.code !== 200 || data.data == null) throw new Error(`库街区没给数据（${data.code}）${data.msg ?? ''}`);
  return data.data;
}

// 库街区的时间都是北京时间
export function beijingMs(s: string): number {
  const m = String(s ?? '')
    .trim()
    .match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/);
  if (!m) return 0;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0) - 8, +(m[5] ?? 0));
}

// 别的模块要发库街区的请求也走这一个
export const kuroPost = post;

// 某个图鉴目录下全部词条的「编号 → 名字」；编号取词条链接里的那个，列表自带的编号会丢精度
async function catalogue(catalogueId: number): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (let page = 1; page <= 10; page++) {
    const d = await post('/wiki/core/catalogue/item/getPage', {
      catalogueId: String(catalogueId),
      page: String(page),
      limit: '1000',
    });
    const records: any[] = d?.results?.records ?? [];
    for (const r of records) {
      const id = String(r?.content?.linkConfig?.entryId ?? '').trim();
      const name = String(r?.name ?? '').trim();
      if (id && name && !names.has(id)) names.set(id, name);
    }
    if (records.length < 1000) break;
  }
  return names;
}

// 角色图鉴的词条，按库街区给的先后顺序排着，新的在最前面
export async function roleEntries(): Promise<{ id: string; name: string }[]> {
  const names = await catalogue(1105);
  return [...names].map(([id, name]) => ({ id, name }));
}

// 列表里没有的编号，再单独查一次词条详情
async function entryName(id: string): Promise<string> {
  const d = await post('/wiki/core/catalogue/item/getEntryDetail', { id });
  return String(d?.name ?? '').trim();
}

async function period(
  mod: any,
  names: Map<string, string>,
  label: string,
  warnings: string[],
): Promise<PoolPeriod | null> {
  const tabs: any[] = Array.isArray(mod?.content?.tabs) ? mod.content.tabs : [];
  if (!tabs.length) {
    warnings.push(`库街区上没找到${label}活动唤取`);
    return null;
  }
  const now = Date.now();
  // 同一期的开始时间相同；取已经开始的、最晚开始的那一组
  const groups = new Map<string, any[]>();
  for (const t of tabs) {
    const start = String(t?.countDown?.dateRange?.[0] ?? '').trim();
    if (!beijingMs(start)) continue;
    if (!groups.has(start)) groups.set(start, []);
    groups.get(start)!.push(t);
  }
  const started = [...groups.entries()]
    .filter(([s]) => beijingMs(s) <= now)
    .sort((a, b) => beijingMs(b[0]) - beijingMs(a[0]));
  if (!started.length) {
    warnings.push(`库街区上${label}池还没有开始的新一期`);
    return null;
  }
  const [start, list] = started[0];
  if (list.length !== 3) {
    warnings.push(`库街区上${label}池现在是 ${list.length} 期，不是 3 期，先手动填`);
    return null;
  }

  // 结束时间：同一期里个别页签会写错，取出现最多的那个
  const count = new Map<string, number>();
  for (const t of list) {
    const end = String(t?.countDown?.dateRange?.[1] ?? '').trim();
    if (end) count.set(end, (count.get(end) ?? 0) + 1);
  }
  const end = [...count.entries()].sort((a, b) => b[1] - a[1] || beijingMs(b[0]) - beijingMs(a[0]))[0]?.[0] ?? '';
  if (count.size > 1) warnings.push(`库街区上${label}池的结束时间有 ${count.size} 种写法，按 ${end} 取`);
  if (!beijingMs(end)) {
    warnings.push(`库街区上${label}池没给结束时间，先手动填`);
    return null;
  }

  // 每期四张图：第一张是这期的五星，另外三张是三个池子共用的四星
  const ids = (t: any): string[] =>
    (Array.isArray(t?.imgs) ? t.imgs : []).map((x: any) => String(x?.linkConfig?.entryId ?? '').trim());
  const fiveIds = list.map((t) => ids(t)[0] ?? '');
  const fourIds = ids(list[0]).slice(1, 4);
  if (fourIds.length !== 3 || !list.every((t) => ids(t).slice(1, 4).join() === fourIds.join())) {
    warnings.push(`库街区上${label}池各期的四星对不上，先手动填`);
    return null;
  }
  const resolve = async (id: string): Promise<string> =>
    id ? names.get(id) || (await entryName(id).catch(() => '')) : '';
  const fives = await Promise.all(fiveIds.map(resolve));
  const four = await Promise.all(fourIds.map(resolve));
  if ([...fives, ...four].some((n) => !n)) {
    warnings.push(`库街区上${label}池有编号没查到名字，先手动填`);
    return null;
  }

  // 标成当前展示的那一期排最前面
  const order = list
    .map((t, i) => ({ t, i }))
    .sort((a, b) => Number(!!b.t?.active) - Number(!!a.t?.active) || a.i - b.i)
    .map((x) => x.i);
  return {
    start,
    end,
    pools: order.map((i) => ({ title: String(list[i]?.name ?? '').trim(), five: fives[i] })),
    four,
    ended: beijingMs(end) <= now,
  };
}

let cached: KuroData | null = null;
let cachedAt = 0;

export async function fetchPools(force = false): Promise<KuroData> {
  if (!force && cached && Date.now() - cachedAt < CACHE_MS) return cached;
  const home = await post('/wiki/core/homepage/getPage');
  const content = home?.contentJson ?? {};
  const side: any[] = Array.isArray(content.sideModules) ? content.sideModules : [];
  const main: any[] = Array.isArray(content.mainModules) ? content.mainModules : [];
  const warnings: string[] = [];

  // 图鉴目录的编号从首页数据里找，找不到就用已知的两个
  const tree: any[] = main.find((m) => m?.type === 'catalogue' && m?.title === '游戏图鉴')?.content?.children ?? [];
  const catId = (name: string, fallback: number): number =>
    Number(tree.find((c) => c?.name === name)?.id) || fallback;
  const [roles, weapons] = await Promise.all([
    catalogue(catId('共鸣者', 1105)),
    catalogue(catId('武器', 1106)),
  ]);

  const role = await period(side.find((m) => m?.title === '角色活动唤取'), roles, '角色', warnings);
  const weapon = await period(side.find((m) => m?.title === '武器活动唤取'), weapons, '武器', warnings);
  const acts: any[] = side.find((m) => m?.type === 'hot-content-side' && m?.title === '版本活动')?.content ?? [];
  const activities = acts
    .map((a) => ({
      title: String(a?.title ?? '').trim(),
      start: String(a?.countDown?.dateRange?.[0] ?? '').trim(),
      end: String(a?.countDown?.dateRange?.[1] ?? '').trim(),
    }))
    .filter((a) => a.title);

  cached = {
    role,
    weapon,
    activities,
    warnings,
    fetchedAt: new Date().toISOString(),
  };
  cachedAt = Date.now();
  return cached;
}
