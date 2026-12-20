#!/usr/bin/env node
// Cross-platform test runner for Node 18/20/22 on Linux, macOS, and Windows
// (avoids shell glob differences on Windows cmd/PowerShell vs POSIX shells).
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const files = readdirSync("test")
  .filter((f) => f.endsWith(".test.mjs"))
  .sort()
  .map((f) => join("test", f));

const res = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
process.exit(res.status ?? 1);
