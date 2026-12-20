# LEGAL NOTES

Patent / licensing surface, flagged honestly.

1. **Method patents (animation/camera):** none relied on. Camera moves
   (push, pan, whip) and animation principles (squash & stretch, follow-
   through) are decades-old general techniques; we implement them from
   first principles and study-only references.
2. **IK / FK math:** standard analytic two-bone solutions (law-of-cosines);
   no patent claims known on the basic method. No inverse-kinematics
   middleware code is used.
3. **Skia / @napi-rs/canvas:** MIT. Skia itself carries a patent grant in
   its LICENSE (Google, Apache 2.0 with patent grant for Skia). We do not
   modify Skia; we consume the prebuilt binary.
4. **Inter font:** SIL OFL 1.1 — embeddable, modifiable, redistributable
   with the license text; we ship the OFL notice in assets/fonts/.
5. **H.264 encoding via ffmpeg:** encoding videos with libx264 is
   ubiquitous; MPEG LA has stated H.264 is free for internet video to end
   users. We do NOT bundle ffmpeg — the user's system ffmpeg is used. If
   you distribute the framework commercially with bundled encoders, review
   codec licensing yourself.
6. **Trademarks:** "2D It Your Way" is this project's name; no third-party
   marks are used. Style presets are built from general techniques, never
   from protected character/style assets.
7. **Remotion:** never a dependency. If you write an adapter for it, that
   adapter is yours to license-comply (Remotion's company license applies
   to companies; the adapter seam exists so it stays optional).
8. **Clean-room:** studied sources and their verified licenses are listed
   in PROVENANCE.md; study-only sources contributed ideas only, re-expressed
   in original code and prose.
