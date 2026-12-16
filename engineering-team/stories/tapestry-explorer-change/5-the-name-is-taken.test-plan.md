# Test Plan: Story 5 — The name is taken

**Story:** `engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0005-the-name-is-taken.md`
**Date:** 2026-12-15

## Coverage map

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| AC1 When the Explorer looks | NT1 (nothing while typing; one lookup after the pause, for the last name; at once on leaving Name, and only once; the read's query `{ name, concept, pov: everyone, limit: 50 }`; no match leaves story 4's form); NT8 (a new name withdraws the box at once; a late answer for an older name is dropped; a failed lookup shows no box; a 401 goes to the gate); NT9 (the submit guard); CL11 (`LOOKUP_PAUSE` is 300 ms, the Nodes filter's pause); CL12 (`nameKey`); LK2 (exact match, case aside, white space cleaned, never a substring; the tapestryValue is the name); LK3 (person, tag, change and keyless nodes are never matches); LK5 (the point of view judges the matches) | `test/tapestry-explorer-name-taken.test.js`, `test/tapestry-explorer-change-lib.test.js`, `test/operations/graph/lookup-name.test.js` | page, unit, integration (stack-free, fake graph) |
| AC2 The box | NT2 (named by Name's `aria-describedby`, under Name; CH38 in a status region that stood empty first; focus stays in Name; dog's Buddy first with CH39 as a link to the node, pet's with CH40; each control's `aria-describedby` names its row's line; the concept bold); NT3 (CH38's one-match form, "node" and "word"; X82 past the rows); CL13 (`matchLine`); CL14 (`nameBox`: null with nothing to show, CH38's forms, the row order, Open and Add, more); LK4 (each match's facts, kind, concepts and `inConcept`; `wordKey`) | `test/tapestry-explorer-name-taken.test.js`, `test/tapestry-explorer-change-lib.test.js`, `test/operations/graph/lookup-name.test.js` | page, unit, integration |
| AC3 A new one is the third choice | NT4 (the last row, CH41's three parts; a toggle with `aria-expanded` and `aria-controls`; hidden slug line, fields and filled button, only Cancel under the box, Enter sends nothing; chosen reads "Making a new {name}" and shows them; pressed again hides them; then "Make {name}" sends create-element); CL14 (`newRow`) | `test/tapestry-explorer-name-taken.test.js`, `test/tapestry-explorer-change-lib.test.js` | page, unit |
| AC4 Add one from another concept | NT5 (one JSON POST of `{ node, concept }`; every control disabled while sending; on `added` the form closes, the table reads again and shows the node, focus returns to CH1, the toast CH72 with CH36, CH34 and CH64; on `already-element`, CH37); NT6 (refused for fields: the fields show, CH43 and CH73, a problem at the section's name in the panel, focus on the first input with a problem, no "Save anyway", the next press sends the fields; CH73's one-field form; `name-in-use` reads CH54 with CH53; an unreachable graph reads CH52 with "Try again", which resends the same add); S4 (the Explorer names `add-to-concept`) | `test/tapestry-explorer-name-taken.test.js`, `test/tapestry-explorer-wiring.test.js` | page, source |
| AC5 Already made, by you | NT7 (CH42 with the concept bold; the one row's "Open this Rover" to the element; no third choice, no fields, no filled button; Enter sends nothing); CL15 (`nameBox` when taken: CH42, the repeat first, `newRow` null, the repeat counted once, a repeat no match holds); LK6 (`repeat` is the element create-element answers `already-exists` with, in every case create-element's suite names, and null exactly where create-element makes one); LK5 (the same repeat from either point of view); LK1 (`plainAddress`, shared by create-element step 5 and the read) | `test/tapestry-explorer-name-taken.test.js`, `test/tapestry-explorer-change-lib.test.js`, `test/operations/graph/lookup-name.test.js` | page, unit, integration |
| AC6 Looks and reach | NT10 (`NameTaken.jsx` is general and its controls are `explorer-text-control`, 44 px with the 2 px focus outline; `explorer.css`'s `.explorer-name-taken*` rules: a grid, the `--border` rule, `--space-2`, the name in semibold, the chosen control in the body color, no motion, nothing red, rows stacked under 760 px); NT2 (the first line is announced, focus stays in Name); NT4 (`aria-expanded`, `aria-controls`) | `test/tapestry-explorer-name-taken.test.js` | page, source |
| The read `graph lookup-name` (ADR Decision 1) | LK1 to LK9; SW40 and SW24 (over the six loops; listed under `_walk.js` and `_elements.js`); CC7 (the catalog row) | `test/operations/graph/lookup-name.test.js`, `test/operations/graph/loops-sweep.test.js`, `test/operations/catalog-counts.test.js` | integration (stack-free), source |
| Words | CW4 (CH38 `[many, one]`, CH39, CH40, CH41 `[title, line, control, chosen]`, CH42, CH72, CH73 `[many, one]`, and `CH39line`); W2's gap list gains `CH39line` | `test/tapestry-explorer-change-lib.test.js`, `test/tapestry-explorer-lib.test.js` | unit |

## The catalog row is the Implementer's

The ADR lists `docs/GRAPH_OPERATIONS_CATALOG.md` under "Implementation notes, Server": a §1 row for `lookup-name`, and its name in "At a glance" with the counts raised. The tests say so:

- LK1 asks for the row and the "At a glance" entry through `countedProblems`, and its message says the Implementer writes them.
- `catalog-counts.test.js` adds `['LK1', 'Graph reads', ['lookup-name']]` to `GUARDED`, so CC7 fails until the row exists. Once the declaration exists and before the row does, CC2 fails too, naming `graph lookup-name`.
- No count is pinned anywhere (CC4).

## Words the plan pins

None of these has a row of its own in the words file. The owner may change any of them at this gate.

- **`CH38` in `WORDS`** is `[many, one]`: the row's first and last quoted strings. The two in between, "words" and "nodes", are fill words, not strings shown alone.
- **`CH39line`** is `'{kind} · made by {who} · {key}'`, quoted from the NameTaken drawing ("Word · an element of dog · made by 9a410c3d… · 0a1b2c3d…"). W2 and CW4 each check that the drawing still writes a row line this way.
- **`{who}` is "you"** for the instance's own node, as the drawing writes it ("made by you · 5e6f7a8b…") and as CH41's line does. Otherwise it is the author's first 8 characters and "…".

## Where the plan places what the ADR leaves open

- **Function shapes.** The tests call these as follows:
  - `matchLine(match, { conceptKey, conceptName, wordKey }, WORDS)` gives parts `[{ text, bold }]` (since review 1, `{ text, bold, mono }`). A string with `**` around bold text is also accepted.
  - `nameBox(answer, { conceptKey, conceptName, typed }, WORDS)` gives `null` or `{ taken, first, rows, more, newRow }`.
  - Each row is `{ key, name, line, control: 'open' | 'add', controlText }`.
  - `newRow` is `{ title, line, control, chosen }`, CH41's four strings filled. It is `null` when taken.
  - `WORDS` is the last argument, as in `resultKindParts`.
- **The answer echoes the cleaned name.** `name` is the name as `cleanName` leaves it: trimmed, white space folded, case kept. The page compares its `nameKey` with the current key.
- **`repeat` is shaped like a match**: `tapestryKey`, `name`, `author`, `own`, `kind`, `concepts` and `inConcept`. The ADR says it is "given the same extra facts as a match".
- **The box is the element Name's `aria-describedby` names.** It holds the first line, the rows and the new row. The first line's `role="status"` region stands in the form, empty, before the box shows.
- **CH73's `{n}`** counts places as story 4's CH44 does: each input with a problem once, and each line in the panel once. A problem at `dog.name` is one of the two in NT6's "2 fields".
- **Refusal details.**
  - `unknown-concept` is 404 with `input: concept`. A key that names no node and a node that is no concept header are both refused this way.
  - A name over 1,000 characters is `invalid-input`: the declaration's schema refuses it.
  - A name over 200 characters is `bad-name`, in create-element's own words.
- **Hidden means unseen.** The fields region is a wrapper with the `hidden` attribute. The page harness treats such an element as unseen, as it treats an `aria-hidden` one.
- **The chosen control's body color.** Some `.explorer-name-taken` rule whose selector names `aria-expanded="true"` or a `chosen` class sets `color: hsl(var(--foreground))`.
- **The narrow rule** is a `max-width: 759px` (or `760px`) media rule over `.explorer-name-taken*`. *Corrected after review 1: a rule that fires at 760 px (see the last section).*
- **Semibold.** The name's weight is checked in source: `semibold` or `font-weight: 600` in `NameTaken.jsx` or the box's CSS.

## The earlier suites this story changes

- **`test/tapestry-explorer-new-element.test.js` (story 4).** Its fetch now answers `lookup-name` with no match (kind `lookup`), so its 14 tests still describe story 4's form.
  - With no match there is no box, and the submit guard's lookup sends create-element as before.
  - Each page waits out `LOOKUP_PAUSE` before the globals are restored, so a scheduled lookup can't fire after them.
  - Until `LOOKUP_PAUSE` exists it waits nothing, so the suite's time is unchanged today. It passes 14 of 14 now.
- **`test/tapestry-explorer-wiring.test.js`, S4.** The address list gains `lookup-name` and `add-to-concept`. S4 fails until an Explorer file names them. `add-to-concept` is sent through `useChange.js`, the one file that may POST.
- **`test/operations/graph/loops-sweep.test.js`.**
  - `READERS` lists `graph lookup-name` under `_walk.js` (`conceptsOf`) and `_elements.js` (`findRepeat`).
  - SW40 calls the read for Robin of bird (round the Waters loop) and for "tom" of cat (through Ring A).
  - SW24 fails until the declaration exists. SW40 fails until the read answers.
- **`test/operations/catalog-counts.test.js`.** `GUARDED` gains lookup-name, as above.
- **`test/tapestry-explorer-lib.test.js`, W2.** The gap list gains `CH39line`. W2 passes today, because `WORDS` holds no `CH39line` yet.

## Edge cases

- [x] An empty or blank name: `nameKey` gives null (CL12). `lookup-name` refuses it `bad-name` in create-element's words (LK7).
- [x] A name that holds the name, or that the name holds, is no match (LK2).
- [x] A node with no key, or keyed `{}`, is no match (LK3).
- [x] A repeat whose name differs from the typed one (Odie at Odie's address, named "Odie!") is still the repeat, with no match (LK6, CL15).
- [x] A repeat the point of view did not keep is still shown and counted once (CL15).
- [x] More than 50 matches: 50 rows and X82 (CL14, NT3).
- [x] A late answer for an older name is dropped (NT8).
- [x] A failed lookup, a 500 or no answer, shows no box; the guard then sends create-element (NT8, NT9).
- [x] The same key twice in `matches` makes one row (CL14).
- [x] Class-thread loops (SW40).
- [ ] Concept Graph API unavailable: not applicable, since every suite is stack-free.
- [ ] `add-to-concept`'s `name-in-use` predicted on the page: out of scope (ADR Decision 6, "A gap left on purpose"). NT6 only checks that it reads CH54.

## Not covered here

- **Light and Dark, and a real 760 px window.** These are not rendered: Node has no layout. NT10 checks the rules in source, as story 4's NE14 does. A browser smoke test on the local stack belongs before review.
- **Point of view beyond the ADR.** LK5 checks only that the owner's view (the default) leaves out an unscored author's node, that everyone's keeps it, and that the repeat is the same in both. This follows the owner's guidance.

## Test infrastructure

- **Framework:** Node's built-in runner through `test/registry.js`.
  - `tapestry-explorer-name-taken.test.js` is registered after `tapestry-explorer-new-element.test.js`.
  - `lookup-name.test.js` runs under `operations.test.js`, which finds it; it needs no registry line.
  - The registry guard (`test/stack-free-npm-test.test.js`) passes, 7 of 7.
- **Page rendering:** `test/helpers/jsxRender.js`, with story 4's harness copied and four changes (the new suite's header lists them). The pause is waited out in real time: 380 ms, which is `LOOKUP_PAUSE` and a margin.
- **The operation suite:** `test/helpers/cypherGraphFake.js` (engine `cypher`), on `test/helpers/createElementGraph.js`'s seed plus thirteen nodes named for the cases (the suite's header lists them). The plain fake can't run `valueType()`, so `lookup-nodes`' own read fails on it. The cypher engine runs create-element's repeat and `lookup-nodes`. Both were checked on this seed.
- **Firmware state:** none. Every suite is stack-free.

## How to run

```
node test/operations/graph/lookup-name.test.js
node test/tapestry-explorer-change-lib.test.js
node test/tapestry-explorer-name-taken.test.js
node test/tapestry-explorer-new-element.test.js
node test/tapestry-explorer-wiring.test.js
node test/tapestry-explorer-lib.test.js
node test/operations/graph/loops-sweep.test.js
node test/operations/catalog-counts.test.js
npm test
```

## Verification

The new tests fail with the current code, each because the feature is missing. Confirmed on 2026-12-15, on 303609318 plus this phase's changes (uncommitted; the owner reviews first):

```
operations: graph lookup-name: 0 passed, 9 failed
  LK1–LK9  src/operations/catalog/graph/lookup-name.js does not exist yet (ADR tapestry-explorer-change/0005 Decision 1)
operations: the sweep of every class-thread reader over loops: 38 passed, 2 failed
  SW40  sw40-robin must answer 200; got 404 … Cannot GET /api/tapestry/graph/lookup-name
  SW24  listed operations that no declaration makes (src/operations/catalog/<group>/<name>.js), so their calls run no walk: ["graph lookup-name"]
operations: the catalog's counts: 14 passed, 1 failed
  CC7   LK1's check passes on the catalog as it is; got ["§1 Graph reads has no row for lookup-name","\"At a glance\"'s Graph reads doesn't list lookup-name"]
tapestry-explorer-change #4: the rules every change shares: 13 passed, 6 failed
  CL11  explorerChange.LOOKUP_PAUSE is 300 ms, explorerNodes.FILTER_PAUSE … got undefined
  CL12  explorerChange.js exports no function nameKey (ADR tapestry-explorer-change/0005)
  CL13  explorerChange.js exports no function matchLine (ADR tapestry-explorer-change/0005)
  CL14, CL15  explorerChange.js exports no function nameBox (ADR tapestry-explorer-change/0005)
  CW4   WORDS has no CH38; WORDS has no CH39; … WORDS has no CH73; WORDS has no CH39line
tapestry-explorer-change #5: the name is taken: 0 passed, 10 failed
  NT1   one lookup once the reader stops typing, for the last name only; got []
  NT2   Name's aria-describedby names a box whose first line reads "This graph already has 2 words named Buddy. …"; Name's aria-describedby is undefined
  NT3   one node: the box reads "This graph already has a node named Spot. Use that Spot, or make a new Spot." (CH38, one)
  NT4, NT5, NT6, NT8   the box shows (for Buddy)
  NT7   the box reads "You already made Rover in the concept dog. Making Rover again changes nothing." (CH42)
  NT9   Enter before the pause looks the name up at once …; got 0
  NT10  useNameLookup.js does not exist; NameTaken.jsx does not exist; ChangeForm.jsx takes submitShown …; explorer.css has no .explorer-name-taken rule; … max-width: 759px media rule
tapestry-explorer-wiring: 10 passed, 1 failed
  S4    no Explorer file names /api/tapestry/graph/lookup-name, /api/tapestry/graph/add-to-concept
```

The test code past each guard was checked in three ways:

- **The create-element half of LK6 and LK7** was run alone on the same seed and engine. Rover, Lucky, Odie, Pluto, Twin and Echo answer `already-exists` with the seed's element. Snowy and Biscuit answer `created`. A blank name and a 201-character name are refused `bad-name`.
- **LK5's point-of-view fixture** was checked with `graph resolve`, which exists. From the owner's point of view, the other author's Rover is left out; from everyone's, it is kept.
- **Undefined names.** The three new or changed suites were run once through the ui workspace's eslint, with `no-undef` and an ad hoc config not added to the repo: 0 errors. The 19 warnings are unused helpers in story 4's copied harness.

**Nothing else broke:**

| Suite set | Result |
|---|---|
| Every `test/tapestry-explorer-*.test.js` | 56 of 59 suites pass |
| The 3 that fail | change-lib, name-taken and wiring, and only on the tests above |
| `tapestry-explorer-new-element` (story 4) | 14 of 14 pass |
| `tapestry-explorer-lib`, W2 with `CH39line` in its gap list | passes |
| The registry guard (`stack-free-npm-test`) | 7 of 7 |
| `bash scripts/harness-lint.sh` | clean, 0 violations |

The full `npm test` was not run. A gitignored `.env` in this checkout makes about 104 suites report "left process.env changed", which is environmental. CI's run on the pull request is the full-gate reading.

## Corrections made after Review 1

Review 1 (`engineering-team/reviews/tapestry-explorer-change/5-the-name-is-taken.md`) asked for three blocking fixes and the owner took four of the non-blocking ones. Each test change below was run against the code before the fix and failed there for the reason it names.

1. **NT10 did not pin the drawing's box (Blocking 1 and 2).** It now checks, from `NameTaken.dc.html`: on `.explorer-name-taken`, a 1 px `--border` edge, `--radius-lg`, padding `--space-3` `--space-4` and `max-width: 640px`; the first line semibold; a `border-top` on `.explorer-name-taken-row` itself, so the first row has its rule too; the chosen control semibold; the row name `body-small`. For the indent, it reads the first line's classes in `NameTaken.jsx` and fails if any rule in `explorer.css` gives one of them padding. Before the fix that named `.explorer .explorer-table-card .explorer-status`.
2. **NT10 accepted `max-width: 759px` (Blocking 3).** AC6 says "At 760 px the rows stack", and a 759 px rule does not fire at 760 px. NT10 now asks for a `max-width` media rule of 760 px or more that gives `.explorer-name-taken-row` one column. A rule of exactly 760 px is not possible: the appearance suite's AA2 (B23) refuses any `@media (max-width: 760px)` rule in the Explorer, so the build uses the narrow layout's `max-width: 1023px`. The plan's "The narrow rule" line above is replaced by this.
3. **CL15, CH42's name (Non-blocking 1, owner's decision).** The repeat stored as "Rover!" for the typed "Rover" now reads CH42 with "Rover!". The main case, where the two agree, is unchanged.
4. **CL13 and NT2, mono (Non-blocking 2).** CL13 checks that `matchLine` marks the author cut to 8 and the key `mono: true`, and not "you". NT2 checks that the rendered line holds them in the class `mono`. The plan's function shape for a part is now `{ text, bold, mono }`.
5. **NT5, the re-read after `already-element` (Non-blocking 3).** It now checks that the Elements table reads the graph again, as on `added`.
6. **NT9, a name changed during the guard's wait (Non-blocking 4).** The lookup for "Rex" is held, Name becomes "Rexa", then the lookup answers. Nothing is sent. Before the fix, create-element went out with "Rex". Then "Rexa" is looked up in its turn, and the next "Make Rexa" sends "Rexa".
