# Authoring a Scene Spec (v2)

The Scene Spec is the ONLY artifact the agent edits. JSON in, MP4 out.

## film (required)
`width`, `height` (360-8192), `fps` (8|12|24|30), `step` (1|2 — art on twos
recommended; camera is always full-rate), `durationFrames` (1-3600).

## stage
- `backdrop`: `flat` (+color) or `gradient` (+top/bottom), `paperGrain` 0-1
  (deterministic paper noise, pre-baked per frame).
- `layers[]` (back→front): each has unique `id` and `parallax` 0-1
  (0 = glued to camera, 1 = ground plane full travel) and `elements[]`:
  flat shapes `rect | circle | hill | slab | stripe | poly | sign` with
  normalized `x, y, w, h, color, ink`.
- `lanes[]`: unique `id`, `baselineY` (0-1, where feet meet ground), `scale`
  (farther = higher + smaller). Characters and props are placed by lane.

## characters + actions
`characters[]`: `id`, `rig` ("stickman"), `lane`, `x` (-0.5-1.5), `facing`
(1|-1), optional `heightFrac` (default 0.46), `color`, `view`.
`actions[]`: `char`, `action` (idle|look|wave|think|walk|run|point|jump|sit),
`from`/`to` frames, optional `toX` (walk/run destination — position
continuity is automatic), optional `view` override (turnarounds!), optional
`intensity`.

## camera
`shots[]`: `from`/`to`, `move` (static|pushIn|pullOut|pan|tilt|truck|whip|
handheld|roll|parallaxDrift), signed `amount`, `easing`
(steepOut*|smoothInOut|snapIn|mechanical — linear is banned), optional
`focusChar` (truck follows), `motivation` (why this move exists — deslop
asks). Gaps between shots are static holds.

## titles, props, style, brand
`titles[]`: `text`, `from`/`to`, `pos` (lower-third|center|upper-third|
safe-box), `size` (h1|h2|body) — pinned to screen space, inside safe zones.
`props[]`: flat shapes on lanes with grounded contact shadows.
`style.pack` → `presets/<pack>/tokens.json` (user packs welcome).
`brand`: name, logoText, endCard, endCardText.

## Rules the schema enforces
Banned keys anywhere: fov, perspective, vanishingPoint, orbit, mesh, webgl,
three, 3d… (pure-2D Hard Rule 2). Non-overlapping non-idle actions per
character. Timings inside the film. Easing "linear" rejected.
