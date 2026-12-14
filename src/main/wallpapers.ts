// 背景图自动更新：库街区「影像收录 · 壁纸合集」里新出了图，就把适合当背景的存到本机，加进背景列表。
// 图存在本机的用户目录里，清单记在 index.json；删掉一张就是把这个文件删掉。
import { app, nativeImage } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { kuroPost } from './kuro';

const CATALOGUE = 1342; // 影像收录 > 壁纸合集
const FIRST_DAYS = 90; // 第一次跑只收最近这么多天新传到库街区的
const PER_RUN = 24; // 一次最多取这么多张，免得卡住
const CHECK_GAP_MS = 12 * 60 * 60 * 1000; // 不是手动点的话，一天查两次就够
const VERSION = 2; // 清单的格式版本：第 2 版里「看过的」记的是图片地址
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';

export interface Wallpaper {
  id: string;
  name: string;
  src: string;
  addedAt: string;
}

interface Stored {
  id: string;
  name: string;
  file: string;
  addedAt: string;
}

interface Store {
  v: number;
  seen: string[]; // 已经看过的图片地址
  items: Stored[];
  lastCheck: string;
}

interface Found {
  url: string;
  module: string;
  name: string;
  day: string; // 图片传到库街区的日子，就是地址末尾那 8 位数字
}

export interface RefreshResult {
  items: Wallpaper[];
  added: string[];
  checked: boolean;
}

function dir(): string {
  const d = path.join(app.getPath('userData'), 'wallpapers');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function readStore(): Store {
  let raw: Partial<Store> = {};
  try {
    raw = JSON.parse(fs.readFileSync(path.join(dir(), 'index.json'), 'utf8'));
  } catch {
    // 第一次跑还没有这个文件
  }
  const items = (Array.isArray(raw.items) ? raw.items : []).filter(
    (x) => x && x.id && x.file && fs.existsSync(x.file),
  );
  const current = raw.v === VERSION;
  return {
    v: current ? VERSION : 0,
    seen: current && Array.isArray(raw.seen) ? raw.seen.map(String) : [],
    items,
    lastCheck: typeof raw.lastCheck === 'string' ? raw.lastCheck : '',
  };
}

function saveStore(s: Store): void {
  fs.writeFileSync(path.join(dir(), 'index.json'), JSON.stringify(s, null, 1));
}

function shown(s: Store): Wallpaper[] {
  return s.items.map((x) => ({ id: x.id, name: x.name, src: pathToFileURL(x.file).href, addedAt: x.addedAt }));
}

export function remove(id: string): Wallpaper[] {
  const s = readStore();
  const gone = s.items.filter((x) => x.id === id);
  s.items = s.items.filter((x) => x.id !== id);
  for (const x of gone) fs.rmSync(x.file, { force: true });
  saveStore(s);
  return shown(s);
}

function day(url: string): string {
  return (url.match(/(\d{8})\.(?:jpe?g|png|webp)$/i) || [])[1] ?? '';
}

function dayText(ms: number): string {
  const d = new Date(ms);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;
}

// 列表里显示的名字：角色 · 页签；页签只是数字时把组件名也带上
function label(module: string, part: string, tab: string): string {
  const parts = tab && !/^\d{1,2}$/.test(tab) ? [module, tab] : [module, part, tab];
  return [...new Set(parts.map((x) => x.trim()).filter(Boolean))].join(' · ');
}

// 把壁纸合集里的图全列出来
async function scan(): Promise<Found[]> {
  const page = await kuroPost('/wiki/core/catalogue/item/getPage', {
    catalogueId: String(CATALOGUE),
    page: '1',
    limit: '100',
  });
  const ids: string[] = (page?.results?.records ?? [])
    .map((r: any) => String(r?.content?.linkConfig?.entryId ?? '').trim())
    .filter(Boolean);
  const details = await Promise.all(
    ids.map((id) => kuroPost('/wiki/core/catalogue/item/getEntryDetail', { id }).catch(() => null)),
  );
  const found: Found[] = [];
  const seen = new Set<string>();
  for (const d of details) {
    for (const m of d?.content?.modules ?? []) {
      const module = String(m?.title ?? '').trim();
      for (const c of m?.components ?? []) {
        const part = String(c?.title ?? '').trim();
        const tabs: any[] = Array.isArray(c?.tabs) && c.tabs.length ? c.tabs : [{ title: '', content: c?.content }];
        for (const t of tabs) {
          const tab = String(t?.title ?? '').trim();
          // PV、动画、返图里那些只写着 1、2、3 的页签是截图，不要
          if (/^\d{1,2}$/.test(tab) && part !== '宣传壁纸') continue;
          for (const hit of String(t?.content ?? '').matchAll(/<img[^>]+src="([^"]+)"/g)) {
            const url = hit[1];
            if (seen.has(url)) continue;
            seen.add(url);
            found.push({ url, module, name: label(module, part, tab), day: day(url) });
          }
        }
      }
    }
  }
  return found;
}

// 下载一张，裁成 16:9 存成 JPG；不是横版大图就不要
async function save(x: Found): Promise<string | null> {
  const res = await fetch(x.url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`图片没下下来（${res.status}）`);
  const img = nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer()));
  const { width, height } = img.getSize();
  if (width < 1920 || width / height < 1.6) return null;
  const h = Math.round(Math.min(height, (width * 9) / 16));
  const w = Math.round((h * 16) / 9);
  const k = Math.min(1, 1920 / w);
  const out = img
    .crop({ x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), width: w, height: h })
    .resize({ width: Math.round(w * k), height: Math.round(h * k), quality: 'good' })
    .toJPEG(84);
  const id = `wp-${crypto.createHash('sha1').update(x.url).digest('hex').slice(0, 12)}`;
  const file = path.join(dir(), `${id}.jpg`);
  fs.writeFileSync(file, out);
  return file;
}

let running: Promise<RefreshResult> | null = null;

// 同时只跑一遍：启动时自动查和手动点「看看有没有新图」撞上了，就等同一个结果
export function refresh(force = false, have: string[] = []): Promise<RefreshResult> {
  // 它要是只在等间隔没真查，手动点的这次接着真查一遍
  const job = running ? running.then((r) => (force && !r.checked ? run(true, have) : r)) : run(force, have);
  running = job;
  void job
    .finally(() => {
      if (running === job) running = null;
    })
    .catch(() => undefined);
  return job;
}

async function run(force: boolean, have: string[]): Promise<RefreshResult> {
  const s = readStore();
  const first = s.v !== VERSION;
  if (!force && !first && s.lastCheck && Date.now() - Date.parse(s.lastCheck) < CHECK_GAP_MS) {
    return { items: shown(s), added: [], checked: false };
  }
  const found = await scan();
  const seen = new Set(s.seen);
  const since = dayText(Date.now() - FIRST_DAYS * 864e5);
  // 自带壁纸里已经有这个角色的，就不再收同一个人的图
  const covered = new Set(have.map((x) => x.trim()).filter(Boolean));
  // 第一次跑只收最近新传的，以后只收没见过的；新的排前面
  const fresh = found
    .filter((x) => !seen.has(x.url) && (!first || (x.day !== '' && x.day >= since)) && !covered.has(x.module))
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  const take = fresh.slice(0, PER_RUN);
  const pending = new Set(take.map((x) => x.url));
  // 这次看过的都记下来，没轮到的留到下次
  for (const x of found) if (!pending.has(x.url)) seen.add(x.url);
  const added: string[] = [];
  const freshItems: Stored[] = [];
  for (const x of take) {
    try {
      const file = await save(x);
      if (file) {
        freshItems.push({ id: path.basename(file, '.jpg'), name: x.name, file, addedAt: new Date().toISOString() });
        added.push(x.name);
      }
      seen.add(x.url);
    } catch {
      // 这张没取到：不记看过，下次再试
    }
  }
  s.v = VERSION;
  s.seen = [...seen];
  s.items = [...freshItems, ...s.items];
  if (take.length === fresh.length) s.lastCheck = new Date().toISOString();
  saveStore(s);
  return { items: shown(s), added, checked: true };
}
