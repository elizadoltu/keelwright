# Step: `research`

Gather current, sourced conventions for every technology in the chosen stack — one **stack pack** per technology — so the generator builds rules, skills and hooks from researched practice instead of fixed templates.

**In /adopt:** the same step for the stack **in use**, with the differences in the **In /adopt** section at the end. The gate is Gate 2 (shared with `document`), not Gate 3.

**Reads:** the state (`STATE status --json`: `stack.layers`, `stack.versions`, `projectType`), `docs/prd.md` (technical constraints), the ADRs, `docs/architecture/overview.md` if it exists (conventions), the decision packs in `.keelwright/decision-packs/` (each chosen candidate's "Stack packs" fact), `<plugin root>/stack-packs/shipped.json` (pack ids and packages), `<plugin root>/steps/research-pack.md`, `<plugin root>/templates/stack-pack.md`. On a re-run: the existing `.keelwright/stack-packs/`.
**Produces:** `.keelwright/stack-packs/<id>.md`, one per technology; `stack.packs` in the state.
**Gate:** Gate 3 — the user reviews the packs before anything is generated from them.

`PACKS` below means `node "<plugin root>/scripts/packs.mjs"` (run in the project root).

## 1. Choose the packs

One pack per technology the generated rules must cover: the framework or engine, a backend framework, the data layer, styling, unit and E2E testing, language tooling (types, lint, format), hosting, deploy or distribution, git hooks — and for AI projects the model provider's SDK and the eval framework. A service used through a single SDK call (an email API, an anti-spam check) doesn't need a pack — its usage belongs in the architecture overview.

The pack ids are the chosen candidates' stack packs: `PACKS candidates <decision id> --json` lists them (`stackPacks`) for each layer in `stack.primary` and `stack.layers`. A pack that ships with the plugin has its packages in `<plugin root>/stack-packs/shipped.json`. For anything else, the id is the technology's name as a lowercase slug, and its packages are the packages the project installs for it from its registry (npm, PyPI, pub.dev, crates.io), primary package first — the key it has in `stack.versions`, so the pack's major version can be compared.

Only the layers chosen: no pack for a layer left out (`"choice": "none"`).

## 2. Reuse or research

Run `PACKS plan <id>... ` — add `--refresh` when the user ran `/kickoff research --refresh`. For each pack it says `reuse` or `research`, and why (no pack yet, older than 90 days, researched for another major version, invalid, refresh requested).

- **Reuse:** `PACKS install <ids to reuse>` copies them into `.keelwright/stack-packs/`.
- **Research:** for each, follow `steps/research-pack.md` with the pack's id, name, packages, the resolved version from `stack.versions`, and the output file `.keelwright/stack-packs/<id>.md`. If you can delegate to subagents, research the packs in parallel, one subagent per pack, each given that procedure and its inputs.

Tell the user in one line per pack what happens and why, before researching — research takes a few minutes per pack.

## 3. Check the decision packs

The stack packs keep the decision packs honest (spec 4.8). For each stack pack **researched** in this run (not reused), compare what the research found with what the decision pack in `.keelwright/decision-packs/` claims about that candidate — its facts, its ratings and the guard rules naming it — e.g. rendering modes, per-route server rendering, static export limits, hosting adapters, licences. List every contradiction or outdated claim for the gate summary, with both sources. With the tech lead's approval at gate 3, correct the project's copy of the decision pack and save it to the cache (`PACKS save .keelwright/decision-packs/<id>.md`), so the next project gets the correction; if the correction changes a decision, say so at the gate. Don't edit the plugin's files.

## 4. Check the packs

1. `PACKS validate .keelwright/stack-packs/*.md` — fix every issue and run again until it passes (count each failed run with `STATE metric research validate-failures +1`).
2. Read each pack's rules against the project: a rule that contradicts an accepted ADR (e.g. a pack recommends SSR where the project chose static output) is not deleted — mark it in the gate summary as "not applicable to this project, see ADR-NNNN".
3. Record the packs: `STATE set stack '{"packs": {"<id>": "<researchedAt>", …}}'`, and count them: `STATE metric research packs-researched <n>` and `STATE metric research packs-reused <n>`.

## 5. Finish

`STATE complete research .keelwright/stack-packs/<id>.md …` (list the files).

## Gate summary

Show, besides the generic gate content:
- one line per pack: reused (with its research date) or researched, and the number of rules;
- the rules that will be **enforced** mechanically (lint, types, hook, ci, config) — these become hooks and CI checks in the `generate` step;
- rules not applicable to this project because of an ADR;
- contradictions between the stack packs and the decision packs (step 3), if any, and whether any changes a decision.

The user can edit any pack: drop a rule, change one, add their own. The edited packs are what `generate` uses.

## On approval

- Set `status: reviewed` in each pack in `.keelwright/stack-packs/`.
- For each pack **researched in this run**, save it to the user's cache so other projects can reuse it: `PACKS save .keelwright/stack-packs/<id>.md`. Don't save reused packs the user edited for this project only — ask first whether the edits should apply to other projects too.

## In /adopt

The project's stack is already chosen and installed. Research its conventions **at the major versions it uses** — never the newest — and never suggest upgrading.

- **Reads instead:** `.keelwright/analysis.md` (approved at gate 1: Stack, Conventions, Enforced by tooling) and `analyse.mjs --json` (`frameworks`, `packs`, `dependencies[].locked`) instead of the PRD and the decision packs. There is no `stack.layers`.
- **Choose the packs** from what the project really uses: the frameworks, the data layer, styling, test runners, language tooling, git hooks (`git-hooks` for Husky, `pre-commit` for pre-commit; when the project has neither, the hook manager the `gaps` step will propose for its toolchain). Use the ids in `packs` (existing packs matched by package) and the ids in `<plugin root>/stack-packs/shipped.json` where they match; otherwise the slug rule above. Leave out technologies the analysis struck out or the project is removing.
- **Workspace repo:** one set of packs for the whole repository — a technology used by two workspaces gets one pack. When the workspaces lock different **majors** of it, research the major of the workspace that uses it most and record the other as a gap; the generated rules say which workspace they apply to.
- **Versions:** before `PACKS plan`, make sure each pack's primary package has its **locked** version in the state: `STATE set stack '{"versions": {"<package>": "<locked>", …}}'` (merged into the versions `analyse` recorded). `PACKS plan` then reuses a pack only for the same major and researches it otherwise; a pack for an older major is cached next to the current one, not instead of it.
- **Researching an older major:** give `steps/research-pack.md` the locked version. Use the documentation for that major (versioned docs, the archived site, the release branch). Rules that need a newer major are left out; one line in **Version notes** says what the newer major changes, for the gap report — not as a rule.
- **Conflicts with the project:** a pack rule that contradicts a convention the analysis recorded is not deleted. Mark it in the gate summary as "the project does it differently, see C-NN"; the user decides at the gate which wins. The project's convention wins by default — the generator writes rules from the code.
- **Rules the project's tooling already enforces** (the analysis's "Enforced by tooling") stay in the pack; `generate` won't repeat them in prose.
- **Decision pack check (section 3):** skip it — nothing was chosen; the project's stack predates KeelWright.
- **Gate summary:** as above, plus per pack the major researched and whether the project is behind the current major (that's a gap, recorded in the analysis, not something this step changes).
- **On approval:** as above. Packs researched for an older major are saved to the cache too, under their major.
