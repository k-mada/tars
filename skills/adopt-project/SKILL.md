---
name: adopt-project
description: Use when bringing a repo under tars, or when the user asks to share rules, hooks or skills across projects. Wires the repo to the shared tars AGENTS.md, moves rules that hold for every repo out of the project file into tars, removes hooks the tars plugin now owns, and verifies with tars doctor.
---

# Adopt a project

Run from the tars checkout (a sibling of the project, e.g. `~/projects/tars`).

1. **Issue and branch in the project.** Per `tars:start-work`. All project edits go through a PR.
2. **Wire it.** `node bin/tars.mjs adopt <project-dir>`. It adds the `@<rel>/tars/AGENTS.md` import to `CLAUDE.md`, creates `AGENTS.md`/`CLAUDE.md` from `templates/` when missing, and, when the repo tracks `.beads/issues.jsonl`, writes the `.gitattributes` line and the per-clone merge driver and filter. It is idempotent; `--dry-run` shows the plan.
3. **Split the rules.** Read the project `AGENTS.md` and `CLAUDE.md` section by section against tars `AGENTS.md`.
   - Same rule as tars: delete it from the project.
   - True of every repo but missing from tars: move it to tars (a tars PR), then delete it from the project.
   - Project-specific: keep it.
   - A project rule that deliberately overrides tars: keep it, and say "overrides tars" in it.
   - Text managed by a tool (for example a `BEGIN BEADS INTEGRATION` block): delete it only if tars covers it; `bd prime` still prints the full reference.
4. **Hooks.** In the project's `.claude/settings.json` and `.claude/settings.local.json`, remove hooks the plugin runs: `bd prime` on `SessionStart`/`PreCompact`, and any comment-ceiling `Stop` hook. Keep project-specific ones (type checks, formatters).
5. **Verify.** `node bin/tars.mjs doctor <project-dir>` exits 0. Start a session in the project and confirm the shared rules load (`/memory` lists the imported file).
6. Open the project PR with `tars:open-pr`, and any tars PR the same way.
