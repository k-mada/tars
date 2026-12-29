import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { git, importTarget, isTracked, readIfExists, TARS_ROOT } from "./util.mjs";

export const BEADS_ATTRIBUTE = ".beads/issues.jsonl merge=beads-jsonl filter=beads-jsonl";

export const beadsGitConfig = (tarsRoot) => ({
  "merge.beads-jsonl.name": "beads JSONL union merge",
  "merge.beads-jsonl.driver": `node "${join(tarsRoot, "scripts/merge-beads-jsonl.mjs")}" %O %A %B`,
  "filter.beads-jsonl.clean": "LC_ALL=C sort",
  "filter.beads-jsonl.smudge": "cat",
});

export const hasBeadsAttribute = (dir) =>
  (readIfExists(join(dir, ".gitattributes")) ?? "").split("\n").includes(BEADS_ATTRIBUTE);

/** The beads keys whose local git config is unset or differs from what tars expects. */
export function staleBeadsConfig(dir, tarsRoot) {
  const raw = git(dir, ["config", "--local", "--get-regexp", "^(merge|filter)\\.beads-jsonl\\."]) ?? "";
  const current = new Map(raw.split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf(" ")), l.slice(l.indexOf(" ") + 1)]));
  return Object.entries(beadsGitConfig(tarsRoot)).filter(([key, value]) => current.get(key) !== value);
}

const template = (tarsRoot, name) => readFileSync(join(tarsRoot, "templates", name), "utf8");

/** Plans the changes that wire `dir` to tars; applies them unless `dryRun`. Idempotent. */
export function adopt(dir, { tarsRoot = TARS_ROOT, dryRun = false } = {}) {
  const actions = [];
  if (resolve(dir) === resolve(tarsRoot)) return actions;
  const importLine = `@${relative(dir, tarsRoot) || "."}/AGENTS.md`;
  const write = (file, content, what) => {
    actions.push(what);
    if (!dryRun) writeFileSync(join(dir, file), content);
  };

  const claude = readIfExists(join(dir, "CLAUDE.md"));
  if (claude === null) {
    write("CLAUDE.md", template(tarsRoot, "CLAUDE.project.md").replace("{{TARS_IMPORT}}", importLine), "create CLAUDE.md");
  } else if (!importTarget(dir)) {
    write("CLAUDE.md", `${importLine}\n${claude}`, `add ${importLine} to CLAUDE.md`);
  }

  if (!existsSync(join(dir, "AGENTS.md"))) {
    write("AGENTS.md", template(tarsRoot, "AGENTS.project.md"), "create AGENTS.md");
  }

  if (isTracked(dir, ".beads/issues.jsonl")) {
    if (!hasBeadsAttribute(dir)) {
      const attrs = readIfExists(join(dir, ".gitattributes")) ?? "";
      const sep = attrs === "" || attrs.endsWith("\n") ? "" : "\n";
      write(".gitattributes", `${attrs}${sep}${BEADS_ATTRIBUTE}\n`, "add beads merge/filter to .gitattributes");
    }
    for (const [key, value] of staleBeadsConfig(dir, tarsRoot)) {
      actions.push(`git config ${key}`);
      if (!dryRun) git(dir, ["config", "--local", key, value]);
    }
  }
  return actions;
}
