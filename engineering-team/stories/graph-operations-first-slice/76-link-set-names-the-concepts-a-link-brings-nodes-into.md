# Story 76: `graph link-set` names the concepts a link brings nodes into

**Status:** Done
**Created:** 2026-12-10
**Type:** Feature

## Background

ADR 0072 Question 4 decided what a node that is an instance of two concepts must fit: the schema of every concept whose class thread reaches it, reported where it doesn't fit and never refused by link-set. Its build list, item 3, gives link-set its part: the answer names the concepts whose class threads newly reach `set`, with a note naming `graph list-misfits`, and the description stops saying the link "makes the one concept a kind of the other".

What the code does today:

- **link-set's answer** is `{ link, outcome, change }` (`src/operations/catalog/graph/link-set.js`). It says nothing about the concepts the link brought the nodes below `set` into, so an agent that links `pet dog`'s superset under `pet`'s isn't told that every pet dog is now a pet and must fit pet's schema.
- **Its description** says a concept's superset linked under another concept's superset or set "makes the one concept a kind of the other". The link claims less: every instance of the one concept is an instance of the other (treatise 5.6). A kind-of edge between concept nodes is out of scope for ADR 0072 (its Question 4, option D).
- **ADR 0028's call stands.** Story 28's open question 3 decided that link-set checks no element against the schema of a concept a link brings it into, and the owner approved it. ADR 0072 keeps that call: link-set refuses nothing for schemas, reads no schema and counts no node below `set`.
- **The walk up exists.** `conceptsReaching` in `_elements.js` reads the concept headers whose class thread reaches a superset or set, walking up from it. create-set, delete-set, move-element, describe-concept, describe-node and the enumeration writes call it. create-set takes `concept` and `uuid` from its rows; `_enumerations.js` passes the rows whole to a refusal's message, which reads `concept`; the others take only `concept`. None reads a name. `conceptsOf` in `_walk.js` reads a header's name as `coalesce(h.tapestryValue, h.name)` and sorts by name, a header with no name last, then by tapestryKey.
- **The answers that report concepts** name each by `concept`, the header's tapestryKey: create-element's and add-to-concept's `concepts`, create-set's `threads`.

## User-facing description

As an admin agent or the owner linking a set or a concept's superset under another parent, I want the answer to name each concept the link brought the nodes below the set into, by key and name, and to tell me how to find the nodes that don't fit, so that I give those nodes their sections instead of leaving misfits I don't know about.

## Acceptance criteria

- [x] **AC1: The answer names the new concepts.** When link-set makes a link, its answer's `concepts` lists each concept whose class thread reaches `parent` and didn't reach `set` before the link, as `{ concept, name }`: `concept` the header's tapestryKey, `name` the header's name as `conceptsOf` reads it (`tapestryValue`, else `name`), or null when it has none. The list is sorted by name, a null name last, then by tapestryKey. Linking `pet dog`'s superset under `pet`'s names `pet`.
- [x] **AC2: The note.** With a concept named, the answer's `note` says in words that every element of `set`, and of the sets below it, is now an instance of each concept named and must fit its schema; names `graph list-misfits` on each concept that has a schema, by its key, as the way to find the elements that don't fit; and names `graph add-to-concept` as the way to give an element the section it lacks. With no concept named, `note` is null: the answer claims nothing new.
- [x] **AC3: A link that brings no concept.** A link inside one concept, such as one between two sets of one concept or one from a concept's superset to a set already below it, answers `concepts: []` and `note: null`. So does `already-linked`, a repeat that raced this call included. A concept that already reached `set` through another path isn't named.
- [x] **AC4: How it is read.** Inside the write, before the link is made, link-set reads the concepts reaching `parent` and those reaching `set`, both by walking up the class thread with `conceptsReaching`; the new ones are the first less the second. It reads no element link, no tag and no schema, and counts no node below `set`. `conceptsReaching` gains each header's `name`, and every other caller answers as before.
- [x] **AC5: Refusals are unchanged.** `cycle`, `firmware-prunes`, `not-a-set`, `not-a-parent` and `unknown-node` refuse as before, and a refusal carries no `concepts`. link-set refuses nothing for schemas (ADR 0028).
- [x] **AC6: The help.** The description no longer says a link "makes the one concept a kind of the other". It says that a concept's superset linked under another concept's superset or set claims every instance of the one concept is an instance of the other, and that each must then fit both concepts' schemas; that `concepts` names the concepts the link brought the elements below `set` into and `note` says what to do; and that link-set refuses nothing for schemas, with `graph list-misfits` finding the elements that don't fit. The result's description and schema declare `concepts` and `note`, both required. The catalog's row for link-set gives the new answer.

## Concepts touched

The handles use this instance's assistant pubkey (`GET /api/assistant/pubkey`).

- `39998:<TA>:class-thread` (read): the walk up from `parent` and from `set`.
- `39998:<TA>:superset`, `39998:<TA>:set` (read): the two ends of a link.
- No firmware concept's definition changes.

## Out of scope

- A sentence for rule 7's entry in `docs/GRAPH_RULES.md`, which ADR 0072's build list item 3 names. That file is protected for this work; the sentence is a follow-up.
- Counting or listing the nodes below `set` that don't fit, which `graph list-misfits` does per concept.
- A `scan` for rule 7 (ADR 0072 build list item 4), a fit verdict in `graph describe-node` (item 5), and the skill's section on a node in two concepts (item 1). Each is its own story.
- A write that gives many nodes a section at once (ADR 0072, open debt).
- A kind-of edge between concept nodes (ADR 0072 Question 4, option D).
- unlink-set, whose answer stays as it is.

## Open questions

None. ADR 0072 decided the behaviour, and this story needs no ADR of its own.

## Deviations

- **The rule 7 sentence is left out.** ADR 0072's build list item 3 adds a sentence to rule 7's entry in `docs/GRAPH_RULES.md`. That file is protected for this work, so the sentence waits for a follow-up.
- **`note` is null when `concepts` is empty,** rather than left out, so the answer has one shape and an agent can test `note` alone.
- **The note speaks of elements, and of a concept with a schema.** It says "every element of `set`, and of the sets below it" where the spec says "every node below `set`": the nodes below a set include the sets under it, and `graph list-misfits` judges a concept's elements. And it sends an agent to `graph list-misfits` only for a concept that has a schema, since list-misfits refuses `no-schema` for one that has none and link-set reads no schema to know which.
- **The entry is `{ concept, name }`,** as create-element's and add-to-concept's `concepts` and create-set's `threads` name a header `concept`. `conceptsOf` in `_walk.js` answers `{ tapestryKey, name }` for a node's concepts in the reads; the writes' word is kept here.

## Linked artifacts

- ADR: [engineering-team/decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md](../../decisions/graph-operations-first-slice/0072-a-persons-words-meet-firmware.md) (Question 4; Context 8 and 9; build list item 3)
- ADR: [engineering-team/decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md](../../decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md)
- Story 28: [28-link-set-and-unlink-set.md](./28-link-set-and-unlink-set.md) (open question 3)
- Test plan: [76-link-set-names-the-concepts-a-link-brings-nodes-into.test-plan.md](./76-link-set-names-the-concepts-a-link-brings-nodes-into.test-plan.md)
- Review: [engineering-team/reviews/graph-operations-first-slice/76-link-set-names-the-concepts-a-link-brings-nodes-into.md](../../reviews/graph-operations-first-slice/76-link-set-names-the-concepts-a-link-brings-nodes-into.md)
