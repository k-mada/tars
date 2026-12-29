# Shared Agent Rules (tars)

These rules apply to every repo that adopts tars. A project's `CLAUDE.md` imports this file; its own `AGENTS.md` holds only what is true of that project. When a project rule and a rule here disagree, the project rule wins inside that project, and the project file says so.

Where a rule belongs:

- True of every repo you work in: here, by a PR to `k-mada/tars`.
- True of one repo: that repo's `AGENTS.md`.
- True of one tool (Claude Code, Codex): that tool's file (`CLAUDE.md`), never `AGENTS.md`.

# What an AGENTS.md is for

It records what the code does not say: the reasons, the traps, the workflow. Parameters, response shapes, limits and column lists live in the code; point to the file instead of copying them.

**Keep it in sync.** Before opening a PR, check whether it changes anything an `AGENTS.md` states (stack versions, schema, constraints, route topology, required env vars, conventions). If so, update that file in the **same PR**. A rule that would serve every repo goes to tars instead. The `tars:sync-agents-md` skill runs this check.

# Code style

- **Comments**: default to none. Well-named code explains itself. Write one only for a non-obvious WHY (a workaround, a subtle invariant, a hidden constraint). Never restate the code; never name the current task, issue or PR (those rot in source). **Hard ceiling: 2 consecutive comment lines** outside doc comments (JSDoc, docstrings). Narrative goes in the PR or commit body. The tars `Stop` hook flags added runs of 3+ lines in JS/TS, Go, Rust, Java, C-family, Python, shell and Ruby.
- **A bug fix starts with a test that fails** for the reason of the bug. Then fix it, and watch the test pass.
- **Edit files with the agent's edit tool**, not ad-hoc `sed` or replace scripts. If a script is unavoidable, anchor each match on unique context (a test name plus the lines around it), never on the first occurrence.

# Production data

- **Count with `COUNT(*)`** or an unbounded filter, never from a `LIMIT`ed "recent" query.
- **Before a delete or bulk update**, save the affected rows to a CSV outside the repo, and report the counts before and after.

# Git workflow: never commit to main

**Every change reaches `main` through a PR from a feature branch. No exceptions**, not for tiny or docs-only changes. The tars `PreToolUse` hook refuses `git commit` on `main`/`master` and any `git push` that lands on them. The one exception is the first commit of an empty repo.

1. **Branch first**: `git checkout -b <type>/<topic>-<issue-id>`, kebab-case, with the beads id (e.g. `feat/scrape-removal-bpdiscord-5rn`). `<type>` is a Conventional Commits type: `feat`, `fix`, `refactor`, `docs`, `chore`, `test`, `perf`.
2. **Implement** the issue, with tests, until the project's quality gates pass.
3. **Self-review, every issue, no exceptions**: first a simplification pass (reuse, simplification, efficiency, altitude), then a correctness review of the whole diff. Fix what they find (a bug fix gets a test that fails first), skip false positives, and re-run the gates. In Claude Code: the `tars:self-review` skill, which runs `/simplify`, then `/code-review`.
4. **Commit, push, open the PR**: `git push -u origin <branch>`, `gh pr create`, reference the beads issue. Say in the PR body what the self-review fixed and what it skipped. In Claude Code: `tars:open-pr`.
5. **Committed on `main` by mistake?** Before pushing: `git branch <topic>`, `git reset --hard origin/main`, push the branch.

**A change that spans repos** (for example a worker and the app that calls it) gets one branch and PR per repo, and a separate self-review of each diff. Say in each PR which other PR must merge first.

### Verify a push before reporting it

A failed `git checkout main` can leave you branching from the wrong base.

```bash
git branch --show-current
gh pr diff <n> --name-only
```

Files you did not touch mean a wrong base: rebase onto `main` and `git push --force-with-lease`.

### Resolving PR conflicts

**Never use GitHub's web editor.** Merge locally:

```bash
git checkout <branch>
git merge origin/main   # resolve, commit
git push
```

### PR descriptions

**About 200 words maximum.** Follow the repo's `.github/pull_request_template.md` (tars ships one in `templates/`).

- Lead with what changed and why. Tables for anything enumerable.
- Include only what the diff cannot say: deviations, questionable decisions, findings.
- No process narration, no restating the diff. Long reasoning goes in the commit body.
- Self-contained: do not lean on other issues or PRs to explain. Cite one only for a real dependency (e.g. a PR that must merge first).

### PR size

**About 10 files or 400 added lines: stop and reconsider.** It is a prompt to think, not a hard rule. Check when planning (propose a split up front) and again when scope grows mid-branch. Split along seams that stand alone, e.g. an endpoint with tests first, the UI that calls it next.

# Beads issue tracker

Use **bd (beads)** for ALL task tracking, not TodoWrite, TaskCreate or markdown TODOs. Use `bd remember` for knowledge that must outlive a session, not `MEMORY.md` files. `bd prime` prints the full command reference; the tars `SessionStart` hook runs it for you and keeps it under the 10,000-character hook output cap (above the cap the agent sees only a 2,000-character preview).

```bash
bd ready                # available work
bd show <id>
bd update <id> --claim
bd close <id>
bd memories <keyword>   # read a stored memory
```

**`.beads/issues.jsonl`** is a `bd` export with unstable line order. A clean filter sorts it and a merge driver unions it by record id. Git **silently skips** both when they are not configured, and the driver runs only locally, so GitHub may still show a conflict: merge locally. Never hand-resolve the file (that duplicates records); if forced, take either side and run `bd export --all -o .beads/issues.jsonl`. `tars adopt <repo>` writes the `.gitattributes` line and the per-clone `git config`; `tars doctor` checks them. `LC_ALL=C` in the filter gives one canonical order on every machine.

**Trap**: `bd`'s pre-commit export stages `.beads/issues.jsonl` into feature-branch commits, even after an explicit-path `git add`. After committing, check `git diff --name-only origin/main...HEAD`; if `.beads/` is there and the PR is not about issues, drop it (`git checkout origin/main -- .beads/issues.jsonl`, then `git commit --no-verify`).

# Shell

`cp`, `mv` and `rm` may be aliased to `-i` and hang waiting for input. Use `-f` (`cp -f`, `mv -f`, `rm -rf`). `ssh`/`scp` need `-o BatchMode=yes`, `apt-get` needs `-y`, `brew` needs `HOMEBREW_NO_AUTO_UPDATE=1`.

# Session completion

Work is NOT complete until `git push` succeeds.

1. File issues for remaining work.
2. If code changed: run the quality gates (tests, lint, build) and the self-review (Git workflow step 3).
3. Update issue status.
4. Push, which is mandatory:
   ```bash
   git pull --rebase
   bd dolt push
   git push
   git status  # MUST show "up to date with origin"
   ```
5. Clear stashes, prune remote branches.
6. Hand off context for the next session.

Never stop before pushing, never say "ready to push when you are". If the push fails, resolve it and retry.
