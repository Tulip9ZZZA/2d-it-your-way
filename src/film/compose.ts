// FILM COMPOSITOR — spec + frame → deterministic draw-command list.
// Adapter-independent: the same commands execute on any RendererAdapter
// (D-017). Pure function of (normalizedSpec, frame).
//
// Frame model (D-016): art state samples at floor(frame/step) so
// characters animate on twos; the CAMERA evaluates at full rate.
import type { Cmd, FrameCmds, Seg } from "../render/adapter.js";
import type { LayerElement, NormalizedSpec } from "../spec/schema.js";
import { cameraAt, type CamState } from "../camera/camera2d.js";
import { EASINGS, Rng } from "../core/easing.js";
import { contactShadow } from "../shadow/shadow2d.js";
import type { StyleTokens } from "../style/packs.js";
import { laneAt } from "../stage/lanes.js";
import { drawCharacter, type CharCtx } from "./characters.js";

export interface FrameState {
  cam: CamState;
  artFrame: number;
}

export const frameState = (spec: NormalizedSpec, frame: number): FrameState => {
  const artFrame = frame - (frame % spec.film.step);
  const subjectX: Record<string, number> = {};
  for (const c of spec.characters) subjectX[c.id] = charXAt(spec, c.id, artFrame);
  const cam = cameraAt(spec.camera, spec.film.durationFrames)(frame, subjectX);
  return { cam, artFrame };
};

/** character x on stage at an art frame (walk/run travel toward toX) */
export const charXAt = (spec: NormalizedSpec, charId: string, artFrame: number): number => {
  const c = spec.characters.find((x) => x.id === charId);
  if (!c) return 0.5;
  let x = c.x;
  const acts = spec.actions
    .filter((a) => a.char === charId && a.action !== "idle")
    .sort((a, b) => a.from - b.from);
  for (const a of acts) {
    if (a.toX === undefined) continue;
    if (artFrame >= a.to) {
      // finished move: destination inherited by later actions (position continuity)
      x = a.toX;
    } else if (artFrame >= a.from) {
      const u = (artFrame - a.from) / Math.max(1, a.to - a.from);
      x = x + (a.toX - x) * EASINGS["steepOut"]!(u);
    }
  }
  return x;
};

// ---------- low-level helpers ----------

const stroke = (segs: Seg[], color: string, widthPx: number, cmds: Cmd[]): void => {
  cmds.push({ op: "strokeStyle", c: color });
  cmds.push({ op: "lineWidth", w: widthPx });
  cmds.push({ op: "cap", c: "round" });
  cmds.push({ op: "join", j: "round" });
  cmds.push({ op: "path", segs });
  cmds.push({ op: "stroke" });
};

const fillPath = (segs: Seg[], color: string, cmds: Cmd[]): void => {
  cmds.push({ op: "fillStyle", c: color });
  cmds.push({ op: "path", segs });
  cmds.push({ op: "fill" });
};

const rectSegs = (cx: number, cy: number, w: number, h: number): Seg[] => [
  ["M", cx - w / 2, cy - h / 2],
  ["L", cx + w / 2, cy - h / 2],
  ["L", cx + w / 2, cy + h / 2],
  ["L", cx - w / 2, cy + h / 2],
  ["Z"],
];

const mixHex = (a: string, b: string, u: number): string => {
  const pa = a.replace("#", "");
  const pb = b.replace("#", "");
  const ch = (s: string, i: number) =>
    parseInt(s.length === 3 ? s[i]! + s[i]! : s.slice(i * 2, i * 2 + 2), 16);
  const m = (i: number) => Math.round(ch(pa, i) + (ch(pb, i) - ch(pa, i)) * u);
  return `#${[0, 1, 2].map((i) => m(i).toString(16).padStart(2, "0")).join("")}`;
};

/** camera matrix in PIXEL space: zoom about the anchor + roll about the
 * frame center. World geometry is emitted in px, so lineWidths stay px. */
export const cameraMatrix = (
  cam: CamState,
  w: number,
  h: number,
): [number, number, number, number, number, number] => {
  const z = cam.zoom;
  const cos = Math.cos(cam.roll);
  const sin = Math.sin(cam.roll);
  const a = z * cos;
  const b = z * sin;
  const c = -z * sin;
  const d = z * cos;
  const e = w / 2 - (a * cam.x * w + c * cam.y * h);
  const f = h / 2 - (b * cam.x * w + d * cam.y * h);
  return [a, b, c, d, e, f];
};

// ---------- sections ----------

const drawBackdrop = (spec: NormalizedSpec, cmds: Cmd[]): void => {
  const bd = spec.stage.backdrop;
  const { width: w, height: h } = spec.film;
  if (bd.type === "gradient") {
    const top = bd.top ?? "#efe9dc";
    const bottom = bd.bottom ?? "#e2dbcb";
    // base coat first — no transparent gaps can ever show through
    cmds.push({ op: "fillStyle", c: top });
    cmds.push({ op: "rect", x: 0, y: 0, w, h });
    const bands = 24;
    for (let i = 0; i < bands; i++) {
      const y0 = Math.floor((i / bands) * h);
      const y1 = Math.floor(((i + 1) / bands) * h); // exact boundary, no gaps
      cmds.push({ op: "fillStyle", c: mixHex(top, bottom, i / (bands - 1)) });
      cmds.push({ op: "rect", x: 0, y: y0, w, h: y1 - y0 });
    }
  } else {
    cmds.push({ op: "fillStyle", c: bd.color ?? "#f4efe6" });
    cmds.push({ op: "rect", x: 0, y: 0, w, h });
  }
  // pre-baked paper grain: deterministic dots, identical every frame (S14)
  const grain = bd.paperGrain ?? 0;
  if (grain > 0) {
    const rng = new Rng(`grain:${w}x${h}`);
    const n = Math.floor(1400 * grain);
    cmds.push({ op: "save" });
    for (let i = 0; i < n; i++) {
      const x = rng.next() * w;
      const y = rng.next() * h;
      const a = 0.03 + rng.next() * 0.05 * grain;
      cmds.push({ op: "alpha", a });
      cmds.push({ op: "fillStyle", c: rng.next() < 0.5 ? "#1c1917" : "#ffffff" });
      cmds.push({ op: "rect", x, y, w: 1.6, h: 1.6 });
    }
    cmds.push({ op: "restore" });
  }
};

const drawElement = (
  e: LayerElement,
  cmds: Cmd[],
  inkColor: string,
  aspect = 16 / 9,
  dims?: { w: number; h: number },
): void => {
  // world space is PIXELS: convert normalized stage fractions here so every
  // stroke width stays in px under the camera transform
  const W = dims?.w ?? 1;
  const H = dims?.h ?? 1;
  const x = e.x * W;
  const y = e.y * H;
  switch (e.type) {
    case "rect":
    case "slab":
    case "sign": {
      const w = (e.w ?? 0.2) * W;
      const h = (e.h ?? 0.1) * H;
      if (e.color) fillPath(rectSegs(x, y, w, h), e.color, cmds);
      if (e.ink !== false && e.type === "sign") stroke(rectSegs(x, y, w, h), inkColor, 2.5, cmds);
      break;
    }
    case "circle": {
      const rx = ((e.w ?? 0.08) / 2) * W;
      // aspect-corrected so circles are ROUND on screen
      const ry = ((e.h ?? (e.w ?? 0.08) * aspect) / 2) * H;
      fillPath([["A", x, y, rx, ry, 0, 0, Math.PI * 2]], e.color ?? inkColor, cmds);
      break;
    }
    case "hill": {
      const w = (e.w ?? 0.5) * W;
      const h = (e.h ?? 0.12) * H;
      fillPath(
        [
          ["M", x - w / 2, y],
          ["Q", x - w / 6, y - h * 1.4, x, y - h * 0.4],
          ["Q", x + w / 6, y + h * 0.2, x + w / 2, y - h * 0.1],
          ["L", x + w / 2, y + 0.01],
          ["L", x - w / 2, y + 0.01],
          ["Z"],
        ],
        e.color ?? "#d9d2c3",
        cmds,
      );
      break;
    }
    case "stripe": {
      const w = (e.w ?? 0.3) * W;
      const h = (e.h ?? 0.012) * H;
      fillPath(rectSegs(x, y + h / 2, w, h), e.color ?? inkColor, cmds);
      break;
    }
    case "poly": {
      if (!e.pts || !e.color) break;
      const segs: Seg[] = e.pts.map((pt, i) =>
        i === 0 ? (["M", pt[0]! * W, pt[1]! * H] as Seg) : (["L", pt[0]! * W, pt[1]! * H] as Seg),
      );
      segs.push(["Z"]);
      fillPath(segs, e.color, cmds);
      break;
    }
  }
};

const drawGroundLine = (spec: NormalizedSpec, cmds: Cmd[], ink: string): void => {
  if (!spec.stage.lanes.length) return;
  const near = spec.stage.lanes.reduce((a, b) => (b.baselineY > a.baselineY ? b : a));
  const y = near.baselineY * spec.film.height;
  const span = spec.film.width * 5;
  stroke([["M", -span, y], ["L", spec.film.width + span, y]], ink, Math.max(3, spec.film.height * 0.004), cmds);
};

const drawContact = (
  s: { cx: number; cy: number; rx: number; ry: number; alpha: number },
  cmds: Cmd[],
  h: number,
): void => {
  cmds.push({ op: "save" });
  cmds.push({ op: "blur", px: Math.max(2, h * 0.008) });
  cmds.push({ op: "alpha", a: s.alpha });
  cmds.push({ op: "fillStyle", c: "#1c1917" });
  cmds.push({ op: "path", segs: [["A", s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2]] });
  cmds.push({ op: "fill" });
  cmds.push({ op: "restore" });
};

const drawProps = (spec: NormalizedSpec, cmds: Cmd[], ink: string, aspect: number): void => {
  for (const p of spec.props ?? []) {
    const lane = laneAt(spec.stage.lanes, p.lane);
    const py = (p.y ?? lane.baselineY) * spec.film.height;
    const grounded = p.y === undefined || p.y >= lane.baselineY - 1e-6;
    if (grounded) {
      const s = contactShadow({
        cx: p.x,
        baselineY: py / spec.film.height,
        widthFrac: Math.min(0.14, (p.w ?? 0.12) * 1.3),
        strength: 0.5,
        scale: lane.scale,
      });
      drawContact(s, cmds, spec.film.height);
    }
    const phFrac = (p.h ?? 0.08) * lane.scale;
    const centerYFrac =
      grounded && (p.type === "rect" || p.type === "slab" || p.type === "sign")
        ? py / spec.film.height - phFrac / 2
        : py / spec.film.height;
    drawElement(
      {
        ...p,
        x: p.x,
        y: centerYFrac,
        w: (p.w ?? 0.12) * lane.scale,
        h: phFrac,
      },
      cmds,
      ink,
      aspect,
      { w: spec.film.width, h: spec.film.height },
    );
  }
};

const drawTitles = (spec: NormalizedSpec, cmds: Cmd[], st: FrameState, style: StyleTokens): void => {
  for (const t of spec.titles ?? []) {
    if (st.artFrame < t.from || st.artFrame >= t.to) continue;
    const { width: w, height: h } = spec.film;
    const pos = t.pos ?? "lower-third";
    const size = t.size ?? "h1";
    const portrait = h > w;
    const refDim = portrait ? w : h;
    const px = size === "h1" ? refDim * 0.085 : size === "h2" ? refDim * 0.06 : refDim * 0.034;
    const fadeIn = 6; // brief ink-in; no crossfade slop
    const alpha = Math.min(1, (st.artFrame - t.from) / fadeIn);
    const yBand = portrait
      ? pos === "lower-third"
        ? 0.72
        : pos === "upper-third"
          ? 0.18
          : 0.5
      : pos === "lower-third"
        ? 0.78
        : pos === "upper-third"
          ? 0.16
          : 0.5;
    // titles live in SCREEN space (pinned), inside title-safe
    cmds.push({ op: "save" });
    cmds.push({ op: "alpha", a: alpha });
    const barW = Math.max(4, Math.round(w * 0.005));
    const barH = Math.round(px * 0.95);
    const barY = pos === "center" ? h * yBand - barH / 2 : h * yBand - barH * 0.82;
    cmds.push({ op: "fillStyle", c: style.accent });
    cmds.push({ op: "rect", x: w * 0.068, y: barY, w: barW, h: barH });
    cmds.push({
      op: "text",
      x: w * 0.084,
      y: h * yBand,
      text: t.text,
      font: `700 ${px}px Inter`,
      align: "left",
      baseline: pos === "center" ? "middle" : "alphabetic",
      color: style.titleInk,
    });
    cmds.push({ op: "restore" });
  }
};

const drawEndCard = (spec: NormalizedSpec, cmds: Cmd[], st: FrameState, style: StyleTokens): void => {
  if (!spec.brand.endCard) return;
  const tail = Math.max(24, Math.floor(spec.film.durationFrames * 0.14));
  const start = spec.film.durationFrames - tail;
  if (st.artFrame < start) return;
  const curtainFrames = Math.max(2, Math.floor(tail * 0.2));
  const curtainAlpha = Math.min(1, (st.artFrame - start) / curtainFrames);
  const { width: w, height: h } = spec.film;
  cmds.push({ op: "save" });
  cmds.push({ op: "alpha", a: curtainAlpha });
  cmds.push({ op: "fillStyle", c: style.paper });
  cmds.push({ op: "rect", x: 0, y: 0, w, h });
  cmds.push({ op: "restore" });
  // Only draw end-card text once the paper curtain is fully opaque (no character bleed)
  if (curtainAlpha < 1) return;
  const textAlpha = Math.min(1, (st.artFrame - start - curtainFrames + 1) / Math.max(1, Math.floor(tail * 0.18)));
  cmds.push({ op: "save" });
  cmds.push({ op: "alpha", a: textAlpha });
  // Brand kit framed mark (derived from 45-deg stickman view) centered above headline
  const mSz = Math.round(Math.min(w, h) * 0.13);
  const mx = w / 2 - mSz / 2;
  const my = h * 0.48 - mSz - h * 0.055;
  const ms = mSz / 100;
  const mp = (x: number, y: number): [number, number] => [mx + x * ms, my + y * ms];
  cmds.push({ op: "strokeStyle", c: style.titleInk });
  cmds.push({ op: "lineWidth", w: Math.max(2, 6.5 * ms) });
  cmds.push({ op: "join", j: "round" });
  cmds.push({ op: "cap", c: "round" });
  const [f0x, f0y] = mp(8, 8);
  const [f1x, f1y] = mp(92, 92);
  // Open-corner frame (matches refined v1.0.0-rc2 open-corner-wave brand mark)
  const [oc0x, oc0y] = mp(65, 10);
  const [oc1x, oc1y] = mp(10, 10);
  const [oc2x, oc2y] = mp(10, 90);
  const [oc3x, oc3y] = mp(90, 90);
  const [oc4x, oc4y] = mp(90, 40);
  cmds.push({ op: "lineWidth", w: Math.max(2, 5.8 * ms) });
  cmds.push({ op: "path", segs: [["M", oc0x, oc0y], ["L", oc1x, oc1y], ["L", oc2x, oc2y], ["L", oc3x, oc3y], ["L", oc4x, oc4y]] });
  cmds.push({ op: "stroke" });
  // Accent dot in open upper-right corner
  const [dcx, dcy] = mp(83, 19);
  cmds.push({ op: "fillStyle", c: style.accent });
  cmds.push({ op: "path", segs: [["A", dcx, dcy, 7 * ms, 7 * ms, 0, 0, Math.PI * 2]] });
  cmds.push({ op: "fill" });
  // Waving stickman inside frame
  const [hcx, hcy] = mp(44.5, 29);
  cmds.push({ op: "lineWidth", w: Math.max(1.5, 4.1 * ms) });
  cmds.push({ op: "path", segs: [["A", hcx, hcy, 7.8 * ms, 9.4 * ms, 0, 0, Math.PI * 2]] });
  cmds.push({ op: "stroke" });
  const [t0x, t0y] = mp(37, 41);
  const [t1x, t1y] = mp(52, 63);
  cmds.push({ op: "path", segs: [["M", t0x, t0y], ["L", t1x, t0y], ["L", t1x, t1y], ["L", t0x, t1y], ["Z"]] });
  cmds.push({ op: "stroke" });
  const [la0x, la0y] = mp(37, 44);
  const [la1x, la1y] = mp(28, 54);
  const [la2x, la2y] = mp(27, 63);
  const [ra0x, ra0y] = mp(52, 44);
  const [ra1x, ra1y] = mp(66, 40);
  const [ra2x, ra2y] = mp(73, 28);
  const [ll0x, ll0y] = mp(41, 63);
  const [ll1x, ll1y] = mp(37, 83);
  const [rl0x, rl0y] = mp(48, 63);
  const [rl1x, rl1y] = mp(53, 83);
  cmds.push({
    op: "path",
    segs: [
      ["M", la0x, la0y], ["L", la1x, la1y], ["L", la2x, la2y],
      ["M", ra0x, ra0y], ["L", ra1x, ra1y], ["L", ra2x, ra2y],
      ["M", ll0x, ll0y], ["L", ll1x, ll1y],
      ["M", rl0x, rl0y], ["L", rl1x, rl1y],
    ],
  });
  cmds.push({ op: "stroke" });
  cmds.push({
    op: "text",
    x: w / 2,
    y: h * 0.48,
    text: spec.brand.name || spec.brand.endCardText || "Made with 2D It Your Way",
    font: `700 ${Math.min(w, h) * 0.07}px Inter`,
    align: "center",
    baseline: "middle",
    color: style.titleInk,
  });
  // graphic accent rule under end-card headline
  const ruleW = Math.round(w * 0.08);
  const ruleH = Math.max(3, Math.round(h * 0.005));
  cmds.push({ op: "fillStyle", c: style.accent });
  cmds.push({ op: "rect", x: w / 2 - ruleW / 2, y: h * 0.48 + h * 0.058, w: ruleW, h: ruleH });
  if (spec.brand.logoText) {
    cmds.push({ op: "alpha", a: textAlpha * 0.76 });
    cmds.push({
      op: "text",
      x: w / 2,
      y: h * 0.48 + h * 0.094,
      text: spec.brand.logoText,
      font: `400 ${Math.min(w, h) * 0.03}px Inter`,
      align: "center",
      baseline: "middle",
      color: style.titleInk,
    });
  }
  cmds.push({ op: "restore" });
};

// ---------- main entry ----------

export const composeFrame = (spec: NormalizedSpec, frame: number, style: StyleTokens): FrameCmds => {
  const { width: w, height: h } = spec.film;
  const st = frameState(spec, frame);
  const cmds: Cmd[] = [];
  const aspect = w / h;

  drawBackdrop(spec, cmds);

  // world space: camera transform wraps layers, props, characters
  cmds.push({ op: "save" });
  cmds.push({ op: "transform", m: cameraMatrix(st.cam, w, h) });

  for (const layer of spec.stage.layers) {
    // parallax translate in px inside the camera space, lateral only
    // (2D animators slide layers sideways, never vertically)
    const dx = -(st.cam.x - 0.5) * layer.parallax * w;
    if (layer.parallax > 0) {
      cmds.push({ op: "save" });
      cmds.push({ op: "transform", m: [1, 0, 0, 1, dx, 0] });
      for (const e of layer.elements ?? []) drawElement(e, cmds, style.ink, aspect, { w, h });
      cmds.push({ op: "restore" });
    } else {
      for (const e of layer.elements ?? []) drawElement(e, cmds, style.ink, aspect, { w, h });
    }
  }

  drawGroundLine(spec, cmds, style.ink);
  drawProps(spec, cmds, style.ink, aspect);

  for (const c of spec.characters) {
    const charCtx: CharCtx = {
      spec,
      st,
      x: charXAt(spec, c.id, st.artFrame),
      ink: c.color ?? style.ink,
      paper: style.paper,
      lineWidth: style.lineWidth,
      cmds,
    };
    drawCharacter(c, charCtx);
  }

  cmds.push({ op: "restore" }); // end world space

  drawTitles(spec, cmds, st, style);
  drawEndCard(spec, cmds, st, style);

  return { w, h, cmds };
};
