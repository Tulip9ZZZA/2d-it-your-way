# PROVENANCE — Clean-Room Source Ledger

Every third-party source studied is logged below and verified directly from its license file.
Rule: MIT / Apache-2.0 / BSD / ISC / CC0 may be read and adapted (notices kept). No license, GPL-family, or unclear = study-only (ideas only, never copy text or code).

## Owner-Authored Original Assets (v1.0.0-rc1, CC-BY-4.0)

| Asset | Path | License | Notes |
| --- | --- | --- | --- |
| `STICKMAN_BASE` 16-View Orthographic Turnaround Atlas | `presets/characters/stickman-base/turnaround-sheet.svg` | **CC-BY-4.0** (Copyright 2026 Sulaiman) | Owner-authored original 16-view (`0..337.5` deg, 5.5 heads = 220u tall) orthographic turnaround SVG. Deterministically parsed into `views.json` by `tools/import-sheet.mjs` and verified by `tools/verify-sheet.mjs`. |
| Brand Kit (SVGs, Favicons, Social Card, Banner) | `assets/brand/*` | **CC-BY-4.0** (Copyright 2026 Sulaiman) | Derived from the owner's `45 deg` `STICKMAN_BASE` view + Inter Bold wordmark (`tools/build-brand-kit.mjs`). See `docs/brand.md` for trademark note. |

## Verified Third-Party Sources

| Source | Archive | License (verified from file) | Ideas learned | Where they landed |
| --- | --- | --- | --- | --- |
| sickfiber-cinema-2d | `sickfiber-cinema-2d-skill (1).zip` | **MIT** (`LICENSE`, "Copyright (c) 2026 SickFiber") | deterministic `renderAt(t)` Canvas2D contract; 12fps-on-twos with full-rate camera; S1-S15 deslop registry; contact-sheet QA; steep film easing | `src/qa/deslop`, `src/stage`, `src/core/easing`, `docs/dev/QUALITY_LOG.md`. Blind A/B reference only; zero art or brand copied. |
| anidoodle | `anidoodle-main.zip` | **Apache-2.0** (`LICENSE` + `NOTICE`, "Copyright 2026 Alex Greenshpun") | animation principles as enforceable checks; NOTICE form | `NOTICE` structure; craft-check philosophy. |
| rea | `rea-main.zip` | **MIT** (`LICENSE`, "Copyright (c) 2026 morluto") | third-party notices and packaging discipline | packaging discipline only. |
| gstack | `gstack-main.zip` | **MIT** (`LICENSE`, "Copyright (c) 2026 Garry Tan") | docs-drift CI checks | `tools/skills-lint.mjs`, CI. |
| cinematic-skill-main | `cinematic-skill-main.zip` | **MIT** (`LICENSE` verified) | general pacing concepts | ideas only; zero code copied. |
| plugins-main | `plugins-main.zip` | per-plugin **MIT** / unlicensed subdirs -> study-only | agent structure ideas | `agent/AGENT.md` layout only; zero code copied. |
| 2d-character-viewpoint-director | `2d-character-viewpoint-director-skill.zip` | **NO LICENSE FILE** -> study-only | authored view-yaw tables, no-front-fallback, flip only for verified-symmetric parts | `src/rig/stickman.ts` (re-expressed from scratch on owner's 16-view SVG). Zero code/text copied. |
| cinema-directing-camera-kit | `cinema-directing-camera-kit.zip` | **NO LICENSE FILE** -> study-only | camera-move motivation, full-rate camera on twos, screen-space text pinning | `src/camera`, `src/qa/deslop`. Zero code/text copied. |
| `core-main.zip` / `rigging-core` | `core-main.zip` | **Not readable in v0.3.0 / v1.0.0-rc1** (exceeded 45 MiB archive sync limit) | Previously listed in v0.2.0 notes as consulted for module layout; **zero code from `core-main` / `rigging-core` is present or copied in v1.0.0-rc1**, so it is removed from `NOTICE` to avoid unverified attribution. | None in v1.0.0-rc1. |

## Runtime & Build Dependencies (verified by `tools/license-scan.mjs`)

| Package | License | Role |
| --- | --- | --- |
| `@napi-rs/canvas` | MIT | Node-native Skia 2D canvas renderer |
| `typescript` | Apache-2.0 | Build (devDependency) |
| Inter font (`assets/fonts/`) | SIL OFL 1.1 (`assets/fonts/OFL.txt`) | Bundled title and end-card typography |
| `three` | Removed in v0.2.0 | Banned by Hard Rule 2 (pure 2D) |
| Remotion | Never a dependency | Optional user-installed adapter only |

## v1.0.0-rc2 Original Assets (CC-BY-4.0 / Apache-2.0)

| Asset | Path | License | Notes |
| --- | --- | --- | --- |
| Refined Brand Kit (Open-Corner Wave + Outlined Inter 700 Wordmark + Small-Size Favicons) | `assets/brand/*`, `assets/brand/candidates/*` | **CC-BY-4.0** (Copyright 2026 Sulaiman) | Selected by fresh-context blind vision critic from 3 candidates; Inter 700 glyph outlines extracted from bundled SIL OFL 1.1 `Inter-700.ttf` (zero live `<text>` tags). |
| Showcase Packs (`midnight-poster`, `kestrel-press`) & Films (`01-stock`, `02-your-style`, `03-your-brand`, Pip the Paper Fox) | `presets/midnight-poster/`, `presets/kestrel-press/`, `examples/showcase-0*/`, `assets/showcase/*` | **Apache-2.0 / CC-BY-4.0** (Copyright 2026 Sulaiman) | Original showcase style packs and fictional brand ("Kestrel Press") with declarative JSON character ("Pip the Paper Fox"), zero edits in `src/`. |
