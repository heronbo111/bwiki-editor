// 无人值守：记下活动的截止时间，到点去看库街区，线上轮换池过期了就把两张对外页面和 Aion 配置页换成新一期，活动日历有出入就跟着改。
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { AION_PAGE, planAion } from './aion';
import { CAL_PAGE, planCal } from './calpage';
import { fetchModules } from './encore';
import { beijingMs, fetchPools, type KuroData } from './kuro';
import * as nextpool from './nextpool';
import { fetchNoticePools } from './notice';
import { PERM_MODS, PERM_PAGE, moduleEnd, patchModule, readModule } from './permpage';
import {
  POOL_PAGES,
  patchPool,
  poolExpired,
  poolFields,
  poolLabel,
  readPool,
  type PoolKind,
} from './poolpage';
import * as wiki from './wiki';

// 只有这些账号能开无人值守；开着的时候换成别的账号登录，线上不会被动
const OWNERS = ['38287056'];
const GRACE_MS = 60 * 1000; // 截止时间过了 1 分钟再动手，给库街区留出更新的时间
const RETRY_MS = 2 * 60 * 60 * 1000; // 到点了但没换成（库街区还没挂出新一期）：过 2 小时再看
const IDLE_MS = 12 * 60 * 60 * 1000; // 库街区上找不到还没到的截止时间：过 12 小时再问
const MAX_WAIT_MS = 24 * 60 * 60 * 1000 - 1; // 定时器一次最多等一天，到点再接着排
const LOG_MAX = 30;

export interface AutoState {
  enabled: boolean;
  owner: string;
  due: string; // 下次到点的时间
  dueWhy: string; // 这个时间是怎么来的：等库街区更新、没找到截止时间、上次没跑成
  lastCheck: string;
  lastResult: string;
  log: string[];
}

export interface AutoView {
  state: AutoState;
  allowed: boolean;
  me: string;
}

export interface AutoReport {
  at: string;
  dryRun: boolean;
  lines: string[];
}

const file = (): string => path.join(app.getPath('userData'), 'unattended.json');
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));
const pad = (n: number): string => String(n).padStart(2, '0');

function load(): AutoState {
  const base: AutoState = { enabled: false, owner: '', due: '', dueWhy: '', lastCheck: '', lastResult: '', log: [] };
  try {
    const o = JSON.parse(fs.readFileSync(file(), 'utf8').replace(/^\uFEFF/, ''));
    return {
      ...base,
      enabled: !!o.enabled,
      owner: String(o.owner ?? ''),
      due: String(o.due ?? ''),
      dueWhy: String(o.dueWhy ?? ''),
      lastCheck: String(o.lastCheck ?? ''),
      lastResult: String(o.lastResult ?? ''),
      log: Array.isArray(o.log) ? o.log.map(String).slice(0, LOG_MAX) : [],
    };
  } catch {
    return base;
  }
}

function save(st: AutoState): void {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(st, null, 2), 'utf8');
  } catch {
    // 存不了就这次先算，下次再存
  }
}

// me：已经知道的登录账号名；不给就自己再问一次 BWiki
export async function view(me?: string): Promise<AutoView> {
  const name = me ?? (await wiki.account().catch(() => null))?.name ?? '';
  return { state: load(), allowed: !!name && OWNERS.includes(name), me: name };
}

export async function setEnabled(on: boolean): Promise<AutoView> {
  const me = await wiki.account();
  if (!me || !OWNERS.includes(me.name)) throw new Error('这个账号不能开关无人值守');
  const st = load();
  if (on && st.enabled && st.owner && st.owner !== me.name) throw new Error(`无人值守已经由 ${st.owner} 开着`);
  st.enabled = on;
  if (on) st.owner = me.name;
  save(st);
  // 开了就先查一遍，把下次到点的时间记下来；关了就把定时器撤掉
  if (on) void fire();
  else disarm();
  return { state: st, allowed: true, me: me.name };
}

// 库街区上最近的一个还没到的截止时间：两个轮换池和版本活动的结束时间
function nextEnd(kuro: KuroData): number {
  const now = Date.now();
  let best = 0;
  for (const e of [kuro.role?.end, kuro.weapon?.end, ...kuro.activities.map((a) => a.end)]) {
    const t = beijingMs(e ?? '');
    if (t > now && (!best || t < best)) best = t;
  }
  return best;
}

// 这次没办成、还得再看的：库街区还没挂出新一期、提交没成、换期要用的图还缺、库街区没取到
const WAITING = /等它更新|没给新一期|没提交成|还缺|没取到/;

async function syncPool(kind: PoolKind, kuro: KuroData, dryRun: boolean): Promise<string> {
  const label = `${poolLabel(kind)}轮换池`;
  const title = POOL_PAGES[kind];
  // 库街区还没挂出新一期时，用预存的下一期（得字段齐了才用）；预存也没有就用官方公告里已经开池的这一期
  const pre = nextpool.load()[kind];
  const from = kuro[kind] && !kuro[kind].ended ? '库街区' : nextpool.usable(pre) ? '预存' : '官方公告';
  const src =
    from === '库街区'
      ? kuro[kind]
      : from === '预存'
        ? pre
        : ((await fetchNoticePools().catch(() => null))?.[kind] ?? null);
  if (!src || src.ended) {
    return !kuro[kind] ? `${label}：库街区没给新一期的数据，没动` : `${label}：库街区上也还是上一期，等它更新`;
  }
  const page = await wiki.readPage(title, 0);
  const on = readPool(page.text, kind);
  const fields = poolFields(kind, src);
  const text = patchPool(page.text, kind, fields);
  if (text === page.text) return `${label}：和${from}一致`;
  if (!poolExpired(on)) return `${label}：还没过期，但和${from}有出入，没动，请看一眼`;
  const names = fields.pools.map((p) => p.five).join(' / ');
  if (dryRun) return `${label}：会换成 ${names}（${fields.start} → ${fields.end}，${from}）`;
  try {
    await wiki.edit({ title, text, baserevid: page.revid, summary: `自动换期：${names}（${from}）` });
  } catch (e) {
    return `${label}：没提交成：${msg(e)}`;
  }
  await wiki.purge([title]).catch(() => undefined);
  if (from === '预存') nextpool.clear(kind);
  return `${label}：已换成 ${names}`;
}

async function syncAion(kuro: KuroData, dryRun: boolean): Promise<string> {
  const label = '唤取配置页';
  const page = await wiki.readPage(AION_PAGE, 0);
  const plan = await planAion(page.text, kuro);
  if (plan.status === 'same') return `${label}：和库街区一致`;
  if (plan.status === 'ready') {
    if (!plan.expired) return `${label}：还没过期，但和库街区有出入，没动，请看一眼`;
    const tail = plan.notes.length ? `；${plan.notes.join('；')}` : '';
    if (dryRun) return `${label}：会改（${plan.summary}）${tail}`;
    try {
      await wiki.edit({ title: AION_PAGE, text: plan.newText, baserevid: page.revid, summary: plan.summary });
    } catch (e) {
      return `${label}：没提交成：${msg(e)}`;
    }
    await wiki.purge([AION_PAGE]).catch(() => undefined);
    return `${label}：已改（${plan.summary}）${tail}`;
  }
  if (plan.status === 'missing') {
    const some = plan.missing.slice(0, 4).join('、');
    return `${label}：换期要用的图还缺 ${plan.missing.length} 个（${some}${plan.missing.length > 4 ? '…' : ''}），没动`;
  }
  return `${label}：${plan.notes.join('；') || '页面结构对不上'}，没动`;
}

async function syncCal(kuro: KuroData, dryRun: boolean): Promise<string> {
  const label = '活动日历';
  const page = await wiki.readPage(CAL_PAGE, 0);
  const plan = planCal(page.text, kuro);
  if (plan.status !== 'ready') return `${label}：${plan.status === 'same' ? '和库街区一致' : plan.note}`;
  if (dryRun) return `${label}：会改（${plan.summary}）`;
  try {
    await wiki.edit({ title: CAL_PAGE, text: plan.newText, baserevid: page.revid, summary: `自动换期：${plan.summary.replace(/^活动日历：/, '')}` });
  } catch (e) {
    return `${label}：没提交成：${msg(e)}`;
  }
  await wiki.purge([CAL_PAGE]).catch(() => undefined);
  return `${label}：已改（${plan.summary}）`;
}

// 常驻活动：线上这一期已经结束、数据站又出了新一期，就把那个活动的参数换成新一期的
async function syncPerm(dryRun: boolean): Promise<{ lines: string[]; nextEnd: number }> {
  const page = await wiki.readPage(PERM_PAGE, 0);
  const { modules } = await fetchModules();
  const now = Date.now();
  const lines: string[] = [];
  const ready: string[] = [];
  let text = page.text;
  let upcoming = 0;
  for (const name of PERM_MODS) {
    const on = readModule(page.text, name);
    const end = moduleEnd(on);
    if (end > now && (!upcoming || end < upcoming)) upcoming = end;
    const src = modules[name];
    // 数据站上这一期的结束时间也算数：页面手工换过早于定时器的话，到点还是要来看一眼
    const srcEnd = src ? moduleEnd(src) : 0;
    if (srcEnd > now && (!upcoming || srcEnd < upcoming)) upcoming = srcEnd;
    const expired = !!end && end <= now;
    if (!src) {
      if (expired) lines.push(`${name}：数据站上还是上一期，等它更新`);
      continue;
    }
    const next = patchModule(text, name, src);
    if (next === text) continue;
    if (!expired) {
      lines.push(`${name}：还没过期，但和数据站有出入，没动，请看一眼`);
      continue;
    }
    text = next;
    ready.push(name);
    if (dryRun) lines.push(`${name}：会换成新一期（${src['开始时间']} → ${src['结束时间']}，数据站）`);
  }
  if (!ready.length) return { lines: lines.length ? lines : ['常驻活动：和数据站一致'], nextEnd: upcoming };
  if (dryRun) return { lines, nextEnd: upcoming };
  const names = ready.join('、');
  try {
    await wiki.edit({ title: PERM_PAGE, text, baserevid: page.revid, summary: `自动换期：${names}（数据站）` });
  } catch (e) {
    return { lines: [...lines, `常驻活动：没提交成：${msg(e)}`], nextEnd: upcoming };
  }
  await wiki.purge([PERM_PAGE]).catch(() => undefined);
  return { lines: [...lines, `常驻活动：${names} 已换成新一期`], nextEnd: upcoming };
}

let running: Promise<AutoReport> | null = null;
let planning: Promise<void> | null = null;
let timer: NodeJS.Timeout | null = null;
let onReport: ((report: AutoReport) => void) | null = null;

async function job(dryRun: boolean): Promise<AutoReport> {
  const at = new Date().toISOString();
  const lines: string[] = [];
  const st = load();
  if (!st.enabled && !dryRun) return { at, dryRun, lines: ['无人值守没开'] };
  let kuro: KuroData | null = null;
  try {
    kuro = await fetchPools(true);
  } catch (e) {
    lines.push(`库街区没取到数据：${msg(e)}`);
  }
  const me = await wiki.account().catch(() => null);
  let permEnd = 0;
  if (!me) lines.push('没登录，没动');
  else if (st.owner && me.name !== st.owner) lines.push(`现在登录的是 ${me.name}，不是开无人值守的 ${st.owner}，没动`);
  else {
    if (kuro) {
      // 下一期预存顺手收拾一遍：官方公告发了新的就存进来
      lines.push(...(await nextpool.refresh(kuro)).warnings);
      lines.push(...kuro.warnings);
      for (const kind of ['role', 'weapon'] as PoolKind[]) lines.push(await syncPool(kind, kuro, dryRun));
      lines.push(await syncAion(kuro, dryRun));
      lines.push(await syncCal(kuro, dryRun));
    }
    try {
      const perm = await syncPerm(dryRun);
      lines.push(...perm.lines);
      permEnd = perm.nextEnd;
    } catch (e) {
      lines.push(`常驻活动：没取到数据：${msg(e)}`);
    }
  }
  if (!dryRun) {
    const d = new Date(at);
    const head = `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    // 没办成的过 2 小时再看；办完了就等下一个截止时间
    const ends = [kuro ? nextEnd(kuro) : 0, permEnd].filter(Boolean);
    const end = ends.length ? Math.min(...ends) : 0;
    const waiting = lines.some((l) => WAITING.test(l));
    st.due = new Date(waiting ? Date.now() + RETRY_MS : end ? end + GRACE_MS : Date.now() + IDLE_MS).toISOString();
    st.dueWhy = waiting ? '等库街区更新' : end ? '' : '没找到截止时间';
    st.lastCheck = at;
    st.lastResult = lines.join('；');
    st.log = [`${head}　${st.lastResult}`, ...st.log].slice(0, LOG_MAX);
    save(st);
  }
  return { at, dryRun, lines };
}

// 同一时间只跑一次
export function run(dryRun: boolean): Promise<AutoReport> {
  if (!running) {
    running = job(dryRun).finally(() => {
      running = null;
    });
  }
  return running;
}

function disarm(): void {
  if (timer) clearTimeout(timer);
  timer = null;
}

// 把定时器拨到记下的时间上；没开就不排，没记过时间就现在去问一次
function arm(): void {
  disarm();
  const st = load();
  if (!st.enabled) return;
  const due = Date.parse(st.due);
  if (!due) {
    void plan();
    return;
  }
  timer = setTimeout(() => void fire(), Math.max(1000, Math.min(due - Date.now(), MAX_WAIT_MS)));
}

// 到点了：查一遍，再按新记下的时间接着排
async function fire(): Promise<void> {
  timer = null;
  const st = load();
  if (!st.enabled) return;
  // 定时器一次等不了一天，剩下的时间接着排
  if (Date.parse(st.due) - Date.now() > 1000) {
    arm();
    return;
  }
  try {
    onReport?.(await run(false));
  } catch (e) {
    // 整个没跑成：过 2 小时再试，别原地打转
    const s = load();
    s.due = new Date(Date.now() + RETRY_MS).toISOString();
    s.dueWhy = '上次没跑成';
    save(s);
    onReport?.({ at: new Date().toISOString(), dryRun: false, lines: [`检查没跑成：${msg(e)}`] });
  }
  arm();
}

// 还没记过截止时间：只问库街区要一次，记下来，不提交任何东西
function plan(): Promise<void> {
  planning ??= (async () => {
    const st = load();
    if (!st.enabled) return;
    try {
      const kuro = await fetchPools(true);
      // 常驻活动页读不到就只看库街区
      const permEnd = await syncPerm(true).then((p) => p.nextEnd, () => 0);
      const ends = [nextEnd(kuro), permEnd].filter(Boolean);
      const end = ends.length ? Math.min(...ends) : 0;
      st.due = new Date((end || Date.now() + IDLE_MS) + GRACE_MS).toISOString();
      st.dueWhy = end ? '' : '没找到截止时间';
    } catch {
      st.due = new Date(Date.now() + RETRY_MS).toISOString();
      st.dueWhy = '没取到截止时间';
    }
    save(st);
  })().finally(() => {
    planning = null;
    arm();
  });
  return planning;
}

// 软件起来时叫一次：开着就按记下的时间接着排，已经过点了就马上补一遍
export function start(report: (r: AutoReport) => void): void {
  onReport = report;
  if (load().enabled) arm();
}
