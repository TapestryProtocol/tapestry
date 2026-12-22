# Test Plan: Story 1 — property-operations-accept-word

**Story:** `engineering-team/stories/word-property-nodes/1-property-operations-accept-word.md`
**ADR:** `engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md`
**Date:** 2026-12-22

Two new suites, 53 tests:

- **WP**: `test/operations/graph/word-property-operations.test.js`, the concept *word*.
- **PR**: `test/operations/graph/property-refresh-after-write.test.js`, the Tapestry LMDB after a property write, on any concept.

WP starts from the graph a firmware install makes. On it, *word* has the same two faults as on david.tapestry.ninja and on staging, and the Node reduction tab's read shows both rows failing.

## Coverage map

| Criterion | Tests |
|---|---|
| **AC1.** One write puts *word* right | WP1: six nodes, `definitions`, and both of the tab's rows passing in the next read, with no other step. No word stopped fitting. WP2: the same again changes nothing |
| **AC2.** *word* works like any other concept | WP3: `describe-concept` and `list-properties`. WP4, WP4b: a field added, changed and removed, and one under another. WP5: `enumerate`, `unenumerate`. WP6: a field marked |
| **AC3.** `graphContext` can't be lost | WP1, WP4, WP4b, WP5: everything outside `word` compared after each of the six operations. WP7: nine changes refused, each naming the part and no other, and nothing written. WP8: what isn't a change is taken. WP9: nothing to lose |
| **AC4.** The Tapestry LMDB keeps up | PR1: each of the six refreshes the right nodes, once, after the commit, in order. PR2: a repeat retries. PR3, PR4, PR5: kept, failed, and work that never ran. PR6: dry run and `already-gone`. PR8: the command. PR11, PR12: the real refresh, against a real store |
| **AC5.** Everything else refused as before | WP10: safety on, all six. WP11: other concepts, in today's words. WP11b: an unknown concept. PR7: a refused call refreshes nothing |
| ADR Decisions 1 and 6 | WP12: with no assistant key *word* reads as today, and no element is made for it by hand |
| ADR Decisions 4 and 5, and its docs | WP13, PR9: the declarations, with each answer checked against its own. PR10: BIBLE §29 and the operations catalog |

PR1 doesn't list the nodes by hand. It compares the graph before and after the write, so it asks for exactly what AC4 says: every node the write made or changed, and the two sets whose elements changed.

## Edge cases

- [x] The rule for `graphContext` holds before *word* is put right, and after.
- [x] A JSON Schema for *word* with its keys in another order, or without a fill-in such as `$schema`.
- [x] *word* with a third top-level section; another concept given *word*'s own JSON Schema; *graph* and *dog*.
- [x] An entry in the Tapestry LMDB that nothing derived stays byte for byte, and the answer names it.
- [x] A store write that fails, then the same call again.
- [x] The derive step can't be loaded, or the work after the commit breaks: the answer still names every node that may be behind.
- [ ] **Not covered here: a real Neo4j.** Both suites run on the test engine. Before story 2 touches an instance, `set-schema` on *word* and its refresh need one run on a scratch stack, at review. It needs the owner's yes, and a check that no other session is using the scratch slot.

## What writing these tests found

1. **Today `set-schema` can lose `graphContext`.** With firmware safety off, it takes a JSON Schema for *word* that leaves `graphContext` out, and writes it. WP7 holds the fix.
2. **No existing suite needs re-aiming.** The ADR expected seven to. A throwaway version of the feature passed all seven. Of the 283 operations suites, one failed because of the change: `help-matches-answers` wants each operation's help to name `cacheNotRebuilt`, so the Implementer writes that. Three more (`graph/batch`, `graph/batch-agent-through-cli`, `input-from-a-file-agent-through-cli`) each had one test that reads the git history, which the throwaway copy doesn't have.
3. **One sentence of ADR Decision 4 is too strong.** It says that when the current JSON Schema can't be read, the given one is taken. For any concept today, that write is refused by another check (`invalid-fields`). WP9 holds that *word* gets the same answer as any other concept. Nothing is lost either way.

## Test infrastructure

- Node's built-in runner; no new tooling. `test/helpers/discoverSuites.js` finds both suites.
- One new fixture file, `test/helpers/wordPropertyFixtures.js`: a fresh firmware install, with a Tapestry LMDB filled by the real derive step.
- Stack-free: no Neo4j, relay, network or instance. No firmware install is needed first.

## How to run

Never the full `npm test` on the owner's Mac: its local instance holds the agents' memory. Run the suites one by one, with `curl` and `docker` stubbed, `BRAINSTORM_CONF_PATH` pointing at a dead address and `HOME` at an empty folder:

```
node test/operations/graph/word-property-operations.test.js
node test/operations/graph/property-refresh-after-write.test.js
```

Each takes about 30 seconds.

## Verification

Red on 2026-12-22 over commit `1654aee6d`:

```
word-property-operations: 2 passed, 22 failed
  green (guards): WP11 WP12
property-refresh-after-write: 1 passed, 28 failed
  green (guard): PR7
```

Why they fail:

- **WP:** `set-schema` refuses *word*'s own JSON Schema (`not-wrapped`: "its top-level properties are "word", "graphContext""), and `describe-concept` reports the same. Two of WP7's fail because `set-schema` takes them today.
- **PR:** no property operation refreshes anything, no answer has `cacheNotRebuilt`, and neither the declarations nor the docs mention it.

**The tests can be met.** The throwaway version, kept outside the repository, passes all 53. It was then broken 13 ways, one rule at a time, such as dropping `graphContext`, letting any concept have it, or forgetting one set. At least one test failed each time.

**Green on 2026-12-22, with the implementation.** The two new suites pass 24 of 24 and 29 of 29, with no test changed. So do the 283 other operations suites, and 50 of the 51 top-level suites that name the operations catalog, the BIBLE or the operations' docs. The one that fails, `router-stream-limit-on-connect`, fails the same three tests on this Mac without this change. The full `npm test` waits for CI.

**The finished code was broken 16 ways, one rule at a time,** and the new suites caught each.

**On the two instances' own data, read-only.** The finished code's `load` and `commit` ran as a dry run on *word*, through each instance's public read routes, and gave the ADR's numbers again: the six properties added, `definitions` filled in, `graphContext` and what judges it unchanged. Of 2,935 words judged on david.tapestry.ninja and 521 on staging, none stops fitting. `describe-concept` couldn't be tried this way, because the public route refuses one of its queries.

## Round 2, after the review (2026-12-22)

For ADR 0001's Amendment 1. The tests go in the same two suites.

| Test | What it holds |
|---|---|
| PR13, six cases | A write that puts a Properties Set in order leaves every entry in line, and refreshes exactly the nodes the amendment lists. `set-schema`, `update-property` and `add-property` start from a set with no label, no link and no elements, as 45 concepts on david.tapestry.ninja have it. Then `set-schema` alone, with one of the three missing |
| PR14 | A failed refresh of the *property* concept's superset is named, by its name. The same call again names it while it goes on failing, and then puts it right. After a removal, `set-schema` does |
| PR15 | A property taken out of a Properties Set another author wrote |
| PR1 (`enumerate`, `unenumerate`), PR2 | Changed: the list for a write that changes nothing now has the superset |
| PR9 | Changed: `cacheOutOfDate`'s description speaks for the nodes the call refreshes |
| PR11, PR12 | Stricter: an entry is also compared with the graph on the sets that hold the node and, for a set, on the sets above and below it |
| WP8b | `graph-context-kept` gives *word*'s `$schema` when that is what differs |

**Red on 2026-12-22, before the fix.** `property-refresh-after-write`: 22 passed, 15 failed. `word-property-operations`: 24 passed, 1 failed. Each fails at what the amendment changes: a stale entry, a node missing from the list, or a description. PR15 passes: the code already did it, and no test held it.

**Green on 2026-12-22, with the fix.** `property-refresh-after-write` passes 37 of 37 and `word-property-operations` 25 of 25. All 285 operations suites pass, and so do 54 of the 55 top-level suites that name the operations, the BIBLE or their docs, or test the MCP server or the OpenAPI output. `router-stream-limit-on-connect` still fails its same three tests, as it does without this change. The new rules were broken ten ways, one at a time, and the two suites caught each. The read-only dry run on *word* gives the same result as before on both instances.

**One more case, after the second review (2026-12-22).** PR13 has a seventh: `add-property` while one of the concept's properties isn't yet an element of its Properties Set, so an old and a new one join in the same write. The code already did this right, so the case passes at once. It fails when `ps.elementsAdded > newRecs.length` is changed to `ps.elementsAdded > 0 && !newRecs.length`, which no test caught before. `property-refresh-after-write` now passes 38 of 38. The helper that reads back every stored entry (`dumpStore`) no longer stops at 100.
