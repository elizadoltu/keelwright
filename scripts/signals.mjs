#!/usr/bin/env node
// Maturity signals (spec 4.8), measured from the package registries, GitHub and status pages.
// They are free and read-only. The architecture step runs this for the shortlist on every run;
// what it prints is never cached in a decision pack.
//
//   node signals.mjs [--json] <spec>...
//   node signals.mjs [--json] --decision <id | pack file> [<candidate id>...] [--root <dir>]
//
//   npm:astro  pypi:fastapi  crates:clap  pub:go_router
//       the latest stable version and its date, the first release, stable releases in the last
//       12 months, downloads in the last 30 days and their trend, the licence, deprecation
//   github:withastro/astro
//       stars, archived, licence, last push, people who committed in the last 12 months, and
//       releases when the candidate has no registry package
//   status:www.githubstatus.com
//       incidents in the last 90 days by impact, from a Statuspage-compatible status page
//   go:…  nuget:…  maven:…   listed as skipped until KeelWright has those toolchains
//
// --decision reads the candidates' Signals facts from a decision pack. It looks for the project's
// copy in <root>/.keelwright/decision-packs/ first, then the cache and the shipped packs, or takes
// a file path, so a researcher can check a draft's specs. It measures every candidate unless
// candidate ids are given. A GITHUB_TOKEN or GH_TOKEN raises GitHub's limit of 60 requests an
// hour; a shortlist of a few candidates fits without one.
// Exits 1 if any spec could not be measured.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableDecisionPacks, candidateSummary, parseDecisionPack, projectDecisionDir } from './lib/decisions.mjs';
import { formatSignal, measureCandidates, measureSignals } from './lib/signals.mjs';
import { httpFetchJson } from './lib/versions.mjs';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(message);
  process.exit(2);
}

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const [, value] = args.splice(i, 2);
  if (!value) fail(`${name} needs a value`);
  return value;
};
const json = args.includes('--json');
if (json) args.splice(args.indexOf('--json'), 1);
const decision = flag('--decision');
const root = resolve(flag('--root') ?? process.cwd());

if (args.includes('--help') || args.includes('help') || (!decision && !args.length)) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 24).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(args.length || decision ? 0 : 2);
}

function loadPack(ref) {
  if (/\.md$/.test(ref) && existsSync(ref)) return parseDecisionPack(readFileSync(ref, 'utf8'), resolve(ref));
  const project = join(projectDecisionDir(root), `${ref}.md`);
  if (existsSync(project)) return parseDecisionPack(readFileSync(project, 'utf8'), project);
  return availableDecisionPacks(PLUGIN_ROOT)[ref]?.[0] ?? fail(`No decision pack "${ref}" (project copy, cache or shipped). List them with: node packs.mjs list --decision`);
}

let result;
let failed;
if (decision) {
  const pack = loadPack(decision);
  let rows = candidateSummary(pack);
  if (args.length) {
    const unknown = args.filter((id) => !rows.some((r) => r.id === id));
    if (unknown.length) fail(`Not a candidate in ${pack.meta.id}: ${unknown.join(', ')} (candidates: ${rows.map((r) => r.id).join(', ')})`);
    rows = args.map((id) => rows.find((r) => r.id === id));
  }
  result = { decision: pack.meta.id, ...(await measureCandidates(rows, { fetchJson: httpFetchJson })) };
  failed = result.candidates.some((c) => c.errors.length);
} else {
  result = await measureSignals(args, { fetchJson: httpFetchJson });
  failed = result.errors.length > 0;
}

if (json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(failed ? 1 : 0);
}

const out = [`Maturity signals, measured on ${result.measuredAt}${result.decision ? ` for ${result.decision}` : ''}`];
const block = ({ signals, skipped, errors }, indent) => {
  for (const s of signals) {
    const [first = '', ...rest] = formatSignal(s);
    out.push(`${indent}${s.spec.padEnd(34)} ${first}`, ...rest.map((l) => `${indent}${' '.repeat(35)}${l}`));
  }
  for (const s of skipped) out.push(`${indent}${s.spec.padEnd(34)} skipped: ${s.reason}`);
  for (const e of errors) out.push(`${indent}${e.spec.padEnd(34)} error: ${e.error}`);
};
if (result.candidates) {
  for (const c of result.candidates) {
    out.push('', `${c.id} — ${c.name}`);
    if (!c.signals.length && !c.skipped.length && !c.errors.length) out.push('  no signals declared (a hosted service without a status page)');
    block(c, '  ');
  }
} else {
  out.push('');
  block(result, '');
}
console.log(out.join('\n'));
process.exit(failed ? 1 : 0);
