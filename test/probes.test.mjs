// S1 PROBES - numeric tests that expose v0.2.0 defects D1, D3, D4, D5, D7.
// Written red-first before S2 fixes.
import test from "node:test";
import assert from "node:assert/strict";
import { buildRig, SHEET } from "../dist/rig/stickman.js";
import { getPose } from "../dist/film/actions.js";
import { normalizeSpec } from "../dist/spec/schema.js";
import { charXAt } from "../dist/film/compose.js";
import { deslopSpec, checkGroundCoverage } from "../dist/qa/deslop.js";
import { loadStyleTokens } from "../dist/style/packs.js";
import { registerStockRigs } from "../dist/film/stickman.js";
registerStockRigs();

test("D5 sit contact: hips sit at seat height, thighs forward, feet grounded", () => {
  const pose = getPose("sit", 40, 1.0);
  const rig = buildRig({ view: "side", pose, heightPx: SHEET.totalHeight, facing: 1 });
  const J = rig.joints;

  // Seat height is near knee height (~46-54 sheet units), not a half-squat (>60)
  assert.ok(
    J.hipMid[1] >= 42 && J.hipMid[1] <= 54,
    `hips must sit on seat surface [42..54], got ${J.hipMid[1].toFixed(1)}`,
  );
  // Thighs must extend forward horizontally (seated L-shape), not vertical squat
  const thighForwardL = J.kneeL[0] - J.hipMid[0];
  const thighForwardR = J.kneeR[0] - J.hipMid[0];
  assert.ok(
    thighForwardL >= 28 && thighForwardR >= 28,
    `knees must sit forward of hips (>=28u), got L=${thighForwardL.toFixed(1)} R=${thighForwardR.toFixed(1)}`,
  );
  // Both ankles grounded on the baseline
  assert.ok(J.ankleL[1] <= 8, `left ankle must be grounded (<=8), got ${J.ankleL[1].toFixed(1)}`);
  assert.ok(J.ankleR[1] <= 8, `right ankle must be grounded (<=8), got ${J.ankleR[1].toFixed(1)}`);
});

test("D7 jump front-view arm tuck: bounded joint limits, not star-like T-pose", () => {
  const pose = getPose("jump", 24, 0.5);
  assert.ok(
    Math.abs(pose.armL.pitch) <= 0.9 && Math.abs(pose.armR.pitch) <= 0.9,
    `mid-jump arms must tuck (|pitch|<=0.9), got L=${pose.armL.pitch.toFixed(2)} R=${pose.armR.pitch.toFixed(2)}`,
  );
  assert.ok(
    pose.armL.bend >= 0.5 && pose.armR.bend >= 0.5,
    `mid-jump elbows must bend (>=0.5 rad), got L=${pose.armL.bend.toFixed(2)} R=${pose.armR.bend.toFixed(2)}`,
  );
});

test("D7 foot slide: planted stance foot slides <= 0.5 px/frame during walk with toX", () => {
  const spec = normalizeSpec({
    version: 2,
    film: { width: 1280, height: 720, fps: 24, step: 2, durationFrames: 120 },
    style: { pack: "stock-ink" },
    brand: { endCard: false },
    stage: {
      backdrop: { type: "flat", color: "#f4efe6" },
      layers: [],
      lanes: [{ id: "near", baselineY: 0.82, scale: 1.0 }],
    },
    characters: [{ id: "h", rig: "stickman", lane: "near", x: 0.15, facing: 1, heightFrac: 0.5 }],
    actions: [{ char: "h", action: "walk", from: 0, to: 96, toX: 0.65 }],
    camera: { shots: [{ from: 0, to: 120, move: "truck", focusChar: "h", motivation: "follow" }] },
  });

  const heightPx = 0.5 * 720;
  const scale = heightPx / SHEET.totalHeight;
  let maxSlidePx = 0;
  let prevWorldAnkleL = null;
  let prevPlantedL = false;

  for (let f = 0; f < 96; f += 2) {
    const cxPx = charXAt(spec, "h", f) * 1280;
    const distPx = (charXAt(spec, "h", f) - 0.15) * 1280;
    const u = f / 96;
    const pose = getPose("walk", f, u, distPx / scale);
    const rig = buildRig({ view: "side", pose, heightPx: SHEET.totalHeight, facing: 1 });
    const worldAnkleL = cxPx + rig.joints.ankleL[0] * scale;
    const plantedL = rig.joints.ankleL[1] <= 6.2;

    if (plantedL && prevPlantedL && prevWorldAnkleL !== null) {
      const slidePerFrame = Math.abs(worldAnkleL - prevWorldAnkleL) / 2;
      maxSlidePx = Math.max(maxSlidePx, slidePerFrame);
    }
    prevWorldAnkleL = worldAnkleL;
    prevPlantedL = plantedL;
  }

  assert.ok(
    maxSlidePx <= 0.5,
    `planted stance foot slid ${maxSlidePx.toFixed(2)} px/frame (max 0.5 px/frame)`,
  );
});

test("D4 ground-line coverage: runs edge-to-edge under camera truck", () => {
  const spec = normalizeSpec({
    version: 2,
    film: { width: 1280, height: 720, fps: 24, step: 2, durationFrames: 60 },
    style: { pack: "stock-ink" },
    brand: { endCard: false },
    stage: {
      backdrop: { type: "flat", color: "#f4efe6" },
      layers: [],
      lanes: [{ id: "near", baselineY: 0.82, scale: 1.0 }],
    },
    characters: [{ id: "h", rig: "stickman", lane: "near", x: 0.15, facing: 1 }],
    actions: [{ char: "h", action: "walk", from: 0, to: 60, toX: 0.85 }],
    camera: { shots: [{ from: 0, to: 60, move: "truck", focusChar: "h", motivation: "follow" }] },
  });
  const style = loadStyleTokens("stock-ink");
  const cov0 = checkGroundCoverage(spec, 0, style);
  assert.ok(
    cov0.ok,
    `ground line must span [0, ${cov0.width}] at f0, got [${cov0.minScreenX.toFixed(1)}, ${cov0.maxScreenX.toFixed(1)}]`,
  );
});

test("D1 + D3 deslop probes: dead hold fails AND text/ink overlap fails", async () => {
  const badSpec = normalizeSpec({
    version: 2,
    film: { width: 640, height: 360, fps: 24, step: 2, durationFrames: 60 },
    style: { pack: "stock-ink" },
    brand: { endCard: false },
    stage: {
      backdrop: { type: "flat", color: "#f4efe6" },
      layers: [
        {
          id: "dots",
          parallax: 0,
          elements: [{ type: "circle", x: 0.16, y: 0.16, w: 0.12, color: "#e05d38" }],
        },
      ],
      lanes: [{ id: "near", baselineY: 0.82, scale: 1.0 }],
    },
    characters: [{ id: "h", rig: "stickman", lane: "near", x: 0.5, facing: 1 }],
    actions: [{ char: "h", action: "idle", from: 0, to: 60 }],
    camera: { shots: [{ from: 0, to: 60, move: "static", motivation: "hold" }] },
    titles: [{ text: "Overlaps dot", from: 0, to: 40, pos: "upper-third", size: "h2" }],
  });
  const findings = await deslopSpec(badSpec);
  assert.ok(
    findings.some((x) => x.level === "FAIL" && x.msg.includes("S15 dead hold")),
    "expected S15 dead hold FAIL",
  );
  assert.ok(
    findings.some((x) => x.level === "FAIL" && x.msg.includes("D3 text/ink overlap")),
    "expected D3 text/ink overlap FAIL",
  );
});
