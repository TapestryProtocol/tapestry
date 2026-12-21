# Review: Story 3 — The switch and firmware's controls in the Explorer

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 76a98e929..HEAD`, 51 files. The merge base with `origin/staging` is 76a98e929, the ADR commit. HEAD is aa69d451a on branch `A12.15.c-explorer-switch`.
- 16c07efa8: the failing tests approved at the test gate, with ADR Amendment 1 and the test plan.
- fd4bb9381, 5f64087e9, 371f8505f, b205edb67, e3c1ec27f: test changes after the gate (audited below).
- aa69d451a: the implementation.

**Inputs:**
- story `engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md` (AC-1 to AC-13; questions 1 to 3 decided as recommended);
- ADR `engineering-team/decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md` (Accepted; deviations (a) and (b) and Amendment 1 ratified);
- test plan `engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md`;
- the guide subsection "Firmware safety, and firmware's own items (A12.15)", decisions 50 to 58, and words CH320 to CH353 in section 4.9 of `product-team/guides/tapestry-explorer-design-words.md`;
- CLAUDE.md's invariants and the SBA-pubkey rule.

## Quality gates (run by reviewer, not trusted)

I didn't run `npm test` on this Mac, because it writes to the live agent-memory instance. Every run went through the safe wrapper (`safe-run-in.sh`), in the scratch copy `copy-review`. Before the gate I checked that every tracked file under `src/`, `ui/src/`, `test/`, `product-team/guides/`, `scripts/` and `package.json` in the copy matches the worktree at HEAD. After the bite checks and probes, I checked it again.

- [x] **Scoped gate, my run at HEAD's content.** The suites in `words-suites.txt` and `c-impl-suites.txt`, plus `operations.test.js=operations`. `npm run gate:status`:

  > `20261220T234149Z-62179-f4db [review-c] started 2026-12-20T23:41:49.892Z on an unknown commit — FAIL, exit 1, 5211 passed, 4 failed, 25 skipped, 355/355 suites; failed: harness-lint, operations/graph/batch-agent-through-cli, operations/graph/batch, operations/input-from-a-file-agent-through-cli`

  All four failures come from the copy having no `.git`, not from the diff:
  - batch GB36, batch-agent-through-cli XB2 and input-from-a-file-agent-through-cli FV20: "could not read the history … fatal: not a git repository".
  - harness-lint, one case: "the real repo lints clean from a shallow clone", which failed on `git rev-parse --path-format=absolute --git-common-dir`. The brief named only the first three. This one fails for the same reason.
  - The four extra skips (25 against 21) are git-dependent cases too: 5211 + 4 + 25 = 5219 + 0 + 21.
- [x] **The worktree's own run (the Implementer's), read back.**

  > `20261220T232300Z-49302-b3f4 [a12-15-c-impl] started 2026-12-20T23:23:00.840Z on e3c1ec27+dirty — PASS, exit 0, 5219 passed, 0 failed, 21 skipped, 355/355 suites`

  - It ran before the implementation was committed. It finished at 23:31:32Z, and aa69d451a was committed at 23:32:08Z.
  - The record's `dirtyCount` of 30 is the implementation's 29 files plus the `node_modules` link.
  - My run covers the committed content.
- [ ] `npm run test:playwright`: not run. AC-13's Light, Dark, 44 px and focus-outline checks were not done in a browser (finding 5).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

### Bite checks

For each row:
1. I backed the file up in the copy and made the scratch edit, which had to match exactly once.
2. I ran the named suites through the wrapper.
3. I restored the file and checked it against the backup and against the worktree.

All 16 rows applied and were restored identical.

| # | Guard taken out | Cases that failed |
|---|---|---|
| B1 | The PUT no longer drops a read already out (`FirmwareSafetyContext.jsx:100`) | **none** (finding 7) |
| B2 | useChange never calls `recheck` (`useChange.js:59`) | SS1; ES2 |
| B3 | WordPage's `dropLocks` keeps every refusal (`WordPage.jsx:208`) | PS1 |
| B4 | The group's Esc doesn't call `preventDefault()` (`FirmwareSafetyGroup.jsx:64`) | SG4 |
| B5 | ConceptHead's rename form gated by `controls.rename` again (`ConceptHead.jsx:108`) | RS4 |
| B6 | An admin's switch not disabled in `groupView` (`explorerSafety.js:126`) | FL10 (lib); none in the menu suite, since the provider's `ask` refuses a non-owner |
| B7 | delete-node's already-gone answer says `firmware: false` (`delete-node.js:305`) | **none** (finding 13) |
| B8 | `goneAnswer` always says `firmware: false` (`_removal.js:717`) | **none** (finding 13) |
| B9 | useDeleteWord closes the card on every re-read (`useDeleteWord.js:91`) | DS3 |
| B10 | The Properties add form gated by `controls` again (`PropertiesTable.jsx:451`) | PS-P3 |
| B11 | No focus back to the switch when a change answers (`FirmwareSafetyGroup.jsx:59`) | SG5, SG6 |
| B12 | CH252 regardless of `locked` (`explorerChange.js:1597`) | ES1 |
| B13 | ConfirmDelete never draws CH341 (`ConfirmDelete.jsx:130`) | RS2; SS3; DS2 |
| B14 | The menu's Esc ignores `defaultPrevented` (`BrainstormUserMenu.jsx:86`) | SM4, SG4 |
| B15 | SetsTable keeps lock refusals in `refusedLinks` after a change (`SetsTable.jsx:115`) | SS2 |
| B16 | A read answer that a newer read overtook is not dropped (`FirmwareSafetyContext.jsx:82`) | SG10 |

### Probes of what no case pins

Each probe is a scratch copy of a page suite's harness with one probe case, run in the copy, then moved out of it. None is committed.

- **Probe A (rename form, finding 1).** Set's rename form, opened with safety off and typed into, kept open as safety comes on (version 2). Then saved, with update-concept answering 409 `firmware-concept`.
  - The panel reads "Not saved / The graph refused this change. … / Show the technical details". That is CH43, CH54 and CH53, with no CH339 and no CH330. `recheck` was not called.
  - The same save sent while the page read safety off shows the same panel, with no CH340 and no CH330. `recheck` was called once.
- **Probe B (concept delete, finding 1).** Set's delete pressed with safety off, the dry run refused `firmware-concept`. The card reads "set is not deleted" with CH54 and CH53, no CH339, no CH340 and no CH330. `recheck` was called once.
- **Probe C (edit form, finding 2).** Bella's edit opened while locked, then the value set to unlocked, version 1. The open form still holds CH338, CH252 and CH330 ("Open firmware safety"), and the name is not an input.
- **Probe D (menu, finding 3).** The owner opens the confirm, then a mousedown on the body closes the menu. The provider still holds `change: {"to":false,"phase":"confirm"}`.
  - The account button reopens the menu with the confirm showing and focus on "Turn firmware safety off?".
  - After closing it again, `openSwitch()` (CH330's press) opens the menu with focus on the confirm's title, not on the switch.
- **Probe E (Properties focus, finding 4): inconclusive in the harness.** A kept add form was cancelled with safety on. Focus went to a "Add a property" button that the page doesn't draw while locked. The harness's `attachRefs` sets refs on commit and never clears them on unmount, so the ref still pointed at the old button. React clears an object ref when its element unmounts, so in a browser the target is null. Finding 4 rests on reading the code.
- **Probe F (retry, finding 6).** "Try again" after a failed turn-off, with the second PUT held: CH323, CH324 and CH325's second string ("Turning safety off…") stand in the group while the retry is out.

## Spec adherence

| AC | Tests | Result |
|---|---|---|
| AC-1 Where it stands, who sees what | FL7, FL10; SG1, SG2; SM1 | met |
| AC-2 Turning off asks once | FL4, FL5, FL8; SG4, SG5 | met. A confirm left open when the menu closes comes back (finding 3) |
| AC-3 Turning on asks nothing | FL4, FL8; SG6 | met |
| AC-4 The switch shows the server's state | FL2, FL3, FL6, FL9; SG3, SG7, SG12 | met, with deviation (b). The retry's look is finding 6, and B1 is unpinned (finding 7) |
| AC-5 The page follows at once | FL3; SG9, SG10; RS3, SS2, MS1, PS1, DS3, ES3 | **partly**: an edit opened while locked doesn't follow safety going off (finding 2) |
| AC-6 Firmware's items get the instance's own controls | FB1–FB4; RS1, PS-P1, DO-S1, ES1, MS2 | met, except CH4 (deviation (a), ratified) |
| AC-7 A firmware delete's confirm says it comes back | RS2, SS3, DS2; L11a–L11d | met. Already-gone answers are unpinned (finding 13) |
| AC-8 A load-bearing write, until story 4 | FB6; DS1, SS4 | met. A concept's load-bearing delete and rename fall to ChangeFailure's CH54, as the guide asks |
| AC-9 The lock line | FL11, FL12, FB4, FB5, FW2; re-aimed PP2, VP2, DO, ST10, MV6, PL17, EP; PS-P2; SG8 | met |
| AC-10 Nothing else changes | FW3; every existing page case with no safety value | met |
| AC-11 An edited item reads as locked | AC-9's cases | met |
| AC-12 A switch flipped elsewhere | FL11, FL12; SS1, ES2 | **partly**: the lock line's words show only in the edit, the move, the take-out and the set link's take-out. The rename, the three deletes, the property writes, the values chooser and the description offer show CH54 (finding 1) |
| AC-13 Words and looks | FW1–FW3; SG1, SG4, SG5, SG11 | words, the real switch, focus and the narrow layout met. Focus with a stale confirm is finding 3. Light and Dark against the drawing are unchecked (finding 5) |

## ADR adherence

| ADR | As built | Result |
|---|---|---|
| § 1 explorerSafety.js, twelve exports (Amendment 1) | `src/lib/explorerSafety.js:182-185` | matches |
| § 1 provider: reads on `active`, on each pathname, on `recheck`; drops a read a newer one overtook; one PUT at a time; 401/403 to `onReadStatus` | `FirmwareSafetyContext.jsx:78-107` | matches. The PUT also drops a read already out, which goes beyond the ADR and is sound. A read sent during a PUT isn't dropped (finding 7) |
| § 1 DEFAULT_SAFETY, `useSafetyFollow` | `:27-43`, `:171-179` | matches |
| § 2 menu: `extraSection`, `openSignal`, Esc `defaultPrevented` | `BrainstormUserMenu.jsx:39,61-66,86,260` | matches |
| § 2 ExplorerFrame "passes them while the gate holds owner or admin" | `ExplorerFrame.jsx:61,89-90` | **deviates in letter**: `openSignal` is passed in every state. The reason holds, but it isn't recorded (finding 10) |
| § 2 the group: switch, admin's aria-disabled, confirm focus, Esc, focus after a change (Amendment 1 item 7), opening on request | `FirmwareSafetyGroup.jsx` | matches, except opening on request with a confirm left in state (finding 3) |
| § 3 `locked` on the four helpers, defaulting to true | `explorerChange.js:579,1149,1381,1581` | matches |
| § 4 switch-following reads: WordPage, WordConcepts, SetsTable, useDeleteWord | `WordPage.jsx:325-330`, `WordConcepts.jsx:211-214`, `SetsTable.jsx:113-116`, `useDeleteWord.js:71-92` | matches |
| § 4 "An open form is never closed by a change (decision 54)" | ConceptHead `formStays`, PropertiesTable `formsStay`, WordFields' copied answer | matches for safety coming on. For safety going off, the copied answer keeps the locked form (finding 2) |
| § 4 CH14 for a load-bearing element | `explorerChange.js:651` | matches |
| § 5 useChange: `sentOff`, `lock`, `recheck` | `useChange.js:39,57-60` | matches |
| § 5 table: SetWhere CH333; WordConcepts CH334 and CH336 | `SetWhere.jsx:117-118`, `WordConcepts.jsx:379,457-459` | matches |
| § 5 table: "ChangeFailure, propertyFailure, EditWordFields' panel: `firmware-node`, `firmware-concept`: CH339" | EditWordFields only (`EditWordFields.jsx:199-200`) | **deviates**: ChangeFailure and propertyFailure are unchanged (finding 1) |
| § 6 LockLine, CH341 through `outcome.data.firmware` (Amendment 1 item 2) | `LockLine.jsx`, `ConfirmDelete.jsx:130,142-146` | matches |
| § 6 the delete answers' `firmware`, every 200 answer (Amendment 1 item 3) | `delete-node.js:221,249,276,305`, `_removal.js:706,717-727`, `delete-set.js:47`, `delete-concept.js:53` | matches. The repeat values are unpinned (finding 13) |
| § 7 words; the seven retired rows; CH342–CH353 out | `explorerWords.js:720-746`; words file rows | matches |
| Implementation notes: files | ChangeFailure.jsx and useDeleteConcept.js listed, not changed | useDeleteConcept follows through `shown` (fine). ChangeFailure is finding 1 |
| Amendment 1 item 4: the vite alias | `ui/vite.config.js:125,133` | matches |

No new dependency. No new lint, typecheck or build tooling.

## Deviations (Implementer) — audited

The story has no `## Deviations` section, and the implementation commit lists none. The diff departs from the ADR in two places: finding 1, the CH339 rule left out of ChangeFailure's callers, and finding 10, `openSignal` passed in every state. Neither is recorded (finding 11).

## The test changes after the gate — audited

| Commit | What it changes | Verdict |
|---|---|---|
| fd4bb9381 | place-node's word loop skips CH242, which holds no string once retired (Amendment 1) | legitimate. No assertion weakened |
| 5f64087e9 | RS2 looks for CH341's node form only outside its concept form. The filled concept form "The concept set comes with the firmware, so the next firmware install puts set back." holds the node form "set comes with …" word for word | legitimate. A card holding the node form alone still fails at `textNode`, and one holding both still fails here |
| 371f8505f | ES2 counts only the save's `recheck` calls. The fake refuses every delete check `firmware-node`, so the page's own check, sent while it reads safety off, calls `recheck` (ADR § 5) | legitimate. The save's count is still exactly 0 and exactly 1 |
| b205edb67 | The page and trail suites serve `GET /api/firmware-safety`. The ADR's Phase 3 notes named only top-bar and menu | legitimate. The Tester missed two suites that render ExplorerPage |
| e3c1ec27f | RS4 and PS-P3, written by the Implementer before the code: decision 54 on the concept page, and a delete confirm that follows its control | consistent with ADR § 4 (and its useDeleteWord rule for the confirm). Neither case saves the kept form, so neither sees finding 1. PS-P3's delete half can't tell a closed card from a hidden one (finding 8) |

**A test-plan gap:** the plan has no case for § 5's ChangeFailure and propertyFailure row. RD18 (`test/tapestry-explorer-rename-delete-concept.test.js:1394-1404`), unchanged at the gate, uses `firmware-concept` as its "any other" refusal and pins CH54 for it, which contradicts § 5.

## The implementation's choices — judged

1. **Concept page, decision 54.**
   - Keeping the rename form, the add form, a change card and the values chooser open is right by ADR § 4.
   - The delete confirm following its control matches § 4's useDeleteWord rule.
   - Focus to the title after a kept rename form is cancelled is a sound fallback.
   - The problems:
     - the kept forms' saves don't show the lock sentence (finding 1);
     - PropertiesTable has no such fallback (finding 4);
     - the add form's group choice vanishes (finding 9);
     - the concept's and a property's delete cards are hidden, not closed (finding 8).
2. **The edit form's copied answer.** Right for safety coming on (decision 54). Wrong for safety going off (finding 2).
3. **The provider.**
   - (a) Dropping a read already out when a PUT goes is sound. A read sent during the PUT is not dropped, and B1 shows the drop is unpinned (finding 7).
   - (b) `tryAgain` is right: a read after a failed read, the same change after a failed change.
   - (c) A confirm left open across a click outside is wrong (finding 3).
   - (d) The confirm's sending form during a retry is acceptable, but it's the owner's call (finding 6).
4. **useChange through a ref.** Sound. `send` keeps its identity, so useDeleteWord's effect (which lists `sendCheck`) doesn't re-run and close the card on every switch change. `sentOff` reads the last committed value at send time.
5. **WordPage and useDeleteWord.**
   - Re-reading only on a word's page is sound: WordConcepts and SetsTable follow on their own.
   - The flag is sound. It can outlive a quiet re-read that fails, after which the next re-read of the word leaves an open card to its check, which is harmless.
6. **The server.**
   - `firmware` on an already-gone answer, read from the list at answer time, is sound. A delete doesn't edit the list, so it still names the item, and "the next install puts it back" holds.
   - `FIRMWARE` in `_removal.js` is fine, since delete-node already requires `_removal` for its shared pieces.
   - The values are unpinned (finding 13).
7. **LockLine importing ChangeFailure.** The import direction is fine in itself. But it leaves the CH339 rule to each caller of ChangeFailure, and only EditWordFields took it (finding 1).
8. **The menu.**
   - `openSignal` in every state is right: a value swapped to 0 would itself open the menu. It is an unrecorded deviation from § 2's letter (finding 10).
   - `disabled` for the owner and aria-disabled for an admin follows § 2.
   - Focus back from the body or the group only is sound.
   - The admin look with no provider appears only in suites. ExplorerFrame is rendered only inside ExplorerPage's provider.
9. **The shared menu with no new props.** It is unchanged (SM1, and `tapestry-explorer-menu` passes), except for § 2's `defaultPrevented` return, which applies on every page (finding 14).
10. **Words.**
    - CH320 to CH341 are verbatim (FW1).
    - CH342 to CH353 are not in WORDS.
    - The seven retired rows read "retired 2026-12-20 | no string. …", as CH20's and CH29's do.
    - No component holds a literal word.
    - CH328's `{state}` words sit in `explorerSafety.js` (finding 12).
11. **Invariants.** No added line holds a 64-hex key or the local SBA prefix.
    - The switch is the owner's instance setting, not a POV view.
    - Nothing gates publication.
    - Every firmware branch is computed when it's read, from the switch's state and the operations' answers.
    - The new `firmware` field is a fact, and no answer says safety is off.
    - Nothing removes locally authored state.

## Concept-graph integrity

- [x] No concept handle in code. The Explorer learns firmware's items from what the operations answer.
- [x] No concept definition changes, so no firmware reinstall (ADR: "No").
- [x] Nothing re-derives domain facts from BIBLE.md.

## Things tests can't catch

- [x] No secrets in the diff.
- [x] No `console.log`, `debugger`, TODO or FIXME in the added lines.
- [x] No commented-out code.
- [ ] Error paths: finding 1 (lock refusals in seven panel families), finding 3 (a stale confirm).
- [ ] Concurrency: finding 7 (a read sent during a PUT).
- [x] Input at boundaries: the PUT body is exactly `{ on }`, from the provider alone (S4 holds the path to one file).

## House rules check

- [x] Concept Graph API authority respected. No concept work.
- [x] No new lint, typecheck or build tooling. The vite change is an alias in the existing pattern.

## Product-guide adherence

- [x] Copy matches the words file's rows verbatim (FW1, FW2, FW3).
- [ ] Design-guide patterns:
  - The lock sentence on a refusal is not the guide's in seven panel families (finding 1).
  - The edit form with safety off keeps CH252, CH338 and CH330 (finding 2).
  - CH330's landing is wrong after a stale confirm (finding 3).
  - Light and Dark are unchecked (finding 5).

## Findings

| # | Severity | path:line | Finding | Ask |
|---|---|---|---|---|
| 1 | **blocking** | `ui/src/pages/explorer/ChangeFailure.jsx:110-112`; `RenameConceptForm.jsx:152`; `ConfirmDelete.jsx:123` with `ConceptHead.jsx:31,79`; `src/lib/explorerChange.js:1840` (propertyFailure, used by `NewPropertyForm.jsx:66`, `ChangePropertyCard.jsx:61`, `ConfirmPropertyDelete.jsx:44`, `PropertiesTable.jsx:225`); `NewElementForm.jsx:337` (CH69 panel); `test/tapestry-explorer-rename-delete-concept.test.js:1394-1404` | ADR § 5 says ChangeFailure and propertyFailure show CH339 for `firmware-node` and `firmware-concept`, and its Consequences list "CH339 on a lock refusal that showed CH54 before". Only EditWordFields does. The rename, the three delete cards (word, set, concept), the property add, change, delete and values writes, and the description offer show CH43 or "{name} is not deleted" with CH54 and the code: no CH339, no CH340, no CH330 or CH331 (probes A, B). This fails AC-12, and the premise of decision 54 on the concept page: "its save meets the lock … the lock sentence for its code". RD18 pins the opposite, and the plan has no case | Show `lockSentence(code, …)` and then `lockFollow` (a LockLine) in every panel that can meet `firmware-node` or `firmware-concept`. Fill CH339[0] with the node's or set's name, and CH339[1] with the concept, bold. Either make ChangeFailure render `answer.lock` itself (moving `Runs` and `boldWords` to a leaf module breaks the cycle), or pass a LockLine from each caller. Back to the Tester: re-aim RD18's sample to a code that isn't a lock, and add cases for a kept rename, a delete card and a property write, each refused while locked and while `sentOff` |
| 2 | should-fix | `ui/src/pages/explorer/WordFields.jsx:381,399-400` | The edit copies describe-section's answer when opened. An edit opened while safety is on keeps its locked shape after the owner turns safety off: CH338 with "Open firmware safety" under a name that can't be changed, and CH252 under the title (probe C). With safety off, CH338 is untrue and CH252 is what decision 55 removes. The guide's table and AC-5 want the form of the instance's own element, in place | Keep the copy only where the live answer would close something (decision 54). Where the live answer opens more (`rename` yes, or `whose` firmware and unlocked), take its form, keeping what was typed. Add a case: open the edit locked, unlock (version 1), then no CH252, CH338 or CH330, and the name is an input |
| 3 | should-fix | `ui/src/pages/explorer/FirmwareSafetyContext.jsx:120-130`; `FirmwareSafetyGroup.jsx:41-50` | A confirm open when a click outside closes the menu stays in the provider's state (`phase: 'confirm'`). Reopening the menu shows it, with focus pulled to its title. CH330's `openSwitch()` then lands focus on the confirm's title, not the switch, against the guide's "with the switch in view and focus on it" (probe D). The guide closes floating things one at a time, and the menu's close takes the confirm with it | Close the confirm (`keep()`) when the group unmounts while `phase` is `'confirm'`, or when the menu closes. Add a menu case: confirm open, outside mousedown, reopen, then no CH323. And `openSwitch()` then focuses the switch |
| 4 | should-fix | `ui/src/pages/explorer/PropertiesTable.jsx:158-166,179` | A kept add form, change card or values chooser closed while safety is on sets a focus target ("Add a property" or the row's control) that isn't drawn while locked. Focus drops to the body, unlike ConceptHead's title fallback. The target is cleared only when met, and the effect runs on every render, so when safety later goes off and the control returns, focus jumps to it, out of the menu where the owner just pressed the switch. The harness keeps stale refs, so no stack-free case shows it (probe E) | Fall back to the card's head (`head`, always drawn) when the target isn't drawn, and clear the target either way. A case needs the harness to clear refs on unmount, or an assertion on `focusTo` |
| 5 | should-fix | `ui/src/pages/explorer/explorer.css:3741-3833` | AC-13's looks against `FirmwareSafety.dc.html` (Light, Dark, 760 px), which the plan gives to review "in the browser", were not checked. From the code alone: 44 px comes from `--control-h` (`explorer-own-tokens.css:7`), and the 2 px outline from `.explorer :focus-visible` (`explorer.css:31-32`) | Do the browser check before PASS, on a stack the owner allows: each of the drawing's states, Light and Dark, and narrow |
| 6 | nit | `ui/src/pages/explorer/FirmwareSafetyContext.jsx:141-143`; `src/lib/explorerSafety.js:131-133` | "Try again" after a failed turn-off brings the confirm back in its sending form (CH323, CH324, "Turning safety off…", disabled) while the retry is out (probe F). The guide says "with no second confirm". This one asks nothing, but it reads as the confirm returning | The owner's call. Accept it and record it, or show the retry in progress on the switch, as CH327 does for turning on |
| 7 | nit | `ui/src/pages/explorer/FirmwareSafetyContext.jsx:95-107` | The PUT drops reads already out, but a read sent while the PUT is out (a page opened, or a `recheck`) is not dropped. If it answers after the PUT with the value from before it, the switch flips back. Bite B1: the drop itself has no case | Raise `readSeq` again when the PUT answers, and add an SG case with a GET held across a PUT |
| 8 | nit | `ui/src/pages/explorer/useDeleteConcept.js:45`; `PropertiesTable.jsx:392` | The concept's and a property's delete cards are hidden while their control is gone, not closed. Turning safety off again shows the old card with its old dry run. A word's card closes (useDeleteWord). PS-P3's delete half can't tell the two apart | Close the card when its control goes, as a word's does |
| 9 | nit | `ui/src/pages/explorer/PropertiesTable.jsx:130` | `groups` comes from `controls`, so with safety on a kept add form loses its "where it goes" choice (CH171). The chosen value is still held and sent | Compute `groups` from `formsStay` |
| 10 | nit | `ui/src/pages/explorer/ExplorerFrame.jsx:89-90` | ADR § 2 says ExplorerFrame passes `extraSection` and `openSignal` "while the gate holds owner or admin". `openSignal` goes in every state. The comment's reason is right: 3 swapped to 0 would open the menu | Record it as a deviation (finding 11) |
| 11 | nit | `engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md` | No `## Deviations` section, though finding 10 deviates from the ADR's letter, and finding 1 came from a choice (leaving ChangeFailure unchanged) | Add the section with what remains after the fixes |
| 12 | nit | `src/lib/explorerSafety.js:40` | CH328's `{state}` words ("on", "off") are copied into `STATE_WORDS`, outside explorerWords' `FILLS`, where the words tests would read them | Optional: hold them in `FILLS` and pass them in |
| 13 | nit | `src/operations/catalog/graph/delete-node.js:221,305`; `_removal.js:717`; `delete-set.js:47`; `delete-concept.js:53` | Amendment 1 item 3 puts `firmware` on the already-gone and blocked answers. Bites B7 and B8 set the already-gone values to false, and the locks suite and delete-node's suite still passed | L11 rows: a repeat delete of firmware's element, set and concept answers `firmware: true`, and delete-node's blocked dry run of firmware's element does too |
| 14 | nit | `ui/src/components/BrainstormUserMenu.jsx:86` | § 2's `defaultPrevented` return applies on every page, with no new props. `Proposals.jsx:143` and `ManagedBy.jsx:67` call `preventDefault()` on Esc in their own elements, so with the menu open and focus tabbed into one of them, Esc now closes only that thing | None. Recorded for the shared menu's other pages |

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*

None new.
- The copy without `.git` fails four suites, not the three the brief named: harness-lint's shallow-clone case also reads git.
- The page render harnesses (`attachRefs` in the page suites) set refs and never clear them on unmount, so a case can't see focus sent to a control that has gone (probe E). That is a test-harness limit, noted here for the Tester. It isn't a harness-definition defect.

## Verdict

**CHANGES_REQUESTED**

The switch itself is built as the ADR and the guide say. The provider's state machine, the menu group, the shared menu's three props, the words, and the delete answers' `firmware` fact match, and the gate passes. Sixteen bite checks show the cases hold most guards.

But the diff departs from ADR § 5 in a way that the story's AC-12, and decision 54 on the concept page, depend on.
- Only the edit, the move and the two take-outs show the lock sentence.
- The rename, every delete card, every property write and the description offer still show CH54 with the code for a firmware lock (finding 1, blocking).
- The concept page's kept forms then meet a refusal that doesn't say why.
- The test plan had no case for it, and RD18 pins the old behaviour.

Three should-fix issues are confirmed by probe or by reading the code:
- an edit opened while locked doesn't follow safety going off (finding 2);
- a stale confirm comes back, and takes CH330's focus (finding 3);
- the Properties kept forms lose focus, and later steal it (finding 4).

AC-13's browser check is still owed (finding 5).

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 227973b5b..93c49d46b`: three commits, 20 files, +929 −29. HEAD is 93c49d46b on branch `A12.15.c-explorer-switch`.
- 34fffcaf6, tests: L11e to L11j in the locks suite (finding 13).
- ca0f0d9e5, tests:
  - RD18 re-aimed;
  - RS5 to RS7, DS4, SS5, PS-P4 to PS-P7, DO-S2, CL48, ES4, SG13 and SG14;
  - the test plan's "Cases from the review (round 1)".
- 93c49d46b, code and records: findings 1 to 4 and 7 to 9, and the story's `## Deviations`.

**Inputs:**
- round 1 above (findings 1 to 14);
- the story with its Deviations, ADR 0003 and the test plan;
- the whole story's diff against staging;
- the AC-13 record, `/private/tmp/claude-501/s/332368011228/scratchpad/ac13-check/record.md`, with its screenshots and its harness (`scratchpad/ac13-dist/safety-harness.html`, source `scratchpad/copy-ac13/ui/src/safetyHarness.jsx`).

### What I ran

The rules were round 1's:
- I didn't run `npm test`, and I never ran `test/operations.test.js` alone.
- Every run went through `safe-run-in.sh`, in the scratch copy `copy-review2`.

The copy matched the worktree at HEAD before the gate, and again after the bites and probes. I compared all 5,788 tracked files under `src/`, `ui/src/`, `test/`, `product-team/guides/`, `scripts/`, `engineering-team/`, `ledger/` and `package.json`, and none differed.

**The scoped gate.** The suites are the 84 files in `words-suites.txt` or `c-impl-suites.txt`, plus `operations.test.js=operations`, run with `GATE_JOBS=6`. `npm run gate:status`:

> `20261221T004258Z-42777-294a [review-c2] started 2026-12-21T00:42:58.617Z on an unknown commit — FAIL, exit 1, 5231 passed, 4 failed, 25 skipped, 355/355 suites; failed: harness-lint, operations/graph/batch-agent-through-cli, operations/graph/batch, operations/input-from-a-file-agent-through-cli`

- **The four failures are round 1's four.** Each comes from the copy having no `.git`:
  - XB2, GB36 and FV20 say "could not read the history … not a git repository";
  - harness-lint's shallow-clone case fails on `git rev-parse --path-format=absolute --git-common-dir`.
- **The totals match the worktree run** the brief quotes, `Overall: PASS — 5239 passed, 0 failed, 21 skipped across 355 suites`: 5231 + 4 + 25 = 5260 = 5239 + 0 + 21. The four extra skips depend on git.
- **One suite hung: `operations/import/file-rebuild-answer`.**
  - Its harness child wrote its answers at 19:50, then didn't exit, holding a closed socket.
  - After about 17 minutes I killed that child, a process of my own scratch run. The suite then reported 14 passed, 0 failed, in 1,090 s.
  - Run alone afterwards, it passed 14 of 14 in normal time. The story doesn't touch import.
- **A slip of mine.** I ran the probe generator once by mistake while the gate ran. It wrote four probe files into the copy's `test/` from 19:51:57 to 19:52:01, and I removed them at once.
  - The gate runs an explicit list, so no suite ran them.
  - The only listed suite that reads `test/` is `stack-free-npm-test`. It ran fifth and finished in 1.3 s at about 19:43.

**16 bite checks** (table below). For each, I backed the file up, made one edit that had to match exactly once, ran the named suites, restored the file, and compared it byte for byte with the backup. All 16 applied and were restored identical. R08 needed a redo, explained under the table.

**Seven probes, A to G** (table below).
- Each is a copy of a page suite with probe cases added and its runner limited to them. They ran in the copy and were deleted afterwards. None is committed.
- Each probe stands in for FirmwareSafetyProvider's re-read once the switch is on: after the refusal, it turns the safety value locked, at version 2. Probe F instead turns safety on and off, as the owner's switch does.

**Not run:**
- harness-lint: the copy has no `.git`, and I run git in the worktree only for `log`, `show` and `diff`. The brief reports it clean on the committed branch.
- Playwright.

No run printed a `safebin:` line.

### Bite checks (round 2)

| # | Guard taken out | Cases that failed |
|---|---|---|
| R01 | ChangeFailure never takes the lock branch (`ChangeFailure.jsx:107`) | RS5, RS6; DS4; SS5; PS-P4; DO-S2 |
| R02 | ChangeFailure's LockLine always `sentOff={false}` (`:108`) | RS5, RS6; DS4; SS5; PS-P4; DO-S2 |
| R03 | `deleteOutcome` drops `lock` (`src/lib/explorerChange.js:710`) | CL48; RS6; DS4 |
| R04 | `setOutcome` drops `lock` (`:976`) | CL48; SS5 |
| R05 | No `keep()` when the group unmounts (`FirmwareSafetyGroup.jsx:56`) | SG13 |
| R06 | No second `readSeq` raise when the PUT answers (`FirmwareSafetyContext.jsx:104`) | SG14 |
| R07 | PropertiesTable's focus as in round 1: the target kept until met, no fallback to the head (`PropertiesTable.jsx:168-170`) | PS-P6 |
| R08 | `groups` gated by `controls` again: round 1's line, deps included (`:131`) | PS-P7 |
| R09 | No close of a property's delete card when its control goes (`:399`) | PS-P5 |
| R10 | No close of the concept's delete card when its control goes (`useDeleteConcept.js:51`) | RS7 |
| R11 | WordFields never takes the new answer (`WordFields.jsx:306`) | ES4 |
| R12 | WordFields always takes it, with no decision-54 guard (`:304`) | ES4 |
| R13 | delete-node's already-gone answer says `firmware: false` (round 1's B7; `delete-node.js:305`) | L11e |
| R14 | `goneAnswer` always says `firmware: false` (round 1's B8; `_removal.js:727`) | L11f, L11g |
| R15 | delete-node's blocked dry run says `firmware: false` (`delete-node.js:221`) | L11h |
| R16 | `carryOut`'s answers say `firmware: false` (`_removal.js:706`) | L11b, L11c, L11i, L11j |

R08's first try changed only the condition. It left the memo's deps as `[formsStay, facts]`, so the memo never recomputed, and nothing failed. That was my bite's fault. The row above is the redo, with round 1's line exactly.

### Probes (round 2)

In every probe the change was sent while the page read safety off.

| Probe | Where | Before the re-read | After the re-read answers locked |
|---|---|---|---|
| A | set's delete card on its concept page, its dry run refused `firmware-concept` | CH339's second form, CH340 and CH330; `recheck` called once | no panel, no card, no "Delete set…" |
| B | set's rename form (kept open, decision 54), refused `firmware-concept` | CH339's second form and CH340 | both still stand; the form is open |
| C | Fido's delete card, its dry run refused `firmware-node`, the follow-up check refused too | CH339 and CH340 | no panel; the follow-up check (the third dry run) closed the card |
| D | alias's delete card on relationship type's Properties tab, its dry run refused `firmware-concept` | CH339's second form and CH340 | no panel, no card |
| E | alias's change card (kept open), its save refused `firmware-concept` | CH339's second form and CH340 | both still stand; the card is open |
| F | firmware breeds' delete card on the Sets tab: opened with safety off, then safety on (version 2), then off again (version 3) | the card with its list, after one dry run | with safety on, no card. Off again, the card is back with its first list, still after one dry run |
| G | firmware breeds' delete card, its dry run refused `firmware-node` | CH339 and CH340 | no panel, no card |

### Round 1's findings

**Finding 1 (blocking): resolved in the forms kept open; not in the four delete cards (finding 15).**
- **The lock branch.** ChangeFailure (`ui/src/pages/explorer/ChangeFailure.jsx:107-108`) draws a refusal marked with `lock` for `firmware-node` or `firmware-concept` like this:
  - CH339's form for the code, in a LockLine;
  - then CH340 when `lock.sentOff`;
  - then CH330 for the owner or CH331 for an admin;
  - and no CH54, no CH53 and no "Try again".
- **It applies only when the caller gives no `sentence`.** No caller round 1 named gives one for a lock code:
  - RenameConceptForm (`:152`);
  - ConfirmDelete under ConceptHead, whose `refused` covers only CH300 to CH302, and under SetsTable and WordPage;
  - the property panels, since `propertyFailure` has no sentence for a code it doesn't word;
  - the description offer, since `useDescriptionOffer` passes the answer through.
- **The fills hold.**
  - The property operations refuse only `firmware-concept` (`_properties.js:672`). Its CH339 form takes `{concept}`, which every property panel passes.
  - The delete cards pass `name`. The concept's card passes its own name as `heldConcept`.
- **`lock` reaches the cards.**
  - `deleteOutcome`, and with it `conceptDeleteOutcome`, and `setOutcome` keep `lock` (`src/lib/explorerChange.js:702,710,976`).
  - SetsTable's `failureOf` passes a refusal through unchanged.
- **`recheck` is called once for a change sent unlocked, and never for one sent locked** (`useChange.js:59`). Each new case's spy pins that.
- **The tests.**
  - Bites R01 to R04 fail the new cases.
  - RD18's re-aim to `not-own-concept` is fair, since that code still reads CH54.
- **No import cycle.** ChangeFailure imports LockLine, and LockLine imports Runs.jsx, not ChangeFailure. ChangeFailure re-exports `Runs` and `boldWords`.
- **The gap:** in the delete cards, the panel lasts only until the re-read it asks for answers (probes A, C, D and G; finding 15).

**Finding 2: resolved.**
- WordFields (`:304-307`) takes describe-section's new answer into an open edit, unless the new answer would take away a name input the edit holds.
- What was typed survives the swap. EditWordFields keeps `values = { ...initial, ...edits }`, and the name in its own state.
- describe-section's `firmwareEnumerated` doesn't follow the switch, so the name is the only thing a new answer could close.
- ES4 passes, and R11 and R12 each fail it.

**Finding 3: resolved.**
- The group calls `keep()` when it unmounts (`FirmwareSafetyGroup.jsx:56`).
- `keep` keeps its identity and goes through `changeKept`, which clears only a confirm. A change already sending, and a CH328 panel, stay.
- SG13 passes, and R05 fails it.

**Finding 4: resolved.**
- Focus falls back to the card's head (`PropertiesTable.jsx:168`), and the target is used up either way.
- The one target set before its control may be drawn is `sendValues`' (`:212`). It meets a control that is drawn while the choice goes (`:259-264`, aria-disabled), so the fallback doesn't pull focus in the middle of a choice.
- PS-P6 passes, now that the suite's `attachRefs` clears a ref whose element has gone. R07 fails it.

**Finding 5: discharged, with limits.**
- **What the record and screenshots show:**
  - every step's words and order against the drawing's markup;
  - Dark at all ten steps, Light at four;
  - red only inside role="alert" panels, by computed colour;
  - all 11 controls at 44 px or more;
  - the 2 px outline on the switch and on the confirm's title;
  - role="switch" with aria-checked, and aria-disabled for an admin;
  - the narrow layout at a 760 px window.

  The screenshots I opened match the record.
- **What it leaves out:**
  1. **No side-by-side view.** The drawing was never rendered beside the harness: words, order and states were compared through the `.dc.html`'s markup and step logic. Spacing, radii and colours against the drawing were not compared by eye.
  2. **Not the real menu.** The account menu is a static copy of BrainstormUserMenu's open panel. The real menu, floating over a page, wasn't seen.
  3. **No clicking.** Focus moves, Esc, and the confirm opening and closing were left to the stack-free menu suite.
  4. **Not all of Light.** Light was seen at four of the ten steps.
  5. **Not the fix round's code.** The record says the harness was built "with the fix round merged". It wasn't:
     - it was built at 19:35 from `copy-ac13`, before the fix commit at 19:41;
     - that copy holds the fix round's FirmwareSafetyGroup and FirmwareSafetyContext;
     - it holds round 1's ChangeFailure, LockLine, PropertiesTable, WordFields, useDeleteConcept and explorerChange, and has no Runs.jsx.

     explorer.css and the components the ten steps draw match HEAD byte for byte, apart from LockLine's import line, so the record's results hold at HEAD. The fix round's one new look, CH339's panel in a delete card or a form, wasn't viewed.
- **Why I accept it:**
  - the measurable parts of AC-13 were measured;
  - the drawing can't run outside its design-canvas runtime.

  The owner should know that "matches the drawings" rests on markup.

**Finding 6: recorded, for the owner** as the story's deviation 2 (below).

**Finding 7: resolved.** `FirmwareSafetyContext.jsx:104` raises `readSeq` when the PUT answers. SG14 passes, and R06 fails it.

**Finding 8: resolved for the concept's and the property's cards; the Sets tab's card still comes back (finding 16).**
- RS7 and PS-P5 pass, and R10 and R09 fail them.
- Closing with the control is also what removes finding 15's panel.

**Finding 9: resolved.** `groups` takes `formsStay` (`PropertiesTable.jsx:131`). PS-P7 passes, and R08 fails it.

**Finding 10: recorded, for the owner** as deviation 1 (below).

**Finding 11: resolved.** The section is there, but one of its sentences is wrong (finding 16).

**Finding 12: closed, as left.** ADR § 1 fixes the signature `groupView(state, role, WORDS)`. The change was optional.

**Finding 13: resolved.** L11e to L11j pass, and R13 to R16 fail them.

**Finding 14: closed.** It was recorded only.

### The story's deviations — audited

The two ratified at the Architecture gate match ADR 0003 (lines 314-316). The four for the owner:

1. **`openSignal` in every gate state.** It matches `ExplorerFrame.jsx:61,89-90`: the group is passed only for the owner and an admin, `openSignal` always. The reason holds: CH330 calls `openSwitch()`, and CH330 shows only for the owner.
2. **"Try again" after a failed turn-off.** It matches `tryAgain`'s `changeSent(changeAsked(…))` and round 1's probe F.
3. **Decision 54 on the concept page.**
   - It matches ConceptHead's `formStays` and PropertiesTable's `formsStay`, and the title fallback.
   - **Wrong:** "A delete confirm still closes with its control". It doesn't on the Sets tab (probe F; finding 16).
   - **Unnamed:** PropertiesTable's fallback to the card's head (finding 4's fix), the same kind of choice as the title fallback.
4. **An already-gone answer's `firmware`, worked out when the answer is given.** It matches `delete-node.js:305` and `delete-set.js:47`, and round 1 judged it sound.

### Findings

#### Blocking

15. **The four delete cards drop AC-12's lock panel as soon as the re-read it asks for answers.**
    - **Where:**
      - the cards: `ui/src/pages/explorer/useDeleteConcept.js:51,53`; `useDeleteWord.js:87`; `PropertiesTable.jsx:399,402`; `SetsTable.jsx:316`;
      - the trigger: `useChange.js:59`.
    - **What happens:**
      1. A delete card's dry run or delete, sent while the page reads safety off, meets a firmware lock.
      2. The card shows CH339, CH340 and CH330: finding 1's fix.
      3. useChange calls `recheck()`. The re-read answers locked, and the page follows, which takes away the card's control.
      4. Each card then goes with its control:
         - the concept's card and a property's close (finding 8's fix);
         - a word's closes when the follow-up check hides "Delete {name}…";
         - a set's is hidden.
      5. Probes A, C, D and G: after one read, the panel is gone, and focus, which stood on the panel's place, drops to the body.
    - **Why it blocks.**
      - AC-12 says "the failure panel says so in the lock line's words. From then on, the page shows safety on."
      - The guide's "A lock that refuses" says "The failure panel stands where that change's panel stands".
      - A panel that stands for one read's round trip tells the reader nothing they can take in. These are four of the places round 1's blocking finding 1 named.
      - The forms kept open are fine (probes B and E).
    - **Why the cases miss it.** RS6, DS4 and SS5 pass a `recheck` spy that counts its calls and never changes the safety value, so the page never follows inside them.
    - **Where it came from.** Two rules were written for the owner flipping the switch in the menu, and neither meets AC-12's own re-read:
      - ADR § 4's rule for useDeleteWord: "keeps an open card open, unless its answer hides the control";
      - round 1's ask under finding 8, "Close the card when its control goes". That ask was mine. This round I checked it as a claim (the reviewer role, step 10).
    - **Asked change:**
      - Keep a card that shows a lock refusal (phase failed, with `outcome.lock`) when its control goes, until the reader closes it. Its Esc then puts focus on a place that is still drawn, such as the title or the card's head.
      - A card that is still reading, or asking to confirm, still closes with its control (finding 8).
      - Record the rule in ADR 0003 as an amendment to § 4, for the owner.
      - Back to the Tester for cases on the element's, the set's, the concept's and a property's delete cards. In each, `recheck` turns the safety value locked, with its version raised. The panel, with its words, still stands after that, and Esc then closes it.

#### Non-blocking

16. **nit: a set's delete card on the Sets tab is hidden, not closed** (`ui/src/pages/explorer/SetsTable.jsx:316`).
    - The card stands only while `place.remove` holds, and nothing closes it.
    - Probe F: it opened with safety off and went with safety on. When safety went off again, it came back with its first dry run's list, and no second dry run was sent.
    - This is finding 8's defect, on the one card round 1 didn't name. It makes the story's deviation 3 wrong where it says "A delete confirm still closes with its control" (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md:142`).
    - **Asked change:**
      - Either close the card when `place.remove` turns false (unless its delete is out, and keeping finding 15's lock panel), with an SS case like RS7;
      - or correct the sentence.

      Either way, name PropertiesTable's fallback to the card's head in deviation 3.
17. **nit: PropertiesTable closes a property's delete card even while its delete is out** (`ui/src/pages/explorer/PropertiesTable.jsx:399`).
    - useDeleteConcept (`:51`) and useDeleteWord (`:87`) leave a card whose delete is out to its answer.
    - If safety comes on in this tab while a property's delete is out, the answer lands in an unmounted ConfirmPropertyDelete. A success still shows its toast through `onDone`, but a refusal's panel is lost.
    - **Optional:** keep a card whose delete is out, as the other two do. ConfirmPropertyDelete would have to say when its delete is out.

#### Harness friction

None new.
- The gate hang (above) came from a harness child that didn't exit. It didn't recur when the suite ran alone, so I count it as the environment's.
- The page suites' safety stand-ins make `recheck` a spy that never moves the switch. That is how finding 15 got past every case. This is a note for the Tester, not a defect in the harness definition.
- Like story 2's round 2, this section ends at its verdict, with no "On PASS" heading after it.

### Verdict

**CHANGES_REQUESTED**

- **One blocking item:** finding 15, the four delete cards losing AC-12's panel.
- **Round 1's findings:**
  - resolved: 2, 3, 4, 7, 9, 11 and 13;
  - discharged with limits: 5;
  - recorded for the owner: 6 and 10;
  - closed: 12 and 14;
  - finding 1: resolved in the forms kept open, open in the delete cards (finding 15);
  - finding 8: resolved for two of its three cards (finding 16).
- **What is right:**
  - ChangeFailure's lock branch, with its fills;
  - `lock` carried through to the cards;
  - the menu's unmount and the PUT's read drop;
  - the edit following safety going off;
  - the Properties focus and groups;
  - the `firmware` values on the server.

  Each fix fails a case under its bite.
- **What round 3 needs:**
  - finding 15's fix, with cases whose `recheck` actually turns the switch on;
  - the ADR amendment for the owner;
  - findings 16 and 17, if taken;
  - deviation 3's sentence.
