# `trusted-dictionary`'s live checks can leave a snapshot with no members on the shared local stack, and its teardown never removes one

**Id:** 2026-12-05-trusted-dictionary-leaves-empty-snapshot
**Type:** cleanup
**Opened:** 2026-12-05 (tapestry-lmdb-protocol #2, review round 4, harness friction 3)
**Status:** OPEN
**Done:** —

**What was seen.**
- **What is there.** The local stack's relay holds one trusted-dictionary snapshot element, "dictionary 2026-12-04
  23:39:33 — 0 concepts": signed by the local SBA, created at 23:39:44Z on 2026-12-04, with no members. A GET scan
  (`/api/strfry/scan`, `kinds: [39999]`, `#z` = the SBA's `trusted-dictionary-snapshot` header) found it at 00:01Z and
  00:08Z on 2026-12-05 (the review) and again at 00:14Z (the session).
- **Where it came from.** Round 4's review gate (`20261204T232335Z-90980-6a05`, 23:23:35Z to 23:39:48Z). In that run
  the suite's one probe (`/api/assistant/pubkey`, 2.5 s, `test/trusted-dictionary.test.js:374`) got through, and the
  live checks after it timed out against a slow stack. H4's loopback POST to `/api/normalize/trusted-dictionary-snapshot`
  failed ("Command failed"), so the server most likely minted after the suite had stopped waiting. The review found no
  other gate record that overlaps that time, and only this suite calls the mint route.
- **Why it stays.** H5's teardown bares only a snapshot whose members are all fixtures, by design: "A snapshot with
  any non-fixture member (or no members) is never touched." (`test/trusted-dictionary.test.js:582–585`, the check at
  `:594`). An empty snapshot can't be told from one the owner meant, so the suite's own empty mint is skipped too.
- **What it costs.** The suite's header says the cleanup is there so that "the strip shows only deliberate publishes"
  (`:58–60`). A run that times out at the wrong moment defeats that, once per run. The graph-side element node stays
  in any case, as the header says it does by design.

**Fix shape.** Let the suite know its own mint without reading its members: for example, have H5 bare a snapshot the
SBA signed between H4's request and the teardown, or send H4's request with a marker the route records on the element.
Removing the one there now is a write to the shared stack, for whoever runs it.

**Pointer:** `engineering-team/reviews/tapestry-lmdb-protocol/2-what-a-word-is-and-what-a-validation-node-judges.md`
(round 4, harness friction 3); `test/trusted-dictionary.test.js:530–600`; OPEN.md rows 293 and 294 (the same family:
a full run's fixtures left on the shared stack); OPEN.md row `2026-09-20-live-tier-fails-on-stale-stack` (a probe at a
suite's start can't see a stack that answers and then stops).
