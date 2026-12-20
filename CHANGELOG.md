# Changelog

All notable changes to **2D It Your Way** are documented in this file.

## [1.0.0-rc.1] - 2026-12-20

### Added
- Owner-authored 16-view orthographic turnaround sheet (`presets/characters/stickman-base/turnaround-sheet.svg`) parsed deterministically into `presets/characters/stickman-base/views.json` via `tools/import-sheet.mjs` and verified by `tools/verify-sheet.mjs`.
- Smooth eased turn stepping (`toYaw`) across all 16 authored views (`0` to `337.5` deg) with zero 3D yaw math and zero mirror shortcut for asymmetric parts (left-chest tag).
- Optional per-character `facingCue` flag (default `false` so stock sheet stays unchanged).
- Brand kit in `assets/brand/` (CC-BY-4.0): 45-degree framed stickman mark, Inter 700 wordmark, light/dark SVG lockups (mark, horizontal, stacked), favicons (`32`, `180`, `512` PNG), GitHub social card (`1280x640`), README banner, and `docs/brand.md` with trademark note.
- Animated README preview (`assets/preview/demo.gif`, < 3 MB) and rebuilt default `"Made with 2D It Your Way"` end card from the brand kit.
- On-screen text lint (`tools/text-lint.mjs`) failing CI on banned doc-talk words in film copy.
- Cross-platform test runner (`tools/run-tests.mjs`) and Windows + Ubuntu CI matrix on Node 20 and 22.
- Community and legal hygiene: `CHANGELOG.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1), `SECURITY.md`, `assets/fonts/OFL.txt`, `.gitattributes`, and GitHub issue/PR templates.

### Fixed
- **F1**: Rebuilt `examples/04-turnaround` across all 16 authored views with a full 360-degree turn plus head and shoe close-ups.
- **F2**: Fixed Studio Bot leg detachment during jumps in `src/film/custom-rig.ts` and added a part-gap probe test.
- **F3**: Replaced on-screen doc-talk strings across `examples/00..06` and `src/quickstart.ts` with real film copy.
- **F4**: Fixed `examples/02-two-hands-explainer` so the student stands clear of the bench, jumps beside it, then walks over to sit cleanly on the bench.
- Fixed front-view wave arm crossing over the neck in `src/rig/stickman.ts`.
- Moved dev logs into `docs/dev/`, removed root `HANDOFF.md` and `scripts/renderer-spike.mjs`, and removed stale local-path references.

## [0.3.0] - 2026-12-20

### Added
- Strict deslop gate (S15 dead-hold and text/ink overlap treated as failures).
- Speed-locked gait (zero foot slide on camera trucks), sit-contact verification, edge-to-edge ground line, and front-view jump arm tuck.
- Initial turnaround example (`04`), custom JSON character (`05`), and 9:16 vertical short (`06`).
- Blind A/B visual critic harness (`tools/critic-ab.mjs`).

## [0.2.0] - 2026-12-19

### Changed
- Full pure-2D rewrite on `@napi-rs/canvas` (Skia), removing Three.js and all 3D concepts.

## [1.0.0-rc.2] - 2026-12-20
### Fixed
- **A1 (Wave pose)**: Restored open-arm wave in `src/rig/stickman.ts` and `src/film/actions.ts` so the elbow hangs outward/downward and the waving hand clears the head across all wave views (`0, 45, 90, 270, 315`). Added numeric geometry probe in `test/rc2-probes.test.mjs`.
- **A2 (Example 04 close-up framing)**: Adjusted `pushIn` (`0.38`) and `tilt` (`-0.15`) in `examples/04-turnaround/scene.json` so the head never crops at the top edge. Added frame-by-frame headroom probe in `test/rc2-probes.test.mjs`.
- **A3 (CI)**: Kept exact-pixel `gate:smoke` and `regression` on Linux Skia only, added Windows smoke render, added `ffmpeg` installation on Linux and Windows, and added `npm run quickstart`.
- **A4 (`package.json`)**: Added `"prepare": "npm run build"`.
- **A5 (Small-size favicons)**: Built dedicated simplified pixel-grid marks for `favicon-16.png` and `favicon-32.png` (`assets/brand/logo-mark-small.svg`).
- **A6 (`docs/dev/QUALITY_LOG.md`)**: Removed `0-10` scores from Round 3, merged duplicate Round 3 sections, removed stale disk-full note, and logged blind critic verdicts for brand mark and showcase.
- **A7 (`README.md`)**: Added explicit Linux/Windows/macOS platform verification line.

### Added
- Refined open-corner-wave brand kit (`assets/brand/*`, `assets/brand/candidates/*`) with outlined Inter 700 SVG wordmark paths (zero `<text>` elements), full/mono/light/dark/horizontal/stacked/small variants, regenerated banner, social card, and updated default end card in `src/film/compose.ts`.
- Three "You Own It" showcase films (`assets/showcase/01-stock`, `02-your-style`, `03-your-brand`) sharing one 10s shot list with zero `src/` edits: `presets/midnight-poster/tokens.json` (13 lines), `presets/kestrel-press/tokens.json` (12 lines), and custom JSON character Pip the Paper Fox (`npm run showcase`, `docs/own-it.md`).
- Humanized `README.md` with side-by-side showcase GIFs, honest line counts, and `PUSH.md` release checklist.
