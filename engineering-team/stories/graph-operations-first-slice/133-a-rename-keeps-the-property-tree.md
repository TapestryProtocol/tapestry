# Story 133: a rename keeps the property tree and the stored JSON right

**Status:** Done. Story, design and tests approved by the owner 2026-12-24, "Build the rename fix". Merged into staging in PR 638 the same day, where the owner renamed *widget* to *wadget*: "it seems to have worked".
**Created:** 2026-12-24
**Type:** Bug
**Loom:** no item of its own. A10.20.c, which nobody owns, says `update-concept` should come to keep its nodes' stored JSON up to date.
**Builds on:** `graph-operations-first-slice` #16 (update-concept and its rename rule), #18 (the property operations) and #132 (a new concept starts with its property tree); `word-property-nodes` #1 (property writes bring the Tapestry LMDB up to date).

## Background

When a concept is renamed, `graph update-concept` changes the names, titles and default descriptions of its core nodes, and the default text in its JSON Schema. Seen on a test graph made from firmware 1.0.0, with a concept renamed from *gadget* to *gizmo*, three things kept the old name:

1. **The property nodes.** The default descriptions of *name*, *slug* and *description*, such as "The name of the gadget". The rename rule knows a concept's eight core nodes and no property nodes.
2. **The primary property's copy of the schema.** Its name, title and description. A property write, or #132, adds that copy, and the rename's list of values doesn't have it.
3. **The stored JSON in the Tapestry LMDB,** for all eight core nodes. `update-concept` does nothing after it commits.

So `graph describe-concept` says the property tree is behind its JSON Schema. The Health Audit tab still passes, since it compares fields, places and types. A rebuild of the stored JSON keeps the old name, because it starts from the stored entry. `graph set-schema`, given the concept's own JSON Schema, brings the property nodes and the primary property in line, but never refreshes the header, the superset, the concept graph or the core nodes graph.

In firmware 1.0.0's files, 38 of the 40 JSON Schemas read hold the concept's name in the part the primary property copies, and one, *nostr relay*'s, has a field whose text a rename changes.

## User-facing description

As the owner of an instance, I want a renamed concept to carry its new name everywhere the old name was filled in for me, so that its property tree, its JSON Schema and its stored JSON all say the same thing.

## Acceptance criteria

- [x] **AC1. The property tree follows.** Given a concept whose property tree is in line with its JSON Schema, when its name or plural changes, then the tree is in line straight after: `describe-concept` answers `treeInLine: true`.
- [x] **AC2. Your own words stay.** A description someone wrote by hand stays word for word, on the property node and in the JSON Schema, even when it holds the old name. This is the rule a rename already follows for core nodes.
- [x] **AC3. The stored JSON follows.** After any change `update-concept` makes, the Tapestry LMDB holds what the graph holds for each node it changed. A rebuild afterwards keeps the new name.
- [x] **AC4. A rename never fails for this.** There is no new refusal. A property node another author wrote, and a property tree that isn't a proper tree, are left as they are. If the Tapestry LMDB can't be updated, the rename stands and the answer names the nodes still behind.
- [x] **AC5. The change can be traced.** The change entry names each property node the rename changed, with what it said before and after.
- [x] **AC6. An earlier rename can be repaired.** Giving a concept the names it already has changes nothing in the graph's content, and brings the stored JSON of its core nodes and property nodes up to date. With `set-schema` for the property nodes, that repairs a concept renamed before this story.
- [x] **AC7. Everything else is as before.** The concept's slug, key, labels, addresses and tapestryKeys don't move, and a concept with no property nodes gains none.

## Out of scope

- **Elements' own names.** An element's JSON holds its concept's name too: *spoon*, made in *gadget*, is stored as "gadget: spoon", and a rename leaves that. It isn't part of the property tree and can mean one write for every element, so it is a decision of its own.
- The older signed route behind the Dictionary's edit page.
- Any repair run on an instance.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0133-a-rename-keeps-the-property-tree.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/133-a-rename-keeps-the-property-tree.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/133-a-rename-keeps-the-property-tree.md`
