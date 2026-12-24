# Story 132: a new concept starts with its property tree

**Status:** In Progress. Story approved by the owner 2026-12-23, "Design the fix"; design and tests the same day, "Approve and build".
**Drafted:** 2026-12-23, from the code on staging at 859f33c5.
**Type:** Feature
**Loom:** none found. The nearest is A10.20.c, a proposal nobody owns, about keeping Tapestry JSON up to date after element writes.
**Builds on:** `graph-operations-first-slice` #16 (create-concept) and #18 (the property operations), `word-property-nodes` #1 (property writes bring the Tapestry LMDB up to date), `concept-health-audit` #1 (the tab that shows the gap).

## Background

The rule is that every JSON Schema is paired with a property tree. `graph set-schema` fills in one a concept lacks, but the gap comes back with the next concept anyone makes, for two reasons:

1. **No property nodes.** `graph create-concept` writes a JSON Schema with three fields, `name`, `slug` and `description`, and makes no property node for them. ADR `graph-operations-first-slice/0065` records this as known: `treeInLine` is false for a new concept until its first property write.
2. **Nothing in the Tapestry LMDB.** `create-concept` has no work after its commit, so the Tapestry LMDB holds no Tapestry JSON for the nodes it made. The Health Audit tab goes by the Tapestry LMDB's JSON Schema, so property nodes alone would not make it pass.

So a new concept fails "JSON Schema and property tree" on its Health Audit tab until someone changes a property and its stored JSON is built.

The code to fix both is already there. `graph set-schema`, given a concept's own JSON Schema, makes the missing property nodes. The property operations then build the stored JSON of each node they changed.

## User-facing description

As the owner of an instance, I want each concept I make to have its property tree from the start, so that a new concept passes its Health Audit without another step.

## Acceptance criteria

- [ ] **AC1. The tree is there at once.** Given an instance with firmware installed, when a concept is made with `graph create-concept`, or with "New concept" in the Explorer, then `name`, `slug` and `description` each have a property node directly under its primary property, of the type the JSON Schema gives. `name` and `slug` are required and `description` is not, as today. The property nodes are elements of the concept *property*, and are in the concept's Properties Set.
- [ ] **AC2. The Health Audit check passes with no other step.** Straight after, `graph check-concept` passes "JSON Schema and property tree" for the concept, and `graph describe-concept` answers `treeInLine: true`. The Tapestry LMDB holds the Tapestry JSON of its core nodes and its property nodes.
- [ ] **AC3. All or nothing.** The concept and its property nodes are written together. If either can't be, neither is made. If only the Tapestry LMDB can't be brought up to date, the concept stands and the answer names the nodes that are behind.
- [ ] **AC4. The JSON Schema says what it says today.** It has the same fields, types and required list. Giving it to `graph set-schema` answers `unchanged`, with nothing caught up.
- [ ] **AC5. The change can be traced, and deleting takes everything.** The change entry names the property nodes as well as the eight core nodes. `graph delete-concept` takes the property nodes with the concept.
- [ ] **AC6. Everything else is as before.** A repeat call still answers `already-exists` and changes nothing, on an older concept with no tree too. Every refusal is the same. A firmware install makes the same nodes as today.

## Out of scope

- **Concepts that already exist.** `graph set-schema`, given a concept's own JSON Schema, brings one in line. That includes any concept made before this change.
- **The firmware files,** 1.0.0 and the 2.0.0 draft. A fresh install still makes the built-in concepts without trees.
- **The older signed route,** `POST /api/normalize/create-concept`. It publishes letters, so changing what it makes is a separate decision.
- **The five concepts the property operations refuse:** *dog*, *graph*, *validation tool*, *tagging with specific tag* and *nostr event tagging*.
- **The whole graph's "JSON Schemas and Property Trees" sub-tab.**

## Open question

**Should the older signed route get the same change?** Recommended: not in this story. It signs events, so each new property node would be another published letter.

## For the design record

- Whether `create-concept` calls the property operations' shared code in `_properties.js` inside its own transaction, or makes the three nodes from the same builder. The first keeps one way of making a property node.
- `conceptNodes` in `_concepts.js` is shared with the firmware installer (`src/firmware/target.js`), so AC6 needs the change to sit outside it.
- `graph batch` takes no `create-concept` step, so it needs nothing here (corrected 2026-12-23).
- The tests and texts that pin eight nodes, the change entry's `count` of 8 included.
