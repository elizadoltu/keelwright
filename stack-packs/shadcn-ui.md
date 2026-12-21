---
id: shadcn-ui
name: shadcn/ui
packages: [shadcn, class-variance-authority, tw-animate-css, lucide-react]
major: 4
researchedAt: 2026-12-21
status: draft
---

# Stack pack: shadcn/ui 4

## Summary

shadcn/ui is a set of accessible React components distributed as source code. The `shadcn` CLI copies each component into the project, where it becomes the project's own code: "This is not a component library. It is how you build your component library." [S1]. Components are styled with Tailwind CSS v4 and CSS variables and built on a primitives library: Base UI by default, or Radix or React Aria. They use `class-variance-authority` for variants, `tw-animate-css` for animation and, by default, `lucide-react` for icons [S2][S7][S18][S24]. This pack covers the `shadcn` CLI 4, researched at 4.24.1, the latest version on npm, which needs Node.js 20.18.1 or later [S29][S30].

## Project structure

- **`components.json`** sits at the root of each app, one per workspace in a monorepo. It records the style, Tailwind CSS file, base color, icon library, aliases and registries. The CLI needs it [S3][S8].
- **`components/ui/`** (the `ui` alias) holds the components the CLI installs. **`components/`** holds the app's own compositions. `lib/utils.ts` and `hooks/` follow the `utils`, `lib` and `hooks` aliases [S3][S7].
- **Aliases** come from tsconfig `paths` or from `package.json#imports` (`#components/*`), which the CLI has supported since 4.7. Vite uses `"@/*": ["./src/*"]` plus `resolve.alias` in `vite.config.ts`. Next.js uses `["./*"]`, or `./src/*` with `--src-dir` [S5][S6][S27].
- **One global CSS file**, named as `tailwind.css` in `components.json`, contains, in order [S7][S9]:
  - `@import "tailwindcss"`, `@import "tw-animate-css"` and `@import "shadcn/tailwind.css"`;
  - `@custom-variant dark (&:is(.dark *))`;
  - an `@theme inline` block that maps `--color-*` and `--radius-*` to variables;
  - `:root` and `.dark` variables in OKLCH;
  - a base layer.
- **`lib/utils.ts`** is one line, `export { cn } from "cn"`. Components import `cn` from the `cn` package [S7][S22].
- **Monorepo** (`init --monorepo`): a Turborepo with `apps/web` and `packages/ui`. Shared components, hooks, utilities and `globals.css` live in `packages/ui/src` and are imported as `@workspace/ui/components/button`. Both `components.json` files must use the same `style`, `iconLibrary` and `baseColor` [S8].
- **Tailwind v4 projects** leave `tailwind.config` empty [S3].

## Naming

- **Components** are kebab-case files in `components/ui` (`button.tsx`), imported as `@/components/ui/button` [S5][S31].
- **Variant functions** are named `<component>Variants` and exported next to the component, as with `buttonVariants` [S31]. Props are typed with `VariantProps<typeof buttonVariants>` [S35].
- **Tokens** come in semantic pairs: a surface token and its `-foreground` token for text on it (`primary` with `primary-foreground`). "The background suffix is omitted for the surface token." The built-in tokens are background, card, popover, primary, secondary, muted, accent, destructive, border, input, ring, chart-1 to chart-5, sidebar-* and radius [S9].
- **Styles** are Vega, Nova, Maia, Lyra, Mira, Luma, Rhea and Sera [S24]. In `components.json` the style name carries the base as a prefix, e.g. `"style": "base-nova"` [S7][S8].
- **Registry namespaces** start with `@`, as in `@acme`, and contain only letters, digits, hyphens and underscores [S15].

## Testing

The shadcn/ui docs have no testing guide. Installed components are ordinary React code in the project, so they are tested with the app's own tools.

- **Variant logic**: a `cva` function returns a class string (`button()` returns `"font-semibold border rounded …"`). Unit tests can check variant logic without rendering [S34].
- **Accessibility**: the primitives handle keyboard navigation and focus management. The project is still responsible for visible focus, color contrast and accessible names [S41]. Lucide icons are hidden with `aria-hidden="true"` by default, so test that each icon-only button has a name of its own [S39].
- **Registry updates**: preview an update before taking it, with `shadcn add button --dry-run`, `--diff` or `--view` [S2][S17].

## Linting and formatting

shadcn ships no linter or formatter. The Tailwind pack's class-string tools apply, with these additions:

- **Prettier**: `prettier-plugin-tailwindcss` sorts classes inside the functions listed in `tailwindFunctions`, and its README names cva as a use case. Set it to `["cn", "cva"]` [S42].
- **Editor**: Tailwind CSS IntelliSense completes classes inside `cva` calls once `"tailwindCSS.classFunctions": ["cva", "cx"]` is set. Add `cn` to the list as well [S33].
- **Conflicting classes**: cva "joins class names but does not resolve conflicting Tailwind CSS utilities" [S33]. The `cn` package is "a drop-in replacement for `twMerge(clsx(...))`", so merge classes with `cn` [S22].

## Security

- **Registries run no code.** Registry items are validated against a schema, the CLI executes nothing from them, and it never logs environment variable values. "You trust what you install", though: add only registries you trust, and inspect an item with `shadcn view @acme/button` before installing it [S15].
- **Registry credentials**: reference tokens as `${REGISTRY_TOKEN}` in the `headers` or `params` of a `components.json` registry. Keep their values in `.env.local`, never in version control, and use HTTPS registry URLs only [S15][S16]. For a private GitHub registry, sign in locally with `gh auth login`. In CI, set `GH_TOKEN` to a token with read-only Contents access [S43].
- **Keep the CLI current.** Since 4.13.1 it guards against flag injection from dependency strings that a registry supplies [S29].
- **Agent integrations change the project's agent setup.** The skill (`skills add shadcn/ui`) installs into the project. The MCP server (`shadcn mcp init --client claude`) is configured in `.mcp.json` [S13][S14]. Add either deliberately, never from a script.

## Performance pitfalls

- **Icons**: import each icon by name, which is tree-shakable (`import { Camera } from "lucide-react"`), or by path (`lucide-react/icons/camera`). `DynamicIcon` from `lucide-react/dynamic` imports every icon at build time and can flash on load [S37][S38].
- **`add --all`** copies every available component into the codebase. Add only the components the design uses [S2].
- **Animations**: `tw-animate-css` is pure CSS, and animations you don't use add nothing to the bundle [S36].
- **Server components**: with `"rsc": true`, the CLI adds `"use client"` only to client components [S3].
- **Base UI popups** render in portals. To keep them on top of the page, give the app's root element `isolation: isolate`. On iOS 26 and later, Safari also needs `body { position: relative; }` in the global styles [S40].

## CI/CD and release

- Components are source files in the repository [S1], so they build, lint and test with the app.
- Scripts that run `shadcn init` or `add` non-interactively pin the CLI version and pass `--base`. The default base changed to Base UI, and the changelog advises "add `-b radix`" to keep Radix scripts on the same path [S18].
- Update components deliberately: commit first, check with `add <name> --diff`, then run `add <name> --overwrite` [S2][S10][S17].
- Switch presets with `shadcn apply --preset <code>`, which reinstalls the components. `--only theme,font` changes the theme and fonts and leaves the components alone [S20][S21].

## Conventions

- **Clean Architecture**: shadcn/ui belongs entirely to the UI layer.
  - Components in `components/ui` import only primitives, `cn` and other UI components.
  - Domain and application code never import components, and components never import domain code. Data reaches them as props from the app's composition layer [S1][S3].
- **Atomic Design**:
  - *Tokens* are the CSS variables in `:root` and `.dark`, exposed through `@theme inline` [S9].
  - *Atoms* are the `components/ui` items, such as Button, Input and Label [S31].
  - *Molecules* compose atoms. A form field built with `Field` is one [S32].
  - *Organisms* are blocks. `login-01`, for example, installs its atoms into `packages/ui` and `login-form` into the app's `components/` [S8].
  - In a monorepo, atoms live in `packages/ui` and molecules and organisms in the app [S8].
- **Humble Object**:
  - Variant and state logic lives in `cva` definitions, which are pure functions that return class strings [S34].
  - Focus, keyboard and ARIA behavior come from the primitives library [S41].
  - Components stay thin wrappers that apply both. App logic goes in `hooks/`, not in `components/ui` [S3].

## Version notes

- **CLI 4 (March 2026)** added:
  - presets (`init --preset <code>`) and `--base`;
  - full project templates (`-t next|vite|start|react-router|laravel|astro`) and `--monorepo`;
  - `add --dry-run`, `--diff` and `--view`;
  - the `info` and `docs` commands;
  - the `registry:base` and `registry:font` item types;
  - the shadcn skill [S17].

  It deprecated `--base-color`, `--src-dir` and `--no-base-style` [S29].
- **Later 4.x releases** [S29]:
  - 4.2 added `apply`, and 4.4 added `apply --only` [S20][S21].
  - 4.6 added `preset decode|resolve|url|open` [S19].
  - 4.7 added `package.json#imports` support [S27].
  - 4.9 added `eject`, which inlines `shadcn/tailwind.css` and removes the `shadcn` dependency. "This action is irreversible." [S2][S23]
  - 4.13.0 made Base UI the default base, and 4.13.1 added React Aria [S18][S24].
  - 4.14.1 added the Base UI `toast` component [S25].
  - 4.19 added `migrate base-color`, and 4.20 added `migrate cn`.
  - 4.21 made `init` install `cn` [S22].
  - 4.22 moved to Zod 4.
  - 4.24.0 added the `ui-sdk` base.
- **Style and base are fixed at initialization.** `style`, `tailwind.baseColor` and `tailwind.cssVariables` "cannot be changed after initialization" [S3]. `apply` changes the preset but keeps the project's base and RTL settings [S20]. The base choice isn't limited to Radix or Base UI: React Aria (`aria`) and UI SDK (`ui-sdk`) are also bases [S24][S29]. Radix "is not being deprecated" [S18].
- **Tailwind v4 and React 19** [S10]:
  - `forwardRef` was removed in favor of `React.ComponentProps`, and components gained `data-slot` attributes.
  - `tailwindcss-animate` was replaced by `tw-animate-css`.
  - HSL colors were converted to OKLCH.
  - The `default` style is deprecated.
  - The Radix `toast` is deprecated in favor of `sonner`.

  The `new-york` style uses the unified `radix-ui` package; `shadcn migrate radix` converts older imports [S26]. Tailwind v3 projects keep `tailwind.config`, and `migrate cn` targets Tailwind v4 projects only [S3][S29].
- **Optional `init` flags**: `--rtl`, and `--pointer`, which restores `cursor: pointer` on buttons. Neither is part of a preset code [S2][S28][S31].

## Scaffold

### Generator

None. shadcn/ui is added to an app that the framework pack's generator created. `shadcn init -t <template>` can create a project, but it has no flag to skip installing dependencies [S2], and it scaffolds its templates from a GitHub remote [S29]. The scaffold therefore uses the existing-project path [S4][S5][S6]:

1. **Prerequisites**: Tailwind CSS v4 and the `@/*` import alias (tsconfig `paths`, plus `resolve.alias` in Vite) [S5][S6].
2. **Run init** in the app: `npx shadcn@4.24.1 init --base <base> --preset <code> --yes`, adding `-c <workspace>` in a monorepo.
   - The base and the preset code are the designer's choice, made in shadcn/create [S2][S18].
   - Never use `--defaults`, which picks `--template=next --preset=nova` [S2].
   - Add `--rtl` or `--pointer` only when the design calls for them [S2][S28].
3. **What init does**: it installs the dependencies, writes `components.json`, generates `lib/utils.ts` and configures the CSS variables [S2][S22].
4. **Add components**: add the ones the design needs with `npx shadcn@4.24.1 add <component> --yes` [S2].
5. **Leave the agent setup alone**: don't run `npx skills add shadcn/ui` or `shadcn mcp init`. They install the skill and the MCP configuration into the project [S13][S14], which KeelWright's generate step owns.

### Files

| File | Kind | Must contain | Sources |
|---|---|---|---|
| `components.json` or `packages/ui/components.json` | config | `"$schema": "https://ui.shadcn.com/schema.json"` | S3, S7, S8 |
| `components.json` or `packages/ui/components.json` | config | `"cssVariables": true` | S3, S9 |
| `src/**/*.css` or `app/**/*.css` or `resources/**/*.css` or `packages/ui/src/styles/*.css` | config | `tw-animate-css` | S7, S36 |
| `src/**/*.css` or `app/**/*.css` or `resources/**/*.css` or `packages/ui/src/styles/*.css` | config | `shadcn/tailwind.css` | S7, S23 |
| `src/**/*.css` or `app/**/*.css` or `resources/**/*.css` or `packages/ui/src/styles/*.css` | config | `@theme inline` | S7, S9 |
| `src/lib/utils.ts` or `lib/utils.ts` or `packages/ui/src/lib/utils.ts` | config | `export { cn }` | S7, S22 |
| `package.json` or `packages/ui/package.json` | config | `"class-variance-authority"` | S7 |
| `package.json` or `packages/ui/package.json` | config | `"cn"` | S7, S22 |

### Tasks

None. shadcn/ui builds with the framework's `dev` and `build` tasks, and its class strings are formatted and linted by the Tailwind pack's tools [S1][S42].

### Machine

None beyond Node.js 20.18.1 or later [S30]. The `gh` CLI is needed only for private GitHub registries [S43].

### On edit

None. shadcn/ui is neither a formatter nor a linter.

### CI

None beyond `check` and the build. CI that installs from a private registry needs the registry's token as a secret: `REGISTRY_TOKEN`, or `GH_TOKEN` for a GitHub registry [S16][S43].

## Rules

| ID | Rule | Enforce with | Sources |
|---|---|---|---|
| SHADCNUI-01 | Commit `components.json`. Change `style`, `tailwind.baseColor` and `tailwind.cssVariables` only with `shadcn init --preset` or `shadcn apply --preset`, never by hand. | review | S3, S20 |
| SHADCNUI-02 | Add and update components only with the pinned CLI (`npx shadcn@<version> add <name>`), never by copy-paste. Check an update with `--diff` or `--dry-run`, and commit before using `--overwrite`. | review | S2, S10, S17 |
| SHADCNUI-03 | Pass `--base` and `--preset` to every non-interactive `shadcn init`. Never use `--defaults`. | review | S2, S18 |
| SHADCNUI-04 | In Radix projects, import primitives from the unified `radix-ui` package, not `@radix-ui/react-*`. Convert older imports with `shadcn migrate radix`. | review | S26 |
| SHADCNUI-05 | Style components with semantic tokens (`bg-primary text-primary-foreground`, `border-border`). Never use palette colors such as `bg-zinc-950` in components. | review | S9 |
| SHADCNUI-06 | To add a color, define `--name` and `--name-foreground` under both `:root` and `.dark`, then expose them as `--color-*` in `@theme inline`. Never add colors in `tailwind.config`. | review | S3, S9 |
| SHADCNUI-07 | Merge class names with `cn` from `@/lib/utils`, which re-exports the `cn` package. Never concatenate class strings. Projects still on `clsx` and `tailwind-merge` run `shadcn migrate cn`. | review | S7, S22 |
| SHADCNUI-08 | Define variants with `cva` (base, `variants`, `defaultVariants`). Export the function as `<name>Variants`, and type props with `VariantProps<typeof <name>Variants>`. | types: class-variance-authority VariantProps | S31, S34, S35 |
| SHADCNUI-09 | Register `cn` and `cva` as class functions: in `tailwindFunctions` in the Prettier config, and in `tailwindCSS.classFunctions` in the editor settings. | format: prettier-plugin-tailwindcss tailwindFunctions | S33, S42 |
| SHADCNUI-10 | Import animations with `@import "tw-animate-css";` after `@import "tailwindcss";`. Never install `tailwindcss-animate` or write `@plugin "tailwindcss-animate"`. | config: global CSS `@import "tw-animate-css"` | S10, S36 |
| SHADCNUI-11 | Keep `@import "shadcn/tailwind.css"` and the `shadcn` dependency. Run `shadcn eject` only after an explicit decision, because it is irreversible. | review | S2, S23 |
| SHADCNUI-12 | Import Lucide icons by name (`import { Camera } from "lucide-react"`). Never use `DynamicIcon` (`lucide-react/dynamic`) for an icon known at build time. | review | S37, S38 |
| SHADCNUI-13 | Give every icon-only button an accessible name on the button itself (visually hidden text or `aria-label`), not on the icon. Leave decorative icons hidden from screen readers. | review | S39, S41 |
| SHADCNUI-14 | To make a link look like a button, apply `buttonVariants` to the link element. In Base UI projects, never write `<Button render={<a />} nativeButton={false}>`. | review | S31 |
| SHADCNUI-15 | Keep a visible focus style (`outline-ring`, `focus-visible:`) on every interactive component. Keep each token pair at the minimum color contrast whenever you change the theme. | review | S7, S41 |
| SHADCNUI-16 | Reference registry credentials only as `${VAR}` in the `headers` or `params` of a `components.json` registry, with the values in `.env.local` or CI secrets. Registry URLs use `https://`. | review | S15, S16 |
| SHADCNUI-17 | Add only registries you trust. Inspect a third-party item with `shadcn view` before running `shadcn add`. | review | S15 |
| SHADCNUI-18 | Use class-based dark mode: the `dark` class on `<html>` with `@custom-variant dark (&:is(.dark *))`. In Next.js, use `next-themes` with `attribute="class"` and put `suppressHydrationWarning` on `<html>`. | review | S7, S11, S12 |
| SHADCNUI-19 | Don't run `skills add shadcn/ui` or `shadcn mcp init` in a project whose agent setup is generated. Add the skill or the MCP server through that setup instead. | review | S13, S14 |
| SHADCNUI-20 | Keep app logic and data fetching out of `components/ui`. Compositions go in `components/`, and logic goes in `hooks/`. | review | S3, S8 |

## Sources

| ID | Kind | Title | URL |
|---|---|---|---|
| S1 | official | shadcn/ui: Introduction | https://ui.shadcn.com/docs |
| S2 | official | shadcn CLI | https://ui.shadcn.com/docs/cli |
| S3 | official | components.json | https://ui.shadcn.com/docs/components-json |
| S4 | official | Installation | https://ui.shadcn.com/docs/installation |
| S5 | official | Installation: Vite | https://ui.shadcn.com/docs/installation/vite |
| S6 | official | Installation: Next.js | https://ui.shadcn.com/docs/installation/next |
| S7 | official | Manual installation | https://ui.shadcn.com/docs/installation/manual |
| S8 | official | Monorepo | https://ui.shadcn.com/docs/monorepo |
| S9 | official | Theming | https://ui.shadcn.com/docs/theming |
| S10 | official | Tailwind v4 | https://ui.shadcn.com/docs/tailwind-v4 |
| S11 | official | Dark mode: Next.js | https://ui.shadcn.com/docs/dark-mode/next |
| S12 | official | Dark mode: Vite | https://ui.shadcn.com/docs/dark-mode/vite |
| S13 | official | Skills | https://ui.shadcn.com/docs/skills |
| S14 | official | MCP Server | https://ui.shadcn.com/docs/mcp |
| S15 | official | Registry: Namespaces | https://ui.shadcn.com/docs/registry/namespace |
| S16 | official | Registry: Authentication | https://ui.shadcn.com/docs/registry/authentication |
| S17 | official | Changelog: shadcn/cli v4 | https://ui.shadcn.com/docs/changelog/2026-03-cli-v4 |
| S18 | official | Changelog: Base UI as the Default | https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default |
| S19 | official | Changelog: shadcn preset | https://ui.shadcn.com/docs/changelog/2026-04-preset-commands |
| S20 | official | Changelog: shadcn apply | https://ui.shadcn.com/docs/changelog/2026-04-shadcn-apply |
| S21 | official | Changelog: Partial Preset Apply | https://ui.shadcn.com/docs/changelog/2026-04-partial-preset-apply |
| S22 | official | Changelog: cn | https://ui.shadcn.com/docs/changelog/2026-09-cn |
| S23 | official | Changelog: shadcn eject | https://ui.shadcn.com/docs/changelog/2026-05-shadcn-eject |
| S24 | official | Changelog: React Aria | https://ui.shadcn.com/docs/changelog/2026-07-react-aria |
| S25 | official | Changelog: Toast | https://ui.shadcn.com/docs/changelog/2026-07-toast |
| S26 | official | Changelog: Unified Radix UI Package | https://ui.shadcn.com/docs/changelog/2026-02-radix-ui |
| S27 | official | Changelog: Package Imports and Target Aliases | https://ui.shadcn.com/docs/changelog/2026-05-package-imports-target-aliases |
| S28 | official | Changelog: Pointer Cursor | https://ui.shadcn.com/docs/changelog/2026-04-pointer-cursor |
| S29 | official | shadcn package CHANGELOG | https://raw.githubusercontent.com/shadcn-ui/ui/main/packages/shadcn/CHANGELOG.md |
| S30 | official | npm registry: shadcn 4.24.1 | https://registry.npmjs.org/shadcn/4.24.1 |
| S31 | official | Button (Base UI) | https://ui.shadcn.com/docs/components/base/button |
| S32 | official | Forms: React Hook Form | https://ui.shadcn.com/docs/forms/react-hook-form |
| S33 | official | cva: Installation | https://cva.style/docs/getting-started/installation |
| S34 | official | cva: Variants | https://cva.style/docs/getting-started/variants |
| S35 | official | cva: TypeScript | https://cva.style/docs/getting-started/typescript |
| S36 | official | tw-animate-css README | https://github.com/Wombosvideo/tw-animate-css |
| S37 | official | Lucide React: Getting started | https://lucide.dev/guide/react/getting-started |
| S38 | official | Lucide React: Dynamic icon component | https://lucide.dev/guide/react/advanced/dynamic-icon-component |
| S39 | official | Lucide: Accessibility in depth | https://lucide.dev/guide/advanced/accessibility |
| S40 | maintainer | Base UI: Quick start (shadcn/ui's default primitives) | https://base-ui.com/react/overview/quick-start |
| S41 | maintainer | Base UI: Accessibility | https://base-ui.com/react/overview/accessibility |
| S42 | maintainer | prettier-plugin-tailwindcss README | https://github.com/tailwindlabs/prettier-plugin-tailwindcss |
| S43 | official | shadcn/ui Changelog (Private GitHub Registries entry) | https://ui.shadcn.com/docs/changelog |
