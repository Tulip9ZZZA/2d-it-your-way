#!/usr/bin/env node
// On-screen text lint (F3): fails if any example scene.json uses documentation/tech
// jargon on screen instead of real film copy.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const BANNED = /\b(pure\s*2d|3d|9:16|json|style\s*pack|preset|rig)\b/i;

const targets = process.argv.slice(2);
const files = targets.length
  ? targets.map((p) => resolve(p))
  : readdirSync(resolve("examples"))
      .sort()
      .map((d) => resolve("examples", d, "scene.json"));

const hits = [];
for (const file of files) {
  const spec = JSON.parse(readFileSync(file, "utf8"));
  const checks = [];
  for (const [i, t] of (spec.titles ?? []).entries()) {
    checks.push([`titles[${i}].text`, t.text]);
  }
  if (spec.brand?.logoText) checks.push(["brand.logoText", spec.brand.logoText]);
  if (spec.brand?.endCardText) checks.push(["brand.endCardText", spec.brand.endCardText]);
  if (spec.brand?.endCard !== false && spec.brand?.name) {
    checks.push(["brand.name", spec.brand.name]);
  }
  for (const [field, val] of checks) {
    if (typeof val === "string") {
      const m = val.match(BANNED);
      if (m) hits.push(`${file} -> ${field}: "${val}" (matched "${m[0]}")`);
    }
  }
}

if (hits.length > 0) {
  console.error(`TEXT-LINT FAIL (${hits.length} banned on-screen string(s)):`);
  for (const h of hits) console.error(`  - ${h}`);
  process.exit(1);
}
console.log(`TEXT-LINT PASS (${files.length} scene files checked, 0 banned terms)`);
