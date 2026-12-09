# Test Plan: Story 4 — adopt an item of a watched DList: rank, dedupe and the two paths

**Story:** `engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0004-graph-adopt-one-transaction-per-item.md`
**Date:** 2026-12-09

## Coverage map

The new tests are in two stack-free suites under `test/operations/`, which `test/operations.test.js` finds by itself, so neither needs a line in `test/registry.js`:
- `test/operations/graph/adopt.test.js` (AD1–AD44);
- `test/operations/graph/adopt-agent-through-cli.test.js` (XA1).

Their seed and fixtures are a new helper, `test/helpers/adoptGraph.js`, and the rank reads go through a new fake, `test/helpers/rankFake.js` (see Test infrastructure).

### AC1 — an item that fits becomes the owner's own element

| Test | What it pins | Level |
|---|---|---|
| AD1 | Lionhead (avi, rank 7, fits) is a new element of beagle, under its superset, with no letter and not avi's. Its beagle section holds the item's name and the newest version's description. The answer: one item, `adopted`, `reason` null, path `own-element`, rank 7, `reused` false, `nameTaken` false, `tolerated` empty; `source` 'item', `list` null, `dryRun` false, `next` null; counts `{1, 0, 0}` (Decisions 7.3, 9) | integration (fake graph) |
| AD2 | A new external source, an element of external source: name "Lionhead, from <avi's 8 hex>", description exactly Decision 7.5's own-path sentence, `sourceType` "tapestry:<nostr's key>", `bTag` the item's address, `bTagType` pointer. The new element links to it by `SOURCED_FROM`, once (Decisions 7.5, 7.6) | integration |
| AD3 | Exactly one `graph adopt` change entry for the item, holding one `item-adopted` change with item, author, concept, path, tolerated, element, externalSource and reused. The answer's `change` is that entry (Decision 7.7) | integration |
| AD4 | Holland Lop: the seeded external source that names its address with nothing linked is reused. `reused` true, `externalSource` the existing one, no second external source names the address, and the only link into it is the new element's (open question 5) | integration |
| AD7 | Jersey Wooly, rank exactly 5: adopted, rank 5 (open question 3). Its two z tags (its author's own header first) match by the watched one (ADR Context) | integration |
| AD10 | Rhinelander, a kind 9999 item, adopted by its event id. `item` is the id, and its external source's `bTag` is the id (Decisions 1, 7.2) | integration |
| AD11 | A second "Lionhead" of avi's (d `lionhead-two`). The owner now has a Lionhead, so it takes the item path with `nameTaken`. Its external source's name is taken by one with another `bTag`, so the name gains " (lionhead-two)" (Decision 7.5) | integration |

### AC2 — an item that doesn't fit comes in as it is, tolerated

| Test | What it pins | Level |
|---|---|---|
| AD5 | Mini Rex has no description. It is recorded as avi's node (its id, `NostrEvent`), and its json tag is the event's, unchanged. It is an element of beagle. `tolerated` names the missing description under element-fits-schema. The item says `list-misfits` and `update-node` somewhere. Its external source has the item-path sentence and `bTagType` inherit, and the item's node links to it. The `item-adopted` change says path item and what was tolerated. One `import nostr` entry records the event (Decisions 7.3, 7.4, 7.7) | integration |
| AD6 | Decision 8: avi's "Lucky" fits, but the owner's own beagle Lucky has the name. It comes in as avi's node, path `item`, `nameTaken` true, `tolerated` empty, its external source inherit. The owner's Lucky is never linked by `SOURCED_FROM`, and its properties and tags are unchanged | integration |

### AC3 — an item that isn't adopted says why, and changes nothing

| Test | What it pins | Level |
|---|---|---|
| AD12 | Lionhead adopted twice in a row. The second call is `skipped already-adopted`. One external source, one link, one `graph adopt` entry | integration |
| AD13 | Already adopted by the item path (English Lop) and by the own-element path (Flemish Giant): `skipped already-adopted`, rank null, and **no rank or Map read** (no `scanLocal` or `readRelay` in the rank fake's log) (Decision 5.4) | integration |
| AD14 | An item by the owner, and one by the instance's assistant: `own`, rank null, no rank read (Decision 5.3, open question 2) | integration |
| AD15 | not-watched: `no-entry` (a header no entry watches); `no-concept` (an entry with no `conceptTapestryKey`, which has no author and still counts as the owner's; and an entry naming a node that isn't a concept header); `watched-twice`, whose detail names both entries (Decision 3) | integration |
| AD16 | A Watchlist entry by another author doesn't count. Its header's item is `not-watched`, `no-entry` (Decision 3) | integration |
| AD17 | not-found: an address the relay doesn't hold; a kind 1 event named by id (`not-an-item`) (Decision 4) | integration |
| AD18 | Across NORANK's 11 calls, the whole graph (every node and link, change entries included) is as it was. The spy saw nothing, and no rank was read. Each call's own answer is the proof that its path ran | integration |
| AD19 | rank-too-low: rank 2 in `rank`, and the cutoff 5 in `detail` (Decision 6) | integration |
| AD20 | no-rank: `no-assertion` (no assertion anywhere); `assertion-unreadable` (a `rank` tag "high"). Rank null in both (Decision 6) | integration |
| AD21 | An entry whose concept (scroll) has no schema. `create-element`'s refusal can't be tolerated, so the item is `failed`, with no-schema's words, and counted failed (Decision 7.3) | integration |
| AD22 | Across RANKSKIP's calls, the whole graph is as it was and nothing signed | integration |
| AD23 | no-rank from the Map: `no-owner-map` (no Map locally, the current-Map relay answers empty), `map-unreadable` (the local scan throws), `no-rank-provider` (only `30382:followers`). The Map was looked for (the path ran), and the graph is unchanged (Decision 6) | integration (3 runs) |
| AD24 | no-rank `assertion-unreadable`: the local scan for 30382 throws, or the Map's relay is unreachable. The assertion was asked for, and the graph is unchanged (Decision 6) | integration (2 runs) |

### Decision 6 — the rank

| Test | What it pins | Level |
|---|---|---|
| AD8 | avi's assertion is read from the local strfry only. faraway's: the local strfry first, then the Map's relay (SCORES), asking the provider's 30382 for faraway, after the relay host guard passed scores.example.com. Satin adopted at rank 9 | integration |
| AD9 | The newest assertion wins: rank 2, then rank 8 → 8 | integration |
| AD25 | The Map's relay is on a host that isn't public. The host guard was asked (the path ran), the relay is never read, and Satin is skipped `no-rank` with rank null | integration |
| AD26 | A Map whose key is the broader `30382` counts: adopted at rank 7 | integration |
| AD30 | In a list call, the owner's Map is read once, and each author's assertion is read once from the local strfry, however many of that author's items the call adopts | integration |

### AC4 — a watched DList at once

| Test | What it pins | Level |
|---|---|---|
| AD27 | `list` WATCHED: exactly the 15 items tagged with it, each once. Each gets its expected outcome, reason and path (8 adopted, 7 skipped: rank-too-low, no-rank ×2, own ×2, already-adopted ×2). counts match, `source` list, `list` the header, `next` null | integration |
| AD28 | A dry run shows English Lop and Flemish Giant as already adopted and has `dryRun` true. The whole graph, change entries included, is as it was, and nothing signed | integration |
| AD29 | The dry run answers what the real run on the same graph then does, item for item (outcome, reason, path, tolerated, nameTaken, rank, reused), with the same counts (Decision 7, dryRun) | integration (2 runs) |
| AD31 | An address the relay holds two versions of is answered once and adopted at its newest version (Decision 4) | integration |
| AD32 | With `MAX_ITEMS` shortened to 2 (the rank fixture's `caps`, set on the declaration as import nostr's suite sets `BUDGET_MS`), five items take three calls (a fourth may find nothing new). Each call has at most two items, each once. Every call but the last answers `next.until`, and the last answers `next` null. Each item is adopted exactly once across the calls, with one entry each (Decision 4) | integration (chained runs) |
| AD35 | A `list` whose header no own Watchlist entry names is refused `not-watched-list`, before anything is read from the relay or for a rank (Decision 4) | integration |

### Decisions 1 and 2 — inputs and set-up

| Test | What it pins | Level |
|---|---|---|
| AD33 | Seeds lacking the Watchlist concept, the external source concept, the source type concept, the "nostr" element, or the `SOURCED_FROM` declaration, and one lacking four of them. Each `item` and `list` call is refused 409 `not-set-up`, naming each missing piece. Nothing is read from the relay or for a rank, and the graph is unchanged (Decision 2) | integration (6 runs) |
| AD34 | `no-source`, `two-sources`, `bad-item` and `bad-list`, each 400, saying in words what was wrong. Nothing is read or written (Decision 1) | integration |

### AC5 — who may call it, and where it is written down

| Test | What it pins | Level |
|---|---|---|
| AD36 | A visitor gets 401 and a stranger 403, by status, as LM15 checks them. An admin's answer is the owner's | integration |
| AD37 | `tapestry graph adopt --item …`, run in-process with no sign-in, answers what the route answers | integration (CLI) |
| AD38 | Listed for an admin as a POST write for owner-and-admins, at `/api/tapestry/graph/adopt` and `tapestry graph adopt`. Its inputs are exactly item, list, dryRun and until. Its refusals include no-source, two-sources, bad-item, bad-list (400), not-set-up (409), not-watched-list, 401 and 403. `/docs` has the POST, and it mentions the inputs and two reasons | integration |
| AD39 | The declaration at `src/operations/catalog/graph/adopt.js`: group graph, name adopt, a write for owner-and-admins, with `run` and no `apply`. `RANK_CUTOFF` 5, `MAX_ITEMS` 200, `PAGE` 500 and `BUDGET_MS` 40000 are on the declaration. The description names all six reasons, gives not-found, not-watched, already-adopted, then the rank in Decision 5's order, gives the cutoff 5, and names the owner, the Watchlist and rank (Decisions 1, 6, 9) | unit (declaration) |
| AD40 | `docs/GRAPH_OPERATIONS_CATALOG.md` § 2 has an `adopt` row with item, list, dryRun and ADR dlist-watchlist/0004. "At a glance" counts 68 operations and 30 graph writes, adopt among them (Decision 10) | doc check |
| AD41 | Adopting by the own-element path and by the item path signs and publishes nothing (the spy) | integration |
| AD42 | The declared result requires source, list, dryRun, counts, items and next, and an item requires Decision 9's 13 fields. outcome is adopted, skipped or failed, and path is own-element or item. Every answer of MAIN, NORANK, RANKSKIP and LIST validates (Ajv) | unit (schema) + integration |
| XA1 | An admin agent with its own key, through the external CLI and with no change to it, adopts three items. Lionhead gets AC1's answer (own element, rank 7, both keys). Mini Rex gets AC2's (the item path, the missing description tolerated, the pointer to list-misfits and update-node). English Lop gets AC3's (already adopted, no change). The CLI sent three POSTs | integration (external CLI, real sign-in) |

### Decision 7 — one transaction per item, under the concept's lock

| Test | What it pins | Level |
|---|---|---|
| AD43 | Two adopts of Lionhead sent `together`: one is adopted and the other `already-adopted`, with one external source, one link and one `graph adopt` entry (Decisions 7.1, 7.2) | integration |
| AD44 | The check again under the lock. Holland Lop's external source is unlinked when the call reads it. The cypher fake's `meanwhile` commits another adopt's `SOURCED_FROM` link into it just before this call's first write naming beagle (its lock, Decision 7.1). The call is `skipped already-adopted`, makes no node, and records no `graph adopt` entry. The fake's log shows that `meanwhile` fired, which proves this path ran (Decision 7.2) | integration |

## Edge cases

- [x] **Concurrent calls** (AD43, AD44): two at once, plus the deterministic re-check under the lock. Before writing them I ran two `graph create-element` calls of one name sent `together` through the cypher fake: one answered created and the other already-exists. So the fake runs concurrent transactions one after another, and AD43 can tell a correct implementation from one with no re-check.
- [x] **Two versions of one address** (AD1, AD31): the newest is adopted, once.
- [x] **Two z tags on one item** (AD7).
- [x] **kind 9999 by id** (AD10), and **an event that isn't an item** (AD17).
- [x] **The external source's name taken** (AD11), and **an unlinked one reused** (AD4).
- [x] **A Watchlist entry with no author** still counts as the owner's (AD15, the hamsters entry). **One by another author** never counts (AD16).
- [x] **The rank exactly at the cutoff** (AD7), **a non-numeric rank** (AD20), **two assertions** (AD9), **a relay host that isn't public** (AD25), **a broader Map key** (AD26).
- [x] **A refusal tolerate can't help** (AD21: no schema → failed).
- [x] **Every set-up piece missing, alone and together** (AD33).
- [ ] **Concept Graph API unavailable:** not applicable. Every suite runs over a fake graph, with no stack.
- [ ] **The 40-second time budget:** not tested by time. AD32 stops a call by the item cap instead, which ends in the same `next.until`. The cypher fake's `slow` failure could drive the time cap if the Reviewer wants it.

## Existing suites

**Re-aimed in this phase (the catalog count pins).** Each pinned "At a glance (67 operations)". The `adopt` row makes it 68, so each now pins 68 and says why, as story 3 moved them from 65 and 66:
- `test/operations/graph/declare-shared.test.js` **DS14**: 67 → 68, and "Graph writes (29)" → (30).
- `test/operations/graph/enumerate.test.js` **EN29**: 67 → 68.
- `test/operations/graph/mark-field.test.js` **MF15**: 67 → 68.
- `test/operations/graph/list-misfits.test.js` **LM23**: 67 → 68 (its Graph reads (11) pin unchanged).
- `test/operations/rules/check-brain.test.js` **CB15**: 67 → 68.

**Helpers changed:**
- `test/helpers/operationsHarness.js`: a new scenario option, `rankFake: { file }`, documented in its header. It is installed once a run, before the catalog loads, like `relayFake`. No existing option changed.
- `test/helpers/externalCliServer.js`: `spec.rankFake`, the same install. No existing behaviour changed.

`cypherEngine.js`, `cypherGraphFake.js` and `relayFake.js` are unchanged. Adopt's reads need nothing outside the engine's subset: CONTAINS (Decision 7.2's narrowing read) is in it, and the probes above used it through create-element, add-to-concept, add-relationship and import nostr's recorder.

**Unchanged, and must stay green once the feature lands** (ADR Consequences: the element writes' `apply`s are now called from two places): `create-element.test.js`, `add-to-concept.test.js`, `add-to-concept-tolerate.test.js`, `add-relationship` (in `write-path.test.js`), `test/operations/import/nostr-*.test.js` (the recorder), and the suites that run the harness and the external CLI server (`graph-fake.test.js`, `nostr-relay.test.js`, `nostr-agent-through-cli.test.js`, `list-misfits-agent-through-cli.test.js`).

## Test infrastructure

- **Test framework:** Node's built-in runner, through `test/helpers/graphOpsSuite.js` (`makeSuite`, `runHarness`, `answered`), as every graph operation's suite does.
- **Concept Graph API:** not used. Both suites are stack-free by design, and no live suite is part of this plan. The live run is described under "Live check" below.
- **Firmware state:** none. The concepts this story touches are the owner's data, not firmware. The seeds hold them.
- **Safety:** on this Mac the `tapestry` container is a live agent-memory instance. Every run in this phase went through `tmp/dlist-watchlist-4/safe-run.sh`. That wrapper puts stub `curl` and `docker` first on PATH, points `BRAINSTORM_CONF_PATH` at a dead Neo4j and kills every endpoint. No run printed a `safebin:` line. The full `npm test` was not run.
- **Fixtures:**
  - **`test/helpers/adoptGraph.js`, new.** Its header says what each node is for. It starts from misfitsGraph's seed (beagle stands for rabbit breed). Every occurrence of graphOpsSuite's fixed TA and OWNER in that seed is replaced with throwaway keys that can sign (importFixtures' `KEYS.ta` and `KEYS.ownerSigner`), so the owner's Map and the own items verify. It adds the owner's own data:
    - the Watchlist concept, with seven entries;
    - external source, with the owner's schema;
    - source type, with its "nostr" element;
    - the `SOURCED_FROM` declaration;
    - English Lop (linked, inherit) and Flemish Giant (linked, pointer), already adopted;
    - Holland Lop's unlinked external source, and one unrelated unlinked external source.

    It also holds the signed items (`ITEMS`), the rank fixtures (`rankFixture(variant)`) and `runAdopt`, one harness run with the cypher engine, the relay fake and the rank fake. `seed({ without })` drops set-up pieces for AD33.
  - **`test/helpers/rankFake.js`, new.** It replaces `_rank.js`'s `defaultDeps()`, the ADR's seam, with the real one's answer with five reads swapped for fakes: `scanLocal`, `readRelay`, `isPublicRelayHostWithin`, `mapDefaultRelays`, `getConfigFromFile`. The real `lookupNewest`, `treasureMapRelays`, `mapGroups` and `winnerOf` that defaultDeps carries still run over them. Every call is logged, so a test can assert that no rank was read and that each author was read once a call. A fixture's `caps` are set on adopt's declaration. When `_rank.js` is missing, or exports no `defaultDeps`, the install stops the harness run with that reason. A scratch check against a stub `_rank.js` (outside `src/`) confirmed what the real `lookupNewest` answers for each variant over these fakes.
  - **Contract the Implementer must meet:**
    - adopt calls `require('./_rank').defaultDeps()` through the module object at each call, not destructured at load. This is the seam the ADR's Implementation notes name.
    - `defaultDeps()` names the five reads as listed above.
    - It reads `MAX_ITEMS` (and the other caps) through the declaration at each call.
    - Items come through `import/_relay.js`'s `connect`, which relayFake replaces.
    - `src/lib/self-map`'s `mapGroups` and `winnerOf` are not exported today, so the Implementer must export them, or reach them some other way, for `defaultDeps` to carry them.

## How to run

On this Mac, only through the wrapper, one suite per process:

```bash
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/operations/graph/adopt.test.js').run()"
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/operations/graph/adopt-agent-through-cli.test.js').run()"
```

The whole gate is `npm test`. Never run it on this Mac (it writes to the agent-memory instance). In CI, read its result with `npm run gate:status`.

## Live check

This was checked read-only on 2026-12-09, against the ADR's two Live preconditions. Nothing was written.
- **The owner's Treasure Map:** kind 10040 by e5272de914bd301755c439b88e6959a43c9d2664831f093c51e9c799a16a102f, created_at 1793812078. It names `30382:rank` → provider 600f45510f5f621caea766bc2484a63076b1a252909323737497448b72dc5839 at wss://scores.brainstorm.world.
- **That provider's assertions:**
  - It ranks Avi's instance Assistant (81b2ba84…) at **2**.
  - It has **no assertion** for Vinney's instance Assistant (f23a1ed7…), nor for 45c3d038….
- **So:**
  - On david.tapestry.ninja today, AC5's live run would answer `rank-too-low` for Avi's items and `no-rank` (`no-assertion`) for Vinney's, until those Assistants reach rank 5 or more from the owner's point of view.
  - That is correct behaviour, but it doesn't demonstrate AC1 and AC2 live. XA1 stands in for that.
- **The owner's rank provider is an outside provider:** its assertions aren't the instance's own, and they are read from the relay the Map names. So ADR Decision 6's outside-relay branch is the one his instance takes, unless those assertions reach his local strfry. AD8 and AD25 cover that branch.

## Verification

Run on 2026-12-09 at `d4ed7e85c` (the ADR's commit), with this phase's files uncommitted, each suite through `tmp/dlist-watchlist-4/safe-run.sh`. Every new failure is the feature not existing yet. No `safebin:` line appeared.

| Suite | Result | Why |
|---|---|---|
| `test/operations/graph/adopt.test.js` | 0 passed, **44 failed** | 43 fail on `needDecl()`: the declaration doesn't exist. AD40 fails on the catalog's missing `adopt` row |
| `test/operations/graph/adopt-agent-through-cli.test.js` | 0 passed, **1 failed** | XA1: the declaration doesn't exist |
| `test/operations/graph/declare-shared.test.js` | 13 passed, 1 failed | DS14 only: the catalog still counts 67 |
| `test/operations/graph/enumerate.test.js` | 30 passed, 1 failed | EN29 only: the same |
| `test/operations/graph/mark-field.test.js` | 16 passed, 1 failed | MF15 only: the same |
| `test/operations/graph/list-misfits.test.js` | 24 passed, 1 failed | LM23 only: the same |
| `test/operations/rules/check-brain.test.js` | 65 passed, 1 failed | CB15 only: the same |
| `test/operations/graph-fake.test.js` | 33 passed, 0 failed | the harness change breaks nothing |
| `test/operations/write-path.test.js` | 13 passed, 0 failed | |
| `test/operations/import/nostr-relay.test.js` | 9 passed, 0 failed | |
| `test/operations/import/nostr-agent-through-cli.test.js` | 1 passed, 0 failed | the externalCliServer change breaks nothing |
| `test/operations/graph/list-misfits-agent-through-cli.test.js` | 1 passed, 0 failed | |

Representative lines:

```
  FAIL  AD1 [AC1, Decisions 7.3 and 9]: an item that fits becomes a new element of beagle, the owner's own, holding the item's name and its section's fields; the answer says adopted by the own-element path
        src/operations/catalog/graph/adopt.js does not exist yet (ADR dlist-watchlist/0004 Decision 1)
  FAIL  AD40 [AC5, Decision 10]: the catalog has an adopt row in § 2, naming its inputs and this ADR, and "At a glance" counts 68 operations and 30 graph writes, adopt among them
        § 2 has an adopt row giving item, list, dryRun and ADR dlist-watchlist/0004 (Decision 10); got ""
operations: graph adopt: 0 passed, 44 failed, 0 skipped

  FAIL  XA1 [AC5, AC1, AC2, AC3]: an admin agent with its own key, through the external CLI, adopts a rabbit breed that fits (own element), one that doesn't (the item path, tolerated) and one already in (skipped already-adopted)
        src/operations/catalog/graph/adopt.js does not exist yet (ADR dlist-watchlist/0004 Decision 1): the agent has no graph adopt to call

  FAIL  DS14 [AC5, Decision 10]: the docs: …
        "At a glance" counts 68 operations (Decision 10: 62 → 65; story dlist-watchlist #3: 66; story #57: 67; story dlist-watchlist #4: 68)
```

Once `adopt.js` exists, a harness run that has no `_rank.js` beside it stops with "src/operations/catalog/graph/_rank.js does not exist yet (ADR dlist-watchlist/0004 Implementation notes: _rank.js's defaultDeps(), the seam the rank fake replaces)", so the next missing piece is named too.

Before writing the tests, I checked the fakes from scratch scripts in the session scratchpad, never under `src/`:
- the seed with create-element, add-to-concept with tolerate (it answers `beside`, with element-fits-schema's description message), add-relationship `SOURCED_FROM`, and import nostr, all through the cypher engine;
- two create-elements of one name sent `together` (one created, one already-exists);
- `meanwhile` firing at beagle's lock;
- the real `lookupNewest` over each rank variant;
- the external CLI server with an admin's own key, the swapped TA and the relay fake.

## Open questions for the Implementer and Reviewer

None open. Points 1 to 8 of the list the tests were written against are settled by ADR dlist-watchlist/0004 Amendment 1 (2026-12-09), which the tests pin:
- AD25 expects `assertion-unreadable`;
- AD35 expects 409;
- AD6 expects `detail` to name the owner's element.

Two notes on what the tests can and can't show:
- **The cypher fake runs `together` calls one after another,** not truly at once. AD43 is a real check on the re-check under the lock, but it can't show a lost update that only true concurrency would cause. AD44 drives that path deterministically.
- **"No rank read"** is asserted as no `scanLocal` or `readRelay` call in the rank fake's log. A `mapDefaultRelays` or `getConfigFromFile` call alone doesn't count as a read.
