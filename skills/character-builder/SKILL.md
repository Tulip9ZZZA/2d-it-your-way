---
name: character-builder
description: Build a user's character on the pure-2D rig system — proportions from a reference sheet, view sets (front/side/three-quarter/back), and a design lock. Use when a user brings their own character.
---
# Character builder

## Triggers
User brings a character (image/sheet/description); user asks "make my
character walk/wave"; adding a second character to a spec.

## Procedure
1. Write a CHARACTER_DESIGN_LOCK.md (proportions, head/body ratio, palette,
   line weight, asymmetric details). The approved reference is the source of
   truth — never redesign while solving a pose or view.
2. Pure-2D views are AUTHORED SETS: front, threeQuarter, side,
   backThreeQuarter, back (8-point snap). Never fake a yaw by rotating a
   flat drawing; never flip a view for an asymmetric character.
3. Procedural rigs: measure the sheet into local units (ground = 0, y-up),
   copy the STICKMAN pattern (src/rig/stickman.ts): SHEET constants → BONES →
   buildRig({view, pose}) → a draw function with round-cap ink strokes.
   Register via registerRig; add failing proportion tests FIRST.
4. Spec integration: characters get `rig: "<name>"`, a `lane`, `facing`, and
   optional per-action `view` for turnarounds.

## Verification
- Proportion test: joint positions vs the sheet within tolerance (the
  stickman's test in test/stickman.test.mjs is the template).
- Render a turnaround strip (5 views, same frame) and LOOK: same height,
  same ground line, head above shoulders in every view.
- The character appears in a rendered frame walking + one gesture before
  calling it done.
