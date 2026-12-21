#!/usr/bin/env node
// Node-native 16-view showcase renderer (`npm run showcase:16view`).
// Renders the three README showcase films (Stock Ink, Sickfiber: The Nerd,
// Pastel White Stickman), compact GIFs, and a 3x3 comparison strip via
// @napi-rs/canvas + ffmpeg (zero browser, zero Python).
//
// Usage:
//   npm run showcase:16view
//   node tools/render-showcase-16view.mjs --out assets/showcase

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");

const outIdx = process.argv.indexOf("--out");
const OUT_DIR = resolve(outIdx >= 0 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : join(ROOT, "out", "showcase-16view"));
mkdirSync(OUT_DIR, { recursive: true });

for (const fontName of ["Inter-400.ttf", "Inter-700.ttf"]) {
  const fontPath = join(ROOT, "assets", "fonts", fontName);
  if (existsSync(fontPath)) GlobalFonts.registerFromPath(fontPath, "Inter");
}

const SHEET_DATA = JSON.parse(
  readFileSync(join(ROOT, "presets", "characters", "stickman-base", "views.json"), "utf8"),
);

const W = 1280, H = 720, FPS = 24, STEP = 2, TOTAL_FRAMES = 240;
const BASELINE_Y = 0.84;
const CHAR_HEIGHT_FRAC = 0.50;
const TWO_PI = Math.PI * 2;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");

// --- v1.0.0-rc1 core/easing.ts ---
const bezier = (x1, y1, x2, y2) => {
  const axis = (t, a, b) => {
    const v = 1 - t;
    return 3 * v * v * t * a + 3 * v * t * t * b + t * t * t;
  };
  return (u) => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (axis(mid, x1, x2) < u) lo = mid; else hi = mid;
    }
    return axis((lo + hi) / 2, y1, y2);
  };
};
const EASINGS = {
  steepOut: bezier(0.16, 1, 0.3, 1),
  smoothInOut: bezier(0.45, 0, 0.25, 1),
  snapIn: bezier(0.8, 0, 1, 1),
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, u) => a + (b - a) * u;

const hashSeed = (s) => {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
};
class Rng {
  constructor(seed) { this.s = (typeof seed === 'number' ? seed >>> 0 : hashSeed(seed)) || 0x9e3779b9; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

// --- v1.0.0-rc1 rig/ik2.ts ---
const addV = (a, b) => [a[0] + b[0], a[1] + b[1]];
const subV = (a, b) => [a[0] - b[0], a[1] - b[1]];
const scaleV = (v, k) => [v[0] * k, v[1] * k];
const lenV = (v) => Math.hypot(v[0], v[1]);
const rotV = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

const solveIk2 = (root, target, L1, L2, bend = 1) => {
  const dVec = subV(target, root);
  const d = lenV(dVec);
  const dir = d > 1e-9 ? [dVec[0] / d, dVec[1] / d] : [1, 0];
  if (d < 1e-9) {
    const fold = (bend === 1 ? -1 : 1) * (Math.PI / 2);
    return { joints: [root, addV(root, rotV([L1, 0], fold)), root] };
  }
  if (d >= L1 + L2 - 1e-9) {
    return { joints: [root, addV(root, scaleV(dir, L1)), addV(root, scaleV(dir, L1 + L2))] };
  }
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a)) * bend;
  const mid = addV(addV(root, scaleV(dir, a)), [-dir[1] * h, dir[0] * h]);
  return { joints: [root, mid, target] };
};

// --- v1.0.0-rc1 rig/stickman.ts (16-view views.json exact) ---
const VIEW_BY_YAW = new Map(SHEET_DATA.views.map((v) => [v.yaw, v]));
const YAW_KEYS = SHEET_DATA.views.map((v) => v.yaw).sort((a, b) => a - b);
const SHEET = {
  totalHeight: SHEET_DATA.totalHeight, headHeight: SHEET_DATA.headHeight,
  headCenterY: 200, headRy: 19.5, headRx: 14.8,
  neckBottomY: 170, neckTopY: 181.5, shoulderY: 163, shoulderX: 17.5,
  elbowY: 128, wristY: 98, handY: 91.5, hipY: 90, hipX: 9.5,
  kneeY: 46, ankleY: 6, limbStroke: 4.6, footLength: 11.4,
};
const BONES = { spine: 73, upperArm: 35, forearm: 30, thigh: 44, shin: 40 };

const snapYaw = (yawDeg) => {
  const norm = ((yawDeg % 360) + 360) % 360;
  let best = YAW_KEYS[0], bestD = 360;
  for (const k of YAW_KEYS) {
    const d = Math.min(Math.abs(norm - k), 360 - Math.abs(norm - k));
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
};

const buildRig = ({ yaw, pose, heightPx, facing = 1 }) => {
  const snapped = snapYaw(yaw);
  const sv = VIEW_BY_YAW.get(snapped);
  const scale = heightPx / SHEET.totalHeight;
  const facingDir = snapped > 180 ? -1 : snapped > 0 && snapped < 180 ? 1 : facing;
  const F = (x) => x * facingDir;
  const farSide = sv.drawOrder.indexOf('left-arm') < sv.drawOrder.indexOf('right-arm') ? 'L' : 'R';

  const crouchDrop = pose.crouch * 52;
  const hipMid = [F(pose.sway), SHEET.hipY + pose.rootLift - crouchDrop];
  const spineVec = rotV([0, BONES.spine], pose.lean);
  const shoulderMid = addV(hipMid, [F(spineVec[0]), spineVec[1]]);

  const shL = [shoulderMid[0] + sv['left-arm'].shoulder[0], shoulderMid[1]];
  const shR = [shoulderMid[0] + sv['right-arm'].shoulder[0], shoulderMid[1]];
  const hiL = [hipMid[0] + sv['left-leg'].hip[0], hipMid[1]];
  const hiR = [hipMid[0] + sv['right-leg'].hip[0], hipMid[1]];

  const headC = [
    shoulderMid[0] + sv.head.cx + F(pose.headYaw * 6 + pose.lean * 22 + pose.headNod * 5),
    shoulderMid[1] + (sv.head.cy - SHEET.shoulderY) - pose.headNod * 3 - pose.crouch * 4,
  ];
  const neck = [shoulderMid[0] + (sv.neck.x + sv.neck.w / 2), shoulderMid[1] + (sv.neck.yTop - SHEET.shoulderY)];

  const solveArm = (side, sh, base, limb, target) => {
    if (target) {
      const tx = snapped === 0 && side === 'R' ? -Math.abs(target[0]) : F(target[0]);
      const t = [tx, target[1]];
      const bend = side === 'L' ? (facingDir === 1 ? 1 : -1) : facingDir;
      const sol = solveIk2([sh[0], -sh[1]], [t[0], -t[1]], BONES.upperArm, BONES.forearm, bend);
      return { elbow: [sol.joints[1][0], -sol.joints[1][1]], wrist: [sol.joints[2][0], -sol.joints[2][1]] };
    }
    const uRest = [base.elbow[0] - base.shoulder[0], base.elbow[1] - base.shoulder[1]];
    const fRest = [base.wrist[0] - base.elbow[0], base.wrist[1] - base.elbow[1]];
    const swing = limb.pitch * facingDir;
    const elbow = addV(sh, rotV(uRest, swing));
    const wrist = addV(elbow, rotV(fRest, swing - limb.bend * facingDir));
    return { elbow, wrist };
  };
  const armL = solveArm('L', shL, sv['left-arm'], pose.armL, pose.handTargetL);
  const armR = solveArm('R', shR, sv['right-arm'], pose.armR, pose.handTargetR);

  const solveLeg = (hi, base, limb, foot, ankleTarget) => {
    let knee, ankle;
    if (ankleTarget) {
      const t = [F(ankleTarget[0]), ankleTarget[1]];
      const bend = facingDir === 1 ? -1 : 1;
      const sol = solveIk2([hi[0], -hi[1]], [t[0], -t[1]], BONES.thigh, BONES.shin, bend);
      knee = [sol.joints[1][0], -sol.joints[1][1]];
      ankle = [sol.joints[2][0], -sol.joints[2][1]];
    } else {
      const tRest = [base.knee[0] - base.hip[0], base.knee[1] - base.hip[1]];
      const sRest = [base.ankle[0] - base.knee[0], base.ankle[1] - base.knee[1]];
      const swing = limb.pitch * facingDir;
      knee = addV(hi, rotV(tRest, swing));
      ankle = addV(knee, rotV(sRest, swing - limb.bend * facingDir));
    }
    return { knee, ankle };
  };
  const legL = solveLeg(hiL, sv['left-leg'], pose.legL, pose.footL, pose.ankleTargetL);
  const legR = solveLeg(hiR, sv['right-leg'], pose.legR, pose.footR, pose.ankleTargetR);

  return {
    joints: {
      hipMid, hipL: hiL, hipR: hiR, shoulderMid, shoulderL: shL, shoulderR: shR,
      elbowL: armL.elbow, elbowR: armR.elbow, wristL: armL.wrist, wristR: armR.wrist,
      headC, kneeL: legL.knee, kneeR: legR.knee, ankleL: legL.ankle, ankleR: legR.ankle, neck,
    },
    yaw: snapped, sheetView: sv, farSide, scale, facingDir,
  };
};

// --- v1.0.0-rc1 film/actions.ts ---
const basePose = () => ({
  rootLift: 0, sway: 0, lean: 0, headNod: 0, headYaw: 0,
  armL: { pitch: 0, bend: 0.12 }, armR: { pitch: 0, bend: 0.12 },
  legL: { pitch: 0, bend: 0 }, legR: { pitch: 0, bend: 0 },
  footL: 0, footR: 0, crouch: 0,
});
const GROUND_Y = 6, SHOULDER_Y = 163;
const gait = (frame, cycle, stride, armSwing, bobAmp, lean, travelSheetUnits) => {
  const rawPhase = travelSheetUnits !== undefined ? (Math.abs(travelSheetUnits) / stride) * Math.PI : (frame / cycle) * TWO_PI;
  const p = ((rawPhase % TWO_PI) + TWO_PI) % TWO_PI;
  const s = basePose();
  const half = stride / 2;
  const anklePath = (phase) => {
    const ph = ((phase % TWO_PI) + TWO_PI) % TWO_PI;
    if (ph < Math.PI) return [half - (ph / Math.PI) * stride, GROUND_Y];
    const k = (ph - Math.PI) / Math.PI;
    return [-half + stride * k, GROUND_Y + 9.5 * Math.sin(k * Math.PI)];
  };
  s.ankleTargetL = anklePath(p);
  s.ankleTargetR = anklePath(p + Math.PI);
  s.armL = { pitch: -armSwing * Math.sin(p), bend: 0.22 + 0.12 * Math.sin(p) };
  s.armR = { pitch: armSwing * Math.sin(p), bend: 0.22 - 0.12 * Math.sin(p) };
  s.rootLift = bobAmp * (0.5 - 0.5 * Math.cos(p * 2)) - 4.2;
  s.sway = 1.0 * Math.sin(p);
  s.lean = lean;
  s.headNod = 0.06 * Math.sin(p * 2);
  return s;
};
const POSES = {
  idle: (frame) => {
    const t = frame / 24, s = basePose();
    s.rootLift = 1.15 * Math.sin(t * 1.75);
    s.sway = 0.55 * Math.sin(t * 0.55);
    s.headNod = 0.05 * Math.sin(t * 0.9);
    return s;
  },
  turn: (frame) => {
    const t = frame / 24, s = basePose();
    s.rootLift = 0.8 * Math.sin(t * 2.2);
    return s;
  },
  wave: (frame, u) => {
    const s = basePose();
    const raise = Math.min(1, u / 0.25);
    const flutter = Math.max(0, Math.min(1, (u - 0.2) / 0.6));
    const settle = Math.max(0, (u - 0.85) / 0.15);
    const lift = raise * (1 - settle * 0.9);
    s.headYaw = 0.12 * lift;
    s.armR.bend = 0.2;
    s.handTargetR = [36 + 5 * Math.sin(frame * 0.75) * flutter, SHOULDER_Y + 46 * lift + 6 * (1 - lift)];
    s.armL = { pitch: 0.1, bend: 0.2 };
    s.lean = -0.02 * lift;
    return s;
  },
  walk: (frame, _u, travel) => gait(frame, 48, 26, 0.38, 2.4, 0.055, travel),
  run: (frame, _u, travel) => gait(frame, 28, 36, 0.62, 5.2, 0.16, travel),
  jump: (_f, u) => {
    const s = basePose();
    if (u < 0.25) {
      const k = u / 0.25;
      s.crouch = 0.44 * k; s.lean = 0.12 * k;
      s.armL = { pitch: 0.42 * k, bend: 0.45 * k + 0.15 };
      s.armR = { pitch: -0.42 * k, bend: 0.45 * k + 0.15 };
      s.ankleTargetL = [2, GROUND_Y]; s.ankleTargetR = [-2, GROUND_Y];
    } else if (u < 0.75) {
      const k = (u - 0.25) / 0.5, air = Math.sin(k * Math.PI);
      s.rootLift = 58 * air;
      s.legL = { pitch: 0.48 * air, bend: 1.38 * air };
      s.legR = { pitch: 0.22 * air, bend: 1.48 * air };
      s.armL = { pitch: -0.58 * air, bend: 0.95 * air + 0.15 };
      s.armR = { pitch: 0.58 * air, bend: 0.95 * air + 0.15 };
      s.lean = 0.05 * air;
    } else {
      const k = (u - 0.75) / 0.25, abs = Math.sin(k * Math.PI);
      s.crouch = 0.34 * abs; s.lean = 0.1 * abs;
      s.ankleTargetL = [3, GROUND_Y]; s.ankleTargetR = [-3, GROUND_Y];
      s.armL = { pitch: 0.35 * abs, bend: 0.45 * abs + 0.15 };
      s.armR = { pitch: -0.35 * abs, bend: 0.45 * abs + 0.15 };
    }
    return s;
  },
};

// --- Shared 240-frame (10s @ 24fps) seamless loop timeline ---
const ACTIONS = [
  { action: 'walk', from: 0,   to: 52,  startX: 0.22, toX: 0.50, yaw: 90 },
  { action: 'wave', from: 52,  to: 82,  startX: 0.50, toX: 0.50, yaw: 45 },
  { action: 'jump', from: 82,  to: 114, startX: 0.50, toX: 0.50, yaw: 90 },
  { action: 'run',  from: 114, to: 146, startX: 0.50, toX: 0.78, yaw: 90 },
  { action: 'turn', from: 146, to: 184, startX: 0.78, toX: 0.78, yaw: 90, toYaw: 450 },
  { action: 'run',  from: 184, to: 224, startX: 0.78, toX: 0.22, yaw: 270 },
  { action: 'turn', from: 224, to: 240, startX: 0.22, toX: 0.22, yaw: 270, toYaw: 90 },
];

function charStateAt(artFrame) {
  const act = ACTIONS.find((a) => artFrame >= a.from && artFrame < a.to) || ACTIONS[0];
  const u = clamp01((artFrame - act.from) / Math.max(1, act.to - act.from));
  const x = act.startX === act.toX ? act.startX : lerp(act.startX, act.toX, EASINGS.steepOut(u));
  const yaw = act.toYaw !== undefined ? snapYaw(lerp(act.yaw, act.toYaw, EASINGS.smoothInOut(u))) : act.yaw;
  const heightPx = CHAR_HEIGHT_FRAC * H;
  const scale = heightPx / SHEET.totalHeight;
  let travelSheetUnits;
  if ((act.action === 'walk' || act.action === 'run') && act.startX !== act.toX) {
    travelSheetUnits = (Math.abs(x - act.startX) * W) / scale;
  }
  const pose = POSES[act.action](artFrame - act.from, u, travelSheetUnits);
  const rig = buildRig({ yaw, pose, heightPx: SHEET.totalHeight, facing: yaw > 180 ? -1 : 1 });
  return { x, act, u, pose, rig, scale };
}

function cameraStateAt(frame) {
  const segs = [
    { from: 0,   to: 52,  x0: 0.32, x1: 0.50, y0: 0.50, y1: 0.50, z0: 1.00, z1: 1.08, r0: 0,    r1: 0,    ease: 'smoothInOut' },
    { from: 52,  to: 82,  x0: 0.50, x1: 0.50, y0: 0.50, y1: 0.56, z0: 1.08, z1: 1.50, r0: 0,    r1: 0,    ease: 'steepOut' },
    { from: 82,  to: 114, x0: 0.50, x1: 0.50, y0: 0.56, y1: 0.45, z0: 1.50, z1: 1.02, r0: 0,    r1: -2.2, ease: 'smoothInOut' },
    { from: 114, to: 146, x0: 0.50, x1: 0.76, y0: 0.45, y1: 0.52, z0: 1.02, z1: 1.28, r0: -2.2, r1: 2.0,  ease: 'steepOut' },
    { from: 146, to: 184, x0: 0.76, x1: 0.78, y0: 0.52, y1: 0.56, z0: 1.28, z1: 1.58, r0: 2.0,  r1: 0.4,  ease: 'smoothInOut' },
    { from: 184, to: 224, x0: 0.78, x1: 0.32, y0: 0.56, y1: 0.50, z0: 1.58, z1: 1.00, r0: 0.4,  r1: -1.4, ease: 'steepOut' },
    { from: 224, to: 240, x0: 0.32, x1: 0.32, y0: 0.50, y1: 0.50, z0: 1.00, z1: 1.00, r0: -1.4, r1: 0,    ease: 'smoothInOut' },
  ];
  const s = segs.find((g) => frame >= g.from && frame < g.to) || segs[0];
  const u = clamp01((frame - s.from) / Math.max(1, s.to - s.from));
  const e = EASINGS[s.ease](u);
  let x = lerp(s.x0, s.x1, e), y = lerp(s.y0, s.y1, e);
  const zoom = Math.exp(lerp(Math.log(s.z0), Math.log(s.z1), e));
  const roll = (lerp(s.r0, s.r1, e) * Math.PI) / 180;
  if (frame >= 146 && frame < 184) {
    const env = Math.sin(u * Math.PI);
    x += Math.sin(frame * 0.85) * 0.0025 * env;
    y += Math.cos(frame * 1.05) * 0.002 * env;
  }
  return { x, y, zoom, roll };
}

function applyCameraTransform(cam) {
  const z = cam.zoom, cos = Math.cos(cam.roll), sin = Math.sin(cam.roll);
  const a = z * cos, b = z * sin, c = -z * sin, d = z * cos;
  const e = W / 2 - (a * cam.x * W + c * cam.y * H);
  const f = H / 2 - (b * cam.x * W + d * cam.y * H);
  ctx.transform(a, b, c, d, e, f);
}

// SVG path parser (M, L, Q, C, Z) -> Canvas2D
function traceSvgPath(d, mapPt) {
  const tokens = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) || [];
  ctx.beginPath();
  let i = 0;
  const pt = () => {
    const x = Number(tokens[i++]);
    const ySvg = Number(tokens[i++]);
    return mapPt(x, SHEET.totalHeight - ySvg);
  };
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M') { const p = pt(); ctx.moveTo(p[0], p[1]); }
    else if (cmd === 'L') { const p = pt(); ctx.lineTo(p[0], p[1]); }
    else if (cmd === 'Q') { const p1 = pt(), p2 = pt(); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); }
    else if (cmd === 'C') { const p1 = pt(), p2 = pt(), p3 = pt(); ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]); }
    else if (cmd === 'Z') { ctx.closePath(); }
  }
}

const GRAIN_DOTS = (() => {
  const rng = new Rng('grain:1280x720');
  const arr = [];
  for (let i = 0; i < 420; i++) arr.push({ x: rng.next() * W, y: rng.next() * H, a: 0.03 + rng.next() * 0.04, dark: rng.next() < 0.5 });
  return arr;
})();

function drawHill(cx, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y);
  ctx.quadraticCurveTo(cx - w / 6, y - h * 1.4, cx, y - h * 0.4);
  ctx.quadraticCurveTo(cx + w / 6, y + h * 0.2, cx + w / 2, y - h * 0.1);
  ctx.lineTo(cx + w / 2, y + 40);
  ctx.lineTo(cx - w / 2, y + 40);
  ctx.closePath();
  ctx.fill();
}

function drawStage(styleId, cam) {
  const groundY = BASELINE_Y * H;
  if (styleId === 'stock') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f7f2e8'); g.addColorStop(1, '#ebe4d5');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (styleId === 'nerd') {
    ctx.fillStyle = '#F7F3EA'; ctx.fillRect(0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#BAE6FD'); g.addColorStop(0.35, '#DDD6FE');
    g.addColorStop(0.70, '#FBCFE8'); g.addColorStop(1, '#FDE68A');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (styleId === 'stock' || styleId === 'nerd') {
    for (const d of GRAIN_DOTS) {
      ctx.globalAlpha = d.a; ctx.fillStyle = d.dark ? '#1c1917' : '#ffffff';
      ctx.fillRect(d.x, d.y, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
  }

  ctx.save();
  applyCameraTransform(cam);
  const parallaxLayer = (factor, drawFn) => {
    ctx.save();
    ctx.transform(1, 0, 0, 1, -(cam.x - 0.5) * factor * W, 0);
    drawFn();
    ctx.restore();
  };

  if (styleId === 'stock') {
    parallaxLayer(0.10, () => {
      ctx.fillStyle = '#e05d38';
      ctx.beginPath(); ctx.arc(0.84 * W, 0.22 * H, 46, 0, TWO_PI); ctx.fill();
    });
    parallaxLayer(0.24, () => {
      drawHill(0.26 * W, groundY, 0.90 * W, 0.17 * H, '#e5ddcc');
      drawHill(0.88 * W, groundY, 0.78 * W, 0.13 * H, '#dfd6c4');
    });
    parallaxLayer(0.52, () => {
      drawHill(0.56 * W, groundY, 0.85 * W, 0.11 * H, '#d7cebb');
    });
    ctx.fillStyle = '#ede7da'; ctx.fillRect(-W * 2, groundY, W * 5, H * 2);
    ctx.strokeStyle = '#171513'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-W * 2, groundY); ctx.lineTo(W * 3, groundY); ctx.stroke();
    ctx.fillStyle = '#cfc5b0';
    ctx.fillRect(0.26 * W, groundY + 26, 150, 5);
    ctx.fillRect(0.64 * W, groundY + 44, 120, 5);
  } else if (styleId === 'nerd') {
    parallaxLayer(0.12, () => {
      ctx.fillStyle = '#F4C430'; ctx.strokeStyle = '#141111'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0.84 * W, 0.21 * H, 40, 0, TWO_PI); ctx.fill(); ctx.stroke();
    });
    parallaxLayer(0.26, () => {
      const bldgs = [[0.10, 0.20, 0.34, '#E8DFCF'], [0.36, 0.18, 0.26, '#DFD5C3'], [0.64, 0.22, 0.36, '#E8DFCF'], [0.92, 0.18, 0.28, '#DFD5C3']];
      for (const [bx, bw, bh, col] of bldgs) {
        ctx.fillStyle = col; ctx.strokeStyle = '#B8B0A2'; ctx.lineWidth = 2;
        ctx.fillRect((bx - bw / 2) * W, groundY - bh * H, bw * W, bh * H);
        ctx.strokeRect((bx - bw / 2) * W, groundY - bh * H, bw * W, bh * H);
      }
    });

    ctx.fillStyle = '#EAE2D2'; ctx.fillRect(-W * 2, groundY, W * 5, H * 2);
    ctx.strokeStyle = '#141111'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-W * 2, groundY); ctx.lineTo(W * 3, groundY); ctx.stroke();
  } else {
    parallaxLayer(0.14, () => {
      const orbs = [[0.14, 0.24, 74, 'rgba(255,255,255,0.44)'], [0.44, 0.18, 52, 'rgba(254,240,138,0.48)'], [0.78, 0.22, 86, 'rgba(186,230,253,0.48)'], [0.95, 0.34, 62, 'rgba(251,207,232,0.48)']];
      for (const [ox, oy, r, col] of orbs) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ox * W, oy * H, r, 0, TWO_PI); ctx.fill();
      }
    });
    parallaxLayer(0.28, () => {
      drawHill(0.28 * W, groundY, 0.92 * W, 0.18 * H, 'rgba(196,181,253,0.45)');
      drawHill(0.86 * W, groundY, 0.80 * W, 0.14 * H, 'rgba(147,197,253,0.42)');
    });
    parallaxLayer(0.55, () => {
      drawHill(0.56 * W, groundY, 0.84 * W, 0.11 * H, 'rgba(249,168,212,0.42)');
    });
    const fg = ctx.createLinearGradient(0, groundY, W, H);
    fg.addColorStop(0, '#E0F2FE'); fg.addColorStop(0.5, '#FCE7F3'); fg.addColorStop(1, '#FEF3C7');
    ctx.fillStyle = fg; ctx.fillRect(-W * 2, groundY, W * 5, H * 2);
    ctx.strokeStyle = '#141111'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(-W * 2, groundY); ctx.lineTo(W * 3, groundY); ctx.stroke();
  }
}

function drawContactShadow(cxPx, groundY, widthPx, liftSheetUnits) {
  const airFade = clamp01(1 - Math.max(0, liftSheetUnits) / 90);
  const rx = (widthPx * 0.5) * (0.65 + 0.35 * airFade);
  const ry = rx * 0.25;
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.globalAlpha = 0.28 * airFade;
  ctx.fillStyle = '#1c1917';
  ctx.beginPath(); ctx.ellipse(cxPx, groundY, rx, ry, 0, 0, TWO_PI); ctx.fill();
  ctx.restore();
}

// =========================================================================
// STYLE 1: EXACT v1.0.0-rc1 STICKMAN_BASE from presets/characters/stickman-base/views.json
// Every Bezier torso, V-collar, asymmetric chest tag, back spine, neck rect,
// head ellipse, joint dots, hand ellipses + thumbs, and shoe silhouettes!
// =========================================================================
function drawStockStickmanV1(cs) {
  const { x, rig, scale, pose } = cs;
  const sv = rig.sheetView, J = rig.joints;
  const groundY = BASELINE_Y * H, cx = x * W;
  const P = (j) => [cx + j[0] * scale, groundY - j[1] * scale];
  const sw = (sheetW) => Math.max(1.5, sheetW * scale);
  const ink = '#171513', paper = '#FFFFFF';

  drawContactShadow(cx, groundY, 0.085 * W, pose.rootLift);

  const hipDx = J.hipMid[0], hipDy = J.hipMid[1] - SHEET.hipY;
  const shDx = J.shoulderMid[0], shDy = J.shoulderMid[1] - SHEET.shoulderY;
  const torsoMap = (ux, yUp) => {
    const t = clamp01((yUp - SHEET.hipY) / (SHEET.shoulderY - SHEET.hipY));
    return P([ux + hipDx * (1 - t) + shDx * t, yUp + hipDy * (1 - t) + shDy * t]);
  };

  for (const partName of sv.drawOrder) {
    if (partName === 'torso') {
      traceSvgPath(sv.torso.d, torsoMap);
      ctx.fillStyle = paper; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = sw(sv.torso.sw); ctx.lineJoin = 'round'; ctx.stroke();
      if (sv.torso.collar) {
        ctx.strokeStyle = ink; ctx.lineWidth = sw(sv.torso.collar.sw); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        sv.torso.collar.pts.forEach(([ux, uy], idx) => {
          const p = torsoMap(ux, uy);
          if (idx === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        });
        ctx.stroke();
      }
      if (sv.torso.chestTag) {
        const tg = sv.torso.chestTag;
        const pts = [
          torsoMap(tg.x, tg.yBottom + tg.h), torsoMap(tg.x + tg.w, tg.yBottom + tg.h),
          torsoMap(tg.x + tg.w, tg.yBottom), torsoMap(tg.x, tg.yBottom),
        ];
        ctx.fillStyle = ink; ctx.beginPath();
        pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
        ctx.closePath(); ctx.fill();
      }
      if (sv.torso.backSpine) {
        const bs = sv.torso.backSpine;
        const a = torsoMap(bs.x1, bs.y1), b = torsoMap(bs.x2, bs.y2);
        ctx.strokeStyle = ink; ctx.lineWidth = sw(bs.sw); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    } else if (partName === 'neck') {
      const nk = sv.neck;
      const pts = [
        torsoMap(nk.x, nk.yTop), torsoMap(nk.x + nk.w, nk.yTop),
        torsoMap(nk.x + nk.w, nk.yBottom), torsoMap(nk.x, nk.yBottom),
      ];
      ctx.beginPath();
      pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
      ctx.closePath();
      ctx.fillStyle = paper; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = sw(nk.sw); ctx.stroke();
    } else if (partName === 'head') {
      const c2 = P(J.headC);
      ctx.beginPath(); ctx.ellipse(c2[0], c2[1], sv.head.rx * scale, sv.head.ry * scale, 0, 0, TWO_PI);
      ctx.fillStyle = paper; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = sw(sv.head.sw); ctx.stroke();
    } else if (partName === 'left-arm' || partName === 'right-arm') {
      const isL = partName === 'left-arm', base = sv[partName];
      const sh = P(isL ? J.shoulderL : J.shoulderR);
      const el = P(isL ? J.elbowL : J.elbowR);
      const wr = P(isL ? J.wristL : J.wristR);
      ctx.strokeStyle = ink; ctx.lineWidth = sw(base.limbSw); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(el[0], el[1]); ctx.lineTo(wr[0], wr[1]); ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(sh[0], sh[1], base.shoulderR * scale, 0, TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.arc(el[0], el[1], base.elbowR * scale, 0, TWO_PI); ctx.fill();
      const wJ = isL ? J.wristL : J.wristR;
      const hc = P([wJ[0] + (base.hand.cx - base.wrist[0]), wJ[1] + (base.hand.cy - base.wrist[1])]);
      ctx.beginPath(); ctx.ellipse(hc[0], hc[1], base.hand.rx * scale, base.hand.ry * scale, (base.hand.rot * Math.PI) / 180, 0, TWO_PI);
      ctx.fillStyle = paper; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = sw(base.hand.sw); ctx.stroke();
      if (base.thumb) {
        const tc = P([wJ[0] + (base.thumb.cx - base.wrist[0]), wJ[1] + (base.thumb.cy - base.wrist[1])]);
        ctx.beginPath(); ctx.ellipse(tc[0], tc[1], base.thumb.rx * scale, base.thumb.ry * scale, 0, 0, TWO_PI);
        ctx.fillStyle = paper; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = sw(base.thumb.sw); ctx.stroke();
      }
    } else if (partName === 'left-leg' || partName === 'right-leg') {
      const isL = partName === 'left-leg', base = sv[partName];
      const hi = P(isL ? J.hipL : J.hipR), kn = P(isL ? J.kneeL : J.kneeR);
      const anJ = isL ? J.ankleL : J.ankleR, an = P(anJ);
      ctx.strokeStyle = ink; ctx.lineWidth = sw(base.limbSw); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(hi[0], hi[1]); ctx.lineTo(kn[0], kn[1]); ctx.lineTo(an[0], an[1]); ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(hi[0], hi[1], base.hipR * scale, 0, TWO_PI); ctx.fill();
      ctx.beginPath(); ctx.arc(kn[0], kn[1], base.kneeR * scale, 0, TWO_PI); ctx.fill();
      const dx = anJ[0] - base.ankle[0], dy = anJ[1] - base.ankle[1];
      traceSvgPath(base.foot.d, (ux, yUp) => P([ux + dx, yUp + dy]));
      ctx.fillStyle = paper; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = sw(base.foot.sw); ctx.lineJoin = 'round'; ctx.stroke();
    }
  }
}

// =========================================================================
// STYLE 2: SICKFIBER: THE NERD (V5) — faithful line-by-line SVG construction
// Exact SVG palette, ink-5 / ink-2.8 / hatch-2.1, overstuffed orange pack +
// yellow ruler with hash marks + teal bottle, pleated khaki pants + shading +
// knee creases + belt + gold buckle, chunky sneakers w/ white soles, white
// school shirt + cuffs + placket + pointed collar + crooked gold-striped tie
// + pocket protector w/ pens + straps, cyan hands & faceless head, swoopy
// navy hair + cowlick, thick gradient coke-bottle glasses + taped bridge!
// =========================================================================
function drawNerdExact(cs) {
  const { x, rig, scale, pose } = cs;
  const sv = rig.sheetView, J = rig.joints, yaw = rig.yaw;
  const groundY = BASELINE_Y * H, cx = x * W;
  const P = (j) => [cx + j[0] * scale, groundY - j[1] * scale];
  const ink = '#141111';
  const rad = (yaw * Math.PI) / 180;
  const sinY = Math.sin(rad), cosY = Math.cos(rad);
  const isBack = cosY < -0.15;
  const frontShift = sinY; // +1 facing right, -1 facing left, 0 front/back

  drawContactShadow(cx, groundY, 0.115 * W, pose.rootLift);

  // Exact SVG proportions mapped to sheet scale (1 SVG unit ~ 0.37 sheet units -> 0.37 * scale px)
  const u = scale * 0.38;

  const drawBackpack = () => {
    const shM = P(J.shoulderMid), hipM = P(J.hipMid);
    const ang = Math.atan2(shM[0] - hipM[0], hipM[1] - shM[1]);
    ctx.save();
    ctx.translate((shM[0] + hipM[0]) / 2, (shM[1] + hipM[1]) / 2 - 4 * u);
    ctx.rotate(ang);
    const packOffX = -frontShift * 54 * u;
    const packW = (196 - Math.abs(frontShift) * 76) * u;
    const packH = 190 * u;

    // Wooden yellow ruler poking out top right with hash marks
    ctx.save();
    ctx.translate(packOffX + (isBack ? -36 : 42) * u, -packH * 0.45);
    ctx.rotate((isBack ? -0.45 : 0.45));
    ctx.fillStyle = '#F4C430'; ctx.strokeStyle = ink; ctx.lineWidth = 2.6;
    ctx.fillRect(-7 * u, -52 * u, 14 * u, 54 * u); ctx.strokeRect(-7 * u, -52 * u, 14 * u, 54 * u);
    ctx.lineWidth = 1.8;
    for (let ry = -42; ry <= -14; ry += 10) {
      ctx.beginPath(); ctx.moveTo(-7 * u, ry * u); ctx.lineTo(1 * u, ry * u); ctx.stroke();
    }
    ctx.restore();

    // Main bulging orange backpack body (#E05A2B)
    ctx.fillStyle = '#E05A2B'; ctx.strokeStyle = ink; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.roundRect(packOffX - packW / 2, -packH / 2, packW, packH, 32 * u); ctx.fill(); ctx.stroke();
    // Lower shadow band (#A63A16 @ 0.6)
    ctx.fillStyle = 'rgba(166,58,22,0.6)';
    ctx.beginPath(); ctx.roundRect(packOffX - packW / 2 + 2, 10 * u, packW - 4, packH / 2 - 12 * u, [0, 0, 28 * u, 28 * u]); ctx.fill();
    // Front zip pocket line when seen from back/3Q-back
    if (isBack || Math.abs(frontShift) > 0.4) {
      ctx.strokeStyle = ink; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(packOffX - packW * 0.34, 4 * u, packW * 0.68, packH * 0.36, 12 * u); ctx.stroke();
    }
    // Side teal water bottle pocket (#2A9D8F)
    const botX = packOffX - (isBack ? -packW / 2 : packW / 2) - 8 * u;
    ctx.fillStyle = '#2A9D8F'; ctx.strokeStyle = ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(botX - 6 * u, 8 * u, 18 * u, 54 * u, 7 * u); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  const drawPantLeg = (isL, isFar) => {
    const hi = P(isL ? J.hipL : J.hipR), kn = P(isL ? J.kneeL : J.kneeR), an = P(isL ? J.ankleL : J.ankleR);
    const baseCol = isFar ? '#A48960' : '#B89D74';
    const legW = 24 * u;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Ink outline + khaki fill
    ctx.strokeStyle = ink; ctx.lineWidth = legW + 7.5;
    ctx.beginPath(); ctx.moveTo(hi[0], hi[1]); ctx.lineTo(kn[0], kn[1]); ctx.lineTo(an[0], an[1]); ctx.stroke();
    ctx.strokeStyle = baseCol; ctx.lineWidth = legW;
    ctx.beginPath(); ctx.moveTo(hi[0], hi[1]); ctx.lineTo(kn[0], kn[1]); ctx.lineTo(an[0], an[1]); ctx.stroke();
    // Knee crease hatch
    ctx.strokeStyle = ink; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(kn[0] - 6 * u, kn[1]); ctx.quadraticCurveTo(kn[0], kn[1] + 4 * u, kn[0] + 6 * u, kn[1]); ctx.stroke();
    // Chunky black nerd sneaker (#232328) + white sole (#EAE5DC)
    const dir = rig.facingDir;
    ctx.save();
    ctx.translate(an[0], an[1]);
    ctx.fillStyle = '#232328'; ctx.strokeStyle = ink; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.roundRect(dir > 0 ? -12 * u : -36 * u, -8 * u, 48 * u, 24 * u, [10 * u, 10 * u, 3 * u, 3 * u]);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#EAE5DC'; ctx.lineWidth = 2;
    ctx.fillRect(dir > 0 ? -12 * u : -36 * u, 9 * u, 48 * u, 7 * u);
    ctx.strokeRect(dir > 0 ? -12 * u : -36 * u, 9 * u, 48 * u, 7 * u);
    ctx.restore();
  };

  const drawSleeveArm = (isL, isFar) => {
    const sh = P(isL ? J.shoulderL : J.shoulderR), el = P(isL ? J.elbowL : J.elbowR), wr = P(isL ? J.wristL : J.wristR);
    const sleeveCol = isFar ? '#E5E0D5' : '#F6F4ED';
    const armW = 20 * u;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ink; ctx.lineWidth = armW + 7;
    ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(el[0], el[1]); ctx.lineTo(wr[0], wr[1]); ctx.stroke();
    ctx.strokeStyle = sleeveCol; ctx.lineWidth = armW;
    ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(el[0], el[1]); ctx.lineTo(wr[0], wr[1]); ctx.stroke();
    // Shirt cuff (#D4CFC2)
    const ang = Math.atan2(wr[1] - el[1], wr[0] - el[0]);
    ctx.save();
    ctx.translate(wr[0], wr[1]); ctx.rotate(ang);
    ctx.fillStyle = '#D4CFC2'; ctx.strokeStyle = ink; ctx.lineWidth = 2.4;
    ctx.fillRect(-14 * u, -12 * u, 13 * u, 24 * u); ctx.strokeRect(-14 * u, -12 * u, 13 * u, 24 * u);
    // Cyan-aqua hand (#4CC9F0)
    ctx.fillStyle = '#4CC9F0'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(9 * u, 0, 14 * u, 11 * u, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  const drawShirtTorso = () => {
    const shM = P(J.shoulderMid), hipM = P(J.hipMid);
    const ang = Math.atan2(shM[0] - hipM[0], hipM[1] - shM[1]);
    const tH = Math.hypot(shM[0] - hipM[0], shM[1] - hipM[1]) + 24 * u;
    const tW = (108 - Math.abs(frontShift) * 34) * u;
    ctx.save();
    ctx.translate((shM[0] + hipM[0]) / 2, (shM[1] + hipM[1]) / 2);
    ctx.rotate(ang);
    // Tucked-in white school shirt (#F6F4ED)
    ctx.fillStyle = '#F6F4ED'; ctx.strokeStyle = ink; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.roundRect(-tW / 2, -tH / 2, tW, tH, 14 * u); ctx.fill(); ctx.stroke();
    // Lower shirt shade (#D4CFC2 @ 0.4)
    ctx.fillStyle = 'rgba(212,207,194,0.4)';
    ctx.fillRect(-tW / 2 + 2, tH * 0.08, tW - 4, tH * 0.28);
    // High-waisted khaki waistband + dark belt (#2B2118)
    ctx.fillStyle = '#2B2118'; ctx.strokeStyle = ink; ctx.lineWidth = 3.4;
    ctx.fillRect(-tW / 2, tH / 2 - 22 * u, tW, 18 * u); ctx.strokeRect(-tW / 2, tH / 2 - 22 * u, tW, 18 * u);

    if (!isBack) {
      const fx = frontShift * tW * 0.34;
      // Center button placket
      ctx.strokeStyle = '#BDB7A8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, -tH / 2 + 8 * u); ctx.lineTo(fx, tH / 2 - 22 * u); ctx.stroke();
      // Gold belt buckle (#D4AF37)
      ctx.fillStyle = '#D4AF37'; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.fillRect(fx - 10 * u, tH / 2 - 20 * u, 20 * u, 14 * u); ctx.strokeRect(fx - 10 * u, tH / 2 - 20 * u, 20 * u, 14 * u);
      // Pointed shirt collar
      ctx.fillStyle = '#F6F4ED'; ctx.strokeStyle = ink; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(fx - 20 * u, -tH / 2 + 2 * u); ctx.lineTo(fx - 4 * u, -tH / 2 + 20 * u); ctx.lineTo(fx - 22 * u, -tH / 2 + 26 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + 20 * u, -tH / 2 + 2 * u); ctx.lineTo(fx + 4 * u, -tH / 2 + 20 * u); ctx.lineTo(fx + 22 * u, -tH / 2 + 26 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Crooked crimson school tie (#D62828) with gold stripes (#F4C430)
      ctx.fillStyle = '#D62828'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(fx - 7 * u, -tH / 2 + 16 * u); ctx.lineTo(fx + 7 * u, -tH / 2 + 16 * u);
      ctx.lineTo(fx + 11 * u, tH / 2 - 42 * u); ctx.lineTo(fx, tH / 2 - 26 * u); ctx.lineTo(fx - 11 * u, tH / 2 - 42 * u);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#F4C430'; ctx.lineWidth = 2.4;
      for (const ty of [-24, -4, 16]) {
        ctx.beginPath(); ctx.moveTo(fx - 7 * u, ty * u); ctx.lineTo(fx + 7 * u, (ty - 5) * u); ctx.stroke();
      }
      // Pocket protector + pens (asymmetric on character's left chest)
      const px = fx + 18 * u;
      if (px < tW / 2 - 12 * u) {
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = 2;
        ctx.fillRect(px, -tH * 0.16, 20 * u, 24 * u); ctx.strokeRect(px, -tH * 0.16, 20 * u, 24 * u);
        ctx.fillStyle = '#248BB0'; ctx.fillRect(px + 4 * u, -tH * 0.16 - 10 * u, 4 * u, 11 * u);
        ctx.fillStyle = '#E05A2B'; ctx.fillRect(px + 11 * u, -tH * 0.16 - 12 * u, 4 * u, 13 * u);
      }
      // Backpack shoulder straps (#2A2624)
      ctx.fillStyle = '#2A2624'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
      if (Math.abs(frontShift) < 0.7) {
        ctx.fillRect(-tW / 2 + 6 * u, -tH / 2 + 4 * u, 12 * u, tH - 28 * u);
        ctx.fillRect(tW / 2 - 18 * u, -tH / 2 + 4 * u, 12 * u, tH - 28 * u);
      }
    }
    ctx.restore();
  };

  const drawNerdHead = () => {
    const hc = P(J.headC);
    const hrX = (sv.head.rx + 4.5) * scale, hrY = (sv.head.ry + 3) * scale;
    ctx.save();
    ctx.translate(hc[0], hc[1]);
    // Cyan-aqua faceless head (#4CC9F0)
    ctx.fillStyle = '#4CC9F0'; ctx.strokeStyle = ink; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.ellipse(0, 0, hrX, hrY, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
    // Swoopy navy hair (#1D2336) + side swoop + energetic cowlick
    ctx.fillStyle = '#1D2336';
    ctx.beginPath();
    ctx.ellipse(0, -hrY * 0.42, hrX * 1.08, hrY * 0.68, 0, Math.PI * 0.92, TWO_PI + 0.2);
    ctx.quadraticCurveTo(frontShift * hrX * 0.55, -hrY * 0.08, -frontShift * hrX * 0.95, -hrY * 0.16);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Cowlick
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, -hrY * 1.04);
    ctx.quadraticCurveTo((frontShift || 1) * 14, -hrY * 1.58, (frontShift || 1) * 26, -hrY * 1.12);
    ctx.stroke();
    // Extra-thick coke-bottle glasses (lens-thick gradient + white taped bridge)
    if (!isBack) {
      const gx = frontShift * hrX * 0.52;
      const lg = ctx.createLinearGradient(gx - 22, -12, gx + 22, 12);
      lg.addColorStop(0, '#F4FCFF'); lg.addColorStop(0.55, '#C8EEFF'); lg.addColorStop(1, '#87CCE8');
      ctx.fillStyle = lg; ctx.strokeStyle = ink; ctx.lineWidth = 3.8;
      if (Math.abs(frontShift) > 0.85) {
        ctx.beginPath(); ctx.roundRect(gx - 9, -10, 20, 20, 6); ctx.fill(); ctx.stroke();
        // Temple arm
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gx - (frontShift > 0 ? 9 : -11), -2); ctx.lineTo(-frontShift * hrX * 0.4, -2); ctx.stroke();
      } else {
        const wL = 21 - Math.abs(frontShift) * 4;
        ctx.beginPath(); ctx.roundRect(gx - wL - 4, -10, wL, 19, 6); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(gx + 4, -10, wL, 19, 6); ctx.fill(); ctx.stroke();
        // Lens specular glint
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(gx - wL, -5); ctx.lineTo(gx - wL + 6, -1); ctx.moveTo(gx + 8, -5); ctx.lineTo(gx + 14, -1); ctx.stroke();
        // White taped bridge
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
        ctx.fillRect(gx - 4.5, -5, 9, 8); ctx.strokeRect(gx - 4.5, -5, 9, 8);
      }
    }
    // Subtle nervous chaos squiggle near cowlick
    ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(-hrX * 1.25, -hrY * 0.55);
    ctx.bezierCurveTo(-hrX * 1.48, -hrY * 0.72, -hrX * 1.45, -hrY * 0.38, -hrX * 1.22, -hrY * 0.42);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  // Draw in exact authored per-view order!
  if (!isBack) drawBackpack();
  for (const partName of sv.drawOrder) {
    if (partName === 'torso') drawShirtTorso();
    else if (partName === 'head') drawNerdHead();
    else if (partName === 'left-arm') drawSleeveArm(true, rig.farSide === 'L');
    else if (partName === 'right-arm') drawSleeveArm(false, rig.farSide === 'R');
    else if (partName === 'left-leg') drawPantLeg(true, rig.farSide === 'L');
    else if (partName === 'right-leg') drawPantLeg(false, rig.farSide === 'R');
  }
  if (isBack) drawBackpack();
}

// =========================================================================
// STYLE 3: PASTEL STUDIO WHITE STICKMAN — 16-view authored geometry
// Pure white thick black-stroked tubes (#141111 + #FFFFFF + #D8E2F6 shading),
// radial-gradient white spherical head, no glasses/dots/tags!
// =========================================================================
function drawPastelWhiteV1(cs) {
  const { x, rig, scale, pose } = cs;
  const sv = rig.sheetView, J = rig.joints;
  const groundY = BASELINE_Y * H, cx = x * W;
  const P = (j) => [cx + j[0] * scale, groundY - j[1] * scale];
  const ink = '#141111';
  const hipDx = J.hipMid[0], hipDy = J.hipMid[1] - SHEET.hipY;
  const shDx = J.shoulderMid[0], shDy = J.shoulderMid[1] - SHEET.shoulderY;
  const torsoMap = (ux, yUp) => {
    const t = clamp01((yUp - SHEET.hipY) / (SHEET.shoulderY - SHEET.hipY));
    return P([ux + hipDx * (1 - t) + shDx * t, yUp + hipDy * (1 - t) + shDy * t]);
  };

  drawContactShadow(cx, groundY, 0.095 * W, pose.rootLift);

  const drawTube = (pts, wOut, wIn, fillCol) => {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ink; ctx.lineWidth = wOut;
    ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])); ctx.stroke();
    ctx.strokeStyle = fillCol; ctx.lineWidth = wIn;
    ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])); ctx.stroke();
  };

  for (const partName of sv.drawOrder) {
    if (partName === 'torso') {
      traceSvgPath(sv.torso.d, torsoMap);
      const shM = P(J.shoulderMid), hipM = P(J.hipMid);
      const tg = ctx.createLinearGradient(shM[0] - 25, shM[1], hipM[0] + 25, hipM[1]);
      tg.addColorStop(0, '#FFFFFF'); tg.addColorStop(0.75, '#F5F8FF'); tg.addColorStop(1, '#D8E2F6');
      ctx.fillStyle = tg; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 4.2; ctx.lineJoin = 'round'; ctx.stroke();
    } else if (partName === 'neck') {
      const nk = sv.neck;
      const pts = [torsoMap(nk.x, nk.yTop), torsoMap(nk.x + nk.w, nk.yTop), torsoMap(nk.x + nk.w, nk.yBottom), torsoMap(nk.x, nk.yBottom)];
      ctx.beginPath(); pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])); ctx.closePath();
      ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 3.4; ctx.stroke();
    } else if (partName === 'head') {
      const hc = P(J.headC);
      const rx = (sv.head.rx + 2.5) * scale, ry = (sv.head.ry + 2.5) * scale;
      const hg = ctx.createRadialGradient(hc[0] - rx * 0.3, hc[1] - ry * 0.3, rx * 0.1, hc[0], hc[1], rx * 1.15);
      hg.addColorStop(0, '#FFFFFF'); hg.addColorStop(0.68, '#F5F8FF'); hg.addColorStop(1, '#D8E2F6');
      ctx.fillStyle = hg; ctx.strokeStyle = ink; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.ellipse(hc[0], hc[1], rx, ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
    } else if (partName === 'left-arm' || partName === 'right-arm') {
      const isL = partName === 'left-arm', isFar = (isL && rig.farSide === 'L') || (!isL && rig.farSide === 'R');
      drawTube([P(isL ? J.shoulderL : J.shoulderR), P(isL ? J.elbowL : J.elbowR), P(isL ? J.wristL : J.wristR)], 16.5, 9.5, isFar ? '#D8E2F6' : '#FFFFFF');
    } else if (partName === 'left-leg' || partName === 'right-leg') {
      const isL = partName === 'left-leg', isFar = (isL && rig.farSide === 'L') || (!isL && rig.farSide === 'R');
      const base = sv[partName], anJ = isL ? J.ankleL : J.ankleR;
      drawTube([P(isL ? J.hipL : J.hipR), P(isL ? J.kneeL : J.kneeR), P(anJ)], 18.5, 11, isFar ? '#D8E2F6' : '#FFFFFF');
      const dx = anJ[0] - base.ankle[0], dy = anJ[1] - base.ankle[1];
      traceSvgPath(base.foot.d, (ux, yUp) => P([ux + dx, yUp + dy]));
      ctx.fillStyle = isFar ? '#D8E2F6' : '#FFFFFF'; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 3.8; ctx.lineJoin = 'round'; ctx.stroke();
    }
  }
}

function drawBadge(styleId, cs, frame) {
  const labels = {
    stock:  ['STYLE 01 · STICKMAN_BASE (v1.0.0 16-VIEW SVG)', '#171513', '#f4efe6', '#e05d38'],
    nerd:   ['STYLE 02 · SICKFIBER: THE NERD (SVG ACCURATE)', '#141111', '#F7F3EA', '#4CC9F0'],
    pastel: ['STYLE 03 · PASTEL WHITE STICKMAN (16-VIEW)',    '#1E1B4B', '#FFFFFF', '#F472B6'],
  };
  const [text, bg, fg, dot] = labels[styleId];
  ctx.save();
  ctx.font = '700 13px Inter, sans-serif';
  const tw = ctx.measureText(text).width;
  const bx = 48, by = 34, bw = tw + 38, bh = 30;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.fill();
  ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(bx + 15, by + bh / 2, 4.5, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + 27, by + bh / 2 + 0.5);

  const actText = `2D RIG · ${cs.act.action.toUpperCase()} (YAW ${cs.rig.yaw}°) · F${String(frame).padStart(3, '0')}`;
  ctx.font = '400 12px Inter, sans-serif';
  ctx.fillStyle = styleId === 'pastel' ? 'rgba(30,27,75,0.68)' : 'rgba(23,21,19,0.58)';
  ctx.fillText(actText, 48, H - 24);
  ctx.restore();
}

function renderFrame(styleId, frame) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.filter = 'none';
  ctx.clearRect(0, 0, W, H);
  const artFrame = frame - (frame % STEP);
  const cam = cameraStateAt(frame);
  const cs = charStateAt(artFrame);
  drawStage(styleId, cam);
  if (styleId === 'stock') drawStockStickmanV1(cs);
  else if (styleId === 'nerd') drawNerdExact(cs);
  else drawPastelWhiteV1(cs);
  ctx.restore();
  drawBadge(styleId, cs, frame);
  return { x: cs.x, camX: cam.x, zoom: cam.zoom, yaw: cs.rig.yaw };
};

const ITEMS = [
  { style: "stock",  id: "01-stock",      label: "Stock Ink" },
  { style: "nerd",   id: "02-your-style", label: "Sickfiber: The Nerd" },
  { style: "pastel", id: "03-your-brand", label: "Pastel White Stickman" },
];

async function encodeMp4(styleId, mp4Path) {
  return new Promise((resolvePromise, reject) => {
    const ff = spawn("ffmpeg", [
      "-y", "-v", "error",
      "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18",
      "-movflags", "+faststart", mp4Path,
    ], { stdio: ["pipe", "inherit", "inherit"] });

    ff.on("error", reject);
    ff.on("close", (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`ffmpeg exited with code ${code} for ${mp4Path}`));
    });

    (async () => {
      try {
        for (let f = 0; f < TOTAL_FRAMES; f++) {
          renderFrame(styleId, f);
          const buf = canvas.data();
          if (!ff.stdin.write(buf)) {
            await new Promise((r) => ff.stdin.once("drain", r));
          }
        }
        ff.stdin.end();
      } catch (err) {
        ff.kill();
        reject(err);
      }
    })();
  });
}

for (const item of ITEMS) {
  const mp4 = join(OUT_DIR, `${item.id}.mp4`);
  const gif = join(OUT_DIR, `${item.id}.gif`);
  console.log(`Rendering ${item.id} (${item.label})...`);
  await encodeMp4(item.style, mp4);

  const palette = `/tmp/showcase16-pal-${item.id}.png`;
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

  const mp4KB = (statSync(mp4).size / 1024).toFixed(0);
  const gifKB = (statSync(gif).size / 1024).toFixed(0);
  console.log(`  -> ${mp4} (${mp4KB} KB), ${gif} (${gifKB} KB)`);
}

for (const item of ITEMS) {
  const mp4 = join(OUT_DIR, `${item.id}.mp4`);
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", mp4,
    "-vf", "select='eq(n,60)+eq(n,140)+eq(n,220)',scale=420:-1,tile=3x1",
    "-vsync", "vfr",
    `/tmp/showcase16-row-${item.id}.png`,
  ]);
}
const stripOut = join(OUT_DIR, "strip.png");
execFileSync("ffmpeg", [
  "-y", "-v", "error",
  "-i", "/tmp/showcase16-row-01-stock.png",
  "-i", "/tmp/showcase16-row-02-your-style.png",
  "-i", "/tmp/showcase16-row-03-your-brand.png",
  "-filter_complex", "vstack=inputs=3",
  stripOut,
]);
console.log(`Built comparison strip -> ${stripOut}`);
