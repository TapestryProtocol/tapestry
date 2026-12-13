# Review: Story 1, Addresses that carry the route, the trail, and "Copy link" (rounds 1 and 2)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12
**Diff:** `git diff f20db6b44...HEAD` (commit `de56c6b71`), branch `A11.7-addresses-trail-copy-link`, Loom A11.7

**Safety.** This machine's `tapestry` container is a live private instance, so I ran no full `npm test`. Every test process went through the safe wrapper (`/private/tmp/claude-501/s/643250250629/scratchpad/safe/safe-run.sh`): `curl` and `docker` stubbed first on `PATH`, a conf file whose Neo4j address is a closed port, every endpoint variable on a closed port, and the container variables unset.

**Method.** The Implementer and the Reviewer are the same session here, as in tapestry-explorer-read stories 4, 5 and 7. So two independent reviewers read the diff with none of the Implementer's reasoning: one on the server read, one on the page and its pure modules. Each read files only, ran nothing and wrote nothing. I checked each of their findings against the code, the story, the ADR, the plan, the design guide and the drawings. I also ran the built page in a browser against a fake that reaches no instance. What holds is listed below.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T231538Z-70048-e2a3`.** `gate:status` reads: `20261212T231538Z-70048-e2a3 [explorer-connections-1-review] started 2026-12-12T23:15:38.257Z on de56c6b7 — FAIL, exit 1, 6118 passed, 1 failed, 179 skipped, 335/335 suites; failed: failure-answers-walk`.
  - **The list.** `tmp/explorer-connections-1/review/derive.js` (gitignored) derives it from the diff. It is tapestry-explorer-read #7's script with this story's names added. It takes CI's operations entries, the suites that scan every test file or ledger row, every suite the story added or changed, and every registered suite whose source names a changed file or a name the change touched: 112 entries. The `operations` entry runs every file under `test/operations/`.
  - **`failure-answers-walk`** failed its check that `~/.tapestry/lmdb` does not exist. This machine has held that folder since 2026-03-23 (ledger row `2026-12-11-failure-walk-home-lmdb-check`). Run alone with `HOME` set to a new empty folder, it passed 21 of 21 and left the folder empty.
  - **The story's own suites** (passed, failed, skipped):
    - `tapestry-explorer-trail-lib` 17/0/0, `-trail` 15/0/0, `-wiring` 11/0/0, `-concept` 29/0/0, `-page` 37/0/0, and every other `tapestry-explorer-*` suite;
    - `operations/graph/list-validation-nodes` 14/0/0;
    - the guards: every caller of `conceptsOfProperty`, namely `describe-node` 18/0/0, `enumerate` 31/0/0, `unenumerate`, `update-property` and `remove-property`;
    - `external-cli` 55/0/0, `openapi-coverage` 13/0/0, `openapi-document` 10/0/0, `harness-lint` 85/0/0.
  - **The stubs** refused `docker` 7 times, each from a live case that then skips. They refused `curl` 0 times.
- [ ] **Full `npm test`:** not run here, for the reason under Safety. CI's `stack-free` check runs the whole gate on the pull request.
- [x] **harness-lint:** `harness-lint: clean (0 violations)` on `de56c6b71`.
- [x] **UI build and lint** (Implementation, re-run here): `vite build` succeeds. ESLint reports no error in the three new files. The changed files report the same errors they reported at the base, at moved lines.
- [x] **Decision 8's measure, and Amendment 1.** I read the logs in `tmp/explorer-connections-1/measure/` (`measure.out`, `measure.json`, `measure-amendment-1.out`, `schema.json`). The test plan's table matches them, and every figure is within 100 ms over the baseline. `schema.json` holds the one `tapestryKey` index, on `TapestryNode`. After the fix, the property walk starts from that index (`measure-amendment-1.json`, whose log shows `MATCH (p:TapestryNode {tapestryKey: $key}) WHERE p:Property`). Local `EXPLAIN` was not taken: the local Neo4j refused every transaction until the Docker disk was freed, and the owner chose the instance's indexes in its place.
- [x] **Browser run** (`tmp/explorer-connections-1/browser/notes.md`). This branch's build ran against a fake that reaches no instance, in Dark at 1280 px and Light at 760 px. The run covered:
  - rule f for Rover; rules g and b; a route carried into a validation node's link; X49's trail "Whole graph";
  - rule e and the middle cut, with the whole name as the accessible name; a gone step; thirteen steps;
  - "Copy link", refused (X15) and accepted ("Copied", then "Copy link" after 2 s).

  It found Blocking 1, Blocking 2 and Non-blocking 1 below.

## Spec adherence

- [x] **Criteria 1, 3, 4, 5, 7 and 8:** each has a passing test (test plan, Coverage map). The browser run agrees for criteria 1, 3, 4 and 7.
- [ ] **Criterion 2** ("the trail stays whole until another page opens") fails after a press: Blocking 2.
- [ ] **Criterion 6 and the binding guide.** "Copy link" works as the criterion says, but it isn't B1's text control: Blocking 1.
- [x] **No behavior beyond the story.** `place` (Decision 3), the catalog row, SKILL.md and Amendment 1's `seek` are all things the ADR asks for.

## ADR adherence

- [x] **Files.** They match the Implementation notes. The new files are `src/lib/explorerTrail.js`, `useTrail.js`, `Trail.jsx` and `CopyLink.jsx`, with the alias and include in `ui/vite.config.js`.
- [x] **Decision 3's precedence holds in every row, with B11's tie.** The role names match the schema's enum, and `placementGraph` is read at most once per call.
- [x] **Decision 6: every link goes through the trail.** Only GraphTabs, NotFound and the two redirects keep plain paths, as the ADR says. NodesTable's links carry no route (`route: false`).
- [ ] **Decision 2** ("Pressed, the trail shows every item until the route or the page changes"): Blocking 2.
- [x] **No new dependency.**
- **Deviations reported at Implementation**, each checked:
  - TA1's narrowing follows the ADR's own Constraints (`~` encodes as `%7E`).
  - CG15's widening follows Decision 6 ("`useTrailLinks` is the one way").
  - The trail of a non-UUID key, and the exact-key match for resolve candidates, are choices the ADR left open.
  - Amendment 1 waits for the owner's ratification.

## Concept-graph integrity

- [x] No concept definition and no firmware changed, so no reinstall is due.
- [x] No handle is spelled out, and no SBA pubkey is written in. The diff adds no 64-character hex.
- [x] `place` reads structure only, and the point of view decides nothing: the ADR's Constraints say so, and the read's description repeats it.

## Things tests can't catch

- [x] No secrets, no `console.log`, no `debugger`, no TODO, and no commented-out code in the diff.
- [x] **Error paths.** A failed name read leaves the key in place. A 401 or 403 goes to the gate. A failed `place` statement fails the whole read rather than answering a wrong null; that is the ADR's choice, Option A.
- [ ] **Focus after "… n more":** Non-blocking 1.
- [ ] **State that outlives its page:** Blocking 2, Non-blocking 4 and Non-blocking 7.

## House rules check

- [x] Concept Graph API authority respected: the read goes through `_word.js` and the catalog's helpers.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] Every string is the words file's: X8, X12–X15, X17, X18.
- [ ] Design-guide patterns: Blocking 1, Non-blocking 5 and Non-blocking 6.

## Findings

### Blocking

1. **The context row is not drawn as B1 and R3-WordNoRoute draw it.**
   - **"Copy link"** is the design system's secondary Button at size sm, 36 px high with an accent edge (`ui/src/pages/explorer/CopyLink.jsx:42`). The guide says "The text control "Copy link" (X13)" (`product-team/guides/tapestry-explorer-design-guide.md:727`). A text control is "44 px high with `--space-2` at each side, no ground and no edge" (`:685`). The drawing's button is `min-height: 44px; padding: 0 var(--space-2); background: transparent; border: 0`.
   - **Each trail step** is a 20 px line (`ui/src/pages/explorer/Trail.jsx:30`, `explorer.css:306-310`). Rule 18 says "Every control is 44 px high", with a link inside a sentence the one exception (`:92`). The drawing gives each step `min-height: 44px`.
   - **The gaps.** The row's gap is `--space-4` (`explorer.css:288`) and the list's is `--space-2` (`:301`). The guide says the row's "items 8 px apart" (`:722`), and the drawing gives the list `gap: 0 var(--space-1)`. At 760 px "Copy link" stands 16 px under the trail.
   - **Where it started.** The story makes the guide binding at review (story, line 13). The build follows ADR Decision 5, which says "a secondary button" and "Each name keeps its own line height". So the slip is the ADR's, and TR9 pins the secondary variant (`test/tapestry-explorer-trail.test.js:880`).
   - **Asked:** "Copy link" becomes a text control (`explorer-text-control`, as "… n more" and X99 are); each step stands 44 px high; the row's gap is `--space-2` and the list's `0 var(--space-1)`. TR9 changes to pin the text control, which is a Tester's change. An amendment to Decision 5 records it.
2. **A trail opened by "… n more" opens again on a later page with the same trail.**
   - **Where:** `ui/src/pages/explorer/useTrail.js:141-145`. `openAt` keeps the trail's text and is never cleared, so any later page whose trail spells the same text opens unfolded.
   - **What it contradicts:**
     - ADR Decision 2: "Pressed, the trail shows every item until the route or the page changes."
     - Criterion 2: "the trail stays whole until another page opens."
     - The story's call (line 84): "A press on a link that changes the route folds it again."
   - **Seen in the browser run:** odd word's ten-step route was opened and pressed. Then two other pages opened. Back on the first route, its trail showed all twelve steps with no press.
   - **Steps:** press "… 2 more" on a seven-step trail, open another page, then come back by rule (a) or by Back. All seven steps show.
   - **Why the tests miss it:** after its press, TR5 only visits trails of five or six steps.
   - **Asked:** clear the press when the page or the route changes, but not on a tab or view change, which rule (g) keeps open. Add a test that comes back to the pressed trail and finds it folded.

### Non-blocking

1. **Pressing "… n more" drops keyboard focus.**
   - **Where:** `Trail.jsx:27`. The button leaves the page when pressed.
   - **Seen in the browser run:** focus on the button, then Enter, and `document.activeElement` is BODY. A keyboard reader starts again from the top.
   - **Asked:** move focus to the first step it reveals.
2. **Rows 3 and 4 of `place` can name a header keyed `{}` or empty.**
   - **Where:** `src/operations/catalog/graph/_word.js:175` and `:181` take the helpers' keys as they come. Row 2 filters with `keyed` (`:166`), as `_word.js:60` asks: "A header with no key, or the key {}, is no concept here."
   - **What happens:** a set whose only reaching header is keyed `{}` answers `{ as: 'set', concept: { tapestryKey: '{}' } }`, and the trail links to `/explorer/concept/{}`.
   - **Asked:** filter with `keyed` in both rows.
3. **Some of `place` is untested.**
   - **B11's tie in rows 2 to 4 has no test that fails reliably.** VN13's `tangled` sorts keys that the fake draws at random (`graphFake.js:376`), so a `keys[0]` in place of `conceptOrder` would fail it about half the time. The superset cases reach the node's own concept first.
   - **Amendment 1, item 2, has no test:** nothing checks that the four property writes and describe-node still start from `Property`.
   - **VN7** checks only the word seed's answers against the declared result, so `property`, `primaryProperty`, `coreNodesGraph` and `conceptGraph` never meet the schema.
   - **The suite's header** still gives VN6's old answer (`list-validation-nodes.test.js:22`), and its EXPECTED NOW block leaves out VN14.
   - **Asked:** a seeded tie where the walk returns the losing concept first; one assertion on the other callers' statement; VN7 over VN13's answers; and the header. These are Tester's changes.
4. **X15 comes back on Back.** The check `refusedAt === address` (`CopyLink.jsx:19,43`) shows X15 again when the reader returns to the address where the copy was refused. Decision 5 says X15 stands "until the next press or until the address changes". **Asked:** clear it when the address changes.
5. **A key whose name has not arrived is not in `mono`.** B1 says "shows its key cut to 8 characters, in `mono`" (`design-guide.md:732`). `Trail.jsx:29-31` gets no word that a label is a key, so "00000000" reads in the body font. **Asked:** mark the item as a key, and set it in `mono`.
6. **A raw weight.** `explorer.css:312` sets `font-weight: 600`. Every other rule in the file uses `var(--font-weight-semibold)`. **Asked:** use the token.
7. **The "Copied" timer can outlive "Copy link".** If the component goes while `writeText` is pending, `CopyLink.jsx:35-37` sets state and starts a timer that the earlier cleanup no longer clears. React drops the update without harm. **Asked:** guard it with a ref that says the component is still mounted.
8. **Amendment 1 cites a ledger row staging has since closed.** Item 2 names the ledger row from story `tapestry-explorer-read` #6 as the case of a Property node without `TapestryNode`. Staging's `1fba73886` closed that row once production ran `tapestry-keys`. The caution still holds for an instance that has not run the migration. **Asked:** say so when staging is merged in before the PR.

### Noted, no change asked

- **X18 for the twelve-step limit always sits inside "… n more".** A trail long enough to drop steps has more than six steps, so it is always folded, and X18 sits at its third place. The test plan chose this ("Markers … hidden with the steps around them"), and no drawing shows X18. Criterion 7 says the trail "shows" X18. It does once the reader presses. This is for the owner's eye.
- **A table step after X18 has no link.** With no concept before it, there is nothing to open (Decision 9, case 3). Criterion 2 says each step but the last is a link. The ADR does not address this case.
- **Tab links carry the route before `keep` and `dropGone`** (`useTrail.js:165-167`). Decision 2 says a link carries "the route as dropped". Nothing shows the difference, since the next page applies both.
- **An answer with no `place`** becomes `null` (`WordPage.jsx:142`), so the trail reads "Whole graph › Nodes". This only happens with a server older than the UI, and they ship together.
- **Two wiring roles of one concept** follow `wiringRoles`' order, coreNodesGraph before conceptGraph. `ROLES` and describe-node's `PART_AS` put conceptGraph first, and the ADR sets no rule. Only `as` differs, since both open Core nodes.
- **Point of view.** `place` ignores it, as the ADR says. `list-elements` filters by point of view, so an agent reading from the owner's view can get "element of dog" for a node that dog's Elements list leaves out from that view. The read's `concepts` already does this (ADR tapestry-explorer-read/0005). Revisit with a POV switch.
- **Process.** VN14 came in the Implementer's fix commit `de56c6b71`, with Amendment 1, on the owner's choice at Decision 8's stop. The ADR's Implementation notes say test files are the Tester's.

### Harness friction

1. Nothing new. The scoped gate went red only on `failure-answers-walk`, which has a ledger row (`2026-12-11-failure-walk-home-lmdb-check`). Decision 8's local `EXPLAIN` waited on this Mac's full Docker disk, which is the machine's trouble, not the harness's. A separate session freed it on the owner's yes.

## Manual checks still open

- After the merge into staging, Decision 8's smoke test, signed in on staging:
  - open a word with no route, a superset, a property, a JSON Schema node and a concept header;
  - open a copied address with a route of five node steps in a new window;
  - check that the word page's read answers within 2 s, and the trail's names within 2 s of the page.

## Verdict

**CHANGES_REQUESTED.** Two blocking findings:
1. The context row's "Copy link" and steps are not the binding guide's 44 px text controls. The slip is the ADR's, and TR9 pins it.
2. A pressed trail opens again on a later page.

The non-blocking findings are worth fixing in the same round. Amendment 1 waits for the owner's ratification, which can come with the amendment that Blocking 1 needs.

## Round 2 (2026-12-12)

**Diff:** `git diff 09b1db2c9..d6a94b6cc`, on top of round 1's review commits. Four commits:
- `589851d81`: ADR Amendment 2, which settles how each finding is fixed.
- `566f0f186`: the tests for round 1's findings, and the test plan's "Review round 1" part.
  - In `test/tapestry-explorer-trail.test.js`: TR4, TR5, TR9 and TR13 gain checks, and TR15 is new.
  - In `test/operations/graph/list-validation-nodes.test.js`: VN15 and VN16 are new, VN13 checks the declared result, and the header is corrected.
- `f3ec1d637`: a correction to TR13's new check, recorded in the plan. Every key of the suite starts `00000000`, so a link shows a key exactly when its text is that.
- `d6a94b6cc`: the fixes, in `useTrail.js`, `Trail.jsx`, `CopyLink.jsx`, `explorer.css` and `_word.js`.

**Against:** round 1's two blocking and eight non-blocking findings, the story, the ADR with Amendments 1 and 2, the drawing R3-WordNoRoute, and the test plan.

**Method.** As in round 1, an independent reviewer read the four commits with none of the Implementer's reasoning, read files only, and ran nothing. It checked each finding of round 1 as a fresh claim against the code. It also looked for faults the fixes bring in: the render-time resets, the callback-ref focus under React 19.2.4 and react-router-dom 7.13.1, and the `live` ref under StrictMode. I checked its findings against the cited lines, ran the gate myself, and ran the built page.

### Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate, run `20261212T234525Z-35055-a12d`** on `d6a94b6c`. `gate:status` reads: `FAIL, exit 1, 6121 passed, 1 failed, 179 skipped, 335/335 suites; failed: failure-answers-walk`.
  - **The list** is derived again from `git diff f20db6b44..HEAD` by round 1's script (`tmp/explorer-connections-1/review-2/`, gitignored). It has the same 112 entries as round 1's.
  - **`failure-answers-walk`** failed its one check that `~/.tapestry/lmdb` does not exist, as in round 1. Run alone with `HOME` set to a new empty folder, it passed 21 of 21 and left the folder empty.
  - **The story's own suites**, passed and failed: `tapestry-explorer-trail` 16/0 and `operations/graph/list-validation-nodes` 16/0. Every other `tapestry-explorer-*` suite passes, 19 suites in all.
  - **The stubs** refused `docker` seven times, each from a live case that then skips, and `curl` never.
- [x] **The new tests fail on the old code**, each at its own finding (test plan, "Review round 1"):
  - Before the fixes: `tapestry-explorer-trail` 11 passed, 5 failed (TR4, TR5, TR9, TR13, TR15); `list-validation-nodes` 15 passed, 1 failed (VN15, on its four keyed cases alone).
  - **Code changed to break them on purpose.** With `first` in `_word.js` taking `keys[0]`, VN15 fails all four tie cases. With `mono` taken out of `Trail.jsx`, TR13 fails. Both files were restored.
- [ ] **Full `npm test`:** not run here, for round 1's reason.
- [x] **harness-lint:** clean on `d6a94b6cc`.
- [x] **ESLint:** no error in `CopyLink.jsx`, `Trail.jsx` or `useTrail.js`.
- [x] **Browser run** (`tmp/explorer-connections-1/browser/notes-2.md`, gitignored). It used a fresh build of `d6a94b6cc`, served by the fake that reaches no instance, in Dark at 1280 px, on Rover with a nine-item route.
  - "Copy link" is 44 px high, with a 0 edge, a transparent ground, the accent and 8 px at each side. Every step's name is 44 px high. The row's gap is 8 px, the list's `0 4px`, a step's 4 px.
  - The press of "… 4 more" moves focus to "word", the first step it shows.
  - The step dog, then Back: the trail reads folded again, and focus stays where it was.
  - A refused copy shows X15. It goes on another page and stays gone on Back.
  - With the names held, the keys of word and written content read "00000000" in IBM Plex Mono, and the named steps in Figtree.

### Round 1's findings

- **Blocking 1, fixed.**
  - "Copy link" is `<button className="explorer-text-control body-small">` (`CopyLink.jsx:51`). Its rule (`explorer.css:604-613`) is 44 px high, `--space-2` at each side, with no ground and no edge, in `--text-link`, as R3-WordNoRoute's line 37 has it.
  - Every step's name carries `explorer-trail-name` (`Trail.jsx:43-46`), whose rule sets `min-height: var(--control-h)` (`explorer.css:312-316`).
  - The gaps are `--space-2` for the row (`:288`), as B1 says, and `0 var(--space-1)` for the list (`:301`) and `--space-1` for a step (`:309`), as the drawing's lines 29 to 34 have them. TR9 and TR15 pin these.
- **Blocking 2, fixed.**
  - The press is kept as `{ on: foldKey, open }` and reset during render when the trail differs (`useTrail.js:146-150`). A tab change leaves the trail's text alone, so rule (g) keeps the press.
  - TR5 goes from the pressed trail to Rover and Back, and finds it folded.
- **Non-blocking 1, fixed.**
  - The press notes the step's place in `pending`. The callback ref at that place in the next commit focuses the element and clears the note (`Trail.jsx:17-24`). A plain step takes `tabIndex={-1}` (`:46`).
  - TR5 asserts one focus, on dog, and none after a change of tab.
- **Non-blocking 2, fixed.** Rows 3 and 4 filter with `keyed` (`_word.js:176`, `:182`). VN15 covers `{}` and `''` in both rows.
- **Non-blocking 3, fixed.**
  - VN15's ties are fixed cases: the losing concept is read first and sorts first by key.
  - VN16 pins the statement the other callers send.
  - VN13 checks its answers against the declared result.
  - The header's VN6 line and the EXPECTED NOW blocks are corrected.
- **Non-blocking 4, fixed.** The refusal is forgotten on the first render at another address (`CopyLink.jsx:20-21`), and X15 reads both fields (`:52`). TR9 checks Back.
- **Non-blocking 5, fixed.** `useTrail.js:160` marks `key` on the same condition `stepLabel` uses to show a key, and `Trail.jsx:43` adds `mono`. TR13 checks the page's key, a route key, and that named links carry no `mono`. The current step keeps its semibold weight over `mono`'s 500, since `explorer.css` loads after `explorer-tokens.css`.
- **Non-blocking 6, fixed.** `explorer.css:318` sets `var(--font-weight-semibold)`.
- **Non-blocking 7, fixed.** The `live` ref is set in the effect's setup and cleared in its cleanup (`CopyLink.jsx:24-29`), so StrictMode's mount, unmount and mount ends live. It is checked after `await` on both outcomes. There is no test, because React shows no difference; the plan says so.
- **Non-blocking 8, fixed in words; the branch still needs staging.** Amendment 2, item 7, says what was asked. It cites staging's `1fba73886`, which this branch does not hold yet, so here `ledger/2026-12-12-production-items-lack-tapestrynode-label.md` still reads OPEN. Merging staging before the PR, as planned, closes the gap. The ADR and the ledger then agree.

### Non-blocking

1. **No test covers the plain step's path.**
   - Removing `ref={grab}`, `tabIndex={-1}` or `explorer-trail-name` from `Trail.jsx:46` passes every test. TR4 checks links and the current step; TR5 reveals a link.
   - In a trail cut at twelve steps, `keep` puts X18 third (`explorerTrail.js:143`). `fold` counts no marker as a step (`:57`), so X18 is the first step a press shows, and the press focuses it. That is what Amendment 2, item 3, intends, but nothing checks it.
   - **Asked:** a case in TR11 that presses "… n more" on a trail of thirteen steps and finds focus on X18. Also, X18 carries `explorer-trail-name`.
2. **The resets run more often than they need to.**
   - `useTrail.js:147` resets whenever the trail changes, even with no press open, so ExplorerPage's body runs twice on nearly every navigation. `CopyLink.jsx:21` does the same on every address change.
   - **Asked:** reset only when there is something to forget: `press.open && press.on !== foldKey`, and `refused.at !== null && refused.seen !== address`. Behaviour is the same, and the tests stay green.
3. **Amendment 2 does not name Non-blocking 6.** The current step's weight token comes from the drawing, whose current step sets `font-weight: var(--font-weight-semibold)`. TR15 checks every weight in `explorer.css`. **Asked:** one clause in item 1.

### Noted, no change asked

1. **VN16 finds the callers line by line,** by `/conceptsOfProperty\(read\b/`. A call that names its reader otherwise, or puts `{ seek: true }` on the next line, would escape it. It is right for today's three calls (`describe-node.js:491`, `_properties.js:620`, `_word.js:182`).
2. **TR15's weight check covers the whole file.** It is in line with the tokens suite's T8, which already checks the whole file for colour literals and motion. No tooling is added.
3. **The tests pin class names the ADR does not spell,** `explorer-trail-name` and `mono`. Amendment 2 spells `explorer-text-control` and says "in `mono`". The suite already pins the Explorer's classes this way.
4. **In theory, `pending` could outlive its press.** That needs the press to land in the same commit as a change of trail. A click is a sync update, so the unfolded commit comes first. The reviewer found no real sequence that reaches it.
5. **"Copied" can show after the address changes,** when `writeText` resolves after a navigation. This is unchanged from round 1, and Decision 5 says nothing about it.

### Verdict (round 2)

**PASS.** Every finding of round 1 is fixed, and the two blocking ones are tested by cases that fail on the old code for their reason. The story's acceptance criteria hold as round 1 found them, now with the binding guide's context row. Nothing in the four commits breaks them. The gate's one failure is this machine's `~/.tapestry/lmdb`, and that suite passes with an empty `HOME`.

Three non-blocking findings remain, plus the staging merge before the PR. The owner ratifies Amendments 1 and 2 at this gate.

### Check of round 2's fixes (2026-12-12)

The owner ratified Amendments 1 and 2 at the round 2 gate and asked for the three non-blocking findings to be fixed first. Two commits, `1685ef10d` (a test) and `ed459b97e` (code and the ADR's words):

1. **Non-blocking 1.**
   - TR11 presses the fold of its thirteen-step trail. It checks that X18 is a span with `explorer-trail-name` and `tabIndex -1`, and that the press focuses it, once.
   - It passes on the code as built. With `ref={grab}`, `tabIndex={-1}` or `explorer-trail-name` taken off the plain step in `Trail.jsx`, one at a time, TR11 fails each time. The file was restored from a copy.
2. **Non-blocking 2.**
   - `useTrail.js` resets the press only when one is open on another trail: `press.open && press.on !== foldKey`.
   - `CopyLink.jsx` keeps the refused address alone and resets it only when it names another address: `refusedAt !== null && refusedAt !== address`. X15 shows when `refusedAt === address`.
   - Traced by hand: a press or a refusal is still forgotten on the first render with another trail or address. Coming back still finds the trail folded and X15 gone. TR5 and TR9 check both.
   - ESLint reports no error in the two files, and `vite build` succeeds.
3. **Non-blocking 3.** Amendment 2's item 1 names the current step's weight, `var(--font-weight-semibold)`, as the drawing sets it.
4. **The ADR's words.** Both amendments' headings say the owner ratified them at the round 2 gate, and Decisions 5 and 8 point to their amendments.

The Explorer's 19 suites and harness-lint pass 465 of 465 (run `20261213T000615Z-2506-e8bd`, on `ed459b97`), and harness-lint is clean.

What is still to do before the PR, as round 2 says: merge staging into the branch, so that the ledger row Amendment 2's item 7 calls closed reads closed here too. The verdict stays **PASS**.

### The merge of staging (2026-12-12)

Before the PR, staging was merged into the branch (`a4206af58`). It brought story tapestry-explorer-search-tapestries #3, the picture of a graph (TapestryProtocol/tapestry#427), and staging's records.
- **Conflicts.** Four, each kept both sides:
  - `explorerAddress.js` exports `PICTURE_PATH` beside the route functions;
  - `test/registry.js` lists both stories' suites;
  - `ui/vite.config.js` aliases and pre-bundles both `explorerTrail` and `explorerPicture`;
  - the wiring suite's `ALIASED_MODULES` names both.
- **The ledger row.** `ledger/2026-12-12-production-items-lack-tapestrynode-label.md` now reads DONE on the branch. That settles the one point round 2 left open: Amendment 2's item 7 and the ledger agree.
- **The Picture page's trail (ADR Amendment 3).** The trail stands on every page, so the merge brings `/explorer/picture` under it. Before the fix, that page read "Whole graph" alone. Its three drawings read "Whole graph › Picture".
  - The amendment gives the page that trail, with X172's own word for its step.
  - It keeps "picture" out of the route's grammar, because B24 has no address word for it. TA1 still pins `TABLE_STEPS`.
  - Tests first, `a1af61f06`: TA3, TL11, TL12 and TR1 each failed for its reason. Then the fix, `pageOf`, the label, rule (f) and `useTrail`, after which they pass.
- **Suites after the merge and the fix** (safe wrapper), every one passing:
  - all 21 `tapestry-explorer-*` suites, the picture story's two among them;
  - `operations/graph/picture` 5/0, `list-validation-nodes` 16/0, `loops-sweep` 35/0, `catalog-counts` 15/0, `external-cli` 55/0;
  - harness-lint. `vite build` succeeds.

CI's `stack-free` check runs the whole gate on the PR. The verdict stays **PASS**. The owner ratifies Amendment 3 at the gate where the PR merges.
