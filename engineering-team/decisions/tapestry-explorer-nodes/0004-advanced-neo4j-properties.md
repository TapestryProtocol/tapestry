# ADR 0004: Advanced, "Neo4j properties": an `advanced` address parameter, one new read and an Advanced shell in the node page

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.md` (Loom A11.17)

## Context

Queue story 17 opens "Advanced" (P11, B21) with its head and its first tab, "Neo4j properties". Today "Advanced" is quiet plain text in three places, and nothing opens:

- `ui/src/pages/explorer/WordTabs.jsx:27`, the end of the tab row of a word and of a node that is not a word (tag node, person node, placeholder, node outside every concept);
- `ui/src/pages/explorer/WordPage.jsx:121`, alone on a change entry (`NonWordShell`);
- `ui/src/pages/explorer/WordFields.jsx:310`, X128 under a Tier 1 fields card.

What the codebase already gives:

- **One page shell for every node** (`WordPage.jsx`, `OneWord`). It reads `graph list-validation-nodes` and, for a node that is not a word, `graph describe-non-word` (ADR 0002 Decision 5, ADR 0003 Decision 3). It reports the node to the trail with `here()`. It renders a word's head (`Head`: the kind line from `kindLine` or `partHead`, the title, the switch, the sentence) or `NonWordHead`, then `WordTabs` and the child route.
- **Addresses and the trail** (ADR tapestry-explorer-connections/0001; `src/lib/explorerAddress.js`, `src/lib/explorerTrail.js`, `ui/src/pages/explorer/useTrail.js`). `pageOf` reads a node page from the path `/explorer/node/{key}[/relationships]` and the query (`from`, `route`). The trail is built from the route and the page's own step only, so a query parameter that is neither `from` nor `route` adds no step. `tabTo` and `useTrailLinks().nodeTab` write a node's address on another tab with its route and `from` kept.
- **The address guard** (ADR tapestry-explorer-connections/0005 with its Amendments 1 to 3): `nodeAddressOf` reads every `/explorer/node/...` path before the page reads. A segment after the key other than `relationships` is "more", and the guard moves it to the word's address.
- **"Copy link"** (`CopyLink.jsx`, ADR tapestry-explorer-connections/0001 Decision 5, Amendment 2): X13, X14 for two seconds, X15 beside the button on refusal, forgotten at another address.
- **No read answers a node's raw properties.** `graph describe-node` answers its labels (up to 20), its tags other than json with values cut at 2,000 characters, and much more (concepts and fits, provenance, relationships), but no raw property and no Neo4j id. `graph describe-non-word` answers chosen fields of the five kinds that are not words. Operations read Neo4j's id only as `elementId` (`src/operations/reads.js:247`, `brain-rules/r0.js`); none calls the deprecated `id()`.
- **The author keys.** `src/operations/reads.js` has `ownerKey()` (the owner's hex pubkey from config) and `ownKeys()` (the assistant's, from `getOwnerAssistantPubkey()`, and the owner's). Nothing answers the assistant's key alone.

Facts from the owner's instance (story, Planning evidence): at most 12 properties and 17 tag nodes on a node; a json tag node's `value` up to 409,029 characters and a change entry's `changes` up to 45,599; `created_at` and `tapestryJsonUpdatedAt` hold seconds; a person node holds only `pubkey` and `tapestryKey`.

No concept is touched: the story reads nodes, labels, properties and `HAS_TAG` only.

## Options considered

### Option A: a query parameter `advanced`, one new read `graph describe-properties`, and an Advanced shell inside the node page

Advanced's address is the node's own path with `advanced={tab}`, B24's proposed spelling (`?advanced=stored` for "Stored JSON"). `OneWord` keeps its reads for the head and, when the parameter is present, renders an Advanced shell in place of the head, the tab row and the child route. The shell reads one new catalog read, `graph describe-properties`, for the tab's body.

- **Pros:** the path does not change, so `nodeAddressOf`, the guard of ADR connections/0005, `pageOf`'s kind and the route table stay as they are. The trail is the node page's trail by construction (B13 rule h). The head reuses the reads and the kind-line code the node page already runs. One read gives the whole tab, and agents get it too.
- **Cons:** one more catalog read, so the catalog's counts move (and a parallel story's bump can merge silently). Advanced is a mode of `OneWord`, not a route of its own.

### Option B: a path segment, `/explorer/node/{key}/advanced` (and `/advanced/stored` later), as a child route

- **Pros:** a path names a page the way the other tabs do.
- **Cons:** `nodeAddressOf` reads three segments after `node` as "more" and moves them to the word's address, so the guard's grammar (Amendments 1 to 3 of ADR connections/0005, six review rounds) changes. `pageOf` answers no kind for four or five segments, so rule h needs new code in the trail. The child route would still need the shell to swap the head, which is all Option A does.

### Option C: no new read: widen `graph describe-non-word` (or `graph describe-node`) to answer raw properties

- **Pros:** no count bump.
- **Cons:** `describe-non-word` answers the kinds that are not words. A word's page never calls it, and it would have to answer every node. `describe-node` is an agent's read of a dozen sub-reads (concepts and fits, provenance, relationships), caps tag values at 2,000 characters, leaves out the json tag node and answers no raw property. Both would carry a second purpose, and the page would pay for the rest on every Advanced.

## Decision

We chose **Option A**.

### Decision 1: the address

- `src/lib/explorerAddress.js` gains `ADVANCED_TABS = ['properties']` and `advancedOf(search)`: `null` when the query has no `advanced` parameter; the value when it is one of `ADVANCED_TABS`; otherwise `ADVANCED_TABS[0]`. Story 18 adds `'stored'`. Until then `?advanced=stored`, or any other value, opens "Neo4j properties", as B24 has an address the Explorer cannot read open what it names.
- `pageOf` adds `advanced: advancedOf(search)` to a node page. Its `kind`, `key`, `tab`, `from` and `route` are unchanged, so the trail of Advanced is the node page's trail, with no step added (B13 rule h).
- `explorerTrail.addressOf` takes `target.advanced` for a node: the query is `from`, then `advanced`, then `route`. So Advanced keeps the route and the concept the word is seen from, and "Copy link" in the context row copies an address that opens Advanced again.
- `useTrailLinks()` gains `advanced(nodeKey, from, tab = 'properties')`: on the node in view, `addressOf({ node, from: from || page.from, advanced: tab }, page.route || [])`; otherwise the address with no route. `PLAIN` gains the same with no route. A press is a router link, so it adds a history entry, and the browser's Back returns.
- Advanced always writes the node's own path. An arriving address with `/relationships` and `advanced` opens Advanced too.
- **"Back to {name}"** (X197) is `nodeTab('overview', nodeKey, keptFrom)`: the node's page on "Overview", its route and `from` kept. `addressOf` writes no `advanced` for it.

### Decision 2: the read `graph describe-properties`

New declaration `src/operations/catalog/graph/describe-properties.js`, with its suite under `test/operations/graph/`:

- `kind: 'read'`, `access: 'owner-and-admins'`, inputs `{ node: keyInput("The node's tapestryKey") }`. It takes no `pov`. It answers the one node its caller names, as the graph stores it, and tag nodes record no author, so no point of view leaves anything out (catalog, read conventions: "The node a read is about is never left out").
- It matches `(n:TapestryNode {tapestryKey: $key})` with change entries included. With no match it refuses `unknown-node` (404), as `describe-non-word` does.
- One statement reads the node: `R.nodeColumns('n')`, `labels(n) AS labels`, `[k IN keys(n) | [k, n[k], valueType(n[k])]] AS properties`, `elementId(n) AS elementId`, and the kind flags it needs (`n:NostrUser`). A second reads the tag nodes: `MATCH (n)-[:HAS_TAG]->(t:TapestryNode)` with `t.tapestryKey`, `t.type`, the first 80 characters of `t.value` when it is a string, and `size(t.value)`.
- **The answer:**
  - `node`: the five facts (`R.nodeOf`).
  - `labels`: as `labels(n)` gives them, unsorted ("as stored").
  - `author`: `{ as, pubkey }`. `pubkey` is the node's `pubkey` property, a non-empty string, else `null`. `as` is `'assistant'` when it equals the instance's assistant key, else `'owner'` when it equals the owner's key, else `'another'`, and `'none'` with no pubkey. Both keys are read at runtime: a new `R.assistantKey()` (`hexKey(getOwnerAssistantPubkey())`, which `ownKeys()` then uses) and `R.ownerKey()`. The comparison is in lower case. A person node answers `'none'` with `pubkey: null`, whatever it holds: its key is the person it stands for, not an author (the owner's answer, Q3). A tag node and a change entry hold no `pubkey`, so they answer `'none'`.
  - `tags`: `{ total, items }`, each item `{ tapestryKey, type, preview, length, workedOutName }`. `preview` holds the first 80 characters of the value (null for no value), and `length` the whole length. So a json tag node's 409,029 characters never cross the wire for this node. `workedOutName` comes from `workedOutNameFor` in `_nonWord.js`, with this node's name, so the words match the tag node's own page and the Nodes table (W7). Order: by `type`, then by the tag's `tapestryKey`. The graph keeps no order of tags, and the drawing's order is neither creation nor type. Every tag node is listed, with no paging: 17 is the most on the owner's instance.
  - `properties`: every property, `{ name, value, type }`, sorted by name in code-unit order. `type` is Neo4j's `valueType`, such as `"STRING NOT NULL"`. `value` is the stored value, whole: a string, a number, a boolean, or a list of them. A temporal or spatial value, which `toJS` would leave as a driver object, is answered as its string form.
  - `neo4jId`: Neo4j's own id (Decision 6).
- Changes nothing. It opens no write transaction.

### Decision 3: the Advanced shell in the node page

In `WordPage.jsx`, `OneWord` reads `advancedOf(location.search)`.

- **While the head reads**, the status caption reads "Reading this node…" (X85's fourth form with `FILLS.thisNode`) in Advanced, and "Reading this word…" on the node page as today. A failure, the not-found card and the refusal stay as they are.
- **Once the head reads in Advanced**, for a word (checked or not) and for a node that is not a word, `OneWord` renders `<AdvancedShell>` in place of `CheckedWord`, `UncheckedWord` or `NonWordShell`. So Advanced sends no `check-node` read, renders no child route (no Overview or Relationships read) and shows no switch, no tier line and no mark. The `here()` report and the `from` rewrite run as before.
- **The head** (`AdvancedHead`, new in `ui/src/pages/explorer/AdvancedPage.jsx`) holds the node's own kind line, its title, the caption X84 where its page shows one, the link "Back to {name}" (X197) beside the title as R3-AdvancedNeo4j draws it, and X196 under them. A word's kind line comes from the code `Head` uses today (`kindLine`, `partHead`, K19), moved into one function in `WordPage.jsx` that both call. A node that is not a word takes `nonWordMeta(data).kindId`, its title and its caption from the rules `NonWordHead` uses, moved into one function that both call. So the kind line and the title match the node's page.
- **The tab row** shows for a word only (B21; the owner's answer, Q2). It is a `nav` named by L4: "Neo4j properties" (X198[0]) as a link to its own address, with `aria-current="page"` and the current-tab look, then "Stored JSON" (X198[1]) as quiet plain text, in the style the plain "Advanced" has today. A node that is not a word has no tab row.
- **The body** is `<NodeProperties nodeKey>`, a part that reads `graph describe-properties` with `useReadOne`. While it reads, a caption "Reading this node…" over `Bars`. When the read fails, a `FailurePanel` with "The Explorer could not read this node." (X43) and "Try again", which reads again. A 404 `unknown-node` (the node went between the two reads) shows the not-found card. A 401 or 403 goes to the gate through `onReadStatus`.

### Decision 4: "Neo4j properties"

`NodeProperties` draws, top to bottom, as R3-AdvancedNeo4j and R3-AdvancedTagNode draw them:

1. **A field list** (a table with no heading row, in a card no wider than the prose container, labels semibold `body-small`):
   - "tapestryKey" (X199[0]): the key whole in mono, then "Copy key" (X199[1]).
   - "Address of this node" (X199[2]): the short address in mono, `${window.location.origin}/explorer/node/{key}` (the form the catalog's "A node's link, for a person" gives, D62), then "Copy link" (X13), and under them X200.
   - "Labels" (X199[3]): each label as a `SquareTag`, in the order the read answers.
   - "Author on record" (X199[4]): X201's value for `author.as`, then the key cut to 8 characters and "…" (`cutPubkey`) in mono where `author.pubkey` is set, then X202 as a caption, under every value.
   - "Tag nodes · {n}" (X199[5], `{n}` = `tags.total`): only when `tags.total > 0` (R3-AdvancedTagNode). Each entry is a router link to the tag node's page through `useTrailLinks().link({ node }, { name })`, whose words are `workedOutName` (W7 with X84 for `{name}` when the read gives none). Under it, the preview in mono, with "…" after it when `length > 80`. The json tag node's entry (`type === 'json'`) draws no value. Where an entry draws the value, the link's `aria-label` is L25: its words, " · ", then the value as drawn.
2. **The table of raw properties**: a table card with the headings "Property" and "Value" (X203) at 30% and 70%, no sort. Each row: the name in mono as a row header, the value in mono, wrapping anywhere. The last row is "Neo4j id" (L23) in `body-small`, its value in mono, with X204 as a caption under it.

The rules for a value are pure functions in a new module `src/lib/explorerAdvanced.js` (Decision 7):

- **Its text:** a string as stored; a number as JavaScript writes it; a boolean as `true` or `false`; a list as JSON text.
- **A timestamp:** a property whose value is a finite number and whose name is `created_at` or ends in `_at` or `At`. It shows the stored number, then, in a caption under it, the readable date: the day without a leading zero, the month's first three letters (`MONTHS`), the year, then the hour and minute in UTC, as in "19 Nov 2026, 17:41 UTC". The value counts as seconds below 100,000,000,000 and as milliseconds from there. On the owner's instance both such properties hold seconds.
- **A long value:** its first 300 characters, then "Show all", and "Show less" once open (X70), one toggle per row (the owner's answer, Q1; `previewTagValue`'s 300). The name never cuts.

### Decision 5: "Copy key" and "Copy link"

The clipboard logic of `CopyLink.jsx` moves into a new `CopyText.jsx`, `({ label, text, at })`. `text` is a string or a function called at the press. It shows X14 for two seconds after a write that resolves. On a refusal, or a browser with no clipboard, it shows X15 beside the button until the next press or until `at` changes. `CopyLink` becomes `<CopyText label={X13} text={() => window.location.href} at={address} />`, its behavior and markup unchanged. Advanced uses `<CopyText label={X199[1]} text={key} at={key} />` and `<CopyText label={X13} text={shortAddress} at={key} />`.

### Decision 6: "Neo4j id" shows Neo4j's element id

The row "Neo4j id" (L23) shows `elementId(n)` whole, such as `4:48890623-5340-4776-a924-86eff079a7b4:5174` for the node R3-AdvancedNeo4j draws. That is Neo4j 5's own id, the one this codebase's operations read. The drawing shows `5174`, the older integer id that Neo4j 5 deprecates and Cypher 25 removes (`id()`). X204 holds for either: "It can change. Use the tapestryKey." The owner chose the element id on 2026-12-13, during Architecture, over the integer id as drawn. So the story's check figures change from 5174 and 24593 to `4:48890623-5340-4776-a924-86eff079a7b4:5174` and `4:48890623-5340-4776-a924-86eff079a7b4:24593`, and the story records the change.

### Decision 7: words, the pure module and the alias

- `src/lib/explorerWords.js` adds, verbatim from the words file: X196, X197, X198 (two), X199 (six), X200, X201 (four), X202, X203 (two), L23, X204, L25. K26 is no string: it names the node's own kind line.
- `src/lib/explorerAdvanced.js` (pure CJS, no requires but `./explorerWords`), aliased `@tapestry/explorerAdvanced` in `ui/vite.config.js` (`resolve.alias` and `build.commonjsOptions.include`): `authorWords(author, WORDS)` (X201's value), `tagEntry(tag, ownerName, WORDS)` (link words, drawn value or none, accessible name), `valueText(value)`, `timestampOf(name, value)` (null, or `{ seconds, date }`), `readableDate(seconds)`, `rawRows(properties)` (each row's name, text, date or null, and its 300-character cut), `shortAddress(origin, key)`.

### Decision 8: the ways in

- `WordTabs.jsx`: the last item becomes a router link, "Advanced" (X126[2]), to `useTrailLinks().advanced(nodeKey, from)`, quiet: no tab ground or edge, the link color, 44 px high.
- `WordPage.jsx` `NonWordShell`: the change entry's solo "Advanced" becomes the same link, keeping its place between the block sentence and "Overview".
- `WordFields.jsx`: X128 becomes a link to the same address, in `body-small`.
- A relationship's page (`RelationshipPage.jsx`) draws no "Advanced" (B18), as now.

### Decision 9: the catalog

`docs/GRAPH_OPERATIONS_CATALOG.md`: "At a glance (97 operations)", "Graph reads (33)" with `describe-properties` after `describe-part`, and a row for it in the graph table. `docs/STACK.md`: "70 operations are built: graph 52 … plans 89". `clients/cli/skill/SKILL.md`: `graph describe-properties` in the Read row and in the line that says what each describe read inspects. Recount by hand after any merge of staging that brings another operation, then run `operations/catalog-counts` and `help-matches-answers`.

*Corrected at Implementation (2026-12-13):* the STACK.md figures above came from a line already 8 behind on staging. As built, STACK.md reads "78 operations are built: graph 60, rules 4, import 2, export 2, lifecycle 10. … plans 97", recounted from the loader; the owner ratified this at the Implementation gate. See the test plan's "Corrections at Implementation" and OPEN.md row `2026-12-13-stack-md-built-count-unchecked`.

## Consequences

- A reader opens Advanced from every node page, and from X128, and reads the node as stored. The trail, the address guard and the route table are untouched.
- An agent gets `graph describe-properties`: one node's labels, raw properties, tag nodes, author on record and element id, in one read.
- Story 18 adds `'stored'` to `ADVANCED_TABS`, turns "Stored JSON" into a link and adds its body to the shell. The tab row, the head and the address already hold its place.
- A tag node's own Advanced sends its `value` whole (409,029 characters for the json tag node of "installed firmware"), as its Overview already does. The read sets no cap. The size is bounded by what the graph's writes store, and the memo on large values (tapestryValue to the Tapestry LMDB) moves the large ones out.
- The order of tag nodes (by type) and of raw properties (by name) differs from the drawing, whose orders follow no rule. Both are stable.
- The catalog's prose counts move by one. A parallel story that adds an operation makes the same edit, and the merge can keep a wrong total silently.
- **Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- `src/operations/reads.js`: add `assistantKey()`; `ownKeys()` uses it; export it.
- `src/operations/catalog/graph/describe-properties.js`: the declaration (Decision 2). Reuse `keyInput` and `KEY_PATTERN` from `./_nodes`, and `workedOutNameFor` and `text` from `./_nonWord`. The result schema names every field above.
- `src/lib/explorerAddress.js`: `ADVANCED_TABS`, `advancedOf`, and `pageOf`'s `advanced`. Extend the header comment.
- `src/lib/explorerTrail.js`: `addressOf` takes `target.advanced`.
- `ui/src/pages/explorer/useTrail.js`: `advanced` in `links` and in `PLAIN`.
- `ui/src/pages/explorer/AdvancedPage.jsx` (new): `AdvancedShell`, `AdvancedHead`, `AdvancedTabs`, `NodeProperties`.
- `ui/src/pages/explorer/WordPage.jsx`: the advanced branch in `OneWord`, the caption, the shared head functions (a word's kind line and sentence; a node's that is not a word title, caption and kind), and the change entry's link.
- `ui/src/pages/explorer/NonWordPage.jsx`: `NonWordHead` uses the shared title, caption and kind function.
- `ui/src/pages/explorer/CopyText.jsx` (new) and `CopyLink.jsx` (Decision 5).
- `ui/src/pages/explorer/WordTabs.jsx`, `WordFields.jsx` (Decision 8).
- `src/lib/explorerAdvanced.js` (new), `src/lib/explorerWords.js` (Decision 7), `ui/vite.config.js` (`resolve.alias` and `build.commonjsOptions.include`).
- `ui/src/pages/explorer/explorer.css`: the quiet link, the head's title row with "Back to {name}", the field list's key and address rows with their buttons, the tag entries, and the raw table's 30/70 widths and wrapping. Use the existing tokens and classes (`explorer-fields`, `explorer-field-list`, `explorer-square-tag`, `explorer-text-control`, `explorer-tab-current`); Light and Dark come from the tokens.
- Docs: Decision 9.
- **Test-file changes are the Tester's (Phase 3):** a new suite for the read; a lib suite for `explorerAdvanced.js` and the address and trail additions; a page suite for Advanced (Light and Dark, the reads, the states, the ways in, the copy buttons); the wiring suite's aliased modules and API paths; and the existing suites that pin "Advanced" as plain text or X128 as text (`tapestry-explorer-fields`, `-fields-lib`, `-non-word`, `-outside`, `-relationship`, `-word-relationships`), which now expect a link, and a relationship page with none.
- **Gate:** never the full `npm test` on this Mac; the safe gate wrapper with the suite list from the final diff.

## Out of scope

- "Stored JSON" and its read (story 18). This ADR only reserves `?advanced=stored` and the tab's place.
- Hints on "tapestryKey" and "Author on record", and the terms panel (D58).
- A person's name (D57, NW7).
- Any write (D3).
- The narrow window and keyboard as a whole (story 28).
