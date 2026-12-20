# Procedure: research one stack pack

Used by the `research` step for each pack it has to research, and by `scripts/research-pack.mjs` to produce the packs shipped with the plugin. You are given: the pack **id**, the technology's **name**, its **packages** (primary first), the **resolved version** of the primary package, the **template** (`<plugin root>/templates/stack-pack.md`) and the **output file**.

**Known facts to verify:** when `<plugin root>/stack-packs/shipped.json` has an entry for this id under `notes`, it lists facts KeelWright found earlier (flags, files, traps). They may be outdated: verify each one against the current documentation, use the true ones with their sources, and leave out — or correct — the rest. Never copy one unverified.

## 1. Sources

Research live; never write from memory. Use WebSearch to find pages and WebFetch to read them. **Cite only pages you actually fetched.**

Priority, highest first:
1. **official** — the technology's own documentation, style guide, API reference, migration guide, release notes.
2. **maintainer** — setups recommended by the maintainers: official starters / templates, the maintainers' own example repositories, official integration guides of the tools it pairs with.
3. **reference-project** — well-maintained, widely used projects built with it (say why it counts as reference).
4. **community** — only to fill a gap the others leave; never the only source for a rule.

## 2. The right version

- The docs must match the **resolved major version**. Check the docs' version selector or URL, and read the **migration / upgrade guide into this major** and its release notes.
- If the docs you find describe an older major, say so and look for the current pages; don't mix majors.
- Record breaking changes, deprecated APIs to avoid, and known compatibility limits in **Version notes**.

## 3. Write the pack

Follow `templates/stack-pack.md` (keep its sections in order; remove its instruction comments and placeholder rows):

- Front matter: `id`, `name`, `packages` (primary first; globs allowed), `major` = the resolved major, `researchedAt` = today, `status: draft`.
- One section per research topic. State facts with the source ID in brackets, e.g. "Routes live in `src/pages/` [S1]." Where sources disagree, say so and follow the official one.
- **Conventions:** how Clean Architecture (dependency rule, layers), Atomic Design (component levels) and Humble Object (thin boundaries, testable logic) map onto this technology — concretely (folders, file kinds), or "not applicable" with the reason.
- 1,200–3,000 words including the tables (the validator enforces the upper limit).

## 4. Scaffold

The Scaffold section is what the `scaffold` step follows to set the technology up in a new project, and KeelWright's scripts read its tables — so it must be exact. KeelWright holds no knowledge of any tool: if it isn't in this section, it won't be set up or checked.

- **Generator:** the official generator with every non-interactive flag (no prompts, no install, no git init, the smallest template, and any flag that stops it writing `AGENTS.md`, `CLAUDE.md` or `.claude/`), from its `--help` or reference page; or "None." and how to start instead (an official template pinned to a commit, the minimal files). A tool added to an app says how it is installed.
- **Files:** each file the technology needs, with its kind (`config`; `hook:pre-commit` and `hook:commit-msg` for a hook manager; `test:unit` and `test:e2e` for where tests live; `ci` for a CI service's file; `migration` for where migrations live; `other`) and, where a setting is essential, the text the file must contain (e.g. a script, a hook command). A hook manager must have a `hook:pre-commit` file that runs gitleaks and a `hook:commit-msg` file that checks Conventional Commits. A row that wires this technology into another tool (a plugin in a linter's or formatter's config) is fine — say which tool in the Rules or prose — but a project that chose a different tool will record it as not applied.
- **Tasks:** the tasks of the contract it fills and their exact commands.
- **Machine:** command-line tools a machine needs beyond the runtime, with a command that prints the version, `required` or `recommended`, and where to get them.
- **On edit:** for a formatter or linter, the command that fixes one file (`{file}`), the files it applies to, and whether it reports (a linter: yes).
- **CI:** what CI needs for it beyond the `check` task.

Every command and flag must appear in a source you fetched.

## 5. Rules

The Rules table is what the generator turns into `.claude/rules`, skills, lint config and hooks. Write **8–20** rules:

- **Concrete and checkable** — "Use `import.meta.env` only in server code; client code reads `PUBLIC_*` variables" rather than "handle env vars carefully".
- **Enforced where possible.** "Enforce with" starts with one of `lint`, `format`, `types`, `hook`, `ci`, `test`, `config`, `review`, followed by the exact tool and rule or setting — e.g. `lint: eslint-plugin-astro astro/no-set-html-directive`, `config: tsconfig "strict": true`, `ci: astro check`. **Use only rule names, settings and commands that appear in your sources**; if nothing enforces it mechanically, use `review`.
- IDs: the pack id in capitals without dashes, then a two-digit number — e.g. `ASTRO-01`, `TANSTACKSTART-03`.
- Every rule cites at least one source; not community-only.

## 6. Check

Run `node "<plugin root>/scripts/packs.mjs" validate <output file>` and fix every issue until it passes.
