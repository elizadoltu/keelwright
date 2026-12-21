---
id: electron-builder
name: electron-builder and electron-updater
packages: [electron-builder, electron-updater]
major: 26
researchedAt: 2026-12-21
status: draft
---

# Stack pack: electron-builder and electron-updater 26

## Summary

electron-builder packages an Electron app into signed installers for macOS, Windows and Linux and publishes them with update metadata. electron-updater is the runtime module that reads that metadata and installs updates [S1, S8]. This pack covers electron-builder 26 (26.18.0 is `latest`; v27 is still alpha on `next`) with electron-updater 6.8.x [S37, S38]. Pages are the versioned `/v26/` docs.

## Project structure

- **One config file at the root.** The default is `electron-builder.yml`. JSON, JSON5, TOML and JS/TS (an object or a function) also work, as does the `build` key in `package.json` [S2, S5]. Don't name a JS config `electron-builder.js`: it clashes with the package name [S2]. `electron-builder.env` is read by the CLI only [S2].
- **`build/`** is `directories.buildResources` and is not packed into the app [S7]. It holds `icon.png` (1024×1024 recommended) or `icon.icns`/`icon.ico`, `icons/NxN.png` for Linux, `entitlements.mac.plist`, `entitlements.mac.inherit.plist` and `installer.nsh` [S16, S18, S30].
- **`dist/`** is `directories.output`, where installers and `latest*.yml` land [S7, S8].
- **App directory:** `directories.app` defaults to `app`, `www` or the project root [S7]. The two-`package.json` layout has been optional since v8 [S29]. With a bundler such as electron-vite, `main` points at the bundled output (`./out/main/index.js`) and `files` excludes sources and tool configs [S43, S44].
- **Contents:** `files` default to `**/*` of the app directory minus a fixed ignore list. Dev dependencies are never copied [S3]. `extraResources` land in `resources/` (`Contents/Resources` on macOS), read via `process.resourcesPath`. `asarUnpack` files land in `app.asar.unpacked/` [S3].
- **Hooks** (`afterPack`, `afterSign`, …) are modules, e.g. `scripts/afterPack.js`, or functions in a JS/TS config [S27].
- **`dev-app-update.yml`** at the root mirrors `publish` for testing the updater unpackaged. Exclude it from `files` [S8, S44].

## Naming

- `appId` is reverse-DNS. The default `com.electron.${name}` exists, but "it is strongly recommended that an explicit ID is set" [S2]. macOS helper bundle IDs derive from it [S16].
- `productName` falls back to `name` [S2]. `artifactName` defaults to `${productName}-${version}.${ext}`; NSIS to `${productName} Setup ${version}.${ext}` [S2, S18]. Macros: `${name}`, `${version}`, `${arch}`, `${os}`, `${platform}`, `${channel}`, `${env.NAME}` [S4].
- Release tags are `v` plus `package.json` `version` (`v1.2.0`) [S10].
- Channels come from the version suffix: `1.3.2` → latest, `1.3.2-beta` → beta, `1.3.2-alpha` → alpha [S11]. Metadata files are `latest.yml`, `latest-mac.yml` and `latest-linux.yml` [S8].

## Testing

- **Quick package check:** `electron-builder --dir` builds the unpacked app without installers [S5]. `DEBUG=electron-builder` logs the build [S1, S28].
- **Updater UI in development:** put `dev-app-update.yml` at the root and set `autoUpdater.forceDevUpdateConfig = true` [S8, S9]. The docs prefer testing an installed build [S8].
- **Real update flow:** publish to a local Minio bucket (`electron-builder --publish always --config.publish.provider=s3 --config.publish.endpoint=http://localhost:9000 --config.publish.bucket=test-bucket`), install an older build, bump `version` and launch [S31]. Logs: `~/Library/Logs/{app}/main.log`, `%AppData%\Roaming\{app}\log.log`, `~/.config/{app}/log.log` [S31].
- **Fuses:** check the packaged app with `npx @electron/fuses read --app /Applications/Foo.app` [S25, S40].
- **Unit tests** cover the update policy behind a thin adapter (see Conventions). electron-builder has no test API; the `electronuserland/builder:wine-chrome` image runs Electron headless [S23].

## Linting and formatting

electron-builder ships no linter or formatter for its config. JS/TS configs get type checking from the `Configuration` type in the API reference [S2, S6]. Exclude lint and formatter configs from `files` so they aren't packaged [S43, S44].

## Security

- **Sign everything you ship.** macOS updates need a signed app [S8, S39]. Without a certificate, macOS signing is skipped silently, with no ad-hoc signature [S13]. `forceCodeSigning: true` fails the build instead [S12, S28].
- **macOS:** use a Developer ID Application certificate for direct downloads [S12]. Notarization needs `hardenedRuntime: true` (the default) and `mac.notarize: true`. Credentials come from environment variables: `APPLE_API_KEY` (base64 `.p8`), `APPLE_API_KEY_ID`, `APPLE_API_ISSUER` (recommended for CI), or `APPLE_ID`/`APPLE_APP_SPECIFIC_PASSWORD`/`APPLE_TEAM_ID`. Stapling is automatic [S15, S16]. The entitlements file needs `com.apple.security.cs.allow-jit` and `com.apple.security.cs.allow-unsigned-executable-memory` [S15].
- **Windows:** since June 2023 Microsoft requires EV certificates on hardware. Azure Artifact (Trusted) Signing is cheapest and removes SmartScreen warnings [S39]. Use `win.azureSignOptions` (`publisherName` must equal the certificate CN; `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`) or `win.signtoolOptions`, never both [S14, S17].
- **Secrets:** certificates go in `CSC_LINK`/`CSC_KEY_PASSWORD` (`WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD`) as base64 from CI secrets [S12]. Windows truncates values over 8,192 characters [S12, S24]. Publishing tokens are environment variables; "Never specify it in the configuration files" [S10].
- **Update integrity:** electron-updater validates code signatures on macOS and Windows [S8]. Keep `win.verifyUpdateCodeSignature` at `true` [S17]. Set `autoUpdater.disableWebInstaller = true` unless you ship `nsis-web`: "Web installer files might not have signature verification" [S9]. The private GitHub provider puts `GH_TOKEN` on the user's machine and is "only for very special cases" [S8].
- **Fuses and ASAR:** `electronFuses` flips fuses after packing and before signing [S25, S26]. ASAR integrity validation needs both `EnableEmbeddedAsarIntegrityValidation` and `OnlyLoadAppFromAsar` [S41]. electron-builder writes the hash unless `disableAsarIntegrity` is set [S6]. `runAsNode` and `nodeCliInspect` can execute commands on the device [S42].
- **Leaks:** exclude `.env`, `.env.*` and `.npmrc` in `files` [S43, S44]. Keep `disableDefaultIgnoredFiles: false` [S3]. S3 publishing defaults to `acl: public-read` [S10].
- 26.18.0 validates cached update filenames and enforces path boundaries for ASAR and mapped files; stay on the latest 26.x [S33].

## Performance pitfalls

- **Native modules** compile only on their target platform unless they ship prebuilds [S23]. "Module did not self-register" means a `.node` file is inside the ASAR; add `**/*.node` to `asarUnpack` [S28]. `npmRebuild` (default `true`) rebuilds for Electron [S2]. A bundled app without native modules may set `npmRebuild: false`, as electron-vite's template does [S44].
- **Update size:** NSIS `differentialPackage` (default `true`) enables blockmap downloads; 26.17 added `"store-asar"` for proportional differentials [S18, S34]. AppImage embeds its blockmap [S20].
- **Universal macOS** builds download both Electron binaries and merge them with `lipo`. Build each arch natively when you can [S16].
- **GitHub rate limits:** the private provider uses the API (5,000 requests per hour, up to 3 per check) [S8].
- **Caches:** cache `~/.cache/electron` and `~/.cache/electron-builder` (`ELECTRON_CACHE`, `ELECTRON_BUILDER_CACHE`) in CI [S23, S24, S28].

## CI/CD and release

- **Build each OS on its own runner.** "macOS Code Signing works only on macOS. Cannot be fixed." [S23]. AppImage and Snap need Linux or Docker [S20]. Windows on Linux uses `electronuserland/builder:wine`, but not with native dependencies lacking prebuilds. Pin image tags [S23]. The official workflow uses a `macos-latest`, `windows-latest`, `ubuntu-latest` matrix with `npm ci` [S24].
- **Publish explicitly.** Implicit publishing (CI, tags, an npm `release` script) is deprecated and disabled in v27 [S10]. Branch builds run `npx electron-builder --publish never` and upload `dist/`. Tag builds (`v*`) run `--publish always` with `GH_TOKEN`. That needs `permissions: contents: write` [S24].
- **GitHub releases** default to `releaseType: draft`. Draft the release, let CI attach artifacts, then publish it [S10, S24]. A fine-grained token can split read (`GITHUB_TOKEN`) and release (`GITHUB_RELEASE_TOKEN`) [S10].
- **Channels:** `generateUpdatesFilesForAllChannels: true` plus a version suffix. With GitHub, set `publish.channel` explicitly [S11].
- **Staged rollouts:** add `stagingPercentage` to `latest*.yml`. To pull a bad release, publish a higher version [S8].

## Conventions

- **Clean Architecture:** electron-builder is build-time infrastructure: the config, `build/` resources and hook scripts live outside `src/`. electron-updater is an outer-ring adapter in the main process (e.g. `src/main/updater.ts`) behind an update-service port. Domain, use-case and renderer code never import `electron-updater` [S8, S9].
- **Atomic Design:** not applicable. Neither package has a component model; update prompts are ordinary renderer components.
- **Humble Object:** the updater adapter only wires `autoUpdater` events (`update-available`, `download-progress`, `update-downloaded`, `error`) to a policy object. That object decides when to check, whether to download (`autoDownload`) and when to call `quitAndInstall()`, and is tested with a fake emitter [S8, S9]. Hook modules stay thin and call testable functions; hooks may be async, and a throw fails the build [S27].

## Version notes

- **Versions:** electron-builder `latest` is 26.18.0, and dist-tag `v26` is 26.18.1 (dependency bumps only). `next` is 27.0.0-alpha.18. electron-updater pairs at 6.8.11 (`v26` 6.8.12; `next` 7.0.0-alpha.17) [S37, S38, S33]. `engines` is `node >=14.0.0` [S37].
- **26.0.0:** build images moved from focal to jammy (python3, wine-stable) [S36]. **26.15.0:** native-module collection rewritten in TypeScript; `nativeRebuilder: "legacy"` routes to `@electron/rebuild` [S36]. **26.16–26.18:** `allowMissingDependencies` can fail builds, pnpm and pnpm 11 fixes, NSIS `"store-asar"`, updater differential and cache fixes [S33, S34, S35].
- **Deprecated now, removed or changed in v27:** implicit publishing [S10]; `framework`, `nodeVersion`, `electronCompile`, `snap` (use `snapcraft`) [S6]; GitHub `vPrefixedTagName` (use `tagNamePrefix`) [S10]; Squirrel.Windows ("maintained, but deprecated") [S22]; AppImage toolset `0.0.0` (`1.0.3` recommended) [S20]. `allowMissingDependencies` and `linux.syncDesktopName` defaults flip [S2, S19].
- **v27** is ESM-only, needs Node.js 22.12+, and moves keys: `mac.sign.*`, `win.sign`, `fileOptions`, `asar.unpack`. `electron-builder migrate-schema` rewrites most of them [S32].
- **Notarization:** `mac.notarize` is a boolean with credentials in environment variables. The mac page describes it as "Whether to disable" while the notarization guide sets `notarize: true`; follow the guide [S15, S16]. The legacy `altool` API was deprecated in v25 [S36].
- Electron's ASAR-integrity page names only Forge and Packager. electron-builder 26 computes the hash itself (`disableAsarIntegrity: false`) [S6, S41].

## Scaffold

### Generator

None. electron-builder is added to an existing Electron app; the Electron or electron-vite generator creates the app. Install it with `yarn add electron-builder --dev` or the npm, pnpm or bun equivalent [S1]. Yarn 3+ needs `nodeLinker: "node-modules"` in `.yarnrc.yaml` [S1]. Add `electron-updater` "as an app dependency" (in `dependencies`) [S8]. Keep `electron` in `devDependencies` [S28]. Then write the files below and add `"app:dir": "electron-builder --dir"` plus a `--publish never` dist script [S1, S24].

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `electron-builder.yml` or `electron-builder.json` or `electron-builder.json5` or `electron-builder.config.*` | config | `appId` | S2, S5 |
| `package.json` | config | `"postinstall": "electron-builder install-app-deps"` | S1, S29 |
| `build/entitlements.mac.plist` | config | `com.apple.security.cs.allow-jit` | S15, S16 |
| `.github/workflows/*.yml` | ci | `--publish` | S10, S24 |
| `.gitignore` | other | `dist` | S7 |

### Tasks

None. Packaging is a release step (`electron-builder --publish never` or `--publish always`), not a contract task. The bundler's or Electron's pack fills `build` and `dev` [S5, S24].

| Task | Command | Sources |
|---|---|---|

### Machine

None. electron-builder runs from `node_modules` and downloads its tools on demand. CI builds each platform on its own runner; only `rpm` targets on macOS need `brew install rpm` [S23].

| CLI | Check | Level | Why |
|---|---|---|---|

### On edit

None. electron-builder has no formatter or linter.

| Files | Command | Reports |
|---|---|---|

### CI

A release workflow with a `macos-latest`, `windows-latest` and `ubuntu-latest` matrix, `npm ci`, and `npx electron-builder --publish never` on branches or `--publish always` on `v*` tags. Tag runs need `GH_TOKEN` and `permissions: contents: write` [S24]. Cache `~/.cache/electron` and `~/.cache/electron-builder` [S24]. Signing secrets: `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`, plus `WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD` or `AZURE_TENANT_ID`/`AZURE_CLIENT_ID`/`AZURE_CLIENT_SECRET` [S12, S15, S24]. Upload `dist/` with `actions/upload-artifact@v4` [S24].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| ELECTRONBUILDER-01 | `electron` and `electron-builder` are `devDependencies`. Everything the packaged app imports at runtime, including `electron-updater`, is in `dependencies`. | review | S1, S3, S8, S28 |
| ELECTRONBUILDER-02 | Keep config in one root file (`electron-builder.yml` by default) with an explicit reverse-DNS `appId` and a `productName`. Never ship the default `com.electron.${name}`. | config: electron-builder.yml `appId` | S2, S5 |
| ELECTRONBUILDER-03 | Every electron-builder build command passes `--publish`: `never` locally and on branches, `always` or `onTag` only in the tag release job. | ci: electron-builder `--publish` | S10, S24 |
| ELECTRONBUILDER-04 | Publishing tokens (`GH_TOKEN`, `GITHUB_RELEASE_TOKEN`, `AWS_*`, `KEYGEN_TOKEN`) come from CI secrets. Never set `token` in `publish` config or ship a token in the app; avoid the private GitHub provider. | review | S8, S10 |
| ELECTRONBUILDER-05 | Release tags equal `v` plus `package.json` `version`. GitHub releases use `releaseType: draft` and are published after every platform has uploaded. | config: publish `releaseType: draft` | S10, S24 |
| ELECTRONBUILDER-06 | Ship updatable targets: macOS keeps `zip` beside `dmg`, Windows uses `nsis` (not Squirrel.Windows, MSI or portable), Linux uses AppImage, deb or rpm. | config: electron-builder.yml `mac.target`, `win.target` | S8, S16, S21, S22 |
| ELECTRONBUILDER-07 | Import `autoUpdater` from `electron-updater`, never from `electron`, and don't call `setFeedURL`: the feed comes from `publish` via `app-update.yml`. | review | S8 |
| ELECTRONBUILDER-08 | Set `autoUpdater.logger`, handle the `error` event, and call `quitAndInstall()` only after `update-downloaded`. | review | S8, S9 |
| ELECTRONBUILDER-09 | Release builds set `forceCodeSigning: true` so an unsigned app fails the build. | config: electron-builder.yml `forceCodeSigning: true` | S12, S13, S28 |
| ELECTRONBUILDER-10 | macOS builds use a Developer ID Application certificate, `hardenedRuntime: true` and `notarize: true`, with `APPLE_API_KEY` (base64 `.p8`), `APPLE_API_KEY_ID` and `APPLE_API_ISSUER` in CI. Entitlements include `allow-jit` and `allow-unsigned-executable-memory`. | config: electron-builder.yml `mac.notarize: true` | S12, S15, S16 |
| ELECTRONBUILDER-11 | Windows builds are signed with `win.azureSignOptions` (Artifact/Trusted Signing) or an EV certificate via `win.signtoolOptions`, never both. `publisherName` matches the certificate CN. Keep `win.verifyUpdateCodeSignature: true`. | config: electron-builder.yml `win.azureSignOptions` | S14, S17, S39 |
| ELECTRONBUILDER-12 | Certificates and passwords reach the build only through `CSC_LINK`/`CSC_KEY_PASSWORD`, `WIN_CSC_*`, `AZURE_*` and `APPLE_*` CI secrets (base64). Never commit `.p12`, `.pfx` or `.p8` files. | review | S12, S14, S15 |
| ELECTRONBUILDER-13 | Flip fuses once, in `electronFuses`: `runAsNode`, `enableNodeOptionsEnvironmentVariable` and `enableNodeCliInspectArguments` false; `enableEmbeddedAsarIntegrityValidation`, `onlyLoadAppFromAsar` and `enableCookieEncryption` true; `grantFileProtocolExtraPrivileges` false unless pages load from `file://`. | config: electron-builder.yml `electronFuses` | S25, S40, S41, S42 |
| ELECTRONBUILDER-14 | Keep `asar` on and `disableAsarIntegrity` unset. `asarUnpack` lists only native `.node` modules and files that must exist on disk. | config: electron-builder.yml `asar`, `asarUnpack` | S3, S6, S28, S41 |
| ELECTRONBUILDER-15 | `files` excludes sources, tool configs, `dev-app-update.yml`, `.env`, `.env.*` and `.npmrc`. Never set `disableDefaultIgnoredFiles: true`. | config: electron-builder.yml `files` | S3, S43, S44 |
| ELECTRONBUILDER-16 | `package.json` has `"postinstall": "electron-builder install-app-deps"`. Each platform builds on its own OS runner; native modules are never cross-compiled. | config: package.json `scripts.postinstall` | S1, S23 |
| ELECTRONBUILDER-17 | Set `autoUpdater.disableWebInstaller = true` unless the app ships the `nsis-web` target. | review | S9 |
| ELECTRONBUILDER-18 | Pre-releases use a `-beta`/`-alpha` version suffix with `generateUpdatesFilesForAllChannels: true`; with GitHub, `publish.channel` is set explicitly. Pull a bad release by publishing a higher version. | config: electron-builder.yml `generateUpdatesFilesForAllChannels` | S8, S11 |
| ELECTRONBUILDER-19 | Don't use deprecated options: `snap` (use `snapcraft`), `framework`, `nodeVersion`, `electronCompile`, `vPrefixedTagName` (use `tagNamePrefix`), the Squirrel.Windows target or AppImage toolset `0.0.0`. | review | S6, S10, S20, S22, S32 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | electron-builder overview (v26) | https://www.electron.build/v26/docs |
| S2 | official | Common Configuration (v26) | https://www.electron.build/v26/docs/configuration |
| S3 | official | Application Contents (v26) | https://www.electron.build/v26/docs/contents |
| S4 | official | File Patterns (v26) | https://www.electron.build/v26/docs/file-patterns |
| S5 | official | Command Line Interface (v26) | https://www.electron.build/v26/docs/cli |
| S6 | official | Interface Configuration (v26 API) | https://www.electron.build/v26/docs/api/electron-builder.Interface.Configuration |
| S7 | official | Interface MetadataDirectories (v26 API) | https://www.electron.build/v26/docs/api/electron-builder.Interface.MetadataDirectories |
| S8 | official | Auto Update (v26) | https://www.electron.build/v26/docs/features/auto-update |
| S9 | official | Class AppUpdater (v26 API) | https://www.electron.build/v26/docs/api/electron-updater.Class.AppUpdater |
| S10 | official | Publishing (v26) | https://www.electron.build/v26/docs/publish |
| S11 | official | Release Using Channels (v26) | https://www.electron.build/v26/docs/tutorials/release-using-channels |
| S12 | official | Code Signing (v26) | https://www.electron.build/v26/docs/features/code-signing/ |
| S13 | official | macOS Code Signing (v26) | https://www.electron.build/v26/docs/features/code-signing/code-signing-mac |
| S14 | official | Windows Code Signing (v26) | https://www.electron.build/v26/docs/features/code-signing/code-signing-win |
| S15 | official | macOS Notarization (v26) | https://www.electron.build/v26/docs/features/code-signing/notarization |
| S16 | official | macOS (v26) | https://www.electron.build/v26/docs/mac |
| S17 | official | Windows (v26) | https://www.electron.build/v26/docs/win |
| S18 | official | NSIS (v26) | https://www.electron.build/v26/docs/nsis |
| S19 | official | Linux (v26) | https://www.electron.build/v26/docs/linux |
| S20 | official | AppImage (v26) | https://www.electron.build/v26/docs/appimage |
| S21 | official | All Targets (v26) | https://www.electron.build/v26/docs/targets |
| S22 | official | Squirrel.Windows (v26) | https://www.electron.build/v26/docs/squirrel-windows |
| S23 | official | Multi Platform Build (v26) | https://www.electron.build/v26/docs/features/multi-platform-build |
| S24 | official | GitHub Actions (v26) | https://www.electron.build/v26/docs/features/github-actions |
| S25 | official | Adding Electron Fuses (v26) | https://www.electron.build/v26/docs/tutorials/adding-electron-fuses |
| S26 | official | Build Lifecycle (v26) | https://www.electron.build/v26/docs/features/build-lifecycle |
| S27 | official | Hooks (v26) | https://www.electron.build/v26/docs/features/hooks |
| S28 | official | Troubleshooting (v26) | https://www.electron.build/v26/docs/troubleshooting |
| S29 | official | Two Package Structure (v26) | https://www.electron.build/v26/docs/tutorials/two-package-structure |
| S30 | official | Icons & Images (v26) | https://www.electron.build/v26/docs/features/icons-and-images |
| S31 | official | Test Update on S3 Locally (v26) | https://www.electron.build/v26/docs/tutorials/test-update-on-s3-locally |
| S32 | official | Migrating from v26 to v27 | https://www.electron.build/docs/migration/v26-to-v27 |
| S33 | official | electron-builder@26.18.0 release | https://github.com/electron-userland/electron-builder/releases/tag/electron-builder%4026.18.0 |
| S34 | official | electron-builder@26.17.0 release | https://github.com/electron-userland/electron-builder/releases/tag/electron-builder%4026.17.0 |
| S35 | official | electron-builder@26.16.0 release | https://github.com/electron-userland/electron-builder/releases/tag/electron-builder%4026.16.0 |
| S36 | official | electron-builder CHANGELOG.md | https://raw.githubusercontent.com/electron-userland/electron-builder/master/packages/electron-builder/CHANGELOG.md |
| S37 | official | electron-builder 26.18.0 (npm registry) | https://registry.npmjs.org/electron-builder/26.18.0 |
| S38 | official | electron-updater dist-tags (npm registry) | https://registry.npmjs.org/-/package/electron-updater/dist-tags |
| S39 | official | Electron: Code Signing | https://www.electronjs.org/docs/latest/tutorial/code-signing |
| S40 | official | Electron: Electron Fuses | https://www.electronjs.org/docs/latest/tutorial/fuses |
| S41 | official | Electron: ASAR Integrity | https://www.electronjs.org/docs/latest/tutorial/asar-integrity |
| S42 | official | Electron: Security | https://www.electronjs.org/docs/latest/tutorial/security |
| S43 | reference-project | electron-vite: Distribution (widely used Electron build tool's packaging guide) | https://electron-vite.org/guide/distribution |
| S44 | reference-project | create-electron react-ts template electron-builder.yml (electron-vite's official scaffold) | https://raw.githubusercontent.com/alex8088/quick-start/master/packages/create-electron/playground/react-ts/electron-builder.yml |
