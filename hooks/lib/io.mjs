import { readFileSync } from "node:fs";

export function readHookInput() {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

/** A hook bug must not break the session: exit 0, and say why on stderr when `loud`. */
export function failOpen({ loud = false } = {}) {
  process.on("uncaughtException", (err) => {
    if (loud) process.stderr.write(`tars hook error (check skipped): ${err?.stack ?? err}\n`);
    process.exit(0);
  });
}
