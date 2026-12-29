import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TARS, tempDir } from "./helpers.mjs";

const DRIVER = join(TARS, "scripts/merge-beads-jsonl.mjs");
const rec = (id, updated_at, title = id) => JSON.stringify({ _type: "issue", id, updated_at, title });
const ids = (lines) => lines.map((l) => JSON.parse(l).id);

function merge(t, base, ours, theirs) {
  const dir = tempDir(t, "tars-merge-");
  const [b, o, th] = ["base", "ours", "theirs"].map((n) => join(dir, n));
  writeFileSync(b, base.join("\n"));
  writeFileSync(o, ours.join("\n"));
  writeFileSync(th, theirs.join("\n"));
  const { status } = spawnSync(process.execPath, [DRIVER, b, o, th]);
  return { status, lines: readFileSync(o, "utf8").trim().split("\n").filter(Boolean) };
}

test("additions on both sides are unioned and sorted", (t) => {
  const base = [rec("a", "1")];
  const { status, lines } = merge(t, base, [...base, rec("c", "2")], [...base, rec("b", "2")]);
  assert.equal(status, 0);
  assert.deepEqual(ids(lines), ["a", "b", "c"]);
});

test("the newer copy of a record edited on both sides wins", (t) => {
  const { lines } = merge(t, [rec("a", "1", "old")], [rec("a", "2", "ours")], [rec("a", "3", "theirs")]);
  assert.equal(JSON.parse(lines[0]).title, "theirs");
});

test("a deletion on one side holds when the other side left the record alone", (t) => {
  const base = [rec("a", "1"), rec("b", "1")];
  assert.deepEqual(ids(merge(t, base, [rec("a", "1")], base).lines), ["a"]);
});

test("a deleted record edited on the other side is kept", (t) => {
  const base = [rec("a", "1"), rec("b", "1")];
  const { lines } = merge(t, base, [rec("a", "1")], [rec("a", "1"), rec("b", "2", "edited")]);
  assert.deepEqual(ids(lines), ["a", "b"]);
});

test("conflict markers make the driver fail so git shows the conflict", (t) => {
  assert.equal(merge(t, [rec("a", "1")], ["<<<<<<< ours", rec("a", "2")], [rec("a", "1")]).status, 1);
});
