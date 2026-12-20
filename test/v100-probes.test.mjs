import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { computeCustomRigPartBounds } from "../dist/film/custom-rig.js";
import { normalizeSpec } from "../dist/spec/schema.js";

describe("v1.0.0-rc1 flaw probes (F2 custom-rig attachment, F3 text-lint)", () => {
  it("F2: custom rig parts never detach from torso (> 4u gap) on any frame including jump", () => {
    const raw = JSON.parse(readFileSync("examples/05-custom-character/scene.json", "utf8"));
    const spec = normalizeSpec(raw);
    const bot = spec.characters.find((c) => c.rig === "custom");
    assert.ok(bot, "Studio Bot custom character must exist");

    for (let f = 0; f < spec.film.durationFrames; f += spec.film.step) {
      const bounds = computeCustomRigPartBounds(bot, spec, f);
      const torso = bounds.find((b) => b.part === "torso");
      assert.ok(torso, `frame ${f}: torso part required`);
      for (const b of bounds) {
        if (b.part === "legL" || b.part === "legR") {
          // Top of leg must stay within 4u of torso bottom (no floating gap)
          const gap = torso.minY - b.maxY;
          assert.ok(
            gap <= 4,
            `frame ${f}: ${b.part} detached from torso (gap=${gap.toFixed(2)}u, torso.minY=${torso.minY.toFixed(1)}, leg.maxY=${b.maxY.toFixed(1)})`,
          );
        }
      }
    }
  });

  it("F3: text-lint passes with zero banned doc-talk terms across all examples", () => {
    const out = execFileSync(process.execPath, ["tools/text-lint.mjs"], { encoding: "utf8" });
    assert.match(out, /TEXT-LINT PASS/);
  });
});
