# ADR 0001: A word's readiness checklist, from one read

**Status:** Accepted
**Date:** 2026-12-20
**Story:** `engineering-team/stories/done/node-reduction/1-readiness-checklist.md`

## Context

The story puts a checklist on a word's Advanced, on the "Node reduction" tab, in place of the placeholder sentence the tab shows today. In short, its acceptance criteria:

- **AC1.** The checklist runs its checks when the tab opens, reads "Checking…" while they run, and has "Check again". It changes nothing.
- **AC2.** A first row for the word: its Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas. It fails with no Tapestry JSON. Otherwise it fails when any "This node fits it" row fails, could not be checked when any could not be or there is no JSON Schema, and otherwise passes.
- **AC3.** The JSON Schema nodes with a validation thread to the word, the same nodes in the same order as the word page's card "Validation nodes", each named with its concept.
- **AC4.** Six rows for each JSON Schema node: its Tapestry JSON is in the Tapestry LMDB; it is a usable JSON Schema; it fits its own JSON Schemas (one level); this node fits it; then two property tree placeholders. Every row that uses a JSON Schema reads it from that JSON Schema node's Tapestry JSON, and from nowhere else (the owner's answers 3 and 8).
- **AC5.** The word page's three marks (W3), a one-line reason for every row that doesn't pass, and a failing row's findings folded under it, closed at first.
- **AC6.** Reading, failure, not found and refusal as on the other Advanced tabs.

### What exists

- **The JSON Schema nodes and their order.** `graph list-validation-nodes` (`src/operations/catalog/graph/list-validation-nodes.js:90-112`) takes a node's concepts and JSON Schema nodes from `_word.js`'s `wordOf` (`src/operations/catalog/graph/_word.js:121-148`), then orders the concepts with `_conceptParts.js`'s `conceptOrder` over `placementGraph` (B11's order). The word page's card "Validation nodes" lists that answer's `validationNodes`.
- **One check of a node against one JSON Schema node.** `_check.js`'s `checkOf(s, concept, stored)` (`src/operations/catalog/graph/_check.js:120-147`) is the check behind the word page's marks (`graph check-node`) and the Elements table's (`graph check-elements`). It reads the schema from the text `s.json` through `_schemas.js`'s `readSchema` (`src/operations/catalog/graph/_schemas.js:152-163`), which takes the document's `jsonSchema` section, or else the whole object, and drops `$schema`. It compiles once per schema text through `validatorFor` (`_check.js:86-100`), then follows D59's four rules. Today `check-node` hands it the schema node's json tag.
- **A node's Tapestry JSON.** `_word.js`'s `storedJsonOf(key)` (`_word.js:210-218`) reads the Tapestry LMDB's entry for a key: `{ json }`, `{ problem, missing: true }` or `{ problem }`.
- **Words for a check.** `src/lib/explorerWord.js`'s `markOf` and `reasonsOf(check, answer, WORDS)` turn a check into a mark and reason sentences. `ui/src/pages/explorer/ValidationNodes.jsx` shows them, with `Mark.jsx` drawing the pill: "Passes" an emerald pill with a filled circle, "Fails" a red pill with a filled diamond, "Could not be checked" a hollow grey pill with a ring.
- **The tab.** `ui/src/pages/explorer/AdvancedPage.jsx` renders `AdvancedShell`. The uncommitted placeholder adds the third tab (`ADVANCED_TABS` gains `reduction`, `X198` gains "Node reduction") and a `NodeReduction` card holding `X269`. `StoredJsonTab.jsx` is the pattern for a tab with its own read.

### Constraints

- **The Explorer only reads (D3).** No verdict is kept (D57; CLAUDE.md, principle 3). Every Explorer read sends `pov=everyone` (D2).
- **The graph concepts read** are `39998:<SBA>:json-schema`, `39998:<SBA>:word`, and the class thread's `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set` and `39998:<SBA>:class-thread`. On the local instance (2026-12-20), json-schema's header has its own JSON Schema node (`IS_THE_JSON_SCHEMA_FOR` in `/api/concept-graph/node/39998:<SBA>:json-schema/neighbors`). So every JSON Schema node is a word with validation nodes of its own, which the third row needs. No concept changes.
- **The schema copy (answers 3 and 8).** `checkOf`'s rules are kept, but the text it is handed changes: here it is the JSON Schema node's Tapestry JSON, never its json tag. The word page, the Elements table and the Nodes tab's validation column stay on the json tag.
- **"This node fits it" when the word has no Tapestry JSON** could not be checked (AC4), where `checkOf`'s rule 2 says fails. The first row carries that failure, once (AC2).

## Options considered

### Option A — One new read, `graph check-reduction-readiness`, that works out every row

A new operation answers the whole checklist for one word in one call. The server composes `wordOf`, `conceptOrder`, `storedJsonOf`, `readSchema`, `validatorFor` and `checkOf`, and gives each row its outcome and cause. A pure module turns the answer into marks and words, and a tab component draws it.

- **Pros:** one request; the rules for every row live in one place, a node suite drives them over the existing fakes, and any client gets the same verdicts; every verdict comes from `checkOf`, so the rules stay those of the word page's marks; the tab stays a renderer.
- **Cons:** a new catalog operation (one more read to document and count); some of `check-node`'s composition is repeated rather than shared.

### Option B — Compose in the browser from existing reads, with a `schemaFrom` input on `check-node`

The tab calls `list-validation-nodes` for the word, then `check-node?schemaFrom=tapestryJson` for the word and for each JSON Schema node, and `describe-stored-json?place=lmdb` for each JSON Schema node to learn whether its Tapestry JSON exists.

- **Pros:** no new operation.
- **Cons:** 2 + 2N requests per opening, and again per "Check again"; "It is a usable JSON Schema" has no read today and would need another input or output; the row rules (blocking, the first row's roll-up, the word with no Tapestry JSON) would live in the browser, where only the render suites test them; and a new input on `check-node` touches the read behind three shipped places.

### Option C — Extend `describe-stored-json`

Add the schema rows to the Stored JSON tab's read.

- **Cons:** that read inspects one node's three stored places. Bolting on a walk over other nodes' Tapestry JSON blurs it, and the Stored JSON tab would pay for a checklist it never shows.

## Decision

We chose **Option A**. It is one request, it puts every row's rule where a node suite can pin it, and it judges with `checkOf` itself, so the only change from the word page's verdicts is the schema copy the owner chose (answers 3 and 8). We trade away a smaller catalog: one more graph read.

### Decision 1 — The operation

`graph check-reduction-readiness`, a `read`, `access: 'owner-and-admins'`, served at `GET /api/tapestry/graph/check-reduction-readiness`. Its inputs are `node` (a tapestryKey, `KEY_PATTERN`) and `pov?`, and its refusals `UNKNOWN_NODE` and `R.UNKNOWN_POV`, as `check-node`. No paging. It opens no write transaction and writes nothing to the store.

Its answer:

```
{
  node: <tapestryKey>,
  pov: { name, observer, cutoff, scored },
  json: 'held' | 'missing' | 'unreadable',                     // the word's Tapestry JSON
  word: { outcome, cause, failing, unchecked, total },          // the first row (Decision 3)
  schemas: [{                                                   // AC3's order (Decision 2)
    tapestryKey, name, concept: { tapestryKey, name, key },
    tapestryJson: { outcome, cause },                           // row 1
    usable:       { outcome, cause, problem },                  // row 2
    ownSchemas:   { outcome, cause, failing, unchecked, total, checks: [CHECK] },   // row 3
    nodeFits:     { outcome, cause, blockedBy, check: CHECK | null },               // row 4
  }],
}
```

`outcome` is always `passes`, `fails` or `unchecked`. `CHECK` is `_check.js`'s answer schema, so `reasonsOf` reads these checks as it reads the word page's. The two property tree rows aren't in the answer: they are words only (Decision 5).

### Decision 2 — Which JSON Schema nodes, and in what order

They are `list-validation-nodes`'s rows. `wordOf(read, node, { keys: true, schemas: true })`, then `conceptOrder` over `placementGraph`, then the sort at `list-validation-nodes.js:105-107`: by the concept's place, then `nameOrder`. A concept with two JSON Schema nodes gives two entries. Each entry's `concept` carries `key` (from `keys: true`), which `checkOf` and `reasonsOf` use.

### Decision 3 — How each row is worked out

Here, "the schema text" of a JSON Schema node means its Tapestry JSON, read with `storedJsonOf`. It must hold a `jsonSchema` member that is an object, and the text handed on is `JSON.stringify({ jsonSchema: <that member> })`. That guards `readSchema`'s fallback to "else the object itself": that fallback would compile a whole Tapestry JSON as a schema, and with ajv's `strict: false` it would pass almost anything.

| Row | Passes | Fails | Could not be checked |
|---|---|---|---|
| 1 `tapestryJson` | `storedJsonOf` gives `json` | `missing` (cause `missing`) or `problem` (cause `unreadable`) | never |
| 2 `usable` | the `jsonSchema` member is an object, `readSchema` reads it, and `validatorFor` compiles it | no such member (cause `no-section`), or `readSchema` or the compile gives a problem (cause `no-compile`, with `problem`) | row 1 fails (cause `blocked`) |
| 3 `ownSchemas` | every check passes | any check fails (cause `checks`) | row 1 fails (cause `blocked`); the JSON Schema node has no validation node of its own (cause `no-schemas`); otherwise any check could not be checked (cause `checks`) |
| 4 `nodeFits` | `check.outcome` is `passes` | `check.outcome` is `fails` | row 1 or row 2 fails, or the word's Tapestry JSON is missing or unreadable: cause `blocked`, with `blockedBy` (`tapestryJson`, `usable` or `word`, the first that holds), and no `check`; otherwise `check.outcome` is `unchecked` |

- **Row 3's checks.** The JSON Schema node's own JSON Schema nodes come from `wordOf(read, schemaKey, { keys: true, schemas: true })`. Each is checked with `checkOf({ tapestryKey, name, json: <its schema text> }, concept, <the JSON Schema node's storedJsonOf>)`, sorted with `_word.js`'s `schemaOrder`. If an own JSON Schema node's schema text can't be had (no Tapestry JSON, no `jsonSchema` member), its check is built as `checkOf` builds an unusable one: `outcome: 'unchecked'`, `cause: 'schema'`, and a `problem` in words that name that node. One level: those schemas get no rows of their own.
- **Row 4's check** is `checkOf({ tapestryKey, name, json: <the schema text> }, concept, <the word's storedJsonOf>, { noDocument })`. `noDocument` is worked out as `check-node.js:67-75` works it out, so a relationship record reads as the word page reads it.
- **The first row (`word`).** `total` is the number of entries; `failing` and `unchecked` count the row-4 outcomes. It fails with cause `no-json` when the word's Tapestry JSON is missing. It could not be checked with cause `unreadable-json` when what the store holds can't be read (D59's rule 3), and with cause `no-schemas` when `total` is 0. Otherwise it fails with cause `schemas` when `failing > 0`, could not be checked with cause `schemas` when `unchecked > 0`, and else passes.
- **Reads per call:** each Tapestry JSON is read once per call (a `Map` by key), and each schema text is compiled once (`validatorFor`'s cache). A word with N JSON Schema nodes costs `wordOf` once for the word and once for each of the N, `placementGraph` once, and at most 1 + N + (own schema nodes) store reads.

### Decision 4 — `validatorFor` is exported

`_check.js` exports `validatorFor` next to `checkOf`, so row 2's compile and row 4's check share one cache entry. Nothing else in `_check.js` changes, so `check-node`'s and `check-elements`' answers are byte for byte as before.

### Decision 5 — The property tree rows are words only

Rows 5 and 6 are fixed in the browser: the mark "Could not be checked" and X279's sentence. The read says nothing of them, so when they are designed, the answer grows a member and nothing has to be taken back out.

### Decision 6 — The tab

`ui/src/pages/explorer/NodeReductionTab.jsx` replaces the placeholder `NodeReduction` card. `AdvancedShell` renders `<NodeReductionTab nodeKey title onReadStatus />` for `activeTab === 'reduction'`. It follows `StoredJsonTab.jsx`'s reading pattern:

- **The read.** `readAnswer('/api/tapestry/graph/check-reduction-readiness', { node, pov: 'everyone' })` runs on mount, and again on "Check again" through a run counter.
- **Reading.** A card with `Status` captioned X104[0] ("Checking…", which the word page already uses) and `Bars`.
- **Failure.** `FailurePanel` titled `fill(WORDS.X43, { name: FILLS.thisNode })` with "Try again", as `NodeProperties` does.
- **Not found and refusal.** 404 `unknown-node` shows `<NoNode heading={false} />`, and 401 or 403 goes to `onReadStatus`.
- **The answer.** One card:
  - The first row, then X273 as an `h2`, then one entry per JSON Schema node, or X274 when there is none.
  - An entry is the JSON Schema node's name, as a link through `useTrailLinks().link` (unnamed: X84), then its concept's name as semibold plain text, as a row of "Validation nodes" shows them. Under it stands an ordered list of its six rows.
  - A row is: `Mark`, its label, then its one-line reason when it doesn't pass.
  - A failing row with findings has a fold button, "Show details" (`SHOW_DETAILS`, the word page's own words), with `aria-expanded`, closed at first.
  - Row 4's fold holds `reasonsOf(check)`'s sentences, as `ValidationNodes.jsx`'s `Reasons` draws them. Row 3's fold holds, for each own check that doesn't pass, its JSON Schema node as a link, its concept, and its `reasonsOf` sentences.
- **"Check again"** is a `Button` (`ds/Button`) under the card. It is disabled while a read runs.

The mapping from answer to marks and words lives in a new pure module, `src/lib/explorerReduction.js`, aliased `@tapestry/explorerReduction` in `ui/vite.config.js` and listed in its `build.commonjsOptions.include`, as `explorerAdvanced` is:

- `rowsOf(answer, WORDS)` gives `{ word: { mark, label, line }, schemas: [{ tapestryKey, name, concept, rows: [{ id, mark, label, line, check?, checks? }] }] }`.
- A `line` is the reason's words with their fills, or null when the row passes.

### Decision 7 — Words

The story's words keep the text the owner approved. "Checking…" is X104[0], which already exists, so it needs no new id. The tab uses W3, `SHOW_DETAILS`, X84, X43 and `reasonsOf`'s RS sentences as they stand.

X269, the placeholder's sentence, is retired before it ships: it leaves the words file and the design words guide. The new strings are a new section of the guide, **5.22 Node reduction**, with ids from X270. Strings marked *new* are this ADR's; the owner approves them at this gate, or gives his wording.

| Id | Where | Text | |
|---|---|---|---|
| X270 | the first row | "This node's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas" | story |
| X271 | the first row's reason: `no-json` · `unreadable-json` | "The Tapestry LMDB holds no Tapestry JSON for this node." · "The Tapestry LMDB holds something for this node that can't be read as JSON." | story · *new* |
| X272 | a roll-up's reason, first row and row 3: some fail · some could not be checked | "It fails {n} of its {m} JSON Schemas." · "{n} of its {m} JSON Schemas could not be checked." | story · *new* |
| X273 | heading of the list | "JSON Schemas with a validation thread to this node · {n}" | story |
| X274 | the list, and the first row's reason, when there is none | "No JSON Schema has a validation thread to this node." | story |
| X275 | the six rows' labels | "Its Tapestry JSON is in the Tapestry LMDB" · "It is a usable JSON Schema" · "It fits its own JSON Schemas" · "This node fits it" · "It has a property tree" · "Its property tree and it match" | story |
| X276 | row 1's reason: `missing` · `unreadable` | "The Tapestry LMDB holds no Tapestry JSON for this JSON Schema." · "The Tapestry LMDB holds something for this JSON Schema that can't be read as JSON." | *new* |
| X277 | row 2's reason: `no-section` · `no-compile` | "Its Tapestry JSON has no jsonSchema section." · "Its jsonSchema section can't be used as a JSON Schema: {problem}" | *new* |
| X278 | the reason of a row an earlier row blocks | "Could not be checked until “{row}” passes." | *new*. {row} is X275[0], X275[1] or X270 |
| X279 | rows 5 and 6 | "Not checked yet. This check is still to be worked out." | story |
| X280 | the button | "Check again" | story |
| X281 | row 3's reason: `no-schemas` | "No JSON Schema has a validation thread to it." | *new* |
| X282 | row 4's reason when it fails | "This node's Tapestry JSON doesn't fit it." | *new* |

{problem} in X277 is the compile's own words, in mono.

### Decision 8 — The marks

AC5 binds the word page's marks, so the tab draws `Mark.jsx` unchanged. The owner's "green checkmark" is the emerald "Passes" pill with its filled circle, beside the red "Fails" pill with its diamond and the grey "Could not be checked" ring. A literal ✓ or ✗ would change the Explorer's one mark for every page that shows one. That would be a design guide change, outside this story.

## Consequences

- **What this enables.** The checklist from one call, its rules pinned by a stack-free suite, and an answer the later reduction steps can grow: whether a node is already reduced, then the reduction itself.
- **What it constrains.** While a JSON Schema node's json tag and its Tapestry JSON differ, this tab and the other places that show marks can disagree. The owner accepted this (answer 8). The tab's row 1 and row 2 show the Tapestry JSON side of it.
- **Follow-ups.** The property tree rows, once the owner has discussed them. Moving every mark onto the Tapestry JSON is a story of its own, if he wants it.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **Before building:** merge `origin/staging` into `feat/explorer-node-reduction-tab`. It was 15 commits ahead on 2026-12-20, and none of them touch these files.
- **`src/operations/catalog/graph/check-reduction-readiness.js`** (new). The operation of Decisions 1 to 3, with its declared `result` schema, reusing `CHECK` from `_check.js`. It requires `wordOf`, `nameOrder`, `schemaOrder`, `storedJsonOf`, `isRelationshipRecord` and `UNKNOWN_NODE` from `_word.js`; `placementGraph` and `conceptOrder` from `_conceptParts.js`; `readSchema` from `_schemas.js`; `checkOf`, `validatorFor` and `CHECK` from `_check.js`; and `R` from `../../reads`. The loader picks it up by its file name.
- **`src/operations/catalog/graph/_check.js`.** Add `validatorFor` to `module.exports` (Decision 4).
- **`docs/GRAPH_OPERATIONS_CATALOG.md`.** "At a glance (109 operations)", "Graph reads (45)" with `check-reduction-readiness` after `check-node` in its list, and a §1 row after `check-node`'s naming this story and ADR. Recount before the merge, because a parallel story's bump merges silently (`test/operations/catalog-counts.test.js` pins the row).
- **`src/lib/explorerReduction.js`** (new, CommonJS, no dependencies). `rowsOf` (Decision 6).
- **`ui/vite.config.js`.** Alias `@tapestry/explorerReduction`, and list it in `build.commonjsOptions.include`.
- **`ui/src/pages/explorer/NodeReductionTab.jsx`** (new). Decision 6.
- **`ui/src/pages/explorer/AdvancedPage.jsx`.** Render `NodeReductionTab` for `reduction`. Remove the placeholder `NodeReduction`. Its header comment names `NodeReductionTab`.
- **`ui/src/pages/explorer/explorer.css`.** A block for the checklist (the row list, a row's mark, label and line, the fold), from tokens only. No `.dark .explorer` selector, and every brace closed (AP9, AP10).
- **`src/lib/explorerWords.js` and `product-team/guides/tapestry-explorer-design-words.md`.** Retire X269. Add X270 to X282 (Decision 7) as section 5.22, and give 5.22 its line in the guide's section list. X198 keeps its three tabs, and `ADVANCED_TABS` keeps `reduction`.
- **Tests (Phase 3, the Tester's).**
  - A suite for the operation under `test/operations/graph/`, over `test/helpers/wordGraph.js`'s seed with store entries for JSON Schema nodes, run by `test/operations.test.js`, with `check-node.test.js`'s shape (listing, rows, refusals, the declared result, only-reads).
  - A row in `catalog-counts.test.js`.
  - A lib suite for `rowsOf`, with its alias check.
  - The tab's render tests, where AP11's placeholder assertions give way to the checklist.
  - The words checks AL1 holds today.
- **Run tests only through the safe wrapper** (curl and docker stubbed, a dead `BRAINSTORM_CONF_PATH`), never the full `npm test`. The local instance is the agent-memory instance.

## Out of scope

- The property tree rows' logic (answers 5 and 6).
- Whether a node is already reduced, reducing it, and any write.
- The other places that show marks, which stay on the json tag (answer 8).
- A ✓ or ✗ glyph for the marks (Decision 8).
- Checking a JSON Schema node's own JSON Schemas' JSON Schemas (one level, answer 4).

## Amendment 1 (2026-12-20, Test Design): what the Tester found unpinned

**Status:** Ratified by the owner at the Test Design gate, 2026-12-20.

The Tester's plan (`engineering-team/stories/done/node-reduction/1-readiness-checklist.test-plan.md`, "Unclear or contradictory") names points that Decisions 3, 6 and 7 leave open. This amendment settles each one.

1. **A relationship record with no JSON document.** As Decision 3 stood, `noDocument` could never take effect. A word with no Tapestry JSON blocks row 4 before `checkOf` runs, so the first row failed `no-json`, while the word page reads such a record as could not be checked (`no-document`). That breaks answer 1. Now, when the word's Tapestry JSON is missing and `noDocument` holds (worked out as `check-node.js:67-75` does), the first row could not be checked, with cause `no-document`. Its line is the word page's own RS9, "This word holds no JSON document.", so no new words are needed. Row 4 stays blocked by `word`. The `{ noDocument }` option on row 4's `checkOf` call goes, since it can never be reached.
2. **A `jsonSchema` member that isn't an object** gives row 2 fails, cause `no-section`, as Decision 3's guard says.
3. **The null fields.** On a row that passes, and on a row 4 that runs, `cause`, `problem` and `blockedBy` are null. A row that runs and fails, or could not be checked for cause `checks`, keeps the cause Decision 3 gives it. `problem` is a string only with `no-compile`. On a blocked row 3, `failing`, `unchecked` and `total` are 0 and `checks` is empty.
4. **Row 4 never meets `checkOf`'s own could-not-be-checked outcomes.** Each of their causes is blocked first: `schema` by row 2, and `unreadable-json` and `no-document` by `word`. So X278 is the only line a could-not-be-checked row 4 needs.
5. **Row 3's fold** stands whenever any of its own checks doesn't pass, whether it fails or could not be checked. A row 3 that could not be checked for cause `checks` folds its own checks, so the reason for each shows.
6. **Row ids** are the Implementer's to name. They must be six distinct ids, the same in every entry.
7. **The guide's totals.** The Implementer also updates the design words guide's line that counts the ids ("X1 to X268") and its sentence that counts the groups ("twenty-one groups"), so that they cover section 5.22. The note on the guide's RS9 row that no word page shows it has been wrong since tapestry-explorer-connections #7, and this tab shows it too, so the Implementer corrects that note as well.
