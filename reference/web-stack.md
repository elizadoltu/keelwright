# Web stack: what to decide

<!--
Runtime copy of spec 4.1, 4.3, 4.5 and 4.7 for web apps and sites, read by the `architecture` step
(the stack is the tech lead's choice). Keep it in sync with keelwright-spec.md: a change to one is a
change to both. There are no defaults and no ordered candidates: the candidates for each decision,
when each fits and the traps that change a choice are in its decision pack (spec 4.8).
-->

## The main decision: the web framework

Decision pack: `web-framework`. The deciding question is not a framework name but: **must the first HTML response already contain the content?** Pages that must rank on Google or be cited by AI search need server-rendered or prerendered HTML — AI crawlers (GPTBot, ClaudeBot, PerplexityBot) fetch raw HTML and don't run JavaScript. Pages behind a login don't.

Answer from the PRD before shortlisting:

1. **The routes:** mark every route a P1 or P2 story needs `static` (prerendered at build time), `server` (rendered on request) or `client` (rendered in the browser). The mix is a criterion: a framework that can't serve it is out.
2. **How the public content changes:** per request, per deploy, or edited by people who aren't developers (then the `cms` decision matters).
3. **What it must fit:** existing code, the client's requirements on technology (`TR-`), the team's skills and standards.
4. **Where it can run:** the host the client or the company requires, and whether that host supports the framework's server rendering — decided with `hosting`, as a set.

## Layers

| Layer | Decision | Needed when | ADR |
|---|---|---|---|
| Web framework | `web-framework` | always | ADR-0002 |
| Runtime | `runtime` | always | — |
| Package manager | `package-manager` | always (JavaScript) | — |
| Monorepo tool | `monorepo` | several apps or packages in one repository | — |
| Backend / API | `backend` | logic or data the framework's own server routes don't carry well: a public API, long jobs, a second client such as a mobile app | own ADR |
| Data store | `database` | something is stored | own ADR |
| Data access | `data-access` | something is stored | — |
| Auth | `auth` | people sign in | own ADR |
| Content | `cms` | people who aren't developers edit content; otherwise content is in the repository | own ADR |
| Hosting | `hosting` | always | own ADR |
| CI and updates | `ci`, `dependency-updates` | always | — |
| Styling and UI | `styling`, `ui-components` | always for styling; a component library when the UI needs one | — |
| Testing | `unit-testing`, `e2e-testing` | always (end-to-end tests for the acceptance criteria in a browser) | — |
| Code quality | `lint-format`, `hook-manager` | always | — |
| API contract | `api-contract` | the backend serves other clients | — |
| Services | `email`, `payments`, `search`, `jobs`, `observability`, `file-storage` | a story needs one | — |
| AI feature | `llm-provider`, `agent-framework`, `vector-store`, `ai-evals`, `llm-tracing` | a story uses a model (`reference/ai-stack.md` for that feature) | — |

A layer the project doesn't need is left out with the reason; leaving out one with its own ADR is an ADR too ("No database", "No custom backend"). The tech lead can mark any other layer hard to reverse (`"hard": true`), and it then gets an ADR. A layer with no shipped decision pack is researched the same way when a project needs it, with the layer's name as the pack id.

## Rules that hold whatever is chosen

- **Policies** (spec 4.1): latest stable versions, resolved live and pinned; gitleaks on every commit and in CI; Conventional Commits checked on commit; CI runs `check`, the build, the end-to-end tests and gitleaks, with third-party actions pinned to a commit SHA; dependencies updated automatically; the task contract.
- **A few dynamic features don't change the framework.** A mostly static site with a contact form or a newsletter sign-up handles them with the framework's server endpoints, serverless functions or a form service. A large, content-heavy public site with a logged-in app can be two apps; the split is an ADR.
- **Public client-rendered routes** use real `<a href>` links with History API routing (no `#` routes), correct soft-404 handling and fingerprinted asset filenames.
- **Docker** only when a chosen tool needs it (e.g. a database that runs locally in containers) or the chosen host runs containers; the hosting ADR says which.

## Conventions

Selected and scaled per project (spec 4.2):

- **Clean Architecture** — dependency rule domain ← application ← infrastructure / UI; no framework imports in the domain layer. For a backend with real domain logic.
- **Atomic Design** — atoms / molecules / organisms / templates / pages, fed by the design tokens.
- **Humble Object** — UI, database, HTTP and external services stay thin; logic lives in testable objects.

A small static site usually needs Atomic Design and Humble Object only.

## Documents

`architecture-overview` with the routes table, `c4`, `erd` when something is stored, `threat-model`; `visual-identity` and `screen-flow` from the `design` step.
