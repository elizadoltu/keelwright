import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, test } from 'node:test';
import { HARD_TO_REVERSE, PROJECT_TYPES } from '../scripts/lib/pipeline.mjs';
import { checkStackRecord, stackTable } from '../scripts/lib/stackrecord.mjs';

const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const DOCCHECK = join(import.meta.dirname, '../scripts/doccheck.mjs');

const STACK = {
  primary: { choice: 'Astro', compared: ['Next.js', 'TanStack Start'], decisionPack: 'web-framework@2026-12-20' },
  layers: {
    database: { choice: 'none', reason: 'nothing is stored', adr: '0003' },
    hosting: { choice: 'Netlify', compared: ['Vercel', 'Cloudflare'], adr: '0004' },
    styling: { choice: 'Tailwind CSS', compared: ['CSS Modules'], reason: 'team skill' },
    'unit-testing': { choice: 'Vitest', compared: ['Jest'] },
    email: { choice: 'none', reason: 'no story sends email' },
  },
};
const OVERVIEW_TABLE = [
  '## Stack',
  '',
  '| Layer | Choice | Version | Compared | Why | ADR |',
  '|---|---|---|---|---|---|',
  '| `web-framework` | Astro | 7.5.2 | Next.js, TanStack Start | — | ADR-0002 |',
  '| `hosting` | Netlify | — | Vercel, Cloudflare | — | ADR-0004 |',
  '| `styling` | Tailwind CSS | 4.2.0 | CSS Modules | the team knows it well (team: Tailwind, strong) | — |',
  '| `unit-testing` | Vitest | 4.1.0 | Jest | runs with the build tool; NFR-002 | — |',
  '',
  'Versions resolved on: 2026-12-20',
  '',
  '## System context and containers',
].join('\n');

function project({ stack = STACK, documents = ['prd', 'adr', 'architecture-overview'], files = {}, mode } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'keelwright-stackrecord-'));
  dirs.push(root);
  const all = {
    '.keelwright/state.json': JSON.stringify({ ...(mode ? { mode } : {}), documents, stack }),
    'docs/decisions/0002-use-astro-for-the-site.md': '# 0002. Use Astro for the site\n\nCompared Astro with Next.js and TanStack Start.\n',
    'docs/decisions/0003-no-database.md': '# 0003. No database\n',
    'docs/decisions/0004-host-on-netlify.md': '# 0004. Host on Netlify\n\nNetlify, Vercel and Cloudflare were compared.\n',
    'docs/architecture/overview.md': `# Overview\n\n${OVERVIEW_TABLE}\n`,
    ...files,
  };
  for (const [rel, text] of Object.entries(all)) {
    if (text === null) continue;
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}
const issues = (opts) => checkStackRecord(project(opts)).map((i) => i.issue);

describe('the stack decision record', () => {
  test('a complete record passes', () => {
    assert.deepEqual(issues(), []);
  });

  test('the main decision: alternatives, a decision pack and ADR-0002 naming them', () => {
    assert.deepEqual(issues({ stack: { ...STACK, primary: { choice: 'Astro' } } }), ['main decision Astro: no alternatives compared (primary.compared)', 'main decision Astro: no decision pack recorded (primary.decisionPack, e.g. web-framework@2026-12-20)']);
    assert.deepEqual(issues({ files: { 'docs/decisions/0002-use-astro-for-the-site.md': '# 0002. Use Astro\n\nAstro over Next.js.\n' } }), ["ADR-0002 doesn't name TanStack Start (the main decision's alternatives)"]);
    assert.match(issues({ files: { 'docs/decisions/0002-use-astro-for-the-site.md': null }, documents: ['prd'] })[0], /no ADR-0002/);
    assert.match(issues({ stack: { layers: {} } })[0], /no main decision in the state/);
  });

  test('a hard-to-reverse layer has its own ADR naming what was compared; leaving it out is an ADR too', () => {
    const layers = { ...STACK.layers, database: { choice: 'none', reason: 'nothing is stored' }, hosting: { choice: 'Netlify', compared: ['Vercel', 'Fly.io'], adr: '0004' }, auth: { choice: 'Clerk', compared: ['Auth.js'], adr: '0009' } };
    assert.deepEqual(issues({ stack: { ...STACK, layers } }), ['layer database is hard to reverse: it needs its own ADR (layers.database.adr), e.g. "No database"', "layer hosting: ADR-0004 doesn't name Fly.io", "layer auth: ADR-0009 doesn't exist in docs/decisions/"]);
  });

  test('the tech lead can mark another layer hard; a layer that is not gets a row, not an ADR', () => {
    const layers = { ...STACK.layers, styling: { ...STACK.layers.styling, adr: '0005' }, search: { choice: 'Meilisearch', compared: ['Typesense'], adr: '0005', hard: true } };
    const files = { 'docs/decisions/0005-use-meilisearch.md': '# 0005. Use Meilisearch\n\nOver Typesense.\n' };
    assert.deepEqual(issues({ stack: { ...STACK, layers }, files }), ['layer styling isn\'t hard to reverse: a row in the Stack table, not an ADR (or mark it "hard": true if it is)']);
  });

  test('every other layer: a row with the alternatives and a reason citing what drives it', () => {
    const layers = { ...STACK.layers, 'lint-format': { choice: 'Biome', compared: ['ESLint with Prettier'] }, 'e2e-testing': { choice: 'Playwright', compared: [] } };
    const table = OVERVIEW_TABLE.replace('| `unit-testing` | Vitest | 4.1.0 | Jest | runs with the build tool; NFR-002 | — |', '| `unit-testing` | Vitest | 4.1.0 | — | fast | — |');
    assert.deepEqual(issues({ stack: { ...STACK, layers }, files: { 'docs/architecture/overview.md': `# Overview\n\n${table}\n` } }), [
      'Stack table, unit-testing: no alternatives in Compared',
      "Stack table, unit-testing: Why must cite the requirement IDs (or the team's preferences) behind the choice",
      'layer lint-format: no row in the Stack table in the overview (its Layer cell is the decision id, `lint-format`)',
      'layer e2e-testing: no alternatives compared',
      'layer e2e-testing: no row in the Stack table in the overview (its Layer cell is the decision id, `e2e-testing`)',
    ]);
  });

  test('without an overview, the Stack table is in ADR-0002', () => {
    const adr = `# 0002. Use Astro\n\nAstro, Next.js, TanStack Start.\n\n${OVERVIEW_TABLE}\n`;
    assert.deepEqual(issues({ documents: ['prd', 'adr'], files: { 'docs/architecture/overview.md': null, 'docs/decisions/0002-use-astro-for-the-site.md': adr } }), []);
    assert.match(issues({ documents: ['prd', 'adr'], files: { 'docs/architecture/overview.md': null } }).join('\n'), /layer styling: no "## Stack" table in ADR-0002/);
  });

  test('a layer left out needs a reason, not a row; an adopted project is not checked', () => {
    assert.deepEqual(issues({ stack: { ...STACK, layers: { ...STACK.layers, email: { choice: 'none' } } } }), ['layer email: left out without a reason']);
    assert.deepEqual(issues({ mode: 'adopt', stack: { primary: { choice: 'Express', compared: [] } } }), []);
  });

  test('the Stack table is read by its column names', () => {
    assert.deepEqual(stackTable('## Stack\n\n| ADR | Why | Layer |\n|---|---|---|\n| ADR-0004 | x | `hosting` |\n'), [{ adr: 'ADR-0004', why: 'x', layer: '`hosting`' }]);
    assert.equal(stackTable('# No stack here'), null);
  });

  test('doccheck stack:<root>', () => {
    const ok = spawnSync('node', [DOCCHECK, `stack:${project()}`], { encoding: 'utf8' });
    assert.equal(ok.status, 0);
    const bad = spawnSync('node', [DOCCHECK, `stack:${project({ stack: { ...STACK, primary: { ...STACK.primary, compared: [] } } })}`], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /FAIL stack:.*\n {5}- main decision Astro: no alternatives compared/);
  });
});

describe('the stack references (reference/<type>-stack.md)', () => {
  const shipped = JSON.parse(readFileSync(new URL('../decision-packs/shipped.json', import.meta.url), 'utf8')).packs.map((p) => p.id);
  for (const type of PROJECT_TYPES) {
    test(`${type}: no defaults; every layer a decision id; an ADR exactly for the hard-to-reverse ones`, () => {
      const text = readFileSync(new URL(`../reference/${type}-stack.md`, import.meta.url), 'utf8');
      assert.doesNotMatch(text, /\bdefault\b|stop at the first match|keep \/ remove|right-siz/i, 'no defaults, ordered candidates or right-sizing against defaults');
      const rows = text.slice(text.indexOf('| Layer | Decision | Needed when | ADR |')).split('\n').slice(2).filter((l) => l.startsWith('|'));
      assert.ok(rows.length >= 5, 'a layer table');
      const main = rows.filter((r) => r.trim().endsWith('| ADR-0002 |'));
      assert.ok(main.length >= 1, 'the main decision is ADR-0002');
      for (const row of rows) {
        const [, , decision, , adr] = row.split('|').map((c) => c.trim());
        const ids = [...decision.matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]);
        assert.ok(ids.length, `${row}: names its decision ids`);
        for (const id of ids) assert.ok(shipped.includes(id) || /no shipped pack/.test(decision), `${type}: ${id} is a shipped decision or says it has no shipped pack`);
        if (adr === 'own ADR') assert.deepEqual(ids.filter((id) => !HARD_TO_REVERSE.includes(id)), [], `${type}: ${ids} has its own ADR, so it is hard to reverse`);
        if (adr === '—') assert.deepEqual(ids.filter((id) => HARD_TO_REVERSE.includes(id)), [], `${type}: ${ids} is hard to reverse, so it has its own ADR`);
      }
    });
  }
});
