---
id: vitest
name: Vitest
packages: [vitest, "@vitest/*"]
major: 5
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Vitest 5

## Summary

Vitest is the Vite-native test runner for unit, integration and type tests, and for component tests in a real browser (Browser Mode). It reuses the project's Vite config, plugins and transforms [S4][S5]. This pack covers Vitest 5, researched against 5.1.2, the latest stable release (25 Nov 2026) [S3]. Vitest 5.0 (3 Sep 2026) focused on performance [S2].

## Project structure

- **Config.** Vitest looks in `root` for `vitest.config.{ts,mts,cts,js,mjs,cjs}`, then `vite.config.*`. A `vitest.config.*` overrides `vite.config.*` completely, and JSON is not supported [S5]. Import `defineConfig` from `vitest/config`. A `vite.config.*` that imports it from `vite` needs `/// <reference types="vitest/config" />`. Use `mergeConfig` to layer test options on a Vite config [S5].
- **No parent lookup.** Vitest 5 no longer finds config files in parent directories. In a monorepo package, pass `--config <path>` or keep a config in the package [S1].
- **Projects.** `test.projects` runs several kinds of tests side by side; entries are globs, config files or inline objects. `workspace` has been deprecated since 3.2 [S20].
  - Every project needs a unique `name`. Use `defineProject` in project config files, and run one project with `--project` / `-p` [S20][S2].
  - Inline projects inherit the root config by default (`extends: true`) [S1][S20]. They share the declaring config's Vite server (`sharedViteServer: true`) unless they set Vite-level options [S26].
  - `coverage`, `reporters` and `attachmentsDir` belong in the root config only [S20].
- **Test files.** The default `include` is `['**/*.{test,spec}.?(c|m)[jt]s?(x)']`, and the default `exclude` is only `['**/node_modules/**', '**/.git/**']` [S7][S8]. So Playwright `*.spec.ts` files are collected too, unless `include` is narrowed or `exclude` is extended from `configDefaults.exclude` [S8]. Type tests live in `*.test-d.ts` [S23]. The Browser Mode docs split tests by folder (`tests/unit/`, `tests/browser/`) or by suffix [S24]. The maintainers' `examples/` show `basic`, `projects`, `typecheck` and `in-source-test` layouts [S31].
- **Artifacts.** Vitest 5 writes everything under one `.vitest/` directory: attachments, blob reports (`.vitest/blob/`), the HTML report (`.vitest/index.html`), and JSON and JUnit output. One `.vitest` entry in `.gitignore` covers it [S1][S4]. Coverage goes to `./coverage` (`coverage.reportsDirectory`) [S15].

## Naming

- Test files must contain `.test.` or `.spec.` [S4], and type tests end in `.test-d.ts` [S23]. To split projects by file, add a second suffix that each project's `include` matches (`*.unit.test.ts`, `*.browser.test.ts`) [S24].
- `-t` / `testNamePattern` matches the full name joined with `' > '`, e.g. `-t 'math > adds'` [S1][S21].
- Project names are unique. A referenced config's nested projects are named like `app (unit)` [S20][S1].
- `vitest/valid-title` and `vitest/no-identical-title` are in the recommended ESLint config [S28].

## Testing

- **Imports.** `globals` defaults to `false` "for explicitness". Import `test`, `expect`, `vi` and hooks from `vitest`. Enable `globals: true` (with `"types": ["vitest/globals"]`) only for a library that relies on it, such as `@testing-library/react` auto-cleanup [S6].
- **Environments.**
  - Use `node` for logic.
  - For a simulated DOM, `happy-dom` (about 90–200 ms per import) is cheaper than `jsdom` (about 200–500 ms) [S16]. Simulated DOMs can give false positives or negatives [S25].
  - Browser Mode runs tests in a real browser. Use the `@vitest/browser-playwright` provider: the default `preview` provider simulates events and cannot run in CI [S24].
  - Component tests use `vitest-browser-react`, `-vue`, `-svelte` or `-angular` [S24]. In v5, Vue and Svelte `render` returns a promise, and locators are strict (`browser.locators.exact: true`) [S1].
- **Mocking.**
  - `vi.mock` is hoisted above the imports [S18]. For partial mocks, use `vi.mock(import('./x.js'), factory)` and await `importOriginal` [S19].
  - Mocks only intercept external access. A call inside the same module can't be mocked; the docs recommend refactoring or dependency injection [S19].
  - `vi.mock`, `vi.unmock` and `vi.hoisted` must be at the top level; nested calls throw in v5. `vi.doMock` / `vi.doUnmock` are not hoisted and may be called anywhere [S1].
  - `clearMocks` defaults to `true` but clears only call history [S10]. `restoreMocks`, `unstubEnvs` and `unstubGlobals` default to `false` [S9][S11][S12]. Without them, `vi.spyOn`, `vi.stubEnv` and `vi.stubGlobal` leak into later tests [S18].
  - `vi.useFakeTimers` fakes `Date` and, in v5, `Temporal`. `vi.setSystemTime` does not reset itself, so call `vi.useRealTimers()` [S18][S1].
  - `vi.when(spy).calledWith(...)` sets per-argument behaviour, checked with `toHaveBeenExhausted` [S2].
- **Async assertions.** Unawaited `resolves`, `rejects` and `toMatchFileSnapshot` fail the test. `expect.poll` rejects on timeout and passes an `AbortSignal` [S1]. `toThrow('')` matches any message. `toHaveTextContent` is exact; use `toMatchTextContent` for partial matches [S1].
- **Type tests.** Put `expectTypeOf` / `assertType` in `*.test-d.ts` and run `vitest --typecheck`. Vitest runs `tsc --noEmit` or `vue-tsc --noEmit` [S23].
- **In-source tests.** Use `if (import.meta.vitest)` blocks with `test.includeSource`. The build must define `'import.meta.vitest': 'undefined'`, and TypeScript needs `"types": ["vitest/importMeta"]`. The docs recommend separate files for components and complex tests [S22].
- **Focus.** `.only` skips every unmarked test in the file [S21]. `allowOnly` defaults to `!process.env.CI`, so a committed `.only` fails CI [S13].

## Linting and formatting

- **ESLint plugin.** `@vitest/eslint-plugin` needs ESLint 9.0.0 or later. Install it with `npm install @vitest/eslint-plugin --save-dev` and scope it to test files [S28]:

  ```js
  import { defineConfig } from 'eslint/config'
  import vitest from '@vitest/eslint-plugin'

  export default defineConfig({
    files: ['**/*.test.{ts,tsx}'],
    plugins: { vitest },
    rules: { ...vitest.configs.recommended.rules },
  })
  ```

- **Recommended rules.** The recommended config includes `no-focused-tests` (auto-fixable), `expect-expect`, `valid-expect`, `valid-title`, `no-identical-title`, `no-standalone-expect`, `no-conditional-expect`, `no-commented-out-tests`, `valid-describe-callback` and `no-import-node-test`. `no-disabled-tests` only warns [S28][S30].
- **Options.** `valid-expect` does not require `await` unless you set `alwaysAwait: true` [S29]. With type tests, set `settings: { vitest: { typecheck: true } }` so `expect-expect` counts type assertions [S28].
- **Formatting and matchers.** Vitest has no formatter. Custom matchers augment `Matchers<R, T>` in `vitest`; `jest.Matchers` is no longer read [S1].

## Security

- **API and UI server.** It is off by default (`api: false`). When on, it listens on `localhost`, port `51204` (`23315` in Browser Mode) [S14].
  - Anyone who reaches an exposed server with `api.allowWrite` and `api.allowExec` on "can run arbitrary code on your machine". For any host other than `localhost` or `127.0.0.1`, Vitest sets both to `false` [S14]. Don't override that.
  - The v5 UI requires the token URL that Vitest prints [S1].
- **In-source tests.** They ship to production unless the build defines `import.meta.vitest` as `undefined` [S22].
- **Coverage hints.** Ignore hints marked `-- @preserve` can end up in production builds [S17].
- **Environment stubs.** A leaked `vi.stubEnv` lets later tests run against the wrong config. Enable `unstubEnvs` [S11][S18].

## Performance pitfalls

- **Pools.** The default pool is `forks`. `threads` may be faster in larger projects. `vmThreads` cannot turn off isolation [S16].
- **Isolation.** `isolate: false` (best with `threads`) is fastest only when tests don't share state. Set it per project [S16].
- **`vitest doctor`.** It reruns the suite under alternative configs (`pool: 'threads'`, `vmThreads`, `isolate: false`, lower `maxWorkers`) and recommends the fastest. It takes several full runs [S15][S16].
- **Duration line.** It splits time into environment, transform, import, setup, worker and tests [S16].
- **Caches.** `fsModuleCache` is on by default [S16] and has been stable since 5.0 [S2]. `NODE_COMPILE_CACHE=<dir>` adds Node's compile cache; Vitest turns it off in workers when v8 coverage runs [S16].
- **Large suites.** Shard by file with `--reporter=blob --shard=1/3`, then merge. On many-core machines, cap workers with `VITEST_MAX_WORKERS` [S16].
- **Filtering.** `-t` and `.only` filter after loading each file, so pass a file path as well to skip unrelated files [S21]. `vitest list` parses files statically by default [S15].

## CI/CD and release

- **Run mode.** Bare `vitest` watches locally and runs once in CI or without a TTY. Scripts use `vitest run`; lint-staged uses `vitest related --run`; `--changed [since]` runs only affected tests [S15].
- **Coverage.** Install `@vitest/coverage-v8`; `v8` is the default and recommended provider. Set `coverage.include` (e.g. `['src/**/*.{ts,tsx}']`) so files no test imports still appear [S17]. In v5, `coverage.include` / `exclude` are root-relative, and glob thresholds don't inherit `perFile` [S1].
- **Reporters.**
  - `json` and `junit` now write files under `.vitest/`; use `stdout: true` to print them instead [S1].
  - The HTML reporter takes `outputDir`, and `['html', { singleFile: true }]` produces one file [S1][S2].
  - A `github-actions` reporter is built in [S15].
- **Sharding.** The docs' GitHub Actions example uses a matrix. It runs `--reporter=blob --shard=${{ matrix.shardIndex }}/${{ matrix.shardTotal }}` with `VITEST_BLOB_LABEL` and uploads `.vitest`. A merge job then runs `npx vitest --merge-reports` [S16].
- **Type and browser tests.** Add `--typecheck` when type tests exist [S23]. Browser Mode runs headless in CI [S24].

## Conventions

- **Clean Architecture.**
  - Test entities and use cases in a `node` project, without `vi.mock`, passing fakes for their ports. This matches the docs' advice to inject dependencies rather than mock calls within a module [S19].
  - Adapters get integration tests that mock only the outer boundary.
  - `test.projects` can give each layer its own project, e.g. `domain` (node) and `ui` (browser) [S20][S24].
- **Atomic Design.**
  - Atoms and molecules get Browser Mode component tests next to the component, using `vitest-browser-*` [S24]. Strict locators reward precise accessible names [S1].
  - Organisms get fewer, interaction-level tests.
  - Pages belong to an E2E tool, because Browser Mode doesn't replace E2E runners [S25].
- **Humble Object.**
  - Keep components, route handlers and CLI entry points thin, and move decisions into plain functions tested in `node`, the cheapest environment [S16]. The humble shell gets one component or smoke test.
  - Keep in-source tests for small utilities [S22].

## Version notes

Breaking changes in 5.0 [S1]:

- **Requirements.**
  - Vite >= 6.4.0 and Node.js >= 22.12.0 [S1][S4]. The 5.1.2 manifest allows Node `^22.12.0 || ^24.0.0 || >=26.0.0` and Vite `^6.4.0 || ^7.0.0 || ^8.0.0` [S33].
  - `vite` is a required peer dependency, so Yarn users must run `yarn add -D vitest vite` [S1][S4].
  - `@vitest/coverage-v8` and `@vitest/browser-playwright` peers pin the exact Vitest version [S33].
- **Packages.** `vitest` no longer depends on `@vitest/expect`. `@vitest/runner` and `@vitest/ws-client` are deprecated, and `@vitest/browser-webdriverio` is now community-maintained [S1]. Istanbul moved to `@vitest/istanbuljs` [S2].
- **New defaults.** `clearMocks: true`; `extends: true` and a shared Vite server for inline projects; `browser.locators.exact: true`; `Temporal` is faked.
- **Removed.**
  - `test.sequential`, `describe.sequential` and the `sequential` option; use `concurrent: false`.
  - Benchmarks: the top-level `bench` (now a test-context fixture), `bench.skip`/`only`/`todo`, `benchmark.reporters`, `benchmark.outputFile`, `--compare` and `--outputJson`.
  - Entry points: `vitest/coverage` and `vitest/reporters` (use `vitest/node`); `vitest/environments` and `vitest/snapshot` (use `vitest/runtime`); `vitest/runners` and `vitest/suite` (use `TestRunner`); `vitest/mocker` (use `@vitest/mocker`).
- **Changed behaviour.**
  - Nested `vi.mock` throws, and unawaited async assertions fail.
  - `toThrow` with a string matches a substring, and `toHaveTextContent` is exact. Assertion types take `<R, T>`.
  - Titles are formatted with `pretty-format`, and worker IDs start at 1.
  - Artifacts move to `.vitest/`, and the HTML reporter's `outputFile` becomes `outputDir`. Config files are no longer found in parent directories.
  - `browser.api` moves to the top-level `api`, and `browser.isolate` to `isolate`. Browser automocks return `undefined`.
  - The UI requires token authentication.
- **5.1.x** [S3].
  - 5.1.0 adds `--last-failed`, `--since-last-run` and fake `node:timers`.
  - 5.1.1 applies `--shard` before the run starts.
  - 5.1.2 disallows `--changed` with `vitest related`.

## Scaffold

### Generator

None. Vitest is added to an existing project [S4]:

1. Run `npm install -D vitest@5.1.2 @vitest/coverage-v8@5.1.2`. This uses npm's `name@version` form, and the coverage peer must match exactly [S4][S17][S34][S33]. Yarn also needs `vite`: `yarn add -D vitest vite` [S4].
2. Write `vitest.config.ts`, or a `test` block in `vite.config.ts` with the `vitest/config` reference [S5]:

   ```ts
   import { defineConfig } from 'vitest/config'

   export default defineConfig({
     test: {
       include: ['src/**/*.test.{ts,tsx}'],
       restoreMocks: true,
       unstubEnvs: true,
       unstubGlobals: true,
       coverage: { provider: 'v8', include: ['src/**/*.{ts,tsx}'] },
     },
   })
   ```

3. Run `npm install @vitest/eslint-plugin --save-dev` and add its recommended rules to the flat config [S28].
4. Add `.vitest` to `.gitignore` [S1].
5. Only when components need a real browser, run `npx vitest init browser` [S15][S24].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `vitest.config.ts` or `vitest.config.mts` or `vitest.config.js` or `vitest.config.mjs` or `vite.config.ts` or `vite.config.mts` | config | `vitest/config` | S5 |
| `package.json` | config | `vitest run` | S4, S15 |
| `src/**/*.test.ts` or `src/**/*.test.tsx` or `tests/**/*.test.ts` or `test/**/*.test.ts` | test:unit | `vitest` | S4, S6, S7 |
| `.gitignore` | other | `.vitest` | S1, S4 |
| `eslint.config.js` or `eslint.config.mjs` or `eslint.config.ts` | config | `@vitest/eslint-plugin` | S28 |

### Tasks

| Task | Command | Sources |
|---|---|---|
| test | `vitest run` | S4, S15 |

### Machine

None. Vitest needs only Node.js (`^22.12.0 || ^24.0.0 || >=26.0.0`) and a package manager [S4][S33]. Browser Mode's browsers install through `npx` [S32].

### On edit

None. Vitest is not a formatter or linter. `@vitest/eslint-plugin` runs through the linter's own On edit command [S28].

### CI

Use a Node.js version the manifest allows [S33]. CI is detected automatically: a committed `.only` fails the run, and Browser Mode runs headless [S13][S24]. Set `VITEST_SKIP_INSTALL_CHECKS=1` so a missing package fails instead of prompting [S5]. Run `vitest run --coverage` and keep `coverage/` [S17][S15]. Upload `.vitest/` as the report artifact; sharded runs merge with `vitest run --merge-reports` [S16][S1]. Browser Mode needs `npx playwright install --with-deps chromium` for the browsers the config uses [S32].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| VITEST-01 | Name runtime tests `*.test.ts(x)` and type tests `*.test-d.ts`; any other suffix needs a matching `include` or `typecheck.include`. | config: vitest `test.include` | S4, S7, S23 |
| VITEST-02 | Narrow `test.include` to the unit-test folders (e.g. `['src/**/*.test.{ts,tsx}']`), or extend `exclude` from `configDefaults.exclude`, so Vitest never collects E2E specs. | config: vitest `test.include` | S5, S7, S8 |
| VITEST-03 | Apply `vitest.configs.recommended.rules` from `@vitest/eslint-plugin` (ESLint 9+ flat config) to every test file. | lint: @vitest/eslint-plugin configs.recommended | S28 |
| VITEST-04 | Never commit `.only`; keep `allowOnly` at its default `!process.env.CI`. | lint: @vitest/eslint-plugin vitest/no-focused-tests | S13, S21, S28 |
| VITEST-05 | Every test makes at least one assertion; repositories with type tests set `settings.vitest.typecheck: true`. | lint: @vitest/eslint-plugin vitest/expect-expect | S28 |
| VITEST-06 | Await every `resolves`, `rejects`, `toMatchFileSnapshot` and `expect.poll` assertion. | lint: @vitest/eslint-plugin vitest/valid-expect with `alwaysAwait: true` | S1, S29 |
| VITEST-07 | Import `test`, `expect`, `vi` and hooks from `vitest`; keep `globals: false` unless a library requires globals. | config: vitest `test.globals: false` | S6 |
| VITEST-08 | Call `vi.mock`, `vi.unmock` and `vi.hoisted` only at module top level; use `vi.doMock` for scoped mocks. | test: vitest run (nested calls throw in v5) | S1, S18 |
| VITEST-09 | Don't try to mock calls inside the same module; inject the dependency instead. | review | S19 |
| VITEST-10 | Keep `clearMocks: true` and set `restoreMocks: true`, `unstubEnvs: true` and `unstubGlobals: true`. | config: vitest `test.restoreMocks`, `test.unstubEnvs`, `test.unstubGlobals` | S9, S10, S11, S12, S18 |
| VITEST-11 | Tests that use fake timers or `vi.setSystemTime` call `vi.useRealTimers()` in `afterEach`. | review | S18 |
| VITEST-12 | Measure coverage with `@vitest/coverage-v8` and a source-glob `coverage.include`; CI runs `vitest run --coverage`, plus `--typecheck` when `*.test-d.ts` files exist. | ci: vitest run --coverage | S17, S23 |
| VITEST-13 | Separate environments with `test.projects` (not `workspace`); give every project a unique `name` and use `defineProject` in project files. | config: vitest `test.projects` | S20 |
| VITEST-14 | Browser Mode uses `@vitest/browser-playwright`, never the `preview` provider. | config: vitest `browser.provider: playwright()` | S24, S27 |
| VITEST-15 | Projects with in-source tests define `'import.meta.vitest': 'undefined'` in the production build. | config: vite `define` | S22 |
| VITEST-16 | Never expose the API or UI server beyond localhost with `api.allowWrite` or `api.allowExec` on. | config: vitest `api.allowWrite: false`, `api.allowExec: false` | S14 |
| VITEST-17 | Don't use APIs removed in v5: `test.sequential`/`describe.sequential` (use `concurrent: false`), a top-level `bench` import, or the `vitest/coverage`, `vitest/reporters`, `vitest/environments`, `vitest/snapshot`, `vitest/runners`, `vitest/suite` and `vitest/mocker` entry points. | types: tsc --noEmit | S1 |
| VITEST-18 | Custom matchers augment `Matchers<R, T>` in the `vitest` module, not `jest.Matchers`. | types: tsc --noEmit | S1 |
| VITEST-19 | Ignore `.vitest/` in git and upload it as the CI artifact; shard with `--reporter=blob --shard=<i>/<n>` and merge with `--merge-reports`. | config: .gitignore `.vitest` | S1, S16 |
| VITEST-20 | Turn off isolation (`isolate: false`) only per project, after `vitest doctor` shows the suite passes and runs faster that way. | review | S15, S16 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Migration Guide: Migrating to Vitest 5.0 | https://vitest.dev/guide/migration |
| S2 | official | Vitest 5.0 is out! | https://vitest.dev/blog/vitest-5 |
| S3 | official | Releases · vitest-dev/vitest | https://github.com/vitest-dev/vitest/releases |
| S4 | official | Getting Started | https://vitest.dev/guide/ |
| S5 | official | Configuring Vitest | https://vitest.dev/config/ |
| S6 | official | Config: globals | https://vitest.dev/config/globals |
| S7 | official | Config: include | https://vitest.dev/config/include |
| S8 | official | Config: exclude | https://vitest.dev/config/exclude |
| S9 | official | Config: restoreMocks | https://vitest.dev/config/restoremocks |
| S10 | official | Config: clearMocks | https://vitest.dev/config/clearmocks |
| S11 | official | Config: unstubEnvs | https://vitest.dev/config/unstubenvs |
| S12 | official | Config: unstubGlobals | https://vitest.dev/config/unstubglobals |
| S13 | official | Config: allowOnly | https://vitest.dev/config/allowonly |
| S14 | official | Config: api | https://vitest.dev/config/api |
| S15 | official | Command Line Interface | https://vitest.dev/guide/cli |
| S16 | official | Improving Performance | https://vitest.dev/guide/improving-performance |
| S17 | official | Coverage | https://vitest.dev/guide/coverage |
| S18 | official | Mocking | https://vitest.dev/guide/mocking |
| S19 | official | Mocking Modules | https://vitest.dev/guide/mocking/modules |
| S20 | official | Test Projects | https://vitest.dev/guide/projects |
| S21 | official | Test Filtering | https://vitest.dev/guide/filtering |
| S22 | official | In-Source Testing | https://vitest.dev/guide/in-source |
| S23 | official | Testing Types | https://vitest.dev/guide/testing-types |
| S24 | official | Browser Mode | https://vitest.dev/guide/browser/ |
| S25 | official | Why Browser Mode | https://vitest.dev/guide/browser/why |
| S26 | official | Config: sharedViteServer | https://vitest.dev/config/sharedviteserver |
| S27 | official | Config: Playwright provider | https://vitest.dev/config/browser/playwright |
| S28 | maintainer | @vitest/eslint-plugin README | https://github.com/vitest-dev/eslint-plugin-vitest |
| S29 | maintainer | @vitest/eslint-plugin rule: valid-expect | https://github.com/vitest-dev/eslint-plugin-vitest/blob/main/docs/rules/valid-expect.md |
| S30 | maintainer | @vitest/eslint-plugin rule: no-disabled-tests | https://github.com/vitest-dev/eslint-plugin-vitest/blob/main/docs/rules/no-disabled-tests.md |
| S31 | maintainer | vitest-dev/vitest examples | https://github.com/vitest-dev/vitest/tree/main/examples |
| S32 | maintainer | Playwright: Browsers | https://playwright.dev/docs/browsers |
| S33 | official | npm registry manifest: vitest 5.1.2 | https://registry.npmjs.org/vitest/5.1.2 |
| S34 | official | npm CLI docs: npm install | https://raw.githubusercontent.com/npm/cli/latest/docs/lib/content/commands/npm-install.md |
