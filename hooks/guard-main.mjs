#!/usr/bin/env node
import { protectedWrites } from "./lib/git-guard.mjs";
import { failOpen, readHookInput } from "./lib/io.mjs";
import { run } from "./lib/exec.mjs";

failOpen({ loud: true });

const input = readHookInput();
const command = input.tool_input?.command ?? "";
if (!/\bgit\b/.test(command)) process.exit(0);

const reasons = protectedWrites(command, {
  cwd: input.cwd ?? process.cwd(),
  currentBranch: (dir) => run("git", ["symbolic-ref", "--short", "-q", "HEAD"], dir)?.trim() ?? null,
  hasCommits: (dir) => run("git", ["rev-parse", "-q", "--verify", "HEAD"], dir) !== null,
});
if (reasons.length === 0) process.exit(0);

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: `tars: every change reaches main through a PR. Blocked: ${reasons.join("; ")}.`,
    },
  }),
);
