---
id: tailwind
name: Tailwind CSS
packages: [tailwindcss, "@tailwindcss/*"]
major: 4
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Tailwind CSS 4

## Summary

Tailwind CSS is a utility-first CSS framework. You style elements with single-purpose classes in markup, and Tailwind generates CSS only for the class names it finds in your source files [S1][S2]. This pack covers Tailwind CSS 4, researched at 4.3.5 (released 2026-11-06) [S21][S22]. Version 4 moved configuration into CSS (`@theme`, `@source`, `@utility`, `@custom-variant`), ships first-party Vite, PostCSS and CLI integrations, and targets Safari 16.4+, Chrome 111+ and Firefox 128+ [S3][S4][S5].

## Project structure

- **One CSS entry point** that starts with `@import "tailwindcss";` [S3][S7]. The official guides put it at `src/style.css` (Vite), `app/globals.css` (Next.js), `src/styles/global.css` (Astro), `app/assets/css/main.css` (Nuxt), `src/styles.css` (Angular) or `src/app.css` (SvelteKit) [S7][S10][S11][S12][S13][S14].
- **Build integration**, one per project:
  - Vite and Vite-based frameworks (SvelteKit, React Router, Nuxt, SolidJS, Laravel, Astro): `tailwindcss` and `@tailwindcss/vite`, with `tailwindcss()` in the Vite `plugins` [S7][S11][S12][S14]. Astro and Nuxt register it under `vite.plugins` in `astro.config.mjs` and `nuxt.config.ts` [S11][S12].
  - PostCSS (Next.js, Angular): `tailwindcss`, `@tailwindcss/postcss` and `postcss`, with `"@tailwindcss/postcss": {}` in `postcss.config.mjs`, or in `.postcssrc.json` for Angular [S8][S10][S13].
  - No bundler: `@tailwindcss/cli` [S9]. webpack has `@tailwindcss/webpack` (4.2) and Next.js has `@tailwindcss/turbopack` (4.3.4) [S6][S21].
- **No `tailwind.config.js`.** Design tokens live in `@theme` blocks [S5][S16]. A JavaScript config loads only through `@config`, which exists for v3 compatibility [S3][S17].
- **Shared tokens in their own file**, e.g. `packages/brand/theme.css`, imported after `tailwindcss` in each app [S16].
- **Source detection is automatic.** Tailwind skips `.gitignore`d files, `node_modules`, binaries, CSS files and lockfiles. `@source "…"` adds a path, `@source not "…"` excludes one, and `@import "tailwindcss" source("../src")` sets the base path [S2].

## Naming

- **Theme namespaces decide utility names**: `--color-*` → `bg-*`/`text-*`, `--font-*` → `font-*`, `--text-*` → font sizes, `--breakpoint-*` → `sm:*`, `--container-*` → `@sm:*`, plus `--spacing-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--animate-*` [S16]. Name tokens inside those namespaces (`--color-brand-500`).
- **`@theme` or `:root`**: "Use `@theme` when you want a design token to map directly to a utility class, and use `:root` for defining regular CSS variables that shouldn't have corresponding utility classes" [S16]. Theme variables must be top level, not nested in selectors or media queries [S16]. Use `@theme inline` when a theme variable references another variable [S16][S29].
- **Custom utilities** use `@utility name { … }`. Functional ones resolve their argument with `--value()`, e.g. `@utility tab-* { tab-size: --value(integer); }` [S18]. **Custom variants** use `@custom-variant name (selector);` [S17][S18].
- **v4 spellings**: important goes last (`bg-red-500!`), CSS-variable values use parentheses (`bg-(--brand-color)`), a prefix reads like a variant (`tw:flex`), and stacked variants apply left to right (`*:first:pt-0`) [S3].

## Testing

Tailwind outputs CSS, so test at the right level:

- **Class detection** breaks silently: a class built by interpolation is never generated [S2]. Catch it with lint (TAILWIND-04), not tests.
- **Class-choice logic** (variant → class string maps) belongs in plain objects or functions that unit tests can check without rendering [S2].
- **Visual regression**: Playwright's `await expect(page).toHaveScreenshot()` with `npx playwright test --update-snapshots` for baselines. "For consistent screenshots, run tests in the same environment where the baseline screenshots were generated" [S27].
- **Browsers**: v4 depends on modern features, and some utilities (`field-sizing: content`, `@starting-style`) have narrower support [S4]. Test in every browser you target.

## Linting and formatting

- **Prettier**: the official `prettier-plugin-tailwindcss` sorts classes into Tailwind's recommended order and removes duplicate classes and extra whitespace [S20][S23]. For v4 set `tailwindStylesheet` to the CSS entry (resolved relative to the Prettier config). Use `tailwindFunctions` (e.g. `["clsx"]`) and `tailwindAttributes` for class strings elsewhere. The plugin "_must_ be loaded last" in `plugins` [S23].
- **Editor**: Tailwind CSS IntelliSense (`bradlc.vscode-tailwindcss`) provides autocomplete, hover previews and linting [S20][S24]. Its checks include `tailwindCSS.lint.cssConflict`, `invalidApply`, `recommendedVariantOrder` and `suggestCanonicalClasses`. Map `"*.css": "tailwindcss"` in `files.associations` so `@theme` and `@utility` aren't flagged [S24]. It has no CLI, so it can't run in CI [S24].
- **ESLint**: Tailwind ships no ESLint plugin [S20]. The community `eslint-plugin-better-tailwindcss` (ESLint and Oxlint) fills the gap. Set `settings["better-tailwindcss"].entryPoint` to the CSS entry for v4 [S26]. Its recommended config includes the correctness rules `no-unknown-classes`, `no-conflicting-classes` and `no-concatenated-classes`, and stylistic rules such as `no-deprecated-classes`, `enforce-canonical-classes` and `enforce-consistent-class-order` [S25]. Its class-order and line-wrapping rules also rewrite class strings, so turn them off when Prettier's plugin owns formatting [S23][S25].

## Security

- **No Play CDN in production.** "The Play CDN is designed for development purposes only, and is not intended for production" [S15]. It also runs a third-party script in the page.
- **No user input in class names.** Detection needs complete literals [S2]. Values from a database or API go into inline styles or CSS variables (`style={{ "--bg-color": value }}` with `bg-(--bg-color)`) [S1]. Validate them before writing them into `style`.
- **Secrets stay out of scanned files.** Tailwind reads every non-ignored file as plain text [S2]. Since 4.2.3, `.env` and `.env.*` are ignored by default [S21]. Keep other secret files in `.gitignore`.
- **Trusted sources only.** Packages added with `@source` or `@import` become part of your CSS output [S2].

## Performance pitfalls

- **Dynamic class names** (`` `bg-${color}-600` ``) produce no CSS. Map props to complete class strings in a lookup object [S2].
- **CSS modules and component `<style>` blocks** are processed separately: "if you have 50 CSS modules in a project, Tailwind needs to run 50 separate times" [S4]. Use utilities in markup. Where a stylesheet is unavoidable, use `var(--color-*)`, which lets Tailwind skip the file, or `@reference "../app.css"` before `@apply` [S4][S17].
- **Over-scanning**: exclude large class-free directories with `@source not`. Use `source(none)` with explicit `@source` paths when you build several stylesheets [S2].
- **Safelists**: `@source inline("…")` brace-expands, so a short pattern can generate many classes [S2].
- **Preprocessors**: Sass, Less and Stylus are unsupported. "Think of Tailwind CSS itself as your preprocessor" [S4].
- **Vite plugin over PostCSS** where available: "you'll get even better performance using the Vite plugin" [S5][S3].
- **`@theme static`** emits every variable instead of only used ones. Use it only when runtime code needs them all [S16].

## CI/CD and release

- CSS compiles inside the app's own build (Vite, Next.js, Astro). There is no purge step, because output contains only detected classes [S2][S7][S8].
- `prettier --check` and ESLint run Tailwind's checks through their plugins [S23][S25].
- Run Playwright visual tests in a pinned environment [S27].
- Upgrade with `npx @tailwindcss/upgrade` on a new branch (Node.js 20+). Since 4.1.5 it also upgrades between v4 versions [S3][S21]. Upgrade `tailwindcss` and the `@tailwindcss/*` packages together, as the release notes do [S6].

## Conventions

- **Clean Architecture**: Tailwind is presentation only and lives in the UI layer. Domain and application code never import class strings or tokens. Outer code passes semantic props (`variant="danger"`), and the component maps them to classes [S1].
- **Atomic Design**: *tokens* are `@theme` variables in a shared `theme.css` [S16]. *Atoms* (Button, Input) own their utilities and expose styling props instead of accepting arbitrary classes [S1]. *Molecules* and *organisms* compose atoms and add layout utilities (`flex`, `grid`, `gap-*`). Duplication is solved with components or partials [S1]. Where a `className` prop must be merged, `tailwind-merge` resolves conflicts [S28].
- **Humble Object**: class-choice logic (variant and state → class string) lives in constant objects or pure functions that unit tests can check. The component stays a thin shell that applies the result [S2]. JavaScript reads theme values through `var(--…)` or `getComputedStyle`, not a resolved config [S16][S3].

## Version notes

Breaking changes from v3 [S3]:

- `@tailwind` directives → `@import "tailwindcss"`. The PostCSS plugin and CLI moved to `@tailwindcss/postcss` and `@tailwindcss/cli`. `postcss-import` and `autoprefixer` are no longer needed.
- JavaScript config is not auto-detected (use `@config`), and `corePlugins`, `safelist` and `separator` are gone (use `@source inline()`). `resolveConfig` is removed, and `theme()` is deprecated in favour of CSS variables [S17].
- `@layer utilities` and `@layer components` classes → `@utility`.
- Removed: `*-opacity-*` (use `/50`), `flex-shrink-*`, `flex-grow-*`, `overflow-ellipsis`, `decoration-slice` and `decoration-clone`. Renamed: `shadow-sm`→`shadow-xs`, `shadow`→`shadow-sm` (likewise `drop-shadow`, `blur`, `backdrop-blur`, `rounded`), `outline-none`→`outline-hidden`, `ring`→`ring-3`.
- New defaults: border, divide and ring colors are `currentColor`, rings are 1px, placeholders are 50% of the text color, buttons use `cursor: default`, and the `hidden` attribute beats display utilities. `space-*`/`divide-*` use `:not(:last-child)`, so prefer `gap`. `hover:` applies only under `(hover: hover)`. `transform-none` no longer resets `scale`. Arbitrary grid values use `_`, not `,`.
- Vue, Svelte, Astro `<style>` blocks and CSS modules need `@reference` before `@apply` [S3][S4].

Minor releases: 4.1 added `@source not` and `@source inline()` and ignores `node_modules` by default [S21]. 4.2 added `@tailwindcss/webpack`, the `mauve`, `olive`, `mist` and `taupe` palettes and logical utilities, and deprecated `start-*`/`end-*` for `inset-s-*`/`inset-e-*` [S6][S21]. 4.3 added `scrollbar-*`, `zoom-*`, `tab-*`, `@container-size`, stacked and compound `@variant`, and `--default()`, and made `--value()` mandatory in functional `@utility` [S6][S21]. 4.3.1 emits `0` and `var(--spacing)` for spacing utilities. 4.3.4 added `@tailwindcss/turbopack`. 4.3.5 contains only fixes [S21].

Dark mode follows `prefers-color-scheme` unless you add `@custom-variant dark (&:where(.dark, .dark *));` [S19]. `tailwind-merge` 3 supports Tailwind 4.0–4.3. Use 2.6.0 for v3 [S28]. shadcn/ui maps its variables with `@theme inline` and replaced `tailwindcss-animate` with `tw-animate-css` [S29].

## Scaffold

### Generator

None. Tailwind is added to an app that the framework's generator created. The scaffold installs the integration that matches the bundler, then registers it:

- Vite-based apps: `npm install tailwindcss @tailwindcss/vite`, then add `tailwindcss()` (imported from `@tailwindcss/vite`) to `plugins` in `vite.config.ts`, or to `vite.plugins` in `astro.config.mjs` or `nuxt.config.ts` [S7][S11][S12][S14].
- Next.js: `npm install tailwindcss @tailwindcss/postcss postcss`, with `postcss.config.mjs` [S10][S8]. Angular uses the same packages with `--force` and `.postcssrc.json` [S13].
- Write the CSS entry with `@import "tailwindcss";` and import it from the app's root layout or HTML [S7][S10].
- Pin `tailwindcss` and every `@tailwindcss/*` package to the resolved version [S6][S22].
- Tooling: `npm install -D prettier prettier-plugin-tailwindcss` [S23] and `npm i -D eslint-plugin-better-tailwindcss` [S25]. Configure both as in the Files table [S23][S26].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `src/**/*.css` or `app/**/*.css` or `resources/**/*.css` | config | `@import "tailwindcss"` | S7, S10, S11, S12, S13, S14 |
| `vite.config.*` or `astro.config.*` or `nuxt.config.*` or `postcss.config.*` or `.postcssrc.json` | config | `@tailwindcss/` | S7, S8, S11, S12, S13 |
| `package.json` | config | `"tailwindcss"` | S7, S8 |
| `.prettierrc` or `.prettierrc.json` or `prettier.config.js` or `prettier.config.mjs` | config | `prettier-plugin-tailwindcss` | S23 |
| `.prettierrc` or `.prettierrc.json` or `prettier.config.js` or `prettier.config.mjs` | config | `tailwindStylesheet` | S23 |
| `eslint.config.js` or `eslint.config.mjs` or `eslint.config.ts` | config | `eslint-plugin-better-tailwindcss` | S26 |
| `eslint.config.js` or `eslint.config.mjs` or `eslint.config.ts` | config | `entryPoint` | S26 |

### Tasks

None. Tailwind compiles inside the framework's `dev` and `build` tasks [S7][S8]. Its format and lint checks run inside the formatter's and linter's tasks through their plugins [S23][S26].

### Machine

None. Tailwind needs only Node.js, and the upgrade tool requires Node.js 20 or higher [S3].

### On edit

None. Class sorting runs in the formatter's own On edit command (Prettier with `prettier-plugin-tailwindcss`), and Tailwind lint runs in the linter's (ESLint with `eslint-plugin-better-tailwindcss`) [S23][S26].

### CI

None beyond `check` and the app's build. Tailwind compiles during the build, so build errors such as a failing `@apply` show up there [S21]. Visual tests need baselines generated in the CI environment [S27].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| TAILWIND-01 | The CSS entry point starts with `@import "tailwindcss";`. Never use `@tailwind base/components/utilities`. | review | S3, S7 |
| TAILWIND-02 | Integrate with `@tailwindcss/vite` in Vite-based apps and `@tailwindcss/postcss` otherwise. Do not add `autoprefixer` or `postcss-import`. | config: vite.config `plugins: [tailwindcss()]` / postcss.config.mjs `"@tailwindcss/postcss": {}` | S3, S5, S7, S8 |
| TAILWIND-03 | Define design tokens in top-level `@theme` blocks, in a shared CSS file when several apps use them. Do not create `tailwind.config.js`. Use `@config` only for an unmigrated v3 config. | review | S3, S16, S17 |
| TAILWIND-04 | Write complete, literal class names. Never build them by concatenation or interpolation. Map props to full class strings in a lookup object. | lint: eslint-plugin-better-tailwindcss better-tailwindcss/no-concatenated-classes | S2, S25 |
| TAILWIND-05 | Do not use removed or deprecated classes (`*-opacity-*`, `flex-grow-*`, `flex-shrink-*`, `overflow-ellipsis`, `start-*`/`end-*`, a leading `!`, `bg-[--var]`). Use their v4 replacements. | lint: eslint-plugin-better-tailwindcss better-tailwindcss/no-deprecated-classes | S3, S6, S25 |
| TAILWIND-06 | Never put two classes that set the same CSS property on one element. Choose one conditionally. | lint: eslint-plugin-better-tailwindcss better-tailwindcss/no-conflicting-classes | S1, S24, S25 |
| TAILWIND-07 | Every class is a Tailwind utility or a custom `@utility`. Tailwind silently discards tokens that match no utility. | lint: eslint-plugin-better-tailwindcss better-tailwindcss/no-unknown-classes | S2, S25 |
| TAILWIND-08 | Sort classes with `prettier-plugin-tailwindcss`, with `tailwindStylesheet` set to the CSS entry and the plugin listed last in `plugins`. | format: prettier-plugin-tailwindcss tailwindStylesheet | S20, S23 |
| TAILWIND-09 | Declare custom utilities with `@utility`, and functional ones with `--value()`. Never add classes in `@layer utilities`. | review | S3, S18, S21 |
| TAILWIND-10 | Remove duplication with loops, components or partials. Components expose styling props instead of accepting class overrides. Merge a `className` prop only with `tailwind-merge`. | review | S1, S28 |
| TAILWIND-11 | Avoid CSS modules and component `<style>` blocks. Where one is unavoidable, use `var(--…)` or `@reference` the main stylesheet before `@apply`. Never `@import "tailwindcss"` there. | review | S4, S17 |
| TAILWIND-12 | Do not use Sass, Less or Stylus. Use native CSS variables, nesting and `color-mix()`. | review | S3, S4 |
| TAILWIND-13 | Pass runtime values (from users, APIs, databases) through inline CSS variables (`--x` with `bg-(--x)`), never inside class names. Validate them first. | review | S1, S2 |
| TAILWIND-14 | Do not ship the Play CDN (`@tailwindcss/browser`) in production. | review | S15 |
| TAILWIND-15 | Use arbitrary values (`[...]`) only for one-offs. Repeated values become `@theme` tokens. | review | S1, S16, S18 |
| TAILWIND-16 | Read theme values in JavaScript through `var(--…)` or `getComputedStyle`. Never use `resolveConfig` or a JavaScript config at runtime. | review | S3, S16 |
| TAILWIND-17 | Enable class-based dark mode only with `@custom-variant dark (…)`, and set the class in an inline `head` script to avoid a flash. | review | S19 |
| TAILWIND-18 | Keep `tailwindcss` and all `@tailwindcss/*` packages on the same exact version. Upgrade with `npx @tailwindcss/upgrade` on a branch. | review | S3, S6, S21 |
| TAILWIND-19 | Use the canonical form of a class (e.g. `print:flex`, not `[@media_print]:[display:flex]`). | lint: eslint-plugin-better-tailwindcss better-tailwindcss/enforce-canonical-classes | S24, S25 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Styling with utility classes | https://tailwindcss.com/docs/styling-with-utility-classes |
| S2 | official | Detecting classes in source files | https://tailwindcss.com/docs/detecting-classes-in-source-files |
| S3 | official | Upgrade guide | https://tailwindcss.com/docs/upgrade-guide |
| S4 | official | Compatibility | https://tailwindcss.com/docs/compatibility |
| S5 | official | Tailwind CSS v4.0 | https://tailwindcss.com/blog/tailwindcss-v4 |
| S6 | official | Tailwind CSS v4.3: Scrollbars, new colors, and more | https://tailwindcss.com/blog/tailwindcss-v4-3 |
| S7 | official | Installing Tailwind CSS with Vite | https://tailwindcss.com/docs/installation/using-vite |
| S8 | official | Installing Tailwind CSS with PostCSS | https://tailwindcss.com/docs/installation/using-postcss |
| S9 | official | Tailwind CLI | https://tailwindcss.com/docs/installation/tailwind-cli |
| S10 | official | Install Tailwind CSS with Next.js | https://tailwindcss.com/docs/installation/framework-guides/nextjs |
| S11 | official | Install Tailwind CSS with Astro | https://tailwindcss.com/docs/installation/framework-guides/astro |
| S12 | official | Install Tailwind CSS with Nuxt | https://tailwindcss.com/docs/installation/framework-guides/nuxt |
| S13 | official | Install Tailwind CSS with Angular | https://tailwindcss.com/docs/installation/framework-guides/angular |
| S14 | official | Install Tailwind CSS with SvelteKit | https://tailwindcss.com/docs/installation/framework-guides/sveltekit |
| S15 | official | Play CDN | https://tailwindcss.com/docs/installation/play-cdn |
| S16 | official | Theme variables | https://tailwindcss.com/docs/theme |
| S17 | official | Functions and directives | https://tailwindcss.com/docs/functions-and-directives |
| S18 | official | Adding custom styles | https://tailwindcss.com/docs/adding-custom-styles |
| S19 | official | Dark mode | https://tailwindcss.com/docs/dark-mode |
| S20 | official | Editor setup | https://tailwindcss.com/docs/editor-setup |
| S21 | official | tailwindcss CHANGELOG | https://raw.githubusercontent.com/tailwindlabs/tailwindcss/refs/heads/main/CHANGELOG.md |
| S22 | official | tailwindcss releases | https://github.com/tailwindlabs/tailwindcss/releases |
| S23 | maintainer | prettier-plugin-tailwindcss README | https://github.com/tailwindlabs/prettier-plugin-tailwindcss |
| S24 | maintainer | Tailwind CSS IntelliSense README | https://github.com/tailwindlabs/tailwindcss-intellisense/blob/main/packages/vscode-tailwindcss/README.md |
| S25 | community | eslint-plugin-better-tailwindcss README | https://github.com/schoero/eslint-plugin-better-tailwindcss |
| S26 | community | eslint-plugin-better-tailwindcss: JSX parser (flat config) | https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/main/docs/parsers/jsx.md |
| S27 | maintainer | Playwright: Visual comparisons | https://playwright.dev/docs/test-snapshots |
| S28 | reference-project | tailwind-merge README (widely used class-merging library that tracks Tailwind versions) | https://github.com/dcastil/tailwind-merge |
| S29 | reference-project | shadcn/ui: Tailwind v4 (widely used component collection built on Tailwind 4) | https://ui.shadcn.com/docs/tailwind-v4 |
