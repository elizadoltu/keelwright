import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { projectHookConfig } from '../scripts/lib/hookconfig.mjs';
import { TOOLCHAIN, TOOLCHAINS, definedTasks, detectToolchain, requiredTasks, taskCommand } from '../scripts/lib/toolchains.mjs';

const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
function project(files) {
  const root = mkdtempSync(join(tmpdir(), 'keelwright-tc-'));
  dirs.push(root);
  for (const [f, c] of Object.entries(files)) {
    mkdirSync(join(root, f, '..'), { recursive: true });
    writeFileSync(join(root, f), c);
  }
  return root;
}

describe('toolchains', () => {
  test('every toolchain is defined', () => {
    assert.deepEqual(Object.keys(TOOLCHAIN).sort(), [...TOOLCHAINS, 'other'].sort());
  });

  test('task names and commands', () => {
    assert.equal(taskCommand('node', 'format:check'), 'npm run format:check');
    assert.equal(taskCommand('python', 'format:check'), 'uv run poe format-check');
    assert.equal(taskCommand('godot', 'test:e2e'), 'just test-e2e');
    assert.equal(taskCommand('editor', 'test'), null);
    assert.deepEqual(requiredTasks('node', 'web'), ['lint', 'format:check', 'typecheck', 'test', 'check', 'dev', 'build', 'test:e2e']);
    assert.ok(requiredTasks('rust', 'library').includes('build'));
    assert.ok(requiredTasks('python', 'ai').includes('eval'));
  });

  test('detects the toolchain from the state, else the manifest', () => {
    assert.equal(detectToolchain(project({ 'pubspec.yaml': '' })), 'dart');
    assert.equal(detectToolchain(project({ 'package.json': '{}', '.keelwright/state.json': JSON.stringify({ stack: { toolchain: 'godot' } }) })), 'godot');
    assert.equal(detectToolchain(project({})), null);
    assert.equal(detectToolchain(project({ 'go.mod': '', '.keelwright/state.json': JSON.stringify({ stack: { toolchain: 'go' } }) })), 'other', 'not scaffolded yet: a setup document');
  });

  test("an `other` toolchain runs the tech lead's commands", () => {
    const root = project({ '.keelwright/state.json': JSON.stringify({ stack: { toolchain: 'dotnet', tasks: { test: 'dotnet test', check: 'dotnet format --verify-no-changes && dotnet test' } } }) });
    assert.deepEqual(definedTasks(root, 'other').sort(), ['check', 'test']);
    assert.equal(taskCommand('other', 'test', { tasks: { test: 'dotnet test' } }), 'dotnet test');
    assert.equal(taskCommand('other', 'lint'), null);
    assert.deepEqual(requiredTasks('other', 'web'), ['lint', 'format:check', 'test', 'check', 'dev', 'build', 'test:e2e']);
  });

  test('reads poe tasks, justfile recipes and npm scripts', () => {
    const py = project({ 'pyproject.toml': '[project]\nname = "x"\n\n[tool.poe.tasks]\nlint = "ruff check ."\n"format-check" = "ruff format --check ."\n\n[tool.poe.tasks.check]\nsequence = ["lint"]\n\n[tool.ruff]\nline-length = 100\n' });
    assert.deepEqual(definedTasks(py, 'python').sort(), ['check', 'format-check', 'lint']);
    const just = project({ justfile: 'set shell := ["bash", "-c"]\n\n# Lint\nlint:\n  cargo clippy -- -D warnings\n\ntest *args:\n  cargo test {{args}}\n\n@check: lint test\n' });
    assert.deepEqual(definedTasks(just, 'rust'), ['lint', 'test', 'check']);
    assert.deepEqual(definedTasks(project({ 'package.json': '{"scripts":{"dev":"x"}}' }), 'node'), ['dev']);
  });
});

describe("the project's chosen tools", () => {
  const PLUGIN = fileURLToPath(new URL('..', import.meta.url));
  const pack = (id, { machine = [], onEdit = [] } = {}) =>
    [
      '---', `id: ${id}`, '---', '', '## Scaffold', '', '### Generator', '', 'None.', '',
      '### Files', '', '### Tasks', '',
      '### Machine', '', '| CLI | Check | Level | Why |', '|---|---|---|---|', ...machine, '',
      '### On edit', '', '| Files | Command | Reports |', '|---|---|---|', ...onEdit, '',
      '### CI', '', 'None.', '',
    ].join('\n');

  test("the hook config runs the packs' On edit commands, never an assumed formatter", () => {
    const biome = pack('biome', { onEdit: ['| `\\.(?:[cm]?[jt]sx?\\|json)$` | `node_modules/.bin/biome check --write {file}` | yes |'] });
    const root = project({ 'package.json': '{"devDependencies":{"prettier":"3.8.0"}}', '.keelwright/state.json': JSON.stringify({ stack: { toolchain: 'node' } }), '.keelwright/stack-packs/biome.md': biome });
    const cfg = projectHookConfig(root);
    assert.equal(cfg.source, 'packs');
    assert.deepEqual(cfg.onEdit, [{ files: '\\.(?:[cm]?[jt]sx?|json)$', run: ['node_modules/.bin/biome', 'check', '--write', '{file}'], report: true, label: 'biome' }]);
    assert.deepEqual(cfg.check.run, ['npm', 'run', 'check', '--silent']);
  });

  test('without packs, the tools the project has; a toolchain KeelWright does not scaffold runs the tech lead\'s check', () => {
    const found = projectHookConfig(project({ 'package.json': '{"devDependencies":{"prettier":"3.8.0"}}', '.prettierrc': '{}' }));
    assert.equal(found.source, 'project');
    assert.equal(found.onEdit[0].run[0], 'node_modules/.bin/prettier');
    assert.deepEqual(projectHookConfig(project({ 'package.json': '{}' })).onEdit, [], 'nothing chosen, nothing run');
    const other = projectHookConfig(project({ '.keelwright/state.json': JSON.stringify({ stack: { toolchain: 'go', tasks: { check: 'golangci-lint run && go test ./...' } } }) }));
    assert.deepEqual(other.check, { run: ['sh', '-c', 'golangci-lint run && go test ./...'], requires: null, label: 'golangci-lint run && go test ./...' });
    const cli = JSON.parse(execFileSync('node', [join(PLUGIN, 'scripts/toolchains.mjs'), 'hook-config', '--root', project({ 'Cargo.toml': '[package]\nedition = "2024"\n' })], { encoding: 'utf8' }));
    assert.deepEqual(cli.onEdit, [{ files: '\\.rs$', run: ['rustfmt', '--edition', '2024', '{file}'] }]);
  });

  test("preflight checks the CLIs the packs' Machine tables name", () => {
    const db = pack('somedb', {
      machine: [
        '| node | `node --version` | required | the database CLI runs on Node.js |',
        '| kw-no-such-cli | `kw-no-such-cli --version` | required | runs the local database (https://example.com/install) |',
        '| kw-no-such-container | `kw-no-such-container --version` | recommended | runs the database locally |',
        '| git | `git --version` | required | the hooks need it |',
      ],
    });
    const root = project({ '.keelwright/state.json': JSON.stringify({ stack: { toolchain: 'jvm', versions: {} } }), '.keelwright/stack-packs/somedb.md': db });
    const r = spawnSync('node', [join(PLUGIN, 'scripts/preflight.mjs'), '--root', root, '--json'], { encoding: 'utf8' });
    const rows = JSON.parse(r.stdout);
    const row = (what) => rows.find((x) => x.what === what);
    assert.equal(row('Toolchain').detail, 'other');
    assert.equal(row('jvm').level, 'recommended');
    assert.equal(row('node').level, 'ok');
    assert.deepEqual(row('kw-no-such-cli'), { level: 'required', what: 'kw-no-such-cli', detail: 'not installed — runs the local database (https://example.com/install) (the somedb pack)' });
    assert.equal(row('kw-no-such-container').level, 'recommended');
    assert.equal(rows.filter((x) => x.what === 'git').length, 1, 'a CLI KeelWright already checks is listed once');
    assert.equal(r.status, 1);
  });
});
