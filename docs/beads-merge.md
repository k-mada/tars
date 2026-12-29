# The beads JSONL merge driver

`.beads/issues.jsonl` is a generated export. Its line order is unstable: `bd` writes memory records from a Go map, so every command reshuffles them. Two branches that touch unrelated issues therefore produce overlapping line edits, and git reports a conflict where the data does not disagree. The usual manual fix, keeping both sides, duplicates records.

Two pieces fix it, both wired per clone by `tars adopt`:

- **Clean filter** `LC_ALL=C sort`: git stores the file sorted, so the reshuffle never shows as a change. `LC_ALL=C` gives one byte order on every machine.
- **Merge driver** `scripts/merge-beads-jsonl.mjs`: each line is one record keyed by `_type` and `id` (or `key` for memories), so a correct merge is a union by key. A record on both sides takes the newer `updated_at`. A record on one side only is kept when it is new or edited, and dropped when the other side deleted it and this side left it untouched. A line that is not JSON (a conflict marker, a truncated write) makes the driver exit 1, so git shows the conflict instead of losing data.

Git skips an unconfigured driver or filter **silently**. `tars doctor` checks both. If `git diff` on a freshly written export is not empty, check `git check-attr filter -- .beads/issues.jsonl`. The driver runs only on local merges; GitHub's merge button may still report a conflict, so merge locally.

The `.gitattributes` line is `.beads/issues.jsonl merge=beads-jsonl filter=beads-jsonl`. After adding it to a repo that already tracks the file, run `git add --renormalize .beads/issues.jsonl` once.
