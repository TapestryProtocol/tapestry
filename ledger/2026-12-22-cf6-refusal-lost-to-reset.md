# CF6's direct 403 upload sometimes loses its refusal: the suite's fault server closes the connection without reading the body, as the instance stopped doing in story 131

**Id:** 2026-12-22-cf6-refusal-lost-to-reset
**Type:** bug
**Opened:** 2026-12-22 (found by the review of story `test-suite-hermeticity` #9)
**Status:** DONE
**Done:** 2026-12-22. Fixed at its root in story `test-suite-hermeticity` #10: the fault server's four modes that answer an upload before reading it (`forbidden-403`, `wrong-ct-415`, `proxy-413-html`, `redirect`) now refuse as the instance does (ADR `graph-operations-first-slice/0131`): the answer first, saying its length, then the rest of the body read within the instance's bounds by its own `drainRequestBody`, then the close. CF20 checks each of them over a raw socket. The probe kept the 403 in 1,200 of 1,200 runs (900 on this Mac on Node 22, 24 and 26; 300 in a Linux `node:22` container), while the old handler, run beside it as a control, lost 14 of 100 here and 4 of 100 on Linux. Pull request: to come.

**What was seen.** `test/operations/cli-files-agent-through-cli.test.js` CF6 ends by sending CF6's 128 KiB + 37 byte file to the suite's fault server, `fault ul --mode forbidden-403`, and expects exit 1 with the 403 JSON on stdout. Sometimes the CLI exits 3 instead: "the instance closed the connection while the file was being sent (EPIPE, after 131,109 bytes), so it probably refused the file; its answer, if it gave one, was lost". No ledger row records a CI run failing on it. Local runs of the whole suite, all with story #9's CLI:
- Linux (`node:22` container): 1 of the review's 3 runs.
- This Mac: 2 of 4 runs on 2026-12-22. Earlier runs here passed CF6.

**The cause.** In mode `forbidden-403` the fault server calls `req.resume()`, sets `Connection: close` and answers at once. Node then closes the socket after the answer, while the CLI is still sending. Closing a socket with unread bytes makes the kernel reset the connection, and the reset can discard the 403 before the CLI reads it. That is the race story `graph-operations-first-slice` #131 fixed in the instance: the instance drains a refused body, within a bound, before it closes. The fault server's 403 mode was not changed with it. The CLI handles the reset as designed, and its message says the answer may have been lost.

**Not caused by story #9.** The review's probe, `tmp/review9/cf6probe.js`, sends only this upload, 100 times a block, with the real CLI. The rate moved in opposite directions on the two machines after #9's change to the CLI, so #9 neither causes nor cures it:
- Linux, 300 runs: 47 lost with the CLI before #9, 22 with #9's.
- This Mac, 300 runs (`tmp/cf18-probe/round2/cf6-mac-compare.out`): 60 lost before #9, 77 with #9's.

A file that is a multiple of 64 KiB (131,072 bytes) lost none in 100 runs on Linux, either way. A parallel session found the same race while fixing CF18 (ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole`): 32 of 300 refusals lost on this Mac, sending to a copy of the handler two at a time (the main checkout's `tmp/cf18/refuse.js`).

**Fix direction (done in story #10; see Done).** Have the fault server's `forbidden-403` mode refuse as the instance does (story 131, ADR 0131): answer first, then read the rest of the body within the instance's bounds before closing. Draining before answering is ADR 0131's rejected option. CF10's `wrong-ct-415` and `proxy-413-html` modes close the same way. CF10 sends a 5-byte file, in one write, so it likely can't meet the race, but the same fix keeps those modes honest too. Story #10 did all of this in `test-suite-hermeticity`. Its check is CF20, a raw-socket case, with the repeated upload kept as a probe outside the suite. This paragraph first said "drain the body before it answers", the wording of story #9's review; story #10's review corrected it.

**Found while fixing it.** The 413 HTML and the 302 were sent with no Content-Length: `writeHead` with a headers object sends the head at once, and with `Connection: close` Node then marks the answer's end by closing. So a sender could know it had the whole answer only once the connection closed. With a drain, the CLI would have waited out the 2 s bound in CF10 and CF12. Story #10's answers all say their length, as the instance's refusals do (`answerJson`), and as a proxy such as nginx does.

**Pointer:** `engineering-team/reviews/test-suite-hermeticity/9-growing-file-never-arrives-whole.md` (Non-blocking 1). The probe and its logs are in the main checkout's `tmp/review9/` and `tmp/cf18-probe/round2/`, copied from story #9's worktree.
