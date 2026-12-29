---
name: start-work
description: Use when starting work on a beads issue or a new task in a repo that follows the tars rules, before writing any code. Claims or creates the issue, branches from a fresh origin/main (or a sibling worktree when the tree is dirty), checks the PR size budget, and picks the process skill for the work.
---

# Start work

The goal: one issue, one branch, one reviewable PR, decided before the first edit.

1. **Issue.** `bd show <id>` and `bd update <id> --claim`. No issue yet: `bd create --title=... --description="why it exists and what done means" --type=task|bug|feature --priority=2`, then claim it. Never start untracked work.
2. **Base.** `git fetch origin`, then look at `git status --short` and `git branch --show-current`.
   - Clean tree: `git checkout -b <type>/<topic>-<id> origin/main`.
   - Dirty tree or another branch in progress: do not stash someone's work. Make a sibling worktree, `git worktree add ../<repo>-<id-suffix> -b <type>/<topic>-<id> origin/main`, and work there.
3. **Size.** Estimate files touched and lines added. Over about 10 files or 400 lines: propose a split along seams that stand alone (endpoint and tests, then the UI), make one child issue per part (`bd create ... --parent <id>`), and start with the first. Say the estimate in one line either way.
4. **Process.** Pick one, and invoke it if it is installed:

   | Work | Skill |
   |---|---|
   | New behaviour, unclear shape | `superpowers:brainstorming` |
   | Multi-step change with a known shape | `superpowers:writing-plans` |
   | A bug or failing test | `superpowers:systematic-debugging` |
   | Any implementation | `superpowers:test-driven-development` |

5. **Context.** Read the project `AGENTS.md` sections that cover the files you will touch. Name the traps that apply in one line each before editing.

Report: issue id, branch (and worktree path if one), size estimate, chosen process.
