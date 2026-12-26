# ADR 0002: One operation creates a word's Atoms, and the readiness read compares them with the word

**Status:** Accepted (by the owner, 2026-12-22, with its new wording); Amendments 1 and 2 accepted (by the owner, 2026-12-22, during the review; the words of X303 on 2026-12-23)
**Date:** 2026-12-22
**Story:** `engineering-team/stories/done/node-reduction-verdict/2-create-a-words-atoms.md`
**Builds on:** ADR `node-reduction-verdict/0001` (whether a word can be reduced), and `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md` § 4, R1 to R5 (what an Atom and a value node are).

## Context

The tab "Node reduction" says whether a word can be reduced. This story adds the first write: the word's Atoms, its value nodes, and the relationships between them. Nothing is stripped, and the word doesn't change.

### What an Atom and a value node look like in the graph

```
(word) -[IS_ATOMIZED_INTO]-> (:TapestryNode:Atom {tapestryKey: <random UUID>})
(Atom) -[IS_AN_ATOM_OF]-> (the field's property node)
(Atom) -[HAS_TAPESTRY_VALUE]-> (:TapestryNode:TapestryValue {tapestryKey: <the value>})
(superset of *atom*) -[HAS_ELEMENT]-> (Atom)
(superset of *tapestry value*) -[HAS_ELEMENT]-> (value node)
```

Both are bare: a tapestryKey and labels, with no address, name, author or tags.

### What the code does today with such nodes

- **They would be words.** A node counts as a word when any concept's class thread reaches it. `_nodeRows.js` says so for the lists, and six other readers and the Explorer's word page each say it for themselves.
- **A word that becomes a value would gain a concept that counts.** `update-node` would then ask which concept a change is for, and the word could be taken out of its last real concept. The concept *word* is left out of such counts today, by `RESERVED_KEYS` in `_elements.js`.
- **A list can't continue after a value node.** Several cursors accept only a UUID as the last key. A page that ends at `holland-lop` would be refused its next page.
- **No operation can name most value nodes,** since the input pattern for a node is a UUID (`KEY_PATTERN` in `_nodes.js`). The Explorer can't open one either.
- **Four operations delete words:** `delete-node`, and `delete-concept`, `delete-set` and `remove-property`, whose headers, sets and property nodes are words too.
- **`conceptAddress` knows only firmware's concepts.** The tables in `_elements.js` that say which operation looks after a concept use it, so a row for *atom* there would never match.
- **A property node's field name** comes from its Tapestry JSON (`fieldOf` in `_reduction.js`).

### Measured on david.tapestry.ninja, read-only, 2026-12-22

- Both concepts are there, each with a superset that has no elements, and the three types are declared. No node carries `Atom` or `TapestryValue`.
- No property node sits under two others, so a field's property node has one place.
- Holland Lop passes all 17 checks.

## Options considered

### Option A — One write, `graph create-atoms`, and a read that grows

The write takes a word, applies the readiness rules inside its own transaction, and makes everything at once. `graph check-reduction-readiness` gains one member about the Atoms.

- **Pros:** all or nothing comes with the write path. The rules that say "can be reduced" are the ones that let the write through. Agents and the tab use the same two calls.
- **Cons:** the readiness rules must move out of the read, so both can run them. The read's answer grows again.

### Option B — Compose it from general operations, in one `graph batch`

A new general operation makes a bare node, and `add-relationship` joins them.

- **Pros:** no operation that knows about Atoms.
- **Cons:** the browser or the agent would work out the plan. Anyone could add or remove one of the three relationships alone, so a node could carry `TapestryValue` with nothing pointing to it, against the owner's rule.

### Option C — Option A's write, with a second read for the Atoms

- **Pros:** the readiness read stays as it is.
- **Cons:** the tab sends two reads that load the same property trees and the same Tapestry JSON.

## Decision

We chose **Option A**. The owner's rule on Tapestry Values holds only when one operation makes the relationship, the label and the membership together. We trade away a small readiness read.

### Decision 1 — The operation

`graph create-atoms`, for the owner and admins. Inputs: `node`, the word's tapestryKey, and `dryRun`. In order:

1. **Ready?** It looks for the concepts at `39998:<assistant>:atom` and `39998:<assistant>:tapestry-value`, each with a superset, and for the three types among the declared ones. Anything missing is refused, `not-ready`, naming all of it (AC11).
2. **Locks** on the word and the two concepts' headers, in tapestryKey order, as other writes take theirs. Two calls then go one at a time, so they can't both make a node for one value.
3. **Has Atoms already?** It answers `already-atomized`, with whether they match the word, and changes nothing (AC7). This comes before the next step, because an edited word may no longer pass.
4. **Can it be reduced?** The rules of the readiness read, run in this transaction. If not, `not-reducible`, with each row that doesn't pass (AC8).
5. **Makes them** (Decision 2).
6. **Rebuilds and compares** (Decision 3), before the commit. If the rebuilt data isn't the word's own, it is refused, `atoms-would-differ`, and nothing is kept. No word should reach this: it guards against a fault in the plan.

The word may be anyone's: Holland Lop came from another author's letter, and nothing about it changes. A dry run does the same work, then rolls back, and answers `would-create` with the counts.

The change entry records one `atom-created` for each Atom, with its field and, as `from`, the word. It records one `value-node-created` or `value-node-shared` for each value. The word's own history then shows the change. An admin's call is refused when the word, or a node that becomes a value, belongs to a concept the owner protects.

### Decision 2 — What is made

- **One Atom for each field** of the word's own data, as ADR 0001 Decision 3 defines that data. A section gets none, since it stands for the primary property.
- **Its property node** is the one the readiness rules found for that field. When several of the word's concepts have one, the first concept in the word page's order counts.
- **A field that is an object** has no value node. Its fields' Atoms hang from its Atom.
- **A value node** is found by its key or made with it. An existing node gains the label `TapestryValue` and the membership, whatever kind of node it is, and nothing else (AC2). A node already in the concept *tapestry value* isn't added twice.

### Decision 3 — Rebuilding the JSON

- Every Atom is read from the word down, and its place is read from its property node up. The property node and those above it give the field's names, and the concept whose primary property they reach gives the section. Its value is its value node's tapestryKey.
- An Atom doesn't say its field when its property node is gone, reaches no primary property, or no longer sits under the property node of the Atom above it.
- The result is compared with the word's own data, field by field.
- To check it against the word's JSON Schemas, what the graph rebuilds is put back from the word's Tapestry JSON: `graphContext`, `cameFrom`, `installed`, `word.wordTypes` and `word.coreMemberOf`.

This one function serves the write and the read, so an edit to the word, a property node or a value shows on the tab the next time it is read (AC6). Nothing is stored about it.

### Decision 4 — What the readiness read gains

```
data.textValues: { outcome, causes: [{ cause, fields: [path] }] }     // a sixth row, counted in `reducible`
atoms: {
  count,                                                // 0 when it has none; then match and fits are null
  match: { outcome, cause, unplaced, differences: [{ path, only: 'word' | 'atoms' | null }] },
  fits:  { outcome, cause, failing, unchecked, total, checks },
}
```

- `textValues` fails, cause `not-text`, for a number, true or false, a null, an empty text, an empty object, the text `{}` (which older imports left as "no key yet"), and a section that isn't an object. Lists stay `noLists`'.
- It fails, cause `taken-key`, for a value that is the key of the word itself, of one of its tags, or of a change entry. The word and history may not change, so none of these can become a value node.
- `match` fails, cause `differs`. `only: null` means that both have the field and the Atom's value is another one, or gone. `unplaced` counts the Atoms that no longer say which field they hold.
- `atoms` isn't counted in `reducible`.

### Decision 5 — Keeping the three relationships together

- **The three types are reserved** for `graph create-atoms` (`CODE_MADE` in `relationship-type-allowed.js`). `add-relationship`, `remove-relationship` and `batch` then refuse them.
- **An Atom is changed by no other operation.** `changedElsewhere` in `_elements.js` gains a branch of its own for the label `Atom`, since its two tables hold firmware's slugs. Every operation that asks it then refuses an Atom, in words that are true of one.
- **Nothing is added to or taken out of the two concepts by hand.** `madeElsewhere` learns their two addresses, and `theConcept` in `_memberships.js` refuses a take-out from them for any node. A word that is a value stays in *tapestry value* while an Atom points to it. `_locks.js` says the same, so no list offers a take-out that would be refused.
- **A word with Atoms can't be deleted** (AC9). One test, whether a node has an `IS_ATOMIZED_INTO`, serves all four deletes, and each refuses with `has-atoms`. `delete-node`'s dry run answers `blocked` with that reason.
- **Anything an Atom points to can still be changed or deleted** (AC6). `_removal.js` stops counting an Atom's relationship into a node as a link that holds up its delete.

### Decision 6 — The two concepts don't count toward what a word is

A node is a word when a concept **other than *atom* and *tapestry value*** reaches it. So an Atom is never one, a value node isn't one for being one, and "rabbit breed" stays one.

We test the concept, not the label. A node that no concept holds would otherwise become a word the day an Atom points to it.

One helper beside `RESERVED_KEYS` says that a concept doesn't count: it is keyed `word`, as today, or it is one of the two, by address. It serves:

- **every reader that says what is a word:** the nine on the server, and `list-validation-nodes`, whose answer the Explorer's word page goes by;
- **the operations that count a word's concepts:** `update-node` and `describe-section` ask for no concept because of these two, and `node-has-a-concept` and `remove-from-concept` don't take them for a word's last real one;
- **the rule `word-types-hold-concept-keys`,** which would otherwise ask for a change to the word's JSON.

The two come last wherever a node's concepts are listed, so a word's page still opens on its real concept.

Two kinds are added beside the six: `atom`, by its label, and `tapestry-value`, for a node with that label that is no word.

### Decision 7 — A list can continue after a value node

The cursors that may end at a value node accept any text key: `list-elements`, `list-relationships`, `list-concept-relationships`, `walk` and `export nostr`. A node input still takes a UUID only.

### Decision 8 — The Explorer

- **The tab** gains a section, "Its Atoms", under the answer. It shows when the word has Atoms or can be reduced. With none it offers "Create its Atoms…", and with some it shows the two results.
- **The button asks first.** The card shows the dry run's counts and says it can't be undone yet. Created, a toast says so, and the tab reads again.
- **An Atom's page** is a page for a node that is not a word, with its relationships and no "Node reduction" tab.
- **A value node shows its value as its name.** It has no page yet, unless its key happens to be a UUID, so elsewhere its value stands as plain text and opens nothing.
- **The Elements tab** asks for marks only for keys that `check-elements` takes. One value node would otherwise fail the marks of a hundred rows.

### Decision 9 — Words

Ids run on from the last used on every branch, 2026-12-22. The Implementer checks again before merging. All are this ADR's and bind once the owner approves them, except where marked *in use*.

| Id | Where | Text |
|---|---|---|
| X285, one more | "This node's data", after "No value is too long to be a key" | "Every value can be a value node" |
| X295 | its reasons | "{n} values are empty, or aren't texts." · "1 value is empty, or isn't a text." · "{n} values are the key of this node, of one of its tags, or of a change entry." · "1 value is the key of this node, of one of its tags, or of a change entry." |
| X296 | heading | "Its Atoms" · "Its Atoms · {n}" |
| X297 | with none | "It has no Atoms yet." |
| X298 | the two results | "The JSON rebuilt from its Atoms matches this node's data" · "The rebuilt JSON fits each of its JSON Schemas" |
| X292, X272 | their reasons | "{n} fields differ." · "It fails {n} of its {m} JSON Schemas." (*in use*) |
| X299 | each field, under "Show details" | "{field}: only in this node" · "{field}: only in its Atoms" · "{field}: its Atom holds another value, or none" |
| X300 | Atoms with no field | "{n} of its Atoms don't say which field they hold." · "1 of its Atoms doesn't say which field it holds." |
| CH360 | button | "Create its Atoms…" |
| CH361 | card, title | "Create the Atoms of {name}?" |
| CH362 | card, three lines | "Atoms to make: {n}" · "Value nodes to make: {n}" · "Values that already have a node: {n}" |
| CH363 | card, last line | "{name} stays as it is. Its Atoms can't be taken out again yet, and a node with Atoms can't be deleted." |
| CH364, CH27 | card, buttons | "Create its Atoms" · "Cancel" (*in use*) |
| CH365 | toast | "{name} has its Atoms." |
| CH366 | refused, title | "The Atoms of {name} are not created" |
| CH367 | not ready | "This instance isn't ready for Atoms. It is missing: {missing}." |
| CH368 | the word changed meanwhile | "{name} can't be reduced now. Check again to see why." |
| CH369 | "{name} is not deleted" | "{name} has Atoms. A node with Atoms can't be deleted yet." |
| X169, two more | a node's kind | "Atom" · "tapestry value" |
| K28, K29 | the line over a page's title | "Node · an Atom, which is not a word" · "Node · a tapestry value, which is not a word" |
| NW9, NW10 | the sentence under it | "This node is not a word. It is an Atom, which holds one field of a word." · "This node is not a word. It is a value that Atoms point to." |

## Consequences

- **What this enables.** A word's data stands in the graph as nodes and relationships. The picture of the Atoms, the next story, only has to draw them.
- **It can't be undone from the Explorer.** Taking the Atoms out again waits for the owner's later method, so a mistake takes a restored backup.
- **An edited word stays out of step** with its Atoms, and the tab says so, until that method exists.
- **A word that becomes a value gains a label and a membership.** Its page then lists *tapestry value* last among its concepts. The next time its Tapestry JSON is built, `graphContext` lists that concept's superset too.
- **Atoms read "no name of its own"** in the Explorer's lists until the picture's story.
- **The page of a change entry names the Atoms, not the value nodes,** since it lists only nodes it can open.
- **A tapestry file leaves Atoms out,** since they have no address, and reports each link it leaves out. A backup keeps them.
- **Two older ways can still break the pairing.** The owner's raw route `/api/normalize/delete-relationship` checks no rule, so it can take a word out of *tapestry value*. So can importing a file that holds both the concept and the word but not the link between them.
- **Other instances** refuse, naming what is missing, until they have the two concepts and the three types.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

**Server**

- **`src/operations/catalog/graph/_readiness.js`** (new): the body of `check-reduction-readiness.js`'s `run`, moved unchanged, over a given `read`. The read and the write call it.
- **`src/operations/catalog/graph/_atoms.js`** (new): the three type names, the readiness of the instance (`relationship-type-allowed.js`'s `declarations`), the plan (fields to Atoms), the statements, the test for `has-atoms`, and the rebuild with its comparison. It walks in loops, a level at a time, and stops at a node already met.
- **`src/operations/catalog/graph/create-atoms.js`** (new): Decision 1.
- **`_concepts.js`:** the addresses of the two concepts, from the assistant's key at run time.
- **`_reduction.js`:** `fieldsUnder` also gives each field's property node key, and `dataRows` gains `textValues`. `taken-key` needs a read, which `_readiness.js` makes.
- **`check-reduction-readiness.js`:** the description and the declared `result` (Decision 4).
- **What is a word (Decision 6):** `_nodeRows.js` holds the test and the two kinds. Its readers are `list-nodes.js`, `list-words.js` and `check-nodes.js`. The others are `describe-non-word.js`, `lookup-nodes.js`, `describe-tapestry.js`, `list-node-relationships.js`, `search-explorer.js`, `lookup-name.js`, and `_word.js` with `list-validation-nodes.js`, which gains `isWord`. `conceptOrder` in `_conceptParts.js` puts the two last.
- **What counts (Decision 6):** `_elements.js`, `update-node.js`, `describe-section.js`, `remove-from-concept.js`, `_memberships.js`, `_locks.js`, `list-element-moves.js`, and the rules `node-has-a-concept.js` and `word-types-hold-concept-keys.js`.
- **What is refused (Decision 5):** `_elements.js`, `_memberships.js`, `_locks.js`, `relationship-type-allowed.js`, `delete-node.js`, `_removal.js`, and `_properties.js` for `remove-property`. The wording for an Atom goes in each `say` that describes a node of another operation. The declared reasons of `delete-node` and `_removal.js` are closed lists, so each gains `has-atoms`.
- **`src/operations/refusal.js`:** `missing`, a list of texts, for `not-ready`. `not-reducible` gives its rows as `problems`, which is there already.
- **Atoms** take `keyNode` from `src/lib/tapestry-key-cypher.js`. A value node is `MERGE (v:TapestryNode {tapestryKey: $value})`, with the same fragment after it, since the suite `tapestry-key-paths` asks it of every statement that makes a node.

**Explorer**

- **`src/lib/explorerReduction.js`, `NodeReductionTab.jsx`, `explorer.css`:** Decision 8, with `useChange.js`, `ChangeFailure.jsx` and the toast as they are.
- **`src/lib/explorerWord.js`** (`wordOutcome`) **and `WordPage.jsx`:** a node that is no word goes to the page of `describe-non-word`.
- **`explorerNodes.js`, `explorerNonWord.js`, `explorerWordRelationships.js`, `NonWordPage.jsx`, `NodesTable.jsx`, `TapestryNodesTable.jsx`, `ElementsTable.jsx`, `WordRelationships.jsx`, `PreviewPanel.jsx`:** the two kinds, and a value as plain text.
- **`explorerChange.js`** and **`ConfirmDelete.jsx`:** CH369 for the reason `has-atoms`, and `missing` kept from a refusal.
- **`src/lib/explorerWords.js`** and **`product-team/guides/tapestry-explorer-design-words.md`:** Decision 9.

**Docs:** `docs/GRAPH_OPERATIONS_CATALOG.md` (a row and the counts), `docs/GRAPH_RULES.md` (the three rules), `clients/cli/skill/SKILL.md`, and the design handoff's § 4 (built, and on which instance).

**Tests that must change** (Phase 3): the suites that pin the readiness answer and its totals, the reserved types, the kinds of node, and the words. The new operation gets its own suite.

**Running it.** Tests go through the safe wrapper, never the full `npm test`. The write is tried on a scratch stack first. On david.tapestry.ninja it waits for the owner's yes, for Holland Lop alone.

## Out of scope

- Everything the story leaves out: stripping, reversing, lists, long values, values that aren't texts, and many words at once.
- Names for Atoms in the Explorer's lists, a page for a value node, and drawing them. The picture's story takes these up.
- Letting operations take a node whose key isn't a UUID.
- Putting the two concepts and the three types in firmware.

## Amendment 1 — what the review found

**Status:** Accepted by the owner on 2026-12-22. "Fix them all" answered a message that gave points 1, 2 and 4 in plain words and named the sixteen findings. X301 and X302 were shown to the owner after the second review, and approved with Amendment 2.

1. **An Atom's place is directly inside what it hangs from.** This replaces Decision 3's second bullet. For an Atom of the word that is a section, and for any other it is the place of the Atom above it. An Atom none of whose property node's places is there doesn't say its field.
   - Which of several property nodes gives an object its name no longer matters. So a word of two concepts with one key gets its Atoms, even when each concept describes a different part of one object.
   - A property node's places are those the word's own concepts give it, and only when they give none, those of another concept. Else two concepts the word isn't in could swap two of its Atoms, and the write would refuse a word the check had passed. (Found while the fixes were made.)
   - A property node that moved under a field no longer puts an object inside a text, so the read answers `differs` where it failed.
2. **Two fields can't share a property node.** An Atom says its field only through its property node, so two Atoms of one property node couldn't be told apart. "Every field has a property node" then fails, cause `shared`, naming those fields. A field with no node comes first, and so does a tree that can't be checked. With this, "no word should reach" `atoms-would-differ` holds again.
3. **The delete rule skips less.** Decision 5's last point is about a relationship **from** an Atom. An Atom that is an element of the concept, or of the set, being deleted counts as an element.
4. **The two concepts take no sets, and go under no other set.** `link-set` refuses when either end is in the class thread of *atom* or *tapestry value*, and `create-set` when its parent is, both `made-elsewhere`. A repeat still answers as it did. `list-set-links` says so for each set, as `linkRefused`, so the Sets tab offers no "New set" there, and no way to put one of their sets in another.
5. **`add-relationship` refuses an Atom at either end,** `made-elsewhere`: Decision 5's "changed by no other operation" covers its relationships. `remove-relationship` still takes out one that an older path left.
6. **The instance is read again under the locks.** A concept that went meanwhile is then `not-ready`, not a value node in no concept.
7. **A value's name is its value wherever a list sorts or filters** (Decision 8). `list-nodes` gives it as `workedOutName`. `list-elements` gives an element that is an Atom or a value node, and no word, its `kind`, so a value that looks like a UUID is told apart too.
8. **`list-node-concepts` says which concepts count,** as `counts`: false for *word*, *graphContext*, *atom* and *tapestry value*. The Concepts card goes by it, as Decisions 5 and 6 ask.
9. **Words.**

   | Id | Where | Text |
   |---|---|---|
   | X301 | under the title, on "Node reduction" alone, in place of X196 | "Advanced. This is the node as the graph stores it." |
   | X302 | "Every field has a property node", cause `shared` | "{n} fields share a property node." |
   | X274 (*in use*) | "The rebuilt JSON fits each of its JSON Schemas", for a word with none | unchanged |

10. **More ways can still break the pairing.** The Consequences named two. These are also known, and stay open until a story closes them:
    - `import file` can restore a word's membership in *tapestry value* without the label or an Atom.
    - `import nostr` puts an element in either concept when a letter's `z` tag names it, since anyone's letter is accepted.
    - The raw routes in `src/api/normalize/` can add a node to either concept, or strip one's memberships.

## Amendment 2 — what the second review found

**Status:** Accepted by the owner on 2026-12-22. "Fix all thirteen" answered a message that gave the three blocking findings in plain words and pointed to the review for the ten others. The words of X303 are new since then; the owner approved them on 2026-12-23, with shipping to staging.

1. **An Atom with no value holds nothing.** Its field differs whatever the word has there, a null included. Only a field that is an object goes without a value node.
2. **The two concepts must stand alone.** `create-concept` puts every new concept under *word*, so two made with it would make each Atom and value node a word. `create-atoms` therefore asks that no set hold the superset of either. If one does, it is `not-ready`, and `missing` says "a superset of the concept atom that sits under no other set". While such a concept is empty, `delete-concept` takes it out, and importing the concept's file puts it back standing alone. `create-concept` stays as it is.
3. **The page knows from its first read.** With `identity`, `list-concepts` gives `atomsOnly`, true for *atom* and *tapestry value* alone. The Explorer's concept page passes it to its tabs, so the Sets tab never draws "New set" there, nor the Elements tab "New element", whatever else is still being read or failed. `linkRefused` still says it of a single set.
4. **Where an Atom stands is looked for in the word's own concepts first.** Point 1 of Amendment 1 said so of the places; now it holds of the walk too. It goes down from each of those concepts' primary properties, through the property nodes the Atoms lead up to.
   - *Every place the word has a field at is followed,* however many others there are. So the read finds each node the check found, and other trees, lists and circles can't hide one.
   - *A place the word has no field at* only says what an Atom left over is called. 1,000 of those are followed, and 1,000 steps up from a node that no concept of the word's places.
   - *Where an Atom can stand in several places,* it goes first to one whose field holds what the Atom does: its value or, for an object, what every Atom in it says. Else it goes where most of that holds. It takes a free place before it moves another Atom.
   - *Nothing depends on the Atoms' keys,* which are random. The walk goes by the property nodes' keys, and the Atoms are placed by what they say. This takes an Atom to hang from one node, as each one made here does. One that hangs from two is read under the node met first.
   - *What this doesn't promise:* the fewest names. After property nodes have moved, so that some Atoms fit nowhere, the read can name a field or two more than it must. It still never says a word matches when it doesn't.
5. **A word with no data of its own can't be reduced.** Its Tapestry JSON holds only what the graph rebuilds, `word.wordTypes` and `word.coreMemberOf` among it, so there would be no Atom. Beside other data, a `word` that holds only those two is no field, and doesn't stop the word. "Every value can be a value node" fails, cause `no-data`, with no field to name.
6. **Two more lists know a value.** `list-concept-relationships` gives an end that is an Atom or a value node, and no word, its `kind`. `list-node-relationships` gives a value node its key as `workedOutName`, and sorts by it.
7. **A set linked under one of the two before this story takes no nodes.** `create-element` and `add-to-concept` refuse it as `set`, `made-elsewhere`. `unlink-set` takes links out until none leads from that concept down to the set. Which one goes depends on what else holds the sets between them. When the set is the concept's own superset and no set is given, they refuse the `concept` the same way. (Found while the fixes were made.)
8. **`graph adopt` is one more way** beside `import nostr` in Amendment 1, point 10. It records a letter through the same code.
9. **Focus.** "Check again" keeps the focus when it closes the card. The page doesn't scroll to it, so the new answer stays in view.
10. **Words.**

    | Id | Where | Text |
    |---|---|---|
    | X303 | "Every value can be a value node", cause `no-data` | "It has no data of its own." |
