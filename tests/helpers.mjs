import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const TARS = join(import.meta.dirname, "..");

/** A temp directory removed when the test (or suite, for a `before` hook) ends. */
export function tempDir(t, prefix = "tars-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A git repo on `main`; `git(...)` runs in it. With `commit`, it has one empty commit. */
export function tempRepo(t, { dir = tempDir(t, "tars-repo-"), commit = false } = {}) {
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  if (commit) git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");
  return { dir, git };
}
