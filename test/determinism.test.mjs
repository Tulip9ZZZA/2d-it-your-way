// DETERMINISM INTEGRATION — the real adapter, byte-compared.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeSpec } from "../dist/spec/schema.js";
import { composeFrame } from "../dist/film/compose.js";
import { napiAdapter } from "../dist/render/napi.js";
import { createHash } from "node:crypto";

const sha = (b) => createHash("sha256").update(b).digest("hex");

const MINI = JSON.parse(readFileSync(new URL("./golden/mini-spec.json", import.meta.url), "utf8"));

test("same spec rendered twice -> byte-identical PNGs (forward vs shuffled)", () => {
  const spec = normalizeSpec(MINI);
  const style = { ink: "#171513", paper: "#f4efe6" };
  const r = napiAdapter.init(spec.film.width, spec.film.height);
  try {
    const frames = [0, 5, 11, 30];
    const forward = {};
    for (const f of frames) {
      forward[f] = sha(r.renderFrame(composeFrame(spec, f, style)));
    }
    for (const f of [...frames].reverse()) {
      const h = sha(r.renderFrame(composeFrame(spec, f, style)));
      assert.equal(h, forward[f], `frame ${f} differs on re-render`);
    }
  } finally {
    r.dispose();
  }
});

test("adapter toolchain string is recorded for goldens", () => {
  const r = napiAdapter.init(320, 180);
  try {
    assert.ok(r.toolchain.includes("napi-rs/canvas"));
  } finally {
    r.dispose();
  }
});
