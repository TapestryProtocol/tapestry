# Retiring an epic to done/ breaks any suite that cites its story or ADR by the in-flight path

**Id:** 2026-09-20-epic-retirement-breaks-suite-paths
**Type:** meta
**Opened:** 2026-09-20 (book close `shared-concepts-row-detail`, retro finding 5)
**Status:** OPEN
**Done:** —

Book close step 9 moves an epic's `stories/`, `decisions/` and `reviews/` folders under `done/`. Any
test that holds one of those documents as a path constant then reads a file that no longer exists.

**Hit live during this book's own close.** `test/shared-concepts-row-detail.test.js` held:

```js
const ADR   = path.join(ROOT, 'engineering-team/decisions/shared-concepts-row-detail/0001-….md');
const STORY = path.join(ROOT, 'engineering-team/stories/shared-concepts-row-detail/1-….md');
```

Immediately after the step-9 move, its two D-class tests failed (`19 passed, 2 failed`) — the book
close broke the book's own suite. Step 10's "run the gate **after** the flip and the epic close-out"
is what caught it; in the other order the close would have committed green and the breakage would
have surfaced in a later session with no obvious cause.

Fixed in that suite by resolving either location, since the assertions are about what the documents
*say*, not where they sit:

```js
function epicDoc(kind, file) { /* try <kind>/<epic>/, then <kind>/done/<epic>/ */ }
```

**The trap is loaded elsewhere.** Scanning `test/*.test.js` for load-bearing epic-doc path constants
with block comments stripped and lint/stats fixtures excluded: **31 constants, of which 4 point at
in-flight epic documents that will move when their epic retires.** None is broken today.

| Suite | Cited document | Epic that will move it |
|---|---|---|
| `attach-the-world.test.js` | `decisions/second-brain/0003-record-based-decomposition-and-validated-goal-writes.md` | `second-brain` |
| `break-a-goal-into-pieces.test.js` | `decisions/second-brain/0002-hygiene-check-and-primary-property-reconcile.md` | `second-brain` |
| `manual-task-retrigger-after-finish.test.js` | `decisions/task-queue-scheduler/0012-task-queue-phase-1-bullmq.md` | `task-queue-scheduler` |
| `task-queue-semaphore-protection-audit.test.js` | `decisions/task-queue-scheduler/0013-task-queue-neo4j-resource-class.md` | `task-queue-scheduler` |

(References to `engineering-team/stories/_intake.md` are safe — that file never moves. Suites already
citing `done/` paths are safe for the opposite reason.)

**Why it is worth a row:** the breakage is invisible until an unrelated session closes an unrelated
book, and it lands on whoever runs the gate next, far from the cause. `second-brain` has a closed
book already and `task-queue-scheduler` is active, so both retirements are plausible near-term.

**Fix shape:** either (a) a small shared helper in `test/helpers/` that resolves an epic document in
both locations, adopted by the four suites above — the pattern this book's suite now uses; or (b) a
line in `workflows/6-book-close.md` step 9 telling the closer to grep `test/` for the epic slug
before moving folders. (a) is durable and (b) is free; they are not exclusive.

**Recurred 2026-12-20 (book `tapestry-explorer-nodes-validation`, audit § 5 and § 7 F2), and this time it stopped the move.** Four suites hold epic `tapestry-explorer-validation`'s story or ADR as path constants: `test/tapestry-explorer-validation.test.js:167`, `test/tapestry-explorer-validation-lib.test.js:62-63`, `test/tapestry-explorer-nodes.test.js:109` and `test/tapestry-explorer-lib.test.js:228`. A book close writes no test code, so the epic was flipped Done and its folders were left outside `done/`. Across the Explorer, seven suites hold such paths (`git grep` for `path.join(ROOT, 'engineering-team/(stories|decisions)/tapestry-explorer` in `test/`): five constants for `tapestry-explorer-validation`, two for `tapestry-explorer-read` and one for `tapestry-explorer-nodes`. The Explorer's first book (`tapestry-explorer-first-version`, closed 2026-12-13) also left its five Done epics in place, and recorded no reason. So the trap now shapes what closes do, unrecorded. Fix (a), the shared `epicDoc` helper, would let those folders move.

**Recurred 2026-12-20 (book `tapestry-explorer-concept-headers-only`, audit § 5 and § 7 F6), for a reason beyond suites.** No suite of this epic holds a path constant, so the move would break no test. It was still left undone, because the paths are cited outside the tests: three open ledger rows (`2026-12-20-concept-integration-grows-with-concepts`, the owner's open question, and two meta rows), `docs/loom/A11.35.md`, and the header comments of three suites. Since a row never moves and a citation is never repointed, a `done/` move breaks every open row that points into the epic. The fix shape above should cover pointers as well as suites, or step 9 should leave an epic in place once an open row cites it.

**Pointer:** `engineering-team/workflows/6-book-close.md` steps 9–10;
`test/shared-concepts-row-detail.test.js` (`epicDoc`); audit
`engineering-team/audits/shared-concepts-row-detail/audit.md` §7.

**Recurred 2026-12-22 (book `firmware-safety-switch`, audit § 5 and § 7 F7).** The epic is flipped Done and its folders stay outside `done/`. The headers of 25 suites cite its story, ADR or test-plan paths (none as a constant), and so do 11 open ledger rows and `docs/loom/A12.15.md`.

**Recurred 2026-12-22 (book `word-property-nodes`, audit § 5 and § 7 F3).** The epic is flipped Done and its folders stay outside `done/`. The headers of its two suites and of `test/helpers/wordPropertyFixtures.js` cite its story, ADR or test-plan paths (none as a constant).

**Recurred 2026-12-22 (book `concept-sets-workspace`, audit § 5 and § 7 F6).** The epic is flipped Done and its folders stay outside `done/`. 22 test files cite its story, ADR or test-plan paths (none as a constant), and so do 14 of the ledger's files before this close and two under `docs/`.

**Recurred 2026-12-26 (book `node-reduction-verdict`, audit § 5 and § 7 F2).** The epic is flipped Done and its folders stay outside `done/`. The headers of eleven test files cite its story, ADR or test-plan paths (none as a constant), and so do two open ledger rows and `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md`.

**Recurred 2026-12-27 (book `graph-graphical-view`, audit § 5 and § 7 F6).** The epic is flipped Done and its folders stay outside `done/`. The headers of its two suites cite its story, ADR and test-plan paths (none as a constant), and so do two open ledger rows.
