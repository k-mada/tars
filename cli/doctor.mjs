import { existsSync } from "node:fs";
import { join } from "node:path";
import { hasBeadsAttribute, staleBeadsConfig } from "./adopt.mjs";
import { importTarget, isTracked, readIfExists, runAsync, TARS_ROOT } from "./util.mjs";

const PLUGIN_OWNED_HOOKS = [/\bbd prime\b/, /check-comment-blocks/];

async function mainRequiresPr(dir) {
  const repo = (await runAsync("gh", ["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"], dir))?.trim();
  if (!repo) return null;
  const [rules, protection] = await Promise.all([
    runAsync("gh", ["api", `repos/${repo}/rules/branches/main`, "--jq", "[.[].type]"], dir),
    runAsync("gh", ["api", `repos/${repo}/branches/main/protection`, "--jq", ".required_pull_request_reviews != null"], dir),
  ]);
  return rules?.includes("pull_request") || protection?.trim() === "true";
}

/**
 * Checks that `dir` is wired to tars. Each result is { name, status: "ok" | "warn" | "fail", detail }.
 * `env` injects `pluginList`, `ghOk` and `mainProtected` so tests need no Claude or GitHub.
 */
export async function doctor(dir, { tarsRoot = TARS_ROOT, env = {} } = {}) {
  const results = [];
  const check = (name, [status, detail = ""]) => results.push({ name, status, detail });

  const [pluginList, ghToken, protectedMain] = await Promise.all([
    "pluginList" in env ? env.pluginList : runAsync("claude", ["plugin", "list", "--json"], dir),
    "ghOk" in env ? env.ghOk : runAsync("gh", ["auth", "token"], dir).then((t) => t !== null),
    "mainProtected" in env ? env.mainProtected : mainRequiresPr(dir),
  ]);

  const found = importTarget(dir);
  check(
    "CLAUDE.md imports tars AGENTS.md",
    !found ? ["fail", "run: tars adopt"] : found.present ? ["ok", found.target] : ["fail", `${found.target} not found`],
  );
  check("AGENTS.md exists", [existsSync(join(dir, "AGENTS.md")) ? "ok" : "fail"]);

  let plugin = null;
  try {
    plugin = JSON.parse(pluginList ?? "[]").find((p) => p.id?.startsWith("tars@"));
  } catch {}
  check(
    "tars plugin enabled",
    pluginList === null
      ? ["warn", "claude CLI not found"]
      : plugin?.enabled
        ? ["ok", `${plugin.id} ${plugin.version} (${plugin.scope})`]
        : ["fail", "claude plugin marketplace add <tars>; claude plugin install tars@tars --scope user"],
  );

  if (isTracked(dir, ".beads/issues.jsonl")) {
    check(".gitattributes beads line", hasBeadsAttribute(dir) ? ["ok"] : ["fail", "run: tars adopt"]);
    const stale = staleBeadsConfig(dir, tarsRoot).map(([key]) => key);
    check("beads merge driver and filter", stale.length ? ["fail", `unset or stale: ${stale.join(", ")}`] : ["ok"]);
  }

  const hooksIn = (file) => {
    try {
      return JSON.stringify(JSON.parse(readIfExists(join(dir, file)) ?? "{}").hooks ?? {});
    } catch {
      return "";
    }
  };
  const duplicates = [".claude/settings.json", ".claude/settings.local.json"].filter((f) =>
    PLUGIN_OWNED_HOOKS.some((re) => re.test(hooksIn(f))),
  );
  check(
    "no hooks duplicated by the plugin",
    duplicates.length ? ["warn", `remove bd prime / comment hooks from ${duplicates.join(", ")}`] : ["ok"],
  );

  check("gh authenticated", [ghToken ? "ok" : "warn"]);
  check(
    "GitHub requires a PR to change main",
    protectedMain === null
      ? ["warn", "no GitHub remote or gh access"]
      : protectedMain
        ? ["ok"]
        : ["fail", "add a ruleset on main that requires a pull request (Settings > Rules)"],
  );
  return results;
}
