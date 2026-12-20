# Toolchains

<!--
Runtime rules for the `scaffold` and `generate` steps on every project type (spec 5.5). The
machine-readable part (task runner, lockfiles, ignores, required tasks) is
scripts/lib/toolchains.mjs, which scaffoldcheck, preflight and generatecheck use — keep the two in
sync. Web projects also follow reference/web-scaffold.md. A toolchain is how a language builds and
checks a project; the tools a project chose (framework, linter, formatter, test runners, hook
manager, CI service) are set up as their stack packs' Scaffold sections say, never from here.
Facts about tools were checked against official sources on 2026-11-17; flags change, so always
read the generator's `--help` before running it.
-->

The **toolchain** is how a project is built and checked, independent of its type: an Expo app and a TypeScript library are both `node`. The `architecture` step records it with `STATE set stack '{"toolchain": "<t>"}'`.

| Toolchain | Used for | Task runner | Manifest + lockfile | Runtime pin |
|---|---|---|---|---|
| `node` | Web, Expo (React Native), Phaser, TypeScript AI services, npm libraries and CLIs | npm scripts — `npm run <task>` | `package.json` + `package-lock.json` | `.nvmrc` |
| `python` | Python AI services, Python libraries and CLIs | [poethepoet](https://poethepoet.natn.io/) tasks in `pyproject.toml` — `uv run poe <task>` | `pyproject.toml` + `uv.lock` | `.python-version` |
| `dart` | Flutter apps and Dart packages | [just](https://just.systems) — `just <task>` | `pubspec.yaml` + `pubspec.lock` | `environment:` in `pubspec.yaml` |
| `rust` | Rust CLIs and crates | `just <task>` | `Cargo.toml` + `Cargo.lock` | `rust-toolchain.toml` |
| `godot` | Godot 4 games (GDScript) | `just <task>` | `project.godot` | `config/features` in `project.godot` |
| `editor` | Unity, Unreal, native Xcode / Android Studio apps | — | the engine's own files | the engine version in `docs/setup.md` |
| `other` | A toolchain KeelWright doesn't scaffold yet — `go`, `dotnet` and `jvm` until they are built (spec 9, Phase 4 step 9), and any other | the tech lead's commands (`stack.tasks`) | the toolchain's own | in `docs/setup.md` |

`node scripts/toolchains.mjs tasks <toolchain> <project type>` prints the required tasks and their commands; `hook-config` prints the Claude Code hook configuration for the project in the current folder.

## The task contract

Every project has the same task names, so `CONTRIBUTING.md`, `CLAUDE.md`, the hooks and CI can rely on them. npm scripts keep the colon (`format:check`); just and poe use a dash (`format-check`).

| Task | Does | Required for |
|---|---|---|
| `dev` | Run the app locally | web (and apps, when the stack has a dev server) |
| `build` | Production build / package | web, libraries |
| `lint` | Linter | all |
| `format` / `format:check` | Formatter, writing / checking only | all |
| `typecheck` | Type checker | `node`, `python` |
| `test` | Unit tests, single run | all |
| `test:e2e` | End-to-end tests | web (other apps when the stack has an E2E tool) |
| `tokens` | Regenerate the theme from `design/tokens.json` | projects with tokens |
| `eval` | Offline evals against the eval plan (calls the model — costs money) | AI projects |
| `check` | Everything fast, in order: lint, format check, type check, unit tests, theme drift | all |

`check` never includes `eval` or E2E tests.

## Versions

- **Apps** (web, mobile, games, AI services): every dependency at the exact resolved version in the manifest (`npm` with `save-exact`, `==` in `pyproject.toml`), and the lockfile committed.
- **Libraries**: what users install with the library is a range with the resolved version as the lower bound (`^1.4.2`, `>=1.4.2`) — exact pins would conflict with the users' own dependencies; development tools stay exact.
- **Dart and Rust**: their convention is caret requirements in the manifest (`^1.4.2`, `"1.4.2"` in Cargo means `^`) with the lockfile as the exact record; write the resolved version as the requirement and commit the lockfile.
- Resolve everything with `scripts/versions.mjs`: `node`, `python`, `flutter`, `rust`, `godot`, `unity`, `npm:`, `pypi:`, `crates:`, `pub:`, `github:`. Unreal has no machine-readable release feed: look the version up on the official release notes and record the URL next to it.

## Per toolchain

### `node`

- **Package manager:** the one the stack chose (`package-manager`), with its exact-save setting (npm: `.npmrc` `save-exact=true`) and its lockfile committed. Tasks are `package.json` scripts, run with `npm run <task>` (every package manager runs them).
- **Runtime pin:** `.nvmrc` with the resolved Node.js LTS major; `engines.node` the strictest among the installed packages.
- **Everything else** — the framework's generator, the linter and formatter, the test runners, the hook manager — as the chosen technologies' packs say. A project with no generator (a TypeScript library, a service on a minimal framework) starts from the files its packs list.

### `python`

- **Generator:** `uv init <dir> --app` (a service) or `--lib` (a library), with `--vcs none` (the scaffold handles git) and `--python <major.minor>`; it writes `.python-version`. uv now packages apps by default (`src/<package>/`); keep that.
- **Dependencies:** `uv add <pkg>==<resolved>` (apps) or `uv add "<pkg>>=<resolved>"` (libraries); development tools with `uv add --dev <tool>==<resolved>`: `poethepoet` (the task runner) and the linter, formatter, type checker and test runner the stack chose, as their packs say.
- **Tasks** in `pyproject.toml`, each running the command the chosen tool's pack gives:

  ```toml
  [tool.poe.tasks]
  lint = "<the linter's command>"
  format = "<the formatter's command>"
  format-check = "<the formatter's check command>"
  typecheck = "<the type checker's command>"
  test = "<the test runner's command>"
  check = ["lint", "format-check", "typecheck", "test"]
  ```

- **Tests:** where the test runner's pack puts them (`tests/test_*.py` is the convention most use). **Ignore:** `.venv/`, `__pycache__/`, `dist/`, and the chosen tools' caches.
- **CI:** `astral-sh/setup-uv` → `uv sync --locked` → `uv run poe check`. **Dependabot:** `uv`.
- **Libraries** publish to PyPI with trusted publishing from GitHub Actions (`uv build`, then the PyPI publish action, `id-token: write`).

### `dart` (Flutter)

- **Generator:** `flutter create <dir> --empty --org <reverse domain> --project-name <name> --platforms <ios,android,…> --no-pub` (non-interactive).
- **Lints:** `flutter_lints` (the template's default) in `analysis_options.yaml`.
- **Tasks** in `justfile`: `lint` = `flutter analyze`, `format` = `dart format .`, `format-check` = `dart format --output=none --set-exit-if-changed .`, `test` = `flutter test`, `tokens` = `node scripts/tokens-to-css.mjs design/tokens.json lib/theme/tokens.dart` (KeelWright's script needs Node.js only at scaffold time and for `tokens`), `check` = `lint format-check test`.
- **Tests:** `test/*_test.dart`; integration tests in `integration_test/`. **Ignore:** `.dart_tool/`, `build/`.
- **CI:** a Flutter setup action pinned by SHA, `flutter pub get`, `just check` (install just with its official action or `cargo install`). **Dependabot:** `pub`.

### `rust`

- **Generator:** `cargo new <dir> --lib` or `--bin`, with `--vcs none`; `rust-toolchain.toml` pins the resolved Rust version.
- **Tasks** in `justfile`: `lint` = `cargo clippy --all-targets -- -D warnings`, `format` = `cargo fmt`, `format-check` = `cargo fmt --check`, `test` = `cargo test`, `build` = `cargo build --release`, `check` = `lint format-check test`.
- **Tests:** `#[test]` functions in `src/` or `tests/`. **Ignore:** `target/`.
- **CI:** rustup on the GitHub runner reads `rust-toolchain.toml`; `just check`. **Dependabot:** `cargo`.

### `godot`

- **No generator:** write `project.godot` by hand (`config_version=5`, the name, `config/features=PackedStringArray("<major.minor>")`, the main scene), then run `godot --headless --import --path .` once so the editor files exist.
- **Code:** GDScript with static types. Game rules live in plain scripts that don't depend on the scene tree (Humble Object), so they can be tested headless; scenes stay thin.
- **Lint / format:** gdtoolkit 4 (`gdformat`, `gdlint`), run through `uvx --from "gdtoolkit==<resolved>"` so no global Python setup is needed.
- **Tests:** gdUnit4 installed into `addons/gdUnit4/` from its release pinned to the resolved version; tests in `test/test_*.gd`; `test` = `./addons/gdUnit4/runtest.sh --godot_bin "$(which godot)" -a res://test` (headless).
- **Tasks** in `justfile`: `lint`, `format`, `format-check`, `test`, `check` = `lint format-check test`.
- **Ignore:** `.godot/` (the github/gitignore Godot template). **CI:** download the pinned Godot release from its GitHub release, `godot --headless --import`, `just check`; exports only when the release plan needs them.

### `editor` (Unity, Unreal, native IDE apps)

The project is created in the engine's editor or IDE, so the scaffold writes **`docs/setup.md`** instead: the engine version (resolved: `unity`; Unreal from its release notes), how to create the project in this folder (Unity can also do it from the command line: `Unity -batchmode -createProject <path> -quit`), the template and packages to choose, where code goes (from the architecture overview), and how to run tests (Unity Test Framework: `-batchmode -runTests -testPlatform EditMode -testResults results.xml`, without `-quit`).

The scaffold still creates everything that doesn't need the engine: `.gitignore` from the engine's github/gitignore template (`Unity.gitignore`, `UnrealEngine.gitignore`), Git LFS rules for binary assets (`.gitattributes`, from the asset pipeline), the git hooks with the chosen hook manager, CI with gitleaks, dependency updates for the CI actions (and the hook revisions) and `.env.example` when there are secrets.

### `other` (a toolchain KeelWright doesn't scaffold yet)

The scaffold writes **`docs/setup.md`**: the resolved versions, how to create the project in this folder (the chosen technologies' packs: their Generator), the packages, where code goes (the architecture overview), and how to run the tasks. The tech lead gives the command for each task of the contract the project needs (at least `lint`, `format:check`, `test` and `check`; `build` for a library, `dev`, `build` and `test:e2e` for web, `eval` for AI), recorded with `STATE set stack '{"tasks": {…}}'`; the hooks, CI, `CLAUDE.md` and the Claude Code hooks use them. Everything that doesn't need the toolchain is created as usual: `.gitignore`, the git hooks, CI, dependency updates, `.env.example`.

## Git hooks

Whatever the hook manager the stack chose (`hook-manager`), the hooks run **gitleaks on staged changes** before each commit and a **Conventional Commits check** on the message, with every revision pinned (spec 4.1). How the chosen manager is set up — its files, the commands, how contributors install it — is in its pack's Scaffold section; `scaffoldcheck` checks the policy from the pack's Files rows of kind `hook:pre-commit` and `hook:commit-msg`.

The **pre-commit** framework, for example (`.pre-commit-config.yaml`; contributors run it with `uvx pre-commit install`, or the compatible `prek`), keeps both checks in one file:

  ```yaml
  default_install_hook_types: [pre-commit, commit-msg]
  repos:
    - repo: https://github.com/gitleaks/gitleaks
      rev: <sha> # frozen: v<version>
      hooks:
        - id: gitleaks
    - repo: https://github.com/compilerla/conventional-pre-commit
      rev: <sha> # frozen: v<version>
      hooks:
        - id: conventional-pre-commit
          stages: [commit-msg]
    - repo: local
      hooks:
        - id: format
          name: format
          entry: <the toolchain's format command, e.g. uv run ruff format>
          language: system
          types: [<python | dart | rust | …>]
  ```

  Claude Code protects `.pre-commit-config.yaml` (like `.husky/`): writing it needs the user's approval, and a headless session can't write it at all — the step then shows the file for the user to create.

  Revs are commit SHAs with the tag as a comment (`versions.mjs github:<owner>/<repo>`, or `pre-commit autoupdate --freeze`). Dependabot's `pre-commit` ecosystem keeps them current.

## CI and dependency updates

- On the CI service the stack chose (`ci`), set up as its pack says. One pipeline: install with the lockfile → `check` → `build` when the project builds → E2E when it has them → gitleaks; Conventional Commits checked on pull requests. Every action or image pinned to a commit SHA or digest. On GitHub Actions, when the workflow restricts `permissions`, the gitleaks job gets `pull-requests: read` (the action lists a PR's commits) and `GITLEAKS_ENABLE_COMMENTS: 'false'`.
- Dependency updates with the tool the stack chose (`dependency-updates`): the toolchain's packages, the hook revisions when the hooks pin them, and the CI actions — weekly, grouped. With Dependabot: the toolchain's ecosystem (`npm`, `uv`, `pub`, `cargo`), `pre-commit` when the hooks use it, and `github-actions`.

## Claude Code hooks

The `generate` step writes `.claude/hooks/config.json` from `node scripts/toolchains.mjs hook-config` (run in the project): the commands in the packs' **On edit** tables run on each edited file (without any, the formatter and linter the scaffolded project has, else the language's own formatter), and the `check` task runs when Claude stops. Commands that aren't installed are skipped.
