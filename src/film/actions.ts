// ACTION POSE LIBRARY - every spec action maps to a pure pose function.
// A pose is view-agnostic; the rig interprets it per view (front = lateral
// gestures, side = sagittal swing). All timing is a pure function of
// (artFrame, u, travelSheetUnits) with u = raw progress through the action.
//
// Acting notes: continuous living motion - breathe always; anticipate before
// a beat; settle with follow-through, never elastic bounce.

export interface LimbPose {
  /** swing angle in the screen plane, radians, 0 = straight down */
  pitch: number;
  /** joint bend, radians (elbow/knee), positive = natural bend direction */
  bend: number;
}

export interface PoseSpec {
  /** pelvis height offset from default, sheet units, +up */
  rootLift: number;
  /** lateral hip sway, sheet units, +character-right */
  sway: number;
  /** torso lean from vertical, radians, +forward */
  lean: number;
  /** head nod, -1 down .. +1 up */
  headNod: number;
  /** head yaw, -1 left .. +1 right (character-relative) */
  headYaw: number;
  armL: LimbPose;
  armR: LimbPose;
  legL: LimbPose;
  legR: LimbPose;
  /** foot pitch: 0 flat, +toe pointed */
  footL: number;
  footR: number;
  /** hand target override in sheet space (origin at ground under pelvis,
   * y up) - arms solve IK to reach it when present */
  handTargetL?: [number, number];
  handTargetR?: [number, number];
  /** ankle target override (sheet space, y-up) - legs solve IK to a pinned
   * ground contact when present (walk/run gait pinning) */
  ankleTargetL?: [number, number];
  ankleTargetR?: [number, number];
  /** compression for sit/jump, 0 none .. 1 deep */
  crouch: number;
}

export const ACTION_VOCAB_LOCAL = [
  "idle", "look", "wave", "think", "walk", "run", "point", "jump", "sit",
] as const;
export type LocalAction = (typeof ACTION_VOCAB_LOCAL)[number];

const base = (): PoseSpec => ({
  rootLift: 0,
  sway: 0,
  lean: 0,
  headNod: 0,
  headYaw: 0,
  armL: { pitch: 0, bend: 0.12 },
  armR: { pitch: 0, bend: 0.12 },
  legL: { pitch: 0, bend: 0 },
  legR: { pitch: 0, bend: 0 },
  footL: 0,
  footR: 0,
  crouch: 0,
});

const SHOULDER_Y = 163; // shoulder height above ground (sheet units)
const WALK_CYCLE = 48; // art frames per full gait cycle (2 steps)
export const RUN_CYCLE = 28;

const GROUND_Y = 6; // ankle height at flat contact (sheet units)
const TWO_PI = Math.PI * 2;

/**
 * Gait with SPEED-LOCKED CONTACT PINNING:
 * During stance [0, pi], ankle local X moves linearly from +half to -half
 * (-stride over pi rad). When driven by travelSheetUnits, phase = (travel / stride) * pi,
 * so world_ankle_x = travel + ankle_local_x stays mathematically locked (0 px/frame slide).
 */
const gait = (
  frame: number,
  cycle: number,
  stride: number,
  armSwing: number,
  bobAmp: number,
  lean: number,
  travelSheetUnits?: number,
): PoseSpec => {
  const rawPhase =
    travelSheetUnits !== undefined
      ? (Math.abs(travelSheetUnits) / stride) * Math.PI
      : (frame / cycle) * TWO_PI;
  const p = ((rawPhase % TWO_PI) + TWO_PI) % TWO_PI;
  const s = base();
  const half = stride / 2;

  const anklePath = (phase: number): [number, number] => {
    const ph = ((phase % TWO_PI) + TWO_PI) % TWO_PI;
    // stance = [0, pi]: linear travel back relative to pelvis -> zero world slide
    if (ph < Math.PI) {
      return [half - (ph / Math.PI) * stride, GROUND_Y];
    }
    // swing = [pi, 2*pi]: back -> front with a clean lift arc
    const k = (ph - Math.PI) / Math.PI;
    return [-half + stride * k, GROUND_Y + 9.5 * Math.sin(k * Math.PI)];
  };

  s.ankleTargetL = anklePath(p);
  s.ankleTargetR = anklePath(p + Math.PI);

  // foot pitch: flat during planted stance, gentle toe-off and swing clearance
  const footPitch = (phase: number): number => {
    const ph = ((phase % TWO_PI) + TWO_PI) % TWO_PI;
    if (ph < Math.PI * 0.8) return 0;
    if (ph < Math.PI) return 0.25 * ((ph - Math.PI * 0.8) / (Math.PI * 0.2));
    return 0.28 * Math.sin(((ph - Math.PI) / Math.PI) * Math.PI);
  };
  s.footL = footPitch(p);
  s.footR = footPitch(p + Math.PI);

  // arms counter-swing
  s.armL = { pitch: -armSwing * Math.sin(p), bend: 0.22 + 0.12 * Math.sin(p) };
  s.armR = { pitch: armSwing * Math.sin(p), bend: 0.22 - 0.12 * Math.sin(p) };

  // pelvis: highest at passing (p = pi/2, 3pi/2), dips at contact so IK
  // always stays strictly inside thigh+shin reach
  s.rootLift = bobAmp * (0.5 - 0.5 * Math.cos(p * 2)) - 4.2;
  s.sway = 1.0 * Math.sin(p);
  s.lean = lean;
  s.headNod = 0.06 * Math.sin(p * 2);
  return s;
};

type PoseFn = (frame: number, u: number, travelSheetUnits?: number) => PoseSpec;

const POSES: Record<LocalAction, PoseFn> = {
  idle: (frame) => {
    const t = frame / 24;
    const s = base();
    s.rootLift = 1.15 * Math.sin(t * 1.75);
    s.sway = 0.55 * Math.sin(t * 0.55);
    s.headNod = 0.05 * Math.sin(t * 0.9);
    s.headYaw = 0.08 * Math.sin(t * 0.33);
    s.armL.bend = 0.12 + 0.05 * Math.sin(t * 1.75);
    s.armR.bend = 0.12 + 0.05 * Math.sin(t * 1.75 + 0.7);
    return s;
  },
  look: (_frame, u) => {
    const s = base();
    const ease = u < 0.22 ? -0.35 * (u / 0.22) : (u - 0.22) / 0.78;
    s.headYaw = -0.3 + 1.3 * ease;
    s.lean = 0.02 + 0.03 * Math.sin(u * Math.PI);
    s.armL.bend = 0.14;
    s.armR.bend = 0.16;
    return s;
  },
  wave: (frame, u) => {
    const s = base();
    const raise = Math.min(1, u / 0.2);
    const flutter = Math.max(0, Math.min(1, (u - 0.15) / 0.65));
    const settle = Math.max(0, (u - 0.85) / 0.15);
    const lift = raise * (1 - settle * 0.9);
    s.headYaw = 0.12 * lift;
    s.armR.bend = 0.2;
    s.handTargetR = [
      39.5 + 6.5 * Math.sin(frame * 0.55) * flutter,
      SHOULDER_Y + 32 * lift + 8 * (1 - lift),
    ];
    s.armL = { pitch: 0.1, bend: 0.2 };
    s.lean = -0.02 * lift;
    return s;
  },
  think: (frame, u) => {
    const s = base();
    const settle = Math.min(1, u / 0.3);
    s.handTargetR = [14 * settle, 178 * settle + 120 * (1 - settle)];
    s.headNod = 0.22 * settle + 0.03 * Math.sin(frame * 0.4);
    s.headYaw = 0.15 * settle;
    s.lean = 0.05 * settle;
    s.armL = { pitch: 0.12, bend: 0.3 * settle };
    return s;
  },
  walk: (frame, _u, travel) => gait(frame, WALK_CYCLE, 26, 0.38, 2.4, 0.055, travel),
  run: (frame, _u, travel) => gait(frame, RUN_CYCLE, 36, 0.62, 5.2, 0.16, travel),
  point: (_frame, u) => {
    const s = base();
    const extend = Math.min(1, u / 0.3) * (u > 0.85 ? 1 - ((u - 0.85) / 0.15) * 0.3 : 1);
    s.handTargetR = [56 * extend, SHOULDER_Y - 4 * extend];
    s.headYaw = 0.2 * extend;
    s.lean = 0.04 * extend;
    s.armL = { pitch: 0.1, bend: 0.16 };
    return s;
  },
  jump: (_frame, u) => {
    const s = base();
    // anticipation crouch -> compact athletic air tuck -> landing absorb
    if (u < 0.25) {
      const k = u / 0.25;
      s.crouch = 0.42 * k;
      s.lean = 0.12 * k;
      s.armL = { pitch: 0.42 * k, bend: 0.45 * k + 0.15 };
      s.armR = { pitch: -0.42 * k, bend: 0.45 * k + 0.15 };
      s.ankleTargetL = [2, GROUND_Y];
      s.ankleTargetR = [-2, GROUND_Y];
    } else if (u < 0.75) {
      const k = (u - 0.25) / 0.5;
      const air = Math.sin(k * Math.PI);
      s.rootLift = 52 * air;
      // tucked knees, bounded arms with bent elbows (never star-like T-pose)
      s.legL = { pitch: 0.48 * air, bend: 1.35 * air };
      s.legR = { pitch: 0.22 * air, bend: 1.45 * air };
      s.footL = 0.45 * air;
      s.footR = 0.45 * air;
      s.armL = { pitch: -0.58 * air, bend: 0.95 * air + 0.15 };
      s.armR = { pitch: 0.58 * air, bend: 0.95 * air + 0.15 };
      s.lean = 0.04 * air;
    } else {
      const k = (u - 0.75) / 0.25;
      const abs = Math.sin(k * Math.PI);
      s.crouch = 0.34 * abs;
      s.lean = 0.1 * abs;
      s.ankleTargetL = [3, GROUND_Y];
      s.ankleTargetR = [-3, GROUND_Y];
      s.armL = { pitch: 0.35 * abs, bend: 0.45 * abs + 0.15 };
      s.armR = { pitch: -0.35 * abs, bend: 0.45 * abs + 0.15 };
    }
    return s;
  },
  sit: (_frame, u) => {
    const s = base();
    const k = Math.min(1, u / 0.35);
    // Real seat contact: hips drop to seat height (~48u = knee height),
    // thighs extend forward horizontally, shins vertical, feet flat on ground.
    s.crouch = (42 / 52) * k;
    s.ankleTargetL = [40 * k, GROUND_Y];
    s.ankleTargetR = [35 * k, GROUND_Y];
    s.footL = 0;
    s.footR = 0;
    s.lean = 0.05 * k;
    s.armL = { pitch: 0.42 * k, bend: 0.85 * k };
    s.armR = { pitch: 0.32 * k, bend: 0.85 * k };
    s.rootLift = 0.6 * Math.sin(u * Math.PI * 2);
    return s;
  },
};

export const getPose = (
  action: string,
  frame: number,
  u: number,
  travelSheetUnits?: number,
): PoseSpec => {
  const fn = POSES[action as LocalAction];
  if (!fn) {
    throw new Error(`unknown action "${action}" (vocabulary: ${ACTION_VOCAB_LOCAL.join(", ")})`);
  }
  return fn(frame, u, travelSheetUnits);
};

export const walkCycleFrames = (): number => WALK_CYCLE;
