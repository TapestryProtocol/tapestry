# Story 65: `graph describe-concept`, a concept's definition in one read

**Status:** Done
**Created:** 2026-12-09
**Type:** Feature

## Background

An agent working an instance through the CLI has no read that answers "what is this concept?" in one call. It can list a concept's elements with `graph list-elements`, its misfits with `graph list-misfits` and a node's relationships with `graph list-relationships`, each by tapestryKey alone, and it has to put the picture together itself. The routes that come closest, `GET /api/concept-graph/node/:handle` with `core-nodes`, and `GET /api/audit/concept`, are outside the operations, take only a nostr address and aren't in /docs. An older ask, showing an agent which fields a concept's items use, has no read at all.

Nearly every part of the answer already has a reader in the catalog: `describeConcept` and `rolesOf` in `_concepts.js` (ADR 0016), `schemaOf` in `_schemas.js`, the property tree's reads in `_properties.js`, `marksOf` in `_fields.js`, `enumeratedFieldsOf` in `_enumerations.js`, `conceptsReaching` in `_elements.js`, and the two statements `graph list-elements` runs to count and page a concept's elements. `export nostr` is the one operation whose inputs take a ref today; it resolves one with `resolveOne` in `resolve.js` and a read of its own (ADR 0034).

The catalog's row for `describe-concept` says "Partial" and takes `concept` → description.

## User-facing description

As an agent or the owner, I want `graph describe-concept` to answer a concept's definition, its properties, its sets, its element count and which fields its elements use, from its name alone, so that I know what a concept holds and how it is broken before I write to it.

## Acceptance criteria

- [ ] **AC1: The answer.** `GET /api/tapestry/graph/describe-concept?concept=<ref>` answers one object: the `concept` as `describeConcept` answers it; its `author`, `own` and `firmware`; the `pov` read from; its `schema` (`node`, `document`, `problem`) as `schemaOf` reads it; its `properties`, the tree under its primary property in path order, each with `property`, `name`, `path`, `type`, `required`, `description`, `marked` (the node property its mark copies it to) and `enumerates` (the superset or set its values come from, with that superset's concept); `treeInLine`; its `superset` as a node's five facts; `sets`, the sets and supersets directly under the superset, each with its `kind`, its `concept` when it is another concept's superset and `links`, its `HAS_ELEMENT` count; `under`, the supersets and sets the superset is directly under, each with the concepts whose class thread reaches it; `elements`, `kept` and `leftOut` and the `first` ten, as `graph list-elements` counts and pages them; `fieldsUsed`, the fields under the concept's key in the first 200 elements by tapestryKey, each with its `count`, whether the schema `declared` it and its mark, and the other top-level `sections` they carry; and `problems`.
- [ ] **AC2: A ref.** `concept` is a ref, resolved as `export nostr` resolves one, from the read's point of view and narrowed to concepts: a tapestryKey is used as given, whatever the point of view; a name, slug or address that names no concept that counts is refused `unknown-ref`; one that names more than one is refused `ambiguous-ref` with the candidates; an empty ref, or one with a control or invisible character, `bad-ref`. Nothing guesses.
- [ ] **AC3: A broken concept is answered.** What is wrong comes back in `problems`, each `{ code, message }`: `no-schema`, `not-wrapped`, `unreadable-schema`, `no-superset`, `no-primary-property`, `tangled-tree`, `tree-behind-schema`, `missing-core-node`, `unreadable-elements`, `schema-too-large` and `properties-cut`. Each part that can't be read is null or empty, and the rest is answered. A schema the property writes can't read is answered too, with `graph set-schema` as the way on, and its tree isn't compared with it.
- [ ] **AC4: Caps.** 1,000 properties, 50 sets, 50 nodes above, 10 elements, 200 sampled, a schema of 1,000,000 characters, 200 fields and 200 sections in `fieldsUsed`, 50 concepts named for a node, and 10 tangled properties reported. Each capped list says when it is cut (`more`, `complete`, a flag of its own, or a report), and where another read pages it, its description names that read. The element count is exact.
- [ ] **AC5: Refusals.** A tapestryKey that names no node, or a change entry or a tag, is `unknown-concept` (404). A node that isn't a concept header is `not-a-concept` (409): for a set or superset the refusal names the concepts whose class thread reaches it, in its words and in `concepts`; for any other node it names the reads for one. `unknown-pov` as every read; the built-in refusals.
- [ ] **AC6: A read, and it reaches agents.** For the owner and admins; it writes nothing, records no change entry and signs nothing. The internal command `tapestry graph describe-concept` and the /docs entry come from the declaration. An admin agent with its own key, through the external CLI, describes a concept by name, reads its marked and enumerated properties, its element count and a field its items use that the schema doesn't declare, and goes on to `graph list-elements --set` with a set's key from the answer. The CLI needed no change.
- [ ] **AC7: Shared, not copied.** The ref helper `export nostr` used moves to `resolve.js` as `refOf`, and `export nostr` answers exactly as before. The two statements `graph list-elements` runs move to `_walk.js`, and `list-elements`, `list-misfits` and this read run them from there; `list-elements` answers exactly as before. The catalog's row for `describe-concept` and its paragraph on how an input takes a ref say what this read takes and answers.

## Out of scope

- `graph describe-node`, the next story. Until it is built, the `not-a-concept` refusal for a node that isn't a set names `graph list-relationships` and `graph history`.
- Refs on the other reads' inputs, which still take tapestryKeys only.
- Grouping elements by author before the trust test in the shared count, and a depth bound on the class-thread walk. Both change `list-elements` and `list-misfits` too; the first is a ledger row, the second waits for its own story.
- Paging any of the lists here; `graph list-elements`, `graph walk` and `graph list-relationships` page them.
- Changes to the routes under `/api/concept-graph/` and `/api/audit/`.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0065-describe-a-concept-in-one-read.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/65-describe-a-concept.test-plan.md`
- Ledger: `ledger/2026-12-09-element-count-tests-trust-per-element.md`
