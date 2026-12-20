#!/usr/bin/env node
// Maintainer tool: research packs with headless Claude Code and write them into the plugin.
//
// Stack packs (spec 5.4), following steps/research-pack.md, into stack-packs/:
//   node scripts/research-pack.mjs --shipped [--only <id>...] [--concurrency <n>] [--max-cost <usd>]
//   node scripts/research-pack.mjs --id <id> --name <name> --packages <a,b> [--out <dir>]
// The resolved version of each pack's primary package is looked up live (latest stable).
// Costs money: roughly $1–3 per pack.
//
// Decision packs (spec 4.8), following steps/research-decision.md, into decision-packs/:
//   node scripts/research-pack.mjs --decision --shipped [--only <id>...] [--concurrency <n>] [--max-cost <usd>]
//   node scripts/research-pack.mjs --decision --id <id> --name <decision> --candidates <a,b,…> [--out <dir>]
// The candidates in decision-packs/shipped.json are where the research starts (spec 4.5); it may
// add or leave some out. Costs money — more than a stack pack, since each covers several candidates.
//
// Each pack runs in a temporary folder outside the repository; only a pack that passes validation
// is written. --max-cost stops starting new packs once the limit is spent.

import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claudeInvoke } from './lib/claude.mjs';
import { validateDecisionPack } from './lib/decisions.mjs';
import { validatePack } from './lib/packs.mjs';
import { httpFetchJson, resolveAll } from './lib/versions.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = ['WebSearch', 'WebFetch', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash(node:*)'];

function parseArgs(argv) {
  const o = { decision: false, shipped: false, only: [], concurrency: 3, maxCost: 40, out: null, id: null, name: null, packages: [], candidates: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const v = () => argv[++i];
    if (a === '--decision') o.decision = true;
    else if (a === '--shipped') o.shipped = true;
    else if (a === '--only') o.only.push(v());
    else if (a === '--concurrency') o.concurrency = Number(v());
    else if (a === '--max-cost') o.maxCost = Number(v());
    else if (a === '--out') o.out = resolve(v());
    else if (a === '--id') o.id = v();
    else if (a === '--name') o.name = v();
    else if (a === '--packages') o.packages = v().split(',');
    else if (a === '--candidates') o.candidates = v().split(',').map((c) => c.trim());
    else throw new Error(`unknown option ${a}`);
  }
  o.out ??= join(ROOT, o.decision ? 'decision-packs' : 'stack-packs');
  return o;
}

// Facts found earlier, for the research to verify (stack-packs/shipped.json `notes`).
const NOTES = JSON.parse(readFileSync(join(ROOT, 'stack-packs/shipped.json'), 'utf8')).notes ?? {};

async function researchOne(pack, o) {
  const primary = pack.packages[0].replace(/\/\*$/, '');
  const resolved = await resolveAll([primary.includes('*') ? pack.packages.find((p) => !p.includes('*')) : primary], { fetchJson: httpFetchJson });
  const version = resolved.packages[0]?.version;
  if (!version) return { id: pack.id, ok: false, cost: 0, detail: `could not resolve ${primary}: ${JSON.stringify(resolved.errors)}` };

  const work = mkdtempSync(join(tmpdir(), `keelwright-pack-${pack.id}-`));
  const outFile = join(work, `${pack.id}.md`);
  const prompt = [
    `Research one stack pack. Follow the procedure in ${join(ROOT, 'steps/research-pack.md')} exactly.`,
    '',
    `- Plugin root: ${ROOT}`,
    `- Pack id: ${pack.id}`,
    `- Name: ${pack.name}`,
    `- Packages (primary first): ${pack.packages.join(', ')}`,
    `- Resolved version of ${primary}: ${version} (major ${version.split('.')[0]})`,
    ...(NOTES[pack.id] ? [`- Known facts to verify: ${NOTES[pack.id]}`] : []),
    `- Template: ${join(ROOT, 'templates/stack-pack.md')}`,
    `- Output file: ${outFile}`,
    `- Today: ${new Date().toISOString().slice(0, 10)}`,
    '',
    'This pack is general-purpose (shipped with the plugin), not for one project: describe the technology as most projects should use it.',
    'Finish when the output file passes validation. Reply with one line: the number of rules and sources.',
  ].join('\n');

  const r = await claudeInvoke({ cwd: work, prompt, tools: TOOLS, maxTurns: 200, timeoutMs: 40 * 60_000 });
  let issues;
  try {
    issues = validatePack(readFileSync(outFile, 'utf8'));
  } catch {
    issues = ['no output file written'];
  }
  if (!issues.length) copyFileSync(outFile, join(o.out, `${pack.id}.md`));
  rmSync(work, { recursive: true, force: true });
  return { id: pack.id, ok: !issues.length, cost: r.total_cost_usd ?? 0, version, detail: issues.length ? issues.join('; ') : String(r.result ?? '').trim().split('\n').at(-1) };
}

async function researchOneDecision(pack, o) {
  const work = mkdtempSync(join(tmpdir(), `keelwright-decision-${pack.id}-`));
  const outFile = join(work, `${pack.id}.md`);
  const prompt = [
    `Research one decision pack. Follow the procedure in ${join(ROOT, 'steps/research-decision.md')} exactly.`,
    '',
    `- Plugin root: ${ROOT}`,
    `- Pack id: ${pack.id}`,
    `- Decision: ${pack.decision}`,
    `- Candidates to start from: ${pack.candidates.join('; ')}`,
    ...(pack.note ? [`- Scope: ${pack.note}`] : []),
    `- Template: ${join(ROOT, 'templates/decision-pack.md')}`,
    `- Output file: ${outFile}`,
    `- Today: ${new Date().toISOString().slice(0, 10)}`,
    '',
    'This pack is general-purpose (shipped with the plugin), not for one project: describe each candidate as it is, and leave the choice to each project.',
    'Finish when the output file passes validation. Reply with one line: the number of candidates, criteria, guard rules and sources.',
  ].join('\n');

  const r = await claudeInvoke({ cwd: work, prompt, tools: TOOLS, maxTurns: 300, timeoutMs: 60 * 60_000 });
  let issues;
  try {
    issues = validateDecisionPack(readFileSync(outFile, 'utf8'));
  } catch {
    issues = ['no output file written'];
  }
  if (!issues.length) copyFileSync(outFile, join(o.out, `${pack.id}.md`));
  rmSync(work, { recursive: true, force: true });
  return { id: pack.id, ok: !issues.length, cost: r.total_cost_usd ?? 0, detail: issues.length ? issues.join('; ') : String(r.result ?? '').trim().split('\n').at(-1) };
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  let packs;
  if (o.shipped) {
    packs = JSON.parse(readFileSync(join(ROOT, o.decision ? 'decision-packs/shipped.json' : 'stack-packs/shipped.json'), 'utf8')).packs;
    if (o.only.length) packs = packs.filter((p) => o.only.includes(p.id));
  } else if (o.decision) {
    if (!o.id || !o.name || !o.candidates.length) throw new Error('give --shipped, or --id, --name and --candidates');
    packs = [{ id: o.id, decision: o.name, candidates: o.candidates }];
  } else {
    if (!o.id || !o.name || !o.packages.length) throw new Error('give --shipped, or --id, --name and --packages');
    packs = [{ id: o.id, name: o.name, packages: o.packages }];
  }
  const research = o.decision ? researchOneDecision : researchOne;
  const queue = [...packs];
  const results = [];
  let spent = 0;
  async function worker() {
    while (queue.length && spent < o.maxCost) {
      const pack = queue.shift();
      console.log(`▶ ${pack.id}`);
      const r = await research(pack, o);
      spent += r.cost;
      results.push(r);
      console.log(`  ${r.ok ? 'ok  ' : 'FAIL'} ${r.id} ${r.version ?? ''} $${r.cost.toFixed(2)} — ${r.detail}`);
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, o.concurrency) }, worker));
  const skipped = queue.map((p) => p.id);
  console.log(`\nTotal $${spent.toFixed(2)}; ${results.filter((r) => r.ok).length}/${packs.length} written to ${o.out}${skipped.length ? `; not started (cost limit): ${skipped.join(', ')}` : ''}`);
  process.exit(results.every((r) => r.ok) && !skipped.length ? 0 : 1);
}

main().catch((err) => {
  console.error(`error: ${err.message}`);
  process.exit(1);
});
