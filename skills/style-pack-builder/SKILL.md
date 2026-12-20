---
name: style-pack-builder
description: Create a style pack (tokens folder) — palettes, line rules, grain, title ink — for a user's brand without touching core code. Use when a user wants their own look.
---
# Style pack builder

## Triggers
User brings a brand/look; "make it look like riso/blueprint/newsprint";
tuning ink weight or grain.

## Procedure
1. Copy `presets/stock-ink/` → `presets/<your-pack>/tokens.json`. A pack is
   DATA ONLY — core never changes for a look.
2. Tokens: ink (line), paper, accent (ONE accent — slop loves confetti),
   lineWidth (px at 1080p), grain 0-1, contactStrength, shadowSoft,
   groundInk, propFill, outline, titleInk (MUST be readable on your paper —
   dark paper needs light ink).
3. Forbidden by design: purple-blue gradient defaults, default fonts, any
   shaded gradient that implies a 3D light.
4. Brand rides the spec: brand.name / logoText / endCard; fonts via the
   bundled Inter (OFL) unless the user ships an OFL-licensed font file.

## Verification
- Render the same test spec in your pack and stock: the diff is ONLY tokens.
- Run the deslop checker on your render — probes are calibrated per pack
  (dark papers use relative thresholds).
- Title text readable at 25% zoom (phone-scale check).
