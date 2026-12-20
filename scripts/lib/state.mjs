// Pipeline state for /kickoff (spec 5.1.2) and /adopt (5.2.1), kept in <project>/.keelwright/state.json.
// Every change to the state goes through these functions; nothing edits the JSON by hand.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { markerTag } from './profile.mjs';
import * as Scope from './scope.mjs';
import { TASKS } from './toolchains.mjs';
import {
  DOCUMENT_KEYS,
  MODES,
  KNOWN_TOOLCHAINS,
  PROJECT_TYPES,
  SATISFIED,
  alwaysDocuments,
  downstreamOf as downstreamIn,
  getStep as getStepIn,
  ownersOf,
  runsStep,
  stepsInGate as stepsInGateOf,
  stepsOf,
} from './pipeline.mjs';

export const STATE_DIR = '.keelwright';
export const STATE_FILE = 'state.json';
const HASH_IGNORE = new Set(['.git', 'node_modules', STATE_DIR]);
const MARKER = '[NEEDS CLARIFICATION';

export class StateError extends Error {}

const fail = (message) => {
  throw new StateError(message);
};

// Which pipeline a state follows. States written before /adopt have no mode: they are kickoffs.
export const modeOf = (state) => state.mode ?? 'kickoff';
const stepsFor = (state) => stepsOf(modeOf(state));
const getStep = (state, name) => getStepIn(name, modeOf(state));
const downstreamOf = (state, name) => downstreamIn(name, modeOf(state));
const stepsInGate = (state, gate) => stepsInGateOf(gate, modeOf(state));

// ---------------------------------------------------------------------------
// Load / save
// ---------------------------------------------------------------------------

export const statePath = (root) => join(root, STATE_DIR, STATE_FILE);

export function exists(root) {
  return existsSync(statePath(root));
}

export function load(root) {
  if (!exists(root)) fail(`no KeelWright state in ${root} — run /kickoff or /adopt to start`);
  return upgrade(JSON.parse(readFileSync(statePath(root), 'utf8')));
}

// A state written before a step was added to its pipeline (e.g. `brief`, 0.5.0) gets the step:
// pending while the pipeline hasn't passed it, skipped when a later step already ran.
export function upgrade(state) {
  const steps = stepsFor(state);
  steps.forEach((step, i) => {
    if (state.steps[step.name]) return;
    const passed = steps.slice(i + 1).some((s) => state.steps[s.name] && state.steps[s.name].status !== 'pending');
    state.steps[step.name] = passed ? { status: 'skipped', reason: 'added to KeelWright after this step was passed' } : { status: 'pending' };
  });
  return state;
}

export function save(root, state) {
  mkdirSync(join(root, STATE_DIR), { recursive: true });
  writeFileSync(statePath(root), `${JSON.stringify(state, null, 2)}\n`);
}

export function create({ version, now, mode = 'kickoff', projectType = null, input = null }) {
  if (!MODES.includes(mode)) fail(`unknown mode "${mode}" (modes: ${MODES.join(', ')})`);
  if (projectType !== null) checkProjectType(projectType);
  const steps = stepsOf(mode);
  return {
    keelwright: version,
    mode,
    createdAt: now,
    projectType,
    input,
    currentStep: steps[0].name,
    documents: [...alwaysDocuments(mode)],
    steps: Object.fromEntries(steps.map((s) => [s.name, { status: 'pending' }])),
    stack: {},
  };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

const statusOf = (state, name) => state.steps[name].status;
const depsSatisfied = (state, name) => getStep(state, name).deps.every((d) => SATISFIED.has(statusOf(state, d)));

// What /kickoff should do next:
//   { action: 'run', step }       run this step
//   { action: 'review', gate }    all steps of this gate are waiting for the user's approval
//   { action: 'complete' }        every step is finished
export function next(state) {
  let reviewGate = null;
  for (const step of stepsFor(state)) {
    const status = statusOf(state, step.name);
    if (SATISFIED.has(status)) continue;
    if (status === 'awaiting_review') {
      reviewGate ??= step.gate;
      continue;
    }
    if (depsSatisfied(state, step.name)) return { action: 'run', step: step.name, optional: step.optional };
    break;
  }
  if (reviewGate !== null) return { action: 'review', gate: reviewGate, steps: stepsInGate(state, reviewGate) };
  return { action: 'complete' };
}

// What this person should do next (spec 5.7): like `next`, but only their own steps. When nothing
// is theirs, a hand-off lists what is waiting and on whom:
//   { action: 'handoff', waiting: [{ step, action: 'run' | 'review', gate, roles }] }
// Without a role, or for a role that runs every step, it is `next`.
export function nextFor(state, role) {
  const all = next(state);
  if (all.action === 'complete' || stepsFor(state).every((s) => runsStep(role, s))) return all;
  let review = null;
  for (const step of stepsFor(state)) {
    const status = statusOf(state, step.name);
    if (SATISFIED.has(status) || !runsStep(role, step)) continue;
    if (status === 'awaiting_review') {
      review ??= step.gate;
      continue;
    }
    if (depsSatisfied(state, step.name)) return { action: 'run', step: step.name, optional: step.optional };
  }
  if (review !== null) return { action: 'review', gate: review, steps: stepsInGate(state, review).filter((n) => runsStep(role, getStep(state, n)) && statusOf(state, n) === 'awaiting_review') };
  const waiting = [];
  for (const step of stepsFor(state)) {
    const status = statusOf(state, step.name);
    if (SATISFIED.has(status)) continue;
    if (status === 'awaiting_review') waiting.push({ step: step.name, action: 'review', gate: step.gate, roles: ownersOf(step) });
    else if (depsSatisfied(state, step.name)) waiting.push({ step: step.name, action: 'run', gate: step.gate, roles: ownersOf(step), optional: step.optional });
  }
  return { action: 'handoff', waiting };
}

// Fails when `role` doesn't run `name` (a step another role owns).
export function checkOwner(state, name, role) {
  const step = getStep(state, name);
  if (!runsStep(role, step)) fail(`"${name}" is not run by a ${role}: it belongs to ${ownersOf(step).join(', ')}`);
}

// Steps downstream of `name` that already ran (or were skipped) and would have to be regenerated.
export function affectedDownstream(state, name) {
  return downstreamOf(state, name).filter((n) => statusOf(state, n) !== 'pending');
}

// ---------------------------------------------------------------------------
// Transitions
// ---------------------------------------------------------------------------

function markStale(state, names) {
  for (const n of names) {
    if (statusOf(state, n) !== 'pending') state.steps[n] = { ...state.steps[n], status: 'stale' };
  }
}

// Start a step, or re-run one that already ran. A re-run marks every step after it as stale.
export function start(state, name, { now, role = null }) {
  checkOwner(state, name, role);
  if (!depsSatisfied(state, name)) {
    const missing = getStep(state, name).deps.filter((d) => !SATISFIED.has(statusOf(state, d)));
    fail(`cannot start "${name}": waiting for ${missing.join(', ')}`);
  }
  const rerun = statusOf(state, name) !== 'pending';
  const stale = rerun ? affectedDownstream(state, name) : [];
  markStale(state, stale);
  state.steps[name] = { ...state.steps[name], status: 'in_progress', startedAt: now };
  state.currentStep = name;
  return { rerun, stale };
}

// Record a finished step and the files it produced. Gated steps wait for review;
// other steps are done immediately and their outputs are hashed for edit detection.
export function complete(state, name, outputs, { root, now }) {
  const step = getStep(state, name);
  if (statusOf(state, name) !== 'in_progress') fail(`cannot complete "${name}": it is ${statusOf(state, name)}, not in_progress`);
  const files = normaliseOutputs(root, outputs);
  if (step.gate === null) {
    state.steps[name] = { status: 'done', at: now, outputs: hashAll(root, files) };
  } else {
    state.steps[name] = { status: 'awaiting_review', at: now, outputs: Object.fromEntries(files.map((f) => [f, null])) };
  }
  state.currentStep = next(state).step ?? name;
  return state.steps[name];
}

// Skip a step that has nothing to produce for this project (e.g. `design` for a CLI without UI).
export function skip(state, name, reason, { now }) {
  if (!reason) fail('a reason is required to skip a step');
  const status = statusOf(state, name);
  if (!['pending', 'stale', 'in_progress'].includes(status)) fail(`cannot skip "${name}": it is ${status}`);
  if (!depsSatisfied(state, name)) fail(`cannot skip "${name}": its dependencies are not finished`);
  state.steps[name] = { status: 'skipped', at: now, reason };
  state.currentStep = next(state).step ?? name;
  return state.steps[name];
}

// Approve a review gate. Outputs are hashed now, so edits made during the review are the baseline.
// With a role, only that person's steps in the gate are approved (spec 5.7): the others in the
// same gate wait for their own owners.
export function approve(state, gate, { root, now, role = null }) {
  const all = stepsInGate(state, gate);
  if (!all.length) fail(`unknown gate "${gate}"`);
  const pending = nextFor(state, role);
  if (pending.action !== 'review' || pending.gate !== gate) fail(`gate ${gate} is not waiting for ${role ? `a ${role}'s` : 'your'} review`);
  const names = role ? pending.steps : all;
  const approved = [];
  for (const n of names) {
    if (statusOf(state, n) !== 'awaiting_review') continue;
    const files = Object.keys(state.steps[n].outputs ?? {});
    state.steps[n] = { status: 'approved', at: state.steps[n].at, approvedAt: now, outputs: hashAll(root, files) };
    approved.push(n);
  }
  if (approved.some((n) => SCOPE_STEPS.includes(n))) recordScope(state, root, now);
  state.currentStep = next(state).step ?? state.currentStep;
  return approved;
}

// Files of finished steps that changed since they were approved (or done), and the steps
// downstream that would have to be regenerated because of it.
export function changes(state, root) {
  const changed = [];
  for (const step of stepsFor(state)) {
    const entry = state.steps[step.name];
    if (!['approved', 'done'].includes(entry.status) || !entry.outputs) continue;
    for (const [file, recorded] of Object.entries(entry.outputs)) {
      const current = hashPath(root, file);
      if (current === recorded) continue;
      changed.push({ step: step.name, file, change: current === null ? 'deleted' : 'modified' });
    }
  }
  const changedSteps = [...new Set(changed.map((c) => c.step))];
  const affected = [...new Set(changedSteps.flatMap((s) => affectedDownstream(state, s)))];
  return { changed, changedSteps, affected: stepsFor(state).map((s) => s.name).filter((n) => affected.includes(n)) };
}

// Accept the user's edits as the new baseline. Unless keepDownstream is set, the steps after
// the edited ones are marked stale so /kickoff regenerates them.
export function acceptChanges(state, root, { keepDownstream = false } = {}) {
  const { changedSteps, affected } = changes(state, root);
  for (const n of changedSteps) {
    const files = Object.keys(state.steps[n].outputs);
    state.steps[n] = { ...state.steps[n], outputs: hashAll(root, files) };
  }
  if (!keepDownstream) markStale(state, affected);
  if (changedSteps.some((n) => SCOPE_STEPS.includes(n))) recordScope(state, root, new Date().toISOString());
  state.currentStep = next(state).step ?? state.currentStep;
  return { accepted: changedSteps, stale: keepDownstream ? [] : affected };
}

// The agreed scope (spec 5.7): the stories and features as last approved or accepted. Edits since
// then that add, drop or re-prioritise one are possible change requests for the account manager.
const SCOPE_STEPS = ['prd', 'features'];

function recordScope(state, root, now) {
  state.scope = { at: now, ...Scope.current(root) };
}

export function scopeChanges(state, root) {
  if (!state.scope) return [];
  return Scope.diff(state.scope, Scope.current(root)).map((c) => ({ ...c, text: Scope.describe(c) }));
}

// Open [NEEDS CLARIFICATION: …] markers in the outputs of steps waiting for review — or, with
// `all`, of every step that produced something (the questions still open for the client).
export function markers(state, root, { all = false } = {}) {
  const found = [];
  for (const step of stepsFor(state)) {
    const entry = state.steps[step.name];
    if (all ? !entry.outputs : entry.status !== 'awaiting_review') continue;
    for (const file of Object.keys(entry.outputs ?? {})) {
      for (const f of listFiles(root, file)) {
        const lines = readFileSync(join(root, f), 'utf8').split('\n');
        lines.forEach((text, i) => {
          if (text.includes(MARKER)) found.push({ step: step.name, file: f, line: i + 1, text: text.trim(), role: markerTag(text) });
        });
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------------------
// Setters
// ---------------------------------------------------------------------------

function checkProjectType(type) {
  if (!PROJECT_TYPES.includes(type)) fail(`unknown project type "${type}" (types: ${PROJECT_TYPES.join(', ')})`);
}

export function setProjectType(state, type) {
  checkProjectType(type);
  state.projectType = type;
}

export function setDocuments(state, keys) {
  const unknown = keys.filter((k) => !DOCUMENT_KEYS.includes(k));
  if (unknown.length) fail(`unknown document keys: ${unknown.join(', ')} (keys: ${DOCUMENT_KEYS.join(', ')})`);
  const missing = alwaysDocuments(modeOf(state)).filter((k) => !keys.includes(k));
  if (missing.length) fail(`the document set must include the "always" documents: ${missing.join(', ')}`);
  state.documents = DOCUMENT_KEYS.filter((k) => keys.includes(k));
}

export function setInput(state, input) {
  state.input = input;
}

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isTextList = (v) => Array.isArray(v) && v.every(isText);
const DECISION_PACK = /^[a-z0-9][a-z0-9-]*@\d{4}-\d{2}-\d{2}$/;

// A chosen option (spec 4.3): what was chosen, the alternatives compared, why, and the decision
// pack and ADR behind it. There is no rule number and no keep / remove / swap against a default:
// every layer is chosen per project.
function checkChoice(where, c, { layer = false } = {}) {
  if (!isObj(c)) fail(`${where} must be an object`);
  if ('rule' in c) fail(`${where} has no rule: the choice is weighed per project, not picked by rule (spec 4.3)`);
  if ('decision' in c) fail(`${where} has no keep / remove / swap / add decision: there is no default to deviate from (spec 4.3)`);
  if ('choice' in c && !isText(c.choice)) fail(`${where}.choice must be text ("none" for a layer left out)`);
  if ('compared' in c && !isTextList(c.compared)) fail(`${where}.compared must be a list of the alternatives compared`);
  if ('reason' in c && !isText(c.reason)) fail(`${where}.reason must be text`);
  if ('decisionPack' in c && !DECISION_PACK.test(c.decisionPack)) fail(`${where}.decisionPack must be <pack id>@<researchedAt>, e.g. web-framework@2026-12-20`);
  if (layer && 'adr' in c && !/^\d{4}$/.test(c.adr)) fail(`${where}.adr must be the ADR's number, e.g. "0003"`);
  if (layer && 'hard' in c && typeof c.hard !== 'boolean') fail(`${where}.hard must be true or false`);
}

function checkStackPatch(patch) {
  if ('toolchain' in patch && !KNOWN_TOOLCHAINS.includes(patch.toolchain)) fail(`unknown toolchain "${patch.toolchain}" (toolchains: ${KNOWN_TOOLCHAINS.join(', ')})`);
  if ('primary' in patch) checkChoice('primary', patch.primary);
  if ('layers' in patch) {
    if (!isObj(patch.layers)) fail('layers must be an object keyed by decision id');
    for (const [id, c] of Object.entries(patch.layers)) {
      if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) fail(`layer "${id}" must be a decision id (lowercase, dashes), e.g. hosting`);
      checkChoice(`layers.${id}`, c, { layer: true });
    }
  }
  // The task contract's commands for a toolchain KeelWright doesn't scaffold (spec 5.5), given by the
  // tech lead: { "lint": "golangci-lint run", "check": "…" }.
  if ('tasks' in patch) {
    if (!isObj(patch.tasks)) fail('tasks must be an object: { "<task of the contract>": "<command>" }');
    for (const [task, command] of Object.entries(patch.tasks)) {
      if (!TASKS.includes(task)) fail(`tasks.${task}: not a task of the contract (${TASKS.join(', ')})`);
      if (!isText(command)) fail(`tasks.${task}: the command must be text`);
    }
  }
  if ('preferences' in patch) {
    const p = patch.preferences;
    if (!isObj(p) || !/^\d{4}-\d{2}-\d{2}$/.test(p.date ?? '') || !isTextList(p.used ?? null)) fail('preferences must be { "date": "YYYY-MM-DD", "used": ["<entry as team show lists it>", …] }');
  }
}

export function mergeStack(state, patch) {
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) fail('stack must be a JSON object');
  checkStackPatch(patch);
  // Nested objects (versions, packs, layers) are merged key by key, so a step can add a few
  // versions without restating the others.
  for (const [k, v] of Object.entries(patch)) {
    state.stack[k] = isObj(v) && isObj(state.stack[k]) ? { ...state.stack[k], ...v } : v;
  }
}

// ---------------------------------------------------------------------------
// Files and hashes
// ---------------------------------------------------------------------------

function normaliseOutputs(root, outputs) {
  if (!outputs.length) fail('list at least one output file');
  const files = outputs.map((o) => {
    const abs = resolve(root, o);
    const rel = relative(root, abs);
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) fail(`output "${o}" is outside the project`);
    if (!existsSync(abs)) fail(`output "${o}" does not exist`);
    return rel.split(sep).join('/');
  });
  return [...new Set(files)].sort();
}

function listFiles(root, path) {
  const abs = join(root, path);
  if (!existsSync(abs)) return [];
  if (!statSync(abs).isDirectory()) return [path];
  return readdirSync(abs, { withFileTypes: true })
    .filter((e) => !HASH_IGNORE.has(e.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => listFiles(root, `${path}/${e.name}`));
}

// sha256 of a file, or of every file in a directory (path + content); null when it is missing.
export function hashPath(root, path) {
  const abs = join(root, path);
  if (!existsSync(abs)) return null;
  const hash = createHash('sha256');
  if (statSync(abs).isDirectory()) {
    for (const f of listFiles(root, path)) {
      hash.update(`${f}\0`);
      hash.update(readFileSync(join(root, f)));
      hash.update('\0');
    }
  } else {
    hash.update(readFileSync(abs));
  }
  return `sha256:${hash.digest('hex')}`;
}

function hashAll(root, files) {
  return Object.fromEntries(files.map((f) => [f, hashPath(root, f)]));
}
