# Story 58: `rules check-brain` runs R2, every middle node is an instance of ρ

**Status:** In review
**Created:** 2026-12-08
**Type:** Feature

## Background

Story 57 gave the firmware's rules their own folder, `src/operations/brain-rules/`, and the command `rules check-brain`, with R0 and R8 built. The other 13 rules answer `not-built`.

R2 says every middle node is an instance of ρ. In a triple (a, t, b) the middle node is t, the relationship type. In Neo4j each link has one type, so R2 asks of every relationship type in use that some instance of ρ declares it. The firmware's engine reads it so: each type on a triple of the graph that isn't an instance of ρ breaks R2.

The old rulebook's entry `relationship-type-allowed` judged less. It checked the links an owner or admin adds, and let pass eleven types the software writes itself: `INHERITS_FROM`, `FOLLOWS`, `MUTES`, `REPORTS`, `TAGS`, `PROVIDED_THE_TEMPLATE_FOR`, `IMPORT`, `SUPERCEDES`, `SPECIFIC_INSTANCE`, `WOT_METRICS_CARDS` and `SERVES`. Firmware v1.0.0 declares none of them. R2 lets none pass.

## User-facing description

As an agent or the owner, I want `rules check-brain` to name each relationship type in use that the graph doesn't declare, with how many links have it and an example or two, so that I can declare the type or take its links out.

## Acceptance criteria

- [ ] **AC1 — R2 is built.** The list's R2 entry has a rule the walk runs. `rules check-brain` over the whole graph runs R0, R2 and R8, and names the other 12 `not-built`.
- [ ] **AC2 — Its items.** R2 judges one item per relationship type in use in the graph, about `{ kind: type, key: <the type> }`, in the order of the subject's text, and pages them as the walk asks.
- [ ] **AC3 — What declares a type.** A type holds when an instance of ρ declares it: an element of a set on the class thread of this instance's relationship type concept, found as R8 finds them, whose json tag's `relationshipType.alias` is the type. An element of another concept, or of no set, declares nothing.
- [ ] **AC4 — The finding.** A type in use that nothing declares is a finding, `not-declared`. Its message gives how many links have the type and one or two of them, by the tapestryKeys of their ends. When the relationship type concept isn't in the graph, every type in use is `not-declared`, and the message says why. A type listed by the database that no link has is no finding.
- [ ] **AC5 — No type passes for its maker.** A type the software writes is judged like any other. When it is one of the eleven above, the message names what writes it.
- [ ] **AC6 — What it can't judge.** When the LMDB store can't give some element's json, because a read of it throws or it has no entry for the element's reference, an undeclared type is left unjudged, counted in `notJudged` as `json-unreadable`, since that element may declare it. A type some readable element declares still holds.
- [ ] **AC7 — When it can't run.** R2 judges the whole graph. Over a concept or a node, or with no assistant key or no relationship type concept in the active firmware, it is in `notRun` as `cannot-run`, with the reason.
- [ ] **AC8 — Nothing else moves.** Nothing in `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `catalog/lifecycle/_seed.js` changes. R8 answers as before.
- [ ] **AC9 — It reaches agents.** The declaration's description and the catalog's row say R2 runs, and what its findings hold.

## Out of scope

- Any repair, and any change to what the install declares.
- A concept's or a node's scope for R2.
- A field for a finding's count and examples apart from its message. A finding as `rules check` answers one has no such field; the message holds them.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0058-check-brain-runs-r2.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/58-check-brain-runs-r2.test-plan.md`
