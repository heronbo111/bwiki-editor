// 下一期卡池的预存：存在本机，线上换期时直接拿来用。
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

// 存盘里的这一期要是缺东西就不算
function cleanPeriod(p: any): PoolPeriod | null {
  if (!p || typeof p !== 'object') return null;
  const start = String(p.start ?? '').trim();
  const end = String(p.end ?? '').trim();
  const pools: { title: string; five: string }[] = [];
  for (const x of Array.isArray(p.pools) ? p.pools : []) {
    pools.push({ title: String(x?.title ?? '').trim(), five: String(x?.five ?? '').trim() });
  }
  const four: string[] = [];
  for (const x of Array.isArray(p.four) ? p.four : []) four.push(String(x ?? '').trim());
  if (!beijingMs(start) || !beijingMs(end)) return null;
  if (pools.length !== 3 || pools.some((x) => !x.title || !x.five)) return null;
  if (four.length !== 3 || four.some((x) => !x)) return null;
  return { start, end, pools, four, ended: beijingMs(end) <= Date.now() };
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

// 这一期到点了没有：开始时间到了、还没结束
export function started(p: PoolPeriod | null, now = Date.now()): boolean {
  return !!p && beijingMs(p.start) <= now && beijingMs(p.end) > now;
}

// 手动预存：页面那边把填的字段原样交过来
export function set(kind: PoolKind, input: NextInput): NextPools {
  if (!KINDS.includes(kind)) throw new Error('只有角色池和武器池能预存');
  const start = normTime(input?.start, '开始时间');
  const end = normTime(input?.end, '结束时间');
  if (beijingMs(end) <= beijingMs(start)) throw new Error('结束时间要晚于开始时间');
  const pools: { title: string; five: string }[] = (input?.pools ?? []).map((p) => ({
    title: String(p?.title ?? '').trim(),
    five: String(p?.five ?? '').trim(),
  }));
  const four: string[] = (input?.four ?? []).map((x) => String(x ?? '').trim());
  if (pools.length !== 3 || pools.some((p) => !p.title || !p.five) || four.length !== 3 || four.some((x) => !x)) {
    throw new Error('三个池子的池名、五星和三个四星都要填');
  }
  const st = load();
  st[kind] = { start, end, pools, four, ended: beijingMs(end) <= Date.now() };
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
    if (beijingMs(mine.end) <= now || (cur && cur.start === mine.start)) drop(st, kind);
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
