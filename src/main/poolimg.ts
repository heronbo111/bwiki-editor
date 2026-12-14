// 卡池页上实际在用的头像：把页面渲染出来，从每个名字链着的那几张图里挑出头像。
// 页面换了期，版本号一变就重新取，图跟着换成新一期的。
import { POOL_PAGES, readPool, type PoolKind } from './poolpage';
import { api } from './wiki';

export interface PoolPageInput {
  revid: number;
  text: string;
}

export interface PoolImages {
  role: Record<string, string>;
  weapon: Record<string, string>;
}

interface PageImage {
  name: string; // 图片文件名
  url: string;
}

const EMPTY: PoolImages = { role: {}, weapon: {} };
let cacheKey = '';
let cached: PoolImages = EMPTY;

const unescape = (s: string): string =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const decode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// 图片标签里的文件名和地址；缩略图地址换回原图地址
function readImg(tag: string): PageImage | null {
  const alt = /\balt="([^"]*)"/.exec(tag)?.[1];
  const src = /\bsrc="([^"]+)"/.exec(tag)?.[1];
  if (!alt || !src || !/^https:\/\/patchwiki\.biligame\.com\/images\//.test(src)) return null;
  const url = src.includes('/thumb/') ? src.replace('/thumb/', '/').replace(/\/[^/]+$/, '') : src;
  return { name: unescape(alt), url: unescape(url) };
}

// 哪些文件算头像：角色是「角色 X 头像」和「Mc wiki role portrait … x500」，武器是「武器 X」和「Mc wiki weapon X」
function isPortrait(kind: PoolKind, file: string): boolean {
  return kind === 'role'
    ? /^角色 .+ 头像\.(png|jpe?g)$/i.test(file) || /^Mc wiki role portrait .+ x500\.(png|jpe?g)$/i.test(file)
    : /^武器 .+\.(png|jpe?g)$/i.test(file) || /^Mc wiki weapon .+\.(png|jpe?g)$/i.test(file);
}

// 名字 → 头像地址。页面里每张头像都链到「共鸣者/名字」或「武器/名字」，照着链子对最准
export function pickImages(kind: PoolKind, html: string, names: string[]): Record<string, string> {
  const wanted = new Set(names);
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<a\b[^>]*\bhref="[^"]*\/(?:共鸣者|武器)\/([^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const who = decode(m[1]);
    if (!wanted.has(who) || out[who]) continue;
    for (const t of m[2].matchAll(/<img\b[^>]*>/g)) {
      const img = readImg(t[0]);
      if (img && isPortrait(kind, img.name)) {
        out[who] = img.url;
        break;
      }
    }
  }
  // 没链着的，按文件名对
  const files = new Map<string, string>();
  for (const t of html.matchAll(/<img\b[^>]*>/g)) {
    const img = readImg(t[0]);
    if (img && !files.has(img.name)) files.set(img.name, img.url);
  }
  for (const n of names) {
    if (out[n]) continue;
    const hit =
      files.get(`角色 ${n} 头像.png`) ??
      files.get(`武器 ${n}.png`) ??
      files.get(`Mc wiki weapon ${n}.png`) ??
      files.get(`Mc wiki role portrait ${n} x500.png`);
    if (hit) out[n] = hit;
  }
  return out;
}

// 两张卡池页各渲染一次；页面版本号没变就用上次的结果
export async function fetchPoolImages(input: Record<PoolKind, PoolPageInput>): Promise<PoolImages> {
  const key = `${input.role.revid}|${input.weapon.revid}`;
  if (key === cacheKey) return cached;
  const out: PoolImages = { role: {}, weapon: {} };
  for (const kind of ['role', 'weapon'] as PoolKind[]) {
    try {
      const fields = readPool(input[kind].text, kind);
      const names = [...fields.pools.map((p) => p.five), ...fields.four]
        .map((n) => n.trim())
        .filter(Boolean);
      const d = await api('GET', { action: 'parse', page: POOL_PAGES[kind], prop: 'text', disablelimitreport: '1' });
      out[kind] = pickImages(kind, String(d.parse?.text ?? ''), names);
    } catch {
      out[kind] = {};
    }
  }
  cacheKey = key;
  cached = out;
  return out;
}
