# Review: Story 106, rules check and rules repair retire the five dropped rules

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11
**Diff:** `git diff 672026f22..a652ae000` (the story's three commits: the design, the failing tests, the code). `672026f22` is the tip of story 101's branch, which this branch is cut from.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] The new suite, on the build: `test/operations/rules/retired-rules.test.js` 15 passed, 0 failed.
- [x] The suites the story changed or leans on, each run alone with `node`, all passing. Under `rules/`: `check` 6, `check-by-rule` 16, `check-not-run` 8, `check-retired` 9, `repair` 4, `list-rules` 8, `word-types-check-and-repair` 10, `word-types-repair` 16, `word-types-agent-through-cli` 1, `rules-agent-through-cli` 2, `check-brain` 66, `check-brain-set-links` 5, `property-has-one-parent` 11, `set-has-a-parent-check` 5, `set-has-a-parent` 12, `old-routes-hang-properties-under-the-primary-property` 9. Under `graph/`: `delete-concept` 57, `list-misfits` 25, `slug-may-repeat` 42, `describe-concept` 21. `change-entry-fields` 7, `help-matches-answers` 23, `catalog-counts` 15, `write-path` 13. Under `lifecycle/`: `seed-firmware` 40, `seed-firmware-rules` 4, `seed-firmware-plan` 9, `seed-firmware-record` 9, `seed-firmware-target` 34, `seed-firmware-oracles` 8, `seed-firmware-agent-through-cli` 1. `seed-firmware-live` skipped its 4, since it wants a scratch stack.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was written. With it the lint reports L1, since this review is PASS WITH FIXES and the story's status is "Built, before review". The status is left for whoever closes the story.
- [x] The new suite fails without the build. On a copy of the tree with the seven source files and the catalog as the tests commit `a313b448a` has them, 11 of the 15 fail. RF6, RF9 and RF15, the three guards, pass, and so does RF11, which the test plan says passes before and after.
- [x] The build commit changes no test: `git diff a313b448a..a652ae000 -- test` is empty.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0106 and the five amendments, the epic's breakdown on staging, and the code the change calls: `rulesNamed`, `rulesAsked`, `coverageOf`, `idOf` and `parseId` in `_rules.js`, `rulesCheck` in `lifecycle/_seed.js`, `sharedPart` in `graph/_removal.js`, `entryOf` in `changes.js`, and the property tree's `tangled` list in `graph/_properties.js`.
- [x] 92 mutation runs on a copy of the tree in a scratch folder, each file put back after its run and the copy's `src/` compared with the worktree's at the end. Section Mutations lists them. The worktree was never changed.
- [x] One probe outside the suites, named in the note that uses it.
- [x] After every run `~/.tapestry/lmdb` didn't exist.
- [ ] Nothing was run against Neo4j. The story takes statements out and adds none.

## Spec and ADR adherence

- [x] **AC1.** `rules check` with no `rules` runs `word-types-hold-concept-keys` alone (`check.js:82`, through `rulesAsked`). RF1 holds it over the graph, a concept and the node. K01 and R15 are killed.
- [x] **AC2.** `notRun` holds eleven on every call and page: 3, 4, 5, 6 and 11 `retired`; 2, 7, 8 and 10 `no-scan`; 1 and 9 `no-code`. `coverageOf` is unchanged and asks `not-loaded`, `no-code`, `retired`, `no-scan` in that order (`_rules.js:410`). R01 to R05, R08, R10 to R12 and K02 are killed.
- [x] **AC3.** Each of the five, alone or beside the one rule, is refused 409 `not-checkable`, `input: 'rules'`, in the retired words, with "Today a check runs word-types-hold-concept-keys." R16 to R18, R20, R21 and R25 are killed.
- [x] **AC4.** `rules repair` refuses rule 11 by `rule` and by an old violation's id, naming the input (`repair.js:106`, `:111`). Read from the code, `rulesAsked` runs before any read on both paths: `parseId` reads nothing, and `scopeOf` comes after. P01, P02, P04 and R19 are killed. That the refusal comes before the scope is read is held by no test (finding 3).
- [x] **AC5.** The inputs are `violation`, `rule` and `scope`; `firmwareOverride` is refused `unknown-input`; `firmware-concept` is gone from the refusals and from `_rules.js`; a fix declares and answers no `removed`, `firmwareOverride` or `letters`; `repeatKey` is the three. P05 to P10 and P15 to P17 are killed. RF9's snapshot passes on the tests commit's source and on the build, so the word-types answers are what they were. Nothing dangles: `DELETE_LINK`, `LETTERS`, `ownConcept` and the two firmware branches are out, every `require` left in `repair.js` is used, and a search of the repository outside `engineering-team/` and `test/` finds `firmwareOverride` in `repair.js`'s header comment, which says it went, in `changes.js`, in the rule's own file and in `docs/GRAPH_RULES.md`, the last two out of scope.
- [x] **AC6.** `retired` is a required boolean, true for the five. `checked` and `repaired` are true for `word-types-hold-concept-keys` alone. `refuses`, `refusals`, `status` and `enforcedBy` are the files'. T01 to T12 are killed. What the description says of `retired` is held by no test (finding 6).
- [x] **AC7.** `RETIRED` is frozen and holds the five in the rulebook's order (`_rules.js:109`). `rulesAsked` and `coverageOf` have no changed line. R06, R07 and R09 are killed; RF12 finds no second list.
- [x] **AC8.** `rulesNamed` has no changed line. `rulesNamed([...SEED_RULES])` answers the install's three rules, and the seven seed-firmware suites pass untouched. R13 is killed by RF6. R14, a retired name refused inside `rulesNamed`, is killed by RF6, by `seed-firmware-rules` SR2 and by `seed-firmware` SF12, SF20 and SF40.
- [x] **AC9.** The check's description counts one rule run and eleven left out, names the five in one sentence with `` `retired` ``, and says no check takes their place. `complete` counts eleven. The repair's description names one rule. K03 to K09, P18, P19 and H01 to H04 are killed. The catalog's `check` row says something else of the five (finding 9). No added line names a task id or a person.
- [x] **AC10.** delete-concept's refusal names `graph describe-concept`. Probe: over PARENTS, `graph describe-concept` of tea house and of gadget each report `tangled-tree` naming "shared", the property the refusal is about, so the sentence is true from either concept. C02, G01, G02 and G04 are killed. One help text outside the ADR's list still counts three rules (finding 1).
- [x] **AC11.** `engineering-team/follow-ups.md` has the entry. It says what refuses a tangled tree, how a caller finds one, and that nothing mends one.
- [x] **AC12.** RF15 holds the property write's refusal and describe-concept's report against the tests commit's words.
- [x] **AC13.** `git diff --name-only 672026f22..a652ae000` names nothing under `src/operations/rules/`, `src/operations/brain-rules/`, `src/firmware/` or `firmware/`, nor `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. No operation's `guards` line is in the diff. The suites of the five rules' files that were run pass untouched.
- [x] **AC14.** The test plan cites the engine's answers for P3 to P6, P8 and P9, and RF11 holds that `rules check-brain` finds the same on the eleven with their second parents and without. The engine isn't in this repository and wasn't run again for this review.
- [x] **AC15.** ADRs 0045, 0050, 0051, 0054 and 0101 each gain one Amendment section of four lines that points to ADR 0106. `git diff --numstat` shows no line deleted in any of them. In 0045, 0051 and 0054 the amendment sits after the last amendment or the implementation notes and before Out of scope, where the earlier amendments sit.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines or in the three commit messages.

## Findings

### Blocking

None. No answer was found wrong, and no call was made to throw.

### Non-blocking

1. **Medium. `rules check-brain`'s help says `rules check` runs three rules.** `src/operations/catalog/rules/check-brain.js:58`: "`rules check` runs the three rules of the old rulebook that have a scan." It was two after story 101 and is one now. Line 57 says "`rules check` runs the old rulebook, as before". The retired refusal, the check's help and the repair's help all send a caller to `rules check-brain`, so this is the help that caller reads next. The story's Notes leave it alone because ADR 0106 puts "any change to `rules check-brain`" out of scope. That clause protects what the operation runs and answers, and AC13 says "`rules check-brain` answers as before"; a sentence about another operation changes neither. `graph list-misfits` held the same sentence and Decision 11 changed it. The file is under `src/operations/catalog/rules/`, which the story may change, and no test pins the sentence. Fix here: line 58 says `rules check` runs `word-types-hold-concept-keys`, the one rule of the old rulebook it still runs; line 57 drops "as before"; ADR 0106's Out of scope says "what `rules check-brain` runs or answers"; RF14 looks for the old sentence in `check-brain.js` as it does in `list-misfits.js`.

2. **Medium. No test holds the repair's locks any more.** `src/operations/catalog/rules/repair.js:128-129`. P12 takes the locks out, P13 takes them in no order, P14 takes them after the second judging, and all seven suites pass. `repair.test.js` RP6 held that the write's first statements set and clear the lock before the change, and RP11 that a scope repair locks in tapestryKey order. Both went with rule 11's fix, and `word-types-repair.test.js` never held either for a node's lock. The order matters: the second judging is the one the write trusts, and it is only as good as the lock before it. Fix: one test in `word-types-repair.test.js`, over a scope with two nodes to fix, that reads the spied statements and holds that each node's lock is set, in tapestryKey order, before the second read of the findings and before the first write.

3. **Low. AC4's "nothing is read" is held for the rule's own reads only.** `test/operations/rules/retired-rules.test.js:206`, `:212`. RF7 calls with `scope: 'graph'`, which `scopeOf` answers with no read, and counts only statements that name `IS_A_PROPERTY_OF`. P03 reads the scope before it refuses the rule, and every suite passes. Fix: RF7 names a node as the scope and holds that the log gains no statement that names it, or that the log gains what a `bad-target` refusal's does and no more.

4. **Low. A comment says no write runs the five as a guard.** `src/operations/catalog/rules/_rules.js:105`: "Their rule files stay as they are, and no write runs them as a guard". On this branch `graph link-set` still runs `class-thread-acyclic` (`link-set.js:29`, `:109`), until story 102. Decision 13 says no words of this story say a retired rule is enforced nowhere. The help keeps to that; the comment doesn't. Fix: "and being on this list takes no guard off a write (ADR 0106 Decision 13)".

5. **Low. Four descriptions still speak in rule 11's terms.** `_rules.js:64`, `changed-since-check`'s `when`: "its parents changed". No finding of the one rule left has parents; its id changes with the key the node lacks. `check.js:47`: "The id changes when the node's parents do, or the key it lacks." `_rules.js:500-501`: `primary` is "whether the node is a concept's primary property" and `concepts` "the concepts whose trees hold it", where the check's own description says `concepts` holds the one concept whose key the node lacks. Decision 9 keeps the shape and names `primary`, `parents` and `fix` as the descriptions to change; only `fix` changed. X03 and X04 take the two "parents" phrases out and every suite passes, so the fix needs no test changed. Fix: `when` says "the key it lacks changed"; `check.js:47` drops the first half; `concepts` and `primary` say what they hold for `word-types-hold-concept-keys`.

6. **Low. Seven sentences the story wrote or was told to write are held by no test.**
   - `repair.js:63`, the sentence that says a retired rule is refused and names `rules check-brain`. P20 takes it out. The breakdown's "done when" for this story is that an agent reading the help knows to use `rules check-brain`; RF13 asks the repair's description only for one rule's name and two absent words.
   - `list-rules.js:97`, the two sentences on `retired` (Decision 8). T13 takes them out. T14 makes them say "no operation runs it as a guard", which Decision 13 forbids, and passes.
   - `check.js:46`, the pointer to `graph describe-concept` for a property under two parents, which is how the help names the stopgap (K10), and the sentence that says `rules check-brain` judges the fifteen (K11).
   - `list-misfits.js:89`. G05 makes it name `property-has-one-parent` as a rule the check runs; RF14 looks only for the old phrase.
   - `_rules.js:488`, `:504`, the descriptions of `code` and `fix` (R23, R24). R23 puts rule 11's fix back into `fix`.
   - `delete-concept.js:126`. G03 gives the sentence about a property for every shared part.

   Fix: RF13 holds `not-checkable`, "retired" and `rules check-brain` in the repair's description, `` `retired` `` and "may no longer run it" in list-rules' with no "no operation", `graph describe-concept` in the check's, and no `property-has-one-parent` in `FINDING`'s descriptions. RF14 holds that list-misfits' description doesn't name `property-has-one-parent`. `delete-concept.test.js` holds that a shared part that is no property is refused without the sentence.

7. **Low. Nothing holds that an old repair's change entry is still declared, or read.** `src/operations/changes.js:104`. C01 takes `firmwareOverride` out of a change's schema and six suites pass. Read from the code, `entryOf` (`changes.js:218`) answers whatever JSON an entry holds, so an entry recorded before this story reads as it did, and the Notes are right that the schema keeps the field. But `repair.test.js` RP3 and `rules-agent-through-cli` XR1 were the tests that found a repair's entry through `graph history`, and no suite does now, for either rule. Fix: `change-entry-fields.test.js` holds `firmwareOverride`, a boolean; one test seeds an entry as a repair of rule 11 recorded it (`relationship-removed`, with `rule`, `concept` and `firmwareOverride: true`) and finds it whole through `graph history` by the property's key.

8. **Low. `retired` and `repaired` cite Decision 9; the decision is 8.** `list-rules.js:8`, `:80`; `list-rules.test.js:30`, `:131`, `:150`, `:236`. Decision 9 is "A violation's shape stays".

9. **Low. The catalog's `check` row says a check takes the five's place.** `docs/GRAPH_OPERATIONS_CATALOG.md:172`: "`rules check-brain` judges the firmware's rules in their place, R6 among them". The check's help says "no check takes their place, since the firmware's rules ask nothing of the kind", and AC9 asks the rows to say the same as the help. Fix: "`rules check-brain` judges the firmware's fifteen rules, which ask nothing of the kind; its R6 says what a set must be".

10. **Low. `retired` now means two things in one answer.** `list-rules.js:96` opens "Answers each rule of the rulebook … retired ones too", which is the rulebook's `status: retired`. The new field is the list in `_rules.js`. A rule the rulebook retires answers `status: "retired"` and `retired: false`: `list-rules.test.js` LR7 has that row. No entry has the status today. ADR 0106's Consequences say the task that rewrites the rulebook "retires the entries … and empties `RETIRED`", and on that day each of the five would answer so. Fix now: the first sentence says "those whose `status` is retired too", and the field's description says it isn't the rulebook's `status`. For the owner, with Open question 3: whether the field wants another name.

11. **Low. Three board ids in `rules repair`'s words.** `repair.js:42`, `:43`, `:206`: two field descriptions and the `note` a caller is answered name a task of the board after `export nostr` and `cache rebuild`. None is in this diff, so AC9 isn't broken. X01 takes the three out and every suite passes, RF9's snapshot included. The story rewrote this declaration and RF13 asks its description for no task id, so taking them out here costs three strings. Otherwise an entry in `engineering-team/follow-ups.md`.

### For the owner

ADR 0106's status was changed from Proposed by the build commit, to accepted "under the owner's ruling of 2026-12-10 … and his standing instruction of that night", with open questions 2 to 4 at the design's defaults. The review can't check either. Three things rest on those defaults:

- **Question 2.** The breakdown says `rules repair` "refuses it as a rule it can't run". Taking the fix's code, `firmwareOverride` and `firmware-concept` out goes further, and is what makes a caller's `firmwareOverride` a refused input.
- **Question 3.** The breakdown's "Not in this epic" names `rules list-rules`. Story 101 changed its `checked`; this story adds a required field and changes `repaired`.
- **Question 4.** Story 102 isn't built. Merged before it, staging answers `class-thread-acyclic` as `retired` in `rules check` and `rules list-rules` while `graph link-set` refuses by it. The help allows for that ("an operation they name as its guard may no longer run it"). The ADR's default is that this story merges last.

### The story's Notes

Each deviation was read against the code and the suites.

- **SR16:** sound. `slug-may-repeat.test.js` passes, 42 of 42.
- **RF11:** sound, and stronger than the plan's test. R1 does name the eleven properties, since the seed makes none an instance of a concept, so "no finding names one" couldn't pass. Comparing the graph with a copy cut to one parent each holds what AC14 asks. Its second check, that no finding's code holds "parent", would pass for any code spelled otherwise.
- **RF9's snapshot:** sound. It passes on the tests commit's source and on the build. P15 to P17 and P21 to P23, six changes to a fix, the entry or the note, are killed by it. It sorts `fixed`, `left` and the changes, so it doesn't hold their order (P24).
- **RF14 reading strings and comments alone:** sound.
- **WR6, WR14, WR16:** sound. Each still holds that firmware's own node, or another author's, is left, and now that the input is refused.
- **BR5, BR9, BR13:** sound for what they keep. BR9's hold that the same rules named in another order carry on with one cursor went, as the Notes say, and nothing replaces it: X02 stops sorting the names in the cursor's fingerprint (`check.js:86`) and every suite passes. No call can name two rules today. The line waits for the next rule with a scan, with no test.
- **XR2:** sound.
- **CK1 to CK4, CK7, RP1 to RP12 deleted.** What each held, and where it is held now:
  - CK1, CK2, CK4: a check's answer, a finding and the scopes are held by WC1, WC2 and WC5 over the one rule, and rule 11's own findings by PH2 to PH8 on its file.
  - CK3: an id that stays is WC3's. An id that changes with the node's parents is held only through `idOf` in BR5; no rule the check runs has parents.
  - CK7: pages are held by WC4, BR9, CR3, RF3 and XR2.
  - RP1, RP2, RP8: gone with the code, by Decision 7.
  - RP3: a repair's entry found through `graph history`. Not held (finding 7).
  - RP4: the first half is RF15's. The second, that a property write works after the mend, has nothing to hold.
  - RP5: WR9. RP7: WC8. RP9: WR5. RP10: WR2. RP12: WR10.
  - RP6, RP11: the locks. Not held (finding 2).
- **`check-not-run.test.js` paging over the word-types seed:** sound.
- **`retired` between `refusals` and `checked`:** held by `list-rules.test.js` LR1 (T09).
- **`changes.js`:** right, with finding 7.
- **`check-brain.js` left alone:** finding 1.

### Left

1. **A tangled tree has no mend.** The property writes and delete-concept refuse one, describe-concept reports it, and nothing takes the link off. ADR 0106 names it a stopgap and the follow-up is on record. `rules-agent-through-cli` XR1 now ends with the agent told where the property is reported, and stuck.
2. **The install can hand out an id that `rules repair` refuses.** `lifecycle seed-firmware`'s `rulesCheck.first` answers rule 11's findings as a check did, each with an `id` and a `fix`, and `FINDING`'s words no longer describe that `fix`. `seed-firmware-rules.test.js` holds that a fresh install of v1.0.0 breaks none of its three rules, so it takes firmware changed in place to see one. ADR 0106's Consequences name it.
3. **`rulesAsked` looks for a retired name before an unknown one,** as story 101 left it. Either answer is true.
4. **Equivalent mutants.** P11 allows any finding with a fix, whatever its kind: the one rule a repair can reach plans one kind. P25 asks the rule before it checks the inputs, so `rule: 'property-has-one-parent'` with no scope answers `not-checkable` where it answers `bad-target` today; either is true and no test asks. P24 writes the nodes in another order, which changes the order of `fixed` and of the entry's changes and nothing else; the line is older than this story.
5. **`rulesNamed`'s no-scan refusal** can still be reached for a retired rule only by a caller that names one to `rulesNamed` itself. None does. Decision 5 says so and RF6 holds the words.
6. **`docs/GRAPH_RULES.md`** still says `rules check` and `rules repair` run rule 11, and `rules list-rules` answers its `enforcedBy` in those words beside `retired: true`. Out of scope by the owner's ruling; the description of `retired` covers it.

## Mutations

Ids: R in `rules/_rules.js`, K in `rules/check.js`, P in `rules/repair.js`, T in `rules/list-rules.js`, C in `changes.js`, G in `graph/delete-concept.js` and `graph/list-misfits.js`, H in the catalog, X on lines older than this story. Each is one small change, made on a copy of the tree, run against one suite at a time, and put back. A run stopped at the first suite that failed. R and K ran against `retired-rules`, then `check-retired`, `check`, `check-not-run`, `check-by-rule`, `list-rules`, `repair`, `word-types-check-and-repair` and `help-matches-answers`; R13 and R14 also against `seed-firmware-rules` and `seed-firmware`. P ran against `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli` and `help-matches-answers`. T ran against `retired-rules`, `list-rules`, `check-retired`, `word-types-repair` and `help-matches-answers`. The others ran against `retired-rules` and the suite of the file changed.

P03, P11, P12 and P13 were run twice. The copy first lacked `ui/`, which WR11 imports, so WR11 failed whatever the change. The table has their second runs, on a copy with `ui/`.

92 runs: 88 on the story's code and words, 71 killed and 17 survived; and 4 on older lines, all survived.

| Id | The change | Result | The tests that failed, or the suites that passed |
|---|---|---|---|
| R01 | field-mark-allowed left off RETIRED | killed | `retired-rules` RF2, RF3, RF4, RF5, RF10, RF12 |
| R02 | concept-slug-unique left off RETIRED | killed | `retired-rules` RF2, RF3, RF4, RF5, RF10, RF12 |
| R03 | class-thread-acyclic left off RETIRED | killed | `retired-rules` RF2, RF3, RF4, RF5, RF10, RF12 |
| R04 | set-has-a-parent left off RETIRED | killed | `retired-rules` RF1, RF2, RF3, RF4, RF5, RF10, RF12 |
| R05 | property-has-one-parent left off RETIRED | killed | `retired-rules` RF1, RF2, RF3, RF4, RF5, RF7, RF10, RF12 |
| R06 | RETIRED out of the rulebook's order | killed | `retired-rules` RF5 |
| R07 | word-types-hold-concept-keys added to RETIRED | killed | `retired-rules` RF1, RF2, RF3, RF4, RF5, RF9, RF10 |
| R08 | element-fits-schema, a no-scan rule the fifteen did not drop, added to RETIRED | killed | `retired-rules` RF2, RF3, RF5, RF10 |
| R09 | RETIRED not frozen | killed | `retired-rules` RF5 |
| R10 | coverageOf asks no-scan before retired | killed | `retired-rules` RF2, RF3, RF5 |
| R11 | coverageOf asks retired before no-code | killed | `retired-rules` RF5 |
| R12 | coverageOf asks retired before not-loaded | killed | `retired-rules` RF5 |
| R13 | rulesNamed() with no names leaves the retired rules out | killed | `retired-rules` RF6 |
| R14 | rulesNamed refuses a retired name (the install's check would throw) | killed | `seed-firmware-rules` SR2; `seed-firmware` SF12, SF20, SF40; `retired-rules` RF6 |
| R15 | rulesAsked with no names keeps the retired rules | killed | `retired-rules` RF1, RF2, RF3, RF5 |
| R16 | rulesAsked lets a named retired rule through to rulesNamed | killed | `retired-rules` RF4, RF7 |
| R17 | the refusal's list of what a check runs keeps the retired rules | killed | `retired-rules` RF4 |
| R18 | the retired refusal no longer names rules check-brain | killed | `retired-rules` RF4, RF7 |
| R19 | the retired refusal names the input rules, whatever the caller passed | killed | `retired-rules` RF7 |
| R20 | the retired refusal's code is unknown-rule | killed | `retired-rules` RF4, RF7 |
| R21 | rulesAsked looks only at the first name for a retired rule | killed | `retired-rules` RF4 |
| R22 | NOT_RUN's gloss for retired back to "whatever its rule file holds" | killed | `retired-rules` RF13 |
| R23 | FINDING.fix's description names property-has-one-parent's fix again | survived | none of `retired-rules`, `check-retired`, `check`, `check-not-run`, `check-by-rule`, `list-rules`, `repair`, `word-types-check-and-repair`, `help-matches-answers` |
| R24 | FINDING.code's example back to more-than-one-parent | survived | none of `retired-rules`, `check-retired`, `check`, `check-not-run`, `check-by-rule`, `list-rules`, `repair`, `word-types-check-and-repair`, `help-matches-answers` |
| R25 | the retired refusal says "it declares no scan" | killed | `retired-rules` RF4 |
| R26 | rulesAsked ignores the list it is given and reads RETIRED | killed | `check-retired` RT9 |
| R27 | NOT_CHECKABLE's when no longer says a retired rule is refused | killed | `check-retired` RT8 |
| K01 | check calls rulesNamed, not rulesAsked | killed | `retired-rules` RF1, RF2, RF3, RF4 |
| K02 | check gives coverageOf an empty retired list | killed | `retired-rules` RF2, RF3 |
| K03 | the description counts two rules run | killed | `retired-rules` RF13 |
| K04 | the description counts ten not run | killed | `help-matches-answers` HM9 |
| K05 | complete's description counts ten | killed | `retired-rules` RF13 |
| K06 | the retired sentence leaves class-thread-acyclic out | killed | `retired-rules` RF13 |
| K07 | the description says no operation enforces a retired rule | killed | `retired-rules` RF13 |
| K08 | the description describes rule 11's scope again | killed | `retired-rules` RF13 |
| K09 | the last paragraph counts ten rules that never run | killed | `help-matches-answers` HM10 |
| K10 | the description no longer names graph describe-concept for a property under two parents | survived | none of `retired-rules`, `check-retired`, `check`, `check-not-run`, `check-by-rule`, `list-rules`, `repair`, `word-types-check-and-repair`, `help-matches-answers` |
| K11 | the description no longer names rules check-brain for the fifteen | survived | none of `retired-rules`, `check-retired`, `check`, `check-not-run`, `check-by-rule`, `list-rules`, `repair`, `word-types-check-and-repair`, `help-matches-answers` |
| P01 | a repair by rule calls rulesNamed, so rule 11 runs | killed | `retired-rules` RF7 |
| P02 | a repair by violation calls rulesNamed, so rule 11's id is looked for | killed | `retired-rules` RF7 |
| P03 | a repair by rule reads the scope before it refuses the rule | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P04 | a retired violation is refused naming the input rule | killed | `retired-rules` RF7 |
| P05 | firmwareOverride declared again | killed | `retired-rules` RF8 |
| P06 | firmware-concept among the refusals again | killed | `retired-rules` RF8 |
| P07 | repeatKey holds firmwareOverride again | killed | `retired-rules` RF7, RF8, RF9 |
| P08 | a fix declares removed | killed | `retired-rules` RF8 |
| P09 | a fix declares letters | killed | `retired-rules` RF8 |
| P10 | a fix declares firmwareOverride | killed | `retired-rules` RF8 |
| P11 | any finding with a fix is allowed, whatever its kind | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P12 | the locks are not taken | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P13 | the locks are taken in no order | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P14 | the locks are taken after the second judging | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P15 | a fix answers firmwareOverride: false | killed | `retired-rules` RF9 |
| P16 | a fix answers removed: [] and letters: [] | killed | `retired-rules` RF9 |
| P17 | the change entry's change carries firmwareOverride | killed | `retired-rules` RF9 |
| P18 | the description names firmwareOverride | killed | `retired-rules` RF13 |
| P19 | the description says it takes off IS_A_PROPERTY_OF | killed | `retired-rules` RF13 |
| P20 | the description no longer says a retired rule is refused | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P21 | a finding left says to call again with firmwareOverride | killed | `retired-rules` RF9 |
| P22 | the note is given only when a letter is behind | killed | `retired-rules` RF9 |
| P23 | a fix's concept is always null | killed | `retired-rules` RF9 |
| P24 | the nodes are written in no order | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| P25 | a retired rule is refused only after bad-target is passed over: the rule is asked before the inputs are | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `check-retired`, `rules-agent-through-cli`, `help-matches-answers` |
| T01 | retired is always false | killed | `retired-rules` RF5, RF10 |
| T02 | retired is true for every rule that is not checked | killed | `retired-rules` RF5, RF10 |
| T03 | repaired no longer reads the list | killed | `retired-rules` RF5, RF10 |
| T04 | checked no longer reads the list | killed | `retired-rules` RF5, RF10 |
| T05 | retired not required in the schema | killed | `retired-rules` RF10 |
| T06 | retired declared a string | killed | `retired-rules` RF10 |
| T07 | listed ignores the list it is given for retired | killed | `retired-rules` RF5 |
| T08 | listed ignores the list it is given for repaired | killed | `retired-rules` RF5 |
| T09 | retired answered after installed, not between refusals and checked | killed | `list-rules` LR1 |
| T10 | refuses is null for a retired rule | killed | `retired-rules` RF10 |
| T11 | refusals are empty for a retired rule | killed | `retired-rules` RF10 |
| T12 | the operation passes an empty retired list | killed | `retired-rules` RF10 |
| T13 | the description's sentences on `retired` taken out | survived | none of `retired-rules`, `list-rules`, `check-retired`, `word-types-repair`, `help-matches-answers` |
| T14 | the description says no operation runs a retired rule as a guard | survived | none of `retired-rules`, `list-rules`, `check-retired`, `word-types-repair`, `help-matches-answers` |
| C01 | firmwareOverride taken out of a change entry's schema | survived | none of `retired-rules`, `change-entry-fields`, `repair`, `word-types-repair`, `history`, `help-matches-answers` |
| C02 | rule's example back to property-has-one-parent | killed | `retired-rules` RF14 |
| G01 | delete-concept's old sentence back | killed | `retired-rules` RF14 |
| G02 | delete-concept's sentence gone | killed | `retired-rules` RF14 |
| G03 | delete-concept's sentence given for every shared part | survived | none of `retired-rules`, `delete-concept` |
| G04 | list-misfits' old sentence back | killed | `retired-rules` RF14 |
| G05 | list-misfits says the check runs two rules | survived | none of `retired-rules`, `list-misfits`, `help-matches-answers` |
| H01 | the catalog's check row leaves field-mark-allowed out | killed | `retired-rules` RF13 |
| H02 | the catalog's repair row says firmwareOverride again | killed | `retired-rules` RF13, RF14 |
| H03 | the catalog's list-rules row says nothing of retired | killed | `retired-rules` RF13 |
| H04 | the catalog's repair row no longer names property-has-one-parent | killed | `retired-rules` RF13 |
| X01 | the three board ids taken out of repair.js's words (two descriptions, the note) | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `word-types-agent-through-cli`, `help-matches-answers` |
| X02 | the cursor's fingerprint no longer sorts the rule names | survived | none of `retired-rules`, `check-retired`, `check`, `check-not-run`, `check-by-rule`, `word-types-check-and-repair`, `rules-agent-through-cli`, `help-matches-answers` |
| X03 | changed-since-check's when no longer says "its parents changed" | survived | none of `retired-rules`, `repair`, `word-types-repair`, `word-types-check-and-repair`, `word-types-agent-through-cli`, `help-matches-answers`, `check-retired` |
| X04 | check's description no longer says an id changes when the node's parents do | survived | none of `retired-rules`, `check-retired`, `check`, `check-not-run`, `check-by-rule`, `word-types-check-and-repair`, `rules-agent-through-cli`, `help-matches-answers` |

Of the 17 survivors on the story's code, three change no answer a test should hold (P11, P24, P25: Left 4). Fourteen want a test: P12, P13 and P14 (finding 2); P03 (finding 3); R23, R24, K10, K11, P20, T13, T14, G03 and G05 (finding 6); C01 (finding 7). The four on older lines: X01 is finding 11, X02 is in the Notes under BR9, X03 and X04 are finding 5.

## Verdict

**PASS WITH FIXES**

`RETIRED` holds the five dropped rules and no other. `rules check` runs `word-types-hold-concept-keys` alone and gives the right reason for each of the eleven it leaves out. `rules repair` refuses rule 11 by rule and by a violation's id before it reads, and the link-removal path is out with its input, its refusal, its three result fields and its place in `repeatKey`. `rules list-rules` answers `retired`, and `repaired` for one rule. The install runs its three rules as before, and the seed-firmware suites pass untouched. Old change entries read as they did. None of the six paths the epic may not change is in the diff, and the five amendments only add.

Before the story is Done:

- Finding 1: `check-brain.js:58` and `:57` say what `rules check` runs now, and the ADR's Out of scope is narrowed to match.
- Finding 2: a test for the repair's locks.
- Finding 3: RF7 over a node's scope.
- Finding 4: the comment at `_rules.js:105`.
- Finding 5: the four descriptions.
- Finding 6: the sentences held by RF13, RF14 and `delete-concept.test.js`.

Findings 7 to 11 are a test, a citation and sentences. They can follow. The three defaults under "For the owner" want his word before the merge, the merge order most of all.

## On PASS

- [x] Story `**Status:**` flipped to `Done`, once findings 1 to 6 are closed as the Verdict lists them.

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review. The branch was first rebased onto staging, which by then held story 101 and story 111 (the rules read the rulebook from the graph): `737b5b25b` makes the suites follow story 111 (retired-rules RF5 and RF10; rulebook-from-graph RB13, RB14b, RB19 and RB21, which ran `property-has-one-parent` through `rules check`), and `slug-may-repeat` SR16 counts one rule. Then three commits and the closing one: `b43d959a3` (the tests: RF13, RF14 and RF16 failing on the build before it, the rest guards), `4f1ff6037` (the code and the catalog), `2f274e940` (ADR 0106, the story and the test plan), then the commit that adds this section. Each guard was checked against its mutant, each file put back after: P03 fails RF7, P12 and P14 fail WR17, C01 fails CE8, G03 fails DC24, T13 fails RF16, T14 and X01 fail RF13, and the old check-brain sentence fails RF14. P13 (the locks in no order) still survives: the rule's file answers its findings sorted by node key, so the sort in `repair.js` changes nothing today, and WR17 holds the order for the rule that one day answers otherwise.

| Finding | Fix | Commits |
|---|---|---|
| 1 | `check-brain.js` says `rules check` runs the old rulebook, with no "as before", and that it runs `word-types-hold-concept-keys`, the one rule of the old rulebook it still runs. ADR 0106's Out of scope keeps what `rules check-brain` runs or answers; its implementation notes and the story's Out of scope follow. RF14 looks for both old sentences and for the new one. | `b43d959a3`, `4f1ff6037`, `2f274e940` |
| 2 | WR17 repairs hound's scope, several nodes to fix, and holds that the write's first statements lock each one in tapestryKey order, and that the findings are read again after the last lock and before the first write. | `b43d959a3` |
| 3 | RF7 names grok bot's project as the scope and holds that no statement in the log names it. | `b43d959a3` |
| 4 | The comment on `RETIRED` says no write runs the five as a guard, since the story merges after the stories that took each off its write (Decision 14), and that the list takes no guard off a write (Decision 13). The story's Notes say this relies on merging after the story that lets `graph link-set` close a loop. | `4f1ff6037`, `2f274e940` |
| 5 | `changed-since-check` says the key the node lacks changed; the check's description says the id changes with that key; `primary` says it is false on every violation today; `concepts` says what it holds for `word-types-hold-concept-keys` and `enumerated-value-allowed`. Decision 9 follows. RF13 holds each. | `b43d959a3`, `4f1ff6037`, `2f274e940` |
| 6 | RF13 holds the repair's refusal sentence, the two sentences of list-rules on `retired`, `graph describe-concept` in the check's help, `rules check-brain` and the fifteen in one sentence of it (which the code now writes as one), and no `property-has-one-parent` in `FINDING`'s descriptions. RF14 holds that list-misfits names none of the five. DC24 holds that a shared part that is no property is refused without the sentence on `graph describe-concept`. | `b43d959a3`, `4f1ff6037` |
| 7 | CE8 holds `firmwareOverride`, a boolean, in `CHANGE`, and reads an entry seeded as a repair of rule 11 recorded one back whole through `graph history` by the property's key. | `b43d959a3` |
| 8 | `list-rules.js` and `list-rules.test.js` cite Decision 8. | `4f1ff6037` |
| 9 | The catalog's `check` row says `rules check-brain` judges the firmware's fifteen rules, which ask nothing of the kind, and that its R6 says what a set must be. | `4f1ff6037` |
| 10 | list-rules lists the rules "whose `status` is retired too", and says `retired` means the rule was dropped from the firmware's rules and is no longer checked here, apart from the rulebook's `status`; the field's description says the same. RF16 gives `word-types-hold-concept-keys` the status retired in the graph's rulebook: it answers `status: 'retired'` and `retired: false`, and `rules check` runs it. No field was renamed; the name stays with the owner (Open question 3). | `b43d959a3`, `4f1ff6037`, `2f274e940` |
| 11 | `repair.js`'s two field descriptions and its note name no board task; RF13 holds that no string of the file does. | `b43d959a3`, `4f1ff6037` |
