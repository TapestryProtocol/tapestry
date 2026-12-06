# Test Plan: Story 2 — fill in a tolerated item's fields later, the owner's section kept beside another author's item included

**Story:** `engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0002-update-node-edits-sections-kept-beside.md`
**Date:** 2026-12-05

## Coverage map

The new tests are in `test/operations/graph/update-node-beside.test.js`, a stack-free suite that `test/operations.test.js` finds under `test/operations/`, so it needs no line in `test/registry.js`.

| Criterion | Test | Level |
|---|---|---|
| AC1 | UB1: Dutch, kept beside OTHER's letter, given its description: updated in the owner's section; beagle, rabbit breed's stand-in, now judges it fitting; `node.own` false, `letterOutOfDate` false | integration (fake graph) |
| AC1 | UB2: Dutch's letter as the graph records it is unchanged: the node's name, id and address, its tags and its json tag; nothing is signed; the note names `tapestryOwnSections` | integration |
| AC1 | UB3: every kind kept beside changes in the owner's section only: a person node, a placeholder, firmware's own element, another author's node in two concepts. Each one's own JSON and tags are unchanged, and no other section is added or taken out | integration |
| AC1 | UB4: a node in several concepts changes only the section named; the owner's section replaces the letter's of that key whole, and the letter's stays as it was (peerTwoOwn, through the command) | integration (CLI) |
| AC2 | UB5: a partial fix kept beside, without `tolerate`, is refused `invalid-fields`, naming what is still wrong, and ends with the way on: `tolerate` saves it anyway | integration |
| AC2 | UB6: the same with `tolerate`: saved; `tolerated` lists what is still wrong, its item naming the concept; the verdict says it still doesn't fit; no tolerated word ends "Nothing changed." | integration |
| AC2 | UB7: one of the instance's own nodes alike: Command Beagle's partial fix is refused naming `tolerate`, then saved in its json tag with it | integration |
| AC2 | UB8: rule 10 (`enumerated-value-allowed`): a value an enumerated field doesn't allow is refused naming `tolerate`, and saved with it, listed under that rule and naming bot | integration |
| AC2 | UB9: `tolerate` on a change that leaves the node fitting saves it as today, and `tolerated` is `[]` | integration |
| AC2 | UB10: `tolerate` lets nothing else through: a rename of a node kept beside, a section the letter holds, a concept with no schema, a name in `fields`, `tolerate` that isn't a boolean; `tolerate: false` is refused as no `tolerate` | integration |
| AC2 | UB11: without `tolerate`, a refusal that also names a concept with no schema doesn't name `tolerate`, which wouldn't save it (Decision 6). A guard: it passes today too | integration |
| AC3 | UB12: a new name for a node kept beside is refused by its kind (`not-own-node`, `person-node`, `placeholder-node`, `firmware-node`), `input: 'node'`, saying the name is its author's and that update-node changes the owner's own section kept beside it | integration |
| AC3 | UB13: a section the author's letter holds (Peer Item's beagle section), or firmware's file holds (number's `jsonDataType` section), stays theirs: refused by kind, naming the section | integration |
| AC3 | UB14: a node kept beside with the section in neither place is `no-section`, pointing to graph add-to-concept; a concept header kept beside is still `made-elsewhere` | integration |
| AC2, AC3 | UB15: the refusal run changed nothing and recorded nothing: the graph is compared whole, and no change entry was added. A guard: it passes today too | integration |
| AC3 | UB16: one of the instance's own nodes, without `tolerate`, answers as today: today's fields plus `tolerated: []`, `own` true, its letter out of date, and its `field-changed` with no `property` | integration |
| AC3 | UB17: the same call again, with `tolerate` or without, is `unchanged` and records nothing; the same name given again is no rename; the run records one entry per call that changed something | integration |
| AC4 | UB18: the entry: Dutch's `field-changed`, `{ node, concept, field: 'description', was: null, now, property: 'tapestryOwnSections' }`; the partial fix's `field-changed` and its `misfit-tolerated`, with the answer's problems | integration |
| AC4 | UB19: `graph history` finds Dutch's fix by Dutch and by beagle, and the tolerated fix by gadget and by the node, with its `misfit-tolerated` change | integration |
| AC4 | UB20: after the letter is imported again, and a newer version of it, the node is still in the concept and the owner's section holds the fix | integration (import, cypher engine) |
| AC4 | UB21: the node's JSON as readers get it, the letter with the owner's sections laid over it, holds Dutch's description; the derive step reads it the same way | integration |
| AC5 | UB22: the command takes `--tolerate true` with no sign-in, answers as the route does, its entry is the command's (`local`); nothing is signed | integration (CLI) |
| AC5 | UB23: the listing: `tolerate`, a boolean, `false` by default, not required; `repeatKey` unchanged; the kind refusals and the rules' codes. The summary, description and `/docs` say what it changes beside a node, what stays the author's, and `tolerate`, naming the rules by name and never "rule 10" | integration |
| AC1, AC4 | UB24: every answer validates against the declared result. `tolerated` is required. Its item `{ rule, code, concept, message, problems }` is `_schemas.js`'s `TOLERATED_ITEM` for both operations. The published change's `property` names `tapestryOwnSections`. add-to-concept's own tolerated items name their concept | unit (schema) |
| AC5 | UB25: the rulebook's rules 7 and 10 say in one sentence that update-node with `tolerate` saves a misfit, and cite this ADR; BIBLE §10's *Tolerated misfits* bullet names `graph update-node --tolerate`; the catalog's update-node row gives `tolerate`, the sections kept beside, `not-own-node` and this ADR | doc check |
| AC5 | UB26: ledger row `2026-11-18-update-node-refuses-owner-sections-beside` is DONE, its Done line naming this story | doc check |
| AC2 | UB27: `_schemas.js` exports `TOLERABLE` (frozen), `toleratedOf` (story 1's words, plus the finding's concept) and `tolerateFindings`; add-to-concept no longer defines its own (Decision 8) | unit |
| AC5 | AT58 and AT61, re-aimed (below): add-to-concept's description says update-node changes the owner's own section of a node kept beside, and no longer gives a removal and an add | integration |

**AC5's live check** (an admin agent with its own key, through the external CLI, gives Dutch its description) isn't automated, as story 1's wasn't. It runs at Review on a scratch stack (`scripts/scratch-stack.sh`):

- add another author's item that lacks a required field with `--tolerate true`;
- give it the field with `graph update-node`;
- read the entry back through `graph history --node <item>`.

If no scratch stack boots, as on 2026-12-05, it joins ledger row `2026-12-06-dlist-1-live-check-not-run`, and the Reviewer's probe through the external CLI stands in, as it did for story 1.

## Edge cases

- [x] **A partial fix, both kinds of node** (UB5–UB7). Gadget's section with a size missing and a color it doesn't allow: the fix gives the size, the color stays wrong.
- [x] **A refusal joining a finding `tolerate` never lets through** (UB10, UB11). Scrolled's rename changes both its gadget section and its scroll section, and scroll has no schema: without `tolerate` the refusal doesn't name it; with it, `no-schema`.
- [x] **The section in the owner's sections, in the letter only, or in neither** (UB1, UB13, UB14): the three cases of Decision 2, item 2.
- [x] **The owner's section and the letter's, both for one key** (UB4): peerTwoOwn's pet section.
- [x] **A node with no json tag** (UB3): the person node reads as `{}` with its owner's sections.
- [x] **The same name given again** (UB17): no rename, so no refusal for a node kept beside.
- [x] **`tolerate: false`, given explicitly** (UB10), behaves as leaving it out.
- [x] **A newer version of the letter** (UB20), not only the same letter again.
- [x] **Nothing is signed** (UB2, UB22, through the harness's spy).
- [ ] **Concurrent calls:** not new. A call on a node kept beside takes update-node's locks in today's order, the node's then its concepts' headers', as add-to-concept's do. No test here.
- [ ] **Concept Graph API unavailable:** not applicable. The suites run over fake graphs, with no stack.

## Existing suites

**Re-aimed in this phase**, in a `test:` commit of their own before the new suite's (ADR Consequences):

- `test/operations/graph/add-to-concept.test.js`
  - **AT58** asked for a sentence giving a removal and then an add as the way for a node kept beside, and for one saying update-node refuses it. It now asks that:
    - a sentence says graph update-node changes the owner's own section of a node kept beside;
    - no sentence on a node kept beside gives a removal and an add;
    - none says update-node refuses such a node.
  - **AT61** asked that a removal and then an add change the owner's own section. It now asks the same of graph update-node. Its other two checks are kept: the section the author's letter holds stays theirs, and the sentence is for every node kept beside.
- `test/operations/graph/add-to-concept-tolerate.test.js` **TT18**: a tolerated item's `required` is now `{ rule, code, concept, message, problems }` (Decision 8).
- `test/graph-rules-builder.test.js` **GB3**: rules 7 and 10's Source gains ADR dlist-watchlist/0002 (Decision 11).

**Unchanged, and must stay green once the feature lands.** Decision 2's messages keep the words these pin:

- `test/operations/graph/update-node.test.js`:
  - UN23: another author's node, `other` and `admin-letter`, whose section the letter holds, and `drifter`'s rename. Each is `not-own-node`, `input: 'node'`, naming the author, the address, the letter or the recorded author, and copy-node (A10.24).
  - UN25: firmware's rover, whose `dog` section its file holds. It is `firmware-node`, naming the file and seed-firmware.
  - The listing's refusal codes and statuses.
- `test/operations/graph/update-node-shared.test.js` SN13: a person node's and a placeholder's rename, `person-node` and `placeholder-node`, `input: 'node'`.
- `test/operations/graph/memberships-shared.test.js` MS15: `not-an-element` and `no-section` for the instance's own nodes.
- `test/operations/graph/update-node-agent-through-cli.test.js`, `header-as-element.test.js`, `change-entry-fields.test.js`.
- The rest of `add-to-concept-tolerate.test.js`, now that its pieces come from `_schemas.js`.
- The rulebook and firmware-sync suites, once `node src/firmware/graph-rules.js` has regenerated the graph-rule element files.

## Test infrastructure

- **Test framework:** Node's built-in runner, through `test/helpers/graphOpsSuite.js` (`makeSuite`, `runHarness`), as every graph operation's suite does.
- **Concept Graph API:** not used. The suite is stack-free by design, as story 1's is.
- **Firmware state:** none. The fake graphs are seeded per run.
- **Fixtures:**
  - `test/helpers/membershipGraph.js`'s seed, with two of OTHER's letters added by the suite:
    - Dutch, `{ "name": "Dutch" }`, in no concept, tapestryKey `…0000000000f1`, as story 1's suite has it;
    - Lop, `{ "name": "Lop" }`, in beagle by its letter's own z tag, tapestryKey `…0000000000e1`.
  - SETUP, one run of add-to-concept calls every later run copies:
    - Dutch into beagle, tolerated;
    - the placeholder and firmware's json-data-type header into pet;
    - peerLucky, Command Beagle and scrolled into gadget, tolerated.
  - `test/helpers/enumerationGraph.js`'s `prepareLinked`, for Grok Three, an element of bot whose project is enumerated.
  - `test/helpers/importFixtures.js`, for the re-import:
    - alice's letter Pip imported on the cypher engine;
    - added to dog and fixed through `readWith` on the graph fake;
    - then imported again, with a newer version.
  - beagle stands in for rabbit breed: create-concept's schema, with name, slug and description required.

## How to run

```bash
node test/operations/graph/update-node-beside.test.js
```

The re-aimed suites run the same way: `node test/operations/graph/add-to-concept.test.js`, `node test/operations/graph/add-to-concept-tolerate.test.js`, `node test/graph-rules-builder.test.js`.

The whole gate is `npm test`. Read its result with `npm run gate:status`, never from the exit code.

## Verification

Run on 2026-12-05 at `4ae7adc10` (the ADR's commit), with this phase's files uncommitted. Every failure is the feature not existing yet, not a broken fixture.

**`update-node-beside.test.js`:** 25 fail and 2 pass.

- **The two that pass are guards.** UB11 and UB15 hold today and must stay green: a refusal naming a concept with no schema names no `tolerate`, and the refusal run changes nothing.
- **A node kept beside is refused by its kind today:** UB1–UB3, UB5, UB12–UB14, UB17–UB21. For example:
  - UB1: `dutch-fix must answer 200 …; got 409 … "Dutch" (39999:eeee…:dutch-0a1b2c3d) came from an event …`, the `not-own-node` refusal;
  - UB3: the person node's `person-node` refusal;
  - UB20: Pip's `not-own-node` refusal after the import.
  - UB12–UB14 get the refusal, but not the new words: the name is the author's, the section the letter holds, `no-section` pointing to add-to-concept.
- **`tolerate` isn't an input yet:** UB6, UB9, UB10, `… got 400 'tolerate' is not an input of graph update-node. Its inputs: node, name, description, fields, concept.` UB4 and UB22, the command's calls, exit 1 for the same reason.
- **The refusals don't name the way on yet:** UB7 (`invalid-fields`, gadget.color) and UB8 (`value-not-allowed`, bot.project) are refused, but without the sentence that `tolerate` saves the change.
- **The answer has no `tolerated`:** UB16, `today's fields, and tolerated …; got ["cacheOutOfDate","change",…,"skipped"]`; UB24, `the declared result requires tolerated`.
- **The listing has no `tolerate`:** UB23.
- **The docs aren't written yet:** UB25, `the rulebook's 7. element-fits-schema says update-node with tolerate saves a misfit … it doesn't yet`.
- **The ledger row is still open:** UB26, `got "**Status:** OPEN"`.
- **The shared pieces aren't in `_schemas.js` yet:** UB27, `_schemas.js exports TOLERABLE, frozen; got undefined`.

**The re-aimed suites**, each failing only on the re-aimed test:

- `graph-rules-builder.test.js`: 25 pass, 1 fails. GB3: rules 7 and 10's Source doesn't name ADR dlist-watchlist/0002 yet.
- `add-to-concept-tolerate.test.js`: 18 pass, 1 fails. TT18: the tolerated item's `required` lacks `concept`.
- `add-to-concept.test.js`: 58 pass, 2 fail. AT58 and AT61: the description still gives a removal and then an add as the way for a node kept beside.
