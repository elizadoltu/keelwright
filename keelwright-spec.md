# KeelWright — Specification

| | |
|---|---|
| **Name** | KeelWright (package / plugin id: `keelwright`) |
| **Type** | Claude Code plugin (later: KeelWright for Mac, a desktop app in front of it) |
| **Status** | Phases 1–3 built / Phase 4 (choosing instead of defaulting, desktop apps, role skills) in progress: build steps 1–6 done (version 0.6.0) / Phase 5 (KeelWright for Mac) direction decided (3), not started |
| **Commands** | `/start` (routing), `/kickoff` (greenfield), `/adopt` (brownfield, with audit mode), `/doctor` (health and security), `/profile`, and the role skills (5.8) — invoked as `/keelwright:<command>`, since plugin commands are namespaced |
| **Last updated** | 2026-12-20 |

> **Context for a new session:** this document is the full specification for a Claude Code plugin that bootstraps projects. The document templates it references live in `templates/` next to this file. Start from section 9 (Roadmap) to begin implementation; sections 5.1.2 (steps and state), 5.3 (generator) and 5.5 (scaffold) define how the pipeline runs.

---

## 1. Problem

- New projects are started often, and each kickoff repeats the same work: writing a PRD, drawing ERD / C4 diagrams, setting up the repository, and configuring Claude (CLAUDE.md, rules, skills, agents, hooks).
- On existing codebases, the Claude setup silently goes stale as the code evolves — nothing breaks, Claude just follows outdated instructions.

## 2. Goals

One command that takes a project from **idea / specs / existing code** to:

1. A complete set of **project documents** — PRD, architecture, data model, decisions.
2. A **project-specific agent workflow** — CLAUDE.md, rules, skills, commands, subagents, hooks.
3. Optionally, a **planned backlog** in Jira and documentation in Confluence.

For existing projects: a way to **audit** the Claude setup and keep it up to date.

For every project with something to attack: a **security reviewer** tailored to its risks (5.3), and a **security audit** of its code and dependencies that can be run again and again (7.7).

One entry point works out which of these a folder needs (5.0), and each person sees the work through their role (5.7).

### Non-goals (for now)

- A visual interface (Phase 5, section 9: a Mac app).

## 3. Strategy: plugin first, app later

Build as a **Claude Code plugin** first, then put a **desktop app** in front of it: KeelWright for Mac.

- The value is the workflow itself — interview questions, templates, agent/skill definitions and how they connect. The app is a front end for it.
- Fast feedback: every new project is a test run; after a few runs it's clear which outputs are actually used.
- Plugins already bundle slash commands, skills, subagents, hooks and MCP config — no new format needed.
- **The app adds screens, not logic.** It reads the files the plugin writes and changes them only through the plugin's scripts; anything it does, the plugin can do from a terminal.
- **It splits the work by whether a step needs a model.** Everything that reads files or runs a script (the pipeline, documents, open questions answered in place, gate review and approval, the doctor and its history, fixes, the profile) happens in the app, free and offline. The steps that write documents run in Claude: by default Claude Desktop (Cowork or the Code tab) with the plugin, on the user's own plan, handed over from the app; optionally headless through the Agent SDK with the user's own API key, under a hard cost limit.
- **The app never signs in to a Claude account.** Unless Anthropic approves it, a product built on the Agent SDK may not offer claude.ai login or its rate limits (checked 2026-12-20). The app's own brief holds the rest: its screens, stages and open decisions.

**Naming constraint:** do not use `/init` — Claude Code already ships a built-in `/init` that generates CLAUDE.md.

## 4. Stack and conventions: chosen per project

KeelWright has **no default stack**. Every layer a project needs is chosen for that project from researched candidates — the decision packs (4.8) — against its requirements, its constraints and what its team knows (4.3). What stays fixed is a short list of engineering policies that apply whatever the stack (4.1).

Decided 2026-12-20, replacing the defaults of Phases 1–3 (TanStack Start, Express, Supabase, Tailwind, Vercel, Vitest, Playwright and Husky for web; Expo, Godot and Python as the last rule of their type): with a default, a project needed a reason only to leave it, so a layer stayed on the default unless something forced a change. Without one, every choice is argued from the project.

### 4.1 Layers and policies

**Layers** — what a project may need. Each is chosen (4.3) or left out with a reason; the project type (4.4) says which usually apply.

| Layer | Decides |
|---|---|
| Main decision | The web framework, app framework, engine, model provider or language (4.5) |
| Runtime and packages | The runtime, the package manager, a monorepo tool |
| Backend / API | A custom backend or none, and its framework |
| Data | The database and where it is hosted, data access (ORM or query builder), migrations |
| Auth | Sign-in and identity |
| Content | A CMS, or content in the repository |
| Hosting and deploy | Where each container runs |
| CI and updates | The CI service and the dependency-update tool |
| Styling and UI | The styling system, a component library |
| Testing | Unit, component and end-to-end tools |
| Code quality | Linter, formatter, type checker, git hook manager |
| Services | Email, payments, search, background jobs, error tracking and analytics, file storage |
| AI | Agent framework, retrieval and vector store, eval framework, tracing of model calls (AI projects and AI features) |

**Policies** — fixed, whatever the stack. The tools that carry them out are chosen like any layer.

- **Versions:** latest stable, resolved live, exact and locked (4.6).
- **Secrets:** gitleaks on every commit and in CI; nothing secret is ever written, only `.env.example`. gitleaks is KeelWright's own tool — its hooks and the security audit (7.7) rely on it — so it isn't a choice.
- **Commits:** Conventional Commits, checked on commit.
- **CI:** runs `check`, the build, the end-to-end tests when there are any, and gitleaks; third-party actions and images are pinned to a commit SHA or digest.
- **Dependencies:** updated automatically.
- **Tasks:** the task contract (5.5) — the same task names in every project.

KeelWright's own formats aren't choices either: Markdown documents, Mermaid, Structurizr DSL for C4, W3C design tokens (6.0).

**Docker** is part of the stack only when a chosen tool needs it (e.g. a database that runs locally in containers) or the chosen host runs containers; the hosting ADR says which.

### 4.2 Architecture & design conventions

These are offered, not imposed: `architecture` selects and scales them per project (4.3). The ones selected are turned into **rules, skills and enforcement** in the generated setup, not just documented:

- **Clean Architecture** — dependency rule (domain ← application ← infrastructure / UI), layered folder structure, no framework imports in the domain layer.
- **Atomic Design** — atoms / molecules / organisms / templates / pages for UI components.
- **Humble Object** — hard-to-test boundaries (UI, DB, HTTP, external services) stay thin; logic lives in testable objects.

Scale them to the project: full Clean Architecture for a backend with real domain logic; for a small static site, Atomic Design and Humble Object may be enough.

Possible generated enforcement:
- Lint rule or hook that checks layer imports.
- Reviewer subagent that knows these patterns.
- Skill for creating a component at the correct atomic level.

### 4.3 Choosing the stack

The tech lead's part of `architecture` (5.7). For every layer, in this order:

1. **Need.** Which layers the requirements call for, each citing requirement IDs. A layer the project doesn't need is left out with the reason — a mostly static site needs no backend and no database; its content can be Markdown in the repository. A small dynamic feature (a contact form, a newsletter sign-up) is handled inside the chosen framework or by a service, not by adding a layer.
2. **Constraints** — hard filters; a candidate that fails one is out, with the reason:
   - the client's requirements on technology, as the client brief records them — its `TR-` rows (e.g. "runs in our Azure tenant", "sign-in with our identity provider"; 5.7);
   - the team's `required` and `avoid` entries (below);
   - existing systems the project must work with, the platforms, licences, data residency and compliance (the PRD's NFRs), budget ceilings.
3. **Shortlist** from the layer's decision pack (4.8): the candidates that pass, of which the 2–3 that fit this project best are compared in depth. The pack's guard rules apply.
4. **Criteria and weights.** The pack's criteria for the decision, each tied to the requirement IDs or the team preferences that make it matter, each with a proposed weight (high, medium, low). For the main decision and the hard-to-reverse layers, the tech lead confirms or changes the weights in one round of questions before the comparison; for the other layers the proposal stands unless they ask.
5. **Compare** in a matrix: each criterion rated per candidate with its evidence — a source in the decision pack or a maturity signal (4.8). Whether KeelWright can scaffold a candidate (5.5) is stated as a fact, never weighed.
6. **Fit as a set.** The chosen layers must work together: the versions as a set (4.6) and the platform fit the packs describe (a framework and its host's adapter, data access and the database driver, auth and the framework). A misfit sends the layer back to step 3.
7. **Recommend.** One recommendation per layer, with the reasoning; the tech lead decides at gate 2. Each layer is recorded with `STATE set stack`: the choice, the candidates compared, and the constraints and criteria that decided it.

**Team preferences — allowed, weighted and visible.** What the people who will build and maintain the project know is often the strongest real criterion, so it is an input, never a hidden default. A team keeps its preferences in `team.json` — `~/.keelwright/team.json`, or the shared file the profile's `teamFile` points to (e.g. in a company repository), so a whole team uses one — maintained by a tech lead with `/keelwright:profile team`:

| Entry | Means | Used as |
|---|---|---|
| `skills` | A technology and how well the team knows it (`strong`, `some`) | The **team fit** criterion, weighted like any other |
| `prefer` | A choice for a layer and the reason (a support contract, an existing account) | Team fit, as above |
| `required` | A company standard for a layer and the reason | A hard constraint |
| `avoid` | A choice not to use and the reason | A hard constraint; the tech lead can override it with a reason in the ADR |

Each preference, standard and avoid names its **layer** by decision id (`hosting`, `auth`, `database`, …: the shipped decisions and any in the user's cache), so the architecture step applies it to its decision, and gives its reason; a skill names a technology. The file is checked on every change (`scripts/profile.mjs team`) and on demand (`team check`, for a shared or hand-edited file): nothing is both wanted and avoided, a layer has at most one company standard, and anything that looks like an email address, a key or a password is refused. Only a tech lead, a developer or someone without a role changes it. A `teamFile` replaces the personal file rather than merging with it, so everyone on the team weighs the same entries.

The ADRs quote the entries they relied on, and the state keeps the entries used and their date (`stack.preferences`), so a decision can be checked without the file, and a re-run with different preferences shows what changed before anything is re-decided. `team.json` never holds names, email addresses or secrets.

**ADRs — one per decision that is hard to reverse.** A decision is hard to reverse when changing it later means migrating data, rewriting a large part of the code, or changing what users or other systems depend on.

- **ADR-0002 is the main decision** (4.5): the candidates compared, the criteria and weights, the constraints, and the team preferences used.
- **One ADR each** for the other hard-to-reverse layers: the data store, hosting and deploy target, auth and identity, the backend / API framework, the CMS — and any other layer the tech lead calls hard to reverse. Leaving one of these out is an ADR too ("No database", "No custom backend").
- **A held-back version** is an ADR, `NNNN-hold-<package>-at-<version>.md`, quoting the range that forced it (4.6).
- **Every other layer** is a row in the architecture overview's **Stack** table (in ADR-0002 when the project has no overview): the decision id, the choice, its version, the candidates compared and the deciding reason with requirement IDs (or the team's preferences).
- **Checked** by `doccheck stack:.` against the state: ADR-0002 and each hard-to-reverse layer's ADR (`HARD_TO_REVERSE` in `scripts/lib/pipeline.mjs`, or a layer marked `"hard": true`) name the choice and every alternative compared; every other layer chosen has a Stack table row with its alternatives and a reason citing what drives it, and no ADR of its own; a layer left out has a reason. The state refuses a `rule` or a keep / remove / swap decision (`STATE set stack`), since there is no default to deviate from.
- ADRs are written `proposed` and become `accepted` when the tech lead approves their part of gate 2.

**Stable without a default.** Choices vary more between runs without a default. The cached decision packs (4.8), the weights the tech lead confirms and the recorded matrix keep a decision stable and checkable; the evaluation suite grades the reasoning, not one expected winner (8.3).

### 4.4 Project types

The plugin is not limited to web projects. `/kickoff` first identifies the **project type**, which decides the main decision (4.5), the layers that usually apply, the documents produced and the conventions researched:

| Project type | Example candidates | Type-specific outputs |
|---|---|---|
| Web app / site | Every layer chosen (4.3): web framework, backend, data, auth, hosting | ERD, C4, routes / page map |
| Mobile app | Expo (React Native), Flutter, native (SwiftUI / Jetpack Compose), Kotlin Multiplatform, Capacitor | ERD, C4, screen flow, offline / sync strategy, store release checklist |
| Desktop app | Electron, Tauri, .NET (MAUI, Avalonia), Flutter, Wails, native (SwiftUI for macOS, WinUI) | Screen flow, offline / sync strategy, update and distribution strategy, release checklist (signing, notarisation, auto-update, stores) |
| Game | Godot, Unity, Unreal, Phaser, Defold, Bevy, three.js / Babylon.js | Game design document (core loop, mechanics), scene / state diagram, asset pipeline; ERD only if there is persistent data |
| AI / LLM project | Python or TypeScript, model provider SDKs, agent frameworks, vector stores, eval frameworks | Model & data flow diagram, prompt / agent design, evaluation plan, cost & latency budget, data / privacy notes |
| Library / CLI / API | The users' language: TypeScript, Python, Rust, Go, Kotlin / JVM, .NET, Dart, Swift | Public API surface, versioning & release policy |

Where each type-specific output lives — most are folded into existing documents rather than getting their own:

| Output | Lives in | Catalog key |
|---|---|---|
| Routes / page map | Architecture overview (web) | `architecture-overview` |
| Screen flow (mobile, desktop) | `docs/design/screen-flow.md` | `screen-flow` |
| Offline / sync strategy (mobile, desktop) | An ADR | `adr` |
| Update and distribution strategy (desktop) | An ADR | `adr` |
| Release checklist (mobile, desktop) | `docs/release-checklist.md` | `release-checklist` |
| Core loop, mechanics, scene / state diagram | GDD (`docs/gdd.md`) | `game-design-document` |
| Asset pipeline | `design/asset-pipeline.md` (GDD one-pager) | `asset-pipeline` |
| Model & data flow, prompt / agent design | `docs/ai/system-design.md` | `ai-system-design` |
| Evaluation plan, cost & latency budget | Eval plan (`EV-` criteria for cost and latency) | `ai-eval-plan` |
| Data / privacy notes | PRD NFRs + provider ADR; summarised in the AI system design | `prd`, `adr` |
| Public API surface, versioning & release policy | `docs/api-surface.md` | `api-surface` |

Documents that don't fit a project type are skipped rather than forced (e.g. no ERD for a game with no saved data).

**Toolchains.** How a project is built and checked is a second axis, independent of its type: an Expo app and a TypeScript library are both `node`; a Python AI service and a Python library are both `python`. The toolchains are `node`, `python`, `dart` (Flutter), `rust`, `go`, `dotnet` (.NET), `jvm` (Kotlin and Java with Gradle), `godot`, `editor` (engines and IDEs whose projects are created in their editor: Unity, Unreal, native Xcode / Android Studio apps) and `other` (a toolchain KeelWright doesn't support yet, e.g. PHP, Ruby or Elixir: the documents and the Claude setup are generated as usual, and the scaffold writes a setup document, 5.5). A Tauri app is `node` — its CLI runs from npm scripts — with Rust as a second runtime the preflight checks. Each toolchain defines its task runner, manifest and lockfile, git hooks, dependency-update ecosystem and the commands the Claude Code hooks run (5.5); `architecture` records it with the stack.

### 4.5 The main decision per project type

Every type has one **main decision**, made first because the other layers depend on it. ADR-0002 is always this decision.

| Type | Main decision | Decision pack |
|---|---|---|
| Web | Web framework, with the rendering each route needs (4.7) | `web-framework` |
| Mobile | App framework | `mobile-framework` |
| Desktop | App framework | `desktop-framework` |
| Game | Engine | `game-engine` |
| AI / LLM | Model provider and model, and the language | `llm-provider` (model names and prices are looked up live in the providers' documentation, never cached), `backend` |
| Library / CLI / API | Language and distribution | `library-language` for a library or CLI; `backend` for a standalone HTTP API |

Each type's reference (`reference/<type>-stack.md`) keeps its **deciding questions** — e.g. for a mobile app: which platforms, which platform-only features, the team's languages, offline use — and its **layers**: one row per decision, with its decision pack id, when it is needed, and whether it gets its own ADR (exactly the hard-to-reverse ones, 4.3); a layer with no shipped pack says so and is researched like any other when a project needs it. Then the rules that hold whatever is chosen (e.g. the offline / sync ADR for mobile, the model name as configuration for AI), its conventions and documents. It has no ordered candidate list, no defaults and no guard rules: the candidates, when each fits and the traps are in the decision packs; the guard rules the earlier stack rules held are in the research brief (`decision-packs/shipped.json`) so the packs verify them. A test keeps the layer tables consistent with `HARD_TO_REVERSE` and the shipped decisions. Versions are resolved from the chosen candidates' packages: their signal specs and their stack packs' packages (`stack-packs/shipped.json`).

**Candidates researched.** The first decision packs cover the list below (decided 2026-12-20; `decision-packs/shipped.json` is its machine-readable copy). Each pack holds real alternatives for one decision, so the list is split finely: unit and end-to-end testing, a styling system and a component library, a runtime and a package manager are separate decisions. The research checks each candidate and may add or leave some out; a pack is about the decision, so a candidate missing from the list can still be compared when a project needs it. Tools used alongside the others rather than instead of them (Storybook, MSW) get stack packs when a project adds them, not a decision pack.

| Decision pack | Decides | Candidates |
|---|---|---|
| `web-framework` | Web framework | TanStack Start, Next.js, React Router (framework mode), Astro, SvelteKit, Nuxt, SolidStart, Angular, Qwik, Eleventy, Hugo |
| `backend` | Backend / API framework | Express, Fastify, Hono, NestJS, FastAPI, Django, Laravel, Rails, Spring Boot (Kotlin), ASP.NET Core, Go (standard library, chi, Echo), Phoenix |
| `runtime` | JavaScript runtime | Node.js, Bun, Deno |
| `package-manager` | JavaScript package manager | npm, pnpm |
| `monorepo` | Monorepo tool | Package-manager workspaces alone, Turborepo, Nx |
| `database` | Database and where it is hosted | PostgreSQL on Supabase, PostgreSQL on Neon, A cloud's managed PostgreSQL, Self-hosted PostgreSQL, SQLite / libSQL on Turso, Cloudflare D1, MySQL on PlanetScale, MongoDB, Convex, Firebase, Appwrite |
| `data-access` | Data access (ORM or query builder) | Drizzle, Prisma, Kysely, SQLAlchemy / SQLModel, The Supabase client, Plain SQL |
| `auth` | Auth and identity | Supabase Auth, Better Auth, Auth.js, Clerk, WorkOS, Keycloak, Microsoft Entra ID, Amazon Cognito, The company's own OIDC provider |
| `cms` | Content management | Content in the repository (Markdown / MDX), Payload, Sanity, Strapi, Directus, Contentful |
| `hosting` | Hosting and deploy target | Vercel, Netlify, Cloudflare, Fly.io, Railway, Render, AWS (Amplify, Lambda with SST, ECS), Azure (Static Web Apps, App Service, Container Apps), Google Cloud Run, Self-hosted (Coolify, Kamal) |
| `ci` | CI service | GitHub Actions, GitLab CI, Bitbucket Pipelines, Azure DevOps |
| `dependency-updates` | Automated dependency updates | Dependabot, Renovate |
| `styling` | Styling system | Tailwind CSS, CSS Modules, Panda CSS, UnoCSS, Plain CSS with custom properties |
| `ui-components` | UI component library | shadcn/ui, Radix, React Aria, Mantine, MUI |
| `unit-testing` | Unit test runner | Vitest, Jest, Bun's test runner |
| `e2e-testing` | End-to-end testing | Playwright, Cypress, Maestro, Detox |
| `lint-format` | Linter and formatter | ESLint with Prettier, Biome, oxlint |
| `hook-manager` | Git hook manager | Husky, lefthook, The pre-commit framework |
| `mobile-framework` | Mobile app framework | Expo (React Native), Flutter, Native (SwiftUI / Jetpack Compose), Kotlin Multiplatform with Compose Multiplatform, Capacitor / Ionic, A PWA |
| `desktop-framework` | Desktop app framework | Electron, Tauri, .NET MAUI, Avalonia, Flutter, Wails, Native (SwiftUI for macOS, WinUI) |
| `game-engine` | Game engine | Godot, Unity, Unreal, Phaser, Defold, Bevy, three.js, Babylon.js, PlayCanvas, MonoGame |
| `llm-provider` | Model provider | Anthropic, OpenAI, Google, Mistral, Open-weight models on Amazon Bedrock, Open-weight models on Google Vertex AI, Open-weight models on Azure AI Foundry, Self-hosted open-weight models (vLLM, Ollama) |
| `agent-framework` | Agent framework | The provider's SDK alone, Claude Agent SDK, OpenAI Agents SDK, LangGraph, Pydantic AI, Mastra, Vercel AI SDK, LlamaIndex |
| `vector-store` | Vector store | pgvector, Qdrant, Weaviate, Pinecone, LanceDB, turbopuffer |
| `ai-evals` | AI eval framework | promptfoo, Inspect, DeepEval, Braintrust, Plain tests |
| `llm-tracing` | Tracing of model calls | Langfuse, Arize Phoenix, LangSmith, Braintrust, OpenTelemetry with the GenAI conventions and the project's own logs |
| `library-language` | Language and distribution for a library or CLI | TypeScript (npm), Python (PyPI), Rust (crates.io), Go, Kotlin / JVM (Maven Central), .NET (NuGet), Dart (pub.dev), Swift (Swift Package Manager), Bun or Deno single-file executables |
| `api-contract` | API contract | OpenAPI, TypeSpec, GraphQL, gRPC |
| `email` | Transactional email | Resend, Postmark, Amazon SES |
| `payments` | Payments | Stripe, Paddle |
| `search` | Search | PostgreSQL full-text search, Meilisearch, Typesense, Algolia |
| `jobs` | Background jobs | Inngest, Trigger.dev, BullMQ, Temporal |
| `observability` | Error tracking and product analytics | Sentry, PostHog |
| `file-storage` | File storage | Amazon S3, Cloudflare R2, Supabase Storage |

### 4.6 Version policy: latest stable

Every project starts on the **latest stable version** of each part of its stack.

- **Resolved live on every run.** Versions are looked up from the package registries or official release channels at kickoff time, never from memory, templates or a cached stack pack. The plugin's `scripts/versions.mjs` does this for npm, PyPI, crates.io and pub.dev packages, the Node.js LTS line, CPython, Flutter (with its Dart SDK), Rust, Godot, Unity LTS and GitHub releases, and reports conflicts across the set: npm peers and `engines.node`, `requires-python`, a crate's `rust-version` and a Dart package's SDK constraint. Software without a machine-readable release feed (Unreal Engine, Xcode, Android Studio) is looked up on its official release notes, and the URL is recorded next to the version. The new toolchains add their registries and release channels (Go modules and Go releases, NuGet and the .NET SDK, Maven Central and the JDK's LTS line; section 9, Phase 4).
- **Stable only.** No alpha, beta, RC, canary or nightly releases. For runtimes with release lines (e.g. Node.js), use the latest **LTS** release, not the "Current" line.
- **Compatible as a set.** The newest version of one package may not yet support the newest version of another (e.g. a plugin lagging behind a major framework release). In that case, use the newest set that works together and record the held-back package and the reason in an ADR.
- **Pinned and recorded.** Exact versions are written to the manifest and lockfile, and recorded with the lookup date in the state and the architecture overview's Stack table. Two exceptions follow the ecosystem's convention: a **library** declares what its users install as a range with the resolved version as the lower bound (exact pins would conflict with the users' own dependencies), and **Dart, Rust and Go** manifests use their ecosystem's requirements with the lockfile (or `go.sum`) as the exact record.
- **Kept current afterwards.** The generated CI includes automated dependency updates (Renovate or Dependabot), and `/adopt` audit mode flags outdated versions (7.1).
- **Docs match the version.** The research step (5.4) checks that each stack pack matches the resolved major version; if the pack was researched for an older major version, it is refreshed before generating rules.

### 4.7 Web rendering: the deciding question

For a web project the deciding question is not a framework name but: **must the first HTML response already contain the content?** Pages that need to rank on Google or be cited by AI search need server-rendered or prerendered HTML — AI crawlers (GPTBot, ClaudeBot, PerplexityBot) fetch raw HTML and don't run JavaScript, and Google still recommends server rendering or prerendering. Pages behind a login don't.

So `architecture` marks every route `static` (prerendered at build time), `server` (rendered on request) or `client` (rendered in the browser), and the project's **mix of routes is a criterion of the `web-framework` decision**: a framework that can't serve the mix is out at step 3 of 4.3. What each framework supports — rendering per route, static export and its limits, hosting adapters — and the traps that change a choice are the pack's guard rules: e.g. TanStack Start's `defaultSsr: false` stopping route-level prerendering; Next.js's `output: 'export'` disabling middleware, Server Actions, ISR, redirects / rewrites / headers, cookies and request-dependent route handlers; Next.js on hosts other than Vercel through its Adapter API (16.2), with cache sync and revalidation work for several self-hosted instances.

"Mostly static" still allows a few dynamic features (a contact form, a newsletter sign-up): they are handled with the framework's server endpoints, serverless functions or a form service, not by switching frameworks. A large, content-heavy public site with a logged-in app can be split into two apps; the split is an ADR.

One rule holds whatever the framework: **public client-rendered routes** use real `<a href>` links with History API routing (no `#` routes), correct soft-404 handling and fingerprinted asset filenames.

### 4.8 Decision packs — the researched candidates

A decision pack describes the candidates for one decision — what each can do, when it fits, what rules it out — so a project can choose without a default. It is research, produced and checked like a stack pack (5.4).

- **One per decision** (4.5), `<id>.md`: front matter (`id`, `decision`, `candidates`, `researchedAt`, `status`); the decision's 3–8 **criteria**, each of a kind — `capability` (rated full, partial or none), `degree` (high, medium or low) or `fact` (a short value, such as a licence or a pricing model); per candidate its **facts** (what it is, its toolchain, the stack packs it needs, its licence, its cost from its pricing page, and the package specs its maturity signals are read from), a **rating on every criterion** with the evidence and its sources, when it **fits** and its **deal-breakers**; the **guard rules** — facts that change a choice; the candidates the research **left out**, with the reason; and a **Sources** table giving each source's kind and the candidate it belongs to. Template: `templates/decision-pack.md`; procedure: `steps/research-decision.md`.
- **Real alternatives only.** Every candidate in a pack is an alternative to the others for its decision; a tool used alongside them is left out with that reason.
- **Never a winner.** A pack describes; it never recommends a candidate in general. The recommendation is made per project (4.3), so a pack can't become a default by another name. The validator rejects ranking language ("best choice", "go-to", a score out of 10) and team fit as a criterion, which is weighed per project.
- **Sources** as for stack packs: official documentation, release notes and pricing pages first, then maintainers' setups, reference projects, and community comparisons only to fill a gap, never alone. Every candidate has at least one official source of its own, and no rating rests only on another candidate's material — the Sources table's Candidate column makes both checkable.
- **Whether KeelWright scaffolds a candidate** follows from its toolchain (5.5): `packs.mjs candidates <id>` reports it. It is never written into the pack, so it changes when KeelWright adds a toolchain.
- **Maturity signals, measured.** `scripts/signals.mjs` measures each candidate from the specs in its pack's Signals fact. It is free and read-only, and gives the same answer on any run on the same day:
  - **a package** (`npm:`, `pypi:`, `crates:`, `pub:`): the latest stable version and its date, the first release, stable releases in the last 12 months, downloads in the last 30 days and their trend (the last 90 days against the 90 before; 45 days on crates.io; no trend on pub.dev; PyPI's from pypistats.org, without mirrors), the licence, and whether it is deprecated;
  - **its repository** (`github:`): stars, whether it is archived, the licence, the last push, and the people who committed in the last 12 months. For a large project that is a lower bound, since GitHub's statistics list only about the top 500 contributors. Its GitHub releases are counted only when it has no package: a monorepo publishes one GitHub release per sub-package;
  - **a hosted service's status page** (`status:<host>`, a Statuspage-compatible API): incidents in the last 90 days by impact. A pricing page is prose, so the architecture step re-reads it for a shortlisted service;
  - `go:`, `nuget:` and `maven:` specs are accepted in packs and measured once KeelWright has those toolchains (Phase 4, build step 9).

  Signals are measured for the shortlist on every run and never cached in a pack. A count that may be incomplete is shown as a lower bound (`91+`). A `GITHUB_TOKEN` or `GH_TOKEN` raises GitHub's limit of 60 requests an hour.
- **Cached and refreshed** like stack packs: shipped in the plugin's `decision-packs/` (listed in `decision-packs/shipped.json`), researched packs saved to `~/.keelwright/decision-packs/`, the newer one wins, re-researched after **90 days** or with `--refresh`. A missing or stale pack is researched at the start of `architecture`, after the tech lead is told what it costs. The packs a project's decisions used are copied into its `.keelwright/decision-packs/`, so the decisions can be checked later against what was known when they were made.
- **Checked:** `scripts/packs.mjs validate` — the structure; every candidate rated on every criterion, with a rating its kind allows and a source; no claim on community sources alone; an official source of its own per candidate; no rating resting only on another candidate's material; guard rules naming known candidates; signal specs `signals.mjs` can read; no ranking language; at most 1,000 words plus 400 per candidate. The research also runs `signals.mjs` on its draft (free), so every spec in a shipped pack resolves.
- **Kept honest by the stack packs:** when a stack pack is researched (5.4), what it found is compared with the decision pack's claims about that candidate; contradictions are reported at gate 3 and fixed in the decision pack.

## 5. Architecture: one entry point, three routes

### 5.0 `/start` — one command that works out what is needed

`/keelwright:start` looks at the folder and picks the route; `/kickoff` and `/adopt` stay as **overrides** for when the guess is wrong (an empty-looking folder that is really a template, an existing repo the user wants to restart).

| The folder has | Route |
|---|---|
| `.keelwright/state.json` | Continue that pipeline, in its mode |
| Nothing, or only notes, specs or a PRD | `/kickoff` (the notes are its input) |
| Code, no Claude setup | `/adopt` create mode (5.2.1) |
| Code with a Claude setup | Doctor (7.0), then audit mode's fixes (7.4) |
| Unclear (a fresh scaffold with a few commits, code in a subfolder only) | Ask, showing what was found |

- "A pipeline in progress" means one not yet complete; a **finished** pipeline routes to the doctor, since the project now has its Claude setup. Files that say nothing about the route (`.keelwright/`, `.gitignore`, the licence, editor and OS files) are ignored. Notes are documents and images (Markdown, text, PDF, Office files, mockups); anything else without a supported manifest is unclear.
- Unclear, concretely: a git repository with **at most 3 commits and 25 code files** (a fresh scaffold: kick off and plan it, or adopt what is there); a manifest only in a subfolder (run from that folder, or kick off here); a Claude setup with no code; code in a language with no toolchain marker. The question names what was found.

- The decision comes from the same facts script as `/adopt`'s preflight (`ANALYSE --preflight`, extended with the kickoff and doctor cases); the blockers (`monorepo`, `toolchain`) still stop the `/adopt` route with their explanation; they don't stop the doctor, which is read-only and works on any repository.
- **Inside the route it also says what it will produce and why** before starting: the document set and the steps it will skip (no ADR-0001 when ADRs exist, no `c4` for one deployable, no `publish` without Confluence or Jira).
- The pipelines stay separate inside (`scripts/lib/pipeline.mjs`, one per mode); `/start` is a routing layer, not a merge.


```
 New project (idea + specs)            Existing codebase
          │                                   │
     /kickoff                              /adopt
          │                                   │
  Interview → PRD → Architecture      Analyse code, docs, specs
  (C4, ERD, ADRs) → Stack → Scaffold  → infer current architecture
          │                                   │  & conventions
          └───────────────┬───────────────────┘
                          ▼
              Shared generator step
     CLAUDE.md · rules · skills · subagents · hooks
          (optional) Jira epics · Confluence pages
```

### 5.1 `/kickoff` — greenfield

Each stage has a step name (in backticks), used to re-run it on its own (5.1.2).

1. `interview` — take the project description and specs as input, identify the **project type** (4.4), and **interview** to close gaps: users, platforms, scale, constraints, non-goals, integrations, content sources, dynamic features, languages, SEO / performance priorities.
2. `brief` — for a project delivered for a client: the **client brief** — stakeholders and who signs off, the commercial frame, the agreed scope and exclusions, how the client wants to work (the account manager's, 5.7). Skipped for internal and own products. → **Gate 1**, shared with `prd`
3. `prd` — propose the **document set** from the catalog (6.0) and write the **PRD** and ADR-0001. No technical choices: the PRD states requirements and constraints, never a framework or a version. → **Gate 1** (the user confirms the PRD and the document set)
4. Produce the remaining documents selected from the catalog (6.0), in three steps that share one gate, each with its own owner (5.7):
   - `architecture` — the **stack**, chosen layer by layer from the decision packs (4.3), with versions resolved live (4.6), ADR-0002 and the ADRs for the other hard-to-reverse decisions, architecture overview, C4, ERD + `schema.sql`, threat model, AI system design, AI eval plan, public API surface
   - `features` — feature breakdown, backlog
   - `design` — visual identity + tokens, screen flow, GDD, asset pipeline, store release checklist

   → **Gate 2**
5. `research` — research conventions and best practices for the chosen stack and produce or refresh its stack packs (5.4). → **Gate 3**
6. `scaffold` — create the repository (5.5).
7. `generate` — the shared generator step (5.3).
8. `publish` — optional: Jira and Confluence output, only when asked for.

### 5.1.1 Editable documents and review gates

All documents are plain Markdown / DSL files in the repository, so the user can edit them directly.

- At each **review gate**, the pipeline pauses; the user reviews and edits the documents, then continues.
- On continue, the pipeline **re-reads the edited files** and treats them as the source of truth — it never overwrites user edits with its own earlier version.
- If an edit changes an upstream decision (e.g. a requirement in the PRD, or the stack ADR), the downstream steps are regenerated and any affected ADRs are updated.
- Each step can also be re-run on its own (e.g. `/kickoff architecture`) after later edits.
- Accepted ADRs are never edited, even when an upstream change affects them: a new ADR supersedes them.
- Approving a gate finalises its documents: the PRD becomes `approved` and the ADRs written for it become `accepted` (each step defines what its gate approval changes).

### 5.1.2 Steps and state

**Step order**

```
interview → { brief, prd } → { architecture, features, design } → research → scaffold → generate → publish
```

| Step | Produces | Gate after it |
|---|---|---|
| `interview` | Project type, interview notes (`.keelwright/interview.md`) | — |
| `brief` | Client brief (`docs/client/brief.md`) — only for a project delivered for a client | Gate 1 (shared with `prd`) |
| `prd` | PRD, document set, ADR-0001 — no technical choices | Gate 1 |
| `architecture` | Stack decisions (researching missing or stale decision packs first), resolved versions, ADR-0002 and the other hard-to-reverse ADRs, architecture overview, C4, ERD + `schema.sql`, threat model, AI system design, AI eval plan, public API surface | Gate 2 (shared with `features` and `design`; each owner approves their own step) |
| `features` | Feature breakdown, backlog | Gate 2 |
| `design` | Visual identity + `design/tokens.json`, screen flow, GDD, asset pipeline, store release checklist | Gate 2 |
| `research` | Stack packs for the chosen stack (5.4) | Gate 3 |
| `scaffold` | Repository, manifests, lockfile, git hooks, CI, dependency updates, smoke tests (5.5) | — |
| `generate` | CLAUDE.md, rules, skills, subagents, hooks, CONTRIBUTING.md (5.3) | Final summary for the user (not blocking) |
| `publish` | Jira epics and stories, Confluence pages | Optional, only when asked for |

Each step only produces the documents in the chosen document set; a step with nothing to produce is skipped (`architecture` never is: the stack is always chosen there). Each step has owners — the roles that run it (5.7).

**Commands**

| Command | Does |
|---|---|
| `/kickoff` | Starts a new run, or resumes from the current step |
| `/kickoff <step>` | Re-runs one step and marks every step after it as `stale` |
| `/kickoff status` | Shows each step's status, open gates, and files changed since they were approved |
| `/kickoff research --refresh` | Re-researches the stack packs even if they are current |
| `/kickoff report` | Shows the run metrics as a scorecard and records the user's rating of each document (8.2) |

**State file**

The pipeline state is kept in `.keelwright/state.json` in the generated project. It is committed, so a teammate or a later run sees the same state, and `/adopt` can read which documents and stack packs the project was built with.

```json
{
  "keelwright": "0.1.0",
  "projectType": "web",
  "currentStep": "architecture",
  "documents": ["prd", "adr", "backlog", "development-workflow", "architecture-overview", "c4", "erd"],
  "steps": {
    "interview": { "status": "done", "at": "2026-11-16T10:02:00Z" },
    "prd": {
      "status": "approved",
      "at": "2026-11-16T10:40:00Z",
      "outputs": { "docs/prd.md": "sha256:…", "docs/decisions/0002-stack.md": "sha256:…" }
    },
    "architecture": { "status": "awaiting_review" }
  },
  "stack": {
    "resolvedAt": "2026-11-16",
    "toolchain": "node",
    "primary": { "choice": "<framework>", "compared": ["<candidate>", "<candidate>"], "decisionPack": "web-framework@2026-12-20" },
    "layers": { "database": { "choice": "<database>", "compared": ["<candidate>"], "reason": "NFR-002, FR-004", "adr": "0003" } },
    "preferences": { "date": "2026-12-01", "used": ["skills: React (strong)"] },
    "versions": { "node": "<x.y.z>", "<framework package>": "<x.y.z>" },
    "packs": { "<framework pack>": "2026-11-16" }
  }
}
```

- The state is changed only through the plugin's state CLI (`scripts/state.mjs`), never by editing the JSON; the CLI is the single place that knows the step order, gates and valid transitions. The plugin needs Node.js 22 or newer for it.
- Step statuses: `pending` · `in_progress` · `awaiting_review` · `approved` (or `done` for steps without a gate) · `skipped` (nothing to produce, with a reason) · `stale`.
- `outputs` stores a hash of every file a step produced, recorded when the step is approved.
- **Edit detection:** on every call, the pipeline re-hashes the outputs of approved steps. If a file changed, the edited file is the source of truth (5.1.1); the pipeline lists the downstream steps that will be regenerated and asks before regenerating them.

### 5.2 `/adopt` — brownfield

- **Create mode** — no Claude setup exists: analyse the codebase, docs and specs; infer architecture and conventions; hand off to the generator.
- **Audit mode** — a Claude setup exists: check its quality and whether it is up to date (section 7).

`/adopt` picks the mode itself: a `CLAUDE.md` or `.claude/` folder, or a complete KeelWright pipeline, means audit mode (7.4, built on the doctor, 7.0); `/adopt audit` asks for it directly. Instruction files of other tools (`AGENTS.md`, `.cursorrules`, `.github/copilot-instructions.md`) don't count as a Claude setup — they are read as input.

### 5.2.1 Create mode

The code is the source of truth. Create mode **describes** the project as it is and builds the agent setup on top of it; it never changes application code, folder structure or dependency versions.

**Steps**

```
analyse → { document, research } → gaps → generate → publish
```

| Step | Produces | Gate after it |
|---|---|---|
| `analyse` | `.keelwright/analysis.md`: project type and toolchain, stack and the versions in use, tasks, structure, conventions, existing docs, what tooling already enforces, gaps | Gate 1 |
| `document` | Architecture overview (as built), threat model (as built), ADR-0001 and ADRs **recorded retroactively** for the main existing decisions | Gate 2 (shared with `research`) |
| `research` | Stack packs for the stack in use, at the **major versions in use** (5.4) | Gate 2 |
| `gaps` | Fixes for missing tooling, each shown as a diff and applied only when the user approves it | — |
| `generate` | CLAUDE.md, rules, skills, subagents, hooks, CONTRIBUTING.md (5.3) | Final summary |
| `publish` | Jira and Confluence (5.6), only when asked for | Optional |

**`analyse`.** A script (`scripts/analyse.mjs`) collects the facts mechanically; the step adds what needs judgement.

- *Facts (script):* toolchain and package manager; runtime pins; direct dependencies with the **locked** versions; frameworks and the stack packs that cover them; tasks (npm scripts, poe, just, Makefile targets) mapped to the task contract (`lint`, `test`, `typecheck`, …); tooling present (linters, formatters, type checking, test runners, git hooks, gitleaks, CI, dependency updates); the folder structure; existing docs (README, ADR folders, `docs/`, CONTRIBUTING, other tools' instruction files); test files; monorepo markers.
- *Judgement (step):* project type; architecture style and layers; conventions the code actually follows — naming, structure, error handling, testing, data access — each **citing the files that show it** and marked *consistent* or *mixed*; the main existing decisions.
- *Gaps:* no secret scanning, no git hooks, no CI or CI that doesn't run the checks, no test or lint task, no dependency updates, runtime or major versions past end-of-life (4.6), personal settings committed.
- At gate 1 the user corrects the analysis. A convention they strike out is never turned into a rule.

**`document`.** The architecture overview follows its template, describing the system as built (with C4 context and container diagrams when there is more than one deployable): locked versions, real routes and folders, flows traced through real files, the departures from the code's own style as debt; no NFR or story IDs, since there is no PRD. Retroactive ADRs (template `adr-retroactive.md`) record decisions already made — framework, database, hosting, auth, anything the code depends on heavily — one per "Decisions in the code" row without an ADR. Each says "Recorded retroactively by KeelWright from the code" with the date it was recorded, cites the files that show the decision, and leaves alternatives and decision-makers as "Not recorded" unless the docs, commit history or the user say otherwise — they are never invented. They are `proposed` until gate 2 and `accepted` after. `doccheck adr-retro` checks the note, the Alternatives section and that every cited file exists. Existing ADRs are kept in their own folder, naming and numbering, and new ones are numbered after them; ADR-0001 is written only when there are none. Existing docs are linked, not rewritten. No PRD. The threat model (6.0) is written as built too: the trust boundaries, entry points and data the code has, each mitigation citing the files that enforce it, and a risk with no mitigation in the code marked `open` — recorded, never fixed by the step. `/adopt` doesn't run the security audit (7.7); its final summary suggests `/keelwright:doctor security` once the setup is in place.

**`research`.** As in 5.4, but for the major versions in use: a project on React 18 gets React 18 conventions, from the documentation for that major. Packs are chosen from the analysis, not from stack rules; the locked version of each pack's primary package is recorded in the state so a cached pack is reused only for the same major. A pack rule that contradicts a convention the analysis recorded is flagged at gate 2, and the project's convention wins unless the user decides otherwise. Newer majors are reported as gaps, never upgraded.

**`gaps`.** For each gap the step shows the fix as a diff — e.g. a gitleaks pre-commit hook, a CI workflow that runs the project's own checks, Dependabot, a single `check` task — and applies it only when the user approves it, one by one, in an order where later fixes can use earlier ones (secrets and hygiene, then tasks, hooks, CI, dependency updates). It uses the project's existing tools (its package manager, its hook manager, its CI system, its task runner) and never replaces them; a new tool comes in only where the project has none, and then from the decision pack's candidates that fit the project's toolchain, with a recommendation and the user's choice (4.8). It never changes application code or the version of an existing dependency; end-of-life runtimes and majors behind are recorded, not upgraded. A committed `.env` is removed from the index with a plain warning to rotate its secrets — history is the user's call. Protected files (`.husky/`, `.pre-commit-config.yaml`) are shown for the user to create when a write is refused. Every decision — applied, applied by the user, declined with the reason, recorded — goes to `.keelwright/gaps.md` as it's made, so a stopped run resumes and the generator doesn't refer to declined fixes; `analyse.mjs --gaps` confirms the applied ones are gone. Nothing is committed by the step.

**`generate`.** The shared generator (5.3), reading `.keelwright/analysis.md`, the overview, the ADRs and `.keelwright/gaps.md` instead of the PRD and `.keelwright/scaffold.md`. Commands are the project's real ones (`pnpm test`, `make lint`); `generatecheck` accepts only those in an adopted project and looks for its own ADR folder. Rules come from the conventions the user kept at gate 1 (citing `C-NN` and their evidence) plus the packs' review rules; a pack rule that contradicts a kept convention is set aside in `.keelwright/generate.md`. The hook config comes from the tools the project already has (`analyse.mjs --hook-config`), and the stop check is its own `check` task — off when it has none. An `implement-change` skill replaces `implement-story` (there are no story IDs). CLAUDE.md links to the existing docs and lists the recorded gaps as known limits; an existing `CONTRIBUTING.md` is kept and extended, not replaced; other tools' instruction files are carried over, never deleted. The rules the existing tooling enforces need no prose, as in 5.3.

**Workspace repos and monorepos.** A repository whose few workspaces make up one product — npm, pnpm or yarn workspaces (Turborepo on top is fine), one lockfile at the root, shared hooks, CI and docs at the root, every nested project a Node.js workspace, at most six — is adopted as **one project from the root** (e.g. `frontend/` and `backend/`). Each workspace gets its own dependencies with locked versions, frameworks, tasks run from the root (`npm run lint --workspace backend`, `pnpm --filter web dev`) and tests; gaps look across them, the analysis and overview describe each workspace and how they connect, rules are scoped to their workspace's folders, and the edit hook runs each workspace's formatter and linter from its folder. Other monorepos (Nx, Lerna, Rush, Cargo or uv workspaces, mixed toolchains, more than six workspaces) aren't supported yet: `analyse` says why and offers to adopt one package, with that folder as the project root. Adopting a single workspace of a workspace repo is not offered: its tooling lives at the root, so the analysis would report false gaps.

**Before it starts.** `/adopt` checks the repository before it creates any state (`analyse.mjs --preflight`) and stops, changing nothing, on an existing Claude setup (audit mode), a monorepo (run it from the package's folder), a toolchain KeelWright doesn't support, or a folder with no project. On a dirty git tree it says so and offers a `keelwright-adopt` branch, so the documents and tooling fixes don't mix with unfinished work. Text passed to `/adopt` is kept in `.keelwright/input.md` as the user's notes about the project; they outrank what the analysis infers.

**State.** The same `.keelwright/state.json` with `"mode": "adopt"`, changed through the same state CLI (`state.mjs init --mode adopt`); a state without `mode` is a kickoff. `status`, `report` and the run metrics work as for `/kickoff`. The document set starts with `adr`, `architecture-overview` and `development-workflow` (no PRD, no backlog). `/kickoff` in a folder that is being adopted sends the user to `/adopt`, and in a folder that already holds a project it offers `/adopt` first.

**Publish.** Confluence only: the documents in `docs/` (the project's own included, unless the user leaves them out), titled with the project's name from the analysis. Jira isn't offered — its plan comes from the PRD's stories and the backlog, which `/adopt` doesn't write.

| Command | Does |
|---|---|
| `/adopt` | Starts create mode (or audit mode, later), or resumes |
| `/adopt <step>` | Re-runs one step and marks every step after it as `stale` |
| `/adopt status`, `/adopt report` | As for `/kickoff` |

### 5.3 Shared generator step

Generates an agent workflow **tailored to the project** — derived from its PRD and architecture, never copied boilerplate:

- `CLAUDE.md`
- `.claude/rules`
- Project-specific **skills** (e.g. the Atomic Design component skill, fed by the visual identity tokens)
- **Subagents** (below)
- **Hooks** (e.g. lint/test on edit, block secrets with gitleaks — in the chosen git hook manager plus a CI step)
- `CONTRIBUTING.md` — generated here, after scaffold, from the same choices as `CLAUDE.md` and the hooks, so all of them use the real commands and never disagree (6.0)
- Optional (`publish` step, 5.6): **Jira** epics/stories and **Confluence** pages via the Atlassian Rovo MCP server

Rules, skills and hooks are built from the stack packs (5.4). The generator never references something it didn't create: a line in a template that points to a missing part (e.g. E2E tests in a project without them) is removed, not left as a placeholder.

**How pack rules are used.** Rules the scaffold already enforces through config, lint, types, CI or hooks (recorded in `.keelwright/scaffold.md`) need no prose — CLAUDE.md only says never to disable those checks. Rules of kind `review` (and any `hook`, `ci` or `test` rule the scaffold couldn't apply) become `.claude/rules/*.md`: one file per area, scoped with `paths` front matter so it loads only when matching files are touched, plus one project-wide architecture file. Duplicates across packs become one rule citing every ID; rules marked not applicable are left out. The mapping is recorded in `.keelwright/generate.md`.

**CLAUDE.md** stays under 200 lines (Claude Code's guidance): what the project is, where the documents are, the commands, the stack, the structure, a few concrete working rules, the workflow and the agents — linking instead of repeating.

**Skills:** `implement-story` (acceptance criteria → tests → code → checks → acceptance review → review → docs) and `new-adr` (numbering, superseding) always; `security-review` when there is a threat model (below); `new-component` (Atomic Design level, theme tokens only) when there is a UI; `new-migration` when there is a database; `change-prompt` (prompt or tool by its `P-` / `T-` ID, eval cases, the `EV-` thresholds) for AI projects; `change-public-api` (breaking or not, the API surface, deprecation, the commit type that sets the version bump) for libraries.

**Claude Code hooks** (scripts shipped with the plugin, copied unchanged into `.claude/hooks/`):
- `guard-files` (before Edit / Write): blocks changes to accepted ADRs except superseding their status, edits to generated files (the theme), and new content gitleaks flags as a secret.
- `format-on-edit` (after Edit / Write): the chosen formatter and linter on the file (e.g. Prettier and ESLint, or Biome; Ruff; `dart format` and `dart analyze`; rustfmt; `gofmt`; `dotnet format`; gdformat and gdlint; for `other`, the commands the tech lead gave); remaining lint errors go back to Claude.
- `check-on-stop` (Stop): the `check` task when files changed; failures go back to Claude, once per stop.

The hooks read which commands to run from `.claude/hooks/config.json`, which the generator writes for the project's toolchain (without it they use the Node.js defaults), so the same scripts serve every toolchain.

**Settings:** `.claude/settings.json` allows only the project's own tasks and read-only git commands, denies force-push, `--no-verify` commits and reading `.env` files; `.claude/settings.local.json` is git-ignored.

**Checked:** the step passes the project's own `check` task and `scripts/generatecheck.mjs` — CLAUDE.md size, commands that exist and use the project's task runner, paths that exist, no placeholders, the agents with explicit tools, a read-only reviewer and a read-only `acceptance-reviewer` (kicked-off projects), a read-only `security-reviewer` naming the framework edition and only `SEC-` IDs that exist in the threat model (when there is one), skill descriptions, rule front matter, every applicable review rule covered and no unknown rule IDs, safe permissions, hook scripts present, `.gitignore`, the hook configuration for the toolchain, and CONTRIBUTING.md agreeing with the Conventional Commits check (commitlint or the pre-commit commit-msg hook).

**Generated subagents**

| Subagent | Tools | Role |
|---|---|---|
| `reviewer` | Read, Grep, Glob, Bash (read-only commands); `disallowedTools: Write, Edit, MultiEdit, NotebookEdit` | Reviews changes against the chosen conventions (Clean Architecture, Atomic Design, Humble Object), the accepted ADRs and the PRD IDs. Never writes. |
| `tester` | Read, Grep, Glob, Edit, Write, Bash | Turns acceptance criteria (`WHEN … SHALL`, Given / When / Then) and success criteria (`SC-`) into unit and end-to-end tests with the project's chosen tools, named after their IDs. |
| `docs-keeper` | Read, Grep, Glob, Edit, Write | Keeps the ERD, `schema.sql`, architecture overview, threat model, backlog and ADR index in sync with the code. Writes new ADRs; never edits accepted ones. |
| `security-reviewer` (when there is a threat model) | Read, Grep, Glob, Bash (read-only commands); `disallowedTools: Write, Edit, MultiEdit, NotebookEdit` | Reviews changes against the threat model's `SEC-` risks, the security framework for the project type at the edition in `reference/security.md` (7.7), and the stack packs' security rules. Approves unless there is a real issue; at most 5 findings, each with `file:line`, the `SEC-` or framework ID, the evidence and a concrete fix. Never writes. |
| `acceptance-reviewer` (when the project has stories: kicked off, not adopted) | Read, Grep, Glob, Bash (read-only commands); `disallowedTools: Write, Edit, MultiEdit, NotebookEdit` | Checks a finished story from the product side: each of its acceptance criteria and success criteria met, not met or not testable, with the test or screen that shows it, and any behaviour no criterion asked for. `implement-story` runs it before the `reviewer`; its verdict goes into the pull request description, where the project manager reads it (5.8). Never writes. |

The subagent definitions are tailored to the project (its conventions, commands and paths), not copied boilerplate. For other project types the `tester` uses the stack's test tools (e.g. the eval runner for AI projects).

**Security reviewer.** Generated when the document set has a threat model (6.0) — that is, when there is something to attack. Its definition names the project's own risks, not a generic checklist: the `SEC-` risks with the paths, routes, tables or tools where each can happen, the roles and what each may do, the data classes marked personal, and the framework edition. The `security-review` skill is its procedure: which paths are security-sensitive (from the threat model), the checks per risk, how findings are reported. `implement-story` (and `implement-change`) runs the `security-reviewer` after the `reviewer` when a change touches a sensitive path, adds or upgrades a dependency, adds a migration, or adds an LLM tool; otherwise the `reviewer` carries a short security section (secrets, input at boundaries, dependencies). The packs' security rules of kind `review` go to `.claude/rules/security.md`, scoped to the sensitive paths, so both agents read the same rules. A project without a threat model (a static site with no forms, an offline game) gets no `security-reviewer`; its `reviewer` keeps the short section, plus headers and third-party scripts for web.

The step ends with a short summary of everything generated, for the user to review.

### 5.4 Research step: conventions per stack

Rules, skills and commands are based on **researched, current** practices for the chosen stack — not on fixed templates.

- **What is researched:** project structure, naming, testing strategy, linting / formatting config, security practices, performance pitfalls, CI/CD and release patterns, and how the chosen conventions (4.2) map onto that stack.
- **Sources, in priority order:** official documentation and style guides → framework maintainers' recommended setups → well-maintained reference projects → community sources, only to fill gaps.
- **Output — "stack packs":** one Markdown file **per technology** (e.g. `astro`, `tailwind`, `vitest`), so packs are reusable across stacks; a project's stack is the set of packs it uses. Each pack has front matter (`id`, `packages`, researched `major`, `researchedAt`, `status`), one section per research topic, a **Rules** table — each rule concrete, with how it is enforced (`lint`, `format`, `types`, `hook`, `ci`, `test`, `config` or `review`, naming the exact tool and rule) and the sources it rests on — and a **Sources** table with each source's kind. A **Scaffold** section says how the technology is set up — the official generator and its non-interactive flags, the files it creates, the config files its rules need, the commands that fill the task contract, the CLIs the machine needs and its CI steps — and the scaffold step follows it (5.5). Its six parts are **Generator**, **Files** (path, kind — `config`, `hook:pre-commit`, `hook:commit-msg`, `test:unit`, `test:e2e`, `ci`, `migration`, `other` — and text the file must contain), **Tasks** (contract task → command), **Machine** (CLI, version check, required or recommended), **On edit** (the command that fixes one edited file, for a formatter or linter) and **CI**; the scripts read the tables, so KeelWright itself holds no knowledge of a particular tool. Facts KeelWright found earlier about a technology (a generator flag, a trap) are kept as `notes` in `stack-packs/shipped.json`, per pack id; the research verifies each before using it. The generator builds rules, skills, commands and hooks from the Rules tables. Template: `templates/stack-pack.md`; procedure: `steps/research-pack.md`.
- **Security section:** names the framework item each rule guards against when there is one (e.g. `A01` from the OWASP Top 10, 7.7), so the generator can route the rules to `.claude/rules/security.md` and the `security-reviewer`, and the audit can tie a finding back to a rule.
- **Checked:** `scripts/packs.mjs validate` enforces the structure: every rule cites a source, no rule rests on community sources alone, at least one official source, rule IDs `<ID>-NN`, known enforcement kinds; the Scaffold section with its six parts, known file kinds, contract task names, commands in backticks (an On edit command takes `{file}`), Machine levels, and cited sources.
- **Reuse:** stack packs are cached and reused across projects. This keeps runs fast and results consistent, and makes the reasoning behind each rule traceable.
- **Storage:** packs shipped with the plugin live in `keelwright/stack-packs/` (listed in `stack-packs/shipped.json`, produced and refreshed by the maintainer script `scripts/research-pack.mjs`). Packs researched during a run are saved to `~/.keelwright/stack-packs/` after gate 3, because the installed plugin folder is replaced on plugin updates. When both exist, the newer pack for the project's major wins; the cache keeps one file per pack and major (`<id>@<major>.md`), so a pack researched for an older major (for `/adopt`) sits next to the current one instead of replacing it. The packs a project uses are copied into `<project>/.keelwright/stack-packs/`, where they are reviewed and edited at gate 3 — edits there apply to that project only. Each project records the pack ids and research dates in `.keelwright/state.json`.
- **Shipped as a cache, not a default:** the packs listed in `stack-packs/shipped.json` (today the web defaults of Phases 1–3 and Astro, and the technologies of the first desktop kickoff: React, Vite, shadcn/ui, Electron, electron-builder and Cloudflare R2). A shipped pack saves research time; it never makes its technology more likely to be chosen (4.3). Every other pack is researched the first time a project needs it.
- **Refresh policy:** a stack pack is re-researched when it is older than **90 days**, when the resolved major version of the stack changes (4.6), or on demand with a `--refresh` flag.
- **Review:** like the other documents, the stack packs are editable and go through a review gate (gate 3) before generation. Rules that contradict an accepted ADR are kept but flagged as not applicable to the project.
- **Decision packs re-checked:** when a stack pack is researched, the step compares its findings with what the decision pack says about that technology — capabilities, guard rules (4.8) — and reports contradictions at the gate; the decision pack is corrected in the user's cache, and in the plugin by the maintainer.

### 5.5 Scaffold step

Creates a working repository for the chosen stack, using the versions resolved in `architecture` (4.6).

**What to create comes from the stack packs.** Each pack's **Scaffold** section (5.4) says how its technology is set up: the official generator and its non-interactive flags, the files it creates, the config files the pack's rules need, the commands that fill the task contract, the CLIs the machine needs, and its CI steps. KeelWright adds the policies (4.1) and checks the result; it holds no knowledge of a particular framework.

**Before anything is created**, a preflight (`scripts/preflight.mjs`) checks the machine: the toolchain's runtime must satisfy every resolved package's requirement (required) and should be the resolved LTS (recommended); git, gitleaks and the CLIs the packs' Scaffold sections list (e.g. a database CLI and Docker when the database runs locally in containers) must be installed. A missing requirement stops the step with instructions; a recommendation only warns.

**Every project gets:**
- The app, created with the official generator pinned to its resolved version, non-interactive, then shaped to the architecture overview's code structure — or, where no non-interactive generator exists, an official template pinned to a commit or the minimal files by hand. It is a **walking skeleton**: web — every P1 route with its layout, title, `lang` and a placeholder heading; mobile and desktop — every P1 screen of the screen flow; game — the GDD's scenes wired from start to quit and one game rule with a test; AI — one prompt file per `P-` ID, typed tool stubs per `T-` ID, the model adapter and the `eval` task over the seed dataset; library — the P1 `API-` items as typed stubs, `--help` / `--version` for a CLI, and the package build. Features come later, story by story.
- The chosen package manager; exact versions in the manifest and a committed lockfile, with the ecosystem exceptions of 4.6; the runtime pinned. Tools the packs require (lint plugins, configs) are resolved now and added to the recorded versions.
- **The task contract** — the same task names in every project: `dev`, `build`, `preview`, `lint`, `format`, `format:check`, `typecheck`, `test`, `test:e2e`, `tokens`, `eval` (AI projects: offline evals, which cost money and are never part of `check`), `check` — run through the toolchain's task runner (npm scripts, poethepoet tasks, `just` recipes), so CONTRIBUTING.md, CLAUDE.md, the hooks and CI can all rely on them.
- Configuration applying every stack-pack rule of kind `config`, `lint`, `format` and `types` that gate 3 left applicable; each applied (or skipped) rule is recorded in `.keelwright/scaffold.md` for the generator and for audits.
- The theme generated from `design/tokens.json` into the chosen styling system (CSS custom properties, Tailwind's `@theme`, a TypeScript object for React Native, a Dart class for Flutter, …) by a script copied into the project (`scripts/tokens-to-css.mjs`), with a drift check in `check`.
- Git hooks with the chosen hook manager: gitleaks on staged changes and the Conventional Commits check on the message, with revisions pinned.
- CI on the chosen service: `check`, the build, the end-to-end tests, gitleaks and the commit check, with every third-party action or image pinned to a commit SHA or digest (`scripts/versions.mjs` resolves release tags to SHAs).
- Automated dependency updates: Dependabot on GitHub, Renovate elsewhere or when the stack chose it.
- One unit test of a real helper and one end-to-end smoke test over the P1 routes or screens (or the type's equivalent), passing out of the box.
- With a database: `docs/architecture/schema.sql` copied into the first migration of the chosen migration tool (6.0, data model lifecycle).
- A package that installing forces below its resolved version gets a hold-back ADR from the scaffold itself (a new file, so not an edit to an earlier step).
- `.env.example`; no secrets are ever written.

The step must pass `check`, `build`, `test:e2e` (when there are end-to-end tests) and `scripts/scaffoldcheck.mjs` before it completes. **`scaffoldcheck` checks the policies and the contract, never particular tools:** exact versions, the tasks, hooks with gitleaks and the commit check, pinned CI, dependency updates, the theme in sync, a migration when there is a schema. What the chosen tools need it reads from the project's packs: every Files row exists and contains what it must (spaces and case ignored), every Tasks row's task is defined, and the hook, end-to-end, unit-test and migration files are where their kinds say. A row that wires a technology into a tool the stack didn't choose (a lint plugin when another linter was chosen) is recorded by the scaffold step under "Pack files not applied" in `.keelwright/scaffold.md`, with the reason, and skipped — the same way as pack rules that don't apply. Where hooks, CI and dependency updates live it finds the way `/adopt` does (`analyse.mjs`), so any hook manager, CI service or update tool passes when it meets the policy. `preflight` checks the CLIs the packs' Machine tables name, and the Claude Code hook configuration (`toolchains.mjs hook-config`, 5.3) runs the packs' On edit commands — without any, the formatter and linter the scaffolded project has. The step records configuration files as its outputs, not source folders, so ordinary feature work doesn't count as an edit to the scaffold. It never commits for the user.

**Toolchains** (details in `reference/toolchains.md`; the mechanical parts are in `scripts/lib/toolchains.mjs`, shared by preflight, `scaffoldcheck` and `generatecheck`) set the task runner, manifest and lockfile and runtime pin: npm scripts for `node`; poethepoet for `python`; `just` for `dart`, `rust`, `go`, `dotnet`, `jvm` and `godot`. The hook manager is chosen like any other tool (`hook-manager`), for every toolchain, and set up as its pack says — with gitleaks and a Conventional Commits commit-msg hook whichever it is.

**When KeelWright can't scaffold the choice** — an engine or IDE whose projects are created in their editor (Unity, Unreal, native Xcode / Android Studio apps: `editor`), or a toolchain it doesn't support yet (`other`) — the step writes `docs/setup.md` (versions, how to create the project in this folder, packages, where code goes, how to run the tasks) and still creates everything that doesn't need the toolchain: `.gitignore`, Git LFS patterns where binary assets need them, git hooks with gitleaks, CI, dependency updates. For `other`, the tech lead gives the commands for the task contract, recorded as `stack.tasks` (`STATE set stack '{"tasks": {"lint": "…", …}}'`, checked against the contract's task names), which the hooks, CI and CLAUDE.md use. Until build step 9, `go`, `dotnet` and `jvm` are scaffolded as `other`. The documents and the Claude setup are generated as usual.

### 5.6 Publish step: Jira and Confluence

Optional, and only when the user asks for it (the `jira` and `confluence` catalog keys). It runs through the **Atlassian Rovo MCP server** with the user's own Atlassian login, so KeelWright never holds Atlassian credentials.

**The repository stays the source of truth.** Requirements, decisions and documents are edited in `docs/` and published again; Jira holds the work's progress (status, assignee, sprint), which KeelWright never touches.

- **Jira:** each feature (`F-`) becomes an epic; each story (`US-`) a story under its feature's epic, with the story sentence, the acceptance criteria and the functional requirements that trace to it; deferred backlog items (`BL-`) that no story covers, and technical debt (`TD-`), become tasks, if the user wants them. Labels: `keelwright`, `kw-<id>` (to find an item again) and `slice-now` / `slice-next` / `slice-later`.
- **Confluence:** every Markdown file in `docs/` becomes a page, under one root page per project, with one parent page per folder (e.g. Decisions). Each page names its source file; links between documents point to their pages; Mermaid diagrams stay as code (Confluence doesn't render them).
- **Re-runnable:** `scripts/publish.mjs` plans the publish from the documents and the record `.keelwright/publish.json` (the site, project and space, and per item its Jira key or page id and a hash of what was sent): new items are created, changed ones updated, unchanged ones left alone. Nothing is ever deleted: an item that is no longer in the documents is reported for the user to close or archive.
- **Asked, not assumed:** before anything is written, the step shows the plan (how many epics, stories, tasks and pages to create or update, where) and waits for the user's go-ahead. An update overwrites only the summary / title and description / body; if a page was edited in Confluence since the last publish, the step asks before overwriting it.

### 5.7 Profiles — who is running it

Different roles work with different documents. A personal profile (`~/.keelwright/profile.json`, set with `/keelwright:profile` and asked once on the first run) holds the person's **name**, **role** (developer, tech lead, designer, project manager, business analyst, account manager) and defaults (Jira project, Confluence space, language). It never holds an email address, and it is not in the repository: several people with different roles work on one project.

**The project's document set doesn't depend on who runs it** — a project kicked off by a PM still gets its architecture and Claude setup, because the next person needs them. But **each part is produced by the role that owns it**: a PM never chooses a stack, writes a C4 model or scaffolds the project (found in the first run by a PM, 2026-11-23: the PM was asked technical questions and shown the stack, the diagrams and the scaffold). The role decides:

- **The steps they run.** Every step has owners (`owners` in `scripts/lib/pipeline.mjs`). When the pipeline reaches a step the person doesn't own, it stops and **hands off**: it says who is next and what they will do. The state is committed, so the next person continues with `/keelwright:start` in the same folder or repository.

  | Role | Runs |
  |---|---|
  | Developer | every step (a solo developer runs the whole kickoff) |
  | Tech lead | every step; owns the technical decisions: the stack (in `architecture`) and the team preferences it weighs (4.3), architecture, C4, ERD, threat model, `research`, `scaffold`, `generate` |
  | Designer | `design`: visual identity + tokens, screen flow, GDD, asset pipeline. On a team without a designer, the tech lead or a developer runs it |
  | Project manager | `interview` (product questions only), `prd` (no stack), `features`, `publish`; `brief` when there is no account manager |
  | Business analyst | `interview`, `prd`, `features`, `publish` |
  | Account manager | `interview` (the client's context), `brief` |
  | no role | every step, as before profiles |

  `/adopt`'s create-mode steps are technical: a developer or tech lead runs them (a PM or BA only `publish`). A gate shared by several owners (gate 2: the tech lead's `architecture`, the PM's `features`, the designer's `design`) is approved part by part, each owner approving their own step.

- **The account manager** owns the client relationship, not delivery: research on agency roles (2026-11-23) agrees that the account manager is the client's single contact and owns the commercial side — what was agreed in sales, the statement of work, change requests with their cost and timeline impact, expectations and updates — while the project manager owns scope, schedule and delivery ([Productive](https://productive.io/blog/project-manager-vs-account-manager/), [Monterail](https://www.monterail.com/blog/account-managers-software-development), [Bitrix24 on the sales-to-delivery handoff](https://www.bitrix24.com/articles/promise-to-delivery-handoff-scope-trust.php), [Connexify on change requests](https://www.connexify.io/blog/how-to-write-an-onboarding-sow-that-prevents-rework)). So KeelWright gives them three things:
  - **The client brief** (`brief` step, `docs/client/brief.md`, only for a project delivered for a client): stakeholders and who signs off, the contract type, deadline and change-request process, the agreed scope, exclusions and scoping assumptions, the client's requirements on technology as the client states them (their cloud, identity provider or code hosting — recorded, never chosen: they are hard constraints for the stack, 4.3) as `TR-` rows giving what each concerns in plain words, the client's words and where they said it, how the client wants updates. The PRD cites the `TR-` IDs in its technical constraints and never restates them. The PRD builds on it and never contradicts it.
  - **Questions for the client.** `(am)` means *only the client can answer*: `/kickoff questions` gathers every `(am)` question in every document (`STATE markers --all`) into one plain-language message to send, and puts the client's answers back into the documents.
  - **The scope change log** (`docs/client/changes.md`). Approving the PRD or the feature breakdown records the agreed scope (`state.scope`: stories with priority, features with slice). A later edit that adds, drops or moves one (`STATE scope`) becomes a `CH-` row before the edit is accepted; the account manager decides each: a **change request** for the client, or **in scope**.
  Account health, renewals and growth stay in the CRM, outside KeelWright.

- **The working set** — the documents the person owns: shown in full at gates, rated in the report, listed first by the doctor. The rest are summarised in a line each and stay open to them.

  | Role | Working set |
  |---|---|
  | Developer, tech lead | architecture overview, ADRs, C4, ERD, threat model, API surface, development workflow, stack packs, the tooling gaps, the Claude setup |
  | Designer | visual identity and tokens, screen flow |
  | Project manager | PRD (goals, scope, release plan), feature breakdown and backlog, release checklist, Jira, `docs/pm/` (5.8) |
  | Business analyst | PRD requirements and acceptance criteria, user stories, feature breakdown and backlog, test scenarios |
  | Account manager | the client brief and the scope change log (`docs/client/`) |

- **The questions they're asked.** Every open question carries the role that can answer it: `[NEEDS CLARIFICATION (lead): …]`. **A project manager, business analyst or account manager is never asked a technical question**: the interview asks them the product side and records the technical side as a `(lead)` question, which the tech lead answers at the start of `architecture`. A gate asks the person only the questions for their role; the others stay open for the right person and are listed as waiting on them.
- **How results are shown** — a developer or tech lead sees diffs, versions and files; a designer the look, the screens and the tokens; a PM sees scope, risks and what is blocked; a BA sees requirements, criteria and data gaps.
- **Defaults** — the name fills `owner` and `decision-makers` instead of a marker; the Jira project and Confluence space prefill `publish`.
- **Extras on request** — documents only one role needs are offered, never part of the default set. A role's recurring work after the kickoff is done by its **role skills** (5.8), KeelWright's own; discovery and strategy are left to pm-skills (5.8). KeelWright's own PRD stays the engineering-facing one that the architecture is built from.

**How it is built** (`scripts/profile.mjs`, `commands/profile.md`, the `owners` of each step in `scripts/lib/pipeline.mjs`):
- `STATE next --role <role>` returns the person's next step, the gate steps waiting for their review, or a `handoff` listing what waits on whom; `STATE start --role` refuses another role's step; `STATE approve <gate> --role` approves only their steps in the gate.
- The tags are `dev`, `lead`, `design`, `pm`, `ba` and `am`; an untagged question is anyone's, and an unknown tag counts as untagged. `STATE markers --role <tag>` lists the person's questions and counts the ones waiting on each other role. A gate's approval is never blocked by another role's questions — they stay open in the document for the right person.
- The team preferences (4.3) are `scripts/lib/team.mjs` behind `profile.mjs team` (show, `skill`, `prefer`, `required`, `avoid`, `remove`, `check`); the profile's `teamFile` points to a shared file, set with `profile.mjs set --team-file`.
- The working sets are file patterns per role (`WORKING_SETS` in `scripts/lib/profile.mjs`); no role means everything is in the working set, as before profiles. Until the account manager's set is defined, everything is summarised for them.
- The doctor's committed record (`.keelwright/doctor.md`) is the team's and doesn't change with the profile; only what the command shows does — the areas in the role's order (`DOCTOR_ORDER`) and in the role's terms.

### 5.8 Role skills — the work after the kickoff

The pipelines end when the project is set up; the people on it keep working. **Role skills** do a role's recurring work on the **project's own records** — the IDs, the state, the open questions, the scope change log, the doctor's history, git — which a general assistant doesn't know. They are plugin skills (`skills/<name>/SKILL.md`, run as `/keelwright:<name>`), not files generated into the project, so every KeelWright project, kicked off or adopted, gets them wherever the plugin runs (the terminal, Claude Desktop, Cowork), and they improve with the plugin.

- **Facts by script, words by the model.** Each skill has a mechanical part (`scripts/roles.mjs <skill> --json`: read-only, offline, free) and writes only from those facts; every statement cites an ID or a file, as the doctor's findings do (7.0).
- **Researched, not copied.** What a good status update, risk log or release note holds comes from a **role pack** (`role-packs/<role>.md`): sourced practice — e.g. the Scrum Guide, the Kanban Guide, PMBOK 7, Shape Up, INVEST — in the stack packs' form, with a Rules table whose "Applied in" column names the skill that applies each rule. Role packs ship with the plugin and are refreshed by the maintainer (`scripts/research-pack.mjs --role`), not per project.
- **Changes go through the existing paths.** A skill that would change an approved document (`impact`, `refine`) shows the change as a diff its owner approves; the edit is then detected like any other (5.1.1), and a change to the agreed scope becomes a `CH-` row for the account manager (5.7).
- **Owned by a role, open to all.** Each skill names its roles, which decide only where it is offered (after a gate, at the end of a kickoff, by `/start` on a finished project); anyone can run it.
- **Templates** for what the skills write live in `templates/pm/` and follow 6.1.

**The project manager's skills** come first:

| Skill | Does | Writes |
|---|---|---|
| `/keelwright:status-update` | A status update since the last one: what was delivered (stories whose tests pass, commits by story ID), what comes next in the slice, what is blocked and on whom (open questions by role), scope changes, the doctor's trend, risks that changed | `docs/pm/updates/<date>.md` |
| `/keelwright:impact <change>` | For a proposed change: the stories, requirements, features, ADRs, screens and tables it touches, by ID; the slice it lands in and what moves because of it; for a client project, a `CH-` draft for the account manager | Nothing until approved; then the document edits and the `CH-` row |
| `/keelwright:refine` | Each story against INVEST and each acceptance criterion against the testable forms (6.1); stories too big for their slice, with a split; requirements without a story and stories without a requirement | Proposed edits, as diffs |
| `/keelwright:risks` | The RAID log — risks, assumptions, issues and dependencies (`RK-`, `AS-`, `IS-`, `DP-`) — from the PRD's risks and assumptions, ADR consequences, `TD-` items, the threat model's open `SEC-` risks in plain words, and questions that block work; each with an owner role and a date to review it | `docs/pm/risks.md` |
| `/keelwright:roadmap` | Now / next / later from the feature slices, each slice tied to the success criteria (`SC-`) it moves | `docs/pm/roadmap.md` |
| `/keelwright:release-notes [<from>..<to>]` | Release notes from the Conventional Commits in a range, grouped by feature and story, for the audience the PM picks (the client, users, the team); breaking changes first | `docs/pm/releases/<version>.md` |
| `/keelwright:coverage` | Which stories and acceptance criteria have tests named after them, whether those passed in the last CI run when it can be read, and which have none; the `acceptance-reviewer`'s verdicts (5.3) when the pull requests can be read | Shown only |

`coverage` belongs to the business analyst too. **Next**, the same pattern for the other roles, each with its role pack: the business analyst (traceability from requirement to story, criterion and test; test scenarios from the criteria; a data dictionary from the ERD), the account manager (a client update in the client's terms, built on `status-update`; a change request with its cost and timeline impact, built on `impact`), and the designer (token drift; screens in the screen flow with no route or component).

**What KeelWright leaves to others.** Discovery and strategy — OKRs, market research, positioning, pricing, go-to-market — are outside KeelWright. For them the PM profile is offered [pm-skills](https://github.com/phuryn/pm-skills) (MIT) when it is installed, and told how to install it when it isn't; KeelWright uses it and never copies it. pm-skills counts as installed when a plugin from its marketplace is in Claude Code's installed plugins.

## 6. Document catalog

KeelWright doesn't produce a fixed set of documents. It has a **catalog**, and `/kickoff` proposes a set from it based on the project type (4.4) and the interview. At the first review gate the user can add or remove documents before anything is written; the chosen set is listed in the PRD's front matter so later runs and `/adopt` know what the project is meant to have.

### 6.0 Catalog

Each document has a **key** — the name of its template — used in the PRD's `documents:` front matter and in `.keelwright/state.json`.

**Always**

| Key | Document | Path in the generated project | Template |
|---|---|---|---|
| `prd` | PRD (includes MVP scope and release plan) | `docs/prd.md` | `templates/prd.md` |
| `adr` | ADRs (ADR-0001 plus at least the stack decision) | `docs/decisions/NNNN-title.md` | `templates/adr.md`; ADR-0001 from `templates/adr-0001-record-architecture-decisions.md` |
| `backlog` | Deferred backlog (or a link to Jira) | `docs/backlog.md` | `templates/backlog.md` |
| `development-workflow` | Development workflow | `CONTRIBUTING.md` (generated in the `generate` step) | `templates/development-workflow.md` |

**Conditional**

| Key | Document | Included when… | Path | Template |
|---|---|---|---|---|
| `client-brief` | Client brief (+ scope change log) | the project is delivered for a client | `docs/client/brief.md`, `docs/client/changes.md` | `templates/client-brief.md`, `templates/client-changes.md` |
| `architecture-overview` | Architecture overview | more than one container or service, or a backend exists — including a managed backend such as Supabase | `docs/architecture/overview.md` | `templates/architecture-overview.md` |
| `c4` | C4 diagrams | same as architecture overview | `docs/architecture/c4/workspace.dsl` (Structurizr DSL) | `templates/c4-workspace.dsl` |
| `erd` | ERD + SQL DDL | the project stores data | `docs/architecture/erd.md` (Mermaid `erDiagram`) + `docs/architecture/schema.sql` | `templates/erd.md`, `templates/schema.sql` |
| `threat-model` | Threat model: assets and data classes (personal data marked), roles and what each may do, trust boundaries and entry points (from the C4 containers), `SEC-` risks — each with where it can happen (paths, routes, tables, tools), its mitigation, how that is enforced (RLS policy, test, lint rule, review) and a status | there is something to attack: a backend (including a managed one), user accounts, stored personal data, an API others call, an LLM with tools or user data, or a package or binary others install | `docs/security/threat-model.md` (1–2 pages) | `templates/threat-model.md` |
| `feature-breakdown` | Feature breakdown | more than ~5 features, or delivery in several slices | `docs/features.md` | `templates/feature-breakdown.md` |
| `visual-identity` | Visual identity | the project has a user-facing UI — for a game only when its UI is built with a UI framework | `docs/design/visual-identity.md` + `design/tokens.json` | `templates/visual-identity.md` |
| `screen-flow` | Screen flow | project type is mobile or desktop | `docs/design/screen-flow.md` | `templates/screen-flow.md` |
| `release-checklist` | Release checklist (stores, signing, updates) | project type is mobile or desktop and ships to app stores or as signed installers | `docs/release-checklist.md` | `templates/release-checklist.md` |
| `game-design-document` | Game design document (incl. scene / state diagram) | project type is game | `docs/gdd.md` + `design/<system>.md` one-pagers | `templates/game-design-document.md` |
| `asset-pipeline` | Asset pipeline | project type is game | `design/asset-pipeline.md` | `templates/asset-pipeline.md` |
| `ai-system-design` | AI system design (model & data flow, prompts, tools, guardrails) | the project calls an LLM or ML model | `docs/ai/system-design.md` | `templates/ai-system-design.md` |
| `ai-eval-plan` | AI / LLM evaluation plan (incl. cost & latency budget) | the project calls an LLM or ML model | `docs/evals/plan.md` + `evals/data/` | `templates/ai-eval-plan.md` |
| `api-surface` | Public API surface, versioning & release policy | project type is library / CLI / API, or the project exposes an API that other systems or teams call | `docs/api-surface.md` | `templates/api-surface.md` |

**Optional** (only when asked for)

| Key | Document | Format |
|---|---|---|
| `jira` | Backlog in Jira | Epics & stories created from the feature breakdown and PRD |
| `confluence` | Published docs | Confluence pages mirrored from `docs/` |
| `architecture-requirements` | Standalone architecture requirements | Only for larger projects; normally covered by the PRD's non-functional requirements and the overview's quality goals |

Diagrams are kept **as code** in the repository, versioned with the project. All templates ship with the plugin.

**Visual identity → code.** The tokens file uses the W3C Design Tokens (DTCG) format, whose first stable version (2025.10) shipped in October 2025. The theme of the chosen styling system is generated from it (e.g. CSS custom properties, Tailwind's `@theme`, a TypeScript or Dart object), so colours, fonts and spacing are defined once. The document explains intent; the tokens file holds the values.

**Data model lifecycle.** The ERD explains meaning and rules; `schema.sql` holds the exact DDL. Entity names in the diagram are the real table names, so the ERD, `schema.sql` and the migrations can be compared mechanically. Before scaffold, `schema.sql` is the source of truth and is edited at Gate 2. The scaffold step copies it into the first migration (e.g. `supabase/migrations/<timestamp>_init.sql`). From then on the migrations are the source of truth, and the `docs-keeper` subagent updates `schema.sql` and the ERD when a migration changes the schema; `/adopt` audit mode flags them when they fall behind (7.1).

**Development workflow → agent setup.** `CONTRIBUTING.md` is for humans; `CLAUDE.md`, rules and hooks are for agents. All are generated from the same choices (branching model, Conventional Commits, quality gates) in the same step, so they never disagree, and `/adopt` audit mode checks them against each other. `CONTRIBUTING.md` keeps its metadata in a hidden first-line comment (`<!-- keelwright: status=… date=… -->`) instead of YAML front matter, because GitHub renders front matter as a visible table.

### 6.1 Template principles

All templates follow the same rules, based on research into PRD, ADR, GDD, eval and screen-flow best practice:

- **Short.** PRD 1–3 pages, ADR one page, GDD max 2 pages. Small documents stay current; large ones go stale.
- **Stable IDs.** `SC-001` (success criteria), `US-1` (user stories), `FR-001` / `NFR-001` (requirements), `ADR-NNNN`, `A-1` / `F-01` (activities / features), `BL-001` / `TD-001` (backlog / tech debt), `EV-001` (eval criteria), `S-01` (screens), `P-01` / `T-01` (prompts / tools in the AI system design), `API-001` (public API items), `SEC-01` (threat model risks), `RK-01` / `AS-01` / `IS-01` / `DP-01` (risks, assumptions, issues and dependencies in the RAID log, 5.8), `TR-01` (the client's requirements on technology, in the client brief). IDs are never renumbered, so agents and other documents can reference them.
- **Testable.** Acceptance criteria use `WHEN … THE SYSTEM SHALL …` or Given / When / Then, so they convert directly into tests.
- **What vs how.** The PRD describes what and why; the stack and architecture live in ADRs and CLAUDE.md.
- **Explicit non-goals and status.** Every document template has non-goals (or a cut list) where they apply and a `status` field in its front matter (`CONTRIBUTING.md` uses a hidden comment instead, see 6.0). Code-format templates (`schema.sql`, `workspace.dsl`) carry their rules in a header comment instead.
- **Unknowns are marked, not guessed.** Open points are written as `[NEEDS CLARIFICATION: …]` and resolved at the review gates.
- **Checked, not just requested.** The mechanical rules (length limits, leftover template placeholders, acceptance-criteria form, ID traceability) are enforced by the plugin's `scripts/doccheck.mjs`; a step must pass it before it completes.
- **ADRs are immutable once accepted.** Changes are made by a new ADR that supersedes the old one. The `prd` step seeds `0001-record-architecture-decisions.md` from its fixed template, and the generator tells agents in CLAUDE.md where ADRs live.

### 6.2 Linked outputs

Documents are generated from each other, so they stay consistent:

- The chosen stack becomes an ADR with its one-sentence summary.
- PRD success criteria (`SC-`) and acceptance criteria become E2E tests (written by the `tester` subagent) or rows in the eval plan.
- `schema.sql` becomes the first migration; afterwards the migrations drive the ERD and `schema.sql`.
- Prompt and tool IDs (`P-`, `T-`) in the AI system design become prompt files and tool names in code.
- Screen IDs (`S-`) become route / component names.
- The feature breakdown's slices drive the PRD release plan; anything outside the current slice goes to the backlog with a reason and a revisit trigger.
- Visual identity tokens become the theme of the chosen styling system and feed the Atomic Design component skill.
- The architecture overview indexes the ADRs and links the C4 workspace and ERD instead of repeating them.
- Feature breakdown and backlog IDs (`F-`, `BL-`) map to Jira epics and issues when Jira output is on.

## 7. Doctor and audit mode: health, drift and quality

### 7.0 Doctor — is the project healthy now?

`/keelwright:doctor` checks a project at any time, on any project with a Claude setup (made by KeelWright or not). It differs from `report` (8.2): the report looks back at one run of KeelWright; the doctor looks at the project as it is today and is meant to be run again and again.

| Area | Checks |
|---|---|
| Claude setup | drift and quality (7.1, 7.2): commands, paths, hooks and skills still match the project |
| Docs vs code | ADR versions vs the lockfile, the overview's routes and containers vs the code, `schema.sql` vs migrations, broken references, old open questions |
| Stack | a new major since the packs were researched, end-of-life dates within six months, security advisories |
| Tooling and security | the open gaps again (`ANALYSE --gaps`), gaps declined earlier worth another look, 7.3 |
| Application security | the security audit (7.7): known vulnerabilities in the locked dependencies, secrets in the tree and history, data access (RLS), the threat model against the code; judgement review with `--deep` |
| Delivery | PRD requirements with no story, stories with no test, Jira status vs what the code has (when Jira is linked) |
| Process | commits follow the project's style, CI pass rate, hooks skipped (`--no-verify` in history) |

- **Output:** pass / warn / fail per area; each finding names its evidence and the command that fixes it (`/adopt research --refresh`, `/adopt gaps`, a document's step). Results go to `.keelwright/doctor.md` with a dated history, so a trend shows: getting healthier or not. The profile (5.7) orders the areas and sets the language; an account manager's view is a short status per area.
- **Free by default:** the first version runs only mechanical checks (the existing `generatecheck`, `doccheck`, `analyse`, `packs` and `versions` scripts, plus git and CI history) — no model calls, so it is fast and costs nothing. Judgement checks (does the overview still describe the code?) come later behind `--deep`, with a cost limit.
- **Read-only:** the doctor never changes a file except its own record. Fixing is audit mode (7.4).


### 7.1 Drift — is the setup out of date?

- Commands in CLAUDE.md that no longer exist in `package.json` / Makefile / CI (e.g. `npm test` → `pnpm vitest`).
- References to renamed or deleted paths, folders, modules.
- Wrong stack or versions (e.g. Express vs Fastify, Node 18 vs 22).
- Dependencies behind their latest stable version, especially major versions and versions that are past end-of-life (see 4.6).
- Rules describing conventions the code doesn't follow — or clear conventions in the code no rule mentions.
- Hooks calling scripts or linters that no longer exist.
- New areas without coverage (new service, migrations folder, infra directory).
- Documents listed in the PRD's document set that are missing or stale (e.g. an ERD or `schema.sql` that no longer matches the migrations, a tokens file out of sync with the generated theme).
- `CONTRIBUTING.md` and `CLAUDE.md` / hooks disagreeing (e.g. different commit format or test command).

### 7.2 Quality — is the setup well written?

- CLAUDE.md too long or vague ("write clean code"); short, concrete instructions work better.
- Contradictions across CLAUDE.md, rules and skills.
- Skill descriptions too vague to trigger, or so broad they trigger constantly.
- Subagents with excessive tool access (e.g. a reviewer that can write) or overlapping roles.
- Requirements only **requested** in text that should be **enforced** by a hook.
- Hooks that are risky, slow, or fail silently.

### 7.3 Security & hygiene of the Claude setup

The setup itself; the project's code and dependencies are the security audit (7.7).

- Secrets or internal URLs in CLAUDE.md, rules, skills or settings — scanned with **gitleaks**, across the working tree and git history (a secret removed in a later commit is still leaked).
- Missing secret scanning: no gitleaks pre-commit hook or CI step in the project.
- Overly broad permission allowlists (e.g. `Bash(*)`).
- Personal settings (`settings.local.json`) committed, or shared settings left local.

### 7.4 Output

- The doctor's report (7.0) with a score per area.
- Fixes as **reviewable diffs**, approved one by one — never silently rewritten, since some unusual rules are intentional.

**Audit mode** (`/adopt audit`, and `/start`'s route for a project with a Claude setup) runs the doctor and turns each finding into a fix (`scripts/audit.mjs`, `commands/adopt.md` section 9):

| Kind | For | The fix |
|---|---|---|
| `rotate` | a leaked secret — always first | the team rotates it; then an environment variable, or `.gitleaksignore` for a fixture; history is never rewritten |
| `edit` | drift in the Claude setup or documents, RLS, CI pinning, the threat model | a minimal diff; a superseding ADR instead of editing an accepted one; a new migration, never an edited one |
| `gap` | missing tooling | the `gaps` step's fix guide |
| `step` | a stale stack pack, regenerated setup, edited documents | the KeelWright step to re-run |
| `upgrade` | a dependency with a known advisory (all of one package's advisories are one fix) | the fixed version within the major; a new major is an ADR and work of its own |
| `command` | hooks not installed in the clone | the command |
| `answer` | open questions | the answers, written into the file |

- Each fix is applied, declined (with a reason; not offered again), deferred, or — for a security finding — accepted for at most 90 days (`security-accepted.json`). **The doctor decides when a fix is done**: `applied` is recorded only when the doctor no longer finds it.
- Decisions go to `.keelwright/audit.md` (committed); security decisions to `.keelwright/security/fixes.json` (git-ignored), and `audit.md` only counts them. Audit mode commits nothing; it suggests one commit per fix.

### 7.5 Build order

1. **Doctor, mechanical checks** first — comparisons against real files, reliable and free.
2. **Audit fixes** — the doctor's findings as diffs, approved one by one.
3. **Quality and judgement checks** next (`--deep`) — refined over time.

### 7.6 Extensions

- Run drift checks in **CI** or as a hook after large merges.
- Audit `/kickoff` output a few weeks into a project; recurring findings feed back into the generator.

### 7.7 Security audit — the project's code and dependencies

`/keelwright:doctor security` runs only this area; every doctor run includes its mechanical checks. Like the rest of the doctor it is read-only, mechanical and free by default, with judgement behind `--deep`.

**Frameworks per project type.** The editions live in `reference/security.md` and are updated in the plugin, never looked up per run; the generated `security-reviewer` names the same edition.

| Project type | Framework |
|---|---|
| Web | OWASP Top 10 (2025), with ASVS 5.0 level 1 as the checklist behind it |
| Mobile | OWASP MASVS 2 |
| Desktop | The web or API list for anything that talks to a backend, plus the chosen framework's own security guidance (e.g. Electron's security checklist, Tauri's capabilities); the edition is fixed in `reference/security.md` when the type is built |
| AI / LLM | OWASP Top 10 for LLM Applications (2025), plus the web or API list for the rest of the system |
| Library / CLI / API | OWASP API Security Top 10 (2023) for an API; for a library or CLI: input handling, unsafe defaults and supply chain (what the published package contains, install scripts, pinned release workflow) |
| Game | The API list for an online backend; otherwise the mechanical checks only |

**Mechanical checks (free, default)**

| Check | How |
|---|---|
| Known vulnerabilities | Every **locked** dependency version (direct and transitive) queried against OSV.dev — one API for npm, PyPI, crates.io, pub.dev and more, Node.js built-ins only; severity from the advisory, the fixed version named. Offline or rate-limited: "not checked", never a pass. |
| Secrets | gitleaks over the working tree and the whole git history; a secret found only in history still fails (rotate it — removing the commit isn't enough). |
| Safety nets | The security gaps from `ANALYSE --gaps`: secret scanning in hooks and CI, dependency updates, CI actions pinned to a SHA, `.env*` git-ignored, lockfile committed. |
| Data access | When the database is exposed through an API (e.g. Supabase): every table in the migrations has row-level security enabled and at least one policy; tables holding personal data per the threat model are named in the finding. |
| Threat model vs code | `SEC-` mitigations whose enforcing file, policy or test no longer exists; containers, routes, tables or LLM tools added since the threat model's date that it doesn't mention. |
| Static analysis (optional) | Semgrep, when installed, with its default ruleset; findings limited to the project's own code. Not installed: a note saying how to install it (not a warning — it is optional). |

The only data that leaves the machine is the locked packages' names and versions, sent to OSV.dev (and Semgrep's ruleset download); `--offline` skips both, and the dependencies are then "not checked".

**Judgement review (`--deep`, costs money, `--max-cost` required).** The project's `security-reviewer` — or a read-only `security-auditor` shipped with the plugin when the project has none — reviews the whole codebase area by area, in the order of the threat model's trust boundaries, against the framework and the `SEC-` risks: access control on every route and handler, injection, authentication and sessions, input validation at boundaries, secrets and personal data in logs and errors, SSRF, unsafe deserialisation; for AI projects prompt injection reaching tools, unchecked model output and excessive agency. Every finding cites `file:line`, the framework or `SEC-` ID, the evidence and a concrete fix. A second, independent pass tries to disprove each finding before it is reported; findings it disproves or whose cited code doesn't exist are dropped.

- **How it runs** (`scripts/deep.mjs`): `--plan` lists the areas for free — the code split by folder into areas of at most 60 files, tests and fixtures left out, the threat model's sensitive paths and entry points first, at most 15 areas (the rest listed as not reviewed). Each area is one headless, read-only `claude -p` call (Read, Grep, Glob, read-only git; no writes, no network) with structured output, and its findings one more call that disproves or confirms them, which may lower a severity but never raise it. Each call gets what is left of `--max-cost` as its own `--max-budget-usd`, so the limit is hard; findings the limit leaves unverified are dropped, never reported unchecked. `--area` reviews one area.
- **Its record:** `.keelwright/security/deep.json` (git-ignored); every later audit carries its findings (check `deep`, fingerprint `deep:<category>:<file>:<hash of the title>`) until they are fixed, accepted, or the file they cite is gone.

**Output**

- **Findings:** severity (critical, high, medium, low), status (`open`, `accepted`), evidence, fix and a stable fingerprint, in `.keelwright/security/audit.md` (and `audit.json`) with a dated history. The folder **git-ignores itself** (its own `.gitignore` is `*`), so the doctor never has to edit the project's `.gitignore` — open findings in a committed file disclose the vulnerabilities, worst of all in a public repository. `.keelwright/doctor.md` keeps only the counts per severity, so the trend is still committed. One secret carried through several commits is one finding.
- **Accepted risks:** `.keelwright/security-accepted.json` (committed) holds each accepted finding's fingerprint, the reason, who accepted it, when, and an end date at most 90 days later (a later one is cut to 90 days), after which it comes back as `open`.
- **Area result:** fail on any open critical or high finding or any leaked secret; warn on medium or low findings or a check that couldn't run (Semgrep missing excepted); pass otherwise.
- **Fixes** go through audit mode (7.4) as diffs approved one by one; dependency upgrades follow the version policy (4.6, an ADR for a new major). With Jira linked (5.6), critical and high findings become Jira issues when the user asks, labelled `security`; they are never published to Confluence.
- **Limits:** the report says plainly that it is not a penetration test and doesn't cover the deployed infrastructure.

## 8. Test projects and evaluation

KeelWright is improved by running it on real projects and measuring how well each step does. Two loops feed each other: **real runs** show where users have to correct the output; the **evaluation suite** turns each finding into a repeatable check, so it stays fixed.

### 8.1 Test-case criteria

The first Phase 1 run uses a project that is:

- Small enough to complete end to end in a short time.
- Mostly static with a few optional dynamic features — to test leaving out the layers a project doesn't need (4.3).
- UI-centric — to exercise Atomic Design, Playwright and Vercel deployment.
- Documented through the PRD and ADR templates.

The first test project is a personal website with a professional page and a ski instructor page (`test-project-personal-website.md`, kept outside the plugin repository).

### 8.2 Run metrics

Every `/kickoff` run records metrics automatically in `.keelwright/metrics.json`, through the state CLI — the steps don't have to remember to do it. Nothing leaves the project folder.

| Metric | Recorded when | What it shows |
|---|---|---|
| Runs per step (first run + re-runs) | step started | Steps the user had to redo |
| Time per step and time at each gate | step started / completed, gate approved | Where the run is slow or the review is heavy. When every output was written before the step was started, the time is reported as "not measured" and `complete` warns |
| **Edit size per document at each gate** — lines added / removed between what the step generated and what the user approved | gate approved (compared with a snapshot taken at completion; the front-matter `status:` line that approval itself sets is left out) | **The main quality signal**: how much the user had to rewrite |
| Open `[NEEDS CLARIFICATION]` markers at review and at approval | step completed, gate approved | Open questions left, and how many the gate resolved |
| Edits accepted after approval, and steps regenerated because of them | accept-changes | Upstream decisions that didn't hold |
| Step-specific counters (e.g. questions asked, interview rounds, document-check failures before passing) | reported by the step | Step behaviour worth tracking |

Snapshots for the edit comparison live in `.keelwright/snapshots/` only until the gate is approved.

**Report.** `/kickoff report` summarises the metrics as a scorecard and asks the user to rate each generated document: **used as-is**, **small edits**, **rewritten**, or **deleted**. The report is written to `.keelwright/report.md`.

**Follow-up.** A few weeks into the project, the user re-rates the documents (still current and used, or stale / ignored) — the same check `/adopt` audit mode later automates (7.6).

### 8.3 Evaluation suite

An automated suite in the plugin's `evals/` folder (`node evals/run.mjs`; details in `evals/README.md`):

- **Runner:** each run starts a headless Claude Code session (`claude -p`) with the plugin, in a temporary folder outside the repository; it answers the interview from the case and approves gates up to the case's stop gate.
- **Cases:** a project description, scripted interview answers (and, where a case needs them, team preferences and a client brief), a stop gate and the expected results. The first three are web projects with different mixes of routes (4.7): the personal website test project, a SaaS app with logins and stored data, and an internal dashboard behind a login. One case per other project type follows — a mobile app with offline use, a browser game, an AI assistant with tools, a command-line tool and a desktop app — each checking the type, the main decision, the toolchain and the type-specific documents. Cases where a choice must follow a constraint or a preference — a client that requires Azure and .NET, a team that works in Vue — check that it does.
- **Runs per case:** 3 by default, because outputs vary between runs; each grader's score is its pass rate, compared with a threshold (default 67%).
- **Code graders (deterministic):** `doccheck` passes for every document; the expected project type, toolchain and document set; the main decision among the case's acceptable choices, never one expected winner; the decision record — at least two candidates compared, every criterion tied to a requirement ID or a team preference, every hard constraint honoured, the preferences used quoted, an ADR for each hard-to-reverse layer and none for the others; listed documents are written; ADRs cite requirement IDs; versions are stable, published on the toolchain's registry and either the newest or explained in an ADR; the run reached its stop gate.
- **Model judges (one pass / fail question each, 3 votes, majority wins):** invented facts in the PRD; interview questions the input already answered. Earlier results can be re-graded without new runs (`--regrade`), so grader changes cost only the judge calls.
- **Why a custom runner, not `claude plugin eval`:** at Claude Code 2.1.325 `claude plugin eval` runs a single prompt and has no script or exit-code grader, while KeelWright needs several turns (interview answers, gate approvals) and deterministic graders. A no-plugin baseline arm through `claude plugin eval` can be added later.

**When it runs** — runs cost money (about $1.60 per run to gate 1), so the suite is tiered:

| When | What |
|---|---|
| Every pull request | Unit tests only (free) |
| Pull requests with the `evals` label | Smoke: every case once, to gate 1. CI suggests the label when steps, templates, reference rules, document checks or eval cases changed |
| Weekly, on `main` | Full suite — catches drift from model updates and registry changes even when the code didn't change |
| Before a release | Full suite, recorded in `evals/scoreboard.md` |

Every run has a cost limit (`--max-cost`); CI needs `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` as a secret and skips the evals without one.

### 8.4 The improvement loop

1. Each real run gets a record in `evals/runs/YYYY-MM-DD-<project>.md`: the report, the ratings and the findings.
2. Each finding becomes a GitHub issue.
3. Each fix adds a check: a `doccheck` rule when it can be checked mechanically, otherwise an eval case or judge — so the same problem can't return unnoticed.
4. Scores per release are tracked in `evals/scoreboard.md`.

Examples from building the steps:
- Three runs produced PRDs of 2,950, 2,450 and 2,350 words against a 1–3 page target; prose guidance didn't fix it, so the length limit became a `doccheck` rule the step must pass (1,798 words on the next run).
- The first eval run's invented-facts judge caught the PRD inventing a backstory for the problem statement; the `prd` step now takes the problem only from the input and marks missing evidence as an open question.
- The judges then caught invented user context in 2 of 3 cases ("mostly desktop, a few sessions per month") — the template's Context column invited guessing; the `prd` step now fills it only from the input and writes `—` otherwise. The next run passed.
- A single judge vote once concluded "pass" in its reasoning but returned "fail"; judges now reason first and vote three times.
- A second real `/kickoff` (a skier's portfolio site: TanStack Start, GSAP, Lenis; kept out of `evals/runs/`) went from interview to Claude setup in 38 minutes, with gate reviews of 1, 13 and 1 minutes; 9 of 10 stack packs were reused. 26 of 27 generated documents were used as-is and 1% of their lines changed at review. Yet the first review of the **built** site listed nine broken scroll animations (sections stuck while pinned, a counter that never moved, trails running ahead of the skier) that the passing tests missed, and nothing had ever been committed, so the hooks, gitleaks and CI had never run. Good documents don't make a good product: `implement-story` and `implement-change` now have a **Look at it running** step for UI projects (screenshots at several scroll positions for motion), which `generatecheck` requires for web, mobile and game projects; the doctor reports a repository with no commits instead of calling it "not a git repository". The PRD was approved with its 4 open questions still open — audit mode now offers them as fixes.
- The first run of the Phase 3 cases (2026-11-20, $10.79): the deep review found every planted vulnerability for $1.82 — but reported the injection and the missing admin check twice (the `src` area followed calls into `src/routes`) and repeated what gitleaks and the RLS check had already found. Findings are now merged across areas (same file, category and nearby line), and each area reports only fixes in its own files, leaving the mechanical checks' ground to them. The `/adopt` case's three failures were the graders': folders cited as `src/routes/` counted as missing, and "no `.nvmrc`" or a Gaps-table proposal counted as a citation; each was fixed with a test before re-grading.

## 9. Roadmap

| Phase | Scope |
|---|---|
| **1 — MVP** | The complete `/kickoff` pipeline (5.1): all steps, review gates and the state file (5.1.2); every project type (4.4) with stack recommendation (4.5) and live version resolution (4.6); the full document catalog (6.0); research step with stack packs, shipping the default web stack and Astro first (5.4); scaffold (5.5); generator with CLAUDE.md, rules, skills, hooks, CONTRIBUTING.md and the three subagents (5.3); optional Jira / Confluence output. Run metrics and the evaluation suite (8.2–8.4). Validated by a run on one real project (8.1). |
| **2** | `/adopt` create mode. |
| **3** | The doctor (7.0) with the security audit (7.7); the threat model and the generated `security-reviewer` (5.3); `/start` (5.0) with audit mode (7.4) as its route for projects with a Claude setup; profiles (5.7). |
| **4** | Choosing instead of defaulting: no default stack — every layer chosen from researched decision packs, weighed against the requirements, the constraints and the team's preferences, with one ADR per hard-to-reverse decision (4.1, 4.3, 4.8); scaffolding from the stack packs (5.5); the desktop project type and the `go`, `dotnet` and `jvm` toolchains (4.4); role skills, the project manager's first (5.8). |
| **5** | KeelWright for Mac (3): a desktop app over the plugin's files and scripts, with no model calls of its own — projects, documents, open questions answered in place, gate review and approval, the doctor and its history (its first view), fixes, the profile — and a hand-off to Claude Desktop, or the user's own API key, for the steps that need a model. First, the plugin as it is in Claude Desktop, tried with a PM and an account manager. |

**Phase 1 build order**

1. Plugin skeleton, loadable locally (`claude --plugin-dir`), with the repository under git.
2. `/kickoff` entry point, state file, step order and review gates.
3. `interview` and `prd` — web first, including the frontend rules (4.7) and version resolution.
   - 3.1 Run metrics and `/kickoff report` (8.2).
4. `architecture`, `features`, `design` for web.
   - 4.1 Evaluation suite (8.3), starting with cases for `interview` through `design`.
5. `research` and the first stack packs.
6. `scaffold` for web.
7. `generate`.
8. Other project types: type detection, stack recommendation, type-specific documents and scaffolding.
9. `publish` (Jira / Confluence).
10. Run on the real test project; record it in `evals/runs/` and feed the findings back (8.4). Done: `evals/runs/2026-11-17-portfolio-26.md`.

**Phase 2 build order** (`/adopt` create mode, 5.2.1)

1. `analyse`: the facts script (`scripts/analyse.mjs`) with tests, the step and the analysis template.
2. `/adopt` entry point: mode detection, the adopt pipeline in the state CLI, gates, status and report.
3. `document` and `research` for existing projects.
4. `gaps`, and `generate` reading the analysis (the project's own commands and conventions); `publish` (Confluence) for adopted projects.
   - 4.1 Workspace repos adopted as one project (found preparing the real run: the target repository is a `frontend/` + `backend/` npm workspace repo).
5. Evaluation cases on fixture repositories, including a grader that every cited file exists: `adopt-orders-api`, `adopt-etl-python`, `adopt-workspace-app` (`evals/README.md`), with graders for cited files, untouched code, planted conventions and gaps, versions in use, the ADR folder, retroactive ADRs and pack majors.
6. Run on a real repository without a Claude setup; record it in `evals/runs/` and feed the findings back. Done: `evals/runs/2026-11-18-esn-fm.md`.

**Phase 3 build order**

1. Doctor, mechanical checks only: `scripts/doctor.mjs` reusing the existing checkers, `.keelwright/doctor.md` with history, `/keelwright:doctor`; tested on the esn-fm adoption and on a project with a hand-made Claude setup.
   - Built first: setup, docs vs code, stack (offline: pack majors vs the lockfile, pack age, end of life as recorded by `gaps`), tooling and security, process (commit style, hooks installed). Next: delivery (PRD requirements without stories, stories without tests), stack checks against the registries (`versions.mjs`, a new major, end-of-life dates), CI pass rate.
   - 1.1 The security audit's mechanical checks (7.7): OSV lookup of the locked versions, gitleaks over history, the security gaps, RLS in migrations, the optional Semgrep run; `/keelwright:doctor security`; `.keelwright/security/` git-ignoring itself and `security-accepted.json` with expiry. Built first: all of these; the threat model vs code check comes with the threat model (step 2).
2. Security reviewer: the `threat-model` catalog key and template, written by `architecture` (`/kickoff`) and `document` (`/adopt`, as built) with a `doccheck threat-model` (length, `SEC-` IDs, every cited file exists); `reference/security.md` with the framework editions; the `security-reviewer` agent, `security-review` skill and `.claude/rules/security.md` in `generate`, the hand-off from `implement-story` / `implement-change`; `generatecheck` checks for them. Changes `scripts/lib/pipeline.mjs`, both commands and 5.1.2 / 5.2.1 / 6.0 together. Built, with the threat model vs code check of 7.7; `doccheck threat-model` requires existing files only for `mitigated` and `open` risks, since `/kickoff` writes its risks as `planned` before the code exists.
3. `/start`: the routing in the preflight, the command, `/kickoff` and `/adopt` kept as overrides. Built: `route` in `analyse.mjs --preflight` and `commands/start.md`; the doctor route names the fixes until audit mode (step 4) applies them.
4. Audit mode: the doctor's findings as fixes, approved one by one (7.4); `/start`'s route for a project with a Claude setup. Built: `scripts/audit.mjs` (plan, check, decide, accept) and `/adopt` section 9.
5. The security audit's judgement review (`--deep`, 7.7): area-by-area review, the disproving second pass, the plugin's `security-auditor` for projects without a `security-reviewer`, Jira issues for critical and high findings on request. Built: `scripts/deep.mjs`, `agents/security-auditor.md`, `/doctor` section 3; not yet run against a real model — its first run is with the security fixture (step 7).
6. Profiles: `/keelwright:profile`, role-tagged questions, working sets at gates, in the report and in the doctor; pm-skills offered to the PM profile. Built: `scripts/profile.mjs`, `commands/profile.md`, `STATE markers --role`, and the profile sections of `/kickoff`, `/adopt`, `/doctor`.
7. Evaluation cases for routing, the doctor (planted drift), role-tagged questions and security: a fixture repository with planted vulnerabilities (an injectable query, a table without RLS, a hard-coded key in history, a dependency with a known advisory, a route missing its role check), graded on each one found, no finding citing missing code, and the threat model naming the planted surface; a run on a real repository with a Claude setup. Built: the six cases (`start-notes`, `start-code`, `doctor-drift`, `pm-kickoff-booking`, `adopt-security-shop`, `security-shop-deep`), the `security-shop` fixture with a scripted history, the runner's `command` and `deep` modes and per-run profile folder, and eight graders (`evals/README.md`); the `doctor-drift` fixture found that a rule scoped to a deleted folder went unnoticed, now a `generatecheck` rule. First run (2026-11-20, one run each, $10.79): all six pass after three grader fixes; audit mode on a copy of a real kickoff project (the skier portfolio) cost $0.35, found the four expected fixes and changed nothing before approval.

**Phase 4 build order** (choosing instead of defaulting, desktop apps, role skills)

1. The design in this specification (2026-12-20).
2. Decision packs: `templates/decision-pack.md`, `steps/research-decision.md`, their validation in `scripts/packs.mjs` (every candidate rated on every criterion with a source, an official source per candidate, no ranking), the cache in `~/.keelwright/decision-packs/`, and `scripts/research-pack.mjs --decision`. Built: `scripts/lib/decisions.mjs` behind `packs.mjs` (`validate` and `save` for both kinds of pack, `list`, `plan` and `install` with `--decision`, and `candidates`), the template and procedure, `research-pack.mjs --decision`, and `decision-packs/shipped.json` with the 34 decisions to research — the candidate rows of 4.5 split so that each pack holds alternatives only.
3. Maturity signals: `scripts/signals.mjs` for the registries `scripts/versions.mjs` already reads, plus GitHub; network injectable, tests offline. Built: `scripts/lib/signals.mjs` (npm, PyPI with pypistats.org, crates.io, pub.dev, GitHub, and Statuspage-compatible status pages, which this step added for hosted services) behind `signals.mjs <spec>…` and `signals.mjs --decision <id | file> [<candidate>…]`; decision packs' signal specs validated by the same parser.
4. Team preferences and client constraints: `team.json` with `/keelwright:profile team` and the profile's `teamFile`; a section in the client brief for the client's requirements on technology. Built: `scripts/lib/team.mjs` (entries per layer by decision id, their checks, writes only by a tech lead, a developer or no role) behind `profile.mjs team` and the command's `team` section; `teamFile` in the profile; the client brief's **Requirements on technology** with `TR-` rows, checked by `doccheck` (word limit 800), asked in the `brief` step and cited by the PRD.
5. Choosing without defaults: `reference/<type>-stack.md` rewritten as deciding questions, layers and pack ids, with their guard rules moved into the decision packs; `steps/architecture.md` following 4.3; the `stack` state (`primary` without `rule`, `layers` with what was compared and why, `preferences`) in `scripts/lib/state.mjs` with tests; a `doccheck` for the Stack table and the ADR set (an ADR for each hard-to-reverse layer, none for the rest). Built: the five references as deciding questions and layer tables (a test ties them to `HARD_TO_REVERSE` and the shipped decisions), with the old guard rules moved into the research brief; `steps/architecture.md` following 4.3 — needs, decision packs reused or researched, constraints from the `TR-` rows and the team's `required` / `avoid`, a shortlist with weights the tech lead confirms for the main and hard-to-reverse decisions, the signals, the matrix, fit as a set, the record; `STATE set stack` validation; `doccheck stack:.` (`scripts/lib/stackrecord.mjs`); the overview's Stack table and the ADR template's Comparison section; `research` checking the stack packs against the decision packs; the eval grader on the choice without a rule number. Until build step 7 ships the decision packs, a project researches the packs it needs at the start of `architecture`; until step 6, the toolchains KeelWright doesn't scaffold get a setup document.
6. Scaffolding from the packs: the Scaffold section in the stack-pack template and its validation; `reference/web-scaffold.md` reduced to the contract; `scaffoldcheck`, `preflight`, `toolchains` and `generatecheck` reading the chosen tools from the state instead of assuming them; the `other` fallback; the shipped stack packs re-researched with their Scaffold sections. Built: the Scaffold section (six parts, parsed and validated in `scripts/lib/packs.mjs`) in the template and the research procedure, with the facts KeelWright knew about particular tools (Expo, Phaser, tsdown, Husky, Astro, Supabase, pre-commit, …) moved into `notes` in `stack-packs/shipped.json` for the research to verify; `scaffoldcheck` reading the packs' Files and Tasks and finding hooks, CI and dependency updates like `/adopt` (tested with lefthook, Cypress and GitLab CI); `preflight` reading the Machine tables instead of special-casing Supabase; the hook configuration from the packs' On edit tables (`scripts/lib/hookconfig.mjs`); `generatecheck` asking every kickoff project for a hook configuration and the Conventional Commits rule in CONTRIBUTING; the `other` toolchain with `stack.tasks`; `reference/web-scaffold.md` and `reference/toolchains.md` without tool names; the templates' tool names turned into placeholders; the "Pack files not applied" record for rows that wire a technology into a tool the stack didn't choose; the ten shipped stack packs re-researched with their Scaffold sections (2026-12-20, `research-pack.mjs --shipped --max-cost 30`: all ten valid, $24.41).
7. Research and ship the decision packs for the candidate list (4.5): web first, then AI, mobile, library / CLI, game, desktop and the services. It costs money: each pack is researched under a cost limit, and the cost is recorded in `evals/runs/`.
8. Desktop apps: `desktop` in `scripts/lib/pipeline.mjs`, `reference/desktop-stack.md`, the screen flow and release checklist for desktop, the security framework edition (7.7), and the scaffold for the toolchains it uses.
9. The `go`, `dotnet` and `jvm` toolchains: `scripts/lib/toolchains.mjs` and `reference/toolchains.md`, version resolution in `scripts/versions.mjs`, maturity signals for `go:`, `nuget:` and `maven:` in `scripts/signals.mjs`, and `analyse` support so `/adopt` takes such projects too.
10. Role skills for the project manager: `role-packs/pm.md`, `scripts/roles.mjs`, the seven skills, `templates/pm/`, the working set and the offers; pm-skills offered for discovery and strategy only. Then the `acceptance-reviewer` in `generate`, `implement-story` and `generatecheck`.
11. Evals: the existing web cases graded on acceptable choices and the decision record instead of one expected framework; new cases — a client that requires Azure and .NET, a team that works in Vue, a desktop app, a Go command-line tool — and the PM skills on the `pm-kickoff-booking` output.
12. Real runs, recorded in `evals/runs/`: a kickoff where the Phase 1–3 default would have been the wrong choice, and a project manager using the role skills on a real project for two weeks.
13. The business analyst's, account manager's and designer's role skills (5.8), each with its role pack.

**Phase 5 build order** (KeelWright for Mac)

1. The plugin in Claude Desktop, before any app: `/start`, `/kickoff` and `/doctor` in Cowork and the Code tab with a PM and an account manager profile, recorded in `evals/runs/`; whether the profile survives between Cowork sessions; how an app can hand a step to Claude Desktop; the guide "KeelWright without a terminal".
2. The plugin commands the app needs: `state.mjs markers answer` (the answer replaces the marker, the change is shown, `doccheck` runs) and `markers pass` (to another role, with a note); a JSON output checked for every script the app reads.
3. The viewer: projects, overview, documents with their diagrams drawn, open questions, the doctor's trend, security counts, the report, and the menu bar. No model calls.
4. The actions: answering questions, gate review and approval, fixes, the client's scope decisions, the profile; **Continue in Claude** for the steps that need a model.
5. The API-key path: the Agent SDK with the plugin loaded, `AskUserQuestion` as forms, a hard cost limit per run.
6. KeelWright panels inside Claude conversations (MCP Apps), only if step 1 shows Claude's own forms fall short.

## 10. Open questions

- **Static analysis** — Semgrep as an optional tool (7.7), or also offered as a gap for projects without one; its community rules' licence allows local use, to be confirmed for anything hosted (Phase 5).
- **Security findings at gates** — whether an open critical finding should block `/kickoff publish` or only be shown.
- **Sharing team preferences** (4.3) — a file in a shared repository (`teamFile`, built first) or a setting the organisation pushes with the plugin through managed settings.
- **Cost of the decision packs** (4.8) — researching the whole candidate list and refreshing it every 90 days; whether refreshes should be staggered, or a pack refreshed only when a project needs it.
- **Toolchains after `go`, `dotnet` and `jvm`** — PHP, Ruby and Elixir stay `other` (a setup document, 5.5) until a real project needs one.
- **Role outputs in Confluence** — whether `publish` (5.6) includes `docs/pm/`.
- **Claude Code from the app on the user's plan** — whether an app may run the user's own installed Claude Code (`claude -p`) on their subscription; until Anthropic confirms it, the app hands steps to Claude Desktop or uses an API key (Phase 5).
- **The hand-off to Claude Desktop** — whether Claude Desktop can be opened on a folder with a command ready, or the app copies the command and opens Claude (Phase 5).

Name decided: **KeelWright** — a wright is a builder; a keel is what keeps a vessel stable and on course.
