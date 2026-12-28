# Visual Define-XML Editor

A cross-platform desktop application which allows to edit and review files created using Define-XML 2.0 and ARM 1.0 CDISC standards.

Visit [defineeditor.com](http://defineeditor.com) to learn more about the Editor.

# Installation

A compiled version of the application can be downloaded from the [site](http://defineeditor.com/downloads).

# Support

* [Github Issues](https://github.com/defineEditor/editor/issues)
* [Telegram](https://t.me/defineeditor)
* [support@defineeditor.com](mailto:support@defineeditor.com)

# Development

The application is a [Tauri 2](https://tauri.app/) desktop program: a React front end built with
[Vite](https://vite.dev/), shown in the system's webview, and a small Rust back end.

## Prerequisites

* Git
* Node.js 22.15+ or 24+
* pnpm 10 (`corepack enable` uses the version given in `package.json`)
* Rust, installed with [rustup](https://rustup.rs/); the version is set in `src-tauri/rust-toolchain.toml`
* A C compiler (libxml2 and libxslt are built from the sources in `src-tauri/xslt`)
* The [Tauri system dependencies](https://tauri.app/start/prerequisites/): on Linux, WebKitGTK 4.1 and its
  companions and the OpenSSL and D-Bus development files; on Windows, the Microsoft C++ Build Tools and the WebView2
  runtime; on macOS, the Xcode Command Line Tools

## Getting started

```sh
git clone https://github.com/defineEditor/editor.git
cd editor
pnpm install
pnpm hooks:install   # optional: lint the staged files before each commit
pnpm dev             # starts Vite and the application, with reloading
```

## Checks

| Command | What it does |
|---|---|
| `pnpm check` | lint, unused code and dependencies, type check and unit tests |
| `pnpm lint`, `pnpm lint:fix` | ESLint |
| `pnpm lint:unused` | [Knip](https://knip.dev/): unused files and dependencies |
| `pnpm typecheck` | TypeScript over the JavaScript files marked `// @ts-check` |
| `pnpm test`, `pnpm test:watch` | Vitest unit tests (`test/`) |
| `pnpm test:ui` | opens every tab and page in headless Chrome or Chromium; `SCREENSHOTS=folder` keeps pictures |
| `pnpm test:rust` | Rust tests; run `pnpm build:web` once before |
| `pnpm format <files>`, `pnpm format:check <files>` | Prettier |

Older files have not been reformatted with Prettier yet: format the files you add, and keep unrelated
reformatting out of your changes. Files in `app/platform` and `app/main` carry `// @ts-check`; add it to new
files there.

## Building

```sh
pnpm build
```

The program is written to `src-tauri/target/release/define-editor` and the packages to
`src-tauri/target/release/bundle`: a Debian package and an AppImage on Linux, an NSIS installer on Windows, a disk
image on macOS. Use `pnpm build --no-bundle` for the program only, or `--bundles deb` for one kind of package. On
distributions with a recent toolchain, such as Arch, the AppImage needs `NO_STRIP=1`. A package runs only on systems
with the same or newer system libraries than the one it was built on.

### Releases

`.github/workflows/release.yml` builds the packages on Ubuntu 22.04, Windows and macOS, together with a portable Windows
version (one `.exe`, no installation). Start it by hand to get them as workflow artifacts, or push a tag such as
`v2.0.0-beta.1` to also get a draft release with checksums. The packages are not signed.

### macOS

The application needs macOS 13.3 or newer; the disk image of the release workflow runs on Apple silicon and Intel.
It is not notarised by Apple, so macOS refuses to open it at first: try to open it, then allow it under System
Settings > Privacy & Security > Open Anyway. Cmd takes the place of Ctrl in the shortcuts, except for Ctrl+H,
Ctrl+M and Ctrl+`, whose Cmd counterparts belong to the system.

CI starts the application on macOS, opens a file, quits it, uses the keychain and prints a page. The screenshots and
the PDF are in the artifact `results-macOS`.

### Windows, cross-built on Linux

With the MinGW-w64 compiler installed (`mingw-w64-gcc` or your distribution's equivalent):

```sh
rustup target add x86_64-pc-windows-gnu   # run in src-tauri
pnpm build --no-bundle --target x86_64-pc-windows-gnu
```

`define-editor.exe` is written to `src-tauri/target/x86_64-pc-windows-gnu/release/`. Keep
`WebView2Loader.dll`, which is next to it, in the same folder as the program.

## Architecture

| Path | Content |
|---|---|
| `app/` | The front end: React components, Redux store, Define-XML parsers and writers |
| `app/entry.js` | Start-up: prepares the platform layer, then loads the application |
| `app/main/` | Handlers for file, study, backup, export and terminology operations |
| `app/platform/` | Access to the desktop (files, dialogs, windows); the only code which imports `@tauri-apps/*` |
| `app/static/` | Sample study, stylesheet, templates and the PDF.js viewer |
| `src-tauri/` | The Rust back end: commands, preview, export, network requests and the XSLT engine (`xslt/`) |
| `test/` | Unit tests; the platform layer runs on Node there |

The webview makes no network requests. Those to the CDISC Library and the NCI site are made by
`src-tauri/src/library.rs` (https only; a server which is not built in has to be allowed by the user).

The folders of `app/` are imported by name (`utils/...`, `components/...`, `platform`). A new folder has to be
added to `tsconfig.json` and `knip.json` as well.

## Authors

The editor was created by

* [**Dmitry Kolosov**](https://www.linkedin.com/in/dmitry-kolosov-91751413/)
* [**Sergei Krivtcov**](https://www.linkedin.com/in/sergey-krivtsov-677419b4/)

and is developed at [defineEditor/editor](https://github.com/defineEditor/editor). This repository,
[tomhub/editor_revival](https://github.com/tomhub/editor_revival), holds a modified version: since 2025 the application was
moved from Electron to Tauri and most of its libraries were replaced. The changes are in the Git history.

## License

This project is licensed under version 3 of the GNU Affero General Public License: see [LICENSE.txt](LICENSE.txt).

The licences of the software of others which it contains are in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) and, in the
application, under About. After changing dependencies or copied code run `pnpm licenses:write` (CI checks it); code which is
copied or ported from elsewhere has to be added to the list in `scripts/licenses.mjs`.
