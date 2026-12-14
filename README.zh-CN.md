<div align="center">

# BWiki 编辑器

**鸣潮 BWiki 首页模块的桌面编辑工具**

[English](README.md) · [简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-c9a45c.svg)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078d4.svg)](#开始使用)
[![Electron](https://img.shields.io/badge/Electron-45-47848f.svg)](https://www.electronjs.org/)

</div>

BWiki 编辑器读取[鸣潮 BWiki](https://wiki.biligame.com/wutheringwaves/) 上组成首页的几个页面，和游戏上游数据逐项对照，把过时的地方列出来，等你看过预览再提交。

![总览](docs/screenshots/overview.png)

| | |
| --- | --- |
| ![角色唤取](docs/screenshots/character-convene.png) | ![图鉴](docs/screenshots/codex.png) |

## 功能

- **总览** — 首页四个页面的状态、哪些地方过时的待处理清单、近期节点、最近修订。
- **常驻活动** — 逆境深塔、冥歌海墟、千道门扉的异想、终焉矩阵四个轮换玩法，跟上游数据保持一致。
- **活动日历** — 版本活动列表的增删。
- **角色唤取、武器唤取** — 当期卡池（池名、五星和四星阵容、起止时间）和库街区官方 WIKI 对照后填进页面；头像用的是 BWiki 页面自己在用的图。下一期可以提前存好：官方公告开池前一天会自动填进来，也可以自己填，到点以后无人值守直接换上。
- **唤取配置** — 首页测试页的那份 JSON 配置，跟当期卡池保持一致。
- **图鉴** — 武器、声骸、敌人、角色、成就词条的浏览、修改、新建，以及图片上传。
- **修订记录** — 四个页面最近的修订，可跳到 BWiki 看差异。
- **无人值守** — 可选；当期卡池结束后自动把唤取页换成新一期。
- **背景** — 自带壁纸，库街区壁纸合集里新出的图会自动加进来，也可以自己加图。
- **自动更新** — 启动时去本仓库的发布页看有没有新版本，有就下载下来，等电脑空闲时装上；每一步都能单独关掉。

界面是中文的，和它编辑的 WIKI 一致。

## 数据来源

| 来源 | 用来做什么 |
| --- | --- |
| [BWiki](https://wiki.biligame.com/wutheringwaves/) MediaWiki 接口 | 读页面、改页面、上传文件 |
| [库街区](https://wiki.kurobbs.com/) | 当期角色池和武器池、版本活动、壁纸 |
| [游戏内公告](https://aki-gm-resources-back.aki-game.com/gamenotice/G152/76402e5b20be2c39f095a152090afddc/zh-Hans.json) | 唤取公告（开池前一天发布）：下一期卡池的池名、阵容、起止时间 |
| [encore.moe](https://encore.moe/) | 四个常驻玩法、角色和武器名字表 |

这些来源都是公开的，读取不需要账号。

## 开始使用

需要 Windows 10 或 11（64 位），Node.js 22.12 及以上。

```bash
npm install
npm start        # 先构建，再启动软件
```

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 把代码打包到 `dist/` |
| `npm start` | 构建并启动 |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run icon` | 按 `build/icon.html` 重新生成 `build/icon.ico` |

除了 Electron 本身，没有其它运行时依赖。

`.npmrc` 把 Electron 的下载地址指向了 npmmirror 镜像，国内装起来更快；想走默认来源可以把这个文件删掉。

## 登录

只读不需要账号。要提交修改，在**设置**页登录：

- **机器人密码**（推荐）— 在 BWiki 的[机器人密码页](https://wiki.biligame.com/wutheringwaves/index.php?title=Special:BotPasswords)创建一个，权限勾上编辑页面、新建页面、上传文件这几项，然后填「用户名@机器人名」和生成的那串密码。
- **登录小窗** — 在软件里开的小窗中用 BWiki 账号登录。
- **粘贴登录信息** — 手上已经有可用的登录信息时直接粘贴。

![设置](docs/screenshots/settings.png)

登录信息由操作系统加密（Electron `safeStorage`）后存在软件的用户目录里，只会在向 BWiki 证明身份时发出去。

## 提交时做了哪些保护

- 每次提交都带着它所基于的版本号。页面要是刚被别人改过，BWiki 会拒收，软件让你先看新版本。
- 新建页面带 `createonly`：已经存在的页面不会被覆盖。
- 没有预览和修改说明就不会提交。
- 对 BWiki 的请求一次只发一个，中间停一小会儿，并带上专门的 User-Agent。

## 无人值守

**设置**页的开关打开后，软件记下最近的一个截止时间（两个轮换池和版本活动的结束时间），到点过 1 分钟查一次：

- 线上这一期卡池结束后，把角色轮换池、武器轮换池和唤取配置页换成新一期。
- 活动日历和库街区有出入时跟着改。
- 还没过期的页面不动；被别人先改过的页面也不动。
- 自动提交的修改说明里会写明是自动换的（`自动换期` / `活动唤取换期`）。

到点时没换成（库街区还没挂出新一期、提交没成、换期要用的图还缺），过 2 小时再看。下次到点的时间写在设置页的「下次换期」里。

新一期的数据先看库街区；库街区还没更新时，用唤取页「下一期预存」里已经到点的那一期；再没有，就用官方公告里已经开池的那一期。

开关只对维护者的账号开放，账号名单在 `src/main/auto.ts` 的 `OWNERS` 里。其他登录账号可以用**现在查一次（只看，不提交）**，只看会改什么，不提交。

## 自动更新

软件会去本仓库的发布页看有没有新版本。**设置**页有三个开关决定它怎么做：启动时检查、有新版本自动下载、空闲时自动安装。安装时软件会自己关掉，新版本装在原来的位置。点**检查更新**就是手动做一遍同样的事。

从库街区下载的壁纸存在软件的用户目录里，不在仓库里。它们版权归库洛游戏所有，仅供个人使用；不想要的图在**设置**页可以删掉。

## 目录结构

```
src/main/        主进程：BWiki 接口、数据来源、登录、无人值守
src/preload/     页面和主进程之间的桥
src/renderer/    界面（TypeScript 加原生 DOM，没有用界面框架）
build/           应用图标的源文件
tools/           图标生成脚本
docs/            截图
```

## 参与

见 [CONTRIBUTING.md](CONTRIBUTING.md)，更新记录在 [CHANGELOG.md](CHANGELOG.md)。

## 许可

代码以 [MIT 许可](LICENSE)发布。

仓库里和游戏有关的素材——`src/renderer/assets/` 下的界面贴图、图标、壁纸，以及 `docs/` 下的截图——版权归库洛游戏及各自权利人所有。它们只是为了让编辑器看起来和它服务的 WIKI 一致，不在 MIT 许可范围内。

本项目与库洛游戏、哔哩哔哩没有关联，也未获其认可。
