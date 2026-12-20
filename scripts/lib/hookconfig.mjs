// .claude/hooks/config.json for a kickoff project (spec 5.3, 5.5): the formatter and linter run on
// each edited file, and the check task when Claude stops. The commands come from the On edit tables
// of the project's stack packs; without any, from the tools the scaffolded project has (found the way
// /adopt finds them), else the language's own formatter (dart format, rustfmt). Never a tool the
// project didn't choose.

import { basename } from 'node:path';
import { analyse, hookConfig as foundHookConfig } from './analyse.mjs';
import { projectScaffolds } from './packs.mjs';
import { TOOLCHAIN, detectToolchain, stateTasks, taskCommand } from './toolchains.mjs';

export function projectHookConfig(root) {
  const tc = detectToolchain(root);
  const info = TOOLCHAIN[tc] ?? TOOLCHAIN.other;
  let source = 'packs';
  let onEdit = projectScaffolds(root).flatMap((p) =>
    p.scaffold.onEdit
      .filter((e) => e.command)
      .map((e) => {
        const run = e.command.split(/\s+/);
        return { ...(e.files ? { files: e.files } : {}), run, ...(e.report ? { report: true, label: basename(run[0]) } : {}) };
      }),
  );
  if (!onEdit.length && ['node', 'python', 'dart', 'rust'].includes(tc)) {
    onEdit = foundHookConfig(analyse(root), root).onEdit;
    source = 'project';
  }
  if (!onEdit.length) {
    onEdit = info.onEdit;
    source = onEdit.length ? 'toolchain' : 'none';
  }
  const own = taskCommand(tc, 'check', { tasks: stateTasks(root) });
  // The tech lead's command may be a shell line (`a && b`): run it through sh.
  const check = tc === 'editor' || !own ? null : tc === 'other' ? { run: ['sh', '-c', own], requires: null, label: own } : info.check;
  return { onEdit, check, source };
}
