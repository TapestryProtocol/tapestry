# `/whats-open` does not flag a new stories queue that waits for promotion when an older section of the same file is stamped Consumed

**Id:** 2026-12-09-whats-open-misses-new-queue
**Type:** meta
**Opened:** 2026-12-09 (product retro at the Story Decomposition gate, tapestry-explorer)
**Status:** OPEN
**Done:** —

**What was seen.** `product-team/stories-queue.md` holds one section for each product, newest first. `scripts/whats-open.sh` reports a pending handoff only when no `**Status:**` line in the whole file names Promoted, Consumed or Shipped. Older sections carry such stamps, so the check passes while the newest section reads "Ready for promotion". Measured on 2026-12-09: with the Tapestry Explorer section on top and "Ready for promotion", the roll-up printed no stories-queue line.

**Fix shape.** Read the first `**Status:**` line of the file, the newest section's, and flag it when it names none of the three stamps.

**Pointer:** `scripts/whats-open.sh` (the stories-queue check).
