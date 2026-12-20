# Quickstart — zero to MP4 in under 10 minutes

## 1. Install (30 seconds)
```bash
npm install        # @napi-rs/canvas prebuilt binary — no browser download
```

## 2. One command, one film (30-60 seconds)
```bash
npm run quickstart
# → out/hello.mp4 — the stock stickman walks in, waves, points, signs off
```

## 3. Your first scene
```json
{
  "version": 2,
  "film": { "width": 1280, "height": 720, "fps": 24, "step": 2, "durationFrames": 96 },
  "stage": {
    "backdrop": { "type": "flat", "color": "#f4efe6", "paperGrain": 0.12 },
    "layers": [ { "id": "sky", "parallax": 0.1, "elements": [ { "type": "circle", "x": 0.8, "y": 0.2, "w": 0.07, "color": "#e05d38" } ] } ],
    "lanes": [ { "id": "near", "baselineY": 0.82, "scale": 1 } ]
  },
  "characters": [ { "id": "hero", "rig": "stickman", "lane": "near", "x": 0.3, "facing": 1 } ],
  "actions": [ { "char": "hero", "action": "walk", "from": 0, "to": 60, "toX": 0.5, "view": "side" },
               { "char": "hero", "action": "wave", "from": 60, "to": 96, "view": "front" } ],
  "camera": { "shots": [ { "from": 0, "to": 96, "move": "truck", "focusChar": "hero" } ] }
}
```
```bash
npx 2diyw render my-scene.json --out my-film.mp4
```

## 4. Make it yours (no core edits, ever)
- **Style**: copy `presets/stock-ink/` → `presets/my-look/`, edit
  `tokens.json`, set `"style": { "pack": "my-look" }`.
- **Brand**: `"brand": { "name": "You", "logoText": "tagline", "endCard": true }`.
- **Camera feels**: pick moves with a reason — the deslop checker flags
  unmotivated motion and floating feet.

## 5. Prove it
```bash
npm run ci   # build + license scan + skills lint + tests + determinism gate + regression + deslop probes
```
Full spec reference: docs/authoring.md · Architecture: docs/architecture.md
