// STICKMAN RENDERER - draws directly from the parsed 16-view STICKMAN_BASE
// turnaround sheet (presets/characters/stickman-base/views.json) in exact
// per-view draw order: white-filled torso Bezier with V-collar / asymmetric
// chest tag / back spine, neck rect, head ellipse, limb strokes, joint dots,
// hand ellipses + thumbs, and shoe silhouettes.
import type { CharacterCfg } from "../spec/schema.js";
import type { Seg } from "../render/adapter.js";
import { EASINGS } from "../core/easing.js";
import { buildRig, SHEET, snapYaw, viewNameToYaw, type BuiltRig, type ViewName } from "../rig/stickman.js";
import { getPose } from "./actions.js";
import { registerRig, type CharCtx } from "./characters.js";
import { contactShadow } from "../shadow/shadow2d.js";
import { laneAt } from "../stage/lanes.js";
import { charXAt } from "./compose.js";
import { drawCustomRig } from "./custom-rig.js";

/** Resolve authored yaw angle (0..337.5, 22.5-deg steps) at an art frame. */
export const yawAt = (spec: CharCtx["spec"], c: CharacterCfg, artFrame: number): number => {
  const acts = spec.actions.filter((a) => a.char === c.id).sort((a, b) => a.from - b.from);
  let facing: 1 | -1 = c.facing === -1 ? -1 : 1;
  let yaw = c.yaw !== undefined ? snapYaw(c.yaw) : viewNameToYaw((c.view as ViewName | undefined) ?? "side", facing);
  for (const a of acts) {
    if (a.facing !== undefined && artFrame >= a.from) facing = a.facing;
    if (artFrame < a.from) break;
    const startYaw = a.yaw !== undefined ? a.yaw : a.view ? viewNameToYaw(a.view as ViewName, facing) : yaw;
    if (a.toYaw !== undefined) {
      if (artFrame >= a.to) {
        yaw = snapYaw(a.toYaw);
      } else {
        const u = Math.max(0, Math.min(1, (artFrame - a.from) / Math.max(1, a.to - a.from)));
        const eu = EASINGS.smoothInOut!(u);
        yaw = snapYaw(startYaw + (a.toYaw - startYaw) * eu);
      }
    } else if (a.yaw !== undefined) {
      yaw = snapYaw(a.yaw);
    } else if (a.view) {
      yaw = viewNameToYaw(a.view as ViewName, facing);
    }
  }
  return yaw;
};

export const viewAt = (spec: CharCtx["spec"], c: CharacterCfg, artFrame: number): ViewName => {
  const acts = spec.actions.filter((a) => a.char === c.id).sort((a, b) => a.from - b.from);
  let view: ViewName = (c.view as ViewName | undefined) ?? "side";
  for (const a of acts) {
    if (a.view && artFrame >= a.from) view = a.view as ViewName;
  }
  return view;
};

export const facingAt = (spec: CharCtx["spec"], c: CharacterCfg, artFrame: number): 1 | -1 => {
  const acts = spec.actions.filter((a) => a.char === c.id).sort((a, b) => a.from - b.from);
  let facing: 1 | -1 = c.facing === -1 ? -1 : 1;
  for (const a of acts) {
    if (a.facing !== undefined && artFrame >= a.from) facing = a.facing;
  }
  return facing;
};

const segsFromPts = (pts: [number, number][]): Seg[] => {
  const out: Seg[] = [["M", pts[0]![0], pts[0]![1]]];
  for (let i = 1; i < pts.length; i++) out.push(["L", pts[i]![0], pts[i]![1]]);
  return out;
};

/** Parse simple absolute SVG path (M, L, Q, C, Z) in SVG y-down coords and map via fn(x, yUp). */
const parseSvgPath = (d: string, mapPt: (x: number, yUp: number) => [number, number]): Seg[] => {
  const tokens = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) ?? [];
  const out: Seg[] = [];
  let i = 0;
  const pt = () => {
    const x = Number(tokens[i++]);
    const ySvg = Number(tokens[i++]);
    return mapPt(x, SHEET.totalHeight - ySvg);
  };
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === "M" || cmd === "L") {
      const [x, y] = pt();
      out.push([cmd, x, y]);
    } else if (cmd === "Q") {
      const [x1, y1] = pt();
      const [x2, y2] = pt();
      out.push(["Q", x1, y1, x2, y2]);
    } else if (cmd === "C") {
      const [x1, y1] = pt();
      const [x2, y2] = pt();
      const [x3, y3] = pt();
      out.push(["C", x1, y1, x2, y2, x3, y3]);
    } else if (cmd === "Z") {
      out.push(["Z"]);
    }
  }
  return out;
};

export const drawStickman = (c: CharacterCfg, ctx: CharCtx): void => {
  const { spec, st, cmds } = ctx;
  const lane = laneAt(spec.stage.lanes, c.lane);
  const heightPx = (c.heightFrac ?? 0.46) * lane.scale * spec.film.height;
  const scale = heightPx / SHEET.totalHeight;
  const facing = facingAt(spec, c, st.artFrame);

  const acts = spec.actions.filter((a) => a.char === c.id);
  const active = acts.find((a) => st.artFrame >= a.from && st.artFrame < a.to);
  const action = active?.action ?? "idle";
  const a0 = active?.from ?? 0;
  const a1 = active?.to ?? spec.film.durationFrames;
  const u = Math.max(0, Math.min(1, (st.artFrame - a0) / Math.max(1, a1 - a0)));

  let travelSheetUnits: number | undefined;
  if (active && (action === "walk" || action === "run") && active.toX !== undefined) {
    const startX = charXAt(spec, c.id, a0);
    const distPx = Math.abs(ctx.x - startX) * spec.film.width;
    travelSheetUnits = distPx / scale;
  }

  const pose = getPose(action, st.artFrame - a0, u, travelSheetUnits);
  const yaw = yawAt(spec, c, st.artFrame);
  const rig: BuiltRig = buildRig({ yaw, pose, heightPx: SHEET.totalHeight, facing });
  const sv = rig.sheetView;

  const groundY = lane.baselineY * spec.film.height;
  const cx = ctx.x * spec.film.width;
  const J = rig.joints;
  const P = (j: [number, number]): [number, number] => [cx + j[0] * scale, groundY - j[1] * scale];

  const ink = ctx.ink;
  const sw = (sheetW: number): number => Math.max(1.5, sheetW * scale);

  // Contact shadow glued to lane baseline
  const cs = contactShadow({
    cx: ctx.x,
    baselineY: lane.baselineY,
    widthFrac: 0.085 * lane.scale * ((c.heightFrac ?? 0.46) / 0.46),
    strength: 0.55,
    scale: lane.scale,
  });
  cmds.push({ op: "save" });
  cmds.push({ op: "blur", px: Math.max(2, spec.film.height * 0.008) });
  cmds.push({ op: "alpha", a: cs.alpha });
  cmds.push({ op: "fillStyle", c: "#1c1917" });
  cmds.push({
    op: "path",
    segs: [["A", cs.cx * spec.film.width, groundY, cs.rx * spec.film.width, cs.ry * spec.film.height, 0, 0, Math.PI * 2]],
  });
  cmds.push({ op: "fill" });
  cmds.push({ op: "restore" });

  // Spine delta for shifting torso/neck/cues smoothly with crouch/lift/lean
  const hipDx = J.hipMid[0];
  const hipDy = J.hipMid[1] - SHEET.hipY;
  const shDx = J.shoulderMid[0];
  const shDy = J.shoulderMid[1] - SHEET.shoulderY;
  const torsoMap = (x: number, yUp: number): [number, number] => {
    const t = Math.max(0, Math.min(1, (yUp - SHEET.hipY) / (SHEET.shoulderY - SHEET.hipY)));
    return P([x + hipDx * (1 - t) + shDx * t, yUp + hipDy * (1 - t) + shDy * t]);
  };

  const drawPart = (partName: string): void => {
    if (partName === "torso") {
      const segs = parseSvgPath(sv.torso.d, torsoMap);
      cmds.push({ op: "fillStyle", c: ctx.paper });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "fill" });
      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(sv.torso.sw) });
      cmds.push({ op: "join", j: "round" });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "stroke" });

      if (sv.torso.collar) {
        cmds.push({ op: "strokeStyle", c: ink });
        cmds.push({ op: "lineWidth", w: sw(sv.torso.collar.sw) });
        cmds.push({ op: "cap", c: "round" });
        cmds.push({ op: "join", j: "round" });
        cmds.push({ op: "path", segs: segsFromPts(sv.torso.collar.pts.map(([x, y]) => torsoMap(x, y))) });
        cmds.push({ op: "stroke" });
      }
      if (sv.torso.chestTag) {
        const tg = sv.torso.chestTag;
        const p0 = torsoMap(tg.x, tg.yBottom + tg.h);
        const p1 = torsoMap(tg.x + tg.w, tg.yBottom + tg.h);
        const p2 = torsoMap(tg.x + tg.w, tg.yBottom);
        const p3 = torsoMap(tg.x, tg.yBottom);
        cmds.push({ op: "fillStyle", c: ink });
        cmds.push({ op: "path", segs: [["M", p0[0], p0[1]], ["L", p1[0], p1[1]], ["L", p2[0], p2[1]], ["L", p3[0], p3[1]], ["Z"]] });
        cmds.push({ op: "fill" });
      }
      if (sv.torso.backSpine) {
        const bs = sv.torso.backSpine;
        const a = torsoMap(bs.x1, bs.y1);
        const b = torsoMap(bs.x2, bs.y2);
        cmds.push({ op: "strokeStyle", c: ink });
        cmds.push({ op: "lineWidth", w: sw(bs.sw) });
        cmds.push({ op: "cap", c: "round" });
        cmds.push({ op: "path", segs: [["M", a[0], a[1]], ["L", b[0], b[1]]] });
        cmds.push({ op: "stroke" });
      }
      return;
    }

    if (partName === "neck") {
      const nk = sv.neck;
      const p0 = torsoMap(nk.x, nk.yTop);
      const p1 = torsoMap(nk.x + nk.w, nk.yTop);
      const p2 = torsoMap(nk.x + nk.w, nk.yBottom);
      const p3 = torsoMap(nk.x, nk.yBottom);
      const segs: Seg[] = [["M", p0[0], p0[1]], ["L", p1[0], p1[1]], ["L", p2[0], p2[1]], ["L", p3[0], p3[1]], ["Z"]];
      cmds.push({ op: "fillStyle", c: ctx.paper });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "fill" });
      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(nk.sw) });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "stroke" });
      return;
    }

    if (partName === "head") {
      const c2 = P(J.headC);
      const segs: Seg[] = [["A", c2[0], c2[1], sv.head.rx * scale, sv.head.ry * scale, 0, 0, Math.PI * 2]];
      cmds.push({ op: "fillStyle", c: ctx.paper });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "fill" });
      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(sv.head.sw) });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "stroke" });
      // Optional per-character facingCue (default false so stock sheet is unchanged)
      if (c.facingCue && yaw !== 0 && yaw !== 180) {
        const dir = yaw < 180 ? 1 : -1;
        const nx = c2[0] + dir * sv.head.rx * scale * 0.96;
        const ny = c2[1] + 1.5 * scale;
        cmds.push({ op: "strokeStyle", c: ink });
        cmds.push({ op: "lineWidth", w: sw(2.1) });
        cmds.push({ op: "cap", c: "round" });
        cmds.push({ op: "path", segs: [["M", nx, ny - 2 * scale], ["L", nx + dir * 3.8 * scale, ny], ["L", nx, ny + 2 * scale]] });
        cmds.push({ op: "stroke" });
      }
      return;
    }

    if (partName === "left-arm" || partName === "right-arm") {
      const isL = partName === "left-arm";
      const base = sv[partName];
      const sh = P(isL ? J.shoulderL : J.shoulderR);
      const el = P(isL ? J.elbowL : J.elbowR);
      const wr = P(isL ? J.wristL : J.wristR);

      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(base.limbSw) });
      cmds.push({ op: "cap", c: "round" });
      cmds.push({ op: "join", j: "round" });
      cmds.push({ op: "path", segs: [["M", sh[0], sh[1]], ["L", el[0], el[1]], ["L", wr[0], wr[1]]] });
      cmds.push({ op: "stroke" });

      // Joint dots (shoulder + elbow)
      cmds.push({ op: "fillStyle", c: ink });
      cmds.push({ op: "path", segs: [["A", sh[0], sh[1], base.shoulderR * scale, base.shoulderR * scale, 0, 0, Math.PI * 2]] });
      cmds.push({ op: "fill" });
      cmds.push({ op: "path", segs: [["A", el[0], el[1], base.elbowR * scale, base.elbowR * scale, 0, 0, Math.PI * 2]] });
      cmds.push({ op: "fill" });

      // Hand ellipse + optional thumb offset from wrist
      const handOffX = base.hand.cx - base.wrist[0];
      const handOffY = base.hand.cy - base.wrist[1];
      const hc = P([(isL ? J.wristL[0] : J.wristR[0]) + handOffX, (isL ? J.wristL[1] : J.wristR[1]) + handOffY]);
      const handSegs: Seg[] = [
        ["A", hc[0], hc[1], base.hand.rx * scale, base.hand.ry * scale, (base.hand.rot * Math.PI) / 180, 0, Math.PI * 2],
      ];
      cmds.push({ op: "fillStyle", c: ctx.paper });
      cmds.push({ op: "path", segs: handSegs });
      cmds.push({ op: "fill" });
      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(base.hand.sw) });
      cmds.push({ op: "path", segs: handSegs });
      cmds.push({ op: "stroke" });

      if (base.thumb) {
        const tOffX = base.thumb.cx - base.wrist[0];
        const tOffY = base.thumb.cy - base.wrist[1];
        const tc = P([(isL ? J.wristL[0] : J.wristR[0]) + tOffX, (isL ? J.wristL[1] : J.wristR[1]) + tOffY]);
        const thumbSegs: Seg[] = [["A", tc[0], tc[1], base.thumb.rx * scale, base.thumb.ry * scale, 0, 0, Math.PI * 2]];
        cmds.push({ op: "fillStyle", c: ctx.paper });
        cmds.push({ op: "path", segs: thumbSegs });
        cmds.push({ op: "fill" });
        cmds.push({ op: "strokeStyle", c: ink });
        cmds.push({ op: "lineWidth", w: sw(base.thumb.sw) });
        cmds.push({ op: "path", segs: thumbSegs });
        cmds.push({ op: "stroke" });
      }
      return;
    }

    if (partName === "left-leg" || partName === "right-leg") {
      const isL = partName === "left-leg";
      const base = sv[partName];
      const hi = P(isL ? J.hipL : J.hipR);
      const kn = P(isL ? J.kneeL : J.kneeR);
      const anJ = isL ? J.ankleL : J.ankleR;
      const an = P(anJ);

      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(base.limbSw) });
      cmds.push({ op: "cap", c: "round" });
      cmds.push({ op: "join", j: "round" });
      cmds.push({ op: "path", segs: [["M", hi[0], hi[1]], ["L", kn[0], kn[1]], ["L", an[0], an[1]]] });
      cmds.push({ op: "stroke" });

      // Joint dots (hip + knee)
      cmds.push({ op: "fillStyle", c: ink });
      cmds.push({ op: "path", segs: [["A", hi[0], hi[1], base.hipR * scale, base.hipR * scale, 0, 0, Math.PI * 2]] });
      cmds.push({ op: "fill" });
      cmds.push({ op: "path", segs: [["A", kn[0], kn[1], base.kneeR * scale, base.kneeR * scale, 0, 0, Math.PI * 2]] });
      cmds.push({ op: "fill" });

      // Shoe silhouette translated cleanly with ankle
      const dx = anJ[0] - base.ankle[0];
      const dy = anJ[1] - base.ankle[1];
      const footSegs = parseSvgPath(base.foot.d, (x, yUp) => P([x + dx, yUp + dy]));
      cmds.push({ op: "fillStyle", c: ctx.paper });
      cmds.push({ op: "path", segs: footSegs });
      cmds.push({ op: "fill" });
      cmds.push({ op: "strokeStyle", c: ink });
      cmds.push({ op: "lineWidth", w: sw(base.foot.sw) });
      cmds.push({ op: "join", j: "round" });
      cmds.push({ op: "path", segs: footSegs });
      cmds.push({ op: "stroke" });
    }
  };

  for (const partName of sv.drawOrder) drawPart(partName);
};

export const registerStockRigs = (): void => {
  registerRig("stickman", drawStickman);
  registerRig("custom", drawCustomRig);
};
