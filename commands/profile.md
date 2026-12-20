---
description: Set who you are for KeelWright — your name, your role (developer, tech lead, designer, project manager, business analyst, account manager) and defaults (Jira project, Confluence space, language). The role decides which documents you're shown in full, which open questions you're asked and how results are shown; it never changes the project's documents. `team` shows or changes the team's preferences the stack is weighed against
argument-hint: "[show | team | <role>]"
---

# /profile

You are setting the user's KeelWright profile (spec 5.7). It is **personal**: it lives in `~/.keelwright/profile.json`, never in the repository, because several people with different roles work on one project. It never holds an email address.

- Profile script (call it `PROFILE` below): `node "${CLAUDE_PLUGIN_ROOT}/scripts/profile.mjs"`
- Arguments: `$ARGUMENTS`

## What the role changes — and what it doesn't

**The project's document set doesn't depend on who runs KeelWright**: a project kicked off by a PM still gets its architecture and Claude setup, because the next person needs them. What the role decides is **who produces each part** — when the pipeline reaches another role's step, it stops and hands off to them — and what each person is shown and asked:

| | Runs | Working set — shown in full at gates, rated in the report | Asked | Shown as |
|---|---|---|---|---|
| **Developer** | every step | architecture, ADRs, C4, ERD, threat model, API surface, development workflow, stack packs, tooling gaps, the Claude setup | `(dev)`, `(lead)` | diffs, versions, files |
| **Tech lead** | every step; owns the stack, architecture, diagrams, ERD, scaffold and Claude setup | as the developer | `(lead)`, `(dev)` | decisions, diffs, versions, files |
| **Designer** | `design` (visual identity, tokens, screen flow) | the design documents and tokens | `(design)` | the look, the screens, the tokens |
| **Project manager** | interview (product questions only), PRD (no stack), features, publish; the client brief when there is no account manager | PRD, feature breakdown, backlog, release checklist, Jira | `(pm)` | scope, risks, what is blocked |
| **Business analyst** | interview, PRD, features, publish | PRD requirements and criteria, feature breakdown, backlog, test scenarios | `(ba)` | requirements, criteria, data gaps |
| **Account manager** | interview (the client's context), the client brief | the client brief and the scope change log (`docs/client/`) | `(am)`: only the client can answer — they ask the client (`/kickoff questions`) | what the client agreed, what the client still has to answer, what changed in scope |

A project manager, business analyst or account manager is never asked a technical question or shown a stack, a version or a scaffold. With no designer on the team, the tech lead or a developer runs `design`. No role: every step, as before profiles.

Untagged questions are anyone's. The other documents are summarised in a line each and stay open to everyone.

## 1. Show

Run `PROFILE show --json`. With `show` as the argument, show the profile in one line and stop. With `team` as the argument, go to section 3.

## 2. Set

Ask (AskUserQuestion, one round):
- **Role** — Developer · Tech lead · Designer · Project manager · Business analyst · Account manager. AskUserQuestion takes 4 options, so ask first technical (Developer, Tech lead, Designer) or product (Project manager, Business analyst, Account manager), then the role. If the argument already names a role, skip this.
- **Name** — what to write as a document's `owner` and an ADR's decision-makers. Through "Other"; offer "Leave empty" as an option.
- **Defaults** (optional) — the Jira project key, the Confluence space key, and the language KeelWright should talk in. Through "Other"; offer "None for now".

Then run `PROFILE set --role <developer|tech-lead|designer|project-manager|business-analyst|account-manager> [--name "…"] [--jira KEY] [--confluence SPACE] [--language <lang>]`. If it refuses an email address, say a profile never holds one and ask for a name instead.

If the user is a **project manager**, `show --json` says whether **pm-skills** is installed (`pmSkills`). KeelWright uses it rather than copying it: its workflows (OKRs, outcome roadmap, pre-mortem, PRD red-team, stakeholder map, release notes) run on the project's documents. Installed: say they're offered at the PRD gate and at the end of a kickoff. Not installed: say how — `/plugin marketplace add phuryn/pm-skills`, then install its plugins from `/plugin` — and that it's optional.

Confirm in one line what was saved and where.

## 3. Team preferences (`team`)

The team's preferences are what the stack is weighed against (spec 4.3): what the people who will build and maintain projects know, and what their company prefers, requires or avoids. They are **the team's, not the person's**: one file, `~/.keelwright/team.json`, or a shared file the profile's `teamFile` points to (e.g. in a company repository) so the whole team uses the same entries. A project records the entries its decisions used, so changing the file later never changes a decision silently.

| Entry | Means | How the architecture step uses it |
|---|---|---|
| **Skill** | a technology and how well the team knows it: `strong` or `some` | the team fit criterion, weighted like any other |
| **Prefer** | a choice for a layer, and the reason (a support contract, an existing account) | team fit, as above |
| **Required** | a company standard for a layer, and the reason | a hard constraint |
| **Avoid** | a choice not to use for a layer, and the reason | a hard constraint; the tech lead can override it with a reason in the ADR |

A layer is a decision: `hosting`, `auth`, `database`, `web-framework`, … (`PROFILE team check` lists them when one is wrong).

1. Run `PROFILE team show --json` and show the entries in a short table, with where they're kept.
2. **Only a tech lead, a developer or someone without a role changes them** (the tech lead owns them, spec 5.7); the script refuses anyone else. For another role, show the entries, say the tech lead maintains them, and stop.
3. Ask what to change (AskUserQuestion, one round): **Add a skill** · **Add a preference, standard or choice to avoid** · **Remove an entry** · **Use a shared team file**. Then ask for the details, through "Other" where it's free text: the technology and level; or the layer, the choice and the reason. One entry at a time; repeat while they have more.
4. Run it:
   - `PROFILE team skill "<technology>" <strong|some>`
   - `PROFILE team <prefer|required|avoid> <layer> "<choice>" --reason "<reason>"`
   - `PROFILE team remove skill "<technology>"` or `PROFILE team remove <prefer|required|avoid> <layer> "<choice>"`
   - A shared file: `PROFILE set --team-file <path>` (`--team-file ""` goes back to the personal file). Run `PROFILE team check` after: a shared file someone edited by hand must pass too. Say that the team shares it by committing it to their repository.
   If the script refuses an entry, say why in a line and ask again.
5. **Never people or secrets**: no names, email addresses, keys or passwords in any entry — a reason says *why* ("our enterprise agreement"), never *who*. The script refuses email addresses and anything that looks like a key.

Confirm in one line what changed and where it was saved.

