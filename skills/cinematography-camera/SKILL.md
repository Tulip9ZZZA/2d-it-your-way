---
name: cinematography-camera
description: Choose and tune 2D camera moves — push/pull in log space, pans, trucks, whips, handheld, roll, parallax drift — with reasons and easing. Use when planning shots or fixing camera feel.
---
# Cinematography (2D camera)

## Triggers
Planning shots; "the camera feels dead/floaty/wrong"; choosing easing.

## Procedure
1. The 2D camera is (x, y, zoom, roll). Moves: static, pushIn, pullOut,
   pan, tilt, truck (subject-locked), whip, handheld, roll, parallaxDrift.
   There is no orbit — reframing is the only "orbit" a 2D camera has.
2. Every move needs a reason (write it in `motivation`). Static is a valid
   choice — deadpan comedy and clarity.
3. Push/pull live in LOG space (film dolly feel); amounts are signed.
   Punch-ins use `snapIn`; everything else defaults to `steepOut`.
   "mechanical" is for machines only. Linear is banned.
4. Camera is ALWAYS full-rate even when art is on twos — a stepped camera
   reads as lag (never set step on the camera).
5. Text is pinned to screen space (titles already are) — never let key
   typography drift with the camera.
6. Seeded handheld: `amount` 0-1; the seed derives from the shot identity —
   same spec reproduces the same drift.

## Verification
- Deslop probe passes (no unmotivated moves, no dead holds > 24 frames).
- Watch the rendered film at speed: moves should feel motivated and settle;
  no drift after a push-in lands.
