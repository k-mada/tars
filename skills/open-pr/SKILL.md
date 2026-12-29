---
name: open-pr
description: Use when a branch has passed self-review and is ready to become a pull request, in a repo that follows the tars rules. Checks docs drift and PR size, commits, pushes, opens the PR from the template in about 200 words, and verifies the PR diff holds only this branch's files.
---

# Open a PR

1. **Preconditions.** `git branch --show-current` is not `main`/`master`. `tars:self-review` ran on this diff and its notes are on the issue (`bd show <id>`). If not, run it first.
2. **Docs drift.** Invoke `tars:sync-agents-md`. Its edits go in this PR.
3. **Size.** `git diff --stat origin/main...HEAD` plus uncommitted work. Over about 10 files or 400 added lines: say so and propose a split before going on.
4. **Commit.** Stage named paths, not `-A`. Message: `<type>(<scope>): <summary> (<issue-id>)`, then a body with the reasoning the diff cannot show, then the attribution lines the session asks for.
5. **Beads trap.** `git diff --name-only origin/main...HEAD`. If `.beads/issues.jsonl` is there and this PR is not about issues: `git checkout origin/main -- .beads/issues.jsonl && git commit --no-verify -m "chore: drop beads export"`.
6. **Push.** `git push -u origin <branch>`.
7. **PR.** `gh pr create --title "<commit summary>" --body-file <file>`. Fill the repo's `.github/pull_request_template.md`, or tars `templates/pull_request_template.md` if it has none. About 200 words. Include the self-review fixed/skipped line. Lead with what and why; tables for anything enumerable; no process narration.
8. **Verify.** Compare `gh pr diff <n> --name-only` with the files you changed. Any file you did not touch means a wrong base: `git rebase origin/main`, `git push --force-with-lease`, check again.
9. **Close the loop.** `bd update <id> --notes "PR <url>"`. Print the PR URL. Never report done without it.

Do not merge the PR.
