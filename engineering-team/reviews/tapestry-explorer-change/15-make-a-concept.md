# Review: Story 15 — Make a concept

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff nousclawds4/staging...A12.6-make-a-concept` at `370a35e19` (story `cb0fa8644`, design `551531fa2`, ADR `176c5d490`, failing tests `80e7aa0e7`, staging merged in `6f7872b83`, renumber `dc8c12d17`, test-side fixes `1de0542e5`, implementation `370a35e19`). `nousclawds4/staging` is `88d68a728`, the merge base.
**Story:** `engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md` (its Deviations)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md` (Accepted; owner decisions 1 to 4)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md` (with "Changed during implementation")
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md`, subsection "Making a concept" and decisions 22 to 24; words file section 4.9 (CH2, CH15 to CH17, CH26, CH27, CH32 to CH35, CH47, CH52 to CH54, CH63, CH64, CH144 to CH158, X127, L16); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html`, read as CSS and markup, and its siblings `NewElement.dc.html` and `NameTaken.dc.html` for owner decision 1.
**Verdict:** CHANGES_REQUESTED in round 1; PASS in round 2 (below)

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree of `A12.6-make-a-concept` at `370a35e19` (`/tmp/claude-1000/s/600391402919/scratchpad/review15`), with `node_modules` and `ui/node_modules` symlinked from the main checkout (hence "+dirty" in the run records); the symlinks were removed after.

- [x] **The story's suites and their neighbours, one by one** (`node <file>`):

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/operations/graph/concept-names-preview.test.js` (NR1 to NR6) | 6 | 0 |
  | `test/operations/graph/lookup-name-concepts.test.js` (LC1 to LC10) | 10 | 0 |
  | `test/operations/graph/create-concept-holder.test.js` (KH1 to KH4) | 4 | 0 |
  | `test/tapestry-explorer-new-concept-lib.test.js` (NL1 to NL9, NW1) | 10 | 0 |
  | `test/tapestry-explorer-new-concept.test.js` (NC1 to NC18) | 18 | 0 |
  | `test/operations/graph/lookup-name.test.js` (node mode, not changed by the diff) | 9 | 0 |
  | `test/operations/graph/create-concept.test.js` | 48 | 0 |
  | `test/operations/graph/concept-names.test.js` | 5 | 0 |
  | `test/operations/help-matches-answers.test.js` | 24 | 0 |
  | `test/tapestry-explorer-page.test.js` (P16, P20 changed) | 37 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4 changed) | 11 | 0 |
  | `test/tapestry-explorer-new-element.test.js` (story 4) | 14 | 0 |
  | `test/tapestry-explorer-name-taken.test.js` (story 5) | 10 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` | 32 | 0 |
  | `test/tapestry-explorer-lib.test.js` (W2, every WORDS id against the words file) | 8 | 0 |
  | `test/tapestry-explorer-delete-node.test.js` (story 7, the toast's `path`) | 15 | 0 |

- [x] **`npm test`, the full gate, stack-free.** `BRAINSTORM_BASE_URL=http://127.0.0.1:9 CONCEPT_GRAPH_URL=http://127.0.0.1:9 GATE_LABEL=reviewer-s15-stackfree npm test`. `npm run gate:status -- --label reviewer-s15-stackfree`:
  `20261215T210733Z-3144578-3e35 [reviewer-s15-stackfree] started 2026-12-15T21:07:33.147Z on 370a35e1+dirty — FAIL, exit 1, 12644 passed, 292 failed, 542 skipped, 712/712 suites; failed: …` (45 suites).
  **None of the 45 comes from this diff.** From the run record: every `test/tapestry-explorer-*` suite passes (63 suites, 744 passed, 0 failed, the Implementer's own count), as do the five new suites and every suite the diff touches. The failures fall into machine causes:
  - `micromark` and `yargs` are missing from the main checkout's `node_modules` (which the worktree borrows): the `operations/export/*` suites, `list-node-links`, `protected-outside-write-path`, `installed-firmware-readers`, `rules/check-brain*`, `retired-rules`, `markdown-links`, and `no-password-on-a-shell-command-line`;
  - live-stack suites that reach something other than a stack through other settings (the goal and brain suites: `capture-a-goal-and-see-it`, `structures-the-brain-can-trust`, `the-brain-survives` and their siblings, `teach-it-what-matters`, `operational-direction`, `open-ranking-*`);
  - the queue and schedule suites (`tagging-edges-*`, `task-queue-*`, `assistant-self-map-check`, `assistant-scores-route`) under a load average near 68 on 32 CPUs, and `container-apt-refresh`, which refuses NixOS's docker path.
  I ran nine of them alone in the branch worktree and in a worktree of the staging base `88d68a728`, with the same settings, and each fails identically on both: `firmware-from-list` (32/1), `check-brain` (60/6), `export/nostr` (15/1), `list-node-links` (2/6), `author-scoped-inspection-roster` (10/5), `task-queue-jobid-valid` (0/3), `tagging-edges-overdue` (20/10), `no-password-on-a-shell-command-line` (80/8), `event-less-create-set` (23/1). Four more (`profile-lookup-bounds`, `assistant-taggings-publish`, `open-ranking-rank`, `assistant-self-map-check`) print no summary line alone, so that comparison is not made; none of them names a file this diff changes.
  An earlier full run without those settings (`20261215T205609Z-2835598-96a6`, label `reviewer-s15`) stalled on the TL suites at 710 of 712 and I interrupted it (Harness friction 1).
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **The UI build:** `cd ui && npx vite build --outDir <scratch dir outside the repo>`: built in 1 m 21 s with only the existing chunk-size warning. The bundle is `index-D7sCL1Cy.js`, the same file brain-fresh serves, so the browser check below saw exactly this commit's page.
- [x] **A read-only browser check on brain-fresh** (Playwright, script `/tmp/claude-1000/s/600391402919/scratchpad/rev15browser/check.cjs`, built on the Implementer's `smoke15/run.cjs`). Every GET was proxied to the container's own loopback; every non-GET was answered by the script and never reached the instance. The page sent three POSTs to `create-concept` (`{"name":"Gnu"}`, `{"name":"Gnu Herd"}`, `{"name":"Gnu Herd","plural":"!!"}`), all answered by the script. brain-tapestry was not touched. Measured, against the drawing's CSS:

  | What | Drawing | Built (1280 / 900 / 760 px window) |
  |---|---|---|
  | Card head caption padding | `.nc-head > p` 16 px | 16 px |
  | "New concept" from the card's right edge | `.nc-head` padding-right 8 px | 9 px including the 1 px card edge, 44 px high |
  | Form margin, padding, gap, edge, radius | `.nc-form` 0 16 16, 16, 16, 1 px, `--radius-lg` | 16/16/16, 16, 16, 1 px, 9 px |
  | Title | `h3.body`, weight 600 | 16 px/24 px, weight 600, margin 0 |
  | Label to input to lines | `.nc-group` 4 px | 4 px |
  | One-line input | width 100%, max 480 px; none under 1024 px | 480 px / 784 px (card width) / 644 px |
  | Concept form's text area | inline `max-width: var(--container-prose)` (48rem) at every width | 768 / 768 / 644 px |
  | Lines under inputs | `.nc-line` margin 0, prose max, body colour | margin 0, 768 px max, body colour |
  | Side scroll | none at 760 px | 0 px at all three |
  | The made toast | tick, sentence `flex: 1 1 200px`, role status | 1 tick, 200 px basis, role `status` |
  | Focus after a make | "New element" | "New element" |
  | `key-in-use` panel | `.nc-panel`, no margin, CH156 naming kennel and `dogHouse` | margin 0, "The concept **kennel** already has the concept key `dogHouse`…", focus on Name |
  | `bad-name` on Plural | problem line first in `aria-describedby`, `aria-invalid`, focus | `plural-problem plural-line`, `aria-invalid="true"`, focus on Plural, CH154's no-slug form |
  | A guest | no control | 0 "New concept" controls |
  | **New-element form's text area** | `NewElement.dc.html:69` and `NameTaken.dc.html:100`: inline `max-width: var(--container-prose)` at every width | 768 px at 1280; **784 px, `max-width: none`, at 900** (Blocking 1) |

- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] **Not seen:** Dark mode and the 2 px focus outline were not measured by me (the Implementer's Dark screenshots in `smoke15/` look right); the `created` landing was seen only with a canned answer naming an existing concept (person), not a real write.

## Spec adherence

- [x] Every acceptance criterion has a test that failed before the code (the test plan's Verification at `176c5d490`), and every one passes now: who sees the control (NC1), the form (NC2 to NC4, NC8, NL1, NR1 to NR6), the name is taken (NC5, NC6, NL2, NL3, LC1 to LC10), already made here (NC7, NL4, KH4, LC5), made (NC8 to NC10, NL5), found only at the end (NC11, NL6), refused (NC12 to NC16, NL7 to NL9, KH1 to KH3, NR5), the empty table for a writer (NC17, P20), looks and reach (NC18 and the role checks), words (NW1, W2).
- [x] Strings are verbatim. I read `WORDS.CH2` and `CH144` to `CH158` (`src/lib/explorerWords.js:483-498`) against the words file's rows (`tapestry-explorer-design-words.md:758-784`), including the array orders the ADR names; NW1 and W2 hold them. CH146 is filled whole from `previewOf(name).description` (`NewConceptForm.jsx:184`), so "Zebra Finch is a concept." is the operation's own sentence; seen in the browser.
- [x] Decision 22's concept words (CH149, CH150, CH151) replace CH39, CH41 and CH42 in this box only; `nameBox` and story 5's box are untouched.
- [x] No page shows an operation's message: `answerOf` passes only `input` (text) and `holder` (three fields) beside the code (`explorerChange.js:203-206`); NC12 to NC16 check it.
- [x] The test-side fixes (test plan "Changed during implementation", 1 to 8) each keep their test's intent. P20 now checks both the owner and an admin; P16 adds an exact-one-button assertion; HM20's new `call` row kind checks each flag against the operation's inputs and enums. None weakens an assertion. `test/operations/graph/lookup-name.test.js` is not in the diff and passes.
- [ ] **Owner decision 1 is applied to the concept form only for the text area under 1024 px** (Blocking 1).

## ADR adherence

- [x] Files match the Implementation notes, file for file (server, shared rules, page, CSS, Vite alias). Nothing outside them changed in `src/` or `ui/`.
- [x] Decision 1: `conceptNames.js` requires only `./slug` (`conceptNames.js:32`); `defaultPlural` and `defaultDescription` are called by `K.cleanInputs` (`_concepts.js:241`) and `K.conceptNodes` (`_concepts.js:301`); `previewOf` and `nameReason` are the page's only source of the slug, plural, description and key. The page imports them through `@tapestry/conceptNames` (`NewConceptForm.jsx:5`) and never `slugOf`; "C++" previews `c++` (NR4, NC2).
- [ ] Decision 1 says `slug` is "moved from dtag.js unchanged"; its source is not unchanged (Blocking 2).
- [x] Decision 2: concept mode is a separate branch at the top of `run` (`lookup-name.js:115`), with its own scope element `'concepts'` in the cursor (`lookup-name.js:209`); node mode's statements, answer keys and scope are untouched, and `names` and `firmware` are set only by `conceptsRun`. Read on brain-fresh: `name=Sets&of=concepts` answers firmware's **set** by its plural with `names` and `firmware: true` and no repeat; `name=set` answers it as the repeat; `concept` with `of=concepts` is refused `invalid-input`.
- [x] Decision 3: `K.repeatOf` (`_concepts.js:704-707`) is `standingAt` at `CN.toSlugName(name)`, which equals the old `names.oSlugs.singular` for the cleaned name; `create-concept.js:98` and `lookup-name.js:224` both call it. `create-concept`'s 48 tests pass unchanged.
- [x] Decision 4: `holder` is built from `held.concept` (`create-concept.js:115-116`), filtered to three fields by `holderOf` (`refusal.js:35-38`), documented in `REFUSAL_SCHEMA` (`openapi.js:28-32`). The message and status are unchanged (KH1, KH3).
- [x] Decisions 5, 6, 7, 9, 10: as built and as seen in the browser. The control lives in `ConceptsTable` alone, so `TapestryConceptsTable` never shows it (NC1).
- [x] Decision 8: one toast mechanism. `show` stores one page (`shownAt`) and one effect clears on any other path (`ToastContext.jsx:29-38`); PR #485's `path` and this story's `at` both feed it (Non-blocking 1). The ADR orders navigate-then-show; the code shows then navigates (`NewConceptForm.jsx:118-124`), as `useDeleteWord.js:116-117` does; the toast survives, seen in the browser.
- [x] No new dependency; the Vite alias and the two `commonjsOptions.include` entries are the ADR's.

## Concept-graph integrity

- [x] Handles: none written in code. The assistant key comes from `K.assistant()` at run time (`lookup-name.js:223`, `create-concept.js`); the suites use the test constant `'dd'×32`. No 64-hex literal and no `82b75e47` in the added lines.
- [x] Firmware reinstall: not needed; no concept definition changes (ADR Consequences).
- [x] Orientation: the ADR records `/summaries` then `/neighbors` on brain-fresh.
- [x] Principle 4: the only write is `create-concept`, unchanged in what it writes.

## Things tests can't catch

- [x] No secrets, no `console.log`, no commented-out code in the added lines.
- [x] Rights: `create-concept` and `lookup-name` are both `access: 'owner-and-admins'`; the control shows only when `canChange('owner-and-admins', role)` holds; a guest saw none in the browser.
- [x] Races: a late lookup answer is dropped by story 5's key check; the submit guard looks first when the current name has no answer (`NewConceptForm.jsx:141-147`); every input is disabled while sending.
- [x] Input at the boundary: concept mode cleans and checks the name with `K.cleanInputs` before any read (`lookup-name.js:203`); the typed holder name is never parsed for bold marks (`Words` splits the template before filling, `NewConceptForm.jsx:33-43`).
- [ ] `src/lib/slug.js:15` holds two invisible combining characters in source (Blocking 2).

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling; the Vite change is an alias and two includes, as the ADR authorizes.
- [x] No hardcoded SBA pubkey.

## Product-guide adherence

- [x] Words verbatim (above).
- [x] Looks compared with the drawing's own CSS, not the ADR's restatement (table above). Head, form box, title, gaps, input widths, narrow rule (`max-width: 1023px`), lines, panel margins and the two toast bases all match `NewConcept.dc.html`. No padding leaks into the head from `.explorer-table-head` (16 px all round, as `.nc-head > p`), and the Word page's padded `.explorer-fields .explorer-field-note` does not reach these lines (padding-left 0).
- [ ] Owner decision 1's shared form: the new-element form does not follow its own drawing's text area under 1024 px (Blocking 1).

## Findings

### Blocking

1. **`ui/src/pages/explorer/explorer.css:2829-2836`**: the prose-width text area under 1024 px is scoped to `.explorer-concept-form` alone, so the new-element form's Description loses it. Owner decision 1 (ADR Decision 12, table row "The text area") says to fix these values "once, in the shared form's own rules (`.explorer-change-form` …), so the new-element form and the new-concept form both follow their drawings, which agree on these values". The new-element drawings hold the text area at `max-width: var(--container-prose)` at every width (`NewElement.dc.html:69`, `NameTaken.dc.html:100`), exactly as `NewConcept.dc.html:208` does. The shared narrow rule `.explorer .explorer-change-form .explorer-input { max-width: none }` (`explorer.css:2820-2822`) comes after the shared text-area rule (`explorer.css:2597-2604`) at equal specificity, so under 1024 px it wins for the element form's `explorer-input explorer-textarea` (`FieldInput.jsx:74`). Measured on brain-fresh, at a 900 px window, the new-element form's Description is 784 px wide with `max-width: none`; up to 1023 px it can reach about 900 px against the 768 px cap. The story's Deviation "`.explorer-concept-form` holds one rule" (`15-make-a-concept.md:94`) describes the problem and then fixes only one of the two forms it affects. Asked change: put `max-width: var(--container-prose)` on `.explorer .explorer-change-form .explorer-textarea` inside the narrow block (after the input rule), so every change form keeps it; correct the Deviation line. NC18 (`test/tapestry-explorer-new-concept.test.js:1336-1337`) requires a `.explorer-concept-form` rule to exist; if that block becomes empty, route the NC18 change through the Tester and record it in the test plan's "Changed during implementation", as the other eight were.
2. **`src/lib/slug.js:15`**: the diacritics range is written with the literal combining characters U+0300 and U+036F (`/[̀-ͯ]/g`) instead of `dtag.js`'s `/[̀-ͯ]/g`. ADR Decision 1 and its Implementation notes say `slug` is "moved from dtag.js unchanged", and this is the canonical slug every one of `dtag.slug`'s 17 callers now runs through. Behaviour is the same (I checked six names, "Ångström unit", "Crème brûlée", "C++", "naïve café", "ŞĞÜ" and a string holding both end points, against the old expression: all equal), and NFC normalization leaves the two marks in place. But the range can't be read or reviewed (the first mark renders on top of the `[`), the function's own comment says it "Must match the client-side version exactly", and the built bundle now carries the rule in two spellings, the escaped one in the browser's other copies and this one. A name rule made of characters that "draw nothing where they are" is the hazard `conceptNames.js` refuses in names. Asked change: restore the `̀-ͯ` escapes, so the moved line is byte-for-byte the old one.

### Non-blocking

1. **`ui/src/pages/explorer/ToastContext.jsx:35`, `ui/src/pages/explorer/NewConceptForm.jsx:122`**: one mechanism, two ways in. PR #485 gave `show(toast, { path })` (`useDeleteWord.js:116`); this story adds `toast.at` as an alias, read when no `path` is given. The stored page and the clearing effect are shared, so there is no second mechanism in behaviour, and NC18 (`test/tapestry-explorer-new-concept.test.js:1309`) requires `at`. Optional improvement: call `toast.show(t, { path })` from the form and drop `at`, with the Tester changing NC18, so the next caller has one spelling.
2. **`ui/src/pages/explorer/NewConceptForm.jsx:160-166`**: the failure panel's title and sentences use the name as typed *now*, not the name that was sent. After a `key-in-use` refusal, editing Name rewrites "The concept {name} was not made" and its key line live, so the panel can name a concept that was never sent. Optional improvement: fill them from `last.current.name` and that name's preview.
3. **`ui/src/pages/explorer/explorer.css:2884-2886`**: the box's row line is muted (`--text-muted`), while `NewConcept.dc.html:136` and story 5's own `NameTaken.dc.html:71` draw it in the body colour. This is story 5's rule, unchanged here, so not this story's to fix; it should get an `OPEN.md` row.
4. **Stale words after approval.** `product-team/guides/tapestry-explorer-design-words.md:758` still says "Design addition for review: the owner approves these words before Architecture", and `:784` (CH158) still says "Pending the owner (design guide, decision 23)", while the guide records decisions 22 to 24 as approved. `engineering-team/epics/tapestry-explorer-change.md:27` still says story 15 "Waits on a short design addition: … no drawing yet". Optional: bring the three lines up to date.
5. **`engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md`, "Linked artifacts"**: "Review: (filled in after Review phase)". Fill it with this file's path in the round that passes.

### Harness friction

1. **The full gate on this machine fails live-API suites that should skip.** Something other than a Tapestry stack answers on host `:7778`, so suites such as `profile-tags`, `tag-detail`, `pin-a-tag` and `restore-historical-data-and-fix-tl-author-filter` reach it, take it for a stack and fail, and the TL suites hang waiting on it. My first run (`20261215T205609Z-2835598-96a6`, label `reviewer-s15`) reached 710 of 712 suites with 17 such failures and was interrupted by me after it stalled; the stack-free run above points `BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at a closed port, where those suites skip. A live suite's "is the stack there?" probe should check that it is a Tapestry stack, not just that the port answers. Worth an `OPEN.md` `meta` row.

## Verdict
**CHANGES_REQUESTED**

Two blocking issues, both small: the narrow text-area rule belongs to the shared form (owner decision 1), and `slug.js` must keep the escapes it was moved with. Everything else, the server changes, the shared rules, the page, the words and the drawing's values, matches the story, the ADR and the drawing, and was seen working in a browser against brain-fresh without a write reaching it.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. (Not applicable: CHANGES_REQUESTED.)
- [ ] Completion detection. (Not applicable.)

## Round 2

**Date:** 2026-12-15
**Diff:** `git diff 370a35e19..a31ad0456`. The fix is `dd18a66f9` (`slug.js`, `NewConceptForm.jsx`, `explorer.css`, the story's Deviation). The Tester re-aimed NC18 in `a31ad0456` (test and test plan only). `8e57581dd` and `321ee8ba7` update stale wording (round-1 non-blocking 4). Two ledger rows arrived in the same range: `ledger/2026-12-15-live-suites-trust-any-7778.md` (round-1 harness friction 1) and `ledger/2026-12-15-name-box-second-line-muted.md` (round-1 non-blocking 3).
**Verdict:** PASS

All runs were made in a detached worktree (`/tmp/claude-1000/s/600391402919/scratchpad/review15b`), first at `dd18a66f9` and then at `a31ad0456`. `node_modules` and `ui/node_modules` were symlinked from the main checkout.

### Round-1 items

| Round-1 item | Asked | Result |
|---|---|---|
| Blocking 1, the narrow text-area rule | Move it into the shared change form | **Fixed.** `explorer.css:2823-2827` now has `.explorer .explorer-change-form .explorer-textarea { max-width: var(--container-prose) }` inside the `max-width: 1023px` block. It comes after the input's `max-width: none` (`:2820-2822`). These two rules have equal specificity, so order decides which wins. The `.explorer-concept-form` block is gone. No rule in `explorer.css` names `explorer-concept-form` now: `NewConceptForm.jsx:192` still passes the class, and nothing styles it. Only `NewElementForm.jsx` and `NewConceptForm.jsx` render a `ChangeForm`, so the rule reaches exactly the two forms owner decision 1 names. Measured in a browser (below). |
| Blocking 2, `slug.js` escapes | Make the line byte-for-byte equal to `dtag.js`'s | **Fixed.** The `normalize('NFD')` line in `src/lib/slug.js` (line 15) has the same sha256 as `dtag.js:26` at `88d68a728` (`06e5f642…`), and `od -c` shows `̀-ͯ`. The whole `slug` function diffs clean against the old one, and the file has no non-ASCII bytes. |
| Blocking 1's follow-on, NC18 | If the block empties, the Tester changes NC18 and records it in the test plan | **Done, in `a31ad0456`** (assessed below). At `dd18a66f9` alone, NC18 failed (17 of 18) on "explorer.css has a .explorer-concept-form block". That was a test-side fault, not a product fault. |
| Non-blocking 2, the panel's name | Fill it from the name sent | **Fixed.** `NewConceptForm.jsx:158-159` gives `sentName = cleanName(last.current.name)` whenever a panel answer stands, and `sentKey = previewOf(sentName).key`. `sendChange` sets `last.current` before every send and clears `answer`, so a standing answer always belongs to `last.current`. All three panels and the retry panel use `sentName`. `previewOf(x).key` equals `previewOf(cleanName(x)).key` for padded, accented and `C++` names. Seen in the browser (below). |
| Non-blocking 4, stale words | Update three lines | **Fixed** in `8e57581dd` and `321ee8ba7`: the epic line, the words-file header and CH158 no longer say "pending". |
| Non-blocking 1, two ways to name a toast's page (`at` and `path`) | Optional | Not taken. Still non-blocking. |
| Non-blocking 3 and harness friction 1 | `OPEN.md` / ledger rows | Filed as the two ledger rows above. |

**The corrected Deviation** (`15-make-a-concept.md:94`) is accurate. No `.explorer-concept-form` block exists. The shared narrow block holds the text area at prose width. The class is passed but no rule names it. The three drawing lines it cites (`NewElement.dc.html:69`, `NameTaken.dc.html:100`, `NewConcept.dc.html:208`) are each the form's `<textarea class="inp">`, with an inline `max-width: var(--container-prose)`. An inline style beats the drawings' narrow `.nc-form .inp { max-width: none }` (`NewConcept.dc.html:61`), so in the drawings the text area keeps prose width under 1024 px.

**The fix added nothing else.** `dd18a66f9` changes four lines of CSS, one line of `slug.js`, the panel's name in `NewConceptForm.jsx`, and the Deviation. Nothing else in `src/` or `ui/` changed. It adds no `console.log`, no commented-out code, no literal key and no new dependency.

### NC18 after `a31ad0456`

NC18 still guards the "Looks and reach" criterion, and it is stronger than before:
- **Added:** the narrow-block value check for the text area, plus an order check that the text area's rule comes after the input's `max-width: none`. Round 1's bug would have failed it.
- **Dropped:** the `.explorer-concept-form` block check, because owner decision 1 leaves no such block. Also dropped: the check that `NewConceptForm.jsx` passes that class, because no rule styles the class any more. The check that `ChangeForm` takes `className` stays.
- **Widened:** "no motion" and "nothing red" used to read only the concept form's block. They now read every rule naming `explorer-change-form`, `-fields` or `-title`, and exempt only the failure panel.
- **Recorded:** the change is change 9 in the test plan's "Changed during implementation", and the coverage row and the drawing-line row are updated to match.

I broke `explorer.css` five ways in the worktree, ran NC18 against each version, and restored the file each time:

| Broken version | NC18 |
|---|---|
| M1: the narrow text-area rule removed | fails: the text area's rule is missing from `@media (max-width: 1023px)` |
| M2: the text-area rule moved before the input's rule | fails: the order check |
| M3: `explorer.css` as at `370a35e19` (the round-1 bug) | fails: the text area's rule is missing from `@media (max-width: 1023px)` |
| M4: a `transition` on `.explorer .explorer-change-form` | fails: "no motion in the change form" |
| M5: `color: #ff0000` on `.explorer .explorer-change-title` | fails: "nothing red and no colour literal…" |

With the file restored, NC18 passes and the suite passes 18 of 18.

### Quality gates (run by reviewer)

- [x] **Every `test/tapestry-explorer-*.test.js` suite** (63 suites) at `dd18a66f9`: 743 passed, 1 failed (NC18, above). At `a31ad0456`, which changes only the new-concept suite, that suite passes 18 of 18, so the 63 suites total **744 passed, 0 failed**. That is the same count as round 1.
- [x] **The five new suites:** `concept-names-preview` 6/0, `lookup-name-concepts` 10/0, `create-concept-holder` 4/0, `tapestry-explorer-new-concept-lib` 10/0, `tapestry-explorer-new-concept` 18/0 (at `a31ad0456`).
- [x] **The other named suites:** `lookup-name` 9/0, `create-concept` 48/0, `concept-names` 5/0, `help-matches-answers` 24/0.
- [x] `bash scripts/harness-lint.sh` at `a31ad0456`: `harness-lint: clean (0 violations)`.
- [ ] **The full `npm test` gate was not re-run this round.** Round 1's stack-free run (`20261215T210733Z-3144578-3e35`, label `reviewer-s15-stackfree`) traced all 45 of its failing suites to this machine, not to the diff. Since then, the code has changed in three files (`slug.js`, `NewConceptForm.jsx`, `explorer.css`) and the tests in one. Every suite that reads those files is in the runs above.
- [x] **The UI build:** `npx vite build` of `dd18a66f9`'s `ui/` into a scratch directory produced `index-BVOO4PA0.js` and `index-BjLZflKd.css`, the same file names brain-fresh serves. So the browser check saw exactly this commit's page. (`a31ad0456` does not touch `ui/`.)

### Browser check on brain-fresh, read-only

The script is `/tmp/claude-1000/s/600391402919/scratchpad/rev15b-browser/check2.cjs`, the round-1 script with new measurements. Every GET was proxied to the container's loopback. Every non-GET was answered by the script and never reached the instance. The page sent three POSTs to `create-concept` (`{"name":"Gnu Herd"}` three times), and the script answered all three. brain-tapestry was not touched.

The table shows each Description box's width with its computed max-width in brackets, then the Name box's width, all in px. "Card" is the card's width.

| Window | Card | New-concept Description | New-element Description | Name, both forms | Side scroll |
|---|---|---|---|---|---|
| 1280 | 1232 | 768 (768) | 768 (768) | 480 (480) | 0 |
| 1023 | 975 | 768 (768) | 768 (768) | 907 (none) | 0 |
| 900 | 852 | 768 (768) | 768 (768) | 784 (none) | 0 |
| 760 | 712 | 644 (768) | 644 (768) | 644 (none) | 0 |

At 900 px in round 1, the new-element Description was 784 px wide with `max-width: none`. It is now 768 px, the same as the new-concept form and the drawings.

**The failure panel's name** was checked by answering a send of "Gnu Herd" with a refusal, then typing "Wildebeest" into Name. For `key-in-use` with a holder, `key-in-use` without one, and `not-installed`, the panel still reads "The concept Gnu Herd was not made". Its sentence still names Gnu Herd and, for `key-in-use`, the key `dogHouse` (the holder's) or `gnuHerd` (the sent name's).

**Not seen this round:** Dark mode, and a real write. The same gaps as round 1.

### Findings

**Blocking:** none.

**Non-blocking:**
1. **`engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md:472`** (Implementation notes) still lists "`explorer.css`: the `.explorer-concept-form` block (Decision 12)". **`:423`** (Debt) still says "The element form's own differences from its drawing … remain unless the owner chooses otherwise", but owner decision 1 removed them. The story's Deviation records the first. Optional: a one-line note on each.
2. **`ui/src/pages/explorer/NewConceptForm.jsx:192`** passes `className="explorer-concept-form"`, which no rule styles now. It is harmless, and useful as a hook, so leave it or drop it.
3. Round-1 non-blocking 1 (the toast takes its page as `at` or as `path`) stands as before.

**Harness friction:** none new.

### Verdict
**PASS**

Both round-1 blocking items are fixed as asked. The panel now names the name that was sent. The re-aimed NC18 checks the shared rule and its order, and it fails on the round-1 bug. Every named suite passes at `a31ad0456`. In a browser, both forms' Description boxes stay at prose width at every width.

### On PASS
- [x] Story `**Status:**` set to `Done` in place, and its Linked artifacts Review line filled.
- [ ] Completion detection: done and reported in the chat, as the template asks.
