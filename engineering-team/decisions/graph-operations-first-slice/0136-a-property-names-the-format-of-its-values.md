# ADR 0136: a property's own schema names the format of its enumerated values, rule 10 reads it, and one check at the end of a graph write keeps the format dependable

**Status:** Accepted (the owner, 2026-12-28, with the two story amendments). **Amendment 1 accepted** (the owner, 2026-12-28); it replaces both story amendments, fact 8 and Decision 7. **Amendment 2 accepted** (the owner, 2026-12-28); it corrects fact 3 and Option A on the primary property
**Date:** 2026-12-28
**Story:** `engineering-team/stories/graph-operations-first-slice/136-a-property-names-the-format-of-its-values.md`
**Design:** `docs/superpowers/specs/2026-12-28-enumerates-allowlist-design.md`, stage 1 (approved by the owner, 2026-12-28)
**Amends:** ADR graph-operations-first-slice/0019 Decisions 1, 4 and 6: a value may take another form than `tapestry:<tapestryKey>` where the property names one.

## Context

Paths are under `src/operations/catalog/graph/` unless said. No stack runs here, so facts come from the code, and from reads of staging.brainstorm.world on 2026-12-28.

1. **The link carries only its type** (ADR 0019 Decision 1). Rule 10 finds a concept's enumerated fields from it (`fieldsRead`, `_enumerations.js:329`), and accepts a value only as `tapestry:<tapestryKey>` (`refOf`, `:98`; `check`, `:521`).
2. **Rule 10 can already compare values with what elements hold.** For firmware's older links it reads every element of the source with its JSON and whether it counts for the owner (`sourceElementsOf`, `:429`), and takes the value at `sourcePath`. Where that is empty it falls back to a slug, then the name (`valueOfElement`, `:470`).
3. **A property's schema is its own to extend.** The property node keeps it as `property.schema`, and `P.commit` (`_properties.js:901`) copies it into the primary property and the JSON Schema. An unknown keyword such as `x-tapestry` is kept and ignored by the JSON Schema checker. Firmware's *property* concept takes any object there.
4. **What the source promises is in its JSON Schema.** On staging *rabbit breed* requires `rabbitBreed`, and in it `name`, `slug` and `description`, and declares `x-tapestry.unique: ["name", "slug"]`. Nothing in the graph operations enforces `unique`.
5. **Many operations can change the values a source gives:** create-element, update-node, add-to-concept, remove-from-concept, move-element, promote-to-concept, update-concept (a rename reaches the elements, ADR 0134), link-set, unlink-set and batch; and the property operations can change what its schema promises.
6. **Every graph write goes through one path** (`src/operations/write.js`). `attempt` opens the transaction, runs the write, or a batch's steps, and commits. The check wire already judges the whole transaction there. A dry run is rolled back inside `writeStep`, before `attempt` could look at it.
7. **Rule 10 takes no lock** (ADR 0019 Decision 8), so a rename of a breed and a new rabbit naming the old slug could each pass without seeing the other.
8. **`graph delete-node` already refuses to delete an element that a field names by tapestryKey** (`fieldValues`, `_removal.js:511`; the reason `field-value`). The story says such a delete is allowed today, which is wrong. See Story amendments.
9. **The Explorer's chooser always saves `tapestry:<tapestryKey>`** (`ui/src/pages/explorer/Chooser.jsx:184`), and `graph list-elements`, which fills it, doesn't give an element's fields.

## Options considered

### Option A: the format in the property's schema, rule 10 reads it, and one check at the end of the write path (chosen)

- **Pros.** The property records the choice, as the owner decided, and it reaches the primary property and the JSON Schema with no new code. One check covers every operation in fact 5, and any added later. Because it judges the whole transaction, a batch can rename a breed and correct its rabbits together.
- **Cons.** Every graph write that changes something pays for one more short read.

### Option B: the format on the `ENUMERATES` relationship, as firmware's older links carry `sourcePath`

- **Pros.** Rule 10 would read it with the link, in the read it makes already.
- **Cons.** The owner chose the property node. The JSON Schema wouldn't show the format, and ADR 0019's bare link would gain properties.

### Option C: Option A's format, with the dependability check inside each operation

- **Pros.** Each check sits beside the change it is about.
- **Cons.** Ten or more places to get right, and an operation added later would miss it. A batch would be judged step by step, so a breed in use could never be renamed.

## Decision

We chose **Option A**.

1. **The setting.** `x-tapestry.valuesFrom` in the property's schema holds a path into the source's JSON, starting with the source concept's key: `rabbitBreed.slug`. Without it, values are `tapestry:<tapestryKey>`. It means something only on a property with an `ENUMERATES` into it.

2. **`graph enumerate` gets an optional `format`.**
   - A path sets the format. `tapestryKey` takes it out. Left out, the format stays as it is.
   - `outcome` gains `format-changed`, for a link that was there and a format that changed. Making the link and naming a format in one call is still `enumerated`. A call that changes neither is `already-enumerated`.
   - The answer gains `format`, null for the tapestryKey. `allowed.elements` each gain `value`, exactly what a field should hold.
   - The change goes through `P.commit`, so it is recorded as `property-changed`, and the stored Tapestry JSON is refreshed as for any property write.
   - `graph unenumerate` takes the setting out with the link. An `x-tapestry` left empty goes too.

3. **What makes a format acceptable** is one function, used by `enumerate` and by Decision 6. In order:
   1. The source's JSON Schema has the path, starting with the source's key, and what is there has type string. Else `unknown-format`.
   2. Every step of the path is in its parent's `required`. Else `format-not-dependable`.
   3. The parent's `x-tapestry.unique` lists the field itself. Listing an object that contains it isn't enough. Else `format-not-dependable`.
   4. Each element that counts for the owner holds text there that isn't empty, and no two hold the same. Else `format-not-dependable`, naming up to 50 of them in `nodes`.
   5. The property can hold text or a list of text (today's `not-enumerable`), and its own schema accepts each value the source gives. Else `refuses-values`. For a list, each value is tried against its items.

   All are 409, and each says what to change and with which operation. `$ref` and `allOf` aren't followed. `refuses-references` is unchanged for a property with no format.

4. **Rule 10 reads the format.** Its first read of a concept's fields also gives each property's `valuesFrom`. For such a field, a value is allowed when it equals the text a counted element holds at the path. There is no fallback to a slug or a name. The refusal keeps its code, `value-not-allowed`, names the format, and lists up to 50 of the values allowed now. A `tapestry:` value there is refused like any other wrong value. `graph list-misfits` and `rules check-brain` use the same check, so they agree with no change of their own.

5. **A lock closes fact 7's gap.** create-element, update-node and add-to-concept lock the source concept's header before they run rule 10, when a field they write has a format. The check in Decision 6 locks the same header before it reads. So whichever comes second sees what the first one saved. Two writes that wait on each other are ended by Neo4j, and the write path already retries that.

6. **One check at the end of a graph write** keeps the format dependable. It lives in a new module, called by `attempt` once the write, or the whole batch, has made its changes, and by `writeStep` before a dry run rolls back.
   - It runs only for `graph` operations that recorded a change.
   - It reads the properties that have a format and a link: one short read. With none, it is done.
   - It goes on only for a source the write touched: its header, its JSON Schema, its superset or a set below it, or an element of either; or for a property whose own schema the write changed.
   - It compares the source as it is in the transaction with the source as last committed, read outside the transaction. **Only harm this write does is refused.** A duplicate that a change in trust scores brought in never blocks an unrelated write.

   | Code (409) | When the write would |
   |---|---|
   | `format-in-use` | make the format no longer acceptable by Decision 3's points 1, 2, 3 or 5 |
   | `value-missing` | leave a counted element with no value at the path |
   | `value-taken` | give two counted elements the same value |
   | `value-in-use` | change a value that elements of the property's concept hold, when no counted element gives it any more |

   Each names the property, and up to 50 nodes: the elements concerned, or those that hold the value. `value-in-use` gives the way on: a `graph batch` that makes the rename and corrects the holders in one call, or `graph enumerate` with `format: tapestryKey`. `tolerate` doesn't let these through: it is about the element being written, and this harm falls on others.

   `update-property`'s own check, `enumerated-field`, stays for a property with no format. For one with a format, this check decides.

7. **Deleting.** `fieldValues` also finds holders by the readable value, so `graph delete-node` refuses a breed that a rabbit names as `holland-lop`, as it refuses one named by its key. Taking an element out of the source without deleting it stays allowed, as it is for a key.

8. **Reads.** `graph describe-concept` gives `format` in a property's `enumerates`. `graph list-elements` takes an optional `valuesFor`, a property's tapestryKey, and then gives each element `value`: what that property should hold for it, or null when it has none. A property whose source isn't the concept listed is refused, `not-its-source`.

9. **The Explorer.** The chooser asks `list-elements` with `valuesFor`, saves the `value` it gets, and doesn't offer an element with none. So the format is worked out in one place, on the server. The edit form finds a saved value's name the same way. A rename refused with `value-in-use` says how many words still hold the old value, and names the first few.

## Story amendments (approved by the owner with this ADR, 2026-12-28)

1. **Out of scope, "Deleting a breed that rabbits still name. That is allowed today and reported afterwards, and stays so."** This was wrong (fact 8). It becomes: "Taking a breed out of *rabbit breed* without deleting it, while rabbits still name it. That is allowed today and reported afterwards, and stays so."
2. **AC4 gains a bullet:** "delete an element whose value is held, as `graph delete-node` already refuses when the value is a tapestryKey."

## Consequences

- Clover and Thumper fit *rabbit* as soon as the format is set, with no change to either.
- A readable value in use can be renamed, together with its holders, in one batch.
- Each graph write that changes something costs one more read. A write that touches a formatted source reads that source twice, and its holders when a value changed. Both must be timed on a real Neo4j at staging's size before review.
- A source with thousands of elements makes each write into it slower while a property relies on it. Stage 2's stored lists don't remove this.
- Operations whose dry run works in memory without writing don't show Decision 6's refusals in the dry run. The real call still refuses. Their help says so.
- Changes from an import, the older routes or trust scores aren't refused. `list-misfits` on the property's concept reports values that stopped being allowed. Nothing reports a duplicate until stage 2's rule.
- The path and `unique` test (Decision 3.3) means stage 4 needs `singular` declared unique inside `oKeys`, as the design says.
- **Firmware reinstall required?** No concept definition changes. The rulebook's text for rule 10 does, and with it that rule's firmware element, which a later install brings in.

## Implementation notes

- `_enumerations.js`: the setting's reader and writer; Decision 3's function; `fieldsRead` and `check`; `allowedOf`; the words. `FIELDS` gains the property's json tag.
- New `src/operations/formats.js`: Decision 6. `write.js`: `attempt` gives `writeStep` a list to add each step's changes to, a new one on each attempt, and calls the check before `CW.finish`.
- `enumerate.js`, `unenumerate.js`, `update-property.js`, `_removal.js`, `describe-concept.js`, `list-elements.js`, and the lock in `create-element.js`, `update-node.js` and `add-to-concept.js`.
- UI: `Chooser.jsx`, `EditWordFields.jsx`, `src/lib/explorerChange.js`, `src/lib/explorerWords.js`. `NewElementForm.jsx` and `ConceptFieldInputs.jsx` use the chooser as they do now.
- Docs: `docs/GRAPH_RULES.md` §10, then `node src/firmware/graph-rules.js`; `docs/GRAPH_OPERATIONS_CATALOG.md`; `BIBLE.md` §6; `clients/cli/skill/SKILL.md`.
- Existing suites that count a write's statements may see Decision 6's read. That is for the Tester to settle in Phase 3.

## Out of scope

The story's, as amended. Firmware's older links keep their own reading, fallback included.

## Amendment 1 (accepted by the owner, 2026-12-28, at Test Design)

Writing the tests showed that two facts in this ADR are wrong, and left two details to settle.

1. **`graph delete-node` doesn't refuse to delete an element that a field names.** Fact 8 is wrong: `fieldValues` is used by `delete-concept` and `delete-set` only. Run over the test graph, `delete-node` deletes a breed that a rabbit names by its tapestryKey. So:
   - The story keeps its first wording: deleting an ordinary breed that rabbits still name is allowed today, is reported afterwards, and stays so. This withdraws story amendment 1.
   - Deleting a breed that is itself a concept, such as Holland Lop, goes through `graph delete-concept`, which does refuse when a field names it by its tapestryKey. AC4's bullet becomes: "delete a concept whose value is held, as `graph delete-concept` already refuses when the value is a tapestryKey." This replaces story amendment 2.
   - Decision 7 becomes: `fieldValues` also finds holders by the readable value, so `delete-concept` refuses both. `delete-node` doesn't change.

2. **`graph batch` can't rename anything today.** It runs create-element, add-relationship and remove-relationship steps only. So the way on that Decision 6 gives for `value-in-use`, and the first two points of "Consequences" about renaming, need more than this ADR said:
   - `update-node` and `update-concept` become step kinds, each one row in `_batch.js`'s table, making no node. Holland Lop is a concept, so its rename needs `update-concept`, and a rabbit's breed needs `update-node`. Their refusals share no code at two statuses, and both are for the owner and admins, as the batch is.
   - `graph batch` gets an `afterCommit` that runs each step's own once the batch has committed, as `write.js` says a batch must. Without it, the stored Tapestry JSON of a renamed breed and its rabbits would stay old. This also brings the stored JSON up to date for create-element steps, which it doesn't today.
   - The rename comes first in the batch, then the holders, because each step is checked as it runs.
   - Without this item, the way on is four calls: set the format to `tapestryKey`, rename, set the format again, correct each holder. The holders don't fit in between.

3. **The Explorer's chooser sends `valuesFor` only when the property has a format** (Decision 9). With no format it works as it does today, so its requests and its tests don't change.

4. **What `value-in-use` answers**, for the Explorer to say it: `property`, a tapestryKey; `holders`, how many elements hold the value; and `nodes`, up to 50 of them as `{ tapestryKey, name }`. The other three codes give `property` and `nodes` the same way. The edit form's panel is a new entry, CH455, in the words file:
   - title: "{name} keeps its name"
   - sentence: "{n} words still use the name it has now: {names}. One graph batch can rename it and change them together." For one: "1 word still uses the name it has now: {names}. One graph batch can rename it and change that word together."
   - `{names}` is at most three names, then "and {m} more".

## Amendment 2 (accepted by the owner, 2026-12-28, at Implementation)

1. **The primary property doesn't hold the format.** Fact 3 and Option A say `P.commit` copies a property's schema into the primary property. It copies it into the JSON Schema only: the primary property lists its fields and their types (`viewOf` and `pieceOf`, `_properties.js`), never their schemas. The format stands in the property node and in the JSON Schema, which are the two places rule 10 and the reads need. Nothing in the design depended on the third.

2. **Older tests that pin exact lists gain what this ADR adds**, and nothing else about them changes: `enumerate`'s `format` input and repeat key, `list-elements`' `valuesFor` input and `value`, `describe-concept`'s `enumerates.format`, Decision 6's four refusals in the declarations of `create-concept`, `update-concept` and `promote-to-concept`, the one read Decision 6 adds to every graph write (counted for `link-set` and `unlink-set`), `formats.js` in the class-thread sweep's list, and the four codes' plain labels in the MCP bridge.
   - `create-concept` declares them because a new concept's own nodes become elements of firmware's concepts, such as *concept header*, and a property may take its values from one of those.

## Implementation notes, after review round 1 (2026-12-28)

- **Taking a format out through `update-property`** is refused `enumerated-field` when the property's schema couldn't then hold a tapestryKey reference, whatever it held before. A property that can hold one lets the format go, as Decision 6 leaves it; the help of `update-property` and `set-schema` says so.
- **The Explorer asks for a format's values from the owner's point of view** (Decision 9), since a breed by an author who doesn't count may repeat another's text, and would give it the wrong name. With no format it asks for everyone's, as before.
- **The end check reads a value's holders to the last**, 10,000 at a time. `delete-concept`'s search keeps its limit and says when it was cut.
- **The chooser that picks several** (ADR fibercode-v2/0008, on staging since this ADR) works the same way for a list whose property has a format.
