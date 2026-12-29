export const MAX_COMMENT_LINES = 2;

const C_FAMILY = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts|go|rs|java|kt|swift|c|h|cpp|cs)$/;
const HASH_FAMILY = /\.(py|pyi|sh|bash|zsh|rb)$/;

export function languageOf(file) {
  if (C_FAMILY.test(file)) return "c";
  if (HASH_FAMILY.test(file)) return "hash";
  return null;
}

function classifier(lang) {
  if (lang === "hash") {
    return (trimmed, lineNo) => ({
      isComment: trimmed.startsWith("#") && !(lineNo === 1 && trimmed.startsWith("#!")),
      opensDoc: false,
    });
  }
  let inBlock = false;
  return (trimmed) => {
    if (inBlock) {
      if (trimmed.includes("*/")) inBlock = false;
      return { isComment: true, opensDoc: false };
    }
    if (trimmed.startsWith("//")) return { isComment: true, opensDoc: false };
    if (trimmed.startsWith("/*")) {
      if (!trimmed.slice(2).includes("*/")) inBlock = true;
      return { isComment: true, opensDoc: trimmed.startsWith("/**") };
    }
    return { isComment: false, opensDoc: false };
  };
}

/**
 * Finds runs of more than MAX_COMMENT_LINES consecutive added comment lines, doc comments exempt.
 * `added` is a Set of 1-based line numbers, or "ALL" for an untracked file.
 */
export function commentViolations(file, lines, added) {
  const lang = languageOf(file);
  if (!lang) return [];
  const classify = classifier(lang);
  const isAdded = (n) => added === "ALL" || added.has(n);
  const violations = [];
  let run = null;
  const flush = () => {
    if (run && !run.doc && run.count > MAX_COMMENT_LINES) violations.push(`${file}:${run.first}-${run.last}`);
    run = null;
  };
  lines.forEach((line, i) => {
    const lineNo = i + 1;
    const { isComment, opensDoc } = classify(line.trim(), lineNo);
    if (!isComment) return flush();
    run ??= { doc: opensDoc, count: 0 };
    if (isAdded(lineNo)) {
      run.count++;
      run.first ??= lineNo;
      run.last = lineNo;
    }
  });
  flush();
  return violations;
}

/** Maps each file in a `git diff --unified=0` to the Set of new-side line numbers it adds. */
export function addedLines(diff) {
  const map = new Map();
  let file = null;
  let next = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) {
      const path = line.slice(4).trim();
      file = path === "/dev/null" ? null : path.replace(/^b\//, "");
      if (file && !map.has(file)) map.set(file, new Set());
    } else if (line.startsWith("@@")) {
      next = Number(/\+(\d+)/.exec(line)?.[1] ?? 0);
    } else if (file && line.startsWith("+")) {
      map.get(file).add(next++);
    }
  }
  return map;
}
