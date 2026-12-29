import { test } from "node:test";
import assert from "node:assert/strict";
import { fitPrime, PRIME_BUDGET, HOOK_OUTPUT_CAP } from "../hooks/lib/prime.mjs";

const commands = "# Beads Workflow Context\n\n## Core Rules\n- rule\n\n## Essential Commands\n- bd ready\n";
const memories =
  "## Persistent Memories (2)\n\nStored via `bd remember`.\n\n" +
  "### first-key\n" + "long body ".repeat(500) + "\n\n" +
  "### second-key\nshort body\n";
const noFallback = () => assert.fail("fallback not expected");

test("the budget leaves headroom under the hook output cap", () => {
  assert.ok(PRIME_BUDGET < HOOK_OUTPUT_CAP);
});

test("output under the budget passes through unchanged", () => {
  assert.equal(fitPrime(commands, PRIME_BUDGET, noFallback), commands);
});

test("over budget, memory bodies collapse to their keys", () => {
  const out = fitPrime(commands + "\n" + memories, 1000, noFallback);
  assert.ok(out.length <= 1000, `length ${out.length}`);
  assert.match(out, /## Essential Commands/);
  assert.match(out, /first-key/);
  assert.match(out, /second-key/);
  assert.doesNotMatch(out, /long body/);
  assert.match(out, /bd memories/);
});

test("with no memories heading to collapse, bd's own compact output is used", () => {
  assert.equal(fitPrime("x".repeat(5000), 1000, () => "compact"), "compact");
});

test("a fallback still over budget is truncated with a pointer to the full output", () => {
  const out = fitPrime("x".repeat(5000), 1000, () => "y".repeat(5000));
  assert.ok(out.length <= 1000, `length ${out.length}`);
  assert.match(out, /bd prime --full/);
});
