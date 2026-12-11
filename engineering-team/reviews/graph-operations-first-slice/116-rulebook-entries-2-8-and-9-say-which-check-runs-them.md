# Review: Story 116, the rulebook's entries 2, 8 and 9 say which check runs each rule

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` (two commits over `a57c7954c`: the story, test plan and failing tests `65f6f1620`, the change `59c7574ba`).

## Quality gates

- [ ] `npm test` and the whole of `node test/operations.test.js`: not run here. The pull request's CI runs them.
- [x] `node test/operations/graph/rulebook-entries-2-8-9.test.js`: 7 passed, 0 failed, 0 skipped.
- [x] `node test/graph-rules-builder.test.js`: 26 passed, 0 failed, 0 skipped.
- [x] `node test/operations/graph/rules-7-10-check-fields.test.js`: 6 passed, 0 failed, 0 skipped.
- [x] Rule suites: `relationship-type-allowed` 10 passed, `element-fits-schema` 11 passed, `enumerated-value-allowed` 17 passed, `graph remove-from-concept` (node-has-a-concept's guard) 36 passed, `rules check-brain` (R1, R2 and tapestry-link-names-a-node) 66 passed, `list-rules` 8 passed, `check-not-run` 8 passed. `test/firmware-element-sync.test.js` 23 passed; `test/graph-rule-firmware.test.js` 13 passed, 4 skipped.
- [x] `node src/firmware/graph-rules.js --check`: 0, "the 12 items in firmware/active/concepts/graph-rule/elements are current".
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] Failing first: run. The tree of `65f6f1620`, exported to a folder outside the worktree, fails all seven, RB1 to RB7.
- [x] 40 mutation runs in the worktree, one at a time, each file put back from a copy saved before the first run. `git status --short` was empty after the last. Section Mutations lists them.
- [x] The reviewer read the whole diff, the story, its test plan, `src/operations/catalog/rules/check.js`, `check-brain.js` and `_rules.js`, `src/operations/brain-rules/` (`index.js`, `r1.js`, `r2.js`, `tapestry-link-names-a-node.js`), `src/operations/rules/node-has-a-concept.js` and `element-fits-schema.js`, the report and the check of what was written in `src/operations/catalog/graph/_properties.js`, and the status checks of `src/firmware/graph-rules.js`.

## Spec and ADR adherence

- [x] **AC1, the preface.** `rules check` runs only rules that declare a scan (`src/operations/catalog/rules/_rules.js:88`). Three rule files declare one: `set-has-a-parent.js:41`, `property-has-one-parent.js:70` and `word-types-hold-concept-keys.js:35`. `rules check-brain` goes through the list in `src/operations/brain-rules/index.js:79`, and its own help says so (`check-brain.js:57`).
- [x] **AC2, entry 2.** `rules check` lists the rule under `no-scan` (`check.js:44`). R2's items are the types `db.relationshipTypes()` lists, one for each type (`r2.js:116`), so it judges types and not each relationship. A type passes when an element of a set on the relationship type concept's class thread declares it (`r2.js:127`), and a type no link has gives nothing (`r2.js:131`). R2 reads no reserved list and no provenance: "No type passes for its maker" (`r2.js:19`), and `SOFTWARE_MADE` only adds words to a message (`r2.js:97`). Firmware v1.0.0 has no element whose alias is `TAGS`, so the example holds on an instance with a `TAGS` link.
- [x] **AC3, entry 8.** `rules check` lists the rule under `no-scan` (`check.js:44`). R1 names `no-concept` and `only-word` (`r1.js:166`) and leaves tags and change entries out (`r1.js:28`). The Says field cites no board id. See finding 1 for what "judges the same" leaves out.
- [x] **AC4, entry 9.** The brain rule's scan takes a node, a concept or the graph (`tapestry-link-names-a-node.js:229` to `:232`), and it can run over each (`:338`). The ten firmware rules judge the whole graph only and the kept entries run over all three scopes (`check-brain.js:61`). `rules check` lists the rule under `no-code` (`check.js:44`). The ADR the field cites is `engineering-team/decisions/graph-operations-first-slice/0063-check-brain-runs-tapestry-links.md`. Status is `proposed`, which the builder takes (finding 2).
- [x] **AC5 and AC6.** Rule 7's three fields name the operations and no board id. In the preface and entries 2, 7, 8 and 9 a search for a capital letter, digits, a full stop and digits finds nothing, and so does a search for "will run", "will call" and "will find".
- [x] **AC7, firmware's copies.** Parsed and compared key by key with the copies at `a57c7954c`, the keys that differ are `graphRule.check` in `relationship-type-allowed.json`; `refusesOrReports`, `repair` and `enforcedBy` in `element-fits-schema.json`; `says` and `check` in `node-has-a-concept.json`; `check` and `enforcedBy` in `tapestry-link-names-a-node.json`. The other eight files are untouched. `--check` answers 0.
- [x] **AC8, the comments.** Neither header promises a `rules check` run. See finding 3 for one clause of the first.
- [x] **Nothing else changes.** Ten files: the rulebook, four element files, two comments, the story and plan, the new suite. No code line changed.
- [x] **Hard rules.** No person's name and no board id is in the added lines or the two commit messages.

## Findings

### Blocking

None.

### Non-blocking

1. **Entry 8's Check says R1 "judges the same", and the next sentence is then false of R1.** `docs/GRAPH_RULES.md:141` goes on: "Person nodes and placeholders are elements of no concept today, so the check names every one until they are given one." The rule's own `violations` does name them. R1 names none of them. Its scan leaves out person nodes, placeholders and the trust pipeline's card sets and cards (`src/operations/brain-rules/r1.js:35` to `:37`), counts each kind in `notJudged` (`r1.js:40` to `:45`, `:164`), and its help says so (`check-brain.js:65`). A reader who runs `rules check-brain` to see the person nodes the entry promises gets a count and no list. A smaller gap: the rule leaves out a concept keyed `graphContext` as well as word (`src/operations/rules/node-has-a-concept.js:49`, `_elements.js:81`), and R1 leaves out word alone (`r1.js:87`).

   Fix: say what R1 leaves out, in words such as "It doesn't judge person nodes, placeholders or the trust pipeline's nodes, and counts them in `notJudged`", and make the next sentence about the rule's `violations`. Then regenerate the element.

2. **Entry 9's Status is `proposed` beside a Check that says a check runs it.** The rulebook's own preface defines the two words: "proposed (written, not yet enforced), enforced (the database, a guard or a check enforces it)" (`docs/GRAPH_RULES.md:19`). Entries 11 and 12 are enforced by "a check" and say `enforced` (`:176`, `:177`, `:187`, `:188`). The builder takes either word for entry 9: a status must be one of three (`src/firmware/graph-rules.js:258`), and only an entry with a rule file must be `enforced` (`:259`). So `proposed` is consistent with the builder, and the builder doesn't require it. The story's reason, that the entry has no code under `src/operations/rules/`, isn't what decides it: entry 1 has no rule file and is `enforced`. The story leaves the call to the rulebook's owner, which is right.

   Fix: none on this branch. Put the question to the owner, and reword the story's Decision so it says the builder allows `proposed` and doesn't ask for it.

3. **The header of `element-fits-schema.js` says the property operations' reports "use this form".** `src/operations/rules/element-fits-schema.js:27`. The reports don't call the rule's node form. `reportOf` judges each element's tapestryJson with `_schemas.js`'s `validatorOf` and `tapestryJsonOf` (`src/operations/catalog/graph/_properties.js:1056` to `:1073`). The only call of the rule there is in its write form, `{ concept, json }`, over what the operation wrote (`_properties.js:909` to `:912`). The rulebook has it right: they judge "with its parts in `_schemas.js`", "so their verdicts are this form's" (`docs/GRAPH_RULES.md:130`). The clause was on staging; this change rewrote the sentence and kept it.

   Fix: "The property operations' reports give this form's verdicts, with `_schemas.js`'s parts."

4. **The suite holds that words are there, and four of them can be turned round.** RB2 looks for "reserved" and "where a relationship came from", so "It judges reserved types and where a relationship came from" passes (M9). The example type can be one firmware declares (M10), and the sentence that says what R2 asks of a type can go (M11). In entry 8 the two codes can be swapped (M16) and "tags and change entries aside" can become "too" (M17). In entry 9 "the graph, a concept or one node" can become "the whole graph only" (M21). AC2 and AC4 name three of these claims.

   Fix: hold "doesn't judge reserved types", "`TAGS`", "(`no-concept`)" before "(`only-word`)", "tags and change entries aside" and "the graph, a concept or one node" as whole phrases.

5. **RB7 holds less than its name says.** It looks for one board id and for "will run it" (`test/operations/graph/rulebook-entries-2-8-9.test.js:105`). A header that says `rules check` "will call it over the graph" passes (M35), and so does one that says `rules check` uses the node form (M34), or one with another board id (M36).

   Fix: use the suite's own `BOARD_ID` and `PROMISE` on each header, and hold "rules check has no scan for" in both.

6. **A promise worded another way passes.** "`rules check` is to judge it later" added to entry 2 survives (M13). `PROMISE` knows three verbs. A test can't close this in general, as review 97 said of its own suite; the next reviewer of these fields reads for it.

7. **Small things.**
   - Entry 2's "such as `TAGS`, is one of its findings" holds on firmware v1.0.0 when some link has the type. `r2.js:35` says the firmware written for the new rules declares all eleven, so the example goes stale with that firmware.
   - The story's `**Status:**` is `Draft` and its nine criteria are unticked.

### Left

1. **Entries 3 to 6 still promise a `rules check` run and name board ids.** `docs/GRAPH_RULES.md:80`, `:93`, `:104`, `:115` and `:116`, and firmware's four copies. The story leaves them to the branch that drops their guards. Entry 6's promise has come true since: `rules check` runs set-has-a-parent.
2. **`src/operations/rules/index.js:13`** names a board id beside `rules check`. What it says is true.
3. **Six suite headers under `test/operations/rules/`** still say `rules check` "will call" a rule, each with a board id. Two are for rules of this story: `relationship-type-allowed.test.js:9` and `element-fits-schema.test.js:14`. The other four are for entries 3 to 6.

## Mutations

Each run changed one thing and ran `node test/operations/graph/rulebook-entries-2-8-9.test.js`. M1 to M27 and M37 to M39 changed `docs/GRAPH_RULES.md` and then regenerated firmware's elements, so RB6's `--check` passed and only the words were tested. M28 to M36 and M40 regenerated nothing.

40 runs, 30 killed and 10 survived.

| Id | Change | Result |
|---|---|---|
| M1 | Preface: "`rules check` will call it over the graph." | killed, RB1 and RB5 |
| M2 | Preface: drop the `rules check-brain` sentence | killed, RB1 |
| M3 | Preface: drop "for each rule it has a scan for" | killed, RB1 |
| M4 | Preface: `src/operations/brain-rules/` as `src/operations/rules/` | killed, RB1 |
| M5 | Entry 2: drop "`rules check` has no scan for it" | killed, RB2 |
| M6 | Entry 2: R2 as R8 | killed, RB2 |
| M7 | Entry 2: "not each relationship" as "and each relationship" | killed, RB2 |
| M8 | Entry 2: drop "It doesn't judge reserved types or where a relationship came from" | killed, RB2 |
| M9 | Entry 2: "It judges reserved types and where a relationship came from" | survived |
| M10 | Entry 2: the example `TAGS` as `IS_A_SUPERSET_OF` | survived |
| M11 | Entry 2: drop "each type some link has must be declared by an element of a set on the relationship type concept's class thread" | survived |
| M12 | Entry 2: add "`rules check` will run it later." | killed, RB5 |
| M13 | Entry 2: add "`rules check` is to judge it later." | survived |
| M14 | Entry 8: R1 as R0 | killed, RB3 |
| M15 | Entry 8: drop "`rules check` has no scan for it" | killed, RB3 |
| M16 | Entry 8: `no-concept` and `only-word` swapped | survived |
| M17 | Entry 8: "tags and change entries aside" as "too" | survived |
| M18 | Entry 8: the memo and its board id back in Says | killed, RB3, RB5 and RB6 |
| M19 | Entry 9: `rules check` and `rules check-brain` swapped in Check | killed, RB4 |
| M20 | Entry 9: drop the story and ADR 0063 citation | killed, RB4 |
| M21 | Entry 9: "the graph, a concept or one node" as "the whole graph only" | survived |
| M22 | Entry 9: Enforced by as on staging | killed, RB4, RB5 and RB6 |
| M23 | Entry 9: "no guard" as "the guard of `graph update-node`" | killed, RB4 |
| M24 | Entry 9: Status as enforced | killed, RB4 |
| M25 | Rule 7: a board id back in Repair | killed, RB5 and RB6 |
| M26 | Rule 7: a board id back in Enforced by | killed, RB5 and RB6 |
| M27 | Rule 7: an M-block board id in Refuses or reports | killed, RB5 and RB6 |
| M28 | Entry 8 changed by one word, elements not regenerated | killed, RB6 |
| M29 | `tapestry-link-names-a-node.json` edited by hand, one word | killed, RB6 |
| M30 | `relationship-type-allowed.json` left as on staging | killed, RB6 |
| M31 | `element-fits-schema.js`: the header's sentence as on staging | killed, RB7 |
| M32 | `node-has-a-concept.js`: the header's sentence as on staging | killed, RB7 |
| M33 | `node-has-a-concept.js`: "rules check will run it." | killed, RB7 |
| M34 | `element-fits-schema.js`: "rules check and the property operations' reports use this form." | survived |
| M35 | `node-has-a-concept.js`: "rules check will call it over the graph." | survived |
| M36 | `element-fits-schema.js`: a board id after "reports" | survived |
| M37 | Preface: a board id after "`rules check`" | killed, RB1 and RB5 |
| M38 | Entry 9: "`rules check` doesn't" as "`rules check` does too" | killed, RB4 |
| M39 | Entry 9: Enforced by names `rules check` in place of `rules check-brain` | killed, RB4 |
| M40 | `node-has-a-concept.json` left as on staging | killed, RB6 |

Survived (10): finding 4 (M9, M10, M11, M16, M17, M21), finding 5 (M34, M35, M36), finding 6 (M13).

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. The preface and entries 2 and 9 say what the code does, firmware's four elements differ from staging only in the fields the rulebook changed, and the suite kills each change to which check runs which rule, a board id in the rulebook, and a stale or hand-edited element. The fix worth making before merge is finding 1: entry 8 now sends a reader to R1 for person nodes and placeholders, which R1 counts and doesn't name. Finding 3 is one clause of a comment. Findings 4 and 5 are small changes to the suite. Finding 2 is the owner's call.

## On PASS

- [ ] Finding 1 fixed and `node-has-a-concept.json` made again with `node src/firmware/graph-rules.js`.
- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.

## Fixes

Made after this review, tests first: the tightened suite failed on the branch as reviewed (RB3, RB8), then passed with the fix.

| Finding | Fix | Held by |
|---|---|---|
| 1. Entry 8 said the check names person nodes and placeholders | Entry 8's Check says R1 judges nearly the same: its two codes, what it leaves out, what it only counts in `notJudged`, that it names none of the person nodes and placeholders the rule's `violations` names, and that it sets aside word alone, not `graphContext`. The element is made again. | RB3, RB6 |
| 2. Entry 9's Status | Left to the rulebook's owner; the story's Decisions record the preface's definition and entries 1, 11 and 12. | — |
| 3. The `element-fits-schema.js` comment | It says the property operations judge an element as the node form does, with `_schemas.js`'s parts. | RB8 |
| 4. Present-word checks | RB2 to RB4 hold the exact sentences for R2's limits, R1's codes and what it leaves out, and entry 9's scopes. | RB2 to RB4 |
| 5. RB7 narrow | RB7 refuses any board id and any `rules check ... will` in the two headers. | RB7 |
| 6. A promise worded another way | RB5's pattern also catches "will judge", "is to run" or "is to judge", and "to come". Other wordings still pass, as review 97 found. | RB5 |
| 7. Small things; left items | The story is Done. The suites of rules 2 and 7 name no board task (RB8). `src/operations/rules/index.js` and the other rules' suites are left, as is the `TAGS` example. | RB8 |

The ten survivors were run again against the fixed suite, with one new mutant on a suite header: 11 of 11 killed (M9, M10, M11, M13, M16, M17, M21, M34, M35, M36; a suite header saying "will call").
