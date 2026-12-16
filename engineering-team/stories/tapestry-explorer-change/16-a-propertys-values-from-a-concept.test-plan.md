# Test Plan: Story 16 — A property's values from a concept

**Story:** `engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0016-a-propertys-values-from-a-concept.md` (Accepted; the owner's six decisions approved as recommended on 2026-12-15, with the drafted wording of CH219, CH310 and CH208's "at least" form)
**Date:** 2026-12-15
**Branch:** `A12.9-values-from-a-concept`, at `31301ff29`

Every test is stack-free. Three suites are new and two are grown:

| Prefix | File | What it holds |
|---|---|---|
| VC | `test/operations/graph/values-from-a-concept.test.js` | the operations' half: `update-property`'s `enumerated-field`, `describe-concept`'s `holdsReference`, `list-concepts`' `asSource`, `enumerate`'s `values.forProperty` and the facts on its refusals, `Refusal`, `/docs`, the docs. Run by `test/operations.test.js` (no registry entry needed). |
| VL | `test/tapestry-explorer-values-lib.test.js` | the pure rules in `src/lib/explorerChange.js` |
| VP | `test/tapestry-explorer-values.test.js` | the Properties tab, rendered in Node on story 18's harness |
| CW11, CW12 | `test/tapestry-explorer-change-lib.test.js` | the words |
| — | `describe-concept.test.js`, `list-concepts.test.js`, `list-concepts-one.test.js` (under `test/operations/graph/`) | their exact-key lists gain `holdsReference` and `asSource` (see "Existing tests changed") |

VL and VP are registered in `test/registry.js` after story 18's entries.

## Coverage map

### The story's criteria

| Criterion | Tests | Level |
|---|---|---|
| AC1 Who sees the controls | VP1 (owner and admin: which rows take "Choose a concept", which "Stop taking values from dog breed", which none; one copy in the values cell), VP2 (no control for any other reader, on firmware's or another author's concept, while the facts read is out or after it failed), VL2 (`propertyRows`' `values` for each row kind, and null with no facts) | page, unit |
| AC2 Choose where its values come from | VP3 (the chooser card, its read, its rows, CH202, CH203), VP4 (the filter), VP6 (choosing: CH204, the POST, the re-read, the toast CH206 with "See the change" and Close), VP7 (`already-enumerated`, CH207), VL4 (`sourceChoices`), VL8 (the toasts), VC11 and VC12 (`asSource`, and its parity with `enumerate`) | page, unit, operations |
| AC3 Values the link does not allow | VP6 (CH208 in its three forms, CH209 to the Elements tab with no choice, nothing at 0), VL9 (CH208's form for n, one and "at least"), VC6 (`values.forProperty`, counted over every element judged) | page, unit, operations |
| AC4 Stop taking its values from a concept | VP8 (CH205, the POST, CH210 with "See the change", focus to "Choose a concept"; `not-enumerated` CH211), VL2 (`stop`), VL8 | page, unit |
| AC5 Refused | VP9 (the panel at the top of the card, CH212 and each code's sentence, keywords in mono, the re-reads, drawing state 17), VP10 (CH213; CH52 with Try again resending; CH43 with CH54; the panel goes on the next send and when a card opens), VP11 (no operation's words, design number or command name), VL5 (`answerOf`'s `keywords` and `holds`), VL6 (`propertyFailure`'s two places), VC7, VC8, VC9 (`node`, `keywords`, `holds` on `enumerate`'s refusals), VC15, VC16 (`Refusal` and `/docs`) | page, unit, operations |
| AC6 Looks and reach | VP1 (text control, CH200's and CH201's accessible names), VP3 (aria-expanded, `explorer-control-open`), VP5 (Esc and the control again close it, focus back), VP6 (CH204 `aria-disabled`, focus stays), VP12 (one open thing), VP14 (the tab order at both widths), VP15 (files, props, and `explorer.css` to `Properties.dc.html`'s CSS by line, the floating chooser unchanged, no motion, nothing red) | page |

### The story's two questions for the Architect, as the ADR answers them

| Question | Answer (ADR) | Tests |
|---|---|---|
| Which of `reserved-source` and `no-superset` can be known before a send? | Both: `list-concepts` gives `asSource` (Decision 4) | VC11, VC12, VC13, VC14, VL4, VP3 |
| What does `update-property` do to a property with a source when its new type cannot hold a reference? | It refuses `enumerated-field` (Decision 2); the change card locks the type (Decision 10) | VC1 to VC5, VL3, VL7, VP13 |

### The ADR's decisions

| Decision | Tests |
|---|---|
| 1 The shape the Explorer writes (BIBLE §6's, through `enumerate`) | VP6 and VP8 send only `enumerate` and `unenumerate`; nothing more is testable here |
| 2 `update-property` refuses `enumerated-field` | VC1 (each refused change: string to number, to object, to a list of numbers; a list of strings' items to numbers; an `enum` and a `pattern` through `schema`; `input`, `node`, the message), VC2 (no refusal: description alone, text to a list of text, a keyword a reference still meets, a linked number to a whole number and back to text, a property with no link), VC3 (nothing written), VC4 (a link from a set; `bad-type` first), VC5 (the declaration, `E.ENUMERATED_FIELD`, `say.enumeratedField`, the header) |
| 3 `describe-concept`'s `holdsReference` | VC10 (each property's value, parity with `E.holdsReference` on the schema's piece, `PROPERTY.required`, the description) |
| 4 `list-concepts`' `asSource` | VC11, VC12 (parity with `enumerate` for every row), VC13 (`sourceRefusal` and `sourceOf`'s use of it), VC14 (the schema and description) |
| 5 `enumerate`'s answer and refusals | VC6 (`forProperty`, `VALUES`), VC7 (`node`), VC8 (`keywords`), VC9 (`holds`), VC15 (`Refusal`), VC16 (`/docs`), VL5 (`answerOf`) |
| 6 The row's control | VL2, VL3, VP1, VP14 |
| 7 The chooser card | VL4, VP3, VP4, VP5, VP12, VP15 |
| 8 Sending, and the answers | VL8, VL9, VP6, VP7, VP8 |
| 9 Refused | VL6, VP9, VP10, VP11 |
| 10 The change card on a row with a source | VL3, VL7, VP13 |
| 11 A list of text with a source in the element forms | VL10 (`formFields`), VL11 (story 20's `editRows`; see "Tests that hold once staging is merged") |
| 12 Looks and reach | VP15, VP1, VP3, VP14 |
| 13 The words | CW11, CW12 |
| Implementation notes, "Server", the docs | VC17 (catalog rows, BIBLE §6, the CLI skill, the ledger row staying OPEN) |

### The owner's six decisions

| Owner decision | Tests |
|---|---|
| 1 BIBLE §6's shape | as Decision 1 above |
| 2 `enumerated-field` refuses whatever `enumerate` would refuse at link time, and never a change of an already unable property | VC1 (the `enum` and `pattern` cases), VC2 (number to whole number, and back to text) |
| 3 The change card locks the type, with CH219; CH310 on a late refusal | VP13, VL7, CW12 |
| 4 CH208's "at least" form | VL9, VP6, CW12 |
| 5 `enumerated-elsewhere` re-reads | VL6, VP9 (drawing state 17: the row reads hair color with its stop control), CW12 (the guide's re-read list) |
| 6 A list of text with a source takes no input in the element forms | VL10, VL11 |

### Tests that hold once staging is merged

**VL11** tests story 20's `editRows` ("Edit a word", ADR 0020). It is on `nousclawds4/staging` at `54f216d1f`, not on this branch. Today VL11 fails because `explorerChange.js` has no `editRows`; its message says so. Once staging is merged, it fails at staging's `editRows` giving a list of text with a source a chooser when the element holds no value for it (checked against `54f216d1f`'s function: `[["breed","chooser"],["colors","chooser"]]`), until Decision 11's one line in `inputOf`. With a value, staging already gives null.

## Fixtures

All built in the suites' own fakes. Nothing writes to a live graph; brain-tapestry and brain-fresh are untouched.

- **VC** runs the real catalog over `test/helpers/enumerationGraph.js`'s seed, which already holds what brain-fresh lacks: graph context keyed `graphContext`, word, bare (no superset), twin (two supersets), and bot's elements Grok One, Grok Five and Peer Bot holding a project a link refuses. The suite adds by hand, as today's routes leave them:
  - links from project's superset to bot's project, projects, count (a number), sponsor and prefixed, and from the flagship set to bot's flag;
  - sixty elements of bot, Crowd 000 to Crowd 059, each holding a project and a nickname that no link allows. Once nickname is linked, the values report holds more entries than the fifty it names, most of them another field's, so `forProperty.count` (60) is read past the fifty.
  - The parity run (VC12) copies the graph R starts from and enumerates bot's spare with each `list-concepts` row as the source. `enumerate` checks the source before `enumerated-elsewhere`, so one property serves every row.
- **VL** holds dog's rows as `list-properties` gives them, and facts as `describe-concept` gives them with `holdsReference`: text and a list of text with and without a source; a whole number; a group and a property under it; another author's node; a marked field with and without a source; a number an older write linked; a property linked from a set; a row outside the writes' tree.
- **VP** is story 18's fake graph with two more rows on dog (coat, text with no source, the drawing's; age, a whole number), `holdsReference` on the facts, and three more kinds of call: `concepts` (the chooser's `list-concepts` read, with `asSource`: cat, coat color, dog, dog breed, hair color null; graph context, word `reserved-source`; loner, twin `no-superset`), `enumerate` and `unenumerate`. Keys are 36 characters, so the cut to 8 shows.

## Names this plan fixes

The ADR leaves these to the Implementer; the tests read them as follows.

| Name | Where | Read as |
|---|---|---|
| `sourceChoices(rows)` returns | VL4 | a list of the kept rows (each row or `{ row }`), in input order |
| `propertyToast`'s return | VL8, VL9 | story 18's shape `{ template, values, name, change, tick }`, with `{source}` and `{n}` in `values` or filled in |
| `propertyFailure`'s `sentence` for CH214 | VL6 | `fillRuns`' runs, each keyword a mono run; any other sentence a string or runs |
| The chooser's filter box | VP3 to VP5 | the first `input` in the card |
| The chooser's rows | VP3, VP4 | the buttons in the card's `ul`, each its name then its key (`3f2a9c01` or `3f2a9c01…`) |
| The top panel | VP9, VP10 | an `alert` inside `.explorer-properties-failure` in the table card |
| The inline shell's reset | VP15 | `.explorer-chooser-inline`: `position: static`, `width: auto` or `100%`, `padding: 0`, `border: 0` or `none`, `box-shadow: none` |
| The inline key's color | VP15 | `var(--text-body)` (the Explorer's foreground token) or `hsl(var(--foreground))` (the drawing's) |

## Edge cases

- [x] A linked property already unable to hold a reference changes freely, both ways (VC2: count, number to whole number, then to text).
- [x] A keyword a reference still meets is not refused (VC2: prefixed, `minLength` 10).
- [x] A change of a property with no link is never checked (VC2: spare to a number).
- [x] A link from a set, not a concept: `node` names the start (VC4, VC7; VL2 and VL3's kennel).
- [x] `bad-type` comes before `enumerated-field` (VC4).
- [x] More than fifty values not allowed, most of them another field's (VC6).
- [x] A repeat (`already-enumerated`) gives the same `forProperty` (VC6).
- [x] `refuses-references` with a `minItems` beyond 10,000 carries no `keywords` (VC8).
- [x] `Refusal` drops a `holds` that is not a string and `keywords` that are not a list (VC15); `answerOf` likewise (VL5).
- [x] A refusal without its fact falls to CH43 (VL6); `enumerated-field` without `node` reads CH54 (VL7).
- [x] `already-enumerated` with no source name in the answer uses the chosen row's (VL8).
- [x] CH208 with a count written with a comma (VL9: 1,234; VP6: 12,000).
- [x] A marked field with no source takes "Choose a concept" (VL2, VP1: name; the drawing's name row shows it); with a source it keeps the marked lock (VL3).
- [x] A number an older write linked shows "Stop", so the reader can take the link out (VL2: legacy), with no source lock (VL3).
- [x] A row outside the writes' tree, and another author's node, show nothing (VL2, VP1).
- [x] Presses while a send goes do nothing, Change and Delete included (VP6).
- [x] Try again resends the same call (VP10).
- [ ] Concept Graph API unavailable: not applicable; every suite is stack-free.

## Not covered, and why

- **Light, Dark and 760 px.** The suites read class names and CSS values; the Implementer compares the drawing's states 14 to 17 in a browser (ADR Decision 12).
- **The 44 px targets and the focus outline.** Shared rules from earlier stories; VP15 reads only the rules this story adds.
- **A real list-concepts page of more than 200 concepts.** `useReadAll` is story-tested elsewhere; VP3 checks the query only.

## Existing tests changed

These assert an exact set of keys, which this story grows. Each now fails at the missing key and passes once built:

| File | Change | Fails today at |
|---|---|---|
| `test/operations/graph/describe-concept.test.js` | `PROPERTY_KEYS` gains `holdsReference` | DC5's exact keys |
| `test/operations/graph/list-concepts.test.js` | `ROW_KEYS` gains `asSource` | LC4 and LC13's exact keys |
| `test/operations/graph/list-concepts-one.test.js` | `ROW_KEYS` gains `asSource` | LO2's exact keys |

## Words the Implementer adds

Decision 13. The Tester writes no design words; these are listed for the Implementer.

1. **`src/lib/explorerWords.js`**: CH200 to CH218, quoted from the words file (rows at lines 727 to 745). CH200 and CH201 are arrays (shown text, accessible name), and CH208 an array of its forms in the file's order. CW11 holds them.
2. **The words file** (`product-team/guides/tapestry-explorer-design-words.md`), then `explorerWords.js`, as the owner approved them at the ADR gate (ADR 0016, "Decisions for the owner", 3 and 4). CW12 holds them verbatim:
   - **CH219**: "{property} takes its values from **{source}**, so it stays {type}. Stop taking values from **{source}** first to change what {property} holds."
   - **CH310**: "{property} takes its values from **{source}**, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from **{source}** first, then change what {property} holds."
   - **CH208's third form**, after its form for one: "At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed."
3. **The design guide** (`product-team/guides/tapestry-explorer-design-guide.md`): names CH219 and CH310 where it says what the change card shows, and adds `enumerated-elsewhere` to the re-read list ("After a refusal by a rule that would refuse the same press again…"), per owner decision 5. CW12 checks both.

## Test infrastructure

- Node built-in runner. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- No Concept Graph API and no firmware install: VC runs the catalog in-process over `test/helpers/graphFake.js`; VL is pure; VP renders through `test/helpers/jsxRender.js`.
- No live-API suite was written or skipped.

## How to run

```
node test/operations/graph/values-from-a-concept.test.js
node test/tapestry-explorer-values-lib.test.js
node test/tapestry-explorer-values.test.js
node test/tapestry-explorer-change-lib.test.js
npm test
```

## Verification

The new tests fail with the current code, each at the missing behavior. Confirmed on 2026-12-15 at `31301ff29`.

**Summary at Test Design:**

| Suite | Passed | Failed | What the passes are |
|---|---|---|---|
| VC (`values-from-a-concept`) | 1 | 16 | VC2, a guard: it fails only if the build refuses a change it must let through |
| VL (`tapestry-explorer-values-lib`) | 0 | 11 | |
| VP (`tapestry-explorer-values`) | 1 | 14 | VP2, a guard: it fails only if a values control shows where criterion 1 says none |
| CW11, CW12 (`tapestry-explorer-change-lib`) | 53 | 2 | the earlier stories' tests, unchanged |
| exact keys: `describe-concept` DC5, `list-concepts` LC4 and LC13, `list-concepts-one` LO2 | 52 | 4 | the rest of those suites; the four fail only at the missing `holdsReference` or `asSource` |

**Guards that still pass (run 2026-12-15):** `tapestry-explorer-properties-lib` 12/12, `tapestry-explorer-properties` 27/27, `enumerate` 31/31, `unenumerate` 17/17, `update-property` 14/14, `help-matches-answers` 24/24, `catalog-counts` 15/15, `no-task-ids-in-operation-texts` 3/3; `scripts/harness-lint.sh` clean (0 violations).

Exact-key failures, as they read:

```
FAIL  LO2: ... the row is ["address","asSource","author","description","hasSuperset","name","names","own","tapestryKey"]; got ["address","author","description","hasSuperset","name","names","own","tapestryKey"]
FAIL  DC5 [AC1, Decision 1]: ... each property has description, enumerates, holdsReference, marked, name, path, property, required, type; got ["property","name","path","type","required","description","marked","enumerates"]
```

The new suites (each failure's message cut to its first words):

```
$ node test/operations/graph/values-from-a-concept.test.js
  FAIL  VC1 [Decision 2; owner decision 2]: update-property refuses enumerated-field for a linked property's c
        VC1 (ADR tapestry-explorer-change/0016 Decision 2): u-number is refused 409 enumerated-field; got 200 {"success":true,"data":{"outcome":"updated","property":{"property":"c490d7ad-c448-44f3-b7dc-c6660c5bc5d5","concept":"70c44a76-59bd-495a-b10c-4cc554a185a8","field":"project","path":["project"],"parent":null,"address":"399
  PASS  VC2 [Decision 2, step 4]: no refusal for a description alone, text to a list of text, a keyword a refe
  FAIL  VC3 [Decision 2]: nothing is written on those refusals: every call of R was refused with a code, and t
        VC3: every write of R is refused with a code; these went through: ["u-number 200 \"updated\"","u-object 200 \"updated\"","u-list-numbers 200 \"updated\"","u-items-numbers 200 \"updated\"","u-enum 200 \"updated\"","u-pattern 200 \"updated\"","u-set-start 200 \"updated\""]
  FAIL  VC4 [Decision 2, "The refusal" and "The order"]: a link from a set names the start's key and name; bad
        VC4 (ADR tapestry-explorer-change/0016 Decision 2): flag, linked from the flagship set, to a number: refused 409 enumerated-field; got 200 {"success":true,"data":{"outcome":"updated","property":{"property":"f579ca27-4a3e-4a2e-8dfd-47bff67720eb","concept":"70c44a76-59bd-495a-b10c-4cc554a185a8","field":"flag","path":["flag
  FAIL  VC5 [Decision 2, "Its help"]: update-property declares enumerated-field 409 and says so; _enumerations
        VC5 (ADR tapestry-explorer-change/0016 Decision 2): refusals list enumerated-field, 409, its when naming graph unenumerate; got undefined; the description's second paragraph names `enumerated-field` and graph unenumerate; got "The concept's JSON schema node is rebuilt from its properties in the same write, so every reade
  FAIL  VC6 [Decision 5]: values.forProperty counts the linked property's entries over every element judged, n
        VC6 (ADR tapestry-explorer-change/0016 Decision 5, "The count for the property"): forProperty is { field: bot.nickname, count: 60 }, the crowd's nicknames, whatever the fifty named; got undefined; the repeat is already-enumerated with the same forProperty; got {"outcome":"already-enumerated"}; sponsor, whose values no el
  FAIL  VC7 [Decision 5]: enumerated-elsewhere carries node: the other source's header and name, or a set star
        VC7 (ADR tapestry-explorer-change/0016 Decision 5): e-elsewhere: node {"tapestryKey":"88dd1735-bdc9-4955-ab78-b013f21a4818","name":"project","author":null}; got undefined; e-elsewhere-set: node {"tapestryKey":"d35dfd69-c948-4d75-a68b-98f0598ffd59","name":"flagship projects","author":null}; got undefined
  FAIL  VC8 [Decision 5]: refuses-references carries keywords, its own then its items', each once; none for a 
        VC8 (ADR tapestry-explorer-change/0016 Decision 5): e-enum: keywords ["enum"]; got undefined; e-const: keywords ["const"]; got undefined; e-pattern: keywords ["pattern"]; got undefined; e-short: keywords ["maxLength"]; got undefined; e-long: keywords ["minLength"]; got undefined; e-items-enum: keywords ["enum"]; got unde
  FAIL  VC9 [Decision 5]: not-enumerable carries holds, the type as P.viewType gives it
        VC9 (ADR tapestry-explorer-change/0016 Decision 5): e-number: holds "number"; got undefined; e-object: holds "object"; got undefined; e-objects: holds "array"; got undefined; e-loose: holds "array"; got undefined
  FAIL  VC10 [Decision 3]: describe-concept gives each property holdsReference, as E.holdsReference reads its 
        VC10 (ADR tapestry-explorer-change/0016 Decision 3): every property has holdsReference; these have none: ["name","slug","description","project","projects","team","lead","nickname"]; project: "one"; got undefined; projects: "list"; got undefined; nickname: "one"; got undefined; pastProjects: "list"; got undefined; team.le
  FAIL  VC11 [Decision 4]: list-concepts gives each concept asSource: reserved-source for word and graphContex
        VC11 (ADR tapestry-explorer-change/0016 Decision 4): every row has asSource, null, reserved-source or no-superset; 48 do not, such as [{"name":"bare concept"},{"name":"beagle"}]; word: "reserved-source"; got undefined; graph context, keyed graphContext: "reserved-source"; got undefined; bare, no superset: "no-superset"; 
  FAIL  VC12 [Decision 4, "The test, shared"]: for every row, asSource is the refusal enumerate gives that con
        VC12 (ADR tapestry-explorer-change/0016 Decision 4: the chooser lists exactly what enumerate takes): bare concept: asSource undefined, where enumerate answers 409 "no-superset"; beagle: asSource undefined, where enumerate answers 200 "enumerated"; bird: asSource undefined, where enumerate answers 409 "enumerated-elsewher
  FAIL  VC13 [Decision 4]: sourceRefusal({ oKey, supersets }): reserved-source for word and graphContext, what
        VC13: _enumerations.js exports sourceRefusal (ADR tapestry-explorer-change/0016 Decision 4)
  FAIL  VC14 [Decision 4, "The row"]: list-concepts' CONCEPT requires asSource, a nullable string of two value
        VC14 (ADR tapestry-explorer-change/0016 Decision 4): CONCEPT.required has asSource; asSource: a nullable string, enum [reserved-source, no-superset]; got undefined; the description's concepts paragraph names asSource; got "`concepts` holds the page, each concept as { tapestryKey, name, address, author, own, names, hasSup
  FAIL  VC15 [Decision 5, "Refusal"]: Refusal keeps holds as a string and keywords as an array's strings, and 
        VC15 (ADR tapestry-explorer-change/0016 Decision 5): holds: 'number' is kept; got undefined; keywords keep their strings, in order; got undefined; refusal.js's header names `holds` and `keywords`, with ADR tapestry-explorer-change/0016
  FAIL  VC16 [Decision 5]: /docs documents holds and keywords on a refusal
        VC16 (ADR tapestry-explorer-change/0016 Decision 5: REFUSAL_SCHEMA): holds: a string, described for not-enumerable; got null; keywords: a list of strings, described for refuses-references; got null
  FAIL  VC17 [Implementation notes]: the catalog's rows, BIBLE §6's "Allowed values", the CLI skill and the le
        VC17 (ADR tapestry-explorer-change/0016 Implementation notes, "Server"): update-property's row names `enumerated-field` and ADR tapestry-explorer-change/0016; enumerate's row names values.forProperty; list-concepts' row names `asSource`; describe-concept's row names `holdsReference`; BIBLE §6's "Allowed values" says grap
operations: a property's values from a concept: 1 passed, 16 failed, 0 skipped

$ node test/tapestry-explorer-values-lib.test.js
  FAIL  VL1: explorerChange.js stays plain CommonJS with no require, exports sourceChoices, and lists the stor
        VL1: explorerChange.js exports sourceChoices (ADR tapestry-explorer-change/0016, Implementation notes, "Shared rules")
  FAIL  VL2: propertyRows' values: stop with a source, choose on text or a list of text with none, null on eve
        VL2 (story AC1, AC2 and AC4; ADR tapestry-explorer-change/0016 Decision 6): tk-dog-pp: the model has values; tk-breed: the model has values; tk-coat: the model has values; tk-toys: the model has values; tk-tags: the model has values; tk-age: the model has values; tk-owner: the model has values; tk-phone: the model has va
  FAIL  VL3: propertyRows' locked: { why: source } for a row with a source that can hold a reference, unless m
        VL3 (ADR tapestry-explorer-change/0016 Decisions 6 and 10): text with a source (tk-breed): locked {"why":"source"}; got null; a list of text with a source (tk-tags): locked {"why":"source"}; got null; text linked from a set (tk-kennel): locked {"why":"source"}; got null
  FAIL  VL4: sourceChoices keeps the rows whose asSource is null, in the order list-concepts gives them
        VL4: explorerChange.js exports no function sourceChoices (ADR tapestry-explorer-change/0016, Implementation notes, "Shared rules")
  FAIL  VL5: answerOf passes keywords (their strings) and holds (a string) on a refused answer, beside node, a
        VL5 (ADR tapestry-explorer-change/0016 Decision 5, "answerOf"): refuses-references keeps keywords' strings; got {"kind":"refused","code":"refuses-references","input":"property"}; not-enumerable keeps holds; got {"kind":"refused","code":"not-enumerable","input":"property"}
  FAIL  VL6: propertyFailure's choose and stop: CH212 or CH213, then by code CH47, CH52, CH214 to CH218, CH192
        VL6 (story AC5; ADR tapestry-explorer-change/0016 Decision 9): choose, held: titled "coat does not take its values from coat color"; got "The property coat is unchanged"; choose, refuses-references: titled "coat does not take its values from coat color"; got "Not saved"; choose, refuses-references: reads "The JSON Schema
  FAIL  VL7: propertyFailure's change place: enumerated-field reads CH310 under CH190, naming the source the r
        VL7 (ADR tapestry-explorer-change/0016 Decision 10; owner decision 3): titled CH190; got "Not saved"; reads CH310 "coat takes its values from hair color, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from hair color first, then change what coat holds."; got 
  FAIL  VL8: propertyToast's four outcomes: CH206 with the tick and the change, CH207 naming the answer's sour
        VL8 (story AC2 and AC4; ADR tapestry-explorer-change/0016 Decision 8): enumerated: reads "Saved. Each value of coat now names an element of coat color."; got "Nothing changed. The property coat of dog was already as you set it."; enumerated: tick true; got false; enumerated: change "tk-change-7"; got null; already-enumer
  FAIL  VL9: CH208 follows CH206: its form for n, for one, and "at least" when values.beyond; nothing for 0
        VL9 (story AC3; ADR tapestry-explorer-change/0016 Decision 8, "CH208's form"): n, 2: "Saved. Each value of coat now names an element of coat color. 2 elements of dog hold a value of coat that names no element of coat color. No element changed."; got "Nothing changed. The property coat of dog was already as you set it."; 
  FAIL  VL10: the new-element form (formFields): a list of text with a source has no input; text with a source
        VL10 (ADR tapestry-explorer-change/0016 Decision 11; owner decision 6): colors, a list of text with a source, gets no input, as any list; got {"field":"colors","label":"colors","input":"chooser","required":false,"description":null,"examples":null,"enumerates":{"superset":"tk-color-superset","concept":"tk-color"}}
  FAIL  VL11: story 20's edit form (editRows): a list of text with a source stands read-only, with or without 
        VL11: explorerChange.js has no editRows on this branch: story 20 ("Edit a word", ADR 0020) is on staging at 54f216d1f; merge staging, then this test holds Decision 11's rule over its editRows (ADR tapestry-explorer-change/0016 Decision 11, Implementation notes "Branch")
  0 passed, 11 failed

$ node test/tapestry-explorer-values.test.js
  FAIL  VP1: the owner and an admin see "Choose a concept" on text and lists of text with no source, "Stop tak
        VP1 (owner; story AC1; ADR 0016 Decision 6): coat: one "Choose a concept" named "Choose a concept for the values of coat, a property of dog" (CH200); got []; toys: one "Choose a concept" named "Choose a concept for the values of toys, a property of dog" (CH200); got []; name: one "Choose a concept" named "Choose a concep
  PASS  VP2: no values control for any other reader, on firmware's concept, on another author's, while the fac
  FAIL  VP3: "Choose a concept" opens the chooser card under coat's row: CH202, the filter box focused, list-c
        VP3: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP4: the filter keeps the rows whose name holds the text, case aside
        VP4: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP5: Esc in the chooser and the control again close it, send nothing, and focus returns to "Choose a c
        VP5: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP6: choosing coat color: CH204 inert while it goes, one POST { property, source }, the re-read, the s
        VP6: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP7: already-enumerated: the toast CH207 names the answer's source, with Close alone; focus on the sto
        VP7: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP8: stopping dog breed on breed: CH205 inert while it goes, one POST { property }, unenumerated CH210
        VP8: breed's row holds "Stop taking values from dog breed", named "Stop taking values from dog breed for breed, a property of dog" (CH201)
  FAIL  VP9: a refused choice reads in the panel at the top of the card: CH212, then the sentence by code; re-
        VP9 (refuses-references): coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP10: a refused stop is titled CH213; unreached reads CH52 with Try again resending the same call; any
        VP10: breed's row holds "Stop taking values from dog breed", named "Stop taking values from dog breed for breed, a property of dog" (CH201)
  FAIL  VP11: no page shows an operation's own words, a design number or a command name, through a choice, a s
        VP11: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP12: one open thing: the chooser closes the add form and a change card, and they close it, asking not
        VP12: coat's row holds "Choose a concept", named "Choose a concept for the values of coat, a property of dog" (CH200); the row reads ["coatChange coatDelete coat…","text (string)","No","dog","No concept","Change coatDelete coat…"]
  FAIL  VP13: breed's change card shows its type as plain text with CH219, no CH168 radios, Required and Descr
        VP13 (ADR 0016 Decision 10; owner decision 3): no CH168 radio buttons on a row with a source; the card reads "breed takes its values from dog breed, so it stays text (string). Stop taking values from dog breed first to change what breed holds." (CH219, owner decision 3); the card's panel titled CH190; got "Not saved"; th
  FAIL  VP14: the values control stands after the field name and the copy under it, and before the sixth colum
        VP14 (wide): coat's row holds "Choose a concept"
  FAIL  VP15: the files and props the ADR names, and explorer.css drawn to Properties.dc.html's CSS, the choos
        VP15 (story AC6; ADR 0016 Decisions 7 and 12, Implementation notes "Page"): ui/src/pages/explorer/ConceptChooserCard.jsx exists; ChooserShell takes inline; ChooserShell draws .explorer-chooser-inline when inline; PropertiesTable.jsx uses /api/tapestry/graph/enumerate; PropertiesTable.jsx uses /api/tapestry/graph/unenumer
  1 passed, 14 failed

$ node test/tapestry-explorer-change-lib.test.js   (CW11 and CW12; the other 53 pass)
  FAIL  CW11: WORDS holds CH200 to CH218 as the words file gives them: CH200, CH201 and CH208 as lists of thei
        CW11 (ADR tapestry-explorer-change/0016 Decision 13): WORDS has no CH200; WORDS has no CH201; WORDS has no CH202; WORDS has no CH203; WORDS has no CH204; WORDS has no CH205; WORDS has no CH206; WORDS has no CH207; WORDS has no CH208; WORDS has no CH209; WORDS has no CH210; WORDS has no CH211; WORDS has no CH212; WORDS ha
  FAIL  CW12: the words file holds CH219, CH310 and CH208's "at least" form as the owner approved them, WORDS 
        CW12 (ADR tapestry-explorer-change/0016 Decision 13; owner decisions 3 to 5): the words file has a row CH219; the words file has a row CH310; the words file's CH208 holds three forms, n, one and then "At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element chang
  53 passed, 2 failed
```


## Owner approval

Approved by the owner on 2026-12-15: the plan, the four exact-key test edits (DC5, LC4, LC13, LO2), and no link to the Elements tab (CH209) when the count is 0.

## Changed during implementation

After the build (`59815d973`), four test lines contradicted the ADR or the approved words. The Tester judged each; the Implementer was right in all four, and the tests changed, not the code.

| Test | What it said | Why it was wrong | Now |
|---|---|---|---|
| VC14 (`test/operations/graph/values-from-a-concept.test.js`) | `asSource`'s enum is exactly `['reserved-source', 'no-superset']` | Under ajv 8 a nullable field's enum must list `null`, as `adopt`'s `path` and `list-set-links`' `parentRefused` and `deleteRefused` do; without it list-concepts' answer check (LC17, LO13) rejects every row whose `asSource` is null | the enum is `['reserved-source', 'no-superset', null]` |
| VP6 (`test/tapestry-explorer-values.test.js`) | "never CH187": the toast must not hold the first 12 characters of CH187 filled | CH208's form for n starts with the same words ("2 elements of dog hold…" beside "2 elements of dog no longer fit…"), so the right toast failed | the toast holds none of CH187's three forms in full |
| LP7 (`test/operations/graph/list-concepts-placement.test.js`) | a row's keys, exactly, without `asSource` | ADR 0016 Decision 4 gives every row `asSource`; Test Design missed this exact-key list | `ROW_KEYS` gains `asSource` |
| S4 (`test/tapestry-explorer-wiring.test.js`) | the Explorer's addresses, without enumerate and unenumerate | ADR 0016 Decision 8 has the Properties tab send both through `useChange.js`; Test Design missed the allowlist | `ADDRESSES` gains `/api/tapestry/graph/enumerate` and `/api/tapestry/graph/unenumerate` |

VL11 still fails, as planned: `editRows` (story 20) is not on this branch until staging is merged.

After story 16 merged story 18's branch (`8e839dc1d`, which brings story 19's place card):

| Test | What it said | Why it was wrong | Now |
|---|---|---|---|
| VP15 (`test/tapestry-explorer-values.test.js`), its `floatingValue` | the floating chooser's value is the last rule whose selector ends in the class, unless it names `.explorer-chooser-inline` | story 19 scopes its own rules to `.explorer-place-pick` (`.explorer-chooser-rows { max-height: 352px }`, `.explorer-chooser-key { color: hsl(var(--foreground)) }`), which the reader took for the floating chooser's; the floating rules themselves are unchanged | it reads only a rule whose selector is `.explorer .<class>` alone, the shared chooser's own, so a card's scoped rules never count |
| LI5 (`test/operations/graph/list-concepts-identity.test.js`), ratified | story 11's exact row keys, without `asSource` | ADR 0016 Decision 4 gives every row `asSource`; the Implementer added it to `ROW_KEYS` at the merge | kept as the Implementer wrote it |
