# On production, the Tapestry LMDB holds no Tapestry JSON for word's elements, so every Explorer mark there is Fails

**Id:** 2026-12-12-production-store-lacks-word-json
**Type:** bug
**Opened:** 2026-12-12 (tapestry-explorer-read #7, its smoke test on production after TapestryProtocol/tapestry#424)
**Status:** OPEN
**Done:** —

**What was seen.** On 2026-12-12 at about 21:25 UTC, a Chrome session signed in on production opened the concept word's Elements tab in the Explorer. All 495 elements read Fails, each with the same reason: "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on 22 Nov 2026." Story 6's smoke test saw the same on the word pages it opened ("Production's Tapestry LMDB held no JSON for the words opened"). On staging, whose store a derive-all filled, word reads 474 Passes and 47 Fails.

**What it means.** The mark is right for what the store holds: rule 2 of PRD D59 (`_check.js`'s `checkOf`, cause `no-json`). But on production the marks say nothing about the words themselves, and a word's page shows Tier 1 only. The words' `tapestryJsonUpdatedAt` says a build ran on 22 Nov 2026, so the entries were written somewhere and are not in the store the server reads now.

**Not known.** Why. The store lives at `<BRAINSTORM_BASE_DIR>/tapestry-lmdb` on the `tapestry-data` volume (`src/lib/tapestry-store.js`; `docker-compose.yml`), and takes in a legacy store at `$HOME/.tapestry/lmdb` at its first open (ADR `tapestry-lmdb-protocol/0003`, Decision 2). Whether the 22 Nov builds wrote to a store a later deploy did not keep, or the take-in found nothing, needs a read on production, which is the owner's call. BIBLE §30 counts a value the store holds and nothing else holds as part of the self, so the cause matters beyond the Explorer.

The fix shape: find where the 22 Nov entries went; then, the owner's call, a derive-all on production fills the store from the graph, as it did on staging.

**Pointer:** story `engineering-team/stories/tapestry-explorer-read/7-the-failing-words-of-a-concept.md` (Evidence, "On production"); `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md` (Evidence); `src/lib/tapestry-store.js`.
