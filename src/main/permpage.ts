// 常驻活动页的改法：只换某个活动模板里数据站给了值的参数，页面上其它内容原样不动。
import { beijingMs } from './kuro';

export const PERM_PAGE = '首页/常驻活动';
export const PERM_MODS = ['逆境深塔', '冥歌海墟', '千道门扉的异想', '终焉矩阵'] as const;

// 模板从 {{名字 开始，到配对的 }} 结束
function span(text: string, name: string): { start: number; end: number } {
  const head = new RegExp(`\\{\\{${name}(?=[|}\\n])`).exec(text);
  if (!head) throw new Error(`线上页面里没找到${name}那一段，没法自动改`);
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
  throw new Error(`线上页面里${name}那一段没写完，没法自动改`);
}

const PARAM = /^\s*\|([^=|\n]+)=(.*)$/;

interface Param {
  key: string;
  from: number; // 从第几行开始（含）
  to: number; // 到第几行结束（含），后面的空行不算它的
  value: string;
}

// 模板里的参数：一个参数从 |名字= 那一行开始，到下一个参数之前为止
function params(block: string): Param[] {
  const lines = block.split('\n');
  if (lines[0].includes('|')) throw new Error('线上这一段不是一行一个参数，没法自动改');
  const starts: { key: string; i: number }[] = [];
  lines.forEach((line, i) => {
    const m = i > 0 ? PARAM.exec(line) : null;
    if (m) starts.push({ key: m[1].trim(), i });
  });
  return starts.map(({ key, i }, p) => {
    const next = p + 1 < starts.length ? starts[p + 1].i : lines.length;
    let to = next - 1;
    while (to > i && lines[to].trim() === '') to--;
    const value = lines
      .slice(i, to + 1)
      .map((l, k) => (k ? l : l.slice(l.indexOf('=') + 1)))
      .join('\n')
      .trim();
    return { key, from: i, to, value };
  });
}

// 读出页面上这个活动现在的参数值
export function readModule(text: string, name: string): Record<string, string> {
  const { start, end } = span(text, name);
  const out: Record<string, string> = {};
  for (const p of params(text.slice(start + 2, end - 2))) out[p.key] = p.value;
  return out;
}

// 按给定的字段改页面文本。值没变（空格换行不算）的参数原样留着；模板里没有的参数补在最后
export function patchModule(text: string, name: string, fields: Record<string, string>): string {
  const { start, end } = span(text, name);
  const lines = text.slice(start + 2, end - 2).split('\n');
  const out: string[] = [];
  const present = new Set<string>();
  let pos = 1; // 第 0 行是模板名
  for (const p of params(text.slice(start + 2, end - 2))) {
    for (; pos < p.from; pos++) out.push(lines[pos]);
    present.add(p.key);
    const next = fields[p.key]?.trim() ?? '';
    if (!(p.key in fields) || p.value.replace(/\s+/g, '') === next.replace(/\s+/g, '')) {
      for (let k = p.from; k <= p.to; k++) out.push(lines[k]);
    } else {
      out.push(`|${p.key}=${next}`);
    }
    pos = p.to + 1;
  }
  for (; pos < lines.length; pos++) out.push(lines[pos]);
  const missing = Object.keys(fields).filter((k) => !present.has(k));
  if (missing.length) {
    let at = out.length;
    while (at > 0 && out[at - 1].trim() === '') at--;
    out.splice(at, 0, ...missing.map((k) => `|${k}=${fields[k].trim()}`));
  }
  return text.slice(0, start + 2) + [lines[0], ...out].join('\n') + '}}' + text.slice(end);
}

// 线上这一期什么时候结束；没写时间就是没有截止时间
export function moduleEnd(on: Record<string, string>): number {
  return beijingMs(on['结束时间'] ?? '');
}
