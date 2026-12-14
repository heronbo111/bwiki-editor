<div align="center">

# BWiki Editor

**A desktop editor for the homepage modules of the Wuthering Waves BWiki**

[English](README.md) · [简体中文](README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-c9a45c.svg)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078d4.svg)](#getting-started)
[![Electron](https://img.shields.io/badge/Electron-45-47848f.svg)](https://www.electronjs.org/)

</div>

BWiki Editor reads the [Wuthering Waves BWiki](https://wiki.biligame.com/wutheringwaves/) pages that make up the homepage, compares them with upstream game data, shows what is out of date, and submits the changes once you have looked at a preview.

![Overview](docs/screenshots/overview.png)

| | |
| --- | --- |
| ![Character convene](docs/screenshots/character-convene.png) | ![Codex](docs/screenshots/codex.png) |

## Features

- **Overview** — status of the four homepage pages, a to-do list of everything that is out of date, upcoming milestones and recent revisions.
- **Permanent activities** — keeps the four rotating modes (Tower of Adversity, Hologram Tactic, Somnoire, Endless Matrix) in sync with upstream data.
- **Activity calendar** — adds and removes rows of the version activity list.
- **Character and weapon convene** — compares the current pools (pool names, 5-star and 4-star line-ups, start and end time) with the official Kuro Wiki and fills the page. Portraits are taken from the wiki page itself. The next period can be stored ahead of time: the official notice, published the day before a pool opens, fills it in automatically, or you can fill it in yourself; unattended mode switches to it once its start time has come.
- **Convene config** — keeps the JSON config of the homepage test page in sync with the current pools.
- **Codex** — browse, edit and create weapon, echo, enemy, character and achievement entries, and upload images.
- **Revision history** — recent revisions of the four pages, with links to the diffs.
- **Unattended mode** — optional; switches the convene pages to the next period on its own once the current one has ended.
- **Background** — built-in wallpapers, new wallpapers from the Kuro Wiki wallpaper collection added automatically, or your own images.
- **Updates** — checks the releases of this repository for a new version at startup, downloads it and installs it while the computer is idle; every step can be switched off.

The interface is in Chinese, matching the wiki it edits.

## Data sources

| Source | Used for |
| --- | --- |
| [BWiki](https://wiki.biligame.com/wutheringwaves/) MediaWiki API | reading and editing pages, uploading files |
| [Kuro Wiki (库街区)](https://wiki.kurobbs.com/) | current character and weapon pools, version activities, wallpapers |
| [In-game notices](https://aki-gm-resources-back.aki-game.com/gamenotice/G152/76402e5b20be2c39f095a152090afddc/zh-Hans.json) | convene notices (published the day before a pool opens): pool names, line-ups and start and end time of the next period |
| [encore.moe](https://encore.moe/) | the four permanent modes, character and weapon name lists |

All of them are public. No account is needed to read from them.

## Getting started

Requirements: Windows 10 or 11 (x64), Node.js 22.12 or newer.

```bash
npm install
npm start        # build, then launch the app
```

| Command | What it does |
| --- | --- |
| `npm run build` | bundle the app into `dist/` |
| `npm start` | build and launch |
| `npm run typecheck` | TypeScript type check |
| `npm run icon` | regenerate `build/icon.ico` from `build/icon.html` |

There are no runtime dependencies beyond Electron itself.

`.npmrc` points the Electron download at the npmmirror registry, which is faster in mainland China. Delete the file if you prefer the default source.

## Signing in

Reading does not require an account. To submit changes, sign in from **Settings**:

- **Bot password** (recommended) — create one on the wiki's [bot password page](https://wiki.biligame.com/wutheringwaves/index.php?title=Special:BotPasswords), grant it the rights to edit pages, create pages and upload files, then enter `username@botname` and the generated password.
- **Sign-in window** — log in with your BWiki account in a window hosted by the app.
- **Paste cookies** — if you already have a valid session.

![Settings](docs/screenshots/settings.png)

Credentials are encrypted by the operating system (Electron `safeStorage`) and kept in the app's user data directory. They are only ever sent to the wiki, to authenticate.

## How edits are kept safe

- Every submission carries the revision it was based on. If someone else edited the page in the meantime, the wiki rejects the edit and the app asks you to look at the new version first.
- New pages are created with `createonly`: an existing page is never overwritten.
- Nothing is submitted without a preview and an edit summary.
- Requests to the wiki are sent one at a time with a short pause in between, and identify themselves with a dedicated User-Agent.

## Unattended mode

When the switch in **Settings** is on, the app records the nearest end time — the two convene periods and the version activities — and checks one minute after it:

- Once a convene period has ended on the wiki, the character and weapon convene pages and the convene config page are switched to the new period.
- The activity calendar is updated when it differs from the Kuro Wiki.
- A page is left alone if its period has not ended yet, or if someone else changed it first.
- Automatic edits say so in the edit summary (`自动换期` / `活动唤期`).

If the switch could not be made at that time — the Kuro Wiki has not posted the new period yet, the edit was rejected, or an image is still missing — the app looks again two hours later. Settings shows the next run time in **下次换期**.

The data for the new period comes from the Kuro Wiki first. If it has not been updated yet, the app uses the stored next period whose start time has come, and failing that the convene notice that has already opened.

The switch is restricted to the maintainer's account, listed in `OWNERS` in `src/main/auto.ts`. Any signed-in account can still use **现在查一次（只看，不提交）**, which shows what would change without submitting anything.

## Updates

The app looks at the releases of this repository for a new version. Three switches in **Settings** decide what it does: check at startup, download a new version automatically, install it while idle. Installing closes the app and puts the new version in the same place. **Check for updates** does the same on demand.

Wallpapers from the Kuro Wiki are downloaded into the app's user data directory, not into this repository. They belong to Kuro Games and are for personal use only; **Settings** shows how to remove the ones you do not want.

## Project layout

```
src/main/        Electron main process: wiki API, data sources, sign-in, unattended mode
src/preload/     context bridge between the page and the main process
src/renderer/    the interface (TypeScript and plain DOM, no UI framework)
build/           app icon sources
tools/           icon generator
docs/            screenshots
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The changelog is in [CHANGELOG.md](CHANGELOG.md).

## License

The code is released under the [MIT License](LICENSE).

Game-related assets in this repository — interface textures, icons and wallpapers under `src/renderer/assets/`, and the screenshots under `docs/` — belong to Kuro Games and their respective owners. They are included so that the editor looks like the wiki it works with, and are not covered by the MIT License.

This project is not affiliated with or endorsed by Kuro Games or biligame.
