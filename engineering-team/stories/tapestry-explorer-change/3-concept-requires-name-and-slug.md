# Story 3: A new concept requires only an element's name and slug

**Status:** Done
**Created:** 2026-12-14
**Type:** Feature
**Loom:** A12.4 (https://loom.brainstorm.world/t/A12.4)

## Background

`graph create-concept` makes a concept's nodes, its JSON schema among them (`conceptNodes` in `src/operations/catalog/graph/_concepts.js`). The schema asks each element for one section, under the concept's key, in which `name`, `slug` and `description` are required, each text. `graph create-element` fills `name` and `slug` from the name it is given, so today an element of a new concept must be given a `description` in its `fields`, or it is refused `invalid-fields`. The concept's primary property records the same required list.

Vinney ruled on 2026-12-14 that a concept has its own description and each element need not. A12.6, the Explorer's "Make a concept", waits on this story, and A12.5's "New element" form then asks only for a name, with the description one field among the others.

## User-facing description

As the owner or an admin of an instance, I want a concept I make to require only an element's name and slug, so that I can make an element of it from its name alone and add a description when there is one to give.

## Acceptance criteria

- [ ] **AC1 (the schema).** Given a concept made by `graph create-concept` from now on, its JSON schema's section requires `name` and `slug` alone. `description` stays among the section's properties, text, so a description given is still checked as text. `name` and `slug` stay marked unique.
- [ ] **AC2 (the primary property).** The concept's primary property records the same required list, `name` and `slug`.
- [ ] **AC3 (an element from its name alone).** Given such a concept, when `graph create-element` is called with a name and no `fields`, then it makes the element, and the element fits the concept's schema. With `fields: { description: "…" }` it makes it as before, the description in its section. A `description` that isn't text is still refused `invalid-fields`.
- [ ] **AC4 (concepts made before keep their schema).** A concept whose schema already requires `description` keeps it: nothing rewrites a schema that exists, and `graph create-element` still refuses an element of it given no description, `invalid-fields`, as today.
- [ ] **AC5 (the words).** `graph create-concept`'s description says `name` and `slug` are required and `description` may be given; it no longer says `create-element`'s `fields` must give a `description`. The CLI skill's line that says a concept made by `graph create-concept` asks for a description (`clients/cli/skill/SKILL.md`, "A node in more than one concept") says so of `name` and `slug`.

## Concepts touched

None of firmware's. The change is to the schema and primary property a new concept is given; concepts in a graph today are left as they are.

## Out of scope

- **Lifting the requirement from a concept made before.** A12.5 offers it on its "New element" form (through `update-property`), and A12.9 edits a property; this story changes no concept that exists.
- **The older concept route,** `POST /api/normalize/create-concept`, which publishes a signed record and makes its schema by its own code. The Explorer and the graph operations use `graph create-concept`; the older route is left as it is.
- **Firmware's concepts.** The firmware target builds them with the same code; they keep today's list, so `lifecycle seed-firmware` writes nothing new (ADR Decision 5).

## Open questions

None.

## Linked artifacts

- ADR: `engineering-team/decisions/tapestry-explorer-change/0003-concept-requires-name-and-slug.md`
- Test plan: `engineering-team/stories/tapestry-explorer-change/3-concept-requires-name-and-slug.test-plan.md`
- Review: `engineering-team/reviews/tapestry-explorer-change/3-concept-requires-name-and-slug.md`
