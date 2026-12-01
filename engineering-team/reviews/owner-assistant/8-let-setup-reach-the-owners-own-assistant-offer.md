# Review: Story 8 — Let an owner reach Account Setup's offer of their own Tapestry Assistant from /setup, before the ask

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-01
**Diff:** `git diff 2bc71e481..HEAD` (HEAD cc4de4c66; 2bc71e481 is the merge of PR #230, the branch point). The commits: story f370df06e, failing tests 38898854b, test amendment 7234c8335, implementation cc4de4c66. The implementation commit changes no file under `test/` (`git show --stat cc4de4c66`: the story and `ui/src/pages/setup/Index.jsx`).

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, on a clean tree at HEAD, before anything was written:

  `20261201T135823Z-70614-556d started 2026-12-01T13:58:23.744Z on cc4de4c6 — FAIL, exit 1, 9000 passed, 55 failed, 659 skipped, 486/486 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`

  - **The nine failures are the environmental ones, and nothing else failed.** The diff touches none of their files: no `package.json`, nothing under `src/`, no router patch. The three load-sensitive suites (`operations/lifecycle/seed-firmware`, `operations/graph/update-node-shared`, `operations/lifecycle/migrate-job`) passed in this run, so none needed a rerun.
  - **The run record is clean.** No suite has `error` or `envChanged`, and `strayErrors` is `[]`. There are 486 suites, one more than story 7's review run (485): the registry gains only this story's suite.
  - **The suites this story adds or names, and their neighbours, all pass:**

    | Suite | Passed / failed / skipped |
    |---|---|
    | `owner-assistant-setup-ask-link` (new) | 10 / 0 / 0 |
    | `owner-assistant-which-screens` | 31 / 0 / 0 |
    | `setup-status` | 38 / 0 / 2 |
    | `owner-assistant-score-surfaces` | 41 / 0 / 0 |
    | `appearance-setting` | 16 / 0 / 0 |
    | `appearance-setting-light` | 11 / 0 / 0 |
    | `appearance-setting-working` | 14 / 0 / 0 |
    | `appearance-setting-home` | 19 / 0 / 0 |
    | `setup-alert` | 6 / 0 / 0 |
    | `setup-alert-polish` | 17 / 0 / 0 |
    | `setup-create-account` | 19 / 0 / 0 |
    | `setup-open-sign-up` | 41 / 0 / 0 |
    | `assistant-setup-state` | 26 / 0 / 2 |
    | `retire-offering-vocabulary` (V8: test filenames) | 10 / 0 / 0 |

- [x] The new suite run directly: `node test/owner-assistant-setup-ask-link.test.js`, 10 passed, 0 failed.
- [x] UI build: from `ui/`, `npx vite build --outDir <scratchpad>/ui-build-review-8 --emptyOutDir` exits 0. The only warning is the chunk-size one that was already there.
- [ ] `npm run test:playwright`: not run. `playwright.config.js` targets `localhost:7778`, and the local stack serves the main checkout, not this worktree, so a run there would test another branch. The story asks for no browser check: H1 and H2 work out the hover and focus from the stylesheet.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behaviour beyond the story. The only code change is `Index.jsx`. The stylesheet, the Create your account page, the Setup Alert, `setupStatus.js` and the server are untouched, as the story's Out of scope says.

| AC | Where it's built | What tests it |
|---|---|---|
| AC-1: before the ask, step 1's done row is a link to `/setup/create-account`, with the chevron, and the page offers the ask | `Index.jsx:30-33` (`sbaActsForOwner`), `:49` (the row is a `Link` when linked), `:51` (`to: step.path`), `:61` (the chevron), `:137-141` (`linked` only for the account step and those two states) | W1 (`test/owner-assistant-setup-ask-link.test.js:207`): one and three steps done; the link holds the whole row; `App.jsx` routes the href to `<SetupCreateAccount />`; that page, for the same owner, shows the ask button |
| AC-2: the same link with an unreadable slot; the page says why | the same lines; `sbaActsForOwner` includes `'unreadable'` | W2 (`:226`): the unreadable line word for word, and no ask button |
| AC-3: step 1 still reads done; the progress line and the Setup Alert count it; no new words | `:52` (done ✓, `is-done` on the marker), `:55` ("Done: "), `:57` (done badge), `:36` (the SBA sentence, unchanged) | D1 (`:244`), D2 (`:261`), D3 (`:281`) |
| AC-4: every other done row stays plain; not-done and unmarked rows link as today | `:49`/`:51`: a `div` with `bs-setup-step is-done` when not linked, exactly as before | U1 (`:304`), U2 (`:317`), U3 (`:333`), including the Create your account page's own done row |
| AC-5: the linked row answers hover and keyboard focus as a not-done row does, in both themes; plain done rows answer no hover | `:51`: the linked row leaves off the row-level `is-done`, whose only stylesheet use is `.bs-setup-step.is-done:hover` (`ui/src/styles.css:8794`) | H1 (`:489`), H2 (`:523`) |
| AC-6: the suites that pin `/setup` pass; the gate fails only the environmental nine; the UI builds | — | The gate and the build above |

**The claim the fix rests on, checked.** The row-level class `is-done` appears in the stylesheet in exactly one rule, `.bs-setup-step.is-done:hover` (`styles.css:8794`). The other `is-done` rules style the marker (`:8798`), the badge (`:8803`) and the Assistant pages' cards (`:9048`, `:9187`, `:10971`). No other stylesheet under `ui/src` names it. So without the class, the linked row looks exactly like a plain done row at rest (the same `.bs-setup-step` rules, `:8716`), plus the chevron. It answers `.bs-setup-step:hover` and `:focus-visible` (`:8728`, `:8735`) as the not-done rows do. The global `a` and `a:hover` colours (`:35-36`) are outranked by `.bs-setup-step`'s and `.bs-setup-step:hover`'s `color: inherit`, as they are for the not-done rows, so the text keeps its colour.

**The deviation's premise, checked.** I narrowed the hover rule to `div.bs-setup-step.is-done:hover`, ran the two appearance suites, and reverted. `appearance-setting` failed T1 and T4 (14 / 2), and `appearance-setting-light` failed T1 (10 / 1), as the story's Deviations say.

**Mutants.** I applied each mutant to `Index.jsx` with perl, ran the new suite, and reverted it with `git checkout -- <file>`. After the last revert, `git diff HEAD --stat` and `git status --short` were empty.

| # | Mutant | Result |
|---|---|---|
| M1 | the linked row keeps `is-done` | killed: H1 |
| M2 | step 1 linked whenever it is done | killed: U2, H2 |
| M3 | every done step linked | killed: U1, U2, H2 |
| M4 | linked before the ask only | killed: W2 |
| M5 | no chevron | killed: W1, W2 |
| M6 | the link goes to `/setup` | killed: W1, W2 |
| M7 | `is-done` dropped from every done row | killed: H2 |
| M8 | `aria-label={step.label}` on the link, which replaces its name and so drops "Done: " and the sentence | **survived** (non-blocking 1) |
| M9 | `tabIndex={-1}` on the link | **survived** (non-blocking 1) |
| M10 | the linked row drops the "Done: " prefix | killed: W1, W2, D1 |
| M11 | a link inside the sentence, the row a `div` | killed: W1, W2 |
| M12 | the linked row's marker is its number, not a done ✓ | killed: W1, W2, D1 |
| — | `Index.jsx` from 7234c8335 (no implementation) | W1, W2, H1 fail; 7 passed, as the test plan's Verification says |

**The test amendment (7234c8335) is sound, not a weakening.**
- It drops one check from D1: "the row keeps class `is-done`". That class is exactly what the fix the owner chose removes. Everything D1 still checks is what a person sees or hears: the done ✓, the done badge, "Done: ", the label and the SBA sentence.
- `rowsOf`'s `done` (`:187`) now needs all three marks, where it needed one class before. That is stricter for every test that reads it (W1, W2, U1, U2, H2, U3's "should not read done").
- What the dropped check guarded, that plain done rows keep their no-hover, is still pinned by behaviour: H2 kills M7.
- It landed before the implementation, and the implementation commit touches no test. The owner's choice of the page-only fix is recorded in the story's Deviations and the test plan's Amendment. I didn't see the owner's decision itself; I checked that both documents record it the same way.

## ADR adherence

- [x] No ADR. The story is a Bug under Standard, and its "Why no ADR" holds. `sbaActsForOwner` (`Index.jsx:30-33`) is exactly ADR 0005 decision 6's condition for the SBA sentence (`'before-ask'` or `'unreadable'`). It is now named, and shared by the sentence (`:36`) and the link (`:140`), so the row links exactly when it promises a Tapestry Assistant of the owner's own. Decision 6 is extended, not changed: step 1 stays done, the Setup Alert and `status.js` are untouched, and no one is prompted.
- [x] **The link lands where the offer is.** `/setup` decides with `ownerAssistantState`; the destination decides with `createAccountState`, which uses `mayCreateAssistant` (`createAccountState.js`). For a session as AuthContext builds it, `ownAssistantPubkey` is always filled (`ui/src/context/AuthContext.jsx:75`, `:183`). So `mayCreateAssistant(owner)` is true exactly for `'before-ask'` and `'unreadable'`, as ADR 0005 decision 2 says, and every linked row opens `OwnerBeforeAsk`. W1 and W2 render the destination for the same session.
- [x] The rule this lifts is setup-status-and-alert #1's: a done card is not a link. That story left out "any link from a done card back to them" (`stories/done/setup-status-and-alert/1-setup-shows-where-you-stand.md:115`), and kept the card's hover off "since it is not a link" (`:147`). The rule is lifted for this one row in these two states only. U1, U2 and H2 pin the rest.
- [x] No new dependencies. `Link` was already imported.
- [x] Deviations: the three recorded ones match the diff. The full gate of the change is this review's run (non-blocking 4 on the story's wording).

## Concept-graph integrity

- [x] No concept, schema, firmware or wire-format change. There are no handles to check and no firmware reinstall.
- [x] Not applicable: no concept lookups.

## Things tests can't catch

- [x] No secrets. There is no 64-hex literal in the diff. The suite's keys are `'2b'.repeat(32)` and the like, and no SBA pubkey is used.
- [x] No debug logging, `TODO` or commented-out code. The suite's `console.log` lines are its runner's, as in its siblings.
- [x] **Accessibility of the linked row.**
  - It is a real `<a>` (react-router's `Link`), so it is in the tab order and gets the not-done rows' focus ring (`styles.css:8735`, H1).
  - Its name comes from its content: "Done: Create your account Done This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own." The ✓ and › are `aria-hidden` (`Index.jsx:52`, `:61`).
  - That is the not-done rows' shape ("Not done: " + label + badge + sentence, `:69-80`). The label names the page the link opens, whose heading is the same label (`CreateAccount.jsx`, `CREATE_ACCOUNT_STEP.label`), so the link's purpose is clear from its text.
  - "Done" is read twice, because the badge (`:57`) isn't hidden from screen readers. That was already so on the plain done row, and the story pins "no new words" (non-blocking 2).
- [x] **Points of view and the four invariants.** The change renders from the signed-in person's own session and the shared setup status. It makes no trust judgment, gates no publication and stores no view. Nothing here depends on a POV.
- [x] **Concurrency.** Not applicable: one render path, no effects added.
- [x] **Security.** The link is a client-side route to a page anyone may already open. The ask on that page keeps the server's own check.

## House rules check

- [x] Concept Graph API authority: not engaged; no concepts.
- [x] No new lint, typecheck or build tooling. The suite reuses `test/helpers/jsxRender.js` and the appearance suites' `parseCss` and `isScope`.
- [x] Per-deployment SBA pubkey: no literal.
- [x] ADR 0015's `LEGACY_*` constants are untouched.

## Product-guide adherence

- [x] Not applicable. No PRD backs this story. It adds no words to any screen (D3), only the existing chevron.

## Findings

### Blocking

None.

### Non-blocking

1. **Two survivors on the assistive side of AC-3 and AC-5** (`test/owner-assistant-setup-ask-link.test.js:244-259`, `:489-521`; the code at `Index.jsx:51` has neither fault).
   - **M8.** An `aria-label` on the link would replace its name and drop "Done: ". D1 checks that the screen-reader span is there, not what the link is called.
   - **M9.** `tabIndex={-1}` would take the row out of keyboard reach. H1 judges only the stylesheet's focus ring.
   - The render harness computes neither names nor tab order, so both pass.
   - Optional: in W1 and W2, assert the link carries no `aria-label`, `aria-labelledby` or `tabIndex`.
2. **"Done" is read twice in the link's name** (`Index.jsx:55`, `:57`). The badge is visible text without `aria-hidden`, after the screen-reader "Done: ". This predates the story (the plain done row reads the same) and matches the not-done rows, which read their badge. The Assistant hub hides its done badge from screen readers (`ui/src/pages/assistant/Index.jsx:57`). Now that this content is a link's name, a later a11y pass on /setup's rows could do the same. That is a decision for its own story, not this one's "no new words".
3. **The stylesheet's comment is now half true** (`ui/src/styles.css:8793`): "A done step is not a link, so its card answers no hover." One done step is now a link. It stays correct only because that row leaves off `is-done`. So the row-level `is-done` now means "done, and not a link". A later rule on `.bs-setup-step.is-done` would miss the linked row. The JSDoc at `Index.jsx:41-47` records this.
   - Optional: reword the CSS comment. First check that a comment-only edit keeps `appearance-setting` T1 and T4 green; I didn't test one.
4. **The story's "again in full after the change" names no run** (`8-let-setup-reach-the-owners-own-assistant-offer.md:82`). The engineering README asks for a `gate:status` line wherever a verdict is recorded. The run on this worktree after Test Design, `20261201T125518Z-10646-14c3` on `7234c833+dirty`, also failed `operations/lifecycle/seed-firmware`, the known timeout under load. That suite passed in this review's clean run.
   - Optional: cite this review's run, `20261201T135823Z-70614-556d`, instead.
5. **The epic's list has no row for story 8** (`engineering-team/epics/owner-assistant.md:20-26` stops at 7). Story 7's review found the same gap. Bookkeeping for the session: add row 8 (G5.9.h) in the On PASS commit.

### Harness friction

1. One, minor. The first run of the test plan proved a throwaway stylesheet fix with mutants against its own suite only. AC-6 named the appearance suites, and their frozen-baseline tests failed in Implementation, which cost a round trip to Test Design. The test plan's Amendment records the miss. Workflow 3 has no mutant step: trying a throwaway fix is the Tester's own practice, and its step 5 checks only that the new tests fail. A line there would catch this earlier: when a plan proves a throwaway fix, also run that fix against every suite an AC names. Candidate `meta` row for OPEN.md, at the session's discretion.

## Verdict

**PASS**

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. Per the brief, the session applies this bookkeeping and commits; the Reviewer leaves the story's Status alone.
- [x] Completion detection performed. The result is in the hand-off to the session, not in this file.
