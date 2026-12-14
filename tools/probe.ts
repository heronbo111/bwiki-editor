// 开发时用：不开窗口，直接试主进程里的读写和取数，把结果打印出来。
// 用法：electron dist/tools/probe.js [all|page|encore|lists]
import { app } from 'electron';
import { fetchLists, fetchModules } from '../src/main/encore';
import { account, readPage } from '../src/main/wiki';

const what = process.argv[2] ?? 'all';
const out: Record<string, unknown> = {};
const err = (e: unknown) => `出错：${e instanceof Error ? e.message : String(e)}`;

app.whenReady().then(async () => {
  try {
    out.account = await account();
  } catch (e) {
    out.account = err(e);
  }
  if (what === 'all' || what === 'page') {
    try {
      const p = await readPage('首页/常驻活动', 5);
      out.page = {
        revid: p.revid,
        time: p.time,
        user: p.user,
        length: p.text.length,
        head: p.text.slice(0, 160),
        revisions: p.revisions.length,
        latest: p.revisions[0],
      };
    } catch (e) {
      out.page = err(e);
    }
  }
  if (what === 'all' || what === 'encore') {
    try {
      out.encore = await fetchModules();
    } catch (e) {
      out.encore = err(e);
    }
  }
  if (what === 'all' || what === 'lists') {
    try {
      const l = await fetchLists();
      out.lists = {
        roles: l.roles.length,
        weapons: l.weapons.length,
        role5: l.roles.filter((r) => r[1] === 5).length,
        weapon5: l.weapons.filter((w) => w[1] === 5).length,
        sample: [l.roles.slice(0, 3), l.weapons.slice(0, 3)],
      };
    } catch (e) {
      out.lists = err(e);
    }
  }
  console.log(JSON.stringify(out, null, 2));
  app.quit();
});
