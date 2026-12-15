# Test Plan: Story 129 — the external CLI follows `cursor` with `--all-pages`

**Story:** `engineering-team/stories/graph-operations-first-slice/129-cli-follows-cursor.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0129-the-cli-follows-cursor-and-returns-the-pages.md`
**Date:** 2026-12-14

## Coverage map

`test/external-cli.test.js` gains the PG tests. They run against a stand-in instance of their own, `PAGES`, started in the suite's setup with the fixture catalog and one more operation, `graph pages`: a read with the inputs `plan` and `cursor`, which answers by a fixed plan and counts its runs. Its plans: `three` (cursors `c1`, `c2`, then null), `one` (null at once), `refuse2` (its declared refusal `not-found` on page 2), `fail2` (an error on page 2), `repeat` (`c1`, then `c1` again) and `endless` (`c1`, `c2`, `c3`, … without end). A cursor the plan doesn't hold is refused `invalid-cursor`. Each page's `data` holds its page number, the cursor it was given and the plan, so a test can tell the pages apart.

`test/operations/all-pages-agent-through-cli.test.js` is a new suite of its own under `test/operations/` (it is found by the gate without a registry line), modelled on `test/operations/graph/list-misfits-agent-through-cli.test.js`: the real catalog, the real sign-in, `test/helpers/misfitsGraph.js`'s seed and an admin's own key.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | `PG1: --all-pages follows three pages: one document with pages 3 and each page's data in order, exit 0, and the requests sent no cursor, then c1, then c2, one after another` | `test/external-cli.test.js` | integration |
| AC1 | `PG2: an operation that answers one page gives pages 1` | `test/external-cli.test.js` | integration |
| AC2 | `PG3: --cursor with --all-pages starts from that cursor` | `test/external-cli.test.js` | integration |
| AC3 | `PG4: --all-pages with an operation that takes no cursor exits 2, says it does not page, and sends nothing to its route` | `test/external-cli.test.js` | integration |
| AC3 | `PG5: --all-pages with one of the CLI's own commands, or a group's listing, exits 2` | `test/external-cli.test.js` | integration |
| AC4 | `PG6: a refusal on page 2 prints that refusal as a single call would, exits 1, and stderr names page 2 and the one page read before it; a failure on page 2 exits 3 the same way` | `test/external-cli.test.js` | integration |
| AC5 | `PG7: a cursor the instance repeats ends the call: exit 3, nothing on stdout, stderr says it repeated a cursor` | `test/external-cli.test.js` | integration |
| AC6 | `PG8: --max-pages 2 with a third page waiting exits 3 with nothing on stdout, gives the count and says to raise it; --max-pages 3 over three pages answers` | `test/external-cli.test.js` | integration |
| AC6 | `PG9: --max-pages 0, a word, no value, without --all-pages, twice with two values, and --all-pages with a value each exit 2 and send nothing to the route` | `test/external-cli.test.js` | integration |
| AC7 | `PG10: without --all-pages a paged operation sends one request and prints the instance's answer as it came, its cursor included` | `test/external-cli.test.js` | integration |
| AC9 | `PG11: help, the set-up page, a paged operation's --help and the README name --all-pages and --max-pages; the paging table's default is 1000` | `test/external-cli.test.js` | integration |
| AC9 | `SK3: the skill and the CLI agree` (extended): the skill names `--all-pages` and `--max-pages <n>`, and a command it shows steps over `--all-pages` as a flag with no value | `test/external-cli.test.js` | unit |
| AC9 | `HM19` and `HM20` (a row added): the span `--all-pages` in "A node in more than one concept" has a row of a new kind, `flag`, held to the CLI's paging table | `test/operations/help-matches-answers.test.js` | unit |
| AC8 | `XA1: one --all-pages call returns every page of whole-graph graph list-misfits at limit 1, one request a page, each page equal to a hand-made loop's, the last with its totals` | `test/operations/all-pages-agent-through-cli.test.js` | integration |
| AC10 | `K10` and `K13` (unchanged) hold `parseFlags` and `resolveValues` to the internal command's; `git diff --stat origin/staging...HEAD -- src bin` prints nothing | `test/external-cli.test.js`; the review's diff check | unit; review |

## Edge cases

- [ ] A page with a success and `data.cursor` an empty string ends the loop, as null does (PG2 covers null; the loop's condition is "a non-empty string").
- [ ] The cursor given with `--cursor` counts as sent: an instance that answers it back is a repeated cursor (PG7's plan `repeat` from the start; PG3 covers the given cursor).
- [ ] A refusal on page 1 is printed as a single call prints it, exit 1, and stderr says no page was read before it (PG6).
- [ ] `--all-pages` with `--help` after a paged operation prints its help and calls nothing (PG11).
- [ ] `--all-pages` is refused before any file form is read: with an operation that takes no cursor, a `--<input>-file` that names a file that doesn't exist still gives the "does not page" error (PG4).
- [ ] Every request of a run goes after the last one's answer: the stand-in records requests in the order they arrive, and each page's `data` names the cursor it was given (PG1).
- [ ] The default bound, 1000, is read from the table, not run to (PG11): a thousand stand-in calls would add tens of seconds to the gate for one constant.

## Test infrastructure

- Test framework: each suite is `node <suite>`, run by the gate engine; a result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Both suites are stack-free: `test/helpers/externalCliServer.js` serves the catalog over loopback ports, with the real sign-in.
- Firmware state: none.
- Fixtures: the PG fixture operation `graph pages` (in `test/external-cli.test.js`); `test/helpers/misfitsGraph.js`'s seed for XA1.

## How to run

```
node test/external-cli.test.js
node test/operations/all-pages-agent-through-cli.test.js
```

## Verification

The new tests fail with the current code: the CLI reads `--all-pages` as an unknown first word. Confirmed at the commit that adds them; the review records the run.
