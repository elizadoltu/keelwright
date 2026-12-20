// Maturity signals (spec 4.8): measured facts about a candidate, read from its package registry,
// GitHub and its status page. They are free, read-only and the same on any run on the same day.
// They are never cached in a decision pack: the architecture step measures the shortlist on
// every run.
//
//   npm, pypi, crates, pub   latest stable version and its date, first release, stable releases in
//                            the last 12 months, downloads in the last 30 days and their trend,
//                            licence, deprecation
//   github                   stars, archived, licence, last push, the people who committed in the
//                            last 12 months; releases too when the candidate has no registry package
//   status                   incidents in the last 90 days by impact, from a Statuspage-compatible
//                            page (/api/v2/incidents.json)
//   go, nuget, maven         declared in packs now, measured once KeelWright has those toolchains
//
// Network access goes through an injected `fetchJson(url, headers)` and waits through `sleep`, so
// tests stay offline.

import { isPyFinal, isStable, normalizeTag, pickNpmVersion, pickPypiVersion } from './versions.mjs';

export const SIGNAL_SOURCES = ['npm', 'pypi', 'crates', 'pub', 'github', 'status', 'go', 'nuget', 'maven'];
export const REGISTRIES = new Set(['npm', 'pypi', 'crates', 'pub', 'go', 'nuget', 'maven']);
// Sources declared in packs before KeelWright measures them, and the toolchain that brings them.
const LATER = { go: 'go', nuget: 'dotnet', maven: 'jvm' };

const DAY = 86_400_000;
const GITHUB = { Accept: 'application/vnd.github+json' };
const GITHUB_RELEASE_PAGES = 3;
// A status page's API returns only its most recent incidents (25 or 50); a full list whose oldest
// incident is inside the window may have more.
const STATUS_LIST_MIN = 25;
const STATS_WAITS = [2000, 4000, 8000];
const IMPACTS = ['critical', 'major', 'minor', 'none'];

const day = (iso) => (iso ? String(iso).slice(0, 10) : null);
const within = (iso, since) => iso && Date.parse(iso) >= since;

// ---------------------------------------------------------------------------
// Specs
// ---------------------------------------------------------------------------

// Why a spec can't be measured, or null when it is well formed.
export function signalSpecProblem(spec) {
  const m = /^([a-z]+):(\S+)$/.exec(String(spec).trim());
  if (!m || !SIGNAL_SOURCES.includes(m[1])) return `must be <source>:<name> (${SIGNAL_SOURCES.join(', ')}), or —`;
  if (m[1] === 'github' && !/^[\w.-]+\/[\w.-]+$/.test(m[2])) return 'must be github:<owner>/<repo>';
  if (m[1] === 'status' && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(m[2])) return 'must be status:<host of the status page>, e.g. status:www.githubstatus.com';
  return null;
}

export function parseSignalSpec(spec) {
  const problem = signalSpecProblem(spec);
  if (problem) throw new Error(`"${spec}" ${problem}`);
  const [, source, name] = /^([a-z]+):(\S+)$/.exec(String(spec).trim());
  return { spec: `${source}:${name}`, source, name };
}

// ---------------------------------------------------------------------------
// Measures shared by the registries
// ---------------------------------------------------------------------------

// Downloads in the last 30 days, and the last `trendDays` against the `trendDays` before them.
// `daily` is [{ day, downloads }]; a trend needs two full windows of data.
export function downloadsFrom(daily, trendDays) {
  const days = [...daily].sort((a, b) => a.day.localeCompare(b.day)).map((d) => d.downloads);
  if (!days.length) return null;
  const sum = (list) => list.reduce((n, x) => n + x, 0);
  const last30Days = sum(days.slice(-30));
  if (days.length < 2 * trendDays) return { last30Days, trend: null };
  const later = sum(days.slice(-trendDays));
  const earlier = sum(days.slice(-2 * trendDays, -trendDays));
  return { last30Days, trend: earlier ? { days: trendDays, change: Math.round((later / earlier - 1) * 100) / 100 } : null };
}

const releaseCount = (dates, since) => ({ count: dates.filter((d) => within(d, since)).length, atLeast: false });

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

const npmPath = (name) => (name.startsWith('@') ? `@${encodeURIComponent(name.slice(1))}` : encodeURIComponent(name));

async function measureNpm({ name }, { fetchJson, since }) {
  // The full packument: the abbreviated one has no publish times.
  const p = await fetchJson(`https://registry.npmjs.org/${npmPath(name)}`);
  const time = p.time ?? {};
  const tagged = p['dist-tags']?.latest;
  // A deprecated package still has a latest version; the deprecation is reported beside it.
  const latest = pickNpmVersion(p) ?? (isStable(tagged) ? tagged : null);
  const licence = p.versions?.[latest ?? tagged]?.license ?? p.license;
  const dl = await fetchJson(`https://api.npmjs.org/downloads/range/last-year/${name}`);
  return {
    latest: latest ? { version: latest, date: day(time[latest]) } : null,
    firstRelease: day(time.created),
    releases12m: releaseCount(Object.keys(p.versions ?? {}).filter(isStable).map((v) => time[v]), since),
    downloads: downloadsFrom(dl.downloads ?? [], 90),
    licence: (typeof licence === 'object' ? licence?.type : licence) || null,
    ...(p.versions?.[tagged]?.deprecated ? { deprecated: p.versions[tagged].deprecated } : {}),
  };
}

const pypiName = (name) => name.toLowerCase().replace(/[-_.]+/g, '-');

function pypiLicence(info) {
  if (info.license_expression) return info.license_expression;
  const text = String(info.license ?? '').trim();
  if (text && text.length <= 60 && !text.includes('\n')) return text;
  return (info.classifiers ?? []).filter((c) => c.startsWith('License :: ')).map((c) => c.split(' :: ').at(-1))[0] ?? null;
}

async function measurePypi({ name }, { fetchJson, since }) {
  const project = await fetchJson(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`);
  const releases = project.releases ?? {};
  const uploaded = (files) => files.map((f) => f.upload_time_iso_8601).filter(Boolean).sort()[0];
  const final = Object.entries(releases).filter(([v, files]) => isPyFinal(v) && files.length && !files.every((f) => f.yanked));
  const latest = pickPypiVersion(project);
  const status = (project.info?.classifiers ?? []).find((c) => c.startsWith('Development Status :: '));
  const stats = await fetchJson(`https://pypistats.org/api/packages/${pypiName(name)}/overall?mirrors=false`);
  const daily = (stats.data ?? []).filter((d) => d.category === 'without_mirrors').map((d) => ({ day: d.date, downloads: d.downloads }));
  return {
    latest: latest ? { version: latest, date: day(uploaded(releases[latest])) } : null,
    firstRelease: day(Object.values(releases).map(uploaded).filter(Boolean).sort()[0]),
    releases12m: releaseCount(final.map(([, files]) => uploaded(files)), since),
    downloads: downloadsFrom(daily, 90),
    licence: pypiLicence(project.info ?? {}),
    ...(status ? { developmentStatus: status.split(' :: ').at(-1).replace(/^\d+ - /, '') } : {}),
  };
}

async function measureCrates({ name }, { fetchJson, since }) {
  const data = await fetchJson(`https://crates.io/api/v1/crates/${encodeURIComponent(name)}`);
  const versions = data.versions ?? [];
  const latest = versions.find((v) => v.num === data.crate?.max_stable_version) ?? null;
  // Daily downloads for the last 90 days: per recent version, plus the rest in extra_downloads.
  const dl = await fetchJson(`https://crates.io/api/v1/crates/${encodeURIComponent(name)}/downloads`);
  const byDay = {};
  for (const d of [...(dl.version_downloads ?? []), ...(dl.meta?.extra_downloads ?? [])]) byDay[d.date] = (byDay[d.date] ?? 0) + d.downloads;
  return {
    latest: latest ? { version: latest.num, date: day(latest.created_at) } : null,
    firstRelease: day(data.crate?.created_at),
    releases12m: releaseCount(versions.filter((v) => !v.yanked && isStable(v.num)).map((v) => v.created_at), since),
    downloads: downloadsFrom(Object.entries(byDay).map(([d, downloads]) => ({ day: d, downloads })), 45),
    licence: latest?.license ?? null,
  };
}

async function measurePub({ name }, { fetchJson, since }) {
  const data = await fetchJson(`https://pub.dev/api/packages/${encodeURIComponent(name)}`);
  const score = await fetchJson(`https://pub.dev/api/packages/${encodeURIComponent(name)}/score`);
  const stable = (data.versions ?? []).filter((v) => isStable(v.version) && !v.retracted);
  const latest = data.latest && isStable(data.latest.version) ? data.latest : stable.at(-1);
  const tags = score.tags ?? [];
  const licences = tags.filter((t) => t.startsWith('license:') && !['license:fsf-libre', 'license:osi-approved'].includes(t)).map((t) => t.slice(8));
  return {
    latest: latest ? { version: latest.version, date: day(latest.published) } : null,
    firstRelease: day((data.versions ?? []).map((v) => v.published).filter(Boolean).sort()[0]),
    releases12m: releaseCount(stable.map((v) => v.published), since),
    downloads: Number.isFinite(score.downloadCount30Days) ? { last30Days: score.downloadCount30Days, trend: null } : null,
    licence: licences.join(', ') || null,
    ...(tags.includes('is:discontinued') ? { deprecated: 'discontinued on pub.dev' } : {}),
  };
}

// People with a commit in the last 12 months, from GitHub's contributor statistics. GitHub
// computes them on request (202, an empty body) and lists only about the top 500 contributors by
// all-time commits, so in a large project people with a few recent commits are missing: when the
// repository has more contributors than the statistics list, the count is a lower bound.
async function committers(name, { fetchJson, sleep, since }) {
  for (let attempt = 0; ; attempt++) {
    const stats = await fetchJson(`https://api.github.com/repos/${name}/stats/contributors`, GITHUB);
    if (Array.isArray(stats)) {
      const count = stats.filter((c) => (c.weeks ?? []).some((w) => w.w * 1000 >= since && w.c > 0)).length;
      return { count, atLeast: stats.length >= 100 && (await moreContributors(name, stats.length, fetchJson)) };
    }
    if (attempt >= STATS_WAITS.length) return null;
    await sleep(STATS_WAITS[attempt]);
  }
}

// Whether the repository has more contributors than `listed` (one entry past them, if any).
async function moreContributors(name, listed, fetchJson) {
  try {
    const next = await fetchJson(`https://api.github.com/repos/${name}/contributors?per_page=1&anon=1&page=${listed + 1}`, GITHUB);
    return Array.isArray(next) && next.length > 0;
  } catch {
    return true; // GitHub refuses to list the contributors of very large repositories
  }
}

async function githubReleases(name, { fetchJson, since }) {
  const stable = [];
  let page = 1;
  let full = false;
  for (; page <= GITHUB_RELEASE_PAGES; page++) {
    const list = await fetchJson(`https://api.github.com/repos/${name}/releases?per_page=100&page=${page}`, GITHUB);
    stable.push(...list.filter((r) => !r.draft && !r.prerelease && r.published_at));
    full = list.length === 100;
    if (!full || !within(list.at(-1)?.published_at, since)) break;
  }
  stable.sort((a, b) => b.published_at.localeCompare(a.published_at));
  const recent = releaseCount(stable.map((r) => r.published_at), since);
  const top = stable[0];
  return {
    latest: top ? { version: normalizeTag(top.tag_name), date: day(top.published_at) } : null,
    releases12m: { count: recent.count, atLeast: full && page > GITHUB_RELEASE_PAGES },
  };
}

async function measureGithub({ name }, opts) {
  const repo = await opts.fetchJson(`https://api.github.com/repos/${name}`, GITHUB);
  const spdx = repo.license?.spdx_id;
  const people = await committers(name, opts);
  return {
    ...(opts.githubReleases ? await githubReleases(name, opts) : {}),
    stars: repo.stargazers_count ?? null,
    archived: Boolean(repo.archived),
    licence: spdx && spdx !== 'NOASSERTION' ? spdx : null,
    lastPush: day(repo.pushed_at),
    committers12m: people,
    ...(people ? {} : { notes: ['GitHub is still computing its contributor statistics; run again in a minute'] }),
  };
}

async function measureStatus({ name }, { fetchJson, now }) {
  let data;
  try {
    data = await fetchJson(`https://${name}/api/v2/incidents.json`);
  } catch (err) {
    throw new Error(`${name} has no Statuspage-compatible history (/api/v2/incidents.json: ${err.message}); read it by hand`);
  }
  if (!Array.isArray(data?.incidents)) throw new Error(`${name} has no Statuspage-compatible history (/api/v2/incidents.json); read it by hand`);
  const since = now.getTime() - 90 * DAY;
  const all = data.incidents.filter((i) => i.impact !== 'maintenance');
  const recent = all.filter((i) => within(i.created_at, since));
  const byImpact = {};
  for (const i of recent) byImpact[i.impact ?? 'none'] = (byImpact[i.impact ?? 'none'] ?? 0) + 1;
  const oldest = data.incidents.map((i) => i.created_at).filter(Boolean).sort()[0];
  return {
    page: `https://${name}`,
    incidents90d: { count: recent.length, atLeast: data.incidents.length >= STATUS_LIST_MIN && within(oldest, since), byImpact },
  };
}

const MEASURE = { npm: measureNpm, pypi: measurePypi, crates: measureCrates, pub: measurePub, github: measureGithub, status: measureStatus };

// ---------------------------------------------------------------------------
// Measuring
// ---------------------------------------------------------------------------

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}

async function measureOne(spec, opts) {
  let parsed;
  try {
    parsed = parseSignalSpec(spec);
  } catch (err) {
    return { kind: 'error', spec, error: err.message };
  }
  if (LATER[parsed.source]) return { kind: 'skipped', spec: parsed.spec, reason: `${parsed.source} is measured once KeelWright has the ${LATER[parsed.source]} toolchain (Phase 4, build step 9)` };
  try {
    return { kind: 'signal', ...parsed, ...(await MEASURE[parsed.source](parsed, opts)) };
  } catch (err) {
    return { kind: 'error', spec: parsed.spec, error: err.message };
  }
}

const defaults = (o) => {
  const now = o.now ? new Date(o.now) : new Date();
  return { fetchJson: o.fetchJson, sleep: o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))), now, since: now.getTime() - 365 * DAY, concurrency: o.concurrency ?? 4 };
};

const collect = (results) => ({
  signals: results.filter((r) => r.kind === 'signal').map(({ kind, ...s }) => s),
  skipped: results.filter((r) => r.kind === 'skipped').map(({ kind, ...s }) => s),
  errors: results.filter((r) => r.kind === 'error').map(({ kind, ...s }) => s),
});

// Signals for a list of specs. A GitHub spec includes its releases unless githubReleases is false.
export async function measureSignals(specs, options) {
  const o = defaults(options);
  const results = await pool(specs, o.concurrency, (spec) => measureOne(spec, { ...o, githubReleases: options.githubReleases ?? true }));
  return { measuredAt: o.now.toISOString().slice(0, 10), ...collect(results) };
}

// Signals per candidate, from candidateSummary rows ({ id, name, signals }). A candidate with a
// registry package takes its releases from the registry: on GitHub a monorepo publishes one
// release per package, which would count many times over.
export async function measureCandidates(candidates, options) {
  const o = defaults(options);
  const tasks = candidates.flatMap((c, index) => {
    const githubReleases = !c.signals.some((s) => REGISTRIES.has(String(s).split(':')[0]));
    return c.signals.map((spec) => ({ index, spec, githubReleases }));
  });
  const results = await pool(tasks, o.concurrency, (t) => measureOne(t.spec, { ...o, githubReleases: t.githubReleases }));
  return {
    measuredAt: o.now.toISOString().slice(0, 10),
    candidates: candidates.map((c, index) => ({ id: c.id, name: c.name, ...collect(results.filter((_, i) => tasks[i].index === index)) })),
  };
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const count = (c) => `${c.count}${c.atLeast ? '+' : ''}`;
const plural = (c, one, many) => `${count(c)} ${c.count === 1 && !c.atLeast ? one : many}`;

// One signal as lines of text, for the architecture step's comparison.
export function formatSignal(s) {
  const facts = [];
  const lines = [];
  if (s.latest) facts.push(`${s.latest.version} on ${s.latest.date}`);
  if (s.releases12m) facts.push(`${plural(s.releases12m, 'stable release', 'stable releases')} in 12 months`);
  if (s.firstRelease) facts.push(`first released ${s.firstRelease}`);
  if (s.stars !== undefined && s.stars !== null) facts.push(`${compact.format(s.stars)} stars`);
  if (s.committers12m) facts.push(`${plural(s.committers12m, 'person', 'people')} committed in 12 months`);
  if (s.lastPush) facts.push(`last push ${s.lastPush}`);
  if ('licence' in s) facts.push(s.licence ? `licence ${s.licence}` : 'licence not detected');
  if (s.developmentStatus) facts.push(`development status ${s.developmentStatus}`);
  if (facts.length) lines.push(facts.join(' · '));
  if (s.downloads) {
    const t = s.downloads.trend;
    const trend = t ? `, ${t.change >= 0 ? '+' : ''}${Math.round(t.change * 100)}% over the last ${t.days} days against the ${t.days} before` : '';
    lines.push(`${compact.format(s.downloads.last30Days)} downloads in the last 30 days${trend}`);
  }
  if (s.incidents90d) {
    const order = (i) => (IMPACTS.includes(i) ? IMPACTS.indexOf(i) : IMPACTS.length);
    const by = Object.entries(s.incidents90d.byImpact)
      .sort(([a], [b]) => order(a) - order(b))
      .map(([impact, n]) => `${n} ${impact === 'none' ? 'with no impact' : impact}`)
      .join(', ');
    lines.push(`${plural(s.incidents90d, 'incident', 'incidents')} in the last 90 days${by ? ` (${by})` : ''} · ${s.page}`);
  }
  if (s.archived) lines.push('ARCHIVED: the repository is read-only');
  if (s.deprecated) lines.push(`DEPRECATED: ${s.deprecated}`);
  for (const n of s.notes ?? []) lines.push(`note: ${n}`);
  return lines;
}
