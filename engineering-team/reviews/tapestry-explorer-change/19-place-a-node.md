# Review: Story 19 — Place a word in a concept, and take it out

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff nousclawds4/staging...A12.7-place-a-node` at `1b7af4bc7`. The merge base is `f56f01af4` (staging after PR #488, make-a-concept). Commits: story, design `cf3ca70ab`, ADR, redraw `300e56ea5`, failing tests `6b19a1850`, staging merged in `bf069f07d`, implementation `62dccbafd`, test-side fixes `1b7af4bc7`. `nousclawds4/staging` has since moved to `230634e8b` (PRs #489 sets and #490 create-element tolerate); see non-blocking 3.
**Story:** `engineering-team/stories/tapestry-explorer-change/19-place-a-node.md` (its 13 Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0019-place-a-node.md` (Accepted; owner decisions 1 to 3)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/19-place-a-node.test-plan.md` (with "Changed during implementation")
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, subsection "Placing a word in a concept, and taking it out (A12.7)", decisions 33 to 37; words file section 4.9 (CH5, CH6, CH14, CH48, CH143, CH220 to CH244 and the shared rows); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/PlaceInConcept.dc.html`, read as CSS and markup, and the redrawn `Main`, `MoveElement` and `Refused`.
**Verdict:** PASS

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree of `A12.7-place-a-node` at `1b7af4bc7`, with `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty" in the run records). The machine was heavily loaded by other runs (load average about 110 on 32 CPUs), which matters for the full gate below.

- [x] **Every Explorer suite, one by one** (`node test/tapestry-explorer-*.test.js`): 66 suites, every one exited 0; 806 tests passed, 0 failed. Among them:

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/tapestry-explorer-place-node-lib.test.js` (PC1 to PC12, PW1) | 13 | 0 |
  | `test/tapestry-explorer-place-node.test.js` (PL1 to PL20) | 20 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4 changed) | 11 | 0 |

- [x] **The operation suites named for this story** (`node <file>`, each exit 0):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/place-a-node.test.js` (PN1 to PN7) | 7 | 0 |
  | `test/operations/graph/add-to-concept.test.js` | 60 | 0 |
  | `test/operations/graph/add-to-concept-tolerate.test.js` | 19 | 0 |
  | `test/operations/graph/remove-from-concept.test.js` | 36 | 0 |
  | `test/operations/graph/list-node-concepts.test.js` (NC6 relaxed) | 10 | 0 |
  | `test/operations/graph/list-concepts.test.js` (LC1 relaxed) | 20 | 0 |
  | `test/operations/graph/list-concepts-one.test.js` (LO1 relaxed) | 15 | 0 |
  | `test/operations/graph/list-concepts-placement.test.js` | 14 | 0 |
  | `test/operations/graph/list-concepts-agent-through-cli.test.js` | 1 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 |

- [x] `bash scripts/harness-lint.sh`: clean (0 violations).
- [x] **`npm test`, stack-free** (`BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at `http://127.0.0.1:9`, a closed port), on the branch and on the merge base under the same load:
  - Branch: `20261216T000557Z-1452545-71eb started 2026-12-16T00:05:57.637Z on 1b7af4bc+dirty — FAIL, exit 1, 12714 passed, 299 failed, 542 skipped, 717/717 suites` (50 suites failed).
  - Merge base `f56f01af4`: `20261216T001551Z-1837324-f955 started 2026-12-16T00:15:51.309Z on f56f01af+dirty — FAIL, exit 1, 12682 passed, 291 failed, 542 skipped, 714/714 suites` (45 suites failed).
  - The 45 suites that fail on the base fail on the branch too (open-ranking, goals, tagging-edges, task-queue, export/nostr, rules/check-brain and the rest): this machine's failures, none touched by the diff.
  - Five failed on the branch only: `operations/graph/batch-agent-through-cli`, `operations/graph/delete-concept`, `operations/graph/delete-concept-agent-through-cli`, `operations/graph/delete-set` and `operations/lifecycle/seed-firmware`. Each failure was "the harness timed out after 100000 ms" or a child that exited with no output. Rerun alone on the branch, all five pass: 3/0, 58/0, 2/0, 31/0 and 45/0. They are load timeouts, not this branch's.
  - The three new suites pass inside the gate.
- [x] `npm run test:playwright`: not run; the browser check below stands in for it, as for stories 4 to 15.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI was built with `vite build` for the browser check; it built clean.)

**Browser (brain-fresh, `http://127.0.0.1:32869`, read-only).** The branch's `src/` and a fresh `vite build` were copied into the container and the control panel restarted, inside `flock` on the shared brain-fresh lock. Playwright signed in as the owner by a stubbed auth answer; every GET went to the container's loopback, and every non-GET was answered in the script and never reached the instance (the record lists 40 such: 25 of the page's own delete-node dry runs and the 15 take-outs pressed). Nothing was written to any graph; brain-tapestry was not touched. Rover (in **dog** alone) and Thomas Nagel (in **person** and **philosopher**, plus **word**), in Light and Dark at 1440 px, Light at 900 px, Light and Dark at 760 px:

| What was checked | Found |
|---|---|
| Rover's last-concept line | CH241 under the line's text at every width (its block 768 px, the prose width, at 1440 and 900; 646 px at 760), then "Add Rover to a concept" and "Delete Rover…"; no "Remove Rover from dog" |
| Target heights | every control of the card 44 px |
| Add card opens | focus on "Choose a concept"; the head's CH5 in the body colour and semibold |
| Concept chooser | 400 px wide, set against the pick (480 px), every row 44 px on one line; dog and word absent; caption CH224 |
| Cancel | closes the card; focus back on "Add Rover to a concept" |
| Nagel at 1440 px | each CH6 at the right end of its line, beside its text; the **word** line has no control |
| Nagel at 900 and 760 px | each CH6 under its text, flush with its left edge, 44 px high |
| Side scroll | 0 px at every width, card open or closed |
| Removing (answer held 2.5 s) | the pressed control reads CH236, `aria-disabled="true"`, keeps focus; the other CH6 and the head's CH5 `aria-disabled="true"`, muted |
| Removed | toast CH237 then CH238's one-field form with `school` in mono, "See the change", "Close"; focus on the card's title |
| `other-concept` | panel under the lines: CH48's title, CH244 naming **person** and the set, "Remove Thomas Nagel from person"; focus on the panel title; philosopher keeps its CH6 |
| `author-claim` | panel: CH243 with `abcdef01…`; philosopher's CH6 gone |
| A customer or a guest | the gate stands in place of the page; no CH5 or CH6 anywhere |

The operation's own words (`error`) never showed. Screens are in `/tmp/claude-1000/s/600391402919/scratchpad/review9-browser/`.

## Spec adherence
- [x] Every acceptance criterion has a passing test. The plan's coverage map holds: AC1 (PN1, PN2, PC2, PC3, PL1 to PL3), AC2 (PN3, PN4, PC4 to PC6, PL4 to PL7), AC3 (PC7, PL8 to PL11), AC4 (PL12), AC5 (PN5, PN6, PC11, PC12, PL13), AC6 (PC8, PC9, PL14 to PL16), AC7 (PC3, PL3, PL10, PL15, PL18), AC8 (PN5, PN6, PC10, PC12, PL17, PL18), AC9 (PN7, PL19), AC10 (PW1, PL1, PL20, and the browser check above for what Node cannot measure).
- [x] No criterion is silently dropped. Criterion 7's "Delete Rover…" is wired to staging's delete confirmation (ADR Decision 11, `useDeleteWord.press(opener)`); what the confirmation itself does belongs to the delete-node suite, as the plan says.
- [x] No behaviour added that isn't in the story. The two read fields and four refusal fields are the ADR's (Decisions 2 to 4).

Points the hand-off asked to check with care:

- **The last concept is never offered as a take-out.** `explorerChange.lineStates` (`src/lib/explorerChange.js`) gives `last` whenever exactly one line is not reserved, before any refused-set check, and `WordConcepts.jsx:217–231` draws CH241 with CH5 and, where the title row shows it, CH14 for `last`, and CH6 only for `remove`. No write is sent from that line (PL3, and the browser).
- **A firmware-held membership shows no control after its first refusal.** `takeOutRefusal` sets `hide` for `firmware-membership` and `author-claim`; `placing.refuse` adds the concept to a per-visit set held in `OneWord` (`WordPage.jsx`, `usePlacingMemory`), so it survives the card's re-read (PL17; browser for `author-claim`). Learning it from a first refusal is the ADR's Option A, which the guide and criterion 8 design; no pre-check exists, by decision.
- **The operations' answers are unchanged** but for `list-node-concepts`' `takesMemberships` (always present, required in the result schema) and `list-concepts`' rows' `takes` (only with `takes=true`). `theNode` and `theConcept` now choose by `memberRefusal` and `addRefusalOf`; I walked both against the old branches and they refuse the same codes in the same order with the same messages, which add-to-concept's 60 and remove-from-concept's 36 tests confirm.
- **Refusal fields.** `holder` is passed only by add-to-concept's `name-in-use` (`add-to-concept.js:175`), `author` only by `author-claim` and `other`/`via` only by `other-concept` (`remove-from-concept.js:128`, `:137`). No other `refusal(...)` in `src/operations` passes an `author`, `other` or `via` extra, so adding `author` to `EXTRA_FIELDS` changes no other operation's body. `answerOf` passes them on and never `error` (PC12).
- **The take-out toast names the fields that went** (`takeOutFields` keeps the section's keys but `name` and `slug`; CH238 one or many; mono through `fillRuns`): PC8, PC9, PL15, and the browser.
- **Moving in two steps** works through the existing operations alone: PN7 on the operations, PL19 on the page.
- **The 15 copied sentences.** `PLACE_WORDS` (`explorerChange.js`) holds CH43, CH47, CH48 (title and sentence), CH52, CH54, CH64, CH72, CH228, CH232, CH233, CH237, CH238 (both forms), CH242, CH243 and CH244. Each reaches a test that compares the rule's output with the words file read at run time: CH72 and CH64 in PC7; CH228 in PC6; CH237 and both CH238 forms in PC9; CH48, CH242, CH243, CH244, CH43, CH47, CH52 and CH54 in PC10; CH232, CH233 in PC11. I also compared each copy with `explorerWords.js` directly: all 15 are the same text (three differ only in being a string where `WORDS` keeps an array).
- **Words verbatim.** PW1 holds CH5, CH6, CH143, CH48 and CH220 to CH244 in `explorerWords.js` to the words file; the page reads every other string from `WORDS`.
- **No hardcoded SBA pubkey.** No 64-hex literal or `82b75e47` is added anywhere under `src/`, `ui/`, `clients/` or `docs/`.
- **No control or write for a reader without rights.** `placeShown` needs `canChange('owner-and-admins', role)`, a place `as: 'element'` and `takesMemberships === true`; with it false, `WordConcepts` draws no head control, no line control, no panel and no add card, and list-concepts is never read (PL2: a signed-in reader, no role, a graph rule's element, a superset). In the browser a customer and a guest meet the gate.

## ADR adherence
- [x] Files changed match the implementation notes: the server files, `explorerChange.js` and `explorerWords.js`, `WordConcepts.jsx`, the new `PlaceAddCard.jsx`, `PickButton.jsx` and `ConceptFieldInputs.jsx`, `Chooser.jsx` (exports `ChooserCard`; `Chooser` itself unchanged), `ChangeFailure.jsx` (`ways`, `titleRef`), `readAll.js` (`refresh`), `WordPage.jsx`, `WordOverview.jsx`, `useDeleteWord.js` (`press(opener)`), `explorer.css`, and the two docs. `ChangeForm.jsx` and `Toast.jsx` are untouched: story 15 landed first and brought `className` and `tick` (Decision 15).
- [x] One file outside the plan: `NewElementForm.jsx:53` now exports `useSourceNames` (Deviation 7), where Decision 7 said the file would not change. See non-blocking 1: accepted.
- [x] Layering: pure rules in `src/lib/explorerChange.js` with no `require()` (CL1 still holds), thin React around them. No page reads an operation's message.
- [x] No new dependency.
- [x] Decision 14's redraws are a `design:` commit (`300e56ea5`) before the code; Main and Refused (and MoveElement) now draw CH241 with CH5 and CH14 in dog's line, and Refused keeps its panel as the `last-concept` fallback. Decision 13's narrow fix `.explorer-place-text { flex: none; width: 100% }` is in the 1023 px block and in PlaceInConcept's own `<style>` (line 49), and PL20 pins both.

**The Implementer's two layout rules beyond the drawing** (judged against PlaceInConcept's CSS, per ledger `2026-12-15-restated-design-loses-details`):

1. **The last concept's line stacks at every width** (`explorer.css:3121`, `.explorer-place-line-last`). The drawing's `.pc-say` is `flex: 1 1 100%; max-width: var(--container-prose)` inside a `.pc-line` that wraps, in a card that is itself prose wide (`section ... max-width: var(--container-prose)`, PlaceInConcept line 110). There the sentence can never fit beside the text, so it always sits under it. The built card is as wide as the page's other cards; with the drawing's rule alone, the max-width clamp lets the 768 px sentence sit beside the text at 1280 px. Stacking reproduces what the drawing shows. **Matches the intent.**
2. **The chooser's list takes the pick's width** (`explorer.css:3155`, `.explorer-place-pick .explorer-chooser-wrap { position: static }`). The drawing's `.chooser` is `position: absolute; width: min(400px, 100%)` inside `.pc-pick`, which is `position: relative; max-width: 480px`, so the list is 400 px wide and set against the whole pick. Without the rule, the shared `.explorer-chooser-wrap` became the containing block and the list was as narrow as the button. The browser measures 400 px at x of the pick, rows on one line. Scoped to `.explorer-place-pick`, so story 4's field chooser is unchanged. **Matches the intent.**

## Concept-graph integrity
- [x] Handles: none written in code; the concepts touched (`concept-header`, `superset`, `set`, `json-schema`, `word`) are reached through the operations, and the assistant key is never named.
- [x] No concept definition changes; no firmware reinstall needed (ADR, Consequences).
- [x] N/A for orientation: the change reads the existing operations.

## Things tests can't catch
- [x] No secrets in committed files.
- [x] No leftover debug logging, `debugger`, TODO or FIXME in the added lines.
- [x] No commented-out code.
- [x] Error paths: every take-out refusal leaves the line's state as the table says; a refused add keeps the concept, set and fields; a 401 or 403 goes to the gate.
- [x] Concurrency: presses while a change is out are ignored (`busy`; `useChange` answers `null` to a second send). The races the story names (`already-element`, `already-removed`, `last-concept` from another reader) each re-read. See non-blocking 2 for one focus edge.
- [x] Security: inputs go through the operations' own validation; nothing new is accepted at a boundary.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.

## Product-guide adherence
- [x] Copy matches the words file verbatim (PW1, PC6 to PC11, and the 15 copies above).
- [x] Design-guide patterns honoured: tokens only and no motion in the place block (PL20); 44 px targets (measured above), the 2 px outline (not re-measured by me; the Implementer's run at `/tmp/claude-1000/s/600391402919/scratchpad/smoke9/run.out` records `solid 2px` in Light and Dark), muted `aria-disabled`, nothing red but a failure panel; designed reading, failed and empty states for both choosers (PL5, PL6).

## Findings

### Blocking

None.

### Non-blocking

1. **`ui/src/pages/explorer/NewElementForm.jsx:53`** — `useSourceNames` is now exported, where ADR Decision 7 said `NewElementForm` would not change. The change is one keyword, the form's behaviour is the same, and the alternative (a second copy of the hook in `ConceptFieldInputs.jsx`) would be worse. Story 10 (`A12.8-edit-a-word`) makes the identical one-line change: `git merge-tree --write-tree A12.7-place-a-node A12.8-edit-a-word` lists eleven conflicting files, and `NewElementForm.jsx` is not among them, so the two exports merge cleanly. Accepted. Optional later: move the hook to a module of its own once both stories have landed.
2. **`ui/src/pages/explorer/WordConcepts.jsx:132–142`** — the focus effect waits until both the card's read and the page's read have answered again (`read.value !== f.card && order !== f.order`). If the quiet page re-read fails, `WordPage.jsx:224–227` keeps the old data, `order` never changes, and the pending target stays set until some later re-read, when focus would move unasked. Separately, when an add moves the word between `CheckedWord` and `UncheckedWord`, the card remounts without its data, the head's CH5 is not drawn yet, and focus falls to the title instead of the opener (decision 37 says the opener). Both are edges off the tested path (PL9, PL10 hold the usual case). Optional: clear `placing.focus` when a quiet re-read fails, and wait for `data` before falling back to the title.
3. **Merges ahead.** Staging has moved to `230634e8b`; a trial merge conflicts only in `ui/src/pages/explorer/explorer.css`, where both sides append a block at the end of the file (story 11's sets block and this story's place block), a keep-both resolution. Story 10's branch conflicts with this one in eleven files (the words file, the guide, `canvas.json`, `explorerChange.js`, `ChangeFailure.jsx`, `WordOverview.jsx`, `WordPage.jsx`, `explorer.css` and the rest); whichever lands second resolves them.
4. **`product-team/guides/tapestry-explorer-wireframes-phase2/canvas.json:109`** — the renumbering to "13 ·" is consistent on this branch: no other file on it names this story's board by number (searched the guide, the story, the ADR, the tests and every `.md`, `.js`, `.json` and `.html`). But the sibling branches number boards on their own: `A12.9-a-concepts-properties` also titles its board "13 · A concept's properties…", and `A12.8-edit-a-word` titles its board "12 · Editing Rover's fields…" beside staging's "12 · New concept". Whoever merges second renumbers again.
5. **`src/operations/openapi.js:31`** — `REFUSAL_SCHEMA.holder` declares `name` and `key` as strings, but `name-in-use` sends `key: null` (and `name: null` when the other element has none). The description says "key null"; the schema's properties do not say nullable. Optional: mark both nullable, as `other` and `via` mark `name`.
6. **The concept chooser lists firmware concepts** such as class thread, channel, graph, node type and json data type (browser, 44 rows on brain-fresh), because `add-to-concept` accepts them and `takes` agrees with it (PN3). That is what design decision 34 asks: leave out only what the operation refuses every time. Whether a word should be offered those concepts is a product question for a later round, not a defect here.
7. **`ui/src/pages/explorer/WordConcepts.jsx:249`** (and `PlaceAddCard.jsx`'s panel) — the panel sentence is filled with names first and then passed through `fillRuns`, so a word or concept name containing `**` or a backtick would be read as bold or mono marks. An edge with real names; the same pattern stands in story 15's panels.
8. **`src/operations/catalog/graph/list-node-concepts.js:41`** — `takesMemberships` adds a node read and `lookedAfterElsewhere`'s concepts-and-headers read to every call, including a read-only visitor's page. Unmeasured, as the ADR records; worth a look if word pages slow down.

### Harness friction
1. Parallel branches of one epic number the shared canvas's boards independently (non-blocking 4): three branches now claim 12 or 13. A rule that board numbers are assigned at merge, or a board name in place of a number, would stop the renumbering churn.
2. The full gate on a machine shared with several other agents' gates times out long operation suites (five here, all passing alone). Comparing against the merge base under the same load, and rerunning the branch-only failures alone, separated them; the README's gate section could say that this is the expected way to read a loaded run.

## Verdict
**PASS**

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place.
- [x] Completion detection performed; the result is reported in the chat, not here.

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff f48efb533..03eed2a00` (round 1's PASS to the branch head), four commits: `ba442219d` merges staging `230634e8b` (sets, create-element tolerate); `f808b877b` renumbers story 9 to story 19 and ADR 0009 to 0019; `da7f8c257` renames this story's set rule to `placeSetChoices`; `03eed2a00` merges staging `66d2aee45` (move an element, story 10, ADR tapestry-explorer-change/0010, PR #491; A10.39 rulings, PR #492).
**Focus:** the combined card "Concepts {name} is an element of", which story 10 and this story both rewrote (story Deviation 15).
**Verdict:** CHANGES_REQUESTED

### Quality gates (run by reviewer, not trusted)

Run in a detached worktree at `03eed2a00`, `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty"), `BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at `http://127.0.0.1:9`. Load average about 32 on 32 CPUs.

- [x] **Every Explorer suite, one by one** (`node test/tapestry-explorer-*.test.js`): 68 suites, all 68 exited 0; 846 passed, 0 failed. Among them `place-node-lib` 13/0, `place-node` 20/0, `move-element` 12/0, `wiring` 11/0.
- [x] **Operation suites**, each exit 0:

  | Suite | Passed | Failed |
  |---|---|---|
  | `place-a-node` | 7 | 0 |
  | `add-to-concept` / `add-to-concept-tolerate` | 60 / 19 | 0 / 0 |
  | `remove-from-concept` | 36 | 0 |
  | `list-node-concepts` | 10 | 0 |
  | `list-concepts` / `-one` / `-placement` / `-agent-through-cli` | 20 / 15 / 14 / 1 | 0 |
  | `list-element-moves` | 7 | 0 |
  | `move-element` / `move-element-agent-through-cli` | 45 / 1 | 0 / 0 |
  | sets: `create-set` 36, `create-set-agent-through-cli` 1, `delete-set` 31, `link-set` 33, `unlink-set` 22, `list-sets` 14, `list-set-links` 13, `firmware-set-links` 17, `sets-agent-through-cli` 1, `sets-reached` 25, `set-schema` 12, `list-elements-sets` 13, `writes-refuse-set-links` 8, `word-types-list-set-aside` 7 | as listed | 0 |
  | `help-matches-answers` | 24 | 0 |
  | `catalog-counts` | 15 | 0 |

- [x] `bash scripts/harness-lint.sh`: clean (0 violations).
- [x] UI build (`vite build`): clean (the usual chunk-size warning only).
- [x] **`npm test`, stack-free**, the branch and staging `66d2aee45` side by side under the same settings and load:
  - Branch: `20261216T014535Z-3335534-7247 started 2026-12-16T01:45:35.811Z on 03eed2a0+dirty — FAIL, exit 1, 12795 passed, 293 failed, 542 skipped, 722/722 suites`
  - Staging: `20261216T015249Z-3545782-ed7a started 2026-12-16T01:52:49.080Z on 66d2aee4+dirty — FAIL, exit 1, 12758 passed, 290 failed, 542 skipped, 719/719 suites`
  - The same 45 suites fail on both: this machine's stack-free failures (open-ranking, goals, the brain suites, container-apt-refresh and the rest). Four of them fail a different number of tests (`structures-the-brain-can-trust` 4 vs 3, `teach-it-what-matters` 2 vs 3, `the-brain-survives` 5 vs 3, `operational-direction` 2 vs 1); each is a brain suite that needs a live graph, and no brain file is in the diff. The three suites only the branch has (`place-a-node`, `place-node-lib`, `place-node`) pass inside the gate.
- [ ] _Lint, typecheck, build not configured — skipped._ Playwright not run; the browser check below stands in for it.

**Duplicate check** (a script over the files, not a reading): `src/lib/explorerChange.js` has 99 top-level names and 64 export keys, no name twice, every export defined, and the module loads; `src/lib/explorerWords.js` has no key twice in `WORDS` (524), `PROBLEM_LINES` or `FILLS`; the words file defines no CH id twice (185 rows), and every CH key in `WORDS` has a row.

### The four commits

- **`f808b877b` (renumber).** Every change in `src/`, `test/`, `ui/` and `docs/` is a story or ADR number in a comment, an assertion's message, a suite title, or PC1's regex (now `/Story tapestry-explorer-change #19/`, which the header now says). No logic changed.
- **`da7f8c257` (rename).** A pure rename. Staging's `setChoices(rows, places, leaveOut)` is back byte for byte as staging has it (compared by script), and the round-1 one-argument dispatcher is gone; this story's rule is `placeSetChoices`, used by `PlaceAddCard.jsx` alone. In the tests only names changed: `place-node-lib.test.js` lines 20, 114, 192, 193 and 197, and `registry.js` line 616's comment. Sets' CL39 still calls `setChoices` with two arguments, which the restored function takes.
- **`ba442219d` (merge of sets), by `git show --remerge-diff`.** Conflict resolution only: the two blocks appended to `explorer.css` both kept; one of two identical `CH143` lines dropped from `explorerWords.js`; and the `setChoices` dispatcher, which `da7f8c257` has since removed.
- **`03eed2a00` (merge of move an element), by `--remerge-diff`.** Outside `WordConcepts.jsx`, conflict resolution only: both catalog rows, both registry blocks, both wiring addresses, `ChangeFailure` taking `ways`, `titleRef` and `off` together, `WordOverview` passing both stories' props, `readAll.refresh`'s two comments joined (the code was the same on both sides). Two additions go beyond resolution, both recorded in Deviation 15: a CSS rule (`explorer.css:3354–3364`) and the test fixture below. `WordConcepts.jsx` is a real rewrite of both stories' card into one, judged below.

**The test fixture** (`test/tapestry-explorer-place-node.test.js:297–299` and `:315`). After the merge the word page reads `list-element-moves` for a writer; the suite's fetch throws on an address it does not serve, and every page test checks that no such address was asked (`:802`), so without the fixture every PL test fails. The fixture serves that read with "no set to leave" (`concepts: []`), so the card draws no move control, and adds the address to `kindOf`. No assertion, no expected value and no other answer changed. **Fixture only; it changes no check.** The Implementer edited a test file, but only to serve a read another story's merged code makes, as story 10 did for story 7's suite.

### The combined card

**Story 10's card when this story's controls are not shown.** I walked the merged `WordConcepts.jsx` against staging's. With `shown` false, `busy` equals story 10's `off` (no add or take-out can be going). The move controls, their `aria-expanded`, `aria-label` (CH127) and `aria-disabled`, the move card's `off`, the panel's "Try again" `off`, `go`, `settle`, the toggle, `gone`, the focus targets (the head is now `titleRef`, which always carries `tabIndex=-1`) and the reads after a move are the same. A line with no sets still draws L19 alone. Two differences:

1. **The look on a wide screen.** Staging's sentence grows (`.explorer-concept-sentence { flex: 1 1 320px }`), so CH11 stood at the right end of the line. The new rule (`explorer.css:3357`, `flex: 0 1 auto` inside `.explorer-place-text`) applies to every line with move controls, so CH11 now follows the sentence. In the browser at 1280 px with this story's controls hidden (list-node-concepts answered `takesMemberships: false` in the page), CH11 starts 8 px after the sentence (x 641, the sentence ending at 633), not at the right end. That is what the guide asks ("after the set's name in that line") and what MoveElement.dc.html draws, on staging as on this branch (its `.ln` holds the `<p>` and CH11 with no grow). So the merge corrects story 10's look to its own drawing. Under 1024 px nothing changes: CH11 falls under the sentence, as on staging.
2. **The markup.** The sentence is a `<p class="explorer-concept-sentence">` inside `div.explorer-place-text`, where staging had a `<span>` straight in the `li`. Story 10's suite (MV1 to MV12) passes against it.

**The Implementer's first call, one busy state across add, take-out and move: right, but not fully built.** The guide makes every control of the card wait during an add ("every control of the card is disabled, the head's CH5 too") and a take-out ("the card's other controls take `aria-disabled`"). PlaceInConcept.dc.html disables CH11 during both (`cardBusy: any('adding', 'removing')`). Story 10's ADR (Decision 6) and its review-1 fix hold every move control while a move goes. One state is the union of these, and the merged code mostly does it: the browser shows CH11 `aria-disabled` while a take-out goes, and CH5, both CH6 and the move card `aria-disabled` while a move goes. But the add card is left out. `PlaceAddCard` is passed `locked={remove.sending}` (`WordConcepts.jsx:459`), not the move. So while a move goes, the add card's concept button, set button, filled button and Cancel stay live, and its filled button sends. Blocking 1.

**The second call, the three cards staying independent: accepted.** The guide's one-at-a-time rule is for floating things (choosers, menus); I did not test two choosers open at once. The add card (top of the card) and the move card (under its line) are in-place cards that the guide places separately and never makes exclusive. Story 10 keeps one move card at a time, and that still holds. With one busy state, two cards open at once is harmless, once Blocking 1 is fixed. See non-blocking R2.3 for the one leftover state.

### Browser (brain-fresh, `http://127.0.0.1:32869`, read-only)

I deployed this branch's `src/` (`git archive`) and a fresh `vite build` into the container and restarted the control panel, all under `flock` on the shared brain-fresh lock. Playwright signed in as the owner by a stubbed auth answer, and every other GET went to the container's loopback, with two exceptions answered in the page. **`list-element-moves` was faked** for Rover (dog's superset → a set "puppies") and Thomas Nagel (person's and philosopher's superset → "thinkers" and "stoics"), because no fixture word has a set to leave. **`list-node-concepts` was rewritten** to `takesMemberships: false` for the move-only pass. All 44 non-GETs were answered in the script and none reached the instance: 28 delete-node dry runs (the page's own), 4 take-outs, 8 moves and 4 adds. Nothing was written to any graph; brain-tapestry was not touched. Runs were Light and Dark at 1280 px and at 760 px; the record is `/tmp/claude-1000/s/600391402919/scratchpad/review19b-browser/run.out`, with screens beside it.

| What was checked | Found |
|---|---|
| A line with CH11 and CH6 (Nagel, 1280) | the sentence, CH11 8 px after it, CH6 at the right end (its right edge 16 px in from the line's); one row, 44 px high |
| The same at 760 | the sentence, then CH11 under it, then CH6 under that, each at the text's left edge, 44 px. CH6's words are flush; CH11's are 8 px in (non-blocking R2.2) |
| The last concept with a move (Rover) | the sentence and CH11 on one row at 1280 (CH11 under it at 760); CH241 under both (the block 768 px at 1280, 646 at 760) with CH5 and CH14 |
| Tab order | head CH5, the set link, CH11, then CH6 (or CH241's CH5 and CH14): "Move" before "Remove", as the guide asks |
| While a take-out goes | CH236 on the pressed line; CH5, both CH11 and the other CH6 `aria-disabled="true"` |
| While a move goes | CH5, both CH6, both CH11, the chooser, the filled button and Cancel `aria-disabled="true"`; then CH132's toast, focus on the card's title |
| **Add card open, a move sent and held 3 s, the add's filled button pressed** | "Add Thomas Nagel to dog" **not disabled**, nor the concept and set buttons; **`add-to-concept` was sent ~0.6 s after `move-element`, before its answer**, in all four runs; the add card closed and CH72's toast showed while the move card still read as moving (screen `light-1280-6-add-during-move.png`) |
| This story's controls hidden | no CH5, no CH6; CH11 follows the sentence (above); the head still `tabindex=-1` |
| Side scroll | 0 px everywhere |

Console: only `401 /api/user-prefs` (the stubbed sign-in has no preferences session); no script error.

### Findings

#### Blocking

1. **`ui/src/pages/explorer/WordConcepts.jsx:459`** — `locked={remove.sending}` leaves the add card live while a move goes. In the browser a reader with both cards open can send `add-to-concept` while `move-element` is still out. That is two writes to one word at once, the add's toast and re-reads landing under a move still marked as going. Deviation 15 records the opposite ("every control of the card is aria-disabled and a press does nothing"). Story 10's review-1 Blocking 1 closed this same race between moves, and the guide's add rule ("every control of the card is disabled … until the answer") is the rule the Implementer extended. The same hole lets the add card's "Try again" (`PlaceAddCard.jsx:142`, `go(last.current)` with no check) send during a move. **Asked change:** pass the move too (`locked={remove.sending || moveOff}`, or `busy` less `add.sending`). Make the add's refusal "Try again" ignore a press while the card is locked. Then correct Deviation 15 if the wording changes. A check that fails today would hold it: a move held, the add's filled button disabled, and no `add` sent. Where that check goes is the Tester's call, since the Implementer may not add checks.

#### Non-blocking

R2.1. **`WordConcepts.jsx:363` and `:431`** — the move panel's "Try again" takes `off={moveOff}`, not `busy`, so during an add or a take-out it is not `aria-disabled`, though `go` ignores the press. The take-out panel's "Try again" (`:431`) carries no `aria-disabled` at all, though `takeOut` ignores the press (this one predates the merge). Optional: give both `busy`, so the one state is the same for every control, as Deviation 15 says.

R2.2. **`explorer.css:3182–3183`** — under 1024 px, `.explorer-place-text > .explorer-text-control { padding-left: 0 }` does not reach CH11, which sits inside `span.explorer-concept-controls`. So at 760 px CH11's words start 8 px right of the sentence and of CH6's, where the guide says "flush at its left edge" and the drawing (CH11 a direct child of `.pc-text`) makes them flush. Story 10's move-only line on staging has the same 8 px, so this is a combined-line detail. Optional: extend the selector to `.explorer-place-text .explorer-concept-controls .explorer-text-control:first-child`.

R2.3. **`WordConcepts.jsx:150`, `moveOpen`** — a take-out of the line whose move card is open leaves `moveOpen` naming that line; the card simply is not drawn. If the word is put back in that concept during the visit, the move card reappears open. Optional: clear `moveOpen` and `movePanel` for the concept a take-out removes.

R2.4. **A line with no sets, for a writer**, now draws as a flex line (`explorer-concept-line`) with an empty control slot, where staging drew a plain `li`. Its words and links are unchanged; no visible difference was measured.

#### Harness friction

1. Merges of sibling stories into a branch already PASSed bring in code that rewrites a reviewed surface (here, one card from two stories). The harness has no named step for re-review after such a merge beyond the operator asking for one. A rule that a conflicted merge touching a reviewed file re-opens review would make this round routine.

### Trial merge with the current staging

`nousclawds4/staging` moved to `54f216d1f` (PR #493, edit a word, story 20) during this review. `git merge-tree` of `03eed2a00` with it conflicts in 11 files:

| File | Conflict hunks |
|---|---|
| `ui/src/pages/explorer/WordPage.jsx` | 7 |
| `src/lib/explorerChange.js` | 4 (the last is the export list: `placeSetChoices` and the rest beside story 20's `shortKey, sectionEdit, editRows, editSlug, editFieldsOf, editInputs`) |
| `ui/src/pages/explorer/ChangeFailure.jsx` | 3 |
| `product-team/guides/tapestry-explorer-design-guide.md` | 2 |
| `clients/cli/skill/SKILL.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`, `product-team/guides/tapestry-explorer-design-words.md` (the CH range row: CH220 to CH244 against CH250 to CH258 and CH265 to CH277), `canvas.json`, `test/tapestry-explorer-wiring.test.js`, `ui/src/pages/explorer/WordOverview.jsx`, `ui/src/pages/explorer/explorer.css` | 1 each |

These merged cleanly: `explorerWords.js`, `registry.js`, `add-to-concept.js`, `NewElementForm.jsx` (both sides export `useSourceNames`; the merged file has one export) and the wireframes README. With every conflict resolved keep-both (text only), the duplicate check finds no top-level name twice in `explorerChange.js` (109 names, 70 export keys), no key twice in `explorerWords.js` (`WORDS` 541), and no CH id twice in the words file (207 rows). The CH ranges do not overlap. The keep-both `explorerChange.js` does not load: a real resolution has to close the hunk around the last function by hand, as `03eed2a00` did. The two stories rewrite the same word page, `WordPage.jsx` with 7 hunks most of all, so the fold-in needs the same care as this round's.

### Verdict

**CHANGES_REQUESTED** — Blocking 1. The story's status goes back to Approved until a round 3 passes.

## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff 99c473234..e679c517f` (round 2's review to the branch head), four commits: `0e760cfeb` fixes review 2 (Implementer); `e70534f6b` merges staging `54f216d1f` (edit a word, story 20, PR #493); `c6fbcc3d6` serves describe-section in the page suite and adds PL21 (Tester); `e679c517f` merges staging `42ef8372f` (rename and delete a concept, story 11, PR #494).
**Staging:** `nousclawds4/staging` is still `42ef8372f` after a fresh fetch, and it is an ancestor of the branch head, so a trial merge has nothing to do: the branch is up to date with staging, 19 commits ahead.
**Verdict:** PASS

### Quality gates (run by reviewer, not trusted)

Run in a detached worktree at `e679c517f`, `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty"), `BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at `http://127.0.0.1:9`. Three other sessions ran their own full gates on this machine at the same time; the load average went from about 25 to about 135 on 32 CPUs during the runs, which matters below.

- [x] **Every Explorer suite, one by one** (`node test/tapestry-explorer-*.test.js`): 72 suites, all 72 exited 0; 917 passed, 0 failed. Among them `place-node` 21/0 (PL21 new), `place-node-lib` 13/0, `move-element` 12/0, `edit-word` 18/0, `rename-delete-concept` 28/0, `rename-delete-concept-lib` 13/0, `wiring` 11/0.
- [x] **Operation suites** (38 files, six at a time):

  | Suite | Passed | Failed |
  |---|---|---|
  | `place-a-node` | 7 | 0 |
  | `add-to-concept` / `add-to-concept-tolerate` | 60 / 19 | 0 / 0 |
  | `remove-from-concept` | 36 | 0 |
  | `list-node-concepts` | 10 | 0 |
  | `list-concepts` / `-one` / `-placement` / `-identity` / `-agent-through-cli` | 20 / 15 / 14 / 9 / 1 | 0 |
  | `move-element` / `move-element-agent-through-cli` | 45 / 1 | 0 / 0 |
  | `describe-section` | 9 | 0 |
  | `update-node` / `-beside` / `-shared` / `-agent-through-cli` | 47 / 27 / 13 / 1 | 0 |
  | `update-concept` / `update-concept-holder` | 13 / 3 | 0 / 0 |
  | sets: `create-set` 36, `create-set-agent-through-cli` 1, `link-set` 33, `unlink-set` 22, `list-sets` 14, `list-set-links` 13, `firmware-set-links` 17, `sets-agent-through-cli` 1, `sets-reached` 25, `set-schema` 12, `list-elements-sets` 13, `writes-refuse-set-links` 8, `word-types-list-set-aside` 7 | as listed | 0 |
  | `help-matches-answers` | 24 | 0 |
  | `catalog-counts` | 15 | 0 |
  | `list-element-moves`, `delete-concept`, `delete-concept-agent-through-cli`, `delete-set` | 0/7, 10/48, 0/2, 3/28 in that run | every failure "the harness timed out after 100000 ms" before its first request; rerun alone below |

- [x] **Rerun alone, one at a time** (after both gates, load average about 30): every suite that failed only in the branch's gate run, the four above among them. All 12 exited 0:

  | Suite | Passed | Failed |
  |---|---|---|
  | `operations/graph/delete-concept` / `delete-concept-agent-through-cli` | 58 / 2 | 0 / 0 |
  | `operations/graph/delete-set` | 31 | 0 |
  | `operations/graph/list-element-moves` | 7 | 0 |
  | `operations/graph/describe-node` | 18 | 0 |
  | `operations/graph/batch-agent-through-cli` | 3 | 0 |
  | `operations/graph/firmware-guards-over-today` | 3 | 0 |
  | `operations/graph/update-node-shared` | 13 | 0 |
  | `operations/graph/writes-refuse-set-links` | 8 | 0 |
  | `operations/installed-firmware` | 26 | 0 |
  | `operations/lifecycle/seed-firmware` | 45 | 0 |
  | `operations/older-routes-read-graph` | 48 | 0 |

  So each branch-only failure in the gate was the load, not the change.

- [x] `bash scripts/harness-lint.sh`: clean (0 violations).
- [x] UI build (`vite build`): clean, the usual chunk-size warning only.
- [x] **`npm test`, stack-free**, the branch and staging `42ef8372f` one after the other under the same settings:
  - Branch: `20261216T031737Z-217342-53e4 [review19c-branch] started 2026-12-16T03:17:37.980Z on e679c517+dirty — FAIL, exit 1, 12796 passed, 412 failed, 542 skipped, 732/732 suites`
  - Staging: `20261216T034322Z-930151-5376 [review19c-staging] started 2026-12-16T03:43:22.217Z on 42ef8372+dirty — FAIL, exit 1, 12874 passed, 293 failed, 542 skipped, 729/729 suites`
  - The 45 suites that fail on staging fail on the branch too: this machine's stack-free failures (open-ranking, goals, the brain suites, tagging-edges, the nostr exports and the rest). Three fail a different number of tests (`structures-the-brain-can-trust` 5 vs 4, `the-brain-survives` 5 vs 4, `operational-direction` 1 vs 2), each a brain suite that needs a live graph; no brain file is in the branch's diff against staging.
  - Twelve suites fail only in the branch's run, which ran through the peak (load about 130; staging's ran after it, at about 45 to 75). Each passes when run alone (above). The three suites only the branch has (`place-a-node`, `place-node-lib`, `place-node`) pass inside the gate.
- [ ] _Lint, typecheck, build not configured — skipped._ Playwright not run; the browser check below stands in for it.

**Duplicate check** (a script over the files): `src/lib/explorerChange.js` has 122 top-level names and 80 export keys, no name twice, every export defined, and the module loads. `src/lib/explorerWords.js` has no key twice in `WORDS` (567), `PROBLEM_LINES` (4) or `FILLS` (38). The words file defines no CH id twice (231 rows), and every CH key in `WORDS` has a row. `canvas.json`: boards 1 to 15, each number once; no two boards overlap; each board is in `order` once. This story's board is `15 · Add Rover…` at x 0, y 4920.

### The blocking fix and PL21

**Blocking 1 is fixed.** `WordConcepts.jsx:463` passes `locked={remove.sending || moveOff}`, so the add card's concept button, set button, filled button and Cancel are disabled while a move goes (`PlaceAddCard.jsx:94`, `off = sending || locked`). `go` returns at once while `off` holds (`PlaceAddCard.jsx:116`), so neither the filled button, Enter in the form, nor the refusal's "Try again" sends. That "Try again" now carries `aria-disabled` (`:144`). `moveOff` is story 10's `pending || move.sending`, so the add waits through the whole move, the lookup a held refusal may need included.

**PL21** (`test/tapestry-explorer-place-node.test.js:1771`) checks the four cases the round asked for: the add card held while a move goes and no add sent; the add refusal's "Try again" during a move; the take-out panel's "Try again" during a move; and the move panel's "Try again" during a take-out and during an add. It checks that the filled button is live again once the move is in. **I proved it bites myself**, in a throwaway worktree of `e679c517f` (removed after), reverting one line at a time and running the page suite:

| Reverted | PL21 |
|---|---|
| `WordConcepts.jsx:463` back to `locked={remove.sending}` | FAIL (20 passed, 1 failed) |
| `WordConcepts.jsx:367` the move panel's `off={busy}` back to `off={moveOff}` | FAIL |
| `WordConcepts.jsx:435` `aria-disabled={off}` taken off the take-out panel's "Try again" | FAIL |
| `PlaceAddCard.jsx:116` `if (off) return;` taken out | FAIL |
| nothing reverted | PASS (21 passed) |

**The Tester's fixture.** The suite now serves `GET describe-section`, which an owner's word page reads since story 20, in the order `describe-section.js` answers, and `POST move-element` for PL21. Without it 19 of 20 page tests fail on "an address the test does not serve". No existing assertion changed (`git show c6fbcc3d6` adds lines only, besides the `kindOf` map gaining two keys). It is the same move story 20's Tester made in story 10's suite (`4fe4586ad`).

### R2.1 to R2.3

- **R2.1, done.** The move panel's "Try again" takes `off={busy}` (`WordConcepts.jsx:367`), and the take-out panel's "Try again" carries `aria-disabled={off}` (`:435`), where `off = busy || undefined`. Each handler also ignores a press while busy (`go` at `:348`, `takeOut` at `:224`). PL21 holds both.
- **R2.2, done.** `explorer.css:3434`, inside the under-1024 px block, sets the first move control's left padding to 0. In the browser at 760 px CH11 now starts at x 49 with 0 px padding, the same x as the sentence and as CH6. At 1280 px it keeps its 8 px, 8 px after the sentence, as before.
- **R2.3, done.** A take-out clears the move card and the move panel of the concept the word left (`WordConcepts.jsx:242–243`). No test holds it; the round asked for none. In the browser (below) a move card open on philosopher, then "Remove Thomas Nagel from philosopher" answered `removed` in the page while the re-read still listed philosopher: the line came back with no move card and its control `aria-expanded="false"`, at 1280 and at 760.

### The two merges, by `--remerge-diff`

**`e70534f6b` (edit a word).** Text conflicts resolved by keeping both sides: SKILL.md, the operations catalog, the guide's screen list, the words file's CH range row, `canvas.json` (board 14 then), `explorerChange.js` (the doc comment, `answerOf`'s two additions, the closing brace between `addRefusal` and story 20's block, and the export list), the wiring addresses, `ChangeFailure`'s props (`ways`, `titleRef`, `children`, `onSaveAnyway`, `off`), `WordOverview`'s context, and `explorer.css`'s two appended blocks. One change goes beyond resolution, and Deviation 16 records it: **`WordPage.jsx` has one quiet re-read.** This story's `refresh` (a quiet `run` bump) is gone; `const refresh = refreshWord` (`WordPage.jsx:322`), so an add or a take-out raises `version` as an edit does, and the check read and the Fields card's reads run again too. The effect keeps this story's rule that a quiet read that does not answer a word keeps the old page (`:229`). That rule now covers an edit's re-read as well (see non-blocking R3.1). `useMemo` stays imported for `usePlacingMemory`.

**`e679c517f` (rename and delete a concept).** Text conflicts resolved by keeping both: the catalog row for `list-concepts`, the words file's range row, the wireframes README, `canvas.json` (board 15), `explorerChange.js`, `explorerWords.js`, `registry.js` (both stories' suite blocks), `ChangeFailure` (story 11's `action` beside `ways` and `titleRef`), and `list-concepts.js` (both opt-in inputs `takes` and `identity`, both row fields, both doc lines). `takes` stays out of the cursor's scope: the cursor sentence is staging's, naming `identity` and not `takes`, as round 1 had it. `useDeleteWord.js` is staging's byte for byte (the branch's diff against staging no longer touches it). Two changes go beyond text resolution, both in Deviation 17:

1. **This story's focus return moved into `useConfirmDelete.js`** (`:42`, `:69`, `:131–133`): `press(from)` keeps the control that opened the card, and Keep returns focus to it while it is still in the page, else to the title row's control. It is the round-1 change to `useDeleteWord.js`, moved with the state machine story 11 moved.
2. **The two `list-concepts` test files**, ruled on below.

**Does `useConfirmDelete`'s change leave a concept's and a set's delete unchanged? Yes.** A concept's delete calls `card.press()` with nothing (`ConceptHead.jsx:49`), so `opener` is null and focus goes to `controlRef`, as on staging. A word's title-row control passes React's click event (`ConfirmDelete.jsx:41`), which has no `focus` function, so it also falls back to `controlRef`. A set's delete is `SetsTable.jsx`'s own, which does not use this hook, and the branch does not touch it. Story 11's suites (`rename-delete-concept` 28/0, `-lib` 13/0) and the sets suites pass. In the browser, Keep on dog's confirm card returned focus to "Delete dog…" and Keep on a set's card to "Delete vinney-projects…".

### The test-resolution ruling: ratified

The Implementer resolved three hunks in `test/operations/graph/list-concepts.test.js` and one in `test/operations/graph/list-concepts-one.test.js`. On staging each asserts the inputs are *exactly* seven (story 11 added `identity`); on the branch each asserted six, with `takes` allowed beside them (this story's ADR Decision 3). The resolution takes staging's seven (`INPUTS` now holds `identity`) and keeps this story's `withTakes` filter, so each assertion reads "exactly these seven, and `takes` may stand beside them". The assertion messages name both ADRs. Nothing else in those files differs from staging.

This is the only resolution that lets both stories' checks hold. Staging's "exactly seven" cannot pass once the branch adds `takes`. Dropping the filter would fail; dropping `identity` would lose staging's check. The filter is no weaker than round 1's (it lets only `takes` through, by name), and `takes` being present is still required where it belongs, in `place-a-node.test.js` PN3. No assertion was added or dropped, and no expected value changed besides the union. I ratify all four hunks.

### Browser (brain-fresh, `http://127.0.0.1:32869`, read-only)

I deployed this branch's `src/` (`git archive`) and a fresh `vite build` into the container and restarted the control panel, under `flock` on the shared brain-fresh lock each time (three runs). Playwright signed in as the owner by a stubbed auth answer; every other GET went to the container's loopback, with three exceptions answered in the page. **`list-element-moves`** for Rover and Thomas Nagel, as in round 2, since no fixture word has a set to leave. **Rover's `describe-section`** rewritten to `fields: yes` with an own section, and **dog's `list-concepts` identity row** rewritten to `firmware: false`. On brain-fresh, Rover and dog are firmware's, so story 20's edit and story 11's delete are rightly hidden there (describe-section answers `firmware-node`). The first run, without these rewrites, showed neither control, as it should. All 66 non-GETs across the three runs were answered in the script and none reached the instance: 44 delete-node dry runs (the page's own check, and the two Keep checks), 8 moves, 4 adds, 4 delete-concept and 4 delete-set dry runs, and 2 take-outs. Nothing was written to any graph; brain-tapestry was not touched. Light and Dark, 1280 and 760 px. Record: `/tmp/claude-1000/s/600391402919/scratchpad/review19c-browser/run2.out` and `run-r23.out`, with screens beside them.

| What was checked | Found |
|---|---|
| Rover's page: story 20's edit | "Edit Rover's fields" at the right end of the Fields card's head (its right edge 8 px in), as EditWord draws it; it opens the form ("Save Rover", Cancel) with focus in the first field; Cancel closes it with focus back on the control and no write |
| Rover's page: this story's place | "Add Rover to a concept" at the right end of the card's head; CH241's block under the last line with "Add Rover to a concept" and "Delete Rover…" |
| Rover's page: story 10's move | "Move Rover to another set" 8 px after the sentence at 1280; under it, flush at x 49, at 760 |
| Edit form open with a typed value, then an add on the concepts card | the add's toast (CH72) shows; the edit form stays open and keeps the typed text through the quiet re-read |
| Last concept's "Delete Rover…" then Keep | focus back on that control inside CH241 (this story's Decision 11, now in `useConfirmDelete`); the title row's control then Keep: focus back on the title row's |
| **Add card open, a move held 3 s** | the add card's concept button, set button, filled "Add Thomas Nagel to dog" and Cancel all `disabled`; every other control of the card `aria-disabled`. The filled button force-clicked: **no `add-to-concept` sent** (the only write while the move was out was `move-element`), in all four runs. Once the move was in, the filled button was live again; CH132's toast; focus on the card's title |
| Dog's delete (story 11) | "Delete dog…" opens "Delete dog?" with its list, focus on its title; Keep returns focus to "Delete dog…" |
| A set's delete (project's "vinney-projects") | its confirm card under the row, focus on its title; Keep returns focus to "Delete vinney-projects…" |
| R2.3 | above |
| Side scroll | 0 px everywhere |

Console: only `401 /api/user-prefs` (the stubbed sign-in has no preferences session); no script error.

### Findings

#### Blocking

None.

#### Non-blocking

R3.1. **`ui/src/pages/explorer/WordPage.jsx:229`** — with one quiet re-read, an edit's re-read now keeps the old page on any answer that is not a word, where staging's story 20 drew the failure, or the sign-in prompt for a 401. ADR 0020 Decision 7 is silent on a failed re-read; this story's Decision 5 asks for exactly this, and Deviation 16 records it. The page's other reads (the check read, the Fields card's, the card's own) still report a 401 or a failure through their own `onReadStatus`. It is a behaviour change to story 20, recorded rather than hidden. Optional: a line in ADR 0020 so its next reader finds the rule there.

R3.2. **`canvas.json`, `order`** — `PlaceInConcept.dc.html` (board 15) stands before `RenameDeleteConcept.dc.html` (14) and `EditWord.dc.html` (13) in `order`. Staging's own `order` already has 14 before 13, so the list does not follow the numbers on either side. Optional: order by number at the next canvas touch.

R3.3. **Board 15 is taken twice across open branches.** Story 18 (a concept's properties, `A12.9-a-concepts-properties`, in review) also numbers its board `15 · A concept's properties…` (`Properties.dc.html`, at x 7600, y 3280). The positions do not collide; the number does. Whichever story reaches staging second renumbers, as this story has done three times. Not blocking.

#### Harness friction

1. Canvas board numbers are chosen on each story's branch, so every parallel story takes the next free number and every merge renumbers (this story went 12, 13, 14, 15, and story 18 also took 15). Numbering boards only when a story merges to staging would end the churn.
2. Three full gates from other sessions ran on this machine at the same time as this round's. Twelve operation suites with a real Cypher engine timed out (100 s) in the branch's run alone, and four of them in the six-at-a-time run. Reviews that compare gate runs need the machine quiet, or a note of the load, to tell timeouts from regressions.

### Verdict

**PASS.** Blocking 1 is fixed, and PL21 holds it: I watched it fail when each of the four fix lines was reverted. R2.1 to R2.3 are done. Both merges go beyond resolving conflicts only where Deviations 16 and 17 say. The word page draws story 20's edit, this story's place and story 10's move as their drawings do, and a concept's and a set's delete behave as on staging. The story's status goes to Done.
