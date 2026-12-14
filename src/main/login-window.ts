import { BrowserWindow } from 'electron';
import { account } from './wiki';

const LOGIN_URL = 'https://wiki.biligame.com/wutheringwaves/首页';

const OPEN_LOGIN = `(() => {
  if (window.mw && mw.config.get('wgUserName')) return;
  document.querySelector('#wuwaConfirm')?.click();
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (typeof UserStatus !== 'undefined') {
      clearInterval(timer);
      UserStatus.quickLogin(function () { top.location.href = '/wutheringwaves/首页?biliLogin=1'; });
    } else if (tries === 20 && !document.getElementById('bwe-retry')) {
      clearInterval(timer);
      const b = document.createElement('button');
      b.id = 'bwe-retry';
      b.textContent = '登录框没出来，点这里重新加载';
      b.style.cssText = 'position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);z-index:99999;padding:10px 22px;font-size:16px;cursor:pointer';
      b.onclick = () => location.reload();
      document.body.appendChild(b);
    }
  }, 500);
})()`;

export function openLoginWindow(parent: BrowserWindow): Promise<void> {
  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({
      width: 560,
      height: 760,
      parent,
      modal: true,
      autoHideMenuBar: true,
      title: '登录 BWiki',
      webPreferences: { partition: 'persist:bwiki', contextIsolation: true, nodeIntegration: false },
    });
    let finished = false;
    let checking = false;

    const finish = (err?: Error) => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      if (!win.isDestroyed()) win.destroy();
      if (err) reject(err);
      else resolve();
    };

    const check = async () => {
      if (finished || checking || win.isDestroyed()) return;
      checking = true;
      try {
        if (await account()) finish();
      } catch {
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(check, 3000);

    win.webContents.setWindowOpenHandler(() => ({
      action: 'allow',
      overrideBrowserWindowOptions: {
        parent: win,
        autoHideMenuBar: true,
        webPreferences: { partition: 'persist:bwiki', contextIsolation: true, nodeIntegration: false },
      },
    }));
    win.webContents.on('did-finish-load', () => {
      void win.webContents.executeJavaScript(OPEN_LOGIN).catch(() => undefined);
      void check();
    });
    win.on('closed', () => finish(new Error('登录窗口关了')));
    void win.loadURL(LOGIN_URL);
  });
}
