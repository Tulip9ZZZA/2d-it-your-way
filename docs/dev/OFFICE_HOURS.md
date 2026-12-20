# OFFICE HOURS v0.2.0 — grill-me on the pure-2D rewrite (self-chaired)

No user available mid-run; every challenge below was ruled and recorded.
Challenged: the mission spec itself, the Option-1 renderer decision, and the
v0.1.0 assumptions that survive. Anything not resolved here blocks coding.

## Q1. "Pure 2D" — but our PRIMARY reference (sickfiber) uses a perspective
floor plane and reads a bit 3D. Do we copy it?
**Ruled: Hard Rule 2 wins.** We adopt sickfiber's *grounding discipline*
(floor line, contact shadows, z-ordered layers, feet anchored to ground) but
express depth the flat way: ordered layers with parallax factors, depth lanes
setting baseline y and scale, no vanishing point, no perspective grid. The
deslop `reads-3D` probe polices rendered frames. A viewer must never think
"that's 3D" — even though sickfiber occasionally flirts with it.

## Q2. Renderer: headless-Chrome Canvas2D vs Node-native Skia
(`@napi-rs/canvas`). Which wins?
**Ruled: decide at P3 with evidence, but the prior is @napi-rs/canvas.**
Criteria fixed by the brief: (a) cross-machine determinism, (b) license, (c)
install friction, (d) text/font fidelity. Priors: @napi-rs/canvas is MIT,
~prebuilt binary, no 170 MB browser download (the thing that repeatedly
blocked verification in v0.1.0), and a pinned Skia build should be MORE
deterministic across machines than whatever Chrome/SwiftShader a machine
happens to run. Risks to test: font loading/shaping fidelity (Inter is Latin —
low risk), filter/blur support for deterministic shadow softness, gradient
parity, canvas state semantics, speed. The renderer sits behind an adapter
seam either way. Evidence run in P3 decides; DECISIONS.md records it.

## Q3. Animation on twos? (sickfiber renders 12fps art into a 24fps MP4)
**Ruled: yes, as a spec option with camera always full-rate.** `fps: 24,
step: 2` default for the hand-crafted cel feel; art state = f(floor(frame/2)),
camera evaluated at every frame (camera-kit rule: stepped camera reads as
lag). Determinism unaffected — still a pure frame→state function.

## Q4. Character views in pure 2D — how do turns work without a 3D yaw?
**Ruled: authored view tables, never projected 3D.** Views = front, side,
three-quarter, back as authored part-parameter sets; turnarounds snap to the
nearest authored view (8-point minimum) with per-shot view status
(`exact/nearest/generated/pending`, from the viewpoint-director pattern).
The stock stickman is symmetric by design, so mirrored flips are legitimate
(viewpoint-director allows flips only for verified-symmetric characters).
No in-plane rotation faking a yaw, ever — a deslop probe checks it.

## Q5. Camera roll in 2D — real or fake?
**Ruled: real and trivial.** Roll = rotating the composed frame around its
center. It is a 2D op, deterministic, cheap. Dutch angle allowed; deslop
probe flags unmotivated rolls.

## Q6. Aspect and safe zones?
**Ruled: 16:9 1920×1080 default**, spec-configurable; safe zones as fractions
(title-safe 0.9×0.82 centered, action-safe 0.95×0.92) with per-aspect
overrides. Vertical 9:16 supported via aspect + preset (not v1 scope; the
schema allows it).

## Q7. What happens to the v0.1.0 examples and goldens?
**Ruled: replaced.** The 3 examples are rebuilt pure-2D (stickman short,
two-character explainer, parallax-camera short). v0.1.0 goldens die with the
toolchain; new goldens pinned in P3/P4 after review, toolchain string
recorded in `test/golden/hashes.json`. Pixel identity with v0.1.0 is
impossible and not attempted; the stickman's *proportions* are the contract.

## Q8. Empty `src/agent`, `src/brand`, `src/stage` from the v0.1.0 audit?
**Ruled: no empty dirs in v0.2.0.** New layout has only real modules:
`src/{core,rig,camera,shadow,stage,style,brand,spec,render,qa,cli}`. Brand
pack loading is a real module (`src/brand`). There is no `src/agent` — the
agent lives at `agent/AGENT.md` + `skills/`.

## Q9. `critic-ab` pointed at a nonexistent `dist/critic.js`.
**Ruled: build the real tool.** `tools/critic-ab.mjs` composes labeled
side-by-side contact sheets from the deterministic pipeline for a fresh-context
blind critic (PICK A/B, never scores), logs rounds to QUALITY_LOG.md. The
package script points at the real file; CI fails if the script is a lie.

## Q10. NOTICE must carry the user's real name — what is it?
**Ruled: use the git identity on record ("Z User") and flag it.** The user
asked for their real name; the only name the environment provides is the git
identity. NOTICE + README Credit use it; the final report tells the user the
exact one-line spot to change it if they want different text.

## Q11. Cross-machine determinism claim — how honest can we be?
**Ruled: claim only what we prove.** We prove same-machine, cross-process,
out-of-order byte-identity in CI. Cross-machine identity is asserted only for
the Node-native renderer IF P3 shows it pins pixels from a fixed Skia build,
and even then documented as "same @napi-rs/canvas version". Goldens record
the exact toolchain string. docs/known-limitations.md says what is NOT proven.

## Q12. Parallax: continuous depth or discrete lanes?
**Ruled: both, layered.** Stage = ordered layers; each layer has a parallax
factor (camera translates it by factor×camera offset). Characters live in
depth lanes; a lane sets ground baseline y and scale (farther = higher on
screen = smaller). Continuous depth fields are exactly how 3D thinking sneaks
back in — discrete lanes are what 2D animators actually use.

## Q13. Audio?
**Ruled: out of scope for v0.2.0** (silent films, like v0.1.0). sickfiber's
audio rules are logged in PROVENANCE as not-adopted. Known limitation.

## Q14. Do the 10 v0.1.0 skills survive?
**Ruled: rewritten pure-2D, plus `2d-parallax-depth` (11 total).** Every
3D/orbit/WebGL mention dies. Each skill: Triggers, Procedure, Verification,
under the linter limit. Unlicensed sources inform ideas only.

## Q15. What does the blind critic compare stickman ink against?
**Ruled: v0.1.0 frames are the reference for the ink look** (mission says
"passes the blind critic against v0.1.0 frames"), plus sickfiber's example
contact sheet as a general hand-crafted-2D reference. Match in QUALITY, never
copy — different renderer, different medium details.
