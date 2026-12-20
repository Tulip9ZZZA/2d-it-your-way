// STICKMAN CONTRACT — proportions from the STICKMAN_BASE turnaround sheet
// (16-view orthographic atlas, 5.5 heads tall, 220 sheet units).
// Rig local space: y-up from the ground, sheet units (ground = 0).
// These numbers ARE the regression contract: drift = reviewed event.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SHEET, BONES, buildRig } from "../dist/rig/stickman.js";
import { getPose, ACTION_VOCAB_LOCAL } from "../dist/film/actions.js";
import { knownRigs } from "../dist/film/characters.js";
import { registerStockRigs } from "../dist/film/stickman.js";

test("sheet: 5.5 heads tall, measured constants intact", () => {
  assert.equal(SHEET.totalHeight, 220);
  assert.ok(Math.abs(SHEET.totalHeight / 40 - 5.5) < 1e-9, "5.5 heads (head unit = 40)");
  assert.equal(SHEET.shoulderY, 163);
  assert.equal(SHEET.hipY, 90);
  assert.equal(SHEET.kneeY, 46);
  assert.equal(SHEET.ankleY, 6);
  assert.equal(SHEET.headCenterY, 200);
});

test("front rest pose: joints sit at sheet heights (y-up from ground)", () => {
  const rig = buildRig({ view: "front", pose: getPose("idle", 0, 0), heightPx: 220 });
  const at = (name) => rig.joints[name];
  assert.ok(Math.abs(at("shoulderL")[1] - SHEET.shoulderY) < 0.3, `shoulder ${at("shoulderL")[1]}`);
  assert.ok(Math.abs(at("hipMid")[1] - SHEET.hipY) < 0.3, `hip ${at("hipMid")[1]}`);
  assert.ok(Math.abs(at("kneeL")[1] - SHEET.kneeY) < 0.3, `knee ${at("kneeL")[1]}`);
  assert.ok(Math.abs(at("ankleL")[1] - SHEET.ankleY) < 0.3, `ankle ${at("ankleL")[1]}`);
  assert.ok(Math.abs(at("headC")[1] - SHEET.headCenterY) < 0.6, `head ${at("headC")[1]}`);
  // symmetric shoulders at sheet width
  assert.ok(Math.abs(at("shoulderL")[0] + at("shoulderR")[0]) < 1e-9);
  assert.ok(Math.abs(Math.abs(at("shoulderL")[0]) - SHEET.shoulderX) < 0.3);
});

test("rest pose: foot ink touches the ground (pad sole reaches ~0)", () => {
  const rig = buildRig({ view: "side", pose: getPose("idle", 0, 0), heightPx: 220 });
  const lowest = Math.min(
    rig.joints.ankleL[1] - SHEET.limbStroke / 2,
    rig.joints.ankleR[1] - SHEET.limbStroke / 2,
    rig.joints.footL[1] - SHEET.limbStroke / 2,
    rig.joints.footR[1] - SHEET.limbStroke / 2,
  );
  assert.ok(lowest > -0.5 && lowest < 1.5, `lowest ink ${lowest} — sole must meet ground 0`);
});

test("views: side view narrows the shoulders (authored set, not a rotation)", () => {
  const front = buildRig({ view: "front", pose: getPose("idle", 0, 0), heightPx: 220 });
  const side = buildRig({ view: "side", pose: getPose("idle", 0, 0), heightPx: 220 });
  const frontSpan = Math.abs(front.joints.shoulderL[0] - front.joints.shoulderR[0]);
  const sideSpan = Math.abs(side.joints.shoulderL[0] - side.joints.shoulderR[0]);
  assert.ok(frontSpan > sideSpan * 3, `front ${frontSpan} vs side ${sideSpan}`);
  assert.ok(side.joints.headC[1] > side.joints.shoulderMid[1], "head above shoulders");
});

test("walk: contact foot touches down, gait is periodic", () => {
  const half = 24; // one step
  const a = buildRig({ view: "side", pose: getPose("walk", 0, 0), heightPx: 220 });
  const b = buildRig({ view: "side", pose: getPose("walk", half, 0.5), heightPx: 220 });
  const low = (r) =>
    Math.min(
      r.joints.ankleL[1] - SHEET.limbStroke / 2,
      r.joints.ankleR[1] - SHEET.limbStroke / 2,
      r.joints.footL[1] - SHEET.limbStroke / 2,
      r.joints.footR[1] - SHEET.limbStroke / 2,
    );
  assert.ok(low(a) < 3.5, `contact at phase 0: ${low(a)}`);
  assert.ok(low(b) < 3.5, `contact at phase 0.5: ${low(b)}`);
  // swing foot lifts clear of the ground (sampled mid-swing at frame 12)
  const mid = buildRig({ view: "side", pose: getPose("walk", 12, 0.25), heightPx: 220 });
  const high = (r) => Math.max(r.joints.ankleL[1], r.joints.ankleR[1]);
  assert.ok(high(mid) > low(mid) + 6, `swing foot lifts (${high(mid)} vs ${low(mid)})`);
  // periodicity
  const c = buildRig({ view: "side", pose: getPose("walk", half * 2, 1), heightPx: 220 });
  const d = buildRig({ view: "side", pose: getPose("walk", 0, 0), heightPx: 220 });
  assert.ok(Math.abs(c.joints.hipMid[1] - d.joints.hipMid[1]) < 1e-6, "bob periodic");
  assert.ok(Math.abs(c.joints.kneeL[0] - d.joints.kneeL[0]) < 1e-6, "swing periodic");
});

test("walk: pelvis is highest at the passing pose", () => {
  const contact = buildRig({ view: "side", pose: getPose("walk", 0, 0), heightPx: 220 });
  const passing = buildRig({ view: "side", pose: getPose("walk", 12, 0.25), heightPx: 220 });
  assert.ok(passing.joints.hipMid[1] > contact.joints.hipMid[1]);
});

test("every spec action has a pose (pose library coverage)", () => {
  for (const a of ["idle", "look", "wave", "think", "walk", "run", "point", "jump", "sit"]) {
    assert.ok(ACTION_VOCAB_LOCAL.includes(a), `${a} missing`);
    const p = getPose(a, 5, 0.25);
    assert.ok(p && typeof p === "object", `${a} pose missing`);
  }
});

test("wave: arm segment lengths preserved, hand raised above shoulder", () => {
  const rig = buildRig({ view: "front", pose: getPose("wave", 10, 0.5), heightPx: 220 });
  const upper = Math.hypot(
    rig.joints.elbowR[0] - rig.joints.shoulderR[0],
    rig.joints.elbowR[1] - rig.joints.shoulderR[1],
  );
  assert.ok(Math.abs(upper - BONES.upperArm) < 1e-6, `upper arm ${upper}`);
  const fore = Math.hypot(
    rig.joints.wristR[0] - rig.joints.elbowR[0],
    rig.joints.wristR[1] - rig.joints.elbowR[1],
  );
  assert.ok(Math.abs(fore - BONES.forearm) < 1e-6, `forearm ${fore}`);
  assert.ok(rig.joints.wristR[1] > rig.joints.shoulderR[1], "hand above shoulder (y-up)");
});

test("stickman rig is registered", () => {
  registerStockRigs();
  assert.ok(knownRigs().includes("stickman"));
});
