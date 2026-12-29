---
name: sync-agents-md
description: Use before opening a PR, or when asked whether docs are stale, in a repo that follows the tars rules. Finds statements in the project AGENTS.md (and tars AGENTS.md) that the branch diff makes false, and new traps or conventions the diff adds that a future agent would need, then updates the right file in the same PR.
---

# Sync AGENTS.md with the diff

1. **Collect.** `git diff origin/main...HEAD` plus uncommitted changes. If the diff touches only tests or formatting, report "no docs impact" and stop.
2. **Audit.** Dispatch the `agents-md-auditor` agent with the repo path and base ref. It reads the diff against the project `AGENTS.md`, the tars `AGENTS.md` that `CLAUDE.md` imports, and any doc those files name. It returns findings; it edits nothing.
3. **Check each finding against the code.** The auditor can be wrong. Keep only what the code confirms.
4. **Place each kept finding.**
   - Project fact (schema, route, env var, trap in this code): edit the project `AGENTS.md` in this PR.
   - A rule for every repo: do not put it in the project file. File it on tars, `bd create` in the tars repo or a `k-mada/tars` issue, and tell the user.
   - A Claude Code-only rule: the project `CLAUDE.md`.
5. **Write like the file.** Match its register: short, the reason and the trap, no restating of code. Remove text the diff made false; do not add a "changed in" note.

Report: findings, kept, edits made, anything filed on tars.
