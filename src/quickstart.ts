// QUICKSTART — one command: fresh spec → rendered MP4 with fix-it messages.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { renderSpec } from "./cli.js";

const SPEC = {
  version: 2,
  film: { width: 1280, height: 720, fps: 24, step: 2, durationFrames: 150 },
  style: { pack: "stock-ink" },
  brand: { endCard: true, name: "2D It Your Way", logoText: "Made with 2D It Your Way" },
  stage: {
    backdrop: { type: "gradient", top: "#efe9dc", bottom: "#f4efe6", paperGrain: 0.12 },
    layers: [
      { id: "sky", parallax: 0.08, elements: [{ type: "circle", x: 0.8, y: 0.18, w: 0.075, color: "#e05d38" }] },
      { id: "hills", parallax: 0.35, elements: [
        { type: "hill", x: 0.25, y: 0.82, w: 0.75, h: 0.09, color: "#ddd5c2" },
        { type: "hill", x: 0.9, y: 0.82, w: 0.55, h: 0.13, color: "#d3c9b2" },
      ] },
    ],
    lanes: [{ id: "near", baselineY: 0.82, scale: 1 }],
  },
  characters: [{ id: "hero", rig: "stickman", lane: "near", x: 0.18, facing: 1 }],
  actions: [
    { char: "hero", action: "walk", from: 0, to: 66, toX: 0.42, view: "side" },
    { char: "hero", action: "wave", from: 66, to: 114, view: "front" },
    { char: "hero", action: "point", from: 114, to: 138, view: "side" },
  ],
  camera: { shots: [
    { from: 0, to: 70, move: "truck", focusChar: "hero", motivation: "follow the walk-in" },
    { from: 70, to: 150, move: "pushIn", amount: 0.18, motivation: "lean in for the greeting" },
  ] },
  titles: [{ text: "Good morning.", from: 70, to: 132, pos: "lower-third", size: "h1" }],
  props: [{ id: "sign", type: "sign", lane: "near", x: 0.72, w: 0.16, h: 0.09, color: "#e8e2d5" }],
};

const main = async (): Promise<void> => {
  console.log("2D It Your Way — quickstart");
  if (!existsSync("node_modules/@napi-rs/canvas")) {
    console.error("fix: run `npm install` first (the renderer binary is missing)");
    process.exit(2);
  }
  mkdirSync("out", { recursive: true });
  writeFileSync("out/quickstart-spec.json", JSON.stringify(SPEC, null, 2));
  const t0 = performance.now();
  const out = await renderSpec("out/quickstart-spec.json", "out/hello.mp4");
  const dt = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(`DONE in ${dt}s — ${out}`);
  console.log("Next: docs/quickstart.md (tour) · examples/ (six films) · agent/AGENT.md");
};

main().catch((e: Error) => {
  console.error(`quickstart failed: ${e.message}`);
  process.exit(1);
});
