# AI / LLM stack: what to decide

<!--
Runtime copy of spec 4.3–4.5 for AI / LLM projects, read by the `architecture` step (the stack is
the tech lead's choice). Keep it in sync with keelwright-spec.md. There are no defaults and no
ordered candidates: the candidates, when each fits and the traps that change a choice are in the
decision packs (spec 4.8). Model names and prices change often: look them up live in the
providers' documentation, never from a pack or this file.
-->

**Project type `ai`** is for products whose core is a model: an assistant, an agent, an extraction or classification pipeline, a retrieval service. A web app with one AI feature is `web` (with `ai-system-design` and `ai-eval-plan` in its document set); the AI layers below then apply only to that feature.

## The main decision: the model provider and model, and the language

Decision packs: `llm-provider` (the provider; the models are compared from the providers' documentation at run time, with a small eval on examples from the input when possible) and `backend` (the language and framework the service runs in). Answer before shortlisting:

1. **What the model does:** generate, extract, classify, answer from sources (retrieval), act with tools (agent).
2. **Where it runs:** a backend service, a batch job, inside an existing product, on the user's machine.
3. **What data goes to the provider** — personal data, customer data, secrets — and which retention, training-use and region rules apply (the PRD's privacy NFRs, the client's `TR-` rows).
4. **Budgets:** cost per request or per month, latency (p95), volume.
5. **What it must fit:** the system it plugs into and the team's languages.

## Layers

| Layer | Decision | Needed when | ADR |
|---|---|---|---|
| Model provider | `llm-provider` | always | ADR-0002 |
| Service | `backend` | always (the language and framework; part of the main decision) | own ADR |
| Agent framework | `agent-framework` | always (the provider's SDK alone is one of the candidates) | — |
| Retrieval | `vector-store` | answers come from the project's own sources | — |
| Evals | `ai-evals` | always | — |
| Tracing | `llm-tracing` | always | — |
| Data store | `database` | data is stored (including embeddings) | own ADR |
| Data access | `data-access` | data is stored | — |
| Auth | `auth` | people sign in | own ADR |
| Hosting | `hosting` | always | own ADR |
| Runtime and packages | `runtime`, `package-manager` | a JavaScript service | — |
| CI and updates | `ci`, `dependency-updates` | always | — |
| Testing | `unit-testing` | always: everything that isn't the model — parsing, tools, guardrails | — |
| Code quality | `lint-format`, `hook-manager` | always | — |
| Services | `jobs`, `observability`, `file-storage` | a story needs one | — |

A layer the project doesn't need is left out with the reason; leaving out one with its own ADR is an ADR too. The tech lead marks the provider decision hard to reverse when data-handling terms or fine-tuning tie the project to it.

## Rules that hold whatever is chosen

- **The model name is configuration**, not code, so a model can change without a release.
- **Prompts are files named by ID** (`prompts/P-01-answer.md`), versioned with the code; **tools are functions named by ID** (`T-` in the AI system design) with typed input validation.
- **Every model call is logged** with its input size, output size, latency, cost and outcome — never personal data.
- **Keys only in environment variables**; the policies of spec 4.1 (versions, secrets, commits, CI, dependency updates, the task contract).
- **Evals** have a dataset in `evals/data/`, graders per `EV-` criterion — code first, a model judge only where code can't decide — and run with the `eval` task, on demand: they cost money.

## Conventions

- **Humble Object**: the model call is a thin adapter; prompt assembly, parsing, validation, tools and guardrails are plain code with tests.
- **Clean Architecture** when the service has domain logic beyond the model (e.g. orders, accounts).
- Prompts and tools keep their `P-` / `T-` IDs in file and function names, so the documents and the code can be compared.

## Documents

Always: `ai-system-design` (model and data flow, prompts, tools, guardrails, data sent to providers) and `ai-eval-plan` (`EV-` criteria with thresholds — including a cost and a latency budget — datasets, graders). `architecture-overview` and `c4` when there is a backend or more than one service; `erd` when data is stored (including embeddings).
