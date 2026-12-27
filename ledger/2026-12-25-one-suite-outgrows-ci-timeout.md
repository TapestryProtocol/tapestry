# One suite takes its CI part to 38 minutes on a passing run, and past the 40-minute timeout on a slow runner

**Id:** 2026-12-25-one-suite-outgrows-ci-timeout
**Type:** meta (the CI test gate, OPERATIONS.md §15)
**Opened:** 2026-12-25 (reading the checks of pull requests TapestryProtocol/tapestry#634 and #642)
**Status:** OPEN
**Done:** —

**What was seen.** `test/mcp-server-http.test.js` is one suite in one process. The gate starts it first in its part, and the part ends when it does: the other 127 suites of that part were done within 12 minutes in the three runs whose logs were read (#646, #634, and #642 at `659ed8c81`). `test/gate-timings.json` lists the suite at 1,639,834 ms. On 2026-12-25 the part took:

| Pull request | Commit | Part 1 | Result |
|---|---|---|---|
| #646 | `12eaa178c` | 26 m 41 s | passed; the suite took 1,582 s |
| #647 | `15a4f0767` | 29 m 26 s | passed |
| #565 | `74340f173` | 37 m 43 s | passed |
| #642 | `a6e2e6022` | 38 m 18 s | passed |
| #634 | `17ad64343` | 40 m | cancelled, the suite still running; no test in the part had failed |
| #642 | `659ed8c81` | 40 m | cancelled, the suite still running; no test in the part had failed |

- **The runner makes most of the spread.** In the two cancelled runs the operations suites in the same part took about 1.3 to 2 times as long as in #646's run: `operations/lifecycle/migrate` 63 s and 71 s against 44 s, `operations/installed-firmware-readers` 50 s and 56 s against 32 s.
- **The log of a cancelled part doesn't name the suite.** The suite prints when it ends, so the log shows 127 suites done, none failed, and then nothing until the cancel. `stack-free` then fails with no failing test to read.
- **The suite grows with the product.** It held 117 to 121 tests across these branches, and each new tool or lock adds to it.

**Done so far.** 2026-12-25: `timeout-minutes` raised from 40 to 60 in `.github/workflows/test.yml`, with W7 and W10 in `test/ci-test-job.test.js` and OPERATIONS.md §15 (ADR test-hermeticity-ci/0001, Amendment 5). That is half as much time again. It doesn't make the part any shorter.

2026-12-25: `mcp-server-http` runs as four suites (`shares: 4` in `test/registry.js`), and FG6, its longest test, is four tests, one in each (ADR test-gate-speed/0001, Amendment 6).

**What is left.** Read the parts' times on a few CI runs with the shares, and refresh `test/gate-timings.json` from the green ones. Close this row if no part comes near the limit. The audit `engineering-team/audits/test-gate-speed/audit.md` lists a time limit for each suite as not built (§4 #9).

**Pointer:** `.github/workflows/test.yml` (`stack-free-part`); `test/mcp-server-http.test.js`; `test/gate-timings.json`; OPERATIONS.md §15; ADR test-hermeticity-ci/0001, Amendment 5; ADR test-gate-speed/0001, Amendment 6.
