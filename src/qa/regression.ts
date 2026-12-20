// REGRESSION GOLDENS — pins pixel hashes for chosen frames so any visual
// change to the stock look is a REVIEWED event, never an accident.
// Update deliberately: npm run regression -- --update
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { normalizeSpec } from "../spec/schema.js";
import { composeFrame } from "../film/compose.js";
import { napiAdapter } from "../render/napi.js";
import { loadStyleTokens } from "../style/packs.js";
import { registerStockRigs } from "../film/stickman.js";

const GOLDEN_FILE = "test/golden/hashes.json";
const sha16 = (b: Buffer): string => createHash("sha256").update(b).digest("hex").slice(0, 16);

const TARGETS: { spec: string; frames: number[] }[] = [
  { spec: "test/golden/mini-spec.json", frames: [0, 13, 31] },
  { spec: "examples/01-hello-stickman/scene.json", frames: [0, 30, 90, 125] },
];

const update = process.argv.includes("--update");

const run = (): number => {
  registerStockRigs();
  const stored = existsSync(GOLDEN_FILE)
    ? (JSON.parse(readFileSync(GOLDEN_FILE, "utf8")) as {
        toolchain: string;
        targets: Record<string, Record<string, string>>;
      })
    : null;
  const golden: Record<string, Record<string, string>> = stored?.targets ?? {};
  let fail = 0;
  for (const t of TARGETS) {
    const spec = normalizeSpec(JSON.parse(readFileSync(t.spec, "utf8")));
    const style = loadStyleTokens(spec.style.pack, spec.style.overrides);
    const renderer = napiAdapter.init(spec.film.width, spec.film.height);
    const key = t.spec;
    try {
      const hashes: Record<string, string> = golden[key] ?? {};
      for (const f of t.frames) {
        const h = sha16(renderer.renderFrame(composeFrame(spec, f, style)));
        if (update || !golden[key]) {
          hashes[String(f)] = h;
          console.log(`pinned ${key} frame ${f} -> ${h}`);
        } else {
          const expect = hashes[String(f)];
          if (expect === undefined) {
            console.error(`no golden for ${key} frame ${f} — run: npm run regression -- --update`);
            fail++;
          } else if (expect !== h) {
            console.error(`REGRESSION ${key} frame ${f}:\n  expected ${expect}\n  actual   ${h}`);
            fail++;
          } else {
            console.log(`ok ${key} frame ${f}`);
          }
        }
      }
      golden[key] = hashes;
    } finally {
      renderer.dispose();
    }
  }
  if (update || !existsSync(GOLDEN_FILE)) {
    const out = {
      toolchain: "napi-rs/canvas (Skia) + Inter OFL",
      updated: new Date().toISOString().slice(0, 10),
      targets: golden,
    };
    writeFileSync(GOLDEN_FILE, JSON.stringify(out, null, 2) + "\n");
    console.log(`goldens written to ${GOLDEN_FILE}`);
  }
  if (fail > 0) {
    console.error(`regression FAIL (${fail})`);
    return 1;
  }
  console.log("regression PASS");
  return 0;
};

process.exit(run());
