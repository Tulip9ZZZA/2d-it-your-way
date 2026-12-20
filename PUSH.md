# Push and Release Guide (`v1.0.0-rc2`)

`gh` is not authenticated in the build environment, so the clean single-commit orphan repository and `v1.0.0-rc2` tag are packaged in `2d-it-your-way-v1.0.0-rc2.zip`.

## 1. Before pushing: fill in placeholders

1. Replace `Tulip9ZZZA/2d-it-your-way` in `README.md` and `https://github.com/Tulip9ZZZA/2d-it-your-way` in `package.json` with your real GitHub repository URL.
2. The orphan commit is authored as `Sulaiman <sulaiman@users.noreply.github.com>`. If you want a different author email, amend before pushing:
   ```bash
   git commit --amend --author="Your Name <you@example.com>" --no-edit
   git tag -f v1.0.0-rc2
   ```

## 2. Push `main` and tag `v1.0.0-rc2`

```bash
unzip 2d-it-your-way-v1.0.0-rc2.zip
cd 2d-it-your-way
git remote add origin https://github.com/Tulip9ZZZA/2d-it-your-way.git
git push -u origin main
git push origin v1.0.0-rc2
```

## 3. Create the GitHub pre-release

```bash
gh release create v1.0.0-rc2 \
  --prerelease \
  --title "2D It Your Way v1.0.0-rc2" \
  --notes-file - <<'EOF'
## What changed in v1.0.0-rc2

- **Wave pose fixed (A1)**: restored open-arm wave geometry across all wave views (`0, 45, 90, 270, 315`) with a numeric geometry probe in `test/rc2-probes.test.mjs`.
- **Example 04 close-up headroom fixed (A2)**: adjusted push-in and tilt so the head never crops at the top edge, backed by a frame-by-frame headroom probe.
- **Refined brand kit (Part B)**: open-corner waving stickman mark selected by a fresh-context blind vision critic from 3 candidates, with outlined Inter 700 SVG wordmark paths (zero live `<text>` tags), dedicated simplified 16px and 32px small-size favicons, regenerated banner, social preview card, and updated default end card.
- **Three "You Own It" showcase films (Part C)**: same 10s shot list rendered as Stock (`stock-ink`), Your Style (`midnight-poster`, +13/-0 JSON lines in `presets/`), and Your Brand & Character (`Kestrel Press` + Pip the Paper Fox, +12 JSON lines in `presets/` + custom JSON rig), with zero edits in `src/`.
- **CI and packaging (A3, A4, A6, A7)**: Linux-only exact-pixel gates, Windows build + unit tests + smoke render, `ffmpeg` install on Linux and Windows, `prepare` build script, cleaned `QUALITY_LOG.md`, and humanized `README.md`.

## Honest limits

- Stock stickman examples lost 0/4 against a hand-illustrated 2D short in blind A/B testing (`docs/dev/QUALITY_LOG.md`). Stock is a starting point; finished illustration requires your own art and style packs.
- Renders are silent MP4 video; mux audio separately with `ffmpeg`.
- Tested on Linux. Windows and macOS are expected to work and are covered by CI, but are not yet verified by hand.
EOF
```

## 4. GitHub repository settings

- **Description** (1 line): `Pure-2D declarative animation workbench: JSON scene spec in, deterministic MP4 out. Bring your own style and characters.`
- **Topics** (9): `2d-animation`, `code-to-video`, `deterministic-video`, `canvas2d`, `skia`, `nodejs`, `ffmpeg`, `procedural-animation`, `open-source`
- **Social preview image**: upload `assets/brand/social-card-1280x640.png` under Settings -> General -> Social preview.
- **Features**: enable **Issues** and **Discussions** under Settings -> General -> Features.
