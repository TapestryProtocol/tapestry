# Story 49: `graph add-to-concept` and `remove-from-concept` take a concept header: one concept made an element of another, with no event

**Status:** Approved
**Created:** 2026-12-01
**Type:** Feature
**Loom:** A10.22.a — https://loom.brainstorm.world/t/A10.22.a (from proposal P-171)

## Background

David's glossary on david.tapestry.ninja (the `tapestry glossary entry` "vertical integration") names two ways one concept joins another along a class thread:

- **By subset** (`IS_A_SUPERSET_OF`): one concept's superset sits inside another's. *All Irish setters* is a subset of *all dogs*, so every Irish setter is a dog. `graph link-set` (A10.28, story 28) makes this.
- **By element** (`HAS_ELEMENT`): one concept is an element of another. *Irish setter*, the concept, is one of the *dog breeds*: `dog breed ─[IS_THE_CONCEPT_FOR]→ all dog breeds ─[HAS_ELEMENT]→ Irish setter ─[IS_THE_CONCEPT_FOR]→ all Irish setters`. The element is the concept's header.

No operation of the new stack makes the second kind. Five facts about today's instance shape the story:

- **The membership operations refuse a header.** `graph add-to-concept` and `remove-from-concept` (A10.22, story 22) take any node except one "another operation looks after", and a concept header is one of those: they refuse it `made-elsewhere`, naming `graph update-concept` (checked in david.tapestry.ninja's own help for the operation, 2026-12-01). update-concept changes a concept's names, slug and description, and nothing about its memberships. Story 22 put "concept headers … as the node" out of scope and pointed at the concept operations (A10.16), which don't do it either.
- **Every other way in signs, or skips the checks.** `graph add-relationship` refuses `HAS_ELEMENT` (reserved for add-to-concept and create-element). Today's `POST /api/normalize/add-node-as-element` draws the link, then signs a new version of the concept's concept graph, and checks nothing. Today's `POST /api/normalize/create-concept` can give a new header a `z` naming a parent concept at birth, and signs it. The rest is raw Cypher.
- **A header already has a concept of its own.** Every concept header is an element of the concept-header concept, and that membership is create-concept's to make (and the nostr import's, for another author's header). A header's core nodes, its JSON schema, properties, sets and superset are each looked after by another operation.
- **A membership ends at the element.** A node is an element of every concept whose class thread reaches it, from the concept's header down its superset and sets to a `HAS_ELEMENT` (BIBLE §10, rule 3). The walk stops at the element: B reaching A's header doesn't make A's elements B's elements. That is the difference from link-set, which does make them B's.
- **Who wants it.** David wants his agents to organize concepts on his own instance this way, in Neo4j only ("Nothing in nostr, just neo4j", P-171). The Dictionary page's planned subject groups list an entry under X when its header is an element of X's superset (docs/DICTIONARY_PAGE_HANDOFF.md §3).

The owner settled four things on 2026-12-01, before this draft:

1. **Any header**, as add-to-concept takes any node: the instance's own, firmware's, and another author's, whose letter is never written (their header keeps the owner's section beside it, as any other author's node does).
2. **Sets too:** `set` works for a header as it does for any node.
3. **The schema check stays.** A section that doesn't fit B's schema is refused, as for any node. Whether the graph should tolerate such misfits and reconcile them later is a separate discussion the owner opened the same day.
4. **A lighter spec.** This story doesn't prove or fix how a firmware reinstall, `export nostr`, a restored backup and the derive step treat the new link. It records what each does, and anything that drops or changes the link becomes a follow-up. Under BIBLE §30 (neo4j is the definitive self), a reinstall that dropped the link would destroy locally authored state, so the record matters.

## User-facing description

As the owner, or an admin agent working for them, I want to make one concept an element of another (concept A's header an element of concept B, directly under B's superset or in one of B's sets) with the fields B asks for and nothing signed, so that my graph can say "Irish setter is one of the dog breeds", the by-element kind of vertical integration that link-set doesn't give.

As the same agent, I want to take that membership out again with the same operation that takes out any other, and I want a call refused, with the reason and the way on, when it would touch what another operation looks after (a header's own concept, its core nodes, its sets), so that a concept's own wiring never changes by accident.

## Acceptance criteria

- [ ] **AC1 — Add a header to a concept.** Given concepts A and B on an instance, and the owner or an admin signed in, when they call `POST /api/tapestry/graph/add-to-concept` with `node` (A's header's tapestryKey), `concept` (B's header's tapestryKey) and `fields`, then A's header is an element of B, directly under B's superset, and `graph list-elements` on B lists it. The header gains B's section exactly as add-to-concept gives one to any other node of the same author: in its own JSON, with the tags a letter would carry, for one of the instance's own headers; beside the letter, which stays as it was, for firmware's or another author's header. The answer is add-to-concept's usual answer (`outcome: added`, each concept the header now belongs to with whether it fits, whether its letter and cached copy now differ, and the change entry). Nothing is signed or sent. A second identical call changes nothing and answers `already-element`.
- [ ] **AC2 — Into one of B's sets.** Given a set in B's class thread, when the call also names it as `set`, then A's header is directly in that set, and the same rules and answers apply as for any node put in a set.
- [ ] **AC3 — A stays A, and A's elements don't move.** After AC1 or AC2, A's header is still A's concept header and still an element of the concept-header concept. A's names, slug, description, superset, sets, schema, properties and elements are as they were. `graph list-elements` on B lists A's header and none of A's elements. `graph update-concept` on A still works, and the header keeps B's section after a rename of A.
- [ ] **AC4 — Take it out again.** Given A's header is an element of B, when `POST /api/tapestry/graph/remove-from-concept` is called with `node` (A's header), `concept` (B) and optionally `set`, then the owner's claim is taken out as for any node: A's header is no longer an element of B (or no longer in that set), its section for B goes and is kept whole in the change entry, and the header is otherwise as in AC3. A membership another author's letter claims, or firmware's definition makes, stays, refused as for any node (`author-claim`, `firmware-membership`).
- [ ] **AC5 — What stays refused.**
  - A section that doesn't fit B's schema is refused (`invalid-fields`), naming each problem, and nothing changes, as for any node.
  - A call that would add a header to, or take it out of, the concept-header concept or one of the seven core-node concepts is refused, naming the operation that looks after it (create-concept, or delete-concept to come).
  - Core nodes, JSON schemas, properties, sets, supersets, graph rules and tags are still refused as the node, each naming its operation.
  - No refusal names `graph update-concept` as the way to change a header's memberships. The operations' `/docs` entries and their rows in docs/GRAPH_OPERATIONS_CATALOG.md say a concept header is taken.
- [ ] **AC6 — It reaches agents, and what happens next is on record.** Both operations' declarations, internal CLI commands and `/docs` entries say what this story adds. On a scratch stack, an admin agent with its own key, through the external CLI and with no change to it, makes one concept's header an element of another, puts it in one of the other's sets, lists the other's elements, and takes it out again. The ADR records, from a run on a scratch stack, what a firmware reinstall, `export nostr`, a restored backup and the derive step each do with such a membership. Each one that drops or changes it is filed as a Loom subtask of A10.22.a.

## Concepts touched

Handles use `<TA>` for the instance's assistant; the Architect resolves them.

- `39998:<TA>:concept-header` — the concept-header concept (read; a header's place in it stays create-concept's).
- Any concept A — its header becomes the node (written: a section, tags or a section kept beside, a link from B).
- Any concept B — its superset, sets and JSON schema (read; its superset or set gains the link).
- The seven core-node concepts (`superset`, `json-schema`, `primary-property`, `properties-set`, `property-tree-graph`, `concept-graph`, `core-nodes-graph`), `39998:<TA>:set`, `39998:<TA>:property`, `39998:<TA>:graph-rule` (read; still refused).
- David's glossary entries "vertical integration" and "integration" on david.tapestry.ninja (the words this story uses).

## Out of scope

- **Changing B's fields on A's header in place.** update-node stays closed to headers; a removal then an add changes them, as for a node kept beside another author's letter today (owner, 2026-12-01). Opening update-node to a header's other sections is a follow-up if wanted.
- **Moving a header between B's sets in one step** (`graph move-element`).
- **Fixing what a firmware reinstall, `export nostr`, a restored backup or the derive step do with the link.** AC6 records it; fixes are follow-ups (owner, 2026-12-01).
- **Tolerating a section that doesn't fit B's schema.** This story keeps add-to-concept's check; the owner's reconciliation discussion decides whether that changes.
- **The by-subset kind**, which `graph link-set` already makes.
- **Anything a person sees:** the Dictionary page's subject groups, a concept page that shows "is one of".
- **Signing or publishing** the membership: `export nostr` (A10.34) is how a letter goes out.

## Open questions

None for the owner. For the Architect, not blocking approval:

- A header's JSON is word-wrapper JSON already (a `word` block whose `wordTypes` are `word` and `conceptHeader`, and a `conceptHeader` section), so B's section can sit beside its own. What a rename of A through update-concept does to B's section, which holds A's name (AC3).
- Whether "a node another operation looks after" should keep covering a header for any concept, or only for the concept-header concept and the core-node concepts. AC5 is the outside view either way.

## Deviations

- **AC6's live record has two gaps, accepted by the owner on 2026-12-01 (review round 1, blocking 2).**
  - **L1** ran on the scratch stack through loopback calls, not through the external CLI with an admin agent's own key. That path is HA17's, run stack-free over the real catalog.
  - **L5**, a backup restored on a fresh instance, wasn't run. `lifecycle backup` fails on this Mac's seven-month-old image (ledger row `2026-12-01-scratch-stack-fails-on-stale-image`). It is re-run on a current image under Loom A10.22.c.
- **A known gap, shipped by the owner's decision on 2026-12-01 (review round 1, blocking 1).** A concept keyed `conceptHeader` other than this instance's own concept-header concept, such as another instance's brought in by import, shares a header's own `conceptHeader` section: adding a header to it merges the given fields into the header's own definition, and taking it out deletes that definition (AC3 and AC4 don't hold for such a concept). The fix, refusing such a concept when the node is a header, is Loom A10.22.d.
- **AC6's follow-ups are filed under Loom A10.22, not A10.22.a,** since Loom makes no subtask of a subtask (ADR 0049 Amendment 2, item 2): A10.22.b, an imported concept header is never wired into the concept-header concept; A10.22.c, L5's re-run.
- **Implementation choices the ADR left open or named differently.**
  - `theNode` returns `isHeader`, not Decision 1's `header`.
  - Its refusal text for add-to-concept and remove-from-concept is a new constant, `MADE_ELSEWHERE_MEMBER`.
  - Amendment 1's way-on wording was corrected after the live run (Amendment 2, item 1).

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0049-a-concept-header-as-an-element.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/49-a-concept-header-as-an-element.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/49-a-concept-header-as-an-element.md`
