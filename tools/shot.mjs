// 开发时用：把软件起起来，看各个页面并截图。
// 用法：node tools/shot.mjs [截图输出目录]
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { launch, root } from './cdp.mjs';

const outDir = process.argv[2] ?? path.join(root, 'shots');
await mkdir(outDir, { recursive: true });

const app = await launch();
console.log(app.ready ? '页面已就绪' : '等了很久页面还没就绪');

// 每一步：先在页面里执行一段脚本，停一下，截图
const steps = [
  ['01_dash', 'go("dash")'],
  ['02_perm', 'go("perm")'],
  ['03_cal', 'go("cal")'],
  ['04_role', 'go("role")'],
  ['05_weapon', 'go("weapon")'],
  ['06_rev', 'go("rev")'],
  ['07_set', 'go("set")'],
  ['08_set_cookie', 'document.querySelector(\'[data-live=method][data-m=cookie]\').click()'],
  ['09_set_win', 'document.querySelector(\'[data-live=method][data-m=win]\').click()'],
  ['10_cal_edit', 'go("cal");document.querySelector(\'[data-act=editAct]\').click()'],
  ['11_cal_diff', 'document.querySelector(\'[data-act=actPreview]\').click()'],
];

for (const [name, code] of steps) {
  const value = await app.ev(code).catch((e) => '出错：' + e.message);
  await new Promise((r) => setTimeout(r, 700));
  await app.shot(path.join(outDir, name + '.png'));
  console.log(name, typeof value === 'string' && value ? value : '');
}

console.log('页面里的报错：', app.problems.length ? app.problems.join(' | ') : '没有');
app.close();
