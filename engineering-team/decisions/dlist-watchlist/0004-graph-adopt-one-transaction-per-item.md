# ADR 0004: `graph adopt` adopts each item of a watched DList in one transaction, composing the element writes it already has

**Status:** Accepted
**Date:** 2026-12-09
**Story:** `engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`

## Context

Story 4 adopts one item of a watched DList, or every item of one, into the owner's graph with no LLM involved. Its acceptance criteria:

- **AC1:** an item that fits becomes the owner's own element, with a new external source (`bTagType` pointer) that the element links to by `SOURCED_FROM`. An unlinked external source that already names the item's address is linked to instead of a second being made.
- **AC2:** an item that doesn't fit comes in as the other author's node, added with `tolerate`, with an external source (`bTagType` inherit) it links to.
- **AC3:** an item that isn't adopted is `skipped` with its reason, and nothing changes. The reasons are already adopted, rank too low, no rank, not watched, own, and not found.
- **AC4:** a whole watched DList in one call, with `dryRun`.
- **AC5:** owner and admins only, the shell with no sign-in, `/docs`, the catalog row, and a live run through the external CLI.

**Orientation.** The concepts this story touches are data the owner made on his instance, not firmware. So the local stack's `/api/concept-graph/summaries` can't show them. I read them on david.tapestry.ninja instead, through the public read routes and Zeus's `graph resolve`, `list-elements` and `list-relationships` (2026-12-09):

| What | Handle or key on the owner's instance | Shape that matters here |
|---|---|---|
| Watchlist for DLists | `39998:<TA>:watchlist-for-dlists` (`e3b89102-…`) | One element, "rabbit breeds", whose section `watchlistForDlists` holds `zTag` `39998:f23a1ed7…:rabbit-breed` and `conceptTapestryKey` `5cad8c24-…` |
| external source | `39998:<TA>:external-source` (`80445d12-…`) | Schema requires `name`, `slug`, `description` and `sourceType`; `bTag` and `bTagType` are optional strings; `x-tapestry.unique` is `[name, slug]`. 27 elements; 5 are linked to by `SOURCED_FROM` |
| sourced from | the relationship type element `39999:<TA>:sourced-from-c33fd50a`, alias `SOURCED_FROM`, `nodeToType` externalSource | Declared, so `relationship-type-allowed` lets it through |
| source type | `39998:<TA>:source-type` (`f81fc949-…`) | Element "nostr" (`f7acfc0b-…`). External sources write it as `sourceType: "tapestry:f7acfc0b-…"` |
| rabbit breed | `39998:<TA>:rabbit-breed` (`5cad8c24-…`) | Requires `name`, `slug` and `description`; key `rabbitBreed`. Five elements: own Dutch and Belgian Hare; Netherland Dwarf, English Lop and Flemish Giant as other authors' nodes, each kept beside and linked to its external source |

The items the router brings carry the item's section under the same key the owner's concept uses (`rabbitBreed`), and may carry more than one `z` tag. Netherland Dwarf carries f23a1ed7's header and its author's own.

**What the code already has:**

- **The element writes.**
  - `graph create-element` (`src/operations/catalog/graph/create-element.js`) locks the concept's header, builds the element's JSON and runs rules 7 and 10 on it before writing anything. It answers `already-exists` when the instance's own element of the concept already has the name.
  - `graph add-to-concept` (`add-to-concept.js`) takes any node and keeps another author's section beside the letter. With `tolerate: true` it collects the two misfits instead of throwing them (ADR 0001).
  - `graph add-relationship` (`add-relationship.js:48–63`) MERGEs one typed relationship.
  - Each is a declaration whose `apply(inputs, ctx)` does its work in `ctx.tx` and returns `{ data, changes }`. The write path, `applyWrite` (`src/operations/write.js:36`), opens the transaction, runs the guards, calls `apply`, records one change entry from `changes`, and runs once more after a vanished node.
- **Recording an event.**
  - `import nostr`'s recorder, `record(tx, e, ctx)` (`src/operations/catalog/import/_letters.js:481`), records one verified event in the transaction it is given, with its own change entry (operation `import nostr`, `_letters.js:667`).
  - `checkEvent` (`_letters.js:103`) verifies an event.
  - The reader `open(url)` (`import/_relay.js`) gives `request(filter)` against a relay. import uses `ws://127.0.0.1:7777` for the instance's own relay.
- **Composition.** No operation calls another today. `callOperation` (`src/operations/index.js:132`) can call one in-process, each call in its own transaction.
- **Rank.** No server code reads one. The pieces exist:
  - `ownerKey()` and `ownKeys()` (`src/operations/reads.js:141`, `:147`);
  - `lookupNewest({ kind, pubkey, relays }, deps)` and `treasureMapRelays(deps)` (`src/api/setup/status.js:138`, `:274`) read a person's newest Map, local strfry first, then outside relays within 8 seconds;
  - `mapGroups` and `winnerOf` (`src/lib/self-map/index.js:182`, `:198`) give each key's providers and relays, and the most specific key for a probe;
  - `scanLocalStrict` (`status.js:63`) scans the local strfry and throws rather than read a failure as "none";
  - `readRelayEvents` (`src/api/_shared/relaySource.js:239`) reads an outside relay and verifies the signatures;
  - `isPublicRelayHostWithin` (`src/utils/relayHostGuard.js:35`) is the relay host guard;
  - `selfMap.js:65–80` shows the dependency object these take.
  - The owner's own Trusted Assertions are imported into the local strfry when they are published (`src/algos/nip85/publish_kind30382.js:~200`). Their `rank` is `round(influence × 100)` of the owner's GrapeRank (`:161`).

**Constraints.**
- CLAUDE.md principles 1 to 3: the Watchlist, the cutoff and the rank are the owner's, read at the call, never stored.
- Principle 4: the owner's new element and external source have no event behind them.
- The `<TA>` in every handle is read at runtime (`K.assistant()`), never written as a literal.

## Options considered

### Option A — one operation, `graph adopt`; each item in one write transaction that calls the element writes' `apply` in turn (chosen)

A `run` operation, like `import nostr`, reads the Watchlist, the items and the ranks outside any transaction. Then, for each item that passes the cheap checks and the rank, it calls the write path once with an inline declaration whose `apply`:
- locks the watched concept;
- checks again that the item isn't adopted;
- picks the path by calling `create-element`'s `apply`;
- on the item path, records the event with `record` and calls `add-to-concept`'s `apply` with `tolerate`;
- makes or reuses the external source, and adds the `SOURCED_FROM` link with `add-relationship`'s `apply`;
- records all of it in one change entry, `graph adopt`.

A dry run is the same transaction, rolled back.

- **Pros:**
  - Each item is all or nothing. A failure leaves no own element without its external source and link. So a rerun never misreads its own half-made element as another author's name, and the "already adopted" test stays true.
  - The rules, the section-beside handling and `tolerate`'s findings are the element writes' own code, so the two paths judge exactly as the owner's hand-made adds do.
  - One change entry per adopted item, under `graph adopt`, plus the import's own entry for a recorded event.
  - The dry run gives the real answer: path, name clash and tolerated problems.
- **Cons:**
  - It calls three declarations' `apply` outside their own write path. So it has to run `add-relationship`'s guard, `relationship-type-allowed`, itself (in the set-up check), and it depends on `create-element` running its rules before it writes anything, which it does today (`create-element.js:160–164` check, then `:167` makes the node; its lock, `_sets.js:278`, sets and clears a property and leaves nothing).
  - A change to one of those `apply`s reaches adopt too. That is the point, but it widens what their suites guard.

### Option B — chain the existing operations through `callOperation`, one transaction each

`import nostr --addresses <item>`, then `graph create-element` or `graph add-to-concept --tolerate true`, then `graph create-element` on the external source concept, then `graph add-relationship`.

- **Pros:** no coupling to any operation's internals; each step keeps its own guards and docs.
- **Cons:**
  - Up to four transactions per item. A failure after the own element and before the link leaves an element named as the item with no external source.
  - A rerun then finds `create-element` answering `already-exists` for that name. It can't tell its own half-made element from the owner's earlier element of the same name, so it either duplicates the item through the item path or links to an element that may not be this item's.
  - Up to four change entries per item, each under another operation's name, so `graph history` shows no adoption.
  - A dry run would have to simulate each step's answer rather than run it.

### Option C — a relay-side pipeline outside the operations framework

A strfry write-policy plugin or a queue script, like `src/pipeline/stream/`, that turns each arriving item into Cypher.

- **Pros:** closest to "on arrival".
- **Cons:**
  - It duplicates rules 7 and 10, the section-beside handling and `tolerate`, with no change entries.
  - Agents can't call it, and it has no `/docs`.
  - It merges story 4 into story 5, against the owner's order ("the tooling first, then the trigger", 2026-12-05).

Story 5 can still call Option A's operation from such a trigger.

### Where the rank comes from: the Trusted Assertion the owner's Map names (chosen), or the owner's GrapeRank in Neo4j

- **Neo4j's `influence`** (`R.trust`'s input) is local, fast, and on the owner's instance equal to the rank his own Assistant publishes. But it isn't what the book says, and it would be wrong as soon as the owner's Map names another provider.
- **The Trusted Assertion** follows the owner's own delegation, which is the protocol's notion of whose scores count for him (POV-first). Reading his own provider's assertions from the local strfry costs no network.

So the decision is the Trusted Assertion.

## Decision

We chose **Option A** with **ranks from the Trusted Assertion the owner's Map names**. A single item is the unit that must be all or nothing: the book's "already adopted" test only stays true if an own element never exists without its external source and link. Option A is the only option that gives that, and it is the only one whose dry run can show the real outcome.

### Decisions

1. **The operation.**
   - `graph adopt`, in `src/operations/catalog/graph/adopt.js`.
   - `kind: 'write'`, `access: 'owner-and-admins'`, with `run(inputs, ctx)` rather than `apply`, as `import nostr` has (many transactions a call).
   - Inputs, exactly one of `item` and `list`:
     - `item`: an item's address (`39999:<pubkey>:<d>`, or an naddr), or, for a kind 9999 item, its event id (hex, a note or an nevent);
     - `list`: a DList header's address (`39998:<pubkey>:<d>`, or an naddr), as a Watchlist entry's `zTag` gives it;
     - `dryRun` (boolean, default false);
     - `until` (integer), to carry on a `list` call.
   - Refusals for the inputs: `no-source`, `two-sources`, `bad-item`, `bad-list`.
   - Through the loader, the declaration is also `tapestry graph adopt` and its `/docs` entry, and the shell reaches it with no sign-in as every operation is (AC5).
2. **The set-up check, once a call, before anything is read from a relay.** All of these must hold, or the call is refused `not-set-up` (409), naming each piece missing, and nothing is read or written:
   - the owner's pubkey is configured (`R.ownerKey()`);
   - the instance's assistant key is known (`K.assistant()`);
   - the concepts `39998:<TA>:watchlist-for-dlists`, `39998:<TA>:external-source` and `39998:<TA>:source-type` are in the graph;
   - source type has an own element named "nostr";
   - `relationship-type-allowed` passes for `{ type: 'SOURCED_FROM' }` (run through `findRule` as `write.js:53–57` runs a guard, with the item ends left out).

   Handles are built from `K.assistant()` at the call.
3. **The Watchlist is the instance's own.**
   - Only Watchlist elements with no author, or authored by one of `R.ownKeys()`, count. Another author's entry, whatever its rank, never sends items into the owner's concepts.
   - Each entry's section under the Watchlist concept's key gives `zTag` and `conceptTapestryKey`. These are read from the graph's JSON (`M.jsonOf`'s view, as list-misfits reads it).
   - The call builds a map from `zTag` to entries.
   - An item matches when any of its `z` tags is a watched `zTag`:
     - no match: `not-watched` (`no-entry`);
     - an entry with no `conceptTapestryKey`, or one that names no concept header: `not-watched` (`no-concept`);
     - a header two of the owner's entries watch: `not-watched` (`watched-twice`, naming both). Picking one would be a guess about where the owner wants the item.
4. **Items come from the instance's own relay only.**
   - They are read with import's reader on `ws://127.0.0.1:7777`. The router stream is what brings them there.
   - Each is checked with `checkEvent`. It must be kind 9999 or 39999, or it is `not-found` (`not-an-item`).
   - An `item` the relay doesn't hold is `not-found`.
   - A `list` reads `{ kinds: [9999, 39999], '#z': [<header>] }` newest first, in pages of 500, by `until`. It takes up to 200 items a call within 40 seconds of reading and adopting. A call stopped by either answers `next: { until }`, as import does.
   - For an address read twice in one call, only the newest version is adopted.
   - A `list` whose header no own Watchlist entry names is refused `not-watched-list` before reading. A `list` call adopts only into that entry's concept.
5. **The checks run in this order, cheap ones first. Each item gets the first reason that applies:**
   1. `not-found`;
   2. `not-watched`;
   3. `own`, when the author is in `R.ownKeys()`. No rank is read;
   4. `already-adopted`. Read once a call, outside the transaction, as a map from `bTag` to the instance's own external sources and whether something links to each by `SOURCED_FROM`. A hit skips the item with no rank read, so a dry run over rabbit breeds shows Netherland Dwarf, English Lop and Flemish Giant as `already-adopted` without touching a relay;
   5. the rank: `no-rank` or `rank-too-low` (Decision 6);
   6. the transaction (Decision 7), which checks `already-adopted` again under its lock.
6. **The rank.**
   - **The owner's Map.** Read once a call: `lookupNewest({ kind: 10040, pubkey: ownerKey, relays: treasureMapRelays(deps) }, deps)`, with deps as `selfMap.js:65–80` builds them.
   - **The provider.** The Map's groups (`mapGroups`) are matched against the probe `{ kind: 30382, scope: { type: 'metric', metric: 'rank' } }` with `winnerOf`, so a broader key such as `30382` or `*` counts as the Map's readers count it. The winner's first provider and its relay are used.
   - **The assertion.**
     - Read `{ kinds: [30382], authors: [provider], '#d': [author] }` from the local strfry first (`scanLocalStrict`).
     - Only when that holds none, read the Map's relay for that provider, if it names one and `isPublicRelayHostWithin` passes it (`readRelayEvents`).
     - The newest event wins, and its `rank` tag is read as a finite number.
   - **The cutoff.** `RANK_CUTOFF = 5`, a named constant in `adopt.js`. A rank of 5 or more counts (story, open question 3).
   - **Caching.** Each author's result is kept for the rest of the call, so a `list` reads each author once.
   - **`no-rank` reasons:** `no-owner-map`, `map-unreadable`, `no-rank-provider`, `no-assertion` and `assertion-unreadable` (a scan or a relay that failed, or a `rank` tag that isn't a number).
   - **`rank-too-low`** gives the rank found and the cutoff.
   - Nothing is stored; the next call reads again.
7. **One write transaction per item, through the write path.**
   - `applyWrite` is called with an inline operation `{ group: 'graph', name: 'adopt', declaration: { guards: [], apply: adoptOne } }`. So the change entry, the rollback and the one retry after a vanished node are `write.js`'s own.
   - `adoptOne(inputs, ctx)` does, in order:
     1. **Lock** the watched concept's header (`S.lockNode`). Two adopts into one concept, for example a manual run and story 5's trigger, go one at a time, and the second finds the first's link.
     2. **Check again that the item isn't adopted.** An own external source whose JSON section has `bTag` equal to the item's address (for kind 9999, its id) and that something links to by `SOURCED_FROM` gives `skipped` `already-adopted`, with nothing written. The read narrows with `CONTAINS` on the JSON text and then parses it.
     3. **Choose the path.**
        - The item's name is its `name` tag, else its section's `name`.
        - Its fields are its section under the watched concept's key, minus `name` and `slug`, which `create-element` makes from the name.
        - Call `create-element`'s `apply({ concept, name, fields }, ctx)`:
          - `created`: the **own-element path**;
          - `already-exists`: the owner already has an element of that name. Then the **item path**, untolerated if it fits. See Decision 8;
          - refused `invalid-fields`, `value-not-allowed` or `bad-fields`: the **item path, tolerated**. These refusals are thrown before `create-element` writes anything (`create-element.js:160–164`);
          - an item with no name: the item path;
          - any other refusal (`no-schema`, `made-elsewhere`, `reserved-key`, …): `failed`, with its words. `tolerate` can't help those either.
     4. **The item path.**
        - `record(tx, event, { own: R.ownKeys(), caller })` records the event in the same transaction, with its own `import nostr` change entry.
        - Then `add-to-concept`'s `apply({ node, concept, tolerate: true }, ctx)`. With a node that fits, `tolerated` is empty.
     5. **The external source.**
        - Reuse the own, unlinked external source that step 2 found naming the address, if there is one (story, open question 5).
        - Otherwise call `create-element`'s `apply` on the external source concept with:
          - `name`: "`<item name>, from <first 8 hex of the author>`";
          - `fields`:
            - `description`: "The `<name>` in our `<concept plural>` is our own element, adopted from this author's item on a watched DList." on the own path, or "… is this author's item, adopted from a watched DList." on the item path;
            - `sourceType`: "`tapestry:<key of nostr>`";
            - `bTag`: the address;
            - `bTagType`: `pointer` on the own path, `inherit` on the item path.
        - If that name is taken by an external source with another `bTag`, the name gains " (`<d tag>`)" (for kind 9999, the id's first 8 characters), and the call is made once more.
     6. **The link.** `add-relationship`'s `apply({ from, to, type: 'SOURCED_FROM' }, ctx)`, from the own element or the item's node to the external source.
     7. **The change entry.** `{ changes }` is every step's changes, in order, plus one `{ change: 'item-adopted', item, author, concept, path, tolerated, element, externalSource, reused }`. The write path records them as one `graph adopt` entry. The event's recording, when the item path made one, is the import's own entry in the same transaction.
   - **`dryRun`.** `adoptOne` ends by throwing a sentinel that carries its answer. The transaction rolls back and nothing stays, change entries included. `run` catches the sentinel and answers with its contents and `dryRun: true`.
8. **An own element with the item's name already exists, and the item fits.**
   - The item comes in as the other author's node, added without needing `tolerate`, beside the owner's own element. The answer says so (`nameTaken: true`, naming the owner's element).
   - So two authors' "Dutch" make two elements (the book's exclusion of name de-duplication; story, Out of scope).
   - The owner's existing element is never linked to an item it may not be about.
   - *This case isn't in the story's acceptance criteria. The owner ratified it at the Architecture gate (2026-12-09), with Decision 3's rule that only the instance's own Watchlist entries count.*
9. **The answer.**
   - `{ source: 'item' | 'list', list, dryRun, counts: { adopted, skipped, failed }, items, next }`.
   - Each item is:
     - `item`: its address or id;
     - `author`;
     - `outcome`: `adopted`, `skipped` or `failed`;
     - `reason`, with its `detail`: for `skipped` and `failed`; null when adopted;
     - `path`: `own-element` or `item`, when adopted;
     - `tolerated`: the items `add-to-concept` answered;
     - `nameTaken`;
     - `rank`: the number read, or null;
     - `element`: the tapestryKey of the own element or the item's node;
     - `externalSource`: its tapestryKey;
     - `reused`: whether an existing external source was linked;
     - `change`: the entry, or null.
   - An adopted item on the item path points to `graph list-misfits` and `graph update-node` with `tolerate`'s note (`M.say.toleratedNote`), as `add-to-concept` does.
   - The description tells an agent the order of the checks, what each reason means, and that the rank and the Watchlist are the owner's.
10. **Where it is written down.**
    - `docs/GRAPH_OPERATIONS_CATALOG.md`: a row in § 2 (Graph writes), and the count in "At a glance".
    - No rule's Check text changes. No firmware concept changes. The four concepts stay the owner's data.

## Consequences

- **What this enables.**
  - Story 5 needs only to call `graph adopt --item <address>` for each arriving item. An item that came before the trigger is reached with `--list`.
  - The owner can test now: Avi or Vinney publishes, then `graph adopt --list 39998:f23a1ed7…:rabbit-breed --dry-run true` shows each new item's outcome before anything is written.
- **What it constrains.**
  - The element writes' `apply`s are now called from two places. Their suites stay their own; adopt's suite pins how it uses them.
  - A change that makes `create-element` write before its rule checks would break Decision 7's step 3, and adopt's suite must catch that.
  - The external source concept's `unique: [name, slug]` makes Decision 7.5's name suffix necessary.
- **Debt.**
  - The "already adopted" read scans the owner's external sources' JSON, narrowed by `CONTAINS`. That is fine at today's 27. Marking `bTag` with `graph mark-field` would make it a property match, but that changes the owner's data, so it is left to him.
  - A new author's rank may cost one outside read, about 8 seconds at worst, when the Map names an outside provider.
  - The owner's 22 unlinked external sources stay unlinked. Adopting reuses one only when it names the item's address.
- **Live preconditions** (checked read-only in Test Design, not assumed):
  - the owner's Map on david.tapestry.ninja names a `30382:rank` provider;
  - that provider holds assertions for Avi's and Vinney's Assistants at rank 5 or more.

  If not, the live run answers `no-rank` or `rank-too-low`, which is correct behaviour but not a demonstration of AC1 and AC2.
- **Firmware reinstall required?** No. No concept definition changes, and none is added to firmware.

## Implementation notes

- **`src/operations/catalog/graph/adopt.js`.** The declaration (Decisions 1, 9 and 10's description) and `run`:
  - the input checks;
  - the set-up check (Decision 2);
  - the Watchlist map (Decision 3);
  - the item reads (Decision 4);
  - the cheap checks (Decision 5);
  - the rank (Decision 6, through `_rank.js`);
  - one `applyWrite` per item (Decision 7);
  - the sentinel catch for `dryRun`.

  It requires the three element writes at call time: `require('./create-element').apply`, `require('./add-to-concept').apply`, `require('./add-relationship').apply`. Requiring a declaration file from another is new. The loader only loads files; it doesn't forbid this. `RANK_CUTOFF`, `MAX_ITEMS = 200`, `PAGE = 500` and `BUDGET_MS = 40000` are on the declaration, so a suite can shorten them, as `import nostr` does with `BUDGET_MS`.
- **`src/operations/catalog/graph/_adopt.js`.** `watchlistOf(read)`, `externalSourcesByBTag(read)`, `adoptOne(inputs, ctx)` (Decision 7), the external source's name and description, and the sentinel. The `<TA>` handles come from `K.assistant()`, and the concepts are found by handle with `F.conceptOf`.
- **`src/operations/catalog/graph/_rank.js`.** `rankReader(deps)`, which returns `rankOf(author)` with the per-call cache, and `defaultDeps()` built as `selfMap.js:65–80` builds its own:
  - `scanLocal` → `scanLocalStrict`;
  - `readRelay` → `readRelayEvents`;
  - `mapDefaultRelays`, `getConfigFromFile` and `isPublicRelayHostWithin`;
  - `lookupNewest` and `treasureMapRelays` from `src/api/setup/status.js`;
  - `mapGroups` and `winnerOf` from `src/lib/self-map`.

  Every dependency is required lazily, so loading the catalog opens nothing (`src/operations/index.js:16`).
- **Reading items.** `require('../import/_relay').open('ws://127.0.0.1:7777')` and `request(filter)`. `require('../import/_letters')` for `parseRef`, `checkEvent`, `keyOf`, `newer`, `jsonOf` and `record`.
- **`src/operations/write.js`.** No change. `applyWrite(op, inputs, context)` already takes any `{ group, name, declaration }`.
- **`docs/GRAPH_OPERATIONS_CATALOG.md`.** The row and the count (Decision 10).
- **Tester's lane, not the Implementer's.**
  - adopt's own suite under `test/operations/`, with the rank deps and the relay reader stubbed.
  - Any catalog-count pins the new operation trips. Story 3 met them as "the catalog count pins".
  - The scoped gate: no full `npm test` on this Mac, by memory `local-tapestry-container-is-agent-memory`.
- **Branches.** `feat/dlist-watchlist` from `staging` only. No sandbox branch serves these operations.

## Out of scope

- The trigger that calls this on arrival (story 5).
- A newer version of an adopted item updating the owner's element; deletions and retractions; a cutoff other than 5; points of view other than the owner's (story, Out of scope).
- Linking the owner's 22 existing unlinked external sources to anything.
- Moving the Watchlist, external source, source type or `sourced from` into firmware.

## Amendment 1 (Test Design, 2026-12-09): the points the tests had to pin

Writing the tests found eight things this ADR left open. Each is settled here as the tests now pin it, for the owner to ratify at the Test Design gate.

1. **The flag is `--dryRun true`.** The CLI makes each flag from its input's name. Consequences' `--dry-run` example was wrong.
2. **How `lookupNewest`'s answer maps onto Decision 6's reasons:**
   - a local scan that throws: `map-unreadable`;
   - a lookup that finished and found no Map anywhere: `no-owner-map`;
   - a lookup that didn't finish after a local miss (`no-outside-relays`, `outside-unreachable`): `map-unreadable`, since a Map may exist where it couldn't look.
3. **A Map relay on a host that isn't public is never read, and the item is `no-rank` with `assertion-unreadable`.** The detail says the relay's host isn't public. The assertion may exist, so it isn't `no-assertion`.
4. **Statuses.**
   - `not-watched-list` is 409, a state of the owner's graph, as `not-set-up` is.
   - `no-source`, `two-sources`, `bad-item` and `bad-list` are 400.
5. **Decision 8's owner's element is named in `detail`.** When `nameTaken` is true, `detail` gives its tapestryKey. Decision 9's item fields stay as they are.
6. **`detail` is text.**
   - For `skipped` and `failed`, it starts with the sub-reason where one applies: `no-entry`, `no-concept`, `watched-twice`, `not-an-item`, `no-owner-map`, `map-unreadable`, `no-rank-provider`, `no-assertion` or `assertion-unreadable`. For `rank-too-low`, it gives the cutoff.
   - For an item adopted on the item path with misfits, it carries `tolerate`'s note pointing to `graph list-misfits` and `graph update-node`.
7. **Three edges, decided here and not tested:**
   - an item with no name takes the item path, and its external source is named "`<d tag, or the id's first 8>`, from `<8 hex>`";
   - a `list` whose entry names a missing concept is read, and each item is `not-watched` `no-concept`;
   - a `39998` address given as `item` is `not-found` `not-an-item`.
8. **The 40-second budget isn't tested by time.** A call is stopped by `MAX_ITEMS` instead, read from the declaration at each call, as `import nostr`'s `BUDGET_MS` is.

## Amendment 2 (Implementation, 2026-12-09; the owner's ruling): graph adopt is the named exception to "every graph write applies"

Decision 1 makes `graph adopt` a write with `run`. That conflicts with ADR graph-operations-foundation/0004 Amendment 2, which test W1 (`test/operations/write-path.test.js`) holds over the shipped catalog: every graph write declares `apply` and no `run`. This ADR missed that ruling. The Implementer found the conflict when W1 failed.

The owner ruled on 2026-12-09 that `graph adopt` keeps its name and its `run`, as the one named exception:

- **Why the rule still holds in substance.** The rule makes every graph change go through the write path. `adopt`'s `run` only reads and loops. Each item's write still goes through `applyWrite` (Decision 7): one transaction, the guards, and its own change entry.
- **How W1 holds it.** W1 names `adopt` in a list of exceptions. It checks that `adopt` declares `run` and no `apply`, and still fails any other graph write that declares `run`.
- **The alternative not taken.** Renaming it `import adopt` would have avoided the exception. It would also have changed the story, the catalog row, the docs and the tests, and adopting writes the owner's own elements, which isn't an import.

## Amendment 3 (Review round 1, 2026-12-09; the owner's rulings): a crowded second, the caps, and an item two watched headers name

Review round 1 (`engineering-team/reviews/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`) found that a `list` call skipped the rest of a second holding more than `PAGE` items, and still answered `next: null`. The owner ruled on 2026-12-09 that every finding be fixed before the PR, and that an item two watched headers name is skipped on both paths.

1. **A crowded second is read the way `import nostr` reads one** (`src/operations/catalog/import/nostr.js`, its sweep and judge):
   - a full page's second is read again on its own (`since` = `until` = that second);
   - if that read is full too, it is read again split by kind;
   - a part still full is crowded.

   **A crowded second is never skipped in silence.** Decision 9's answer gains `crowded`: `null` for an `item` call, and for a `list` call the seconds found too crowded to read whole, each as `{ second, read, note }`. The call then goes on past that second. Every item it did read is answered once.
2. **The caps hold within a second.** `MAX_ITEMS` and `BUDGET_MS` are checked before each item. A call stopped partway through a second answers `next: { until: <that second>, after: <the last id it passed there> }`, and the next call carries on from that item. A call never runs past either cap by more than the item in hand.

   **A stopped call answers a cursor within the second: `next: { until, after }`.** `after` is the id of the last item it passed in `until`'s second. That is the last item it answered, or an older version of an address it passed over because the newer version was answered first. A call given `after` skips that second's items up to and including that id, in the order items are answered (the lower id first). Each item is then answered once across the calls, and a second holding `MAX_ITEMS` or more items still finishes, whatever their outcomes. `after` is a new optional input: 64 hex, only with `until`, only on a `list` call. A bad one is refused `bad-cursor` (400). Every answered item counts toward `MAX_ITEMS`.

   *How this was chosen.* The first fix only stopped `already-adopted` answers from counting toward `MAX_ITEMS`. The Tester (AD48) and then the Implementer showed it wasn't enough: a second holding `MAX_ITEMS` or more items that are skipped for any other reason (`own`, `rank-too-low` and so on) would be read again by every call, which would stop at the same item each time. So the Lead chose the cursor. The owner ratified it at the round-2 Review gate, on 2026-12-09.

3. **An item whose z tags name two or more headers the owner watches is skipped `not-watched`, with `detail` `watched-twice`, on both paths.** This holds whether the item comes from an `item` call or a `list` call, since nothing says which concept it belongs to. The `detail` names the headers.
4. **The re-check under the lock finds an address in the JSON as JSON writes it.** It matches on the address escaped as a JSON string (`JSON.stringify(address).slice(1, -1)`), so a d tag holding `"`, `\` or a control character is still found.
5. **The `item-adopted` change's fields are declared** in the change schema (`src/operations/changes.js`): `item`, `author`, `concept`, `path`, `tolerated`, `element`, `externalSource` and `reused`. That way `/docs` describes them.
6. **The own relay unreachable, or not answering, is tested:**
   - a call whose connection to the relay fails is refused 500 `failed`, with nothing written;
   - an `item` call whose request the relay doesn't answer answers that item `failed`, with nothing written;
   - a `list` call whose first read isn't answered is refused 500 `failed`;
   - a `list` call whose later read isn't answered stops with `next`.

## Amendment 4 (Review round 2, 2026-12-09; the owner's ruling): the five round-2 findings

Review round 2 passed with five findings that don't block (R2-1 to R2-5 in the review). The owner ruled on 2026-12-09 that all five be fixed before the PR. The Lead chose each fix below; the owner ratified them at the round-3 Review gate, on 2026-12-09.

1. **R2-1: older versions within a call, and across calls.**
   - Within a call, an older version of an address answered earlier in the call is passed over before the caps are checked. A stop therefore never falls right after an address's newer version and before its older one.
   - If another item's id sorts between the two versions in one second, a stop can still fall between them. The next call then answers the address again, as `already-adopted` or with the same skip, and adopts nothing new for it (review round 3, R3-1). Like the across-calls case below, this needs two versions of one address on the own relay.
   - Across calls and seconds, "only the newest version is adopted" (Decision 4) rests on the instance's own relay. strfry keeps only the newest version of an addressable event (kind 39999), so an older one isn't there to read. Kind 9999 items have no versions. The answer's description says so.
   - No extra read per item is added.
2. **R2-2: a crowded second is named by every call that finds it crowded,** including a call that stops partway through it. `read` is the number of that second's items the relay gave this call, whether answered or not. A resumed call that reads the second again names it again with its own `read`.
3. **R2-5: a call always answers at least one item before `BUDGET_MS` can stop it.** The budget is checked before each item but the first. So following `next` always makes progress. `MAX_ITEMS` is at least 1.
4. **R2-3:** the catalog's adopt row (`docs/GRAPH_OPERATIONS_CATALOG.md`) names `after`, `next.after`, `crowded` and `bad-cursor`.
5. **R2-4:** the operation's description says `after` names the last item *passed*, as Amendment 3.2 does.
