# Story 51: `rules list-rules` answers the rulebook's rules, and what the operations do with each

**Status:** Done
**Created:** 2026-12-03
**Type:** Feature
**Loom:** part of A10.31 — https://loom.brainstorm.world/t/A10.31

## Background

The rulebook, `docs/GRAPH_RULES.md`, holds 12 rules. An agent can meet them only through a refusal, through `rules check`'s findings, or by reading the repo. The catalog's §4 has a `list-rules` row, "Every rule, what it requires, and whether it refuses a write or only reports", not built. Story 50 made `rules check` name the rules it didn't run, and nothing says what those rules are.

## User-facing description

As an agent or the owner, I want to list the graph's rules, with what each asks for and whether the check runs it and the repair fixes it, so that I know what a graph is held to and what to look at by hand.

## Acceptance criteria

- [x] **AC1 — The rules.** `GET /api/tapestry/rules/list-rules` takes no input. It answers each rule of the rulebook, retired ones too, by number: its number, name, what it says, its kind, whether it refuses or reports (in words), who enforces it, its status and its source.
- [x] **AC2 — What the code does.** For each: `refuses` (true, false, or null for a rule with no rule file), its refusals with their statuses, `checked` (whether `rules check` runs it) and `repaired` (whether `rules repair` makes a fix for some of its findings).
- [x] **AC3 — What the graph holds.** For each, `installed`, as the next firmware install would find it: `same`; `differs`, the instance's own element for it holds other JSON than the rule's file, or JSON that can't be read; `missing`, there is none; `blocked`, only another author's element has the name; or null, when there is nothing to compare.
- [x] **AC4 — When the rulebook's files can't be read.** It answers the rules the code holds, with no words, and `bookRead: false`. When only some can't, only theirs have no words.
- [x] **AC5 — It reaches agents.** It is for the owner and admins. It has its route, its command and its /docs entry from the declaration, and the catalog's row says it is built. An agent has used it through the external CLI.

## Out of scope

- A filter, a page, or one rule by name: there are 12.
- The rules of another author, and which count from a point of view (story 41).
- Any change to a rule, to `rules check` or to `rules repair`.
- The words of BIBLE §10's eleven rules.

## Open questions

For David, at review:

1. **The firmware's element files are the source,** as story 50 has them, and the graph's elements are compared with them. ADR 0041 pictured the graph's elements as the source. ADR 0051 says why not.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0051-rules-list-rules.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/51-rules-list-rules.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/51-rules-list-rules.md`
