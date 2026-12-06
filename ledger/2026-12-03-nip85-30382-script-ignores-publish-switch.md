# publish_nip85_30382.js sends to outside relays without asking the publish policy

**Id:** 2026-12-03-nip85-30382-script-ignores-publish-switch
**Type:** cleanup
**Opened:** 2026-12-03 (publish-switch #2 (Loom G6.7), story Out of scope)
**Status:** OPEN
**Done:** —

`src/algos/nip85/publish_nip85_30382.js` publishes kind-30382 scores to outside relays and never asks the policy. It is reached only through `publishNip85_deprecating.sh`, which nothing calls (found in publish-switch #1's review). The live kind-30382 route (`POST /api/publish-kind30382`) writes to this instance's relay only and reaches outside through the router, which obeys the switch. Fix shape: delete the script with its deprecated caller, or gate it.

**Pointer:** engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md § Out of scope
