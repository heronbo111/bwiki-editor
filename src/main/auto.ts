// 无人值守：隔一会儿去看库街区，线上轮换池过期了就把两张对外页面和 Aion 配置页换成新一期，活动日历有出入就跟着改。
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { AION_PAGE, planAion } from './aion';
import { CAL_PAGE, planCal } from './calpage';
import { fetchPools, type KuroData } from './kuro';
import * as nextpool from './nextpool';
import { fetchNoticePools } from './notice';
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
export const CHECK_MS = 10 * 60 * 1000;
const LOG_MAX = 30;

export interface AutoState {
  enabled: boolean;
  owner: string;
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
  const base: AutoState = { enabled: false, owner: '', lastCheck: '', lastResult: '', log: [] };
  try {
    const o = JSON.parse(fs.readFileSync(file(), 'utf8').replace(/^\uFEFF/, ''));
    return {
      ...base,
      enabled: !!o.enabled,
      owner: String(o.owner ?? ''),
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
  return { state: st, allowed: true, me: me.name };
}

async function syncPool(kind: PoolKind, kuro: KuroData, dryRun: boolean): Promise<string> {
  const label = `${poolLabel(kind)}轮换池`;
  const title = POOL_PAGES[kind];
  // 库街区还没挂出新一期时，用预存的下一期；预存也没有就用官方公告里已经开池的这一期
  const pre = nextpool.load()[kind];
  const from = kuro[kind] && !kuro[kind].ended ? '库街区' : nextpool.started(pre) ? '预存' : '官方公告';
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

let running: Promise<AutoReport> | null = null;

async function job(dryRun: boolean): Promise<AutoReport> {
  const at = new Date().toISOString();
  const lines: string[] = [];
  const st = load();
  if (!st.enabled && !dryRun) return { at, dryRun, lines: ['无人值守没开'] };
  const me = await wiki.account().catch(() => null);
  if (!me) lines.push('没登录，没动');
  else if (st.owner && me.name !== st.owner) lines.push(`现在登录的是 ${me.name}，不是开无人值守的 ${st.owner}，没动`);
  else {
    let kuro: KuroData | null = null;
    try {
      kuro = await fetchPools(true);
    } catch (e) {
      lines.push(`库街区没取到：${msg(e)}`);
    }
    // 下一期预存顺手收拾一遍：官方公告发了新的就存进来
    lines.push(...(await nextpool.refresh(kuro)).warnings);
    if (kuro) {
      lines.push(...kuro.warnings);
      for (const kind of ['role', 'weapon'] as PoolKind[]) lines.push(await syncPool(kind, kuro, dryRun));
      lines.push(await syncAion(kuro, dryRun));
      lines.push(await syncCal(kuro, dryRun));
    }
  }
  if (!dryRun) {
    const d = new Date(at);
    const head = `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

// 到点检查：没开就什么都不做
export async function tick(onReport: (report: AutoReport) => void): Promise<void> {
  if (!load().enabled) return;
  try {
    onReport(await run(false));
  } catch (e) {
    onReport({ at: new Date().toISOString(), dryRun: false, lines: [`检查没跑成：${msg(e)}`] });
  }
}
