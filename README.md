# tars

The shared, AI-native SDLC layer for my projects: one set of agent rules, a Claude Code plugin that enforces and runs the pipeline, and a CLI that wires a repo to both.

```
tars/
├── AGENTS.md                 shared rules every adopted project imports
├── .claude-plugin/           plugin + marketplace manifests (the repo root is the plugin)
├── hooks/                    SessionStart (bd prime, fitted), PreToolUse (no writes to main), Stop (comment ceiling)
├── skills/                   start-work, self-review, open-pr, sync-agents-md, adopt-project
├── agents/                   agents-md-auditor (read-only docs-drift review)
├── bin/tars.mjs, cli/        tars adopt | tars doctor
├── scripts/                  beads JSONL merge driver
├── templates/                project AGENTS.md / CLAUDE.md, PR template
├── docs/                     pipeline.md, adr/, beads-merge.md, developing.md
└── tests/                    node:test, no dependencies
```

## Install

tars lives beside the projects it serves:

```bash
cd ~/projects && git clone git@github.com:k-mada/tars.git
claude plugin marketplace add ~/projects/tars
claude plugin install tars@tars --scope user
```

## Adopt a project

```bash
node ~/projects/tars/bin/tars.mjs adopt ~/projects/<repo>
node ~/projects/tars/bin/tars.mjs doctor ~/projects/<repo>
```

Then move the rules that hold for every repo out of the project's `AGENTS.md` (the `tars:adopt-project` skill walks through it).

## Read next

- [`docs/pipeline.md`](docs/pipeline.md): the stages, and what owns each one.
- [`docs/adr/0001-distribution.md`](docs/adr/0001-distribution.md): why an import plus a plugin, and what was rejected.
