# Review: Story 1 — The trust lens on the Explorer's graph picture

**Reviewer:** Claude (acting as Reviewer). Each round was an independent read by a reviewer that was given the code, the
records and this role, and not the Implementer's view.
**Dates:** 2026-12-23, three rounds
**Diff:** round 1, `git diff 92cce0f8b f412022e6` (PR 617, merged into staging as f412022e6), read as it stands on staging
3ce8a8ff6 (after PR 619). Rounds 2 and 3, the fix branch `review/explorer-trust-lens` on 3ce8a8ff6: tests `9714430ea`,
`d8df29197`, `fae35fbc2`; fixes `f8c0180dd`, `025abc81c`, `f30f8b34d`; and the rewritten records.
**Story:** `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md` (Done, approved 2026-12-23)
**ADR:** `engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md` (Accepted, with Amendment 1)
**Test plan:** `engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.test-plan.md` (approved 2026-12-23)

## In short

The lens matched its story but for two real faults. While the owner's trust read was still coming, or after it failed,
every other author was shaded "Not scored yet", even on an instance with scores; and the bands told trusted from not
trusted by colour alone, red against green. Round 1 asked for those two and eleven smaller points. Round 2 found the fixes
worked the first time the lens was turned on, but not on turning it on again, and that two light card grounds left small
text under 4.5:1. Round 3 found both fixed: **PASS**. The story, ADR and test plan were rewritten to match, and wait for
the owner's approval, so the story stays Draft.

The code was merged into staging before this review, on the owner's "Merge it as it is" (2026-12-23). The fixes are on a
local branch, not pushed.



## Round 2 (summary; the reviewer's notes follow round 1 below)

- Gates: explorer-trust-lens-lib 8/8, explorer-trust-lens 15/15; the neighbours (picture, headers picture, concept
  pictures, concept graphical view, word atoms, each with its lib) all pass; ESLint clean on the changed files but for
  `PicturePage.jsx:31`, an error that staging 3ce8a8ff6 already has; UI build passes.
- Round 1's points: Blocking 2 and Non-blocking 1 to 5, 7, 9 and 11 fixed; Blocking 1 fixed for the first turn-on only;
  Non-blocking 6 answered in words, an ADR amendment and TL8; 8 fixed without a test; 10 mostly fixed.
- New, Blocking: (1) turned on again, the lens showed the last read or its failure while the new read ran; (2) the
  "Not scored yet" words and the role caption were under 4.5:1 on the not-scored and own grounds in light theme.
- New, Non-blocking: AC-8's fresh start per tapestry has no test; the records linked this file before it existed; ADR
  Amendment 1 said every item had a test; the tag's fit in the card was only estimated; `handleToggleOnly` is rebuilt
  each render (harmless); Fit all's own and no-author marks differ by width and colour; leftover "below the cutoff"
  comments.
- Fixed after round 2: `f30f8b34d` (turning on calls the owner read's `retry`; own and not scored keep the card's
  ground; comments), with LR16 and LR17 in `fae35fbc2`; the ADR now says which items have tests and which were checked
  by eye or by reading; the test plan carries the contrast figures. The tag was seen fitting its card in a real browser
  (Chromium, 1440 px, light and dark) after the fix.

## Round 3

- Blocking 1 fixed: `toggle` calls `owner.retry()` before turning on, so the first render with the lens on is reading;
  one owner request per turn-on; none when turning off, and a late answer is dropped. explorer-trust-lens 17/17,
  explorer-trust-lens-lib 8/8; without the fix, LR16 and LR17 fail.
- Blocking 2 fixed: every small text is 4.5:1 or better in both themes (lowest 4.57, the caption on the red tint in
  light); every coloured edge 3:1 or better.
- ESLint clean on the changed files.
- Non-blocking, records only: two cells of the test plan's contrast table and one figure in the ADR were loose; corrected
  after round 3.

## Verdict
**PASS** (round 3). The owner then approved the story, the ADR with Amendment 1 and the test plan on 2026-12-23
("Approve and open the PR"), and the story was marked Done in that commit. Not verified by any round: a running instance with its own data and real trust scores (including one where
GrapeRank only partly ran, or with no owner key set), and a local `npm test` run (this checkout lacks one package; CI's
runs on PR 617 and PR 619 passed).

---

# Round 1 in full

## Quality gates (run by reviewer, not trusted)

- [x] Lens suites, run singly through `run()`:
  - `explorer-trust-lens-lib` — `{"pass":7,"fail":0}` (TL1–TL7)
  - `explorer-trust-lens` — `{"pass":9,"fail":0}` (LR1–LR9)
- [x] Neighbours, all `fail: 0`: tapestry-explorer-picture-lib 6, tapestry-explorer-picture 10, tapestry-explorer-headers-picture-lib 11, tapestry-explorer-headers-picture 15, tapestry-explorer-concept-pictures-lib 5, tapestry-explorer-concept-pictures 5, concept-graphical-view-lib 24, concept-graphical-view 11; PR 619's word-atoms-lib 22, word-atoms 14, operations/graph/describe-atoms 23; and the suites 619 changed: tapestry-explorer-word-relationships 12, -word-relationships-lib 6, tapestry-explorer-wiring 11, tapestry-explorer-non-word 11.
- [ ] `npm test` / `npm run gate:status` — **not run** (instructed: this checkout's borrowed node_modules lacks micromark, ~108 environment failures that also fail on plain staging). CI stands in for it:
  - PR 617 head `6b4d444de`: `stack-free | completed | success | 2026-12-23T18:16:21Z`, and stack-free-part (1)–(6) all `success`.
  - Merge `f412022e6`: `publish success`, `deploy success 18:36:24Z`, `arm64 success`, `roll skipped` (no test job runs on the merge commit).
  - Staging `3ce8a8ff6`: `publish success`, `deploy success 19:07:02Z`, `arm64 success`, `roll skipped`. Its tree is identical to PR 619's head `c49897350`, which contains f412022e6 and whose `stack-free` and parts (1)–(6) are all `success` (18:49:59Z). So both lens suites passed in CI on the tree now on staging.
- [ ] `npm run test:playwright` — not applicable/not run (the story names no Playwright suite).
- [x] ESLint on `useTrustLens.js TrustLens.jsx GraphPicture.jsx PictureCanvas.jsx FitAllPlot.jsx vite.config.js` — exit 0, no messages.
- [x] UI build `npx vite build --outDir /tmp/trustbuild-out` — `✓ built in 34.77s`, exit 0 (only the existing chunk-size warning). The bundle carries "Shade by trust" and "Only concepts by trusted authors".
- [x] `scripts/harness-lint.sh` — `harness-lint: clean (0 violations)`, exit 0; no line names explorer-trust-lens.

## Spec adherence
- [x] AC-1 off on every visit, no extra read: `useState(false)` (useTrustLens.js:21-22); `useReadOne(null…)` reads nothing (readAll.js:127); off, `shown === picture` (useTrustLens.js:27), `trust` is null (GraphPicture.jsx:257, 266), no class, no `data-trust`, no hidden words. LR1 covers it. **Verified.**
- [x] AC-2 one owner read, five bands: matches the ADR's order exactly (explorerTrust.js:64-67). LR2/TL1.
- [~] AC-3: right when the read answers `scored: false`/`null` (TL2, LR5). **Wrong while the read is in flight or has failed** — see Blocking 1.
- [x] AC-4 legend with counts and whose point of view (TrustLens.jsx:82, 88-97). LR3.
- [x] AC-5 hides cards, lines, joins; "n of m" (explorerTrust.js:83-91; TrustLens.jsx:98-100). TL4/LR4.
- [~] AC-6 band in accessible name (PictureCanvas.jsx:160) ✓; selected (outline) and muted (text colour) survive because the band sets only `border-left` and `background` ✓ (read, not tested). **The look rests on colour alone** — Blocking 2.
- [ ] AC-7 "A failed owner read leaves the picture as it was": **not met** — Blocking 1. LR6 (test line 151) was written to allow it.
- [x] AC-8 tapestry picture: same GraphPictureInner; the whole graph's owner read judges tapestry keys, which works because describe-tapestry's picture is graph picture filtered to member concepts (describe-tapestry.js:336-358). LR7.
- [x] AC-9 Fit all: the CSS targets only `.explorer-picture-fit-default` under `g[data-trust]` (explorer-trust.css:66), so matched and selected marks keep their looks. LR9 checks the band.
- [x] No behaviour beyond the story, except the superset cards also take their concept's band (Non-blocking 7).

## ADR adherence
- [x] Files: exactly the ADR's list plus `FitAllPlot.jsx` (ADR "Out of scope" names Fit all taking the same map). `PictureCard.jsx`, `PictureFoot.jsx`, `PreviewPanel.jsx` untouched, as claimed.
- [x] `explorerTrust.js` is CJS with zero requires (TL7), aliased `@tapestry/explorerTrust` and in `commonjsOptions.include` (vite.config.js:98, 149, 158). Exports also `BANDS` and `fillTrust` beyond the ADR's list (harmless).
- [x] Owner read is `useReadOne(on ? PICTURE_API : null, { pov: 'owner' }, …)` as written.
- [x] No new dependency, no server change, firmware reinstall not needed.

## Concept-graph integrity
- [x] No concept, schema or firmware changed; read only. Keys used are the server's `tapestryKey`s unchanged.
- [x] No re-derivation from BIBLE.md; the verdict is the server's own C2 test at read time.

## Things tests can't catch
- [x] No secrets; no literal pubkey in `src/` or `ui/` (TL7 checks the lib; test fixtures use `'a'.repeat(64)`-style made-up keys).
- [x] No `console.log`, no commented-out code.
- [ ] Error paths: a refused owner read hangs in "Reading…" (Non-blocking 3); a failed one shades (Blocking 1).
- [x] Races: everyone's and the owner's answers are two snapshots; a concept added between them reads "Below the trust cutoff" until a re-open. Acceptable; not raised.
- [x] Security: GET with a fixed query, same `owner-and-admins` access as the picture itself.

## House rules check
- [x] POV-first / filter at view time: the lens stores no verdict and re-reads the owner's picture each time it is turned on (CLAUDE.md principles 1-3).
- [x] Never hardcode the TA/SBA pubkey: "own" comes from the server's C3 `own` (reads.js:246-255, `ownKeys()`), not a literal.
- [x] Engineering does not write into `product-team/`: the diff touches nothing there; the strings wait in `TRUST_WORDS` under the ledger row.
- [x] No new lint/typecheck/build tooling.

## Product-guide adherence
- [ ] Rule 19 of the design guide (line 97): "Nothing depends on color alone." — not met (Blocking 2).
- [ ] Tooltips are not used in the Explorer (design guide rows at lines 830 and 1317); a control that can't be used keeps focus with `aria-disabled` (line 3339) and is described by a hidden hint (X105 pattern, ElementsTable.jsx:286). The lens uses `disabled` + `title` (Non-blocking 2).
- [x] Tokens: tone and surface tokens used; one undefined token (Non-blocking 9). Light and dark: every `--tone-*-bg` used is redefined for dark (explorer-tokens.css:288 block); `--tone-*-dot` are single mid-tones. Dark contrast of link text on the tinted grounds **not verified visually**.
- [x] Copy: reading caption ends with "…" per style guide line 112. Strings are not in the words file (ledger open, by design).

## The five points the owner's side asked about

**1. An instance with no trust scores.** Server: `resolvePov` (reads.js:195-201) sets `scored` to `true` when *any* NostrUser has a non-null `influence` (`LIMIT 1`), `false` when none does, and `null` only for `pov=everyone`. With `scored: false` the owner's read keeps only authorless and own headers (reads.js:217, `u.influence > $cutoff` is null → `coalesce(…, false)`). The lens then shows: own → "This instance's own", authorless → "No author", every other author → "Not scored yet", and disables "only trusted" (explorerTrust.js:55, 64-67, 75-77). **Correct**, including "own" (C3's `own`, from the assistant's and owner's keys) and "no author" (checked first, so an authorless node, which C3 also calls `own`, reads "No author" as AC-2 asks). `scored: null` also reads as unscored (TL2). **But:** (a) while the read is in flight or after it fails, the same "Not scored yet" appears on a *scored* instance (Blocking 1); (b) "partly ran": `scored` is instance-wide, so once GrapeRank has scored anyone, an author with no NostrUser node or a null influence falls into "Below the trust cutoff" (Non-blocking 1). Whether GrapeRank writes 0 or leaves null for authors it never reached: **not verified**. An instance with no owner key configured (`ownerKey()` null) would not mark the owner's concepts own: **not verified** on a real instance.

**2. Shared files with PR 619.** `ui/vite.config.js`: `explorerTrustCore` once (line 98), alias once (149), `/src\/lib\/explorerTrust\.js/` once in `include` (158); 619's `explorerWordAtomsCore`, alias and include entry are present once each; nothing of 617 was lost. `test/registry.js`: 512 suite entries, no duplicates; `explorer-trust-lens-lib`, `explorer-trust-lens`, `word-atoms-lib`, `word-atoms` all registered; all four pass singly, and CI's stack-free on 619's head (= 3ce8a8ff6's tree) passed. One cosmetic slip from 619 only (Non-blocking 11).

**3. Class threads and joins.** `withoutUntrusted` drops a relationship only when its `fromConcept` or `toConcept` is hidden, and a join only when one of its two `concepts` is hidden (explorerTrust.js:88-89). A kept concept's own IS_THE_CONCEPT_FOR line (from = to concept) and its superset card always stay; HAS_ELEMENT and IS_A_SUPERSET_OF go only with a hidden end. So the lens never cuts a *kept* concept's thread partway, and a join disappears only when an end concept is hidden. **Verified by reading and by TL4.** Two limits worth knowing (Non-blocking 6): a chain A → B → C through a hidden B loses both lines with no cue; and the view still draws everyone's superset and properties of a trusted concept even where those nodes' own authors are not trusted (the ADR judges by header only), so it is not the same picture the server draws from the owner's point of view.

**4. Accessibility, tokens, lens off.** Toggle has `aria-pressed` ✓; band words are in each card button's accessible name ✓; disabled button and its reason ✗ (Non-blocking 2); colour-only bands ✗ (Blocking 2); Fit all plot's name counts hidden concepts (Non-blocking 4). Lens off is the old picture with no extra read ✓ (only the new toggle row is added, as AC-1 intends).

**5. "Only concepts by trusted authors" vs PRD 7.2 / D57.** The owner keeps it, off by default. The code matches that: both states start false on every mount (useTrustLens.js:21-22), the choice exists only while the lens is on, is cleared when the lens turns off (useTrustLens.js:31), and changes no list or default read (the everyone read is untouched; GraphPicture.jsx:75). One gap in "every visit": switching from one tapestry to another keeps the same mounted picture, so the lens and "only trusted" stay on (Non-blocking 8).

## Findings

### Blocking

1. **ui/src/pages/explorer/useTrustLens.js:24-25; GraphPicture.jsx:257, 266; TrustLens.jsx:85-97; test/explorer-trust-lens.test.js:151** — While the owner read is reading or after it failed, `ownerPicture` is null, so `trustVerdicts` makes every other author `unknown`, and `trust={lens.on ? lens.verdicts.byKey : null}` still shades every card with the dashed "Not scored yet" look, puts "Not scored yet" in each card's accessible name, and lists "Not scored yet N" in the legend. On failure this sits right under the words "…so nothing is shaded." **Why it matters:** on an instance that does have scores, a slow or failed read tells the reader that no trust scores exist — a false statement about the owner's web of trust, which is exactly the "unknown vs zero" distinction the lens exists to keep. It breaks AC-7 ("leaves the picture as it was") and AC-3's definition of the band ("the owner's read says no GrapeRank scores exist"). LR6 was written to accept `unknown`, so the suite hides it. **Asked change:** pass `trust` to PictureCanvas and FitAllPlot, and show the band list, only when `owner.state === IN`; while reading or failed show only the note. Tighten LR6 to assert every card has no `data-trust` and the legend shows no band, and add a reading-state case (owner fetch that never resolves).

2. **ui/src/pages/explorer/explorer-trust.css:50-67 (and FitAllPlot.jsx:100-106)** — On a card, "Trusted author", "Below the trust cutoff" and "This instance's own" differ only by the colour of a 4 px left edge and a ~10 % tint; only "Not scored yet" adds a dash. In Fit all the marks differ only by fill and stroke colour. Measured: emerald `#10b981` vs red `#ef4444` luminance contrast is 1.48:1, emerald on white 2.54:1 and slate on white 2.60:1 (below the 3:1 non-text minimum). **Why it matters:** the design guide's rule 19 says "Nothing depends on color alone"; the trusted/untrusted split is red against green, the most common colour-vision deficiency, and is the one distinction the lens is for. A sighted reader with deuteranopia cannot tell the two bands apart; the words are only in visually hidden text. **Asked change:** give each band a non-colour cue on the reading-size card (for example a short visible band word in the role caption line, or distinct edge patterns: solid / double / dashed / dotted / none) and in Fit all (a stroke dash pattern per band), mirrored in the legend swatch; raise the edge colours to 3:1. The exact cue is the product team's to name in the design guide (it can ride on the existing ledger row).

### Non-blocking

1. **src/lib/explorerTrust.js:66-67 with src/operations/reads.js:200, 217; engineering-team/audits/explorer-trust-lens/book.md (acceptance frame, bullet 2)** — `scored` is instance-wide. Once anyone is scored, an author with no score falls into "Below the trust cutoff". The ADR admits this (Option A), but the book's frame claims "An author the instance has no scores for shows as not scored, never as untrusted", which the build does not meet and would fail at Book Close. "Below" also asserts a score that may not exist. Optional: reword the frame bullet to the instance-wide case (or tie it to Option B), and propose "Not above the trust cutoff" or "Not trusted" as the band word to the product team.
2. **ui/src/pages/explorer/TrustLens.jsx:68-77, 85** — The unusable "Only concepts by trusted authors" uses `disabled` (focus drops, so keyboard and screen-reader users never reach it) and a `title` tooltip (the Explorer uses no tooltips). The `title` says "haven't been worked out" even while reading or after a failure. When `scored` is false and no concept is `unknown` (every concept own or authorless), no visible reason shows at all. Optional: `aria-disabled="true"` plus `aria-describedby` on the visible note (the X105 pattern), with the reason matching the state.
3. **ui/src/pages/explorer/useTrustLens.js:13-14, 23 with readAll.js:132** — A refused (401/403) owner read calls `onReadStatus` (`quiet`) and returns, leaving the state at READING, so the lens says "Reading trust…" forever. The comment says a refusal is "the lens's failure". Optional: turn a refusal into the lens's FAILED state (a wrapper around `onReadStatus` that sets a flag).
4. **ui/src/pages/explorer/GraphPicture.jsx:209** — `plotLabel` counts `picture.pairs`, not `shown.pairs`. Under "only trusted" at Fit all, the plot's accessible name reads "All 4 concepts of the whole graph, drawn small" while 3 are drawn. Optional: count `shown.pairs`.
5. **ui/src/pages/explorer/GraphPicture.jsx:116-131** — If the selected concept or line belongs to a concept that "only trusted" then hides, `selectedConcept`, `selectedLineId` and the open preview stay on something no longer drawn. Optional: clear them and close the preview when the selection is hidden.
6. **src/lib/explorerTrust.js:83-91** — A chain A → B → C with B hidden loses both IS_A_SUPERSET_OF lines and shows A and C as unrelated, with nothing saying lines through hidden concepts went too. The server's own owner read keeps an A–C `set` join when B's superset itself counts (picture.js:321-356), and picks a trusted superset where everyone's first one is untrusted, so "only trusted" is not the owner's picture at node level. Optional: say so in the "showing" line, or (as an ADR amendment) lay out the owner's own answer for "only trusted" (filtered to member keys on a tapestry); add a three-concept chain to TL4 to pin whichever is chosen.
7. **ui/src/pages/explorer/PictureCanvas.jsx:133, 160** — Superset cards take their concept's band, and their button's accessible name gets ", Trusted author" (etc.), which reads as a verdict on the superset's own author. Optional: put the hidden words only on concept cards, or word them as the concept's verdict.
8. **ui/src/pages/explorer/PicturePage.jsx:79** — The tapestry `GraphPicture` has no `key`, so switching from one tapestry to another keeps the lens and "only trusted" on (the headers picture is keyed, line 55). Optional: `key={graphKey}`, or state in the story that the lens holds across tapestries.
9. **ui/src/pages/explorer/explorer-trust.css:58** — `--line-4` is defined nowhere (explorer-own-tokens.css defines `--line-1` to `--line-3`); it falls back to a raw 4px. Optional: add the token or use an existing one.
10. **Records** — The ledger row says "eleven strings"; `TRUST_WORDS` holds 13 (8 plus 5 band names). The test plan maps AC-4 and AC-6 to TL6, which checks words only (counts are TL1/LR3; nothing tests that selected/muted survive a band). The story's "Test plan: (Phase 3)" link is unfilled, and the ADR's Context still calls A11.35 "in review". Story, ADR and test plan are unapproved but merged to staging on the owner's explicit "Merge it as it is" (his call; recorded, not raised). Optional: fix the counts and links, and add a test that a selected card keeps `explorer-picture-node-selected` alongside its band.
11. **ui/vite.config.js:63-66 (PR 619, not the lens)** — 619 put its `explorerWordAtomsCore` comment and const between `explorerWordRelationships`'s comment and its const, so that comment now sits above the wrong line. Cosmetic. Optional: move it in 619's follow-up.

### Harness friction
1. The role's step 1 asks for `npm test` and a `gate:status` line, which this checkout can't give (borrowed node_modules without micromark). CI's stack-free runs on the PR heads stood in; no test job runs on staging merge commits themselves (`roll skipped`, only publish/deploy/arm64).
2. Build verification: `vite build` empties `../dist` inside the repo by default; a read-only review needs `--outDir` elsewhere. Worth a line in the reviewer role.

## Not verified
- How the lens looks in a real browser, light and dark, 1440 and 390 px (the test plan says it was seen once; not reproduced). Dark-mode contrast of link text on the tinted grounds.
- Behaviour on a real instance with GrapeRank partly run, or with no owner key configured.
- Whether GrapeRank writes `influence = 0` or leaves it null for authors it never reached.
- `npm test` / `gate:status` locally (environment); CI results quoted instead.

## Round 1 verdict
**CHANGES_REQUESTED**

Blocking 1 (the lens shades "Not scored yet" while reading and after a failure, against AC-7) and Blocking 2 (bands differ by colour alone, against design-guide rule 19) should be fixed before the lens goes to production. It is already on staging. The story stays Draft; no status change made.
