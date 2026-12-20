# Own It: Same Shot List, Three Looks

The three showcase videos in `assets/showcase/` share the exact same 10-second story, camera shots, action timing, and titles (240 frames, 1280x720, 24 fps on twos). Nothing in `src/` changes between them.

![Three showcase looks side by side](../assets/showcase/strip.png)

| Showcase | Files added or changed | Lines of JSON | Files touched in `src/` |
|---|---|---|---|
| Stock (`01-stock.mp4`) | `examples/showcase-01-stock/scene.json` | 43 lines (baseline) | 0 |
| Your style (`02-your-style.mp4`) | `presets/midnight-poster/tokens.json` + 7 lines in `scene.json` | 13 new + 7 changed | 0 |
| Your brand and character (`03-your-brand.mp4`) | `presets/kestrel-press/tokens.json` + 36 lines in `scene.json` | 12 new + 36 changed | 0 |

Re-render all three films, GIFs, and the comparison strip at any time:

```bash
npm run showcase
```

## 1. Change the style (`midnight-poster`)

A style pack is a folder with one JSON file: `presets/<name>/tokens.json`. The renderer loads it by folder name with no registration step.

Create `presets/midnight-poster/tokens.json` (13 lines):

```json
{
  "ink": "#f5efe0",
  "paper": "#141923",
  "accent": "#f5a623",
  "lineWidth": 5.4,
  "grain": 0.22,
  "contactStrength": 0.65,
  "shadowSoft": 10,
  "groundInk": "#f5a623",
  "propFill": "#242f42",
  "outline": true,
  "titleInk": "#f5efe0"
}
```

Then copy `examples/showcase-01-stock/scene.json` to `examples/showcase-02-style/scene.json` and update 7 lines:

- Set `"style": { "pack": "midnight-poster" }`
- Set `"brand": { "endCard": true, "name": "Midnight Poster", "logoText": "After Hours" }`
- Swap the backdrop, sun, hills, and bench hex colors to match the dark palette

Render it:

```bash
npm run render -- examples/showcase-02-style/scene.json
```

## 2. Bring your brand and your character (`Kestrel Press` + Pip)

To replace the stock stickman with your own character, add a brand style pack and switch `"rig": "custom"` in your scene JSON.

Create `presets/kestrel-press/tokens.json` (12 lines):

```json
{
  "ink": "#1b3a2d",
  "paper": "#edf2ec",
  "accent": "#d94e34",
  "lineWidth": 4.8,
  "grain": 0.14,
  "contactStrength": 0.45,
  "shadowSoft": 7,
  "groundInk": "#1b3a2d",
  "propFill": "#d6e2d5",
  "outline": true
}
```

Then replace the `characters` entry with a declarative `customRig` (14 flat shapes mapped to `legL`, `legR`, `armL`, `armR`, `torso`, and `head` so the existing walk, wave, jump, and look actions drive it automatically):

```json
{
  "id": "actor",
  "rig": "custom",
  "lane": "main",
  "x": 0.20,
  "facing": 1,
  "yaw": 90,
  "heightFrac": 0.54,
  "customRig": {
    "height": 220,
    "shadowWidthFrac": 0.13,
    "parts": [
      { "type": "rect", "part": "legL", "x": -16, "y": 24, "w": 14, "h": 48, "fill": "#1b3a2d", "stroke": "#1b3a2d", "strokeWidth": 3 },
      { "type": "rect", "part": "legR", "x": 16, "y": 24, "w": 14, "h": 48, "fill": "#1b3a2d", "stroke": "#1b3a2d", "strokeWidth": 3 },
      { "type": "rect", "part": "armL", "x": -36, "y": 102, "w": 14, "h": 52, "fill": "#d94e34", "stroke": "#1b3a2d", "strokeWidth": 3.5 },
      { "type": "rect", "part": "torso", "x": 0, "y": 94, "w": 72, "h": 92, "fill": "#d94e34", "stroke": "#1b3a2d", "strokeWidth": 4 },
      { "type": "rect", "part": "torso", "x": 0, "y": 96, "w": 40, "h": 58, "fill": "#f8f4ea", "stroke": "#1b3a2d", "strokeWidth": 2.5 },
      { "type": "rect", "part": "torso", "x": 0, "y": 134, "w": 76, "h": 14, "fill": "#e6b333", "stroke": "#1b3a2d", "strokeWidth": 2.8 },
      { "type": "rect", "part": "head", "x": -22, "y": 204, "w": 18, "h": 28, "fill": "#d94e34", "stroke": "#1b3a2d", "strokeWidth": 3.5 },
      { "type": "rect", "part": "head", "x": 22, "y": 204, "w": 18, "h": 28, "fill": "#d94e34", "stroke": "#1b3a2d", "strokeWidth": 3.5 },
      { "type": "rect", "part": "head", "x": 0, "y": 172, "w": 68, "h": 50, "fill": "#d94e34", "stroke": "#1b3a2d", "strokeWidth": 4 },
      { "type": "rect", "part": "head", "x": 0, "y": 160, "w": 48, "h": 22, "fill": "#f8f4ea", "stroke": "#1b3a2d", "strokeWidth": 2.5 },
      { "type": "circle", "part": "head", "x": -12, "y": 176, "r": 4.5, "fill": "#1b3a2d", "strokeWidth": 0 },
      { "type": "circle", "part": "head", "x": 12, "y": 176, "r": 4.5, "fill": "#1b3a2d", "strokeWidth": 0 },
      { "type": "circle", "part": "head", "x": 0, "y": 163, "r": 5, "fill": "#1b3a2d", "strokeWidth": 0 },
      { "type": "rect", "part": "armR", "x": 36, "y": 102, "w": 14, "h": 52, "fill": "#d94e34", "stroke": "#1b3a2d", "strokeWidth": 3.5 }
    ]
  }
}
```

Set `"brand": { "endCard": true, "name": "Kestrel Press", "logoText": "Pip the Paper Fox" }` (or `"endCard": false` to skip the end card completely) and render:

```bash
npm run render -- examples/showcase-03-brand/scene.json
```

## 3. Keep your own character attached

Keep arm parts overlapping the torso shoulder edge by a few units (here `torso.w = 72`, half-width `36`, and `armL/armR` centered at `x = ±36`) and leg tops touching the torso bottom (`torso.y - torso.h/2 = 48`, `leg.y + leg.h/2 = 48`). The automated test suite checks attachment across every frame, including jumps.
