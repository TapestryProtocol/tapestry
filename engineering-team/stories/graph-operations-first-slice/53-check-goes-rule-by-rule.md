# Story 53: `rules check` goes rule by rule with a limit, and a finding can be about more than one node

**Status:** Done
**Created:** 2026-12-03
**Type:** Feature
**Loom:** part of A10.31 — https://loom.brainstorm.world/t/A10.31

## Background

`rules check` runs every rule over the whole scope on every page. It sorts the findings by node and cuts a page out of them (`_rules.js`, `findingsIn`; `check.js`). On a big graph each page costs the whole check. A finding must also name one node, since the order, the id and the cursor are built on a node's key. The rules still to be checked find things that have no one node: a link type, a link, a concept.

`lifecycle seed-firmware` runs every rule that has a scan (`_seed.js`, `rulesCheck`). A rule that gains a scan joins every install, whether or not it should.

Rule 6, `set-has-a-parent`, has no scan, so a check can't run it.

The answers on pull request #248 (2026-12-03, read and approved by David) settle the questions this story rests on. ADR 0053 lists them.

## User-facing description

As an agent or the owner, I want a check of a big graph to answer in bounded time and carry on from where it stopped, so that I can check the whole graph a page at a time.

## Acceptance criteria

- [ ] **AC1 — Rule by rule, with a limit.** A check goes through its rules in the rulebook's order. It stops when the next finding doesn't fit the page of `limit`, when it has judged 20,000 items in the call, or after 20 seconds. A page that is full doesn't end the call: the check goes on past items that break nothing, so a check whose findings fit the page ends with no cursor. The answer's `stopped` says which: `page-full`, `item-limit` or `time-limit`. It is null on the last page.
- [ ] **AC2 — Carrying on.** The answer's `cursor` carries on from where the call stopped. A check stopped by a limit and carried on to the end gives the same findings and the same counts as one that wasn't stopped. A page may hold fewer findings than `limit`, or none, and still have a cursor.
- [ ] **AC3 — Counts so far.** `judged`, `found` and `notJudged` count up to the end of the page. `complete` is false on every page that has a cursor. On the last page it is what it was.
- [ ] **AC4 — A finding's subject.** Each finding gains `subject: { kind, key }`. For a subject that is one node, `node` is filled as before. For any other, `node` is null.
- [ ] **AC5 — Ids.** The id of a finding about one node is what it was, for every finding rules 11 and 12 give. A finding about anything else has an id of the form `<rule>:<kind>=<part>+<part>:<12 hex digits>`. `rules repair` reads both forms.
- [ ] **AC6 — Whole rules.** A rule marked `whole` is given no page. Its items are judged in one go, and its findings are then paged. No rule is marked so yet.
- [ ] **AC7 — Old cursors.** A cursor made before this change is refused `invalid-cursor`.
- [ ] **AC8 — Rule 6.** `set-has-a-parent` has a scan. A check reports a set under no superset or set, over the graph, a concept and a node. A superset and a node with no address, such as a card set, aren't reported. `notRun` then names 9 rules.
- [ ] **AC9 — The install's own list.** `lifecycle seed-firmware` runs a list of rules it keeps. Its answer's `rulesCheck.leftOut` names each rule with a scan that it left out, and why. A test fails for a rule with a scan that is on neither list.
- [ ] **AC10 — It reaches agents.** The schema, the description and the catalog's row say all of this. An agent pages a check to the end through the external CLI.

## Out of scope

- A scan for any rule but rule 6.
- Any change to `docs/GRAPH_RULES.md` or to the firmware's rule items. The rulebook's entry 6 still says the check will run it later, until the rules' wording changes in one pass.
- A time limit on a single read. A slow read can overrun the 20 seconds.
- Timings on a large graph. The two limits are first values, to be changed once they are timed.
- A repair for rule 6's findings.

## Open questions

For David, at review:

1. **The limit's numbers.** 20,000 items or 20 seconds a call. He agreed to a limit and named no numbers.
2. **Counts so far ride in the cursor,** so the last page holds the totals. The other way is counts for each page alone.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0053-check-goes-rule-by-rule.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.test-plan.md`
- Review: `engineering-team/reviews/graph-operations-first-slice/53-check-goes-rule-by-rule.md`
