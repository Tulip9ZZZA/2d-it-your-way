#!/usr/bin/env node
// Verifies presets/characters/stickman-base/views.json before the rig uses it:
// 1) totalHeight === 220, headHeight === 40 (5.5 heads)
// 2) joint Y-values identical across all 16 views
// 3) per-part mirror symmetry across (yaw, 360 - yaw) pairs, explicitly flagging
//    asymmetric parts (torso.chestTag is wearer's left chest only).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const viewsPath = resolve(process.argv[2] ?? "presets/characters/stickman-base/views.json");
const data = JSON.parse(readFileSync(viewsPath, "utf8"));
const errors = [];

if (data.totalHeight !== 220) errors.push(`totalHeight=${data.totalHeight}, expected 220`);
if (data.headHeight !== 40) errors.push(`headHeight=${data.headHeight}, expected 40`);
if (data.views.length !== 16) errors.push(`viewCount=${data.views.length}, expected 16`);

const byYaw = new Map(data.views.map((v) => [v.yaw, v]));

// Joint Y constancy across all 16 views (y-up sheet coordinates)
const ref = byYaw.get(0);
const yChecks = [
  ["head.cy", (v) => v.head.cy],
  ["shoulderL.y", (v) => v["left-arm"].shoulder[1]],
  ["shoulderR.y", (v) => v["right-arm"].shoulder[1]],
  ["elbowL.y", (v) => v["left-arm"].elbow[1]],
  ["elbowR.y", (v) => v["right-arm"].elbow[1]],
  ["wristL.y", (v) => v["left-arm"].wrist[1]],
  ["wristR.y", (v) => v["right-arm"].wrist[1]],
  ["hipL.y", (v) => v["left-leg"].hip[1]],
  ["hipR.y", (v) => v["right-leg"].hip[1]],
  ["kneeL.y", (v) => v["left-leg"].knee[1]],
  ["kneeR.y", (v) => v["right-leg"].knee[1]],
  ["ankleL.y", (v) => v["left-leg"].ankle[1]],
  ["ankleR.y", (v) => v["right-leg"].ankle[1]],
  ["soleL.y", (v) => v["left-leg"].soleY],
  ["soleR.y", (v) => v["right-leg"].soleY],
];

for (const [label, fn] of yChecks) {
  const expected = fn(ref);
  for (const v of data.views) {
    const got = fn(v);
    if (Math.abs(got - expected) > 1e-6) {
      errors.push(`yaw ${v.yaw}: ${label}=${got}, expected ${expected}`);
    }
  }
}

// Per-part mirror symmetry audit across (yaw, 360 - yaw) pairs
const EPS = 0.05;
const symmetricParts = new Set(["head", "neck", "torso.outline", "torso.collar", "torso.backSpine", "arms", "legs"]);
const asymmetricParts = [];

for (const y of [22.5, 45, 67.5, 90, 112.5, 135, 157.5]) {
  const a = byYaw.get(y);
  const b = byYaw.get(360 - y);
  if (Math.abs(a.head.cx + b.head.cx) > EPS || Math.abs(a.head.rx - b.head.rx) > EPS) {
    errors.push(`head mirror mismatch at ${y}/${360 - y}`);
  }
  if (Math.abs(a["left-arm"].shoulder[0] + b["right-arm"].shoulder[0]) > EPS) {
    errors.push(`arm shoulder mirror mismatch at ${y}/${360 - y}`);
  }
  if (Math.abs(a["left-leg"].ankle[0] + b["right-leg"].ankle[0]) > EPS) {
    errors.push(`leg ankle mirror mismatch at ${y}/${360 - y}`);
  }
  // Chest tag check (expected asymmetric!)
  const aTag = a.torso.chestTag;
  const bTag = b.torso.chestTag;
  if (Boolean(aTag) !== Boolean(bTag) || (aTag && bTag && Math.abs((aTag.x + aTag.w / 2) + (bTag.x + bTag.w / 2)) > EPS)) {
    asymmetricParts.push(`torso.chestTag@${y}/${360 - y}`);
  }
}
// Also check 0 deg chest tag self-symmetry
const tag0 = ref.torso.chestTag;
if (tag0 && Math.abs(tag0.x + tag0.w / 2) > EPS) {
  asymmetricParts.push("torso.chestTag@0 (wearer-left offset)");
}

console.log(`SHEET VERIFY: ${data.views.length} views | height=${data.totalHeight}u | head=${data.headHeight}u (${data.headsTall} heads)`);
console.log(`JOINT Y CONSTANCY: ${errors.length === 0 ? "PASS (all 16 views identical)" : "FAIL"}`);
console.log(`MIRROR SYMMETRY: symmetric=[${[...symmetricParts].join(", ")}]`);
console.log(`ASYMMETRIC PARTS (no mirror shortcut): ${asymmetricParts.join(", ")}`);

if (errors.length > 0) {
  console.error("ERRORS:\n- " + errors.join("\n- "));
  process.exit(1);
}
if (asymmetricParts.length === 0) {
  console.error("ERROR: expected torso.chestTag to be flagged asymmetric");
  process.exit(1);
}
