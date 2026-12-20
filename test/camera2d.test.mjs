// 2D CAMERA CONTRACT — shot grammar evaluated per frame. No FOV, no
// perspective, no orbit: the camera is (x, y, zoom, roll) in normalized
// stage space, plus seeded shake. Push/pull live in LOG space so equal
// zoom steps feel equal (film dolly semantics).
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateCameraShot, cameraAt, LOG_ZOOM_MIN, LOG_ZOOM_MAX } from "../dist/camera/camera2d.js";
import { hashSeed } from "../dist/core/easing.js";

const shot = (over) => ({
  from: 0,
  to: 100,
  move: "pan",
  amount: 0.2,
  easing: "steepOut",
  ...over,
});

test("static shot: camera stays exactly at its anchor the whole shot", () => {
  for (const f of [0, 25, 50, 99]) {
    const c = evaluateCameraShot(shot({ move: "static", amount: 0 }), f, 1920, 1080);
    assert.equal(c.x, 0.5);
    assert.equal(c.y, 0.5);
    assert.equal(c.zoom, 1);
    assert.equal(c.roll, 0);
  }
});

test("pan: monotonic lateral travel of `amount` stage widths, no zoom", () => {
  const a = evaluateCameraShot(shot({ move: "pan", amount: 0.2 }), 0, 1920, 1080);
  const m = evaluateCameraShot(shot({ move: "pan", amount: 0.2 }), 50, 1920, 1080);
  const b = evaluateCameraShot(shot({ move: "pan", amount: 0.2 }), 100, 1920, 1080);
  assert.ok(a.x < m.x && m.x < b.x, "pan must travel monotonically");
  assert.ok(close(a.x - 0.5, -(0.2 / 2) * 0, 1e-9)); // start at anchor
  assert.ok(close(b.x - 0.5, 0.2, 1e-9), "end offset == amount stage widths");
  assert.equal(a.zoom, 1);
  assert.equal(b.zoom, 1);
});

const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("tilt: vertical travel, +up (screen y decreases)", () => {
  const b = evaluateCameraShot(shot({ move: "tilt", amount: 0.1 }), 100, 1920, 1080);
  assert.ok(close(b.y - 0.5, -0.1, 1e-9), "positive tilt looks up: y offset negative");
});

test("pushIn/pullOut: log-space zoom, monotonic, within [LOG_ZOOM_MIN, MAX]", () => {
  const push = shot({ move: "pushIn", amount: 0.4 });
  const z0 = evaluateCameraShot(push, 0, 1920, 1080).zoom;
  const z50 = evaluateCameraShot(push, 50, 1920, 1080).zoom;
  const z100 = evaluateCameraShot(push, 100, 1920, 1080).zoom;
  assert.ok(z0 < z50 && z50 < z100, "pushIn zooms in monotonically");
  assert.ok(close(z0, 1), "starts at 1.0");
  assert.ok(z100 > 1 && Math.log(z100) <= LOG_ZOOM_MAX + 1e-9, "zoom stays within log bounds");
  // log-space: equal eased-progress steps give equal log ratios.
  // With mechanical easing e(u)=u, so log(zoom) must be exactly linear in u.
  const mech = shot({ move: "pushIn", amount: 0.5, easing: "mechanical" });
  const lz = (f) => Math.log(evaluateCameraShot(mech, f, 1920, 1080).zoom);
  const r1 = lz(50) - lz(25);
  const r2 = lz(100) - lz(75);
  assert.ok(close(r1, r2, 1e-9), `equal u-steps give equal log ratios (${r1} vs ${r2})`);
});

test("whip: two-phase fast traverse with deterministic smear ramp", () => {
  const w = shot({ move: "whip", amount: -1 });
  const f10 = evaluateCameraShot(w, 10, 1920, 1080);
  const f50 = evaluateCameraShot(w, 50, 1920, 1080);
  const f90 = evaluateCameraShot(w, 90, 1920, 1080);
  assert.ok(f10.smear > 0, "whip smears early");
  assert.equal(f50.smear, 0, "no smear mid-whip rest");
  assert.ok(f90.smear === 0, "no smear after settle");
  // determinism: same frame, same values
  const again = evaluateCameraShot(w, 10, 1920, 1080);
  assert.equal(f10.x, again.x);
  assert.equal(f10.smear, again.smear);
});

test("handheld: seeded micro-drift, reproducible, bounded, zero at amount 0", () => {
  const h = shot({ move: "handheld", amount: 0.4 });
  const c1 = evaluateCameraShot(h, 42, 1920, 1080);
  const c2 = evaluateCameraShot(h, 42, 1920, 1080);
  assert.equal(c1.x, c2.x);
  assert.equal(c1.y, c2.y);
  assert.ok(Math.abs(c1.x - 0.5) < 0.02 && Math.abs(c1.y - 0.5) < 0.02, "handheld stays near anchor");
  const still = evaluateCameraShot(shot({ move: "handheld", amount: 0 }), 42, 1920, 1080);
  assert.equal(still.x, 0.5);
  assert.equal(still.y, 0.5);
});

test("roll: converts amount degrees to radians rotation", () => {
  const r = evaluateCameraShot(shot({ move: "roll", amount: 7 }), 100, 1920, 1080);
  assert.ok(close(r.roll, (7 * Math.PI) / 180, 1e-9));
});

test("parallaxDrift: lateral travel like pan but flagged for layers", () => {
  const d = evaluateCameraShot(shot({ move: "parallaxDrift", amount: 0.3 }), 100, 1920, 1080);
  assert.ok(close(d.x - 0.5, 0.3, 1e-9));
  assert.ok(d.parallaxDrift, "drift flag set so layers translate by factor");
});

test("cameraAt: shots tile the timeline; gaps become static holds", () => {
  const cam = cameraAt(
    {
      shots: [
        { from: 0, to: 40, move: "pushIn", amount: 0.3 },
        { from: 60, to: 100, move: "pan", amount: 0.2 },
      ],
    },
    150,
  );
  const inShot = cam(30);
  const inGap = cam(50);
  const inSecond = cam(80);
  assert.ok(inShot.zoom > 1, "inside pushIn");
  assert.equal(inGap.zoom, 1, "gap is a static hold at anchor");
  assert.ok(close(inGap.x, 0.5, 1e-9));
  assert.ok(inSecond.x > 0.5, "second shot runs");
});

test("truck follows the focus subject, keeping subject centered", () => {
  // subject walks from x=0.3 to x=0.7 across the shot
  const subjectX = (f) => 0.3 + (0.4 * f) / 100;
  const t = shot({ move: "truck", focusChar: "hero" });
  const c = evaluateCameraShot(t, 50, 1920, 1080, { hero: subjectX(50) });
  assert.ok(close(c.x, subjectX(50), 1e-9), "camera x == subject x");
});

test("camera is full-rate on twos: adjacent frames always differ in motion", () => {
  // even though art steps on twos, camera must move EVERY frame (no lag)
  const p = shot({ move: "pushIn", amount: 0.5 });
  const z10 = evaluateCameraShot(p, 10, 1920, 1080).zoom;
  const z11 = evaluateCameraShot(p, 11, 1920, 1080).zoom;
  assert.notEqual(z10, z11, "camera evaluates per frame, never stepped");
});

test("seeded handheld uses the shot identity as its seed", () => {
  const h1 = shot({ move: "handheld", amount: 0.5 });
  const h2 = shot({ move: "handheld", amount: 0.5, motivation: "different shot" });
  // same frame, same everything -> identical; seed derives from shot fields
  const a = evaluateCameraShot(h1, 30, 1920, 1080);
  const b = evaluateCameraShot(h2, 30, 1920, 1080);
  assert.notEqual(a.x, b.x, "different shots drift differently");
  assert.ok(Number.isFinite(hashSeed("x")));
});

test("pushIn with focusChar shifts anchor toward subject while zooming", () => {
  const push = shot({ move: "pushIn", amount: 0.45, focusChar: "hero" });
  const c0 = evaluateCameraShot(push, 0, 1920, 1080, { hero: 0.72 });
  const c1 = evaluateCameraShot(push, 100, 1920, 1080, { hero: 0.72 });
  assert.ok(close(c0.x, 0.5, 1e-9), "starts at center anchor");
  assert.ok(close(c1.x, 0.72, 1e-9), "finishes centered on focusChar");
  assert.ok(c1.zoom > 1.4, "reaches close-up zoom");
});
