// STICKMAN RIG - built directly from presets/characters/stickman-base/views.json
// (parsed deterministically from the owner's 16-view orthographic turnaround SVG).
// Sheet space: y-UP from the ground, ground = 0, total height 220 units,
// one head = 40 units. All 16 views (0, 22.5, ..., 337.5) are used as authored:
// zero 3D yaw math at runtime, zero mirror shortcut for asymmetric parts.

import { readFileSync } from "node:fs";
import { solveIk2 } from "./ik2.js";
import type { PoseSpec } from "../film/actions.js";

export interface SheetArm {
  shoulder: [number, number];
  elbow: [number, number];
  wrist: [number, number];
  limbSw: number;
  shoulderR: number;
  elbowR: number;
  hand: { cx: number; cy: number; rx: number; ry: number; rot: number; sw: number };
  thumb?: { cx: number; cy: number; rx: number; ry: number; sw: number };
}

export interface SheetLeg {
  hip: [number, number];
  knee: [number, number];
  ankle: [number, number];
  soleY: number;
  limbSw: number;
  hipR: number;
  kneeR: number;
  foot: { d: string; sw: number };
}

export interface SheetView {
  yaw: number;
  drawOrder: string[];
  head: { cx: number; cy: number; rx: number; ry: number; sw: number };
  neck: { x: number; yBottom: number; yTop: number; w: number; h: number; sw: number };
  torso: {
    d: string;
    sw: number;
    collar?: { pts: [number, number][]; sw: number };
    chestTag?: { x: number; yBottom: number; w: number; h: number };
    backSpine?: { x1: number; y1: number; x2: number; y2: number; sw: number };
  };
  "left-arm": SheetArm;
  "right-arm": SheetArm;
  "left-leg": SheetLeg;
  "right-leg": SheetLeg;
}

interface SheetData {
  totalHeight: number;
  headHeight: number;
  views: SheetView[];
}

const SHEET_DATA: SheetData = JSON.parse(
  readFileSync(new URL("../../presets/characters/stickman-base/views.json", import.meta.url), "utf8"),
);

export const SHEET_VIEWS: readonly SheetView[] = SHEET_DATA.views;
const VIEW_BY_YAW = new Map<number, SheetView>(SHEET_VIEWS.map((v) => [v.yaw, v]));
const YAW_KEYS = SHEET_VIEWS.map((v) => v.yaw).sort((a, b) => a - b);

export const SHEET = {
  totalHeight: SHEET_DATA.totalHeight, // 220
  headHeight: SHEET_DATA.headHeight, // 40
  headCenterY: 200,
  headRy: 19.5,
  headRx: 14.8,
  neckBottomY: 170,
  neckTopY: 181.5,
  shoulderY: 163,
  shoulderX: 17.5,
  elbowY: 128,
  wristY: 98,
  handY: 91.5,
  hipY: 90,
  hipX: 9.5,
  kneeY: 46,
  ankleY: 6,
  limbStroke: 4.6,
  jointDotR: 3.9,
  elbowDotR: 3.6,
  footLength: 11.4,
  footHeight: 7.2,
} as const;

/** derived bone lengths (sheet units) */
export const BONES = {
  spine: SHEET.shoulderY - SHEET.hipY, // 73
  upperArm: SHEET.shoulderY - SHEET.elbowY, // 35
  forearm: SHEET.elbowY - SHEET.wristY, // 30
  handLen: SHEET.wristY - SHEET.handY, // 6.5
  thigh: SHEET.hipY - SHEET.kneeY, // 44
  shin: SHEET.kneeY - SHEET.ankleY, // 40
} as const;

export type ViewName = "front" | "threeQuarter" | "side" | "backThreeQuarter" | "back";

/** Snap any angle in degrees to the nearest of the 16 authored sheet yaws. */
export const snapYaw = (yawDeg: number): number => {
  const norm = ((yawDeg % 360) + 360) % 360;
  let best = YAW_KEYS[0]!;
  let bestD = 360;
  for (const k of YAW_KEYS) {
    const d = Math.min(Math.abs(norm - k), 360 - Math.abs(norm - k));
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
};

/** Map legacy view name + facing to exact authored sheet yaw (no mirroring shortcut). */
export const viewNameToYaw = (view: ViewName, facing: 1 | -1 = 1): number => {
  switch (view) {
    case "front":
      return 0;
    case "threeQuarter":
      return facing === -1 ? 315 : 45;
    case "side":
      return facing === -1 ? 270 : 90;
    case "backThreeQuarter":
      return facing === -1 ? 225 : 135;
    case "back":
      return 180;
  }
};

/** Backwards-compatible coarse view label for a yaw angle. */
export const snapView = (yawDeg: number): ViewName => {
  const y = snapYaw(yawDeg);
  if (y === 0) return "front";
  if (y === 180) return "back";
  if (y === 90 || y === 270) return "side";
  if (y < 90 || y > 270) return "threeQuarter";
  return "backThreeQuarter";
};

export interface RigJoints {
  hipMid: [number, number];
  hipL: [number, number];
  hipR: [number, number];
  shoulderMid: [number, number];
  shoulderL: [number, number];
  shoulderR: [number, number];
  elbowL: [number, number];
  elbowR: [number, number];
  wristL: [number, number];
  wristR: [number, number];
  headC: [number, number];
  kneeL: [number, number];
  kneeR: [number, number];
  ankleL: [number, number];
  ankleR: [number, number];
  footL: [number, number];
  footR: [number, number];
  neck: [number, number];
}

export interface BuiltRig {
  joints: RigJoints;
  view: ViewName;
  yaw: number;
  sheetView: SheetView;
  farSide: "L" | "R";
  headRx: number;
  scale: number;
  facingDir: 1 | -1;
}

type V2 = [number, number];
const rotV = (v: V2, a: number): V2 => [
  v[0] * Math.cos(a) - v[1] * Math.sin(a),
  v[0] * Math.sin(a) + v[1] * Math.cos(a),
];
const addV = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];

const isRestPose = (p: PoseSpec): boolean =>
  p.rootLift === 0 &&
  p.crouch === 0 &&
  p.lean === 0 &&
  p.sway === 0 &&
  p.headNod === 0 &&
  p.headYaw === 0 &&
  p.armL.pitch === 0 &&
  p.armL.bend === 0 &&
  p.armR.pitch === 0 &&
  p.armR.bend === 0 &&
  p.legL.pitch === 0 &&
  p.legL.bend === 0 &&
  p.legR.pitch === 0 &&
  p.legR.bend === 0 &&
  p.footL === 0 &&
  p.footR === 0 &&
  !p.handTargetL &&
  !p.handTargetR &&
  !p.ankleTargetL &&
  !p.ankleTargetR;

export const buildRig = (o: {
  view?: ViewName;
  yaw?: number;
  pose: PoseSpec;
  heightPx: number;
  facing?: 1 | -1;
  restExact?: boolean;
}): BuiltRig => {
  const facingArg: 1 | -1 = o.facing === -1 ? -1 : 1;
  const yaw = o.yaw !== undefined ? snapYaw(o.yaw) : viewNameToYaw(o.view ?? "side", facingArg);
  const sv = VIEW_BY_YAW.get(yaw)!;
  const view = snapView(yaw);
  const pose = o.pose;
  const scale = o.heightPx / SHEET.totalHeight;
  // Facing direction on screen: 22.5..157.5 face +x (right); 202.5..337.5 face -x (left)
  const facingDir: 1 | -1 = yaw > 180 ? -1 : yaw > 0 && yaw < 180 ? 1 : facingArg;
  const F = (x: number): number => x * facingDir;
  const farSide: "L" | "R" = sv.drawOrder.indexOf("left-arm") < sv.drawOrder.indexOf("right-arm") ? "L" : "R";

  // Exact rest-pose path: reproduces authored turnaround sheet coordinates to 0.000u
  if (o.restExact || isRestPose(pose)) {
    const shL = sv["left-arm"].shoulder;
    const shR = sv["right-arm"].shoulder;
    const hiL = sv["left-leg"].hip;
    const hiR = sv["right-leg"].hip;
    const anL = sv["left-leg"].ankle;
    const anR = sv["right-leg"].ankle;
    return {
      joints: {
        hipMid: [(hiL[0] + hiR[0]) / 2, SHEET.hipY],
        hipL: [hiL[0], hiL[1]],
        hipR: [hiR[0], hiR[1]],
        shoulderMid: [(shL[0] + shR[0]) / 2, SHEET.shoulderY],
        shoulderL: [shL[0], shL[1]],
        shoulderR: [shR[0], shR[1]],
        elbowL: [...sv["left-arm"].elbow],
        elbowR: [...sv["right-arm"].elbow],
        wristL: [...sv["left-arm"].wrist],
        wristR: [...sv["right-arm"].wrist],
        headC: [sv.head.cx, sv.head.cy],
        kneeL: [...sv["left-leg"].knee],
        kneeR: [...sv["right-leg"].knee],
        ankleL: [anL[0], anL[1]],
        ankleR: [anR[0], anR[1]],
        footL: [anL[0] + F(SHEET.footLength), SHEET.limbStroke / 2],
        footR: [anR[0] + F(SHEET.footLength), SHEET.limbStroke / 2],
        neck: [sv.neck.x + sv.neck.w / 2, sv.neck.yTop],
      },
      view,
      yaw,
      sheetView: sv,
      farSide,
      headRx: sv.head.rx,
      scale,
      facingDir,
    };
  }

  // Animated pose path: anchor directly on the authored SheetView's joint offsets
  const crouchDrop = pose.crouch * 52;
  const hipMid: V2 = [F(pose.sway), SHEET.hipY + pose.rootLift - crouchDrop];
  const spineVec = rotV([0, BONES.spine], pose.lean);
  const shoulderMid = addV(hipMid, [F(spineVec[0]), spineVec[1]]);

  const shL: V2 = [shoulderMid[0] + sv["left-arm"].shoulder[0], shoulderMid[1]];
  const shR: V2 = [shoulderMid[0] + sv["right-arm"].shoulder[0], shoulderMid[1]];
  const hiL: V2 = [hipMid[0] + sv["left-leg"].hip[0], hipMid[1]];
  const hiR: V2 = [hipMid[0] + sv["right-leg"].hip[0], hipMid[1]];

  const headC: V2 = [
    shoulderMid[0] + sv.head.cx + F(pose.headYaw * 6 + pose.lean * 22 + pose.headNod * 5),
    shoulderMid[1] + (sv.head.cy - SHEET.shoulderY) - pose.headNod * 3 - pose.crouch * 4,
  ];
  const neck: V2 = [shoulderMid[0] + (sv.neck.x + sv.neck.w / 2), shoulderMid[1] + (sv.neck.yTop - SHEET.shoulderY)];

  const solveArm = (side: "L" | "R", sh: V2, base: SheetArm, limb: { pitch: number; bend: number }, target?: V2) => {
    if (target) {
      const tx = yaw === 0 && side === "R" ? -Math.abs(target[0]) : F(target[0]);
      const t: V2 = [tx, target[1]];
      const bend: 1 | -1 = tx < sh[0] ? -1 : 1;
      const sol = solveIk2([sh[0], -sh[1]], [t[0], -t[1]], BONES.upperArm, BONES.forearm, bend);
      return {
        elbow: [sol.joints[1]![0], -sol.joints[1]![1]] as V2,
        wrist: [sol.joints[2]![0], -sol.joints[2]![1]] as V2,
      };
    }
    // Start from authored rest arm vectors so gentle motions stay faithful to the sheet
    const uRest: V2 = [base.elbow[0] - base.shoulder[0], base.elbow[1] - base.shoulder[1]];
    const fRest: V2 = [base.wrist[0] - base.elbow[0], base.wrist[1] - base.elbow[1]];
    const swing = limb.pitch * facingDir;
    const elbow = addV(sh, rotV(uRest, swing));
    const wrist = addV(elbow, rotV(fRest, swing - limb.bend * facingDir));
    return { elbow, wrist };
  };

  const armL = solveArm("L", shL, sv["left-arm"], pose.armL, pose.handTargetL);
  const armR = solveArm("R", shR, sv["right-arm"], pose.armR, pose.handTargetR);

  const solveLeg = (hi: V2, base: SheetLeg, limb: { pitch: number; bend: number }, foot: number, ankleTarget?: V2) => {
    let knee: V2;
    let ankle: V2;
    if (ankleTarget) {
      const t: V2 = [F(ankleTarget[0]), ankleTarget[1]];
      const bend: 1 | -1 = facingDir === 1 ? -1 : 1;
      const sol = solveIk2([hi[0], -hi[1]], [t[0], -t[1]], BONES.thigh, BONES.shin, bend);
      knee = [sol.joints[1]![0], -sol.joints[1]![1]];
      ankle = [sol.joints[2]![0], -sol.joints[2]![1]];
    } else {
      const tRest: V2 = [base.knee[0] - base.hip[0], base.knee[1] - base.hip[1]];
      const sRest: V2 = [base.ankle[0] - base.knee[0], base.ankle[1] - base.knee[1]];
      const swing = limb.pitch * facingDir;
      knee = addV(hi, rotV(tRest, swing));
      ankle = addV(knee, rotV(sRest, swing - limb.bend * facingDir));
    }
    const soleY = SHEET.limbStroke / 2;
    const toe = addV(ankle, rotV([F(SHEET.footLength), soleY - ankle[1]], foot * -facingDir));
    return { knee, ankle, toe };
  };

  const legL = solveLeg(hiL, sv["left-leg"], pose.legL, pose.footL, pose.ankleTargetL);
  const legR = solveLeg(hiR, sv["right-leg"], pose.legR, pose.footR, pose.ankleTargetR);

  return {
    joints: {
      hipMid,
      hipL: hiL,
      hipR: hiR,
      shoulderMid,
      shoulderL: shL,
      shoulderR: shR,
      elbowL: armL.elbow,
      elbowR: armR.elbow,
      wristL: armL.wrist,
      wristR: armR.wrist,
      headC,
      kneeL: legL.knee,
      kneeR: legR.knee,
      ankleL: legL.ankle,
      ankleR: legR.ankle,
      footL: legL.toe,
      footR: legR.toe,
      neck,
    },
    view,
    yaw,
    sheetView: sv,
    farSide,
    headRx: sv.head.rx,
    scale,
    facingDir,
  };
};
