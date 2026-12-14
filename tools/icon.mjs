// 开发时用：把 build/icon.html 按各个尺寸渲染成 PNG，再装进 build/icon.ico。
// 用法：npm run icon
import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = pathToFileURL(path.join(root, 'build/icon.html')).href;
const sizes = [16, 24, 32, 48, 64, 128, 256];
const outDir = path.join(os.tmpdir(), 'bwiki-icon');
// 用临时目录当自己的数据目录，不跟正在开着的编辑器抢同一份
app.setPath('userData', path.join(os.tmpdir(), 'bwiki-icon-profile'));
console.log('开始画图标');

// 哪一步卡住超过 20 秒就报错退出，不让窗口一直挂着
function within(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label}卡住了`)), 20000)),
  ]);
}

// 每个尺寸一张 PNG，按图标文件的格式排在目录和图片数据前面
function packIco(frames) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(frames.length, 4);
  const dir = Buffer.alloc(16 * frames.length);
  let offset = head.length + dir.length;
  frames.forEach((f, i) => {
    const at = i * 16;
    const side = f.size >= 256 ? 0 : f.size;
    dir.writeUInt8(side, at);
    dir.writeUInt8(side, at + 1);
    dir.writeUInt16LE(1, at + 4);
    dir.writeUInt16LE(32, at + 6);
    dir.writeUInt32LE(f.png.length, at + 8);
    dir.writeUInt32LE(offset, at + 12);
    offset += f.png.length;
  });
  return Buffer.concat([head, dir, ...frames.map((f) => f.png)]);
}

app
  .whenReady()
  .then(async () => {
    fs.mkdirSync(outDir, { recursive: true });
    // 窗口全透明地开着：画面照常画，但桌面上看不见
    const win = new BrowserWindow({
      width: 320,
      height: 320,
      show: true,
      frame: false,
      transparent: true,
      opacity: 0,
      skipTaskbar: true,
      focusable: false,
      webPreferences: { backgroundThrottling: false },
    });
    const dbg = win.webContents.debugger;
    // 先把页面打开，等画面那一头准备好再接调试通道
    await within(win.loadURL(`${page}?size=${sizes[0]}`), '打开图标页');
    dbg.attach('1.3');
    await within(dbg.sendCommand('Page.enable'), '打开页面调试');
    // 背景全透明，图标四个角才是透明的
    await within(dbg.sendCommand('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }), '设透明背景');
    const frames = [];
    for (const size of sizes) {
      await within(dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: size, height: size, deviceScaleFactor: 1, mobile: false }), '改画布尺寸');
      await within(win.loadURL(`${page}?size=${size}`), '打开图标页');
      // 等图片解码完再截
      await within(win.webContents.executeJavaScript('new Promise((r) => setTimeout(r, 200))'), '等图片');
      const shot = await within(dbg.sendCommand('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: size, height: size, scale: 1 } }), `截 ${size} 的图`);
      const png = Buffer.from(shot.data, 'base64');
      fs.writeFileSync(path.join(outDir, `${size}.png`), png);
      frames.push({ size, png });
    }
    fs.writeFileSync(path.join(root, 'build/icon.ico'), packIco(frames));
    console.log(`icon.ico 好了，单张 PNG 在 ${outDir}`);
    app.quit();
  })
  .catch((e) => {
    const msg = e instanceof Error ? e.message : String(e);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'error.txt'), msg);
    console.error(msg);
    app.exit(1);
  });
