// The stack's decision record (spec 4.3), checked across the state and the documents:
// - the main decision: ADR-0002, naming the choice and the alternatives it was compared with,
//   from a decision pack;
// - each hard-to-reverse layer (HARD_TO_REVERSE, or marked `hard` by the tech lead): its own ADR,
//   naming the choice and the alternatives — leaving one out ("No database") is an ADR too;
// - every other layer chosen: a row in the Stack table (the architecture overview's, or ADR-0002's
//   when the project has no overview) with the alternatives compared and the deciding reason —
//   and no ADR of its own.
// An adopted project's stack was chosen before KeelWright (spec 7.3), so there is nothing to check.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HARD_TO_REVERSE } from './pipeline.mjs';

const DECISIONS = 'docs/decisions';
const OVERVIEW = 'docs/architecture/overview.md';
// A reason cites what drives it: a requirement, a client requirement, an ADR, or the team's preferences.
const CITES = /\b(?:US|FR|NFR|SC|TR|ADR)-\d+|\bteam\b/i;

function adrFile(root, number) {
  try {
    const f = readdirSync(join(root, DECISIONS)).find((n) => n.startsWith(`${number}-`) && n.endsWith('.md'));
    return f ? join(DECISIONS, f) : null;
  } catch {
    return null;
  }
}

// The rows of the Stack table in a document, as objects keyed by lowercase column name.
export function stackTable(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => /^##\s+Stack\s*$/i.test(l));
  if (start < 0) return null;
  const table = [];
  for (const l of lines.slice(start + 1)) {
    if (/^##\s/.test(l)) break;
    if (/^\s*\|/.test(l)) table.push(l);
  }
  if (table.length < 2) return [];
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = cells(table[0]).map((h) => h.toLowerCase());
  return table.slice(2).map((l) => Object.fromEntries(cells(l).map((c, i) => [head[i], c])));
}

const mentions = (text, name) => text.toLowerCase().includes(String(name).toLowerCase());

export function checkStackRecord(root) {
  const issues = [];
  const add = (issue) => issues.push({ issue });
  let state;
  try {
    state = JSON.parse(readFileSync(join(root, '.keelwright/state.json'), 'utf8'));
  } catch {
    return [{ issue: 'no .keelwright/state.json: run the check from the project root' }];
  }
  if (state.mode === 'adopt') return [];
  const stack = state.stack ?? {};
  const read = (rel) => (rel && existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : null);

  // The main decision.
  const p = stack.primary;
  const adr2 = adrFile(root, '0002');
  const adr2Text = read(adr2);
  if (!p?.choice) add('no main decision in the state: STATE set stack \'{"primary": {"choice": …, "compared": […], "decisionPack": …}}\'');
  else {
    if (!p.compared?.length) add(`main decision ${p.choice}: no alternatives compared (primary.compared)`);
    if (!p.decisionPack) add(`main decision ${p.choice}: no decision pack recorded (primary.decisionPack, e.g. web-framework@2026-12-20)`);
    if (!adr2Text) add('no ADR-0002 (docs/decisions/0002-*.md): it records the main decision');
    else for (const name of [p.choice, ...(p.compared ?? [])]) if (!mentions(adr2Text, name)) add(`ADR-0002 doesn't name ${name} (the main decision's ${name === p.choice ? 'choice' : 'alternatives'})`);
  }

  // The layers.
  const documents = state.documents ?? [];
  const tableDoc = documents.includes('architecture-overview') && read(OVERVIEW) ? OVERVIEW : adr2;
  const rows = tableDoc ? stackTable(read(tableDoc) ?? '') : null;
  const where = tableDoc === OVERVIEW ? 'the overview' : 'ADR-0002';
  for (const [id, c] of Object.entries(stack.layers ?? {})) {
    const hard = HARD_TO_REVERSE.includes(id) || c.hard === true;
    const left = String(c.choice ?? '').toLowerCase() === 'none';
    if (!c.choice) {
      add(`layer ${id}: no choice ("none" when the project doesn't need it)`);
      continue;
    }
    if (left && !c.reason) add(`layer ${id}: left out without a reason`);
    if (!left && !c.compared?.length) add(`layer ${id}: no alternatives compared`);
    if (hard) {
      const file = c.adr ? adrFile(root, c.adr) : null;
      if (!c.adr) add(`layer ${id} is hard to reverse: it needs its own ADR (layers.${id}.adr)${left ? `, e.g. "No ${id}"` : ''}`);
      else if (!file) add(`layer ${id}: ADR-${c.adr} doesn't exist in ${DECISIONS}/`);
      else {
        const text = read(file);
        for (const name of left ? [] : [c.choice, ...(c.compared ?? [])]) if (!mentions(text, name)) add(`layer ${id}: ADR-${c.adr} doesn't name ${name}`);
      }
      continue;
    }
    if (c.adr) add(`layer ${id} isn't hard to reverse: a row in the Stack table, not an ADR (or mark it "hard": true if it is)`);
    if (left) continue;
    if (rows === null) {
      add(`layer ${id}: no "## Stack" table in ${where ?? 'the overview or ADR-0002'}`);
      continue;
    }
    const row = rows.find((r) => String(r.layer ?? '').replace(/`/g, '').trim() === id);
    if (!row) add(`layer ${id}: no row in the Stack table in ${where} (its Layer cell is the decision id, \`${id}\`)`);
    else {
      if (!row.compared || /^[—-]?$/.test(row.compared)) add(`Stack table, ${id}: no alternatives in Compared`);
      if (!row.why || !CITES.test(row.why)) add(`Stack table, ${id}: Why must cite the requirement IDs (or the team's preferences) behind the choice`);
    }
  }
  return issues;
}
