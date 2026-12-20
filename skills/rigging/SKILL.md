---
name: rigging
description: Build and verify pure-2D character rigs — FK chains, analytic two-bone IK, pose libraries with anticipation and follow-through. Use when adding a character rig, tuning pose math, or debugging limb positions.
---
# Rigging (pure 2D)

## Triggers
Adding a character rig; fixing limb geometry; extending the pose library;
debugging "arm floats" or "knee bends backwards".

## Procedure
1. All rig math lives in `src/rig/`. Space is character-local, y-UP from the
   ground, sheet units (stock: 220 = 5.5 heads).
2. FK chains: `fkChain(root, lengths, worldAngles)`; poses store LOCAL
   angles — convert with `worldAngles(base, local)`.
3. Two-bone limbs (arms, legs): prefer `solveIk2(root, target, L1, L2, bend)`
   to pinned targets — feet/hands then CANNOT float or stretch. Choose the
   bend sign so the knee points forward / the elbow points out-down.
4. Pose functions (in `src/film/actions.ts`) take RAW progress u and own
   their internal timing: anticipate → move → settle. Never ease u again.
5. Gait: pin ankles to the ground path (see `gait()`); release only mid-air.
6. Register new rigs via `registerRig(name, fn)` in `src/film/characters.ts`
   — never edit existing entries.

## Verification
- `npm test` — rig contracts: sheet proportions (regression-locked), IK
  reach/clamp/bend-sign, gait periodicity + ground contact.
- Render a pose strip: `node dist/cli.js render` a test spec, LOOK at the
  frames. Feet touch the ground; elbows/knees bend the human way.
- New math gets failing tests FIRST (TDD is non-negotiable here).
