---
id: playwright
name: Playwright
packages: ["@playwright/test"]
major: 1
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Playwright 1

## Summary

Playwright Test (`@playwright/test`) is the end-to-end test runner from the Playwright project. One API drives Chromium, Firefox and WebKit, and the runner ships with its own assertions, fixtures, trace viewer and HTML report [S1][S3]. This pack covers major 1, researched at 1.66 (resolved 1.66.1). 1.66 bundles Chromium 160, Firefox 162 and WebKit 27.2 [S2]. It needs Node.js 22.x, 24.x or 26.x [S1].

## Project structure

- `playwright.config.ts` sits at the project root and uses `defineConfig` and `devices` from `@playwright/test`. Runner options (`retries`, `workers`, `forbidOnly`) are top-level, and browser options go under `use` [S4].
- E2E tests live in `e2e/` (`testDir: 'e2e'`). By default Playwright collects both `*.spec.*` and `*.test.*` files [S4], so a shared `tests/` folder would also pick up unit tests. The official generator uses `tests`, or `e2e` when `tests` already exists [S1][S24].
- Login setup goes in `e2e/auth.setup.ts`, run by a `setup` project (`testMatch: /.*\.setup\.ts/`). Saved browser state goes in `playwright/.auth/`, which is git-ignored [S13].
- Custom fixtures go in one module (e.g. `e2e/fixtures.ts`) that exports the extended `test` and re-exports `expect`. Specs import both from it [S15].
- Page objects go next to the specs or in a `models/` folder, one class per part of the UI [S14].
- Visual baselines are stored in `<spec>-snapshots/` next to each spec and committed [S18].
- `test-results/`, `playwright-report/`, `blob-report/` and `playwright/.auth/` are git-ignored, as the official generator sets up [S25].
- Playwright uses the closest `tsconfig.json` to each file, so `e2e/tsconfig.json` can hold E2E-only settings [S16].

## Naming

- E2E files end in `.spec.ts`, which keeps them apart from unit `*.test.ts` files [S1][S4]. Setup files end in `.setup.ts` so the setup project matches them [S13].
- Page object classes use PascalCase and are named after the part of the UI they model (`PlaywrightDevPage`), with `readonly` locator fields named for what they find (`getStartedLink`) [S14].
- Project names describe the browser or device (`chromium`, `setup`). The project name appears in snapshot file names such as `example-test-1-chromium-darwin.png` [S4][S18].
- Test titles must be unique, which matters for tests generated in a loop [S19].

## Testing

**What to test.** Test what users see, not implementation details such as function names or CSS classes. Each test runs in its own browser context with separate storage and cookies. Shared setup belongs in `beforeEach` or fixtures [S3]. Don't test third-party services: stub them with `page.route(...).fulfill(...)`. Run against data you control [S3].

**Locators.** Use the built-in locators in this order: `getByRole`, `getByText`, `getByLabel`, `getByPlaceholder`, `getByAltText`, `getByTitle`, and then `getByTestId` (`data-testid` by default, changed with `use.testIdAttribute`) [S11]. CSS and XPath are not recommended because the DOM changes [S11]. Locators are strict: acting on one that matches several elements throws. The docs advise against `first()`, `last()` and `nth()`. Narrow the match by chaining and `filter({ hasText })` instead [S3][S11].

**Assertions.** Use web-first assertions (`await expect(locator).toBeVisible()`), which retry until they pass or time out. `expect(await locator.isVisible()).toBe(true)` doesn't wait at all [S3][S12]. Generic matchers such as `toBe` don't retry. For retried custom checks, use `expect.poll` or `expect.toPass` [S12]. Use `expect.soft()` to collect several failures in one test [S3][S12].

**Timeouts.** A test may take 30 s and an assertion 5 s. Actions and navigation have no timeout of their own, and `globalTimeout` is unset [S17]. Use `test.slow()` to triple one slow test's timeout [S17].

**Fixtures and page objects.** `test.extend()` defines fixtures that set up, `use()` and tear down. Use `{ scope: 'worker' }` for costly per-worker resources and `{ auto: true }` for cross-cutting work [S15]. A page object takes `Page` in its constructor and exposes intent-level methods [S14].

**Authentication.** Log in once in the `setup` project, save `storageState`, and give the browser projects `storageState` and `dependencies: ['setup']` [S13].

**Smoke test.** `e2e/smoke.spec.ts` visits every P1 route and checks three things: the status is 200, the page has exactly one `<h1>`, and `<html>` has the right `lang`. `page.goto()` returns the main response and doesn't throw on 4xx/5xx, so check `response.status()` [S22]. `getByRole` takes a `level` option for headings [S22]. `toHaveCount` and `toHaveAttribute` are retrying assertions [S12][S23]. The routes come from an array [S19]:

```ts
import { test, expect } from '@playwright/test';

const routes = ['/', '/about']; // the P1 routes

routes.forEach((path) => {
  test(`smoke ${path}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    // eslint-disable-next-line playwright/no-raw-locators
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
```

It runs against the preview server, which serves the production build. Astro's guide recommends testing the production build, with `webServer.command: 'npm run preview'` [S26]. `webServer` takes any shell command and waits for `url` [S5].

**Accessibility.** `@axe-core/playwright` (`new AxeBuilder({ page }).withTags([...]).analyze()`) finds violations that can be detected automatically. Manual testing is still needed [S20].

## Linting and formatting

- Turn on `@typescript-eslint/no-floating-promises` to catch a missing `await` [S3].
- Playwright doesn't type-check. It runs tests that have non-critical TypeScript errors, so run `npx tsc -p tsconfig.json --noEmit` in CI [S16]. The runner reads only a few tsconfig options: `paths`, `baseUrl`, `jsx*`, `useDefineForClassFields`, `references`, `extends` and `allowJs` [S16].
- `eslint-plugin-playwright` (`npm install -D eslint-plugin-playwright`) is a community plugin. Apply `playwright.configs['flat/recommended']` to `files: ['e2e/**']` [S27]. The recommended set includes `missing-playwright-await`, `no-focused-test`, `no-skipped-test`, `no-wait-for-timeout`, `no-wait-for-selector`, `no-page-pause`, `no-networkidle`, `no-element-handle`, `no-force-option`, `no-conditional-in-test`, `expect-expect`, `prefer-web-first-assertions`, `prefer-locator`, `valid-expect` and `no-standalone-expect`. `no-raw-locators` and `no-nth-methods` aren't in it, so turn them on to enforce the official locator guidance [S11][S27].
- Neither source recommends a formatter. Use the project's formatter.

## Security

- Storage-state files may hold cookies and headers "that could be used to impersonate you". Git-ignore `playwright/.auth` and never commit them. State that doesn't need to persist can go under `outputDir`, which is cleaned before every run [S13].
- Keep secrets out of the source. Read credentials from environment variables (`process.env.USER_NAME`), set in CI secrets or in a `.env` file loaded with `dotenv` [S19].
- Traces and reports can contain secrets. Take care before publishing them [S8].
- In Docker, running as root disables the Chromium sandbox. That is acceptable for trusted E2E tests. For untrusted sites, use a non-root user and the seccomp profile [S10].
- `npx playwright run-server` has no authentication. Bind it to `127.0.0.1` or use `--path` [S10]. `show-trace --host=0.0.0.0` exposes the trace to the network [S6].
- Since 1.65, proxy credentials only answer proxy challenges. Use `httpCredentials` for website auth [S2].

## Performance pitfalls

- Hard waits make tests slow and flaky. Rely on auto-waiting locators and web-first assertions [S3][S11].
- `trace: 'on'` for every test is expensive. Use `'on-first-retry'` [S3][S4].
- A UI login in every test is slow. Reuse `storageState` from the setup project [S13].
- Install only the browsers the projects use (`npx playwright install --with-deps chromium`) [S3][S7]. For headless-only runs, `--only-shell` skips the full Chromium [S7].
- Don't cache browsers in CI: restoring the cache takes about as long as downloading them, and OS dependencies can't be cached [S9].
- CI uses `workers: 1` for stability, so scale with `--shard=1/3` instead [S3][S9]. Since 1.66, `retryStrategy: 'deferred'` runs retries in parallel up to the worker limit [S2].
- In Docker, run with `--ipc=host` so Chromium doesn't run out of memory, and with `--init` to avoid zombie processes [S10].

## CI/CD and release

- Run on every commit and pull request, on Linux [S3]. The official workflow runs `npm ci`, installs the browsers and runs `npx playwright test`. It then uploads `playwright-report/` with `actions/upload-artifact` under `if: ${{ !cancelled() }}`, kept for 30 days [S8].
- Config for CI: `forbidOnly: !!process.env.CI`, `retries: process.env.CI ? 2 : 0`, `workers: process.env.CI ? 1 : undefined`, and `globalTimeout: 60 * 60 * 1000` [S4]. Set a `globalTimeout` in CI so the reporters still write a report. Keep any job `timeout-minutes` above it [S8][S9].
- `webServer.reuseExistingServer: !process.env.CI` makes CI always start a fresh server [S5]. The preview server serves the last build, so CI runs the build before `test:e2e` [S26].
- Fail fast on pull requests with `npx playwright test --only-changed=origin/$GITHUB_BASE_REF` (checkout `fetch-depth: 0`), but still run the full suite [S9].
- Headed runs on Linux need `xvfb-run` [S9]. Pin the Docker image to the project's version (`mcr.microsoft.com/playwright:v1.66.0-noble` in the docs). If the versions differ, Playwright can't find the browsers [S10].
- Upgrade with `npm install -D @playwright/test@latest` and then `npx playwright install --with-deps`. Each Playwright version needs specific browser builds [S1][S7].

## Conventions

- **Clean Architecture** applies to the test code. The dependency rule runs from specs to fixtures, then page objects, then the Playwright API. Specs never build selectors, and page objects know nothing about scenarios [S14][S15]. Tests reach the app only through the browser, never by importing its internals [S3]. The app's own layering is outside this pack.
- **Atomic Design** doesn't apply: E2E specs test whole flows, not component levels. The one useful mapping is that page objects can be composed from smaller component objects that mirror the app's organisms, joined with chained locators [S11][S14].
- **Humble Object:** keep specs thin. Data setup, login and teardown live in fixtures and setup projects. UI interaction lives in page objects. Specs keep the steps and assertions. Plain helpers such as test-data builders get unit tests [S13][S15].

## Version notes

- **1.66:**
  - Breaking changes:
    - `locator.waitForFunction()` awaits a returned promise.
    - Aria snapshots add `[required]`.
    - Cookies added with `url` get the RFC 6265 default path (`/api`, not `/api/`).
  - New:
    - `retries` accepts rules (`[{ count: 1 }, { count: 3, condition: /Target crashed/ }]`).
    - `retryStrategy: 'deferred'`.
    - `testProject.webServer`, which starts only when its project runs.
    - `locateOnlyVisible`.

  [S2][S5]
- **1.65:**
  - Node.js 20 is no longer tested.
  - Class fields follow `useDefineForClassFields`, so a field initializer can't read a constructor parameter property.
  - Actions wait until an element is no longer inert.
  - A shard that matches no tests fails without `--pass-with-no-tests`.
  - `.css` imports load as empty modules.
  - Proxy credentials are no longer sent to websites.

  [S2][S16]
- **1.64:**
  - `--update-snapshots=missing` now passes the run.
  - JSX follows `tsconfig.json`.
  - Elements in hidden iframes count as hidden.
  - Device descriptors forward `screen`.
  - Adds `--shuffle` and `testProject.default: false`.

  [S2]
- **1.62–1.63:** Debian 11 and Ubuntu 20.04 are no longer supported. Supported systems are Debian 12/13, Ubuntu 22.04/24.04/26.04, macOS 14+ and Windows 11+ [S1][S2].
- **1.60 removed:**
  - `Locator.ariaRef()`.
  - The `handle` option of `exposeBinding`.
  - The `logger` option of `connect`/`connectOverCDP`.
  - `videosPath`/`videoSize` (use `recordVideo`).

  `consoleMessage.location().lineNumber`/`columnNumber` are deprecated (use `line`/`column`) [S2].
- **1.57:** Chrome for Testing builds replace Chromium, and headless runs use `chrome-headless-shell` [S2].
- **Test agents:** `npx playwright init-agents --loop=claude|vscode|codex|opencode` writes agent definitions, which must be regenerated after each upgrade. The docs don't say where they go [S21].

## Scaffold

### Generator

None. `create-playwright` (`npm init playwright@latest`) has non-interactive flags: `--quiet`, `--browser`, `--no-browsers`, `--no-examples`, `--no-gha`, `--lang` and `--test-dir` [S24]. But it always installs an unpinned `@playwright/test` and always writes `.claude/skills/playwright/SKILL.md`, and no flag turns either off [S25]. Add Playwright by hand instead:

1. Run `npm install -D @playwright/test@1.66.1`. This is the docs' install command with the resolved version in place of `latest` [S1].
2. Run `npx playwright install --with-deps chromium` [S7].
3. Write `playwright.config.ts` [S4][S5][S26]. Set the port to the framework's preview port (4321 for Astro):

   ```ts
   import { defineConfig, devices } from '@playwright/test';

   export default defineConfig({
     testDir: 'e2e',
     fullyParallel: true,
     forbidOnly: !!process.env.CI,
     retries: process.env.CI ? 2 : 0,
     workers: process.env.CI ? 1 : undefined,
     globalTimeout: 60 * 60 * 1000,
     reporter: 'html',
     use: { baseURL: 'http://localhost:4321', trace: 'on-first-retry' },
     projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
     webServer: {
       command: 'npm run preview',
       url: 'http://localhost:4321',
       reuseExistingServer: !process.env.CI,
     },
   });
   ```

4. Write `e2e/smoke.spec.ts` (see Testing).
5. Add `/test-results/`, `/playwright-report/`, `/blob-report/` and `/playwright/.auth/` to `.gitignore` [S25].
6. Add the `"test:e2e": "playwright test"` script [S26].
7. Run `npm install -D eslint-plugin-playwright`, then add `playwright.configs['flat/recommended']` for `files: ['e2e/**']`, with `playwright/no-raw-locators` and `playwright/no-nth-methods` turned on [S27].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `playwright.config.ts` | config | `forbidOnly: !!process.env.CI` | S4 |
| `playwright.config.ts` | config | `reuseExistingServer: !process.env.CI` | S5, S26 |
| `e2e/smoke.spec.ts` | test:e2e | `toHaveAttribute('lang'` | S12, S22, S23 |
| `package.json` | config | `playwright test` | S26 |
| `.gitignore` | other | `playwright-report` | S8, S25 |
| `.gitignore` | other | `test-results` | S25 |
| `eslint.config.js` or `eslint.config.mjs` or `eslint.config.ts` | config | `eslint-plugin-playwright` | S27 |

### Tasks

| Task | Command | Sources |
|---|---|---|
| test:e2e | `playwright test` | S6, S26 |

### Machine

None. Playwright needs only Node.js 22, 24 or 26. Browsers and their OS dependencies come from `npx playwright install --with-deps` [S1][S7].

| CLI | Check | Level | Why |
|---|---|---|---|

### On edit

None. Playwright is neither a formatter nor a linter. `eslint-plugin-playwright` runs through the project's ESLint row.

| Files | Command | Reports |
|---|---|---|

### CI

After `npm ci` and the build, run `npx playwright install --with-deps chromium`, naming only the projects' browsers. Don't cache the browsers [S3][S7][S9]. Then run the `test:e2e` task, which starts the preview server through `webServer`. Upload `playwright-report/` with `actions/upload-artifact` under `if: ${{ !cancelled() }}` with `retention-days: 30` [S8]. For more parallelism, shard with `--shard=N/M` [S9].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| PLAYWRIGHT-01 | Await every Playwright call and every `expect(locator)` assertion. | lint: @typescript-eslint/no-floating-promises | S3, S27 |
| PLAYWRIGHT-02 | Assert with web-first assertions (`await expect(locator).toBeVisible()`), never `expect(await locator.isVisible()).toBe(true)`. | lint: eslint-plugin-playwright playwright/prefer-web-first-assertions | S3, S12, S27 |
| PLAYWRIGHT-03 | Locate with `getByRole`, then label, text, placeholder, alt text or title, then `getByTestId`. No CSS or XPath tied to DOM structure. The only exception is the smoke test's `html` locator. | lint: eslint-plugin-playwright playwright/no-raw-locators | S3, S11, S27 |
| PLAYWRIGHT-04 | Don't use `first()`, `last()` or `nth()` to get past strictness. Narrow with chaining or `filter()`. | lint: eslint-plugin-playwright playwright/no-nth-methods | S11, S27 |
| PLAYWRIGHT-05 | No hard waits: never call `page.waitForTimeout()`. Rely on auto-waiting and assertions. | lint: eslint-plugin-playwright playwright/no-wait-for-timeout | S3, S27 |
| PLAYWRIGHT-06 | Set `forbidOnly: !!process.env.CI` so a stray `test.only` fails CI, and commit no `page.pause()`. | config: playwright.config.ts forbidOnly: !!process.env.CI | S4, S6, S27 |
| PLAYWRIGHT-07 | Retry only on CI (`retries: process.env.CI ? 2 : 0`), with `trace: 'on-first-retry'`, never `'on'`. | config: playwright.config.ts retries and use.trace | S3, S4 |
| PLAYWRIGHT-08 | Set `globalTimeout` in the config, and `workers: process.env.CI ? 1 : undefined`. Scale with `--shard`. | config: playwright.config.ts globalTimeout | S4, S8, S9 |
| PLAYWRIGHT-09 | E2E specs live in `e2e/` and end in `.spec.ts`. Unit tests never sit in `testDir`. | config: playwright.config.ts testDir 'e2e' | S1, S4, S24 |
| PLAYWRIGHT-10 | `e2e/smoke.spec.ts` checks every P1 route: status 200, one level-1 heading, and the right `lang` on `<html>`. It runs against the preview server through `webServer`. | test: e2e/smoke.spec.ts | S5, S12, S22, S26 |
| PLAYWRIGHT-11 | The typecheck task covers `e2e/`, because Playwright runs tests that have type errors. | ci: npx tsc -p tsconfig.json --noEmit | S3, S16 |
| PLAYWRIGHT-12 | Log in once in a `setup` project and share `storageState` with `dependencies: ['setup']`. No UI login in each test. | config: playwright.config.ts projects[].dependencies ['setup'] | S13 |
| PLAYWRIGHT-13 | Git-ignore `playwright/.auth`. Credentials come from `process.env`, never from spec files. | config: .gitignore playwright/.auth | S13, S19 |
| PLAYWRIGHT-14 | Tests are independent: no shared state and no order dependence. | ci: npx playwright test --shuffle | S3, S6 |
| PLAYWRIGHT-15 | Stub third-party services with `page.route(...).fulfill(...)`. Never call external APIs the team doesn't own. | review | S3 |
| PLAYWRIGHT-16 | Specs import `test`/`expect` from the fixtures module. Page objects take `Page` and assign `readonly` locators in the constructor body, not in field initializers. | review | S2, S14, S15, S16 |
| PLAYWRIGHT-17 | CI installs only the configured browsers (`npx playwright install --with-deps chromium`) and doesn't cache them. | ci: npx playwright install --with-deps chromium | S3, S7, S9 |
| PLAYWRIGHT-18 | CI uploads `playwright-report/` under `if: ${{ !cancelled() }}`. | ci: actions/upload-artifact path playwright-report/ | S8 |
| PLAYWRIGHT-19 | Pin `@playwright/test` exactly. After upgrading, rerun `npx playwright install`, and match any Docker image tag to the version. | review | S1, S7, S10 |
| PLAYWRIGHT-20 | Generate visual baselines in the CI environment, commit the `-snapshots` folders, and update them only with `--update-snapshots`. | review | S6, S18 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Installation | https://playwright.dev/docs/intro |
| S2 | official | Release notes | https://playwright.dev/docs/release-notes |
| S3 | official | Best Practices | https://playwright.dev/docs/best-practices |
| S4 | official | Test configuration | https://playwright.dev/docs/test-configuration |
| S5 | official | Web server | https://playwright.dev/docs/test-webserver |
| S6 | official | Command line | https://playwright.dev/docs/test-cli |
| S7 | official | Browsers | https://playwright.dev/docs/browsers |
| S8 | official | Setting up CI | https://playwright.dev/docs/ci-intro |
| S9 | official | Continuous Integration | https://playwright.dev/docs/ci |
| S10 | official | Docker | https://playwright.dev/docs/docker |
| S11 | official | Locators | https://playwright.dev/docs/locators |
| S12 | official | Assertions | https://playwright.dev/docs/test-assertions |
| S13 | official | Authentication | https://playwright.dev/docs/auth |
| S14 | official | Page object models | https://playwright.dev/docs/pom |
| S15 | official | Fixtures | https://playwright.dev/docs/test-fixtures |
| S16 | official | TypeScript | https://playwright.dev/docs/test-typescript |
| S17 | official | Timeouts | https://playwright.dev/docs/test-timeouts |
| S18 | official | Visual comparisons | https://playwright.dev/docs/test-snapshots |
| S19 | official | Parameterize tests | https://playwright.dev/docs/test-parameterize |
| S20 | official | Accessibility testing | https://playwright.dev/docs/accessibility-testing |
| S21 | official | Test agents | https://playwright.dev/docs/test-agents |
| S22 | official | Page API | https://playwright.dev/docs/api/class-page |
| S23 | official | LocatorAssertions API | https://playwright.dev/docs/api/class-locatorassertions |
| S24 | maintainer | create-playwright src/cli.ts | https://raw.githubusercontent.com/microsoft/create-playwright/main/src/cli.ts |
| S25 | maintainer | create-playwright src/generator.ts | https://raw.githubusercontent.com/microsoft/create-playwright/main/src/generator.ts |
| S26 | maintainer | Astro docs: Testing (Playwright) | https://docs.astro.build/en/guides/testing/ |
| S27 | community | eslint-plugin-playwright | https://github.com/playwright-community/eslint-plugin-playwright |
