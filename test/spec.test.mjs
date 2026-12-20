// SPEC v2 CONTRACT — written before the schema (TDD).
// The Scene Spec is the ONLY thing the agent edits; these tests are its law.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSpec, normalizeSpec, specToJson, BANNED_3D_KEYS } from "../dist/spec/schema.js";
import { EASINGS } from "../dist/core/easing.js";

const validFilm = {
  version: 2,
  film: { width: 1920, height: 1080, fps: 24, step: 2, durationFrames: 150 },
  stage: {
    backdrop: { type: "flat", color: "#f4efe6" },
    layers: [
      { id: "sky", parallax: 0.1, elements: [] },
      { id: "hills", parallax: 0.4, elements: [] },
      { id: "ground", parallax: 1.0, elements: [] },
    ],
    lanes: [
      { id: "far", baselineY: 0.52, scale: 0.7 },
      { id: "near", baselineY: 0.82, scale: 1.0 },
    ],
  },
  characters: [
    { id: "hero", rig: "stickman", lane: "near", x: 0.35, facing: 1 },
  ],
  actions: [
    { char: "hero", action: "idle", from: 0, to: 150 },
  ],
  camera: {
    shots: [
      { from: 0, to: 150, move: "static", easing: "steepOut" },
    ],
  },
};

test("minimal valid v2 spec validates and normalizes with defaults", () => {
  const r = validateSpec(validFilm);
  assert.equal(r.ok, true, JSON.stringify(r.errors ?? []));
  const n = normalizeSpec(validFilm);
  assert.equal(n.version, 2);
  assert.equal(n.style.pack, "stock-ink"); // default pack
  assert.equal(n.brand.endCard, true); // default end card
  assert.ok(n.film.durationFrames === 150);
});

test("JSON round-trip: specToJson -> parse -> validate is idempotent", () => {
  const json = specToJson(validFilm);
  const back = JSON.parse(json);
  const r = validateSpec(back);
  assert.equal(r.ok, true, JSON.stringify(r.errors ?? []));
  const j2 = specToJson(back);
  assert.equal(JSON.parse(j2).version, 2);
});

test("rejects version != 2 with migration hint", () => {
  const r = validateSpec({ ...validFilm, version: 1 });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /version 2|MIGRATION/i);
});

test("bans 3D params anywhere in the spec (Hard Rule 2)", () => {
  assert.ok(BANNED_3D_KEYS.length >= 6);
  const norm = (k) => k.toLowerCase().replace(/[_\s-]/g, "");
  for (const key of ["fov", "perspective", "vanishingPoint", "orbit", "mesh", "three"]) {
    assert.ok(BANNED_3D_KEYS.includes(norm(key)), `banned list must include ${norm(key)}`);
  }
  const dirty = structuredClone(validFilm);
  dirty.camera.fov = 50;
  const r = validateSpec(dirty);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /3D|banned/i);
});

test("bans nested 3D params even deep in layers", () => {
  const dirty = structuredClone(validFilm);
  dirty.stage.layers[0].elements.push({ type: "prop", mesh: "cube.obj" });
  const r = validateSpec(dirty);
  assert.equal(r.ok, false);
});

test("camera: unknown move rejected, from<to enforced, within duration", () => {
  const bad = structuredClone(validFilm);
  bad.camera.shots[0].move = "orbit360";
  assert.equal(validateSpec(bad).ok, false);

  const crossed = structuredClone(validFilm);
  crossed.camera.shots[0].from = 100;
  crossed.camera.shots[0].to = 50;
  assert.equal(validateSpec(crossed).ok, false);

  const beyond = structuredClone(validFilm);
  beyond.camera.shots[0].to = 500;
  assert.equal(validateSpec(beyond).ok, false);
});

test("easing: linear is banned with a deslop message; known easings pass", () => {
  const bad = structuredClone(validFilm);
  bad.camera.shots[0].easing = "linear";
  const r = validateSpec(bad);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /linear|deslop|S7/i);

  for (const e of ["steepOut", "smoothInOut", "snapIn", "mechanical"]) {
    const ok = structuredClone(validFilm);
    ok.camera.shots[0].easing = e;
    assert.equal(validateSpec(ok).ok, true, `${e} should be valid`);
  }
});

test("easing registry: no linear entry; bezier endpoints exact", () => {
  assert.ok(!("linear" in EASINGS), "linear must not exist in the registry");
  const steep = EASINGS["steepOut"];
  assert.ok(steep);
  assert.equal(steep(0), 0);
  assert.ok(Math.abs(steep(1) - 1) < 1e-6);
});

test("easing curves are monotonic non-decreasing on a 64-sample sweep", () => {
  for (const [name, fn] of Object.entries(EASINGS)) {
    let prev = -1;
    for (let i = 0; i <= 64; i++) {
      const v = fn(i / 64);
      assert.ok(v >= prev - 1e-9, `${name} decreased at ${i / 64}`);
      prev = v;
    }
  }
});

test("layers: parallax clamped to [0,1]; ids unique; order is back-to-front", () => {
  const bad = structuredClone(validFilm);
  bad.stage.layers[0].parallax = 1.5;
  assert.equal(validateSpec(bad).ok, false);

  const dup = structuredClone(validFilm);
  dup.stage.layers[1].id = "sky";
  assert.equal(validateSpec(dup).ok, false);
});

test("lanes: baselineY in (0,1); scale >= 0; character lane must exist", () => {
  const badBase = structuredClone(validFilm);
  badBase.stage.lanes[0].baselineY = 1.2;
  assert.equal(validateSpec(badBase).ok, false);

  const badLane = structuredClone(validFilm);
  badLane.characters[0].lane = "nope";
  const r = validateSpec(badLane);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(" "), /lane/i);
});

test("actions must reference existing characters and fit the film", () => {
  const ghost = structuredClone(validFilm);
  ghost.actions[0].char = "nobody";
  assert.equal(validateSpec(ghost).ok, false);

  const beyond = structuredClone(validFilm);
  beyond.actions[0].to = 999;
  assert.equal(validateSpec(beyond).ok, false);
});

test("known action vocabulary includes the pose library", () => {
  // The mission requires: idle breathe, look, wave, think, walk, run, point, jump, sit
  const vocab = normalizeSpec(validFilm).actionVocabulary;
  for (const a of ["idle", "look", "wave", "think", "walk", "run", "point", "jump", "sit"]) {
    assert.ok(vocab.includes(a), `action ${a} missing from vocabulary`);
  }
});

test("titles: non-empty text, inside film duration", () => {
  const withTitle = structuredClone(validFilm);
  withTitle.titles = [{ text: "Hello pure 2D", from: 0, to: 60, pos: "lower-third" }];
  assert.equal(validateSpec(withTitle).ok, true);

  const empty = structuredClone(withTitle);
  empty.titles[0].text = "";
  assert.equal(validateSpec(empty).ok, false);

  const late = structuredClone(withTitle);
  late.titles[0].to = 5000;
  assert.equal(validateSpec(late).ok, false);
});

test("film bounds: fps/step whitelisted, dimensions sane", () => {
  const badFps = structuredClone(validFilm);
  badFps.film.fps = 60;
  assert.equal(validateSpec(badFps).ok, false);

  const badStep = structuredClone(validFilm);
  badFps.film.step = 3;
  badFps.film.fps = 24;
  assert.equal(validateSpec(badFps).ok, false);

  const tiny = structuredClone(validFilm);
  tiny.film.width = 10;
  assert.equal(validateSpec(tiny).ok, false);
});

test("on-twos contract: step=2 with fps=24 is the recommended default", () => {
  const n = normalizeSpec(validFilm);
  assert.equal(n.film.fps, 24);
  assert.equal(n.film.step, 2);
});

test("props are flat: type must be a known flat shape, no meshes", () => {
  const withProps = structuredClone(validFilm);
  withProps.props = [
    { id: "sign", type: "rect", lane: "near", x: 0.7, w: 0.12, h: 0.08, ink: true },
  ];
  assert.equal(validateSpec(withProps).ok, true);

  const meshed = structuredClone(withProps);
  meshed.props[0].type = "sphere";
  assert.equal(validateSpec(meshed).ok, false);
});
