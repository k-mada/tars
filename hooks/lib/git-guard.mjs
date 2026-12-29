import { resolve } from "node:path";
import { homedir } from "node:os";

export const PROTECTED = new Set(["main", "master"]);

const OPERATORS = new Set([";", "|", "&", "\n", "(", ")"]);
const WRAPPERS = new Set(["command", "env", "sudo", "exec", "time", "nice", "nohup"]);
const WRAPPER_OPTS_WITH_VALUE = new Set(["-u", "-g"]);
const SHELLS = new Set(["bash", "sh", "zsh", "dash"]);
const GIT_OPTS_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace"]);
const PUSH_OPTS_WITH_VALUE = new Set(["--repo", "-o", "--push-option", "--receive-pack", "--exec"]);

const REDIRECTION = /^\d*(?:&>>?|>&|>>?|<)(.*)$/;

function dropRedirections(words) {
  const kept = [];
  for (let i = 0; i < words.length; i++) {
    const m = REDIRECTION.exec(words[i]);
    if (!m) kept.push(words[i]);
    else if (m[1] === "") i++;
  }
  return kept;
}

function heredocEnd(command, from, docs) {
  let j = from;
  for (const { delim, strip } of docs) {
    for (;;) {
      const end = command.indexOf("\n", j);
      const line = command.slice(j, end === -1 ? undefined : end);
      j = end === -1 ? command.length : end + 1;
      if ((strip ? line.replace(/^\t+/, "") : line) === delim || end === -1) break;
    }
  }
  return j;
}

/**
 * Splits a shell command into word lists, one per simple command, without redirections or heredoc
 * bodies. Quotes are honoured; expansions are not. `unterminated` reports a quote left open.
 */
export function lex(command) {
  const out = [[]];
  const heredocs = [];
  let word = null;
  let quote = null;
  const push = () => {
    if (word !== null) out.at(-1).push(word);
    word = null;
  };
  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"' && i + 1 < command.length) word += command[++i];
      else word += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      word ??= "";
      continue;
    }
    if (ch === "\\" && i + 1 < command.length) {
      word = (word ?? "") + command[++i];
      continue;
    }
    if (ch === "<" && command[i + 1] === "<" && command[i + 2] !== "<") {
      push();
      let j = i + 2;
      const strip = command[j] === "-";
      if (strip) j++;
      while (command[j] === " " || command[j] === "\t") j++;
      let delim = "";
      while (j < command.length && !/[\s;&|<>()]/.test(command[j])) delim += command[j++];
      heredocs.push({ delim: delim.replace(/['"\\]/g, ""), strip });
      i = j - 1;
      continue;
    }
    if (ch === "&" && (command[i - 1] === ">" || command[i + 1] === ">")) {
      word = (word ?? "") + ch;
      continue;
    }
    if (ch === "\n" && heredocs.length) {
      push();
      out.push([]);
      i = heredocEnd(command, i + 1, heredocs.splice(0)) - 1;
      continue;
    }
    if (OPERATORS.has(ch)) {
      push();
      out.push([]);
      continue;
    }
    if (/\s/.test(ch)) {
      push();
      continue;
    }
    word = (word ?? "") + ch;
  }
  push();
  const segments = out.map(dropRedirections).filter((words) => words.length > 0);
  return { segments, unterminated: quote !== null };
}

const basename = (word) => word.slice(word.lastIndexOf("/") + 1);

/** Drops leading `VAR=value` words and wrappers such as `env`, `sudo -u x` or `command`. */
function unwrap(words) {
  let i = 0;
  for (;;) {
    while (i < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i])) i++;
    if (!WRAPPERS.has(basename(words[i] ?? ""))) break;
    i++;
    while (i < words.length && /^(-|\d+$)/.test(words[i])) i += WRAPPER_OPTS_WITH_VALUE.has(words[i]) ? 2 : 1;
  }
  const rest = words.slice(i);
  if (rest.length) rest[0] = basename(rest[0]);
  return rest;
}

const expandHome = (p) => (p === "~" || p.startsWith("~/") ? homedir() + p.slice(1) : p);

function parseGit(words, cwd) {
  let dir = cwd;
  let i = 1;
  while (i < words.length && words[i].startsWith("-")) {
    const opt = words[i];
    if (GIT_OPTS_WITH_VALUE.has(opt)) {
      if (opt === "-C") dir = resolve(dir, expandHome(words[i + 1] ?? "."));
      i += 2;
    } else i++;
  }
  return { dir, sub: words[i], args: words.slice(i + 1) };
}

const branchOf = (ref, current) => {
  const name = ref === "HEAD" ? current : ref;
  return name?.replace(/^refs\/heads\//, "") ?? null;
};

function pushTargets(args, current) {
  const positional = [];
  const flags = new Set();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (PUSH_OPTS_WITH_VALUE.has(a)) i++;
    else if (a.startsWith("-")) flags.add(a.split("=")[0]);
    else positional.push(a);
  }
  if (flags.has("--all") || flags.has("--mirror") || flags.has("--branches")) return ["every branch"];
  const refspecs = positional.slice(1);
  if (refspecs.length === 0) return flags.has("--tags") ? [] : [current];
  return refspecs.map((spec) => {
    const s = spec.replace(/^\+/, "");
    return branchOf(s.includes(":") ? s.slice(s.indexOf(":") + 1) : s, current);
  });
}

/**
 * Returns one reason per git write in `command` that would land on a protected branch.
 * `ctx.currentBranch(dir)` and `ctx.hasCommits(dir)` are injected so tests need no repo.
 */
export function protectedWrites(command, ctx) {
  const branches = new Map();
  const currentBranch = (dir) => {
    if (!branches.has(dir)) branches.set(dir, ctx.currentBranch(dir));
    return branches.get(dir);
  };
  return scan(command, ctx.cwd, { ...ctx, currentBranch });
}

function scan(command, startDir, ctx) {
  const { segments, unterminated } = lex(command);
  if (unterminated && /\bgit\b[\s\S]*\b(commit|push)\b/.test(command)) {
    return ["a git commit or push inside a command with an unclosed quote. Split it into simple commands"];
  }
  const reasons = [];
  let cwd = startDir;
  for (const raw of segments) {
    const words = unwrap(raw);
    if (words[0] === "cd") {
      cwd = resolve(cwd, expandHome(words[1] ?? homedir()));
      continue;
    }
    if (SHELLS.has(words[0]) && words.includes("-c")) {
      reasons.push(...scan(words[words.indexOf("-c") + 1] ?? "", cwd, ctx));
      continue;
    }
    if (words[0] !== "git") continue;
    const { dir, sub, args } = parseGit(words, cwd);
    if (sub === "commit") {
      const branch = ctx.currentBranch(dir);
      if (PROTECTED.has(branch) && ctx.hasCommits(dir)) {
        reasons.push(`git commit on ${branch}. Branch first: git checkout -b <type>/<topic>-<issue-id>`);
      }
    } else if (sub === "push") {
      for (const target of pushTargets(args, ctx.currentBranch(dir))) {
        if (target === "every branch" || PROTECTED.has(target)) {
          reasons.push(`git push to ${target}. Push a feature branch and open a PR`);
        }
      }
    }
  }
  return reasons;
}
