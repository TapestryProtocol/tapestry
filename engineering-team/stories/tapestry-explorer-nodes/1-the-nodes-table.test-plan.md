# Test Plan: Story 1 of tapestry-explorer-nodes: The Nodes table

**Story:** `engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md`
**Date:** 2026-12-11 (Amendment 3 section added 2026-12-12)

Every suite here is stack-free, as story 4's are. The two reads run through `test/helpers/operationsHarness.js` over a hand-built graph, which `test/helpers/cypherEngine.js` runs. The pure modules run under node. The page renders through `test/helpers/jsxRender.js` with story 3's stand-in router, and a fake answers every request. No test reads a live graph, sends a request off the machine, or writes into the repository.

This story waits on A11.4 (ADR Consequences). Two of its pieces come from A11.4's branch, `A11.4-one-word-marks`, which is not on staging yet: `conceptOrder` and `placementGraph` in `src/operations/catalog/graph/_conceptParts.js`, and `nodePath(key, from)` in `src/lib/explorerAddress.js`. The tests name them as that branch has them. The suites that need them fail on this branch for that reason too, until the Implementer merges staging after A11.4 lands.

## Names this plan fixes

The ADR names the modules and sketches their functions. A test needs exact names and shapes, so this plan fixes the ones below. The Implementer builds to them. Where this plan differs from the ADR's sketch, it says so.

**`graph list-nodes`** (Decisions 1 to 5).

- **Inputs**, with these schemas:
  - `labels`: `{ type: 'array', items: { type: 'string', minLength: 1, maxLength: 100 }, maxItems: 20 }`. One `labels` value in the query is a list of one, as `src/operations/inputs.js` reads text.
  - `filter`: `{ type: 'string', maxLength: 200, default: '' }`.
  - `sort`: `{ type: 'string', enum: ['name', 'labels'], default: 'name' }`. `dir`: `{ type: 'string', enum: ['asc', 'desc'], default: 'asc' }`.
  - `offset`: `{ type: 'integer', minimum: 0, default: 0 }`. `limit`: `R.LIMIT_INPUT`. `pov`: `R.POV_INPUT`.
  - It takes no `cursor`: `cursor` is refused `unknown-input`.
- **Refusals:** `unknown-pov`, `unknown-input` and `invalid-input` (400), each naming its input, and 401 and 403 from the route.
- **The answer** is `{ pov, wordKey, total, matched, offset, nodes }`, in that key set and no other.
- **A row** is `R.NODE` (`address`, `author`, `name`, `own`, `tapestryKey`) with `labels`, `kind`, `workedOutName`, `concepts` and `description`, in that key set and no other.
  - `labels` holds every stored label, `TapestryNode` included, A to Z without case, then as written.
  - `kind` is one of `tag-node`, `change-entry`, `person-node`, `placeholder`, `word` and `outside`.
  - `workedOutName` is text or null. `description` is text other than `''`, or null.
  - A `person-node` row's `name` is null, whatever the node holds, and its `workedOutName` comes from its `pubkey` (ADR Amendment 1).
  - `concepts` is a list of `{ tapestryKey, name }`, the concept **word** included; `[]` for any row that is not a `word`.
- **The command** is `tapestry graph list-nodes`, with `--labels` (repeatable), `--filter`, `--sort`, `--dir`, `--offset`, `--limit` and `--pov`.
- **Read only.** The read sends only read statements and signs nothing. Its file holds no 64-character hex.

**`graph list-labels`** (Decision 6).

- **Input:** `pov` alone. `cursor` and `limit` are refused `unknown-input`.
- **The answer** is `{ pov, labels }`, where `labels` is a list of `{ label, count }` from A to Z without case, then as written.
- **The rows it counts** are exactly the rows of `graph list-nodes` from the same point of view. So `count` for `TapestryNode` equals list-nodes' `total` with no `labels`.
- **The command** is `tapestry graph list-labels --pov`. It is read only, and its file holds no 64-character hex.

**`src/operations/brain-rules/r1.js`.** `module.exports.PLACEHOLDER` is a string: the placeholder test R1 already runs, unchanged. R1's results on the existing check-brain seeds are unchanged.

**`test/helpers/cypherEngine.js`** is test infrastructure, and the Tester owns it. It gains three things, each as Neo4j 5 does it:

- a first clause `CALL db.labels() YIELD label [AS v] [WHERE …]`: one row for each label some node carries, in no set order, as `db.relationshipTypes()` already has;
- `reduce(acc = init, x IN list | e)`;
- two equal lists tie in `ORDER BY`, `min` and `max`, so a later sort key decides. Before, two equal lists never tied.

The engine still has no `IS :: STRING`; `valueType(x) STARTS WITH 'STRING'` stands in. Its `toLower` throws on anything that isn't text.

**`src/lib/explorerWords.js`.**

- **New ids,** each verbatim from the words file. A row with several strings is a list.
  - `X168` (4 strings), `X169` (6), `X170`, `X171`.
  - `X172` (3), `CP2`, `L17` (2).
  - `W7`: the five forms of the row in §1.1, with no sample.
  - `B27`: the twelve plain meanings of §6.1, in its order.
- **`MONTHS`:** `['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']`, exported beside `WORDS`.
- **`FILLS`** gains these. Earlier stories' FILLS keep their values.
  - `theNodes`: "the nodes of this graph".
  - `nodeThing`: "node", and `nodeThings`: "nodes".
  - L17 fills `{graph}` from the existing `FILLS.graph` ("this graph"). The ADR's `FILLS.thisGraph` is that key.

**`src/lib/explorerAddress.js`.** `NODES_PATH` is `'/explorer/nodes'`. A11.4's `NODE_PATH` and `nodePath` stand beside it.

**`src/lib/explorerTable.js`**, with a spec's optional `labels`, a list of label strings. A spec without `labels` reads, writes and arranges its view exactly as before, with no `labels` key in the view.

- **`readView`.** The view gains `labels`: the address's `label` values that are in `spec.labels`, once each, in `spec.labels`' order. With no `label` parameter, it is `[]`.
- **`viewParams`.** It writes one `label` parameter for each entry of `view.labels`, in that order, after any `type` and before `sort`.
- **`withView`.** It drops every `label` it finds before writing, when the spec has `labels`.

**`src/lib/explorerNodes.js`** (new, pure CJS, no requires; alias `@tapestry/explorerNodes`). Each function that shows words takes `WORDS` as its last argument.

- **`PAGE`**: 25. **`FILTER_PAUSE`**: 300, the filter's pause in milliseconds.
- **`LABELS`**: twelve `{ label, meaning }` in §6.1's order, from TapestryNode to JSONSchema. Each `meaning` is the same entry of `WORDS.B27`. The module holds the meanings itself, since it requires nothing. NL3 checks that they agree.
- **`SPEC`**: `{ choices: ['all'], sorts: ['name', 'labels'], labels: LABELS.map((l) => l.label) }`.
- **`requestOf(view)`** gives `URLSearchParams` with:
  - `pov` `everyone`, `limit` `25`, `offset` `(page − 1) × 25`, and `sort` and `dir` from the view;
  - `filter` when the view's filter is not `''`;
  - one `labels` value for each pressed label, in the view's order.
- **`pagedOf(answer, view, reading, last)`** gives ExplorerTable's `paged`, or null while `answer` is null.
  - `answer` is the last answer shown, and `last` the view it was read for. `view` is the view in the address. `reading` says whether a read runs.
  - From the answer: `total` and `matched`.
  - `page` is `answer.offset / 25 + 1`, and `pages` is `max(1, ceil(matched / 25))`.
  - `start` is `offset + 1`, and `end` is `min(offset + 25, matched)`. Both are 0 when `matched` is 0.
  - `reading` is the argument, as a boolean.
  - `asked` is `{ a, b }` for `view`. `a` is `(view.page − 1) × 25 + 1`, and `b` is `view.page × 25`. `b` is cut to `answer.matched` when `view` has the same filter and the same labels as `last`.
- **`labelsTail(labels, WORDS)`** gives the tail by the number of labels. Each form is cut from X171's text after "{n}".
  - none: `''`;
  - one: `' · nodes with A'`;
  - two: `' · nodes with A or B'`;
  - three or more: `' · nodes with A, B or C'`.
- **`kindWords(kind, WORDS)`** gives X169's string by the order `word`, `tag-node`, `change-entry`, `person-node`, `placeholder`, `outside`, or `''` for anything else.
- **`shownName(row)`** gives `row.name` when it is text other than `''`, else `row.workedOutName` when it is, else null.
- **`nameCaption(row, WORDS)`** gives X84 when the row has no name of its own, else null. A row with neither name shows X84 alone, as its name. The ADR's sketch had no `WORDS` argument. This plan adds it, since the module requires nothing.
- **`labelTags(labels)`** gives the labels without `TapestryNode`, in the order given.
- **`conceptsCell(concepts, wordKey)`** gives the concepts without the one keyed `wordKey`, unless it is the only one. The order is kept.
- **`settleLabels(view, counts)`** drops each pressed label whose count is 0. `counts` is list-labels' `labels`, a list of `{ label, count }`. A label missing from it counts 0. It gives the same view object when nothing changes, and when `counts` is null.

**The page.**

- **`ui/src/pages/explorer/GraphTabs.jsx`** draws a `nav` whose accessible name is L4 filled with "Whole graph" ("Tabs of Whole graph"). It holds two links: "Concepts" to `/explorer/concepts`, and "Nodes" to `/explorer/nodes`. The one in view carries `aria-current="page"`. `ConceptsPage` and `NodesPage` each draw it under the title.
- **`NodesPage`** draws K1's kind line and title, then `GraphTabs`, then `NodesTable`. The route table holds `{ path: 'nodes', element: <NodesPage /> }`.
- **`ExplorerTable`** takes three new optional props: `paged` (the shape of `pagedOf`), `totalTail` (text), and a column's `sortable: false`. A table that passes none of them draws as today.

## The seed

`test/helpers/nodesTableGraph.js` builds one graph in `graphFake.js`'s shape, for both reads' suites. `seedNodes({ word })` gives `{ state, keys, ids, expected, file(dir) }`, with fixed keys for each node. `expected` is the hand answer, and the helper checks its own hand-written order when it loads. Both suites run it with `engine: 'cypher'` and `firmwareList: false`: the default fake can't run a page statement, and the firmware list node would add a row.

The rows from everyone, in the name order. Rows 1 to 13 have a name of their own, rows 14 to 24 only a worked-out name, and rows 25 to 33 neither, by key. Every row carries `TapestryNode`, left out of the Labels column below.

| # | id | labels | kind | own name, or worked-out name | concepts | description |
|---|---|---|---|---|---|---|
| 1 | animal | ConceptHeader ListHeader NostrEvent | outside | animal |  | Living things that move. (from its JSON) |
| 2 | dog | ConceptHeader ListHeader NostrEvent | outside | dog |  |  |
| 3 | lonely | ListItem NostrEvent | word | lonely word | word |  |
| 4 | pinned-tag | NostrEventTag | tag-node | pinned tag (its own name, so no worked-out name) |  |  |
| 5 | rover | ListItem NostrEvent | word | Rover | dog, animal, word | A good dog. |
| 6 | stray | ListItem NostrEvent | outside | stray item |  |  |
| 7 | animal-superset | ListItem NostrEvent Superset | outside | superset for the concept of animals |  |  |
| 8 | dog-superset | ListItem NostrEvent Superset | outside | superset for the concept of dogs |  |  |
| 9 | word-superset | ListItem NostrEvent Superset | outside | superset for the concept of words |  |  |
| 10 | theirs | ListItem NostrEvent | outside | their note (another author's, left out from the owner) |  |  |
| 11 | word | ConceptHeader ListHeader NostrEvent | outside | word |  |  |
| 12 | zebra-header | ConceptHeader ListHeader NostrEvent | outside | Zebra (a peer's) |  |  |
| 13 | loose-set | Set | outside | zebra |  |  |
| 14 | rover-description | NostrEventTag | tag-node | description tag node of Rover |  |  |
| 15 | change-other | GraphChange | change-entry | graph add-relationship · 15 Jun 2026, 12:00 UTC |  |  |
| 16 | change-mar | GraphChange | change-entry | graph update-node · 9 Mar 2026, 05:07 UTC |  |  |
| 17 | change-dec | GraphChange | change-entry | graph update-node · 8 Dec 2026, 20:14 UTC |  |  |
| 18 | animal-json | NostrEventTag | tag-node | json tag node of animal |  |  |
| 19 | rover-json | NostrEventTag | tag-node | json tag node of Rover |  |  |
| 20 | rover-name | NostrEventTag | tag-node | name tag node of Rover |  |  |
| 21 | person-hi | NostrUser | person-node | person 11111111… |  |  |
| 22 | person-owner | NostrUser | person-node | person aaaaaaaa… (it holds the name "Ada", which its row never shows: ADR Amendment 1) |  |  |
| 23 | placeholder-dog | NostrEvent | placeholder | placeholder for dog |  |  |
| 24 | placeholder-zebra | NostrEvent | placeholder | placeholder for Zebra (two headers point to it) |  |  |
| 25 | change-short-at | GraphChange | change-entry | none: its `at` is 10 characters |  |  |
| 26 | orphan-tag | NostrEventTag | tag-node | none: no node points to it |  |  |
| 27 | unnamed-description | NostrEventTag | tag-node | none: its node has no name |  |  |
| 28 | person-no-pubkey | NostrUser | person-node | none |  |  |
| 29 | rover-untyped | NostrEventTag | tag-node | none: its `type` is `''` |  |  |
| 30 | placeholder-alone | (TapestryNode alone, with an address) | placeholder | none: no node points to it |  |  |
| 31 | unnamed-word | ListItem NostrEvent | word | none | dog, animal, word | none: its tag is `''` |
| 32 | stray-unnamed | ListItem NostrEvent | outside | none |  |  |
| 33 | change-no-operation | GraphChange | change-entry | none: its `operation` is 42 |  |  |
| | no-key-empty, no-key-brace, no-key-none | LegacyNode | no row: keyed `''`, `'{}'` and none | | | |

- **The concepts.** dog sits under animal, so B11's order for rover is dog, animal, then word.
- **The headers are outside.** The seed holds no concept that reaches a header or a superset, so the headers and supersets read `outside`. On the owner's instance, the firmware's concepts reach most of them.
- **The counts from everyone:**

  | Label | Count |
  |---|---|
  | ConceptHeader | 4 |
  | GraphChange | 5 |
  | ListHeader | 4 |
  | ListItem | 9 |
  | NostrEvent | 15 |
  | NostrEventTag | 8 |
  | NostrUser | 3 |
  | Set | 1 |
  | Superset | 3 |
  | TapestryNode | 33 |

  LegacyNode is carried by keyless nodes alone, so it is absent.
- **From the owner,** ListItem, NostrEvent and TapestryNode are each one lower: 8, 14 and 32.
- **With `word: false`,** `wordKey` is null, rover's concepts are dog then animal, and lonely is outside.

## The earlier stories' suites

Story 1 changes what the earlier suites expect in these places only:

- **`test/tapestry-explorer-lib.test.js` (story 1).** W1 covers the new ids. It reads `W7` from its row in §1.1 and `B27` from §6.1's table. It fails now, until the words are in. W2 checks only the ids WORDS already holds, so it passes now and after.
- **`test/tapestry-explorer-page.test.js` (story 1).**
  - P12 reads the tabs "Concepts" and "Nodes" (X172) between the title and CP1. It fails now, until `ConceptsPage` draws `GraphTabs`.
  - P16 allows the two tabs among the strings heard while the names read. It passes now and after.
- **`test/tapestry-explorer-wiring.test.js`.**
  - S2's alias list gains `explorerNodes`.
  - S4's read addresses gain `list-nodes` and `list-labels`. A11.4's branch edits the same lines, so the merge keeps both sides.
  - Both fail now.
- **`test/operations/import/cypher-engine.test.js`.**
  - CE9 refused `db.labels()` as outside the subset. It now refuses `db.propertyKeys()` instead.
  - CE13 is new and tests the engine's additions. It tests the engine, not the feature, so it passes now.
- **`test/registry.js`** gains the two new top-level suites. The operations suites run under `operations.test.js`'s `expand`.
- **Two pins this plan expected do not exist.**
  - No earlier suite lists `explorerRoutes.jsx`'s child routes, so NP3 carries the `nodes` route.
  - No suite pins the catalog's counts or `docs/STACK.md`'s built count. LN20 and LB6 check "At a glance" through `OC.countedProblems`.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| 1. The tab and its head: K1, X172's first two tabs on both pages, L4, CP2; the address carries filter, labels, sort and page | NP1, NP2, NP3; NL5 to NL7; NA1 | nodes page; nodes lib | page; unit |
| 2. The columns and Kind: X168, X169, the six kinds, D53 | LN3, LN4; NL9; NP4, NP6 | `list-nodes.test.js`; nodes lib; nodes page | operation; unit; page |
| 3. Every node is a row; the total line | LN2, LN10, LN11; LB2; NL8; NP12 | list-nodes; list-labels; nodes lib; nodes page | operation; unit; page |
| 4. Names: W7, X84 as a caption and alone, no name for a person row with none | LN5, LN6; NL10; NP7 | list-nodes; nodes lib; nodes page | operation; unit; page |
| 5. Labels and the label buttons: the cell without TapestryNode, twelve buttons in X170 form, counts over the whole graph, a 0 count disabled, "any of", X171's tail | LN9, LN10; LB2, LB3; NL3, NL11, NL12, NL14; NP8, NP9, NP10, NP12 | list-nodes; list-labels; nodes lib; nodes page | operation; unit; page |
| 6. Sorting, filter and opening: Name and Labels sortable, the three name groups, change entries by time, the filter on worked-out names, B4's rules, a word's link, plain text otherwise | LN7, LN8, LN9, LN11, LN12; NL5 to NL7; NP5, NP7, NP11, NP14, NP15 | list-nodes; nodes lib; nodes page | operation; unit; page |
| 7. Concepts: B11's order, word left out unless alone, X82 and MoreList | LN13; NL13; NP6 | list-nodes; nodes lib; nodes page | operation; unit; page |
| 8. Designed states: X85, X43, L17, the label-count bars, X77, X35, X80 | NL8; NP9, NP13, NP16 to NP20, NP24, NP25 | nodes lib; nodes page | unit; page |
| States in Light and in Dark | the browser run | Manual checks | by hand |
| The check figures on the owner's instance | the review's read | Manual checks | by hand |

### The ADR's seams with no criterion of their own

| Seam | Tests |
|---|---|
| Decision 1: listing, inputs, refusals, shapes, the command, read only, one source, the catalog | LN1, LN15 to LN21; LB1, LB4 to LB6 |
| Shared logic: `explorerNodes.js` is plain CommonJS with no requires; its alias | NL16; S2 |
| The engine's new subset: `db.labels()`, `reduce`, equal lists | CE13 |
| Decision 1: a node with no key is no row | LN2 |
| Decision 1: an offset past the end, and nothing matched | LN12 |
| Decision 1: each description source | LN14 |
| Decision 2: R1's `PLACEHOLDER` shared | LN4, LN19 |
| Decision 3: each W7 form against `WORDS.W7`, each null case, a date across months | LN5, LN6 |
| Decision 4: the three groups both ways; change entries by time; the label order with its name tie, both ways | LN7, LN8 |
| Decision 5: offset paging; C1's paragraph and the catalog name the fourth exception | LN11, LN20 |
| Decision 6: list-labels from both points of view | LB2, LB3 |
| Decision 7: `paged`, `totalTail`, `sortable: false`; one answer at a time; the filter's pause; an offset moved written back | NP12 to NP15, NP21; NL8 |
| Decision 7: `labels` in the address | NL5 to NL7 |

## The tests by file

### `test/operations/graph/list-nodes.test.js` (LN), with `nodesTableGraph.js`

- **LN1:** it is listed for an admin as a GET read for the owner and admins, with its seven inputs and its refusals. `/docs` lists the seven parameters.
- **LN2:** the rows are every keyed `TapestryNode`, once. Nodes keyed `''` or `'{}'`, or with no key, are no row. `total` with no `labels` counts the keyed rows.
- **LN3:** every row carries the answer's key set and the row's key set, with `labels` from A to Z without case.
- **LN4:** each row's `kind` equals the hand answer. These cases are checked by name:
  - each of the six kinds;
  - a `NostrUser` a concept reaches is `person-node`;
  - a node only **word** reaches is `word`;
  - a placeholder is told by R1's test;
  - a named node and an unnamed node that no concept reaches are both `outside`.
- **LN5:** each W7 form. Each row's `workedOutName` equals `WORDS.W7`'s form filled by hand, for:
  - a json tag node and a name tag node;
  - a change entry, "graph update-node · 8 Dec 2026, 20:14 UTC", where the day has no leading zero and the hour and minute keep theirs;
  - a second change entry in another month;
  - a person node, `person ` + 8 characters + `…`;
  - a placeholder named by one header, and by two, where the first name by code point is taken.
  The test builds each expected text from `WORDS.W7` and `MONTHS`, so a change of words fails it.
- **LN6:** each null case of Decision 3's table gives `workedOutName` null:
  - a tag node no node points to;
  - a tag node whose `type` is `''`;
  - a tag node of a node with no name;
  - a change entry whose `operation` is not text, and one whose `at` is short;
  - a person node with no `pubkey`;
  - a placeholder no node points to;
  - a node with a name of its own;
  - `word` and `outside` rows.
- **LN7:** the name order, read across every page with `limit` 3.
  - Three groups in order: own name, worked-out only, neither. Inside the first two groups, the shown name lowercased, then as written.
  - Change entries of one operation, oldest first.
  - The last tie by tapestryKey.
  - `dir=desc` reverses inside each group and keeps the groups' order.
- **LN8:** the label order: the Labels cell's words, lowercased, then as written. Ties keep the name order, A to Z, with `dir` either way. `desc` reverses the label words only.
- **LN9:** `labels`.
  - One label lists only the rows that carry it.
  - Two labels list the rows that carry either. `total` is their sum, since the seed's two share no node.
  - A label no row carries gives `total` 0 and no row.
- **LN10:** `total` and `matched`.
  - With no filter, `matched` equals `total`.
  - With a filter, `total` is unchanged and `matched` counts the rows whose shown name holds it.
  - With labels and a filter, both apply.
- **LN11:** the filter.
  - It matches an own name and a worked-out name, ignoring case both ways.
  - A row with no shown name matches only `''`.
  - Paging by `offset` with `limit` 2 gives every matched row once, in the order of LN7.
- **LN12:** an offset past the end.
  - With `matched` 8 and `limit` 3, offsets 8, 9 and 100 each answer offset 6 and its last two rows. Offset 7, inside the list, answers itself and one row.
  - With nothing matched, `offset` is 0 and `nodes` is `[]`.
  - Offset 0 on a page that holds rows answers 0.
- **LN13:** `concepts`.
  - The element reached by both concepts and by **word** lists them in B11's order, as the hand answer gives it.
  - The node only **word** reaches lists **word** alone.
  - Every row that is not a word has `[]`.
  - `wordKey` is the key at `firmwareUuid('word')`. It is null on a graph with no concept **word**.
- **LN14:** `description`.
  - An element's `description` tag gives its text.
  - A `ConceptHeader` with no tag takes `headersByKey`'s description.
  - An empty description is null, and so is a node with neither.
- **LN15:** `pov=owner` leaves out the other author's node, from `total`, from `matched` and from the rows. `pov` is echoed.
- **LN16:** refusals.
  - `unknown-pov`.
  - `invalid-input` for each of: `labels` with 21 values, a label of 101 characters, a filter of 201 characters, `sort=kind`, `dir=up`, `offset=-1`, `limit=0` and `limit=201`.
  - `unknown-input` for `cursor`.
  - 401 and 403 from the route.
- **LN17:** every answer validates against the declared result.
- **LN18:** it only reads, and signs nothing.
- **LN19:** one source. `list-nodes.js` takes `PLACEHOLDER` from `../../brain-rules/r1`, `conceptsOf` from `./_walk`, and `placementGraph` and `conceptOrder` from `./_conceptParts`. It takes W7 and `MONTHS` from `src/lib/explorerWords.js`. It holds no 64-character hex. `r1.js` exports `PLACEHOLDER`.
- **LN20:** the docs.
  - `reads.js`'s C1 paragraph names list-nodes and the four exceptions.
  - The catalog's Paging bullet names list-nodes and offset paging.
  - The catalog's §1 row cites `tapestry-explorer-nodes/0001` and says `Built: \`GET /api/tapestry/graph/list-nodes\``.
  - `OC.countedProblems` finds no fault in "At a glance".
- **LN21:** the command `graph list-nodes` prints the route's body, refusals included.

### `test/operations/graph/list-labels.test.js` (LB)

- **LB1:** it is listed for an admin as a GET read for the owner and admins, with `pov` and its refusals.
- **LB2:** from everyone, each label's count equals the hand answer, from A to Z. `TapestryNode`'s count equals list-nodes' `total`. Each label's count equals list-nodes' `total` with that label alone. A label only keyless nodes carry is absent.
- **LB3:** from the owner, the other author's node is left out of every count it carries.
- **LB4:** refusals: `unknown-pov`, `unknown-input` for `cursor` and `limit`, 401 and 403.
- **LB5:** the answer validates against the declared result. It only reads, and holds no 64-character hex. Its description says it is not paged.
- **LB6:** the catalog's §1 row, and the command.

### `test/tapestry-explorer-nodes-lib.test.js` (NL, NA)

- **NA1:** `NODES_PATH` is `/explorer/nodes`. `CONCEPTS_PATH` is unchanged.
- **NL1:** the words. `WORDS.X168`, `X169`, `X170`, `X171`, `X172`, `CP2`, `L17`, `W7` and `B27` have the shapes above, and `MONTHS` is the twelve.
- **NL2:** the new `FILLS`, with the earlier ones unchanged.
- **NL3:** `LABELS` holds the twelve in §6.1's order, and each meaning equals `WORDS.B27`'s entry.
- **NL4:** `SPEC`, `PAGE` and `FILTER_PAUSE`.
- **NL5:** `readView` with `SPEC`.
  - Labels come back in `SPEC.labels`' order, once each.
  - Unknown and repeated labels are dropped, and so is an empty `label`.
  - The other parts read as before.
  - A spec without `labels` gives no `labels` key.
- **NL6:** `viewParams` and `withView` with `SPEC`.
  - The address of the ADR's example comes out in the order filter, label, sort, dir, page.
  - `withView` replaces old `label` values and keeps unrelated parameters.
  - A spec without `labels` leaves `label` parameters alone.
- **NL7:** a view read, written and read again is the same view, for several views.
- **NL8:** `pagedOf`.
  - It gives null with no answer.
  - Page 1 of 29,320 gives "1 to 25" (`start` 1, `end` 25), and 1,173 pages.
  - The last page holds 20 rows, from 29,301 to 29,320.
  - `matched` 0 gives `start` and `end` 0, and 1 page.
  - `asked` while reading page 3 is 51 to 75.
  - `b` is cut to `matched` when the filter and the labels have not changed, and not cut when they have.
  - `reading` is passed through.
  - `filter` is the filter of the answer on screen, `last`'s, and the view's when there is no `last` (review round 1; ADR Amendment 2).
- **NL9:** `kindWords` for each kind, and `''` for an unknown one.
- **NL10:** `shownName` and `nameCaption` for: an own name; a worked-out name; neither; and a name of `''` with a worked-out name.
- **NL11:** `labelTags` drops only `TapestryNode`.
- **NL12:** `labelsTail` for zero, one, two and three labels. Each form's fixed words come from X171.
- **NL13:** `conceptsCell`.
  - The word is left out among others, and the order is kept.
  - The word stands alone.
  - No concepts gives `[]`.
  - A null `wordKey` keeps every concept.
- **NL14:** `settleLabels`.
  - A 0 count drops the label, and so does a label missing from the counts.
  - Null counts give the same view.
  - Nothing to drop gives the same view object.
  - The other parts of the view are kept.
- **NL15:** `requestOf`.
  - Page 3 gives offset 50, with `limit` 25 and `pov` everyone.
  - `sort` and `dir` are always there.
  - An empty filter is left out.
  - Two labels give two `labels` values, in order.
- **NL16:** `src/lib/explorerNodes.js` is plain CommonJS with no `require` and no `import`.

### `test/tapestry-explorer-nodes.test.js` (NP)

The page renders through its route table at `/explorer/nodes`, with story 3's stand-in router. A fake answers `graph list-nodes` and `graph list-labels` with hand-made answers, independent of the seed, and records each request.

- **NP1:** the head. K1's kind line and the title "Whole graph", the tabs nav named "Tabs of Whole graph", "Nodes" `aria-current="page"` and "Concepts" not. CP2 stands over the table.
- **NP2:** at `/explorer/concepts`, the Concepts page draws the same tabs, with "Concepts" `aria-current="page"`. Its links go to `/explorer/concepts` and `/explorer/nodes`.
- **NP3:** the route table holds `nodes`. An address with filter, labels, sort, dir and page opens that view, and the first request asks for it.
- **NP4:** the four headings in X168's order. Name and Labels have sort buttons with `aria-sort`, and Kind and Concepts have neither.
- **NP5:** a press on Labels asks for `sort=labels`. A second press asks for `dir=desc`. Each writes the address with `replace`.
- **NP6:** each kind's words in the Kind cell. A word row's Concepts cell holds two names and then "and {n} more" (X82), with the concept **word** left out. A row whose only concept is **word** shows "word". Other rows have an empty cell.
- **NP7:** names.
  - A word's name is a link to `/explorer/node/<key>`, with no `from`.
  - An outside row's name, and a tag node's, are plain text.
  - A worked-out name carries X84 as a caption under it.
  - A row with neither shows X84 alone.
  - A person node with no name and no worked-out name shows X84 alone.
- **NP8:** the Labels cell holds one square tag for each label but `TapestryNode`, in the answer's order.
- **NP9:** the label buttons.
  - Twelve, in §6.1's order, each reading "{label} · {meaning} · {count}", with the count from list-labels.
  - While list-labels reads, each count is a still bar and the buttons are disabled.
  - A label the answer lacks counts 0, and its button is disabled.
  - When list-labels fails, there are no counts, and only pressed buttons can be pressed.
  - Each button carries `aria-pressed`.
- **NP10:** a press on a label asks for that label at page 1, and writes the address. A second press on another label asks for both. A press on a pressed label turns it off.
- **NP11:** the filter box stands, with X79's nodes form. Typing writes the address at once. The read waits `FILTER_PAUSE` after the last keystroke: no request with the filter before it, and one after.
- **NP12:** the total line.
  - With no label pressed, "1 to 25 of 29,320", with no tail.
  - With two labels pressed, X171 in full: "1 to 25 of 25,431 · nodes with NostrEventTag or GraphChange".
  - With a filter, the filtered form with the tail.
- **NP13:** while a later read runs, the rows stay and the total line reads X77, "Reading rows 51 to 75…". "Previous" and "Next" carry `aria-disabled`.
- **NP14:** "Go to page" stands at 1,173 pages, and opening page 600 asks for offset 14,975. "Next" asks for the next offset.
- **NP15:** an answer whose `offset` names another page than the view's writes that page into the address with `replace`.
- **NP16:** the first read shows the skeleton under X85's nodes form.
- **NP17:** a first read that fails shows X43 with "the nodes of this graph", and "Try again" repeats the read.
- **NP18:** a later read that fails keeps the rows under the strip X35. Its "Try again" repeats that read.
- **NP19:** `total` 0 with no label pressed shows L17, filled with "this graph", in the card's place, with no total line and no label buttons.
- **NP20:** a filter that matches nothing shows X80 with "node", and "Clear the filter" clears it.
- **NP21:** one answer at a time. When two reads are out, and the older one answers last, its rows never show.
- **NP22:** a 401 or a 403 from either read goes to the gate.
- **NP23:** a pressed label whose count is 0 is dropped once the counts are in, and the address is written with `replace`.
- **NP24** (review round 1, Non-blocking 1; ADR Amendment 2): a failed read of a new filter keeps the total line of the answer on screen.
  - "rov" typed over every row, and its read fails: the line stays "1 to 25 of 29,320" (X72), not X74.
  - The filter cleared over three matches, and its read fails: the line stays "3 of 29,320 nodes" (X73), not "1 to 3 of 29,320".
- **NP25** (review round 1, Non-blocking 2; ADR Amendment 2): over an answer that matched nothing, a read on its way shows the foot with X77, "Reading rows 1 to 25…".
  - During the pause after a keystroke from "zzz" to "zz", the card does not read X80 for "zz". Once "zz" is read and matches nothing, X80 names it and the foot leaves.
  - After "Clear the filter", within the pause, the foot reads X77, not nothing.
  - While the read of "zz" is in flight, the foot reads X77. Typed back to "zzz" within the pause, the filter of the answer on screen, the card reads X80 for "zzz", not "Reading rows 1 to 0…" (review round 2).
  - When the read of "zz" fails, X80 under the strip names "zzz", the answer on screen's filter.

## Edge cases

- **An address that presses an unknown label.** NL5 drops it, and NP3 opens without it.
- **Every label pressed.** TapestryNode pressed with others gives every row, and the tail lists them all (NL12).
- **A filter of spaces.** It is a filter like any other, as in story 2. No test splits it from other text.
- **A label with no meaning in B27.** A label outside §6.1's twelve has no button. The Labels cell still shows it as a tag (NP8 holds one such label).
- **A slow list-labels.** The table reads and pages while the counts still read (NP9).

## Left to review

The owner settled one point at the Test Design gate. The story says "A person node's row shows no person's name", and the ADR showed a node's own name whatever its kind. The owner chose the story's rule, and ADR Amendment 1 records it. LN3 to LN7 test it through the seed's person-owner, who holds a name and shows only its worked-out name.

- **Whose name a placeholder takes.** The story says the name of "this instance's concept header that points at it". The ADR says any node that points to it through `REFERENCES`, the first by code point. The tests follow the ADR: placeholder-zebra reads "placeholder for Zebra", where Zebra is a peer's header. On the owner's instance only concept headers point to placeholders. Settled at the review gate on 2026-12-12: the owner kept the ADR's rule.
- **A person node's author is its own key.** `R.trust` and `R.NODE` read a `NostrUser`'s `pubkey` as its author. So from the owner's point of view, a person whose key has no trust drops out of the table, and `own` is false for every person but the owner. The seed scores the peer's key at 0.2 so its person node stays. The Explorer reads with `pov=everyone`, where nothing drops out.
- **The page suite below its first gate.** NP1 to NP23 each fail now at one gate: the page's files don't exist. None of their checks below that gate has run against a page. The fake and the stand-in router were checked on their own, from a scratch copy. A slip in a check below the gate would show at Implementation, and the Implementer brings it back to the Tester rather than changing the test.
- **The worked-out names on the owner's graph.** The seed holds one or two of each form. The review's read checks "json tag node of Rover" and a change entry's date on the owner's instance.
- **Twelve outside nodes.** The figure is the review's to confirm on the owner's instance (ADR Consequences).
- **The order of strings in Cypher against JavaScript.** Both compare by code point for the seed's names. A name outside the Basic Multilingual Plane could split them. No seed name holds one.

## Manual checks

The ADR leaves these out of the gate on purpose.

- **Decision 8's measure**, before Review, on the owner's yes before any setup. It times six calls and list-labels on a graph of the owner's size and on 100,000 nodes. One call over 2 s cold stops Implementation.
- **The browser run.** Both reads are answered by a fake, in Light and in Dark, at 1440 px and at 760 px. It covers:
  - R3-Nodes and R3-NodesLabels;
  - the tabs;
  - "Go to page" at 1,173 pages;
  - X77, the strip X35, and the label bars.
- **The check figures on the owner's instance**, read only, on the owner's yes, at review: 29,320 rows, 12 outside, 3 placeholders, 855 person nodes, and "1 to 25 of 25,431" with NostrEventTag and GraphChange.

## Test infrastructure

- Node's built-in runner, run per suite under the safe wrapper: stubbed `curl` and `docker` first on PATH, a dead-conf `BRAINSTORM_CONF_PATH`, `BRAINSTORM_BASE_URL` and `TAPESTRY_PORT` set to dead endpoints, and `TAPESTRY_CONTAINER` and `TAPESTRY_CONTAINER_PORT` unset. The local container is the owner's agent-memory instance, so no full `npm test` runs on this machine.
- No firmware install is needed. No live stack is read.
- Fixtures: `test/helpers/nodesTableGraph.js` (new), `test/helpers/cypherEngine.js` (`db.labels()`, `reduce` and equal lists), and story 3's stand-in router and fake.

## How to run

```
node test/operations/graph/list-nodes.test.js
node test/operations/graph/list-labels.test.js
node test/tapestry-explorer-nodes-lib.test.js
node test/tapestry-explorer-nodes.test.js
```

Each runs under the safe wrapper on this machine. CI runs them through `npm test`.

## Amendment 3 (2026-12-12): one read works through at most 50,000 nodes

The story went to staging in TapestryProtocol/tapestry#409. On staging's graph (3,883,481 TapestryNodes) the read did not answer, and #411 reverted it. ADR Amendment 3 adds a size gate, which the owner chose (PRD D60). The story gained the criterion "A graph too large to list at once (D60)". This section covers that criterion and the amendment's seams. Everything above still stands.

### Names this section fixes

- **`src/operations/catalog/graph/_storedCounts.js`** exports three things:
  - `BOUND`, which is `50000`.
  - `quoteLabel(label)`, which wraps a label in backticks and doubles any backtick inside it.
  - `storedCounts(read, labels)`, an async function that gives a `Map` from each asked label to its stored count, in the order asked, each label once. It sends `CALL db.labels() YIELD label RETURN label` once, then one ``MATCH (n:`<quoted>`) RETURN count(n) AS count`` for each asked label that db.labels lists. A label db.labels does not list counts 0 and gets no statement. `read(cypher, params)` is the read the operation already gets.
- **`list-nodes.js`** takes `BOUND`, `quoteLabel` and `storedCounts` from `./_storedCounts`, and writes no 50000 of its own.
- **`list-labels.js`** takes `BOUND` and `storedCounts` from `./_storedCounts`, under the same rule.
- **The list-nodes answer** gains three keys: `bound` (an integer), `held` (an integer) and `listed` (a boolean). `total` and `matched` may now be `null`, and the declared result says so.
- **The list-labels answer** gains `bound` (an integer) and `stored` (a boolean).
- **`src/lib/explorerNodes.js`** gains two functions:
  - `overOf(answer, asked, WORDS)` gives `null` unless `answer.listed === false`. Otherwise it gives `{ title, body }` from X244 when `asked.labels` is empty and from X245 when it is not. `{n}` is `held` and `{bound}` is `bound`, each written with `toLocaleString('en-US')`. `asked` is the view the answer was read for.
  - `labelOff(count, pressed, counted)` is the button's disabled rule. `count` is `'pending'`, `null` or a number. `counted` is `{ bound, stored }` from list-labels' answer, or `null`. It gives true when `count` is `'pending'`, when `count === 0`, when `count === null` and the button is not pressed, or when `counted.stored` is true, `count > counted.bound` and the button is not pressed. Otherwise it gives false.
- **`explorerWords.js`** gains `WORDS.X244` and `WORDS.X245`, each a title and a body, and `WORDS.X246`, one string. All three are verbatim from the words file's 5.16.

### The large seed

`seedNodes({ tapestryNodes })` in `test/helpers/nodesTableGraph.js` pads the seed until that many nodes carry TapestryNode. Each pad node is `{ labels: ['NostrUser', 'TapestryNode'], props: { pubkey: 'bulk-person-<i>', tapestryKey: 'bulk-<6-digit i>' } }`:

- No concept reaches it, so it has no name.
- Its key sorts after every seed key.
- It changes no NostrEventTag, GraphChange, ListItem or LegacyNode count.

`stored(state, label)` counts the nodes that carry a label, which is what Neo4j's count store holds. The seed's own TapestryNode count is 36.

Two sizes are used:
- **50,001** makes the graph large.
- **50,000** sits exactly at the bound, which is not large ("more than the bound").

The suites read the statements sent from the fake's log, as LN18 does. The bound has no test hook (Amendment 3, "Testing seams"). That's why the suite pads the graph rather than lowering the bound.

### Coverage

| Criterion | Tests | File | Level |
|---|---|---|---|
| 9. A graph too large to list at once (D60): X244 with no label pressed, X245 with labels pressed, X246 under the buttons, a button above 50,000 disabled unless pressed, a label within the bound listed, the read from that state | LN22 to LN28; LB7 to LB9; NL17 to NL19; NP26 to NP30 | list-nodes; list-labels; nodes lib; nodes page | operation; unit; page |
| The check figures on staging and production (X244 on both, NostrEventTag lists 3,354 on staging, NostrUser cannot be pressed) | the smoke test after the staging deploy | Manual checks | by hand |
| Decision 8 again: each call within 2 s cold on a staging-shaped graph of ~3.9M nodes | the measure | Manual checks | by hand |

### The tests by file

**`test/operations/graph/list-nodes.test.js`**

- **LN22.** `_storedCounts.js`:
  - `BOUND` is 50,000.
  - `quoteLabel` gives `` `NostrUser` ``, `` `Odd``Label` `` and `` `a b` ``.
  - Given a recording read, `storedCounts(read, ['TapestryNode', 'NoSuchLabel', 'Odd`Label', 'TapestryNode'])` gives the Map `TapestryNode → 3883481, NoSuchLabel → 0, Odd`Label → 2`. It sends `CALL db.labels()`, then the two count statements, in that order and nothing more.
- **LN23.** On the 50,001 graph, three reads each answer `listed: false`: no labels, TapestryNode, and NostrEventTag with TapestryNode.
  - Each has `held` equal to its stored counts summed, and `bound` 50,000.
  - `total` and `matched` are `null`, `offset` is 0, there are no rows, and `wordKey` is the small graph's.
  - Each validates against the declared result.
  - NoSuchLabel answers `listed: true`, `held` 0, `total` 0, `matched` 0.
  - The run's log holds only `CALL db.labels()`, the word header (`MATCH (h:TapestryNode {uuid: $word})`) and stored-count statements. That includes the counts of TapestryNode and NostrEventTag. No statement names NoSuchLabel.
- **LN24.** On the 50,001 graph, seven reads equal the small graph's answers in every key but the three new ones: `first-0`, `in-7`, `past-100`, `tags-rover`, `two-node`, `owner-listitem` and `keyless-label` (LegacyNode).
  - Each has `held` as the asked labels' stored counts summed, `listed: true` and `bound` 50,000, and validates.
  - NostrEventTag and GraphChange sorted by labels, Z to A, give the hand answer's 13 rows in its order.
  - NostrEventTag with NoSuchLabel holds NostrEventTag's count and lists its 8 rows.
  - NostrEventTag asked twice holds its count once, lists the same answer as asked once, and goes into the anchor once (added at review round 3).
- **LN25.** In that run's log:
  - No statement starts ``MATCH (n:TapestryNode) WHERE n.tapestryKey``.
  - The total and page statements of each listed read start ``MATCH (n:`A`|`B`) WHERE n:TapestryNode``, with the labels in the order asked. That covers NostrEventTag; NostrEventTag and GraphChange; and ListItem, at least two statements each. LegacyNode gets at least one: its total is 0, so no page statement follows.
  - No statement names NoSuchLabel.
- **LN26.** On the 50,000 graph, `first-0` and `two-node` answer `listed: true` and `held` 50,000, with the small graph's rows.
  - The log holds the stored count of TapestryNode and Decision 5's anchor, and no label anchor.
  - On the small graph, `all`, `two-labels`, `filter-nothing` and `owner-listitem` answer `bound` 50,000, `held` 36 and `listed: true`. Labels never change `held` on a graph that isn't large.
- **LN27.** The declared result:
  - `bound` and `held` are integers, `listed` is a boolean, and all three are required.
  - `total` and `matched` are integer or null.
  - The description names "50,000" and `listed`.
  - The catalog's §1 list-nodes row names 50,000.
- **LN28.** `list-nodes.js` takes `BOUND`, `quoteLabel` and `storedCounts` from `./_storedCounts`, and its code (comments stripped) holds no `50000` or `50_000`.

**`test/operations/graph/list-labels.test.js`**

- **LB7.** On the 50,001 graph, from everyone and from the owner, the answer is `{ pov, labels, bound, stored }` with `stored: true` and `bound` 50,000.
  - Each label a node carries comes with its stored count, A to Z without case. LegacyNode is among them, since keyless nodes count. Both points of view give the same list.
  - Each answer validates.
  - The log holds only `CALL db.labels()`, stored counts (one per label) and the owner's influence probe.
- **LB8.** On the 50,000 graph the answer has `stored: false`, `bound` 50,000 and Decision 6's counts. The 49,964 pad nodes are in NostrUser and TapestryNode, and LegacyNode is absent. The small graph answers `stored: false` and `bound` 50,000.
- **LB9.**
  - The declared result requires `bound` (an integer) and `stored` (a boolean).
  - The description names 50,000, `stored`, and "point of view".
  - `list-labels.js` takes `BOUND` and `storedCounts` from `./_storedCounts` and writes no 50000.
  - The catalog's §1 row names 50,000 and `` `stored` ``.

**`test/tapestry-explorer-nodes-lib.test.js`**

- **NL17.** `WORDS.X244`, `WORDS.X245` and `WORDS.X246` are verbatim from the words file.
- **NL18.** `overOf` gives `null` for no answer, for `listed: true`, and for an answer with no `listed` key.
  - With `listed: false` it gives X244 for a view with no label, and X245 for one or two labels. The figures are 3,883,481, 3,138,805 and 70,000, and one case has a `bound` of 40,000, so `{bound}` comes from the answer.
  - A probe WORDS shows that the words come from the WORDS argument.
- **NL19.** `labelOff` has thirteen cases. Among them: `'pending'`, 0, `null` pressed and not, a large count with counts that are not stored, stored above the bound pressed and not, at the bound (on), one past it (off), below it, and a number with no counts kept.

**`test/tapestry-explorer-nodes.test.js`**

The fake server's `nodesAnswer` and `emptyNodes` now carry `bound: 50000`, `held` and `listed: true`, and `labelsAnswer` carries `bound: 50000, stored: false`, as a graph within the bound answers. `largeNodes(c)` and `largeLabels(c)` serve a large graph with staging's stored counts from Amendment 3's table. A label outside the twelve stands among them.

- **NP26.** With no label pressed, the page holds, in order: CP2, then the twelve buttons with their stored counts, then X246, then X244 filled with 3,883,481 and 50,000.
  - Under X244 there are no rows, no filter box, no total line and no pager.
  - There is no failure, no X85, and nothing goes to the gate.
  - On the small graph neither X246 nor X244 shows, and the rows do.
- **NP27.**
  - Only TapestryNode, NostrUser and Set are disabled, in section 6.1's order, and none is pressed.
  - No disabled button holds an `onClick`, so none can ask for a read. Review round 3 put this in place of a press that ran only on an enabled button.
  - At `?label=NostrUser`, NostrUser is pressed and enabled, and the card reads X245 with 3,138,805.
  - Releasing it asks for every node, drops the label from the address, and reads X244.
- **NP28.** A press on NostrEventTag asks for it at page 1.
  - 25 rows show, with the total line "1 to 25 of 3,354 · nodes with NostrEventTag", the filter box and "Next".
  - X244 leaves and X246 stays.
- **NP29.** From X244, a held read of NostrEventTag shows X85 and not X244.
  - When it fails with a 500, X43's panel with "Try again" shows, not the strip X35.
  - "Try again" repeats the read, and its rows show.
- **NP30.** At `?label=NostrEventTag&label=GraphChange`, with counts of 40,000 and 30,000, the read asks for both.
  - The card reads X245 with 70,000. Both buttons are pressed and enabled, and there are no rows and no total line.
  - Releasing GraphChange asks for NostrEventTag alone, and lists it.

### Changes to existing tests

- **LN3 and LN17.** `ANSWER_KEYS` gains `bound`, `held` and `listed`. LN3's message names them.
- **LB2.** The key set is `bound, labels, pov, stored`.
- **NP1 to NP25.** The fake's answers carry the new keys, as listed above. No assertion changed.

### Edge cases

- **A graph of exactly 50,000 TapestryNodes is not large.** Covered by LN26 and LB8.
- **A count at the bound is listable, and one past it is not.** Covered by NL19, at the bound and one past it.
- **An asked label db.labels does not list.** It holds 0, gets no statement, and never goes into statement text: LN22, LN23 and LN25.
- **A label asked twice is counted once.** Covered by LN22.
- **Two labels within the bound alone can hold more than it together.** Covered by NP30, and by LN23's `tags-every`.
- **A pressed button above the bound stays enabled, so it can be released.** Covered by NL19 and NP27.
- **A backtick in a label.** Covered by LN22's `quoteLabel`. db.labels' check keeps an unknown label out of statement text.

### How to run

These are the same four commands as above, under the safe wrapper on this machine. With the padded graphs, `list-nodes` takes about 14 s here and `list-labels` about 3 s.

## Verification

The new tests fail with the current code, each because the feature is missing. Confirmed on 2026-12-11 on branch `A11.14-the-nodes-table`, on top of `f2db6f88b` (the ADR), before the Test Design commit. Every suite ran alone under the safe wrapper, and no run reached the stubbed `curl` or `docker`.

| Suite | Result | Why the failures fail |
|---|---|---|
| `list-nodes` | 0 passed, 21 failed | 18 because `list-nodes.js` does not exist; LN5 because `WORDS.W7` is missing; LN19 because `r1.js` exports no `PLACEHOLDER`; LN20 because `reads.js`'s C1 doesn't name list-nodes or Amendment 7 |
| `list-labels` | 0 passed, 6 failed | `list-labels.js` does not exist |
| `tapestry-explorer-nodes-lib` | 0 passed, 17 failed | NA1: no `NODES_PATH`; NL1 and NL2: no new words, `MONTHS` or fills; NL3, NL4 and NL8 to NL16: `explorerNodes.js` does not exist; NL5 to NL7: `readView` gives no `labels` and `viewParams` writes no `label` |
| `tapestry-explorer-nodes` | 0 passed, 23 failed | `NodesPage.jsx`, `NodesTable.jsx`, `GraphTabs.jsx` and `explorerNodes.js` do not exist |
| `tapestry-explorer-lib` | 7 passed, 1 failed | W1: WORDS has no X168 to B27 |
| `tapestry-explorer-page` | 36 passed, 1 failed | P12: the tabs are not under the title |
| `tapestry-explorer-wiring` | 9 passed, 2 failed | S2: no `@tapestry/explorerNodes` alias; S4: no Explorer file names `list-nodes` or `list-labels` |
| `cypher-engine` | 13 passed, 0 failed | none |
| `tapestry-explorer-table`, `-table-lib`, `-concept`, `-concept-lib` | 20, 25, 24 and 24 passed, 0 failed | none |
| `check-brain`, `list-concepts` | 66 and 20 passed, 0 failed | none |

The Tester also ran 19 more suites that use the engine after the engine change, with 0 failed, among them `graph-fake`, `adopt`, `delete-concept`, `seed-firmware` and `installed-firmware`. Every `test/*.test.js` file is registered, and the registry names no missing file.

**Review round 1 (2026-12-12).** NL8's `filter` cases, NP24 and NP25 were added after review round 1, on top of `385fc6717`. Against that code `tapestry-explorer-nodes-lib` gave 16 passed and 1 failed (NL8: `pagedOf` gives no `filter`), and `tapestry-explorer-nodes` 23 passed and 2 failed (NP24: the line under X35 reads "1 to 25 of 29,320 that match, of 29,320"; NP25: the card reads X80 for "zz" during the pause). Review round 2 added NP25's case of a read in flight and the filter typed back. Against `701af08a7` it failed: the foot read "Reading rows 1 to 0…".

Each run's full output is in the session's scratchpad, and is copied to the main checkout's `tmp/tapestry-explorer-nodes/test-design/` before the worktree goes.

**Amendment 3 (2026-12-12).** The tests above were added on branch `A11.14-nodes-table-bounded`, on top of `f6022efbd`: #409's code restored and Amendment 3's ADR, PRD and words. Against that code:

| Suite | Result | Why the failures fail |
|---|---|---|
| `list-nodes` | 19 passed, 9 failed | LN3, LN17 and LN23 because the answer has no `bound`, `held` or `listed`; LN22 and LN28 because `_storedCounts.js` does not exist; LN24 and LN26 because `held` and `listed` are undefined; LN25 because the read starts from every TapestryNode; LN27 because the declared result has no `bound`, `held` or `listed` |
| `list-labels` | 5 passed, 4 failed | LB2 and LB7 because the answer is `{ pov, labels }`; LB8 because `stored` and `bound` are undefined; LB9 because the declared result requires only `pov` and `labels` |
| `tapestry-explorer-nodes-lib` | 17 passed, 3 failed | NL17: WORDS has no X244, X245 or X246; NL18 and NL19: `explorerNodes.js` exports no `overOf` or `labelOff` |
| `tapestry-explorer-nodes` | 25 passed, 5 failed | NP26, NP29 and NP30: the page never shows X244 or X245; NP27: no button is disabled above the bound; NP28: X246 does not show |
| `tapestry-explorer-lib`, `-page`, `-wiring`, `-table`, `-table-lib`, `-concept`, `-concept-lib` | 8, 37, 11, 20, 25, 28 and 24 passed, 0 failed | none |

**Kick-back during Implementation (2026-12-12).** Two tests were wrong, not the code, and went back to the Tester:
- **LN23** asked for NostrUser to be past the bound. The padded graph holds 49,968 person nodes, which is within it, so the read rightly lists them. The case is dropped; TapestryNode alone still covers one label past the bound.
- **LN25** asked for two LegacyNode statements. LegacyNode holds only keyless nodes, so its total is 0 and Decision 5 sends no page statement. The test now asks for the total's alone.

