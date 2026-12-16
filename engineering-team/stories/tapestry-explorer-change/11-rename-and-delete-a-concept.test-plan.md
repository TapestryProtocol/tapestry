# Test Plan: Story 11 — Rename a concept, and delete one

**Story:** `engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0011-rename-and-delete-a-concept.md`
**Drawing:** `product-team/guides/tapestry-explorer-wireframes-phase2/RenameDeleteConcept.dc.html` (eleven states)
**Date:** 2026-12-15

## Coverage map

Four new suites, and two lines changed in two existing suites:

| Suite | Tests | What it runs |
|---|---|---|
| `test/tapestry-explorer-rename-delete-concept-lib.test.js` | RL1 to RL11, RW1, RW2 | the ten new rules in `src/lib/explorerChange.js` and the new words in `src/lib/explorerWords.js` |
| `test/tapestry-explorer-rename-delete-concept.test.js` | RD1 to RD28 | the concept page, rendered in Node from `explorerRoutes.jsx`, over a fake graph |
| `test/operations/graph/list-concepts-identity.test.js` | LI1 to LI9 | `graph list-concepts` with `identity`, through the operations harness over `graphFake` |
| `test/operations/graph/update-concept-holder.test.js` | UH1 to UH3 | `graph update-concept`'s `key-in-use` with `holder` |
| `test/tapestry-explorer-concept.test.js` (changed) | CG1 | the page read may now carry `identity=true` |
| `test/tapestry-explorer-wiring.test.js` (changed) | S4 | the address list gains `update-concept` and `delete-concept` |

The criteria:

| Criterion | Tests | Test file | Level |
|---|---|---|---|
| **Who sees the controls** | RD1: the page read asks `identity=true`. For the owner and for an admin, cat's `div.explorer-title-row` holds the `h1` first, then `div.explorer-title-controls`, with "Rename cat" (CH12) before "Delete cat…" (CH13). Each is an `explorer-text-control body-small` with `aria-expanded` false. No write and no dry run as the page opens. RD2: the owner's own key and a concept with no author show Delete alone. Firmware's concept, another author's, a name-keyed one (goal set), a header with no superset (P6), a signed-in reader and a reader with no role show neither. RL2: `conceptControls`, row by row of Decision 2's table, firmware checked before `authorAs`. | page suite, lib suite | page, unit |
| *(the facts behind them)* | LI1 `authorAs` (assistant, owner, another, none). LI2 `firmware`. LI3 `nameKeyed`. LI4 `key`, `slug`, `keyFollowsName`, `slugFollowsName`, over four headers: a stored key and slug; a slug tag that differs from the name (cat, feline); no JSON and no slug tag (plainhead); a stored key with a slug that follows the name. LI5 (guard): without `identity` the rows keep exactly their eight keys, in the same order. LI6: the cursor's scope holds `identity`. LI7: the declaration, with a boolean input false by default, seven optional row properties, `authorAs` an enum of four, and every answer valid. LI8: `authorAs` moves to `src/operations/reads.js`, and `describe-properties.js` calls it. LI9: `graph list-concepts --identity` prints the route's answer, and the catalog row names `identity`. | `list-concepts-identity.test.js` | operation |
| **Renaming — the form** | RD3: the form is in place between the head and the tabs, with `.explorer-rename-form`. CH280 is an `h2` in `h4`. Name (X127 with CH16) is filled with cat, and Plural (CH144 with CH16) with cats. CH281's first form is under Plural and named by its `aria-describedby`, with feline and cat in mono. CH282's third form is disabled, then comes Cancel (CH27). Focus goes to Name, and the control reads open. RD4: CH282's first form for a new name and its second for a new plural alone; disabled again when the names match, case and spaces aside. The key line does not change while the reader types. RD5: Cancel closes the form, sends nothing, drops what was typed, and focus returns to "Rename cat". Esc does not close the form, and what was typed stays. RD6: the form and the confirm card never stand together. RD7: CH281's second form, when the slug follows the name. RD8: no key in the JSON gives Plural alone, under CH303 (over Plural, named by it, the key in mono). No Name, no CH281, focus in Plural. CH282's second form once the plural differs, and never its first. RD10: Enter in Name, and Enter in Plural, both save. RL3 `renameDiff`, RL4 `renameLabel`, RL5 `keyLine` (two forms, unchanged by typing). | page suite, lib suite | page, unit |
| **Renaming — another concept has the name** | RD9: no lookup for the concept's own name, case aside. Then one `lookup-name` `{ name, of: concepts, pov: everyone }` with no `concept`. The box is named by Name's `aria-describedby`, with CH283 for one other concept and for two (cat is never counted or a row). Each row has "Open the concept {name}" (CH149) to its page. The button stays enabled, since the box blocks nothing. No match, no box. RL6: `renameBox`. | page suite, lib suite | page, unit |
| **Renaming — renamed** | RD10: while saving, the button reads CH32 and every input and button is disabled. One JSON POST of exactly `{ concept, name, plural }`. RD11, both when the re-read answers and when it fails: the form closes. The `h1` and both controls read "barn cat" at once. `list-concepts` is read again with no reading state. The Overview reads again and its Names row shows "barn cats". On the Core nodes tab, `list-core-nodes` is read again. The toast is CH284's first form, with its bold names, "See the change" (CH34) to the change entry, "Close" named CH153, and the tick. Focus goes to "Rename barn cat". RD12: CH284's second form for a plural alone, and CH285 after CH284 when `letterOutOfDate`. RL7: `renameToast`. | page suite, lib suite | page, unit |
| **Renaming — nothing changed** | RD13: CH286, "Close" alone, no tick, the form closed, focus on the control. | page suite | page |
| **Renaming — refused** | RD14: an empty Plural gives CH287 and an empty Name gives CH154's first form, with no call. A `bad-name` answer gives a CH154 line under the input it names. Each line comes with `aria-invalid`, `explorer-input-invalid`, first place in `aria-describedby`, focus, and no panel. RD15: `name-keyed` gives CH288 under Name. RD16: `key-in-use` puts its panel at the top of the form, titled CH289[0]. Its sentence is CH289[1], naming kennel with `dogHouse` in mono, or CH289[2] with the key the typed name gives when no holder came. No control in the panel, focus in Name, the typed names stay. RD17: `unknown-concept` gives CH290's title and sentence and CH291 to the Concepts page. The inputs and the filled button are disabled, and focus goes to CH291. RD18: `protected-concept` gives CH47 with cat. A 500 and a failed fetch give CH52 with Try again, which resends the same body. Any other answer gives CH43, CH54 and CH53, which opens the code in mono. A 401 goes to the gate. None of the operation's words show. RL8: `renameRefusalPlace`. UH1 to UH3: `holder` on `key-in-use`. | page suite, lib suite, `update-concept-holder.test.js` | page, unit, operation |
| **Deleting — the confirm card** | RD19: one dry run, a POST of `{ concept, dryRun: true }`. CH55 is an `h2` with focus, then CH56. The drawing's ten rows, word for word, with node rows in CH292's words: the seven core nodes, the superset-of-word link with its type in mono, "Property: colour" and "31 tags". No row is a link. Then CH58, the filled CH59 and CH60, with the control reading open. RD20: Keep, Esc and pressing the control again each close the card, delete nothing, and return focus to the control. RD21: past 10 rows, the first 10 and "and 5 more" (CH57). A doubled role gives two rows, a missing one none, and a node with no name shows its key cut to 8 in mono. RL9: `conceptDeleteOutcome`. RL10: `conceptDeleteRows` (order, header with no row, doubled, missing, near end by name, cap). | page suite, lib suite | page, unit |
| **Deleting — blocked** | RD22: the panel is `role="alert"`, `explorer-failure explorer-change-failure`, with CH50's title and sentence. `ul.explorer-blocked-reasons` holds one `li` per reason, in order: the elements row (CH293[0], "3 elements", Tom and Felix as links, Max not named, CH294[0] to the Elements tab), the listed row for one (CH295[7]), and the links row (CH296[0]). No delete button, focus on the panel, no write. RL11: `conceptBlockedRows` for every kind in its form for more and for one: the elements, sets and concepts counts in X94, W6 and L20's words; the first one or two nodes with their keys; the Elements and Sets controls. | page suite, lib suite | page, unit |
| **Deleting — deleted** | RD23: CH59 and CH60 are disabled while the delete goes. One POST of `{ concept }`. Then `/explorer/concepts` as a new entry with `state.focus` `concepts-head`, and cat gone from the table. The toast is CH297, with "See the change" to the change entry and "Close" named CH153. Focus goes to the Concepts card's head (`tabIndex` -1). RD24: CH298 follows CH297 when letters stay. | page suite | page |
| **Deleting — already gone and other refusals** | RD25: `already-gone`, from the delete and from the press's dry run, opens the Concepts page with CH299, "Close" alone and no tick. RD26: each answer stands under CH50's title in the card's place, from both the dry run and the delete: `shared-part` gives CH300, `no-superset` CH301, `too-many-relationships` CH302, and `protected-concept` CH47, each with no Try again and the page staying. A 500 and a failed fetch give CH52 with Try again resending the same delete. Any other answer gives CH54 with CH53 opening its code. No call ever carries `withLinks`, and none of the operation's words show. | page suite | page |
| **Looks and reach** | RD1: Rename before Delete, in the tree's order. Each control's name names the concept. RD27: the new files. `useDeleteWord.js` imports `useConfirmDelete`. `DeleteControl` takes `label`. `ConfirmDelete` takes `rows`, `blocked` and `refusedSentence`. `ChangeForm` takes `titleAs`, `titleClassName` and `submitDisabled`. `ChangeFailure` takes `action`. Both Concepts tables name `concepts-head`. RD28, the CSS, held value for value to the drawing's own rules (each read from the drawing at run time, and each line checked where the plan cites it): `.explorer-title-controls` takes `.rdc-ctls` (line 35). `.explorer-rename-form` takes `.rdc-place` (line 39) and `.rdc-form` (line 40). `.explorer-blocked-reasons` takes `.rdc-reasons` (line 63), and its `> li` takes line 64 (44 px, the red hairline). The narrow rule, `@media (max-width: 1023px)` (line 73), holds the title row in a column (line 74), the controls' `margin-inline-start: calc(-1 * var(--space-2))` (line 75), and one column for a reason row (line 77). The new rules have no colour literal and no motion. | page suite | page, source | *(As built: `words`, `listRows`, `blockedLines`, the names sets brought; see "Changed during implementation".)*
| **The words** | RW1: `WORDS` holds CH12, CH13, CH124 and CH280 to CH303 exactly as the words file quotes them, with several forms as arrays in order. RW2: CH281 holds exactly two forms (owner decision 1). The existing W2 (`test/tapestry-explorer-lib.test.js`) also checks every new string against its row. | lib suite | unit |
| **The Explorer's addresses** | S4: the list gains `/api/tapestry/graph/update-concept` and `/api/tapestry/graph/delete-concept`, which `useChange.js` alone sends. | `test/tapestry-explorer-wiring.test.js` | source |
| **Guards that must keep passing** | Story 7's `test/tapestry-explorer-delete-node.test.js`, unchanged: the state machine moves into `useConfirmDelete.js`, and the word page must not notice. LI5. CG1, which now accepts the page read with or without `identity=true`. | as named | page, operation |

### Tests that depend on story 15 (make a concept, Loom A12.6, branch `A12.6-make-a-concept`, not yet on staging)

ADR 0011's Implementation notes ask for story 15 to be merged into this branch before Phase 3. It isn't merged yet, so these tests were written to ADR 0011's own contract. The words they need are looked up lazily: until the merge, each test fails at the missing feature first, and only then at the missing word.

| Test | What it needs from story 15 |
|---|---|
| RL6, RD9 | CH149 in the words file. `lookup-name` with `of=concepts`, whose matches carry `names` and `firmware`. |
| RL7, RD11, RD23 | CH153 in the words file. Toast's `tick` prop (RD13 and RD25 ask for no tick). |
| RD3 onward (every rename test) | CH144 (the Plural label) in the words file. ChangeForm's `className`. |
| RD14 | CH154 in the words file, and story 15's `badNameLine`. |
| RD16 | ChangeFailure's `sentence` (widened here to take a node), and `previewOf` for CH289[2]'s key. |
| UH1, UH3 | `refusal.js`'s `holderOf`, which copies `holder` onto the answer. Create-concept's own `holder`. Without them UH1 fails even with Decision 7's line in place. |

## Edge cases

- [x] Typing the concept's own name in another case, or with extra spaces, sends no lookup and leaves the button disabled (RD4, RD9).
- [x] The concept being renamed comes back among the lookup's matches (by its plural): it is never a row and never counted (RD9, RL6).
- [x] The page re-read fails after a rename: the title and controls still read the new name, from the answer (RD11).
- [x] A rename while on the Core nodes tab re-reads that tab (RD11).
- [x] `key-in-use` with no `holder`: CH289's third form, with the key the typed name gives (RD16).
- [x] A doubled core role, a missing one, and a node with no name (RD21, RL10).
- [x] The relationship whose near end is the header names the concept (RL10: "cat REFERENCES Max").
- [x] Blocked by one node versus several, for each of the ten kinds (RL11).
- [x] `already-gone` from the press's dry run, before any delete (RD25).
- [x] A refusal from the press's dry run as well as from the delete (RD26).
- [x] Pages of three with `identity` give the same facts as the whole read; each read refuses the other's cursor (LI6).
- [x] A person node or no pubkey reads `authorAs` none (LI8).
- [ ] Not covered: a row with `slugFollowsName` true and `keyFollowsName` false *and* a slug tag. The facts can't hold both, so there is nothing to test.
- [ ] Not covered: the reader leaving the page while the rename or delete is out. Story 7's DN15 covers the shared state machine for the delete, and the rename's `useChange` has no navigation.
- [ ] For a contrast or colour check in the browser: exempt elements, not containers (never an `a` or a `button`), and after a hover or click wait for transitions to finish before measuring. *(Ratified 2026-11-01, appearance-setting book close, reviews 4-R1/R2.)*

## What these tests cannot see (browser checks for the Implementer and the Reviewer)

- Light, Dark and 760 px against the eleven states of `RenameDeleteConcept.dc.html` (ADR Decision 12). RD28 pins the rule values but not the pixels.
- The 2 px focus outline, the 44 px targets as drawn, and no sideways scroll at 760 px.
- The real tab order in a browser. RD1 checks the order in the tree.
- A live `delete-concept` dry run's row count and order on a real concept. The fake gives the drawing's list.

## Notes for the Implementer

- **`renameBox`'s context needs `concept`.** CH283 fills `{concept}`, but Decision 5 names the context `{ typed, self }`. The tests pass `{ typed, self, concept }`. Please take `concept` there.
- **CH281 has two forms, not four.** Decision 4's table of four forms was narrowed by owner decision 1: a concept whose JSON holds no concept key gets CH303 and the Plural alone. RL5 and RD7/RD8 test the two live forms and CH303. `keyLine` may return null for the CH303 case. RL5 never asks it that.
- **CH303 joins the words.** Decision 11 lists CH280 to CH302. RW1 also asks for CH303, which the owner decision added.
- **The page suite reads text and roles, not shapes.** Where the ADR doesn't fix the shape of a rule's words, the lib suite accepts a string, `{ template, values }` or parts. A node row's `role` may be its key or CH292's word. A relationship row's near end may be `{ self }`, `{ name }` or `{ tag }`.
- **The wiring suite's S4 now fails** until an Explorer file names the two new addresses. This is the same pattern stories 7 and 15 used.

## Test infrastructure

- Node built-in runner. The four suites are stack-free: no Docker, no Neo4j, no strfry, no live Concept Graph API. The two Explorer suites are registered in `test/registry.js` after story 7's entry. The two operation suites run through `test/operations.test.js` (`expand: 'operations'`), so they need no registry line.
- The page suite uses `test/helpers/jsxRender.js`, with the stand-in router, Button and Card, the window, the recorded focus and the toast shell copied from story 7's suite. Typing, leaving a field and `aria-describedby` reading come from story 5's.
- The operation suites use `test/helpers/graphOpsSuite.js` and `test/helpers/conceptGraph.js`'s seed with `{ pair: true }`. `list-concepts-identity` changes two headers in the seed: bird loses its pubkey, and mouse loses its slug tag and its JSON's `oSlugs`.
- Firmware state: none. No graph is written: every graph is a JSON file in a temp folder.

## How to run

```
node test/tapestry-explorer-rename-delete-concept-lib.test.js
node test/tapestry-explorer-rename-delete-concept.test.js
node test/operations/graph/list-concepts-identity.test.js
node test/operations/graph/update-concept-holder.test.js
npm test
```

## Verification

The new tests fail with the current code, for the right reason. Confirmed on 2026-12-15 at commit `5b305946f`, on branch `A12.13-rename-and-delete-a-concept`, with staging and #485 merged and story 15 not merged.

Lib suite: 0 passed, 13 failed, each at the rule or word the story adds:

```
tapestry-explorer-change #11: rename a concept, and delete one: the shared rules and the words
  FAIL  RL1: explorerChange.js has still no require, and exports the ten rules story 11 adds
        RL1 (ADR tapestry-explorer-change/0011, Implementation notes): it exports conceptControls; it exports renameDiff; it exports renameLabel; it exports keyLine; it exports renameBox; it exports renameToast; it exports renameR
  FAIL  RL2: conceptControls follows the ADR's table row by row, firmware before whose it is
        RL2: explorerChange.js exports no function conceptControls (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL3: renameDiff cleans and lowercases each typed name before comparing it with the concept's
        RL3: explorerChange.js exports no function renameDiff (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL4: renameLabel gives CH282's form for a new name, for a new plural alone, and while neither differs
        RL4: explorerChange.js exports no function renameLabel (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL5: keyLine gives CH281's first form for a stored slug and its second for one that follows the name, and does not change as the reader types
        RL5: explorerChange.js exports no function keyLine (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL6: renameBox lists every other concept of the name, never the one renamed, with CH283 and "Open the concept {name}", and blocks nothing
        RL6: explorerChange.js exports no function renameBox (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL7: renameToast says the rename in CH284's form for it, adds CH285 when the letter is out of date, and carries the change and CH153
        RL7: explorerChange.js exports no function renameToast (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL8: renameRefusalPlace puts bad-name under its input, name-keyed under Name, and every other answer in the panel
        RL8: explorerChange.js exports no function renameRefusalPlace (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL9: conceptDeleteOutcome reads each answer: confirm, blocked with every reason, deleted with letters and change, gone, and the shared refusals
        RL9: explorerChange.js exports no function conceptDeleteOutcome (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL10: conceptDeleteRows lists the core nodes in the Core nodes tab's order, then the relationships, the properties and the tags, ten at most
        RL10: explorerChange.js exports no function conceptDeleteRows (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RL11: conceptBlockedRows gives one row a reason, in the dry run's order, each kind in its form for one or for more, with its way on
        RL11: explorerChange.js exports no function conceptBlockedRows (ADR tapestry-explorer-change/0011, Implementation notes, "Shared rules")
  FAIL  RW1: WORDS holds CH12, CH13, CH124 and CH280 to CH303 as the words file quotes them, several forms as an array in its order
        RW1 (ADR tapestry-explorer-change/0011 Decision 11): WORDS has no CH12; WORDS has no CH13; WORDS has no CH124; WORDS has no CH280; WORDS has no CH281; WORDS has no CH282; WORDS has no CH283; WORDS has no CH284; WORDS has n
  FAIL  RW2: CH281 holds its two live forms alone, for a concept whose JSON holds its concept key; its retired forms are no strings
        RW2 (ADR tapestry-explorer-change/0011, owner decision 1): WORDS has no CH281
  0 passed, 13 failed
```

Page suite: 0 passed, 28 failed. RD1 fails at the page read's missing `identity=true`, and RD2 where a concept should show Delete alone. RD3 to RD26 fail at the missing "Rename {concept}" or "Delete {concept}…". RD27 fails at the missing files, and RD28 at the missing CSS rules (the drawing's lines check out):

```
tapestry-explorer-change #11: rename a concept, and delete one
  FAIL  RD1: the page asks list-concepts with identity; the owner and an admin see "Rename cat" then "Delete cat…" at the title row's end
        RD1 as owner (ADR tapestry-explorer-change/0011 Decisions 1 to 3): the page read asks identity=true (ADR tapestry-explorer-change/0011 Decision 1: "The page always asks identity: true"); it asked ["/api/tapestry/graph/list
  FAIL  RD2: the owner's key and no author show Delete alone; firmware, another author, name-keyed, no superset and a reader who may not write show neither
        RD2 (ADR tapestry-explorer-change/0011 Decision 2's table): the owner's own key: ["Delete bowl…"]; got []; no author on record: ["Delete leash…"]; got []
  FAIL  RD3: the rename form opens in place with CH280, Name and Plural filled, CH281 under Plural, the disabled CH282 and Cancel, focus in Name
        RD3: the title row holds "Rename cat" (CH12; ADR tapestry-explorer-change/0011 Decisions 2 and 3); the title row reads null
  FAIL  RD4: the filled button reads CH282 by what differs, and the key line stays as it was while the reader types
        RD4: the title row holds "Rename cat" (CH12; ADR tapestry-explorer-change/0011 Decisions 2 and 3); the title row reads null
  … RD5 to RD24 fail the same way, at "Rename cat" (CH12) or "Delete cat…" (CH13) not in the title row …
  FAIL  RD25: already gone, from the delete or from the press's dry run: the Concepts page and CH299 with Close alone, no tick
        RD25: the title row holds "Delete cat…" (CH13; ADR tapestry-explorer-change/0011 Decisions 2, 3 and 8); the title row reads null
  FAIL  RD26: the refusals stand in the card's place under CH50's title: CH300, CH301, CH302, CH47, CH52 with Try again, CH54 with CH53; never withLinks
        RD26: the title row holds "Delete cat…" (CH13; ADR tapestry-explorer-change/0011 Decisions 2, 3 and 8); the title row reads null
  FAIL  RD27: the new files stand; useDeleteWord.js calls useConfirmDelete; DeleteControl takes label; ChangeForm and ChangeFailure take their new props
        RD27 (ADR tapestry-explorer-change/0011 Decisions 3, 4, 6, 8 and 10; Implementation notes): ui/src/pages/explorer/ConceptHead.jsx exists; ui/src/pages/explorer/RenameConceptForm.jsx exists; ui/src/pages/explorer/ConceptBlo
  FAIL  RD28: explorer.css draws the three new classes to the drawing's values, its narrow rule included, with tokens alone and no motion
        RD28 (ADR tapestry-explorer-change/0011 Decision 12; RenameDeleteConcept.dc.html lines 33 to 78): explorer.css has a rule for .explorer-title-controls (the drawing's .rdc-ctls, line 35); explorer.css has a rule for .explor
  0 passed, 28 failed
```

`list-concepts-identity`: 1 passed (LI5, the guard), 8 failed at `unknown-input` on `identity`, the declaration, `authorAs` and the catalog row:

```
=== operations: graph list-concepts with identity ===
  FAIL  LI1: with identity, each row says whose it is: the assistant's, the owner's own key's, another author's, or no author's
        identity must answer 200 (ADR tapestry-explorer-change/0011 Decision 1: list-concepts takes identity); got 400 {"success":false,"error":"'identity' is not an input of graph list-concepts. Its inputs: concept, counts, place
  FAIL  LI2: with identity, firmware is true for a concept that comes with the firmware and false for the instance's own
        identity must answer 200 (ADR tapestry-explorer-change/0011 Decision 1: list-concepts takes identity); got 400 {"success":false,"error":"'identity' is not an input of graph list-concepts. Its inputs: concept, counts, place
  FAIL  LI3: with identity, nameKeyed is true for a concept the server finds by its name, and false for any other
        identity must answer 200 (ADR tapestry-explorer-change/0011 Decision 1: list-concepts takes identity); got 400 {"success":false,"error":"'identity' is not an input of graph list-concepts. Its inputs: concept, counts, place
  FAIL  LI4: with identity, each row gives its key and slug, and whether each follows the singular name
        identity must answer 200 (ADR tapestry-explorer-change/0011 Decision 1: list-concepts takes identity); got 400 {"success":false,"error":"'identity' is not an input of graph list-concepts. Its inputs: concept, counts, place
  PASS  LI5: without identity, every row has exactly the keys it had, and the read answers the same rows in the same order
  FAIL  LI6: the cursor belongs to identity: each read refuses the other's cursor, pages give the whole read's facts, and one concept gives its own
        page-1 must answer 200 (ADR tapestry-explorer-change/0011 Decision 1: list-concepts takes identity); got 400 {"success":false,"error":"'identity' is not an input of graph list-concepts. Its inputs: concept, counts, placeme
  FAIL  LI7: the declaration takes identity, a boolean false by default, names the seven facts as optional row properties, and every answer fits it
        LI7 (ADR tapestry-explorer-change/0011 Decision 1; Implementation notes, list-concepts.js): an input identity, { type: boolean, default: false }; got undefined; the row schema names authorAs; the row schema names firmware;
  FAIL  LI8: authorAs has one home, src/operations/reads.js, and describe-properties takes it from there as list-concepts does
        LI8 (ADR tapestry-explorer-change/0011 Decision 1a): reads.js exports authorAs(pubkey, isPerson); got "undefined" ; describe-properties.js no longer holds its own authorOf; describe-properties.js calls reads.js's authorAs;
  FAIL  LI9: graph list-concepts --identity prints what the route answers, and the catalog's list-concepts row names identity
        LI9 (ADR tapestry-explorer-change/0011 Decision 1; Consequences: "graph list-concepts --identity"; Implementation notes, the catalog): the route with identity answers 200; got 400 "unknown-input"; docs/GRAPH_OPERATIONS_CAT
operations: graph list-concepts with identity: 1 passed, 8 failed, 0 skipped
```

`update-concept-holder`: 0 passed, 3 failed at the missing `holder` and description:

```
=== operations: graph update-concept, key-in-use's holder ===
  FAIL  UH1: renaming plainhead cat is refused key-in-use with its message as it was, and carries holder: cat's tapestryKey, singular name and key
        UH1: the refusal carries holder {"tapestryKey":"1078d963-eb75-4796-8404-217e5ee2ef71","name":"cat","key":"cat"}, as create-concept's does (ADR tapestry-explorer-change/0011 Decision 7); it has none (Decision 7's line in up
  FAIL  UH2: update-concept's description says key-in-use carries `holder`
        UH2 (ADR tapestry-explorer-change/0011 Decision 7: "update-concept's description gains one sentence on holder"): the description names `holder` beside key-in-use
  FAIL  UH3: create-concept's holder and update-concept's have one shape
        UH3: (story 15) create-concept's key-in-use carries holder; got 409 {"success":false,"error":"The key web3, which elements' JSON is filed under, belongs to web3 (39998:dddddddddddddddddddddddddddddddddddddddddddddddddddddd
operations: graph update-concept, key-in-use's holder: 0 passed, 3 failed, 0 skipped
```

Existing suites:

```
Every test/tapestry-explorer-*.test.js before this change (61 suites): exit 0, all passing (the baseline run)
test/tapestry-explorer-delete-node.test.js (story 7, untouched):      15 passed, 0 failed
test/tapestry-explorer-concept.test.js (CG1 relaxed):                 exit 0, all passing
test/tapestry-explorer-wiring.test.js (S4 gains two addresses):       10 passed, 1 failed, intended:
  FAIL  S4: ... no Explorer file names /api/tapestry/graph/update-concept, /api/tapestry/graph/delete-concept; ...
test/stack-free-npm-test.test.js (G5, every suite registered):        7 passed, 0 failed
operations: graph update-concept:                                     13 passed, 0 failed
operations: graph delete-concept:                                     58 passed, 0 failed
operations: an admin agent deletes a concept ... through the CLI:     2 passed, 0 failed
operations: graph describe-properties:                                7 passed, 0 failed
operations: graph list-concepts:                                      20 passed, 0 failed
operations: graph list-concepts, one concept:                         15 passed, 0 failed
operations: graph list-concepts, placement and every header:          14 passed, 0 failed
operations: an admin agent lists the concepts through the CLI:        1 passed, 0 failed
operations: a concept's slug may repeat (SR39 among them):            42 passed, 0 failed
bash scripts/harness-lint.sh:                                         clean (0 violations)
```

## Changed during implementation

The build (`592e0de46`, on the staging merge `e60dd4e93`) found six test-side faults. The Implementer reported them and edited no test. The Tester checked each against the design guide, the story and ADR 0011, and fixed the tests. Each was the test's fault, not the build's.

| Test | What was wrong | The fix |
|---|---|---|
| RD5 (page suite) | It asked Esc to close the rename form. The design guide says otherwise in two places: its keyboard rule says "Esc does not close a form, so a reader cannot lose typed text by one key", and the rename section's tab order says "Esc does not close the form; in the confirm card it keeps the concept". The guide wins. | Esc now must leave the form open with what was typed, and send nothing. The Cancel case is unchanged. RD20 keeps Esc closing the confirm card. |
| RD13 (page suite) | Its canned `unchanged` answer took the graph as its first argument. The fake fetch calls a route's answer with the call, so it threw and the page showed CH52. | The answer now returns a function of the graph, which the fetch calls with `(G, call)`. |
| RD21 (page suite) | It counted every `li` in the card, story 7's "and {n} more" (CH57) among them. CH57 is an `li` of the list in `ConfirmDelete.jsx`, which ADR 0011 Decision 8 keeps as it stands, so the test found 11 rows. | The CH57 line is read apart from the ten rows. It is still asked for. |
| LC1 (`test/operations/graph/list-concepts.test.js`) | It pinned the inputs, and /docs' query parameters, to six. ADR 0011 Decision 1 adds `identity`. | `INPUTS` gains `identity`, so there are seven. |
| LO1 (`test/operations/graph/list-concepts-one.test.js`) | It pinned /docs' query parameters to six. | Seven, `identity` among them. |
| CG11 (`test/tapestry-explorer-concept.test.js`) | It pinned the concept page's read to `{ concept, pov }`. Decision 1 says the page always asks `identity: true`. CG1 was relaxed at Test Design, but CG11 was missed. | The page read's query is `{ concept, pov, identity: 'true' }`. |
