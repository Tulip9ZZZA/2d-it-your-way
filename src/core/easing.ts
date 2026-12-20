// EASING REGISTRY — the only timing curves a spec may name.
// "linear" does not exist here on purpose (deslop S7: linear keyframes are
// slop). Constant velocity for explicitly mechanical subjects is spelled
// "mechanical" so the intent is visible in the spec.
//
// All curves are deterministic cubic beziers solved by bisection (no
// floating-point surprises across machines; 56 halvings converge below
// 1e-15 well before the loop ends).

export type EasingFn = (u: number) => number;

const bezier = (x1: number, y1: number, x2: number, y2: number): EasingFn => {
  const axis = (t: number, a: number, b: number): number => {
    const v = 1 - t;
    return 3 * v * v * t * a + 3 * v * t * t * b + t * t * t;
  };
  return (u: number): number => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    // solve x(t) = u by bisection — x is monotone for our control xs
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 56; i++) {
      const mid = (lo + hi) / 2;
      if (axis(mid, x1, x2) < u) lo = mid;
      else hi = mid;
    }
    const t = (lo + hi) / 2;
    return axis(t, y1, y2);
  };
};

export const EASINGS: Record<string, EasingFn> = {
  /** fast attack, long settle — the film default (sickfiber's steep ease) */
  steepOut: bezier(0.16, 1, 0.3, 1),
  /** gentle both ends — pans, tilts, drifts */
  smoothInOut: bezier(0.45, 0, 0.25, 1),
  /** slow wind-up, fast arrival — punch-ins, whip starts */
  snapIn: bezier(0.8, 0, 1, 1),
  /** constant velocity — ONLY for explicitly mechanical subjects */
  mechanical: (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u),
};

export const DEFAULT_EASING = "steepOut";

export const easingOrThrow = (name: string): EasingFn => {
  const fn = EASINGS[name];
  if (!fn) {
    throw new Error(
      `unknown easing "${name}" (allowed: ${Object.keys(EASINGS).join(", ")}; linear is banned — deslop S7)`,
    );
  }
  return fn;
};

/** deterministic seeded RNG (xmur3 hash + mulberry32) — same seed, same stream */
export const hashSeed = (s: string): number => {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
};

export class Rng {
  private s: number;
  constructor(seed: string | number) {
    this.s = (typeof seed === "number" ? seed >>> 0 : hashSeed(seed)) || 0x9e3779b9;
  }
  /** mulberry32 — [0,1) */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  sign(): number {
    return this.next() < 0.5 ? -1 : 1;
  }
}
