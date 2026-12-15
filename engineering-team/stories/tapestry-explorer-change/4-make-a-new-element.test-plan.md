# Test Plan: Story 4 — Make a new element, and the pieces every change shares

**Story:** `engineering-team/stories/tapestry-explorer-change/4-make-a-new-element.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0004-make-a-new-element-and-the-shared-change-pieces.md`
**Date:** 2026-12-14

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 Who sees the control | CL2 (canChange); NE1 (owner and admin see CH1 in the card's head; signed-in, refused and no role see none, not even disabled) | `test/tapestry-explorer-change-lib.test.js`, `test/tapestry-explorer-new-element.test.js` | unit, page |
| AC2 The form | CL3 (slug), CL4 and CL5 (fields, inputs, required, order); NE2 (title, Name with CH16, CH17 in mono, no slug input, each input by type, CH28, Yes and No, the chooser's button, Make then Cancel, focus in Name, one describe-concept read); NE3 (Cancel); NE4 (the chooser: CH30, rows with 8-character keys, CH31, filter, choose, Esc); NE9 (Enter) | both | unit, page |
| AC3 Made | CL6 (fields sent), CL7 (done); NE5 (the POST, JSON, the body, CH32, every control disabled); NE6 (form closes, table reads again with the new row, focus back, the toast: role status, CH35 with "Saved." bold, CH36, CH34 to the change entry, CH64's name, Close); NE7 (no time-out; next change; leaving the page) | both | unit, page |
| AC4 Already made | CL7; NE8 (CH37 with "Open Rover" to the answered element) | both | unit, page |
| AC5 Fields that need a change | CL8, CL9, CL10 (each line by rule, hints, fallback, where each problem stands); NE10 (alert with CH43 and CH44, lines under inputs with "Needs a change:" bold, aria-invalid, aria-describedby, focus on the first, no Save anyway, no operation words; CH44one for one); NE11 (fallback line and CH53 opening keyword and path; a problem with no input in the panel) | both | unit, page |
| AC6 The operations report each problem's keyword | CE62 (invalid-fields: field, keyword, schemaPath, params, holds, concept, beside today's path and message), CE63 (value-not-allowed: field, keyword null, values), CE64 (no problems on other refusals; the OpenAPI refusal schema), UN54 (update-node: every finding's problems, two concepts) | `test/operations/graph/create-element.test.js`, `test/operations/graph/update-node.test.js` | integration (stack-free, fake graph) |
| AC7 Any other refusal | CL7 (held, unreached, refused, gate; no error text); NE12 (CH47 without Try again; CH52 with Try again resending the same body, for a 500 and a failed fetch; CH54 with CH53 opening the code alone; no message, design number or command name; 401 to the gate) | both | unit, page |
| AC8 Looks and reach | NE14 (the toast's rules: fixed, at most 560 px, `--radius-lg`, the foreground ground, the two link colors, no motion; inputs 44 px; the invalid edge; the narrow-window rule); NE5 (the filled button is the design system's primary Button) | `test/tapestry-explorer-new-element.test.js` | source |
| Words | CW1 (every CH string equals the words file, with X127's Name and X118's Yes and No), CW2 (CH44one), CW3 (the problem lines beside WORDS); W2's gap list gains CH44one | `test/tapestry-explorer-change-lib.test.js`, `test/tapestry-explorer-lib.test.js` | unit |
| CH63 (approved at the design gate) | NE13 (X107 and CH63 with the concept bold for a writer; X108 for any other reader) | `test/tapestry-explorer-new-element.test.js` | page |

## The design round's word changes (gate repair)

The design commit this branch sits on (A12.1, pull request #465) changed two strings in the words file without changing the code that shows them: X108, the empty concept's line, and X134, the word page's card "Which concepts it belongs to", now "Concepts {name} is an element of". On staging before it, the seven Explorer suites pass. On this branch, 20 of their tests fail, and #465's own CI run is red for the same reason. The owner said on 2026-12-14 that #465 will not merge on its own, since the Loom task A12.2 will cover it. So this story, which carries that commit, has to make them pass again.

- **Words file.** The X134 row held a second quoted string in its note (`"is an element of"`), which the words readers take as a second string. The note now says *is an element of*, so the row holds one quoted string again.
- **Re-aimed tests.** In `test/tapestry-explorer-word.test.js` and `test/tapestry-explorer-fields.test.js`, `wordCard` fills a title holding `{name}` with the page's own title, the word's name. A card titled "Concepts Rover is an element of" on Rover's page is found, and one with any other name is not. WP3's check that no word card shows on a tag node uses the same fill.
- **Not re-aimed.** CG12 and MK13 check X108 on an empty concept. Their stand-ins pass no role, so the reader sees no change control and X108 stands, now in its new words. They pass once the words module holds them.
- **What the Implementer must do for these:**
  - set `WORDS.X108` and `WORDS.X134` to the words file's strings;
  - make `WordConcepts.jsx`'s title fill X134 with the word's name;
  - keep X108 in `ElementsTable.jsx` for a reader with no change control (NE13).
  
  That fixes W2, CW2, WL20, CG12, WP10, WP15, WF1 to WF12 and MK13.

## Words the plan pins

These have no row in the words file, so the plan fixes them, and the owner may change them at this gate.

- **The chooser's button**, before a choice, reads "Choose a {concept}" ("an" before a vowel), as the wireframe reads "Choose a breed". The owner chose it at this gate on 2026-12-14. After a choice, it reads the chosen element's name.
- **The limits, "in words"**, which the owner accepted at this gate (the guide's table says only that):
  - `minLength` / `maxLength`: "at least / at most {n} character(s)";
  - `minimum` / `maximum`: "a number of at least / at most {n}";
  - `exclusiveMinimum` / `exclusiveMaximum`: "a number above / below {n}";
  - `multipleOf`: "a multiple of {n}";
  - `pattern`: "text that matches the pattern {pattern}";
  - `minItems` / `maxItems`: "at least / at most {n} item(s)".
  
  Each is used as "… requires {words} here."
- **The type words** are CH24's: a number (for `number` and `integer`), text, yes or no, and a list.
- **The hint.** The field's first `examples` gives "For example: {first example}." With no example, the field's `description` follows the line as written.
- **Labels.** The Name input's label is X127's "Name". Each field's label is its field name. Yes and No are X118's.

## Where the plan places what the ADR leaves open

- **The problem lines.** The guide's sentences live in `explorerWords.js` as `PROBLEM_LINES`, beside `WORDS` as `SHOW_DETAILS` already is. The ADR says rows named `CH45rules`. Keeping them out of `WORDS` lets W2 hold every `WORDS` id to the words file. CW3 pins `PROBLEM_LINES.required`, `.enumerated`, `.fallback` and `.example` to the guide.
- **The function shapes the tests call:**
  - `formFields(properties, schemaDocument, sectionKey)` gives entries `{ field, label, input, required, description, examples, enumerates }`. `input` is one of text, textarea, date, number, integer, yesno or chooser.
  - `problemLine(problem, { concept, entry, sectionKey, source })` gives `{ line, known }`. `line` keeps `**` around the concept.
  - `problemTargets(problems, entries, sectionKey)` gives `{ fields, name, panel }`.
  - `answerOf(status, body, networkError)` gives `{ kind, … }`.
- **The form reads the section's key** from `describe-concept`'s `concept.key`.
- **Focus** is checked through each ref's `focus()`. `autoFocus` also counts for Name when the form opens.
- **The toast's provider** is `ToastContext.jsx`'s named export `ToastProvider`. The page suite's stand-in for ExplorerPage wraps its outlet in it, as ExplorerPage must.

## Edge cases

- [x] Empty and blank inputs are left out; nothing is made up (CL6, NE5).
- [x] Text that isn't a whole number is sent as text, so the operation words the type problem (CL6).
- [x] Infinity is not a number (CL6).
- [x] `invalid-fields` with no `problems` reads as a plain refusal, not an empty fields panel (CL7).
- [x] A schema that is missing, unreadable or not wrapped means nothing is required (CL5).
- [x] A field whose values come from a set, not a concept, gets a text input (CL4).
- [x] A format outside the fixed table, and a keyword with no rule, read the fallback (CL9, NE11).
- [x] A problem in the word block, or at a field with no input, stands in the panel (CL10, NE11).
- [x] Problems at the section's name or slug stand under Name (CL10).
- [x] A network failure and a 5xx offer "Try again", which resends the same body; a refusal never does (NE12).
- [x] A late second make clears the first toast as it starts (NE7).
- [ ] Concept Graph API unavailable: not applicable, since every suite is stack-free.

## Test infrastructure

- **Framework:** Node's built-in runner through `test/registry.js`. The two new suites are registered after `tapestry-explorer-marks.test.js`. CE62 to CE64 and UN54 run in their existing suites under `test/operations.test.js`.
- **Page rendering:** `test/helpers/jsxRender.js`, with the marks suite's stand-in router, design system and window, copied as every page suite copies them. The changes are the role and toast provider in the stand-in for ExplorerPage, a record of each `focus()`, and a fetch that keeps each request's method, Content-Type and body.
- **Fixtures:**
  - the page suite builds a fake graph of dog (Rover), breed (Beagle, Golden Retriever) and image (empty), with dog's JSON Schema and properties as `describe-concept` gives them;
  - the operation tests use the existing `test/helpers/createElementGraph.js` fixtures (gadget-many, gadget-missing, rex, size-big, color-blue, two-faced) and the enumerated runs (CE50's).
- **Firmware state:** none. Every suite is stack-free.

## How to run

```
node test/tapestry-explorer-change-lib.test.js
node test/tapestry-explorer-new-element.test.js
node test/operations/graph/create-element.test.js
node test/operations/graph/update-node.test.js
npm test
```

## Verification

The new tests fail with the current code, each for the reason the feature is missing. Confirmed on 2026-12-14, on 9deb232b0 plus this phase's changes:

```
tapestry-explorer-change-lib:  0 passed, 13 failed
  CL1–CL10  src/lib/explorerChange.js does not exist yet
  CW1       WORDS has no CH1; … no CH64
  CW2       WORDS.CH44one … got undefined
  CW3       explorerWords.js exports PROBLEM_LINES …; got ["WORDS","FILLS","SHOW_DETAILS","MONTHS","fill","parts","within"]
tapestry-explorer-new-element: 0 passed, 14 failed
  NE1–NE13  ui/src/pages/explorer/ToastContext.jsx does not exist yet
            (with a throwaway provider in its place: the table renders and each stops at the missing "New element")
  NE14      ToastContext.jsx, Toast.jsx, ChangeForm.jsx, … do not exist
operations: graph create-element: 41 passed, 3 failed   (CE62, CE63: the refusal carries no `problems`; CE64: REFUSAL_SCHEMA lacks `problems`)
operations: graph update-node: 46 passed, 1 failed      (UN54: size-big carries no `problems`)
```

The suites the design round broke now fail only on the code's old strings. Two examples:
- WL20: `WORDS.X134 is "Which concepts it belongs to", want "Concepts {name} is an element of"`;
- WP10: `the card "Concepts {name} is an element of" (X134) …`.

Their counts: W2 1, CW2 1, CG12 1, WL20 1, WP10 and WP15 2, WF1 to WF12 12, MK13 1.

The registry guard (`test/stack-free-npm-test.test.js`) passes with the new suites registered.

**The full gate on this machine is not a clean baseline.** `npm test` ran past 10 minutes and was cut off at 693 of 696 suites. Its failures include suites that need the live stack or a publish policy (profile-tags, the tl-* local-only guards and others). I did not compare each of those against staging on this machine. The suites this story touches were compared one by one, above. The honest full-gate reading is CI's on the pull request. Staging's last merged pull request, #463, was green there.

## Corrections made during Implementation

Six test edits were made in Phase 4. Each fixes a test the test-design phase got wrong, or an older suite this story's purpose changes. None weakens what a test checks. Each is listed here for the Reviewer.

1. **`test/tapestry-explorer-word.test.js`, `cardRegion`**: the X134 re-aim missed this helper, which compared the card's heading with the unfilled template. A title holding `{name}` now matches any name there. `wordCard` has already found the card by the page's own name.
2. **`test/tapestry-explorer-new-element.test.js`, NE11**: the test pressed the first "Show the technical details" in the form, which is the panel's (the word-block problem, which has no rule either). It now presses the one inside weight's own lines, as its message says.
3. **NE14, the input's height**: an `.explorer-input` rule already exists, 44 px through the token `--control-h`. The check accepted only a literal `44px`, so it now takes the token too. The build adds no second `.explorer-input` rule, which would have restyled every Explorer input.
4. **NE14, the toast's link colours**: `explorer.css` may hold no colour literal (T8, `test/tapestry-explorer-tokens.test.js`). The guide's `#a78bfa` and `#7237ff` are the existing tokens `--link` and `--aurora-purple`, so the check now reads those, in the toast-link rule and in its Dark form.
5. **`test/tapestry-explorer-wiring.test.js`, S4**: the first version's rule that the Explorer sends GET alone. This story adds the reads `describe-concept` and `create-element` to its address list, as each story has added its reads. `useChange.js` (`WRITER`) is the one file that may send POST. Any other method, or a POST from any other file, still fails.
6. **Not a test edit, recorded for P16** (`test/tapestry-explorer-page.test.js`): the Explorer leaves no empty element outside aria-hidden. So the toast's live region stands only while a toast does, rather than empty in the page as the ADR's Decision 9 put it. The toast still has the role `status`, polite and atomic.

## Corrections made after Review 1

Review 1 (`engineering-team/reviews/tapestry-explorer-change/4-make-a-new-element.md`) asked for two fixes. Each has a test that failed first.

1. **NE4, Enter in the chooser's filter box.** In a browser, Enter in the filter box submitted the form around it and made the element with that field still empty. NE4 now types a name first, so the form would send, then presses Enter in the filter box and checks that nothing is sent and the chooser stays open. Before, the test had no name typed, so a blank name stopped the form and hid the bug.
2. **NE10, two problems on one field.** The JSON Schema check reports every error, so one field can carry two problems. CH44 counts fields: NE10 now sends two problems on weight and checks the one-field form, CH44one.
