# On production, 148 of 466 list items lack the TapestryNode label, so the Explorer lists them as elements but cannot open their word pages

**Id:** 2026-12-12-production-items-lack-tapestrynode-label
**Type:** bug
**Opened:** 2026-12-12 (tapestry-explorer-read #6, its smoke test on production after TapestryProtocol/tapestry#421)
**Status:** DONE
**Done:** 2026-12-12. On the owner's yes, production ran `lifecycle migrate --migration tapestry-keys`: run `20261212T210944Z-669ccc93`, after backup `20261212T210958Z-5344d3b3`. Recorded by TapestryProtocol/tapestry#426.

**What was seen.** On 2026-12-12 at about 20:45 UTC, a Chrome session signed in on production opened the concept dog's Elements tab in the Explorer. The tab lists "Rover", linking to `/explorer/node/40f952d9-224a-4794-ba0a-48fc4ae23ab6?from=<dog>`. That word page reads "No node in this graph has this tapestryKey." (X49).

**Why.** The node holds that key and the name Rover, but its labels are only NostrEvent and ListItem. The word page's reads find a node by `MATCH (n:TapestryNode {tapestryKey: $key})` (`src/operations/catalog/graph/_word.js`, the node statement, as story 5 built it), so they answer `unknown-node`. The Elements read's list of elements does not need the label. Only its per-element lookup of sets does (`setsOf` in `list-elements.js`), so the tab lists the node and links to a page that cannot open it.

**How wide.** Read only, through production's public `POST /api/neo4j/query`, these list items lack the label:

| Instance | List items | Lacking the label |
|---|---|---|
| Production | 466 | 148 |
| Staging | 492 | 0 |

The ones sampled on production are firmware and older words, such as "JSON Schema", "Properties", "class thread initiation" and "relationship types for nostr". Staging has none, so a relabelling, or a newer import, ran there and not on production. Which one was not traced.

**Fix shape, the owner's call.** One option is a graph write on production that labels these items TapestryNode, as staging's are. That is a write on production, so it needs the owner's yes and a backup first. The other is a code change that lets the Explorer's word page open a node with a key but no TapestryNode label. That would be a product question for the Explorer's epic, since TapestryNode is what every Explorer read matches. Until either lands, an element without the label opens to X49 from the Elements tab. This is not a regression from story 6, whose read is never sent once the page read answers 404.

**Cause, traced (2026-12-12).** Production had never run `lifecycle migrate --migration tapestry-keys` (story graph-operations-foundation #3, ADR graph-operations-foundation/0003; OPERATIONS.md §17). That migration gives every node made before story 3 a key and the label.
- **Staging** ran it on 2026-11-13 (OPEN.md row `2026-11-15-tapestry-keys-exceeds-transaction-memory`).
- **Production** was left for the owner to run after the promotion (story graph-operations-foundation #9, "Production hasn't run `tapestry-keys`"), and the run never happened.
- **Since story 3**, every statement that makes or merges a node gives it the label (`keyNode`). A statement that only updates a node doesn't, such as the score writes in `src/algos` (`calculateHops.sh` sets `hops` on every NostrUser). So on production a node lacked the label unless one of the paths OPERATIONS.md §17 lists had made or merged it since then.
- **The 148 items** are all kind 39999, signed by production's own assistant, and made between 2026-04-11 and 2026-10-02. They are older firmware words and words made on the instance, such as Rover, that no install since then has imported again.

It was wider than list items. Public reads on 2026-12-12 at about 21:00 UTC found 4,482,484 of production's 4,658,780 nodes without the label:
- 2,967,342 NostrUsers;
- all 1,123,776 web-of-trust metrics cards;
- all 390,460 card sets, none of them keyed;
- 152 events: the 148 items and 4 list headers;
- 754 tags.

Those parts add up to the total. So the 4 ConceptHeader, 4 Superset, 4 Property and 4 JSONSchema nodes without the label fall within those groups. Staging's 3,884,229 nodes all carried it. `lifecycle status` agreed before the run: 176,297 labelled, 4,481,578 without a key, no rule, `tapestry-keys` not applied.

**Resolved (2026-12-12).** The migration was chosen over a code change: every Explorer read, graph search and walk matches `TapestryNode` by design (BIBLE §29), and a lookup by key without the label reads every node.

*Before the run,* read-only:
- the deployed commit was `2a5645bb3` (#421);
- 135 GB of disk was free, beside a 7.3 GB Neo4j store and 516 MB of transaction logs;
- `dbms.memory.transaction.total.max` was 3072m, and no backup had been taken before;
- production's deploy-safety status answered safe at 21:07:03 and again at 21:09:41, and no production deploy was running or queued;
- merges into main were held for the run, since deploy-safety counts firmware installs but not a migrate job.

*The run:* `docker exec -d tapestry … tapestry lifecycle migrate --migration tapestry-keys`, from 21:09:48 to 21:13:48 UTC (the run file's `startedAt` and `finishedAt`; the lock was taken at 21:09:44).
- **The backup,** 1.6 GB, held the graph offline from 21:09:58 (its `takenAt`) until about 21:11, when its manifest was written, with `stream-consumer` and `tagging-edges-realtime` paused.
- **The report:** `keysGiven` 4,481,578 and `labelsGiven` 4,482,484 in 1 pass, with 0 failed batches and 0 retries.
- **The schema:** the rule `tapestry_key` was added, and the index `tapestry_node_uuid` was already there. Both are online, and no key is shared.

*After it:*
- `lifecycle status` reads `tapestry-keys` applied: 4,658,783 nodes, all labelled, none without a key.
- The public reads find 0 of 466 list items without the label, and Rover as `NostrEvent, ListItem, TapestryNode`.
- Every supervisor program is running.
- In Chrome, signed in on production, before 21:16:19 UTC, Rover's word page opened, where it answered X49, and so does "JSON Schema"'s (`4547f03d-…`), another of the 148. Both showed Tier 1, marked Fails, because production's Tapestry LMDB holds no Tapestry JSON for them (RS5). That is a separate gap: OPEN.md row `2026-12-12-production-lmdb-holds-no-tapestry-json`.
- **After #424's deploy** recreated production's container (21:21 to 21:22 UTC), the public reads at 21:30:33 found 4,658,788 nodes, all labelled, and still 0 of 466 list items without the label. Rover's page still opened in Chrome.
- `installed-firmware-list` can now run on production. It was not run.

**Pointer:** the run's records are in the main checkout's `tmp/production-tapestry-keys/`: the counts before (`before-counts-and-plan.md`); the session's own reads, the monitor's stages and the Chrome checks (`session-reads-before.txt`); the pre-checks (`precheck.log`); the report (`after.log`); the status after (`status-after.txt`); and the public reads after (`verify-after.log`, and `verify-after-424.log` after #424's deploy). Earlier: the main checkout's `tmp/explorer-6/production/untagged-items.txt` (the two counts and a sample); story `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`, Evidence, "On production".
