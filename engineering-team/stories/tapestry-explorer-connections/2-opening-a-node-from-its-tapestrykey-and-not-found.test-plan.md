# Test Plan: Story 2 — Opening a node from its tapestryKey, and Not found

**Story:** `engineering-team/stories/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0005-the-short-address-the-key-in-a-mangled-address-and-the-not-found-card.md`, with its Amendment 1 (ratified at this gate)
**Date:** 2026-12-12
**Loom:** A11.8

## Coverage map

Both suites are stack-free.

- **New:** `test/tapestry-explorer-node-address-lib.test.js`, with NA1 to NA12 for the pure reader (NA12 from the merge with staging) and LK1 and LK2 for the skill's and the catalog's text.
- **Gains tests:** `test/tapestry-explorer-trail.test.js`, the connections epic's rendered suite, gains NK0 to NK9 on its harness (NK7 from review round 1, NK8 from round 2, NK9 from round 4). No suite in this repository requires another, and a copy of that harness would add some 600 lines, so the tests go into the suite itself.

| Criterion | Tests | Level |
|---|---|---|
| 1. A short address opens its page with no route (B16, B24, rule f) | NK1 (the four check figures' trails as shapes; the address kept with no navigation; one page read for the key). Story 7's TR7 holds the other figures. Story 5's WP4 holds "seen from the first concept of B11's order". | render |
| 2. The refusal, and the same node after sign-in (P13, B2) | NK2 (signed in as neither: X22, X24 and X25, no context row, no name of the node, no graph read; signed out: X26, X27 and one "Sign in"; the press, then the same address opens Rover with its trail) | render |
| 3. The not-found page (P14) | NK3 (one design-system Card; the page's one heading, X49, in body; X50 with the key in mono and wrapping; X51's first string; "Go to Concepts" 44 px high, inline-flex, to the plain Concepts path; nothing else in the card or in main; no "Search the whole graph"; no refusal look; the trail "Whole graph" as the current page; "Copy link"; the press opens the Concepts table) | render, CSS |
| 4. A kept address whose own node is gone | NK4 (word page with route and from, with from, with route; concept page on Overview, Elements, Core nodes and Relationships, with and without a route; each the card naming its key, the address not rewritten); NK7: a concept's address with a full stop after its key, or two keys joined by "." | render |
| 5. An address the Explorer cannot read (Q3) | NK5, NK7, NK8 and NK9, and NA1 to NA10 and NA12 for the reader's rule (listed under "Mangled addresses"; NA12 and NK9 under "The merge with staging") | render, unit |
| 6. Each part's three states (B34) | NK6 (while reading: the top bar, "Whole graph" and the key cut to 8 in mono, the caption "Reading this word…", the bar and the mounted card of bars; a failed read: X43 for "this word" with "Try again"; the card with no caption). Light and Dark: `test/tapestry-explorer-tokens.test.js` T8 holds every rule in `explorer.css` to tokens, with no colour literal, so the card's new rules follow Dark. | render, CSS |
| 7. Where an agent or a tool reads the link's form (D62) | LK1 (the skill's section "A link to a node, for your person" before "Never": the path, an example link, `tapestry use <url>`, localhost, no read, owner and admins, the person, never opening the page), LK2 (the catalog's convention after "Naming a node": the path, owner and admins, no read, D62 and the ADR). The existing SK3 in `test/external-cli.test.js` holds every `` `tapestry …` `` span in the skill to a real command. | static |
| ADR Decision 1 with Amendments 1 to 3 (the reader) | NA1 to NA10, and NA12 for Amendment 3 | unit |
| ADR Decision 2 with Amendment 3 (the guard, under story 5's routes, which replaced the route `node/:key/*`) | NK5 (more path after the key reaches the guard, not the catalog's catch-all; the move is a replace), NK6 (it moves before the read) and NK9 (a tab in other letters) | render |
| ADR Implementation notes (pure CommonJS) | NA11, beside story 3's CL1 | static |

Decision 6, the smoke test after the merge into staging, is no test. Review runs it as the ADR says.

### Mangled addresses (criterion 5)

**One key, found (NK5 and NA6).** Each opens at the short address in small letters, by a replace, and Back returns to the address before it:

- a full stop after the key;
- the key all in capitals, or half in capitals;
- quotation marks or angle brackets around it;
- spaces, encoded as `%20`, around it;
- a bracket and a comma;
- more path after it, or path before it;
- the same key twice;
- a mangled address that carried a route and a `from`, which it loses.

**Nothing to open (NK5 and NA8).** No key, or two keys, shows the card naming what the address held, with no read:

- `hello/world`;
- two keys in two segments, or in one separated by a comma;
- two keys that run together beside another segment.

**The rest (NK5).**

- A mangled key that names nothing moves to its short address, then shows the card with the key in small letters.
- `/explorer/node/hello` keeps today's read and shows the card naming `hello` (Amendment 1).
- An unreadable route gives the trail of rule (f).

## The reader's shapes

The ADR, as Amendment 1 changes it, fixes these shapes. The Implementer changes one only by bringing it back to this plan.

`nodeAddressOf(pathname)` answers:
- `null` unless the first two segments, decoded, are `explorer` and `node`, in either case. `open` needs them written `explorer/node` as they arrive: under any other prefix, a rest holding one key answers `found` (Amendment 2, items 2 and 7);
- `{ form: 'empty' }` when nothing follows;
- `{ form: 'open', key }`: one segment that is a tapestryKey in small letters, or holds no tapestryKey at all. `key` is the segment as decoded.
- `{ form: 'found', key }`: one key, and only one, in any other way. `key` is in small letters.
- `{ form: 'none', held }`: more than one segment and no key, or two keys or more. `held` is the decoded segments joined by `/`.

How the rest is read:
- **Decoding.** Each run of percent escapes decodes as one. A run that is not valid UTF-8 decodes character by character, and an escape that does not decode stays as it arrived (Amendment 2, item 4).
- **Raw escapes.** An escape that stays as it arrived is a boundary when the reader looks for keys (Amendment 2, item 4).
- **Empty segments** drop, so a trailing or doubled slash counts for nothing to the reader. The router sends a doubled slash after `node` to the catch-all before the guard sees it (Amendment 2, item 3).
- **A key** is a run of the UUID shape, in either case, with no hex digit or hyphen next to it.
- **Duplicates.** A key found twice is one key.

## The rendered tests (NK)

- **The harness.** The trail suite's harness, unchanged. It mounts the real `ExplorerPage.jsx` with `explorerRoutes.jsx` under a stand-in router that keeps a history, over one fake graph.
  - The router's URL parsing percent-encodes an address typed into it, as a browser does.
  - `p.router.go(address)` is the reader typing an address after the page opened.
- **Rex.** The suite's keys are digits only, so `K.rover.toUpperCase()` is `K.rover`. NK5 uses a graph with one more word, Rex, an element of dog whose key holds letters (`a1b2c3d4-…`). `GONE2` holds letters and names no node.
- **How the card is read.** In `main`, the page's one `h1` reads X49 and stands in a node whose `data-ds` is `Card`. Then:
  - The card's text is X49, X50 filled, X51's first string and "Go to Concepts", run together, and main's text is the card's.
  - In the line X50, one element with the class `mono` holds the key.
  - One of that element's classes has a rule in `explorer.css` setting `overflow-wrap: anywhere`.
  - The card's one link has a class whose rule sets `display: inline-flex` and a `height` or `min-height` of `var(--control-h)`. `explorer-text-control` is one.
  - The lines stand in `.explorer-no-node`, whose rule sets `align-items: flex-start`. Decision 3 names both classes.
- **How "nothing of the graph read" is read.** The fake records every call under `/api/tapestry/graph/`. NK2 asserts none, each time beside a check that the refusal shows, so the role check ran (workflow 3, "Common pitfalls"). NK5 asserts none for a held address beside the card's checks.

## Edge cases

- [x] A trailing slash and a doubled slash (NA2, NA3), for the reader. In a browser, `/explorer/node//{key}` opens the Concepts table (Amendment 2, item 3); no test claims otherwise.
- [x] A segment that does not decode (NA9).
- [x] A run longer than a key, or with a hyphen beside it (NA5): no key.
- [x] A key beside a letter that is no hex digit (NA6): found.
- [x] Curly quotation marks a chat adds (NA6).
- [x] A mangled address with a query (NK5): it loses the query.
- [x] A held text that is long or has no spaces wraps (NK3's `overflow-wrap` check).
- [x] The first two segments in capitals (NA10), as the router matches them; a key under them moves to the short address (NA10, NK5; Amendment 2, item 2).
- [ ] Concurrent calls: none apply. The reader is pure, and a page reads once.
- [ ] Concept Graph API unavailable: no read changes. Story 5's and story 3's suites hold a failed page read; NK6 holds it once more for a short address.

## Earlier suites this story's design meets

- **`tk-…` keys.** The word, fields, marks, nodes and concept suites write node keys as `tk-<slug>`, and story 5's WP3 and story 6's WF16 pin that `/explorer/node/dog` sends the page read. Under Decision 1 as accepted, those addresses would have been `none`, with no read. Amendment 1 keeps a single segment holding no key as it is today, so none of those suites changes. The probe below ran them.
- **WA3** (`tapestry-explorer-word-lib.test.js`) pins `{ path: 'node/:key', element: <WordPage /> }`. Decision 2 keeps that route and adds `node/:key/*`, so WA3 stands.
- **WP3, CG3 and WF16** pin X49 as the page's one `h1`, X50 as the text of one element, and "Go to Concepts" to the Concepts path. The card keeps each, so they stand.
- **CG15** pins that `NotFound.jsx` exists and imports `@tapestry/explorerAddress`. It stays for the other three outcomes.

## Review round 1 (Amendment 2)

Round 1 of the review found seven things, and the owner chose to fix all of them. These tests come before the fixes and fail for their reasons:

| Finding | Tests | Fails before the fix because |
|---|---|---|
| Blocking 1: two keys joined by "." (Amendment 2, item 1) | NK5's held list gains `{rover}.{dog}`. New NK7: a concept's address holding `{dog}.{rover}`, on its overview and on Elements with a route | the trail reads two steps with links, and a `graph resolve` read goes out |
| Blocking 2: the web address (item 5) | LK1 gains `--instance` and `TAPESTRY_INSTANCE`, and "each node" | the section names only `tapestry use <url>`, and says "each thing" |
| Non-blocking 1: the prefix in capitals (item 2) | NA10 rewritten: `/Explorer/Node/{key}` and `/explorer/Node/{key}` are `found`; no key or two keys answer as before. NK5 gains `/Explorer/Node/{Rex}` and `/explorer/NODE/{Rex}`: the short address by a replace, with rule (f)'s trail | the reader answers `open`, and the page keeps the address as it came |
| Non-blocking 2: a doubled slash (item 3) | none: the ADR and this plan say it holds for the reader only | |
| Non-blocking 3: decoding (item 4) | NA9 gains `%3C{key}%3E%` (found) and two held texts, `a%20b%/x` and `%E0%A4%41/x`. NK5 gains `%3C{Rex}%3E%` | one bad escape keeps the whole segment raw |
| Non-blocking 4: test gaps | LK2 gains "person", "open no page" and "each node". NK7 covers a concept's address with a full stop after its key (Decision 2's last bullet). The harness's `matchRoutes` decodes each segment with a fallback to the raw text, as react-router-dom keeps a path it cannot decode | LK2 and NK7's first case pass: they guard what holds |
| Non-blocking 5: wording and dead code | LK1's "each node". The dead filter and the repeated colour have no test: the existing suites hold their behaviour | |

## Review round 2 (Amendment 2, items 4, 6, 7 and 8)

Round 2 found six non-blocking things, and the owner chose to fix them too. The tests come first:

| Finding | Tests | Fails before the fix because |
|---|---|---|
| 1. A raw escape right before a key hides it (item 4) | NA9 gains `%A0{key}` and `%E2%80%9C%E2{key}` (found), and the held text `%E2%80%9C%E2/x`, which shows the curly quotation mark decoded and the stray byte as it arrived | `A0` or `E2` stays against the key; the whole run falls back escape by escape |
| 2. The wording of decoding | none: the ADR, this plan and the module's header say what the code does | |
| 3. LK2's "person" passes on the title | LK2 scans the bullet without its bold title | passes: it guards text that holds |
| 4. An NA9 case that passes on the old code | dropped (`%E0%A4%41/{key}`); the held case beside it stays | |
| 5. Doc mismatches | none: the trail suite's notes, this plan's Coverage map, the harness comment | |
| 6. A page key of another kind (item 6) | NK8: a node's address whose key is `concepts` or `c-{dog}`, while its read is held: the trail reads "Whole graph" alone | the trail shows the Concepts table's step, or a concept step for dog with its key cut to 8, while the page reads |
| 6. The prefix, as decoded (item 7) | NA10 gains `/explor%65r/node/{key}` and `/explorer/n%6Fde/{key}` (found). NK5's prefix loop gains `/explor%65r/node/` | the reader answers null, and the word page opens with no key |
| Round 3: the scan blanked a `%XX` that a `%25` wrote (item 4) | NA9 gains `%25{key}` (found) and `{key}/%25{other key}` (none) | `%25{key}` decodes to `%12…`, and the scan blanked `%12`, so the key was lost |
| 6. This machine (item 8) | LK1 checks `127.0.0.1` and `[::1]` | the sentence names localhost only |

## The merge with staging (Amendment 3)

Stories 5 and 7 of this epic reached staging while this story was in review. Story 5 gave the word page child routes, so more path after a key now reaches the word's tab or its "Overview". The reader changed to match, and so did these tests:

| Change | Tests | Fails on round 3's reader because |
|---|---|---|
| More path after the key written so is `open` (item 2; replaced at review round 4, below, where all but `{key}/relationships` answer `more`) | NA12: `{key}/relationships`, `{key}/more`, `{key}/x/y`, `{key}/overview`, `{key}/{key}` and `{key}/{KEY}` are open. NA6 drops `{key}/more` and `{key}/x/y` from found, and gains `{KEY}/relationships` and `{key}./more`. NA7 swaps its two cases that are now open for `{KEY}/{key}` and `x/{key}/{key}` | the old reader answered found, so `/explorer/node/{key}/relationships` moved to the word's "Overview" and story 5's tab never opened |
| A segment holding no key, then "relationships", is `open` (item 2) | NA12: `hello/relationships` is open with `hello`; `hello/overview`, `hello/relationships/x` and `{key}/relationships/{other key}` are none | the old reader answered none for it |
| This ADR's number (item 1) | LK2 checks that the catalog's bullet cites `tapestry-explorer-connections/0005` | the bullet cited 0002, which is now story 5's ADR; after the first merge it cited 0004, which the second merge (2026-12-13) found taken by story 4's ADR |

Every rendered NK test passed unchanged on the merge: story 5's `*` route still brought `/explorer/node/{key}/x` to the short address with `replace`. Story 5's and story 7's own suites pass on the merged tree.

### Review round 4 (Amendment 3, item 2, as rewritten)

Round 4 found that story 5's `*` route only moves an address inside a word's view. A key that names nothing, a read still running and a failed read kept the mangled address. The owner chose option (a): the guard moves it before the page reads. The tests come first:

| Finding | Tests | Fails before the fix because |
|---|---|---|
| Blocking 1: more path after a key written so moves only inside a word's view | NA12: `{key}/more`, `{key}/x/y`, `{key}/overview`, `{key}/{key}`, `{key}/{KEY}`, `{key}/relationships/x` and `{key}/Relationships/x` answer `more` with no tab. NK5: `{gone key}/more`, with and without a route, moves to the short address with its query by a first navigation that replaces, then shows the card. NK6: `{key}/more` with its read held stands at the short address with the trail "Whole graph" and the key cut to 8, and still there under X43 | the reader answers `open`, so the card shows at the address as it arrived, and the trail reads "Whole graph" alone while the page reads |
| Non-blocking 1: a word's tab in capitals | NA12: `{key}/Relationships` and `{key}/RELATIONSHIPS` answer `more` with the tab; `hello/Relationships` and `hello/RELATIONSHIPS` answer `open` with `hello`. NK9: Rover's tab in capitals moves to the tab written so, its query kept, with the trail of rule (f); `hello/Relationships` reads `hello` and the card names it | the address keeps its capital and the trail reads "Whole graph" alone; `hello/Relationships` shows the card naming `hello/Relationships` with no read |
| Non-blocking 2: NA12's place | NA12 moves before the runner | |
| Non-blocking 3: "NK0 to NK6" | the trail suite's notes and the registry say NK0 to NK9 | |
| Non-blocking 4: story 5's four navigations | none: option (a) moves `{key}/more?from={wrong}` once, then story 5's own rewrite of `from` | |

## Test infrastructure

- Test framework: Node's built-in runner, through each suite's `run()` and `test/registry.js`. The new lib suite is registered after the trail suite.
- Concept Graph API: not used. No live suite.
- Firmware state: none.
- Fixtures: the trail suite's fake graph, plus Rex and `GONE2`. The planning reads stay in the main checkout's `tmp/explorer-connections-1/planning-reads/`; no test pins a live figure.
- Safety on this Mac: every run goes through the worktree's `tmp/explorer-connections-2/safe/safe-run.sh`. It puts stubbed `curl` (exit 7) and `docker` (exit 1) first on PATH, sets a dead-conf `BRAINSTORM_CONF_PATH` and dead endpoints, and leaves `TAPESTRY_CONTAINER` unset. The stubs were checked (7 and 1), and each log has 0 lines of `safebin:`.

## How to run

```
tmp/explorer-connections-2/safe/safe-run.sh test/tapestry-explorer-node-address-lib.test.js
tmp/explorer-connections-2/safe/safe-run.sh test/tapestry-explorer-trail.test.js
```

CI runs both from the registry. Never the full `npm test` on this Mac.

## Verification

Confirmed on 2026-12-12 on branch `A11.8-open-by-key-not-found` at `edc2858f0`, with the tests uncommitted.

**The new tests fail with the current code:**

```
tapestry-explorer-node-address-lib: 0 passed, 13 failed
  NA1 to NA11  src/lib/explorerAddress.js exports nodeAddressOf(pathname) (ADR … Decision 1; Implementation notes); it exports [...]
  LK1          clients/cli/skill/SKILL.md has a section "A link to a node, for your person" (…)
  LK2          the catalog's Conventions hold a bullet "**A node's link, for a person**" (…)

tapestry-explorer-trail: 19 passed, 4 failed
  TR0 to TR15, NK0, NK1, NK2  PASS
  NK3  the key 0a1b2c3d-…: the title stands in a design-system Card, as R3-NotFound draws P14 (… Decision 3); it stands in no Card
  NK4  a word page with a route and a from (…): the title stands in a design-system Card … it stands in no Card
  NK5  "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d.": the browser shows the node's short address … at /explorer/node/a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d.
  NK6  the nothing-to-show state: the title stands in a design-system Card … it stands in no Card
```

**A probe showed every new test can pass and no earlier suite breaks.** A throwaway build of the ADR was written in the worktree, run, then reverted, and nothing of it is committed. It had:
- the reader;
- the guard in `WordPage`, and the route `node/:key/*`;
- a `NoNode.jsx` on the design system's Card, used by the word page and the concept page;
- two rules in `explorer.css`.

Under it:
- NA1 to NA11 passed, and LK1 and LK2 failed, since the probe wrote no docs.
- The trail suite passed 23 of 23.
- The earlier suites (see "Probe of earlier suites" below) passed as on the branch.

### Probe of earlier suites

Each suite was run through the safe wrapper, with 0 lines of `safebin:` in every log.

| Suite | Under the probe |
|---|---|
| tapestry-explorer-word-lib (WA3) | 27 passed, 0 failed |
| tapestry-explorer-concept-lib (CL1) | 30 passed, 0 failed |
| tapestry-explorer-lib | 8 passed, 0 failed |
| tapestry-explorer-tokens (T8) | 9 passed, 0 failed |
| tapestry-explorer-wiring | 11 passed, 0 failed |
| tapestry-explorer-trail-lib | 17 passed, 0 failed |
| tapestry-explorer-word (WP3) | 18 passed, 0 failed |
| tapestry-explorer-concept (CG3, CG15) | 29 passed, 0 failed |
| tapestry-explorer-fields (WF16) | 16 passed, 0 failed |
| tapestry-explorer-marks | 21 passed, 0 failed |
| tapestry-explorer-nodes | 30 passed, 0 failed |
| tapestry-explorer-page | 37 passed, 0 failed |
| tapestry-explorer-gate | 19 passed, 0 failed |
| tapestry-explorer-menu | 13 passed, 0 failed |

On the branch with the tests, and no probe:
- `gate-result-record`, which scans every test file and the registry, passed 34 of 34.
- `external-cli`, whose SK1 to SK3 pin the skill, passed 55 of 55.

The probe's diff is kept for the Implementer in the worktree's `tmp/explorer-connections-2/probe/`. It is a reference, not a requirement.
