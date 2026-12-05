# Test Plan: Story 9, Tapestries under another author's tapestry concept

**Story:** `engineering-team/stories/tapestries/9-tapestries-under-another-authors-concept.md`
**ADR:** `engineering-team/decisions/tapestries/0009-the-graph-names-the-other-tapestries-it-holds.md`
**Date:** 2026-12-05

## Coverage map

The binding suite is `test/tapestries-under-another-concept.test.js` (Node runner, no stack). The browser round-trip is `tests/brainstorm/tapestries-under-another-concept.spec.js` (Playwright, every network read mocked).

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1 | P3: a graph row under another author's tapestry concept is kept, with its address split | `test/tapestries-under-another-concept.test.js` | unit |
| AC1 | P4: only an element of some tapestry concept other than the instance's own counts | same | unit |
| AC1 | S2: the list reads the graph through the existing public query route | same | source |
| AC1 | L1: a tapestry under another author's concept is listed and marked; L4: a relay record the graph does not hold is not listed | `tests/brainstorm/tapestries-under-another-concept.spec.js` | browser |
| AC2 | P6: the relay filters ask for the held records by address, a batch at a time | Node suite | unit |
| AC2 | P7: a held tapestry whose record the relay has is a row from that record | Node suite | unit |
| AC2 | P9: the relay's answer is matched by address and the newest version wins | Node suite | unit |
| AC2 | L2: its row opens the tapestry's page at its address; L6: the records are asked for by address | browser spec | browser |
| AC3 | P7 (the `ownConcept` and `concept` fields); S4: the table marks whose tapestry concept a row is under | Node suite | unit, source |
| AC3 | L1 ("This instance's", "Another author's", the count) | browser spec | browser |
| AC4 | P1, P2: a record of the own concept makes the row it made before, with the d-tag fallbacks | Node suite | unit |
| AC4 | P9: a tapestry in both reads is one row; S1: the list still scans the relay for the own concept | Node suite | unit, source |
| AC4 | L5 (the own row with the graph read failing); the five existing tests in `tapestries-nav-and-directory.spec.js` | browser | browser |
| AC5 | P8: a held tapestry with no record in the relay is still a row, named from the graph and marked | Node suite | unit |
| AC5 | S4 (the note's text); L3: listed and says so | Node suite, browser spec | source, browser |
| AC6 | P4 (a failed read's empty input); S3: the two reads settle on their own, and a failed graph read is said on the page | Node suite | unit, source |
| AC6 | L5: with the graph read failing, the own tapestries are listed and the page says so | browser spec | browser |

## Edge cases

- [x] A graph row with no usable address, a uuid returned twice, and no rows at all (P5).
- [x] A `z` value that ends in `:tapestry` and is not a tapestry concept handle, such as a non-hex pubkey or a longer d-tag (P4).
- [x] A relay record at an address the graph did not name, returned because `authors` and `#d` are matched independently (P9, L4).
- [x] Two versions of one record in the relay's answer (P9).
- [x] The fetch of the held records failing: rows from the graph, with no "no record" note (P8).
- [x] The graph read's text against the query route's write guard, and no pubkey in the text (P10, L6).
- [x] The graph read answering on a live stack as a public read (H1). It skips when no stack is reachable.
- [ ] A held tapestry whose author's profile has no kind 0. Not tested here: the author cell is unchanged from story #1.

## Changes to existing tests

- `tests/brainstorm/tapestries-nav-and-directory.spec.js`: `mockGuest` now answers `**/api/neo4j/query` with an empty result, since the page makes that read. No assertion changed.
- `test/registry.js`: the new suite is registered after `graph-only-concepts-in-tapestries.test.js`.

## Test infrastructure

- Test framework: the Node built-in runner (`node test/test.js`) and Playwright. A run's result is read per [Running and reading the test gate](../README.md#running-and-reading-the-test-gate).
- Concept Graph API: none needed. H1 reads `POST /api/neo4j/query` on `TAPESTRY_BASE` (default `http://127.0.0.1:$TAPESTRY_PORT`) and skips when it is unreachable.
- Firmware state: none.
- Fixtures: stand-in pubkeys only (`a`, `b` and `c` repeated in the Node suite; `ab` and `cd` repeated in the browser spec). No real instance's assistant is named.

## How to run

```
npm test
```

The one suite, and the live sentinel against a reachable stack:

```
node test/tapestries-under-another-concept.test.js
TAPESTRY_BASE=https://staging.brainstorm.world node test/tapestries-under-another-concept.test.js
```

The browser spec, against a preview of the built UI:

```
cd ui && npm run build && npx vite preview --port 4319 --strictPort
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4319 \
  npx playwright test tests/brainstorm/tapestries-under-another-concept.spec.js --project=chromium --workers=1
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-05 at commit `34cb704c6`:

```
--- tapestries-under-another-concept tests (epic tapestries, Story 9) ---
  FAIL  P1 (AC4): a record of the own tapestry concept makes the row it made before
        ui/src/pages/tapestries/tapestryRows.mjs does not exist yet
  ...   (P2 to P10 and H1 fail the same way: the module they load is missing)
  FAIL  S1 (AC4): the list still scans the relay for the instance's own tapestry concept
        Index.jsx must still read kind-39999 records z-tagged to tapestryConceptOf(taPubkey) from the relay
  FAIL  S2 (AC1): the list reads the graph for tapestries under another author's concept, through the existing public query route
        Index.jsx must run HELD_TAPESTRIES_CYPHER through cypher() with { ownConcept } as its parameter
  FAIL  S3 (AC6): the two reads settle on their own, and a failed graph read is said on the page
        the relay scan and the graph read must settle independently (Promise.allSettled)
  FAIL  S4 (AC3, AC5): the table marks whose tapestry concept a row is under, and a row with no record in the relay
        Index.jsx has no "Tapestry concept" column.
  FAIL  S5: BIBLE.md says what the directory reads now
        BIBLE.md does not cite ADR tapestries/0009 where it describes what the Tapestries UI reads

tapestries-under-another-concept: 0 passed, 16 failed, 0 skipped
```

Browser spec, Chromium, against a `vite preview` of that commit's build: 5 failed, 1 passed.

```
L1 (AC1, AC2, AC3)  FAIL  the row for "the kernel" is never there
L2 (AC2)            FAIL  no row to click
L3 (AC5)            FAIL  the row for "field notes" is never there
L4 (AC1)            PASS  (guard)
L5 (AC4, AC6)       FAIL  no notice that the graph couldn't be read
L6 (AC1, AC2)       FAIL  the page makes no graph read
```

L4 passes before the change because the old page scans only the own concept, so a relay record under another author's concept was never listed. It stays as a guard on the chosen option: the graph decides, and the relay alone does not.

`tapestries-nav-and-directory.spec.js` at the same commit: 5 passed, 1 failed. The failure is AC-5, "Create New Tapestry is an inert placeholder", which has been out of date since story #3 made that page real. It fails the same way after this story and is recorded in the ledger (`2026-12-05-directory-spec-expects-inert-create-page`).
