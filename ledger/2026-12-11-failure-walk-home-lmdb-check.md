# failure-answers-walk fails on any machine whose home folder already holds ~/.tapestry/lmdb, whatever the branch

**Id:** 2026-12-11-failure-walk-home-lmdb-check
**Type:** meta
**Opened:** 2026-12-11 (tapestry-explorer-read #5, Implementation, scoped gate)
**Status:** OPEN
**Done:** —

`test/failure-answers-walk.test.js:415` ("the walk keeps the machine clean") ends with:

```
const home = require('os').homedir();
assert(!require('fs').existsSync(path.join(home, '.tapestry', 'lmdb')), `${home}/.tapestry/lmdb exists after the walk`);
```

This is the check that row `2026-12-09-describe-node-home-lmdb-absence-check` removed from describe-node. It proves the walk opened no store outside its own folder only when the folder wasn't there before the walk. On a machine where `~/.tapestry/lmdb` already exists, the test fails on every branch. The gate then goes red for a reason that has nothing to do with the change.

That row's search (`grep -rln "homedir(), '.tapestry'" test/`) found no other suite, and it was right on 2026-12-09. This suite came in on 2026-12-10 (`cac1b06e9`). It spells the path through a variable, so that search pattern misses it.

Evidence, 2026-12-11:
- Story tapestry-explorer-read #5's scoped gate: 5,800 passed and 1 failed, and the 1 was this test. Gate run `20261211T224005Z-77222-ff1c`.
- The same suite, run alone with `HOME` set to an empty folder, passed 21 of 21 and created nothing in that folder.
- The machine's `~/.tapestry/lmdb` dates from 2026-03-23.

The fix shape is the one story test-suite-hermeticity #6 used for describe-node (ADR `test-suite-hermeticity/0004`): look for stray stores where the walk's own runs can reach, not in the suite's own home folder. A search that also catches a path built through a variable, such as `grep -rn "'.tapestry', 'lmdb'" test/`, would show any other suite that makes the same check. On 2026-12-11 that search also lists `paths-from-settings`, `describe-node-store-check` and `lifecycle/store-on-volume`. Each of those reads a home folder belonging to its own run, and each passed in the same gate.

**Pointer:** `test/failure-answers-walk.test.js:415`; row `ledger/2026-12-09-describe-node-home-lmdb-absence-check.md`; epic `engineering-team/epics/test-suite-hermeticity.md`.
