# Library / CLI / API stack: what to decide

<!--
Runtime copy of spec 4.3–4.6 for libraries, command-line tools and standalone APIs, read by the
`architecture` step (the stack is the tech lead's choice). Keep it in sync with keelwright-spec.md.
There are no defaults and no ordered candidates: the candidates, when each fits and the traps that
change a choice are in the decision packs (spec 4.8).
-->

The users of a library are developers, and **their ecosystem decides the language**. A CLI's users decide how it is installed. An HTTP API's consumers decide its contract, not its implementation language.

## The main decision: the language and distribution

Decision pack: `library-language` for a library or a CLI; `backend` for a standalone HTTP API. Answer from the PRD before shortlisting:

1. **Who uses it and from what:** a language, a terminal, HTTP.
2. **How it is installed:** a package registry, a single binary with no runtime on the user's machine, a container.
3. **What it must support:** the runtimes and versions (Node.js versions, browsers, Python versions, operating systems).
4. **Stability:** how often it will change, and who depends on it not breaking.

## Layers

| Layer | Decision | Needed when | ADR |
|---|---|---|---|
| Language and distribution | `library-language` | a library or a CLI | ADR-0002 |
| API framework | `backend` | a standalone HTTP API (then the main decision) | ADR-0002 |
| API contract | `api-contract` | an HTTP API | — |
| Data store | `database` | the API stores data | own ADR |
| Auth | `auth` | the API's callers sign in | own ADR |
| Hosting | `hosting` | an HTTP API | own ADR |
| Runtime and packages | `runtime`, `package-manager`, `monorepo` | a JavaScript project (a monorepo tool for several packages) | — |
| CI and updates | `ci`, `dependency-updates` | always | — |
| Testing | `unit-testing` | always | — |
| Code quality | `lint-format`, `hook-manager` | always | — |
| Build and package checks | `library-build` (no shipped pack) | a library published to a registry | — |
| CLI parsing | `cli-framework` (no shipped pack) | a CLI with subcommands the language's own parser doesn't cover well | — |
| Release tool | `release-tool` (no shipped pack) | always: Conventional Commits drive the changelog and the version bump | — |

A layer the project doesn't need is left out with the reason. A layer with no shipped decision pack is researched the same way when a project needs it, with the id shown.

## Rules that hold whatever is chosen

- **Semantic Versioning**; Conventional Commits (already enforced) drive the changelog and the version bump.
- **A library declares what its users install as ranges** with the resolved version as the lower bound — exact pins would conflict with the users' own dependencies — and its development tools exactly; the lockfile is committed (spec 4.6).
- **Few dependencies**: each runtime dependency is a cost for every user.
- **Publishing** uses the registry's trusted publishing from CI where it exists, otherwise a token kept as a CI secret.
- **An HTTP API's contract is checked in** (`docs/api/`) and checked against the code.
- The policies of spec 4.1 (versions, secrets, commits, CI, dependency updates, the task contract).

## Conventions

- **Clean Architecture** for APIs and larger libraries: the public API is a thin layer over the domain; adapters at the edges.
- **Humble Object** for CLIs: argument parsing and output formatting stay thin; the commands are plain functions tested directly.
- The public API surface is the contract: every exported item has an `API-` ID in `docs/api-surface.md`; anything not listed is internal.

## Documents

Always: `api-surface` (items with `API-` IDs and stability, CLI conventions or HTTP API, errors, versioning, deprecation, release process). `architecture-overview` and `c4` only for an HTTP API or a library with several components. `erd` only for an API that stores data.
