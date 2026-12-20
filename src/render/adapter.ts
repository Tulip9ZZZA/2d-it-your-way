// RENDERER ADAPTER SEAM (D-017) — core produces a deterministic DRAW
// COMMAND LIST; adapters translate commands to pixels. A new renderer
// (Chrome, Remotion, Hyperframes…) implements this interface and touches
// nothing in core.

export type Seg =
  | ["M", number, number]
  | ["L", number, number]
  | ["Q", number, number, number, number]
  | ["C", number, number, number, number, number, number]
  | ["A", number, number, number, number, number, number, number] // cx cy rx ry rot a0 a1
  | ["Z"];

export type Cmd =
  | { op: "save" }
  | { op: "restore" }
  | { op: "alpha"; a: number }
  | { op: "transform"; m: [number, number, number, number, number, number] }
  | { op: "blur"; px: number }
  | { op: "strokeStyle"; c: string }
  | { op: "fillStyle"; c: string }
  | { op: "lineWidth"; w: number }
  | { op: "cap"; c: "butt" | "round" | "square" }
  | { op: "join"; j: "miter" | "round" | "bevel" }
  | { op: "dash"; on: number[] }
  | { op: "path"; segs: Seg[] }
  | { op: "stroke" }
  | { op: "fill" }
  | { op: "rect"; x: number; y: number; w: number; h: number }
  | {
      op: "text";
      x: number;
      y: number;
      text: string;
      font: string;
      align: "left" | "center" | "right";
      baseline: "top" | "middle" | "alphabetic";
      color: string;
    };

export interface FrameCmds {
  w: number;
  h: number;
  cmds: Cmd[];
}

export interface AdapterRenderer {
  /** execute one frame's commands and return PNG bytes */
  renderFrame(cmds: FrameCmds): Buffer;
  dispose(): void;
  /** adapter identity, recorded into goldens */
  readonly toolchain: string;
}

export interface RendererAdapter {
  /** one-time setup: canvas creation, font registration */
  init(w: number, h: number): AdapterRenderer;
  readonly name: string;
}
