# ADR 0003: A new concept requires only an element's name and slug

**Status:** Accepted
**Date:** 2026-12-14
**Story:** `engineering-team/stories/tapestry-explorer-change/3-concept-requires-name-and-slug.md`
**Amends:** the schema `graph create-concept` makes (`conceptNodes` in `src/operations/catalog/graph/_concepts.js`), which earlier ADRs of graph-operations-first-slice took as given. No decision of theirs names the required list as a choice; this ADR records it as one.

## Context

`conceptNodes(names, …)` builds the nodes `graph create-concept` writes. Two of them hold the required list for an element's section:

- the JSON schema word's `jsonSchema.properties.<key>.required`: `['name', 'slug', 'description']`, with `properties` `name`, `slug` and `description`, each `{ type: 'string', … }`, and `x-tapestry.unique: ['name', 'slug']`;
- the primary property word's `property.required`: the same list, with `properties` of the same three fields.

`graph create-element` fills `name` and `slug` and validates the element's JSON against each concept's schema, refusing `invalid-fields` with the failed keyword. So an element of a new concept needs `fields.description`. `create-concept.js`'s description says so in words. The primary property's `required` is a record: `_properties.js`'s `requiredIn` reads a parent's piece's `required`, or, in the old shape, a node's own `property.required === true`, never this list; `list-properties` gives each property's `required` from the schema.

Vinney's ruling (2026-12-14, on Loom A12.4): a concept has its own description; each element need not.

`conceptNodes` has two other callers. `src/firmware/target.js` builds firmware's own concepts with it, the nodes `lifecycle seed-firmware` writes and compares against what an instance holds. `renameRows` builds a concept's nodes under its old and new names to see what a rename changes. And test/operations/graph/create-concept.test.js CC2 holds what `graph create-concept` makes to what the older route `POST /api/normalize/create-concept` makes, JSON text and all; that route also makes the seed's beagle, which about 45 tests in 27 suites rely on requiring a description.

## Options considered

**A. Drop `description` from the required list; keep it a property (chosen).** An element may give a description, checked as text, and need not.

**B. Drop `description` from the schema altogether.** Rejected: elements made today hold one, the Explorer's forms show the schema's properties as the fields to fill, and a description given would no longer be checked as text.

**C. Rewrite the schemas of concepts that exist.** Rejected by the task: concepts made before keep their schema until someone lifts the requirement (A12.5's offer, or A12.9).

## Decision

**1. The schema.** `conceptNodes` takes `requires`, the fields an element's section must hold. Left out, it is `ROUTE_REQUIRES`, `['name', 'slug', 'description']`, today's list. `graph create-concept` passes `NEW_CONCEPT_REQUIRES`, `['name', 'slug']`. The section's `properties` keep `name`, `slug` and `description` as they are; `x-tapestry.unique` stays `['name', 'slug']`.

**2. The primary property.** Its `property.required` is the same `requires`, its `properties` unchanged.

**3. The words.** `create-concept.js`'s description paragraph on the schema reads: in the section, `name` and `slug` are required, each text, and `description` may be given, as text; `name` and `slug` are marked unique; `graph create-element` fills `name` and `slug` from the name it is given, so an element can be made from its name alone. The CLI skill's sentence "a concept made by `graph create-concept` asks for a description" becomes "a concept made by `graph create-concept` asks only for a name and a slug, which it fills from the node's name" (the sentence is in the step on `graph add-to-concept`, which fills both itself) (no backticks on the two fields: help-matches-answers HM19 wants a table row for every backticked span in that section).

**4. Nothing else changes.** No schema in a graph is rewritten; `graph create-element`, `add-to-concept` and `list-misfits` read each concept's own schema, so a concept made before still requires its description.

**5. Firmware's concepts and the older route keep today's list.** The firmware target calls `conceptNodes` without `requires`, so firmware 1.0.0's concepts are built as before and `lifecycle seed-firmware` finds nothing new to write. The older route is left as it is. CC2 applies the one difference, the two required lists, to the route's JSON before it compares, and holds everything else to the route as before. Changing the route too was tried and dropped: its beagle feeds about 45 tests that need a required description, and the route is out of this story's scope.

## Consequences

- A12.6's "Make a concept" makes a concept whose elements A12.5's form can make from a name.
- An instance holds concepts of two shapes, with a required description and without, until the older ones are changed by `update-property` or `set-schema`. Both are valid; nothing reads the shape but the schema check.

## Implementation notes

- `src/operations/catalog/graph/_concepts.js`: `ROUTE_REQUIRES`, `NEW_CONCEPT_REQUIRES` and `conceptNodes`'s `requires`; `create-concept.js` passes the new list.
- `src/operations/catalog/graph/create-concept.js`: the description paragraph.
- `clients/cli/skill/SKILL.md`: the one sentence.
- Tests: a new suite, `test/operations/graph/concept-requires-name-and-slug.test.js` (CN1 to CN6). Existing checks that read the new list: help-matches-answers HM6 (its `conceptNodes` call passes the new list, as create-concept does) and HM17, add-property AP1, create-concept CC2 (Decision 5). Two fixtures whose misfit was a missing description now give a description that isn't text, so they keep misfitting: `test/helpers/propertyGraph.js`'s oolong (add-property AP6, update-property, remove-property) and add-to-concept-tolerate TT14's Grace.

## Out of scope

- The older route `POST /api/normalize/create-concept`.
- Changing any concept that exists.
