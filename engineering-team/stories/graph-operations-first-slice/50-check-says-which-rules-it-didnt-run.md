# Story 50: `rules check` says which rules of the rulebook it didn't run, and whether its answer is complete

**Status:** Done
**Created:** 2026-12-02
**Type:** Feature
**Loom:** part of A10.31 — https://loom.brainstorm.world/t/A10.31

## Background

The rulebook, `docs/GRAPH_RULES.md`, holds 12 rules. `rules check` runs the two that declare a scan. Its answer names those two in `rules`, and says nothing of the other ten. A check that finds nothing reads as a graph with nothing wrong. One session's notes on a hosted instance had to add by hand that "nothing found" meant those two rules only.

## User-facing description

As an agent or the owner, I want a check to say which rules it didn't run and why, so that I don't take an answer with no findings for a graph that meets every rule.

## Acceptance criteria

- [ ] **AC1 — What it didn't run.** `rules check` answers `notRun`: each rule of the rulebook that it didn't run, by its number, with `why`: `no-scan` (the check can't run it yet), `no-code` (the rulebook has it and no rule file does, whatever else enforces it), `not-loaded` (its rule file failed to load, or was left out as invalid), or `not-asked` (the call named other rules). A retired rule isn't in it. Every page has it.
- [ ] **AC2 — Whether it is complete.** It answers `complete`: true when `notRun` and `notJudged` are both empty and the rulebook's list could be read. Today it is false for every call.
- [ ] **AC3 — Nothing else changes.** The findings, their ids, the order, the pages, the refusals and what each rule judges are as they were. `rules repair` and `lifecycle seed-firmware` are as they were.
- [ ] **AC4 — It reaches agents.** The answer's schema declares both, the description says what they mean, the catalog's row names them, and the command and the external CLI show them.

## Out of scope

- A scan for any other rule, and any change to a rule.
- What a rule leaves out without counting it, such as rule 12's nodes with no `TapestryNode` label (ledger `2026-11-17-walk-skips-unlabelled-keyed-nodes`). `complete` speaks for the rules and for what they count.
- `rules list-rules`.

## Open questions

For David, at review:

1. **May the answer gain the two fields?** They amend ADR 0045 Decision 5.
2. **Is the list of rules the firmware's graph-rule element files?** ADR 0050 says why.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0050-check-says-which-rules-it-didnt-run.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/50-check-says-which-rules-it-didnt-run.md`
