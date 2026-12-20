// 2D SHADOW CONTRACT — contact shadow + light-direction ground shadow.
// A shadow is an ellipse/polygon ON the lane baseline. Floating feet are
// the #1 AI-video tell; these tests are the anti-tell.
import { test } from "node:test";
import assert from "node:assert/strict";
import { contactShadow, groundShadowSkew } from "../dist/shadow/shadow2d.js";
import { laneAt, lanePlacement } from "../dist/stage/lanes.js";
import { layerOffset, applyCamera, stageToScreen } from "../dist/stage/parallax.js";

const LANES = [
  { id: "far", baselineY: 0.52, scale: 0.7 },
  { id: "near", baselineY: 0.82, scale: 1.0 },
];

test("contact shadow sits ON the lane baseline (never below, never floating)", () => {
  const s = contactShadow({ cx: 0.4, baselineY: 0.82, widthFrac: 0.08, strength: 0.5 });
  assert.equal(s.cy, 0.82, "contact ellipse center == baseline");
  assert.ok(s.rx > 0 && s.ry > 0);
  assert.ok(s.ry < s.rx, "contact shadow is flatter than wide");
});

test("contact shadow scales with character width and lane scale", () => {
  const near = contactShadow({ cx: 0.4, baselineY: 0.82, widthFrac: 0.08, strength: 0.5, scale: 1.0 });
  const far = contactShadow({ cx: 0.4, baselineY: 0.52, widthFrac: 0.08, strength: 0.5, scale: 0.7 });
  assert.ok(far.rx < near.rx, "far lane -> smaller shadow");
});

test("contact shadow strength drives alpha; zero strength -> invisible", () => {
  assert.ok(contactShadow({ cx: 0.4, baselineY: 0.8, widthFrac: 0.08, strength: 1 }).alpha > 0.3);
  assert.equal(contactShadow({ cx: 0.4, baselineY: 0.8, widthFrac: 0.08, strength: 0 }).alpha, 0);
});

test("ground skew: light from left throws shadow right, and vice versa", () => {
  const leftLight = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.3, lightX: -1 });
  const rightLight = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.3, lightX: 1 });
  assert.ok(leftLight.tipDx > 0, "light from left (-1) -> shadow tip to +x");
  assert.ok(rightLight.tipDx < 0, "light from right (+1) -> shadow tip to -x");
});

test("ground skew: overhead light = no skew; taller character = longer shadow", () => {
  const overhead = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.3, lightX: 0 });
  assert.equal(overhead.tipDx, 0);
  const short = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.2, lightX: -1 });
  const tall = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.4, lightX: -1 });
  assert.ok(Math.abs(tall.tipDx) > Math.abs(short.tipDx), "height stretches the skew");
});

test("ground skew is deterministic: same inputs, same outputs", () => {
  const a = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.3, lightX: -0.6 });
  const b = groundShadowSkew({ baselineY: 0.82, heightFrac: 0.3, lightX: -0.6 });
  assert.equal(a.tipDx, b.tipDx);
  assert.equal(a.tipLen, b.tipLen);
});

test("lanes: lookup, unknown lane throws, placement uses baseline and scale", () => {
  const near = laneAt(LANES, "near");
  assert.equal(near.baselineY, 0.82);
  assert.throws(() => laneAt(LANES, "nope"), /lane/);
  const p = lanePlacement(laneAt(LANES, "near"), 1080, 0.46);
  // character feet y = baseline * height; height = 0.46 * scale * 1080
  assert.equal(p.feetY, 0.82 * 1080);
  assert.ok(Math.abs(p.heightPx - 0.46 * 1.0 * 1080) < 1e-6);
  const far = lanePlacement(laneAt(LANES, "far"), 1080, 0.46);
  assert.ok(far.feetY < p.feetY, "far lane feet are higher on screen");
  assert.ok(far.heightPx < p.heightPx, "far lane character is smaller");
});

test("parallax: far layers shift less than near layers for the same pan", () => {
  const w = 1920;
  const camDx = 0.1; // camera pans right 10% of a stage width
  const far = layerOffset(camDx, 0.1, w);
  const near = layerOffset(camDx, 1.0, w);
  assert.ok(Math.abs(near) > Math.abs(far), "near layer travels more");
  assert.ok(far < 0 && near < 0, "content moves opposite to camera pan");
  assert.ok(Math.abs(Math.abs(near) - camDx * w) < 1e-6, "factor 1 = full travel");
  assert.equal(layerOffset(camDx, 0, w), 0, "factor 0 = glued to camera");
});

test("camera transform: anchor stays centered under zoom; zoom magnifies offsets", () => {
  const center = stageToScreen([0.5, 0.5], { x: 0.5, y: 0.5, zoom: 1, roll: 0, smear: 0, parallaxDrift: false }, 1920, 1080);
  assert.deepEqual(center, [960, 540]);
  const zoomed = stageToScreen([0.5, 0.5], { x: 0.5, y: 0.5, zoom: 2, roll: 0, smear: 0, parallaxDrift: false }, 1920, 1080);
  assert.deepEqual(zoomed, [960, 540], "anchor is zoom-invariant");
  const a = stageToScreen([0.4, 0.5], { x: 0.5, y: 0.5, zoom: 1, roll: 0, smear: 0, parallaxDrift: false }, 1920, 1080);
  const b = stageToScreen([0.4, 0.5], { x: 0.5, y: 0.5, zoom: 2, roll: 0, smear: 0, parallaxDrift: false }, 1920, 1080);
  assert.ok(Math.abs(b[0] - 960) > Math.abs(a[0] - 960), "zoom 2 pushes off-anchor points 2x further");
});

test("camera transform: roll rotates the frame about the center", () => {
  // point directly above center; roll 90° should move it to the left/right edge
  const p = stageToScreen([0.5, 0.4], { x: 0.5, y: 0.5, zoom: 1, roll: Math.PI / 2, smear: 0, parallaxDrift: false }, 1920, 1080);
  assert.ok(Math.abs(p[0] - 960) > 1 && Math.abs(p[1] - 540) < 1e-6, "90° roll maps vertical offset to horizontal");
});

test("applyCamera composes zoom then pan then roll, deterministically", () => {
  const cam = { x: 0.52, y: 0.48, zoom: 1.4, roll: 0.05, smear: 0, parallaxDrift: false };
  const p1 = applyCamera([0.3, 0.6], cam, 1920, 1080);
  const p2 = applyCamera([0.3, 0.6], cam, 1920, 1080);
  assert.deepEqual(p1, p2, "same inputs, same pixels");
  assert.ok(Number.isFinite(p1[0]) && Number.isFinite(p1[1]));
});
