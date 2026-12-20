---
id: express
name: Express
packages: [express]
major: 5
researchedAt: 2026-12-20
status: draft
---

# Stack pack: Express 5

## Summary

Express is the minimal HTTP server framework for Node.js. An app is an ordered stack of middleware functions and routers that handle requests and write responses [S13]. This pack covers Express 5 (resolved 5.3.0, the latest release at research time [S6]). Express 5 is the ACTIVE line and needs Node.js 18 or higher; 4.x is in maintenance until its end of life on December 31, 2027 [S14][S16]. Express 5 forwards rejected promises to error middleware and uses a new route path syntax [S1].

## Project structure

- Keep building the app separate from starting it. `app.listen()` is a shortcut for `http.createServer(app)` plus `server.listen`, and it returns the `http.Server` [S10]. Export the configured `app` from `src/app.ts` (or `.js`) and call `listen` in `src/server.ts`. Tests then import the app without opening a port [S19]. The generator follows the same split with `app.js` and `bin/www` [S11].
- Split routes into modules with `express.Router()`. A router is a "mini-app": the module exports it and the app mounts it with `app.use('/birds', birds)` [S5]. Use `app.route(path)` to chain the methods of one path [S5].
- A router does not see its parent's route parameters unless it is created with `express.Router({ mergeParams: true })` [S5][S9].
- Middleware runs in the order it is added [S10][S13]. Order the app module like this: settings (`app.set`, `app.disable`), security and parsing middleware, routers, a 404 handler, then error handlers [S2][S4].
- Static files: `express.static(root)` serves a folder such as `public/` [S9]. The generator's layout (`routes/`, `views/`, `public/`) is "just one of many ways" to structure an app [S11].

## Naming

- Name route modules after the resource and mount them at its path, e.g. `routes/users.ts` mounted with `app.use('/users', users)` [S5][S11].
- Route parameter names must be valid JavaScript identifiers; quote other names, as in `:"user-name"` [S5].
- Name wildcards: `/*splat`, or `/{*splat}` to also match the root path. The value is an array of segments [S1][S5].
- Use the plural request helpers `req.acceptsCharsets()`, `req.acceptsEncodings()` and `req.acceptsLanguages()`. The singular forms are removed [S1].
- Do not keep the default session cookie name; use a generic one such as `sessionId` [S2].

## Testing

- Test HTTP behaviour with supertest. Express's own test suite uses `supertest` with `mocha` [S17]. `request(app)` accepts an `http.Server` or a function and binds an ephemeral port if the server is not listening, so tests never manage ports [S19].
- Chain `.expect(status)`, `.expect(field, value)` and `.expect(body)`, or `await` the request and assert on `response.status`, `response.headers` and `response.body` [S19]. `request.agent(app)` keeps cookies between requests, which is how to test sessions and login flows [S19].
- Test the error path: a handler that throws or rejects must reach the error middleware, which sets the status from `err.status` or `err.statusCode` [S4].
- When upgrading from Express 4, the migration guide says to run the automated tests first to see what fails [S1].
- Keep business logic out of handlers (see Conventions) so the project's test runner can unit-test it without Express.

## Linting and formatting

- Express has no official linter or formatter configuration. Its security guide recommends static analysis with ESLint, and `recheck` or `eslint-plugin-redos` to find regular expressions open to ReDoS [S2]. Use the project's general JavaScript or TypeScript setup.
- With TypeScript, the type-checked rule `@typescript-eslint/no-floating-promises` (in `recommended-type-checked`) reports promises that are not awaited, returned or caught [S20]. This matters because Express only sees a promise the handler returns; an unreturned chain without `.catch(next)` goes unhandled and can crash the process [S4].
- Express does not bundle types. Install `@types/express` and `@types/node` as dev dependencies, and type untyped middleware with its own `@types/*` package [S12]. Route paths written inline type `req.params`; separately defined handlers need `Request<{ userId: string }>` [S5].
- Run `node --trace-sync-io` in development or tests to find synchronous I/O in request paths; not in production [S3][S21].

## Security

- Use a supported version: only the latest release of each major line is supported [S14]. Express 5.3.0 fixed CVEs in `qs`, `proxy-addr` and `body-parser`; an invalid body-parser `limit` now throws at startup instead of silently disabling size checks [S6].
- Add Helmet: `app.use(helmet())` sets headers such as `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy`, and removes `X-Powered-By` [S2]. Without Helmet, call `app.disable('x-powered-by')`; the header is on by default [S2][S10].
- Replace the default 404 and error responses to reduce fingerprinting [S2]. Outside production, the default error handler sends `err.stack` as the body [S4].
- Use TLS for sensitive data; the docs recommend terminating it at Nginx [S2].
- Validate all input. Check a user-supplied URL's host against an allowlist before `res.redirect()` or `res.location()` [S2]. Use parameterized queries against SQL injection [S2].
- Body parsers default to `limit: "100kb"`, and `express.urlencoded` to `parameterLimit: 1000` and `extended: false` [S9][S1]. Only the first body parser that runs reads the body, so mount a route-specific parser with a higher limit before the global one [S13].
- Cookies: set `secure`, `httpOnly`, `domain`, `path` and `expires` [S2]. `express-session`'s default in-memory store is not for production. `cookie-session` puts the whole session in the client-visible cookie, so keep it small and non-sensitive [S2].
- Rate-limit logins by consecutive failures per user name and IP, and by total failures per IP, e.g. with `rate-limiter-flexible` [S2].
- `trust proxy` defaults to `false`. Behind proxies, set it to the hop count, the proxy addresses or a preset (`loopback`, `linklocal`, `uniquelocal`). Use `true` only if the last trusted proxy removes or overwrites `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto`; otherwise clients can spoof `req.ip`, `req.hostname` and `req.protocol` [S8][S10].
- `express.static` ignores dotfiles and hidden directories by default; allow them only where needed, e.g. a mount scoped to `/.well-known` with `dotfiles: "allow"` [S1].
- Scan dependencies with `npm audit` or `snyk test` [S2][S25].

## Performance pitfalls

- Run with `NODE_ENV=production`. It caches view templates and makes error messages less verbose; the docs report about a threefold improvement [S3][S10].
- Avoid synchronous functions in request paths; they are acceptable only at startup [S3].
- `console.log` and `console.error` can be synchronous. Use `debug` for debugging output and Pino for application logs [S3].
- Offload CPU-bound work (image processing, large payload parsing, cryptography) to a worker-thread pool such as `piscina` [S3].
- Compress with `compression()` middleware, or at the reverse proxy for high-traffic sites [S3].
- On Node.js 26.7.0 or later, stop work for disconnected clients by checking `req.signal` [S3].
- Do not handle `uncaughtException` to keep running, and do not use the deprecated `domain` module [S3].
- Keep processes stateless so they can be clustered; put sessions and shared state in a store such as Redis [S3].

## CI/CD and release

- Run the test suite and `npm audit` in CI [S1][S2]. `--audit-level` sets the minimum severity that fails the command [S25].
- Use the latest Node.js LTS [S3]. Deploy behind a reverse proxy or load balancer (Nginx, HAProxy) for TLS, caching, static files and compression [S2][S3].
- Restart on crash with an init system such as systemd (`Restart=always`, `Environment=NODE_ENV=production`), optionally with a process manager [S3].
- On `SIGTERM`, stop accepting connections with `server.close()`, let in-flight requests finish, close database connections, then exit. Expose liveness and readiness checks for the orchestrator [S7].
- In Express 5, `app.listen` passes start errors such as `EADDRINUSE` to its callback instead of throwing [S1][S10].
- Tracing: from `router` 2.3.0, Express 5 publishes the `node:diagnostics_channel` tracing channel `express.router.request` for every middleware and handler, usable for latency logs and OpenTelemetry spans. Make sure the lockfile resolves `router` 2.3.0 or later; Node.js 18.19 or later is required [S15].

## Conventions

- **Clean Architecture.** Express is the outer layer (frameworks and drivers, interface adapters). Routers and handlers in `src/routes/` (or `src/http/`) translate HTTP into calls on use cases in framework-free modules such as `src/domain/` or `src/services/`. Domain code never imports `express` or receives `req` and `res`. Dependencies point inward: routes, then use cases, then domain. Express supports this because a router is a self-contained mini-app that only needs mounting [S5].
- **Atomic Design.** Not applicable: Express renders no component tree. Server-rendered templates belong to the view or UI pack the project uses [S11].
- **Humble Object.** Handlers are the humble objects. They read `req.params`, `req.query` and `req.body`, call a use case, and map the result to `res.status(...).json(...)`. Errors propagate (Express 5 forwards rejected promises) to one error middleware that maps domain errors to status codes [S1][S4]. `src/server.ts` keeps `app.listen` and signal handling, so `src/app.ts` stays testable with supertest [S10][S19].

## Version notes

- **Requirements:** Node.js 18 or higher [S1][S14]. To run `.ts` files directly, Node.js 22.18.0 or higher (or 23.6.0 on the v23 line) and TypeScript 5.8 or higher [S12]; type stripping is stable from Node.js 24.12.0 and 25.2.0 and does not support enums, namespaces with runtime code or parameter properties [S22].
- **Upgrading from 4.x:** `npx codemod@latest @expressjs/v5-migration-recipe` runs all official codemods. Path syntax changes still need manual review [S1][S16].
- **Route syntax:** wildcards must be named (`/*splat`, `/{*splat}`). Optional `?` is replaced by braces (`/:file{.:ext}`). Regular-expression characters in string paths are gone; use an array of paths. Escape `()[]?+!` with `\` [S1][S5].
- **Async:** errors thrown in `async` handlers and rejected promises reach error middleware as if `next(err)` was called [S1][S4].
- **Removed:** `app.del()` (use `app.delete()`), `app.param(fn)`, `router.param(fn)`, `req.param(name)`, `res.json(obj, status)`, `res.jsonp(obj, status)`, `res.send(body, status)`, `res.send(status)` (use `res.sendStatus()`), `res.sendfile()` (use `res.sendFile()`), `res.redirect(url, status)` (now `res.redirect(status, url)`), the `'back'` redirect string (use `req.get('Referrer') || '/'`), the `hidden` and `from` options, and `express.static.mime` (use `mime-types`) [S1].
- **Changed:** `req.body` is `undefined` when unparsed; `req.query` is a read-only getter and the default `query parser` is `"simple"`; `req.host` keeps the port; `req.params` has a null prototype and omits unmatched parameters; `res.status()` throws outside 100–999; `res.vary()` throws without a field; `res.clearCookie` ignores `maxAge` and `expires`; `.js` is served as `text/javascript`; debug namespaces are now `router`, `router:layer` and `router:route` [S1][S10].
- **5.x releases:** 5.2.0 shipped a query-parser change that 5.2.1 fully reverted. 5.3.0 upgraded `qs`, `proxy-addr` and `body-parser` for CVEs. It also keeps existing `Content-Type` parameters in `res.send()` and stops quoting valid token filenames in `Content-Disposition`, so check tests that compare exact header bytes. The default error handler now logs the full error object [S6].

## Scaffold

### Generator

None. The documented generator, `npx express-generator` [S11], writes `express: '~4.17.1'` into the new `package.json` and defaults to the jade view engine [S18], so it creates an Express 4 app. Start from minimal files instead:

1. `npm init -y` writes `package.json` without the questionnaire [S23].
2. `npm install express@5.3.0` installs the resolved version (the `npm install name@version` form) [S24][S12].
3. TypeScript: `npm install --save-dev typescript @types/express @types/node`, with the Installing page's `tsconfig.json` (`"noEmit": true`, `"erasableSyntaxOnly": true`, `"verbatimModuleSyntax": true`, `"module": "nodenext"`) [S12]. The TypeScript pack owns that file.
4. `npm install supertest --save-dev` for HTTP tests [S19].
5. Write `src/app.ts`, which creates, configures and exports the app, and `src/server.ts`, which imports it and calls `app.listen` with an error-handling callback [S10][S12]. JavaScript projects use the same files with `.js`.

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `package.json` | config | `"express"` | S12, S24 |
| `src/app.ts` or `src/app.js` | other | `express()` | S10, S12 |
| `src/server.ts` or `src/server.js` | other | `.listen(` | S10, S1 |

### Tasks

| Task | Command | Sources |
|---|---|---|
| dev | `node --watch --env-file-if-exists=.env src/server.ts` | S21, S12 |

### Machine

None. Express needs only Node.js and npm (Node.js 18 or higher; 22.18.0 or higher to run `.ts` files directly) [S12].

### On edit

None. Express is not a formatter or linter.

### CI

Run CI on a Node.js LTS version that satisfies the requirements above [S3][S12]. Add `npm audit --audit-level=high` [S25]. Express itself needs no service container, browser or build artifact; when Node.js runs the TypeScript directly there is no build step, and `npx tsc` type-checks [S12].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| EXPRESS-01 | `src/app.*` creates, configures and exports the app without listening; only `src/server.*` calls `app.listen()`. Tests import the app. | review | S10, S11, S19 |
| EXPRESS-02 | Test routes, middleware order and error handlers through supertest `request(app)`, never against a fixed port; use `request.agent(app)` for cookie and session flows. | test: supertest request(app) | S17, S19 |
| EXPRESS-03 | Write route paths in Express 5 syntax: named wildcards (`/*splat`, `/{*splat}`), braces for optional segments, arrays instead of regular-expression characters, and escaped `()[]?+!`. | test: supertest route tests | S1, S5 |
| EXPRESS-04 | Do not use APIs removed in v5 (`app.del`, `req.param`, `res.sendfile`, `res.send(status)`, `res.json(obj, status)`, `res.redirect(url, status)`, `'back'` redirects, `express.static.mime`); upgrade v4 code with `npx codemod@latest @expressjs/v5-migration-recipe`. | review | S1 |
| EXPRESS-05 | Write handlers as `async` functions that await or return every promise; no manual async-error wrappers, and an unreturned promise chain ends in `.catch(next)`. | lint: typescript-eslint @typescript-eslint/no-floating-promises | S1, S4, S20 |
| EXPRESS-06 | Register a custom 404 handler and a four-argument `(err, req, res, next)` error handler after all routes; the error handler calls `next(err)` when `res.headersSent` and never sends `err.stack` to clients. | test: supertest error-path tests | S2, S4, S13 |
| EXPRESS-07 | Apply `helmet()` before the routers; without Helmet, call `app.disable('x-powered-by')`. | test: supertest header assertions | S2, S10 |
| EXPRESS-08 | Check the host of any user-supplied URL against an allowlist before `res.redirect()` or `res.location()`. | review | S2 |
| EXPRESS-09 | Set `trust proxy` to the deployment's hop count, proxy addresses or preset names; use `true` only when the last proxy overwrites the `X-Forwarded-*` headers. | config: app.set('trust proxy') | S8, S10 |
| EXPRESS-10 | Keep body-parser defaults (`limit: "100kb"`, `parameterLimit: 1000`, `extended: false`); raise a limit only on the route that needs it, mounted before the global parser. | review | S1, S9, S13 |
| EXPRESS-11 | Treat `req.body` as possibly `undefined` and never assign to `req.query`; mount a body parser before routes that read the body. | test: supertest request tests | S1, S9 |
| EXPRESS-12 | Session cookies use a non-default name with `secure`, `httpOnly`, `domain`, `path` and `expires` set; `express-session` uses an external store in production. | review | S2 |
| EXPRESS-13 | Rate-limit authentication endpoints by failed attempts per user name and IP and per IP, e.g. with `rate-limiter-flexible`. | review | S2 |
| EXPRESS-14 | Regular expressions applied to request input are checked for ReDoS. | lint: eslint-plugin-redos | S2 |
| EXPRESS-15 | Production runs with `NODE_ENV=production`. | config: NODE_ENV=production | S3, S10 |
| EXPRESS-16 | No synchronous I/O and no `console.log` logging in request paths; use async APIs, `debug` and a logger such as Pino. | test: node --trace-sync-io | S3, S21 |
| EXPRESS-17 | Never register `process.on('uncaughtException')` to keep serving, and never use `domain`; crash and let systemd or a process manager restart the app. | review | S3 |
| EXPRESS-18 | On `SIGTERM`, call `server.close()` and close database connections; expose liveness and readiness endpoints. | review | S7 |
| EXPRESS-19 | Handle server start errors such as `EADDRINUSE` in the `app.listen` callback's error argument. | review | S1, S10 |
| EXPRESS-20 | CI runs `npm audit --audit-level=high`, and the app stays on the latest Express 5 release, the only supported 5.x version. | ci: npm audit --audit-level=high | S2, S14, S25 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | Upgrade to Express v5 | https://expressjs.com/en/guide/migrating-5/ |
| S2 | official | Production Best Practices: Security | https://expressjs.com/en/advanced/best-practice-security/ |
| S3 | official | Production best practices: performance and reliability | https://expressjs.com/en/advanced/best-practice-performance/ |
| S4 | official | Error Handling | https://expressjs.com/en/guide/error-handling/ |
| S5 | official | Routing | https://expressjs.com/en/guide/routing/ |
| S6 | official | Releases · expressjs/express | https://github.com/expressjs/express/releases |
| S7 | official | Health Checks and Graceful Shutdown | https://expressjs.com/en/advanced/healthcheck-graceful-shutdown/ |
| S8 | official | Express behind proxies | https://expressjs.com/en/guide/behind-proxies/ |
| S9 | official | Express Object (5.x API) | https://expressjs.com/en/5x/api/express/ |
| S10 | official | Application Object (5.x API) | https://expressjs.com/en/5x/api/application |
| S11 | official | Express application generator | https://expressjs.com/en/starter/generator/ |
| S12 | official | Installing | https://expressjs.com/en/starter/installing/ |
| S13 | official | Using middleware | https://expressjs.com/en/guide/using-middleware/ |
| S14 | official | Version Support | https://expressjs.com/en/support/ |
| S15 | official | Express is now observable by design | https://expressjs.com/en/blog/2026-11-17-express-tracing-channels/ |
| S16 | official | Express 4.x End-of-Life: Timeline and Migration | https://expressjs.com/en/blog/express-4-end-of-life/ |
| S17 | maintainer | express package.json (Express's own test setup) | https://raw.githubusercontent.com/expressjs/express/master/package.json |
| S18 | maintainer | express-generator CLI source (bin/express-cli.js) | https://raw.githubusercontent.com/expressjs/generator/master/bin/express-cli.js |
| S19 | community | supertest README | https://github.com/ladjs/supertest |
| S20 | community | typescript-eslint: no-floating-promises | https://typescript-eslint.io/rules/no-floating-promises/ |
| S21 | official | Node.js documentation: Command-line API | https://nodejs.org/api/cli.html |
| S22 | official | Node.js documentation: Modules: TypeScript | https://nodejs.org/api/typescript.html |
| S23 | official | npm CLI docs: npm init | https://raw.githubusercontent.com/npm/cli/latest/docs/lib/content/commands/npm-init.md |
| S24 | official | npm CLI docs: npm install | https://raw.githubusercontent.com/npm/cli/latest/docs/lib/content/commands/npm-install.md |
| S25 | official | npm CLI docs: npm audit | https://raw.githubusercontent.com/npm/cli/latest/docs/lib/content/commands/npm-audit.md |
