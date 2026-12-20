// Mechanical checks on a scaffolded project (spec 5.5): the policies (4.1) and the task contract,
// never particular tools. What each chosen tool needs comes from the Scaffold sections of the
// project's stack packs (.keelwright/stack-packs/, approved at gate 3): their files exist with what
// they must contain, and the tasks they fill are defined. Where the hooks, CI and dependency updates
// live is recognised the way /adopt recognises them (analyse.mjs `tooling`), whichever tool the
// project chose. What the scaffold step must pass before it completes.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { dependencies, tooling } from './analyse.mjs';
import { projectScaffolds } from './packs.mjs';
import { themeFor } from './tokens.mjs';
import { TOOLCHAIN, definedTasks, detectToolchain, pyprojectDependencies, requiredTasks, stateTasks, taskCommand, taskName } from './toolchains.mjs';

export { pyprojectDependencies };

// The web contract (kept for callers that only know web projects).
export const REQUIRED_SCRIPTS = ['dev', 'build', 'lint', 'format:check', 'typecheck', 'test', 'test:e2e', 'check'];
const EXACT = /^(?:npm:(?:@[^@/]+\/)?[^@]+@)?\d+\.\d+\.\d+$/;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'target', '.venv', '.dart_tool', '.godot', '.astro', '.output', '.vercel', '.expo', '.keelwright', 'test-results', 'playwright-report', 'Library', 'Temp']);
const GENERATED = /^\/\* Generated from design\/tokens\.json by KeelWright/;
const PACKAGE_RUNNER = /\b(?:npm|pnpm|yarn|bun)(?:\s+run)?\s+/;

const read = (root, f) => (existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : null);
const anyOf = (root, files) => files.find((f) => existsSync(join(root, f))) ?? null;
const isFile = (root, f) => existsSync(join(root, f)) && !statSync(join(root, f)).isDirectory();
const squash = (s) => s.replace(/\s+/g, '').toLowerCase();

function walk(root, dir = '', out = []) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return out;
  for (const name of readdirSync(abs)) {
    if (SKIP_DIRS.has(name)) continue;
    const rel = dir ? `${dir}/${name}` : name;
    if (statSync(join(root, rel)).isDirectory()) walk(root, rel, out);
    else out.push(rel);
  }
  return out;
}

// The packs' Files rows the scaffold step left out on purpose, with the reason — a row that wires the
// technology into a tool the stack didn't choose (e.g. a linter plugin when another linter was
// chosen): `.keelwright/scaffold.md`, "## Pack files not applied", rows `| <pack id> | <file> | <why> |`.
export function filesNotApplied(root) {
  const section = (read(root, '.keelwright/scaffold.md') ?? '').split(/^## /m).find((s) => s.startsWith('Pack files not applied')) ?? '';
  const skipped = new Set();
  for (const line of section.split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*:?-/.test(l)).slice(1)) {
    const [pack, file] = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (!pack || !file) continue;
    for (const m of file.matchAll(/`([^`]+)`/g)) skipped.add(`${pack.replace(/`/g, '')}\u0000${m[1]}`);
    if (!file.includes('`')) skipped.add(`${pack.replace(/`/g, '')}\u0000${file}`);
  }
  return skipped;
}

function readState(root) {
  try {
    return JSON.parse(read(root, '.keelwright/state.json') ?? '{}');
  } catch {
    return {};
  }
}

// A pack's path pattern: * within a folder, ** across folders.
export function pathPattern(glob) {
  const body = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '\u0000')
    .replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '(?:.*/)?')
    .replace(/\u0001/g, '.*');
  return new RegExp(`^${body}$`);
}

export function checkScaffold(root, { versions = {}, toolchain = null, projectType = null } = {}) {
  const issues = [];
  const add = (area, issue) => issues.push({ area, issue });
  const state = readState(root);
  const tc = toolchain ?? detectToolchain(root);
  const type = projectType ?? state.projectType ?? null;
  if (!tc) {
    add('toolchain', 'no manifest found (package.json, pyproject.toml, pubspec.yaml, Cargo.toml or project.godot) and no stack.toolchain in the state');
    return issues;
  }
  const info = TOOLCHAIN[tc];
  const web = type === 'web' || (type === null && tc === 'node');
  const library = type === 'library';
  const files = walk(root);
  const packs = projectScaffolds(root);
  const own = stateTasks(root);
  // The files a path cell names: a plain path, or every file a pattern matches.
  const present = (paths) => paths.flatMap((p) => (/\*/.test(p) ? files.filter((f) => pathPattern(p).test(f)) : isFile(root, p) ? [p] : []));
  const declared = (kind) => packs.flatMap((p) => p.scaffold.files.filter((f) => f.kind === kind).map((f) => ({ ...f, pack: p.id })));

  // --- tasks and versions -----------------------------------------------------------
  if (tc === 'node') checkNode(root, { versions, web, library, add });
  else if (tc === 'other') {
    if (!existsSync(join(root, 'docs/setup.md'))) add('setup', 'no docs/setup.md — a toolchain KeelWright doesn\'t scaffold yet gets written setup instructions');
    for (const t of requiredTasks(tc, type)) if (!own[t]) add('tasks', `no command for "${t}" — the tech lead gives the task contract's commands (STATE set stack '{"tasks": {"${t}": "<command>"}}')`);
  } else if (tc !== 'editor') {
    const defined = definedTasks(root, tc);
    for (const t of requiredTasks(tc, type)) if (!defined.includes(t)) add('tasks', `task "${t}" is missing (${taskCommand(tc, t)})`);
    if (existsSync(join(root, 'design/tokens.json')) && !defined.includes('tokens')) add('tasks', `task "tokens" is missing (regenerates the theme from design/tokens.json)`);
    if (!existsSync(join(root, info.manifest))) add('versions', `no ${info.manifest}`);
    if (info.lockfiles.length && !anyOf(root, info.lockfiles)) add('versions', `no lockfile (${info.lockfiles.join(' or ')})`);
    if (info.runtimePin.length && !anyOf(root, info.runtimePin)) add('versions', `no ${info.runtimePin.join(' or ')} pinning the runtime`);
    if (tc === 'python') checkPython(root, { versions, library, add });
  } else if (!existsSync(join(root, 'docs/setup.md'))) {
    add('setup', 'no docs/setup.md — editor-based projects get written setup instructions');
  }

  // --- what the chosen tools need: their packs' Scaffold sections ---------------------------
  if (tc !== 'editor') {
    const defined = definedTasks(root, tc);
    for (const p of packs) {
      for (const t of p.scaffold.tasks) {
        const name = taskName(tc, t.task);
        if (!defined.includes(name)) add('tasks', `task "${name}" is missing — the ${p.id} pack fills it with \`${t.command}\``);
      }
    }
  }
  const skipped = filesNotApplied(root);
  for (const p of packs) {
    for (const f of p.scaffold.files) {
      if (f.paths.some((path) => skipped.has(`${p.id}\u0000${path}`))) continue;
      const found = present(f.paths);
      if (!found.length) add('packs', `${f.paths.join(' or ')} is missing (the ${p.id} pack, ${f.kind})`);
      else if (f.contains && !found.some((x) => squash(read(root, x) ?? '').includes(squash(f.contains)))) add('packs', `${found.join(' or ')} doesn't contain ${f.contains} (the ${p.id} pack)`);
    }
  }

  // --- repository hygiene -------------------------------------------------------------
  const gitignore = read(root, '.gitignore') ?? '';
  const ignored = (entry) => gitignore.split('\n').some((l) => {
    const t = l.trim().replace(/^\//, '').replace(/\/$/, '');
    return t === entry || t === `${entry}*` || t === `${entry}.*` || t === `${entry}/`;
  });
  for (const entry of [...info.ignore, '.env', '.keelwright/snapshots', '.claude/settings.local.json']) if (!ignored(entry)) add('hygiene', `.gitignore doesn't ignore ${entry}`);
  if (['web', 'mobile', 'ai'].includes(type ?? 'web') && !existsSync(join(root, '.env.example'))) add('hygiene', 'no .env.example');

  // --- git hooks: gitleaks on staged changes, Conventional Commits on the message (4.1) ---------
  const tl = tooling(root, files, ['node', 'python', 'rust', 'dart'].includes(tc) ? dependencies(root, tc) : []);
  const preCommit = declared('hook:pre-commit').flatMap((f) => present(f.paths));
  const commitMsg = declared('hook:commit-msg').flatMap((f) => present(f.paths));
  const hookFiles = [...new Set([...preCommit, ...commitMsg, ...tl.hooks.flatMap((h) => h.evidence)])].filter((f) => isFile(root, f));
  if (!hookFiles.length) add('hooks', 'no git hooks — the hook manager\'s stack pack names its files (Scaffold → Files, kinds hook:pre-commit and hook:commit-msg)');
  else {
    if (!(preCommit.length ? preCommit : hookFiles).some((f) => /gitleaks/.test(read(root, f) ?? ''))) add('hooks', 'no pre-commit hook runs gitleaks on staged changes');
    if (!commitMsg.length && !tl.commits.length) add('hooks', 'no Conventional Commits check on the commit message (the hook manager\'s pack: kind hook:commit-msg)');
  }
  const preCommitConfig = read(root, '.pre-commit-config.yaml');
  if (preCommitConfig) checkPreCommit(preCommitConfig, add);

  // --- CI: any service; check, gitleaks, and for web the build and the E2E tests -----------------
  const ciFiles = [...new Set([...tl.ciFiles, ...declared('ci').flatMap((f) => present(f.paths))])];
  if (!ciFiles.length) add('ci', 'no CI configuration — the CI service\'s pack names its file (Scaffold → Files, kind ci)');
  const ci = ciFiles.map((f) => read(root, f) ?? '').join('\n');
  // GitHub Actions: every third-party action pinned to a commit SHA.
  for (const m of ci.matchAll(/uses:\s*([^\s#]+)/g)) {
    const ref = m[1];
    if (ref.startsWith('./') || ref.startsWith('docker://')) continue;
    if (!/@[0-9a-f]{40}$/.test(ref)) add('ci', `action ${ref} is not pinned to a commit SHA`);
  }
  if (ciFiles.length) {
    if (!/gitleaks/.test(ci)) add('ci', 'CI doesn\'t run gitleaks');
    // With restricted permissions the gitleaks action gets a 403 on pull requests unless it may read them.
    if (/gitleaks\/gitleaks-action/.test(ci) && /^\s*permissions:/m.test(ci) && !/pull-requests:\s*(read|write)/.test(ci))
      add('ci', 'the gitleaks job needs `pull-requests: read` — the workflow restricts permissions, and the action lists a pull request\'s commits');
    const runs = (task) => {
      const cmd = taskCommand(tc, task, { tasks: own });
      if (cmd && ci.includes(cmd)) return true;
      if (tc === 'node') return new RegExp(`${PACKAGE_RUNNER.source}${task}\\b`).test(ci);
      return new RegExp(`\\b(poe|just)\\s+${taskName(tc, task)}\\b`).test(ci);
    };
    if (tc !== 'editor' && !runs('check')) add('ci', `CI doesn't run the check task${taskCommand(tc, 'check', { tasks: own }) ? ` (${taskCommand(tc, 'check', { tasks: own })})` : ''}`);
    if (web && tc !== 'editor' && !/test[:-]e2e/.test(ci) && !runs('test:e2e')) add('ci', 'CI doesn\'t run the E2E tests');
    if (web && tc !== 'editor' && !runs('build')) add('ci', 'CI doesn\'t build');
  }
  // Dependency updates: Dependabot or Renovate, covering the toolchain's packages and the CI actions.
  const dependabot = read(root, '.github/dependabot.yml') ?? read(root, '.github/dependabot.yaml');
  if (!tl.dependencyUpdates.length) add('ci', 'no dependency updates (Dependabot or Renovate)');
  else if (dependabot) {
    const ecosystems = [...dependabot.matchAll(/package-ecosystem:\s*["']?([\w-]+)/g)].map((m) => m[1]);
    const wanted = [...info.dependabot, ...(preCommitConfig && !info.dependabot.includes('pre-commit') ? ['pre-commit'] : []), ...(tl.ci.some((c) => c.name === 'GitHub Actions') ? ['github-actions'] : [])];
    for (const e of wanted) {
      if (ecosystems.includes(e)) continue;
      if (tc === 'node' && e === 'npm') add('ci', 'Dependabot doesn\'t update npm packages');
      else if (e === 'github-actions') add('ci', 'Dependabot doesn\'t update GitHub Actions');
      else add('ci', `Dependabot doesn't update ${e}`);
    }
  }

  // --- tests: one unit test; for web, an end-to-end test ------------------------------------------
  const e2eDeclared = declared('test:e2e');
  const e2e = [...e2eDeclared.flatMap((f) => present(f.paths)), ...files.filter((f) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(f) && /e2e/.test(f))];
  if (web && tc !== 'editor' && !e2e.length) add('tests', `no end-to-end test${e2eDeclared.length ? ` (${e2eDeclared.flatMap((f) => f.paths).join(' or ')})` : ' — the end-to-end tool\'s pack names where they live (Scaffold → Files, kind test:e2e)'}`);
  const unitDeclared = declared('test:unit');
  const unitFiles = unitDeclared.flatMap((f) => present(f.paths));
  if (!unitFiles.length && info.unitTest) {
    const unit = files.filter((f) => info.unitTest.test(f) && !/e2e/.test(f));
    const found = info.unitTestContent ? unit.some((f) => info.unitTestContent.test(read(root, f) ?? '')) : unit.length > 0;
    if (!found) add('tests', `no unit test (${unitDeclared.length ? unitDeclared.flatMap((f) => f.paths).join(' or ') : { node: '*.test.ts', python: 'tests/test_*.py', dart: 'test/*_test.dart', rust: '#[test] in src/ or tests/', godot: 'test/test_*.gd' }[tc]})`);
  } else if (!unitFiles.length && unitDeclared.length) add('tests', `no unit test (${unitDeclared.flatMap((f) => f.paths).join(' or ')})`);

  // --- generated theme -------------------------------------------------------------------------
  const tokens = read(root, 'design/tokens.json');
  if (tokens && !['editor', 'godot', 'python', 'rust', 'other'].includes(tc)) {
    const generated = files.filter((f) => themeFor(f)).filter((f) => GENERATED.test(read(root, f)));
    if (!generated.length) add('theme', 'no theme file generated from design/tokens.json');
    for (const f of generated) if (read(root, f) !== themeFor(f)(tokens)) add('theme', `${f} is out of date with design/tokens.json`);
  }

  // --- database: the first migration holds the schema ---------------------------------------------
  const schema = read(root, 'docs/architecture/schema.sql');
  if (schema) {
    // The migration tool's pack says where migrations live; else any SQL file in a migrations folder.
    const fromPacks = declared('migration').flatMap((f) => present(f.paths)).filter((f) => f.endsWith('.sql'));
    const migrations = (fromPacks.length ? fromPacks : files.filter((f) => /(^|\/)migrations\/(.+\/)?[^/]+\.sql$/.test(f))).sort();
    if (!migrations.length) add('database', 'docs/architecture/schema.sql exists but there is no SQL migration (the migration tool\'s pack: Scaffold → Files, kind migration; or a migrations/ folder)');
    else {
      const first = read(root, migrations[0]).toLowerCase();
      for (const m of schema.matchAll(/create table\s+(?:if not exists\s+)?([\w."]+)/gi)) {
        if (!first.includes(m[1].toLowerCase().replace(/"/g, ''))) add('database', `table ${m[1]} from schema.sql is not in the first migration`);
      }
    }
  }
  return issues;
}

function checkNode(root, { versions, web, library, add }) {
  const pkgText = read(root, 'package.json');
  if (!pkgText) {
    add('package', 'no package.json');
    return;
  }
  const pkg = JSON.parse(pkgText);
  const scripts = pkg.scripts ?? {};
  const required = web ? REQUIRED_SCRIPTS : requiredTasks('node', library ? 'library' : null);
  for (const s of required) if (!scripts[s]) add('scripts', `npm script "${s}" is missing`);
  if (existsSync(join(root, 'design/tokens.json')) && !scripts.tokens) add('scripts', 'npm script "tokens" is missing (regenerates the theme from design/tokens.json)');

  // A published library declares ranges for what its users install (the resolved version as the
  // lower bound); everything it only develops with is exact.
  const exactOnly = library ? { ...pkg.devDependencies } : { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [name, range] of Object.entries(exactOnly)) {
    if (!EXACT.test(range)) add('versions', `${name} "${range}" is not an exact version`);
    else if (versions[name] && !range.endsWith(versions[name])) add('versions', `${name} ${range} differs from the resolved ${versions[name]}`);
  }
  if (library) {
    for (const [name, range] of Object.entries(pkg.dependencies ?? {})) {
      if (versions[name] && !String(range).includes(versions[name])) add('versions', `${name} "${range}" should have the resolved ${versions[name]} as its lower bound (e.g. ^${versions[name]})`);
    }
  }
  if (!pkg.engines?.node) add('versions', 'package.json has no engines.node');
  const node = versions.node ?? versions['Node.js'];
  const nvm = read(root, '.nvmrc') ?? read(root, '.node-version');
  if (!nvm) add('versions', 'no .nvmrc or .node-version');
  else if (node && nvm.trim().replace(/^v/, '') !== node && nvm.trim().replace(/^v/, '') !== node.split('.')[0]) add('versions', `.nvmrc says ${nvm.trim()}, the resolved Node.js is ${node}`);
  if (!anyOf(root, TOOLCHAIN.node.lockfiles)) add('versions', 'no lockfile');
  // npm writes ranges unless told otherwise; the exact-version policy needs save-exact.
  if (existsSync(join(root, 'package-lock.json')) && !/save-exact\s*=\s*true/.test(read(root, '.npmrc') ?? '')) add('versions', '.npmrc should set save-exact=true');
}

function checkPython(root, { versions, library, add }) {
  const deps = pyprojectDependencies(read(root, 'pyproject.toml') ?? '');
  const name = (d) => /^([A-Za-z0-9][\w.-]*)/.exec(d)?.[1]?.toLowerCase();
  const exactOnly = library ? deps.dev : [...deps.runtime, ...deps.dev];
  for (const d of exactOnly) {
    if (!/==\s*[\d.]+(\s*;.*)?$/.test(d)) add('versions', `"${d}" is not an exact version (==)`);
    else {
      const resolved = versions[name(d)];
      if (resolved && !d.includes(`==${resolved}`)) add('versions', `${d} differs from the resolved ${resolved}`);
    }
  }
  if (library) {
    for (const d of deps.runtime) {
      const resolved = versions[name(d)];
      if (resolved && !d.includes(resolved)) add('versions', `"${d}" should have the resolved ${resolved} as its lower bound (e.g. >=${resolved})`);
    }
  }
  const pin = read(root, '.python-version')?.trim();
  if (pin && versions.python && !versions.python.startsWith(pin)) add('versions', `.python-version says ${pin}, the resolved Python is ${versions.python}`);
}

// The pre-commit framework's config (also run by prek): revisions pinned to a commit SHA, and the
// commit-msg hook type installed so the Conventional Commits check runs.
function checkPreCommit(config, add) {
  if (/conventional-pre-commit|stages:\s*\[?\s*commit-msg/.test(config) && !/default_install_hook_types:[^\n]*commit-msg|default_install_hook_types:\s*\n(\s*-\s*[\w-]+\s*\n)*\s*-\s*commit-msg/.test(config))
    add('hooks', 'default_install_hook_types should include commit-msg, so `pre-commit install` installs the commit message check');
  for (const m of config.matchAll(/^\s*-?\s*repo:\s*(\S+)\s*\n\s*rev:\s*['"]?([^\s'"#]+)/gm)) {
    if (['local', 'meta'].includes(m[1])) continue;
    if (!/^[0-9a-f]{40}$/.test(m[2])) add('hooks', `${m[1]} rev ${m[2]} is not pinned to a commit SHA (pre-commit autoupdate --freeze)`);
  }
}
