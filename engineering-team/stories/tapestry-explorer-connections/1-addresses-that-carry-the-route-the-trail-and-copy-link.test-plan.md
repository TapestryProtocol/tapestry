# Test Plan: Story 1 — Addresses that carry the route, the trail, and "Copy link"

**Story:** `engineering-team/stories/tapestry-explorer-connections/1-addresses-that-carry-the-route-the-trail-and-copy-link.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0001-the-route-in-the-address-the-trail-in-the-frame-and-where-a-node-sits.md`
**Date:** 2026-12-12
**Loom:** A11.7

## Coverage map

Four suites, all stack-free. Two are new: `test/tapestry-explorer-trail-lib.test.js` (TA, TL) and `test/tapestry-explorer-trail.test.js` (TR). Two gain tests: `test/operations/graph/list-validation-nodes.test.js` (VN6, VN7, VN12 and VN13) and `test/tapestry-explorer-wiring.test.js` (S2).

| Criterion | Tests | Level |
|---|---|---|
| 1. The trail goes with the reader (rules a, b, g, i) | TR1 (the graph's two pages; the Nodes tab changes the last step; "Whole graph" opens Concepts), TR2 (dog from the Concepts table; the tab Elements changes no step; Rover adds two steps; the step dog goes back), TR3 (rule i: the validation node adds one step); TL1 to TL5 (linkTo and tabTo) | render, unit |
| 2. The landmark, and rule (e) | TR4 (one nav named X12, outside main; separators hidden; links; aria-current on the last step), TR5 (the check figure "Whole graph › Concepts › … 2 more › Rover › JSON schema … concept of dogs › primary … concept of dogs"; the press; still shown after a tab change; folded again after a link); TL9 (fold) | render, unit |
| 3. The middle cut | TR6 (a cut link named by the whole name; the last step cut; the h1 whole; "tag › Core nodes › tag"; "superset for … manuscripts"), TL10 (the figures, 32 characters standing, no whole word to keep), TL11 (labels) | render, unit |
| 4. Rule (f) with no route | TR7 (the seven figures; rule f's step links; a node in no concept; a concept on any tab; a Nodes row opens with no route), TL12 (ruleF), VN12 and VN13 (`place` over two seeded graphs) | render, unit, operation |
| 5. Old addresses keep opening (Q1) | TR8 (five addresses from before this story open unchanged, with rule (f)'s trail; WordPage's `from` rewrite keeps the route), TA3 (pageOf: old addresses have no route) | render, unit |
| 6. "Copy link" and Back | TR9 (the clipboard gets the whole address; X14 for 2,000 ms; X15 on a refusal and with no clipboard; X15 goes on the next good press or when the address changes; the copied address opens the same page, tab, filter, sort and trail), TR10 (a tab adds a history entry; Back restores the address and the trail) | render |
| 7. Twelve steps, and steps that are gone | TR11 (a route of eleven shows X18; a link from a trail of twelve keeps two and ten), TR12 (a gone node and a gone concept show X18; the address not rewritten), TL7 (keep), TL8 (dropGone) | render, unit |
| 8. Each part's states (B34) | TR13 (the context row while the page reads; "Whole graph" and the key cut to 8 until rule (f) is known, kept on failure; route names as keys while they read and on failure; a link's name shown before its page reads; "Whole graph" alone on X49; no context row during the role check or on a refusal), TL11 (key cut to 8, X84). Light and Dark: `test/tapestry-explorer-tokens.test.js` T8 already holds every rule in `explorer.css` to tokens under `.explorer`, with no colour literal, so the new rules follow Dark there | render, unit, CSS |
| ADR Decision 1 (the spelling) | TA1, TA2 (four forms; no route for an unreadable one; '.' never percent-encoded), TL1 (a concept from the Concepts table carries no route) | unit |
| ADR Decision 3 (`place`) | VN6 (key set and shape), VN7 (declared result), VN12, VN13, and the catalog row (VN12) | operation |
| ADR Decision 6 (every link through the trail) | TR14 (each linking file uses useTrailLinks and calls neither conceptPath nor nodePath), TR8 (the `from` rewrite) | static, render |
| ADR Decision 7 (the words) | TL13 (X8, X12 to X15, X17, X18 equal to the words file); the existing W1 checks every WORDS value | unit |
| Implementation notes (the alias) | TL14 (CommonJS, needs only ./explorerAddress, the alias and its include), S2 | static |

Decision 8, the measure before Review, is no test. The Implementer runs it with the owner's yes, as the ADR says.

## The module's shapes

The ADR leaves some shapes open. The tests fix them as follows; the Implementer may change one only by bringing it back to this plan.

- **A step** is `{ table }`, `{ concept }`, `{ node }` or `{ cut: true }`. `table` is one of `TABLE_STEPS`: `concepts`, `nodes`, `elements`, `sets`, `properties`, `core`, `relationships`.
- **`readRoute(text)`** gives the steps, or `null` when the text is absent, empty, or has any part of none of the four forms. A key is a tapestryKey, a UUID in either case. **`writeRoute(steps)`** joins them with `.`, and gives `''` for none.
- **`pageOf(pathname, search)`** gives `{ kind, key, tab, from, route }`. `kind` is `concepts`, `nodes`, `concept`, `node` or `null`. A concept page's `tab` is `overview` when the path names none; other pages give `null`.
- **A trail**, as `linkTo` and `stepLinks` take it, is the route's steps followed by the page in view as a step. The graph step is not part of it. On the Concepts page it is `[{ table: 'concepts' }]`.
- **`linkTo(trail, target, { table })`** gives an address string. The target is `{ concept, tab? }` or `{ node, from? }`, and `from` appears only when the target gives it. Tests compare an address by its path and its parameters, in any order.
- **`tabTo(page, tab)`** gives an address: the tab's path, with the page's route kept.
- **`stepLinks(trail)`** gives one entry for the graph step, then one for each step of the trail. Each entry is an address, or `null` for the last step and for a cut marker.
- **`keep(route)`** counts steps, with markers counting as none. It keeps a trail of at most twelve as it is. Past twelve it gives `[first, { cut: true }, …last nine]`, with one marker.
- **`dropGone(route, gone)`** takes a `Set` of keys.
- **`fold(items, open)`** inserts `{ more: n }`. Markers count as no step and are hidden with the steps around them.
- **`stepLabel(step, names, WORDS)`** takes `WORDS` as an argument, since `explorerTrail.js` needs nothing but `./explorerAddress` (Implementation notes). `names` is a `Map`: a missing key reads the key cut to 8, and `null` reads X84.
- **`ruleF(page, place)`** gives:
  - for a node page: `null` while the place is unknown (`undefined`), `[{ table: 'nodes' }]` for no place (`null`), and otherwise `[concepts, the concept, its table]`;
  - for a concept page: `[{ table: 'concepts' }]`;
  - for the graph's two tables: `[]`.
- **`place`** (Decision 3) is `{ as, concept: { tapestryKey, name } }` or `null`. A row of Decision 3 holds only when it gives a concept, so a set that no concept reaches falls through to rows 4 to 6, and then to `null`.

## The read's seeds (VN12, VN13)

- **VN12** reads `test/helpers/wordGraph.js`'s seed:
  - Rover, Spot, tapestry protocol and the record, each under the first of its concepts in B11's order;
  - dog's header under dog, although it is an element of concept header and word;
  - dog's JSON Schema node under dog;
  - dog's second superset, which dog, animal and word reach, under dog;
  - the set "word kinds" under word;
  - `null` for the orphan set and the tag node.
- **VN13** reads `test/helpers/describeNodeGraph.js`'s seed, the one describe-node's partOf tests use:
  - bot's header, superset, crew, project, primary property and JSON Schema node, each under bot;
  - "two wired", a property wired to two headers as their core nodes graph: its wiring comes before its property, and of bot and person, neither under the other, bot comes first by name;
  - "tangled", in two property trees, under bot;
  - "wired only" as conceptGraph;
  - r2 under android, Word Only under word, and plain as `null`.

## The rendered Explorer (TR)

- **The mount.** The real `ExplorerPage.jsx` mounts at `/explorer` with `explorerRoutes.jsx` as its children, as `App.jsx` mounts it. The router stand-in keeps a history: Link and navigate carry `state`, Back returns to the entry before, and `window.location.href` follows the entry in view.
- **The graph.** One fake graph answers every read the Explorer sends, in the shapes the earlier suites pin, and holds the story's figures as their shapes, with made-up UUID keys. No figure from a live graph is pinned.
- **The clipboard and timers.** `navigator.clipboard` is the test's. Timers of a second or more are parked until the test fires them.
- **How the trail is read.** It is the one `nav` whose `aria-label` is X12, outside `main`. Its steps read from its text, split at hidden "›" separators.
  - A link step is an `a`; its accessible name is its `aria-label`, else its text.
  - The last step carries `aria-current="page"`.
  - "… {n} more" is a button in the nav.
  - "Copy link" is a Button outside `main` reading X13 or X14.
- **TR0 is a guard.** It shows that the fake graph draws every link the other tests press. It passes before and after the build.
- **Probes.** While the suite was written, a copy with the trail's checks switched off was run against today's code:
  - TR8's five old addresses open unchanged;
  - TR10's history and Back hold;
  - TR12's addresses are not rewritten;
  - TR7 reaches its step links.

  Each then stops at the trail. TR8 also fails on today's `from` rewrite, which drops the route, and that is the failure Decision 6 fixes.

## Edge cases

- [x] An unreadable route (a part of none of the four forms, an empty part, a comma), and a key in capitals: TA2.
- [x] A route that names a key twice: rule (a) goes to the later step, TL3.
- [x] A concept and its header as a word, one key: TL4 and TR6.
- [x] A marker beside a gone step, two gone side by side, a gone concept taking its table: TL8 and TR12.
- [x] Keeping again changes nothing, and one more step leaves one marker: TL7.
- [x] A name of exactly 32 characters, a first word over 14 characters, a last word over 16, surrounding spaces: TL10.
- [x] A name not yet read, a name that could not be read, a node with no name: TL11 and TR13.
- [x] A browser with no clipboard: TR9.
- [x] The Concept Graph API unavailable for the names: resolve answers 500, the keys stay and no step drops (TR13).
- [x] The word page's read fails: the trail keeps "Whole graph" and the key (TR13).
- [x] A role check still running, and a refusal: no context row (TR13).
- [ ] The narrow trail (PRD §5.20) and keyboard rules: out of scope (queue story 28).

## Test infrastructure

- **Runner.** Node's built-in runner through `test/registry.js`, which now lists `tapestry-explorer-trail-lib.test.js` and `tapestry-explorer-trail.test.js`. `test/operations.test.js` runs the read's suite.
- **Concept Graph API.** None. Every suite is stack-free, and no live suite is skipped.
- **Firmware state.** None. No concept changes.
- **Fixtures:**
  - `test/helpers/wordGraph.js` and `test/helpers/describeNodeGraph.js` (seeded graphs for `graphFake.js`);
  - `test/helpers/jsxRender.js` (the renderer);
  - the words file, read at run time.

## How to run

Never run the full `npm test` on this Mac: it writes live to the agent-memory instance. Each suite runs alone through the safe gate wrapper, whose stubs refuse curl and docker and whose conf points Neo4j at a dead port:

```
safe-run.sh test/tapestry-explorer-trail-lib.test.js
safe-run.sh test/tapestry-explorer-trail.test.js
safe-run.sh test/operations/graph/list-validation-nodes.test.js
safe-run.sh test/tapestry-explorer-wiring.test.js
```

The full gate runs in CI on the pull request.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-12 at commit 8f17c1192, the ADR's commit, plus these test files:

```
tapestry-explorer-trail-lib.test.js — 0 passed, 17 failed
  TA1–TA3, TL5, TL12  src/lib/explorerAddress.js exports readRoute() (… Decision 1 and Implementation notes); it exports
                      ["CONCEPTS_PATH","TABS","conceptPath","tabOf","NODE_PATH","nodePath","NODES_PATH"]
  TL1–TL4, TL6–TL11   src/lib/explorerTrail.js does not exist yet: the trail's rules as pure functions (… Decision 2 …)
  TL13                WORDS.X8 is "Whole graph" (… Decision 7); got undefined
  TL14                src/lib/explorerTrail.js does not exist yet (… Implementation notes)

tapestry-explorer-trail.test.js — 1 passed, 14 failed
  TR0 (guard)  PASS
  TR1–TR13     …: the context row holds the trail, one element nav named "Where you are" (X12) (… Decision 5, "The
               trail"); found 0   (TR9: "Copy link" (X13) stands in the context row beside the trail …; found 0)
  TR14         ui/src/pages/explorer/useTrail.js does not exist (… Decision 5, Implementation notes)

operations: graph list-validation-nodes — 9 passed, 4 failed
  VN6   the answer is ["concepts","node","place","pov","validationNodes"] …; got ["node","pov","concepts","validationNodes"]
  VN7   the declared result describes concepts, node, place, pov, validationNodes; got ["node","pov","concepts","validationNodes"]
  VN12  rover: the answer has place, where the node sits, or null (… Decision 3); got the keys [...]
  VN13  bot: the answer has place, where the node sits, or null (… Decision 3); got the keys [...]

tapestry-explorer-wiring — 10 passed, 1 failed
  S2    no alias '@tapestry/explorerTrail'; build.commonjsOptions.include holds no pattern that matches /repo/src/lib/explorerTrail.js

Unchanged and still passing: tapestry-explorer-page (37 of 37), tapestry-explorer-lib (8 of 8).
```

## Implementation (2026-12-12)

Every suite below passes through the safe gate wrapper with the implementation:

```
tapestry-explorer-trail-lib 17/17   tapestry-explorer-trail 15/15   list-validation-nodes 14/14   tapestry-explorer-wiring 11/11
tapestry-explorer-page 37/37        tapestry-explorer-lib 8/8       tapestry-explorer-concept 29/29   tapestry-explorer-word 18/18
tapestry-explorer-nodes 30/30       tapestry-explorer-marks 21/21   tapestry-explorer-fields 16/16    tapestry-explorer-table 20/20
tapestry-explorer-menu 13/13        tapestry-explorer-tokens 9/9    the four -lib suites of word, fields, nodes, concept (27, 14, 20, 30)
graph reads sharing _word.js or _conceptParts.js: check-elements, check-node, list-concepts (and -one, -placement),
  list-core-nodes, list-concept-relationships, list-node-concepts, list-node-fields, list-properties, list-nodes,
  list-sets, describe-node, describe-concept: all pass
operations/catalog-counts 15/15     external-cli 55/55
```

`vite build` succeeds. ESLint reports no error in the three new files; the changed files report the same errors they reported at HEAD, at moved lines.

### Changes to the tests

- **TA1** asserted that `URLSearchParams` leaves `~` unencoded. It writes `%7E`, as the ADR's Constraints say, and reads it back as `~`. TA1 now checks that a route without a cut encodes unchanged and that a route with one reads back the same after encoding.
- **CG15** (tapestry-explorer-concept) required every Explorer table to import `@tapestry/explorerAddress`. Decision 6 moves their links to `useTrailLinks` from `./useTrail`, so either import now passes.

### Choices the ADR left open

- A page whose key is not a tapestryKey (the older suites' `tk-…` keys) gets the trail "Whole graph" alone, and its links carry no route: the trail is spelled through `writeRoute` and `readRoute`, which take only tapestryKeys.
- A route step's name is read with `graph resolve`, and only a candidate whose key is that step's key counts. Otherwise the step is gone, as Decision 2 says; a failed read leaves the key in place.
- "Copy link" is the design system's secondary Button at size `sm`.

### Decision 8's measure

**The owner's instance, on the owner's yes (2026-12-12 22:44 UTC).** `tmp/explorer-connections-1/measure/measure.js` ran this branch's `list-validation-nodes` three times for each of the story's cases (ten keys: `tag` has two headers), with every read posted signed out to david.tapestry.ninja's read-only `/api/neo4j/query`. The endpoint gives no server time, so each figure is a statement's round trip less the median of seven `RETURN 1` round trips (44 ms; they ranged 31–140 ms).

| Case | Statement | Median round trip | Over the baseline |
|---|---|---|---|
| Rover (element) | wiring | 35.8 ms | below it |
| superset for the concept of dogs | wiring | 45.5 ms | 1.5 ms |
| | conceptsReaching | 43.0 ms | below it |
| reportsTo (property) | wiring | 41.8 ms | below it |
| | conceptsOfProperty | 93.6 ms | 49.6 ms |
| JSON schema for the concept of dogs | wiring | 37.0 ms | below it |
| primary property for the concept of dogs | wiring | 57.9 ms | 13.9 ms |
| Decentralized Lists (element) | wiring | 38.5 ms | below it |
| superset for the concept of physics manuscripts | wiring | 32.9 ms | below it |
| | conceptsReaching | 35.4 ms | below it |

The three concept headers return before any new statement. The slowest single run was reportsTo's conceptsOfProperty at 123.1 ms, 79 ms over the baseline. Every figure is within the 100 ms limit. Each `place` matched the story's table: element of dog, superset of dog, property of grok bot, jsonSchema and primaryProperty of dog, conceptHeader for both `tag` headers and irish setter, element of nostrhub nip, superset of physics manuscript.

**Plans.** The owner chose `EXPLAIN` on this Mac's local container. Its Neo4j refuses every transaction ("The database has encountered a critical error, and needs to be restarted"): the container's disk has been full since 2026-12-10. On the owner's next choice, `SHOW INDEXES` and `SHOW CONSTRAINTS` on the owner's instance stand in for the plans. The one `tapestryKey` index is on `TapestryNode`. The wiring statement and `conceptsReaching` start from it. `conceptsOfProperty` started from `Property` and scanned its 470 nodes. The owner chose the fix: ADR Amendment 1, pinned by VN14 (list-validation-nodes 14/14). Re-timed for reportsTo, the walk's median round trip is 37.8 ms, down from 93.6 ms. Every suite that uses the helper still passes: describe-node 18, enumerate 31, unenumerate 17, update-property 11, remove-property 8, list-properties 18.

## Review round 1 (2026-12-12)

Review round 1 asked for changes, and the owner ruled at its gate: fix every finding. ADR Amendment 2 settles how. These tests come first, from the Tester, before the fixes.

| Finding | Test | What it checks | Fails now because |
|---|---|---|---|
| Blocking 1 | TR4 | every step's name, link or current, carries `explorer-trail-name` | no step carries it |
| Blocking 1 | TR9 | "Copy link" is a `button` with `explorer-text-control` and `body-small`, not the design system's Button | it is the secondary Button |
| Blocking 1 | TR15 (new) | in `explorer.css`: `.explorer-trail-name` sets `min-height: var(--control-h)` (44 px); the row's gap is `var(--space-2)`; the list's `0 var(--space-1)`; a step's `var(--space-1)` | no name rule; gaps of `--space-4` and `--space-2` |
| Blocking 2 | TR5 | press "… 2 more", open Rover from the trail, Back: the pressed trail reads folded | Back shows every step |
| Non-blocking 1 | TR5 | the press moves focus to the first step it shows (dog), once; a change of tab moves it no more | focus does not move |
| Non-blocking 2 | VN15 (new) | `placeOf` over a hand read in a child: a key that is empty or `{}` is no concept in rows 3 and 4 | place names `{}` and `''` as concepts |
| Non-blocking 3 | VN15 | B11's tie decides rows 2, 3 and 4 when the losing concept is read first and sorts first by key | passes: it pins the code as built |
| Non-blocking 3 | VN16 (new) | `conceptsOfProperty` starts from `Property` with no option and from the index with `seek`; only `_word.js` passes `seek` | passes: it pins Amendment 1, item 2 |
| Non-blocking 3 | VN13 | every answer over describe-node's seed validates against the declared result | passes |
| Non-blocking 3 | suite header | VN6's answer names `place`; the EXPECTED NOW blocks name VN14, VN15 and VN16 | (documentation) |
| Non-blocking 4 | TR9 | after a refusal, a change of tab, then Back: X15 stays gone | X15 comes back |
| Non-blocking 5 | TR13 | the page's key and each route key, while their names read, carry `mono`; a name that has arrived does not | keys are in the body font |
| Non-blocking 6 | TR15 | every `font-weight` in `explorer.css` is `var(--font-weight-…)` | the current step's is `600` |
| Non-blocking 7 | none | a press whose `writeText` settles after "Copy link" has gone sets nothing | React shows no difference, so no render can tell; it is checked by reading |
| Non-blocking 8 | none | Amendment 1, item 2's wording | a document change |

**How the focus is read.** The suite now attaches a ref node to each ref inside the trail, and only there. Its `focus()` records the element. Refs elsewhere stay unattached, as before, so no other page changes behaviour.

**Proof that the tie cases bite.** With `first` in `_word.js` changed to take `keys[0]`, VN15 fails all four tie cases (each gives beta). The file was restored with `git checkout`.

**A correction during the fixes.** TR13's new check first looked for two links showing a key, dog's and Rover's. Every key of the suite starts `00000000`, and the schema page's own read names dog through its `place`, so only Rover's step shows a key. The check now asks that a link showing a key exists and that a link carries `mono` exactly when it shows one. With `mono` taken out of `Trail.jsx`, TR13 fails at it.

**Runs before the fixes** (safe wrapper):
- `tapestry-explorer-trail`: 11 passed, 5 failed. TR4, TR5, TR9, TR13 and TR15 each fail at a round-1 check.
- `operations/graph/list-validation-nodes`: 15 passed, 1 failed. VN15 fails on the four keyed cases alone.

## Review round 2 (2026-12-12)

Review round 2 passed with three non-blocking findings. The owner ratified Amendments 1 and 2 at its gate and asked for the three to be fixed first. One of them is a test:

- **TR11** now presses the fold of its thirteen-step trail. The fold counts no marker as a step, so X18 is the first step the press shows. TR11 checks that X18 is a span with `explorer-trail-name` and `tabIndex -1`, and that the press focuses it, once.
- It passes on the code as built, which already does this. With `ref={grab}`, `tabIndex={-1}` or `explorer-trail-name` taken off the plain step in `Trail.jsx`, one at a time, TR11 fails each time. The file was restored from a copy.

The other two findings change no behaviour:
- The resets in `useTrail.js` and `CopyLink.jsx` now run only when there is something to forget.
- Amendment 2 names the weight token.

With them in, every `tapestry-explorer-*` suite passes: 19 suites, `tapestry-explorer-trail` 16/0.

## The merge of staging (2026-12-12)

Merging staging brought story tapestry-explorer-search-tapestries #3's Picture page, `/explorer/picture`, under this story's trail. ADR Amendment 3 gives it the trail its drawings show, "Whole graph › Picture". Four checks pin it:

| Test | What it checks | Failed before the fix because |
|---|---|---|
| TA3 | `pageOf('/explorer/picture')` is `{ kind: 'picture' }` with no key, tab or route, even with `?route=concepts` | its kind was null |
| TL11 | the table step `picture` reads X172's third word, "Picture" | it read "picture" |
| TL12 | rule (f) gives the Picture page `[]` | it gave null |
| TR1 | from the Nodes page, the tab Picture opens `/explorer/picture` with no route, and the trail reads "Whole graph › Picture"; the tab Nodes goes back | the trail read "Whole graph" |

Run before the fix (safe wrapper): `tapestry-explorer-trail-lib` 14 passed, 3 failed (TA3, TL11, TL12); `tapestry-explorer-trail` 15 passed, 1 failed (TR1). TA1 still pins `TABLE_STEPS` as Decision 1 has it, so no route carries "picture" (Amendment 3, item 4).
