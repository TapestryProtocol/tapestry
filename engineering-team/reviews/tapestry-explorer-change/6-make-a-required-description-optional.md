# Review: Story 6 — Make a required description optional

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git show 304dbbafe aecbff02b` on branch `A12.5-new-element-on-staging` (failing tests, then the implementation), reviewed as they stand at `33818a3b8`, with story 5's review fixes (`93fcc40b6`) on top of them in `NewElementForm.jsx`, `explorer.css`, `NameTaken.jsx` and `explorerChange.js`.
**Story:** `engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.md` (its Deviations; Deviation 3, the whole name box disabled while the offer goes, accepted by the owner 2026-12-15)
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0006-make-a-required-description-optional.md` (Accepted)
**Test plan:** `engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.test-plan.md`
**Binding design:** `product-team/guides/tapestry-explorer-design-guide.md` "A required description, made optional"; words file section 4.9, CH18, CH19, CH65 to CH71; drawing `product-team/guides/tapestry-explorer-wireframes-phase2/DescriptionOptional.dc.html`, compared directly with the build (its `<style>` block and markup, lines 15 to 30 and 100 to 113).
**Verdict:** CHANGES_REQUESTED (round 1)

## Quality gates (run by reviewer, not trusted)

All runs were made in a detached worktree at `33818a3b8` that has no `.env` (its one untracked path is the `node_modules` symlink).

- [x] **The story's suites, one by one** (`node <file>`), at `33818a3b8`:

  | Suite | Passed | Failed |
  |---|---|---|
  | `test/tapestry-explorer-description-optional.test.js` (DO1 to DO16) | 16 | 0 |
  | `test/tapestry-explorer-change-lib.test.js` (CL16 to CL20, CW5 among them) | 25 | 0 |
  | `test/tapestry-explorer-wiring.test.js` (S4) | 11 | 0 |
  | `test/tapestry-explorer-new-element.test.js` (story 4, unchanged) | 14 | 0 |
  | `test/tapestry-explorer-name-taken.test.js` (story 5, with its fixes) | 10 | 0 |
  | `test/tapestry-explorer-lib.test.js` (W2) | 8 | 0 |

- [x] **`npm test`, the full gate, at `33818a3b8`**, which runs every `test/tapestry-explorer-*.test.js` (all 60 are registered). `npm run gate:status -- --label review6-reviewer`:
  `20261215T160613Z-331849-a1f1 [review6-reviewer] … on 33818a3b+dirty — FAIL, exit 1, 12649 passed, 458 failed, 244 skipped, 706/706 suites`. 90 suites fail.
- [x] **The comparison, suite by suite, with story 5's round-1 run at `0a0e0e755`** (`20261215T140838Z-2876721-2b57`, the same machine and `node_modules`, before story 6's tests and code): **no failure comes from this diff.** 90 suites fail on both. Only two suites differ: `tapestry-explorer-description-optional`, which exists only at the head and passes (16 of 16), and `the-brain-survives`, a live-stack suite that fails on both (5 failures at the base, 4 at the head; it moves between runs). Every other suite has the same verdict and failure count. All 60 `tapestry-explorer-*` suites pass at the head. The failing suites are the tag, pin, TL, relay, export and brain suites that need the live stack or a publish policy, as story 5's review found.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **Browser check of my own** on brain-fresh (`127.0.0.1:32869`, which serves story 5's fixed build, so story 6's code with `93fcc40b6` on top). Headless Chromium; every GET went through the container's loopback, and **every POST was answered by the script itself** (`update-property` as `updated`, `unchanged`, `protected-concept`, `tangled-tree` or 503; `create-element` as `invalid-fields` on a blank description), so nothing reached any graph. After a faked `updated`, the script took `description` out of the re-read's required list, as the operation would. The author and firmware facts were faked for CH70 and CH71. Script, log and screenshots: `/tmp/claude-1000/s/600391402919/scratchpad/review6r/` (`run.cjs`, `log.txt`, `*.png`). What it showed, for the concept philosopher:

  | State | Width, appearance | What the page did |
  |---|---|---|
  | The offer | 1440, 1280 Light and Dark, 1000, 760 | CH18 then CH19 under Description, named by `aria-describedby`; no sideways scroll at 760. **The line and the control stand 16 px right of the input (x=74 against x=58), with 16 px of padding under the line** (Blocking 1). |
  | Going | 1280 Light | CH65 in `--text-muted` (rgb 102 112 127), `aria-disabled="true"`, not `disabled`, focus kept on it; "Make Nobody Here" and "Cancel" disabled; typed description kept. |
  | Made optional (`updated`) | 1280 Light | "· required" gone, the line gone, "typed words" kept, focus on Description, toast CH66 with "See the change" and "Close" named CH67. |
  | After a blank refusal | 1280 Light and Dark, 760 | CH45 in CH18's place and CH19 after it, flush with the input (x=58); "Not saved" with CH44's one-field form; then the offer pressed: panel gone, `aria-invalid` gone, focus on Description, toast CH66. |
  | `unchanged` | 1280 Light | Same redraw; CH68 with "Close" alone. |
  | Held (`protected-concept`) | 1280 Light and Dark | CH69 over CH47 at the top of the form; the control gone, CH18 alone; still required; focus on Description. |
  | Refused (`tangled-tree`) | 1280 Light | CH69 over CH54 with "Show the technical details"; the control gone. |
  | Unreached (503) | 1280 Light | CH69 over CH52 with "Try again"; the control stays. |
  | CH70 | 1280 Light | Another author: "… 9a410c3d… made the concept philosopher, so …"; the owner's key: "The instance's owner made …"; no control. |
  | CH71 | 1280 Light | "The concept philosopher comes with the firmware, …"; no control. |

- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The brain-fresh bundle is a build of this code, so it compiles for the browser.)

## Spec adherence

- [x] Every acceptance criterion has a passing test: AC1 by DO1 to DO3, CL16, CW5; AC2 by DO3 to DO5, CL16, CL17; AC3 by DO6 to DO9, DO16, CL18, CL20; AC4 by DO10, CL19; AC5 by DO11 to DO13; AC6 by DO1, DO6, DO15 in source. The test plan maps each.
- [x] No criterion is silently dropped. AC6's layout cannot be seen in Node; the browser check above covers it, and finds Blocking 1.
- [x] No behavior beyond the story. The Deviations list the small additions (the hook takes no `entries`; a `fields` refusal of the offer shows as any refusal; the name box disabled while the offer goes, accepted; `notRequired` also clears the property's own flag; the control's own class with no side padding; a 401 or 403 on the re-read goes to the gate; Make with no name clears the offer's panel; the panel title drawn through `boldWords`). Each is reasonable, and none widens scope.

## ADR adherence

- [x] Files match the ADR's implementation notes: no server change; `explorerChange.js` gains `descriptionOffer`, `authorWords`, `notRequired`, `withoutRequired`, `keepOrder`, still with no requires; `explorerWords.js` gains CH18, CH19, CH65 to CH71 and no CH20; the new hook `useDescriptionOffer.js`; the props `note`/`tail` (`FieldInput`), `tail`/`title` (`ChangeFailure`), `locked` (`ChangeForm`), `closeLabel` (`Toast`, beside story 5's `values`).
- [x] `descriptionOffer` checks in `update-property`'s order (gone, author, firmware, key), as Decision 2 lists; the author comes from `describe-properties`' `as`, read once and only where a required Description input shows (Decision 1).
- [x] The press sends exactly `{ property, required: false }` through `useChange`, the one file that may POST (S4); it asks nothing first (design decision 10).
- [x] Decision 10's shared points with story 5 hold after `93fcc40b6`: `elementSending` disables the offer; `offer.going` locks Make and Cancel and the box's controls; a Make or an Add clears the offer's panel; the first-problem focus keys on `sent`, the offer's on `settled`. Story 5's fix sends `now.current.values` from the submit guard, which reads the same `entries` the offer redraws, so DO7 and DO10 ("Make then sends no description") still pass on top of it.
- [x] No new dependency.

## Concept-graph integrity

- [x] No handle is composed in code; the hook reads `concept.conceptHeader` and the property's tapestryKey from `describe-concept`. No pubkey literal in the product code (the test keys are fixtures, as the plan says).
- [x] No concept definition changes, so no firmware reinstall (ADR Consequences).
- [x] Oriented through the Concept Graph reads the operations already serve; nothing re-derived from BIBLE.md.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging (the `console.log`s are the suites' own runners).
- [x] No commented-out code.
- [x] Error paths: the author read failing or out leaves CH18 alone; the re-read failing falls back to `notRequired`; a 401 or 403 goes to the gate; unmount during the send or the re-read is guarded by `live`.
- [x] Races: a second press while the change goes is ignored (`sending` ref and `aria-disabled`); Make and Cancel are locked; the offer is disabled while an element is sent.
- [x] Security: nothing reaches the page from the operation's own words; the refusal panels use the Explorer's sentences.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.

## Product-guide adherence

- [x] Copy: CH18, CH19, CH65 to CH71 are the words file's, verbatim (CW5, and read against section 4.9). CH67 follows the words file over the drawing's `aria-label`, as ADR Decision 8 rules.
- [x] States and behavior match the guide's subsection: the offer, going, made optional, `unchanged`, after a blank refusal, the three refusals, CH70, CH71, one panel, focus.
- [ ] **Looks: the line under Description is not where the drawing puts it** (Blocking 1).

## Findings

### Blocking

1. **`ui/src/pages/explorer/explorer.css:1043-1045` against `:2642-2646`, through `ui/src/pages/explorer/FieldInput.jsx:29`: CH18's line takes another screen's padding, so it stands 16 px in from the input and leaves 16 px under it.** ADR Decision 7 named the line's class `explorer-field-note`, but the Word page's Fields card already uses that class (`WordFields.jsx:242, 246`) with `.explorer .explorer-field-note { padding: 0 var(--space-4) var(--space-4) }` (story `tapestry-explorer-read` #6). The new rule at `:2642` has the same specificity and sets `margin`, `max-width` and `color`, but not `padding`, so the Fields card's padding applies to the form's line. Measured in the browser at every width, Light and Dark: the textarea at x=58, CH18 and CH19 at x=74, and 16 px of padding below the line before the buttons (`offer-light-1280.png`, `going-light-1280.png`, `held-dark-1280.png`). After a blank refusal the same line is CH45 inside `.explorer-problems`, which has no padding, so CH45 and the control sit at x=58 (`blank-light-1280-problem.png`): the line jumps 16 px left between two states of one line. In the drawing, the line (`.ln`, line 25 of `DescriptionOptional.dc.html`) has no padding and sits flush under the textarea in the same column, in every state. This is the same kind of leaked rule as story 5's round-1 Blocking 1, and AC6 binds the drawing.
   **Asked change:** keep the Fields card's padding to the Fields card, and check both screens in a browser afterwards. For example, scope the older rule to `.explorer .explorer-fields .explorer-field-note` (WordFields' notes sit inside `<Card className="explorer-fields">`, `WordFields.jsx:326`), or give the form's line a more specific rule with `padding: 0`. Do not just add `padding: 0` to the rule at `:2642`: it has the same specificity and comes later, so it would strip the Fields card's notes. No suite pins either rule's padding; DO15 reads only the note rules' motion and colour and the 1023 px block, so it keeps passing either way. Then check by eye that CH18, CH19, CH70 and CH71 start at the input's left edge with no padding under the line, and that a word's Fields card notes (X129, X247) keep their 16 px.

### Non-blocking

1. **The main session's observation 2 (the control always on its own line, even at 1280 px) is not a defect.** I put the drawing's own line (`.ln`: flex, wrap, `gap: 0 var(--space-2)`, `max-width: var(--container-prose)`, with the drawing's `.tc` control) into the same page and font beside the build's. At 1440 and 1280 px it also puts the control under the sentence, for "dog" (sentence 535 px + 8 px gap + control 249 px > 768 px) and for "philosopher" (586 + 8 + 299 > 768) (`offer-light-1280-with-drawing-line.png`, the dashed boxes). With CH18's length and the 48rem prose width, the drawing's control never shares the sentence's line for any concept name. The build matches; under 1024 px it gives the control a line of its own, as the guide asks. One small difference stays: the build lays the line out inline where the drawing uses flex, so with a long concept name whose sentence wraps to a short last line, the build's control can follow on that last line. The guide's prose ("then the text control … on the same line. When the line is full, the control wraps under the sentence, at its left edge") allows this. No action.
2. **The main session's observation 3 (focus to the Description input after a refusal) is what the guide asks.** "Refused": "**Focus** moves to the Description input, as on success. The panel has the role `alert`." ADR Decision 6 says the same. Not a defect.
3. **`ui/src/pages/explorer/NewElementForm.jsx:266`: CH70's key is in the sans face; the drawing sets it in `mono`** (`DescriptionOptional.dc.html:112`, `<span class="mono">9a410c3d…</span>`, as on the drawing's kind line). Optional: render a cut key in `mono`, as story 5's fix did for the name box. "The instance's owner" stays in the sans face.
4. **The control has no side padding, where the drawing's `.tc` has `0 var(--space-2)`.** The story's Deviations record it, and it follows the guide's words ("wraps under the sentence, at its left edge"). Acceptable.
5. **Outside this story** (story 4's, seen in the same screenshots): the Description textarea runs the whole form width (1164 px at 1280) where the drawing caps it at `--container-prose`, and in CH45 the field name `description` is not in `mono` as the drawing sets it.
6. **Not exercised against a real graph:** the success path and the toasts ran against faked answers only (the operation itself is unchanged and has its own suite), and CH70 and CH71 against faked author and firmware facts, since brain-fresh has no live example. The page-level suite (DO4, DO5, DO7, DO8) covers them in Node.

### Harness friction

1. **An ADR named a CSS class that another screen already used.** ADR 0006 Decision 7 chose `explorer-field-note` for the new line without checking `explorer.css`, where `WordFields` already gave it padding; the tests read rules by selector, so they could not see the collision, and only a browser comparison with the drawing did. It is the same family as ledger row `2026-12-15-restated-design-loses-details` (looks that only the Reviewer's screenshots catch). A `meta` row is worth considering: when an ADR or an Implementer gives an element a class, grep the stylesheet for it first, and the Implementer's hand-over includes a side-by-side look at the drawing.

## Verdict

**CHANGES_REQUESTED**

The behavior is right and thoroughly tested: the offer's rules follow the operation's own order, the reads are the ones the ADR names, every state, refusal, focus move and toast matches the guide, the words are verbatim, and story 5's fixes on top did not break it. One blocking item, in the looks: the line under Description inherits the Word page's 16 px padding through a shared class name, so it stands off the input's edge and jumps between states. It is a CSS change and a look in the browser.
