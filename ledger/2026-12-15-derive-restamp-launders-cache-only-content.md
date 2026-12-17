# A derive pass re-stamps a hand-written cache entry as `derive:`, so the next refresh drops what only the cache held

**Id:** 2026-12-15-derive-restamp-launders-cache-only-content
**Type:** bug
**Opened:** 2026-12-15 (tapestry-explorer-change, review 1 of "edit a word", non-blocking 1)
**Status:** OPEN
**Done:** —

Story 20's refresh (`refreshFromGraph`) keeps any cache entry whose stamp does not start with `derive:`, which is the principle-4 guard ADR 0020 asked for. But the ordinary derive builds on the stored entry and then stamps it `derive:` (`src/lib/derivers/word.js:69`). That derive runs behind the per-node derive route, the derive-all that firmware install and the Dashboard call, and seed-firmware's refresh. (`import file` no longer does: since story firmware-from-file #4 it rebuilds through `refreshFromGraph`, whose guard keeps an entry not stamped `derive:` untouched, stamp included; ADR firmware-from-file/0003 Decision 5. That is also a note for OPEN.md row 139, whose table is frozen: `import file` now refreshes with `fromGraph`, and the set deriver honours `fromGraph` too.)

So an entry written through `POST /api/tapestry-key/:key`, holding content that exists nowhere else, keeps that content after one derive pass but now carries a `derive:` stamp. The next update-node, create-element or add-to-concept rebuilds it from the graph and drops that content. The review reproduced it stack-free: manual entry → refresh keeps it → derive → stamped `derive:ListItem`, extra section still there → refresh, extra section gone.

ADR 0020 ("destroys nothing that exists only in the LMDB") and BIBLE §29's status line are therefore false as written.

Why it did not block story 20: the only writer of such content is the owner-only POST route, which no page calls, and the instances' stores were empty on 2026-12-01.

The fix shape: `deriveNode` does not re-stamp an entry as `derive:` when the derive built on an entry the derive step did not write (keep its own stamp, or mark it as mixed). Then correct ADR 0020 and BIBLE §29.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/20-edit-a-word.md`, non-blocking 1; probe `/tmp/claude-1000/s/600391402919/scratchpad/r10probe/launder.js` (scratch, may be gone); `src/lib/tapestry-derive.js:209–233`; `src/lib/derivers/word.js:69`; BIBLE §29–30.
