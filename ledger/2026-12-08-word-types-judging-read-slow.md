# Rule 12's judging read starts from every class thread, so a page costs as much as the graph's elements

**Id:** 2026-12-08-word-types-judging-read-slow
**Type:** cleanup
**Opened:** 2026-12-08 (graph-operations-first-slice #60)
**Status:** OPEN
**Done:** —

`word-types-hold-concept-keys` judges a page of nodes by `_fields.js`'s `conceptsOfNodes`, which matches the nodes with `tapestryKey IN $keys` and walks up their class threads. On Neo4j 5.26 the planner starts from every superset and walks down to every element instead of starting from the keys. On a graph of 923,688 nodes, with 410,000 elements under three concepts and word's superset above each, a page of 500 keys cost 1,668,357 database hits and 590 to 700 ms when profiled; timed through a whole check it took 404 s in 821 reads, 490 ms on average and 702 ms at most (ADR graph-operations-first-slice/0060, Measured). Its scan costs 11 to 19 million hits a page on the same graph (ledger row `2026-12-03-rule-12-scan-walks-every-element`). So does a check by `rules check` or `rules check-brain`: about 6,000 items in a call of 20 seconds.

A read that starts from each key by the unique index and walks up, as `enumerated-value-allowed`'s judging read in `src/operations/brain-rules/` does, cost about 43,000 hits for a page of 500 on the same graph (ADR graph-operations-first-slice/0060, Measured). This waits on what rule 12 reads being settled, as the row above does.

**Pointer:** `src/operations/catalog/graph/_fields.js` (`conceptsOfNodes`); `src/operations/rules/word-types-hold-concept-keys.js` (`violations`); ADR graph-operations-first-slice/0060, Measured.
