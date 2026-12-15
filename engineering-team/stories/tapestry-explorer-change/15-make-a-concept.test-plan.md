# Test Plan: Story 15 — Make a concept

**Story:** `engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md`
**Design:** the design guide's subsection "Making a concept"; words CH2 and CH144 to CH158 (words file, section 4.9); drawing `product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html` (eleven states)
**Date:** 2026-12-15

Five new suites, 48 tests, all stack-free. Three run against the operations layer through the house graph-ops harness (`test/helpers/graphOpsSuite.js`, the Cypher engine over `test/helpers/conceptGraph.js`'s seed). Two render the Explorer in Node through `test/helpers/jsxRender.js`, as every Explorer page suite does.

| Suite | Tests | Level |
|---|---|---|
| `test/operations/graph/concept-names-preview.test.js` | NR1 to NR6 | unit (pure modules, the build's alias) |
| `test/operations/graph/lookup-name-concepts.test.js` | LC1 to LC10 | integration (route and command over the fake graph) |
| `test/operations/graph/create-concept-holder.test.js` | KH1 to KH4 | integration and unit |
| `test/tapestry-explorer-new-concept-lib.test.js` | NL1 to NL9, NW1 | unit (`src/lib/explorerChange.js`, `src/lib/explorerWords.js`) |
| `test/tapestry-explorer-new-concept.test.js` | NC1 to NC18 | rendered page (stand-in router, fake graph) |

The operation suites are found by `test/operations.test.js` on their own. The two Explorer suites are registered in `test/registry.js` after story 6's.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| **Who sees the control**: owner and admin see "New concept" (CH2) at the right end of the card's head; any other reader sees none; none inside a tapestry | NC1 (the other reader and the tapestry first, each with its own positive, then owner and admin: `div.explorer-change-head`, after the CP1 caption, `explorer-text-control`) | page | rendered |
| **The form**: at the top of the card, above the table; title CH15; focus in Name; Name with CH16; CH17 with no slug input; Plural (CH144) with CH145; Description with CH146; "Make {concept}" then Cancel | NC2 | page | rendered |
| | the slug, plural, description and key the operation makes, the same on the page and in the operation ("C++" gives `c++`, not story 4's element slug `c`) | NR1 to NR6 | unit |
| | what is sent: Plural and Description only when not blank | NL1, NC8 | unit, rendered |
| **The form**: Enter presses the filled button; Cancel closes at once, asks nothing, focus returns | NC3, NC4 | page | rendered |
| **The name is taken**: on a pause or on leaving Name, the Explorer looks up concepts by singular or plural, case aside; no box when none; the box names CH147, a row per concept (name, CH148's line, CH149 to the concept's page), the new row CH150; until chosen only Cancel shows | NC5, NC6 | page | rendered |
| | the rows, the counts and the order | NL2, NL3 | unit |
| | lookup-name's concept mode: matches by singular or plural, case aside; names and firmware on each match; node mode unchanged; the point of view; paging; the CLI; writes nothing | LC1 to LC10 | integration |
| **Already made here**: CH151, or its firmware form; the row's "Open the concept {name}"; no third choice | NC7, NL4 | rendered, unit |
| | one repeat rule shared by create-concept and lookup-name (`K.repeatOf`) | LC1, LC5, KH4 | integration, unit |
| **Made**: "Making {name}…" (CH32) with every control disabled; the Elements tab of the new concept with CH63 and focus on "New element" (CH1); the toast CH35 with "See the change" (CH34) and Close (CH64), no "Open {name}"; the page shows the names and description; the Concepts table lists it | NC8, NC9 | page | rendered |
| | the toast survives the navigation and leaves with its page (`at`) | NC10 | rendered |
| | the toast's sentence, links and tick | NL5 | unit |
| **Already made, found only at the end**: that concept's Elements tab; CH152 by what differs and by firmware; Close alone named CH153; no tick (owner decision 3) | NC11, NL6 | rendered, unit |
| **Refused**: `bad-name` under the input it names, CH154 by reason; `bad-description` CH155; `key-in-use` CH156 naming the holder; `not-installed` CH157; `protected-concept` CH47 with the typed concept (owner decision 2); unreached CH52 with "Try again"; any other CH43, CH54, CH53 with the code alone; everything typed stays; no operation's words, design number or command name | NC12 to NC16 | page | rendered |
| | where each refusal stands; CH154's five forms | NL7, NL8 | unit |
| | `key-in-use` carries its holder; `Refusal` copies it; the schema documents it; `answerOf` passes `input` and `holder`, never `error` | KH1 to KH3, NL9 | integration, unit |
| | the reason codes behind CH154 (`nameReason`) | NR5 | unit |
| **An empty Concepts table, for a writer**: CH158 for the owner and an admin, "New concept" still in the head; L16 for any other reader | NC17 | page | rendered |
| **Looks and reach**: input up to 480px and the card's width under 1024px; 16px between rows; the title an h3 in the body type at weight 600; the text area at prose width at every width; no side margins on the failure panel in a change form (owner decision 1); no motion and nothing red but the failure panel in the shared change form's rules; the toasts' flex bases; the toast's role `status` and the panel's role `alert` | NC18 (CSS and files), NC9 to NC16 (roles), NC12 (the 2px edge class) | page | static, rendered |
| **Words**: CH2 and CH144 to CH158 held to the words file | NW1 (and the existing W2 in `tapestry-explorer-lib.test.js`, which holds every WORDS id) | lib | unit |

**Counts per criterion** (a test counted under each criterion it covers): who sees the control 1; the form 11 (NC2 to NC4, NC8, NL1, NR1 to NR6); the name is taken 14 (NC5, NC6, NL2, NL3, LC1 to LC10); already made here 4 (NC7, NL4, KH4, plus LC5); made 4 (NC8, NC9, NC10, NL5); found only at the end 2 (NC11, NL6); refused 13 (NC12 to NC16, NL7 to NL9, KH1 to KH3, NR5); empty table for a writer 1 (NC17); looks and reach 1 (NC18, plus role and edge checks inside NC9 to NC16); words 1 (NW1).

## The drawing's values, cited

The looks are pinned to `NewConcept.dc.html` by line, and NC18 checks that the drawing still holds each value it cites:

| Value | Drawing line | Rule NC18 expects in `ui/src/pages/explorer/explorer.css` |
|---|---|---|
| one-line input `width:100%; max-width:480px` | 20 | `.explorer .explorer-change-form .explorer-input { width: 100%; max-width: 480px }` |
| 16px between the form's items | 35 (`.nc-form` gap), 199 | `.explorer .explorer-change-fields { gap: var(--space-4) }` |
| failure panel with no margin | 50 (`.nc-panel`) | a rule over a failure panel inside `.explorer-change-form` with `margin: 0`, more specific than (or later than, at equal specificity) `.explorer .explorer-table-card .explorer-failure` |
| under 1024px, input `max-width: none` | 58 to 61 | the same selector `{ max-width: none }` inside `@media (max-width: 1023px)` |
| the title `class="body"`, weight 600 | 117 | the title an `h3` with class `body` (NC2); `.explorer .explorer-change-title { font-weight: var(--font-weight-semibold) }` |
| the text area at prose width | 208 | `.explorer .explorer-change-form .explorer-textarea { max-width: var(--container-prose) }`, outside and inside `@media (max-width: 1023px)`, the narrow one after the input's `max-width: none` (change 9 below) |
| the made toast's sentence `flex: 1 1 200px`, its tick | 310, 309 | a toast rule with `flex: 1 1 200px`; NC9 counts the tick |
| the "Nothing changed" toast's sentence `flex: 1 1 320px`, no tick | 320 | a toast rule with `flex: 1 1 320px`; NC11 counts no tick |

Every other drawing in the folder uses `1 1 320px` for a toast's sentence; today's shared rule holds `240px`. NC18 asks only that both bases exist, and does not say which toasts take which. That choice is left to the Implementer, per ADR Decision 8's note that the two are copied from the drawing.

The rows' lines and toasts are held word for word to the drawing as well. NL2 checks the three row lines at lines 132, 176 and 186, and NL6 checks the toast at line 320. NL3 and NL4 check the box's first lines, NL8 the plural problem line, NC14 the key-in-use panel, and NC17 the CH158 body.

## Function shapes the plan pins

The ADR names each function and what it holds. These tests also pin the following:

- `previewOf(name)` returns `{ slug, plural, description, key }`, each `''` for a blank name (NR4).
- `nameReason(text, max)` returns `empty`, `control`, `direction`, `invisible`, `too-long`, `no-slug` or `null`, in `nameProblem`'s order (NR5).
- `conceptLine(match, WORDS)` returns a string, or parts `[{ text, bold?, mono? }]`. The author cut to 8 and the key are the only mono parts (NL2).
- `conceptBox(answer, { typed }, WORDS)` returns `null`, or `{ taken, first, rows: [{ key, name, line, control: 'open', controlText }], newRow: { title, line, control, chosen } | null, more }` (NL3, NL4).
- `conceptToast(data, WORDS)` returns `{ template, name, values, change, closeLabel, tick }`. Its sentence is `fill(template, { ...values, name })`, as `Toast` fills it. `change` is truthy when "See the change" shows, `open` is never set, and `tick` is false for `already-exists` (NL5, NL6).
- `conceptRefusalPlace(answer)` returns `name`, `plural`, `description` or `panel` (NL7).
- `badNameLine(input, reason, n, WORDS)` returns the line as a string, or `{ line }` (NL8).
- In WORDS, a words-file row of several strings is a list in its order. That includes CH148, `["Concept · {plural} (plural)", "the firmware"]`, which the ADR's list of arrays left out (NW1).
- After a save, the navigation carries `{ focus: 'new-element' }` in its state, and the toast keeps the pathname it was shown for (NC9, NC10).

## Owner decision 1 and the existing tests

Owner decision 1 fixes the shared form's looks once. No existing story 4 to 6 test pinned any of the old values. I searched `test/tapestry-explorer-*.test.js` for `--input-wide-w`, `explorer-change-title`, `explorer-change-fields`, an `h4` title, a `--space-3` gap on the form, and `1 1 240px`, and found none. NT10's `padding: var(--space-3) var(--space-4)` belongs to the name-taken box, which this story does not change. **No existing test changes.** NC18 holds the new values, and the new-element form takes them through the same shared rules.

## Edge cases

- [x] Empty name: no call; CH154's first form; focus on Name (NC12). `previewOf('')` and blank names give `''` (NR4).
- [x] A name the slug keeps only in part ("C++" gives `c++`, `!!!` gives no slug) (NR4, NC2, NC12).
- [x] A name that is already plural ("dogs" gives plural `dogss`, and finds the concept dog by its plural) (NR4, LC2, NC6).
- [x] Case and padding in the typed name (`'  mOUSE  '`, `CATS`) (LC2, NC6).
- [x] A word that is not a concept, and a node that is no concept header, never match (LC2).
- [x] A concept made under one slug and renamed (avian to bird); firmware's concepts as repeats (LC5, KH4, NC7).
- [x] More matches than fit on one page: paging by tapestryKey, and `more` counted past the rows (LC7, NL3).
- [x] A cursor from one mode refused in the other (LC7).
- [x] `key-in-use` without a holder, from an older operation: CH156's third form (NC14).
- [x] A holder of the wrong shape is dropped (KH2, NL9).
- [x] `already-exists` with only the name differing (in case): no "not saved" sentence (NL6).
- [x] A concept with no plural reads "Concept" alone (owner decision 4) (NL2).
- [x] The graph unreachable, or a 500: "Try again" sends the same inputs (NC16).
- [x] The toast after a navigation and after leaving the page (NC10).
- [x] An empty Concepts table for a writer and for a reader (NC17).
- [x] Inside a tapestry: no control, even for the owner (NC1).
- [ ] Concept Graph API unavailable for real: not exercised. Every suite is stack-free; the fake's thrown fetch stands in (NC16).
- [ ] For a contrast or colour check in the browser: not in these suites. See "Not covered".

## Test infrastructure

- Test framework: Node's built-in runner, through `npm test` (`test/test.js`). Each suite also runs alone with `node <file>`. Read a run's result per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: **not used.** No local `tapestry` container was running, and the containers present belong to other stacks, so they were not touched. Every new suite is stack-free, and no live-API suite was added or run. No suite writes to any graph.
- Firmware state: none needed. The graph-ops suites use `test/helpers/conceptGraph.js`'s seed, which holds the twelve firmware concepts. Firmware's `set` is the firmware repeat.
- Fixtures:
  - The graph-ops suites use the seed's concepts: beagle with its element Rover, cat (whose slug became feline), bird (made as avian), mouse/mice, another author's nostr relay, an owner's recipe, twelve other authors' widgets, a non-concept node at `:held`, and a crowded address. Their assistant pubkey is the test constant `'dd'×32`, never the SBA's. KH1 and KH4 make their own `web3`, and NR4 makes its own names (Owl, not Cat, which the seed holds).
  - The page suite uses a fake graph: the concepts dog (with Rover), pet and set, and lookups for dogs, dog, pet and set (see the suite's header). Its pubkeys are invented, and it signs nothing.
  - Animal names only: dog, Rover, cat, owl, set, pet, kennel.

## How to run

```
npm test
```

Or each suite alone:

```
node test/operations/graph/concept-names-preview.test.js
node test/operations/graph/lookup-name-concepts.test.js
node test/operations/graph/create-concept-holder.test.js
node test/tapestry-explorer-new-concept-lib.test.js
node test/tapestry-explorer-new-concept.test.js
```

For the browser checks the Implementer adds (see "Not covered"):

```
npm run test:playwright
```

## Not covered here, and why

- **Light and Dark, contrast, 44px targets, the 2px focus outline, and "nothing scrolls sideways at 760px".** These need a real browser and the design system's stylesheet. A stack-free render has no layout. NC18 pins the CSS values the drawing gives, and NC12 pins the edge class. The visual comparison falls to the Implementer's side-by-side with the drawing, and to the Reviewer.
- **Whether the box's rows stack under 1024px.** That rule belongs to story 5's name-taken box and is unchanged here. No new test was added.
- **lookup-name's repeat on an instance with no assistant key.** `repeatOf` with no key returns null (KH4), but the route was not run without a key, because the harness always provides one.
- **"The page shows the names and description given."** NC9 checks it through the fake's answer, which mirrors the operation's defaults. Those defaults are pinned against the real operation in NR3 and NR4.
- **A live round trip** (the page's POST to the real create-concept). Not run, because there was no stack. The route, command and operation paths are covered by LC and KH over the house harness.

## Changed during implementation

On 2026-12-15 the Implementer found eight faults on the test side. Four were in this story's page suite, and four were older suites this plan didn't update for behaviour ADR 0015 requires. The Tester fixed them, changing tests only. Each fix keeps its test's intent, and none weakens an assertion.

In `test/tapestry-explorer-new-concept.test.js`:

1. **NC7.** The loop variable `key` hid the suite's `key()` keypress helper ("key is not a function"). It is renamed `conceptKey`. NC11's `key` is renamed `landedKey` for the same reason, though NC11 never called the helper.
2. **NC10.** The test left the page for the new concept's Sets tab, which reads `list-sets`, an address the fake graph doesn't serve. It now goes to the Overview tab, which the fake serves. The check itself is unchanged: leaving the page the toast was shown for removes it.
3. **NC11.** The `already-exists` answer is a function of the fake graph `(G)`, but `seq()` called it with the request. It is now `make: () => answer`, so the fake's fetch calls it with `(G, call)` as it does every answer that is a function.
4. **NC12.** `makeButton(p, '')` looked for "Make " with a trailing space, but a button's name is read trimmed. `makeButton` now trims the filled string.

In older suites:

5. **`test/tapestry-explorer-wiring.test.js` S4.** `/api/tapestry/graph/create-concept` is added to the addresses an Explorer file may name, as create-element, add-to-concept and delete-node were (ADR 0015 Decisions 5 and 8). The write still goes through `useChange.js` alone.
6. **`test/tapestry-explorer-page.test.js` P20.** For the owner and, now also, an admin, the empty Concepts table reads L16's title and CH158, and never L16's body. It still sends no counts read (ADR 0015 Decision 10). This suite admits only writers, so any other reader's L16 stays held by NC17.
7. **Same file, P16.** While the names load, the owner's card head also holds "New concept" (CH2). It is added to the allowed texts, and P16 now also asserts that it is exactly one button, so it can never pass as text in a skeleton row.
8. **`test/operations/help-matches-answers.test.js` HM19.** The skill's section "Before you make a concept" now has the spans `graph lookup-name --name <word> --of concepts` and `repeat` (ADR 0015 Decision 2, LC1). Two rows are added to that section's table:
   - `repeat`, a `result` row on lookup-name's `repeat`.
   - The command line, under a new row kind, `call`. HM20 holds a `call` row to its operation: each flag must be an input of that operation, and each written-out value must be in that input's enum. A throwaway copy with `--kind <x> --of elements` failed HM20 on both counts, so the check is real.

Owner decision 1 still changes no existing test. Changes 5 to 7 come from the control, the write and CH158, not from the shared form's looks.

Review round 1 (`engineering-team/reviews/tapestry-explorer-change/15-make-a-concept.md`, blocking 1) applied owner decision 1 fully. In dd18a66f9, the text area's prose width under 1024px moved into the shared change-form rules, and the empty `.explorer-concept-form` block was removed. NC18 still required that block, so it was re-aimed:

9. **NC18, re-aimed at the shared rules.**
   - **Added:** inside `@media (max-width: 1023px)`, `.explorer .explorer-change-form .explorer-textarea { max-width: var(--container-prose) }`. It must stand after `.explorer .explorer-change-form .explorer-input { max-width: none }`, because both have equal specificity and a text area carries both classes, so the later rule wins. A throwaway copy of `explorer.css` with the two rules swapped failed NC18 with that message, so the order check is real.
   - **Dropped:** the check that `explorer.css` has a `.explorer-concept-form` block. Owner decision 1 draws the concept form with the shared rules alone, so there is no such block to require.
   - **Dropped:** the check that `NewConceptForm.jsx` passes `className="explorer-concept-form"`. No rule styles that class any more, so the check pinned nothing a reader sees. The check that `ChangeForm` takes an optional `className` stays, since `ChangeForm`'s props are shared.
   - **Re-aimed, not dropped:** "no motion" and "nothing red" used to read only the concept form's block. They now read every shared rule whose selector names `.explorer-change-form`, `.explorer-change-fields` or `.explorer-change-title`, with the failure panel allowed its red. This keeps the story's "Looks and reach" criterion checked. None of those rules has motion or red today.
   - The test's name and the suite's header describe NC18 that way now.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-15 at commit `176c5d490` (branch `A12.6-make-a-concept`), with the tests uncommitted. Each fails at what story 15 adds and nothing else. No test fails from a typo, an import error or a harness fault. The other-reader and tapestry cases in NC1, and the other-reader case in NC17, pass their own checks before the owner case fails. A throwaway probe, since deleted, confirmed that the fake graph serves a concept's Elements and Overview tabs in full.

```
operations: one set of concept name rules: 0 passed, 6 failed, 0 skipped
  FAIL NR1: src/lib/slug.js does not exist yet: slug moves out of dtag.js into a pure file of its own (ADR tapestry-explorer-change/0015 Decision 1)
  FAIL NR2: conceptNames.js requires ./slug alone, not ./dtag, whose hash8 needs Node's crypto (...); it requires ["./dtag"]
  FAIL NR3: conceptNames.js exports no function defaultPlural yet (...); it exports ["MAX_NAME","toSlugName","toKeyName",...]
  FAIL NR4: conceptNames.js exports no function previewOf yet (...)
  FAIL NR5: conceptNames.js exports no function nameReason yet (...)
  FAIL NR6: ui/vite.config.js aliases @tapestry/conceptNames to src/lib/conceptNames.js (...)

operations: graph lookup-name of=concepts: 0 passed, 10 failed, 0 skipped
  FAIL LC1: lookup-name takes an input `of` (ADR tapestry-explorer-change/0015 Decision 2) ...
  FAIL LC2-LC8, LC10: mice must answer 200; got 400 {"success":false,"error":"'of' is not an input of graph lookup-name. Its inputs: name, concept, pov, limit, cursor.","code":"unknown-input","input":"of"}
  FAIL LC9: the command exits 0; got 1

operations: graph create-concept, key-in-use's holder and the repeat rule: 0 passed, 4 failed, 0 skipped
  FAIL KH1: the refusal carries holder {"tapestryKey":"…","name":"web3","key":"web3"}: got undefined
  FAIL KH2: a plain object with a string tapestryKey is copied, with only tapestryKey, name and key (...); got undefined
  FAIL KH3: src/operations/openapi.js's REFUSAL_SCHEMA documents holder (...)
  FAIL KH4: _concepts.js exports repeatOf (ADR tapestry-explorer-change/0015 Decision 3); it exports ["standingAt"]

tapestry-explorer-change #15: the rules of the new-concept form — 0 passed, 10 failed
  FAIL NL1-NL8: explorerChange.js exports no function conceptInputs | conceptLine | conceptBox | conceptToast | conceptRefusalPlace | badNameLine yet (...)
  FAIL NL9: bad-name keeps its input: { kind: refused, code: bad-name, input: plural }; got {"kind":"refused","code":"bad-name"}; key-in-use keeps its holder; got {"kind":"refused","code":"key-in-use"}; the header lists ...
  FAIL NW1: WORDS has no CH2; WORDS has no CH144; ... WORDS has no CH158

tapestry-explorer-change #15: make a concept — 0 passed, 18 failed
  FAIL NC1: the owner sees "New concept" (CH2) in the Concepts card (story AC "Who sees the control")
  FAIL NC2-NC16: the Concepts card's head holds "New concept" (CH2) for the owner on the whole graph (story AC "Who sees the control"); the card's text reads "A concept is a category of words. ..."
  FAIL NC17 (owner): its body reads "The concepts of this graph will show here. A new concept needs the concepts that come with the firmware, ..." (CH158; drawing state 11) in place of L16's
  FAIL NC18: ui/src/pages/explorer/NewConceptForm.jsx does not exist; ConceptsPage.jsx reads role from the outlet context and passes it to ConceptsTable; ChangeForm takes an optional className; ChangeFailure takes sentence; Toast takes tick (default true) ...; ToastContext stores the page a toast is for (at); useNameLookup takes a fourth argument, extra; ElementsTable focuses "New element" from location.state.focus; .explorer .explorer-change-form .explorer-input { width: 100% } ...; got "var(--input-wide-w)"; ... { max-width: 480px }; got "100%"; ... .explorer .explorer-change-fields { gap: var(--space-4) }; got "var(--space-3)"; ... a toast's sentence takes flex: 1 1 200px ...; the toast rules hold ["240"] ...
```

Existing suites, run on the same tree with the new tests in place:

- Every existing Explorer suite (`node test/tapestry-explorer-*.test.js`, the two new ones aside): 60 suites, 694 passed, 0 failed. These include story 4 to 6’s new-element (14), name-taken (10), description-optional (16) and change-lib (25), and lib’s W2 (8 in its suite), which holds every WORDS id to the words file.
- `test/operations/graph/lookup-name.test.js`: 9 passed, 0 failed, 0 skipped
- `test/operations/graph/create-concept.test.js`: 48 passed, 0 failed, 0 skipped
- `test/operations/graph/concept-names.test.js`: 5 passed, 0 failed, 0 skipped
- `npm test` as a whole was not run: the five new suites fail by design, so the run would report those failures, and the per-suite runs above cover everything this story touches.

`bash scripts/harness-lint.sh`: clean (0 violations).

**After implementation and the eight test fixes** (2026-12-15, uncommitted tree on `A12.6-make-a-concept`, staging merged in):

| Suites | Result |
|---|---|
| Every `test/tapestry-explorer-*.test.js` (63 suites, including the two new ones and staging's delete-node) | 744 passed, 0 failed |
| `tapestry-explorer-new-concept-lib` / `tapestry-explorer-new-concept` | 10 / 10; 18 / 18 |
| `tapestry-explorer-page` / `tapestry-explorer-wiring` | 37 / 37; 11 / 11 |
| `operations/help-matches-answers` | 24 / 24 |
| `concept-names-preview` / `lookup-name-concepts` / `create-concept-holder` | 6 / 6; 10 / 10; 4 / 4 |
| `lookup-name` / `create-concept` / `concept-names` | 9 / 9; 48 / 48; 5 / 5 |
| `create-element` / `add-to-concept` / `add-to-concept-tolerate` | 44 / 44; 60 / 60; 19 / 19 |
| `word-link` / `word-link-installs` | 39 / 39; 6 / 6 |
| `bash scripts/harness-lint.sh` | clean, 0 violations |
