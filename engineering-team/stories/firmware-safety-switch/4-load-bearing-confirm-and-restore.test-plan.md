# Test Plan: Story 4 — The load-bearing confirm and "Restore firmware's version" in the Explorer

**Story:** `engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`
**ADR:** `engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md`
**Design:** the design guide's subsection "Firmware safety, and firmware's own items (A12.15)", with story 4's addition (decisions 72 to 76); words CH341 to CH358
**Date:** 2026-12-21

Every suite here is stack-free. None runs a seed-firmware against the agent-memory instance. The operations suites use the operations harness's test graphs, as story 1's suites do.

**New suites.**
- `test/operations/lifecycle/firmware-edits-read.test.js`: the new read `lifecycle firmware-edits`, and a membership moved back. `test/operations.test.js` finds and runs it.
- `test/operations/lifecycle/seed-firmware-take-relationships.test.js`: seed-firmware's new input `takeRelationships`. Found the same way.
- `test/tapestry-explorer-firmware-restore-lib.test.js`: the new helpers in `src/lib/explorerChange.js`, and CH342 to CH358 in `src/lib/explorerWords.js`. Unit tests. Registered in `test/registry.js`.
- `test/tapestry-explorer-restore-firmware.test.js`: "Restore firmware's version…" on a word's page, rendered in Node, with the harness of `tapestry-explorer-delete-node.test.js`. Component tests. Registered in `test/registry.js`.

**New cases in existing suites, with today's assertions re-aimed.**
- `test/operations/graph/firmware-safety-locks.test.js`: L12, `loadBearing` and `fields`.
- `test/tapestry-explorer-delete-node.test.js`, `test/tapestry-explorer-rename-delete-concept.test.js` and `test/tapestry-explorer-sets-change.test.js`: the load-bearing delete card. Their dry runs now carry `acceptBreaking: true`.
- `test/tapestry-explorer-edit-word.test.js`: the load-bearing edit card.
- `test/tapestry-explorer-move-element.test.js`: "Move it back".
- `test/tapestry-explorer-firmware-safety-lib.test.js`: FB6 and FW1.
- `test/tapestry-explorer-wiring.test.js`: S4 allows the two lifecycle addresses.
- `test/operations/lifecycle/seed-firmware.test.js`: **SF1, re-aimed** (found in Implementation): seed-firmware's inputs are version, take, takeAll and takeRelationships.
- **Every page suite whose fake opens one of the owner's own words** gains an `edits` kind answering the edits read empty: `{ count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 }`. Each fake rejects an address it doesn't serve, so once a word's page sends the read (Amendment 1, item 2), these suites would fail on it. No case asserts on that answer. The restore agent found the gap (delete-node, edit-word, place-node and relationships-change open the owner's words by default), and every suite that renders a word's page as the owner takes it.

## ADR 0004 Amendment 1 (ratified at the test gate, 2026-12-21: "Approve the tests")

The tests need three facts the ADR left unsaid, and one correction to its context. The plan fixes them, and the ADR takes them as Amendment 1 when the owner approves the plan.

1. **A relationship item's `from` carries its concept.** A relationship item in `lifecycle firmware-edits`' answer carries `concept` on its `from` end: `{ tapestryKey, name }`, the concept whose class thread holds `from` as one of its sets (or as its superset), or `null`. It is never the concept `set`, which holds every set as an element.
   - Why: the Explorer tells a moved membership from a taken-out one by whether the word is still in that concept (ADR § 5c). Only the server knows which concept a set belongs to.
2. **The page asks for any word of its own, not only firmware's.** A word's page sends the read for the owner on any word whose head reads `node.own === true`. Firmware's nodes are among those.
   - Why: the page's head can't tell firmware's nodes from the instance's own. An instance's own word answers with nothing listed, so it shows no control. The cost stays the owner's alone.
   - Pages outside every concept (`describe-non-word`) get no control and send no read. That is the ADR's § D5 boundary, a word's page only.
3. **What the restore sends.**
   - `take` is always `[<the node's tapestryKey>]`, even when only a taken-out membership is listed (decision 74). Taking an unchanged firmware node changes nothing.
   - `takeRelationships` is sent only when there is a relationship to take, and is left out otherwise.
4. **A take-out leaves the node as it is.** The ADR's context says remove-from-concept takes the concept's section out of the element's JSON. For firmware's elements it doesn't: `keptIn` keeps their sections beside them, in `tapestryOwnSections`, so the stored JSON never changes. A take-out is listed as the membership alone (FR5), and decision 74 is the usual way it shows the restore. The operations Tester found this.

## Names this plan fixes

**Server.**
- **The refusal.** A load-bearing refusal's body is `{ code: 'load-bearing', input: 'acceptBreaking', loadBearing: <case>, … }`. update-node's also carries `fields`.
- **The cases:**
  - `'concept'` (delete-concept of a kernel concept);
  - `'concept-slug'` (update-concept);
  - `'relationship-type'` (delete-node of one of the 14 types, and update-node);
  - `'fields-set'`;
  - `'relays-set'`.
- **`fields`** lists every one of `'slug'`, `'alias'` and `'category'` the save would change, in that order, whatever order the request gives them. The refusal's message names each.
- **The answer with `acceptBreaking: true`.** The `data` of delete-concept, delete-node and delete-set carries `loadBearing: <case>` when the delete is load-bearing and the outcome is `would-delete` or `deleted`. Otherwise the answer has no `loadBearing` key. Each of the three result schemas declares `loadBearing` as a string with the enum `['concept', 'relationship-type', 'fields-set', 'relays-set']`, not required.
- **`lifecycle firmware-edits`** (`src/operations/catalog/lifecycle/firmware-edits.js`):
  - `kind: 'read'`, `access: 'owner-only'`, so GET `/api/tapestry/lifecycle/firmware-edits`;
  - inputs `node` (a string: a tapestryKey or an address, optional) and `first` (an integer from 0 to 500, optional);
  - answer `data`: `{ count, nodes, relationships, first, more, wouldAdd }`.
- **With `node`:**
  - `first` holds that node's own item, if it is listed, then every relationship item whose `to.tapestryKey` is that node;
  - `count`, `nodes` and `relationships` count those;
  - `more` is 0;
  - a node firmware doesn't name, or no node at all, answers `count: 0`, not a refusal.
- **Item shapes.**
  - A node item: `{ kind: 'node', address, tapestryKey, name, differs, last }`.
  - A relationship item: `{ kind: 'relationship', type, from: { address, tapestryKey, name, concept }, to: { address, tapestryKey, name }, differs, last }`.
- **`wouldAdd`** is how many firmware nodes the same plan gives `added`: the nodes a seed-firmware run would put back. It is the same with or without `node`.
- **seed-firmware's `takeRelationships`:**
  - up to 500 of `{ type, from, to }`, with `type` as a relationship item gives it and `from` and `to` each a tapestryKey or an address;
  - a named kept relationship is brought in line;
  - a ref that names no relationship the firmware makes is refused `not-firmware`, with `input: 'takeRelationships'`, and nothing is written.

**`src/lib/explorerChange.js` exports nine new names:**

```
loadBearingBlock(loadBearing, { name, concept }, WORDS)
  → { lines: [runs, runs], button } | null
      lines[0]: CH342[0] with {name}, or CH342[1] with {concept} for 'concept'
      lines[1]: CH343[i]: 'concept' 0, 'relationship-type' 1, 'fields-set' 2, 'relays-set' 3
      button:   CH344 with {name}
      null for no case, or for one it doesn't know

loadBearingEdit(answer, { name, opening, sent }, WORDS)
  → { title, sentences: [runs…], confirm, keep, fields } | null
      the answer is useChange's: { kind: 'refused', code: 'load-bearing', fields, … }
      opening: the values the form opened with, by field
      sent:    the fields the save sent, by field
      one field:  title CH345[0] with {field}; confirm CH346
      several:    title CH354[0] with {fields}; confirm CH354[1]
      sentences:  CH345[1|2|3] for slug, alias, category, in that order, {old} and {new} as mono runs
      keep:       CH347
      null for any other answer, or one with no fields

firmwareEdits(edits, nodeKey, conceptKeys)
  → { node: item | null, relationships: [item…], moves: [item…] }
      edits:       the read's `data`
      relationships: those into nodeKey that the restore takes: differs 'properties', or 'missing' with a
                     from.concept not among conceptKeys (or null)
      moves:       those into nodeKey that are 'missing', with a from.concept among conceptKeys
      null edits gives { node: null, relationships: [], moves: [] }

restoreShown(role, view)  → true only for 'owner' with view.node or a relationship
restoreInputs(nodeKey, view)  → { take: [nodeKey] } plus takeRelationships: [{ type, from, to }] (tapestryKeys) when any
restoreCard(name, view, wouldAdd, WORDS)
  → { title, sentence, lines: [runs…], confirm: [CH351[0], CH351[1]], keep }
      lines: CH357 (one set: [0]; more: [1] with {count} and {sets}, joined "a, b and c"), then CH358 ([0] for 1, [1] for 2 or more)
restoreOutcome(answer)
  → { kind: 'restored' } | { kind: 'refused', code } | { kind: 'unreached' } | { kind: 'gate', status }
moveBacks(edits, nodeKey, concepts)
  → [{ concept, to: { tapestryKey, name }, from: { tapestryKey, name } | null }]
      concepts: list-node-concepts' concepts, each { tapestryKey, sets }
      from:     the one set or superset the concept's line holds the word directly in, or null when it holds two or more
moveBackLine(move, name, WORDS)
  → { sentence: runs, control: CH356[0] | null, label: CH356[1] | null }
```

`runs` is explorerChange's `fillRuns` form, `[{ text, bold, mono }]`. Titles, buttons, `keep` and `restoreCard`'s `sentence` are plain filled strings. **`answerOf`** (useChange's reading of an answer) keeps a refusal's `fields`, so `loadBearingEdit` reads it from what `useChange` gives. `deleteOutcome`, `conceptDeleteOutcome` and `setOutcome` keep `data` on a confirm, as they do today. The card reads `outcome.data.loadBearing` as it reads `outcome.data.firmware` for CH341.

**`src/lib/explorerWords.js`:** WORDS holds CH342 to CH358, each equal to the words file's row. A row of several strings is a list, in order.

**The pages.**
- **Who sends `acceptBreaking: true`.** The press's dry run (useConfirmDelete, SetsTable) and a word's check (useDeleteWord) send it on every dry run. A delete sends it only when its dry run's answer carried `loadBearing`.
- **The delete card's block.** Its root carries the class `explorer-load-bearing`. Each line is a `p`.
- **The load-bearing edit card.**
  - It stands in the form's panel place, with the class `explorer-load-bearing-edit` and no `role="alert"`.
  - Its title has `tabIndex={-1}` and takes focus. No red token or class.
  - "Change … anyway" sends the last body with `acceptBreaking: true`.
  - "Keep editing" closes the card and puts focus on the input of the first field the refusal names.
- **The restore control.** A `button type="button"` reading CH348, with `aria-expanded`, in the title row before "Delete {name}…".
- **The restore card.**
  - It stands under the title row. Its title is an `h2` with `tabIndex={-1}`, reading CH349, and takes focus.
  - The restore sends POST `/api/tapestry/lifecycle/seed-firmware` through `useChange`.
  - The edits read is GET `/api/tapestry/lifecycle/firmware-edits?node=<key>`, sent once the page read answers, for the owner and `node.own === true`.
- **The move back.**
  - CH355 is a `p` under the concept's line, before CH241 when that shows.
  - CH356 is a `button type="button"` with `aria-label` CH356[1] and `aria-expanded`. Pressing it opens the move card with firmware's set chosen.
  - WordConcepts takes the page's edits answer as a prop named `firmwareEdits`.

## Coverage map

| Criterion | Cases | File | Level |
|---|---|---|---|
| AC-1 A load-bearing delete asks first | L12a, L12c; RL2; DNL1, DNL2; RDL1, RDL2; SSL1, SSL2 | operations, lib, pages | integration, unit, component |
| AC-2 Confirming deletes | L12c; DNL3, DNL5; RDL3; SSL3 | operations, pages | integration, component |
| AC-3 A load-bearing edit asks first | L12a, L12b; RL3, RL4; EWL1, EWL4 | operations, lib, pages | integration, unit, component |
| AC-4 Confirming saves | EWL2, EWL3 | pages | component |
| AC-5 Only what the code relies on asks | L12d; RL5; DNL4; SSL4; EWL6 | operations, lib, pages | integration, unit, component |
| AC-6 Safety on, or a refusal after the confirm | L12e; EWL5; DNL6 | operations, pages | integration, component |
| AC-7 Where Restore shows (with decision 74) | FR2, FR3, FR5, FR8; RL6, RL7; RF1 to RF3, RF11, RF12 | operations, lib, pages | integration, unit, component |
| AC-8 It asks first | RL9; RF4, RF5 | lib, pages | unit, component |
| AC-9 Restored | FR10; RL8, RL10; RF6, RF7 | operations, lib, pages | integration, unit, component |
| AC-10 Refused | RL10; RF9 | lib, pages | unit, component |
| AC-11 A membership's way back (ADR § 5c, decisions 73 and 74) | FR4, FR5, FR9; TR1 to TR5; RL6, RL11, RL12; MB1 to MB7; RF7 | operations, lib, pages | integration, unit, component |
| AC-12 Words, keyboard and looks | RW1, RW2; FW1; focus in EWL1, EWL3, RF4, RF5, RF6, MB2; no red in DNL2, EWL1, RF4 | lib, pages | unit, component |

## `test/operations/graph/firmware-safety-locks.test.js`: L12

Over SEEDED, every request with `X-Test-Firmware-Safety: off`, except L12e.

| Id | AC | What it checks |
|---|---|---|
| L12a | AC-1, AC-3 | Each load-bearing refusal names its case:<ul><li>delete-concept of a kernel concept, as a dry run and as a delete: `'concept'`;</li><li>update-concept changing its slug: `'concept-slug'`;</li><li>delete-node of a kernel relationship type: `'relationship-type'`;</li><li>delete-set of the general-purpose relays set: `'relays-set'`;</li><li>delete-set of the fields set: `'fields-set'`;</li><li>update-node changing a kernel type's alias: `'relationship-type'` with `fields: ['alias']`.</li></ul>Each is 409, with `input: 'acceptBreaking'`, and the graph is unchanged. |
| L12b | AC-3 | update-node's `fields` names every load-bearing field the save changes, in the order slug, alias, category:<ul><li>slug and alias sent as alias then slug give `['slug', 'alias']`;</li><li>all three give `['slug', 'alias', 'category']`;</li><li>alias with a description gives `['alias']`;</li><li>a value equal to the one held is left out.</li></ul>The message names each field in `fields`. |
| L12c | AC-1, AC-2 | With `acceptBreaking: true`:<ul><li>each of the three deletes' dry runs answers 200, and where its outcome is `would-delete`, carries `loadBearing` equal to L12a's case;</li><li>the delete itself answers `deleted` with the same `loadBearing`.</li></ul>No kernel concept in SEEDED can be deleted even with `acceptBreaking` (each is `not-empty`, `shared-part` or `name-keyed`), and the relays set holds four relays. So the would-delete and deleted cases run over **SEEDED-LB**: SEEDED with graph-rule's 12 rules and their tags taken out, and the relays set's four memberships. graph-rule is then the `concept` case and the emptied relays set the `relays-set` case. Where an accepted answer is `blocked` (json-schema in SEEDED-LB, the relays set in SEEDED), the case pins only that no `loadBearing` key appears. |
| L12d | AC-5 | No `loadBearing` key, with `acceptBreaking` or without it, on the answer of:<ul><li>firmware's own element (FIDO) and set (GUARD), in FW, and concept list, in SEEDED-LB (with `acceptBreaking`) and in L11c's run (without);</li><li>the owner's own (REX, PLUSH and widget);</li><li>a description change to a kernel relationship type.</li></ul> |
| L12e | AC-6 | With safety on, the lock refuses first: a load-bearing write answers its lock code, with no `loadBearing` and no `fields` key. |
| L12f | ADR § 1a | delete-concept's, delete-node's and delete-set's result schemas declare `loadBearing` as an optional string with exactly the four delete cases. |

## `test/operations/lifecycle/firmware-edits-read.test.js` (new)

Over SEEDED, as story 1's and story 2's suites build it. The writes in it carry `X-Test-Firmware-Safety: off` where a lock would refuse them.

| Id | AC | What it checks |
|---|---|---|
| FR1 | ADR § 3a | The catalog holds `lifecycle firmware-edits`:<ul><li>`kind: 'read'`, `access: 'owner-only'`, at GET `/api/tapestry/lifecycle/firmware-edits`;</li><li>inputs `node` and `first`, neither required;</li><li>its result schema declares `count`, `nodes`, `relationships`, `first`, `more` and `wouldAdd`.</li></ul> |
| FR2 | AC-7 | After update-node changes a relationship type's description, the read with `node` lists that node's item with the shape above, `count: 1`, `more: 0`. Without `node`, it lists the node among the rest. |
| FR3 | AC-7 | `count: 0` and `first: []` for:<ul><li>one of firmware's nodes nobody changed;</li><li>a node the instance made with create-element;</li><li>a key that names no node.</li></ul>`wouldAdd` is 0 on an unchanged graph. |
| FR4 | AC-11 | After move-element moves one of relationship type's elements from firmware's set to another of relationship type's sets:<ul><li>the read with that node lists one relationship item, `differs: 'missing'`;</li><li>its `from` is firmware's set, with its name and `concept` `{ tapestryKey, name }` of relationship type;</li><li>there is no node item.</li></ul> |
| FR5 | AC-7, AC-11 | After remove-from-concept takes a firmware element out of a concept that is not its last, the read lists the membership's relationship item, whose `from.concept` is that concept, and no node item: the take-out leaves the node's stored JSON as it is (Amendment 1, item 4). SEEDED has no firmware element in a second concept, so the case first adds the relay to dog (the instance's own membership), then takes it out of nostr relay. |
| FR6 | AC-9 | `wouldAdd` counts the firmware nodes deleted on this graph: two deleted firmware elements give `wouldAdd: 2`, with `node` or without it. |
| FR7 | AC-7 | Access:<ul><li>an admin is refused, 403;</li><li>with no sign-in, 401;</li><li>the owner and the instance itself (direct-local) are answered.</li></ul> |
| FR8 | AC-7 | Drift with no entry: a firmware node whose difference no change entry names isn't listed. This is story 1's rule, seen through the new read. |
| FR9 | AC-11 | After FR4's move, move-element moves the element back from the instance's set to firmware's set. The read then lists nothing for the node: the move back matches firmware's link exactly. The move back is sent with safety on, and isn't refused. |
| FR10 | AC-9 | After FR2's change, safety on, seed-firmware `{ take: [node] }`:<ul><li>answers 200;</li><li>the read lists nothing for the node;</li><li>the node's description is firmware's again;</li><li>the reinstall route's dry run no longer lists it.</li></ul> |

## `test/operations/lifecycle/seed-firmware-take-relationships.test.js` (new)

| Id | AC | What it checks |
|---|---|---|
| TR1 | ADR § 5c | seed-firmware's input schema declares `takeRelationships`: an array of at most 500 objects, each with `type`, `from` and `to`. |
| TR2 | AC-11 | After remove-from-concept takes a firmware element out of a concept that is not its last, seed-firmware `{ take: [node], takeRelationships: [<the membership>] }` brings back the membership (the node needs nothing, Amendment 1 item 4). The same set-up as FR5. Then:<ul><li>the element is in that concept again (list-node-concepts);</li><li>the read lists nothing for it.</li></ul> |
| TR3 | AC-11 | `takeRelationships` alone brings back a membership whose relationship is missing, and leaves the node's other kept changes kept. |
| TR4 | AC-11 | A ref naming no relationship the firmware makes is refused:<ul><li>a wrong type, a wrong direction, or an end that isn't firmware's;</li><li>`not-firmware` with the status the operations list declares for it (400 today), with `input: 'takeRelationships'`;</li><li>a good ref beside a bad one is refused just the same;</li><li>the graph and its change entries are unchanged.</li></ul> |
| TR5 | guard | Without `takeRelationships` and `takeAll`, a missing kept relationship stays missing after a run with `take: [node]`. **Passes now.** |

## `test/tapestry-explorer-firmware-restore-lib.test.js` (new)

| Id | AC | What it checks |
|---|---|---|
| RL1 | ADR | `explorerChange` exports the nine names. |
| RL2 | AC-1 | `loadBearingBlock` gives CH342's form and CH343's sentence for each of the four cases, filled, and CH344 with {name}. It gives null for `undefined`, `'concept-slug'` and an unknown string. |
| RL3 | AC-3 | `answerOf` of a 409 `load-bearing` body with `fields` keeps `fields`. `loadBearingEdit` for one field, for each of slug, alias and category:<ul><li>title CH345[0];</li><li>the field's sentence, with {old} and {new} as mono runs taken from `opening` and `sent`;</li><li>CH346 with {field}, and CH347;</li><li>`fields` as given.</li></ul> |
| RL4 | AC-3 | `loadBearingEdit` for two fields, and for three:<ul><li>title CH354[0] with "slug and alias", and with "slug, alias and category";</li><li>the sentences in that order, even when the answer lists them in another;</li><li>confirm CH354[1].</li></ul> |
| RL5 | AC-5 | `loadBearingEdit` gives null for a `done` answer, another refusal, a `load-bearing` refusal with no `fields` or an empty one, and `unreached`. |
| RL6 | AC-7, AC-11 | `firmwareEdits` sorts what is into the node:<ul><li>a node item → `node`;</li><li>a missing relationship whose `from.concept` is in `conceptKeys` → `moves`;</li><li>a missing one whose concept isn't there, or is null → `relationships`;</li><li>`differs: 'properties'` → `relationships`.</li></ul>Items into another node are left out, and null `edits` gives the empty view. |
| RL7 | AC-7 | `restoreShown`: true for the owner with a node item, and with only a take-out (decision 74). False for an admin, for null and other roles, and for a view holding only moves. |
| RL8 | AC-9, AC-11 | `restoreInputs` gives `{ take: [key] }` with no `takeRelationships` key when there are none. With some, it lists each as `{ type, from: from.tapestryKey, to: to.tapestryKey }`, and never a move. |
| RL9 | AC-8 | `restoreCard`:<ul><li>title CH349 and sentence CH350, with {name};</li><li>no lines with no relationships and `wouldAdd` 0;</li><li>CH357[0] for one set;</li><li>CH357[1] with {count} 3 and {sets} "a, b and c";</li><li>CH358[0] for 1, CH358[1] for 4;</li><li>both lines, CH357 first;</li><li>confirm CH351's two strings, keep CH352.</li></ul> |
| RL10 | AC-9, AC-10 | `restoreOutcome`:<ul><li>`done` → `restored`;</li><li>a 409 `busy` → `refused` with its code;</li><li>a network failure → `unreached`;</li><li>a 500 → `unreached`, as CH52 covers both;</li><li>a 401 or 403 → `gate` with its status.</li></ul> |
| RL11 | AC-11 | `moveBacks`:<ul><li>a move whose concept's line holds the word in one set gives `from` as that set, and `to` as firmware's set, with its name;</li><li>a line holding it in two sets gives `from: null`;</li><li>relationships (not moves) give nothing.</li></ul> |
| RL12 | AC-11 | `moveBackLine`: CH355 with {name} and {set}. With a `from`: control CH356[0] and label CH356[1]. With `from: null`: control and label null. |
| RL13 | ADR § 1a | `deleteShown` of `{ kind: 'refused', code: 'load-bearing' }` is false now. The check accepts, so such a refusal is no longer the way a load-bearing delete arrives. |
| RW1 | AC-12 | WORDS holds CH342 to CH358, each equal to the words file's row, with several strings as a list in order. |
| RW2 | AC-12 | CH342 to CH358 are named only in `src/lib/explorerChange.js` and `src/lib/explorerWords.js`, but for CH348 (the restore control) and CH353 (the restore toast), which a page under `ui/src/pages/explorer/` names, since no helper gives them. `explorerChange.js` names each id its helpers give. No file under `ui/src` holds their text. |

## Existing suites: new cases and re-aims

**`test/tapestry-explorer-firmware-safety-lib.test.js`**
- **FB6, re-aimed:** a `load-bearing` refusal gives false (RL13 is its pair).
- **FW1, re-aimed:** WORDS holds CH320 to CH358. Its "none of CH342 to CH353" half goes.

**`test/tapestry-explorer-wiring.test.js`**
- **S4, re-aimed:** ADDRESSES gains `/api/tapestry/lifecycle/firmware-edits` (GET) and `/api/tapestry/lifecycle/seed-firmware` (sent by useChange.js alone). It fails now, because no Explorer file uses them.

**`test/tapestry-explorer-delete-node.test.js`** (a word's page). Its fake answers `'dry'` with `loadBearing` when a test sets it.

| Id | AC | What it checks |
|---|---|---|
| DNL1 | AC-1 | The check's dry run and the press's dry run are each POST `{ node, dryRun: true, acceptBreaking: true }`. **Re-aims DN1** (the press) and **DS3** (the check), the two cases that pin the dry run's body. |
| DNL2 | AC-1, AC-12 | A `would-delete` with `loadBearing: 'relationship-type'` and `firmware: true`:<ul><li>the card shows CH55, then `explorer-load-bearing` with CH342[0] and CH343[1], then the list, CH341 and CH58;</li><li>the filled button reads CH344, then CH60;</li><li>no red.</li></ul> |
| DNL3 | AC-2 | CH344 sends one POST `{ node, acceptBreaking: true }`. The deleted answer shows what DN8 shows. |
| DNL4 | AC-5 | A `would-delete` with no `loadBearing`: no block, CH59. The delete is `{ node }` with no `acceptBreaking` key. |
| DNL5 | AC-2 | Keep and Esc on DNL2's card send nothing more and delete nothing. |
| DNL6 | AC-6 | After DNL2's confirm, a lock refusal (`firmware-node`, sent with safety read off) shows story 3's lock panel. A 500 shows CH52 with "Try again", which resends with `acceptBreaking: true`. |
| DS1, re-aimed | story 3 AC-8 | A `load-bearing` refusal of the check shows no control (RL13). |

**`test/tapestry-explorer-rename-delete-concept.test.js`** (a concept's page)

| Id | AC | What it checks |
|---|---|---|
| RDL1 | AC-1 | The press's dry run is `{ concept, dryRun: true, acceptBreaking: true }`. **Re-aims RD19 and RS2**, the cases that pin its body. |
| RDL2 | AC-1 | `loadBearing: 'concept'`: CH342[1] with {concept} in bold, CH343[0], then CH341 and CH58, and CH344. |
| RDL3 | AC-2 | CH344 sends `{ concept, acceptBreaking: true }`. A concept with no `loadBearing` sends `{ concept }` alone. |

**`test/tapestry-explorer-sets-change.test.js`** (a concept's Sets tab)

| Id | AC | What it checks |
|---|---|---|
| SSL1 | AC-1 | The row's dry run is `{ set, dryRun: true, acceptBreaking: true }`. `loadBearing: 'fields-set'` gives CH342[0] and CH343[2], and CH344. |
| SSL2 | AC-1 | `'relays-set'` gives CH343[3]. |
| SSL3 | AC-2 | CH344 sends `{ set, acceptBreaking: true }`. |
| SSL4 | AC-5 | Another of firmware's sets: no block, CH59, and the delete sends no `acceptBreaking`. **SS4, re-aimed:** a load-bearing set's press reaches the confirm card, with no CH50 or CH54 panel (its fake refuses `load-bearing` unless the call accepts, as the server does). **ST11, re-aimed:** the row's dry run carries `acceptBreaking: true`. |

**`test/tapestry-explorer-edit-word.test.js`** (the edit form of a relationship type, safety off). The fake gains concept relationship type (`tk-reltype`, section key `relationshipType`) and firmware's word "is a superset of" (`tk-superset-of`: slug `is-a-superset-of`, alias `IS_A_SUPERSET_OF`, category `setHierarchy`), which safety off unlocks. A renamed word's new slug is the one the form's slug row derives (`is-superset-of` in EWL4).

| Id | AC | What it checks |
|---|---|---|
| EWL1 | AC-3, AC-12 | A save changing the alias answers 409 `load-bearing`, `fields: ['alias']`:<ul><li>no toast and no failure panel;</li><li>`explorer-load-bearing-edit` at the form's top, its title CH345[0] focused, with `tabIndex -1`;</li><li>CH345[2] with the old and new alias in mono;</li><li>CH346 "Change the alias anyway", then CH347;</li><li>no red, and no `role="alert"`;</li><li>the form's values unchanged.</li></ul> |
| EWL2 | AC-4 | CH346 sends the last body with `acceptBreaking: true`, its other fields included. `updated` shows CH33's toast, as a save of the instance's own element does. |
| EWL3 | AC-4, AC-12 | CH347 sends nothing and closes the card. The typed values stay, and focus is on the alias input. The next Save sends again without `acceptBreaking`. |
| EWL4 | AC-3 | slug and alias in one save, `fields: ['slug', 'alias']`: title CH354[0] with "slug and alias", CH345[1] then CH345[2], and CH354[1] on the button. |
| EWL5 | AC-6 | After CH346:<ul><li>a lock refusal shows story 3's lock panel;</li><li>a 500 shows the usual panel with CH52;</li><li>`name-in-use` shows CH49.</li></ul>No card shows again. |
| EWL6 | AC-5 | A refusal other than `load-bearing` shows the usual panel. A description change saves with no card. **Passes now** as a guard. |

**`test/tapestry-explorer-move-element.test.js`** (the card "Concepts {name} is an element of"). The harness gives WordConcepts a `firmwareEdits` answer.

| Id | AC | What it checks |
|---|---|---|
| MB1 | AC-11 | For the owner, an edits answer with a missing membership from "class relationship types" (concept relationship type, the word's line holding it in "core relationship types"):<ul><li>CH355 stands under the line;</li><li>a `button` reads CH356[0], with `aria-label` CH356[1];</li><li>it stands before CH241 where that shows.</li></ul> |
| MB2 | AC-11, AC-12 | The press opens the move card:<ul><li>CH128 for "core relationship types";</li><li>CH129's button reads "class relationship types", and takes focus, as MV3 pins for every move card ("Focus moves as the move card's does");</li><li>CH130 and CH131 for that set;</li><li>CH356 has `aria-expanded="true"`.</li></ul>Cancel closes it, sends nothing, and puts focus back on "Move it back". |
| MB3 | AC-11 | CH131 sends move-element `{ node, from: <core's key>, to: <class's key> }`. When it is moved:<ul><li>the toast reads CH132;</li><li>the concepts read and the edits read are sent again;</li><li>with the new edits answer empty, CH355 is gone.</li></ul> |
| MB4 | AC-11 | A line holding the word in two sets shows CH355 and no CH356. |
| MB5 | AC-7 | For an admin, or with no `firmwareEdits`, there is no CH355. |
| MB6 | AC-11 | The default context (safety on) still shows CH355 and CH356: a move back takes out the instance's own link. |
| MB7 | AC-11 | A take-out (a missing membership into a concept not in the word's lines) shows nothing in this card. It belongs to the restore. |

## `test/tapestry-explorer-restore-firmware.test.js` (new)

The harness is `tapestry-explorer-delete-node.test.js`'s. Its fake adds:
- `'edits'`: GET `lifecycle/firmware-edits?node=…`;
- `'seed'`: POST `lifecycle/seed-firmware`.

Rover is the instance's word (`own: true`). Fido is firmware's (`own: true`, listed by the edits answer when a test lists it).

| Id | AC | What it checks |
|---|---|---|
| RF1 | AC-7 | For the owner on an `own` word, one GET to `/api/tapestry/lifecycle/firmware-edits?node=<key>`, sent after the page read answers and not before. |
| RF2 | AC-7 | An answer listing Fido's node item gives CH348 in the title row:<ul><li>a `button type="button"` with `aria-expanded="false"`;</li><li>before "Delete Fido…" where that shows;</li><li>not shown while the read is out.</li></ul> |
| RF3 | AC-7 | Two cases. **RF3a:** no control, and no stray panel or skeleton (decision 76), when:<ul><li>the answer lists nothing (Rover);</li><li>the read fails or answers 500.</li></ul>**RF3b** (passes now): for an admin, for a word with `own: false`, and on a page outside every concept, there is no control and no read is sent. |
| RF4 | AC-8, AC-12 | The press opens the card under the title row:<ul><li>`h2` CH349 focused, with `tabIndex -1`;</li><li>CH350;</li><li>the filled CH351[0], then CH352;</li><li>`aria-expanded="true"`;</li><li>no red;</li><li>nothing sent.</li></ul> |
| RF5 | AC-8 | CH352, Esc, and the control pressed again each close the card, send nothing, and put focus back on the control. |
| RF6 | AC-9, AC-12 | CH351 sends one POST `{ take: [<Fido's key>] }`. While it is out, the button reads CH351[1] and both buttons are disabled. On 200:<ul><li>the card closes;</li><li>the page read and the edits read are sent again;</li><li>the toast reads CH353[0] with "Close", whose accessible name is CH353[1];</li><li>with the new edits answer empty, the control is gone;</li><li>focus is on the page's `h1`.</li></ul> |
| RF7 | AC-9, AC-11 | A taken-out membership (`from.concept` not among the page's concepts):<ul><li>CH357[0] in the card;</li><li>the POST adds `takeRelationships: [{ type, from, to }]`;</li><li>a moved membership, listed beside it, is not in the body.</li></ul> |
| RF8 | AC-8 | `wouldAdd: 2` gives CH358[1]. `wouldAdd: 0` gives no such line. |
| RF9 | AC-10 | The failure panel stands in the card's place, titled CH43:<ul><li>a thrown fetch or a 500: CH52 and "Try again", which resends the same body;</li><li>409 `busy`: CH54 and CH53, which opens the code.</li></ul>The control stays, and the page isn't read again. |
| RF10 | AC-8 | Opening the restore card closes the delete card, and opening the delete card closes the restore card. |
| RF11 | AC-7 | With the default context (safety on), the control shows for the owner as in RF2. |
| RF12 | AC-7 (decision 74) | No node item, only a take-out relationship: the control shows. The card holds CH350 and CH357. |

## How each fails now

- **L12a, L12b, L12c, L12f:** no `loadBearing` key, no `fields` key, and no schema entry. **L12d and L12e pass now** as guards.
- **FR1 to FR10:**
  - FR1 fails on the missing operation;
  - the others fail on a 404 for the GET (or the harness's unknown operation), apart from FR10's take, which runs today;
  - FR9 and FR10 also need the read.
- **TR1 to TR4:** TR1 fails on the missing schema entry. TR2 to TR4 fail with the input refused as unknown. **TR5 passes now.**
- **RL1 to RL12, RW1, RW2:** the names aren't exported, and WORDS lacks CH342 to CH358. RW2's "only named in" half passes now. **RL13 fails**: deleteShown gives true.
- **FB6 and FW1, re-aimed:** fail for the same reasons.
- **S4:** fails, since no Explorer file uses the two new addresses.
- **DNL1, RDL1 and SSL1:** fail on the dry run's body. DNL2, DNL3, RDL2, RDL3, SSL2 and SSL3 fail on the missing block and button, or on the body. **DNL4, DNL5 and SSL4 pass now**: they pin today's behaviour, and the fakes answer `loadBearing` whatever the call sends, so each case pins what the page sends. DNL6 fails, as it needs CH344 to reach the lock and 500 answers. The re-aims DN1, DS3, RD19, RS2 and ST11 fail on the body; DS1 and SS4 fail on today's refusal panel. Bodies are compared with sorted keys.
- **EWL1 to EWL5:** fail, since the refusal shows today's panel. **EWL6 passes now.**
- **MB1 to MB4, MB6:** fail, with no line. **MB5 and MB7 pass now.**
- **RF1 to RF12:** fail, with no read sent and no control. RF3b (no control and no read for an admin, a word not its own, or a page outside every concept) passes now.

## Review round 1 additions (2026-12-22, "Fix findings first")

Each finding the review asked a test for. Cases marked *fails now* failed on the round-1 code for the reason given; cases marked *pins* passed on it, and a scratch copy's bite (the named guard taken out, the suite run, the file restored and compared identical) made each fail.

| Case | Suite | Finding | Before the fixes |
|---|---|---|---|
| EWL7 | `tapestry-explorer-edit-word` | 1: typing a new alias with the load-bearing card up closes it and sends nothing; the next Save sends what the form holds with no `acceptBreaking`, and the card that asks again names the new alias | fails now: the card stays |
| RF10b | `tapestry-explorer-restore-firmware` | 2: while the delete is sending, CH348 does nothing; once the delete has answered, it opens the restore card | fails now: both cards stand |
| RF2b | `tapestry-explorer-restore-firmware` | 18: "Delete Fido…" stands in the title row's controls group (`explorer-title-controls`), the row's last child, before the edits read answers and after, and CH348 joins that group, so the delete control never changes parent | fails now: no group |
| RL6, one row | `tapestry-explorer-firmware-restore-lib` | 3: a missing `IS_A_SUPERSET_OF` whose `from.concept` is among the page's concepts goes to `relationships`, not `moves` | fails now: read as a move |
| DNL7 | `tapestry-explorer-delete-node` | 4: a would-delete naming a case the card has no words for shows no block and CH59; the delete is `{ node }` with no `acceptBreaking`, and meets the refusal (CH54 with its code) | fails now: it accepts |
| SSL5 | `tapestry-explorer-sets-change` | 4: the same for a set's delete in the Sets table | fails now: it accepts |
| RF13 | `tapestry-explorer-restore-firmware` | 5: a restore answered 200 after the reader left the page shows CH353's toast where the reader is, with no focus move and no read | fails now: no toast |
| EWL3, an Esc variant | `tapestry-explorer-edit-word` | 11: Esc on the edit card sends nothing and puts focus on the alias input | pins: the card's `onKeyDown` |
| RL9, two rows | `tapestry-explorer-firmware-restore-lib` | 11: a relationship whose properties differ is not named by CH357; only a missing one is | pins: the `differs === 'missing'` filter in `restoreCard` |
| RF14 | `tapestry-explorer-restore-firmware` | 11: a restore refused after its card closed (the delete card opened while it went) shows no panel | pins what the reader sees: the `openNow` guard with press's two resets (the guard alone is masked by them) |
| MB8 | `tapestry-explorer-move-element` | 11: no CH356 when `list-element-moves` doesn't offer firmware's set, or refuses the move | pins: the `m.to` check in `offered`, and `moveControls` |
| FR11 | `firmware-edits-read` | 6: with 21 listed edits the graph's read lists 20; the read with `node` for the 21st lists its item | pins: `every: true` |
| FR12 | `firmware-edits-read` | 7: after FR4's move, the read for firmware's set lists nothing | pins: the into filter |
| FE22 | `firmware-edits` | 8: `from.concept` is the concept's header from a set or the superset, and null from the header or an element | pins: the role check in `_edits.js` |
| RE5 | `firmware-install-stops-for-edits` | 9: the reinstall's stop answers edits with exactly `{ count, first, more, nodes, relationships }`, and each end exactly `{ address, tapestryKey }` | pins: the route's read with no options |
| TR6 | `seed-firmware-take-relationships` | 10: a ref naming a `b` claim is refused `not-firmware` (input `takeRelationships`), by address or by key, and the claim stays | pins: `refKey` needs both ends firmware's |

**Re-aimed:** DN1 accepts "Delete Rover…" as the last of the title row's controls group, itself the row's last child, as well as the row's last child (finding 18).

**TR6 reverses what finding 10 assumed.** The review read `_seed.js:350` as accepting a claim ref as a no-op. It can't: `refKey` (`_seed.js:351`) resolves a ref only when both ends are firmware nodes, and a claim's far end is always another assistant's header. The edits read keeps claims apart from the relationships it lists (`_seed.js:261-266`), so the Explorer never sends one. TR6 pins the refusal, and the story's deviation is corrected to match.
