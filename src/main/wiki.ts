// BWiki 的读写：所有请求都走应用自己的登录分区，带上来源页，请求之间排着队发。
import { session } from 'electron';

const API = 'https://wiki.biligame.com/wutheringwaves/api.php';
const PAGE_BASE = 'https://wiki.biligame.com/wutheringwaves/';
const PARTITION = 'persist:bwiki';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';
const GAP_MS = 700;

export interface Account {
  id: number;
  name: string;
  groups: string[];
}

export interface Revision {
  revid: number;
  time: string;
  user: string;
  comment: string;
}

export interface PageData {
  title: string;
  revid: number;
  text: string;
  time: string;
  user: string;
  revisions: Revision[];
}

export interface EditInput {
  title: string;
  text: string;
  baserevid: number;
  summary: string;
}

export interface Diff {
  fromrevid: number;
  torevid: number;
  fromuser: string;
  touser: string;
  fromcomment: string;
  tocomment: string;
  body: string;
}

export class WikiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'WikiError';
  }
}

interface Api {
  query?: any;
  parse?: any;
  edit?: any;
  compare?: any;
  login?: any;
  upload?: any;
  continue?: any;
  error?: { code: string; info: string };
}

export const wikiSession = () => session.fromPartition(PARTITION);

let lastAt = 0;
let tail: Promise<unknown> = Promise.resolve();

// 前一个请求完了才发下一个，中间隔一小会儿，免得连着发被 BWiki 拦
function queued<T>(job: () => Promise<T>): Promise<T> {
  const run = tail.then(async () => {
    const wait = GAP_MS - (Date.now() - lastAt);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastAt = Date.now();
    return job();
  });
  tail = run.then(() => undefined, () => undefined);
  return run;
}

// BWiki 的报错是英文的，这几个常见的换成中文
const ERRORS: Record<string, string> = {
  mustbeloggedin: '要先登录才能做这件事',
  permissiondenied: '这个账号没有权限做这件事',
  badtoken: '登录信息过期了，重新登录一下',
  missingtitle: 'BWiki 上没有这个页面',
  articleexists: 'BWiki 上已经有这个页面了',
};

// 发一个请求并把回答解析成 JSON；BWiki 说自己出错时当成错误抛出来
async function request(url: string, init: RequestInit): Promise<Api> {
  const res = await wikiSession().fetch(url, init);
  if (!res.ok) {
    throw new WikiError(
      `http_${res.status}`,
      res.status === 567 ? 'BWiki 暂时不让访问，歇一会儿再试' : `BWiki 返回了 ${res.status}`,
    );
  }
  const data = (await res.json()) as Api;
  if (data.error) throw new WikiError(data.error.code, ERRORS[data.error.code] ?? data.error.info ?? data.error.code);
  return data;
}

export function api(method: 'GET' | 'POST', params: Record<string, string>): Promise<Api> {
  return queued(() => {
    const body = new URLSearchParams({ ...params, format: 'json', formatversion: '2' }).toString();
    const headers: Record<string, string> = { 'User-Agent': UA, Referer: PAGE_BASE };
    if (method === 'POST') headers['Content-Type'] = 'application/x-www-form-urlencoded';
    return request(method === 'GET' ? `${API}?${body}` : API, {
      method,
      headers,
      body: method === 'POST' ? body : undefined,
    });
  });
}

export async function account(): Promise<Account | null> {
  const d = await api('GET', { action: 'query', meta: 'userinfo', uiprop: 'groups' });
  const u = d.query.userinfo;
  return u?.id ? { id: u.id, name: u.name, groups: u.groups ?? [] } : null;
}

// 一次读好几页的正文和最新版本号：一个请求发出去，不用一页一页排着队等
export async function readPages(titles: string[]): Promise<Record<string, PageData>> {
  const d = await api('GET', {
    action: 'query',
    prop: 'revisions',
    titles: titles.join('|'),
    rvprop: 'content|ids|timestamp|user',
    rvslots: 'main',
  });
  // BWiki 有时会把标题改个写法再返回，这里按传进去的标题存回去
  const alias: Record<string, string> = {};
  for (const n of d.query?.normalized ?? []) alias[n.to] = n.from;
  const out: Record<string, PageData> = {};
  for (const p of d.query.pages) {
    const title = alias[p.title] ?? p.title;
    if (p.missing || !p.revisions?.length) throw new WikiError('missing', `BWiki 上没有「${title}」这个页面`);
    const r = p.revisions[0];
    out[title] = {
      title,
      revid: r.revid,
      text: r.slots.main.content,
      time: r.timestamp,
      user: r.user ?? '',
      revisions: [{ revid: r.revid, time: r.timestamp, user: r.user ?? '', comment: '' }],
    };
  }
  return out;
}

// 某一页最近几条修订记录：BWiki 只让一页一页查
export async function readRevisions(title: string, count: number): Promise<Revision[]> {
  const d = await api('GET', {
    action: 'query',
    prop: 'revisions',
    titles: title,
    rvprop: 'ids|timestamp|user|comment',
    rvlimit: String(count),
  });
  const p = d.query?.pages?.[0];
  return (p?.revisions ?? []).map((x: any) => ({
    revid: x.revid,
    time: x.timestamp,
    user: x.user ?? '',
    comment: x.comment ?? '',
  }));
}

export async function readPage(title: string, revisionCount: number): Promise<PageData> {
  const page = (await readPages([title]))[title];
  if (revisionCount > 0) page.revisions = await readRevisions(title, revisionCount);
  return page;
}

export async function compare(fromrev: number, torev: number): Promise<Diff> {
  const d = await api('GET', {
    action: 'compare',
    fromrev: String(fromrev),
    torev: String(torev),
    prop: 'diff|ids|title|user|comment',
  });
  const c = d.compare;
  return {
    fromrevid: c.fromrevid,
    torevid: c.torevid,
    fromuser: c.fromuser ?? '',
    touser: c.touser ?? '',
    fromcomment: c.fromcomment ?? '',
    tocomment: c.tocomment ?? '',
    body: c.body ?? '',
  };
}

let csrf = '';

export function resetToken(): void {
  csrf = '';
}

async function csrfToken(): Promise<string> {
  if (!csrf) {
    const d = await api('GET', { action: 'query', meta: 'tokens', type: 'csrf' });
    const t = d.query.tokens.csrftoken as string;
    if (!t || t === '+\\') throw new WikiError('notloggedin', '还没登录，先登录一下再做');
    csrf = t;
  }
  return csrf;
}

export async function edit(input: EditInput): Promise<{ revid: number }> {
  // 版本号是 0 表示这个页面还不存在，这次是新建
  const create = input.baserevid === 0;
  const send = async () => {
    if (create) {
      // 新建：线上要是已经有了就拒绝，不覆盖别人的
      const d = await api('POST', {
        action: 'edit',
        title: input.title,
        text: input.text,
        summary: input.summary,
        token: await csrfToken(),
        createonly: '1',
      });
      if (d.edit?.result !== 'Success') throw new WikiError('editfailed', 'BWiki 没接受这次提交');
      return { revid: d.edit.newrevid as number };
    }
    // 提交前再看一眼线上版本号：页面要是已经被别人改过，就不提交
    const cur = await api('GET', { action: 'query', prop: 'revisions', titles: input.title, rvprop: 'ids' });
    const latest = cur.query?.pages?.[0]?.revisions?.[0]?.revid;
    if (latest !== input.baserevid) throw new WikiError('editconflict', '页面刚被别人改过，请再看一遍预览');
    const d = await api('POST', {
      action: 'edit',
      title: input.title,
      text: input.text,
      summary: input.summary,
      token: await csrfToken(),
      baserevid: String(input.baserevid),
      nocreate: '1',
    });
    if (d.edit?.result !== 'Success') throw new WikiError('editfailed', 'BWiki 没接受这次提交');
    return { revid: d.edit.newrevid as number };
  };
  try {
    return await send();
  } catch (e) {
    // 令牌过期就换一张新的重发一次；页面被别人改过就得重新看一眼
    if (e instanceof WikiError && e.code === 'badtoken') {
      csrf = '';
      return send();
    }
    if (e instanceof WikiError && e.code === 'editconflict') {
      throw new WikiError('editconflict', '页面刚被别人改过，请再看一遍预览');
    }
    throw e;
  }
}

export async function purge(titles: string[]): Promise<void> {
  if (!titles.length) return;
  const list = titles.join('|');
  try {
    await api('POST', { action: 'purge', titles: list, forcelinkupdate: '1' });
  } catch (e) {
    if (e instanceof WikiError && e.code === 'permissiondenied') {
      await api('POST', { action: 'purge', titles: list });
      return;
    }
    throw e;
  }
}

// 某个分类下的全部页面，翻页取完
export async function categoryPages(category: string): Promise<string[]> {
  const out: string[] = [];
  let cont = '';
  do {
    const d = await api('GET', {
      action: 'query',
      list: 'categorymembers',
      cmtitle: `Category:${category}`,
      cmlimit: '500',
      cmtype: 'page',
      ...(cont ? { cmcontinue: cont } : {}),
    });
    for (const m of d.query?.categorymembers ?? []) out.push(m.title as string);
    cont = d.continue?.cmcontinue ?? '';
  } while (cont);
  return out.sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
}

// 页面名以某个开头开头的全部页面
export async function prefixPages(prefix: string): Promise<string[]> {
  const out: string[] = [];
  let cont = '';
  do {
    const d = await api('GET', {
      action: 'query',
      list: 'allpages',
      apprefix: prefix,
      apnamespace: '0',
      aplimit: '500',
      ...(cont ? { apcontinue: cont } : {}),
    });
    for (const p of d.query?.allpages ?? []) out.push(p.title as string);
    cont = d.continue?.apcontinue ?? '';
  } while (cont);
  return out.sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
}

// 查一批文件在 BWiki 上的地址；没有的不会出现在结果里
export async function imageInfo(
  titles: string[],
): Promise<Record<string, { url: string; thumb: string }>> {
  const out: Record<string, { url: string; thumb: string }> = {};
  for (let i = 0; i < titles.length; i += 40) {
    const d = await api('GET', {
      action: 'query',
      prop: 'imageinfo',
      iiprop: 'url',
      iiurlwidth: '320',
      titles: titles
        .slice(i, i + 40)
        .map((t) => `File:${t}`)
        .join('|'),
    });
    for (const p of d.query?.pages ?? []) {
      const info = p.imageinfo?.[0];
      if (p.missing || !info) continue;
      // 站里把命名空间翻成了中文，返回的是「文件:xxx」，这里只留文件名
      out[p.title.replace(/^[^:]+:/, '').replace(/_/g, ' ')] = { url: info.url, thumb: info.thumburl ?? info.url };
    }
  }
  return out;
}

// 把一张图传到 BWiki。overwrite 为真时同名文件直接换成新的
export async function upload(
  name: string,
  data: Uint8Array,
  overwrite: boolean,
): Promise<{ filename: string; url: string }> {
  const send = async () => {
    const form = new FormData();
    form.append('action', 'upload');
    form.append('format', 'json');
    form.append('formatversion', '2');
    form.append('filename', name);
    form.append('token', await csrfToken());
    form.append('comment', '通过 BWiki 编辑器上传');
    form.append('file', new Blob([new Uint8Array(data)]), name);
    // 新建的图片说明页跟站里其它图片保持一个写法
    if (!overwrite) form.append('text', '基于MsUpload的文件上传');
    if (overwrite) form.append('ignorewarnings', '1');
    const d = await queued(() =>
      request(API, { method: 'POST', headers: { 'User-Agent': UA, Referer: PAGE_BASE }, body: form }),
    );
    const u = d.upload;
    if (u?.result === 'Success') return { filename: u.filename as string, url: u.imageinfo?.url ?? '' };
    if (u?.result === 'Warning') {
      const keys = Object.keys(u.warnings ?? {});
      throw new WikiError(
        'uploadwarning',
        keys.some((k) => k.startsWith('exists') || k.startsWith('duplicate'))
          ? 'BWiki 上已经有同名或内容一样的图片了'
          : `BWiki 提醒：${keys.join('、')}`,
      );
    }
    throw new WikiError('uploadfailed', 'BWiki 没接受这次上传');
  };
  try {
    return await send();
  } catch (e) {
    if (e instanceof WikiError && e.code === 'badtoken') {
      csrf = '';
      return send();
    }
    throw e;
  }
}
