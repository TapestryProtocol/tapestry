# CF18 failed CI on a docs-only pull request: a file that grew while the CLI sent it reached the instance whole, because the CLI can hand over every byte it checked before it reads where the file ends

**Id:** 2026-12-22-cf18-grown-file-reaches-instance-whole
**Type:** bug
**Opened:** 2026-12-22 (four CI failures on 2026-12-21 and 22, first PR #564's run 50914815344; the side session fixing it, story test-suite-hermeticity #9)
**Status:** DONE
**Done:** 2026-12-22. Fixed at its root in story `test-suite-hermeticity` #9: `clients/cli/src/files.js` holds back the last checked bytes until the file's read finds its end, so a file that grows or shrinks part-way never reaches the instance whole, and the CLI exits 3. CF18 changes the file right after the CLI's first read (`test/helpers/cliFileBodyChange.js`) and checks the instance never held the whole body. Pull request #579.

**What was seen.** `test/operations/cli-files-agent-through-cli.test.js` CF18 failed `stack-free-part (5)` of CI run 50914815344 at 22:37 UTC on 2026-12-21 (attempt 1, job 157168475434): "a growing file fails exit 3; exit 0; stdout {"success": true, "data": {"bytes": 8388608}}; stderr """. It was PR #564's run, an ADR pull request that changes no CLI code. Its other 18 cases passed. A second attempt of the run, started at 02:51 UTC from the agents' account at the owner's word, failed CF18 the same way (job 157312565413). CF18 writes an 8 MiB file. The fault server appends 1 MiB to the file when the upload's first chunk arrives, and the case expects exit 3 and "changed size while uploading". CF18 came with story `graph-operations-first-slice` #130, promoted in #560. This session ran nothing again.

**It failed four times in all,** each in `stack-free-part (5)` and each the same way: exit 0, `"bytes": 8388608`. A parallel session's review found the last three (see the end of this row):

| When CF18 failed (UTC) | Run | Job |
|---|---|---|
| 2026-12-21 22:37 | 50914815344, PR #564, attempt 1 | 157168475434 |
| 2026-12-22 02:44 | 50955628198, PR #572 | 157305489162 |
| 2026-12-22 02:53 | 50956702079, PR #571, attempt 1 | 157309058241 |
| 2026-12-22 03:00 | 50914815344, PR #564, attempt 2 | 157312565413 |

The times are the CF18 lines in each job's log. PR #571's run passed on a second attempt, started from the owner's account, so a search of failed runs alone misses that failure. The logs of the middle two are in `tmp/cf18-probe/round2/ci/`.

**The cause: the CLI's growth check can come too late, whatever the test does.** `clients/cli/src/files.js` `sendFile` sends a regular file with `Content-Length` set to its size when it was checked. A counter between the file and the request fails the upload once it reads more bytes than that. When a read ends exactly at the checked size, the counter reads past it only after it has handed every checked byte to the request. That happens every time for a size that is a multiple of the CLI's 64 KiB reads, as CF18's 8 MiB is. For other sizes it happens only when the file grows just after the read that reaches the checked size: a file that grew earlier is caught by the read that crosses that size, and that read's bytes are never sent. By then the instance holds a whole body, as `Content-Length` counts it, and may act on it and answer before the CLI's next read returns. That gives two outcomes, and both are wrong:
- **The instance's answer arrives first.** The CLI stops counting, prints the answer and exits 0. That is the CI failure.
- **The CLI's read arrives first.** The CLI exits 3, "changed size while uploading", but the last checked bytes are already on their way. The instance receives the whole 8 MiB body and acts on it anyway. CF18 can't see this outcome, so it passes.

**Measured.** The probes used the real CLI against a copy of the suite's fault server, recording whether the server's request ended with the whole declared body (`tmp/cf18-probe/realcli.js`, `realcli2.js`). Linux runs were in a `node:22` container (Node 22.24.0, kernel 6.8, as on CI's Ubuntu runners). Mac runs were on this Mac (Node 24.18.0).
- **CF18 as written,** growing the file when the first chunk arrives:
  - Linux: the CLI exited 0 in 2 of 40 runs, and the instance held the whole body in 30 of 30.
  - Mac: exit 3 in 40 of 40, which is why CF18 passes here.
- **Growth right after the CLI's first read of the file,** placed by a preload in the CLI's process (`tmp/cf18-probe/grow-preload.js`):
  - Linux: the whole body arrived in 30 of 30, and in 5 of those the CLI exited 0.
  - Mac: the whole body arrived in 10 of 10.
- **The file cut to 4 MiB after the first read:** exit 3 and no whole body in every run, on both machines. The CLI's end-of-file check already handles a file that shrinks.
- **With a candidate fix** (the CLI holds the last checked chunk until it reads the file's end; `tmp/cf18-probe/cli-fixed/`): exit 3 and no whole body in every run of all three cases, 30 each on Linux and 10 each on the Mac. The server stopped at 8,323,072 of 8,388,608 bytes.

**Not the first hypothesis.** The first guess was that on a slow runner the CLI reached end-of-file before the server appended. Two measurements ruled that out:
- in every miss, the CLI's read stream had not ended;
- the server held only 32 to 64 KiB when it appended.

On Linux, a CLI can't read more than about 2.6 MiB ahead of a server that has read nothing (`tmp/cf18-probe/probe.js`). So CF18's expectation states the CLI's promise, story 130's AC5: "a file that changes size while it is sent" fails with exit 3. The test's timing only decides whether the CLI's flaw shows.

**Fix shape.** Story `test-suite-hermeticity` #9: the CLI holds back the last of the bytes it checked until it has read the file's end there. A file that grows before the CLI reaches its end then never reaches the instance whole, and the CLI exits 3. CF18 grows the file at a point the CLI is known to have reached and not passed: right after its first read, through a preload, the way story #8's suite holds a run. It also checks that the instance never held the whole body, and checks a shrink the same way. The fix is never a retry, a sleep, a move out of the gate or a quarantine entry.

**A second fix, set aside.** Another session fixed the same bug at the same time, also as story `test-suite-hermeticity` #9, on the local branch `fix/cf18-grows-before-the-last-read` (tip `48bf701a6`, never pushed). Its change to `sendFile` holds the same last chunk. Its review found the two branches, and the owner chose this one. That review also found the later failures above, the later second attempts named in OPERATIONS.md §15, and CF16's memory reading (ledger row `2026-12-22-cf16-download-memory-near-cap`). Its records are in the main checkout's `tmp/cf18/`.

**Pointer:** `engineering-team/stories/test-suite-hermeticity/9-growing-file-never-arrives-whole.md`. The probes, their logs and both attempts' CI logs are in the main checkout's `tmp/cf18-probe/`, copied from this story's worktree. The review's probes are in its `tmp/review9/`.
