---
id: tanstack-start
name: TanStack Start
packages: ["@tanstack/react-start", "@tanstack/react-router"]
major: 1
researchedAt: 2026-12-20
status: draft
---

# Stack pack: TanStack Start 1

## Summary

TanStack Start is a full-stack React framework built on TanStack Router. It provides full-document SSR, streaming, server functions, middleware and server routes, and builds with Vite or Rsbuild [S1]. Start is stable; `@tanstack/react-start` 1.169 was the first stable release [S1][S2]. This pack covers 1.170.x (1.170.1 shipped on 2026-12-05 with `@tanstack/react-router` 1.171.0) [S31][S32]. React Server Components are experimental [S1].

## Project structure

- `vite.config.ts` imports `tanstackStart` from `@tanstack/react-start/plugin/vite`, and `viteReact()` must come after `tanstackStart()` [S9][S43]. Rsbuild uses `@tanstack/react-start/plugin/rsbuild` [S9].
- `src/routes/__root.tsx` holds the document shell: `<HeadContent />` in `<head>`, `<Scripts />` at the end of `<body>` [S11].
- `src/router.tsx` exports `getRouter()`, which returns a new `createRouter({ routeTree, scrollRestoration: true })` on each call [S11].
- `src/routeTree.gen.ts` is generated when the dev server runs [S11]; the CLI's `generate-routes` script runs `vite build` for it [S37]. Commit it: it is "part of your application's runtime, not a build artifact" [S26].
- Register the router type once by augmenting `Register` in `@tanstack/react-router`, instead of importing the router instance into each file [S27].
- `src/start.ts` is optional and not in the default template. It calls `createStart(() => ({ requestMiddleware, functionMiddleware, defaultSsr }))` [S7][S12][S39].
- Server code uses `createServerFn`. File roles [S3]:
  - `*.functions.ts`: `createServerFn` wrappers, safe to import anywhere.
  - `*.server.ts`: server-only helpers, imported only inside handlers.
  - No suffix: client-safe types, schemas and constants.
- Server routes (HTTP endpoints) live in `src/routes` next to page routes and declare `server: { handlers: { GET, POST } }` [S13].

## Naming

File-based routing in `src/routes` [S17]:
- `__root.tsx` is the root route; `index` matches the parent path exactly.
- `$param` is a path parameter, and a lone `$` is a splat read as `_splat` [S13].
- `.` nests flat files (`posts.$postId.tsx`). `route.tsx` is a directory's own route.
- A `_` prefix makes a pathless layout (`_authed.tsx`). A `_` suffix un-nests a route from its parent.
- A `-` prefix excludes files and folders from the route tree, for colocated components and helpers.
- `(group)` folders are left out of the URL, and `[.]` escapes a character (`script[.]js.tsx`).

Each path may have only one route file: `users.ts`, `users.index.ts` and `users/index.ts` conflict [S13]. `.server.*` and `.client.*` file names opt into import protection [S5][S6]. Non-critical route code can go in `*.lazy.tsx` with `createLazyFileRoute` [S18].

## Testing

- **Unit and component tests:** Vitest, Testing Library (`@testing-library/react`, `jest-dom`, `user-event`) and jsdom [S23]. Component tests sit next to the component (`Header.test.tsx`), and shared setup lives in `src/test/setup.ts` [S23].
- **Route tests:** render through `RouterProvider` with `createRouter({ routeTree, history: createMemoryHistory({ initialEntries }) })`. The file-based guide imports the generated `routeTree`, adds `tanstackRouter()` from `@tanstack/router-plugin/vite` to `vitest.config.ts`, and keeps route tests in `src/test/routes/`, outside `src/routes` [S24]. Rendering a route component without a router is wrong [S23].
- **End-to-end tests:** Playwright with `playwright.config.ts` and `testDir: './e2e'` [S23]. Use E2E for SSR, hydration, server functions and middleware.
- **Logic:** keep business rules in plain functions (no-suffix or `*.server.ts` modules) and unit-test them without `createServerFn` [S3].

## Linting and formatting

- Use `@tanstack/eslint-plugin-router`. Spread `pluginRouter.configs['flat/recommended']`, or `flat/react-recommended`, which adds React-only rules such as `no-unselected-router-state`. The plugin key is `@tanstack/router` [S21][S32].
- `@tanstack/router/create-route-property-order` is recommended and fixable. It enforces the order type inference depends on: `params`/`validateSearch`, then `loaderDeps`/`ssr`, `context`, `beforeLoad`, `loader`, then `head` and the rest [S22].
- With `@typescript-eslint/only-throw-error`, allow `Redirect` and `NotFoundError` from `@tanstack/router-core` so `throw redirect()` passes [S21].
- Exclude `routeTree.gen.ts` from Prettier, ESLint and Biome, and mark it read-only in VS Code with `files.readonlyInclude`, `files.watcherExclude` and `search.exclude` [S25]. The official example's `.prettierignore` lists it [S30]. The CLI writes these VS Code settings [S40].
- TypeScript: `jsx: react-jsx`, `moduleResolution: Bundler`, `module: ESNext`, `skipLibCheck` and `strictNullChecks`. Keep `verbatimModuleSyntax` disabled, because it "can result in server bundles leaking into client bundles" [S9]. The CLI template sets it to `false` for Start, with `strict: true` [S38].

## Security

- **Code is isomorphic by default.** Route loaders run on both server and client [S5]. Put secret-using code in `createServerFn` or `createServerOnlyFn`, which throws on the client [S5].
- **Import protection** is on by default: it mocks in dev and fails the build. It keeps `**/*.server.*` and `@tanstack/react-start/server` out of the client and `**/*.client.*` out of the server. `import '@tanstack/react-start/server-only'` marks a whole file. It can be disabled with `importProtection: { enabled: false }`; don't [S6].
- **Environment variables:** only `VITE_` (Rsbuild: `PUBLIC_`) variables reach the client [S4]. Read `process.env` per request inside handlers, not at module scope, which can leak or be undefined on edge runtimes. Keep `.env.local` in `.gitignore`, validate with Zod, and type variables in `src/env.d.ts` [S4].
- **Authorization:** server functions are endpoints "reachable independently" of the UI. Apply `authMiddleware` or an in-handler check to each one that touches private data. `beforeLoad` "is not the data boundary" [S3][S8].
- **CSRF:** without `src/start.ts`, Start adds `createCsrfMiddleware()` for server functions automatically. With it, add the middleware to `requestMiddleware` yourself. Requests without `Sec-Fetch-Site`, `Origin` or `Referer` are rejected [S3]. The CLI's `start.ts` (written only for Clerk, WorkOS or Sentry on Cloudflare) includes it [S39].
- **Public APIs:** server functions are same-origin RPC endpoints. Use server routes for public or cross-origin endpoints [S3][S13].
- **Validation:** validate input with `.validator()` [S3]. `sendContext` is not validated, so check it on the server ("Shape validation is not authorization") [S7]. Keep the default `strict` serialization [S3].
- **Sessions:** Start has no session API. Use iron-session or Clerk, WorkOS, Better Auth or Auth.js. Cookies use `httpOnly: true`, `sameSite: 'lax'` and `secure` in production, with a `SESSION_SECRET` of at least 32 characters. Hash passwords with bcrypt, scrypt or argon2, and rate-limit with Redis in production [S8].
- **Caching:** identity-dependent responses use `private` with `Vary: Cookie, Authorization`, or `no-store`. Never `public` [S3].
- **Cookies:** `setResponseHeader('set-cookie', …)` replaces all cookies; use `setCookie` or `appendResponseHeader` [S2].

## Performance pitfalls

- **Code splitting:** loaders, `beforeLoad` and search validation stay in the critical bundle, and `__root.tsx` cannot be split. Components can be split automatically or with `.lazy.tsx` [S18].
- **Dynamic imports:** don't dynamic-import server functions, which "can cause bundler issues" [S3].
- **`loaderDeps`:** list only the search params the loader uses. `({ search }) => search` reloads on every change [S19].
- **Waterfalls:** `beforeLoad` runs serially and loaders in parallel, so fetch in `loader` [S19].
- **Cache defaults:** `staleTime` 0, `gcTime` 5 minutes, `defaultPreloadStaleTime` 30 seconds. With TanStack Query, set `defaultPreloadStaleTime: 0` [S19].
- **Hydration mismatches:** values such as `new Date().toLocaleString()` differ between server and client. Set them in `useEffect`, or use `<ClientOnly>` or `useHydrated()` [S5].
- **Selective SSR:** `ssr: false` or `'data-only'` per route for browser-only code. Children can only be more restrictive [S12].
- **Static output:** `tanstackStart({ prerender: { enabled: true } })` prerenders pages, and `crawlLinks` defaults to `true` [S15]. SPA mode (`spa: { enabled: true }`) is slower to full content and less SEO-friendly [S16].

## CI/CD and release

- **Scripts:** `vite dev`, `vite build`, `vite preview` [S37]. The official example adds `tsc --noEmit` to `build` and `start: node .output/server/index.mjs` (Nitro) [S28].
- **Hosting:** Cloudflare Workers (`@cloudflare/vite-plugin`, `wrangler.jsonc` with `"main": "@tanstack/react-start/server-entry"`), Netlify (`@netlify/vite-plugin-tanstack-start`, publish `dist/client`), Railway, Vercel and Node/Docker through Nitro (`nitro()` from `nitro/vite`, "still under active development"). Bun needs React 19 [S14][S29].
- **NODE_ENV:** `server.build.staticNodeEnv` defaults to `true`. If disabled, set `NODE_ENV=production` at runtime [S4].
- **Runtime:** `@tanstack/react-start` 1.170.1 declares `engines.node` `>=22.12.0` and peer `vite >=8.0.0` [S31].

## Conventions

- **Clean Architecture:** dependencies point inward.
  - Domain rules and use cases are plain TypeScript with no framework imports (`src/domain/`, or server-only use cases in `*.server.ts`).
  - Adapters are `createServerFn` wrappers in `*.functions.ts` and server-route handlers. They validate, authorize, call a use case and return serializable data [S3][S13].
  - Route loaders and components are the outer UI layer and call only server functions.
  - Import protection enforces the boundary mechanically [S6].
- **Atomic Design:** Start prescribes no component structure. Atoms, molecules and organisms go in `src/components/`. Route files act as pages, and route-only components go in `-components/` folders, which the `-` prefix excludes from the route tree [S17].
- **Humble Object:** route components, loaders and handlers stay thin. They parse with `validateSearch` or `.validator()`, delegate to pure functions, and render. Unit-test the functions with Vitest and cover the boundaries with Playwright [S3][S23].

## Version notes

- **RC to 1.x stable** [S2]:
  - Vite 8 is required.
  - `.inputValidator()` was replaced by `.validator()`.
  - `useSession` was removed, and old session cookies are unreadable by the replacement library.
  - `@tanstack/nitro-v2-vite-plugin` was replaced by `nitro()` from `nitro/vite`.
  - `createStartHandler` rethrows errors; a custom entry uses `createServerEntry` and `handleStartError`.
  - Uncaught errors return a generic JSON 4xx/5xx body; return a `Response` for a specific payload.
  - Response helpers override returned responses.
  - `getRequestHeader` returns `''` for a present but empty header.
  - `sendContext` is `undefined` when nothing is sent.
- **Latest release (2026-12-05)** removed the `preloadIntentProximity` and `defaultPreloadIntentProximity` options and added the React ESLint configs [S32].
- **Search params:** with Zod v4, pass the schema straight to `validateSearch`. Zod v3 needs `zodValidator` and `fallback()` from `@tanstack/zod-adapter` [S20].
- **Docs versioning:** the docs pages carry no version label. `/latest/` describes the stable 1.x line [S1][S2].

## Scaffold

### Generator

Run the official TanStack CLI non-interactively into a new, empty directory, then move the files into the project [S10][S33][S34][S35]:

`TANSTACK_CLI_TELEMETRY_DISABLED=1 npx @tanstack/cli@latest create my-app --framework React --blank --package-manager npm --no-git --no-install -y`

- `--blank` gives a one-route Start project with no starter UI, examples, Tailwind, devtools, test stack or TanStack Intent setup [S34][S43]. `-y` skips prompts, `--no-install` skips installing dependencies, and `--no-git` skips `git init` [S33]. The environment variable turns off the CLI's default telemetry [S35].
- Don't pass `--intent`. It runs `intent install`, which writes a managed block into `AGENTS.md`, or into an existing `CLAUDE.md` or `.cursorrules` [S33][S42]. With `--no-install`, the CLI skips Intent setup anyway [S41].
- Don't use `-f`/`--force` on a directory that holds other files: it overwrites the directory [S33].
- The template lists `@tanstack/react-start` and `@tanstack/react-router` as `latest` [S36]. Set them to the resolved exact versions, then install and run `vite build` once to generate `src/routeTree.gen.ts`.
- The CLI also writes `.cta.json` (its own config) and `.vscode/settings.json` [S34][S40]. The blank template writes no `src/start.ts`, so CSRF protection stays automatic [S3][S39].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | config | `"type": "module"` | S9, S36 |
| `vite.config.ts` | config | `tanstackStart(` | S9, S43 |
| `tsconfig.json` | config | `"verbatimModuleSyntax": false` | S9, S38 |
| `src/router.tsx` | other | `getRouter` | S11 |
| `src/routes/__root.tsx` | other | `<Scripts />` | S11 |
| `src/routes/index.tsx` | other | — | S34 |
| `src/routeTree.gen.ts` | other | — | S25, S26 |
| `.prettierignore` or `biome.json` or `biome.jsonc` | config | `routeTree.gen.ts` | S25, S30 |
| `eslint.config.js` or `eslint.config.mjs` or `eslint.config.ts` | config | `@tanstack/eslint-plugin-router` | S21 |
| `.vscode/settings.json` | other | `files.readonlyInclude` | S25, S40 |

### Tasks

| Task | Command | Sources |
|---|---|---|
| dev | `vite dev --port 3000` | S37 |
| build | `vite build` | S37, S28 |
| preview | `vite preview` | S37, S28 |
| typecheck | `tsc --noEmit` | S28 |

### Machine

None beyond Node.js and npm: the CLI runs through `npx` [S10][S34].

### On edit

None. Start is not a formatter or linter. Its ESLint plugin runs through the linter's own On edit command [S21].

### CI

Use Node `>=22.12.0` [S31]. `src/routeTree.gen.ts` is committed, so `tsc --noEmit` works on a fresh checkout [S26]. Run the build in CI. Nitro builds write `.output/`, and Netlify publishes `dist/client` [S14]. No services or browsers are needed beyond the E2E tool's own.

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| TANSTACKSTART-01 | Put database access and secret-using helpers in `*.server.ts`, import them only inside `createServerFn` handlers, and keep the wrappers in `*.functions.ts`. Never set `importProtection: { enabled: false }`. | config: tanstackStart importProtection (default build behavior 'error') | S3, S6 |
| TANSTACKSTART-02 | Never read secrets, `process.env` or private APIs directly in a route `loader` or `beforeLoad` (they are isomorphic). Call a server function instead. | review | S5 |
| TANSTACKSTART-03 | Never put secrets in `VITE_`/`PUBLIC_` variables. Server code reads `process.env` per request inside handlers or middleware, not at module scope, and `.env.local` is git-ignored. | review | S4 |
| TANSTACKSTART-04 | Every server function and server route that reads or writes private data checks authentication and authorization in its handler or function middleware. `beforeLoad` guards are UX only. | review | S3, S8 |
| TANSTACKSTART-05 | Validate every server-function input with `.validator()` and a schema. The removed `.inputValidator()` is not used. | types: tsc --noEmit | S2, S3 |
| TANSTACKSTART-06 | If `src/start.ts` exists, its `requestMiddleware` includes `createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn' })`, and `allowRequestsWithoutOriginCheck` stays off. | review | S3, S39 |
| TANSTACKSTART-07 | Public or cross-origin HTTP APIs and webhooks are server routes (`server.handlers` returning `Response`), not server functions. | review | S3, S13 |
| TANSTACKSTART-08 | Validate search params with `validateSearch` and a schema, and list in `loaderDeps` only the params the loader uses, never the whole `search` object. | review | S19, S20 |
| TANSTACKSTART-09 | Lint with `@tanstack/eslint-plugin-router` `flat/react-recommended` (or `flat/recommended`), so route options keep the inference-safe property order. | lint: @tanstack/eslint-plugin-router @tanstack/router/create-route-property-order | S21, S22 |
| TANSTACKSTART-10 | Commit `src/routeTree.gen.ts`, never edit it by hand, and exclude it from formatters, linters and editor writes. | config: .prettierignore routeTree.gen.ts and VS Code files.readonlyInclude | S25, S26, S30 |
| TANSTACKSTART-11 | In `vite.config.ts`, `tanstackStart()` from `@tanstack/react-start/plugin/vite` comes before `viteReact()`. | config: vite.config.ts plugins order | S9, S29 |
| TANSTACKSTART-12 | `tsconfig.json` keeps `verbatimModuleSyntax` false, `strict` (or at least `strictNullChecks`) true, and `moduleResolution` Bundler. | config: tsconfig "verbatimModuleSyntax": false | S9, S38 |
| TANSTACKSTART-13 | Don't render values that differ between server and client (time, locale, `window`). Set them in `useEffect`, or use `<ClientOnly>` or `useHydrated()`. | review | S5 |
| TANSTACKSTART-14 | Routes that need browser-only APIs set `ssr: false` or `ssr: 'data-only'` instead of ad-hoc `typeof window` checks. | review | S12 |
| TANSTACKSTART-15 | Identity-dependent responses send `Cache-Control: private` with `Vary: Cookie, Authorization`, or `no-store`. Never `public`. | review | S3, S8 |
| TANSTACKSTART-16 | Sessions use a session library or auth provider. Cookies are `httpOnly`, `sameSite: 'lax'` and `secure` in production, with a secret of at least 32 characters, and are added with `setCookie` or `appendResponseHeader`, never `setResponseHeader('set-cookie')`. | review | S2, S8 |
| TANSTACKSTART-17 | Import server functions statically, never with dynamic `import()`, and keep the default `strict` serialization. | review | S3 |
| TANSTACKSTART-18 | Route tests render through `RouterProvider` with `createMemoryHistory` and live outside `src/routes` (e.g. `src/test/routes/`). Component tests sit next to the component, and E2E tests are in `e2e/`. | test: vitest run | S23, S24 |
| TANSTACKSTART-19 | Run on Node `>=22.12.0` and Vite 8 or later. | config: package.json engines.node ">=22.12.0" | S2, S31 |
| TANSTACKSTART-20 | Scaffold with `--blank` and without `--intent`, and pin `@tanstack/react-start` and `@tanstack/react-router` to exact versions instead of the template's `latest`. | review | S33, S34, S36 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Start Overview | https://tanstack.com/start/latest/docs/framework/react/overview |
| S2 | official | Migrate from the Release Candidate | https://tanstack.com/start/latest/docs/framework/react/migrate-from-release-candidate |
| S3 | official | Server Functions | https://tanstack.com/start/latest/docs/framework/react/guide/server-functions |
| S4 | official | Environment Variables | https://tanstack.com/start/latest/docs/framework/react/guide/environment-variables |
| S5 | official | Execution Model | https://tanstack.com/start/latest/docs/framework/react/guide/execution-model |
| S6 | official | Import Protection | https://tanstack.com/start/latest/docs/framework/react/guide/import-protection |
| S7 | official | Middleware | https://tanstack.com/start/latest/docs/framework/react/guide/middleware |
| S8 | official | Authentication | https://tanstack.com/start/latest/docs/framework/react/guide/authentication |
| S9 | official | Build a Project from Scratch | https://tanstack.com/start/latest/docs/framework/react/build-from-scratch |
| S10 | official | Start Quick Start | https://tanstack.com/start/latest/docs/framework/react/quick-start |
| S11 | official | Routing (Start) | https://tanstack.com/start/latest/docs/framework/react/guide/routing |
| S12 | official | Selective SSR | https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr |
| S13 | official | Server Routes | https://tanstack.com/start/latest/docs/framework/react/guide/server-routes |
| S14 | official | Hosting | https://tanstack.com/start/latest/docs/framework/react/guide/hosting |
| S15 | official | Static Prerendering | https://tanstack.com/start/latest/docs/framework/react/guide/static-prerendering |
| S16 | official | SPA Mode | https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode |
| S17 | official | File Naming Conventions | https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions |
| S18 | official | Code Splitting | https://tanstack.com/router/latest/docs/framework/react/guide/code-splitting |
| S19 | official | Data Loading | https://tanstack.com/router/latest/docs/framework/react/guide/data-loading |
| S20 | official | Search Params | https://tanstack.com/router/latest/docs/framework/react/guide/search-params |
| S21 | official | ESLint Plugin Router | https://tanstack.com/router/latest/docs/eslint/eslint-plugin-router |
| S22 | official | ESLint rule create-route-property-order | https://tanstack.com/router/latest/docs/eslint/create-route-property-order |
| S23 | official | How to Set Up Testing | https://tanstack.com/router/latest/docs/framework/react/how-to/setup-testing |
| S24 | official | How to Test File-Based Routing | https://tanstack.com/router/latest/docs/framework/react/how-to/test-file-based-routing |
| S25 | official | Installation with Vite | https://tanstack.com/router/latest/docs/framework/react/installation/with-vite |
| S26 | official | Router FAQ | https://tanstack.com/router/v1/docs/framework/react/faq |
| S27 | official | Decisions on Developer Experience | https://tanstack.com/router/latest/docs/framework/react/decisions-on-dx |
| S28 | maintainer | start-basic example package.json | https://raw.githubusercontent.com/TanStack/router/main/examples/react/start-basic/package.json |
| S29 | maintainer | start-basic example vite.config.ts | https://raw.githubusercontent.com/TanStack/router/main/examples/react/start-basic/vite.config.ts |
| S30 | maintainer | start-basic example .prettierignore | https://raw.githubusercontent.com/TanStack/router/main/examples/react/start-basic/.prettierignore |
| S31 | official | @tanstack/react-start package.json | https://raw.githubusercontent.com/TanStack/router/main/packages/react-start/package.json |
| S32 | official | TanStack/router releases | https://github.com/TanStack/router/releases |
| S33 | official | TanStack CLI reference | https://tanstack.com/cli/latest/docs/cli-reference |
| S34 | official | TanStack CLI quick start | https://tanstack.com/cli/latest/docs/quick-start |
| S35 | maintainer | TanStack CLI README | https://cdn.jsdelivr.net/gh/TanStack/cli@main/README.md |
| S36 | maintainer | CLI React base template package.json | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/frameworks/react/project/base/package.json |
| S37 | maintainer | CLI React template scripts (packages.json) | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/frameworks/react/project/packages.json |
| S38 | maintainer | CLI React template tsconfig.json.ejs | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/frameworks/react/project/base/tsconfig.json.ejs |
| S39 | maintainer | CLI React template src/start.ts.ejs | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/frameworks/react/project/base/src/start.ts.ejs |
| S40 | maintainer | CLI React template .vscode/settings.json.ejs | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/frameworks/react/project/base/_dot_vscode/settings.json.ejs |
| S41 | maintainer | CLI Intent integration (intent.ts) | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/integrations/intent.ts |
| S42 | official | TanStack Intent: intent install | https://tanstack.com/intent/latest/docs/cli/intent-install |
| S43 | maintainer | CLI React template vite.config.ts.ejs | https://raw.githubusercontent.com/TanStack/cli/main/packages/create/src/frameworks/react/project/base/vite.config.ts.ejs |
