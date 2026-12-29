# Test Plan: Story 136: a property names the format of its values

**Story:** `engineering-team/stories/graph-operations-first-slice/136-a-property-names-the-format-of-its-values.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0136-a-property-names-the-format-of-its-values.md`, with its Amendment 1 (both approved by the owner, 2026-12-28)
**Date:** 2026-12-28

## Coverage map

EF tests are in `test/operations/graph/enumerate-format.test.js` (new), which `npm test` finds through `test/operations.test.js`. NE16 is in `test/tapestry-explorer-new-element.test.js`; EP19 and EP20 are in `test/tapestry-explorer-edit-word.test.js`.

| Criterion | Tests | Level |
|---|---|---|
| AC1: a property can name, change and take back a format | EF1, EF2 | real operations over the graph fake |
| AC2: values are checked in that format | EF3, EF4 | same |
| AC3: only dependable fields | EF5 | same |
| AC4: it stays dependable while in use | EF6 (schema), EF7 (empty or repeated), EF8 (a held value), EF9 (deletes), EF10 (trouble that was there before), EF11 (a batch rename), EF12 (two calls at once) | same |
| AC5: the Explorer picks values in that format | NE16, EP19, EP20, and EF13 for the two reads behind them | the page rendered with a stand-in graph; EF13 as above |
| Declarations and docs | EF14 | unit |

EF0 is a guard. It checks the scene, and that every write AC4 refuses is allowed today when no property has a format, so a refusal in EF6 to EF8 can only come from this story.

## Edge cases

- [x] A field that is a number, a whole section, or under another concept's key.
- [x] An uncounted element with the same value as a counted one doesn't stand in the way; its own value isn't allowed.
- [x] `tolerate` doesn't let a missing or repeated value through.
- [x] A repeat that was there before the write doesn't stop unrelated writes, and can be mended.
- [x] What else the property's `x-tapestry` holds is kept.
- [x] A set linked in, whose elements have no value.
- [x] An element renamed as an element, and one renamed as a concept.
- [x] A rename and a new rabbit at the same moment, each way round.
- [x] With no format, the Explorer's requests are the ones it sends today.

## Existing tests changed

Both pinned the batch's three step kinds, and now expect five (Amendment 1, item 2). They fail until it is built.
- `GB3` in `test/operations/graph/batch.test.js`
- `BR10` in `test/operations/graph/batch-remove-relationship.test.js`

Others may pin the exact shape of answers that gain a field (`format`, `value`), or count a write's statements, which gain Decision 6's read. Any that fails during implementation is brought to the owner before it is changed.

## Test infrastructure

- Node's own runner; no Neo4j, relay, network or running stack. The graph is the one a firmware install makes, changed by the real operations.
- EF11 runs the real derive step into a temporary LMDB.
- **Not covered here:** the time the new checks take. ADR 0136 asks for that on a real Neo4j at staging's size, before review. `unlink-set`, `move-element` and `remove-from-concept` go through the same check, and no test runs it through these three; `link-set` is in EF7.

## How to run

```
node test/operations/graph/enumerate-format.test.js
npm test
```

## Verification

Run on 2026-12-28 on top of b7bee1ab2. The whole suite was not run.

- `enumerate-format`: 1 passed (EF0), 14 failed. Most stop at the first line, "'format' is not an input of graph enumerate".
- To see past that line, a throwaway copy put the format into the graph by hand. EF2 to EF4 and EF6 to EF13 then failed at their own checks: for example, EF6 "refused 409 format-in-use; got 200", EF7 "refused 409 value-missing; got 200", EF11 "update-concept, which is no step kind", EF12 "rabbit breed's header is locked".
- `new-element`: 15 passed, NE16 failed. `edit-word`: 30 passed, EP19 and EP20 failed.
- `batch`: 50 passed, GB3 failed. `batch-remove-relationship`: 9 passed, BR10 failed.

## Corrections at Implementation (approved by the owner, 2026-12-28)

- **EF1** no longer looks for the format in the primary property, which lists only fields and types (ADR 0136 Amendment 2, item 1). **EF7**'s `set-linked` case takes any of the three properties with a format: Flop has neither a code nor a rabbit breed's slug, so the link breaks `breed`, `kin` and `tag`, and the refusal names the first by tapestryKey, which is random. (The correction first allowed two of them, so EF7 still failed at random: review round 2.)
- **Older tests that pin exact lists or counts** gain what the story adds (Amendment 2, item 2): EN26, LE26, LE27, ES1, DC5, NP13, RN11, PR25, LS31, LP23, SW24, and OP6 of `mcp-server-http`.
- **Timing, on a real Neo4j 5.26** with 69,758 nodes, 3,000 of them rabbits holding a breed: the end check took 2 to 16 ms on a write that touches no source with a format, and 52 to 263 ms on one that does. The first calls on a cold database took up to 847 ms.

## Added after review round 1

- **EF15** (finding 1), **EP21** (finding 2) and **EF16** (finding 3) each check one of the review's findings.
- **NE17** and **EP22** cover the Explorer's chooser that picks several, which staging gained meanwhile. This story's NE15 is now **NE16**: staging had taken the number.
- **FV65**, in `test/operations/firmware-v2.test.js` (review round 2, finding 1): a value in use by a concept that came from a file is found, as one in use by a concept made in the app is.
