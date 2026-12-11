# Test Plan: Story 5 of tapestry-explorer-read: One word: each validation node's mark and its reason

**Story:** `engineering-team/stories/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0005-one-word-validation-nodes-marks-and-reasons.md`
**Date:** 2026-12-11

Every suite here is stack-free, as stories 3 and 4's are. The operations run through `test/helpers/operationsHarness.js` over a hand-built graph, with a Tapestry LMDB store of their own under the child's run folder (`graphOpsSuite.js`'s `childEnv`, `TAPESTRY_LMDB_PATH`). The pure modules run under node. The page renders through `test/helpers/jsxRender.js` with story 3's stand-in router, and a fake answers every request. No test reads a live graph, sends a request off the machine, or writes into the repository. No figure from the owner's instance is pinned: the fixtures copy the shapes of the story's check figures, and the review confirms the figures there.

## Names this plan fixes

The ADR names the modules and sketches their functions. A test needs exact names and shapes, so this plan fixes the ones below. The Implementer builds to them.

### The three reads (ADR Decisions 2 to 4)

**Each read.** `graph list-validation-nodes`, `graph check-node` and `graph list-node-concepts`, each `kind: 'read'`, `access: 'owner-and-admins'`, a GET route at `/api/tapestry/graph/<name>`. Each takes `node` (required, `KEY_PATTERN`) and `pov` (`R.POV_INPUT`), and no other input. No paging. Refusals: `missing-input` (400) naming `node`, `invalid-input` (400) for a `node` that is no tapestryKey, `unknown-input` (400), `unknown-node` (404) for a key that names no node or names a change entry, `unknown-pov`, and 401 and 403 from the route. The command is `tapestry graph <name>` with `--node` and `--pov`. Each read sends only read statements and signs nothing. Its file holds no 64-character hex.

**`graph list-validation-nodes`.** The answer is `{ node, pov, concepts, validationNodes }`, in that key set.

- `node` is `R.NODE`: `{ address, author, name, own, tapestryKey }`.
- `concepts` is a list of `{ tapestryKey, name }`, in B11's order (Decision 1). `name` is the header's tapestryValue, else its name, else null.
- `validationNodes` is a list of `{ tapestryKey, name, concept }`, `concept` the header's tapestryKey. One row for each keyed node labelled `JSONSchema` that points to one of those headers through `IS_THE_JSON_SCHEMA_FOR`. By its concept's place in `concepts`, then by name (A to Z without case, then as written, a node with no name last), then by tapestryKey.
- A node no concept reaches answers `concepts: []` and `validationNodes: []`.

**`graph check-node`.** The answer is `{ node, pov, built, builtAt, json, checks }`.

- `node` is the key asked.
- `built` is a boolean: whether the node carries `tapestryJsonUpdatedAt`. `builtAt` is an ISO 8601 string or null. A number above 10^12 reads as milliseconds, any other positive number as seconds. A value that is no positive number gives `builtAt: null` with `built: true`.
- `json` is `'held'`, `'missing'` (no entry, or an entry with no data) or `'unreadable'` (data that is no object, or an entry the store can't decode). An entry the store can't decode is that node's alone: its checks read by D59's rules like any other unreadable entry. A store that can't open still fails the read (ADR Decision 3; review round 1, Non-blocking 3).
- `checks`: one for each JSON Schema node that `list-validation-nodes` would list, by concept name, then schema name, then schema tapestryKey. Each is `{ schema, concept, outcome, cause, problem, findings }`:
  - `schema` is `{ tapestryKey, name }`; `concept` is `{ tapestryKey, name, key }`, `key` the header's `oKey` (`_concepts.js`'s `headersByKey`), or null;
  - `outcome` is `'passes'`, `'fails'` or `'unchecked'`;
  - `cause` is `'schema'`, `'no-json'`, `'unreadable-json'` or null, by D59's rules in order: the schema first, then the store's entry, then the check;
  - `problem` is a string for `cause: 'schema'` (`_schemas.js`'s words), else null;
  - `findings` is a list, empty unless the check ran and failed. A finding is `{ keyword, path, schemaPath, params, words }`, with `holds` added for `const`, `enum` and `contains`, and `wants` added for `contains`. `path` is the instance path as dots, `''` at the top. `words` is `_schemas.js`'s `problemOf` sentence. `holds` is the value at the instance path. `wants` is the `const` of the `contains` subschema, found by the finding's schema path, or null.
- Nothing is set aside: word's list of word types, graphContext, `cameFrom` and `installed` are judged like any other part.

**`graph list-node-concepts`.** The answer is `{ node, pov, concepts, wordTypes }`.

- `node` is the key asked.
- `concepts` is a list of `{ tapestryKey, name, key, sets }`, by name, then tapestryKey. `sets` is a list of `{ tapestryKey, name }`: each set of that concept's class thread that holds the node directly, the concept's own superset first, then by name, as `list-elements` orders an element's sets. A set keyed `{}` or with no key reads a null `tapestryKey`.
- `wordTypes` is the Tapestry JSON's `word.wordTypes`: a list as stored, a string as a list of one, else null. An entry the store can't decode gives null, and the concepts as before (review round 1, Non-blocking 3).

**`graph list-concept-relationships`** (Decision 6). Each end gains `element`, a boolean, required: whether the class thread's rows reach that node as an element the point of view keeps.

### The shared server parts (Decisions 1 and 3)

- `_conceptParts.js` exports `conceptOrder(keys, graph)`: pure, over `placementGraph`'s shape. It returns the keys in B11's order: chain heads by name, each chain most specific first, a concept placed once, a concept no chain places last. Loops end.
- `_walk.js` exports `setsByElement`, moved from `list-elements.js` unchanged. `list-elements.js` takes it from there.
- `_schemas.js` exports `readSchema(value, label)` → `{ schema }` or `{ problem }`, and `validatorOf(schema, { detail })`. With `detail: true` each error also carries `instancePath` and `params`. Without it each error stays `{ keyword, schemaPath }`.

### The pure module `src/lib/explorerWord.js` (Decision 5)

CommonJS with no requires, behind `@tapestry/explorerWord` (`ui/vite.config.js`, alias and `build.commonjsOptions.include`, as ADR 0005's Amendment 1 corrects). It returns ids and fills, never markup.

- `markOf(check)` → `'passes'`, `'fails'` or `'unchecked'` from `check.outcome`; null for anything else.
- `reasonsOf(check, answer, WORDS)` → a list of reasons `{ id, form, fills, mono, details }`. `id` is the words file's id. `form` is the index into a list value of WORDS (RS6 and RS7: 0 or 1), else 0. `fills` maps each slot to its text. `mono` lists the slots shown in mono, in no order: `path` for RS2 and RS6, `name` for RS3, and each value slot whose value is a list or an object, as JSON: RS6's `{value}` and `{what it holds}` (ADR Decision 5, "a list or an object as JSON in mono"; Amendment 1; review round 1, Blocking 1). A string, a number, true, false or null stays plain. RS6's `{items}` and an enum's `{value}` are words that join values, not one JSON value, and stay plain. `details` is the finding's `words` for RS8, else null. `answer` is the whole `check-node` answer, for `builtAt` and RS7's second form.
- `lineOf(reason)` → the reason's line id: `'RL1'` for RS4 and RS5, `'RL4'` for RS10, `'RL5'` for RS11, `'RL6'` for RS2, RS3, RS6, RS7 and RS8, null for RS1.
- `linesOf(reasons)` → a list as long as `reasons`: each reason's line id where it shows, null elsewhere. A line shared by several reasons of one row shows once, under the last of them.
- `sentenceOf(reason, WORDS)` → parts `[{ text, bold, mono }]`: the template's `**` marks give bold, each slot in `reason.mono` is a part of its own with `mono: true`.
- `valueText(v)` → a string in curly quotes, “word”; a number, true, false or null as JSON; a list or an object as JSON.
- `listText(values)` → each value's `valueText`, joined by ", " with " and " before the last.
- `joinNames(names)` → the names as written, joined the same way.
- `oneOfText(values, WORDS)` → "one of " and the values' `valueText`, with " or " before the last. Past five values: the first five joined by ", ", then " " and X82 filled with how many more. (The words gap the ADR names.)
- `kindText(constant)` → the constant in lower-case words, a capital starting a new word: "validationTool" → "validation tool".
- `dateText(iso)` → "16 Nov 2026", in UTC.
- `kindLine(concepts)` → `{ id: 'K5', fills: { concept } }` for one concept, `{ id: 'K6', fills: { n } }` for several, null for none.
- `seenFrom(concepts, from)` → `from` when it is a concept's tapestryKey, else the first concept's, else null.
- `orderChecks(validationNodes, checks)` → a list as long as `validationNodes`: for each row, the check whose `schema.tapestryKey` equals the row's `tapestryKey` and whose `concept.tapestryKey` equals the row's `concept`, else null. One JSON Schema node under two concepts is two rows, each with its own concept's check (review round 1, Non-blocking 2).
- `titleFail(rows, seen, answer, WORDS)` → for `rows` from `orderChecks` paired with their nodes as `[{ node, check }]`: the first row of concept `seen` whose check reads fails, as `{ row, reason, line }` with its first reason and that reason's line; else null.
- `typesNote(wordTypes, keys)` → null, or `{ id: 'X137', form, fills }`: form 1 with `{ name }` for one word type that equals no key, form 0 with `{ names }` (`joinNames`) for several, in stored order, each once.
- `wordOutcome(status, body)` → `'refused'` for 401 and 403; `'not-found'` only for a 404 with the code `unknown-node`, or a 400 `invalid-input` whose `input` is `node`, as story 3's `pageOutcome` reads them; `'word'` for a 200 whose `data.concepts` has a row, `'not-word'` for a 200 with none; `'failed'` otherwise, a 404 with no code or another code and a 400 naming another input among them (review round 1, Non-blocking 1).

**The reason rules** (`reasonsOf`), in order:

1. `cause: 'schema'` → RS11. `cause: 'unreadable-json'` → RS10. `cause: 'no-json'` → RS5 with `{ date: dateText(answer.builtAt) }` when `builtAt` holds one, else RS4.
2. `outcome: 'passes'` → RS1.
3. `outcome: 'fails'`, one reason for each finding, in the check's order:
   - `if` is dropped;
   - a finding whose `schemaPath` starts with a `contains` finding's `schemaPath` and "/" folds into that finding;
   - `required` with `path ''` → RS3, `{ name }` the missing name; `required` inside a section → RS2, `{ path }` the path, a dot and the missing name;
   - `const` → RS6 form 1 when `holds` is a list with items, `{ path, value, items }`; else form 0, `{ path, value, 'what it holds' }`. `enum` → RS6 form 0, `{value}` from `oneOfText`;
   - `contains` with `path 'word.wordTypes'` and a `wants` → RS7: form 1 when a concept of the answer has `key` equal to `wants` and every check of that concept passes, `{ concept, constant, 'what they hold' }`, `{concept}` this check's concept name; else form 0, `{ kind: kindText(wants) }`;
   - anything else, and a `contains` RS7 cannot fill → RS8, `details` the finding's `words`.
4. A fails left with no reason gives RS8.

### The words (Decision 8)

- WORDS gains, each verbatim from its row: K5 and K6 (the kind line, a string), T2 (a string), X36, X39, X83, X99, X131, X133, X134, X135, X136, L19, RS1 to RS5, RS8, RS10, RS11, RL1, RL4, RL5 and RL6 (strings), and X104, X130, X137, RS6 and RS7 (lists, in the words file's order).
- RS9, RL2 and RL3 stay out of WORDS.
- FILLS gains `thisWord: 'this word'` and `wordConcepts: 'the concepts this word belongs to'`.

### The address (Decision 6)

- `explorerAddress.js` exports `NODE_PATH` (`'/explorer/node'`) and `nodePath(key, from)`: `/explorer/node/{key}`, then `?from={from}` when `from` is a nonempty string.
- `explorerRoutes.jsx` holds `node/:key` with `WordPage`.

### The page (Decision 7)

- Files: `WordPage.jsx`, `ValidationNodes.jsx`, `WordConcepts.jsx`, `Mark.jsx` and `SquareTag.jsx`, under `ui/src/pages/explorer/`.
- Each read sends `node` then `pov=everyone`, through `readAll.js`'s `readAnswer` or `readPage`.
- A mark is an element with the class `explorer-mark` and one of `explorer-mark-passes`, `explorer-mark-fails` or `explorer-mark-unchecked`, holding an `svg` with `aria-hidden="true"` and the mark's word as text. The words are "Passes", "Fails" and "Could not be checked" (the words file's §4.2 names).
- A square tag is an element with the class `explorer-square-tag`, its text in mono.

## The seed

`test/helpers/wordGraph.js` (new) builds the graph for `test/helpers/graphFake.js`, with the class thread's types as firmware names them, and the store's entries for the child to put. Each case and its hand answer stands in `seed.expected`.

- **word.** Word's superset holds the set "word kinds", which holds the supersets of animal, concept header, relationship and tapestry. Its JSON Schema is the old install's: `word.wordTypes`' items must be one of 47 listed types, and 47 "if, then" pairs say: if the word types contain X, `word.wordTypes` must be const X.
- **spot.** Irish setter under dog under animal under word. Spot is directly in irish setter's superset. Its Tapestry JSON passes animal's, dog's and word's, and fails irish setter's on a missing field.
- **rover.** Dog has two supersets. Its first holds Rover and sits under nothing, so Rover is an element of dog alone, as on the owner's instance. Its second carries Spot's chain. Rover's Tapestry JSON passes dog's and holds the word types word, dog and goldenRetriever.
- **dog header.** Dog's own header, directly in concept header's superset, so an element of concept header and word. Its word types are word and conceptHeader. It passes concept header's and fails word's on two pairs, conceptHeader's then word's, each a `const` finding holding the list.
- **built gone.** "tapestry protocol": graph under tapestry under word, directly in graph's superset, with a build date in seconds and no store entry. Beside it: the date in milliseconds, as a string and as 0; **never built**, with no date; and **hollow**, with a date and an entry whose data is null.
- **record.** A relationship, directly in relationship's superset. Its Tapestry JSON has no section relationship, and the word types [word].
- **newcomer.** Directly in word's superset, with the word types [irishSetter], which word's list lacks: an `enum` finding that `judge().check` sets aside for word and `check-node` judges.
- **twin.** Concept pair has two JSON Schema nodes, A and B. A requires pair; B requires pair and graphContext. Twin's Tapestry JSON has pair and no graphContext.
- **broken held, broken bare.** Each an element of three concepts whose JSON Schema can't be used: no json tag, a json tag that is no JSON, a schema that does not compile. Broken held has a Tapestry JSON; broken bare has none and no date.
- **garbled.** Directly in dog's first superset; its store entry's data is a string.
- **checker.** Validation tool's JSON Schema asks `word.wordTypes` to contain "validationTool"; Checker's word types are word and tool.
- **mutt.** Kennel's JSON Schema allows `kennel.breed` one of 47 breeds; Mutt's is "poodle".
- **relic.** Closed form's JSON Schema takes word, closedForm and graphContext and nothing else at the top. Relic's Tapestry JSON holds `cameFrom`, and the node carries `cameFrom` too.
- **squeaky.** Toy's superset holds the sets balls, chew toys, loose toys (keyed `{}`) and spare toys (no key), and Squeaky is directly in all five. Its word types hold a number: ['word', 'toy', 7].
- **chicken.** Hen's and egg's supersets each hold the other: a loop. Chicken is directly in hen's superset. Its word types are the string "hen".
- **plain.** An element of box and crate. Box has a JSON Schema node, a node pointing to box's header through `IS_THE_JSON_SCHEMA_FOR` with no `JSONSchema` label, and a `JSONSchema` node keyed `{}`. Crate has no JSON Schema node, and its header's tapestryValue differs from its name.
- **outside.** A set no concept reaches, a keyed tag node, and a keyed change entry.
- **spoiled** (review round 1). `seed.spoil(dir, ids)` puts over each named node's entry bytes the store can't decode: `UNDECODABLE`, the start of a MessagePack array of five with none of its items, through a handle on the same path with the store's own options and the encoding `binary`. The store's get of it throws "Unexpected end of MessagePack data" (lmdb 3.5.2, msgpackr 1.11.9). CK20 spoils Rover and broken held; NC10 spoils Rover. Each suite checks first that the store's own get throws for the spoiled key.

The hand answers were checked apart, from scratch scripts outside the repository: ajv agrees with all 43 hand-worked checks, and `list-elements` through the harness agrees with every concept, set order and store entry.

## The earlier stories' suites

- `test/tapestry-explorer-lib.test.js`: W1 and W2 hold every new id to its row, as before. No change.
- `test/operations/graph/list-concept-relationships.test.js`: RL21 is new (each end's `element`). RL12's shape check gains `element`.
- `test/operations/graph/list-elements.test.js` and the suites of `list-misfits` and `describe-concept`: unchanged; they guard the move of `setsByElement`.
- `test/operations/graph/element-schemas.test.js`: SC7's list of exports gains `readSchema`.
- `test/operations/graph/loops-sweep.test.js`: `READERS` gains `src/operations/catalog/graph/_word.js` with its count of paths and the three reads; `_conceptParts.js`'s ops gain `graph list-validation-nodes`; SW32 is new.
- `test/operations/catalog-counts.test.js`: the three reads join the operations it guards. Its CC4 keeps numbers out of the suite, so the docs' counts (84 operations, Graph reads 20) are the Implementer's to write, not pinned here.
- `test/tapestry-explorer-concept.test.js`: CG25 to CG28 are new, for the links in. The fake gains each element's and each end's keys, and each end's `element`. CG12, CG19 and CG20 asked that every name in their tables stay plain text "until queue story 4", which is this story. They now ask it only of what stays plain: CG12 of the set names, CG19 of every role but the concept header, CG20 of the types and "Listed by". They pass now and after.
- `test/tapestry-explorer-wiring.test.js`: S4's addresses add the three reads'.

## Coverage map

| Criterion | Tests | File | Level |
|---|---|---|---|
| Opening a word: the links in, the head (K5, K6, title, T2), the address with the key and the concept seen from, B11's first concept with no route, an address that names another concept | WA1 to WA3; WL13, WL14; WP1 to WP4; CG25 to CG28; VN2, VN3 | address; word-lib; word; concept; `list-validation-nodes.test.js` | unit; page; operation |
| "Validation nodes": X130, one row for each JSON Schema node with a validation thread, B11's order, the name a link, the concept semibold, the mark's shape, X131, RS1 | VN2 to VN5; WP5, WP6; WL1 | `list-validation-nodes.test.js`; word; word-lib | operation; page; unit |
| How a mark is worked out: D59's four rules in order, the store alone, nothing set aside, worked out on each open | CK2 to CK9; WL2 to WL4; WP7 | `check-node.test.js`; word-lib; word | operation; unit; page |
| Reasons by rule: RS2, RS3, RS6 (two forms), RS7 (two forms, folding), RS8 with "Show details", "then" never alone, RL6 once under the last | CK10 to CK13; WL5 to WL11; WP8 | `check-node.test.js`; word-lib; word | operation; unit; page |
| A fail under the title | WL12; WP9 | word-lib; word | unit; page |
| "Which concepts it belongs to": X134, X135 with the direct sets, L19, X136 with square tags or X83, X137's two forms | NC2 to NC5; WL15; WP10 | `list-node-concepts.test.js`; word-lib; word | operation; unit; page |
| Designed states: X85 and X43 for the page, X104, X36 with "Try again" alone, X133, the card's bars and X43, X49 and X50 | WP11 to WP15 | word | page |
| Designed states in Light and in Dark | the browser run | Manual checks | by hand |

### The ADR's seams with no criterion of their own

| Seam | Tests |
|---|---|
| Decisions 2 to 4: listing, refusals, shapes, the command, read only, the catalog | VN1, VN6 to VN9; CK1, CK14 to CK17; NC1, NC6 to NC9 |
| Decision 1: `conceptOrder` over chains, several heads and loops | VN10, VN11 |
| Decision 1: `setsByElement` moved to `_walk.js` | NC5 |
| Decision 2: two JSON Schema nodes are two rows | VN4; CK6 |
| Decision 3: `readSchema`, `validatorOf` with and without `detail` | CK18, CK19 |
| Decision 3: the build date's units and an unreadable one | CK8 |
| Decision 3: an entry the store can't decode reads unreadable; a store that can't open fails the read | CK20; NC10 |
| Amendment 1: a store fault once the store has opened fails the read | CK21 |
| Decision 5: a value slot holding a list or an object in mono | WL6, WL24 |
| Decisions 2 and 5: one JSON Schema node under two concepts, each row its own check | WL23 |
| Decision 5: not found only as `pageOutcome` reads it | WL22 |
| Decision 5: the fills (`valueText`, `listText`, `oneOfText`, `kindText`, `dateText`) | WL16 to WL19 |
| Decision 6: `element` on each end of the Relationships read | RL21 |
| Decision 7: a node no concept reaches; a row with no check (X39) | WP3, WP16 |
| Decision 8: the words and FILLS | WL20, WL21 |
| Decision 9: the seven cases | CK6, CK8, CK12, CK13; WL7, WL19; WP3; NC4 |
| The loops sweep: the three reads over loops, inside their time | SW24, SW32 |

## The tests by file

### `test/operations/graph/list-validation-nodes.test.js` (VN)

- VN1: listed for an admin as a GET read for the owner and admins, with `node` and `pov` and its refusals; `/docs` lists it.
- VN2: spot's concepts read irish setter, dog, animal, word, with the four JSON Schema nodes in that order; rover's read dog alone.
- VN3: dog header's concepts read concept header, then word.
- VN4: two schemas: two rows under the one concept, by name.
- VN5: a JSON Schema node with no `JSONSchema` label, or keyed `{}`, is no row; a concept with no JSON Schema node is a concept with no row.
- VN6: the answer's shape: `{ node, pov, concepts, validationNodes }`, `node` R.NODE, rows as fixed.
- VN7: refusals, and every answer validates against the declared result. A change entry's key is `unknown-node`.
- VN8: a node no concept reaches (a set outside, a tag node) answers no concept and no row.
- VN9: it only reads; the command prints the route's body; no 64-character hex; the catalog row.
- VN10: `conceptOrder` over a hand graph: one chain; two chains by the names of their heads, a shared concept placed once; a head with nothing above.
- VN11: `conceptOrder` over a loop: each concept once, by name, and it returns.

### `test/operations/graph/check-node.test.js` (CK)

- CK1: listed, with `node` and `pov` and its refusals.
- CK2: rover passes dog: outcome `passes`, cause null, no findings; `json` `held`, `built` true, `builtAt` an ISO string.
- CK3: spot: three pass and irish setter's fails with a `required` finding.
- CK4: built gone: every check fails, cause `no-json`, `builtAt` the node's date; never built: `built` false, `builtAt` null.
- CK5: broken schemas: each `unchecked`, cause `schema`, a `problem` string, on a word with a Tapestry JSON and on one with none.
- CK6: two schemas: two checks, each its own outcome.
- CK7: unreadable: `json` `unreadable`, outcome `unchecked`, cause `unreadable-json`.
- CK8: build dates: seconds and milliseconds give the same ISO day; a string gives `built: true`, `builtAt: null`.
- CK9: nothing set aside: newcomer fails word's old list, which `judge().check` sets aside; dog header fails word's pairs; twin fails B on graphContext; relic fails on `cameFrom`.
- CK10: dog header's findings: `if` findings and two `const` findings at `word.wordTypes`, each with `holds` the list and `params.allowedValue`.
- CK11: contains: the `contains` finding carries `wants` "validationTool" and `holds` the list, and the item findings stand before it, as ajv gives them, with schema paths under it.
- CK12: long enum: an `enum` finding with `params.allowedValues` of 47 and `holds`.
- CK13: record sections: an `additionalProperties` finding naming `cameFrom`, with `words` the product's sentence.
- CK14: the answer's shape, each check and each finding as fixed, and the order of checks.
- CK15: refusals, and every answer validates against the declared result.
- CK16: it only reads, store included: the store's entries are the same after the calls.
- CK17: the command prints the route's body; no 64-character hex; the catalog row.
- CK18: `readSchema` gives `schemaOf`'s schema for an inline json tag, and `{ problem }` for no JSON; `schemaOf` answers as before.
- CK19: `validatorOf` without `detail` gives errors of `{ keyword, schemaPath }` alone; with it, each error adds `instancePath` and `params`.
- CK20 (review round 1, Non-blocking 3): Rover's and broken held's entries can't be decoded: each answers 200, `json` `unreadable`; Rover's check of dog's JSON Schema reads `unchecked`, cause `unreadable-json`; broken held's three unusable schemas still read cause `schema` (rule 1 first); Spot beside them reads its hand answer. Guards: the store's own get throws for the spoiled keys, and a store that can't open (its path under a file) fails the read.
- CK21 (review round 2, Non-blocking 1): `_word.js`'s `storedJsonOf` in a child, the store module's `get` and `getDb` stubbed. An entry whose raw bytes read (`getBinary`) but won't decode gives `{ problem }`, not missing. A store whose raw read throws too, an LMDB fault once it has opened, throws that error. A store that can't open throws.

### `test/operations/graph/list-node-concepts.test.js` (NC)

- NC1: listed, with `node` and `pov` and its refusals.
- NC2: rover: dog, key "dog", sets [dog's superset]; word types word, dog, goldenRetriever.
- NC3: dog header: concept header and word, by name, each with its key; word types word, conceptHeader.
- NC4: word types: none with no Tapestry JSON, none when unreadable, a string as a list of one, a list as stored.
- NC5: sets: the superset first, then two sets by name; `list-elements` with `sets` gives the same list for that concept; `_walk.js` exports `setsByElement` and `list-elements.js` takes it from there.
- NC6: the answer's shape.
- NC7: refusals, and every answer validates.
- NC8: a node no concept reaches: no concepts.
- NC9: it only reads; the command; no 64-character hex; the catalog row.
- NC10 (review round 1, Non-blocking 3): Rover's entry can't be decoded: it answers 200 with dog and its sets, and `wordTypes` null; Spot beside it reads its hand answer. Guard: the store's own get throws for Rover's key.

### `test/operations/graph/list-concept-relationships.test.js` (RL21)

- RL21: each end carries `element`: true for each element the class thread reaches and the point of view keeps, false for the header, supersets, sets and every listed end that is no element.

### `test/operations/graph/loops-sweep.test.js` (SW24 changed, SW32 new)

- SW24: `READERS` lists `_word.js` with its count of paths and the three reads, and `_conceptParts.js` adds `graph list-validation-nodes`.
- SW32: the three reads of a word on a loop answer inside their time, each concept once.

### `test/tapestry-explorer-word-lib.test.js` (WL, WA)

- WA1 to WA3: `NODE_PATH`; `nodePath` with and without `from`; the route `node/:key` stands in `explorerRoutes.jsx`.
- WL1: `markOf`.
- WL2 to WL4: D59's causes: RS11, RS10, RS4, RS5 with `dateText`; rule 1 before rule 2.
- WL5: RS2 and RS3, with `mono`.
- WL6: RS6's two forms; `oneOfText` for an enum. Changed in review round 1: an empty list and an enum against a list give `{what it holds}` in mono.
- WL7: RS7's first form with `kindText`; item findings folded; RS7's second form when the constant's concept passes, and the first when it fails or is no concept of the word.
- WL8: `if` never shows; a fails left with no reason gives RS8.
- WL9: RS8 with `details`.
- WL10: `lineOf` and `linesOf`: RL6 once under the last; RL1, RL4, RL5.
- WL11: `sentenceOf`: bold, mono slots, plain fills.
- WL12: `titleFail`: the first failing row of the concept seen from, its first reason and line; null for a pass, for unchecked, and for no check yet.
- WL13: `kindLine`.
- WL14: `seenFrom`.
- WL15: `typesNote`: Rover's two names; one name; none; each once, in stored order.
- WL16 to WL19: `valueText`, `listText`, `joinNames`, `kindText`, `dateText`, `oneOfText` past five values (X82).
- WL20: WORDS holds each id of Decision 8 equal to its row; RS9, RL2 and RL3 stay out.
- WL21: FILLS' two new values.
- WL22: `wordOutcome`. Changed in review round 1: a 404 with no code or another code, and a 400 naming another input or with another code, read failed.
- WL23: `orderChecks`. Changed in review round 1: one JSON Schema node under dog and animal gives each row its own concept's check; a check of the row's node for another concept is no check of that row.
- WL24 (review round 1, Blocking 1): value slots in mono. RS6's `{what it holds}` for an enum against a list or an object and for a const against `[]`; its `{value}` for a const whose constant is an object or a list (the second form's `{items}` stays plain); a text, a number, true, false and null stay plain; RS2's path and RS3's name as before. `sentenceOf` over the reason `reasonsOf` gives renders each such slot as a part of its own in mono.

### `test/tapestry-explorer-word.test.js` (WP)

The page mounted at `/explorer/node/{key}`, a fake answering the three reads by kind.

- WP1: Rover from dog: K5 with **dog**, the title, T2; one row; the address keeps `from`.
- WP2: the concept header of dog with no `from`: K6 with 2, seen from concept header (X131 on its row).
- WP3: a node no concept reaches: its name as title, nothing else, and "Go to Concepts"; a 404 shows X49 and X50.
- WP4: `from` naming no concept of the word: seen from the first, and the address rewritten with replace.
- WP5: the card: X130's title and caption, the rows in the page read's order, each name a link to `nodePath(schema)`, the concept semibold, X131 on one row.
- WP6: the three marks: classes, the svg hidden, the words.
- WP7: built gone: three rows Fails, RS5 with the date, RL1 once under each.
- WP8: dog header: word's row holds two RS6 second forms and RL6 once under the second; RS8 shows "Show details", and pressing it shows the details in mono.
- WP9: the fail under the title: for built gone from tapestry; nothing for Rover; nothing while the marks read.
- WP10: the second card: X134, X135 with **dog** and the sets, X136 with square tags, X137; X83 with no word types; L19 for a concept with no sets.
- WP11: the page read: X85 "Reading this word…" in the status region, then X43 "The Explorer could not read this word." with "Try again", which repeats the page read.
- WP12: X104 "Checking…" in each mark's place while `check-node` reads, never "Could not be checked".
- WP13: `check-node` fails: X36 with "Try again", which repeats `check-node` alone; the head and the second card stay.
- WP14: no row: X133, and `check-node` is not called.
- WP15: the second card's read: bars under the title, then X43 "The Explorer could not read the concepts this word belongs to." with "Try again", which repeats that read alone. Changed in review round 1 (Blocking 2; design guide B34, "The caption always says what the Explorer is reading, and assistive technology announces it as a status"): while the read runs, the card holds one status region right after its title, reading "Reading the concepts this word belongs to…" (X85's fourth form with `FILLS.wordConcepts`) a render after it stood empty; the region stays mounted and empty once the read lands and when it fails; after "Try again" the caption lands again in the region that stood. Found as story 3's CG8 finds Overview's regions.
- WP16: a row whose check is missing reads X39 "No mark".
- WP17: 401 or 403 on any of the three reads goes to the gate.
- WP18: the page's files exist and each read's query is `node` then `pov=everyone`.

### `test/tapestry-explorer-concept.test.js` (CG25 to CG28 new)

- CG25: the Elements table: each element's name is a link to `nodePath(element, concept)`.
- CG26: the Core nodes table: the concept header's name links to `nodePath(header)`; the other roles stay plain.
- CG27: the Relationships table: an end with `element: true` links to `nodePath(key, concept)`, the header's end to `nodePath(header)`, any other end stays plain.
- CG28: "Overview" ends with X99, a link to `nodePath(header)`.

### `test/tapestry-explorer-wiring.test.js` (S4 changed)

- S4: the three reads' addresses join the Explorer's allowed addresses.

## Edge cases

- A word reached by one concept through two of its sets: one concept, both sets (NC5).
- A `required` finding for graphContext reads RS3 (WL5), as the words file now says.
- An `enum` against a list: RS6's first form, the list as JSON (WL6).
- A word type that is no text shows as JSON and never matches a key (WL15, WP10).
- `from` and no concepts: the not-a-word page, and no rewrite (WP3).
- One JSON Schema node pointing to two headers: two rows, each paired with its own concept's check (WL23).
- A store entry the store can't decode, beside entries it can (CK20, NC10).
- A 404 from a route that never loaded: a failed read, not "No node in this graph has this tapestryKey." (WL22).

## Left to review

- **The B11 order of the record and of built gone.** The seed places graph above tapestry. The owner's instance's own placement decides the order there, which the review reads.
- **`wants` for a `contains` whose subschema is no `const`.** WL9 takes it as RS8. No case on the owner's instance shows it.
- **"Sits under" in B11, direct or through others.** It differs only when a concept between two of the word's concepts is not one of them, which a read of the word's concepts never gives. No test splits them.
- **The rewritten address (WP4).** Decision 6 says the address is rewritten with replace when `from` names no concept of the word. WP4 accepts `from` set to the first concept or dropped.
- **Several sets in X135.** The fixtures give one set per concept on the page, so how several are joined is not pinned. `joinNames` is the likely reading.
- **The month in `dateText`.** The words file shows "Nov" alone. WL19 adds one "Dec" case. "Sep" or "Sept" is not pinned.
- **An enum whose allowed values hold a list or an object.** Its `{value}` is `oneOfText`'s words with JSON inside them, and a slot is mono or not as a whole, so it stays plain. No JSON Schema on the owner's instance shows it.
- **Which module catches an entry the store can't decode.** CK20 and NC10 pin the answers, not the place; CK21 pins `_word.js`'s `storedJsonOf`, where the build put it so that `tapestryJsonOf`'s other callers stay as they were. The store's own `get` throws for such an entry and for a store that can't open alike, so the catch has to tell them apart; CK20's guard fails if it catches both.
- **How the pure-module suite reads four open points.** `titleFail`'s `row` is the `{ node, check }` entry given. `markOf(null)` is null. A reason with no slots has `fills: {}` and `mono: []`. RS7's second form needs every check of the constant's concept to pass, so one that could not be checked gives the first form.

## Manual checks

- **Browser run,** every read answered by a fake, in Light and in Dark, at full width and at 760 px: R3-Rover, R3-WordFails, R3-WordMixed, R3-Marks, R3-LoadingWord and R3-DarkWordFails, with the new RS4 and RS5 words, and RL6 where the boards draw RL2.
- **The check figures,** read on the owner's instance at review, read only, on the owner's yes: Rover, the concept header of dog, tapestry protocol from tapestry's Elements, and the record.

## Test infrastructure

- Test framework: Node's built-in runner through the gate engine. A run's result is read per [Running and reading the test gate](../../README.md#running-and-reading-the-test-gate).
- Concept Graph API: not used. Every suite is stack-free.
- Firmware state: none. No concept definition changes.
- Fixtures: `test/helpers/wordGraph.js` (new); `graphFake.js`, `graphOpsSuite.js`, `operationsCatalog.js` and `jsxRender.js` as before.
- Registry: `test/registry.js` gains `tapestry-explorer-word-lib.test.js` and `tapestry-explorer-word.test.js`; `operations.test.js` finds the three operation suites.

## How to run

On CI, the gate runs every suite. On this Mac, never `npm test`: its local instance is the owner's agent memory. Run the suites alone through the safe wrapper, with `curl` and `docker` stubbed first on `PATH` and every endpoint pointed at a dead port.

The suites of this plan, with the guards, in one run through the gate engine:

```
node -e "require('./test/helpers/gateRunner').runGate({ label: 'explorer-5', suites: ['operations/graph/list-validation-nodes.test.js','operations/graph/check-node.test.js','operations/graph/list-node-concepts.test.js','operations/graph/list-concept-relationships.test.js','operations/graph/loops-sweep.test.js','operations/graph/element-schemas.test.js','operations/catalog-counts.test.js','operations/graph/list-elements.test.js','operations/graph/list-concepts.test.js','tapestry-explorer-word-lib.test.js','tapestry-explorer-word.test.js','tapestry-explorer-concept.test.js','tapestry-explorer-wiring.test.js','tapestry-explorer-lib.test.js','tapestry-explorer-concept-lib.test.js','tapestry-explorer-table-lib.test.js','tapestry-explorer-table.test.js'].map((file) => ({ file })) })"
```

## Verification

The new tests fail with the current code, each for the reason the story names. Confirmed on 2026-12-11, on branch `A11.4-one-word-marks` at `a18357fa4` with this plan's changes on top, through the gate engine with `curl` and `docker` stubbed and every endpoint pointed at a dead port.

```
list-validation-nodes        0 passed, 11 failed  VN1 to VN9: list-validation-nodes.js does not exist (Decision 2);
                                                  VN10, VN11: _conceptParts.js exports no conceptOrder (Decision 1)
check-node                   0 passed, 19 failed  CK1 to CK17: check-node.js does not exist (Decision 3); CK18: no
                                                  readSchema; CK19: validatorOf's detail adds nothing
list-node-concepts           0 passed, 9 failed   NC1 to NC9: list-node-concepts.js does not exist (Decision 4)
list-concept-relationships   19 passed, 2 failed  RL12, RL21: no end carries element (Decision 6)
loops-sweep                  31 passed, 2 failed  SW24: _word.js is listed and does not exist; SW32: the routes answer 404
element-schemas              13 passed, 1 failed  SC7: _schemas.js exports no readSchema (Decision 3)
catalog-counts               14 passed, 1 failed  CC7: the catalog's §1 has no row for the three reads
tapestry-explorer-word-lib   0 passed, 26 failed  WA1, WA2: no NODE_PATH or nodePath; WA3: no node/:key route;
                                                  WL1 to WL19, WL22, WL23: explorerWord.js does not exist (Decision 5);
                                                  WL20: WORDS holds none of Decision 8's 30 ids; WL21: no new FILLS
tapestry-explorer-word       0 passed, 18 failed  WP1 to WP17: /explorer/node/{key} falls to the Concepts table, no
                                                  node/:key route (Decision 6); WP18: the five page files do not exist
tapestry-explorer-concept    24 passed, 4 failed  CG25 to CG28: the element's name, the header's name in Core nodes and
                                                  in Relationships, and X99 are no links (Decision 6)
tapestry-explorer-wiring     10 passed, 1 failed  S4: no Explorer file names the three reads' addresses

Guards, unchanged: list-elements 30/0, list-concepts 20/0, tapestry-explorer-lib 8/0,
tapestry-explorer-concept-lib 24/0, tapestry-explorer-table-lib 25/0, tapestry-explorer-table 20/0

Overall: 238 passed, 94 failed, 0 skipped across 17 suites
```

Every failing test names the missing part in its message and cites the ADR. No output line came from a stub. The log of this run is the main checkout's `tmp/explorer-5/red-tests.log`, gate run `20261211T215655Z-19760-73d4`.

**How far the red run reaches.**

- The pure-module suite passed 26 of 26 against a throwaway build of this plan's names, kept outside the repository. Twenty-four bugs planted in that build one at a time were each caught by the test aimed at it.
- The word page's suite passed 18 of 18 against a throwaway page outside the repository, and 23 planted breaks were each caught. A copy of the concept page with the links added passed CG1 to CG28, and four planted breaks were caught. WP1 to WP18 stop at their first check, the route, until the route exists, so their later checks first run at Implementation.
- The operation suites' seed was checked apart, as "The seed" says.

### Review round 1

The review (`engineering-team/reviews/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md`) asked for changes. Each ask that a test can hold now has one, and each of those tests fails on the built code for the reason the review gives. Confirmed on 2026-12-11, on branch `A11.4-one-word-marks` at `e3697defe` with this round's test changes on top. Each suite ran alone through the safe wrapper, with `curl` and `docker` stubbed first on `PATH`, a dead conf and every endpoint on a dead port. No output line came from a stub.

```
tapestry-explorer-word-lib   23 passed, 4 failed  WL6, WL24: reasonsOf marks only path and name as mono, so [] and
                                                  {"name":"Ann"} read in body text (Blocking 1); WL22: a 404 with no
                                                  code, a 404 unknown-concept and a 400 naming pov read not-found
                                                  (Non-blocking 1); WL23: both rows of a shared JSON Schema node take
                                                  animal's check (Non-blocking 2)
tapestry-explorer-word       17 passed, 1 failed  WP15: "Which concepts it belongs to" holds no status region while
                                                  it reads (Blocking 2)
check-node                   19 passed, 1 failed  CK20: 500 "graph check-node failed: Unexpected end of MessagePack
                                                  data" (Non-blocking 3); its two guards pass
list-node-concepts            9 passed, 1 failed  NC10: 500 "graph list-node-concepts failed: Unexpected end of
                                                  MessagePack data" (Non-blocking 3); its guard passes

Guard, unchanged: list-validation-nodes 11/0 (it loads wordGraph.js too). harness-lint: clean.
```

No test was written for Non-blocking 4 (CSS, checked in the browser), 5, 6 or 7, as the review asks none.

**How far this round's red run reaches.** Throwaway copies of the code, kept outside the repository, show that each new expectation can be met. They also show that the tests catch the likely wrong fixes:

- `explorerWord.js` with the three fixes (mono for a list or an object, `wordOutcome` as `pageOutcome`, `orderChecks` matching the concept too): the pure-module suite passed 27 of 27. Three planted breaks each failed WL24: every value in mono, `sentenceOf` dropping mono on a value slot, and an enum's `{value}` in mono.
- `WordConcepts.jsx` with Reading.jsx's `Status` right after the title: the page suite passed 18 of 18. Four planted breaks each failed WP15: the region after the body, a region mounted only while reading, the wrong fill, and a region whose caption stands on its first render.
- The catch, which the throwaway copy put in `_schemas.js`'s `tapestryJsonOf` (the build put it in `_word.js`'s `storedJsonOf`, so `tapestryJsonOf`'s other callers are unchanged), opening the store first, then catching the entry's `get`: check-node passed 20 of 20 and list-node-concepts 10 of 10. The store that can't open answered 500 with `ENOTDIR … mkdir`. Four planted breaks each failed CK20 or NC10: catching a store that can't open too, reading an undecodable entry as missing, reading the store's entry before the schema, and making up word types.

The logs are in the session's scratchpad, `r2tests/` (`final-*.log`, `mirror-*.log`, `mutant-*.log`), which is not kept.

### Review round 2

Round 2 passed, with four non-blocking asks. One holds a test: Non-blocking 1, the catch in `storedJsonOf` that also takes an LMDB fault once the store has opened. CK21 fails on the round 1 fix for that reason alone:

```
check-node                   20 passed, 1 failed  CK21: an LMDB fault (MDB_CORRUPTED) once the store has opened reads
                                                  as { problem } (Non-blocking 1); its undecodable and can't-open
                                                  cases pass
```

CK20 still guards the real store's path: there the raw read of a spoiled entry gives bytes, so its word reads unreadable. The other three asks are docs.
