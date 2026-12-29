#!/usr/bin/env node
import { join } from "node:path";
import { addedLines, commentViolations, languageOf, MAX_COMMENT_LINES } from "./lib/comments.mjs";
import { failOpen, readHookInput } from "./lib/io.mjs";
import { git, readIfExists } from "./lib/exec.mjs";

failOpen();

const input = readHookInput();
const root = git(input.cwd ?? process.cwd(), ["rev-parse", "--show-toplevel"])?.trim();
if (!root) process.exit(0);

const forkPoint = (git(root, ["merge-base", "HEAD", "origin/HEAD"]) ?? git(root, ["merge-base", "HEAD", "origin/main"]))?.trim();
const files = addedLines(git(root, ["diff", forkPoint || "HEAD", "--no-color", "--unified=0"]) ?? "");
for (const f of (git(root, ["ls-files", "--others", "--exclude-standard"]) ?? "").split("\n")) {
  if (f) files.set(f, "ALL");
}

const violations = [];
for (const [file, added] of files) {
  if (!languageOf(file)) continue;
  const text = readIfExists(join(root, file));
  if (text !== null) violations.push(...commentViolations(file, text.split("\n"), added));
}
if (violations.length === 0) process.exit(0);

process.stderr.write(
  `tars comment ceiling (AGENTS.md): trim or delete these comment runs added on this branch ` +
    `(more than ${MAX_COMMENT_LINES} lines, not doc comments):\n` +
    violations.map((v) => `  ${v}`).join("\n") +
    "\n",
);
// Block once; on the retry let the turn end so a false positive cannot loop forever.
process.exit(input.stop_hook_active === true ? 0 : 2);
