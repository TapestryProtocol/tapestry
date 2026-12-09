# Review: Story 61, `rules check-brain` runs R3, R5 and R6

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-08
**Diff:** `git diff cc11ed527..7efdd8742` (five commits on `rules-check-brain-r3-r5-r6`).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/rules/check-brain.test.js`: 52 passed, 0 failed.
- [x] The old rulebook's suites: `firmware-element-sync` 23, `list-rules` 8, `check-not-run` 8, `rules-agent-through-cli` 2, `check` 11, `repair` 16. All passed.
- [x] `scripts/harness-lint.sh`: clean on the diff.
- [x] `check-brain.test.js`, required in a fresh process, leaves `process.env` as it found it at load. `~/.tapestry` doesn't exist after the runs. The suite's `run` still makes the store's `get` throw, as story 60 left it.
- [x] The reviewer read the diff, the firmware engine's `check()` and `derive()`, the design the builder followed, and, for the ways on, `_memberships.js`, `_elements.js`'s `changedElsewhere`, `_sets.js`'s `kindOf` and `requireEnds`, `link-set.js`, `delete-node.js`'s refusals and `delete-concept.js`.
- [x] The engine's toy cases were run again through `check()`. Each gives the rule the design names: R3 on the concept outside κ with an element, and R1 alone on the same with none; R5 on the second superset, on the concept with none, on the superset outside σ (with R1) and on the orphan in σ; R6 on both bags (the ε one with R1). CB44, CB45 and CB46 restate each on a 16-node kernel and get the same rule and the same node.
- [x] 64 mutations, one at a time, each file restored by `git checkout` after its run: 19 in `_thread.js`, 7 in `r3.js`, 16 in `r5.js`, 19 in `r6.js`, 2 in `check-brain.js`, 1 in `index.js`. 53 were killed and 11 survived: 8 are in findings 4 and 5, 3 change no answer (Left 5). `git status` afterwards shows this file and nothing else.
- [x] Probes over graphs built with the suite's fake engine: a set under two parents, an unkeyed set with two element links, a tag on a judged node's key, a set in σ's superset, a header 12 and 13 sets below κ's superset, and the way on for four kinds of node (findings 1, 3 and 5).
- [ ] Nothing was run against a real Neo4j by the reviewer, and no Docker. ADR 0061's Measured is the builder's. Left 1 says how far its numbers check against each other.

## Spec and ADR adherence

- [x] AC1 to AC6 and AC8 to AC12 are met by the code as tested, with the gaps finding 4 names. AC7 is met in shape; three of its texts name an operation that refuses, or a fact that isn't the node's (findings 1 to 3).
- [x] R3 is the engine's. The engine takes each node an ι link starts at whose instances aren't empty and asks that κ's instances hold it. `r3.js` lists the starts of `IS_THE_CONCEPT_FOR`, and judges `hasInstance` (that link, `IS_A_SUPERSET_OF*0..12`, then `HAS_ELEMENT`) and `inst(n, $kappa)`. A node with no element holds, as the engine's control does. Labels are read for the way on only.
- [x] R5 is the engine's three parts. (a) uses the distinct ends of the node's ι links, which is the engine's count, since its graph keeps a triple once. (b) is "an ι link ends here and σ's class thread doesn't reach it". (c) is "σ's reaches it and it is no set". Each part is read for every item, whichever kind listed it, so a node of two kinds gets each code it has.
- [x] R6 is the engine's: the node an ε or π triple starts at must be in `sets`. One finding a node, where the engine lists the node once too.
- [x] "Is a set" and "instance of" match `derive()`. The engine's `sets` are the ι ends and all π reaches from them; `isSet` walks `IS_A_SUPERSET_OF*0..12` up to an ι end. The engine's `instances(c)` are the elements of every set in the closure of c's ι ends; `inst` walks `HAS_ELEMENT` up, π up, ι up to the node at the address. The 12 is where they part: the engine's closure has no bound.
- [x] Scope. Tags and change entries are neither listed nor counted (CB48). A placeholder, a person node and a card set are judged and found (CB48). Each of the five unkeyed shapes is counted `no-key`, a node of two kinds once.
- [x] `countNoKey` runs once a check (CB48, in one call, in pages of 1 and in calls of one item). Each kind's read leaves out the nodes an earlier kind matched and counts `DISTINCT`. A probe with an unkeyed set under two parents that starts two ε links and one π link gave 1, from the sets and from the links.
- [x] R6's choice of read is sound. Each set is summed once, so the sums equal the counts only when no link starts outside a set, and then the sets that start a link are the nodes a link starts at. A probe with a set under two parents and one superset under another gave `sets`, the same 7 keys from both reads, and no finding. The scan pages by key past `after`, so a check whose pages switch reads can't repeat a key, and a node that was an item throughout is listed by either read. The three sizes are three statements. A link added from a node that isn't a set between them can pass as `sets` for that page, which is the same as the link arriving after the page.
- [x] The nine findings come as found. `r5.js` has no exception for them; only the way on knows them. `src/firmware/` and `firmware/` are untouched. The ADR and the ledger row name no person and give the cause as the install's prune step, as likely.
- [x] `CURSOR_VERSION` is `brain-rules-5`. CB11 pins it and refuses versions 1 to 4; both mutations of the version were killed.
- [x] Hard rules. `git diff --stat` shows `brain-rules/` (four new files and `index.js`), `catalog/rules/check-brain.js`, the catalog's row, the suite, the story's three files and the ledger row. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js`. No new file names the old rulebook.
- [x] CB13 after the rebase. The fresh process runs `r0`, `r1`, `r2`, `r3`, `r5`, `r6`, `r8` and `enumerated-value-allowed` over story 60's toy and loads nothing of the old rulebook or of `catalog/rules/`; word-types runs in its own. The resolution keeps both sides' intent. Left 4 says what it doesn't assert.
- [x] No person's name, no task id and nothing from private notes in the diff or the five commit messages.

## Findings

### Blocking

None.

### Non-blocking (fixed after `7efdd8742`)

1. R5's `not-a-set` way on for the instance's own node names an operation that refuses. `r5.js:51` says "Take it out of the superset concept (graph remove-from-concept)". `remove-from-concept` starts with `theNode` (`_memberships.js:249-257`), which refuses `made-elsewhere` any node, other than a header, that `changedElsewhere` finds, and `changedElsewhere` reads the node's concepts first (`_elements.js:138-140`): a node the superset concept's class thread reaches is "a concept's superset" by that concept, whatever its labels. A probe gave `{ slug: 'superset', by: 'concept' }` for a plain `ListItem` in the superset concept. So every node this finding is about is refused. Fix: say that no graph operation takes it out, and name the refusal (`graph remove-from-concept`, `made-elsewhere`), as `r6.js`'s `own` text does for its links. CB47 asserts `/graph remove-from-concept/` for the plain member and the set with no address; change both. Fixed: R5's `own` text for `not-a-set` now says no graph operation takes the node out of the superset concept or makes it a set, that `graph remove-from-concept` refuses it (`made-elsewhere`) since the superset concept's class thread reaches it, and that `graph link-set` takes only a set or a superset with an address. CB47 expects that text for the plain member and the refusal for the set with no address, and no "graph link-set puts it".
2. R5's `no-superset` way on sends the owner to `graph delete-concept`, which refuses that concept. `delete-concept.js:127` refuses `no-superset` when the concept has no superset, and its message names `POST /api/normalize/skeleton` as what makes one. The way on (`r5.js:38`) says "no graph operation gives an existing concept one", which is true of the graph operations and leaves out the route the refusal itself gives, and then says `graph delete-concept` deletes the concept. Fix: say `graph delete-concept` refuses it too (`no-superset`) and name what that refusal names. CB47 looks for `/graph create-concept/` and `/no-superset/` only. Fixed: the text now says `graph delete-concept` refuses it too (`no-superset`), that the refusal names `POST /api/normalize/skeleton`, which makes a concept its superset, and that `graph create-concept` makes a concept with its superset; it no longer says `delete-concept` deletes it. CB47 expects the refusal and the route, and no "deletes one".
3. The firmware way on for `superset-not-in-superset-concept` is written for the nine and given to any of firmware's nodes. `wayOf` asks `isFirmwareNode` and nothing else. A probe put list's superset, one of the 32 the install does put in the superset concept, outside it: its way on says a reinstall "doesn't put it there today" and that v1.0.0 "leaves nine of firmware's own supersets out of it". For that node neither is known, and the count is a fact about one firmware version held in a rule's text. Fix: make the text true of any firmware superset. Say that a reinstall makes the memberships the install makes, and that a fresh install of v1.0.0 leaves some of firmware's supersets out, with the ledger row's id for which. Keep the count in the ADR and the ledger. Fixed: the firmware text says `graph add-to-concept` refuses (`made-elsewhere`), that installing the firmware again makes the memberships the install makes, and that a fresh install of v1.0.0 leaves some of firmware's supersets out, naming ledger row `2026-12-08-install-leaves-supersets-outside-sigma`, for which the way on is a change to the install. No count and no "doesn't put it there". The count stays in the ADR and the ledger row; Decision 4 says why. CB47 expects the new text and refuses "nine"; CB50 still holds the install's way on.
4. Cases the suite lacks, each a surviving mutation.
   - `_thread.js:58` and `:82`: the bound of 12 on "instance of κ" and "instance of σ" isn't held. `inst` at 13 passes (T1) and `instancesOf.match` at 11 passes (T17). CB44 and CB46 pin the bound for `hasInstance` and `isSet` only. A probe shows what the code does: a header 13 sets below κ's superset, with an element, is R3's `not-a-concept`, and R5 doesn't list it as an instance of κ. Add that header at 12 and at 13 to CB44 and CB45.
   - `_thread.js:119`: `count(a)` for `count(DISTINCT a)` passes (T9). CB48's unkeyed nodes each match their kind once. Add an unkeyed node that starts two `HAS_ELEMENT` links.
   - `_thread.js:137`: the judging read without its tag and change-entry filter passes (T12). Add a tag with `TapestryNode` on a judged node's key to CB48, expecting no `key-shared`. Story 60's review asked the same of `_keys.js`.
   - `r5.js:107`: `isSuperset` for `isSet` in part (c) passes (B6), since CB45's one case is a node that is neither. Add a set below a superset that is an element of σ's superset, expecting nothing.
   - `r6.js:62`: the sizes read without `DISTINCT` passes (S6). It changes no answer, and it ends AC9 on every installed brain: word's superset is above the other supersets, so each is reached twice, the sums pass the counts and R6 reads from the links for good. CB52's graph is a tree. Put a set under two parents in `healthy()`. Fixed, `_thread.js` unchanged: CB44 adds a header with two supersets 12 and 13 sets below κ's superset, which is R5's `many-supersets` at 12 and R3's `not-a-concept` at 13, with R5 silent (and the 13th set R6's); CB48 gives the unkeyed node `numbered` a second `HAS_ELEMENT` link, and puts a tag with `TapestryNode` on the placeholder's key, which stays judged and found with no `key-shared`; CB45 adds a set below a concept's superset that is an element of σ's superset, which holds; CB52's `healthy()` puts its lowest set under two parents, and `readFrom` still gives `sets`. T1, T17, T9, T12, B6 and S6, made again, each fail the suite.
5. Decision 4's order isn't held for the case it is argued from, and for that case the text leaves out an operation that works. With the set branch moved above `theirs`, `r5.js` (B16) and `r6.js` (S16) pass: no case has another author's node with a set's label and an address. And `graph link-set` has no refusal for another author's set (`_sets.js` `requireEnds` asks only that each end is a set or superset with an address); it adds this instance's link and leaves the node as written, which is how such a node becomes a set. The order itself is right for firmware's nodes and for R3. For `not-a-set` on another author's set, either keep the order and say in Decision 4 that `graph link-set` would take it and why the way on doesn't send the owner there, or give that node the set's text. Add the case to CB47 for both rules either way. Fixed by moving the set branch: `requireEnds` has no not-own refusal, and `graph link-set` adds this instance's link and leaves the node as written, so in `r5.js` and `r6.js` the set's way on now comes before another author's, and its text adds that for another author's node link-set adds this instance's link and leaves the node as its author wrote it. Firmware's own stays first, and R3's order is unchanged. Decision 4 gives both orders and why, AC7 and the test plan follow it, and `check-brain.js`'s description lists the ways on in that order. CB47 adds another author's set with an address for R5 and for R6, each expecting the set's text; B16 and S16 (the old order) fail it.
6. Places where the text and the code or the numbers part.
   - ADR Consequences gives the 12 for R6 and R5 (c) and not for R3. An element 13 sets down is no instance, so R3 holds where the engine finds; a header 13 below κ's superset is a finding where the engine holds (finding 4). Add both.
   - Decision 5 and Measured give the cost with a finding as one walk of the element links a page, at 604,298 links. Say what keeps R6 there: a finding stays until its links go, and `r6.js`'s `own` and `theirs` ways on say no operation takes them out; a tag's or change entry's link and a set 13 deep do the same. Say also that the walk looks at its clock between reads, so one such read runs to its end however long.
   - Measured's table adds to 21,960 hits of the check's 23,671. The sizes are read twice, for the page and for the count, which gives 23,617. Say so under the table.
   - AC7 lists the ways on as firmware's, then a header, superset or set, then another author's; Decision 4 and the code put another author's second. Fixed: Consequences give R3's bound both ways (an element 13 down is no instance, so R3 holds where the engine finds; a header 13 below κ's superset is no instance of κ, so R3 finds where the engine holds and R5 doesn't list it). Decision 5 and Consequences say a finding keeps R6 on the links, page and count, on every check, until its links go, which R6's ways on say no operation does for the instance's own node or another author's; that a tag's or change entry's link and a set 13 deep do the same; and that the walk checks its clock only between reads. Under Measured's table: each read counted once it adds to 21,960; the sizes read again for the count make 23,617; the three `present` reads (18 each) make the 23,671. AC7 now gives Decision 4's two orders.

### Left

1. Cost. The reviewer measured nothing. Measured's counts agree with the design's: 41 + 82 + 43 items on a fresh install is 166, and 42 + 84 + 45 on the large graph is 171, 46 for R6 with the one node added. The large graph has few sets. `FROM_SETS`, the sums read and `instancesOf` each expand `IS_A_SUPERSET_OF*0..12` down before `DISTINCT`, and whether Neo4j prunes that on a graph where many sets have several parents wasn't measured.
2. A link from a tag or a change entry counts toward `isSet`, `hasInstance` and "an ι link ends here", though such a node is never listed. The check of a fresh install against the engine left those nodes and `HAS_TAG` out. No install writes a class-thread link from one.
3. A key with no node at judging time is counted as judged, as in R1.
4. CB13's fresh process swallows each rule's errors and asserts what loaded, not that R3, R5 and R6 got past `canRun` on story 60's toy, which has no κ or σ. The text check over the folder is what holds a literal require of the old rulebook in the three new files.
5. Three surviving mutations change no answer: S5 (`>=` for `===` in `readFrom`: with `DISTINCT` the sums never pass the counts), S11 (`FROM_SETS` without `DISTINCT`: the page returns distinct keys and the count is distinct), I1 (R5 and R6 swapped in `BUILT`, an object read by name).
6. `_thread.js` and R1 each hold a class-thread fragment and a `whoOf`, as Decision 1 says.

Left 1 to 6 are left as they are.

### Harness friction

1. As in the reviews of stories 59 and 60, the suite's toys can't be required, so the probes rebuilt `kernel16` in a scratch file.

## Mutations

Killed (53): T2 to T8, T10, T11, T13 to T16, T18, T19 in `_thread.js`; A1 to A7 in `r3.js`; B1 to B5, B7 to B15 in `r5.js`; S1 to S4, S7 to S10, S12 to S15, S17 to S19 in `r6.js`; C1, C2 in `check-brain.js`.

Survived (11): T1, T17, T9, T12, B6, S6 (finding 4); B16, S16 (finding 5); S5, S11, I1 (Left 5).

After the fixes, made again by the builder: T1 (`inst` at 13), T17 (`instancesOf` at 11), T9 (`count(a)`), T12 (the judging read without its tag filter), B6 (`isSuperset` for `isSet`), S6 (the sizes without `DISTINCT`), B16 and S16 (another author's before the set) are killed. S5, S11 and I1 are left, since they change no answer.

## Verdict

**PASS WITH FIXES**

Findings 1 to 3 before the pull request: three texts. Findings 4 and 5 are tests and two reordered branches. Finding 6 is text.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, the six findings fixed as above. They haven't been read by a second reviewer, and the pull request's CI is still to come.
