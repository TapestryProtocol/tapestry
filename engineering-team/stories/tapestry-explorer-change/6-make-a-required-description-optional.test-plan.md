# Test Plan: Story 6 — Make a required description optional

**Story:** `engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0006-make-a-required-description-optional.md`
**Date:** 2026-12-15

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 Where the offer stands | DO1 (the Description input's `aria-describedby` names one line: CH18 with the concept bold, then CH19; the control is a native `button` of type button with `explorer-text-control`, right after the input in the tab order; CH18 in `.explorer-field-note`; the input not marked invalid; one `describe-properties` read, of the concept's header); DO2 (while that read is out, CH18 alone, then the control joins it; a failed read, a 404, or no author recorded leave CH18 alone; a 401 goes to the gate); DO3 (a concept that doesn't require a description: no line, no "· required", no author read); CL16 (`descriptionOffer`: null when the description isn't required; the order of the checks); CW5 (the words) | `test/tapestry-explorer-description-optional.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC2 No offer that would always be refused | DO4 (CH70 in the control's place with "The instance's owner" for the owner's own key, and `9a410c3d…` for another author; no control); DO5 (CH71 for a firmware concept; no control); DO3 (a JSON Schema that requires a description with no description property node: no Description input, so no offer and no author read); CL16 (`not-own` before `firmware`, as `update-property` checks them; `alone` with no key); CL17 (`authorWords`) | same | page, unit |
| AC3 Made optional | DO6 (it asks nothing first; one JSON POST of exactly `{ property, required: false }`; while it goes: CH65, `aria-disabled` and not `disabled`, focus not moved, presses ignored, "Make {name}" disabled keeping its label, "Cancel" disabled, the inputs open); DO7 (`updated`: "· required" goes, the line goes, typed values stay, the field order stays, one re-read of `describe-concept`, focus to Description, toast CH66 with "See the change" to the change entry and "Close" named CH67; then Make sends no description and CH35 replaces the toast); DO8 (`unchanged`: same redraw, CH68 with "Close" alone); DO9 (a failed re-read: the page still shows the description as not required, fields and values kept); DO16 (with story 5's box: the offer shows only once the fields do, and while it goes "Add this {name} to {concept}" is disabled); CL18 (`notRequired`); CL20 (`keepOrder`) | same | page, unit |
| AC4 After a blank description is refused | DO10 (CH45 takes CH18's place and CH19 follows on the same line; pressed, the description's line and `aria-invalid` go, the panel recounts from 2 fields to CH44's one-field form, weight's line stays, focus goes to Description and not to the first problem left; with no problem left the panel goes, and Make then sends no description and makes the element); CL19 (`withoutRequired`) | same | page, unit |
| AC5 Refused | DO11 (`protected-concept`: CH69 over CH47, no "Try again"; another code: CH69 over CH54 with CH53, which opens the code alone; the panel above Name; the control goes and CH18 stands alone; still required; focus to Description; none of the operation's words; and after a later blank refusal, CH45 stands with no control, since the control stays gone for the form's life); DO12 (unreached, a 500 and no answer: CH69 over CH52 with "Try again", which sends the same body, and the control stays; a 401 goes to the gate); DO13 (one panel: the offer's refusal replaces the fields panel, the problem lines under the inputs stay, the next Make clears it) | `test/tapestry-explorer-description-optional.test.js` | page |
| AC6 Looks and reach | DO1 (`explorer-text-control`, tab order, the note not red); DO6 (`aria-disabled`, focus kept); DO15 (`.explorer-field-note` in tokens only, no motion, nothing red; a `max-width: 1023px` media block names it; the text control's 44 px rule and its muted `aria-disabled` rule still stand; `useDescriptionOffer.js` sends `update-property` through `useChange` and reads `describe-properties`) | same | page, source |
| The Explorer's addresses | S4: the address list gains `/api/tapestry/graph/update-property`. It is sent through `useChange.js`, the one file that may POST. | `test/tapestry-explorer-wiring.test.js` | source |
| Story 4's screens unchanged | Story 4's suite, unchanged: dog there doesn't require a description, so its 14 tests describe the form with every new prop at its default. Its fetch throws on any address it doesn't serve, so a `describe-properties` read for such a concept fails it. ChangeFailure's default title (CH43) is held by NE10 and NE12, and Toast's default "Close" name (CH64) by NE6. | `test/tapestry-explorer-new-element.test.js` | page |

## Fixtures

ADR 0006 notes that no live graph has two of these cases, so they are fixtures in the fake graph:

- **json data type** is a firmware concept whose JSON Schema requires a description, given a description property node (CH71, DO5).
- **property tree graph** is a firmware concept whose JSON Schema requires a description with no description property node, the live shape (no Description input, DO3).
- **dog** is the guide's concept, made by the instance's assistant, with Bella, Daisy and Max as in the drawing. A test changes who made it:
  - the owner's own key: `describe-properties` answers `as: owner` (CH70 with "The instance's owner", design decision 12);
  - another author: `as: another` (CH70 with the key cut to 8);
  - none: CH18 alone.

The keys are test literals in the fake graph. The page only ever sees `describe-properties`' `as`, so no product code compares a key.

## Where the plan places what the ADR leaves open

The owner may change any of these at this gate.

- **The line** is everything the Description input's `aria-describedby` names. The control is a button inside it.
  - Its words are compared with white space taken out, so the space between CH18 and CH19 is not pinned.
  - CH18 stands in an element with `.explorer-field-note` (ADR Decision 7 names the class).
- **The Description label** is the field's name, `description`, as story 4 labels every field. The drawing writes "Description".
- **CH18 in `WORDS`** is its row's first quoted string, the wording of 2026-12-15. The row also quotes the wording it replaced.
- **CH67 wins over the drawing.** "Close" is named "Close the notice about the JSON Schema of dog", as ADR Decision 8 rules.
- **The toast after the change** has one link, "See the change", and no "Open {name}".
- **Reads.** The author read happens once per form. After the change, `describe-concept` is read again once, with the form's own query.
- **A 404 on the author read** leaves the author unknown (CH18 alone). It does not go to the gate; only a 401 or a 403 does.
- **Function shapes** the lib tests call:
  - `descriptionOffer({ entries, properties, firmware, author, gone })` gives `null` or `{ property, show }`. `property` is checked only when `show` is `offer`. `author` is `describe-properties`' `{ as, pubkey }`, or null or undefined while unknown.
  - `authorWords(author, WORDS)` is checked for `owner` and `another` only.
  - `notRequired(data, sectionKey, field)` must change the section's `required` list in a copy. Whether it also turns the property's own `required` flag to false is not pinned, since `formFields` reads the JSON Schema's list.
  - `withoutRequired(problems, sectionKey, field)` drops a problem when its `keyword` is `required`, its `params.missingProperty` is the field, and its `field` is `<sectionKey>.<field>`.
  - `keepOrder(previous, entries)`: with no earlier order, the entries stay as given. A field that went is not put back.
- **The narrow rule** is a `max-width: 1023px` media block that names `.explorer-field-note`.

## The earlier suites this story changes

- **`test/tapestry-explorer-change-lib.test.js`** gains CL16 to CL20 and CW5 after story 5's CW4, and a header paragraph. Story 4's and story 5's tests are untouched.
- **`test/tapestry-explorer-wiring.test.js`, S4.** The address list gains `update-property`, with a header note. S4 fails until an Explorer file names it.
  - **Shared with story 5's build:** S4 now fails for story 6 alone. Story 5's Implementer, running this suite, will see S4 name `update-property`; that failure is not theirs.
- **`test/registry.js`** registers `tapestry-explorer-description-optional.test.js` after `tapestry-explorer-name-taken.test.js`.
- **`test/tapestry-explorer-lib.test.js`, W2**, needs no change. With CH18, CH19 and CH65 to CH71 put into a scratch copy of `WORDS`, it passes 8 of 8 with no new gap entry.
- **`test/tapestry-explorer-new-element.test.js`** (story 4) is unchanged.

## Edge cases

- [x] The author read still out: CH18 alone, then the control (DO2).
- [x] The author read failing (500, no answer, 404): CH18 alone (DO2).
- [x] No author recorded: CH18 alone, an edge the owner approved (DO2, CL16).
- [x] A firmware concept made by another author: CH70, since the author is checked first (CL16).
- [x] A JSON Schema that requires a description with no description property node: no input, no offer, no read (DO3, CL16).
- [x] A description property with no tapestryKey: CH18 alone (CL16). Only a top-level description property counts (CL16).
- [x] `unchanged`, when another reader made the description optional first (DO8).
- [x] The re-read after the change failing (DO9).
- [x] A press while the change goes is ignored (DO6).
- [x] The offer while an element is being made is disabled (DO14).
- [x] A refusal by a rule, then a blank description refused: the control stays gone (DO11).
- [x] The offer's refusal over a fields panel: one panel, and the problem lines kept (DO13).
- [x] Beside story 5's box (DO16).
- [ ] Keys stored in capitals: not handled, by the ADR (Decision 2). Not tested.
- [ ] Concept Graph API unavailable: not applicable, since every suite here is stack-free.

## Not covered here

- **Light and Dark, a real 1024 px and 760 px window, and the 2 px focus outline as drawn.** Node has no layout. DO15 checks the rules in source, as story 4's NE14 and story 5's NT10 do. A browser smoke test on the local stack belongs before review.
- **"No spinner".** Not checked directly. DO6 checks that the filled button keeps its label and that nothing new stands in the form; DO15 checks that the note has no motion.
- **Point of view.** Nothing here varies the point of view, per the owner's guidance (local-first, one Neo4j).

## Test infrastructure

- **Framework:** Node's built-in runner through `test/registry.js`. The registry guard (`test/stack-free-npm-test.test.js`) passes, 7 of 7.
- **Page rendering:** `test/helpers/jsxRender.js`, with story 5's harness copied. The new suite's header lists what changed.
  - `lookup-name` finds no match unless a test gives one (DO16).
  - The fake graph builds each concept from four facts: whether its JSON Schema requires a description, whether a description property node stands, firmware or not, and its author.
  - The fake answers `describe-properties` (GET) and `update-property` (POST). `update-property` takes `description` out of the concept's required list, so the re-read shows the new JSON Schema.
  - Each page waits out story 5's `LOOKUP_PAUSE`, which now exists, so the suite takes longer to run (about 0.35 s per page).
- **Firmware state:** none. Every suite is stack-free.

## How to run

```
node test/tapestry-explorer-change-lib.test.js
node test/tapestry-explorer-description-optional.test.js
node test/tapestry-explorer-wiring.test.js
node test/tapestry-explorer-new-element.test.js
node test/tapestry-explorer-name-taken.test.js
node test/tapestry-explorer-lib.test.js
npm test
```

## Verification

The new tests fail with the current code, each because story 6 is missing. Confirmed on 2026-12-15 on 5456a218f, plus this phase's test changes (uncommitted; the owner reviews first). Story 5's build was in progress in the same working tree, so `src/` and `ui/src/` held part of story 5.

```
tapestry-explorer-change #4: the rules every change shares: 19 passed, 6 failed
  CL16  explorerChange.js exports no function descriptionOffer (ADR tapestry-explorer-change/0006)
  CL17  explorerChange.js exports no function authorWords (ADR tapestry-explorer-change/0006)
  CL18  explorerChange.js exports no function notRequired (ADR tapestry-explorer-change/0006)
  CL19  explorerChange.js exports no function withoutRequired (ADR tapestry-explorer-change/0006)
  CL20  explorerChange.js exports no function keepOrder (ADR tapestry-explorer-change/0006)
  CW5   WORDS has no CH18; WORDS has no CH19; WORDS has no CH65; … WORDS has no CH71
tapestry-explorer-change #6: make a required description optional: 1 passed, 15 failed
  DO1   the form reads describe-properties once, of the concept's header, { node: tk-dog } (ADR tapestry-explorer-change/0006 Decision 1); got []
  DO2   the author read has gone
  DO3   PASS (a guard: no read and no line where there should be none; the form drew its fields)
  DO4   (the owner's own key): the line reads "The JSON Schema of the concept dog requires that each element have a description. The instance's owner made the concept dog, …" (CH18, CH70 …); got ""
  DO5   the author read went, for the firmware concept's header; got []
  DO6, DO14  the offer stands
  DO7, DO8, DO9, DO11, DO12  the offer "Make the description optional for dog" (CH19) stands in the line under the Description input (story AC1; ADR tapestry-explorer-change/0006 Decision 7); the line reads ""
  DO10  the line reads "Needs a change: the JSON Schema of the concept dog requires description. Make the description optional for dog": CH45 in CH18's place, then CH19 (story AC4); got "Needs a change: the JSON Schema of the concept dog requires description."
  DO13  the offer … stands in the line under the Description input …; the line reads "Needs a change: the JSON Schema of the concept dog requires description."
  DO15  ui/src/pages/explorer/useDescriptionOffer.js does not exist (ADR tapestry-explorer-change/0006 Decision 4 …); under 1024 px the control takes a line of its own: a max-width: 1023px media rule names .explorer-field-note (ADR tapestry-explorer-change/0006 Decision 9)
  DO16  choosing "Make a new Buddy" shows the fields, and the offer under Description
tapestry-explorer-wiring: 10 passed, 1 failed
  S4    no Explorer file names /api/tapestry/graph/update-property; …
```

The test code past each guard was checked in these ways:

- **The lib tests against a reference.** CL16 to CL20 and CW5 were run against scratch reference versions of the five functions and the nine words, loaded through a require redirect, with nothing written under `src/`: 25 of 25 pass. W2 passes 8 of 8 on the same words.
- **The page harness against the live form.** DO3 passes through the fake graph's concept, page and element answers. DO10 goes through story 5's submit guard and story 4's refusal, and its message shows the CH45 line the plan expects. DO16 goes through story 5's built box, its choice and the hidden fields before it fails on the missing offer.
- **Not checked against any build:** the fake's `describe-properties` and `update-property` answers, and every page assertion after the first missing piece. The Implementer may find a harness defect there. It comes back as a test fix, named as a deviation.
- **Undefined names.** Both new or changed suites were run once through the ui workspace's eslint with `no-undef` and an ad hoc config not added to the repo: 0 errors. The 18 warnings are unused helpers in the copied harness.

**Nothing else broke:**

| Suite | Result |
|---|---|
| `tapestry-explorer-new-element` (story 4) | 14 of 14 pass |
| `tapestry-explorer-name-taken` (story 5, built in parallel) | 10 of 10 pass at the time of the run |
| `tapestry-explorer-lib` (W2) | 8 of 8 pass |
| The registry guard (`stack-free-npm-test`) | 7 of 7 pass |
| `bash scripts/harness-lint.sh` | clean, 0 violations |

The full `npm test` was not run. A gitignored `.env` in this checkout makes about 104 suites report "left process.env changed", which is environmental. CI's run on the pull request is the full-gate reading.

## Corrections made after Review 1

Review 1 (`engineering-team/reviews/tapestry-explorer-change/6-make-a-required-description-optional.md`) asked for one blocking fix, and the owner took its non-blocking item 3. Each test change below was run against the code before the fix and failed there for the reason it names.

1. **DO15 did not pin the line's padding (Blocking 1).** No suite read either `.explorer-field-note` rule's padding, so the Word page's Fields card rule (`padding: 0 var(--space-4) var(--space-4)`, story `tapestry-explorer-read` #6) reached the form's line unseen. DO15 now checks two things in `explorer.css`: no rule whose selector names `.explorer-field-note` outside `.explorer-fields` gives it a padding other than 0, so the line starts at the input's left edge with nothing under it, as the drawing's `.ln`; and a rule under `.explorer-fields` still gives the Fields card's notes `padding: 0 var(--space-4) var(--space-4)`. Before the fix both failed: the first named `.explorer .explorer-field-note`, the second found no rule under `.explorer-fields`.
2. **DO4, mono (Non-blocking 3).** For another author, the key cut to 8 in CH70 now stands in the class `mono`, as `DescriptionOptional.dc.html` sets it; for the owner's key, "The instance's owner" has no mono part. Before the fix the another-author case failed with no mono text in the line; the owner case passed, as a guard.

The layout itself was checked in a browser on brain-fresh, Light and Dark, at 1280 and 760 px: the textarea, CH18, CH19, CH45 and CH70 all start at the same left edge with no padding, and the node type word page's Fields-card note keeps its 16 px padding.
