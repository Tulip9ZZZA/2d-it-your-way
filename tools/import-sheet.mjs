#!/usr/bin/env node
// Deterministic parser: presets/characters/stickman-base/turnaround-sheet.svg -> views.json
// Zero hand-copied numbers: every coordinate, stroke width, and draw order is read from the SVG.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const svgPath = resolve(process.argv[2] ?? "presets/characters/stickman-base/turnaround-sheet.svg");
const outPath = resolve(process.argv[3] ?? "presets/characters/stickman-base/views.json");
const svg = readFileSync(svgPath, "utf8");

const num = (s, name) => {
  const m = s.match(new RegExp(`\\b${name}="([^"]+)"`));
  if (!m) throw new Error(`missing attribute ${name} in: ${s.slice(0, 80)}`);
  return Number(m[1]);
};
const str = (s, name) => {
  const m = s.match(new RegExp(`\\b${name}="([^"]+)"`));
  return m ? m[1] : undefined;
};

// Parse ruler height (0..5.5 HEADS)
const rulerMatch = svg.match(/<g id="ruler-row-1">([\s\S]*?)<\/g>/);
if (!rulerMatch) throw new Error("missing ruler-row-1 in turnaround SVG");
const rulerLines = [...rulerMatch[1].matchAll(/<line\b[^>]*>/g)].map((m) => m[0]);
const vLine = rulerLines.find((l) => num(l, "x1") === num(l, "x2"));
const totalHeight = Number((num(vLine, "y2") - num(vLine, "y1")).toFixed(4));
const hLines = rulerLines.filter((l) => num(l, "y1") === num(l, "y2")).map((l) => num(l, "y1"));
const headHeight = Number((hLines[1] - hLines[0]).toFixed(4));

const yUp = (svgY) => Number((totalHeight - svgY).toFixed(4));

// Parse each <g id="view-..." data-yaw="...">
const viewRe = /<g\b[^>]*\bdata-yaw="([^"]+)"[^>]*>([\s\S]*?)<\/g>\s*(?=<g\b[^>]*\bdata-yaw=|<\/svg>)/g;
const views = [];

for (const vm of svg.matchAll(viewRe)) {
  const yaw = Number(vm[1]);
  const body = vm[2];
  const drawOrder = [];
  const parts = {};

  const partRe = /<g\b[^>]*\bdata-part="([^"]+)"[^>]*>([\s\S]*?)<\/g>/g;
  for (const pm of body.matchAll(partRe)) {
    const partName = pm[1];
    const pBody = pm[2];
    drawOrder.push(partName);

    if (partName === "head") {
      const el = pBody.match(/<ellipse\b[^>]*>/)[0];
      parts.head = {
        cx: num(el, "cx"),
        cy: yUp(num(el, "cy")),
        rx: num(el, "rx"),
        ry: num(el, "ry"),
        sw: num(el, "stroke-width"),
      };
    } else if (partName === "neck") {
      const el = pBody.match(/<rect\b[^>]*>/)[0];
      const yTop = num(el, "y");
      const h = num(el, "height");
      parts.neck = {
        x: num(el, "x"),
        yBottom: yUp(yTop + h),
        yTop: yUp(yTop),
        w: num(el, "width"),
        h,
        sw: num(el, "stroke-width"),
      };
    } else if (partName === "torso") {
      const pEl = pBody.match(/<path\b[^>]*>/)[0];
      const torso = { d: str(pEl, "d"), sw: num(pEl, "stroke-width") };
      const col = pBody.match(/<polyline\b[^>]*>/);
      if (col) {
        const pts = str(col[0], "points")
          .trim()
          .split(/\s+/)
          .map((pair) => {
            const [x, y] = pair.split(",").map(Number);
            return [x, yUp(y)];
          });
        torso.collar = { pts, sw: num(col[0], "stroke-width") };
      }
      const tag = pBody.match(/<rect\b[^>]*>/);
      if (tag) {
        const ty = num(tag[0], "y");
        const th = num(tag[0], "height");
        torso.chestTag = { x: num(tag[0], "x"), yBottom: yUp(ty + th), w: num(tag[0], "width"), h: th };
      }
      const spine = pBody.match(/<line\b[^>]*>/);
      if (spine) {
        torso.backSpine = {
          x1: num(spine[0], "x1"),
          y1: yUp(num(spine[0], "y1")),
          x2: num(spine[0], "x2"),
          y2: yUp(num(spine[0], "y2")),
          sw: num(spine[0], "stroke-width"),
        };
      }
      parts.torso = torso;
    } else if (partName === "left-arm" || partName === "right-arm") {
      const lines = [...pBody.matchAll(/<line\b[^>]*>/g)].map((m) => m[0]);
      const circles = [...pBody.matchAll(/<circle\b[^>]*>/g)].map((m) => m[0]);
      const ellipses = [...pBody.matchAll(/<ellipse\b[^>]*>/g)].map((m) => m[0]);
      const handEl = ellipses[0];
      const rotMatch = (str(handEl, "transform") ?? "").match(/rotate\(([-\d.]+)/);
      const arm = {
        shoulder: [num(lines[0], "x1"), yUp(num(lines[0], "y1"))],
        elbow: [num(lines[0], "x2"), yUp(num(lines[0], "y2"))],
        wrist: [num(lines[1], "x2"), yUp(num(lines[1], "y2"))],
        limbSw: num(lines[0], "stroke-width"),
        shoulderR: num(circles[0], "r"),
        elbowR: num(circles[1], "r"),
        hand: {
          cx: num(handEl, "cx"),
          cy: yUp(num(handEl, "cy")),
          rx: num(handEl, "rx"),
          ry: num(handEl, "ry"),
          rot: rotMatch ? Number(rotMatch[1]) : 0,
          sw: num(handEl, "stroke-width"),
        },
      };
      if (ellipses[1]) {
        arm.thumb = {
          cx: num(ellipses[1], "cx"),
          cy: yUp(num(ellipses[1], "cy")),
          rx: num(ellipses[1], "rx"),
          ry: num(ellipses[1], "ry"),
          sw: num(ellipses[1], "stroke-width"),
        };
      }
      parts[partName] = arm;
    } else if (partName === "left-leg" || partName === "right-leg") {
      const lines = [...pBody.matchAll(/<line\b[^>]*>/g)].map((m) => m[0]);
      const circles = [...pBody.matchAll(/<circle\b[^>]*>/g)].map((m) => m[0]);
      const footEl = pBody.match(/<path\b[^>]*>/)[0];
      const d = str(footEl, "d");
      // Extract soleY from first coordinate of foot path
      const soleMatch = d.match(/^M\s+[-\d.]+\s+([-\d.]+)/);
      parts[partName] = {
        hip: [num(lines[0], "x1"), yUp(num(lines[0], "y1"))],
        knee: [num(lines[0], "x2"), yUp(num(lines[0], "y2"))],
        ankle: [num(lines[1], "x2"), yUp(num(lines[1], "y2"))],
        soleY: soleMatch ? yUp(Number(soleMatch[1])) : 0,
        limbSw: num(lines[0], "stroke-width"),
        hipR: num(circles[0], "r"),
        kneeR: num(circles[1], "r"),
        foot: { d, sw: num(footEl, "stroke-width") },
      };
    }
  }

  views.push({ yaw, drawOrder, ...parts });
}

views.sort((a, b) => a.yaw - b.yaw);
if (views.length !== 16) throw new Error(`expected 16 views, parsed ${views.length}`);

const out = {
  source: "presets/characters/stickman-base/turnaround-sheet.svg",
  totalHeight,
  headHeight,
  headsTall: Number((totalHeight / headHeight).toFixed(4)),
  viewCount: views.length,
  views,
};

writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`imported ${views.length} views -> ${outPath} (height=${totalHeight}u, head=${headHeight}u)`);
