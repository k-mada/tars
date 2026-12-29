#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";

const [, , basePath, oursPath, theirsPath] = process.argv;

const parse = (path) => {
  const records = new Map();
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return records;
  }
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let record;
    try {
      record = JSON.parse(trimmed);
    } catch {
      // A conflicted or truncated line cannot be unioned safely: let git show the conflict.
      process.exit(1);
    }
    const key = `${record._type}\u0000${record.id ?? record.key}`;
    records.set(key, { record, line: trimmed });
  }
  return records;
};

const stamp = (record) =>
  record.updated_at ?? record.updatedAt ?? record.created_at ?? "";

const base = parse(basePath);
const ours = parse(oursPath);
const theirs = parse(theirsPath);

const merged = new Map();
for (const key of new Set([...ours.keys(), ...theirs.keys()])) {
  const a = ours.get(key);
  const b = theirs.get(key);
  if (!a || !b) {
    // One side only: keep an addition, or an edit the other side deleted; drop an untouched deletion.
    const only = a ?? b;
    if (base.get(key)?.line !== only.line) merged.set(key, only);
    continue;
  }
  merged.set(key, stamp(b.record) > stamp(a.record) ? b : a);
}

const lines = [...merged.keys()].sort().map((key) => merged.get(key).line);

writeFileSync(oursPath, lines.join("\n") + "\n");
