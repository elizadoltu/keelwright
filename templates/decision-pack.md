---
id: <slug of the decision, e.g. web-framework>
decision: <What is decided, e.g. Web framework>
candidates: [<candidate id>, <candidate id>]
researchedAt: YYYY-MM-DD
status: draft            # draft | reviewed
---

# Decision pack: <Decision>

<!--
Rules for this document:
- One decision per pack: every candidate is an alternative to the others for that decision.
- Describe, never rank: no "best", no "recommended", no overall score, no default. Each project
  weighs the criteria and decides for itself (spec 4.3). Team fit is added per project, not here.
- Every candidate is rated on every criterion, with a source. Each candidate has at least one
  official source of its own (its documentation, licence or pricing page).
- Source priority: official → maintainer → reference-project → community (only to fill gaps,
  never alone). A claim about a candidate never rests only on another candidate's material.
- Length: about 200–350 words per candidate; the validator allows 1,000 words + 400 per candidate.
-->

## Summary

<!-- 2–4 sentences: what this decision covers and what it doesn't, and the candidates the research added or left out. -->

## Criteria

<!-- 3–8 criteria that differ between the candidates. Kind: capability (rated full / partial / none), degree (high / medium / low) or fact (a short value, e.g. a licence or a pricing model). -->

| ID | Criterion | Kind | Why it matters |
|---|---|---|---|
| CR1 | <criterion> | capability | <the kind of requirement it decides, e.g. SEO, offline use> |

## Candidates

<!-- One block per candidate, in the order of the front matter's `candidates`. -->

### <candidate id> — <Name>

| Fact | Value | Sources |
|---|---|---|
| What it is | <one sentence> | S1 |
| Toolchain | <node, python, dart, rust, go, dotnet, jvm, godot, editor or other; — for a hosted service with nothing to build> | |
| Stack packs | <the stack pack ids a project using it needs, or —> | |
| Licence | <licence> | S1 |
| Cost | <pricing model and the plan limits that matter> | S1 |
| Signals | <specs the maturity signals are measured from, e.g. npm:astro, github:withastro/astro; status:<host> for a hosted service's status page; — when there is none> | |

| Criterion | Rating | Evidence | Sources |
|---|---|---|---|
| CR1 | full | <what the source shows, in a few words> | S1 |

**Fits when:** <the project traits this candidate suits> [S1]

**Deal-breakers:** <what rules it out, or "None found."> [S1]

## Guard rules

<!-- Facts that change a choice: limits, traps, settings that disable other features. -->

| ID | Guard rule | Candidates | Sources |
|---|---|---|---|
| G01 | <fact> | <candidate ids, or all> | S1 |

## Left out

<!-- Candidates the research dropped: archived, no stable release in 12 months, or not an alternative for this decision (an add-on used alongside the others). -->

| Candidate | Reason | Sources |
|---|---|---|
| <Name> | <reason> | S1 |

## Sources

<!-- Kind: official | maintainer | reference-project | community. Candidate: the candidate the source belongs to (its own docs, repository, pricing page), or — for an independent source. -->

| ID | Kind | Candidate | Title | URL |
|---|---|---|---|---|
| S1 | official | <candidate id, or —> | <page title> | https://<url> |
