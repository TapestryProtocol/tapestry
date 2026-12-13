# ADR 0001: The route in the address, the trail in the frame, and where a node sits

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.md`

## Context

The story asks for the route in every Explorer address, a trail in a context row under the top bar that shows the route and goes back along it (B13 rules a, b, e, f, g and i), and "Copy link" beside the trail. Every old address must keep opening its page (Q1). Rule (f) builds a trail from where a thing sits when an address carries no route.

### What the code holds today

- **One module spells every address.** `src/lib/explorerAddress.js` (44 lines) gives `CONCEPTS_PATH`, `NODES_PATH`, `conceptPath(key, tab)` (`/explorer/concept/{key}` and `/{tab}` for the five tables) and `nodePath(key, from)` (`/explorer/node/{key}?from={concept}`), behind `@tapestry/explorerAddress` (ADR tapestry-explorer-read/0003 Decision 5, 0004 Decision 4, 0005 Decision 6). `ui/src/pages/explorer/explorerRoutes.jsx` maps those paths. A table's view lives in the query (`filter`, `choice`, `sort`, `dir`, `page`, `type`, `label`), written with `replace` by `useTableView.js` and `ConceptsTable.jsx` through `explorerTable.js`'s `withView`, which keeps every other part of the query (ADR tapestry-explorer-read/0002 Decision 5).
- **Fifteen links.** `ConceptsTable.jsx:188` (a concept's name), `Parts.jsx:15` (a bold concept name: the Concepts table's "Sits under", the overview's "Under which concepts", the word's "Which concepts it belongs to", the kind line), `ConceptOverview.jsx:70` and `:163` (the counts that open a tab; X99, the header as a word), `Tabs.jsx:17`, `ElementsTable.jsx:117`, `CoreNodesTable.jsx:37` (the header's row), `PropertiesTable.jsx:59` (where values come from), `RelationshipsTable.jsx:41-42` (an end), `ValidationNodes.jsx:75` (a JSON Schema node), `NodesTable.jsx:180` (a word's row), `GraphTabs.jsx`, `NotFound.jsx:16`, and two redirects: `explorerRoutes.jsx:35` (a concept's unknown tab) and `WordPage.jsx:134` (a `from` that names no concept of the word, rewritten with `replace`, which today drops the rest of the query).
- **The pages and the frame.** `ExplorerPage.jsx` holds the gate and stays mounted across every Explorer page; it renders the matched page through `<Outlet>`, keyed by the gate's count of opens, inside `ExplorerFrame.jsx` (the top bar and `main`). `ConceptPage.jsx` passes its own outlet context to its tabs, so a value from `ExplorerPage`'s outlet context does not reach the tables.
- **The word page's read.** `graph list-validation-nodes` (`src/operations/catalog/graph/list-validation-nodes.js`) runs `_word.js`'s `wordOf` (the node, and W1: the concepts whose class thread holds it), then `placementGraph` and `conceptOrder` for B11's order. Its answer gives the concepts an element belongs to, not the concept a set, a property or a core node is part of: the JSON Schema of dog answers json schema, validation tool and word (story Planning evidence).
- **Where a node sits, in describe-node.** `describe-node.js`'s `partOfPart` (lines 478-511) lists the concepts whose structure a node is part of: the concept it heads; for a superset or a set, `_elements.js`'s `conceptsReaching` (line 262); for a property, `_properties.js`'s `conceptsOfProperty` (line 625); and each wiring type from the node to a header, in its role (`_conceptParts.js`'s `wiringRoles`, line 331). describe-node reads far more than a trail needs.
- **A node's name** is `coalesce(tapestryValue, name)` in every read (`reads.js`'s `nodeColumns`, line 209; `list-concepts`, line 64), so a concept's name and its header's name are one value. `graph resolve` answers a tapestryKey ref with that node alone, a change entry and a tag node never.

### The owner's instance (the story's Planning evidence, 2026-12-12)

2,026 of 3,044 nameable nodes have names longer than 32 characters, so most trail steps read cut. The nine real cases of the story's table give each row of rule (f): an element, a superset reached by two and three concepts, a property, a JSON Schema node, a primary property, and two concept headers.

### Concepts touched

The trail reads structure the firmware defines and writes nothing (PRD §7.5): `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set`, `39998:<SBA>:class-thread` (where elements and sets sit), `39998:<SBA>:property` and `39998:<SBA>:primary-property` (the property tree), `39998:<SBA>:json-schema` and the other core node roles, each by its wiring type. `<SBA>` is resolved at runtime, never written (house rule). Firmware names the relationship types; the reads take them from `installedFirmware.js`'s `rel()` and `_walk.js`'s `types()`, as every Explorer read does. No concept changes.

### Constraints

- The Explorer only reads (D3). Its reads are owner-or-admins, GET, and stay within 2 s (ADR tapestry-explorer-read/0003).
- JS without build; no new tooling (CLAUDE.md). Pure logic in `src/lib/` as CommonJS behind a `@tapestry/` alias, tested with `node --test`, as each Explorer story has done.
- Every string is the words file's, by id (ADR tapestry-explorer-read/0001 Decision 8).
- POV: the trail reads structure, which no point of view changes; its reads pass `pov=everyone`, as the Explorer's do (D57).
- An address is written through `URLSearchParams`, which percent-encodes every character but letters, digits and `*-._`. A comma, as B24's proposal spells the route, would show as `%2C`.

## Options considered

### Option A: a `route` parameter beside today's paths, the trail's rules in a pure module, rule (f)'s place in the word page's read (chosen)

Today's paths stay as they are, and every address that has a route gains one query parameter, `route`. A pure module holds the route's grammar and the trail's rules. The word page's own read, `graph list-validation-nodes`, also answers where the node sits, which rule (f) needs and story 12's "Part of the concept **{concept}**" (X146) will need too. The trail's step names come with the link that opened a page, and `graph resolve` reads any it lacks. A context in `ExplorerPage` gives every page the link builder.

- Pros: every old address opens unchanged, with no redirect (Q1). No new operation. The place reuses the `placementGraph` the read already runs. The rules are plain functions, tested without a browser.
- Cons: the word page's read grows by up to three small statements on every visit, with a route or without. Every link in the Explorer changes once.

### Option B: a read of its own for the trail

A new operation, such as `graph describe-route`, takes a route's keys and the page's node and answers each step's name, whether the graph holds it, and where the page's node sits. The trail calls it on every page.

- Pros: the trail stands apart from every page; the pages change only their links.
- Cons: a second `placementGraph` on every word page opened with no route, and a read on every navigation even when every name is known. A new operation adds a catalog row, its counts, its CLI help and its wiring entry. Story 12 would still need the place on the word page.

### Option C: B24's proposed spelling, with redirects from the old forms

`/explorer/concept/{key}?tab=elements&graph=whole&route=concepts,{key}`, each old path redirected to its new form.

- Pros: the address reads as B24 draws it.
- Cons: every route changes and every old form needs a redirect to meet Q1. The comma shows as `%2C`. The graph in view has one value until story 20. B24 says engineering sets the spelling.

### Option D: the route in the browser's history state, not in the address

- Cons: "Copy link" would lose the trail, against criterion 6 and D9. Rejected.

## Decision

We chose **Option A**: it keeps every old address as it is, adds no operation, reuses the placement the word page already computes, and gives story 12 the place it needs.

### Decision 1: the spelling of the route

- **The paths stay.** `/explorer/concepts`, `/explorer/nodes`, `/explorer/concept/{key}` and `/{tab}`, and `/explorer/node/{key}` keep their meaning, and each table's view keeps its parameters.
- **`route`** holds the steps between the graph step and the page in view, joined by `.`. The graph step is the graph in view, always the whole graph until story 20, so the address leaves it out. The page in view is the path, so the route leaves it out too.
- **A step** is one of:
  - a table step: one short word from B24, `concepts`, `nodes`, `elements`, `sets`, `properties`, `core`, `relationships` (`pictures` waits for story 24);
  - a concept step: `c-` and the concept's tapestryKey, the concept's page;
  - a node step: the node's tapestryKey alone, its word page;
  - `~`: steps the address did not keep (X18).

  A tapestryKey is a UUID (`_nodes.js` `KEY_PATTERN`), so `c-` never begins one. A concept's page and its header's word page share a key, and the trail tells them apart (the story's call on rule a; "tag › Core nodes › tag"), so a concept step carries its mark.
- **Examples.** Rover from dog's Elements: `/explorer/node/{Rover}?from={dog}&route=concepts.c-{dog}.elements`. Its validation node from there: `/explorer/node/{schema}?route=concepts.c-{dog}.elements.{Rover}`. dog's Elements with the choice Fails: `/explorer/concept/{dog}/elements?choice=fails` (see the next bullet).
- **Left out when it adds nothing.** The Concepts page and the Nodes page carry no route: their trails are "Whole graph › Concepts" and "Whole graph › Nodes". A concept page whose route is `concepts` alone leaves it out, since rule (f) gives every concept that route, as a view part at its default is left out (ADR tapestry-explorer-read/0002 Decision 5). So the commonest addresses are today's.
- **`from` stays** `?from={concept key}` (ADR tapestry-explorer-read/0005 Decision 6).
- **An address that carries no `route`**, or one whose route holds a step of none of the four forms, opens with no route, and rule (f) builds its trail (B24: an address the Explorer cannot read opens with no route). Every old address is one (Q1).

### Decision 2: the trail's rules, in a pure module

A new module, `src/lib/explorerTrail.js`, pure CommonJS behind `@tapestry/explorerTrail`, holds the trail's model and rules. `explorerAddress.js` gains the route's grammar beside its paths.

- **The page in view.** `pageOf(pathname, search)` in `explorerAddress.js` reads the address as `{ kind, key, tab, from, route }`: `kind` is `concepts`, `nodes`, `concept`, `node` or null; `route` is the parsed list of steps, or null for no route or a route it cannot read.
- **Steps.** A step is `{ table }`, `{ concept }`, `{ node }` or `{ cut: true }`. `readRoute(text)` and `writeRoute(steps)` spell them (Decision 1).
- **A link (rules a, b, i).** `linkTo(trail, target, { table })`, where `trail` is the current steps followed by the page in view as a step, and `target` is `{ concept, tab? }` or `{ node, from? }`:
  - Rule (a): when a step of `trail` is the same thing as the target, a concept step for a concept, a node step for a node, the new route is the steps before the last such step. Two steps for one thing (rule i) go back to the later, the nearer one (the story's call).
  - Rule (b): otherwise the new route is `trail`, then the table step when `table` is given and `trail`'s last step is not that table, then nothing more: the target is the page. A name opened from a table adds two steps, the table and the node; from the Concepts page, whose last step is the table `concepts`, it adds one.
  - Rule (i) follows: a node reached a second way is not in `trail` as the target, so it adds a step.
  - Then the limit of twelve (below). The result is an address: the target's path, its tab, `from` when given, and `route`.
- **A tab (rule g).** `tabTo(page, tab)` keeps the route and the page and changes the tab. A change of view keeps the route, since `withView` keeps every other part of the query.
- **A step of the trail.** Each step but the last links, B25 deciding what it opens: "Whole graph" and "Concepts" open the Concepts table, "Nodes" the Nodes table, a concept step its overview, a node step its word page, and a table step its concept's page on that tab, each in its view as it first shows (the story's call). The route of a step's link is the steps before it, or before its concept for a table step. A node step is seen from the concept of the table step before it, when that table is `elements` or `relationships` and a concept step stands before the table (B11; the links of those two tables name the concept today, ADR tapestry-explorer-read/0005 Decision 6). Otherwise it has no `from`, and the word page shows B11's first concept. Queue story 9 adds the concept a reader chose on the switch.
- **Twelve steps.** `keep(route)` counts the trail's steps: the graph step, the route and the page. Past twelve it keeps the graph step and the route's first step, then `~`, then the route's last nine and the page: two and ten (criterion 7). Two `~` side by side become one. A route read from an address goes through `keep` too.
- **Steps that are gone.** `dropGone(route, gone)` replaces each node or concept step whose key the graph does not hold with `~`, the table step after it going too (the story's call), and folds neighbouring `~` into one. The address is not rewritten: the trail shows X18, and each link from the page carries the route as dropped.
- **Rule (e).** `fold(items, open)` takes the trail's items, steps and X18 markers. With more than six steps, X18 not counted, and `open` false, it gives the first two items, `{ more: n }` with n the hidden steps, and the last three. Pressed, the trail shows every item until the route or the page changes. A change of tab or of view changes neither, so the trail stays whole (the story's call).
- **The middle cut.** `cut(name)`: a name of 32 characters or fewer stands. Longer, it keeps the longest run of whole words from its start that fits in 14 characters, then " … ", then the longest run of whole words from its end that fits in 16. When the first word alone runs past 14, the start is its first 14 characters, and when the last word alone runs past 16, the end is its last 16 (the story's call). Words split on white space; the name is trimmed first.
- **Labels.** A table step reads X172's "Concepts" or "Nodes", or X177's "Elements", "Sets", "Properties", "Core nodes" or "Relationships". The graph step reads X8. A node or concept step reads its name, cut; X84 when it has none; and its key cut to 8 characters until its name arrives or when its name could not be read (B34).

### Decision 3: where a node sits, in the word page's read (rule f)

`graph list-validation-nodes` gains `place` in its answer, on every call: `{ as, concept: { tapestryKey, name } }`, or null. A new function in `_word.js`, `placeOf(read, key, { node, concepts, graph })`, gives it, taking the first of these that holds:

1. **The node is a concept header** (`wordOf`'s `node.header`): `as` is `conceptHeader`, and the concept is the node itself.
2. **The node points to a header through a wiring type** (`_conceptParts.js`'s `wiringRoles`, now exported): `as` is that role, `jsonSchema`, `primaryProperty`, `properties`, `propertyTreeGraph`, `conceptGraph` or `coreNodesGraph`, and the concept is that header. One statement, as `partOfPart`'s.
3. **The node is labelled Superset or Set:** `as` is `superset` or `set`, and the concepts are `_elements.js`'s `conceptsReaching`.
4. **The node is labelled Property:** `as` is `property`, and the concepts are `_properties.js`'s `conceptsOfProperty`.
5. **W1 reaches it** (the read's own concepts): `as` is `element`, and the concept is the first of B11's order, which the read already gives.
6. Otherwise `place` is null.

Where a row gives several concepts, the first in B11's order wins: `conceptOrder(keys, graph)` over the `placementGraph` the read already builds, built once and only when needed. That picks dog for dog's superset, which word's thread also reaches, and physics manuscript for its own (Planning evidence). The name is the header's, from the placement graph. A primary property is a property too, and a superset a core node, but rows 2 and 3 come first, as B13's table places them.

The page maps `as` to the table step: the seven core roles to `core`, `superset` and `set` to `sets`, `property` to `properties`, `element` to `elements`, and null to the graph's `nodes` with no concept. So rule (f)'s steps are `concepts`, the concept, and its table, then the page; or `nodes`, then the page.

The catalog row and the read's description say what `place` is. An agent can use it: a node's concept and its role in one read, without describe-node.

A concept page with no route needs no read: its route is `concepts` (Decision 1).

### Decision 4: the names of the steps

- **One cache** in the trail, by tapestryKey, which lives as long as `ExplorerPage` does, so across every Explorer page of a visit. A concept and its header share a name (Context), so one entry serves both kinds of step.
- **A link brings its target's name.** Each link the Explorer draws passes `{ names: { [key]: name } }` in the router's state, from the name it shows. The trail adds it on arrival. So the new last step shows its name while the page reads, as R3-LoadingWord draws it. History keeps the state, so Back has it too.
- **A page reports its own node.** Once its read answers, the word page reports `{ key, name, place }` and the concept page `{ key, name }`, or `{ key, gone: true }` for X49 and X50, through the trail's context. `place` gives rule (f) its steps and the concept's name.
- **The rest, read.** For each node or concept step whose name the cache lacks, the trail reads `graph resolve` with `ref` the key, `pov=everyone` and `limit=1`, all at once. A candidate gives the name. No candidate means the graph does not hold the node, and `dropGone` drops it. A failed read leaves the key, and nothing drops. A route opened in a new window reads at most eleven keys; a visit inside the Explorer usually reads none.
- **A page whose own node is gone** has the trail "Whole graph", as R3-NotFound draws it (the story's call).
- **While rule (f) waits** for the word page's place, the trail is the graph step and the page's own step, and stays so if the read fails (the story's call). A node that sits nowhere has the trail "Whole graph › Nodes › {name}".

### Decision 5: the context row, the trail and "Copy link"

Amendment 2 replaces two phrases below: "Copy link" is the text control of B1, not a secondary button, and each step's name stands 44 px high.

- **`useTrail`** (a new hook, `ui/src/pages/explorer/useTrail.js`) runs in `ExplorerPage`. From the location and the cache it gives the trail's items, `to(target, { table, route })` (Decision 2, and `route: false` for a link that opens with no route), `tab(tab)`, `here(report)` (Decision 4), and whether rule (e) is open. A React context, `TrailContext`, wraps the `<Outlet>`, so every page and table reads it with `useTrailLinks()` through `ConceptPage`'s own outlet.
- **The context row** stands under the top bar while the gate is open, the owner's or an admin's, and only then: no context row during the role check, on its failure, on a refusal or while signed out (B2). `ExplorerFrame` takes it as a `contextRow` prop and draws it between the header and `main`. It holds, left to right, the trail and "Copy link" (the story's call). The picker button, the search box and the list toggle take their places in B1's order in their stories.
- **The trail** (`Trail.jsx`) is `<nav aria-label="Where you are">` (X12) around an ordered list. Each step but the last is a router `Link`; a cut one carries its whole name as `aria-label`. The last is a `span` with `aria-current="page"`, in its cut form. The separators are `›` in spans with `aria-hidden="true"`. "… {n} more" (X17) is a text button. X18 is plain text. Each name keeps its own line height; the row wraps at a narrow width, and the narrow trail of PRD §5.20 waits for story 28.
- **"Copy link"** (`CopyLink.jsx`) is a secondary button. A press writes `window.location.href` with `navigator.clipboard.writeText`. Once it resolves the button reads X14 for two seconds, then X13. A rejection, or no clipboard in the browser, shows X15 beside the button until the next press or until the address changes (the story's call).
- **Light and Dark** come from the design system's tokens through `explorer.css`, as every part of the Explorer does; no new token.

### Decision 6: every link through the trail

- `ConceptsTable` names and "Sits under" names: `{ table: 'concepts' }`.
- `Parts` takes an optional `table` and links each keyed bold part through the trail. The overview's "Under which concepts", the kind line and the word's "Which concepts it belongs to" are cards, with no table. `PropertiesTable`'s value source: `{ table: 'properties' }`.
- `ElementsTable`: `{ table: 'elements' }`, with `from` the concept. `CoreNodesTable`'s header row: `{ table: 'core' }`. `RelationshipsTable`'s ends: `{ table: 'relationships' }`, with `from` as today.
- `ValidationNodes`' JSON Schema node and the overview's X99 link: cards, one step each (rules b and i).
- `NodesTable`'s word rows: `{ route: false }`, so each opens with no route and rule (f) builds its trail (B25).
- `Tabs` and the overview's counts that open a tab: `tab(tab)`, the route kept (rule g).
- `GraphTabs` and `NotFound`'s "Go to Concepts" keep their plain paths: a graph table's trail starts afresh.
- `explorerRoutes.jsx`'s redirect of an unknown tab keeps the query. `WordPage`'s rewrite of a `from` that names no concept of the word changes `from` alone and keeps the rest of the query, the route included (B24).

### Decision 7: the words

`src/lib/explorerWords.js` gains X8, X12, X13, X14, X15, X17 and X18, verbatim. X84, X172 and X177 serve as they stand.

### Decision 8: the measure before Review

Amendment 1 records the one statement the plans check missed, and its fix.

Each new statement starts from the node's tapestryKey, so the graph's size does not reach it, and `placementGraph` already runs on every word page.

- **Plans.** `EXPLAIN` of the wiring statement and of the two helpers' statements as `placeOf` runs them: each must start from an index seek on `tapestryKey`.
- **The owner's instance, read-only, with the owner's yes.** The three statements for each of the story's nine cases, timed through the instance's read-only query endpoint: each within 100 ms at the server.
- **After the merge into staging.** The smoke test, signed in, opens on staging a word with no route, a superset, a property, a JSON Schema node and a concept header, and a copied address with a route of five node steps in a new window. The word page's read answers within 2 s, and the trail's names within 2 s of the page.
- If a figure misses, Implementation stops and brings it to the owner.

### Decision 9: cases the owner's instance does not show

1. **A node wired to two headers, or a set two unrelated concepts reach.** B11's order picks the first; its chains run by name.
2. **A route edited by hand to more than eleven steps** goes through `keep` like any other, so the trail shows X18.
3. **A table step whose concept the twelve-step limit drops** stays, after X18, since the limit keeps exactly ten steps at the end (criterion 7). A table step whose node is gone drops with it (Decision 2).
4. **A concept page for a key that names a node of another kind** (ADR tapestry-explorer-read/0003 Decision 7) keeps its route, or `concepts` with none, and its last step reads that node's name.
5. **A word step after an Elements step whose concept no longer joins the word.** The step's link names that concept as `from`, and the word page falls back to B11's first and rewrites `from` alone (Decision 6).

## Consequences

- Every Explorer screen has an address that reopens it with its trail, and the old addresses open as they did, with a trail.
- Story 8 builds on this. A short address is `/explorer/node/{key}` with no route, which already opens with rule (f)'s trail. Story 9 adds a step's chosen concept, story 12 reads `place` for X146, story 17 adds Advanced, story 20 the graph step to the address, story 25 rule (c).
- Every link in the Explorer goes through the trail, so a new page's links must too. `useTrailLinks` is the one way.
- The word page's read reads up to three more small statements on each visit. Decision 8 measures them.
- `graph list-validation-nodes` answers one more field, which agents may use.
- **Firmware reinstall required?** No. No concept changes.

## Implementation notes

- `src/lib/explorerAddress.js`: `TABLE_STEPS`, `readRoute`, `writeRoute`, `pageOf`; the header comment says the grammar. `conceptPath` and `nodePath` keep their signatures for the links that open with no route.
- `src/lib/explorerTrail.js` (new): `linkTo`, `tabTo`, `stepLinks`, `keep`, `dropGone`, `ruleF(page, place)`, `fold`, `cut`, `stepLabel`. Pure, no requires but `./explorerAddress`. Add the `@tapestry/explorerTrail` alias, its path and its entry in `optimizeDeps.include` / the CJS list in `ui/vite.config.js`, as the others have.
- `src/operations/catalog/graph/_word.js`: `placeOf`; `_conceptParts.js` exports `wiringRoles`. `list-validation-nodes.js`: `place` in the answer and its schema, and the description. `docs/GRAPH_OPERATIONS_CATALOG.md`: the read's row. If `clients/cli/skill/SKILL.md` or the help-matches-answers suite lists the read's answer, they follow.
- `ui/src/pages/explorer/useTrail.js`, `Trail.jsx`, `CopyLink.jsx` (new); `ExplorerPage.jsx` (the hook, `TrailContext`, the context row); `ExplorerFrame.jsx` (`contextRow`); `explorer.css` (the row, the trail, the button, X15).
- The links of Decision 6, each through `useTrailLinks()`. A `Link` takes `to` and `state` from the builder.
- `WordPage.jsx` and `ConceptPage.jsx` report their node through `here` once their read answers.
- The words of Decision 7.
- Phase 3 adds the tests: the pure module's rules with the story's figures, the read's `place` for each row of Decision 3 against a fake read, the wiring suite's checks of the context row and each link, the words. Test-file changes are the Tester's.

## Out of scope

- Rules (c), (d) and (h), the graph in view in the address, the results page, a relationship's page, the short address and the not-found page of story 8, the narrow trail of PRD §5.20: their stories.
- A batch read of names, which story 10 may want for its links by key.
- Rewriting an address to drop a step that is gone, or to write rule (f)'s route into it.

## Amendment 1 (2026-12-12, at Implementation, ratified by the owner at the review round 2 gate): the property walk starts from the index

Decision 8's plans check missed for one statement. The owner chose the fix at Implementation and ratified this amendment at the review round 2 gate.

The only `tapestryKey` index on the owner's instance is `tapestry_key`, on `TapestryNode` (with its uniqueness constraint): `SHOW INDEXES` and `SHOW CONSTRAINTS` through its read-only query endpoint, 2026-12-12. Local `EXPLAIN` was the owner's choice for the plans, but this Mac's container refuses every transaction (its disk has been full since 2026-12-10), so the indexes stand in for the plans. The wiring statement and `conceptsReaching` start from `(x:TapestryNode {tapestryKey: $key})`, so they seek. `_properties.js`'s `conceptsOfProperty` starts from `(p:Property {tapestryKey: $key})`. With no index on `Property`, Neo4j scans every Property node: 470 on the owner's instance, the slowest of Decision 8's figures (93.6 ms median round trip, 49.6 ms over the baseline).

1. **`conceptsOfProperty(read, key, { seek: true })`** starts from `(p:TapestryNode {tapestryKey: $key}) WHERE p:Property`, and walks on as before. `placeOf` alone passes `seek`. `wordOf` has already found the node as a `TapestryNode`, so no answer changes. All 470 Property nodes on the owner's instance carry `TapestryNode`.
2. **The other callers keep the scan:** the four property writes (`enumerate`, `unenumerate`, `update-property`, `remove-property`) and `describe-node`. On staging or production, a Property node without `TapestryNode` (the ledger row from story `tapestry-explorer-read` #6) would read as having no concept from the index, and the writes would act on that.
3. **Decision 3's row 4** reads: Property, via `conceptsOfProperty` with `seek`.
4. **VN14** pins it: every statement the read sends from the node's key starts `MATCH (x:TapestryNode {tapestryKey: $key})`.

Re-timed on the owner's instance (reportsTo, three runs, 2026-12-12): the walk's median round trip is 37.8 ms, level with the wiring statement's 34.2 ms, and `place` is unchanged (property of grok bot).

## Amendment 2 (2026-12-12, review round 1, ratified by the owner at the review round 2 gate): what the round's fixes settle

Review round 1 found two blocking points and eight smaller ones. The owner ruled at the round 1 gate: fix every finding. The fixes settle these points. The owner ratified this amendment, with Amendment 1, at the review round 2 gate.

1. **The context row is drawn as B1 and R3-WordNoRoute draw it.** This replaces two phrases of Decision 5: "a secondary button" and "Each name keeps its own line height".
   - "Copy link" is the text control of the design guide's text-control rule: `explorer-text-control`, 44 px high, `--space-2` at each side, no ground and no edge, in `body-small` and the accent.
   - Each step stands 44 px high, as each step of the drawing does. That covers a link, the current step, X18 and a table step with no link.
   - The row's items stand 8 px apart (`--space-2`). The list's steps stand `0 var(--space-1)` apart, with each separator `--space-1` from its name.
   - The current step's weight is the token `var(--font-weight-semibold)`, as the drawing's current step sets it, not a raw 600 (review round 1, Non-blocking 6).
   - TR9 pins the text control.
2. **A press of "… n more" holds for the trail it was made on.** Decision 2 says "until the route or the page changes".
   - `useTrail` keeps the press together with the trail it was made on, and forgets it on the first render with another trail.
   - A tab or a view keeps the trail (rule g), so the press stays.
   - Coming back to that trail, by Back or by rule (a), finds it folded.
3. **The press moves focus to the first step it shows.** `Trail.jsx` hands a one-shot ref to that step and focuses it once. A step that is no link takes `tabIndex={-1}` for that.
4. **X15 belongs to the address it was refused at.** "Copy link" forgets the refusal on the first render at another address, so Back does not bring it back (Decision 5: "until the next press or until the address changes").
   - A press whose `writeText` settles after "Copy link" has gone sets nothing.
5. **A step whose name has not arrived shows its key cut to 8 characters in `mono`** (B1, "Empty / loading / error"). The trail's items say which labels are keys.
6. **Rows 3 and 4 of `place` drop a key that is empty or `{}`,** as row 2 does (`_word.js`: "A header with no key, or the key {}, is no concept here").
7. **Amendment 1, item 2, reads with the ledger row closed.** A Property node without `TapestryNode` stands on an instance that has not run `lifecycle migrate --migration tapestry-keys`. Production was such an instance until 2026-12-12: ledger row `2026-12-12-production-items-lack-tapestrynode-label`, closed by staging's `1fba73886`.

## Amendment 3 (2026-12-12, at the merge of staging): the Picture page's trail

Story tapestry-explorer-search-tapestries #3 (Loom A11.21, TapestryProtocol/tapestry#427) reached staging after this ADR was written. It added the graph's third tab, "Picture", at `/explorer/picture`. This story's trail stands on every page, so the merge of staging brings that page under it. R3-GraphPicture, R3-GraphPictureAll and R3-LoadingPicture each draw the trail "Whole graph › Picture". The owner ratifies this amendment at the gate where the PR merges.

1. **`pageOf`** reads `/explorer/picture` as `{ kind: 'picture' }`, with no key, no tab and no route, like the graph's two tables.
2. **Rule (f)** gives the Picture page no step before its own, as for the two tables.
3. **The page's step** is `{ table: 'picture' }`, and `stepLabel` reads it as X172's third word, "Picture", the tab's own word. The trail reads "Whole graph › Picture", and "Whole graph" opens the Concepts table, as everywhere.
4. **No route carries it.** B24's address words have no word for the picture, so `TABLE_STEPS` and `readRoute` stay as Decision 1 has them. `useTrail` joins the Picture page's step after the route is read, not through it.
5. **Links from the Picture page.** Today the page links only to the Concepts table, by its own path, so no link from it goes through the trail. Whether a concept opened from a picture should carry "Picture" in its trail (rule b) waits for the story that links from a picture through the trail. That story would add a word for it to B24 first.
