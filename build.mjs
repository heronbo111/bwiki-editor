// 把三块代码各打成一个文件：主进程、预加载、页面里的联网层；
// 页面骨架、样式、旧脚本和贴图原样拷到 dist/renderer。
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const common = { bundle: true, sourcemap: true, logLevel: 'warning' };

await build({
  ...common,
  entryPoints: [path.join(root, 'src/main/index.ts')],
  outfile: path.join(dist, 'main/index.js'),
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
});
await build({
  ...common,
  entryPoints: [path.join(root, 'src/preload/index.ts')],
  outfile: path.join(dist, 'preload/index.js'),
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
});
await build({
  ...common,
  entryPoints: [path.join(root, 'src/renderer/live.ts')],
  outfile: path.join(dist, 'renderer/live.js'),
  platform: 'browser',
  format: 'iife',
  target: 'chrome130',
});
await build({
  ...common,
  entryPoints: [path.join(root, 'src/renderer/codex.ts')],
  outfile: path.join(dist, 'renderer/codex.js'),
  platform: 'browser',
  format: 'iife',
  target: 'chrome130',
});
await build({
  ...common,
  entryPoints: [path.join(root, 'tools/probe.ts')],
  outfile: path.join(dist, 'tools/probe.js'),
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
});

await cp(path.join(root, 'src/renderer'), path.join(dist, 'renderer'), {
  recursive: true,
  filter: (src) => !src.endsWith('live.ts') && !src.endsWith('codex.ts'),
});

// 窗口图标跟主进程放一起，主进程按同目录找
await cp(path.join(root, 'build/icon.ico'), path.join(dist, 'main/icon.ico'));

console.log('打好了：dist');
