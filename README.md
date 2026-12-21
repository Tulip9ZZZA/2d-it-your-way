<p align="center">
  <img src="assets/brand/readme-banner.png" alt="2D It Your Way banner" width="100%">
</p>

# 2D It Your Way

Declarative JSON scene spec in, deterministic 2D MP4 video out.

This is a small workbench for making your own 2D video tools. It ships a quiet foundation: a flat layered stage, a 16-view 2D stickman rig, a 2D camera, contact shadows, and a Node-native Skia renderer (`@napi-rs/canvas`, no browser or 3D engine). You fork it, swap the style tokens, drop in your own characters, and own the result.

## Same shot list, three looks

All three clips below run the exact same 10-second script, camera moves, and action timing (240 frames, 1280x720, 24 fps on twos). Zero files inside `src/` changed between them.

| Stock (`stock-ink`) | Custom character (`Sickfiber: The Nerd`) | Custom style (`Pastel White Stickman`) |
| :---: | :---: | :---: |
| [![Stock Ink clip](assets/showcase/01-stock.gif)](assets/showcase/01-stock.mp4) | [![Sickfiber: The Nerd clip](assets/showcase/02-your-style.gif)](assets/showcase/02-your-style.mp4) | [![Pastel White Stickman clip](assets/showcase/03-your-brand.gif)](assets/showcase/03-your-brand.mp4) |
| 16-view SVG stickman baseline | 16-view illustrated SVG character & city backdrop | Pastel gradient palette & shaded 16-view rig |

Click any preview above to open its full MP4, or read the full walkthrough in [docs/own-it.md](docs/own-it.md).

## Why it exists

Most code-to-video setups pull in a headless browser, a 3D engine, or a heavy template pack whose visual style is hard to escape. Changing a palette or swapping a character ends up fighting someone else's renderer.

2D It Your Way keeps the core narrow and boring. Everything renders flat in 2D through Skia, every run produces byte-identical frames, and style packs and characters live in plain JSON folders outside `src/`. The stock black-and-white stickman is a starting point so you can test timing on day one and replace it with your own art in an afternoon.

## Quickstart

You need Node.js 20+ and `ffmpeg` on your `PATH`.

```bash
git clone https://github.com/Tulip9ZZZA/2d-it-your-way.git
cd 2d-it-your-way
npm ci
npm run build
npm run quickstart
```

That builds the project and renders a short MP4 to `out/hello.mp4`. To render any example scene directly (writes `scene.mp4` next to the JSON):

```bash
npm run render -- examples/01-hello-stickman/scene.json
```

To re-render the three 16-view showcase films, GIFs, and contact strip shown above into `out/showcase-16view/` (pure Node + Skia, no browser):

```bash
npm run showcase:16view
```

To render the JSON-only `docs/own-it.md` walkthrough examples (`midnight-poster` and `Kestrel Press`):

```bash
npm run showcase
```

## Make it yours

You can reshape the output without touching `src/` in three ways.

1. Add a style pack by creating `presets/<your-pack>/tokens.json` with your ink, paper, accent, grain, and stroke width, then set `"style": { "pack": "<your-pack>" }` in your scene JSON.

```json
{
  "ink": "#f5efe0",
  "paper": "#141923",
  "accent": "#f5a623",
  "lineWidth": 5.4,
  "grain": 0.22,
  "titleInk": "#f5efe0"
}
```

2. Swap the stickman for your own flat character by setting `"rig": "custom"` and listing flat parts (`legL`, `legR`, `armL`, `armR`, `torso`, `head`) inside `customRig`. The existing `walk`, `wave`, `jump`, and `look` actions drive it automatically.

3. Replace or disable the end card in any scene file:

```json
"brand": { "endCard": true, "name": "Kestrel Press", "logoText": "Pip the Paper Fox" }
```

Set `"endCard": false` to omit the end card completely. Step-by-step instructions and full JSON listings are in [docs/own-it.md](docs/own-it.md).

## How it works

1. `src/spec/schema.ts` validates the scene JSON and rejects 3D parameters or linear easing.
2. `src/camera/camera2d.ts` computes four numbers per frame (`x`, `y`, log-space `zoom`, `roll`) at full frame rate.
3. `src/rig/stickman.ts` and `src/film/custom-rig.ts` solve 2D poses and two-bone IK on twos (12 art fps inside 24 fps video).
4. `src/film/compose.ts` emits a deterministic draw list for backdrop, parallax layers, ground line, shadows, characters, titles, and end card.
5. `src/render/napi.ts` rasterizes each frame via `@napi-rs/canvas` and `src/host/encode.ts` pipes raw frames to `ffmpeg` for H.264 MP4 output.

## What it is not (yet)

- Illustrated production art: in our blind A/B tests against a hand-illustrated 2D short (`docs/dev/QUALITY_LOG.md`), the stock stickman examples lost 0/4. The stock look is a clean baseline; finished illustration requires your own character art and set dressing.
- Audio: renders are silent MP4 video. Mux voiceover or music separately with `ffmpeg`.
- Platform status: Tested on Linux. Windows and macOS are expected to work and are covered by CI, but are not yet verified by hand.
- Runtime dependencies: requires Node.js 20+ and `ffmpeg` installed on your machine.
- Custom JSON rigs stay front-facing; full 360-degree turning currently uses the 16-view turnaround sheet pipeline (`tools/import-sheet.mjs`).

## Agent and skills

The `skills/` folder ships 11 agent-ready workflow instructions (`scene-director`, `style-pack-builder`, `character-builder`, `rigging`, `storyboard`, `cinematography-camera`, `2d-parallax-depth`, `deslop-video`, `render-qa`, `license-guard`, `self-improve`) validated by `npm run skills-lint`. Point your coding agent at `skills/` and `examples/` to author new scenes, style packs, or custom rigs without editing `src/`.

## Contributing, license, and credit

Issues and pull requests are welcome. Run `npm run ci` before opening a PR.

- Code is licensed under the Apache License 2.0 ([LICENSE](LICENSE)). You can use it commercially, modify it, and redistribute it. Keep the [NOTICE](NOTICE) file when redistributing.
- Brand artwork in `assets/brand/` is licensed under CC-BY-4.0 (see [docs/brand.md](docs/brand.md)).
- Bundled Inter fonts in `assets/fonts/` are licensed under the SIL Open Font License 1.1 (`assets/fonts/OFL.txt`).
- Trademark note: the name "2D It Your Way" and the open-corner waving stickman mark identify the upstream project. Fork the code freely, and do not use the project name or mark to imply official endorsement of your fork or product.
- End cards are optional. Set `"brand": { "endCard": false }` in your scene JSON if you do not want one.
