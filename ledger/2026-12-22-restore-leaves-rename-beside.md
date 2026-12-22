# A firmware restore brings back firmware's name but leaves the owner's rename in a section kept beside the node

**Id:** 2026-12-22-restore-leaves-rename-beside
**Type:** feature
**Opened:** 2026-12-22 (firmware-safety-switch #4, A12.15.d, review round 1, finding 12)
**Status:** OPEN
**Done:** —

A decision owed by the owner. Seen in the server review's probe: one of firmware's relays was given a `dog` section kept beside it (`tapestryOwnSections`), renamed with safety off, then restored with `lifecycle seed-firmware { take: [<the relay>] }`. The node's name is firmware's again, but its `tapestryOwnSections` still reads `{"dog":{"name":"nostr.wine, owner renamed","slug":"nostr-wine-owner-renamed"}}`, and no rule or check reports the mismatch.

The cause is seed-firmware's `take` as it has been (`src/operations/catalog/lifecycle/_seed.js:535-541`), which writes only the node's tags, name, tapestryValue and labels. That is within ADR firmware-safety-switch/0004 § 4a, and principle 4 holds: the section is kept, not destroyed.

**The question:** should a restore carry firmware's name into a section kept beside the node that holds the rename, as `graph update-node`'s rename does for the owner's own sections? Or should the section keep the owner's words, with a check that reports the mismatch? Either is a story of its own; neither changes what story 4 shipped.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`, finding 12.
