// PARALLAX + CAMERA TRANSFORM — how a flat stage fakes depth.
// Layer offset: dx = -camDeltaX * parallax * width. Far layers (small
// factor) barely move; the ground plane (factor 1) moves the full travel.
// The camera transform maps stage space -> screen px: pan, zoom (about the
// camera anchor), then roll about the frame center. Pure, deterministic.
import type { CamState } from "../camera/camera2d.js";
import type { V2 } from "../core/vec2.js";
import { rot } from "../core/vec2.js";

/**
 * Lateral shift in px for a layer. camDeltaX is the camera's TOTAL offset
 * from stage center in normalized stage widths (cam.x - 0.5).
 * factor 1 (ground) = full opposite travel; factor 0 (sky) = glued to camera.
 */
export const layerOffset = (camDeltaX: number, parallax: number, width: number): number =>
  -camDeltaX * parallax * width + 0; // +0 normalizes -0

/** stage-space point -> screen px through the 2D camera */
export const stageToScreen = (p: V2, cam: CamState, w: number, h: number): V2 => {
  // 1. translate about the camera anchor
  const dx = p[0] - cam.x;
  const dy = p[1] - cam.y;
  // 2. zoom about the anchor (normalized units still)
  const zx = dx * cam.zoom;
  const zy = dy * cam.zoom;
  // 3. roll about the frame center (screen space)
  const half: V2 = [zx * w, zy * h];
  const rolled = rot(half, cam.roll);
  return [w / 2 + rolled[0], h / 2 + rolled[1]];
};

export const applyCamera = stageToScreen;

/** screen px -> stage space (inverse; used by framing helpers/probes) */
export const screenToStage = (p: V2, cam: CamState, w: number, h: number): V2 => {
  const half: V2 = [p[0] - w / 2, p[1] - h / 2];
  const unrolled = rot(half, -cam.roll);
  return [
    unrolled[0] / (cam.zoom * w) + cam.x,
    unrolled[1] / (cam.zoom * h) + cam.y,
  ];
};
