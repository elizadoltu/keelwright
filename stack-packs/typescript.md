---
id: typescript
name: TypeScript with ESLint and Prettier
packages: [typescript, typescript-eslint, eslint, prettier]
major: 7
researchedAt: 2026-12-20
status: draft
---

# Stack pack: TypeScript with ESLint and Prettier 7

## Summary

TypeScript adds static types to JavaScript. In this pack, `tsc` type-checks the code (and emits it when no bundler does), ESLint with typescript-eslint catches bugs the compiler allows, and Prettier owns all formatting. The researched version is TypeScript 7.1.2. TypeScript 7.1 was released on 17 Dec 2026 as "officially stable", and the 7.x compiler is a native port [S2][S11]. 7.1 adds a programmatic API, but it is a new API, unlike 6.0's. typescript-eslint 8.76.0 still requires the TypeScript 6 API, so the two compilers are installed side by side [S1][S2][S13][S17]. The other versions are ESLint 10.17.0 and Prettier 3.10.3 [S30][S39].

## Project structure

- `tsconfig.json` sits at the project root. 7.x changed two defaults that affect layout [S2]:
  - `rootDir` defaults to `./`, so a project that emits from `src/` sets `"rootDir": "./src"`.
  - `types` defaults to `[]`, so global declaration packages must be listed, e.g. `"types": ["node"]`.
- Emitted output goes to `outDir` (e.g. `dist`). Libraries use `"rootDir": "src"` and `"outDir": "dist"` [S4].
- Large codebases split into `composite` projects linked by `references`, built with `tsc -b`. `composite` requires every implementation file to match `include` or `files` [S6].
- `eslint.config.mjs` (flat config) sits at the root. ESLint 10 looks for the config from each linted file's directory upwards, so a package can have its own config [S27][S29]. `eslint.config.ts` needs `jiti` 2.2.0 or later [S29].
- `.prettierrc` (even `{}`) and `.prettierignore` sit at the root. Prettier also follows `.gitignore` in the directory it runs from [S31][S34].

## Naming

- Sources are `.ts` (`.tsx` with JSX), and `.mts`/`.cts` force ESM/CJS. In bundler projects, don't set `"type": "module"` or use `.mts` "for now" [S4].
- Write type-only imports as `import type { X }`. Under `verbatimModuleSyntax`, imports with `type` are dropped and all others are kept [S8].
- Relative imports carry the runtime extension (`./utils.js`); that form works in both Node.js and bundlers [S4].
- Type test files end in `.test-d.ts` [S37].

## Testing

- The compiler is the first test layer: `tsc --noEmit` when a bundler or another tool emits the JavaScript [S5].
- Runtime tests belong to the test runner's pack. Exported generic and utility types can be tested with `expectTypeOf` or `assertType` in `*.test-d.ts` files, run by `vitest --typecheck`, which calls `tsc --noEmit` [S37].
- Assert that code must not compile with `// @ts-expect-error <reason>`. `ban-ts-comment` allows it only with a description of at least 3 characters (10 in `strict`), and it reports `@ts-ignore` and `@ts-nocheck` [S22]. A typo also satisfies `@ts-expect-error`, so also include type test files in `test.include`, where a typo fails at runtime [S37].

## Linting and formatting

**ESLint with typescript-eslint.** Install `eslint @eslint/js typescript-eslint` and write a flat config [S14]. Typed linting is "strongly" recommended [S15]. `recommendedTypeChecked` contains all of `recommended` [S16]. `tsconfigRootDir: import.meta.dirname` pins where tsconfigs resolve [S17]. `globalIgnores` excludes build output; `node_modules` and `.git` are ignored by default [S28]:

```js
// eslint.config.mjs
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier/flat';

export default defineConfig([
  globalIgnores(['dist/', 'coverage/']),
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: { '@typescript-eslint/switch-exhaustiveness-check': 'error' },
  },
  { files: ['**/*.{js,mjs}'], extends: [tseslint.configs.disableTypeChecked] },
  eslintConfigPrettier,
]);
```

- `strict` and `strict-type-checked` are not semver-stable. Extend them only "if a nontrivial percentage" of the team is highly proficient in TypeScript [S16].
- Key type-aware rules are `no-floating-promises` and `no-misused-promises` (in `recommended-type-checked`) [S19][S20]. `switch-exhaustiveness-check` is in no shared config, so enable it explicitly [S24]. Also key: `no-explicit-any` with the `no-unsafe-*` family [S21], and `ban-ts-comment` [S22].
- Don't add `consistent-type-imports` on top of `verbatimModuleSyntax`: the docs say the two can give conflicting or duplicate reports [S23].

**Prettier.** Install it with `--save-exact`, because "even a patch release" can change formatting [S31]. Format with `prettier . --write` and check with `prettier . --check` [S31]. Change options only in the config file [S35].

ESLint must not format: typescript-eslint recommends "against using ESLint for formatting" [S25]. Put `eslint-config-prettier/flat` after every other config [S36]. `eslint-plugin-prettier` is "generally not recommended" because it is noisy in editors, slower and "one layer of indirection where things may break" [S33]. `npx eslint-config-prettier path/to/main.js` finds conflicting rules [S36]. In a pre-commit hook, lint-staged runs ESLint before `prettier --write --ignore-unknown` [S31].

## Security

- `strict` is on by default; keep it [S2][S3]. Future versions "may introduce additional stricter checking" under it [S3].
- `any` is "a dangerous escape hatch". Use `unknown` and narrow it for untrusted input such as JSON, request bodies and environment values [S21]. The `no-unsafe-*` rules flag `any` that leaks into calls, assignments, member access and returns [S21].
- A floating promise swallows its rejection, including a failed auth or validation check. `no-floating-promises` and `no-misused-promises` catch it [S19][S20].
- `noUncheckedSideEffectImports` defaults to `true`, so a mistyped `import "./polyfill"` is an error [S2]. `noUncheckedIndexedAccess` adds `undefined` to index-signature reads such as `env.NODE_ENV`. Enable it where code reads maps of external data [S10].
- Type-only syntax is erased from the output [S7][S8], so a type annotation never validates data. Parse external input at the boundary (see Conventions).
- Content mappers are external code, run with `tsc --runExternalCode` [S1]. typescript-eslint's `runExternalCode` defaults to `false` [S17]. Leave both off unless the project uses content mappers.

## Performance pitfalls

- `--checkers` sets the number of type-checking workers (default 4). Varying it "may surface order-dependent results". `--builders` sets how many referenced projects build in parallel, and `--singleThreaded` turns parallelism off [S2].
- 7.1 is up to 2.2× faster than 7.0 and halves memory on some projects [S1].
- Typed linting still runs on the TypeScript 6 API. It is negligible for small projects, but "for large projects, it can take longer" [S15].
- ESLint `--cache` doesn't track dependencies between files, so type-aware rules "can report stale results". `--concurrency auto` spreads linting over threads [S26].
- `skipLibCheck` saves time "at the expense of type-system accuracy" [S9].
- Running Prettier through ESLint is slower than running it directly [S33]. `prettier --cache` skips unchanged files [S32].

## CI/CD and release

Run these as separate steps so each failure is easy to read:

1. `tsc --noEmit`, or `tsc -b` with project references, which acts as if `noEmitOnError` were on [S5][S6].
2. `eslint . --max-warnings 0 --report-unused-disable-directives-severity error`, without `--cache`. Exit code 1 means lint errors and 2 means a configuration error [S26].
3. `prettier . --check`. Exit code 1 means unformatted files [S31][S32].
4. The test runner, with `vitest --typecheck` where type tests exist [S37].

Libraries emit declarations (`"declaration": true`) and set `target` to the lowest version they support. They ship `sourceMap`/`declarationMap` only if they also ship the `.ts` sources [S4].

## Conventions

- **Clean Architecture.** Give each layer (`domain`, `application`, `infrastructure`) its own `composite` project. Each project's `references` lists only the inner layers it may use. `tsc -b` builds them in order, and imports load the referenced project's `.d.ts` output [S6]. The docs don't say an import from an unreferenced project fails, so the import direction is still checked in review. Domain types are plain `interface`/`type` declarations with no framework imports. Ports are interfaces in the inner layer, implemented in the outer one.
- **Atomic Design.** Not applicable. TypeScript has no component model; component levels belong to the UI framework's pack.
- **Humble Object.** HTTP handlers, CLI entry points and adapters stay thin. They parse `unknown` input into domain types [S21] and call pure, fully typed functions, which are unit-tested without I/O. `erasableSyntaxOnly` rules out `enum`, runtime namespaces, parameter properties and `import =`, so the same modules run under Node.js type stripping [S7].

## Version notes

- **7.1 (17 Dec 2026)** [S1]:
  - Adds the API entry points `typescript/sync`, `typescript/async`, `typescript/fs` and `typescript/ast`. The API does not load a `tsconfig.json`.
  - Adds content mappers (`contentMappers`) for Vue, Svelte, Astro, MDX and CSS Modules, a stable `es2026` target/lib, import attributes in ambient modules, and `--disableDynamicImportExtensionRewriting`.
  - Behaviour changes: DOM `lib.d.ts` updates, and stricter checks on distributive conditional types ("'B' is only assignable to the non-distributed 'A'").
- **7.0 defaults** [S2]: `strict: true`, `module: esnext`, `target` = the stable version before `esnext`, `noUncheckedSideEffectImports: true`, `libReplacement: false`, `stableTypeOrdering: true` (cannot be turned off), `rootDir: ./` and `types: []`.
- **Hard errors since 7.0** [S2]:
  - `target: es5` and `downlevelIteration`.
  - `moduleResolution` `node`/`node10`/`classic` (use `nodenext` or `bundler`), and `module` `amd`/`umd`/`systemjs`/`none`.
  - `baseUrl` (make `paths` relative to the project root).
  - `esModuleInterop`, `allowSyntheticDefaultImports` or `alwaysStrict` set to `false`.
  - The `module` keyword for namespaces, and `asserts` on imports (use `with`).
  - File paths on the command line next to a `tsconfig.json` need `--ignoreConfig`.
- **typescript-eslint and TS 7.** typescript-eslint 8.76.0 declares `typescript >=4.8.4 <6.1.0` and ESLint `^8.57.0 || ^9.0.0 || ^10.0.0` [S13][S38]. TypeScript's official answer is side-by-side aliases: `"typescript": "npm:@typescript/typescript6@^6.0.2"` re-exports the 6.0 API and provides only `tsc6`, and `"@typescript/native": "npm:typescript@…"` provides 7.x's `tsc` [S2][S12].
  - The parser's `projectService.EXPERIMENTAL_backend: 'tsgo'` uses TS 7.1. It is experimental, still needs TypeScript 6 installed, and doesn't support `allowDefaultProject` or `defaultProject` [S17]. The maintainers don't expect this first, IPC-based version to be significantly faster than TS 6 [S18].
  - The tracking issue for TS 7 support is still open [S18].
  - The `typescript` entry in `package.json` therefore holds 6.0.2; the resolved 7.1.2 lives under `@typescript/native`.
- **ESLint 10** [S29][S30]:
  - Removes eslintrc and needs Node.js `^20.19.0 || ^22.13.0 || >=24`.
  - Looks up the config from each linted file's directory.
  - Adds `no-unassigned-vars`, `no-useless-assignment` and `preserve-caught-error` to `eslint:recommended`.
  - `npx codemod @eslint/v9-to-v10` migrates.
- **Editors.** In VS Code, the `TypeScriptTeam.native-preview` extension runs the TS 7 language server [S1][S2].

## Scaffold

### Generator

None. TypeScript, ESLint and Prettier are added to an app the framework's generator created, or to an empty Node.js project.

1. Install the tools pinned, with TypeScript 6 as `typescript` for typescript-eslint and TypeScript 7 as `@typescript/native` [S2][S14][S17][S31][S36]: `npm install --save-dev --save-exact typescript@npm:@typescript/typescript6@6.0.2 @typescript/native@npm:typescript@7.1.2 eslint@10.17.0 @eslint/js typescript-eslint@8.76.0 eslint-config-prettier prettier@3.10.3`
2. Write `tsconfig.json` with the module settings for the project kind (TYPESCRIPT-04) and `"strict": true`, `"verbatimModuleSyntax": true` and an explicit `types` list [S2][S4].
3. Write the `eslint.config.mjs` shown under Linting and formatting [S14][S17][S36].
4. Write `.prettierrc` as `{}` and `.prettierignore` listing build output and `coverage` [S31].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `tsconfig.json` | config | `"strict": true` | S2, S3 |
| `package.json` | config | `"typescript": "npm:@typescript/typescript6@` | S2, S13 |
| `package.json` | config | `"@typescript/native": "npm:typescript@` | S2, S17 |
| `eslint.config.mjs` or `eslint.config.js` or `eslint.config.ts` | config | `projectService` | S15, S27 |
| `eslint.config.mjs` or `eslint.config.js` or `eslint.config.ts` | config | `eslint-config-prettier` | S36 |
| `.prettierrc` or `.prettierrc.json` or `prettier.config.mjs` or `prettier.config.js` | config | — | S31 |
| `.prettierignore` | config | — | S31, S34 |

### Tasks

| Task | Command | Sources |
|---|---|---|
| typecheck | `tsc --noEmit` | S2, S5 |
| lint | `eslint . --max-warnings 0` | S14, S26 |
| format | `prettier . --write` | S31 |
| format:check | `prettier . --check` | S31 |

### Machine

None. Everything installs per project through npm. ESLint 10 sets the floor at Node.js `^20.19.0 || ^22.13.0 || >=24` [S30]. TypeScript 7.1.2 needs `>=16.20.0` and installs a native binary for the platform [S11].

### On edit

| Files | Command | Reports |
|---|---|---|
| `\.(ts\|tsx\|mts\|cts\|js\|jsx\|mjs\|cjs)$` | `npx eslint --fix --no-warn-ignored {file}` | yes |
| — | `npx prettier --write --ignore-unknown {file}` | no |

### CI

Use a Node.js version ESLint 10 allows [S30]. Run ESLint without `--cache` so type-aware results are never stale [S26]. CI needs no service, browser or artifact for these tools. Both compilers install from `package.json` through the aliases, so CI needs no extra setup step for them [S2].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| TYPESCRIPT-01 | Keep `"strict": true` in every `tsconfig.json`; never set it or a strict-family flag to `false`. | config: tsconfig "strict": true | S2, S3 |
| TYPESCRIPT-02 | List global type packages in `types` (e.g. `["node"]`), and set `rootDir` (e.g. `"./src"`) in projects that emit; don't rely on the 7.x defaults `[]` and `./`. | config: tsconfig "types" and "rootDir" | S2 |
| TYPESCRIPT-03 | Don't use options that are errors since 7.0: `baseUrl`, `moduleResolution` `node`/`node10`/`classic`, `target: es5`, `downlevelIteration`, `module` `amd`/`umd`/`systemjs`/`none`; write `paths` relative to the project root and import attributes with `with`. | types: tsc | S2 |
| TYPESCRIPT-04 | Bundled apps use `"module": "esnext"`, `"moduleResolution": "bundler"` and `"noEmit": true`. Node.js apps use `"module": "nodenext"`. Libraries use `"module": "node18"`, `declaration`, `"rootDir": "src"` and `"outDir": "dist"`. | config: tsconfig "module" and "moduleResolution" | S4 |
| TYPESCRIPT-05 | Enable `verbatimModuleSyntax` and write type-only imports as `import type`. | config: tsconfig "verbatimModuleSyntax": true | S4, S8 |
| TYPESCRIPT-06 | Code that Node.js runs directly enables `erasableSyntaxOnly`: no `enum`, runtime namespaces, parameter properties or `import =`. | config: tsconfig "erasableSyntaxOnly": true | S7 |
| TYPESCRIPT-07 | Install TypeScript 6 as `"typescript": "npm:@typescript/typescript6@…"` and TypeScript 7 as `"@typescript/native": "npm:typescript@…"`, both exact; never put 7.x under `typescript` while typescript-eslint needs `<6.1.0`. | config: package.json devDependencies aliases | S2, S12, S13 |
| TYPESCRIPT-08 | Type-check and build with `tsc` (TypeScript 7 from `@typescript/native`), never `tsc6`. | ci: tsc --noEmit | S2, S5, S12 |
| TYPESCRIPT-09 | Use a flat `eslint.config.mjs` with `defineConfig`, `js.configs.recommended`, `tseslint.configs.recommendedTypeChecked` and `parserOptions.projectService: true`; add `strict` configs only for a team highly proficient in TypeScript. | config: eslint.config.mjs | S14, S15, S16, S27 |
| TYPESCRIPT-10 | Apply `tseslint.configs.disableTypeChecked` to plain JavaScript files. | config: eslint.config.mjs tseslint.configs.disableTypeChecked | S16 |
| TYPESCRIPT-11 | Await, return or `.catch` every promise; never pass a promise where a non-promise is expected. | lint: @typescript-eslint/no-floating-promises, @typescript-eslint/no-misused-promises | S19, S20 |
| TYPESCRIPT-12 | Don't write `any`, and don't let `any` reach calls, assignments, member access, arguments or returns; use `unknown` and narrow it. | lint: @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-return | S21 |
| TYPESCRIPT-13 | Suppress a type error only with `// @ts-expect-error <reason>`; never `@ts-ignore` or `@ts-nocheck`. | lint: @typescript-eslint/ban-ts-comment | S22 |
| TYPESCRIPT-14 | A `switch` over a union or enum handles every member. | lint: @typescript-eslint/switch-exhaustiveness-check | S24 |
| TYPESCRIPT-15 | ESLint does no formatting: `eslint-config-prettier/flat` comes last, and `eslint-plugin-prettier` is not used. | config: eslint-config-prettier | S25, S33, S36 |
| TYPESCRIPT-16 | Pin Prettier exactly, keep `.prettierrc` and `.prettierignore` at the root, and change options only there. | config: package.json exact prettier version | S31, S35 |
| TYPESCRIPT-17 | CI runs `prettier . --check` and `eslint . --max-warnings 0 --report-unused-disable-directives-severity error` without `--cache`. | ci: prettier . --check; eslint . --max-warnings 0 | S26, S31 |
| TYPESCRIPT-18 | Don't enable `projectService.EXPERIMENTAL_backend` in a project's shared config until typescript-eslint supports TypeScript 7. | review | S17, S18 |
| TYPESCRIPT-19 | Keep `--checkers` at one value (default 4) in every environment. | review | S2 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Announcing TypeScript 7.1 | https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/ |
| S2 | official | Announcing TypeScript 7.0 | https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ |
| S3 | official | TSConfig Reference | https://www.typescriptlang.org/tsconfig/ |
| S4 | official | Modules: Choosing Compiler Options | https://www.typescriptlang.org/docs/handbook/modules/guides/choosing-compiler-options.html |
| S5 | official | tsc CLI Options | https://www.typescriptlang.org/docs/handbook/compiler-options.html |
| S6 | official | Project References | https://www.typescriptlang.org/docs/handbook/project-references.html |
| S7 | official | TSConfig: erasableSyntaxOnly | https://www.typescriptlang.org/tsconfig/erasableSyntaxOnly.html |
| S8 | official | TSConfig: verbatimModuleSyntax | https://www.typescriptlang.org/tsconfig/verbatimModuleSyntax.html |
| S9 | official | TSConfig: skipLibCheck | https://www.typescriptlang.org/tsconfig/skipLibCheck.html |
| S10 | official | TSConfig: noUncheckedIndexedAccess | https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html |
| S11 | official | npm registry: typescript 7.1.2 | https://registry.npmjs.org/typescript/7.1.2 |
| S12 | official | npm registry: @typescript/typescript6 | https://registry.npmjs.org/@typescript/typescript6/latest |
| S13 | official | typescript-eslint: Dependency Versions | https://typescript-eslint.io/users/dependency-versions |
| S14 | official | typescript-eslint: Getting Started | https://typescript-eslint.io/getting-started |
| S15 | official | typescript-eslint: Linting with Type Information | https://typescript-eslint.io/getting-started/typed-linting |
| S16 | official | typescript-eslint: Shared Configs | https://typescript-eslint.io/users/configs |
| S17 | official | typescript-eslint: @typescript-eslint/parser | https://typescript-eslint.io/packages/parser |
| S18 | maintainer | typescript-eslint issue #10940: Use TS 7 for type information | https://github.com/typescript-eslint/typescript-eslint/issues/10940 |
| S19 | official | typescript-eslint: no-floating-promises | https://typescript-eslint.io/rules/no-floating-promises/ |
| S20 | official | typescript-eslint: no-misused-promises | https://typescript-eslint.io/rules/no-misused-promises/ |
| S21 | official | typescript-eslint: no-explicit-any | https://typescript-eslint.io/rules/no-explicit-any/ |
| S22 | official | typescript-eslint: ban-ts-comment | https://typescript-eslint.io/rules/ban-ts-comment/ |
| S23 | official | typescript-eslint: consistent-type-imports | https://typescript-eslint.io/rules/consistent-type-imports/ |
| S24 | official | typescript-eslint: switch-exhaustiveness-check | https://typescript-eslint.io/rules/switch-exhaustiveness-check/ |
| S25 | official | typescript-eslint: What About Formatting? | https://typescript-eslint.io/users/what-about-formatting |
| S26 | official | ESLint: Command Line Interface Reference | https://eslint.org/docs/latest/use/command-line-interface |
| S27 | official | ESLint: Configuration Files | https://eslint.org/docs/latest/use/configure/configuration-files |
| S28 | official | ESLint: Ignore Files | https://eslint.org/docs/latest/use/configure/ignore |
| S29 | official | ESLint: Migrate to v10.x | https://eslint.org/docs/latest/use/migrate-to-10.0.0 |
| S30 | official | npm registry: eslint (latest) | https://registry.npmjs.org/eslint/latest |
| S31 | official | Prettier: Install | https://prettier.io/docs/install |
| S32 | official | Prettier: CLI | https://prettier.io/docs/cli |
| S33 | official | Prettier: Integrating with Linters | https://prettier.io/docs/integrating-with-linters |
| S34 | official | Prettier: Ignoring Code | https://prettier.io/docs/ignore |
| S35 | official | Prettier: Options | https://prettier.io/docs/options |
| S36 | maintainer | eslint-config-prettier README | https://github.com/prettier/eslint-config-prettier |
| S37 | maintainer | Vitest: Testing Types | https://vitest.dev/guide/testing-types |
| S38 | official | npm registry: typescript-eslint (latest) | https://registry.npmjs.org/typescript-eslint/latest |
| S39 | official | npm registry: prettier (latest) | https://registry.npmjs.org/prettier/latest |
