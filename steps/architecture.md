# Step: `architecture`

Choose the stack and describe how the system is built — the tech lead's step (spec 5.7): every layer chosen from researched decision packs and weighed against the requirements, the constraints and the team's preferences (spec 4.3), versions resolved live, the architecture overview with routes, the C4 model, the data model, the threat model, the AI system design and eval plan, the public API surface, and any further decisions. Only the documents in the chosen document set.

**Reads:** `docs/prd.md`, `docs/client/brief.md` if it exists (the client's requirements on technology, `TR-`), all ADRs in `docs/decisions/`, `.keelwright/interview.md`, the state (`STATE status --json`: document set and `stack`), the type's stack reference (`<plugin root>/reference/<type>-stack.md`: `web`, `mobile`, `game`, `ai`, `library` — the deciding questions and the layers), the decision packs, the team's preferences, `<plugin root>/reference/toolchains.md`, `<plugin root>/reference/catalog.md`, `<plugin root>/reference/security.md` (when `threat-model` is in the set), and the templates `architecture-overview.md`, `c4-workspace.dsl`, `erd.md`, `schema.sql`, `threat-model.md`, `ai-system-design.md`, `ai-eval-plan.md`, `api-surface.md`, `adr.md`. On a re-run: the existing outputs.
**Produces:** the stack in the state; the decision packs used, in `.keelwright/decision-packs/`; `docs/decisions/0002-<main decision>.md`, one ADR per hard-to-reverse layer and per held-back version; and, only those in the document set, `docs/architecture/overview.md`, `docs/architecture/c4/workspace.dsl`, `docs/architecture/erd.md` + `docs/architecture/schema.sql`, `docs/security/threat-model.md`, `docs/ai/system-design.md`, `docs/evals/plan.md` + `evals/data/`, `docs/api-surface.md`, further ADRs (the next free number).
**Gate:** Gate 2, shared with `features` and `design` — each approved by its own owner.

**Who runs it:** a tech lead or a developer. The command refuses it for other roles and hands off.

Scripts (from the plugin root): `PACKS` = `node "<plugin root>/scripts/packs.mjs"`, `SIGNALS` = `node "<plugin root>/scripts/signals.mjs"`, `PROFILE` = `node "<plugin root>/scripts/profile.mjs"`, `VERSIONS` = `node "<plugin root>/scripts/versions.mjs"`.

The approved PRD, the approved client brief and accepted ADRs are the source of truth. This step adds the technical decisions; it doesn't change requirements. If a requirement can't be met as written, say so at the gate as a `[NEEDS CLARIFICATION (pm): …]` in the overview — never edit the approved PRD. If an accepted decision doesn't work, write a new ADR that supersedes it and say so at the gate.

This step always runs: even with none of the architecture documents in the set, the stack is chosen here.

**There is no default stack.** Every layer is chosen for this project from its decision pack. A pack describes candidates and never ranks them; the recommendation is made here, from this project's requirements, constraints and team — and the tech lead decides at gate 2.

## 0. What is known

- **Technical questions.** The interview leaves technical questions to the tech lead: the `(lead)` and `(dev)` questions in `.keelwright/interview.md`'s open questions and the PRD's open questions (hosting, an existing system to integrate with). Ask the ones that change a decision below in one round (AskUserQuestion, at most 4). Record the answers in `.keelwright/interview.md` under a new round headed "Technical questions (architecture)". The PRD's markers stay as they are — it's approved; the answer goes into the ADR that uses it.
- **The client's requirements on technology** — the brief's `TR-` rows (a client project). Map each to the layers it constrains (where it runs → `hosting`; sign-in → `auth`; code hosting → `ci`; data location → `hosting` and `database`). They are hard constraints.
- **The team's preferences:** `PROFILE team show --json`. Skills and `prefer` entries are weighed (team fit); `required` and `avoid` entries are hard constraints. With none recorded, say so in one line and go on — offer `/keelwright:profile team` for next time; never guess the team's skills.
- **On a re-run** with a stack already in the state: compare the team's entries with `stack.preferences.used`. If they changed, show what changed and which layers it could change, and ask before re-deciding anything.

## 1. Choose the stack

Follow spec 4.3 for **the main decision first**, then each other layer in the order of the reference's layer table.

### 1.1 Need

For every layer in the type's table: is it needed? Cite the requirement IDs that need it, or leave it out with the reason (`STATE` records `"choice": "none"`). A mostly static site needs no backend and no database; its content can be Markdown in the repository. A small dynamic feature (a contact form, a newsletter sign-up) is handled inside the chosen framework or by a service, not by adding a layer. Leaving out a layer with its own ADR in the table is an ADR too ("No database").

### 1.2 Decision packs

`PACKS plan --decision <the needed layers' ids> --json` says, per pack, `reuse` or `research` (none yet, older than 90 days, or invalid).

- **Reuse:** `PACKS install --decision <ids>` copies them into `.keelwright/decision-packs/`.
- **Research:** tell the tech lead which packs are missing and what researching costs — each is a web research of several candidates, a few minutes and this session's tokens per pack — and ask (AskUserQuestion): **Research them all** · **The main decision and the hard-to-reverse layers only** (the other layers are compared in this run from the candidates' official documentation, without a pack, and say so in the Stack table) · **Stop here**. Research each following `<plugin root>/steps/research-decision.md`, with `.keelwright/decision-packs/<id>.md` as the output file and the candidates the reference or `PACKS list --decision` names as the start; packs are independent, so research them in parallel where you can. Then `PACKS save .keelwright/decision-packs/<id>.md`, so the next project reuses them.
- `PACKS candidates <id> --json` lists a pack's candidates with their toolchain, the stack packs they need, their signal specs, and **whether KeelWright scaffolds them** — a fact for the gate, never a criterion.

### 1.3 Constraints — hard filters

A candidate that fails one is out, with the reason:
- the client's `TR-` rows for this layer;
- the team's `required` (then it is the only candidate; if the pack doesn't cover it, add it to the pack with `research-decision.md` before relying on it) and `avoid` entries — the tech lead can override an `avoid` with a reason, recorded in the ADR or the Stack table;
- existing systems the project must work with, the platforms, licences, data residency and compliance (the PRD's NFRs), budget ceilings;
- the pack's guard rules that rule it out for this project;
- a deprecated package or an archived repository (the maturity signals, 1.5).

### 1.4 Shortlist, criteria and weights

- **Shortlist** the 2–3 candidates that pass and fit this project best, from the pack's **Fits when** and **Deal-breakers**.
- **Criteria:** the pack's criteria that matter here, each tied to the requirement IDs (or `TR-` rows, or team preferences) that make it matter, each with a proposed weight: high, medium or low. Add **team fit** when the team's skills or `prefer` entries touch the shortlist: rated from them (`strong`, `some`, none).
- **Weights for the main decision and the hard-to-reverse layers:** the tech lead confirms or changes them in one round before the comparison (AskUserQuestion: one question per layer, at most 4 a round; the proposed weights as the first option, a change through "Other"). For the other layers the proposal stands unless they ask.

### 1.5 Compare

- **Measure** the shortlist: `SIGNALS --decision <id> <candidate ids>` (free; never written into a pack). Its numbers are evidence for maturity, adoption and activity criteria; a `+` is a lower bound. A deprecated package or archived repository is out (1.3).
- **The matrix:** each criterion, its weight, and each shortlisted candidate's rating with its evidence — the pack's rating and source, or a signal. A shortlisted hosted service's pricing page is read again now: prices change.
- **Recommend** from the high-weight criteria first, saying what the recommendation gives up. Never reduce the matrix to one score.

### 1.6 Fit as a set

The chosen layers must work together:
- **Versions as a set:** resolve everything the scaffold will install directly — the runtime, each chosen candidate's packages (its Signals specs and its stack packs' packages in `<plugin root>/stack-packs/shipped.json`) — plus `github:gitleaks/gitleaks`: `VERSIONS <runtime> <packages…> github:gitleaks/gitleaks` (runtimes: `node`, `python`, `flutter`, `rust`, `godot`, `unity`; packages `npm:`, `pypi:`, `crates:`, `pub:`; tools released on GitHub `github:<owner>/<repo>`). In the compatibility report: `conflict` → hold the newer package back to the newest compatible version (`npm:<pkg>@<range>`) with an ADR; `missing` → add the peer if the project installs it directly, else note it; `unknown` → check the range by hand. Re-run until there are no conflicts. Never write a version that didn't come from the script — except for software with no machine-readable release feed (Unreal Engine, Xcode, Android Studio): its official release notes, with the URL next to the version.
- **Platform fit** the packs describe: the framework and its host's adapter, data access and the database's driver, auth and the framework, the toolchains together.
- A misfit sends the layer back to 1.4.

### 1.7 Record

- **Toolchain:** the main decision's (`PACKS candidates`): `node`, `python`, `dart`, `rust`, `go`, `dotnet`, `jvm`, `godot`, `editor` or `other`. When KeelWright doesn't scaffold it, say at the gate that the scaffold step writes a setup document instead.
- **Conventions:** which of Clean Architecture, Atomic Design and Humble Object apply and at what scale (the reference says which usually do).
- `STATE set stack '<json>'` with:
  - `resolvedAt`, `toolchain`, `versions` (`{ name: version }`);
  - `primary`: `{ "choice", "compared": [<the alternatives>], "decisionPack": "<id>@<researchedAt>", "reason" }`;
  - `layers`: `{ "<decision id>": { "choice" ("none" when left out), "compared", "reason" (with requirement IDs), "decisionPack", "adr" (the ADR's number, for the hard-to-reverse layers), "hard": true (only for a layer the tech lead calls hard to reverse beyond the reference's) } }`;
  - `preferences`: `{ "date": <the team file's updatedAt>, "used": [the entries that decided something, as `team show` lists them] }` — omit when none were used.

If an open question blocks a decision (e.g. whether a form must store submissions), choose the option that keeps the most doors open at the lowest cost, write the question as `[NEEDS CLARIFICATION (pm): …]` in the ADR, and say there what changes if the answer goes the other way.

### 1.8 The decision record

From `templates/adr.md`, status `proposed`:

- **ADR-0002 is the main decision**, e.g. `0002-use-astro-for-the-website.md`: drivers with requirement IDs; the candidates compared; its **Comparison** — the criteria and weights, each candidate's ratings with evidence, the constraints that ruled candidates out, the team preferences used; the outcome and what it gives up; whether KeelWright scaffolds the choice. Confirmation: how it is checked later (e.g. "the build output is static HTML for every public route").
- **One ADR for each hard-to-reverse layer** — the reference's "own ADR" rows (the data store, hosting, auth, the backend, the CMS) and any the tech lead marks hard — numbered on from 0003, with its Comparison. Leaving one out is an ADR ("No database", "No custom backend").
- **A held-back version** is an ADR, `NNNN-hold-<package>-at-<version>.md`, quoting the range that forced it; it needs no requirement IDs.
- **Every other layer** is a row in the overview's Stack table (or, with no overview in the set, a `## Stack` table in ADR-0002): the decision id, the choice, the version, the alternatives compared, and why, citing requirement IDs or the team's preferences. No ADR of its own.

## 2. Work out the structure

From the PRD, the ADRs and `stack` in the state:

- **Containers** — every separately deployed or separately running part: the site or app, server functions or an API, databases, managed services that store data (e.g. Supabase). Static files on a CDN are one container. External services (email, anti-spam, analytics, payments) are external systems, not containers.
- **Routes** (web) — every page or endpoint that a P1 or P2 story needs, with how it is rendered: `static` (prerendered at build time), `server` (on request), `client` (SPA). Mark language variants the way the i18n ADR decided. Mobile apps list their screens in the screen flow (`design` step) instead; games their scenes in the GDD; libraries their public items in the API surface.
- **Key flows** — the 1–3 flows where something can go wrong or crosses a container boundary (e.g. submitting a form, publishing content). Not every page view.
- **Code structure** — map the conventions the PRD / ADRs chose (Clean Architecture, Atomic Design, Humble Object) onto real folders **for this framework**. Scale them to the project: a static site needs no domain / application layers; keep logic out of hard-to-test boundaries (Humble Object) and UI in atomic levels.
- **Cross-cutting concerns** — only those that apply: auth, error handling, logging, configuration and secrets (gitleaks is always on), testing (the chosen unit and end-to-end tools: which tests the acceptance criteria), i18n, SEO, privacy.
- **Data** — whether anything is stored; if so, which entities, with the stories that need them. For a mobile app also where: on the device, on the server, or both.
- **Offline and sync** (mobile) — online-only, cached reads, or offline-first with sync; for sync, the conflict rule (e.g. last write wins per field, server wins). This is always an ADR.
- **Model and data flow** (AI) — what goes into each model call (inputs, retrieved context, tools), what comes out, where it is validated, and what data reaches the provider.
- **Public surface** (library / CLI / API) — the exported functions, types, commands or endpoints the P1 stories need, and their stability.

Further decisions (e.g. how content collections are structured, how the form is protected against spam if not already decided) get an ADR **only** if they are hard to reverse or span components; small choices go into the overview.

## 3. Write the documents

Follow the template rules in `reference/catalog.md`. Files that later steps create (prompt files, source folders) are written as paths in backticks, not as links — a link to a file that doesn't exist yet fails the check.

**`docs/architecture/overview.md`** (if `architecture-overview` is in the set) from `templates/architecture-overview.md`:
- Front matter `status: draft`, today's date, owner from the PRD.
- Quality goals: the top 3–5 NFRs, each with a concrete scenario and its `NFR-` ID.
- Constraints: the hard constraints the stack was chosen under — the client's `TR-` rows, the team's required and avoided choices, the NFRs that ruled candidates out, budgets.
- Stack: one row per layer chosen (1.8): the decision id in backticks, the choice, the version from `stack.versions`, the alternatives compared, why (the reason with requirement IDs or the team's preferences — "see ADR" for a layer with its own ADR), and the ADR. "Versions resolved on" = `stack.resolvedAt`.
- System context and containers: one sentence each, pointing to the C4 workspace — don't redraw the diagram here.
- Routes: the table from step 1.
- Code structure: the real folder tree for this framework, with one comment per folder.
- Key flows: one Mermaid sequence diagram per key flow.
- Data: point to the ERD, or say "Nothing is stored" with the reason (and the ADR).
- Decisions: index of **every** ADR in `docs/decisions/`, with its status.
- Risks and technical debt: one line each; the `features` step turns debt into `TD-` items in the backlog.
- At most 2 pages.

**`docs/architecture/c4/workspace.dsl`** (if `c4` is in the set) from `templates/c4-workspace.dsl`: system context and container views only; the same containers and external systems as the overview; every relationship labelled with what it does and the protocol; technology names without versions.

**`docs/architecture/erd.md` + `docs/architecture/schema.sql`** (if `erd` is in the set) from their templates: real table names, every table linked to the stories that need it, business rules with where they are enforced, row-level security policies when the database is exposed through an API (e.g. Supabase).

**`docs/security/threat-model.md`** (if `threat-model` is in the set) from `templates/threat-model.md`, written **after** the overview, ERD and AI system design so it uses their real names:
- `framework:` the edition for the project type, exactly as written in `reference/security.md` (an AI assistant with a dashboard: the LLM list as the framework, `A01` etc. in the Category column for the web parts).
- Assets and data: what is stored and where (the ERD's tables), personal data marked, the PRD's privacy NFRs by ID.
- Roles: from the PRD's personas and stories — what each may and may not do. Anonymous visitors count.
- Trust boundaries and entry points: from the containers and routes — every route or endpoint that takes input, every form, upload, webhook, LLM tool.
- Risks: `SEC-01`… for what can go wrong **in this project** — each with where (real tables, routes, folders, tools), the framework category, the mitigation, how it is enforced (an RLS policy in the ERD, a test, a lint rule, CI, or "review"), and status `planned` (nothing is built yet). Typical sources: every table with personal data (access control), every entry point (injection, validation, rate limits), auth, secrets, every LLM tool with side effects (excessive agency), third-party scripts. 5–12 risks; no generic ones that don't name a place.
- Sensitive paths: globs over the real folders from the code structure — auth, migrations and policies, API handlers, prompt and tool code, payment, uploads.
- At most 1,000 words.

**`docs/ai/system-design.md`** (if `ai-system-design` is in the set) from `templates/ai-system-design.md`: the task and scope from the PRD; a Mermaid flow of one request; the models (as the provider ADR decided — names looked up, not invented); every prompt with a `P-` ID and its file (`prompts/P-01-<name>.md`); every tool with a `T-` ID, its side effects and whether it needs confirmation (anything that writes, sends or spends does, unless the row says why not); context and retrieval (or "none" with the reason); guardrails; the data sent to providers, matching the PRD's privacy NFRs; failure handling; budgets pointing to the eval plan's `EV-` criteria. At most 1,500 words.

**`docs/evals/plan.md` + `evals/data/`** (if `ai-eval-plan` is in the set) from `templates/ai-eval-plan.md`: `EV-` criteria, each with a metric and a **threshold** — always including a **latency** (p95) and a **cost** budget; a failure taxonomy; the datasets (write a first `evals/data/<name>.jsonl` with 5–10 cases built only from examples the input or interview gave — mark it as a seed to grow, never invent domain facts); graders per criterion (code first, a model judge only where code can't decide); how offline evals run in CI (the `eval` task, on demand — they cost money); online monitoring. At most 1,200 words.

**`docs/api-surface.md`** (if `api-surface` is in the set) from `templates/api-surface.md`: consumers; every public item with an `API-` ID, its signature (or command / endpoint) and stability; CLI conventions (exit codes, output formats, stdin/stdout) or the HTTP API section — delete what doesn't apply; errors; versioning (SemVer, what counts as breaking); deprecation policy; the release process (the release tool from the ADRs). At most 1,300 words.

**New ADRs** from `templates/adr.md`, status `proposed`, numbered after the highest existing ADR — including the **offline / sync strategy** for every mobile app.

## 4. Check

Run, fix every issue, and run again until it passes (count each failed run with `STATE metric architecture doccheck-failures +1`):

`node "<plugin root>/scripts/doccheck.mjs" overview:docs/architecture/overview.md c4:docs/architecture/c4/workspace.dsl erd:docs/architecture/erd.md threat-model:docs/security/threat-model.md ai-system-design:docs/ai/system-design.md ai-eval-plan:docs/evals/plan.md api-surface:docs/api-surface.md adr:<each ADR this step wrote> refs:docs stack:.`

(Leave out the targets for documents not in the set.) `refs:docs` checks that every ID referenced anywhere in `docs/` is defined and every local link resolves — for example that each route's story exists. `stack:.` checks the decision record against the state: ADR-0002 and each hard-to-reverse layer's ADR name the choice and the alternatives, and every other layer has a Stack table row with what was compared and why.

Also `PACKS validate .keelwright/decision-packs/*.md` when this step researched a pack.

## 5. Finish

Check by hand that every version in the overview and the ADRs matches the script output.

`STATE complete architecture <each file this step wrote>` — list files, not folders (other steps also write to `docs/`); ADR-0002 and the other ADRs individually. The decision packs in `.keelwright/decision-packs/` are inputs, not outputs: don't list them.

## Gate summary

Show, besides the generic gate content:
- the main decision and each hard-to-reverse layer: the choice, the alternatives, the criteria with their weights, the deciding reason, the constraints that ruled candidates out, and the maturity signals that mattered;
- every other layer in one line: the choice, the alternatives and why; the layers left out and why;
- the team preferences used, the client's `TR-` rows each layer satisfies, and any `avoid` the tech lead overrode;
- the toolchain, and whether KeelWright scaffolds the choices (otherwise the scaffold writes a setup document);
- the decision packs researched in this run and the ones reused (with their dates);
- the answers to the technical questions (section 0);
- the containers and external systems in one line each;
- the routes table (web); for AI: the prompts and tools (with the ones that need confirmation) and the `EV-` thresholds including cost and latency; for libraries: the public items and their stability;
- the threat model's risks in one line each (`SEC-` ID, where, mitigation), and the framework edition;
- any new ADRs, and any accepted decision this step found problematic.

## On approval

Set `status: approved` in the overview, the ERD, the threat model, the AI system design, the eval plan and the API surface (those that exist); set every ADR this step wrote that is still `proposed` to `accepted` (or `rejected` if the user rejected it).
