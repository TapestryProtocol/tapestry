# Review: Story 1, Open the Explorer and see every concept (rounds 1 and 2)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-09
**Diff:** `git diff 811d08642..HEAD` on branch `feat/tapestry-explorer-first-version`, HEAD `b642955b7`. The story (`8f8ca694e`) and the ADR (`811d08642`) passed their gates. Three commits are under review:
- `440e9f1ae`: the test plan and the failing tests. Six new suites (`test/tapestry-explorer-{gate,lib,menu,page,tokens,wiring}.test.js`), two operations suites (`test/operations/graph/list-concepts.test.js`, `list-concepts-agent-through-cli.test.js`), the seed helper `test/helpers/conceptListGraph.js`, the `jsxRender` changes, the catalog-count pins in five operations suites, C6 in `appearance-setting` (`/explorer` joins the design family), `test/registry.js`, and three ledger rows on the test helpers' limits (`2026-12-09-menu-esc-test-unkeyed-siblings`, `2026-12-09-ops-harness-misses-relay-reads`, `2026-12-09-shared-css-parser-skips-at-rules`).
- `d9bf2a0a7`: the implementation. The read `graph list-concepts` with `_conceptParts.js`, the C1 comment in `src/operations/reads.js`, three pure modules in `src/lib`, the page under `ui/src/pages/explorer` with the design-system pieces under `ds/`, the menu changes, the route, the pre-render paint, `scripts/explorer-tokens.js`, one ledger row (`2026-12-09-explorer-design-system-sync`), the catalog and `docs/STACK.md`, the story's Evidence and Deviations, and ADR Amendment 1. It changes no file under `test/`: `git diff 440e9f1ae d9bf2a0a7 -- test/` is empty.
- `b642955b7`: the ADR's Measured section and Amendment 1 item 4.

**Against:**
- story [`1-open-the-explorer-and-see-every-concept.md`](../../stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md): its seven acceptance criteria, its Evidence and its Deviations;
- ADR [`tapestry-explorer-read/0001`](../../decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md): Decisions 1 to 8, the Implementation notes, Amendment 1 (four items, which the owner has not yet ratified) and the Measured section;
- test plan [`1-…test-plan.md`](../../stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md);
- the product guides the story binds: `product-team/guides/tapestry-explorer-design-guide.md`, `tapestry-explorer-design-words.md` and `tapestry-explorer-style-guide.md`.

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the wrapper `tmp/explorer-1/safe-run.sh`: stub `curl` and `docker` first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a dead port, and `TAPESTRY_CONTAINER` unset. The eight reviewers under Method read files only. They ran no test, server, browser or network call.

**Method.** Eight reviewers, one angle each, read the diff independently: the acceptance criteria, the ADR, the server read, the page, the product words and looks, test quality, hygiene, and the records. They reported 16 findings. A skeptic then tried to refute each finding, and two skeptics tried each blocking one. The skeptics refuted 5 and upheld 11, and two pairs of the 11 are duplicates. That leaves the 9 findings below. I checked each upheld finding against the cited lines before writing it here.

**Independent check.** Before the commit, three checkers who are not the reviewers read this file for its claims, its findings and its language. I verified each of their findings against the sources and folded in every one that held. That corrected line numbers, counts and commit contents, and it raised the browser-run finding to Blocking 2: the reviewer role says to mark CHANGES_REQUESTED a claim the Reviewer cannot verify. The 9 findings are 2 blocking and 7 non-blocking.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261210T013103Z-23301-8a40`.** `npm run gate:status -- --label explorer-1-review` reads: `20261210T013103Z-23301-8a40 [explorer-1-review] started 2026-12-10T01:31:03.593Z on b642955b+dirty — PASS, exit 0, 4057 passed, 0 failed, 165 skipped, 243/243 suites`.
  - **The list** comes from the diff, by a script of mine (`tmp/explorer-1/review/derive.js`, gitignored), following ledger row `2026-11-21-scoped-gate-lists-built-by-hand`. It takes CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source holds a changed file's path or a name the change touched. That gives 105 registered suites; `operations.test.js` runs its 138 files as suites of their own, so 243 ran. I left out `event-tagging-firmware-seed`, which calls a live address whatever the environment says.
  - **The story's own suites:** `tapestry-explorer-gate` 19/0/0, `-lib` 8/0/0, `-menu` 11/0/0, `-page` 35/0/0, `-tokens` 9/0/0, `-wiring` 11/0/0, `operations/graph/list-concepts` 20/0/0 and `list-concepts-agent-through-cli` 1/0/0 (passed, failed, skipped).
  - **The suites the story edited:** `appearance-setting` 16/0/0, `operations/graph/declare-shared` 14/0/0, `enumerate` 31/0/0, `list-misfits` 25/0/0, `mark-field` 17/0/0, `operations/rules/check-brain` 66/0/0.
  - **Registry, ledger and catalog:** `gate-result-record` 34/0/0, `harness-lint` 85/0/0, `ledger-row-ids` 6/0/0, `stack-free-npm-test` 6/0/1, `operations` 49/0/0, `external-cli` 53/0/0, `openapi-coverage` 13/0/0, `openapi-document` 10/0/0, `admin-action-sweep` 9/0/0, `admin-action-sweep-access` 13/0/0.
  - **The 165 skips** sit in 26 suites that need a live stack, a container or a scratch slot. None is in the story's own suites.
  - **"dirty"** is one untracked entry: a `node_modules` link to the main checkout's install, which the suites need. I removed it before committing this review.
  - **The stubs** printed 7 lines, each `safebin: docker refused`, from the goal-screen suites (`break-a-goal-into-pieces`, `capture-a-goal-and-see-it`, `show-the-four-on-the-goal-screens-that-already-exist`, `teach-it-what-matters`, `the-proposal-loop`). The Implementer's run printed the same 7. No `curl` refusal.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)`, before I wrote this file and after.
- [ ] `npm run test:playwright`: not run. The ADR's Implementation notes ask for a hand browser run with every `/api` route mocked, which the story's Evidence records in part (Blocking 2).
- [ ] _Lint not configured; skipped._
- [ ] _Typecheck not configured; skipped._
- [ ] _Build not configured; skipped._

## Spec adherence

- [x] **Entry.** M1, M2, U5 and H1 render the entry for the owner and an admin and hide it from every other reader; M4 checks all three menus. S1 checks the route and the `/explorer` address; P10 and P12 check the page opens on the Concepts table.
- [x] **Role check.** P1 checks X21 alone, with no role line and no read of the graph. P2 checks X212 with "Try again", which runs one more check. G2 and G3 cover the gate's states.
- [x] **Top bar and account menu.** P4 checks the order left to right and the web address as plain text; P5 checks X3; P6 checks X6 under "Searching as" and the three Appearance choices. P7 and S4 check that a change of point of view leaves every row and count as it was.
- [x] **Refusal, signed in.** P8 checks X22, X24 and X25, the top bar alone, no read of the graph and a menu that still offers "Sign out". P22 covers another way in, a counts read's 403 on an admin's page, and P25 covers "Sign out" from the refusal, which ends at X26.
- [x] **Refusal, signed out, and X29.** P9 checks X26, X27 and "Sign in", and P31 checks the one filled button. P10, P11 and P35 check the sign-in and the return. P21, P24, P26 and P32 check X29. The browser run did not reach X29 (Blocking 2).
- [~] **The Concepts table.** P12 checks K1, the title, the one card, CP1 and the headings, and that no row marks its author. P13 checks the point of view `everyone`, the limits and the cursors. LC3, LC5, LC10 and LC11 check rows, order and the D7 and D43 counts against hand counts on the seed. **Open:** the check figures (92 rows; physics glossary entry 32, 16 and 55; dog 1, 1 and 1). ADR Consequences say the review confirms them on the owner's instance with the owner. That instance does not run this branch yet, so the confirmation waits for round 2 and the owner.
- [~] **Designed states.** P16 (X85 over the still skeleton rows), P17 (X43 in the card and "Try again"), P15 (a bar in each count cell), P14 (0 and 1,234 as text), P18 and P19 (X40 under the strip, whose "Try again" reads the counts alone), P28 (no alert outside the main area) and P20 (L16). The looks in Light and in Dark rest on the browser run, which leaves four of them unrecorded (Blocking 2).
- [x] **No behaviour beyond the story,** except what the ADR, Amendment 1 and the Deviations record. Nothing on the Out of scope list is built.

## ADR adherence

- [x] **Files match the Implementation notes.** The read sits in `src/operations/catalog/graph/` and uses the `R.*` helpers, `types()` and `countElements` from `_walk.js` unchanged. `routeAccess.js`, `src/api/openapi.yaml`, `/summaries` and `ui/src/utils/conceptCounts.js` are untouched.
- [x] **Layering.** The pure modules sit in `src/lib`, reach the page through Vite aliases (`ui/vite.config.js`), and run in node suites without rendering. The page sits under `ui/src/pages/explorer`, and every rule in `explorer.css` is scoped under `.explorer`.
- [x] **No new dependency.** `package.json`, `package-lock.json` and `ui/package.json` are unchanged.
- [x] **Decision 1, the read.** The rows statement, the order, the keyset over `[name, tapestryKey]` with nameless concepts last, the scope `scopeOf([counts, pov.name])`, the inputs, the result and the refusals match. I worked the cursor's `WHERE` (`list-concepts.js:55-58`) through Cypher's nulls by hand and it holds. The limit enters the text only after an integer check, in `run()` and in `pageOf()`.
- [~] **Decision 5, the account menu.** Esc returns focus to the button only when focus is inside the menu or on nothing (Blocking 1).
- [x] **Amendment 1.** Each of its four items describes the code as built.
- [x] **Measured.** Its 152 statements per page match the code: one total, one page and three walks for each of 50 rows; `resolvePov` reads nothing for `everyone`.

## Concept-graph integrity

- [x] **Handles.** No handle or key appears as a literal in code. Relationship types come through `relAlias` (`types()` and `rel()`), and none appears as a literal.
- [x] **Firmware.** No concept definition changed, so no reinstall is due.
- [x] **Orientation.** The read counts by the ADR's own rule, and its declaration says how its count of properties differs from the counts in `graph describe-concept` and `/summaries`.

## Things tests can't catch

- [x] **No secrets.** The only 64-hex strings in the diff are the seven sha256 digests in `ui/src/pages/explorer/ds/SOURCE.md`, and each matches its file. No assistant key, no `nsec` or `npub`. Tests generate their keys.
- [x] **No debug output.** No `console` call, `debugger` or commented-out code in `src`, `ui/src` or `scripts`, except the token script's one "wrote" line.
- [x] **No names, hosts or ticket ids.** The test host is `graph.example.test`.
- [x] **Races.** Each role check raises `checkNumber`, a `live` flag drops answers after unmount, and a new visit re-keys `ConceptsTable`, so an answer from an earlier visit cannot land in a new one.
- [x] **Injection and access.** No input but `limit` reaches the Cypher text, and `limit` enters only after the integer check. The cursor's position, the key and the point of view go in as parameters. The read is `owner-and-admins`, as the other 49 built operations are.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling. A person runs `scripts/explorer-tokens.js` by hand to write a stylesheet, as Decision 7 says. No build step runs it.

## Product-guide adherence

- [x] **Copy.** All 23 word ids the story uses (K1, CP1, X1 to X3, X5, X6, X21, X212, X22, X24 to X29, X33, X40, X43, X84, X85, X86, L16) match the words file exactly, and no JSX file under `ui/src/pages/explorer` outside `ds/` holds a literal string. The one in `ds/`, `Wordmark.jsx`'s alt text "Brainstorm", comes with the design system as published (Decision 7).
- [~] **Design-guide patterns.** Every `var()` resolves, the CSS holds no colour literal, and the designed states exist. Two departures go unrecorded (Non-blocking 5 and 7).

## Findings

### Blocking

1. **`ui/src/components/BrainstormUserMenu.jsx:51-60`.** Esc closes the open menu every time. It puts focus back on the account button only when focus is inside the menu, or on nothing: `const inside = !el || el === document.body || (menuRef.current && menuRef.current.contains(el));` then `if (inside && buttonRef.current) buttonRef.current.focus();`. ADR Decision 5 (ADR line 138) says Esc "closes the open menu and puts focus back on the button, as `AppearanceControl`'s popover already does", and that popover returns focus every time (`AppearanceControl.jsx:78`). The case is real: the menu closes only on a mousedown outside it, so a keyboard reader can Tab past "Sign out" with the menu still open. Esc then closes the menu and leaves focus where it is. Neither Amendment 1 nor the Deviations records the condition. The header comment (`:24-25`) and the comment at `:51` say Esc puts focus back on the button as the popover does. The Deviations bullet at story line 125 likens the listener to the popover's and does not name the condition, which only the comment at `:56` gives. No test covers Esc with focus outside the menu.
   **Asked change.** Two fixes exist: drop the condition so Esc always returns focus, or keep the condition and record it. Keep the condition. A reader inside the menu gets focus back. A reader who has moved on, or who pressed Esc for another floating thing, keeps their place. That suits a menu that every page shares.
   - Record it in a new Amendment 2 to ADR 0001 that changes Decision 5's sentence. The owner ratifies Amendment 2 with Amendment 1 at the gate into round 2.
   - Correct the header comment at `:24-25`, the comment at `:51` and the Deviations bullet at story line 125, so none of them claims the popover's behaviour without the condition.
   - Add a menu test: with the menu open and focus on an element outside it, Esc closes the menu, `aria-expanded` reads false, and focus stays on that element. U3 already covers Esc from the button and from inside the menu. The new test passes on today's code. The test plan should say so: the test pins the behaviour.
2. **Story lines 85-96, the Evidence.** It says it records the browser run that the ADR's Implementation notes ask for. That run is the only check of the looks in Light and in Dark, and I ran no browser. The notes (ADR line 267) and the test plan's Manual checks (test plan line 329) list four items the Evidence does not record, in Light or in Dark: the closed account button with no picture; the bar in each count cell while counts are pending; the focus outline; and the one filled button. The Designed states criterion asks for its states "in Light and in Dark". Line 91 says the run did not reach X29.
   **Asked change.** Repeat the mocked browser run in Light and in Dark for the four items, and record each in the Evidence. Reaching X29 by "Sign out" from the table is optional: record it, or keep line 91's note.

### Non-blocking

1. **`ui/src/pages/explorer/ConceptsTable.jsx:122`.** No page test renders a concept with no name, so the X84 cell from Amendment 1 item 2 goes untested on the page. The page fixtures hold named rows only (`test/tapestry-explorer-page.test.js:245`, `:251`). LC5 checks the server's order. Optional improvement: add a nameless last row to a page test and check that its name cell reads X84 alone and its counts merge by tapestryKey.
2. **`test/tapestry-explorer-page.test.js:1536`, P18.** P18 makes only the first counts page fail. P19 renders a mixed set, after a counts read that ends without a row. No test lets a first counts page arrive and then makes a later one fail. So the partial-failure path of the Deviations bullet at story line 114 goes untested, as do the bars on rows without counts while later pages are pending and the retry that fills the rest (Evidence line 89). Optional improvement: a page test where counts page 1 answers part of the rows and page 2 fails, then "Try again".
3. **`test/helpers/conceptListGraph.js:321-322`.** Both nameless concepts in the seed have no name property, so the branch at `list-concepts.js:53` (`CASE WHEN named = '' THEN null`) never runs in a test, and the Deviations bullet at story line 105 goes unchecked. Optional improvement: seed a header whose name is the empty string, and check that the read answers it last, with a null name, among the nameless rows.
4. **`test/tapestry-explorer-page.test.js:1578`, P20.** It stubs a counts answer for the empty graph and never asserts that no counts read goes out, so the Deviations bullet at story line 116 goes untested. Optional improvement: assert zero counts reads with the `countsReads` helper P13, P16 and P17 use.
5. **`ui/src/pages/explorer/ExplorerPage.jsx:89` and `ui/src/pages/explorer/ds/Button.jsx:81`.** While a sign-in is pending, the filled "Sign in" (X28) is disabled, and the mounted Button draws it at `opacity: 0.5`. The design guide lists "An opacity under 1 on a box that holds text" among the things the Explorer does not use (design guide line 668). The Deviations bullet at story line 133 covers "My WoT" and a disabled menu entry only. Optional improvement: add a Deviations bullet that names guide line 668, and carry the gap to the book's close: the guide gives the filled Button no disabled look, and Decision 7 keeps `ds/` unedited.
6. **Story line 135 and `scripts/explorer-tokens.js:91-93`.** The bullet says the script "skips only unprefixed `@keyframes` and `@font-face`". The code also skips, silently, every other at-rule that holds no `:root` or `.dark` rule, such as an `@media` holding one of the six type classes that Decision 7 says the script writes unchanged. Today's stylesheets hold no such case. Optional improvement: reword the bullet to say what the code does.
7. **Design guide lines 441 and 951, style guide line 69, words file line 168.** These say a failure panel holds a title, one sentence on what happened and one on what to do. The B34 rows (design guide lines 2428 and 2431) give X212 and X43 with "Try again" alone, and the words file has no such sentences for either. The build follows B34 (`FailurePanel.jsx:15-18`), and nothing records the contradiction. Optional improvement: add a Deviations bullet that names the design guide's rule V15 (line 441) and the style guide's failures rule (line 69), so the book's close carries the question to the product team.

### Refuted

The skeptics refuted five findings. I agree with each:
- **The check figures are unconfirmed.** ADR Consequences make it the Reviewer's own step with the owner. It stays open under Spec adherence.
- **The menu's text takes font shorthand tokens.** The Deviations bullet at story line 127 records it, and Decision 7 limits the shared menu's markup.
- **`ds/SOURCE.md` gives no licence for the brand files.** Decision 7 approves the design system's files in `ds/` and quotes the brand repository's rule, and the same wordmark has been in this repository since `5af8b356b` (`ui/public/brainstorm-wordmark.svg`).
- **A ledger row names a scratch build, `closeokdoc`.** The row's own sentence describes the build, and its Pointer names real files.
- **The spec reviewer's form of Non-blocking 1: the nameless row with no page test fails an acceptance criterion.** No acceptance criterion names the nameless row, and the plan placed the no-name case at LC5. The test-quality reviewer's form stands as non-blocking.

### Harness friction

1. Workflow 5 step 1 says to run `npm test`, which cannot run on this machine. Ledger row `2026-11-13-live-suites-have-no-off-switch` (OPEN) covers it; no new row.
2. I built the gate list with a script of my own, from match names I chose by hand. A first pass that matched bare file names, such as `Header` and `SOURCE`, picked 252 suites, most of them unrelated; tokens qualified by path gave 105. Ledger row `2026-11-21-scoped-gate-lists-built-by-hand` (OPEN) covers it; no new row.

## Verdict

**CHANGES_REQUESTED**

Blocking 1 departs from ADR Decision 5, and neither Amendment 1 nor the Deviations records it. Blocking 2 leaves part of the Designed states criterion unverified. Everything else matches the ADR as Amendment 1 amends it: the gate passes, every criterion has tests, and the read and the page follow the ADR. Before PASS, round 2 also needs the owner to ratify Amendments 1 and 2, and the Reviewer and the owner to confirm the check figures.

## Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-09
**Diff:** `git diff 384b0f626..c638f6ccb`, seven commits since round 1:
- `cf30504df`: ADR 0001 **Amendment 2**, the fix the Architect chose for Blocking 1 and the round's other changes. The owner ratifies it with Amendment 1 at this gate.
- `dcfc7edb4`: U6, P36 and P37, the new checks in P20 and LC5, the seed's header whose name is the empty string, and the test plan's rows and guard table. No source touched.
- `13dfd2d8a`: the menu's comments, the story's Deviations (two corrected, two added) and its Evidence (a second browser run). `git diff 384b0f626..HEAD -- ui/src src scripts` shows comment lines only, so no line of code changed since round 1.
- `14495ea32`, `f2344b9f3`, `5f9ec1b9d` and `c638f6ccb`: the fixes for the slips this round found, under "Slips found in this round" below.

**Safety.** As in round 1: no full `npm test`. Every test process went through `tmp/explorer-1/safe-run.sh`, with stub `curl` and `docker` first on `PATH`, a dead conf and every endpoint on a dead port. The reviewers read files only and ran nothing. The second browser run used a fake server on this machine. The check figures needed reads on the owner's instance: the owner said yes to them at this round, and every one was a read (below).

**Method.** Three reviewers read the first three commits. One checked the fixes for the two blocking findings and one the fixes for the seven non-blocking ones, each as a fresh claim against the source; all nine fixes held. The third read the diff fresh for anything new. They reported 14 new findings, all non-blocking, on nine slips. Seven skeptics, one for each of the first seven, tried to refute them and upheld all seven. Of the other seven, four repeat an upheld finding, and I checked the other three against the source; each held. `14495ea32` and `f2344b9f3` fix them. Two fresh reviewers then checked those two commits. They found seven new wording slips, one of them the part of Slip 5 those commits left open. Skeptics tried six and upheld each, and I checked the seventh against the source. `5f9ec1b9d` fixes six of the seven and part of the one on Slip 5. Two readers checked that commit and reported six findings. Skeptics tried each and upheld two, which report one slip: the rest of Slip 5. `c638f6ccb` fixes it, and a last reader checked `c638f6ccb` and found no slip. The list under "Slips found in this round" merges what the three checks found.

**Independent check.** Before the commit, three checkers who are not the reviewers read this section for its claims, its check figures and its language, and a skeptic tried each of their 32 findings. The skeptics upheld 22, and several pairs report the same slip. I checked each against the sources and folded them in, two only in part: an edge's direction in the properties row, and two passives in the Verdict. Two more checkers then read the revised section and `c638f6ccb`. They raised five findings, those two among them, and skeptics upheld all five. The relationship reads in the table now give the direction, and I folded in the other four. A last pair of checkers read the sentences that changed. Skeptics upheld seven of their nine findings, and I folded in all seven. A final reader found six of those fixes closed and one count still wrong, which I took out.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261210T023816Z-69616-95bb`.** `npm run gate:status -- --label explorer-1-round2b` reads: `20261210T023816Z-69616-95bb [explorer-1-round2b] started 2026-12-10T02:38:16.099Z on f2344b9f+dirty — PASS, exit 0, 4061 passed, 0 failed, 165 skipped, 243/243 suites`.
  - **The list** is round 1's 105 suites. The diff since round 1 adds no file outside them.
  - **The story's own suites:** `tapestry-explorer-gate` 19/0/0, `-lib` 8/0/0, `-menu` 13/0/0 (round 1: 11), `-page` 37/0/0 (35), `-tokens` 9/0/0, `-wiring` 11/0/0, `operations/graph/list-concepts` 20/0/0 and `list-concepts-agent-through-cli` 1/0/0.
  - **The 165 skips** are round 1's, in the same 26 suites.
  - **"dirty"** is the untracked `node_modules` link, as in round 1. I removed it before committing this section.
  - **The stubs** printed round 1's 7 lines, each `safebin: docker refused`, from the same goal-screen suites. No `curl` refusal.
  - **After the gate,** `5f9ec1b9d` changed the menu suite's header comment and docs, and `c638f6ccb` changed docs only. The menu suite on `5f9ec1b9d`'s tree: 13/0/0, record `20261210T024619Z-17800-4cac`.
  - An earlier run on `13dfd2d8a`, before the fixes for this round's slips, also passed: `20261210T022149Z-43951-0006`, 4060 passed, 0 failed, 165 skipped, 243/243.
- [x] **The guard checks.** Each new test passes on arrival, since it pins behavior the build already has. With the tests of `14495ea32`, the guard runner ran all nine scratch edits of the test plan's guard table (under "Added at review rounds 1 and 2"). Each edit took out what one test guards, ran the suites the table names, and put the file back byte for byte. Each edit failed the test it guards, and the table lists every test each one failed.
- [x] **harness-lint:** `harness-lint: clean (0 violations)` before I wrote this section, and after it with the story's status flip.
- [ ] `npm run test:playwright`: not run. The story's Evidence records a second mocked browser run (below).
- [ ] _Lint, typecheck, build: not configured._

### Round 1's findings

| Finding | Status | Evidence |
|---|---|---|
| **B1**, Esc returns focus only from inside the menu or from nowhere | **Closed** | ADR Amendment 2 item 1 (ADR line 317) records the condition and gives Decision 5's last paragraph its new text. The code at `BrainstormUserMenu.jsx:54-62` matches it: Esc closes the open menu every time, and `const inside = !el \|\| el === document.body \|\| (menuRef.current && menuRef.current.contains(el))` decides the focus. No blur or focusout handler exists, so a Tab past "Sign out" leaves the menu open, as the amendment says. The comments at `:24-26` and `:52-58` and the Deviations bullet (story line 133) now say so. U3 covers the inside case, U6 a button beside the menu, and U7 the page body and nothing. |
| **B2**, the browser run lacked four items in Light and in Dark | **Closed** | The story's Evidence (lines 98-104) records a second run, in Light and in Dark. It covers the closed account button with no picture (44 px, a letter, no image, "Account menu", `aria-expanded` false), 186 still bars in the count cells, the focus ring (2 px solid, 2 px offset) and the one filled "Sign in". It gives contrasts for the button, the focus ring and the filled button. The run also reached X29 by "Sign out" from the table. This session ran that browser run while it fixed round 1. The round-2 reviewers ran no browser. The reviewer of the blocking findings checked each recorded value against the code, the tokens and the words file. Each matches. |
| **N1**, no page test renders a concept with no name | **Closed** | P36 (`test/tapestry-explorer-page.test.js:2011`) puts a nameless row last in the names answer and first in the counts answer, and wants X84 alone in its name cell, with its own counts. A merge by place fails it, and so does a name cell without X84. |
| **N2**, no test lets a later counts page fail | **Closed** | P37 (`:2025`) holds the later page, checks the bars, makes the page fail, checks "Not counted" and the strip, then presses "Try again". This round found its check that rows keep their counts during "Try again" could not fail; `14495ea32` fixed that (Slip 1). |
| **N3**, no seed header has an empty name | **Closed** | The seed adds `unnamed-empty` with the name `''` (`test/helpers/conceptListGraph.js:324`). LC5 (`test/operations/graph/list-concepts.test.js:406`) wants it among the nameless rows, in key order, with a null name. |
| **N4**, P20 does not check that no counts read goes out | **Closed** | P20 (`:1586`) asserts `countsReads(p).length === 0`. |
| **N5**, the half-opacity "Sign in" is unrecorded | **Closed** | A Deviations bullet (story line 143) names design guide line 668, `ds/Button.jsx:81` and Decision 7, and carries the question to the book's close. |
| **N6**, the token-script bullet misstates what it skips | **Closed** | The bullet (story line 145) now matches `scripts/explorer-tokens.js:81-93`: the script skips every at-rule with no `:root` or `.dark` rule, and one that holds such a rule stops it, unless it is an unprefixed `@keyframes` or `@font-face`. |
| **N7**, the failure panel's two sentences are unrecorded | **Closed** | A Deviations bullet (story line 144) names V15 (design guide line 441), the style guide's failures rule (line 69) and the B34 rows (lines 2428 and 2431), and carries the question to the book's close. |

### The new tests

They are sound. Each passes on the round-1 code, which it pins, and fails when a scratch edit takes out what it guards. Notes:
- **U6** focuses a button the test renders beside the menu, through a new optional `wrap` argument to the suite's `mountIt` (`test/tapestry-explorer-menu.test.js:607`). No other test passes it.
- **U7** opens the menu twice on one mount, once for the page body and once for nothing, and checks that focus lands on the account button each time. A scratch edit that takes out the page-body and nowhere branches together fails it.
- **P37** holds both pages of the counts read that "Try again" sends. It reads the rows before either page answers, so a retry that clears the counts already in fails it, whether the retry restarts at the first page or resumes at the later one.

### Slips found in this round

None was blocking, and a commit fixes each:
1. **P37's "keep their counts meanwhile" check could not fail,** because the retry's first counts page answered at once. P37 now holds it (`14495ea32`).
2. **No test covered Esc from the page body or from nothing,** though Amendment 2 and the Deviations said a test pinned both cases. U7 covers it, and both now name U3, U6 and U7 (`14495ea32`, `f2344b9f3`).
3. **U6's stand-in element was no node of the suite's fake DOM.** U6 now uses a rendered button (`14495ea32`).
4. **Amendment 2 item 1 gave Decision 5 no new text,** and said the menu "closes only on a press outside it". It now quotes Decision 5's new paragraph and says no handler closes the menu when focus leaves it. The story's Esc deviation said Decision 5 does not give the condition; it now says Amendment 2 gives it (`f2344b9f3`, `5f9ec1b9d`).
5. **The ratification gate had three names.** Amendment 1 keeps its first sentence, with a dated note that the gate into Review passed with no ratification. Both amendments now name the gate after review round 2, the story's Linked artifacts line names both, and Amendment 2 says a PASS from round 2 needs that ratification (`f2344b9f3`, `5f9ec1b9d`, `c638f6ccb`).
6. **Amendment 2 said the Deviations record X84.** It now credits Amendment 1 item 2 as well (`f2344b9f3`).
7. **The test plan's guard paragraph had no actor,** and its table left out C2 and LA1. It now names the Tester, the column the suites are in, and every test each edit failed (`14495ea32`, `5f9ec1b9d`).
8. **Spelling and phrasing:** "behaviour" and "honour" where the ADR spells "behavior"; two reduced passives; a count of three weak tests where U7 was new; a header note that gave U6 the wrong scratch edit (`14495ea32`, `f2344b9f3`, `5f9ec1b9d`).

### Spec adherence: the check figures

Round 1 left the Concepts table criterion's check figures open: 92 rows; physics glossary entry 32, 16 and 55; dog 1, 1 and 1. ADR Consequences (ADR line 176) make their confirmation the Reviewer's step, on the owner's instance, with the owner. The owner chose a count by hand at this round. That instance does not run this branch, so I read it read-only on 2026-12-10 between 02:50 and 03:29 UTC and counted by the branch's own rules: the row statement and the three walks in `list-concepts.js`, `_conceptParts.js` and `_walk.js`. Every figure holds.

| Figure | How I counted | Count |
|---|---|---|
| Rows | The public concept summaries answer 92 distinct concept headers, each with a superset. The audit stats answer 92 headers labeled ConceptHeader, 6 labeled ListHeader without ConceptHeader, and 92 `IS_THE_CONCEPT_FOR` relationships in all, so each of the 92 has exactly one and the 6 have none. The public node read of each of the 92 shows a tapestryKey, each different, none `{}`. | 92 |
| physics glossary entry, sets | `graph walk` out from the header along `IS_THE_CONCEPT_FOR` and `IS_A_SUPERSET_OF`, depth 10, `pov=everyone`: the superset at depth 1 and 31 sets at depth 2, all keyed. The walk is complete. | 32 |
| physics glossary entry, properties | The summaries count one Property node on `IS_THE_PRIMARY_PROPERTY_FOR` into each of the 92 headers, key or not, and the audit stats count 92 such relationships. So each header has one primary property, labeled Property. `graph walk` in along `IS_THE_PRIMARY_PROPERTY_FOR` and `IS_A_PROPERTY_OF`, depth 10, `pov=everyone`: the primary property at depth 1 and 15 properties at depth 2, all keyed. The walk is complete, and its node at depth 1 is that primary property. `graph list-relationships --type IS_A_PROPERTY_OF`, both ways, `pov=everyone`, lists each such edge with its direction to every keyed node, tag nodes included. The primary property has 15 in, from the 15, and one out, to its JSON schema. Each of the 15 has one out, to the primary property, and none in. The public neighbors read answers each neighbor but tag nodes, key or not, with its labels. Along `IS_A_PROPERTY_OF`, it finds the same 16 neighbors of the primary property, the 15 labeled Property, and the one neighbor of each of the 15. So the branch's walk reaches the primary property and the 15, and nothing more. | 16 |
| physics glossary entry, elements | `graph list-elements --concept <key> --pov everyone`. It runs `_walk.js`'s count statement, the one `countsOf` in `list-concepts.js` runs: kept 55, left out 0. | 55 |
| dog | The same reads: the superset alone; the primary property alone, whose one `IS_A_PROPERTY_OF` edge runs out to its JSON schema; and one element kept. | 1, 1, 1 |

Two independent readers recomputed every count from the saved answers, with no network, and compared each method with the branch's statements. Both confirmed the rows, the sets and the elements. The walk answers no labels, and it doesn't step onto a node with no tapestryKey, where the branch's walks do. For the sets, the summaries close that gap: their count reads every node within five steps of the superset, key or not, and gives 32 and 1, as it did on 2026-12-08. The summaries also count 55 elements and 1. For the properties, the readers found the gap open, and the summaries, relationship and neighbors reads in the table close it. A count by hand leaves three points open. The branch's `list-concepts` never ran on that graph. The rows, sets and properties come from other reads, and I checked each read against the branch's rules. The elements come from `list-elements`, which runs the same count statement. A tag node with no tapestryKey is the one kind of node that neither the relationship read nor the neighbors read shows. And the reads were separate requests between 02:50 and 03:29 UTC, whose answers agree with each other.

### Findings (round 2)

#### Blocking

None.

#### Non-blocking

None open. A commit fixes each slip above.

#### Harness friction

1. None new. Round 1's two rows stand.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done`, in this commit, after the owner ratified Amendments 1 and 2 at this gate.
- [x] Completion detection performed. The result goes in the chat.

## Verdict

**PASS**

All nine round-1 findings are closed: eight as Amendment 2 records, and N6 by the corrected Deviations bullet at story line 145. The new tests are sound and guard what they claim. A commit fixes each slip this round found, and a fresh check read each of those commits. The scoped gate passes on the fixed tree: 243 suites, 4061 passes, no failures, 165 skips by design, and the 7 stub refusals round 1 recorded. The check figures hold on the owner's instance today. I counted them by the branch's own rules. The owner ratified Amendments 1 and 2 at this gate, as the ADR asks.
