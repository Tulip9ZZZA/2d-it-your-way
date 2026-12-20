// SKILLS LINT — every SKILL.md must have frontmatter (name, description),
// Triggers / Procedure / Verification sections, and stay under the size limit.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const LIMIT = 160; // lines per SKILL.md (keeps skills loadable, not essays)
const dir = "skills";
const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory());
let fail = 0;
const ok = (name, msg) => console.log(`ok  ${name}${msg ? " — " + msg : ""}`);
const bad = (name, msg) => { console.error(`FAIL ${name} — ${msg}`); fail++; };

for (const e of entries) {
  const p = join(dir, e.name, "SKILL.md");
  let text;
  try { text = readFileSync(p, "utf8"); } catch { bad(e.name, "missing SKILL.md"); continue; }
  const lines = text.split("\n");
  if (!lines[0]?.startsWith("---")) bad(e.name, "no frontmatter");
  else if (!/^name:/.test(lines[1] ?? "")) bad(e.name, "frontmatter missing name");
  else if (!/^description:/.test(lines[2] ?? "")) bad(e.name, "frontmatter missing description");
  else if (lines.length > LIMIT) bad(e.name, `${lines.length} lines > ${LIMIT}`);
  else {
    const lower = text.toLowerCase();
    for (const section of ["trigger", "procedure", "verification"]) {
      if (!lower.includes(section)) { bad(e.name, `missing ${section} section`); }
    }
    if (/(webgl|three\.js|orbit camera|perspective camera|fov)/i.test(text)) {
      bad(e.name, "contains 3D vocabulary — pure-2D rewrite required");
    }
    if (fail === 0 || true) ok(e.name, `${lines.length} lines`);
  }
}
console.log(fail ? `skills-lint: FAIL (${fail})` : `skills-lint: PASS (${entries.length} skills)`);
process.exit(fail ? 1 : 0);
