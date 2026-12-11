# Review: Story 97, the rulebook's rules 7 and 10 say how each is checked over the whole graph

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...HEAD` (three commits over `81599aa3d`: the story and test plan `654d759b9`, the failing tests `87c68819a`, the change `3a168edbf`).

## Quality gates

- [ ] `npm test` and the whole of `node test/operations.test.js`: not run here. The pull request's CI runs them.
- [x] `node test/operations/graph/rules-7-10-check-fields.test.js`: 5 passed, 0 failed, 0 skipped.
- [x] `node test/operations/graph/list-misfits.test.js`: 25 passed, 0 failed, 0 skipped.
- [x] `node test/graph-rules-builder.test.js`: 26 passed, 0 failed, 0 skipped.
- [x] `node src/firmware/graph-rules.js --check`: 0, "the 12 items in firmware/active/concepts/graph-rule/elements are current".
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] Failing first: read, not run. On `81599aa3d` both Check fields hold "judges one concept's elements now", "will run it" and a board id, and neither cites ADR 0078, so RC1 to RC4 fail there. RC5 passes before and after, as the test plan says.
- [x] 36 mutation runs in the worktree, one at a time, each file put back with `git checkout` after its run. `git status --short` was empty after the last. Section Mutations lists them.
- [x] The reviewer read the whole diff, the story, its test plan, `list-misfits.js`, `_allMisfits.js`, the rule files under `src/operations/rules/`, `src/operations/catalog/rules/` (`check.js`, `check-brain.js`, `_rules.js`), `src/operations/brain-rules/` (`index.js`, `enumerated-value-allowed.js`), the node outcomes in `src/operations/catalog/lifecycle/_seed.js`, and the rows for `check`, `check-brain`, `list-misfits` and `seed-firmware` in `docs/GRAPH_OPERATIONS_CATALOG.md`.

## Spec and ADR adherence

- [x] **AC1, rule 7.** Each claim of the new sentences holds against the code.
  - With a concept, list-misfits judges that concept's elements; with none, every concept in one walk (`src/operations/catalog/graph/list-misfits.js:88` and `:93`; the walk is `_allMisfits.js:107`).
  - "Every node a concept's class thread reaches": `_allMisfits.js:16`, the nodes the point of view keeps.
  - "Each of those concepts that has a schema": a concept with no JSON schema node is judged against nothing (`_allMisfits.js:18`, `:241`).
  - "Once, with its concepts and findings": `fold` builds one entry for a node (`_allMisfits.js:230`), and the result schema has `concepts` (`_allMisfits.js:78`).
  - "Firmware's own nodes in a list of their own": `_allMisfits.js:128` and `:205` (see finding 5).
  - "From the owner's point of view or every author's": `list-misfits.js:91`.
  - "Neither `rules check` nor `rules check-brain` runs it": `src/operations/rules/element-fits-schema.js` declares no scan, the only rule files that do are `set-has-a-parent.js:104`, `property-has-one-parent.js:256` and `word-types-hold-concept-keys.js:150`, and `rules check` runs only rules with a scan (`src/operations/catalog/rules/_rules.js:88`). check-brain's 15 rules hold no element-fits-schema (`src/operations/brain-rules/index.js:40` to `:66`; `check-brain.js:61`).
- [x] **AC2, rule 10.** `src/operations/rules/enumerated-value-allowed.js` declares no scan, and `rules check`'s own help lists the rule under `no-scan` (`src/operations/catalog/rules/check.js:44`). `rules check-brain` runs the copy kept in `src/operations/brain-rules/enumerated-value-allowed.js`, whose scan over the graph lists the elements of every concept with an enumerated field (lines 12 to 16). A value is judged from the owner's point of view whatever `pov` is (`list-misfits.js:91`).
- [x] **AC3.** Neither Check field holds "will run it", "not built yet" or a board id.
- [x] **AC4, firmware's copies.** In each of the two element files one line changed. Parsed and compared key by key with the copy at `81599aa3d`, the only key that differs is `graphRule.check`. `--check` answers 0, so the files are what the generator makes.
- [x] **AC5 and AC6.** RC5 holds three sentences of list-misfits' help. LM23 passes, and its message no longer says one concept.
- [x] **Nothing else changes.** Seven files: the rulebook, the two element files, the story and plan, the new suite, one message in `list-misfits.test.js`. No file under `src/` changed.
- [x] **The catalog, BIBLE and the skills agree.** `docs/GRAPH_OPERATIONS_CATALOG.md:70` already says `rules check` has no scan for either rule, and its rows for `check` (`:163`) and `check-brain` (`:164`) name the rules each runs. `BIBLE.md:504` names list-misfits and promises no `rules check` run. Nothing under `.claude/skills/` or `plugins/` names either rule.
- [x] **seed-firmware.** Read, not run. A node's outcome comes from the digest of its own content (`_seed.js:118` to `:132`, `:360` to `:363`). Only these two nodes' JSON differs, so on an instance seed-firmware installed, with neither node edited, the next run answers these two `changed` and the rest `unchanged` (see finding 6).
- [x] **Hard rules.** No person's name and no board id is in the added lines or the three commit messages.

## Findings

### Blocking

None.

### Non-blocking

1. **Rule 10's own Enforced by field still promises the run its Check field now denies.** `docs/GRAPH_RULES.md:165`: a source changed by another write "can let through a value that no longer names an element, which `rules check` will find". Two lines above, the new Check field says "`rules check` doesn't run it". Firmware's copy has both sentences (`enumerated-value-allowed.json:19` and `:21`). The story's Out of scope names "the other ten entries", and this is a field of one of its own two, so rule 10 keeps the contradiction the story set out to remove.

   Fix: reword the clause to name what does find such a value, `graph list-misfits` or `rules check-brain`, and regenerate the element; or name the field in Out of scope with the story that follows.

2. **RC3's search for a board id knows five block letters.** The pattern is `[ADEGK]` (`rules-7-10-check-fields.test.js:73`). An id of an M block or a B block put into either Check field passes the suite (M34, M36).

   Fix: match any capital letter before the digits.

3. **RC3 holds two phrases, so a promise worded another way passes.** "`rules check` is to judge it later" added to rule 7 survives (M14). A test can't close this in general; the reviewer of a later change to these fields has to read for it.

4. **Four clauses of the new sentences are held by no assertion.** Each can be dropped, the element regenerated, and the suite stays green: rule 7's "against each of those concepts that has a schema" (M9), "or every author's" (M12), "and lists each node that fails any of them once, with its concepts and findings" (M13), and rule 10's "from the owner's point of view whatever nodes it lists" (M23). AC1 asks the field to say what list-misfits does with no concept, and the test plan's RC1 row lists fewer clauses than the field has.

   Fix: add the four to `holdsBothModes` or to RC1 and RC2, or say in the test plan that they are held by review.

5. **"Firmware's own nodes in a list of their own" leaves two things out.** The nodes firmware installs for the links between its sets aren't in that list yet and come in `elements` (`list-misfits.js:93`). Both lists also name nodes that couldn't be judged, with no findings (`list-misfits.js:90`). The Check field is true as far as it goes. Nothing to fix unless the field is reworded for finding 1.

6. **Small things.**
   - The story's Decisions liken the seed-firmware run to "any change to the code that builds firmware's nodes". Here two firmware files changed, so the answer's source digest changes too, which the catalog's row says a code change doesn't do (`docs/GRAPH_OPERATIONS_CATALOG.md:218`). A node the owner edited answers `kept`, not `changed` (`_seed.js:365`). One sentence in the story covers both.
   - RC5 reads `list-misfits.js` as text, so a sentence in a comment would satisfy it. Loading the declaration and reading its `description` closes that.
   - The story's `**Status:**` is `Draft` and its six criteria are unticked.

### Left

1. **Six other fields of the rulebook still say `rules check` will run a rule it has no scan for.** The Check fields of `relationship-type-allowed` (`docs/GRAPH_RULES.md:58`), `field-mark-allowed` (`:80`), `concept-slug-unique` (`:93`), `class-thread-acyclic` (`:104`) and `node-has-a-concept` (`:141`), and the Enforced by of `tapestry-link-names-a-node` (`:154`, "nothing yet. `rules check` will", where `rules check-brain` runs that rule today). Each names a board id, and so does the rulebook's line 9. The story puts the other ten entries out of scope. They want a story of their own, since firmware takes each to every instance.
2. Comments in `src/operations/rules/` still say `rules check` will run or uses a rule: `element-fits-schema.js:27`, `node-has-a-concept.js:19`. The folder is protected and the story changes no code.
3. Rule 7's Refuses or reports and Repair fields name board ids (`docs/GRAPH_RULES.md:129`, `:131`). AC3 covers the Check fields only.

## Mutations

Each run changed one thing and ran `node test/operations/graph/rules-7-10-check-fields.test.js`. M1 to M26 and M34 to M36 changed a Check field in `docs/GRAPH_RULES.md` and then regenerated firmware's elements, so RC4's `--check` passed and only the words were tested. M27 to M33 regenerated nothing.

36 runs, 29 killed and 7 survived.

| Id | Change | Result |
|---|---|---|
| M1 | Rule 7: drop "firmware's own nodes in a list of their own" | killed, RC1 |
| M2 | Rule 7: "`rules check-brain` runs it too; `rules check` doesn't" | killed, RC1 |
| M3 | Rule 7: drop the ADR 0078 citation | killed, RC1 and RC4 |
| M4 | Rule 7: drop the ADR dlist-watchlist/0003 citation | killed, RC1 |
| M5 | Rule 7: "every node a concept's class thread reaches" as "every element" | killed, RC1 |
| M6 | Rule 7: the old "`rules check` (board id) will run it over the whole graph." added back | killed, RC3 |
| M7 | Rule 7: an A-block board id after "`rules check`" | killed, RC1 and RC3 |
| M8 | Rule 7: an M-block board id after "`rules check`" | killed, RC1 only, by the broken phrase |
| M9 | Rule 7: drop "against each of those concepts that has a schema" | survived |
| M10 | Rule 7: "With a concept named" as "With one" | killed, RC1 |
| M11 | Rule 7: "With none" as "Otherwise" | killed, RC1 |
| M12 | Rule 7: drop "or every author's" | survived |
| M13 | Rule 7: drop "and lists each node that fails any of them once, with its concepts and findings" | survived |
| M14 | Rule 7: add "`rules check` is to judge it later." | survived |
| M15 | Rule 7: drop "That is the rule's only check over the whole graph" | killed, RC1 |
| M16 | Rule 10: `rules check` and `rules check-brain` swapped | killed, RC2 |
| M17 | Rule 10: drop "`rules check` doesn't run it" | killed, RC2 |
| M18 | Rule 10: "over the whole graph too" as "over one concept" | killed, RC2 |
| M19 | Rule 10: "in a node form not built yet, and report each such value" added back | killed, RC3 |
| M20 | Rule 10: drop the ADR 0078 citation | killed, RC2 and RC4 |
| M21 | Rule 10: "when none is" as "otherwise" | killed, RC2 |
| M22 | Rule 10: "judges one concept's elements now" added back | killed, RC2 and RC4 |
| M23 | Rule 10: drop "from the owner's point of view whatever nodes it lists" | survived |
| M24 | Rule 10: "firmware's own copy of this rule" as "this rule" | killed, RC2 |
| M25 | Rule 10: drop "when a concept is named" | killed, RC2 |
| M26 | Rule 10: "`rules check` will run it." | killed, RC2 and RC3 |
| M27 | `element-fits-schema.json` left as on staging | killed, RC4 |
| M28 | `enumerated-value-allowed.json` left as on staging | killed, RC4 |
| M29 | `enumerated-value-allowed.json` edited by hand, one word | killed, RC4 |
| M30 | Rule 7 changed in a word no assertion reads, elements not regenerated | killed, RC4 |
| M31 | list-misfits' help: "rules check scans both" | killed, RC5 |
| M32 | list-misfits' help: "Both judge element-fits-schema" | killed, RC5 |
| M33 | list-misfits' help: drop "enumerated-value-allowed among them" | killed, RC5 |
| M34 | Rule 7: an M-block board id after "With none" | survived |
| M35 | Rule 10: an A-block board id after "when none is" | killed, RC3 |
| M36 | Rule 10: a B-block board id after "when none is" | survived |

Survived (7): finding 2 (M34, M36), finding 3 (M14), finding 4 (M9, M12, M13, M23).

## Fixes

Made by a Claude agent acting as Developer, on the same branch, after the review.

| Finding | What it became |
|---|---|
| 1 | Fixed once approved: rule 10's Enforced by says a value let through by two writes at once is one "which `graph list-misfits` and `rules check-brain` find", and firmware's copy was made again. The story gains AC7, held by RC6. |
| 2 | RC3 matches a board id with any capital letter. Kills M34 and M36. |
| 3 | Left: the suite holds the two promises the old text made, and review holds the rest. |
| 4 | RC1 holds "against each of those concepts that has a schema", "or every author's" and "lists each node that fails any of them once, with its concepts and findings"; RC2 holds "from the owner's point of view whatever nodes it lists". Kills M9, M12, M13 and M23. |
| 5 | Left: the clause is true as far as it goes, and the link nodes are story 95's. |
| 6 | The story's seed-firmware sentence says the run compares each node's content, and that an edited node answers `kept`. RC5 stays a text check of the declaration. The story's Status is Done and its criteria ticked. |
| Left | Out of scope now names the six other entries that promise a `rules check` run, and rule 7's board ids in Refuses and Repair. |

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. Every claim of the two new sentences holds against the code, the two firmware elements differ from staging in their `check` text alone, and the suite kills each change to the claims that matter most: which of the two checks runs which rule, both modes of list-misfits, the two ADRs, a stale or hand-edited element. The fix worth making before merge is finding 1, since rule 10's Check and Enforced by fields contradict each other. Findings 2 and 4 are small changes to the suite.

## On PASS

- [x] Story `**Status:**` flipped to `Done` and its criteria ticked, with the fixes.
