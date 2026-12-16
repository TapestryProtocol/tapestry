# Test Plan: Story 20 — Edit a word

**Story:** `engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md`
**Date:** 2026-12-15

Every test is stack-free. Every expected string is read at run time from `product-team/guides/tapestry-explorer-design-words.md`. No test opens Neo4j, a real LMDB, a relay or the network. The only stores written are temporary LMDBs under the suites' own temp directories, as the existing graph-ops suites already write them.

## Coverage map

Six new suites with 66 tests, and three re-aimed tests in existing suites:

| Suite | What it holds | Tests |
|---|---|---|
| `test/operations/write-path-after-commit.test.js` | the write path's `afterCommit` (Decision 1) | 8 (WA1–WA8) |
| `test/operations/graph/refresh-from-graph.test.js` | `refreshFromGraph`, `fromGraph` and the principle-4 guard (Decision 2) | 10 (RF1–RF10) |
| `test/operations/graph/refresh-after-write.test.js` | the refresh after update-node, create-element and add-to-concept (Decision 1, owner decisions 1 and 5; Decision 8's `concepts`) | 10 (RW1–RW10) |
| `test/operations/graph/describe-section.test.js` | the read the page decides by, and its parity with update-node (Decision 3) | 9 (DS1–DS9) |
| `test/tapestry-explorer-edit-word-lib.test.js` | the pure rules and the words (Decisions 4, 5, 6, 10) | 11 (EL1–EL9, EW1–EW2) |
| `test/tapestry-explorer-edit-word.test.js` | the page, rendered in Node (Decisions 4 to 9) | 18 (EP1–EP18) |
| Re-aimed existing tests | UN6, CW1, and the words check W2's gap list | 3 (UN6, CW1, W2) |

Total: 66 new tests, plus 3 re-aimed ones. Each acceptance criterion maps to tests below.

| Criterion | Tests | Level |
|---|---|---|
| AC1 Who sees the control | EP1 (owner and admin, after the read; one GET of node and concept), EP2 (any other reader: no control and no read), EP3 (CH250, CH251; nothing for a person node, no-section with X129, a failed read); EL1, EL2 (`sectionEdit`); DS1–DS3 (each code of the read); DS6 (401, 403); DS9 (parity) | page, unit, operation |
| AC2 The form | EP4 (in place, CH15, the card's table, rows in order, mono names, CH16 under name and weight, the slug with CH17, the text area, the date with CH28, the decimal number, Yes and No, the read-only list, opening values from the graph, focus on the first input, CH26 and CH27, no modal and no navigation, none of story 15's classes); EP16 (Cancel, Esc, Enter); EL4–EL7 (`editRows`, `editSlug`); DS1, DS4 (the section is the graph's copy, never the stored one) | page, unit, operation |
| AC3 A value from another concept | EP5 (button labelled by three ids, CH255, X145 while the names read, the chooser with CH30 and CH31 and limit 200, the choice, "Clear breed" CH256, CH257, focus back to the button, no `tapestry:` shown); EP8 (the chosen element's name as a link after the save); EP15 (X142's plain text on the button) | page |
| AC4 Saved, and shown at once | EP6 (only what changed, as JSON; `fields: {}` gives CH37 with Close alone); EP7 (CH32, every control disabled); EP8 (form closes, focus on CH3, CH33 with CH34 and CH64, the saved values, no skeleton and no navigation while it reads again, the mark read again); EP9 (a rename in the title, trail and list panel; the address stays); EP10 (CH258, both forms); EL8, EL9 (`editFieldsOf`, `editInputs`); WA1–WA8 (`afterCommit`); RF1–RF10 (`refreshFromGraph`); RW1–RW10 (the refresh after each write) | page, unit, operation |
| AC5 An emptied field | EP6 (an emptied date sends null); EP8 (it reads "Not set"); EL8 (null only for a field that had a value) | page, unit |
| AC6 Fields that need a change, "Save anyway" | EP11 (CH43, CH44's edit form and its one-field edit form, CH46; lines under inputs with aria-invalid and aria-describedby; focus on the first; "Save anyway" resends with tolerate; CH33 and the Fails mark after); EL9 (tolerate only from "Save anyway") | page, unit |
| AC7 Any other refusal | EP12 (bad-name: CH254 under Name); EP13 (name-in-use: "{name} keeps its name" and CH49, the concept named); EP14 (CH51, CH47, CH52 with "Try again", CH54 with CH53; everything typed stays; no operation's words; no "Try again" for a rule's refusal); RW7 (name-in-use carries `concepts`) | page, operation |
| AC8 Another author's word | EP15 (CH21 or CH252, the name plain with CH22 or CH253, focus on the first input, no name sent); EL1 (`sectionEdit`'s form); DS2 (whose, keptIn, the section kept beside) | page, unit, operation |
| AC9 Looks and reach | EP4 (the classes the drawing's parts take); EP18 (the CSS, with line citations below; tokens only; no motion; `max-width: 1023px`; none of story 15's four classes); EP8 (toast `role="status"`); EP11 (`role="alert"`); EW1, EW2 (the words) | page, unit |

ADR decisions with no criterion of their own:

| Decision | Tests |
|---|---|
| 1 — `afterCommit` once after the commit, before the answer; a throw logged, the saved change still answered; not on a refusal; once across the vanished-node retry; the command too; validated; `writeStep` and batch never run it | WA1–WA8; RW1–RW6, RW8 for update-node's own hook |
| 2 — `refreshFromGraph`: rebuilt from the graph and replaced in one put; the old entry kept on failure; the guard's two refusals; `fromGraph`; derivers registered | RF1–RF10 |
| 3 — describe-section's keys, order, codes, refusals, access, catalog row, parity | DS1–DS9 |
| 4 — `sectionEdit`; the read sent only to a writer, again on "Seen from" and after a save | EL1–EL3, EP1–EP3, EP8, EP17 |
| 5 — `editRows`, `editSlug`, opening values from the graph | EL4–EL7, EP4, EP5, EP9 |
| 6 — `editInputs`, `editFieldsOf` | EL8, EL9, EP6, EP15 |
| 7 — `useChange`, the quiet re-read, `renamed`, the toasts, CH258 | EP7–EP10 |
| 8 — each answer kind, `onSaveAnyway`, `concepts` on name-in-use | EP11–EP14, RW7 |
| 9 — `layout: 'table'`, `FieldControl`, `EditRow`, the CSS block | EP4, EP18 |
| 10 — the words | EW1, EW2, CW1 (re-aimed), W2 (the new gap) |

### The principle-4 guard (both refusals, tested explicitly)

- **RF3 [principle 4].** A word whose json tag is an `lmdb:` reference keeps its entry, even though the entry is stamped `derive:`. The answer is `kept` with a reason. The entry is byte for byte as it was, no put and no remove reached the store, and no stamp is written on the node.
- **RF4 [principle 4].** An entry whose stamp does not start with `derive:` is kept, untouched, with no put and no remove. Two cases are tested: one stamped `manual-edit` (as `POST /api/tapestry-key/:key` writes a caller's `rebuiltFrom`), and one with no stamp at all.
- **RF6.** A derive that throws partway, and a put that fails, each answer `failed` with the old entry in place and nothing removed first.
- **RF9.** Without `fromGraph`, `deriveByKey` still prefers the stored entry (OPEN.md row 139 is left as it is).

### Shapes the plan pins where the ADR leaves names open

- **`sectionEdit`'s form** is `{ renamable, sentence, nameLine }`. `renamable` matches `editInputs`' own input. A sentence may be a string or parts (the key "in mono"); the tests read its text with `**` and backticks taken out.
- **`editRows`' rows** are formFields-like `{ field, input, required, … }`. `input` is null for a read-only row. The slug row has no input.
- **`editFieldsOf`'s `opening`** is describe-section's `section`, the raw graph values. Each value is compared as JSON after `fieldsOf`'s normalizing, so 31.50 equals 31.5.
- **The page's class hooks:**
  - `.explorer-fields-head` is the card's head, with the h2 "Fields" and CH3.
  - `.explorer-fields-why` holds CH250, CH251 and CH258.
  - The edit is `form.explorer-edit-form`, with `.explorer-edit-head` (an h2 with `.h4`), `table.explorer-field-list.explorer-edit-table` and `.explorer-edit-foot`.
  - CH3 is an `.explorer-text-control`.
- **`WORDS.CH44oneEdit`** is the id for CH44's one-field edit form. It is quoted from CH44's "Fill slots" cell, first string. W2 takes it as a gap, as it takes CH44one.
- **`usePanels().renames`** is a Map-like `get(tapestryKey)`.

## Edge cases

- [x] The refresh stand-in throws → update-node still answers 200 updated, and the graph holds the change (RW5); create-element still answers created (RW9).
- [x] A refused write never refreshes (WA3, RW4, RW9, RW10).
- [x] A vanished node retried once runs the hook once (WA5).
- [x] An `unchanged` update refreshes (WA2, RW4).
- [x] No deriver takes the node → `none`, and the store is not written (RF7, RW3).
- [x] describe-section on a missing node or concept → 404 `unknown-node` or `unknown-concept`; a missing input → 400 (DS5).
- [x] A stale stored entry is never what describe-section answers (DS4), and never what the form opens with (EP4).
- [x] The page's describe-section read fails → no control and no sentence (EP3).
- [x] Clearing a chooser, then saving, sends null (EL8; EP5 checks focus and words).
- [x] A name equal once cleaned is no rename (EL9).
- [x] A plain-text value in an enumerated field (X142) reads on the button (EP15).
- [x] CH258 goes after a later save that builds the word (EP10).
- [ ] Concurrent saves of one word (the operation's lock is update-node's, tested by its own suite).
- [ ] Concept Graph API unavailable: not used; every suite is stack-free.

## Re-aimed existing tests

| Test | File | Was | Now |
|---|---|---|---|
| UN6 | `test/operations/graph/update-node.test.js` (around line 311) | `stamped` answered `cacheOutOfDate: true` and a note with "cache rebuild" | With the harness's refresh stand-in answering `refreshed`: `cacheOutOfDate: false`, a note with "built again from the graph", and no "cache rebuild". The header's UN6 line says so. Fails now. |
| CW1 | `test/tapestry-explorer-change-lib.test.js` | `CH16: ONE('CH16')` | `CH16: words('CH16')`, both its forms. Fails now. |
| W2's gap list | `test/tapestry-explorer-lib.test.js` | the gaps were X119one, CH44one and CH39line | gains `CH44oneEdit` (quoted from CH44's "Fill slots" cell). Passes now, because WORDS lacks the key; it holds once WORDS has it. |

Also changed to keep existing suites working once the hook lands:

- **`test/helpers/graphOpsSuite.js`.** `runHarness` now preloads `test/helpers/refreshFromGraphStub.js` into every stack-free harness run. Without it, the real `refreshFromGraph` would meet the dead Neo4j endpoint, answer `failed`, and turn `cacheOutOfDate` true for every update in UN1 and its neighbours.
  - The stand-in answers `refreshed` by default. A spec's `refreshStub` (`{ outcome, byKey, throws, stateFile }`) changes that, and `refreshStub: 'real'` turns it off.
  - Each call is recorded in `runs.refreshFromGraph` with the node's json tags as the committed state file held them.
- **Not stubbed.** The `*-agent-through-cli` suites (they run the real CLI through `externalCliServer`) get the real refresh against dead endpoints. They assert nothing about the cache, so `failed` changes nothing they read.
- **`test/operations/graph/update-node-beside.test.js`** asserts no `cacheOutOfDate === true` and no "cache rebuild" today, so it needed no re-aim.

## Depends on story 15 ("Make a concept", branch `A12.6-make-a-concept`, not yet on staging)

EP11, EP13 and EP14 read the failure panel's sentence through ChangeFailure's `sentence`, which story 15 adds. They are marked `[story 15]` in their names. ADR 0020 Decision 8 says story 20 adds `sentence` with 15's name and shape if 15 has not landed, so they bind either way. EP18 checks that `sentence` exists on ChangeFailure for the same reason.

## Not covered, and why

- **Firmware's own form of an enumerated field.** This is AC2's "an enumerated field whose source is … firmware's form of one stays read-only". I verified at Test Design that describe-concept's `enumerates` comes only from the graph-enumerate link (`EN.enumeratedFieldsOf`). Firmware's form (a link into the JSON Schema node, read by `_enumerations.js`'s `schemaFieldsOf`) gives `enumerates: null`, so `editRows` would give a text input. The ADR says describe-section "should then name such fields" but decides no shape. **Flagged to the Architect**, not tested.
- **describe-section's step "one of firmware's set links".** No seed in the stack-free graphs holds a firmware set-link node. Seeding one needs story 119's seed-firmware fixture. update-node's side is held by `writes-refuse-set-links.test.js` WR2, and the order is pinned by DS9's parity on every other step.
- **describe-section and the store.** The ADR says the read "reads the graph, never the store". update-node, however, reads an `lmdb:` json tag's entry to judge `unreadable-json` (DS9's `phantom` case). Parity therefore needs describe-section to read that one entry too. **Flagged to the Architect.** The parity test holds the code equal, whatever the read does inside.
- **Light, Dark and 760 px by eye.** This is the Implementer's comparison (ADR Decision 9). EP18 pins the CSS values, the narrow rule and the tokens-only rule instead.
- **The kind line after a rename.** For an element, the kind line names its concepts, not the word, so a rename does not change it. The title, trail and list panel are tested (EP9).
- **The list panel's rows themselves.** EP9 reads `usePanels().renames` through a probe inside the real PanelsProvider, not ListPanel's rendering. ListPanel's use of `renames` is pinned in EP18.
- **`useReadOne`'s `again` keeping the old value.** This is tested by what the page shows: no skeleton rows in the card while its second read is held (EP8). The option's name is pinned in EP18.

## Test infrastructure

- Test framework: the Node built-in runner (`npm test`, entry `test/test.js`). A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
  - The operations suites are found by `test/operations.test.js`.
  - The two Explorer suites are registered in `test/registry.js`.
- Concept Graph API: not used.
  - A stack answered on `localhost:7778` at Test Design, but it runs another checkout's code, so no live suite was run against it.
  - No suite of this story needs the stack.
- Firmware state: none. No concept definition changes, so no firmware reinstall is needed.
- Fixtures:
  - **write-path-after-commit.** A fixture catalog with `graph link-after`, written under a temp dir, plus three declarations the loader must leave out.
  - **refresh-from-graph.**
    - `updateNodeGraph.js`'s seed.
    - The child `test/helpers/refreshFromGraphChild.js`: cypherEngine, an in-memory store logging get, put and remove, and the neo4j-driver stub.
    - Stale entries stamped `derive:ListItem`, `manual-edit` and unstamped.
    - `ace` given `tapestryOwnSections`.
  - **refresh-after-write.** `updateNodeGraph.js` with `addSeedList`, `createElementGraph.js`, `membershipGraph.js`, and the stub's `byKey` and `throws`.
  - **describe-section.**
    - `membershipGraph.js`, with drifter given an owner's beagle section kept beside.
    - A stale entry for rover in the run's temp LMDB (`deleteNodeGraph.storeEntries`).
    - 35 node-and-concept pairs, all read before any write, then a field change (`editProbe`, with tolerate) and a rename (a unique name) for each.
  - **the page.** The delete-node page harness, plus a TrailContext whose `here` records reports, and an optional PanelsProvider with a probe. The fake graph keeps the graph's copy and the stored copy apart.

## How to run

```
npm test
```

One suite at a time:

```
node test/operations/write-path-after-commit.test.js
node test/operations/graph/refresh-from-graph.test.js
node test/operations/graph/refresh-after-write.test.js
node test/operations/graph/describe-section.test.js
node test/tapestry-explorer-edit-word-lib.test.js
node test/tapestry-explorer-edit-word.test.js
```

## CSS the page suite pins (EP18), by drawing line

| Rule | Source |
|---|---|
| `.explorer-fields-head`: padding `var(--space-2) var(--space-2) var(--space-2) var(--space-4)`, flex, centred, space-between | `EditWord.dc.html:95` |
| `.explorer-fields-why`: margin 0, padding `0 var(--space-4) var(--space-3)` | `EditWord.dc.html:100–101` |
| `.explorer-edit-head`: padding `var(--space-4)`, column, gap `var(--space-2)` | `EditWord.dc.html:117` |
| the edit's inputs: width 100 %, min-height 44 px (or `--control-h`), padding `0 var(--space-3)`, 1 px solid `hsl(var(--muted-foreground))`, `--radius-md`, `hsl(var(--card))` | `EditWord.dc.html:22` (`.inp`; `EditFields.dc.html:20`) |
| an input with `aria-invalid="true"`: 2 px solid `hsl(var(--foreground))` | `EditWord.dc.html:23` |
| the text area: padding `var(--space-2) var(--space-3)` | `EditWord.dc.html:148` |
| the pair: flex, wrap, centred, gap `var(--space-2)` | `EditWord.dc.html:30` |
| a line under an input: margin `var(--space-1) 0 0` | `EditWord.dc.html:31` |
| `.explorer-edit-foot`: padding `var(--space-2) var(--space-4) var(--space-4)`, border-top 1 px solid `hsl(var(--border))` | `EditWord.dc.html:180` (`EditFields.dc.html:88`) |
| `.explorer-fields .explorer-failure`: margin `0 var(--space-4) var(--space-4)` | `EditWord.dc.html:123, 129`; `FieldProblems.dc.html:64` |
| `.explorer-edit-table` cells: `white-space: normal` | ADR Decision 9 |
| `@media (max-width: 1023px)`: the pair in a column, stretched | `EditWord.dc.html:40–45` |
| the block: tokens only, no motion, no rule on story 15's four classes | ADR Decision 9; guide decision 38 |

## Changed during implementation

On 2026-12-15, after the build (d93598f8f, on top of the staging merge 27dacbb69), the Implementer reported four test-side faults and left the tests alone. The Tester judged each against ADR 0020 and the story. All four were in the tests, so all four were fixed in the tests, and the code is unchanged. Each fix keeps its test's intent, and none weakens an assertion.

1. **`test/tapestry-explorer-delete-node.test.js`, every page test but DN12.**
   - What failed: since story 20, an owner's word page reads `graph describe-section` (ADR 0020 Decision 4; EP1 holds it). This suite's fake server had no answer for it, so the fetch threw "the test's fetch serves no address".
   - The fix: the fake now answers that read. A missing node gets 404 unknown-node, as the server does. Every other word gets `fields: 'no-section'`, with `whose: 'own'`, `keptIn: 'json-tag'` and `rename: 'yes'`.
   - Why no-section: it is the honest answer for this fake, whose fields read gives every word `sections: {}`. It shows no edit control and no reason line, so the delete's title row and card read as before.
   - Rejected: the Implementer proposed not-own-node. That answer would put CH250's line ("… made Rover …") in the Fields card, and it contradicts the fake's own words, which are the instance's own.
   - The new route is listed in the suite's header.
2. **`test/tapestry-explorer-wiring.test.js` S4.** `/api/tapestry/graph/describe-section` and `/api/tapestry/graph/update-node` join the addresses an Explorer file may name (ADR 0020 Decisions 3, 4 and 6), as create-concept did for story 15. The write still goes through `useChange.js` alone, and the rule that only `useChange.js` names a method other than GET is unchanged.
3. **`test/operations/graph/add-to-concept.test.js` AT16.**
   - What it checks: apply's own `cacheOutOfDate` for a node the derive step had cached (add-to-concept's Decision 13).
   - Why it failed: since owner decision 5, add-to-concept refreshes after the commit. With the refresh stand-in at its default, `refreshed`, ADR 0020 Decision 1's table answers false, and RW10 holds that table.
   - The fix: the suite's main run now has the stand-in answer `none` ("no deriver for its labels") for the stamped node alone. Per the table, none leaves apply's value as the answer, so AT16 again sees apply's `true`. Its message and the header line say so.
   - Nothing else in the main run is affected. The refreshed and kept cases stay RW10's.
4. **`test/operations/graph/refresh-after-write.test.js` RW4.**
   - What was wrong: RW4 expected invalid-fields to be refused with 422. Neither ADR 0020 nor the story names that status. The rule element-fits-schema declares invalid-fields as 400, and update-node's UN20 pins 400.
   - The fix: RW4 now expects 400. What RW4 is about, that a refusal never refreshes, is unchanged.
   - The same slip was in `test/tapestry-explorer-edit-word.test.js`, whose fake answered invalid-fields with 422 in three places. Those are now 400, so the fake answers as the server does. That suite passed either way, because the page decides by the refusal's code, not its status.

None of the four touched `src/` or `ui/src`. Results after them, on 2026-12-15, over d93598f8f:

| Suite | Result |
|---|---|
| all 66 `test/tapestry-explorer-*.test.js` | exit 0 each (delete-node 15/15, wiring 11/11, edit-word 18/18, edit-word-lib 11/11, change-lib 44/44) |
| write-path-after-commit | 8/8 |
| refresh-from-graph | 10/10 |
| refresh-after-write | 10/10 |
| describe-section | 9/9 |
| update-node | 47/47 |
| add-to-concept | 60/60 |
| create-element | 44/44 |
| `bash scripts/harness-lint.sh` | clean (0 violations) |

After the merge of staging (b4349000e, which brought in move-an-element) and the renumber of this story to 20 and its ADR to 0020 (8278ea9b6), a writer's word page sends two reads that each page suite's fake server must serve: describe-section (this story) and list-element-moves (move-an-element, story 10, ADR tapestry-explorer-change/0010). Each fake refused the read it did not know. One stand-in answer was added to each, as the operations answer for that suite's fixture, and no assertion changed:

5. **`test/tapestry-explorer-edit-word.test.js`, 16 of 18 failing on "GET list-element-moves" not served.**
   - The fake now answers `list-element-moves` with each of the word's concepts and one row each: from its superset, `refused` null, `author` null, and `to` empty.
   - Why that answer: every concept in this fixture holds one set, its superset, and each word sits in it directly. The operation lists such a set, and it has nowhere to go.
   - With an empty `to`, `moveControls` draws no move control whatever the row's refusal is. So the stand-in does not model move-element's from-refusals, and none of the edit's controls or texts change.
   - An unknown node gets 404 unknown-node, as the other reads do.
6. **`test/tapestry-explorer-move-element.test.js` (move-an-element's suite), 11 of 12 failing on "GET describe-section" not served.**
   - The fake now answers `describe-section` for Rover.
   - For dog and pet it answers `no-section`, because the fake's fields read gives Rover `sections: {}`.
   - For word it answers `reserved-key`, in fields and rename, as the operation's check order does.
   - Any other concept gets 404 unknown-concept, and any other node 404 unknown-node.
   - So the page draws no "Edit Rover's fields" control and no reason line in its place, and the move card reads as before.
   - The delete-node suite already serves both reads. Its list-element-moves answer, `concepts: []`, was written with the merge, and draws no control either. It is left as it is.

**The renumber.** In this story's test files, every remaining "#10" or "0010" means move-an-element, or the security-auth epic's own ADR 0010. Every edit-a-word reference reads #20 or 0020. The story, plan and ADR paths those files name all exist.

Neither change touched `src/` or `ui/src`. Results after them, on 2026-12-15, over 8278ea9b6:

| Suite | Result |
|---|---|
| all 68 `test/tapestry-explorer-*.test.js` | exit 0 each (edit-word 18/18, move-element 12/12, delete-node 15/15, wiring 11/11, edit-word-lib 11/11) |
| describe-section | 9/9 |
| list-element-moves | 7/7 |
| `bash scripts/harness-lint.sh` | clean (0 violations) |

## Verification

The new tests fail with the current code. Confirmed on 2026-12-15 at commit `4e734edee` (branch `A12.8-edit-a-word`), the tests uncommitted in the working tree:

New suites (each fails at the piece that is not built yet, never at a load or an import). Lines copied from the runs on 2026-12-15, cut at about 230 characters:

```
operations: the write path runs work after the commit: 2 passed, 6 failed, 0 skipped
  FAIL  WA1 (ADR tapestry-explorer-change/0020 Decision 1): applyWrite runs the declaration's afterCommit once after the commit; it ran 0 time(s) for the first add (all runs: [])
  FAIL  WA4: the hook ran once before it threw; got []
  FAIL  WA7 (... "afterCommit, when given, must be a function, and only a declaration with apply may have one"): graph/after-not-a-function.js is left out with a problem naming afterCommit
  PASS  WA3 (a refusal never runs the hook), PASS WA8 (writeStep never runs it)

operations: refreshFromGraph ...: 0 passed, 10 failed, 0 skipped
  FAIL  RF1: src/lib/tapestry-derive.js exports no refreshFromGraph (ADR tapestry-explorer-change/0020 Decision 2)   [RF1-RF8 alike]
  FAIL  RF9 (... "deriveWord's getExistingWordJson(node, { fromGraph }) skips its first branch, the store"): with the flag the beagle section is the json tag's, "Ghosty, a beagle"; got {"name":"Ghos...
  FAIL  RF10 (... "exported beside deriveByKey"); the exports: "module.exports = {\n  registerDeriver,\n  pickDeriver,\n  deriveNode,\n  deriveByKey,\n  deriveAll,\n  registeredLabels,\n};"

operations: a word's stored Tapestry JSON brought in line after update-node, create-element and add-to-concept: 1 passed, 9 failed, 0 skipped
  FAIL  RW1 (ADR tapestry-explorer-change/0020 Decision 1): update-node's afterCommit calls refreshFromGraph(node) after the commit; no call for rover (all calls: [])
  FAIL  RW7 (... Decision 8: "update-node's name-in-use throw adds concepts: [c] ..."): concepts is [beagle's key d969d246-6f30-467c-a2f1-4e495d51a...]; got undefined
  FAIL  RW8 (... "after the write the derive step builds the node's stored Tapestry JSON again from the graph"): update-node's description says so, with no cache rebuild to come; got [" no...
  FAIL  RW9 (... owner decision 5): one refresh for the new element; got 0 (all: [])
  FAIL  RW10 (... owner decision 5): one refresh for the added node; got 0 (all: [])
  PASS  RW5 (a refresh that throws still answers 200 updated)

operations: graph describe-section ...: 0 passed, 9 failed, 0 skipped
  FAIL  DS1 d-rover: graph describe-section answers 200 (ADR tapestry-explorer-change/0020 Decision 3); got 404 "<!DOCTYPE html>...<pre>Cannot GET /api/tapestry/graph/des...   [DS1-DS7 alike]
  FAIL  DS8 (... Decision 3): the catalog lists graph describe-section; got 77 operations, none of them it
  FAIL  DS9 (... "The order is update-node's, and the parity suite holds it"): 0 of 35 compared; 35 differ:
          rover: no describe answer (404 undefined); update-node gave fields yes, rename yes
          ace-pet: no describe answer (404 undefined); update-node gave fields not-its-concept, rename not-own-node
          placeholder: no describe answer (404 undefined); update-node gave fields not-an-element, rename placeholder-node

tapestry-explorer-change #20, the edit's rules and words: 0 passed, 11 failed
  FAIL  EL1: explorerChange.js exports no function sectionEdit (ADR tapestry-explorer-change/0020, Implementation notes, "Shared rules")   [EL1-EL9 alike, one function each]
  FAIL  EW1 (... Decision 10): WORDS has no CH3; WORDS has no CH21; WORDS has no CH22; WORDS has no CH33; WORDS has no CH46; WORDS has no CH49; WORDS has no CH51; WORDS has no CH250; ...
  FAIL  EW2 (... Decision 10): WORDS.CH16 is ["· required", "required"], FieldInput moving to CH16[0]; got "· required"

tapestry-explorer-change #20, edit a word's fields on its page: 1 passed, 17 failed
  FAIL  EP1 (owner): the Fields card shows "Edit Rover's fields" (CH3) once describe-section answers fields yes
  PASS  EP2: any other reader sees no control, not even a disabled one, and the page sends no describe-section read
  FAIL  EP3 (another author's word, its dog section the letter's alone): the card says why: "9a410c3d… made Ace and published the section dog in Ace's JSON. Only 9a410c3d… can change the fields in the section dog."
  FAIL  EP4: the Fields card holds "Edit Rover's fields" (CH3); the card reads "FieldsslugrovernameRoverdescriptionA golden retriever who lives on the farm.breedgolden retriever..."   [EP4-EP17 alike]
  FAIL  EP18 (ADR tapestry-explorer-change/0020 Decision 9; EditWord.dc.html's CSS): no rule for .explorer-fields-head (EditWord.dc.html:95); no rule for .explorer-fields-why (EditWord.dc.html:100); ...
```

Re-aimed tests:

```
operations: graph update-node: 46 passed, 1 failed, 0 skipped
  FAIL  UN6: a node the derive step cached, refreshed after the save: its stored copy is in line, and the note says it was built again from the graph, with no "until cache rebuild" (ADR tapestry-explorer-change/0020 Decision 1); got {"outcome":"updated", ... "cacheOutOfDate":true, ... "until cache rebuild (to come)."}
tapestry-explorer-change #4, the rules every change shares: 31 passed, 1 failed
  FAIL  CW1 (ADR tapestry-explorer-change/0004 Decision 10): WORDS.CH16 is "· required", want ["· required","required"] (words file line 600)
tapestry-explorer-lib W2: passes; the new gap CH44oneEdit is bound once WORDS has the key
```

Existing suites that must still pass, run on 2026-12-15 with the refresh stand-in preloaded:

| Suite | Result |
|---|---|
| every `test/tapestry-explorer-*.test.js` but the two new ones and the re-aimed change-lib (graph-picker-lib 4/4 and graph-picker 3/3 included) | all pass |
| `update-node` (but UN6), `update-node-beside` 27/27, `update-node-shared` 13/13, `update-node-agent-through-cli` 1/1 | pass |
| `create-element` 44/44, `add-to-concept` 60/60, `add-to-concept-tolerate` 19/19, `memberships-shared` 27/27 | pass |
| `write-path` 13/13, `element-schemas` 16/16, `writes-refuse-set-links` 8/8 | pass |
| `lifecycle/seed-firmware-record` 9/9, `lifecycle/cache-counts` 7/7, `tapestry-key-put-await` (exit 0) | pass |

`bash scripts/harness-lint.sh`: clean (0 violations).
