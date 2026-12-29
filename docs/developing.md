# Developing tars

tars follows its own `AGENTS.md`: beads issues, feature branches, PRs, self-review.

```bash
npm test                 # node:test, no dependencies
claude plugin validate . # manifests, skills, agents, hooks
claude --plugin-dir .    # try uncommitted plugin changes in one session
```

- **Hooks** are thin entry points (`hooks/*.mjs`) over pure functions in `hooks/lib/`. Test the function with injected git state; `tests/hooks.integration.test.mjs` runs each entry point as Claude Code would, with JSON on stdin.
- **Hook output** must stay under 10,000 characters, or Claude Code keeps only a 2,000-character preview. `hooks/lib/prime.mjs` owns that budget for `SessionStart`.
- **A hook must never break a session.** On any internal error it exits 0 and prints nothing, except where blocking is the point (`guard-main` denies, `comment-ceiling` exits 2 once).
- **Skills** call existing skills (superpowers, `/simplify`, `/code-review`) by name rather than restating them. A new skill earns its place by encoding a rule from `AGENTS.md` that nothing else covers.
- **Releasing**: local-directory installs pick up changes at the next session. For GitHub installs, bump `version` in `.claude-plugin/plugin.json`; installed copies stay on the old version until it changes.
- A change to `AGENTS.md` changes every adopted project. Say in the PR which projects' files it lets you delete or must change.
