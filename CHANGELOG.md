# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

本文件记录本项目的更新，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循[语义化版本](https://semver.org/lang/zh-CN/)。

## [0.1.3] - 2026-12-15

### English

- Fixed: the folder picked in the installer was ignored and the app still went to the default place under the user profile. The address page now comes after the "who is this for" step that resets the target folder, so the chosen folder is kept.
- Changed: the install address can be typed in directly. It is checked before installing, and a folder that cannot be written to keeps you on the page.
- Fixed: the desktop and Start Menu shortcuts were not created after installing.

### 中文

- 修复：安装器里选的文件夹没生效，软件还是装到了用户目录下的默认位置。原因是安装地址页排在了「给谁装」那一页前面，而那一页会把安装位置重置成默认值；现在地址页排在它后面，选的盘不会再被改掉。
- 调整：安装地址可以直接手动输入，安装前会先检查这个位置能不能写，写不进去就停在这一页让你改。
- 修复：装完之后桌面和开始菜单没有快捷方式。

## [0.1.2] - 2026-12-15

### English

- Added: the installer has its own pages in the app's style. It asks where to install, shows the progress, says when it is done, and the uninstaller uses the same look.
- Added: an ended permanent activity can be brought up to date from the data station with one button.
- Changed: the app no longer pops up a note about where its data comes from when it starts.
- Changed: the check-done message now reads "检测完毕，常驻活动均为最新版本，目前待办事项 0 条" or "检测完毕，常驻活动存在差异版本，目前待办事项 N 条".
- Changed: the next period pre-store accepts a period that is not fully known yet. What the preview has already shown can be filled in and the rest left empty; the official notice fills the gaps when it comes out. A period with gaps is not used for a switch.
- Added: the milestones on the overview show when the next character and weapon pools open, together with what has been stored for them.
- Changed: the update switches can be flipped in a development run too.

### 中文

- 新增：安装器有自己的页面，样子跟软件一致。装的时候能选位置、能看到进度、装完有提示，卸载也用同一套外观。
- 新增：常驻活动过期了，点一下就能从数据站更新到最新。
- 调整：启动时不再弹数据来源的提醒。
- 调整：检测完成的提示改成「检测完毕，常驻活动均为最新版本，目前待办事项 0 条」，有出入时是「检测完毕，常驻活动存在差异版本，目前待办事项 N 条」。
- 调整：下一期预存允许缺东西。前瞻里已经爆出来的先填上，没公布的留空，官方公告发出来再自动补齐；没补齐的预存不会拿去换期。
- 新增：总览页的近期节点里能看到下一期角色池、武器池什么时候开，以及已经预存了什么。
- 调整：开发运行时也能拨自动更新的开关。

## [0.1.1] - 2026-12-14

### English

- Added: next period pre-store on the character and weapon convene pages. The official convene notice, published the day before a pool opens, fills it in automatically; a period can also be entered by hand. Unattended mode switches to the stored period once its start time has come and the Kuro Wiki has not been updated yet.
- Changed: the edit summary of a period switch names where the data came from (Kuro Wiki, stored period or official notice).
- Added: automatic updates. Settings has three switches — check for a new version at startup, download it automatically, install it while the computer is idle — and a button to check by hand.
- Changed: backgrounds now come from the Kuro Wiki wallpaper collection. New wallpapers are added on their own; the first run takes those uploaded in the last 90 days.
- Removed: the "check for new wallpapers" button. New wallpapers are still collected automatically when the app starts.
- Changed: the to-do panel on the overview now matches the upcoming milestones panel beside it: same header line, same filled box, same height.
- Changed: the settings page is rearranged so the panels line up: the short ones share the first row, the long ones share the second, and About spans the full width.
- Changed: unattended mode no longer checks every 10 minutes. It records the nearest end time — the two convene periods and the version activities — and checks one minute after it; if the switch could not be made, it looks again two hours later. Settings shows the next run time.
- Changed: the background switcher keeps five dots however many wallpapers there are, and deleting a wallpaper moved behind an Edit button in the background panel.
- Changed: the settings page keeps one note only, the wallpaper disclaimer, and its buttons sit further from the blocks above them.
- Added: the window has no system title bar any more. Minimize, fullscreen / windowed and close sit in the top-right corner of the page in the app's own style; double-click the top bar to maximize, F11 toggles fullscreen.
- Changed: every message the app pops up — toasts, dialogs and errors — is written in plain words. A check says it is done and then reports the result; status codes and addresses are gone.
- Changed: the empty next-period panel says when the official notice comes and how to fill a period in by hand.

### 中文

- 新增：角色、武器唤取页的「下一期预存」。官方唤取公告开池前一天发布，会自动填进来；也可以手动填。库街区还没更新时，无人值守到点就换上预存的这一期。
- 调整：换期的修改说明里写明数据来自哪里（库街区、预存或官方公告）。
- 新增：自动更新。设置页有三个开关——启动时检查新版本、有新版本自动下载、空闲时自动安装——还有一个手动检查的按钮。
- 调整：背景图改从库街区壁纸合集取，新出的图会自动加进来，第一次只收最近 90 天上传的。
- 去掉：「看看有没有新图」按钮。新出的图在启动时照样自动收进来。
- 调整：总览页的「待处理」和右边的「近期节点」做成一个样：标题线、带底色的框、高度都一样。
- 调整：设置页重新排布，短的放第一排，长的放第二排，两两等高；「关于」横跨整行。
- 调整：无人值守不再每 10 分钟查一次。改成记下最近的一个截止时间（两个轮换池和版本活动的结束时间），到点过 1 分钟再查；没换成的话过 2 小时再看。下次到点的时间写在设置页里。
- 调整：背景图再多，右上角的圆点也只留五个；删图改成点背景面板的「编辑」后才出现小叉。
- 调整：设置页只留一条说明（背景图来源声明），按钮和上面的板块之间多留了空。
- 新增：窗口去掉了系统标题栏。最小化、全屏/窗口化、关闭做成页面右上角的三个按钮；顶栏空白处双击最大化，F11 切换全屏。
- 调整：提示条、弹窗和报错全部改成大白话。检测完先说「检测完毕」再报结果，不再出现状态码和网址。
- 调整：下一期预存为空时，写明官方公告什么时候发、想提前备好该怎么填。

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

[0.1.3]: https://github.com/heronbo111/bwiki-editor/releases/tag/v0.1.3
[0.1.2]: https://github.com/heronbo111/bwiki-editor/releases/tag/v0.1.2
[0.1.1]: https://github.com/heronbo111/bwiki-editor/releases/tag/v0.1.1
[0.1.0]: https://github.com/heronbo111/bwiki-editor/releases/tag/v0.1.0
