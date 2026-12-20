# PLAN v0.2.0 — pure-2D rewrite (autoplan: one named owner per coupled concern)

Coupled concerns run SEQUENTIALLY with one owner each; a phase gates only
when its tests are green and its evidence is rendered. Parallel work is
limited to independent items (docs, presets, test authoring).

| # | Concern (coupled chain, sequential) | Owner | Gate |
| --- | --- | --- | --- |
| P0 | Recon + license ledger + rulings | **Recon Owner** (this session) | PROVENANCE.md re-verified from files; OFFICE_HOURS.md rulings; v0.1.0 tagged `v0.1.0-3d` |
| P1 | Scene Spec v2 (schema, validation, migration notes) | **Spec Owner** | failing tests written first → green; spec JSON round-trips; no 3D params (greppable) |
| P2a | 2D rig + FK + analytic 2-bone IK + view tables | **Rig Owner** | unit tests green: bone chains, IK reach/bend, view snapping, pose library |
| P2b | 2D camera (pan/tilt/truck/push-pull log-space/whip/handheld/roll + presets) | **Camera Owner** | unit tests green: easing, log-zoom, arc LUT, seeded shake; camera full-rate on twos |
| P2c | Shadows + lanes + parallax | **Stage Owner** | unit tests green: contact ellipse on lane baseline, affine skew from light dir, parallax factors, lane scale/baseline |
| P3 | Renderer decision + adapter + determinism gate + MP4 encode | **Render Owner** | evidence table Chrome vs @napi-rs/canvas recorded in DECISIONS.md; out-of-order double render byte-identical; frame-exact MP4 written |
| P4 | Stickman port (proportions from sheet, ink look, poses, walk) | **Stickman Owner** | proportions/joints match sheet within tolerance (tested); goldens pinned after review |
| P5 | Style packs as real preset folders | **Style Owner** | 4 folders load through the same API a user pack would use; zero core edits |
| P6 | 3 pure-2D examples rendered to MP4 | **Examples Owner** | 3 MP4s render clean; deslop probes + reads-3D probe pass |
| P7 | 11 skills + agent + docs | **Docs Owner** | skills-lint PASS; README/quickstart/MIGRATION accurate; NOTICE author |
| P8 | QA: critic-ab harness, blind A/B rounds, CI, evidence run | **QA Owner** | all CI scripts exit 0 this session; QUALITY_LOG.md has real rounds; honest report |

Parallel-safe (independent): this file, README drafts, preset token files,
test authoring for already-specified contracts, LICENSE/NOTICE text.

## Test-first map (written before the code they test)

- `test/spec.test.mjs` — schema rejects 3D params (fov, perspective, orbit, meshes), accepts v2 stage/layers/lanes; JSON parse + error paths.
- `test/rig2d.test.mjs` — FK chain positions, IK two-bone analytic solutions (reach, unreachable clamps, bend direction), pose interpolation, view snap table (8-point), symmetric-flip legitimacy.
- `test/camera2d.test.mjs` — easing curves (no linear default), log-space push/pull monotonicity, pan/tilt/truck composition, seeded handheld reproducibility, roll, whip smear determinism, on-twos camera smoothness.
- `test/shadow2d.test.mjs` — contact ellipse on lane baseline (no floating feet), affine skew follows light direction sign, softness→deterministic blur, prop shadows.
- `test/parallax.test.mjs` — layer offset = factor × camera pan; lane baseline y + scale ordering; far layers move less.
- `test/determinism.test.mjs` — same spec twice → byte-identical frames; shuffled order → identical; seeded rng stream stable.
- `test/stickman.test.mjs` — sheet proportions: head ratio 1:5.5, shoulder/hip/elbow/knee/ankle sheet-Y positions within tolerance; foot ground contact.
- `test/probes.test.mjs` — deslop probes (contact shadow presence, stillness, safe zone, easing, reads-3D statics).

## v0.1.0 leftovers fixed in this plan

1. critic-ab → real `tools/critic-ab.mjs` (P8, Q9).
2. empty src dirs → new layout, no empties (Q8).
3. NOTICE author → git identity + flagged (Q10).
4. presets → one real folder per style pack (P5).
5. goldens → pinned to the chosen renderer, toolchain string recorded (P3/P4).
6. test glob + CI additions → `node --test "test/*.test.mjs"`; CI runs
   skills-lint + deslop probes + reads-3D statics (P8).
