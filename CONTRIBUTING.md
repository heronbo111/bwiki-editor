# Contributing

Thanks for taking the time to contribute.

感谢你愿意出一份力。

## Development · 开发

Requirements: Windows 10 or 11, Node.js 22.12 or newer.

需要 Windows 10 或 11，Node.js 22.12 及以上。

```bash
npm install
npm start          # build and launch · 构建并启动
npm run typecheck  # type check · 类型检查
```

Please run `npm run typecheck` before opening a pull request.

提合并请求前请先跑一遍 `npm run typecheck`。

## Code style · 代码风格

- New code in `src/main`, `src/preload` and `src/renderer` is written in TypeScript. The plain scripts under `src/renderer/legacy` stay as they are.
- Comments are in plain Chinese and say what the code does. They do not record history or plans.
- Keep one implementation per responsibility: when something is replaced, remove the old one.

- `src/main`、`src/preload`、`src/renderer` 下的新代码用 TypeScript 写；`src/renderer/legacy` 里的老脚本保持原样。
- 注释用中文大白话，只说这段代码做什么，不记历史和计划。
- 同一件事只留一套实现，换了新的就把旧的删掉。

## Issues · 问题反馈

- Search the existing issues first.
- For a bug report, include the app version, the page you were on, what you expected and what happened.
- Questions about the content of a wiki page belong on the wiki, not here.
- Never paste passwords, cookies or bot passwords.

- 先搜一下有没有人提过。
- 报问题请写上版本号、在哪个页面、预期是什么、实际发生了什么。
- BWiki 页面内容的问题请到 BWiki 上讨论。
- 不要贴密码、登录信息或机器人密码。
