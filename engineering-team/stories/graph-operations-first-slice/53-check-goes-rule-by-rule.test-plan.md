# Test Plan: Story 53 — `rules check` rule by rule, with a limit

**Story:** `engineering-team/stories/graph-operations-first-slice/53-check-goes-rule-by-rule.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0053-check-goes-rule-by-rule.md`
**Date:** 2026-12-03

Stack-free. The walk is called in this process over rules made for the test. The whole catalog runs in a child process over a fake graph, as `check.test.js` does. The install runs over the fake graph that `seed-firmware.test.js` uses.

| Criterion | Tests |
|---|---|
| AC1 | `check-by-rule.test.js`: **BR1** the order of the rules, the size of a read, and the three stops. **BR3** an empty page with a cursor, for the item limit and the time limit, each said in `stopped` |
| AC2 | **BR2** a walk stopped by the item limit and carried on gives the findings and counts of one that wasn't; the same for a page of 1, and for every page size up to the number of findings. **BR4** a subject with two findings, cut by a page: each finding once, the subject counted once. **BR9** the same through the catalog, over both seed graphs, page by page. `check.test.js` **CK7**, `word-types-check-and-repair.test.js` **WC4** |
| AC3 | **BR2** the counts rise page by page and end at the totals. **BR10** `complete` is false on each page with a cursor, and true on the last page of a check that ran every rule. **CK7**, `check-not-run.test.js` **CR3** |
| AC4 | **BR7** `subject` on each finding, and `node` filled for a finding that carries none. **BR11** the schema |
| AC5 | **BR5** the ids of rules 11 and 12 on both seed graphs equal the old formula, restated in the test, and three ids worked out before the change. **BR6** the second form: `idOf` and `parseId`, with a part that holds `:` and `+`; what isn't an id. `repair.test.js` and **WC8**, unchanged |
| AC6 | **BR8** a whole rule: one scan with no page, one judgment, its findings paged, its items counted once |
| AC7 | **BR9** a cursor in the old form, with the old fingerprint, is refused; so is one whose position names a rule the call doesn't run |
| AC8 | `set-has-a-parent-check.test.js`: **SC1** the graph, **SC2** a concept, **SC3** a node, a superset and a card set, **SC4** the finding as answered, with its `choice`, and `rules repair` leaving it, **SC5** the scan's pages, **SC6** two reads for many sets. `check-not-run.test.js` **CR1**: 9 rules not run |
| AC9 | `lifecycle/seed-firmware-rules.test.js`: **SR1** every rule with a scan is on one list and one only, each left-out rule has a why. **SR2** a fresh install runs its list alone, finds nothing and names what it left out. **SR3** a rule on neither list is named in `leftOut`. `seed-firmware.test.js` **SF20**, **SF40**, unchanged |
| AC10 | **BR11** the schema, the description and the catalog's row. `rules-agent-through-cli.test.js` **XR2** an admin agent pages a check to the end with `--cursor` |

Changed with the behaviour: **CK5** and **RP13** name another rule with no scan; **CK7**, **WC4** and **CR3** read the counts as so far; the suites that count the rules not run count one fewer. **CR9**'s made-up rules give items with a node, since an item now needs a subject.

Added after the review: **BR13** a property with a key and no label `TapestryNode` is neither listed nor counted, over the graph and a concept, and no scan lists it. **BR14** a concept's or a node's items are listed once for a rule in a call; the findings and counts equal the read-by-read ones; a subject listed twice is refused. **BR15** two findings of one subject with one id are refused; a read asks for keys past the empty one. **BR16** `rules repair` on an id of the second form, with made-up rules: found and left, nothing to repair, changed since the check; a whole rule is given every item. **BR9** gains a cursor used with the same rules named in another order. `seed-firmware-rules.test.js` **SR4** pins the install's count of judged with a node no rule could judge; it calls `judgeNodes` with made-up rules, since the firmware's own nodes are all judged by some rule.

Added while building: **BR12** reads the rule files and fails for a lookup by key through a label other than `TapestryNode` (ADR 0053 Decision 8).

Not covered here: a live instance. The new reads are run against a throwaway Neo4j 5.26 by hand, with a graph large enough to stop at the item limit. ADR 0053's section Measured says what that showed.
