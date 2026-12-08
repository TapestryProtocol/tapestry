# R0 reports a missing uniqueness rule but not the keys two nodes already share

**Id:** 2026-12-08-r0-lists-no-shared-keys
**Type:** cleanup
**Opened:** 2026-12-08 (graph-operations-first-slice #57, from its review)
**Status:** OPEN
**Done:** —

`rules check-brain` runs R0, "Every node has one identifier", over the whole graph (ADR graph-operations-first-slice/0057 Decision 4). When the uniqueness rule on `TapestryNode.tapestryKey` is missing, R0 reports `no-key-rule`, but nothing then lists the keys two or more nodes already hold, which that rule would have stopped. A node with a key and no label `TapestryNode` is also outside the rule's reach, and R0 doesn't report it.

A read that lists the shared keys, to run when `no-key-rule` is found:

```
MATCH (n) WHERE n.tapestryKey IS NOT NULL
WITH n.tapestryKey AS k, count(*) AS c WHERE c > 1
RETURN k, c ORDER BY k
```

It reads every node, as R0's read of nodes with no key does, and was not run against a real database. Each shared key would be its own subject, `key=<key>`.

**Pointer:** `src/operations/brain-rules/r0.js` (`scan`, `violations`); ADR graph-operations-first-slice/0057, Decision 4 and Consequences.
