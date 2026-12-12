# Production's Tapestry LMDB holds no Tapestry JSON, so every word the Explorer opens there fails with RS5

**Id:** 2026-12-12-production-lmdb-holds-no-tapestry-json
**Type:** bug
**Opened:** 2026-12-12 (closing OPEN.md row `2026-12-12-production-items-lack-tapestrynode-label`, after production's `tapestry-keys` run)
**Status:** OPEN
**Done:** —

**What was seen.** Once all of production's list items carried `TapestryNode`, their word pages opened in the Explorer. Rover's and "JSON Schema"'s pages each show Tier 1, marked Fails: "The Tapestry LMDB holds no Tapestry JSON for this word now. A build ran on this word on 22 Nov 2026." (RS5). Story tapestry-explorer-read #6 found the same on production for the concept header of dog.

**How wide.** Production's `lifecycle status` on 2026-12-12, after the run, has this cache part: 3,621 nodes, all with a tapestryKey, 0 cached and 3,621 not cached. So the store holds no Tapestry JSON at all. Yet Rover's node carries `tapestryJsonUpdatedAt` 2026-11-22 06:11 UTC, so a build stamped it then and its entry is now gone. Staging's store does hold Tapestry JSON: story tapestry-explorer-read #6's check there read Rover's fields at TL1 (slug "rover", breed "goldenRetriever", name "Rover"), from dog.

**Not traced:** why the entries stamped on 22 Nov are missing. The store may have been emptied or replaced since then, or the build may have written to a store that a deploy didn't keep. The backup taken on 2026-12-12 (`20261212T210958Z-5344d3b3`) holds production's `tapestry-lmdb` as it was before `tapestry-keys`.

**Fix shape, the owner's call.**
- The owner builds the words on production, through the Dashboard, a derive-all, or the firmware install's Pass 3. That is a write on production, so it needs the owner's yes.
- Before that, find where the 22 Nov entries went, so a deploy doesn't empty the store again. Under BIBLE §30, a value the LMDB holds that exists nowhere else is part of the self. The tapestryJson cache can be rebuilt from the graph, but the loss of the store still needs explaining.

**Pointer:** the main checkout's `tmp/production-tapestry-keys/status-after.txt` (the cache part); story `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`, Evidence, "On production".
