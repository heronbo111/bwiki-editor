// 下一期卡池的预存：存在本机，线上换期时直接拿来用。
// 前瞻刚出来的时候四星和结束时间常常还没公布，所以预存允许缺东西；缺着的到点不会拿去换期，等官方公告补齐。
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { beijingMs, type KuroData, type PoolPeriod } from './kuro';
import { fetchNoticePools } from './notice';
import type { PoolKind } from './poolpage';

const KINDS: PoolKind[] = ['role', 'weapon'];
const pad = (n: number | string): string => String(n).padStart(2, '0');
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export interface NextPools {
  role: PoolPeriod | null;
  weapon: PoolPeriod | null;
  source: Record<PoolKind, 'notice' | 'manual' | ''>;
  savedAt: Record<PoolKind, string>;
}

export interface NextView extends NextPools {
  warnings: string[];
  checked: boolean; // 这次有没有问过官方公告
}

export interface NextInput {
  start: string;
  end: string;
  pools: { title: string; five: string }[];
  four: string[];
}

const file = (): string => path.join(app.getPath('userData'), 'nextpools.json');

function normTime(s: unknown, label: string): string {
  const m = String(s ?? '')
    .trim()
    .match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/);
  if (!m) throw new Error(`${label}填得不对，照这个写：2026/12/22 10:00`);
  return `${m[1]}-${pad(m[2])}-${pad(m[3])} ${pad(m[4] ?? 0)}:${pad(m[5] ?? 0)}`;
}

// 池子凑成三个，缺的补空
function threePools(list: any): { title: string; five: string }[] {
  const out = (Array.isArray(list) ? list : []).slice(0, 3).map((x: any) => ({
    title: String(x?.title ?? '').trim(),
    five: String(x?.five ?? '').trim(),
  }));
  while (out.length < 3) out.push({ title: '', five: '' });
  return out;
}

// 四星凑成三个，缺的补空
function threeFour(list: any): string[] {
  const out = (Array.isArray(list) ? list : []).slice(0, 3).map((x: any) => String(x ?? '').trim());
  while (out.length < 3) out.push('');
  return out;
}

// 存盘里的这一期；一个字段都没填的不算预存
function cleanPeriod(p: any): PoolPeriod | null {
  if (!p || typeof p !== 'object') return null;
  const start = String(p.start ?? '').trim();
  const end = String(p.end ?? '').trim();
  const pools = threePools(p.pools);
  const four = threeFour(p.four);
  if (!start && !end && pools.every((x) => !x.title && !x.five) && four.every((x) => !x)) return null;
  return { start, end, pools, four, ended: !!beijingMs(end) && beijingMs(end) <= Date.now() };
}

export function load(): NextPools {
  const st: NextPools = {
    role: null,
    weapon: null,
    source: { role: '', weapon: '' },
    savedAt: { role: '', weapon: '' },
  };
  try {
    const o = JSON.parse(fs.readFileSync(file(), 'utf8').replace(/^\uFEFF/, ''));
    for (const kind of KINDS) {
      st[kind] = cleanPeriod(o?.[kind]);
      if (!st[kind]) continue;
      st.source[kind] = o?.source?.[kind] === 'notice' ? 'notice' : 'manual';
      st.savedAt[kind] = String(o?.savedAt?.[kind] ?? '');
    }
  } catch {
    // 还没存过
  }
  return st;
}

function save(st: NextPools): void {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(st, null, 2), 'utf8');
  } catch {
    // 存不了就这次先算，下次再存
  }
}

function drop(st: NextPools, kind: PoolKind): void {
  st[kind] = null;
  st.source[kind] = '';
  st.savedAt[kind] = '';
}

// 这一期还缺什么；齐了返回空
export function missing(p: PoolPeriod | null): string[] {
  if (!p) return ['全部'];
  const out: string[] = [];
  if (!beijingMs(p.start)) out.push('开始时间');
  if (!beijingMs(p.end)) out.push('结束时间');
  if (p.pools.some((x) => !x.title)) out.push('池名');
  if (p.pools.some((x) => !x.five)) out.push('五星');
  if (p.four.some((x) => !x)) out.push('四星');
  return out;
}

export const complete = (p: PoolPeriod | null): boolean => !!p && missing(p).length === 0;

// 到点了、还没结束、字段也齐了：这样的预存才能拿去换期
export function usable(p: PoolPeriod | null, now = Date.now()): boolean {
  return complete(p) && beijingMs(p!.start) <= now && beijingMs(p!.end) > now;
}

// 手动预存：页面那边把填的字段原样交过来，没公布的部分可以留空
export function set(kind: PoolKind, input: NextInput): NextPools {
  if (!KINDS.includes(kind)) throw new Error('只有角色池和武器池能预存');
  const start = String(input?.start ?? '').trim() ? normTime(input.start, '开始时间') : '';
  const end = String(input?.end ?? '').trim() ? normTime(input.end, '结束时间') : '';
  if (start && end && beijingMs(end) <= beijingMs(start)) throw new Error('结束时间要晚于开始时间');
  const pools = threePools(input?.pools);
  const four = threeFour(input?.four);
  if (!start && pools.every((x) => !x.five)) throw new Error('至少填上开始时间或者五星');
  const st = load();
  st[kind] = { start, end, pools, four, ended: !!beijingMs(end) && beijingMs(end) <= Date.now() };
  st.source[kind] = 'manual';
  st.savedAt[kind] = new Date().toISOString();
  save(st);
  return st;
}

export function clear(kind: PoolKind): NextPools {
  if (!KINDS.includes(kind)) throw new Error('只有角色池和武器池能预存');
  const st = load();
  drop(st, kind);
  save(st);
  return st;
}

// 把预存收拾一遍：已经结束的和库街区已经挂出来的删掉，再去官方公告看有没有新的下一期
export async function refresh(kuro?: KuroData | null): Promise<NextView> {
  const st = load();
  const now = Date.now();
  for (const kind of KINDS) {
    const mine = st[kind];
    if (!mine) continue;
    const cur = kuro?.[kind] && !kuro[kind].ended ? kuro[kind] : null;
    const over = !!beijingMs(mine.end) && beijingMs(mine.end) <= now;
    if (over || (cur && cur.start === mine.start)) drop(st, kind);
  }
  save(st);
  let warnings: string[] = [];
  let checked = false;
  try {
    const n = await fetchNoticePools();
    checked = true;
    warnings = [...n.warnings];
    for (const kind of KINDS) {
      const nx = n.next[kind];
      if (!nx) continue;
      st[kind] = nx;
      st.source[kind] = 'notice';
      st.savedAt[kind] = new Date().toISOString();
    }
    save(st);
  } catch (e) {
    warnings.push(`官方公告没取到：${msg(e)}`);
  }
  return { ...st, warnings, checked };
}
