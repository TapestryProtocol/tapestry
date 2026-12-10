# describe-node's DN13 and DN18 fail on any machine whose home folder already holds ~/.tapestry/lmdb, whatever the branch

**Id:** 2026-12-09-describe-node-home-lmdb-absence-check
**Type:** meta
**Opened:** 2026-12-09 (story test-suite-hermeticity #5's scoped gate)
**Status:** OPEN
**Done:** —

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
