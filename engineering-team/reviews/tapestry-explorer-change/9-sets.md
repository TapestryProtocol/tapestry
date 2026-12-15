# Review: Story 9, Make a set, put it under another set, take it out, and delete an empty one

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff origin/staging...HEAD` on branch `A12.11-sets` at `c7612a3e3` (story `8545aa0d9`, ADR `ca041c32d`, staging merged in `9ac38ba10`, failing tests `4129f267f`, implementation `5dd48229e`, the catalog row `c7612a3e3`).
**Story:** `engineering-team/stories/tapestry-explorer-change/9-sets.md` (its Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0009-sets.md` (Accepted)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/9-sets.test-plan.md` (with its "Corrections made at Implementation")
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, "Changing the graph: the pieces every change shares" ("Where a change control sits", "The edit form", "The chooser", "Saving, and saved", "The toast", "Fields that need a change", "A refusal", "Confirm before a destructive change", "Keyboard, focus and names", "A narrow window") and "Relationships, sets and moving an element" (its opening, "Sets (A12.11)", "Keyboard, focus, narrow width, Light and Dark"), decisions 17 to 19; words file section 4.9 (CH10, CH16, CH17, CH103 to CH126, CH142, CH143 and the shared CH strings); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/Sets.dc.html`, read as markup, its eight states.
**Verdict:** PASS after round 2 (see "Round 2" at the bottom; round 1 was CHANGES_REQUESTED)

## Quality gates (run by reviewer, not trusted)

All runs were made in the worktree `/Users/avinashburra/Developer/tapestry-sets-change` at `c7612a3e3`, clean before and after.

- [x] **The story's suites, one by one** (`node <file>`):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/list-set-links.test.js` (LK1 to LK12) | 12 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` (CL38 to CL44 and CW8 among them) | 52 | 0 |
  | `test/tapestry-explorer-sets-change.test.js` (ST1 to ST15) | 15 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4) | 11 | 0 |
  | `test/tapestry-explorer-lib.test.js` (W2) | 8 | 0 |

- [x] **Every `test/tapestry-explorer*.test.js`**, one by one: 63 suites, 768 passed, 0 failed. Stories 4 to 8's suites pass with the shared changes.
- [x] **The set operations**, every `test/operations/graph/*set*` suite: create-set 36, create-set through the CLI 1, delete-set 31, firmware-set-links 17, link-set 33, list-elements-sets 13, list-set-links 12, list-sets 14, set-schema 12, sets through the CLI 1, sets-reached 25, unlink-set 22, word-types-list-set-aside 7, writes-refuse-set-links 8, each with 0 failed. `test/operations/help-matches-answers.test.js` 24 and `test/operations/graph/word-link.test.js` 39, each with 0 failed.
- [x] **`npm test`, the full gate** (`GATE_LABEL=review-sets-9`). `npm run gate:status -- --label review-sets-9`:
  `20261215T213116Z-77532-cf04 [review-sets-9] started 2026-12-15T21:31:16.227Z on c7612a3e — FAIL, exit 1, 12837 passed, 3 failed, 662 skipped, 711/711 suites; failed: router-stream-limit-on-connect`.
  The three failures are that suite's P1, P2 and P3, the known macOS-only failure. No failure comes from this diff.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **The UI build:** `cd ui && npm ci && npx vite build --outDir <scratch dir outside the repo>`: built in 9.22 s, with only the existing chunk-size warning.
- [ ] **No browser check.** The brief forbids starting servers, so Light and Dark, 1024 px, 760 px and the focus outline were read from `explorer.css` and the drawing, not seen (Non-blocking 10).
- [x] **Reproductions, outside the repo:** `/private/tmp/claude-501/s/050996282270/scratchpad/repro9/repro.test.js`, the page suite's own harness (its lines 1 to 934, with absolute paths) and three tests: R1 (Blocking 1) and R2 (Blocking 2) fail, and R3 prints where focus goes after a take-out (Non-blocking 1). It changes no file of the branch.

## Spec adherence

- [x] AC1 by ST1, ST2, CL38, LK1 to LK12; AC2 by ST3, ST4, CL39; AC3 by ST5, ST6, CL40; AC4 by ST7 to ST9; AC5 by ST10, CL41; AC6 by ST11 to ST13, CL42, CL43; AC7 by ST14, ST15, CL44; the words by CW8.
- [x] Strings are verbatim. I read each new `WORDS` entry (CH10, CH103 to CH126, CH143) against section 4.9; CW8 holds them to the file.
- [x] No page shows an operation's message, a design number or a command name: every ST test checks `secretShown`, and `setOutcome` passes on only kinds, codes and `input`.
- [ ] **AC4, "or 'No set' (X148) when it sits in none"**, is not built in the card (Blocking 1).
- [ ] **AC6, the confirm card from the dry run**, can be left waiting for an answer that never comes (Blocking 2).
- [ ] **ADR Decision 11's where card** (a hairline, `--radius-lg`, `gap: var(--space-3)`) is not built (Blocking 3).
- [x] The Deviations are honest and each is reasonable: `refresh`, `useSetLinks`' signature, the form opening once `list-sets` is in, CH108 for an empty name, how a stray leaves, `explorer-col-controls`, the toast's `action` place, and the refused links kept while the page is open.

## ADR adherence

- [x] Option A as decided: a new read, `list-set-links`, built from the operations' own pieces.
- [x] **delete-set's behaviour is unchanged.** `targetRefusal` in `_setTarget.js` is the old inline check moved whole: `changedElsewhere`, `kindOf`, `wiredAsCore`, `notASet` with the same words, `refuseUnlessOwn` (its refusal returned, any other error thrown), then `firmwareSetOf` with the same message. `delete-set.js` throws what it answers, and only after `requireInstalled`, the locks and `nodesWhole`, as before. Its refusals list still names `NOT_A_SET` and `FIRMWARE_NODE`, now imported. All 31 of its tests pass, and the other set suites with them.
- [x] **The read tells the truth for the codes it reports.** It reads its targets as delete-set does: `nodesWhole`, `N.factsOf` (what `D.factsFor` calls), and `conceptsFor` over the page's keys, whose per-key addresses are the same as for one key. Its links are the holders through `PROP`, with each holder's own `uuid`, which is all `isFirmwareLink` reads; `peerClaim` gets the set as `S.nodeOf` reads it, as `unlink-set` gives it. A link both firmware's and a peer's carries both facts, and the page hides CH113 for either, as `unlink-set` refuses `firmware-link` first. LK8 asks the two operations about every row and link of a second copy of the seed. Two edges where `null` or a bare link does not mean "the operation takes it" are Non-blocking 6 and 9.
- [x] **The read's declaration follows the catalog's conventions.** `kind: 'read'`, `access: 'owner-and-admins'`, `concept` required, `limit` and `cursor` from `reads.js`, paged in tapestryKey order with `total` and a cursor bound to the concept, `refusals` `unknown-node`, `not-a-concept`, `invalid-cursor`, a result schema with `nullable` where the convention uses it, no `pov` with the reason given. Its description and summary name no story, task or ADR; the catalog row names the story, as its neighbours do.
- [x] The catalog row, "At a glance" (103 to 104 operations, graph reads 39 to 40) and the skill's Read row and reading line agree; LK12 holds them.
- [x] `rowEnd`, `rowAfter`, `tableClass`, Toast's `action`, ConfirmDelete's `titleTag`, `listRows` and `blockedLines`, DeleteControl's `words` and `useReadAll`'s `refresh` are each absent or the old value by default, so every other table, toast, confirm and read draws as before. Stories 4 to 8's suites pass.
- [x] Files match the implementation notes; no new dependency.

## Concept-graph integrity

- [x] No handle is composed in product code; every key comes from a read or an answer. No pubkey literal.
- [x] No concept definition changes, so no firmware reinstall (ADR Consequences).
- [x] The page reads only what the operations serve.

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] **Who sees the controls.** `canChange('owner-and-admins', role)` gates the head control, the links read, `rowEnd`, `rowAfter` and the table's class. A reader sees the tab as before and sends no links read (ST2).
- [x] **`withLinks` is never sent:** the delete sends `{ set }`, the dry run `{ set, dryRun: true }` (`SetsTable.jsx:146`, `:154`).
- [x] **A `null` from `useChange.send` never reads as unreached.** The form (`NewSetForm.jsx:60`), the where card (`SetWhere.jsx:69`) and the delete (`SetsTable.jsx:127`) each return on it. In the delete it combines with the run counter into Blocking 2.
- [x] **The where card's changes, one at a time.** `send` returns while either call is out, and the card's controls are `aria-disabled` or disabled meanwhile (ST8).
- [x] **The refusal turns the card into the CH118 panel alone** (`SetWhere.jsx:102-115`), focus on the section, CH114 as the way on for `not-empty`, and the line's CH113 gone after `firmware-link` or `peer-link`. Story 8's round-1 mistake does not repeat.
- [x] **The narrow layout is built** (`explorer.css:3074-3102`): under 1024 px the writer's table is a grid, the controls cell takes its own line at the row's start, and the where and confirm rows span it. ST14 pins it only weakly (Non-blocking 2).
- [ ] **Focus after a take-out or a put-in** (Non-blocking 1).

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] The head row: CP4 at the left, CH10 at its right end, `tabIndex` -1; CH10 not drawn while the form is open, as the drawing has it.
- [x] The form: CH103, Name with CH16 and focus, CH17 with the slug in mono, Description a text area, CH104's chooser on the superset with X183 on its row and CH143, CH105 then Cancel, CH32 with every control off, the toasts CH106 and CH107 with their links, CH108 and CH109 under their fields, the panel at the form's top otherwise.
- [x] The row's controls: CH110 then CH111, only on the concept's own sets, CH111 only where `deleteRefused` is null; CH110 open with `aria-expanded` and `explorer-control-open`.
- [x] The where card's changes go at once; CH115, CH116 and CH117 with "Delete {name}…" before "See the change"; the stray keeps its row with "No set" in the table.
- [x] The delete: the confirm in a row under the row, an `h3` CH55 with focus, CH56, the rows with the type in mono, CH142, CH57, CH58, CH59 and CH60; blocked, CH50 with one line per code; deleted, CH126 and focus on the head row.
- [ ] The where card with no holder, and its box (Blockings 1 and 3).

## The builder's interpretations

1. **Taking a set out of a holder in another concept is allowed.** Supported. "Sets (A12.11)" says the card "lists each set the row's set sits directly in, one row each, with the control CH113 at its right end", with no limit. Decision 18 limits the chooser, so putting in, and its reason (every element below must then fit the other concept's JSON Schema) does not apply to taking out.
2. **The chooser allows loops.** Supported by the letter: the guide leaves out "the set itself and the sets it already sits in", nothing more, and `link-set` takes a loop and answers `loop`. The design never weighed it, and the page says nothing of the loop it closed (Non-blocking 5).
3. **Already-linked and already-unlinked show no toast.** Contradicted in spirit: "Saving, and saved" says that when the operation answers that nothing changed, "the toast says so". The words file has no line for either, and the Explorer may not invent one, so silence is the right build until the words come. Accepted as the ADR's recorded debt (Non-blocking 3).
4. **A stray set keeps its row.** Supported. CH117's control "opens the delete confirmation on its row", which needs the row, and the drawing's state 5 shows the row with "No set" in "Sits inside".
5. **CH119's count includes child rows of every kind.** Supported. It is what `unlink-set`'s `holdsOf` counts (every node a class-thread link runs to, a superset among them), so the sentence says what the operation weighed, in W6 and X94's words.
6. **CH108 is reused for an empty name.** Supported. The guide gives an empty set name no line of its own, and CH108's first clause ("needs a letter or digit") is true of an empty name.
7. **The delete confirm card lists memberships.** Supported. "Confirm before a destructive change" says the list comes from the dry run, "so it lists exactly what the operation will take", and CH58's fixed sentence holds only then. The Sets subsection's parenthetical names the common rows, not the only ones.

## Findings

### Blocking

1. **`ui/src/pages/explorer/SetWhere.jsx:120-136`: the card "Where {name} sits" never reads "No set" (X148).** The list is `holders.map(...)` and nothing else, so a set that sits in no set gets an empty list. AC4 says the card lists each holder "or 'No set' (X148) when it sits in none", "Sets (A12.11)" says "When the set sits in no set, the list reads 'No set' (X148)", and the drawing's state 5 ("Taken out, now in no set", `Sets.dc.html:170`) draws that one line. The test plan maps the clause to ST9, which checks only the table's "Sits inside" cell.
   **Failure scenario:** a writer takes herding dogs out of working dogs, its last set. The card stays open, as it should, and reads only "Where herding dogs sits" over the button "Put herding dogs in another set", with nothing between; closed and opened again on the stray, the same. Reproduced: R1 prints `"Where herding dogs sitsPut herding dogs in another set", without "No set"` both times.
   **Asked change:** with no holder, one line reading X148, as the drawing has it; and an assertion in ST9 (or ST7) that fails without it.

2. **`ui/src/pages/explorer/SetsTable.jsx:126-147`: a second "Delete {name}…" while a dry run is out leaves the new confirm card waiting for good.** `runDry` bumps `run.current` and then calls `dry.send`, which answers `null` while the first call is out, so `settle` returns on it; when the first answer comes, its `mine` no longer equals `run.current`, so `settle` drops it too. Nothing else is sent. The same happens for one row: press CH111, Esc (which bumps the counter), CH111 again inside the round trip.
   **Failure scenario:** on a slow graph a writer presses "Delete herding dogs…" and then, before its dry run answers, "Delete show dogs…". The card under show dogs shows CH55 over still skeleton bars, with no list, no panel and no button, and it never changes; Esc or a second press is the only way out. Reproduced: R2 holds the first dry run, presses both, releases it, and reads `dry runs sent ["tk-herding"]; the show dogs card reads "Delete show dogs?": no list, no panel, no button`, unchanged 100 ms later.
   **Asked change:** when a dry run is already out, keep that call's promise and await it again before sending for the new row (as `useDeleteWord` does, the pattern `useChange.js:11-13` names), or keep one `useChange` per run; then a test that holds the first dry run and finds the second card resolved.

3. **`ui/src/pages/explorer/explorer.css:3107-3135`: the where card is not drawn as a card.** ADR Decision 11 says `.explorer-set-where` has "a hairline, `--radius-lg`, a column with `gap: var(--space-3)`", and the drawing's states 4 and 5 (`Sets.dc.html:120-128`, `:166-174`) draw a box with a 1 px border, `--radius-lg`, `--space-4` padding and `--space-3` gap, each line at least 44 px high between hairline rules. The built rule has no border and no radius, `gap: var(--space-2)`, padding `var(--space-2) 0`, and lines with no height or rule. The Deviations do not mention it, and ST14 checks only `max-width`.
   **Failure scenario:** opened, the card's title, its lines and CH114 sit loose in the table row, with no edge to tell them from the rows around them, where the guide calls it a "card in place" and the delete confirm next to it is drawn as one.
   **Asked change:** the box and lines as Decision 11 and the drawing have them, tokens only, and a check in ST14 for the border and the radius.

### Non-blocking

1. **Focus after a change in the where card.** After a take-out (`SetWhere.jsx:73-82`) nothing takes focus, and the CH113 that had it goes with the re-read; R3 records no focus call. After a put-in, the chooser button gets `disabled` while `link-set` goes (`SetWhere.jsx:96`), which takes focus off it. A keyboard reader then starts again from the top of the page. Focus on the card's title after each answer would keep the place, and `aria-disabled` on the button, as the take-out lines have it, keeps focus there.
2. **ST14's narrow check asks only that a rule exists** under 1024 px for `.explorer-set-controls`, not that it moves the cell to its own line at the row's start; and the empty controls cell of the superset's and the other rows still takes a thin line (`explorer.css:3093-3098`), where Decision 11 and the test plan say "an empty cell takes no room". `td.explorer-set-controls:empty { display: none; }` in the media rule, and assertions on `grid-column` and `justify-self`, would close both.
3. **`already-linked` and `already-unlinked` show no toast.** Ruled above (interpretation 3). The words file needs a "Nothing changed" line for each; a follow-up for the design.
4. **CH123 and CH125 for a count of one** read "1 fields take their values from {name}" and "{name} has 1 other relationships". The code uses the words file as it stands, as the ADR says; the words file needs the singular forms (a follow-up for the design).
5. **A put-in that closes a loop** reads CH115 like any other, and `link-set`'s `loop` goes unread. Ruled above (interpretation 2). The owner may want the chooser to leave out the sets below the row's set, or words for the loop.
6. **`list-set-links`' description overclaims for a set past 10,000 relationships.** It says a `null` `deleteRefused` means the dry run "answers would-delete or blocked", but `carryOut` refuses `too-many-relationships` first (`_removal.js`, the `counted > CAP` check before the reasons), dry run included. A set with more than 10,000 relationships, such as that many elements, gets CH111, and the dry run then reads CH54 where CH122 would help. Say so in the description and the catalog row.
7. **The read's statements per set.** For each row it runs `wiredAsCore` (twice for a set), `S.nodeOf`, and the tag read for a peer's lettered set, so a page of 200 sets is some 600 statements. Fine for today's graphs; worth batching when a concept's sets grow.
8. **The form's chooser while the links read is out or failed** lists only the superset (`SetsTable.jsx:68`, `places` null), and the form opens all the same.
9. **A holder that is no set or a Properties Set.** The read reports no holder kind, so such a holder's line shows CH113, which `unlink-set` refuses `not-a-parent` or `properties-set` every time. Only an import could make that link, since `link-set` refuses it; a `parentKind` fact would close it.
10. **No browser check in this round.** Light and Dark, 1024 px, 760 px, the 2 px outline on the head row, the where card's title and the confirm's title were read from source and the drawing, not seen. Look at them on the local stack once Blocking 3 is fixed.

### Harness friction

1. **A coverage-map row named a test for a clause the test does not ask.** The plan maps AC4's X148 to ST9, which checks only the table's cell, and maps Decision 11's card to ST14, which checks only `max-width`: the same kind of gap story 8's review named for its narrow layout. A line in the test-plan template asking that each clause of an AC map to an assertion would have caught Blockings 1 and 3 at Test Design.

## Verdict

**CHANGES_REQUESTED**

The read is honest and well built. It moves delete-set's check of its target whole into `_setTarget.js` with no change to delete-set's answers, and LK8 holds its facts to both operations. The page follows the guide closely: who sees the controls, the form and its chooser, the toasts, the refused card that becomes the panel alone, the delete confirm and its blocked lines, the narrow grid, the stray, and the words; the shared pieces leave stories 4 to 8 as they were. Three items block. The where card never reads "No set", which AC4 and the drawing's state 5 ask. A second delete press while a dry run is out leaves a confirm card that never resolves. The where card is drawn with none of the box ADR Decision 11 and the drawing give it.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done`. (Not applicable in round 1: CHANGES_REQUESTED. See round 2.)
- [ ] Completion detection. (Not applicable in round 1. See round 2.)

## Round 2 (2026-12-15): PASS

**Diff:** `git diff 44371c426..02992dbd7`, three commits: `0f2bb13a2` (design: CH123 and CH125 gain a form for one; CH144 and CH145, the toasts for `already-linked` and `already-unlinked`), `1eb4fb4e7` (the fixes: `_removal.js`, `list-set-links.js`, `explorerChange.js`, `explorerWords.js`, `SetChooser.jsx`, `SetWhere.jsx`, `SetsTable.jsx`, `explorer.css`, the three suites, the story's "Fixed after review 1" and the test plan) and `02992dbd7` (ADR 0009 Decision 1 amended in place for `parentRefused` and `too-many-relationships`).

### Gates (run by reviewer on `02992dbd7`)

- The full gate, `GATE_LABEL=review-sets-9-r2 npm test`, read through `npm run gate:status -- --label review-sets-9-r2`: `20261215T221048Z-47217-7bd7 [review-sets-9-r2] started 2026-12-15T22:10:48.938Z on 02992dbd — FAIL, exit 1, 12839 passed, 3 failed, 662 skipped, 711/711 suites; failed: router-stream-limit-on-connect`. The three are the known macOS-only P1 to P3, as in round 1 and the builder's run `20261215T220249Z-82955-659c`.
- The story's suites: `list-set-links` 13, `tapestry-explorer-change-lib` 52, `tapestry-explorer-sets-change` 16, `tapestry-explorer-wiring` 11, `tapestry-explorer-lib` 8, each with 0 failed.
- Every `test/tapestry-explorer*.test.js`, one by one: 63 suites, 769 passed, 0 failed.
- Every `test/operations/graph/*set*` suite: create-set 36, its CLI suite 1, delete-set 31, firmware-set-links 17, link-set 33, list-elements-sets 13, list-set-links 13, list-sets 14, set-schema 12, sets CLI 1, sets-reached 25, unlink-set 22, word-types-list-set-aside 7, writes-refuse-set-links 8. The suites of every other module that imports `_removal.js` (`delete-node.js`, `delete-concept.js`): delete-node 40, delete-node-dry-run 13, its CLI suite 1, delete-concept 58, its CLI suite 2. `help-matches-answers` 24 and `word-link` 39. Each with 0 failed.
- `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- The UI build (`npm ci`, then `npx vite build` to a scratch dir outside the repo): built in 19.09 s.
- **The new tests pin the fixes.** In a scratch worktree with round 1's eight code files put back under round 2's tests (removed afterwards), ST8, ST9, ST12, ST14 and ST16 fail, CL38, CL42 and CW8 fail, and LK3 and LK13 fail.
- **My repros**, rebuilt on the new page suite (`/private/tmp/claude-501/s/050996282270/scratchpad/repro9/repro2.test.js` and `repro3.test.js`): R1 and R3 pass. R2 is ruled on below. Three more races on the `dryOut` path pass: three presses while the first dry run is out (the last card reads its own answer, and only the first and last rows' dry runs are sent); CH111, Esc, CH111 on one row inside the round trip (the card reads CH56, two dry runs); and a second row's press closed again while it waits (no card opens, one dry run).

### Blocking 1: "No set" in the where card: fixed

`SetWhere.jsx` draws one line reading X148 when the set has no holder, in the list, as the drawing's state 5 has it. ST9 checks it right after the take-out and again after the card is closed and opened on the stray. R1 passes.

### Blocking 2: a dry run sent while another is out: fixed

- `SetsTable.jsx` `runDry` bumps the counter, then waits on `dryOut` while a dry run is out, returns if the counter moved on meanwhile (a close, or a press on another row), and only then sends; the promise it keeps clears itself once it answers, only if it is still the one kept. `useChange.send` clears its own `busy` before it resolves and never rejects (a failed fetch is caught and answered), so the waiter's send always goes out and `dryOut` never sticks. Every caller of `dry.send` goes through `runDry`, the toast's "Delete {name}…" included.
- **On the builder's claim about R2.** The builder is right about R2's second check. Show dogs holds an element in the fake graph, so its dry run answers `blocked`, and the card that settles on CH50 with CH122 is the right answer; R2's second check flagged any settled card that did not read CH56. Its first check accepted a panel or a button, and it was that check that failed in round 1, on a card that never left its bars, so the bug was real. ST16, which holds show dogs' dry run and presses herding dogs, asks the right question, and my three races above agree.

### Blocking 3: the where card's box: fixed

`.explorer-set-where` now has `box-sizing: border-box`, a `--line-1` border in `--border-hairline`, `--radius-lg`, `padding: var(--space-4)` and `gap: var(--space-3)`; each line is `min-height: var(--control-h)`, between hairline rules (top on the first, bottom on each), centered, with the take-out control at its end. Tokens only; both tokens exist in `explorer-own-tokens.css` and `explorer-tokens.css`. ST14 checks each rule.

### The non-blocking items

- **NB1:** `SetChooser`'s `off` sets `aria-disabled` and a no-op `onClick` on the button, so a press while a call goes opens nothing and focus stays; `disabled` is still passed through for the form's use. After a take-out, a `same` take-out and a `left` take-out, focus goes to the card's title. R3 now records the title's focus.
- **NB2:** `td.explorer-set-controls:empty { display: none; }` inside the narrow media rule; ST14 also reads `grid-column: 1 / -1` and `justify-self: start` there.
- **NB3 and NB4, wired verbatim.** I compared each quoted string in the words file's CH123, CH125, CH144 and CH145 rows with `WORDS`: all four equal, the two forms of CH123 and CH125 in order. `setBlockedLines` takes `forms[0]` for a count of one and `forms[1]` otherwise; CH124 and CH122 are as before. `SetWhere` shows CH144 for a `same` put-in and CH145 for a `same` take-out, with Close alone. CL42, CW8, ST8, ST9 and ST12 check them.
- **NB6, looked at hard.** `_removal.js` gains `countsOf`, a new function, and exports `CAP`; `countOf`, `carryOut` and everything else are unchanged, so delete-set, delete-node and delete-concept behave as before, and their suites pass. `countsOf` runs `countOf`'s own statement with the key returned and grouped, so each set's count is what `carryOut` weighs first for a delete of that set alone. `list-set-links` reports `too-many-relationships` only when the target check takes the set, which matches delete-set's order (target check, then `carryOut`). The read does not count the set's tags' relationships, which `carryOut`'s second check adds; the description, the catalog row and the ADR's amendment say so. LK13 builds a set past the bound and one under it and holds each to delete-set's dry run.
- **NB9, looked at hard.** `parentRefusal` reads the holder with `S.nodeOf` and answers `not-a-parent` for `kindOf` other, else `properties-set` when `isPropertiesSet`, else null. That is `requireEnds`' order for the parent. The set-side checks that come before it in `requireEnds` (`not-a-set`, and the set's own `properties-set`) never apply to a row that shows CH113, since `setPlaces` gives take-out lines only to the concept's own sets, of kind set and not core. So the fact is truthful for every line that could show CH113. `setPlaces` leaves out each holder with `parentRefused`. LK8 holds each link with the fact to `unlink-set`'s answer, LK13 builds a card-set holder, and CL38 checks the rule.
- **NB5 and NB8, recorded, not fixed.** Both stand as written in round 1 and in the story's "Fixed after review 1". A loop's words are a design follow-up; the superset alone in the form's chooser while the links read is out is a choice the owner may revisit.

### Round 2 non-blocking

1. **The read's statements per link grew.** `parentRefusal` adds `S.nodeOf` and `isPropertiesSet` for each holder, on top of round 1's NB7. Still fine for today's graphs; the same batching would cover it.
2. **Still no browser check.** Light and Dark, 1024 px, 760 px, the where card's new box and hairlines, the head row's 2 px outline and the titles' focus were read from source and the page suite, not seen. Look at them on the local stack before merging.

### Verdict

**PASS.** The three blocking findings are fixed, each with a test that fails on round 1's code, and NB1 to NB4, NB6 and NB9 are fixed the same way. The `_removal.js` change only adds a function and an export, and every remover's suite passes. `parentRefused` answers what `unlink-set` refuses on every line that could show a take-out. The `dryOut` wait has no stuck or stale path I could find, across five races. The new words equal the words file.

### On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done`; its Linked artifacts already name this review.
- [x] Completion detection: reported in the chat, not here.
