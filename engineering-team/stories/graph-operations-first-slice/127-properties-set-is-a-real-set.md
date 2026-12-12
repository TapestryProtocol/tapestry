# Story 127: Each concept's Properties Set is a real set

**Status:** Approved
**Created:** 2026-12-12
**Type:** Feature
**Loom:** A10.86, drafted from P-213 (replaces P-157) by NosFabrica/loom#50. Builder: David.

## Background

Every concept has a "set of properties" node (its Properties Set: slug `<concept-slug>-properties`, named "the set of properties for the concept of …"). Its word types say it is a set (`["word", "set", "propertiesSet"]`), and it is an element of the properties-set concept, which firmware files under set. But it isn't a set in the graph: it carries no `Set` label, holds no elements, and sits on no class thread. Its only links are being an element of properties-set and pointing at its concept's header.

So when the derive step builds each node's Tapestry LMDB entry, it builds this one as a plain word, and word's JSON schema refuses it: a node whose word types include `set` must list its elements, child sets and parent sets. On david.tapestry.ninja on 2026-12-12, after David's fix to word's schema and a full re-derive, 92 of the 506 entries still failing a schema check were these nodes, one for each concept. Staging's nodes have the same labels and word types.

David's ruling (2026-12-12, accepting P-213): "the intention was always to make each of them a bona-fide set, so let's make them a set." The protocol draft already calls the Properties Set the "Collection of all properties". Today a concept's properties are elements of property's superset and reach their primary property by `IS_A_PROPERTY_OF`; nothing gathers one concept's properties into one set.

Who it is for: an instance's owner and admin agents, who read and change concepts through the graph operations and expect what the graph says a node is to match what it holds; and every reader of the Tapestry LMDB, which should hold a valid entry for every word.

## User-facing description

As an instance's owner or admin agent, I want each concept's Properties Set to be a real set that holds that concept's properties, so that I can list a concept's properties by reading one set, the graph's rules accept it as a set, and its Tapestry LMDB entry is valid.

## Acceptance criteria

- [ ] **A new concept.** Given an instance with firmware installed, when `graph create-concept` makes a concept, then its Properties Set is a set: it carries the `Set` label, sits under property's superset by `IS_A_SUPERSET_OF`, and holds as elements, by `HAS_ELEMENT`, whichever of the concept's properties the ADR decides it holds (see open questions 1 and 2).
- [ ] **Adding and removing properties.** Given a concept, when `graph add-property` adds a property, then that property is an element of the concept's Properties Set; when `graph remove-property` removes it, then it no longer is, and the set's other elements are unchanged. The operations' results and change entries say so.
- [ ] **Existing concepts.** Given an instance whose concepts were made before this change (by create-concept or by firmware), when the migration runs, then every concept's Properties Set meets the first criterion, the migration reports what it changed, a second run changes nothing, and no node, link or value the owner made is lost (BIBLE §30).
- [ ] **A valid Tapestry LMDB entry.** Given a concept whose Properties Set meets the first criterion, when the derive step runs, then that node's entry passes word's JSON schema, with `graphContext.elements` naming its elements and `childSets` and `parentSets` naming its real neighbours on the class thread.
- [ ] **The graph's rules hold.** Given an instance after the migration, when `rules check-brain` and a whole-graph `graph list-misfits` run, then neither reports a Properties Set, and none of the operations the ADR names under open question 3 (such as delete-set, delete-concept, export and the Explorer) misreads these nodes now that they are sets.

## Concepts touched

The Architect resolves the handles on an instance; the SBA pubkey differs on every deployment and is never written into code.

- properties-set (firmware concept): each concept's Properties Set is one of its elements; this story makes each a real set.
- property (firmware concept): its superset becomes the parent set of each Properties Set; each property becomes an element of its concept's Properties Set.
- set and superset (firmware concepts): the `Set` label and the class thread a set sits on.
- word (firmware concept): its JSON schema's set conditional is what the LMDB entry has to pass.
- Every concept's Properties Set node, made by create-concept or by firmware.

## Out of scope

- **Running the migration on a live instance.** This story builds and tests it. Each run on staging, production, david.tapestry.ninja or this Mac's agent-memory instance is a separate step with David's yes, and an owner-only operation is David's to run.
- **Firmware's own concepts in the firmware export.** Their Properties Sets get the change by the migration on an instance; making the next firmware release from that instance is a separate step. `firmware/` and its manifest are not edited by hand.
- P-157's other shapes (choosing the set deriver by word types, or asking the set conditional only of nodes labelled `Set`).
- The rest of the 506 entries failing a schema check on david.tapestry.ninja, other than the 92 Properties Sets.
- Any change to the meaning of a property or of `IS_A_PROPERTY_OF`.

## Open questions

These three are P-213's, for the Architect to answer in the ADR, with David ruling at the Architecture gate:

1. Does a property move from property's superset into its concept's Properties Set, or sit in both?
2. Is the primary property an element of its own concept's Properties Set?
3. What else changes once these nodes carry `Set`: the Explorer, export, `delete-set`, `delete-concept`, brain rules R5 and R6, and anything else that treats a `Set` node specially?

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0127-properties-set-is-a-real-set.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/127-properties-set-is-a-real-set.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/127-properties-set-is-a-real-set.md`

## Deviations

- **Two code paths for "in line", one meaning (Implementation).** Decision 1's alignment runs as `K.alignPropertiesSet` for create-concept and the property writes' `commit`, built from statements the operation suites' fake graph already runs (the lock copy, the node read, one relationship MERGE per missing element, and one label statement), with the caller passing the concept's tree. The migration runs the same judgement as one batch statement, `K.ALIGN_PROPERTIES_SETS`, 200 sets a statement, because Decision 6 asks for batches that lock their sets before they read. The nodes above property's superset, where a link would loop, are read once by `_sets.js`'s `ancestors` walk and passed in, so no new variable-length class-thread pattern joins the loops sweep's list. The ADR names one helper for all three; the result is the same set of labels and links. Now recorded in ADR 0127 Amendment 1 item 1, which also has both paths count an extra alike (review round 1, finding 3).
- **create-concept labels the Properties Set as it makes it.** The `Set` label goes on in the node's CREATE (from `conceptNodes`' `propertiesSet`), not by a later label statement, so a fresh concept writes nothing the fake graph can't run.
- **The set deriver starts from a set's own list only when it holds a type beyond word, superset and set.** Decision 7 read alone would reorder a firmware superset whose letter lists `["word", "set", "superset"]`; the ADR's Consequences say only a set whose stored list holds more than those three changes, and seed-firmware's SF33 pins the old order for such a superset. Every other set's entry is as before. Now recorded in ADR 0127 Amendment 1 item 6 (review round 1, finding 4).
