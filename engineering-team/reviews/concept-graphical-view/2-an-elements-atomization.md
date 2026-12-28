# Review: Story 2 — An element's atomization on a concept's Graphical View

**Reviewer:** Claude (acting as Reviewer), fresh to the change
**Date:** 2026-12-28
**Diff:** `git diff 69c455a08...HEAD` (commit 6086a9e77)
**Verdict:** PASS, with no blocking finding and four non-blocking ones

## Quality gates (run by reviewer, not trusted)

**The whole `npm test` was not run.** This Mac's Docker stack is a live instance (ledger row
`2026-12-08-review-gate-on-live-instance`). In its place: the registered suites that read a changed file or scan a folder with one,
through the repo's own gate engine, with `curl` and `docker` stubbed and every address dead. **CI's `stack-free` run on the pull
request is the whole gate, and the merge waits for it.**

- [x] **Suites that name a changed file or draw the Explorer: pass.**
      `20261228T223619Z-69201-50c5 [rev-named] … on 6086a9e7 — PASS, exit 0, 1797 passed, 0 failed, 1 skipped, 98/98 suites`
- [x] **Suites that scan folders: four fail, none through this change.**
      `20261228T223859Z-70243-19fb [rev-scans] … on 6086a9e7 — FAIL, exit 1, 2905 passed, 43 failed, 54 skipped, 95/95 suites; failed: one-default-assistant-profile, failure-answers-walk, mcp-server, mcp-server-http-commit-confirmation`.
      Run the same way on `dfbc64828`, before the implementation, the same four fail with the same counts (1, 1, 39 and 2). 39 of
      the 43 are `mcp-server`, which needs `clients/mcp`'s packages, not installed here. The story leaves that suite out of its
      count, and says so.
- [x] **The way the suites were picked** misses two that read a changed file: `tapestry-explorer-sets-workspace-long-names` and
      `unused-script-copies-deleted`. Both pass. Of 102 suites it left out that I also ran, 98 pass, `harness-lint` among them, and
      four server suites were stopped at my limit of 100 seconds: three `firmware-install-e2e*` and `sets-with-no-event`.
- [x] **In Chromium,** the production build of this commit with made-up answers: see "Things tests can't catch".
- [x] _Lint, typecheck and build not configured — skipped._

## Spec adherence

- [x] **Every acceptance criterion has a passing test,** as the test plan maps them: 15 in `concept-atomization-lib`, 28 in
      `concept-atomization`. The implementation changed only the opening comments of the approved tests, and added three.
- [x] **AC1 to AC6** also hold in the browser, but for refusals and roles, which I saw in the tests alone.
- [x] **AC7.** The seven suites it names pass with no edit. The word's own picture is worked out by code that was split, so I compared
      it with the base on 10,200 random words: nodes, places, lines and opening view are identical in all of them.
- [x] **Nothing is added that the story doesn't have.** The three points under "Deviations" are within the ADR's room.

## ADR adherence

- [x] **Decision 1, the layout.** On 6,144 random concepts with a proper property tree no node overlaps, no node of the concept moves
      and nothing throws. Lines run over an Atom in objects with fields of their own, about as often as on the word's own view, as
      the story says. See finding 3 for a tree that isn't proper.
- [x] **Decisions 2 to 5** and "Settled here" match the code. The files are those of the implementation notes.
- [x] **No new package.** `react-dom` was there. The assistant's key is written nowhere.

## Concept-graph integrity

- [x] No concept, handle, schema or operation changes. No firmware reinstall is needed.
- [x] The tab is offered by `list-elements`' own `kind`, and that read and `describe-atoms` walk the sets the same way, to any depth.

## Things tests can't catch

- [x] **No secrets, debug code, commented-out code or untrue comments** found.
- [x] **Races.** With answers held back 900 ms: going to another element, hiding while it reads, closing the panel or leaving the page
      while the Atoms are made. Nothing late was drawn, the toast came, and another visit started with none shown.
- [x] **Focus and keyboard.** Arrows, Tab and Enter reach everything. Esc in the card closes the card alone, also where the panel
      floats, so the portal doesn't let it through to the page. After making them the focus is on "Hide atomization".
- [x] **The view** came back to where it stood at 1600, 1100, 900 and 700 px, on *dog* and on a concept of 90 elements, and after a
      failed read. All the Atoms were in view each time.
- [x] **A drag** is kept when the Atom is made, and "Put back" returns it. Light and Dark both read well.
- [x] No page error in any run.

**Whether the tests notice a fault.** I put 45 faults into scratch copies, one at a time. 41 were caught. Two of the other four changed
nothing I could find: leaving out the strips' check, and letting the line cross the element's own name. The last two are findings 1 and 2.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling. `ui/vite.config.js` gains the one module the ADR names.

## Findings

### Blocking

None.

### Non-blocking

1. **`ui/src/pages/explorer/ConceptGraphical.jsx:207`** — no test fails without `key={shown.key}`. The code is right. Without the key,
   showing Fido's while Rover's card is open gives a card "Create the Atoms of Fido?" over Rover's counts, until Fido's answer is in.
   That is a yes to a change that can't be undone. Seen by taking it out in a scratch copy. Optional: a test that holds Fido's answer
   back with Rover's card open and expects "Reading Fido…" alone.
2. **`ui/src/pages/explorer/PreviewPanel.jsx:329`** — no test fails without `showAtoms` there. The code is right. Without it the
   overview stands under the tab's content, in a second tab panel with the same id. Optional: assert that there is one tab panel.
3. **`src/lib/explorerWordAtoms.js:249`** — two values can overlap when a property points both to the primary property, or an object,
   and to the JSON Schema node. The concept's layout moves its first level by itself, so two Atoms in different columns can come level,
   and the values share one column. In 157 of 1,245 random concepts where one property in twenty was made so, and in none with a proper
   tree. The repo calls such a tree tangled (`tangled-tree`) and refuses to change it. The word's own view doesn't have the overlap.
   Optional: place each value no nearer than a row to the one above.
4. **`product-team/guides/tapestry-explorer-design-words.md:1019`** — CH360's row says where "Create its Atoms…" stands, and now leaves
   out the tab "Atomization". The guides are the product team's: a line in ledger row `2026-12-22-graphical-view-words-await-design`
   would carry it.

### Harness friction

1. `5-review.md` step 1 and `roles/reviewer.md` still say to run `npm test`, with no word on a live instance. The row
   `2026-12-08-review-gate-on-live-instance` has it, with this story's own case added in this diff.

## Not checked

- The whole gate, and the suites that need a stack.
- Any running instance. The answers were made up, so a refusal by the real `create-atoms` was seen only in the tests.
- The story's figure of 741 drawn elements on the shapes of five staging concepts: that data is not in the repository.
- The word's own page in a browser: the made-up instance doesn't answer its reads. Its suites and the comparison above cover it.
- Safari and Firefox, and a real phone. At 390 px the page keeps its width of 760 px, as before this change.

## Verdict
**PASS**

Still owed, as the story says: the owner's look on staging, on *dog* and on a large concept.

## On PASS (same commit)

- [x] Story `**Status:**` flipped to `Done` in place, by the session that commits this review.
- [x] Completion detection: no book in `engineering-team/audits/` covers this epic, so there is none to close.

## After the review

Written by the session that built the change, not by the Reviewer.

- **Findings 1 and 2:** closed by two tests, CEA-U29 and CEA-U30. No product code changed. Each fails on the fault its finding names, in a
  scratch copy, and passes on the branch.
- **Finding 3:** ledger row `2026-12-28-values-overlap-in-a-tangled-tree`.
- **Finding 4:** ledger row `2026-12-22-graphical-view-words-await-design`.
- **Harness friction 1:** ledger row `2026-12-08-review-gate-on-live-instance`, which now points to `roles/reviewer.md` too.
- **CI found one failure** that no local run did, the Reviewer's included. `test/operations/graph/one-judge-a-call.test.js` (OJ15) keeps the
  name `sharedOf` for two files of the operations, and `src/lib/explorerWordAtoms.js` had a helper of that name. It is now `valuesOfSeveral`,
  with nothing else changed. The local runs had picked suites that name a changed file or scan its folder themselves; this one scans
  `src/` through `test/helpers/discoverSuites.js`.
