# A stylesheet check in the tag-detail suite has failed since 2026-11-01, and shows only when the local stack answers

**Id:** 2026-12-04-tag-row-counts-opacity-check-stale
**Type:** bug
**Opened:** 2026-12-04 (`tapestry-lmdb-protocol` #4, Implementation, found in passing)
**Status:** OPEN
**Done:** —

**What was seen.** AC-7 of `test/tag-detail-curated-view-and-pin-polish.test.js` (`:290–303`) wants an `opacity: 0.xx` declaration in the `.bs-tag-row-counts` rule. Its pattern is `/opacity\s*:\s*0?\.\d+/`.

The rule said `opacity: 0.55;` until `94deec339` (appearance-setting #3, 2026-11-01). Since then it has said `opacity: var(--bsp-opacity-dim, 0.55);` (`ui/src/styles.css:5441`), which the pattern doesn't accept. The check reads only the file, so it fails on every tree since then.

**Why nobody saw it.** The whole suite skips when the local stack doesn't answer its probe: `/api/auth/user-classification`, with a 2 s limit (`:72`).
- In gate `20261204T130418Z-84147-ace7` the stack didn't answer, and the suite skipped 33 of 33.
- In `20261204T141054Z-56372-173b` it answered, and AC-7 failed, on a stylesheet identical byte for byte.

**Fix shape.** Either:
- let the pattern take a `var()` with a fallback, such as `/opacity\s*:\s*(?:var\([^,)]+,\s*)?0?\.\d+/`;
- or move the checks that read only files into a suite that doesn't wait on the stack, so a stale check can't hide behind a skip.

**Pointer:** `test/tag-detail-curated-view-and-pin-polish.test.js:290`; `ui/src/styles.css:5434–5442`. Related: `2026-12-01-appearance-suites-freeze-stylesheet`, the same book's other stylesheet checks.
