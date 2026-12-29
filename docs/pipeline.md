# The pipeline

An AI-native SDLC puts each rule where it is cheapest to keep: a rule a machine can check becomes a hook, a procedure becomes a skill, a fact becomes a line in `AGENTS.md`, and a judgment stays with the person. Each stage below names who owns it.

| Stage | Owner | What happens | Enforced by |
|---|---|---|---|
| 1. Intake | person + `bd` | The work becomes a beads issue with a why and a definition of done. | `start-work` refuses untracked work |
| 2. Shape | `superpowers:brainstorming`, `writing-plans` | Unclear work gets a design; multi-step work gets a plan. Over ~10 files / 400 lines it is split into child issues. | `start-work` size check |
| 3. Branch | `tars:start-work` | A branch (or sibling worktree) from fresh `origin/main`, named `<type>/<topic>-<id>`. | `guard-main` hook: no commit or push to `main` |
| 4. Build | `superpowers:test-driven-development`, `systematic-debugging` | Test first; bug fixes start from a failing test. | project quality gates; project hooks (e.g. a type check after each edit) |
| 5. Self-review | `tars:self-review` | Gates, `/simplify`, `/code-review`, test-first fixes, gates again; fixed/skipped recorded on the issue. | `comment-ceiling` Stop hook |
| 6. Docs sync | `tars:sync-agents-md` + `agents-md-auditor` | Statements the diff made false are fixed in the same PR; rules for every repo go to tars. | `open-pr` runs it |
| 7. PR | `tars:open-pr` | Commit, push, ~200-word PR from the template, push verified against the PR's file list. | `guard-main`; CI in the project |
| 8. Review and merge | person | The person reads and merges. Agents never merge. | branch protection on GitHub |
| 9. Session end | `AGENTS.md` session completion | Follow-ups filed, issues updated, `bd dolt push`, `git push`. | `SessionStart` hook reloads `bd prime` after compaction |

## Context at session start

Claude Code loads, in order: `~/.claude/CLAUDE.md` (personal), the project `CLAUDE.md`, which imports tars `AGENTS.md` and then the project `AGENTS.md`, and the output of the tars `SessionStart` hook (`bd prime`, cut to fit the 10,000-character hook cap). Later text is more specific, so a project rule overrides a shared one.

## What tars does not do

- It does not replace superpowers or the built-in `/simplify`, `/code-review` and `/ship`. Skills that exist elsewhere are called, not copied.
- It does not hold project facts. A schema, a route or an env var belongs to its project.
- It does not merge PRs or deploy.
