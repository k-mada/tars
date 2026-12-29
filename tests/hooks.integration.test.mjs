import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { TARS, tempRepo } from "./helpers.mjs";

const hook = (repo, name, input, env = {}) =>
  spawnSync(process.execPath, [join(TARS, "hooks", name)], {
    input: JSON.stringify({ cwd: repo, ...input }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo, PATH: "/usr/bin:/bin", ...env },
  });
const commitAll = (git) => git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "-m", "c");

test("guard-main denies a commit on main with the PreToolUse JSON shape", (t) => {
  const { dir } = tempRepo(t, { commit: true });
  const out = hook(dir, "guard-main.mjs", { tool_input: { command: 'git commit -m "x"' } });
  assert.equal(out.status, 0);
  const decision = JSON.parse(out.stdout).hookSpecificOutput;
  assert.equal(decision.hookEventName, "PreToolUse");
  assert.equal(decision.permissionDecision, "deny");
  assert.match(decision.permissionDecisionReason, /main/);
});

test("guard-main is silent on a feature branch", (t) => {
  const { dir, git } = tempRepo(t, { commit: true });
  git("checkout", "-q", "-b", "feat/x");
  const out = hook(dir, "guard-main.mjs", { tool_input: { command: 'git commit -m "x" && git push -u origin feat/x' } });
  assert.equal(out.status, 0);
  assert.equal(out.stdout, "");
});

test("comment-ceiling blocks once, then lets the turn end", (t) => {
  const { dir } = tempRepo(t, { commit: true });
  writeFileSync(join(dir, "a.py"), "# one\n# two\n# three\nx = 1\n");
  const first = hook(dir, "comment-ceiling.mjs", {});
  assert.equal(first.status, 2);
  assert.match(first.stderr, /a\.py:1-3/);
  assert.equal(hook(dir, "comment-ceiling.mjs", { stop_hook_active: true }).status, 0);
});

test("comment-ceiling also sees blocks already committed on the branch", (t) => {
  const { dir, git } = tempRepo(t, { commit: true });
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("checkout", "-q", "-b", "feat/committed");
  writeFileSync(join(dir, "b.ts"), "// one\n// two\n// three\nx()\n");
  git("add", "b.ts");
  commitAll(git);
  const out = hook(dir, "comment-ceiling.mjs", {});
  assert.equal(out.status, 2);
  assert.match(out.stderr, /b\.ts:1-3/);
});

test("comment-ceiling ignores files it cannot scan", (t) => {
  const { dir } = tempRepo(t, { commit: true });
  writeFileSync(join(dir, "notes.md"), "# one\n# two\n# three\n");
  assert.equal(hook(dir, "comment-ceiling.mjs", {}).status, 0);
});

test("session-start points at the bundled rules when the sibling import is missing", (t) => {
  const { dir } = tempRepo(t);
  writeFileSync(join(dir, "CLAUDE.md"), "@../tars/AGENTS.md\n@AGENTS.md\n");
  const out = hook(dir, "session-start.mjs", {}, { CLAUDE_PLUGIN_ROOT: "/plugin" });
  assert.equal(out.status, 0);
  assert.match(out.stdout, /\/plugin\/AGENTS\.md/);
});

test("session-start says nothing for a project that does not import tars", (t) => {
  const { dir } = tempRepo(t);
  writeFileSync(join(dir, "CLAUDE.md"), "Mentions @../tars/AGENTS.md in prose only.\n");
  const out = hook(dir, "session-start.mjs", {});
  assert.equal(out.status, 0);
  assert.equal(out.stdout, "");
});
