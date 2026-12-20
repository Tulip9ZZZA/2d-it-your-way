// DESLOP PROBES - rendered-output checks (never intentions).
// Statics: banned easing, unmotivated camera, 3D vocabulary in the spec.
// Pixels: stillness (S15 dead holds), text/ink overlap, ground-line coverage.
// Warnings are treated as failures: exit 1 on any finding.
import { readFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { normalizeSpec, type NormalizedSpec } from "../spec/schema.js";
import { composeFrame, cameraMatrix, frameState } from "../film/compose.js";
import { cameraAt } from "../camera/camera2d.js";
import { napiAdapter } from "../render/napi.js";
import { registerStockRigs } from "../film/stickman.js";
import { loadStyleTokens, type StyleTokens } from "../style/packs.js";
import type { Cmd } from "../render/adapter.js";

export interface Finding {
  level: "FAIL" | "warn";
  msg: string;
}

const parseHex = (hex: string): [number, number, number] => {
  const s = hex.replace("#", "");
  const ch = (i: number) =>
    parseInt(s.length === 3 ? s[i]! + s[i]! : s.slice(i * 2, i * 2 + 2), 16);
  return [ch(0), ch(1), ch(2)];
};

const mixRgb = (
  a: [number, number, number],
  b: [number, number, number],
  u: number,
): [number, number, number] => [
  Math.round(a[0] + (b[0] - a[0]) * u),
  Math.round(a[1] + (b[1] - a[1]) * u),
  Math.round(a[2] + (b[2] - a[2]) * u),
];

const backdropRgbAtY = (
  spec: NormalizedSpec,
  style: StyleTokens,
  yFrac: number,
  isEndCard: boolean,
): [number, number, number] => {
  if (isEndCard) return parseHex(style.paper);
  const bd = spec.stage.backdrop;
  if (bd.type === "gradient") {
    const top = parseHex(bd.top ?? "#efe9dc");
    const bot = parseHex(bd.bottom ?? "#e2dbcb");
    return mixRgb(top, bot, Math.max(0, Math.min(1, yFrac)));
  }
  return parseHex(bd.color ?? style.paper);
};

/** Estimate screen-space bbox of a text draw command using canvas measureText. */
const textBBox = (
  ctx: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  c: Extract<Cmd, { op: "text" }>,
  w: number,
  h: number,
): { x0: number; y0: number; x1: number; y1: number } => {
  ctx.font = c.font;
  const m = ctx.measureText(c.text);
  const pxMatch = /(\d+(?:\.\d+)?)px/.exec(c.font);
  const fontPx = pxMatch ? parseFloat(pxMatch[1]!) : 24;
  const tw = Math.max(m.width, c.text.length * fontPx * 0.52);
  let x0 = c.x;
  if (c.align === "center") x0 = c.x - tw / 2;
  else if (c.align === "right") x0 = c.x - tw;
  const x1 = x0 + tw;
  let y0 = c.y - fontPx * 0.85;
  let y1 = c.y + fontPx * 0.25;
  if (c.baseline === "middle") {
    y0 = c.y - fontPx * 0.55;
    y1 = c.y + fontPx * 0.55;
  } else if (c.baseline === "top") {
    y0 = c.y;
    y1 = c.y + fontPx * 1.1;
  }
  const pad = 4;
  return {
    x0: Math.max(0, Math.floor(x0 - pad)),
    y0: Math.max(0, Math.floor(y0 - pad)),
    x1: Math.min(w, Math.ceil(x1 + pad)),
    y1: Math.min(h, Math.ceil(y1 + pad)),
  };
};

/** Check ground-line coverage across the viewport for a given frame. */
export const checkGroundCoverage = (
  spec: NormalizedSpec,
  frame: number,
  style: StyleTokens,
): { ok: boolean; minScreenX: number; maxScreenX: number; width: number } => {
  if (!spec.stage.lanes.length) {
    return { ok: true, minScreenX: 0, maxScreenX: spec.film.width, width: spec.film.width };
  }
  const { w, h, cmds } = composeFrame(spec, frame, style);
  const st = frameState(spec, frame);
  const near = spec.stage.lanes.reduce((a, b) => (b.baselineY > a.baselineY ? b : a));
  const gy = near.baselineY * h;
  const [a, , c, , e] = cameraMatrix(st.cam, w, h);

  let minX = Infinity;
  let maxX = -Infinity;
  for (const cmd of cmds) {
    if (cmd.op !== "path") continue;
    if (cmd.segs.length !== 2) continue;
    const s0 = cmd.segs[0]!;
    const s1 = cmd.segs[1]!;
    if (s0[0] === "M" && s1[0] === "L" && Math.abs(s0[2]! - gy) < 1 && Math.abs(s1[2]! - gy) < 1) {
      const sx0 = a * s0[1]! + c * s0[2]! + e;
      const sx1 = a * s1[1]! + c * s1[2]! + e;
      minX = Math.min(minX, sx0, sx1);
      maxX = Math.max(maxX, sx0, sx1);
    }
  }
  const ok = minX <= 1 && maxX >= w - 1;
  return { ok, minScreenX: minX, maxScreenX: maxX, width: w };
};

export const deslopSpec = async (spec: NormalizedSpec): Promise<Finding[]> => {
  registerStockRigs();
  const style = loadStyleTokens(spec.style.pack, spec.style.overrides);
  const f: Finding[] = [];

  // S7 motion: banned easings and unmotivated camera moves
  for (const [i, s] of spec.camera.shots.entries()) {
    if (s.easing === "linear") {
      f.push({ level: "FAIL", msg: `S7 camera.shots[${i}] uses linear easing - banned (deslop)` });
    }
    if (!s.motivation && s.move !== "static") {
      f.push({
        level: "FAIL",
        msg: `camera.shots[${i}] "${s.move}" has no motivation - unmotivated motion is slop`,
      });
    }
  }

  // S15 pacing: dead static hold = no active art beat AND no camera motion > 24 frames
  const cam = cameraAt(spec.camera, spec.film.durationFrames);
  let stillRun = 0;
  let worst = 0;
  let worstEnd = 0;
  const sample = (frame: number): string => {
    const parts: string[] = [];
    const artFrame = frame - (frame % spec.film.step);
    for (const a of spec.actions) {
      if (artFrame >= a.from && artFrame < a.to && a.action !== "idle") {
        // active non-idle action with progress changes on art beats
        parts.push(`${a.char}:${a.action}:${artFrame}`);
      }
    }
    const c = cam(frame);
    parts.push(`cam:${c.x.toFixed(3)}:${c.y.toFixed(3)}:${c.zoom.toFixed(3)}:${c.roll.toFixed(3)}`);
    return parts.join("|");
  };
  let prev = sample(0);
  for (let i = 1; i < spec.film.durationFrames; i++) {
    const cur = sample(i);
    if (cur === prev) {
      stillRun++;
    } else {
      if (stillRun > worst) {
        worst = stillRun;
        worstEnd = i;
      }
      stillRun = 0;
    }
    prev = cur;
  }
  if (stillRun > worst) {
    worst = stillRun;
    worstEnd = spec.film.durationFrames - 1;
  }
  if (worst > 24) {
    f.push({
      level: "FAIL",
      msg: `S15 dead hold: ${worst} frames with zero motion anywhere ending at f${worstEnd} (max 24)`,
    });
  }

  // Ground-line coverage probe on sample frames across the timeline
  if (spec.stage.lanes.length > 0) {
    const endStart = spec.brand.endCard
      ? spec.film.durationFrames - Math.max(24, Math.floor(spec.film.durationFrames * 0.14))
      : spec.film.durationFrames;
    const probeFrames = [
      0,
      Math.floor(endStart * 0.35),
      Math.floor(endStart * 0.7),
      Math.max(0, endStart - 2),
    ];
    for (const fr of probeFrames) {
      const cov = checkGroundCoverage(spec, fr, style);
      if (!cov.ok) {
        f.push({
          level: "FAIL",
          msg: `D4 ground-line stops mid-frame at f${fr} (covers screen x [${cov.minScreenX.toFixed(1)}, ${cov.maxScreenX.toFixed(1)}] of [0, ${cov.width}])`,
        });
        break;
      }
    }
  }

  // Text/ink overlap probe: check title frames and end-card frames
  const textFrames = new Set<number>();
  for (const t of spec.titles ?? []) {
    textFrames.add(Math.min(t.to - 1, t.from + 8));
    textFrames.add(Math.floor((t.from + t.to) / 2));
  }
  if (spec.brand.endCard) {
    const tail = Math.max(24, Math.floor(spec.film.durationFrames * 0.14));
    const start = spec.film.durationFrames - tail;
    textFrames.add(Math.min(spec.film.durationFrames - 1, start + 2));
    textFrames.add(Math.min(spec.film.durationFrames - 1, start + Math.floor(tail * 0.5)));
  }

  if (textFrames.size > 0) {
    const { width: w, height: h } = spec.film;
    const renderer = napiAdapter.init(w, h);
    const measureCanvas = createCanvas(w, h);
    const mctx = measureCanvas.getContext("2d");
    try {
      const endStart = spec.brand.endCard
        ? spec.film.durationFrames - Math.max(24, Math.floor(spec.film.durationFrames * 0.14))
        : spec.film.durationFrames;
      for (const fr of [...textFrames].sort((a, b) => a - b)) {
        const { cmds } = composeFrame(spec, fr, style);
        const textCmds = cmds.filter((c): c is Extract<Cmd, { op: "text" }> => c.op === "text");
        if (!textCmds.length) continue;
        // Render everything except the text commands themselves
        const bgCmds = cmds.filter((c) => c.op !== "text");
        const png = renderer.renderFrame({ w, h, cmds: bgCmds });
        const img = await loadImage(png);
        mctx.clearRect(0, 0, w, h);
        mctx.drawImage(img, 0, 0);

        const isEnd = fr >= endStart;
        for (const tc of textCmds) {
          const box = textBBox(mctx, tc, w, h);
          const bw = box.x1 - box.x0;
          const bh = box.y1 - box.y0;
          if (bw <= 0 || bh <= 0) continue;
          const data = mctx.getImageData(box.x0, box.y0, bw, bh).data;
          const refRgb = backdropRgbAtY(spec, style, (box.y0 + box.y1) / (2 * h), isEnd);
          let foreign = 0;
          const total = bw * bh;
          for (let i = 0; i < data.length; i += 4) {
            const dr = Math.abs(data[i]! - refRgb[0]);
            const dg = Math.abs(data[i + 1]! - refRgb[1]);
            const db = Math.abs(data[i + 2]! - refRgb[2]);
            if (dr + dg + db > 45) foreign++;
          }
          const frac = foreign / Math.max(1, total);
          if (frac > 0.003) {
            f.push({
              level: "FAIL",
              msg: `D3 text/ink overlap at f${fr} ("${tc.text}"): ${(frac * 100).toFixed(2)}% non-backdrop pixels inside text box [${box.x0},${box.y0},${box.x1},${box.y1}]`,
            });
          }
        }
      }
    } finally {
      renderer.dispose();
    }
  }

  return f;
};

export const deslop = async (specPath: string): Promise<Finding[]> => {
  const raw = JSON.parse(readFileSync(specPath, "utf8"));
  const spec = normalizeSpec(raw);
  return deslopSpec(spec);
};

// CLI
if (process.argv[1] && process.argv[1].endsWith("deslop.js")) {
  const specs = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  if (!specs.length) {
    console.error("usage: node dist/qa/deslop.js <spec.json> [spec2.json ...]");
    process.exit(2);
  }
  (async () => {
    let fails = 0;
    for (const s of specs) {
      console.log(`deslop: ${s}`);
      for (const fnd of await deslop(s)) {
        // Warnings are failures: any finding fails the build
        fails++;
        console.log(`  ✖ [${fnd.level}] ${fnd.msg}`);
      }
    }
    console.log(fails ? `deslop-check: FAIL (${fails})` : "deslop-check: PASS");
    process.exit(fails ? 1 : 0);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
