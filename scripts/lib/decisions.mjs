// Decision packs (spec 4.8): one researched Markdown file per decision — the web framework, the
// database, hosting, … — describing the candidates, how each rates on the decision's criteria, when
// it fits and what rules it out. A pack describes; it never names a winner: each project weighs the
// criteria itself (spec 4.3).
//
// Shipped packs live in <plugin>/decision-packs/, packs researched on a user's machine in
// ~/.keelwright/decision-packs/ (or $KEELWRIGHT_HOME/decision-packs/), and the packs a project's
// decisions used are copied into <project>/.keelwright/decision-packs/, so the decisions can be
// checked later against what was known when they were made.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { placeholders, wordCount } from './doccheck.mjs';
import { parseFrontMatter, sectionBodies, SOURCE_KINDS } from './packs.mjs';
import { TOOLCHAINS } from './pipeline.mjs';

export const MAX_AGE_DAYS = 90;
export const BASE_WORDS = 1000;
export const WORDS_PER_CANDIDATE = 400;
export const SECTIONS = ['Summary', 'Criteria', 'Candidates', 'Guard rules', 'Left out', 'Sources'];
export const FACTS = ['What it is', 'Toolchain', 'Stack packs', 'Licence', 'Cost', 'Signals'];
const SOURCED_FACTS = ['What it is', 'Licence', 'Cost'];
export const CRITERION_KINDS = { capability: ['full', 'partial', 'none'], degree: ['high', 'medium', 'low'], fact: null };
// Every toolchain a candidate may need (spec 4.4). Those KeelWright scaffolds are TOOLCHAINS in
// pipeline.mjs except `editor`; the rest get a setup document (spec 5.5).
export const KNOWN_TOOLCHAINS = ['node', 'python', 'dart', 'rust', 'go', 'dotnet', 'jvm', 'godot', 'editor', 'other'];
export const SIGNAL_SPEC = /^(npm|pypi|crates|pub|go|nuget|maven|github):\S+$/;
const NONE = new Set(['—', '–', '-', '']);

// Ranking language: a pack describes, the project decides (spec 4.8, "Never a winner").
const RANKING = [
  /\bthe best\b(?!\s+practices?\b)/i,
  /\bbest (choice|option|fit|pick|overall|framework|tool|solution|bet)\b/i,
  /\b(we|I) recommend\b/i,
  /\bour recommendation\b/i,
  /\brecommended (choice|option|pick|default)\b/i,
  /\bdefault (choice|option|pick)\b/i,
  /\bgo-to\b/i,
  /\bwinners?\b/i,
  /\btop (pick|choice)\b/i,
  /\b(first|clear|obvious|safe) choice\b/i,
  /\b(you|teams|projects) should (choose|pick|prefer)\b/i,
  /\boverall (score|rating|winner)\b/i,
  /(?<![\d.])(10|\d(\.\d)?)\s*\/\s*10\b/,
  /★/,
];

export const userDecisionDir = () => join(process.env.KEELWRIGHT_HOME ?? join(homedir(), '.keelwright'), 'decision-packs');
export const projectDecisionDir = (root) => join(root, '.keelwright', 'decision-packs');
export const isDecisionPack = (text) => typeof parseFrontMatter(text)?.decision === 'string';

// What KeelWright can do with a candidate's toolchain (spec 5.5): scaffold it, or write a setup document.
export function scaffoldSupport(toolchain) {
  const t = String(toolchain ?? '').trim().split(/[\s(,]/)[0];
  if (NONE.has(t)) return 'not applicable';
  return TOOLCHAINS.includes(t) && t !== 'editor' ? 'scaffolded' : 'setup document';
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const cells = (line) => line.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim());

// The tables in a block of lines: each a header and its rows (separator lines dropped).
function tables(lines = []) {
  const out = [];
  let cur = null;
  for (const line of lines) {
    if (/^\s*\|/.test(line)) {
      if (/^\s*\|\s*:?-/.test(line)) continue;
      if (!cur) out.push((cur = { header: cells(line), rows: [] }));
      else cur.rows.push(cells(line));
    } else cur = null;
  }
  return out;
}

// Source IDs in a table's Sources cell ("S1, S3"), and citations in prose ("… [S1][S3]", "[S1, S3]") —
// only bracketed, so "Amazon S3" in a sentence isn't a citation.
const refs = (cell) => [...new Set(String(cell ?? '').match(/\bS\d+\b/g) ?? [])];
const citations = (text) => [...new Set([...String(text ?? '').matchAll(/\[(S\d+(?:\s*,\s*S\d+)*)\]/g)].flatMap((m) => m[1].split(/\s*,\s*/)))];
const lineOf = (lines, re) => lines.find((l) => re.test(l)) ?? null;

function parseCandidates(lines = []) {
  const blocks = [];
  let cur = null;
  for (const line of lines) {
    const h = /^###\s+(\S+)\s+[—–-]\s+(.+?)\s*$/.exec(line);
    if (h) blocks.push((cur = { id: h[1], name: h[2], lines: [] }));
    else if (/^###\s/.test(line)) blocks.push((cur = { id: null, name: line.replace(/^###\s+/, ''), lines: [] }));
    else if (cur) cur.lines.push(line);
  }
  return blocks.map((b) => {
    const t = tables(b.lines);
    const factsTable = t.find((x) => /^fact$/i.test(x.header[0]));
    const ratingsTable = t.find((x) => /^criterion$/i.test(x.header[0]));
    const facts = Object.fromEntries((factsTable?.rows ?? []).map(([k, v, s]) => [k, { value: v ?? '', sources: refs(s) }]));
    const ratings = (ratingsTable?.rows ?? []).map(([criterion, rating, evidence, s]) => ({ criterion, rating: rating ?? '', evidence: evidence ?? '', sources: refs(s) }));
    const fits = lineOf(b.lines, /^\*\*Fits when:\*\*/);
    const dealBreakers = lineOf(b.lines, /^\*\*Deal-breakers:\*\*/);
    return { id: b.id, name: b.name, facts, ratings, fits, dealBreakers };
  });
}

export function parseDecisionPack(text, file = null) {
  const meta = parseFrontMatter(text) ?? {};
  const sections = sectionBodies(text);
  const rowsOf = (name) => tables(sections[name])[0]?.rows ?? [];
  const criteria = rowsOf('Criteria').map(([id, name, kind, why]) => ({ id, name, kind: (kind ?? '').toLowerCase(), why }));
  const guardRules = rowsOf('Guard rules').map(([id, rule, candidates, s]) => ({ id, rule, candidates: (candidates ?? '').split(',').map((c) => c.trim()).filter(Boolean), sources: refs(s) }));
  const leftOut = rowsOf('Left out').map(([candidate, reason, s]) => ({ candidate, reason, sources: refs(s) }));
  const sources = rowsOf('Sources').map(([id, kind, candidate, title, url]) => ({ id, kind, candidate: candidate ?? '', title, url }));
  return { file, meta, sections: Object.keys(sections), criteria, candidates: parseCandidates(sections.Candidates), guardRules, leftOut, sources, text };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

// Lines a reader sees as prose: no front matter, code, URLs or Sources table.
function proseLines(text) {
  const out = [];
  let inFence = false;
  let inFront = false;
  let inSources = false;
  text.split('\n').forEach((raw, i) => {
    if (i === 0 && raw === '---') return void (inFront = true);
    if (inFront) return void (raw === '---' && (inFront = false));
    if (/^\s*```/.test(raw)) inFence = !inFence;
    if (/^##\s/.test(raw)) inSources = /^##\s+Sources\s*$/.test(raw);
    if (inFence || inSources) return;
    out.push({ line: i + 1, text: raw.replace(/`[^`\n]*`/g, '').replace(/https?:\/\/\S+/g, '') });
  });
  return out;
}

export function rankingLanguage(text) {
  const found = [];
  for (const { line, text: t } of proseLines(text)) {
    for (const re of RANKING) {
      const m = re.exec(t);
      if (m) found.push({ line, phrase: m[0] });
    }
  }
  return found;
}

export const maxWords = (candidates) => BASE_WORDS + WORDS_PER_CANDIDATE * Math.max(1, candidates);

export function validateDecisionPack(text) {
  const p = parseDecisionPack(text);
  const issues = [];
  const { meta } = p;
  const slug = /^[a-z0-9][a-z0-9-]*$/;

  if (!slug.test(meta.id ?? '')) issues.push('front matter: id must be a lowercase slug');
  if (!meta.decision) issues.push('front matter: decision is missing');
  const declared = Array.isArray(meta.candidates) ? meta.candidates : [];
  if (!declared.length) issues.push('front matter: candidates must be a non-empty list');
  for (const c of declared) if (!slug.test(c)) issues.push(`front matter: candidate "${c}" must be a lowercase slug`);
  if (new Set(declared).size !== declared.length) issues.push('front matter: candidates are listed twice');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.researchedAt ?? '')) issues.push('front matter: researchedAt must be YYYY-MM-DD');
  if (!['draft', 'reviewed'].includes(meta.status)) issues.push('front matter: status must be draft or reviewed');

  for (const s of SECTIONS) if (!p.sections.includes(s)) issues.push(`missing section "## ${s}"`);

  // Sources
  const sources = new Map();
  for (const s of p.sources) {
    if (!/^S\d+$/.test(s.id ?? '')) issues.push(`source "${s.id}": id must be S1, S2, …`);
    if (sources.has(s.id)) issues.push(`source ${s.id}: listed twice`);
    if (!SOURCE_KINDS.includes(s.kind)) issues.push(`source ${s.id}: kind must be one of ${SOURCE_KINDS.join(', ')}`);
    if (!NONE.has(s.candidate) && !declared.includes(s.candidate)) issues.push(`source ${s.id}: candidate "${s.candidate}" is not in the pack (use — for an independent source)`);
    if (!/^https:\/\/\S+$/.test(s.url ?? '')) issues.push(`source ${s.id}: url must be an https link`);
    sources.set(s.id, s);
  }
  if (!p.sources.length) issues.push('no sources');

  // A list of cited sources: known, and not community alone.
  const checkRefs = (where, ids, { required = true } = {}) => {
    if (!ids.length) {
      if (required) issues.push(`${where}: cites no source`);
      return;
    }
    for (const id of ids) if (!sources.has(id)) issues.push(`${where}: cites unknown source ${id}`);
    const kinds = ids.map((id) => sources.get(id)?.kind).filter(Boolean);
    if (kinds.length && kinds.every((k) => k === 'community')) issues.push(`${where}: relies on community sources only`);
  };

  // Criteria
  const criteria = new Map();
  if (p.criteria.length < 3) issues.push(`${p.criteria.length} criteria — at least 3`);
  for (const c of p.criteria) {
    if (!/^CR\d+$/.test(c.id ?? '')) issues.push(`criterion "${c.id}": id must be CR1, CR2, …`);
    if (criteria.has(c.id)) issues.push(`criterion ${c.id}: listed twice`);
    if (!(c.kind in CRITERION_KINDS)) issues.push(`criterion ${c.id}: kind must be capability, degree or fact`);
    if (/\bteam\b/i.test(c.name ?? '')) issues.push(`criterion ${c.id}: team fit is weighed per project from the team's preferences (spec 4.3), not in the pack`);
    criteria.set(c.id, c);
  }

  // Candidates
  const blocks = p.candidates;
  const blockIds = blocks.map((b) => b.id);
  for (const b of blocks) if (!b.id) issues.push(`candidate heading "### ${b.name}" must be "### <id> — <Name>"`);
  for (const c of declared) if (!blockIds.includes(c)) issues.push(`candidate ${c}: no "### ${c} — <Name>" section`);
  for (const id of blockIds) if (id && !declared.includes(id)) issues.push(`candidate ${id}: not in the front matter's candidates`);

  for (const b of blocks.filter((x) => x.id)) {
    const where = `candidate ${b.id}`;
    for (const f of FACTS) if (!b.facts[f]?.value) issues.push(`${where}: fact "${f}" is missing`);
    for (const f of SOURCED_FACTS) if (b.facts[f]?.value) checkRefs(`${where}, ${f}`, b.facts[f].sources);
    const toolchain = String(b.facts.Toolchain?.value ?? '').split(/[\s(,]/)[0];
    if (b.facts.Toolchain?.value && !NONE.has(toolchain) && !KNOWN_TOOLCHAINS.includes(toolchain)) issues.push(`${where}: toolchain "${toolchain}" must be one of ${KNOWN_TOOLCHAINS.join(', ')}, or —`);
    const signals = String(b.facts.Signals?.value ?? '').replace(/`/g, '');
    if (b.facts.Signals?.value && !NONE.has(signals.trim())) {
      for (const spec of signals.split(',').map((s) => s.trim()).filter(Boolean)) if (!SIGNAL_SPEC.test(spec)) issues.push(`${where}: signal "${spec}" must be <registry>:<name> (npm, pypi, crates, pub, go, nuget, maven, github), or —`);
    }

    const rated = new Set();
    for (const r of b.ratings) {
      const c = criteria.get(r.criterion);
      if (!c) {
        issues.push(`${where}: rates unknown criterion "${r.criterion}"`);
        continue;
      }
      if (rated.has(r.criterion)) issues.push(`${where}: rates ${r.criterion} twice`);
      rated.add(r.criterion);
      const allowed = CRITERION_KINDS[c.kind];
      if (allowed && !allowed.includes(r.rating.toLowerCase())) issues.push(`${where}, ${r.criterion}: rating "${r.rating}" must be ${allowed.join(', ')} (a ${c.kind} criterion)`);
      if (!allowed && NONE.has(r.rating)) issues.push(`${where}, ${r.criterion}: the value is missing`);
      checkRefs(`${where}, ${r.criterion}`, r.sources);
      const owners = r.sources.map((id) => sources.get(id)?.candidate).filter((o) => o !== undefined);
      if (owners.length && owners.every((o) => !NONE.has(o) && o !== b.id)) issues.push(`${where}, ${r.criterion}: rests only on other candidates' material (${[...new Set(owners)].join(', ')})`);
    }
    for (const id of criteria.keys()) if (!rated.has(id)) issues.push(`${where}: not rated on ${id}`);

    if (!b.fits) issues.push(`${where}: no "**Fits when:**" line`);
    else checkRefs(`${where}, fits when`, citations(b.fits));
    if (!b.dealBreakers) issues.push(`${where}: no "**Deal-breakers:**" line`);
    else checkRefs(`${where}, deal-breakers`, citations(b.dealBreakers), { required: !/none (found|known)/i.test(b.dealBreakers) });

    const cited = [...Object.values(b.facts).flatMap((f) => f.sources), ...b.ratings.flatMap((r) => r.sources), ...citations(b.fits), ...citations(b.dealBreakers)];
    const own = cited.filter((id) => sources.get(id)?.kind === 'official' && sources.get(id)?.candidate === b.id);
    if (!own.length) issues.push(`${where}: cites no official source of its own`);
  }

  // Guard rules and left-out candidates
  for (const g of p.guardRules) {
    if (!/^G\d{2}$/.test(g.id ?? '')) issues.push(`guard rule "${g.id}": id must be G01, G02, …`);
    if (!g.candidates.length) issues.push(`guard rule ${g.id}: names no candidate (or all)`);
    for (const c of g.candidates) if (c !== 'all' && !declared.includes(c)) issues.push(`guard rule ${g.id}: unknown candidate "${c}"`);
    checkRefs(`guard rule ${g.id}`, g.sources);
  }
  for (const l of p.leftOut) checkRefs(`left out ${l.candidate}`, l.sources);

  for (const r of rankingLanguage(text)) issues.push(`line ${r.line}: ranking language "${r.phrase}" — a decision pack describes; the project decides (spec 4.3)`);
  const words = wordCount(text);
  const limit = maxWords(declared.length);
  if (words > limit) issues.push(`${words} words — over the ${limit}-word limit for ${declared.length} candidates (tables included)`);
  for (const ph of placeholders(text)) issues.push(`line ${ph.line}: ${ph.issue}`);
  return issues;
}

// ---------------------------------------------------------------------------
// Finding packs and deciding what to research
// ---------------------------------------------------------------------------

function readDir(dir, location) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => ({ ...parseDecisionPack(readFileSync(join(dir, f), 'utf8'), join(dir, f)), location }))
    .filter((p) => p.meta.id && p.meta.decision);
}

// All available decision packs per id, newest research first; the user cache wins a tie.
export function availableDecisionPacks(pluginRoot) {
  const byId = {};
  for (const p of [...readDir(userDecisionDir(), 'user'), ...readDir(join(pluginRoot, 'decision-packs'), 'shipped')]) (byId[p.meta.id] ??= []).push(p);
  for (const list of Object.values(byId)) list.sort((a, b) => String(b.meta.researchedAt).localeCompare(String(a.meta.researchedAt)));
  return byId;
}

const ageDays = (date, now) => Math.floor((Date.parse(now) - Date.parse(date)) / 86_400_000);

// For each decision the project makes: reuse | research, with the reason.
export function planDecisions(ids, { pluginRoot, now = new Date().toISOString(), refresh = false, maxAgeDays = MAX_AGE_DAYS }) {
  const packs = availableDecisionPacks(pluginRoot);
  return ids.map((id) => {
    const best = packs[id]?.[0];
    if (!best) return { id, action: 'research', reason: 'no pack yet' };
    const base = { id, file: best.file, location: best.location, researchedAt: best.meta.researchedAt, candidates: best.meta.candidates?.length ?? 0 };
    if (refresh) return { ...base, action: 'research', reason: '--refresh' };
    const issues = validateDecisionPack(best.text);
    if (issues.length) return { ...base, action: 'research', reason: `existing pack is invalid: ${issues[0]}` };
    const age = ageDays(best.meta.researchedAt, now);
    if (age > maxAgeDays) return { ...base, action: 'research', reason: `${age} days old (limit ${maxAgeDays})` };
    return { ...base, action: 'reuse', reason: `${age} days old` };
  });
}

// The candidates of a pack as the architecture step needs them: toolchain, scaffold support, packs, signals.
export function candidateSummary(pack) {
  return pack.candidates
    .filter((c) => c.id)
    .map((c) => {
      const toolchain = c.facts.Toolchain?.value ?? '';
      const list = (v) => (NONE.has(String(v ?? '').trim()) ? [] : String(v).replace(/`/g, '').split(',').map((s) => s.trim()).filter(Boolean));
      return { id: c.id, name: c.name, toolchain, scaffold: scaffoldSupport(toolchain), stackPacks: list(c.facts['Stack packs']?.value), signals: list(c.facts.Signals?.value) };
    });
}

// Copy a pack into the project, or a reviewed pack into the user cache.
export function installDecision(pack, root) {
  mkdirSync(projectDecisionDir(root), { recursive: true });
  const dest = join(projectDecisionDir(root), `${pack.meta.id}.md`);
  copyFileSync(pack.file, dest);
  return dest;
}

export function saveDecisionToCache(file) {
  const text = readFileSync(file, 'utf8');
  const issues = validateDecisionPack(text);
  if (issues.length) throw new Error(`not saved, the pack has issues: ${issues.join('; ')}`);
  mkdirSync(userDecisionDir(), { recursive: true });
  const dest = join(userDecisionDir(), `${parseDecisionPack(text).meta.id}.md`);
  copyFileSync(file, dest);
  return dest;
}
