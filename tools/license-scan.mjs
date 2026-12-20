// LICENSE SCAN — verifies every production dependency's declared license
// against the allowlist, and greps the tree for forbidden 3D/bundled-adapter
// markers. Exit 1 on any violation.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const ALLOW = new Set(["MIT", "Apache-2.0", "BSD-3-Clause", "BSD-2-Clause", "ISC", "CC0-1.0", "CC-BY-4.0", "OFL-1.1", "Unlicense", "0BSD"]);
const FORBIDDEN = new Set(["GPL", "AGPL", "LGPL", "SSPL", "EUPL", "CC-BY-NC", "CC-BY-SA", "UNLICENSED", "SEE LICENSE IN"]);
const BANNED_3D_PACKAGES = new Set(["three", "@types/three", "puppeteer", "playwright", "remotion", "@remotion/renderer"]);

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const deps = Object.keys(pkg.dependencies ?? {});
const offenders = [];

// resolve each production dep's license from its package.json
for (const d of deps) {
  if (BANNED_3D_PACKAGES.has(d)) {
    offenders.push(`${d}: banned dependency (Hard Rule 2 / adapter policy)`);
    continue;
  }
  const pj = join("node_modules", d, "package.json");
  if (!existsSync(pj)) {
    offenders.push(`${d}: package.json not found (run npm install)`);
    continue;
  }
  const meta = JSON.parse(readFileSync(pj, "utf8"));
  const lic = typeof meta.license === "string" ? meta.license : meta.license?.type ?? "UNKNOWN";
  if (ALLOW.has(lic)) continue;
  if ([...FORBIDDEN].some((f) => lic.toUpperCase().includes(f))) offenders.push(`${d}: ${lic} is forbidden`);
  else offenders.push(`${d}: license "${lic}" not on the allowlist — review and extend the allowlist ONLY if verified compatible`);
}

// forbidden markers in first-party source
const walk = (dir, out) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "dist" || e.name === "tools" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|mjs|json)$/.test(e.name)) out.push(p);
  }
  return out;
};
const markerRe = /from\s+["']three["']|require\(["']three["']\]|from\s+["']remotion|WebGLRenderer|perspective\s*camera/i;
for (const f of walk(".", [])) {
  const text = readFileSync(f, "utf8");
  if (markerRe.test(text)) offenders.push(`${f}: forbidden 3D/adapter marker in source`);
}

if (offenders.length) {
  console.error("license-scan: FAIL");
  for (const o of offenders) console.error("  - " + o);
  process.exit(1);
}
console.log(`license-scan: PASS — ${deps.length} production deps on the allowlist, no forbidden markers.`);
