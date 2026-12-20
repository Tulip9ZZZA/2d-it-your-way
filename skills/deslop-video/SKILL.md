---
name: deslop-video
description: Run the deslop decontamination sweep — banned easings, dead holds, floating feet, safe zones, unmotivated camera, 3D tells — against rendered output. Use before delivering any film.
---
# Deslop video

## Triggers
Delivering any film; a render looks AI-generated; before a release cut.

## Procedure
1. Statics: `node dist/qa/deslop.js <spec…>` — linear easing, unmotivated
   camera, dead holds > 24 frames. Schema already bans 3D keys.
2. Pixels — LOOK at frames for: floating feet / missing contact shadows
   (#1 AI tell), jitter between adjacent frames, ink knots (limbs merged),
   dead static holds, centered-everything framing, purple-blue gradients,
   default fonts, text outside safe zones.
3. Reads-3D probe: show a contact sheet to a fresh-eyes reviewer (or the
   blind critic in tools/critic-ab.mjs) and ask: "does ANY frame look 3D
   (perspective floor, vanishing point, shaded volumes)?" Pure 2D never does.
4. Purge silently, repair layout, re-render, re-probe. Keep a purge log.

## Verification
deslop-check exits 0 on every delivered spec + the reads-3D question
answered "no" on a real contact sheet.
