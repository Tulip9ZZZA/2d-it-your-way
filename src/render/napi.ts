// SKIA ADAPTER (@napi-rs/canvas) — the v0.2.0 production renderer (D-015).
// MIT, prebuilt binary, no browser download. Registers the bundled Inter
// TTFs (SIL OFL 1.1, assets/fonts/) once at init.
import type { AdapterRenderer, Cmd, FrameCmds, RendererAdapter } from "./adapter.js";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

const HERE = dirname(fileURLToPath(import.meta.url));

const registerFonts = (): void => {
  // dist/render/napi.js -> assets/fonts is <root>/assets/fonts
  const root = join(HERE, "..", "..");
  for (const name of ["Inter-400.ttf", "Inter-700.ttf"]) {
    const p = join(root, "assets", "fonts", name);
    if (existsSync(p)) GlobalFonts.registerFromPath(p, "Inter");
  }
};

export const napiAdapter: RendererAdapter = {
  name: "napi-rs/canvas",
  init(w: number, h: number): AdapterRenderer {
    registerFonts();
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");

    const exec = (c: Cmd): void => {
      switch (c.op) {
        case "save":
          ctx.save();
          break;
        case "restore":
          ctx.restore();
          break;
        case "alpha":
          ctx.globalAlpha = c.a;
          break;
        case "transform":
          // MULTIPLY: transforms compose (camera ⊗ layer translate ⊗ …)
          ctx.transform(...c.m);
          break;
        case "blur":
          ctx.filter = c.px > 0 ? `blur(${c.px}px)` : "none";
          break;
        case "strokeStyle":
          ctx.strokeStyle = c.c;
          break;
        case "fillStyle":
          ctx.fillStyle = c.c;
          break;
        case "lineWidth":
          ctx.lineWidth = c.w;
          break;
        case "cap":
          ctx.lineCap = c.c;
          break;
        case "join":
          ctx.lineJoin = c.j;
          break;
        case "dash":
          ctx.setLineDash(c.on);
          break;
        case "path": {
          ctx.beginPath();
          for (const s of c.segs) {
            switch (s[0]) {
              case "M":
                ctx.moveTo(s[1]!, s[2]!);
                break;
              case "L":
                ctx.lineTo(s[1]!, s[2]!);
                break;
              case "Q":
                ctx.quadraticCurveTo(s[1]!, s[2]!, s[3]!, s[4]!);
                break;
              case "C":
                ctx.bezierCurveTo(s[1]!, s[2]!, s[3]!, s[4]!, s[5]!, s[6]!);
                break;
              case "A":
                ctx.ellipse(s[1]!, s[2]!, s[3]!, s[4]!, s[5]!, s[6]!, s[7]!);
                break;
              case "Z":
                ctx.closePath();
                break;
            }
          }
          break;
        }
        case "stroke":
          ctx.stroke();
          break;
        case "fill":
          ctx.fill();
          break;
        case "rect":
          ctx.fillRect(c.x, c.y, c.w, c.h);
          break;
        case "text":
          ctx.fillStyle = c.color;
          ctx.font = c.font;
          ctx.textAlign = c.align;
          ctx.textBaseline = c.baseline;
          ctx.fillText(c.text, c.x, c.y);
          break;
      }
    };

    return {
      renderFrame(cmds: FrameCmds): Buffer {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.filter = "none";
        ctx.setLineDash([]);
        ctx.clearRect(0, 0, cmds.w, cmds.h);
        for (const c of cmds.cmds) exec(c);
        ctx.filter = "none";
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        return canvas.toBuffer("image/png");
      },
      dispose(): void {
        /* canvas is GC'd */
      },
      toolchain: "napi-rs/canvas (Skia) + Inter OFL",
    };
  },
};
