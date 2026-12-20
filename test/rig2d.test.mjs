// 2D RIG CONTRACT — FK chains + analytic two-bone IK, tests written first.
// All math is pure 2D: screen-plane vectors, no z, no projection.
import { test } from "node:test";
import assert from "node:assert/strict";
import { add, sub, scale, len, norm, rot, lerp, dist } from "../dist/core/vec2.js";
import { fkChain, solveIk2, clamp01, worldAngles } from "../dist/rig/ik2.js";
import { lerpAngle, lerpPose2 } from "../dist/rig/pose.js";

const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const close2 = (p, q, eps = 1e-9) => close(p[0], q[0], eps) && close(p[1], q[1], eps);

test("vec2 basics: add/sub/scale/len/norm/rot", () => {
  assert.ok(close2(add([1, 2], [3, 4]), [4, 6]));
  assert.ok(close2(sub([3, 4], [1, 2]), [2, 2]));
  assert.ok(close2(scale([2, -3], 2), [4, -6]));
  assert.ok(close(len([3, 4]), 5));
  assert.ok(close2(norm([3, 4]), [0.6, 0.8]));
  assert.ok(close2(rot([1, 0], Math.PI / 2), [0, 1], 1e-9));
  assert.ok(close2(lerp([0, 0], [10, 20], 0.25), [2.5, 5]));
  assert.ok(close(dist([0, 0], [3, 4]), 5));
});

test("fkChain: two-bone chain hits exact hand-computed positions", () => {
  // root at origin, bone1 len 2 at 0°, bone2 len 1 at 90° (world)
  const joints = fkChain([0, 0], [2, 1], [0, Math.PI / 2]);
  assert.equal(joints.length, 3);
  assert.ok(close2(joints[0], [0, 0]));
  assert.ok(close2(joints[1], [2, 0]));
  assert.ok(close2(joints[2], [2, 1]));
});

test("fkChain: world angles compose down the chain", () => {
  const joints = fkChain([0, 0], [1, 1], [Math.PI / 2, Math.PI / 2]);
  // both bones point world +90° (screen +y): (0,0) -> (0,1) -> (0,2)
  assert.ok(close2(joints[1], [0, 1]));
  assert.ok(close2(joints[2], [0, 2]));
});

test("fkChain: local-angle helper compounds child world angles", () => {
  // local angles [90°, +90°] -> world [90°, 180°] -> end (-1, 1)
  const world = fkChain([0, 0], [1, 1], worldAngles(Math.PI / 2, [0, Math.PI / 2]));
  assert.ok(close2(world[1], [0, 1]));
  assert.ok(close2(world[2], [-1, 1]));
});

test("solveIk2: reachable target is hit exactly, lengths preserved", () => {
  const L1 = 0.44;
  const L2 = 0.4;
  const target = [0.3, -0.5];
  const sol = solveIk2([0, 0], target, L1, L2, 1);
  assert.ok(close2(sol.end, target, 1e-9));
  assert.ok(close(dist(sol.joints[0], sol.joints[1]), L1, 1e-9));
  assert.ok(close(dist(sol.joints[1], sol.joints[2]), L2, 1e-9));
});

test("solveIk2: unreachable target clamps to full extension along direction", () => {
  const sol = solveIk2([0, 0], [10, 0], 1, 1, 1);
  assert.ok(close(len(sub(sol.end, [0, 0])), 2, 1e-9));
  assert.ok(close2(sol.end, [2, 0], 1e-9));
});

test("solveIk2: bend sign flips the middle joint to the other side", () => {
  const target = [1, -1];
  const cw = solveIk2([0, 0], target, 1, 1, 1);
  const ccw = solveIk2([0, 0], target, 1, 1, -1);
  // middle joints must be distinct and mirrored across the root-target line
  const d = cw.joints[1][0] - ccw.joints[1][0] + (cw.joints[1][1] - ccw.joints[1][1]);
  assert.ok(Math.abs(d) > 1e-3, "bend sign must move the elbow");
  // both still reach the target
  assert.ok(close2(cw.end, target, 1e-9));
  assert.ok(close2(ccw.end, target, 1e-9));
});

test("solveIk2: degenerate target at root folds the chain", () => {
  const sol = solveIk2([0, 0], [0, 0], 1, 1, 1);
  assert.ok(close(len(sub(sol.end, [0, 0])), 0, 1e-9));
});

test("solveIk2: fully straight when target distance equals L1+L2", () => {
  const sol = solveIk2([0, 0], [1.5, 0], 1, 0.5, 1);
  // elbow sits on the line
  assert.ok(close(sol.joints[1][1], 0, 1e-9));
  assert.ok(close(sol.joints[1][0], 1, 1e-9));
});

test("clamp01 handles NaN -> 0", () => {
  assert.equal(clamp01(NaN), 0);
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(clamp01(0.3), 0.3);
});

test("lerpAngle takes the short way around", () => {
  // from 170° to -170° should go through 180°, not back through 0
  const v = lerpAngle((170 * Math.PI) / 180, (-170 * Math.PI) / 180, 0.5);
  assert.ok(Math.abs(Math.abs(v) - Math.PI) < 1e-6, `short way: ${v}`);
});

test("lerpPose2 interpolates angles and weights", () => {
  const a = { root: [0, 0], angles: [0, 0], weights: { a: 0 } };
  const b = { root: [1, -1], angles: [0.2, -0.4], weights: { a: 1 } };
  const m = lerpPose2(a, b, 0.5);
  assert.ok(close2(m.root, [0.5, -0.5]));
  assert.ok(close(m.angles[0], 0.1));
  assert.ok(close(m.angles[1], -0.2));
  assert.equal(m.weights.a, 0.5);
});
