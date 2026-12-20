# Mobile stack: what to decide

<!--
Runtime copy of spec 4.3–4.5 for mobile apps, read by the `architecture` step (the stack is the
tech lead's choice). Keep it in sync with keelwright-spec.md. There are no defaults and no ordered
candidates: the candidates, when each fits and the traps that change a choice are in the decision
packs (spec 4.8).
-->

## The main decision: the app framework

Decision pack: `mobile-framework`. Answer from the PRD and the interview before shortlisting:

1. **Platforms:** iOS, Android or both — and does the same product need a web version?
2. **Platform features:** does the app's core depend on features cross-platform frameworks reach late or poorly (home-screen widgets, watch apps, CarPlay / Android Auto, heavy AR, background audio or location)?
3. **The team:** which languages it works in (TypeScript / React, Dart, Swift / Kotlin) — the team's preferences.
4. **Offline:** must it work offline, and what happens to changes made offline?
5. **Releases:** how often it ships, and whether updates outside the store review cycle matter.

## Layers

| Layer | Decision | Needed when | ADR |
|---|---|---|---|
| App framework | `mobile-framework` | always | ADR-0002 |
| Backend / API | `backend` | data is stored or synced, or logic must run on a server; none when the app only reads a public API | own ADR |
| Data store | `database` | data is stored on a server | own ADR |
| Data access | `data-access` | data is stored on a server | — |
| Auth | `auth` | people sign in | own ADR |
| Hosting | `hosting` | there is a backend | own ADR |
| CI and updates | `ci`, `dependency-updates` | always | — |
| Testing | `unit-testing`, `e2e-testing` | always (end-to-end flows for each P1 journey) | — |
| Code quality | `lint-format`, `hook-manager` | always | — |
| Services | `payments`, `observability`, `file-storage`, `email` | a story needs one | — |
| Local storage | `local-storage` (no shipped pack) | data is kept on the device | — |
| Build and release | `mobile-release` (no shipped pack) | it ships to the app stores | — |
| Push notifications | `push-notifications` (no shipped pack) | a story notifies people | — |

A layer the project doesn't need is left out with the reason; leaving out one with its own ADR is an ADR too. A layer with no shipped decision pack is researched the same way when a project needs it, with the id shown.

## Rules that hold whatever is chosen

- **The offline / sync strategy is always an ADR**: online-only, cached reads, or offline-first with sync and a conflict rule (e.g. last write wins per field, server wins).
- **Secrets on the device** — tokens and keys — go in the platform's secure storage (Keychain, Keystore, or the framework's wrapper for them), never in plain key-value storage.
- **Store payments:** digital goods sold inside an app follow the stores' in-app purchase rules; say which apply in the payments decision.
- The policies of spec 4.1 (versions, secrets, commits, CI, dependency updates, the task contract).

## Conventions

- **Humble Object**: screens and native modules stay thin; logic lives in plain modules tested without a device.
- **Atomic Design** for components, fed by the design tokens.
- **Clean Architecture** only when the app has domain logic of its own, beyond showing server data.

## Documents

Always: `screen-flow` (screens `S-`, navigation, states, permissions, deep links) and `visual-identity`. `release-checklist` when it ships to the app stores. `architecture-overview`, `c4` and `erd` when there is a backend.
