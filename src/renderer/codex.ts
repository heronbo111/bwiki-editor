interface FieldDef {
  key: string;
  label: string;
  type: 'text' | 'area' | 'select';
  options?: string[];
}

interface GroupDef {
  tpl: string;
  title: string;
  fields: FieldDef[];
  repeat?: boolean;
}

interface SlotDef {
  label: string;
  file: (name: string) => string;
}

interface CatDef {
  key: string;
  label: string;
  prefix: string;
  list: ['category' | 'prefix', string];
  head?: string;
  tail?: string;
  groups: GroupDef[];
  slots: SlotDef[];
}

interface Param {
  key: string;
  start: number;
  end: number;
  value: string;
}

interface Tpl {
  name: string;
  start: number;
  end: number;
  params: Param[];
}

interface Field {
  def: FieldDef;
  start: number;
  end: number;
  value: string;
  tplEnd: number;
  custom: boolean;
  draft?: string;
}

interface Block {
  title: string;
  tpl: Tpl | null;
  fields: Field[];
  repeat: boolean;
  removed: boolean;
  added: boolean;
}

interface ImageFile {
  name: string;
  bytes: Uint8Array;
}

interface CustomDef {
  key: string;
  label: string;
}

declare function esc(value: unknown): string;
declare function toast(message: string): void;
declare function openModal(html: string, narrow?: boolean): void;
declare function closeModal(): void;
declare function openDiffFor(
  page: { title: string; revid: number; text: string },
  newText: string,
  summary: string,
  reload: () => Promise<void>,
): void;
declare const clock: (d: Date) => string;
declare const wikiPage: (page: string) => string;

const f = (key: string, label: string, type: FieldDef['type'] = 'text', options?: string[]): FieldDef => ({
  key,
  label,
  type,
  options,
});

const WEAPON_TYPES = ['迅刀', '重刃', '佩枪', '臂铠', '音感仪'];
const LEVELS = ['20', '20+', '40', '40+', '50', '50+', '60', '60+', '70', '70+', '80', '80+', '90'];
const pair = (keys: string[], label: (k: string) => string, type: FieldDef['type'] = 'text'): FieldDef[] =>
  keys.map((k) => f(k, label(k), type));

const CATS: CatDef[] = [
  {
    key: 'weapon',
    label: '武器',
    prefix: '武器',
    list: ['category', '武器'],
    groups: [
      {
        tpl: '武器',
        title: '武器',
        fields: [
          f('名称', '名称'),
          f('类型', '类型', 'select', WEAPON_TYPES),
          f('品质', '品质', 'select', ['5', '4', '3', '2', '1']),
          f('获取途径', '获取途径'),
          f('实装版本', '实装版本'),
          f('武器故事', '武器故事', 'area'),
          f('武器技能', '武器技能'),
          f('技能描述', '技能描述', 'area'),
          f('初始攻击', '初始攻击'),
          f('副词条', '副词条'),
          f('词条初始数值', '词条初始数值'),
          f('%', '带百分号（填 1）'),
          f('突破材料总览', '突破材料总览（留空就自动汇总）', 'area'),
          ...pair(['20', '40', '50', '60', '70', '80'], (k) => `${k} 级突破材料`, 'area'),
        ],
      },
    ],
    slots: [
      { label: '图标', file: (n) => `Mc wiki weapon ${n}.png` },
      { label: '图标（旧名字）', file: (n) => `武器 ${n}.png` },
    ],
  },
  {
    key: 'echo',
    label: '声骸',
    prefix: '声骸',
    list: ['category', '声骸'],
    groups: [
      {
        tpl: '声骸',
        title: '声骸',
        fields: [
          f('名称', '名称'),
          f('编号', '编号'),
          f('危险度', '危险度'),
          f('COST花费', 'COST 花费', 'select', ['1', '3', '4']),
          f('获取途径', '获取途径'),
          f('所属套装', '所属套装（逗号隔开）', 'area'),
          f('5星声骸技能', '5 星声骸技能', 'area'),
          f('4星声骸技能', '4 星声骸技能', 'area'),
          f('3星声骸技能', '3 星声骸技能', 'area'),
          f('2星声骸技能', '2 星声骸技能', 'area'),
          f('技能简述', '技能简述', 'area'),
          f('技能冷却', '技能冷却（秒）'),
          f('是否有异相', '有异相（填 1）'),
          f('实装版本', '实装版本'),
        ],
      },
    ],
    slots: [
      { label: '头像', file: (n) => `声骸 ${n} 头像.png` },
      { label: '大图', file: (n) => `声骸 ${n} 大图.png` },
      { label: '异相头像', file: (n) => `声骸 异相·${n} 头像.png` },
      { label: '异相大图', file: (n) => `声骸 异相·${n} 大图.png` },
    ],
  },
  {
    key: 'enemy',
    label: '敌人',
    prefix: '敌人',
    list: ['category', '敌人'],
    groups: [
      {
        tpl: '敌人',
        title: '敌人',
        fields: [
          f('名称', '名称'),
          f('危险度', '危险度'),
          f('分类', '分类'),
          f('描述', '描述', 'area'),
          f('掉落物', '掉落物（逗号隔开）', 'area'),
          f('是否有关联声骸', '有关联声骸（填 1）'),
          f('实装版本', '实装版本'),
        ],
      },
    ],
    slots: [{ label: '头像', file: (n) => `声骸 ${n} 头像.png` }],
  },
  {
    key: 'role',
    label: '角色',
    prefix: '共鸣者',
    list: ['category', '共鸣者'],
    head: '__NOTOC__\n__NOEDITSECTION__\n[[分类:共鸣者]]\n{{面包屑|共鸣者}}',
    groups: [
      {
        tpl: '共鸣者/基本资料',
        title: '基本资料',
        fields: [
          f('名称', '名称'),
          f('实装日期', '实装日期（20241114）'),
          f('属性', '属性', 'select', ['冷凝', '热熔', '导电', '气动', '衍射', '湮灭']),
          f('英文名', '英文名'),
          f('共鸣能力', '共鸣能力'),
          f('简介', '简介', 'area'),
          f('武器', '武器', 'select', WEAPON_TYPES),
          f('品质', '品质', 'select', ['5', '4']),
          f('势力', '势力'),
          f('生日', '生日'),
          f('特殊料理', '特殊料理'),
          f('战斗风格', '战斗风格（逗号隔开）', 'area'),
          f('立绘宽度', '立绘宽度'),
          f('位置x', '立绘位置 X'),
          f('位置y', '立绘位置 Y'),
        ],
      },
      {
        tpl: '共鸣者/基础属性',
        title: '基础属性',
        fields: [
          f('生命', '1 级生命'),
          f('攻击', '1 级攻击'),
          f('防御', '1 级防御'),
          ...LEVELS.flatMap((lv) => ['生命', '攻击', '防御'].map((s) => f(`${lv}${s}`, `${lv} 级${s}`))),
          f('突破消耗材料总数', '突破消耗材料总数', 'area'),
        ],
      },
      {
        tpl: '共鸣者/技能',
        title: '技能',
        fields: [
          f('基础技能升级消耗', '基础技能升级消耗', 'area'),
          ...['常态攻击', '共鸣技能', '共鸣回路', '共鸣解放', '变奏技能'].flatMap((k) => [
            f(k, k),
            f(`${k}描述`, `${k}描述`, 'area'),
            f(`${k}倍率`, `${k}倍率`, 'area'),
          ]),
          f('延奏技能', '延奏技能'),
          f('延奏技能描述', '延奏技能描述', 'area'),
          ...[1, 2].flatMap((i) => [
            f(`固有技能${i}`, `固有技能 ${i}`),
            f(`固有技能${i}描述`, `固有技能 ${i} 描述`, 'area'),
            f(`固有技能${i}激活消耗`, `固有技能 ${i} 激活消耗`, 'area'),
          ]),
          ...[1, 2, 3, 4].flatMap((i) => [
            f(`属性加成${i}`, `属性加成 ${i}`),
            f(`属性加成${i}描述`, `属性加成 ${i} 描述`, 'area'),
            f(`属性加成${i}激活消耗`, `属性加成 ${i} 激活消耗`, 'area'),
          ]),
        ],
      },
      {
        tpl: '共鸣者/共鸣链',
        title: '共鸣链',
        fields: [1, 2, 3, 4, 5, 6].flatMap((i) => [f(`共鸣链${i}`, `共鸣链 ${i}`), f(`共鸣链${i}描述`, `共鸣链 ${i} 描述`, 'area')]),
      },
      {
        tpl: '共鸣者/档案',
        title: '档案',
        fields: [
          f('名称', '名称'),
          ...[1, 2, 3, 4, 5].flatMap((i) => [f(`故事${i}`, `故事 ${i}`), f(`故事${i}详情`, `故事 ${i} 详情`, 'area')]),
          ...[1, 2, 3].flatMap((i) => [
            f(`珍贵之物${i}`, `珍贵之物 ${i}`),
            f(`珍贵之物${i}详情`, `珍贵之物 ${i} 详情`, 'area'),
          ]),
          f('频谱检验报告', '频谱检验报告', 'area'),
          f('超频诊断报告', '超频诊断报告', 'area'),
        ],
      },
    ],
    slots: [
      { label: '头像', file: (n) => `角色 ${n} 头像.png` },
      { label: '立绘', file: (n) => `角色 ${n} 立绘.png` },
      ...[1, 2, 3].map((i) => ({ label: `珍贵之物 ${i}`, file: (n: string) => `角色 ${n} 珍贵之物 0${i}.png` })),
      ...[1, 2, 3, 4, 5, 6].map((i) => ({ label: `共鸣链 ${i}`, file: (n: string) => `${n}共鸣链${i}.png` })),
    ],
  },
  {
    key: 'achv',
    label: '成就',
    prefix: '成就',
    list: ['prefix', '成就/'],
    head: '{{左侧目录|开始}}',
    tail: '{{左侧目录|结束}}',
    groups: [
      {
        tpl: '成就',
        title: '成就',
        repeat: true,
        fields: [
          f('1', '名称'),
          f('2', '解锁条件', 'area'),
          f('3', '奖励'),
          f('4', '数量'),
          f('l', '档位（l）'),
          f('注释', '注释', 'area'),
        ],
      },
    ],
    slots: [],
  },
];

const CX = {
  cat: 'weapon',
  lists: {} as Record<string, string[]>,
  q: '',
  name: '',
  title: '',
  revid: 0,
  text: '',
  time: '',
  user: '',
  blocks: [] as Block[],
  imgs: {} as Record<string, { url: string; thumb: string }>,
  loading: false,
  // 刚在本机起的新条目，还没提交到 BWiki
  fresh: false,
};

const cur = (): CatDef => CATS.find((c) => c.key === CX.cat) ?? CATS[0];
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const STORE_KEY = 'bwiki.codexFields';

function loadCustom(): Record<string, CustomDef[]> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') as Record<string, CustomDef[]>;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function saveCustom(all: Record<string, CustomDef[]>): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(all));
  } catch {
    toast('这个字段没存上，本机存不了');
  }
}

const customDefs = (cat: CatDef, g: GroupDef, all: Record<string, CustomDef[]>): CustomDef[] =>
  (all[`${cat.key}|${g.tpl}`] ?? []).filter((c) => !g.fields.some((d) => d.key === c.key));

const groupOf = (b: Block): GroupDef | undefined => {
  const cat = cur();
  return b.tpl ? cat.groups.find((g) => g.tpl === b.tpl!.name) : cat.groups.find((g) => g.repeat);
};

const isLong = (v: string): boolean => v.length > 40 || v.includes('\n');

function matchEnd(text: string, s: number): number {
  let depth = 1;
  let j = s + 2;
  while (j < text.length) {
    if (text.startsWith('<!--', j)) {
      const c = text.indexOf('-->', j + 4);
      if (c < 0) return -1;
      j = c + 3;
    } else if (text.startsWith('{{', j)) {
      depth++;
      j += 2;
    } else if (text.startsWith('}}', j)) {
      depth--;
      j += 2;
      if (!depth) return j;
    } else j++;
  }
  return -1;
}

function paramsOf(text: string, from: number, to: number): Param[] {
  const out: Param[] = [];
  const parts: [number, number][] = [];
  let depth = 0;
  let start = from;
  for (let k = from; k < to; k++) {
    if (text.startsWith('{{', k) || text.startsWith('[[', k)) {
      depth++;
      k++;
    } else if (text.startsWith('}}', k) || text.startsWith(']]', k)) {
      depth--;
      k++;
    } else if (text[k] === '|' && depth === 0) {
      parts.push([start, k]);
      start = k + 1;
    }
  }
  parts.push([start, to]);
  let positional = 0;
  for (const [a, b] of parts.slice(1)) {
    let eq = -1;
    let d = 0;
    for (let k = a; k < b; k++) {
      if (text.startsWith('{{', k) || text.startsWith('[[', k)) {
        d++;
        k++;
      } else if (text.startsWith('}}', k) || text.startsWith(']]', k)) {
        d--;
        k++;
      } else if (text[k] === '=' && d === 0) {
        eq = k;
        break;
      }
    }
    const named = eq > a && text.slice(a, eq).trim() !== '';
    const raw = named ? text.slice(eq + 1, b) : text.slice(a, b);
    const vs = (named ? eq + 1 : a) + (raw.length - raw.trimStart().length);
    const ve = b - (raw.length - raw.trimEnd().length);
    out.push({ key: named ? text.slice(a, eq).trim() : String(++positional), start: vs, end: ve, value: text.slice(vs, ve) });
  }
  return out;
}

function parse(text: string): Tpl[] {
  const out: Tpl[] = [];
  let i = 0;
  while (i < text.length) {
    const s = text.indexOf('{{', i);
    if (s < 0) break;
    const e = matchEnd(text, s);
    if (e < 0) break;
    const first = paramsOf(text, s + 2, e - 2);
    const bar = text.indexOf('|', s + 2);
    const nameEnd = bar < 0 || bar > e - 2 ? e - 2 : bar;
    out.push({ name: text.slice(s + 2, nameEnd).trim(), start: s, end: e, params: first });
    i = e;
  }
  return out;
}

function buildBlocks(text: string, cat: CatDef): Block[] {
  const tpls = parse(text);
  const all = loadCustom();
  const blocks: Block[] = [];
  for (const g of cat.groups) {
    const custom = customDefs(cat, g, all);
    tpls
      .filter((t) => t.name === g.tpl)
      .forEach((t, n) => {
        const known: Field[] = g.fields.map((def) => {
          const p = t.params.find((x) => x.key === def.key);
          return { def, start: p?.start ?? -1, end: p?.end ?? -1, value: p?.value ?? '', tplEnd: t.end, custom: false };
        });
        const mine: Field[] = custom.map((c) => {
          const p = t.params.find((x) => x.key === c.key);
          const value = p?.value ?? '';
          return { def: f(c.key, c.label, isLong(value) ? 'area' : 'text'), start: p?.start ?? -1, end: p?.end ?? -1, value, tplEnd: t.end, custom: true };
        });
        const extra: Field[] = t.params
          .filter((p) => !g.fields.some((d) => d.key === p.key) && !custom.some((c) => c.key === p.key))
          .map((p) => ({
            def: f(p.key, p.key, isLong(p.value) ? 'area' : 'text'),
            start: p.start,
            end: p.end,
            value: p.value,
            tplEnd: t.end,
            custom: false,
          }));
        const title = g.repeat ? `第 ${n + 1} 条 · ${t.params[0]?.value ?? ''}` : g.title;
        blocks.push({ title, tpl: t, fields: [...known, ...mine, ...extra], repeat: !!g.repeat, removed: false, added: false });
      });
  }
  return blocks;
}

const ctl = (b: number, j: number): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null =>
  document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[data-cx-in="${b}:${j}"]`);

function readValue(b: number, j: number): string {
  const el = ctl(b, j);
  return el ? el.value.replace(/\r\n/g, '\n') : '';
}

function syncDraft(): void {
  CX.blocks.forEach((b, bi) =>
    b.fields.forEach((x, fi) => {
      const el = ctl(bi, fi);
      if (el) x.draft = el.value.replace(/\r\n/g, '\n');
    }),
  );
}

function buildText(): { text: string; changed: string[] } {
  const ops: { start: number; end: number; text: string; seq: number }[] = [];
  const changed: string[] = [];
  const rows: string[] = [];
  CX.blocks.forEach((b, bi) => {
    if (b.removed) {
      if (b.tpl) {
        const tail = CX.text[b.tpl.end] === '\n' ? 1 : 0;
        ops.push({ start: b.tpl.start, end: b.tpl.end + tail, text: '', seq: ops.length });
        changed.push(`移除${b.title}`);
      }
      return;
    }
    // 新条目里一个字段都没填的模板，提交时不带上去
    if (CX.fresh && b.tpl && !b.fields.some((x, fi) => (readValue(bi, fi) || x.value).trim())) {
      const tail = CX.text[b.tpl.end] === '\n' ? 1 : 0;
      ops.push({ start: b.tpl.start, end: b.tpl.end + tail, text: '', seq: ops.length });
      changed.push(`去掉空的${b.title}`);
      return;
    }
    if (b.added) {
      const vals = b.fields.map((_, fi) => readValue(bi, fi));
      if (!vals.some((v) => v.trim())) return;
      const named = b.fields.map((x, k) => (x.def.key === String(k + 1) ? vals[k] : null));
      const pos = named.filter((v): v is string => v !== null);
      const rest = b.fields.map((x, k) => (x.def.key === String(k + 1) ? null : [x.def.key, vals[k]])).filter((x): x is [string, string] => !!x && !!x[1].trim());
      rows.push(`{{${cur().groups.find((g) => g.repeat)!.tpl}|${pos.join('|')}${rest.map(([k, v]) => `|${k}=${v}`).join('')}}}`);
      changed.push('新增一条');
      return;
    }
    b.fields.forEach((x, fi) => {
      const v = readValue(bi, fi);
      if (v === x.value) return;
      changed.push(x.def.label);
      if (x.start >= 0) ops.push({ start: x.start, end: x.end, text: v, seq: ops.length });
      else if (v.trim()) {
        const at = x.tplEnd - 2;
        ops.push({ start: at, end: at, text: CX.text[at - 1] === '\n' ? `|${x.def.key}=${v}\n` : `\n|${x.def.key}=${v}`, seq: ops.length });
      }
    });
  });
  if (rows.length) {
    const live = CX.blocks.filter((b) => b.tpl && !b.removed);
    const dead = CX.blocks.filter((b) => b.tpl && b.removed);
    const at = live.length ? live[live.length - 1].tpl!.end : dead.length ? dead[0].tpl!.start : CX.text.length;
    ops.push({ start: at, end: at, text: `\n${rows.join('\n')}`, seq: ops.length });
  }
  ops.sort((a, b) => b.start - a.start || b.seq - a.seq);
  let text = CX.text;
  for (const o of ops) text = text.slice(0, o.start) + o.text + text.slice(o.end);
  return { text, changed };
}

// 条目列表：点开是一张带动画的下拉表，搜索框里打字时下面跟着筛
let selOpen = false;
// 上一次整块画出来的是哪条条目：换了才整块滑进来，平时小改动不重播
let shownKey = '';

function filtered(): string[] {
  return (CX.lists[cur().key] ?? []).filter((n) => !CX.q || n.toLowerCase().includes(CX.q.toLowerCase()));
}
function selItems(): string {
  const names = filtered();
  if (!names.length) return '<div class="cx-sel-none">没有叫这个名字的</div>';
  return names
    .map(
      (n, i) =>
        `<div class="cx-sel-it${n === CX.name ? ' on' : ''}" data-cx="pickSel" data-n="${esc(n)}" style="--i:${Math.min(i, 18)}"><span>${esc(n)}</span></div>`,
    )
    .join('');
}
function selHTML(): string {
  const nm = CX.name || (CX.lists[cur().key] ? '挑一条…' : '还没取到列表');
  return `<div class="cx-sel${selOpen ? ' open' : ''}" id="cx-selbox"><button class="inp cx-sel-btn" type="button" data-cx="openSel" aria-haspopup="listbox"><span class="cx-sel-nm${CX.name ? '' : ' ph'}">${esc(nm)}</span><i class="cx-sel-ar"></i></button><div class="cx-sel-list" role="listbox">${selItems()}</div></div>`;
}

function fieldHTML(b: number, j: number, x: Field): string {
  const id = `data-cx-in="${b}:${j}"`;
  const v = x.draft ?? x.value;
  const drop = x.custom
    ? `<button class="cx-drop" type="button" data-cx="dropField" data-b="${b}" data-j="${j}" title="去掉这个字段（以后这类条目都不再显示）">×</button>`
    : '';
  if (x.def.type === 'select') {
    const opts = [...(x.def.options ?? [])];
    if (v && !opts.includes(v)) opts.unshift(v);
    return `<label class="field"><span>${esc(x.def.label)}</span><select class="inp" ${id}><option value=""${v ? '' : ' selected'}></option>${opts.map((o) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  }
  if (x.def.type === 'area') {
    const rows = Math.min(14, Math.max(2, Math.ceil(v.length / 60)));
    return `<label class="field wide"><span>${esc(x.def.label)}${drop}</span><textarea class="inp area" rows="${rows}" spellcheck="false" ${id}>\n${esc(v)}</textarea></label>`;
  }
  return `<label class="field"><span>${esc(x.def.label)}${drop}</span><input class="inp" value="${esc(v)}" spellcheck="false" autocomplete="off" ${id}></label>`;
}

function blockHTML(b: Block, i: number): string {
  if (b.removed) {
    return `<div class="fset gone" data-b="${i}"><div class="fset-t"><span>${esc(b.title)}</span><button class="linkbtn" data-cx="undo" data-b="${i}"><span>刚才移除了，点这里撤销</span></button></div></div>`;
  }
  const rm = b.repeat ? `<button class="linkbtn" data-cx="rm" data-b="${i}"><span>移除这条</span></button>` : '';
  const ops = `<span class="fset-ops"><button class="linkbtn" data-cx="addField" data-b="${i}"><span>添加字段</span></button>${rm}</span>`;
  return `<div class="fset" data-b="${i}" style="--i:${Math.min(i, 10)}"><div class="fset-t"><span>${esc(b.title)}</span>${ops}</div><div class="row g2f">${b.fields.map((x, j) => fieldHTML(i, j, x)).join('')}</div></div>`;
}

function slotsHTML(cat: CatDef): string {
  if (!cat.slots.length) return '';
  const items = cat.slots
    .map((s, i) => {
      const file = s.file(CX.name);
      const im = CX.imgs[file];
      const thumb = im ? `<img src="${esc(im.thumb)}" alt="">` : '<span>还没有</span>';
      const open = im ? `<a class="btn ghost sm lk" href="${wikiPage(`文件:${file}`)}" target="_blank" rel="noopener"><span>去 BWiki 看</span></a>` : '';
      return `<div class="cx-img"><div class="cx-thumb">${thumb}</div><div class="cx-img-b"><div class="cx-file"><span>${esc(s.label)}</span><code>${esc(file)}</code></div><div class="cx-img-ops"><button class="btn sec sm" data-cx="pick" data-s="${i}"><span>${im ? '换一张' : '上传本机图片'}</span></button><button class="btn ghost sm" data-cx="url" data-s="${i}"><span>从网址扒图</span></button>${open}</div></div></div>`;
    })
    .join('');
  const note = CX.fresh
    ? '页面还没提交，先把页面提交了再传图；不是 PNG 的会先转成 PNG'
    : '这里传上去就直接换 BWiki 上的图了，不走预览；不是 PNG 的会先转成 PNG';
  return `<div class="panel mt16"><div class="panel-h"><span class="panel-t">图片</span><span class="cx-note">${note}</span></div><div class="panel-b cx-imgs">${items}</div></div>`;
}

function entryHTML(cat: CatDef): string {
  const add = cat.groups.some((g) => g.repeat)
    ? `<div class="mt16"><button class="btn sec sm" data-cx="add"><span>新增一条</span></button></div>`
    : '';
  const meta = CX.fresh
    ? '<span class="cx-meta"><span>还没提交到 BWiki，填好字段再点「生成预览」</span></span>'
    : `<span class="cx-meta"><span>版本 #${CX.revid} · ${esc(CX.user || '不知道谁')} 最后修改 ${clock(new Date(CX.time))}</span></span>`;
  const open = CX.fresh
    ? ''
    : `<a class="btn ghost sm lk" href="${wikiPage(CX.title)}" target="_blank" rel="noopener"><span>在 BWiki 打开</span></a>`;
  const raw = CX.fresh ? '提交后的原文（现在还没提交）' : '线上原文';
  return `<div class="panel mt16 cx"><div class="panel-h"><span class="panel-t">${esc(CX.title)}</span>${meta}<span class="cx-acts">${open}<button class="btn pri sm" data-cx="preview"><i class="ico i-eye"></i><span>生成预览</span></button></span></div>
    <div class="panel-b">${CX.blocks.map(blockHTML).join('')}${add}</div></div>
    ${slotsHTML(cat)}
    <div class="panel mt16"><div class="panel-h"><span class="panel-t">${raw}</span></div><div class="panel-b"><pre class="raw">${esc(CX.text)}</pre></div></div>`;
}

function render(): void {
  const root = document.getElementById('view-codex');
  if (!root) return;
  syncDraft();
  const cat = cur();
  const tabs = CATS.map(
    (c) => `<span class="tab ${c.key === CX.cat ? 'on' : ''}" data-cx="cat" data-k="${c.key}"><span>${c.label}</span></span>`,
  ).join('');
  const total = (CX.lists[cat.key] ?? []).length;
  const hint = '<div class="panel mt16"><div class="panel-b"><div class="empty"><span';
  const body = CX.loading
    ? `${hint} class="cx-load">正在读取…</span></div></div></div>`
    : CX.title
      ? entryHTML(cat)
      : `${hint}>上面挑一条条目，这里就显示它的字段</span></div></div></div>`;
  const key = `${CX.cat}|${CX.title}|${CX.revid}`;
  const enter = key !== shownKey;
  shownKey = key;
  root.innerHTML = `<div class="panel"><div class="panel-h"><div class="tabs">${tabs}</div></div><div class="panel-b cx-pick">
      <label class="field"><span>搜索</span><div class="cx-q"><input class="inp" id="cx-q" value="${esc(CX.q)}" placeholder="输入名字" autocomplete="off"></div></label>
      <label class="field"><span>${cat.label}条目${total ? `（${total} 条）` : ''}</span>${selHTML()}</label>
      <span class="cx-pick-ops"><button class="btn sec" data-cx="load"><span>读取</span></button><button class="btn ghost" data-cx="newEntry"><span>新增图鉴</span></button></span>
    </div></div><div class="cx-body${enter ? ' cx-in' : ''}">${body}</div>`;
}

function clearEntry(): void {
  CX.name = '';
  CX.title = '';
  CX.text = '';
  CX.revid = 0;
  CX.blocks = [];
  CX.imgs = {};
  CX.fresh = false;
}

// 新条目的骨架：这类条目用到的模板都先摆上，名字先填进去
function shell(cat: CatDef, name: string): string {
  const body = cat.groups
    .map((g) => {
      if (g.repeat) {
        const blanks = g.fields.filter((x) => /^\d+$/.test(x.key)).slice(1).map(() => '|').join('');
        return `{{${g.tpl}|${name}${blanks}}}`;
      }
      const named = g.fields.some((x) => x.key === '名称') ? `|名称=${name}\n` : '';
      return `{{${g.tpl}\n${named}}}`;
    })
    .join('\n');
  return [cat.head, body, cat.tail].filter(Boolean).join('\n');
}

async function ensureList(): Promise<void> {
  const cat = cur();
  if (!CX.lists[cat.key]) {
    CX.loading = true;
    render();
    try {
      const head = `${cat.prefix}/`;
      const titles = await window.bwiki.codexList(cat.list[0], cat.list[1]);
      CX.lists[cat.key] = titles.filter((t) => t.startsWith(head)).map((t) => t.slice(head.length));
    } catch (e) {
      CX.lists[cat.key] = [];
      toast(`没取到${cat.label}列表：${msg(e)}`);
    } finally {
      CX.loading = false;
      render();
    }
  }
  const first = CX.lists[cat.key][0];
  if (!CX.name && first) await loadEntry(first);
}

// keep 为真时读不到线上也不清掉本机这份草稿
async function loadEntry(name: string, keep = false): Promise<void> {
  const cat = cur();
  CX.loading = true;
  if (!keep) {
    CX.name = name;
    CX.fresh = false;
  }
  render();
  try {
    const p = await window.bwiki.page(`${cat.prefix}/${name}`);
    const blocks = buildBlocks(p.text, cat);
    const imgs = cat.slots.length ? await window.bwiki.images(cat.slots.map((s) => s.file(name))) : {};
    CX.title = p.title;
    CX.revid = p.revid;
    CX.text = p.text;
    CX.time = p.time;
    CX.user = p.user;
    CX.blocks = blocks;
    CX.imgs = imgs;
    CX.fresh = false;
  } catch (e) {
    if (keep) return;
    clearEntry();
    toast(`没读到「${cat.prefix}/${name}」：${msg(e)}`);
  } finally {
    CX.loading = false;
    render();
  }
}

function setCat(key: string): void {
  if (CX.cat === key) return;
  CX.cat = key;
  CX.q = '';
  selOpen = false;
  clearEntry();
  render();
  void ensureList();
}

function preview(): void {
  if (!CX.title) return;
  const { text, changed } = buildText();
  const more = changed.length > 3 ? '等' : '';
  const what = changed.length ? `（${changed.slice(0, 3).join('、')}${more}）` : '';
  if (CX.fresh) {
    if (text === CX.text) return toast('还没填内容，先填几个字段再提交');
    const filled = CX.blocks.flatMap((b, bi) =>
      b.fields.filter((x, fi) => (readValue(bi, fi) || x.value).trim()).map((x) => x.def.label),
    );
    const rest = filled.length > 3 ? '等' : '';
    openDiffFor(
      { title: CX.title, revid: 0, text: CX.text },
      text,
      `新增${cur().label}图鉴：${CX.name}（${filled.slice(0, 3).join('、')}${rest}）`,
      created,
    );
    return;
  }
  const summary = `更新${cur().label}图鉴：${CX.name}${what}`;
  openDiffFor({ title: CX.title, revid: CX.revid, text: CX.text }, text, summary, () => loadEntry(CX.name));
}

// 新条目提交成功后：名字进列表，再从线上读一遍；没建成的话草稿留在本机
async function created(): Promise<void> {
  const cat = cur();
  const list = CX.lists[cat.key] ?? [];
  if (!list.includes(CX.name)) {
    CX.lists[cat.key] = [...list, CX.name].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
  }
  await loadEntry(CX.name, true);
}

function askName(): Promise<string | null> {
  const cat = cur();
  return askBox(
    `新增${cat.label}图鉴`,
    `<label class="field"><span>名字</span><input class="inp" id="cx-new" placeholder="比如：安魂" spellcheck="false" autocomplete="off"></label><p class="lg-msg">会在 BWiki 上新建「${esc(cat.prefix)}/名字」。先在这里把字段填好，预览没问题再提交。</p>`,
    '下一步',
    () => (document.getElementById('cx-new') as HTMLInputElement).value.trim(),
  );
}

async function newEntry(): Promise<void> {
  const cat = cur();
  const name = await askName();
  if (name === null) return;
  if (!name) return toast('先填上名字');
  if (/[\/\\{}[\]|<>#:：]/.test(name)) return toast('名字里不能带 / \\ { } [ ] | < > # : 这些符号');
  const title = `${cat.prefix}/${name}`;
  CX.loading = true;
  render();
  let exists = true;
  try {
    await window.bwiki.page(title);
  } catch (e) {
    if (!msg(e).startsWith('BWiki 上没有')) {
      CX.loading = false;
      render();
      return toast(`没法确认「${title}」在不在：${msg(e)}`);
    }
    exists = false;
  }
  if (exists) {
    CX.loading = false;
    toast(`BWiki 上已经有「${title}」了，直接给你打开`);
    await loadEntry(name);
    return;
  }
  const text = shell(cat, name);
  CX.name = name;
  CX.title = title;
  CX.revid = 0;
  CX.time = '';
  CX.user = '';
  CX.text = text;
  CX.blocks = buildBlocks(text, cat);
  CX.imgs = {};
  CX.fresh = true;
  CX.q = '';
  selOpen = false;
  CX.loading = false;
  render();
}

function addRow(): void {
  const cat = cur();
  const g = cat.groups.find((x) => x.repeat);
  if (!g) return;
  const fields: Field[] = [
    ...g.fields.map((def) => ({ def, start: -1, end: -1, value: '', tplEnd: 0, custom: false })),
    ...customDefs(cat, g, loadCustom()).map((c) => ({ def: f(c.key, c.label), start: -1, end: -1, value: '', tplEnd: 0, custom: true })),
  ];
  CX.blocks.push({ title: '新增的一条', tpl: null, repeat: true, removed: false, added: true, fields });
  render();
  const el = document.querySelector<HTMLElement>(`#view-codex .fset[data-b="${CX.blocks.length - 1}"]`);
  el?.classList.add('cx-new');
  el?.scrollIntoView({ block: 'center' });
  el?.querySelector('input')?.focus();
}

function addField(b: number): void {
  const blk = CX.blocks[b];
  const g = blk && groupOf(blk);
  if (!g) return;
  void askField().then((raw) => {
    if (!raw) return;
    const { key, label } = JSON.parse(raw) as CustomDef;
    if (/[=|{}[\]\n]/.test(key)) return toast('字段名里不能带 = | { } [ ] 这些符号');
    if (blk.fields.some((x) => x.def.key === key)) return toast('这条里已经有这个字段了');
    blk.fields.push({ def: f(key, label), start: -1, end: -1, value: '', tplEnd: blk.tpl?.end ?? 0, custom: true });
    const all = loadCustom();
    const id = `${cur().key}|${g.tpl}`;
    const list = all[id] ?? [];
    if (!list.some((c) => c.key === key)) {
      all[id] = [...list, { key, label }];
      saveCustom(all);
    }
    render();
    const el = ctl(b, blk.fields.length - 1);
    el?.closest('.field')?.classList.add('cx-new');
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  });
}

function dropField(b: number, j: number): void {
  const blk = CX.blocks[b];
  const x = blk?.fields[j];
  const g = blk && groupOf(blk);
  if (!x?.custom || !g) return;
  blk.fields.splice(j, 1);
  const all = loadCustom();
  const id = `${cur().key}|${g.tpl}`;
  const list = (all[id] ?? []).filter((c) => c.key !== x.def.key);
  if (list.length) all[id] = list;
  else delete all[id];
  saveCustom(all);
  render();
}

interface Pending {
  yes: (ok: boolean) => void;
  read: () => string | null;
}

let pending: Pending | null = null;

function askBox(title: string, body: string, yesLabel: string, read: () => string | null): Promise<string | null> {
  return new Promise((resolve) => {
    pending = {
      read,
      yes: (ok) => {
        const v = ok ? read() : null;
        pending = null;
        closeModal();
        resolve(v);
      },
    };
    openModal(
      `<div class="dlg-h"><span class="dlg-t">${esc(title)}</span><button class="xbtn" data-cx="no"><i class="ico i-close"></i></button></div><div class="dlg-b">${body}</div><div class="dlg-f"><button class="btn ghost" data-cx="no"><span>取消</span></button><button class="btn pri" data-cx="yes"><span>${esc(yesLabel)}</span></button></div>`,
      true,
    );
    document.querySelector<HTMLElement>('#dlg input')?.focus();
  });
}

function askField(): Promise<string | null> {
  return askBox(
    '添加字段',
    `<label class="field"><span>字段名（模板里的参数名）</span><input class="inp" id="cx-fk" placeholder="比如：获取途径" spellcheck="false" autocomplete="off"></label><label class="field mt16"><span>显示名（不填就同字段名）</span><input class="inp" id="cx-fl" spellcheck="false" autocomplete="off"></label>`,
    '添加',
    () => {
      const key = (document.getElementById('cx-fk') as HTMLInputElement).value.trim();
      const label = (document.getElementById('cx-fl') as HTMLInputElement).value.trim();
      return key ? JSON.stringify({ key, label: label || key }) : null;
    },
  );
}

async function asPng(img: ImageFile): Promise<Uint8Array> {
  const b = img.bytes;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return b;
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(b)]));
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((x) => (x ? resolve(x) : reject(new Error('这张图转不了格式'))), 'image/png'),
  );
  return new Uint8Array(await png.arrayBuffer());
}

async function uploadSlot(i: number, get: () => Promise<ImageFile | null>): Promise<void> {
  const cat = cur();
  const file = cat.slots[i].file(CX.name);
  const exists = !!CX.imgs[file];
  let img: ImageFile | null;
  try {
    img = await get();
  } catch (e) {
    toast(msg(e));
    return;
  }
  if (!img) return;
  if (exists) {
    const ok = await askBox(
      '换图',
      `<p class="lg-tip">BWiki 上已经有「${esc(file)}」了，要换成这张新图吗？</p>`,
      '换掉',
      () => '1',
    );
    if (!ok) return;
  }
  try {
    toast(`正在传到 BWiki：${file}`);
    await window.bwiki.upload(file, await asPng(img), exists);
    CX.imgs = await window.bwiki.images(cat.slots.map((s) => s.file(CX.name)));
    toast(`已经换好：${file}`);
  } catch (e) {
    toast(msg(e));
  }
  render();
}

function askUrl(file: string): Promise<string | null> {
  return askBox(
    '从网址扒图',
    `<label class="field"><span>图片网址</span><input class="inp" id="cx-url" placeholder="https://…" spellcheck="false" autocomplete="off"></label><p class="lg-msg">应用先把这张图下载下来，再传到 BWiki 上「${esc(file)}」的位置。</p>`,
    '下载',
    () => (document.getElementById('cx-url') as HTMLInputElement).value.trim() || null,
  );
}

document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const t = el.closest<HTMLElement>('[data-cx]');
  // 条目列表开着时，点别处就收起来
  if (selOpen && !el.closest('#cx-selbox')) {
    selOpen = false;
    document.getElementById('cx-selbox')?.classList.remove('open');
  }
  if (!t) return;
  const act = t.dataset.cx;
  if (act === 'nav') void ensureList();
  else if (act === 'cat') setCat(t.dataset.k!);
  else if (act === 'openSel') {
    const box = document.getElementById('cx-selbox');
    if (!box) return;
    selOpen = !box.classList.contains('open');
    box.classList.toggle('open', selOpen);
    box.querySelector<HTMLElement>('.cx-sel-it.on')?.scrollIntoView({ block: 'nearest' });
  } else if (act === 'pickSel') {
    selOpen = false;
    void loadEntry(t.dataset.n!);
  } else if (act === 'load') {
    if (CX.name) void loadEntry(CX.name);
  } else if (act === 'newEntry') void newEntry();
  else if (act === 'preview') preview();
  else if (act === 'add') addRow();
  else if (act === 'addField') addField(+t.dataset.b!);
  else if (act === 'dropField') dropField(+t.dataset.b!, +t.dataset.j!);
  else if (act === 'rm') {
    CX.blocks[+t.dataset.b!].removed = true;
    render();
  } else if (act === 'undo') {
    CX.blocks[+t.dataset.b!].removed = false;
    render();
  } else if (act === 'pick') void uploadSlot(+t.dataset.s!, () => window.bwiki.pickImage());
  else if (act === 'url') {
    void uploadSlot(+t.dataset.s!, async () => {
      const url = await askUrl(cur().slots[+t.dataset.s!].file(CX.name));
      return url ? window.bwiki.fetchImage(url) : null;
    });
  } else if (act === 'yes') pending?.yes(true);
  else if (act === 'no') pending?.yes(false);
});

document.addEventListener('input', (e) => {
  if ((e.target as HTMLElement).id !== 'cx-q') return;
  CX.q = (e.target as HTMLInputElement).value.trim();
  const box = document.getElementById('cx-selbox');
  const list = box?.querySelector<HTMLElement>('.cx-sel-list');
  if (!box || !list) return;
  // 边打字边把筛出来的条目列在下面
  selOpen = true;
  box.classList.add('open');
  list.classList.add('still');
  list.innerHTML = selItems();
});

document.addEventListener('keydown', (e) => {
  const id = (e.target as HTMLElement).id;
  if (e.key === 'Enter' && (id === 'cx-url' || id === 'cx-fk' || id === 'cx-fl' || id === 'cx-new')) pending?.yes(true);
  else if (e.key === 'Enter' && id === 'cx-q') {
    const first = filtered()[0];
    if (!first) return;
    selOpen = false;
    void loadEntry(first);
  } else if (e.key === 'Escape' && selOpen) {
    selOpen = false;
    document.getElementById('cx-selbox')?.classList.remove('open');
  }
});

new MutationObserver(() => {
  if (pending && !document.getElementById('mask')!.classList.contains('on')) pending.yes(false);
}).observe(document.getElementById('mask')!, { attributes: true, attributeFilter: ['class'] });

render();

export {};
