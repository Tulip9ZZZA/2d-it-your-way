# QUALITY LOG - blind A/B ratchet evidence (Gauntlet-lite)

Protocol: builder never judges itself; critic = fresh context subagent, sees ONLY the unlabeled shuffled A | B contact sheet produced by `tools/critic-ab.mjs` from deterministic pipeline frames; critic PICKS (A or B + reads-3D yes/no + 3 worst visible defects with tile numbers); no scores; replacement only on a head-to-head win; budget-capped.

## Round 1 (v0.2.0 baseline) - stock ink look: v0.2.0 pure-2D stickman vs v0.1.0 Three.js frames
- A: v0.1.0 Three.js render (archived tag `v0.1.0-3d`)
- B: v0.2.0 pure-2D Skia render (`examples/01-hello-stickman`)
- Result: **B wins.** `READS_AS_3D: A: yes | B: no`. Kept pure-2D look.

## Round 2 (v0.3.0 S3/S4) - per-style-pack blind A/B vs SickFiber Cinema 2D (`ep01-contact-sheet.jpg`)

Reference: `sickfiber-cinema-2d/examples/ep01-contact-sheet.jpg` (16-tile illustrated 2D short).
Harness: `tools/critic-ab.mjs` (pixel-stats gated, SHA-256 seed shuffle, equal 900x900 letterboxed slots, unlabeled A | B, hidden `.key.json`).

### Target 1: `stock-ink` (`examples/01-hello-stickman`)
- Seed: `s3-stock-ink-r1` | Key: `A = ref (SickFiber)`, `B = ours (stock-ink)`
- Critic (fresh-context subagent) verdict verbatim:
  - `PICK: A`
  - `READS_AS_3D: A: no | B: no`
  - `WHY`: A actually delivers 2D animation craft: strong graphic framing, moody lighting pools, readable silhouettes, distinct character designs, and visual storytelling, while B is a barebones stick-figure test on a flat cream void with crude staging and repetitive holds.
  - `WORST_DEFECTS_B (ours)`:
    1. `[tile #8]` Unmotivated jump-cut zoom slices the orange sun off the top-right corner and awkwardly crops the figure's legs.
    2. `[tile #10]` Redundant, nearly frozen wave hold across tiles #9-#11 with stiff uniform-weight linework and generic "Good morning." corner text.
    3. `[tile #2]` Orange sun abruptly pops in from nowhere while the stick figure's thin legs stride with almost no weight shift, volume, or personality.
- Outcome: **Ref (SickFiber) wins.** Pure-2D confirmed (`READS_AS_3D: no`).

### Target 2: `riso-duo` (`examples/02-two-hands-explainer`)
- Seed: `s4-riso-duo-r1` | Key: `A = ref (SickFiber)`, `B = ours (riso-duo)`
- Critic (fresh-context subagent) verdict verbatim:
  - `PICK: A`
  - `READS_AS_3D: A: no | B: no`
  - `WHY`: A actually delivers finished 2D animation with distinct character designs, lit environments, clear visual variety, and cohesive graphic design, whereas B is just barebones stick figures on a blank cream canvas with broken edge-cropping pans.
  - `WORST_DEFECTS_B (ours)`:
    1. `[tile #7]` Accidental-looking camera shift chops the left stick figure in half at the frame edge while the right figure holds a stiff, awkward bent-leg pose.
    2. `[tile #8]` Left stick figure is almost completely cropped off the edge, leaving an unbalanced composition full of dead cream space.
    3. `[tile #16]` Plain text card reading "The Lightbulb Moment" with no lightbulb, visual payoff, or graphic design whatsoever.
- Outcome: **Ref (SickFiber) wins.** Pure-2D confirmed (`READS_AS_3D: no`).

### Target 3: `blueprint` (`examples/03-parallax-short`)
- Seed: `s4-blueprint-r1` | Key: `A = ours (blueprint)`, `B = ref (SickFiber)`
- Critic (fresh-context subagent) verdict verbatim:
  - `PICK: B`
  - `READS_AS_3D: A: no | B: no`
  - `WHY`: B delivers actual 2D graphic design, bold character silhouettes, atmospheric lighting pools, varied scene staging, and readable typography, whereas A is an amateurish bare stick-figure walk cycle pasted onto a nearly static flat-blue backdrop.
  - `WORST_DEFECTS_A (ours)`:
    1. `[tile #11]` Abrupt, unmotivated jump cut to a stiff front-facing stick figure that crops off the lower legs at the bottom frame edge and breaks the entire walk-cycle continuity.
    2. `[tile #6]` Complete lack of shot variety, acting, or visual progression across nearly identical static frames (#1-#10 and #13-#15) with zero environmental storytelling or line-weight variation.
    3. `[tile #2]` Weak, floating top-left caption typography ("Past the last ridge.") with poor compositional balance that abruptly disappears after tile #5.
- Outcome: **Ref (SickFiber) wins.** Pure-2D confirmed (`READS_AS_3D: no`).

### Target 4: `newsprint` (`examples/01` rendered with `newsprint` pack)
- Seed: `s4-newsprint-r1` | Key: `A = ref (SickFiber)`, `B = ours (newsprint)`
- Critic (fresh-context subagent) verdict verbatim:
  - `PICK: A`
  - `READS_AS_3D: A: no | B: no`
  - `WHY`: A delivers actual 2D graphic design, bold silhouette contrast, purposeful lighting beams, and varied staging with recognizable characters, whereas B is a barebones stick-figure test with uniform thin lines, empty frames, and awkward cropping.
  - `WORST_DEFECTS_B (ours)`:
    1. `[tile #08]` Jarring hard-zoom framing chops the stick figure off at the thighs and slices the orange sun in half at the top-right corner, which stays badly cropped through #09-#11.
    2. `[tile #10]` Near-identical dead hold of #09 and #11 with a rigid stick-figure wave that shows zero acting change, weight shift, or secondary motion.
    3. `[tile #01]` Primitive stick-figure construction with uniform thin strokes, zero character design, an empty plain background, and a single bare rectangle as the only prop.
- Outcome: **Ref (SickFiber) wins.** Pure-2D confirmed (`READS_AS_3D: no`).

## Round 3 (v1.0.0-rc1 post-fix pass vs SickFiber)

Fixes applied from Round 2 findings:
1. Bolder hierarchical ink weights driven by `style.lineWidth` (torso 1.18x, near limbs 1.0x, far limbs 0.80x) in `src/film/stickman.ts`.
2. Editorial vertical accent bar on titles and horizontal accent rule on end cards in `src/film/compose.ts`.
3. Fixed sun corner-slicing in `examples/01` (`x: 0.68`) and fixed half-cropped teacher in `examples/02` (clean two-shot push-in `amount: 0.18`).

Fresh-context vision critic given 4 unlabeled, seed-shuffled A/B sheets comparing v1.0.0-rc1 renders (`stock-ink`, `riso-duo`, `blueprint`, `newsprint`) against SickFiber reference. Zero repo context or labels supplied.

### Unblinded Tally: **0 / 4 wins for 2D It Your Way** (SickFiber won 4 / 4)
- Pair 1 (`stock-ink`, seed `r3-stock-ink`, `A=ref, B=ours`): **PICK = A (SickFiber)**
  - Panel A wins on character craft, lighting, color harmony, and overall finish, delivering fully realized cartoon characters, atmospheric spotlights, and varied infographic staging across all 16 tiles. Panel B needs actual character design, clearer arm geometry (the raised arm folded near the face read awkwardly; fixed in rc2), and environmental dressing beyond a bare cream canvas, flat circle, and empty corner rectangle.
- Pair 2 (`riso-duo`, seed `r3-riso-duo`, `A=ref, B=ours`): **PICK = A (SickFiber)**
  - Panel A demonstrates substantially stronger illustration polish, distinct silhouettes, expressive poses, and cohesive palette design. Panel B has clean spacing between two characters but needs finished character artwork, facial features, clothing, shading, and grounded environmental detail to move past a skeletal rig test.
- Pair 3 (`blueprint`, seed `r3-blueprint`, `A=ours, B=ref`): **PICK = B (SickFiber)**
  - Panel B wins decisively on character craft, visual variety, lighting, and finished 2D production value compared with Panel A's bare-bones rig silhouette. Panel A achieves decent mood with its night palette and layered hills, but needs a fuller character design, richer background assets, and cohesive lighting integration.
- Pair 4 (`newsprint`, seed `r3-newsprint`, `A=ours, B=ref`): **PICK = B (SickFiber)**
  - Panel B delivers higher craft, color direction, expressive staging, and visual polish across every panel than Panel A's minimal blocking. Panel A offers immediate title legibility ("Good morning."), but needs a finished character design, clearer arm mechanics, balanced framing, and meaningful background elements to feel like a completed animation frame.

### Honest Assessment
We do not claim visual parity with SickFiber. The stock examples use the minimal blank-slate stickman baseline on clean flat backdrops; achieving illustrated-short parity requires bringing custom character art, props, and richer style packs on top of the engine.

## Round 4 (v1.0.0-rc2 Brand Mark Blind Critic, 2026-12-20)

Fresh-context vision critic given one unlabeled, seed-shuffled comparison sheet (`/tmp/rc2_logo_critic/sheet.png`) showing 3 logo candidates (`A: wave-in-frame`, `B: stride-in-frame`, `C: open-corner-wave`) at 180px, 32px, and 16px on light and dark backgrounds. Zero scores, PICK only.

- Key: `Option 1 = Candidate C (open-corner-wave)`, `Option 2 = Candidate A (wave-in-frame)`, `Option 3 = Candidate B (stride-in-frame)`.
- **PICK: Option 1 (`Candidate C: open-corner-wave`)**.
- Critic rationale: breaking the rounded-square frame with the orange dot gives the most distinctive, ownable silhouette across light and dark backgrounds and preserves clear hierarchy at 16px/32px favicon sizes.
- Critic's 3 defects applied before final export:
  1. Extended waving arm cleanly toward the open corner / dot.
  2. Opened the relaxed left arm away from the torso wall so no pinched counter fills in at small sizes.
  3. Lightened the inner figure stroke slightly relative to the outer frame so the torso counter stays open.

## Round 5 (v1.0.0-rc2 Showcase Blind Critic, 2026-12-20)

Fresh-context vision critic given `assets/showcase/strip.png` (3 rows: Stock, Midnight Poster, Kestrel Press + Pip the Paper Fox across walk, wave, and jump beats). Zero scores, PICK only.

- **PICK: Row 2 (`Midnight Poster`)** for sharpest contrast and continuous rigged silhouette.
- Critic's 3 defects addressed:
  1. Tucked Pip's custom-rig arms (`x: ±36`) flush against the torso shoulder so arms stay attached during walk, wave, and jump.
  2. Lowered the wave shot `pushIn` from `0.22` to `0.16` across all three showcase specs so feet keep clean bottom-edge breathing room.
  3. Note kept honestly: JSON `customRig` characters stay front-facing and simpler than the 16-view stickman rig; full turnaround acting requires a multi-view turnaround sheet.
