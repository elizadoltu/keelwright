---
id: astro
name: Astro
packages: [astro, "@astrojs/*"]
major: 7
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Astro 7

## Summary

Astro is a web framework for content-driven sites. It prerenders pages to HTML by default and ships client JavaScript only for components marked as interactive "islands" [S15][S21]. This pack covers Astro 7, researched against 7.5.2. Astro 7.0 was released on 2026-06-22 with Vite 8 (Rolldown), a Rust `.astro` compiler and the Sätteri Markdown processor [S3]. Astro 7.5 followed on 2026-12-10 with portable build output and a Rust image service [S2].

## Project structure

- `src/pages/` is the only reserved directory, and it is required. Each `.astro`, `.md` or `.mdx` file in it becomes a route [S4][S5]. Files and folders that start with `_` are not built as routes [S5].
- `src/components/`, `src/layouts/` and `src/styles/` are conventions, not requirements [S4].
- `public/` is copied to the build untouched (for example `robots.txt` and `favicon.svg`). Keep images that Astro should optimize in `src/` [S4][S14].
- Use `astro.config.mjs`, or `astro.config.ts` if you want TypeScript in the config [S4].
- `src/content.config.ts` defines build-time content collections, and `src/live.config.ts` defines live collections [S17].
- `src/actions/index.ts` exports the `server` object that holds the actions [S16].
- Middleware is a named `onRequest` export in `src/middleware.ts` (or `src/middleware/index.ts`), wrapped in `defineMiddleware`. `App.Locals` is typed in `src/env.d.ts` [S19].
- `src/fetch.ts` is reserved in v7 for advanced routing, which replaces the request pipeline. Set `fetchFile` to choose another file name, or to `null` to turn advanced routing off [S1][S11].
- `.astro/` holds generated files, including `.astro/types.d.ts`, which `astro sync` writes [S12]. It is git-ignored [S24][S20], so a fresh checkout does not have it.

## Naming

- Route files are named after their URL segment. Parameters go in brackets (`[dog].astro`), and a rest parameter uses `[...path].astro` [S5].
- Components use PascalCase file names (`Header.astro`, `Button.jsx`, `PostLayout.astro`) [S4].
- A collection takes its name from its key in the exported `collections` object [S17]. Each action becomes a public endpoint named after its key in `server` [S16].
- Only variables prefixed `PUBLIC_` reach client code through `import.meta.env` [S7].

## Testing

- **Unit tests:** use Vitest. Build `vitest.config.ts` with `getViteConfig()` from `astro/config`; a second argument overrides Astro settings such as `site` [S6].
- **Component tests:** use the Container API. Call `experimental_AstroContainer.create()` from `astro/container`, then `container.renderToString(Component, { slots })`, and assert on the HTML [S6]. In v7, framework renderers come from the `container-renderer` entrypoint (for example `@astrojs/react/container-renderer`) [S1].
- **End-to-end tests:** use Playwright (`npm init playwright@latest`) against the production build. The docs set `webServer.command: 'npm run preview'`, `url: 'http://localhost:4321/'` and `reuseExistingServer: !process.env.CI` [S6]. Cypress and Nightwatch are documented alternatives [S6].
- **Agents:** when `astro dev` (and, since 7.2, `astro preview`) detects an AI agent on macOS or Linux, it starts in the background. Manage that server with `astro dev status`, `astro dev logs` and `astro dev stop`. Set `ASTRO_DEV_BACKGROUND=0` to opt out [S29][S3].

## Linting and formatting

- **Formatting:** use Prettier with `prettier-plugin-astro`, installed with `npm install --save-dev --save-exact prettier prettier-plugin-astro`. `.prettierrc` lists the plugin in `plugins` and adds an override that sets `"parser": "astro"` for `*.astro` files. `prettier-plugin-tailwindcss` must be the last plugin [S8].
- **Linting:** use `eslint-plugin-astro`, which the Astro docs call community-maintained [S8]. It is ESM-only, needs ESLint 10 or later [S10], and describes itself as experimental [S30]. Spread `eslintPluginAstro.configs.recommended` into a flat `eslint.config.mjs`. Add `typescript-eslint` for TypeScript inside components. Type-aware linting sets `parserOptions.project` for `*.astro` files [S10]. For accessibility, add `jsx-a11y-recommended` or `jsx-a11y-strict`, which need `eslint-plugin-jsx-a11y` [S10].
- **Rules to add beyond `recommended`:** `astro/no-set-html-directive` and `astro/no-unsafe-inline-scripts` for security, and `astro/jsx-a11y/alt-text` for accessibility. `astro/valid-compile` and `astro/no-omitted-end-tags` are deprecated [S9].
- **Alternatives:** Biome only lints and formats the frontmatter of `.astro` files, experimentally. dprint formats them with the `markup_fmt` plugin [S8].
- **Type checking:** `astro dev` and `astro build` do not type-check [S13]. `astro check` does, including inside `.astro` files, and exits with code 1 on errors [S12]. It requires `@astrojs/check` and `typescript` [S27].

## Security

- **XSS:** with `set:html`, "the value is not automatically escaped by Astro" [S22]. Pass it only trusted or sanitized strings.
- **Secrets:** declare every variable in `env.schema` with `envField.*`. Secrets use `context: "server", access: "secret"` and are imported from `astro:env/server`. Client secrets are not possible [S7]. `env.validateSecrets` defaults to `false`; set it to `true` to validate secrets at startup [S11]. `astro.config.mjs` cannot read `.env` through `import.meta.env`; use `process.env` or Vite's `loadEnv` [S7].
- **CSRF:** `security.checkOrigin` defaults to `true`. It returns 403 for cross-origin unsafe requests to on-demand pages [S11].
- **Proxies:** Astro ignores `X-Forwarded-Host` until `security.allowedDomains` (default `[]`) lists the allowed hosts [S11].
- **CSP:** `security.csp` (default `false`) hashes the scripts and styles Astro emits (`algorithm` defaults to `'SHA-256'`). Add more with `directives`, `scriptDirective` and `styleDirective` [S11]. `astro/no-unsafe-inline-scripts` flags inline scripts that would break CSP [S9].
- **Actions are public endpoints.** Validate `input` with `z` from `astro/zod` and authorize inside each handler. Throw `ActionError` with a code such as `"UNAUTHORIZED"`. You can also gate actions in middleware with `getActionContext()` [S16].
- **Images:** only remote hosts allowed by `image.domains` or `image.remotePatterns` are processed. `image.dangerouslyProcessSVG` defaults to `false` because processing untrusted SVG risks denial of service [S11][S14].

## Performance pitfalls

- **Hydrating too much:** components ship no client JavaScript until they get a `client:*` directive [S15]. `client:load` hydrates immediately. `client:idle`, `client:visible` and `client:media` delay hydration. `client:only` must name its framework [S22].
- **Personalized fragments that block caching:** move them into server islands (`server:defer`), which need an adapter [S15][S21]. `cache` and `routeRules` are stable in v7 [S1].
- **Unoptimized images:** plain `<img>` tags and files in `public/` bypass optimization. Use `Image` and `Picture` from `astro:assets` with images in `src/`. A responsive `layout` generates `srcset` [S14].
- **Unbundled scripts:** any attribute other than `src` on `<script>` implies `is:inline`, including `define:vars`. Such scripts are not bundled or deduplicated [S22].
- **Rendering everything on demand:** keep the default `output: 'static'` and opt single routes out with `export const prerender = false` [S21][S11].
- **Prefetch:** `prefetch.defaultStrategy` is `'hover'`, and `prefetchAll` defaults on only with `<ClientRouter />` [S11].

## CI/CD and release

- Run `astro check` in CI. It exits 1 on errors [S12]. The TypeScript guide suggests the build script `astro check && astro build` [S13]. `astro check` runs `astro sync` first unless you pass `--noSync` [S12].
- `astro build --timings` shows where build time goes [S12]. `astro preview` "is not designed to be run in production" [S12].
- On-demand routes need an adapter: `@astrojs/node`, `@astrojs/netlify`, `@astrojs/vercel` or `@astrojs/cloudflare`, added with `npx astro add` [S21].
- Since 7.5, build output is portable. You can build once in CI and deploy `dist/` elsewhere. With the Node adapter in standalone mode, put `node_modules/` next to `dist/` and run `node dist/server/entry.mjs` [S2].
- For GitHub Pages, use `withastro/action@v6` and `actions/deploy-pages@v5`, commit the lockfile, and set `site` (plus `base` for a project page) [S18].
- To turn telemetry off in CI, set `ASTRO_TELEMETRY_DISABLED` [S12].
- Upgrade with `npx @astrojs/upgrade` [S1].

## Conventions

- **Clean Architecture** applies partly. Pages, endpoints, actions, middleware and `src/fetch.ts` are the framework layer. Put domain logic and use cases in plain TypeScript under `src/` (for example `src/lib/`) with no imports of `astro:*` modules or `Astro`. Only that outer layer imports them. Astro prescribes no layers beyond `src/pages/` [S4]. `astro:env` and `astro:content` work only inside Astro, so treat them as adapter dependencies [S7][S17].
- **Atomic Design** fits `src/components/` [S4]. Atoms and molecules are `.astro` components with no client JavaScript. Organisms may be framework islands with a `client:*` directive. Templates map to `src/layouts/`, and pages to `src/pages/`. Hydrate at the organism level so most of the tree stays static [S15].
- **Humble Object:** keep frontmatter, action handlers and `onRequest` thin. They parse the request, call a plain function and render the result. Test the function with Vitest, and test the thin shell with the Container API or Playwright [S6].

## Version notes

**Astro 7.5** (7.5.2 is the latest patch) [S2]:

- Build output is portable.
- `@astrojs/image-napi` adds a Rust image service, enabled with `image.service: napiImageService()`. It can't process GIFs, accepts only keyword `position` values, and needs a runtime that supports native binaries [S14]. Sharp remains the default service [S11].
- `serverIslands.routePrefix` sets the server islands route prefix (default `/_server-islands/`) [S11].
- Experimental flags: `experimental.collectionStorageDrivers` and `experimental.collectionMetadata`.

**Astro 7.0** [S1][S3]:

- Vite 8 with Rolldown; Lightning CSS minifies. For vendor prefixes, set `vite.build.cssTarget`.
- The Rust compiler fails on unclosed tags and no longer fixes invalid nesting. Remove the `experimental.rustCompiler` and `advancedRouting` flags.
- `compressHTML` defaults to `'jsx'`, which strips whitespace between inline elements. Use `{" "}` where a space matters.
- Sätteri is the default Markdown processor. Remark and rehype plugins need `@astrojs/markdown-remark` with `markdown: { processor: unified() }`.
- `src/fetch.ts` is reserved for advanced routing.
- `logger`, `cache` and `routeRules` are stable and top-level. Queued rendering is now the default.
- Removed: `@astrojs/db` (use `node:sqlite` or Drizzle), and the `astro:transitions` `TRANSITION_*` constants, `isTransitionBeforePreparationEvent()`, `isTransitionBeforeSwapEvent()` and `createAnimationScope()`.
- Deprecated: importing `getContainerRenderer()` from an integration's package root.

**Compatibility limits:**

- `astro check` refuses TypeScript 7, and `@astrojs/check` 0.9.12 accepts `typescript` `^5.0.0 || ^6.0.0` [S27][S28].
- `eslint-plugin-astro` recommends a `~` version range because its minor releases can change configs [S30].
- Node.js `v22.23.4` or higher is required, and odd-numbered versions are not supported [S20].

## Scaffold

### Generator

`npm create astro@latest .keelwright/tmp-app -- --template minimal --no-install --no-git --no-ai --yes --skip-houston` [S23][S20].

- `--no-ai` stops create-astro from writing `AGENTS.md`, the only agent file it writes [S23][S25][S26].
- `--yes` accepts the defaults for every remaining prompt [S23].
- create-astro is versioned separately from `astro`. It downloads the template from the `latest` ref of `withastro/astro`; `--ref` selects another branch [S26][S23].
- The minimal template depends on `"astro": "^7.5.2"` and `"engines": { "node": ">=22.23.4" }` [S24]. After generating, set `astro` to the exact resolved version, then add `@astrojs/check` and `typescript` 6 [S27][S28].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `astro.config.mjs` or `astro.config.ts` | config | `defineConfig` | S20, S4 |
| `tsconfig.json` | config | `astro/tsconfigs/strict` | S24, S13 |
| `tsconfig.json` | config | `".astro/types.d.ts"` | S24, S13 |
| `.gitignore` | other | `.astro/` | S24, S20 |
| `src/pages/index.astro` | other | — | S4, S20 |
| `package.json` | config | `"check": "astro sync &&` | S12 |
| `package.json` | config | `@astrojs/check` | S27, S28 |
| `.prettierrc` or `.prettierrc.json` or `prettier.config.mjs` | config | `prettier-plugin-astro` | S8 |
| `eslint.config.mjs` or `eslint.config.js` | config | `eslintPluginAstro.configs.recommended` | S10, S8 |

### Tasks

Astro's part of `check` is the leading `astro sync`. `.astro/` is git-ignored, and only `astro dev`, `astro build` and `astro check` run sync themselves [S12][S24]. Without it, type-aware lint (`parserOptions.project` [S10]) and imports from `astro:content`, `astro:env` and `astro:actions` have no types on a fresh checkout. The rest of `check` comes from the lint and test packs.

| Task | Command | Sources |
|---|---|---|
| dev | `astro dev` | S20, S12 |
| build | `astro build` | S20, S12 |
| preview | `astro preview` | S20, S12 |
| typecheck | `astro check` | S12, S13 |
| check | `astro sync && npm run lint && npm run typecheck && npm run test` | S12 |

### Machine

None. Astro needs only Node.js `v22.23.4` or higher, on an even-numbered major [S20].

### On edit

| Files | Command | Reports |
|---|---|---|
| `\.astro$` | `npx prettier {file} --write` | no |
| `\.astro$` | `npx eslint --fix {file}` | yes |

### CI

- Use an even-numbered Node.js major, `v22.23.4` or later [S20].
- Run `check` first. Its `astro sync` creates `.astro/` before lint and the type check [S12].
- Then run `astro build`. Playwright runs against `npm run preview` of that build [S6].
- Set `ASTRO_TELEMETRY_DISABLED=1` [S12].
- Since 7.5, the `dist/` artifact can be deployed without rebuilding [S2].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| ASTRO-01 | `tsconfig.json` extends `astro/tsconfigs/strict` or `astro/tsconfigs/strictest`, includes `.astro/types.d.ts` and `**/*`, and excludes `dist` | config: tsconfig "extends": "astro/tsconfigs/strict" | S24, S13 |
| ASTRO-02 | Keep `.astro/` git-ignored and never edit it. The `check` task starts with `astro sync` so generated types exist before lint and the type check | config: package.json "check": "astro sync && …" | S12, S24 |
| ASTRO-03 | CI type-checks with `astro check`, with `@astrojs/check` and `typescript` 5 or 6 (not 7) as devDependencies | ci: astro check | S12, S27, S28 |
| ASTRO-04 | Lint `.astro` files with a flat ESLint config that spreads `eslintPluginAstro.configs.recommended` | lint: eslint-plugin-astro configs.recommended | S10, S8 |
| ASTRO-05 | Format `.astro` files with Prettier and `prettier-plugin-astro` (parser `astro`), with `prettier-plugin-tailwindcss` last | format: prettier-plugin-astro | S8 |
| ASTRO-06 | Never pass unsanitized or user-controlled strings to `set:html` | lint: eslint-plugin-astro astro/no-set-html-directive | S22, S9 |
| ASTRO-07 | Declare every environment variable in `env.schema` with `envField`. Read secrets only from `astro:env/server`. Client code reads only `context: "client", access: "public"` or `PUBLIC_*` values | config: astro.config env.validateSecrets: true | S7, S11 |
| ASTRO-08 | Keep `security.checkOrigin` on (the default), and list hosts in `security.allowedDomains` before relying on `X-Forwarded-Host` | config: astro.config security.checkOrigin: true | S11 |
| ASTRO-09 | Every action validates `input` with `z` from `astro/zod` and authorizes in its handler (or in middleware through `getActionContext()`), throwing `ActionError` on failure | review | S16 |
| ASTRO-10 | Keep the default `output: 'static'`; opt individual routes into on-demand rendering with `export const prerender = false` | review | S21, S11 |
| ASTRO-11 | Add a `client:*` directive only to components that need interactivity. Prefer `client:idle`, `client:visible` or `client:media` to `client:load`, and give `client:only` its framework | lint: eslint-plugin-astro astro/missing-client-only-directive-value | S15, S22, S9 |
| ASTRO-12 | Keep images Astro should optimize in `src/` and render them with `Image` or `Picture` from `astro:assets`, always with `alt` (empty if decorative) | lint: eslint-plugin-astro astro/jsx-a11y/alt-text | S14, S9 |
| ASTRO-13 | Allow remote image hosts only through `image.domains` or `image.remotePatterns`, and leave `image.dangerouslyProcessSVG` off | config: astro.config image.remotePatterns | S11, S14 |
| ASTRO-14 | Define content in `src/content.config.ts` with `defineCollection`, a `glob()` or `file()` loader and a schema built with `z` from `astro/zod`. Query it with `getCollection`, `getEntry` and `render` | review | S17 |
| ASTRO-15 | Don't create `src/fetch.ts` unless it is meant to replace the request pipeline; otherwise set `fetchFile` | review | S1, S11 |
| ASTRO-16 | Templates are valid HTML with every non-void tag closed, because the v7 compiler fails the build | ci: astro build | S1 |
| ASTRO-17 | Don't use APIs removed in v7 (`@astrojs/db`, the `astro:transitions` internals). Import `getContainerRenderer()` from `container-renderer` entrypoints | review | S1 |
| ASTRO-18 | Projects that use remark or rehype plugins install `@astrojs/markdown-remark` and set `markdown.processor: unified()` | config: astro.config markdown.processor | S1, S11 |
| ASTRO-19 | Test logic with Vitest configured through `getViteConfig()`, components with the Container API, and E2E with Playwright against `npm run preview` | test: vitest getViteConfig + playwright webServer | S6 |
| ASTRO-20 | Build and run on an even-numbered Node.js version of at least 22.23.4, declared in `engines.node` | config: package.json engines.node ">=22.23.4" | S20, S24 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Upgrade to Astro v7 | https://docs.astro.build/en/guides/upgrade-to/v7/ |
| S2 | official | Astro 7.5 release post | https://astro.build/blog/astro-750/ |
| S3 | official | Astro 7.0 release post | https://astro.build/blog/astro-7/ |
| S4 | official | Project structure | https://docs.astro.build/en/basics/project-structure/ |
| S5 | official | Routing | https://docs.astro.build/en/guides/routing/ |
| S6 | official | Testing | https://docs.astro.build/en/guides/testing/ |
| S7 | official | Using environment variables | https://docs.astro.build/en/guides/environment-variables/ |
| S8 | official | Editor setup | https://docs.astro.build/en/editor-setup/ |
| S9 | community | eslint-plugin-astro: Available rules | https://ota-meshi.github.io/eslint-plugin-astro/rules/ |
| S10 | community | eslint-plugin-astro: User guide | https://ota-meshi.github.io/eslint-plugin-astro/user-guide/ |
| S11 | official | Configuration reference | https://docs.astro.build/en/reference/configuration-reference/ |
| S12 | official | CLI commands | https://docs.astro.build/en/reference/cli-reference/ |
| S13 | official | TypeScript | https://docs.astro.build/en/guides/typescript/ |
| S14 | official | Images | https://docs.astro.build/en/guides/images/ |
| S15 | official | Islands architecture | https://docs.astro.build/en/concepts/islands/ |
| S16 | official | Actions | https://docs.astro.build/en/guides/actions/ |
| S17 | official | Content collections | https://docs.astro.build/en/guides/content-collections/ |
| S18 | official | Deploy to GitHub Pages | https://docs.astro.build/en/guides/deploy/github/ |
| S19 | official | Middleware | https://docs.astro.build/en/guides/middleware/ |
| S20 | official | Install Astro | https://docs.astro.build/en/install-and-setup/ |
| S21 | official | On-demand rendering | https://docs.astro.build/en/guides/on-demand-rendering/ |
| S22 | official | Template directives reference | https://docs.astro.build/en/reference/directives-reference/ |
| S23 | maintainer | create-astro README | https://github.com/withastro/astro/blob/main/packages/create-astro/README.md |
| S24 | maintainer | Official minimal template (withastro/astro examples/minimal) | https://github.com/withastro/astro/tree/main/examples/minimal |
| S25 | maintainer | create-astro source: template.ts | https://github.com/withastro/astro/blob/main/packages/create-astro/src/actions/template.ts |
| S26 | maintainer | create-astro source: context.ts | https://github.com/withastro/astro/blob/main/packages/create-astro/src/actions/context.ts |
| S27 | maintainer | astro check implementation | https://github.com/withastro/astro/blob/main/packages/astro/src/cli/check/index.ts |
| S28 | maintainer | @astrojs/check package | https://github.com/withastro/astro/tree/main/packages/language-tools/astro-check |
| S29 | official | Building Astro sites with AI tools | https://docs.astro.build/en/guides/build-with-ai/ |
| S30 | community | eslint-plugin-astro README | https://github.com/ota-meshi/eslint-plugin-astro |
