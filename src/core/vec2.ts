// Minimal pure-2D vector math. Everything is a plain [x, y] tuple so specs
// and rendered state stay JSON-friendly. No z axis exists in this framework.
export type V2 = [number, number];

export const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
export const dot = (a: V2, b: V2): number => a[0] * b[0] + a[1] * b[1];
export const len = (a: V2): number => Math.hypot(a[0], a[1]);
export const dist = (a: V2, b: V2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const norm = (a: V2): V2 => {
  const l = Math.hypot(a[0], a[1]);
  return l < 1e-12 ? ([0, 0] as V2) : ([a[0] / l, a[1] / l] as V2);
};
/** rotate by angle radians (screen coords: +angle turns clockwise when y is down) */
export const rot = (a: V2, ang: number): V2 => {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [a[0] * c - a[1] * s, a[0] * s + a[1] * c];
};
export const lerp = (a: V2, b: V2, u: number): V2 => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
];
