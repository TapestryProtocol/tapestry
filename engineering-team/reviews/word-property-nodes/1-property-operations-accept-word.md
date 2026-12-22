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

---

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Scope:** `git diff 12e1dd1db..2b9f3c68b`: ADR 0001's Amendment 1 (`a608ec6fe`), failing tests (`dfe00f834`), the fix (`2b9f3c68b`)

### In short

Both blocking faults are fixed, and so are the wording points. The writes and the refresh have now run on a real Neo4j too. There, one `set-schema` puts *word* right in each instance's state, and a plain word goes from "can't be reduced yet" to "can be reduced".

Four small points are left. None makes an operation do the wrong thing.

A separate reader who hadn't written the code went over the fix first. Each finding of theirs below was run again before it was written down.

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule, as in round 1. So there is no gate:status line to quote. CI runs it on the pull request.
- [x] Each suite alone, through the safe wrapper:

  | Suites | Result |
  |---|---|
  | The two new ones, at `2b9f3c68b` | 25 and 37 passed, 0 failed |
  | All 285 operations suites, by the separate reader, at `2b9f3c68b` | 4,262 passed, 0 failed, 20 skipped |
  | The same 285, merged with `origin/staging` (`0c40416e9`), which merges cleanly and shares no changed file with this branch | 282 pass. The other three read the commit history, which the merged copy lacks, and pass on the branch |
  | 51 top-level suites, on the same merged copy | All pass but `router-stream-limit-on-connect`, which fails the same 3 tests on staging alone. `harness-lint`'s suite needs the history too, and passes on the branch |

- [x] **The red run is true.** The test plan's counts before the fix are 22 passed and 15 failed, and 24 passed and 1 failed. The fix commit changes no test.
- [x] `scripts/harness-lint.sh` is clean.
- [ ] `npm run test:playwright`: not applicable, no page changes.

### On a real Neo4j

Run with the owner's yes, on a scratch stack of this branch's own code. It is a temporary Tapestry on this Mac, apart from the live one, and it has been taken down. After each write, every stored entry (483 to 589 of them) was compared with what the derive step builds from the graph.

| What | Result |
|---|---|
| *word* as on david.tapestry.ninja: Properties Set unlabelled, unlinked and empty, no `wordTypes` list | Before, its JSON Schema fails its own JSON Schemas and doesn't match its property tree. After one `set-schema`, all six of its rows pass. 460 words judged, none stops fitting |
| *word* as on staging: Properties Set in order, with a `wordTypes` list | The same |
| A plain word whose own concept is in order | Held back by three rows of 17 before, by none after. "Can this word be reduced" goes from fails to passes, in both states |
| *word*'s JSON Schema outside its `word` section | The same but for `definitions`, now `{}`. A schema without `graphContext` is refused, and changes nothing |
| Firmware safety on | Refused, `firmware-concept`, and nothing changes |
| The six writes, on a concept in order and on one in the older state | No entry is behind without the answer naming it, apart from the ADR's known limits |
| A refresh of the *property* concept's superset that can't be made | Named. The same call names it again, then puts it right once it can |
| 12 pairs of writes at the same moment on two concepts, 8 pairs on one | All 40 land, none is lost, and no entry is left behind |

*word*'s write took about 1.2 seconds, its refresh of 11 entries included.

### Round 1's findings

| Finding | Result | Proof |
|---|---|---|
| Blocking 1, a Properties Set put in order | **Fixed** | Each of the six writes on a concept in the older state, on the real Neo4j |
| Blocking 2, a failed refresh never retried | **Fixed** | As above. `remove-property` is the exception the ADR names: see Non-blocking 1 |
| Non-blocking 1, no test for the second deviation | **Fixed** | PR13 and PR15. The reader took each part of the rule out in turn, and the tests caught seven of eight changes: see Non-blocking 2 |
| Non-blocking 2, two writes at once | **Recorded** | The ADR's known limits |
| Non-blocking 3, `$schema` in the refusal | **Fixed** | WP8b |
| Non-blocking 4, wording and leftovers | **Fixed** | All four |
| Non-blocking 5, seen, not this change's | **Recorded** | The null slug is among the known limits. A repeat puts it right |

### Spec and ADR adherence

- [x] AC1 to AC5 are met. AC4, which round 1 found not met, now is.
- [x] The code does what Decision 5 and Amendment 1 say, and nothing outside them. The rule for "a property already there was made an element" counts right in every state tried, one with an old and a new property joining together included.
- [x] No new dependency. No package, firmware or UI file changes. No secrets, debug code or TODO.

### Findings

#### Blocking
None.

#### Non-blocking
1. **`BIBLE.md:2099`, and the comment at `src/operations/catalog/graph/_properties.js:1071-1080`** — both say a repeat retries a refresh that failed. For `remove-property` it doesn't: the property is gone, so the repeat answers `already-gone` and refreshes nothing. The *property* concept's superset went on listing the removed property until `set-schema` was given the same JSON Schema. The ADR says this (Amendment 1, item 2). Optional: one clause in each.
2. **`test/operations/graph/property-refresh-after-write.test.js:529-536`** — no test has an old property and a new one join the Properties Set in the same write. With `ps.elementsAdded > newRecs.length` changed to `ps.elementsAdded > 0 && !newRecs.length`, all 37 tests still pass, though the old property's entry would then stay behind. The code itself is right. Optional: one more case in PR13.
3. **ADR 0001's known limits are a little short.**
   - On a new concept's first write, the *property* concept's superset's entry also gives the Properties Set a null slug, not only the new nodes' entries.
   - Two neighbouring sets aren't named. A set between the *property* concept's superset and the Properties Set stays behind on `elements.indirect`. A set below the Properties Set stays behind on `parentSets.indirect`. `graph link-set` makes neither, so only an older route or an import could have.
   - Optional: add both.
4. **`test/helpers/fileRebuildFixtures.js:215`** — the helper that reads back every stored entry stops at 100, and says nothing. The refresh suite already reads back up to 97. A few more firmware concepts would make these tests fail for no real reason. The line is older than this change. Optional: pass it a high limit.

#### For story 2
1. **A full firmware install can bring back staging's `wordTypes` list.** On both instances the *concept header* concept's superset has an `ENUMERATES` link to *word*'s JSON Schema. A full install's last pass reads that link and writes the keys of that moment into *word*'s `json` tag (`src/firmware/install.js:1329`). Seen on the scratch stack, not tried on an instance. So leaving the list out on staging lasts until the next full install.
2. **The checklist reads the stored Tapestry JSON, and the write judges the `json` tag.** If the two differ before the write, words can start or stop fitting on the page with no word of it in the answer. It happened on the scratch stack, whose install had just added the list. On both instances the two are the same today (read-only). Check again right before each write.

### Harness friction
1. None.

### Verdict
**PASS**

Not covered: the full `npm test`, which CI runs, and anything on either instance, which is story 2.

---

## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Scope:** `git diff 1d1b96aa0..01590fa64`: round 2's four small points, which the owner asked to have fixed before the pull request

### Round 2's four findings

| Finding | Result | Proof |
|---|---|---|
| 1, the BIBLE's sentence and the comment | **Fixed** | Both now name `remove-property` as the exception, with `set-schema` as its retry. Round 2 saw both on the real Neo4j |
| 2, no test for an old and a new property joining together | **Fixed** | PR13's new case. With the wrong rule from round 2 put in, it fails and the other 37 pass |
| 3, the ADR's known limits | **Fixed** | The two neighbouring sets are named. `graph link-set`, tried both ways, refuses each with `properties-set`. The null slug is now said of the *property* concept's superset too, and `set-schema` with the same JSON Schema puts all of them right |
| 4, the test helper's cap | **Fixed** | It asks for up to 10,000 entries, as the other suites do |

### Quality gates (run by the reviewer)

- [ ] `npm test`: **not run**, by rule, as in earlier rounds. So there is no gate:status line to quote. CI runs it on the pull request.
- [x] `property-refresh-after-write` 38 passed, `word-property-operations` 25 passed, 0 failed.
- [x] The four `import/file-rebuild` suites, which use the same helper, pass.
- [x] The 47 suites that read the BIBLE pass, but for `router-stream-limit-on-connect`, which fails the same 3 tests on staging alone.
- [x] `scripts/harness-lint.sh` is clean.
- [x] Under `src/` this round changes one comment and no code, so round 2's run on a real Neo4j still stands.

### Findings
None.

### Verdict
**PASS**
