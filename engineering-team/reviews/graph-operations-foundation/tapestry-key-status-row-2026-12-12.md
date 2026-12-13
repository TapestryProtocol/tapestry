# Review: doc lane — ledger row for the cache counts that read every node (2026-12-12)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12 (UTC)
**Diff:** `git diff origin/staging...HEAD`: one commit, `df76800a5`, on `docs/tapestry-key-status-row-2026-12-12`, over `e469901c6` (this checkout's `origin/staging` and the merge base). It adds one file, `ledger/2026-12-12-tapestry-key-status-reads-every-node.md` (26 lines).

**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3), non-numbered. The template's docs-mode variant: a claims table.
**Spec:** open an OPEN row for the slow `GET /api/tapestry-key/status`, which the production LMDB build record mentioned only in passing.
**Filed under:** graph-operations-foundation, whose story #7 set what the cache counts count.

## Quality gates (run by reviewer, not trusted)
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, both before this file and with it in place. L15 accepts the new row.
- [ ] `npm test`: not run, on purpose. This Mac's `tapestry` container is the owner's live agent-memory instance. The diff is one `.md` file.
- [x] **Re-timed once each, public GETs,** 23:45:44 to 23:46:13 UTC:

  | Read | staging | production |
  |---|---|---|
  | `/api/tapestry-key/status` | 200 in 13.7 s | 200 in 14.7 s |
  | `/api/tapestry-key/derive-status` | 200 in 0.54 s | 200 in 0.41 s |

  No SSH, no POST.
- [ ] *Independent checker:* not applied.

## Claims adherence

"Attested" means it rests on the session, with no file.

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 1, 3–7 | Title and header; opened from the production row and #428 | `e469901c6` is #428's merge into staging; L15 is clean | Seen |
| 9 | Slow on the instances with a trust pipeline; production 4.66M nodes, staging 3.9M | Production: 4,658,783 nodes (main checkout `tmp/production-tapestry-keys/status-after.txt`). Staging: 3,884,236 nodes at the last review's read | Seen |
| 10 | 504 after 60 s at about 21:59, then 200 in 14.4 s | Attested. nginx's `location /` sets no `proxy_read_timeout` (`docker/nginx.conf:67–73`), so the 60 s default applies | Attested, consistent |
| 11 | 23:42: staging 12.9 s, production 14.8 s | Attested; my re-timings are 13.7 s and 14.7 s | Attested, consistent |
| 13 | `readTapestryKeyCounts` runs `MATCH (n) WHERE n.uuid IS NOT NULL OR n.id IS NOT NULL`, with no label, so it reads every node | `src/api/tapestry-key/index.js:40–41`; `handleStatus` (:93–95) calls it | Seen |
| 13 | It answers 3,621 on production and 3,910 on staging | Live `status`: `total` 3,621 and 3,910 | Seen |
| 13 | "Then it reads those nodes' keys a second time and looks each one up in the store" | `:61–64` is a second query with no label, and `:66–69` calls `store.get` | Understated: Non-blocking 1 |
| 13 | `lifecycle status`'s cache part calls the same function, in the container with no nginx | `src/operations/catalog/lifecycle/status.js:311–313`, and `:151` ("as GET /api/tapestry-key/status does") | Seen |
| 15 | The card fetches the route on load and renders nothing until it answers | `ui/src/pages/Dashboard.jsx:521–537` (`useEffect` → `fetchStatus`); `:529` sets status only on success; `:591` `if (!status) return null` | Seen |
| 15 | A 504 page isn't JSON, so the card stays empty and its error line never shows | `statusRes.json()` throws (`:527`), and the catch sets `error` (`:532–533`). The error line (`:682`) is in the JSX after `:591`'s early return | Seen |
| 15 | The card can fail to appear on production; it can't be relied on for derive-all calls through the same nginx | As above; the calls go through `location /` (`Dashboard.jsx:569`) | Seen |
| 17 | Derive All shows whenever `lmdb.missing` > 0 | `Dashboard.jsx:628`: `isOwner && lmdb.missing > 0` | Seen; it also needs the owner: Non-blocking 2 |
| 17 | The missing count includes every addressed node, and tags have no deriver: 3,105 on production and 3,361 on staging, after their 12-12 builds | `index.js:61–69`; `src/lib/derivers/index.js:14–23` (no NostrEventTag); live `missing` 3,105 and 3,361 | Seen |
| 17 | derive-status counts only the nodes the derivers build | `index.js:341–356`: registered labels, keyed and addressed. **It counts `tapestryJsonUpdatedAt` stamps (`:353`), not entries in the store** | True as far as it goes: Blocking 1 |
| 17 | derive-status at 23:43: 0.9 s staging, 0.4 s production | Attested; my re-timings are 0.54 s and 0.41 s | Attested, consistent |
| 17 | The route is a public read, so any visitor's request runs the full scan | `src/middleware/routeAccess.js:489` (`PUBLIC_READ`); the card mounts for everyone (`Dashboard.jsx:742`) | Seen; it is two scans (Non-blocking 1) |
| 20 | `tapestry_node_uuid` covers `TapestryNode(uuid)`; `nostrEvent_id` covers `NostrEvent(id)` | `src/lib/tapestry-node-index.js:15` with `LABEL`/`UUID_INDEX` (`src/lib/tapestry-key-cypher.js:16`, `:18`); `setup/neo4jConstraintsAndIndexes.sh:47` | Seen |
| 21–22 | Have the card read derive-status; show Derive All only when derive-status has underived nodes | As line 17 | Blocking 1 |
| 24 | The cache part's meaning, every addressed node, is story #7's | Story 7 :13, :26–28 | Seen; story 7 :42 cuts the other way: Non-blocking 3 |
| 26 | Pointer | Each file exists; the production row's Dashboard bullet is its line 24 on `origin/staging` | Seen |

## ADR, concept-graph, house rules
- [x] No ADR, no code, no concept or firmware change. No SBA pubkey in the file.
- [x] Scope: one new ledger row. No secrets.

## Findings

### Blocking

1. **`ledger/2026-12-12-tapestry-key-status-reads-every-node.md:17`, `:21–22`: derive-status is offered as the cheap, right count for the card and for showing Derive All. It reads stamps, not the store.**
   - **What it counts.** `handleDeriveStatus` counts a node as derived when it carries `tapestryJsonUpdatedAt` (`src/api/tapestry-key/index.js:353`). It never looks in the store.
   - **What that did on 2026-12-12.** Before production's build, derive-status read every label as fully derived, from the 22 Nov stamps, while the store held nothing. That is the production row's line 34 (on `origin/staging`), and the main checkout's `tmp/production-lmdb-build/run.log:16`.
   - **So the third option would have broken the build it came from.** "Show Derive All only when derive-status has underived nodes" would have hidden the button on production that day, exactly when the store needed it. The second option has the same gap if the card reads derive-status to decide what's built.
   - **Asked change.**
     - At :17, say that derive-status counts nodes stamped `tapestryJsonUpdatedAt`, not entries in the store, and that it read 100 % on production with an empty store.
     - At :21–22, qualify both options: a stamp count can't tell an empty store from a built one. Point them at a count of store entries for the nodes the derivers build, or drop the third option.

### Non-blocking

1. **:13 and :17: "reads those nodes' keys a second time"; "the full scan".** The second query (`index.js:61–62`) also names no label, so the route reads every node twice. A fix has to change both queries. Optional: "then runs a second query, also with no label, for their keys, and looks each one up in the store".
2. **:17: "The card shows Derive All whenever `lmdb.missing` is above 0".** It also needs the owner or an admin (`Dashboard.jsx:628`, `isOwner &&`). Optional: "shows the owner Derive All whenever…".
3. **:24: story 7's meaning.** Story 7 sets the cache part to the addressed nodes (:13, :26). But its Out of scope says: "Counting `NostrUser` or tag nodes in the cache part. They never get a cached Tapestry JSON" (:42). Tag nodes carry a `uuid`, under their own uniqueness rule (`setup/neo4jConstraintsAndIndexes.sh:51`, `nostrEventTag_uuid`), so the addressed-node query counts them: 3,105 of production's 3,621. The story's intent and its query disagree on exactly the nodes that keep `missing` above 0. Optional: cite :42 beside :13. Leaving tags out would then follow story 7's stated intent, rather than being something "the owner decides otherwise".

### Harness friction
1. None.

## Verdict
**CHANGES_REQUESTED**

One blocking finding. The row offers derive-status as the count to drive the card and Derive All. But derive-status reads stamps, not the store, and on the day this row comes from, it read 100 % against an empty store.

The rest holds against the code and fresh timings:
- the label-free scan;
- the shared function with `lifecycle status`;
- the card's empty render on a 504, with its error line hidden;
- the indexes named;
- the public route.

## Fix check (b1e920a43)

**Scope:** `git show b1e920a43` only, +8 −6 on the ledger row. `git diff --check` is clean, and harness-lint gives `clean (0 violations)` with this section in place. I re-derived each changed sentence as a new claim, my own wording included. There were no new live reads: the code, the repo and this review's earlier timings settled each one.

| Finding | The fix | Checked against | Result |
|---|---|---|---|
| **B1** | A new paragraph (:19): derive-status counts nodes stamped `tapestryJsonUpdatedAt`, never looks in the store, and read every label as fully derived while production's store was empty. The options (:22–24) no longer use it: the second counts store entries for the seven labels, and the third shows an error when the count fails | `index.js:341–356` (`:353`). The production row on `origin/staging`, "*Before the run,*" (:29), line 34. 0.9 s and 0.4 s are attested; I re-timed 0.54 s and 0.41 s | **Resolved** |
| **N1** | :13: "a second query, with the same filter and also no label, reads every node again"; "A fix has to change both queries"; :17 "runs both full scans"; :22 "start both queries" | `index.js:40–41`, `:61–64` | **Resolved,** with one slip, below |
| **N2** | :17: "For the owner or an admin … (`isOwner && lmdb.missing > 0`)" | `Dashboard.jsx:519` (owner or admin), `:628` | **Resolved** |
| **N3** | :17 cites story 7's Out of scope (tag nodes shouldn't be counted) beside its definition; :23 "as story #7's Out of scope already intends"; :26 makes leaving tags out the owner's call, since it changes what `lifecycle status` reports | Story 7 :13, :42. Tags are 3,105 of 3,621 (main checkout `tmp/production-tapestry-keys/before-counts-and-plan.md:22`). `lifecycle status` reads the same function (`status.js:311–320`) | **Resolved** |

**One slip, non-blocking.** :13 says the second query has "the same filter". It has the same *address* filter, plus `n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'` (`index.js:63`). That doesn't change the point, since it still names no label and so still reads every node. Optional: "the same address filter".

**Verdict:** **PASS.** No blocking finding is open.

## Fix check (bdb82fc10)

`git show bdb82fc10`: one line of the ledger row (:13). A word diff shows the change adds only "address" and "plus a key condition". The sentence now reads "a second query, with the same address filter plus a key condition and also no label". That matches `src/api/tapestry-key/index.js:61–64`: the address filter at `:62`, and `n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'` at `:63`, with no label. `git diff --check` is clean, and harness-lint gives `clean (0 violations)` with this section in place.

**Verdict:** **PASS.** No finding is open.
