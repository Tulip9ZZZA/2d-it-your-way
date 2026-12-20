// 2D RIG MATH — forward kinematics and analytic two-bone IK in the screen
// plane. Deterministic, allocation-light, no trig beyond acos/atan2/rot.
import type { V2 } from "../core/vec2.js";
import { add, rot, sub, norm, len, dist, scale } from "../core/vec2.js";

export const clamp01 = (v: number): number =>
  Number.isNaN(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v;

/**
 * Forward kinematics: walk a chain of bones.
 * lengths[i] is bone i's length; angles[i] is bone i's WORLD angle
 * (radians, screen space). Returns joint positions [n+1].
 */
export const fkChain = (root: V2, lengths: number[], angles: number[]): V2[] => {
  const joints: V2[] = [root];
  let p = root;
  for (let i = 0; i < lengths.length; i++) {
    p = add(p, rot([lengths[i]!, 0], angles[i]!));
    joints.push(p);
  }
  return joints;
};

export interface Ik2Solution {
  /** [root, middle, end] */
  joints: V2[];
  /** achieved end position (== target when reachable) */
  end: V2;
  /** world angles for the two bones (radians) */
  angles: [number, number];
  /** true when the target was within reach (not clamped) */
  reached: boolean;
}

/**
 * Local-angle helper: poses store per-bone LOCAL rotations (how the elbow
 * bends relative to the upper arm); this converts them to the world angles
 * fkChain consumes. world[i] = base + Σ local[0..i].
 */
export const worldAngles = (base: number, local: number[]): number[] => {
  const out: number[] = [];
  let acc = base;
  for (const a of local) {
    acc += a;
    out.push(acc);
  }
  return out;
};

/**
 * Analytic two-bone IK. Given root, target, bone lengths L1/L2 and a bend
 * sign (+1/-1) choosing which side the middle joint sits on.
 *
 * Pure 2D: the elbow position is the circle-circle intersection of radius
 * L1 around root and L2 around target; the sign picks one of the two
 * intersections. Unreachable targets clamp to full extension along the
 * root->target direction. Lengths are always preserved exactly.
 */
export const solveIk2 = (root: V2, target: V2, L1: number, L2: number, bend: 1 | -1 = 1): Ik2Solution => {
  const dVec = sub(target, root);
  const d = len(dVec);
  const dir = norm(dVec);

  if (d < 1e-9) {
    // degenerate: fold straight "up" from the root (screen up = -y)
    const fold = (bend === 1 ? -1 : 1) * (Math.PI / 2);
    return {
      joints: [root, add(root, rot([L1, 0], fold)), root] as V2[],
      end: root,
      angles: [fold, fold + Math.PI],
      reached: false,
    };
  }

  if (d >= L1 + L2 - 1e-9) {
    // clamped full extension
    const end = add(root, scale(dir, L1 + L2));
    const ang = Math.atan2(dir[1], dir[0]);
    return { joints: [root, add(root, scale(dir, L1)), end], end, angles: [ang, ang], reached: false };
  }

  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h2 = Math.max(0, L1 * L1 - a * a);
  const h = Math.sqrt(h2) * bend;
  const mid = add(add(root, scale(dir, a)), [-dir[1]! * h, dir[0]! * h]);
  const end = target;
  return {
    joints: [root, mid, end],
    end,
    angles: [
      Math.atan2(mid[1]! - root[1]!, mid[0]! - root[0]!),
      Math.atan2(end[1]! - mid[1]!, end[0]! - mid[0]!),
    ],
    reached: true,
  };
};

/** distance from point p to segment [a,b] — used by ink/deslop probes */
export const distToSegment = (p: V2, a: V2, b: V2): number => {
  const ab = sub(b, a);
  const l2 = ab[0] * ab[0] + ab[1] * ab[1];
  if (l2 < 1e-12) return dist(p, a);
  let u = ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2;
  u = clamp01(u);
  return dist(p, add(a, scale(ab, u)));
};
