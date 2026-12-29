#!/usr/bin/env node
import { resolve } from "node:path";
import { adopt } from "../cli/adopt.mjs";
import { doctor } from "../cli/doctor.mjs";

const USAGE = `usage: tars <command> [dir]

  adopt [dir] [--dry-run]   wire a repo to tars (CLAUDE.md import, templates, beads merge driver)
  doctor [dir]              check the wiring; exit 1 on any failure`;

const [command, ...rest] = process.argv.slice(2);
const dir = resolve(rest.find((a) => !a.startsWith("-")) ?? ".");

if (command === "adopt") {
  const dryRun = rest.includes("--dry-run");
  const actions = adopt(dir, { dryRun });
  if (actions.length === 0) console.log("already adopted, nothing to do");
  for (const a of actions) console.log(`${dryRun ? "would " : ""}${a}`);
  if (!dryRun && actions.some((a) => a.includes(".gitattributes"))) {
    console.log("then: git add --renormalize .beads/issues.jsonl .gitattributes");
  }
} else if (command === "doctor") {
  const results = await doctor(dir);
  const mark = { ok: "ok  ", warn: "warn", fail: "FAIL" };
  for (const r of results) console.log(`${mark[r.status]}  ${r.name}${r.detail ? `: ${r.detail}` : ""}`);
  process.exitCode = results.some((r) => r.status === "fail") ? 1 : 0;
} else {
  console.log(USAGE);
  process.exitCode = command === undefined || command === "help" ? 0 : 2;
}
