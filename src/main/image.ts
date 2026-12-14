// 取图片的两种办法：读本机文件、从网址下载。拿到的是原始字节，传到 BWiki 之前由页面决定要不要转格式。
import { net } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface ImageFile {
  name: string;
  bytes: Uint8Array;
}

const MAX_BYTES = 20 * 1024 * 1024;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) BWikiEditor/0.1.0';

function sizeOk(size: number): void {
  if (size > MAX_BYTES) throw new Error('这张图太大了，换一张小一点的');
}

export async function readImageFile(file: string): Promise<ImageFile> {
  sizeOk((await fs.stat(file)).size);
  return { name: path.basename(file), bytes: new Uint8Array(await fs.readFile(file)) };
}

export async function fetchImage(url: string): Promise<ImageFile> {
  if (!/^https?:\/\//i.test(url)) throw new Error('这里要贴一个图片网址');
  let res: Response;
  try {
    res = await net.fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*' } });
  } catch {
    throw new Error('这个网址连不上');
  }
  if (!res.ok) throw new Error(`这个网址没取到图（${res.status}）`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  sizeOk(bytes.length);
  const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'image');
  return { name, bytes };
}
