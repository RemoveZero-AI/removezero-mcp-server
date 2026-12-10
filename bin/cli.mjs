#!/usr/bin/env node
import { runCli } from "../src/index.mjs";

runCli(process.argv.slice(2)).catch((err) => {
  process.stderr.write(`${err?.message || String(err)}\n`);
  process.exit(1);
});
