# Test Plan: Story 10 — The file suite's fault server reads a refused upload before it closes, so CF6's 403 always arrives

**Story:** `engineering-team/stories/test-suite-hermeticity/10-fault-server-refusals-arrive-whole.md`
**ADR:** none. Architecture was skipped as obvious, and the owner approved that at the planning gate. The drain it copies is ADR `graph-operations-first-slice/0131`'s.
**Date:** 2026-12-22

## Coverage map

One new case, **CF20**, in the external CLI's file suite (`test/operations/cli-files-agent-through-cli.test.js`). It talks to the suite's fault server over a raw socket, so it sees what the server does, not what the CLI makes of it. It covers the four upload modes that answer before reading the body: `forbidden-403`, `wrong-ct-415`, `proxy-413-html` and `redirect`. The bounds it checks against are the instance's own: `REFUSED_BODY_DRAIN_BYTES` and `REFUSED_BODY_DRAIN_MS`, read from `src/operations/http.js`. If the instance's bounds change, CF20 follows them.

| Criterion | Test | Level |
|---|---|---|
| AC1 | **CF20, first part,** for each mode at once, on its own connection. The sender declares CF6's 131,109 bytes and sends the request head alone. In order:<br>1. It reads the mode's whole answer, which must have a Content-Length, and checks that the answer is the mode's own: 403 `not-allowed`, 415 `wrong-content-type`, 413 HTML, or 302 to the trap.<br>2. It sends the first 16 KiB of the body and waits 250 ms. The server must not have ended its side or reset the connection by then.<br>3. It sends the rest and waits for the close. The server must end its side (FIN) with no error such as ECONNRESET.<br>Step 1 shows that the path ran: the handler answered. So step 2's "not closed" can't pass because nothing happened (`3-test-design.md`, Common pitfalls). The 250 ms is far inside the instance's 2 s, so a slow runner can't turn a correct server red. | suite (raw socket) |
| AC2 | **CF20, second part: the time bound.** For each mode at once: head only, the answer, then nothing more. The server must close between 1.5 s and 4.5 s after its answer, as RD4 holds the instance (`test/operations/refused-upload-drain.test.js`). A guard at 8 s stops a server that never closes from hanging the suite.<br>**CF20, third part: the byte bound.** For each mode in turn: the sender declares 1 GiB and writes without stopping after the answer. The server must cut it off after at least 8 MiB and before 32 MiB have gone out. The extra allows for the kernel's buffers, and a guard stops the sender at 64 MiB. | suite (raw socket) |
| AC3 | **No suite test: the probe, at Implementation.** `tmp/cf6/cf6probe.js` (git ignores it; it will be copied to the main checkout's `tmp/cf6/`) is the review's probe, adapted. With `HANDLER=suite`, the default, it starts the suite's own fault server, through `startFaultServer`, which the suite now exports. It then runs the real CLI's CF6 upload against it `RUNS` times. `HANDLER=copy` keeps the review's copy of the old handler, for comparison. It runs three blocks of 100 on Node 22 (through the safe wrapper), 24 and 26 on this Mac, and three in a Linux `node:22` container. | verification |
| AC4 | **No new test.** CF6, CF10 and CF12 are unchanged, and the whole suite must pass. `test/operations/refused-upload-drain.test.js` runs at Implementation. The suite's time is compared before and after: CF20 itself adds about 2.5 s, most of it the time bound's wait, and the other cases must add nothing. | suite; verification |
| AC5 | The pull request's own CI run, part by part, never run again whatever it says (OPERATIONS.md §15). | CI |
| AC6 | **No test.** The ledger row, OPERATIONS.md §15's bullet and the suite's header are written at Implementation and audited at Review. | review |

**An answer must say its length.** CF20 turned this up. Today the 413 HTML and the 302 are sent with no Content-Length: `writeHead` with a headers object sends the head at once, and with `Connection: close` Node then marks the answer's end by closing. A sender can't know it has the whole answer while the server is still reading. With a drain, the CLI would wait the full 2 s for a close it needs, in CF10 and CF12. The instance's refusals always say their length (`answerJson` in `src/operations/http.js`), and so does a proxy such as nginx. So CF20 requires one.

## Edge cases

- [x] **A refusal after the whole body has arrived** (nothing left to read): CF10's and CF12's 5-byte files, unchanged.
- [x] **A sender that stops sending and closes once it has the answer:** CF6's real CLI, which exits as soon as it has the 403. The server must not wait out its bound for a closed peer. The suite's time shows whether it does.
- [x] **A sender that stalls:** CF20, the time bound.
- [x] **A sender that never stops:** CF20, the byte bound.
- [x] **A server that drains before it answers** (reads the whole body, then refuses): CF20 fails it at step 1. The answer must come while the body is incomplete, as the instance's does (mutant below).
- [ ] **A chunked upload (no Content-Length) refused early:** not covered here. The fault server's refusal modes are only reached with a file of fixed size. The instance's drain of a chunked body is RD2's ("chunked limitStream 413").

## Before: today's fault server fails, for the reason it names

Runs went through the safe wrapper (`tmp/cf6/safe/safe-run22.sh`, a copy of story #9's):
- `curl` and `docker` stubbed first on `PATH`;
- a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints;
- `TAPESTRY_CONTAINER` unset;
- Node 22.23.1, as on CI.

Logs are in `tmp/cf6/phase3/`. The suite ran three times on the failing tests' tree, with today's fault server:
- **CF20 failed in each run,** for every mode, in every part (`before-{1,2,3}.log`):
  - the 413 and 302 answers have no Content-Length;
  - each mode closed the connection 0 to 1 ms after its answer, with 16,384 of 131,109 bytes sent. Three of the four got ECONNRESET on that send;
  - each stalled sender was closed 0 to 1 ms after the answer, against the 2,000 ms bound;
  - each endless sender was cut off after 327,680 bytes, against 8,388,608.
- **CF6 itself failed in run 3,** the flake this story fixes: "direct 403 upload; exit 3 … the instance closed the connection while the file was being sent (EPIPE, after 131,109 bytes) … its answer, if it gave one, was lost".
- **Every other case passed** in each run, and every stub count is 0.
- **The probe:** `HANDLER=suite` on Node 24 lost 4 of 100 (`probe-before-suite-node24.out`). On the same day `HANDLER=copy` lost 10 of 100 on Node 24, 2 of 100 on Node 26, and 0 of 100 on Node 22 (`tmp/cf6/before-copy-probe*.out`).

## The candidate and the mutants (Tester's check, not the implementation)

A candidate fix was put in the fault server, run and taken out again (`tmp/cf6/phase3/prototype.diff`). One function answers each of the four modes as `answerJson` does, with a Content-Length and `Connection: close`. It then reads the rest with the instance's own `drainRequestBody`, and ends, or destroys the socket if a bound was passed. It doesn't bind the Implementer.

| Change | Suite | Fails |
|---|---|---|
| The candidate | 20 of 20, 17.9 s (`prototype.log`; 15.4 to 19.9 s before) | — |
| The candidate, probe, 100 runs each on Node 24, 26 and 22 | 300 of 300 kept the 403 (`probe-prototype.out`) | — |
| The drain unbounded (wait for the body's end) | 19 of 20 (`mutant-unbounded.log`) | CF20: time and byte bounds |
| No byte bound (time bound only) | 19 of 20 (`mutant-no-byte-bound.log`) | CF20: byte bound |
| The 413 and 302 with no Content-Length | 19 of 20 (`mutant-no-length.log`) | CF20: no Content-Length |
| Drain before answering | 19 of 20 (`mutant-drain-first.log`) | CF20: no answer while the body is incomplete |
| Only the 403 drains | 19 of 20 (`mutant-only-403.log`) | CF20: the other modes |

## Test infrastructure

- Test framework: the repo's own suite runner (`makeSuite` in `test/helpers/graphOpsSuite.js`), as every suite under `test/operations/` uses.
- **`rawUpload(mode, declared)`** in the suite: a raw `net` connection that sends a POST head to the fault server and reads the answer by its Content-Length. It records whether and when the server ended its side, the socket closed, or an error came, and how many body bytes went out. It has `send(n)` and `pump(cap)` for writing more, and a guard, 8 s by default, that destroys the socket so no check can hang the suite.
- **`startFaultServer` is exported** with `run`, for the probe. Requiring the suite runs nothing: it only defines its cases.
- **Prerequisites:** none beyond the suite's own. It is stack-free, as before.

## How to run

Never the full `npm test` on this Mac: it writes to the live agent-memory instance. One suite, through the safe wrapper:

```
CF18_TREE=$PWD tmp/cf6/safe/safe-run22.sh test/operations/cli-files-agent-through-cli.test.js
```

The probe (`HANDLER=suite` by default; `RUNS` defaults to 100):

```
CF18_TREE=$PWD ROOT=$PWD tmp/cf6/safe/safe-run22.sh tmp/cf6/cf6probe.js
```

## Verification

The new test fails with the current code. Confirmed on 2026-12-22 on `945433821` (the story commit) with the failing test on top, run 3 of 3 (`tmp/cf6/phase3/before-3.log`), abridged:

```
  FAIL  CF6: an admin calling owner-only file operations gets a readable refusal (omitted from list, or direct 403)
        direct 403 upload; exit 3; stdout ""; stderr "POST /api/tapestry/fault/ul on http://127.0.0.1:49241: the instance closed the connection while the file was being sent (EPIPE, after 131,109 bytes), so it probably refused the file; its answer, if it gave one, was lost. …"
  FAIL  CF20: each fault-server upload mode that answers early reads the whole body, within the instance's bounds, before it closes
        the fault server must refuse an upload as an instance does:
        proxy-413-html: its 413 answer has no Content-Length, so a sender learns it is whole only when the connection closes; an instance's refusal says its length
        redirect: its 302 answer has no Content-Length, so a sender learns it is whole only when the connection closes; an instance's refusal says its length
        forbidden-403: the server closed the connection 0 ms after its 403 answer, with 16,384 of 131,109 declared bytes sent (… "error":"ECONNRESET" …); an instance reads the rest first
        wrong-ct-415: the server closed the connection 0 ms after its 415 answer, with 16,384 of 131,109 declared bytes sent (…)
        proxy-413-html: the server closed the connection 1 ms after its 413 answer, with 16,384 of 131,109 declared bytes sent (…)
        redirect: the server closed the connection 0 ms after its 302 answer, with 16,384 of 131,109 declared bytes sent (…)
        forbidden-403 (stalled sender): closed 1 ms after its answer; the instance's bound is 2,000 ms
        … (the same for the other three modes)
        forbidden-403 (endless sender): cut off after 327,680 bytes written; the instance reads 8,388,608 and stops
        … (the same for the other three modes)

operations: external CLI sends and receives files: 18 passed, 2 failed, 0 skipped
```
