---
name: 2d-parallax-depth
description: Fake depth the 2D way — ordered layers with parallax factors, depth lanes for ground baselines and scale, foreground framing. Use when a scene needs depth without any 3D.
---
# 2D parallax depth

## Triggers
Scene feels flat; "add depth"; building multi-plane scenery; camera
trucking through a world.

## Procedure
1. Depth = ordered layers, each with a parallax factor 0-1: sky ~0.05-0.15
   (barely moves), far scenery 0.25-0.4, mid 0.5-0.7, ground 1.0 (full
   travel). NEVER above 1 for scenery (that is foreground framing, use
   sparingly and keep it out of the safe zone).
2. Characters/props live in depth LANES: a lane pins the ground baseline
   (farther = higher on screen) and scale (farther = smaller). Never place
   characters by free coordinates — lane first.
3. Camera pan/truck translates layers by factor automatically; a
   `parallaxDrift` shot slides layers to SHOW the depth (use once per film
   with a motivation).
4. The reads-3D line: layered flat shapes with parallax reads hand-made;
   perspective grids and vanishing points read 3D. Choose flat hills, slabs,
   stripes — never a receding grid.
5. Contact shadows sit on each character's OWN lane baseline (the shadow
   proves the ground they stand on).

## Verification
- Truck past the scene: near layers visibly outpace far ones; the character
  keeps feet on their lane baseline; no frame reads as 3D (critic question).
- test/parallax + test/shadow2d contracts stay green.
