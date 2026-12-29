# 0001: How projects get tars

Status: accepted, 2026-12-29.

## Context

Shared rules, hooks and skills must reach every project without copies that drift. The projects are sibling checkouts under `~/projects`, and some sessions run in sibling worktrees (`bpdiscord-<id>`) or in the cloud.

## Decision

1. **Rules** reach Claude Code by a `CLAUDE.md` import, `@../tars/AGENTS.md`, first line. Imports load the whole file, with no size cap, and resolve relative to the importing file, so sibling worktrees work too.
2. **Hooks, skills and agents** ship as one Claude Code plugin. The repo root is both the plugin and its marketplace (`.claude-plugin/`), installed at user scope, so it is on in every repo.
3. **Fallback**: when a project imports tars but the sibling checkout is missing (a cloud session), the plugin's `SessionStart` hook tells the agent to read the `AGENTS.md` bundled in the installed plugin.

## Rejected

- **Hook injection of `AGENTS.md`.** Hook output above 10,000 characters is replaced by a file path and a 2,000-character preview. Rules that big would arrive cut.
- **Vendoring a copy into each project** (a marked block, like `bd setup`). It works for every tool and in CI, but every tars change becomes N project PRs, and copies drift. Revisit if a non-Claude agent becomes a main tool: a `tars sync` that writes the block, with a CI check, is the path.
- **A parent `~/projects/CLAUDE.md`.** Claude Code reads it, but only for checkouts under `~/projects`; other agents read `AGENTS.md` only up to the git root.

## Consequences

- Codex and other agents that do not follow `@` imports see the import line and must open the file themselves. The project `AGENTS.md` says where it is.
- A tars change takes effect at the next session for local-directory installs, and after a version bump and `claude plugin update` for GitHub installs.
- The first session in a project shows a one-time approval for the external import.
