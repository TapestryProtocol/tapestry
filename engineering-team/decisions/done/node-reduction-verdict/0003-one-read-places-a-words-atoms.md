# ADR 0003: One read places a word's Atoms, and the concept's picture draws them

**Status:** Accepted (by the owner, 2026-12-23: "Approve the design", with its new wording); Amendment 1 ratified (by the owner, 2026-12-23: "Approve and open the PR")
**Date:** 2026-12-23
**Story:** `engineering-team/stories/done/node-reduction-verdict/3-the-picture-of-a-words-atoms.md`
**Builds on:** ADR `node-reduction-verdict/0002` (what an Atom is, and how one is placed), ADR `concept-graphical-view/0001` (the concept drawn whole).
**Superseded in part by:** ADR `node-reduction-verdict/0004` (accepted 2026-12-25), for "creating Atoms from this tab" in "Out of scope" only.

## Context

The story adds a third tab to a word's page: the word's Atoms, existing or proposed, beside the property tree of the one concept it is seen from.

### What exists

| Need | What there is | What it lacks |
|---|---|---|
| Which concept | "Seen from" on the word's page (`seenFrom` in `explorerWord.js`, `?from=`), and `seen` in the page's outlet | Nothing. Its list holds every concept that reaches the word, *word* too |
| The Atoms a word has, and the field each holds | `atomsOf` and `readAtoms` in `_atoms.js` | No operation answers them. `check-reduction-readiness` gives a count and the fields that differ |
| The Atoms a word would get | `planOf` in `_atoms.js` | Only `create-atoms` calls it, and answers counts |
| Why a field can have none | the rows of `check-reduction-readiness`, by field | They name the word's fields. A property the word doesn't fill is named nowhere |
| Each concept's property tree, by property node | `treeRows` and `forestOf` in `_reduction.js`, read inside `readinessOf` | They stay inside it |
| The sets on the way to the word | the sets that hold it, from `wordOf` | The sets above those. `list-sets` has them among all of a concept's: *word* has 274 |
| The drawing | `explorerConceptGraph.js` and `ConceptGraphCanvas.jsx`: layout, dragging, zoom, preview, Light and Dark | Shapes for Atoms and values, and a second tree |

`graph walk` can't stand in for the first gaps. It answers each node once with one path, so two Atoms with one value would lose a line, and it knows nothing of proposed ones.

### Facts that shape it

- **A word's Atoms are one group.** `create-atoms` points each at one property node. When two of the word's concepts share a key, that is the first concept's, in the order of "Seen from".
- **Many concepts have a bare property tree.** 46 of 92 matched their JSON Schema on david.tapestry.ninja on 2026-12-21. A firmware install makes no property node below the primary one, until a property is first changed. Seen from such a concept, a word's fields read "no property node".
- **A concept can be a word of itself.** The header of *concept header* is one of its own elements, so the word and the header at the top of the picture can be one node.

## Options considered

### Option A: one new read, `graph describe-atoms`

It answers, for each of the word's concepts, every property with its Atom, its proposed Atom, or the reason there is none.

- **Pros:** the rules stay in one place, on the server, where the write uses them. One answer serves every choice in "Seen from". An agent gets what the screen shows.
- **Cons:** an operation to declare, document and count.

### Option B: grow `graph check-reduction-readiness`

- **Pros:** no new operation, since it works most of this out.
- **Cons:** "Node reduction" and every agent that asks whether a word can be reduced would carry the whole picture. Its answer grew twice in two stories.

### Option C: the browser puts it together

It walks out from the word, reads the property tree, and works out the proposed Atoms itself.

- **Pros:** no server change.
- **Cons:** the rules for a field's place would be written twice. The dashed Atoms could then differ from what "Create its Atoms" makes. And `walk` loses lines, as above.

## Decision

We chose **Option A**. A proposed Atom is a promise about what the write would do, so it must come from the write's own rules.

### Decision 1: what `graph describe-atoms` answers

A read for the owner and admins, with `node`, the word's tapestryKey, and `pov`, which decides nothing. It refuses `unknown-node`. It changes nothing, and nothing it answers is kept.

```
state: 'made' | 'proposed',          // made: it has Atoms; proposed: it has none
reducible: 'passes' | 'fails' | 'unchecked',
count, unplaced,                     // its Atoms, and those that don't say their field
matches: 'passes' | 'fails' | 'unchecked' | null,
concepts: [{                         // in the order of "Seen from"
  tapestryKey, name,
  tree: 'whole' | 'none' | 'too-large',
  atoms,                             // how many of its Atoms belong here
  sets: [{ tapestryKey, name, superset, inside: [tapestryKey], holds }],
  places: [{ path, property, up, object, atom, proposed, value, differs, why }] }]
```

- **`places`** has one row for each property node under the concept's primary property. After those come the word's fields in this concept's section that have no property node, with `property` null.
- **`path`** is the field from its section down, as `externalSource.slug`. **`up`** is the path of the object it is in, or null.
- **`atom`** is the Atom's tapestryKey. **`proposed`** is true for one that would be made. **`value`** is the whole text, up to 1,978 bytes, for either.
- **`why`** is null where there is an Atom or a proposed one. Else it is the first of these that holds: `no-property`, `rebuilt`, `not-filled`, `list`, `no-value` (not a text, empty, too long, or a key no value may take), `no-atom`. A property under a list or under an object that isn't filled takes that one's reason.
- **`sets`** are the sets on the way from this concept's superset down to the word, each once. `holds` marks those that hold the word directly.

### Decision 2: which Atoms belong to a concept

An Atom belongs to each concept whose tree holds its property node, at the place `readAtoms` gives it. An Atom that fits no place counts in `unplaced` and in no concept.

With Atoms made, nothing is proposed: a second "Create its Atoms" makes nothing, so a dashed Atom there would promise too much. A field added since reads `no-atom`. An Atom whose value isn't the word's, or whose field the word no longer has, has `differs`.

With none, the proposed Atoms are `planOf`'s rows that have a property node and a value a node can hold, or that are objects. For a word that can be reduced these are exactly what the write makes. A test runs both on one graph and requires the same Atoms, properties and values.

### Decision 3: one set of rules, run once

`readinessOf` already reads the property trees, the word's own data and its Atoms. Its `plan`, which only the write uses today, gains those trees and what `readAtoms` said. `readAtoms`' places gain the Atom's key and its property node's. `describe-atoms` calls `readinessOf` and arranges the parts, in a new module, `_atomPlaces.js`. The answers of `check-reduction-readiness` and `create-atoms` don't change.

### Decision 4: the picture

- **`src/lib/explorerWordAtoms.js`**, new and pure, makes the drawing's model. It gives `buildConceptGraph` the concept's core nodes and properties, the sets on the way, and the word as the one element. So the frame is the concept's own. Then it adds the Atoms, the values and the empty places.
- **Place.** An Atom stands as far below its property as the word stands below the primary property. The word moves down until no Atom meets the property tree or a set. A value stands one column left of the last Atom column, level with its Atom, or with the first Atom that has it.
- **Lines.** `IS_ATOMIZED_INTO` and `HAS_TAPESTRY_VALUE` run across and down. `IS_AN_ATOM_OF` is dotted, leaves its Atom above the value's line, and goes round at the left of the property tree. Lines of proposed Atoms are dashed.
- **Left out,** unlike a concept's own picture: the word's siblings, sets that don't lead to it, other concepts at the right, and the sets that supply a property's values.
- **A node with two parts.** A value that is a node drawn already, such as a concept, gets its line there and no second shape. The word always has its own place, even when it is the header above.
- **`ConceptGraphCanvas.jsx`** draws it as it draws a concept. It gains the four shapes, a second line under a name for the reason, and a view to open on: the word and its Atoms.

### Decision 5: the tab

- `NODE_TABS` gains `graphical`: `/explorer/node/{key}/graphical?from={concept}`. For a node that is no word the bar leaves it out, and the address goes to "Overview".
- `WordGraphical.jsx` sends three reads: `describe-atoms`, `list-core-nodes` and `list-properties`. "Seen from" sends the last two again, and `describe-atoms` only when the word is read again.
- Pressing an Atom or a value opens the preview panel with "Field" and "Value". "Open" is there only for a node with a page: an Atom that is made, or a value whose key is a UUID. An empty place can't be pressed.
- A failure of any of the three shows the picture card's failure with "Try again".

### Decision 6: words

Family AT, new, from AT1. *Story* marks words approved with the story. *New* marks this ADR's, which bind once the owner approves them here.

| Id | Where | Text | |
|---|---|---|---|
| AT1 | over the picture, when the word has several concepts and Atoms | "{n} of its {m} Atoms belong to **{concept}**." · "1 of its {m} Atoms belongs to **{concept}**." · "None of its {m} Atoms belong to **{concept}**." | story · *new* · *new* |
| AT2 | after AT1 | "The others belong to **{concepts}**." · "The other belongs to **{concepts}**." · "They belong to **{concepts}**." | story · *new* · *new* |
| AT3 | in place of both, when one concept holds them all and is the one seen | "All {m} of its Atoms belong to **{concept}**." · "Its one Atom belongs to **{concept}**." | *new* |
| AT4 | with none | "It has no Atoms yet. The dashed ones are proposed." | story |
| AT5 | with none, when it can't be reduced | "It can't be reduced yet. The dashed Atoms are the ones it could have." · "It can't be reduced yet, and none of its fields here could have an Atom." | story · *new* |
| AT6 | when they differ | "Its Atoms no longer match its data." | story |
| AT7 | an empty place | "not filled" · "from the graph" · "a list" · "can't be a value node" · "no Atom" · "no property node" | story |
| AT8 | an Atom that differs | "differs" | story |
| AT9 | no property tree | "The concept **{concept}** has no property tree, so it holds none of this word's Atoms." | story |
| AT10 | the key, and the preview's kind line | "proposed Atom" · "proposed value" | *new* |
| AT11 | the preview | "Field" · "Value" | *new* |

In use: the tab "Graphical View" and its help, key, "Put back" and zoom words; "Atom" and "tapestry value" (X169); "Node reduction" for the link after AT5 and AT6; X300 for Atoms that don't say their field; X294's "Its property tree is too large to check."

## Consequences

- **Enables:** the first picture of a word's data as the graph holds it. Story 4 can name an Atom in lists by the same field.
- **Same names, two concepts.** Holland Lop has a `slug` and a `name` in both of its concepts. The header at the top and AT1 or AT3 say which one is drawn, and the preview's "Field" gives the whole path.
- **Many pictures will be mostly empty,** wherever a concept has no property nodes below the primary one. That is true of the graph, and "no property node" says what is missing.
- **A field whose section belongs to none of the word's concepts** is in no picture. "Node reduction" names it.
- **Cost.** `describe-atoms` does the work "Node reduction" does on opening, JSON Schema checks included, and one statement more. Not measured. Implementation measures it on a scratch stack.
- **On a phone** the Explorer's pages scroll sideways, since they are at least 760 px wide. The picture opens on what the screen shows.
- **Two stories change the same files.** `concept-health-audit` #1 also adds a read. The catalog doc, the CLI's skill file, `catalog-counts`, `explorerWords.js`, `explorerAddress.js` and `ui/vite.config.js` meet on the second merge.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `src/operations/catalog/graph/describe-atoms.js`; `src/operations/catalog/graph/_atomPlaces.js`; `src/lib/explorerWordAtoms.js`; `ui/src/pages/explorer/WordGraphical.jsx`.
- **Server, changed:** `_readiness.js` (`plan`) and `_atoms.js` (`readAtoms`' places), as Decision 3 says. `create-atoms.js` and `check-reduction-readiness.js` stay as they are.
- **The sets on the way** take one statement: from the sets that hold the word up through `IS_A_SUPERSET_OF`, each link once, then cut to those below the concept's superset. `placementGraph` won't do, since it holds only links at a superset or above one. A set with no tapestryKey is left out.
- **Explorer, changed:** `explorerAddress.js` (`NODE_TABS`), `WordTabs.jsx`, `WordPage.jsx` (`NonWordShell`), `explorerRoutes.jsx`, `explorerConceptGraph.js` (four kinds, `openingView`), `ConceptGraphCanvas.jsx`, `explorer-graphical.css` (their colors, Light and Dark), `PreviewPanel.jsx`, `explorerPanels.js`, `explorerWords.js` (AT1 to AT11), `ui/vite.config.js` (the alias).
- **Docs:** `docs/GRAPH_OPERATIONS_CATALOG.md` (a row, the name, the counts), `docs/STACK.md`'s count, `clients/cli/skill/SKILL.md`, the design handoff's § 4.
- **Product team's change, before the merge:** the family AT in the words file, and the tab in the design guide.
- **Tests that must change** (Phase 3): the suites that pin a word's two tabs, the reads the Explorer sends (`tapestry-explorer-wiring`) and `catalog-counts` GUARDED.
- **Stand-ins.** The graph in `test/helpers/atomsGraph.js` serves the server's suites. For the look by eye, a stand-in shaped like Holland Lop, by the fields its desktop session listed on 2026-12-23. The owner's look on his own instance is still to come after a push.

## Out of scope

- Story 4's names and page, creating Atoms from this tab, and what an Atom for a list looks like.
- Drawing several concepts at once.
- Moving any other read.

## Amendment 1 (ratified by the owner, 2026-12-23, from the review)

**Some lines over the picture could be false.** The members of `describe-atoms`' answer stay as they are.

1. **AT12, new:** "It has no Atoms yet, and none are proposed here." AT4 said "The dashed ones are proposed." with nothing dashed, for a word whose Atoms all go to another concept with the same key. AT5's second string said none of its fields could have an Atom when its Tapestry JSON couldn't be read, so nobody had looked.
2. **AT13, new, in place of X300 here:** "{n} of its Atoms belong to none of its concepts." · "1 of its Atoms belongs to none of its concepts." `unplaced` counts every Atom in no concept of the word's. X300 says such an Atom doesn't say its field, and after a word leaves a concept it does. "Node reduction" keeps X300.
3. **AT2** is left out when AT13 shows, since "the others" don't all have a concept then.
4. **With its Tapestry JSON missing or unreadable** a place says `no-atom`, not `not-filled`.
5. **A property node under two nodes for one field** has one row, and its Atom counts once. **What is inside a list** no longer makes a tree `too-large`, as in the checks of "Node reduction".
6. **The Atoms stand under the whole property tree,** and a line over an object finds itself a free height. Before, a line could run through the property or the Atom of another field.
7. **Tests:** WA-L16's "one says no field" now expects AT13, which changes a test the owner approved. WA-L18 to WA-L22 and DA20 to DA23 are new.

**Measured** on 2026-12-23, on Neo4j 5.26.10, the version the Dockerfile installs, in a cloud session and with stand-in data: Holland Lop's shape, nine Atoms in two concepts, takes 21 to 25 statements and about 90 ms each time after the first, with 178 nodes and with 50,178.
