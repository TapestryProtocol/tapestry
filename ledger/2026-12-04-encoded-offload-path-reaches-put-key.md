# A percent-encoded spelling of an offload path is answered by `POST /api/tapestry-key/:key`, which stores the request's data under the key "offload"

**Id:** 2026-12-04-encoded-offload-path-reaches-put-key
**Type:** bug
**Opened:** 2026-12-04 (`tapestry-lmdb-protocol` #4, review, non-blocking 3)
**Status:** OPEN
**Done:** —

**What was seen.** Story `tapestry-lmdb-protocol` #4 closed both offload routes. They stay registered ahead of `POST /api/tapestry-key/:key` (`src/api/tapestry-key/index.js:380–381`, then `:387`), so a request to either path gets the refusal, not `/:key`. A percent-encoded spelling gets past that:

- `POST /api/tapestry-key/%6Fffload` has the "o" percent-encoded, which RFC 3986 §2.3 makes the same URI as `/offload`.
- Express 4 matches a registered path before it decodes. So that request misses the literal route, and matches `/:key`, whose parameter Express then decodes to "offload". Checked with Express 4.21.2's own path matcher.
- The review's probe, as the owner, with `{ "data": { "a": 1 } }`: 200 from `handlePut`. It put the data in the store under the key "offload", and ran its Cypher write. On a real graph that write matches no node, since a tapestryKey is a UUID (`src/lib/tapestry-key-cypher.js:26`).
- It was the same before the story, at `2dac868c1`.

**Why it is small.** Only the owner, an admin or a direct-local caller reaches `/:key` (`src/middleware/routeAccess.js:472`, `OWNER_ACTION`). They can already store anything under any key there, and it moves no `json` tag's content out of Neo4j. So the guard's aim holds. It falls short of the story's Notes: "A request to either path must never be answered by that route."

**Fix shape.** When `/:key` goes or changes with the builds (ADR `tapestry-lmdb-protocol/0001`, Decision 10), have it refuse a key that isn't a tapestryKey. Until then, nothing needs doing.

**Pointer:** `engineering-team/reviews/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md`, non-blocking 3; story `tapestry-lmdb-protocol` #4, Notes.
