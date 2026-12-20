#!/usr/bin/env node
// CRITIC A/B - real blind shuffled A/B harness (D8).
// Takes two inputs (--ours and --ref), each either a PNG/JPG contact sheet
// or a directory of PNG frames. Verifies non-blank pixel stats, randomly
// (or seed-deterministically) shuffles which side is A vs B, strips all
// identifying labels, writes an unlabeled A | B comparison image, and
// writes the hidden answer key to --key (default: <out>.key.json).
import { writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
const require2 = createRequire(import.meta.url);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const usage = () => {
  console.error(
    `usage: node tools/critic-ab.mjs --ours <img|dir> --ref <img|dir> --out <sheet.png> [--key <key.json>] [--seed <str>] [--frames 3]`,
  );
  process.exit(2);
};

const args = process.argv.slice(2);
const get = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const oursPath = get("--ours") ?? get("--a");
const refPath = get("--ref") ?? get("--b");
const out = get("--out") ?? join(ROOT, "out", "critic-blind-sheet.png");
const keyOut = get("--key") ?? `${out}.key.json`;
const seed = get("--seed") ?? randomBytes(8).toString("hex");
const nFrames = parseInt(get("--frames") ?? "3", 10);

if (!oursPath || !refPath) usage();

const { createCanvas, loadImage } = require2("@napi-rs/canvas");

const loadPanel = async (p) => {
  const st = statSync(p);
  if (st.isDirectory()) {
    const files = readdirSync(p)
      .filter((f) => f.endsWith(".png") || f.endsWith(".jpg") || f.endsWith(".jpeg"))
      .sort()
      .slice(0, nFrames);
    if (!files.length) throw new Error(`no image files in ${p}`);
    const imgs = await Promise.all(files.map((f) => loadImage(join(p, f))));
    const iw = imgs[0].width;
    const ih = imgs[0].height;
    const gap = 8;
    const c = createCanvas(iw, ih * imgs.length + gap * (imgs.length - 1));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    imgs.forEach((im, idx) => ctx.drawImage(im, 0, idx * (ih + gap)));
    return c;
  }
  const img = await loadImage(p);
  const c = createCanvas(img.width, img.height);
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  return c;
};

const pixelStats = (canvas) => {
  const ctx = canvas.getContext("2d");
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0;
  let sum2 = 0;
  let minAlpha = 255;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += lum;
    sum2 += lum * lum;
    if (data[i + 3] < minAlpha) minAlpha = data[i + 3];
  }
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  return { width: canvas.width, height: canvas.height, mean: +mean.toFixed(2), std: +std.toFixed(2), minAlpha };
};

(async () => {
  const oursCanvas = await loadPanel(oursPath);
  const refCanvas = await loadPanel(refPath);
  const oursStats = pixelStats(oursCanvas);
  const refStats = pixelStats(refCanvas);

  if (oursStats.std < 2 || oursStats.minAlpha < 255) {
    throw new Error(`ours input failed pixel gate: ${JSON.stringify(oursStats)}`);
  }
  if (refStats.std < 2 || refStats.minAlpha < 255) {
    throw new Error(`ref input failed pixel gate: ${JSON.stringify(refStats)}`);
  }

  // Shuffle A vs B deterministically from seed
  const hashByte = createHash("sha256").update(seed).digest()[0];
  const oursIsA = (hashByte & 1) === 0;
  const panelA = oursIsA ? oursCanvas : refCanvas;
  const panelB = oursIsA ? refCanvas : oursCanvas;

  // Normalize both panels into equal-sized slots so size never leaks identity
  const slotW = 900;
  const slotH = 900;
  const pad = 28;
  const labelH = 52;
  const W = slotW * 2 + pad * 3;
  const H = labelH + slotH + pad * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#18181b";
  ctx.fillRect(0, 0, W, H);

  const drawContained = (src, dx, dy, dw, dh) => {
    ctx.fillStyle = "#27272a";
    ctx.fillRect(dx, dy, dw, dh);
    const scale = Math.min(dw / src.width, dh / src.height);
    const rw = Math.round(src.width * scale);
    const rh = Math.round(src.height * scale);
    const ox = dx + Math.round((dw - rw) / 2);
    const oy = dy + Math.round((dh - rh) / 2);
    ctx.drawImage(src, ox, oy, rw, rh);
  };

  ctx.fillStyle = "#f4f4f5";
  ctx.font = "700 32px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("A", pad + slotW / 2, labelH / 2 + 4);
  ctx.fillText("B", pad * 2 + slotW + slotW / 2, labelH / 2 + 4);

  drawContained(panelA, pad, labelH + pad / 2, slotW, slotH);
  drawContained(panelB, pad * 2 + slotW, labelH + pad / 2, slotW, slotH);

  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(dirname(keyOut), { recursive: true });
  writeFileSync(out, canvas.toBuffer("image/png"));

  const key = {
    seed,
    A: oursIsA ? "ours" : "ref",
    B: oursIsA ? "ref" : "ours",
    ours: oursPath,
    ref: refPath,
    stats: { ours: oursStats, ref: refStats },
  };
  writeFileSync(keyOut, JSON.stringify(key, null, 2) + "\n");
  console.log(`blind sheet written: ${out}`);
  console.log(`blind key written:   ${keyOut}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
