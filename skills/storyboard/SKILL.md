---
name: storyboard
description: Turn an idea into a shot-by-shot 2D storyboard with motivated camera, views, and timing. Use when planning a new film before writing the spec.
---
# Storyboard

## Triggers
New film; user describes a scene; restructuring a spec's timeline.

## Procedure
1. Write a shot table BEFORE any spec: shot #, frames, camera move + WHY,
   character view(s), acting beat, on-screen text.
2. Rules: frame 0 is the poster (no fade from black); one main camera move
   per shot; alternate shot scale every 4-10s; a hero beat around 60-75% of
   runtime; end card only at the final beat.
3. Every camera move gets a `motivation` string — the deslop checker warns
   on unmotivated moves.
4. Character views per shot (front/side/…); a turn is a view change between
   shots or mid-shot — never a camera orbit (there is no orbit).
5. Timing: 24fps, art on twos (`step: 2`). Keep non-idle actions of one
   character non-overlapping (schema enforces).

## Verification
- The table maps 1:1 to spec actions/camera shots (no orphan shots).
- Render a contact sheet of the film (frames every ~1s) and read the story
  from it: if a beat is unclear in stills, re-stage before animating.
