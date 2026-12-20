// SCENE SPEC v2 — the single declarative contract the agent edits.
// PURE 2D by construction (Hard Rule 2): a banned-key scan rejects any 3D
// vocabulary (fov, perspective, vanishing points, orbit, meshes, WebGL…).
// Depth is faked the 2D way: ordered layers with parallax factors and depth
// lanes that set a character's ground baseline and scale.
//
// Deterministic by construction: every field is a pure function of frame
// number. No wall-clock, no async, no ambient state.

import { DEFAULT_EASING, EASINGS } from "../core/easing.js";

// ---------- banned 3D vocabulary (Hard Rule 2, greppable + testable) ----------

export const BANNED_3D_KEYS = [
  "fov",
  "perspective",
  "vanishingpoint",
  "vanishing-point",
  "orbit",
  "mesh",
  "meshes",
  "webgl",
  "webgpu",
  "three",
  "threed",
  "3d",
] as const;

const walkBanned = (node: unknown, path: string, errors: string[]): void => {
  if (Array.isArray(node)) {
    node.forEach((v, i) => walkBanned(v, `${path}[${i}]`, errors));
    return;
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      const norm = k.toLowerCase().replace(/[_\s]/g, "");
      if ((BANNED_3D_KEYS as readonly string[]).includes(norm)) {
        errors.push(
          `banned 3D key "${k}" at ${path} — pure-2D spec (Hard Rule 2); depth comes from layers/lanes/parallax`,
        );
      }
      walkBanned(v, `${path}.${k}`, errors);
    }
  }
};

// ---------- vocabulary ----------

export const ACTION_VOCABULARY = [
  "idle", // breathe + micro weight shift (the living base layer)
  "look",
  "wave",
  "think",
  "walk",
  "run",
  "point",
  "jump",
  "sit",
] as const;
export type ActionName = (typeof ACTION_VOCABULARY)[number];

export const CAMERA_MOVES = [
  "static",
  "pushIn",
  "pullOut",
  "pan", // signed amount, +right
  "tilt", // signed amount, +up
  "truck", // signed amount, +right, subject-locked
  "whip", // signed amount, ±1 = full-frame whip
  "handheld", // seeded micro-drift; amount = intensity 0..1
  "roll", // signed degrees
  "parallaxDrift", // lateral drift that layers translate by factor
] as const;
export type CameraMove = (typeof CAMERA_MOVES)[number];

export const FLAT_SHAPES = ["rect", "circle", "hill", "slab", "stripe", "poly", "sign"] as const;
export type FlatShape = (typeof FLAT_SHAPES)[number];

export const TITLE_POS = ["lower-third", "center", "upper-third", "safe-box"] as const;

// ---------- types ----------

export interface FilmCfg {
  width: number;
  height: number;
  fps: number;
  step: number; // 1 = ones, 2 = on twos (art steps, camera stays full-rate)
  durationFrames: number;
}

export interface BackdropCfg {
  type: "flat" | "gradient";
  color?: string;
  top?: string;
  bottom?: string;
  paperGrain?: number; // 0..1 deterministic grain strength
}

export interface LayerElement {
  type: FlatShape;
  x: number; // normalized 0..1 stage space
  y: number;
  w?: number;
  h?: number;
  color?: string;
  ink?: boolean;
  seed?: string; // per-element decorative variation
  pts?: [number, number][]; // polygon vertices for type "poly"
}

export interface LayerCfg {
  id: string;
  parallax: number; // 0 = glued to camera, 1 = full-speed lateral travel
  elements?: LayerElement[];
}

export interface LaneCfg {
  id: string;
  baselineY: number; // (0,1) — where feet meet ground on screen
  scale: number; // character scale multiplier (farther = smaller)
}

export const VIEW_NAMES = ["front", "threeQuarter", "side", "backThreeQuarter", "back"] as const;
export type SpecViewName = (typeof VIEW_NAMES)[number];

export interface CustomPartShape {
  type: "rect" | "circle" | "poly";
  part?: "torso" | "head" | "armL" | "armR" | "legL" | "legR";
  x: number; // sheet units relative to character center (y-up from ground, total height 220)
  y: number;
  w?: number;
  h?: number;
  r?: number;
  pts?: [number, number][];
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface CustomRigSpec {
  height?: number; // default 220 sheet units
  shadowWidthFrac?: number;
  parts: CustomPartShape[];
}

export interface CharacterCfg {
  id: string;
  rig: "stickman" | "custom" | string; // stock stickman or declarative JSON custom rig
  lane: string;
  x: number; // normalized stage x
  facing: 1 | -1;
  view?: SpecViewName;
  yaw?: number; // optional exact authored view angle (0..360, snapped to nearest 22.5 deg)
  facingCue?: boolean; // optional subtle nose tick on head; default false (stock sheet unchanged)
  heightFrac?: number; // fraction of frame height at lane scale 1 (default 0.46)
  color?: string;
  customRig?: CustomRigSpec;
}

export interface ActionCfg {
  char: string;
  action: ActionName;
  from: number;
  to: number;
  toX?: number; // walk/run destination (normalized stage x)
  view?: SpecViewName;
  yaw?: number; // authored turnaround view angle (snapped to nearest 22.5 deg)
  toYaw?: number; // ease through intermediate authored views to target yaw
  facing?: 1 | -1;
  intensity?: number; // 0..2 default 1
}

export interface CameraShotCfg {
  from: number;
  to: number;
  move: CameraMove;
  amount?: number; // signed; meaning depends on move
  easing?: string;
  focusChar?: string; // motivated camera: follow this character
  motivation?: string; // why this move exists (deslop asks)
}

export interface TitleCfg {
  text: string;
  from: number;
  to: number;
  pos?: (typeof TITLE_POS)[number];
  size?: "h1" | "h2" | "body";
}

export interface PropCfg {
  id: string;
  type: FlatShape;
  lane: string;
  x: number;
  y?: number; // default: lane baseline
  w?: number;
  h?: number;
  color?: string;
  ink?: boolean;
  seed?: string;
}

export interface BrandCfg {
  name?: string;
  logoText?: string;
  font?: string;
  palette?: Record<string, string>;
  endCard?: boolean;
  endCardText?: string;
}

export interface StyleCfg {
  pack: string;
  overrides?: Record<string, unknown>;
}

export interface SceneSpecV2 {
  version: 2;
  film: FilmCfg;
  style: StyleCfg;
  brand: BrandCfg;
  stage: { backdrop: BackdropCfg; layers: LayerCfg[]; lanes: LaneCfg[] };
  characters: CharacterCfg[];
  actions: ActionCfg[];
  camera: { shots: CameraShotCfg[] };
  titles?: TitleCfg[];
  props?: PropCfg[];
}

/** normalized spec + attached vocabulary for tooling (stripped by specToJson) */
export type NormalizedSpec = SceneSpecV2 & { actionVocabulary: readonly string[] };

// ---------- validation ----------

export interface ValidResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

const checkHex = (v: unknown, at: string, errors: string[]): void => {
  if (v !== undefined && !(typeof v === "string" && HEX.test(v))) {
    errors.push(`${at}: "${v}" is not a hex color`);
  }
};

export const validateSpec = (raw: unknown): ValidResult => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const spec = raw as Partial<SceneSpecV2> & Record<string, unknown>;

  walkBanned(raw, "$", errors);

  if (spec.version !== 2) {
    errors.push(
      `spec version must be 2 (got ${String(spec.version)}) — see MIGRATION.md for v0.1.0 → v0.2.0`,
    );
    return { ok: false, errors, warnings };
  }

  // film
  const f = spec.film ?? ({} as Partial<FilmCfg>);
  if (!isInt(f.width) || f.width < 360 || f.width > 8192) errors.push("film.width must be an integer in [360, 8192]");
  if (!isInt(f.height) || f.height < 360 || f.height > 8192) errors.push("film.height must be an integer in [360, 8192]");
  if (!isInt(f.fps) || ![8, 12, 24, 30].includes(f.fps)) errors.push("film.fps must be one of 8, 12, 24, 30");
  if (!isInt(f.step) || ![1, 2].includes(f.step)) errors.push("film.step must be 1 (ones) or 2 (on twos)");
  if (!isInt(f.durationFrames) || f.durationFrames < 1 || f.durationFrames > 3600) {
    errors.push("film.durationFrames must be an integer in [1, 3600]");
  }

  // stage
  const stage = spec.stage;
  if (!stage || typeof stage !== "object") {
    errors.push("stage is required");
  } else {
    const bd = stage.backdrop;
    if (!bd || !["flat", "gradient"].includes(bd.type)) {
      errors.push('stage.backdrop.type must be "flat" or "gradient"');
    }
    checkHex(bd?.color, "backdrop.color", errors);
    checkHex(bd?.top, "backdrop.top", errors);
    checkHex(bd?.bottom, "backdrop.bottom", errors);
    if (bd?.paperGrain !== undefined && (typeof bd.paperGrain !== "number" || bd.paperGrain < 0 || bd.paperGrain > 1)) {
      errors.push("backdrop.paperGrain must be a number in [0, 1]");
    }

    const layers = stage.layers ?? [];
    const layerIds = new Set<string>();
    layers.forEach((l, i) => {
      if (!l.id) errors.push(`stage.layers[${i}].id is required`);
      else if (layerIds.has(l.id)) errors.push(`duplicate layer id "${l.id}"`);
      else layerIds.add(l.id);
      if (typeof l.parallax !== "number" || l.parallax < 0 || l.parallax > 1) {
        errors.push(`layer "${l?.id ?? i}".parallax must be in [0, 1] (0 = glued to camera, 1 = full travel)`);
      }
    });

    const lanes = stage.lanes ?? [];
    const laneIds = new Set<string>();
    lanes.forEach((l, i) => {
      if (!l.id) errors.push(`stage.lanes[${i}].id is required`);
      else if (laneIds.has(l.id)) errors.push(`duplicate lane id "${l.id}"`);
      else laneIds.add(l.id);
      if (typeof l.baselineY !== "number" || l.baselineY <= 0 || l.baselineY >= 1) {
        errors.push(`lane "${l?.id ?? i}".baselineY must be in (0, 1)`);
      }
      if (typeof l.scale !== "number" || l.scale < 0 || l.scale > 2) {
        errors.push(`lane "${l?.id ?? i}".scale must be in [0, 2]`);
      }
    });

    // characters need their lane
    const chars = spec.characters ?? [];
    const charIds = new Set<string>();
    chars.forEach((c, i) => {
      if (!c.id) errors.push(`characters[${i}].id is required`);
      else if (charIds.has(c.id)) errors.push(`duplicate character id "${c.id}"`);
      else charIds.add(c.id);
      if (!laneIds.has(c.lane ?? "")) errors.push(`character "${c?.id ?? i}" references unknown lane "${c?.lane}"`);
      if (c.facing !== undefined && c.facing !== 1 && c.facing !== -1) {
        errors.push(`character "${c?.id ?? i}".facing must be 1 or -1`);
      }
      if (typeof c.x !== "number" || c.x < -0.5 || c.x > 1.5) {
        errors.push(`character "${c?.id ?? i}".x must be in [-0.5, 1.5]`);
      }
      if (c.rig === "custom" && (!c.customRig || !Array.isArray(c.customRig.parts) || c.customRig.parts.length === 0)) {
        errors.push(`character "${c?.id ?? i}" uses rig "custom" but has no customRig.parts`);
      }
    });

    // props: flat shapes on real lanes
    (spec.props ?? []).forEach((p, i) => {
      if (!FLAT_SHAPES.includes(p.type)) {
        errors.push(`props[${i}].type "${p.type}" is not a flat 2D shape (${FLAT_SHAPES.join(", ")})`);
      }
      if (!laneIds.has(p.lane ?? "")) errors.push(`prop "${p?.id ?? i}" references unknown lane "${p?.lane}"`);
    });
  }

  // actions
  const chars = spec.characters ?? [];
  const charIds = new Set(chars.map((c) => c.id).filter(Boolean) as string[]);
  (spec.actions ?? []).forEach((a, i) => {
    if (!charIds.has(a.char ?? "")) errors.push(`actions[${i}] references unknown character "${a.char}"`);
    if (!ACTION_VOCABULARY.includes(a.action as ActionName)) {
      errors.push(`actions[${i}].action "${a.action}" is not in the vocabulary (${ACTION_VOCABULARY.join(", ")})`);
    }
    if (!isInt(a.from) || !isInt(a.to) || a.from < 0 || a.to > (f.durationFrames ?? Infinity) || a.from >= a.to) {
      errors.push(`actions[${i}] timing must satisfy 0 <= from < to <= durationFrames`);
    }
    if (a.view !== undefined && !VIEW_NAMES.includes(a.view)) {
      errors.push(`actions[${i}].view "${a.view}" must be one of ${VIEW_NAMES.join(", ")}`);
    }
    if (a.yaw !== undefined && !Number.isFinite(a.yaw)) {
      errors.push(`actions[${i}].yaw must be a finite number`);
    }
    if (a.toYaw !== undefined && !Number.isFinite(a.toYaw)) {
      errors.push(`actions[${i}].toYaw must be a finite number`);
    }
  });
  // same-character non-idle overlap = teleport risk
  const byChar = new Map<string, (ActionCfg & { _i: number })[]>();
  (spec.actions ?? []).forEach((a, i) => {
    if (!a.char) return;
    const list = byChar.get(a.char) ?? [];
    list.push({ ...a, _i: i });
    byChar.set(a.char, list);
  });
  for (const [cid, list] of byChar) {
    const busy = list.filter((a) => a.action !== "idle").sort((x, y) => x.from - y.from);
    for (let i = 1; i < busy.length; i++) {
      if (busy[i]!.from < busy[i - 1]!.to) {
        errors.push(
          `character "${cid}" actions ${busy[i - 1]!._i} and ${busy[i]!._i} overlap — a character cannot do two things at once`,
        );
      }
    }
  }

  // camera
  const cam = spec.camera;
  if (!cam || !Array.isArray(cam.shots) || cam.shots.length === 0) {
    errors.push("camera.shots must be a non-empty array");
  } else {
    cam.shots.forEach((s, i) => {
      if (!CAMERA_MOVES.includes(s.move as CameraMove)) {
        errors.push(`camera.shots[${i}].move "${s.move}" unknown (allowed: ${CAMERA_MOVES.join(", ")})`);
      }
      if (!isInt(s.from) || !isInt(s.to) || s.from < 0 || s.to > (f.durationFrames ?? Infinity) || s.from >= s.to) {
        errors.push(`camera.shots[${i}] timing must satisfy 0 <= from < to <= durationFrames`);
      }
      const ease = s.easing ?? DEFAULT_EASING;
      if (ease === "linear") {
        errors.push(`camera.shots[${i}].easing "linear" is banned — deslop S7; use "mechanical" only for machines`);
      } else if (!(ease in EASINGS)) {
        errors.push(`camera.shots[${i}].easing "${ease}" unknown (allowed: ${Object.keys(EASINGS).join(", ")})`);
      }
      if (s.focusChar !== undefined && !charIds.has(s.focusChar)) {
        errors.push(`camera.shots[${i}].focusChar "${s.focusChar}" is not a known character`);
      }
      if (s.move === "handheld" && s.amount !== undefined && (s.amount < 0 || s.amount > 1)) {
        errors.push(`camera.shots[${i}] handheld amount must be in [0, 1]`);
      }
    });
  }

  // titles
  (spec.titles ?? []).forEach((t, i) => {
    if (typeof t.text !== "string" || t.text.trim().length === 0) errors.push(`titles[${i}].text must be non-empty`);
    if (!isInt(t.from) || !isInt(t.to) || t.from < 0 || t.to > (f.durationFrames ?? Infinity) || t.from >= t.to) {
      errors.push(`titles[${i}] timing must satisfy 0 <= from < to <= durationFrames`);
    }
    if (t.pos !== undefined && !TITLE_POS.includes(t.pos)) {
      errors.push(`titles[${i}].pos must be one of ${TITLE_POS.join(", ")}`);
    }
  });

  // brand palette hexes
  const palette = spec.brand?.palette;
  if (palette) {
    for (const [k, v] of Object.entries(palette)) checkHex(v, `brand.palette.${k}`, errors);
  }

  return { ok: errors.length === 0, errors, warnings };
};

// ---------- normalization ----------

export const normalizeSpec = (raw: unknown): NormalizedSpec => {
  const r = validateSpec(raw);
  if (!r.ok) {
    throw new Error(`invalid spec:\n- ${r.errors.join("\n- ")}`);
  }
  const s = structuredClone(raw) as SceneSpecV2;
  s.style = { pack: s.style?.pack ?? "stock-ink", overrides: s.style?.overrides };
  s.brand = { endCard: s.brand?.endCard ?? true, font: s.brand?.font ?? "Inter", ...s.brand };
  s.film = { ...s.film, fps: s.film?.fps ?? 24, step: s.film?.step ?? 2 };
  if (!s.camera.shots.length) {
    s.camera.shots = [{ from: 0, to: s.film.durationFrames, move: "static" }];
  }
  s.stage.layers = (s.stage.layers ?? []).map((l) => ({ elements: [], ...l }));
  s.stage.lanes = s.stage.lanes ?? [{ id: "near", baselineY: 0.82, scale: 1 }];
  s.characters = (s.characters ?? []).map((c) => ({
    heightFrac: 0.46,
    facingCue: false,
    ...c,
  })) as CharacterCfg[];
  s.actions = (s.actions ?? []).map((a) => ({ intensity: 1, ...a }));
  s.camera.shots = s.camera.shots.map((sh) => ({
    easing: DEFAULT_EASING,
    ...sh,
  }));
  return { ...s, actionVocabulary: ACTION_VOCABULARY };
};

/** JSON with helper fields stripped (actionVocabulary etc. never serialized) */
export const specToJson = (spec: unknown): string => {
  const clone = structuredClone(spec) as Record<string, unknown>;
  delete clone.actionVocabulary;
  return JSON.stringify(clone, null, 2);
};
