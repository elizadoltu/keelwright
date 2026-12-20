#!/usr/bin/env node
// What a toolchain uses (reference/toolchains.md), for the scaffold and generate steps.
//
//   node toolchains.mjs hook-config [--root <dir>]          .claude/hooks/config.json for the project:
//                                                         its packs' On edit commands and its check task
//   node toolchains.mjs tasks <toolchain> [<project type>] [--root <dir>]
//                                                         required tasks and their commands
//   node toolchains.mjs detect [--root <dir>]             the toolchain the project is scaffolded as
//                                                         (state, else manifest; `other` for one not
//                                                         scaffolded yet)

import { resolve } from 'node:path';
import { projectHookConfig } from './lib/hookconfig.mjs';
import { TOOLCHAIN, detectToolchain, requiredTasks, scaffoldToolchain, stateTasks, taskCommand } from './lib/toolchains.mjs';

const argv = process.argv.slice(2);
const rootIdx = argv.indexOf('--root');
const root = resolve(rootIdx >= 0 ? argv[rootIdx + 1] : process.cwd());
const [cmd, arg, type] = argv.filter((a, i) => !a.startsWith('--') && (rootIdx < 0 || i !== rootIdx + 1));
const known = (t) => {
  const tc = scaffoldToolchain(t);
  if (!tc) {
    console.error(`error: unknown toolchain "${t}" (toolchains: ${Object.keys(TOOLCHAIN).join(', ')}, go, dotnet, jvm)`);
    process.exit(1);
  }
  return tc;
};

if (cmd === 'hook-config') {
  const { onEdit, check } = projectHookConfig(root);
  console.log(JSON.stringify({ onEdit, check }, null, 2));
} else if (cmd === 'tasks') {
  const tc = known(arg);
  const tasks = stateTasks(root);
  for (const task of requiredTasks(tc, type ?? null)) console.log(`${task.padEnd(14)} ${taskCommand(tc, task, { tasks }) ?? '(the tech lead gives it: stack.tasks)'}`);
} else if (cmd === 'detect') {
  console.log(detectToolchain(root) ?? '(unknown)');
} else {
  console.log('Usage: node toolchains.mjs hook-config [--root <dir>] | tasks <toolchain> [<project type>] [--root <dir>] | detect [--root <dir>]');
  process.exit(cmd ? 1 : 0);
}
