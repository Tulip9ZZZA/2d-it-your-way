// CUSTOM JSON RIG RENDERER (N2) - proves "bring your own character" without
// writing TypeScript per character. Any flat 2D character defined in
// scene.json (`rig: "custom"` + `customRig.parts`) renders on a lane with
// contact shadows and inherits pose bob/sway/wave/jump motion.
import type { CharacterCfg, CustomPartShape, NormalizedSpec } from "../spec/schema.js";
import type { Seg } from "../render/adapter.js";
import { getPose, type PoseSpec } from "./actions.js";
import type { CharCtx } from "./characters.js";
import { contactShadow } from "../shadow/shadow2d.js";
import { laneAt } from "../stage/lanes.js";
import { charXAt } from "./compose.js";
import { facingAt } from "./stickman.js";

const rectSegs = (cx: number, cy: number, w: number, h: number): Seg[] => [
  ["M", cx - w / 2, cy - h / 2],
  ["L", cx + w / 2, cy - h / 2],
  ["L", cx + w / 2, cy + h / 2],
  ["L", cx - w / 2, cy + h / 2],
  ["Z"],
];

/** Part-level motion offsets in sheet units (y-up). Legs follow full jump lift so they never detach from torso. */
const customPartOffset = (part: CustomPartShape["part"], pose: PoseSpec, facing: 1 | -1): [number, number] => {
  const lift = pose.rootLift - pose.crouch * 36;
  const sway = pose.sway * facing;
  switch (part) {
    case "head":
      return [sway + pose.lean * 22 * facing + pose.headYaw * 5 * facing, lift - pose.headNod * 4];
    case "armR":
      return [
        sway + (pose.handTargetR ? (pose.handTargetR[0] - 28) * 0.55 : Math.sin(pose.armR.pitch) * 18) * facing,
        lift + (pose.handTargetR ? Math.max(0, pose.handTargetR[1] - 115) * 0.65 : -pose.armR.bend * 8),
      ];
    case "armL":
      return [
        sway + (pose.handTargetL ? (pose.handTargetL[0] + 28) * 0.55 : Math.sin(pose.armL.pitch) * 16) * facing,
        lift + (pose.handTargetL ? Math.max(0, pose.handTargetL[1] - 115) * 0.65 : -pose.armL.bend * 8),
      ];
    case "legL":
      // Keep legs attached to torso during jump (lift >= 0) and grounded when crouching (lift < 0)
      return [sway + Math.sin(pose.legL.pitch) * 14 * facing, Math.max(0, lift)];
    case "legR":
      return [sway + Math.sin(pose.legR.pitch) * 14 * facing, Math.max(0, lift)];
    default:
      return [sway, lift];
  }
};

export interface PartBounds {
  part: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Computes rendered sheet-space bounding boxes for every custom-rig part at a given art frame (used by F2 probe). */
export const computeCustomRigPartBounds = (c: CharacterCfg, spec: NormalizedSpec, artFrame: number): PartBounds[] => {
  const rig = c.customRig;
  if (!rig) return [];
  const lane = laneAt(spec.stage.lanes, c.lane);
  const totalH = rig.height ?? 220;
  const heightPx = (c.heightFrac ?? 0.5) * lane.scale * spec.film.height;
  const scale = heightPx / totalH;
  const facing = facingAt(spec, c, artFrame);

  const acts = spec.actions.filter((a) => a.char === c.id);
  const active = acts.find((a) => artFrame >= a.from && artFrame < a.to);
  const action = active?.action ?? "idle";
  const a0 = active?.from ?? 0;
  const a1 = active?.to ?? spec.film.durationFrames;
  const u = Math.max(0, Math.min(1, (artFrame - a0) / Math.max(1, a1 - a0)));

  let travelSheetUnits: number | undefined;
  if (active && (action === "walk" || action === "run") && active.toX !== undefined) {
    const startX = charXAt(spec, c.id, a0);
    const curX = charXAt(spec, c.id, artFrame);
    travelSheetUnits = (Math.abs(curX - startX) * spec.film.width) / scale;
  }
  const pose = getPose(action, artFrame - a0, u, travelSheetUnits);

  return rig.parts.map((p) => {
    const [ox, oy] = customPartOffset(p.part, pose, facing);
    const px = p.x * facing + ox;
    const py = p.y + oy;
    if (p.type === "circle") {
      const rx = p.r ?? (p.w ?? 20) / 2;
      const ry = p.r ?? (p.h ?? p.w ?? 20) / 2;
      return { part: p.part ?? "torso", minX: px - rx, maxX: px + rx, minY: py - ry, maxY: py + ry };
    }
    const hw = (p.w ?? 40) / 2;
    const hh = (p.h ?? 40) / 2;
    return { part: p.part ?? "torso", minX: px - hw, maxX: px + hw, minY: py - hh, maxY: py + hh };
  });
};

export const drawCustomRig = (c: CharacterCfg, ctx: CharCtx): void => {
  const rig = c.customRig;
  if (!rig) throw new Error(`character "${c.id}" missing customRig`);
  const { spec, st, cmds } = ctx;
  const lane = laneAt(spec.stage.lanes, c.lane);
  const totalH = rig.height ?? 220;
  const heightPx = (c.heightFrac ?? 0.5) * lane.scale * spec.film.height;
  const scale = heightPx / totalH;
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
    travelSheetUnits = (Math.abs(ctx.x - startX) * spec.film.width) / scale;
  }
  const pose = getPose(action, st.artFrame - a0, u, travelSheetUnits);

  const groundY = lane.baselineY * spec.film.height;
  const cx = ctx.x * spec.film.width;

  // contact shadow glued to the lane baseline
  const cs = contactShadow({
    cx: ctx.x,
    baselineY: lane.baselineY,
    widthFrac: (rig.shadowWidthFrac ?? 0.11) * lane.scale * ((c.heightFrac ?? 0.5) / 0.5),
    strength: 0.5,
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

  for (const p of rig.parts) {
    const [ox, oy] = customPartOffset(p.part, pose, facing);
    const sx = cx + (p.x * facing + ox) * scale;
    const sy = groundY - (p.y + oy) * scale;
    let segs: Seg[];
    if (p.type === "circle") {
      const rx = (p.r ?? (p.w ?? 20) / 2) * scale;
      const ry = (p.r ?? (p.h ?? p.w ?? 20) / 2) * scale;
      segs = [["A", sx, sy, rx, ry, 0, 0, Math.PI * 2]];
    } else if (p.type === "poly" && p.pts && p.pts.length >= 3) {
      segs = p.pts.map((pt, i) => [
        i === 0 ? "M" : "L",
        cx + ((p.x + pt[0]) * facing + ox) * scale,
        groundY - (p.y + pt[1] + oy) * scale,
      ] as Seg);
      segs.push(["Z"]);
    } else {
      segs = rectSegs(sx, sy, (p.w ?? 40) * scale, (p.h ?? 40) * scale);
    }

    if (p.fill) {
      cmds.push({ op: "fillStyle", c: p.fill });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "fill" });
    }
    const strokeColor = p.stroke ?? ctx.ink;
    const strokeW = (p.strokeWidth ?? 3.4) * (spec.film.height / 720);
    if (strokeW > 0) {
      cmds.push({ op: "strokeStyle", c: strokeColor });
      cmds.push({ op: "lineWidth", w: strokeW });
      cmds.push({ op: "cap", c: "round" });
      cmds.push({ op: "join", j: "round" });
      cmds.push({ op: "path", segs });
      cmds.push({ op: "stroke" });
    }
  }
};
