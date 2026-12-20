# Contributing

## The rules that make this repo safe to touch
1. **Hard Rule 1 — clean-room licensing.** Every external source goes in
   PROVENANCE.md with its verified license. MIT/Apache/BSD/ISC/CC0 may be
   read and adapted (keep notices). No-license or GPL-family = study-only.
   `npm run license-scan` fails CI on incompatible dependencies.
2. **Hard Rule 2 — pure 2D.** No three/WebGL/WebGPU/perspective anywhere.
   The schema rejects 3D vocabulary; the CI dependency scan rejects 3D
   packages; the deslop reads-3D probe checks rendered frames.
3. **No "done" without rendered evidence.** Frames from the deterministic
   pipeline, not browser screenshots. PROGRESS.md stays honest, failures
   stay listed until understood.
4. **Tests first for deterministic logic** (rig math, camera, shadows,
   determinism). The Gauntlet-lite blind A/B ratchet is ONLY for looks
   (ink, style packs, shot feel) — never for math that tests can judge.
5. **Adapters never touch core.** Core emits draw commands; renderers
   translate them.

## Dev loop
```bash
npm install
npm test          # build + unit tests
npm run gate:smoke
npm run ci        # everything CI runs
```
Style: TypeScript strict, ESM, no test frameworks beyond node:test.
