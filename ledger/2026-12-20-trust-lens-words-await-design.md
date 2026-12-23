# The trust lens's words are not in the design words file yet

**Id:** 2026-12-20-trust-lens-words-await-design
**Type:** docs
**Opened:** 2026-12-20 (`explorer-trust-lens` #1, the owner's ask that day)
**Status:** OPEN
**Done:** —

The trust lens on the graph picture (story `explorer-trust-lens` #1, ADR `explorer-trust-lens/0001`) shows thirteen strings
that no row of `product-team/guides/tapestry-explorer-design-words.md` holds: the toggle, the "only trusted" choice, the
caption, the "showing" line, the reading, failed and not-scored notes, the legend's name, and the five band names. The
story's "Words on screen" lists them as they stand after the review (2026-12-23). They
live in `TRUST_WORDS` in `src/lib/explorerTrust.js` until then. Engineering does not write into `product-team/`.

The lens also departs from nothing the PRD says outright, but its opt-in "only concepts by trusted authors" view narrows a
picture to the owner's point of view, where PRD 7.2 and D57 have the Explorer read everyone's on every visit. The view
resets on each visit and is off by default; the owner chose to keep it (2026-12-23).

**Fix shape:** the product team gives the strings ids in the words file (and a line in the design guide's Pictures
section), then `TRUST_WORDS` moves into `explorerWords.js` under those ids. Close this row with that PR, or when the owner
decides the lens goes.
