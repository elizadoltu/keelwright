---
id: <slug, e.g. astro>
name: <Display name, e.g. Astro>
packages: [<primary package first — its npm, PyPI, pub.dev or crates.io name, as keyed in stack.versions>, <related packages, globs allowed, e.g. "@astrojs/*">]
major: <researched major version of the primary package>
researchedAt: YYYY-MM-DD
status: draft            # draft | reviewed
---

# Stack pack: <Name> <major>

<!--
Rules for this document:
- One technology per pack. A project's stack is the set of packs it uses.
- Every rule cites at least one source; a rule may not rest on community sources alone.
- Source priority: official docs and style guides → maintainers' recommended setups →
  well-maintained reference projects → community sources, only to fill gaps.
- Describe the researched major version only; note what changed from the previous major.
- Facts, not opinions: if sources disagree, say so and pick the official position.
- Target length: 1,200–3,000 words including tables. The Rules table is what the generator uses.
-->

## Summary

<!-- 2–3 sentences: what this technology is for in a project, and the researched version. -->

## Project structure

<!-- Recommended folders and files, with the source for each. -->

## Naming

## Testing

<!-- What to test with what; how this technology is tested (unit, component, E2E); test file locations. -->

## Linting and formatting

<!-- Official or maintainer-recommended linters, plugins and configs; formatter setup. -->

## Security

<!-- Defaults to keep, settings to change, common mistakes (secrets, injection, headers, auth). -->

## Performance pitfalls

## CI/CD and release

<!-- Build, cache, preview and deploy patterns; checks worth running in CI. -->

## Conventions

<!-- How Clean Architecture, Atomic Design and Humble Object map onto this technology — or "not applicable" with the reason. -->

## Version notes

<!-- Breaking changes in this major, deprecated APIs to avoid, known compatibility limits with other packages. -->

## Scaffold

<!--
How this technology is set up in a new project (spec 5.5). The scaffold step follows this section,
and KeelWright's scripts read its tables — preflight the Machine table, scaffoldcheck the Files and
Tasks tables, the Claude hook configuration the On edit table — so KeelWright itself holds no
knowledge of a particular tool. Keep all six parts; write "None." under a part that doesn't apply
(a table with no rows is fine). Every command must appear in your sources.
-->

### Generator

<!-- The official generator, run non-interactively and pinned to the resolved version, with every
flag it needs: no prompts, no dependency install, no git init, the smallest template, and anything
that stops it writing files KeelWright owns (AGENTS.md, CLAUDE.md, .claude/). Or "None." and how to
start instead: an official template pinned to a commit, or the minimal files to write by hand. A
technology added to an existing app (a linter, a test runner, a hook manager) usually has none: say
how it is installed. Cite sources. -->

### Files

<!-- The files this technology needs once set up, created by the generator or written by the scaffold.
Kind: config, hook:pre-commit, hook:commit-msg, test:unit, test:e2e, ci, migration, other.
"Must contain": text the file must contain (spaces ignored), or —. Several paths in backticks in one
cell mean any of them; * matches within a folder, ** across folders. -->

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `<path>` or `<other path>` | config | — | S1 |

### Tasks

<!-- The tasks of the contract this technology fills (dev, build, preview, lint, format,
format:check, typecheck, test, test:e2e, tokens, eval, check) and the command each runs. -->

| Task | Command | Sources |
|---|---|---|
| <task> | `<command>` | S1 |

### Machine

<!-- Command-line tools the machine needs beyond the toolchain's runtime: required (the scaffold
can't run without it) or recommended (only a warning). Check is a command that prints its version. -->

| CLI | Check | Level | Why |
|---|---|---|---|
| <cli> | `<cli> --version` | required | <what needs it; where to install it> |

### On edit

<!-- For a formatter or a linter: the command that fixes one file after Claude edits it, the files
it applies to (a regular expression; escape a bar as \|; or — for every file), and whether its
remaining problems are reported back to Claude (yes for a linter, no for a formatter). -->

| Files | Command | Reports |
|---|---|---|
| `<regular expression>` | `<command> {file}` | yes |

### CI

<!-- What CI needs for this technology beyond running the check task: e.g. installing browsers, a
service container, a cache, a build artifact. -->

## Rules

<!-- Concrete, checkable rules for agents and humans. "Enforce with" starts with: lint, format, types, hook, ci, test, config or review. -->

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| <ID>-01 | <rule> | lint: <tool and rule name> | S1 |

## Sources

<!-- kind: official | maintainer | reference-project | community -->

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | <page title> | https://<url> |
