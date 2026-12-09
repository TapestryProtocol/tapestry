# Story 61: `rules check-brain` runs R3, R5 and R6

**Status:** Done
**Created:** 2026-12-08
**Type:** Feature

## Background

Stories 57 to 60 built R0, R1, R2, R8 and two kept entries in `src/operations/brain-rules/`. Six of the firmware's rules answer `not-built`. Three of them read only the class-thread links and the concepts for concepts and for supersets:

- R3, "Every node with an instance is an instance of κ." In the firmware's engine, each node with an `IS_THE_CONCEPT_FOR` link whose class thread holds at least one element must itself be an element of a set on κ's class thread. κ is this instance's concept-header concept.
- R5, "Every concept has exactly one superset", in three parts: (a) each instance of κ has exactly one `IS_THE_CONCEPT_FOR` link out; (b) each node such a link ends at is an instance of σ, this instance's superset concept; (c) each instance of σ is a set.
- R6, "Every ε and π triple starts at a set": the node each `HAS_ELEMENT` and `IS_A_SUPERSET_OF` link starts at is a superset, or below one by `IS_A_SUPERSET_OF`.

The engine reads no labels for any of them: a node is a concept because it has the link, a set because the links reach it.

A fresh install of firmware v1.0.0 breaks R5: nine of firmware's own supersets are elements of set's superset and not of superset's superset, so they aren't instances of σ. Nothing in the graph operations puts a superset in the superset concept: `graph add-to-concept` refuses that concept (`made-elsewhere`).

## User-facing description

As an agent or the owner, I want `rules check-brain` to name each concept outside the concept for concepts, each concept with no superset or more than one, each superset outside the superset concept, each instance of the superset concept that isn't a set, and each node that holds elements or sets without being a set, so that I can see where the graph's class threads break the firmware's rules.

## Acceptance criteria

- [ ] **AC1 — Built.** R3, R5 and R6 each have a rule the walk runs. `rules check-brain` over the whole graph runs R0, R1, R2, R3, R5, R6, R8 and the two kept entries, in that order, and names the other six `not-built`, in the list's order.
- [ ] **AC2 — R3.** Its items are the nodes an `IS_THE_CONCEPT_FOR` link starts at. One whose class thread (that link, `IS_A_SUPERSET_OF` at most 12 sets down, then `HAS_ELEMENT`) reaches an element, and which no class thread of κ reaches, is a finding, `not-a-concept`. One with no element isn't judged further and holds.
- [ ] **AC3 — R5.** Its items are the instances of κ, the nodes an `IS_THE_CONCEPT_FOR` link ends at, and the instances of σ, each once. Findings: `no-superset`, an instance of κ with no `IS_THE_CONCEPT_FOR` link out; `many-supersets`, one whose links out end at more than one node (two links to one node are one superset, as the engine counts a triple once); `superset-not-in-superset-concept`, a node such a link ends at that is no instance of σ; `not-a-set`, an instance of σ that no concept's class thread reaches as a set. A node can have more than one.
- [ ] **AC4 — R6.** Its items are the nodes a `HAS_ELEMENT` or `IS_A_SUPERSET_OF` link starts at, each once. One that is no set (no `IS_THE_CONCEPT_FOR` link ends at it or at a node above it by `IS_A_SUPERSET_OF`, at most 12 sets up) is a finding, `not-a-set`, its message giving how many links of each type start at it. R6 needs no concept.
- [ ] **AC5 — What is judged.** Each rule judges a `TapestryNode` with a `tapestryKey` that is text other than `''` and `'{}'`; tags and change entries are neither listed nor counted. A placeholder, a person node or a trust-pipeline node is judged like any other. A key two nodes share is listed once and left unjudged, `key-shared`. Over the whole graph each counts in `notJudged`, once a check, `no-key`: each node of its items that has no such key, or no label `TapestryNode`, counted once however many of its kinds of item it is.
- [ ] **AC6 — Order and pages.** Each rule's items come in the order of their keys, in one call, in pages of 1 and read by read; a rule that reads several kinds of item merges them in that order, each key once.
- [ ] **AC7 — The way on.** Each finding has the node, no fix, a message naming the node, its address and its labels, and a way on that fits its code and the node, by the first that fits (ADR 0061 Decision 4). For R3: one of firmware's own; another author's node; a concept header; the instance's own. For R5's and R6's `not-a-set`: one of firmware's own; a superset or set that `graph link-set` takes, whoever wrote it; another author's node; the instance's own. A superset of firmware's outside the superset concept says what a reinstall makes, and names the ledger row for the supersets a fresh install of v1.0.0 leaves out. No way on sends the owner to an operation that refuses the node.
- [ ] **AC8 — Can't run.** All three judge the whole graph only. R3 needs κ, R5 needs κ and σ: with no address for one (no assistant key, or no such concept in the firmware), or no concept at its address in the graph (a `TapestryNode` with that `uuid` and an `IS_THE_CONCEPT_FOR` link), the rule is `cannot-run`, the reason naming the concept's address and `lifecycle seed-firmware`. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.
- [ ] **AC9 — Cost.** No read lists or counts R6's items by walking every `HAS_ELEMENT` link while every such link starts at a set: it reads down from the sets then, and walks the links only when some link starts elsewhere, which is when R6 has something to report. Both reads list the same items.
- [ ] **AC10 — The cursor.** The cursor's version is `brain-rules-5`. A cursor made before these three were built is refused, `invalid-cursor`.
- [ ] **AC11 — Nothing else moves.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes, and nothing new in `brain-rules/` requires `src/operations/rules/`. R0, R1, R2, R8 and the kept entries answer as before. `rules check` answers as before.
- [ ] **AC12 — It reaches agents.** The declaration's description and the catalog's row say the three run, what their findings hold, what they count in `notJudged`, and when they can't run.

## Out of scope

- R4, R7 and R9, the next story.
- Any change to the firmware or its install, among them the nine supersets a fresh install leaves out of the superset concept: R5 reports them as it finds them.
- A repair for any of the three.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0061-check-brain-runs-r3-r5-r6.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/61-check-brain-runs-r3-r5-r6.test-plan.md`
