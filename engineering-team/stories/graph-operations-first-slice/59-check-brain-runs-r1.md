# Story 59: `rules check-brain` runs R1, every node is an instance of some concept

**Status:** In review
**Created:** 2026-12-08
**Type:** Feature

## Background

Stories 57 and 58 built R0, R2 and R8 in `src/operations/brain-rules/`. The other 12 rules answer `not-built`.

R1 says every node is an instance of some node. The firmware's engine reads it so: a node is an instance of a concept when it is an element (`HAS_ELEMENT`) of a set on that concept's class thread, the concept's superset (`IS_THE_CONCEPT_FOR`) or a set below it by `IS_A_SUPERSET_OF`; and each node that is an instance of no concept breaks R1.

The old rulebook's entry `node-has-a-concept` asked more of a node. It didn't count the word concept, since word's class thread reaches nearly every element through the other concepts' supersets, which sit under word's own. It left tags and change entries out. A scan for it, which also left out person nodes, placeholders and the trust pipeline's card sets and cards and counted them, was written and never merged.

The team set R1's scope on 8 December 2026. Tags (`NostrEventTag`) and change entries (`GraphChange`) are neither listed nor counted. Change entries stay out until the firmware has a concept for them, which is deferred. Person nodes, placeholders and the trust pipeline's nodes are counted in `notJudged`. A finding is `no-concept`, the kernel's sentence, or `only-word`, the stricter reading: a node whose only concept is word.

## User-facing description

As an agent or the owner, I want `rules check-brain` to name each node that no concept's class thread reaches, and each that only word's reaches, with a way on that fits the node, so that I can put it in a concept or take it out.

## Acceptance criteria

- [ ] **AC1 — R1 is built.** The list's R1 entry has a rule the walk runs. `rules check-brain` over the whole graph runs R0, R1, R2 and R8, and names the other 11 `not-built`.
- [ ] **AC2 — Its items.** R1 judges one item per node with the label `TapestryNode` and a `tapestryKey` other than `''` and `'{}'`, about `{ kind: node, key: <its tapestryKey> }`, in the order of the key, read from the key's index a page at a time. It leaves out tags and change entries, and the kinds of AC5. A key two nodes share is one item, left unjudged and counted in `notJudged` as `key-shared`; the check neither stops nor passes over it.
- [ ] **AC3 — What reaches a node.** A concept reaches a node when a path runs from the concept by `IS_THE_CONCEPT_FOR` to a node, down `IS_A_SUPERSET_OF` at most 12 times, then by `HAS_ELEMENT` to the node. As in the firmware's engine, the concept is any node with that first link, whatever its labels, and so is the set below it. The word concept is the node at this instance's address for the firmware's `word`.
- [ ] **AC4 — The findings.** A node no concept reaches is `no-concept`. A node only word reaches is `only-word`. A node some other concept reaches holds, whether or not word reaches it too. Each finding has the node (`node`), no fix, a message that names the node and its labels, and a way on that fits it: a concept header or a concept's structural node, one of firmware's own nodes, another author's node, and one of this instance's own, each get their own.
- [ ] **AC5 — What it doesn't judge.** Over the whole graph R1 counts, in `notJudged`, each node it leaves out, by the first kind it fits: `no-key` (no `tapestryKey`, `''`, `'{}'`, a key that isn't text, or no label `TapestryNode`), `person-node` (`NostrUser`), `placeholder` (no `created_at`, and either a `NostrEvent` or a node with an address, a `uuid` that is text other than `''`, and no label but `TapestryNode`) and `trust-pipeline-node` (`SetOfNostrUserWotMetricsCards` or `NostrUserWotMetricsCard`). Each kind is one count, read once per check however many calls it takes. A tag or a change entry is in none of them.
- [ ] **AC6 — When it can't run.** R1 judges the whole graph. Over a concept or a node, with no address for word (no assistant key, or no `word` in the active firmware), or with no concept at that address in the graph (no `TapestryNode` there that starts an `IS_THE_CONCEPT_FOR` link), it is in `notRun` as `cannot-run`, with the reason; the last names the address and says to install the firmware again (`lifecycle seed-firmware`). Behind `canRun`, a call with no address leaves each node unjudged, `no-address`.
- [ ] **AC7 — The cursor.** The cursor's version is `brain-rules-3`. A cursor made before R1 was built is refused, `invalid-cursor`.
- [ ] **AC8 — Nothing else moves.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes. R0, R2 and R8 answer as before. `rules check` answers as before: none of its rules counts what it leaves out.
- [ ] **AC9 — It reaches agents.** The declaration's description and the catalog's row say R1 runs, what its findings hold and what it counts in `notJudged`.

## Out of scope

- Any repair.
- A concept's or a node's scope for R1.
- Judging the nodes of AC5. A node with no key is R0's finding; the others wait for the concepts the firmware will give them.
- A node 13 or more sets below a concept's superset. R2 and R8 stop at 12 sets as well.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0059-check-brain-runs-r1.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/59-check-brain-runs-r1.test-plan.md`
