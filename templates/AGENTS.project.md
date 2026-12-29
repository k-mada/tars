# Agent Instructions

Shared rules (git workflow, PRs, beads, comments, shell, session completion) come from tars `AGENTS.md`, which `CLAUDE.md` imports. This file holds only what is true of this project. It records what the code does not say: the reasons, the traps, the workflow.

# <Project>

One paragraph: what it is, the stack, where it runs.

## Architecture

The read and write paths, the services it talks to, and why they are split the way they are.

## The traps

Schema constraints, invariants, deliberate divergences: anything a competent newcomer would get wrong.

## Development

```bash
# install, run, test, lint, build
```

## Quality gates

The exact commands that must pass before a PR (tars `AGENTS.md`, Git workflow step 2).
