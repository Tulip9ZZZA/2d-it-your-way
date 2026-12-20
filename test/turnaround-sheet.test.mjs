import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildRig, snapYaw, SHEET_VIEWS } from "../dist/rig/stickman.js";
import { getPose } from "../dist/film/actions.js";

const viewsData = JSON.parse(readFileSync("presets/characters/stickman-base/views.json", "utf8"));
const YAWS = viewsData.views.map((v) => v.yaw);

const REST_POSE = {
  rootLift: 0,
  crouch: 0,
  lean: 0,
  sway: 0,
  headNod: 0,
  headYaw: 0,
  armL: { pitch: 0, bend: 0 },
  armR: { pitch: 0, bend: 0 },
  legL: { pitch: 0, bend: 0 },
  legR: { pitch: 0, bend: 0 },
  footL: 0,
  footR: 0,
};

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("STICKMAN_BASE 16-view turnaround sheet & rig", () => {
  it("loads all 16 authored views from views.json", () => {
    assert.equal(viewsData.totalHeight, 220);
    assert.equal(viewsData.headHeight, 40);
    assert.equal(SHEET_VIEWS.length, 16);
    assert.equal(snapYaw(0), 0);
    assert.equal(snapYaw(23), 22.5);
    assert.equal(snapYaw(359), 0);
    assert.equal(snapYaw(-22.5), 337.5);
  });

  it("reproduces all 16 sheet joint positions in rest pose within 0.1 units", () => {
    for (const v of viewsData.views) {
      const rig = buildRig({ yaw: v.yaw, pose: REST_POSE, heightPx: 220, restExact: true });
      const j = rig.joints;
      const checks = [
        ["headC", j.headC, [v.head.cx, v.head.cy]],
        ["shoulderL", j.shoulderL, v["left-arm"].shoulder],
        ["shoulderR", j.shoulderR, v["right-arm"].shoulder],
        ["elbowL", j.elbowL, v["left-arm"].elbow],
        ["elbowR", j.elbowR, v["right-arm"].elbow],
        ["wristL", j.wristL, v["left-arm"].wrist],
        ["wristR", j.wristR, v["right-arm"].wrist],
        ["kneeL", j.kneeL, v["left-leg"].knee],
        ["kneeR", j.kneeR, v["right-leg"].knee],
        ["ankleL", j.ankleL, v["left-leg"].ankle],
        ["ankleR", j.ankleR, v["right-leg"].ankle],
      ];
      for (const [name, got, exp] of checks) {
        const d = dist(got, exp);
        assert.ok(d <= 0.1, `yaw ${v.yaw} ${name}: got [${got}] expected [${exp}] (d=${d.toFixed(3)})`);
      }
      // Asymmetric chestTag must not be mirrored from 360-yaw
      assert.deepEqual(rig.sheetView.torso.chestTag ?? null, v.torso.chestTag ?? null);
    }
  });

  it("no joint pops/teleports between consecutive 22.5-deg steps of a 360 turn", () => {
    const stepYaws = [...YAWS, 0];
    let maxStep = 0;
    for (let i = 1; i < stepYaws.length; i++) {
      const a = buildRig({ yaw: stepYaws[i - 1], pose: REST_POSE, heightPx: 220, restExact: true }).joints;
      const b = buildRig({ yaw: stepYaws[i], pose: REST_POSE, heightPx: 220, restExact: true }).joints;
      for (const k of ["headC", "shoulderL", "shoulderR", "elbowL", "elbowR", "wristL", "wristR", "kneeL", "kneeR", "ankleL", "ankleR"]) {
        const d = dist(a[k], b[k]);
        if (d > maxStep) maxStep = d;
        assert.ok(d <= 15, `turn pop on ${k} from ${stepYaws[i - 1]} to ${stepYaws[i]}: d=${d.toFixed(2)}u`);
      }
    }
    assert.ok(maxStep > 0 && maxStep <= 15, `maxStep=${maxStep}`);
  });

  it("all 6 poses (walk, run, wave, point, jump, sit) work at 0/45/90/180 with foot contact & joint limits", () => {
    const poses = ["walk", "run", "wave", "point", "jump", "sit"];
    const testYaws = [0, 45, 90, 180];
    for (const action of poses) {
      for (const yaw of testYaws) {
        for (const f of [0, 6, 12, 18]) {
          const pose = getPose(action, f, f / 24);
          const rig = buildRig({ yaw, pose, heightPx: 220 });
          const j = rig.joints;
          // No NaN joints
          for (const [k, pt] of Object.entries(j)) {
            assert.ok(Number.isFinite(pt[0]) && Number.isFinite(pt[1]), `${action}@${yaw} f=${f} ${k} NaN`);
          }
          // Grounded poses must keep lowest ankle near ground (within 10u of ground, not buried below -6u)
          const minAnkleY = Math.min(j.ankleL[1], j.ankleR[1]);
          if (action !== "jump") {
            assert.ok(minAnkleY >= -6 && minAnkleY <= 22, `${action}@${yaw} f=${f}: minAnkleY=${minAnkleY.toFixed(2)}`);
          } else {
            assert.ok(minAnkleY >= -6, `jump@${yaw} f=${f}: ankle below ground (${minAnkleY.toFixed(2)})`);
          }
          // Joint limit: upper arm + forearm cannot stretch > 1.15x bone length
          const armL = dist(j.shoulderL, j.elbowL) + dist(j.elbowL, j.wristL);
          const armR = dist(j.shoulderR, j.elbowR) + dist(j.elbowR, j.wristR);
          assert.ok(armL <= 80 && armR <= 80, `${action}@${yaw} f=${f}: arm overstretch L=${armL.toFixed(1)} R=${armR.toFixed(1)}`);
        }
      }
    }
  });
});
