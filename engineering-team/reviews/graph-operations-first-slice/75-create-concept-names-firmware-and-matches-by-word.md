# Review: Story 75, `graph create-concept` names firmware's concepts and matches by word

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...10ae19cbe` (the story's four commits: 93dc310ae, 63e230841, b223a141c, 10ae19cbe).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/create-concept.test.js`: 41 passed, 0 failed. `concepts-agent-through-cli.test.js`: 2 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [ ] `node test/operations.test.js`, the whole of it: not run by the reviewer. The other operations' suites that AC8 names were not run here either; `K.CONCEPT` and `answerOf` are unchanged in the diff, and mutation N47 shows CC40 fails when `K.CONCEPT` gains the field.
- [x] `~/.tapestry/lmdb` doesn't exist after any run, the mutation runs included.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0075, ADR 0072's Questions 2 and 3, and the code the change calls: `headersByKey`, `headerOf`, `readJson`, `isFirmware`, `assistant`, `cleanInputs`, `_search.js`'s `segments` and `STOP_WORDS`, and `conceptNames.js`'s `nameProblem` and `deriveAllNames`.
- [x] 68 mutation runs, one at a time, on the worktree's own files, each put back with `git checkout -- <file>` after its run. `git status` after the last shows no change under `src`, `docs` or `test`. Section Mutations lists them.
- [x] 26 probes outside the suites: `nearMatches` called in a child process over the story's `words` seed with headers added by hand. Findings 2, 3 and 6 and Left 1 to 4 quote them.
- [x] C8's text at `HEAD` and at the merge base, taken from each file and hashed: the same. CC36's literal equals it.
- [x] Hard rules. `git diff --stat origin/staging...HEAD` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `catalog/lifecycle/_seed.js`, `clients`, `graphFake.js` and `pathCypherFake.js` is empty. No person's name, task id, private path or em dash is in the added lines or the four commit messages.
- [ ] Nothing was run against Neo4j by the reviewer, and no Docker. C8w on Neo4j 5.26 was read by eye only (Spec and ADR adherence, AC6). The live check is the coordinator's.

## Spec and ADR adherence

- [x] **AC1, the flag.** `concept.firmware` is `K.isFirmware` of the header's address on both outcomes (`create-concept.js:104`, `:148`), and each entry's is `isFirmware(h.uuid)` (`_concepts.js:679`). Each has killing mutations: C04 to C08 for the concept, N35 and N36 for an entry. CC24 holds the flag on a whole-name match (`sets` lists `set` as `plural-swap`, `firmware: true`).
- [x] **AC2, the note.** The constant at `create-concept.js:21` equals AC2's sentence character for character. It is set only when the concept is firmware's (`:106`). C01, C02 and C03 are each killed.
- [x] **AC3, `shares-word`.** `sharesWord` (`_concepts.js:611`) is Decision 3's test in both directions over both forms of each side. N07 to N10, N13, N15 and N16 are each killed. The asked plural's part has no test (finding 2).
- [x] **AC4, words, case, punctuation, stop words.** `wordsOf` is `segments` (N01 killed by CC33). The stop-word rule is on each name's singular (N02 and N11 killed). Probes: `the testaments` doesn't list a concept `will`/`testaments`; asked `it` with the plural `living wills`, no word read is sent. A name made only of punctuation can't reach this code: `nameProblem` refuses a name with no letter a to z or digit, so every asked name has a word.
- [x] **AC5, order and cap.** The sort is by match, then own-first among `shares-word`, then address (`_concepts.js:682` to `:684`). N33, N34, N37, N39, N40 and N42 are each killed. Three clauses have no test: a whole-name match is never dropped for a word match (finding 1), the order among whole-name matches is unchanged (finding 5, N38), and `moreSimilar` at exactly the limit (finding 5, N41).
- [x] **AC6, a bounded read.** C8 is the base commit's text. C8w is sent after it unless the asked singular is only stop words (N19 killed), with `$words` free of stop words (N20) and holding the asked plural's words (N21, N48). Both key sets go to one `headersByKey` call, the excluded key left out. The limit goes into the text as `${wordCandidates + 1}` after `Number.isInteger(wordCandidates) && wordCandidates >= 1` is checked at `:627`, and no caller passes it from input: `create-concept.js` never names `wordCandidates`. So nothing a caller sends reaches the statement's text.
  - **C8w read against Neo4j 5.26's rules.** For a header with no `names` tag, `t` is null: `toLower(null)` is null, `null CONTAINS w` is null, and a comprehension's `WHERE` drops a null, so the header is tested on `h.name` alone. For a header with no `name`, the same holds for the first term. A header with two `names` tags gives two rows, and `RETURN DISTINCT` makes them one (the probe with two tags lists `bird cage` from neither: `headerOf` reads the first tag, as it always has). `ORDER BY own DESC, key` names two returned columns, which `DISTINCT` requires. With `$ta` null, `h.pubkey = null` is null and `coalesce` makes it false. I found nothing Neo4j would refuse; `EXPLAIN` is the live check's step 4.
  - **Is the narrowing a superset?** Yes, for names on the node or in the `names` tag. Any match needs a word that is no stop word and is in both an asked form and a concept's form; that word is one of `$words`, and a word is a substring of the lowercased name it was cut from. Apostrophes, digits, full stops and accents don't break this: `dog's`, `3d` and `v1.0` are each one segment and one substring. Probes: `éclair shop` lists `Éclair`; `İstanbul map` lists `İstanbul` on the fake. Java's and JavaScript's lowercasing agree on that letter under a root locale; ADR 0075's Consequences already names the letters where they may differ. Two cases fall outside, both C8's limits too (Left 1).
- [x] **AC7, the declaration, and it reaches agents.** The enum, both `firmware` properties, the description, `note`'s and `moreSimilar`'s words, /docs and the catalog row each have a killing mutation (N43, N44, C09 to C13, D01). `graph search` does take `kind: concept`, as `moreSimilar`'s description says. X4 reads the match, the flag and the note through the real CLI. Its check that the CLI needed no change is weak (finding 7).
- [x] **AC8, nothing else changes.** `K.CONCEPT` is untouched and N47 is killed. The create path's writes are not in the diff.
- [x] **ADR 0072, Questions 2 and 3.** Option C's flag and fourth match, sorted after the three, and option D's note are what was built. The run of words is wider than 0072's sentence, and ADR 0075's open question 2 puts that to the decider.

## Findings

### Blocking

1. **No test holds that a whole-name match is kept when the word read leaves it out.** Mutation N31 takes C8's rows out of the keys read (`_concepts.js:664`, `[...rows, ...wordRows.slice(0, wordCandidates)]` made `[...wordRows.slice(0, wordCandidates)]`). Both suites pass: 41 and 2. In every case the suites hold, each whole-name match also holds an asked word's letters, so C8w offers it as well. CC37's `wordCandidates: 2` keeps `bird` and `bird bath`, the two own candidates, so the `same-name` `bird` arrives through C8w there too. AC5's "a whole-name match is never dropped for a word match" and AC6's "no word candidate takes a whole-name match's place in what is read" are the story's guard against the change it makes to this read, and a later merge of the two statements into one, which ADR 0075's Consequences foresees, could drop it unseen.

   The code is right today. The probe with 201 of the instance's own headers named `carpet 0` to `carpet 200`, their keys sorted first, and an own `pet`/`pets`: asked `pets`, the answer lists `pet` as `plural-swap` with 201 keys read.

   Fix: two assertions. In CC37's child, call `nearMatches` for `bird` with `wordCandidates: 1`: the one candidate is whichever own header sorts first by key, so seed an own header whose key sorts before `bird`'s and whose name holds `bird` (or fix the keys), and expect the `same-name` `bird` listed all the same. And ask `of` in the `WORDS` run: no word read is sent for it, and the other author's header named `of` is listed as `same-slug`.

### Non-blocking

2. **The asked plural's words are matched in code, and no test says so.** N14 makes `theirs` the asked singular alone (`_concepts.js:614`) and survives. The test plan lists the case under Edge cases, unticked (`test-plan.md:74`). CC36 checks that `$words` has the plural's words (N21, N48 killed), which is the query's half only. The probe shows the code's half works: asked `vendre thing` with the plural `sale things`, the answer lists `sale` as `shares-word`. Fix: one request in the `WORDS` run with a `plural` that shares no word with its `name`, and the entry it must list.

3. **With more than 200 of the instance's own headers holding an asked word's letters, the instance's own whole-word match can go unread.** C8w's limit counts headers that hold the letters, before code confirms the word, and among the instance's own the order is by key (`_concepts.js:659`). Probe: 201 own headers named `carpet 0` to `carpet 200` with keys that sort first, and an own concept `pet`/`pets`. Asked `pet dog`, `similar` is empty and `moreSimilar` is true. ADR 0075's "Why the instance's own come first" covers other authors' headers crowding firmware's out; it doesn't cover the instance's own doing so. Short words make it likelier: `set` is in `asset`, `dataset` and `settings`, and `art` in `party` and `article`. An instance bootstrapped from a person's files may hold thousands of its own concepts. The answer says `moreSimilar`, so the agent is told to search; that is why this doesn't block.

   Fix, either of two. Order the instance's own by the length of the name before the key (`ORDER BY own DESC, size(coalesce(h.name, '')), key`): a concept that is the word itself has the shortest name that can hold it. Or say in ADR 0075's Decision 5 and in `moreSimilar`'s description that the limit can cut the instance's own too. The first needs `size` over a column in the fake's `ORDER BY`, which I didn't check.

4. **Each create now reads up to 700 headers with their JSON, and the scan evaluates more than it needs.** Three costs, none measured here:
   - `headersByKey` returns each candidate's `json` tag (`_concepts.js:498`, `HEADER_TAGS`), and `headerOf` parses it or reads it from LMDB (`:458`). Before this story the call read the whole-name matches, a handful. Now it reads up to 200 word candidates on any create whose name holds a common run of letters, inside the write's transaction and under the concept lock. The word match uses the names and the slug only.
   - C8w's comprehension lowercases `h.name`, `t.value` and `t.value1` once for each word (`:657`). A name of 200 characters can give about 100 words for each form. Lowercasing once in the `WITH` (`WITH h, toLower(h.name) AS n, toLower(t.value) AS v, toLower(t.value1) AS v1`) does the same work once for each row.
   - Two full scans of the headers where one would do. ADR 0075's Consequences says so and leaves it to a measurement.

   Fix: record the live check's numbers beside the base commit's in the ADR, as the test plan's step 5 asks. If they are high, the first two are small changes; the first needs a variant of `headersByKey` without `json`, with the slug read from its tag.

5. **Nine more surviving mutations are behaviour the story or ADR states and no test holds.**
   - N24, N25, N46: C8w's three terms. In the seed every header's `name` equals its `names` tag's first value, so dropping the `h.name` term, dropping the `t.value` term, or reading `h.name` without `toLower` changes nothing. CC36's header with no name shows only that the read doesn't throw. Seed one header with a name and no `names` tag, and one whose `name` is capitalised, and expect each listed by word.
   - N29: C8w over `ConceptHeader` alone. No word match in the seed is a header with the `ListHeader` label only.
   - N28: `DISTINCT`. Without it a header with two `names` tags that both hold the letters takes two of the 201 rows.
   - N06: a form equal to an asked form is held in it (Decision 3, "A form equal to an asked form"). No test has a concept whose plural equals the asked plural while its singular differs.
   - N38: own-first applied within every match. AC5 and Decision 6 say the order of the whole-name matches among themselves doesn't change; CC39 has one whole-name match.
   - N41: `moreSimilar` when the word read returns exactly `wordCandidates` rows. CC37 has more than three candidates for a limit of two.
   - N04: `heldIn`'s own stop-word test. `sharesWord` tests each name's singular first, so this one matters only for a plural made of stop words, which no test has.

6. **`case and punctuation don't count` says more than `segments` does.** The description (`create-concept.js:42`) says any punctuation ends a word. Unicode's rules keep an apostrophe or a full stop between letters, and an underscore, inside the word. Probes over a seed with `dog`: `dog's bed`, `dog.house` and `pet_dog` each list nothing, while `cat/dog` lists both `cat` and `dog`. ADR 0075's Context 6 names the underscore; the description and AC4 name only the hyphen. Fix: in the description, "a space, a hyphen or a slash ends a word; an apostrophe, a full stop between letters or an underscore doesn't".

7. **X4's check that the CLI needed no change proves little.** It greps `clients/cli/bin` and `clients/cli/src` for `shares-word` and `FIRMWARE_NOTE` (`concepts-agent-through-cli.test.js:164`). `FIRMWARE_NOTE` is a constant's name in the server's code and would never be in the CLI; a CLI that special-cased the answer would name `firmware` or quote the note. The stronger evidence is that `git diff --stat origin/staging...HEAD -- clients` is empty, which the review can see and the test can't. Fix: grep for the note's first sentence and for `similar` in place of the constant's name, or drop the grep's claim from the test's title.

8. **Small things.**
   - The test plan's five edge cases are unticked (`test-plan.md:74` to `:78`). Two are held: the header with no name (CC36's child) and the concept never in its own `similar` (CC38; C14 and C15 killed). The empty `names` value passes in a probe and has no test. The asked plural is finding 2. "No assistant key" can't be reached through the operation, which throws before it reads (`create-concept.js`, after the lock); say so and strike it.
   - `wordCandidates` has no upper bound. `1e21` is an integer to `Number.isInteger` and goes into the text as `LIMIT 1e+21`, which no engine reads as an integer. No caller passes one. `Number.isSafeInteger` closes it.
   - C16 (the concept is firmware's only when `similar` isn't empty) and C17 (the description without "Each entry, and `concept`, has `firmware`") survive. CC40 looks for the word `firmware` anywhere in the description; look for the sentence.
   - The asked plural is a guess when none is given, the name with an s, and the guess is matched by word. Probe: asked `new`, an own `news feed` is listed as `shares-word` through `news`. ADR 0075's Decision 3 gives "a guessed plural would add matches neither side wrote" as its reason for not using `formsOf`; this is the same effect by another door. It is noise at the end of the list. A sentence in Decision 3 is enough.

### Left

1. Two cases the narrowing misses, both C8's limits before this story. A header whose names are only in its JSON is offered by neither statement (probe: an own header with `oNames` `ferret` and no name or tag; asked `pet ferret`, nothing). ADR 0075's Context 3 and Consequences say so. A header whose `names` tag holds the singular alone, with the plural only in its JSON, isn't found through that plural by either statement (probe: `hound` with the JSON plural `hounds`; asked `pet hounds`, nothing, and asked `hounds`, no `plural-swap` either). The ADR's sentence could name this second case.
2. A header whose `name` is a number makes C8 throw on the fake (`toLower() of something that is not a string`), so every create fails before C8w is reached. C8w has the same term. That is C8's and older than this story; what Neo4j does there wasn't checked.
3. A possessive doesn't list its noun: asked `dog's bed`, `dog` isn't listed. That follows from whole words by Unicode's rules and from "no stemming" in Out of scope.
4. With the assistant's key reader forced to null in a probe, entries answered `own: false` beside `firmware: true`, since the firmware module reads the key by its own path. The operation can't get there.
5. Five survivors change nothing an answer shows, or guard a path a second test already closes: N03 and N05 (`heldIn` refuses a form with no word either way), N12 (no word read is sent for a stop-word name, and C8's rows are whole-name matches), N49 (another author's concept with the asked slug is `same-slug` already, and the instance's own is the one left out), and N31's survival on CC7, which is finding 1.
6. ADR 0075's open question 1 stands: a name at a firmware address the instance has no header for is made, and answers `created` with `firmware: true`. The flag is right; whether to refuse is the owner's call.

## Mutations

Ids: N in `_concepts.js`, C in `create-concept.js`, D in `docs/GRAPH_OPERATIONS_CATALOG.md`. Each ran against `create-concept.test.js` and `concepts-agent-through-cli.test.js`.

68 runs, 51 killed and 17 survived.

| Id | Mutation | Result |
|---|---|---|
| N01 | `wordsOf` splits on a space only | killed, CC33 |
| N02 | `onlyStopWords`: any stop word | killed, CC35, CC36 |
| N03 | `onlyStopWords`: a name with no word isn't one | survived |
| N04 | `heldIn`: a run of stop words counts | survived |
| N05 | `heldIn`: no guard for an empty form | survived |
| N06 | `heldIn`: a form of equal length isn't held | survived |
| N07 | `heldIn`: misses a run at the end | killed, CC24, CC27 to CC29, CC31 to CC33, CC35 |
| N08 | `heldIn`: any order, not side by side | killed, CC27 |
| N09 | `heldIn`: misses a run at the start | killed, CC24, CC27, CC30, CC36 to CC38, X4 |
| N10 | `heldIn`: one word of the run is enough | killed, CC27 |
| N11 | `sharesWord`: a stop-word concept takes part | killed, CC35 |
| N12 | `sharesWord`: a stop-word asked name takes part | survived |
| N13 | `sharesWord`: the concept's plural left out | killed, CC30 |
| N14 | `sharesWord`: the asked plural left out | survived |
| N15 | `sharesWord`: asked-in-concept dropped | killed, CC24, CC28, CC29, CC31, CC36, CC37 |
| N16 | `sharesWord`: concept-in-asked dropped | killed, CC24, CC27, CC29, CC30, CC32, CC33, X4 |
| N17 | the limit check lets 0 through | killed, CC37 |
| N18 | the limit check lets 1.5 through | killed, CC37 |
| N19 | C8w sent for a stop-word name | killed, CC36 |
| N20 | `$words` keeps stop words | killed, CC36 |
| N21 | `$words` without the asked plural's words | killed, CC36 |
| N22 | C8w reads the `slug` tag | killed, CC30 |
| N23 | C8w: no `t.value1` term | killed, CC30 |
| N24 | C8w: no `h.name` term | survived |
| N25 | C8w: no `t.value` term | survived |
| N26 | C8w: `own` always false | killed, CC37 |
| N27 | C8w: `LIMIT ${wordCandidates}` | killed, CC36, CC37 |
| N28 | C8w: no `DISTINCT` | survived |
| N29 | C8w: `ConceptHeader` only | survived |
| N30 | the row over the limit is read too | killed, CC37 |
| N31 | C8's rows dropped from the keys read | survived |
| N32 | the concept itself not left out | killed, CC1, CC38, CC39 |
| N33 | `shares-word` sorts first | killed, CC36, CC37, CC39 |
| N34 | `shares-word` tested before `plural-swap` | killed, CC7, CC19, CC24, CC38 |
| N35 | an entry's `firmware` is `own` | killed, CC24, CC28 |
| N36 | an entry's `firmware` always false | killed, CC24, CC28, X4 |
| N37 | others' first among word matches | killed, CC36, CC39 |
| N38 | own first within every match | survived |
| N39 | no own-first | killed, CC36, CC39 |
| N40 | `moreSimilar` ignores the word read's limit | killed, CC37 |
| N41 | `moreSimilar` at exactly the limit (`>=`) | survived |
| N42 | `moreSimilar` ignores the cap | killed, CC7, CC36, CC39 |
| N43 | `SIMILAR` doesn't require `firmware` | killed, CC40 |
| N44 | the enum out of sort order | killed, CC40 |
| N45 | `WORD_CANDIDATES` is 100 | killed, CC36 |
| N46 | C8w: `h.name` without `toLower` | survived |
| N47 | `K.CONCEPT` gains `firmware` | killed, CC40 |
| N48 | the asked plural's words are the singular's | killed, CC36 |
| N49 | no word match for a concept with the asked slug | survived |
| N50 | C8w: two asked words needed | killed, CC24, CC27, CC30, CC36 to CC38, X4 |
| C01 | the note misnames the refusal | killed, CC25, X4 |
| C02 | the note on every `already-exists` | killed, CC26 |
| C03 | the note on every concept but firmware's | killed, CC25, CC26, X4 |
| C04 | `already-exists`: never firmware | killed, CC23, CC25, X4 |
| C05 | `already-exists`: always firmware | killed, CC23, CC26 |
| C06 | `created`: always firmware | killed, CC23 |
| C07 | `created`: no `firmware` | killed, CC23, CC40 |
| C08 | `already-exists`: no `firmware` | killed, CC23, CC40, X4 |
| C09 | `concept.firmware` not required | killed, CC40 |
| C10 | the result declares `K.CONCEPT` | killed, CC40 |
| C11 | the description without the two examples | killed, CC40 |
| C12 | `note`'s description as it was | killed, CC40 |
| C13 | `moreSimilar`'s description without `graph search` | killed, CC40 |
| C14 | `already-exists`: the concept in its own `similar` | killed, CC38 |
| C15 | `created`: the concept in its own `similar` | killed, CC1, CC38, CC39 |
| C16 | `already-exists`: firmware only when `similar` isn't empty | survived |
| C17 | the description without the flag's sentence | survived |
| D01 | the catalog row without "shares a word" | killed, CC40 |

Survived (17):
- Finding 1 (1): N31.
- Finding 2 (1): N14.
- Finding 5 (9): N04, N06, N24, N25, N28, N29, N38, N41, N46.
- Finding 8 (2): C16, C17.
- Left 5 (4): N03, N05, N12, N49.

## Live check

Run on 2026-12-10 on an instance run from this checkout (`scripts/run-from-checkout.js`, Neo4j 5.26) at commit 10ae19cbe with a clean tree, firmware 1.0.0 put in by `lifecycle seed-firmware` (460 nodes). The calls went through the external CLI as an admin.

1. Before the change, at the base commit: `create-concept --name dog` answered `already-exists` with no `firmware` field, no `note` and an empty `similar`.
2. `create-concept --name "pet dog"`: `created`, `concept.firmware: false`; `similar` is `dog`, `match: shares-word`, `firmware: true`, `own: true`.
3. `create-concept --name dog`: `already-exists`, `concept.firmware: true`, and the note of AC2 word for word; `similar` is `dog-breed` (`shares-word`, `firmware: true`) and `pet-dog` (`shares-word`, `firmware: false`).
4. `create-concept --name "pet dogs"`: `created`; `similar` is `pet-dog` (`plural-swap`) and `dog` (`shares-word`, `firmware: true`).
5. The note's claim: `graph add-property` on firmware's `dog` is refused `firmware-concept`.
6. Neo4j ran the word statement (C8w) as written. With 20,000 list headers added by Cypher, 303 of them by other authors with `dog` in their names, `create-concept --name "pet dog"` answered in 0.82 s cold and 0.25 to 0.35 s after, CLI start included (0.16 s alone). Firmware's `dog` was still listed. `moreSimilar` was true with two entries: the word read met its limit of 201 on the `dog list` headers, all of which code then rejected, since "pet dog" is no run of their words. PROFILE: the whole-name statement (C8, unchanged) made 81,527 database accesses in about 260 ms; C8w 122,041 in about 125 ms.

7. After the fixes, rebased on staging, the run was repeated at c29a376a4 on a fresh instance with firmware 1.0.0. Steps 2 to 4 answered the same, and `create-concept --name word` answered `already-exists` with `concept.firmware: true`, the note, and `word-wrapper` (`shares-word`, `firmware: true`). Neo4j ran the word statement with its new order (own, then the name's length, then key). Over the same 20,000 headers `pet dog` answered in 0.21 to 0.27 s, firmware's `dog` still listed.

Finding 4's cost: the numbers above are the measure it asked for. Finding 3 showed here in another shape: `moreSimilar` true with two entries, the limit met by other authors' headers that code rejects.

## Verdict

**PASS WITH FIXES**

The code does what the eight criteria say, and I found no case where it answers wrongly. Finding 1 blocks the merge and is tests only: the suite passes with C8's rows taken out of the read, so the story's promise about whole-name matches rests on nothing. Finding 2 is one request in the run. Finding 3 is a real limit of the word read, reported through `moreSimilar`; one `ORDER BY` term or one sentence settles it. Finding 4 waits on the live check's numbers. Findings 5 to 8 are tests and sentences.

## On PASS

- [x] Story `**Status:**` flipped to `Done` once finding 1 is fixed and the live check is recorded above. Flipped by the builder with the fixes below; the fixes haven't been read by a second reviewer, and the pull request's CI is still to come.

## Fixes, by the builder

Made by a Claude agent acting as Developer, on the same branch, after the review and the live check. Four commits: `d984df313` (the failing tests: CC36, CC37 and CC43 failed on the code before the fix; CC41, CC42 and CC44 passed there, holding what was already right), `b4449be20` (the code, the descriptions, ADR 0075, the story and the test plan), `3c6a1f32f` (CC45, for a survivor of the first rerun), and the commit that adds this section, flips the story to Done and ticks its criteria.

1. **A whole-name match kept when the word read leaves it out.** CC41 calls `nearMatches` for `bird` with `wordCandidates: 1` over a copy of the seed with an own header, `bird box`, that has no name and a key that sorts first, so it is the one candidate under either order. The answer is the `same-name` `bird`, from C8, then `bird box`, with `moreSimilar: true`. The run also asks `of`: no word read is sent for it, and the other author's `of` is listed as `same-slug`. N31 is killed by CC41.
2. **The asked plural's words.** The run asks `vendre thing` with the plural `sale things`; CC42 expects `sale` as `shares-word`. N14 is killed by CC42 and CC44.
3. **The instance's own crowding out its own.** C8w now orders `own DESC, length, key`, the length being `size(coalesce(h.name, ''))`, returned as a column since `DISTINCT` needs it. The fake ran it as it is. CC43 seeds five own `carpet` headers that sort first by key and an own `Pet` that sorts last; asked `pet dog` with `wordCandidates: 3`, `Pet` is listed. ADR 0075 Decision 5 shows the new statement and a paragraph, "Why the shorter name comes next", says why, and why the node's `name` and not the tag's; Decision 6 says the read's order picks what is read and the list keeps its own order. Decision 5 and `moreSimilar`'s description say it is true when the word read met its limit even with fewer than ten listed, and that `graph search` with `kind: concept` finds the rest. AC6 says "then the shorter names". CC36 holds the new `ORDER BY`.
4. **Performance.** No code change. ADR 0075's Consequences record the live check's numbers and name the two changes left for a measurement that asks: a header read without `json` for the word candidates, and lowercasing each name once in C8w's `WITH`. Neither was made: the live check's 125 ms for C8w doesn't ask for it, and a changed statement couldn't be run on Neo4j here. The live check ran before the order changed.
5. **The nine survivors, and the three terms.** CC43's `Pet` holds `pet` only in its node's name, with a capital, and is labelled `ListHeader` alone (N24, N46, N29). CC44: `copper kettle` has two `names` tags and `kettle drum` one, and `kettle` with `wordCandidates: 2` lists both with `moreSimilar: false` (N28, N41); `person`, plural `people`, lists another author's `human`, plural `people` (N06); `lamp` lists two `same-name` lamps by address, another author's first (N38); `this thing` doesn't list `thingamajig`, plural `this` (N04). CC45: `goose down` lists a header with no name whose `names` tag is `goose`, `geese` (N25; CC41's `bird box` didn't kill it, since its plural holds `bird` too).
6. **What ends a word.** `segments` was probed: a space, a hyphen, a slash, a comma and most other punctuation end a word; an apostrophe, a full stop or a colon between two letters, a full stop or a comma between two digits, and an underscore don't. create-concept's description says so with `dog's bed` and `pet_dog`; `SIMILAR`'s description, ADR 0075's Context 6 and Decision 3, and AC4 say it in fewer words. The behaviour is unchanged.
7. **X4.** The grep of the CLI's code is gone. X4 runs `graph create-concept --help` through the CLI and expects the server's declared description whole, with `` `shares-word` `` and the flag's sentence, beside the match, the flag and the note it already read from two calls. The title says what it now shows.
8. **Small things.** The test plan's edge cases: four are ticked with the test that holds each (CC42, CC44, CC36 and CC41, CC38); "no assistant key" is struck as not reachable, since create-concept throws after the lock when the instance has no assistant key, before it reads anything near. `nearMatches` takes `wordCandidates` from 1 to 1000 (`MAX_WORD_CANDIDATES`) and throws otherwise; CC37 holds 1001 and `1e21` refused before any read, and 1000 read with `LIMIT 1001`. C16: the run asks firmware's `word`, which has nothing near it, and CC23 and CC25 expect `firmware: true` and the note. C17: CC40 looks for the flag's sentence. The guessed plural's matches (`new` lists `news feed`) are a sentence in ADR 0075's Consequences, beside Left 1's second case.

### Mutations rerun

At `3c6a1f32f`, one at a time on the worktree's own files, each against `create-concept.test.js` and `concepts-agent-through-cli.test.js`, each file put back with `git checkout -- <file>` after its run. `git status` after the last showed no change under `src`. The review's mutations were rewritten only where the code moved.

| Id | Result |
|---|---|
| N31 | killed, CC41 |
| N14 | killed, CC42, CC44 |
| N24 | killed, CC43, CC44 |
| N25 | killed, CC45 (it survived CC41 alone, at `b4449be20`) |
| N46 | killed, CC43 |
| N29 | killed, CC43 |
| N28 | killed, CC44 |
| N06 | killed, CC44 |
| N38 | killed, CC44 |
| N41 | killed, CC44 |
| N04 | killed, CC44 |
| C16 | killed, CC23, CC25 |
| C17 | killed, CC40, X4 |
| N03, N05, N12, N49 | survived, as Left 5 says |
| F3a, C8w ordered `own DESC, key` again | killed, CC36, CC43 |
| F3b, the longer name first | killed, CC36, CC41, CC43 |
| F8a, no upper bound | killed, CC37 |
| F8b, 1000 refused | killed, CC37 |
| F8c, the bound 2000 | killed, CC37 |

22 runs, 18 killed and 4 survived, the four the review already leaves. One more, the length multiplied by 0, isn't counted: the fake can't read `*`, so it failed every test for that reason alone.

### Gates after the fixes

`create-concept.test.js`: 46 passed, 0 failed. `concepts-agent-through-cli.test.js`: 2 passed, 0 failed. `scripts/harness-lint.sh`: clean, 0 violations, once the story is Done; at `b4ee7d2b5` its one violation was L1, this review against a story In Progress. `node test/operations.test.js`, the whole of it, once, at `3c6a1f32f`: 2283 passed, 0 failed, 20 skipped, no suite timed out. `~/.tapestry/lmdb` doesn't exist after any run, the mutation runs included. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js` or `clients/` changed.

