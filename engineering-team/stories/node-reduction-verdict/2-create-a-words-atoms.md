# Story 2: Create a word's Atoms

**Status:** Done
**Created:** 2026-12-22
**Type:** Feature

**Epic:** `node-reduction-verdict` (#2), `engineering-team/epics/node-reduction-verdict.md`
**Book:** `engineering-team/audits/node-reduction-verdict/book.md` (acceptance frame, last bullet)
**Loom:** none. The owner decides whether to file one.
**Builds on:** `node-reduction-verdict` #1, which says whether a word can be reduced.

## Background

Story 1 says whether a word can be reduced. This story is the first step that writes: a word that can be reduced gets its Atoms, its value nodes and the relationships between them. Nothing is stripped from it (owner, 2026-12-21), so it ends this step Pre-reduced, not Reduced.

On david.tapestry.ninja about 38 of 3,041 words can be reduced today. Together they have 339 fields with a value, all of them texts, and 274 different values.

### Settled by the owner, 2026-12-21

- The relationships are `IS_ATOMIZED_INTO` (word to Atom), `IS_AN_ATOM_OF` (Atom to property node) and `HAS_TAPESTRY_VALUE` (Atom to value node). None carries a property.
- The primary property gets no Atom of its own. The Atoms hang straight from the word.
- A field that is an object gets an Atom, which is atomized again. Only the Atoms at the ends have value nodes.
- Labels, `word.wordTypes` and `word.coreMemberOf` get no Atom.

### Settled by the owner, 2026-12-22

- **An Atom is not a word.** The concept for Atoms has no JSON Schema. For now a placeholder validation node stands in its place.
- **A tapestryKey is always a string:** "for now, it's a string." Whether a key can ever be another data type is left for later.
- **A value node's key is the value itself,** with no mark. "If you are about to create a node with tapestryKey="foo", and a node like that already exists, then you simply point to that node rather than making a new one." The deck's slides 9 and 10 show it with "Spot". So the node has that key from the start, with no temporary one.
- **What a Tapestry Value is.** "A neo4j node is a tapestry value node, and should carry the TapestryValue label, if and only if it is the target of a "has tapestry value" relationship." Tapestry Values have a concept of their own.
- **An edited word.** The "Node reduction" tab says its Atoms differ. They don't follow the edit.
- **A deleted word.** "We will refuse for now. In the future we will devise a method to reverse the process of reduction, but we don't do that yet." Until then a word with Atoms stays, and the Atoms of an edited word stay out of step with it.
- **The picture of the Atoms** comes after this story.

### What drafting reads from that

The owner approves these with the story.

- Only a text can be a value for now. A word with a number, a true/false, a null or an empty text among its fields can't be reduced yet. The check doesn't say so today, since none of the 38 words has one, so this story adds it.
- An optional field the word leaves out gets no Atom: there is no value to point to.
- A link is a text like any other. `sourceType` holds `tapestry:f7acfc0b-45f0-493f-95dd-646a192926c3`, which is no node's key, so it gets a value node. Its Atom does not point at the node "nostr".
- A value can be the key of a node that is no value node yet. In a watchlist for dlists, `conceptTapestryKey` holds `5cad8c24-77e3-4f93-bfa9-b501b2ceff64`, the key of the concept "rabbit breed". Its Atom points at that concept, which becomes a Tapestry Value and stays a concept.

### The first word

"Holland Lop, from 81b2ba84" (`0d14d876-e8de-4215-97c1-95eac123e459`) has nine fields: `slug`, `name` and `title` under `word`, and `name`, `slug`, `description`, `sourceType`, `bTag` and `bTagType` under `externalSource`. So it gets nine Atoms, nine value nodes and 27 relationships of the three types. Its `bTagType`, `pointer`, is shared by 25 of the 30 external sources, so the second one done would reuse that value node.

## User-facing description

As the owner or an admin of an instance, when a word's "Node reduction" tab says it can be reduced, I want to create its Atoms from that tab, so that each piece of its data is held in the graph itself, joined to its property and its value.

## Acceptance criteria

- [ ] **AC1. A word gets its Atoms.** Given a word that can be reduced, when the owner or an admin creates its Atoms from its "Node reduction" tab, then each field that has a value has one Atom, joined to the word (or to the Atom of the object it is in), to its property node, and to a value node or its own Atoms. Either all of it is made or none of it. Nobody else is offered this, and the server refuses them.
- [ ] **AC2. One value, one node.** Given two Atoms with the same text as their value, then both point to the same node, whose tapestryKey is that text. A node that already has that key is pointed to, whatever it is, and nothing about it changes but becoming a Tapestry Value.
- [ ] **AC3. Each is what its concept says.** Each Atom carries the label `Atom`, as in the owner's deck, and is an element of the concept *atom*. A node carries the `TapestryValue` label, and is an element of the concept *tapestry value*, if and only if a `HAS_TAPESTRY_VALUE` relationship points to it.
- [ ] **AC4. The word is unchanged.** Its labels, properties, tags, other relationships and its entry in the Tapestry LMDB are the same as before.
- [ ] **AC5. The Atoms hold the same data.** After the Atoms are made, the tab says how many there are, and whether the JSON rebuilt from them matches the word's own data and, with what the graph rebuilds put back, fits each of its JSON Schemas.
- [ ] **AC6. The tab says when they differ.** Given a word whose Atoms are made, when the word is edited, or a property node or value one of its Atoms points to is changed or removed, so that the Atoms no longer hold the word's own data, then the tab says so and names each field that differs. The change itself is not held up, and the Atoms stay as they are.
- [ ] **AC7. Again changes nothing.** Creating the Atoms of a word that has them makes nothing, records nothing, and says so. When they differ from the word, it says that too, and still changes nothing.
- [ ] **AC8. A word that can't be reduced is refused,** with the reasons its tab gives, and nothing changes. A value that isn't a text is one of those reasons.
- [ ] **AC9. A word with Atoms can't be deleted.** Every operation that would delete it refuses, saying it has Atoms, and nothing changes.
- [ ] **AC10. An Atom or a value node is never shown or counted as a word** for being one. A Tapestry Value that is a word already, such as "rabbit breed", stays one.
- [ ] **AC11. An instance that isn't ready says so.** Where the two concepts or the three relationship types are missing, creating Atoms is refused, naming what is missing, and nothing changes.

## Concepts touched

Handles take the instance's assistant key, resolved at runtime. The keys below are david.tapestry.ninja's, the only instance with the two new concepts and the three types.

- `39998:<SBA>:atom`, `81bf9037-99f2-4dcc-8e02-1e9a1dfcb7af`: each Atom is an element. It isn't under *word*, and has a placeholder validation node (`05b441a1-9e2d-4271-aac4-29e8329b6d17`) instead of a JSON Schema. `create-element` refuses to add an element to such a concept.
- `39998:<SBA>:tapestry-value`, `7d1bf656-2af5-4078-8fb2-1110b49c01bf`: each value node is an element. It is made the same way, with a placeholder validation node (`e7b737e2-0926-4eac-abc7-25dea26edfe3`).
- `39998:<SBA>:relationship-type`: declares the three types.
- `39998:<SBA>:property`: each Atom points to a property node.

## Out of scope

- Taking a word's Atoms out again, or reversing any step of a reduction (owner, 2026-12-22). Until then, undoing a run made by mistake takes restoring a backup.
- Stripping anything from a word, and anything about its nostr facts. For that step to settle: an Atom whose value is another node's key loses its value if that node is deleted. Nothing is lost while the word keeps its own properties.
- The picture of the Atoms. It comes next, as its own story.
- Lists, values too long to be a key, and values that aren't texts.
- Creating the Atoms of many words at once. One word first, checked with the owner.
- Putting the two concepts and the three types on any other instance, or in firmware.
- What the two placeholder validation nodes will check.
- Which copy of a piece of data wins in general.
- The other words' obstacles: the concepts whose JSON Schema nodes fail one of their own JSON Schemas.

## Open questions

None. The new words on the tab come to the owner with the ADR.

## Deviations

Small judgment calls made in Implementation, inside the ADR:

- **The rulebook says it in its opening part, not in the entries.** The ADR lists `docs/GRAPH_RULES.md` for the three rules. Each entry's words are written into `firmware/active/concepts/graph-rule/elements/`, and a test fails unless they are, and this story changes nothing in `firmware/`. So entries 2, 8 and 12 are as they were, and a paragraph above entry 1 says what changed. It names rule 1 too, whose "random v4 UUID" isn't so for a value node's key.
- **The walks between a property node and its concepts stop after 1,000 steps,** the limit the check's walk down has already. Where property nodes sit under several others the ways multiply, and a public read runs this. The limit doesn't hold for the places where the word has a field: since the third review those are all followed, and first, so each node the check finds is found here.
- **A concept that holds only value nodes kept its marks column** when the story shipped, each cell reading "No mark". Nothing asked for a check there, so the page never learned that the concept has no JSON Schema. Fixed since: see "After staging".
- **After a refusal, "Create its Atoms…" shows again** under the panel, so the reader can ask once more without leaving the tab.
- **Pointing an Atom to a node that was there isn't a firmware edit.** `src/operations/catalog/lifecycle/_edits.js`, which the ADR doesn't list, now counts the change `value-node-shared` for nothing. The node gains a label and a membership, neither of which a firmware install compares. Counted, it could stop an install over a node nobody edited.
- **The brain rules' R2 names the three types.** `src/operations/brain-rules/r2.js`, which the ADR doesn't list, holds the relationship types the software writes and firmware v1.0.0 doesn't declare, each with what writes it. The three types of Atoms are among them now.
- **After the first review,** Amendment 1 of the ADR settles sixteen changes. The test plan's "Review round 1" says which test covers each.
- **After the second review,** Amendment 2 settles thirteen more. The test plan's "Review round 2" says which test covers each.
- **After the third review,** which found some of those thirteen not wholly fixed, they were finished under the same yes. Points 4, 5, 7 and 9 of Amendment 2 say it as it is now, and the test plan's "Review round 3" which test covers each.

### Two older tests stood in the way

Found when the suites ran in the branch, where git history is at hand. Both went back to Test Design, and changed at the owner's word on 2026-12-22 ("Change both tests"):

- `test/operations/graph/firmware-from-list.test.js` WT1 lets `src/operations/rules/word-types-hold-concept-keys.js` change by one line only (ADR graph-operations-first-slice/0110, ruling 4). ADR 0002 Decision 6 changes two others, which it now allows.
- `test/operations/lifecycle/firmware-edits.test.js` FE17 asks that each change kind be classed in its table, which lacked `atom-created`, `value-node-created` and `value-node-shared`.

### Tried on a real Neo4j and in a browser

On 2026-12-22, on a scratch instance of this branch, since taken down:

- **The write:** a made-up word with an object field got 11 Atoms and 9 value nodes in 143 ms. Its node, relationships, tags and stored Tapestry JSON were the same before and after. A dry run kept nothing, and a second call changed nothing.
- **At the same moment:** two calls for one word made its Atoms once, and two words with values in common shared their nodes.
- **Refusals:** an instance without the concepts and types; a word that can't be reduced; deleting a word with Atoms; editing or deleting an Atom; putting a word in *atom*; taking a node out of *tapestry value*; and adding an `IS_ATOMIZED_INTO` by hand. All but the first two were checked to change nothing.
- **Firmware:** `lifecycle seed-firmware` and a full install with `undoFirmwareEdits` both left every Atom, value node and relationship as it was.
- **By eye:** the section, the card and the toast in light and in dark, at 760 px, and the section and card at 1,280 px in light; a word edited since; an Atom's page; the Elements tabs of both concepts; and a refused delete.
- **After staging was merged in** (`d8410b4d1`; one conflict, in `SetsList.jsx`): the UI built, 390 suites passed one by one, the check on a fresh scratch instance passed again, and the Sets tab was looked at for an ordinary concept and for *tapestry value*. The full `npm test` wasn't run, since this Mac's local instance holds live agent memory; CI runs it on the pull request.
- **With the second review's fixes,** on 2026-12-23, on a fresh scratch instance: the first two checks passed again. A null where a value's node is gone differs. With *atom* or *tapestry value* under *word*, nothing is made, and the answer says why. A set linked under *tapestry value* before takes no node until `unlink-set` frees it. With ten pairs of property nodes over one, a word got its Atoms in 141 ms. In a browser, *tapestry value* offered neither "New set" nor "New element", with its links read held back too, and "Check again" kept the focus. That last look found the focus lost, since fixed.

### After staging: the page of *tapestry value*

Seen on david.tapestry.ninja on 2026-12-23, once *tapestry value* had its first nine elements. Its Elements tab read "The words that belong to the concept **tapestry value**, each with the result of its check.", though a value node is no word. The Deviation above had recorded the marks column that stayed, and missed what the sentence over it says.

- **The cause:** the page learns whether a concept has a JSON Schema from the answer to `graph check-elements`. That takes UUIDs alone, so a value node's key is never sent, and with nothing else to ask for no request went out.
- **The fix:** with value nodes alone, the page asks for the concept's own key. The operation takes it, checks nothing, and answers with the concept's JSON Schemas. With none, the tab reads like *atom*'s: "The concept **tapestry value** has no JSON Schema, so nothing checks its elements from here.", with no marks column. No words are new. A concept of value nodes that had a JSON Schema would keep the sentence it has today.
- **What stays:** the old sentence stands until the answer comes, and while a failed check waits for "Try again", as on every concept's Elements tab (ADR `tapestry-explorer-read/0007`, Decision 4). It also stands over *atom* or *tapestry value* with no elements.
- **Seen in a browser** on 2026-12-23, from a local build whose reads david.tapestry.ninja answered: *tapestry value*, at full width and at 760 px; *atom*; *external source*, whose 30 words keep their marks; and a check made to fail, then "Try again".
- **Its test:** MK23 in `test/tapestry-explorer-marks.test.js`. MK22 now asks that no value node's key is sent, rather than that nothing is.

## Linked artifacts
- ADR: `engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md`, with Amendments 1 and 2
- Test plan: `engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md`
- Review: `engineering-team/reviews/node-reduction-verdict/2-create-a-words-atoms.md`
- Review of the fix after staging: `engineering-team/reviews/node-reduction-verdict/tapestry-value-page-caption.md`

## Evidence

**On staging (2026-12-23, UTC).** At the owner's "Yes.", which also approved the sentence X303, the story merged into staging at 13:08:36 UTC as `632cd9f1e` (TapestryProtocol/tapestry#611).
- **Before the merge:** CI passed on `a7e22d29d`, the six `stack-free-part` jobs and `stack-free` (run 51336581110). Staging's safe-to-merge check answered safe.
- **The deploy:** run 51340007586 succeeded in 2 minutes 27 seconds.
- **The smoke test:** passed.
  - Every page and public API answered 200, apart from `get-user-data`'s expected 504.
  - The served API docs list 93 operations, where there were 92. `graph/create-atoms` is the new one, and none is gone. A signed-out call to it is refused with 401.
  - Staging serves `index-T5Qcc5DG.js` (before: `index-D5kYNtXT.js`).
- **In a Chrome session signed in on staging:** the tab draws for "Rover", which can't be reduced, and for "wot.grapevine.network" (`1d9b5b14-b5ad-4326-b29f-91deac223f41`), which can. The second one's dry run is refused, naming the two concepts and three relationship types staging doesn't have (AC11). "Check again" keeps the answer in view. The console showed no errors.

**On david.tapestry.ninja (2026-12-23, UTC).** The hosted instances took staging's code at the owner's "Update now" (run 51344110610, at `aef784ae4`). At "Backup, then create.", Holland Lop (`0d14d876-e8de-4215-97c1-95eac123e459`) got its Atoms.
- **The backup:** `20261223T134845Z-58892fbf`, with 29,916 nodes and 28,877 relationships, and no warnings. The graph was offline for 62 seconds.
- **The write,** at 13:50:24 UTC, as an admin: change `a12cbd5a-ce03-4567-a184-a14bfd2eb363`. It made 9 Atoms and 9 value nodes, with 27 relationships of the three types, and shared none (AC1).
- **The word is unchanged (AC4).** Its labels, its properties, every other relationship and its stored Tapestry JSON read the same before and after. The graph gained 19 nodes, the 18 and the change entry, and 45 relationships.
- **The labels (AC3).** The 9 nodes labelled `TapestryValue` are the 9 that `HAS_TAPESTRY_VALUE` points to. None of the new relationships has a property.
- **The Atoms hold the same data (AC5).** The JSON rebuilt from them matches the word's own, and fits both its JSON Schemas.
- **Again changes nothing (AC7).** A second run answered `already-atomized`, with no change entry.
- **It can't be deleted (AC9).** A dry run of the delete answered `blocked`, with `has-atoms`. Only the dry run was tried.
- **The rules.** `rules check-brain` names none of the new nodes or relationship types. Its rule R7 names *atom* and *tapestry value* themselves as `not-validated`, since the owner gave them no JSON Schema.
- **In Chrome:** the tab reads "Its Atoms · 9", with both checks passing. The Elements tab of *atom* lists nine rows that read "no name of its own". That of *tapestry value* lists the nine values, under the sentence "After staging" is about. The console showed no errors.
- **The owner looked,** the same day: "Holland Lop's atoms look right. But we can wait to advance it to production."

**Not seen on a live instance:** two Atoms sharing one value node (AC2), and a word edited after its Atoms were made (AC6). Holland Lop's nine values all differ, and it hasn't been edited since. The suites and the scratch instance cover both.

**Not on production,** at the owner's word. No other word has Atoms.
