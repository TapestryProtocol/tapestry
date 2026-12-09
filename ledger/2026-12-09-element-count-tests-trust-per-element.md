# The shared element count looks up an author once an element, not once an author

**Id:** 2026-12-09-element-count-tests-trust-per-element
**Type:** cleanup
**Opened:** 2026-12-09 (graph-operations-first-slice #65)
**Status:** OPEN
**Done:** —

`src/operations/catalog/graph/_walk.js`'s `countOf` counts a concept's or a set's elements from a point of view with `reads.js`'s `trust('e')` fragment, which looks up the element's author's `NostrUser` for each element. `graph list-elements` runs it on every page, `graph list-misfits` on every call, and `graph describe-concept` on every call (ADR graph-operations-first-slice/0065, Decision 4). Grouping by author first (`WITH e.pubkey AS author, count(DISTINCT e) AS n`, then one lookup an author) would read each author once, which matters on a concept of many elements by few authors.

It changes the one statement three reads share, so their suites must agree on it, and `test/helpers/pathCypherFake.js` may need to learn the new shape. Story 65 left it as it was. ADR 0065's section Measured gives the count's cost today.

**Pointer:** `src/operations/catalog/graph/_walk.js` (`countOf`), `src/operations/reads.js` (`trust`); ADR graph-operations-first-slice/0065, Decision 4 and Measured.
