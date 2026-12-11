# Review: Story 76, `graph link-set` names the concepts a link brings nodes into

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging..f15f2e949` (the story's two commits, `c768ab3dd` and `f15f2e949`).

## Quality gates

- [ ] `npm test` and `node test/operations.test.js`, the whole of it: not run here. A full run is left to the developer after this review.
- [x] `test/operations/graph/link-set.test.js`: 31 passed, 0 failed.
- [x] `test/operations/help-matches-answers.test.js`: 7 passed. `test/operations/catalog-counts.test.js`: 15 passed.
- [x] The suites of the other callers of `conceptsReaching`, each run alone: `create-set` 35, `delete-set` 31, `move-element` 44, `describe-concept` 21, `describe-node` 18, `enumerate` 31. `unlink-set`, which shares `_sets.js`: 21. All passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] `~/.tapestry` doesn't exist after any run. `git status` in the worktree was empty before this file, and again after the last mutation.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0072 (Question 4, Context 8 and 9, the build list, Consequences), ADR 0028 Decision 9, story 28's open question 3, `link-set.js` whole, `conceptsReaching` and each of its callers, `conceptsOf` in `_walk.js`, `describe` in `_sets.js`, the inputs of `graph list-misfits` and `graph add-to-concept`, add-to-concept's steps 6 to 8, the command line's flag parsing (`src/operations/cli.js`, `clients/cli/src/flags.js`), the seed and the suite.
- [x] 87 mutation runs, one at a time, in the worktree: the file edited, the suites run, the file put back with `git checkout`. Section Mutations lists them.
- [x] Four probes outside the suite, on a copy of `HEAD` in a scratch folder (`git archive`), through the harness over the suite's seed with one change each:
  - **A header with a `tapestryValue`, and one whose `tapestryValue` is empty.** pet's header given `tapestryValue: 'Zed'` is named `Zed`, so `tapestryValue` wins over `name`. household's header given `tapestryValue: ''` is answered `name: null`, and the note names it by key alone, though its `name` is `household`. `conceptsOf` reads a header the same way.
  - **Two concepts with one name.** mammal's header renamed `pet`: Pet goats under Farm animals names both, each `"pet" (key)` in the note, in tapestryKey order, then livestock with a null name.
  - **What the note's command answers.** After Pet dogs under Pets, `graph list-misfits` with pet's key answers 409 `no-schema`: the seed's pet has no schema node. See small things.
  - **A header labelled ListHeader and not ConceptHeader.** Named as any other.
- [ ] No live instance. Nothing here ran against Neo4j, so the walk's Cypher was run only by the suite's Cypher engine.

## Spec and ADR adherence

- [x] **AC1, the answer names the new concepts.** `newConcepts` reads the concepts reaching `set`, then those reaching `parent`, and keeps the second less the first, as `{ concept, name }`. Pet dogs under Pets answers `[{ concept: <pet's key>, name: 'pet' }]` (LS24). The wrong end read, the filter inverted or dropped, the name dropped, an extra key, the sort removed, reversed, by key only, and a null name first were each killed (N01 to N10, N12, N18, N20, N22 to N24). The sort is `conceptsOf`'s, term for term. Two things the criterion says have no test: the name's source and the tie-break (findings 2 and 3).
- [x] **AC2, the note.** For one concept it reads: every node below the set, named by name and key, is now an instance of the concept, named the same way, and must fit that concept's schema too; `graph list-misfits --concept <key>` lists the nodes that don't fit; `graph add-to-concept` gives a node the section it lacks. For several it lists each and says to give each concept's key as `--concept`. Both commands exist. `concept` is a real input of `graph list-misfits`, and the command line takes an input as `--name value`. add-to-concept does what the note says: a node already in the concept with no section for it gets the section and no new link (its step 8). Null for none (LS25, LS26). The text itself is held by a few words (finding 1).
- [x] **AC3, a link that brings none.** Two sets of one concept, a set under its own concept's superset, both repeats and a raced repeat answer `[]` and null (LS25, LS26). A concept that reached `set` by another path isn't named (LS28). `set`'s own concept is never named: the walk from `set` starts at `set` itself, so a superset's own header is in the list taken away, and a parent that the set's own concept reaches is below the set, which is a cycle. A repeat that answered what it read, on either path, was killed (A01, A02, A06, A08, A09).
- [x] **AC4, how it is read.** Both reads are `conceptsReaching`, before the MERGE, after the repeat check. No statement of the write names an element link, a tag or a schema link (LS31; N14, N16, N17 killed). The read moved after the MERGE was killed (A05). `conceptsReaching` gains `name` and still answers `concept` and `uuid`; the other callers' suites pass unchanged, and `uuid` dropped is killed by create-set's (E09). LS31 has two gaps (finding 4).
- [x] **AC5, refusals are unchanged.** `cycle`, `firmware-prunes` and `not-a-set` are answered with no `concepts` and no `note` (LS29; A13 killed). LS5 to LS13 and LS20 to LS23 pass as they did. Nothing in the diff refuses for a schema.
- [x] **AC6, the help.** The description no longer says "makes the one concept a kind of the other". It says the link claims that every instance of the one concept is an instance of the other, and that each must then fit both concepts' schemas, which is the spec's sentence. The result declares `concepts` and `note`, both required, `name` and `note` nullable, and five answers fit it under Ajv (S01 to S07, D01 to D04, D06, D07 killed). The catalog's row gives the new answer and says link-set refuses nothing for schemas. Some of the description's sentences have no test (finding 5).
- [x] **No example concept.** The new cases use the seed's own `pet`, `pet-dog`, `pet-goat`, `pet-bird` and `livestock`. No test names firmware's `dog` (ADR 0072 Question 1).
- [x] **The race with another writer.** The two reads run before the MERGE, so before this write holds either end's lock (ADR 0028 Decision 9). See Left 1.
- [x] **Protected paths.** `git diff --stat origin/staging..HEAD` over `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js` is empty. The rule 7 sentence the ADR's build list names is recorded in the story as left out, with the reason.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or the two commit messages.
- [x] **The epic's list.** Line 76 says what the story does and names the ADR. The list goes from 73 to 76; 74 and 75 aren't on this branch.

## Findings

### Blocking

None.

### Non-blocking

1. **Medium. The note is held by a few words, so most of what AC2 asks of it has no test.** LS24 asks the note for pet's key, the string `pet` (which the key's own text or the set's name would satisfy), the set by name or key, `instance`, `schema` and `graph list-misfits`. LS27 asks the several-concept note only for the three keys. Thirteen changes to the text survive:
   - `graph add-to-concept` replaced by `graph update-node`, or the clause removed (T12, T13). AC2 names add-to-concept.
   - `--concept` written `--key`, in either form (T05, T06), and `--concept` given the concept's name in place of its key (T19). AC2 says list-misfits is named on each concept "by its key".
   - In the several-concept form, `graph list-misfits` replaced by `graph list-elements` (T04). No test reads that form for the command.
   - The must-fit sentence removed, or written without "schema" (T15, T21): the closing "link-set checked no schema" still satisfies `/schema/`.
   - The set named by key alone or by name alone (T09, T10), the one-concept and several-concept wordings swapped (T18), and a single concept written " and "pet" (…)" (T20).
   - The closing sentence removed (T16).

   Fix: LS24 compares the whole note with the sentence expected for one concept, built in the test from the set's name and key and pet's name and key. LS27 does the same for three concepts, the one with no name given by its key alone. A comparison of the whole text in each kills all thirteen.

2. **Medium. Nothing tests where a concept's name comes from.** AC1 says `name` is the header's `tapestryValue`, else its `name`, or null. Every header in the seed has `name` and no `tapestryValue`. The Cypher reading `h.name` alone survives (E01), as does `coalesce(h.name, h.tapestryValue)` (E03). In `conceptsReaching`, the name passed through unchecked survives (E04), and so does an empty name kept as `''` (E08). The probe shows the code is right today.

   Fix: in `linkSetGraph()`, one new concept's header gets a `tapestryValue` that differs from its `name`, and another an empty `name`. A link under each asserts the first is named by its `tapestryValue` and the second has `name: null`.

3. **Low. Two concepts with one name have no test.** The sort's last term, by tapestryKey, removed survives (N11). `conceptsReaching` made to drop a second concept with a name already seen survives every suite that calls it (E10), and that change would lose a concept from link-set's answer. Names compared without case survive too (N25): every name in the seed is lower case.

   Fix: the seed gains two concepts with one name whose supersets are above one set, and a concept whose name starts with a capital. A link under that set asserts both same-named concepts are answered, in tapestryKey order, and that the capitalised name sorts as `conceptsOf` sorts it, before the lower-case ones.

4. **Low. LS31 is tied to the walk's text and still misses a walk down.** It finds the two walks with a regular expression over the Cypher, down to the variable `s` and the parameter `$key`. The same walk with the superset named `sup` fails LS31 and nothing else (X01), so a rewrite that changes no behaviour breaks it. A read added to `newConcepts` that walks down the class thread from `set` and counts the sets below it survives (N15): the test looks for three relationship types by name and no other. The walk done through `tx.run` survives as well (A10).

   Fix: LS31 keeps its three-type check and loosens the match to two `tx.read` statements that return `AS concept` and whose only relationship patterns point up (`<-[`), one for each end. It also pins the number of statements in the transaction for this link, with a message saying a new read has to be accounted for there. The fake's log could record a read's parameters, as it does for `tx.run`, so the test can say which key each walk starts from.

5. **Low. Five sentences of the help have no test.** Each survives: `graph add-to-concept` replaced by `graph update-node` in the description (D05); "by name and then tapestryKey" changed to "by tapestryKey" (D08); the result's description without `concepts` and `note` (D09); "a repeat brings none" removed (D10); "it reads no schema and nothing below `set`" removed (D11). The test plan's AC6 row says `help-matches-answers` holds that the help names `concepts` by its key. In these runs it caught only the entry's shape (D06, by HM2); the description calling the list `threads` was caught by LS30 alone (D07).

   Fix: LS30 also asks the description for `graph add-to-concept`, "a repeat brings none", "by name and then tapestryKey" and "reads no schema", and the result's description for `` `concepts` `` and `` `note` ``. The test plan's row says which suite holds what.

6. **Small things.**
   - **"Every node below" is wider than what becomes an instance.** The nodes below a set include the sets under it, and `graph list-misfits` judges a concept's elements, the nodes its class thread ends at. The note and the description use the spec's own phrase, so this is for whoever owns the wording. If it changes: "Every element of `<set>`, and of the sets below it, is now an instance of …".
   - **A concept with no schema.** The note says the nodes "must fit that concept's schema" and names list-misfits, which refuses `no-schema` for a concept that has none (the third probe). link-set reads no schema by design, so it can't know. The refusal says what is missing, so an agent isn't stranded. A clause such as "once it has one" would cover it; so would leaving it.
   - **The story's Background** says the other callers of `conceptsReaching` each take only `concept` from its rows. create-set's `threadsOf` takes `uuid` as well, and `_enumerations.js` hands the rows whole to its refusal's message. Neither reads `name`, so the claim that they answer as before holds.
   - **A refusal after the MERGE.** The re-check's `cycle` refusal given `concepts` survives (A12): the fake reaches that refusal through the guard, before `apply`. `firmware-prunes`, which is thrown after the MERGE, is covered (A13).
   - The story's `**Status:**` is `In Progress` and its six criteria are unticked. Both change on this PASS.

### Left

1. **The reads are outside the locks.** The MERGE takes write locks on `set` and `parent`; the two walks run before it, and they read ancestors that this write never locks. A link that another writer commits between the reads and the MERGE can leave this answer one concept short (a link above `parent`) or naming a concept the other link also brought (a link onto `set`). The other writer's own answer names what its link brought, and `graph list-misfits` is asked per concept, so nothing is lost for good. Reading after the MERGE can't tell old from new without leaving the new link out of the walk (A05 shows the plain move answers nothing). The story's test plan records the case as unreachable by the fake. No change asked.
2. **An empty `tapestryValue` hides a header's `name`** (the first probe). `conceptsOf` does the same, and AC1 asks for the name "as `conceptsOf` reads it". If that reading changes, it changes in both.
3. **`DISTINCT` and the order of the two reads.** `DISTINCT` removed from the walk survives (E11): the loop under it drops a repeated key, so the rows are the same. The concepts read after the first firmware-prunes read survives (A11): both are reads before the MERGE. Neither changes an answer.

## Mutations

Ids: N in `newConcepts`; T in `noteOf` and the note's argument; A in `apply`; S in the declared result; D in the description; E in `conceptsReaching` (`_elements.js`); X an equivalent rewrite. Every run ran `test/operations/graph/link-set.test.js`. S and D also ran `help-matches-answers`. E04, E09, E10, E11 and X01 also ran the six suites of the other callers.

87 runs: 86 mutants, 56 killed and 30 survived, and one equivalent rewrite (X01) that the suite rejects.

Killed (56): N01 to N10, N12, N14, N16 to N18, N20, N22 to N24; T01 to T03, T07, T08, T11, T14, T17, T22; A01 to A09, A13; S01 to S07; D01 to D04, D06, D07; E02, E05 to E07, E09.

What the killed ones were:
- N: the list to take away read from `parent`, the candidates read from `set`; the filter inverted, removed, fed names in place of keys, fed an empty list, fed only the first concept reaching `set`; the name always null, falling back to the key, an entry that keeps `uuid`; the sort removed, by key only, names descending, a null name first, no null-last term, the comparison inverted; a count of the elements below `set`, a read of the parent concept's schema, a third walk up.
- T: `''` for no concepts, no early return for none; `graph list-elements` in the one-concept note; concepts named by name only, and by key only; the note naming the parent; "element" for "instance"; the last concept dropped from the list, and only the first kept.
- A: a repeat without `concepts`, without `note`, with a note; the linked answer with no concepts, with a null note; the read after the MERGE; a raced repeat answering what it read; the two ends swapped; the read before the repeat check with a repeat answering it; `firmware-prunes` carrying `concepts`.
- S: `note` or `concepts` not required; `name` or `note` not nullable; the entry not requiring `name`; `concepts` declared an object; `concept` declared a number.
- D: "a kind of the other" put back; the both-schemas clause dropped; "refuses nothing for schemas" dropped; `graph list-elements` for `graph list-misfits`; a third key in the entry's shape (by `help-matches-answers`); the list called `threads`.
- E: the name read from `tapestryValue` alone, always null, the key, falling back to the key in Cypher; `uuid` dropped from the rows (by create-set's suite).

Survived (30):

| Id | The change | Where it goes |
|---|---|---|
| T04 | several concepts: the note names `graph list-elements` | finding 1 |
| T05, T06 | `--key` for `--concept`, one concept and several | finding 1 |
| T09, T10 | the set named by key alone, by name alone | finding 1 |
| T12, T13 | `graph update-node` for `graph add-to-concept`; the clause removed | finding 1 |
| T15, T21 | the must-fit clause without "schema"; the sentence removed | finding 1 |
| T16 | "link-set checked no schema." removed | finding 1 |
| T18 | the one-concept and several-concept wordings swapped | finding 1 |
| T19 | `--concept` given the concept's name | finding 1 |
| T20 | one concept written through the several-concept join | finding 1 |
| E01, E03 | the name from `h.name` alone; `h.name` before `h.tapestryValue` | finding 2 |
| E04, E08 | the name passed through unchecked; an empty name kept as `''` | finding 2 |
| N11 | no tie-break by tapestryKey | finding 3 |
| N25 | names compared without case | finding 3 |
| E10 | rows deduplicated by name | finding 3 |
| N15 | a walk down the class thread from `set`, counting the sets below | finding 4 |
| A10 | the walks through `tx.run` | finding 4 |
| D05, D08, D09, D10, D11 | five sentences of the help | finding 5 |
| A12 | the re-check's `cycle` refusal carrying `concepts` | finding 6 |
| A11 | the concepts read after the first firmware-prunes read | equivalent (Left 3) |
| E11 | `DISTINCT` removed from the walk | equivalent (Left 3) |

X01, the walk's superset variable renamed, changes no answer and passes the six other suites. LS31 fails on it (finding 4).

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. Linking pet dog's superset under pet's names pet by key and name, a link inside one concept and a repeat name none, a concept that already reached the set isn't named, and the refusals answer as they did. The write reads the two walks up and nothing of an element, a tag or a schema. The note's two commands and its flag are real, and add-to-concept does what the note says. The description says what the spec asks. The fixes are tests: finding 1 holds the note's text, which AC2 specifies and two whole-text comparisons would cover; finding 2 holds the name's source; findings 3 to 5 tighten the sort, LS31 and the help.

## On PASS

- [ ] Story `**Status:**` flipped to `Done` and its criteria ticked. Left to the developer with the fixes; this review changed no file but itself.

## Fixes

1. **Finding 1, the note held by a few words.** LS24 compares the whole note with the sentence expected for one concept, and LS27 with the one for three, livestock named by its key alone; the test builds each from the set's and the concepts' names and keys. LS32 does the same for five. Commit `8a52afe89`. Kills T04, T05, T06, T09, T10, T12, T13, T15, T16, T18, T19, T20 and T21.
2. **Finding 2, where a name comes from.** The seed gains `prize`, whose header is named `prize` with the `tapestryValue` `rosette`, and `blank`, whose header's name is empty, both above Ribbon winners. LS32 links Pet ponies under Ribbon winners and asserts `rosette` and `name: null`. Commit `8a52afe89`. Kills E01, E03, E04 and E08.
3. **Finding 3, two concepts of one name.** `judge-a` and `judge-b`, both named `judge`, are above Ribbon winners, the second made with the lower key (`swapKeys` in the seed), and `fair` is named `Zoo show`, a capital that sorts first byte-wise and last without case. LS32 asserts `Zoo show`, then both `judge`s with `judge-b` first, then `rosette`, then the null name. Commit `8a52afe89`. Kills N11, N25 and E10.
4. **Finding 4, LS31.** The fake graph's log gives each read in a transaction its string parameters and each relationship pattern of the whole statement with the way it points (`readShape` in `test/helpers/graphFake.js`). LS31 finds the two walks as the `tx.read` statements that answer `AS concept` and whose every pattern points up, one starting from `set`'s key and one from `parent`'s; asserts that no read starting from `set` points down or both ways; and pins the transaction at 21 statements, with a message saying a new read or write has to be accounted for there. Commit `8a52afe89`. Kills N15 and A10, and passes X01.
5. **Finding 5, the help's sentences.** LS30 asks the description for the sentences on the elements of `set` and of the sets below it, the entry's shape and its sort ("by name and then tapestryKey"), `graph list-misfits` on each concept that has a schema, `graph add-to-concept`, "a repeat brings none" and "it reads no schema and nothing below `set`", and the result's description for `concepts` and `note`. The test plan's AC6 row says which suite holds what: LS30 the words, `help-matches-answers` HM1 and HM2 the key and the shape. Commit `8a52afe89`. Kills D05, D08, D09, D10 and D11.
6. **Finding 6, small things.**
   - The note, the description and the result's descriptions say "every element of `set`, and of the sets below it", where they said "every node below `set`", and send `graph list-misfits` only to a concept that has a schema ("If that concept has a schema", "For each of them that has a schema"). The story records both under Deviations. Commit `b9e382266`, its tests in `8a52afe89`.
   - The story's Background says create-set takes `concept` and `uuid`, `_enumerations.js` passes the rows whole to a refusal's message, and the others take only `concept`. Commit `b9e382266`.
   - A12 is left as it was: the fake reaches a `cycle` after the MERGE only through the guard, before `apply`.
   - The story's status is Done and its six criteria are ticked.

The note, as it now reads for one concept and for three:

> Every element of "Pet dogs" (`<key>`), and of the sets below it, is now an instance of "pet" (`<key>`) and must fit its schema too. If that concept has a schema, graph list-misfits --concept `<pet's key>` lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.

> Every element of "Pet goats" (`<key>`), and of the sets below it, is now an instance of "mammal" (`<key>`), "pet" (`<key>`) and `<livestock's key>` and must fit each one's schema too. For each of them that has a schema, graph list-misfits --concept <its key> lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.

**Mutations, rerun.** The 27 survivors the fixes target, written again against the reworded note and help, on a fresh `git archive` of `b9e382266` in a scratch folder, one at a time: all 27 killed (T04, T05, T06, T09, T10, T12, T13, T15, T16, T18, T19, T20, T21; E01, E03, E04, E08, E10; N11, N15, N25; A10; D05, D08, D09, D10, D11). X01, the walk's superset variable renamed, now passes `link-set` and the six suites of the other callers. A11, A12 and E11 were not rerun: the fixes don't target them.

**Gates.** `link-set` 32 passed; `create-set` 35, `delete-set` 31, `move-element` 44, `describe-concept` 21, `describe-node` 18, `enumerate` 31, `unlink-set` 21; `help-matches-answers` 7; `catalog-counts` 15; `graph-fake` 33; each run alone, 0 failed. `scripts/harness-lint.sh` clean, 0 violations, with the story at Done. The whole of `node test/operations.test.js` was not run. `~/.tapestry` doesn't exist after any run.
