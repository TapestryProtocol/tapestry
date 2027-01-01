# Test Plan: Story 140, a batch makes and places a concept

**Story:** `140-a-batch-makes-and-places-a-concept.md`
**ADR:** `0140-a-batch-makes-and-places-a-concept.md`
**Date:** 2026-12-31
**Status:** Draft

One new suite, **BC**: `test/operations/graph/batch-create-concept.test.js`, over the graph a firmware install makes, a real Tapestry LMDB in a temporary folder and the real refresh. No Neo4j, relay, network or instance.

| Criterion | Tests |
|---|---|
| AC1 | **BC1** three concepts, two links and an element by their labels. **BC2** each passes `check-concept`, and the graph equals the one single calls make. **LS6**, **LS7**, **UL10** a header at either end, in a single call. **LS34** the locks a header takes |
| AC2 | **BC3** a refused last step keeps nothing, in the graph or the store. **BC10** `key-in-use`, holder and all, plus `step` |
| AC3 | **BC4** the same batch again. **BC5** a label on a name that is taken |
| AC4 | **BC6** the short answer beside the single call's. **BC7** the change entries |
| AC5 | **BC8** every entry in line, *property*'s superset stored once. **BC9** that store fails. **BC12** `refreshOnce` alone |
| AC6 | **BC11** the table, the words, the catalog's row, the skill |
| AC7 | The suites of `batch`, `link-set`, `unlink-set`, `create-set` and `create-concept`, as they were but for the header cases: LS6, LS7, UL10, and CS34, which now names the header as the one node `create-set` and `link-set` read apart |
| AC8 | **BC13** a taken name refused, alone and in a batch, with its holder; left out, as before; a free name made |
| AC9 | **BC15** outcomes, close names and counts, nothing written, and the real call after it does the same. **BC16** the same refusal |
| AC10 | **BC10**, **BC13** the sentence at the end of the words |

**BC14** puts a declared relationship between two concepts made in the same batch, by their labels.

Live, on a scratch stack of each firmware: the batch, its repeat, a refused one, `rules check`, and the time and size of 10, 25 and 100 concepts.
