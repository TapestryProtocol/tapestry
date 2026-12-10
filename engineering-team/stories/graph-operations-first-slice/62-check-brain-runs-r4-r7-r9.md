# Story 62: `rules check-brain` runs R4, R7 and R9

**Status:** Done
**Created:** 2026-12-08
**Type:** Feature

## Background

Stories 57 to 61 built R0, R1, R2, R3, R5, R6, R8 and two kept entries in `src/operations/brain-rules/`. Three of the firmware's rules that read class threads still answer `not-built`:

- R4, "No node is of two sorts." The firmware's engine has four sorts: concepts (the instances of κ), relationship types (the instances of ρ), sets (the nodes an `IS_THE_CONCEPT_FOR` link ends at, and every node below one by `IS_A_SUPERSET_OF`) and intensions (the instances of ν, this instance's `validation-tool` concept). A node in two of them breaks the rule.
- R7, "Every concept is validated by one intension." In the engine's code: (a) each instance of κ is the end of some `IS_THE_JSON_SCHEMA_FOR` link; (b) each node such a link starts at is an instance of ν and starts exactly one. A concept with two intensions passes. The code is less strict than the sentence, and this rule follows the code. *(Since ADR 0062 Amendment 1, the rule follows the sentence: exactly one.)*
- R9, "Every set is an instance of τ", τ being this instance's `set` concept. The engine runs it only when the graph holds τ, and then each set must be an instance of τ.

The engine reads no labels for any of them. A fresh install of firmware v1.0.0 breaks none of the three: its 41 concepts each have one JSON schema, in the JSON schema concept one set below ν's superset, and the superset and properties-set concepts' supersets are below set's.

## User-facing description

As an agent or the owner, I want `rules check-brain` to name each node that is of two sorts, each concept with no intension, each node that validates a concept without being an intension or validates more than one, and each set outside the set concept, so that I can see where the graph's sorts break the firmware's rules.

## Acceptance criteria

- [ ] **AC1: Built.** R4, R7 and R9 each have a rule the walk runs. `rules check-brain` over the whole graph of an installed brain runs R0 to R9 and the two kept entries, in that order, and names R10, R11 and `tapestry-link-names-a-node` `not-built`, in that order.
- [ ] **AC2: R4.** Its items are the instances of κ, of ρ and of ν, each once. One that is of two sorts or more is a finding, `two-sorts`, its message naming each of its sorts in the engine's order (concept, relationship type, set, intension). A set alone, an instance of one concept alone, holds.
- [ ] **AC3: R7.** Its items are the instances of κ and the nodes an `IS_THE_JSON_SCHEMA_FOR` link starts at, each once. Findings: `not-validated`, an instance of κ that no such link ends at; `not-an-intension`, a node such a link starts at that is no instance of ν; `validates-many`, one whose links end at more than one node (two links to one node are one, as the engine counts a triple once). A node can have more than one. A concept two intensions validate holds. *(Amendment 1: it is `validated-many`, an instance of κ that such links from more than one node end at.)*
- [ ] **AC4: R9.** Its items are the nodes an `IS_THE_CONCEPT_FOR` or `IS_A_SUPERSET_OF` link ends at, each once. One that is a set and no instance of τ is a finding, `not-in-set-concept`. One that isn't a set (an `IS_A_SUPERSET_OF` link from a node that isn't one) holds here: it is R6's finding.
- [ ] **AC5: What is judged.** As in story 61: each rule judges a `TapestryNode` whose `tapestryKey` is text other than `''` and `'{}'`, tags and change entries aside, which are neither listed nor counted; placeholders, person nodes and trust-pipeline nodes are judged; a key two nodes share is listed once and left unjudged, `key-shared`; over the whole graph each counts `no-key` once a check, a node once however many of its kinds of item it is. Each reads a class thread as story 61 does, 12 sets down at most.
- [ ] **AC6: Order and pages.** Each rule's items come in the order of their keys, in one call, in pages of 1 and read by read; the kinds merged, each key once.
- [ ] **AC7: The way on.** Each finding has the node, no fix, a message naming the node, its address and its labels, and a way on that fits its code and the node: one of firmware's own; another author's; a node another operation makes with its wiring (a concept header, a JSON schema, a superset, a set with an address, or a property); the instance's own. Each names the operation that refuses where no graph operation mends the finding, and no way on sends the owner to an operation that refuses the node.
- [ ] **AC8: Can't run.** All three judge the whole graph only. R4 needs κ, ρ and ν; R7 needs κ and ν; with no address for one, or no concept at its address in the graph, the rule is `cannot-run`, as in story 61. R9 needs τ's address: with none it is `cannot-run`; with no node at it, it is in `notRun` as `no-set-concept: <reason>`, the engine's gate and no failure; with a node there that starts no `IS_THE_CONCEPT_FOR` link it is `cannot-run`, since every set would be a finding. Behind `canRun`, a call with no address leaves each item unjudged, `no-address`.
- [ ] **AC9: Cost.** No judging read walks up a class thread path by path: each concept's sets, and the graph's sets, are read once a read, node by node, so a diamond of sets under a superset costs its nodes and not its paths. Measured on a fresh install and on ADR 0061's large graph, with a diamond ladder.
- [ ] **AC10: The cursor.** The cursor's version is `brain-rules-6`. A cursor of `brain-rules-5` or before is refused, `invalid-cursor`.
- [ ] **AC11: Nothing else moves.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes, and nothing new in `brain-rules/` requires `src/operations/rules/` or `catalog/rules/`. R0, R1, R2, R3, R5, R6, R8 and the kept entries answer as before. `rules check` answers as before.
- [ ] **AC12: It reaches agents.** The declaration's description and the catalog's row say the three run, what their findings hold, what they count in `notJudged`, when they can't run, and what `no-set-concept` means.

## Out of scope

- R10 and R11, which stay `not-built`, as ADRs 0057 to 0061 left them.
- A repair for any of the three.
- R3's, R5's and R6's judging reads, which walk up a class thread path by path (ADR 0062 Consequences).

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0062-check-brain-runs-r4-r7-r9.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/62-check-brain-runs-r4-r7-r9.test-plan.md`
- Follow-up (2026-12-09): ADR 0062 Amendment 1. Avi ruled that the rule's "one" means exactly one, so R7 gives `validated-many` for an instance of κ that `IS_THE_JSON_SCHEMA_FOR` links from more than one node end at, counting each node once. The other three codes are unchanged. Each of the new code's three ways on was checked against the code. The cursor goes to `brain-rules-8`.
