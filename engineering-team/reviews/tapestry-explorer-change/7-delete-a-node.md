# Review: Story 7 — Delete a node, saying first what goes with it

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on branch `A12.14-delete-a-node` at `864f5ad43` (story `5abd748ca`, ADR `e3c5a6b34`, failing tests `2c4f35cf6`, implementation `3f939ebb4`, staging merged in `15371650b`, the words file's CH137 form for one node `180bbc350`, and CH142 with CH137's one-node form in code `864f5ad43`). `origin/staging` is `d6c83ba9c`, the merge base.
**Story:** `engineering-team/stories/tapestry-explorer-change/7-delete-a-node.md` (its Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0007-delete-a-node.md` (Accepted)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/7-delete-a-node.test-plan.md`
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, "Changing the graph: the pieces every change shares" ("Where a change control sits", "Saving, and saved", "The toast", "A refusal", "Confirm before a destructive change", "Deleting a node (A12.14)" and its "Keyboard, focus, narrow width, Light and Dark", "Keyboard, focus and names", "A narrow window") and decision 21; words file section 4.9 (CH14, CH34, CH43, CH47, CH50, CH52 to CH60, CH64, CH137 to CH140, CH142, X33); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/ConfirmDelete.dc.html`, read as markup.
**Verdict:** PASS after round 2 (see "Round 2" at the bottom; round 1 was CHANGES_REQUESTED)

## Quality gates (run by reviewer, not trusted)

All runs were made in the worktree `/Users/avinashburra/Developer/tapestry-delete-a-node` at `864f5ad43`, clean before and after.

- [x] **The story's suites, one by one** (`node <file>`):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/tapestry-explorer-delete-node.test.js` (DN1 to DN13) | 13 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` (CL21 to CL26, CW6 among them) | 32 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4) | 11 | 0 |
  | `test/tapestry-explorer-lib.test.js` (W2) | 8 | 0 |

- [x] **Every `test/tapestry-explorer*.test.js`**, one by one: 61 suites, 714 passed, 0 failed. Stories 4, 5 and 6's suites (`new-element` 14, `name-taken` 10, `description-optional` 16) pass with the shared `answerOf` change.
- [x] **`npm test`, the full gate** (`GATE_LABEL=review-A12.14`). `npm run gate:status -- --run 20261215T181814Z-76636-4957`:
  `20261215T181814Z-76636-4957 [review-A12.14] started 2026-12-15T18:18:14.363Z on 864f5ad4 — FAIL, exit 1, 12763 passed, 3 failed, 662 skipped, 707/707 suites; failed: router-stream-limit-on-connect`.
  The three failures are that suite's P1, P2 and P3 (the strfry `connOpen` patch), the known macOS-only failure the implementation's run also had. No failure comes from this diff.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **The UI build:** `cd ui && npm ci && npx vite build --outDir <scratch dir outside the repo>`: built in 9.8 s, with only the existing chunk-size warning.
- [ ] **No browser check.** This run's brief forbids starting servers, so Light and Dark, the 1024 px and 760 px layouts and the focus outline were read from `explorer.css`, not seen (Non-blocking 7).
- [x] **A reproduction of Blocking 1**, in a scratch copy of the story's page suite outside the repo: `/private/tmp/claude-501/s/050996282270/scratchpad/repro/race.test.js`, test R1. It changes no file of the branch.

## Spec adherence

- [x] Every acceptance criterion has a test that failed before the code (the test plan's Verification): AC1 by DN1, DN2, CL21, CL22; AC2 by DN3 to DN6, CL23, CW6; AC3 by DN7, DN13, CL24; AC4 by DN8, DN9, CL25; AC5 by DN10, CL25; AC6 by DN11, CL25, CL26; AC7 by DN12 in source and DN3's class checks.
- [x] Strings are verbatim. I read each `WORDS` entry the story adds against section 4.9: CH14, CH50 (title and sentence), CH55 to CH60, CH137's two forms, CH138, CH139, CH140, and CH142's first two strings. CW6 and W2 hold them to the file.
- [x] No page shows the operation's message or a command name: `deleteOutcome` keeps only kinds, concepts, `letterRemains`, the change's id and a refusal's code (DN11 checks the secret and "delete-node").
- [ ] **AC6, "CH52 with 'Try again' when the Explorer could not reach the graph", also shows when the graph was reached** (Blocking 1).
- [x] The Deviations are honest and each one is reasonable: the hook's return names, focus on the panel's wrapper when the card's title goes, the panel standing outside the `Card`, the check keeping its last answer through a re-read, the three harness fixes, and CH142 and CH137's one-node form replacing the ADR's first reading.

## ADR adherence

- [x] Option A as decided: `deleteAsks` rules out a reader who may not write, another author's word and every `place.as` but `element` with no call; the check is one `{ node, dryRun: true }` POST per word through `useChange(DELETE, { keepToast: true })`; the control shows only on `would-delete` or `blocked`; the press sends a fresh dry run (Option D rejected, as the ADR argues).
- [x] Files match the implementation notes: `explorerChange.js` (pure, no requires) gains `deleteAsks`, `deleteShown`, `deleteRows`, `DELETE_ROWS_SHOWN`, `blockedFills`, `deleteOutcome`; `useChange.js` takes `keepToast`; `ToastContext.jsx`'s `show` takes `{ path }`; `useDeleteWord.js` and `ConfirmDelete.jsx` are new; `WordPage.jsx` passes `role` and the hook's parts; `ElementsTable.jsx` focuses its head on `state.focus`; `explorer.css` holds Decision 9's rules.
- [x] **The shared `answerOf` change** (`src/lib/explorerChange.js:184`) adds `concepts` to `held` only when a `protected-concept` body holds a list. Its other callers (`NewElementForm.jsx:170, 195`, `useDescriptionOffer.js:76`) and `ChangeFailure.jsx:69` read only `kind`, so stories 4 to 6 behave as before; CL7 still expects `{ kind: 'held' }` for a body with no list, and passes.
- [x] `show(t, { path })`: the toast records the target's path before `navigate`, so the provider's path effect sees its own path and keeps it. Paths are built from UUIDs (`explorerAddress.js:134`), so the recorded path and `location.pathname` compare as written. Without `path`, `show` is unchanged.
- [x] No operation or CLI behaviour changed: the diff touches nothing under `src/operations` or the CLI, and no operation text gains a Loom task id. No new dependency.

## Concept-graph integrity

- [x] No handle is composed in code: the node, the concept and the change entry are tapestryKeys from the reads and the answer. No pubkey literal in product code.
- [x] No concept definition changes, so no firmware reinstall (ADR Consequences).
- [x] The page reads only what the operations already serve; nothing re-derived from BIBLE.md.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] **The dry run on page open.** It goes only for a writer on an own element (DN2 shows no call for a reader, another author's word, a set, Advanced). A reader who may not write sees no control and sends nothing. The cost is a read-only transaction that reads the word whole, and an answer that may list up to 10,000 relationships; the ADR states it. A refused or failed check shows no control and no error; a 401 or 403 goes to the gate.
- [x] **Double submit of the delete** is guarded by `disabled` on CH59 and CH60, set in the same handler before the await, and by `useChange`'s one-call-at-a-time; the control and Esc do nothing while the delete goes (`keep` returns on `sending`).
- [x] **A 401** on the check, the press's dry run or the delete goes to `onReadStatus` (DN11).
- [x] **Navigation after the delete** keeps the toast (DN8), pushes a new entry so Back reaches the word's address, and focuses `.explorer-change-head` once on mount (the head renders in every state of `ElementsTable`, so the ref is there).
- [ ] **A stale answer read as a failure** (Blocking 1).
- [x] New class names (`explorer-delete-control`, `explorer-control-open`, `explorer-confirm-card`, `-list`, `-actions`, `-place`) are not used anywhere on staging, so no rule of another screen leaks in, the kind of fault story 6's review found.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] Who sees the control: the right end of the title row (`margin-inline-start: auto`), the owner and admins only, own elements only, none in Advanced or on a non-word page, none where the operation refuses every time. An admin on a protected concept sees it, and the held delete reads CH47 naming the protected concept among the word's own (design decision 3).
- [x] The confirm card: CH55 as an `h2` that takes focus; CH56; one row per relationship with the type in mono and a tag end in `SquareTag`; the CH142 row; "and {n} more" past 10; CH58; the page's one filled `Button` (CH59) and the text control CH60; Keep, Esc and the control close it and return focus; no red token in the card (design decision 5); no word of undo (design decision 8).
- [x] Blocked: the failure look, CH50's title and sentence, one CH137 row in the right form, no delete button.
- [x] Deleted and already gone: the first concept's Elements tab (decision 21), CH138 (with CH139 on `letterRemains`), "See the change" to the change entry, "Close"; CH140 with "Close" alone.
- [x] Any other refusal: CH50's title over CH47, CH52 with "Try again", or CH54 with CH53 opening the code alone.
- [x] Looks in source: tokens only, no motion, 44 px list rows and text controls, the actions wrapping, the card no wider than prose, and under 1024 px the stacked title row with the control at its left edge (the media rule at `explorer.css:2944-2948` undoes the auto margin, as a column flex row needs).

## Findings

### Blocking

1. **`ui/src/pages/explorer/useDeleteWord.js:105-113` with `:95-103` and `:124-138`, through `ui/src/pages/explorer/useChange.js:21`: reopening the card while the first press's dry run is still out shows "The Explorer could not reach the graph. Nothing changed." though the graph was reached.** `useChange`'s `send` answers `null` when a call of that instance is already out (`if (busy.current) return null;`). The other change screens read that `null` as "nothing to do" (`NewElementForm.jsx:171`, `useDescriptionOffer.js:77`). `runDry` hands it to `settle`, and `deleteOutcome(null)` reads it as `{ kind: 'unreached' }` (`src/lib/explorerChange.js:549`), so the card turns into CH52 with "Try again". Meanwhile `keep` raised `run`, so the real answer, when it comes, is dropped as stale.
   **Failure scenario:** a writer presses "Delete Rover…", presses it again (or Esc, or "Keep Rover") and presses it a third time before the dry run answers; a triple click on the control is enough when the graph takes longer than a click. The card reads CH50's title over CH52, which is false, and stays so after the dry run answers. "Try again" pressed while the first call is still out gives the same false panel again. Reproduced with the story's own harness: R1 in `/private/tmp/claude-501/s/050996282270/scratchpad/repro/race.test.js` (press, press, press with the first press's dry run held) prints the reopened card as a panel whose words are CH50's title, CH52 and "Try again", and the same panel after the held dry run is released. CH59 pressed twice in one frame would take this path too; in a browser the `disabled` attribute set in the first handler stops the second click, so that path is theoretical. AC6 limits CH52 to the Explorer not reaching the graph, and the guide offers "Try again" only where it could help.
   **Asked change:** never read `send`'s `null` as an answer: return without settling, as the other screens do. Then make a reopened card get a list: for example, let the card take the answer of the dry run already out instead of dropping it, or send the fresh dry run once that one settles. Add a page test (press, close, press again with the first press's dry run held; then release it) that fails today: the card must never show CH52, and must list once an answer comes.

### Non-blocking

1. **`ui/src/pages/explorer/useDeleteWord.js:95-103`: an answer after the reader left the page still moves them.** `settle` checks only `run`. If the reader follows a trail or panel link while the delete goes, the `deleted` answer still calls `show` and `navigate` and pulls them to dog's Elements tab. The hook has a `mounted` ref (`:51`) that only the check reads. Optional: check it in `settle` too, or decide that a delete's toast should follow the reader and record that.
2. **`ui/src/pages/explorer/WordPage.jsx:92`: the card draws only while `del.shown && del.open`.** If the page reads the word again while the card is open and the new check no longer shows the control (another reader deleted the word, say), the card vanishes with `open` still true and a focus move pending, and it comes back in its old phase if a later check shows the control again. Rare; optional.
3. **`ui/src/pages/explorer/useDeleteWord.js:140-143`: "Try again" after a delete that reached the graph but lost its answer** answers `already-gone`, and the toast reads CH140, "Nothing changed. Rover was already deleted." That is the operation's own answer, and the word is gone, so I accept it.
4. **`ui/src/pages/explorer/WordPage.jsx:92-104`: the card stands after the whole head** (the title row, the sentence, the concept line), where AC2 and the guide say "under the title row" and the drawing puts it right after the title row (`ConfirmDelete.dc.html:47-53`, a head with no sentence under the title). ADR Decision 2 records "under `.explorer-head`". Acceptable; worth a look in the browser check.
5. **`ui/src/pages/explorer/useDeleteWord.js:29`: the press's dry run clears a toast already standing,** although a dry run changes nothing and the guide keeps a toast until the reader "makes another change". ADR Decision 8 rules it on purpose; an owner's call, not a defect.
6. **`src/lib/explorerWords.js:462`: the comment that opens the new block starts on CH71's line, after its comma.** Cosmetic: put it on its own line.
7. **No browser check in this round.** The rules are right in source (DN12, and read above), but Light and Dark, 1024 px, 760 px and the 2 px outline on the programmatically focused title, panel wrapper and Elements head were not seen. Look at them on the local stack before merging, as the test plan's "Not covered here" asks.
8. **Outside this story:** CH140's "Close" takes CH64's accessible name, "Close the notice that Rover was saved", where nothing was saved. It follows story 4's CH37 toast, which does the same.

### Harness friction

1. **Nothing writes down what `useChange`'s `null` answer means.** Its doc says "One call at a time" but not that a second `send` resolves to `null`, and that this must not be read as an answer. Two screens knew it; this one did not, and no suite holds a page to it. A line in `useChange.js`'s doc comment (and in ADR 0004's shared pieces) would reach A12.11 and A12.13, which reuse this hook's shape.

## Verdict

**CHANGES_REQUESTED**

The screen follows the design closely and is well tested: who sees the control, the card's list, the blocked and refused panels, the delete with its toast across the move, focus, and the words, all as the guide and ADR 0007 say, with no operation changed and the shared `answerOf` change inert for stories 4 to 6. One blocking item: a reopened card can read a call already out as "could not reach the graph", a false failure on a delete. The fix is small and belongs with a page test that holds the first dry run.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done`. (Not applicable in round 1: CHANGES_REQUESTED. See round 2.)

## Round 2 (2026-12-15) — PASS

**Diff:** `git diff 406fae2b7..8c9c68146`, one commit, "impl: fix review 1 of delete-a-node". It touches `useDeleteWord.js`, `WordPage.jsx` (one line), `useChange.js` (its doc comment), `src/lib/explorerWords.js` (a comment moved), `test/tapestry-explorer-delete-node.test.js` (DN14, DN15), the story's Deviations and the test plan. Nothing outside `ui/` and `src/lib/explorer*` changes code, so the full gate was not run again; round 1's run `20261215T181814Z-76636-4957` stands for the rest.

### Gates (run by reviewer on `8c9c68146`)

- `test/tapestry-explorer-delete-node.test.js`: 15 passed, 0 failed. With round 1's `useDeleteWord.js` and `WordPage.jsx` put back for one run, DN14 and DN15 fail and DN1 to DN13 pass, so both new tests pin the fixes.
- `test/tapestry-explorer-change-lib.test.js` 32, `test/tapestry-explorer-wiring.test.js` 11, `test/tapestry-explorer-lib.test.js` 8, each with 0 failed.
- Every `test/tapestry-explorer*.test.js`, one by one: 61 suites, 716 passed, 0 failed.
- `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- The UI build (`npx vite build` to a scratch dir outside the repo): built in 10.5 s.
- My round 1 repro, rebuilt on the new suite (`/private/tmp/claude-501/s/050996282270/scratchpad/repro/race2.test.js`), with five more cases:

  | Case | What the page does now |
  |---|---|
  | R1, round 1's: open, close, open with the first press's dry run held | bars, no panel, no third dry run; the four rows once it answers |
  | R2: five presses on the control while held | the same: one press's dry run, then the list |
  | R3: a 500, "Try again" with its dry run held, Esc, open again | CH52 first (true), then bars, then the list; one dry run per real call |
  | R4: "Delete Rover" pressed twice in the same tick | one delete; the move to dog's Elements tab and CH138 |
  | R5: the reader leaves while the press's dry run is out | the answer is dropped; no move, no error |
  | R6: the reader leaves while the delete is out, and it answers `already-gone` | no move; CH140 where the reader is |

### Blocking 1: a reopened card read as "could not reach the graph": fixed

- `settle` returns on `null` (`useDeleteWord.js:123`), so a call already out is never read as an answer.
- `runDry` keeps the dry run that is out in `dryOut` (`:145-150`), and a press or "Try again" made while it is out awaits that same call. `run` still makes every earlier wait stale, so only the latest press settles. `dryOut` clears itself when its call settles, before any waiter runs, so the next press after an answer sends a fresh dry run, as ADR Option A asks.
- `confirm` returns while `delOut` is set (`:155`), so a second "Delete {name}" does nothing, even inside one frame (R4).
- `useChange.js:11-13` now says what `null` means and names both ways of handling it (the harness friction note).

### Non-blocking 1: an answer after the reader left: fixed, with the toast kept

- `settle` checks `mounted` (`:125-128`). A late dry run or refusal is dropped. A late `deleted` or `already-gone` from the delete shows its toast through `show(toast)` with no path, so it stands on the page the reader went to and goes when they leave it, and there is no navigation and no focus move (DN15, R6).
- **Judgement on the toast:** acceptable. The delete happened, and the toast is the one place the reader learns of it and reaches the change entry. It interrupts nothing, takes no focus and never moves the page. A refusal that lands after the reader left is dropped, and that is also acceptable: the word is still there, and its page will offer the control again. The story's Deviations (fix 2) record both.

### Non-blocking 2: the card when the control goes: fixed, untested by design

- `closeCard` (`:66-72`) raises `run` and clears the pending focus move. It runs when the check answers that the control no longer shows (`:81`), when the check's effect is cleaned up after a role change (`:84`), and when a dry run answers once the control is gone (`:131`). Each case skips a delete that is out, whose answer still decides. The hook returns `open && shown`, and `WordPage.jsx:92` draws on that.
- The Deviations' reason for no page test holds: a re-read sets the page to `reading` (`WordPage.jsx:281`), which unmounts the word's head, so the hook starts fresh. Only a role change reaches the effect's cleanup while it stays mounted. The code paths are small and read correctly.

### Anything new

- No new behaviour beyond the fixes, no new dependency, no debug code, no secrets. No operation or CLI change.
- The effect's cleanup also runs on unmount and calls `closeCard`, which sets state on an unmounted hook. That is harmless in React 18 and drops no delete, because it skips the `sending` phase.
- Round 1's Non-blocking 3, 4, 5 and 8 are unchanged and still optional (Try again after a lost delete answer reads CH140; the card after the whole head; the press's dry run clears a standing toast; CH140's Close label). Non-blocking 6 is fixed.
- Non-blocking 7 stands: nobody has looked at this screen in a browser yet. Before merge, check Light and Dark, 1024 px, 760 px and the focus outline on the local stack.

### Verdict

**PASS.** The blocking race is gone. A reopened card, a repeated press and a "Try again" each wait for the call already out and list its answer, and no path reads `null` as a failure. Both new tests fail on the round 1 code for the stated reasons. The late-answer handling is sound, and its one toast after the reader leaves is a fair call that the story records.

### On PASS (same commit)
- [x] Story `**Status:**` set to `Done` in place, with this review linked (`engineering-team/stories/tapestry-explorer-change/7-delete-a-node.md`). No files moved; the epic is still in flight.
- [x] Completion detection: the book `tapestry-explorer-change-the-graph` does not look complete. A12.6 to A12.13 are not built, so no close is offered.

