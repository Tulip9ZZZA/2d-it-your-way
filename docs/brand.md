# Brand Guide: 2D It Your Way

The brand mark is a waving stickman inside an open-corner rounded square with a terracotta accent dot. It shares the same visual DNA as the `stock-ink` style pack: flat ink, warm paper, one restrained accent color, and zero 3D effects.

## Mark Selection (v1.0.0-rc2)

Three refined candidates (`assets/brand/candidates/`) were reviewed by a fresh-context blind vision critic at 180px, 32px, and 16px on light and dark backgrounds:
- `candidate-a-wave-in-frame.svg`
- `candidate-b-stride-in-frame.svg`
- `candidate-c-open-corner-wave.svg` (selected)

The final mark in `assets/brand/` keeps Candidate C's open-corner silhouette and fixes the three defects named by the critic: the waving arm reaches cleanly toward the accent dot, the relaxed left arm opens away from the torso wall, and the inner figure stroke is slightly lighter than the outer frame so the torso counter stays open. All three candidates remain in `assets/brand/candidates/` for reference.

## Files

| Asset | Path | Notes |
|---|---|---|
| Full-color mark (light / dark) | `assets/brand/logo-mark-light.svg`, `logo-mark-dark.svg` | Use at 48px and above |
| One-color mark (black / white) | `assets/brand/logo-mark-mono-black.svg`, `logo-mark-mono-white.svg` | Single-ink print, stamps, overlays |
| Small-size mark (simplified cut) | `assets/brand/logo-mark-small.svg` | Dedicated 32x32 grid cut for 16px to 32px |
| Horizontal lockup | `assets/brand/logo-horizontal-{light,dark,mono-black,mono-white}.svg` | Outlined Inter 700 paths, zero `<text>` tags |
| Stacked lockup | `assets/brand/logo-stacked-{light,dark,mono-black,mono-white}.svg` | Outlined Inter 700 paths, zero `<text>` tags |
| Pixel-grid PNG icons | `assets/brand/favicon-{16,32,64,180,512}.png` | 16px and 32px built from `logo-mark-small.svg` |
| README banner | `assets/brand/readme-banner.png` | 1280x320 |
| Social preview card | `assets/brand/social-card-1280x640.png` | 1280x640 |

Reproduce all files deterministically with `node tools/build-brand-kit.mjs`.

## Palette

| Role | Hex | Usage |
|---|---|---|
| Ink | `#171513` | Primary strokes, wordmark, dark backgrounds |
| Paper | `#FFFFFF` | Mark tile fill, reversed strokes |
| Warm Cream | `#F4EFE6` | Banners, cards, editorial backgrounds |
| Terracotta Accent | `#E05D38` | Corner dot, graphic rule |
| Muted Ink | `#5A534A` | Secondary captions and subtitles |

## Typography

- Wordmark: Inter Bold (700), converted to outlined SVG paths in all lockup SVGs so rendering never depends on installed system fonts.
- Supporting UI and subtitles: Inter Regular (400), bundled under `assets/fonts/` (SIL Open Font License 1.1).

## Clear Space and Minimum Size

- Clear space: keep at least 0.25x the mark's width empty on all four sides around the mark or lockup.
- Minimum digital size (full mark): 48px square.
- Minimum digital size (small-size cut): 16px square (`favicon-16.png`, `favicon-32.png`, `logo-mark-small.svg`).
- Minimum print size: 10mm square (full mark) or 6mm square (small-size cut).

## Do and Do Not

Do:
- Use `logo-mark-light.svg` on light surfaces and `logo-mark-dark.svg` on dark surfaces.
- Use `logo-mark-small.svg` or `favicon-{16,32}.png` whenever the icon is rendered below 48px.
- Use one-color black or white variants on photography or textured backgrounds.

Do not:
- Stretch, rotate, skew, or add drop shadows, gradients, or 3D extrusions to the mark.
- Recolor the corner dot to a third brand color when representing the upstream project.
- Downscale the 512px mark directly to 16px (use `favicon-16.png` instead).
- Replace the outlined wordmark paths with a different typeface.

## License and Trademark Note

The brand artwork in `assets/brand/` is licensed under **CC-BY-4.0** (attribution required). The project name **"2D It Your Way"** and the open-corner waving stickman mark identify the upstream project. You may fork the code under Apache-2.0 and use it commercially, and you may remove or replace the default end card (`"brand": { "endCard": false }`) in your own films. Do not use the project name or mark to imply official endorsement of a fork or commercial product.
