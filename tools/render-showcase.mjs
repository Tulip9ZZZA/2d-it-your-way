#!/usr/bin/env node
// Deterministic showcase renderer (`npm run showcase`).
// Renders all 3 "You Own It" films (Stock, Your Style, Your Brand & Character),
// encodes compact GIFs (< 3 MB each), and builds a 3-column comparison strip.

import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, statSync } from "node:fs";
import { resolve } from "node:path";

mkdirSync("assets/showcase", { recursive: true });

const ITEMS = [
  { id: "01-stock", spec: "examples/showcase-01-stock/scene.json", label: "Stock" },
  { id: "02-your-style", spec: "examples/showcase-02-style/scene.json", label: "Your Style" },
  { id: "03-your-brand", spec: "examples/showcase-03-brand/scene.json", label: "Your Brand & Character" },
];

for (const item of ITEMS) {
  const mp4 = resolve(`assets/showcase/${item.id}.mp4`);
  const gif = resolve(`assets/showcase/${item.id}.gif`);
  const defaultOut = item.spec.replace(/\.json$/, ".mp4");

  console.log(`Rendering ${item.id} (${item.spec})...`);
  execFileSync(process.execPath, ["dist/cli.js", "render", item.spec], { stdio: "inherit" });
  renameSync(defaultOut, mp4);

  // Two-pass palettegen/paletteuse GIF at 480px wide, 12fps (< 3 MB)
  const palette = `/tmp/showcase-pal-${item.id}.png`;
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", mp4,
    "-vf", "fps=12,scale=480:-1:flags=lanczos,palettegen=stats_mode=diff",
    palette,
  ]);
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", mp4, "-i", palette,
    "-lavfi", "fps=12,scale=480:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3",
    gif,
  ]);

  const gifBytes = statSync(gif).size;
  const mp4Bytes = statSync(mp4).size;
  console.log(`  -> ${item.id}.mp4 (${(mp4Bytes / 1024).toFixed(0)} KB), ${item.id}.gif (${(gifBytes / 1024).toFixed(0)} KB)`);
  if (gifBytes > 3 * 1024 * 1024) {
    throw new Error(`${item.id}.gif exceeds 3 MB limit (${gifBytes} bytes)`);
  }
}

// Build 3x3 comparison strip (rows = Stock, Your Style, Your Brand; cols = frames 36, 96, 150)
const stripOut = resolve("assets/showcase/strip.png");
for (const item of ITEMS) {
  const mp4 = resolve(`assets/showcase/${item.id}.mp4`);
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", mp4,
    "-vf", "select='eq(n,36)+eq(n,96)+eq(n,150)',scale=420:-1,tile=3x1",
    "-vsync", "vfr",
    `/tmp/showcase-row-${item.id}.png`,
  ]);
}
execFileSync("ffmpeg", [
  "-y", "-v", "error",
  "-i", "/tmp/showcase-row-01-stock.png",
  "-i", "/tmp/showcase-row-02-your-style.png",
  "-i", "/tmp/showcase-row-03-your-brand.png",
  "-filter_complex", "vstack=inputs=3",
  stripOut,
]);
console.log(`Built comparison strip -> assets/showcase/strip.png`);
