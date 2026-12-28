# Allowed values that follow ENUMERATES: design

**Date:** 2026-12-28
**Status:** Approved by David on 2026-12-28 ("Approve & write story")
**From:** a design conversation with David, 2026-12-26 to 2026-12-28

## Intent

When a concept's elements are the allowed values of another concept's property, the JSON Schema should say so and check it. Dog breeds are the allowed values of a dog's `breed`. Concepts are the allowed values of a word's `wordTypes`.

One `ENUMERATES` relationship, from the source concept's superset to the property node, should be all it takes. The list of allowed values follows from it and keeps itself up to date. Nobody maintains it by hand.

The two worked examples are on staging.brainstorm.world and david.tapestry.ninja:

| Example | Property | Source | Value a word holds |
|---|---|---|---|
| Default | `dog.breed` | dog breed | `tapestry:<tapestryKey>` |
| Readable | `rabbit.breed` | rabbit breed | `holland-lop` |

## What David decided

1. **`word`'s JSON Schema checks `wordTypes` against an allowlist**, as well as asking that it isn't empty. The list comes from the superset of the concept of concept headers, through `ENUMERATES`.
2. **The method is general.** It works for any `ENUMERATES`, not for `wordTypes` alone.
3. **The tapestryKey is the default format**, because it is the only one every element is sure to have.
4. **A readable format is allowed only when the source concept makes that field required and unique.**
5. **The property node records the choice of format.**
6. **The list travels in four steps:** superset, property node, primary property, JSON Schema. The superset lists tapestryKeys. The switch to a readable value happens at the property node.
7. **Dog breed and rabbit breed come first**, `wordTypes` after.

## What exists today

- **The link works.** `graph enumerate` makes it, and both examples have it on both sites.
- **Writes are checked against the live graph.** Rule 10 (`enumerated-value-allowed`) looks up the source's elements each time an element is written, from the owner's point of view.
- **Only the tapestryKey format works on a property node.** So rule 10 reports Clover (`holland-lop`) and Thumper (`dutch`) on both sites.
- **An older form of the link has a format.** Firmware's links run to the JSON Schema node instead, and carry a `sourcePath` such as `conceptHeader.oKeys.singular`. Rule 10 reads those, except the one for `word.wordTypes`.
- **Step 1 exists.** A superset's stored Tapestry JSON lists its elements by tapestryKey, with a slug beside each. It isn't rebuilt by every write that adds or removes an element.
- **Steps 2 to 4 don't exist.** No property node, primary property or JSON Schema gets the list. Firmware's install used to copy one into the JSON Schema, where it went stale.

### Would the `wordTypes` allowlist reject anything now?

Counted on 2026-12-28, from the owner's point of view:

| | staging | david |
|---|---|---|
| Words | 797 | 3,164 |
| Concept headers, each with its own key | 54 | 95 |
| Words with a word type that names no concept | 0 | 1 |
| Words with no readable word types, so not counted | 50 | 51 |

The one is Rover on david, whose word types include `goldenRetriever`. On staging golden retriever is now a concept, so there it passes.

## The main choice: where the lists are kept

### Approach 1: in each node's own JSON

The list is written into the property node, the primary property and the JSON Schema, in Neo4j.

- **For:** it's the most literal reading of the four steps.
- **Against:** adding one dog breed becomes an edit to `dog`. Each such edit makes a history entry and puts dog's published letter out of date. For `wordTypes`, every new concept would edit `word`, which is firmware's and is locked while firmware safety is on. A firmware install would then find `word` changed on every instance. ADR graph-operations-first-slice/0019 turned this approach down for related reasons.

### Approach 2: in each node's stored Tapestry JSON (recommended)

The superset's list is already kept this way: worked out from the graph and stored in the Tapestry LMDB, not in the node's own JSON. The other three steps would do the same.

- **For:** you see the list on all four nodes in the Explorer's Tapestry JSON view. Adding a breed edits no other node, needs no unlocking and puts no letter out of date. A lost or damaged list can always be rebuilt from the graph.
- **Against:** a reader of the node's own JSON, or of its published letter, sees the format setting but not the list.

### Approach 3: no lists, only the live check

- **For:** it's the smallest change. Only the readable format is added.
- **Against:** it doesn't do what David asked. The JSON Schema would never show or check the allowed values.

**Recommendation: approach 2**, with the live check kept as the judge of every write.

## The design

### 1. The format setting

The property node's schema gets one optional entry:

```json
"breed": { "type": "string", "x-tapestry": { "valuesFrom": "rabbitBreed.slug" } }
```

- **Left out:** values are `tapestry:<tapestryKey>`, as now.
- **Present:** each value is what the source element's JSON holds at that path.

The setting is part of the property's own JSON, so it reaches the primary property and the JSON Schema as every other part of a property does. It is set with a new optional `format` input on `graph enumerate`. Calling that again on a linked property changes its format. `graph unenumerate` removes the setting with the link.

### 2. When a readable format is accepted

`graph enumerate` refuses a format, and says why, unless all of these hold:

1. The source's JSON Schema has a field at that path, holding text.
2. Every step of the path is required.
3. The field is declared unique in the source's `x-tapestry.unique`.
4. The elements that count from the owner's point of view each have a value there, and no two share one.

The first three are what the concept promises. The fourth checks that the promise is true today, because nothing enforces `x-tapestry.unique` in general.

Checked on staging: `rabbitBreed.slug` meets the first three, and its three elements have different slugs. `dogBreed.slug` would qualify too, but dog breed stays on the tapestryKey as the example of the default.

**Keeping the promise.** While a property uses a field as its format, these are refused: removing that field from the source's schema, making it optional or no longer unique, leaving it empty on an element, and giving two counted elements the same value. If a change in trust scores brings in a duplicate, nothing is refused. The value stays allowed, and `graph list-misfits` on the source reports the clash.

### 3. What a write checks

Rule 10 stays the judge of every write, against the live graph. It learns the format: with `rabbitBreed.slug`, `holland-lop` is allowed, and `holand-lop` or Holland Lop's tapestryKey is refused. The refusal lists the values allowed.

A stale list therefore never refuses a good value or lets a bad one in through a graph operation.

### 4. The lists

| Step | Node | What its stored Tapestry JSON holds |
|---|---|---|
| 1 | Superset | its elements' tapestryKeys, as today |
| 2 | Property | the tapestryKey, value and name of each element that counts for the owner |
| 3 | Primary property | the allowed values |
| 4 | JSON Schema | the allowed values |

At steps 3 and 4 the values take the ordinary JSON Schema form:

```
dog.breed:    {"oneOf": [{"const": "tapestry:ce0546cb-…", "title": "golden retriever"}, …]}
rabbit.breed: {"enum": ["belgian-hare", "dutch", "holland-lop"]}
```

`graph check-validation` and `graph check-node` already read JSON Schemas from the stored Tapestry JSON. So they will check words against the list with no change of their own.

- The list is built from nothing each time, so an old value can't survive a rebuild.
- An empty source gives an empty list, which allows no value.
- A source with more than 1,000 counted elements gets no list, and the JSON says so. Rule 10 still checks its values.

### 5. Keeping the lists up to date

After any graph operation that changes a source's elements, or a value they give, the four nodes are rebuilt in order, once the write has landed. That covers creating, adding, removing, deleting, promoting and renaming elements, linking and unlinking sets, and creating a concept.

If a rebuild fails, the write still stands, and its answer names the nodes left behind, as answers do today.

Changes made another way, such as an import, today's older routes or new trust scores, aren't seen at once. A new graph rule reports a list that differs from the graph, and `rules repair` rebuilds it.

### 6. Renaming

A tapestryKey survives a rename. A readable value doesn't: renaming Holland Lop's slug would leave Clover pointing at nothing. So changing a value that other elements hold is refused, and the refusal names them. The owner changes them first, or switches the property to the tapestryKey.

`wordTypes` is the exception. Renaming a concept already updates its elements' word types (ADR graph-operations-first-slice/0134).

### 7. `word.wordTypes`

It uses the same method, with format `conceptHeader.oKeys.singular`. Three things are particular to it:

- **Uniqueness.** The concept header's JSON Schema declares the whole `oKeys` object unique, not `oKeys.singular`. That declaration has to be added to firmware first.
- **A second author's concepts.** A node can belong to a concept that doesn't count from the owner's point of view, so its key isn't on the list. On a write, a key is allowed when it is on the list or when the node really is in that concept.
- **`word` as a target, concept headers as the source.** Every new concept rebuilds `word`'s list. Only stored copies change, so `word` itself isn't edited.

Rule 12 stays as it is. It finds word types that are missing. The allowlist finds ones that name no concept.

**A node's place in the graph remains the authority on what type it is.** `wordTypes` is a written copy of that, and the allowlist only checks that each entry names a real concept.

### 8. The older links

Dog has two links on both sites: the new one, and firmware's older one to its JSON Schema node, which expects `goldenRetriever`. The two contradict each other, so no value of `breed` can satisfy both. `graph unenumerate` learns to remove the older form.

`dog` and `word` move to the new form in the firmware files too, so a reinstall doesn't bring the older links back. The other three firmware links (`graph.graphType`, `property.type`, `relationship.relationshipType`) stay as they are.

## What this reopens

| Earlier decision | What changes |
|---|---|
| ADR graph-operations-first-slice/0019 (18 November): no copy of the allowed values is kept | Copies are kept in the stored Tapestry JSON. The node's own JSON still has none, and the live check still decides |
| ADR graph-operations-first-slice/0122 (11 December): rule 10 doesn't refuse an unknown word type | It does, once stage 4 lands |
| ADR graph-operations-first-slice/0104, Decision 20: `word`'s list is set aside when judging fit | Unchanged for the old installed list. The new list isn't in the JSON that check reads |

## Order of work

Each stage is its own story, with its own approval, and is useful alone.

1. **The readable format.** Sections 1, 2, 3 and 6. Clover and Thumper then fit `rabbit`.
2. **The lists.** Sections 4 and 5. The four nodes show them, and the JSON Schema checks them.
3. **Dog's older link.** Section 8. Rover's `goldenRetriever` becomes golden retriever's tapestryKey, and Rover then fits `dog`.
4. **`word.wordTypes`.** Section 7.

Before stage 4, Rover's `goldenRetriever` word type on david needs removing, or golden retriever promoting there.

Repairing missing word types on both sites is separate. It only adds real concept keys, so it can happen at any time, with David's yes and a backup for each site.

## Not in this design

- **`graph.graphType`.** It belongs to the parent session, and could use the same method later.
- **Publishing.** Nothing here signs or sends anything.
- **Enforcing `x-tapestry.unique` everywhere.** It's enforced only where a property relies on it.
- **Filtering for another person's point of view.** The lists are the owner's view, as rule 10 is today.

## Calls I made, approved with the design

1. The lists live in the stored Tapestry JSON, not in each node's own JSON (approach 2).
2. Renaming a readable value that is in use is refused, rather than carried through to the elements that hold it.
3. A source with more than 1,000 elements gets no list.
4. The setting is named `x-tapestry.valuesFrom`.
