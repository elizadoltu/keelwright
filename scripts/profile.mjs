#!/usr/bin/env node
// The personal profile (spec 5.7): ~/.keelwright/profile.json (KEELWRIGHT_HOME overrides the
// folder). Never in the repository; never an email address.
//
//   node profile.mjs show [--json]                      the profile, the role's tag and doctor order
//   node profile.mjs set [--name "…"] [--role <role>] [--jira <KEY>] [--confluence <SPACE>] [--language <lang>] [--team-file <path>]
//   node profile.mjs skip                               asked once and declined: not asked again
//   node profile.mjs split <file>… [--role <role>] [--json]   the working set among these files
//
// Team preferences (spec 4.3) — ~/.keelwright/team.json, or the shared file --team-file points to:
//   node profile.mjs team [show] [--json]               the entries, where they are kept, any issues
//   node profile.mjs team skill <technology> <strong|some>
//   node profile.mjs team prefer|required|avoid <layer> <choice> --reason "…"
//   node profile.mjs team remove skill <technology>
//   node profile.mjs team remove prefer|required|avoid <layer> <choice>
//   node profile.mjs team check [<file>]                validate a team file, e.g. one edited by hand
// A layer is a decision pack id (hosting, auth, database, …). Only a tech lead, a developer or
// someone without a role changes the entries.
//
// Roles: developer, tech-lead, designer, project-manager, business-analyst, account-manager.

import { homedir } from 'node:os';
import { resolve } from 'node:path';
import * as P from './lib/profile.mjs';
import * as T from './lib/team.mjs';

const argv = process.argv.slice(2);
const opt = (n) => {
  const i = argv.indexOf(n);
  return i === -1 ? undefined : argv[i + 1];
};
const VALUE = new Set(['--name', '--role', '--jira', '--confluence', '--language', '--team-file', '--reason']);
const positional = argv.filter((a, i) => !a.startsWith('--') && !VALUE.has(argv[i - 1]));
const [cmd, ...rest] = positional;
const json = argv.includes('--json');

try {
  switch (cmd) {
    case 'show': {
      const s = { ...P.summary(), team: (({ team, ...t }) => t)(T.teamSummary()) };
      if (json) console.log(JSON.stringify(s, null, 2));
      else if (!s.asked) console.log(`No profile yet (${s.path}). Set one with \`set --name … --role …\`.`);
      else console.log(`${s.name ?? '(no name)'} · ${s.role ?? 'no role'}${Object.keys(s.defaults).length ? ` · ${Object.entries(s.defaults).map(([k, v]) => `${k} ${v}`).join(', ')}` : ''} (${s.path})`);
      break;
    }
    case 'set': {
      const defaults = Object.fromEntries([['jiraProject', opt('--jira')], ['confluenceSpace', opt('--confluence')], ['language', opt('--language')]].filter(([, v]) => v !== undefined));
      const patch = { defaults };
      if (opt('--name') !== undefined) patch.name = opt('--name');
      if (opt('--role') !== undefined) patch.role = opt('--role');
      const teamFile = opt('--team-file');
      if (teamFile !== undefined) patch.teamFile = teamFile && resolve(teamFile.replace(/^~(?=\/|$)/, homedir()));
      const p = P.save(patch);
      console.log(json ? JSON.stringify(p, null, 2) : `Saved: ${p.name ?? '(no name)'} · ${p.role ?? 'no role'}${p.teamFile ? ` · team preferences from ${p.teamFile}` : ''} (${P.profilePath()})`);
      break;
    }
    case 'skip': {
      P.save({});
      console.log('Not asked again; `/keelwright:profile` sets one any time.');
      break;
    }
    case 'split': {
      const role = opt('--role') ?? P.load()?.role ?? null;
      const s = P.workingSet(role, rest);
      console.log(json ? JSON.stringify({ role, ...s }, null, 2) : `Working set (${role ?? 'no role: everything'}):\n${s.mine.map((f) => `  ${f}`).join('\n') || '  —'}\nOthers:\n${s.others.map((f) => `  ${f}`).join('\n') || '  —'}`);
      break;
    }
    case 'team': {
      team(rest);
      break;
    }
    default:
      console.log('usage: profile.mjs show|set|skip|split|team — see the header of scripts/profile.mjs');
      process.exitCode = cmd ? 1 : 0;
  }
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}

function showTeam(t) {
  if (json) return console.log(JSON.stringify(t, null, 2));
  const where = `${t.path}, ${t.source === 'teamFile' ? "the team's shared file" : 'personal'}`;
  if (!t.exists) return console.log(`No team preferences yet (${where}). Add one with \`team skill …\`, \`team prefer …\`, \`team required …\` or \`team avoid …\`.`);
  const label = { skills: 'Skills', prefer: 'Prefer', required: 'Required', avoid: 'Avoid' };
  const lines = [`Team preferences (${where})${t.updatedAt ? ` — updated ${t.updatedAt}` : ''}`];
  for (const k of T.KINDS) {
    const list = Array.isArray(t.team[k]) ? t.team[k] : [];
    if (!list.length) continue;
    const text = k === 'skills' ? list.map((e) => `${e.technology} (${e.level})`).join(' · ') : list.map((e) => `${e.layer}: ${e.choice} — ${e.reason}`).join(`\n${' '.repeat(12)}`);
    lines.push(`  ${label[k].padEnd(10)}${text}`);
  }
  for (const i of t.issues) lines.push(`  issue: ${i}`);
  console.log(lines.join('\n'));
  if (t.issues.length) process.exitCode = 1;
}

function team([sub = 'show', ...args]) {
  const done = ({ path, team: saved }) => (json ? console.log(JSON.stringify(saved, null, 2)) : console.log(`Saved in ${path}.`));
  switch (sub) {
    case 'show':
      return showTeam(T.teamSummary());
    case 'check': {
      const t = args[0] ? (({ exists, team: tm, error }) => ({ path: resolve(args[0]), source: 'file', exists, updatedAt: tm.updatedAt ?? null, team: tm, issues: error ? [error] : exists ? T.validateTeam(tm) : [`${args[0]} does not exist`] }))(T.loadTeam(resolve(args[0]))) : T.teamSummary();
      if (json) console.log(JSON.stringify({ path: t.path, ok: !t.issues.length, issues: t.issues }, null, 2));
      else console.log(t.issues.length ? `${t.path}:\n${t.issues.map((i) => `  - ${i}`).join('\n')}` : `ok  ${t.path}`);
      if (t.issues.length) process.exitCode = 1;
      return;
    }
    case 'skill': {
      if (args.length !== 2) throw new Error('usage: team skill <technology> <strong|some>');
      return done(T.addEntry('skills', { technology: args[0], level: args[1] }));
    }
    case 'prefer':
    case 'required':
    case 'avoid': {
      if (args.length !== 2 || !opt('--reason')) throw new Error(`usage: team ${sub} <layer> <choice> --reason "…"`);
      return done(T.addEntry(sub, { layer: args[0], choice: args[1], reason: opt('--reason') }));
    }
    case 'remove': {
      const [kind, ...key] = args;
      if (kind === 'skill' && key.length === 1) return done(T.removeEntry('skills', key[0]));
      if (['prefer', 'required', 'avoid'].includes(kind) && key.length === 2) return done(T.removeEntry(kind, `${key[0]}: ${key[1]}`));
      throw new Error('usage: team remove skill <technology> | team remove prefer|required|avoid <layer> <choice>');
    }
    default:
      throw new Error(`unknown team command "${sub}" (show, check, skill, prefer, required, avoid, remove)`);
  }
}
