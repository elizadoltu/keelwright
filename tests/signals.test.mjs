import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { downloadsFrom, formatSignal, measureCandidates, measureSignals, parseSignalSpec, signalSpecProblem } from '../scripts/lib/signals.mjs';

const NOW = '2026-12-20T12:00:00Z';
const DAY = 86_400_000;
const daysAgo = (n) => new Date(Date.parse(NOW) - n * DAY).toISOString();
// `n` days of daily downloads ending yesterday: the older half at `before`, the newer at `after`.
const daily = (n, before, after, key = 'day') => Array.from({ length: n }, (_, i) => ({ [key]: daysAgo(n - i).slice(0, 10), downloads: i < n / 2 ? before : after }));

// A fake network: a map from URL to a response (or a function of the call count), recording calls.
function network(routes) {
  const calls = [];
  const counts = {};
  const fetchJson = async (url) => {
    calls.push(url);
    counts[url] = (counts[url] ?? 0) + 1;
    if (!(url in routes)) throw new Error(`${url} → HTTP 404`);
    const r = routes[url];
    return typeof r === 'function' ? r(counts[url]) : structuredClone(r);
  };
  return { fetchJson, calls, sleep: async () => {} };
}

const NPM = {
  'https://registry.npmjs.org/astro': {
    'dist-tags': { latest: '2.1.0' },
    license: 'MIT',
    versions: { '1.0.0': {}, '2.0.0-beta.1': {}, '2.0.0': {}, '2.1.0': { license: 'MIT' } },
    time: { created: '2021-03-13T10:00:00Z', '1.0.0': '2025-01-10T10:00:00Z', '2.0.0-beta.1': '2026-03-01T10:00:00Z', '2.0.0': '2026-04-01T10:00:00Z', '2.1.0': '2026-11-30T10:00:00Z' },
  },
  'https://api.npmjs.org/downloads/range/last-year/astro': { downloads: daily(180, 100, 150) },
};

describe('signal specs', () => {
  test('sources, a GitHub repository and a status page host', () => {
    assert.deepEqual(parseSignalSpec('npm:@angular/core'), { spec: 'npm:@angular/core', source: 'npm', name: '@angular/core' });
    assert.equal(signalSpecProblem('github:withastro/astro'), null);
    assert.equal(signalSpecProblem('status:www.githubstatus.com'), null);
    assert.equal(signalSpecProblem('go:github.com/go-chi/chi'), null);
    assert.match(signalSpecProblem('astro'), /must be <source>:<name> \(npm, pypi, crates, pub, github, status, go, nuget, maven\)/);
    assert.equal(signalSpecProblem('github:withastro'), 'must be github:<owner>/<repo>');
    assert.match(signalSpecProblem('status:https://status.example.com/'), /must be status:<host/);
  });
});

describe('downloads and their trend', () => {
  test('last 30 days, and the last window against the one before', () => {
    assert.deepEqual(downloadsFrom(daily(180, 100, 150), 90), { last30Days: 4500, trend: { days: 90, change: 0.5 } });
  });

  test('no trend without two full windows, or when the earlier window is empty', () => {
    assert.deepEqual(downloadsFrom(daily(100, 10, 10), 90), { last30Days: 300, trend: null });
    assert.deepEqual(downloadsFrom(daily(180, 0, 10), 90), { last30Days: 300, trend: null });
    assert.equal(downloadsFrom([], 90), null);
  });
});

describe('registries', () => {
  test('npm: latest stable, first release, stable releases in 12 months, downloads, licence', async () => {
    const net = network(NPM);
    const { signals, errors } = await measureSignals(['npm:astro'], { ...net, now: NOW });
    assert.deepEqual(errors, []);
    assert.deepEqual(signals[0], {
      spec: 'npm:astro',
      source: 'npm',
      name: 'astro',
      latest: { version: '2.1.0', date: '2026-11-30' },
      firstRelease: '2021-03-13',
      releases12m: { count: 2, atLeast: false },
      downloads: { last30Days: 4500, trend: { days: 90, change: 0.5 } },
      licence: 'MIT',
    });
  });

  test('npm: a deprecated package keeps its latest version and says so; a scoped name is encoded', async () => {
    const net = network({
      'https://registry.npmjs.org/@acme%2Fold': { 'dist-tags': { latest: '2.0.0' }, versions: { '2.0.0': { deprecated: 'use @acme/new', license: { type: 'ISC' } } }, time: { created: '2014-01-01T00:00:00Z', '2.0.0': '2020-02-11T00:00:00Z' } },
      'https://api.npmjs.org/downloads/range/last-year/@acme/old': { downloads: [] },
    });
    const [s] = (await measureSignals(['npm:@acme/old'], { ...net, now: NOW })).signals;
    assert.deepEqual([s.latest, s.releases12m.count, s.licence, s.deprecated, s.downloads], [{ version: '2.0.0', date: '2020-02-11' }, 0, 'ISC', 'use @acme/new', null]);
  });

  test('PyPI: final, unyanked releases; licence expression; development status; downloads without mirrors', async () => {
    const net = network({
      'https://pypi.org/pypi/Fast_API/json': {
        info: { license_expression: 'MIT', classifiers: ['Development Status :: 4 - Beta', 'License :: OSI Approved :: MIT License'] },
        releases: {
          '0.1.0': [{ upload_time_iso_8601: '2018-12-08T08:00:00Z' }],
          '0.2.0': [{ upload_time_iso_8601: '2026-02-01T00:00:00Z', yanked: true }],
          '0.3.0rc1': [{ upload_time_iso_8601: '2026-05-01T00:00:00Z' }],
          '0.3.0': [{ upload_time_iso_8601: '2026-06-02T00:00:00Z' }, { upload_time_iso_8601: '2026-06-01T00:00:00Z' }],
        },
      },
      'https://pypistats.org/api/packages/fast-api/overall?mirrors=false': { data: [...daily(180, 20, 10, 'date').map((d) => ({ ...d, category: 'without_mirrors' })), ...daily(180, 999, 999, 'date').map((d) => ({ ...d, category: 'with_mirrors' }))] },
    });
    const [s] = (await measureSignals(['pypi:Fast_API'], { ...net, now: NOW })).signals;
    assert.deepEqual([s.latest, s.firstRelease, s.releases12m.count, s.licence, s.developmentStatus, s.downloads], [{ version: '0.3.0', date: '2026-06-01' }, '2018-12-08', 1, 'MIT', 'Beta', { last30Days: 300, trend: { days: 90, change: -0.5 } }]);
  });

  test('PyPI: the licence from a short licence field, else the classifier', async () => {
    const project = (info) => ({ info, releases: { '1.0': [{ upload_time_iso_8601: '2026-01-01T00:00:00Z' }] } });
    const stats = { data: [] };
    const net = network({
      'https://pypi.org/pypi/a/json': project({ license: 'BSD-3-Clause' }),
      'https://pypi.org/pypi/b/json': project({ license: 'Copyright (c) 2018\nPermission is hereby granted…', classifiers: ['License :: OSI Approved :: Apache Software License'] }),
      'https://pypistats.org/api/packages/a/overall?mirrors=false': stats,
      'https://pypistats.org/api/packages/b/overall?mirrors=false': stats,
    });
    const { signals } = await measureSignals(['pypi:a', 'pypi:b'], { ...net, now: NOW });
    assert.deepEqual(signals.map((s) => s.licence), ['BSD-3-Clause', 'Apache Software License']);
  });

  test('crates.io: the max stable version, unyanked releases, downloads summed per day over 45-day windows', async () => {
    const days = daily(90, 0, 0).map((d) => d.day);
    const net = network({
      'https://crates.io/api/v1/crates/clap': {
        crate: { max_stable_version: '4.6.10', created_at: '2015-03-01T01:00:00Z' },
        versions: [
          { num: '4.6.10', created_at: '2026-11-24T00:00:00Z', license: 'MIT OR Apache-2.0' },
          { num: '4.6.9', created_at: '2026-10-01T00:00:00Z', yanked: true },
          { num: '5.0.0-rc.1', created_at: '2026-09-01T00:00:00Z' },
          { num: '4.0.0', created_at: '2022-09-28T00:00:00Z' },
        ],
      },
      'https://crates.io/api/v1/crates/clap/downloads': {
        version_downloads: days.flatMap((d, i) => [{ version: 1, date: d, downloads: i < 45 ? 10 : 20 }, { version: 2, date: d, downloads: 5 }]),
        meta: { extra_downloads: days.map((d) => ({ date: d, downloads: 5 })) },
      },
    });
    const [s] = (await measureSignals(['crates:clap'], { ...net, now: NOW })).signals;
    assert.deepEqual([s.latest, s.releases12m.count, s.licence, s.downloads], [{ version: '4.6.10', date: '2026-11-24' }, 1, 'MIT OR Apache-2.0', { last30Days: 900, trend: { days: 45, change: 0.5 } }]);
  });

  test('pub.dev: stable unretracted releases, licence tags, 30-day downloads, discontinued', async () => {
    const net = network({
      'https://pub.dev/api/packages/old_router': {
        latest: { version: '3.0.0', published: '2026-08-01T00:00:00Z' },
        versions: [{ version: '1.0.0', published: '2021-05-23T00:00:00Z' }, { version: '2.0.0', published: '2026-02-01T00:00:00Z', retracted: true }, { version: '3.0.0', published: '2026-08-01T00:00:00Z' }],
      },
      'https://pub.dev/api/packages/old_router/score': { downloadCount30Days: 6293044, tags: ['license:bsd-3-clause', 'license:fsf-libre', 'license:osi-approved', 'is:discontinued'] },
    });
    const [s] = (await measureSignals(['pub:old_router'], { ...net, now: NOW })).signals;
    assert.deepEqual([s.latest, s.firstRelease, s.releases12m.count, s.licence, s.downloads, s.deprecated], [{ version: '3.0.0', date: '2026-08-01' }, '2021-05-23', 1, 'bsd-3-clause', { last30Days: 6293044, trend: null }, 'discontinued on pub.dev']);
  });
});

describe('GitHub', () => {
  const week = (iso, c) => ({ w: Date.parse(iso) / 1000, a: 0, d: 0, c });
  const people = (n, active) => Array.from({ length: n }, (_, i) => ({ total: 10, author: { login: `p${i}` }, weeks: [week('2024-01-07T00:00:00Z', 3), week(i < active ? daysAgo(30) : '2025-06-01T00:00:00Z', i < active ? 1 : 2)] }));
  const REPO = 'https://api.github.com/repos/gohugoio/hugo';

  test('repository facts and the people who committed in 12 months, waiting while GitHub computes them', async () => {
    const net = network({
      [REPO]: { stargazers_count: 90800, archived: false, license: { spdx_id: 'Apache-2.0' }, pushed_at: '2026-12-20T09:00:00Z' },
      [`${REPO}/stats/contributors`]: (n) => (n < 3 ? {} : people(20, 7)),
      [`${REPO}/releases?per_page=100&page=1`]: [
        { tag_name: 'v0.172.4', published_at: '2026-12-18T00:00:00Z' },
        { tag_name: 'v0.173.0-rc1', published_at: '2026-12-19T00:00:00Z', prerelease: true },
        { tag_name: 'v0.150.0', published_at: '2025-11-01T00:00:00Z' },
      ],
    });
    const [s] = (await measureSignals(['github:gohugoio/hugo'], { ...net, now: NOW })).signals;
    assert.deepEqual(s, {
      spec: 'github:gohugoio/hugo',
      source: 'github',
      name: 'gohugoio/hugo',
      latest: { version: '0.172.4', date: '2026-12-18' },
      releases12m: { count: 1, atLeast: false },
      stars: 90800,
      archived: false,
      licence: 'Apache-2.0',
      lastPush: '2026-12-20',
      committers12m: { count: 7, atLeast: false },
    });
    assert.equal(net.calls.filter((u) => u.endsWith('/stats/contributors')).length, 3);
  });

  test('a truncated contributor list gives a lower bound; NOASSERTION is no licence', async () => {
    const net = network({
      [REPO]: { stargazers_count: 1, archived: true, license: { spdx_id: 'NOASSERTION' }, pushed_at: '2026-01-01T00:00:00Z' },
      [`${REPO}/stats/contributors`]: people(499, 91),
      [`${REPO}/contributors?per_page=1&anon=1&page=500`]: [{ type: 'Anonymous' }],
    });
    const [s] = (await measureSignals(['github:gohugoio/hugo'], { ...net, now: NOW, githubReleases: false })).signals;
    assert.deepEqual([s.committers12m, s.licence, s.archived, 'releases12m' in s], [{ count: 91, atLeast: true }, null, true, false]);
  });

  test('statistics still being computed after the waits: a note, not a number', async () => {
    const net = network({ [REPO]: { stargazers_count: 5, pushed_at: '2026-12-01T00:00:00Z' }, [`${REPO}/stats/contributors`]: {} });
    const [s] = (await measureSignals(['github:gohugoio/hugo'], { ...net, now: NOW, githubReleases: false })).signals;
    assert.equal(s.committers12m, null);
    assert.match(s.notes[0], /still computing/);
  });

  test('releases across pages: a lower bound when every page is inside the 12 months', async () => {
    const page = (n) => Array.from({ length: 100 }, (_, i) => ({ tag_name: `v1.${n}.${i}`, published_at: daysAgo(n * 30 + i / 10) }));
    const net = network({
      [REPO]: { stargazers_count: 5, pushed_at: '2026-12-01T00:00:00Z' },
      [`${REPO}/stats/contributors`]: [],
      [`${REPO}/releases?per_page=100&page=1`]: page(1),
      [`${REPO}/releases?per_page=100&page=2`]: page(2),
      [`${REPO}/releases?per_page=100&page=3`]: page(3),
    });
    const [s] = (await measureSignals(['github:gohugoio/hugo'], { ...net, now: NOW })).signals;
    assert.deepEqual([s.releases12m, s.latest.version], [{ count: 300, atLeast: true }, '1.1.0']);
  });
});

describe('status pages', () => {
  const PAGE = 'https://www.vercel-status.com/api/v2/incidents.json';
  test('incidents in 90 days by impact, without scheduled maintenance', async () => {
    const incidents = [
      { impact: 'major', created_at: daysAgo(5) },
      { impact: 'minor', created_at: daysAgo(40) },
      { impact: 'maintenance', created_at: daysAgo(41) },
      { impact: 'none', created_at: daysAgo(60) },
      { impact: 'critical', created_at: daysAgo(120) },
    ];
    const [s] = (await measureSignals(['status:www.vercel-status.com'], { ...network({ [PAGE]: { incidents } }), now: NOW })).signals;
    assert.deepEqual(s.incidents90d, { count: 3, atLeast: false, byImpact: { major: 1, minor: 1, none: 1 } });
    assert.deepEqual(formatSignal(s), ['3 incidents in the last 90 days (1 major, 1 minor, 1 with no impact) · https://www.vercel-status.com']);
  });

  test('a full list that does not reach back 90 days is a lower bound', async () => {
    const incidents = Array.from({ length: 50 }, (_, i) => ({ impact: 'minor', created_at: daysAgo(i) }));
    const [s] = (await measureSignals(['status:www.vercel-status.com'], { ...network({ [PAGE]: { incidents } }), now: NOW })).signals;
    assert.deepEqual([s.incidents90d.count, s.incidents90d.atLeast], [50, true]);
  });

  test('a page without the Statuspage API is an error that says to read it by hand', async () => {
    const { errors } = await measureSignals(['status:status.example.com'], { ...network({}), now: NOW });
    assert.match(errors[0].error, /status\.example\.com has no Statuspage-compatible history .* read it by hand/);
  });
});

describe('measuring a list and a shortlist', () => {
  test('a bad spec and a failing fetch are errors; go, nuget and maven are skipped; the rest is measured', async () => {
    const r = await measureSignals(['npm:astro', 'astro', 'pypi:missing', 'go:github.com/go-chi/chi', 'nuget:Newtonsoft.Json'], { ...network(NPM), now: NOW });
    assert.equal(r.measuredAt, '2026-12-20');
    assert.deepEqual(r.signals.map((s) => s.spec), ['npm:astro']);
    assert.deepEqual(r.skipped.map((s) => s.reason), ['go is measured once KeelWright has the go toolchain (Phase 4, build step 9)', 'nuget is measured once KeelWright has the dotnet toolchain (Phase 4, build step 9)']);
    assert.deepEqual(r.errors.map((e) => e.spec), ['astro', 'pypi:missing']);
  });

  test('a candidate with a registry package takes its releases from the registry, not GitHub', async () => {
    const net = network({
      ...NPM,
      'https://api.github.com/repos/withastro/astro': { stargazers_count: 64800, pushed_at: '2026-12-20T00:00:00Z' },
      'https://api.github.com/repos/withastro/astro/stats/contributors': [],
      'https://api.github.com/repos/gohugoio/hugo': { stargazers_count: 90800, pushed_at: '2026-12-20T00:00:00Z' },
      'https://api.github.com/repos/gohugoio/hugo/stats/contributors': [],
      'https://api.github.com/repos/gohugoio/hugo/releases?per_page=100&page=1': [],
    });
    const rows = [
      { id: 'astro', name: 'Astro', signals: ['npm:astro', 'github:withastro/astro'] },
      { id: 'hugo', name: 'Hugo', signals: ['github:gohugoio/hugo'] },
      { id: 'vercel', name: 'Vercel', signals: [] },
    ];
    const r = await measureCandidates(rows, { ...net, now: NOW });
    assert.deepEqual(r.candidates.map((c) => [c.id, c.signals.map((s) => s.spec)]), [['astro', ['npm:astro', 'github:withastro/astro']], ['hugo', ['github:gohugoio/hugo']], ['vercel', []]]);
    assert.ok(!net.calls.some((u) => u.includes('withastro/astro/releases')));
    assert.ok(net.calls.some((u) => u.includes('gohugoio/hugo/releases')));
  });

  test('formatted lines: counts, lower bounds, the trend and warnings', () => {
    assert.deepEqual(
      formatSignal({ latest: { version: '2.0.0', date: '2020-02-11' }, releases12m: { count: 1, atLeast: false }, firstRelease: '2011-01-22', licence: null, developmentStatus: 'Beta', downloads: { last30Days: 58_200_000, trend: { days: 90, change: -0.01 } }, deprecated: 'use x' }),
      ['2.0.0 on 2020-02-11 · 1 stable release in 12 months · first released 2011-01-22 · licence not detected · development status Beta', '58.2M downloads in the last 30 days, -1% over the last 90 days against the 90 before', 'DEPRECATED: use x'],
    );
    assert.deepEqual(formatSignal({ stars: 144100, committers12m: { count: 91, atLeast: true }, lastPush: '2026-12-20', licence: 'MIT', archived: true }), ['144.1K stars · 91+ people committed in 12 months · last push 2026-12-20 · licence MIT', 'ARCHIVED: the repository is read-only']);
  });
});

describe('signals CLI', () => {
  const dirs = [];
  after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
  const CLI = fileURLToPath(new URL('../scripts/signals.mjs', import.meta.url));
  const run = (args) => {
    try {
      return { code: 0, out: execFileSync('node', [CLI, ...args], { encoding: 'utf8', stdio: 'pipe' }) };
    } catch (err) {
      return { code: err.status, out: err.stdout + err.stderr };
    }
  };
  // Candidates whose signals need no network: go is skipped, and a hosted service declares none.
  const PACK = ['---', 'id: backend', 'decision: Backend', 'candidates: [chi, hosted]', '---', '', '## Candidates', '', '### chi — chi', '', '| Fact | Value | Sources |', '|---|---|---|', '| Signals | `go:github.com/go-chi/chi` | |', '', '### hosted — A service', '', '| Fact | Value | Sources |', '|---|---|---|', '| Signals | — | |', ''].join('\n');

  test('--decision reads the candidates from a pack file, offline here', () => {
    const dir = mkdtempSync(join(tmpdir(), 'keelwright-signals-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'backend.md'), PACK);
    const r = run(['--decision', join(dir, 'backend.md')]);
    assert.equal(r.code, 0);
    assert.match(r.out, /for backend\n\nchi — chi\n {2}go:github\.com\/go-chi\/chi +skipped: go is measured once/);
    assert.match(r.out, /hosted — A service\n {2}no signals declared/);
    const json = JSON.parse(run(['--json', '--decision', join(dir, 'backend.md'), 'chi']).out);
    assert.deepEqual([json.decision, json.candidates.map((c) => c.id)], ['backend', ['chi']]);
    assert.match(run(['--decision', join(dir, 'backend.md'), 'gin']).out, /Not a candidate in backend: gin \(candidates: chi, hosted\)/);
  });

  test('no specs prints the usage; an unknown pack is an error', () => {
    const usage = run([]);
    assert.equal(usage.code, 2);
    assert.match(usage.out, /node signals\.mjs \[--json\] <spec>/);
    assert.match(run(['--decision', 'no-such-pack', '--root', tmpdir()]).out, /No decision pack "no-such-pack"/);
  });
});
