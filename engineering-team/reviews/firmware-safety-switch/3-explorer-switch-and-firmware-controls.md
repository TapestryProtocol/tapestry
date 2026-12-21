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
