# The sign-in-handshake suite fails when copies or other suites run beside it, because it reads its app's log too soon

**Id:** 2026-12-27-sign-in-suite-log-race
**Type:** bug
**Opened:** 2026-12-27 (`graph-operations-first-slice` #135, implementation)
**Status:** OPEN
**Done:** —

**What was seen.** Two whole gate runs (`20261227T050059Z-25260-02bf`, `20261227T054944Z-22126-2d1b`) failed this suite; it passes when
run alone. On `staging` at `17852499b`, with no other change, 24 of 40 runs failed with eight running at once, always in these two tests:

- "the first step asks the settings reader for nothing": it got the settings reader's lines.
- "the handshake logs no key and no path": it found 9 failure lines, not 10.

**Likely cause, not confirmed.** The test server writes its log from another process. A line written before `clearLog()` can arrive after it,
and a failure's line can still be on its way when the test counts.

**Fix shape.** Before clearing or counting, wait for a line known to be the last one written, as the first test already does after its failed
check. Then run it eight at a time, forty times, to see it hold.

**Pointer:** `test/sign-in-handshake.test.js:188` and `:200`.
