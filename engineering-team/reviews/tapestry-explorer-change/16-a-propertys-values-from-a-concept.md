# Review: Story 16 — A property's values from a concept

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-16
**Diff:** `git diff nousclawds4/staging...A12.9-values-from-a-concept` at `0e0393b3a`. The commits since the ADR: `41d060dff` (failing tests, owner-approved plan), `59815d973` (implementation), `da54bb2c9` (Tester: VC14, VP6, LP7, S4), `8e839dc1d` (merge of story 18's final `1b11bdf9f`, which carries staging with stories 10, 11, 19 and 20), `0e0393b3a` (Tester: VP15's floating-chooser reader). `nousclawds4/staging` is `acecc7c25` (PR #496, story 18). Its tree is identical to `1b11bdf9f`, the merge base. A trial merge of today's staging into the branch is clean, and its tree is identical to the branch's (`ed6f9c74a`).
**Story:** `engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md` (its Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0016-a-propertys-values-from-a-concept.md` (Accepted; owner decisions 1 to 6, with CH219, CH310 and CH208's "at least" form as drafted)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.test-plan.md` (with "Owner approval" and "Changed during implementation")
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, decisions 30 to 32 and its CH219 and CH310 lines; words CH200 to CH219, CH310 and CH208's three forms; drawing `product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html`, states 14 to 17, read as CSS and markup.
**Verdict:** PASS. Every criterion, ADR decision and owner decision checks out, in the tests and in the browser. Six non-blocking notes and three points for the owner follow.

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree of `0e0393b3a` (`/tmp/claude-1000/s/600391402919/scratchpad/review16`), with `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty"). Every run was stack-free: `BRAINSTORM_BASE_URL=http://127.0.0.1:9 CONCEPT_GRAPH_URL=http://127.0.0.1:9`. The machine was heavily loaded throughout.

- [x] **Every `test/tapestry-explorer-*.test.js`, one by one, by exit code:** 76 suites, all exited 0; 985 passed, 0 failed. Among them: `-values` 15/0, `-values-lib` 11/0, `-change-lib` 59/0 (CW11 and CW12 included), `-properties` 27/0, `-properties-lib` 12/0, `-wiring` 11/0, `-edit-word` 18/0, `-edit-word-lib` 11/0.
- [x] **The operation and values suites, one by one** (each exit 0):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/values-from-a-concept.test.js` (VC1 to VC17) | 17 | 0 |
  | `test/tapestry-explorer-values-lib.test.js` (VL1 to VL11) | 11 | 0 |
  | `test/tapestry-explorer-values.test.js` (VP1 to VP15) | 15 | 0 |
  | `test/operations/graph/enumerate.test.js` | 31 | 0 |
  | `test/operations/graph/unenumerate.test.js` | 17 | 0 |
  | `test/operations/graph/update-property.test.js` | 14 | 0 |
  | `test/operations/graph/add-property.test.js` | 22 | 0 |
  | `test/operations/graph/remove-property.test.js` | 11 | 0 |
  | `test/operations/graph/remove-property-dry-run.test.js` | 16 | 0 |
  | `test/operations/graph/describe-concept.test.js` | 21 | 0 |
  | `test/operations/graph/list-concepts.test.js` | 20 | 0 |
  | `test/operations/graph/list-concepts-one.test.js` | 15 | 0 |
  | `test/operations/graph/list-concepts-identity.test.js` | 9 | 0 |
  | `test/operations/graph/list-concepts-placement.test.js` | 14 | 0 |
  | `test/operations/graph/list-sets.test.js` | 14 | 0 |
  | `test/operations/graph/list-elements-sets.test.js` | 13 | 0 |
  | `test/operations/graph/sets-reached.test.js` | 25 | 0 |
  | `test/operations/graph/place-a-node.test.js` | 7 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 |

- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **`npm test`, the full gate, stack-free**, `GATE_LABEL=review16-branch`. `npm run gate:status -- --label review16-branch`:
  `20261216T052725Z-1953939-8da0 [review16-branch] started 2026-12-16T05:27:25.188Z on 0e0393b3+dirty — FAIL, exit 1, 13015 passed, 294 failed, 542 skipped, 738/738 suites; failed: …` (45 suites).
  From the run record: all 76 `tapestry-explorer-*` suites PASS (985 passed, 0 failed). So does every suite this diff touches, the three new ones included.
  **Staging, same settings**, `GATE_LABEL=review16-staging`, worktree of `acecc7c25`: `20261216T053421Z-2154353-4e68 [review16-staging] started 2026-12-16T05:34:21.216Z on acecc7c2+dirty — FAIL, exit 1, 12973 passed, 291 failed, 542 skipped, 735/735 suites; failed: …`.
  **The same 45 failing suites, name for name.** None fails on the branch alone or on staging alone. They are the machine-bound list earlier reviews recorded: the export and `nostr-*` suites, the goal and brain live suites, `open-ranking-*`, `tagging-edges-*`, `task-queue-*`, `firmware-from-list`, `list-node-links`, `check-brain*`, `container-apt-refresh`, and so on.
  **The counts, accounted for:**
  - The branch has 3 more suites (the three new ones, 43 tests) and 2 more tests in `tapestry-explorer-change-lib` (CW11, CW12).
  - It has 3 more failures, one each in `structures-the-brain-can-trust` (5 against 4), `teach-it-what-matters` (3 against 2) and `the-brain-survives` (5 against 4).
  - Rerun alone on each tree, those three fail identically: 3, 2 and 2, with the same test names. The extra failures were the loaded machine, not the branch.
- [ ] `npm run test:playwright`: not run. The test plan adds no Playwright spec. The browser check below stands in for the looks.
- [x] **UI build:** `cd ui && npx vite build --outDir <scratch dir>`: built in 38.6 s, with only the existing chunk-size warning.
- [x] **Read-only browser check on brain-fresh** (`http://127.0.0.1:32869`), deploy and check under `flock …/brain-fresh.lock`.
  - **Deploy:** this branch's `src/` (`git archive HEAD src`) and the scratch `dist/` were copied into the container and `brainstorm` restarted. That is code only, no graph write. The served `update-property.js` holds `ENUMERATED_FIELD`.
  - **Script:** `/tmp/claude-1000/s/600391402919/scratchpad/review16-browser/check.cjs`, written for this review on the model of the Implementer's `smoke16/run.cjs`.
  - **Reads:** every GET went to the container's loopback by `docker exec curl -X GET`. **person** was read for real: born, description, name and slug hold text with no source; partner takes its values from person.
  - **Stand-ins, in the page only:** an `age` row (a whole number) on person; a `nicknames` field (a list of text with a source) on person's facts for the word page.
  - **Non-GETs: all 62 were answered by the script, and none was forwarded.** They were enumerate, unenumerate, update-property, and the word page's own `delete-node` dry runs.
  - **The link state after an answer** was simulated in the page, by patching list-properties and describe-concept, so the rows showed what a real answer would leave.
  - **Untouched:** brain-tapestry and every other brain-* container.
  - Findings are under "Browser" below.

## Spec adherence
- [x] **Every acceptance criterion has a passing test:** the test plan's coverage map (AC1 to AC6), all passing. Every criterion was also seen in the browser.
- [x] **No criterion is silently dropped.**
  - AC6's "at 760 px nothing scrolls sideways" holds for the page (0 px at 760, light and dark).
  - The table inside its card still scrolls 147 px, as the Phase 1 table does. dog's table has no controls and measured the same 147 px. This is story 18's pending owner point 2; see owner point 1 below.
- [x] **No behaviour beyond the story.**
  - The five server answers each gain only what Decisions 2 to 5 name.
  - The page sends only `{ property, source }` and `{ property }` (Decision 8). The 62 recorded POSTs held exactly those keys, or story 18's.
- [x] **The test-side changes are each a correction, not a weakening.**
  - VC14's enum must name `null` under ajv 8, as `adopt` and `list-set-links` do.
  - VP6 still forbids all three of CH187's forms in full.
  - LP7 and LI5 add the new key to exact-key lists. LI5 came at the merge; the Tester ratified it.
  - S4 adds the two writes to the address allowlist.
  - VP15's `floatingValue` now reads only `.explorer .<class>` rules. I checked that the shared chooser's rules are written exactly so (`explorer.css:2730`, `:2737`, `:2757`, `:2760`), and that this diff adds no unscoped chooser rule. So the narrower reader still catches a change to the floating chooser.
  - The implementation commit `59815d973` touches no test.

## ADR adherence
- [x] **Decision 1 (the shape):** the page writes only through `/enumerate` and `/unenumerate` (`PropertiesTable.jsx:104–105`). No code writes firmware install's shape.
- [x] **Decision 2 (`enumerated-field`):**
  - **Where:** `update-property.js:115–128`, after `has-properties`, before `P.commit`.
  - **When:** only when `!P.same(was, def)` and `E.linksInto` finds a link.
  - **Same rule as enumerate:** `wasOk && !nowOk`, with `nowOk = !!holdsReference(def) && acceptsReference(def)`. Enumerate refuses at link time on exactly the negation (`enumerate.js:99–106`: `not-enumerable` when `holdsReference` is null, `refuses-references` when `acceptsReference` is false). So the 409 refuses exactly what enumerate would refuse.
  - **Input and node:** `input` is `type` only when `type` was given and the new piece cannot hold a reference. `node` comes from the shared `E.linkNode`.
  - **The declaration:** 409, in `_enumerations.js:94`, listed in the operation's `refusals`. The help sentence was added; the BIBLE §6 sentence, the CLI skill line, the catalog row and the ledger line are present. The ledger row stays OPEN.
  - **No cycle:** `update-property` requires `_enumerations`, never the reverse.
- [x] **Decision 3 (`holdsReference`):** `describe-concept.js:409`, `EN.holdsReference(rec.piece)` or null; in `PROPERTY.required`, with the ADR's description.
- [x] **Decision 4 (`asSource`, shared `sourceRefusal`):**
  - `sourceRefusal` is defined once (`_enumerations.js:254–258`). `sourceOf` takes both of its refusals from it (`:268`, `:271`), and `list-concepts` calls it for every row (`list-concepts.js:267`).
  - The deviation (a second read of the page, rather than a `COUNT {}` subquery) gives the same count: distinct non-null superset keys through `INIT`, as `sourceOf`'s `SUPERSETS` read does.
  - VC12 enumerates with every `list-concepts` row as the source and holds parity.
  - In the browser, brain-fresh's 57 concepts gave 56 chooser rows. The one left out is **word** (`reserved-source`), the only non-null `asSource` there. **word wrapper** stays.
- [x] **Decision 5:**
  - `values.forProperty` is counted over every finding at `place`, not only the 50 named (`_enumerations.js:669`). VC6 reads 60 past the fifty.
  - `node` on `enumerated-elsewhere`, `keywords` (via `keywordsOf`) on `refuses-references`, and `holds` on `not-enumerable` (`enumerate.js:99–118`).
  - `Refusal` copies `holds` as a string extra and `keywords` as their strings (`refusal.js:33`, `:78`). `REFUSAL_SCHEMA` documents both (`openapi.js:38–43`). `answerOf` passes both (`explorerChange.js:315–317`).
- [x] **Decision 6 (the row's control):**
  - `propertyRows` gives `values` `stop` for a linked row with a change control, `choose` for an unlinked one whose `holdsReference` is set, else null. It gives `locked: { why: 'source' }` only after `marked` and `group` (`explorerChange.js:1181–1186`).
  - In the browser: person's age (a whole number) and its primary property had no control; born, description, name and slug had "Choose a concept"; partner had "Stop taking values from person". Each control has one copy.
  - Tab order, by visible DOM order:
    - at 1280: name, values control, Change, Delete;
    - at 760: name, Change, Delete, then the values control.
- [x] **Decision 7 (the chooser card):**
  - `ConceptChooserCard.jsx` reads `list-concepts?pov=everyone&limit=200` only when it opens.
  - It keeps `asSource === null` through `sourceChoices`, and filters by name, case aside.
  - `ChooserShell`'s `inline` focuses the filter box on open (only `inline`; the floating chooser is unchanged).
  - Esc and a choice each close the card and return focus to the control.
- [x] **Decision 8 (sending and answers):**
  - `going` holds until the re-read's rows replace the ones drawn when the answer came (`PropertiesTable.jsx:218–223`).
  - **If the re-read fails:** `useReadAll`'s `retry` sets new rows, so `going` clears and the control is never stuck.
  - The four toasts follow the ADR table.
  - CH209 shows only at count above 0 (the owner's plan approval).
  - CH208 takes its "at least" form on `beyond`.
  - Focus goes to the new control after each answer.
- [x] **Decision 9 (refused):**
  - `.explorer-properties-failure` stands after the caption lines and before the add form or table.
  - It is cleared on the next send, when a card opens, and when the add form opens.
  - Re-reads follow the ADR table, `enumerated-elsewhere` included (owner decision 5).
  - Try again resends the same call.
- [x] **Decision 10 (the source lock):**
  - CH219 replaces the type radios. In the browser, partner's card had only Required's two radios, with Required and Description open.
  - A late `enumerated-field` reads CH190 with CH310 and re-reads; without `node`, CH54 (VL7).
- [x] **Decision 11 (`inputOf`):**
  - `explorerChange.js:189` returns null for a list with `enumerates.concept`, before the chooser branch.
  - Both forms go through it: `formFields` (`:221`) and story 20's `editRows` (`:1612`).
  - In the browser, Dante's edit form gave partner "Choose an element of person", and the stand-in nicknames list "Not set" with no control.
- [x] **Decision 12 (looks):**
  - The four inline-chooser rules are scoped to `.explorer-chooser-inline`, and the floating chooser's rules are unchanged (the CSS diff is additions only, every rule scoped).
  - Computed values: rows `max-height: 352px`; each row 44 px; key colour the body token (`rgb(11,15,25)` light, `rgb(243,243,241)` dark); names in the link colour.
  - **Light and Dark both resolve** (`data-appearance` `light` and `dark`).
  - Exception: see non-blocking 2 (the filter box's width).
- [x] **Decision 13 (the words):** CH200 to CH219 and CH310 in `explorerWords.js` equal the words file. I compared them with a script of my own, not only CW11 and CW12: 21 ids, 0 mismatches, CH200/CH201 as [shown, name] and CH208 as [many, one, at least].
- [x] No new dependency. `explorerChange.js` still has no `require`.

### The story's deviations, judged
1. **A second read for superset counts:** accepted. Same rule, through the shared `sourceRefusal`, with parity held by VC12. The cost is one more statement per page of 200.
2. **`asSource`'s enum lists `null`:** correct under ajv 8, and the Tester changed VC14.
3. **No enum on `holdsReference`:** accepted. The ADR named the readings, not an enum, and the description says them.
4. **`typeWords` copied into `explorerChange.js`:** accepted under the module's zero-requires rule. It is the same match as `explorerConcept.typeCell` (same regex, same fallback). `ChangePropertyCard` uses `typeCell` for CH219 and `propertyFailure` uses `typeWords` for CH216: two copies of one rule (non-blocking 4).
5. **Buttons in a list, not a listbox:** this is ADR Decision 7's own text, not a departure from it.
6. **The name on its own `body-small` span:** as the drawing's markup (line 336). Fine.
7. **A wrapping values control keeps its lines left:** it matches the drawing's `.tc`. The rule `.explorer .explorer-property-stack .explorer-text-control` also reaches story 18's under-name copies of Change and Delete, which sit in the same stack. That too matches `.tc`. Harmless.
8. **The filter box fills the card:** see non-blocking 2. The drawing lifts the 480 px cap only under 1024 px.
9. **Only the inline chooser focuses its filter:** as Decision 7.

## The merge (`8e839dc1d`)
- **`git show --remerge-diff`:** conflicts in 11 files, each resolved as a union of both sides with nothing dropped. I word-diffed the two long doc lines (the catalog's `list-concepts` row, the words file's CH range line) against each parent: each gains only the other side's words.
- **Closing-lines traps, every one closed:**
  - `explorerChange.js`: `typeWords` gains its `}`, and `moveControls` keeps its own;
  - `openapi.js`: `keywords` gains `},`, before story 19's `author`, `other` and `via`;
  - `explorer.css`: the story-16 block gains `}` before story 19's section, and the whole file's braces balance to 0;
  - `tapestry-explorer-change-lib.test.js`: CW12 gains `});`, and CW9 keeps its own;
  - `refusal.js`: `EXTRA_FIELDS` is `['rule', 'input', 'holds', 'author']`.
- **Duplicate checks:** none found.
  - `explorerWords.js`: no duplicate key.
  - The words file: no duplicate row id. CH310 sits outside story 11's set-aside CH304 to CH309.
  - `explorerChange.js`: no duplicate function or `const` name; its 92 exports are unique and none is undefined.
  - `test/registry.js`: no duplicate file.
  - The new suites and `-change-lib`: no duplicate test id. `-wiring`'s five `S4` tests are a family that predates this branch, and staging has the same five.
- **The drawing canvas:** the drawing file is the one story 18 renumbered (board 16 on the shared canvas, `1b11bdf9f`). This diff does not touch it.

## Concept-graph integrity
- [x] **Handles:** no handle is written in code, and no 64-hex literal or `82b75e47` appears in the added source lines.
- [x] **Firmware reinstall:** not needed. No concept definition changes (ADR Consequences).
- [x] **Orientation:** the ADR records `/summaries`, then `/neighbors` and `/node` on brain-fresh-t.

## Things tests can't catch
- [x] No secrets, no `console.log`, no `debugger`, no TODO in the added source. No commented-out code.
- [x] **Races:**
  - A press on a going row does nothing; Change and Delete included (`press` and `stop` check `isGoing`). In the browser, presses while an answer was held sent nothing and opened no card.
  - A late answer re-reads, and the panel or toast still names what was sent.
  - `enumerated-elsewhere` and `enumerated-field` exist for the two real races, and both are drawn.
- [x] **Security:** the server checks `property` and `source` as before. The page sends nothing else. `keywords` and `holds` are filtered to strings on both sides.
- [x] **Local-first (BIBLE §30):**
  - Nothing here deletes or rewrites anything held only in the graph.
  - `update-property` gains a refusal, which makes it stricter, not more destructive.
  - The Explorer's only removal is `unenumerate`, an existing operation run on an explicit press and recorded in a change entry.
  - No import, rebuild, reinstall or cache path changes.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling. The `eslint-disable-line` comment in `Chooser.jsx` is a comment only, as elsewhere in the folder.

## Product-guide adherence
- [x] **Copy matches the words file verbatim** (21 ids, scripted). No page showed the operation's own words: the canned answers carried "graph words must not show" in `error`, and it never appeared in the page.
- [x] **Design-guide patterns honoured, Light and Dark:** tokens only; the failure panel is the only red (light `rgb(254,242,242)` on `rgb(254,202,202)`, dark the tone tokens); toast `status`; panel `alert`; the busy control in the muted token (`rgb(102,112,127)` light, `rgb(161,161,170)` dark).

## Browser (brain-fresh, read only; light and dark at 1280 and 760)
Screenshots: `/tmp/claude-1000/s/600391402919/scratchpad/review16-browser/` (`<scheme>-<width>-<n>-<state>.png`). Log: `out.txt` in the same folder.
- **State 14 (choosing):**
  - "Choose a concept" takes `aria-expanded="true"` and `explorer-control-open`.
  - The card is titled CH202, with CH30's filter focused (2 px outline) and 56 rows, each a name then an 8-character key. CH203 sits under them, with **word** bold.
  - "phil" filters to philosopher and philosophy.
  - Esc closes the card, with focus back on the control (2 px outline).
- **Going:** CH204 "Taking values from philosopher…", `aria-disabled`, muted, focused. The chooser is closed, and presses do nothing.
- **State 16 (chosen):**
  - Toast: CH206 + CH208 (2), then "Open the elements of person" (to `/elements`, no choice), "See the change", Close.
  - The row then reads philosopher with "Stop taking values from philosopher", which takes focus.
  - At count 0: CH206 alone, no CH209. With `beyond`: "At least 12,000 elements…". `already-enumerated`: CH207 with Close alone.
- **Stopped:** CH210 with "See the change" and Close; the row back to "No concept" and "Choose a concept", focused.
- **State 17 (refused, chosen elsewhere):**
  - The panel stands at the top of the card: CH212 "slug does not take its values from **cat**", then CH215 naming **stoic**.
  - The row re-reads to stoic with its stop control, which takes focus.
  - Opening any card takes the panel away.
- **The other refusals:**
  - CH214 with `enum` and `pattern` in mono, joined by "and";
  - CH216 "whole number (integer)";
  - CH47 for `protected-concept`;
  - CH43 + CH54 + "Show the technical details" opening only `tangled-tree`;
  - stop unreached: CH213 + CH52 + Try again, which resent the same unenumerate.
- **Change card on partner:** the type as text with CH219 "partner takes its values from **person**, so it stays text (string)…". A late `enumerated-field` reads CH190 + CH310.
- **A word's edit form (Dante):** partner has "Choose an element of person"; the stand-in nicknames list reads "Not set" with no control.
- **Widths:** the page scrolls 0 px at 760 and 1280. At 760 the table scrolls 147 px inside its card, as dog's does (owner point 1).

## Findings

### Blocking
None.

### Non-blocking
1. **`src/operations/catalog/graph/_enumerations.js:242–254` and `src/operations/catalog/graph/list-concepts.js:68–77`:** two doc comments are out of place.
   - In `_enumerations.js`, `sourceRefusal`'s comment stands above `sourceOf`'s, so `function sourceRefusal` sits under the comment that describes `sourceOf`, and `sourceOf` has none.
   - In `list-concepts.js`, the page statement's comment now sits on `SUPERSETS_OF`, with `SUPERSETS_OF`'s own comment between it and the code, and `pageOf` has none.
   - Optional: move each comment to its function.
2. **`ui/src/pages/explorer/explorer.css` (`.explorer .explorer-chooser-inline .explorer-input { max-width: none }`):** the filter box fills the card at every width: 734 px of a 768 px card at 1280.
   - The drawing caps `.inp` at 480 px (line 20). It lifts the cap (`.pp-box .inp{max-width:none}`, line 72) only inside `@media (max-width: 1023px)` and for `.pp-narrow`.
   - The story's deviation cites line 72 as if it held at every width.
   - Optional: put the rule under the narrow media query, or record the wider box as accepted.
3. **ADR Decision 12's "At 760 px nothing scrolls sideways: the chooser card takes the table's width less 16 px each side":** measured, the chooser card at 760 is 768 px wide and runs 41 px past the table's visible right edge (735). Every values control's right edge is at 752 to 792, so the reader scrolls the table to read or press them.
   - The page itself does not scroll.
   - This is the same cause as story 18's pending point 2 (owner point 1 below), not a new fault.
   - The ADR sentence is not accurate as written.
4. **`src/lib/explorerChange.js` `typeWords` and `src/lib/explorerConcept.js:201` `typeCell`:** the same rule in two copies. The page uses `typeCell` for CH219 and the lib `typeWords` for CH216. They match today. Optional: a lib test holding them equal.
5. **`ConceptChooserCard.jsx:40`:** a row's key is cut to 8 characters with no "…", where the drawing writes `3f2a9c01…`. The test plan accepts both forms and the floating chooser draws keys the same way, so this is consistent. Noted only.
6. **`engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md:77`:** the story's Linked artifacts still call ADR 0016 "(Proposed)"; it is Accepted. Optional: update the marker.

### Pending owner (recorded, not blocking)
1. **At 760 px the table scrolls 147 px inside its card, and this story's controls sit in the part that scrolls.** The values column is the last before the controls, and at 760 its controls end 17 to 57 px past the visible edge. The chooser card also runs 41 px past it. This is story 18's pending point 2, unchanged in cause. The story adds controls where it bites.
2. **The busy control has no accessible name of its own.** While a choice or a stop goes, the control reads CH204 or CH205 ("Taking values from philosopher…"), which names neither the property nor the concept. AC6 asks that "each control's accessible name names its property and concept in full". The words file gives CH204 and CH205 no accessible-name form, and the build follows the words file and the ADR. This is a design gap, not a build fault.
3. **The filter box's width at 1280** (non-blocking 2): accept the full-width box or ask for the drawing's 480 px.

### Harness friction
1. **ADR claims about narrow width are not measured before acceptance.** Decision 12's 760 px sentence repeats story 18's assumption, which story 18's own review measured false. Proposed `meta` row: an ADR that cites a width rule quotes a measurement or the earlier review that holds it.

## Not checked
- **Real writes.** By rule, no write reached any graph. The answers in the browser were the script's, shaped as the operations' are. The operations' own answers are held by the operation suites.
- **A reader without rights in the browser.** VP2 holds it, and story 18's browser check showed the same gate.
- **The keyboard path for the focus outline after a mouse press.** After a click, programmatic focus shows no outline, as `:focus-visible` intends. After Esc the outline showed (2 px).
- **A screen reader.**

## Verdict
**PASS.** The diff matches the story, ADR 0016 and its six owner decisions, the test plan, and the words verbatim. Its merge resolutions are clean unions, with no duplicates. The gate fails only where staging fails, suite for suite. Six non-blocking notes and three owner points are recorded above.

## On PASS (same commit)
- [x] Story `**Status:**` flipped to `Done` in place, with its Review link.
- [x] Completion detection performed. The result is in the chat, not here.
