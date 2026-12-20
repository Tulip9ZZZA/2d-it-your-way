---
name: self-improve
description: Learn from every production run — capture user preferences, critic findings, and failure lessons into a persistent wiki so the next film starts smarter. Use at the end of every run.
---
# Self-improve

## Triggers
End of every production run; after critic rounds; when the user gives feedback.

## Procedure
1. Maintain `agent/knowledge/` as an LLM wiki: `index.md` (catalog by
   category) + `log.md` (append-only, entries like
   `## [date] ingest | title`). Raw user materials stay untouched in
   upload/; the wiki owns distilled pages only.
2. After every film: ingest what happened — what the user liked/disliked,
   critic picks, probe failures, timing feels. One page per concept
   (e.g. "camera-feels.md", "user-brand.md"), updated in place, logged.
3. Before the next film: query the wiki first (index + grep). Answers that
   required exploration become new pages (exploration compounds).
4. Lint the wiki monthly: contradictions, stale claims, orphan pages.
5. Never overwrite stock presets or core with user preferences — user
   taste lives in THEIR packs/specs, recorded in the wiki.

## Verification
index.md lists every page; log.md is append-only and parseable; the next
film's plan cites at least one wiki page.
