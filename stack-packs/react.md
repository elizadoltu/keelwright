---
id: react
name: React
packages: [react, react-dom, "@testing-library/react", eslint-plugin-react-hooks]
major: 19
researchedAt: 2026-12-21
status: draft
---

# Stack pack: React 19

## Summary

React is the UI library: components and Hooks, rendered to the DOM by `react-dom`. This pack covers React 19, researched against 19.3.1 (14 Oct 2026, an RSC transport-protocol fix) [S4]. It builds on 19.3.0 (9 Sep 2026), which made `<ViewTransition>`, `addTransitionType` and Fragment refs stable [S1][S3]. react.dev lists 19.3 as the latest version [S2]. Component tests use React Testing Library 16 [S45][S53], and linting uses eslint-plugin-react-hooks 7 [S33][S35].

## Project structure

- **Start.** React recommends starting new apps with a framework (Next.js, React Router, Expo, TanStack Start, RedwoodSDK) [S9]. Use a build tool (Vite, Parcel, Rsbuild) only for a client-only SPA, where you add routing, data fetching and code splitting yourself [S10]. Create React App has been deprecated for new apps since 14 Feb 2025 [S11]. The framework or build-tool pack owns the entry point and routes.
- **Root.** A client-only app has one `createRoot` call [S13]. It renders `<StrictMode><App /></StrictMode>`, which is what create-vite's `src/main.tsx` does [S14][S57]. Server-rendered HTML uses `hydrateRoot`, and modals use `createPortal`, not a second root [S13].
- **Folders.** React has no opinion on folders. The legacy docs (no longer updated) suggest grouping by feature or route, or by file type, keeping tests next to the code, and nesting at most three or four levels [S61].
- **Feature layout** (bulletproof-react, a widely used reference architecture) [S60]:
  - `src/app` holds routes, providers and the router. Each feature lives in `src/features/<name>/{api,components,hooks,stores,types,utils}`. Shared code goes in `src/components`, `src/hooks`, `src/lib` and `src/utils`.
  - Features never import each other. Code flows shared → features → app, enforced with `import/no-restricted-paths` zones.
  - Import files directly; barrel files can stop Vite from tree-shaking.
- **Test helpers.** A `test-utils` module re-exports Testing Library with a custom `render` that wraps the app's providers [S46].

## Naming

- **Components** start with a capital letter (PascalCase) "or they won't work" [S19].
- **Hooks** are named `use` + a capital letter. A function that calls no Hooks should avoid the prefix [S20].
- **Events.** Handlers are named `handle` + the event (`handleClick`). Handler props are named `on` + a capital letter (`onSelect`) [S21].
- **Files** containing JSX use `.tsx` [S12]. The docs describe the common convention: a default export when a file exports one component, named exports for several [S22].
- **Keys** come from stable IDs in the data [S23].

## Testing

- **Install.** Run `npm install --save-dev @testing-library/react @testing-library/dom`, and add `@types/react @types/react-dom` for TypeScript [S45]. RTL 16.3.3 accepts React `^18.0.0 || ^19.0.0` and requires `@testing-library/dom` `^10.0.0` [S53].
- **Environment.** Tests need a DOM. Jest uses `testEnvironment: 'jsdom'` [S46]; Vitest's DOM environment is covered in the Vitest pack.
- **Cleanup.** It is automatic only when the runner injects a global `afterEach`. With Vitest `globals: false`, a setup file must call `cleanup()` in `afterEach` [S46][S47].
- **Queries.**
  - Query through `screen` [S48].
  - Use queries in this priority order: `getByRole`, `getByLabelText`, `getByPlaceholderText`, `getByText`, `getByDisplayValue`, then `getByAltText` and `getByTitle`, and `getByTestId` last [S48].
- **Interactions.**
  - Install `@testing-library/user-event` and call `userEvent.setup()` before rendering [S49][S50].
  - Prefer user-event to `fireEvent`, which only dispatches DOM events [S49].
- **Matchers.** Add jest-dom's matchers with `import '@testing-library/jest-dom/vitest'` in the setup file. jest-dom v8 needs Vitest 5 or later [S51].
- **Strict Mode.** `configure({reactStrictMode: true})` (default `false`) renders tests inside `<StrictMode>`, like the app [S47].
- **Hooks.** Test them with `renderHook`, though the docs prefer `render` in most cases [S47].
- **React 19 changes.** Import `act` from `react`, not `react-dom/test-utils`. `react-test-renderer` is deprecated; use Testing Library instead [S6].

## Linting and formatting

- **Plugin.** eslint-plugin-react-hooks 7.1.1 supports ESLint 3–10 and Node >= 18 [S35]. Install it with `npm install eslint-plugin-react-hooks --save-dev` and add it to the flat config [S34]:

  ```js
  import reactHooks from 'eslint-plugin-react-hooks';
  import { defineConfig } from 'eslint/config';

  export default defineConfig([
    reactHooks.configs.flat.recommended,
  ]);
  ```

- **`recommended` preset.** It holds 17 rules [S33]:
  - Core rules: `rules-of-hooks` and `exhaustive-deps`.
  - Compiler-powered rules: `component-hook-factories`, `config`, `error-boundaries`, `gating`, `globals`, `immutability`, `incompatible-library`, `preserve-manual-memoization`, `purity`, `refs`, `set-state-in-effect`, `set-state-in-render`, `static-components`, `unsupported-syntax` and `use-memo`.
  - The linter does not need React Compiler installed [S44].
- **`recommended-latest`.** The README describes it as "bleeding edge experimental compiler rules" [S34]. The compiler installation page points to it [S43], but the plugin reference lists every rule under `recommended` [S33]. Follow the reference.
- **Legacy config.** `.eslintrc` users switch to `plugin:react-hooks/recommended-legacy` [S8].
- **Custom Hooks.** Give `exhaustive-deps` an `additionalHooks` regex only "very sparingly" [S34].
- **Compiler violations.** A rule violation makes React Compiler skip that component [S43].
- **Test files.** Apply `testingLibrary.configs['flat/react']` from eslint-plugin-testing-library to test files [S52]. It enables, for example, `await-async-queries`, `no-container`, `no-node-access`, `no-manual-cleanup` and `no-render-in-lifecycle` [S52].
- **Oxlint instead of ESLint.** create-vite's `react-ts` template ships Oxlint with only `react/rules-of-hooks` and `react/only-export-components`. It has no ESLint and no `exhaustive-deps` [S54][S58][S59]. With the TypeScript pack's ESLint, add the plugin as above. A project that keeps Oxlint records the ESLint rows as not applied.
- **Formatting.** React has no formatter of its own.

## Security

- **HTML.** `dangerouslySetInnerHTML` with untrusted HTML risks XSS. It can't be combined with `children` [S28].
- **URLs.** Since 19.0, `javascript:` URLs are replaced with functions that throw [S3]. 19.3 integrates the Trusted Types API, so the app's Trusted Types policies work as intended [S1][S3].
- **RSC advisories.**
  - CVE-2025-55182 (CVSS 10.0) is an unauthenticated RCE in `react-server-dom-webpack`, `-parcel` and `-turbopack` 19.0, 19.1.0, 19.1.1 and 19.2.0 [S29]. It reaches apps through next, react-router, waku, @parcel/rsc, @vitejs/plugin-rsc and rwsdk [S29].
  - DoS and source-exposure CVEs affect 19.0.0–19.2.3 and were fixed in 19.0.4, 19.1.5 and 19.2.4 [S30].
  - Apps whose React code doesn't use a server are not affected [S29][S30].
- **Server Functions.** "Arguments to Server Functions are fully client-controlled": validate them and check that the user is authorized in every function [S31]. Experimental taint APIs can keep values off the client [S31].

## Performance pitfalls

- **Nested definitions.** A component defined inside another is "very slow and causes bugs" [S19][S39]. A `lazy` component declared inside another loses its state; declare it at module top level and render it inside `<Suspense>` [S27].
- **Keys.** Index keys cause subtle bugs when items reorder. `key={Math.random()}` recreates every component and DOM node [S23].
- **Effects.**
  - Derive data during render and handle events in handlers. Reset state with `key`, not an Effect [S24].
  - Synchronous `setState` in an Effect causes extra renders [S36].
  - Fetching in Effects needs race-condition cleanup; framework data fetching is preferred [S24].
- **Memoization.**
  - `memo` helps only when a component re-renders often with the same props and renders slowly [S26]. `useMemo` helps in a few cases [S25].
  - React Compiler 1.0 memoizes automatically, and "New apps should use React Compiler" [S44].
  - For new code, rely on the compiler. Keep existing `useMemo`/`useCallback` as an escape hatch, because removing them can change the compiler's output [S42].
  - create-vite leaves the compiler off because of its dev and build cost [S59].
  - Check that it works with the "Memo ✨" DevTools badge, and opt a component out with `"use no memo"` [S43].
  - `incompatible-library` flags APIs such as react-hook-form's `watch` [S41].
- **New APIs.** Split code by route [S10]. 19.2 added `<Activity mode="hidden">` and `useEffectEvent` [S8]. Strict Mode's double rendering happens in development only [S14].

## CI/CD and release

- **Build and checks.** React has no build step of its own; the framework or build tool bundles it. CI runs lint (with the react-hooks rules), typecheck and RTL tests through their packs.
- **Upgrades.**
  - `react-dom` 19.3.1 requires `react` `^19.3.1`, so upgrade both together. The upgrade guide installs with `--save-exact`, and the same applies to `@types/react` and `@types/react-dom` [S5][S6].
  - Coming from 18, run `npx codemod@latest react/19/migration-recipe` and `npx types-react-codemod@latest preset-19 ./path-to-app` [S6].
- **Compiler version.** Pin the compiler to an exact version when test coverage is thin [S44].
- **Security posts.** React publishes security advisories on its blog; RSC apps patch through their framework [S29][S30].

## Conventions

- **Clean Architecture.**
  - React components, Hooks and Server Functions form the outer (framework) layer.
  - Entities and use cases are plain TypeScript modules with no `react` import. Components reach them through props, context or custom Hooks.
  - Enforce the dependency rule with `import/no-restricted-paths` zones, as bulletproof-react does [S60].
  - A Server Function is a controller: it validates, authorizes, then calls a use case [S31].
- **Atomic Design.**
  - React is agnostic about levels [S61]. Shared atoms, molecules and organisms go in `src/components/{atoms,molecules,organisms}` and never import features.
  - Templates and pages live in routes or features [S60].
  - Pure components, per the Rules of React, make atoms reusable [S15][S17].
- **Humble Object.**
  - Components are thin views. Decisions live in plain functions, tested without React, and in custom Hooks.
  - Components get a few RTL tests by accessible role [S47][S48].
  - Effects only synchronize with external systems [S24].
  - Errors are caught by error boundaries and reported through `createRoot`'s `onCaughtError`/`onUncaughtError` [S13][S32].

## Version notes

- **Breaking in 19.0** [S6][S3]:
  - The new JSX transform is required.
  - Errors thrown in render are no longer re-thrown. They go to `window.reportError` or `console.error`, with new root options to handle them.
  - Removed:
    - `ReactDOM.render`/`hydrate` (use `createRoot`/`hydrateRoot`) and `unmountComponentAtNode` (use `root.unmount()`).
    - `findDOMNode` (use refs).
    - `propTypes` (now ignored), and `defaultProps` on function components (use default parameters).
    - String refs, legacy context, `createFactory` and `react-test-renderer/shallow`.
    - UMD builds.
  - Deprecated: `element.ref`.
  - Strict Mode now double-invokes ref callbacks.
  - TypeScript: `useRef` needs an argument; ref callbacks may not return implicitly; `ReactElement` props default to `unknown`; the global `JSX` namespace is gone (use `React.JSX`).
- **New in 19.0** [S7]: Actions, `useActionState` (replacing `useFormState`), `useFormStatus`, `useOptimistic`, `use`, `ref` as a prop, `<Context>` as a provider, ref cleanup functions, document metadata and preload APIs. `forwardRef` and `<Context.Provider>` will be deprecated.
- **19.2** [S8]: `<Activity>`, `useEffectEvent` (never listed as a dependency), `cacheSignal` (RSC only), Performance Tracks and partial pre-rendering. The default `useId` prefix becomes `_r_`.
- **19.3** [S1][S3]: `<ViewTransition>`, `addTransitionType`, `<Fragment ref>`, `browser()` with `onBrowserBailout`, Trusted Types, and a DEV warning for conditional `use()`.
- **Compatibility.**
  - React Compiler works best with React 19 [S43].
  - `@vitejs/plugin-react` 6 removed the inline `babel` option, so the compiler goes through `@rolldown/plugin-babel` [S43].

## Scaffold

### Generator

None. React is added to a project that a framework or build-tool pack creates, for example `npm create vite@latest my-app -- --template react-ts`. That template already depends on `react` and `react-dom` `^19.3.1` [S10][S55]. Then:

1. If React is missing, run `npm install --save-exact react@19.3.1 react-dom@19.3.1`. For TypeScript, also run `npm install --save-dev @types/react @types/react-dom` [S6][S12].
2. Set `"jsx"` in the tsconfig that covers `src`: `preserve` "should suffice for most applications", and create-vite uses `react-jsx` [S12][S56].
3. Wrap the root in `<StrictMode>` [S14].
4. Run `npm install eslint-plugin-react-hooks --save-dev` and add `reactHooks.configs.flat.recommended` [S34].
5. Run `npm install --save-dev @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom` [S45][S50][S51]. Then add a setup file that imports `@testing-library/jest-dom/vitest` and calls `cleanup` in `afterEach` [S46][S51].
6. Optionally enable React Compiler [S43][S44]:
   - Run `npm install -D babel-plugin-react-compiler@latest` and `npm install -D @rolldown/plugin-babel`.
   - With Vite, add `babel({ presets: [reactCompilerPreset()] })` after `react()`.

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | config | `"react-dom"` | S5, S6, S55 |
| `tsconfig.json` or `tsconfig.app.json` | config | `"jsx"` | S12, S56 |
| `eslint.config.mjs` or `eslint.config.js` or `eslint.config.ts` | config | `eslint-plugin-react-hooks` | S34 |
| `src/**/*.test.tsx` | test:unit | `@testing-library/react` | S45, S61 |

### Tasks

None. React fills no task of the contract. `dev`, `build` and `preview` come from the framework or build tool, `lint` from the linter, and `test` from the test runner [S10].

### Machine

None. React needs only Node.js and a package manager [S35][S45].

### On edit

None. React is not a formatter or linter. The react-hooks rules run through the linter's own On edit command [S34].

### CI

None beyond the check task. Lint must load the react-hooks preset, and tests need a DOM environment [S34][S46]. RSC apps keep `react-server-dom-*` on fixed releases [S30].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| REACT-01 | Call Hooks only at the top level of components and custom Hooks: never in conditions, loops, after an early return, in event handlers, in `try`/`catch`, or in callbacks passed to `useMemo`/`useReducer`/`useEffect`. | lint: eslint-plugin-react-hooks react-hooks/rules-of-hooks | S16, S33 |
| REACT-02 | List every reactive value an Effect, `useMemo` or `useCallback` reads in its dependency array; never suppress the rule; never list `useEffectEvent` functions. | lint: eslint-plugin-react-hooks react-hooks/exhaustive-deps | S8, S33 |
| REACT-03 | Apply `reactHooks.configs.flat.recommended` to all source files rather than hand-picking rules. | lint: eslint-plugin-react-hooks configs.flat.recommended | S33, S34 |
| REACT-04 | Keep render pure: no `Math.random()`, `Date.now()`, `new Date()`, `crypto.randomUUID()` or other side effects in a component or Hook body; move them to handlers, Effects or initializers. | lint: eslint-plugin-react-hooks react-hooks/purity | S17, S38 |
| REACT-05 | Never mutate props, state, Hook arguments or return values, or values already passed to JSX; create new objects and arrays. | lint: eslint-plugin-react-hooks react-hooks/immutability | S17, S40 |
| REACT-06 | Read or write `ref.current` only in event handlers and Effects, never during render. | lint: eslint-plugin-react-hooks react-hooks/refs | S37 |
| REACT-07 | Declare every component, including `lazy()` ones, at module top level; never define one inside another. | lint: eslint-plugin-react-hooks react-hooks/static-components | S19, S27, S39 |
| REACT-08 | Don't use Effects to derive state or react to events: compute during render, act in handlers, reset with `key`; no synchronous `setState` in an Effect. | lint: eslint-plugin-react-hooks react-hooks/set-state-in-effect | S24, S36 |
| REACT-09 | Name components in PascalCase and Hooks `useX` (only functions that call Hooks); name handler props `onX` and handlers `handleX`. | review | S19, S20, S21 |
| REACT-10 | Render components only through JSX, never by calling them; never pass Hooks around as values or props. | review | S18 |
| REACT-11 | Key list items with stable IDs from the data; no index keys for lists that change order; never `Math.random()` or keys generated during render. | review | S23 |
| REACT-12 | Pass only trusted, sanitized HTML to `dangerouslySetInnerHTML`; render user content as text. | review | S28 |
| REACT-13 | Treat every Server Function argument as untrusted: validate it and authorize the user inside the function. | review | S31 |
| REACT-14 | Install `react` and `react-dom` at the same exact version, and keep RSC packages off `react-server-dom-*` 19.0.0–19.2.3. | config: package.json exact `react` and `react-dom` versions | S5, S6, S29, S30 |
| REACT-15 | Wrap the root in `<StrictMode>`; one `createRoot` per app, `hydrateRoot` for server-rendered HTML, `createPortal` for modals. | review | S13, S14 |
| REACT-16 | Catch render errors with error boundaries, not `try`/`catch` around children; report them through `onCaughtError`/`onUncaughtError`. | lint: eslint-plugin-react-hooks react-hooks/error-boundaries | S13, S32, S33 |
| REACT-17 | Don't use APIs removed in 19 (`ReactDOM.render`, `hydrate`, `unmountComponentAtNode`, `findDOMNode`, `propTypes`, function `defaultProps`, string refs, legacy context, `react-dom/test-utils`, `react-test-renderer`); new code passes `ref` as a prop and renders `<Context>`, not `forwardRef` or `<Context.Provider>`. | review | S6, S7 |
| REACT-18 | Test components with Testing Library: query via `screen` by role, label or text before `getByTestId`, and interact through `userEvent.setup()` called before render. | lint: eslint-plugin-testing-library configs['flat/react'] | S48, S49, S52 |
| REACT-19 | Unmount between tests: with Vitest `globals: false`, a setup file calls `cleanup()` in `afterEach`. | config: vitest `test.setupFiles` | S46, S47 |
| REACT-20 | New code relies on React Compiler for memoization; add `memo`, `useMemo` or `useCallback` only for a measured need or an Effect dependency, and keep existing memoization. | review | S25, S26, S42, S44 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | React 19.3 | https://react.dev/blog/2026/09/09/react-19-3 |
| S2 | official | React Versions | https://react.dev/versions |
| S3 | official | React CHANGELOG.md | https://raw.githubusercontent.com/react/react/refs/heads/main/CHANGELOG.md |
| S4 | official | Release 19.3.1 | https://github.com/react/react/releases/tag/v19.3.1 |
| S5 | official | npm registry: react-dom 19.3.1 | https://registry.npmjs.org/react-dom/19.3.1 |
| S6 | official | React 19 Upgrade Guide | https://react.dev/blog/2024/04/25/react-19-upgrade-guide |
| S7 | official | React v19 | https://react.dev/blog/2024/12/05/react-19 |
| S8 | official | React 19.2 | https://react.dev/blog/2025/10/01/react-19-2 |
| S9 | official | Creating a React App | https://react.dev/learn/creating-a-react-app |
| S10 | official | Build a React app from Scratch | https://react.dev/learn/build-a-react-app-from-scratch |
| S11 | official | Sunsetting Create React App | https://react.dev/blog/2025/02/14/sunsetting-create-react-app |
| S12 | official | Using TypeScript | https://react.dev/learn/typescript |
| S13 | official | createRoot | https://react.dev/reference/react-dom/client/createRoot |
| S14 | official | `<StrictMode>` | https://react.dev/reference/react/StrictMode |
| S15 | official | Rules of React | https://react.dev/reference/rules |
| S16 | official | Rules of Hooks | https://react.dev/reference/rules/rules-of-hooks |
| S17 | official | Components and Hooks must be pure | https://react.dev/reference/rules/components-and-hooks-must-be-pure |
| S18 | official | React calls Components and Hooks | https://react.dev/reference/rules/react-calls-components-and-hooks |
| S19 | official | Your First Component | https://react.dev/learn/your-first-component |
| S20 | official | Reusing Logic with Custom Hooks | https://react.dev/learn/reusing-logic-with-custom-hooks |
| S21 | official | Responding to Events | https://react.dev/learn/responding-to-events |
| S22 | official | Importing and Exporting Components | https://react.dev/learn/importing-and-exporting-components |
| S23 | official | Rendering Lists | https://react.dev/learn/rendering-lists |
| S24 | official | You Might Not Need an Effect | https://react.dev/learn/you-might-not-need-an-effect |
| S25 | official | useMemo | https://react.dev/reference/react/useMemo |
| S26 | official | memo | https://react.dev/reference/react/memo |
| S27 | official | lazy | https://react.dev/reference/react/lazy |
| S28 | official | Common components | https://react.dev/reference/react-dom/components/common |
| S29 | official | Critical Security Vulnerability in React Server Components | https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components |
| S30 | official | Denial of Service and Source Code Exposure in React Server Components | https://react.dev/blog/2025/12/11/denial-of-service-and-source-code-exposure-in-react-server-components |
| S31 | official | 'use server' | https://react.dev/reference/rsc/use-server |
| S32 | official | Component | https://react.dev/reference/react/Component |
| S33 | official | eslint-plugin-react-hooks | https://react.dev/reference/eslint-plugin-react-hooks |
| S34 | official | eslint-plugin-react-hooks README | https://github.com/facebook/react/blob/main/packages/eslint-plugin-react-hooks/README.md |
| S35 | official | npm registry: eslint-plugin-react-hooks latest | https://registry.npmjs.org/eslint-plugin-react-hooks/latest |
| S36 | official | Lint: set-state-in-effect | https://react.dev/reference/eslint-plugin-react-hooks/lints/set-state-in-effect |
| S37 | official | Lint: refs | https://react.dev/reference/eslint-plugin-react-hooks/lints/refs |
| S38 | official | Lint: purity | https://react.dev/reference/eslint-plugin-react-hooks/lints/purity |
| S39 | official | Lint: static-components | https://react.dev/reference/eslint-plugin-react-hooks/lints/static-components |
| S40 | official | Lint: immutability | https://react.dev/reference/eslint-plugin-react-hooks/lints/immutability |
| S41 | official | Lint: incompatible-library | https://react.dev/reference/eslint-plugin-react-hooks/lints/incompatible-library |
| S42 | official | React Compiler: Introduction | https://react.dev/learn/react-compiler/introduction |
| S43 | official | React Compiler: Installation | https://react.dev/learn/react-compiler/installation |
| S44 | official | React Compiler v1.0 | https://react.dev/blog/2025/10/07/react-compiler-1 |
| S45 | official | React Testing Library | https://testing-library.com/docs/react-testing-library/intro |
| S46 | official | React Testing Library: Setup | https://testing-library.com/docs/react-testing-library/setup |
| S47 | official | React Testing Library: API | https://testing-library.com/docs/react-testing-library/api |
| S48 | official | About Queries | https://testing-library.com/docs/queries/about |
| S49 | maintainer | user-event: Introduction | https://testing-library.com/docs/user-event/intro |
| S50 | maintainer | user-event: Installation | https://testing-library.com/docs/user-event/install |
| S51 | maintainer | testing-library/jest-dom README | https://github.com/testing-library/jest-dom |
| S52 | maintainer | eslint-plugin-testing-library README | https://github.com/testing-library/eslint-plugin-testing-library |
| S53 | official | npm registry: @testing-library/react latest | https://registry.npmjs.org/@testing-library/react/latest |
| S54 | maintainer | create-vite template-react-ts | https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts |
| S55 | maintainer | create-vite template-react-ts package.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/package.json |
| S56 | maintainer | create-vite template-react-ts tsconfig.app.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/tsconfig.app.json |
| S57 | maintainer | create-vite template-react-ts src/main.tsx | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/src/main.tsx |
| S58 | maintainer | create-vite template-react-ts _oxlintrc.json | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/_oxlintrc.json |
| S59 | maintainer | create-vite template-react-ts README | https://raw.githubusercontent.com/vitejs/vite/main/packages/create-vite/template-react-ts/README.md |
| S60 | reference-project | bulletproof-react: Project Structure | https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md |
| S61 | official | File Structure (legacy React docs) | https://legacy.reactjs.org/docs/faq-structure.html |
