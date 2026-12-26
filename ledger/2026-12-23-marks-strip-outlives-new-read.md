# On a concept's Elements tab, once the marks have failed, making a new element leaves the failure strip up and "Try again" does nothing

**Id:** 2026-12-23-marks-strip-outlives-new-read
**Type:** bug
**Opened:** 2026-12-23 (node-reduction-verdict #2, review of the *tapestry value* caption fix)
**Status:** OPEN
**Done:** —

**What was seen.** In the rendered-page suite's stand-in, with a check request that fails and then a new read of the list, as the "New element" form asks for after making one:

- the strip "The Explorer could not work out the marks." stays, though the new requests go out and are answered;
- "Try again" sends nothing. Reloading the page clears it.

It is older than that fix, which neither causes nor changes it. Nobody has reported it from a real instance.

**The cause** is in `useMarks`. A new list of keys restarts the effect, whose own `failing` starts false, but the `failed` state from before stays true. So the page still reads as failed, and `again` returns early because it goes by `failing`.

**The fix** is likely to clear `failed` when the effect starts over, with a test that makes an element after the marks have failed.

**Pointer:** `ui/src/pages/explorer/useMarks.js:61`; `engineering-team/reviews/done/node-reduction-verdict/tapestry-value-page-caption.md` (Non-blocking 3)
