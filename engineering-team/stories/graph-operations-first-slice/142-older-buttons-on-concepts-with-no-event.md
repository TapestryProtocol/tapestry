# Story 142: New Property, New Element and Generate JSON Schema work on a concept with no event

**Status:** Draft: built on a local branch, and none of its gates approved yet
**Created:** 2026-12-31
**Type:** Bug
**Builds on:** `graph-operations-first-slice` #16 (create-concept), #18 (the property writes), #20 (create-element); `graph-operations-foundation` #10 (save-schema's header)

## Background

The three buttons call older routes that sign an event for what they make, and find a concept by its header's event. A concept made by `graph create-concept` has no event. So on such a concept:

- New Element and Generate JSON Schema answered `Concept "…" not found`.
- New Property reported success, signed an event for the property and hung it under the concept, but left the JSON Schema without it. Where the page had no primary property to name, it answered `not found` too.

## Acceptance criteria

- [ ] **AC1: New Property.** On a concept with no event, the property is added at the top level or under an object property, the JSON Schema holds it, and nothing is signed.
- [ ] **AC2: New Element.** The element is made and nothing is signed. A box left blank counts as not given. JSON that doesn't fit the schema is refused, naming the field.
- [ ] **AC3: Generate JSON Schema.** It says the schema already matches. When the tree has a property the schema lacks, it names the property, says how to mend it, and changes nothing.
- [ ] **AC4: One concept meant.** A name that several such concepts share is refused, naming each.
- [ ] **AC5: A concept with an event** goes through each route as before.
- [ ] **AC6: Who may.** As before: the owner or a local caller.

## Out of scope

- The pages themselves.
- The other older routes.
- Finding concepts that New Property already left with a schema behind their tree. `graph describe-concept` reports those as `tree-behind-schema`.
