# Story 60: `rules check-brain` runs two kept entries, `enumerated-value-allowed` and `word-types-hold-concept-keys`

**Status:** Done
**Created:** 2026-12-08
**Type:** Feature

## Background

Stories 57 to 59 built R0, R1, R2 and R8 in `src/operations/brain-rules/`. The firmware keeps three entries of the old rulebook beside its rules; all three answer `not-built`.

`word-types-hold-concept-keys` runs today in the old rulebook (`src/operations/rules/word-types-hold-concept-keys.js`): `rules check` lists every node a concept's class thread reaches, and finds each key of such a concept that the node's `wordTypes` lack. `rules repair` gives the instance's own nodes the keys they lack. Its findings, their fixes and their ways on are settled, and `rules repair` takes a finding by its id.

`enumerated-value-allowed` is a write guard there and nothing more: `graph create-element`, `update-node` and `add-to-concept` refuse a value of an enumerated field that doesn't name an element of the link's source. The values already in the graph are read on request, one concept at a time: `graph list-misfits` judges a concept's elements by this rule, and `graph enumerate` reports the values of the field it links (`valuesReport`). No check over the graph reads them. A scan for it was written for the old rulebook and never merged.

ADR 0057 Decision 1 keeps `brain-rules/` from joining the old rulebook, and a test holds it to that: no file of the folder requires `src/operations/rules/`.

## User-facing description

As an agent or the owner, I want `rules check-brain` to name each node whose `wordTypes` lack a concept's key, and each value of an enumerated field already in the graph that names no element of its source, so that I can see what to mend without running the old rulebook.

## Acceptance criteria

- [ ] **AC1 — Both are built.** The list's entries `enumerated-value-allowed` and `word-types-hold-concept-keys` each have a rule the walk runs. `rules check-brain` over the whole graph runs R0, R1, R2, R8, `enumerated-value-allowed` and `word-types-hold-concept-keys`, in that order, and names the other nine `not-built`, in the list's order. `tapestry-link-names-a-node` stays `not-built`.
- [ ] **AC2 — word-types is the old rule.** Its entry runs the old rulebook's rule, required when a check runs it and never when the folder loads; no file of `brain-rules/` but that entry requires anything of `src/operations/rules/`, and it requires that one file alone. Its items, findings, ids, fixes and ways on are the old rule's: over the graph, a concept or a node, `rules check-brain` and `rules check` give the same findings with the same ids, so `rules repair` takes either's id. `rules check-brain` never repairs.
- [ ] **AC3 — word-types' additions.** A key two nodes share is left unjudged, `key-shared`, and not handed to the old rule. Over the whole graph it counts in `notJudged`, once a check, `no-key`: each node a concept's class thread reaches that has no label `TapestryNode` or no `tapestryKey` it can list. Tags and change entries are neither listed nor counted.
- [ ] **AC4 — enumerated's items.** Over the whole graph its items are the elements of each concept that has an enumerated field, `{ node: <tapestryKey> }`, in the order of the key, a page at a time; with no `ENUMERATES` into a concept's field, one read and nothing. No read of a page passes the whole graph: it reads down from the concepts' headers while they hold few of the graph's nodes, and from the key's index when they hold many. Over a concept, its elements when it has an enumerated field, else nothing. Over a node, that node, with no read.
- [ ] **AC5 — enumerated's reading is the guard's.** For each concept with an enumerated field that reaches a node, the node's JSON (its json tag, with the owner's sections kept beside it laid over) goes through the guard's own check. A value names an element only as `tapestry:<tapestryKey>`, the key in lower case: a name, a slug, an address, a bare key or one in upper case doesn't (`not-a-reference`). The key must name a node that isn't a tag or a change entry (`names-no-node`), an element of the source's superset or a set below it (`not-in-source`), that counts from the owner's point of view (`not-counted`). A null, and a field left out, aren't judged. On the same JSON, the check and the guard find the same fields and the same values.
- [ ] **AC6 — enumerated's findings.** One `value-not-allowed` finding for each node, concept and field, about `{ kind: node, key }`: the field's place in `key`, the concept in `concepts`, the node in `node`, the guard's message, no fix, and a way on that fits the node (the concept's section kept beside the node, whatever the node; one of firmware's own; a person node or a placeholder; the instance's own; another author's letter) and each reason it holds. A field linked from two supersets is one finding.
- [ ] **AC7 — enumerated's counts.** A node whose JSON can't be read (no json tag and no sections, two json tags, one that doesn't parse or isn't an object, sections that don't parse, an LMDB reference the store has no entry for or can't read) is unjudged, `no-json` or `unreadable-json`. A key two nodes share is unjudged, `key-shared`. Over the whole graph it counts in `notJudged`, once a check, `no-key`: each element of an enumerated concept with no label `TapestryNode` or no key it can list.
- [ ] **AC8 — Scope.** Both run over the whole graph, a concept or a node: over a concept or a node, R0, R1, R2 and R8 are `cannot-run` and these two run.
- [ ] **AC9 — The cursor.** The cursor's version is `brain-rules-4`. A cursor made before these two were built is refused, `invalid-cursor`.
- [ ] **AC10 — Nothing else moves.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes. The guard refuses what it refused, with the same findings. `rules check` answers as before. R0, R1, R2 and R8 answer as before.
- [ ] **AC11 — It reaches agents.** The declaration's description and the catalog's row say both run, what their findings hold, and what they count in `notJudged`.

## Out of scope

- `tapestry-link-names-a-node`.
- Any change to what `word-types-hold-concept-keys` reads or finds, its scan's cost among them (ledger row `2026-12-03-rule-12-scan-walks-every-element`).
- A repair for `enumerated-value-allowed`.
- A structured list of an enumerated finding's values and reasons beside its message.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0060-check-brain-runs-two-kept-entries.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/60-check-brain-runs-two-kept-entries.test-plan.md`
