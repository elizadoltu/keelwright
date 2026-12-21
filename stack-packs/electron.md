---
id: electron
name: Electron
packages: [electron, "@electron/fuses"]
major: 45
researchedAt: 2026-12-21
status: draft
---

# Stack pack: Electron 45

## Summary

Electron builds desktop apps from web technology. A Node.js main process owns the app and its windows, each window's page runs in a sandboxed Chromium renderer, and a preload script bridges the two [S4]. This pack covers major 45 (resolved 45.8.2): Chromium 156, Node.js 24.22.0, stable since 2026-10-20 [S12][S13][S15]. `@electron/fuses` (2.x) flips security switches in the packaged binary [S7][S26]. Packaging is a separate choice; Electron recommends Electron Forge [S10].

## Project structure

- One folder per process, mirroring Electron's type-only aliases `electron/main`, `electron/renderer` and `electron/common` [S4] and VS Code's target environments, where `common` runs everywhere and `electron-main` may use only `common`, `node` and `electron-utility` [S40]:
  - `src/main/`: the main entry (`main.ts`), windows, IPC handlers and Node-side services.
  - `src/preload/`: `preload.ts`, built into one CommonJS file (see below).
  - `src/renderer/`: the web UI, built by the frontend bundler (see the Vite pack).
  - `src/shared/`: plain TypeScript used by several processes: IPC channel names, payload types and the interface of the API the preload exposes.
- `package.json` `"main"` points at the built main entry, and `electron .` runs it [S20]. The window loads the preload by absolute path (`path.join(__dirname, 'preload.js')` in the tutorial) [S6].
- **The preload is one CommonJS file.** A sandboxed preload's `require` loads only `electron` (also `electron/renderer`, `electron/common`), so "you will not be able to use CommonJS modules to separate your preload script into multiple files"; the docs say to use a bundler [S3]. Sandboxed preloads can't use ESM imports either [S19]. Forge's Vite plugin builds it with output `format: 'cjs'`, `codeSplitting: false` ("Preload scripts require a single entrypoint") and `electron/renderer` external, naming it `[name].cjs` [S33].
- **One tsconfig per process.** The package has no `exports` map and no `main.d.ts`; `electron/main`, `electron/renderer`, `electron/common` and `electron/utility` exist only as `declare module` blocks at the end of `electron.d.ts` [S23][S24]. With an explicit `types` list (the default is `[]` since TypeScript 6.0) only listed packages are included [S38], so `src/main/tsconfig.json` sets `"types": ["node", "electron"]` and `src/preload/tsconfig.json` sets `"types": ["electron"]`. The renderer lists neither. `electron.d.ts` starts with `/// <reference types="node" />`, so Node globals still type-check in the preload; the lint rules below catch Node imports [S24].
- The renderer's view of the bridge is a declaration like the docs' `interface.d.ts`: `declare global { interface Window { electronAPI: IElectronAPI } }` [S2]. Keep `IElectronAPI` in `src/shared/` and the global declaration in `src/renderer/`.

## Naming

- IPC channels are `<area>:<action>` strings such as `dialog:openFile`; the prefix "only serves as a namespace that helps with code readability" [S5]. Define them once as constants in `src/shared/`.
- The bridge is `window.electronAPI`, with one intent-named method per message (`loadPreferences: () => ipcRenderer.invoke('load-prefs')`) [S2].
- The built preload ends in `.cjs` [S33]. An ESM preload would need `.mjs` and can't be sandboxed [S19].

## Testing

- Electron "doesn't actively maintain its own testing solution"; the docs cover WebdriverIO, Selenium, Playwright and a custom driver [S16]. Playwright's Electron support is experimental and covers Electron v32+ [S16][S35].
- E2E with Playwright: `_electron.launch({ args: ['.'] })` starts the app from `package.json` `main`, `firstWindow()` returns the first page, `evaluate(({ app }) => …)` runs code in the main process, and `close()` quits [S16][S36]. `executablePath` defaults to `node_modules/.bin/electron`, so no browser install is needed [S35].
- Specs import `test` and `expect` from a fixtures module, and a fixture does the setup before `use()` and the teardown after it [S37]. So `_electron.launch` and `close()` live in `e2e/fixtures.ts`, not in each spec.
- Test the built, unpackaged app. If launch times out, the `EnableNodeCliInspectArguments` fuse is probably off [S35], as it is in a hardened package [S34]. Check the packaged binary's fuses with `npx @electron/fuses read --app <path>` instead [S26].
- Playwright doesn't intercept native dialogs; stub them in the main process with `electronApp.evaluate(({ dialog }) => …)` [S35].
- A security check: the page's `typeof require` is `'undefined'`, because renderers run without Node.js integration, isolated and sandboxed [S1][S3].
- Logic in `src/shared/` and main-process services that don't import `electron` gets ordinary unit tests (see the test-runner pack).

## Linting and formatting

- Electron ships no lint plugin, and the security checklist names no audit tool [S1]. Forge 8's template ships `.oxlintrc.json` [S41].
- Enforce the process boundaries with ESLint's `no-restricted-imports` per folder (`paths` for module names, `patterns` for groups such as `node:*`). It blocks static imports only [S39]:
  - `src/renderer/**`: no `electron`, `electron/*` or Node built-ins.
  - `src/preload/**`: no Node built-ins and no `electron/main`.
  - `src/shared/**`: no `electron`, `electron/*` or Node built-ins.
  - everywhere: no `@electron/remote` [S18].
- Formatting: the project's formatter; Electron needs nothing extra.

## Security

- Keep the defaults: `nodeIntegration` off (since 5), `contextIsolation` on (since 12), `sandbox` on (since 20), `webSecurity` on. Never enable `allowRunningInsecureContent`, `experimentalFeatures` or `enableBlinkFeatures` [S1][S3].
- Expose one method per IPC message through `contextBridge`, never `ipcRenderer` or `ipcRenderer.send` [S2]. Wrap listeners as `(_event, value) => callback(value)`: passing the callback straight to `ipcRenderer.on` leaks `ipcRenderer` through `event.sender` [S1][S5].
- Validate the sender of every IPC message: check `event.senderFrame`'s origin against an allowlist [S1]. Errors thrown in `handle` reach the renderer as their `message` only [S5].
- Electron approves every permission request by default; set `session.defaultSession.setPermissionRequestHandler` [S1]. Since 45, screen capture arrives as `display-capture` [S11].
- Define a Content-Security-Policy (`<meta http-equiv="Content-Security-Policy" content="default-src 'none'">` or the header through `webRequest.onHeadersReceived`; the header doesn't work with `file://`) [S1].
- In `app.on('web-contents-created')`: handle `will-navigate` with Node's `URL` parser and `preventDefault()`, and return `{ action: 'deny' }` from `setWindowOpenHandler`. Call `shell.openExternal` only with validated URLs [S1].
- Serve app files from a custom scheme instead of `file://` [S1]: `protocol.registerSchemesAsPrivileged` before `ready`, then `protocol.handle`, rejecting paths whose `path.relative` result starts with `..` [S22].
- **Fuses** are flipped after packaging and "before code signing" [S7][S26]. Forge's template sets `RunAsNode` false, `EnableCookieEncryption` true, `EnableNodeOptionsEnvironmentVariable` false, `EnableNodeCliInspectArguments` false, `EnableEmbeddedAsarIntegrityValidation` true and `OnlyLoadAppFromAsar` true [S34]. Turn `GrantFileProtocolExtraPrivileges` off when no page is served from `file://` [S7]. Set `strictlyRequireAllFuses: true` so a newer binary with unknown fuses fails the build; pass `resetAdHocDarwinSignature` for arm64 macOS builds not signed right away [S26].
- ASAR integrity works on macOS and Windows. Forge (7.4.0+) and Electron Packager (18.3.1+) write the hash; other build systems must write it themselves [S8].
- Sign every release: Windows and macOS block unsigned apps unless users take manual steps; macOS also needs notarisation. `safeStorage`, cookie encryption and `autoUpdater` need a signed macOS app [S9].
- Stay on a supported major (the latest three) and migrate "one major version at a time" [S1][S14].

## Performance pitfalls

- The docs' checklist: carelessly included modules, code loaded too soon (defer `require` until needed), a blocked main process (use worker threads and async `fs`), a blocked renderer (`requestIdleCallback`, Web Workers), unnecessary polyfills, blocking network requests, unbundled code, and a default menu nobody needs (`Menu.setApplicationMenu(null)` before `ready`) [S18].
- Avoid synchronous IPC and `@electron/remote` [S18]; `sendSync` blocks the renderer until the reply [S5].
- Run long Node work in a utility process (`UtilityProcess`), which talks to renderers over `MessagePort` [S4].
- IPC payloads use structured clone: DOM objects, `process.env` and Electron objects can't be sent [S5].
- An ESM main process must `await` before `ready`; dynamic `import()` is the risk [S19].

## CI/CD and release

- Since 42, the binary is downloaded the first time Electron runs, not by `postinstall` [S11][S21]; the package has no install scripts and ships an `install-electron` bin [S23]. CI runs `npx install-electron --no` after `npm ci` [S21]. `electron_config_cache` moves the download cache; `ELECTRON_INSTALL_PLATFORM` and `ELECTRON_INSTALL_ARCH` select other targets [S21].
- Linux CI needs a display: run Electron under Xvfb (`xvfb-run`) [S17].
- Build before E2E, since `_electron.launch` runs the built `main` [S16].
- After packaging and before signing, flip the fuses; verify with `npx @electron/fuses read --app` [S26].
- A new major ships every 8 weeks and only the latest three are supported [S14]. Electron 45 reaches end of life on 2027-04-27 and 46 is due on 2027-01-05, both tentative [S15].

## Conventions

- **Clean Architecture:** the dependency rule runs by process. `src/shared/` is the inner layer (pure TypeScript, no `electron`, no Node built-ins). Main-process services hold the use cases and import `electron` only in adapters: window creation, IPC handlers, protocol handlers. The renderer depends only on the `IElectronAPI` interface, never on `electron` [S2][S40]. `no-restricted-imports` enforces it [S39].
- **Atomic Design:** applies only to the renderer UI (see the frontend pack); main and preload have no components.
- **Humble Object:** the preload is humble: each method is one line mapping to `ipcRenderer.invoke` [S2]. IPC handlers are thin: check the sender, validate the payload, call a service [S1]. Services get unit tests without Electron; Playwright covers the wiring [S16].

## Version notes

- **45.0** [S11][S13]:
  - Sandboxed preloads lose the `events`, `timers` and `url` shims and the `Buffer`, `setImmediate` and `clearImmediate` globals; use Web APIs or bundle a polyfill.
  - `ipcRenderer` and `process` in sandboxed preloads use a native `EventEmitter`.
  - Workers created by subframes need `nodeIntegrationInSubFrames` for Node.js.
  - Screen capture is requested as `display-capture`.
  - `window.open()` children of unsandboxed windows get their own sandboxed process.
  - File descriptors inside ASAR archives work only through `fs`.
  - `contentTracing` writes Perfetto protobuf; `enableHeapProfiling()` is removed.
  - Deprecated: `safeStorage.isEncryptionAvailable()`, `encryptString()` and `decryptString()`, removed in 46; use the `…Async` methods.
- **44.0:** macOS 13 or later; no 32-bit Windows or armv7l builds; `clipboard` is gone from the renderer and promise-based in main [S11].
- **42.0:** the binary downloads on first run instead of `postinstall` [S11][S21].
- **28.0:** ESM in the main process [S19].
- Electron 42 is out of support [S12].

## Scaffold

### Generator

None. Forge's `create-electron-app` [S29], at 8.1.2, takes `--template`, `--typescript`, `--skip-git`, `--electron-version`, `--package-manager`, `--force` and `--copy-ci-files` [S30], but it always installs dependencies [S31] and makes Forge the packager, whose Vite support is experimental [S32]. Set Electron up by hand:

1. `npm install --save-dev electron@45.8.2` (the README's command with the version pinned) [S25], then `npx install-electron --no` [S21].
2. `npm install --save-dev @electron/fuses` (Forge projects add `@electron-forge/plugin-fuses`) [S28]. It is ESM-only and needs Node.js 22.12+ [S27].
3. In `package.json`, set `"main"` to the built main entry and add `"start": "electron ."` [S20].
4. Write `src/main/main.ts`: `app.whenReady()` creates the window and registers `activate`; `window-all-closed` quits except on macOS [S20]. Register `will-navigate`, `setWindowOpenHandler` and `setPermissionRequestHandler` [S1].
5. Write `src/preload/preload.ts` with `contextBridge.exposeInMainWorld` [S2], bundled to one CommonJS file [S3][S33].
6. Write the per-process tsconfigs (Project structure) [S24][S38].
7. Flip fuses: with Forge, a `FusesPlugin` in `forge.config.ts` [S28][S34]; otherwise `scripts/flip-fuses.mjs` calls `flipFuses` from the packager's after-pack step [S26].
8. Write `e2e/fixtures.ts`, extending `test` with an `electronApp` fixture that launches and closes the app [S16][S37].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | config | `"main":` | S20 |
| `src/main/main.ts` or `src/main/index.ts` | other | `whenReady` | S20 |
| `src/main/**/*.ts` | other | `setWindowOpenHandler` | S1 |
| `src/main/**/*.ts` | other | `setPermissionRequestHandler` | S1 |
| `src/main/**/*.ts` | other | `will-navigate` | S1 |
| `src/preload/preload.ts` or `src/preload/index.ts` | other | `contextBridge.exposeInMainWorld` | S2, S3 |
| `src/main/tsconfig.json` or `tsconfig.main.json` | config | `"types": ["node", "electron"]` | S24, S38 |
| `src/preload/tsconfig.json` or `tsconfig.preload.json` | config | `"types": ["electron"]` | S24, S38 |
| `forge.config.ts` or `forge.config.mts` or `scripts/flip-fuses.mjs` | config | `FuseV1Options.RunAsNode` | S7, S26, S28 |
| `e2e/fixtures.ts` | test:e2e | `_electron` | S16, S35, S37 |
| `eslint.config.js` or `eslint.config.mjs` or `eslint.config.ts` | config | `no-restricted-imports` | S39 |

### Tasks

None. Electron fills no task of the contract: the bundler's `build` compiles main, preload and renderer, the packager makes installers, and Playwright's `test:e2e` launches the built app. `npm start` (`electron .`) runs the last build [S20].

| Task | Command | Sources |
|---|---|---|

### Machine

None. Electron 45 needs Node.js 22.12.0 or later [S23]; Xvfb is a CI concern (below).

| CLI | Check | Level | Why |
|---|---|---|---|

### On edit

None. Electron is neither a formatter nor a linter; its import rules run through ESLint's row.

| Files | Command | Reports |
|---|---|---|

### CI

After `npm ci`, run `npx install-electron --no` [S21], then build. On Linux, run the `test:e2e` task under `xvfb-run` [S17]; it needs no browser install [S35]. Release jobs package, flip fuses, check them with `npx @electron/fuses read --app <packaged app>` [S26], then sign and notarise [S9].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| ELECTRON-01 | Never set `nodeIntegration: true`, `contextIsolation: false`, `sandbox: false`, `webSecurity: false`, `allowRunningInsecureContent`, `experimentalFeatures` or `enableBlinkFeatures`. | test: Playwright e2e asserts `typeof require` is `'undefined'` in the window | S1, S3, S16 |
| ELECTRON-02 | The preload exposes one intent-named method per IPC message via `contextBridge.exposeInMainWorld`; never `ipcRenderer` or its methods themselves. | review | S1, S2 |
| ELECTRON-03 | Listener bridges pass only the payload (`(_event, value) => callback(value)`), never the IPC event. | review | S1, S5 |
| ELECTRON-04 | Every `ipcMain.handle`/`ipcMain.on` handler checks `event.senderFrame`'s origin against an allowlist and validates its arguments. | review | S1 |
| ELECTRON-05 | Use `invoke`/`handle` for request–response; no `sendSync` and no `@electron/remote`. | lint: eslint no-restricted-imports `@electron/remote` | S5, S18, S39 |
| ELECTRON-06 | `src/renderer/**` imports no `electron`, `electron/*` or Node built-ins; it uses only `window.electronAPI`. | lint: eslint no-restricted-imports | S2, S3, S39 |
| ELECTRON-07 | The preload imports only `electron`/`electron/renderer`/`electron/common` and local modules, and is bundled into one CommonJS file. | lint: eslint no-restricted-imports `node:*` in `src/preload/**` | S3, S19, S33, S39 |
| ELECTRON-08 | `src/shared/**` imports no `electron` and no Node built-ins. | lint: eslint no-restricted-imports | S39, S40 |
| ELECTRON-09 | Main's tsconfig lists `"types": ["node", "electron"]`, the preload's `"types": ["electron"]`; the renderer's lists neither. | config: tsconfig "types" | S24, S38 |
| ELECTRON-10 | Set `setPermissionRequestHandler` and grant only the permissions the app uses (`display-capture` for screen capture since 45). | review | S1, S11 |
| ELECTRON-11 | Deny new windows in `setWindowOpenHandler`, block off-origin `will-navigate` with `URL` parsing, and pass only validated URLs to `shell.openExternal`. | review | S1 |
| ELECTRON-12 | Every page has a Content-Security-Policy (meta tag or `onHeadersReceived`). | review | S1 |
| ELECTRON-13 | Serve app files through `protocol.handle` on a privileged custom scheme with a path-escape check, not `file://`; then turn `GrantFileProtocolExtraPrivileges` off. | review | S1, S7, S22 |
| ELECTRON-14 | Packaged builds flip `RunAsNode` and `EnableNodeOptionsEnvironmentVariable` and `EnableNodeCliInspectArguments` off, and `EnableCookieEncryption`, `EnableEmbeddedAsarIntegrityValidation` and `OnlyLoadAppFromAsar` on, after packaging and before signing. | ci: npx @electron/fuses read --app | S7, S8, S26, S34 |
| ELECTRON-15 | Long or CPU-heavy work leaves the main process (utility process or worker threads); no synchronous `fs` in main. | review | S4, S7, S18 |
| ELECTRON-16 | E2E launches the built, unpackaged app with `_electron.launch` in the fixtures module, never in specs; native dialogs are stubbed via `electronApp.evaluate`. | review | S16, S35, S37 |
| ELECTRON-17 | Linux CI runs Electron tests under `xvfb-run` and downloads the binary with `npx install-electron --no`. | ci: xvfb-run | S17, S21 |
| ELECTRON-18 | Stay on one of the latest three majors; upgrade one major at a time and replace deprecated APIs (e.g. sync `safeStorage` methods) before the next. | review | S1, S11, S14 |
| ELECTRON-19 | Sign every release build, and notarise it on macOS. | review | S9 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Security | https://www.electronjs.org/docs/latest/tutorial/security |
| S2 | official | Context Isolation | https://www.electronjs.org/docs/latest/tutorial/context-isolation |
| S3 | official | Process Sandboxing | https://www.electronjs.org/docs/latest/tutorial/sandbox |
| S4 | official | Process Model | https://www.electronjs.org/docs/latest/tutorial/process-model |
| S5 | official | Inter-Process Communication | https://www.electronjs.org/docs/latest/tutorial/ipc |
| S6 | official | Using Preload Scripts | https://www.electronjs.org/docs/latest/tutorial/tutorial-preload |
| S7 | official | Electron Fuses | https://www.electronjs.org/docs/latest/tutorial/fuses |
| S8 | official | ASAR Integrity | https://www.electronjs.org/docs/latest/tutorial/asar-integrity |
| S9 | official | Code Signing | https://www.electronjs.org/docs/latest/tutorial/code-signing |
| S10 | official | Application Packaging | https://www.electronjs.org/docs/latest/tutorial/application-distribution |
| S11 | official | Breaking Changes | https://www.electronjs.org/docs/latest/breaking-changes |
| S12 | official | Electron 45 | https://www.electronjs.org/blog/electron-45-0 |
| S13 | official | v45.0.0 release notes | https://releases.electronjs.org/release/v45.0.0 |
| S14 | official | Electron Releases | https://www.electronjs.org/docs/latest/tutorial/electron-timelines |
| S15 | official | Release schedule | https://releases.electronjs.org/schedule |
| S16 | official | Automated Testing | https://www.electronjs.org/docs/latest/tutorial/automated-testing |
| S17 | official | Testing on Headless CI Systems | https://www.electronjs.org/docs/latest/tutorial/testing-on-headless-ci |
| S18 | official | Performance | https://www.electronjs.org/docs/latest/tutorial/performance |
| S19 | official | ES Modules (ESM) in Electron | https://www.electronjs.org/docs/latest/tutorial/esm |
| S20 | official | Building your First App | https://www.electronjs.org/docs/latest/tutorial/tutorial-first-app |
| S21 | official | Installation | https://www.electronjs.org/docs/latest/tutorial/installation |
| S22 | official | protocol API | https://www.electronjs.org/docs/latest/api/protocol |
| S23 | official | electron 45.8.2 package.json | https://cdn.jsdelivr.net/npm/electron@45.8.2/package.json |
| S24 | official | electron 45.8.2 electron.d.ts | https://cdn.jsdelivr.net/npm/electron@45.8.2/electron.d.ts |
| S25 | official | electron 45.8.2 README | https://cdn.jsdelivr.net/npm/electron@45.8.2/README.md |
| S26 | official | @electron/fuses README | https://github.com/electron/fuses |
| S27 | official | @electron/fuses npm metadata | https://registry.npmjs.org/@electron/fuses/latest |
| S28 | maintainer | Electron Forge: Fuses Plugin | https://www.electronforge.io/config/plugins/fuses |
| S29 | maintainer | Electron Forge: Getting Started | https://www.electronforge.io/ |
| S30 | maintainer | create-electron-app CLI source | https://github.com/electron/forge/blob/main/packages/external/create-electron-app/src/create-electron-app.ts |
| S31 | maintainer | create-electron-app init source | https://github.com/electron/forge/blob/main/packages/external/create-electron-app/src/init.ts |
| S32 | maintainer | Electron Forge: Vite Plugin | https://www.electronforge.io/config/plugins/vite |
| S33 | maintainer | Forge Vite plugin preload config | https://github.com/electron/forge/blob/main/packages/plugin/vite/src/config/vite.preload.config.ts |
| S34 | maintainer | Forge Vite template forge.config.mts | https://github.com/electron/forge/blob/main/packages/template/vite/tmpl/forge.config.mts |
| S35 | maintainer | Playwright: Electron | https://playwright.dev/docs/api/class-electron |
| S36 | maintainer | Playwright: ElectronApplication | https://playwright.dev/docs/api/class-electronapplication |
| S37 | maintainer | Playwright: Fixtures | https://playwright.dev/docs/test-fixtures |
| S38 | maintainer | TSConfig Reference: types | https://www.typescriptlang.org/tsconfig/#types |
| S39 | maintainer | ESLint: no-restricted-imports | https://eslint.org/docs/latest/rules/no-restricted-imports |
| S40 | reference-project | VS Code: Source Code Organization (a large Electron app layered by process) | https://github.com/microsoft/vscode/wiki/Source-Code-Organization |
| S41 | maintainer | Forge Vite template files | https://github.com/electron/forge/tree/main/packages/template/vite/tmpl |
