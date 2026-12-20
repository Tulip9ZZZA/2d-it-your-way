# Architecture

```
scene.json ─▶ normalize/validate (spec/schema.ts)
                │  pure frame math: easing/rng (core) · rig+IK (rig) ·
                │  2D camera (camera) · shadows/lanes (shadow, stage)
                ▼
        compose.ts — spec + frame ➞ DRAW COMMANDS (JSON-able)
                ▼
        RendererAdapter seam (render/adapter.ts)
                ├─ napi.ts  @napi-rs/canvas (Skia)  ◀── ships
                └─ (Chrome / Remotion adapters possible, never required)
                ▼
        PNG frames ─▶ ffmpeg (host/encode.ts) ─▶ frame-exact MP4
```

- **Determinism by contract:** frame → state, seeded rng, no clock. Verified
  per run by the out-of-order byte gate (`src/qa/gate.ts`).
- **Adapters never touch core:** core emits draw commands; adapters translate
  them to pixels.
- **Style packs are data:** `presets/<pack>/tokens.json`; user packs load
  through the same loader. Brand packs ride the spec.
- **QA is part of the pipeline:** gate (determinism), regression (goldens),
  deslop probes (contact shadows, stillness, safe zones, easing, reads-3D),
  license scan, skills lint. `npm run ci` runs everything.
