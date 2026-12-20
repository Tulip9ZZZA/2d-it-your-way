---
name: license-guard
description: Keep the project clean-room safe — verify licenses of every dependency/source, maintain PROVENANCE.md, run the scanner. Use when adding any dependency or studying a new reference.
---
# License guard

## Triggers
Adding a dependency; studying a new reference; before any release.

## Procedure
1. Before adding ANY dependency: `npm view <pkg> license` + read the actual
   LICENSE file. Allowed: MIT, Apache-2.0, BSD, ISC, CC0, Unlicense, OFL
   (fonts). Everything else: stop and record a decision.
2. Before studying a reference: find its LICENSE/COPYING file. No license
   file = study-only (ideas, never text/code). viewpoint-director and
   camera-kit are study-only — treat their text as read-only inspiration.
3. Log everything in PROVENANCE.md: source, path/URL, verified license,
   ideas learned, where they landed.
4. `npm run license-scan` (CI fails on offenders). Remotion stays
   user-installed and never bundled.
5. Keep NOTICE current (author + attributions). LICENSE is Apache-2.0;
   docs/presets CC-BY-4.0.

## Verification
license-scan exit 0; PROVENANCE rows verified from actual files (never from
someone else's notes); no forbidden markers in source.
