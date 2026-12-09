# Test Plan: Story 4 — adopt an item of a watched DList: rank, dedupe and the two paths

**Story:** `engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0004-graph-adopt-one-transaction-per-item.md`
**Date:** 2026-12-09

## Coverage map

The new tests are in two stack-free suites under `test/operations/`, which `test/operations.test.js` finds by itself, so neither needs a line in `test/registry.js`:
- `test/operations/graph/adopt.test.js` (AD1–AD44; AD45–AD61 added in review round 1; AD62–AD68 in review round 2);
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

### Review round 1 — ADR Amendment 3 (the owner's rulings of 2026-12-09)

These rows were added after review round 1. AD42 changed, and CE4 was added to `test/operations/change-entry-fields.test.js`. See "Review round 1" below for the decisions behind them.

| Test | What it pins | Level |
|---|---|---|
| AD42 (changed) | The declared result now also requires `crowded` (`ANSWER_KEYS` gains it). Every answer of MAIN, NORANK, RANKSKIP and LIST still validates (Amendment 3.1) | unit (schema) + integration |
| AD45 | `PAGE` 3. Four items share one second, two of kind 39999 and two of kind 9999. One item is a second newer and one a second older. Following `next` to null, every item is adopted exactly once, with one entry each. `crowded` is `[]`, because split by kind the second is read whole (Amendment 3.1) | integration (chained runs) |
| AD46 | `PAGE` 2. Three items of one kind share one second, with one item newer and one older. The second is named in `crowded`, and only it, as exactly `{ second, read, note }` with the note in words. `read` equals that second's items answered, from 1 up to fewer than it holds. Every item read is answered once and adopted, the newer one included. The call goes on to the older item (Amendment 3.1) | integration |
| AD47 | The result declares `crowded` as a nullable array of `{ second, read, note }`. `crowded` is `null` on item calls (MAIN's own-new and tolerated, NORANK's nf-missing and aa-item) and `[]` on list calls that crowd nothing (LIST's dry and real). This follows import nostr's convention: `null` for an `ids` call, a list for a filter (Amendment 3.1) | unit (schema) + integration |
| AD48 (rewritten for the cursor) | `MAX_ITEMS` 2. Five items share one second, and one item is older. The result declares `next.after` as a string. Every call answers at most 2 items, because every answered item counts. A stopped call answers `next: { until, after }`: `until` is the second it stopped in, and `after` is the id (64 hex) of the last item it answered there. Following the cursor ends with `next` null within 10 calls. Every item is answered exactly once, none repeated and none missed, and that second's items go in answer order, the lower id first. Each is adopted once, with one entry (Amendment 3.2 as amended, `aaf72a4ce`) | unit (schema) + integration (chained runs) |
| AD49 | `BUDGET_MS` −60000 (already spent) on the first call. It answers at most one item, and `next.until` is a whole number no older than the items' second, never null with items unread. Following `next` with the budget restored adopts each item exactly once (Amendment 3.2) | integration (chained runs) |
| AD50 | Bunny's z tags name WATCHED and `HEADERS.alsoWatched`, each watched by one entry of the owner's. By `item` it is `skipped not-watched`, with `detail` starting `watched-twice` and naming both header addresses. No node is made, no external source names it, and no entry is recorded (Amendment 3.3) | integration |
| AD51 | The same Bunny is read by a `list` call over WATCHED, and by one over `alsoWatched`. Each time it is skipped the same way. Dutch, on WATCHED only, is adopted, which shows the list path ran. Nothing changes for Bunny (Amendment 3.3) | integration |
| AD52 | Quoted Lop's d tag holds `"` and `\`. Its seeded external source is unlinked when the call reads it. The cypher fake's `meanwhile` links it at beagle's lock, which shows the path under the lock ran. The call is `skipped already-adopted`: no node, no entry, and the only link is the other adopt's (Amendment 3.4) | integration |
| AD53 | The change line in adopt's declared result (`CHANGE`, which `/docs` serves) declares item, author, concept, path, tolerated, element, externalSource and reused. Every field the actual `item-adopted` changes carry is declared, on both paths (Amendment 3.5) | unit (schema) + integration |
| CE4 | In `change-entry-fields.test.js`. `CHANGE` declares item, author, concept, element and externalSource as strings, tolerated as an array, and reused as a boolean, each with a description. `path` covers own-element and item, and only `change` is required (Amendment 3.5) | unit |
| AD54 | The own relay refuses every connection (relayFake `connect: 'refuse'`). An `item` call and a `list` call are each refused 500 `failed`. The relay log shows the failed connect, and the whole graph is unchanged (Amendment 3.6, Deviation 8) | integration |
| AD55 | The own relay never ends an item call's request (`noEose: [1]`, `REQUEST_MS` 300). The item is answered `failed`, with no change, and counted failed. The log shows the `no-eose`, and the graph is unchanged (Amendment 3.6) | integration |
| AD56 | The own relay never ends a `list` call's first read. The call is refused 500 `failed`, and the graph is unchanged (Amendment 3.6) | integration |
| AD58 | `MAX_ITEMS` 2. One second holds five items, all skipped: three `rank-too-low` (low's) and two `own` (the owner's). Every call answers at most 2 items, and following the cursor ends within 10 calls. Each item is answered exactly once, with its reason, and the whole graph is unchanged (Amendment 3.2: "still finishes, whatever their outcomes") | integration (chained runs) |
| AD59 | `{ list, after }` with no `until` is refused 400 `bad-cursor`, and the error mentions `after`. Nothing is read from the relay or for a rank, and the graph is unchanged (Amendment 3.2) | integration |
| AD60 | `{ item, until, after }`, `after` on an item call, is refused 400 `bad-cursor`, with nothing read (Amendment 3.2) | integration |
| AD61 | `after` given as words, or as 63 hex, is refused 400 `bad-cursor`, not the inputs check's generic `invalid-input`, with nothing read (Amendment 3.2) | integration |
| AD38 (changed) | The listed inputs are exactly item, list, dryRun, until and after. `bad-cursor:400` is among the refusals, and `/docs` mentions `after` and `bad-cursor` (Amendment 3.2) | integration |
| AD32, AD45–AD49, AD57 (their runs) | Their chained calls follow the whole cursor, `until` and `after` when given, through `cursorOf(next)`. No assertion changed | — |
| AD57 | `PAGE` 2, four items at four seconds, and the second request goes unanswered (`noEose: [2]`). The first call's log shows the read that went unanswered, and the call stops with `next: { until }`. Each item it read is answered once and adopted. Following `next` with the relay answering adopts every item exactly once (Amendment 3.6) | integration (chained runs) |

### Review round 2 — ADR Amendment 4 (the owner's ruling of 2026-12-09)

| Test | What it pins | Level |
|---|---|---|
| AD62 | Two versions of avi's "Versioned Lop" share one second; on the tie the newer has the lower id. A third item comes after both. With `MAX_ITEMS` 1 the stop would fall right after the newer version. Following `next`, the address is answered exactly once, `adopted`, and its element holds the newer version's description. The older version is never answered, there is one `graph adopt` entry, and the third item is still adopted once (Amendment 4.1, R2-1) | integration (chained runs) |
| AD63 | The Reviewer's worst case, in one second. The newer version of "Twofold" names WATCHED and `alsoWatched`; the older names WATCHED only. `MAX_ITEMS` is 1. The address is answered once, `skipped not-watched` (watched-twice), and the older version is never adopted. There is no node at the address and no external source names it; the whole graph is unchanged (Amendments 4.1 and 3.3; Decision 4) | integration (chained runs) |
| AD64 | Some sentence of the declaration's description mentions the newest version and says the relay (or strfry) keeps, holds, stores or replaces it. That records that "only the newest version is adopted" across calls rests on the instance's own relay (Amendment 4.1) | unit (declaration) |
| AD65 | `PAGE` 2, `MAX_ITEMS` 1, four items of one kind in one second. The first call stops inside the second (`next { until, after }`) and names it in `crowded` with `read` 2, the items of it the relay gave that call. The resuming call names it again, `read` 2. No item is answered twice, and following `next` ends (Amendment 4.2, R2-2) | integration (chained runs) |
| AD66 | Five items in one second. The first call (`MAX_ITEMS` 2) stops with `after`. Every later call has `BUDGET_MS` −60000. The resumed call still answers at least one item, as does every call that answers a `next`. Following `next` ends, with each item answered and adopted exactly once. AD49's fresh call with the budget spent answers exactly one item (Amendment 4.3, R2-5) | integration (chained runs) |
| AD67 | The catalog's adopt row names `` `after?` ``, `next.after`, `crowded` and `bad-cursor` (Amendment 4.4, R2-3; Decision 10) | doc check |
| AD68 | None of the description, the `after` input's description and `next.after`'s description says "last item (it) answered". The description and `next.after` say the last item … passed (Amendment 4.5, R2-4) | unit (declaration) |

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
- [x] **The 40-second time budget** (review round 1): AD49 tests it without timing anything, by setting the budget already spent. AD48 covers the cap checked partway through a second, through `MAX_ITEMS`. A test that lets the budget run out in real time is not written, because it would be flaky (see Review round 1).
- [x] **A second more crowded than `PAGE`** (AD45, AD46), **an item two watched headers name** (AD50, AD51), **a d tag holding `"` and `\`** (AD52), **the own relay refusing or not answering** (AD54–AD57).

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
tmp/dlist-watchlist-4/safe-run.sh "$PWD" -e "require('./test/operations/change-entry-fields.test.js').run()"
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

## Review round 1

The review (`engineering-team/reviews/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md`) asked for changes. The owner ruled on every finding in ADR Amendment 3 (2026-12-09), and these tests pin those rulings:

| Amendment 3 | Finding | Tests |
|---|---|---|
| 1. A crowded second is read as import nostr reads one, and named in `crowded` | Blocking 1 | AD45, AD46, AD47, AD42 |
| 2. The caps hold within a second, with the cursor `next: { until, after }` (amended `aaf72a4ce`) | Non-blocking 1, and AD48's finding | AD48, AD49, AD58, AD59–AD61, AD38 |
| 3. Two watched headers: watched-twice on both paths | Non-blocking 2 | AD50, AD51 |
| 4. The re-check under the lock matches the address as JSON escapes it | Non-blocking 5 | AD52 |
| 5. `item-adopted`'s fields declared | Non-blocking 4 | AD53, CE4 |
| 6. The own relay unreachable or not answering | Non-blocking 6 | AD54–AD57 |

Non-blocking 3 (the wording of Deviation 1) and 7 (W1's edit, for the record) are text, not behaviour, so no test covers them.

**Decisions made in writing these tests:**
- **`crowded`'s convention is import nostr's** (`src/operations/catalog/import/nostr.js`). Its `ids` calls answer `crowded: null`, and its filter calls always answer a list, `[]` when nothing was crowded. So adopt's `item` call answers `null` and its `list` call answers a list. The entry's shape is import's too: `{ second, read, note }`.
- **The kind split is the only split.** Amendment 3.1 names "split by kind" and nothing after it. Adopt's filter names no authors, so no author split applies. A part still full is crowded. AD46 is built to be crowded under that rule: three items of one kind against a `PAGE` of 2.
- **The caps come through the rank fixture's `caps`**, as AD32 sets them on the declaration. The relay's own cap is left at 500.
- **AD48's finding, and the cursor.** As first written, Amendment 3.2 resumed a stopped call at the second only. If an `already-adopted` repeat counted toward `MAX_ITEMS`, a second of `MAX_ITEMS` or more items never finished. The Implementer then showed that not counting `already-adopted` isn't enough. A second of `MAX_ITEMS` or more items skipped for any other reason, such as `own` or `rank-too-low`, loops the same way. So the Lead amended 3.2 (`aaf72a4ce`; the owner ratifies it at the round-2 Review gate):
  - a stopped call answers `next: { until, after }`;
  - every answered item counts toward `MAX_ITEMS`;
  - `after` is a new input, 64 hex, only with `until`, only on a `list` call, and anything else is refused `bad-cursor` (400).

  AD48 now pins the cursor itself, and AD58 pins the loop the Implementer found. On today's code AD58 answers the same two items in all ten calls.
- **`bad-cursor` must come from `adopt`, not the inputs check.** `src/operations/inputs.js` refuses a value its schema rejects as `invalid-input`, before `run` sees it. AD61 expects `bad-cursor` for an `after` that isn't 64 hex, so `after`'s declared schema can't carry the hex pattern; the check belongs in `run`. That's a constraint on the Implementer that comes from the ADR's wording, not a choice the tests make. The empty `after` (`""`) isn't tested.
- **AD60 gives the item call an `until` as well.** That way the only thing wrong is that it's an item call, not a missing `until`.
- **AD49 tests `BUDGET_MS` without the clock.** It sets the budget at −60000 ms on the declaration, so every check finds the time already spent. That is deterministic. A test of the budget running out partway through a second would need real elapsed time, for example the cypher fake's `slow` against a budget a few hundred ms long. The set-up reads before the first item would also have to finish inside that budget, and CI runners vary about 1.9× in speed, so such a test would be flaky. Checking the cap partway through a second is AD48's job, through `MAX_ITEMS`, which Amendment 3.2 checks at the same point.

**Tests that pass before the fix, and why they are still here:**
- **AD49.** Today's code checks the budget before each second, so with the budget already spent it stops before the first item. That meets "at most one item". AD49 guards the bound once checks move to each item.
- **AD54–AD57.** These pin behaviour that already exists (Deviation 8 and `adopt.js`'s handling of a non-answer) but that Non-blocking 6 found untested. Each checks that its failure path ran: the failed connect, or the `no-eose`, in the relay log.

**Helpers changed** (`test/helpers/adoptGraph.js`, all additive; the existing 44 tests and XA1 still pass):
- **`HEADERS.alsoWatched`** (`lagomorph-breed`), with a new own Watchlist entry, "lagomorphs", into `pet`.
- **`EXTRA.bunny`**, tagged with WATCHED and `alsoWatched`.
- **`EXTRA.quotedLop`**, whose d tag is `quoted-"lop"\back`, with an unlinked external source in the seed, `quotedLopSource`. `EXTRA` is kept out of `ITEMS`, `ALL_ITEMS` and `LIST_ITEMS`, so AD27's 15 items are unchanged.
- **`runAdopt`** takes `ownRelay`, merged into the own relay's fixture entry (`connect`, `noEose`, …), and `timing` (`REQUEST_MS`, `CONNECT_MS`), both relayFake's existing modes. `relayFake.js` and `rankFake.js` are unchanged.

## Review round 2

Review round 2 passed with five non-blocking findings, R2-1 to R2-5. The owner ruled that all five be fixed before the PR. ADR Amendment 4 (`f7ca9be84`) records the fixes, and it also records the owner's ratification of the cursor.

| Amendment 4 | Finding | Tests |
|---|---|---|
| 1. Older versions: passed over before the caps within a second; across calls, the relay keeps only the newest | R2-1 | AD62, AD63, AD64 |
| 2. A crowded second named by every call that finds it crowded, `read` = what the relay gave that call | R2-2 | AD65 |
| 3. At least one item answered before `BUDGET_MS` can stop a call | R2-5 | AD66 |
| 4. The catalog row names `after`, `next.after`, `crowded`, `bad-cursor` | R2-3 | AD67 |
| 5. `after` is the last item *passed* | R2-4 | AD68 |

**Decisions made in writing these tests:**
- **The worst case is pinned within one second, not across two.** The Reviewer's probe put the two versions in two seconds. Amendment 4.1 fixes only the case within a second: an older version is passed over before the caps. Across seconds, "only the newest version is adopted" rests on the relay, because strfry keeps only the newest version of a 39999 address, and the amendment adds no extra read per item. So AD63 puts the watched-twice newer version and the older version in the same second, where the fix applies, and AD64 pins the description's statement of the rule across seconds. A test with the two versions in two seconds would test a behaviour the owner chose not to build.
- **Which version is newer, on a tie.** Under NIP-01 the version with the lower id is the newer one, and the relay fake orders it so. The fixtures vary the description until the newer version's id is the lower.
- **`read` is 2 in both AD65 calls.** The relay can't filter by `after`, so each call's requests give the same two lowest ids of the second: the page, the re-read, and the kind-39999 part. Kind 9999 gives none. Amendment 4.2's `read` counts what the relay gave the call, answered or not, so both calls count 2.
- **AD49 still holds under 4.3, unchanged.** Its first call with the budget spent answers at most one item, and 4.3 makes that exactly one. Its `next.until` is no older than the second, and following `next` with the budget restored adopts each item once. None of that contradicts 4.3. AD66 adds the stricter check on AD49's own run: that fresh call answers exactly one item.
- **AD68 pins the meaning, not the wording.** It forbids "last item (it) answered" in all three texts, and asks for "last item … passed" in the description and `next.after`. The input's description isn't required to use "passed", only to avoid "answered".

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

### Review round 1 (2026-12-09)

Run at `4b798ab50` (the round-1 review commit). This phase's files and ADR Amendment 3 were uncommitted. Each suite ran on its own through `tmp/dlist-watchlist-4/safe-run.sh`. No `safebin:` line appeared.

| Suite | Result | Why |
|---|---|---|
| `test/operations/graph/adopt.test.js` | 48 passed, **9 failed** | AD42, AD45–AD48 and AD50–AD53 fail on the missing behaviour. AD1–AD41, AD43 and AD44 still pass. AD49 and AD54–AD57 pass already (see Review round 1) |
| `test/operations/graph/adopt-agent-through-cli.test.js` | 1 passed, 0 failed | XA1 still passes over the extended seed |
| `test/operations/change-entry-fields.test.js` | 3 passed, **1 failed** | CE4: `CHANGE` declares none of item, author, element, externalSource, tolerated or reused |

The failing lines, as printed:

```
  FAIL  AD42 [Decision 9, Amendment 3.1]: every answer validates against the declared result, which requires source, list, dryRun, counts, items, next and crowded, and each item's thirteen fields
        the result requires counts, crowded, dryRun, items, list, next, source (Decision 9); got ["source","list","dryRun","counts","items","next"]
  FAIL  AD45 [Amendment 3.1]: a second holding more items than PAGE (PAGE 3, four items in one second, two of each kind) is read again on its own, then split by kind, and every item is answered once; next null, crowded empty
        AD45: 39999:2e90095a…1d67:split-a was never answered: an item the calls never read (ADR dlist-watchlist/0004 Amendment 3, items 1 and 2: never skipped in silence); answered 5 of 6
  FAIL  AD46 [Amendment 3.1]: a second still full when split by kind (PAGE 2, three items of one kind in one second) is named in crowded as { second, read, note }; …
        a list call answers crowded, a list (ADR dlist-watchlist/0004 Amendment 3, item 1: "Decision 9's answer gains crowded"); got undefined
  FAIL  AD47 [Amendment 3.1, Decision 9]: crowded is null for an item call and [] for a list call where no second was crowded, …
        the result declares crowded: a nullable array of { second, read, note }, as import nostr's (ADR dlist-watchlist/0004 Amendment 3, item 1); got {}
  FAIL  AD48 [Amendment 3.2]: MAX_ITEMS (2) is checked before each item: …
        the first call answers at most MAX_ITEMS items, though five share its first second (ADR dlist-watchlist/0004 Amendment 3, item 2: "checked before each item"); got 5
  FAIL  AD50 [Amendment 3.3]: an item whose z tags name two headers the owner watches, each by one entry, asked for by item, …
        by item: the detail names both headers, 39998:f758bfc8…35be:rabbit-breed and 39998:f758bfc8…35be:lagomorph-breed (ADR dlist-watchlist/0004 Amendment 3, item 3: "The detail names the headers"); got "watched-twice: the Watchlist entries \"beagles\" (…) and \"lagomorphs\" (…) both watch it, and which concept it goes to isn't guessed. Nothing changed."
  FAIL  AD51 [Amendment 3.3]: the same item read by a list call over either watched header is skipped the same way, …
        list WATCHED: skipped not-watched, no change (ADR dlist-watchlist/0004 Amendment 3, item 3); got {"outcome":"adopted","reason":null,"detail":null}
  FAIL  AD52 [Amendment 3.4]: the re-check under the lock finds an external source naming an address whose d tag holds " and \, …
        exactly one adopt takes the item: the other is already-adopted, found by the re-check under the lock with the address escaped as JSON escapes it (ADR dlist-watchlist/0004 Amendment 3, item 4); got {"outcome":"adopted","reason":null,"path":"own-element","reused":true,"externalSource":"3214d76d-…"}
  FAIL  AD53 [Amendment 3.5]: the declared change line declares the item-adopted change's fields, …
        the change line graph adopt's answer declares (src/operations/changes.js's CHANGE, which /docs serves) has no item, author, tolerated, element, externalSource, reused yet (ADR dlist-watchlist/0004 Amendment 3, item 5); …
operations: graph adopt: 48 passed, 9 failed, 0 skipped

  FAIL  CE4: CHANGE declares graph adopt's item-adopted fields: …
        CHANGE has no `item` string field yet (ADR dlist-watchlist/0004 Amendment 3, item 5: declared in the change schema, so /docs describes them); …
operations: the change entry's new fields: 3 passed, 1 failed, 0 skipped
```

Each failure is the reviewer's finding, reproduced:
- **AD45** is the paging bug, the reviewer's probe in test form: one item of the second never read, and `next` null.
- **AD52** shows today's narrowed re-check missing the escaped address. The item is adopted a second time, reusing the source.
- **AD51** is the list path adopting an item two watched headers name.

### Review round 1, the cursor (2026-12-09)

Run at `aaf72a4ce` (Amendment 3.2 amended; the round-1 fixes are `03bb13f9f`), with this phase's changes uncommitted. Each suite ran on its own through `tmp/dlist-watchlist-4/safe-run.sh`. No `safebin:` line appeared.

| Suite | Result | Why |
|---|---|---|
| `test/operations/graph/adopt.test.js` | 55 passed, **6 failed** | AD38, AD48 and AD58–AD61 fail: the cursor doesn't exist yet. AD1–AD37, AD39–AD47 and AD49–AD57 pass |
| `test/operations/graph/adopt-agent-through-cli.test.js` | 1 passed, 0 failed | XA1 |
| `test/operations/change-entry-fields.test.js` | 4 passed, 0 failed | CE4 passes since `03bb13f9f` |

```
  FAIL  AD38 [AC5, Decision 1, Amendment 3.2]: listed for an admin as a POST write for the owner and admins, with inputs item, list, dryRun, until and after and its refusals, bad-cursor among them; /docs has its POST
        its inputs are item, list, dryRun, until and after (Decision 1; ADR dlist-watchlist/0004 Amendment 3, item 2: after, the cursor); got ["item","list","dryRun","until"]
  FAIL  AD48 [Amendment 3.2, the cursor]: MAX_ITEMS (2), five items in one second: …
        the result declares next.after, a string (ADR dlist-watchlist/0004 Amendment 3, item 2: "next: { until, after }"); got {"type":"object","nullable":true,"required":["until"],"properties":{"until":{"type":"integer"}}, …}
  FAIL  AD58 [Amendment 3.2, the cursor]: a second holding more than MAX_ITEMS (2) items, all skipped (three rank-too-low, two own): …
        following next ends: the cursor carries each call past the items the last one answered, whatever their outcome (ADR dlist-watchlist/0004 Amendment 3, item 2: "a second holding MAX_ITEMS or more items still finishes, whatever their outcomes"); 10 calls answered [[":own-a:own",":low-c:rank-too-low"],[":own-a:own",":low-c:rank-too-low"], … (the same two, ten times)]
  FAIL  AD59 [Amendment 3.2, bad-cursor]: after without until is refused 400 bad-cursor, with nothing read
        no-until must be refused 400 bad-cursor (ADR dlist-watchlist/0004); got 400 {"success":false,"error":"'after' is not an input of graph adopt. Its inputs: item, list, dryRun, until.","code":"unknown-input","input":"after"}
  FAIL  AD60 [Amendment 3.2, bad-cursor]: after on an item call (with until) is refused 400 bad-cursor, with nothing read
        item-call must be refused 400 bad-cursor (ADR dlist-watchlist/0004); got 400 {… "code":"unknown-input","input":"after"}
  FAIL  AD61 [Amendment 3.2, bad-cursor]: an after that isn't 64 hex (words; 63 hex) is refused 400 bad-cursor, not a generic input refusal, with nothing read
        not-hex must be refused 400 bad-cursor (ADR dlist-watchlist/0004); got 400 {… "code":"unknown-input","input":"after"}
operations: graph adopt: 55 passed, 6 failed, 0 skipped
```

### Review round 2 (2026-12-09)

Run at `f7ca9be84` (Amendment 4; the cursor's code is `34c183474`), with this phase's changes uncommitted. Each suite ran on its own through `tmp/dlist-watchlist-4/safe-run.sh`. No `safebin:` line appeared.

| Suite | Result | Why |
|---|---|---|
| `test/operations/graph/adopt.test.js` | 61 passed, **7 failed** | AD62–AD68 fail on Amendment 4's missing behaviour and text. AD1–AD61 pass |
| `test/operations/graph/adopt-agent-through-cli.test.js` | 1 passed, 0 failed | XA1 |
| `test/operations/change-entry-fields.test.js` | 4 passed, 0 failed | |

```
  FAIL  AD62 [Amendment 4.1, R2-1]: two versions of one address in one second, MAX_ITEMS 1 so the stop would fall right after the newer: …
        the address is answered exactly once, adopted: the older version is passed over before the caps are checked, so the stop never falls between them (ADR dlist-watchlist/0004 Amendment 4, item 1); got ["adopted","skipped:already-adopted"] across [{"items":["versioned-lop:adopted"],"next":{"until":1765000600,"after":"b2a6436d"},…},{"items":["versioned-lop:skipped:already-adopted"],…},{"items":["after-versions:adopted"],"next":null,…}]
  FAIL  AD63 [Amendment 4.1, R2-1, the Reviewer's worst case in one second]: …
        the address is answered once, skipped not-watched (watched-twice), and its older version is never adopted after it (ADR dlist-watchlist/0004 Amendment 4, item 1; Amendment 3.3; Decision 4: only the newest version counts); got ["skipped:not-watched","adopted"] across [{"items":["twofold:skipped:not-watched"],"next":{"until":1765000600,"after":"1b7986c5"},…},{"items":["twofold:adopted"],"next":null,…}]
  FAIL  AD64 [Amendment 4.1]: the description says that across calls "only the newest version is adopted" rests on the instance's own relay keeping only the newest version of an addressable item
        a sentence of the description says the relay keeps only the newest version, so an older one isn't there to read (ADR dlist-watchlist/0004 Amendment 4, item 1: "The answer's description says so"); sentences naming newest: ["… for every item of it on this instance's own relay, each once, newest first."]
  FAIL  AD65 [Amendment 4.2, R2-2]: a crowded second a call stops inside (PAGE 2, MAX_ITEMS 1, four items of one kind): …
        the call that stops inside the crowded second names it, read 2: the items of it the relay gave this call, answered or not (ADR dlist-watchlist/0004 Amendment 4, item 2); got crowded []
  FAIL  AD66 [Amendment 4.3, R2-5]: BUDGET_MS already spent on a call resumed with until and after still answers an item, …
        the resumed call, its budget already spent, still answers at least one item, so it makes progress (ADR dlist-watchlist/0004 Amendment 4, item 3: "a call always answers at least one item before BUDGET_MS can stop it"); got 0 items, next {"until":1765000600,"after":"52c19e38…cb7f"}
  FAIL  AD67 [Amendment 4.4, R2-3, Decision 10]: the catalog's adopt row names after, next.after, crowded and bad-cursor
        the adopt row names after (an input) (ADR dlist-watchlist/0004 Amendment 4, item 4); got "`item?` or `list?`, `dryRun?`, `until?` → each item's outcome (adopted, skipped or failed), reason, path, tolerated, rank, element and external source; the counts; `next.until` for a list call stopped by its cap or its time"
  FAIL  AD68 [Amendment 4.5, R2-4]: the description, the after input and next.after say after names the last item passed, never the last item answered
        description doesn't say after is the last item answered (ADR dlist-watchlist/0004 Amendment 4, item 5: "the last item passed", as Amendment 3.2 says); got ["after`, the id of the last item it answered there, to pass as `after`, …"]
operations: graph adopt: 61 passed, 7 failed, 0 skipped
```

AD62 and AD63 reproduce the Reviewer's probe: the address is answered twice, and in AD63 the older version is adopted after its newer one was skipped. AD66 reproduces R2-5: the resumed call answers nothing and gives back the cursor it was given.

## Open questions for the Implementer and Reviewer

**Review round 1:** none open. The question AD48 raised, whether a repeat counts toward `MAX_ITEMS`, is answered by Amendment 3.2's cursor (`aaf72a4ce`).


None open. Points 1 to 8 of the list the tests were written against are settled by ADR dlist-watchlist/0004 Amendment 1 (2026-12-09), which the tests pin:
- AD25 expects `assertion-unreadable`;
- AD35 expects 409;
- AD6 expects `detail` to name the owner's element.

Two notes on what the tests can and can't show:
- **The cypher fake runs `together` calls one after another,** not truly at once. AD43 is a real check on the re-check under the lock, but it can't show a lost update that only true concurrency would cause. AD44 drives that path deterministically.
- **"No rank read"** is asserted as no `scanLocal` or `readRelay` call in the rank fake's log. A `mapDefaultRelays` or `getConfigFromFile` call alone doesn't count as a read.
