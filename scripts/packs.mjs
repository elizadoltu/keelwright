#!/usr/bin/env node
// Stack packs (spec 5.4) and decision packs (spec 4.8).
//
//   node packs.mjs list [--decision]                  available packs (user cache and shipped)
//   node packs.mjs plan <id>... [--refresh] [--root <dir>]
//                                                    reuse or research each stack pack, using the
//                                                    project's resolved versions (state.stack.versions)
//   node packs.mjs plan --decision <id>... [--refresh]
//                                                    reuse or research each decision pack
//   node packs.mjs install [--decision] <id>... [--root <dir>]
//                                                    copy the chosen packs into <project>/.keelwright/
//   node packs.mjs candidates <decision id> [--root <dir>]
//                                                    a decision pack's candidates: toolchain, whether
//                                                    KeelWright scaffolds it, stack packs, signals —
//                                                    from the project's copy when it has one
//   node packs.mjs validate <file>...                check a pack's structure, ratings or rules, and sources
//   node packs.mjs save <file>...                    copy reviewed packs into the user cache
//
// validate and save tell the two kinds apart by the front matter (a decision pack has `decision:`).
// --json prints machine-readable output.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableDecisionPacks, candidateSummary, installDecision, isDecisionPack, parseDecisionPack, planDecisions, projectDecisionDir, saveDecisionToCache, userDecisionDir, validateDecisionPack } from './lib/decisions.mjs';
import { availablePacks, choosePack, install, plan, saveToCache, userPackDir, validatePack } from './lib/packs.mjs';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const json = argv.includes('--json');
const refresh = argv.includes('--refresh');
const decision = argv.includes('--decision');
const rootIdx = argv.indexOf('--root');
const root = resolve(rootIdx >= 0 ? argv[rootIdx + 1] : process.cwd());
const [command, ...args] = argv.filter((a, i) => !a.startsWith('--') && (rootIdx < 0 || i !== rootIdx + 1));
const out = (human, data) => console.log(json ? JSON.stringify(data, null, 2) : human);
const fail = (msg) => {
  console.error(`error: ${msg}`);
  process.exit(1);
};

function stackVersions() {
  const p = join(root, '.keelwright', 'state.json');
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')).stack?.versions ?? {}) : {};
}

switch (command) {
  case 'list': {
    if (decision) {
      const rows = Object.values(availableDecisionPacks(PLUGIN_ROOT)).flatMap((list) => list.map((p) => ({ id: p.meta.id, decision: p.meta.decision, candidates: p.meta.candidates?.length ?? 0, researchedAt: p.meta.researchedAt, status: p.meta.status, location: p.location })));
      out(rows.length ? rows.map((r) => `${r.id.padEnd(20)} ${String(r.candidates).padStart(2)} candidates  ${r.researchedAt}  ${String(r.status).padEnd(9)} ${r.location}`).join('\n') : `No decision packs (user cache: ${userDecisionDir()})`, rows);
      break;
    }
    const packs = availablePacks(PLUGIN_ROOT);
    const rows = Object.values(packs).flatMap((list) => list.map((p) => ({ id: p.meta.id, major: p.meta.major, researchedAt: p.meta.researchedAt, status: p.meta.status, location: p.location })));
    out(rows.length ? rows.map((r) => `${r.id.padEnd(18)} major ${String(r.major).padEnd(4)} ${r.researchedAt}  ${r.status.padEnd(9)} ${r.location}`).join('\n') : `No packs (user cache: ${userPackDir()})`, rows);
    break;
  }
  case 'plan': {
    if (!args.length) fail('usage: plan [--decision] <id>... [--refresh]');
    const p = decision ? planDecisions(args, { pluginRoot: PLUGIN_ROOT, refresh }) : plan(args, stackVersions(), { pluginRoot: PLUGIN_ROOT, refresh });
    out(p.map((x) => `${x.id.padEnd(20)} ${x.action.padEnd(9)} ${x.reason}`).join('\n'), p);
    break;
  }
  case 'install': {
    if (!args.length) fail('usage: install [--decision] <id>...');
    if (decision) {
      const packs = availableDecisionPacks(PLUGIN_ROOT);
      const done = args.map((id) => (packs[id]?.[0] ? installDecision(packs[id][0], root) : fail(`no decision pack "${id}" — research it first`)));
      out(done.map((d) => `Installed ${d}`).join('\n'), done);
      break;
    }
    const packs = availablePacks(PLUGIN_ROOT);
    const versions = stackVersions();
    const done = args.map((id) => {
      const best = choosePack(packs[id], versions);
      if (!best) fail(`no pack "${id}" — research it first`);
      return install(best, root);
    });
    out(done.map((d) => `Installed ${d}`).join('\n'), done);
    break;
  }
  case 'candidates': {
    if (args.length !== 1) fail('usage: candidates <decision id>');
    // The project's copy is what its decisions were made from (spec 4.8); else the newest available.
    const own = join(projectDecisionDir(root), `${args[0]}.md`);
    const pack = existsSync(own) ? parseDecisionPack(readFileSync(own, 'utf8'), own) : availableDecisionPacks(PLUGIN_ROOT)[args[0]]?.[0];
    if (!pack) fail(`no decision pack "${args[0]}" — research it first`);
    const rows = candidateSummary(pack);
    out(rows.map((c) => `${c.id.padEnd(20)} ${(c.toolchain || '—').split(/[\s(,]/)[0].padEnd(8)} ${c.scaffold.padEnd(15)} ${c.stackPacks.join(', ') || '—'}`).join('\n'), rows);
    break;
  }
  case 'validate': {
    if (!args.length) fail('usage: validate <file>...');
    const results = args.map((f) => {
      const text = readFileSync(f, 'utf8');
      return { file: f, kind: isDecisionPack(text) ? 'decision' : 'stack', issues: isDecisionPack(text) ? validateDecisionPack(text) : validatePack(text) };
    });
    out(results.map((r) => `${r.issues.length ? 'FAIL' : 'ok  '} ${r.file}${r.issues.map((i) => `\n     - ${i}`).join('')}`).join('\n'), results);
    if (results.some((r) => r.issues.length)) process.exit(1);
    break;
  }
  case 'save': {
    if (!args.length) fail('usage: save <file>...');
    try {
      const saved = args.map((f) => (isDecisionPack(readFileSync(f, 'utf8')) ? saveDecisionToCache(f) : saveToCache(f)));
      out(saved.map((s) => `Saved ${s}`).join('\n'), saved);
    } catch (err) {
      fail(err.message);
    }
    break;
  }
  default:
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 20).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(command ? 1 : 0);
}
