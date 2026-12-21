---
id: cloudflare-r2
name: Cloudflare R2
packages: [wrangler]
major: 4
researchedAt: 2026-12-21
status: draft
---

# Stack pack: Cloudflare R2 4

## Summary

Cloudflare R2 is S3-compatible object storage with no egress fees [S22]. Projects use it to store files and serve downloads or release artifacts. Code reaches it in three ways: a Workers binding, the S3 API (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, region `auto`), or Wrangler [S15, S23, S24]. This pack covers Wrangler 4 (4.176.0, released 2026-12-17), the CLI that creates and configures buckets, binds them to Workers and simulates them locally [S7, S9, S26, S40].

## Project structure

- **Wrangler is a devDependency.** "Wrangler is installed locally into each of your projects". Run it with `npx wrangler` [S10].
- **`wrangler.jsonc`** (only if a Worker binds the bucket). Cloudflare recommends it "for new projects", and some newer features need a JSON config. Start it with `"$schema": "./node_modules/wrangler/config-schema.json"` [S9]. Each `r2_buckets` entry has `binding` and `bucket_name`, and optionally `jurisdiction`, `remote` and `preview_bucket_name` [S9, S21].
- **`.wrangler/state`** holds the local simulation of bindings. Delete it to reset; git-ignore it [S27].
- **Bucket settings as files.** `wrangler r2 bucket cors set`, `lifecycle set` and `lock set` each take a `--file` [S7]. Keep those JSON files in the repository, for example under `infra/r2/`. Lifecycle `set` "replaces the bucket's full lifecycle configuration", so each file holds every rule [S19].

## Naming

- A binding name is a valid JavaScript identifier (`MY_BUCKET`) [S24].
- Object keys can be up to 1,024 bytes. Metadata can be up to 8,192 bytes [S14].
- In CI, Wrangler reads `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. `CF_API_TOKEN`, `CF_ACCOUNT_ID` and the other `CF_*` names are deprecated [S11].
- S3 tools read `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_ENDPOINT_URL` [S39].
- Jurisdiction values are `eu`, `fedramp` and `us`. Location hints are `wnam`, `enam`, `weur`, `eeur`, `apac` and `oc` [S21].

## Testing

- **Workers using a binding:** test them with `@cloudflare/vitest-plugin`, installed with `npm i -D vitest @cloudflare/vitest-plugin`. It supports Vitest `^4.1.0 || ^5.0.0` and needs compatibility date `2022-10-31` or later. Configure it with `cloudflareTest({ wrangler: { configPath: "./wrangler.jsonc" } })` in `vitest.config.ts` [S29]. It runs tests inside the Workers runtime with "isolated per-test-file storage". R2 is "Simulated locally" [S28]. Run `wrangler types` to generate the `Env` type [S29].
- **`@cloudflare/vitest-pool-workers`** is replaced by `@cloudflare/vitest-plugin`. Migrate with `npx @cloudflare/codemods vitest:pool-workers-to-vitest-plugin` [S30].
- **Local runs:** `wrangler dev` uses local storage by default. Seed it with `npx wrangler r2 object put <BUCKET>/<KEY> --file=<PATH_TO_FILE> --local` [S24, S27]. `"remote": true` sends a binding's calls to the deployed bucket [S26].
- **S3 code:** a local S3-compatible endpoint with path-style addressing serves local buckets. Its presigned URLs work only for local buckets [S6]. `local_dev.experimental_s3_credentials` needs Wrangler 4.115.0 or later [S9].

## Linting and formatting

R2 has no linter or formatter. `$schema` validates `wrangler.jsonc` in editors [S9], and `wrangler types` lets TypeScript check binding use [S29].

## Security

- **Public access:** "Public access through `r2.dev` subdomains is rate-limited and should only be used for development purposes." On `r2.dev`, WAF custom rules, caching, access controls and Bot Management are not available. Production uses a custom domain, which "must have been added as a zone in the same account as the R2 bucket". A CNAME to `r2.dev` is an "unsupported access path" [S1]. Connect a domain with `wrangler r2 bucket domain add <BUCKET> --domain <DOMAIN> --zone-id <ZONE-ID> --min-tls 1.2`. Without `--min-tls`, the minimum is 1.0. Turn off the dev URL with `wrangler r2 bucket dev-url disable <BUCKET>` [S7]. "Disable public access to your `r2.dev` subdomain when using products like WAF or Cloudflare Access" [S1].
- **Tokens:** Admin Read & Write can create and delete buckets and edit their configuration. Only with Object Read & Write or Object Read only "you can scope your token to a set of buckets" [S3]. Account API tokens are tied to the account, not a person. Cloudflare calls them "ideal for scenarios like CI/CD" [S3, S4].
- **Object-level tokens work only through the S3 API.** The R2 page says Object-level permissions "are only supported by the S3-compatible API", "not the Cloudflare REST API" [S3]. Wrangler's `r2 object put` calls the REST endpoint `/accounts/…/r2/buckets/…/objects/…` [S33, S36]. The REST reference lists `Workers R2 Storage Bucket Item Write` as accepted [S33]. A reported Wrangler 4 upload with an Object Read & Write token still got `403`, and it worked only with Admin Read & Write [S36]. Follow the R2 page: CI uploads with a bucket-scoped Object Read & Write Account API token go through the S3 API. With rclone, an Object-level token needs `no_check_bucket = true` [S34]. The Secret Access Key is shown only once [S3].
- **Short-lived access:** temporary credentials are "bound to exactly one bucket". They can be limited to prefixes or objects and cannot exceed the permissions of the parent token [S35]. Presigned URLs last 1 second to 7 days and cover `GET`, `HEAD`, `PUT` and `DELETE`. "Treat presigned URLs as bearer tokens." They work on the S3 domain and "cannot be used with custom domains". Sign `ContentType` for uploads [S6]. Browser use needs a CORS policy [S5].
- **Workers exposing a bucket** must add authorization. Otherwise "your bucket is publicly exposed and its contents can be accessed and modified". Store the key with `npx wrangler secret put AUTH_KEY_SECRET` [S24].
- **Protected content behind a cache:** WAF and Access rules "are not part of the cache key". Set `Cache-Control: private` or `no-store` on protected objects [S1].
- **Bucket locks** "prevent the deletion and overwriting of objects", including "overwrites, deletes, completing uploads that started earlier, and removal by lifecycle rules". A blocked write returns `409 ObjectLockedByBucketPolicy`. Locks "take precedence over lifecycle rules" [S2]. A lock on a prefix holding an update feed that every release overwrites, such as electron-builder's `latest.yml` [S43], blocks the release. Lock only immutable, versioned prefixes, for example `wrangler r2 bucket lock add <BUCKET> <NAME> <PREFIX> --retention-days 365` [S7].

## Performance pitfalls

- **Edge cache and overwrites.** On a custom domain, an overwritten object "will continue to be served to clients until the cache TTL expires… or the cache is purged". 404s are cached too [S18]. DMG, EXE, ZIP, JS and CSS are cached by default; YML, JSON and HTML are not. `Cache-Control` `no-cache`, `no-store`, `private` or `max-age=0` prevents caching [S41]. Purge by URL after an overwrite [S42]. Caching does not affect bindings or the S3 API [S18].
- **Writes to one key:** "1 per second"; faster writes return `429` [S14]. The last writer wins [S18]. Use `onlyIf` (Workers) or `If-None-Match` (S3) for conditional writes [S15, S25].
- **Upload size:** Wrangler uploads files "up to 315 MB" and "one object at a time". A single PUT handles up to 5 GiB, and multipart up to 5 TiB (5 MiB–5 GiB parts) [S13, S14]. "For large files or bulk uploads, use rclone or another S3-compatible tool", for example `--s3-upload-cutoff=100M --s3-chunk-size=100M` [S13, S34]. Incomplete multipart uploads are aborted after 7 days by default [S19].
- **REST API rate limit:** 1,200 requests per five minutes for the account. This covers Wrangler object commands [S14, S33].
- **`list()`** returns at most 1,000 keys. Loop while `truncated` is true, passing `cursor` [S25]. With S3, use `ListObjectsV2` [S15].
- **Infrequent Access** has a 30-day minimum storage duration and retrieval fees [S20]. Standard storage rises to $0.0185/GB-month in 2027 [S22].

## CI/CD and release

- **Upload with S3 tools:** set the endpoint to `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (a jurisdiction bucket uses `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`) and the region to `auto` [S16, S21]. rclone needs v1.59+ with `provider = Cloudflare`: `rclone copy <FILE> r2:<BUCKET>/` [S34]. With the aws CLI, pass `--endpoint-url` [S16]. Set `Content-Type` and `Cache-Control` on PutObject [S15].
- **Wrangler in CI** (Worker deploys or bucket admin) uses `cloudflare/wrangler-action@v4` with `apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}` and `accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}`. Keep the token "scoped down as much as possible" [S31, S32]. `wranglerVersion` pins the version [S32]. Pass `--remote` to object commands [S8].
- **Release layout:** give installers versioned keys and lock that prefix. The update feed lives outside the lock, with a short `Cache-Control` [S2, S18, S41].
- **Setup by a developer:** `npx wrangler login`, then `npx wrangler r2 bucket create <NAME>`. Add `--jurisdiction eu` where needed; it "cannot be changed" later [S21, S23].

## Conventions

- **Clean Architecture:** R2 is infrastructure. Put storage behind a port (for example `ObjectStore` with `put`, `get`, `delete` and `list`). Write one adapter over the `R2Bucket` binding and one over `@aws-sdk/client-s3` [S17, S25]. Domain and use-case code never touches `env.MY_BUCKET`, the S3 client or `CLOUDFLARE_*` variables.
- **Atomic Design:** not applicable. R2 stores bytes and has no UI components.
- **Humble Object:** a Worker's `fetch` stays thin. It checks authorization, maps method and key, calls a service, and maps the result with `writeHttpMetadata` and `httpEtag` [S24, S25]. Key naming, versioning and authorization live in plain functions with unit tests. Upload scripts are thin wrappers around an S3 tool.

## Version notes

- **Wrangler 4:** "All commands now run in local mode by default". `wrangler r2 object get|put|delete` need `--remote` to reach the real bucket. Node.js 16 and 18 users must upgrade. `wrangler publish`, `wrangler version`, `getBindingsProxy()` and `node_compat` were removed [S8].
- **4.176.0:** `engines` is `node >=22.19.0` [S12]. Its release notes have no R2 changes [S40]. Bindings take `remote`, and `local_dev.experimental_s3_credentials` needs 4.115.0 or later. `preview_bucket_name` is needed only for `wrangler dev --remote` without remote bindings [S9].
- **`cf` CLI (beta since 2026-09-28):** the R2 docs say "Use `cf` for new projects", while existing projects keep their CLI [S23]. `cf` "is in beta. Commands, configuration, and Build Output can change", and it runs resource commands in a Wrangler project without migrating [S38]. It keeps its own login [S37].
- **S3 API gaps:** ACLs, object tagging, versioning and S3 Object Lock are not implemented. Use bucket locks instead [S2, S15]. In Workers, the AWS SDK needs `nodejs_compat`. Without the `@aws-sdk/xml-builder` alias, XML operations may fail with `DOMParser is not defined` [S17]. Bindings "cannot generate presigned URLs"; use `aws4fetch` [S6].

## Scaffold

### Generator

None. R2 is added to an existing app: `npm i -D wrangler@4` [S8, S10]. A developer with account access then runs `npx wrangler login` and `npx wrangler r2 bucket create <NAME>` (with `--location` or `--jurisdiction` if needed) [S7, S23]. Cloud resources are never created by the scaffold. A Worker that binds the bucket adds `wrangler.jsonc` with `$schema` and `r2_buckets` [S9].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | other | `"wrangler"` | S8, S10 |
| `.gitignore` | other | `.wrangler` | S27 |

### Tasks

None. R2 fills no contract task; Workers tests run through the test runner's own task [S29].

| Task | Command | Sources |
|---|---|---|

### Machine

None. Wrangler runs from the project's devDependencies (`npx wrangler --version`) [S10].

| CLI | Check | Level | Why |
|---|---|---|---|

### On edit

None. R2 has no formatter or linter.

| Files | Command | Reports |
|---|---|---|

### CI

Node.js 22.19 or later for Wrangler [S12]. Uploads need CI secrets for a bucket-scoped Object Read & Write Account API token (Access Key ID and Secret Access Key), the account ID for the endpoint, and an S3 tool such as rclone v1.59+ [S3, S4, S34]. Jobs that run Wrangler need `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `cloudflare/wrangler-action@v4` [S31, S32].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| CLOUDFLARER2-01 | Production traffic uses a custom domain on a zone in the bucket's account, never `r2.dev` or a CNAME to it. Disable the dev URL (`wrangler r2 bucket dev-url disable`) once the domain is active, and always when WAF or Access protects it. | review | S1, S7, S14 |
| CLOUDFLARER2-02 | Set `--min-tls` explicitly (1.2 or higher) when connecting a custom domain. The default is 1.0. | review | S7 |
| CLOUDFLARER2-03 | CI uploads use an Account API token with Object Read & Write scoped to the one bucket, through the S3 API (rclone with `no_check_bucket = true`, or `--endpoint-url`). Never use an Admin token or a user token in CI. | review | S3, S4, S33, S34 |
| CLOUDFLARER2-04 | Wrangler `r2 object get/put/delete` aimed at a real bucket always passes `--remote`. Wrangler 4 otherwise writes to `.wrangler/state`. | review | S8, S13 |
| CLOUDFLARER2-05 | Tokens and S3 keys live only in CI secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`). Never commit them, and don't use the deprecated `CF_*` names. | review | S11, S31, S39 |
| CLOUDFLARER2-06 | Bucket lock rules cover only prefixes of immutable, versioned objects. Files every release overwrites (an update feed such as `latest.yml`) sit outside every locked prefix. | review | S2, S7, S43 |
| CLOUDFLARER2-07 | Give release artifacts and other cacheable files unique versioned keys; never overwrite them in place. | review | S14, S18, S41 |
| CLOUDFLARER2-08 | Objects overwritten under a fixed key get `Cache-Control: no-cache` (or `max-age=0`), via `--cache-control` or PutObject. Purge their URL after upload. | review | S7, S15, S18, S41, S42 |
| CLOUDFLARER2-09 | Every upload sets the content type (`--content-type` or PutObject `Content-Type`), and downloads set a content disposition. Workers return stored metadata with `writeHttpMetadata`. | review | S7, S15, S25 |
| CLOUDFLARER2-10 | Files over 315 MB or bulk uploads go through rclone or an S3 SDK with multipart, not `wrangler r2 object put`. | review | S13, S14 |
| CLOUDFLARER2-11 | A Worker exposing a bucket rejects unauthorized PUT and DELETE (and GET of private keys). Its secret is set with `wrangler secret put`. | test: `@cloudflare/vitest-plugin` test of the rejected requests | S24, S28, S29 |
| CLOUDFLARER2-12 | Presigned URLs are created server-side with the shortest expiry that works (max 7 days) and a signed `ContentType` for uploads. Browser use needs a CORS policy listing exact origins. | review | S5, S6 |
| CLOUDFLARER2-13 | S3 clients use `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (or the jurisdiction endpoint) with region `auto`. Bindings to jurisdiction buckets set `jurisdiction`. | review | S15, S16, S21 |
| CLOUDFLARER2-14 | Choose the jurisdiction or location hint at `wrangler r2 bucket create`. Neither can be changed later. | review | S7, S21 |
| CLOUDFLARER2-15 | CORS, lifecycle and lock settings live in versioned JSON files applied with `wrangler r2 bucket … set --file`. Each file lists every rule, because lifecycle `set` replaces the whole configuration. | review | S5, S7, S19 |
| CLOUDFLARER2-16 | Wrangler is a devDependency on major 4 (`npm i -D wrangler@4`) run with `npx wrangler`, on Node.js 22.19 or later. | config: package.json devDependencies "wrangler" | S8, S10, S12 |
| CLOUDFLARER2-17 | `wrangler.jsonc` starts with `"$schema": "./node_modules/wrangler/config-schema.json"`. Use `"remote": true` on an R2 binding only on purpose, since it writes to the real bucket. | config: wrangler.jsonc "$schema" | S9, S26 |
| CLOUDFLARER2-18 | `.gitignore` lists `.wrangler`. | config: .gitignore entry `.wrangler` | S27 |
| CLOUDFLARER2-19 | Code that lists objects loops on `truncated`/`cursor` (Workers) or uses `ListObjectsV2` (S3). Concurrent writers to one key use conditional writes. | review | S14, S15, S25 |
| CLOUDFLARER2-20 | Test Workers that use R2 with `@cloudflare/vitest-plugin` against simulated bindings, never the real bucket. Run `wrangler types` for `Env`. | test: `@cloudflare/vitest-plugin` | S28, S29, S30 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Public buckets | https://developers.cloudflare.com/r2/buckets/public-buckets/ |
| S2 | official | Bucket locks | https://developers.cloudflare.com/r2/buckets/bucket-locks/ |
| S3 | official | R2 Authentication (API tokens) | https://developers.cloudflare.com/r2/api/tokens/ |
| S4 | official | Account API tokens | https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/ |
| S5 | official | Configure CORS | https://developers.cloudflare.com/r2/buckets/cors/ |
| S6 | official | Presigned URLs | https://developers.cloudflare.com/r2/api/s3/presigned-urls/ |
| S7 | official | Wrangler commands: R2 | https://developers.cloudflare.com/workers/wrangler/commands/r2/ |
| S8 | official | Migrate from Wrangler v3 to v4 | https://developers.cloudflare.com/workers/wrangler/migration/update-v3-to-v4/ |
| S9 | official | Wrangler configuration | https://developers.cloudflare.com/workers/wrangler/configuration/ |
| S10 | official | Install/Update Wrangler | https://developers.cloudflare.com/workers/wrangler/install-and-update/ |
| S11 | official | Wrangler system environment variables | https://developers.cloudflare.com/workers/wrangler/system-environment-variables/ |
| S12 | official | wrangler 4.176.0 package metadata (npm registry) | https://registry.npmjs.org/wrangler/4.176.0 |
| S13 | official | Upload objects | https://developers.cloudflare.com/r2/objects/upload-objects/ |
| S14 | official | R2 limits | https://developers.cloudflare.com/r2/platform/limits/ |
| S15 | official | S3 API compatibility | https://developers.cloudflare.com/r2/api/s3/api/ |
| S16 | official | aws CLI with R2 | https://developers.cloudflare.com/r2/examples/aws/aws-cli/ |
| S17 | official | aws-sdk-js-v3 with R2 | https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/ |
| S18 | official | Consistency model | https://developers.cloudflare.com/r2/reference/consistency/ |
| S19 | official | Object lifecycles | https://developers.cloudflare.com/r2/buckets/object-lifecycles/ |
| S20 | official | Storage classes | https://developers.cloudflare.com/r2/buckets/storage-classes/ |
| S21 | official | Data location | https://developers.cloudflare.com/r2/reference/data-location/ |
| S22 | official | R2 pricing | https://developers.cloudflare.com/r2/pricing/ |
| S23 | official | R2 get started: CLI | https://developers.cloudflare.com/r2/get-started/cli/ |
| S24 | official | Use R2 from Workers | https://developers.cloudflare.com/r2/api/workers/workers-api-usage/ |
| S25 | official | R2 Workers API reference | https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ |
| S26 | official | Workers local development | https://developers.cloudflare.com/workers/development-testing/ |
| S27 | official | Adding local data | https://developers.cloudflare.com/workers/local-development/local-data/ |
| S28 | official | Vitest integration | https://developers.cloudflare.com/workers/testing/vitest-integration/ |
| S29 | official | Write your first test | https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/ |
| S30 | official | Migrate to Vitest plugin | https://developers.cloudflare.com/workers/testing/vitest-integration/migration-guides/migrate-to-vitest-plugin/ |
| S31 | official | Workers CI/CD: GitHub Actions | https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/ |
| S32 | maintainer | cloudflare/wrangler-action README | https://github.com/cloudflare/wrangler-action |
| S33 | official | Cloudflare API: Upload Object | https://developers.cloudflare.com/api/r2/objects/methods/put/ |
| S34 | official | Rclone with R2 | https://developers.cloudflare.com/r2/examples/rclone/ |
| S35 | official | Temporary credentials | https://developers.cloudflare.com/r2/api/s3/temporary-credentials/ |
| S36 | community | workers-sdk issue #9235: Object Read/Write API tokens can't upload to R2 | https://github.com/cloudflare/workers-sdk/issues/9235 |
| S37 | official | cf: Get started | https://developers.cloudflare.com/cf/get-started/ |
| S38 | official | Cloudflare CLI is now in beta (changelog) | https://developers.cloudflare.com/changelog/post/2026-09-28-cloudflare-cli-beta/ |
| S39 | maintainer | Configuring environment variables for the AWS CLI | https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-envvars.html |
| S40 | official | wrangler@4.176.0 release notes | https://github.com/cloudflare/workers-sdk/releases/tag/wrangler%404.176.0 |
| S41 | official | Default cache behavior | https://developers.cloudflare.com/cache/concepts/default-cache-behavior/ |
| S42 | official | Purge cache | https://developers.cloudflare.com/cache/how-to/purge-cache/ |
| S43 | maintainer | electron-builder: publish | https://www.electron.build/docs/publish |
