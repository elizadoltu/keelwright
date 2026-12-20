---
status: draft            # draft | approved
date: YYYY-MM-DD
owner: <name>
---

# Architecture overview: <Product name>

<!--
Rules for this document:
- A short entry point (max 2 pages) that ties the architecture together and links to the detail.
  It does not repeat it: diagrams live in the Structurizr workspace, data in the ERD, decisions in ADRs.
- Structure is a lightweight version of arc42.
- Update it when an ADR changes something listed here.
-->

## Quality goals

<!-- The top 3–5 qualities the architecture optimises for, in priority order. Link NFRs. -->

| Priority | Quality | Scenario | NFR |
|---|---|---|---|
| 1 | <e.g. performance> | <e.g. landing page LCP < 2.5 s on 4G> | NFR-001 |
| 2 | <e.g. security> | <…> | NFR-002 |

## Constraints

<!-- The hard constraints the stack was chosen under (spec 4.3): the client's requirements on
technology (TR- IDs from the client brief), the team's required and avoided choices, NFRs that
rule candidates out, budgets. -->

- <e.g. TR-01: runs in the client's Azure tenant; team standard: sign-in with Microsoft Entra ID; NFR-004: data stays in the EU>

## Stack

<!--
One row per layer chosen (spec 4.3). Layer: the decision id, as in the state (`web-framework`,
`hosting`, `styling`, …). The main decision and each hard-to-reverse layer (data store, hosting,
auth, backend, CMS) point to their ADR; every other layer has no ADR and says here what was
compared and why, citing requirement IDs or the team's preferences. Layers left out aren't listed.
Checked by `doccheck stack:.`.
-->

| Layer | Choice | Version | Compared | Why | ADR |
|---|---|---|---|---|---|
| `web-framework` | <choice> | <x.y.z> | <alternatives> | see ADR | ADR-0002 |
| `hosting` | <choice> | — | <alternatives> | see ADR | ADR-0003 |
| `styling` | <choice> | <x.y.z> | <alternatives> | <reason, with the requirement IDs or the team preference> | — |

Versions resolved on: YYYY-MM-DD

## System context and containers

- C4 workspace: `docs/architecture/c4/workspace.dsl`
- Context (level 1): <one sentence: the system, its users and external systems>
- Containers (level 2): <one line per container: purpose and technology>

## Routes

<!-- Web projects: the page map. Delete for other project types. Rendering: static (prerendered) | server (on request) | client (SPA). -->

| Route | Page | Rendering | Story |
|---|---|---|---|
| `/` | <page> | static | US-1 |

## Code structure

<!-- How Clean Architecture (or the chosen convention) maps to folders. -->

```
src/
  domain/          # entities, business rules — no framework imports
  application/     # use cases
  infrastructure/  # DB, HTTP, external services (humble objects)
  ui/              # components: atoms / molecules / organisms / templates / pages
```

## Key flows

<!-- One sequence diagram per critical flow. -->

```mermaid
sequenceDiagram
  actor User
  participant UI
  participant API
  participant DB
  User->>UI: <action>
  UI->>API: <request>
  API->>DB: <query>
  DB-->>API: <result>
  API-->>UI: <response>
```

## Data

- ERD: `docs/architecture/erd.md`
- Ownership: <which container owns which data>

## Cross-cutting concerns

| Concern | Approach |
|---|---|
| Authentication / authorisation | <…> |
| Error handling | <…> |
| Logging / observability | <…> |
| Configuration and secrets | <env vars; secret scanning with gitleaks> |
| Testing | <unit and end-to-end tools, from the Stack table, and what each tests> |

## Deployment

- Environments: <local / preview per PR / production>
- Pipeline: see `CONTRIBUTING.md`

## Decisions

<!-- Index of ADRs, newest last. -->

| ADR | Title | Status |
|---|---|---|
| 0001 | Record architecture decisions | accepted |
| 0002 | <…> | <…> |

## Risks and technical debt

- <risk or debt> — see backlog `TD-…`
