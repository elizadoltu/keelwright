---
id: supabase
name: Supabase (PostgreSQL)
packages: ["@supabase/supabase-js", "supabase"]
major: 2
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Supabase (PostgreSQL) 2

## Summary

Supabase is a hosted Postgres platform with an auto-generated Data API, Auth, Storage, Realtime and Deno Edge Functions. Apps reach it through `@supabase/supabase-js` (researched: 2.120.1, major 2) [S21] and manage schema, the local stack, database tests, types and deploys with the `supabase` CLI, now on major 3 (npm `latest` 3.7.0) [S4][S37]. Because browsers call the Data API directly, Row Level Security (RLS) plus table grants are the real authorization layer [S1][S29].

## Project structure

- `supabase/config.jsonc` — project config written by `supabase init` since CLI 3.4.0; older projects keep `supabase/config.toml` (same keys; `supabase config convert` switches formats) [S5]. Init also writes `supabase/README.md` [S6].
- `supabase/migrations/` — `<timestamp>_<name>.sql` files, applied in order by `supabase db reset` and `supabase migration up` [S7][S8].
- `supabase/seed.sql` — seed data; runs on `supabase db reset`, and on `supabase db push` only with `--include-seed` [S8][S9].
- `supabase/schemas/` — optional declarative schema files, turned into migrations with `supabase db schema declarative sync` [S10].
- `supabase/tests/database/` — pgTAP tests (`.sql` or `.pg`) [S11][S12].
- `supabase/functions/<name>/index.ts` — one folder per Edge Function; shared code in an underscore folder such as `_shared/`; tests in `supabase/functions/tests/`; local secrets in `supabase/functions/.env` [S25][S26][S27].
- `database.types.ts` — generated TypeScript types, committed and checked in CI [S16][S17].

## Naming

- Migrations: `YYYYMMDDHHmmss_short_description.sql` with the timestamp in UTC, e.g. `20240906123045_create_profiles.sql`; let `supabase migration new` generate it [S31][S7].
- SQL (Supabase's style guide): snake_case; plural table names, singular column names; an `id` identity primary key; foreign keys named after the singular referenced table plus `_id` (`user_id` for `users`); lowercase keywords; schema-qualified names; a comment on every table; no `tbl_` prefixes; names under 63 characters [S32].
- Edge Functions: hyphenated, URL-friendly names; shared folders start with `_` [S25].
- Env vars: the framework's public prefix for the URL and publishable key (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; or `PUBLIC_`, `NUXT_PUBLIC_`, `VITE_`); server-only values such as `SUPABASE_SECRET_KEY` get no prefix [S19][S2]. Function secret names can't start with `SUPABASE_` [S26].

## Testing

- **Database and RLS:** pgTAP files in `supabase/tests/database/` (`supabase test new <name>`), shaped `begin; select plan(n); … select * from finish(); rollback;` and run by `supabase test db` on the local stack. The command enables pgTAP for the run and rolls each file back; `-j` runs files in parallel, which can fail when files share objects or fixture rows [S11][S12]. Test allowed and denied access: missing grants and `with check` violations raise `42501`; rows hidden by `using` raise nothing and return zero rows [S1].
- **App code:** test through a Supabase client in the app's own test framework against the local stack [S11].
- **Edge Functions:** Deno tests under `supabase/functions/tests/<function>/` (`deno test supabase/functions/tests/ --allow-env`) that mock `fetch` and env and need no running Supabase [S27]. The development-tips page names test files `function-one-test.ts` instead [S25]; follow the testing page.

## Linting and formatting

Supabase ships no ESLint plugin or formatter for app code; the framework's packs cover it. For the database:

- `supabase db lint` runs `plpgsql_check` on the local database; `--fail-on` defaults to `none` (always exits 0), so CI passes `--fail-on error` [S13].
- `supabase db advisors` runs the security and performance lints (`0013_rls_disabled_in_public` and `0010_security_definer_view` are ERROR; `0003_auth_rls_initplan` and `0011_function_search_path_mutable` WARN; `0001_unindexed_foreign_keys` INFO) on the local database by default; `--level` defaults to `warn`, `--fail-on` to `none` [S14][S15]. It is planned for deprecation and coexists with `supabase issues` [S15]. Some findings may be intentional for your access model [S14].
- `supabase config validate` checks the config file (CLI 3.2.0+) [S5].

## Security

- **RLS everywhere exposed:** enable RLS on every table in an exposed schema, `public` included; Dashboard tables get it by default, tables created with SQL don't [S1][S29]. Policies don't take grants back: revoke from `anon, authenticated`, then grant the minimum, in the same migration [S1]. `alter default privileges … revoke` stops new objects being granted automatically; keep internal tables in an unexposed `private` schema, or disable the Data API if unused [S29].
- **Policies:** one per operation (`for all` hides intent), always `to` a role (no `to` means `public`, which includes `anon`); `select`/`delete` use `using`, `insert` uses `with check`, `update` both; never add an `or auth.uid() is null` branch [S1].
- **Metadata:** `user_metadata` is editable by the user — never authorize on it; use `app_metadata` [S1]. Advisor 0015 flags it at ERROR [S14].
- **Functions and views:** default to `security invoker` [S33]; a `security definer` function sets `search_path = ''`, schema-qualifies every name and never lives in an exposed schema [S1][S33]. Views bypass RLS unless created `with (security_invoker = true)` (Postgres 15+) [S1].
- **Keys:** the publishable key (`sb_publishable_…`, role `anon`/`authenticated`) is safe in clients; the secret key (`sb_secret_…`, `service_role` with `BYPASSRLS`) is for servers, Edge Functions and jobs only, is rejected with 401 from browsers, never goes in source control or CI scripts, and each backend component gets its own [S2]. Legacy `anon`/`service_role` JWT keys are being deprecated in early 2027 [S2].
- **Server-side auth:** "Never trust `supabase.auth.getSession()` inside server code"; protect pages and data with `getClaims()`, create a server client per request, and apply the cache headers `setAll` receives so shared caches don't store another user's session [S19].
- **Edge Functions:** git-ignore `supabase/functions/.env`; set production secrets with `supabase secrets set --env-file` [S26].
- **Production:** CAPTCHA on sign-up, sign-in and password reset; custom SMTP (the default sends 2 emails per hour) [S28].
- **CLI v3 and agents:** hosted changes need `--yes`; a detected coding agent fails with `HostedMutationConsentRequiredError` instead of prompting. Never pass `--yes` or set `SUPABASE_YES` without asking a human, and never put `SUPABASE_YES` in a `.env` file [S4][S34].

## Performance pitfalls

- Write `(select auth.uid())` so Postgres caches it per statement (advisor 0003); index every policy filter column (over 100x on large tables); add explicit filters (`.eq('user_id', userId)`) instead of relying on RLS; use `in (select …)` instead of joins in policies; name the role with `to` [S1][S24][S14].
- Advisors also flag unindexed foreign keys (0001), multiple permissive policies (0006), unused (0005) and duplicate (0009) indexes [S14].
- Serverless and edge code connects through the transaction pooler (port 6543) with prepared statements off (`prepare: false` for Postgres.js and Drizzle, `pgbouncer=true` for Prisma); persistent servers use the direct connection (IPv6) or session pooler (5432); migrations use the direct connection [S23].
- Use `pg_stat_statements`, load-test on staging, and enable PITR above 4 GB [S28]. Prefer a few "fat" Edge Functions [S25].

## CI/CD and release

The official flow maps feature branches to local, `develop` to staging and `main` to production [S17].

- **Pull requests:** `supabase db start`, `supabase db diff --strict-coverage` (pg-delta), and `supabase gen types typescript > database.types.ts` followed by `git diff --ignore-space-at-eol --exit-code --quiet database.types.ts` [S17][S16]; `supabase start` then `supabase test db` [S38]; plus `supabase db lint --fail-on error` [S13] and `supabase db advisors --fail-on error` [S15].
- **Deploy:** with `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_ID` from repository secrets, `supabase link --project-ref $SUPABASE_PROJECT_ID` then `supabase db push --yes --remote` [S17]. Functions deploy with `supabase functions deploy --yes` [S4].
- **Discipline:** never change the remote database directly — `db push` then fails with sync errors; make changes locally and capture them with `supabase db diff`; only one person or job pushes at a time [S9]. Deployed migrations roll forward; never reset a deployed version [S10].

## Conventions

- **Clean Architecture:** Supabase is infrastructure. Keep the client factories (`createBrowserClient`, a singleton; `createServerClient`, per request) and queries in one adapter module, and let domain code depend on interfaces, not `SupabaseClient` [S19]. The generated `Database` type belongs to that adapter; map rows to domain types at the boundary [S16]. Authorization lives innermost, in RLS migrations [S1].
- **Atomic Design:** not applicable — Supabase has no UI components.
- **Humble Object:** Edge Function `index.ts` files and server route handlers stay thin (parse, verify claims, call a function); logic goes in `_shared/` or app modules that are unit-testable with mocked `fetch` [S25][S27]. Database logic is tested directly with pgTAP [S11].

## Version notes

- **supabase-js 2:** 2.120.1 is the latest release (2026-12-15); no next major is announced [S21]. Only Active LTS or Maintenance Node.js versions are supported and EOL versions are dropped in minor releases: Node 18 in 2.79.0, Node 20 in 2.110.0 [S20].
- **v1 → v2:** `signIn()` split into `signInWithPassword`, `signInWithOtp`, `signInWithOAuth`; `session()`/`user()` became `getSession()`/`getUser()`; options moved under `db` and `auth`; `insert`/`upsert`/`update`/`delete` return no rows unless `.select()` is chained; Realtime uses `channel(…).on('postgres_changes', …)` [S22].
- **CLI 3 (3.0.0, 2026-11-02):** commands run locally by default; `--remote` replaces `--linked`, `--project-ref`, `--db-url` and `--local`, which are removed in v4 (`supabase link --project-ref` is unchanged); `gen types typescript --local` became `gen types typescript`; hosted changes need `--yes` or exported `SUPABASE_YES=1` (piping `echo y` no longer works); pg-delta is the default diff engine; `[inbucket]` must become `[local_smtp]` [S4]. Pin v2 with `version: v2.stable` [S4].
- **Declarative schemas:** on pg-delta, `[db.migrations].schema_paths` no longer orders files; DML is never captured [S10].
- **CI action:** the docs' workflows still use `supabase/setup-cli@v1`; its README calls `@v1`/`@v2` legacy and `@v3` current [S18][S17].

## Scaffold

### Generator

None for the app — Supabase is added to one:

1. `npm install @supabase/supabase-js@2.120.1` (the `name@version` form [S22]); SSR frameworks also install `@supabase/ssr` [S19].
2. `npm install supabase --save-dev` pinned to the resolved CLI version, e.g. `npm install supabase@3.7.0 --save-dev` (form from [S4]); the CLI needs Node.js 20+ via npx [S3].
3. `npx supabase init` — creates local files only [S3]; it prompts only with `-i`/`--interactive` (IDE settings), so don't pass it [S6]. It writes `supabase/config.jsonc` and `supabase/README.md` [S5][S6]; no AGENTS.md, CLAUDE.md or `.claude/` output is documented. Don't run the separately suggested `npx skills add supabase/agent-skills` here [S35]; KeelWright's generate step owns agent files.
4. `npx supabase migration new <name>` for the first migration (the schema, RLS enabled on every table) [S7][S31], and `npx supabase test new <name>` for its pgTAP test [S12].
5. Add `.env` and `supabase/functions/.env` to `.gitignore` [S26]; list the URL and publishable-key variables in `.env.example` [S19].

Docker is needed only from `npx supabase start` on [S3].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | config | `"@supabase/supabase-js"` | S20 |
| `package.json` | config | `"supabase"` | S3 |
| `supabase/config.jsonc` or `supabase/config.toml` | config | — | S5, S6 |
| `supabase/migrations/*.sql` | migration | `enable row level security` | S7, S1 |
| `supabase/tests/database/*.sql` or `supabase/tests/database/*.pg` | other | `finish()` | S11, S12 |
| `.env.example` | other | `SUPABASE_URL` | S19 |

### Tasks

None. Supabase fills no task of the contract: its checks need the local stack (Docker), so they run as their own CI steps (below). Projects may add an `update-types` script [S16].

| Task | Command | Sources |
|---|---|---|

### Machine

| CLI | Check | Level | Why |
|---|---|---|---|
| supabase | `npx supabase --version` | required | Runs init, migrations, the local stack, tests and type generation; a per-project dev dependency (`npm install supabase --save-dev`, Node.js 20+) run with npx [S3][S18] |
| docker | `docker version` | recommended | Container runtime for `supabase start`, `db reset`, `test db` and local type generation; Docker Desktop, OrbStack (recommended on macOS), Rancher Desktop, Podman or colima [S3][S36] |

### On edit

None. Supabase is not a formatter or linter; `supabase db lint` checks the running database, not a file [S13].

### CI

Use `supabase/setup-cli@v3` pinned to a commit SHA; without a `version` input it installs the version in the root lockfile, and it needs Node.js 20+ [S18]. The CLI relies on the Docker Engine API, so macOS and Windows runners need extra setup or the experimental native runtime (`supabase start --runtime native`, after enabling `[experimental] stack`) [S18][S30]. Run on pull requests: `supabase start`, `supabase test db`, `supabase db lint --fail-on error`, `supabase db advisors --fail-on error`, `supabase db diff --strict-coverage` and the types diff [S38][S13][S15][S17]. Deploy jobs need the `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_ID` secrets and `--yes` on hosted changes [S17][S4].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| SUPABASE-01 | Every migration that creates a table in an exposed schema (`public` included) enables RLS on it, even for public data, and revokes `anon`/`authenticated` grants before granting the minimum. | ci: supabase db advisors --fail-on error (0013_rls_disabled_in_public) | S1, S31, S15 |
| SUPABASE-02 | One policy per operation and role (no `for all`), each with a `to` clause; no `or auth.uid() is null` branch. | review | S1, S31 |
| SUPABASE-03 | Policies call auth helpers as `(select auth.uid())`, and every column a policy filters on is indexed. | ci: supabase db advisors (0003_auth_rls_initplan) | S1, S24, S14 |
| SUPABASE-04 | Never authorize on `user_metadata`; use `app_metadata` or tables. | ci: supabase db advisors --fail-on error (lint 0015) | S1, S14 |
| SUPABASE-05 | Functions default to `security invoker`; a `security definer` function sets `search_path = ''`, schema-qualifies every name and lives in an unexposed schema. | ci: supabase db advisors (0011_function_search_path_mutable) | S1, S33, S14 |
| SUPABASE-06 | Views over RLS tables are created `with (security_invoker = true)`. | ci: supabase db advisors --fail-on error (0010_security_definer_view) | S1, S14 |
| SUPABASE-07 | Client code uses only the publishable key; the secret key appears only in servers, Edge Functions and jobs, never under a public env prefix, in source control or in CI scripts. | review | S2, S19 |
| SUPABASE-08 | New code uses publishable/secret keys, not the legacy `anon`/`service_role` keys; Edge Functions read `SUPABASE_SECRET_KEYS`, not `SUPABASE_SERVICE_ROLE_KEY`. | review | S2, S26 |
| SUPABASE-09 | Server code verifies users with `getClaims()`, never `getSession()`; it creates a `createServerClient` per request and applies the cache headers `setAll` receives. | review | S19 |
| SUPABASE-10 | Every schema change is a file in `supabase/migrations/` made with `supabase migration new` or `supabase db diff -f`; never change the remote database directly. | review | S7, S8, S9 |
| SUPABASE-11 | Never edit or reset a deployed migration; roll forward with a new one. | review | S10 |
| SUPABASE-12 | Pass the generated `Database` type to `createClient<Database>()`; CI fails when regenerated types differ from the committed file. | ci: supabase gen types typescript + git diff --exit-code | S16, S17 |
| SUPABASE-13 | Every RLS policy has pgTAP tests in `supabase/tests/database/` for allowed and denied access (`42501`, zero rows). | test: supabase test db | S1, S11, S12 |
| SUPABASE-14 | Lint PL/pgSQL in CI with a failing exit code. | ci: supabase db lint --fail-on error | S13 |
| SUPABASE-15 | Target hosted projects with `--remote`, not the deprecated `--linked`, `--local`, `--project-ref` or `--db-url`; pass `--yes` only in CI, never without a human's approval, and never put `SUPABASE_YES` in a `.env` file. | review | S4, S34 |
| SUPABASE-16 | Serverless and edge Postgres connections use the transaction pooler (port 6543) with prepared statements off. | config: Postgres.js / Drizzle prepare: false | S23 |
| SUPABASE-17 | `supabase/functions/.env` and `.env` are git-ignored; production function secrets are set with `supabase secrets set`. | review | S26 |
| SUPABASE-18 | Chain `.select()` after `insert`/`upsert`/`update`/`delete` when the rows are used; use v2 auth methods (`signInWithPassword`, `signInWithOtp`, `signInWithOAuth`). | review | S22 |
| SUPABASE-19 | Run supabase-js 2.120 only on Node.js versions in Active LTS or Maintenance (not Node 20 or older). | review | S20 |
| SUPABASE-20 | SQL follows Supabase's style guide: snake_case, plural tables, singular columns, `<singular>_id` foreign keys, lowercase keywords, a comment on every table. | review | S32 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Row Level Security | https://supabase.com/docs/guides/database/postgres/row-level-security |
| S2 | official | API keys | https://supabase.com/docs/guides/api/api-keys |
| S3 | official | Supabase CLI (getting started) | https://supabase.com/docs/guides/local-development/cli/getting-started |
| S4 | official | Migrating to Supabase CLI v3 | https://supabase.com/docs/guides/local-development/cli/migrating-to-v3 |
| S5 | official | supabase init creates config.jsonc for new projects | https://supabase.com/changelog/supabase-cli-config-jsonc-default |
| S6 | official | CLI reference: supabase init | https://supabase.com/docs/reference/cli/supabase-init |
| S7 | official | CLI reference: supabase migration new | https://supabase.com/docs/reference/cli/supabase-migration-new |
| S8 | official | Local database migrations | https://supabase.com/docs/guides/local-development/overview |
| S9 | official | Deploy database migrations | https://supabase.com/docs/guides/deployment/database-migrations |
| S10 | official | Declarative database schemas | https://supabase.com/docs/guides/local-development/declarative-database-schemas |
| S11 | official | Testing your database | https://supabase.com/docs/guides/database/testing |
| S12 | official | CLI reference: supabase test db | https://supabase.com/docs/reference/cli/supabase-test-db |
| S13 | official | CLI reference: supabase db lint | https://supabase.com/docs/reference/cli/supabase-db-lint |
| S14 | official | Advisors | https://supabase.com/docs/guides/database/database-advisors |
| S15 | official | CLI reference: supabase db advisors | https://supabase.com/docs/reference/cli/supabase-db-advisors |
| S16 | official | Generating TypeScript types | https://supabase.com/docs/guides/api/rest/generating-types |
| S17 | official | Managing environments | https://supabase.com/docs/guides/deployment/managing-environments |
| S18 | maintainer | supabase/setup-cli README | https://github.com/supabase/setup-cli |
| S19 | official | Creating a Supabase client for SSR | https://supabase.com/docs/guides/auth/server-side/creating-a-client |
| S20 | maintainer | supabase-js README | https://github.com/supabase/supabase-js |
| S21 | maintainer | supabase-js releases | https://github.com/supabase/supabase-js/releases |
| S22 | official | Upgrade to supabase-js v2 | https://supabase.com/docs/reference/javascript/v1/upgrade-guide |
| S23 | official | Connect to your database | https://supabase.com/docs/guides/database/connecting-to-postgres |
| S24 | official | RLS performance and best practices | https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjwv |
| S25 | official | Edge Functions development tips | https://supabase.com/docs/guides/functions/development-tips |
| S26 | official | Edge Functions environment variables | https://supabase.com/docs/guides/functions/secrets |
| S27 | official | Testing your Edge Functions | https://supabase.com/docs/guides/functions/unit-test |
| S28 | official | Production checklist | https://supabase.com/docs/guides/deployment/going-into-prod |
| S29 | official | Securing your API | https://supabase.com/docs/guides/database/hardening-data-api |
| S30 | official | Docker and native runtimes | https://supabase.com/docs/guides/local-development/docker-and-native-runtimes |
| S31 | official | AI prompt: database create migration | https://supabase.com/docs/guides/getting-started/ai-prompts/database-create-migration |
| S32 | official | Postgres SQL style guide | https://supabase.com/docs/guides/getting-started/ai-prompts/code-format-sql |
| S33 | official | AI prompt: database functions | https://supabase.com/docs/guides/getting-started/ai-prompts/database-functions |
| S34 | official | Local and hosted projects | https://supabase.com/docs/guides/local-development/local-and-hosted-projects |
| S35 | official | Breaking change: Supabase CLI v3 | https://supabase.com/changelog/supabase-cli-v3 |
| S36 | official | Docker CLI reference: docker version | https://docs.docker.com/reference/cli/docker/version/ |
| S37 | maintainer | npm registry: supabase latest | https://registry.npmjs.org/supabase/latest |
| S38 | official | Testing overview | https://supabase.com/docs/guides/local-development/testing/overview |
