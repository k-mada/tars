export const HOOK_OUTPUT_CAP = 10_000;
export const PRIME_BUDGET = HOOK_OUTPUT_CAP - 500;

const MEMORIES = /^## Persistent Memories.*$/m;
const TRUNCATED = "\n\n[Truncated to fit the hook output cap. Run `bd prime --full` for the rest.]\n";

function collapseMemories(text) {
  const match = MEMORIES.exec(text);
  if (!match) return null;
  const head = text.slice(0, match.index);
  const rest = text.slice(match.index + match[0].length);
  const nextSection = rest.search(/^#{1,2} /m);
  const body = nextSection === -1 ? rest : rest.slice(0, nextSection);
  const tail = nextSection === -1 ? "" : rest.slice(nextSection);
  const keys = [...body.matchAll(/^### (.+)$/gm)].map(([, key]) => `- ${key}`);
  return (
    `${head}${match[0]}\n\n` +
    "Bodies omitted to fit the hook output cap. Read one with `bd memories <keyword>`.\n\n" +
    `${keys.join("\n")}\n${tail ? `\n${tail}` : ""}`
  );
}

/**
 * Fits `bd prime` output into `limit` chars. Memory bodies go first, since they are most of it;
 * if bd's layout has changed, `compact()` (bd's own `--mcp` output) stands in; truncation is last.
 */
export function fitPrime(full, limit, compact) {
  if (full.length <= limit) return full;
  const collapsed = collapseMemories(full);
  if (collapsed && collapsed.length <= limit) return collapsed;
  const fallback = compact() ?? collapsed ?? full;
  return fallback.length <= limit ? fallback : fallback.slice(0, limit - TRUNCATED.length) + TRUNCATED;
}
