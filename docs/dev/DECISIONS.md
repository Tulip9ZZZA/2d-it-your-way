# DECISIONS

Append-only. One entry per decision that shapes architecture, licensing, or
quality policy. Status: LOCKED / SUPERSEDED (link the new entry).

## D-001 Renderer: headless Three.js via Puppeteer chrome-headless-shell
- **Status:** LOCKED (2026-12-20)
- Headless Chrome + SwiftShader gives WebGL 2.0 in this sandbox (verified).
- Three.js (MIT) is the spec-mandated core renderer; adapter interface keeps
  future software-raster / Remotion / Hyperframes hosts out of core.
- Consequence: `npm install` pulls a ~120 MB browser; docs must say so and the
  CLI must fail helpfully when a browser is missing.
- Alternative rejected: pure-TS software rasterizer as primary (would double
  rendering work; remains a possible adapter later).

## D-002 Determinism contract
- **Status:** LOCKED (2026-12-20)
- Determinism is a scene-contract property (frame → state, seeded rng, no
  clock, no accumulated state) *verified per run* by the out-of-order pixel
  gate. We never claim bit-determinism across all GPUs.

## D-003 Character strategy: ink3d primary, billboard secondary
- **Status:** LOCKED (2026-12-20)
- Stock stickman is solved in true 3D and drawn with unlit ink materials
  (camera-facing ribbons, round caps, flat head). Billboard mode serves
  painted user characters. One rig math drives both. Rationale: no view-popping,
  true contact shadows, correct from any camera; billboard-only would fight IK
  and shadows. The turnaround atlas remains the proportion + regression
  reference.

## D-004 Spine format: never emit
- **Status:** LOCKED (2026-12-20)
- rigc studied for discipline only. Our rig JSON is original. Avoids Spine
  runtime license entanglement.

## D-005 Remotion: absent by design
- **Status:** LOCKED (2026-12-20)
- Docs explain the seam; license-scan greps for `remotion` in the dependency
  tree and fails if found bundled.

## D-006 Audio deferred
- **Status:** LOCKED (2026-12-20)
- Video-only MP4 in v1; timeline reserves cue slots. Listed in known limitations.

## D-007 Output codecs
- **Status:** LOCKED (2026-12-20)
- H.264 yuv420p, even dimensions enforced by validator; CRF 16 default,
  overridable per render for QA (CRF 0 lossless intermediates).

## D-008 Style packs are data, not code
- **Status:** LOCKED (2026-12-20)
- A style pack = JSON tokens (+ optional textures referenced by path). Loader
  validates against the token schema. User packs can never import core modules.

## D-009 Critic protocol (Gauntlet-lite)
- **Status:** LOCKED (2026-12-20)
- Critic = fresh context, sees artifact paths + reference only, must PICK A/B,
  never score; evidence (frames + ballot + verdict) logged to QUALITY_LOG.md;
  replacement only on head-to-head win; budget-capped rounds.

## D-010 Regression baseline = stock stickman
- **Status:** LOCKED (2026-12-20)
- Golden PNG hashes committed at M3 for: front-view idle, walk contact frame,
  3/4 view. `npm run regression` fails on any drift. Breaking it requires a
  DECISIONS entry with rendered before/after.

## D-011 Quality ratchet round 1 adopted (blind A/B)
- **Status:** LOCKED (2026-12-20)
- stock-ink ink #171513 → #0d0b09, contactOpacity 0.34 → 0.40; contact ellipse
  centered on the heel-toe pad; hip dots 0.8x. Evidence: QUALITY_LOG.md
  (rounds 1-2, blind critic picked the improved set both times).

## D-012 Safe-zone text rule enforced in code
- **Status:** LOCKED (2026-12-20)
- Watermark pad raised to 5.5% of height (inside the 5% title inset + step).
- Deslop probes calibrated to be theme-relative (ring median), because dark
  themes (blueprint) are dark by design; the probe still fails on hard ink.

## D-013 Test runner: node:test
- **Status:** LOCKED (2026-12-20)
- vitest replaced after worker hangs in the target environment. Zero-dep test
  stack, same assertions, faster CI. All 60 contracts ported.

## D-014 PURE-2D rewrite (v0.2.0)
- **Status:** LOCKED (2026-12-20, mission ruling)
- v0.1.0 archived at tag `v0.1.0-3d`. v0.2.0 bans three/WebGL/WebGPU at the
  schema level (banned-key scan) and in CI (dependency scan).
- Camera is (x, y, zoom, roll) + seeded shake; depth = layers × parallax +
  depth lanes. Art animates on twos by default; camera is full-rate (D-016).

## D-015 Renderer: @napi-rs/canvas (Node-native Skia) — evidence-based
- **Status:** LOCKED (2026-12-20) — supersedes D-001
- Evidence (scripts/renderer-spike.mjs, this session):
  | criterion | @napi-rs/canvas | chrome-headless-shell |
  | --- | --- | --- |
  | out-of-order byte-identity | PASS | PASS |
  | ms/frame (1280×720, this scene) | 52.5 | 83.8 |
  | install | 2 s, 5 pkgs, no browser | +170 MB browser download |
  | text fidelity | Inter TTF crisp (visually verified) | system fonts |
  | soft blur / gradients / dashes / alpha | all verified | all verified |
  | license | MIT | Apache-2.0 (+ browser download step) |
- Decision: @napi-rs/canvas is the production renderer; puppeteer removed
  from dependencies after the comparison. The adapter seam (D-017) keeps a
  Chrome adapter possible. Inter ships as TTF (converted from @fontsource
  woff2 with fonttools, SIL OFL 1.1 — license file in assets/fonts/).

## D-016 On-twos art, full-rate camera
- **Status:** LOCKED (2026-12-20)
- `film.step = 2` default: art state sampled at floor(frame/2) into a 24 fps
  container (hand-crafted cel feel); camera evaluated EVERY frame — stepped
  camera reads as lag.

## D-017 Renderer adapter seam
- **Status:** LOCKED (2026-12-20)
- `RendererAdapter` interface: `init(spec) → Renderer`, `renderFrame(frame)
  → PNG bytes`, `dispose()`. Core compositing (spec → draw commands) is
  adapter-independent; adapters only translate draw commands to pixels.

## D-020 (v0.3.0) - Strict deslop warnings-as-failures + pixel overlap & ground coverage probes
- `src/qa/deslop.ts` exits 1 on any finding (including S15 dead holds > 24f).
- Added pixel-level text/ink overlap probe (renders without text, flags > 0.3% non-backdrop pixels inside text bbox) and edge-to-edge ground-line coverage probe.

## D-021 (v0.3.0) - Speed-locked gait, real bench sit contact, bounded jump arms, focusChar pushIn
- `walk`/`run` with `toX` drives gait cycle by actual stage travel in sheet units (0.0 px/frame stance slide).
- `sit` places hips at ~48u with thighs forward and feet grounded at 6u; `jump` bounds front-view arms (`|pitch| <= 0.65`, `bend >= 0.9`).
- `pushIn` with `focusChar` shifts x-anchor toward `subjectX[focusChar]`.

## D-022 (v0.3.0) - Golden regression re-pinned after visual review (R4)
- Visually inspected updated contact sheets (`01-hello-stickman` Round 2 and `mini-spec` frames) after edge-to-edge ground line, opaque head fill, bold hierarchical ink weights, and title/end-card accent bars.
- Re-pinned `test/golden/hashes.json` via `npm run regression -- --update`.

## D-023 (v0.3.0) - Declarative JSON custom rig (`rig: "custom"`) and 9:16 vertical preset
- Added `src/film/custom-rig.ts` so non-stickman characters can be defined 100% in `scene.json` (`examples/05-custom-character`).
- Added `presets/vertical-9x16/preset.json` (`1080x1920`) with portrait safe-zone title scaling (`examples/06-vertical-short`).


## D-031: Owner-authored 16-view STICKMAN_BASE turnaround sheet (v1.0.0-rc1)
- Saved `presets/characters/stickman-base/turnaround-sheet.svg` and parsed it deterministically with `tools/import-sheet.mjs` into `presets/characters/stickman-base/views.json`.
- `tools/verify-sheet.mjs` verified: `16` views (`0..337.5` deg), total height `220u`, head height `40u` (`5.5` heads), identical joint Y coordinates across all 16 views (`head.cy=200`, `shoulder=163`, `elbow=128`, `wrist=98`, `hip=90`, `knee=46`, `ankle=6`, `sole=0` in y-up sheet space).
- Mirror symmetry audit confirmed head, neck, torso outer outline, collar, back spine, arms, legs, and feet mirror across `(yaw, 360 - yaw)`, while `torso.chestTag` (wearer's left chest) is explicitly asymmetric and is never mirrored by shortcut.

## D-032: Golden hash re-pinning for v1.0.0-rc1
- Re-pinned `test/golden/hashes.json` after visually inspecting all 6 example contact sheets (confirming 16-view stickman geometry, F1 turnaround, F2 Studio Bot jump attachment, F3 film copy, F4 bench placement, and the brand-kit end card).

## 2026-12-20 — Re-pin golden hashes for v1.0.0-rc2
- Reason: Intentional, visually verified visual fixes landed in rc2: (1) A1 wave pose arm/elbow fix (`src/rig/stickman.ts`, `src/film/actions.ts`), verified on rendered frames of examples 01, 02, and 04; (2) B5 refined open-corner-wave default end card mark (`src/film/compose.ts`).
- Action: Re-pinned `test/golden/hashes.json` via `npm run regression -- --update` after visual inspection of all updated frames.
