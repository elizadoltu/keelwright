---
id: vite
name: Vite
packages: [vite, "@vitejs/*"]
major: 8
researchedAt: 2026-12-21
status: draft
---

# Stack pack: Vite 8

## Summary

Vite is the dev server and production bundler for browser front ends. In development it serves source over native ESM with HMR; `vite build` produces optimized static files with Rolldown [S3][S13]. Vite 8.0 (12 Mar 2026) replaced esbuild and Rollup with Rolldown and Oxc [S1][S2]. This pack covers Vite 8, researched against 8.4.5 (2026-12-21), which needs Node.js `^20.19.0 || >=22.12.0` [S22][S23].

## Project structure

- **Root and entry.** `index.html` is the entry point and part of the module graph; Vite resolves its `<script type="module" src="...">` tags [S3]. It lives in the project root (`root`, default `process.cwd()`) [S6]. A renderer in a subfolder, as in an Electron app, sets `root` to that folder, or runs `vite serve some/sub/dir` [S3][S6].
- **Template choices.** create-vite's top-level `index.html`, `src/main.ts(x)` and the `tsconfig.app.json` / `tsconfig.node.json` split are the template's choices, not Vite's requirements [S26][S27][S30]. Current templates have no `src/vite-env.d.ts`; they put `"types": ["vite/client"]` in the tsconfig [S27][S10]. A TypeScript pack with its own per-context tsconfigs replaces them, as long as browser code gets `vite/client` types.
- **Config.** `vite.config.ts` (or another JS/TS extension) in the root, exporting `defineConfig(...)` or a function of `{ command, mode, isSsrBuild, isPreview }` [S5]. `.env` files are not in `process.env` while the config runs; read them with `loadEnv(mode, process.cwd(), '')` [S5].
- **`public/`.** Files that must keep their exact name (e.g. `robots.txt`) go in `<root>/public`, served at `/` and copied as is into `dist/` [S12]. Everything else is imported, so it is hashed [S12].
- **Output and caches.** `vite build` writes `dist/` (`build.outDir`) [S8]. Pre-bundled dependencies are cached in `node_modules/.vite` (`cacheDir`) [S6][S17]. `build.manifest` and `build.license` write into `dist/.vite/` [S8].

## Naming

- Config: `vite.config.{js,mjs,ts,mts}` and other JS/TS extensions [S5].
- CSS Modules end in `.module.css` (also `.module.scss` etc.) [S10].
- Env files: `.env`, `.env.local`, `.env.[mode]`, `.env.[mode].local`; client-visible variables start with `VITE_` [S11].
- Import suffixes: `?url`, `?raw`, `?inline`, `?no-inline`, `?worker`, `?sharedworker` [S10][S12].
- Plugins need a `name`, shown in warnings and errors. Published Vite-only plugins use the `vite-plugin-` prefix (framework-specific: `vite-plugin-react-`); plugins without Vite-specific hooks use `rolldown-plugin-` [S32]. Virtual modules: `virtual:my-module`, resolved to `'\0' + id` [S32].

## Testing

- Vite has no test runner. Vitest "reads your `vite.config.*` by default", so plugins, aliases and `define` apply in tests; a `vitest.config.*` overrides it. Vitest 5 needs Vite >= 6.4 [S36].
- Vite only transpiles TypeScript and does "NOT perform type checking" [S10]. Run `tsc --noEmit` separately; the React template's build script runs `tsc -b && vite build` [S10][S26].
- E2E tests run against the production build served by `vite preview` (port `4173`), not the dev server [S9][S14]. Playwright starts it with `webServer` and `reuseExistingServer: !process.env.CI` [S38].
- Opening built files over `file://` fails with CORS errors; use `vite preview` [S16].

## Linting and formatting

- Vite ships no linter or formatter. create-vite's React templates use Oxlint (`"lint": "oxlint"`, `.oxlintrc.json` with `react/only-export-components`) unless `--eslint` is passed; vanilla templates have no linter [S24][S26][S29][S39]. The project's linter pack decides.
- React Fast Refresh needs files that "only export React components"; the plugin README names the ESLint, Oxlint and Biome rules that check it [S33].
- tsconfig for code Vite transforms: `"isolatedModules": true` (Oxc supports neither `const enum` nor implicit type-only imports), `import type` for types, `"moduleResolution": "bundler"` and `"allowImportingTsExtensions": true` [S10][S15]. The templates also set `verbatimModuleSyntax`, `noEmit` and `skipLibCheck` [S27].

## Security

The security policy treats every request reaching the dev or preview server as potentially hostile. Leaks through `VITE_` variables or `define`, malicious plugins and attacker-controlled config are out of its scope, so they are the project's job [S19].

- **Env leaks.** Only `VITE_*` variables reach client code, inlined into the bundle, so they "should _not_ contain sensitive information such as API keys" [S11]. `envPrefix: ''` would expose every variable; Vite throws on it [S6]. `define` values are inlined too [S6]. Ignore `*.local` in git [S11][S28].
- **Network exposure.** `server.host` defaults to `'localhost'`; `--host` or `true` listens on LAN and public addresses [S7]. The critical RCE GHSA-p4f5-76q4-ffq7 (fixed in 8.3.7) affected only apps that expose the dev server this way [S20][S21].
- **Hosts and origins.** `server.allowedHosts: true` allows DNS-rebinding attacks, and `server.cors: true` lets any website download source; list them explicitly [S7]. `preview.*` inherits both [S9]. Proxied WebSockets are not origin-checked [S7].
- **File access.** `server.fs.strict` (default `true`; `'extended'` since 8.4 also covers plugin-loaded modules) limits served files to `server.fs.allow` [S7][S22]. A custom `server.fs.deny` replaces the default `['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**']` [S7].
- **CSP.** `html.cspNonce` adds a nonce to generated tags and a `csp-nonce` meta placeholder to replace per request. Small assets inline as `data:` URIs: allow `data:` in `img-src`/`font-src` or set `build.assetsInlineLimit: 0`, never in `script-src` [S8][S10].
- **Source maps.** `build.sourcemap` defaults to `false`; `'hidden'` writes maps without the comment that points to them [S8].
- **Supported versions.** 8.4 gets regular patches; 8.3 and 7.3 important and security fixes; 8.2 and 6.4 security fixes only [S18].

## Performance pitfalls

- Barrel files and extension-less imports cost resolve work; import modules directly, with extensions [S15].
- Plugins must not run long work in `config`, `configResolved` or `buildStart`, and should filter early in `transform`. Inspect with `vite --debug plugin-transform` or `vite --profile` [S15][S16].
- Warm up hot files with `server.warmup.clientFiles`; find them with `vite --debug transform` [S15].
- Prefer plain CSS (nesting via PostCSS or Lightning CSS) to Sass/Less/Stylus, and import SVGs as URLs or strings, not components [S15].
- `resolve.tsconfigPaths: true` honours tsconfig `paths` at a small cost; it is off by default [S2][S6].
- `build.chunkSizeWarningLimit` is 500 kB [S8]. Split with `build.rolldownOptions.output.codeSplitting` groups (`name`, `test`, `priority`, `minSize`, `maxSize`) [S13][S35]. Manual splitting can run side effects early; see `output.strictExecutionOrder` [S35].
- Stale pre-bundles after `npm link`: restart with `vite --force` [S16][S17]. Full reloads inside circular imports: trace with `vite --debug hmr` [S16].

## CI/CD and release

- Build with `npm ci` and `npm run build`; the output is `dist/` [S14]. The docs' GitHub Pages workflow uses `actions/setup-node` with `node-version: lts/*` and `cache: 'npm'`, uploads `./dist` with `actions/upload-pages-artifact` and deploys with `actions/deploy-pages` [S14].
- `base` is `/` for a root domain and `'/<REPO>/'` for a GitHub project page [S14]. Runtime URLs use `import.meta.env.BASE_URL`, written exactly like that [S13].
- `vite preview` is "not meant as a production server"; deploy `dist/` to a static host [S4][S14].
- After a deploy, open tabs may request deleted chunks. Listen for `vite:preloadError` (e.g. reload) and serve the HTML with `Cache-Control: no-cache` [S13].
- `vite build --mode staging` loads `.env.staging`; mode and `NODE_ENV` are separate [S11].
- `build.license: true` writes `.vite/license.md` listing bundled dependency licenses [S8][S10].
- Vite processes lock `cacheDir`; a second one in the same project needs `--bypass-lock` [S4].

## Conventions

- **Clean Architecture.** Vite belongs to the outermost layer: config, plugins and `index.html` [S3][S5]. Read `import.meta.env` in one module (e.g. `src/config/env.ts`) that passes plain values inward, so entities and use cases import no Vite-only API (`import.meta.env`, `import.meta.glob`, `?raw`) and run under plain Node [S10][S11]. Layer folders can get aliases via `resolve.alias` or tsconfig `paths` with `resolve.tsconfigPaths` [S6]; the linter enforces the dependency rule.
- **Atomic Design.** Not applicable: Vite has no component model, so the UI framework pack places atoms to pages. Vite's part is CSS Modules (`*.module.css`) and imported assets next to each component [S10][S12].
- **Humble Object.** `vite.config.ts` and custom plugins stay thin: plugin hooks filter and delegate to plain, unit-tested functions [S15][S32]. The entry (`src/main.ts`) only mounts the app.

## Version notes

Vite 8.0 (12 Mar 2026) [S1][S2]:

- **Rolldown and Oxc.** Renamed options, old names deprecated but still converted: `build.rollupOptions` → `build.rolldownOptions`, `worker.rollupOptions` → `worker.rolldownOptions`, `esbuild` → `oxc`, `optimizeDeps.esbuildOptions` → `optimizeDeps.rolldownOptions`, `transformWithEsbuild` → `transformWithOxc` [S1]. 8.4.0 removed `optimizeDeps.rollupOptions` [S22].
- **Minify.** `build.minify` is `boolean | 'oxc' | 'terser' | 'esbuild'`, default `'oxc'` for client builds and `false` for SSR. `'esbuild'` is deprecated; `'terser'` and `'esbuild'` need the package installed [S1][S8]. `build.cssMinify` defaults to `'lightningcss'` [S8].
- **Chunking.** The object form of `output.manualChunks` is removed and the function form deprecated; use `codeSplitting` [S1][S13].
- **Removed or no-op.** `build.commonjsOptions` (no-op), `output.format` `'system'` and `'amd'`, URLs passed to `import.meta.hot.accept`, the `shouldTransformCachedModule`, `resolveImportMeta` and `renderDynamicImport` hooks, and ES5 output through plugin-legacy. `resolve.alias[].customResolver` is deprecated [S1].
- **Behaviour.** CJS `default` imports are consistent now (`legacy.inconsistentCjsInterop: true` is a temporary escape hatch). Format sniffing between `browser` and `module` fields is gone. `import.meta.url` in UMD/IIFE output becomes `undefined`. Native decorators are not lowered [S1].
- **Target.** `build.target` defaults to `'baseline-widely-available'`: Chrome/Edge 111, Firefox 114, Safari 16.4 [S1][S8]. The lowest custom target is `es2015`; polyfills need `@vitejs/plugin-legacy` [S13][S31].
- **New.** `resolve.tsconfigPaths`, `devtools`, `server.forwardConsole` (on when a coding agent is detected), `.wasm?init` in SSR, and experimental full bundle mode (`--experimentalBundle`) [S2][S4][S7].
- **8.x minors.** 8.1 extended the `server.fs.deny` defaults and renamed `server.hmr` socket options to `server.ws`; 8.3 added a top-level `tsconfig` option; 8.4 added `server.fs.strict: 'extended'` and deprecated `--configLoader=runner` [S7][S22].
- **Plugins.** `@vitejs/plugin-react` 6 (6.3.1) does React Refresh with Oxc, dropped Babel and Vite 7, and runs the React Compiler through `@rolldown/plugin-babel` with `reactCompilerPreset` [S2][S33][S34].
- **Dependencies.** `lightningcss` is now a regular dependency; `esbuild`, `terser`, `sass`, `less` and `@vitejs/devtools` are optional peers [S2][S23].

## Scaffold

### Generator

`npm create vite@9.4.2 <dir> -- --template vanilla-ts --no-interactive --no-immediate` [S3][S24][S37].

- create-vite has its own versions; 9.4.2 is current and its templates depend on `vite@^8.4.5`. Pin `vite` to `8.4.5` afterwards [S24][S26][S39].
- `--no-interactive` stops the prompts, which otherwise start whenever stdin is a TTY. `--no-immediate` skips the install and `dev` run. An unknown `--template` silently becomes `vanilla-ts` [S24].
- `vanilla-ts` is the smallest template; a UI framework pack may pick `react-ts` (Oxlint, or `--eslint`), `vue-ts` or `svelte-ts` [S3][S24].
- It runs no git command and writes no `AGENTS.md`, `CLAUDE.md` or `.claude/` [S24].
- A non-empty target cancels it, and `--overwrite` deletes everything except `.git`. Generate into a new empty folder and move the files in [S24].
- Keep only what Vite needs (below) where other packs own tsconfigs or app structure. Adding Vite to an existing app: `npm install -D vite`, an `index.html` and the scripts below [S3].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `vite.config.ts` or `vite.config.mts` or `vite.config.js` or `vite.config.mjs` | config | `defineConfig` | S5 |
| `index.html` or `**/index.html` | other | `type="module"` | S3, S6, S30 |
| `package.json` | config | `vite build` | S3, S26 |
| `.gitignore` | other | `*.local` | S11, S28 |

### Tasks

| Task | Command | Sources |
|---|---|---|
| dev | `vite` | S3, S4 |
| build | `vite build` | S3, S4 |
| preview | `vite preview` | S3, S4 |

### Machine

None. Vite needs only Node.js `^20.19.0 || >=22.12.0` and a package manager [S3][S23].

### On edit

None. Vite is neither a formatter nor a linter [S3].

### CI

Use a Node.js version inside `engines.node` [S23]. Run `npm ci` and the build, and keep `dist/` as the artifact for deploys and for E2E tests against `vite preview` [S14]. Vite needs no browsers or services, and `node_modules/.vite` needs no cache because pre-bundling only happens in development [S17].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| VITE-01 | Client code reads only `VITE_*` variables, and they never hold secrets (API keys, tokens); secrets stay on a server. | review | S11, S19 |
| VITE-02 | Never set `envPrefix` to `''`; keep the default `VITE_`. | config: vite `envPrefix` | S6 |
| VITE-03 | `.gitignore` ignores `*.local`, so `.env.local` and `.env.[mode].local` stay out of git. | config: .gitignore `*.local` | S11, S28 |
| VITE-04 | Keep `server.host` at `'localhost'`; use `--host` only on a trusted network and a supported, patched Vite. | config: vite `server.host` | S7, S18, S21 |
| VITE-05 | Never set `server.allowedHosts` or `preview.allowedHosts` to `true`; list hostnames, never a top-level domain. | config: vite `server.allowedHosts` | S7, S9 |
| VITE-06 | Never set `server.cors` or `preview.cors` to `true`; list the allowed origins. | config: vite `server.cors` | S7, S9 |
| VITE-07 | Keep `server.fs.strict` on (`true` or `'extended'`); a custom `server.fs.deny` repeats every default entry. | config: vite `server.fs.strict`, `server.fs.deny` | S7 |
| VITE-08 | Use Vite 8 names: `build.rolldownOptions`, `worker.rolldownOptions`, `oxc`, `optimizeDeps.rolldownOptions`, `transformWithOxc`; never `build.rollupOptions`, `esbuild`, `optimizeDeps.esbuildOptions` or `build.commonjsOptions`. | review | S1, S8 |
| VITE-09 | Split chunks with `build.rolldownOptions.output.codeSplitting` groups, never `manualChunks`. | review | S1, S13, S35 |
| VITE-10 | Leave `build.minify` at its default `'oxc'` (`false` only to debug); never `'esbuild'`. | config: vite `build.minify` | S1, S8 |
| VITE-11 | Type-check outside Vite: `tsc --noEmit` (or `tsc -b`) runs in the check task and CI, because `vite build` does not type-check. | ci: tsc --noEmit | S10, S26 |
| VITE-12 | tsconfigs for code Vite transforms set `"isolatedModules": true` and `"types": ["vite/client"]`; type-only imports use `import type`. | config: tsconfig "isolatedModules": true | S10, S27 |
| VITE-13 | Declare custom `VITE_*` variables in an `ImportMetaEnv` interface in a `.d.ts` file without imports. | types: tsc --noEmit | S11 |
| VITE-14 | Reference `public/` files only by root-absolute path (`/icon.png`); import every other asset so it is hashed. | review | S12 |
| VITE-15 | Build runtime URLs from `import.meta.env.BASE_URL` written literally, never `import.meta.env['BASE_URL']`. | review | S13 |
| VITE-16 | Never serve production with `vite preview`; deploy `dist/` to a static host or server. | review | S4, S14 |
| VITE-17 | Handle `vite:preloadError` (e.g. reload the page) and serve `index.html` with `Cache-Control: no-cache`. | review | S13 |
| VITE-18 | Import modules directly, with their extension; no barrel files that re-export a folder. | review | S15 |
| VITE-19 | With a CSP, set `html.cspNonce` and replace its placeholder per request; never allow `data:` in `script-src` (set `build.assetsInlineLimit: 0` if `data:` is banned). | config: vite `html.cspNonce` | S8, S10 |
| VITE-20 | Keep `build.sourcemap` at `false`, or `'hidden'` when maps go to an error tracker. | config: vite `build.sourcemap` | S8 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Migration from v7 | https://vite.dev/guide/migration |
| S2 | official | Vite 8.0 is out! | https://vite.dev/blog/announcing-vite8 |
| S3 | official | Getting Started | https://vite.dev/guide/ |
| S4 | official | Command Line Interface | https://vite.dev/guide/cli |
| S5 | official | Configuring Vite | https://vite.dev/config/ |
| S6 | official | Shared Options | https://vite.dev/config/shared-options |
| S7 | official | Server Options | https://vite.dev/config/server-options |
| S8 | official | Build Options | https://vite.dev/config/build-options |
| S9 | official | Preview Options | https://vite.dev/config/preview-options |
| S10 | official | Features | https://vite.dev/guide/features |
| S11 | official | Env Variables and Modes | https://vite.dev/guide/env-and-mode |
| S12 | official | Static Asset Handling | https://vite.dev/guide/assets |
| S13 | official | Building for Production | https://vite.dev/guide/build |
| S14 | official | Deploying a Static Site | https://vite.dev/guide/static-deploy |
| S15 | official | Performance | https://vite.dev/guide/performance |
| S16 | official | Troubleshooting | https://vite.dev/guide/troubleshooting |
| S17 | official | Dependency Pre-Bundling | https://vite.dev/guide/dep-pre-bundling |
| S18 | official | Releases | https://vite.dev/releases |
| S19 | official | Security policy · vitejs/vite | https://github.com/vitejs/vite/security/policy |
| S20 | official | Security advisories · vitejs/vite | https://github.com/vitejs/vite/security/advisories |
| S21 | official | GHSA-p4f5-76q4-ffq7: RCE using `__vite-browser-external` | https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7 |
| S22 | official | vite CHANGELOG | https://raw.githubusercontent.com/vitejs/vite/main/packages/vite/CHANGELOG.md |
| S23 | official | npm registry manifest: vite 8.4.5 | https://registry.npmjs.org/vite/8.4.5 |
| S24 | maintainer | create-vite source (src/index.ts) | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/src/index.ts |
| S25 | maintainer | create-vite README | https://github.com/vitejs/vite/tree/main/packages/create-vite |
| S26 | maintainer | create-vite template-react-ts package.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/package.json |
| S27 | maintainer | create-vite template-react-ts tsconfig.app.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/tsconfig.app.json |
| S28 | maintainer | create-vite template-react-ts _gitignore | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/_gitignore |
| S29 | maintainer | create-vite template-react-ts _oxlintrc.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/_oxlintrc.json |
| S30 | maintainer | create-vite template-vanilla-ts index.html | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-vanilla-ts/index.html |
| S31 | official | Plugins | https://vite.dev/plugins/ |
| S32 | official | Plugin API | https://vite.dev/guide/api-plugin |
| S33 | maintainer | @vitejs/plugin-react README | https://raw.githubusercontent.com/vitejs/vite-plugin-react/main/packages/plugin-react/README.md |
| S34 | maintainer | @vitejs/plugin-react CHANGELOG | https://raw.githubusercontent.com/vitejs/vite-plugin-react/main/packages/plugin-react/CHANGELOG.md |
| S35 | maintainer | Rolldown: codeSplitting | https://rolldown.rs/reference/OutputOptions.codeSplitting |
| S36 | maintainer | Vitest: Getting Started | https://vitest.dev/guide/ |
| S37 | maintainer | npm Docs: npm-init | https://docs.npmjs.com/cli/v11/commands/npm-init |
| S38 | maintainer | Playwright: Web server | https://playwright.dev/docs/test-webserver |
| S39 | maintainer | create-vite template-vanilla-ts package.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-vanilla-ts/package.json |
