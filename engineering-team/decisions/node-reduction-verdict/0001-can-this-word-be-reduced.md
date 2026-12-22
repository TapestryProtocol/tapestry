# ADR 0001: The readiness read also says whether a word can be reduced

**Status:** Accepted (by the owner, 2026-12-21, with its new wording); Amendment 1 ratified (by the owner, 2026-12-21, at the Test Design gate)
**Date:** 2026-12-21
**Story:** `engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.md`
**Builds on:** ADR `node-reduction/0001` (step 1's checklist). Its Decision 5 left the two property tree rows as words only, "so when they are designed, the answer grows a member". This is that growth, and it replaces Decision 5.

## Context

The tab "Node reduction" draws one read, `graph check-reduction-readiness`, through one pure module, `src/lib/explorerReduction.js`. The story adds an answer at the top (AC1), five rows about the word's own data (AC2), and real results for the two property tree rows (AC3, AC4).

### What exists to build on

| Need | What there is |
|---|---|
| Which part of a concept a node is | `placeOf` in `_word.js:156-191` answers `{ as, concept }`, with `as` one of ten roles, or `element` |
| The property tree's nodes and edges | `propertiesWalk(rels, 'p')` in `_conceptParts.js`, which `graph list-properties` walks |
| A node's Tapestry JSON | `storedJsonOf` in `_word.js:210-218`, read once a call by the operation's own cache |
| Words for a role | `ROLE_WORDS` in `src/lib/explorerConcept.js:72-81` |

`_properties.js` also reads a tree (`treeOf`) and compares it with a section (`planFor`), but it reads `json` tags and compares whole definitions, descriptions included. The story compares places and types only.

### The owner's rule on data

"The only relevant data we need for our purposes is tapestryKey and what's in TapestryLMDB" (2026-12-21). So the graph gives nodes, labels and edges, and every value comes from Tapestry JSON. That includes a property node's own field name and type.

### The design tried on real data

Every rule below was run over david.tapestry.ninja, read-only, on 2026-12-21: all 92 JSON Schemas and 470 property nodes, and a random 300 words.

- All 562 property nodes and JSON Schemas have a readable Tapestry JSON. No property node has two parents.
- **Each JSON Schema has exactly one primary property joined to it,** so "It has a property tree" passes for all 92.
- **"Its property tree and it match":** 45 pass, 43 fail because their fields have no property nodes, 3 have no section for their own concept, and 1 has a type that differs.
- **The one that differs is a real gap.** The property node `definition` of *tapestry glossary entry* has JSON with no `word` block. The derive step drops JSON without one, so that node's Tapestry JSON has no type. The story counted 46 matches because it read `json` tags.
- **No plain word holds an empty text or an empty object.** Two hold a null (`graphRule.code`).

## Options considered

### Option A — Grow `graph check-reduction-readiness`

The same call answers the new rows and the overall answer.

- **Pros:** one request; every rule in one place that a stack-free suite can pin; agents get the answer with no change of command; each Tapestry JSON is still read once.
- **Cons:** the answer and the operation's file grow. The rules go in a helper module to keep the file readable.

### Option B — A second read for the word's data

- **Pros:** step 1's read stays as it is.
- **Cons:** the overall answer needs both reads, so it would be added up in the browser, and agents would have to add it up themselves (against AC6). Both reads would walk the same concepts.

### Option C — Compose it from `list-properties` in the browser

- **Pros:** no server change.
- **Cons:** `list-properties` reads `json` tags and the Neo4j `name`, against the owner's rule. It is paged, it needs one call for each concept, and it doesn't compare types.

## Decision

We chose **Option A**. The overall answer is the point of the story, and only one place can give it to the screen and to agents alike. We trade away a small read for one that answers everything about a word's reduction.

### Decision 1 — What the answer gains

Everything step 1 answers stays as it is. These members are added:

```
reducible: { outcome, notPassing, total },                         // AC1
data: {                                                            // AC2, in the rows' order
  structure:     { outcome, cause, as, concept: { tapestryKey, name } | null },
  propertyNodes: { outcome, cause, fields: [path], unreadable },
  noLists:       { outcome, cause, fields: [path] },
  keyLengths:    { outcome, cause, fields: [path] },
  nostrFacts:    { outcome: 'unchecked', cause: 'not-worked-out' },
},
schemas: [{ …step 1's members,
  propertyTree:      { outcome, cause, primaryProperties: [tapestryKey] },            // AC3
  propertyTreeMatch: { outcome, cause, blockedBy, unreadable,
                       differences: [{ path, only: 'schema' | 'tree' | null,
                                       schemaType, treeType }] },                    // AC4
}]
```

A `path` starts with the section's key and is joined with dots, such as `dog.breed`, as a check's findings write one. `cause` is null on a pass.

### Decision 2 — The overall answer

- `total` counts every row on the tab but `nostrFacts`: the first row, four data rows, and six for each JSON Schema.
- `notPassing` counts those that fail or could not be checked.
- `outcome` is `fails` when any row fails, else `unchecked` when any could not be checked, else `passes`.

### Decision 3 — The word's data

Its data is its Tapestry JSON without `graphContext`, `cameFrom` and `installed`, and without `word.wordTypes` and `word.coreMemberOf`.

| Row | Rule |
|---|---|
| `structure` | Fails, cause `part`, when `placeOf` answers anything but `element` or null. `as` and `concept` say which part, and of what. It reads the graph only, so nothing blocks it. |
| `propertyNodes` | Fails, cause `no-node`, naming each field with no property node at its place. A field that has none is named once, without the fields inside it. A section that is no concept's key is named as a whole. |
| `noLists` | Fails, cause `lists`, naming each list, inside objects too. What a list holds isn't walked. |
| `keyLengths` | Fails, cause `too-long`, naming each text over 1,978 bytes in UTF-8. |

The last three are `unchecked`, cause `blocked`, when the word's Tapestry JSON is missing or can't be read. The screen then names the first row, as X278 does today.

### Decision 4 — The property tree

- **Which nodes.** For each of the word's concepts, `propertiesWalk(rels, 'p')` gives every node under its primary properties, with the node each sits under. A node stands for a field when it is labelled `Property` and has a tapestryKey.
- **Which field and type.** Both come from the node's Tapestry JSON. The field is `property.key`, else `property.name`, else `word.name`. The type is `property.schema.type`, else `property.type`. On the owner's instance all three forms of the name occur.
- **Loops.** The walk down stops at a node already on its own path, and at 32 levels, the limit the property operations keep.
- **"It has a property tree"** counts the primary properties of the concept joined to this JSON Schema through `IS_A_PROPERTY_OF`. One passes. None fails, cause `none`. More fails, cause `several`.
- **"Its property tree and it match"** compares the fields under that primary property with `jsonSchema.properties[<the concept's key>]`:
  - Types match when they name the same set of types, in any order. No type on both sides matches.
  - Two nodes for one field: the first in tapestryKey order stands for it, and the other is a difference, only in the tree.
  - Fields inside a list's `items` aren't compared.
  - It fails with cause `no-section` when that section isn't an object, and `differs` when there are differences.
  - It is `unchecked`, cause `blocked`, with `blockedBy` the first that holds of `tapestryJson`, `usable` and `propertyTree` not passing.
- **A property node with no readable Tapestry JSON** can't say which field it stands for. The match is then `unchecked`, cause `unreadable`, with how many. `propertyNodes` is the same when a field has no node and its concept's tree holds an unreadable one. None do today.

### Decision 5 — Where the rules live

A new module, `src/operations/catalog/graph/_reduction.js`, holds the walk's statement and the pure rules of Decisions 2 to 4. The operation composes them, and passes `placeOf` the placement it has already read. Each Tapestry JSON is still read once a call.

A call costs at most three more statements for `placeOf`, one for each of the word's concepts, and one store read for each property node.

### Decision 6 — The tab

- `rowsOf` in `explorerReduction.js` also answers `verdict` and `data`, and the two property tree rows come from the read. The placeholder rows go.
- The card draws, in order: the answer (its mark and sentence, the largest text on the card), the first row, "This node's data" with its five rows, then the JSON Schemas as today.
- A row that names fields folds them under "Show details", one to a line, in mono, closed at first.

### Decision 7 — Words

Ids run from X283, the first free one on every branch. The Implementer checks again before merging. Strings marked *new* are this ADR's, and bind once the owner approves them here.

| Id | Where | Text | |
|---|---|---|---|
| X283 | the answer | "This node can be reduced." · "This node can't be reduced yet. {n} of {m} checks don't pass." · "This node can't be reduced yet. 1 of {m} checks doesn't pass." | story · story · *new* |
| X284 | heading | "This node's data" | story |
| X285 | the five labels | as in the story's AC2 | story |
| X286 | `structure`'s reason | "It is the {role} of {concept}." · "It is a set of {concept}." · "It is a property of {concept}." | *new* |
| X287 | `propertyNodes`' reason | "{n} fields have no property node." · "1 field has no property node." | *new* |
| X288 | `noLists`' reason | "{n} fields are lists." · "1 field is a list." | *new* |
| X289 | `keyLengths`' reason | "{n} values are over 1,978 bytes." · "1 value is over 1,978 bytes." | *new* |
| X290 | `nostrFacts`' reason | "Not checked yet, and not counted above." | story |
| X291 | "It has a property tree" | "No primary property is joined to it." · "More than one primary property is joined to it." | story |
| X292 | "Its property tree and it match" | "{n} fields differ." · "1 field differs." · "It has no section for its own concept." | story · *new* · story |
| X293 | each difference, in the fold | "{field}: only in the JSON Schema" · "{field}: only in the property tree" · "{field}: {type} in the JSON Schema, {type} in the property tree" | *new*. No type reads "no type" |
| X294 | unreadable property nodes | "{n} of its property nodes have no readable Tapestry JSON." · "1 of its property nodes has no readable Tapestry JSON." | *new* |

{role} takes `ROLE_WORDS`. X279, the old placeholder's sentence, has no use left and is retired.

## Consequences

- **What this enables.** One call says whether a word's data can all be moved into Atoms, and names what stops it. Story 2 starts from the same rules.
- **What it constrains.** The tab reads Tapestry JSON, so a copy that lags its `json` tag shows here as a failure. That is how `definition` came to light.
- **Every word reads "can't be reduced yet" at first,** because *word* has no property nodes.
- **What story 2 must settle.** What a null's value node is, since a null has no key. And whether 1,978 bytes stays the limit, once a value's key also carries its type (the handoff's Q7).
- **Follow-up for the owner.** Giving `definition` a `word` block is a change to his graph, so it waits for his word.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **`src/operations/catalog/graph/_reduction.js`** (new), Decisions 2 to 5.
- **`src/operations/catalog/graph/check-reduction-readiness.js`:** compose it, and extend the description and the declared `result`.
- **`src/lib/explorerReduction.js`,** **`ui/src/pages/explorer/NodeReductionTab.jsx`** and **`explorer.css`:** Decision 6. Tokens only, every brace closed.
- **`src/lib/explorerWords.js`** and **`product-team/guides/tapestry-explorer-design-words.md`** § 5.22: Decision 7, with the guide's id total.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`** row 91 and **`clients/cli/skill/SKILL.md`** line 279: what the read now says. No operation is added, so no count changes.
- **Tests that must change:** CR12 (`test/operations/graph/check-reduction-readiness.test.js`) pins that the answer has no property tree row, and RX8 (`test/tapestry-explorer-reduction-lib.test.js`) pins the two placeholders.
- **Run tests only through the safe wrapper,** never the full `npm test`: the local instance is the agent-memory instance.

## Out of scope

- Creating Atoms, value nodes or edges, and stripping anything.
- Moving the property operations or `list-properties` off `json` tags.
- Resolving `$ref`, `allOf` and the like inside a JSON Schema's section. A field defined only that way isn't seen.

## Amendment 1 — the small points the tests settle

**Status:** Ratified by the owner at the Test Design gate, 2026-12-21. Writing the tests showed six places where the decisions above allow two answers.

1. **Order.** The fields a data row names, and the differences of "Its property tree and it match", go by path, in code order.
2. **Every field differs at its own place.** When an object is only in the JSON Schema, the fields inside it are listed and counted too: `plant.stem`, then `plant.stem.core`. "Every field has a property node" still names such an object once.
3. **A field that surely has no node beats one that can't be told.** `propertyNodes` then fails and names the sure ones alone. It could not be checked, cause `unreadable`, only when every field without a node is in a property tree that holds an unreadable one.
4. **Nothing to say.** `fields` and `differences` are empty lists, and `unreadable` is 0, unless they are what the row's cause is about.
5. **X293 has two more strings:** "no type", which Decision 7 noted, and "{type} or {type}" for a field that allows several, as in "string or null". No field on the owner's instance allows several today.
6. **What `rowsOf` gives.** `verdict` is { mark, line }. `data` is five rows, each { id, mark, label, line, details }. `details` holds the lines "Show details" lists, on a data row and on "Its property tree and it match".
