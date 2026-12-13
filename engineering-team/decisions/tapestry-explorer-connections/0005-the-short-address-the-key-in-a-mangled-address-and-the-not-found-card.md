# ADR 0005: The short address, the key in a mangled address, and the not-found card

**Status:** Accepted
**Date:** 2026-12-12
**Story:** `engineering-team/stories/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md`
**Number:** 0002 on this story's branch until the merge with staging; 0004 from then until the second merge with staging; 0005 since (Amendment 3, item 1).

## Context

The story asks for seven things:

1. A node's short address, `/explorer/node/{tapestryKey}`, opens the node with rule (f)'s trail.
2. The refusal shows no name of the node, and the same node opens after sign-in.
3. P14's card opens for a key that names nothing here (criterion 3) and for a kept address whose own node is gone (criterion 4).
4. A node's address that arrives mangled opens the one tapestryKey it holds, or the not-found page (criterion 5, the owner's Q3).
5. The reading state (criterion 6).
6. The tapestry skill and the operations catalog say the link's form (criterion 7, D62).
7. The Explorer still only reads (D3).

### What the code holds today (staging `d2cf465f0`)

- **The short address already opens.** `src/lib/explorerAddress.js`'s `nodePath(key)` writes `/explorer/node/{key}`, and `ui/src/pages/explorer/explorerRoutes.jsx:58` maps `node/:key` to `WordPage`. With no `route` the trail is rule (f)'s (ADR 0001 Decisions 1 and 4), and with no `from` the word is seen from B11's first concept (`explorerWord.js`'s `seenFrom`, ADR tapestry-explorer-read/0005). Story 7's smoke test opened six words this way on staging. Criterion 1 needs no code, only tests.
- **The refusal and the sign-in.** `ExplorerPage.jsx` renders the matched page through `<Outlet>` only while the gate is open (`OPEN`, line 59). A refusal, a signed-out reader or a running check renders `Refusal.jsx` or X21 alone, with no context row (line 130), and `useTrail` reads names only while `active` (the gate open). So no graph read leaves the page, and no node's name can show. `signIn` calls the product's in-page `login()` and changes no address. Once the gate opens, the outlet keyed by `opened` mounts the same page, which reads afresh (ADR tapestry-explorer-read/0001 Decisions 3 and 4). Criterion 2 needs no code, only tests.
- **The not-found outcome.** `WordPage.jsx` maps `wordOutcome`'s `not-found` (404 `unknown-node`, or 400 `invalid-input` on `node`) to `NotFound` with X49 and X50 (line 172). `ConceptPage.jsx` does so for `pageOutcome`'s `not-found` (line 114). Both report `{ key, gone: true }`, so the trail reads "Whole graph" (ADR 0001 Decision 4). `NotFound.jsx` draws the refusal's look: an `h2` title, `body-small` lines and "Go to Concepts", with no card and the key in body text. Three other outcomes share it and are not P14: a concept header with no superset (X100), a concept address for a node of another kind, and a word page for a node no concept reaches. The story keeps their look (the Product Owner's call).
- **A mangled address.**
  - `/explorer/node/{key}.` or `/explorer/node/{KEY}` match `node/:key` with the whole segment as the key. `list-validation-nodes` refuses a non-key with `invalid-input` and finds no node for an uppercase key, so both show X49 naming what arrived.
  - `/explorer/node/{key}/more` matches no Explorer route, and the catch-all opens the Concepts table.
  - A route or a `from` the Explorer cannot read already opens with no route, or falls back to B11 (ADR 0001 Decisions 1 and 6).
- **Keys.** Every tapestryKey the product makes is a UUID in small letters (Neo4j's `randomUUID()`, Node's `crypto.randomUUID()`). `explorerAddress.js`'s `KEY` (line 65) accepts either case, and the graph operations match a key exactly (`_nodes.js` `KEY_PATTERN`).
- **The reading state.** `WordPage.jsx` shows the long bar and a mounted card of bars under "Reading this word…" (X85's fourth string, `FILLS.thisWord`). While a page opened with no route waits for its read, the trail is "Whole graph" and the page's own step, its key cut to 8 in mono (ADR 0001 Decision 4, Amendment 2 item 5). Criterion 6 needs no code beyond the card's own states.
- **The skill and the catalog.**
  - `clients/cli/skill/SKILL.md` is the `tapestry-operations` skill that admin agents load. `test/external-cli.test.js` SK1–SK3 pin its frontmatter, its cold start and that every `` `tapestry …` `` span it shows is a CLI command. Today it names no Explorer link.
  - `docs/GRAPH_OPERATIONS_CATALOG.md` § Conventions has no link either.
- **The test harness's router.** The Explorer suites mount `explorerRoutes.jsx` under a stand-in router that matches splat routes (`test/tapestry-explorer-trail.test.js`, `makeRouter` and `routerModule`). `test/tapestry-explorer-word-lib.test.js` WA3 pins `{ path: 'node/:key', element: <WordPage /> }`.

### Orientation

The Concept Graph API on this Mac answered `/api/concept-graph/summaries` (55 concepts, 2026-12-12). The story reads no concept beyond story 7's: no read changes and no concept changes. The handles in the story's "Concepts touched" stay as ADR 0001 resolved them.

### Constraints

- The Explorer only reads (D3). No new operation and no new read: each outcome here uses a read that runs today, or none.
- JS without build; no new tooling (CLAUDE.md). Pure logic in `src/lib/` as CommonJS behind its `@tapestry/` alias, tested with `node --test`.
- Every string comes from the words file, by id. No new X id: X49, X50, X51, X85, X8, X13 and X43 serve as they stand.
- Old addresses keep opening their pages (story 7's Q1). A node address with an exact key, in small letters, keeps its route and `from` as ADR 0001 reads them.
- Light and Dark come from the tokens in `explorer.css`; no new token.

## Options considered

### Option A: a guard inside the word page over a pure reader of the node address, one more route, and P14 as a card of its own (chosen)

- A pure function in `explorerAddress.js` reads the part after `/explorer/node/` and says what it holds: one exact key, one key in another form, no key or two keys, or nothing.
- `WordPage`'s default export reads the location through it before the page mounts. An exact key opens the page as today. One key in another form gives a `<Navigate replace>` to its short address. No key or two keys give the not-found card with what the address held.
- `explorerRoutes.jsx` adds `node/:key/*`, with the same `<WordPage />`, so more path after the key reaches the guard and not the catch-all.
- A new component draws P14 as R3-NotFound draws it. The word page and the concept page use it for their `not-found` outcomes, and `NotFound.jsx` stays for the other three.
- Pros:
  - No new read. The rule is a plain function, tested without a browser.
  - `node/:key` with `<WordPage />` stays, so WA3 and every route the suites open keep their meaning.
  - `<Navigate replace>` makes Back skip the mangled address, as criterion 5 asks.
  - The pages the story keeps keep their look.
- Cons: two routes render one page; `WordPage`'s default export gains a branch.

### Option B: one splat route, `node/*`, and a separate guard component

`{ path: 'node/*', element: <NodeAddress /> }` reads the splat and renders `WordPage` with its key as a prop.

- Pros: one route for every node address.
- Cons: `WordPage` changes how it gets its key, and WA3, which pins `node/:key`, would need rewriting. Neither change serves the story.

### Option C: find the key at the server

`list-validation-nodes` (and `list-concepts`) would take any text and look for a key in it.

- Cons:
  - The address stays mangled, so "Copy link" copies the mangled form and Back returns to it.
  - The operation's input contract loosens for every caller, agents included: a typo would succeed silently through the CLI.
  - Rejected.

### Option D: restyle `NotFound.jsx` as P14 for every outcome it serves

- Cons: a concept header with no superset and a node of another kind would take X49's card look though they are not "no node". The Product Owner's call keeps them as stories 3 and 5 drew them. Rejected.

## Decision

We chose **Option A**. It adds no read and keeps every address and every route the suites pin. Back skips a mangled address. P14 is drawn where the story asks for it and nowhere else.

### Decision 1: the reader of a node's address

`explorerAddress.js` gains `nodeAddressOf(pathname)`, pure:

- **Not a node's address.** It answers `null` when the path's first two segments are not `explorer` and `node`.
- **The rest.** The rest is the path's segments after `node`: each decoded with `decodeURIComponent`, falling back to the raw segment when that throws, with empty segments dropped. So a doubled or trailing slash counts for nothing.
- **A tapestryKey in the rest.** It is a run of the UUID shape, `[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}` in either case, with no hex digit or hyphen next to it on either side. So the key is the whole of its run of hex digits and hyphens: `{key}.`, `<{key}>`, `"{key}"`, ` {key} ` and `{key})` hold it, and `{key}a` and `{key}-1` hold no key. Keys are compared in small letters, and a key found twice is one key.
- **The answer:**
  - `{ form: 'short', key }`: the rest is one segment, and it is a key written in small letters with nothing around it. The page opens as today, with the query: its route and its `from`.
  - `{ form: 'found', key }`: the rest holds one key, and only one, in any other way: capital letters, marks around it, more path before or after it. `key` is in small letters.
  - `{ form: 'none', held }`: the rest holds no key or two or more. `held` is the rest as decoded, its segments joined by `/`.
  - `{ form: 'empty' }`: there is no rest.
- The module's header comment states the rule beside the route grammar.

### Decision 2: the guard and the route

- **The guard.** `WordPage`'s default export reads `useLocation().pathname` through `nodeAddressOf`:
  - `found` renders `<Navigate to={nodePath(key)} replace />`. The node opens at its short address, with no route and no `from` (the Product Owner's call), and history replaces the mangled entry, so Back does not return to it.
  - `none` renders the not-found card of Decision 3 with `held` in X50. It sends no read, since no key can name a node, and it renders no status region.
  - `short` renders `<OneWord key={key} nodeKey={key} />` as today, `key` from the reader.
  - `empty` cannot reach the word page, since both of its routes need a segment.
  - The pathname, not `useParams()`, feeds the reader, so the rule does not lean on how the router decodes a param.
- **The route.** `explorerRoutes.jsx` adds `{ path: 'node/:key/*', element: <WordPage /> }` after `node/:key`. `/explorer/node` alone still matches only the catch-all and opens the Concepts table (the story's Out of scope).
- **The trail needs nothing new.** `pageOf` reads a single-segment node address with a key that is no tapestryKey, and any path of more segments, as a page whose trail is "Whole graph" (ADR 0001 Decision 4: readRoute refuses the key, or `kind` is null). A `found` address shows that trail for the one render before `<Navigate>` takes it to the short address, whose trail is rule (f)'s.
- **"Copy link"** on a `none` page copies the address as it arrived: the page in view is that address.
- **A concept's address is not searched** for its key (the story's Out of scope): a mangled one opens `ConceptPage`, which shows the card with what it held, through its `not-found` outcome.

### Decision 3: the not-found card (P14)

A new component, `ui/src/pages/explorer/NoNode.jsx`, takes `tapestryKey`, the text X50 names, and draws R3-NotFound's card:

- **The card.** The design system's `Card` with `className="explorer-mounted-card"`, which gives R3-NotFound's `--space-6` padding and the `--space-3` gap, as the word page's skeleton card has. Inside it stands the block of Nothing to show, `explorer-nothing`, at `--space-6` `--space-4` with `--space-2` between lines, and a new modifier `explorer-no-node` that sets `align-items: flex-start`.
- **The title.** `<h1 className="body explorer-nothing-title">` with X49: the page's one heading, in `body` and semibold, as R3-NotFound sets it.
- **X50.** It is split at `{tapestryKey}`, and the key stands in `<span className="mono explorer-no-node-key">`. A long text wraps (`overflow-wrap: anywhere`). The line is `body-small`, no wider than `--container-prose`.
- **X51's first string**, the same.
- **"Go to Concepts" (X51's third string).** A router `Link` to `CONCEPTS_PATH`, its plain path, as ADR 0001 Decision 6 keeps it: the Concepts table's trail starts afresh. It is `body-small`, an inline-flex 44 px high (`--control-h`) as R3-NotFound draws each link.
- **"Search the whole graph" (X51's second string)** is not drawn (Q2). Story 19 adds it between X51's first string and "Go to Concepts", where R3-NotFound draws it.
- **No other part.** No kind line, no tabs, no failure panel.
- **The context row** stands as story 7 built it. `WordPage` and `ConceptPage` keep reporting `{ key, gone: true }` for their `not-found` outcome, so the trail reads "Whole graph", and "Copy link" stands beside it.
- **Where it shows.** `WordPage`'s `not-found` outcome and its `none` form, and `ConceptPage`'s `not-found` outcome on every tab, draw `<NoNode tapestryKey={…} />` in place of `<NotFound title={WORDS.X49} …/>`.
- **`NotFound.jsx`** keeps its look for the other three outcomes, and its header comment says P14 is `NoNode.jsx`'s.
- **Light and Dark** come from the tokens the classes already use.

### Decision 4: the reading state and a failed read

No change. A short address brings no name, so the trail's last step shows its key cut to 8 in mono, and the main area the skeleton under "Reading this word…". A failed read shows X43 for "this word" with "Try again" (story 5). The Product Owner's call keeps both strings.

### Decision 5: where an agent or a tool reads the form (D62)

- **The skill.** `clients/cli/skill/SKILL.md` gains a section before "Never", "A link to a node, for your person". It says:
  - A node's link is the instance's web address, then `/explorer/node/`, then its tapestryKey, as in `https://tapestry.example.com/explorer/node/0a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d`.
  - The web address is the origin you chose with `tapestry use <url>`. When that is `http://localhost:<port>`, use the address your person opens in a browser.
  - Write it from a key you hold, with no read.
  - It opens that node's page in the Explorer, which only the instance's owner and its admins can open.
  - Hand your person one link for each thing you made or changed, and never open the page yourself: you read the graph through the operations (D18, D24).
  - No `` `tapestry …` `` span in the section names anything but a CLI command or a placeholder (SK3): the one it uses, `tapestry use <url>`, is a command.
- **The catalog.** `docs/GRAPH_OPERATIONS_CATALOG.md` § Conventions gains a bullet after "Naming a node", "A node's link, for a person". It gives the same form and says that only the owner and the admins open it. A tool writes it from the key with no read and hands it to a person, and the Explorer's pages are for people, so tools keep to the operations (D18, D24). It cites PRD D62 and this ADR.
- No operation's answer changes, and no CLI command is added (Q1).

### Decision 6: what Review checks after the merge into staging

No read changes, so no measure is needed before Review. The smoke test, signed in on staging and read-only, opens:

1. Staging's Rover by its short address, found by `graph resolve` there, and two of the other kinds of criterion 1. Each shows the trail of rule (f).
2. The same Rover with a trailing `.`, in capital letters, and with `/x` after its key. Each lands on the short address, and Back skips the mangled address.
3. The owner's Rover key (`12173775-1e3c-4b35-925f-1cf0f4e6c0b1`), which names nothing on staging: the card, with the trail "Whole graph".
4. `/explorer/node/hello`: the card naming `hello`.
5. A concept address whose key names nothing: the card.

Each in Light and Dark. A signed-out window shows X26, X27 and X28 for the short address.

## Consequences

- Every link an agent hands a person opens its node, or says plainly that this graph holds no such node. A link that a chat or a mail mangles still opens its node.
- `nodeAddressOf` is the one place that reads a node's address, so story 19's pasted key (X55) can reuse its key rule.
- Story 19 adds "Search the whole graph" to `NoNode.jsx`, between X51's first string and "Go to Concepts".
- Stories 15 and 16 replace `NotFound.jsx`'s other uses with their pages.
- The skill tells every admin agent the link's form. An agent that still opens the page is refused unless its key is an admin's, and it gains nothing over the operations.
- **Firmware reinstall required?** No. No concept changes.

## Implementation notes

- `src/lib/explorerAddress.js`: `nodeAddressOf(pathname)` (Decision 1), exported, with the header comment.
- `ui/src/pages/explorer/WordPage.jsx`: the default export's guard (Decision 2). Import `Navigate`, `useLocation`, `nodePath` and `nodeAddressOf`; drop `useParams` if it is unused. The `not-found` outcome draws `NoNode`. The header comment says what the guard does.
- `ui/src/pages/explorer/explorerRoutes.jsx`: `{ path: 'node/:key/*', element: <WordPage /> }`, and the header comment's table.
- `ui/src/pages/explorer/NoNode.jsx` (new): Decision 3.
- `ui/src/pages/explorer/ConceptPage.jsx`: its `not-found` outcome draws `NoNode`.
- `ui/src/pages/explorer/NotFound.jsx`: its header comment.
- `ui/src/pages/explorer/explorer.css`: `.explorer-no-node`, `.explorer-no-node p` (no wider than `--container-prose`, no margin), `.explorer-no-node-key` and the 44 px link.
- `clients/cli/skill/SKILL.md` and `docs/GRAPH_OPERATIONS_CATALOG.md`: Decision 5.
- Phase 3 adds the tests:
  - the pure reader, with every form of Decision 1;
  - the word suite's pins of criteria 1, 2 and 6 at a short address;
  - the guard's three forms and Back;
  - `node/:key/*`;
  - the card's parts and order, and "Search the whole graph" absent, on the word page and on the concept page;
  - the skill's and the catalog's text.

  Test-file changes are the Tester's.

## Out of scope

- "Search the whole graph" and the search box (story 19). The pasted key (story 19).
- The pages of nodes that are not words (stories 15 and 16). A concept header with no superset keeps its page from story 3.
- A concept address searched for its key. An Explorer address of no page form keeps opening the Concepts table (story 1).
- Rewriting the route's own node steps to small letters. A route step in capital letters reads as a step whose node is gone (ADR 0001 Decision 2's `dropGone`).

## Amendment 1 (Test Design, 2026-12-12; ratified by the owner at the Test Design gate): a segment holding no key opens as today

**Found at Test Design.**
- Five earlier Explorer suites write a node's key in a form of their own, `tk-rover`: the word, fields, marks and nodes suites, and the concept suite's links into word pages. Their fake graphs answer it, and some 120 addresses use it.
- Story 5's WP3 and story 6's WF16 pin that a key that is no tapestryKey at all, `/explorer/node/dog`, sends the page read and shows X49 from the read's `invalid-input`.
- Under Decision 1 as accepted, each of those addresses would be `none`: the card, with no read. None of those suites' word pages would open again.

There were two ways out. One re-keys those suites and their fake graphs as UUIDs. The other leaves a single segment holding no key as it is today. This amendment takes the second: the reader sees the same page either way, and no earlier suite changes.

**The change to Decision 1.** Its answers become:
- **`{ form: 'open', key }`**, which replaces `short`. The rest is one segment, and either it is a tapestryKey in small letters with nothing around it, or it holds no tapestryKey at all. `key` is the segment as decoded. The page opens as today, with its query. For a segment holding no key, the graph refuses the read (`invalid-input`), and the page shows the card naming the segment, as stories 3 and 5 built it.
- **`found`**: unchanged. The rest holds one key, and only one, in any other way.
- **`none`**: the rest is more than one segment and holds no key, or it holds two keys or more. The card with `held`, and no read.
- **`empty`**: unchanged.
- **The path's first two segments** are matched in either case, as the router matches them, so that every address the node routes take gets an answer.

**The change to Decision 2.** The guard renders `open` as it rendered `short`.

**What stays.** The key rule, Decision 3's card and every other decision. The reader sees the same card for every address with no key, naming what the address held. The one difference is a read that the graph refuses, for a single segment.

## Amendment 2 (Review round 1, 2026-12-12; to be ratified by the owner at the Review gate): what round 1 found

**Found at Review.** Round 1 (`engineering-team/reviews/tapestry-explorer-connections/2-opening-a-node-from-its-tapestrykey-and-not-found.md`) found seven things. Five of them change this ADR. The owner chose to fix all seven.

**1. The page's own step (Decision 2, "The trail needs nothing new").** That line is wrong for one kind of address.
- The trail writes the page's own key as the last step of its route, and a route's steps are split at ".". So a key part that holds two keys joined by "." reads as two steps.
- `/explorer/node/{k1}.{k2}` showed the card under "Whole graph › {k1's name} › {k2 cut to 8}", with links, and read k1's name. `/explorer/concept/{k1}.{k2}` read k1's name too, before its own read failed.
- **The change.** The page's own step joins the trail only when its key reads back as one step. Otherwise the trail is "Whole graph" alone, as on any page with no step of its own, and it reads no name. A key that is one tapestryKey joins as before.

**2. The prefix in capital letters (Decision 1, as Amendment 1 changes it).** The router and the reader match `explorer` and `node` in either case, but the trail and "Copy link" read the address as it is written. So `/Explorer/Node/{key}` opened the node with the trail "Whole graph" and kept that address.
- **The change.** `open` needs the prefix written `explorer/node`, in small letters. With any other case, a key part that holds one key answers `found`, so the page moves to the short address.
- A key part that holds no key, or two, answers as before: one segment with no key is `open`, anything else is `none`.

**3. A doubled slash (Decision 1, "The rest").** "A doubled or trailing slash counts for nothing" holds for the reader only.
- react-router-dom's `node/:key` cannot match an empty segment. So `/explorer/node//{key}` opens the Concepts table through the catch-all, and the guard never sees it.
- No criterion names a doubled slash, and this ADR adds no route for one.

**4. Decoding (Decision 1, "The rest").** Each run of percent escapes decodes as one, so a character of several bytes decodes.
- A run that is not valid UTF-8 decodes character by character. Each character whose escapes decode is decoded, and each escape that does not stays as it arrived (wording and rule of round 2).
- An escape that stays as it arrived is a boundary when the reader looks for keys, as a mark is. So a stray byte right before a key no longer hides it (round 2).
- Before, one bad escape kept the whole segment raw. So `%3C{key}%3E%` put `3C` against the key, and no key was found.

**5. The web address (Decision 5).** "The origin you chose with `tapestry use <url>`" is wrong when the command ran with `--instance` or `TAPESTRY_INSTANCE`, since the skill says those win over that default.
- **The change.** The web address is the origin of the instance the command ran against: `--instance`, `TAPESTRY_INSTANCE`, or the default from `tapestry use <url>`.
- The skill also says "one link for each node": a relationship has no tapestryKey. The catalog already says "a link for each node".

**What stays.** Every other decision. Round 1's other two findings change no decision. One adds tests to the plan. The other removes two lines of code that did nothing: a filter of decoded segments that can drop nothing, and a link colour that `.explorer a` already sets.

**Round 2 (2026-12-12).** Round 2 of the review found six more things, none blocking, and the owner chose to fix them too. Item 4 above now says what the code does. Three more change this ADR:

**6. The page's own step, of its own kind (item 1).** A node's key that reads back as one step of another kind joins no step either. `concepts` reads as the Concepts table, `~` as a cut, and `c-{key}` as a concept. While such a page reads, its trail is "Whole graph" alone. Before the story, the trail showed that step.

**7. The prefix, as decoded (item 2).** The reader decodes the first two segments before it matches `explorer` and `node` in either case, as the router does. `open` still needs them written `explorer/node` as they arrive. So `/explor%65r/node/{key}` answers `found` and moves to the short address.

**8. This machine (item 5).** The skill's sentence for a local instance names `localhost`, `127.0.0.1` and `[::1]`, as its "Choose the instance" does.

Round 2's other findings change tests and comments only.

## Amendment 3 (the merge with staging, 2026-12-12; to be ratified by the owner before the merge into staging): story 5's word tabs, and this ADR's number

**Found at the merge.** While this story was in review, two other stories of this epic reached staging: #5, a word's Relationships tab, with ADR `0002-a-words-relationships-tab`, and #7, a relationship's page, with ADR `0003`. Two things follow.

**1. This ADR's number.** It was 0002 on this story's branch, but story 5's ADR took 0002 on staging first, so this ADR became 0004. Then, during review rounds 4 and 5, story 4 (links by key in a word) reached staging with its own ADR `0004-links-by-key-in-a-word`, and a second merge with staging (2026-12-13) moved this ADR to 0005. Every citation of it in this story's files says 0005, except the review's rounds 4 and 5, which record the number it had then. Story 5's citations of its own 0002 and story 4's of its own 0004 stand.

**2. The word page's routes.** Story 5 made `node/:key` a parent route with three children:
- the word's own address opens its Overview;
- `relationships` opens its Relationships tab;
- `*` moves any other path under the word to its Overview, with the address's query kept (`ToWordOverview`; story 5's WRP2 pins this).

So this story changes as follows (rewritten at review round 4, 2026-12-13: the move happens in the guard, before the page reads):
- **The route.** Decision 2's `node/:key/*` goes. Story 5's children bring every path under `node/:key` to `WordPage`, so its guard still reads every node address first. The guard does the move itself, before the page reads. Story 5's `*` child only renders inside a word's view, which a key that names nothing, a read still running and a failed read never draw. That child stays as it is, and nothing this story opens reaches it.
- **The change to Decision 1, as Amendments 1 and 2 change it.** `open` now means "the routes take it as they are". That is either of these:
  - one segment holding no key (Amendment 1), alone or followed by a word's tab, `relationships`, in either case, as the router matches it;
  - the key first, written as the short address writes it, under `/explorer/node` written so, alone or followed by `relationships` written so.
- **A new outcome, `more`.** This is the key written as the short address writes it, then more path that holds no other key and is not `relationships` written so. The guard moves it at once, with `replace`, keeping the address's query, as story 5's `*` child does:
  - to the word's Relationships tab, when the more path is that tab in other letters, such as `/explorer/node/{key}/Relationships`;
  - to the word's own address otherwise, such as `/explorer/node/{key}/more` or `/explorer/node/{key}/relationships/x`.
- **`found`, `none` and `empty` are unchanged.** A key written another way, or with more path before it, moves to the short address with no query. No key, or two keys, shows the card. The one exception: a segment holding no key, followed by the tab, is `open`.
- **`found` opens the Overview**, not a tab. `/explorer/node/{KEY}/relationships` moves to `/explorer/node/{key}`.
- **Two differences from criterion 5.** An address that has more path after a correctly written key and a route in its query, such as `/explorer/node/{key}/more?route=…`, now keeps its route. That is what story 5 does for any unknown path under a word. And a correctly written key followed by a word's tab in other letters, such as `/explorer/node/{key}/Relationships`, lands on that tab's address, `/explorer/node/{key}/relationships`, not on the short address. A key with something around it still loses its query and lands on the short address.

**What stays.** Every other decision and amendment.
