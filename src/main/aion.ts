// Aion 首页「活动唤取配置」页的改法：只在 <onlyinclude><nowiki>…</nowiki></onlyinclude> 里动，其它原样留着。
// 新一期的池子按页面里现成的池子当样板，素材按文件名去 BWiki 上查地址。
import { createHash } from 'node:crypto';
import { beijingMs, type KuroData, type PoolPeriod } from './kuro';
import { imageInfo } from './wiki';

export const AION_PAGE = '首页（Aion测试）/活动唤取配置';

const OPEN = '<onlyinclude><nowiki>';
const CLOSE = '</nowiki></onlyinclude>';

type Kind = 'char' | 'weapon';

interface Pool {
  id: string;
  kind: Kind;
  isRecall: boolean;
  category: string;
  title: string;
  dockTitle: string;
  thumbFile: string;
  thumb: string;
  endTime: string;
  up5: Record<string, unknown>;
  options: unknown[];
  up4Label: string;
  up4: Record<string, unknown>[];
  [k: string]: unknown;
}

export interface AionRow {
  label: string;
  on: string;
  src: string;
  same: boolean;
  keep?: boolean; // 这一项软件不动，沿用线上的写法
}

export interface AionPlan {
  // same：和库街区一致；ready：能改，newText 就是改完的整页；missing：换期要用的图还缺；
  // blocked：结构对不上，得手动整理；unreadable：页面里的配置读不了
  status: 'same' | 'ready' | 'missing' | 'blocked' | 'unreadable';
  expired: boolean; // 页面上的活动池已经过了结束时间
  rows: AionRow[];
  missing: string[];
  notes: string[];
  hints: string[];
  summary: string;
  newText: string;
}

interface Asset {
  key: string;
  names: string[]; // 前面的优先
  need: boolean;
}

// 一期五星要用的图：名字跟 Aion 页面自己的规则走
function assetsOf(kind: Kind, name: string): Asset[] {
  if (kind === 'char') {
    return [
      { key: 'cardArt', names: [`角色 ${name} 首页.png`], need: true },
      { key: 'spineSkel', names: [`${name}Spine数据 唤取原版.svg`, `${name}Spine数据.svg`], need: true },
      { key: 'spineTex', names: [`${name}Spine贴图4K.svg`], need: true },
      { key: 'spineBg', names: [`${name} 唤取立绘背景.jpg`, `${name}Spine背景.jpg`], need: false },
      { key: 'thumb', names: [`唤取缩略_${name}.jpg`], need: false },
    ];
  }
  return [
    { key: 'weaponArt', names: [`武器唤取立绘 ${name}.png`], need: true },
    { key: 'scene', names: [`武器唤取背景 ${name}.jpg`], need: true },
    { key: 'glyph', names: [`武器唤取字纹 ${name}.png`], need: false },
    { key: 'cardArt', names: [`武器定向卡面 ${name}.png`], need: false },
    { key: 'plate', names: [`武器唤取演出 ${name}.jpg`], need: false },
    { key: 'plateMask', names: [`武器唤取透明度 ${name}.png`], need: false },
    { key: 'motion', names: [`武器唤取循环 ${name}.svg`], need: false },
    { key: 'thumb', names: [`武器唤取演出缩略 ${name}.jpg`, `武器唤取缩略 ${name}.jpg`], need: false },
  ];
}

const iconFile = (kind: Kind, name: string): string =>
  kind === 'char' ? `角色 ${name} 头像.png` : `武器 ${name}.png`;
const entryHref = (kind: Kind, name: string): string =>
  `/wutheringwaves/${kind === 'char' ? '共鸣者' : '武器'}/${name}`;

function buildPool(
  kind: Kind,
  tpl: Pool,
  title: string,
  five: string,
  src: PoolPeriod,
  urls: Record<string, { url: string }>,
): { pool: Pool; missing: string[] } {
  const found: Record<string, { file: string; url: string }> = {};
  const missing: string[] = [];
  for (const a of assetsOf(kind, five)) {
    const hit = a.names.find((n) => urls[n]?.url);
    if (hit) found[a.key] = { file: hit, url: urls[hit].url };
    else if (a.need) missing.push(a.names[a.names.length - 1]);
  }
  const pair = (target: Record<string, unknown>, key: string, fileKey: string): void => {
    const f = found[key];
    if (f) {
      target[fileKey] = f.file;
      target[key] = f.url;
    }
  };
  const up5: Record<string, unknown> = { name: five, objectType: kind === 'char' ? '共鸣者' : '武器' };
  let thumbFile = '';
  let thumb = '';
  if (kind === 'char') {
    pair(up5, 'cardArt', 'cardFile');
    for (const k of ['spineSkel', 'spineTex', 'spineBg']) up5[k] = found[k]?.url ?? '';
    for (const k of ['spineSkel', 'spineTex', 'spineBg']) if (found[k]) up5[`${k}File`] = found[k].file;
    Object.assign(up5, { spineZoom: 0.94, spineOffX: -0.1, spineOffY: 0 });
    if (found.thumb) {
      thumbFile = found.thumb.file;
      thumb = found.thumb.url;
    } else if (found.cardArt) {
      thumbFile = found.cardArt.file;
      thumb = found.cardArt.url;
    }
  } else {
    pair(up5, 'weaponArt', 'weaponFile');
    pair(up5, 'glyph', 'glyphFile');
    pair(up5, 'cardArt', 'cardFile');
    pair(up5, 'scene', 'sceneFile');
    pair(up5, 'plate', 'plateFile');
    pair(up5, 'plateMask', 'plateMaskFile');
    pair(up5, 'motion', 'motionFile');
    if (found.thumb) {
      thumbFile = found.thumb.file;
      thumb = found.thumb.url;
    } else if (found.weaponArt) {
      thumbFile = found.weaponArt.file;
      thumb = found.weaponArt.url;
    }
  }
  // 上一期填了四星，这一期也填；上一期是空的，这一期照旧留空
  const up4 = (tpl.up4 ?? []).length
    ? src.four.map((n) => {
        const icon = urls[iconFile(kind, n)]?.url;
        return { name: n, ...(icon ? { icon } : {}), href: entryHref(kind, n) };
      })
    : [];
  const pool: Pool = {
    id: createHash('md5').update(`${kind}|${title}|${src.start}|${five}`).digest('hex'),
    kind,
    isRecall: false,
    category: tpl.category,
    title,
    dockTitle: five,
    thumbFile,
    thumb,
    endTime: src.end,
    rule1: tpl.rule1,
    rule2: tpl.rule2,
    recallRule: tpl.recallRule,
    up5,
    options: [],
    up4Label: tpl.up4Label,
    up4,
  };
  return { pool, missing };
}

const row = (label: string, on: string, src: string): AionRow => ({ label, on, src, same: on === src });
const list = (xs: string[]): string => xs.filter(Boolean).join('、') || '（没填）';

// 结束时间：三个池子都跟库街区一样才算一致，显示时只写一个
function endRow(label: string, on: Pool[], src: string): AionRow {
  const ends = on.map((p) => String(p.endTime ?? ''));
  const same = ends.every((e) => e === src);
  return { label, on: same ? src : ends.join(' / '), src, same };
}

// 四星：页面上没填就照旧留空，填了就得跟库街区一样
function fourRow(label: string, on: Pool[], src: string[], hints: string[]): AionRow {
  const names = (on[0].up4 ?? []).map((u) => String(u.name ?? ''));
  if (!names.length) {
    hints.push(`${label.replace(' 四星', '')}的四星页面上没填，软件照旧留空；库街区是 ${list(src)}`);
    return { label, on: '（没填）', src: list(src), same: true, keep: true };
  }
  return row(label, list(names), list(src));
}

export async function planAion(text: string, kuro: KuroData): Promise<AionPlan> {
  const empty = (status: AionPlan['status'], notes: string[]): AionPlan => ({
    status,
    expired: false,
    rows: [],
    missing: [],
    notes,
    hints: [],
    summary: '',
    newText: '',
  });
  const a = text.indexOf(OPEN);
  const b = a < 0 ? -1 : text.indexOf(CLOSE, a);
  let json: { pools?: Pool[] };
  try {
    if (b < 0) throw new Error('no block');
    json = JSON.parse(text.slice(a + OPEN.length, b));
  } catch {
    return empty('unreadable', ['页面上没找到能读的配置']);
  }
  const pools: Pool[] = Array.isArray(json.pools) ? json.pools : [];
  const now = Date.now();
  const event = pools.filter((p) => !p.isRecall);
  const expired =
    event.length > 0 && event.every((p) => { const ms = beijingMs(String(p.endTime ?? '')); return !!ms && ms <= now; });
  const rows: AionRow[] = [];
  const notes: string[] = [];
  const hints: string[] = [];
  const replaced = new Map<Kind, PoolPeriod>();
  let changed = false;

  for (const kind of ['char', 'weapon'] as Kind[]) {
    const label = kind === 'char' ? '角色' : '武器';
    const src = kind === 'char' ? kuro.role : kuro.weapon;
    const on = pools.filter((p) => p.kind === kind && !p.isRecall);
    if (!src) {
      notes.push(`${label}池：库街区没给新一期的数据`);
      continue;
    }
    if (src.ended) {
      notes.push(`${label}池：库街区上也还是上一期，等它更新`);
      continue;
    }
    if (on.length !== 3) {
      notes.push(`${label}池：页面上有 ${on.length} 个活动池，不是 3 个，先手动整理`);
      continue;
    }
    const onNames = on.map((p) => String(p.dockTitle ?? '').trim());
    rows.push(endRow(`${label}池 结束时间`, on, src.end));
    rows.push(fourRow(`${label}池 四星`, on, src.four, hints));
    if (onNames.every((n) => src.pools.some((x) => x.five === n))) {
      // 还是这一期：只把时间和池名对一遍
      on.forEach((p, i) => {
        const s = src.pools.find((x) => x.five === onNames[i])!;
        if (kind === 'char') {
          rows.push(row(`${label}池 ${i + 1} 池名`, String(p.title ?? ''), s.title));
          if (p.title !== s.title) {
            p.title = s.title;
            changed = true;
          }
        }
        rows.push(row(`${label}池 ${i + 1} 五星`, onNames[i], s.five));
        if (p.endTime !== src.end) {
          p.endTime = src.end;
          changed = true;
        }
      });
    } else {
      // 换期：三个池子整组换掉
      src.pools.forEach((s, i) => {
        if (kind === 'char') rows.push(row(`${label}池 ${i + 1} 池名`, String(on[i].title ?? ''), s.title));
        rows.push(row(`${label}池 ${i + 1} 五星`, onNames[i], s.five));
      });
      replaced.set(kind, src);
    }
  }

  let missing: string[] = [];
  if (replaced.size) {
    const wanted = new Set<string>();
    for (const [kind, src] of replaced) {
      for (const s of src.pools) for (const a of assetsOf(kind, s.five)) for (const n of a.names) wanted.add(n);
      if (pools.find((p) => p.kind === kind && !p.isRecall)?.up4?.length) {
        for (const n of src.four) wanted.add(iconFile(kind, n));
      }
    }
    const urls = await imageInfo([...wanted]);
    const fresh = new Map<Kind, Pool[]>();
    for (const [kind, src] of replaced) {
      const tpl = pools.find((p) => p.kind === kind && !p.isRecall)!;
      const built = src.pools.map((s) =>
        buildPool(kind, tpl, kind === 'char' ? s.title : String(tpl.title ?? ''), s.five, src, urls),
      );
      missing = missing.concat(...built.map((x) => x.missing));
      fresh.set(kind, built.map((x) => x.pool));
    }
    if (!missing.length) {
      // 新池子放回原来那几个活动池的位置上
      const next: Pool[] = [];
      const queue = new Map([...fresh].map(([k, v]) => [k, [...v]]));
      for (const p of pools) {
        const q = p.isRecall ? undefined : queue.get(p.kind);
        if (q) {
          const n = q.shift();
          if (n) next.push(n);
        } else next.push(p);
      }
      json.pools = next;
      changed = true;
    }
  }

  if (missing.length) {
    return { status: 'missing', expired, rows, missing: [...new Set(missing)], notes, hints, summary: '', newText: '' };
  }
  if (!changed) {
    return { status: notes.length ? 'blocked' : 'same', expired, rows, missing: [], notes, hints, summary: '', newText: '' };
  }
  const names = [...replaced.values()].flatMap((s) => s.pools.map((p) => p.five));
  const summary = names.length
    ? `活动唤取换期：${names.join(' / ')}（库街区）`
    : `活动唤取：时间改成 ${(kuro.role ?? kuro.weapon)?.end ?? ''}（库街区）`;
  return {
    status: 'ready',
    expired,
    rows,
    missing: [],
    notes,
    hints,
    summary,
    newText: text.slice(0, a + OPEN.length) + JSON.stringify(json, null, 2) + text.slice(b),
  };
}
