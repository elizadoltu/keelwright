# Changelog

All notable changes to KeelWright are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.7.0] — 2026-12-21

### Added — stack packs for desktop apps and client-rendered UIs

- **Six more shipped stack packs:** React 19, Vite 8, shadcn/ui 4, Electron 45, electron-builder and electron-updater 26, and Cloudflare R2 (Wrangler 4). They were researched as general-purpose packs with `research-pack.mjs --shipped` (2026-12-21, $15.77, all six valid). A project that picks these technologies now starts from them instead of researching them. As with every shipped pack, this doesn't make them more likely to be chosen.
- **Facts to verify on the next refresh:** findings from the first desktop kickoff are now research notes:
  - Electron's types and its sandboxed preload;
  - the create-vite template's files, which aren't Vite's requirements;
  - `shadcn init` fixing the preset;
  - R2's development URL, object locks and bucket-scoped tokens.

  The notes also say that `tsc -b`, not `tsc --noEmit`, type-checks a project whose root `tsconfig.json` only lists references. The git-hooks and Playwright packs pick that up when they are next refreshed.

## [0.6.0] — 2026-12-20

### Changed — the scaffold sets up the tools the stack chose (spec 5.5, Phase 4)

- **Scaffold section in every stack pack:** each pack now says how its technology is set up:
  - the generator and its non-interactive flags;
  - the files it needs and what they must contain;
  - the tasks it fills;
  - the command-line tools the machine needs;
  - what fixes a file after each edit;
  - what CI needs.
  The `scaffold` step follows these sections, and KeelWright no longer assumes Husky, Prettier, ESLint, Vitest, Playwright, Supabase or GitHub Actions.
- **Checks follow the choices:**
  - `scaffoldcheck` checks the policies (gitleaks and a Conventional Commits check in the hooks, pinned CI, dependency updates, the task contract), whichever hook manager, CI service or test tools were chosen, plus what each chosen tool's pack requires;
  - `preflight` checks the command-line tools the packs name;
  - the Claude Code hooks run the chosen formatter and linter.
- **Other toolchains:** Go, .NET, Java/Kotlin and others are set up with a setup document. The tech lead gives the command for each task (`stack.tasks`), and the hooks, CI and `CLAUDE.md` use them.
- **Shipped stack packs re-researched:** all ten now have a Scaffold section. A file that wires a technology into a tool the project didn't choose, such as an ESLint plugin in a Biome project, is recorded as not applied, with the reason.

### Changed — no default stack: every layer is chosen per project (spec 4.3, Phase 4)

- **No more defaults:** the `architecture` step no longer starts from a default stack and picks the main framework by ordered rules. For every layer the project needs, it:
  - uses the layer's decision pack, reused or researched at the start of the step after saying what researching costs;
  - drops the candidates the client's requirements (`TR-`) or the team's standards and avoided choices rule out, and those the pack's guard rules or a deprecated or archived package rule out;
  - shortlists 2–3 candidates and proposes weighted criteria; the tech lead confirms the weights for the main decision and the hard-to-reverse layers;
  - measures the shortlist's maturity signals and compares the candidates in a matrix;
  - checks that the chosen layers fit together, then recommends one.
- **Decision record:** ADR-0002 (the main decision) and one ADR per hard-to-reverse layer (data store, hosting, auth, backend, CMS) show the comparison. Every other layer is a row in the architecture overview's Stack table, with what was compared and why. `doccheck stack:.` checks the record against the state.
- **Stack references:** `reference/<type>-stack.md` holds deciding questions and the layers to decide, with no candidate order and no defaults.
- **Still in progress:**
  - No decision packs ship yet, so a project researches the ones it needs at the start of `architecture`.
  - Projects on Go, .NET, Java/Kotlin or another toolchain KeelWright doesn't scaffold get a setup document instead of a scaffold.
  - The eval cases still expect one framework each.

### Added — team preferences and the client's requirements on technology (spec 4.3, Phase 4)

- **Team preferences** — `/keelwright:profile team` records what the team knows and what the company prefers, requires or avoids:
  - **Skills:** each technology the team knows, `strong` or `some`.
  - **Prefer, required and avoid:** per layer (`hosting`, `auth`, `database`, …), each with its reason.
  - **Where they live:** `~/.keelwright/team.json`, or a shared file in a company repository (in `/keelwright:profile team`, choose **Use a shared team file**).
  - **Checks:** an entry can't be both wanted and avoided, and a layer has one company standard. Email addresses and anything that looks like a key or password are refused.
  - **Who changes them:** only a tech lead, a developer or someone without a role; everyone can see them.
  - **Used** by the `architecture` step: skills and preferences are weighed as team fit; required and avoided choices are hard constraints.
- **The client's requirements on technology** — the client brief has a new section of `TR-` rows. Each row gives what the requirement concerns in plain words, the client's words and where they said it: their cloud, sign-in, code hosting, systems to connect to, data location. They're recorded, never chosen. The `brief` step asks about them, the PRD cites them by ID, and `doccheck` checks them. The brief's word limit is now 800.

### Added — decision packs and maturity signals (spec 4.8, Phase 4)

- **Decision packs:** one researched file per decision, such as the web framework, the database or hosting. For each candidate it records:
  - facts: toolchain, licence, cost;
  - ratings on the criteria that differ between candidates, each with a source;
  - when it fits, and its deal-breakers;
  - the guard rules that change a choice.

  A pack never names a winner. Packs are cached in `~/.keelwright/decision-packs/` and reused across projects for 90 days. `packs.mjs --decision` plans, installs, validates and saves them. 34 decisions are listed for research (`decision-packs/shipped.json`); none ships yet.
- **Maturity signals:** `scripts/signals.mjs` measures a decision's candidates live:
  - downloads and their trend (npm, PyPI, crates.io, pub.dev);
  - releases and deprecation;
  - GitHub stars, contributors, recent commits and archived status;
  - recent incidents on a hosted service's status page.

  It's free, and the numbers are never stored in a pack.

## [0.5.0] — 2026-11-23

### Added — the account manager (spec 5.7)

From research on what account managers do in software agencies: they own the client relationship and the commercial side — what was agreed, change requests, what the client is told — while the project manager owns delivery.

- **Client brief** — a new `brief` step and `client-brief` document (`docs/client/brief.md`), only for a project delivered for a client: stakeholders and who signs off, contract type, deadline and change-request process, agreed scope, exclusions and assumptions, how the client wants updates. It shares gate 1 with the PRD; the PRD builds on it. The account manager runs it (the PM when there is none); internal projects skip it.
- **Questions for the client** — `(am)` now means *only the client can answer*. `/kickoff questions` gathers them from every document (`STATE markers --all`) into one plain-language message, and writes the client's answers back.
- **Scope change log** — approving the PRD or the feature breakdown records the agreed scope in the state; `STATE scope` lists stories and features added, dropped or moved since. On a client project each becomes a `CH-` row in `docs/client/changes.md` before the edit is accepted, and the account manager decides: change request or in scope. `/kickoff scope` shows them.
- The account manager now runs the interview (the client's context) and the brief; the PRD and features are the PM's and BA's.
- States from earlier versions get the new step: skipped when the pipeline is already past it.

## [0.4.0] — 2026-11-23

### Changed — each role produces its own part (spec 5.7)

From the first kickoff run by a project manager in Claude Desktop: the PM was asked technical questions and shown the stack, the diagrams and the scaffold.

- **Two new roles:** tech lead (`lead`) and designer (`design`), with their working sets, doctor order and question tags.
- **Every step has owners** (`owners` in `scripts/lib/pipeline.mjs`). A project manager, business analyst or account manager runs the interview, the PRD and the feature breakdown (and the PM and BA `publish`); the designer runs `design`; the tech lead or a developer runs everything else — and every step, so a solo developer still gets the whole kickoff. No role: every step, as before. `/adopt`'s create-mode steps are technical.
- **Hand-offs:** `STATE next --role` returns the person's next step, or a hand-off naming who is next; `/kickoff` and `/adopt` stop there and say so. `STATE start --role` refuses another role's step, and `STATE approve <gate> --role` approves only the person's part of a shared gate (gate 2 is the tech lead's, the PM's and the designer's).
- **The stack moved from `prd` to `architecture`:** the PRD states requirements and constraints, never a framework or a version; the tech lead chooses the stack, resolves versions and writes ADR-0002 at the start of `architecture`, after asking the technical questions the interview left as `(lead)`. The interview never asks a non-technical role a technical question.
- Evals: `primary`, `toolchain`, `adrs` and `versions` apply once `architecture` has run; `support-dashboard` now stops at gate 2; `pm-kickoff-booking` expects no stack (new `no-stack` grader) and the membership-app question tagged `(lead)`.

### Changed

- The plugin and marketplace descriptions, the README status and the spec header describe what is built: `/start`, `/kickoff`, `/adopt` with audit mode, `/doctor` with the security audit, and `/profile`.

## [0.3.0] — 2026-11-23

Phases 1–3 of the roadmap (spec 9): `/kickoff`, `/adopt` (create and audit mode), `/start`, the doctor with the security audit and the deep review, and profiles. Earlier work was never released under its own version; installs of `0.1.0` get all of it with this version.

### Fixed — from the first run of the Phase 3 cases

- The deep review merges the same problem reported from two areas (same file, category and nearby line) and asks each area only for fixes in its own files, leaving dependency advisories, secrets in history and missing RLS to the mechanical checks. The first real run reported the injection and the missing admin check twice.
- Eval graders: `doccheck`, `retro-adrs` and `cited-files` accept a cited folder (`src/routes/`); `cited-files` skips the Gaps section's proposals, "no `.nvmrc`" statements and files `generate` writes later, and resolves a bare file name against the folder in the same row. All six Phase 3 cases pass on re-grading ($10.79 for the run).

### Added — Phase 3 evaluation cases (build step 7)

- Six eval cases: `/start`'s routing (`start-notes`, `start-code`), the doctor and audit mode on a drifted hand-made setup (`doctor-drift`), role-tagged questions in a kickoff run by a project manager (`pm-kickoff-booking`), the threat model of an adopted project (`adopt-security-shop`), and the deep security review with five planted vulnerabilities (`security-shop-deep`). Graded by eight new code graders: `route`, `doctor-found`, `only-keelwright`, `marker-roles`, `threat-surface`, `planted-found`, `findings-real`, `mechanical-found`.
- The eval runner: `command` and `deep` cases, fixtures shared from `evals/fixtures/`, scripted git history (a secret only in an earlier commit, assembled at run time so none is committed here), and a profile folder per run — without it every run since profiles would have stopped at the profile question.

### Fixed

- `generatecheck` (and so the doctor) reports a rule scoped to folders that existed and are gone — it never loads. Found by the `doctor-drift` fixture.

### Added — profiles (Phase 3, build step 6)

- `/profile` (`commands/profile.md`, `scripts/profile.mjs`, spec 5.7): your name, role (developer, project manager, business analyst, account manager) and defaults (Jira project, Confluence space, language) in `~/.keelwright/profile.json` — personal, never in the repository, never an email address. `/kickoff`, `/adopt` and `/doctor` ask once on the first run.
- The role never changes the document set. It decides the **working set** — the documents shown in full at review gates and rated in the report, with the rest summarised in a line each — and which open questions you're asked: questions are now tagged with the role that can answer them (`[NEEDS CLARIFICATION (pm): …]`), `STATE markers --role` lists yours and counts the ones waiting on others, and another role's questions never block your approval.
- The name fills documents' `owner` and ADR-0001's decision-makers; the Jira project and Confluence space prefill `publish`. The doctor shows its areas in the role's order and terms; its committed record doesn't change. A project manager is offered pm-skills workflows when it is installed.

### Fixed — from the skier-portfolio run

- `implement-story` and `implement-change` have a **Look at it running** step for projects with a UI: start the app, look at every changed screen at phone and desktop width, and for animated or scroll-driven work capture screenshots at several scroll positions. The run's tests passed while the first review of the site found nine broken scroll animations. `generatecheck` requires the step for web, mobile and game projects, and audit mode offers to add it.
- The doctor reported a repository with no commits as "not a git repository". It now says so as a finding: the hooks, gitleaks and CI have never run, and audit mode offers to commit the work in reviewable steps.
- `deep.mjs --plan` names the right step to write a threat model (`/kickoff architecture` or `/adopt document`).

### Added — the deep security review (Phase 3, build step 5)

- `/doctor security --deep --max-cost <usd>` (`scripts/deep.mjs`, spec 7.7): a model reviews the code area by area — sensitive paths and entry points from the threat model first, at most 15 areas of up to 60 files, tests left out — as the project's `security-reviewer`, or the plugin's new read-only `security-auditor` agent (`agents/security-auditor.md`) when it has none. A second, independent call tries to disprove each finding; disproved ones and ones citing code that doesn't exist are dropped. **Costs money**: `--max-cost` is required and hard (each call's own `--max-budget-usd` is what's left), unverified findings are never reported, and areas it doesn't reach are listed as not reviewed. `--plan` lists the areas for free; `--area` reviews one.
- The findings go to `.keelwright/security/deep.json` (git-ignored) and every later audit carries them (check `deep`) until fixed, accepted or the cited file is gone; audit mode fixes them. With Jira connected, critical and high findings become `security` issues when the user asks.

### Added — audit mode (Phase 3, build step 4)

- `/adopt` on a project with a Claude setup (or a complete KeelWright pipeline), and `/adopt audit`, is **audit mode** (spec 7.4): it runs the doctor and offers a fix for each finding — a leaked secret first (rotate, then an environment variable or `.gitleaksignore`; history is never rewritten), then a diff for drift in the setup and documents, the `gaps` fix guide for missing tooling, a dependency upgrade within its major (one per package, to the highest fixed version), the step to re-run, a command, or the open questions to answer. Each is applied only on approval. `/start` routes projects with a Claude setup here.
- `scripts/audit.mjs` (`plan`, `check`, `decide`, `accept`, `status`): a fix is recorded as applied only once the doctor no longer finds it; declined fixes need a reason and aren't offered again; security risks are accepted for at most 90 days in `security-accepted.json`. Decisions go to `.keelwright/audit.md`; security decisions only to the git-ignored `.keelwright/security/`.

### Added — `/start` (Phase 3, build step 3)

- `/start` (`commands/start.md`): one command that looks at the folder and picks the route (spec 5.0) — a pipeline in progress continues in its mode; an empty folder, or one with only notes, specs or a PRD, gets `/kickoff` with the notes as its input; code without a Claude setup gets `/adopt`; code with a Claude setup, or a finished pipeline, gets the doctor. It says what it found, why, and what the route will produce and skip before running it. A fresh scaffold (at most 3 commits and 25 code files), code only in a subfolder, a Claude setup with no code, or code KeelWright doesn't know is unclear: it asks, showing what it found. An unsupported monorepo or toolchain still stops with its explanation. `/kickoff` and `/adopt` stay as overrides.
- `analyse.mjs --preflight` returns the route (`route.to`, `why`, the facts it rests on); `/adopt` points projects with a Claude setup to the doctor.

### Added — threat model and generated security reviewer (Phase 3, build step 2)

- New catalog document `threat-model` (`docs/security/threat-model.md`, `templates/threat-model.md`): assets and personal data, roles, entry points, `SEC-` risks with where, mitigation, how it is enforced and a status, and the sensitive paths. Included when there is something to attack. `/kickoff` writes it in `architecture` (risks `planned`); `/adopt` writes it as built in `document`, citing the files that enforce each mitigation and recording unprotected risks as `open`.
- `reference/security.md`: the framework edition per project type — OWASP Top 10 (2025), MASVS 2, LLM Top 10 (2025), API Security Top 10 (2023), supply chain for libraries and CLIs — and what the reviewer always checks.
- `doccheck threat-model`: a known framework edition, every risk with a mitigation, enforcement and a valid status, sensitive paths; a `mitigated` or `open` risk must cite files that exist. `SEC-` IDs join the cross-document ID check.
- `generate` writes a read-only `security-reviewer` agent, a `security-review` skill and `.claude/rules/security.md` (scoped to the sensitive paths) when there is a threat model; `implement-story` / `implement-change` hand off to it on sensitive changes, and the `docs-keeper` keeps the threat model current. Without a threat model the `reviewer` gets a short security checklist instead.
- `generatecheck`: with a threat model, the security reviewer must exist, be read-only, name the threat model's framework edition and cite only `SEC-` IDs it defines; the skill and a path-scoped `security.md` rule must exist.
- The doctor's security audit compares the threat model with the code: a `mitigated` risk whose enforcing file is gone (medium), a table in the migrations the threat model never mentions (low).

### Added — security audit, mechanical checks (Phase 3, build step 1.1)

- `/doctor` has an **Application security** area, and `/doctor security` runs only it (spec 7.7): every locked dependency, direct and transitive, from npm, pnpm, yarn, bun, uv, Poetry, PDM, Pipenv, Cargo and pub lockfiles, checked against OSV.dev — severity from the advisory or its CVSS score, aliases merged, the lowest fixed version named; gitleaks over the whole git history, redacted, one finding per secret; Supabase / PostgREST tables without row-level security (high) or without a policy (low), following the migrations in order; `.env` not git-ignored and CI actions not pinned to a SHA; Semgrep when it's installed. Fails on an open critical or high finding.
- The findings go to `.keelwright/security/audit.md` and `audit.json`, a folder that git-ignores itself, so open vulnerabilities are never committed; `doctor.md` keeps only the counts per severity. Accepted risks go in `.keelwright/security-accepted.json` with a reason and an end date at most 90 days away, after which they're open again.
- Only package names and versions leave the machine (to OSV.dev); `--offline` skips the network and marks the dependencies "not checked", never a pass.

### Added — the doctor (Phase 3, build step 1)

- `/doctor` (`commands/doctor.md`, `scripts/doctor.mjs`): the project's health as it is today, per area — Claude setup (commands, paths and settings that no longer match; KeelWright's own conventions only for KeelWright projects), docs vs code (cited files since deleted, broken references, open questions, reviewed documents edited since approval), stack (packs researched for another major, old packs, recorded end-of-life gaps), tooling and security (the open gaps, declined ones), process (commits off the documented style, hooks not installed in the clone). Each finding names its fix. Mechanical and read-only: no model calls, no network; the record and its history go to `.keelwright/doctor.md` and `.keelwright/doctor.json`. Delivery checks come next.

### Added — logo

- The official KeelWright logo in `#FF4C24`: `assets/logo.svg` (also `assets/logo.png`, 512×512) and `assets/social-preview.png` (1280×640) for the GitHub social preview. Shown at the top of the README.

### Added — `/adopt` create mode (in progress)

- Spec 5.2.1: how `/adopt` describes an existing project and builds the Claude setup on top of it — `analyse → { document, research } → gaps → generate → publish`, two gates, never changing application code or dependency versions; the Phase 2 build order.
- `scripts/analyse.mjs`: the facts about an existing repository — toolchain and package manager (npm, pnpm, yarn, bun, uv, Poetry, pip, Cargo, Flutter), runtime pins, dependencies with their locked versions, frameworks and matching stack packs, tasks (npm scripts, poe, just, Make, tox, nox) mapped to the task contract with the project's own runner, the tooling in place, what CI runs, docs and other tools' instruction files, monorepo markers, and gaps.
- `steps/analyse.md` and `templates/analysis.md`.
- The `/adopt` command (`commands/adopt.md`): checks the repository before creating any state (`analyse.mjs --preflight` — an existing Claude setup, a monorepo, an unsupported toolchain or no project stops it), offers a `keelwright-adopt` branch, keeps the user's notes in `.keelwright/input.md`, and runs the adopt pipeline with gates, `status`, `report` and step re-runs. It runs `analyse` and gate 1; The rest of the pipeline is below.
- The state CLI knows both pipelines: `init --mode adopt`, `mode`, `steps --mode`; status and report show the mode. States written before this have no mode and stay kickoffs.
- `/kickoff` sends a project being adopted to `/adopt`, and offers `/adopt` when the folder already holds a project.
- The `document` step: the architecture overview as built and ADRs recorded retroactively (`templates/adr-retroactive.md`), in the project's own ADR folder and numbering; alternatives and decision-makers are left as "Not recorded" rather than invented. `doccheck adr-retro` checks each one cites files that exist.
- `research` in `/adopt`: packs for the stack in use, at the major versions in use; a pack rule that contradicts the project's recorded convention is flagged at the gate.
- The `gaps` step: each tooling gap fixed with the project's own tools, shown as a diff and applied only on approval, one by one; decisions recorded in `.keelwright/gaps.md`; nothing committed, no application code or dependency version changed. New gap `check-task` (lint, types and tests exist but no single check task).
- `generate` in `/adopt`: rules from the conventions the user kept, the project's own commands, hook config from its own formatter and linter (`analyse.mjs --hook-config`), an `implement-change` skill, the existing CONTRIBUTING.md kept and extended. `generatecheck` knows adopted projects: only their own task commands, their ADR folder, a required hook config; pack rules set aside in `.keelwright/generate.md` aren't required.
- `publish` in `/adopt`: Confluence, titled with the project's name from the analysis or manifest.
- Workspace repos (npm / pnpm / yarn workspaces, one lockfile, up to six Node.js workspaces) are adopted as one project from the root: per-workspace dependencies, frameworks, tasks run from the root and tests; gaps across workspaces; a hook config that runs each workspace's tools from its folder (`format-on-edit` takes a `cwd`); `generatecheck` accepts workspace commands (`--workspace`, `--filter`, `yarn workspace`). Other monorepos still stop, with the reason.
- Eval cases for `/adopt` on three sample repositories (`adopt-orders-api`, `adopt-etl-python`, `adopt-workspace-app`): the runner starts from a committed copy of the repo and records every file's hash before and after; graders check that every cited file exists, that no code changed, the planted conventions, gaps and versions, the ADR folder, retroactive ADRs and pack majors.
- `analyse`: scripts that only `echo` (npm's default `test`, "No tests yet") are not tasks; TypeScript is found in workspace `tsconfig.json` files.
- The first real `/adopt` run, on a two-workspace web app (`evals/runs/2026-11-18-esn-fm.md`): 29 documents used as-is, 8 tooling fixes applied, no code changed.

### Changed

- `doccheck` no longer reads code in backticks (`req.body`, `res.status(500)`) as a cited file, and now checks dotfiles such as `.nvmrc`.
- `/kickoff` and `/adopt` run `STATE start` as a command of its own, before any work, so a refused combined command can't lose it; headless runs may read git history.
- The eval runner approves a gate in a fresh session, so the approval doesn't pay for the earlier steps' context.
- Stack packs: `plan` and `install` pick the cached pack for the project's major, not just the newest; the user cache keeps one file per pack and major (`<id>@<major>.md`), so a pack for an older major no longer replaces the current one.
- `doccheck` type `analysis`: every convention cites a file that exists and says whether the code follows it consistently.

### Fixed

From the first real run (`evals/runs/2026-11-17-portfolio-26.md`):

- Web scaffold: the `check` script runs the framework's type generation first (`astro sync`), so CI passes on a fresh checkout; `scaffoldcheck` reports an Astro `check` that doesn't.
- Web scaffold: folders of the code structure that the skeleton leaves empty get a `.gitkeep`; `generatecheck` reports an empty folder named in `CLAUDE.md` or the rules, since git wouldn't keep it.
- Generated `tokens.css`: dark colours also apply under `[data-theme='dark']`, and the system setting is ignored under `[data-theme='light']`, so a Dark / Light toggle works without hand-written CSS.
- CI: the gitleaks job gets `pull-requests: read` when the workflow restricts permissions (it failed with a 403 on pull requests); `scaffoldcheck` reports it.
- Run metrics: the `status:` line that approval sets is no longer counted as a user edit; a step whose work happened before `STATE start` is reported as "not measured" instead of a near-zero time, and `complete` warns.

### Added

- `publish` step: features become Jira epics, stories become stories under them (with acceptance criteria and requirements), deferred items and technical debt optionally become tasks; every document in `docs/` becomes a Confluence page under one root page. Through the Atlassian Rovo MCP server (v2) with the user's own login; the plan is shown and approved before anything is written; re-runs update instead of duplicating, and nothing is deleted.
- `scripts/publish.mjs` (plan, config, record, status) and the record `.keelwright/publish.json`.

- Every project type: mobile, game, AI / LLM and library / CLI / API, alongside web. Each has stack rules in `reference/<type>-stack.md` (the main decision checked in order and compared with 2–3 alternatives — Expo / Flutter / native; Godot / Phaser / Unity / Unreal; Python or TypeScript with a model provider comparison; the users' language for libraries, Rust for single-binary CLIs), type-specific interview topics, and its documents: screen flow, store release checklist and an offline / sync ADR for mobile; GDD and asset pipeline for games; AI system design and eval plan (with cost and latency budgets) for AI; public API surface for libraries.
- Toolchains (`node`, `python`, `dart`, `rust`, `godot`, `editor`): `reference/toolchains.md` and `scripts/lib/toolchains.mjs` define the task runner (npm scripts, poethepoet, just), lockfiles, runtime pins, git hooks (Husky, or pre-commit with gitleaks and Conventional Commits), Dependabot ecosystems and hook commands. Scaffolding for each, with written setup instructions (`docs/setup.md`) for editor-based engines.
- `scripts/versions.mjs`: PyPI, crates.io and pub.dev packages, CPython, Flutter (with its Dart SDK), Rust, Godot and Unity LTS; checks `requires-python`, a crate's `rust-version` and a Dart package's SDK constraint.
- `scripts/toolchains.mjs`: required tasks and hook configuration per toolchain.
- `doccheck` types for the type-specific documents: screen flow (screens and a navigation diagram), GDD (core loop, cut list), AI system design (prompts; tools with side effects need confirmation), AI eval plan (thresholds, cost and latency budgets), API surface (items, versioning), with word limits.
- The theme from `design/tokens.json` can also be a TypeScript object (React Native / Expo) or a Dart class (Flutter).
- Skills for generated projects: `change-prompt` (AI) and `change-public-api` (libraries).
- Eval cases for each new type: `habit-tracker-mobile`, `roguelite-game`, `support-assistant-ai`, `csv-validator-cli`; graders for the toolchain and expected ADRs; the versions grader checks the toolchain's registry.

- `generate` step: CLAUDE.md (under 200 lines), path-scoped `.claude/rules/` from the stack packs' review rules (duplicates merged, not-applicable rules left out), the `reviewer` (read-only), `tester` and `docs-keeper` subagents, the `implement-story`, `new-adr` and `new-component` skills, Claude Code hooks and settings, and CONTRIBUTING.md — all from the same facts.
- Claude Code hook scripts for generated projects: `guard-files` (accepted ADRs, generated files, secrets via gitleaks), `format-on-edit` (Prettier + ESLint fix), `check-on-stop` (`npm run check`).
- `scripts/generatecheck.mjs` and `templates/claude/`.
- `scaffold` step (web): preflight, the framework's official generator pinned and non-interactive, exact versions, configuration from stack-pack rules (recorded in `.keelwright/scaffold.md`), theme from tokens, Husky + lint-staged + commitlint + gitleaks, CI with SHA-pinned actions, Dependabot, passing unit and E2E smoke tests.
- `scripts/preflight.mjs`, `scripts/scaffoldcheck.mjs`, `scripts/tokens-to-css.mjs`; `reference/web-scaffold.md` with the standard npm script names.
- `scripts/versions.mjs` resolves GitHub release tags to commit SHAs (and uses `GITHUB_TOKEN` when set).
- `research` step and gate 3: one stack pack per technology, reused when fresh (under 90 days, same major version) or researched live with sources; packs are installed into the project for review and saved to `~/.keelwright/stack-packs/` after approval.
- `scripts/packs.mjs` (plan, install, validate, save), `templates/stack-pack.md`, `steps/research-pack.md`.
- `scripts/research-pack.mjs` and the first shipped packs in `stack-packs/`: the default web stack and Astro.
- Evaluation suite (`evals/`): three cases (frontend rules 1, 3 and 5), a runner that drives headless Claude sessions through the interview and gates, code graders and two model judges, pass rates per grader, cost limit.
- CI: `Evals` workflow (smoke on PRs labelled `evals`, full suite weekly and on demand) and a reminder when a PR changes files the evals cover.

- `architecture` step (web): architecture overview with routes, C4 workspace, ERD + schema when data is stored, further ADRs.
- `features` step: story-map feature breakdown with a walking-skeleton MVP slice, and the deferred backlog (`BL-`, `TD-`).
- `design` step: visual identity and W3C DTCG design tokens with light and dark modes.
- `doccheck` checks for design tokens (structure, references, WCAG AA contrast), cross-document IDs and links, and the C4 workspace.
- Architecture overview template: a Routes section for web projects.
- Run metrics recorded automatically in `.keelwright/metrics.json`: runs and time per step, open questions at each gate, how much of each document the user edited at review, edits after approval, step counters.
- `/keelwright:kickoff report`: scorecard and per-document ratings, written to `.keelwright/report.md`.
- Spec section 8: test projects and evaluation (run metrics, evaluation suite, improvement loop).
- `interview` step (web): project type detection, gap analysis against the input, short rounds of questions, `.keelwright/interview.md`.
- `prd` step (web): document set from the catalog, frontend selection and right-sizing, live version resolution, PRD, ADR-0001 and stack ADRs; gate 1 approval finalises their status.
- `scripts/versions.mjs`: latest stable versions from npm, Node.js LTS and GitHub releases, with a peer-dependency check across the set.
- `scripts/doccheck.mjs`: document checks (length, placeholders, acceptance-criteria form, FR→story traceability) that steps must pass.
- `reference/`: web stack rules and document catalog for the steps to read at runtime.
- Plugin skeleton: manifest, marketplace entry, MIT license.
- `/keelwright:kickoff` command with the pipeline loop, review gates, edit detection after approval and single-step re-runs.
- State CLI (`scripts/state.mjs`) for `.keelwright/state.json`.
- Step instruction stubs for all nine pipeline steps (not implemented yet).
- Document templates: PRD, ADR (and fixed ADR-0001), backlog, development workflow, architecture overview, C4 workspace, ERD + SQL schema, feature breakdown, visual identity, screen flow, store release checklist, GDD, asset pipeline, AI system design, AI eval plan, public API surface.
- Specification (`keelwright-spec.md`).
- CI: tests on Node.js 22 / 24 / 26 and plugin validation on every pull request; Dependabot for GitHub Actions.
- Contributor documentation: contributing guide, code of conduct, security policy, issue and pull request templates.

### Changed

- The Claude Code hooks read `.claude/hooks/config.json` for the formatter, linter and check command, so the same scripts serve every toolchain (without it they keep the Node.js defaults).
- `scaffoldcheck`, `preflight` and `generatecheck` check each toolchain's own files, tasks and tools; libraries may declare ranges for runtime dependencies.
- The stack's main decision is recorded as `stack.primary` (was `stack.frontend`); the eval grader is now `primary` and still reads older runs.

- `STATE set stack` merges nested objects (versions, packs, layers) key by key.
- `prd` step: the problem statement comes only from the input and interview; assumptions and risks stay in their table. Version hold-back ADRs are named `NNNN-hold-<package>-at-<version>.md`.

[Unreleased]: https://github.com/elizadoltu/keelwright/commits/main
