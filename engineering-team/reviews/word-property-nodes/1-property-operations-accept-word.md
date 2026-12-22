# Review: Story 1 — The property operations accept *word*, and keep the Tapestry LMDB in line

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff ed7195aa7...HEAD` (story `caef6990a`, ADR `1654aee6d`, tests `eb089cddf`, implementation `974b83222`)
**Story:** `engineering-team/stories/word-property-nodes/1-property-operations-accept-word.md`
**ADR:** `engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md`
**Test plan:** `engineering-team/stories/word-property-nodes/1-property-operations-accept-word.test-plan.md`

## In short

The fix for *word* is right: one `set-schema` gives it its six property nodes and `definitions`, keeps `graphContext`, and leaves every entry it touches correct, also when *word* starts as it is on david.tapestry.ninja.

The refresh of the Tapestry LMDB falls short in two cases, neither of them *word*'s. In both, the answer says nothing is behind when something is. The code follows ADR Decision 5's list. The list itself is short.

A separate reader who hadn't seen the code went over the diff first. Each finding of theirs below was run again before it was written down.

## Quality gates (run by reviewer, not trusted)

- [ ] `npm test`: **not run**, by rule. The Docker stack on this Mac is a live instance, and a full run writes to it. There is no gate record for this commit to quote. CI runs it on the pull request. Run instead, at `974b83222`, each suite alone through the safe wrapper (curl and docker stubbed):

  | Suites | Result |
  |---|---|
  | The two new ones | 24 and 29 passed, 0 failed |
  | All 285 under `test/operations/`, those two included | 4,253 passed, 0 failed, 20 skipped |
  | 51 top-level suites that name the operations, the BIBLE or their docs | 50 pass. `router-stream-limit-on-connect` fails 3 tests, and fails the same 3 at `eb089cddf`, before the code |
  | Merged with `origin/staging` (`7322bb998`), which merges cleanly: the two new ones, `set-schema`, `import/file`, `catalog-counts`, `help-matches-answers`, both MCP suites and both OpenAPI suites | all pass |

- [x] **The red run is true.** At `eb089cddf` the two new suites give 2 passed, 22 failed and 1 passed, 28 failed, as the test plan says.
- [x] **The Implementer didn't touch the tests.** `git diff eb089cddf..974b83222 -- test/` is empty.
- [ ] **On a real Neo4j: not run.** The writes and the refresh have run only over the fake graph. The run on the scratch stack needs the owner's own yes, which he hasn't given. This story should not pass without it.
- [ ] `npm run test:playwright`: not applicable, no page changes.
- [x] _Lint and typecheck not configured — skipped._ `scripts/harness-lint.sh` is clean.

## Spec adherence
- [ ] Every acceptance criterion has a passing test. **AC4 has cases with no test, and the code gets them wrong** (Blocking 1 and 2).
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| AC | Result |
|---|---|
| AC1, one write puts *word* right | Met over the fake graph (WP1, WP2). Also run on *word* with its Properties Set unlabelled, unlinked and empty, as on david.tapestry.ninja: all 11 entries are right |
| AC2, *word* works like any concept | Met (WP3 to WP6) |
| AC3, `graphContext` can't be lost | Met (WP4, WP5, WP7 to WP9). Changed `$schema`, reordered `required`, extra `definitions`, `__proto__` keys and a null `graphContext` are all refused |
| AC4, the Tapestry LMDB keeps up | **Not met in two cases** (Blocking 1 and 2) |
| AC5, everything else refused as before | Met (WP10 to WP12, PR7). The separate reader compared 51 requests on the code before and after. The only differences were *word*'s, and an unknown concept given a JSON Schema with `word` and `graphContext`, which ADR Decision 3 changes |

## ADR adherence
- [x] Files changed match the ADR's implementation notes.
- [x] Layering respected: one function, `ownKeys`, holds the exception, and `load`, `commit`, `describe-concept` and `_fields.js` all read through it.
- [x] No new dependency. No package, firmware or UI file changes.
- Decisions 1 to 4 and 6 are as written. Decision 5 is followed, but its list misses what Blocking 1 and 2 name.

## Deviations, each judged

| Deviation | Judgment |
|---|---|
| `set-schema` waits for the concept whenever both `word` and `graphContext` are given | Right. *word* given a field with no type is refused for that field, and other concepts keep today's words |
| The Properties Set is refreshed in two more cases | Right, but no test holds them. With both taken out, the two suites still pass (Non-blocking 1). The reason given for the first also calls for the *property* concept's superset (Blocking 1) |
| A dry run answers `cacheOutOfDate: false` | Right. It writes nothing |

## Concept-graph integrity
- [x] *word* is recognised by its address, built from the assistant's key at runtime. No key is hardcoded.
- [x] No concept definition changes, so no firmware reinstall is needed.

## Things tests can't catch
- [x] No secrets, emails or 64-character keys in the diff.
- [x] No debug logging, no TODO, no commented-out code.
- [ ] Error paths and edge cases: see Blocking 1 and 2.
- [ ] Races: see Non-blocking 2.
- [x] Security: the six operations keep their access, and their queries take parameters.
- [x] **The guard won't get in the way of the fix.** On both instances the derive step wrote the stored entries of *word*'s JSON Schema node, primary property, property tree graph and Properties Set, and of the *property* concept's superset. So the refresh will rebuild them, and not keep the old ones (read-only, 2026-12-22).
- [x] `graph batch` takes none of the six operations, so it skips no refresh. `import file` keeps its behavior: `refreshCopies` moved unchanged.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] Architecture invariants: the graph stays the authority, and the Tapestry LMDB is rebuilt from it. An entry that may hold what the graph doesn't is kept.

## Findings

### Blocking
1. **`src/operations/catalog/graph/_properties.js:1083-1088`** — **Putting a Properties Set in order leaves other entries stale, and the answer says nothing is behind.**
   - **When:** a concept's Properties Set isn't yet labelled, linked or filled, and a property write puts that right. The write then adds a link from the *property* concept's superset to the set, and one from the set to every property node. Only the nodes on `toRefresh`'s list are refreshed.
   - **What goes wrong:** `set-schema` with the same JSON Schema answers `propertiesSet: { labelled: true, linked: true, elementsAdded: 5 }`, `cacheOutOfDate: false` and `cacheNotRebuilt: []`. The superset's entry doesn't list the set, and none of the five property nodes' entries says it is in it. `update-property` misses the superset and the other property nodes. `add-property` misses the other property nodes.
   - **How common:** on david.tapestry.ninja, 45 of the 92 concepts have property nodes and a Properties Set in this state. On staging every Properties Set is already labelled, linked and holds properties.
   - **Asked change:** refresh the *property* concept's superset when the write links the Properties Set under it, and every property node when the write adds elements to the set. Add a test that starts from such a concept, for `set-schema`, `update-property` and `add-property`.
2. **`src/operations/catalog/graph/_properties.js:1089`** — **A failed refresh of the *property* concept's superset is never retried, and later answers say nothing is behind.**
   - **When:** `add-property` commits and the store write for the superset fails. The first answer names it, as it should.
   - **What goes wrong:** the same call again, then `set-schema`, then `update-property`, each answer `cacheOutOfDate: false` and `[]`. The superset's entry still lacks the property. Two statements are then false: BIBLE §29's "so a repeat retries one that failed", and the answer's own description of `cacheOutOfDate` (`:195`).
   - **Asked change:** add the superset to the list used when the write changed nothing. Add a test that fails that one store write, then repeats the call. Make BIBLE §29 and `CACHE_NOT_REBUILT`'s description say what the list now holds.

Both change the list in ADR Decision 5, so the ADR needs a short amendment with the fix.

### Non-blocking
1. **`_properties.js:1081`** — no test holds the story's second deviation. The test for Blocking 1 covers a set that was only linked. Optional: one more, for a property taken out of a Properties Set another author wrote.
2. **`_refresh.js:50-68`** — two writes at the same moment can leave the older JSON in one entry, with both answers saying nothing is behind (made to happen in a forced order). `update-node`'s refresh already had this. What's new is that writes on two different concepts now refresh one node in common, the *property* concept's superset. The next property write that refreshes it puts it right. Optional: name it among the ADR's known limits.
3. **`set-schema.js:105`** — the refusal says to give the rest "as graph describe-concept answers it", and that answer leaves out `$schema`. With firmware's `$schema` that works, because it is filled in. If *word* had another, following the advice would be refused again. Optional: say that `$schema` must be given too when it isn't draft 2020-12.
4. **Wording and leftovers.**
   - `docs/GRAPH_OPERATIONS_CATALOG.md`, `describe-concept`'s row: "is read as wrapped; no other concept's is" says no other concept's JSON Schema is wrapped at all. It means no other with `graphContext` beside its section.
   - `src/lib/tapestry-derive.js:196`: the list of `refreshFromGraph`'s callers lacks the six property operations.
   - `add-property.js:36`: "whose one top-level property is the concept's key" lacks *word*'s exception.
   - `_properties.js:432` and `:533` still name and set `cached`, which nothing reads now.
5. **Seen, not this change's.**
   - The deriver gives a node whose `json` tag has no `word` section an entry without its content, and calls that refreshed. No JSON Schema node on the two instances is like that.
   - The first property write on a new concept leaves `slug: null` for the Properties Set in the new nodes' entries, since the sets are refreshed last.

### Harness friction
1. None.

## Verdict
**CHANGES_REQUESTED**

Blocking 1 and 2. The run on a real Neo4j is also still to come. It is best done on the fixed code, and only with the owner's yes.
