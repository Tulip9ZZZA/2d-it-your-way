// DETERMINISM GATE — renders chosen frames in forward order, again in
// shuffled order, and byte-compares the PNGs. Exit 0 only if identical.
// This is the runtime proof of the frame→state contract (D-002/D-014).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { normalizeSpec } from "../spec/schema.js";
import { composeFrame } from "../film/compose.js";
import type { StyleTokens } from "../style/packs.js";
import { loadStyleTokens } from "../style/packs.js";
import { napiAdapter } from "../render/napi.js";
import { registerStockRigs } from "../film/stickman.js";

export const sha16 = (buf: Buffer): string =>
  createHash("sha256").update(buf).digest("hex").slice(0, 16);

export const parseFrames = (s: string, duration: number): number[] => {
  const frames = s
    .split(",")
    .map((x) => parseInt(x.trim(), 10))
    .filter((n) => Number.isInteger(n) && n >= 0 && n < duration);
  if (!frames.length) throw new Error(`no valid frames in "${s}"`);
  return frames;
};

export interface GateResult {
  pass: boolean;
  hashes: Record<string, string>;
  mismatches: string[];
  toolchain: string;
  msPerFrame: number;
}

export const runGate = (specPath: string, framesArg: string): GateResult => {
  registerStockRigs();
  const raw = JSON.parse(readFileSync(specPath, "utf8"));
  const spec = normalizeSpec(raw);
  // style tokens: stock default (style packs land in P5)
  const style = loadStyleTokens((raw as { style?: { pack?: string } }).style?.pack ?? "stock-ink");
  const frames = parseFrames(framesArg, spec.film.durationFrames);
  const renderer = napiAdapter.init(spec.film.width, spec.film.height);

  const hashes: Record<string, string> = {};
  const mismatches: string[] = [];
  let totalMs = 0;
  try {
    for (const f of frames) {
      const t0 = performance.now();
      const png = renderer.renderFrame(composeFrame(spec, f, style));
      totalMs += performance.now() - t0;
      hashes[String(f)] = sha16(png);
    }
    for (const f of [...frames].reverse()) {
      const png = renderer.renderFrame(composeFrame(spec, f, style));
      const h = sha16(png);
      if (h !== hashes[String(f)]) {
        mismatches.push(`frame ${f}: forward ${hashes[String(f)]} != shuffled ${h}`);
      }
    }
  } finally {
    renderer.dispose();
  }
  return {
    pass: mismatches.length === 0,
    hashes,
    mismatches,
    toolchain: renderer.toolchain,
    msPerFrame: Math.round((totalMs / frames.length) * 10) / 10,
  };
};

// CLI entry
if (process.argv[1] && process.argv[1].endsWith("gate.js")) {
  const specPath = process.argv[2];
  const framesIdx = process.argv.indexOf("--frames");
  const framesArg = framesIdx > 0 ? process.argv[framesIdx + 1]! : "0,1,2";
  if (!specPath) {
    console.error("usage: node dist/qa/gate.js <spec.json> --frames 0,12,24");
    process.exit(2);
  }
  try {
    const r = runGate(specPath, framesArg);
    if (r.pass) {
      console.log(`gate PASS — ${Object.keys(r.hashes).length} frames, ${r.msPerFrame}ms/frame, ${r.toolchain}`);
      for (const [f, h] of Object.entries(r.hashes)) console.log(`  frame ${String(f).padStart(5, "0")}  sha256:${h}`);
      process.exit(0);
    } else {
      console.error("gate FAIL — frames are not deterministic:");
      for (const m of r.mismatches) console.error("  " + m);
      process.exit(1);
    }
  } catch (e) {
    console.error(`gate error: ${(e as Error).message}`);
    process.exit(2);
  }
}
