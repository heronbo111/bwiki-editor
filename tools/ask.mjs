// 开发时用：把软件起起来，在页面里执行几段脚本，把结果打印出来。
// 用法：node tools/ask.mjs "表达式一" "表达式二"
import { launch } from './cdp.mjs';

const app = await launch();
console.log(app.ready ? '页面已就绪' : '等了很久页面还没就绪');

for (const code of process.argv.slice(2)) {
  const value = await app.ev(code).catch((e) => '出错：' + e.message);
  console.log('> ' + code + '\n  ' + (typeof value === 'string' ? value : JSON.stringify(value)));
}

console.log('页面里的报错：', app.problems.length ? app.problems.join(' | ') : '没有');
app.close();
