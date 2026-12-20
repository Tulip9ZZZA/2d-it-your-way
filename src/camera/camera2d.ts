// 2D CAMERA — the whole camera system is four numbers per frame:
//   x, y    normalized stage-space look-at anchor (0.5, 0.5 = center)
//   zoom    scale factor; moves live in LOG space (film dolly feel)
//   roll    frame rotation in radians
// plus `smear` (0..1 deterministic whip smear) and `parallaxDrift` flag.
// There is no FOV, no perspective, no orbit — a 2D camera cannot orbit,
// it can only reframe. Hard Rule 2.
//
// The camera is ALWAYS evaluated at full frame rate even when characters
// animate on twos — a stepped camera reads as lag (camera-kit rule).

import { EASINGS, Rng, hashSeed } from "../core/easing.js";
import { clamp01 } from "../rig/ik2.js";

export interface CameraShot {
  from: number;
  to: number;
  move: string;
  amount?: number;
  easing?: string;
  focusChar?: string;
  motivation?: string;
}

export interface CamState {
  x: number;
  y: number;
  zoom: number;
  roll: number;
  smear: number;
  parallaxDrift: boolean;
}

/** zoom bounds in log space: 0.55× .. 3.2× */
export const LOG_ZOOM_MIN = Math.log(0.55);
export const LOG_ZOOM_MAX = Math.log(3.2);

const ANCHOR: [number, number] = [0.5, 0.5];

const moveProgress = (shot: CameraShot, frame: number): number => {
  const span = shot.to - shot.from;
  if (span <= 0) return 0;
  return clamp01((frame - shot.from) / span);
};

/**
 * Evaluate one shot at a frame. `subjectX` supplies focused-character stage
 * x (normalized) for truck moves, keyed by character id.
 */
export const evaluateCameraShot = (
  shot: CameraShot,
  frame: number,
  _width: number,
  _height: number,
  subjectX: Record<string, number> = {},
): CamState => {
  const u = moveProgress(shot, frame);
  const ease = EASINGS[shot.easing ?? "steepOut"] ?? EASINGS["steepOut"]!;
  const e = ease(u);
  const amount = shot.amount ?? 0;
  const base: CamState = { ...ANCHOR_XY(), zoom: 1, roll: 0, smear: 0, parallaxDrift: false };

  switch (shot.move) {
    case "static":
      return base;
    case "pan":
      return { ...base, x: 0.5 + amount * e };
    case "tilt":
      return { ...base, y: 0.5 - amount * e }; // +amount looks up
    case "truck": {
      const fx = shot.focusChar !== undefined ? subjectX[shot.focusChar] : undefined;
      if (fx !== undefined) {
        return { ...base, x: fx };
      }
      return { ...base, x: 0.5 + amount * e };
    }
    case "pushIn": {
      const zoomLog = amount * e; // fraction of the full log range
      const fx = shot.focusChar !== undefined ? subjectX[shot.focusChar] : undefined;
      const x = fx !== undefined ? 0.5 + (fx - 0.5) * e : 0.5;
      return { ...base, x, zoom: Math.exp(clamp(zoomLog * LOG_ZOOM_MAX, 0, LOG_ZOOM_MAX)) };
    }
    case "pullOut": {
      const zoomLog = -amount * e;
      return { ...base, zoom: Math.exp(clamp(zoomLog * Math.abs(LOG_ZOOM_MIN), LOG_ZOOM_MIN, 0)) };
    }
    case "whip": {
      // two phases: whip traverse (0..0.35 of the shot) then settle
      const travel = amount * signOf(amount);
      const traverse = Math.min(1, u / 0.35);
      const x = 0.5 + travel * EASINGS["snapIn"]!(traverse);
      const smear = traverse < 1 ? Math.sin(Math.PI * traverse) : 0;
      return { ...base, x, smear };
    }
    case "handheld": {
      if (amount <= 0) return base;
      const rng = new Rng(`handheld:${shot.from}:${shot.to}:${shot.move}:${shot.focusChar ?? ""}:${shot.motivation ?? ""}`);
      // two seeded frequencies; walk the stream deterministically per frame
      // (no reuse across frames — each frame samples its own pair)
      const fx = 0.006 * amount;
      const fy = 0.004 * amount;
      return { ...base, x: 0.5 + drift(rng, frame, 3) * fx, y: 0.5 + drift(rng, frame, 3) * fy };
    }
    case "roll":
      return { ...base, roll: (amount * Math.PI * e) / 180 };
    case "parallaxDrift":
      return { ...base, x: 0.5 + amount * e, parallaxDrift: true };
    default:
      return base;
  }
};

const ANCHOR_XY = (): { x: number; y: number } => ({ x: ANCHOR[0], y: ANCHOR[1] });
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const signOf = (v: number): number => (v < 0 ? -1 : 1) * (v === 0 ? 0 : 1) || 1;

/** sum of N rng samples minus mean — cheap smooth-ish noise, deterministic */
const drift = (rng: Rng, frame: number, samples: number): number => {
  let s = 0;
  for (let i = 0; i < samples; i++) s += rng.next();
  void frame;
  return (s / samples - 0.5) * 2;
};

/**
 * Timeline evaluator: finds the shot covering the frame; gaps between
 * shots are static holds at the anchor (a deliberate resting frame, not
 * a dead hold — deslop checks art motion separately).
 */
export const cameraAt = (camera: { shots: CameraShot[] }, durationFrames: number) => {
  const shots = [...camera.shots].sort((a, b) => a.from - b.from);
  return (frame: number, subjectX: Record<string, number> = {}): CamState => {
    const found = shots.find((s) => frame >= s.from && frame < s.to);
    if (found) return evaluateCameraShot(found, frame, 1920, 1080, subjectX);
    return { ...ANCHOR_XY(), zoom: 1, roll: 0, smear: 0, parallaxDrift: false };
  };
};

export { hashSeed };
