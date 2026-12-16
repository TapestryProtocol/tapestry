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
