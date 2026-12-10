# describe-node's DN13 and DN18 fail on any machine whose home folder already holds ~/.tapestry/lmdb, whatever the branch

**Id:** 2026-12-09-describe-node-home-lmdb-absence-check
**Type:** meta
**Opened:** 2026-12-09 (story test-suite-hermeticity #5's scoped gate)
**Status:** DONE
**Done:** 2026-12-09. Fixed in story `test-suite-hermeticity` #6 (ADR `test-suite-hermeticity/0004`).
- **The cause was wider than this row says.** Each run of describe-node is a child process that `childEnv(dir)` starts with `HOME` set to the run's own folder. So the check, which read the home folder of the suite's own process, looked where no run could reach. It failed on a machine that already held a store there. On CI it passed whatever a run did in its own folder: a probe that made every run open a store in its own home folder left the suite at 18 of 18.
- **Neither fix shape below would have done.** Comparing the home folder before and after still looks where no run reaches. Pointing `HOME` at a folder of the suite's own changes nothing for the children, which have their own.
- **The fix:** `strayStores(dir)` in `test/helpers/graphOpsSuite.js` lists every LMDB store under a run's folder but `<dir>/lmdb`, as a folder or as a file pair, whatever its extension. DN13 and DN18 require it to be empty, first for the seed's folder, which every run's folder starts as a copy of, then for the run each makes. Each message names whose run opened the store. The suite no longer reads its own process's home folder.
- **The guard:** `test/operations/graph/describe-node-store-check.test.js`. The end-to-end runs are in the story's Evidence. With a store already in the home folder, the suite passes 18 of 18 and the store is unchanged. With a store opened only in MAIN's run, DN13 alone fails, naming MAIN's run; only in the long-ref run, DN18 alone fails, naming that run; only in the seed's runs, both fail, naming the seed's runs.

`test/operations/graph/describe-node.test.js` DN13 (`:529`) and DN18 (`:443`) end with this assertion:

```
assert(!fs.existsSync(path.join(require('os').homedir(), '.tapestry', 'lmdb')), …)
```

That proves the run opened no store outside its own folder only when the folder wasn't there before the run. On a development machine where `~/.tapestry/lmdb` already exists, both tests fail on every branch, and the gate goes red for a reason unrelated to the change. On one such machine the folder dated from months before the suite existed.

Evidence, 2026-12-09:
- In story test-suite-hermeticity #5's scoped gate, the only failures were these two (2,392 passed, 2 failed).
- The same suite, run alone with `HOME` set to an empty folder, passed 18 of 18 and created nothing in that folder.
- The real folder's `data.mdb` kept its old modification time, so the gate didn't write to it.

The fix shape: compare before and after. Record whether the path exists, and its `data.mdb` modification time, before the run. Fail only if the run created the folder or changed it. Alternatively, run the child with `HOME` pointed at the run's own folder, so the check is about the run alone.

On 2026-12-09 no other suite asserts it (`grep -rln "homedir(), '.tapestry'" test/`). Reviews 67 and 69 of graph-operations-first-slice record the check as passing; they ran where the folder didn't exist.

**Pointer:** `test/operations/graph/describe-node.test.js:443`, `:529`; this epic's goal, `engineering-team/epics/test-suite-hermeticity.md` ("a test that goes red for a reason unrelated to its assertion").
