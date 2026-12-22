# "Check every word" takes over 9 s on the owner's instance, against a 4 s bound

**Id:** 2026-12-22-check-every-word-slow-owner-instance
**Type:** cleanup
**Opened:** 2026-12-22 (story `tapestry-explorer-validation` #1, its last check after the merge)
**Status:** DONE
**Done:** 2026-12-22. Fixed by story `tapestry-explorer-validation` #2, merged into `staging` via TapestryProtocol/tapestry#577 (`955e0061a`). The second press on the owner's instance now holds the bound, and the owner left the first press after a restart out of it (below).

ADR `tapestry-explorer-validation/0001` Decision 8 bounds every mark at the owner's size to 4 s. On david.tapestry.ninja (3,040 words) the Nodes tab's "Check every word" took 9,509 ms on the first press and 9,082 ms on the second. The marks are right. The page shows its progress and stays usable while it runs.

| | Bound | First press | Second press | One at a time | Local measure, after the first requests (ADR Amendment 2) |
|---|---|---|---|---|---|
| Every mark | 4,000 ms | 9,509 ms | 9,082 ms | | 1,285–1,290 ms (2,453 ms on the first visit) |
| `check-nodes`, 100 keys | 500 ms | median 822 ms | median 833 ms | 323–766 ms | 65–67 ms |
| `list-words`, a page of 200 | 300 ms | median 506 ms | median 462 ms | 129–169 ms | 20–26 ms |

**What the figures say:**
- **The time is the server's.** A static file from the same host answered in about 25 ms.
- **Requests slow each other down.** Four `check-nodes` requests at once took 966 ms each, about 240 ms of the server's time apiece.
- **Both reads are slower than the local measure by a similar factor,** about six when sent alone. That suggests the server's speed rather than one bad plan. It isn't proved.
- **Fixing `list-words` alone would not reach 4 s.** Its 16 pages run one after another and ended at 7.6 s of the first press's 9.5 s. But the 32 `check-nodes` requests would still take about 7.7 s at the rate measured with four at once.

**Not looked at:** the server's size, what else it was running at the time, its query plans, and which of `check-nodes`' statements takes the time.

**Fix shape:**
1. Find where `check-nodes` spends its time on that instance, with the owner's yes: `PROFILE` each of its statements there.
2. If one or two statements dominate, make them cheaper. `placementGraph`'s two scan the concept structure on every request that holds a word of two concepts or more, so reading them once for a whole check is worth weighing.
3. `list-words` counting its total on its first page only is the lever ADR Amendment 2 already names.
4. If the server's speed is the whole of it, take the figures to the owner and set a bound for that size of server.

**Closed (2026-12-22):**
- **The cause was in the server's own JavaScript,** not in `placementGraph`'s statements or the server's size alone. `check-nodes` kept the last 32 JSON Schemas it had prepared, the owner's words use 67, and it read a schema's whole text again for every check of every word. Story 2 prepares each JSON Schema once.
- **Timed again on david.tapestry.ninja,** after its nightly update, with the same marks (2,429 pass, 611 fail, 0 could not be checked):

  | | Bound | First press | Second press |
  |---|---|---|---|
  | Every mark | 4,000 ms | 7,857 ms, missed | 3,752 ms, held |
  | `check-nodes`, median | 500 ms | 432 ms | 333 ms |
  | `list-words`, median | 300 ms | 254 ms | 169 ms |

- **The owner's decision:** the 4 s bound applies from the second "Check every word" after a server start. The first is recorded and not bounded (ADR `tapestry-explorer-validation/0001` Amendment 4). The presses came about three minutes after the nightly restart. A server warming up fits the first one's slow start, but isn't proved.
- **The margin is thin:** 248 ms, on one reading. Amendment 4 says where to look if a later press goes over.

**Pointer:** ADR `tapestry-explorer-validation/0001` Decision 8 and Amendments 2 to 4; story 2's "After the merge"; the story's Evidence, "On the owner's instance"; `src/operations/catalog/graph/check-nodes.js`, `list-words.js`; `ui/src/pages/explorer/useNodeMarks.js`. The records are in the main checkout's `tmp/explorer-nodes-validation/owner-instance/`, `2026-12-21.md` and `2026-12-22.md`.
