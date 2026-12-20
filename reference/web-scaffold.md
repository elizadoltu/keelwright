# Web scaffold: the contract

<!--
Runtime rules for the `scaffold` step on web projects (spec 5.5): what every web project must have,
whichever tools the stack chose. How each chosen tool is set up — its generator, files, config and
commands — is in the Scaffold section of its stack pack, not here. `scripts/scaffoldcheck.mjs`
enforces the mechanical parts; keep the two in sync.
-->

## Versions

- Every dependency at the **exact** resolved version (`stack.versions`), with the package manager's exact-save setting (npm: `.npmrc` `save-exact=true`) and the lockfile committed.
- The runtime pinned: `.nvmrc` with the major version of the resolved Node.js LTS, and `package.json` `engines.node` set to the strictest `engines.node` among the installed packages, so contributors on an older supported Node.js aren't blocked.
- Packages the stack packs require that weren't resolved yet (plugins, configs, generators) are resolved now with `scripts/versions.mjs`, checked for peer conflicts, and added with `STATE set stack '{"versions": {…}}'`.
- CI actions pinned to a commit SHA: `scripts/versions.mjs github:<owner>/<repo>` prints the tag and its SHA (GitHub Actions: `uses: <owner>/<repo>@<sha> # <tag>`).

## Tasks

The task contract (`reference/toolchains.md`), as scripts of the chosen package manager. A web project has at least:

| Task | Does |
|---|---|
| `dev` | Development server |
| `build` | Production build |
| `preview` | Serve the production build locally (what the end-to-end tests run against), when the framework has one |
| `lint`, `format`, `format:check`, `typecheck` | The chosen linter, formatter and type check |
| `test` | Unit tests, single run |
| `test:e2e` | End-to-end tests of the acceptance criteria |
| `tokens` | Regenerate the theme from `design/tokens.json` (only when the project has tokens) |
| `check` | Everything fast, in order: any code generation the type check needs, `lint`, `format:check`, `typecheck`, `test`, and the tokens drift check. CI runs it on a fresh checkout, so it must not rely on files only a local `dev` or `build` created (a pack says when its framework generates such files) |

Which command fills each task comes from the packs' **Tasks** tables.

## What every web project has

| Area | Must have |
|---|---|
| Application | From the framework pack's **Generator**, then shaped to the architecture overview's code structure. A folder of that structure the skeleton leaves empty gets a `.gitkeep`, so a fresh clone matches what CLAUDE.md describes |
| Config | The packs' **Files** tables, each file applying the packs' `config`, `lint`, `format` and `types` rules |
| Theme | `scripts/tokens-to-css.mjs` + `scripts/lib/tokens.mjs` copied from the plugin; the generated theme imported by the global styles |
| Hooks | The chosen hook manager (its pack): gitleaks on staged changes before each commit, a Conventional Commits check on the message |
| CI | The chosen CI service (its pack): install from the lockfile → `check` → `build` → end-to-end tests (installing only what they need) → gitleaks; the commit check on pull requests |
| Dependency updates | The chosen tool: the packages and the CI actions, weekly, grouped |
| Environment | `.env.example` with every variable the code reads and no values for secrets; `.gitignore` covering the dependencies folder, build output, `.env*` except `.env.example`, `.keelwright/snapshots/`, `.claude/settings.local.json` |
| Database | When `docs/architecture/schema.sql` exists: the schema copied into the first migration of the chosen migration tool (its pack says where migrations live) |
| Tests | One unit test of a real helper the skeleton needs (not `1 + 1`); one end-to-end smoke test: every P1 route returns 200, has one `<h1>` and the right `lang` |

## The skeleton

The scaffold is a **walking skeleton**, not the features: every P1 route from the architecture overview exists with its layout, title, `lang` and a placeholder heading, the theme is applied, and every check passes. Feature code comes later, story by story.
