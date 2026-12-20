# Known Limitations (v0.3.0)

Honest list of what this framework does NOT do yet:

1. **Minimalist stock look vs hand-illustrated animation**: Out of the box, the stock stickman on flat 2D shapes loses head-to-head in blind A/B tests against fully hand-illustrated shorts (such as SickFiber `ep01`) on character illustration richness, set dressing, and atmospheric lighting pools. See `QUALITY_LOG.md`. You are expected to bring your own character art and style pack for production shorts.
2. **No audio track muxing**: Rendered MP4s contain video only. Mix narration, SFX, or music externally with `ffmpeg` or an NLE.
3. **Rigid-part custom JSON rigs**: `rig: "custom"` (`customRig.parts`) animates rigid flat shapes (`rect`, `circle`, `poly`) attached to body parts (`torso`, `head`, `armL`, `armR`, `legL`, `legR`). It does not yet support curved Bezier limb bends, soft-body deformation, or custom IK chains from JSON alone.
4. **Stepped turnaround switching**: Turnaround views (`front`, `threeQuarter`, `side`, `backThreeQuarter`, `back` + symmetric flips) snap cleanly between authored 2D angles rather than morphing in-between frames.
5. **No built-in lip sync or facial expressions**: The stock stickman is intentionally faceless (No-Taswir friendly). Facial rigging is left to user packs.
6. **Single-line titles**: `titles[]` renders single-line screen-space titles in safe zones; automatic multi-line word wrapping is not implemented yet.
7. **Remotion is optional and not bundled**: Because Remotion uses a company license for larger organizations, it is never included as a dependency. Users who want Remotion must install it themselves and write an adapter against `src/render/adapter.ts`.
8. **Toolchain-pinned golden hashes**: `test/golden/hashes.json` pins exact PNG hashes for `@napi-rs/canvas` (Skia) + bundled Inter OFL on Linux x86_64. Upgrading Skia or font rasterizers requires visual review and `npm run regression -- --update`.
