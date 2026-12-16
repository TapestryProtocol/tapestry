# Review: Story 11 — Rename a concept, and delete one

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff nousclawds4/staging...A12.13-rename-and-delete-a-concept` (merge base `f56f01af4`; head `3a815df37`). Commits: story `09186d600`, design `4401e11a6` and `5b305946f`, ADR `24a19db03`, tests `e651ada42`, staging merge `e60dd4e93`, build `592e0de46`, test fixes `3a815df37`.
**Inputs:** the story (with its Deviations), ADR 0011 (owner decisions 1 to 3), the test plan (with "Changed during implementation"), the design guide's "Renaming and deleting a concept (A12.13)" and decisions 44 to 48, words CH12, CH13, CH124 and CH280 to CH303, the drawing `RenameDeleteConcept.dc.html`.

## Quality gates (run by reviewer, not trusted)

Run in a detached worktree at `3a815df37`, stack-free (`BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at the closed port `127.0.0.1:9`), on a machine under heavy load from other work (load average 65 to 124 on 32 CPUs).

- [x] **Every `test/tapestry-explorer-*.test.js`, one at a time:** 66 of 66 exit 0. Among them: the new lib suite 13 passed, 0 failed; the new page suite 28 passed, 0 failed; story 7's `tapestry-explorer-delete-node` 15 passed, 0 failed (file untouched by this branch); `tapestry-explorer-wiring` 11 passed; `tapestry-explorer-concept` 29 passed; story 15's `tapestry-explorer-new-concept` 18 passed and its lib 10 passed.
- [x] **Operation suites, each alone:**

| Suite | Result |
|---|---|
| `list-concepts-identity` | 9 passed, 0 failed |
| `list-concepts` | 20 passed, 0 failed |
| `list-concepts-one` | 15 passed, 0 failed |
| `list-concepts-placement` | 14 passed, 0 failed |
| `list-concepts-agent-through-cli` | 1 passed, 0 failed |
| `update-concept-holder` | 3 passed, 0 failed |
| `update-concept` | 13 passed, 0 failed |
| `delete-concept` | 58 passed, 0 failed (a first run hit my own 600 s limit under load; rerun with no limit) |
| `delete-concept-agent-through-cli` | 2 passed, 0 failed |
| `describe-properties` | 7 passed, 0 failed |
| `create-concept` | 48 passed, 0 failed |
| `create-concept-holder` | 4 passed, 0 failed |
| `slug-may-repeat` | 42 passed, 0 failed |
| `help-matches-answers` | 24 passed, 0 failed |
| `catalog-counts` | 15 passed, 0 failed |

- [x] **`bash scripts/harness-lint.sh`:** clean (0 violations); `test/harness-lint.test.js` exit 0.
- [x] **`npm test`, the whole gate:** `20261215T235731Z-1089073-8bae [review11-branch] started 2026-12-15T23:57:31.175Z on 3a815df3+dirty — FAIL, exit 1, 12732 passed, 294 failed, 542 skipped, 718/718 suites`. "+dirty" is the two `node_modules` symlinks the worktree needs. **None of the 47 failed suites is this branch's.** Each was run alone on the merge base `f56f01af4` and on the branch:
  - 40 fail alone on both, with the same counts (goal and brain suites, tagging-edges, task-queue, export nostr, rules check-brain, no-password-on-a-shell-command-line, container-apt-refresh and others): machine or pre-existing.
  - 6 pass alone on both (`open-ranking-rank`, `open-ranking-followers-muters`, `profile-lookup-bounds`, `assistant-taggings-publish`, `assistant-self-map-check`, `batch-agent-through-cli`), and `delete-concept` passes alone on both (58 of 58): failures of the loaded side-by-side run.
  - 2 differed by one test in the first pair of runs (`operational-direction`: the branch one fewer failure; `teach-it-what-matters`: one more). A rerun of `teach-it-what-matters` on both gives 25 passed, 2 failed, the same two tests: flaky, not the branch.
- [ ] `npm run test:playwright`: not run; the browser check below stands in for it.
- [x] _Lint, typecheck, build not configured — skipped._ (The UI was built with `vite build` for the browser check; it builds.)

## Spec adherence

- [x] Every acceptance criterion has a test, and each passes (the test plan's map: RD1 to RD28, RL1 to RL11, RW1, RW2, LI1 to LI9, UH1 to UH3, CG1, CG11, S4).
- [x] No criterion is silently dropped. The keyless concept's rename is narrowed to the Plural by owner decision 1 (CH303), as recorded.
- [x] No behaviour beyond the story. The `identity` read, `holderOf` and `authorAs` are the ADR's.
- [x] **The test-side fixes** (`3a815df37`) hold: RD5's Esc now follows the guide twice over ("Esc does not close a form, so a reader cannot lose typed text by one key"; "Esc does not close the form; in the confirm card it keeps the concept", guide lines 3471 and 3571); RD13's canned answer had the wrong arity; RD21 counted story 7's CH57 line as a row; LC1, LO1 and CG11 pinned the input list or the page query that Decision 1 grows. The build commit `592e0de46` touches no test.

**The points the caller asked me to check with care:**

- **A keyless concept's Name can't be sent from the page.** `RenameConceptForm.jsx:67` offers the Plural alone when `keyFollowsName === true`, and `:130` then sends `{ concept, plural }` with no name; Try again resends that same body. The facts come from `followsOf` (`_concepts.js:555-561`), which takes exactly `derivedOf`'s branch, and `update-concept` reads the same `json` tag through the same `headerOf`. After a rename the page patches its row by spreading it (`ConceptPage.jsx`, `renamed`), so the facts survive a failed re-read. In the browser, a keyless cat gave 0 Name inputs and one POST `{"concept":"f318528e-…","plural":"kitties"}`. **The one path left** is a stale page read: if the header's JSON loses its key after the page read it, the form still offers Name and the server moves the key unless another concept holds the new one (then CH289 stands, as the words file foresees). Only the owner-decision-1 follow-up on `update-concept` closes it; see non-blocking item 2.
- **delete-concept.** The card opens only from a dry run (`useConfirmDelete` `runDry` sends `{ ...input, dryRun: true }`). `confirm` is wired only to the filled "Delete {concept}" button, which `ConfirmDelete` draws only in the `confirm` phase. A `blocked` answer takes the concept's blocked branch, `ConfirmDelete.jsx:77-87`, with no delete button. Each reason keeps `code`, `kind`, `count` and `nodes`, never its `message`. In the browser: 0 delete buttons on the blocked panel, the operation's words absent, and every delete-concept POST a dry run. No call carries `withLinks`.
- **`list-concepts` `identity` is opt-in.** Without it the scope list and the row are as before (`list-concepts.js:223`, the `if (identity)` block). On brain-fresh, the plain read (`pov=everyone&limit=200`) is **byte-identical** before and after this branch was deployed, and so is `describe-properties` on cat's header. LI5 and LI6 pin the row keys and the cursor. `authorAs` (`reads.js:162-171`) is the old `authorOf` line for line: `_nonWord.text` is the same empty-string check written inline. `create-concept`'s `holder` keeps its three fields through `holderOf` (UH3).
- **Story 7's confirm card moved unchanged.** `useConfirmDelete.js` is `useDeleteWord`'s state machine with `{ path, input, outcomeOf, shown, after, onReadStatus }` in place of its closures; `useDeleteWord` keeps its check, `after` and `heldConcept`. Story 7's suite passes untouched (15 of 15). In the browser on the word page Tom: the check dry run as the page opens, "Delete Tom…", the card listing its relationship and "2 tags", focus on "Delete Tom?", Esc closing it with focus back on "Delete Tom…".
- **No hardcoded SBA pubkey** (no 64-hex literal added under `src/` or `ui/`). **No debug code.** **No control for a reader without rights:** a signed-in user and a guest see none. **Firmware's concepts show none** (the set concept, and cat with `firmware: true` forced). The owner and an admin see "Rename cat" then "Delete cat…". With the row forced, an owner-key concept and a concept with no author show "Delete cat…" alone; another author's, a name-keyed one and a row with no identity show none.
- **The words** match the words file verbatim (RW1, RW2, and the shared W2; I read CH12, CH13, CH124 and CH280 to CH303 against section 4.9).

## ADR adherence

- [x] Files changed match the ADR's implementation notes: five new UI files, the listed changes, the two operation changes and the catalog rows.
- [x] Layering respected: `explorerChange.js` still requires nothing; the page computes `previewOf`.
- [x] No new dependency.

## Concept-graph integrity

- [x] No handle is written; the SBA pubkey is resolved at runtime (`assistantKey()` behind `authorAs`).
- [x] No concept definition changes; no firmware reinstall needed (ADR 0011, "Firmware reinstall required? No").
- [x] The Architect oriented via `/summaries` and `/neighbors` on brain-fresh (ADR 0011, "Concepts touched").

## Things tests can't catch

- [x] No secrets, no debug logging, no commented-out code.
- [x] Error paths: every refusal of both operations has a place; `already-gone` from the dry run or the delete lands on the Concepts page.
- [x] Races: one dry run and one delete out at a time (story 7's machine); a stale answer is dropped. The stale-facts rename above is the one race this story can't close.
- [x] Security: the reader sees only what the operations let them do; nothing is gated at write time by the page alone.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence

- [x] Copy matches the words file verbatim.
- [ ] **Looks against the drawing's own CSS:** one miss, blocking item 1. Measured on brain-fresh (computed styles, Light, Dark, 1280 px and 760 px):

| What | Built | Drawing |
|---|---|---|
| Title row under 1024 px | column, flex-start; controls `margin-inline-start: -8px`, gap 8 px | `.rdc-titlerow`, `.rdc-ctls` narrow rule: same |
| Title-row controls | 44 px each, gap 8 px, at the row's right end | `.rdc-ctls`: same |
| Rename form | 1 px `hsl(var(--border))` edge, 16 px radius, 24 px padding, 768 px (prose) max, 16 px gap, card ground, **box-shadow none** | `class="card rdc-place rdc-form"` (line 139): `.card` adds `box-shadow: var(--shadow-sm)` (line 19) |
| Confirm card | the same, with `--shadow-sm`, 12 px gap | `card rdc-place rdc-confirm`: same |
| Blocked panel | prose width (768 px), red edge, 9 px radius; reason rows 44 px, red top rule, two columns, one under 1024 px | `.rdc-panel`, `.rdc-reasons`: same |
| Sideways scroll at 760 px | 0 px (title row, form, card, blocked panel) | none |

## Findings

### Blocking

1. **`ui/src/pages/explorer/explorer.css:2987-2996`** — `.explorer-rename-form` leaves out the card's shadow. The drawing draws the rename form as `class="card rdc-place rdc-form"` (`RenameDeleteConcept.dc.html:139`), and `.card` carries `box-shadow: var(--shadow-sm)` (line 19). The confirm card it shares a place with has that shadow from `ds/Card`. Measured on brain-fresh: the rename form's `box-shadow` is `none` in Light and in Dark, while the confirm card's is `--shadow-sm` (0.08 alpha in Light, 0.4 in Dark). **What it breaks:** the story's "Looks and reach" criterion ("matches the design addition's drawings in Light and in Dark"), and decision 44 ("the rename form stands … in the confirm card's card … the two cards a title-row control opens look alike"). This is the third instance of ledger `2026-12-15-restated-design-loses-details`. The guide's prose restates `.card` as "the card ground, a 1 px edge, `--radius-2xl`" and drops the shadow; the CSS comment repeats that list; RD28 pins `.rdc-place` and `.rdc-form` but not `.card`, so every test passes. **Asked change:** give `.explorer-rename-form` the drawing's `.card` shadow, `box-shadow: var(--shadow-sm)`, so it matches the confirm card in both schemes. Optionally the Tester adds `.card`'s shadow to RD28's pinned values (the Implementer does not edit tests).

### Non-blocking

1. **Pending owner, not blocking.** A concept's other refusal panels in the card's place (CH300 to CH302, `held`, `unreached`, any other) keep story 7's `max-width: none` (`explorer.css:2668`, `.explorer-change-failure`), while the drawing's `.rdc-panel` is no wider than prose. Only the blocked panel was narrowed (`.explorer-blocked-panel`, `explorer.css:3010`). Changing the rest would also change story 7's word panels. Recorded in the story's Deviations; the owner decides.
2. **The key-pinning follow-up isn't queued anywhere in the repo.** Owner decision 1 asks for "a graph-operations follow-up [that] makes `update-concept` pin the old key on a rename". `engineering-team/stories/_intake.md` and `OPEN.md` have no entry for it; I couldn't check Loom. Until it ships, the stale-read path above stays open. Suggested: an `_intake.md` entry or a Loom task, so the full rename can return later as the guide promises.
3. **`src/lib/explorerChange.js:1071`** — `conceptBlockedRows` silently drops a reason whose `kind` it has no words for. The delete button still never shows, but the panel can list fewer reasons than block the delete, or none at all. Optional: a fallback row (CH54 with the code) for an unknown kind.
4. **`src/lib/explorerChange.js:1030`** — a relationship whose `from` or `to` names no part in `data.nodes` falls back to `{ self: true }`, so it reads as the concept itself. Unreachable with the operation as it stands; optional: fall back to the key cut to 8.
5. **`ui/src/pages/explorer/ConfirmDelete.jsx:79`** — on a blocked concept, focus goes to the wrapper `div` (story 7's `placeRef`), where the guide says "focus on its title" and the drawing focuses `#rdc-bk-t`. It matches story 7's word panel and RD22 ("focus on the panel"). Optional, for both stories together.
6. **Merging current staging will conflict in `ConfirmDelete.jsx`.** Since the merge base, staging gained story 9 (sets, `230634e8b`), which generalized the same component under other prop names (`DeleteControl` `words`; `ConfirmDelete` `titleTag`, `listRows`, `blockedLines`) where this branch adds `label`, `rows`, `blocked` and `refusedSentence` (`git merge-tree` reports a content conflict). When staging is merged in, take one set of names, then rerun the suites of stories 7, 9 and 11; the merge resolution is code that needs a look.
7. **Not observed live:** a real `delete-concept` dry run on a real concept, so the ADR's debt (the core nodes plus firmware memberships likely crowding past ten rows) stays unverified. Every dry run in the browser was answered locally.

### Harness friction

1. The ledger entry `2026-12-15-restated-design-loses-details` gets a third example (blocking item 1): the design guide's own prose restated the drawing's `.card` and left out its shadow, so the ADR, the CSS comment and RD28 all inherited the loss. Suggested addition to that row: a check that compares a drawing class's full rule set, `.card` included, with the build's computed styles, not just the drawing's own `rdc-` classes.

## Browser check (brain-fresh, http://127.0.0.1:32869, read-only)

Branch build (`vite build` of `3a815df37`) and the eight server files copied into the container, deploy and check inside `flock …/brain-fresh.lock`. Every non-GET was answered in the page's route handler and recorded; none reached the instance: one `update-concept` (the keyless plural), seven `delete-concept` with `dryRun: true`, two `delete-node` with `dryRun: true` on the word page. GETs went through the container's loopback. Nothing was written to any graph; brain-tapestry was not touched. brain-fresh is left running this branch's build, as the Implementer's run left it.

## Verdict
**CHANGES_REQUESTED**

One blocking item: the rename form's missing card shadow (`explorer.css:2987-2996`). Everything else (the gates, both operations, the keyless guard, the delete's dry-run-first flow, story 7's unchanged behaviour, the words) checks out.
