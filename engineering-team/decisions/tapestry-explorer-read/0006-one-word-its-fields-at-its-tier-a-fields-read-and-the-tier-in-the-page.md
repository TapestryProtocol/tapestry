# ADR 0006: One word: its fields at its tier, a fields read and the tier in the page

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`

## Context

Story 6 adds a tier line and a fields card to the word page that story 5 built (ADR 0005). The mark for the concept a word is seen from decides the tier. Tier 2 lists the fields that concept's JSON Schema names in its section. Tier 1 shows Name and Description, or Names for a concept header. The owner decided at planning that the fields card reads the word's Tapestry JSON, as the marks do, and nothing else (D61). This ADR keeps every rule ADRs 0001 to 0005 set.

### What the story asks of the page

- **The tier is a function of the concept in view.** The page names the concept a word is seen from (`?from=`), and queue story 9's switch will change it with no new page read. So the page must hold, for every concept of the word, what its tier and its fields need.
- **Name and Description stand apart from the check.** While the mark has not arrived, the tier line reads TL6 and the card shows Name and Description over still skeleton rows. When the check fails, the tier line reads TL7 and the card stays on Name and Description. So they cannot come from the check's answer.
- **Each part fails on its own (B34).** A failure of the fields card's read sits in that card.

### What the code holds today

- **The word page** (`ui/src/pages/explorer/WordPage.jsx`) runs the page read, `graph list-validation-nodes`, then renders the head (`Head`) and the two cards (`Cards`: `ValidationNodes.jsx`, `WordConcepts.jsx`). `CheckedWord` runs the check read, `graph check-node`, with `useReadOne`, and hands its state `{ state, value, retry }` to `ValidationNodes`. `UncheckedWord` sends no check. `seenFrom(concepts, from)` gives the concept in view.
- **The word reads** share `src/operations/catalog/graph/_word.js`: `wordOf(read, key, { keys, schemas, json })` gives the node, its concepts with their keys and sets, and each JSON Schema node with its json tag's value; `storedJsonOf(key)` gives the Tapestry JSON, `{ json }`, `{ missing }` or `{ problem }`. `check-node.js` reads each schema with `_schemas.js`'s `readSchema(value, label)`, and orders its checks with a private `checkOrder`.
- **A schema's fields.** `describe-concept.js`'s `schemaPart` and `fieldsPart` read what a concept's JSON Schema declares as the keys of `schema.properties[oKey].properties` (lines 352 and 532). Nothing follows `$ref` or `allOf` there.
- **Pure modules.** `src/lib/explorerWord.js` (marks, reasons, `seenFrom`, `orderChecks`) and `src/lib/explorerConcept.js` (`namesLine(names, WORDS)`, the overview's Names row) are CommonJS with no requires, behind `@tapestry/` aliases.
- **The card pattern.** `WordConcepts.jsx`: its own `useReadOne`, a `Status` region under the title mounted in every state (X85's fourth form while it reads), `Bars` while it reads, `FailurePanel` with X43 and "Try again" when it fails.

### The owner's instance (the story's Planning evidence, 2026-12-12)

Rover's Tapestry JSON holds the section **dog** (slug, name, breed) and dog's JSON Schema names slug, breed and name there. The concept header of dog holds **conceptHeader** with its names, keys and description. The record of a relationship holds the section **word** alone. tapestry protocol and physics glossary entry's header have no Tapestry JSON. Firmware's 125 JSON Schemas each describe a concept's section with `properties`; `$ref` appears only inside sections.

### Concepts touched

The pages read `39998:<SBA>:json-schema`, `word` and `concept-header`, and write none (PRD §7.5). No concept changes. The local stack answered `/api/concept-graph/summaries` with a database error on 2026-12-12, so this ADR orients from firmware's files (AGENTS.md §2) and the handles ADR 0005 resolved.

### Constraints

- The Explorer only reads (D3). Every Explorer read sends `pov=everyone` (D2, D57).
- A read is an operation of the catalog (ADR 0005, Constraints). A new operation gains a row in `docs/GRAPH_OPERATIONS_CATALOG.md` and moves the counts the catalog states, which `test/operations/catalog-counts.test.js` checks against its rows (no suite pins a count as a number), and `docs/STACK.md`'s counts. A file that walks a class thread lists each operation that runs it in the loops sweep.
- Pure modules stay CommonJS with no requires. No new lint or build tooling.
- Strings come verbatim from the words file, by id. A string it lacks is a words gap this ADR names.

## Options considered

### Option A: a fields read of its own, and the tier worked out in the page

A new read, `graph list-node-fields`, answers, for a node, the sections of its Tapestry JSON that the fields card can show and, for each JSON Schema node of its concepts, the fields it names in its concept's section. The tier comes from the page read's rows and the check read's marks, in a pure function. The fields' rows come from the fields read, in another.

- Pros. Name and Description arrive apart from the check, so TL6 and TL7 hold. The card fails on its own. The answer holds every concept's fields, so the switch of queue story 9 changes the tier and the rows with no read. The rule for "the fields a JSON Schema names" is the product's own, as describe-concept reads it. An agent gets a read of its own: "what does this word hold in the fields its concepts name".
- Cons. A fourth read on the page, and a fourth walk up from the word. The catalog's counts move by one.

### Option B: the fields in the page read

`graph list-validation-nodes` gains `header`, the Tapestry JSON's sections, and each validation node's `fields`.

- Pros. No new operation. Name and Description arrive with the head.
- Cons. The page read then opens the Tapestry LMDB and reads every schema's json tag. A store that cannot open fails the whole page, head and all, against B34. The head waits for the schemas. The read that answers "what checks this node" also answers what it holds.

### Option C: the fields in the check read

`graph check-node` gains each check's `fields` and the sections.

- Pros. The check already reads the schemas and the store.
- Cons. Name and Description would arrive with the marks, so TL6 could not show them, and TL7 could not keep them. It fails the story's last criterion.

### Option D: the fields in the card read

`graph list-node-concepts`, which already reads the store for the word types, gains the sections and each schema's fields.

- Pros. No new operation.
- Cons. One failure would empty two cards. The read would need the schemas it does not read today, and "where it sits" would also answer "what it holds".

## Decision

We chose **Option A**. It is the only option in which Name and Description stand apart from the check and each part fails on its own, as the story's criteria ask, and it holds every concept's fields for the switch to come.

### Decision 1: a new read, `graph list-node-fields`

- **Input.** `node`, a tapestryKey, and `pov`.
- **What it reads.** `_word.js`'s `wordOf(read, key, { keys: true, schemas: true, json: true })`, as `check-node` reads it, and the store through `storedJsonOf(key)`.
- **Answer.** `{ node, pov, header, json, concepts, sections, schemas }`.
  - `node`: the tapestryKey asked.
  - `header`: whether the node is labelled `ConceptHeader` or `ListHeader`, the labels `_word.js` takes for a concept header.
  - `json`: `held`, `missing` or `unreadable`, as `check-node` answers it.
  - `concepts`: each concept as `{ tapestryKey, name, key }`, by name, as `list-node-concepts` gives them. A concept with no JSON Schema node is here too, so the page has its key for Tier 1.
  - `sections`: with `json` held, each top-level section of the Tapestry JSON named `word`, `conceptHeader` or one of the concepts' keys, as stored. A section the Tapestry JSON lacks is absent. With `json` missing or unreadable, `{}`.
  - `schemas`: one for each JSON Schema node of its concepts, `{ schema: { tapestryKey, name }, concept: { tapestryKey, name, key }, fields }`, by concept name, then schema name, then the schema's tapestryKey, then the concept's, as `check-node` orders its checks. `fields` is the list of Decision 2, or null when the concept has no key or the JSON Schema can't be used: `readSchema` gives a problem or it doesn't compile, `check-node`'s RS11 cases (Decision 9 item 2). *Wording made exact at Test Design (2026-12-12): "`readSchema` gives a problem" alone missed a schema that reads but doesn't compile.*
- **Refusals.** `UNKNOWN_NODE` (404) and `R.UNKNOWN_POV`, as the other three. A store that cannot open fails the read.
- **The point of view** decides nothing, as in the other three (ADR 0005, Amendment 1).
- **`kind: 'read'`, `access: 'owner-and-admins'`.** It writes nothing, to the graph or to the store.

### Decision 2: the fields a JSON Schema names

`_word.js` gains `fieldsNamed(schema, key)`: the keys of `schema.properties[key].properties`, in the JSON Schema's order, when `schema.properties`, `schema.properties[key]` and its `properties` are each an object; otherwise `[]`; and null when `key` is null. That is the reading `describe-concept` gives "declared" (lines 352 and 532), so the Explorer and the product name the same fields. It follows no `$ref` and no `allOf`, as the product does not. Firmware names every section with `properties`.

### Decision 3: `_word.js` and `check-node.js`

- `nodeStatement` returns `(n:ConceptHeader OR n:ListHeader) AS header` beside the node's facts. `list-validation-nodes` answers the node through `R.nodeOf`, which keeps its own fields, so its answer does not change.
- `check-node.js`'s `checkOrder` moves to `_word.js` as `schemaOrder`, unchanged, and both reads take it from there.
- `fieldsNamed` is exported beside `wordOf`.

### Decision 4: the tier, in the pure module

`src/lib/explorerWord.js` gains `tierOf(nodes, seen, check)`. `nodes` are the page read's `validationNodes`, `seen` the concept in view, and `check` `{ answer, failed }`: the check read's answer when it is in, else null, and whether it failed. It answers `{ id, concept }`, `concept` the seen concept's tapestryKey:

1. No row of `nodes` names `seen`: **TL4**. It waits for no mark.
2. The check read failed: **TL7**.
3. The check has not answered: **TL6**.
4. A row of `seen` whose check the answer does not hold (the graph changed between the two reads, so the row reads "No mark", X39): **TL7**.
5. Every check of `seen`'s rows passes: **TL1**. Any fails: **TL2**. Otherwise (none fails, one could not be checked): **TL3**.

The rows pair with their checks through `orderChecks`, so a concept with two JSON Schema nodes takes every one of its checks (the story's call). A check that has not arrived never gives TL3 (B34).

### Decision 5: the fields' rows, in the pure module

`explorerWord.js` gains `fieldsOf(answer, seen, tier, nodes)` and `valueOf(v)`. `answer` is the fields read's answer, `tier` the id `tierOf` gave. Let `k` be the key of `seen` in `answer.concepts`, and `S` `answer.sections`.

- **`valueOf(v)`**: null, which reads "Not set" (X83, "a field with no value"), when `v` is absent or the empty string. Otherwise:
  - text: `{ text }`, as stored, its line breaks kept;
  - a number, true, false or null: `{ text }`, as JSON, in body text, as the story asks;
  - an object: `{ json }`, its JSON, in mono;
  - a list with items: `{ items }`, each item one under another (design guide, Field list), a string as stored, a number, true, false or null as JSON, an object or a list as JSON in mono;
  - an empty list: `{ json: '[]' }`.
- **Tier 1** (TL2, TL3, TL4, TL6, TL7): two rows.
  - For a node with `header`: X93's "Names", with `S.conceptHeader.oNames` for the page to give to `namesLine`, which reads "Not set" when it gives null. Then "Description": the first of `S[k].description`, `S.conceptHeader.description`, `S.word.description` that gives a value.
  - For any other node: X127's "Name", the first of `S[k].name` and `S.word.name` that gives a value, then "Description", the first of `S[k].description` and `S.word.description` that gives a value.
  - A step gives a value when it is neither absent, null nor the empty string, and the page shows it by `valueOf`. A section that is no object gives none. `k` null skips its step.
- **Tier 2** (TL1): `fields`, the `fields` of each schema of `answer.schemas` that matches a row of `nodes` for `seen` by its schema's and its concept's tapestryKeys, in the rows' order, each field once. Then one row for each field, its name in mono and `valueOf(S[k][field])`.
- **A missing section.** With `answer.json` held, `k` not null and `S` holding no section `k`: `noSection: k`. At Tier 2 it stands in place of the rows. At Tier 1 it stands under the two rows.
- **No field named.** At Tier 2, with `noSection` null and no field named (each matching schema's `fields` empty, or null for a concept with no key, Decision 9 item 5): `none: true`. *Wording made exact at Test Design (2026-12-12), to agree with Decision 9 item 5.* The card holds X247 (Decision 8) in place of the rows.
- **Under the card.** `advanced: true` at Tier 1, except TL6, so X128 shows.
- **While the mark has not arrived** (TL6): the Tier 1 rows, with `pending: true`, so the page draws still skeleton rows under them, and no X128.

### Decision 6: the page

A new component, `ui/src/pages/explorer/WordFields.jsx`, holds the tier line, the fields card and X128. `CheckedWord` and `UncheckedWord` render it between `Head` and `Cards`, with `nodeKey`, the page read's `data`, `seen`, and the check read's state (`null` from `UncheckedWord`). It starts its own read, `graph list-node-fields?node={key}&pov=everyone`, with `useReadOne`, once the page read has answered, beside the other two.

| Part | Read | While it reads | When it fails | With nothing to show |
|---|---|---|---|---|
| The tier line | the page read's rows and the check read's marks (`tierOf`) | TL6 | TL7. "Validation nodes" holds X36 with "Try again", as story 5 built | TL4 for a concept with no JSON Schema |
| The fields card | `list-node-fields` (`fieldsOf`) | the title, then the status region with "Reading this word's fields…" (X85's fourth form with `FILLS.wordFields`), then three still skeleton rows. Once it lands and the mark has not: the Tier 1 rows over three still skeleton rows | X43 "The Explorer could not read this word's fields." with "Try again", which repeats this read alone. The tier line still follows the mark | X129 for a missing section; X247 for a JSON Schema that names no field |

- **The tier line** is a `caption` paragraph of its own, in a status region that stands from the word's first render, so a screen reader hears the change from TL6 to the tier. Its concept is semibold through `parts`. The tier name is plain text, with no hint (D58).
- **The fields card** is the Field list piece: the design system's `Card`, as the page's other mounted cards, no wider than `--container-prose`, its title "Fields" (L1) as `h2.h4`, the status region right under it in every state (as `WordConcepts.jsx`), then a table with no heading row. Each row is a `th scope="row"` label and a `td` value. A 1 px `--border-hairline` line stands between rows, the first with none above it. A label of the Explorer's own words ("Name", "Names", "Description") is semibold `body-small`; a field name is `mono`. A value is `body-small` and wraps anywhere; text keeps its line breaks (`white-space: pre-wrap`); JSON is `mono`; a list stands one item under another; "Not set" is `--text-muted`. Under 1024 px, the narrow layout, each row stacks: the label, then its value (R3-NarrowRover). The skeleton rows are the ones R3-PhysicsOutside draws: 48 px high, a 200 px bar and a 32 px bar 16 px high, with the hairline over each, hidden from assistive technology.
- **X129 and X247** are `body-small` sentences in the card, X129's key in mono and its concept semibold.
- **X128** stands under the card, as R3-WordFails draws it, a `body-small` paragraph of plain text until queue story 17 makes it a link (the owner's Q2).
- **A concept header's Names** go through `explorerConcept.js`'s `namesLine`, as the concept's overview gives them.
- **The order of the page:** the head, the tier line, the fields card, X128, "Validation nodes" and "Which concepts it belongs to" (B10). No tab row yet (queue story 11).
- **A page that is no word** (`not-word`, `not-found`, `failed`) shows no tier line and no fields card.

### Decision 7: the story changes at this gate

Two points of the approved story change. The owner ratified both at this gate on 2026-12-12, choosing "One under another" and approving X247:

- **A list value stands one item under another.** The design guide's Field list piece says so, and it binds on looks. The story's criterion 2 and its call "A value's form" said a list shows as its JSON in mono. They now read: a list shows its items one under another, each by the same rule; an object shows as its JSON, in mono.
- **A JSON Schema that names no field** in the section (Decision 2) gives the card X247 at Tier 2, in place of the rows. The story's criterion 2 gains the sentence, and its engineering question on "the fields a JSON Schema names" is answered by Decisions 2 and 5.

### Decision 8: the words

- **WORDS gains**, each by its id and verbatim: TL1, TL2, TL3, TL4, TL6, TL7, L1, X127 (both), X128, X129 and X247. X36, X43, X83, X85, X93 and X133 are there already.
- **FILLS gains** `wordFields` ("this word's fields"), for X85's fourth form and X43: the Product Owner's words in the story.
- **A new string, X247.** Where the card stands with the section held and no field named at Tier 2: "The Explorer finds no field that the JSON Schema of the concept **{concept}** names." The Explorer is the actor, so the sentence stays true for a JSON Schema that names its fields where the product does not look (`$ref`, `allOf`). The owner approved it at this gate on 2026-12-12, as X244 to X246 were approved at A11.14's. If another branch takes X247 first, the next free id serves, and the `prd:` commit says which.
- **The `prd:` commit, before Test Design**, on this branch:
  - `product-team/prd/tapestry-explorer.md`: D61 in Appendix A, with the owner's words and options; §5.11's fields card at Tier 1 and Tier 2 and §6's Word say the card reads the Tapestry JSON (D61); "D1 to D58" in "How to read this document" and Appendix A's lead read "D1 to D61".
  - `product-team/guides/tapestry-explorer-design-words.md`: X247 in §5.12.
  - `product-team/stories-queue.md`: queue story 5 gains a note, "Changed at its planning (2026-12-12, PRD D61)", as story 4 has one for D59.
  - The design guide does not change: its Field list piece already gives the list rule.

  The Tester then reads every expected string from the words file as it stands, as stories 1 to 5 did.

### Decision 9: cases the owner's instance does not show

1. **A concept with two JSON Schema nodes.** Its tier takes every one of its checks (Decision 4), and its Tier 2 rows each field once, in the rows' order (Decision 5).
2. **A JSON Schema the Explorer cannot use** (RS11). Its concept's mark could not be checked, so TL3 and Tier 1; its `fields` is null and never read.
3. **A Tapestry JSON the Explorer cannot read** (RS10). `json` unreadable, `sections` `{}`: TL3, Name and Description "Not set", no X129.
4. **A section that is no object.** It holds no field: at Tier 1 its step is skipped; at Tier 2 each named field reads "Not set". No X129, since the section is there.
5. **A concept with no key.** Tier 1 reads the section **word** alone, and no X129. At Tier 2 `fields` is null, so X247.
6. **An empty string** reads "Not set" at both tiers (X83, "a field with no value"); an empty cell would read as a fault. A held null shows as `null` at Tier 2, as the story asks, and gives no value at Tier 1, so the next step serves.
7. **A field value that holds a link by key** ("tapestry:" and a key) shows as text, as stored, until queue story 10.

## Consequences

- A word's page shows its fields at the tier its own mark decides, with the reason in a line, for the concept in view. The tier and the rows of every concept are in hand, so queue story 9's switch needs no new read.
- The catalog gains one graph read: "At a glance" 86 to 87 operations, "Graph reads" 22 to 23. `docs/STACK.md`'s built count moves from 67 to 68, graph 49 to 50, and its planned count from 86 to 87.
- The loops sweep's entry for `_word.js` adds `graph list-node-fields`, with its call. `_word.js` keeps one variable-length path.
- `check-node`'s order comes from `_word.js`, unchanged.
- The word page sends four reads. The fields read costs what `check-node` costs, about 40 ms at the median inside staging's container (story 5's Evidence), and runs beside it.
- A words gap goes back to the product team at the book's close: X247, which the owner approved here.
- **Firmware reinstall required?** No. No concept changes.

## Implementation notes

Before Test Design:

- A `prd:` commit (Decision 8). The story's two changes (Decision 7) land in the ADR's commit, with the owner's ratification noted.

Server:

- `src/operations/catalog/graph/_word.js`: `header` in `nodeStatement`; `fieldsNamed(schema, key)`; `schemaOrder`, moved from `check-node.js`. Export `fieldsNamed` and `schemaOrder`.
- `src/operations/catalog/graph/check-node.js`: take `schemaOrder` from `_word.js`; drop its own `checkOrder`.
- `src/operations/catalog/graph/list-node-fields.js`: new, one declaration, `kind: 'read'`, `access: 'owner-and-admins'`, inputs `node` (`KEY_PATTERN`) and `R.POV_INPUT`, refusals `UNKNOWN_NODE` and `R.UNKNOWN_POV`, its result schema as Decision 1 gives it. Each schema is read with `_schemas.js`'s `readSchema`, labelled as `check-node` labels it.
- `docs/GRAPH_OPERATIONS_CATALOG.md`: a row for `list-node-fields` under Graph reads, after `list-node-concepts`, and "At a glance". `docs/STACK.md`: the counts.

Page:

- `src/lib/explorerWord.js`: `tierOf`, `fieldsOf`, `valueOf` (Decisions 4 and 5), exported.
- `src/lib/explorerWords.js`: Decision 8.
- `ui/src/pages/explorer/WordFields.jsx`: new (Decision 6).
- `ui/src/pages/explorer/WordPage.jsx`: `WordFields` between `Head` and `Cards` in `CheckedWord` and `UncheckedWord`; the check's state goes to it as it goes to `ValidationNodes`.
- `ui/src/pages/explorer/explorer.css`: the tier line, the field list (prose width, rows, the stacked form under 1024 px, "Not set" muted, the list of values), and the skeleton rows, from the tokens in `explorer-tokens.css`. `.explorer-skeleton-row`, if its look matches R3-PhysicsOutside's, serves as it stands.

Tests, for Phase 3 (the Tester's lane):

- The loops sweep: `_word.js`'s `ops` gain `graph list-node-fields`, with a call; its `paths` stay 1.
- The catalog's counts: `catalog-counts.test.js` checks the stated counts against the rows, so the new row and its two counts move together.
- `check-node`'s suite keeps passing unchanged, since its order does not change.

## Out of scope

- Every place but the Tapestry LMDB as the source of a field (D59, D61). "Advanced", X126 and X128 as a link: queue story 17.
- Links by key in a value, and their captions: queue stories 10 and 23. The switch "Seen from": queue story 9. The tabs: queue story 11. The block X146 and TL2's role words: queue story 12.
- Following `$ref` or `allOf` to the fields a JSON Schema names. The product does not, and firmware needs neither.
- Tier 3, TL8, TL9 and their buttons (open question 47). The hints (D58).
- Caching a tier or a field. The Explorer works each out when the page opens (D57).
