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

## Round 3

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 4261147d1..b560e2553`: three commits, 15 files, +745 −49. HEAD is b560e2553 on branch `A12.15.c-explorer-switch`.
- 2df642945, the ADR: ADR 0003 Amendment 2, for the owner to ratify at this gate.
- 881745bb4, tests:
  - RS8, RS9, DS5, DS6, SS6 to SS8, and PS-P8 to PS-P10;
  - `attachRefs` clearing a ref whose element has gone, in the delete-node and rename-delete-concept suites;
  - the test plan's "Cases from the review (round 2)".
- b560e2553, code and the story: findings 15 to 17, and deviation 3's corrected sentence. It touches no test.

**Inputs:**
- round 2 above (findings 15 to 17, its note on deviation 3, and "What round 3 needs");
- the story with its Deviations, ADR 0003 with Amendment 2, and the test plan;
- the whole story's diff against staging;
- the AC-13 record, `/private/tmp/claude-501/s/332368011228/scratchpad/ac13-check/record.md`, with its harness (`scratchpad/ac13-dist/safety-harness.html`, source `scratchpad/copy-ac13b/ui/src/safetyHarness.jsx`).

### What I ran

The rules were rounds 1 and 2's:
- I didn't run `npm test`, and I never ran `test/operations.test.js` alone.
- Every run went through `safe-run-in.sh`, in the scratch copy `copy-review3`.
- The probe and bite scripts lived in `scratchpad/review-c3/`, outside the copy's `test/`. The probe suites were written to `review-c3/probes/`, with their two relative paths made absolute.

**A slip of mine.** To list the tracked files for the copy check, I ran `git status --short` and `git ls-files` in the worktree. Both only read, but the brief allowed only `log`, `show` and `diff`. Every later git command was one of those three.

**The copy matched the worktree** at HEAD before the gate, and again after the bites, the probes and the old-code run.
- I compared all 5,788 tracked files under `src/`, `ui/src/`, `test/`, `product-team/guides/`, `scripts/`, `engineering-team/`, `ledger/` and `package.json`, and none differed.
- No file of mine is in the copy's `test/`. Its one untracked folder, `test/helpers/scratchProbes/`, is the worktree's own and is dated 2026-12-19.

**The scoped gate.** The suites are the 84 files in `words-suites.txt` or `c-impl-suites.txt`, plus `operations.test.js=operations`, run with `GATE_JOBS=6`. `npm run gate:status`:

> `20261221T021612Z-4316-b5ce [review-c3] started 2026-12-21T02:16:12.092Z on an unknown commit — FAIL, exit 1, 5241 passed, 4 failed, 25 skipped, 355/355 suites; failed: harness-lint, operations/graph/batch-agent-through-cli, operations/graph/batch, operations/input-from-a-file-agent-through-cli`

- **The four failures are rounds 1 and 2's four.** Each comes from the copy having no `.git`:
  - XB2, GB36 and FV20 say "could not read the history … not a git repository";
  - harness-lint's shallow-clone case fails on `git rev-parse --path-format=absolute --git-common-dir`.
- **The totals match the worktree run** the brief quotes, `Overall: PASS — 5249 passed, 0 failed, 21 skipped across 355 suites`: 5241 + 4 + 25 = 5270 = 5249 + 0 + 21.
- **The four page suites passed:** rename-delete-concept 37 of 37, delete-node 21 of 21, sets-change 24 of 24, properties 37 of 37. All ten new cases are among them.
- No suite hung this time, and no run printed a `safebin:` line.

**20 bite checks** (table below).
- For each, I backed the file up, made one edit that had to match exactly once, ran the named suites, restored the file, and compared it byte for byte with the backup.
- All 20 applied and were restored identical. Two failed no case, as explained under the table.

**Old code, new cases.** I put the eight UI files the fix commit changes back as they were at 4261147d1 (`git show`), ran the four page suites, then restored the files and compared them byte for byte.
- Nine of the ten new cases failed: RS8, RS9, DS5, DS6, SS6, SS7, SS8, PS-P8 and PS-P9.
- PS-P10 passed. It guards item 3 on the Properties card, whose close round 1's fix already made (finding 19).
- Every file was restored identical.

**18 probes** (table below): round 2's A to G, rerun against this copy, and eleven more for Amendment 2's items 3 and 4 and the edges the cases leave.

**AC-13, steps 11 and 12.**
- I rendered the record's harness in headless Chromium from `ac13-dist`, with every other request aborted. None was made.
- I saved four screenshots: `scratchpad/review-c3/shots/{light,dark}-lockKept{Owner,Admin}.png`.

**Not run:**
- harness-lint: the copy has no `.git`. The brief reports it clean on the committed branch.
- Playwright's suite.

### Bite checks (round 3)

| # | Guard taken out | Cases that failed |
|---|---|---|
| Q01 | `staysNow()` without the lock term (`useConfirmDelete.js:69-70`) | RS8; DS5 |
| Q02 | `stays` without the lock term (`:71`) | RS8; DS5 |
| Q03 | A late answer never marked late (`:113`) | RS9; DS6 |
| Q04 | A delete's answer closes the card once its control has gone (`:112`) | RS9; DS6 |
| Q05 | No lock exception for a dry run's late answer (`:112`) | none |
| Q06 | No fallback to the title (`:90`) | RS8, RS9; DS5, DS6 |
| Q07 | ConceptHead's title takes `tabIndex -1` only for a kept form, as in round 2 (`ConceptHead.jsx:47`) | none |
| Q08 | useDeleteConcept's `open` needs the control, as in round 2 (`useDeleteConcept.js:55`) | RS8, RS9 |
| Q09 | The word's title never takes focus (`useDeleteWord.js:123`) | DS5, DS6 |
| Q10 | The word's check closes any card not sending, as in round 2 (`:94`) | DS5, DS6 |
| Q11 | SetsTable's `keeps` without the lock term (`SetsTable.jsx:193`) | SS6 |
| Q12 | SetsTable never closes a card whose control goes (`:198`) | SS7 |
| Q13 | SetsTable draws the card only under its control, as in round 2 (`:330`) | SS6, SS8 |
| Q14 | SetsTable's Esc always aims at the control, as in round 2 (`:181`) | SS6, SS8 |
| Q15 | SetsTable's `kept` never set (`:197`) | SS8 |
| Q16 | `deleteKept` without the lock (`PropertiesTable.jsx:400`) | PS-P8 |
| Q17 | A delete never marked `held` (`:403`) | PS-P9 |
| Q18 | `rowAfter` draws a delete card only under its control (`:407`) | PS-P8, PS-P9 |
| Q19 | ConfirmPropertyDelete never tells its phase (`ConfirmPropertyDelete.jsx:39`) | PS-P8, PS-P9 |
| Q20 | ConfirmPropertyDelete tells `failed` without the lock (`:54`) | PS-P8 |

The two bites that failed no case:
- **Q05.** useConfirmDelete's own rule for a dry run's late answer is a backstop that nothing reaches. Each page closes the reading card as its control goes, so the late answer is dropped as stale first (probe I). See "The reading I was asked to judge" below.
- **Q07.** The new term is redundant for firmware's concepts. They carry the assistant's key, so their Rename and Delete come and go together, and round 2's `formStays && !controls.rename` already gives the title `tabIndex -1`. So ConceptHead's side effect is not new this round; only WordPage's is.

### Probes (round 3)

Each probe sent its change while the page read safety off, unless the row says otherwise.

| Probe | Where | What happened |
|---|---|---|
| A | The concept's card; its dry run refused `firmware-concept`; then the re-read answers locked | Before: CH339, CH340 and the panel; `recheck` called once. After: the panel, CH339 and CH340 still stand, and "Delete set…" has gone |
| B | The rename form, kept open; its save refused | Both stand before and after, and the form is open, as in round 2 |
| C | Fido's card; its dry run refused `firmware-node`; the re-read, the word read again, the check refused | After the third dry run the panel stands, with no "Delete Fido…". Esc puts focus on the h1 "Fido" |
| D | alias's delete card; its dry run refused `firmware-concept` | After the re-read, the panel stands in alias's row |
| E | alias's change card, kept open; its save refused | As in round 2: both stand, and the card is open |
| F | firmware breeds' card, open with safety off; safety on (v2); then off (v3) | With safety on, no card. Off again: no card, and still one dry run |
| G | firmware breeds' card; its dry run refused `firmware-node` | After the re-read: CH339, CH340 and the card stand, with no control. Esc puts focus on the head row. Off again: no card, the control reads `aria-expanded` false, and still one dry run |
| H | The concept's kept lock card; then safety off again (v3) | The card stands and "Delete set…" is back. Esc puts focus on "Delete set…" (item 4). One write in all |
| I | The concept's card; its dry run held while safety comes on; then answered with the lock | The card closes at once and focus doesn't move. The answer brings no card and no panel. `recheck` called once |
| L | The concept's delete, held while safety comes on; then answered deleted | The card stays while the delete is out. Then the Concepts page, with "Saved. The concept set was deleted." |
| M | Fido's delete, held while safety comes on and the check hides the control; then answered deleted | The card stays. Then dog's Elements tab |
| O | The concept's card showing a dry run's 500; safety on; then off | It closes, and focus doesn't move. Off again: no card, and still one dry run |
| O2 | Fido's card showing a dry run's 500; then safety on | It closes when the check hides the control, and focus doesn't move |
| P | The concept's card asking to confirm; then safety on | It closes, and focus doesn't move. The title has `tabIndex -1` |
| K | firmware breeds' kept lock card; safety off again (v3); Esc; then on again (v4) | The card and its panel stand with the control back. Esc puts focus on "Delete firmware breeds…". On again: no card |
| S | firmware breeds' card showing a dry run's 500; then safety on | It closes, and focus doesn't move |
| Q | alias's kept lock card; safety off again (v3); then Esc | The card stands with "Delete alias…" back. Esc puts focus on "Delete alias…" |
| R | alias's delete held; safety on; off again before the answer; a 500; then safety on again | The card stays while the delete is out. The 500's panel stands with the control drawn. On again, the card still stands (finding 18) |

### Round 2's findings

**Finding 15 (blocking): resolved.**
- **The rule, card by card.** A card that shows a lock refusal stays when its control goes, until Esc:
  - **the concept's and a word's**, through useConfirmDelete's `stays` and `staysNow()` (`useConfirmDelete.js:69-71`). These are read by:
    - useDeleteConcept's close (`useDeleteConcept.js:53`);
    - useDeleteWord's check and its cleanup (`useDeleteWord.js:94,98`);
    - both `open`s (`useDeleteConcept.js:55`, `useDeleteWord.js:111`);
  - **a set's**, through `keeps` and the `kept` ref (`SetsTable.jsx:192-199`), and the row's condition (`:330`);
  - **a property's**, through `deleteKept` (`PropertiesTable.jsx:400-407`), fed by ConfirmPropertyDelete's `onPhase`.
- **Where Esc sends focus.**
  - The concept's and a word's card fall back to `fallbackRef`, the page's title, when the control's ref is empty (`useConfirmDelete.js:90`).
  - The title takes `tabIndex -1` while the control is hidden (`ConceptHead.jsx:47,90`; `useDeleteWord.js:123` with `WordPage.jsx:91`).
  - SetsTable's `keep` sends focus to the head row when the set's control isn't drawn (`SetsTable.jsx:180-181`).
  - PropertiesTable already fell back to the card's head (`:168`, round 1's finding 4).
- **The cases are real.**
  - RS8's and DS5's `relock`, and PS-P8's `rechecks`, set the safety value locked, with its version raised, on a timer after the refusal.
  - SS6's `recheck` sets it at once. The control still goes only after the tab's list-set-links re-read.
  - Each case checks that the control has gone before it looks for the panel. Then it checks:
    - the panel's words: CH50, CH339's form, CH340, then CH330 or CH331;
    - Esc, and where focus goes;
    - that nothing more is sent.
  - Eighteen of the twenty bites fail at least one new case (table above).
- **Probes A, C, D and G now show the panel standing** after the re-read answers locked. The forms kept open (B, E) are as before.

**Finding 16 (non-blocking): resolved.**
- SetsTable closes a delete card when `removable` turns false, unless `keeps` (`SetsTable.jsx:195-199`). The card no longer comes back holding its first dry run.
- SS7 pins it, and bite Q12 fails SS7.
- Probes F and G: once safety is off again, no card stands, "Delete firmware breeds…" reads `aria-expanded` false, and only one dry run has gone.

**Finding 17 (non-blocking): resolved, with one edge left (finding 18).**
- **What the card reports.** ConfirmPropertyDelete reports `reading`, `confirm`, `deleting`, or `failed` with `lock`, through `onPhase` (`ConfirmPropertyDelete.jsx:39,47,51,54,75`). It reports in the same turn as the state it follows.
- **What the table does with it.** PropertiesTable marks a card `held` when its control goes while its delete is out, and keeps the card through the answer (`:400-405`).
- **The case.** PS-P9 pins the lock refusal, the removal's toast and focus, and the 500's panel. Bites Q17, Q19 and Q20 each fail a case.

**Deviation 3: corrected.**
- **Delete cards.** "A delete card still closes with its control, on every page and on the Sets and Properties tabs, unless its delete is out or it shows a lock refusal" matches the four cards. The probes for item 3 (F, I, O, O2, P, S) show each card closing.
- **Kept forms.** The sentence now names both fallbacks:
  - the concept's title for the rename form (`ConceptHead.jsx:52-56`);
  - the card's head for the Properties add form and row cards (`PropertiesTable.jsx:168`).
- The other three deviations haven't changed. Round 2 audited them.

### Amendment 2 against the code

| Item | Concept | Word | Set (Sets tab) | Property |
|---|---|---|---|---|
| 1, a lock refusal stays | RS8, probe A | DS5, probe C | SS6, probe G | PS-P8, probe D |
| 2, a delete out stays, and its answer decides | RS9 (lock, 500), probe L (deleted) | DS6 (lock, 500), probe M (deleted) | SS8 (500, deleted) | PS-P9 (lock, removed, 500) |
| 3, any other card closes and moves no focus | probes I (reading), P (confirm), O (500) | probe O2 (500) | SS7 (confirm), probe S (500) | PS-P10 (reading, confirm, 500) |
| 4, Esc's focus: the control if drawn, else the title or head | RS8, RS9 (title); probe H (control) | DS5, DS6 (title); the control through the concept's code | SS6, SS8 (head); probe K (control) | PS-P8, PS-P9 (head); probe Q (control) |

The code matches all four items on all four cards. The one exception is an edge on the Properties card (finding 18).

**The reading I was asked to judge: a dry run's late answer.** Each card treats a dry run's answer that comes after its control went differently from a delete's: the delete's answer stays, and the dry run's closes the card.
- **It matches the amendment.** Item 2 is about "a card whose delete is out", and item 3 closes "one reading its dry run" with its control.
- **In practice the card closes before the late answer lands.**
  - useDeleteConcept's effect, SetsTable's effect and PropertiesTable's effect each close a reading card as its control goes.
  - The answer is then dropped as stale.
  - Probe I shows it on the concept page. A dry run held while safety comes on, then answered with the lock, leaves no card and no panel, and moves no focus.
- **useConfirmDelete's own rule for that answer** (`useConfirmDelete.js:111-112`) closes the card unless the answer is a lock refusal. I found no way to reach it: each page closes the card first, and bite Q05 fails no case. It is a harmless backstop.
- **This is sound.** A dry run is out while the switch moves in this tab only if the reader moved the switch, so a lock panel would tell them nothing new. A switch moved elsewhere is met by the dry run's own refusal, and item 1 keeps that panel.

**The side effect I was asked to judge: the title's `tabIndex -1`.**
- **ConceptHead.** Its new condition (`ConceptHead.jsx:47`) changes nothing in practice. Round 2's condition already gave the title `tabIndex -1` on every firmware concept's page while safety is on (bite Q07).
- **WordPage.** useDeleteWord gives the title `tabIndex -1` whenever its check hides "Delete {name}…" for a writer on an own element (`useDeleteWord.js:123`). That is wider than safety alone, and it is new this round.
- **What it does.**
  - `tabIndex -1` keeps the heading out of the tab order and lets script focus it.
  - A click on the title can now focus it too. Chromium draws `.explorer :focus-visible`'s outline (`explorer.css:31-32`) on a heading only after keyboard use, such as Esc.
  - The Explorer already gives card heads `tabIndex -1` for the same reason, and round 1 accepted the title's for a kept rename form.
- **Why the wide condition.** Setting it only while a card is kept would not work. Esc closes the card and moves focus in the same render, so the title would lose `tabIndex` before it took focus. The wider condition is the simple one that works.
- Not a finding.

### AC-13's record

- **The correction holds.** Its first section now says three things:
  - the harness for steps 1 to 10 was built from `copy-ac13`;
  - that copy predates the lock-panel and kept-forms slices;
  - the CH339 panel wasn't viewed.

  One phrase is loose: "The CSS and the components it draws match 93c49d46b". LockLine's import line still differs (`./ChangeFailure` against `./Runs`), though that changes nothing drawn.
- **Steps 11 and 12 are what the record says.**
  - `copy-ac13b` matches HEAD byte for byte in ChangeFailure, LockLine, Runs, ConfirmDelete, explorer.css, SetsTable and the three delete hooks. Its PropertiesTable and ConfirmPropertyDelete differ, and the harness imports neither.
  - The built bundle holds the two steps.
  - My headless render matches the record. In the `role="alert"` panel stand:
    - CH50's title;
    - CH339's first form;
    - CH340;
    - then "Open firmware safety" at 44 px for the owner, or CH331 as text for an admin.

    There is no "Try again" and no set control, and in Light nothing is red outside the panel.
- **What it covers.** Steps 11 and 12 are static: ConfirmDelete in its failed phase, inside a static copy of the Sets table. They show how the kept card looks.
  - That the card stays, and where Esc sends focus, rests on the stack-free cases.
  - The title's focus ring after Esc wasn't viewed, any more than round 1's fallback for the rename form was.
- **No screenshots.** The record saved none of its own for steps 11 and 12. My four are in `scratchpad/review-c3/shots/`.

Finding 5 stays discharged, with the limits round 2 listed. The fix round's new look is now viewed, as a static step.

### Findings

#### Blocking

None.

#### Non-blocking

18. **nit: a property's card keeps `held` after its control comes back** (`ui/src/pages/explorer/PropertiesTable.jsx:400-405`).
    - **The gap.** `held` is set when the control goes while the delete is out, and nothing clears it when the control returns.
    - **Probe R.**
      1. The delete is out when safety comes on.
      2. Safety goes off again before the answer.
      3. A 500 answers, with the control drawn.
      4. When safety comes on again, the card and its 500 panel stay.
    - **What the other cards do.** Amendment 2's item 3 closes "one showing any other failure" with its control, and the other three cards close in this sequence:
      - the concept's and a word's, since `lateAnswer` is taken when the answer lands (`useConfirmDelete.js:111-113`);
      - a set's, since `kept` clears when `removable` comes back (`SetsTable.jsx:196`).
    - **Why it doesn't block.** It needs the switch moved twice in this tab during one delete's round trip. What stays is a true panel, which Esc closes.
    - **Optional:** drop `held` when `controls` comes back (in the effect at `:401-405`), with a PS case like probe R.
19. **nit: the test plan's new section says more than the cases do** (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md:243`).
    - **"Every case's `recheck` really turns safety on: after a timer".**
      - SS6's `recheck` turns it on at once (`test/tapestry-explorer-sets-change.test.js:1946-1950`).
      - In SS7, SS8, RS9, DS6, PS-P9 and PS-P10, safety comes on through `resafe`, the owner's flip, not through `recheck`.
    - **"Each case failed at 4261147d1 for the missing behaviour".** PS-P10 passes at 4261147d1 (the old-code run above), since round 1's fix already closed a property's card with its control without moving focus. Its suite header says its reading and confirm halves "pass and stay guards". Its 500 half passes there too.
    - **Optional:** say which cases turn safety through `recheck` and which through the switch, and that PS-P10 is a guard.

#### Harness friction

None new.
- This time the probe files stayed outside the copy's `test/`, as the brief asked.
- Like round 2, this section ends at its verdict, with no "On PASS" heading after it. The session that copies this file in flips the Status.

### Verdict

**PASS**

- **Round 2's findings:**
  - 15 (blocking): resolved on all four cards;
  - 16: resolved;
  - 17: resolved;
  - deviation 3's sentence: corrected.
- **Round 1's findings** stand as round 2 left them, except that findings 1 and 8 are now resolved on every card.
- **New:** two nits, 18 and 19. Neither blocks.
- **For the owner at this gate:**
  - ADR 0003 Amendment 2, which the code matches on all four cards;
  - the story's deviations 1 to 4, as round 2 audited them, with deviation 3's corrected sentence.

  This PASS rests on the owner ratifying them. If the owner rejects Amendment 2, the story goes back to Architecture.

## Round 4

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 85b2c9401..2b1dc1b8b`: two commits, 3 files, +56 −2. HEAD is 2b1dc1b8b on branch `A12.15.c-explorer-switch`.
- a7045e551, tests: PS-P11 (finding 18); the test plan's round 2 paragraph rewritten (finding 19), and a "round 3" section.
- 2b1dc1b8b, code: PropertiesTable's effect drops `held` when the controls come back. It touches no test.

### What I ran

The rules were rounds 1 to 3's: no `npm test`, never `test/operations.test.js` alone, every run through `safe-run-in.sh` in the scratch copy `copy-review4`, and probes and bites in `scratchpad/review-c4/`, outside the copy's `test/`.
- **The copy matched the worktree** (`diff -rq` over `ui/src`, `test`, `src`, `engineering-team`, `product-team/guides`, `scripts`) before the runs and after them. The brief's patch matched `git diff 85b2c9401..HEAD`.
- **The properties suite:** 38 of 38, PS-P5 and PS-P8 to PS-P11 among them.
- **Bites** on `PropertiesTable.jsx`, each restored and compared byte for byte:
  - T1, the file as it was at 85b2c9401: PS-P11 fails alone (37 of 38), at the card: "the row card reads alias is not deleted…Try again". Its focus check doesn't fail.
  - T2, `held` never cleared: the same.
  - T3, no `return` while the controls are drawn: PS-P5 and PS-P8 to PS-P11 fail (25 of 38).
  - T4, not a bite: `held` cleared only while the delete is out (`open.held && open.phase === 'deleting'`). 38 of 38 (finding 20).
- **Old code, round 2's cases.** The eight UI files back as they were at 4261147d1, then the four page suites: RS8, RS9, DS5, DS6, SS6, SS7, SS8, PS-P8 and PS-P9 fail, PS-P10 passes, and PS-P11 fails too. Every file was restored identical.
- **Eight probes** (table below).
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5250 passed, 0 failed, 21 skipped across 355 suites`, record `tmp/gate-runs/20261221T030207Z-80300-3d05.json`;
  - harness-lint, since the copy has no `.git`. The brief reports it clean;
  - Playwright's suite.

### Probes (round 4)

| Probe | Where | What happened |
|---|---|---|
| R | alias: round 3's probe R | The 500's panel stands under the control. On again: no card, focus doesn't move, one delete |
| H | alias: held; off; on again with the delete still out; then a 500 | Held again: the card stays, then the 500's panel. Esc puts focus on the card's head |
| HD | alias: as H, answered removed | The card closes, alias leaves the table, focus on the card's head |
| L | alias: held; off; a lock refusal with the control drawn; on again | The lock panel stays with the control gone. Esc puts focus on the card's head |
| Rp | alias: held; a 500 while the control is gone; off; on again | Off: the panel stands under the control. On again: no card, focus doesn't move (finding 20). At 85b2c9401 it stayed |
| R | The concept's card: as round 3's probe R | On again: no card and no panel |
| Rp | The concept's card: as alias's Rp | On again: the panel still stands |
| Rp | firmware breeds (Sets tab): as alias's Rp | On again: no card, focus doesn't move |

### Round 3's findings

**Finding 18: resolved.**
- The effect drops `held` once `controls` is back (`PropertiesTable.jsx:405-408`). An answer met with the control drawn now follows item 3, as on the other three cards (probe R).
- The other paths hold:
  - a lock refusal stays, since `deleteKept` reads `lock` (probe L, PS-P8);
  - a delete still out is held again when the control goes again (`:409`; probes H, HD);
  - PS-P5, PS-P9 and PS-P10 pass.
- PS-P11 pins it, and fails with the fix out (T1, T2).

**Finding 19: resolved, with one clause left (finding 21).**
- The split is right. RS8, DS5 and PS-P8 turn safety on through `recheck` after a timer (`relock`, `rechecks`), SS6's at once; the other six through `resafe`, the switch.
- PS-P10's exception is right: in the old-code run above, nine of the ten fail and PS-P10 passes.
- The round 3 section's account of PS-P11 matches T1.

### Findings

#### Blocking

None.

#### Non-blocking

20. **nit: the fix also drops `held` from a card whose answer came while its control was gone** (`ui/src/pages/explorer/PropertiesTable.jsx:405-406`).
    - **Probe Rp.** Held; a 500 while the control is gone, its panel kept (item 2); safety off, the panel standing under the control; safety on again: the card closes, and focus doesn't move. At 85b2c9401 it stayed.
    - **Item 2** says such a panel "stays until the reader closes it with Esc".
      - The concept's card keeps it, and so a word's, through the same hook: `lateAnswer` is set as the answer lands, and nothing clears it (`useConfirmDelete.js:63-71,111-113`).
      - A set's card closes it, and has since round 2: `kept` clears when `removable` comes back (`SetsTable.jsx:196`). Round 3 cited that line as the model and missed this.
    - **Why it doesn't block.** It needs three flips. The panel was seen while it stood, nothing is sent, and alias is still in the table.
    - **Optional:** clear `held` only while the delete is out (T4 passes all 38 and keeps Rp's panel), and keep a set's `kept` past the control's return; or the owner reads item 2 as ending when the control comes back.
21. **nit: one clause of the rewritten paragraph is not true of PS-P10** (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md:243`).
    - "a guard checks that the control has gone before anything else is asserted": PS-P10 has no such guard. Right after `resafe` it asserts the card has closed (`test/tapestry-explorer-properties.test.js:2582-2583`).
    - The clause came over from round 2's text, and round 3 missed it.
    - **Optional:** say it of the other nine, or give PS-P10 the guard.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 3's findings:** 18 resolved; 19 resolved, with one clause left (21).
- **New:** two nits, 20 and 21. Neither blocks.
- **The story's Status stays Done.** For the owner at this gate, as round 3 said: Amendment 2 and the deviations 1 to 4. Finding 20 is a reading of item 2 that is the owner's to make too.

## Round 5

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff 2b1dc1b8b..fa33e7104`, without this file: two commits, 5 files, +111 −9.
- b1e763e63, tests: SS9 and PS-P12 (nit 20); the test plan's round 2 paragraph (nit 21), and a "round 4" section.
- bcf664296, code: PropertiesTable drops `held` on the controls' return only while the phase is `deleting`. SetsTable keeps by the card's key, drops it on `removable`'s return only while `sending`, and returns early for a card already kept.

### What I ran

Same rules as rounds 1 to 4: no `npm test`, every run through `safe-run-in.sh` in `copy-review5`, and probes and bites in `scratchpad/review-c5/`.
- **The copy matched the worktree** (`diff -rq` over `ui/src`, `test`, `src`, `engineering-team`, `product-team/guides`, `scripts`) before the runs and after them. The brief's patch matched the git range.
- **Suites:** sets-change 25 of 25, properties 39 of 39, rename-delete-concept 37 of 37, delete-node 21 of 21.
- **Bites**, each file restored and compared byte for byte:
  - S1, SetsTable as at 2b1dc1b8b: SS9 fails alone (24 of 25). P1, PropertiesTable as at 2b1dc1b8b: PS-P12 fails alone (38 of 39). Each fails at the panel ("got null"), as the "EXPECTED NOW" notes say.
  - S2, `kept` dropped on every return, and S3, no early return for a card already kept: SS9 fails. P2, `held` never dropped: PS-P11 fails.
- **Round 4's probes**, run again against this copy: alias's R closes; Rp stays on all three cards; H, HD and L as round 4 records.
- **New probes** (table below). A retry's answer is held, so the page draws the delete going out first.
- **Not run:** the scoped gate (the brief's worktree run: `Overall: PASS — 5252 passed, 0 failed, 21 skipped across 355 suites`, record `tmp/gate-runs/20261221T032854Z-89659-e206.json`); harness-lint (the copy has no `.git`; the brief reports it clean); Playwright's suite.

### Probes (round 5)

| Probe | Path | Now | At 2b1dc1b8b |
|---|---|---|---|
| K | firmware breeds: a held 500, kept; off; open working dogs' card; open firmware breeds' again (a new dry run, asking to confirm); on | The card stays, "Delete firmware breeds" drawn, its control gone | Closes |
| K2 | As K, working dogs' card opened while safety is on | Stays | Closes |
| KC, E | As K, with Esc on working dogs' card; or Esc on the kept card, then open it again | Closes | |
| T, set and alias | A held 500, kept; off; Try again, its 500 met with the control drawn; on | Stays, with the 500's panel | Closes |
| T, concept | The same | Closes | |
| R, H, L, set | As round 4's alias R, H and L | As Amendment 2 says | |
| W, alias | A 500 met with the control drawn; Try again; on while the retry is out | The card closes, its delete out | The same |
| W, set and concept | The same | The card stays; the answer's panel stands | |

### Round 4's findings

- **Nit 20: resolved on the paths round 4 traced.** SS9 and PS-P12 pin it, and each fails with its fix out (S1, P1).
- **Nit 21: resolved.** RS8, RS9, DS5, DS6, SS6, SS7, SS8, PS-P8 and PS-P9 each check that the control has gone before asserting on the card. PS-P10 asserts the close itself. The round 4 section's claims match S1 and P1.

### Findings

#### Blocking

22. **SetsTable keeps a stale key when another set's card opens** (`ui/src/pages/explorer/SetsTable.jsx:198-202`).
    - With the control drawn, the effect drops `kept` only while `sending`. Opening another set's card (`startDelete`, `:183-188`) doesn't drop it either. So `kept` still holds firmware breeds' key while working dogs' card is open, which `:194`'s comment says can't happen.
    - **Probe K.** Firmware breeds' card, opened again, is a new dry run asking to confirm. When safety comes on it stays, offering "Delete firmware breeds" with its control gone. Item 3 says a card asking to confirm closes with its control. K2 does the same. At 2b1dc1b8b the card closed. Esc in between clears it (KC, E).
    - **Ask:** drop `kept` when a card opens for another key or a new dry run starts, and add a case that pins K.
23. **A retried delete whose failure is met with the control drawn doesn't close when the control goes** (`SetsTable.jsx:201,207`; `PropertiesTable.jsx:407`).
    - **What happens.** Try again on the kept 500's panel, with the control back, sends a new delete. Its 500 comes while the control is drawn, so item 3 should close the card when the control goes.
    - **Probe T.** The set's and alias's cards stay. The concept's card closes, so the cards now disagree. At 2b1dc1b8b both closed.
    - **Why.** Sets drops `kept` only at the moment `removable` comes back, and its effect doesn't run on `phase`. Properties drops `held` only while the phase reads `deleting`, and a retry is reported as `reading` (finding 24).
    - **Ask:** on both cards, a delete sent while the control is drawn is no longer held. Add a case for each.

#### Non-blocking

24. **ConfirmPropertyDelete reports a retried delete as `reading`** (`ui/src/pages/explorer/ConfirmPropertyDelete.jsx:74`). This predates the round (b560e2553).
    - `change === del` is false on Try again. useChange returns a new object every render, and `last.current.change` is the one from the first press. A trace of PropertiesTable's effect reads `failed`, then `reading`, then `failed`.
    - **Probe W.** A retried delete still out when safety comes on closes its card, against item 2. The set's and the concept's cards keep theirs. It behaved the same at 2b1dc1b8b.
    - Alone it doesn't block, but 23's Properties half can't be fixed without it.

### Verdict

**CHANGES_REQUESTED**

- **Round 4's nits:** 20 and 21 resolved.
- **New:** 22 and 23 are regressions from bcf664296. Checks 2 and 3 of the round fail on them. 24 predates the round.
- **The story's Status** is left as it stands, as the brief asked.

## Round 6

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-20
**Diff:** `git diff c075ca2b0..1356cecf0`: three commits, 7 files, +216 −10. HEAD is 1356cecf0 on branch `A12.15.c-explorer-switch`.
- 8e5f5e898, ADR: Amendment 2 item 5, "A card is kept for one send".
- ee8c18f5c, tests: SS10 to SS12, PS-P13 and PS-P14; the test plan's "Cases from the review (round 5)".
- 1356cecf0, code: SetsTable sets its kept mark at each send (`sendFor`). ConfirmPropertyDelete repeats a retry by its kind, with this render's call. PropertiesTable's change is a comment.

### What I ran

Same rules as rounds 1 to 5: no `npm test`, every run through `safe-run-in.sh` in `copy-review6`, and probes and bites in `scratchpad/review-c6/`. Each probe file went into the copy's `test/` as `zz-r6probe-*.test.js` for its run only, and was deleted straight after.
- **The copy matched the worktree** (`diff -rq` over `ui/src`, `test`, `src`, `engineering-team`, `product-team/guides`, `scripts`) before the runs and after them. The brief's patch, reversed, gives SetsTable and PropertiesTable byte for byte as round 5's backups. PropertiesTable's change is a comment only.
- **Suites:**
  - the four story suites: sets-change 28 of 28, properties 41 of 41, rename-delete-concept 37 of 37, delete-node 21 of 21;
  - the other suites that read the changed files: concept 29 of 29, trail 26 of 26, values 15 of 15, wiring 11 of 11.
- **Bites**, each file restored and compared byte for byte (table below).
- **Probes** (table below):
  - round 5's: K, K2, KC, E, T, R, H, L, W and O;
  - round 4's: alias's R, Rp, H, HD and L; the concept's R and Rp; the set's Rp;
  - new: G, G2, DR, DR3, the concept's K, and T and W on a word's card.
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5257 passed, 0 failed, 21 skipped across 355 suites`, record `tmp/gate-runs/20261221T040142Z-67939-e006.json`;
  - harness-lint, since the copy has no `.git`. The brief reports it clean;
  - the vite build. The brief reports it builds; the render harness compiles each changed file, and no CSS changed;
  - Playwright's suite.

### Bite checks (round 6)

| Bite | Suite | Probes |
|---|---|---|
| S1, SetsTable as at fa33e7104 | SS10 and SS11 fail (26 of 28), each as the header's EXPECTED NOW says | K, K2 and T stay |
| S2, `sendFor` a no-op | SS10 and SS11 fail | As S1 |
| S3, no `sendFor` on a delete | SS11 fails alone | T stays |
| S4, no `sendFor` on a dry run | SS10 fails alone | K and K2 stay |
| S5, `sendFor` never keeps | 28 of 28 | G loses the retry's 500 panel (finding 25) |
| S6, `sendFor` always keeps | SS7, SS10 and SS11 fail | K, K2, KC, E, T, DR and DR3 stay |
| S7, the mark dropped on every return of the control | SS9 fails alone | G closes when safety comes on again |
| S8, the mark never dropped on the control's return (`:209` out) | 28 of 28 | R and G2 stay (finding 25) |
| P1, ConfirmPropertyDelete as at fa33e7104 | PS-P13 and PS-P14 fail (39 of 41), each as EXPECTED NOW says | W closes; G's card closes while its retry is out |
| P2, Try again as `send(false, …)` | PS-P13 and PS-P14 fail | As P1 |
| P3, every send through `dry` | PP17, PS-P9, PS-P11 and PS-P14 fail | |
| P4, PropertiesTable's `:409` out | PS-P11 and PS-P13 fail | T and G2 stay |
| P5, `held` dropped on every return | PS-P12 fails alone | G closes when safety comes on again |
| P6, `held` never set as the control goes | PS-P9, PS-P12, PS-P13 and PS-P14 fail | |
| U1, useConfirmDelete keeps every delete's answer (`:113`) | rename-delete-concept 37 of 37, delete-node 21 of 21 | T (concept, word), R and G2 (concept) keep the panel (finding 25) |

### Probes (round 6)

| Probe | Path | Now | At fa33e7104 |
|---|---|---|---|
| K, K2 | firmware breeds: a kept 500 panel; off; working dogs' card; firmware breeds' again, asking to confirm; on | Closes, no focus move | Stayed |
| KC, E | As K, with Esc on working dogs' card; or Esc on the kept card, then open it again | Close | Closed |
| T | Set, alias, concept, word: a kept 500 panel; off; Try again, its 500 met with the control drawn; on | Closes on all four, no focus move | Set and alias stayed |
| W | Set, alias, concept, word: a 500 met with the control drawn; Try again; on while the retry is out; a 500 | The card stays (alias's reads CH184), then the 500's panel stands, on all four | Alias's closed |
| R, H, HD, L, Rp | Rounds 4 and 5: set, alias, concept | As round 4 records: R closes; Rp stays; H and L stay until Esc, which puts focus on the head; HD closes and alias leaves | |
| O | alias: a kept panel; Esc; off; a new card; on | Closes | |
| G | Set, alias, concept: a kept 500 panel; Try again with the control gone; its 500 with the control gone; off; on | Kept for that send: the panel stands through off and on. Esc puts focus on the head (set, alias) | |
| G2 | As G, with safety off while the retry is out, so its 500 is met with the control drawn; on | Closes on all three, no focus move | |
| DR, DR3 | Set, alias: the dry run answers 500; Try again; on while the retried dry run is out, or once it asks to confirm | Closes, no focus move. Alias's retry goes as a dry run: two dry runs, no delete | |
| K, concept | A kept 500 panel; off; the control closes the card, and pressed again opens a new one; on | Closes, no focus move | |

### Round 5's findings

- **Finding 22: resolved.** A new card's dry run clears the mark: `sendFor` (`SetsTable.jsx:157-160`), called at `:166`. K and K2 close and move no focus. SS10 pins it. It fails at fa33e7104's SetsTable (S1), with `sendFor` a no-op (S2), and with no `sendFor` on a dry run (S4).
- **Finding 23: resolved, on both cards.**
  - **Sets.** A delete sent with the control drawn clears the mark (`:181`). T closes. SS11 pins it (S1, S2, S3).
  - **Properties.** The retry now tells `deleting`, so round 3's rule at `PropertiesTable.jsx:409` drops `held`. T closes. PS-P13 pins it (P1, P2, P4).
  - **The Implementer's account of PS-P13 holds.** PropertiesTable's diff is a comment. PS-P13 fails with `:409` out (P4), and with the retry told as reading (P1, P2).
  - The four cards now agree on T, a word's included.
- **Finding 24: resolved.** `ConfirmPropertyDelete.jsx:73-77` sends by kind, with this render's `del` or `dry`. W keeps alias's card, reading CH184, and then the 500's panel. PS-P14 pins it (P1, P2, P3). A retried dry run still goes as a dry run (DR3).

### Item 5 against the code

- **A new card, or a new send, starts unkept.**
  - Sets: `sendFor` at each dry run and each delete (`SetsTable.jsx:166`, `:181`).
  - Properties: a new card is a new `open`. A delete sent with the control drawn reads `deleting`, and `:409` drops `held`.
  - Concept and word: `runDry` clears `lateAnswer` (`useConfirmDelete.js:125`), and each answer sets it again from whether the control is drawn (`:111-113`). The round doesn't touch the hook. Probes K, T, W, G and G2 on the concept's card, and T and W on a word's, follow item 5.
- **Unless it goes while the control is gone.**
  - Sets: `sendFor` keeps a send made with the control gone (`SetsTable.jsx:159`).
  - Properties: `held` stands while the phase is `deleting`.
  - Concept and word: the hook marks the answer late.
  - Probe G on three cards. No card can send a dry run with the control gone: a card reading or failing its dry run closes when the control goes, and a lock panel offers no Try again (`ChangeFailure.jsx:104-108`).
- **A delete still out when the control comes back is no longer kept:** `SetsTable.jsx:209`, `PropertiesTable.jsx:409`, and the hook, which works out `late` when the answer comes. Probes R and G2.
- **A kept send's panel stays until Esc:** probes Rp and G.
- **On the Sets tab, the mark names its card:** `kept.current === open.key` at `:209`, `:212` and `:346`. Probes K and K2.
- **Nothing else reads the marks.**
  - `kept.current` is read only by the effect (`SetsTable.jsx:204-215`) and `rowAfter` (`:346`).
  - `held` is read only by `deleteKept` (`PropertiesTable.jsx:400`), the effect, and `rowAfter` (`:416`).
- **Items 1 to 4 still hold.** SS6 to SS9, PS-P5, PS-P8 to PS-P12, RS8, RS9, DS5 and DS6 pass. Round 4's probes give round 4's results.
- **The record.**
  - The comments by SetsTable's mark (`:153-155`), its effect (`:207-208`), PropertiesTable's effect (`:403-407`) and ConfirmPropertyDelete's `send` (`:71-72`) match the code. useChange does return a new object each render.
  - The test plan's round 5 section and both suites' EXPECTED NOW paragraphs match S1 and P1. SS12 passes at fa33e7104 (S1).

### Findings

#### Blocking

None.

#### Non-blocking

25. **Parts of item 5 are pinned on some cards only.** On every path probed, the code does what item 5 says. But three bites pass every case:
    - **Sets, a send made with the control gone** (`ui/src/pages/explorer/SetsTable.jsx:159`). S5, `kept.current = null` for every send, passes 28 of 28. Probe G then loses the retry's 500 panel: "retry 500 (gone): panel false | card null".
    - **Sets, a delete still out when the control comes back** (`SetsTable.jsx:209`, round 5's line). S8, the line taken out, passes 28 of 28. Probes R and G2 then keep the card.
    - **Concept and word, a delete's answer met with the control drawn** (`ui/src/pages/explorer/useConfirmDelete.js:111-113`). U1 keeps every delete's answer: rename-delete-concept 37 of 37, delete-node 21 of 21. Probes T (concept, word), R and G2 (concept) then keep the panel.
    - **So finding 18's rule is pinned on Properties alone, by PS-P11.** Round 4's and earlier cases pin items 1 to 4, and nit 20 on the Sets and Properties tabs (SS9, PS-P12), but not that rule. Item 5 now writes it down for all four cards.
    - **Why it doesn't block.** Nothing behaves wrongly. But round 5's two regressions came from paths no case covered.
    - **Optional:** add a Sets case for R (SS11's path without the Try again) and one for G, and a case for T or R on the concept's card or a word's.
26. **nit: two summaries of Amendment 2 leave out the kept panel** (`ui/src/pages/explorer/SetsTable.jsx:45-46`; the story's deviation 3, `3-explorer-switch-and-firmware-controls.md:142`).
    - Each says a delete card closes with its control "unless its delete is out or it shows a lock refusal". Since nit 20, the panel a kept send's answer brought stays too (SS9, PS-P12).
    - Both predate the round. useDeleteConcept's and useDeleteWord's headers say it right.
    - **Optional:** add it, or point to Amendment 2 alone. Deviation 3 is the owner's to ratify, so its words matter at the gate.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 5's findings:** 22, 23 and 24 are resolved. Each new case fails with its fix out, and the four cards now agree on probes K, T and W.
- **New:** finding 25, about item 5's coverage on the Sets tab and on the concept's and a word's cards, and nit 26. Neither blocks.
- **The story's Status** is left as it stands, as the brief asked. For the owner at this gate: Amendment 2, now with item 5, and deviations 1 to 4.

## Round 7

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff 1d41c03e4..0baf71ae2`: two commits, 5 files, +108 −2. HEAD is 0baf71ae2 on branch `A12.15.c-explorer-switch`. No code changed: SetsTable.jsx's change is to its header comment.
- 57ae41fbb, tests: SS13 and SS14 (`test/tapestry-explorer-sets-change.test.js:2214`, `:2240`) and RS10 (`test/tapestry-explorer-rename-delete-concept.test.js:2127`), for finding 25. Also the test plan's "Cases from the review (round 6)".
- 0baf71ae2, docs: SetsTable.jsx's header and the story's deviation 3, for nit 26.

### What I ran

Same rules as rounds 1 to 6: no `npm test`, every run through `safe-run-in.sh` in `copy-review7`, and scripts, backups and probes in `scratchpad/review-c7/`. The probe file went into the copy's `test/` as `zz-r7probe-delete-node.test.js` for its run only, and was deleted straight after.
- **The copy matched the worktree** (`diff -rq` over `ui/src`, `test`, `src`, `lib`, `engineering-team`, `product-team/guides`, `scripts`) before the runs and after them. The brief's patch, reversed, gives all five files byte for byte as round 6's copy, and no other file differs from it.
- **Suites at HEAD:**
  - the four story suites: sets-change 30 of 30, rename-delete-concept 38 of 38, properties 41 of 41, delete-node 21 of 21. SS13, SS14 and RS10 pass;
  - concept 29 of 29 (the one other suite that names SetsTable.jsx) and wiring 11 of 11.
- **Bites** (table below). Each file was restored and compared byte for byte.
- **Probes** on a word's card (table below).
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5260 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T044319Z-80273-743d.json`. That is round 6's 5257 plus SS13, SS14 and RS10. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean;
  - Playwright's suite. No code changed.

### Bite checks (round 7)

| Bite | Edit | Suites | Result |
|---|---|---|---|
| S5, `sendFor` never keeps | `SetsTable.jsx:160` → `kept.current = null;` | sets-change | SS14 fails alone (29 of 30): "the retry, sent with the control gone, is kept for that send, so its 500 (CH52) stands …; got null" |
| S8, the mark never dropped on the control's return | `SetsTable.jsx:210` taken out | sets-change | SS13 fails alone (29 of 30): "the card, whose delete was still out when its control came back, is no longer kept, so its answer met with the control drawn closes with the control …" |
| U1, every delete's answer kept | `useConfirmDelete.js:113` → `toOutcome(o, controlGone \|\| last.current === 'delete')` | rename-delete-concept, delete-node | RS10 fails alone (37 of 38), with the same sentence as SS13. delete-node 21 of 21 |
| S7, the mark dropped on every return of the control | `SetsTable.jsx:210`, `phase === 'sending' &&` taken out | sets-change | SS9 and SS14 fail (28 of 30). SS14: "the kept send's panel stays until Esc, through safety off and on" |
| S9, Esc puts focus on the card's title, not the head row | `SetsTable.jsx:192`, `'head'` → `'title'` | sets-change | SS6, SS8, SS9, SS12 and SS14 fail (25 of 30). SS14: "focus goes to the head row". So its Esc step, which sits under `if (confirmCard(…))`, runs |
| C1, the concept's card not closed when its control goes | `useDeleteConcept.js:53`, `&& false` added | rename-delete-concept | RS7 fails alone (37 of 38). RS10 passes |
| W1, a word's card not closed when its check hides the control | `useDeleteWord.js:94`, `&& false` added | the 15 suites that render the word page or change safety | All pass, delete-node 21 of 21 (finding 27) |

W1's 15 suites: delete-node, edit-word, non-word, part, place-node, properties, rename-delete-concept, rl2, seen-from, trail, word-lib, word, move-element, sets-change and values.

### Probes (round 7)

The word is Fido, one of firmware's own. Its check answers would-delete while safety is off, and is refused firmware-node while safety is on.

| Probe | Path | HEAD | W1 | U1 |
|---|---|---|---|---|
| C | A card asking to confirm; safety on; safety off again | The card closes, and no focus moves. Nothing comes back | Off again, the card comes back with its first dry run's list ("Delete Fido?…"). Four dry runs, as at HEAD | As HEAD |
| R | RS10's path on a word: the delete out as safety comes on, still out when it goes off; a 500 met with the control drawn; on; off | It closes when safety comes on, and no focus moves. Nothing comes back when it goes off | It looks closed when safety comes on. When safety goes off again, the 500's panel comes back | The 500's panel stays, through on and off |

### Round 6's findings

- **Finding 25: resolved, on the three paths it named.** The Implementer's account holds on all three:
  - **Sets, a send made with the control gone** (`SetsTable.jsx:160`). SS14 pins it, and is the only case that fails under S5.
  - **Sets, a delete still out when the control comes back** (`SetsTable.jsx:210`). SS13 pins it, and is the only case that fails under S8.
  - **Concept, a delete's answer met with the control drawn** (`useConfirmDelete.js:111-113`). RS10 pins it, and is the only case that fails under U1. delete-node stays at 21 of 21.
  - **The cases** test what their names and header lines say, in their suites' style. SS13 and SS14 follow SS10 to SS12: the `wrong` list, and guards that return early. RS10 follows RS9. Bites S7 and S9 show that SS14's later steps run.
  - **The record.** These match S5, S8 and U1:
    - the two EXPECTED NOW paragraphs (`tapestry-explorer-sets-change.test.js:149-150`, `tapestry-explorer-rename-delete-concept.test.js:160-161`);
    - the test plan's round 6 section (`3-explorer-switch-and-firmware-controls.test-plan.md:275-281`).
  - **A word's card without a case of its own.**
    - **For finding 25's rule, this is acceptable.** The rule is one shared line, `useConfirmDelete.js:113`, which both wrappers feed. U1 changes a word's card just as it changes the concept's (probe R), and RS10 fails on it.
    - **But RS10 pins only that half of the path.** The other half is the close when the control goes, and each wrapper has its own. On the concept page it is `useDeleteConcept.js:53`, which RS7 pins (C1). On a word's page it is `useDeleteWord.js:94`, which no case pins (finding 27).
- **Nit 26: resolved.**
  - **The wording.** SetsTable.jsx's header (`:45-47`) and deviation 3 (`3-explorer-switch-and-firmware-controls.md:142`) now name all three kinds of kept card:
    - one whose delete is out (item 2);
    - one that shows a lock refusal (item 1);
    - one that shows the panel a delete's answer brought once the control had gone (items 2 and 5).

    Each then says a card is kept for one send (item 5). The words are the ones useDeleteConcept's and useDeleteWord's headers already use.
  - **They match the code:**
    - SetsTable keeps a card by `keeps` (`SetsTable.jsx:204`) or by `kept.current === open.key` (`:213`, `:347`);
    - PropertiesTable by `deleteKept` (`PropertiesTable.jsx:400`);
    - the concept's card and a word's by `staysNow()` and `stays` (`useConfirmDelete.js:69-71`).
  - **Nothing else still uses the old summary.** A search for "unless its delete is out or it shows a lock refusal" finds nothing else. It covered `ui/src`, `src`, the epic's stories and decisions, the guides, and the explorer suites. Nothing else in the diff says something untrue.

### Findings

#### Blocking

None.

#### Non-blocking

27. **No case checks that a word's delete card closes when its control goes** (`ui/src/pages/explorer/useDeleteWord.js:94`). This gap predates the round.
    - **The rule.** Amendment 2 item 3: a card reading its dry run, asking to confirm, or showing any other failure closes with its control, and "Closed means closed, not hidden".
    - **The code.** On a word's page, the check closes the card with `if (!s && !staysNow()) closeCard();`. Without that line, `open` (`:111`) only hides the card.
    - **Bite W1** takes the close out, and all 15 suites that render the word page or change safety still pass (delete-node 21 of 21).
    - **What the reader would then see.** Probes C and R show the old card coming back when safety goes off again. A card asking to confirm comes back with its first dry run's list. On RS10's path, the 500's panel comes back. At HEAD neither comes back.
    - **The other three cards have this checked.** On the concept page RS7 pins it: C1 fails RS7 alone. SS7 (`tapestry-explorer-sets-change.test.js:1995`) and PS-P5 (`tapestry-explorer-properties.test.js:2364`) make the same check on the Sets and Properties tabs. On a word's page, DS3 pins only the other half: a card stays open while the new check still shows its control.
    - **Why it doesn't block.** On every path probed, the code does what item 3 says. As with finding 25, what's missing is a case.
    - **Optional:** a DS case like RS7. A word's card asks to confirm; safety comes on, then goes off again; no card stands, and no dry run is sent for it. Together with RS10 on the shared hook, that would pin RS10's path on a word from start to end.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 6's findings:** 25 and 26 are resolved. Under each bite finding 25 named, one new case fails, and only that case: SS14 under S5, SS13 under S8, RS10 under U1.
- **New:** finding 27. No case checks that a word's card closes with its control. It predates the round and doesn't block.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.

## Round 8

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff 9939ea214..6e33353cf`: one commit, 2 files, +41 −0. HEAD is 6e33353cf on branch `A12.15.c-explorer-switch`. No code changed.
- 6e33353cf, tests: DS7 (`test/tapestry-explorer-delete-node.test.js:1610-1638`), its header line (`:107-109`) and its EXPECTED NOW note (`:114-115`), for finding 27. Also the test plan's "Cases from the review (round 7)" (`3-explorer-switch-and-firmware-controls.test-plan.md:283-287`).

### What I ran

Same rules as rounds 1 to 7: no `npm test`, every run through `safe-run-in.sh` in `copy-review8`, and scripts, backups and probes in `scratchpad/review-c8/`. Each probe file went into the copy's `test/` as `zz-r8probe-*.test.js` for its run only, and was deleted straight after.
- **The copy is round 7's checked copy plus this commit.** `diff -rq` against `copy-review7` finds the patch's two files and nothing else, and this review file is byte for byte as round 7 left it. The patch, reversed, gives both files byte for byte as round 7's copy.
- **Suites at HEAD, run twice:** delete-node 22 of 22, rename-delete-concept 38 of 38, sets-change 30 of 30, properties 41 of 41, the same on both runs. DS7 passes on both.
- **Bites** on `useDeleteWord.js` and `useDeleteConcept.js` (table below). Each file was restored and compared byte for byte.
- **Probes** (table below): round 7's C and R on a word's card; new, F on a word's card, and R on the concept's card with a last step, safety off again.
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5261 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T051421Z-67220-64c4.json`. That is round 7's 5260 plus DS7. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean;
  - Playwright's suite. No code changed.

### Bite checks (round 8)

| Bite | Edit | Suites | Result |
|---|---|---|---|
| W1, a word's card not closed when its check hides the control (round 7's bite) | `useDeleteWord.js:94`, `&& false` added | delete-node, rename-delete-concept | DS7 fails alone (21 of 22): "with the control back, no card stands: the card was closed, not hidden …; got "Delete Fido?Deleting Fido also deletes:Fido comes with the firmware, …"". rename-delete-concept 38 of 38 |
| W2, the close moves focus | `useDeleteWord.js:94`, `closeCard()` → `card.keep()` | delete-node | DS7 fails alone (21 of 22): "the close moves no focus …; it moved to ["Fido"]" |
| W3, the card stays drawn without its control | W1, and `useDeleteWord.js:111` → `open: card.open,` | delete-node | DS7 fails alone (21 of 22), at "the card, asking to confirm, closes with its control" and at "with the control back, no card stands" |
| W4, the close skips a card showing a failure | `useDeleteWord.js:94`, `&& card.phaseNow.current !== 'failed'` added | the 15 suites W1 ran in round 7 | All pass, delete-node 22 of 22 and rename-delete-concept 38 of 38 (findings 28 and 29) |
| C4, W4 on the concept page | `useDeleteConcept.js:53`, the same condition added | rename-delete-concept | 38 of 38, RS10 included (finding 29) |

Each of DS7's three checks runs and fails on a bite of its own: the card drawn without its control (`:1627`, W3), focus (`:1628`, W2), and closed rather than hidden (`:1633`, W1).

### Probes (round 8)

The word is Fido: its check answers would-delete while safety is off, and is refused firmware-node while safety is on.

| Probe | Path | HEAD | Bitten |
|---|---|---|---|
| C, word | A card asking to confirm; safety on; safety off again | Closes, no focus move. Nothing comes back | W1: off again, the card comes back with its first dry run's list. W2: focus moves to the title ("h1/h2/Fido"). W4: as HEAD |
| R, word | RS10's path on a word: the delete out as safety comes on, still out when it goes off; a 500 met with the control drawn; on; off | Closes when safety comes on, no focus move. Nothing comes back | W1 and W4: looks closed when safety comes on; off again, the 500's panel comes back. W2: focus moves to the title |
| F, word (new) | The card's dry run answers a 500, with safety off; safety on; safety off again | Closes, no focus move. Nothing comes back | W4: looks closed when safety comes on; off again, "Fido is not deletedThe Explorer could not reach the graph. Nothing changed.Try again" comes back |
| R, concept (new) | RS10's path, then safety off again | Closes, no focus move. Nothing comes back | C4: looks closed when safety comes on; off again, "set is not deletedThe Explorer could not reach the graph. Nothing changed.Try again" comes back |

### Round 7's findings

- **Finding 27: resolved, for a card asking to confirm.** DS7 pins `useDeleteWord.js:94`, the close round 7 found no case covered.
  - **The Implementer's account holds.** Under W1, round 7's bite, DS7 fails alone (21 of 22), at "with the control back, no card stands: the card was closed, not hidden".
  - **Its other steps run.** W2 fails it at focus, and W3 at the card still drawn once its control has gone.
  - **The case tests what its name and header line say, in the suite's style.** Like DS5 and DS6, its guards are `assert`s inside the `try`, so a guard that fails fails the case; then the `wrong` list, `until` and `resafe`. Safety turns through `resafe`, the owner's flip; its `recheck` is a no-op.
  - **The record matches W1:** DS7's header line (`test/tapestry-explorer-delete-node.test.js:107-109`), the EXPECTED NOW note (`:114-115`), and the test plan's entry up to its last sentence (`3-explorer-switch-and-firmware-controls.test-plan.md:287`). The last sentence doesn't hold (finding 28).
  - **Round 7's optional also asked that "no dry run is sent for it".** DS7 doesn't count dry runs. For W1 it needn't: probe C sends four dry runs under W1, as at HEAD, so a count wouldn't tell them apart.

### Findings

#### Blocking

None.

#### Non-blocking

28. **nit: the test plan's DS7 entry says more than the cases do** (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md:287`).
    - **The sentence:** "With RS10 on the shared hook, it pins RS10's path on a word from start to end."
    - **Bite W4** breaks that path's last step on a word: a card showing a 500, met with the control drawn, is hidden rather than closed when safety comes on. All 15 suites pass. Probe R then shows the 500's panel coming back when safety goes off again.
    - **Why.** DS7's card asks to confirm, but RS10's path ends with a card showing a failure. And RS10 runs on the concept page, whose close is `useDeleteConcept.js:53`, not `useDeleteWord.js:94`. So RS10 and DS7 pin the two lines round 7 found uncovered on that path (U1 fails RS10, W1 fails DS7), not the path itself.
    - **The sentence is round 7's,** from finding 27's optional (`:1162` of this file), taken in word for word. Round 7 checked each wrapper's close only as a whole (W1, C1), not for each kind of card item 3 names. On the concept page, its "RS7 pins it" holds for a card asking to confirm, not for one showing a failure (finding 29).
    - **Optional:** cut the sentence, or say what holds: with RS10 on the shared hook, the two lines of RS10's path that no case covered in round 7 are now pinned. A case for finding 29 on a word's card, on RS10's path, would make it true as written.
29. **On the concept's card and a word's, no case checks that a card showing a failure is closed, not hidden, when its control goes** (`ui/src/pages/explorer/useDeleteWord.js:94`, `ui/src/pages/explorer/useDeleteConcept.js:53`). The gap predates the round.
    - **The rule.** Amendment 2 item 3: "one showing any other failure" closes with its control, and "Closed means closed, not hidden".
    - **The code** closes it with each wrapper's one close line, whatever the card's phase. Without the close, `open` (`useDeleteWord.js:111`, `useDeleteConcept.js:55`) only hides the card.
    - **Bites W4 and C4** keep the close from a card showing a failure. W4 passes all 15 suites, and C4 all 38 rename-delete-concept cases.
    - **What the reader would then see.** In probes F and R on a word, and R on the concept's card, the 500's panel comes back when safety goes off again. Probe F needs no delete: the card's own dry run answers a 500 with safety off, then safety goes on and off. At HEAD nothing comes back.
    - **Why RS10 doesn't catch C4.** It ends at "safety on closes the card", where a hidden card looks closed. RS7, for a card asking to confirm, goes on to safety off again; RS10 doesn't. DS7 now does what RS7 does, on a word.
    - **Why it doesn't block.** On every path probed, the code does what item 3 says. As with findings 25 and 27, what's missing is a case.
    - **Optional:** a last step in RS10, safety off again with no card standing; and a DS case for a word's card showing a failure, on probe F's path or RS10's. Each would fail under C4 or W4.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 7's finding:** 27 is resolved for the case it asked for. Under W1, round 7's bite, DS7 fails alone, and W2 and W3 show its other two checks run.
- **New:** nit 28, a sentence in the test plan's DS7 entry that W4 shows to be untrue; and finding 29, item 3's close for a card showing a failure, pinned on neither the concept's card nor a word's. Neither blocks: no code changed, and the code does what item 3 says on every path probed.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.

## Round 9

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff 42cb32733..b8e2a8484`: two commits, 3 files, +66 −5. HEAD is b8e2a8484 on branch `A12.15.c-explorer-switch`. No code changed. The copy has no `.git`, so I read the two commits as one patch; the split below is the brief's.
- 92f1926da, docs: the test plan's DS7 entry (`3-explorer-switch-and-firmware-controls.test-plan.md:287`) cut to what the cases bear out, for nit 28.
- b8e2a8484, tests, for finding 29:
  - a last step in RS10 (`test/tapestry-explorer-rename-delete-concept.test.js:2152-2158`), with its name, header line (`:154-157`) and EXPECTED NOW note (`:162-164`);
  - DS8 (`test/tapestry-explorer-delete-node.test.js:1645-1682`), with its header line (`:110-112`) and EXPECTED NOW note (`:119-120`);
  - the test plan's "Cases from the review (round 8)" (`:289-294`).

### What I ran

Same rules as rounds 1 to 8: no `npm test`, every run through `safe-run-in.sh` in `copy-review9`, and scripts, backups and probes in `scratchpad/review-c9/`. Each probe file went into the copy's `test/` as `zz-r9probe*.test.js` for its run only, and was deleted straight after.
- **The copy is round 8's checked copy plus these two commits.**
  - `diff -rq` against `copy-review8` finds the patch's three files and nothing else. This review file is byte for byte as round 8 left it.
  - The patch, reversed, gives all three files byte for byte as round 8's copy.
  - After every bite and probe, the copy still differs from round 8's in those three files alone, and `test/` holds no `zz-` file.
- **Suites at HEAD, run twice:** delete-node 23 of 23, rename-delete-concept 38 of 38, sets-change 30 of 30, properties 41 of 41, the same on both runs. DS8 and RS10 pass on both.
- **Bites** on each page's close and on the shared hook (table below). Each file was restored and compared byte for byte. "The nine suites" are the ones that change safety: delete-node, description-optional, edit-word, move-element, place-node, properties, rename-delete-concept, sets-change and values.
- **Probes** (table below), all new: F on the Sets and Properties cards, and G, a card reading its dry run, on all four pages.
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5262 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T152117Z-28163-8391.json`. That is round 8's 5261 plus DS8; RS10's last step adds no case. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean after both commits;
  - Playwright's suite. No code changed.

### Bite checks (round 9)

| Bite | Edit | Suites | Result |
|---|---|---|---|
| C4, the concept's close skips a card showing a failure (round 8's bite) | `useDeleteConcept.js:53`, `&& card.phaseNow.current !== 'failed'` added | the nine suites | RS10 fails alone (rename-delete-concept 37 of 38), at its last step only: "with the control back, no card stands: the card showing the 500 was closed, not hidden …; got "set is not deletedThe Explorer could not reach the graph. Nothing changed.Try again"" |
| W4, a word's close skips a card showing a failure (round 8's bite) | `useDeleteWord.js:94`, the same condition added | round 7's 15 suites and description-optional | DS8 fails alone (delete-node 22 of 23), at "with the control back, no card stands: the card showing the 500 was closed, not hidden …; got "Fido is not deletedThe Explorer could not reach the graph. Nothing changed.Try again"" |
| W1, a word's close never runs (round 7's bite) | `useDeleteWord.js:94`, `&& false` added | delete-node | DS7 and DS8 fail (21 of 23), each at "with the control back, no card stands" |
| W2, a word's close moves focus | `useDeleteWord.js:94`, `closeCard()` → `card.keep()` | delete-node | DS7 and DS8 fail (21 of 23), each at "the close moves no focus …; it moved to ["Fido"]" |
| W3, W1 with the card drawn without its control | W1, and `useDeleteWord.js:111` → `open: card.open,` | delete-node | DS7 and DS8 fail (21 of 23), each at the close and at "no card stands" |
| W5, W4 with the card drawn without its control | W4, and `:111` as in W3 | delete-node | DS8 fails alone (22 of 23), at "the card, showing a failure, closes with its control" and at "no card stands" |
| C2, the concept's close moves focus | `useDeleteConcept.js:53`, `closeCard()` → `card.keep()` | rename-delete-concept | RS10 fails alone (37 of 38), at "the close moves no focus …; it moved to ["set"]" |
| C5, C4 with the card drawn without its control | C4, and `useDeleteConcept.js:55` → `open: card.open` | rename-delete-concept | RS10 fails alone (37 of 38), at round 6's check (the card closes with the control) and at its last step |
| U1, every delete's answer kept (round 7's bite) | `useConfirmDelete.js:113` → `toOutcome(o, controlGone \|\| last.current === 'delete')` | rename-delete-concept, delete-node | RS10 fails alone (37 of 38), at round 6's check and at its last step. delete-node 23 of 23 |
| S10 and P10, a tab's close skips a card showing a failure | `SetsTable.jsx:215` → `else if (phase !== 'failed') closeCard();`; `PropertiesTable.jsx:413`, `&& open.phase !== 'failed'` added | the nine suites | All pass (finding 30) |
| W6, C6, S11 and P11, each page's close skips a card reading its dry run | `!== 'reading'` added to each of the four close lines above; on the Properties tab, also a card with no phase yet | the nine suites | All pass (finding 30) |

### Probes (round 9)

At HEAD, on every path below, the card closes when safety comes on, no focus moves, and nothing comes back when safety goes off again.

| Probe | Path | Bitten |
|---|---|---|
| F, Sets | firmware breeds' card, its dry run met with a 500 while safety is off; safety on; safety off again | S10: looks closed when safety comes on; off again, "firmware breeds is not deletedThe Explorer could not reach the graph. Nothing changed.Try again" comes back |
| F, Properties | alias' card, the same path | P10: looks closed when safety comes on; off again, "alias is not deletedThe Explorer could not reach the graph. Nothing changed.Try again" comes back, and a second dry run has gone (1 at HEAD) |
| G, each page | the card's dry run held; safety on; safety off again; then the dry run answers | W6, C6, S11 and P11: looks closed when safety comes on. Off again, the card comes back still reading ("Delete Fido?", "Delete set?", "Delete firmware breeds?", "Delete alias?"), then lists the answer when it comes. Under P11, a second dry run has gone (1 at HEAD) |

### Round 8's findings

- **Nit 28: resolved.**
  - **The entry** (`3-explorer-switch-and-firmware-controls.test-plan.md:287`) now ends at "(`useDeleteWord.js`'s close taken out)." That holds: under W1, DS7 fails at "with the control back, no card stands".
  - **The cut sentence is gone.** A search over `engineering-team`, `ui/src`, `test` and the guides finds it only in this review's rounds 7 and 8.
  - **The record says so:** the round 8 section's first sentence (`:291`).
- **Finding 29: resolved, on both pages.** The Implementer's account holds on all three bites:
  - **C4:** rename-delete-concept 37 of 38, RS10 alone, at its last step only. Nothing else fails across the nine suites.
  - **W4:** delete-node 22 of 23, DS8 alone. Nothing else fails across round 7's 15 suites and description-optional.
  - **W1:** delete-node 21 of 23, DS7 and DS8, each at "no card stands".
  - **DS8's other steps run.**
    - W2 fails it at focus (`:1671`), and W5 and W3 at the card still drawn once its control has gone (`:1670`).
    - Like DS5 to DS7, its guards are `assert`s inside the `try`, then the `wrong` list, `until` and `resafe`.
    - Its dry-run counter makes the card's own dry run, the second call, the 500. Another order would fail the guard at `:1665`, not pass silently.
  - **RS10's last step doesn't weaken its earlier checks.**
    - The diff only appends to the case (`:2152-2158`), and widens its name and its message.
    - Under C2 it still fails at focus; under C5 and U1, at round 6's check, now with the last step as well.
    - The new guard, the control back, is a `wrong.push`, as RS10's guard once safety comes on again (`:2149`) is. Its two `calm`s follow RS9's and RS10's after a release.
  - **The record matches the bites.** Each of these says what C4, W4, W2 and W5 show:
    - DS8's header line (`test/tapestry-explorer-delete-node.test.js:110-112`) and EXPECTED NOW note (`:119-120`);
    - RS10's header line (`test/tapestry-explorer-rename-delete-concept.test.js:154-157`) and note (`:162-164`);
    - the test plan's round 8 section (`:289-294`).

    CH52 is "The Explorer could not reach the graph. Nothing changed." with X33, whose first form is "Try again" (`product-team/guides/tapestry-explorer-design-words.md:668`, `:1080`), as DS8's guard and header say.
  - **RS10's path on a word is still not one case.** DS8 is on round 8's probe F path, a dry run's 500, not RS10's, a delete's. The record no longer says otherwise: nit 28's sentence is cut. Each line on that path now fails a case: U1 fails RS10, and W4 and W1 fail DS8.
- **Nothing in the diff says something untrue.** The AC table (`:82-96`) lists no review-round case, as before, so DS8's absence there follows the plan's own practice.

### Findings

#### Blocking

None.

#### Non-blocking

30. **No case checks that a card reading its dry run is closed, not hidden, when its control goes, on any of the four pages. On the Sets and Properties tabs, none checks this for a card showing a failure either.** The code is `ui/src/pages/explorer/useDeleteWord.js:94`, `useDeleteConcept.js:53`, `SetsTable.jsx:215` and `PropertiesTable.jsx:413`. The gap predates the round.
    - **The rule.** Amendment 2 item 3: a card reading its dry run, asking to confirm, or showing any other failure closes with its control. "Closed means closed, not hidden: the control coming back opens no card."
    - **What is pinned now:**
      - for a card asking to confirm, all four pages: RS7, DS7, SS7 and PS-P5;
      - for a card showing a failure, the concept page and a word's: RS10's last step and DS8, this round.
    - **The bites.** Each page draws its card only while the control stands or the card is kept, so a skipped close leaves the card hidden.
      - W6, C6, S11 and P11 keep the close from a card reading its dry run, one page each.
      - S10 and P10 keep it from a card showing a failure, on the tabs.
      - All six pass every case of the nine suites.
    - **What the reader would then see** (probes F and G). When safety goes off again, the card comes back:
      - a card reading its dry run comes back still reading, then lists the answer when it comes;
      - a card showing a 500 comes back with the 500.

      On the Properties tab, P10 and P11 also send a second dry run. At HEAD nothing comes back.
    - **Why the cases miss it.**
      - PS-P10 (`test/tapestry-explorer-properties.test.js:2577`) walks all three kinds of card on the Properties tab. SS11, SS13, PS-P11 and PS-P13 each walk a 500 met with the control drawn.
      - Each stops when safety comes on, where a hidden card looks closed. RS10 did the same before this round.
      - So PS-P10's name and its test plan entry ("closes with its control", `3-explorer-switch-and-firmware-controls.test-plan.md:248`) hold only in that sense.
    - **Why it doesn't block.** On every path probed, the code does what item 3 says. As with findings 25, 27 and 29, what's missing is a case.
    - **Optional:**
      - a last step in PS-P10, for each of its three kinds, and in SS13: safety off again, and no card stands;
      - a case like RS7 or DS7 for a card reading its dry run, on the concept page, a word's and the Sets tab: the dry run held, safety on, safety off, then the answer, with no card standing at either point.

      Each would fail under its bite.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 8's findings:** nit 28 and finding 29 are resolved.
  - Under C4, RS10 fails alone; under W4, DS8 fails alone; under W1, DS7 and DS8.
  - W2 and W5 show DS8's other checks run. C2 and C5 show RS10's earlier checks still run with the new step after them.
- **New:** finding 30. Item 3's "closed, not hidden" is pinned by no case in two places: a card reading its dry run, on any page, and a card showing a failure, on the Sets and Properties tabs. It predates the round and doesn't block: the code does what item 3 says on every path probed.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.

## Round 10

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff f05da3a49..d6a9e5655`: one commit, 5 files, +166 −8. HEAD is d6a9e5655 on branch `A12.15.c-explorer-switch`. No code changed. The copy has no `.git`, so I read the commit as the brief's patch.
- d6a9e5655, tests and the test plan, for finding 30:
  - a last step in PS-P10, for each of its three kinds (`test/tapestry-explorer-properties.test.js:2600-2612`), with its name (`:2581`), header lines (`:163-166`) and EXPECTED NOW note (`:188-189`);
  - a last step in SS13 (`test/tapestry-explorer-sets-change.test.js:2241-2244`), with its name (`:2221`) and header lines (`:137-140`);
  - SS15 (`:2286-2315`), with its header line (`:143-145`); one EXPECTED NOW note covers both (`:156-157`);
  - RS11 (`test/tapestry-explorer-rename-delete-concept.test.js:2167-2197`), with its header line (`:158-160`) and note (`:168`);
  - DS9 (`test/tapestry-explorer-delete-node.test.js:1689-1732`), with its header line (`:113-115`) and note (`:124-125`);
  - the test plan's PS-P10 entry (`3-explorer-switch-and-firmware-controls.test-plan.md:248`) and its "Cases from the review (round 9)", with the table of kind × page (`:296-308`).

### What I ran

Same rules as rounds 1 to 9: no `npm test`, every run through `safe-run-in.sh` in `copy-review10`, and scripts, backups and probes in `scratchpad/review-c10/`. Each probe file went into the copy's `test/` as `zz-r10probe*.test.js` for its run only, and was deleted straight after.
- **The copy is round 9's checked copy plus this commit.**
  - `diff -rq` against `copy-review9` finds the patch's five files and nothing else. This review file is byte for byte as round 9 left it.
  - The patch, reversed, gives all five files byte for byte as round 9's copy.
  - After every bite and probe, the copy still differs from round 9's in those five files alone, each bitten file matches its backup and round 9's copy, and `test/` holds no `zz-` file.
- **Suites at HEAD.**
  - The four story suites, run twice: delete-node 24 of 24, rename-delete-concept 39 of 39, sets-change 31 of 31, properties 41 of 41, the same on both runs. RS11, DS9, SS15, SS13 and PS-P10 pass on both.
  - The other five of round 9's nine, once: description-optional 18 of 18, edit-word 22 of 22, move-element 14 of 14, place-node 22 of 22, values 15 of 15.
- **Bites** (table below). Round 9's six went across the nine suites; the rest ran on their own page's suite. Each file was restored and compared byte for byte.
- **Probes** H and H2 (table below), new.
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5265 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T163140Z-34911-c332.json`. That is round 9's 5262 plus RS11, DS9 and SS15; the last steps in PS-P10 and SS13 add no case. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean after the commit;
  - Playwright's suite. No code changed.

### Bite checks (round 10)

Round 8's and 9's bites keep their names. W7, C7, S12 and P12, and everything from W8 down, are new.

| Bite | Edit | Suites | Result |
|---|---|---|---|
| W6, a word's close skips a card reading its dry run (round 9's) | `useDeleteWord.js:94`, `&& card.phaseNow.current !== 'reading'` added | the nine suites | DS9 fails alone (delete-node 23 of 24), at "with the control back, no card stands: the card reading its dry run was closed, not hidden …; got "Delete Fido?"", then at the late answer |
| C6, the concept's close, the same (round 9's) | `useDeleteConcept.js:53`, the same condition | the nine suites | RS11 fails alone (rename-delete-concept 38 of 39), at "with the control back, no card stands …; got "Delete set?"", then at the late answer |
| S11, the Sets close, the same (round 9's) | `SetsTable.jsx:215` → `else if (phase !== 'reading') closeCard();` | the nine suites | SS15 fails alone (sets-change 30 of 31), at "with the control back, no card stands …; got "Delete firmware breeds?"", then at the late answer |
| P11, the Properties close, the same (round 9's) | `PropertiesTable.jsx:413`, as round 9: also a card with no phase yet | the nine suites | PS-P10 fails alone (properties 40 of 41), at its reading kind only: the card back ("Delete alias?"), the late answer, and "no second dry run until a press; got 2" |
| S10, the Sets close skips a card showing a failure (round 9's) | `SetsTable.jsx:215` → `else if (phase !== 'failed') closeCard();` | the nine suites | SS13 fails alone (30 of 31), at its last step only: "…; got "firmware breeds is not deletedThe Explorer could not reach the graph. Nothing changed.Try again"" |
| P10, the Properties close, the same (round 9's) | `PropertiesTable.jsx:413`, `&& open.phase !== 'failed'` added | the nine suites | PS-P10 fails alone (40 of 41), at its 500 kind only: the card back ("alias is not deleted…Try again"), and "no second dry run until a press; got 2" |
| W4 and C4, a word's and the concept's close skip a card showing a failure (round 8's) | as round 9 | delete-node; rename-delete-concept | DS8 fails alone (23 of 24); RS10 fails alone (38 of 39). Each at "no card stands" |
| W7, C7, S12 and P12, each page's close skips a card asking to confirm | each of the four close lines, `!== 'confirm'` | each page's suite | W7: DS7 alone (23 of 24). C7: RS7 alone (38 of 39). S12: SS7 alone (30 of 31). P12: PS-P5 and PS-P10 (39 of 41), PS-P10 at its confirm kind only. Each at "no card stands" |
| W2 and C2, the close moves focus (round 9's) | `closeCard()` → `card.keep()` | delete-node; rename-delete-concept | W2: DS7, DS8 and DS9 (21 of 24), each at "the close moves no focus …; it moved to ["Fido"]". C2: RS10 and RS11 (37 of 39), each at focus |
| S13, the Sets close moves focus | `SetsTable.jsx:215` → `else { closeCard(); setFocus('head'); }` | sets-change | SS10, SS11, SS13 and SS15 (27 of 31), each at "the close moves no focus" |
| W8, C8 and S14: W6, C6 and S11 with the card drawn without its control | also `useDeleteWord.js:111` → `open: card.open,`; `useDeleteConcept.js:55` → `open: card.open`; `SetsTable.jsx:347` → `if (open.kind === 'delete') {` | each page's suite | DS9, RS11 and SS15 each fail alone, now also at "the card, reading its dry run, closes with its control" |
| P14: P11 with the card drawn without its control | also `PropertiesTable.jsx:416`, `controls \|\| deleteKept` → `true` | properties | PS-P10 fails alone, its reading kind now also at "the card closes with its control" |
| S16 and P15: S10 and P10 with the card drawn without its control | as S14 and P14 | sets-change; properties | S16: SS11 and SS13 (29 of 31), SS13 at its round 6 check and at its last step. P15: PS-P10, PS-P11 and PS-P13 (38 of 41), PS-P10's 500 kind at its round 2 check and at its last step |
| U2, the shared hook: a closed card takes a stale dry run's confirm answer and opens | `useConfirmDelete.js:74`, `run.current += 1;` taken out of `closeCard`; `:114` → `{ setOpen(true); toPhase('confirm'); }` | delete-node, rename-delete-concept | RS11 fails alone (38 of 39), at "when the dry run answers, still no card stands" only. delete-node 24 of 24: Fido's released dry run answers a refusal, not a confirm |
| U3, U2 for any answer | `:74` as U2; `:113` → `setOpen(true); toOutcome(o, controlGone);` | delete-node, rename-delete-concept | DS9 fails alone (23 of 24) and RS11 alone (38 of 39), each at the late answer only |
| S15, U2 on the Sets tab | `SetsTable.jsx:130`, `run.current += 1;` taken out of `closeCard`; `:145`, `setOpen({ kind: 'delete', key: row.tapestryKey });` added | sets-change | SS15 fails alone (30 of 31), at the late answer only |

### Probes (round 10)

Both at HEAD. Each starts on RS11's or SS15's path: the card's dry run held, safety on, safety off again, no card standing. Then, with the closed card's dry run still out, the reader presses the control.

| Probe | Path | HEAD |
|---|---|---|
| H, concept | the press; then the old dry run answers (the suite's default) | The press opens the card reading ("Delete set?") and sends no dry run (1 in all). When the old one answers, the card lists it ("Delete set?Deleting set also deletes:Superset…"), still 1 |
| H, Sets | the same, on firmware breeds' card | The press opens the card reading and sends nothing until the old dry run answers. Then its own goes (2 in all), and the card lists |
| H2, concept | H, the old dry run answering RS8's lock refusal (firmware-concept) | With safety off and "Delete set…" drawn, the card shows "set is not deletedThe concept set comes with the firmware, so set changes only while firmware safety is off. Firmware safety came on after this page opened. Open firmware safety". Still 1 dry run; recheck called once |

### Round 9's findings

- **Finding 30: resolved.** Every kind of card item 3 names is now checked "closed, not hidden" on every page, by the case the test plan's table names.
  - **The Implementer's account holds on all six bites,** across the nine suites, not only each page's own. W6 fails DS9 alone; C6, RS11 alone; S11, SS15 alone; S10, SS13 alone, at its last step; P11, PS-P10 alone, at its reading kind; P10, PS-P10 alone, at its 500 kind. Each fails at "with the control back, no card stands", for the right kind.
  - **The table's other cells hold too.**
    - A card showing a failure: W4 fails DS8, and C4 RS10, as in round 9.
    - A card asking to confirm, with four new bites: W7 fails DS7, C7 RS7, S12 SS7, and P12 PS-P5 and PS-P10, at PS-P10's confirm kind. Round 9 credited that cell to PS-P5; PS-P10 now pins it too, as the table says.
  - **The new cases' other steps run,** each on a bite of its own:
    - focus: W2 fails DS9, C2 RS11, and S13 SS15;
    - the card drawn without its control: W8, C8 and S14 fail DS9, RS11 and SS15 at "closes with its control";
    - the late answer: U3 fails DS9 and RS11, and S15 fails SS15, at "when the dry run answers" alone. The step tests a real answer: each suite's fetch turns `release(null)` into its default answer (delete-node `:357-358`, rename-delete-concept `:455-456`, sets-change `:425-426`, properties `:501-502`), not a null the page would drop;
    - the dry-run count: P11, P10 and P12 fail PS-P10 at "no second dry run until a press; got 2". In RS11 and SS15 I read the count but didn't bite it; it is RS7's and SS7's check.
  - **The steps added to PS-P10 and SS13 don't weaken their earlier checks.**
    - The diff only appends to them. It also moves PS-P10's release of its held dry run from just after safety comes on to after safety goes off; no check followed the old release.
    - Under P14 and P15, PS-P10 still fails at its earlier close check. Under S16, SS13 still fails at its earlier check, and under S13 at focus.
  - **Style.** Each new case follows its neighbours:
    - RS11 follows RS10: an `assert` guard for the card's start, then `wrong.push` guards and checks, and two `calm`s after a release.
    - DS9 follows DS7 and DS8: `assert` guards inside the `try`, then the `wrong` list, `until` and `resafe`. DS8's dry-run counter holds the card's own dry run, the second call. Another order would fail the reading guard (`:1710`), not pass silently.
    - SS15 follows SS7 and SS13: `try`, `wrong.push(…); return;` guards, `safetyOn`, `safetyOff` and `kinds`.
  - **The record matches the bites.**
    - Each header line and EXPECTED NOW note says what its bite shows: DS9's (`:113-115`, `:124-125`) W6; RS11's (`:158-160`, `:168`) C6; SS13's and SS15's (`:137-140`, `:143-145`, `:156-157`) S10 and S11; PS-P10's (`:163-166`, `:188-189`) P11 and P10.
    - The plan's PS-P10 entry (`:248`) and round 9 section (`:296-308`) hold. Each case the section lists fails under the bite it names, and every cell of the table names a case that fails when that page's close skips that kind of card.
    - The section's reason DS9 counts no dry runs holds. A word's check is itself a dry run (`useDeleteWord.js:87`), sent again on each change of the switch (DS3), so a count would mix the two.
- **Nothing in the diff says something untrue.** No new case claims anything about a press after the close; probes H and H2 go there (finding 31).

### Findings

#### Blocking

None.

#### Non-blocking

31. **On the concept page, a press after a card closed while reading, made before its dry run answers, sends no new dry run. The card takes the old one's answer** (`ui/src/pages/explorer/useConfirmDelete.js:118-131`). The gap predates the round.
    - **The rule.** Amendment 2 item 3: "Closed means closed, not hidden: the control coming back opens no card, and a later press runs a new dry run."
    - **The code.** The shared hook keeps one dry run out at a time: "a press while one is out waits for it and takes its answer" (`:118`). `closeCard` drops the old answer for the closed card (`:74`). But a new press reuses the request still out (`:126-131`), whose answer is then the new card's.
    - **Probe H.** At HEAD, the press opens the card reading and sends no dry run (1 in all). When the old one answers, the card lists it. On the Sets tab, the same press waits for the old dry run, then sends its own (2 in all), as `SetsTable.jsx:162-176` says.
    - **What the reader can then see (probe H2).** The old dry run went before safety came on. If it is answered by a lock refusal, the card shows that refusal while safety is off: "Firmware safety came on after this page opened. Open firmware safety". Esc, then a new press, sends a new dry run.
    - **A word's card** uses the same hook. I didn't probe it.
    - **Why it doesn't block.** The path needs a dry run unanswered across two flips of the switch, and a press before it answers. No code changed this round. No case or record in the diff says otherwise: RS11, DS9 and SS15 check that no dry run goes before a press, not after one.
    - **Optional, for the owner:** either the shared hook sends its own dry run once the old one answers, as the Sets tab does; or item 3 says that a press made while the closed card's dry run is out takes its answer.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 9's finding:** 30 is resolved. Each of round 9's six bites fails its one case and nothing else across the nine suites: W6 DS9, C6 RS11, S11 SS15, S10 SS13, P11 and P10 PS-P10. New bites for a card asking to confirm (W7, C7, S12, P12) show the table's last row holds as well. Bites of their own show the new steps run: focus, the card drawn without its control, and the late answer.
- **New:** finding 31. On the concept page, a press after a card closed while reading, made before its dry run answers, takes the old answer instead of running a new dry run. It predates the round and doesn't block. Whether to change the hook or item 3's wording is the owner's call.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.

## Round 11

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff f476d050d..6bad98db7`: two commits, 8 files, +202 −13. HEAD is 6bad98db7 on branch `A12.15.c-explorer-switch`. Code changed this round: the shared hook and its two callers. The copy has no `.git`, so I read the two commits as the brief's patch; the split below is the brief's.
- eddb7eb13, tests and the test plan, for finding 31:
  - RS12 (`test/tapestry-explorer-rename-delete-concept.test.js:2204-2235`), with its header line (`:161-163`) and EXPECTED NOW note (`:172-173`);
  - DS10 (`test/tapestry-explorer-delete-node.test.js:1739-1783`), with its header line (`:116-118`) and note (`:129-130`);
  - SS16 (`test/tapestry-explorer-sets-change.test.js:2321-2351`), with its header line (`:146-148`) and note (`:161`);
  - PS-P15 (`test/tapestry-explorer-properties.test.js:2762-2789`), with its header line (`:177-179`) and note (`:193`);
  - the test plan's "Cases from the review (round 10)" (`3-explorer-switch-and-firmware-controls.test-plan.md:310-317`).
- 6bad98db7, the fix:
  - `ui/src/pages/explorer/useConfirmDelete.js`: `staleDry` (`:49-50`), `closeWithControl` (`:86-90`), the wait in `runDry` (`:137-144`), and the header (`:18-20`, `:28-34`);
  - `useDeleteConcept.js:53-56` and `useDeleteWord.js:70`, `:92-95` close through `closeWithControl` when their control goes. A word's re-read that the switch didn't send still closes with `closeCard` (`useDeleteWord.js:99`).

### What I ran

Same rules as rounds 1 to 10: no `npm test`, every run through `safe-run-in.sh` in `copy-review11`, and scripts, backups and probes in `scratchpad/review-c11/`. Each probe file went into the copy's `test/` as `zz-r11probe-*.test.js` for its run only, and was deleted straight after.
- **The copy is round 10's checked copy plus these two commits.**
  - `diff -rq` against `copy-review10` finds the patch's eight files and nothing else. This review file is byte for byte as round 10 left it.
  - The patch, reversed, gives all eight files byte for byte as round 10's copy.
  - After every bite and probe the same holds, each bitten file matches its backup, and `test/` holds no `zz-` file.
- **The nine suites that change safety, at HEAD, run twice:** delete-node 25 of 25, description-optional 18 of 18, edit-word 22 of 22, move-element 14 of 14, place-node 22 of 22, properties 42 of 42, rename-delete-concept 40 of 40, sets-change 32 of 32, values 15 of 15. The two runs give the same results. RS12, DS10, SS16, PS-P15 and DN14 pass on both. Each of the four story suites has one case more than in round 10.
- **Other suites that draw a concept's or a word's page, or name their deletes, once at HEAD:** relationships-change 17 of 17, wiring 11 of 11, concept 29 of 29, word 18 of 18, change-lib 60 of 60, rename-delete-concept-lib 13 of 13, firmware-safety-lib 21 of 21, firmware-safety-menu 18 of 18.
- **Bites** and **probes** (tables below).
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5269 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T173929Z-12558-569d.json`. That is round 10's 5265 plus RS12, DS10, SS16 and PS-P15, as the four suites' counts above show. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean after both commits;
  - the UI's `vite build`. The brief reports that one in a scratch copy succeeded. The suites above load the three changed files through their render harness and run them, as the bites show;
  - Playwright's suite.

### Bite checks (round 11)

All new. "The nine suites" are round 9's.

| Bite | Edit | Suites | Result |
|---|---|---|---|
| R10, round 10's code with the new cases | `useConfirmDelete.js`, `useDeleteConcept.js` and `useDeleteWord.js` put back to `copy-review10`'s (f476d050d) | delete-node, rename-delete-concept, sets-change, properties | DS10 fails alone (24 of 25), and RS12 alone (39 of 40). sets-change 32 of 32, properties 42 of 42 |
| F1, `closeWithControl` reduced to `closeCard` | `useConfirmDelete.js:88`, `staleDry.current = dryOut.current;` taken out | the nine suites | DS10 fails alone, at "…; got no dry run after the press; the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off …; got "Fido is not deletedFido comes with the firmware, so Fido changes only while firmware safety is off. Firmware safety came on after this page opened. …"". RS12 fails alone, at "…; got 1 dry runs in all" and the same panel for set. The other seven suites pass |
| F2, the wait taken out of `runDry` | `:140` → `if (false) {` | delete-node, rename-delete-concept, sets-change, properties | As F1: DS10 alone, RS12 alone. SS16 and PS-P15 pass |
| F3, the concept page closes with `closeCard` | `useDeleteConcept.js:55` → `card.closeCard()` | delete-node, rename-delete-concept | RS12 fails alone (39 of 40). delete-node 25 of 25 |
| F4, a word's check closes with `closeCard` | `useDeleteWord.js:95` → `closeCard()` | delete-node, rename-delete-concept | DS10 fails alone (24 of 25). rename-delete-concept 40 of 40 |
| F5, the run check after the wait taken out | `useConfirmDelete.js:143` removed | delete-node, rename-delete-concept | All pass. Probe M then sends a dry run after a word's page has gone (finding 32) |
| F6, every press waits for any dry run out, then sends its own (the Sets tab's rule) | `:140` → `if (stale) {` | the nine suites | All pass, DN14 included (finding 34). Probe K on the concept page then lists the new answer (finding 33) |
| F7, Keep, Esc and the control again leave the dry run out stale too | `:169` → `closeWithControl();` | delete-node, rename-delete-concept | All pass, DN14 included (finding 34) |
| F8, the second clearing of `dryOut` taken out | `:142` removed | delete-node, rename-delete-concept | All pass. The `out.then` at `:148`, registered when the old dry run went, runs before the wait resumes and has already cleared it |
| S17, the Sets tab takes the answer of the dry run out, as the hook did before the fix | `SetsTable.jsx:171` → `if (dryOut.current) { settle(row, await dryOut.current, mine); return; }` | sets-change | SS16 fails (30 of 32), at "got 1 dry runs in all" and the panel "firmware breeds is not deleted… Firmware safety came on aft…". ST16 fails too |
| P11, the Properties close skips a card reading its dry run (round 9's) | `PropertiesTable.jsx:413`, as round 10 | properties | PS-P10 and PS-P15 fail (40 of 42). PS-P15 fails at its guard only: "the first dry run is still the only one; got 2" |

### Probes (round 11)

All new, at HEAD and under F1, on the concept page (set) and a word's (Fido). Each starts like RS12 or DS10 unless it says otherwise: the card's dry run held, safety on, safety off again, no card standing, then a press while the old dry run is out. A word's count includes the page's checks, two more for each flip.

| Probe | Path | HEAD | Under F1 |
|---|---|---|---|
| H, both pages | the old dry run answers as the graph does | The press opens the card reading ("Delete set?", "Delete Fido?"). Once the old dry run answers, a new one goes (concept 2 in all; word 4 → 5), and the card lists it | No new dry run; the card lists the old answer |
| H2, both pages | the old dry run answers a lock refusal (RS12's and DS10's path) | A new dry run; the card lists it with "Delete set" / "Delete Fido"; no panel. `recheck` called once | The lock panel with safety off: "set is not deleted… Firmware safety came on after this page opened" |
| L1, both pages | H2, and the reader closes the card and presses again while the old dry run is out | One new dry run (concept 2 in all; word 4 → 5); the card lists it | The lock panel |
| L2, both pages | H2, and while the press waits safety comes on again, so the card closes with its control again, then off; a second press | One new dry run (concept 2 in all; word 6 → 7 after the second press); the card lists it | The lock panel |
| K0, concept | DN14's path: the reader closes the card while its dry run is out, then presses | The press takes the old answer: 1 dry run in all, and the card lists | The same |
| K, both pages | the reader closes the card while its dry run is out; safety on; off again; press; the old dry run answers a lock refusal | Concept: 1 dry run in all, and the lock panel "set is not deletedThe concept set comes with the firmware, so set changes only while firmware safety is off. Firmware safety came on after t…" with safety off. Word: a new dry run (4 → 5), and the card lists | Both pages: the lock panel |
| M, both pages | H, and the reader leaves while the press waits (for cat; for Rex) | Concept: once the old dry run answers, a second dry run for `tk-set` goes, with the page gone (`[{"concept":"tk-set","dryRun":true},{"concept":"tk-set","dryRun":true}]`). Word: none (4) | Concept: none (1) |
| M2, concept | M, and on cat's page the reader renames cat before the old dry run answers | The toast "Saved. The concept cat is now the concept barn cat, plural cats." stands; once the old dry run answers it is gone (`null`), and 2 dry runs have gone, both for `tk-set` | The toast stays; 1 dry run |

### Round 10's findings

- **Finding 31: resolved, on the concept page and a word's.**
  - **The cases fail without the fix.** On round 10's code (R10), DS10 and RS12 fail alone, and SS16 and PS-P15 pass, as the plan (`:316-317`) and the four notes say. F1 and F2 undo the fix in two ways; each fails DS10 and RS12 alone. Under F1 that holds across all nine suites. F3 and F4 show that each page's switch to `closeWithControl` is pinned by its own case.
  - **What the reader sees now.** On both pages, probes H and H2 send a new dry run once the old one answers, and the card lists the new answer. Under F1 they show round 10's lock panel. DS10 bears out the plan's "a word's page, which the review didn't probe, had the same gap": under F1, H2 on Fido's page shows the panel too.
  - **The wait can't hang or loop.** It awaits the request the press used to take, once (`useConfirmDelete.js:141`), so it lasts no longer than before. A press closed and pressed again during the wait (L1), and a card that closes with its control again during the wait (L2), each send one new dry run and list it. The waits whose run is stale return at `:143`, and useChange still sends one call at a time.
  - **Closes not made with the control keep today's behaviour.** Keep, Esc and the control again go through `keep` → `closeCard` (`useConfirmDelete.js:167-171`; `ConfirmDelete.jsx:85-87`). So do opening the rename form (`ConceptHead.jsx:61`) and a word's re-read the switch didn't send (`useDeleteWord.js:99`). `settle`'s own close (`useConfirmDelete.js:123`) comes once the dry run has answered, so it leaves nothing out. DN14 passes; K0 takes the old answer with 1 dry run.
  - **Kept cards are untouched.** Both callers reach `closeWithControl` only when `!staysNow()` (`useDeleteConcept.js:55`, `useDeleteWord.js:95`), and the wait is only in `runDry`. RS8 to RS10, DS5 to DS8, and the Sets and Properties cases pass on both runs.
  - **The new cases.**
    - Each follows its neighbour. RS12 follows RS11: `assert` guards, then `wrong.push`, `calm`s after the release. DS10 follows DS9: the `try`, the dry-run counter that holds the card's own dry run (the second call), `until` and `resafe`. SS16 follows SS15: the `try`, `wrong.push(…); return;` guards, `safetyOn`, `safetyOff` and `kinds`. PS-P15 follows PS-P14: `assert` guards inside `withPage`, then the `wrong` list.
    - Each tests what its name says. The released answer is a real lock refusal, never the `null` the fake turns into its default. DS10 counts every dry run, checks included, but no check goes after its press, and "Delete Fido" can only come from a new would-delete answer.
    - The guards guard something. S17 fails SS16 at its own checks. P11 fails PS-P15 at its guard only: PS-P15's own checks rest on each Properties card having its own `useChange` (`ConfirmPropertyDelete.jsx:29`) and sending its dry run as it mounts (`:59`). No small bite reaches that.
  - **The record.** The header lines, the EXPECTED NOW notes, and the hook's and callers' comments say what the bites and probes show, with one exception: the plan's sentence on DN14 (finding 34). Item 3 now holds as written for every card it names, so the ADR, the story and the guide need no change for finding 31.

### Findings

#### Blocking

None.

#### Non-blocking

32. **New with this fix: on the concept page, a press waiting on a stale dry run still sends its own after the reader has left the page, and that send takes away any toast on the page they went to** (`ui/src/pages/explorer/useConfirmDelete.js:140-146`).
    - **The code.** After `await stale`, the wait checks only `mine !== run.current` (`:143`), not `mounted.current`. The concept page has no close on unmount (`useDeleteConcept.js:54-56` runs on `shown`), so `run` doesn't change, and `sendDry` goes (`:146`). Its `useChange` is not `keepToast`, so starting it calls `clear()` (`useChange.js:37`).
    - **Probe M2.** The reader presses, leaves for cat, and renames cat. The toast "Saved. The concept cat is now the concept barn cat, plural cats." stands. When set's old dry run answers, a second dry run for `tk-set` goes, and the toast is gone (`null`). Under F1 the toast stays and no second dry run goes.
    - **The rule it meets.** The guide's toast "stays until the reader presses "Close", makes another change, or leaves the page" (`product-team/guides/tapestry-explorer-design-guide.md:3200`). On cat's page the reader did none of these.
    - **A word's page escapes it.** Its effect cleanup closes the card on unmount (`useDeleteWord.js:99`) and so bumps `run`: probe M sends nothing there. No case reaches this path on either page. F5, the run check taken out, passes every case; under it a word's page sends after leaving too (M: 4 → 5).
    - **Why it doesn't block.** The path needs the old dry run to stay unanswered across two flips of the switch, a press, a move to another page and a change there. The stray call is a dry run, so the graph is unchanged. The answer is dropped (`:114-117`).
    - **Optional:** return at `:143` when `!mounted.current` too; and a case for leaving the page while the press waits, on both pages, which this bite and F5 would fail.
33. **On the concept page, a card the reader closed while its dry run was out still takes that dry run's answer after its control has gone and come back. A word's page now sends a new one on the same path** (`ui/src/pages/explorer/useDeleteConcept.js:54-56`). The gap predates the fix.
    - **Probe K.** The reader closes set's card while its dry run is out, safety comes on, then off again, and the reader presses. The old dry run answers a lock refusal, and the card shows round 10's H2 panel with safety off: "set is not deleted… Firmware safety came on after this page opened". 1 dry run in all. On Fido's page the same path sends a new dry run (4 → 5), and the card lists it.
    - **Why the pages differ.** A word's check calls `closeWithControl` whenever it hides the control, whether or not the card is open (`useDeleteWord.js:95`). The concept page calls it only while the card is open (`useDeleteConcept.js:55`). Under F1 both pages show the panel, so the fix closed this path on a word's page only.
    - **Item 3 and the hook.** Item 3 speaks of open cards, and this card closed before its control went, so item 3's words don't reach it. The hook's own reason does: the dry run "was sent for a page that has changed since" (`useConfirmDelete.js:31-32`).
    - **Why it doesn't block.** It is round 10's narrow path with one more step, and no regression.
    - **Optional, for the owner:**
      - the concept page marks the dry run out stale whenever its control goes, open card or not, as a word's page now does;
      - or the hook takes the Sets tab's rule (`SetsTable.jsx:171`). Under F6 all nine suites pass and K lists the new answer;
      - or the record says a card closed before its control went takes the old answer.
34. **The plan says DN14 checks that a card closed by the reader takes the answer of the dry run out. DN14 checks the wait, not the taking** (`3-explorer-switch-and-firmware-controls.test-plan.md:312`: "A card closed by the reader (Keep, Esc, the control again) still waits for the dry run out and takes its answer, as DN14 checks").
    - **The bites.** Under F6, every press waits and then sends its own, and under F7, the reader's close leaves the dry run stale. Under both, DN14 and every other case pass.
    - **Why DN14 can't tell.** It counts dry runs only before the release (`test/tapestry-explorer-delete-node.test.js:1279`). It releases with `null`, which the fake turns into the default answer (`:361-363`), and a third dry run would get the same default.
    - **Two more limits.** The sentence holds on a word's page only while the control stays (probe K). The code does take that answer today: K0 sends 1 dry run.
    - **Optional:** end the sentence at "still waits for the dry run out (DN14)"; or have DN14 count dry runs after the release too (2), which F6 and F7 would fail.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 10's finding:** 31 is resolved on the concept page and a word's.
  - On round 10's code, RS12 and DS10 fail alone, and SS16 and PS-P15 pass, as the record says. F1 and F2, which undo the fix, fail RS12 and DS10 alone. F3 and F4 fail each page's case alone.
  - Probes H, H2, L1 and L2 send one new dry run and list its answer on both pages. DN14 passes, and kept cards are untouched.
- **New:**
  - 32 is new with this fix: on the concept page, a press waiting on a stale dry run still sends after the reader has left, and takes away the toast where they went. Its path is narrower than 31's, and nothing in the graph changes.
  - 33 predates the fix: on the concept page, a card the reader closed before its control went still takes the old answer. A word's page no longer does.
  - 34: the plan credits DN14 with more than it checks.
  - None blocks. Whether to fix 32 and 33 before the PR, as with 31, is the owner's call.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.

## Round 12

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff b6be0ef2e..64fbc881c`: two commits, 6 files, +221 −45. HEAD is 64fbc881c on branch `A12.15.c-explorer-switch`. Code changed this round: the shared hook and its two callers. The copy has no `.git`, so I read the two commits as the brief's patch; the split below is the brief's.
- 67c334f68, tests and the test plan, for findings 32 to 34:
  - RS13 (`test/tapestry-explorer-rename-delete-concept.test.js:2245-2278`) and RS14 (`:2280-2315`), with their header lines (`:164-168`) and EXPECTED NOW note (`:179-181`);
  - DS11 (`test/tapestry-explorer-delete-node.test.js:1812-1850`) and DS12 (`:1852-1886`), with the helper `heldFido` (`:1798-1810`), their header lines (`:121-125`) and note (`:138-141`);
  - DN14's count once the first dry run answers (`:1292-1294`), its name (`:1278`) and header line (`:48-50`);
  - the test plan's round 10 sentence (`3-explorer-switch-and-firmware-controls.test-plan.md:312`) and its "Cases from the review (round 11)" (`:319-325`).
- 64fbc881c, the fix:
  - `ui/src/pages/explorer/useConfirmDelete.js`: the wait in `runDry` (`:131-138`), its comment (`:122-123`) and the header (`:18-19`, `:27-34`). `staleDry` and `closeWithControl` are gone;
  - `useDeleteConcept.js:51-54` and `useDeleteWord.js:70`, `:93-94`, `:99` close with `closeCard` again. Both files are byte for byte as at f476d050d (`copy-review10`).

### What I ran

Same rules as rounds 1 to 11: no `npm test`, every run through `safe-run-in.sh` in `copy-review12`, and scripts, backups and probes in `scratchpad/review-c12/`. Each probe file went into the copy's `test/` as `zz-r12probe-*.test.js` for its run only, and was deleted straight after.
- **The copy is round 11's checked copy plus these two commits.**
  - `diff -rq` against `copy-review11` finds the patch's six files and nothing else. This review file is byte for byte as round 11 left it.
  - The patch, reversed, gives all six files byte for byte as round 11's copy. Applied forward to round 11's copy, it gives the three UI files byte for byte as my bite backups.
  - After every bite and probe the same holds, each bitten file matches its backup, and `test/` holds no `zz-` file.
- **The nine suites that change safety, at HEAD, run twice:** delete-node 27 of 27, description-optional 18 of 18, edit-word 22 of 22, move-element 14 of 14, place-node 22 of 22, properties 42 of 42, rename-delete-concept 42 of 42, sets-change 32 of 32, values 15 of 15. The two runs give the same results. RS13, RS14, DS11, DS12 and DN14 pass on both. delete-node and rename-delete-concept each have two cases more than in round 11.
- **The other eight, once at HEAD:** relationships-change 17 of 17, wiring 11 of 11, concept 29 of 29, word 18 of 18, change-lib 60 of 60, rename-delete-concept-lib 13 of 13, firmware-safety-lib 21 of 21, firmware-safety-menu 18 of 18.
- **Bites** and **probes** (tables below). Round 11's probes are rebuilt from its builder on this copy. Four are new: L3, T, T2, and S-M on the Sets tab.
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5273 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T184003Z-19918-3056.json`. That is round 11's 5269 plus RS13, RS14, DS11 and DS12, as the two suites' counts above show. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean after both commits;
  - the UI's `vite build`. The brief reports that one in a scratch copy succeeded. The suites above load the three changed files through their render harness and run them, as the bites show;
  - Playwright's suite.

### Bite checks (round 12)

All new. "The nine suites" are round 9's. Line numbers are HEAD's.

| Bite | Edit | Suites | Result |
|---|---|---|---|
| R11, round 11's code with the new cases | the three UI files put back to `copy-review11`'s (b6be0ef2e) | delete-node, rename-delete-concept, sets-change, properties | DN14 fails alone (26 of 27), at "three dry runs; got 2". RS13 and RS14 fail (40 of 42): RS13 at "got 1 dry runs in all" and the panel "set is not deleted… Firmware safety came on after this page opened…"; RS14 at two dry runs for `tk-set` and the toast `null`. DS11 and DS12 pass. sets-change 32 of 32, properties 42 of 42 |
| R10, the hook takes the answer of the dry run out (f476d050d's hook) | `useConfirmDelete.js` put back to `copy-review10`'s; both callers already are | delete-node, rename-delete-concept | DN14, DS10 and DS11 fail (24 of 27). RS12 and RS13 fail (40 of 42). DS12 and RS14 pass |
| T1, the same in one line at HEAD | `useConfirmDelete.js:131-134` → `if (dryOut.current) { settle(await dryOut.current, mine); return; }` | the nine suites | As R10: DN14, DS10 and DS11 (24 of 27); RS12 and RS13 (40 of 42). DS11 fails at "got 0 dry runs after the press" and the panel "Fido is not deleted…"; RS13 at "got 1 dry runs in all" and set's panel. The other seven suites pass |
| M1, the mounted check after the wait taken out | `:133` → `if (mine !== run.current) return;` | the nine suites | RS14 fails alone (41 of 42), at two dry runs for `tk-set` and the toast `null`. DS12 passes |
| M3, the run check after the wait taken out | `:133` → `if (!mounted.current) return;` | delete-node, rename-delete-concept | All pass. Probe L1 then sends two dry runs once the old one answers: concept 1 → 3, word 4 → 6 (finding 36) |
| M4, the whole check after the wait taken out | `:133` removed | delete-node, rename-delete-concept | DS12 fails (26 of 27), at "got 1 dry runs for Fido after leaving". RS14 fails (41 of 42) |
| W5, M1, and a word's page no longer closes its card as its effect cleans up | `:133` as M1; `useDeleteWord.js:98` → `return () => {};` | delete-node, rename-delete-concept | DS12 fails (26 of 27), and RS14 (41 of 42) |
| F7R, round 11's F7 on round 11's code | R11, and `keep` closes through `closeWithControl` | delete-node, rename-delete-concept | DN14 and RS13 pass. RS14 fails alone (41 of 42) |
| I1, instrumentation, no change of behaviour | `runDry` logs when `sendDry` answers `null`, and when the wait goes round more than once | the nine suites, both probe files | All pass, and nothing is logged. A control, I2, logs every wait and every send: 29 and 24 lines on the two probe files, so the hook's logs do reach them |

### Probes (round 12)

At HEAD and under R11, on the concept page (set) and a word's (Fido or Rover). Unless a row says otherwise, each starts like RS12 or DS10: the card's dry run held, safety on, safety off again, no card standing, then a press while the old dry run is out. A word's count includes the page's checks, two more for each flip.

| Probe | Path | HEAD | Under R11 |
|---|---|---|---|
| H, both pages | the old dry run answers as the graph does | A new dry run goes once the old one answers (concept 2 in all; word 4 → 5), and the card lists it | The same: round 11's stale path |
| H2, both pages | the old dry run answers a lock refusal | A new dry run; the card lists it, with "Delete set" / "Delete Fido"; no panel. `recheck` called once | The same |
| K0, concept | DN14's path: the reader closes the card while its dry run is out, then presses | 2 dry runs in all; the card lists | 1; the card lists the old answer |
| K, both pages | the reader closes the card while its dry run is out; safety on; off again; press; the old dry run answers a lock refusal | A new dry run (concept 1 → 2, word 4 → 5); the card lists it | Concept: the panel "set is not deletedThe concept set comes with the firmware… Firmware safety came on after t…", 1 dry run. Word: a new dry run, and the card lists it |
| L1, both pages | H2, and the reader closes the card and presses again while the old dry run is out | One new dry run (concept 2 in all; word 4 → 5); the card lists it. Under I2: two waits, one send | The same |
| L2, both pages | H2, and while the press waits safety comes on and goes off again; a second press | One new dry run (concept 2 in all; word 6 → 7); the card lists it | The same |
| L3, both pages, new | L2 without the second press | None (concept 1; word 6); no card, no panel | The same |
| M, both pages | H, and the reader leaves while the press waits (for cat; for Rex) | Nothing goes after leaving (concept 1; word 4) | Concept: a second dry run for `tk-set` (`[{"concept":"tk-set","dryRun":true},{"concept":"tk-set","dryRun":true}]`). Word: none (4) |
| M2, concept | M, and on cat's page the reader renames cat before the old dry run answers | The toast "Saved. The concept cat is now the concept barn cat, plural cats." stays; 1 dry run | The toast `null`; 2 dry runs |
| T, both pages, new | DN14's path (press, the control again, press); a toast shown while the press waits. The toast is a stand-in: the probe's shell holds `useToast()` and calls `show` | The toast is gone (`null`) once the card's own dry run goes (concept 1 → 2; word 2 → 3); the card lists | The toast stays; no new dry run (1; 2) |
| T2, concept, new | T, but the reader opens set's Elements tab while the press waits, and the toast shows there | On the Elements tab the card stands, reading; the toast is gone once the card's own dry run goes (1 → 2), and the card lists | The toast stays; 1 |
| S-M, Sets tab, new | show dogs' dry run held; herding dogs' press waits; the reader leaves the tab for dog's Overview; a toast there; show dogs' dry run answers | Herding dogs' dry run goes from the tab the reader left (`["tk-show","tk-herding"]`), and the toast is `null`. The probe then fails the harness's own check: dog's Overview reads `list-tapestries`, which this suite doesn't serve | SetsTable is unchanged this round |

Under T1, K0 takes the old answer (1), and K, L1 and L2 show the lock panel on both pages, as at round 10.

### Round 11's findings

- **Finding 33: resolved, on the concept page and a word's.**
  - **The cases fail without the rule.**
    - On round 11's code (R11), RS13 fails with 1 dry run in all and the old lock panel with safety off, and DS11 passes. That is what the plan (`:324`) and the notes (`rename-delete-concept.test.js:179-181`, `delete-node.test.js:138-141`) say.
    - With the hook taking the answer of the dry run out again (R10, and T1 in one line), both fail, beside DN14, DS10 and RS12. So DS11 guards the rule itself, not only round 10's stale mark. T1 fails nothing in the other seven suites.
  - **Probe K** sends a new dry run and lists its answer on both pages (concept 1 → 2, word 4 → 5). Under R11 the concept page shows the panel; under T1 both pages do.
- **Finding 32: resolved.**
  - **The Implementer's account holds.** Under M1, RS14 fails alone across the nine suites (41 of 42), and DS12 passes. At HEAD, probes M and M2 send nothing after the reader leaves, and the rename's toast on cat's page stays. Under R11 and M1 a second dry run for `tk-set` goes and the toast is `null`.
  - **What DS12 guards.**
    - DS12 is reached by a small bite: taking out the whole check (M4) fails DS12 and RS14.
    - It never fails alone. In every bite where it fails, RS14 fails too.
    - What it holds on its own is a word's page. Under W5, a word's page no longer closes its card as it goes, and DS12 is that page's only case against the stray send.
- **Finding 34: resolved.**
  - **DN14's new count bites.** On round 11's code DN14 fails at "three dry runs; got 2" (R11), and the same under R10 and T1. Its list check still can't tell which answer is listed: the held release and the third dry run both get the suite's default answer. The count can.
  - **Round 11's F7 has no meaning now.**
    - `closeWithControl` and `staleDry` are gone. They are mentioned only in history: the round 11 note (`delete-node.test.js:140`), the plan (`:321`) and earlier rounds of this file.
    - Keep, Esc and the control again (`useConfirmDelete.js:155-159`) close through `closeCard`, and so does a close with the control (`useDeleteConcept.js:53`, `useDeleteWord.js:94`). The wait doesn't ask what closed the card.
    - On round 11's code, F7 (F7R) passes DN14's new count and RS13 but not RS14. It would have answered 33 and 34, not 32.

### The rule against the code

- **A press can't wait on its own call.** The loop (`useConfirmDelete.js:131-134`) runs before the press sends, when `dryOut` holds only an earlier press's call. The press's own goes in at `:136`, after the loop.
- **It can't send while the old call is out.**
  - Each call's clearing `then` (`:137`) is registered in the tick the call goes, before any later press can wait on it. A promise's reactions run in the order they were registered. So when a waiting press resumes, `dryOut` is already cleared, or holds a newer call, which it waits for in turn.
  - `useChange` clears `busy` (`useChange.js:55`) before `send` returns, so the promise a press waits on resolves only after `busy` is clear.
  - Under I1, across the nine suites and both probe files, `sendDry` never answered `null`.
- **It can't loop.** Each round of the loop waits on a call whose clearing `then` was registered before it, and only the current press goes on. Under I1 no wait went round twice.
- **Two presses during one wait (L1), and a press during the wait followed by flips (L2, L3).**
  - L1 and L2 send one new dry run once the old one answers, and the card lists it. L3 sends nothing: no second press.
  - Under I2, L1 logs two waits and one send.
  - No case pins the run check that keeps it to one (M3, finding 36).
- **A wait lasts as long as the call it waits on, and then a second call goes.** On DN14's path the reader now sees the reading bars for two round trips instead of one. ADR 0007 Decision 2 asks for the fresh dry run.

### Nothing else changed behaviour

- **Only the press changed.** The diff touches `runDry`, the stale mark, the comments, and the two callers' close. `confirm`, `delOut`, `settle`, `staysNow`, `keep` and `press` are unchanged.
- **Kept cards are untouched** (items 1, 2 and 5). RS8 to RS10, DS5 to DS8, and the Sets and Properties cases pass on both runs.
- **Keep, Esc and the control again still close the card.** DN14 and the RS and DS cases pass on both runs.
- **The record outside the diff.**
  - ADR 0007 Decision 2's "It sends a fresh dry run." (`0007-delete-a-node.md:122`) now holds on every path.
  - ADR 0011's "one dry run out at a time (`dryOut`)" (`0011-rename-and-delete-a-concept.md:299`) still holds.
  - The guide says nothing of a press made while a dry run is out.
  - `useChange.js`'s doc and story 7's own record still say the press takes the answer: finding 38.

### The record in the diff

- **The header lines and notes say what the bites show:**
  - DN14's (`delete-node.test.js:48-50`), DS11's and DS12's (`:121-125`), and the note (`:138-141`);
  - RS13's and RS14's (`rename-delete-concept.test.js:164-168`), and the note (`:179-181`).
  - Each "EXPECTED NOW (review round 11, before its fix)" holds under R11.
- **The plan's round 10 sentence (`:312`) and round 11 section (`:319-325`) hold, with one exception.** `:321` says the rule "is the Sets tab's rule". The Sets tab has the wait and its own send, but not "sends nothing once its page has gone" (finding 37).
- **The plan's claim about story 7 holds.** "Taking the answer of the dry run out was a later fix for useChange's one call at a time (review 1, blocking 1 of that story)":
  - that review asked for one of two ways (`reviews/tapestry-explorer-change/7-delete-a-node.md:86`: "let the card take the answer of the dry run already out instead of dropping it, or send the fresh dry run once that one settles");
  - its round 2 records the first (`:137`);
  - "which the wait keeps" is I1: no `null` is read.
- **The ADR 0007 quote is exact.**
- **The comments say what the code does.**
  - The hook's comments (`useConfirmDelete.js:27-34`, `:122-123`) hold. The header credits the Sets tab with the wait and the own send only.
  - The callers' comments are f476d050d's.
- **The new cases follow their neighbours.** RS13 and RS14 follow RS12: `assert` guards, then `wrong.push`, with `calm`s after a release. DS11 and DS12 follow DS10: the `try`, `until` and `resafe`. `heldFido` is DS10's inline graph made a helper.

### Findings

#### Blocking

None.

#### Non-blocking

35. **New with this rule: a press that waits takes away a toast shown on the same page while it waited** (`ui/src/pages/explorer/useConfirmDelete.js:131-135`, through `useChange.js:37`).
    - **The code.**
      - A press with no dry run out sends at once, so `useChange` clears the toast as the reader presses.
      - A press that waits sends only once the old dry run answers (`:135`). That send clears whatever toast stands then, since `dry` is not `keepToast` (`useChange.js:37`).
      - Before this round, a press on DN14's path sent nothing: press, close, press while the first dry run is out.
    - **Probes T and T2.**
      - On DN14's path, a toast shown while the press waits is gone once the card's own dry run goes (concept 1 → 2, word 2 → 3).
      - In T2 the reader has moved to set's Elements tab. The card stands there, reading, and the toast shown there goes.
      - On round 11's code (R11) and under R10 the toast stays and no new dry run goes.
    - **Where it reaches.**
      - The concept page draws its head, with the card, above the tabs (`ConceptPage.jsx:184-186`). So a change on the Elements, Properties or Sets tab can show its toast while the card waits.
      - On a word's page a change reads the word again, and the effect's cleanup (`useDeleteWord.js:98`) closes the card first, unless the old dry run answers in between.
      - The probes' toast is a stand-in: neither suite serves a second change on the same page.
    - **The rule it meets.** The guide's toast "stays until the reader presses "Close", makes another change, or leaves the page" (`product-team/guides/tapestry-explorer-design-guide.md:3200`). The press came before the change whose toast goes.
    - **Why it doesn't block.** It is finding 32's kind, on the page itself. The first press's dry run must stay out over a close, a second press and a whole change on another tab. The stray call is a dry run, so the graph is unchanged.
    - **Optional, for the owner:**
      - the press clears the toast itself before it waits, and the send after the wait leaves it (a `keepToast` for that one send);
      - or the record says a waiting press clears the toast when its dry run goes.
36. **No case pins the run check after the wait, which keeps the rule to one new dry run** (`ui/src/pages/explorer/useConfirmDelete.js:133`).
    - **Bite M3** takes out `mine !== run.current` and keeps the mounted check.
      - delete-node and rename-delete-concept pass whole.
      - Probe L1 then sends two dry runs once the old one answers: concept 1 → 3, word 4 → 6. The reader had closed the waiting card and pressed again. Each extra send would also clear the toast (`useChange.js:37`).
    - **Why the cases miss it.** The cases that wait (DN14, RS12, RS13, DS10, DS11) each have one press waiting; L1 has two. RS14 and DS12 pin the mounted check, not this one.
    - **Why it doesn't block.** HEAD sends one (L1, I2). An extra dry run reads but changes nothing, and the card lists the last answer.
    - **Optional:** a case on L1's path that counts one new dry run once the old one answers.
37. **The Sets tab still sends after the reader has left, and the plan names it as this rule's source** (`ui/src/pages/explorer/SetsTable.jsx:171-172`). This is finding 32 on the Sets tab. It predates the round; SetsTable is not in the diff.
    - **The code.**
      - The tab runs `while (dryOut.current) await dryOut.current;`, then `if (mine !== run.current) return;`.
      - SetsTable has no mounted ref, and leaving the tab unmounts it without raising `run`.
      - Its `dry` is not `keepToast`.
    - **Probe S-M.**
      - Show dogs' dry run is held, and herding dogs' press waits.
      - The reader goes to dog's Overview, where a toast stands.
      - When show dogs' dry run answers, herding dogs' goes (`["tk-show","tk-herding"]`), and the toast is `null`.
    - **The record.** The plan says the rule ("every press waits for any dry run still out, then sends its own, and sends nothing once its page has gone") "is the Sets tab's rule" (`3-explorer-switch-and-firmware-controls.test-plan.md:321`). The Sets tab has the first two parts only. The hook's header claims only those two for it.
    - **Why it doesn't block.** It is the same narrow path as 32, on another surface, and it predates this story's round 10. The graph is unchanged.
    - **Optional:** a mounted check on the Sets tab, with a case like RS14; or the plan's sentence names the Sets tab's wait only.
38. **Outside the diff, three places still say a press made while a dry run is out takes its answer** (`ui/src/pages/explorer/useChange.js:14-15`; `engineering-team/stories/tapestry-explorer-change/7-delete-a-node.md:73`; `7-delete-a-node.test-plan.md:128`).
    - **`useChange.js:14-15`.**
      - It says: "A caller that must have the answer of the call already out keeps that call's promise and awaits it again (useDeleteWord)."
      - No caller does that now. The delete hook waits for the call only to wait, and drops its answer (K0: 2 dry runs; I2).
      - It is a live comment, and the next screen built on `useChange` will read it.
    - **Story 7's record.**
      - Its "Fixes from review 1", item 1: "A press made while the last press's dry run is out waits for that dry run and lists its answer … DN14 is new and covers it."
      - Its plan's correction 5: DN14 "expects no failure panel, no third dry run, and the card's list once the held dry run answers". DN14 now counts a third (`test/tapestry-explorer-delete-node.test.js:1294`).
      - Both are dated entries, true when written. Neither points to the change.
    - **A stale name.** `SetsTable.jsx:162-163` ("as useDeleteWord's dryOut does") now matches in behaviour, but `dryOut` has lived in `useConfirmDelete` since story 11.
    - **What holds.** ADR 0007, ADR 0011 and the guide.
    - **Why it doesn't block.** It changes no behaviour, and the story entries are dated.
    - **Optional:**
      - `useChange`'s sentence names the wait instead: a caller that must not send while a call is out keeps its promise and waits for it;
      - a line under story 7's two entries naming firmware-safety-switch #3, review round 11.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 11's findings:** 32, 33 and 34 are resolved.
  - **The cases bite.**
    - R11 fails DN14, RS13 and RS14, and passes DS11 and DS12, as the record says.
    - R10 and T1, the hook taking the answer again, fail DN14, DS10, DS11, RS12 and RS13.
    - M1 fails RS14 alone; M4 fails RS14 and DS12.
  - **The probes show the fixed behaviour on both pages.** K lists the new answer; M and M2 send nothing after the reader leaves. H, H2, L1 and L2 send one new dry run and list it.
  - **The rule is safe.** It can't wait on its own call, send while a call is out, or loop (I1, I2).
- **New:**
  - 35, new with the rule: a waiting press takes away a toast shown on the same page while it waited.
  - 36: no case pins the run check that keeps the rule to one dry run.
  - 37, older: the Sets tab still sends after the reader leaves, and the plan calls the whole rule the Sets tab's.
  - 38: `useChange`'s doc and story 7's record still describe taking the answer.
  - None blocks. Whether to fix any of them before the PR is the owner's call.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.

## Round 13

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff 5c69a619f..614bc565a`: three commits, 9 files, +262 −20. HEAD is 614bc565a on branch `A12.15.c-explorer-switch`. Code changed this round: the shared hook, the Sets tab, and `useChange`'s comment. The copy has no `.git`, so I read the three commits as the brief's patch; the split below is the brief's.
- 2f336dbb9, tests and the test plan, for findings 35 to 37:
  - RS15 (`test/tapestry-explorer-rename-delete-concept.test.js:2331-2362`) and RS16 (`:2364-2385`), with `standIn` (`:2329`), their header lines (`:169-173`) and EXPECTED NOW note (`:187-189`);
  - DS13 (`test/tapestry-explorer-delete-node.test.js:1898-1930`) and DS14 (`:1932-1953`), with their header lines (`:126-129`) and note (`:146-148`);
  - SS17 (`test/tapestry-explorer-sets-change.test.js:2368-2398`) and SS18 (`:2400-2426`), with `standIn` (`:2366`), their header lines (`:149-152`) and note (`:166-168`). The fake now serves `list-tapestries` (`:385`, `:401-402`);
  - each harness's `ToastHand`, which sets `p.toaster` (`rename-delete-concept.test.js:881-886`, `delete-node.test.js:826-831`, `sets-change.test.js:884-889`);
  - the test plan's "Cases from the review (round 12)" (`3-explorer-switch-and-firmware-controls.test-plan.md:327-336`).
- 3fc7f8094, the fix:
  - `ui/src/pages/explorer/useConfirmDelete.js`: `dry` made with `keepToast` (`:40-41`), `useToast` (`:2`, `:42`), `clearToast()` at the top of `runDry` (`:135`) and in its deps (`:146`), and the comments (`:33-35`, `:127-129`);
  - `ui/src/pages/explorer/SetsTable.jsx`: `dry` made with `keepToast` (`:121-122`), a `mounted` ref (`:130-134`), `toast.clear()` in `runDry` (`:177`), `|| !mounted.current` after the wait (`:181`), and the comment (`:168-171`);
  - `ui/src/pages/explorer/useChange.js:13-21`, comments only.
- 614bc565a, docs: dated notes under story tapestry-explorer-change #7's "Fixes from review 1", item 1 (`7-delete-a-node.md:73`), and under its plan's correction 5 (`7-delete-a-node.test-plan.md:128`).

### What I ran

Same rules as rounds 1 to 12: no `npm test`, every run through `safe-run-in.sh` in `copy-review13`, and scripts, backups and probes in `scratchpad/review-c13/`. Each probe file went into the copy's `test/` as `zz-r13probe-*.test.js` for its run only, and was deleted straight after.
- **The copy is round 12's checked copy plus these three commits.**
  - `diff -rq` against `copy-review12` finds the patch's nine files and nothing else. This review file is byte for byte as round 12 left it.
  - The patch, reversed, gives all nine files byte for byte as round 12's copy. Applied forward to round 12's copy, it gives all nine byte for byte as this copy.
  - After every bite and probe the forward check still holds, each bitten file matches its backup, and `test/` holds no `zz-` file.
- **The nine suites that change safety, at HEAD, run twice:** delete-node 29 of 29, description-optional 18 of 18, edit-word 22 of 22, move-element 14 of 14, place-node 22 of 22, properties 42 of 42, rename-delete-concept 44 of 44, sets-change 34 of 34, values 15 of 15. The two runs give the same results. RS15, RS16, DS13, DS14, SS17 and SS18 pass on both, as do DN14, RS14, DS12 and SS16. delete-node, rename-delete-concept and sets-change each have two cases more than in round 12.
- **The other sixteen, once at HEAD:** relationships-change 17 of 17, wiring 11 of 11, concept 29 of 29, word 18 of 18, change-lib 60 of 60, rename-delete-concept-lib 13 of 13, firmware-safety-lib 21 of 21, firmware-safety-menu 18 of 18, marks 21 of 21, name-taken 10 of 10, new-concept 18 of 18, new-element 14 of 14, trail 26 of 26, appearance-a11y 7 of 7, `graph-rule-firmware` 13 passed and 4 skipped, `neo4j-property-firmware` 9 of 9.
- **Bites** and **probes** (tables below). Round 12's probes T, T2, L1, H2 and S-M are rebuilt on this copy's suites, through the harness's own `p.toaster` in place of round 12's grafted hook. The rest are new: T0 and RT on the concept page and a word's, and S-T0, S-R, S-L and S-L1 on the Sets tab.
- **Not run:**
  - the scoped gate. The brief's worktree run: `Overall: PASS — 5279 passed, 0 failed, 21 skipped across 355 suites · record tmp/gate-runs/20261221T195007Z-82707-b38e.json`. It ran on 3fc7f8094's code; 614bc565a changed two story documents only. That is round 12's 5273 plus RS15, RS16, DS13, DS14, SS17 and SS18, as the three suites' counts above show. In a copy without `.git` the gate shows 4 known failures;
  - harness-lint, since the copy has no `.git`. The brief reports it clean after all three commits;
  - the UI's `vite build`. The brief reports that one in a scratch copy succeeded. The suites above load the three changed UI files through their render harness and run them, as the bites show;
  - Playwright's suite.

### Bite checks (round 13)

All new. "The nine suites" are round 9's. Line numbers are HEAD's. B1, B2, B3 and M3 repeat the Implementer's four bites.

| Bite | Edit | Suites | Result |
|---|---|---|---|
| R12, round 12's code with the new cases | `useConfirmDelete.js`, `SetsTable.jsx` and `useChange.js` put back to `copy-review12`'s (5c69a619f) | delete-node, rename-delete-concept, sets-change, properties | DS13 fails alone (28 of 29) and RS15 alone (43 of 44), each at both steps: "…so it takes the toast away as it is pressed…; got "Saved. First, a stand-in for another change.Close"; the toast shown while the press waited stays once its dry run goes…; got null". SS17 fails the same way, and SS18 at "got ["tk-show","tk-herding"]" and the toast `null` (32 of 34). RS16 and DS14 pass. properties 42 of 42 |
| B1, the Sets tab's mounted check out | `SetsTable.jsx:181` → `if (mine !== run.current) return;` | sets-change | SS18 fails alone (33 of 34), at "got ["tk-show","tk-herding"]" only: the toast stays, since `dry` keeps it |
| B2, the Sets tab's clear out | `:177` removed | sets-change | SS17 fails alone (33 of 34), at the first step |
| B3, the hook's clear out | `useConfirmDelete.js:135` removed | the nine suites | DS13 fails alone (28 of 29) and RS15 alone (43 of 44), at the first step. The other seven suites pass |
| M3, the hook's run check out | `:140` → `if (!mounted.current) return;` | delete-node, rename-delete-concept | DS14 fails alone (28 of 29), at "got 4 dry runs in all, the page's check included"; RS16 alone (43 of 44), at "got 3 dry runs in all". RS15 and DS13 pass, each having one waiting press. The brief's account, that RS15 and DS13 fail too, does not hold |
| S3, the Sets tab's run check out | `SetsTable.jsx:181` → `if (!mounted.current) return;` | sets-change | All 34 pass. Probe S-L1 then sends two dry runs for herding dogs, and S-R one from the card "New set" closed (finding 40) |
| K1, the hook's `dry` without `keepToast` | `useConfirmDelete.js:41` → `useChange(path)` | delete-node, rename-delete-concept | DS13 fails alone and RS15 alone, at the second step: "the toast shown while the press waited stays…; got null" |
| K2, the Sets tab's `dry` without `keepToast` | `SetsTable.jsx:122` → `useChange(DELETE)` | sets-change | SS17 fails alone (33 of 34), at the second step |
| C1, the hook clears as its dry run goes, not at the press | `:135` moved to just before `sendDry` | delete-node, rename-delete-concept | DS13 fails alone and RS15 alone, at both steps |
| C2, the hook clears only when the press waits | `:135` moved into the wait loop | the nine suites | All pass. Probes T0 and RT on both pages then keep the toast through the press and through "Try again" (finding 40) |
| C2S, the same on the Sets tab | `:177` moved into the wait loop | sets-change | All 34 pass. S-T0 then keeps the toast (finding 40) |
| K0R, round 12's code with both `dry`s made `keepToast` and no clear by the press | R12, then `keepToast` on both | the nine suites | Only this round's cases fail: DS13, RS15 and SS17 at the first step, SS18 at the send. No older case pinned a press's clear |
| LT, the Sets fake without `list-tapestries` | `sets-change.test.js:402` | sets-change | SS18 fails alone (33 of 34), at "the page asked for an address the test does not serve: ["GET /api/tapestry/graph/list-tapestries?lists=tk-dog&pov=everyone&limit=200"]" |
| H12, round 12's three test files at HEAD's code | the three suites put back to `copy-review12`'s, with no `ToastHand` | delete-node, rename-delete-concept, sets-change | 27 of 27, 42 of 42, 32 of 32 |
| I3, instrumentation, no change of behaviour | `runDry` logs each press (and whether a dry run is out), each wait and each send | both probe files | All pass. Every press with no dry run out logs one send at once. L1 logs two waiting presses and one send, the last press's, on both pages |

### Probes (round 13)

At HEAD and under R12, on the concept page (set), a word's (Rover, or Fido for L1) and the Sets tab. A word's count includes the page's checks.

| Probe | Path | HEAD | Under R12 |
|---|---|---|---|
| T, both pages | DN14's path (press, the control again, press); a toast shown before the second press, and another while it waits; then the old dry run answers | The first toast is gone at the press (`null`); the second stays once the card's own dry run goes (concept 1 → 2, word 2 → 3); the card lists | The first toast stays through the press; the second is `null` once the dry run goes |
| T2, concept | T, but the reader opens set's Elements tab while the press waits, and the toast shows there | The card stands there, reading; the toast stays once its dry run goes (1 → 2); the card lists | The toast `null` |
| L1, both pages | round 12's: the old dry run answers a lock refusal; the reader closed the card and pressed again while it was out | One new dry run (concept 2 in all; word 4 → 5); the card lists; no panel | The same |
| H2, concept | the old dry run, sent while the page read safety off, answers a lock refusal | A new dry run; the card lists; no panel; `recheck` called once | The same |
| T0, both pages, new | a toast stands; a press with no dry run out, its dry run held | The toast is `null` after the press, the dry run still held (concept 1; word 2), and after the answer; the card lists | The same |
| RT, both pages, new | the card's dry run is not reached (CH52 with "Try again"); a toast; "Try again", its dry run held | The toast is `null` after "Try again" (concept 2; word 3); the card lists | The same |
| S-M, Sets | round 12's: show dogs' dry run held; herding dogs' press waits; the reader leaves for dog's Overview; a toast there; show dogs' answers | No dry run for herding dogs (`["tk-show"]`); the toast stays | `["tk-show","tk-herding"]`; the toast `null` |
| S-M0, Sets | S-M without leaving | `["tk-show","tk-herding"]`; herding dogs' card lists | The same |
| S-T0, Sets, new | a toast; herding dogs' press with no dry run out, held | The toast `null` after the press (`["tk-herding"]`), and after the answer | The same |
| S-R, Sets, new | show dogs' dry run held; herding dogs' press waits; the reader makes a real set, Guard dogs, through "New set" (CH10); show dogs' answers | CH10 closes herding dogs' card; no dry run for it goes (`["tk-show"]`); CH106 "Saved. The set Guard dogs was made in dogs." stays | The same |
| S-L, Sets, new | herding dogs' dry run goes at once, held; the reader leaves for dog's Overview; it answers already-gone | CH140 "Nothing changed. herding dogs was already deleted." shows on dog's Overview | The same (finding 41) |
| S-L1, Sets, new | show dogs' dry run held; herding dogs pressed, closed with its control, and pressed again while it waits | One dry run for herding dogs once show dogs' answers (`["tk-show","tk-herding"]`); the card lists | The same |

### Round 12's findings

- **Finding 35: resolved, on the concept page, a word's and the Sets tab.**
  - **The cases fail without the fix.** On round 12's code (R12), RS15, DS13 and SS17 each fail at both steps, as the plan (`:333`) and the three notes say. Each half of the fix is pinned on its own. Without the press's clear (B3, B2) they fail at the first step, and without `keepToast` on `dry` (K1, K2) at the second. Clearing as the dry run goes (C1) fails both.
  - **What the reader sees now.** T and T2 keep a toast shown while the press waits, on the page and on set's Elements tab, once the card's own dry run goes, and the card lists its answer. Under R12 that toast goes.
  - **A press with no dry run out is unchanged** (T0, S-T0): the toast goes at the press, while the dry run is still held, as under R12. In code, the clear moved from the first lines of `useChange`'s `send` (`useChange.js:38-40`), which ran in the same click when nothing was out, to the top of `runDry` (`useConfirmDelete.js:135`, `SetsTable.jsx:177`), also in the click. A press that waits, or that a later press or leaving then stops, now clears at the press too.
  - **"Try again" clears too, and that is right.** It goes through `runDry` (`useConfirmDelete.js:177-180`, `SetsTable.jsx:372`), so it clears as it is pressed (RT on both pages), as under R12. It is the reader acting again, and it sends a new dry run whose answer replaces the card's panel. ADR 0007 Decision 8 counts the press's dry run as a change, and ADR 0003 Amendment 2 item 5 counts "a Try again" as a new send.
  - **No path skips a clear it made before.** `dry.send` and `sendDry` are called only in the two `runDry`s (`SetsTable.jsx:182`, `useConfirmDelete.js:142`), and each starts with the clear. The delete (`del`) and a word's check (`check`, `useDeleteWord.js:42`) are untouched.
  - **The deletes' own toasts still show.** `keepToast` gates only `clear()` (`useChange.js:40`); `show` is untouched. DN8, DN9 and DN10 (CH138, CH139, and CH140 from the delete or the press's dry run), RD23, RD24 and RD25 (CH297, CH298, CH299), and ST13 (CH126) pass on both runs.
  - **Nothing else `dry` does changed.** `busy`, `sentOff` and `recheck` (`useChange.js:38-39`, `:42`, `:61-63`) don't read `keepToast`, and `send` keeps its identity, as `keepToast` is constant. RS6, a lock refusal of set's dry run sent with safety off, still reads CH340 and calls `recheck` once; H2's count is 1.
- **Finding 36: resolved for the hook.** RS16 and DS14 pass at R12, as the plan says. M3 fails each alone, at 3 and 4 dry runs in all: two new. L1 sends one at HEAD, and I3 logs two waits and one send. The Sets tab's own run check has no case (finding 40).
- **Finding 37: resolved.** SS18 fails at R12, at the send and the toast, and under B1 at the send alone. At HEAD, S-M sends nothing after the reader leaves the tab, and the toast there stays.
- **Finding 38: resolved.** `useChange.js:13-15` now names the wait. Story 7's two entries carry dated notes (`7-delete-a-node.md:73`, `7-delete-a-node.test-plan.md:128`). SetsTable's stale name now reads "as useConfirmDelete's does" (`:169`). One live comment outside the diff still credits `useChange` alone (finding 42).

### The Sets tab's mounted check

- **When it stops a press.** SetsTable unmounts while its concept page stays in two ways:
  - the reader switches tabs (SS18, S-M: dog's Overview);
  - a rename remounts the tab (`ConceptPage.jsx:115-121`, `:186`: `<Outlet key={version}>`). This one is by reading: no suite serves a rename on the Sets tab.

  Either way the card that made the press was drawn by the instance that has gone, and the new instance opens with no card. A dry run sent then would feed a card no one sees. So the check stops no press that should still go. At R12 the rename path is finding 37's: the old instance's press sends after the wait and takes away the rename's toast. The mounted check now covers it.
- **A press with no dry run out** sends at once, while the tab is there, so nothing checks it.
- **`settle`** (`SetsTable.jsx:146-159`) is unchanged.
  - A stopped press never reaches it, and it drops `null` and stale answers as before.
  - A dry run that went before the reader left is not stale, so its answer is read: already-gone shows CH140 where the reader now is (S-L, the same under R12). The hook drops that answer (finding 41).
- **Under StrictMode's second mount** the ref stays right: the effect sets `mounted.current = true` on every mount (`:130-134`), as the hook's does.

### The toast rule against the guide and ADR 0007

- **The guide.** The toast "stays until the reader presses "Close", makes another change, or leaves the page" (`product-team/guides/tapestry-explorer-design-guide.md:3200`). The press is the reader's next change, so the toast goes then. A toast that something else shows while the press waits is not undone by the press's later dry run (T, T2).
- **ADR 0007 Decision 8** (`decisions/tapestry-explorer-change/0007-delete-a-node.md:199`): "`useChange(path, { keepToast: true })` sends as `useChange` does, but does not clear the toast. The control's dry run uses it … The press's dry run and the delete clear it, as every change does."
  - `useChange`'s new paragraph (`useChange.js:17-21`) does not contradict it. The option still does only that, and a word's check still uses it.
  - The press's dry run still takes the toast away in the same click as before (T0), only through its caller.
  - Decision 8 never covered a press made while a dry run was out: at story 7 such a press sent nothing and cleared nothing (round 12's R10).
  - Its last sentence names the call, which now keeps the toast, so it no longer reads exactly (finding 42).

### The test harness

- **`ToastHand` changes no other case.** It returns `null` and only reads the context. `ToastProvider`'s value is memoised over two stable callbacks (`ToastContext.jsx:34-40`), so the hand never draws again. H12 runs round 12's three suites, without it, at HEAD's code: 27, 42 and 32 pass. With it, at HEAD, the same cases pass.
- **`list-tapestries` hides nothing.** Only SS18 reads it. Every other Sets case starts at `SETS`, and none goes to the Overview. LT fails SS18 alone, at the fake's own check.
- **The stand-in is honest on the concept page and a word's.** A real change on another tab calls `show` from the same provider (`ToastContext.jsx:34-38`). On the same page, with or without `path`, it replaces the toast, as `p.toaster.show` does.
  - On the concept page, T2 shows the card standing on set's Elements tab while it waits.
  - On a word's page, the card sits in the head above the tabs (`WordPage.jsx:103`, `:138-140`). A relationship added or removed on its Relationships tab reads only that table again, then shows its toast (`WordRelationships.jsx:308-327`), so the card stays and waits. This is by reading: the delete-node suite serves no relationship change. Round 12's finding 35 said a change on a word's page reads the word again and so closes the card first. That holds for a save of the word's fields, not for this path, so finding 35 reached a word's page more widely than round 12 said.
- **On the Sets tab the stand-in stands for no change the Explorer offers there today** (finding 39).

### The record in the diff

- **The header lines and notes say what the bites show.**
  - Each "EXPECTED NOW (review round 12, before its fix)" holds under R12 (`rename-delete-concept.test.js:187-189`, `delete-node.test.js:146-148`, `sets-change.test.js:166-168`).
  - RS16's and DS14's "fails when a press that a later one replaced still sends once the wait ends" holds under M3.
- **The plan's round 12 section (`:327-336`) holds, with two exceptions.**
  - `:331` says "none of the three suites serves a second change on the page". The Sets suite serves create-set, link-set and unlink-set (`sets-change.test.js:397`), as finding 39 sets out.
  - `:329` says "Each delete's dry-run call is made with `keepToast`". A property's is not (`ConfirmPropertyDelete.jsx:29`). It needs no wait: each card has its own call, sent as the card opens, so it still clears at the press (finding 42).
  - "the reviewer's bite that takes out `mine !== run.current` sends two" holds: two new dry runs, three and four in all (M3).
  - "With it, the round 11 section's "the Sets tab's rule" holds whole" holds for the code. The tab waits (S-M0), then sends its own, one for the last press (S-L1), and sends nothing once it has gone (SS18, S-M). One of those parts has no case (finding 40).
- **Story 7's notes say what the code does.**
  - The waiting press drops the old answer and sends its own: round 12's K0, and L1 here.
  - It takes the toast away as it is pressed (T0, T), and sends nothing once the page has gone (round 12's M; DS12).
  - DN14 counts three dry runs.
  - The ADR 0007 quote, "It sends a fresh dry run", is exact (`0007-delete-a-node.md:122`).
- **The comments say what the code does:** the hook's (`useConfirmDelete.js:33-35`, `:40`, `:127-129`), SetsTable's (`:121`, `:168-171`) and `useChange`'s (`:13-21`).
- **The new cases follow their neighbours.**
  - RS15 and RS16 follow RS13 and RS14: `assert` guards, then `wrong.push`, with `calm`s after the release.
  - DS13 and DS14 take DN14's path and its answers (`dry: [null, h, null]`), with `assert` guards, then the `wrong` list.
  - SS17 and SS18 follow SS16: the `try`, `wrong.push(…); return;` guards, and `kinds`.

### Findings

#### Blocking

None.

#### Non-blocking

39. **On the Sets tab, SS17's stand-in toast stands for no change the Explorer offers there, and the plan's reason for the stand-in is wrong for that suite** (`engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md:331`; SS17, `test/tapestry-explorer-sets-change.test.js:2368-2398`).
    - **The record.** `:331` says "none of the three suites serves a second change on the page". The Sets suite serves create-set, link-set and unlink-set (`sets-change.test.js:397`), and ST5 makes a set.
    - **Probe S-R.** Herding dogs' press waits, and the reader makes Guard dogs through "New set". CH10 closes herding dogs' card (`SetsTable.jsx:417`), so its dry run never goes (`["tk-show"]`), and CH106 stays. The same happens under R12.
    - **The tab's other changes close or replace the waiting card first too:**
      - "Change where…" (`:232`);
      - another row's press;
      - a rename remounts the tab (`ConceptPage.jsx:186`), and the mounted check stops the press.

      Nothing else drawn beside the Sets tab shows a toast.
    - **What holds.** On the concept page and a word's, the stand-in has real counterparts (The test harness, above). SS17 still pins `keepToast` on the Sets tab (K2), which keeps the rule one rule.
    - **Why it doesn't block.** The cases bite, and the code is right on every path. Only the stated reason is off.
    - **Optional:** `:331` says instead that the Sets suite serves changes on the tab, but each closes the waiting card first. SS17's toast then keeps the Sets tab under the same rule for a change that can't show today while such a press waits.
40. **Two parts of the rule have no case of their own** (`ui/src/pages/explorer/SetsTable.jsx:181`; `useConfirmDelete.js:135`, `SetsTable.jsx:177`).
    - **The Sets tab's run check after the wait.**
      - S3 takes out `mine !== run.current` and keeps the mounted check, and sets-change passes whole.
      - S-L1 then sends two dry runs for herding dogs once show dogs' answers (`["tk-show","tk-herding","tk-herding"]`). S-R sends one from the card "New set" closed.
      - HEAD sends one and none.
      - This is finding 36 on the Sets tab: RS16 and DS14 pin the hook's check only.
    - **The clear on a press with no dry run out.**
      - C2 and C2S clear only when the press waits. The nine suites and sets-change pass whole, and T0, S-T0 and RT keep the toast through the press and through "Try again".
      - The first step of RS15, DS13 and SS17 checks a press that waits. Its words, "as a press with no dry run out does", name a baseline no case checks.
      - K0R shows no older case pinned a press's clear either. This round moved that clear from `useChange` into the two callers without a case for it.
    - **Why it doesn't block.** HEAD does both (S-L1, T0, S-T0, RT), and the likelier bites (B2, B3, K1, K2) fail a case. A stray dry run changes nothing, and `settle` drops its stale answer.
    - **Optional:** a Sets case on S-L1's path that counts one dry run for herding dogs; and a case like T0 for a press with no dry run out, on each surface.
41. **On the Sets tab, a dry run that went before the reader left still shows its already-gone toast where they went; the hook drops it** (`ui/src/pages/explorer/SetsTable.jsx:146-150`). It predates the story, and `settle` is not in the diff.
    - **Probe S-L.** Herding dogs' dry run goes at once and is held, and the reader goes to dog's Overview. It then answers already-gone, and CH140, "Nothing changed. herding dogs was already deleted.", shows on the Overview. The same happens under R12.
    - **The hook's rule.** "Once the page has gone, an answer moves no one: a delete's toast still shows where the reader is…; any other answer is dropped" (`useConfirmDelete.js:35-37`, in code `:112-115`). Story 7 kept a late delete's toast because "the delete happened and the reader should learn of it". Here only a dry run went. ADR 0009 sets no rule for a late answer.
    - **Why it doesn't block.** It needs a dry run held across leaving the tab, and an already-gone answer. The graph is unchanged, and the toast is true.
    - **Optional:** `settle` returns once `!mounted.current` unless the answer is a delete's, as the hook does. The ref is there now.
42. **Three sentences outside the code still name the call as what takes the toast away** (`ui/src/pages/explorer/ToastContext.jsx:9-10`; `engineering-team/decisions/tapestry-explorer-change/0007-delete-a-node.md:199`; the plan, `:329`).
    - **`ToastContext.jsx:9-10`.** The toast goes "when the next change starts (useChange clears it)". A delete press now clears it itself (`useConfirmDelete.js:135`, `SetsTable.jsx:177`), and its dry run's `useChange` keeps it. Like finding 38's sentence, this is a live comment.
    - **ADR 0007 Decision 8.** "The press's dry run and the delete clear it, as every change does." The press still does; its call now keeps the toast. This is not a contradiction (The toast rule, above).
    - **The plan, `:329`.** "Each delete's dry-run call is made with `keepToast`": the delete hook's and the Sets tab's are, but a property's is not (`ConfirmPropertyDelete.jsx:29`).
    - **Why it doesn't block.** The behaviour is right, and `useChange`'s paragraph explains the second use.
    - **Optional:** ToastContext reads "(useChange clears it, or the control that starts it)"; a dated note under Decision 8, like story 7's; and `:329` names the delete hook's and the Sets tab's calls.

#### Harness friction

- The copy has no `.git`, so this round isn't committed from it. The session that copies the file in commits it.

### Verdict

**PASS**

- **Round 12's findings:** 35, 36, 37 and 38 are resolved.
  - **The cases bite.**
    - R12 fails RS15, DS13 and SS17 at both steps, and SS18. It passes RS16 and DS14, as the record says.
    - Each half of the toast fix fails a case alone (B2, B3, K1, K2).
    - M3 fails RS16 and DS14, and B1 fails SS18.
  - **The probes show the fixed behaviour.**
    - T and T2 keep a toast shown while a press waits.
    - S-M sends nothing after the reader leaves the Sets tab.
    - L1 and S-L1 send one new dry run.
    - A press with no dry run out, and "Try again", take the toast away in the same click as before (T0, S-T0, RT).
- **New:**
  - 39: on the Sets tab, SS17's stand-in stands for no change the Explorer offers there, and the plan's reason for it is wrong for that suite.
  - 40: the Sets tab's run check after the wait, and the clear on a press with no dry run out, have no case of their own.
  - 41, older: on the Sets tab, a dry run's already-gone answer still shows CH140 after the reader has left.
  - 42: ToastContext's comment, ADR 0007 Decision 8 and the plan's `:329` still name the call as what clears the toast.
  - None blocks. Whether to fix any of them before the PR is the owner's call.
- **The story's Status** stays Done, as the brief asked. For the owner at this gate: Amendment 2 with item 5, and deviations 1 to 4, with deviation 3 as reworded.
