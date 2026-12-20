---
name: render-qa
description: Verify a rendered film — determinism gate, regression goldens, frame inspection checklist. Use after any render, before claiming anything works.
---
# Render QA

## Triggers
After every render; before every milestone claim; after any core change.

## Procedure
1. Determinism gate (must exit 0): `node dist/qa/gate.js <spec> --frames 0,12,24,…`
   — forward vs shuffled byte-identical.
2. Regression: `npm run regression` — goldens for the stock look. A changed
   golden = a REVIEWED visual change; re-pin only with `--update` + a looked-
   at frame.
3. LOOK at frames (extract with ffmpeg or render single frames): feet on the
   ground, contact shadows under everything grounded, no ink knots, titles
   inside safe zones, style pack colors actually applied.
4. Frame-exact MP4: `ffprobe` frame count == durationFrames.
5. Never claim a check passed without the exit code in your session.

## Verification
This skill IS a verification skill: its output is evidence (exit codes +
inspected frames), which goes into PROGRESS.md or the delivery report.
