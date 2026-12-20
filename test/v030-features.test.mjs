// v0.3.0 FEATURE TESTS: N1 (turnaround), N2 (JSON-only custom rig), N3 (9:16 vertical safe zones)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeSpec } from "../dist/spec/schema.js";
import { buildRig, snapView } from "../dist/rig/stickman.js";
import { getPose } from "../dist/film/actions.js";
import { composeFrame } from "../dist/film/compose.js";
import { registerStockRigs } from "../dist/film/stickman.js";
import { knownRigs } from "../dist/film/characters.js";
import { loadStyleTokens } from "../dist/style/packs.js";
import { napiAdapter } from "../dist/render/napi.js";
import { deslopSpec } from "../dist/qa/deslop.js";

registerStockRigs();

test("N1 turnaround: all 8 yaw points snap cleanly and facing=-1 mirrors horizontally", async () => {
  const expected = {
    0: "front",
    45: "threeQuarter",
    90: "side",
    135: "backThreeQuarter",
    180: "back",
    225: "backThreeQuarter",
    270: "side",
    315: "threeQuarter",
  };
  for (const [deg, view] of Object.entries(expected)) {
    assert.equal(snapView(Number(deg)), view, `snapView(${deg})`);
  }
  const pose = getPose("look", 8, 0.5);
  const rPos = buildRig({ view: "threeQuarter", pose, heightPx: 220, facing: 1 });
  const rNeg = buildRig({ view: "threeQuarter", pose, heightPx: 220, facing: -1 });
  assert.ok(Math.abs(rPos.joints.footR[0] + rNeg.joints.footL[0]) < 1e-6, "facing=-1 mirrors foot x");
  assert.ok(Math.abs(rPos.joints.headC[0] + rNeg.joints.headC[0]) < 1e-6, "facing=-1 mirrors head x");

  const spec = normalizeSpec(JSON.parse(readFileSync("examples/04-turnaround/scene.json", "utf8")));
  const findings = await deslopSpec(spec);
  assert.equal(findings.length, 0, `turnaround deslop findings: ${findings.map((f) => f.msg).join("; ")}`);
});

test("N2 custom JSON rig: renders non-stickman character deterministically with 0 deslop findings", async () => {
  assert.ok(knownRigs().includes("custom"), "custom rig must be registered");
  const spec = normalizeSpec(JSON.parse(readFileSync("examples/05-custom-character/scene.json", "utf8")));
  const style = loadStyleTokens(spec.style.pack);
  const r = napiAdapter.init(spec.film.width, spec.film.height);
  const a = r.renderFrame(composeFrame(spec, 60, style));
  const b = r.renderFrame(composeFrame(spec, 60, style));
  r.dispose();
  assert.equal(Buffer.compare(a, b), 0, "custom rig render must be byte-deterministic");
  assert.ok(a.length > 5000, "custom rig PNG should have non-trivial rendered content");

  const findings = await deslopSpec(spec);
  assert.equal(findings.length, 0, `custom rig deslop findings: ${findings.map((f) => f.msg).join("; ")}`);
});

test("N3 vertical 9:16 preset: 1080x1920 renders inside short-form safe zones with 0 deslop findings", async () => {
  const preset = JSON.parse(readFileSync("presets/vertical-9x16/preset.json", "utf8"));
  assert.equal(preset.film.width, 1080);
  assert.equal(preset.film.height, 1920);
  const spec = normalizeSpec(JSON.parse(readFileSync("examples/06-vertical-short/scene.json", "utf8")));
  const style = loadStyleTokens(spec.style.pack);
  const frame = composeFrame(spec, 30, style);
  assert.equal(frame.w, 1080);
  assert.equal(frame.h, 1920);
  const texts = frame.cmds.filter((c) => c.op === "text");
  assert.ok(texts.length > 0, "vertical short should emit a title command at f30");
  for (const t of texts) {
    assert.ok(t.x >= 1080 * preset.safeZones.left, `title x=${t.x} inside left safe margin`);
    assert.ok(t.y >= 1920 * preset.safeZones.top, `title y=${t.y} inside top safe margin`);
    assert.ok(t.y <= 1920 * (1 - preset.safeZones.bottom), `title y=${t.y} inside bottom safe margin`);
  }
  const findings = await deslopSpec(spec);
  assert.equal(findings.length, 0, `vertical short deslop findings: ${findings.map((f) => f.msg).join("; ")}`);
});
