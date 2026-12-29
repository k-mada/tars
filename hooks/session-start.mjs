#!/usr/bin/env node
import { join } from "node:path";
import { fitPrime, PRIME_BUDGET } from "./lib/prime.mjs";
import { failOpen, readHookInput } from "./lib/io.mjs";
import { importTarget, run, TARS_ROOT } from "./lib/exec.mjs";

failOpen();

const input = readHookInput();
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const tarsRoot = process.env.CLAUDE_PLUGIN_ROOT ?? TARS_ROOT;

const found = importTarget(projectDir);
const pointer =
  found && !found.present
    ? `tars: this project imports shared rules from ${found.target}, which is not checked out here. ` +
      `Read ${join(tarsRoot, "AGENTS.md")} before you change anything.\n\n`
    : "";

const prime = run("bd", ["prime"], projectDir);
const fitted = prime ? fitPrime(prime, PRIME_BUDGET - pointer.length, () => run("bd", ["prime", "--mcp"], projectDir)) : "";
process.stdout.write(pointer + fitted);
