// encore.moe 的数据：四个常驻活动的当期内容、角色和武器名单。
// 取回来的是接口里的原始字段，这里把它们改成 BWiki 模板认的写法。
import { net } from 'electron';

const BASE = 'https://api-v2.encore.moe/api';
const LANG = 'zh-Hans';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';

export type Modules = Record<string, Record<string, string>>;
export type NameList = [string, number, string | number][];

const COLOR2ELEM: Record<string, string> = {
  '#fbcaad': '热熔',
  '#ebb0ff': '导电',
  '#a2fbfc': '冷凝',
  '#f8e56c': '衍射',
  '#fcc4db': '湮灭',
  '#55ffb5': '气动',
  '#c7ffed': '气动',
  '#f8e56cff': '衍射',
};
const ELEMENT_ID: Record<number, string> = {
  0: '物理',
  1: '冷凝',
  2: '热熔',
  3: '导电',
  4: '气动',
  5: '衍射',
  6: '湮灭',
};
const ATTRS = ['冷凝', '热熔', '导电', '气动', '衍射', '湮灭'];
// 这些敌人的抗性接口里不准，游戏里是全抗性相同
const NO_RESIST = new Set(['矩阵奇藏']);

async function get(path: string): Promise<any> {
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await net.fetch(`${BASE}/${path}`, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('数据站没给数据');
      return await res.json();
    } catch {
      if (i < 3) await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  throw new Error('连不上数据站');
}

// ---------- 文本转换 ----------

function spanRepl(mode: 'element' | 'skill') {
  return (_: string, color: string, inner: string): string => {
    if (mode === 'skill') return `{{颜色|技能|${inner}}}`;
    const elem = COLOR2ELEM[color.toLowerCase()];
    if (elem) return `{{颜色|${elem}|${inner}}}`;
    // 色表里没有：看文字本身是不是属性名，是就照样上色
    for (const a of ATTRS) {
      if (inner.trim() === a || inner.trim() === `${a}抗性`) return `{{颜色|${a}|${inner}}}`;
    }
    return inner;
  };
}

// 把文本切成（是不是模板块, 内容），上色时只动模板块外面的部分
function splitOutTemplates(text: string): [boolean, string][] {
  const out: [boolean, string][] = [];
  let buf = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    if (text.startsWith('{{', i)) {
      let depth = 1;
      let j = i + 2;
      while (j < n && depth) {
        if (text.startsWith('{{', j)) {
          depth++;
          j += 2;
        } else if (text.startsWith('}}', j)) {
          depth--;
          j += 2;
        } else j++;
      }
      if (depth === 0) {
        if (buf) {
          out.push([false, buf]);
          buf = '';
        }
        out.push([true, text.slice(i, j)]);
        i = j;
        continue;
      }
    }
    buf += text[i];
    i++;
  }
  if (buf) out.push([false, buf]);
  return out;
}

function colorizePlain(text: string): string {
  return text.replace(new RegExp(`(${ATTRS.join('|')})(抗性)?`, 'g'), (_: string, a: string, resist: string) => `{{颜色|${a}|${a}${resist ?? ''}}}`);
}

// 接口里的 HTML 片段转成 BWiki 用的写法；colorize 为真时给裸露的属性名也套上颜色
function htmlToWiki(text: string, mode: 'element' | 'skill' = 'element', colorize = false): string {
  if (!text) return '';
  let s = text.replace(/<br\s*\/?>/gi, '<br>');
  s = s.replace(/<span[^>]*color:\s*(#[0-9a-fA-F]+)[^>]*>([\s\S]*?)<\/span>/g, spanRepl(mode));
  s = s.replace(/<br>/g, '\u0001').replace(/<[^>]+>/g, '').replace(/\u0001/g, '<br>');
  s = s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (colorize && mode === 'element') {
    s = splitOutTemplates(s)
      .map(([isTpl, seg]) => (isTpl ? seg : colorizePlain(seg)))
      .join('');
  }
  return s;
}

// 转成 wiki 的 * 列表：<br> 分条，去掉原文自带的「·」
function bullet(text: string, mode: 'element' | 'skill'): string {
  return htmlToWiki(text, mode)
    .split(/<br\s*\/?>|\n/)
    .map((ln) => ln.replace(/^\s*[·•*]+\s*/, '').trim())
    .filter(Boolean)
    .map((ln) => `*${ln}`)
    .join('\n');
}

// 2026-11-09 -> 2026/11/9，不补零，和 wiki 写法一致
function shortDate(date: string): string {
  if (!date) return '';
  const [y, m, d] = date.split('-');
  return `${Number(y)}/${Number(m)}/${Number(d)}`;
}

function period(start: string, finish: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (start) out['开始时间'] = `${shortDate(start)} 04:00`;
  if (finish) out['结束时间'] = `${shortDate(finish)} 03:59`;
  return out;
}

// ---------- 挑当期 ----------

function toTime(date: string, hm: string): number | null {
  if (!date) return null;
  const t = Date.parse(`${date}T${hm}:00+08:00`);
  return Number.isNaN(t) ? null : t;
}

// 一期从开始那天 04:00 跑到结束那天 03:59，和页面上写的起止时间一个口径
function inWindow(item: any): boolean {
  const now = Date.now();
  const s = toTime(item.start ?? '', '04:00');
  const f = toTime(item.finish ?? '', '03:59');
  return s !== null && f !== null && s <= now && now < f;
}

// 接口标的 current 不总是准，所以先看时间窗，再看 current 标记
function pickCurrent(items: any[]): any | null {
  if (!items?.length) return null;
  const flagged = items.find((x) => x.current);
  if (flagged && inWindow(flagged)) return flagged;
  // 时间窗里真撞上两期就取开始得最晚的那一期
  const covering = items.filter(inWindow).sort((a, b) => String(b.start).localeCompare(String(a.start)))[0];
  if (covering) return covering;
  const now = Date.now();
  const started = items.filter((x) => {
    const s = toTime(x.start ?? '', '00:00');
    return s !== null && s <= now;
  });
  if (started.length) return started.reduce((a, b) => (String(b.start) > String(a.start) ? b : a));
  return flagged ?? null;
}

function expired(values: Record<string, string>): boolean {
  const m = values['结束时间']?.match(/^(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/);
  if (!m) return false;
  const t = Date.parse(`${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T${m[4].padStart(2, '0')}:${m[5]}:00+08:00`);
  return !Number.isNaN(t) && t < Date.now();
}

// ---------- 四个活动 ----------

// 逆境深塔：三塔各自的推荐属性 + 两条深境干扰
async function fetchTower(): Promise<Record<string, string>> {
  const seasons = (await get(`${LANG}/toa`)).seasons;
  const cur = pickCurrent(seasons);
  if (!cur) throw new Error('没找到这一季');
  const detail = (await get(`${LANG}/toa/${cur.id}`))[String(cur.id)];
  const side: Record<string, string> = { '1': '左', '2': '中', '3': '右' };
  const values = period(cur.start, cur.finish);
  for (const [num, suffix] of Object.entries(side)) {
    const area = detail[num];
    if (!area) continue;
    // 取该区域第一层第一个位置的词缀，同区域各层一致
    const firstFloor = area[Object.keys(area)[0]];
    const firstSpot = firstFloor[Object.keys(firstFloor)[0]];
    const buffs: any[] = firstSpot?.[0]?.buffs ?? [];
    values[`推荐属性${suffix}`] = buffs.length ? recommendAttrs(buffs[0].desc) : '';
    buffs.slice(0, 2).forEach((b, i) => {
      values[`深境干扰${suffix}${i + 1}`] = `*${htmlToWiki(b.desc, 'element', true)}`;
    });
  }
  return values;
}

// 从词缀里找「X抗性降低」，按原文出现的先后作为推荐属性
function recommendAttrs(buffText: string): string {
  const plain = htmlToWiki(buffText);
  const found: [number, string][] = [];
  for (const clause of plain.split(/[，,。]/)) {
    if (!clause.includes('降低')) continue;
    for (const a of ATTRS) {
      if (clause.includes(`${a}抗性`)) found.push([plain.indexOf(`${a}抗性`), a]);
    }
  }
  found.sort((x, y) => x[0] - y[0]);
  const out: string[] = [];
  for (const [, a] of found) if (!out.includes(a)) out.push(a);
  return out.join(',');
}

// 冥歌海墟：每期轮换的 3 个黄金信物
async function fetchWhiwa(): Promise<Record<string, string>> {
  const seasons = await get(`${LANG}/whiwa`);
  const cur = pickCurrent(seasons);
  if (!cur) throw new Error('没找到这一季');
  const detail = await get(`${LANG}/whiwa/${cur.Season}`);
  const items: any[] = detail.buffItems ?? [];
  if (!items.length) throw new Error('没取到这一期的信物');
  // 序号最大的那组是本期轮换的 3 个，序号小的是通用信物
  const top = Math.max(...items.map((i) => i.orderIndex));
  const rotating = items.filter((i) => i.orderIndex === top).slice(0, 3);
  const values = period(cur.start, cur.finish);
  for (let idx = 0; idx < rotating.length; idx++) {
    const item = await get(`${LANG}/item/${rotating[idx].itemId}`);
    values[`黄金信物${idx + 1}`] = item.Name ?? '';
    values[`黄金信物描述${idx + 1}`] = htmlToWiki(item.AttributesDescription ?? '');
  }
  return values;
}

// 千道门扉的异想：梦境援护 + 推荐共鸣者
async function fetchFotg(): Promise<Record<string, string>> {
  const seasons = await get(`${LANG}/fotg`);
  const cur = pickCurrent(seasons);
  if (!cur) throw new Error('没找到这一期');
  const detail = await get(`${LANG}/fotg/${cur.Id}`);
  const names = Object.values<any>(detail.RecommendedRole ?? {})
    .map((v) => v.Name)
    .filter(Boolean);
  const values = period(cur.start, cur.finish);
  values['梦境援护'] = bullet(detail.BuffDesc ?? '', 'skill');
  values['推荐共鸣者'] = names.join(',');
  return values;
}

// 终焉矩阵：4 个增幅回路 + 5 个敌人。接口不给起止时间，所以不写时间，wiki 原有的保留
async function fetchMatrix(): Promise<Record<string, string>> {
  const seasons = await get(`${LANG}/dpmatrix`);
  if (!seasons?.length) throw new Error('没取到这一期的内容');
  const season = seasons[seasons.length - 1];
  const detail = await get(`${LANG}/dpmatrix/${season.Season}`);
  const values: Record<string, string> = {};
  const levels: any[] = detail.Levels ?? [];
  if (!levels.length) return values;

  (levels[0].NewTowerBuffs ?? []).slice(0, 4).forEach((buff: any, i: number) => {
    values[`增幅回路${i + 1}`] = buff.Name ?? '';
    values[`增幅回路描述${i + 1}`] = htmlToWiki(buff.Desc ?? '');
  });

  // 敌人取最后一关第一轮，按名字去重
  const enemies: any[] = [];
  for (const wave of levels[levels.length - 1].Waves ?? []) {
    if (wave.Round !== 1 || !wave.Name || enemies.some((e) => e.Name === wave.Name)) continue;
    enemies.push(wave);
  }
  enemies.slice(0, 5).forEach((wave, i) => {
    values[`敌人${i + 1}`] = wave.Name;
    const elem = ELEMENT_ID[wave.ElementId];
    const lines = [NO_RESIST.has(wave.Name) || !elem ? '抗性：无。' : `抗性：{{颜色|${elem}|${elem}}}抗性。`];
    for (const buff of wave.ShowBuffIds ?? []) {
      const title = buff.SkillTitle ?? '';
      const desc = htmlToWiki(buff.SkillDesc ?? '');
      lines.push(desc ? `${title}：${desc}` : `${title}。`);
    }
    values[`敌人描述${i + 1}`] = `<ul>\n${lines.map((ln) => `<li>${ln}</li>`).join('\n')}\n</ul>`;
  });
  return values;
}

export async function fetchModules(): Promise<{ modules: Modules; warnings: string[] }> {
  const names = ['逆境深塔', '冥歌海墟', '千道门扉的异想', '终焉矩阵'];
  const jobs = [fetchTower, fetchWhiwa, fetchFotg, fetchMatrix];
  const results = await Promise.allSettled(jobs.map((job) => job()));
  const modules: Modules = {};
  const warnings: string[] = [];
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      warnings.push(`${names[i]}：${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
    } else if (expired(r.value)) {
      warnings.push(`${names[i]}：数据站里的这一期已经结束，这次不拿来比对`);
    } else {
      modules[names[i]] = r.value;
    }
  });
  return { modules, warnings };
}

// 角色和武器的名字、星级、属性或类型，唤取页的候选列表用
export async function fetchLists(): Promise<{ roles: NameList; weapons: NameList }> {
  const [home, weapon] = await Promise.all([get(`${LANG}/home`), get(`${LANG}/weapon`)]);
  const roles: NameList = (home.characterList ?? [])
    .filter((r: any) => r.Name)
    .map((r: any) => [r.Name, r.QualityId, r.Element?.Id ?? 0]);
  const raw: any[] = Array.isArray(weapon) ? weapon : (weapon.weapons ?? weapon.list ?? weapon.data ?? []);
  const weapons: NameList = raw
    .filter((w: any) => w?.Name)
    .map((w: any) => [w.Name, w.QualityId, w.TypeName ?? '']);
  return { roles, weapons };
}
