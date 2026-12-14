// 背景图自动更新：库街区角色图鉴里出了新角色，就把它的海报图存到本机，加进背景列表。
// 图存在本机的用户目录里，列表记在 index.json；删掉一张就是把这个文件删掉。
import { app, nativeImage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { kuroPost, roleEntries } from './kuro';

const FIRST_RUN_NEW = 3; // 第一次跑：老角色只记名字，最新的三个取图
const PER_RUN = 8; // 一次最多取这么多张，免得卡住
const CHECK_GAP_MS = 12 * 60 * 60 * 1000; // 不是手动点的话，一天查两次就够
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
  seen: string[]; // 已经看过的角色词条
  items: Stored[];
  lastCheck: string;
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
  return {
    seen: Array.isArray(raw.seen) ? raw.seen.map(String) : [],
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

// 词条详情里那张横版海报立绘的地址
async function posterUrl(entryId: string): Promise<string> {
  const d = await kuroPost('/wiki/core/catalogue/item/getEntryDetail', { id: entryId });
  const figures: any[] = d?.content?.modules?.[0]?.components?.[0]?.role?.figures ?? [];
  const poster = figures.find((f) => String(f?.name ?? '').includes('海报')) ?? figures[figures.length - 1];
  return String(poster?.url ?? '').trim();
}

// 下载海报，裁成 16:9 存成 JPG；不是横版大图就不要
async function savePoster(entryId: string, url: string): Promise<string | null> {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) return null;
  const img = nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer()));
  const { width, height } = img.getSize();
  if (width < 1200 || width / height < 1.4) return null;
  const h = Math.round(Math.min(height, (width * 9) / 16));
  const w = Math.round((h * 16) / 9);
  const k = Math.min(1, 1920 / w);
  const out = img
    .crop({ x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), width: w, height: h })
    .resize({ width: Math.round(w * k), height: Math.round(h * k), quality: 'good' })
    .toJPEG(84);
  const file = path.join(dir(), `role-${entryId}.jpg`);
  fs.writeFileSync(file, out);
  return file;
}

let running: Promise<RefreshResult> | null = null;

// 同时只跑一遍：启动时自动查和手动点「看看有没有新图」撞上了，就等同一个结果
export function refresh(force = false): Promise<RefreshResult> {
  if (!running) {
    running = run(force).finally(() => {
      running = null;
    });
  }
  return running;
}

async function run(force: boolean): Promise<RefreshResult> {
  const s = readStore();
  if (!force && s.lastCheck && Date.now() - Date.parse(s.lastCheck) < CHECK_GAP_MS) {
    return { items: shown(s), added: [], checked: false };
  }
  const roles = await roleEntries();
  const seen = new Set(s.seen);
  const fresh = roles.filter((r) => !seen.has(r.id));
  const first = !s.lastCheck && s.seen.length === 0;
  const todo = first ? fresh.slice(0, FIRST_RUN_NEW) : fresh.slice(0, PER_RUN);
  const added: string[] = [];
  for (const r of todo) {
    try {
      const url = await posterUrl(r.id);
      const file = url ? await savePoster(r.id, url) : null;
      if (file) {
        s.items.unshift({ id: `role-${r.id}`, name: r.name, file, addedAt: new Date().toISOString() });
        added.push(r.name);
      }
    } catch {
      // 这张没取到就算了，记下来不再反复试
    }
    s.seen.push(r.id);
  }
  // 第一次跑：其余老角色只记名字。新角色太多没轮完的留到下次，全看过了才记检查时间
  const rest = fresh.slice(todo.length);
  if (first) for (const r of rest) s.seen.push(r.id);
  if (first || !rest.length) s.lastCheck = new Date().toISOString();
  saveStore(s);
  return { items: shown(s), added, checked: true };
}
