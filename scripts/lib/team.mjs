// Team preferences (spec 4.3): what the people who will build and maintain a project know, and the
// choices their company prefers, requires or avoids. One file per team: ~/.keelwright/team.json
// (KEELWRIGHT_HOME overrides the folder), or the shared file the profile's `teamFile` points to
// (e.g. in a company repository), which then replaces the personal one. A tech lead maintains it
// with /keelwright:profile team. It never holds names, email addresses or secrets.
//
//   skills    { technology, level: strong | some }        the team fit criterion, weighted
//   prefer    { layer, choice, reason }                    team fit, weighted
//   required  { layer, choice, reason }                    a hard constraint: a company standard
//   avoid     { layer, choice, reason }                    a hard constraint; the tech lead can
//                                                          override it with a reason in the ADR
//
// A layer is a decision pack id (decision-packs/shipped.json, or a pack in the user's cache), so
// the architecture step applies each entry to its decision.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { userDecisionDir } from './decisions.mjs';
import { home, load as loadProfile } from './profile.mjs';

export const KINDS = ['skills', 'prefer', 'required', 'avoid'];
export const LEVELS = ['strong', 'some'];
// The tech lead owns the team preferences (spec 5.7); a developer may be the whole team, and no
// role means everything, as before profiles.
export const WRITERS = ['tech-lead', 'developer'];

const FIELDS = { skills: ['technology', 'level'], prefer: ['layer', 'choice', 'reason'], required: ['layer', 'choice', 'reason'], avoid: ['layer', 'choice', 'reason'] };
const MAX = { technology: 80, level: 10, layer: 40, choice: 80, reason: 200 };
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const SECRETS = [
  /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_\w{20,}/,
  /\bsk-[\w-]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[\w-]{10,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  // A long token of letters and digits, as keys and passwords are; descriptions have spaces.
  /(?=[\w+/=-]*\d)(?=[\w+/=-]*[A-Za-z])[\w+/=-]{32,}/,
];

const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
const keyOf = (kind, e) => (kind === 'skills' ? e.technology : `${e.layer}: ${e.choice}`);

// The layers a preference can name: the shipped decisions and any researched into the user's cache.
export function knownLayers(pluginRoot = join(import.meta.dirname, '../..')) {
  const shipped = JSON.parse(readFileSync(join(pluginRoot, 'decision-packs/shipped.json'), 'utf8')).packs.map((p) => p.id);
  let cached = [];
  try {
    cached = readdirSync(userDecisionDir()).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  } catch {
    cached = [];
  }
  return [...new Set([...shipped, ...cached])];
}

// Where the team's preferences are: the profile's teamFile, else the personal file.
export function teamPath(dir = home()) {
  const teamFile = loadProfile(dir)?.teamFile;
  return teamFile ? { path: teamFile, source: 'teamFile' } : { path: join(dir, 'team.json'), source: 'personal' };
}

export const emptyTeam = () => ({ skills: [], prefer: [], required: [], avoid: [] });

export function loadTeam(path) {
  if (!existsSync(path)) return { exists: false, team: emptyTeam() };
  try {
    return { exists: true, team: { ...emptyTeam(), ...JSON.parse(readFileSync(path, 'utf8')) } };
  } catch (err) {
    return { exists: true, team: emptyTeam(), error: `${path} is not valid JSON: ${err.message}` };
  }
}

export function validateTeam(team, { layers = knownLayers() } = {}) {
  const issues = [];
  if (!team || typeof team !== 'object' || Array.isArray(team)) return ['the team file must be a JSON object'];
  for (const k of Object.keys(team)) if (![...KINDS, 'updatedAt'].includes(k)) issues.push(`unknown entry "${k}" (entries: ${KINDS.join(', ')})`);
  for (const kind of KINDS) {
    const list = team[kind] ?? [];
    if (!Array.isArray(list)) {
      issues.push(`${kind} must be a list`);
      continue;
    }
    list.forEach((e, i) => {
      const where = `${kind}[${i}]${e?.[FIELDS[kind][0]] ? ` (${keyOf(kind, e)})` : ''}`;
      if (!e || typeof e !== 'object') return issues.push(`${where}: must be an object with ${FIELDS[kind].join(', ')}`);
      for (const k of Object.keys(e)) if (!FIELDS[kind].includes(k)) issues.push(`${where}: unknown field "${k}" (fields: ${FIELDS[kind].join(', ')})`);
      for (const f of FIELDS[kind]) {
        const v = e[f];
        if (typeof v !== 'string' || !v.trim()) issues.push(`${where}: ${f} is missing`);
        else if (v.length > MAX[f]) issues.push(`${where}: ${f} is over ${MAX[f]} characters`);
      }
      if (kind === 'skills' && e.level && !LEVELS.includes(e.level)) issues.push(`${where}: level must be ${LEVELS.join(' or ')}`);
      if (e.layer && !layers.includes(e.layer)) issues.push(`${where}: layer "${e.layer}" is not a decision (${layers.join(', ')})`);
    });
    const keys = list.filter((e) => e && typeof e === 'object').map((e) => keyOf(kind, e).toLowerCase());
    for (const k of new Set(keys.filter((k, i) => keys.indexOf(k) !== i))) issues.push(`${kind}: "${k}" is listed twice`);
  }
  // Contradictions: a choice can't be both wanted and avoided, and a layer has one company standard.
  const rows = (kind) => (Array.isArray(team[kind]) ? team[kind] : []).filter((e) => e && typeof e === 'object');
  for (const a of rows('avoid')) {
    for (const kind of ['required', 'prefer']) if (rows(kind).some((e) => same(e.layer, a.layer) && same(e.choice, a.choice))) issues.push(`${a.layer}: ${a.choice} is both ${kind === 'required' ? 'required' : 'preferred'} and avoided`);
  }
  const standards = rows('required').map((e) => e.layer);
  for (const layer of new Set(standards.filter((l, i) => standards.indexOf(l) !== i))) issues.push(`required: layer "${layer}" has more than one company standard`);
  // Never people or secrets (spec 4.3).
  const text = JSON.stringify(team);
  if (EMAIL.test(text)) issues.push('the team file never holds an email address (spec 4.3)');
  if (SECRETS.some((re) => re.test(text))) issues.push('the team file never holds a secret: something looks like a key, token or password (spec 4.3)');
  return issues;
}

function write(path, team, { layers, now }) {
  const next = { updatedAt: now.slice(0, 10), ...Object.fromEntries(KINDS.map((k) => [k, team[k] ?? []])) };
  const issues = validateTeam(next, { layers });
  if (issues.length) throw new Error(`not saved:\n- ${issues.join('\n- ')}`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`);
  return next;
}

const editable = (role) => {
  if (role && !WRITERS.includes(role)) throw new Error('the team preferences are the tech lead\'s to change (spec 4.3, 5.7); ask them, or see them with `team show`');
};

// Adds an entry, replacing one with the same technology (skills) or the same layer and choice.
export function addEntry(kind, entry, { dir = home(), role = loadProfile(dir)?.role ?? null, layers = knownLayers(), now = new Date().toISOString() } = {}) {
  if (!KINDS.includes(kind)) throw new Error(`unknown kind "${kind}" (kinds: ${KINDS.join(', ')})`);
  editable(role);
  const { path } = teamPath(dir);
  const { team, error } = loadTeam(path);
  if (error) throw new Error(error);
  const clean = Object.fromEntries(FIELDS[kind].map((f) => [f, typeof entry[f] === 'string' ? entry[f].trim() : entry[f]]));
  team[kind] = [...(team[kind] ?? []).filter((e) => !same(keyOf(kind, e), keyOf(kind, clean))), clean];
  return { path, team: write(path, team, { layers, now }) };
}

// Removes the entry for a technology (skills) or a layer and choice; an unknown entry is an error.
export function removeEntry(kind, key, { dir = home(), role = loadProfile(dir)?.role ?? null, layers = knownLayers(), now = new Date().toISOString() } = {}) {
  if (!KINDS.includes(kind)) throw new Error(`unknown kind "${kind}" (kinds: ${KINDS.join(', ')})`);
  editable(role);
  const { path } = teamPath(dir);
  const { team, exists, error } = loadTeam(path);
  if (error) throw new Error(error);
  const kept = (team[kind] ?? []).filter((e) => !same(keyOf(kind, e), key));
  if (!exists || kept.length === (team[kind] ?? []).length) throw new Error(`no ${kind} entry "${key}" in ${path}`);
  return { path, team: write(path, { ...team, [kind]: kept }, { layers, now }) };
}

// One line per entry, as the ADRs quote them and `stack.preferences.used` records them.
export function describeEntry(kind, e) {
  if (kind === 'skills') return `skills: ${e.technology} (${e.level})`;
  return `${kind} ${e.layer}: ${e.choice} (${e.reason})`;
}

// Everything a command needs about the team preferences, in one call.
export function teamSummary(dir = home(), { layers } = {}) {
  const { path, source } = teamPath(dir);
  const { exists, team, error } = loadTeam(path);
  const issues = error ? [error] : exists ? validateTeam(team, { layers: layers ?? knownLayers() }) : [];
  return {
    path,
    source,
    exists,
    updatedAt: team.updatedAt ?? null,
    counts: Object.fromEntries(KINDS.map((k) => [k, Array.isArray(team[k]) ? team[k].length : 0])),
    entries: KINDS.flatMap((k) => (Array.isArray(team[k]) ? team[k] : []).filter((e) => e && typeof e === 'object').map((e) => describeEntry(k, e))),
    team,
    issues,
  };
}
