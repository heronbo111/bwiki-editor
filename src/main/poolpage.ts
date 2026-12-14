// 对外首页两张轮换池页面的改法：只换模板里那几个参数的值，页面上的其它内容原样不动。
import { beijingMs, type PoolPeriod } from './kuro';

export type PoolKind = 'role' | 'weapon';

export interface PoolFields {
  start: string; // 2026/12/3 10:00
  end: string;
  pools: { name: string; five: string }[];
  four: string[];
}

export const POOL_PAGES: Record<PoolKind, string> = {
  role: '首页/角色轮换池',
  weapon: '首页/武器轮换池',
};

const TPL: Record<PoolKind, { name: string; five: string; four: string }> = {
  role: { name: '角色轮换池', five: 'UP五星角色', four: 'UP四星角色' },
  weapon: { name: '武器轮换池', five: 'UP五星武器', four: 'UP四星武器' },
};

export const poolLabel = (kind: PoolKind): string => (kind === 'role' ? '角色' : '武器');

// 库街区的时间写法换成 BWiki 页面上的写法
export function slashTime(s: string): string {
  const m = String(s ?? '').trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/);
  if (!m) return '';
  return `${m[1]}/${+m[2]}/${+m[3]}${m[4] ? ` ${+m[4]}:${m[5]}` : ''}`;
}

// 库街区的一期池子换成页面上要填的字段。武器页的池名就是武器名
export function poolFields(kind: PoolKind, src: PoolPeriod): PoolFields {
  return {
    start: slashTime(src.start),
    end: slashTime(src.end),
    pools: src.pools.map((p) => ({ name: kind === 'role' ? p.title : p.five, five: p.five })),
    four: [...src.four],
  };
}

function keysOf(kind: PoolKind, f: PoolFields): Record<string, string> {
  const t = TPL[kind];
  const out: Record<string, string> = { UP开始时间: f.start, UP结束时间: f.end };
  f.pools.forEach((p, i) => {
    out[`UP池${i + 1}`] = p.name;
    out[`${t.five}${i + 1}`] = p.five;
  });
  f.four.forEach((n, i) => {
    out[`${t.four}${i + 1}`] = n;
  });
  return out;
}

// 模板从 {{名字 开始，到配对的 }} 结束
function span(text: string, kind: PoolKind): { start: number; end: number } {
  const head = new RegExp(`\\{\\{${TPL[kind].name}(?=[|}\\n])`).exec(text);
  if (!head) throw new Error(`页面上没有「${TPL[kind].name}」模板`);
  const start = head.index;
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text.startsWith('{{', i)) {
      depth++;
      i++;
    } else if (text.startsWith('}}', i)) {
      depth--;
      i++;
      if (!depth) return { start, end: i + 1 };
    }
  }
  throw new Error(`「${TPL[kind].name}」模板没写完`);
}

// 读出页面上现在的字段值
export function readPool(text: string, kind: PoolKind): PoolFields {
  const { start, end } = span(text, kind);
  const params: Record<string, string> = {};
  for (const line of text.slice(start, end - 2).split('\n').slice(1)) {
    const m = line.match(/^\s*\|([^=|\n]+)=(.*)$/);
    if (m) params[m[1].trim()] = m[2].trim();
  }
  const t = TPL[kind];
  return {
    start: params.UP开始时间 ?? '',
    end: params.UP结束时间 ?? '',
    pools: [1, 2, 3].map((i) => ({ name: params[`UP池${i}`] ?? '', five: params[`${t.five}${i}`] ?? '' })),
    four: [1, 2, 3].map((i) => params[`${t.four}${i}`] ?? ''),
  };
}

// 按给定的字段改页面文本。模板里没有的参数补在模板末尾
export function patchPool(text: string, kind: PoolKind, f: PoolFields): string {
  const { start, end } = span(text, kind);
  const keys = keysOf(kind, f);
  const seen = new Set<string>();
  const lines = text
    .slice(start, end - 2)
    .split('\n')
    .map((line, i) => {
      const m = i > 0 ? line.match(/^\s*\|([^=|\n]+)=(.*)$/) : null;
      const key = m?.[1].trim() ?? '';
      if (!(key in keys)) return line;
      seen.add(key);
      return `|${key}=${keys[key]}`;
    });
  const missing = Object.keys(keys).filter((k) => !seen.has(k));
  let inner = lines.join('\n');
  if (missing.length) {
    inner = inner.replace(/\n*$/, '\n') + missing.map((k) => `|${k}=${keys[k]}`).join('\n') + '\n';
  }
  return text.slice(0, start) + inner + '}}' + text.slice(end);
}

export function poolExpired(f: PoolFields, now = Date.now()): boolean {
  const ms = beijingMs(f.end);
  return !!ms && ms <= now;
}
