# ADR 0003: A newer import rebuilds each touched node's stored Tapestry JSON from the graph

**Status:** Accepted (owner, 2026-12-16)
**Date:** 2026-12-16
**Story:** `engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md`
**Amends:** ADR tapestry-explorer-change/0020 Decision 2. `refreshFromGraph`'s `fromGraph` now reaches the set deriver too, because an import changes sets and `update-node` doesn't.

## Context

**The bug, confirmed in the code.** `import file`'s step 9 (`src/operations/catalog/import/file.js:154`, `deriveCopies`) calls `deriveByKey` for each node it made or changed. `deriveByKey` → `deriveNode(node)` with no `ctx` → `deriveWord`'s `getExistingWordJson(node, { fromGraph: false })` (`src/lib/derivers/word.js:65`), which **returns the stored entry whenever it has a `word` block**. It reads the json tag only when there is no such entry. So:
- **First import.** A made node's key is freshly minted, so it has no entry. The derive builds from the file's json tag, and the stored JSON is right.
- **Newer import.** A changed node already has the entry the first import's derive wrote, with a `word` block. The derive builds on that entry, keeps its old sections, rebuilds only `graphContext`, and stamps it `derive:ListItem` again. The graph holds the new values, and the stored JSON keeps the old ones. That is the Eagle and Sparrow case in the round-trip report.
- **`deriveSet`** (`src/lib/derivers/set.js:31`) has the same preference and no `fromGraph` at all. A changed set goes stale the same way.
- `cacheOutOfDate` counts only derives that threw or built nothing. A stale rebuild "succeeds", so the answer and the dialog say nothing.

**The working path beside it.** ADR tapestry-explorer-change/0020 added `refreshFromGraph(key)` (`src/lib/tapestry-derive.js:209`). `update-node`, `create-element` and `add-to-concept` run it after their commit through `graph/_refresh.js`. It:
1. **keeps** the entry (`kept`, with a reason) when any json tag of the node is an `lmdb:` pointer, or when an entry exists whose `rebuiltFrom` doesn't start with `derive:`;
2. otherwise derives with `{ fromGraph: true }`, so the base is the json tag and `tapestryOwnSections`, and replaces the entry in one `store.put` (nothing removed first);
3. answers `{ outcome: 'refreshed' | 'kept' | 'none' | 'failed', why }`, and never throws.

**Membership is not part of `changed` today.** Story 3's plan (`_file.js` `plan`) counts a node as changed only when its labels, kept properties or tags differ (`differences`). A relationship added or removed between file nodes leaves both ends `unchanged`. But a node's stored JSON records its links: `graphContext.elementOf` for every word, plus `elements`, `childSets` and `parentSets` for a set. So both ends of a membership change go stale too, including an existing set that gains a newly made element. Owner decision 1 says such a node counts as changed for its stored JSON.

**Which relationships a derive reads.** The derivers read `HAS_ELEMENT` and `IS_A_SUPERSET_OF` (`word.js`, `set.js`). `schemaVerdicts` reads the concept and schema links that reach a node (`_schemas.js`). None of them reads a relationship's properties.

**Constraints.**
- BIBLE §29 says what can be cache-only: an entry an offload wrote behind an `lmdb:` pointer, and an entry written through `POST /api/tapestry-key/:key`.
- BIBLE §30's never-destroy rule, principle 4 of `CLAUDE.md`: no rebuild may destroy what exists only in the store.
- The owner, Avi and David accept foot-guns for this loop, so this ADR adds no guard beyond that rule.
- No concept changes.

**Concept Graph.** Not consulted. No stack this session may touch was running, and the story touches no concept definition. The node kinds involved (element, set, property, concept header) are named in plain words, with their handles unresolved.

## Options considered

### Option A — Step 9 calls the shared `refreshFromGraph`, over made, changed and link-touched nodes (chosen)
- `deriveCopies` gives way to a refresh pass that calls `refreshFromGraph` once for each node in the **rebuild list**:
  - nodes made;
  - nodes changed;
  - every node held here at either end of a relationship the import added, removed or restored.
- `set.js` learns `fromGraph`, as `word.js` did in ADR 0020.
- The answer lists what it rebuilt and what it couldn't, and the dialog warns about the latter.
- **For.**
  - One guard for every after-commit rebuild, so the import can't drop an entry that `update-node` would keep.
  - The import stops re-stamping hand-written entries, because the guard keeps them before any derive runs.
  - About 40 lines of production code, plus the dialog.
- **Against.**
  - It inherits the guard's blind spot: an entry that an earlier derive pass already re-stamped `derive:` (the launder ledger item) looks derive-written, and is rebuilt from the graph.
  - A kept entry stays stale, and is reported, not repaired.

### Option B — Remove each changed node's entry, then `deriveByKey` (seed-firmware's `refreshCache` pattern)
- **For.** No change to the derivers. It is the pattern `_seed.js:719` and the publish hook already use.
- **Against.**
  - It drops cache-only content without a word, which breaks AC4 and BIBLE §30.
  - A derive that fails leaves the node with no entry, so `check-node` marks it Fails `no-json`. ADR 0020 rejected this pattern for the same two reasons.
- Rejected.

### Option C — Flip the default: every derive builds from the graph, and `deriveNode` stops re-stamping entries it didn't write
- This fixes OPEN.md row 139 and the launder ledger item everywhere: derive-all, the per-node derive route, seed-firmware and import.
- **For.** It removes the class of bug, not one instance of it.
- **Against.**
  - It changes every derive pass, including firmware install's and the Dashboard's. Each pass needs its own audit of what its stored entries carry beyond the json tag (for example a Properties set's `wordTypes`).
  - It is the scope of self-ontology story 4 and Loom A10.20.c, not of a bug due before the file-swapping session.
- Rejected for this story.

## Decision

We chose **Option A**. It is the smallest change that makes a newer import show the file's values. It uses the guard ADR 0020 already ratified, so the import obeys the same never-destroy rule as an Explorer edit. It also takes the import off the list of derive passes that launder hand-written entries, without waiting for the broader fix.

What we trade away:
- An entry the guard keeps stays stale. It is named in the answer and the dialog, not repaired.
- Supersets above a changed set, and the elements of child sets below it, keep stale indirect lists (see Out of scope).

### Decision 1: the rebuild list

The list is built in `_file.js` as a pure function, `rebuildList(p, keyOf, { made, changed })` → `[{ key, name }]`. It is deduplicated by key, in this order:
1. the keys made, in the order `writeNodes` returned them;
2. the keys changed (`updateNodes`' return);
3. **the link-touched nodes**: for each relationship in `p.rels`, `p.relsRemoved` and `p.restores`, each end's key here.
   - For `p.restores`, that is the file node's key and `otherKey`, the node outside the file.
   - An end with no key here is skipped.
   - A key already listed is skipped.

**Left out on purpose.**
- `p.relsChanged`: only the relationship's properties change, and no deriver reads them (Context).
- Every node in `p.unchanged` that no added, removed or restored relationship reaches. That is AC2.
- On a same-file-twice import, `p.toCreate`, `p.toChange`, `p.rels`, `p.relsRemoved` and `p.restores` are all empty. So the list is empty and nothing is written to the store (AC3).

**Reused and outside nodes are in it.** Another author's node (`p.reused`) at the end of a new relationship, and an outside node at the far end of a restored link, are rebuilt too. Rebuilding the local stored copy doesn't change the signed node, so story 3's AC6 ("never changed") still holds. And the guard keeps any entry of theirs that may be the only copy.

**Names** come from the plan: `nameOf(node)` for made, changed and unchanged file nodes, `x.name` for reused ones, and `otherName` for a restored link's far end. Otherwise the name is `null`.

### Decision 2: step 9 refreshes through `refreshFromGraph`

In `file.js`, `deriveCopies(keys)` becomes `refreshCopies(list)`:
- It calls `refreshFromGraph(key)` for each `{ key, name }`, in order, one at a time.
- It never throws, because `refreshFromGraph` never throws.
- It returns `{ rebuilt, notRebuilt }`:
  - `rebuilt`: `[{ key, name }]`, the nodes whose outcome was `refreshed`;
  - `notRebuilt`: `[{ key, name, outcome, why }]`, the nodes whose outcome was `kept` or `failed`, with `why` as `refreshFromGraph` answered it;
  - `none` (no deriver for the node's labels) goes in neither list. That is what `_refresh.js` does, and such a node owes the cache no JSON (BIBLE §29).
- If `require('../../../lib/tapestry-derive')` itself throws, every listed node goes into `notRebuilt` with outcome `failed` and the error as `why`.
- `refreshFromGraph` registers the derivers itself, so `deriveCopies`' own `registerAll` call goes.

`deriveByKey` is no longer called from `import/file.js`.

### Decision 3: `set.js` honours `fromGraph` (amends ADR tapestry-explorer-change/0020 Decision 2)

In `src/lib/derivers/set.js`:
- `getExistingWordJson(node, { fromGraph = false } = {})` skips the stored entry when `fromGraph` is set, exactly as `word.js:65` does.
- `deriveSet(node, ctx)` passes `{ fromGraph: !!ctx.fromGraph }`.

With `fromGraph`, a set's base is its json tag. That is what a first import, or any derive of a set with no entry, already builds. So a refreshed set equals a freshly imported one, and the set's own `wordTypes` rule (ADR graph-operations-first-slice/0127 Decision 7) reads the json tag's list.

ADR 0020's "`deriveSet` is not touched: `update-node` refuses sets" is superseded on this one point. `update-node`'s behaviour is unchanged, because it still refuses sets.

### Decision 4: the answer and the dialog (AC5)

**The answer** of a real import gains two fields:
- `cacheRebuilt: [{ key, name }]`;
- `cacheNotRebuilt: [{ key, name, outcome: 'kept' | 'failed', why }]`.

`cacheOutOfDate` stays an integer: `cacheNotRebuilt.length`. This keeps `file-round-trip.test.js:338` and the Playwright fixture's shape valid. A dry run carries none of the three, as now. The result schema in the declaration (`file.js:60–79`) and its description name both new fields.

**The dialog** (`ui/src/pages/tapestries/ImportFromFile.jsx:142`):
- The current "The cache of N nodes could not be rebuilt; cache rebuild can." sentence goes. It names a command that doesn't exist.
- When `cacheNotRebuilt` is non-empty, it shows a warning block that names each node by name (key when there is no name), grouped by outcome:
  - **failed**: its stored copy couldn't be rebuilt, so the Explorer may show the values from before this import. To repair it, open it in the Explorer and save it once.
  - **kept**: its stored copy was kept because it may hold content found nowhere else on this instance, so the Explorer shows that stored copy, not the file's values. Nothing was deleted.
- When `cacheNotRebuilt` is empty, it shows no warning.
- The Implementer writes the final wording in plain words.
- `cacheRebuilt` is not shown in the dialog. It is in the answer for the command line and agents.

### Decision 5: the launder bug (open question 2)

The import stops laundering, and this ADR depends on nothing else being fixed first.
- `refreshFromGraph` checks the stamp before it derives. An entry not stamped `derive:` is kept untouched, stamp included, so the import never re-stamps one.
- Made nodes have freshly minted keys, so they have no entry.
- The general fix stays in the ledger item `2026-12-15-derive-restamp-launders-cache-only-content`. It covers `deriveNode`'s stamping in derive-all, the per-node derive route and seed-firmware's refresh. This ADR does not fold it in.
- The Implementer updates that ledger item's text to drop `import file` from the passes that launder, citing this ADR.

**The residual, stated plainly.** An entry that an earlier derive pass has *already* laundered carries `derive:`. The guard can't tell it from a real derive entry, so this import rebuilds it from the graph and its cache-only content goes. `update-node` does the same thing today. Only the ledger fix closes this. No instance read holds such an entry, and the only writer of one is the owner-only store POST, which no page calls.

## Answers to the story's open questions

1. **Keeping cache-only content.** The import shares ADR 0020's guard by calling the same `refreshFromGraph`.
   - It tells the two kinds of entry apart the way that guard does:
     - an `lmdb:` json tag after the commit means the entry may be the only copy;
     - a stamp not starting with `derive:` means the entry wasn't written by the derive step;
     - everything else in a `derive:` entry was built from facts the graph holds (BIBLE §29, every section's facts are in the json tag or the properties), so rebuilding it destroys nothing.
   - What it does with cache-only content is **keep it** (the whole entry, untouched) **and report it** in `cacheNotRebuilt` and the dialog. That satisfies both branches of AC4.
   - "Carry across" (rebuild from the graph and lay the cache-only sections back over it) was considered and not taken. Nothing records which sections of a hand-written entry exist only there and which are stale copies of graph facts, so the merge would have to guess.
2. **The launder bug.** This fix stops the import laundering, through the guard. It does not depend on the ledger item, and it does not fold the ledger item in (Decision 5). Recommendation: keep them separate, and fix the ledger item with self-ontology story 4 / Loom A10.20.c.
3. **An `lmdb:` pointer replaced by the file's inline JSON.**
   - Story 3's transaction deletes the pointer's tag node and writes the file's inline tag, so the graph takes the file's version as story 3 ruled.
   - After the commit, the old JSON exists only in the stored entry. An offload wrote that entry without a `derive:` stamp, so the guard **keeps** it, and the import names the node in `cacheNotRebuilt` (`kept`).
   - So the old content does not go, and the person is told. The cost is that this node's stored JSON shows the old version until someone deals with the entry by hand.
   - Replacing it instead would destroy the only remaining copy of the pre-file JSON. That needs a bypass in the guard, and no instance holds such an entry.
   - If an earlier derive pass already laundered the entry to `derive:`, it is rebuilt and the old content goes silently. That is Decision 5's residual.
4. **Nodes whose links changed but whose own content didn't.** Yes, they are rebuilt. Decision 1's step 3 adds both ends of every relationship added, removed or restored.
   - "Unchanged" for AC2 means a node in `p.unchanged` that is not in the rebuild list.
   - Story 3's `counts.changed` and `changed` list keep their own-content meaning. See owner decision 1 below.

## Decisions for the owner

1. **Should a node whose only change is a link appear in the dry run's "to change" list?** Recommended: no. Story 3's `counts.changed` and `changed` list keep meaning "own content differs". A node whose links alone changed is rebuilt and named in `cacheRebuilt`. The preview already counts the relationships it would add and remove. Moving these nodes into `changed`, with `what: ['relationships']`, would also re-aim story 3's tested counts (FU7's oracle, IM9). Either reading satisfies owner decision 1, which is about the stored JSON.
2. **What happens to an `lmdb:` entry when the file brings inline JSON?** Recommended: keep it and report it (answer 3 above), not replace it. Replacing it destroys the only copy of the pre-file JSON and needs a bypass in the guard. No instance holds such an entry.
3. **The launder bug.** Recommended: do not fold it in. Leave the ledger item open, with `import file` removed from its list (Decision 5).
4. **Stale indirect lists.** Recommended: accept them as a known limit, as for every other write, and log them under Loom A10.20.c instead of rebuilding ancestors here.

**Owner, 2026-12-16:** accepted with all four recommendations (a link-only node is not counted as "to change" and is listed as rebuilt; an `lmdb:` entry meeting inline JSON is kept and reported; the re-stamp ledger item stays separate, with "import file" removed from its list; stale lists one level up are a known limit, logged with Loom A10.20.c). The owner: "The importing step is going to be very important, so we should make sure it's bug-free for today."

## Consequences

**What this enables.**
- A newer file shows its values in the Explorer and the field read for every node it changed, with no save needed.
- An existing set that gains a made element shows it in its stored `elements`.
- The import's after-commit rebuild follows the same rule as an Explorer edit.

**What it constrains.**
- `import file` now runs one `refreshFromGraph` per listed node: one extra small read (the json tags) and one `store.get` per node compared with today. A 5,000-node first import adds 5,000 small reads. That is acceptable for a one-off owner write.
- A node kept by the guard stays stale until its entry is dealt with by hand.

**Behaviour changes others may notice.**
- `cacheOutOfDate` now also counts kept entries. It no longer counts a node with no deriver (`none`), which `deriveCopies` counted as a failure.
- A first import now also rebuilds the stored JSON of reused nodes and restored links' far ends. Before, it left them stale.

**Follow-ups.**
- **Stale indirect lists.** A superset above a changed set, and the elements of child sets below it, keep stale `indirect` lists. That is so for every write today. Record it as an OPEN.md row, or fold it into Loom A10.20.c.
- The launder ledger item stays open, with `import file` removed from it.
- OPEN.md row 139 gains a note that `import file` now refreshes with `fromGraph`.

**Firmware reinstall required?** No. No concept definition changes.

## Implementation notes

- **`src/operations/catalog/import/_file.js`.**
  - Add `rebuildList(p, keyOf, { made, changed })` (Decision 1). It is pure and exported.
  - `answerOf(doc, p, { dryRun, keyOf, change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt })` assigns the two new fields only when `!dryRun`.
- **`src/operations/catalog/import/file.js`.**
  - Step 9: `const list = F.rebuildList(p, keyOf, { made, changed });`, then `const { rebuilt, notRebuilt } = await refreshCopies(list);`, then pass `cacheRebuilt: rebuilt`, `cacheNotRebuilt: notRebuilt` and `cacheOutOfDate: notRebuilt.length` to `answerOf`.
  - Replace `deriveCopies` with `refreshCopies` (Decision 2).
  - Update the header comment's step 9, the `result` description and schema, and the step-9 inline comment, citing this ADR and story firmware-from-file #4.
  - `p` here is the plan computed inside the transaction (the reassigned `p`), which is the plan that was written.
- **`src/lib/derivers/set.js`.** Make Decision 3's two-line change, and add a header line naming this ADR.
- **`src/lib/tapestry-derive.js`.** Update `refreshFromGraph`'s doc comment: its callers now include `import file`, and `fromGraph` reaches both derivers. No logic changes.
- **`ui/src/pages/tapestries/ImportFromFile.jsx`.** Decision 4's warning. `importFile.mjs` passes the answer through and needs no change unless it reshapes `result`.
- **Docs.**
  - `docs/TAPESTRY_GRAPH_FILE.md`'s reading section: one paragraph on step 9, covering the rebuild list, the guard, and the two answer fields.
  - The catalog row for `import file`.
  - BIBLE §29 "What a write does after it commits": add `import file` and the link-touched rule in one sentence.
  - The ledger item and OPEN.md row 139 notes (Decision 5, Consequences).
- **Test harness note for Phase 3.** The import suites run over `graphFake` / `cypherEngine`, and `refreshFromGraph` reads through `neo4j-driver`.
  - Unit tests of `rebuildList` are stack-free and pure.
  - Tests of step 9's wiring can stub `tapestry-derive`'s `refreshFromGraph` in `require.cache`, as the update-node suites do, and assert which keys it was called with and how answers map to the fields.
  - The end-to-end freshness assertion (old entry in, the file's value out) belongs in a child harness like `test/helpers/refreshFromGraphChild.js`, which runs the real derivers over `cypherEngine` and an in-memory store.
  - Test-file edits are the Tester's, in Phase 3.

## Out of scope

- The general launder fix and the general derive-from-graph default (OPEN.md row 139, the ledger item, self-ontology story 4, Loom A10.20.c).
- Rebuilding transitive neighbours: ancestors' and descendants' `indirect` lists.
- Repairing an entry the guard keeps, or any "force rebuild" control.
- Showing in the dry run how many stored JSONs would be rebuilt.
- Story 3's matching, change rules, `counts.changed`, the preview, and the other round-trip findings, all as the story's Out of scope lists them.
- The temporary Explorer export and import buttons on branch `A12-temp-explorer-export-import`. They call this operation, so they get the fix for free.
