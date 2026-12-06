# Story 54: `rules repair` gives the instance's own nodes the concept keys their `wordTypes` lack

**Status:** Approved
**Created:** 2026-12-06
**Type:** Feature
**Loom:** part of A10.31 (owner Avi) — https://loom.brainstorm.world/t/A10.31

## Background

Rule 12, `word-types-hold-concept-keys` (story 47), says a node's `word.wordTypes` hold the key of each concept whose class thread reaches it, `word` and `graphContext` aside. `rules check` reports a node that lacks one. `rules repair` offers no fix: it leaves each finding with "a repair for this rule is still to come". Story 47 named this repair as its follow-up (its Out of scope), together with "a one-time fix for the JSON schemas of concepts each instance made before this story". This story is that follow-up.

**No operation can give a node a key it lacks today.** `graph update-node` can't change a node's word block. `graph add-to-concept` on a node that is already an element of the concept, with its section, answers `already-element` and changes nothing.

**Why the owner needs it now** (david.tapestry.ninja, 2026-12-06, through the external CLI as an admin agent, nothing written):

- The owner made a tapestry named "firmware" in the app and placed four concepts in it. Its members are listed in its JSON's graph section. The owner wants to add 37 more firmware concepts to it through the graph operations, in Neo4j only, with nothing published.
- The app wrote its `wordTypes` as `["word"]`. It is an element of tapestry and of graph, so rule 12 names it twice, for `tapestry` and for `graph`.
- The graph concept's JSON schema requires `graph` in an element's `wordTypes`. The tapestry fails it, so `graph update-node` would refuse any change to its graph section (`invalid-fields`, which judges the JSON as the call would leave it).
- The app's other two tapestries made the same way, "tapestry protocol" and "test ontology", are named the same way.

**What rule 12 finds there.** It judged 2,731 nodes and found 96 missing keys on 88 nodes; 44 more nodes had no JSON to judge.

| Nodes | Missing keys | Nodes | Findings |
|---|---|---|---|
| The instance's own nodes | 28 JSON schemas of the owner's concepts (`validationTool`); 5 property tree graphs (`propertyTreeGraph`, `graph`); the 3 app-made tapestries (`tapestry`, `graph`); 2 tapestry glossary entries; 1 property | 39 | 47 |
| Firmware's own nodes | 8 concept headers (`graphType`, `nodeType`, `validationToolType`); 40 JSON schemas of firmware concepts (`validationTool`) | 48 | 48 |
| Another author's node | "Flemish Giant", whose letter another author signed (`rabbitBreed`) | 1 | 1 |

- The `wordTypes` the findings show: `["word", "jsonSchema"]` (68), `["word", "conceptHeader"]` (8), `["word"]` (6), and `[]` (14: the property tree graphs, the property, the glossary entries and Flemish Giant).
- Firmware's own nodes get their keys from a firmware reinstall (story 47, AC5). This instance was installed before story 47.

## User-facing description

As the owner, or an admin agent, I want `rules repair` to give each of the instance's own nodes the concept keys its `wordTypes` lack, so that the node's JSON says what the graph says, it fits the schemas of the concepts it belongs to, and the operations that judge those schemas can change it.

## Acceptance criteria

- [ ] **AC1 — The instance's own nodes get their keys.** Given a rule 12 finding on one of the instance's own nodes (its author is the instance's assistant or its owner, or it records none) that isn't one of firmware's own, when `rules repair` is given the finding's id, or `rule: word-types-hold-concept-keys` with a scope that holds the node (the node, a concept, or the graph), then:
  - its `word.wordTypes` gain each key the rule found missing, and keep every entry they held;
  - the answer is `repaired` and lists each fix: the node and the keys it gained;
  - `rules check` over the same scope then names no rule 12 finding for that node.
  - This holds for every kind of node the rule names: an element, a JSON schema, a property tree graph, a property. It holds whether or not the concept whose key is missing is a firmware concept, and without `firmwareOverride`.
- [ ] **AC2 — A node with no list.** A node whose JSON holds an empty `wordTypes` list, no `wordTypes` list, or no word block, gets its keys the same way, and `rules check` then names none for it.
- [ ] **AC3 — What it leaves.** A finding on one of firmware's own nodes, or on a node whose letter another author signed, is answered in `left`, with why and the way on: a firmware reinstall for firmware's own, and the author's own letter for another author's. Neither node changes, with `firmwareOverride: true` as without it. Over a scope that holds both kinds, the instance's own nodes are fixed and the rest left, in one answer.
- [ ] **AC4 — In the graph only, and recorded.**
  - Nothing is signed or sent anywhere.
  - One change entry for the call records each node's `wordTypes` before and after, under the caller.
  - A node's letter and its cached copy are left as they are, and the answer says for each node whether they now differ from it, as `graph update-node` does.
  - The same call again finds nothing to repair and records nothing.
  - At most 100 fixes a call, with `remaining`, as today.
- [ ] **AC5 — The owner's case.** On a scratch stack, with a tapestry made the way the app makes one (`wordTypes: ["word"]`, an element of tapestry and graph):
  - before the repair, `graph update-node` refuses a change to its graph section, naming `wordTypes`;
  - after `rules repair` with the rule and that node as the scope, its `wordTypes` hold `word`, `tapestry` and `graph`, the graph concept judges it as fitting, and the same `graph update-node` call changes its graph section.
- [ ] **AC6 — It reaches agents.** The rulebook's entry 12 (its Repair line), the way on that rule 12's findings give, `rules repair`'s description and the catalog's row all say what the repair does and what it leaves. An agent runs the repair through the external CLI.

## Concepts touched

The SBA pubkey differs on every deployment, so handles are written with `<assistant>`.

- `39998:<assistant>:word` — word (holds `wordTypes`, the list this repair adds to)
- `39998:<assistant>:tapestry` — tapestry, and `39998:<assistant>:graph` — graph (the owner's case: the keys the app-made tapestries lack)
- `39998:<assistant>:json-schema`, `39998:<assistant>:validation-tool`, `39998:<assistant>:property-tree-graph` — the core nodes most findings are on
- `39998:<assistant>:graph-rule` — the rule item for entry 12, which firmware makes from the rulebook

## Out of scope

- **The app's tapestry builder,** which writes `wordTypes: ["word"]` for every tapestry it makes, so each new one is named by rule 12. It changes the letter the app signs, so it touches nostr. Filed in `engineering-team/stories/_intake.md` (2026-12-06).
- **Firmware's own nodes.** A firmware reinstall gives them their keys (story 47).
- **Nodes whose letter another author signed.** Their `wordTypes` are the author's.
- **Taking out a key that no concept reaching the node gives.** Rule 12 doesn't check for extra keys.
- **Signing the repaired nodes' letters.** `export nostr` does that, when the owner chooses.
- **The derive step's rewrite of a set's `wordTypes`** (story 47's Background). No set is among today's findings.
- **Running the repair on david.tapestry.ninja, and adding the 37 firmware concepts to the firmware tapestry.** That is the owner's use of the operations once this ships.

## Open questions

Resolved at the planning gate on 2026-12-06, where the owner approved the story.

1. **Does `firmwareOverride: true` reach firmware's own nodes?** *Resolved: no.* Today it lets `rules repair` change a firmware concept for rule 11. The owner approved the story with the Product Owner's recommendation: firmware's own nodes stay `left` even with the override, since a reinstall rebuilds them from their files (AC3).

## Deviations

Small judgment calls made in Implementation, inside ADR 0054:

- **Rule 11's locks are taken as before, one `S.lockNode` per key in key order,** not with `S.lockNodes` as Decision 3 words it. The keys and their order are the same. `repair.test.js` RP11 watches the lock statements and expects one per concept, so rule 11's answer and its statements stay as they were.
- **The answer's `note` is given only when a word-types fix was made,** so rule 11's answers are unchanged.
- **A node the write can't give its keys** is answered in `left` with that reason and "The owner decides." The rule's plan already leaves a node with no word block and no name, so at write time this is only JSON that would pass `MAX_JSON`.
- **In the rule's choice, "firmware's own" is judged before "the JSON is its author's",** as Decision 1's table orders them. Round 1 had them the other way, on the reasoning that a node that isn't the instance's own can't be firmware's. Review round 1 found that wrong (blocking 1): a firmware concept's header or element can carry the owner's sections kept beside it, as `graph add-to-concept` leaves one, and was then given the author's way on instead of a reinstall. WR14 now covers it.
- **Entry 12's Source reads "ADR graph-operations-first-slice/0047 and ADR graph-operations-first-slice/0054",** the "A and B" form other entries use.
- **Firmware's graph rule item for entry 12 was remade** (`node src/firmware/graph-rules.js`; `--check` passes). An instance shows the old item's words until its next firmware install, as the ADR's Consequences say, and `rules list-rules`' `installed` shows it as `differs` meanwhile. Round 1 added no record. On the review's ask (round 1, non-blocking 5), story 47's reinstall row now records it (OPEN.md row `2026-11-20-word-types-keys-await-firmware-reinstall`).

## Evidence

**The gate (Implementation, 2026-12-06, on `9c2ee16e`):** `npm run gate:status -- --label story54-impl-2` →
`20261206T051550Z-12254-2551 [story54-impl-2] … PASS, exit 0, 9426 passed, 0 failed, 673 skipped, 505/505 suites`.

- **The run before it** (`20261206T050552Z-7482-5e2d`) failed only in `appearance-setting`, `appearance-setting-working` and `appearance-setting-home`. Each read `ui/src/styles.css` at a base commit that the session's shallow clone didn't hold ("a full history is needed"). With those three commits fetched, the three suites passed alone, and then in the whole run above.
- **No stack ran in this session.** The live suites skipped, as the 673 skips show, and no scratch-stack check was run (test plan, "Live check").
- **The story's own suites:**
  - `word-types-repair`: 13 passed, 0 failed.
  - The re-aimed suites: `word-types-check-and-repair` 10/0, `word-types-hold-concept-keys` 10/0, `word-types-agent-through-cli` 1/0, `list-rules` 8/0, `graph-rules-builder` 26/0.
  - `repair.test.js` (rule 11): 16/0.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0054-repair-gives-nodes-their-word-types.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md`
