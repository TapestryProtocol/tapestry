# Review: Story 103, a concept's slug may repeat

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...d15d125c6` (the story's four commits: the design, the owner's rulings folded in, the failing tests, the code).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/graph/slug-may-repeat.test.js`: 36 passed, 0 failed. `create-concept.test.js`: 46 passed. `update-concept.test.js`: 13 passed. `concept-writes-take-header-lock.test.js`: 8 passed.
- [x] Every suite under `test/operations/rules/`, 21 of them, passes untouched, `concept-slug-unique.test.js` (5) and `list-rules.test.js` (8) among them. `help-matches-answers` 23, `firmware-set-links` 17, `batch` 51, `describe-concept` 21, `graph/resolve` 22, `operations/resolve` 11, `delete-concept` 57, `header-as-element` 22, `names-from-reader` 18, `catalog-counts` 15, `concept-names` 5, `concepts-agent-through-cli` 2, `installed-firmware-readers` 7. Outside `test/operations/`: `firmware-element-sync` 23, `graph-rules-builder` 26, `graph-rule-firmware` 13 with 4 skipped, `create-concept-duplicate-check` 3 with 3 skipped.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports one, L1: this review is PASS WITH FIXES and the story's status is still Draft. The status is left for whoever closes the story.
- [x] The new suite fails without the build. On a copy of the tree with the three source files and the catalog as the tests commit `366367c3f` has them, 23 of the 36 fail. SR0, SR2, SR6, SR9 to SR12, SR15, SR18, SR19, SR22, SR25 and SR35 pass there (finding 10 is about SR18, SR19 and SR33).
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0103, and the code the change calls: `ownConcepts`, `headerOf`, `freeD`, `lock`, `isFirmware`, `nearMatches`, `writeStep` in `src/operations/write.js`, `dtag.headerDTag`, `deriveAllNames`, the rule's file, and `FL15` in `firmware-set-links.test.js`.
- [x] 66 mutations on four copies of the tree in a scratch folder, each file put back after its run and compared with the worktree's at the end. The worktree was never changed. Section Mutations lists them.
- [x] Four probes outside the suites, through the harness over `conceptGraph.js`'s seed, named in the findings that use them: the readers with a shared slug, six races with `failures.meanwhile` at the lock, a rename of a header with no JSON, and the firmware's 46 concept files read for their names, slugs and keys.
- [x] `~/.tapestry` doesn't exist after the runs.
- [ ] Nothing was run against Neo4j, and no Docker. Two transactions at once are held by the fake's `atLock` mode alone. `export nostr` by a tapestryKey can't run in the harness, which has no assistant key (`no-assistant-key`), so ADR 0103's line that it answers as before by tapestryKey is read from the code.

## Spec and ADR adherence

- [x] **AC1, no operation runs the rule.** Both declare `guards: []`, `K.recheck`, `K.createItems` and `K.anyBadInput` are gone, no file under `src/` or `clients/` calls them, and the rule's file is untouched and still loaded (K35, C11, U10 killed).
- [x] **AC2, a slug another concept holds is taken.** `updated`, both hold it, no read of the own concepts in the transaction (U11, U16 killed). `slug-in-use` is in neither list.
- [ ] **AC3, update-concept changes no key.** True for a header whose JSON holds `oKeys`. False for one with no JSON: a rename moves its key, and can make a key twin (finding 1).
- [x] **AC4, the repeat.** The address the name gives and `oSlugs.singular`, the slug tag playing no part (K01, K02, K05, K11, K12, K13, C07 killed). `tea-room` repeats `Tea Room`; `cat`, whose slug is `feline`, answers the seeded cat. The fallback for a header with no `oSlugs` moves with a rename (finding 1).
- [x] **AC5, the nonce path.** `c++` is made at `c~1` and found there again; `held` at `held~1`. Nothing asks for a repeat past `~1` (finding 2).
- [x] **AC6, a key stays with one concept, through create-concept.** `key-in-use` after the repeat, at an address the name gives or off it, with no `rule` and no citation, word for word (K18 to K20, K23, K25, C03 to C06, C10, C14 killed).
- [x] **AC7, two calls at once.** Every read of the graph in `apply` comes after `K.lock` (`create-concept.js:88`, `:96`), and the own concepts are read once (C01, C02, C09 killed). The reviewer's six races over the fake came out right: `c++` beside `c` lands at `c~1`; `web3` after `web 3`, and `x -y` after `x-y`, are refused `key-in-use`; `c#` after `c` and `c++` lands at `c~2`, and after `c#` answers it; `tea-room` after `tea room` answers it. No pair left two headers with one key.
- [x] **AC8, AC9, `similar`.** `same-slug` takes the instance's own, sorted first (K26, K27, K29, K31 killed).
- [x] **AC10, the readers.** Tried live in the harness beyond SR23 and SR24. With `cat` and a new concept `feline` both holding the slug `feline`: `graph resolve` answers both with `ambiguous: true`, cat matched by its slug; `graph describe-concept`, `graph describe-node` and `export nostr` given `feline` refuse `ambiguous-ref` with both candidates, and nothing was signed. With PAIR's `spanner`, which holds the slug `set`: `graph resolve` given `set` answers firmware's set and spanner, and `graph describe-concept` given `set` refuses `ambiguous-ref`, as ADR 0103's Consequences say of a concept that already holds a firmware slug.
- [x] **AC11, the words.** The two descriptions, `K.CONCEPT.slug`, `KEY_IN_USE`, `FIRMWARE_SLUG` and the catalog's two rows say what the code does. No added line names a person or a task id, and no commit message does. SR26 holds fewer of the words than the plan says (finding 8). One sentence of another read's help is now short of the truth (finding 11).
- [x] **AC12, what doesn't change.** `git diff --name-only origin/staging...HEAD` names nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. That command is the only check: no test holds it for this story (finding 3).
- [ ] **AC13.** ADR 0103 is Proposed and ADR 0016 has no Amendment 6 (finding 13).
- [x] **AC14, a firmware concept's slug.** `firmware-slug`, 409, naming the input and firmware's address, after `not-own-concept` and `firmware-concept`, only for a slug that would change, with no read (U01 to U04, U07 to U09, U12 killed). The 46 concept files of firmware v1.0.0 each hold an `oSlugs.singular` equal to their slug, so Decision 6's claim that create-concept answers the firmware concept for a name with a firmware slug holds. One file's name gives another slug: `nostr-event-tag` is named `nostr event tagging`, and create-concept by that name makes a second concept, as it did before the story.
- [x] **The builder's deviations.** Three harness runs on one state file, the child process for SR16, `web 3` after `web3` in the older suite, the first holder by address, and AC13 left to acceptance are each sound. The second, on SR18 and SR19, is wrong as written (finding 10).

## Findings

### Blocking

None in what the diff changed: no answer was found that differs from ADR 0103's Decisions, and no call was made to throw. Finding 1 is older than the story and has to be ruled before the story is Done, since AC3 and Decision 6 rest on it.

### Non-blocking

1. **High. update-concept moves the key of a header with no JSON, and can give two of the instance's own concepts one key.** `_concepts.js:519-520`; `update-concept.js:83-104`; ADR 0103 Context 6 ("No write changes a key"), Decision 3 ("which no write changes"), Decision 6 ("It needs no key check"), Consequences ("two values that never change"); story AC3. For a header with no `oSlugs` and no `oKeys`, `headerOf` takes the made slug and the key from the singular name, and a rename changes that name without writing either. Probe over PAIR: `graph update-concept` renames `plainhead`, a header with a `names` tag and no JSON, to `cat`. The answer is `updated` and says `key: plainhead`, `slug: plainhead`. `graph describe-concept` then answers `key: cat`, `slug: cat` for it, beside the seeded cat whose key is `cat`: two own concepts with one key, made by update-concept with no refusal. `graph create-concept` named `plainhead` then makes a second concept at `plainhead~1` in place of the repeat. In a second run, after a rename to `foohead`, `graph create-concept` named `foohead` is refused `key-in-use` naming the header at `plainhead`. The same probe on the tests commit's source gives the same answers, so the story didn't open this. It did write an acceptance criterion and a decision on top of it. Fix: the owner rules one of three. The rename writes `oSlugs` and `oKeys` from the old name to a header that has none, before it changes the name. Or update-concept refuses a rename of such a header onto a name whose key another own concept holds, with the check after its locks. Or the ADR and AC3 say the exception and a test holds what happens. With any of them, a test over PAIR renames `plainhead` and asserts its key, and update-concept's answer reports the key and slug the header holds after the write.

2. **Medium. No test asks for a repeat past `~1`, at `~99`, or with two candidates.** `_concepts.js:654`; `slug-may-repeat.test.js:407`. Three mutations pass every suite: the nonces tried to `~1` only (K08), to `~98` (K07), and from `~99` down (K06). The code is right today: the reviewer's race probe found `c#` again at `c~2`. Fix: SR12 asks `c#` a second time and expects `already-exists` at `c~2`. A seeded own header at `<d>~99` made with the name's slug is answered. For the order, PAIR gets two own headers at `<d>` and `<d>~1` made with one slug, and the call answers the one at `<d>`.

3. **Medium. No test guards the protected paths, and three texts say FL15 does.** `firmware-set-links.test.js:589-601`; ADR 0103 Context 9; test plan line 40 and mutation target 18. FL15 compares story 95's merge, `13e1a99ae`, with its first parent, and its comment says it never reads the branch a later story is on. A change under `src/operations/rules/` on this branch fails no test. The diff is clean (AC12 above). Fix: correct the three texts to say the reviewer's `git diff --name-only` is the check, or add a test to the new suite that reads this story's merge once it has one.

4. **Low. With several holders of a key, which one is named has no test.** `_concepts.js:666`. The sort dropped (K15) and the sort reversed (K16) pass every suite. The story's fifth deviation states the order, and ADR 0103 Decision 2 asks for the first by address. Fix: PAIR gets a second own header that holds the key `gadget`, and SR14 asserts the address named.

5. **Low. The message's "whose slug is" has no test where the two slugs differ.** `_concepts.js:671`; `slug-may-repeat.test.js:417`. K21 gives the slug the holder was made with and every suite passes: `web3`, `gadget` and `x-y` each hold the slug they were made with. Fix: in MAIN's second run, update-concept gives `web3` the slug `w3`, `web 3` is asked again, and the message says `whose slug is w3`.

6. **Low. A key that differs only in case has no test.** `_concepts.js:666`. K17 compares keys in lower case and every suite passes, so a build that refuses `tearoom` beside `tea room` (keys `tearoom` and `teaRoom`) would ship. Fix: a guard in MAIN: `tearoom` after `Tea Room` is `created`.

7. **Low. Two orders of refusals have no test.** `create-concept.js:111-118`: with the key check moved after the supersets and the free d-tag are read (C16), a call that Decision 4 refuses `key-in-use` at step 5 would be refused `not-installed` on a graph that lacks a firmware superset, and nothing fails. `update-concept.js:87-99`: with `firmware-slug` moved after `name-keyed` (U13), nothing fails. Decision 6 places it after three checks and doesn't place `name-keyed`. Fix: one request each, or a line in the ADR that the second order is free.

8. **Low. SR26 holds fewer of the words than AC11 lists.** `slug-may-repeat.test.js:621-647`. Eight edits to published words pass SR26, the older suites and `help-matches-answers`: `SIMILAR`'s and the fourth paragraph's old "another author's" for `same-slug` (K33, C20), `key-in-use`'s old published reason, "under another slug" (K34), the third paragraph without its sentence on the slug held now (C18) and without `c++` beside `c` (C19), update-concept's paragraph saying a slug changes what create-concept finds the concept by (U14) and without the sentence on a concept that already holds a firmware slug (U15), and the catalog's update-concept row without `firmware-slug` (D02). The test for the third paragraph looks for "address" and "made with", which other sentences of it hold. Fix: SR26 looks for each sentence Decision 8 lists, checks `SIMILAR`'s description and both refusals' `when`, and asks the catalog's row for `firmware-slug`. Its two checks on the CLI skill pass on a file with no "slug" in it, which the plan says; they are guards.

9. **Low. SR16 compares less than its name says.** `slug-may-repeat.test.js:500`. Each finding's key ends in `v.node`, an object, so that part is the text `[object Object]` for all 190 findings: the comparison is by rule, code and subject. `rules check-brain` runs 11 of the fifteen on this seed: R4 and R7 can't run without the relationship type and validation tool concepts, and R10 and R11 aren't built. `rules check` runs three rules and lists `concept-slug-unique` under `no-scan`, so it could not see a shared slug in any build. Fix: key on the node's tapestryKey, and say 11 in the plan and the test's name.

10. **Low. The plan and the story are wrong about three tests, and the code commit changed the suite.** Test plan lines 36 and 41; story Deviations, second item; `slug-may-repeat.test.js:60-65`, `:668`. SR18 and SR19 pass on the tests commit's source, which ran the rule again after the lock. They are guards, and C01 and C02 show they do their work. The plan says they fail for want of `atLock`, which the tests commit adds, and the deviation says they are the ones that need the operation's lock order. SR33 is marked a guard that passes before the build, and it fails there. The code commit also rewrote how SR27 finds each answer's route, which no deviation lists. Fix: correct the three lines and add the fourth to Deviations.

11. **Low. `graph describe-concept`'s help names one of the two ways a ref is now ambiguous.** `describe-concept.js:100`: "A name two concepts share is refused ambiguous-ref". A slug two of the instance's concepts share is refused the same way since this story, and Decision 8 lists no change here. Fix: "A name or a slug two concepts share".

12. **Low. A comment names a function the story removed.** `_schemas.js:455`: "as _concepts.js's recheck does". Fix: name the write path's guard step.

13. **Low. AC13 and the statuses are open.** ADR 0103 is Proposed, ADR 0016 has no Amendment 6, the story is Draft and its criteria are unticked. The story leaves the amendment to acceptance. It has to land before the story is Done.

### Left

1. **`graph update-concept`'s answer after a rename of a header with no JSON** reports the key and slug from before the write. It is part of finding 1's fix and older than the story.
2. **A firmware concept the graph doesn't hold.** `graph create-concept` named `image` over the suite's seed, which lacks that firmware concept, makes an own concept at firmware's address with `firmware: true`. A full install holds all 46, and the behaviour is older than the story.
3. **An own concept that already holds a firmware slug** makes a ref by that slug ambiguous (`set` and `spanner` above). ADR 0103's Consequences leave it unmended.
4. **`localeCompare` orders the holders and the near matches.** Its order of `~`, `-` and digits follows the process's locale data. Every address compared here starts with the same kind and author, and the older sort of `similar` uses the same call.
5. **Equivalent mutant.** K30 drops `ownFirst`'s test that the two entries have one match. The sort compares the matches first, so `ownFirst` only runs when they are equal.
6. **The fake stands for Neo4j's lock.** SR18, SR19 and the six probe races commit the other write just before the first C1 statement. That models a transaction that waits at the lock and then reads committed data. A run of two creates at once on a throwaway instance would hold it on the database itself; the plan names it and doesn't ask for it.
7. **`rules list-rules` still says the two operations' guards enforce the rule.** ADR 0103 names it a stopgap for the task that rewrites the rulebook.

## Mutations

Ids: K in `_concepts.js`, C in `create-concept.js`, U in `update-concept.js`, D in `docs/GRAPH_OPERATIONS_CATALOG.md`. Each is one small change. Each ran against `slug-may-repeat.test.js`, then `create-concept.test.js` and `update-concept.test.js`, stopping at the first suite that failed. The eight that change published words and passed all three also ran against `help-matches-answers.test.js`, and passed it. No run failed on a harness timeout.

66 runs, 47 killed and 19 survived.

| Id | The change | Result | First tests that failed |
|---|---|---|---|
| K01 | the repeat by the address alone: the made-slug test dropped | killed | SR10, SR28, SR12, SR30, SR17 |
| K02 | the repeat by the address and the slug tag | killed | SR4, SR7, SR8, SR28 |
| K03 | the repeat at the plain address alone | killed | SR28, SR11, SR12 |
| K04 | the repeat at the nonces alone, the plain address skipped | killed | SR4, SR7, SR8, SR9, SR28 |
| K05 | the repeat by the made slug alone, at any address | killed | SR14 |
| K06 | the nonces tried from `~99` down, the plain address last | survived | finding 2 |
| K07 | the nonces to `~98`, not `~99` | survived | finding 2 |
| K08 | the nonces to `~1` only | survived | finding 2 |
| K11 | `madeSlug` with no fallback: a header with no `oSlugs` has none | killed | SR29 |
| K12 | `madeSlug` is the slug the header holds now, the tag first | killed | SR4, SR7, SR8, SR28 |
| K13 | `madeSlug` from `oSlugs.plural` | killed | SR4, SR7, SR8, SR9, SR28 |
| K14 | `madeSlug`'s fallback is the name itself, not its slug | survived | finding 1 |
| K15 | `keyHolder` without its sort: the first holder read | survived | finding 4 |
| K16 | `keyHolder` names the last holder by address | survived | finding 4 |
| K17 | `keyHolder` matches a key in any case | survived | finding 6 |
| K18 | the message's citation put back | killed | SR13 |
| K19 | the message reworded: "is held by" | killed | SR13 |
| K20 | the message names the holder's tapestryKey, not its address | killed | SR13, SR14, SR30 |
| K21 | the message gives the slug the holder was made with, not the one it holds | survived | finding 5 |
| K22 | `keyHolder` compares the holder's slug with the key | killed | SR16, SR20, SR21 |
| K23 | `key-in-use` declared 400 | killed | SR13, SR14, SR30, SR19, SR27 |
| K24 | `firmware-slug` declared 400 | killed | SR27, SR31, SR32 |
| K25 | `key-in-use` under another code | killed | SR13, SR14, SR30, SR19, SR27 |
| K26 | `same-slug` another author's only, as before | killed | SR20, SR21 |
| K27 | the own not sorted first among `same-slug` | killed | SR21 |
| K28 | the own not sorted first among `shares-word` | killed | CC36, CC39 |
| K29 | the own sorted last | killed | SR21 |
| K30 | `ownFirst` without its test that the two matches are one | survived | equivalent (Left 5) |
| K31 | `same-slug` the instance's own only | killed | SR21, SR22 |
| K32 | `CONCEPT.slug`'s old words | killed | SR26 |
| K33 | `SIMILAR`'s old words for `same-slug` | survived | finding 8 |
| K34 | `key-in-use`'s published reason in the old rule's words | survived | finding 8 |
| K35 | `recheck` exported again | killed | SR1 |
| C01 | the own concepts read before the lock | killed | SR17, SR18, SR19 |
| C02 | the lock not taken | killed | SR17, SR18, SR19 |
| C03 | the key check before the repeat | killed | SR4, SR7, SR8, SR28, SR11 |
| C04 | the key check dropped | killed | SR13, SR14, SR30, SR17, SR19 |
| C05 | the key check held to concepts off the name's addresses | killed | SR30, SR17 |
| C06 | the refusal carries a `rule` field | killed | SR1, SR13, SR14, SR30 |
| C07 | the repeat asked to hold the name's key as well | killed | SR9 |
| C09 | the own concepts read a second time for the key check | killed | SR17 |
| C10 | `key-in-use` not in create-concept's refusals | killed | SR13, SR14, SR30, SR19, SR27 |
| C11 | the guard declared again, with no item | killed | SR1, SR27 |
| C12 | the repeat lists the concept itself among its near matches | killed | CC23, CC38 |
| C14 | the key check asks for the plural's key | killed | SR13, SR14, SR30, SR17, SR19 |
| C16 | the key check after the supersets and the free d-tag are read | survived | finding 7 |
| C17 | `outcome`'s old words | killed | SR26 |
| C18 | the third paragraph without its sentence on the slug held now | survived | finding 8 |
| C19 | the third paragraph without `c++` beside `c` | survived | finding 8 |
| C20 | the fourth paragraph's old words for `same-slug` | survived | finding 8 |
| U01 | the `firmware-slug` check dropped | killed | SR31, SR32 |
| U02 | the check made on a slug that doesn't change | killed | SR34 |
| U03 | the check before `not-own-concept` and `firmware-concept` | killed | SR33 |
| U04 | the refusal names no input | killed | SR31 |
| U07 | the message without "Nothing changed." | killed | SR31 |
| U08 | the message names the concept's own address, not firmware's | killed | SR31, SR32 |
| U09 | `firmware-slug` not in update-concept's refusals | killed | SR27, SR31, SR32 |
| U10 | the guard declared again, with no item | killed | SR1, SR27 |
| U11 | a slug change reads the own concepts again | killed | SR5, SR32 |
| U12 | the check compares with the slug the concept was made with | killed | SR34 |
| U13 | the check after `name-keyed` | survived | finding 7 |
| U14 | the second paragraph says a slug changes what create-concept finds the concept by | survived | finding 8 |
| U15 | the second paragraph without the sentence on a concept that already holds such a slug | survived | finding 8 |
| U16 | a slug another own concept holds refused again, in `apply` | killed | SR3, SR4, SR5, SR8, SR23 |
| D01 | the catalog's row says "safe to repeat by slug" | killed | SR26 |
| D02 | the catalog's update-concept row without `firmware-slug` | survived | finding 8 |

Of the 19 survivors, one changes no answer (K30), eight change published words (K33, K34, C18, C19, C20, U14, U15, D02), and ten want a test: K06, K07 and K08 (finding 2), K14 (finding 1: SR29's name is one word, so its slug is the name; a header named `plain head` kills it), K15 and K16 (finding 4), K17 (finding 6), K21 (finding 5), C16 and U13 (finding 7).

The plan's eighteen mutation targets: 1 to 17 each have a killed mutation here (K02, K12; K01; K05; K03; C07; K11; C04; C05; C03; C01; U10, U11; K18, K19, C06; K26, K27; C10, U09; U01; U11; U02, U03). Target 18 has no test (finding 3).

## Verdict

**PASS WITH FIXES**

The code does what ADR 0103 decides. A repeat is found by the address and the slug a concept was made with, the key check is create-concept's own and runs after the lock on one read, update-concept refuses a firmware slug with no read, and no guard names `concept-slug-unique`. The races the fake can stage leave one concept or one refusal. The readers answer a shared slug as the ADR's table says, tried live for `graph resolve`, `graph describe-concept`, `graph describe-node` and `export nostr`. No protected path changed.

Before the story is Done, in this order:

- Finding 1: the owner's ruling on a header with no JSON, whose key and made slug move with a rename, and a test that holds the ruling. AC3 is false for that header today.
- Finding 2: a repeat at `~2` and at `~99`, and the order of two candidates.
- Finding 3: the three texts that name FL15 as the guard of the protected paths.
- Finding 13: ADR 0016's Amendment 6, once ADR 0103 is accepted.

Findings 4 to 12 are tests, sentences and one comment. They can follow.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once findings 1, 2, 3 and 13 are closed as the Verdict lists them.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review. Four commits: `14e70524a` (the tests, four of them failing on the build before it: SR26, SR27, SR39, SR40), `fcc84fdb0` (the code, the catalog's row and two texts), `32af6e99f` (ADR 0103 accepted, ADR 0016's Amendment 6, the story and the test plan), and this section. The new suite has 42 tests, all passing; `create-concept` 46, `update-concept` 13, `concept-writes-take-header-lock` 8, `describe-concept` 21, `help-matches-answers` 23, `catalog-counts` 15 and the 21 suites under `test/operations/rules/` pass; `scripts/harness-lint.sh` is clean with the story Done; the full gate, `node test/operations.test.js`, passes with 2662 passed, 0 failed and 20 skipped. Thirteen mutations on the fixed build, each put back after its run, are killed: K06, K07 and K08 (SR12, SR36), K15 and K16 (SR14), K17 (SR38), K21 (SR37, SR39), C16 (SR41), U13 (SR33), and four on the rename: its key check dropped (SR39), the answer's key or slug from before the write (SR40), and the own concepts read on every rename (SR5).

| Finding | What it became |
|---|---|
| 1 | By the owner's ruling that a key stays unique among the instance's own concepts, update-concept refuses `key-in-use` (409, create-concept's code and message shape, `input: 'name'`, no `rule`) when a rename of a header whose JSON holds no `oKeys` would give it a key another own concept holds. It reads the own concepts once, after both locks, and only when the rename moves the key; a header with `oKeys` reads nothing more (SR5). The answer gives the key and slug the header holds after the write (`K.derivedOf`, the fallbacks `headerOf` uses). SR39: `plainhead` to `cat` is refused naming cat, and `plainhead` again answers it. SR40: `plainhead` to `foohead` answers `foohead` for both, and `foohead` is then refused naming it. ADR 0103 records it as Decision 6's "A rename keeps keys apart" and "The answer is the concept after the write", a decision that follows from the ruling, with Context 6, Decision 3 and Consequences corrected; AC3 says the same. `K.CONCEPT.key`, update-concept's description and the catalog's row say so. |
| 2 | SR12 asks `c#` again and gets `c~2`. PAIR gains `far` at `far~99` and `twin` at `twin~1` and `twin`; SR36 holds the repeat at the last nonce and the plain address first. |
| 3 | ADR 0103 Context 9, the plan's AC12 row and mutation target 18 say no test holds the protected paths for this story, and that the reviewer holds them on the diff with `git diff --name-only`. No test was added. |
| 4 | PAIR gains a second holder of the key `gadget` at `abroad`, read after `elsewhere`; SR14 asserts the message names `abroad`. |
| 5 | SR37: after `web3`'s slug becomes `w3`, `web 3`'s message says `whose slug is w3`, word for word. |
| 6 | SR38: `tearoom` after `Tea Room` is `created`. |
| 7 | SR41: over a graph that lacks the core nodes graph superset, `web 3` after `web3` is refused `key-in-use` and `fresh` `not-installed`. SR33 adds a rename onto `tapestry owner goal` with the slug `set`: `firmware-slug`, before `name-keyed`. ADR 0103 Decisions 5 and 6 place both. |
| 8 | SR26 looks for each sentence Decision 8 lists, word for word, `SIMILAR`'s description, both refusals' `when`, `K.CONCEPT.key`, and `key-in-use` and `firmware-slug` in the catalog's rows. Its two checks on the CLI skill are marked guards. |
| 9 | SR16 keys each finding on the node's tapestryKey and asserts the 11 rules check-brain runs and the three rules check runs; its name, the plan and the story's deviation say 11. |
| 10 | The plan marks SR18 and SR19 guards and says why, and says SR33 failed before the build on `word`, refused `slug-in-use` by the guard. The story's second deviation is corrected, and a new one names SR27's routes. |
| 11 | `graph describe-concept`'s help: "A name or a slug two concepts share is refused ambiguous-ref". |
| 12 | `_schemas.js`'s comment names step 2 of `src/operations/write.js`. |
| 13 | ADR 0103 is Accepted (the owner ruled on its open questions on 2026-12-10). ADR 0016 has Amendment 6, appended, pointing to ADR 0103 for Decisions 5 to 9. The story's criteria are ticked and its Status is Done. |
