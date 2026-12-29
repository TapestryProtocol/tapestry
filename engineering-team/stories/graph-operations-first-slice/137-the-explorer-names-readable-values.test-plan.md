# Test Plan: Story 137 — the Explorer names the element a readable value stands for

**Story:** `engineering-team/stories/graph-operations-first-slice/137-the-explorer-names-readable-values.md`
**ADR:** none
**Date:** 2026-12-29

## Coverage map

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 | EF17 (one value, a list, another field of the source), EL9, LP10 | `test/operations/graph/enumerate-format.test.js`, `test/tapestry-explorer-links-lib.test.js`, `test/tapestry-explorer-links.test.js` | operation, unit, rendered page |
| AC2 | EF17 (Clover's `gone`), LP10 | the same | operation, rendered page |
| AC3 | EF17 (the same answer for Hazel from `pov=everyone`, which the page asks; Angora, by an author nobody trusts, isn't named for the value only it has) | the operation suite | operation |
| AC4 | EF17 (Pip, with no format), LF11 and LP4, unchanged | the operation suite, `test/operations/graph/list-node-fields.test.js`, the page's suite | operation, rendered page |

## Edge cases

- EDGE-UI-1b, in `test/tapestry-explorer-edge.test.js`: an element outside the tapestry in view has the caption "outside {tapestry}".

## Verification

EF17, EL9 and LP10 failed before the change: EF17 with no `named` in the answer, EL9 with no `namedElement`, LP10 with no link on the page.
