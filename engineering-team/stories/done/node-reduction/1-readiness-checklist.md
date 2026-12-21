# Story 1: A word's readiness checklist on Node reduction

**Status:** Done
**Created:** 2026-12-20
**Type:** Feature

**Epic:** `node-reduction` (#1), `engineering-team/epics/node-reduction.md`
**Book:** `engineering-team/audits/node-reduction-checklist/book.md` (acceptance frame)
**Loom:** none. The owner decides whether to file one.
**Branch:** `feat/explorer-node-reduction-tab`, in the worktree `.claude/worktrees/node-reduction-tab`. It already holds the placeholder tab, uncommitted.
**Source:** the owner's ask in conversation, 2026-12-20, his answers that day to seven questions, and his choice on the one conflict between them (below).
**Builds on:** `tapestry-explorer-nodes` #4 and #5 (a node's Advanced and its tabs), and `tapestry-explorer-read` #5 (a word's validation nodes and their marks). All three are Done and on staging and production.
**Guides:** the Explorer's design guide, words file and style guide bind as for every Explorer story. A string the words file lacks is marked *(new words)*. It binds once the owner approves it at this gate.

## Background

*Reduced* is one of a node's states in the owner's glossary: its data leaves its own properties for value nodes, and the node keeps its tapestryKey. Nothing in the product puts a node in that state yet. The owner wants a tab that will, when finished, say whether a node is already reduced and, if it isn't, reduce it. He wants it built one step at a time.

In his words: "When we're done, it will check to see whether the node is already reduced, and if not, it will provide the capability to make it reduced. There are several steps, and we will build the feature slowly, one step at a time. For starters, we need to check a few things. The user will see a checklist, and each one will show the result of the status check, including a green checkmark if it passes."

This story is that first step: the checklist. It covers the word's Tapestry JSON and each JSON Schema that judges the word. The tab came first, earlier the same day, as a placeholder at the owner's request: a third tab, "Node reduction", on a word's Advanced. This story puts the checklist in place of its placeholder sentence.

### The owner's answers, 2026-12-20

| # | Question | His answer |
|---|---|---|
| 1 | Should the word's verdicts be the word page's, so this tab and the word page's marks can't disagree? The word page judges the word's Tapestry JSON in the Tapestry LMDB, whole and strictly (D59). | Agree |
| 2 | Is a validation thread what it is today: the edge `IS_THE_JSON_SCHEMA_FOR` to a concept's header, then that concept's class thread down to the word? A concept with two JSON Schema nodes gives two entries. | Agree |
| 3 | Which copy of a JSON Schema node's JSON must exist? | "Look in the Tapestry JSON. Don't look anywhere else." |
| 4 | Does "validates properly" mean (a) usable as a JSON Schema, (b) passes its own validation nodes, one level deep, or both? | Both |
| 5 | What does it mean for a JSON Schema to be associated with a property tree? | Leave it as a placeholder for now. "It's complicated enough we need to discuss it." |
| 6 | What counts as a match between a property tree and its JSON Schema? | Discuss it too, as with 5 |
| 7 | A pass shows a green check, a fail a red cross with its reason and the findings folded under it, and a check that an earlier one blocks reads "not checked" in grey. Checks run when the tab opens, with "Check again". | Agree |
| 8 | Answers 1 and 3 conflict: the word page reads each JSON Schema from the schema node's json tag. Should this tab read each schema from its Tapestry JSON, the word page staying as it is (a), or should every place that shows marks switch too (b)? | "Go with (a)" |

## User-facing description

As the owner or an admin of an instance, when I open a word's Advanced and choose "Node reduction", I want a checklist that says whether the word's Tapestry JSON and each JSON Schema that judges it are in order, with a green check on each row that passes, so that I know whether the word is ready for the reduction steps still to come.

## Acceptance criteria

- [ ] **AC1. The checklist takes the placeholder's place.** Given a word, when the owner or an admin opens its Advanced on "Node reduction", then the tab shows the checklist, and no longer the placeholder sentence. The checks run when the tab opens. While they run, the tab reads "Checking…" *(new words)*. A button, "Check again" *(new words)*, runs every check again. A node that isn't a word still has no tab row, as today. Opening the tab, or checking again, changes nothing in the graph or the Tapestry LMDB.

- [ ] **AC2. The word's own row.** The first row reads "This node's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas" *(new words)*.
  - It fails, saying "The Tapestry LMDB holds no Tapestry JSON for this node." *(new words)*, when the Tapestry LMDB holds none for the word.
  - Otherwise it fails when any JSON Schema's "This node fits it" row (AC4) fails, saying "It fails {n} of its {m} JSON Schemas." *(new words)*.
  - Otherwise it could not be checked when any of those rows could not be checked, or when no JSON Schema has a validation thread to the word.
  - Otherwise it passes.

- [ ] **AC3. The list of JSON Schemas.** Below the first row stands the heading "JSON Schemas with a validation thread to this node · {n}" *(new words)*. Then comes one entry for each JSON Schema node from which a validation thread runs to the word (answer 2). These are the same nodes, in the same order, as the word page's card "Validation nodes". Each entry names the JSON Schema node, as a link to its own page, and the concept it is the JSON Schema for. When there is none, the list says "No JSON Schema has a validation thread to this node." *(new words)*.

- [ ] **AC4. Each JSON Schema's rows.** Every row of the tab that uses a JSON Schema reads it from that JSON Schema node's Tapestry JSON, and from nowhere else: the first row and each "This node fits it" included (answers 3 and 8). Under each entry stand these rows, in this order:
  1. **"Its Tapestry JSON is in the Tapestry LMDB"** *(new words)*. This reads the JSON Schema node's Tapestry JSON from the Tapestry LMDB, and from nowhere else (answer 3). It fails when the Tapestry LMDB holds none for the node, or holds something that can't be read as JSON.
  2. **"It is a usable JSON Schema"** *(new words)*. It passes when the JSON Schema that this Tapestry JSON holds can be used to check a document. When it can't, it fails with the reason. It could not be checked when row 1 fails.
  3. **"It fits its own JSON Schemas"** *(new words)*. The JSON Schema node is itself a word. This row judges its Tapestry JSON against each JSON Schema with a validation thread to it, as the first row judges the word. It fails naming each schema it fails, with the findings folded under it. It goes one level deep: the JSON Schemas that judge it get no rows of their own. It could not be checked when row 1 fails.
  4. **"This node fits it"** *(new words)*. This judges the word's Tapestry JSON against this JSON Schema. It fails with the findings folded under it. It could not be checked when row 1 or row 2 fails, or when the Tapestry LMDB holds no Tapestry JSON for the word.
  5. **"It has a property tree"** *(new words)* and
  6. **"Its property tree and it match"** *(new words)*. Both are placeholders until the owner has discussed them (answers 5 and 6). Each always reads "Not checked yet. This check is still to be worked out." *(new words)* with the grey mark. In this story they never pass or fail.

- [ ] **AC5. Marks.** Each row shows a green check when it passes, a red cross when it fails, and a grey mark when it could not be checked. These are the marks the word page uses, with its words "Passes", "Fails" and "Could not be checked" (W3). A row that fails or could not be checked says why in one line. A failing row's findings fold under it, closed at first, as on the word page.

- [ ] **AC6. Reading, failure, not found and refusal.** Each of these behaves as on the other two Advanced tabs. A read that fails shows the Explorer's failure panel with "Try again". A node gone since the page opened shows the not-found card. A refusal (not signed in, or neither owner nor admin) goes to the sign-in gate.

## Concepts touched

The checklist reads these firmware concepts and writes none of them. Each handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:json-schema`: JSON Schema. Each entry of the list is a node of it. Each such node is also a word, judged by the JSON Schema of its own concepts (AC4, row 3).
- `39998:<SBA>:word`: word. Its JSON Schema judges every word the graph joins to it, the JSON Schema nodes included.
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set` and `39998:<SBA>:class-thread`: the class thread a validation thread follows down to the word.
- `39998:<SBA>:property`: property. The property tree rows (AC4, rows 5 and 6) will read it once they are worked out. In this story they read nothing.

The Tapestry JSON is no concept. It sits in the Tapestry LMDB under each word's tapestryKey, and only the derive step writes it. The Architect resolves each handle on the instance at Architecture.

## Out of scope

- Whether the node is already reduced, and reducing it. Any write at all.
- The property tree checks beyond their placeholders (answers 5 and 6). They wait for a discussion with the owner.
- The JSON Schemas that judge a JSON Schema node get no rows of their own: one level only (answer 4).
- Building or rebuilding a missing Tapestry JSON. The checklist reports it and makes nothing (the Explorer only reads, D3).
- Storing any verdict. Each is worked out on each visit and kept nowhere (D57).
- Nodes that aren't words. They have no tab row, as today.
- The other places that show marks (the word page, a concept's Elements table, the Nodes tab's validation column) and the Stored JSON tab. This story changes none of them (answer 8). They still read each JSON Schema from its json tag, so while a schema's json tag and its Tapestry JSON differ, this tab and those marks can disagree. Moving every mark onto the Tapestry JSON would be a story of its own, if the owner wants it.

## Open questions

None. Which copy of a JSON Schema judges the word was settled on 2026-12-20: its Tapestry JSON, for every row of this tab (answer 8). The words marked *(new words)* bind with this story's approval.

## Deviations

Implementation, 2026-12-20. Judgment calls the ADR and its Amendment 1 leave open.

- **`Reasons` is exported from `ValidationNodes.jsx`.** It is a one-word change, so the tab's folds draw a check's reasons exactly as the word page does, rather than from a copy. The ADR's Implementation notes don't list that file.
- **A row's `line` is a list of parts `{ text, mono }`.** This was the test plan's open point 6, and the ADR allows either form. With parts, X277's {problem} is drawn in mono through `ValidationNodes.jsx`'s `Sentence`.
- **Row ids** (Amendment 1, point 6): `tapestryJson`, `usable`, `ownSchemas`, `nodeFits`, `propertyTree`, `propertyTreeMatch`.
- **Row 2's `problem` is `validatorFor`'s own words** ("the JSON schema doesn't compile: …"), without the node's label. The row already stands under its JSON Schema node.
- **Row 3's check of an own JSON Schema node whose schema text can't be had.** Its `problem` names that node as `checkOf`'s label does, then says why: it has no Tapestry JSON in the Tapestry LMDB, its Tapestry JSON can't be read as JSON, or it has no jsonSchema section.
- **The no-document test is copied from `check-node.js`.** It is one Cypher statement for a json tag, not shared code: the ADR's Option A accepts that `check-node`'s composition is repeated.
- **"Check again" shows only beside the checklist or its "Checking…" card.** It is disabled until an answer is in. A failed read shows the failure panel with its own "Try again", and a node that's gone shows the not-found card, so neither shows "Check again".
- **A row's mark, label, reason and fold are the row's direct parts**, laid out by a CSS grid. The reason and the fold sit under the label.
- **`_check.js`'s header comment gains a line for `validatorFor`.** Its code changes only by the export (Decision 4).
- **The design words guide.** The ADR fixes each string's text. These are mine: the "Where it stands" and "Fill slots" cells of 5.22, and its opening paragraph. The X count line reads "X1 to X268, X270 to X282", since X269 is retired. The RS9 note now says where RS9 shows: on the word page for a relationship record with no JSON document, and as this tab's first row's reason.
- **The CLI skill names the new read.** `clients/cli/skill/SKILL.md` lists `graph check-reduction-readiness` in its jobs table's Check row, and gives it a sentence in the Check section. `help-matches-answers` HM23 fails until the skill names every operation in the catalog. The ADR's Implementation notes don't list that file.
- **`explorerAddress.js`'s header comment no longer calls the reduction tab "a placeholder for now".** `ADVANCED_TABS` itself is unchanged from the owner's placeholder.

## Linked artifacts
- ADR: `engineering-team/decisions/done/node-reduction/0001-readiness-checklist.md`
- Test plan: `engineering-team/stories/done/node-reduction/1-readiness-checklist.test-plan.md`
- Review: `engineering-team/reviews/done/node-reduction/1-readiness-checklist.md` (PASS, 2026-12-20)

## Evidence

**On staging (2026-12-21, UTC).** At the owner's "Ship to staging", the story merged into staging at 03:54:51 UTC as `5a3e8f4e6` (TapestryProtocol/tapestry#546), together with the book's close.
- **Before the merge:**
  - Five of the six `stack-free-part` jobs passed on the PR's head, `2851ebc66`.
  - Part 4 failed one check, CI17g in `concept-integration`, at 1,139 ms against its 1 s bound. That head had merged staging before #545, the fix for CI17g, landed. The owner chose "Merge anyway", and the check was not run again (OPERATIONS § 15).
  - Staging's safe-to-merge check answered safe.
- **The deploy:** run 50724384295 succeeded in 1 minute 34 seconds.
- **The smoke test passed:**
  - Staging was stable after three polls, and Neo4j answered after three more.
  - Every page and public API answered 200, apart from `get-user-data`'s expected 504. Search found hits.
  - Staging serves `index-C_eLF8OG.js`. It holds X270, "Check again" and the property tree rows' placeholder words, and no longer X269.
  - The served API docs list `check-reduction-readiness`, and a signed-out call answers "Sign in as the owner or an admin".
- **In a Chrome session signed in on staging (Dark, desktop width),** on "JSON schema for the concept of dogs" (`a09bb14f-fc34-422b-8a0b-1b24940ff642`):
  - The first row reads "Fails", with "It fails 1 of its 3 JSON Schemas."
  - The three entries are json schema, validation tool and word, each with all six rows.
  - Both "Show details" folds opened, one on a failing "This node fits it" row and one on row 3's own checks, and showed "The field jsonSchema.definitions is missing."
  - "Check again" ran the checks again. The console showed no errors, and the two other Advanced tabs still render.
  - The owner's answer 8 shows here. The Stored JSON tab reads the json tag and fails the node against word's JSON Schema ("graphContext is missing"). This tab reads Tapestry JSON and passes it.
- **Records:** TapestryProtocol/tapestry#548 and #549 followed. #549 closed #548's CI17g row as a duplicate of `2026-12-21-ci17g-wall-clock-bound-flake`.

**On production (2026-12-21, UTC).** At the owner's "Promote to main", the story reached main through TapestryProtocol/tapestry#550. That PR's branch, `promote/node-reduction-2026-12-21`, was pinned at staging's `24f10e41f`.
- **The bundle:** #546, #548 and #549. `main` already held #545.
- **The merge:**
  - CI passed on that head: the six `stack-free-part` jobs, with part 4 including CI17g, plus `stack-free` and `main-source-guard`.
  - Production's safe-to-merge check answered safe, and the PR merged at 04:42:02 as `e1ced147a`.
- **The deploy:** run 50729921981 succeeded, 04:42:14 to 04:44:01.
- **The smoke test passed:**
  - Production was stable after three polls, and Neo4j answered after four.
  - The same pages and public APIs answered 200, `/explorer` among them, apart from `get-user-data`'s expected 504. Search found hits.
  - Production serves `index-C_eLF8OG.js`, the bundle staging was checked on. It replaced `index-BtvxTrVM.js`.
  - The served API docs went from 90 paths to 91, adding exactly `check-reduction-readiness`. It refuses a signed-out call.
- **In a Chrome session signed in on production,** on "JSON schema for the concept of dogs" (`62340231-1ab6-4766-bf24-b37be410461c`): the same three entries and the same marks as on staging, with no console errors. The other two Advanced tabs and the word's card "Validation nodes" still render.
