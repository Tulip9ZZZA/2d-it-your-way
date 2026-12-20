// CHARACTER REGISTRY — rigs plug in here; core never hardcodes one.
// The stock stickman registers itself in P4; user rigs arrive through
// style/brand packs without touching this file's existing entries.
import type { CharacterCfg } from "../spec/schema.js";
import type { Cmd } from "../render/adapter.js";
import type { FrameState } from "./compose.js";
import type { NormalizedSpec } from "../spec/schema.js";

export interface CharCtx {
  spec: NormalizedSpec;
  st: FrameState;
  /** stage-space x (normalized) resolved for this frame */
  x: number;
  ink: string;
  paper: string;
  lineWidth?: number;
  cmds: Cmd[];
}

export type CharRenderer = (c: CharacterCfg, ctx: CharCtx) => void;

const REGISTRY: Record<string, CharRenderer> = {};

export const registerRig = (name: string, fn: CharRenderer): void => {
  REGISTRY[name] = fn;
};

export const knownRigs = (): string[] => Object.keys(REGISTRY);

export const drawCharacter = (c: CharacterCfg, ctx: CharCtx): void => {
  const fn = REGISTRY[c.rig];
  if (!fn) {
    throw new Error(
      `no renderer for rig "${c.rig}" (registered: ${knownRigs().join(", ") || "none"})`,
    );
  }
  fn(c, ctx);
};
