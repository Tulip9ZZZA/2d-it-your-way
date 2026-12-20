# PROGRESS

Honest running ledger. No "done" without rendered evidence. Failures stay
listed until understood.

| Date | Milestone | Status | Evidence / notes |
| --- | --- | --- | --- |
| 2026-12-20 | P0 Recon + licenses | DONE | 9 archives re-verified FROM FILES: sickfiber/rigc/rea/gstack MIT, anidoodle Apache-2.0, plugins per-plugin MIT (4 dirs unlicensed → avoided), skills-main/viewpoint-director/camera-kit NO LICENSE → study-only. Ledger: PROVENANCE.md. v0.1.0 tagged `v0.1.0-3d`. |
| 2026-12-20 | P0 Office hours | DONE | 15 rulings in OFFICE_HOURS.md (Hard Rule 2 beats sickfiber's perspective floor; renderer prior; on-twos + full-rate camera; authored views; NOTICE author = git identity, flagged). |
| 2026-12-20 | P1 Spec v2 | DONE | 17/17 tests (tests written first). Banned-3D-key scan in schema (fov/perspective/orbit/mesh/three/…). |
| 2026-12-20 | P2 Pure-2D core | DONE | 52/52: rig+IK 12, camera 12, shadows/lanes/parallax 11, spec 17. Sequential: rig → camera → shadows (gated each). |
| 2026-12-20 | P3 Renderer decision | DONE | Evidence: @napi-rs/canvas 52.5ms/frame vs Chrome 83.8ms/frame, both byte-deterministic; napi = 5 pkgs/2s install, no browser (DECISIONS D-015). Gate PASS out-of-order byte-identical; MP4 frame-exact 48/48. Goldens pinned w/ toolchain string. |
| 2026-12-20 | P4 Stickman port | DONE | Sheet proportions regression-locked (5.5 heads, joint sheet-Ys); 9-action pose library; walk/run contact-pinned via ankle-target IK (feet cannot float); authored view sets + 8-point snap; round-cap ink strokes. 9/9 stickman tests; 63/63 total. hello-stickman MP4 150/150 frames. |
| 2026-12-20 | P5 Style packs | DONE | 4 real folders (stock-ink, riso-duo, blueprint, newsprint) loaded through the user-pack loader; style-aware titleInk (blueprint dark paper → light ink). |
| 2026-12-20 | P6 Examples ×3 | DONE | hello-stickman (150f, truck+pushIn), two-hands-explainer (210f, 2 characters, jump/sit IK-pinned, riso-duo), parallax-short (240f, 4-layer parallax + drift, blueprint). All frame-exact MP4s + specs committed. |
| 2026-12-20 | P7 Skills + agent + docs | DONE | 11 skills (lint PASS), agent/AGENT.md, README/MIGRATION/NOTICE(author=git identity, flagged)/LEGAL_NOTES/CONTRIBUTING/docs ×4, CI workflow. |
| 2026-12-20 | P8 QA + critic | DONE | license-scan PASS; skills-lint PASS (11); deslop probes PASS ×3; full CI script green; blind A/B round 1 in QUALITY_LOG.md. |

## v0.3.0 Release Progress (2026-12-20)
- S0: Visually audited v0.2.0 examples 01-03 vs SickFiber ep01; confirmed D1-D8.
- S1: Added failing probes (`test/probes.test.mjs`) and strict warnings-as-failures in `src/qa/deslop.ts`.
- S2: Fixed D1-D7 across rig (`sit`, `jump`, speed-locked `gait`), camera (`pushIn` `focusChar`), compositor (edge-to-edge ground, grounded props, opaque end-card curtain), and examples 01-03.
- S3/S4: Built real shuffled blind A/B harness (`tools/critic-ab.mjs`), ran fresh-context blind critic across all 4 style packs (`stock-ink`, `riso-duo`, `blueprint`, `newsprint`) vs SickFiber ep01, logged verdicts verbatim in `QUALITY_LOG.md`. Applied bold ink hierarchy + accent bars + framing fixes. Noted Round 3 critic subagent VM disk-full `File sync error` honestly without fabricating a verdict.
- S5: Added N1 (8-point turnaround + `examples/04-turnaround`), N2 (JSON-only custom rig + `examples/05-custom-character`), N3 (9:16 vertical preset + `examples/06-vertical-short`), with unit tests (`test/v030-features.test.mjs`) and visually inspected contact sheets.
- S6: Added `assets/logo.svg`, human `README.md`, updated `NOTICE`, `MIGRATION.md`, `docs/known-limitations.md`, `DECISIONS.md`, `PROVENANCE.md`, `.github/workflows/ci.yml`, removed empty `out/`, re-pinned goldens after visual review.
