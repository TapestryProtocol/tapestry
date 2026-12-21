# Review: Story 2 — `list-elements` says which take-outs and moves the operations always refuse: each membership's lock reason

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 0bf865443..HEAD` (HEAD 8b0c4f043): three commits on `A12.16.b-list-elements-lock-reasons`, cba5282e0 (failing tests, test plan, ADR Amendment 1), 3ea0a29b9 (the loops sweep lists `_locks.js`, and SW42), 8b0c4f043 (implementation)
**Story:** `engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.md` · **ADR:** `engineering-team/decisions/concept-sets-workspace/0002-list-elements-lock-reasons.md` (with Amendment 1 and its ratified "Departures from the story") · **Test plan:** `engineering-team/stories/concept-sets-workspace/2-list-elements-lock-reasons.test-plan.md`
**Verdict:** PASS after round 2 (2026-12-20). Round 1 passed with four non-blocking findings. Findings 1, 2 and 4 are now addressed; finding 3, the staging timing, was measured after the merge (see "After the merge: finding 3 on staging" at the end). Round 2 adds one non-blocking finding and corrects one sentence of round 1. See "Round 2 (2026-12-20)" at the end.

## Quality gates (run by reviewer, not trusted)

On this Mac the whole-suite `npm test` writes to a live personal instance, so it was not run, nor was any other whole-suite command (`test/operations.test.js` included). Instead, each suite the change touches, or that pins what it changed, was run alone. Every run went through the safe wrapper (`safe-run.sh`), with curl and docker stubbed first on PATH, a dead-port conf, and dead endpoints. No run printed a `safebin:` line, so no suite tried to reach curl or docker. There is no `gate:status` line, because no gate runner was used. The tree was clean at 8b0c4f043 before and after every run.

- [x] The story's suite and the suites it re-aims:

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/operations/graph/list-elements-lock-reasons.test.js` (LR1–LR9) | 9 | 0 | 0 |
  | `test/operations/graph/list-elements-sets.test.js` | 13 | 0 | 0 |
  | `test/operations/graph/list-node-concepts.test.js` | 10 | 0 | 0 |
  | `test/operations/graph/loops-sweep.test.js` (SW24, SW42 among them) | 42 | 0 | 0 |

- [x] The operations that are the oracle, and the other reads of `list-elements`:

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/operations/graph/list-elements.test.js` | 30 | 0 | 0 |
  | `test/operations/graph/list-elements-agent-through-cli.test.js` | 2 | 0 | 0 |
  | `test/operations/graph/list-element-moves.test.js` (unchanged by the diff) | 7 | 0 | 0 |
  | `test/operations/graph/move-element.test.js` | 45 | 0 | 0 |
  | `test/operations/graph/remove-from-concept.test.js` | 36 | 0 | 0 |
  | `test/operations/graph/remove-from-concept-dry-run.test.js` | 12 | 0 | 0 |
  | `test/operations/graph/add-to-concept.test.js` | 60 | 0 | 0 |
  | `test/operations/graph/add-to-concept-tolerate.test.js` | 19 | 0 | 0 |

- [x] The suites that read the documents this diff edits (the catalog, SKILL.md, the declaration):

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 | 0 |
  | `test/llms-txt.test.js` | 12 | 0 | 16 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/external-cli.test.js` | 69 | 0 | 0 |

  `llms-txt`'s 16 skips are the 16 story 1's review recorded for the same suite.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **The SW24 failure that 3ea0a29b9 answers, confirmed.** I ran `loops-sweep.test.js` as it stood at cba5282e0 against the current `src/`. My script, in the scratchpad and not committed, compiled the old source in memory under the real file's path, so the worktree wasn't touched. It gave 40 passed, 1 failed: `SW24 … files that walk a class thread and aren't on the sweep's list: ["src/operations/catalog/graph/_locks.js"]`. With 3ea0a29b9, SW24 and the new SW42 pass (42 of 42).
- [ ] `mcp-server.test.js`: not run. This worktree has no `clients/mcp/node_modules`, and `list-elements`' MCP mapping isn't changed by the diff.
- [ ] `npm run test:playwright`: not applicable. No UI changed.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

Three throwaway probes, my own scripts in the scratchpad and not committed, ran the real catalog over the suite's own seed (`moveElementGraph.js`), through the same wrapper:
- **Set listings reached by more than one concept** (sharedSet, commonSet, numericPets, and three more that list no element): see Test coverage.
- **A lower set's `n` claim:** another author's element in beagle and pet, held by beagle's superset and by showBeagles, with an `n` naming showBeagles and no `z` naming beagle. See Test coverage.
- **Exact statement counts** with and without `sets`: see ADR adherence, Decision 6.

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story, as amended at the ADR gate and the tests gate.

| AC | Evidence |
|---|---|
| AC1: each set gives a take-out reason and a move reason, which can differ | LR2 (`list-elements-lock-reasons.test.js:337`): `peerItem` in beagle's superset is [`author-claim`, null], the story's example; `pet`'s header in beagle's superset is [`last-concept`, `made-elsewhere`]. My probe adds a lower set's `n`: [`author-claim`, null] out of beagle's superset, [`author-claim`, `author-claim`] out of showBeagles. Both agree with the dry run and `list-element-moves`. |
| AC2: the reasons are the operations' own | LR2's 19 hand rows each check the dry-run take-out, `list-element-moves` and, for a move reason, `move-element` itself. LR3 (`:363`) checks every row of five listings against the dry run and `list-element-moves`, over 100 rows. AC2's eight graph shapes are all in the seed, with `fresh()`'s five additions. The shape "a set holds it directly, a set below also holds it through another author's claim" is `peerInSet`. There, `last-concept` comes first, and the row pins that the take-out counts the lower link: without it, the row would be null. |
| AC3: the firmware reason follows the safety switch | LR4 (`:387`): with safety off no row says `firmware-membership`, `fwInteger` and `fwNumber` move to the next check, every other reason is the same, and every json-data-type dry run agrees. |
| AC4: the concept-wide add refusal | LR5 (`:419`): null for beagle, which `add-to-concept` answers `already-element`; `reserved-key` for word and graphContext; `made-elsewhere` for the concept-header and set concepts; `no-superset` for a widget (ADR departure). Each is checked against `add-to-concept`. None appears on a set's listing or without `sets`. |
| AC5: a page of 200 at once, within the ADR's bound | LR6 (`:465`): a page of 1 and a page of 200 read the same number of statements, at most 9 more for a concept, at most 10 for a set one concept reaches, and at most 3 for an empty page; every statement is a read. My probe gives the exact figures (ADR Decision 6 below). |
| AC6: nothing else changes | LR7 (`:491`): the answer without `sets` is today's keys; `sets=false` gives the same; with `sets`, the rows, order, counts, cursor and `pov` are unchanged and each set is exactly four fields; the owner's reasons equal everyone's; pages of 25 give a single page's reasons. Re-aimed ES2–ES5, ES8 and NC5 compare `{ tapestryKey, name }` and pass. |
| AC7: declared and documented | LR1 (`:304`): the declaration's fields, enums, required-ness and description, and `/docs`. LR8 (`:525`): the catalog's §1 row (`docs/GRAPH_OPERATIONS_CATALOG.md:82`), SKILL.md's line (`clients/cli/skill/SKILL.md:183`), `--sets true` printing the route's body, and schema validation of 14 answers. A bare `--sets` (SKILL.md's form) also reads as true (`clients/cli/src/flags.js:38`). |

## ADR adherence

- [x] Files changed match the ADR's implementation notes.
- [x] Layering / module boundaries respected.
- [x] No new dependencies the ADR didn't authorize.

I compared `_locks.js` with each operation, check by check, in order. The operations are `remove-from-concept.js` (with its guard, `node-has-a-concept.js`), `move-element.js`, `add-to-concept.js` and `list-element-moves.js`.

- **Decision 1 (the answer).** Codes and enums are at `list-elements.js:62-64`. `removeRefused` and `moveRefused` are required on each set (`:77`), and `addRefused` is nullable and not required (`:130`). A set with no tapestryKey gets null for both (`:199-201`). `addRefused` appears only for a concept's listing with `sets` (`:215`).
- **Decision 2 (`removeRefused`, in the take-out's order).** The write path runs guards before apply (`write.js:117-123`). So the order a caller sees is the guard first, except where it steps aside, then apply's steps. `_locks.js` follows that order:
  1. **The node.** `M.memberRefusal(facts, hit)` (`_locks.js:44`) is what `M.theNode` uses (`_memberships.js:268-276`). `hit` is `X.changedElsewhere` over the same headers `M.lookedAfterElsewhere` reads (`_locks.js:186`). `changedElsewhere` matches against a Set, so the order of the uuids doesn't matter.
  2. **The concept and the set.** `conceptRemoveRefusal` (`:50-54`) is `M.theConcept`'s `reserved-key` and the header-only `made-elsewhere`, line for line (`_memberships.js:334`, `:339-342`). `not-a-set` is `X.whereTo`'s test (`_elements.js:309`). Both feed one per-concept chain, and a code counts only when every listed concept gives it (`_locks.js:203-206`), as Decision 2 item 2 says.
  3. **The guard.** `stays` is the concepts reaching the node through a link outside `ways`, reserved keys left out (`_locks.js:194-196`). That is the rule's `counted(conceptsOfNodes(…, { without }))` (`node-has-a-concept.js:83`). The rule steps aside exactly where items 1–2 refuse (`node-has-a-concept.js:60-80`), so `last-concept` comes third.
  4. **The claims.** `left` (`_locks.js:197`) equals the take-out's `judged`, each `{ concept, key, uuid }` (`remove-from-concept.js:129-131`). `claimRefusal` applies `firmware-membership` only while locked, then `author-claim`, as step 6 does (`remove-from-concept.js:134-139`).
- **Decision 3 (`moveRefused`, in the move's order).** `tag-node`, then `made-elsewhere` for any hit (`_locks.js:45`), as `move-element.js:213-215` does. Then `from`'s `not-a-set` and `properties-set` (`_locks.js:76-77`), as `theSet` (`move-element.js:218-226`). Then the claims over `from`'s own links with `left: []` (`_locks.js:210`, `:78`), as step 9 (`move-element.js:298-304`) does for a target that keeps the concepts.
- **Decision 4 (`addRefused`).** `X.addRefusalOf` with `keyOf(header, concept)` and the superset (`_locks.js:145-147`). Those are the pieces `M.theConcept(…, { add: true })` judges.
- **Decision 5 (the safety switch).** It is read once per call (`_locks.js:127`). `firmwareMembership` runs only while locked (`:61`).
- **Decision 6 (the bulk reads, and the bound).** Each read stands in for a per-node helper:
  - **L1** is `M.nodesWithJson` as it is. It builds facts with `N.factsOf`, the function `whoseNode` uses, and its U2 tag match is U1's.
  - **L2** (`_locks.js:85-89`) is `F.conceptsOfNodes`' unfiltered statement with `elementId(r) AS rel` added (`_fields.js:521-531`). Filtering its rows by `rel` in JS gives exactly what its `without` form gives.
  - **L3** is `K.headersByKey`, once. It groups rows by key (`_concepts.js:583`), so the combined read gives each concept the header the operations' separate reads give.
  - **L4** (`:92-96`) is `M.waysIn`'s pattern (`_memberships.js:532-548`) read from the other end, with an `IN` list on both ends, deduplicated by `rel` per pair the same way.
  - **L5** (`:99-101`) is `S.nodeOf`'s statement, with the fields `S.kindOf` reads.
  - **L6** (`:104-106`) is `K.isPropertiesSet`'s statement over a list.
  - The relationship types come from `types()`, the same `installedFirmware.rel()` that `S.aliases()` returns.
  - **Measured statements** (my probe, the graph fake's log, as LR6 counts):

    | Listing | Without `sets` | With `sets` | Added |
    |---|---|---|---|
    | beagle, a concept's listing | 3 | 12 | 9 = 1 for the sets + 8 |
    | showBeagles, a set one concept reaches | 3 | 13 | 10 = 1 + 7 + 2 |
    | sharedSet, a set two concepts reach | 3 | 15 | 12 = 1 + 7 + 2×2 |
    | commonSet, a set two concepts reach | 3 | 15 | 12 = 1 + 7 + 2×2 |

    Each matches the bound exactly, with no writes.
- **Decision 7 (one place).**
  - `_locks.js` exports the six functions the notes name (`:218`).
  - `list-element-moves.js:158-159` replaces its two claim lines with `L.claimRefusal`. `row`'s author already defaulted to null for `firmware-membership`, so its answer is unchanged. Its suite isn't edited and passes 7 of 7.
  - The three writes gain only the pointer comments (`remove-from-concept.js:110-111`, `move-element.js:209-210`, `add-to-concept.js:137-138`).
- **Decision 8 (nothing else).** Without `sets`, the code path is untouched: no new statement, and no new key in the answer. With `sets`, `held` and its order are `setsByElement`'s as before. `lockReasons` takes no point of view.
- **Decision 9 (declaration and documents).**
  - The `sets` input's description (`list-elements.js:111`), the new description paragraph (`:105`), the catalog's §1 row (`docs/GRAPH_OPERATIONS_CATALOG.md:82`) and SKILL.md (`:183`) all name the three fields.
  - `src/operations/reads.js` isn't touched, as the ADR asks (#524).
  - `_memberships.js` gains only the `keyOf` export and its header line.

**Deviations from the ADR: none found.** One detail is worth recording. `not-a-set` is folded into the per-concept step-3 chain (`_locks.js:203-204`), and checked again in `removeRefusal` (`:68`). The second check can only fire when no concept is listed, which `list-elements` can't produce. Either way it gives Decision 2's answer.

## Test coverage and quality

- **The oracle is the operations themselves.** LR2's guards call the dry-run take-out, `move-element` and `list-element-moves` before reading the answer. LR3 compares over 100 rows against the dry run and `list-element-moves`. `ABSENT` (`:229`) keeps a missing field from passing as null.
- **One circularity, covered.** After Decision 7, `list-element-moves`' claim check is `_locks.js`'s own, so LR3's move comparison is partly self-referential. It is covered independently twice. LR2 calls `move-element` itself for every non-null move reason, `firmware-membership` and `author-claim` included. And `list-element-moves.test.js`, unchanged, still pins that read's rows.
- **Multi-concept set listings: untested, but they agree when probed.** The only set listing in the suite is showBeagles, which one concept reaches (`:252`, `:380`). My probe listed sharedSet (pet and gadget), commonSet (beagle and word) and numericPets (json-data-type and pet) with `sets`, then dry-ran every row's take-out naming each of seven concepts:
  - Every comparison for a concept that passes step 3 agrees: 15 of 15.
  - Every `list-element-moves` comparison agrees: 15 of 15.
  - The 18 other answers are all word or graphContext refusing `reserved-key`. Some come where neither reaches the set, because `theConcept`'s check precedes `whereTo`'s. Others come from commonSet, which word does reach. There the row gives beagle's answer, `last-concept` or null, as Decision 2 item 2 intends. See non-blocking finding 1 for the declaration's words, and finding 2 for the test gap.
- **A lower set's `n` claim, probed.** Another author's element in beagle and pet gave these answers, and the dry run and `list-element-moves` agree with both:
  - out of beagle's superset, [`author-claim`, null]: the take-out takes showBeagles' link too, and the move judges only the superset's own link;
  - out of showBeagles, [`author-claim`, `author-claim`].
- **The re-aims keep their intent.**
  - ES10 (`list-elements-sets.test.js:246`) went from exactly +1 to +1..+9. LR6 now holds the exact claim, that the count doesn't depend on the page.
  - `setsById` and NC5 compare `{ tapestryKey, name }`, which is still what those suites own.
  - Nothing is weakened.
- **3ea0a29b9's test change.** It is the remedy SW24's own message prescribes ("a new path joins the sweep (a call that runs it) before its count is"). It strengthens the sweep with SW42 over the six loops, and it is recorded in the test plan (coverage map, `:21`; "Changed after Test Design", `:144-145`). See non-blocking finding 4.

## Concept-graph integrity

- [x] Handles are in `kind:pubkey:slug` form. No handles changed. The suite's fixtures use the seed's test pubkeys.
- [x] Firmware reinstall called out if concept definitions changed. None changed, and ADR Consequences says "No".
- [x] New code orients via `/api/concept-graph/summaries` rather than re-reading BIBLE.md. Not applicable: no concept work. The new module reads through the operations' own helpers.

## Things tests can't catch

- [x] No secrets in committed files. The added lines have no keys, no `nsec`, and no SBA literal.
- [x] No leftover debug logging or `console.log`, and no TODO or FIXME.
- [x] No commented-out code.
- [x] Error paths and edge cases handled where it matters:
  - an element `nodesWithJson` doesn't find gets null for both reasons (`_locks.js:178-181`);
  - an empty page reads only what `addRefused` needs;
  - a set's empty page reads nothing more.
- [x] Concurrency / race conditions considered. The reasons are a snapshot read outside any write, as the declaration says. A write in between makes the operation refuse, and the workspace shows that refusal as it does today. Every statement is a read: LR6, and my probe's write count of 0.
- [x] Security: input validation at boundaries, no obvious injection vectors. Every statement takes its keys as parameters. Relationship types come from `installedFirmware.rel()` and `K.rel()`, never from input. Access is unchanged.
- [ ] **Cost on a real Neo4j: not measured.** The gate is stack-free, and the graph fake doesn't plan statements. L2 is a statement already in production. L4 resembles `waysIn` and `setsOf`, but it is new in one case: with word listed, its `$sets` holds word's superset. `waysIn` never ran from there, because `remove-from-concept` refuses word, and `move-element` and `list-element-moves` stop or skip word, before that read. See non-blocking finding 3.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling without an ADR.
- [x] The SBA pubkey is not hardcoded anywhere in the diff.

## Product-guide adherence *(when the story traces to a PRD)*

Not applicable. The book is acceptance-frame, with no PRD, and this story has no UI.

## Findings

### Blocking

None.

### Non-blocking

1. **`src/operations/catalog/graph/list-elements.js:105`: the declaration says more than the read does for a set's listing.**
   - The words: `removeRefused` is what the take-out refuses "(for a set's listing, whichever concept reaching the set a call names)".
   - What the code does (`_locks.js:203-206`, ADR Decision 2 item 2): a step-3 code (`reserved-key`, `made-elsewhere` naming the concept, `not-a-set`) is given only when every concept reaching the set gives it. Otherwise the row gives the next check's answer, which a call naming the dissenting concept doesn't get.
   - Probe, listing commonSet (beagle and word reach it): `inCommon` says `last-concept` and `wordy` says null, yet a dry run naming word refuses both `reserved-key`.
   - The behavior is the ADR's; the parenthesis claims more than it gives.
   - Optional wording: "(for a set's listing, judged for every concept reaching the set; a refusal of the concept itself, such as `reserved-key`, only when each of them gives it)".
2. **`test/operations/graph/list-elements-lock-reasons.test.js:252`, `:380`: no set listing that more than one concept reaches.**
   - Two things never run with more than one listed concept: the unanimity rule (`_locks.js:203-206`), and the set bound's "plus 2 for each concept".
   - My probe ran both, and found agreement and the exact bound (see Test coverage, and ADR adherence, Decision 6).
   - Optional improvement: add commonSet (beagle and word) to LR3's listings and LR6's counts. It exercises the dissenting-concept case and the 7 + 2×2 bound.
3. **`src/operations/catalog/graph/_locks.js:92-96` (L4): cost unmeasured on a real Neo4j, where word's listing will use it.**
   - ADR Consequences says "On staging's millions of nodes, the cost stays the page's". The shapes support that, but the stack-free gate can't show it, because the fake doesn't plan statements.
   - The book's acceptance frame asks that word's workspace load in full (15 pages with `sets`). L4 is the one statement whose shape, two `IN`-list ends with a variable-length walk between them, hasn't run against word's superset in production.
   - Optional: after merge, time `list-elements` of word with `sets` and `limit: 200` on staging, with the owner's yes, as the epic's later stories will need it.
4. **Commit 3ea0a29b9: the Implementer edited a test during Implementation, and the story has no `## Deviations` line for it.**
   - The change is sound: it is SW24's prescribed remedy, it adds assertions (SW42), and it weakens nothing.
   - The test plan records it (`2-list-elements-lock-reasons.test-plan.md:21`, `:144-145`).
   - By the role's letter (`engineering-team/roles/implementer.md:11`, `:47`), a test change is the Tester's, and a judgment call gets a Deviations line.
   - Optional: one line under `## Deviations` in the story pointing at the test plan's record, so the book-close audit harvests it.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*

1. **Nothing in the harness names the loops sweep.**
   - No role, template or workflow tells the Architect or the Tester that a new file with a variable-length class-thread walk must join `test/operations/graph/loops-sweep.test.js`'s `READERS`, with a call over the loops.
   - So SW24 finds the gap only at the Implementer's gate. That happened here and in earlier stories (`reviews/tapestry-explorer-read/4-…md:227`).
   - Candidate OPEN.md `meta` row: the ADR template's implementation notes, or the Tester's checklist, should ask "does this add a class-thread walk? Then READERS and a sweep call".
2. Known environment limits, unchanged: the full `npm test` can't run safely on this Mac, and this worktree lacks `clients/mcp/node_modules`.

## Verdict

**PASS**

The diff meets AC1 to AC7 as amended at the ADR and tests gates. It follows ADR 0002's Decisions 1 to 9, Amendment 1 and its implementation notes with no deviation found. Check by check, `_locks.js` gives the operations' own refusals in their order: the take-out's node, concept and set checks, its guard and its claims; the move's node, `from` and claims; the add's concept check. Its six bulk reads stand in exactly for the per-node helpers. Probes beyond the suite agreed: set listings reached by two concepts, and a lower set's `n` claim. The statement counts match the ADR's bound exactly. Without `sets` the answer is unchanged. Every suite run passes, and the SW24 failure 3ea0a29b9 answers is confirmed and fixed. The four findings are non-blocking.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place, and its `- Review:` link filled in, in this commit. Harness friction 1 is OPEN.md row `2026-12-20-loops-sweep-unnamed-in-harness`.
- [x] Completion detection performed; the result is given in the chat (human-gated), never in this file.

## Round 2 (2026-12-20)

**Diff:** `git diff 10ca7e957..HEAD` (HEAD 5d0fd44e7): three commits. 10ca7e957 committed round 1's review, set the story to Done, and added ledger row `2026-12-20-loops-sweep-unnamed-in-harness` for harness friction 1.
- 1334a6640 (test, finding 2): LR3 lists commonSet and takes each row out naming each concept; LR6 counts commonSet's pages.
- 891af302b (test): MAIN's second and third runs go to the harness in parts of at most 80 requests (`runReads`).
- 5d0fd44e7 (findings 1 and 4): the description's parenthesis, and a `## Deviations` section in the story.

The only change under `src/` is the description string at `list-elements.js:105`. The rest is the suite, the test plan and the story.

### Findings 1 to 4

1. **Finding 1, the description overstated a set's listing: improved, but still not exact in one case.**
   - **The new words** (`list-elements.js:105`): "(for a set's listing, judged for every concept reaching the set: a refusal of the concept itself, or of the set, only when each of them gives it)".
   - **For the concept's own refusals they are exact.** `reserved-key`, and `made-elsewhere` naming the concept, count only when every concept gives the same code (`_locks.js:203-206`). commonSet's rows bear that out (LR3, below).
   - **For the set's refusal, `not-a-set`, they aren't.** `removeRefusal` checks `not-a-set` again after the concepts disagree (`_locks.js:68`), whenever the set isn't one and isn't the superset of a concept reaching it. My probe put a node labelled Set with no address under commonSet, holding `filer`, and listed commonSet with `sets`:
     - the row says [`not-a-set`, `not-a-set`];
     - the dry run naming beagle refuses `not-a-set`;
     - the dry run naming word refuses `reserved-key`.

     So a set's refusal is given though not each concept gives it. See new finding 1.
2. **Finding 2, no set listing that two concepts reach: fixed, and the fix is sound.**
   - **LR3** (`list-elements-lock-reasons.test.js:405-430`) lists commonSet, which beagle and word reach, and dry-runs each row naming each concept. The rules it checks:
     - when both concepts' answers agree, the row must give that code, or null for no lock code;
     - when they disagree, the row must not give a step-3 code, and must fit every answer that isn't one;
     - `list-element-moves` must agree;
     - a guard (`:429`) requires at least one row where the two answers differ.

     On this graph word always refuses `reserved-key`, so that guard means word refuses a row that beagle doesn't.
   - **The check fails when the rule breaks.** I tested that on a scratch copy of HEAD (`git archive`, so the worktree wasn't touched), run through the safe wrapper. I changed `_locks.js:205` so that one concept's refusal is enough (`perConcept.find(Boolean) || null`). LR3 then fails on all three of commonSet's rows, `wordy`, `commonOnly` and `inCommon`: "removeRefused "reserved-key", a refusal only one concept gives". The other eight cases pass. This confirms the test plan's record of the same check.
   - **LR6** (`:524-539`) counts commonSet's page of 1 and page of 200, at most 12 more than without `sets`. Round 1's probe measured exactly 12, which is 1 for the sets, 7, and 2 for each of the two concepts.
     - One limit, not a finding: in LR6's graph commonSet holds 3 elements, so its "page of 200" is 3. Page-independence is shown 1 against 3 for commonSet; beagle and agility beagles show it against 200.
   - The test plan records the change (`:82` and "Changed after Test Design", `:147`; the split runs at `:148`).
3. **Finding 3, the staging timing.** It waits until after the merge, by the owner's choice. Nothing to check in this round.
4. **Finding 4, no Deviations line: fixed.**
   - The story's `## Deviations` (`2-list-elements-lock-reasons.md:110-113`) gains two lines.
   - **The first** records the loops-sweep test change and names the ledger row. That row is `ledger/2026-12-20-loops-sweep-unnamed-in-harness.md`, part of OPEN.md's ledger by OPEN.md's own rule, so "OPEN.md row" is right.
   - **The second** records the reading of "only when it holds for each". Its sentence "When they give different codes, or one gives none, the row goes on to the guard and the claims" is inexact in the same case as finding 1: for `not-a-set`, the row doesn't go on to the guard. See new finding 1.

### The split runs (891af302b) weaken nothing

- **Same requests, same assertions.** `runReads` (`:144-149`) sends the same requests in order, in parts of at most 80. No assertion changed, and nothing about `spy` or `cli` was dropped, since runs 2 and 3 never used either.
- **Same graph.** The fake reads its state file at the start of each transaction and writes it back at the end (`test/helpers/graphFake.js:766-863`). So a later part sees exactly what a later request in one run would see, even if a request did write. None does: dry runs roll back, the moves tried are refused, and the one add answers `already-element`.
- **A missing answer still fails.** `answered` keys `requests` by id (`graphOpsSuite.js`), so the lookup at `:147` finds each id's part. An id in no part falls back to the last part's `req`, which asserts `request <id> never ran`, naming the harness's error. A part that stops early fails the same way.
- **Every part is read back.** The mutation run read commonSet's dry runs from a later part than LR2's ids, and reported their real codes. LR4 passes with safety off set in each part's own settings file.
- **What does change:** each part is a fresh harness process, so in-process caches start empty per part. They are derived again from the same file and settings, and any difference would show as a failure, not a pass.

### Anything new

#### Blocking

None.

#### Non-blocking

1. **`src/operations/catalog/graph/list-elements.js:105`, and the story's second Deviation line (`2-list-elements-lock-reasons.md:113`): the set's refusal isn't held to "only when each of them gives it".**
   - **What the code does.** For a set's listing, `not-a-set` is given whenever the set isn't one and isn't the superset of a concept reaching it, even when another concept refuses the concept itself first. That is `removeRefusal`'s check at `_locks.js:68`, which ADR 0002's implementation notes give it. The probe above shows it: [`not-a-set`, `not-a-set`], against beagle's `not-a-set` and word's `reserved-key`.
   - **What the words say.** The new parenthesis holds the set's refusal to "only when each of them gives it". The Deviation line says the row "goes on to the guard and the claims".
   - **The suite agrees with the words.** LR3's disagreement branch (`list-elements-lock-reasons.test.js:423`) would fail on such a row, but its commonSet holds no such node.
   - **Reach and harm.** No operation builds this graph. The trust pipeline's card sets have no class-thread links, so they can't sit under commonSet. And the code's answer is the safer one: every call is refused there, so a non-null reason correctly hides the control, where going on to the guard could answer null.
   - **Optional fix: the words, not the code.** For example: "a refusal of the concept itself only when each of them gives it; `not-a-set` whenever the set isn't one and isn't the superset of a concept reaching it". Say the same in the Deviation line, and let LR3's disagreement branch accept `not-a-set` where it is given that way.

#### A correction to round 1

Round 1's ADR adherence says, of the second `not-a-set` check (`_locks.js:68`): "The second check can only fire when no concept is listed, which `list-elements` can't produce." That is wrong. It also fires when the concepts reaching a listed set disagree at step 3 and the set isn't one, as the probe above shows. Round 1's conclusion, no deviation from the ADR, still stands: that check is the one the ADR's implementation notes give `removeRefusal`. Only the sentence about when it fires was wrong. I've left round 1 as committed.

### Gates (round 2)

All runs went through the safe wrapper, one at a time, at a load average between 4 and 14. None printed a `safebin:` line. The tree was clean at 5d0fd44e7 before and after.

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| `test/operations/graph/list-elements-lock-reasons.test.js` | 9 | 0 | 0 |
| the same suite on a scratch copy of HEAD, with `_locks.js:205` mutated (one concept's refusal enough) | 8 | 1 (LR3, on commonSet's three rows) | 0 |
| `test/operations/graph/list-elements-sets.test.js` | 13 | 0 | 0 |
| `test/operations/help-matches-answers.test.js` | 24 | 0 | 0 |
| `test/llms-txt.test.js` | 12 | 0 | 16 (as in round 1) |
| `test/external-cli.test.js` | 69 | 0 | 0 |

- `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- One probe, my own script in the scratchpad and not committed: the node labelled Set with no address under commonSet.
- Not run again: the oracle suites (`remove-from-concept`, `move-element`, `add-to-concept`, `list-element-moves`) and `loops-sweep`. Round 2 changes no code they run: `git diff 10ca7e957..HEAD -- src/` is the one description string.

### Round 2 verdict

Finding 2 is fixed, and its new check fails when the rule it holds breaks. Finding 4 is fixed. Finding 1 is fixed for the concept's own refusals and leaves one inexact clause about the set's refusal: new finding 1, non-blocking, in a case no operation builds and where the code's answer is the safer one. The split runs weaken nothing. Finding 3 waits for the merge.

**PASS**

## After the merge: finding 3 on staging (2026-12-20)

On the owner's yes, after #534 merged, `graph list-elements` of word was timed on staging:
- **The setup.** Staging's deploy of 983573a15, which carries #534's 7faea2297, had just restarted the container. Every call was a read-only GET from inside staging's container, by the loopback caller, one at a time, with `limit: 200`.
- **Word's size.** On staging, word lists 521 elements, from the default point of view and from everyone's, with none left out. That is 3 pages, not the 15 this finding expected.
- **The reasons.**
  - Word's listing carries `addRefused` `reserved-key`.
  - Over its 668 memberships, `removeRefused` is `made-elsewhere` 491 times and `reserved-key` 177 times.
  - `moveRefused` is `made-elsewhere` 545 times, `firmware-membership` 107 times and null 16 times.
  - The 54 more `made-elsewhere` rows for the move fit Decision 2 and Decision 3: the take-out takes a concept header and the move refuses one.

| Call | Without `sets` | With `sets` |
|---|---|---|
| Page 1, the first call after the restart | 467 ms | 2,009 ms |
| Page 1, warm (default point of view) | 70 ms | 584 ms |
| The 3 pages, warm (default point of view) | 45–260 ms a page, 364 ms in all | 514–589 ms a page, 1,629 ms in all |
| The 3 pages, warm (everyone's point of view) | 28–51 ms a page, 117 ms in all | 417–470 ms a page, 1,341 ms in all |

**What it shows.** With `sets`, a warm page of 200 costs about 0.4–0.6 s, against 0.03–0.26 s without, on staging's 3.9 million nodes. The cost follows the page, as ADR Consequences says, not the graph. The first call after a restart takes 2 s.

**An estimate, not measured.** A word of 15 pages would load in full in about 7–9 s at that rate, one page at a time.
