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

**Verdict:** CHANGES_REQUESTED (round 1, 2026-12-21): four blocking findings, thirteen non-blocking.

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
