# Test Plan: Story 78, `graph list-misfits` over the whole graph

**Story:** `engineering-team/stories/graph-operations-first-slice/78-list-misfits-over-the-whole-graph.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0078-list-misfits-over-the-whole-graph.md`
**Date:** 2026-12-10

Stack-free, in one new suite found by `test/operations.test.js`: `test/operations/graph/list-misfits-whole-graph.test.js`. It also runs alone with `node`. It runs the real catalog through the harness (`test/helpers/graphOpsSuite.js`) over `test/helpers/graphFake.js`, with the harness's spy on everything that signs or reads a key. The existing suite, `test/operations/graph/list-misfits.test.js`, keeps holding a named concept.

The fakes need nothing new: ADR 0078's WG0, WG1 and WG2 run on `graphFake.js` as written (its Decision 2).

## The graphs

**PET, built through the real operations.** It starts from `test/helpers/conceptGraph.js`'s seed, which holds the twelve firmware concepts a new concept's nodes join, and makes everything else by calls:

1. `graph create-concept` makes `pet` and `pet dog`. Each concept's schema requires its own section with a name, a slug and a description, as create-concept writes it.
2. `graph create-element` makes Rex and Fido in `pet dog`, and Tom in `pet`.
3. `graph link-set` puts `pet dog`'s superset under `pet`'s superset.
4. The read is called with no concept, then with `concept` set to `pet`, then to `pet dog`.
5. `graph add-to-concept` gives Rex its `pet` section, and the read is called again.

**SEED, a new helper, `test/helpers/wholeMisfitsGraph.js`.** It starts from `test/helpers/misfitsGraph.js`'s seed, whose header says what each node is for: beagle and gadget with schemas, scroll with none, twoFaced in two concepts, the elements whose JSON can't be read or that have none, Dutch, Lop and the scored author. To that it adds, by the state's own builder:

- **two firmware nodes that don't fit.** Each is a node at an address taken from `K.firmwareNodeAddresses()` that no firmware concept has, as `describe-node.test.js:183` takes one, made an element of gadget's superset with a gadget section that lacks `size`. Their keys sort apart, so pages of one split them;
- **a firmware node that fits** gadget, and one with no json tag;
- **a firmware concept's header** (`K.isFirmware`) made an element of gadget with a section that lacks `size`, so both halves of the mark are exercised;
- **broken**, a concept whose JSON schema node holds a schema that doesn't compile, with one element; and **twoSchemas**, a concept with two JSON schema nodes, with one element;
- **onlyScroll**, an element of scroll alone, whose JSON doesn't parse;
- **both**, an element of gadget and of beagle that fails each;
- **53 more concepts with broken schemas**, each with one element, for the cap of 50 (used by LW9 only, in a copy of the seed).

The firmware addresses need the run's assistant key and firmware folder, so the helper adds those nodes in the child process that holds the run's environment, as `describe-node.test.js` does. If `K.firmwareNodeAddresses()` answers a problem there, LW5 fails saying so.

**ORACLE.** No seed of its own: over SEED, the suite calls the read once for each concept with a usable schema and compares the union with the whole-graph pass (LW4).

**WALK, in a child process.** `_allMisfits.js`'s `walkAll` called directly over SEED with small bounds and a clock the test moves, as `list-misfits.test.js`'s WALK run calls `walk`.

**Added after review 78.**

- **PROBE**, a copy of SEED with `wholeMisfitsGraph.js`'s `addProbes`: a concept whose header is a `ListHeader` alone, with a schema and one misfit; waits, whose schema asks of the whole JSON only `graphContext`, with an element whose size isn't an integer; Deep One, in a set of a set of gadget's superset; Stray One, an element of a concept whose initiation leads to a node that isn't a superset; a node at an address firmware's install gives a set's relationship letter, in gadget, with no json tag; a gadget misfit whose key is 37 characters; a change entry labelled `ConceptHeader`; and a second link from gadget's one schema node to its header.
- **AUTHOR**, a copy of SEED with gadget's header by an author who is neither the instance's own nor scored.
- **CHANGE**, in a child: `walkAll` over SEED, the graph changed at the walk's first read of the nodes' JSON (gadget's schema made one that doesn't compile, gadget's schema node gone, both deleted), beside a pass over the graph unchanged.
- **SHRUNK**, in a child over PROBE: `_rules.js`'s `WALK` replaced by one node a call before the declaration loads, its cursors followed to the end.
- **NOKEY**, in a child with `TA_PUBKEY` empty and no other source of the assistant key.

## Tests

| Criterion | Tests |
|---|---|
| AC1 | **LW1** over SEED with no concept: the answer has today's ten keys and `firmware`, `concepts`, `conceptsNotJudged`, `conceptsNotJudgedMore`, and no other; `concept` is null; `pov` is the owner's. **LW2** `kept` and `leftOut` are WG0's counts: they equal the number of distinct keyed nodes that `graph list-elements` lists across every concept, counted by the suite from the state, from the owner's point of view and from everyone's; a node under two concepts is counted once; a change entry and a node with no key are never walked. **LW32** over PROBE (review 78, findings 7 and 12), from both points of view: `kept` and `leftOut` equal the hand count, which reaches List Only One, under a header that is only a `ListHeader`, and Deep One, two propagations under gadget, and not Stray One, whose thread starts at a node that isn't a superset; `concepts.seen` counts the `ListHeader` alone and not the change entry labelled `ConceptHeader`, and `withSchema` counts gadget, whose one schema node is linked twice. |
| AC2 | **LW3** PET: after the link, one call with no concept names Rex and Fido, each once, in tapestryKey order; each has `outcome: misfit`, one finding whose `concept` is `pet`'s key and whose rule is `element-fits-schema`, in tolerate's words and shape, none ending "Nothing changed."; each one's `concepts` names `pet` as `misfit` and `pet dog` as `fits`; Tom isn't named; `misfits` is 2. Before the link the same call names neither. After add-to-concept gives Rex its `pet` section, the call names Fido alone. The single-concept calls agree: `pet` names the same nodes with the same findings, and `pet dog` names none. **LW4** ORACLE: for each point of view, the set of (node, concept, finding) the whole-graph pass gives, both lists together, equals the union of the single-concept calls over every concept with a usable schema; each node's `keptIn`, five facts and `problem` are the single-concept call's. **LW6** both: named once, with findings for gadget and for beagle, gadget's and beagle's order following `concepts`' order (by name, then key), rule 7's before rule 10's within a concept; twoFaced is named with gadget `misfit` and pet `misfit` (its pet section lacks a description), with findings for each. **LW7** rule 10: over `test/helpers/enumerationGraph.js`'s linked seed, a value a link doesn't allow is named with `enumerated-value-allowed`'s finding, and a node failing both rules for one concept has both. **LW8** a node's JSON is read once: over SEED the reads logged for one chunk hold one `nodesWithJson` statement, whatever the number of pairs. **LW32** also: List Only One is a misfit of its concept, Deep One of gadget, and Stray One is named nowhere. |
| AC3 | **LW5** firmware's own misfits come in their own list: `firmware.elements` holds the two firmware nodes that lack `size` and the firmware concept's header, each with gadget `misfit`, and the firmware node with no json tag, named `no-json`: four entries, three misfits; none of them is in the top-level `elements`, and no other node is under `firmware`; `firmware.misfits` is 3 and `firmware.judged` counts the fitting firmware node too; `firmware.notJudged.noJson` is 1 for the one with no json tag; the top-level `misfits` and `judged` leave all of them out; `firmware.problem` is null. **LW10** with the firmware folder pointed at an empty folder in a child, `firmware.problem` is text that says why, the two firmware nodes are in the top-level list, and the firmware concept's header, which `K.isFirmware` still marks, stays under `firmware`. **LW26** over PROBE (finding 2): a node at an address firmware's install gives a set's relationship letter, in gadget with no json tag, is named in the top-level list as `no-json` and counted there, not under `firmware`. **LW27** (finding 3), in a child with no assistant key, from everyone's point of view: `firmware.problem` is "this instance has no assistant key", and the firmware nodes and the firmware concept's header are in the top-level list; `firmware.problem`'s description says what each cause leaves there. |
| AC4 | **LW11** scroll has no JSON schema node: the call answers 200, never `no-schema`; scroll's elements that are in no other concept aren't named; an element of scroll and gadget is judged against gadget, and its `concepts` gives scroll `no-schema`; scroll isn't in `conceptsNotJudged`; `concepts.seen` is the state's headers and `concepts.withSchema` those with exactly one JSON schema node, so twoSchemas and scroll are out and broken is in. **LW12** broken and twoSchemas are each in `conceptsNotJudged` with their key, name and a `problem` that names the concept and says why (doesn't compile; more than one JSON schema node); their elements aren't named; the list is by tapestryKey. **LW9** with 55 broken concepts, `conceptsNotJudged` holds the first 50 by key and `conceptsNotJudgedMore` is true; over SEED it is false; in a child with the cap shrunk to 2, SEED's two give exactly two and false, and with it at 1, one and true. **LW28** (finding 4): over SEED, from both points of view, `judged` and `firmware.judged` equal the count by hand of the kept nodes a usable concept reaches whose JSON reads, and `notJudged` the rest by why; `kept` less both lists' counts is the kept nodes no usable concept reaches. **LW29** (finding 5): `walkAll` in a child, the graph changed at the walk's first JSON read: gadget's schema made one that doesn't compile puts gadget in `conceptsNotJudged` in rule 7's words; gadget's schema node gone doesn't; either way both is named for beagle alone with gadget `no-schema`, and Firmware A, which gadget alone reaches, is passed over. **LW31** (finding 6) over PROBE: waits, whose schema asks of an empty JSON only graphContext, isn't in `conceptsNotJudged`, and its element that fails a field is named. |
| AC5 | **LW13** gadget's element with no json tag is named `no-json` and the one whose JSON doesn't parse `unreadable-json`, each with a `problem`, no findings, and its usable concepts `not-judged`; each is counted in `notJudged` and neither in `misfits` nor in `judged`. onlyScroll, whose JSON doesn't parse and whose only concept has no schema, is named nowhere and counted in neither. **LW30** (finding 8): both deleted at the walk's first JSON read is named nowhere and counted nowhere, and the call answers. |
| AC6 | **LW14** in a child, through the declaration's `run` with `limit` 1, following each cursor (a whole chain of route calls would cost a harness run a page): every misfit of both lists is named once, in tapestryKey order within each list; no page holds more than one node in either list; a page may hold one of each; the last page's `stopped` and `cursor` are null and its two sets of counts equal a `limit` 200 pass's; the route's first two pages at `limit` 1 are byte for byte the child's first two. **LW15** `limit` applies to each list: with `limit` 2 over SEED, the first page holds two firmware nodes while the top-level list holds what came before the third firmware misfit in key order, and `stopped` is `page-full`; the node that didn't fit is the next page's first in its list. **LW16** WALK: bounds `{ read: 2, items: 3 }` stop `item-limit` after three nodes; a clock that jumps past `ms` stops `time-limit` after one read; each `next` goes on to the same totals; one call with `WALK`'s bounds ends with `stopped` and `next` null; the route's answer equals that walk's. Each walk's first WG1 read is sent `after: ''`, none is sent null, and WG1's text tests `e.tapestryKey > $after` with no `$after IS NULL` (ADR 0078 Measured). **LW17** cursors: a whole-graph cursor passed with `concept` is refused `invalid-cursor`, naming `cursor`; a single-concept cursor passed with no concept is refused the same; so is a whole-graph cursor from the other point of view, text that doesn't parse, and a cursor whose position lacks `firmware` or holds a negative count, made by the suite with the right scope. **LW17** also refuses a position whose `after` is empty or isn't text, or that holds a key the walk didn't give, and takes an `after` that is text but no UUID (findings 9 and 10). **LW33** (findings 9 and 10): in a child over PROBE, with WALK shrunk to one node a call, the declaration's cursors are followed to the end: each call before the last stops `item-limit` with a cursor, the calls together name what one call names, the last gives the totals, a cursor stops after the key of 37 characters and the next carries on, and every cursor's `after` is a kept node a thread reaches. |
| AC7 | **LW18** the admin's element, whose author isn't scored, is named from everyone's point of view and not from the owner's; `kept` and `leftOut` move with it. Over the enumeration seed, a value's verdict is the same from both points of view. **LW25** (finding 1): gadget's header by an author neither own nor scored, from both points of view: both is still named with gadget a misfit, and each answer is the one before, byte for byte. **LW1** also: `pov` is the object a call with a concept answers. |
| AC8 | **LW19** with `concept` set to gadget, to beagle and to scroll, over SEED, the route's body is byte for byte what the commit before this story's `run` gives over the same graph, run in a child from a copy of that `run` kept at `test/fixtures/list-misfits-named-concept/run-before-story-78.js` (the seed's keys are random, so saved bodies wouldn't match); scroll's refusal has the same status, code, words and input; a named concept's answer has none of the four new keys and its elements have no `concepts`. `test/operations/graph/list-misfits.test.js` runs in the same pass: LM1 to LM25 pass, with LM14's `missing-input` line, LM20's `required` and task-id lines and LM21's summary and task-id lines changed as ADR 0078's Implementation notes list them. |
| AC9 | **LW20** the declaration: `concept` isn't required and its description says what leaving it out does; the summary is ADR 0078 Decision 6's; the description names `firmware`, `concepts`, `conceptsNotJudged`, `limit` for each list, the cursor's mode, `graph link-set` and `graph add-to-concept`, and says "rules check has no scan"; nothing published (summary, description, inputs, result) matches a task id (`/\b[A-Z]\d+\.\d+/`, `/\bP-\d+/`) or says "rule 10". **LW21** every whole-graph answer of LW1, LW3, LW5, LW9 to LW15 and LW18, and every named-concept answer of LW19, validates against the declared result with ajv; the result's `required` list is today's ten and an element's today's nine; `concept` is nullable; `firmware`, `concepts`, `conceptsNotJudged`, `conceptsNotJudgedMore` and an element's `concepts` and `conceptsMore` are declared and not required; a concept entry's `outcome` is one of `fits`, `misfit`, `no-schema`, `not-judged`. **LW22** the catalog's row gives `concept?`, names ADR 0078 and holds no task id; /docs lists `concept` as optional. **LW20** also: the description names each node's `concepts` and `not-judged`, says a page holds up to twice `limit`, that the point of view picks nodes whoever wrote a concept's header, and that firmware's nodes for the links between its sets come in `elements`; `stopped`'s description gives WALK's bounds. **LW21** also: with the cap at 2, both's two concepts are listed and `conceptsMore` is false. |
| AC10 | **LW23** the graph is unchanged after every call, compared whole; no change entry; nothing signed and no key read. A visitor gets 401 and a stranger 403; an admin reads what the owner reads. `tapestry graph list-misfits` with no concept answers the route's answer. `clients/cli` holds no line about `list-misfits`' inputs. |
| AC11 | Not a test. ADR 0078's section Measured is filled from a throwaway Neo4j 5.26 with firmware v1.0.0 installed and a synthetic graph of at least 117,318 nodes, 135,936 links, 1,115 concept headers, 6,160 reached nodes and 10,153 pairs. The review reads that section. |
| AC12 | **LW24** `_misfits.js` on this branch equals the file at story 77's commit, compared by `git diff` in the review, and the suite holds that `_allMisfits.js` calls `judgePairs` and defines no judging of its own (it names neither rule and calls no `findingsOf`). `git diff --stat` against the base shows nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`. |

## Mutation targets for the review

The review runs at least 40 mutations. Each line below is one, with the test expected to fail. Line numbers come with the build; the names are ADR 0078's.

**`_walk.js`, `reachedPageOf` and `reachedCountOf`**

1. `e.tapestryKey > $after` to `>=`: LW14 (a node named twice).
2. Drop the `> $after` test, so each chunk starts again at the first key: LW14 (a node named twice).
3. Drop `NOT e:GraphChange`: LW2.
4. Drop `e.tapestryKey <> '{}'`: LW2.
5. `h:ConceptHeader OR h:ListHeader` to `h:ConceptHeader`, in WG0 or WG1: LW32 (List Only One, under a header that is only a `ListHeader`, isn't counted or named). SEED's headers all hold both labels, so LW2 can't.
6. `PROP*0..` to `PROP*1..`: LW3 (direct elements go).
7. Drop `WHERE counts`: LW18.
8. Drop `ORDER BY tapestryKey`: LW14.
9. `LIMIT` one more than asked: LW16.
10. In the count, `CASE WHEN counts` to `CASE WHEN true`: LW2.

**`_allMisfits.js`, WG2 and the sorting of concepts**

11. `schemas = 1` to `schemas >= 1`: LW11.
12. Drop WG2's `NOT h:GraphChange` or its label test: LW32 (PROBE's change entry labelled `ConceptHeader`, and its `ListHeader` alone). SEED has neither, so LW11 can't.
13. Treat a concept with no schema node as broken (`nodes.length` test dropped): LW11 (scroll listed).
14. Treat a broken schema as usable: LW12 (a `no-schema` outcome leaks or a node is named).
15. Treat `waiting` as not usable: LW31 (waits, whose schema asks of an empty JSON only graphContext). Every schema LW3 makes refuses `{}` for a field of its own, so LW3 can't.
16. Sort a concept on every chunk, with no memory in the call: LW8's read count.
17. Drop no pairs before `judgePairs`: LW13 (onlyScroll named).
18. The cap of 50 to 51, or `>` to `>=` in `conceptsNotJudgedMore`: LW9.
19. `conceptsNotJudged` unsorted: LW12.

**`_allMisfits.js`, folding a node's pairs**

20. `misfit` when every entry is one, in place of any: LW6, LW3.
21. Findings from the first failing concept only: LW6.
22. Findings not in `concepts`' order: LW6.
23. A concept's `outcome` `fits` for a failing pair: LW3.
24. A `no-schema` concept left out of `concepts`: LW11.
25. `not-judged` given as `fits` for an unreadable node: LW13.
26. `unreadable-json` counted as a misfit: LW13.
27. `no-json` counted in `judged`: LW13, LW5.
28. A node that fits pushed to the page: LW3 (Tom named).
29. The cap of 50 on a node's `concepts` dropped, or `conceptsMore` always false: LW21 with a child that shrinks the cap.
30. `keptIn` taken from the first pair's concept in place of the node: LW4.

**`_allMisfits.js`, the two lists and the stops**

31. The firmware test `||` to `&&`: LW5.
32. The firmware test on the author in place of the address: LW5.
33. `isFirmwareNode` alone: LW10 (the header leaves `firmware`).
34. Firmware misfits added to both lists: LW5.
35. Firmware counts added to the top-level counts: LW5.
36. `page-full` tested against the other list: LW15.
37. `page-full` tested against both lists together (`page.length + firmwarePage.length`): LW15.
38. `>= limit` to `> limit`: LW14.
39. `after` moved before the page-full test: LW14 (a node lost).
40. `handled` not counted for a node with no usable concept: LW16.
41. `bounds.items - handled` to `bounds.items`: LW16.
42. The time test `>=` to `>`, or looked at before the first read: LW16.
43. `rows.length < size` to `<=`: LW16 (a pass that ends early).
44. `next` on the last page not null: LW14.
45. `firmware.problem` always null: LW10.

**`_allMisfits.js`, `isWholePosition`, and `list-misfits.js`**

46. `isWholePosition` takes a position with no `firmware`: LW17.
47. It takes a negative count: LW17.
48. The whole-graph scope equal to a concept's (`pov.name` alone, or the key slot left out): LW17.
49. The scope without `pov.name`: LW17.
50. The cursor's firmware counts not restored from `from`: LW14 (totals differ).
51. The branch on `inputs.concept` reversed or tested for null in place of undefined: LW1, LW19.
52. `concept` answered as `{}` or left out with no concept: LW1, LW21.
53. A new key added to a named concept's answer: LW19 and LM1's key check.
54. `kept` and `leftOut` taken from one concept's count: LW2.
55. `concept` left required in the declaration: LW20.
56. The description's last paragraph left as it was: LW20.
57. `$after IS NULL OR` put back in WG1, or null sent for the first chunk: LW16.
58. WG0's `DISTINCT` dropped, or its change-entry test: LW2.
59. `conceptsNotJudgedMore` as `>=` the cap: LW12.

**Added after review 78**

60. `fold`'s return for a node no entry of which is judged dropped: LW28.
61. `unsort`'s test of the schema nodes reversed, `unsort` never called, or `fold` keeping `no-schema` entries: LW29.
62. `:Superset` dropped from WG0's thread: LW32; from WG1's: LW33 (a cursor carries on from Stray One).
63. `PROP*0..` to `*0..1` in WG0 or WG1: LW32 (Deep One).
64. `fold`'s `gone` test dropped: LW30.
65. `isWholePosition` takes an empty `after`, one that isn't text, or a key it didn't give: LW17.
66. A cursor answered only for `page-full`: LW33.
67. `conceptsMore` as `>=` the cap: LW21.
68. `pov` answered with `observer`, `cutoff` and `scored` null: LW1.
69. WG2's `count(DISTINCT js)` back to `count(js)`: LW32.
70. The number in `stopped`'s description: LW20.
71. `after` held to a UUID again: LW17, LW33.

## Not covered here

A live instance. The read's cost is measured by hand on a throwaway Neo4j 5.26, and ADR 0078's section Measured says what that showed. Whether Neo4j reads WG1 in key order from the index is seen there, since the fake has no planner.
