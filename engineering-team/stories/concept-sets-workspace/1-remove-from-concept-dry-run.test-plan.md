# Test Plan: Story 1 — `remove-from-concept` says first what a take-out would take: `dryRun`

**Story:** `engineering-team/stories/concept-sets-workspace/1-remove-from-concept-dry-run.md`
**ADR:** `engineering-team/decisions/concept-sets-workspace/0001-remove-from-concept-dry-run.md`
**Date:** 2026-12-20

## Coverage map

Two new suites, both stack-free and both found by `test/operations.test.js`'s discovery, so neither needs a line in `test/registry.js`:

- **`test/operations/graph/remove-from-concept-dry-run.test.js` (RD).** The real catalog, over `test/helpers/membershipGraph.js`'s seed for the graph fake, as `remove-from-concept.test.js` runs it. It adds one set, `innerShow`, under show beagles, which holds Set Item too. RD7 runs on `test/helpers/protectedGraph.js`'s world, on the Cypher engine.
- **`test/operations/write-path-rolled-back.test.js` (WR).** The write path's rolled-back answer, over a fixture catalog, as `write-path-after-commit.test.js` tests `afterCommit`.

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1: a dry run lists every link (the set's and the sets' below), the concepts left and stayed in, says nothing changed, writes and records nothing | RD1 | RD | integration (harness over the fake) |
| AC2: the take-out after it takes out exactly those links, and its answer is the dry run's but for outcome, note and change | RD2, over eight take-outs: a set and a set below; a section and a z; two concepts left through a set; the owner's claim beside; a cached node; the marks' copies; a JSON in the store; firmware's own element | RD | integration |
| AC3: leaving the concept is named in `left`, not in `concepts`; a set take-out where the concept still reaches the node keeps it | RD3 | RD | integration |
| AC4: every refusal the same with `dryRun`: status, code, words, rule and input; `already-removed` with `dryRun` too | RD4 (13 refusals sent both ways; two `already-removed`; `dryRun: "yes"` is `invalid-input`), RD5 (the re-check's `last-concept`), RD6 (`not-installed`), RD7 (`protected-concept`, a ruling, unmarking) | RD | integration |
| AC5: without `dryRun`, or with `dryRun: false`, unchanged | RD8 (`dryRun: false`), plus `remove-from-concept.test.js` RM1–RM47 unchanged (36 cases) | RD, existing | integration |
| AC6: declared and documented, `--dryRun true` on the command line | RD10 (the listed declaration and `/docs`), RD11 (the catalog row, the skill's Remove line), RD12 (the command) | RD | integration, doc |
| ADR Decisions 1–3: a dry run holds the locks, runs the deletes, rolls back and records no entry | RD9 | RD | integration |
| ADR Decision 3: the write path's `RolledBack` | WR1–WR7 | WR | integration, unit |

The WR cases:

- **WR1.** An `apply` that answers `dryRun: true`: its transaction rolls back, `change` is null, and no entry is recorded.
- **WR2.** The same write made for real then adds the relationship. `afterCommit` never runs for a dry run.
- **WR3.** A dry run's changes are still name-checked.
- **WR4.** The guard runs first.
- **WR5.** The command answers a dry run too.
- **WR6.** `writeStep` throws write.js's exported `RolledBack` carrying the data, and records no entry.
- **WR7.** Inside a batch, `writeStep` throws an `Error` naming the operation and the batch.

## Edge cases

- [x] **A dry run repeated** answers the same (RD1). A dry run then the take-out: the take-out isn't `already-removed` (RD2).
- [x] **A race with another write:** the re-check after the deletes refuses the dry run `last-concept` (RD5). This is the case a read-only dry run would get wrong.
- [x] **An admin's dry run** on a protected concept, with and without a ruling, and on a control concept (RD7). With the ruling it is let through, and nothing is recorded.
- [x] **`dryRun` given a non-boolean** (RD4).
- [x] **The rolled-back answer in a batch** (WR7). `remove-from-concept` isn't a batch step kind, so only the path itself is tested.
- [x] **No case turns the firmware safety switch off.** That belongs to A12.15. With the switch at its default, `firmware-membership` refuses as on staging today, so RD4's `fw-file` holds on both branches.
- [ ] **Concept Graph API unavailable / the live stack.** Not applicable: both suites are stack-free and use no live API.

## Test infrastructure

- **Test framework:** Node's runner, through each suite's own `run()`. `test/operations.test.js` discovers both. The gate runs them through its `expand: 'operations'` entry.
- **Concept Graph API:** not used. Both suites run the real catalog through `test/helpers/operationsHarness.js` over the graph fake (RD7 over the Cypher engine), with every endpoint dead.
- **Firmware state:** none needed. The harness adds the installed-firmware list from `M.firmwareListOf`, as `remove-from-concept.test.js` does.
- **Fixtures:**
  - `membershipGraph.js`'s seed, plus `innerShow` (added in the suite, not the shared seed);
  - `protectedGraph.js`'s world;
  - the WR suite's fixture write, `graph link-dry`.
- **On this Mac:** run each suite alone through the safe wrapper, never `npm test`. The wrapper puts stub `curl` and `docker` first on `PATH`, gives a conf file whose Neo4j address is a dead port, and sets every endpoint to a dead one.

## How to run

```
node test/operations/graph/remove-from-concept-dry-run.test.js
node test/operations/write-path-rolled-back.test.js
node test/operations/graph/remove-from-concept.test.js
```

In CI the gate runs all three through `npm test`.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-20 at commit 8bc7ad8de, the ADR's commit, with only these two new files on top, each run alone through the safe wrapper. No run printed a `safebin:` refusal.

```
operations: graph remove-from-concept, dry run: 0 passed, 12 failed, 0 skipped
  every dry call: 400 {"error":"'dryRun' is not an input of graph remove-from-concept. Its inputs: node, concept, set, ruling.","code":"unknown-input"}
  RD10: inputs.dryRun: a boolean, not required (ADR Decision 1); got undefined
  RD11: remove-from-concept's §2 row names `dryRun`; got "| `remove-from-concept` | Take a node out of a concept, …"
  RD12: the command exits 0; got 1

operations: the write path rolls back a dry run: 2 passed, 5 failed, 0 skipped
  WR1: no change entry is recorded for a dry run: change null; got {"id":"dd17be74-…","operation":"graph link-dry", …}
  WR2: the real write adds the CITES: 200 added, never already-there; got 200 {"outcome":"already-there","change":null}
  WR5: the command's dry run answers apply's data with change null; got {"outcome":"added","change":{"id":"bc219882-…", …}}
  WR6: writeStep throws an instance of write.js's exported RolledBack; got {"exported":false,"rolledBack":false, …}
  WR7: its words name the operation and the batch; got "the change entry was written, but its id did not come back"
  WR3 and WR4 pass today, and hold the rule once the path knows dryRun.
```

**Fixtures checked:** a throwaway copy of the RD suite sent each dry call without `dryRun`, and was deleted after.
- In RD4, all 13 refusals came back with the codes listed, and both `already-removed` cases answered so. It stopped only at `dryRun: "yes"`, which is `unknown-input` until the input exists.
- RD5 and RD6 passed.
- RD7's setup ran, and the admin's take-out was refused `protected-concept`.
- The PAIRS take-outs answered `removed`.

**Unchanged:** `remove-from-concept.test.js` passes, 36 of 36, and `gate-result-record.test.js` passes, 34 of 34, with the new files in the tree.

**Changed after Test Design.**
- **RD9's pattern (bcc22f036, during Implementation).** RD9 looked for `GraphChange` in the dry run's statements to show it records no change entry. The locks, the link deletes and the property writes all name it, to skip a change entry (`WHERE NOT n:GraphChange`, and `a:` and `b:` in the link delete), and every take-out runs a link delete, so no implementation could pass. It now matches the entry's own statement, `CREATE (c:GraphChange` (`src/operations/changes.js`). The same case checks that the real take-out's transaction does contain that statement, so the pattern is proven to find one.
- **Review round 1's findings 1 and 3.** RD2 now checks the rest of each dry note against ADR Decision 4: the `left` clause only when `left` isn't empty, the beside sentence, "would still state" for letters, "after the take-out" for a cached node, and no change entry named. Each check sits beside one showing the take-out's note has the matching sentence. RD10 now checks that the result's description speaks of a dry run. Before the fix, RD2 passed with its new checks and RD10 failed at the result's description.
