# Step: `scaffold`

Create a working repository for the chosen stack: the application skeleton, exact versions, configuration from the stack packs, the generated theme, git hooks with secret scanning, CI, dependency updates and tests that pass. For engines whose projects are created in their editor (Unity, Unreal, native IDE apps — toolchain `editor`) and for toolchains KeelWright doesn't scaffold yet (`other`, which includes `go`, `dotnet` and `jvm` for now), write setup instructions instead and create everything else.

**What to create comes from the stack packs** (spec 5.5). Each pack in `.keelwright/stack-packs/` has a **Scaffold** section: its **Generator**, the **Files** it needs (and what they must contain), the **Tasks** it fills, the CLIs the **Machine** needs, its **On edit** commands and what **CI** needs. Follow them for each chosen technology. This step adds the policies (spec 4.1) and checks the result; it never sets up a tool the stack didn't choose. If a chosen technology's pack has no Scaffold section (a pack from before this version), stop and say so: re-run `/kickoff research --refresh` for it first.

**Reads:** the state (`stack` with `toolchain`, `layers`, `tasks`, `documents`, `projectType`), `docs/architecture/overview.md` (code structure, routes, deployment), the ADRs, `.keelwright/stack-packs/*.md` (approved at gate 3), `design/tokens.json`, `docs/architecture/schema.sql`, the type-specific documents that name things the skeleton needs (`docs/design/screen-flow.md` screens, `docs/gdd.md` scenes, `docs/ai/system-design.md` prompts and tools, `docs/api-surface.md` public items, `design/asset-pipeline.md` LFS patterns), `<plugin root>/reference/toolchains.md`, and for web projects `<plugin root>/reference/web-scaffold.md`.
**Produces:** the repository files; `.keelwright/scaffold.md` (what was created and which pack rules were applied where).
**Gate:** none — continues to `generate`.

This step runs package installs and creates many files. Tell the user what it is about to do (one short paragraph) before starting, and keep them informed with one line per stage.

**Toolchain rules:** `reference/toolchains.md` for the project's `stack.toolchain` — the task runner, the task contract (`node "<plugin root>/scripts/toolchains.mjs" tasks <toolchain> <project type>` lists the tasks this project must have), versions, ignores, and what the hooks and CI must do. Web projects follow `reference/web-scaffold.md` (the web contract) as well. Below, "the hook manager", "the CI service" and so on mean the ones `stack.layers` chose, set up as their packs say.

Claude Code asks for approval before writing some paths, such as git hook folders and files (e.g. `.husky/`, `.pre-commit-config.yaml`), `.npmrc` and `.vscode/`; tell the user to expect those prompts. If a write is refused or can't be approved (e.g. a headless run), use the tool's own command where one exists (e.g. `npm config set … --location=project` for `.npmrc`); otherwise show the user the exact file content, leave the step `in_progress`, and finish on the next `/kickoff`.

## 1. Preflight

Run `node "<plugin root>/scripts/preflight.mjs"`.
- **FAIL** — stop. Show what's missing and how to fix it (e.g. install the Node.js version with their version manager), leave the step `in_progress`, and tell the user to run `/kickoff` again afterwards.
- **WARN** — tell the user and continue (e.g. a Node.js that works but isn't the LTS `.nvmrc` will pin; gitleaks not installed yet — the hook will ask for it).

The preflight checks the toolchain, git and gitleaks, and every CLI the packs' Machine tables name.

If the folder isn't a git repository, run `git init` (the hooks need it). Never commit for the user.

## 2. Generate the application

1. Run the generator the main framework's pack names under **Generator** (`uv`, `flutter`, `cargo` are the installed tools themselves), resolved with `scripts/versions.mjs` and **pinned to that version**; read its `--help` to confirm the flags. Run it into a temporary folder `.keelwright/tmp-app/` with: no prompts, no dependency install, no git init, the smallest template that has what the architecture needs, and no agent files of its own — the `generate` step owns `CLAUDE.md`, `AGENTS.md` and `.claude/`.
2. Move the generated files into the project root without overwriting anything KeelWright or the user created (`docs/`, `design/`, `.keelwright/`, `README.md` if it exists). Delete `.keelwright/tmp-app/`.
3. If the pack says there is no generator with a non-interactive mode, do what it says instead: an official template pinned to a commit, or the minimal files by hand following its "Project structure".
4. Then each other chosen technology, as its pack's Generator says (most are installed into the app rather than generated).
5. **Editor-based engines** (`editor`) and **toolchains KeelWright doesn't scaffold yet** (`stack.toolchain` is `go`, `dotnet`, `jvm` or `other` — `node "<plugin root>/scripts/toolchains.mjs" detect` prints `other`): don't try to create the project. Write `docs/setup.md` as `reference/toolchains.md` describes — the versions, the exact steps to create the project in this folder (the packs' Generator), the packages, where code goes, how to run the tasks.
   - For `other`, ask the tech lead for the command of each task of the contract the project needs (`toolchains.mjs tasks other <project type>` lists them; the packs' Tasks tables propose commands) in one round, and record them: `STATE set stack '{"tasks": {"lint": "…", "format:check": "…", "test": "…", "check": "…"}}'`. The hooks, CI and CLAUDE.md use these commands.
   - Continue with step 6 (hooks, CI, ignores) and step 8's `scaffoldcheck`.

## 3. Versions and dependencies

Follow "Versions" in `reference/toolchains.md` (and `reference/web-scaffold.md` for web):
- Dependencies from `stack.versions` — exact for apps; for libraries, ranges with the resolved version as the lower bound for what users install, exact for development tools.
- Tools the stack packs' Scaffold sections and rules require (plugins, configs, a coverage provider…) — resolve them now, check peers, add them to `stack.versions`. Don't add a package no pack, rule or document asks for.
- If installing forces a package below its resolved version (a conflict the `architecture` step couldn't see, e.g. between two Python packages' requirements), record it: `STATE set stack` with the held-back version, and a new ADR `docs/decisions/NNNN-hold-<package>-at-<version>.md` (next free number, status `proposed`) quoting the requirement that forced it. A new ADR isn't an edit to an earlier step's files; list it in this step's outputs and in the summary, and say which documents still name the newer version (re-running `/kickoff architecture` updates them).
- Then install with the chosen package manager or the toolchain's tool (e.g. `npm install`, `pnpm install`, `uv sync`, `flutter pub get`, `cargo fetch`) and confirm it reports no dependency conflicts. The lockfile is committed.

## 4. Configuration from the stack packs

Write the files each pack's **Files** table lists (with what they must contain) and fill the tasks its **Tasks** table names. A row that wires the technology into a tool the stack didn't choose (e.g. a plugin in the config of a linter or formatter the project doesn't use) is not applied: record it under "Pack files not applied" with the reason — `scaffoldcheck` skips exactly those rows, so never list one just to make a check pass. Then go through every rule in `.keelwright/stack-packs/*.md` whose "Enforce with" is `config`, `lint`, `format` or `types`, and apply it in the matching config file — unless the gate 3 review marked it not applicable. Use the exact settings and rule names the pack gives. Rules that duplicate each other across packs are applied once. When two packs fill the same task, combine them in that task (e.g. `check` runs each part) and say so in `.keelwright/scaffold.md`.

Record each applied rule in `.keelwright/scaffold.md`:

```markdown
# Scaffold

- Date: YYYY-MM-DD
- Generator: <generator>@<version> <options>
- Node.js used: <local version> (project pins <LTS>)

## Pack rules applied

| Rule | Where |
|---|---|
| ASTRO-01 | tsconfig.json `extends` |

## Pack rules not applied

| Rule | Why |
|---|---|
| ASTRO-08 | Not applicable: no Astro Actions (ADR-0005) |

## Pack files not applied

| Pack | File | Why |
|---|---|---|
| astro | `eslint.config.mjs` | Wires Astro into ESLint; the stack chose another linter (see the Stack table) |

## Left for the generate step

- <rules of kind hook / ci / review, which become hooks, CI checks and CLAUDE.md rules>
```

`hook` and `ci` rules are applied in steps 6–7 below; `review` rules are left to `generate`.

## 5. Structure, skeleton and theme

- Create the folders from the architecture overview's "Code structure" that the skeleton uses, and the **walking skeleton** for the type — placeholder text plain and short, no lorem ipsum, no invented content:
  - **web:** every P1 route with its layout, `<title>`, `lang` and a placeholder `<h1>` (see "The skeleton" in the web reference);
  - **mobile:** every P1 screen of the screen flow (`S-` IDs) as a route / screen with its title, reachable through the navigation model;
  - **game:** the GDD's scenes (title, play, game over…) wired so the game starts, moves between them and quits; one game rule in plain code with a test;
  - **ai:** the service entry point, one prompt file per `P-` ID in `prompts/` (the text the AI system design gives, or a short placeholder marked `[NEEDS CLARIFICATION]`), tool functions per `T-` ID as typed stubs that refuse to act, the model adapter reading its key from the environment, `evals/data/` from the eval plan, and the `eval` task running the graders over it (never run it here — it costs money; the step only checks it starts);
  - **library / CLI:** the package entry with every P1 `API-` item as a typed stub, the CLI entry with `--help` and `--version` when it's a CLI, and the package build.
- Theme (when `design/tokens.json` exists): copy `<plugin root>/scripts/tokens-to-css.mjs` to `scripts/tokens-to-css.mjs` and `<plugin root>/scripts/lib/tokens.mjs` to `scripts/lib/tokens.mjs`; add the `tokens` task; generate the theme — the output file's extension picks the target: `.css` for web (import it from the global stylesheet), `.ts` for a React Native app (e.g. `src/theme/tokens.ts`), `.dart` for Flutter (e.g. `lib/theme/tokens.dart`); where the styling pack says its system reads the theme. Bundle the fonts the visual identity names the way the framework or styling pack says, resolved like any other dependency.
- Binary assets (games, or apps with large media): `.gitattributes` with the Git LFS patterns from the asset pipeline.

## 6. Hooks, CI, dependency updates, environment

Follow "Git hooks" and "CI and dependency updates" in `reference/toolchains.md` (web: `reference/web-scaffold.md`): set up the chosen hook manager, CI service and dependency-update tool as their packs' Scaffold sections say, with the pack rules of kind `hook` and `ci` and every pack's **CI** needs. Whatever the tools, the hooks run gitleaks on staged changes and a Conventional Commits check on the message, and CI runs `check`, the build, the end-to-end tests and gitleaks. Pin every CI action and hook revision by SHA. List every environment variable the code reads in `.env.example`; never create `.env`.

## 7. Database

Only when `docs/architecture/schema.sql` exists. Use the database and migration tool the stack chose, as their packs say (their Generator, and the Files row of kind `migration` for where migrations live): set the tool up non-interactively, then copy the schema into its first migration (e.g. `<migrations folder>/<UTC timestamp>_init.sql`). With no migration tool chosen, plain SQL files in `migrations/` and a note in the summary that a migration runner is still to be chosen. For local development, run the database the way its pack says — don't add a platform just to run it.

From now on the migrations are the source of truth for the schema (spec 6.0).

## 8. Make it pass

1. What the end-to-end tool's pack says it needs before a run (e.g. downloading browsers or starting an emulator) — tell the user when it downloads something.
2. Run the `check` task, then `build` when the project has one, then `test:e2e` when it has one (e.g. `npm run check`, `uv run poe check`, `just check`; for `other`, the tech lead's commands). Fix every failure in the scaffold (never by weakening a check or deleting a test) and run again until all pass. Count each failing round with `STATE metric scaffold check-failures +1`. Editor-based engines have no tasks to run here.
3. Run `node "<plugin root>/scripts/scaffoldcheck.mjs"` and fix every issue until it passes.

## 9. Finish

1. Tell the user: what was created, the commands they'll use (e.g. `npm run dev`, `npm run check`; `uv run poe check`; `just check`), how to install the git hooks when the hook manager needs a step for it (its pack says, e.g. `uvx pre-commit install`), anything the preflight warned about, and that the scaffold is ready to commit (`git add -A && git commit -m "chore: scaffold project"` — the hooks run on that commit). For editor-based engines and `other`: that `docs/setup.md` is the next thing to do.
2. `STATE complete scaffold <manifest> <lockfile> <any hold-back ADR> <runtime pin> <each config file> <the hook manager's files> <the CI files> .env.example .gitignore <justfile> <docs/setup.md> .keelwright/scaffold.md` — only the files that exist; record configuration, not source folders: `src/`, `lib/`, scenes and prompts change with every feature and must not count as an edit to the scaffold. For a Python project the tasks live in `pyproject.toml`, so it is recorded like any manifest.
