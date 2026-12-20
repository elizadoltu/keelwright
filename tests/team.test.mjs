import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import * as P from '../scripts/lib/profile.mjs';
import { addEntry, describeEntry, knownLayers, removeEntry, teamPath, teamSummary, validateTeam } from '../scripts/lib/team.mjs';

const CLI = join(import.meta.dirname, '../scripts/profile.mjs');
const dirs = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'keelwright-team-'));
  dirs.push(d);
  return d;
};
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const cli = (home, ...args) => spawnSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...process.env, KEELWRIGHT_HOME: home } });

const LAYERS = ['web-framework', 'hosting', 'auth', 'database'];
const NOW = '2026-12-20T10:00:00Z';
const TEAM = {
  skills: [{ technology: 'React', level: 'strong' }, { technology: 'Python', level: 'some' }],
  prefer: [{ layer: 'hosting', choice: 'Azure', reason: 'our enterprise agreement' }],
  required: [{ layer: 'auth', choice: 'Microsoft Entra ID', reason: 'company single sign-on' }],
  avoid: [{ layer: 'database', choice: 'MongoDB', reason: 'nobody on the team can operate it' }],
};

describe('team.json: what it holds', () => {
  test('a complete file passes', () => {
    assert.deepEqual(validateTeam({ updatedAt: '2026-12-20', ...TEAM }, { layers: LAYERS }), []);
  });

  test('known entries and fields, a level, a known layer', () => {
    const issues = validateTeam({ skills: [{ technology: 'Go', level: 'expert' }, { technology: '' }], prefer: [{ layer: 'cloud', choice: 'AWS', reason: 'x', owner: 'Ana' }], members: [] }, { layers: LAYERS });
    assert.deepEqual(issues, [
      'unknown entry "members" (entries: skills, prefer, required, avoid)',
      'skills[0] (Go): level must be strong or some',
      'skills[1]: technology is missing',
      'skills[1]: level is missing',
      'prefer[0] (cloud: AWS): unknown field "owner" (fields: layer, choice, reason)',
      'prefer[0] (cloud: AWS): layer "cloud" is not a decision (web-framework, hosting, auth, database)',
    ]);
  });

  test('a preference and a standard need their reason', () => {
    assert.deepEqual(validateTeam({ required: [{ layer: 'auth', choice: 'Keycloak' }] }, { layers: LAYERS }), ['required[0] (auth: Keycloak): reason is missing']);
  });

  test('no duplicates or contradictions; one company standard per layer', () => {
    const issues = validateTeam(
      {
        skills: [{ technology: 'React', level: 'strong' }, { technology: 'react', level: 'some' }],
        prefer: [{ layer: 'hosting', choice: 'Azure', reason: 'agreement' }],
        required: [{ layer: 'auth', choice: 'Keycloak', reason: 'a' }, { layer: 'auth', choice: 'Entra ID', reason: 'b' }],
        avoid: [{ layer: 'hosting', choice: 'azure', reason: 'cost' }, { layer: 'auth', choice: 'Keycloak', reason: 'c' }],
      },
      { layers: LAYERS },
    );
    assert.deepEqual(issues, ['skills: "react" is listed twice', 'hosting: azure is both preferred and avoided', 'auth: Keycloak is both required and avoided', 'required: layer "auth" has more than one company standard']);
  });

  test('never an email address or a secret; ordinary reasons pass', () => {
    const reason = (r) => validateTeam({ prefer: [{ layer: 'hosting', choice: 'Azure', reason: r }] }, { layers: LAYERS });
    assert.deepEqual(reason('ask ana@example.com'), ['the team file never holds an email address (spec 4.3)']);
    for (const secret of ['ghp_abcdefghijklmnopqrstuvwxyz0123', 'AKIAABCDEFGHIJKLMNOP', 'key sk-ant-api03-abcdefghijklmnopqrstuv', 'pw 9f8e7d6c5b4a39281706f5e4d3c2b1a0ffee'])
      assert.deepEqual(reason(secret), ['the team file never holds a secret: something looks like a key, token or password (spec 4.3)'], secret);
    assert.deepEqual(reason('the client already pays for an Azure subscription (contract 2026-114)'), []);
  });

  test('entries as the ADRs quote them', () => {
    assert.equal(describeEntry('skills', TEAM.skills[0]), 'skills: React (strong)');
    assert.equal(describeEntry('avoid', TEAM.avoid[0]), 'avoid database: MongoDB (nobody on the team can operate it)');
  });
});

describe('team.json: where it is and who changes it', () => {
  test('the layers are the shipped decisions plus packs in the user cache', () => {
    const home = tmp();
    mkdirSync(join(home, 'decision-packs'));
    writeFileSync(join(home, 'decision-packs', 'feature-flags.md'), '---\nid: feature-flags\n---\n');
    const saved = process.env.KEELWRIGHT_HOME;
    process.env.KEELWRIGHT_HOME = home;
    try {
      const layers = knownLayers();
      assert.ok(['web-framework', 'hosting', 'auth', 'hook-manager', 'feature-flags'].every((l) => layers.includes(l)));
    } finally {
      if (saved === undefined) delete process.env.KEELWRIGHT_HOME;
      else process.env.KEELWRIGHT_HOME = saved;
    }
  });

  test('add replaces the same entry; remove takes it out; unknown entries are errors', () => {
    const dir = tmp();
    const o = { dir, role: 'tech-lead', layers: LAYERS, now: NOW };
    addEntry('skills', { technology: ' React ', level: 'some' }, o);
    addEntry('skills', { technology: 'react', level: 'strong' }, o);
    addEntry('prefer', { layer: 'hosting', choice: 'Azure', reason: 'agreement' }, o);
    const { team } = addEntry('prefer', { layer: 'hosting', choice: 'Fly.io', reason: 'cheap previews' }, o);
    assert.deepEqual(team, { updatedAt: '2026-12-20', skills: [{ technology: 'react', level: 'strong' }], prefer: [{ layer: 'hosting', choice: 'Azure', reason: 'agreement' }, { layer: 'hosting', choice: 'Fly.io', reason: 'cheap previews' }], required: [], avoid: [] });
    assert.deepEqual(removeEntry('prefer', 'hosting: azure', o).team.prefer.map((e) => e.choice), ['Fly.io']);
    assert.throws(() => removeEntry('skills', 'Go', o), /no skills entry "Go"/);
    assert.throws(() => addEntry('avoid', { layer: 'hosting', choice: 'Fly.io', reason: 'x' }, o), /not saved:\n- hosting: Fly\.io is both preferred and avoided/);
    assert.equal(JSON.parse(readFileSync(join(dir, 'team.json'), 'utf8')).avoid.length, 0, 'a refused entry changes nothing');
  });

  test('only a tech lead, a developer or no role changes them', () => {
    const dir = tmp();
    for (const role of ['tech-lead', 'developer', null]) assert.doesNotThrow(() => addEntry('skills', { technology: `T-${role}`, level: 'some' }, { dir, role, layers: LAYERS, now: NOW }));
    for (const role of ['project-manager', 'business-analyst', 'account-manager', 'designer']) assert.throws(() => addEntry('skills', { technology: 'Vue', level: 'some' }, { dir, role, layers: LAYERS }), /the tech lead's to change/);
  });

  test("the profile's teamFile replaces the personal file", () => {
    const dir = tmp();
    const shared = join(tmp(), 'company', 'team.json');
    P.save({ role: 'tech-lead', teamFile: shared }, { dir });
    assert.deepEqual(teamPath(dir), { path: shared, source: 'teamFile' });
    addEntry('required', { layer: 'auth', choice: 'Keycloak', reason: 'company standard' }, { dir, layers: LAYERS, now: NOW });
    assert.ok(existsSync(shared) && !existsSync(join(dir, 'team.json')));
    const s = teamSummary(dir, { layers: LAYERS });
    assert.deepEqual([s.source, s.counts.required, s.entries, s.issues], ['teamFile', 1, ['required auth: Keycloak (company standard)'], []]);
    P.save({ teamFile: '' }, { dir });
    assert.deepEqual(teamPath(dir), { path: join(dir, 'team.json'), source: 'personal' });
  });

  test('the team file is an absolute .json path', () => {
    const dir = tmp();
    assert.throws(() => P.save({ teamFile: 'team.json' }, { dir }), /absolute path to a \.json file/);
    assert.throws(() => P.save({ teamFile: '/srv/team.yaml' }, { dir }), /absolute path to a \.json file/);
  });
});

describe('profile CLI: team', () => {
  let home;
  before(() => {
    home = tmp();
    cli(home, 'set', '--role', 'tech-lead');
  });

  test('add, show and the profile summary', () => {
    assert.equal(cli(home, 'team', 'skill', 'React', 'strong').status, 0);
    assert.equal(cli(home, 'team', 'avoid', 'database', 'MongoDB', '--reason', 'nobody can operate it').status, 0);
    assert.match(cli(home, 'team').stdout, /Skills {4}React \(strong\)\n {2}Avoid {5}database: MongoDB — nobody can operate it/);
    const s = JSON.parse(cli(home, 'show', '--json').stdout);
    assert.deepEqual([s.team.source, s.team.counts, 'team' in s.team], ['personal', { skills: 1, prefer: 0, required: 0, avoid: 1 }, false]);
  });

  test('refusals: no reason, an unknown layer, another role', () => {
    assert.match(cli(home, 'team', 'prefer', 'hosting', 'Azure').stderr, /usage: team prefer <layer> <choice> --reason/);
    assert.match(cli(home, 'team', 'prefer', 'cloud', 'Azure', '--reason', 'x').stderr, /layer "cloud" is not a decision/);
    const pm = tmp();
    cli(pm, 'set', '--role', 'project-manager');
    const r = cli(pm, 'team', 'skill', 'Vue', 'some');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /the tech lead's to change/);
    assert.equal(cli(pm, 'team').status, 0, 'anyone can see them');
  });

  test('a shared file: set with a relative path, then checked', () => {
    const repo = realpathSync(tmp());
    const r = spawnSync('node', [CLI, 'set', '--team-file', 'company/team.json'], { encoding: 'utf8', cwd: repo, env: { ...process.env, KEELWRIGHT_HOME: home } });
    assert.match(r.stdout, new RegExp(`team preferences from ${join(repo, 'company/team.json').replace(/[/\\.]/g, '\\$&')}`));
    mkdirSync(join(repo, 'company'));
    writeFileSync(join(repo, 'company/team.json'), JSON.stringify({ skills: [{ technology: 'Go', level: 'expert' }] }));
    const check = cli(home, 'team', 'check');
    assert.equal(check.status, 1);
    assert.match(check.stdout, /skills\[0\] \(Go\): level must be strong or some/);
    writeFileSync(join(repo, 'company/team.json'), JSON.stringify({ skills: [{ technology: 'Go', level: 'strong' }] }));
    assert.match(cli(home, 'team', 'check').stdout, /^ok {2}/);
    assert.match(cli(home, 'team', 'check', join(repo, 'missing.json')).stdout, /missing\.json does not exist/);
    cli(home, 'set', '--team-file', '');
  });
});
