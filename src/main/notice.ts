// 官方游戏内公告里的唤取公告：开池前一天发布，带池名、五星、四星和起止时间，不用登录也不用签名。
import { beijingMs, type PoolPeriod } from './kuro';
import type { PoolKind } from './poolpage';

const ROOT = 'https://aki-gm-resources-back.aki-game.com/gamenotice';
const KEY = 'G152/76402e5b20be2c39f095a152090afddc';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';
const CACHE_MS = 5 * 60 * 1000;

export interface NoticePools {
  role: PoolPeriod | null; // 已经开始、还没结束的那一期
  weapon: PoolPeriod | null;
  next: Record<PoolKind, PoolPeriod | null>; // 还没开始的下一期
  warnings: string[];
  fetchedAt: string;
}

interface Raw {
  title: string;
  five: string;
  four: string[];
  start: string;
  end: string;
}

const pad = (n: number | string): string => String(n).padStart(2, '0');

// 公告正文是带样式的网页片段，去掉标签只留字
function plain(html: unknown): string {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// 公告里的名字用全角间隔号「・」，BWiki 上是「·」
const tidy = (s: string): string => s.replace(/・/g, '·').trim();

const RANGE =
  /(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})\s*[~～\-—]\s*(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2}):(\d{2})/;

// 一条唤取公告里的池名、五星、四星、起止时间；不是这一类的返回空
function read(item: any, kind: PoolKind): Raw | null {
  const tab = String(item?.tabTitle ?? '').trim();
  const word = kind === 'role' ? '角色' : '武器';
  if (!tab.endsWith(`${word}活动唤取`)) return null;
  // 池名在标题最前面，用方括号或书名号括着；有的公告整行只有这一句
  const head = tab.split('\n')[0].trim();
  const title = tidy(/^[「[]([^」\]]+)[」\]]/.exec(head)?.[1] ?? head);
  const text = plain(item?.content);
  const five = new RegExp(`5星${word}「([^」]+)」`).exec(text)?.[1] ?? '';
  const fourPart = new RegExp(`4星${word}((?:「[^」]+」[、,，]?)+)`).exec(text)?.[1] ?? '';
  const four = [...fourPart.matchAll(/「([^」]+)」/g)].map((m) => tidy(m[1]));
  const tm = RANGE.exec(text);
  if (!title || !five || four.length !== 3 || !tm) return null;
  const [, y1, m1, d1, h1, i1, y2, m2, d2, h2, i2] = tm;
  return {
    title,
    five: tidy(five),
    four,
    start: `${y1}-${pad(m1)}-${pad(d1)} ${pad(h1)}:${i1}`,
    end: `${y2}-${pad(m2)}-${pad(d2)} ${pad(h2)}:${i2}`,
  };
}

// 同一期三个池子的起止时间和四星应该一样；挑出现在这一期和下一期
function pick(list: Raw[], label: string, now: number, warnings: string[]): { current: PoolPeriod | null; next: PoolPeriod | null } {
  const groups = new Map<string, Raw[]>();
  for (const r of list) {
    const key = `${r.start}|${r.end}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }
  const periods: PoolPeriod[] = [];
  for (const [key, raw] of groups) {
    const [start, end] = key.split('|');
    if (raw.length !== 3 || raw.some((r) => r.four.join() !== raw[0].four.join())) {
      if (beijingMs(end) > now) warnings.push(`官方公告里${label}池有一组是 ${raw.length} 个池子，不是 3 个，先手动填`);
      continue;
    }
    periods.push({
      start,
      end,
      pools: raw.map((r) => ({ title: r.title, five: r.five })),
      four: [...raw[0].four],
      ended: beijingMs(end) <= now,
    });
  }
  const current = periods
    .filter((p) => beijingMs(p.start) <= now && !p.ended)
    .sort((a, b) => beijingMs(b.start) - beijingMs(a.start))[0];
  const next = periods
    .filter((p) => beijingMs(p.start) > now)
    .sort((a, b) => beijingMs(a.start) - beijingMs(b.start))[0];
  return { current: current ?? null, next: next ?? null };
}

let cached: NoticePools | null = null;
let cachedAt = 0;

export async function fetchNoticePools(force = false): Promise<NoticePools> {
  if (!force && cached && Date.now() - cachedAt < CACHE_MS) return cached;
  const res = await fetch(`${ROOT}/${KEY}/zh-Hans.json`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`官方公告返回了 ${res.status}`);
  const json = (await res.json()) as { recommend?: any[] };
  const warnings: string[] = [];
  const now = Date.now();
  const all = Array.isArray(json.recommend) ? json.recommend : [];
  const role = pick(all.map((x) => read(x, 'role')).filter((x): x is Raw => !!x), '角色', now, warnings);
  const weapon = pick(all.map((x) => read(x, 'weapon')).filter((x): x is Raw => !!x), '武器', now, warnings);
  cached = {
    role: role.current,
    weapon: weapon.current,
    next: { role: role.next, weapon: weapon.next },
    warnings,
    fetchedAt: new Date().toISOString(),
  };
  cachedAt = Date.now();
  return cached;
}
