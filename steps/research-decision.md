# Procedure: research one decision pack

Used by the `architecture` step when a decision pack it needs is missing or stale, and by `scripts/research-pack.mjs --decision` to produce the packs shipped with the plugin (spec 4.8). You are given: the pack **id**, the **decision**, the **candidates** to start from, the **template** (`<plugin root>/templates/decision-pack.md`) and the **output file**.

A decision pack describes the alternatives for one decision so that each project can weigh them for itself (spec 4.3). It is not a recommendation: write it so a reader can't tell which candidate you would pick.

## 1. Scope

- Say what the decision covers and what it doesn't (e.g. `hosting` covers where the containers run, not the CI service).
- Every candidate must be an **alternative** to the others for this decision. A tool used alongside the others rather than instead of them (Storybook next to a test runner, MSW next to any test tool) is not a candidate: list it under **Left out** with that reason.

## 2. Criteria

Choose **3–8 criteria** that differ between the candidates and that requirements typically hinge on — e.g. for a web framework: rendering per route, hosting portability, the UI library, maturity, licence and cost.

- **Kind:** `capability` (rated `full`, `partial` or `none`), `degree` (`high`, `medium` or `low`) or `fact` (a short value, e.g. a licence or a pricing model).
- **Never team fit**, or anything about the reader's team: it is added per project from the team's preferences (spec 4.3). Never an overall score.
- "Why it matters" names the kind of requirement the criterion decides (SEO, offline use, data residency, budget).

## 3. Candidates

- Start from the given list. Check each one is alive: its latest stable release (on its registry or releases page) and whether it is archived or deprecated. One with no stable release in the last 12 months, or archived, goes to **Left out** with the reason and a source — unless it is deliberately finished and stable, which you then say.
- Add **at most 3** candidates that your sources show are widely used for this decision and are missing from the list; name them in the Summary.
- A candidate's id is its name as a lowercase slug (`tanstack-start`, `aspnet-core`, `swiftui-compose`).

## 4. Sources

Research live; never write from memory. Use WebSearch to find pages and WebFetch to read them. **Cite only pages you actually fetched.**

Priority, highest first:
1. **official** — the candidate's own documentation, release notes, licence and pricing pages.
2. **maintainer** — its maintainers' starters, examples and integration guides.
3. **reference-project** — well-maintained projects built with it (say why it counts).
4. **community** — only to fill a gap the others leave; never the only source for a claim.

- Each source names, in its **Candidate** column, the candidate it belongs to — or `—` for an independent source (a standards body, a cross-vendor survey, a registry).
- **Every candidate needs at least one official source of its own.**
- **A claim about a candidate never rests only on another candidate's material:** a vendor's comparison page can support a claim about that vendor, not about its competitor.
- Prices and plan limits come from the pricing page on the day of research (`researchedAt`).

## 5. Write the pack

Follow the template: keep its sections in order; remove its instruction comments and placeholder rows.

- **Facts** per candidate: what it is; its **toolchain** as in `reference/toolchains.md` (`node`, `python`, `dart`, `rust`, `go`, `dotnet`, `jvm`, `godot`, `editor`, `other`), or `—` for a hosted service with nothing to build; the **stack packs** a project using it needs (the ids in `stack-packs/shipped.json` where they exist, otherwise its name as a slug); licence; cost; and its **signals** — the specs its maturity signals are measured from, comma-separated: its package (`npm:`, `pypi:`, `crates:`, `pub:`, `go:`, `nuget:`, `maven:`), its repository (`github:<owner>/<repo>`), and for a hosted service its status page (`status:<host>`, when the page serves `/api/v2/incidents.json`), or `—` when there is none. Name the package a project installs (`npm:next`, not a sub-package), and the repository its code is developed in.
- **Ratings:** every candidate on every criterion, in the criteria's order, with the evidence in a few words and its sources.
- **Fits when / Deal-breakers:** concrete project traits, each with a source. "None found." when the research found no deal-breaker.
- **Guard rules:** facts that change a choice or break something — limits, traps, settings that disable other features — each naming the candidates it concerns (or `all`) and its sources. IDs `G01`, `G02`, …
- **Neutral wording:** no "best", "recommended", "default", "go-to", "winner", "first choice", no scores out of 10. Compare criterion by criterion, never overall. "Widely used" only with a cited number.
- About **200–350 words per candidate**.

## 6. Check

Run `node "<plugin root>/scripts/packs.mjs" validate <output file>` and fix every issue until it passes.

Then run `node "<plugin root>/scripts/signals.mjs" --decision <output file>` (free): every spec should be measured. Fix a spec that reports an error — a misspelt package, a moved repository, a status page that serves no history (use `—` for it then). Don't copy what it prints into the pack: signals are measured again for each project.
