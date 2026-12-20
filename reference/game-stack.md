# Game stack: what to decide

<!--
Runtime copy of spec 4.3–4.5 for games, read by the `architecture` step (the stack is the tech
lead's choice). Keep it in sync with keelwright-spec.md. There are no defaults and no ordered
candidates: the candidates, when each fits and the traps that change a choice are in the decision
packs (spec 4.8).
-->

## The main decision: the engine

Decision pack: `game-engine`. Answer from the GDD's pillars and the interview before shortlisting:

1. **Where it's played:** in the browser, on desktop, mobile, consoles — the export targets are a criterion.
2. **2D or 3D**, and how demanding: art, physics, the number of objects on screen.
3. **The team:** which engine and language it knows (GDScript, C#, C++, TypeScript, Rust), and whether level design needs a visual editor.
4. **Licence and cost:** revenue share, seats, source access, open source.

## Layers

| Layer | Decision | Needed when | ADR |
|---|---|---|---|
| Engine | `game-engine` | always | ADR-0002 |
| Online backend | `backend` | the GDD needs online features (leaderboards, accounts, multiplayer) | own ADR |
| Data store | `database` | data is stored on a server | own ADR |
| Auth | `auth` | players sign in | own ADR |
| Hosting | `hosting` | there is a backend, or the game is played in the browser | own ADR |
| CI and updates | `ci`, `dependency-updates` | always (exports in CI only when releases need them) | — |
| Testing | `unit-testing` | game rules exist apart from the scenes | — |
| Code quality | `lint-format`, `hook-manager` | always | — |
| Services | `payments`, `observability` | a story needs one | — |

The language is part of the engine decision when an engine offers several (e.g. GDScript or C# in Godot). A layer the project doesn't need is left out with the reason.

## Rules that hold whatever is chosen

- **Saves** are described in the GDD's Tech section: where they're kept on the player's machine and in what format.
- **Large binary assets** go through Git LFS when the asset pipeline says so; that is an ADR.
- **Visual identity** (`visual-identity`, tokens) is for a substantial UI built in a UI framework (e.g. an HTML menu around a browser game); a game's look is the GDD's art direction and the asset pipeline.
- The policies of spec 4.1 (versions, secrets, commits, CI, dependency updates, the task contract).

## Conventions

- **Humble Object** is the main one: rules, scoring, progression and AI as plain code with tests; scenes and nodes only wire input, rendering and audio. One scene per screen or level in the GDD's "Scenes and states"; global state only where it's truly global.
- Clean Architecture and Atomic Design usually don't apply; say so in the architecture overview.

## Documents

Always: `game-design-document` (pillars, core loop, mechanics, scenes and states, scope and cut list) and `asset-pipeline`. `architecture-overview` and `c4` only when there is more than the game itself (a backend, a level editor, services). `erd` only for data stored on a server.
