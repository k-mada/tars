import { execFile, execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, relative, resolve } from "node:path";

export const TARS_ROOT = join(import.meta.dirname, "..", "..");

/** Runs a command and returns stdout, or null when it fails or is missing. */
export function run(cmd, args, cwd, timeout = 20_000) {
  try {
    return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout });
  } catch {
    return null;
  }
}

/** Async `run`, for independent slow commands that can overlap. */
export const runAsync = (cmd, args, cwd, timeout = 20_000) =>
  new Promise((done) => execFile(cmd, args, { cwd, encoding: "utf8", timeout }, (err, out) => done(err ? null : out)));

export const git = (dir, args) => run("git", args, dir);

export function readIfExists(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

const IMPORT_LINE = /^@(\S+)\s*$/gm;

/**
 * The shared-rules import in `dir`'s CLAUDE.md: the first `@` line naming an AGENTS.md outside `dir`.
 * Returns `{ target, present }`, or null when there is none.
 */
export function importTarget(dir) {
  for (const [, path] of (readIfExists(join(dir, "CLAUDE.md")) ?? "").matchAll(IMPORT_LINE)) {
    const abs = resolve(dir, path.startsWith("~/") ? homedir() + path.slice(1) : path);
    if (basename(abs) === "AGENTS.md" && relative(dir, abs).startsWith("..")) {
      return { target: path, present: existsSync(abs) };
    }
  }
  return null;
}
