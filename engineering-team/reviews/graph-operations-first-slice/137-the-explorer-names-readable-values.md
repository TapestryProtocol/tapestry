# Review: Story 137 — the Explorer names the element a readable value stands for

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-29
**Diff:** `git diff origin/staging...HEAD` (commit 52d43ebfd)
**Story and test plan:** `engineering-team/stories/graph-operations-first-slice/137-the-explorer-names-readable-values.md` and its `.test-plan.md`. No ADR (a bug fix); ADR 0136 read as background.

## Quality gates

**Gate: pending.** `20261229T044135Z-27380-b440 [review137]`, on 52d43ebf, was running with 5 of 873 suites done when this was written. It was stopped, unfinished, when the code changed for round 2.

Run by the reviewer, one at a time:

- [x] EF17: passed. `tapestry-explorer-links-lib`: 9 passed. `tapestry-explorer-links`: 11 passed.
- [x] With the three source files as they are on staging, EF17, EL9 and LP10 each fail, for the reasons the test plan gives, and nothing else in the two page suites does.
- [x] `operations/graph/list-node-fields`: 11 passed. `tapestry-explorer-edit-word`: 34 passed. `tapestry-explorer-fields`: 16 passed.
- [ ] `npm run test:playwright`: not run. No browser was used; LP10 draws the page in Node.

## Spec adherence
- [x] **AC1.** A single value and each value of a list become links with the element's name and no caption.
- [x] **AC2.** A value that names nothing keeps its text and X142.
- [ ] **AC3.** The code does it. The tests don't hold it for the request the page makes (finding 1).
- [x] **AC4.** With no format, the entry has `concept`, `field` and `source` alone.

## What was checked

By running, in probes outside the repository:

- [x] **A concept from a file,** on firmware v2 with the dogs weft: its field `coat`, which hangs from the JSON schema node, gives `named` for Rover. So does the same field of a concept made here.
- [x] **Odd values** in the three fields: `constructor`, `__proto__`, a number, null, true, an object, a nested list, an empty string, a repeated item, a list where one value belongs, one value given as an object, a `tapestry:` value, a section that is missing, text or a list, and no stored JSON. None failed, only text was named, and a repeated item was named once.
- [x] **An element that doesn't count** is not named.
- [x] **Cost,** on a real Neo4j 5.26 with indexes on `tapestryKey` and `pubkey`, while the gate ran, so the times are rough:

| Elements in the source | One field with a value | Three fields of one source |
|---|---|---|
| 6 | 33 ms | 41 ms |
| 1,000 | 65 ms | 136 ms |
| 5,000 | 236 ms | 374 ms |
| 10,000 | 240 ms | 848 ms |

A word with no format, or with nothing in the field, sends no new read.

By reading:

- [x] **One entry for each concept, field and source** still: the query has more columns, but the answer drops repeats by those three. A field with two sources, which `graph enumerate` refuses to make, would give two entries as before, and the page would use the first for both the caption and the name.
- [x] **The format** is read with `formatOf` and `pieceOfTag`, and a value matched with `textAt`, as the rule does.
- [x] **The declared answer** names the two new fields and requires neither.
- [x] **`WordFields.jsx`:** the new branch runs only when a name is found, so `tapestry:` values take the path they took. `EditWordFields.jsx:421` passes no `nameOf` and no source, so it draws what it drew.
- [x] **No other place in the Explorer** says a value links to nothing. X142 is drawn by `WordFields.jsx` alone. CH208, in the card that sets a property's source, counts what the server judged by format.

## Concept-graph integrity, house rules, and what tests can't catch
- [x] No concept definition changed, so no firmware reinstall. No key is written into the code.
- [x] No new tool or dependency, no debug code, no secret. Only reads.
- [x] The design guide's B12 table has the new row and matches the page.

## Findings

### Blocking
1. **`test/operations/graph/enumerate-format.test.js:477`** — no test fails if the names follow the point of view asked for instead of the owner's. The page always asks with `pov=everyone` (`WordFields.jsx`, the fields read), so that is the case AC3 is about. EF17 asks `everyone` only for Thumper, whose `holland-lop` no other author's element shares. Hazel, whose `DU` Shadow shares, is asked only from the owner's. The reviewer made `nameValues` use the asked point of view, and EF17 still passed. The test plan's AC3 row therefore claims more than the test holds. Asked change: ask for Hazel with `pov=everyone` too, and expect the same `named`. Tried: with Hazel asked that way, EF17 passes on the code as it is and fails on the changed code.

### Non-blocking
1. **`src/operations/catalog/graph/list-node-fields.js:97`** — the source's elements are read once for each field, so three fields of one source read them three times. Keeping them by `superset` within one call would save that.
2. **`docs/GRAPH_OPERATIONS_CATALOG.md:102`** — the first column tells of the format and the names, but the answer's column still gives `{ concept, field, source }` alone. Add `format?` and `named?`.
3. **`ui/src/pages/explorer/WordFields.jsx:142`** — the caption "outside {tapestry}" on a named value has no test: with it taken out, the suite still passes.
4. **`src/operations/catalog/graph/list-node-fields.js:97`** — if two elements that count come to hold the same text, as after a change of trust scores, the one named depends on the order Neo4j gives them. The rule allows the value either way. Taking the lower `tapestryKey` would keep the page steady.

### Harness friction
None.

## Verdict
**CHANGES_REQUESTED**

The code does what the story asks, and no fault was found in it. Finding 1 is a missing check on AC3, and it blocks whatever the gate says. The gate's result is still to be added.

# Round 2

**Date:** 2026-12-29
**Diff:** commit 7e3f81bc0, the answer to round 1; then `git diff origin/staging...HEAD` once more, for blocking faults only.

## Quality gates

**Gate:** `20261229T050132Z-20698-63cd [review137b] started 2026-12-29T05:01:32.978Z on 7e3f81bc — FAIL, exit 1, 15735 passed, 1 failed, 683 skipped, 873/873 suites; failed: brains-launcher-service`

The tree was clean when it ran, and the only commit since is this review.

The one failure is not from this change. In `brains-launcher-service`, "with a registry it can't write, the launcher exits and answers nothing" needs a file the user can't write, and this container runs as root. The reviewer ran the suite three ways: as root on `origin/staging`, 271 passed and 1 failed; as root on this change, the same; as another user on this change, 272 passed and none failed. The change touches no launcher file.

Run by the reviewer, in a copy of the commit outside this checkout:

- [x] EF17: passed. `operations/graph/list-node-fields`: 11 passed. `tapestry-explorer-edge`: 5 passed. `tapestry-explorer-links`: 11 passed. `tapestry-explorer-links-lib`: 9 passed.
- [ ] `npm run test:playwright`: not run. No browser was used.

## Round 1's findings

- [x] **Blocking 1, EF17: closed.** With `nameValues` changed to use the asked point of view, EF17 failed 5 times of 5. With everyone's, it failed 5 of 5 too. Each run makes new random keys. `angora` is what makes this certain: only an uncounted element has it, so no order of the keys can hide it. The change round 1 asked for, Hazel from `pov=everyone` alone, was not enough: Shadow and Dutch share `DU`, so which was named hung on the order of random keys. Round 1's "Tried" sentence saw that fail, but it would not have failed every time.
- [x] **Note 1, reads: closed.** A probe gave `nameValues` five fields, with the reads stubbed. Two fields of one source cost one read of it, from the owner's point of view, and a third field of another source cost one more. There was no read for the field with no format or for the one with no value.
- [x] **Note 2, the catalog's row: closed.** It gives `{ concept, field, source, format?, named? }`, which matches the declared answer.
- [x] **Note 3, the caption: closed.** EDGE-UI-1b fails when the caption's line is taken out of `WordFields.jsx`, and it is the only test of the suite that does.
- [x] **Note 4, two elements with one text: closed.** In the same probe three counted elements shared a text, given in four orders. The first by `tapestryKey` was named each time. An uncounted element with a lower key never was. The sort is of a filtered copy, so the list other readers share keeps its order.

## Findings

### Blocking
None.

### Non-blocking
1. **`src/operations/catalog/graph/list-node-fields.js:98-102`** — no test holds the order or the single read; the probe above is their only check. Neither is an acceptance criterion.

### Harness friction
None.

## Verdict
**PASS**

Round 1's blocking finding is closed and this round found no new one. The gate's one failure comes from running as root, and staging has it too.
