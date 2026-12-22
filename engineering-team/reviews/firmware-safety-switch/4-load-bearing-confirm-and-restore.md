# Review: Story 4 — The load-bearing confirm and "Restore firmware's version" in the Explorer

**Reviewer:** Claude (acting as Reviewer), with two independent read-throughs: one of the server half, one of the Explorer half, each in its own scratch copy at HEAD.
**Date:** 2026-12-22
**Diff:** `git diff b8a5edf77..HEAD`, 53 files. b8a5edf77 is the ADR PR's head (TapestryProtocol/tapestry#564, still open). HEAD is 67b9b37ce on branch `A12.15.d-load-bearing-and-restore`, local only.
- f1a0c37f5: the failing tests approved at the test gate, with ADR Amendment 1 and the test plan.
- 02d435423: SF1 re-aimed for `takeRelationships` (found in Implementation; audited below).
- 29cde2da7: the ledger row `2026-12-22-drain-suite-leaves-reader-stubbed`.
- 67b9b37ce: the implementation.

**Inputs:**
- story `engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md` (AC-1 to AC-12, and its Deviations section);
- ADR `engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md` (Accepted; Amendment 1 ratified at the test gate);
- test plan `engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md`;
- the guide subsection "Firmware safety, and firmware's own items (A12.15)" with story 4's addition (decisions 72 to 76), words CH341 to CH358, and wireframe states 1 to 15 of `FirmwareSafety.dc.html`;
- CLAUDE.md's invariants and the SBA-pubkey rule.

## Quality gates (run by reviewer, not trusted)

`npm test` was not run on this Mac, because it writes to the live agent-memory instance. Every run went through the safe wrapper.

- [x] **The Implementer's scoped gate, in the worktree.** 153 top-level suites (every Explorer suite, every suite that reads the docs or modules this diff changes, and the lists of stories 2 and 3) plus `operations.test.js=operations`:

  > `Overall: PASS — 7396 passed, 0 failed, 96 skipped across 434 suites · record tmp/gate-runs/20261222T005209Z-38697-e420.json`

  It ran after the last code change (the `CASES.kernelConcept` rename, below) and before the commit, so its content is HEAD's code. The first run of that gate failed one real case, L10 of `dictionary-edit-concept` ("looked up by name in the code but renamable: concept"). The cause was the new map `CASES = { concept: 'concept', … }` in `_firmwareSafety.js:47`, which reads to the scan as a lookup by name. The key is now `kernelConcept`; L10 passes.

- [x] **The server read-through's gate, in `copy-d4revsrv`.** `operations.test.js=operations` plus 22 top-level suites:

  > `20261222T010947Z-2743-c974 [d4rev-srv] — FAIL, exit 1, 4788 passed, 101 failed, 62 skipped, 303/303 suites`

  None of the 101 comes from the diff.
  - 95 are mcp-server (36) and mcp-server-http (59). The copy has no `clients/mcp/node_modules`. With that install linked from another worktree whose lock matches: `[d4rev-srv-mcp] — PASS, exit 0, 116 passed, 0 failed`.
  - 6 need git history, which a copy lacks: XB2, GB36, FV20, gate-result-record A2, harness-lint's shallow-clone case and brains-launcher-repo W1c. All six pass in the worktree's gate above.

- [x] **The Explorer read-through's sweep, in `copy-d4revui`.** Every `test/tapestry-explorer-*.test.js`: 89 suites, 1264 passed, 0 failed.
- [x] **UI build.** `npx vite build` exits 0 in both copies. In the built CSS, `.explorer-load-bearing`, `.explorer-load-bearing-edit`, the restore control's rules and `.explorer-move-back` are top level. Every `:is(` in the build belongs to the jsonjoy and page styles, none to the Explorer. Braces in `explorer.css` balance (753 each).
- [ ] `npm run test:playwright`: not run. AC-12's Light, Dark, narrow and focus-outline checks were not done in a browser. They wait for the staging smoke test.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._

### Bite checks

For each row, a one-line scratch edit took the guard out in a copy, the named suites ran through the wrapper, and the file was restored and compared identical with the worktree.

**The server (21 rows)**

| # | Guard taken out | Cases that failed |
|---|---|---|
| S1 | `loadBearing` never on a blocked answer (`_removal.js:713`) | L12c |
| S2 | typeBreaks names every changed field (`_firmwareSafety.js:123`) | L12b |
| S3 | a value equal to the one held is left out (`_firmwareSafety.js:123`) | L12b |
| S4 | the fields in the order slug, alias, category (`_firmwareSafety.js:121`) | L12b |
| S5 | update-node's refusal carries `fields` (`update-node.js:328`) | L12a, L12b |
| S6 | `refusal.js` passes `loadBearing` through (`refusal.js:35`) | L12a, L12b |
| S7 | delete-concept needs acceptBreaking (`delete-concept.js:132`) | L8a, L12a |
| S8 | delete-set takes acceptBreaking (`delete-set.js:110`) | L8e, L12c |
| S9 | delete-node's accepted dry run names its case (`delete-node.js:255`) | L12c |
| S10 | update-concept names `concept-slug` (`update-concept.js:97`) | L12a |
| S11 | the read is owner-only (`firmware-edits.js:64`) | FR1, FR7 |
| S12 | with `node`, only the node's own item (`firmware-edits.js:100`) | FR3, FR4, FR5, FR9 |
| S13 | with `node`, only relationships *into* it (`firmware-edits.js:101`) | **none** (finding 7) |
| S14 | with `node`, every item is read (`firmware-edits.js:98`) | **none** (finding 6) |
| S15 | `from.concept` only for a set or superset (`_edits.js:124`) | **none** (finding 8) |
| S16 | `wouldAdd` counts the added nodes (`_edits.js:198`) | FR3 |
| S17 | a bad `takeRelationships` ref is refused (`_seed.js:353`) | TR4 |
| S18 | one bad ref refuses the whole call (`_seed.js:352`) | TR4 |
| S19 | a named kept relationship is brought back (`_seed.js:402`) | TR2, TR3 |
| S20 | a claim ref is accepted and does nothing (`_seed.js:350`) | **none** (finding 10) |
| S21 | the reinstall route's answer unchanged by `every` and `detail` (`installRoute.js:160`) | **none** (finding 9) |

**The Explorer (30 rows)**

| # | Guard taken out | Cases that failed |
|---|---|---|
| E1 | the dry run sends acceptBreaking (`useConfirmDelete.js:152`) | DNL1; RD19, RS2, RDL1 |
| E2 | the delete always accepts (`useConfirmDelete.js:165`) | DN8, DNL4; RD23, RDL3 |
| E3 | the delete never accepts (`useConfirmDelete.js:165`) | DNL3, DNL6; RDL3 |
| E4 | the Sets dry run accepts (`SetsTable.jsx:191`) | ST11, SS4, SSL1 |
| E5 | the Sets delete always accepts (`SetsTable.jsx:203`) | ST13, SSL4 |
| E6 | the word's check accepts (`useDeleteWord.js:91`) | DN1, DS3, DNL1 |
| E7 | deleteShown's load-bearing branch put back (`explorerChange.js:672`) | RL13, FB6, DS1 |
| E8 | CH344 replaced by CH59 (`ConfirmDelete.jsx:161`) | DNL2, DNL3, DNL6; RDL2, RDL3; SSL1 to SSL3 |
| E9 | the block's case lines swapped (`explorerChange.js:1960`) | RL2; SSL1, SSL2 |
| E10 | the edit card replaces the failure panel (`EditWordFields.jsx:216`) | EWL1 to EWL5 |
| E11 | `role="alert"` on the edit card (`EditWordFields.jsx:219`) | EWL1 |
| E12 | focus to the edit card's title (`EditWordFields.jsx:172`) | EWL1 |
| E13 | "anyway" resends with acceptBreaking (`EditWordFields.jsx:202`) | EWL2 |
| E14 | Keep editing focuses the first named field (`EditWordFields.jsx:206`) | EWL3 |
| E15 | Esc in the edit card (`EditWordFields.jsx:221`) | **none** (finding 11) |
| E16 | the edits read for the owner only (`useFirmwareEdits.js:20`) | RF3b; MB5 |
| E17 | the edits read only for `node.own` (`useFirmwareEdits.js:20`) | RF3b |
| E18 | restoreShown for the owner only (`explorerChange.js:2027`) | RL7 |
| E19 | the restore never sends a move (`explorerChange.js:2020`) | RL6; RF7 |
| E20 | takeRelationships only when there is one (`explorerChange.js:2039`) | RL8; RF6 |
| E21 | focus to the h1 after a restore (`useRestoreFirmware.js:100`) | RF6 |
| E22 | opening the restore card closes the delete card (`useRestoreFirmware.js:77`) | RF10 |
| E23 | opening the delete card closes the restore card (`WordPage.jsx:162`) | RF10 |
| E24 | CH355's place (`WordConcepts.jsx:136-138`) | MB1 |
| E25 | CH356 only for one set (`explorerChange.js:2091`) | RL11; MB4 |
| E26 | the move card opens with firmware's set chosen (`WordConcepts.jsx:422`) | MB2, MB3 |
| E27 | refreshEdits after a move (`WordConcepts.jsx:338`) | MB3 |
| E28 | CH356's accessible name (`WordConcepts.jsx:492`) | MB1, MB2, MB3, MB6 |
| E29 | CH357 names only missing memberships (`explorerChange.js:2051`) | **none** (finding 11) |
| E30 | no panel for a restore failure after its card closed (`useRestoreFirmware.js:104`) | **none** (finding 11) |

### Probes of what no case pins

**The server**
- **`first` without `node`.** `first=1` lists 1 of 2 with `more: 1`; `first=0` lists none with `more: 2`; `first=abc` is refused 400 `invalid-input`. With `node`, `first` is ignored.
- **Ends by address or key.** A ref with `from` by address and `to` by key brings the membership back. The same ref twice makes one link.
- **With takeAll.** A bad ref beside `takeAll: true` is still refused `not-firmware`. A type in the wrong case (`has_element`) is refused.
- **Racing another lifecycle run.** With a backup holding the lifecycle lock, a `takeRelationships` call answers 409 `busy` and nothing changes. The lock is taken before the plan (`seed-firmware.js:176`).
- **Principle 4.** A firmware relay given a `dog` section kept beside it, renamed with safety off, then restored with `take` and again with `takeAll`: the dog section and the owner's own dog membership stay, and the read lists nothing. The restore writes only the node's tags, name, tapestryValue and labels (`_seed.js:535-541`). Finding 12 is the one wrinkle.
- **The docs' counts.** 92 operations built (graph 73, rules 4, import 2, export 2, lifecycle 11), 7 owner-only, counted from the catalog files. STACK and the catalog doc say the same; catalog-counts passes.
- **The read's cost, without a stack.** Each call builds firmware's target (about 44 ms; it reads the firmware folder each time) and plan (about 20 ms), makes 3 or 4 statements over firmware's own nodes and the relationships out of them, and, when anything is kept, scans the change entries (385 ms on david.tapestry.ninja, the ADR's measure). Nothing is read per graph node, so staging's 3.1 million users don't enter. Not measured on a deployed instance (finding 13).

**The Explorer**
- **A stale edits answer.** From Fido to Rover with Fido's read out, then that read answered listing Rover's node: nothing shows on Rover. The page is keyed by node, the hook drops a late answer, and `firmwareEdits` filters by key.
- **How often the read is sent.** Once per page view, none on another tab or on coming back, and one more with each page re-read or move: as decision 76 and ADR § 3a have it.
- **A load-bearing dry run answered after its card closed.** Dropped; the next press's delete sends `{ node }` and shows CH59.
- **Restore pressed while a delete is sending.** Both cards stand (finding 2).
- **A restore answered after the reader left the page.** The run succeeds and no toast shows (finding 5).
- **Typing after the edit card shows.** The card stays, and "Change the alias anyway" saves the refused body, not what was typed after (finding 1).
- **Esc on the edit card.** It closes, sends nothing and puts focus on the alias input, as the guide's keyboard section has it; unpinned (finding 11).
- **Keyboard order.** The restore control comes before "Delete {name}…". In the edit card: the title, the filled button, Keep editing, then the form. "Move it back" follows its line.
- **Colours.** No red in the new code; only existing tokens (`--space-1..4`, `--line-1`, `--border-hairline`, `--radius-lg`, `--surface-card`, `--container-prose`), so Light and Dark follow.

## Spec adherence
- [x] Every acceptance criterion has a passing test (the plan's coverage map, all green).
- [ ] No criterion is silently dropped: **AC-4 is not met in one case** (finding 1).
- [x] No behavior added that isn't in the story.

## ADR adherence
- [x] **§ 1a.** The dry runs send `acceptBreaking: true`; an accepted delete carries `loadBearing` on would-delete and deleted only, and the three result schemas declare it (L12f). The delete sends acceptBreaking only after a dry run named a case; finding 4 asks that the case be one the card words.
- [x] **§ 2a.** Save first; a load-bearing refusal names every changed field in order and shows the card; "anyway" resends the last body with `acceptBreaking: true`. Finding 1 is where § 2a's "the last body" and AC-4's "everything the form holds" part.
- [x] **§ 3a.** An owner-only read with `node` and `first`, end names, `from.concept` and `wouldAdd`; the reinstall route still calls the read with no options (`installRoute.js:160`).
- [x] **§ 4a.** The restore is seed-firmware `take: [key]`, a whole run.
- [x] **§ 5c.** "Move it back" through move-element, and `takeRelationships` refused `not-firmware` with nothing written. Finding 3 is a type check § 5c implies.
- [x] **Amendment 1.** Items 1 to 4 hold (FR4, FR5, RF1, RF3b, RF7, RL8).
- [x] Files changed match the implementation notes, apart from three the server needed for the ADR's facts: `refusal.js`, `_removal.js` and `openapi.js` (deviation, judged right below).
- [x] No new dependencies.

## The test change after the gate — audited
- **02d435423, SF1.** SF1 pinned seed-firmware's inputs exactly, and § 5c adds `takeRelationships`. The re-aim adds the one name and changes nothing else; the plan's re-aims list it. Sound.

## Deviations (Implementer) — audited

Each was checked against the code, the ADR and the design.

**The server**
- **`from.concept` from the plan:** true (`_edits.js:114-131`), within Amendment 1, right. Its `null` case is unpinned (finding 8).
- **With `node`, every item:** true (`firmware-edits.js:98-102`), right; unpinned (finding 6).
- **A claim ref accepted as a no-op:** true (`_seed.js:350`), within the ADR; in practice hard to reach, but unpinned and the input's description overstates it (finding 10).
- **`refusal.js`, `_removal.js`, `openapi.js`:** true; the plumbing the ADR's facts need. Right.
- **The agents' docs leave the load-bearing facts to /docs and the catalog:** right; SKILL.md never carried story 2's load-bearing text either.

**The Explorer**
- **The delete accepts any `loadBearing`:** true, within § 1a's wording, but not the safest reading (finding 4).
- **The edit card isn't the `Card` component:** true; matches wireframe state 13. Right.
- **Old values from the opening section, new from the sent body:** true and within § 2a; see finding 1 for what happens when the reader types after.
- **Esc acts as Keep editing:** true and right; unpinned (finding 11).
- **CH357 names only missing memberships:** true and right; unpinned (finding 11).
- **"Move it back" needs one set and `list-element-moves` offering firmware's set:** true (`WordConcepts.jsx` `offered`), within § 5c; its second half unpinned (finding 11).
- **The `refreshEdits` and `initial` props:** true; pinned by MB3 and MB2. Right.
- **The edits read follows every page read that answers:** true (probe above). Right.
- **CH355's place:** true; pinned by MB1. Right.
- **The restore card closes the delete card through its Keep:** true, except while the delete is sending (finding 2).
- **A delete opened while a restore is out:** true; the design doesn't cover it; acceptable as disclosed; its guard is unpinned (finding 11).
- **A 401 or 403 on the edits read goes to no gate:** true; consistent with decision 76. Right.

## Concept-graph integrity
- [x] No concept or firmware definition changed; no reinstall needed.
- [x] Handles: none added.

## Things tests can't catch
- [x] No secrets. No hardcoded SBA pubkey: the restore and the deletes find the assistant at run time.
- [x] No leftover debug logging, no commented-out code, no TODOs.
- [x] `node` and `takeRelationships` never reach Cypher text.
- [ ] Races: findings 1, 2 and 5.
- [x] Security: the read and the restore are owner-only (S11, FR7); an admin gets 403.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.
- [x] Never ran the full `npm test` on this Mac.

## Product-guide adherence
- [x] Every string is from the words file (RW1, RW2).
- [x] Tokens, not raw values; no red; the empty state of decision 76 (no control while the read is out or fails).
- [ ] The narrow layout differs from the wireframe (finding 18).

## Findings

### Blocking

1. **"Change … anyway" saves the refused body, not what the form holds** (`EditWordFields.jsx:202`; `:153-164`, `:209-212`). Typing doesn't close the load-bearing card, so a reader who changes the alias again with the card up and then presses "Change the alias anyway" saves the older value; the form then closes, and what was typed after is lost. AC-4 says the save goes through "with everything the form holds", and decision 72 says the filled button "saves everything the form holds". **Ask:** close the load-bearing card on any change to the form, so the next Save sends what the form holds and asks again; add a case (an EWL variant) that types after the card shows and pins that the card closes and the next Save sends the new value.

### Non-blocking

2. **The restore card and the delete card can stand together** (`WordPage.jsx:160`; `useConfirmDelete.js:172-174`; `useRestoreFirmware.js:75-83`). While the delete is sending, `del.keep()` returns without closing, yet the restore card opens. The guide says the two cards never stand together. **Ask:** while the delete is sending, the restore control's press does nothing; add an RF10 variant.
3. **A missing firmware link of any type can read as a move** (`explorerChange.js:2017`, `moved`). It doesn't check `type === 'HAS_ELEMENT'`, and the server gives `from.concept` for any relationship out of a set, a set link (`IS_A_SUPERSET_OF`) included. Such a link would be offered as "Move it back", which move-element can't do, and left out of the restore. Probably hard to reach, since a set's own page rarely lists its parent's concept. **Ask:** a move is a missing `HAS_ELEMENT` only; add an RL6 row with a missing set link whose `from.concept` is among the page's concepts, pinning that it goes to `relationships`.
4. **A delete accepts a `loadBearing` the card has no words for** (`useConfirmDelete.js:131`; `SetsTable.jsx:155`). An unknown case shows a plain CH59 card, and the delete still sends acceptBreaking: the Explorer would accept a breaking change it never described. **Ask:** accept only when `loadBearingBlock(...)` gives a block, so an unworded case meets the refusal and shows CH54 with its code (decision 7); add a DNL variant.
5. **A restore answered after the reader leaves the page shows nothing** (`useRestoreFirmware.js:91`). The run succeeds and no toast shows where the reader is; story 3 settled that a delete's toast still shows. **Ask:** on `restored` after the page has gone, still show CH353's toast (no focus move, no refresh); add an RF variant.
6. **Nothing pins that the read with `node` reads every item** (`firmware-edits.js:98`, S14). Without `every: true` it keeps the first 20, so on an instance with more than 20 listed edits a node sorted past the 20th loses its restore and its "Move it back". **Ask:** an FR case with 21 or more listed edits that reads a node sorting after the 20th.
7. **Nothing pins "relationships into the node" only** (`firmware-edits.js:101`, S13). **Ask:** FR4 also reads firmware's set after the move and pins that nothing is listed for it.
8. **Nothing pins `from.concept: null`** for a `from` that is not a set or superset (`_edits.js:124`, S15). **Ask:** a unit case on `editsOf(…, { detail: true })` in `test/operations/lifecycle/firmware-edits.test.js`.
9. **Nothing pins the reinstall route's answer as story 1 set it** (`installRoute.js:160`, S21). **Ask:** in `firmware-install-stops-for-edits`, pin the edits answer's keys (no `wouldAdd`) and a relationship end's keys (`address`, `tapestryKey`).
10. **The claim no-op is unpinned and the input's description overstates it** (`_seed.js:350`, S20; `seed-firmware.js:107`). The description says "one missing is made again", which isn't true of a `b` claim. **Ask:** say in the description that a claim comes back with its node's tags, and pin the acceptance with a TR case.
11. **Explorer guards no case catches** (E15, E29, E30, and deviation 6's second half). **Ask:** Esc in EWL3 (sends nothing, focus on the alias input); a restore card with a `differs: 'properties'` relationship, pinning CH357 names only the missing; a restore failure after its card closed shows no panel; an MB case where `list-element-moves` doesn't offer firmware's set, pinning no CH356.
12. **For the owner: a restore leaves the owner's rename in a section kept beside the node.** After `take: [C]`, C's name is firmware's again, but its `tapestryOwnSections` still holds the owner's `name` and `slug`, and nothing reports the mismatch. The cause is seed-firmware's existing `take` (`_seed.js:535-541`), within ADR § 4a, and principle 4 holds: the section is kept. **Ask:** a ledger row, or the owner's answer to whether a restore should carry firmware's name into a section kept beside it, as update-node's rename does.
13. **The read's cost isn't measured on a deployed instance.** The ADR's Consequences ask for the measured time in the review. Staging and david.tapestry.ninja don't run this code yet. **Ask:** time `GET /api/tapestry/lifecycle/firmware-edits?node=<one of the owner's own words>` as the owner in the staging smoke test, and record it here. Optional, later: skip the change-entry scan when the node is neither kept nor the end of a kept relationship, and cache the target per process.

**Nits**

14. update-node's refusal message nests a colon inside a colon-led list: "…changes its slug: its slug is how the code reads it: with another, …" (`_firmwareSafety.js:114`). **Ask:** "the code reads it by its slug; with another, …".
15. BIBLE's seed-firmware API row still says "Owner and admins" (`BIBLE.md:565`); the diff edited that row, and the operation has been owner-only since ADR 0124. **Ask:** "The owner only".
16. `wouldAdd`'s "the ones deleted here" (`firmware-edits.js:70,87`; BIBLE `:463`; catalog `:269`) also counts a node new in a carried firmware version not yet installed. **Ask:** "firmware nodes the graph lacks, such as ones deleted here".
17. CH356's accessible name, "Move {name} back to {set}", doesn't contain the visible "Move it back" (WCAG 2.5.3, Label in Name); CH11 and CH127 share the pattern. A question for the product team, not the code. **Ask:** a ledger row.
18. Under 1024 px the title row turns to a column, so the restore control and "Delete {name}…" each take a row (`explorer.css:4119-4137`); the wireframe's narrow view keeps them on one row under the title. **Ask:** wrap them as `.explorer-title-controls` does.

### Harness friction
- **My claim about the MCP suites was wrong.** I recorded that mcp-server and mcp-server-http fail under the wrapper on any tree. They fail in a worktree or copy that lacks `clients/mcp/node_modules`; with it, they pass (116/0). The story's gate should link that install as it links the root one.
- **Suites print their summaries in different shapes** (no leading spaces in some, the suite's name first in others), which broke two summary parsers this story.

## Verdict

**CHANGES_REQUESTED.** One blocking finding: AC-4's "everything the form holds" isn't met once the reader types after the load-bearing card shows (finding 1). Findings 2 to 5 are behaviour the design or the ADR implies and should be fixed with it; 6 to 11 are test gaps; 12 and 17 are questions for the owner or the product team; 13 waits for staging; 14 to 18 are nits.

---

# Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-22
**Diff:** `git diff f3afb05dc..HEAD`, 27 files, the owner's "Fix findings first":
- 55e6faf76: BIBLE says seed-firmware is the owner's alone (finding 15), its own doc commit. Checked by the 31 suites that read the BIBLE: `Overall: PASS — 1147 passed, 0 failed, 29 skipped across 31 suites` (`tmp/gate-runs/20261222T020034Z-8909-c181.json`).
- f3be63b2e: the ledger rows `2026-12-22-restore-leaves-rename-beside` (finding 12, a decision owed by the owner) and `2026-12-22-move-back-label-not-in-name` (finding 17, for the product team).
- 0b67b9053: the tests, before the fixes.
- 7de661002: the fixes for findings 1 to 5 and 18, the story's deviations corrected and extended, and the ledger row `2026-12-22-save-anyway-sends-the-older-body`.
- 7e7c7fb49: the wording nits, findings 10, 14 and 16, in their own commit.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, in the worktree**, on HEAD's code. The story's 153 top-level suites, with mcp-server and mcp-server-http added back (`clients/mcp`'s install linked from a worktree whose lock is the same, then removed), plus `operations.test.js=operations`:

  > `Overall: PASS — 7525 passed, 0 failed, 96 skipped across 436 suites · record tmp/gate-runs/20261222T023443Z-64160-0f37.json`

  The story's deviations and the Save-anyway ledger row were written while it ran; no suite reads either, and harness-lint is clean.
- [x] **The tests failed first.** On the round-1 code, with only 0b67b9053's tests in the worktree: EWL7, RF2b, RF10b, RF13, the RL6 row, DNL7 and SSL5 failed, each for the reason the plan gives; EWL3, RL9, MB8, RF14, DN1 (re-aimed), FR11, FR12, FE22, RE5 and TR6 passed. Each pin's bite was shown in a scratch copy (the test plan's "Review round 1 additions").
- [x] **UI build**, from a copy of the worktree: `✓ built in 16.04s`; `.explorer .explorer-title-controls` and its narrow rule are top level. Braces in `explorer.css` balance, 766 each.

## Each round-1 finding

| # | Resolution | Where | Checked by |
|---|---|---|---|
| 1 | **Fixed.** Any change to the form (a field, or the name) closes the load-bearing card; focus stays where the reader typed | `EditWordFields.jsx:210-216`, `:298` | EWL7 |
| 2 | **Fixed.** `closeDelete` answers false while the delete is sending, and the restore's press then does nothing | `WordPage.jsx` (`closeDelete`), `useRestoreFirmware.js:79-80` | RF10b |
| 3 | **Fixed.** A move is a missing `HAS_ELEMENT` only | `explorerChange.js:2018` | the RL6 row |
| 4 | **Fixed.** The delete accepts only when `loadBearingBlock` gives a block, which depends on the case alone (`explorerChange.js:1968-1969`), so every worded case still accepts | `useConfirmDelete.js:136`, `SetsTable.jsx:156` | DNL7, SSL5; DNL3, DNL6, SSL1 still pass |
| 5 | **Fixed.** A `restored` answer after the page has gone shows CH353's toast, with no focus move and no read; any other late answer is dropped | `useRestoreFirmware.js:94-101` | RF13 |
| 6–9 | **Pinned.** | firmware-edits-read, firmware-edits, firmware-install-stops-for-edits | FR11, FR12, FE22, RE5 |
| 10 | **The finding's premise was wrong; resolved the other way.** A claim ref is refused, not accepted: `refKey` (`_seed.js:351`) needs both ends to be firmware nodes, and a claim's far end never is. The edits read keeps claims apart (`_seed.js:261-266`), so the Explorer never sends one. TR6 pins the refusal; the input's description says a claim can't be named and comes back with its node's tags; the story's deviation, which said "accepted", is corrected. Round 1's audit of that deviation ("true") was wrong too | `seed-firmware.js:107` | TR6 |
| 11 | **Pinned.** RF14 pins what the reader sees (the `openNow` guard is masked by press's resets when taken out alone); MB8's second variant pins `moveControls`, which leaves a refused move out before `offered` sees it | edit-word, firmware-restore-lib, restore-firmware, move-element | EWL3, RL9, RF14, MB8 |
| 12 | **Ledger row**, for the owner | `ledger/2026-12-22-restore-leaves-rename-beside.md` | — |
| 13 | **Open, carried to the staging smoke test.** The read's time on a deployed instance can't be measured before this code runs there | — | — |
| 14 | **Fixed.** "the code reads it by its slug; with another, …" | `_firmwareSafety.js:114` | L12b |
| 15 | **Fixed.** "The owner only" in the API row and in §7 | `BIBLE.md:451`, `:565` | the 31 BIBLE suites |
| 16 | **Fixed.** "the firmware nodes the graph lacks, such as ones deleted here" | `firmware-edits.js:70,87`, catalog `:269`, `BIBLE.md:463` | help-matches-answers, openapi suites |
| 17 | **Ledger row**, for the product team | `ledger/2026-12-22-move-back-label-not-in-name.md` | — |
| 18 | **Fixed, differently from round 1's ask.** The fix agent first wrapped the two controls only while the restore showed, so "Delete {name}…" changed parent, and remounted, when the edits read answered after the page: focus held on it would drop. Now the group stands whenever either control shows, as a concept's does (`ConceptHead.jsx:91-92`), with the same margins as the lone control's rules, so a lone "Delete {name}…" draws as before | `WordPage.jsx:103-111`; `explorer.css` | RF2b (the delete control's group the same before and after); DN1 re-aimed |

## New in this round

- **Deviations added to the story, for the owner to ratify at this gate:**
  - typing closes the load-bearing card (finding 1);
  - "Save anyway" left as story 20 made it, with its own ledger row;
  - the restore's press does nothing while a delete is sending (finding 2);
  - a word's title controls stand in one group (finding 18);
  - a late restore still shows its toast (finding 5);
  - the delete accepts only a worded case (finding 4, replacing round 1's "any");
  - the claim ref corrected (finding 10).
- **Found in passing: "Save anyway" has finding 1's shape** (`EditWordFields.jsx:202`, story tapestry-explorer-change #20): it resends the last body after the reader has typed again. CH44 keeps its lines up while the reader edits, so story 4's fix doesn't carry over as is. Ledger row `2026-12-22-save-anyway-sends-the-older-body`; not this story's.
- **Nit, left with a reason:** the two `.explorer-title-row > .explorer-delete-control` rules (`explorer.css:3029`, `:3072`) now match nothing on a word's page, since the group always wraps. A CSS case in delete-node pins the first, and they cost nothing, so they stay; recorded in the story's deviations.

## Harness friction
- **A remount can't be tested in the Explorer suites' harness**, since every commit gives the tree new nodes. RF2b pins the structure that prevents it, not the focus itself.
- **A zsh glob in a gate command** (`--include=*.test.js`, unquoted) expanded to nothing and ran zero suites, reading `Overall: PASS — 0 passed`. Quoted, it ran the 31. A gate whose suite count is 0 should be read as no gate.

## Verdict

**PASS.** Every blocking and should-fix finding is fixed and tested first. The test gaps are pinned. The questions are on the ledger. Finding 13, the read's time on a deployed instance, is carried to the staging smoke test, where this review gets that figure.

## Staging smoke test (2026-12-22, after TapestryProtocol/tapestry#573)

The build PR merged into staging as 47d5e4a44 at 03:30:09Z with every check green (run 50961992030, CF18 included), after staging's safe-to-merge check said safe. Staging hadn't moved since #564 (9aff4d8b6), so no second-lander checks applied. Deploy run 50963635101 succeeded in 1 min 39 s.

- **Tier 1:** stable after 3 polls; Neo4j ready after 4.
- **Tier 2:** every page and public API answered 200, apart from `get-user-data` on a large follow graph (504), SMOKE_TEST.md's known gotcha. Search returned hits.
- **Tier 3:**
  - `/docs` lists `GET /api/tapestry/lifecycle/firmware-edits`, which it didn't before the deploy, and documents `takeRelationships`. Signed out, the read answers 401 ("Sign in as the owner to do this.").
  - The bundle changed (`index-CnpSBm6J.js` → `index-vNDoXo5r.js`) and holds the new read, `takeRelationships`, `acceptBreaking` and the new classes.
- **Finding 13, the read's time, as staging's owner in Chrome, three calls each:**
  - the whole graph: 470, 521 and 468 ms;
  - one of the owner's own words ("bengal cat"): 450, 435 and 441 ms;
  - one of firmware's nodes ("word"): 500, 522 and 429 ms.
  - The first call after the deploy took 1,492 ms.
  - On the pages, the read sent with a word's page took 1,028 ms and 623 ms.
  - Staging has no firmware edits (`count 0`, `wouldAdd 0`), so these figures leave out the change-entry scan, which runs only when something is kept (385 ms on david.tapestry.ninja, the ADR's measure).
  - **Finding 13 is resolved for staging.** An instance with many edits would add that scan.
- **Tier 4, as the owner:**
  - A concept page's title row is unchanged.
  - The owner's own word "superset for the concept of bengal cats" and firmware's "superset for the concept of words" each send the edits read once. Neither shows a restore control, since nothing is edited, and there's no panel.
  - On "Tapestry for Cat", "Delete Tapestry for Cat…" stands alone in the title row's controls group, the row's last child, at its right end, as before.
  - No console errors after a reload. The narrow layout wasn't checked in the browser.
- **Tier 5:** `/api/firmware-safety` reads `{"on":true,"source":"default"}`, so safety stayed on. `lifecycle status` and `describe-node` answer 200.
- **Not checked live:** the load-bearing cards and the restore itself. Each needs safety off, or a firmware edit made on staging, and neither was done without the owner's word.
