---
id: vercel
name: Vercel
packages: [vercel, "@vercel/config", "@vercel/oidc", "@vercel/schedules"]
major: 69
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Vercel 69

## Summary

Vercel hosts frontend apps, APIs and functions. The `vercel` npm package is its CLI: it links a folder to a project, pulls settings and environment variables, builds locally or in CI, deploys, promotes and rolls back [S1]. A project is configured in the dashboard and in exactly one config file (`vercel.json`, `vercel.toml` or `vercel.ts`) [S10]. This pack covers CLI major 69 (69.6.0, published 2026-12-20) and the platform behaviour documented alongside it [S31, S33].

## Project structure

- **One config file at the project root.** "You can only use one configuration file per project" [S10]. `vercel.json` is static. `vercel.ts` (or `.js`, `.mjs`, `.cjs`, `.mts`) runs at build time to compute configuration. It exports `export const config: VercelConfig` from `@vercel/config/v1` and uses the same property names as `vercel.json` [S12].
- **`vercel.json` starts with `"$schema": "https://openapi.vercel.sh/vercel.json"`.** This gives autocompletion, type checking and schema validation [S11].
- **`.vercel/` is machine-local state.** `vercel link` writes `.vercel/project.json` (`orgId`, `projectId`). A repository link goes in `.vercel/repo.json` at the repo root. To unlink, delete `.vercel` [S9]. `vercel pull` caches settings and variables in `.vercel/.env.$target.local` [S7]. `vercel build` writes the Build Output API to `.vercel/output` [S6].
- **`.env.local`** is written by `vercel env pull` with the Development variables, including `VERCEL_OIDC_TOKEN` [S3, S14, S17].
- **Functions** live where the framework puts them (`app/api/**/route.ts`, `pages/api/*`, or `api/*` without a framework). Per-function settings go in the route file or in the `functions` glob map [S11, S23].
- **Scheduled work** is declared in `vercel.json`: `crons` (legacy) or `schedules` (Beta), keyed by name [S11, S26, S27].
- **Monorepos:** one Vercel project per deployable app, each with its own Root Directory. Each app gets its own `vercel.json` (e.g. `apps/web/vercel.json`) [S24].

## Naming

- System variables use the `VERCEL_` prefix: `VERCEL_ENV`, `VERCEL_TARGET_ENV`, `VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_OIDC_TOKEN`, `VERCEL_AUTOMATION_BYPASS_SECRET` [S16]. Don't define your own variables with these names.
- In a custom environment, `VERCEL_ENV` is `preview`. Read `VERCEL_TARGET_ENV` to get the environment's name [S16].
- Variables with a framework's public prefix (such as `NEXT_PUBLIC_`) are stored as Config. "Use your framework's public prefix only for values visitors can see" [S3, S14].
- The scheduler's secret is `CRON_SECRET`. The automation bypass secret is `VERCEL_AUTOMATION_BYPASS_SECRET` [S20, S28].
- Schedule names are 1–256 characters: letters, digits, `.`, `_` and `-`. Renaming a schedule deletes it and creates a new one [S27].
- In a monorepo, every workspace package needs a unique `name` [S24].

## Testing

- **Local runs:** run the framework's own dev server. "If you're using a framework and your framework's Development Command already provides all the features you need, we do not recommend using `vercel dev`" [S2]. Use `vercel env run -e preview -- npm test` to give tests the project's variables without writing them to disk [S3].
- **Unit tests** cover handler logic: the `CRON_SECRET` check, idempotency, the use case behind a route. Vercel has no test API of its own.
- **Scheduled routes:** legacy Cron Jobs don't run on a schedule locally; call the route with `GET` instead [S22]. Schedules do run locally: `vercel dev` starts a local scheduler, and `vercel schedules invoke cleanup --local` triggers a run [S30]. After `vercel build --prod`, `.vercel/output/config.json` must contain the `crons` array [S22].
- **E2E against preview deployments:** protected deployments need the `x-vercel-protection-bypass` header set from `VERCEL_AUTOMATION_BYPASS_SECRET`. Browsers also need `x-vercel-set-bypass-cookie: true`. The official Playwright config sets both in `extraHTTPHeaders` and fails if the secret is missing [S20]. For one-off checks, `vercel curl /api/hello` bypasses protection automatically [S1].
- **Before release:** Deployment Checks hold a production deployment until its required checks pass. Native checks run the `lint` script and the `typecheck` (or `type-check`, `check-types`) script. GitHub workflows start on the `vercel.deployment.ready` event and report back with `vercel/repository-dispatch/actions/status@v1` [S25].

## Linting and formatting

Vercel has no linter or formatter for its config. What the sources do give:

- `$schema` validates `vercel.json` in editors [S11]. TypeScript checks `vercel.ts` through `VercelConfig` [S12].
- Native Deployment Checks run the project's own `lint` and `typecheck` scripts on every production deployment [S25].
- `vercel doctor` checks the CLI setup "without logging in or linking a project" [S1].

## Security

- **Secrets:** create them as type Secret: `vercel env add NAME --type secret` (`--sensitive` is the same). Secret values are write-only after saving. Use Config only for values that aren't sensitive [S3, S15]. Production, Preview and custom environments default to `secret`. Development defaults to `config` [S3]. A Secret value of 32 characters or more is replaced with `[REDACTED]` in build logs. `VERCEL_AUTOMATION_BYPASS_SECRET` and `VERCEL_OIDC_TOKEN` are always redacted [S15]. The team policy "Separate Production Secret Values" (Require Separate Values) makes Production use different values from every other environment [S15]. Don't use `env` and `build.env` in `vercel.json`; define variables in Project Settings [S11].
- **CLI tokens:** "Using the `VERCEL_TOKEN` environment variable is recommended for CI/CD", because command-line arguments show up in process lists and logs. If both are set, `--token` wins [S1]. The CI guide uses a separate project-scoped token for each environment [S34].
- **Cloud credentials:** OIDC federation replaces long-lived keys with short-lived tokens. Builds get `VERCEL_OIDC_TOKEN`; functions get the `x-vercel-oidc-token` header [S16, S17]. Use the Team issuer (recommended) and `getVercelOidcToken()` from `@vercel/oidc`. "Don't cache the helper's result" [S18].
- **Deployment Protection:** Standard Protection (everything except production domains) is "the recommended option for most projects". All Deployments protects production as well [S19]. Once protection is on, `VERCEL_URL` and `VERCEL_BRANCH_URL` aren't publicly reachable: use relative paths in the browser, and the request's own origin on the server [S16, S19]. Keep bypass secrets in environment variables, not in URLs. Regenerating a secret invalidates earlier deployments until you redeploy [S20].
- **Scheduled endpoints:** path targets are public URLs. Set `CRON_SECRET` to at least 16 random characters that are valid in a header. Return 401 unless the `Authorization` header equals `Bearer ${cronSecret}`, and also when the secret is missing [S22, S28]. Function targets have no public URL and need no secret [S28].
- **Security headers** go in `headers` in `vercel.json`. The docs' example sets `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY` on `/(.*)` [S11].

## Performance pitfalls

- **Function duration:** with Fluid compute, the default is 300 s on every plan. Hobby's maximum is 300 s; Pro and Enterprise go to 800 s, and up to 1,800 s (beta) when set per function [S23]. Set `maxDuration` on purpose for each long function. "The order in which you specify file patterns is important" in `functions` [S23]. With Fluid compute, memory can't be set in `vercel.json`; set it in the dashboard [S11].
- **Regions:** functions default to `iad1`. Use `regions` to run them close to your data [S11].
- **Scheduled runs:** a slow run doesn't delay the next one, so runs can overlap [S22, S29]. Delivery may duplicate or skip a run. Path and function targets are never retried [S22, S29]. Cron invocations don't follow redirects, so a `trailingSlash` redirect silently stops the job [S22].
- **Uploads:** use `vercel deploy --prebuilt --archive=tgz` for deployments with thousands of files [S5].
- **Monorepos:** automatic skipping of unaffected projects "does not occupy concurrent build slots, unlike the Ignored Build Step feature". Use filtered installs such as `"installCommand": "pnpm install --filter web..."` [S24].
- **Environment changes** reach only new deployments: "Existing deployments keep their original values" [S14].

## CI/CD and release

- **Git integration (default):** each push to a branch other than the production branch creates a Preview deployment. The production branch creates Production. Variables scoped to a branch override general Preview variables [S14].
- **Deploys run by CI:** `vercel pull --yes --environment=preview --git-branch="$GITHUB_REF_NAME"`, then `vercel build`, then `vercel deploy --prebuilt`. For production: `vercel pull --yes --environment=production`, then `vercel build --prod`, then `vercel deploy --prebuilt --prod` [S34]. Store `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as CI secrets. With both IDs set, you don't need `vercel link` [S9, S34]. Set `"git": { "deploymentEnabled": false }`: `--prebuilt` "doesn't stop a separate Git deployment" [S13, S34]. With `--prebuilt`, System Environment Variables are missing at build time [S5].
- **Output:** stdout is the deployment URL. With `--json` or in non-interactive mode it's a JSON document. A non-zero exit code means failure [S5]. Scripts and agents pass `--non-interactive` [S4].
- **Staged release:** `vercel deploy --prod --skip-domain` builds production without moving the domains. `vercel promote` releases it. `vercel rollback` and `vercel rolling-release` handle recovery and gradual rollout [S1, S5]. Deployment Checks hold the domain assignment until checks pass. "Force Promote" bypasses them [S25].
- **Skip deployments:** use `git.deploymentEnabled` per branch with minimatch patterns (`"internal-*": false`), or `ignoreCommand` (exit 0 skips the build, 1 runs it) [S11, S13].

## Conventions

- **Clean Architecture:** Vercel is an outer-ring detail: delivery and infrastructure. Keep `vercel.json`/`vercel.ts`, `@vercel/*` SDK calls (`@vercel/oidc`, `@vercel/schedules`) and reads of `VERCEL_*` variables in the infrastructure layer. Domain and use-case code receive plain configuration or ports. They never import `@vercel/*` and never read `process.env.VERCEL_*` [S12, S17, S37]. Route and schedule handlers are interface adapters that call use cases.
- **Atomic Design:** not applicable. Vercel deploys whatever UI the framework builds and has no component model.
- **Humble Object:** keep function and scheduled-route files thin. They check `CRON_SECRET`, parse the request, call a service that can be tested on its own, and map the result to a `Response`. Idempotency (keyed on the execution ID, `ce-id` for path requests) and locking live in the service, with unit tests that don't need Vercel [S22, S28]. Put `getVercelOidcToken()` behind a credentials port so tests can inject a fake [S18].

## Version notes

- **69.0.0 (2026-12-11):** "Set the Vercel CLI and monorepo minimum to Node.js 22". npm `engines` is `>= 22` [S31, S32, S33]. `vercel env set` needs 69.0.0 or later [S3]. In 69.1–69.2, destructive commands moved from `--yes` to `--confirm-name`. "`--yes` still works for them with a deprecation warning until the next major" [S32].
- **68.0.0 (2026-11-27):** `vercel billing invoices list --json` returns one summary per invoice [S32].
- **67.0.0 (2026-11-25):** `vercel project protection` reports `protectionBypass` as `{ enabled, count }`, not a map of secrets [S32].
- **66.0.0 (2026-11-18):** the CLI no longer falls back to the JS CLI on x64/arm64. `linux-ia32`, `linux-arm` and `win32-ia32` are reported as unsupported. 65.16.0 was the last release with the fallback [S32].
- The standalone installer (`curl -fsSL https://vercel.com/setup.sh | bash`) is recommended on macOS and Linux [S1].
- **Deprecated:** `vercel alerts rules` (use `vercel monitors`) [S1]. `--visibility` (use `--type`), `env pull --id` (use `--deployment`), `--yes` on `env remove` (use `--confirm-name`), and the Enforce Sensitive Environment Variables policy [S3, S15].
- **Config:** `public` is no longer supported and breaks deployments. `builds`, `env`, `build.env`, `name`, `scope`, `version` and `alias` are legacy [S10, S11]. So are `github.enabled` and `github.silent` [S13].
- **Cron Jobs are legacy** and will be migrated to Schedules (Beta, all plans). Schedules add IANA timezones; private function, queue and path targets; preview environments; and runtime creation [S21, S26]. Schedule path targets default to `POST`; set `requestMethod: "GET"` to keep a Cron Job handler [S26, S27].

## Scaffold

### Generator

None. Vercel is added to an existing app, and the framework's own generator creates the app. `vercel init` only copies framework examples from the Vercel examples repository [S1]. Install the CLI with `curl -fsSL https://vercel.com/setup.sh | bash` (macOS, Linux) or `npm i -g vercel` (Node.js 22 or later) [S1]. The scaffold then writes `vercel.json` with the `$schema` and adds the `.gitignore` entries. A developer with access to the team then runs `vercel link --yes --project web --scope your-team` (`--yes` doesn't choose a team), `vercel git connect` and `vercel env pull` [S1, S3, S8].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `vercel.json` | config | `"$schema": "https://openapi.vercel.sh/vercel.json"` | S11 |
| `.gitignore` | other | `.vercel` | S9, S36 |
| `.gitignore` | other | `.env*` | S14, S36 |

### Tasks

None. The framework's pack fills `dev`, `build` and `preview`; `vercel dev` isn't recommended when the framework's dev command is enough [S2].

| Task | Command | Sources |
|---|---|---|

### Machine

| CLI | Check | Level | Why |
|---|---|---|---|
| vercel | `vercel --version` | recommended | Links the project, pulls variables, runs `vercel env run` and CLI deploys; install with `curl -fsSL https://vercel.com/setup.sh \| bash` or `npm i -g vercel` (Node.js 22+) [S1] |

### On edit

None. Vercel has no formatter or linter.

### CI

With the Git integration, CI needs nothing beyond the `check` task. Vercel builds every push. E2E tests against a preview deployment need the `VERCEL_AUTOMATION_BYPASS_SECRET` CI secret [S20]. They start on `repository_dispatch` type `vercel.deployment.ready` and report back with `vercel/repository-dispatch/actions/status@v1` [S25]. If CI deploys itself, it needs Node.js 22+, the `vercel` CLI (the guide runs `npm install --global vercel@latest`; pin the project's major instead, since a project dependency or command version must be updated by hand), the secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`, and the pull, build and deploy `--prebuilt` steps [S33, S34, S35].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| VERCEL-01 | Keep exactly one project config file. Prefer static `vercel.json`. Use `vercel.ts` only when values must be computed at build time. | review | S10, S12 |
| VERCEL-02 | `vercel.json` declares `"$schema": "https://openapi.vercel.sh/vercel.json"`. `vercel.ts` exports `config` typed `VercelConfig` from `@vercel/config/v1`. | config: vercel.json "$schema" | S11, S12 |
| VERCEL-03 | Don't use `public`, `builds`, `env`, `build.env`, `name`, `scope`, `version`, `alias`, `github.enabled` or `github.silent`. Use `functions`, Project Settings, project linking and `git.deploymentEnabled` instead. | review | S10, S11, S13 |
| VERCEL-04 | `.gitignore` lists `.vercel` and `.env*`. Never commit `.vercel/project.json`, `.vercel/repo.json` or a file written by `vercel env pull`. | config: .gitignore entries `.vercel` and `.env*` | S9, S14, S17, S36 |
| VERCEL-05 | CI authenticates with a project-scoped `VERCEL_TOKEN` environment variable from the CI secret store, never `--token`, and sets `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` instead of running `vercel link`. | review | S1, S9, S34 |
| VERCEL-06 | CI deploys run `vercel pull --yes --environment=…`, then `vercel build` (`--prod` for production), then `vercel deploy --prebuilt` (`--prod`). | ci: vercel pull, vercel build, vercel deploy --prebuilt | S5, S6, S7, S34 |
| VERCEL-07 | When CI owns deployments, set `"git": { "deploymentEnabled": false }` so a commit isn't deployed twice. | config: vercel.json "git.deploymentEnabled": false | S13, S34 |
| VERCEL-08 | Store passwords, API keys and tokens as type Secret (`vercel env add NAME --type secret`). Never give a secret a framework public prefix such as `NEXT_PUBLIC_`. | review | S3, S14, S15 |
| VERCEL-09 | Production secrets use different values from Preview, Development and custom environments. | config: Vercel team policy "Separate Production Secret Values" | S15 |
| VERCEL-10 | Cron Job and Schedule path handlers return 401 unless `Authorization` equals `Bearer ${cronSecret}`, including when `CRON_SECRET` is unset. `CRON_SECRET` is at least 16 random, header-safe characters. | test: unit test of the handler's 401 path | S22, S28 |
| VERCEL-11 | Scheduled handlers are idempotent (deduplicate on the execution ID), guard against overlapping runs with a lock, and don't rely on retries. | review | S22, S28, S29 |
| VERCEL-12 | A cron `path` is the final route with no redirect (match `trailingSlash`). After `vercel build --prod`, `.vercel/output/config.json` lists it. | review | S22 |
| VERCEL-13 | Set `maxDuration` explicitly for long-running functions, in the route file or a narrow `functions` glob. Don't set `memory` in config with Fluid compute. | config: vercel.json "functions" maxDuration | S11, S23 |
| VERCEL-14 | Keep Deployment Protection at Standard Protection or All Deployments. Self-requests use relative paths or the request's origin, never `VERCEL_URL` or `VERCEL_BRANCH_URL`. | review | S16, S19 |
| VERCEL-15 | E2E tests against protected deployments send `x-vercel-protection-bypass` from `VERCEL_AUTOMATION_BYPASS_SECRET` (plus `x-vercel-set-bypass-cookie: true` for browsers) and fail if it's missing. Never hardcode the secret. | test: Playwright `use.extraHTTPHeaders` | S20 |
| VERCEL-16 | Reach AWS, GCP, Azure and Vercel APIs through OIDC (`getVercelOidcToken()` from `@vercel/oidc`, Team issuer), never long-lived keys. Don't cache the token. | review | S17, S18 |
| VERCEL-17 | Gate production with Deployment Checks: `lint` and `typecheck` scripts in `package.json`, plus required GitHub checks that report through `vercel/repository-dispatch/actions/status@v1`. | ci: Vercel Deployment Checks (Lint, Typecheck) | S25 |
| VERCEL-18 | Run the CLI on Node.js 22 or later on x64 or arm64, pinned to the resolved major in CI. Scripts pass `--non-interactive` and use `--confirm-name`, not `--yes`, for destructive commands. | config: CI node-version 22 | S1, S4, S32, S33 |
| VERCEL-19 | In a monorepo, create one Vercel project per app with its Root Directory and link them with `vercel link --repo`. Give every workspace package a unique `name` and declare internal dependencies. Prefer automatic skipping over an Ignored Build Step. | review | S8, S24 |
| VERCEL-20 | Code that must tell custom environments apart branches on `VERCEL_TARGET_ENV`, not `VERCEL_ENV`. Redeploy after changing a variable. | review | S14, S16 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Vercel CLI Overview | https://vercel.com/docs/cli |
| S2 | official | vercel dev | https://vercel.com/docs/cli/dev |
| S3 | official | vercel env | https://vercel.com/docs/cli/env |
| S4 | official | Vercel CLI Global Options | https://vercel.com/docs/cli/global-options |
| S5 | official | vercel deploy | https://vercel.com/docs/cli/deploy |
| S6 | official | vercel build | https://vercel.com/docs/cli/build |
| S7 | official | vercel pull | https://vercel.com/docs/cli/pull |
| S8 | official | vercel link | https://vercel.com/docs/cli/link |
| S9 | official | Linking Projects with Vercel CLI | https://vercel.com/docs/cli/project-linking |
| S10 | official | Project Configuration | https://vercel.com/docs/project-configuration |
| S11 | official | Static Configuration with vercel.json | https://vercel.com/docs/project-configuration/vercel-json |
| S12 | official | Programmatic Configuration with vercel.ts | https://vercel.com/docs/project-configuration/vercel-ts |
| S13 | official | Git Configuration | https://vercel.com/docs/project-configuration/git-configuration |
| S14 | official | Environment variables | https://vercel.com/docs/environment-variables |
| S15 | official | Config and Secret environment variables | https://vercel.com/docs/environment-variables/sensitive-environment-variables |
| S16 | official | System environment variables | https://vercel.com/docs/environment-variables/system-environment-variables |
| S17 | official | OpenID Connect (OIDC) Federation | https://vercel.com/docs/oidc |
| S18 | official | Access Other Clouds and APIs | https://vercel.com/docs/oidc/access-other-services |
| S19 | official | Deployment Protection on Vercel | https://vercel.com/docs/deployment-protection |
| S20 | official | Protection Bypass for Automation | https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation |
| S21 | official | Vercel Cron Jobs Overview (Legacy) | https://vercel.com/docs/cron-jobs |
| S22 | official | Managing Vercel Cron Jobs | https://vercel.com/docs/cron-jobs/manage-cron-jobs |
| S23 | official | Configuring Maximum Duration for Vercel Functions | https://vercel.com/docs/functions/configuring-functions/duration |
| S24 | official | Using Monorepos | https://vercel.com/docs/monorepos |
| S25 | official | Deployment Checks | https://vercel.com/docs/deployment-checks |
| S26 | official | Vercel Schedules Overview | https://vercel.com/docs/schedules |
| S27 | official | Vercel Schedules Configuration Reference | https://vercel.com/docs/schedules/configuration |
| S28 | official | Handling Runs from Vercel Schedules | https://vercel.com/docs/schedules/handle-runs |
| S29 | official | Vercel Schedules Concepts | https://vercel.com/docs/schedules/concepts |
| S30 | official | Testing Vercel Schedules Locally | https://vercel.com/docs/schedules/local-development |
| S31 | official | Vercel CLI Release Notes | https://vercel.com/docs/cli/release-notes |
| S32 | official | vercel CLI CHANGELOG.md (vercel/vercel repository) | https://raw.githubusercontent.com/vercel/vercel/refs/heads/main/packages/cli/CHANGELOG.md |
| S33 | official | vercel package metadata (npm registry) | https://registry.npmjs.org/vercel/latest |
| S34 | official | Deploying from an External CI/CD Pipeline | https://vercel.com/kb/guide/how-can-i-use-github-actions-with-vercel |
| S35 | official | vercel upgrade | https://vercel.com/docs/cli/upgrade |
| S36 | maintainer | Migrate a Python API from Railway to Vercel (Vercel Knowledge Base) | https://vercel.com/kb/guide/migrate-a-python-api-from-railway-to-vercel |
| S37 | official | Vercel Schedules JavaScript SDK Reference | https://vercel.com/docs/schedules/sdk/javascript |
