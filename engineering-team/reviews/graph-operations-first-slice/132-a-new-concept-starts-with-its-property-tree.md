# Review: Story 132, a new concept starts with its property tree

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff, and was given the diff and the three documents, not the builder's conclusions.
**Date:** 2026-12-24
**Diff:** `git diff 859f33c5..f5933a6e` on `feat/new-concept-property-tree`: the story, design, test plan and failing tests (`f2bc6b74`), the code (`f5933a6e`). `859f33c5` was staging's tip.
**Written down by:** the builder, from the reviewer's report, with what was done about each finding.

## Quality gates

- [x] `npm test` on `69bfe400`, read with `npm run gate:status`: run `20261224T063800Z-8220-bf9a`, PASS, 14571 passed, 0 failed, 665 skipped, 804 of 804 suites. 29 suites skip because they need a live stack. An earlier full run on `145491f5` failed 3 (`word-link` WL1, `help-matches-answers` HM1, `mcp-server-http` OP5), corrected since and in the plan's Amendment 1.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [ ] Nothing was run against Neo4j.

The commits were rewritten once before the push, in the words of the story and the design record alone; the hashes here are the new ones, and every other file is the one the runs tested.

## Checked and found sound

- **The `commit` refactor.** `giveAddresses` and `makeProperty`, read line by line against staging: the address loop, freed addresses, nonces, tags, the order of links and parents-first keys are the same. One sequence of writes (create, add, nested add, two updates, a removal, a rename and an add, then a whole schema) on both trees gave the same nodes, tags, JSON, relationships and outcomes, tag uuids and time stamps left out.
- **The transaction.** Every graph read and write is in the one transaction, after the concept lock.
- **The refresh order.** On the normal path no node of the concept is named without its slug, and none is named twice in the answer.
- **Names.** 200 characters, `constructor`, `toString`, `hasOwnProperty`, `name`, `properties`, `3d` and others each give three nodes with the tree in line. A concept deleted and made again works.
- **Who reads the answer and the change entry.** The Explorer's "New concept" and its change table, `graph history`, protected concepts, firmware edits, the MCP guard and `graph batch`: mostly by reading.

## Findings

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Medium | After `update-concept`, a derive of a new concept builds on its stored entry and keeps the old names. Before, the concept had no entry and a derive read the graph. Reproduced on both trees, by the reviewer and again by the builder | Not fixed here: it is `update-concept`'s to fix, out of this story's scope. ADR 0132 Amendment 1, item 4. The owner is told, with the story on renames recommended next |
| 2 | Low to medium | `cacheNotRebuilt`'s description says `set-schema` retries the concept's own nodes; it doesn't retry four of the eight core nodes | Fixed: `create-concept` has its own description |
| 3 | Low | When only the first of the Properties Set's two refreshes fails, four entries name the set without its slug and the answer says nothing is behind | Fixed, with NP23 |
| 4 | Tests | `delete-concept` DC18 and DC45, and `delete-concept-agent-through-cli` XDC1, count eight nodes | Changed to the new counts; listed in the test plan's Amendment 1 for the owner |
| 5 | Low | The shared fixture's change wasn't in the plan; property writes on a new concept had thin coverage; NP14 holds less than the plan said | Written in the plan's Amendment 1; NP24 added |
| 6 | Low | Two file headers and the design record's function names were out of date | Fixed |
| 7 | To know | A new concept leaves eleven entries behind when deleted. A *property* concept that asks for more makes the next property write refuse | ADR 0132 Amendment 1, items 5 and 7 |

## Not checked

- A real Neo4j: locks, time, and the wait the refreshes add before the answer.
- `export nostr` and `export file` on a new concept.
- The Explorer in a browser.
