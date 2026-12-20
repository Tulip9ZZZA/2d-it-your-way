// POSE INTERPOLATION for 2D rigs — angle-aware so limbs take the short way
// around, plus arbitrary scalar weights for face-free acting channels
// (breathe, sway, lean…). Pure functions of (a, b, u).
import type { V2 } from "../core/vec2.js";
import { lerp } from "../core/vec2.js";

export const lerpAngle = (a: number, b: number, u: number): number => {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return a + d * u;
};

export interface Pose2 {
  root: V2;
  /** world angles per bone, radians */
  angles: number[];
  /** named scalar channels (breathe, sway, headNod, …) */
  weights: Record<string, number>;
}

export const lerpPose2 = (a: Pose2, b: Pose2, u: number): Pose2 => {
  const angles = a.angles.map((ang, i) => lerpAngle(ang, b.angles[i] ?? ang, u));
  const weightKeys = new Set([...Object.keys(a.weights), ...Object.keys(b.weights)]);
  const weights: Record<string, number> = {};
  for (const k of weightKeys) {
    weights[k] = (a.weights[k] ?? 0) + ((b.weights[k] ?? 0) - (a.weights[k] ?? 0)) * u;
  }
  return { root: lerp(a.root, b.root, u), angles, weights };
};
