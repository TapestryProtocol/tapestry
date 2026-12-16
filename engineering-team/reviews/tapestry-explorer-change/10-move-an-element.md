# Review: Story 10, Move an element from one set of a concept to another

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on branch `A12.12-move-element` at `3d6055622` (story `afb9d25a1`, ADR `f421aabb8`, staging merged in `090d08cde`, failing tests `c7030758f`, implementation `3d6055622`).
**Story:** `engineering-team/stories/tapestry-explorer-change/10-move-an-element.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0010-move-an-element.md` (Accepted)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/10-move-an-element.test-plan.md` (with the two earlier suites added at implementation)
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, "Changing the graph: the pieces every change shares" ("Where a change control sits", "The chooser", "Saving, and saved", "The toast", "A refusal", "Keyboard, focus and names", "A narrow window") and "Relationships, sets and moving an element" (its opening, "Moving an element (A12.12)", "Keyboard, focus, narrow width, Light and Dark"), decisions 20 and 21; words file section 4.9 (CH11, CH127 to CH136, CH143 and the shared CH strings); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/MoveElement.dc.html`, read as markup, its five states.
**Verdict:** PASS after round 2 (see "Round 2" at the bottom; round 1 was CHANGES_REQUESTED)

## Quality gates (run by reviewer, not trusted)

All runs were made in the worktree `/Users/avinashburra/Developer/tapestry-move-element` at `3d6055622`, clean before and after.

- [x] **The story's suites, one by one** (`node <file>`):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/list-element-moves.test.js` (LM1 to LM7) | 7 | 0 |
  | `test/tapestry-explorer-move-element.test.js` (MV1 to MV9) | 9 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` (CL45 to CL47 and CW9 among them) | 56 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4) | 11 | 0 |
  | `test/tapestry-explorer-delete-node.test.js` (story 7, its fake changed) | 15 | 0 |
  | `test/operations/graph/loops-sweep.test.js` (SW24, SW41 among them) | 41 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 |
  | `test/operations/catalog-counts.test.js` | 15 | 0 |
  | `test/operations/no-task-ids-in-operation-texts.test.js` | 3 | 0 |

- [x] **Every `test/tapestry-explorer*.test.js`**, one by one: 66 suites, 810 passed, 0 failed.
- [x] **The move and set operations**, every `test/operations/graph/*move*` and `*set*` suite: batch-remove-relationship 10, create-set through the CLI 1, create-set 36, delete-set 31, firmware-set-links 17, link-set 33, list-element-moves 7, list-elements-sets 13, list-set-links 13, list-sets 14, move-element through the CLI 1, move-element 45, remove-from-concept 36, remove-property 11, remove-relationship 7, set-schema 12, sets through the CLI 1, sets-reached 25, unlink-set 22, word-types-list-set-aside 7, writes-refuse-set-links 8, each with 0 failed.
- [x] **`npm test`, the full gate.** `npm run gate:status`:
  `20261215T232234Z-75148-00ea started 2026-12-15T23:22:34.592Z on 3d605562 — FAIL, exit 1, 12922 passed, 3 failed, 662 skipped, 719/719 suites; failed: router-stream-limit-on-connect`.
  The three failures are that suite's P1, P2 and P3, the known macOS-only failure. None comes from this diff.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **The UI build:** `cd ui && npm ci && npx vite build --outDir <scratch dir outside the repo>`: built in 10.29 s, with only the existing chunk-size warning.
- [x] **The new tests against the code before implementation.** A copy of `3d6055622` outside the repo, with the implementation's files put back as they were at `c7030758f` (the three new files removed): LM1 to LM7 fail (0 of 7 pass), MV1 to MV9 fail (0 of 9), CL45, CL46, CL47 and CW9 fail, and S4's address test fails. Each new test fails without the code.
- [x] **Mutations**, one at a time in a copy outside the repo, the page suite run after each: no focus on the card's head after a move fails MV5; no `gone` fails MV6; no `out` check in `toggle` fails MV7; no `aria-disabled` on the move controls fails MV5. Two pass every test (Non-blocking 7).
- [ ] **No browser check.** The brief forbids starting servers, so Light and Dark, 1024 px, 760 px and the focus outline were read from `explorer.css` and the drawing, not seen (Non-blocking 8).
- [x] **Reproductions, outside the repo:** `/private/tmp/claude-501/s/050996282270/scratchpad/rep10/test/repro10.test.js`, the page suite's own harness (its lines before MV1, with `lookup-nodes` served as the kind `lookup`) and three tests. R1 (Blocking 2) reads Try again's attributes while its call is out; R2 and R3 (Blocking 1) hold the `lookup-nodes` read that follows a held refusal and press meanwhile. It changes no file of the branch.

## Spec adherence

- [x] AC1 by MV1, MV2, CL45, LM1 to LM7; AC2 by MV3, MV4; AC3 by MV5, CL46; AC4 by MV6, CL47; AC5 by MV7; AC6 by MV8, MV9; the words by CW9; the addresses by S4.
- [x] Strings are verbatim. I read CH11 and CH127 to CH136 in `src/lib/explorerWords.js` against section 4.9; CW9 holds them to the file.
- [x] No page shows an operation's message, a design number or a command name: every MV test checks `secretShown`, and `moveOutcome` passes on only kinds, codes and `input`.
- [ ] **AC3, "While it goes, the card's controls ... carry `aria-disabled`"**, does not hold for "Try again" (Blocking 2).
- [ ] **AC5, "the card shows the answer of the call that was out, or of the next call once that one has answered"**, and AC2's one card at a time, fail while a held refusal's concept is looked up (Blocking 1).
- [x] AC4's CH47 names the concept the operation held, looked up when it is not the line's. That is truer than the criterion's "the line's concept" and I accept it (interpretation 7), but the lookup is where Blocking 1 opens.

## ADR adherence

- [x] Option A as decided: a new read, `graph list-element-moves`, built from `move-element`'s own helpers, none of them changed.
- [x] **The read tells the truth for what it offers.** I walked it against `move-element.js:190-304`:
  - The node: `whoseNode`, `NostrEventTag`, `lookedAfterElsewhere`, the same functions in the same order (`list-element-moves.js:110-115`).
  - Each `from`: `S.kindOf` other is `not-a-set`, `K.isPropertiesSet` is the read `S.refusePropertiesSet` makes, and `M.waysIn` kept to links that start at `from`.
  - `firmwareMembership` and `authorClaim` with `left: []`. Both helpers (`_memberships.js:552-601`) look at `left` only to add refusals: the n-tag and own-link checks read `ways` alone. So a row refused with `left` empty is refused for every `to` that passes the earlier checks, and an offered `to` has `left` empty, so neither helper refuses it.
  - Each `to`: `different-concepts`, `leaves-concept` and `joins-concept` rebuilt from the same `conceptsReaching`, `conceptsOfNodes` with `without`, and the same reserved test on the header's `oKey`.
  - LM5 holds every offered move, every refused row and every set not offered to `move-element` itself, over 29 nodes of its seed. Reserved concepts are among them: filer's common words joins `word`, and context shelf joins `graphContext`, and both are offered and moved.
  - Two edges of the help text overclaim (Non-blocking 1).
- [x] **Access and conventions.** `kind: 'read'`, `access: 'owner-and-admins'`, `node` required with `KEY_PATTERN`, `refusals` `unknown-node`, a result schema with `nullable` where the convention uses it, no `pov`, and its reason given. LM4 checks a visitor's 401, a stranger's 403 and an admin's answer. Its summary and description name no story, task or ADR (LM7, and the no-task-ids guard passes); the catalog row names the story, as its neighbours do.
- [x] **The catalog row and counts.** "At a glance" goes from 104 to 105 operations and graph reads from 40 to 41, with `list-element-moves` listed after `list-node-concepts`; catalog-counts passes. The skill gains the name in its Read row and one reading line.
- [x] **The ADR records its cost as the code has it.** Consequences says about three statements for each set of each concept's class thread, and Debt says no paging. The code matches: per concept, the walk and `supersetOf`; per set that holds the node, about five; per candidate, `nodeOf`, `isPropertiesSet` and `conceptsReaching`, each read once per call (`memo`). All are sequential (Non-blocking 2).
- [x] `useReadOne`'s `refresh` is a new field of its answer. The other eight callers destructure nothing new and draw as before; their suites pass.
- [ ] **Decision 5's argument** that "closing the card is not possible while the call is out, so no later press can make the answer stale" assumes the answer settles when the call ends. It does not on the refused path (Blocking 1).
- [x] Files match the implementation notes; no new dependency.

## Concept-graph integrity

- [x] No handle is composed in product code; every key comes from a read or an answer. No pubkey literal (LM6, S4).
- [x] No concept definition changes, so no firmware reinstall (ADR Consequences).
- [x] The page reads only what the operations serve.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] **Who sees the controls.** `canChange('owner-and-admins', role)` gates the moves read, the lines' controls and the head's `tabIndex`. A reader sees the card as before and sends no moves read (MV2).
- [x] **A `null` from `useChange.send` is never read as an answer.** `settle` returns on it (`WordConcepts.jsx:163`). The filled button and Cancel do nothing while a call is out (`MoveElement.jsx:39`, `:43`), `toggle` returns on `out`, and `go` returns on `out` before it sends.
- [ ] **The press after an answer, before it settles** (Blocking 1).
- [x] **The refusal panel stands in the card's place.** `place` gives the panel first (`WordConcepts.jsx:214-226`), so the card is gone while it shows; MV6 checks that the card's title is not there.
- [x] **Focus.** Opening moves it to the chooser's button; Cancel and the control pressed again return it to the control; moved and already-moved move it to the card's `h2`, `tabIndex` -1; a refusal moves it to the panel's wrapper. The four MV tests that check each fail when the line is removed.
- [x] **`gone`** takes the `"<concept>:<from>"` pair after `firmware-membership` or `author-claim` (`WordConcepts.jsx:180`), and that control is not drawn again while the page is open; the other set's control stays (MV6).
- [x] **One card at a time** while nothing is out: `open` is one pair (MV3).
- [x] **The narrow layout is built** (`explorer.css:3230-3240`): under 1024 px the sentence takes `flex-basis: 100%`, the controls start at the left, and each control keeps `min-height: var(--control-h)`. MV8 reads each declaration of the rule.
- [x] **An empty controls element takes no room.** A line with no control draws no `.explorer-concept-controls` (`WordConcepts.jsx:86-107`); MV1 checks word's line.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] The control: a text control reading CH11, named CH127, `aria-expanded`, `explorer-control-open` while its card is open, one for each set the read lets the word leave, a word in the superset alone with one control (pet's line).
- [x] The card: a `section` under the line, an `h3` CH128, CH129's secondary button with focus, the chooser over the superset with X183 and the concept's sets by name, the set left out, keys cut to 8 in mono, CH143 with the concept in bold, then CH130, the filled CH131 and Cancel; only Cancel before a choice; Esc in the chooser stops there.
- [x] The box: `var(--line-1) solid var(--border-hairline)`, `--radius-lg`, `--space-4` padding, `--space-3` between its parts, as the drawing's state 2.
- [x] The toasts CH132 with "See the change" and "Close", CH133 with "Close" alone; the panel CH134 with CH135, CH136 (the author cut to 8 and "…"), CH47, CH52 with "Try again", CH54 with CH53.
- [x] A line's controls follow its links in the tab order (MV9).
- [ ] "Try again" while it goes (Blocking 2).

## The builder's interpretations

1. **The controls stand on a word's page only, not on a set's page.** Supported. The guide's table in "Where a change control sits" has one row for moving an element: "P7, a word | beside the set in 'Concepts {name} is an element of'". "Moving an element (A12.12)" opens with "The control stands on a word's page (P7)". The guide is binding at review and the Loom line is not, and the story lists a set's page under Out of scope.
2. **The controls stand at the end of the line, after its sentence, in the line's order.** Supported by the story's AC1, which the owner approved, and by the drawing, whose line (`.ln`, `MoveElement.dc.html:96-104`) puts the button right after the sentence. The guide's "after the set's name in that line" reads the same on the drawing's lines, which each name one set. With two controls on one line, a sighted reader cannot tell them apart (Non-blocking 3).
3. **A refused control goes from its concept's line only.** Accepted, with Non-blocking 6.
4. **CH136's author is the read's for a refused row, else the page's node author.** Supported: `authorClaim` names `facts.author`, the node's author, so the page's author is the same key. The read's own `author` never reaches a pressed control (Non-blocking 5).
5. **The chooser offers a set the word is also directly in.** Accepted as the ADR's recorded debt: `move-element` then takes the word out of the one set and adds nothing, and CH132 still reads true.
6. **The earlier suites.** Honest. Story 7's fake (`tapestry-explorer-delete-node.test.js:227-229`, `:241`) answers the new read with no concept, so no move control draws; no assertion changes, and the suite failed only because `withPage` asserts that every address is served. SW24's new READERS row records `paths: 0`, which SW24's own count of the file's variable-length paths confirms, and SW41 adds assertions over the six loops. S4 widens its allow-list by the two addresses the page now uses. Nothing is weakened.
7. **CH47 names the concept the operation held.** `failureOf` names it from the page when it is the line's concept, and looks it up otherwise. Truer than AC4's letter; accepted.

## Findings

### Blocking

1. **`ui/src/pages/explorer/WordConcepts.jsx:191-199` with `:179-188`: a press made after a refusal's answer arrives, but before the card shows it, sends a second move or opens a second card, and the first answer then lands over it.** `go` clears `out` in its `finally` as soon as the call answers, and only then awaits `settle`. On the refused path `settle` awaits `failureOf` (`:181`), and for a held refusal whose concept is not the line's, `failureOf` reads `lookup-nodes` (`relationshipFailure.js:17-22`). For that whole round trip `out` is null and `change.sending` is false: the card is still open, its filled button and Cancel are live, and no control carries `aria-disabled`. The held concept is often not the line's. `protected.js` holds every protected concept the node is in (`changedKeys` includes `node`), so an admin who moves a word of dog and pet within dog, where the owner protects pet, gets a refusal that names pet.
   **Failure scenario:** that admin presses "Move Rover to dogs", and the refusal comes back. During the lookup they press "Move Rover to another set" beside working dogs: its card opens and its chooser takes focus. Then the lookup answers, the panel "Rover stays in show dogs" replaces the working dogs card, and focus jumps to the panel, while working dogs' control still reads `aria-expanded` true. Reproduced: R3 prints `cards open 1` during the lookup and `cards 0 panel true working dogs open true` after it. R2 presses the filled button again during the lookup: a second `move-element` is sent (`moves sent 2`), and when that one moves, the toast says Saved and the line reads Rover in dogs, while the first answer's panel then reads "Rover stays in show dogs" under the moved line. ADR Decision 5 rules out a stale answer because "closing the card is not possible while the call is out"; the window here is after the call is out and before it settles.
   **Asked change:** keep the press held until `settle` has finished (clear `out` after `settle`, not before it), or check a run token after `failureOf` and drop a stale answer; then a test that holds `lookup-nodes` after a held refusal, presses the filled button and another set's control, and finds one move sent and one thing open.

2. **`ui/src/pages/explorer/ChangeFailure.jsx:96`, as `WordConcepts.jsx:217-224` uses it: "Try again" carries no `aria-disabled` while its call is out, and MV7 does not check it.** AC3 says the card's controls "carry `aria-disabled`" while a move goes, and the panel stands in the card's place. The test plan's AC5 row says "Try again is `aria-disabled` while it goes". MV7's line (`test/tapestry-explorer-move-element.test.js:1088`) has the message "Try again is aria-disabled while it goes, never disabled" but asserts only that `disabled` is not `true`. A press does nothing, since `go` returns on `out`, but nothing tells a reader that the call is out, and a screen reader announces a live button.
   **Failure scenario:** the graph is not reached, the panel reads CH52, and the reader presses "Try again". While the retry goes, the move controls on the line read `aria-disabled="true"` and "Try again" reads as an ordinary button. Reproduced: R1 prints `aria-disabled undefined disabled undefined` for Try again beside `[ true, true, true ]` for the line's controls.
   **Asked change:** give "Try again" `aria-disabled="true"` while the move is out (for instance an `off` prop that `ChangeFailure` passes to its button, off by default so the other cards draw as before), and make MV7 assert `aria-disabled` there.

### Non-blocking

1. **The read's help says more than its checks give.** `refused` is described as what `move-element` refuses "whatever the to" (`list-element-moves.js:60`, `:73`, and the catalog row). `move-element` checks `to` first: a `to` that is no set, a Properties Set or in another concept answers `not-a-set`, `properties-set` or `different-concepts`, not the row's code. The description also says "Each check is move-element's own, in its order", but for an unknown node with no assistant key the read answers `unknown-node` (`wordOf`, `:108`) where `move-element` answers `not-installed`. Say "for every set of the concept it would otherwise take" and drop "in its order" for the node, or move the assistant check first.
2. **The read's cost.** Its statements grow with the sets of each of the word's concepts, all sent one after another, on every writer's word page. Fine for today's graphs, and the ADR records it; worth a row in `engineering-team/follow-ups.md` so the batching is not lost when a concept grows to hundreds of sets.
3. **Two controls on one line read the same.** Dog's line shows "Move Rover to another set" twice after a sentence that names four sets; only the accessible name (CH127) says which set each one leaves, and the card's title says it once opened. The drawing never shows two at once. A design follow-up: visible words that name the set, or the control beside each set's name.
4. **Where the controls stand at full width.** The sentence takes `flex: 1 1 320px` (`explorer.css:3190-3193`), so the controls sit at the line's right end. In the drawing the line's own block ends right after the sentence and its control, and the right end holds "Remove Rover from dog" (task A12.7). When A12.7 lands, the two will need the same place; the Architect of A12.7 should know.
5. **The read's `author` never reaches a pressed control.** `WordConcepts.jsx:232-234` and `:253` pass the row's `author`, but a row with an `author` is refused and has no control, so the page's author is always used. Harmless; the code could say so, or drop it.
6. **`gone` is kept per concept line.** `firmware-membership` and `author-claim` are facts of the node and the set alone, so the same set on another concept's line would be refused the same way. That line keeps its control. It matters only when the graph changed after the read, which is the only way a pressed control meets those codes.
7. **Two guards no test holds.** With the effect that clears the panel on a new reading (`WordConcepts.jsx:157`) removed, and with `go`'s `out` check (`:192`) removed, every test still passes. The second is covered by `useChange`'s own `busy`; the first is reached only when the card's read runs again without a move. Both are cheap to pin.
8. **No browser check in this round.** Light and Dark, 1024 px, 760 px and the 2 px outline on the head, the controls and the card were read from source and the drawing, not seen. Look at them on the local stack once the blockings are fixed.

### Harness friction

1. **A test's message named a check its assertion did not make.** MV7 says "Try again is aria-disabled while it goes, never disabled" and tests only `disabled`. Mutation and reading the assertions caught it, as the coverage-map gap did in story 9's review. A line in the test-plan template asking that each assertion's message match what it tests would catch this at Test Design.

## Verdict

**CHANGES_REQUESTED**

The read is honest. Built from `move-element`'s own helpers in its order, it offers what the operation takes and refuses what it refuses, reserved concepts included, and LM5 holds every row of 29 nodes to the operation. Its access, catalog row, counts and help follow the conventions, and its cost is written down. The page follows the guide closely: who sees the controls, the card and its chooser, the toasts, the panel in the card's place, `gone`, focus after each outcome, the narrow rule and the words; every new test fails on the code before it, and the changes to stories 7's and the sweep's suites weaken nothing. Two items block. A press made between a refusal's answer and its panel sends a second move or opens a second card, and the stale panel then lands over it. "Try again" carries no `aria-disabled` while its call is out, which AC3 and the test plan ask and MV7 does not check.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done`. (Not applicable in round 1: CHANGES_REQUESTED. See round 2.)
- [ ] Completion detection. (Not applicable in round 1. See round 2.)

## Round 2 (2026-12-15): PASS

**Diff:** `git diff 0746bcaa7..17d570d88`, one commit: `17d570d88` (the fixes: `list-element-moves.js`, `ChangeFailure.jsx`, `SetWhere.jsx`, `WordConcepts.jsx`, the catalog row, the three suites, a follow-ups row, the story's "Fixed after review 1" and "Recorded for design (review 1)", and the test plan's "Corrections made after review 1").

### Gates (run by reviewer on `17d570d88`)

- The full gate, `GATE_LABEL=review-move-10-r2 npm test`, read through `npm run gate:status`: `20261215T235947Z-19087-82a5 [review-move-10-r2] started 2026-12-15T23:59:47.534Z on 17d570d8 — FAIL, exit 1, 12925 passed, 3 failed, 662 skipped, 719/719 suites; failed: router-stream-limit-on-connect`. The three are the known macOS-only P1 to P3, as in round 1 and the builder's run `20261215T235327Z-68801-a80b`.
- The story's suites: `list-element-moves` 7, `tapestry-explorer-move-element` 12, `tapestry-explorer-sets-change` 16, `tapestry-explorer-change-lib` 56, `tapestry-explorer-delete-node` 15, `tapestry-explorer-wiring` 11, each with 0 failed.
- Every `test/tapestry-explorer*.test.js`, one by one: 66 suites, 813 passed, 0 failed (round 1's 810 and MV10 to MV12).
- Every move and set operation suite: batch-remove-relationship 10, create-set 36, its CLI suite 1, delete-set 31, firmware-set-links 16 (1 skipped), link-set 33, list-element-moves 7, list-elements-sets 13, list-set-links 13, list-sets 14, move-element 45, its CLI suite 1, remove-from-concept 36, remove-property 11, remove-relationship 7, set-schema 12, sets CLI 1, sets-reached 25, unlink-set 22, word-types-list-set-aside 7, writes-refuse-set-links 8. Then `loops-sweep` 41, `help-matches-answers` 24, `catalog-counts` 15 and `no-task-ids-in-operation-texts` 3. Each with 0 failed.
- `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- The UI build (`npx vite build` to a scratch dir outside the repo): built in 9.91 s.
- **The new tests pin the fixes.** In a scratch copy with round 1's `WordConcepts.jsx`, `ChangeFailure.jsx`, `SetWhere.jsx` and `list-element-moves.js` put back under round 2's tests, MV7, MV10, MV12, ST10 and LM4 fail. MV11 passes there, as it should, since round 1 already had `go`'s check of a press out; it fails once that check is removed (below).
- **Mutations**, each in the scratch copy and put back afterwards: `out` released before `settle` (round 1's shape) fails MV10; `go`'s `if (out.current) return` removed fails MV11; the panel-clear effect put back fails MV12; `off` dropped from the move panel's `ChangeFailure` fails MV7; `ChangeFailure` ignoring `off` fails MV7 and ST10; `SetWhere` passing no `off` fails ST10.
- **My repros**, rebuilt on the new page suite (`/private/tmp/claude-501/s/050996282270/scratchpad/rep10/test/repro10.test.js`): R1 shows "Try again" `aria-disabled` true while its retry is out; R2 sends one move, where round 1 sent two; R3 opens no second card and leaves working dogs' control closed. A fourth, R4, answers the held refusal's `lookup-nodes` read with a 500, a failed fetch and a 401: each time the panel shows CH54 with the code, one move in all, and the controls come back live.

### Blocking 1: a press between a refusal's answer and its panel: fixed

- `go` now keeps one promise in `out` for the send and `settle` together, the `lookup-nodes` read included, and sets `pending`, which `off` reads. Both are set in the same click handler as the send, before anything awaits, so no press can come between them. `toggle`, `go` and "Try again" return while `out` is held; every control, the card's buttons and "Try again" carry `aria-disabled`. The `finally` releases `out` and, if the card is still mounted, `pending`, whatever `settle` did.
- **No stuck path I could find.** `useChange.send` never rejects, and the guard means it never answers null here; `settle` returns early for a gate, an unmounted card and a null; `failureOf` reads through `readPage`, which catches a failed fetch and answers a 401, a 403 or a 500 without throwing, so a failed lookup ends in the CH54 panel (R4). If `settle` ever threw, the `finally` would still release the press.
- **No stale path I could find, and no token needed.** Each way round 1's late `settle` went wrong (a second move, a second card, a card closed under it) needs a press while the answer is still being settled, and every such press now does nothing. The card leaving the page is the one way left, and `settle`'s `mounted` checks before and after the lookup cover it. A new word draws a new card, since `OneWord` is keyed by the node.

### Blocking 2: "Try again" while its call is out: fixed

`ChangeFailure` takes `off`, false by default, and draws `aria-disabled={off || undefined}` on "Try again" only. With `off` false that renders nothing, so every other user draws as before: `ConfirmDelete`, `MoveRelationship`, `NewConceptForm`, `NewElementForm`, `NewRelationshipForm`, `NewSetForm` and `WordRelationships` pass no `off`, and their suites pass. The move panel passes `off`, and so does story 9's `SetWhere` with its `busy`. MV7 now checks `aria-disabled="true"` and no `disabled`, and ST10 checks the same on the Sets tab.

### The non-blocking items

- **NB1:** the read checks the assistant key before it looks the node up, as `move-element` does, so an unknown key with no key answers `not-installed`; LM4 asks both operations. The description, the schema and the catalog row now say a row's code is what `move-element` answers for any `to` it would otherwise take, and that a `to` failing its own checks answers that first. `help-matches-answers` and LM6 pass.
- **NB2:** `engineering-team/follow-ups.md` gains "Batch and page `graph list-element-moves`", with the statements per set and the shape the batching would keep.
- **NB5:** the page no longer passes the read's `author`; CH136 takes the page's author, and the code says why.
- **NB7:** the panel-clear effect is gone rather than pinned. I checked the builder's argument. The card's `value` changes only when its read lands: the first read, the refresh after a move (where `settle` clears the panel itself) and "Try again" after a failed read. A move never changes the word's concepts, so the panel's line is still there when the read lands. The effect could only have wiped a refusal shown while the read after an earlier move was still out, with its focus; MV12 holds that case. MV11 pins `go`'s check.
- **NB3, NB4, NB6 and NB8, recorded, not fixed.** Each stands as written in round 1, and the story's "Recorded for design (review 1)" says so. NB4 names the Architect of A12.7.

### Round 2 non-blocking

1. **The other "Try again" buttons still carry no `aria-disabled` while their retry is out.** The seven `ChangeFailure` users above keep the round 1 behaviour that Blocking 2 named for this card. `off` now exists, so wiring each one is a line; it belongs to their own stories, not this one.
2. **A 401 or 403 on the lookup reaches no gate.** `failureOf` (story 8's) reads a refused lookup as no name and shows CH54; R4's 401 left the page's status empty. The move itself was already answered, so nothing is lost but the sign-in prompt. The same holds for story 8's relationship panels.
3. **Still no browser check.** Light and Dark, 1024 px, 760 px, the 2 px outline and the focus on the panel and the head were read from source and the page suite, not seen. Look at them on the local stack before merging.

### Verdict

**PASS.** Both blocking findings are fixed, each with a test that fails on round 1's code. NB1, NB2, NB5 and NB7 are fixed the same way, with mutations that fail their tests. The press held through `settle` leaves no stuck or stale path I could find across four repros, R4 being the failed lookup. Dropping the effect and the token is sound for the reasons above. `ChangeFailure`'s other users draw as before.

### On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done`; its Linked artifacts already name this review.
- [x] Completion detection: reported in the chat, not here.
