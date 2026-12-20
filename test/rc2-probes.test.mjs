import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { buildRig, SHEET } from "../dist/rig/stickman.js";
import { getPose } from "../dist/film/actions.js";
import { normalizeSpec } from "../dist/spec/schema.js";
import { cameraAt } from "../dist/camera/camera2d.js";
import { computeCustomRigPartBounds } from "../dist/film/custom-rig.js";

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const angleDeg = (a, b, c) => {
  const ba = [a[0] - b[0], a[1] - b[1]];
  const bc = [c[0] - b[0], c[1] - b[1]];
  const dot = ba[0] * bc[0] + ba[1] * bc[1];
  const mag = Math.hypot(ba[0], ba[1]) * Math.hypot(bc[0], bc[1]);
  if (mag < 1e-6) return 0;
  return (Math.acos(Math.max(-1, Math.min(1, dot / mag))) * 180) / Math.PI;
};

describe("v1.0.0-rc2 probes (A1 wave geometry, A2 close-up head framing, R6 showcase ownership)", () => {
  it("A1: wave keeps hand clear of head, elbow open and outside torso, across all wave views", () => {
    const waveYaws = [0, 45, 90, 270, 315];
    for (const yaw of waveYaws) {
      let minWx = Infinity;
      let maxWx = -Infinity;
      for (let f = 8; f <= 32; f += 2) {
        const u = f / 40;
        const pose = getPose("wave", f, u);
        const rig = buildRig({ yaw, pose, heightPx: 300 });
        const { shoulderR, elbowR, wristR, headC } = rig.joints;

        const handHeadDist = dist(wristR, headC);
        const elbowHeadDist = dist(elbowR, headC);
        const elbowAngle = angleDeg(shoulderR, elbowR, wristR);

        assert.ok(
          handHeadDist >= 30,
          `yaw=${yaw} f=${f}: wrist too close to head (${handHeadDist.toFixed(1)}u < 30u, reads like salute)`,
        );
        assert.ok(
          elbowHeadDist >= 22,
          `yaw=${yaw} f=${f}: elbow jammed into head/cheek (${elbowHeadDist.toFixed(1)}u < 22u)`,
        );
        assert.ok(
          wristR[1] > shoulderR[1] + 15,
          `yaw=${yaw} f=${f}: waving hand not raised above shoulder (wristY=${wristR[1].toFixed(1)}, shY=${shoulderR[1].toFixed(1)})`,
        );
        assert.ok(
          elbowR[1] < wristR[1] - 6,
          `yaw=${yaw} f=${f}: elbow must sit below waving hand (elbowY=${elbowR[1].toFixed(1)}, wristY=${wristR[1].toFixed(1)})`,
        );
        assert.ok(
          elbowAngle >= 65 && elbowAngle <= 165,
          `yaw=${yaw} f=${f}: elbow angle ${elbowAngle.toFixed(1)}deg outside natural wave [65, 165]`,
        );
        if (yaw === 0) {
          assert.ok(
            Math.abs(elbowR[0]) > Math.abs(shoulderR[0]) + 8,
            `yaw=0 f=${f}: upper arm must angle outward from shoulder (|elbowX|=${Math.abs(elbowR[0]).toFixed(1)}, |shX|=${Math.abs(shoulderR[0]).toFixed(1)})`,
          );
        }

        minWx = Math.min(minWx, wristR[0]);
        maxWx = Math.max(maxWx, wristR[0]);
      }
      assert.ok(
        maxWx - minWx >= 10,
        `yaw=${yaw}: wave swing too small (${(maxWx - minWx).toFixed(1)}u < 10u)`,
      );
    }
  });

  it("A2: no character head is cropped by the top edge during close-ups in example 04", () => {
    const raw = JSON.parse(readFileSync("examples/04-turnaround/scene.json", "utf8"));
    const spec = normalizeSpec(raw);
    const camAt = cameraAt(spec.camera, spec.film.durationFrames);
    const { height } = spec.film;
    const laneMap = new Map(spec.stage.lanes.map((l) => [l.id, l]));

    for (let f = 0; f < spec.film.durationFrames; f += spec.film.step) {
      const cam = camAt(f, {});
      for (const ch of spec.characters) {
        const lane = laneMap.get(ch.lane);
        const charH = ch.heightFrac * height * lane.scale;
        const baseY = lane.baselineY * height;
        const headTopStageY = baseY - (charH * (SHEET.headCenterY + SHEET.headRy)) / SHEET.totalHeight;
        const screenY = (headTopStageY - cam.y * height) * cam.zoom + height / 2;
        assert.ok(
          screenY >= 12,
          `frame ${f} (${ch.id}): head cropped at top edge (screenY=${screenY.toFixed(1)}px < 12px, zoom=${cam.zoom.toFixed(2)})`,
        );
      }
    }
  });

  it("R6: C2 and C3 showcase packs live purely in presets/ and examples/ with matching shot lists and attached custom rig", () => {
    assert.ok(existsSync("presets/midnight-poster/tokens.json"));
    assert.ok(existsSync("presets/kestrel-press/tokens.json"));
    const s1 = normalizeSpec(JSON.parse(readFileSync("examples/showcase-01-stock/scene.json", "utf8")));
    const s2 = normalizeSpec(JSON.parse(readFileSync("examples/showcase-02-style/scene.json", "utf8")));
    const s3 = normalizeSpec(JSON.parse(readFileSync("examples/showcase-03-brand/scene.json", "utf8")));

    // Identical story, timing, camera shots, and titles across all 3 showcase films
    assert.deepEqual(s1.actions, s2.actions);
    assert.deepEqual(s1.actions, s3.actions);
    assert.deepEqual(s1.camera, s2.camera);
    assert.deepEqual(s1.camera, s3.camera);
    assert.deepEqual(s1.titles, s2.titles);
    assert.deepEqual(s1.titles, s3.titles);

    // Distinct style packs and custom character in C3
    assert.equal(s1.style.pack, "stock-ink");
    assert.equal(s2.style.pack, "midnight-poster");
    assert.equal(s3.style.pack, "kestrel-press");
    assert.equal(s3.characters[0].rig, "custom");

    // Pip the Paper Fox custom rig never detaches on any frame
    const pip = s3.characters[0];
    for (let f = 0; f < s3.film.durationFrames; f += s3.film.step) {
      const bounds = computeCustomRigPartBounds(pip, s3, f);
      const torso = bounds.find((b) => b.part === "torso");
      for (const b of bounds) {
        if (b.part === "legL" || b.part === "legR") {
          const gap = torso.minY - b.maxY;
          assert.ok(gap <= 4, `C3 frame ${f}: ${b.part} detached (gap=${gap.toFixed(2)}u)`);
        }
      }
    }
  });
});
