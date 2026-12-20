// CLI — `2diyw render <spec.json> [--out file.mp4] [--frames N]`
// Deterministic pipeline: spec → commands → Skia PNGs → ffmpeg MP4.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { normalizeSpec, validateSpec } from "./spec/schema.js";
import { composeFrame } from "./film/compose.js";
import type { StyleTokens } from "./style/packs.js";
import { registerStockRigs } from "./film/stickman.js";
import { napiAdapter } from "./render/napi.js";
import { encodeMp4 } from "./host/encode.js";
import { loadStyleTokens } from "./style/packs.js";

const fail = (msg: string): never => {
  console.error(`render error: ${msg}`);
  process.exit(2);
};

export const renderSpec = async (specPath: string, outPath: string, frameLimit?: number): Promise<string> => {
  if (!existsSync(specPath)) fail(`spec not found: ${specPath}`);
  registerStockRigs();
  const raw = JSON.parse(readFileSync(specPath, "utf8"));
  const check = validateSpec(raw);
  if (!check.ok) fail(`invalid spec:\n- ${check.errors.join("\n- ")}`);
  const spec = normalizeSpec(raw);
  const style = loadStyleTokens(spec.style.pack, spec.style.overrides);

  const renderer = napiAdapter.init(spec.film.width, spec.film.height);
  const duration = frameLimit ? Math.min(frameLimit, spec.film.durationFrames) : spec.film.durationFrames;
  const frames: Buffer[] = [];
  try {
    for (let f = 0; f < duration; f++) {
      frames.push(renderer.renderFrame(composeFrame(spec, f, style)));
    }
  } finally {
    renderer.dispose();
  }
  mkdirSync(dirname(outPath), { recursive: true });
  await encodeMp4({ width: spec.film.width, height: spec.film.height, fps: spec.film.fps, frames, out: outPath });
  return outPath;
};

export const renderPng = (specPath: string, frame: number, outPath: string): void => {
  registerStockRigs();
  const raw = JSON.parse(readFileSync(specPath, "utf8"));
  const spec = normalizeSpec(raw);
  const style = loadStyleTokens(spec.style.pack, spec.style.overrides);
  const renderer = napiAdapter.init(spec.film.width, spec.film.height);
  try {
    const png = renderer.renderFrame(composeFrame(spec, frame, style));
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, png);
  } finally {
    renderer.dispose();
  }
};

// CLI entry
const main = async (): Promise<void> => {
  const [cmd, specPath] = process.argv.slice(2);
  if (cmd === "render" && specPath) {
    const outIdx = process.argv.indexOf("--out");
    const out = outIdx > 0 ? process.argv[outIdx + 1]! : specPath.replace(/\.json$/, "") + ".mp4";
    const limitIdx = process.argv.indexOf("--frames");
    const limit = limitIdx > 0 ? parseInt(process.argv[limitIdx + 1]!, 10) : undefined;
    const t0 = performance.now();
    const out2 = await renderSpec(specPath, out, limit);
    const dt = ((performance.now() - t0) / 1000).toFixed(1);
    console.log(`rendered -> ${out2} in ${dt}s`);
  } else {
    console.error("usage: node dist/cli.js render <spec.json> [--out film.mp4] [--frames N]");
    process.exit(2);
  }
};

if (process.argv[1] && process.argv[1].endsWith("cli.js")) {
  main().catch((e) => fail(e.message ?? String(e)));
}

export const defaultOutPath = (specPath: string): string => join(dirname(specPath), "out.mp4");
