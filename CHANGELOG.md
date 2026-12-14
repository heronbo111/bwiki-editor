# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

本文件记录本项目的更新，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### English

- Added: next period pre-store on the character and weapon convene pages. The official convene notice, published the day before a pool opens, fills it in automatically; a period can also be entered by hand. Unattended mode switches to the stored period once its start time has come and the Kuro Wiki has not been updated yet.
- Changed: the edit summary of a period switch names where the data came from (Kuro Wiki, stored period or official notice).
- Added: automatic updates. Settings has three switches — check for a new version at startup, download it automatically, install it while the computer is idle — and a button to check by hand.
- Changed: backgrounds now come from the Kuro Wiki wallpaper collection. New wallpapers are added on their own; the first run takes those uploaded in the last 90 days.

### 中文

- 新增：角色、武器唤取页的「下一期预存」。官方唤取公告开池前一天发布，会自动填进来；也可以手动填。库街区还没更新时，无人值守到点就换上预存的这一期。
- 调整：换期的修改说明里写明数据来自哪里（库街区、预存或官方公告）。
- 新增：自动更新。设置页有三个开关——启动时检查新版本、有新版本自动下载、空闲时自动安装——还有一个手动检查的按钮。
- 调整：背景图改从库街区壁纸合集取，新出的图会自动加进来，第一次只收最近 90 天上传的。

## [0.1.0] - 2026-12-14

### English

- First public release.
- Overview, permanent activities, activity calendar, character and weapon convene, convene config, codex and revision history pages.
- Sign-in with a bot password, a sign-in window or pasted cookies.
- Unattended period switching for the convene pages and the activity calendar.
- Background rotation with built-in wallpapers and automatically added character posters.

### 中文

- 第一个公开版本。
- 总览、常驻活动、活动日历、角色与武器唤取、唤取配置、图鉴、修订记录各页面。
- 支持机器人密码、登录小窗、粘贴登录信息三种登录方式。
- 轮换池和活动日历的无人值守换期。
- 背景轮播：自带壁纸，新角色海报自动加入。

[0.1.0]: https://github.com/heronbo111/bwiki-editor/releases/tag/v0.1.0
