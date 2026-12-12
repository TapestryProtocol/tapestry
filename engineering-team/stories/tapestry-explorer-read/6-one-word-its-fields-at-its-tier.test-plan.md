# Test Plan: Story 6 — One word: its fields at its tier

**Story:** `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-read/0006-one-word-its-fields-at-its-tier-a-fields-read-and-the-tier-in-the-page.md`
**Date:** 2026-12-12

Every suite here is stack-free, as story 5's are. The read runs through `test/helpers/operationsHarness.js` over story 5's hand-built word graph (`test/helpers/wordGraph.js`), with its Tapestry LMDB entries in the run's own store (`graphOpsSuite.js`'s `childEnv`). The pure module runs under node. The page renders through `test/helpers/jsxRender.js` with story 3's stand-in router, and a fake answers every request. No test reads a live graph, sends a request off the machine, or writes into the repository. No figure from the owner's instance is pinned: the fixtures copy the shapes of the story's check figures, and the review confirms the figures there.

Every run on this Mac goes through the safe gate wrapper (`tmp/explorer-6/safe/safe-run.sh`, git-ignored): `curl` and `docker` stubbed first on `PATH`, a dead-conf `BRAINSTORM_CONF_PATH`, dead endpoints, `TAPESTRY_CONTAINER` unset. The full `npm test` never runs here.

## The contracts the tests pin

### The read, `graph list-node-fields` (ADR Decisions 1 to 3)

`GET /api/tapestry/graph/list-node-fields?node={tapestryKey}&pov={pov}`, `kind: 'read'`, `access: 'owner-and-admins'`, inputs `node` (KEY_PATTERN) and `pov`, refusals `unknown-node` (404) and `unknown-pov`.

```
{ node, pov, header, json, concepts, sections, schemas }
```

- `node`: the tapestryKey asked. `pov`: `{ name, observer, cutoff, scored }`, as the other three reads give it.
- `header`: true when the node carries `ConceptHeader` or `ListHeader`.
- `json`: `held`, `missing` or `unreadable`, as `check-node` answers it for the same node.
- `concepts`: each `{ tapestryKey, name, key }`, by name A to Z without case, then as written, then tapestryKey: `list-node-concepts`' concepts without `sets`.
- `sections`: with `json` held, the Tapestry JSON's top-level members named `word`, `conceptHeader` or one of `concepts`' keys, as stored; nothing else. With `json` missing or unreadable, `{}`.
- `schemas`: one per JSON Schema node of the concepts (the rows `list-validation-nodes` gives), each `{ schema: { tapestryKey, name }, concept: { tapestryKey, name, key }, fields }`, in `check-node`'s order: concept name, schema name, schema tapestryKey, concept tapestryKey. `fields`: the keys of `jsonSchema.properties[key].properties` in the JSON Schema's order; `[]` when any of the three is no object; null when the concept has no key or the JSON Schema can't be used (`check-node`'s RS11 cases).
- `_word.js` exports `fieldsNamed(schema, key)` (that rule) and `schemaOrder` (`check-node`'s order), and `check-node.js` takes `schemaOrder` from it and keeps no `checkOrder` of its own (Decision 3).

Hand answers over the seed:

| Node | header | json | concepts (key) | sections | schemas (fields) |
|---|---|---|---|---|---|
| rover | false | held | dog (dog) | word, dog | dog's: `name`, `breed` |
| dog header | true | held | concept header (conceptHeader), word (word) | word, conceptHeader | concept header's: `[]`; word's: `slug`, `name`, `wordTypes` |
| spot | false | held | animal, dog, irish setter, word | word, animal, dog, irishSetter | animal's `[]`; dog's `name`, `breed`; irish setter's `coat`; word's `slug`, `name`, `wordTypes` |
| never built | false | missing | graph, tapestry, word | `{}` | graph's `[]`; tapestry's `[]`; word's `slug`, `name`, `wordTypes` |
| garbled | false | unreadable | dog | `{}` | dog's `name`, `breed` |
| relic | false | held | closed form (closedForm) | word, closedForm (cameFrom left out) | closed form's `[]` |
| broken held | false | held | the three broken concepts | word | each null |
| twin | false | held | pair | word, pair | A's `[]`, then B's `[]` |
| plain | false | missing | box, crate | `{}` | box's `[]` (crate has none; the unlabelled node and the node keyed {} are no rows) |
| record | false | held | relationship, word | word | relationship's `[]`; word's `slug`, `name`, `wordTypes` |
| orphan set, tag node | false | missing | none | `{}` | none |

### The pure module (`src/lib/explorerWord.js`, ADR Decisions 4 and 5)

- **`tierOf(nodes, seen, check)` → `{ id, concept }`.** `nodes`: the page read's `validationNodes`. `seen`: the seen-from concept's tapestryKey (`seenFrom`'s answer). `check`: `{ answer, failed }`, `answer` the check read's answer or null. `concept` is `seen`. `id`, the first that holds: no row names `seen` → `TL4`; `failed` → `TL7`; `answer` null → `TL6`; a row of `seen` with no check in the answer (`orderChecks` gives null) → `TL7`; every check of `seen`'s rows passes → `TL1`; any fails → `TL2`; else → `TL3`.
- **`valueOf(v)`** → null for undefined or `''`; `{ text }` for a string, as stored; `{ text: JSON.stringify(v) }` for a number, true, false or null; `{ json: JSON.stringify(v) }` (compact) for an object and for `[]`; `{ items }` for a list with items, each item `{ text }` (a string as stored; a number, true, false or null as JSON) or `{ json }` (an object or a list).
- **`fieldsOf(answer, seen, tier, nodes)`** → `{ rows, noSection, none, advanced, pending }`. `answer`: the fields read's answer. `tier`: `tierOf`'s id. `k`: the key of `seen` in `answer.concepts`. `S`: `answer.sections`.
  - At `TL1`, `rows` holds one `{ field, value }` per field, `value` `valueOf(S[k][field])` (null when `S[k]` is no object or lacks it). The fields: those of each schema of `answer.schemas` matching a row of `nodes` for `seen` by schema and concept tapestryKey, in the rows' order, each field once.
  - At every other id, two rows. For a node with `header`: `{ words: 'X93', form: 0, names }`, `names` `S.conceptHeader.oNames` when it is an object, else null; then `{ words: 'X93', form: 2, value }`, the first of `S[k].description`, `S.conceptHeader.description`, `S.word.description` that gives a value. Otherwise: `{ words: 'X127', form: 0, value }`, the first of `S[k].name`, `S.word.name`; then `{ words: 'X127', form: 1, value }`, the first of `S[k].description`, `S.word.description`. A step gives a value when it is neither absent, null nor `''`; the row's `value` is `valueOf` of it, or null. A section that is no object gives none; a null `k` skips its step.
  - `noSection`: `k` when `answer.json` is `held`, `k` is not null and `S` has no member `k`; else null. At `TL1` `rows` is then `[]`.
  - `none`: true at `TL1` when `noSection` is null and no field is named.
  - `advanced`: true at every id but `TL1` and `TL6`. `pending`: true at `TL6` alone.

### The words (`src/lib/explorerWords.js`, ADR Decision 8)

`WORDS.TL1`, `TL2`, `TL3`, `TL4`, `TL6`, `TL7`, `L1`, `X127` (a list of two), `X128`, `X129` and `X247`, each verbatim from the words file; no `TL5`, `TL8` or `TL9`. `FILLS.wordFields` is "this word's fields" (the Product Owner's words in the story).

### The page (ADR Decision 6)

What the page is read by, as story 5's suite reads it: semibold is `strong`, `b`, the class `explorer-name` or a class naming semibold; mono is `code` or the class `mono` or `explorer-mono`; a skeleton row is `aria-hidden="true"`. The classes this story names, for the tests to find the parts: `explorer-tier-line` on the tier line, `explorer-fields` on the fields card, `explorer-field-list` on its table, `explorer-not-set` on an X83 value.

- The tier line: one element with `role="status"` and `explorer-tier-line`, a `caption`, between the head and the fields card; the tier's words with `{concept}` the seen concept's name, semibold; no button, link or `title` in it. React keeps its node from TL6 to the tier.
- The fields card: the design system's Card, `explorer-fields`, its `h2` "Fields" (L1), then a `role="status"` region in every state, then a `table` (`explorer-field-list`) with no `thead`: each row a `th scope="row"` label and a `td` value. A words label is semibold; a field name is mono. A value: text as stored; JSON in mono; a list one item under another; "Not set" (X83) with `explorer-not-set`.
- X128 is a plain paragraph after the card (no link), and "Validation nodes" and "Which concepts it belongs to" follow.
- The fields read: a GET to `list-node-fields`, query `node`, then `pov=everyone`, sent once the page read answers with a word, through `readAll.js`.

## Coverage map

Ids: LF (the read), FL (the pure module and words), WF (the page). WP is story 5's page suite, which gains the fourth read in its fake.

| Criterion | Test | File | Level |
|---|---|---|---|
| AC1 the tier line | FL1 to FL4 `tierOf`; WF1 Rover from dog TL1, the order of the page; WF2 Rover `?from=word` TL2, then `?from=dog` on the open page gives TL1 and the three rows with no new read; WF3 TL3; WF10 TL4 at once; WF14 the tier name carries no hint | `test/tapestry-explorer-fields-lib.test.js`, `test/tapestry-explorer-fields.test.js` | unit, render |
| AC2 Tier 2 | LF2 to LF5, LF8 `fieldsNamed`; FL5 `valueOf`; FL6 rows in the schema's order, values, Not set, unnamed hidden; FL7 two schemas, each field once; WF1 three rows in order; WF4 the concept header from concept header, six rows, objects in mono; WF5 value forms (number, true, null, list one under another, Not set, no unnamed field); WF6 X247 in place of the rows; WF15 the narrow form's CSS | lib, page, `test/operations/graph/list-node-fields.test.js` | unit, operation, render |
| AC3 Tier 1 | FL8 Name and Description fallbacks; FL9 the concept header's Names and description; FL10 no and unreadable Tapestry JSON; WF2 Rover from word; WF7 the concept header from word; WF8 tapestry protocol and physics glossary entry's header, Not set twice; X128 plain text | lib, page | unit, render |
| AC4 missing section, no JSON Schema | FL11 `noSection` at Tier 1 and 2, none with no Tapestry JSON; WF9 the record from relationship (X129 under the rows, above X128) and a passing word with no section (X129 in place of the rows); WF10 TL4 with X133 | lib, page | unit, render |
| AC5 no Tier 3 | FL12 no TL8 or TL9 in WORDS; WF13 no page shows TL8, TL9 or the two buttons | lib, page | unit, render |
| AC6 designed states | FL13 `fieldsOf` at TL6 and TL7; WF11 TL6: Name and Description over three still skeleton rows, no TL3, no X128; TL7: X128 stays, X36 with Try again repeating the check alone, then the tier follows; WF12 the fields read: X85 "Reading this word's fields…" a render after the region stood, X43 "The Explorer could not read this word's fields." with Try again repeating it alone, the tier line still following the mark; 401 and 403 to the gate; WF15 tokens only, for Light and Dark, with "Not set" in `var(--text-muted)` and the card no wider than `var(--container-prose)` | lib, page | unit, render |
| The read itself | LF1 listed, GET, owner and admins, /docs, catalog row after `list-node-concepts`' naming the answer's members, ADR 0006 and its Built route; LF5 a node labelled only ListHeader and one only ConceptHeader each give `header: true` (two nodes the suite adds to its own copy of the seed); LF6 refusals and every answer validates; LF7 only reads, the store included; CLI prints the route's body; LF9 an undecodable entry is unreadable, not a failed read, and a store that can't open fails the read; LF10 `check-node` and `list-node-fields` take `schemaOrder` (and `fieldsNamed`) from `_word.js`; the loops sweep: `_word.js`'s READERS entry names `graph list-node-fields`, and SW32 calls it on the loops (`sw32-nf-…`), each concept named once and each JSON Schema node given once | operation, `test/operations/graph/loops-sweep.test.js` | operation |
| The words | FL14 WORDS and FILLS verbatim from the words file | lib | unit |
| The page's reads | WF16 the fields read: its address and query, once per word, none for a page that is no word, `WordFields.jsx` exists and goes through `readAll.js` | page | render |

## Edge cases

- [x] A section that is no object (FL6, FL8): Tier 1 skips it; Tier 2 reads each field "Not set"; no X129.
- [x] A held null at Tier 2 reads `null`; an empty string reads "Not set" (FL5, ADR Decision 9 item 6).
- [x] A concept with no key: Tier 1 reads the section `word` alone, no X129; at Tier 2, X247 (FL8, FL11). The seed has no such concept, so LF covers `fieldsNamed(schema, null)` → null directly (LF8).
- [x] A JSON Schema whose section reaches its fields through `$ref`, or names no section: `[]` (LF8), so X247 at Tier 2.
- [x] A row whose check the answer lacks: TL7 (FL4).
- [x] A mark not yet arrived never gives TL3 (FL2, WF11).
- [x] A page that is no word, a key no node has, a failed page read: no tier line, no fields card, no fields read (WF16).
- [x] Concept Graph API unavailable: not applicable; the suites need no stack.

## Test infrastructure

- Node's runner through `test/test.js`, which finds every `test/*.test.js`; `test/operations.test.js` runs every suite under `test/operations/`.
- The read: `test/helpers/graphOpsSuite.js` and story 5's seed, `test/helpers/wordGraph.js`, unchanged. Hand answers sit in the suite.
- The page: story 5's harness, copied into the new suite as story 5 copied story 3's (router stand-in, Card, Button, window), with a fake graph of words whose shapes copy the check figures, and a fake fetch that serves four reads by kind: `page`, `check`, `concepts`, `fields`. Story 5's suite gains `list-node-fields` in its fake (`KINDS` and a default answer), so its tests keep passing when the page sends the fourth read.
- Firmware state: none. No live API suite runs; the stack on this Mac is the owner's agent-memory instance.

## How to run

```
tmp/explorer-6/safe/safe-run.sh test/tapestry-explorer-fields-lib.test.js
tmp/explorer-6/safe/safe-run.sh test/tapestry-explorer-fields.test.js
tmp/explorer-6/safe/safe-run.sh test/operations.test.js
```

The scoped gate before the PR adds every suite that reads a changed path, through the same wrapper. CI runs the whole gate on the PR.

## Verification

The new tests fail with the current code, each because the read, the exports, the words or the page parts do not exist yet; the suites they sit beside still pass. Confirmed on 2026-12-12 on the branch at 35eab76b0 plus these tests, every run through `tmp/explorer-6/safe/safe-run.sh`, with no `safebin:` line in any log:

```
test/tapestry-explorer-fields-lib.test.js        0 passed, 14 failed
  FL1–FL4   src/lib/explorerWord.js exports no tierOf() yet (ADR tapestry-explorer-read/0006 Decision 4 ...)
  FL5       src/lib/explorerWord.js exports no valueOf() yet (... Decision 5 ...)
  FL6–FL11, FL13  src/lib/explorerWord.js exports no fieldsOf() yet (... Decision 5 ...)
  FL12      WORDS in src/lib/explorerWords.js has no TL1, TL2, TL3, TL4, TL6, TL7 yet (... Decision 8) ...
  FL14      WORDS has no TL1, TL2, TL3, TL4, TL6, TL7, L1, X128, X129, X247, X127; FILLS.wordFields is undefined, want "this word's fields"
test/tapestry-explorer-fields.test.js            0 passed, 16 failed
  WF1–WF14  the page holds one tier line, an element with role="status" and the class explorer-tier-line (... Decision 6 ...); got 0 ...
  WF15      a rule inside @media (max-width: 1023px) names explorer-field-list ...; got none
  WF16      ui/src/pages/explorer/ holds no WordFields.jsx (... Decision 6 ...)
test/operations/graph/list-node-fields.test.js   0 passed, 10 failed, 0 skipped
  LF1–LF7, LF9  src/operations/catalog/graph/list-node-fields.js does not exist yet (... Decision 1)
  LF8       _word.js exports fieldsNamed(schema, key) beside wordOf (... Decisions 2 and 3); it is "undefined"
  LF10      _word.js exports schemaOrder, check-node's checkOrder moved there unchanged (... Decision 3); it is "undefined"
test/operations/graph/loops-sweep.test.js        32 passed, 1 failed, 0 skipped
  SW32      sw32-nf-Robin must answer 200; got 404 ... Cannot GET /api/tapestry/graph/list-node-fields
test/tapestry-explorer-word.test.js              18 passed, 0 failed  (story 5's page suite, its fake serving the fourth read)
test/operations.test.js (every operations suite)  3526 passed, 11 failed, 20 skipped  (before: 3527 passed, 0 failed; the 11 are LF1–LF10 and SW32)
test/operations/catalog-counts.test.js           15 passed, 0 failed
test/stack-free-npm-test.test.js (run())         6 passed, 0 failed, 1 skipped  (the registry lists both new suites)
```

Each suite was also checked against a throwaway implementation outside the repository, then removed: the pure-module suite passed 14 of 14 on a reference of the contract and caught all 20 deliberate mistakes; the page suite passed 16 of 16 on a stand-in page (story 5's suite 18 of 18 on it) and caught 39 of 40 broken copies; the one it missed, Tier 2 from one passing row of a concept with two JSON Schema nodes, is FL3's and FL7's to catch. The read's hand answers were checked against the seed and against the built `check-node` and `list-node-concepts` over it: all 14 nodes and all 18 `fieldsNamed` cases agree.

**Amendment at Implementation (2026-12-12).** `test/tapestry-explorer-wiring.test.js`'s S4 keeps the list of addresses an Explorer file may name (`ADDRESSES`), and story 5's Test Design added its three reads there. This plan missed the fourth: the built `WordFields.jsx`, which WF16 requires to name `/api/tapestry/graph/list-node-fields`, failed S4 on that address alone. The Tester added it to `ADDRESSES`, with a comment naming story 6. S4 passed 11 of 11 before only because `WordFields.jsx` did not exist.

**Amendment at Review round 1 (2026-12-12).** The review found that two of the Implementer's logged calls (the story's Deviations) had no test. A mutant showing X129 at TL6 passed all 16 tests, and so did one showing X128 while the fields read runs. The Tester added two checks:

- **WF11** opens the record seen from relationship with its check held. At TL6 the card shows Name and Description over the skeleton rows, with no X129. Once the mark arrives, it reads TL2 with X129 under the rows.
- **WF12** opens Rover seen from word, which is Tier 1. While the fields read is held, there is no X128. Once the read lands, X128 stands under the card. When the read fails, there is no X128.

With the built code the suite passes 16 of 16. Each of the two mutants now fails one test: the first fails WF11 and the second fails WF12 (`tmp/explorer-6/review/mutants-r2.log`).

Notes for the Implementer:

- `explorerWord.js` exports its own `valueOf(v)`, which shadows `Object.prototype.valueOf` on the exports object; the suite counts only the module's own properties.
- `fieldsOf` gives `noSection` whatever the tier, TL6 and TL7 included. Whether X129 shows while the tier line reads TL6 is the page's call; no test pins it.
- `tierOf` must take a null `check` (`UncheckedWord` sends no check): rule 1 decides first for a word with no rows.
