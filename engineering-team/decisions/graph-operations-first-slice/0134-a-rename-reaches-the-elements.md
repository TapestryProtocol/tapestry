# ADR 0134: a rename changes its elements' stored names in its own transaction

**Status:** Accepted (the owner, 2026-12-24: "Build as drafted")
**Date:** 2026-12-24
**Story:** `engineering-team/stories/graph-operations-first-slice/134-a-rename-reaches-the-elements.md`
**Builds on:** ADR graph-operations-first-slice/0020 Decision 8 (an element's word block is named for its concept), 0016 Decision 9 (the rename rule), 0133 (a rename refreshes what it changed); ADR tapestry-explorer-change/0020 (`refreshFromGraph`)
**Read at:** staging 979547a81

## Context

1. `elementJson` (`_elements.js`) writes `word.name` "<singular>: <name>" and `word.title` "<title>: <name>" when `create-element` makes an element. `update-node` follows the element's own rename there. Nothing follows the concept's.
2. 62 of firmware 1.0.0's 88 element files are named the same way.
3. `update-concept` holds the concept lock and the header's lock, which `create-element` and `update-node` take too, but not its elements' locks. `add-to-concept` through another concept writes an element's JSON without this header's lock.
4. `refreshFromGraph` reads and compiles each concept's JSON Schema again for each node. `deriveAll` shares one judge over its pass.
5. Production's derive passes ran at 12 to 62 ms a node (ADR word-property-nodes/0001).

## Options considered

### Option 1: in the rename (chosen)
The elements change in the concept's transaction. Their stored JSON is rebuilt after the commit, before the answer.
- For: never two names in the graph; one call to repeat.
- Against: the caller waits for every element.

### Option 2: afterwards, in the background
- For: the rename answers at once.
- Against: old and new names mix for a while, and a restart partway leaves them mixed with nobody told. It needs a job, a way to see it and a way to resume it.

### Option 3: don't store the concept's name in an element
- For: a rename never touches an element.
- Against: a new convention that firmware doesn't follow, and a one-time change to every element. The owner chose to keep the name.

## Decision

**Option 1.**

1. **Which elements.** Every node the concept's class thread reaches, in its superset or any set below, whose author is one of the instance's own keys (`ownKeys`: its assistant's and its owner's).
2. **Which values.** `word.name` and `word.title`, each judged by itself, and each only when it is exactly a name the concept has held (for the title, that name's title), then ": ", then the element's name. An element whose `word.slug` starts with another concept's slug and `--` was made there, and stays.
3. **Names the concept has held.** Its name before the call, and the earlier ones in its `concept-updated` change entries; its slugs likewise, with the one it was made with.
4. **Locks.** The elements are locked before their JSON is read. `update-node` takes an element before the header, so the two can deadlock; Neo4j then stops one, and the driver runs it again.
5. **Writes.** The JSON changes go in batches of 1,000 inside the one transaction.
6. **After the commit** the elements join the list `refreshedList` takes. `refreshCopies` shares one judge over its list.
7. **An unchanged call** compares each element's stored name and title with the graph's and refreshes only those that differ. An element with no stored entry isn't behind because of a rename, and is left.
8. **The change entry** gains `elements-renamed`: `concept`, `nodes`, `count`, `was` and `now`, one for each name the elements held, so an ordinary rename has one. The answer gains `elementsRenamed`, and `letterOutOfDate` counts elements that have a letter.
9. **Marked fields.** When *word*'s `name` or `title` is marked, its copy on each element changed follows in the same write, recorded as `copies-set`.

## Consequences

- Old and new elements of a renamed concept read the same way, and a concept renamed before this is mended by its next rename or by its own names.
- **Time.** For each element: 1 value in a bulk write, then 6 reads, 1 graph write and 1 store write after the commit. Measured times are in the review record.
- **An admin's rename is refused more often.** The entry names each element, so the protection check judges it: when one is also in a concept the owner protects, an admin's rename needs the owner's ruling. The owner's rename lands. This is ADR 0133 Amendment 1, item 2, for elements.
- **Atoms fall behind.** An Atom holds a copy of the stored name, so a renamed concept's words that have Atoms read as not matching, as after an edit to their fields. No operation updates Atoms yet.
- **Firmware's concepts,** with firmware safety off: their elements follow, and each counts as a firmware edit.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/operations/catalog/graph/_elements.js`: `followConcept(json, …)`, in memory: the rule of Decision 2.
- `src/operations/catalog/graph/update-concept.js`: the reads, locks and writes, the entry, the answer, the description.
- `src/operations/catalog/graph/_refresh.js` and `src/lib/tapestry-derive.js`: the shared judge.
- Docs: BIBLE §29 "What a write does after it commits"; the `update-concept` row of `docs/GRAPH_OPERATIONS_CATALOG.md`; `src/operations/changes.js`'s header.
- `test/operations/lifecycle/firmware-edits.test.js`: `elements-renamed` joins `KINDS`.
- Not touched: `create-element`, `renameRows`, `firmware/`, `ui/`, the older signed route.

## Out of scope

As the story says.

## Amendment 1: what the build and its review changed (2026-12-25)

Reported to the owner with the build; the owner's word on it is recorded in the story.

1. **Made in another concept.** Decision 2 told this by the slug alone. Two concepts can hold one slug (ADR 0103), and one can take a name another gave up, so an element made in the second and shared with the first was renamed with the first. The element's address tells it surely, and never changes: `create-element` ends it in the hash of its concept's address (`childDTag`), so an element whose address ends in this concept's hash was made here, and one that ends in the hash of another concept the graph holds stays (RE23, RE28). Where an address says nothing, as one given by hand or ending in a date (RE32), the word block tells: Decision 2's slug, and the key that comes first after `word` in its `wordTypes`, which is the maker's (RE29). A header that holds no key is judged without that key, since it moves with the name (RE30).
2. **Firmware's own nodes.** Their author is the assistant, so Decision 1 took them in when one had been added to an own concept. While firmware safety is on they stay, as `graph update-node` refuses the same change (RE24). The installed-firmware record, an element of firmware's concept *graph*, stays with it off too, since only an install changes it (RE31).
3. **One name, two titles.** When a header's title was written by hand, a call that changed nothing gave its elements that title, and recorded a change whose old and new names were the same. Only a name the concept no longer has is mended now (RE26).
4. **The name it holds beside another change.** The Explorer's form gives the name and the plural together. Decision 7's mending and retrying now happen whenever the call gives the name the concept holds, with or without another change (RE27).
5. **An admin's repeat** of a concept's own names could only answer `unchanged` before. It is refused `protected-concept` when it would mend an element of a concept the owner protects, and so is a change of the plural alone from the Explorer's form, which sends the name as well.
6. **An element whose json tag is an `lmdb:` reference** and that holds an old name gets its JSON written into the tag, with what the store had derived for it, as `graph update-node` does. When the store's entry was not written by the derive step, the refresh keeps it, and the answer names that element in `cacheNotRebuilt` each time.
7. **The loops sweep.** `update-concept` now walks a class thread, so `test/operations/graph/loops-sweep.test.js` lists it and has a call of it (SW49): a second existing suite that changes, beside `firmware-edits`.
8. **What a repeat retries.** Decision 7 goes by the stored name and title. When only the date on the node failed to be written, the stored JSON is right, and a repeat doesn't write that date again.
