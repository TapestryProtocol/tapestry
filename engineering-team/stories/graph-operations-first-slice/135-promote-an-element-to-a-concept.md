# Story 135: an element becomes a concept, and stays the same node

**Status:** Approved (by the owner, 2026-12-27, "Approve story 135")
**Created:** 2026-12-27
**Type:** Feature
**Loom:** no item found, and no earlier decision.
**Builds on:** `graph-operations-first-slice` #16 (create-concept), #20 (create-element), #49 (a concept header can be an element of another concept) and #132 (a new concept starts with its property tree).

## Background

On staging, *dog breed* has three elements. *Irish setter* is also a concept in its own right, so it has a superset, a JSON Schema and a place in the overall Graphical View. *Golden retriever* and *beagle* are plain elements, each a single node. The owner wants to turn *golden retriever* into a concept too, and no operation does that.

The way open today is to delete the element, make a concept with the same name, and add its header to *dog breed*. That makes a new node with a new tapestryKey, and it loses every other relationship the old node had. The owner has settled on the tapestryKey as the default way for one node's data to name another, as in a dog whose breed is `tapestry:<golden retriever's key>`. Replacing the node would leave every such value naming a node that is gone.

The owner settled three things on 2026-12-27:

1. **The node is changed in place.** It isn't replaced by a new node, or linked to one.
2. **It happens in Neo4j only.** Nothing is signed or published.
3. **The rules in the design as shown,** which the acceptance criteria below write out.

## User-facing description

As the owner, or an admin agent working for them, I want to turn one of my elements into a concept without replacing it, so that it can have elements of its own while everything that already points at it still does.

## Acceptance criteria

- [ ] **AC1: It becomes a whole concept.** Given a plain element of this instance's own, when the owner or an admin calls `graph promote-to-concept` with its tapestryKey, then the node is a concept header with the same parts `graph create-concept` gives a new concept of that name: the seven other core nodes, and property nodes for name, slug and description. The caller may give a plural and a description; left out, they are what create-concept would use. `graph check-concept` passes, the overall Graphical View draws the concept, and `graph create-element` can make an element of it. Nothing is signed or sent.
- [ ] **AC2: It is still the same node.** After AC1 the node has the same tapestryKey, name and author. It is still an element of every concept, and directly in every set, that it was in before, with the same fields for each, and it fits each of their JSON Schemas if it did before. Every other relationship it had, in or out, is still there. A field elsewhere that holds `tapestry:<its key>` still names it, and is still allowed wherever it was allowed before.
- [ ] **AC3: Try it first, and look back after.** With `dryRun`, the call changes and records nothing, and answers what it would make and change, or the refusal the real call would give. The real call does all of it or none of it. Its change entry keeps the node as it was before and names each node made. A second call on the same node changes nothing, records nothing, and says it is already a concept.
- [ ] **AC4: What it refuses.** Each refusal gives its reason and, where there is one, the way on, and changes nothing:
  - a node that isn't this instance's own;
  - a firmware node;
  - a node that has been published (it has a letter);
  - a node that has been reduced to Atoms;
  - a set, or a node that is part of a concept (a superset, a JSON Schema, a property, a graph);
  - a name whose key another of this instance's concepts already holds, naming that concept.
- [ ] **AC5: What people see is up to date.** After the call, the stored Tapestry JSON of the promoted node, of each node made, and of each set that directly holds the promoted node matches the graph, with no rebuild by the owner. If one can't be brought up to date, the answer names it.

## Concepts touched

`<SBA>` is the instance's assistant; the Architect resolves the handles.

- The promoted node's own concepts, *dog breed* (`39998:<SBA>:dog-breed`) in the example: read, and their membership kept.
- `39998:<SBA>:concept-header`: gains the promoted node as an element.
- `39998:<SBA>:word`, `39998:<SBA>:property` and the core-node concepts (superset, JSON Schema, primary property, properties set and the three graphs): gain the new nodes, as they do from create-concept.

## Out of scope

- **Saying that every golden retriever is a dog.** Being an element of *dog breed* doesn't say it. `graph link-set` puts the new superset under dog's afterwards.
- **Turning a concept back into an element.**
- **Published nodes, reduced nodes, and other authors' or firmware's nodes.** AC4 refuses them. Each could be a later story.
- **Moving elements into the new concept.**
- **A button in the Explorer.** This story is the operation, its CLI command and its `/docs` entry.
- **The allowlist for `word.wordTypes`,** which is designed separately.
- **Promoting *golden retriever* on staging.** That is the first real use once this is deployed, with the owner's go-ahead at the time.

## Open questions

None for the owner. For the Architect, not blocking approval:

- The node's local address and kind have to become a concept header's, because some code tells a concept by them. What else in the graph names the node by its old address, and what should happen to it (AC2)?
- An element's word name and slug ("dog breed: golden retriever") become a concept header's. Does anything find the node by the old ones?
- Whether a field marked on the node's concept (`graph mark-field`) keeps its copy on the promoted node.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0135-promote-an-element-in-place.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/135-promote-an-element-to-a-concept.test-plan.md`
- Review: [135-promote-an-element-to-a-concept.md](../../reviews/graph-operations-first-slice/135-promote-an-element-to-a-concept.md) (round 1: CHANGES_REQUESTED)
