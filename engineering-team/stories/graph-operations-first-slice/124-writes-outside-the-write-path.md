# Story 124: the writes outside the write path, guarded or owner-only

**Status:** Done
**Created:** 2026-12-11
**Type:** Feature

## Background

Story 100 holds an admin's write to the owner's protected concepts in `writeStep` (ADR graph-operations-first-slice/0100). Five operations write without `writeStep`, and an admin's key calls each of them with no guard: `lifecycle restore`, `lifecycle migrate`, `lifecycle seed-firmware`, `import nostr` and `export nostr` (ADR 0100 Decision 5 and Out of scope). The owner chose, for each, whether it becomes owner-only or runs the guard. ADR 0124 records the choice and how each guard runs.

## User-facing description

As the owner, I want an agent's admin key to restore, migrate and install firmware only through me, and to import and publish without changing or sending a concept I protect unless I gave a ruling that names it, so that no way in skips the guard.

## Acceptance criteria

- [x] **AC1: Three lifecycle operations are owner-only.** `lifecycle restore`, `lifecycle migrate` and `lifecycle seed-firmware` declare `access: 'owner-only'`. Over HTTP an admin gets 403 `not-allowed` and nothing runs; the owner and a local caller run each as before. An admin's list and `/docs` leave the three out. *(Built: the list and the external CLI leave them out for an admin. `/docs` is built once when the control panel starts (`bin/control-panel.js`), the same for every caller, so it can't leave them out for one; it shows each as for "the owner only", as it shows every owner-only operation. OW2 tests that.)*
- [x] **AC2: Migrate still installs firmware.** `migrate installed-firmware-list`, run by the owner or a local caller, calls `seed-firmware` with that caller and passes `gate`.
- [x] **AC3: Import holds an event that changes a protected concept.** For an admin, an event whose record would change a protected node (its own node in a protected concept, a membership or a property link into one, a structure claim from one) gets the outcome `protected`, with `concepts` and `reason`, and its transaction is rolled back. The call goes on with the next event, and `counts` counts it.
- [x] **AC4: Import passes a reference into a protected node.** An event whose only change to a protected node is a `REFERENCES` or `INHERITS_FROM` into it is recorded as today.
- [x] **AC5: Import takes a ruling.** `import nostr` takes `ruling`. With a ruling that opens the concepts, the event is recorded and its change entry holds `ruling`. A ruling that doesn't name them, or a key that is no ruling, gives `protected` with the words `judge` gives for each.
- [x] **AC6: Import's control concepts.** An event that would change the owner's `protected` or `ruling` concept is `protected` whatever the ruling.
- [x] **AC7: Export holds a protected node before it signs.** For an admin, a node in a protected concept that the ruling doesn't open, or in a control concept, gets the outcome `protected`, with `concepts` and `reason`, in a dry run too. It is not signed, not sent and not recorded. Other nodes of the call are exported as today.
- [x] **AC8: Export takes a ruling.** `export nostr` takes `ruling`. With one that opens the concept, the node is signed, sent and recorded, and the change entry holds `ruling`.
- [x] **AC9: The owner and a local caller pass.** The owner's and a local caller's import and export answer as today, with the same statements, whatever `protected` and `ruling` hold.
- [x] **AC10: Nothing else changes.** On an instance with neither control concept, an admin's import and export answer as today.
- [x] **AC11: Docs.** The operations' descriptions, the external CLI's skill and README say what an agent does with a `protected` outcome.

## Approach

ADR 0124 Decisions 1 to 3. The three lifecycle declarations change one line each. `import nostr`'s `record` reads the protected state through the event's transaction before its writes and after them, collects the keys the event changed apart from the entry's `nodes`, and calls `judge`; `recordOne` turns the refusal into the outcome. `export nostr` reads the state once before step 4 and judges each node it would sign or send. `protected.js` gains a way to judge one node and answer the refusal's concepts and words without a throw.

## Out of scope

ADR 0124 Out of scope.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0124-writes-outside-the-write-path.md`
- ADR 0100: `engineering-team/decisions/graph-operations-first-slice/0100-protected-concepts-guard.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/124-writes-outside-the-write-path.test-plan.md`
- Tests: `test/operations/graph/protected-outside-write-path.test.js` (OW1 to OW28), over `test/helpers/outsideWritePathGraph.js`
- Review: `engineering-team/reviews/graph-operations-first-slice/124-writes-outside-the-write-path.md` (two rounds)
