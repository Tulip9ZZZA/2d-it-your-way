# Migration Guide

## v0.2.0 -> v0.3.0

### Breaking and behavioral changes

1. **`deslop` warnings are now build failures**:
   - `npm run deslop-check` exits `1` on any finding (including S15 dead holds > 24 frames, pixel-level text/ink overlap > 0.3%, and partial ground-line coverage).
   - If your v0.2.0 scenes had static holds over 24 frames or titles overlapping props/characters, add a motivated camera move or active action beat and move titles into a clear safe zone.
2. **`pushIn` now honors `focusChar`**:
   - In v0.2.0, `pushIn` zoomed toward `(0.5, 0.5)` even when `focusChar` was set. In v0.3.0, `pushIn` smoothly shifts the camera x-anchor toward `subjectX[focusChar]` so off-center characters stay framed during close-ups.
3. **Seated pose (`sit`) and jump arms (`jump`)**:
   - `sit` now places hips at ~48 sheet units (matching a bench prop of height `48/220 * heightFrac`), extends thighs forward, and grounds feet at ankle height `6`.
   - `jump` mid-air arms now tuck cleanly (`|pitch| <= 0.65`, `bend >= 0.9`) instead of splaying star-like.
4. **Speed-locked walk/run gait**:
   - When `walk` or `run` includes `toX`, gait cycle phase is driven by actual stage distance traveled so the planted stance foot does not slide during slow camera trucks.
5. **Grounded props rest ON the lane baseline**:
   - `rect`, `slab`, and `sign` props without an explicit `y` now sit with their bottom edge on `lane.baselineY` instead of centered across it.
6. **Golden regression hashes re-pinned**:
   - `test/golden/hashes.json` was visually reviewed and re-pinned for v0.3.0 after edge-to-edge ground lines, opaque head fills, bold hierarchical ink weights, and title/end-card accent bars.

### New features in v0.3.0

- **8-point turnaround**: `actions[]` now supports typed `view` (`front`, `threeQuarter`, `side`, `backThreeQuarter`, `back`) and `facing` (`1 | -1`) overrides for clean pure-2D turnarounds. See `examples/04-turnaround/scene.json`.
- **JSON-only custom characters**: Set `rig: "custom"` and provide `customRig.parts` in `scene.json` to render non-stickman characters without writing TypeScript. See `examples/05-custom-character/scene.json`.
- **9:16 vertical preset**: `presets/vertical-9x16/preset.json` (`1080x1920`) with automatic portrait safe-zone title sizing. See `examples/06-vertical-short/scene.json`.
- **Real blind A/B critic harness**: `tools/critic-ab.mjs` now shuffles A/B with a hidden key file and checks pixel stats before writing unlabeled sheets.

## v0.1.0 -> v0.2.0

v0.1.0 (Three.js) is archived at git tag `v0.1.0-3d`. Scene specs moved from `version: 1` (3D) to `version: 2` (pure 2D: layers, parallax factors, depth lanes, no 3D vocabulary).
