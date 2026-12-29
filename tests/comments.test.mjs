import { test } from "node:test";
import assert from "node:assert/strict";
import { commentViolations, languageOf } from "../hooks/lib/comments.mjs";

const scan = (src, file = "a.ts", added = "ALL") =>
  commentViolations(file, src.split("\n"), added);

test("language detection", () => {
  assert.equal(languageOf("x.tsx"), "c");
  assert.equal(languageOf("x.mjs"), "c");
  assert.equal(languageOf("x.py"), "hash");
  assert.equal(languageOf("x.sh"), "hash");
  assert.equal(languageOf("x.md"), null);
});

test("two comment lines pass, three fail", () => {
  assert.deepEqual(scan("// a\n// b\nx()"), []);
  assert.deepEqual(scan("// a\n// b\n// c\nx()"), ["a.ts:1-3"]);
});

test("JSDoc of any length passes", () => {
  assert.deepEqual(scan("/**\n * a\n * b\n * c\n */\nexport const x = 1"), []);
});

test("a long plain block comment fails", () => {
  assert.deepEqual(scan("/*\n a\n b\n*/\nx()"), ["a.ts:1-4"]);
});

test("only added lines count", () => {
  const added = new Set([3]);
  assert.deepEqual(scan("// old\n// old\n// new\nx()", "a.ts", added), []);
  const three = new Set([1, 2, 3]);
  assert.deepEqual(scan("// a\n// b\n// c\nx()", "a.ts", three), ["a.ts:1-3"]);
});

test("python hash comments are checked; docstrings are not comments", () => {
  assert.deepEqual(scan("# a\n# b\n# c\nx = 1", "m.py"), ["m.py:1-3"]);
  assert.deepEqual(scan('def f():\n    """a\n    b\n    c\n    """\n', "m.py"), []);
});

test("a python shebang is not part of a comment run", () => {
  assert.deepEqual(scan("#!/usr/bin/env python\n# a\n# b\nx = 1", "m.py"), []);
});

test("unknown file types are skipped", () => {
  assert.deepEqual(scan("// a\n// b\n// c", "notes.md"), []);
});
