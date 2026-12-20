---
id: git-hooks
name: "Git hooks: Husky, lint-staged, commitlint and gitleaks"
packages: [husky, lint-staged, "@commitlint/cli", "@commitlint/config-conventional", "@commitlint/*"]
major: 9
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Git hooks: Husky, lint-staged, commitlint and gitleaks 9

## Summary

This pack sets up the local quality gate that runs before a commit leaves a developer's machine. Husky 9 (9.1.7 is the latest release, Node 18 or later) installs Git hooks from a committed `.husky/` folder through Git's `core.hooksPath` [S3][S9][S11]. lint-staged 17 runs linters and formatters on staged files only [S12][S16]. commitlint 21 with `@commitlint/config-conventional` checks each message against Conventional Commits [S17][S23][S31]. gitleaks scans the staged changes for secrets [S25][S26]. Anyone can skip hooks with `git commit -n` or `HUSKY=0` [S2], so CI repeats every check: hooks give fast feedback, CI enforces.

## Project structure

- **`.husky/`** at the repository root holds one file per hook, named after the Git hook, and is committed [S2][S12]. Running `husky` sets `core.hooksPath` to `.husky/_` and generates `.husky/_/`: a shim per hook, the runner `h`, and a `.gitignore` containing `*`, so that folder is never committed or edited [S9].
- **`package.json`** has `"prepare": "husky"`, which runs after every install so each clone gets the hooks; `npx husky init` writes it [S2][S8]. Yarn has no `prepare`: use `"postinstall": "husky"`, and a package published to npm adds `"prepack": "pinst --disable"` and `"postpack": "pinst --enable"` [S2].
- **`.husky/pre-commit`** runs lint-staged, then gitleaks. **`.husky/commit-msg`** runs commitlint [S12][S18][S26].
- **lint-staged config**: a `lint-staged` key in `package.json`, `.lintstagedrc` (read as YAML since v17), `.lintstagedrc.json`, `.lintstagedrc.yaml`, `.lintstagedrc.yml`, `.lintstagedrc.mjs`, `.lintstagedrc.cjs`, `.lintstagedrc.js`, or `lint-staged.config.mjs`, `.cjs`, `.js` [S12][S13]. A `.js` file is ESM or CommonJS depending on `"type": "module"`; `.mjs` is always ESM [S12]. Use a JS config: it can import `defineConfig` from `lint-staged/config` for types and holds function tasks [S12].
- **commitlint config**: `commitlint.config.{js,cjs,mjs,ts,cts,mts}`, `.commitlintrc` in JSON, YAML or JS forms, or a `commitlint` key in `package.json`, resolved with cosmiconfig [S20].
- **`.gitleaks.toml`** is optional: without it (or `--config`, `GITLEAKS_CONFIG`, `GITLEAKS_CONFIG_TOML`) gitleaks uses its built-in config [S25]. **`.gitleaksignore`** at the root lists accepted finding fingerprints [S25].
- **Project in a subfolder**: Husky never installs into a parent directory ("for security reasons"). With `package.json` in `frontend/`, use `"prepare": "cd .. && husky frontend/.husky"` and start each hook with `cd frontend` [S2][S9].
- **Monorepos**: install lint-staged at the root and give each package its own config. Each staged file uses only its closest config, configs are not merged, and tasks run in that config's directory [S12].

## Naming

- Hook files carry the exact Git hook name with no extension; `precommit` or `pre-commit.sh` never run [S4]. Husky 9 wires 14 client-side hooks, among them `pre-commit`, `commit-msg`, `pre-push` and `pre-merge-commit` [S9].
- Messages follow Conventional Commits: `type[optional scope]: description`, an optional body one blank line later, then optional footers such as `Reviewed-by: Z`, whose tokens use `-` for spaces [S31]. A scope is a noun in parentheses, as in `fix(parser):` [S31].
- A breaking change is marked with `!` immediately before the `:` or a `BREAKING CHANGE:` footer, which must be uppercase; `BREAKING-CHANGE` is a synonym [S31]. `fix` maps to a SemVer PATCH, `feat` to MINOR, any breaking change to MAJOR [S31].
- `@commitlint/config-conventional` errors unless: the type is one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`, in lower case; the subject is not empty, does not end with `.`, and is not sentence-, start-, pascal- or upper-case; the header is at most 100 characters; body and footer lines are at most 100 characters (lines with URLs are exempt). A missing blank line before the body or footer is a warning [S22].

## Testing

- To try a hook without committing, add `exit 1` at its end and run `git commit -m "testing pre-commit code"`: no commit is created [S2].
- If hooks don't run, `git config core.hooksPath` must print `.husky/_`, and Git must be newer than 2.9 [S4]. `HUSKY=2` makes the runner trace every command (`set -x`) [S5][S10].
- Test commitlint on the last commit with `npx commitlint --from HEAD~1 --to HEAD --verbose`; without a config file, `echo "feat: add new feature" | npx commitlint --default-config` [S18].
- Test the gitleaks config on the working tree with `gitleaks dir -v .` and on history with `gitleaks git -v` [S25].
- Hooks are not a test runner. `husky init` writes `npm test` into `.husky/pre-commit` [S8]; replace it, and keep the full unit, E2E and type-check suites in CI.

## Linting and formatting

- lint-staged appends the matched staged files to each command as absolute paths (`--relative` makes them relative) [S12]. Globs use picomatch: a pattern without `/` matches the basename in any folder (`*.js` matches `/foo/bar/test.js`), a pattern with `/` matches the path [S12].
- "Lint-staged will automatically add any modifications to the commit as long as there are no errors", so tasks never call `git add` [S12][S13]. Since 17.6.0 it stages changes to all tracked files a task modifies, even files that weren't staged; `--hide-unstaged` keeps your own unstaged edits out [S15].
- It first makes a backup stash, hides unstaged changes of partially staged files, and reverts task changes on error [S12]. Keep these defaults: `--no-stash`, `--no-revert` and `--no-hide-partially-staged` switch them off [S12].
- All globs start at the same time; commands in an array run in order. Globs that overlap and edit the same files race: split them with negation patterns and arrays [S12].
- ESLint (flat config, 8.51.0 or later): `eslint --max-warnings=0 --no-warn-ignored`, so warnings fail the commit and ignored files don't warn [S12].
- `tsc` must not get file names, or it ignores `tsconfig.json`: write it as a function task, `() => 'tsc --noEmit'` [S12].
- Prettier: `prettier --ignore-unknown --write` [S12].
- commitlint: extend `@commitlint/config-conventional` [S17]; rules in your config override extended ones [S20]. Rules such as `scope-enum` and `subject-case` are configured as `[level, 'always' | 'never', value]`, e.g. `"type-enum": [2, "always", ["foo"]]` [S20][S21]. `defaultIgnores` (default on) skips merge, revert, semver-only and automatic merge messages [S20].

## Security

- gitleaks' own pre-commit hooks run `gitleaks git --pre-commit --redact --staged --verbose` [S26]. `--staged` scans staged commits ("good for pre-commit"), `--pre-commit` scans using `git diff` [S27], and `--redact` keeps secrets out of logs and stdout (100% when bare) [S25]. A leak exits with code 1, failing the commit [S25].
- gitleaks is a Go binary, not an npm package: install it with `brew install gitleaks`, a Docker image, or a release binary [S25][S28]. `detect` and `protect` are deprecated since v8.19.0; use `git`, `dir` and `stdin` [S25].
- To tune rules, a `.gitleaks.toml` with `[extend]` and `useDefault = true` keeps the built-in rules; `disabledRules` turns off noisy ones; `[[rules.allowlists]]` and `[[allowlists]]` (which replaced `[allowlist]` in v8.25.0) allow known values [S25].
- Keep suppressions narrow and reviewable: a finding's fingerprint in `.gitleaksignore` (experimental) or a `gitleaks:allow` comment on the line [S25]. An existing repository records a report and scans with `--baseline-path`, so only new leaks fail [S25].
- gitleaks is "feature complete": future releases are security patches only, and its author now works on Betterleaks [S25]. The latest release is v8.30.1 [S28].
- Hook files run on every developer's machine: Husky executes them with `sh -e` and `node_modules/.bin` first on `PATH` [S10]. Review changes to `.husky/*`, the lint-staged config and `prepare` like CI workflow changes.
- Hooks can be skipped (`-n`, `HUSKY=0`) [S2], so CI runs gitleaks too, with `gitleaks/gitleaks-action@v3`. v2 stopped working when GitHub removed Node 20 from hosted runners on 2026-09-16 [S29]. Organization-owned repositories need a free `GITLEAKS_LICENSE` key [S29].

## Performance pitfalls

- Never run whole-project commands (`npm test`, `eslint .`, builds) in `pre-commit`; run tools through lint-staged on staged files [S8][S12]. `tsc --noEmit` checks the whole project by design: move it to `pre-push` or CI if it is slow [S12].
- Overlapping editing globs race and can corrupt each other's output [S12].
- Since 9.1.1 hooks can call package binaries directly, because the runner prepends `node_modules/.bin` to `PATH`; dropping `npx` saves about 0.2 s per command [S6][S10]. The `npx` forms the tools document still work.
- Git GUIs and IDEs don't load nvm and similar managers, so hooks fail with "command not found". Husky sources `~/.config/husky/init.sh` before each hook: put the manager's setup there, never in `.husky/*` [S2][S10].
- Git 2.36.0 stopped running hooks in the original TTY, which garbled lint-staged output; 2.37.0 fixed it [S12].

## CI/CD and release

- Set `HUSKY=0` in CI and Docker so installs don't install hooks [S2]. When only `dependencies` are installed, `"prepare": "husky"` fails; use `"prepare": "husky || true"`, or a `.husky/install.mjs` that exits when `NODE_ENV` is `production` or `CI` is `true`, run by `"prepare": "node .husky/install.mjs"` [S2].
- Check commit messages in CI with `fetch-depth: 0`: on `push`, `npx commitlint --last --verbose`; on `pull_request`, `npx commitlint --from ${{ github.event.pull_request.base.sha }} --to ${{ github.event.pull_request.head.sha }} --verbose` [S19]. GitLab sets `GIT_DEPTH: 0` [S19].
- Scan for secrets in CI with `gitleaks/gitleaks-action@v3` on `push` and `pull_request` (optionally a daily `schedule`), after a checkout with `fetch-depth: 0` [S29].
- lint-staged only sees staged files, so CI lints and format-checks the whole repository (the linter's pack), or runs `npx lint-staged --diff="main...my-branch"` [S12].
- Conventional Commits let release tooling derive the version bump [S31].

## Conventions

- **Clean Architecture**: not applicable to the hooks, which are tooling outside the application's layers. They enforce the dependency rule only indirectly, by running the project's lint rules (such as import boundaries) on staged files.
- **Atomic Design**: not applicable; this pack has no UI.
- **Humble Object**: applies directly. Each `.husky/<hook>` file is a thin POSIX `sh` entry that calls tools (`npx lint-staged`, `gitleaks git …`, `npx --no -- commitlint --edit $1`) [S12][S18][S26]. Logic lives in testable config (`lint-staged.config.mjs`, `commitlint.config.mjs`, `.gitleaks.toml`) or in a Node script called as `node .husky/pre-commit.js` [S2]. Hooks stay POSIX: Husky runs them with `sh` even if a shebang is set, and not every Windows user has `bash` [S2][S5].

## Version notes

- **Husky 8 → 9** [S5]: `husky install` was removed (use `husky` or `husky some/dir`, so `"prepare": "husky"`); `husky add` was replaced by writing the file; `husky init` is new; `HUSKY_DEBUG=1` became `HUSKY=2`; `~/.huskyrc` moved to `~/.config/husky/init.sh`; Node 14 and 16 were dropped; the module API is ESM; a missing `.git` warns instead of failing. v9 runs v8 hooks, so upgrade first and migrate the files after.
- **Husky 9.1.x**: 9.1.7 is the latest release [S7][S11]. The `#!/usr/bin/env sh` and `. "$(dirname -- "$0")/_/husky.sh"` lines are deprecated and "WILL FAIL in v10.0.0"; since 9.1.2 Husky only warns, so remove them by hand [S6][S7][S9]. `husky add`, `set` and `uninstall` now exit 1; `husky install` only warns [S8].
- **lint-staged 17** [S13][S14]: Node 22.22.1 or later, Git 2.32.0 or later; `yaml` is optional (install it for a YAML config); `.lintstagedrc` without extension is YAML. v16 removed `--shell` (use a function task) and spawns with nano-spawn, so Node scripts may need an explicit `node` prefix on Windows [S13]. 17.6.0 also stages files tasks modified that weren't staged [S15].
- **commitlint 21**: `@commitlint/cli` and `@commitlint/config-conventional` 21.3.0 need Node 22.12.0 or later [S23][S24]. Valid commits print nothing without `--verbose`; since v21 the message is printed on a new line (`--legacy-output` restores the old format) [S18].
- **gitleaks 8**: `detect`/`protect` deprecated since v8.19.0; `[allowlist]` → `[[allowlists]]` in v8.25.0 [S25].
- **gitleaks-action**: v3 only; it needs runner v2.327.1 or later and changes no inputs [S29].

## Scaffold

### Generator

None. The hooks are added to a Node project:

1. `npm install --save-dev husky@9.1.7 lint-staged@17.7.1 @commitlint/cli@21.3.0 @commitlint/config-conventional@21.3.0` [S1][S11][S12][S16][S17][S23][S24].
2. `npx husky init`: sets `"prepare": "husky"` and creates `.husky/pre-commit` containing `npm test` [S1][S8]. Without `.git` it still writes both and only warns; run `npm run prepare` once the repository exists [S2][S5][S9].
3. Replace `.husky/pre-commit` (no shebang) [S12][S26]:

   ```sh
   npx lint-staged
   gitleaks git --pre-commit --redact --staged --verbose
   ```

4. Write `.husky/commit-msg` [S18]:

   ```sh
   npx --no -- commitlint --edit $1
   ```

5. Write `commitlint.config.mjs` [S17][S20]:

   ```js
   export default { extends: ['@commitlint/config-conventional'] };
   ```

6. Write `lint-staged.config.mjs`, with the commands of the project's linter and formatter [S12]:

   ```js
   import { defineConfig } from 'lint-staged/config'

   export default defineConfig({
     '*.{js,jsx,ts,tsx}': ['eslint --fix --max-warnings=0 --no-warn-ignored', 'prettier --write'],
     '!(*.js|*.jsx|*.ts|*.tsx)': 'prettier --ignore-unknown --write',
   })
   ```

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | config | `"prepare": "husky"` | S2, S8 |
| `.husky/pre-commit` | hook:pre-commit | `lint-staged` | S12 |
| `.husky/pre-commit` | hook:pre-commit | `gitleaks git --pre-commit --redact --staged` | S26, S27 |
| `.husky/commit-msg` | hook:commit-msg | `commitlint --edit` | S18 |
| `commitlint.config.mjs` or `commitlint.config.js` or `commitlint.config.ts` or `.commitlintrc.json` or `.commitlintrc.mjs` or `.commitlintrc.js` | config | `@commitlint/config-conventional` | S17, S20 |
| `lint-staged.config.mjs` or `lint-staged.config.js` or `.lintstagedrc.mjs` or `.lintstagedrc.js` or `.lintstagedrc.json` | config | — | S12 |

### Tasks

None. The hooks fill no task of the contract: `prepare` is npm's install script [S2], and the commit-message and secret checks are CI steps (below).

### Machine

| CLI | Check | Level | Why |
|---|---|---|---|
| gitleaks | `gitleaks version` | required | `.husky/pre-commit` runs it, and the commit fails with "command not found" without it [S10]. A Go binary, not on npm: `brew install gitleaks` or https://github.com/gitleaks/gitleaks/releases, v8.19.0 or later for `gitleaks git` [S25][S28] |
| git | `git --version` | required | Husky sets `core.hooksPath` through it; lint-staged 17 needs 2.32.0 or later [S9][S14] |

### On edit

None. These tools run at commit time; the linter's and formatter's packs give the per-file commands.

### CI

- `HUSKY: 0` in the job `env` [S2].
- Checkout with `fetch-depth: 0` [S19][S29].
- Commit messages: `npx commitlint --last --verbose` on `push`, `npx commitlint --from ${{ github.event.pull_request.base.sha }} --to ${{ github.event.pull_request.head.sha }} --verbose` on `pull_request` [S19].
- Secrets: a `gitleaks/gitleaks-action@v3` step, pinned to the commit SHA of that tag [S32], with `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}` and, in an organization, `GITLEAKS_LICENSE: ${{ secrets.GITLEAKS_LICENSE }}` [S29].
- Permissions: once a workflow sets `permissions`, the unlisted ones are `none` [S33]. On pull requests the action lists the PR's commits through the API (pull requests: read) and posts review comments (write) unless `GITLEAKS_ENABLE_COMMENTS` is `"false"` [S30][S34]. So the job gets `contents: read` and `pull-requests: read` with `GITLEAKS_ENABLE_COMMENTS: "false"`, or `pull-requests: write`.

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| GITHOOKS-01 | Install Husky with `"prepare": "husky"` (`"postinstall": "husky"` on Yarn). Never use the removed `husky install`. | config: package.json "prepare": "husky" | S2, S5, S8 |
| GITHOOKS-02 | Hook files are `.husky/` plus the exact Git hook name, no extension, committed. Never edit or commit the generated `.husky/_/`. | review | S4, S9 |
| GITHOOKS-03 | Hook files are POSIX `sh` without `#!/usr/bin/env sh` or the `_/husky.sh` line; Husky 10 fails on them. | review | S2, S5, S9 |
| GITHOOKS-04 | A hook file only calls tools; logic lives in a config file or a script run as `node .husky/<hook>.js`. | review | S2 |
| GITHOOKS-05 | `.husky/pre-commit` runs `npx lint-staged`, not the `npm test` from `husky init`, and no whole-repository lint, test or build. | hook: .husky/pre-commit npx lint-staged | S8, S12 |
| GITHOOKS-06 | `.husky/pre-commit` runs `gitleaks git --pre-commit --redact --staged --verbose` after lint-staged; never the deprecated `gitleaks protect` or `detect`. | hook: .husky/pre-commit gitleaks git --pre-commit --redact --staged | S25, S26, S27 |
| GITHOOKS-07 | `.husky/commit-msg` runs `npx --no -- commitlint --edit $1`. | hook: .husky/commit-msg commitlint --edit | S18 |
| GITHOOKS-08 | The commitlint config extends `@commitlint/config-conventional`: an allowed lower-case type, a non-empty subject without a trailing `.`, a header of at most 100 characters. | lint: commitlint @commitlint/config-conventional (type-enum, type-case, subject-empty, subject-full-stop, header-max-length) | S17, S22 |
| GITHOOKS-09 | Mark breaking changes with `!` before the `:` or an uppercase `BREAKING CHANGE:` footer. | review | S31 |
| GITHOOKS-10 | lint-staged tasks never call `git add`, and the shared hook never passes `--no-stash`, `--no-revert` or `--no-hide-partially-staged`. | review | S12 |
| GITHOOKS-11 | lint-staged globs whose tasks edit files don't overlap; separate them with negation patterns and arrays. | review | S12 |
| GITHOOKS-12 | ESLint runs in lint-staged as `eslint --max-warnings=0 --no-warn-ignored`. | config: lint-staged.config.mjs "eslint --max-warnings=0 --no-warn-ignored" | S12 |
| GITHOOKS-13 | `tsc` runs only as a function task, `() => 'tsc --noEmit'`, never with file names. | config: lint-staged.config.mjs function task | S12 |
| GITHOOKS-14 | CI checks commit messages with `fetch-depth: 0`: `--last` on push, `--from` base `--to` head on pull requests. | ci: npx commitlint --from ... --to ... --verbose | S19 |
| GITHOOKS-15 | CI runs `gitleaks/gitleaks-action@v3`, pinned to a commit SHA, with `fetch-depth: 0` on push and pull_request; never v2. | ci: gitleaks/gitleaks-action@v3 | S29, S32 |
| GITHOOKS-16 | Suppress a gitleaks finding only by its fingerprint in `.gitleaksignore` or a `gitleaks:allow` comment; a `.gitleaks.toml` keeps `[extend] useDefault = true`. | config: .gitleaks.toml [extend] useDefault = true | S25 |
| GITHOOKS-17 | CI and Docker set `HUSKY=0`; production-only installs use `husky \|\| true` or `.husky/install.mjs`. | ci: env HUSKY=0 | S2 |
| GITHOOKS-18 | No machine paths or version-manager setup in `.husky/*`; that belongs in `~/.config/husky/init.sh`. | review | S2, S10 |
| GITHOOKS-19 | The project's Node and Git meet the tools' minimums: Node 22.22.1 (lint-staged 17; commitlint 21 needs 22.12.0) and Git 2.32.0. | config: package.json "engines" | S11, S13, S14, S23 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Husky — Get started | https://typicode.github.io/husky/get-started.html |
| S2 | official | Husky — How To | https://typicode.github.io/husky/how-to.html |
| S3 | official | Husky — Introduction | https://typicode.github.io/husky/ |
| S4 | official | Husky — Troubleshoot | https://typicode.github.io/husky/troubleshoot.html |
| S5 | official | Husky v9.0.1 release notes | https://github.com/typicode/husky/releases/tag/v9.0.1 |
| S6 | official | Husky v9.1.1 release notes | https://github.com/typicode/husky/releases/tag/v9.1.1 |
| S7 | official | Husky releases | https://github.com/typicode/husky/releases |
| S8 | official | Husky source: bin.js | https://raw.githubusercontent.com/typicode/husky/main/bin.js |
| S9 | official | Husky source: index.js | https://raw.githubusercontent.com/typicode/husky/main/index.js |
| S10 | official | Husky source: hook runner | https://raw.githubusercontent.com/typicode/husky/main/husky |
| S11 | official | husky on the npm registry | https://registry.npmjs.org/husky/latest |
| S12 | official | lint-staged README | https://raw.githubusercontent.com/lint-staged/lint-staged/main/README.md |
| S13 | official | lint-staged MIGRATION.md | https://raw.githubusercontent.com/lint-staged/lint-staged/main/MIGRATION.md |
| S14 | official | lint-staged v17.0.0 release notes | https://github.com/lint-staged/lint-staged/releases/tag/v17.0.0 |
| S15 | official | lint-staged v17.6.0 release notes | https://github.com/lint-staged/lint-staged/releases/tag/v17.6.0 |
| S16 | official | lint-staged on the npm registry | https://registry.npmjs.org/lint-staged/latest |
| S17 | official | commitlint — Getting started | https://commitlint.js.org/guides/getting-started.html |
| S18 | official | commitlint — Local setup | https://commitlint.js.org/guides/local-setup.html |
| S19 | official | commitlint — CI setup | https://commitlint.js.org/guides/ci-setup.html |
| S20 | official | commitlint — Configuration | https://commitlint.js.org/reference/configuration.html |
| S21 | official | commitlint — Rules | https://commitlint.js.org/reference/rules.html |
| S22 | official | @commitlint/config-conventional README | https://github.com/conventional-changelog/commitlint/tree/master/%40commitlint/config-conventional |
| S23 | official | @commitlint/cli on the npm registry | https://registry.npmjs.org/@commitlint/cli/latest |
| S24 | official | @commitlint/config-conventional on the npm registry | https://registry.npmjs.org/@commitlint/config-conventional/latest |
| S25 | official | gitleaks README | https://github.com/gitleaks/gitleaks |
| S26 | official | gitleaks .pre-commit-hooks.yaml | https://raw.githubusercontent.com/gitleaks/gitleaks/master/.pre-commit-hooks.yaml |
| S27 | official | gitleaks source: cmd/git.go | https://raw.githubusercontent.com/gitleaks/gitleaks/master/cmd/git.go |
| S28 | official | gitleaks releases | https://github.com/gitleaks/gitleaks/releases |
| S29 | official | gitleaks-action README | https://github.com/gitleaks/gitleaks-action |
| S30 | official | gitleaks-action source: src/gitleaks.js | https://raw.githubusercontent.com/gitleaks/gitleaks-action/master/src/gitleaks.js |
| S31 | official | Conventional Commits 1.0.0 | https://www.conventionalcommits.org/en/v1.0.0/ |
| S32 | official | GitHub Docs — Secure use reference | https://docs.github.com/en/actions/reference/security/secure-use |
| S33 | official | GitHub Docs — Workflow syntax: permissions | https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions#permissions |
| S34 | official | GitHub Docs — Permissions required for GitHub Apps | https://docs.github.com/en/rest/authentication/permissions-required-for-github-apps |
