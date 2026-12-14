import { app, safeStorage, type BrowserWindow } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { account, api, resetToken, wikiSession, type Account } from './wiki';
import { openLoginWindow } from './login-window';

const PAGE_BASE = 'https://wiki.biligame.com/wutheringwaves/';
const COOKIE_DAYS = 30;

interface Saved {
  method: 'password' | 'cookie';
  username?: string;
  secret: string;
}

function file(): string {
  return path.join(app.getPath('userData'), 'identity.json');
}

async function save(data: Saved): Promise<void> {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return;
  const secret = (await safeStorage.encryptStringAsync(data.secret)).toString('base64');
  await fs.writeFile(file(), JSON.stringify({ method: data.method, username: data.username, secret }), 'utf8');
}

async function load(): Promise<Saved | null> {
  try {
    const raw = JSON.parse(await fs.readFile(file(), 'utf8'));
    if (!raw?.secret) return null;
    let encrypted: Buffer = Buffer.from(raw.secret, 'base64');
    let plain = await safeStorage.decryptStringAsync(encrypted);
    if (plain.shouldReEncrypt) {
      encrypted = await safeStorage.encryptStringAsync(plain.result);
      plain = await safeStorage.decryptStringAsync(encrypted);
      await fs.writeFile(
        file(),
        JSON.stringify({ method: raw.method, username: raw.username, secret: encrypted.toString('base64') }),
        'utf8',
      );
    }
    return { method: raw.method, username: raw.username, secret: plain.result };
  } catch {
    return null;
  }
}

async function forget(): Promise<void> {
  await fs.rm(file(), { force: true });
}

async function clearCookies(): Promise<void> {
  resetToken();
  await wikiSession().clearStorageData({ storages: ['cookies'] });
}

async function setCookie(name: string, value: string): Promise<void> {
  const expirationDate = Math.floor(Date.now() / 1000) + COOKIE_DAYS * 86400;
  await wikiSession().cookies.set({ url: PAGE_BASE, name, value, expirationDate });
}

async function seedSession(): Promise<void> {
  await setCookie('SESSDATA', crypto.randomUUID().replace(/-/g, ''));
}

export async function loginWithPassword(username: string, password: string): Promise<Account> {
  const name = username.trim();
  if (!name || !password) throw new Error('用户名和机器人密码都要填');
  await clearCookies();
  await seedSession();
  const t = await api('GET', { action: 'query', meta: 'tokens', type: 'login' });
  const d = await api('POST', {
    action: 'login',
    lgname: name,
    lgpassword: password,
    lgtoken: t.query.tokens.logintoken,
  });
  if (d.login?.result !== 'Success') {
    await clearCookies();
    const reason = String(d.login?.reason ?? '');
    throw new Error(
      /Incorrect username or password/i.test(reason) ? '用户名或机器人密码不对' : reason || '登录没成功',
    );
  }
  const me = await account();
  if (!me) {
    await clearCookies();
    throw new Error('登录没成功');
  }
  await save({ method: 'password', username: name, secret: password });
  return me;
}

export async function loginWithCookie(cookie: string): Promise<Account> {
  const pairs = cookie
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.includes('='))
    .map((s) => {
      const i = s.indexOf('=');
      return [s.slice(0, i).trim(), s.slice(i + 1).trim()] as const;
    });
  if (!pairs.length) throw new Error('这里填的是浏览器里那一整行登录信息');
  await clearCookies();
  for (const [name, value] of pairs) await setCookie(name, value);
  const me = await account();
  if (!me) {
    await clearCookies();
    throw new Error('这段登录信息已经失效了，重新复制一份');
  }
  await save({ method: 'cookie', secret: cookie });
  return me;
}

export async function loginWithWindow(parent: BrowserWindow): Promise<Account> {
  await clearCookies();
  await openLoginWindow(parent);
  const me = await account();
  if (!me) throw new Error('还没登录完');
  await forget();
  return me;
}

export async function logout(): Promise<void> {
  await clearCookies();
  await forget();
}

export async function restore(): Promise<Account | null> {
  try {
    const me = await account();
    if (me) return me;
  } catch {
    return null;
  }
  const saved = await load();
  if (!saved) return null;
  try {
    return saved.method === 'password'
      ? await loginWithPassword(saved.username ?? '', saved.secret)
      : await loginWithCookie(saved.secret);
  } catch {
    return null;
  }
}
