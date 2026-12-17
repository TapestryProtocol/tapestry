# CH51 shows two full stops when the author's key is shortened

**Id:** 2026-12-15-ch51-double-full-stop
**Type:** ui
**Opened:** 2026-12-15 (tapestry-explorer-change story 18 build; the owner decided the fix on 2026-12-15)
**Status:** OPEN
**Done:** —

CH51 reads "{name} was made by {public key}. Only {public key} can change …". A shortened key already ends in "…", so the page shows "made by 9a410c3d…. Only 9a410c3d… can change microchip."

The owner's decision: drop the full stop after a shortened key that ends in "…". Do it once both stories that add CH51 (story 18, a concept's properties; story 20, edit a word) are on staging, so the rule lives in one place. The fill rule, not the words file, should drop it, so other words that end a sentence on a shortened key get the same fix.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md`, pending owner 3.
