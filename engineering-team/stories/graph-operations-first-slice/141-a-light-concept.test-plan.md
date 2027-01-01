# Test Plan: Story 141, a light concept

**Story:** `141-a-light-concept.md`
**ADR:** `0141-a-light-concept.md`
**Date:** 2026-12-31
**Status:** Draft

One new suite, **LC**: `test/operations/graph/light-concept.test.js`, over the graph a firmware install makes, a real Tapestry LMDB in a temporary folder and the real refresh. No Neo4j, relay, network or instance.

| Criterion | Tests |
|---|---|
| AC1 | **LC1** three nodes, each one a full concept has |
| AC2 | **LC2** the four reads. **LC11** the audit routes' row |
| AC3 | **LC3** an element, a link, a description, and a repeat each way. **LC12** a relationship from a light header, and to one. **LC13** an element with fields, beside a full concept's. **LC14** add-to-concept, a set under it, unlink-set |
| AC4 | **LC4** each write, its graph beside a full concept's after the same write. **LC5** the entry and the store. **LC6** a refused write. **LC7** a held address. **LC9** renamed first |
| AC5 | **LC8** two of the five gone |
| ADR Amendment 1 | **LC7** the node that holds the address, and what to do. **LC15**, **FV49** a file's concept |
| AC6 | **LC10** a batch. **BC6** the step's short answer |

Live, on a scratch stack of each firmware: the same, with `rules check`, a delete, an export and an import, and the pages.
