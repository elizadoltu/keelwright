import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { candidateSummary, maxWords, parseDecisionPack, planDecisions, rankingLanguage, saveDecisionToCache, scaffoldSupport, validateDecisionPack } from '../scripts/lib/decisions.mjs';

const dirs = [];
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), 'keelwright-decisions-'));
  dirs.push(d);
  return d;
};
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const CLI = fileURLToPath(new URL('../scripts/packs.mjs', import.meta.url));

function candidate(id, name, { toolchain = 'node', signals = `npm:${id}`, src = 'S1', ratings } = {}) {
  return [
    `### ${id} — ${name}`,
    '',
    '| Fact | Value | Sources |',
    '|---|---|---|',
    `| What it is | A web framework. | ${src} |`,
    `| Toolchain | ${toolchain} | |`,
    `| Stack packs | ${id} | |`,
    `| Licence | MIT | ${src} |`,
    `| Cost | Free and open source. | ${src} |`,
    `| Signals | ${signals} | |`,
    '',
    '| Criterion | Rating | Evidence | Sources |',
    '|---|---|---|---|',
    ...(ratings ?? [`| CR1 | full | Prerenders and renders on request per route. | ${src} |`, `| CR2 | high | Many integrations. | ${src} |`, `| CR3 | MIT | Licence file. | ${src} |`]),
    '',
    `**Fits when:** content-first sites with a few dynamic routes [${src}].`,
    '',
    `**Deal-breakers:** an app that renders most pages on request [${src}].`,
    '',
  ];
}

function pack({ id = 'web-framework', researchedAt = '2026-12-01', candidates, blocks, criteria, guard, leftOut, sources, summary = 'What the web framework decides.' } = {}) {
  const ids = candidates ?? ['astro', 'nextjs'];
  return [
    '---',
    `id: ${id}`,
    'decision: Web framework',
    `candidates: [${ids.join(', ')}]`,
    `researchedAt: ${researchedAt}`,
    'status: draft',
    '---',
    '',
    '# Decision pack: Web framework',
    '',
    '## Summary',
    '',
    summary,
    '',
    '## Criteria',
    '',
    '| ID | Criterion | Kind | Why it matters |',
    '|---|---|---|---|',
    ...(criteria ?? ['| CR1 | Rendering per route | capability | SEO and AI search |', '| CR2 | Ecosystem | degree | Integrations needed |', '| CR3 | Licence | fact | Commercial use |']),
    '',
    '## Candidates',
    '',
    ...(blocks ?? [...candidate('astro', 'Astro'), ...candidate('nextjs', 'Next.js', { src: 'S2' })]),
    '## Guard rules',
    '',
    '| ID | Guard rule | Candidates | Sources |',
    '|---|---|---|---|',
    ...(guard ?? ["| G01 | `output: 'export'` disables middleware and Server Actions. | nextjs | S2 |"]),
    '',
    '## Left out',
    '',
    '| Candidate | Reason | Sources |',
    '|---|---|---|',
    ...(leftOut ?? ['| Gatsby | No stable release in 12 months. | S3 |']),
    '',
    '## Sources',
    '',
    '| ID | Kind | Candidate | Title | URL |',
    '|---|---|---|---|---|',
    ...(sources ?? [
      '| S1 | official | astro | Astro docs | https://docs.astro.build/ |',
      '| S2 | official | nextjs | Next.js docs | https://nextjs.org/docs |',
      '| S3 | official | — | Gatsby on npm | https://www.npmjs.com/package/gatsby |',
    ]),
    '',
  ].join('\n');
}

describe('decision pack validation', () => {
  test('a complete pack passes and parses', () => {
    assert.deepEqual(validateDecisionPack(pack()), []);
    const p = parseDecisionPack(pack());
    assert.deepEqual(p.meta.candidates, ['astro', 'nextjs']);
    assert.deepEqual(p.criteria.map((c) => [c.id, c.kind]), [['CR1', 'capability'], ['CR2', 'degree'], ['CR3', 'fact']]);
    assert.deepEqual(p.candidates.map((c) => [c.id, c.ratings.length, c.facts.Toolchain.value]), [['astro', 3, 'node'], ['nextjs', 3, 'node']]);
    assert.deepEqual(p.guardRules[0].candidates, ['nextjs']);
  });

  test('the template is not a valid pack', () => {
    const template = readFileSync(new URL('../templates/decision-pack.md', import.meta.url), 'utf8');
    assert.ok(validateDecisionPack(template).length > 0);
  });

  test('every candidate is rated on every criterion, with a rating its kind allows', () => {
    const blocks = [...candidate('astro', 'Astro', { ratings: ['| CR1 | yes | Per route. | S1 |', '| CR2 | full | Many. | S1 |', '| CR9 | high | ? | S1 |'] }), ...candidate('nextjs', 'Next.js', { src: 'S2' })];
    const issues = validateDecisionPack(pack({ blocks }));
    assert.deepEqual(issues, [
      'candidate astro, CR1: rating "yes" must be full, partial, none (a capability criterion)',
      'candidate astro, CR2: rating "full" must be high, medium, low (a degree criterion)',
      'candidate astro: rates unknown criterion "CR9"',
      'candidate astro: not rated on CR3',
    ]);
  });

  test('the candidates in the front matter and the sections must match', () => {
    const issues = validateDecisionPack(pack({ candidates: ['astro', 'nextjs', 'sveltekit'], blocks: [...candidate('astro', 'Astro'), ...candidate('nuxt', 'Nuxt', { src: 'S2' })] }));
    assert.ok(issues.includes('candidate nextjs: no "### nextjs — <Name>" section'));
    assert.ok(issues.includes('candidate sveltekit: no "### sveltekit — <Name>" section'));
    assert.ok(issues.includes('candidate nuxt: not in the front matter\'s candidates'));
  });

  test('each candidate needs an official source of its own, and no rating rests only on a competitor', () => {
    const sources = ['| S1 | official | astro | Astro docs | https://docs.astro.build/ |', '| S2 | maintainer | nextjs | Vercel blog | https://vercel.com/blog |', '| S3 | official | — | npm | https://www.npmjs.com/ |'];
    const blocks = [...candidate('astro', 'Astro'), ...candidate('nextjs', 'Next.js', { src: 'S2', ratings: ['| CR1 | full | Per route. | S1 |', '| CR2 | high | Many. | S2 |', '| CR3 | MIT | Licence. | S2 |'] })];
    const issues = validateDecisionPack(pack({ sources, blocks }));
    assert.ok(issues.includes("candidate nextjs, CR1: rests only on other candidates' material (astro)"));
    assert.ok(issues.includes('candidate nextjs: cites no official source of its own'));
  });

  test('sources: known kinds, known candidates, https; no community-only claims', () => {
    const sources = ['| S1 | official | astro | Astro docs | https://docs.astro.build/ |', '| S2 | official | nextjs | Next.js docs | https://nextjs.org/docs |', '| S3 | blog | gatsby | Post | http://x.dev |', '| S4 | community | — | Forum | https://forum.example/ |'];
    const issues = validateDecisionPack(pack({ sources, leftOut: ['| Gatsby | Archived. | S4 |'] }));
    assert.ok(issues.includes('source S3: kind must be one of official, maintainer, reference-project, community'));
    assert.ok(issues.includes('source S3: candidate "gatsby" is not in the pack (use — for an independent source)'));
    assert.ok(issues.includes('source S3: url must be an https link'));
    assert.ok(issues.includes('left out Gatsby: relies on community sources only'));
  });

  test('facts: required, sourced, a known toolchain and signal specs', () => {
    const blocks = [...candidate('astro', 'Astro', { toolchain: 'deno', signals: 'astro' }), ...candidate('nextjs', 'Next.js', { src: 'S2' })].filter((l) => !l.startsWith('| Cost'));
    const issues = validateDecisionPack(pack({ blocks }));
    assert.ok(issues.includes('candidate astro: toolchain "deno" must be one of node, python, dart, rust, go, dotnet, jvm, godot, editor, other, or —'));
    assert.ok(issues.includes('candidate astro: signal "astro" must be <source>:<name> (npm, pypi, crates, pub, github, status, go, nuget, maven), or —'));
    assert.ok(issues.includes('candidate astro: fact "Cost" is missing'));
    assert.ok(issues.includes('candidate nextjs: fact "Cost" is missing'));
  });

  test('a hosted service has no toolchain or signals', () => {
    const blocks = [...candidate('astro', 'Astro', { toolchain: '—', signals: '—' }), ...candidate('nextjs', 'Next.js', { src: 'S2', toolchain: 'node (with Rust as a second runtime)', signals: 'npm:next, github:vercel/next.js' })];
    assert.deepEqual(validateDecisionPack(pack({ blocks })), []);
  });

  test('criteria: at least three, known kinds, and never team fit', () => {
    const criteria = ['| CR1 | Rendering per route | capability | SEO |', '| CR2 | Team familiarity | degree | Speed |'];
    const blocks = [...candidate('astro', 'Astro', { ratings: ['| CR1 | full | x. | S1 |', '| CR2 | high | x. | S1 |'] }), ...candidate('nextjs', 'Next.js', { src: 'S2', ratings: ['| CR1 | full | x. | S2 |', '| CR2 | high | x. | S2 |'] })];
    const issues = validateDecisionPack(pack({ criteria, blocks }));
    assert.ok(issues.includes('2 criteria — at least 3'));
    assert.ok(issues.includes("criterion CR2: team fit is weighed per project from the team's preferences (spec 4.3), not in the pack"));
  });

  test('guard rules name known candidates and cite sources', () => {
    const issues = validateDecisionPack(pack({ guard: ['| G1 | A trap. | remix | |'] }));
    assert.deepEqual(issues, ['guard rule "G1": id must be G01, G02, …', 'guard rule G1: unknown candidate "remix"', 'guard rule G1: cites no source']);
  });

  test('fits-when needs a citation; deal-breakers may be "None found."', () => {
    const blocks = [...candidate('astro', 'Astro'), ...candidate('nextjs', 'Next.js', { src: 'S2' })].map((l) => (l.startsWith('**Fits when:** content') && !l.includes('[S2]') ? '**Fits when:** content-first sites.' : l.startsWith('**Deal-breakers:**') ? '**Deal-breakers:** None found.' : l));
    assert.deepEqual(validateDecisionPack(pack({ blocks })), ['candidate astro, fits when: cites no source']);
  });

  test('"Amazon S3" in prose is not a citation', () => {
    const blocks = [...candidate('astro', 'Astro'), ...candidate('nextjs', 'Next.js', { src: 'S2' })].map((l) => (l === '**Fits when:** content-first sites with a few dynamic routes [S2].' ? '**Fits when:** files already kept in Amazon S9 buckets [S2].' : l));
    assert.deepEqual(validateDecisionPack(pack({ blocks })), []);
  });
});

describe('never a winner', () => {
  test('ranking language is reported with its line', () => {
    const issues = validateDecisionPack(pack({ summary: 'Astro is the best choice for blogs; Next.js is the go-to for apps. Score: 8/10.' }));
    assert.deepEqual(
      issues.filter((i) => /ranking/.test(i)),
      ['line 13: ranking language "the best" — a decision pack describes; the project decides (spec 4.3)', 'line 13: ranking language "best choice" — a decision pack describes; the project decides (spec 4.3)', 'line 13: ranking language "go-to" — a decision pack describes; the project decides (spec 4.3)', 'line 13: ranking language "8/10" — a decision pack describes; the project decides (spec 4.3)'],
    );
  });

  test('technical uses are not ranking: best practices, code, URLs, dates, "SSR by default"', () => {
    const text = ['The best practices guide [S1].', 'SSR is on by default; set `defaultSsr: false` per route.', '`the best` in code', 'See https://example.com/the-best-choice', 'Released 2026/10.'].join('\n');
    assert.deepEqual(rankingLanguage(text), []);
  });
});

describe('length scales with the candidates', () => {
  test('limit is 1,000 words plus 400 per candidate', () => {
    assert.equal(maxWords(2), 1800);
    const long = pack({ summary: 'word '.repeat(1900) });
    assert.ok(validateDecisionPack(long).some((i) => /over the 1800-word limit for 2 candidates/.test(i)));
  });
});

describe('scaffold support follows the toolchain', () => {
  test('scaffolded, setup document or not applicable', () => {
    assert.equal(scaffoldSupport('node'), 'scaffolded');
    assert.equal(scaffoldSupport('node (with Rust as a second runtime)'), 'scaffolded');
    assert.equal(scaffoldSupport('editor'), 'setup document');
    assert.equal(scaffoldSupport('other'), 'setup document');
    assert.equal(scaffoldSupport('go'), 'setup document', 'until build step 9 adds the go toolchain');
    assert.equal(scaffoldSupport('—'), 'not applicable');
  });

  test('candidateSummary lists what the architecture step needs', () => {
    const blocks = [...candidate('astro', 'Astro', { signals: 'npm:astro, github:withastro/astro' }), ...candidate('nextjs', 'Next.js', { src: 'S2', toolchain: '—', signals: '—' })];
    assert.deepEqual(candidateSummary(parseDecisionPack(pack({ blocks }))), [
      { id: 'astro', name: 'Astro', toolchain: 'node', scaffold: 'scaffolded', stackPacks: ['astro'], signals: ['npm:astro', 'github:withastro/astro'] },
      { id: 'nextjs', name: 'Next.js', toolchain: '—', scaffold: 'not applicable', stackPacks: ['nextjs'], signals: [] },
    ]);
  });
});

describe('plan: reuse or research', () => {
  let plugin;
  let home;
  before(() => {
    plugin = temp();
    home = temp();
    process.env.KEELWRIGHT_HOME = home;
    mkdirSync(join(plugin, 'decision-packs'), { recursive: true });
    writeFileSync(join(plugin, 'decision-packs', 'web-framework.md'), pack({ researchedAt: '2026-12-01' }));
    writeFileSync(join(plugin, 'decision-packs', 'hosting.md'), pack({ id: 'hosting', researchedAt: '2026-06-01' }));
    writeFileSync(join(plugin, 'decision-packs', 'database.md'), pack({ id: 'database' }).replace('## Guard rules', '## Traps'));
  });
  after(() => delete process.env.KEELWRIGHT_HOME);
  const NOW = '2026-12-20T00:00:00Z';

  test('fresh packs are reused; old, invalid and missing ones are researched', () => {
    const p = planDecisions(['web-framework', 'hosting', 'database', 'auth'], { pluginRoot: plugin, now: NOW });
    assert.deepEqual(p.map((x) => [x.id, x.action, x.reason]), [
      ['web-framework', 'reuse', '19 days old'],
      ['hosting', 'research', '202 days old (limit 90)'],
      ['database', 'research', 'existing pack is invalid: missing section "## Guard rules"'],
      ['auth', 'research', 'no pack yet'],
    ]);
  });

  test('--refresh researches even a fresh pack', () => {
    assert.equal(planDecisions(['web-framework'], { pluginRoot: plugin, now: NOW, refresh: true })[0].action, 'research');
  });

  test('a newer pack in the user cache wins; only valid packs are saved there', () => {
    const dir = temp();
    writeFileSync(join(dir, 'bad.md'), pack().replace('## Criteria', '## Things'));
    assert.throws(() => saveDecisionToCache(join(dir, 'bad.md')), /not saved/);
    writeFileSync(join(dir, 'web-framework.md'), pack({ researchedAt: '2026-12-15' }));
    const saved = saveDecisionToCache(join(dir, 'web-framework.md'));
    assert.equal(saved, join(home, 'decision-packs', 'web-framework.md'));
    const [p] = planDecisions(['web-framework'], { pluginRoot: plugin, now: NOW });
    assert.deepEqual([p.location, p.researchedAt], ['user', '2026-12-15']);
  });
});

describe('packs CLI with decision packs', () => {
  const run = (args, home) => execFileSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...process.env, KEELWRIGHT_HOME: home } });

  test('validate tells a decision pack from a stack pack', () => {
    const dir = temp();
    writeFileSync(join(dir, 'web-framework.md'), pack());
    assert.match(run(['validate', join(dir, 'web-framework.md')], temp()), /^ok {2}/);
    writeFileSync(join(dir, 'bad.md'), pack({ summary: 'The winner is Astro.' }));
    assert.throws(() => run(['validate', join(dir, 'bad.md')], temp()), (err) => /ranking language "winner"/.test(err.stdout));
  });

  test('install --decision copies the pack into the project; candidates summarises it', () => {
    const home = temp();
    const project = temp();
    mkdirSync(join(home, 'decision-packs'), { recursive: true });
    writeFileSync(join(home, 'decision-packs', 'web-framework.md'), pack());
    assert.match(run(['install', '--decision', 'web-framework', '--root', project], home), /Installed .*\.keelwright\/decision-packs\/web-framework\.md/);
    assert.ok(existsSync(join(project, '.keelwright/decision-packs/web-framework.md')));
    const rows = JSON.parse(run(['candidates', 'web-framework', '--json'], home));
    assert.deepEqual(rows.map((r) => [r.id, r.scaffold]), [['astro', 'scaffolded'], ['nextjs', 'scaffolded']]);
  });
});

describe('the shipped decision packs', () => {
  const shipped = JSON.parse(readFileSync(new URL('../decision-packs/shipped.json', import.meta.url), 'utf8')).packs;

  test('each entry is a slug with a decision and at least two candidates', () => {
    assert.equal(new Set(shipped.map((p) => p.id)).size, shipped.length, 'ids are unique');
    for (const p of shipped) {
      assert.match(p.id, /^[a-z0-9][a-z0-9-]*$/);
      assert.ok(p.decision, `${p.id}: decision`);
      assert.ok(p.candidates.length >= 2, `${p.id}: at least two candidates`);
    }
  });

  test('match the candidate table in spec 4.5, and include every main decision', () => {
    const spec = readFileSync(new URL('../keelwright-spec.md', import.meta.url), 'utf8');
    const table = spec.slice(spec.indexOf('| Decision pack | Decides | Candidates |'));
    const rows = table.slice(0, table.indexOf('\n\n')).split('\n').slice(2).map((l) => l.split('|').map((c) => c.trim()));
    assert.deepEqual(rows.map((r) => [r[1].replace(/`/g, ''), r[2], r[3]]), shipped.map((p) => [p.id, p.decision, p.candidates.join(', ')]));
    const main = spec.slice(spec.indexOf('| Type | Main decision | Decision pack |'));
    for (const id of main.slice(0, main.indexOf('\n\n')).match(/`[a-z-]+`/g).map((m) => m.slice(1, -1))) assert.ok(shipped.some((p) => p.id === id), `main decision pack ${id} is shipped`);
  });
});

describe('candidates from the project copy', () => {
  test("a project's own copy of a pack wins over the cache", () => {
    const home = temp();
    const project = temp();
    mkdirSync(join(home, 'decision-packs'), { recursive: true });
    writeFileSync(join(home, 'decision-packs', 'web-framework.md'), pack());
    mkdirSync(join(project, '.keelwright/decision-packs'), { recursive: true });
    writeFileSync(join(project, '.keelwright/decision-packs/web-framework.md'), pack({ candidates: ['astro', 'sveltekit'], blocks: [...candidate('astro', 'Astro'), ...candidate('sveltekit', 'SvelteKit', { src: 'S2' })] }));
    const rows = JSON.parse(execFileSync('node', [CLI, 'candidates', 'web-framework', '--json', '--root', project], { encoding: 'utf8', env: { ...process.env, KEELWRIGHT_HOME: home } }));
    assert.deepEqual(rows.map((r) => r.id), ['astro', 'sveltekit']);
  });
});
