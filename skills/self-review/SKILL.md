---
name: self-review
description: Use when implementation on a branch is done and before committing for a PR, in a repo that follows the tars rules. Runs the quality gates, a simplification pass, then a correctness review of the whole diff, fixes real findings test-first, and records what was fixed and skipped for the PR body.
---

# Self-review

Required for every issue (tars `AGENTS.md`, Git workflow step 3). The order matters: simplify first, so the correctness review reads the final code.

1. **Gates, baseline.** Run the project's tests, lint, type check and build as its `AGENTS.md` names them. A failure now is yours to fix before review; do not review red code.
2. **Simplify.** Invoke the `simplify` skill on the branch diff (reuse, simplification, efficiency, altitude). Apply what holds up.
3. **Correctness.** Invoke the `code-review` skill on the current diff at its default level. Do not pick `max` or `ultra` unless the user asked.
4. **Triage each finding.**
   - Real bug: write a test that fails for that reason, watch it fail, fix, watch it pass.
   - False positive: skip it, with one line on why.
   - Real but out of scope: `bd create` a follow-up and skip it here.
5. **Gates, again.** All green, and no new warnings against the baseline.
6. **Comment ceiling.** No added run of 3+ comment lines outside doc comments (`git diff origin/main...HEAD`). The `Stop` hook also checks this.
7. **Record.** `bd update <id> --notes "self-review: fixed <...>; skipped <...> (<why>)"`. `tars:open-pr` copies this into the PR body.

Report the counts: findings, fixed, skipped, follow-ups filed.
