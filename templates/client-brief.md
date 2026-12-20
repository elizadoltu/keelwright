---
status: draft            # draft | approved
date: YYYY-MM-DD
owner: <account manager's name>
client: <client organisation>
---

# Client brief: <Project name>

<!--
Rules for this document (spec 5.7, the account manager's):
- What was agreed with the client, in the client's words: the handover from sales to the team.
  The PRD builds on it; it never says how the product is built.
- Only what the input, the interview or the account manager said. Unknown → `—`, or a question
  for the client: `[NEEDS CLARIFICATION (am): …]`.
- Commercial values (budget, rates, contract type) only as the account manager gives them; never estimated.
- Target length: 1 page, at most 800 words.
-->

## The client and their goal

<!-- Who the client is, what they want to achieve and why now — in their words. -->

## Stakeholders

| Name or role | Organisation | Part in the project | Signs off |
|---|---|---|---|
| <e.g. Head of Operations> | Client | Sponsor: owns the budget | Scope, launch |
| <e.g. Account manager> | Us | Client contact | — |

## Commercial frame

- Contract: <fixed price / time and materials / retainer / not decided>
- Deadline: <date and why it matters, or "none">
- Budget: <range if shared, or "not shared">
- Change requests: <how a change in scope is raised, priced and approved>

## Agreed scope and exclusions

<!-- What sales promised and what was explicitly left out, with the assumptions made while scoping. -->

| Type | Item |
|---|---|
| In | <e.g. booking for members> |
| Out | <e.g. online payments> |
| Assumption | <e.g. the client provides the member list as CSV> |

## Requirements on technology

<!--
What the client requires about where or how the product runs, as they stated it: where it must
run (their cloud or tenant), how people sign in (their identity provider), where the code lives,
systems it must connect to, where data must stay, standards to comply with. Recorded, never
chosen or suggested: each row is a hard constraint for the tech lead's choices (spec 4.3).
- Concerns, in plain words: Where it runs · Sign-in · Code hosting · Connects to · Data location · Compliance · Other.
- Only what the client said. "They use Microsoft 365" is not "sign-in with their Microsoft
  accounts" — ask them: [NEEDS CLARIFICATION (am): …].
- Nothing stated: replace the table with "None stated by the client."
-->

| ID | Concerns | In the client's words | Stated in |
|---|---|---|---|
| TR-01 | <e.g. Where it runs> | <e.g. "Everything runs in our Azure tenant."> | <e.g. statement of work, section 4> |

## Working with the client

- Updates: <channel and cadence, e.g. weekly email + fortnightly call>
- Demo and sign-off: <who accepts a release, and how>
- Preferences and history: <e.g. what went wrong with a previous supplier, language, time zone>

## Questions for the client

- [NEEDS CLARIFICATION (am): <question only the client can answer>]
