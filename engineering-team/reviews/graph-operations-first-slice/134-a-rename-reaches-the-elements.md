# Review: Story 134, a rename reaches the concept's elements

**Reviewer:** four Claude agents acting as Reviewers, one a round. None wrote any of the diff. Each was given the diff and the documents, not the builder's conclusions.
**Date:** 2026-12-25
**Diff:** the eight commits of `fix/rename-reaches-elements` titled "Story 134". The branch was put on staging's tip again after each round, so a commit named below by its hash is the one the round or the run read, not the one in the branch's history now.
**Written down by:** the builder, from the reviewers' reports, with what was done about each finding.

## Quality gates

- [x] `npm test` on `ddbd1bbba`, read with `npm run gate:status`: run `20261225T004254Z-27211-05d7`, FAIL: 811 of 811 suites run, 14,679 tests passed, 1 failed, 674 skipped. The failure was `mcp-server-http` HW8, whose stand-in server closes its port between two requests and answered one more on the busy machine. Nothing this story changes runs in it. Run again alone on the same commit, and on staging's tip, the whole suite passed both times. The skipped tests are the same number as in story 133's run, many because they need a live stack.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] Real Neo4j 5.26, in a container on the builder's cloud computer: see Time, and the runs marked below.

## Findings, first round

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Must fix | `loops-sweep` SW24 failed: `update-concept` now walks a class thread and wasn't on the sweep's list | Listed, with a rename over the loops (SW49). An existing suite that changes and that the approved plan didn't name: reported to the owner |
| 2 | Must fix | One of firmware's own nodes, added to an own concept, could be renamed with it while firmware safety is on (Neo4j) | It stays, as `update-node` refuses it (RE24; run again on Neo4j) |
| 3 | Must fix | An element made in a concept that took this one's old name and slug, then shared with this one, was renamed with it (Neo4j) | Its address tells where it was made (RE23, RE29; run again on Neo4j) |
| 4 | Should fix | A word-block field named `constructor` or `toString` was overwritten | Fixed (RE25) |
| 5 | Should fix | The operation's description said in one paragraph that such a call changes nothing, and in the next that it can | Fixed |
| 6 | Should fix | With a title written by hand, the same names again changed every element's title and recorded one name as both old and new | Fixed (RE26) |
| 7 | Nit | The name a concept holds, given with a new plural as the Explorer's form gives them, mended nothing | It mends and retries now (RE27) |
| 8 | Nit | An `lmdb:` json tag gets its JSON written inline, derived data with it | Left: `update-node` does the same. ADR 0134 Amendment 1, item 6 |
| 9 | Nit | An admin's repeat of the same names can now be refused | Written down: Amendment 1, item 5 |
| 10 | Nit | The change entries are read by a scan | Left: `graph history` reads them the same way |
| 11 | Nit | RE21 marked the name alone | It marks the title too |

## Findings, second round

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Should fix | The first fix for finding 3 read the first key in `wordTypes`: an element taken out and put back stopped following, and one made in another author's twin concept still followed (Neo4j) | The element's address decides, as the reviewer suggested; the slug and `wordTypes` only where the address says nothing (RE28, RE29). Of 1,527 elements on the reviewer's graph that held their concept's name, 1,524 have that concept's address ending, two were made elsewhere, and one, the installed-firmware list, has an address that says nothing |
| 2 | Should fix | No test for a header with no key | RE30 |
| 3 | Should fix | RE20 could pass the harness's time limit on a busy machine | 2,001 elements instead of 2,500, still three batches, and a longer limit for that test |
| 4 | Nits | Amendment 1, items 5 and 6 said too little | Fixed |

## Findings, third round

After the branch was put on staging's tip `0fd5d0b8f`, which had taken eight more pull requests. This round read the second round's fixes, the merge with staging's refresh that skips what hasn't changed, and staging's new firmware locks.

| # | Severity | Finding | What was done |
|---|---|---|---|
| 1 | Should fix | With firmware safety off, renaming firmware's concept *graph* rewrote the installed-firmware record, which staging now lets only an install change | It always stays (RE31, which fails on the code before) |
| 2 | Should fix | An address that ends in eight digits, such as a date, was taken for another concept's, so its element never followed | Only the hash of a concept the graph holds counts (RE32) |
| 3 | Nit | A date that failed to be written on the node isn't written again by a repeat | Left, and written down: Amendment 1, item 8. The stored JSON itself is right |

The merge with the refresh was found sound: the shared judge is passed on, and skipping can't leave an element behind. A fourth reader then read those two fixes and what staging had merged meanwhile, and found the code sound. One case had no test: where the address alone says that an element was made in another concept. RE33 covers it, and fails when that answer is taken out.

After the fixes, on `e42262dc6`: the new suite (33 passed) and the 47 other suites that name `update-concept` or the refresh, or cover the writes beside them, all passed. The times have not been measured again: the fixes add one read of the concept headers' addresses to a rename.

**The full run, repeated** on `1bb442a15`, the branch on staging's tip `2e99a15c7` (the Create Atoms button in it), read with `npm run gate:status`: run `20261225T170319Z-22242-8f1d`, which passed: 825 of 825 suites, 14,933 tests passed, none failed, 674 skipped. Two more pull requests (565 and 634) merged into staging during that run; on top of them the new suite and the 48 others chosen the same way were run again, and all passed.

## Time, on a real Neo4j

A concept with no elements, then 10, 100, 300 and 1,000, on a graph of 117,000 nodes; the whole call in milliseconds, the final code. The code before this story takes about 300 for each.

| Elements | Rename | Of it, the write | The same names again |
|---|---|---|---|
| 0 | 1,244 | 1,033 | 261 |
| 10 | 428 | 196 | 287 |
| 100 | 1,344 | 331 | 355 |
| 300 | 2,740 | 350 | 380 |
| 1,000 | 7,288 | 328 | 406 |

The first call of a process is slower, which is the first row. Three earlier rounds gave 7,769 to 7,955 for 1,000. The rest of the time is the refresh after the commit, about 7 ms an element. The estimate was 12 to 62 ms, from production's own figures, so a live instance may well be slower than this machine.

## Checked and found sound

- **Deadlocks.** Four renames at once with 20 `update-node` and 20 `add-to-concept` calls on 40 elements (Neo4j): no errors, one name on every element, none behind.
- **The walk** prunes: 14 layered diamonds took 421 database hits. The reads and locks use the `tapestryKey` index.
- **Refusals** come before any write, or roll back. No dry run, and not a batch step.
- **Every writer of `wordTypes`,** and firmware's 62 element files named "concept: element".

## Not checked

- Any live instance, and the Explorer in a browser.
- More than 1,000 elements on a real Neo4j.
- An admin and a protected concept, or a firmware concept with firmware safety off, on a real Neo4j: both by tests alone.

## Where it stands

No blocking finding is left after the four rounds. The owner approved what differs from the draft (ADR 0134 Amendment 1) on 2026-12-25, "Open the pull request". The story stays In Progress until the merge. Firmware reinstall: not needed.
