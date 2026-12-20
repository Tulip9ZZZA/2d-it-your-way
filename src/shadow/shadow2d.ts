// 2D SHADOWS — the anti-floating-feet system. Two shadow kinds:
//   contact   small dark ellipse pinned to the lane baseline under feet
//   ground    light-direction affine skew of the silhouette (soft polygon)
// Both are deterministic pure functions; softness is a fixed blur radius in
// style tokens, never a random process.
import type { V2 } from "../core/vec2.js";

export interface ContactShadow {
  cx: number;
  cy: number;
  rx: number; // normalized half-width
  ry: number; // normalized half-height (flat ellipse)
  alpha: number; // 0..1
}

/**
 * Contact ellipse under a standing/walking character. `baselineY` is the
 * lane's ground line; the ellipse center sits EXACTLY on it — that's what
 * glues feet to the ground. `scale` is the lane scale so far characters
 * get proportionally smaller shadows.
 */
export const contactShadow = (o: {
  cx: number;
  baselineY: number;
  widthFrac: number;
  strength: number;
  scale?: number;
}): ContactShadow => {
  const scale = o.scale ?? 1;
  const rx = o.widthFrac * 0.5 * scale;
  const ry = rx * 0.28; // flat contact ellipse
  const alpha = Math.max(0, Math.min(1, o.strength)) * 0.42;
  return { cx: o.cx, cy: o.baselineY, rx, ry, alpha };
};

export interface GroundSkew {
  /** tip horizontal offset from the base center, normalized units */
  tipDx: number;
  /** shadow length along the skew direction, normalized units */
  tipLen: number;
  /** base half-width (same as character's foot span) */
  baseHalf: number;
  alpha: number;
}

/**
 * Affine ground shadow: project the character's height along the light
 * direction. lightX in [-1, 1] (-1 = light from the left → shadow falls to
 * the right). Pure affine math: tipDx = -lightX * height * K. Deterministic.
 */
export const groundShadowSkew = (o: {
  baselineY: number;
  heightFrac: number;
  lightX: number;
  strength?: number;
  scale?: number;
}): GroundSkew => {
  const K = 0.55; // how strongly light angle stretches the shadow
  const scale = o.scale ?? 1;
  const lx = Math.max(-1, Math.min(1, o.lightX));
  const tipLen = Math.abs(lx) * o.heightFrac * K * scale;
  return {
    tipDx: -lx * o.heightFrac * K * scale + 0, // +0 normalizes -0
    tipLen,
    baseHalf: o.heightFrac * 0.12 * scale,
    alpha: Math.max(0, Math.min(1, o.strength ?? 0.3)) * 0.30,
  };
};

/** corner points of the skewed shadow polygon on screen (stage space) */
export const groundShadowPolygon = (o: {
  cx: number;
  baselineY: number;
  heightFrac: number;
  lightX: number;
  strength?: number;
  scale?: number;
}): V2[] => {
  const s = groundShadowSkew(o);
  const { cx, baselineY } = o;
  const scale = o.scale ?? 1;
  const footHalf = o.heightFrac * 0.06 * scale;
  const baseL = cx - s.baseHalf;
  const baseR = cx + s.baseHalf;
  const tipX = cx + s.tipDx;
  const tipY = baselineY + s.tipLen * 0.12;
  return [
    [baseL, baselineY],
    [tipX - footHalf * 2, tipY],
    [tipX, tipY],
    [baseR, baselineY],
  ];
};
