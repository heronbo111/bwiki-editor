// 活动日历页的改法：拿库街区上的版本活动去对页面，时间不一样就改时间，页面上没有的补一行。
// 页面每一行是 {{活动日历|「活动名」类型|开始|结束}}，常驻活动只写开始时间。
import { beijingMs, type KuroData } from './kuro';

export const CAL_PAGE = '首页/活动日历';

export interface CalRow {
  title: string;
  // same：一致；time：时间不一致；add：库街区有、页面上没有；skip：已经结束，不用补
  state: 'same' | 'time' | 'add' | 'skip';
  on: string;
  src: string;
}

export interface CalPlan {
  status: 'same' | 'ready' | 'unreadable';
  rows: CalRow[];
  note: string;
  summary: string;
  newText: string;
}

const LINE = /^\{\{活动日历\|.*\}\}\s*$/;

// 只留文字和数字：库街区写「・」、页面写「·」也能对上
const key = (s: string): string => s.replace(/[^\p{L}\p{N}]/gu, '');

// 库街区的 2026-12-14 04:00 写成页面的 2026/12/14 4:00
function slash(s: string): string {
  const m = String(s ?? '').trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})\s+(\d{1,2}):(\d{1,2})$/);
  return m ? `${m[1]}/${+m[2]}/${+m[3]} ${+m[4]}:${String(+m[5]).padStart(2, '0')}` : String(s ?? '').trim();
}

export function planCal(text: string, kuro: KuroData): CalPlan {
  const lines = text.split('\n');
  const at: number[] = [];
  lines.forEach((l, i) => {
    if (LINE.test(l)) at.push(i);
  });
  if (!at.length) {
    return { status: 'unreadable', rows: [], note: '页面上没找到活动行', summary: '', newText: text };
  }
  // 一行里竖线分开的前几项：名字带类型、开始时间、结束时间（常驻活动没有结束时间）
  const argsOf = (i: number): string[] =>
    lines[i].slice(2, lines[i].lastIndexOf('}}')).split('|').slice(1);

  // 页面上的活动名（不带类型）→ 行号
  const page = new Map<string, number>();
  for (const i of at) {
    const [raw] = argsOf(i);
    const nm = key((raw.match(/「(.+?)」/) ?? ['', raw])[1]);
    if (nm && !page.has(nm)) page.set(nm, i);
  }

  const now = Date.now();
  const rows: CalRow[] = [];
  const add: { at: number; line: string }[] = [];
  for (const a of kuro.activities) {
    const src = `${slash(a.start)}${a.end ? ' → ' + slash(a.end) : ''}`;
    const i = page.get(key(a.title));
    if (i === undefined) {
      const over = !!a.end && beijingMs(a.end) <= now;
      rows.push({ title: a.title, state: over ? 'skip' : 'add', on: '', src });
      if (!over) {
        add.push({ at: beijingMs(a.start), line: `{{活动日历|「${a.title}」|${slash(a.start)}${a.end ? '|' + slash(a.end) : ''}}}` });
      }
      continue;
    }
    const args = argsOf(i);
    const on = `${args[1] ?? ''}${args[2] ? ' → ' + args[2] : ''}`;
    const same =
      beijingMs(args[1] ?? '') === beijingMs(a.start) &&
      (args[2] ? beijingMs(args[2]) === beijingMs(a.end) : !a.end);
    rows.push({ title: a.title, state: same ? 'same' : 'time', on, src });
    if (!same) {
      const tail = lines[i].slice(lines[i].lastIndexOf('}}') + 2);
      lines[i] = `{{活动日历|${args[0]}|${slash(a.start)}${a.end ? '|' + slash(a.end) : ''}}}${tail}`;
    }
  }
  if (!add.length && !rows.some((r) => r.state === 'time')) {
    return { status: 'same', rows, note: '', summary: '', newText: text };
  }
  // 新活动按开始时间排在最后一行后面
  add.sort((x, y) => x.at - y.at);
  lines.splice(at[at.length - 1] + 1, 0, ...add.map((x) => x.line));
  const say = [
    ...rows.filter((r) => r.state === 'add').map((r) => `补上「${r.title}」`),
    ...rows.filter((r) => r.state === 'time').map((r) => `改「${r.title}」的时间`),
  ];
  return {
    status: 'ready',
    rows,
    note: '',
    summary: `活动日历：${say.join('、')}（库街区）`,
    newText: lines.join('\n'),
  };
}
