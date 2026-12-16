# Story 7's CSS check reads `rgb(var(--token))` as a raw colour

**Id:** 2026-12-15-dn12-rejects-rgb-var-token
**Type:** meta
**Opened:** 2026-12-15 (tapestry-explorer-change story 18 build and review 1, harness friction 2)
**Status:** OPEN
**Done:** —

DN12 in `test/tapestry-explorer-delete-node.test.js` (around line 1211) requires every rule after the delete block in `explorer.css` to use colour tokens alone, and treats `rgb(var(--brand-primary))` as a raw colour. Story 18 had to move its radio rule earlier in the file to pass. Rules then land by where a test allows them, not where they belong.

The fix: DN12 accepts `rgb(var(--…))` and `rgba(var(--…), …)` as token use, or the check moves to a file-wide rule with the same allowance.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md`, harness friction 2.
