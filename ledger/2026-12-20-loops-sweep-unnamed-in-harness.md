# No role, template or workflow says that a new class-thread walk joins the loops sweep, so its SW24 finds one only at the Implementer's gate

**Id:** 2026-12-20-loops-sweep-unnamed-in-harness
**Type:** meta
**Opened:** 2026-12-20 (story concept-sets-workspace #2, its review's harness friction 1)
**Status:** OPEN
**Done:** —

`test/operations/graph/loops-sweep.test.js` SW24 requires every file under `src/operations` that walks a class thread (a variable-length path through the class thread's types, or a call of one of its walks) to be on the sweep's `READERS` list with its count of paths. It also requires a call that runs each listed operation over the loops. Its own rule is that a new path joins the sweep, with that call, before its count is listed.

No harness document names that obligation: not the Architect's role or the ADR template's implementation notes, not the Tester's role, workflow or test-plan template. So the ADR and the test plan of a story that adds such a walk leave the sweep out, and the Implementer's scoped gate is the first to find it.

- In story concept-sets-workspace #2, `_locks.js`' two paths failed SW24 at the gate. The Implementer added the `READERS` entry and SW44 (commit 3ea0a29b9), which is a test change, the Tester's lane.
- The same happened before: `engineering-team/reviews/tapestry-explorer-read/4-one-concept-its-properties-core-nodes-and-relationships.md:227`.

Fix shape: one line where the Architect and the Tester will see it. For example, the ADR template's implementation notes, or the Tester's checklist, could ask: "Does this add a class-thread walk? Then the loops sweep's `READERS` lists the file with its count of paths, and the sweep calls the operation over the loops."

**Pointer:** `engineering-team/reviews/concept-sets-workspace/2-list-elements-lock-reasons.md` § Harness friction; `engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.test-plan.md` § Changed after Test Design
