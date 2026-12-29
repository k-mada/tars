import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { adopt, BEADS_ATTRIBUTE } from "../cli/adopt.mjs";
import { doctor } from "../cli/doctor.mjs";
import { TARS, tempDir, tempRepo } from "./helpers.mjs";

const env = {
  pluginList: '[{"id":"tars@tars","enabled":true,"version":"0.1.0","scope":"user"}]',
  ghOk: true,
  mainProtected: true,
};
const statusOf = (results, name) => results.find((r) => r.name === name)?.status;

function setup(t) {
  const root = tempDir(t, "tars-cli-");
  const tars = join(root, "tars");
  cpSync(join(TARS, "templates"), join(tars, "templates"), { recursive: true });
  writeFileSync(join(tars, "AGENTS.md"), "# shared\n");
  const project = join(root, "proj");
  mkdirSync(project);
  const { git } = tempRepo(t, { dir: project });
  return { tars, project, git };
}

test("adopt creates CLAUDE.md and AGENTS.md with a relative import", (t) => {
  const { tars, project } = setup(t);
  assert.deepEqual(adopt(project, { tarsRoot: tars }), ["create CLAUDE.md", "create AGENTS.md"]);
  assert.match(readFileSync(join(project, "CLAUDE.md"), "utf8"), /^@\.\.\/tars\/AGENTS\.md\n@AGENTS\.md\n/);
});

test("adopt prepends the import to an existing CLAUDE.md, once", (t) => {
  const { tars, project } = setup(t);
  writeFileSync(join(project, "CLAUDE.md"), "@AGENTS.md\n\n# Claude Code\n");
  writeFileSync(join(project, "AGENTS.md"), "# mine\n");
  assert.deepEqual(adopt(project, { tarsRoot: tars }), ["add @../tars/AGENTS.md to CLAUDE.md"]);
  assert.deepEqual(adopt(project, { tarsRoot: tars }), []);
  assert.equal(readFileSync(join(project, "CLAUDE.md"), "utf8"), "@../tars/AGENTS.md\n@AGENTS.md\n\n# Claude Code\n");
});

test("adopt is idempotent whatever the tars checkout is called", (t) => {
  const { tars, project } = setup(t);
  const renamed = join(tars, "..", "tars-sdlc");
  cpSync(tars, renamed, { recursive: true });
  adopt(project, { tarsRoot: renamed });
  assert.deepEqual(adopt(project, { tarsRoot: renamed }), []);
  assert.match(readFileSync(join(project, "CLAUDE.md"), "utf8"), /^@\.\.\/tars-sdlc\/AGENTS\.md\n@AGENTS\.md\n/);
});

test("adopt leaves the tars checkout itself alone", (t) => {
  const { tars } = setup(t);
  writeFileSync(join(tars, "CLAUDE.md"), "@AGENTS.md\n");
  assert.deepEqual(adopt(tars, { tarsRoot: tars }), []);
});

test("dry run changes nothing", (t) => {
  const { tars, project } = setup(t);
  adopt(project, { tarsRoot: tars, dryRun: true });
  assert.throws(() => readFileSync(join(project, "CLAUDE.md")));
});

test("a tracked beads export gets the attribute and the per-clone config", async (t) => {
  const { tars, project, git } = setup(t);
  mkdirSync(join(project, ".beads"));
  writeFileSync(join(project, ".beads/issues.jsonl"), "{}\n");
  writeFileSync(join(project, ".gitattributes"), "*.png binary");
  git("add", ".");
  adopt(project, { tarsRoot: tars });
  assert.equal(readFileSync(join(project, ".gitattributes"), "utf8"), `*.png binary\n${BEADS_ATTRIBUTE}\n`);
  assert.match(git("config", "--get", "merge.beads-jsonl.driver"), /tars\/scripts\/merge-beads-jsonl\.mjs" %O %A %B/);
  assert.deepEqual(adopt(project, { tarsRoot: tars }), []);
  assert.equal(statusOf(await doctor(project, { tarsRoot: tars, env }), "beads merge driver and filter"), "ok");
});

test("doctor fails an unadopted repo and passes an adopted one", async (t) => {
  const { tars, project } = setup(t);
  assert.equal(statusOf(await doctor(project, { tarsRoot: tars, env }), "CLAUDE.md imports tars AGENTS.md"), "fail");
  adopt(project, { tarsRoot: tars });
  const after = await doctor(project, { tarsRoot: tars, env });
  assert.ok(after.every((r) => r.status === "ok"), JSON.stringify(after));
});

test("doctor warns when project settings still run hooks the plugin owns", async (t) => {
  const { tars, project } = setup(t);
  adopt(project, { tarsRoot: tars });
  mkdirSync(join(project, ".claude"));
  writeFileSync(join(project, ".claude/settings.json"), '{"hooks":{"SessionStart":[{"hooks":[{"command":"bd prime"}]}]}}');
  assert.equal(statusOf(await doctor(project, { tarsRoot: tars, env }), "no hooks duplicated by the plugin"), "warn");
});

test("doctor ignores permission rules that only mention a plugin-owned command", async (t) => {
  const { tars, project } = setup(t);
  adopt(project, { tarsRoot: tars });
  mkdirSync(join(project, ".claude"));
  writeFileSync(join(project, ".claude/settings.local.json"), '{"permissions":{"allow":["Bash(bd prime *)"]}}');
  assert.equal(statusOf(await doctor(project, { tarsRoot: tars, env }), "no hooks duplicated by the plugin"), "ok");
});

test("a passing check carries no fix hint", async (t) => {
  const { tars, project, git } = setup(t);
  mkdirSync(join(project, ".beads"));
  writeFileSync(join(project, ".beads/issues.jsonl"), "{}\n");
  git("add", ".");
  adopt(project, { tarsRoot: tars });
  const row = (await doctor(project, { tarsRoot: tars, env })).find((r) => r.name === ".gitattributes beads line");
  assert.deepEqual([row.status, row.detail], ["ok", ""]);
});

test("doctor fails a disabled plugin and an unprotected main", async (t) => {
  const { tars, project } = setup(t);
  adopt(project, { tarsRoot: tars });
  const results = await doctor(project, { tarsRoot: tars, env: { ...env, pluginList: "[]", mainProtected: false } });
  assert.equal(statusOf(results, "tars plugin enabled"), "fail");
  assert.equal(statusOf(results, "GitHub requires a PR to change main"), "fail");
});
