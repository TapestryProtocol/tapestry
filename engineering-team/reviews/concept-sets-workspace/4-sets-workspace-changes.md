# Review: Story 4 — Changes by chooser and menu

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-21
**Diff:** `git diff origin/staging...HEAD` (HEAD 6d1362aa8), seven commits on `A12.16.e-chooser-and-menu`, 28 files, +5,797 −94:
- 7dd8123ef, 13dcd509f and 52fb70cef: the story, ADR 0004 and the epic's pointer;
- c6c6d2421: the failing tests and the test plan;
- 564aadcb0: the ADR's merge conditions with the firmware-safety epic's story 4;
- d222a2ef0: Amendment 2, the five test fixes David approved in Implementation;
- 6d1362aa8: the implementation, 18 files.

**Story:** `engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.md` · **ADR:** `engineering-team/decisions/concept-sets-workspace/0004-sets-workspace-changes.md` (with Amendment 1) · **Test plan:** `engineering-team/stories/concept-sets-workspace/4-sets-workspace-changes.test-plan.md` (with Amendment 2)

**Verdict:** PASS (round 4, 2026-12-21), with three non-blocking findings recorded as ledger rows. Round 1 gave four blocking and thirteen non-blocking findings, round 2 one blocking and six non-blocking, round 3 one blocking and four non-blocking. See "Round 4 (2026-12-21)" near the end. The story was merged with what staging gained meanwhile, and looked at on staging after #580 merged: see "After the review: the merge, and the story on staging (2026-12-22)" at the end.

## Quality gates (run by reviewer, not trusted)

On this Mac the whole-suite `npm test` writes to a live personal instance, so neither it nor any other whole-suite command was run. Instead I ran 107 suites one by one through the safe wrapper (`safe-run.sh`), with curl and docker stubbed first on PATH, a dead-port conf and dead endpoints. They were:
- every `test/tapestry-explorer-*.test.js`;
- every suite that renders through `test/helpers/jsxRender.js`;
- the operation suites of the four operations the workspace calls, and of `create-set`, `link-set`, `unlink-set`, `list-element-moves`, `list-set-links` and the list-elements lock reasons;
- catalog counts, help-matches-answers, no-task-ids, change-entry fields, the OpenAPI document, the firmware safety switch, external-cli, llms-txt, both MCP servers, and the registry check.

- [x] **107 of 107 passed: 1,767 checks, none failed, 22 skipped** (llms-txt's 16 and state-on-concept-page's 5, which need the live stack or the network, and the registry check's G2, which needs the live stack). The suites this story writes or pins:

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace-changes.test.js` (WC1–WC15) | 15 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-changes-lib.test.js` (CL1–CL17) | 17 | 0 | 0 |
  | `test/operations/graph/remove-from-concept-sections.test.js` (RS1–RS6) | 6 | 0 | 0 |
  | `test/operations/graph/move-refusals-name-concept.test.js` (MN1–MN5) | 5 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace.test.js` (story 3's, with Amendment 2) | 17 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` | 22 | 0 | 0 |
  | `test/operations/graph/remove-from-concept.test.js` | 36 | 0 | 0 |
  | `test/operations/graph/remove-from-concept-dry-run.test.js` | 12 | 0 | 0 |
  | `test/operations/graph/move-element.test.js` | 45 | 0 | 0 |
  | `test/operations/graph/list-element-moves.test.js` | 7 | 0 | 0 |
  | `test/operations/graph/list-elements-lock-reasons.test.js` | 9 | 0 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 | 0 |
  | `test/tapestry-explorer-firmware-safety-lib.test.js` (FW3 among them) | 21 | 0 | 0 |
  | `test/firmware-safety-switch.test.js` | 25 | 0 | — |
  | `test/external-cli.test.js` | 69 | 0 | 0 |
  | `test/stack-free-npm-test.test.js` (G5, the registry) | 6 | 0 | 1 |

  The new page suite ran in 18.0 s and story 3's in 21.1 s, with the scratch stack running beside them (Non-blocking 13).
- [x] **The UI builds.** The ui tree is unchanged since 6d1362aa8. `vite build` of it into a scratch folder built clean. `explorer.css` has 809 `{` and 809 `}` once comments are stripped. The built CSS holds 145 `:is(`, as at story 3's review, so the new block adds none.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [ ] `npm run test:playwright`: not run. The browser check below stands in for it.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._

## Browser check (the built UI on a scratch stack, every change against a real graph)

The story's changes write, so they were checked on a scratch stack (`scripts/scratch-stack.sh up`), never on the local instance. The slot was free when I booted it.

Setup:
- The stack ran this worktree's `src/`. The image's firmware has no file the branch lacks, so the branch's firmware (334 files, digest 7500ea2bb930) was copied over it and installed.
- Then the uniqueness rules and `lifecycle migrate --migration tapestry-keys` ran. `installed-firmware-list` was already applied.
- The UI was built into a scratch folder and served by a small proxy on 127.0.0.1. The proxy forwarded each `/api` call to the container's own loopback (`docker exec … curl http://127.0.0.1:7778`), which the control panel trusts as the local operator. It answered only `/api/auth/user-classification` itself, as the owner.
- Playwright (Chromium, headless) refused every request to any other origin.
- The fixture: a concept **pet** with Indoor (Cats below it), Dogs and Outdoor; elements Milo, Pip, Luna, Coco, Rex and Bo; and a second concept **toy**, so a take-out can leave pet without leaving every concept. Nothing else was made on the scratch graph.

**B1, each change, checked against a fresh `list-elements` read after it:**

| Change | What the page did | Fresh read |
|---|---|---|
| Add Bo to Dogs | The chooser listed Cats, Dogs, Indoor, Kittens and Outdoor (no superset, since Bo is in it). CH431: "Saved. Bo is now an element of Dogs." Focus stayed on "Add Bo to a set…". | Bo in Dogs and the superset |
| Move Coco from Indoor to Outdoor (Indoor selected) | The chooser listed the superset, Cats, Dogs, Kittens and Outdoor. CH132: "Saved. Coco moved from Indoor to Outdoor." Coco left Indoor's list, and focus went to the list's title, "Indoor". | Coco in Outdoor |
| Take Rex out of Dogs | It went at once. Its toast, and focus on the name "Rex", since Outdoor is now Rex's last set of pet and shows no ×. | Rex in Outdoor |
| Take Pip out of Indoor | The card (CH426–CH430) named Cats, the concept pet, and Pip's value in `description`. Focus was on its title, the card had a hairline edge and no red, and it was 822 px wide at 1440. "Take Pip out of Indoor" sent it, with its toast. | Pip in no set of pet |
| Take Milo out of Cats, after Milo left toy behind the page's back | The dry run answered 409 `last-concept`. The panel showed "Milo is still an element of Cats", then CH437 and "Open Milo", with focus on its title. | unchanged: Milo in Cats |
| New set under Indoor selected | "Put it directly in" started at Indoor. The toast read "Saved. The set Kittens was made in Indoor." with "Open Kittens". Kittens was selected alone (`?select=` its key), and the title read "Kittens". Focus fell to the page's body (Non-blocking 2). | Kittens inside Indoor |

**B2, firmware's locks, on nostr relay:**
- **Safety on.** No firmware tag had a × (9 tags). The lock line read CH451's first form with 9, then "Open firmware safety", then its second sentence. Pointing at a locked tag's name opened the hint, with CH450's firmware sentence. Leaving it closed the hint, focus opened it, and Esc closed it. The name's `aria-describedby` held the same sentence. "Open firmware safety" opened the account menu with focus on the switch.
- **Safety off** (through the switch and its confirm, CH323–CH326, on the scratch instance only). The lock line kept only its second sentence, and every firmware tag showed its ×. wot.grapevine.network out of "safe mode relays" went at once, with its toast. A fresh read confirmed it.
- **Safety on again.** The line counted 7: the 9, less the tag taken out and the one that became that element's last set. No firmware tag had a ×.

**B3, word:** the line CH452 (its first form) stood over the cards. No ×, no "Add to a set…" or "Move out of…", no "New set", and no lock line.

**B4, the widths** (1440, 1023 and 760 px, height 1000):
- No sideways scroll at any width, with a chooser or a panel open too.
- Under 1024 px every row's controls fell under its tags, at its left edge. The chooser was 480 px wide, and the card and the panel 448 px.
- At 1440 the chooser was 400 px, at the row's right end, under the row's buttons.
- Under 1024 px a row's two buttons stand one under the other (Non-blocking 10).

**B5, Light and Dark:**

| | Light | Dark |
|---|---|---|
| The card | `rgb(255, 255, 255)`, edge `rgb(214, 217, 219)`, no red | `rgb(21, 28, 41)`, edge `rgb(42, 52, 65)`, no red |
| The card's filled button | `rgb(114, 55, 255)`, white text | the same |
| The panel | `rgb(254, 242, 242)`, edge `rgb(254, 202, 202)`, ChangeFailure's tone | `rgba(239, 68, 68, 0.1)`, edge `rgba(239, 68, 68, 0.25)` |
| The hint | the card's surface and text | the card's surface and text |
| The focus outline | 2 px solid `rgb(114, 55, 255)` | 2 px solid `rgb(167, 139, 250)` |

**B6, the keyboard:**
- **Tab through Luna's row:** the name, then "Select Indoor", then the ×, then "Add to a set…", then "Move out of Indoor…", then "Preview", then the next row's name.
- **Enter** opened the add chooser, Tab went into its filter, and Esc closed it with focus back on its button. **Space** did the same for the move chooser.
- **Enter on the ×** opened the card with focus on its title. Esc closed it with focus on the ×. **Space** opened it too.
- **A keyboard add:** Enter, Tab, "Out", Tab to Outdoor, then Enter. It saved with its toast, and focus came back to "Add Luna to a set…".

**Seen, not this story's:** the shared chooser (`Chooser.jsx`, ChooserFrame) leaves focus on its button when it opens. So Esc pressed straight after opening does nothing, and it closes the card only once focus is inside (`Chooser.jsx:36-37`). Every floating chooser in the Explorer does this, and the story's own Esc check passes once focus is in the card.

B7, on staging after the merge, remains.

## Independent check

Before this review was written, a read-only Reviewer subagent that had not written the code audited the same diff. It was given the paths and no conclusions. It reported 4 blocking and 10 non-blocking findings.

I checked each one against the source. I also checked its B1 and B3 in the browser, with the same stack and proxy:
- **New set during another change (Blocking 1).** With the form open and "Racing" typed, I chose Outdoor for Bo. While the row read "Adding Bo to Outdoor…" and three × read `aria-disabled="true"`, "Make the set" stayed enabled, with no `disabled` and no `aria-disabled`. Pressed, `create-set` went out 280 ms after `add-to-concept`. Only the new set's toast showed, and focus fell to the page's body.
- **The form in the tree card's foot (Blocking 3).** At 1440×1000, with "Put it directly in" open, none of its six rows was visible: the card cut all of them. At 1440×800, "Make the set" fell 39 px below the card's clipped bottom and couldn't be reached. With the form open, the outline shrank to one cut line at 1440.

All four blocking findings stand. Its N1 to N8 and N10 stand as it described them. N9 is plausible but rare, and I keep it as an observation. Two more findings come from my browser runs (Non-blocking 9 and 10).

## Spec adherence

| AC | Tests | Browser | Result |
|---|---|---|---|
| AC1 Controls only where a change can work | WC1, WC2; CL1, CL3, CL4, CL5, CL14 | B1, B3 | met |
| AC2 "Add to a set…" adds at once, and reads back | WC3, WC4; CL2, CL3, CL11, CL14 | B1, B6 | met. WC3 checks the busy state only while the add is sent (Non-blocking 12) |
| AC3 "Move out of {set}…" moves at once | WC1, WC4, WC5; CL4, CL7, CL11 | B1 | met |
| AC4 The × asks first only when more would go | WC6, WC7; CL5, CL8–CL11; RS1–RS6 | B1 | met |
| AC5 "New set" where the reader is looking | WC8 | B1 | **not met**: the form sends during another change (Blocking 1), and its parent chooser and button are cut off (Blocking 3) |
| AC6 Each refusal in plain words | WC9, WC10; CL12; MN1–MN5 | B1 | **not met**: a move refused `author-claim` names no author, and WC9 fakes the field (Blocking 2) |
| AC7 A locked membership shows no control, and says why | WC9, WC11, WC12; CL5, CL6, CL12, CL13 | B2 | met |
| AC8 Keyboard, narrow widths, approved words | WC13, WC14; CW1, CM1 | B4, B6 | **not met**: the lock line's "Open firmware safety" comes before the bar's tags in the tab order (Blocking 4) |

No criterion is silently dropped. Nothing beyond the story was added, save NewSetForm's `onSending` (ADR adherence, below).

## ADR adherence

- [x] **The files match the implementation notes**, with the operation changes of Decision 2 and Amendment 1 (`sections` and `other`), the catalog row and SKILL.md's line, and the words block CH420–CH452. The merge conditions with the firmware-safety epic's story 4 hold for now: its PR is still open, staging gained only an unrelated search fix, and the words file holds no duplicate id.
- [x] **The Implementer's flags:**
  - *NewSetForm's `onSending`:* it is beyond Decision 9's `start` and `onDone`. It is how the form's call becomes the workspace's change, and that wiring is incomplete (Blocking 1).
  - *The panel takes focus one render later:* this works under React and under jsxRender alike. It is only needed because jsxRender runs a parent's effects before its child's (Harness friction 1).
  - *CH340 through `explorerSafety.lockFollow`:* it keeps FW3's rule that the safety module owns those words.
  - *A chooser opens under its row, at the right end, on wide screens:* the row's buttons stand at that end, so the card sits under them. It is 400 px, as the chooser's own width.
  - *The empty break element below 1024 px:* it does put the controls under the tags (B4).
  - *"New set" waits for the first elements page:* it follows Decision 9's condition on `addRefused`.
- [ ] **Missing:** the ledger row the Consequences promise, for merging the two copies of the hint's placement rule (Non-blocking 8).
- [x] Layering holds: the rules are pure functions in `explorerSetsWorkspace.js`, and the hooks own the calls. No new dependency.

## Concept-graph integrity

- [x] No concept's definition changes, so no firmware reinstall is owed. The two operation changes add answer fields, with the catalog row and the operations' result schemas (RS5, MN5).
- [x] Handles: the workspace addresses nodes by tapestryKey, as story 3 does.

## Things tests can't catch

- [x] No secrets. The only `console.log`s are the two new suites' runners, the repo's pattern. No commented-out code.
- [ ] **Error paths:** a move's `author-claim` panel (Blocking 2), a `not-in-from` panel that goes with focus (Non-blocking 1), and a busy state that can stick (Non-blocking 3).
- [ ] **Concurrency:** New set breaks Decision 4's one change at a time (Blocking 1). An open chooser stays open through another change (Non-blocking 9).
- [x] **Security:** every input goes through the operations' own checks, and names are drawn as text. Non-blocking 7 is a look issue, not an injection.

## House rules check

- [x] The Concept Graph API's authority is kept. No new lint, typecheck or build tooling. No SBA pubkey literal.

## Product-guide adherence

- [x] **Every string is the words file's:** CW1 and CM1, and every toast, panel, hint and line seen in the browser.
- [ ] **The list card's order and tab order:** the lock line before the bar (Blocking 4).
- [ ] **The narrow row:** the two buttons stack where the drawing keeps them on one line (Non-blocking 10).
- [ ] **The tree card's foot:** the form is cut off (Blocking 3).

## Findings

### Blocking

1. **ui/src/pages/explorer/SetsWorkspace.jsx:264-275, useWorkspaceChange.js:198-217.** "Make the set" sends while another change is out, and two read-backs cross. The fault is in three places:
   - The form gets no busy state, so its submit stays live (NewSetForm.jsx:86-92).
   - `formSending(true)` returns early when another change is busy, but it can't stop the form's call.
   - `madeSet` then puts `new-set` over the change in flight.

   Reproduced in the browser (Independent check). Decision 4 makes every change control ignore presses while a change goes, and Departure 2 counts "New set" and the form's call as that change.

   **Asked change:**
   - While `change.busy`, the form's submit takes `aria-disabled="true"` and ignores presses, as every other change control does.
   - `madeSet` refuses while another change is out.
   - A WC8 case: the form open while an add reads back.
2. **src/operations/catalog/graph/move-element.js:304; ui/src/pages/explorer/useWorkspaceChange.js:42, 81-83.** A move refused `author-claim` shows CH439 with no author: "'s letter puts Coco in Indoor, …". The cause:
   - `move-element` throws the refusal with only `{ input: 'node' }`. `remove-from-concept` carries `author` (remove-from-concept.js:156).
   - `refuse()` passes no `author` in ctx, and `elementOf` drops the element's author, so `refusalPanel` falls back to `''` (explorerSetsWorkspace.js:607).
   - WC9's move case fakes `author` in the refusal, a field the operation never sends, so the suite passes.

   **Asked change:**
   - Keep the element's `author` in `elementOf` (list-elements gives it), and pass it as `ctx.author` in `refuse()`, which `refusalPanel` already reads. An author claim is the node's own letter, so its author is the node's. This stays inside the ADR, with no wire change.
   - To the Tester: WC9's move `author-claim` case without the faked field, so it holds the real answer's shape.
3. **ui/src/pages/explorer/explorer.css:3582; SetsWorkspace.jsx:262-285.** The New set form is cut off by the tree card.
   - `.explorer-set-card` hides its overflow at every width. The new block lifts that only for the list card under 1024 px.
   - The form sits in the card's foot, so at 1440×1000 none of "Put it directly in"'s rows show. At 1440×800 "Make the set" can't be reached.
   - While the form is open, the outline shrinks to one cut line.

   AC5 and AC8. Reproduced in the browser (Independent check).

   **Asked change:**
   - Make the whole form and its parent chooser reachable at 1440×800, 1440×1000 and 760 px. For instance, let the form scroll in the tree's scroll box, or draw the parent chooser inline (`ChooserShell`'s `inline`).
   - Check those three sizes in the browser.
4. **ui/src/pages/explorer/SetsList.jsx:268-289.** The lock line comes before the bar of selected sets. The guide orders the list card as head, then the bar, then the lock line, then the filter ("The list card", items 2 and 3). Its tab order puts the bar's tags and "Clear" before "Open firmware safety" ("Keyboard, focus, narrow width, Light and Dark"). AC8.

   **Asked change:**
   - Move the lock-line block after the bar.
   - Extend WC11 to check that order with two sets selected.

### Non-blocking

1. **useWorkspaceChange.js:92, 190-194.** After `not-in-from` the reads come back without the element, since it has left the selected set. `keepIn` then drops the panel, as Decision 7 says, but focus was on the panel's title and falls to the body, so CH442 is barely seen. Optional improvement: move focus to the list's title when `keepIn` drops a panel or card that holds it. Ask the Architect whether this panel should stay.
2. **SetsWorkspace.jsx:200-207.** Focus falls to the body after New set makes a set, as seen in B1 and in the race run. Optional improvement: focus "New set", as the Sets table does (SetsTable.jsx:243), or the new set's row in the tree.
3. **NewSetForm.jsx (the `onSending` effect).** If "Hide the sets" folds the tree while the form's `create-set` is out and it is refused, `onSending(false)` never runs. Every change control then stays `aria-disabled` until the page reloads. Optional improvement: call `onSending(false)` when the form unmounts.
4. **useWorkspaceChange.js:88, 174-181.** `moveRefused` calls `refuse()` without `begin()`. If a panel already stands on that row, React keeps the same title element, and `refuse()` has nulled the object ref, so focus stays on the move button. Optional improvement: don't null the ref in `refuse()`, or key the panel.
5. **SetsList.jsx (the CH422 line).** The `role="status"` region mounts with its text already in it, and many screen readers stay silent then. Optional improvement: fill it a render later, as story 3's status lines are.
6. **useWorkspaceChange.js:219-222.** When the safety switch moves, `gone` empties at once, but the reads come back later. So a × hidden after a firmware refusal shows, and can be pressed, until the refresh lands. Optional improvement: empty `gone` once `refreshAll` settles.
7. **TakeOutCard.jsx:18-25, 46; useWorkspaceChange.js:111.** The card's rows and the toast pass filled names through `markRuns`, so a name holding `**` or a backtick loses those characters, and part of it turns bold or mono. Story 3 keeps names as written (WP9, CL6). Optional improvement: mark only the template's own marks.
8. **ADR 0004, Consequences (lines 290 and 353).** The ledger row for merging the two copies of the hint's placement rule (`SetOutline.jsx` and `useTagHint.js`) is not in the diff. Optional improvement: add `ledger/<id>.md` with this story's changes.
9. **Seen in B4: an open chooser stays open when another change or the card starts.** The chooser closes on its own `disabled` (Chooser.jsx:67), but the workspace passes `off` as `aria-disabled`. Under 1024 px an open add chooser covered the take-out card the × had opened beneath it, and its rows still take presses that do nothing. Optional improvement: close an open chooser in the workspace when a change or a card starts.
10. **Seen in B4: under 1024 px a row's two buttons stand one under the other.** The Explorer-wide narrow rule `.explorer .explorer-chooser-wrap { width: 100% }` (explorer.css:2933, for change forms) reaches the row's choosers. The drawing keeps them on one line (SetsWorkspace.dc.html:95, 140). AC8's own checks pass. Optional improvement: give `.explorer-set-list-controls .explorer-chooser-wrap` its own width under 1024 px.
11. **Uncertain: "Add to a set…" shows for an element that `add-to-concept` refuses itself** (`tag-node`, `made-elsewhere`; add-to-concept.js:104). Decision 1 doesn't weigh them, and such elements are rare in a concept's own sets. Optional improvement: ask the Architect whether Decision 1 should.
12. **Test gaps.**
    - WC3 checks CH422 and `aria-disabled` while the add is sent, not through the read-back (Departure 3).
    - No test covers a chooser still open when another change starts.
    - A confirm card dropped without a word when another change starts is untested, and the ADR is unclear on it.
13. **Suite time.** The new page suite took 18.0 s and story 3's 21.1 s locally, with the scratch stack running. In story 3's review the latter took 14 s. Both are far under the CI harness limit (it fell at 52 s locally), but near the ~20 s a run should keep.

### Harness friction

1. **`test/helpers/jsxRender.js` runs a parent's effects before its child's, the reverse of React.** Effects are pushed in render order and run first in, first out (`:137`, `:300-301`). A chooser that closes on the same answer that opens a panel therefore put focus back on its button after the panel's title took it, and WC9 failed. Phase 4 had to defer the panel's focus by a render (useWorkspaceChange.js:224-231). Recorded as OPEN.md row `2026-12-22-jsxrender-runs-parent-effects-first`.

## Verdict

**CHANGES_REQUESTED**

Kick back to `/implement-feature` with Blocking 1 to 4. Blocking 2 also has a test change, which goes to the Tester. The non-blocking findings are optional. Blocking 1 and 3 change the same form, so Non-blocking 2 and 3 can go with them. After the fixes, round 2 re-runs B1 (New set under a selected set, and during an add) and B4 (the form at 1440×800 and 760) on a scratch stack.

## Round 2 (2026-12-21)

**Diff:** `git diff d30ca7d78..f71ef5913`, two commits on `A12.16.e-chooser-and-menu`, 14 files, +610 −102:
- 4b09452bb: the tests for round 1's asks, and the test plan's section for them. It touches only `test/` and the test plan;
- f71ef5913: the fixes, in ten files under `src/` and `ui/`, plus the ledger row for non-blocking 8 and the test plan's after-fixes results. It touches no test.

David chose "Fix findings first". Non-blocking 11 stays a question for the Architect, and 13 an observation.

### Gates (round 2)

- **107 of 107 suites passed: 1,775 checks, none failed, 22 skipped.** That's the same list and wrapper as round 1, at HEAD f71ef5913, with a clean tree and no `ui/node_modules` linked. I ran it after the implementer's own run. The 22 skipped are the same as round 1's.

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace-changes.test.js` (WC1–WC22) | 22 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-changes-lib.test.js` (CL15 added) | 18 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace.test.js` (story 3) | 17 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-lib.test.js` (story 3) | 22 | 0 | 0 |
  | `test/stack-free-npm-test.test.js` | 6 | 0 | 1 (G2, as before) |

- **Timing, run alone:** the page suite took 24.8 s and story 3's 24.3 s. See non-blocking 6.
- **The UI builds** at f71ef5913. The built CSS balances (4,285 `{` and `}`) and still holds 145 `:is(`. The two new rules are there: `.explorer-set-forming` and the row choosers' `width: auto`. The build's content-hashed asset names equal those of the build the browser checks below used.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 2)

I booted a fresh scratch stack with the same setup, fixture and proxy as round 1, and took it down afterwards. The slot was free. These rerun B1 and B4, as round 1's verdict planned. No page error; the console's only errors are `/api/user-prefs` answering 401 (a loopback call has no session) and the 409 of the last-concept refusal the B4 run asks for.

| Check | Result |
|---|---|
| B1, "Make the set" during an add | With "Racing two" typed, I added Bo to Dogs, and the browser held each elements read 4 s. The row read "Adding Bo to Dogs…", and "Make the set Racing two" had `aria-disabled="true"` and no `disabled`. A forced mouse press and Enter in the name box sent nothing; only `add-to-concept` went. Once the add was in, `aria-disabled` was gone, and one press sent `create-set` once. The new set was selected alone, the form closed, and focus was on "New set" |
| B3's form, at 1440×800, 1440×1000 and 760×1000 | The tree card takes `.explorer-set-forming`, with `overflow: visible`. It is 863, 863 and 843 px high, so at 1440×800 the page scrolls (Blocking 1 below). The outline keeps a box of 270, 270 and 250 px (at most 352). Each of the form's four inputs and buttons, and each of the parent chooser's five rows, stands whole and takes a press at its centre. Nothing scrolls sideways |
| Non-blocking 10, at 1023 and 760 px | Each row's "Add to a set…" (134 px) and "Move out of Indoor…" (184 px) share one top. Nothing scrolls sideways |
| B4 at 1440, 1023 and 760 px | Under 1024 px every row's controls fall under its tags. The add chooser is 400, 480 and 480 px wide, the take-out card 822, 448 and 448, and the last-concept panel 822, 448 and 448. Nothing scrolls sideways, with the chooser, the card or the panel open |
| The panel's sentence as runs | The last-concept panel reads CH437 whole, with "Coco" and "Outdoor" as written |

Not rechecked in the browser:
- **Blocking 4's order.** A live lock line needs two selected sets that share a firmware-locked element. WC19 pins the order, and so does the code: the bar is at `SetsList.jsx:273`, the lock line at `:288`, the filter at `:298`.
- **Blocking 2's author.** It needs an element whose letter another key signed. WC9 pins it with the operation's own answer shape.
- **Non-blocking 5 and 9.** WC20 pins them.

### Independent check (round 2)

A read-only Reviewer subagent that hadn't written the code audited the round's diff. It was given the paths and round 1's report, and none of my findings. It ran 14 suites one at a time through the safe wrapper, all passing. It also ran HEAD's two test files against round 1's code (d30ca7d78) in a scratch copy: only CL15 failed in the lib suite, and in the page suite exactly WC9 and WC16–WC22 failed, each for the reason it names. So the new cases pin the fixes.

It found nothing blocking. Its six points are the findings below, and I checked each against the source. I make its ADR point blocking. The layout part of that point is a change to the approved design, and the browser shows the card past the window's height.

### Round 1's findings

| Finding | Round 2 | Evidence |
|---|---|---|
| B1 "Make the set" sends during another change | fixed | `held` (`ChangeForm.jsx:57`, `:62`), passed while another change goes (`SetsWorkspace.jsx`, NewSetForm's `held`); `madeSet` no longer takes over a change in flight (`useWorkspaceChange.js:231-235`). WC16; browser. Round 1 asked `madeSet` to refuse; it selects the set instead: non-blocking 3 |
| B2 CH439 with no author after a move | fixed | `elementOf` keeps the author (`useWorkspaceChange.js:48`), and `refuse()` passes it as `ctx.author`. An author claim is the node's own letter (`_memberships.js:614`), so the element's author is right. WC9 now answers with move-element's own shape |
| B3 the form cut off by the tree card | fixed in the browser, by a layout the ADR and guide don't have | `explorer.css:3911-3918`, `SetsWorkspace.jsx:253`; WC18; browser. Blocking 1 below |
| B4 the lock line before the bar | fixed | `SetsList.jsx:273`, `:288`; WC19. The CSS comment is stale: non-blocking 2 |
| N1 focus to the body after not-in-from | fixed | `keepIn` moves focus to the list's title (`useWorkspaceChange.js:205-213`, `:257-259`); WC17. Non-blocking 4 notes what the browser takes |
| N2 focus after New set | fixed | `setFocusNew(true)` in `made`'s callback (`SetsWorkspace.jsx:206`); WC16; browser |
| N3 the fold during create-set | fixed | NewSetForm's unmount calls `onSending(false)`; WC16's fold case |
| N4 a second panel on a row | fixed | `refuse()` no longer nulls the ref; the harness now sets object refs as React does; WC17 |
| N5 CH422 mounts with its words | fixed | `ChangingLine` (`SetsList.jsx`) stands empty for one render; WC20 |
| N6 `gone` empties before the reads | fixed | It empties once `refreshAll` settles (`useWorkspaceChange.js:244-246`); WC21. Decision 8's text no longer matches: Blocking 1 |
| N7 names through `markRuns` | partly fixed | `runsOf` (`explorerSetsWorkspace.js:352-374`) gives runs to the card, its values line, the toast, the panel's sentence and both choosers' captions; WC22, CL15; nothing imports `markRuns` now. The panel's title still drops `**`: non-blocking 1 |
| N8 the ledger row | fixed | `ledger/2026-12-21-sets-hint-placement-two-copies.md`; its lines (`SetOutline.jsx:94`, `useTagHint.js:53`) and cases (WP10, WC11) are right |
| N9 an open chooser outlives a change | fixed | `announceFloatingOpen('sets-workspace-change')` in `begin` and `formSending` (`useWorkspaceChange.js:86`, `:221`); WC20. No decision records it: Blocking 1 |
| N10 a row's two buttons stack under 1024 px | fixed | `explorer.css`, the narrow block's `.explorer-set-list-controls .explorer-chooser-wrap`; WC18; browser |
| N11 an add refused by `tag-node` or `made-elsewhere` | open, as David chose | it lives only in the test plan: non-blocking 5 |
| N12 test gaps | fixed | WC20 |
| N13 suite time | open, as an observation | non-blocking 6 |

Callers of the changed results: only `SetsList`, `TakeOutCard`, `useWorkspaceChange` and the two choosers call `takeOutRows`, `valuesLine`, `changeToast` and `refusalPanel`. No other ChangeForm caller passes `held`, and the Table view's NewSetForm (`SetsTable.jsx:424`) passes neither `held` nor `onSending`. The open firmware-safety branch for its story 4 touches none of this round's files.

### Findings (round 2)

#### Blocking

1. **ADR 0004 records none of the round's design changes, and one of them departs from the approved layout.**
   - **The layout.** While the form of a new set is open, the tree card grows past the window's height and the page scrolls (`explorer.css:3911-3918`, `SetsWorkspace.jsx:253`). At 1440×800 the card is 863 px high. The guide keeps each card at the window's height under the tabs, each scrolling in its own box ("A concept's sets workspace (A12.16)", line 2066), and so does ADR 0003 Decision 10 (`0003-sets-workspace-tree-view.md:240`). Round 1's Blocking 3 offered two ways inside the card: the form scrolling in the tree's box, or the chooser drawn inline. The fix takes a third, which changes what David approved.
   - **`gone`.** It now empties once the reads settle (`useWorkspaceChange.js:244-246`). Decision 8 gives the call as `gone.clear(); refreshAll(...)` (ADR `:248`), and Decision 7 says `gone` empties when the switch moves (`:229`).
   - **Choosers.** A change starting now closes every open chooser and floating panel (`useWorkspaceChange.js:86`, `:221`). No decision says so.
   - **`ChangeForm.jsx`.** This shared file, used by eleven forms, gains `held`. The Consequences file list (`:296-303`) doesn't name it.
   - **`madeSet`.** It gains a path for when another change is out (`useWorkspaceChange.js:231-235`).

   **Asked change:**
   - Write an Amendment 2 to ADR 0004 recording these five, for David to ratify at the next gate, as with Amendment 1.
   - For the layout, David picks one: keep the growing card as an exception to Decision 10, or one of round 1's two ways that keep the card at the window's height.
   - If he keeps it, the guide's line 2066 needs the same exception from the design side; engineering doesn't write into `product-team/`.

#### Non-blocking

1. **`src/lib/explorerSetsWorkspace.js:637` and `ChangeFailure.jsx:115`: the panel's title still drops a name's `**`.**
   - `refusalPanel` builds `title` with `fill`. `SetsList.jsx:133` passes it as a string, which ChangeFailure draws through `boldWords`.
   - For an element named `Kit**ten`, a refused add titles its panel "Kitten is not added to Cats", with "ten is not added to Cats" in bold. WC22 checks only the sentence.
   - Optional: give the title as runs (`runsOf` of CH436 or CH134), which ChangeFailure already draws, and add a WC22 check of it.
2. **`explorer.css:3843`: the comment still puts the lock line "before the bar and the filter".** Optional: "under CH413 and the bar, before the filter".
3. **`useWorkspaceChange.js:231-235`: `madeSet`'s new path selects the new set without reading the sets and links.**
   - Under 1024 px, press "Make the set Tabby", then fold the tree before the answer. The unmount frees the busy state.
   - While create-set is out, add Milo to a set. When create-set answers, `madeSet` only calls `go()`, and the add reads back sets and elements, not links (`:115`).
   - If the add's sets read began before the set was made, the index lacks the new key. The selection then settles back to the superset, and the address is rewritten (`SetsWorkspace.jsx:124`, `:170-171`). Even if the key is there, `places` stays stale, so the new set has no controls until the links are read again.
   - Optional: on that path, refresh sets, elements and links, then `go()`, without taking over the change. Add a WC16 case for it.
4. **`useWorkspaceChange.js:50-55`: in a browser, `keepIn`'s focus move rests on focus being on the page's body.**
   - `keepIn` runs in an effect after the commit that removed the row (`SetsWorkspace.jsx:147-150`). By then the panel is gone and focus has fallen to the body, so the `closest('.explorer-set-list-under')` branch fires only in the harness.
   - That gives the right result here. But in Safari, where a click doesn't focus a button, selecting another set while a panel stands also moves focus to the list's title.
   - Optional: note focus inside the row's under part before the panel goes, or keep this and say so in the comment.
5. **Non-blocking 11 lives only in the test plan** (`4-sets-workspace-changes.test-plan.md:209`). Optional: a ledger row, so the Architect's question has a home after the story closes.
6. **Suite time.** Run alone, the page suite took 24.8 s (18.0 s in round 1, with seven cases fewer) and story 3's took 24.3 s (21.1 s, unchanged this round, so part of this is the machine).
   - Both are over the ~20 s a run should keep, and far under where CI's harness limit fell (52 s locally).
   - No ask; the gate runner has no per-suite timeout.

`runsOf` repeats `explorerChange.fillRuns` (`explorerChange.js:847-870`). It differs in taking runs for a slot, which it needs for "a, b and c". The ADR keeps `explorerChange.js` untouched, so this is fine. No finding.

#### Harness friction

1. None new. The jsxRender row from round 1 stays open, and non-blocking 4 is one more case of the harness taking a branch a browser doesn't.

### Verdict (round 2)

**CHANGES_REQUESTED**

The four blocking findings and non-blocking 1–10 and 12 are fixed. Non-blocking 7 is partly fixed: the panel's title is left. The browser shows the fixes on a real graph:
- "Make the set" is held during an add;
- the form and its chooser are whole at three sizes;
- the row's buttons share one line;
- B4's widths hold.

All 107 suites pass. One blocking finding remains: Amendment 2 to ADR 0004. It records the round's five design changes, and David chooses the form's layout. Non-blocking 1–5 are optional, and 6 is an observation.

## Round 3 (2026-12-21)

**Diff:** `git diff bdd6eafd5..0e3de3230`, two commits on `A12.16.e-chooser-and-menu`, 10 files, +207 −26:
- a6ffebbd2: the tests for round 2's asks and the test plan's section for them. It touches only `test/` and the test plan;
- 0e3de3230: the fixes in four files under `src/` and `ui/`, ADR 0004's Amendment 2, two ledger rows and the test plan's after-fixes results. It touches no test.

Since then:
- cfe773679 merges staging (47d5e4a44, the firmware-safety epic's story 4) into the branch, with no conflict. This round reviews that merged tree, as it will ship.
- ca23ff857 records in Amendment 2's heading that David ratified its first five changes, as the session coordinating the epic relayed on 2026-12-21. The sixth, on focus, wasn't among what he was shown.

David chose "Fix findings first" at round 2, and kept the growing card.

### The merge (the checks for whichever story lands second, ADR 0004 Consequences)

Both sides changed five files. Git merged them without conflict, so I checked each:
1. **`src/lib/explorerWords.js`** holds CH354–CH358 and CH420–CH452 (less CH432, which is story f's). No CH id is defined twice there (350 ids) or in the words file (380 rows). CH359 is defined on neither side; A12.15.d's words end at CH358.
2. **`docs/GRAPH_OPERATIONS_CATALOG.md`, `clients/cli/skill/SKILL.md` and `test/registry.js`.** Every line either side added since the merge base is in the merged file. `test/operations/catalog-counts.test.js` passes (15 of 15) with staging's 111 operations.
3. **`remove-from-concept`'s result schema** still has `sections` in `required`.
4. **`ui/src/pages/explorer/explorer.css`.** The merged build's CSS balances (4,358 `{` and `}`), as do staging's alone (4,335) and the branch's before the merge (4,285). All three hold 145 `:is(`, so the merge nested nothing. The merge adds exactly the branch's 23 braces to staging's.

### Gates (round 3)

- **120 of 120 suites passed: 2,084 checks, none failed, 21 skipped.** That's round 2's 107 suites, plus the 13 others the firmware-safety story touched, plus `test/openapi-coverage.test.js`. They ran at HEAD cfe773679, through the safe wrapper, with no `ui/node_modules` linked.
- **`test/operations.test.js`'s own cases**, with the discovered suites run separately as the gate does: 51 passed, none failed.
- **`test/stack-free-npm-test.test.js`:** 6 passed, 1 skipped (G2, as before).

  | Suite | Passed | Failed | Skipped |
  |---|---|---|---|
  | `test/tapestry-explorer-sets-workspace-changes.test.js` (WC1–WC22) | 22 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace-changes-lib.test.js` (CL16 added) | 19 | 0 | 0 |
  | `test/tapestry-explorer-sets-workspace.test.js` and `-lib` (story 3) | 17, 22 | 0 | 0 |
  | `test/operations/graph/remove-from-concept-dry-run.test.js` and `-sections` | 12, 6 | 0 | 0 |
  | `test/openapi-document.test.js` and `test/openapi-coverage.test.js` | 10, 13 | 0 | 0 |
  | The firmware-safety story's: `tapestry-explorer-restore-firmware`, `tapestry-explorer-firmware-restore-lib`, `operations/lifecycle/firmware-edits`, `firmware-edits-read`, `operations/graph/firmware-safety-locks` | 17, 15, 22, 12, 61 | 0 | 0 |

- **The UI builds** at cfe773679 (the CSS checks are in the merge section above).
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 3)

The implementer's check is in the test plan ("After review round 2's fixes"): the panel's title at 1440 and 760 px, and B1 again. It ran on 0e3de3230's build, before the merge. I didn't rerun it this round.

Round 4 should rerun it on the merged build: B1, B3's form at three sizes and B4's widths, now beside staging's CSS, including the new `explorer-graphical.css`.

### Independent check (round 3)

A read-only subagent that hadn't written the code audited the round's diff. It got the paths and round 2's report, and none of my findings. It ran nothing. It traced the new cases against the old code: CL16, WC22's title check and WC17's new case each fail there for their finding's reason, and WC16's new case does too (the old code reads nothing after create-set answers, and only `madeSet` reads links).

It made the ADR's focus bullet blocking, and so do I (Blocking 1 below). I checked each of its other points against the source; they are non-blocking 1–4 below.

### Round 2's findings

| Finding | Round 3 | Evidence |
|---|---|---|
| B1 ADR 0004 records none of round 1's design changes | fixed, but one new statement is wrong | Amendment 2 (ADR `:281-297`) records the five: the growing card, `gone`, the choosers, `held` and `madeSet`'s path. David ratified those five (ca23ff857). Its sixth bullet, on focus, doesn't match the code: Blocking 1 |
| N1 the panel's title drops `**` | fixed | `refusalPanel` gives `titleRuns` from every return, through `panel()` (`explorerSetsWorkspace.js:637-688`). `SetsList.jsx:133` passes it, and `ChangeFailure.jsx:115` draws an array as runs. WC22, CL16 |
| N2 the stale CSS comment | fixed | `explorer.css:3843` |
| N3 `madeSet` selects without reading | fixed | `useWorkspaceChange.js:238-242` reads sets, elements and links, then selects. A later quiet refresh replaces an earlier one, and the earlier waiter settles on the later run (`useWorkspaceReads.js:72-75`), so the add's own read-back can't land over newer data. WC16. A waiting card: non-blocking 1 |
| N4 `keepIn`'s focus rule in a browser | fixed in the code | Focus is read as each render is drawn (`useWorkspaceChange.js:74-75`) and again in `keepIn` (`:215`). In Safari, where a click leaves focus on the body, nothing moves. In Chrome, focus stays on the tree's button, so nothing moves. With focus taken by the commit, focus goes to the list's title. WC17's new case. The ADR's wording: Blocking 1 |
| N5 non-blocking 11 lives only in the test plan | fixed | `ledger/2026-12-21-sets-add-offered-for-refused-elements.md` |
| N6 suite time | an observation | not measured this round |

The guide's matching exception waits in `ledger/2026-12-21-sets-guide-forming-card-exception.md`, with a proposed wording David hasn't approved. Round 2 cited the guide's card-height sentence as line 2066. It is line 4035, in the subsection that starts at line 4010.

### Findings (round 3)

#### Blocking

1. **Amendment 2's sixth bullet (ADR `:297`) says something narrower than the code does.**
   - The ADR says focus moves to the list's title only if it was "inside what stands under the row" as the read was drawn.
   - The code moves it whenever a panel or card goes and the commit took focus off an element (`useWorkspaceChange.js:74-75`, `:215`). That element may be under the row, or one of the row's own controls, its name or a tag's ×. The hook's comment says this correctly (`:27-30`).
   - WC17's first case may pass only through that wider rule. The chooser puts focus back on the row's Move button. The refusal's reread can drop the row before the panel's title takes focus, which happens one render later (`useWorkspaceChange.js:258-262`). Yet the case's message says "the panel held focus as it went".
   - The code's rule is the better one: without it, focus left on the row's own button would fall to the body.
   - **Asked change:**
     - Reword `:297` to the code's rule: a panel or card goes, and the commit took focus off an element, wherever it was in the row. Focus on the page's body, or on an element that stays, is left where it is.
     - Then put the bullet to David to ratify, since it wasn't in what he ratified.

#### Non-blocking

1. **`useWorkspaceChange.js:238`: a set made while a take-out card waits replaces the card.**
   - `busyRef` is false while a card waits for "Take" (`:174`), so `madeSet` takes its usual path (`:243-246`): `new-set` reading replaces the card's change, then `finish()`.
   - To reach it: under 1024 px, fold the tree while create-set goes, then press a tag's ×. The dry run passes and the card waits. When create-set answers, the card goes with no press, and focus on its "Take" falls to the body ("New set" isn't drawn while the tree is folded).
   - Round 1 settled that a waiting card goes when another change starts (WC20), and a waiting card isn't a change "out", so this fits the amendment's letter. But here nobody started anything.
   - Optional: keep a waiting card on that path. Test `c && c.kind !== 'new-set'` instead of `busyRef`, and add a WC16 case for it.
2. **ADR 0004's text.**
   - `:293` says "eleven forms" share `ChangeForm.jsx`. Ten do: ChangePropertyCard, EditWordFields, MoveRelationship, NewConceptForm, NewElementForm, NewPropertyForm, NewRelationshipForm, NewSetForm, PlaceAddCard and RenameConceptForm. Round 2's report said eleven too.
   - The Consequences file list (`:316`) still leaves out `ChangeForm.jsx`, and `:361` doesn't give NewSetForm's `held` or its unmount cleanup. Amendment 1's files are named there.
   - `:283` calls all six changes "round 1's fixes", but `madeSet`'s reads and the focus rule are round 2's code.
   - Optional: fix these with Blocking 1.
3. **The page suite's harness.** `p.closestFor` (`test/tapestry-explorer-sets-workspace-changes.test.js:1310-1316`) is dead: nothing calls `closest('.explorer-set-list-under')` any more. It only mattered for running the new cases against round 1's code, yet the suite's header and the test plan (`:246`) describe it as live. Optional: drop it and both descriptions, or say what it is for.
4. **WC16's new case** pins the three reads and the selection. It doesn't pin the other half of "does not take over that change": the add's CH422 line lasting through its read-back, and its toast. Optional: check both.

Observation, with no ask: if the tree is unfolded while create-set and an add are both out, `madeSet`'s callback can move focus to "New set" after the add has placed it, because `madeSet` also waits for links.

#### Harness friction

1. The harness now tracks `document.activeElement` through `attachRefs`' node identity, and that identity goes by child index (its caveat at `:1165-1171`). A focused node that a conditional sibling shifts counts as gone, so focus falls to the body where a browser would keep it. Rows are keyed, and no current case is affected. It's one more way the harness can differ from a browser, beside round 1's jsxRender row.

### Verdict (round 3)

**CHANGES_REQUESTED**

Round 2's findings are fixed in the code, and all tests pass on the tree merged with staging:
- the panel's title keeps a name as written;
- `madeSet` reads before it selects;
- `keepIn` leaves focus alone after a click that takes none.

The merge's checks hold: the words, the catalog and its counts, SKILL.md, the registry, the result schema and the CSS.

One blocking finding remains, and it's in the ADR's text only: Amendment 2's focus bullet must say what the code does, and then go to David to ratify. Non-blocking 1–4 are optional.

## Round 4 (2026-12-21)

**Diff:** `git diff 6b2c1f1df..4840e7b7d`, two commits on `A12.16.e-chooser-and-menu`, 4 files, +97 −22:
- 882fd9c81: the tests for round 3's asks, and the test plan's section for them;
- 4840e7b7d: the fixes. One line of `useWorkspaceChange.js` and its comments change, plus ADR 0004's Amendment 2 and file lists, and the test plan's after-fixes results.

Since then, bd54dd61c merges staging (f05099cfe). Its three new commits are records only (the firmware-safety book's close, a review and ledger rows), so no code changed.

David chose "Fix all findings". He agreed to the focus rule in plain words, relayed by the session coordinating the epic, and ratifies its exact text at this gate. He also asked, through that session, that new non-blocking findings this round go to the ledger, with no further fix round.

### Gates (round 4)

- **120 of 120 suites passed: 2,084 checks, none failed, 21 skipped.** That's round 3's list, at HEAD bd54dd61c, through the safe wrapper, with no `ui/node_modules` linked. I ran it after the implementer's own run on 4840e7b7d, which gave the same counts.
- **`test/operations.test.js`'s own cases:** 51 passed. **`test/stack-free-npm-test.test.js`:** 6 passed, 1 skipped (G2).
- The page suite passed 22 of 22, and the lib suite 19 of 19.
- **The UI builds** at HEAD with the same hashed assets as the implementer's build. Its CSS balances (4,358 `{` and `}`) and holds 145 `:is(`.
- `bash scripts/harness-lint.sh`: clean.

### Browser check (round 4)

I booted a fresh scratch stack with the same setup, fixture and proxy, on the merged build, and took it down afterwards. The slot was free. No page error. The console's only errors are `/api/user-prefs` answering 401 (a loopback call has no session) and the 409 of the last-concept refusal the checks ask for.

| Check | Result |
|---|---|
| B1, "Make the set" during an add | The browser held each elements read 4 s, and the row read "Adding Bo to Dogs…". Meanwhile "Make the set Racing four" kept `aria-disabled="true"` with no `disabled`, and only `add-to-concept` went. Once the add was in, one press sent `create-set` once. The new set was selected alone, the form closed, and focus was on "New set" |
| B3's form, at 1440×800, 1440×1000 and 760×1000 | The tree card takes `.explorer-set-forming` and is 863, 863 and 843 px high. The outline keeps a box of 270, 270 and 250 px (at most 352). The form's four parts and the parent chooser's five rows all stand whole. Nothing scrolls sideways |
| Row buttons at 1023 and 760 px | Each row's "Add to a set…" (134 px) and "Move out of Indoor…" (184 px) share one top. Nothing scrolls sideways |
| B4 at 1440, 1023 and 760 px | The add chooser is 400, 480 and 480 px wide, the take-out card 822, 448 and 448, and the last-concept panel 822, 448 and 448. Under 1024 px every row's controls fall under its tags. Nothing scrolls sideways |
| The panel's title, at 1440 and 760 px | "Coco is still an element of Outdoor", drawn from runs. Focus is on it |

Every number matches round 2's, before the merge. Staging's CSS, including the new `explorer-graphical.css`, changes nothing in the workspace. A look at 1440 px shows the Sets tab whole beside the new Graphical View tab.

Round 3's waiting-card fix wasn't checked live: its path needs the form folded away while create-set is held. WC16 pins it.

### Independent check (round 4)

A read-only subagent that hadn't written the code audited the round's diff. It got the paths and round 3's report, and none of my findings. It ran nothing. It found nothing blocking.
- **The guard.** It confirmed `madeSet`'s new guard (`useWorkspaceChange.js:240`) by tracing every path that writes the change. Each one that ends a change clears it:
  - `finish` (`:94`), which covers `settle`, `keep` and `madeSet`;
  - `refuse` (`:108-109`);
  - `keepIn` (`:215`);
  - `formSending(false)` (`:229-233`).

  So the only new behavior is the one asked for: a card waiting for "Take" counts as a change that's out.
- **WC16 and WC17.** It traced WC16's card page and WC17's held read against the old code and the new. Both test what their messages say.
- **The ADR's text.** It checked the ADR's statements against `git log -S`: the count of ten, the file lists and which round added what.

Its three points are the findings below, and I checked each against the source. Its point that the harness docs still name `p.closestFor` (`test/…changes.test.js:1178`, `:1200`) isn't a finding. That optional hook is the harness's own, from before round 2; round 3 only dropped this suite's setting of it.

### Round 3's findings

| Finding | Round 4 | Evidence |
|---|---|---|
| B1 Amendment 2's focus bullet narrower than the code | fixed | The bullet now gives the code's rule: focus on an element when a render is drawn, and on none once it's committed (ADR `:297`; `useWorkspaceChange.js:74-75`, `:215`). Its sentence of examples still reads as a closed list: non-blocking 2 |
| N1 a set made while a take-out card waits replaces the card | fixed | The guard is now `c && c.kind !== 'new-set'` (`useWorkspaceChange.js:240`). WC16's card page failed first, then passed. Amendment 2's fifth bullet names the card |
| N2 the ADR's count, file lists and intro | fixed | Ten forms (`:293`). `ChangeForm.jsx` is in the Consequences list (`:316`) and the Implementation notes (`:362`). The intro gives each round its part (`:283`). The unmount call: non-blocking 3 |
| N3 the dead `closestFor` | fixed | The suite no longer sets it. The test plan's round 2 paragraph is in the present tense: non-blocking 3 |
| N4 WC16 doesn't pin that the add keeps its change | not fixed | The new checks can't fail: non-blocking 1 |
| WC17's first page | fixed | The refusal's read is held, and the panel's title holds focus before the row goes |

### Findings (round 4)

#### Blocking

None.

#### Non-blocking (recorded as ledger rows, as David asked)

1. **WC16's new checks that the add keeps its change can't fail** (`test/tapestry-explorer-sets-workspace-changes.test.js`, WC16's third page).
   - `settle` shows the toast from its own copy of the change (`useWorkspaceChange.js:114-134`).
   - `madeSet`'s refresh replaces the add's held read, so the add ends within the same wait as the set.
   - The code is right; only the pin is weak. `ledger/2026-12-21-sets-wc16-add-keeps-change-unpinned.md`.
2. **Amendment 2's focus bullet: its sentence of examples reads as a complete list** ("in the panel or the card, or … one of the row's own controls, its name or a tag's ×"). The code counts any focused element the commit takes away. "That element may be anywhere, for example …" would say it.
   - David ratifies the bullet's text at this gate, so he can take that wording now.
   - `ledger/2026-12-21-sets-adr-0004-amendment-2-wording.md` holds it either way.
3. **Two small text points**, in the same ledger row:
   - The ADR's NewSetForm note (`:361`) credits Amendment 2 with the unmount call, which no bullet of Amendment 2 states.
   - The test plan's round 2 harness paragraph is in the present tense.

#### Harness friction

1. None new. Round 3's point stands: `document.activeElement` follows the harness's node identity by child index.

### Verdict (round 4)

**PASS**

Round 3's blocking finding is fixed. Amendment 2's focus bullet gives the code's rule, and David ratifies its exact text here. Round 3's non-blocking findings 1 to 3 are fixed.

On the tree merged with staging:
- the 120 suites pass;
- the second lander's checks hold (round 3);
- the browser shows B1, B3's form, the row buttons, B4's widths and the panel's title as before the merge.

The three new non-blocking findings are in two ledger rows. Story 4's status is now Done.

The book isn't complete. Story f (the drag) is still to come, so the frame's "by drag" and "all seven stories" lines can't hold yet. So there's no offer to close it.

## After the review: the merge, and the story on staging (2026-12-22)

### The merges of staging before #580 merged

The merge conditions agreed with the firmware safety switch's story 4 were met before round 3 ("The merge", above). Staging then moved three more times while #580 was open, and was merged into `A12.16.e-chooser-and-menu` each time:

| Merge | What it brought | Checks on the merged tree |
|---|---|---|
| f1a505a6b | #579, the fix for CF18's flake | Gate: 121 files, 2,103 checks passed, none failed. CI run 50983282829 passed |
| 250348a60 | #574 (the Health Audit tab), #577, #581, #572 | Built CSS: 4,365 braces each way. Gate: 122 files, 2,125 passed, CF6 failed |
| f1bb1886b | #582 (node reduction) | Built CSS: 4,368 braces each way. Gate: 124 files, 2,177 passed, CF6 failed. CI run 50992458309 passed |

- **Shared files.** #574 and #582 both edit `explorerWords.js` and `explorer.css`, as this story does. After each merge no word id was defined twice, and the built CSS still held 145 `:is(`, so no rule got nested.
- **The gate** is the scoped list, run through the safe wrapper. `test/operations.test.js`'s own cases (51) and the registry check (6, with G2 skipped) passed each time.
- **CF6** is the test fault server's lost 403, in `ledger/2026-12-22-cf6-refusal-lost-to-reset.md`. This branch touches neither the CLI nor that suite, and CF6 passed in CI. #584 has fixed it since.
- **The first CI run**, 50977273025 on 42281fb10, failed CF18 alone. It tested the base from before #579. It was not run again: the next run was on f1a505a6b, with the fix in.

Staging's deploy-safety check said safe. #580 merged at f1bb1886b as 3a3e6c303 (06:56:22 UTC), and the `deploy-staging.yml` run 50995090072 succeeded in 1 min 55 s.

### On staging (test plan B7)

B7 is a look only, since staging's graph is shared (the story's open question 3). It was made in Chrome, signed in with an account that may change the graph, with firmware safety on. No change control was pressed, and every graph request the pages sent was a GET.

There were two looks. The first followed the deploy. The second, at 14:52 UTC, is the one recorded here: the first started tracking the console too late to show anything, and it read one tag's reason only. Staging was then at 31b2f0e53, which adds only records and a test suite to 3a3e6c303. It served `index-DqE1C7bq.js` and `index-BhJJ8Pnb.css`, the names the local build of f1bb1886b gave.

| Concept | What Tree showed |
|---|---|
| json data type (8 elements) | "New set" at the tree's foot. "Add to a set…" on the six elements outside "numeric json data types", and not on integer or number, which are in the concept's only set. Their two tags have no ×, and each says why: "Taking integer out of numeric json data types would leave integer in no concept, so integer stays in numeric json data types." |
| The same, with that set selected alone | No "Move out of…". Each tag's reason gains the firmware sentence: "Firmware puts integer in numeric json data types, so integer leaves or moves out of numeric json data types only while firmware safety is off." |
| relationship type (14 elements) | The firmware line over the list: "6 tags in this list name a set that firmware put the element in. Those tags have no ×: firmware's own memberships change only while firmware safety is off.", then "Open firmware safety" |
| graph (143 elements) | All 142 tags have no ×, because their sets belong to other concepts: "… is a set of the concept concept graph. Change what … holds on the Sets tab of concept graph." With the no-set row selected, its one element, installed firmware, has "Move into a set…" |
| word (521 elements) | "The graph keeps the elements of word itself, so this workspace only reads." There is no change control, and no tag has a × |

The page logged nothing to the console on any of these loads, and every graph read answered 200.

**No × shows on staging.** I asked `list-elements`, the read the page uses, for all 57 concepts. It gives a reason against taking out every one of the 1,668 memberships it returns. So the × and its card were seen only on the scratch stack, in the browser checks above.

**One load failed first.** Less than a minute after another merge's deploy ended, `list-concepts` answered 500 and the page showed "The Explorer could not read the graph. Neo4j did not answer.", with "Try again". About seven minutes later the same address loaded in full. That's the Explorer's own error state, from before this story. The likely cause is Neo4j still starting; the server's log wasn't read.

**Not checked on staging:**
- any change, a chooser or a refusal panel, all of which the scratch stack covers;
- "Move out of {set}…", which none of these pages offered;
- the widths, Light, the keyboard, and Safari.
