---
status: proposed         # proposed | accepted | rejected | deprecated | superseded by ADR-NNNN
date: YYYY-MM-DD
decision-makers: <names>
---

# NNNN. <Problem and chosen solution, e.g. "Use Astro for the public site">

<!--
Rules for this document:
- One decision per ADR. Target length: one page.
- Write one for decisions that are hard to reverse or span components: the main stack
  decision (ADR-0002), the data store, hosting, auth, the backend, the CMS, leaving one of
  those out, a held-back version. Other stack layers are rows in the overview's Stack table.
- A stack decision names every candidate compared and shows the comparison (the Comparison
  section); for any other decision, delete that section.
- File: docs/decisions/NNNN-title-with-dashes.md. Numbers are sequential and never reused.
- Once accepted, never edit. To change a decision, write a new ADR that supersedes this one.
-->

> **In the context of** <situation>, **facing** <concern>, **we decided for** <option>
> **and against** <alternatives> **to achieve** <benefit>, **accepting that** <drawback>.

## Context and problem statement

<!-- The forces at play: requirements (link PRD IDs), constraints, what triggered the decision. -->

## Decision drivers

- <driver, e.g. "content must be in the initial HTML (FR-004)">

## Considered options

1. <option A>
2. <option B>
3. <option C>

## Comparison

<!-- Stack decisions (spec 4.3): the criteria from the decision pack, each with its weight
(high / medium / low) and the requirement IDs or team preferences that make it matter; each
candidate's rating with its evidence (the pack's source or a maturity signal). Whether KeelWright
scaffolds a candidate is stated, never weighed. Then the constraints that ruled candidates out,
and the team preferences used. -->

| Criterion | Weight | Why it matters | <option A> | <option B> |
|---|---|---|---|---|
| <criterion> | <high> | <FR-004> | <full: evidence [pack S1]> | <partial: evidence> |

Ruled out: <candidate — the constraint, e.g. TR-01>. Team preferences used: <entries, as `team show` lists them, or none>.

## Decision outcome

Chosen option: **<option>**, because <reason tied to the drivers>.

### Consequences

- Good: <benefit>
- Bad: <cost or limitation>

### Confirmation

<!-- How compliance is checked: lint rule, hook, test, code review, audit check. -->

## Pros and cons of the options

<!-- Optional. Keep to a few bullets per option. -->

### <option A>
- Good: <…>
- Bad: <…>

## More information

<!-- Links, related ADRs, and when to re-evaluate (e.g. "revisit if traffic exceeds X"). -->
