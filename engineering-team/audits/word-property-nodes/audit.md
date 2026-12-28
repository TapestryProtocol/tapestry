# Build Audit: Give *word* its property nodes

**Book:** `engineering-team/audits/word-property-nodes/book.md`
**Date:** 2026-12-22
**Branch / commit range:**
- **Code:** TapestryProtocol/tapestry#594, merged into `staging` as `512e7a4ad` on 2026-12-22 at 19:24 UTC. 25 files, 2,134 lines added, 102 removed.
- **Records:** branch `docs/word-property-nodes-2`, documents only: stories 2 and 3, their reviews, and this close.

**Provenance:** Acceptance-frame, confirmed by the owner at story 1's Planning gate.
**Confidence:** high. The owner answered every gate, and every frame bullet was read on each instance after its write. The tab itself wasn't opened in a browser (§ 5).

> The as-built record. It proposes nothing; `prd-seed.md` does that.

## 1. What shipped

- **The property operations work on *word*.** `add-property`, `update-property`, `remove-property`, `set-schema`, `enumerate` and `unenumerate` accept it, though its JSON Schema has `graphContext` beside its own section. A write that would change anything outside that section is refused, `graph-context-kept`. *Story 1.*
- **Every property write leaves the Tapestry LMDB in line,** on any concept. After the commit, each node the write touched is derived again from the graph. `cacheNotRebuilt` names each one still behind, and why. *Story 1.*
- ***word* is in order on david.tapestry.ninja.** It has its six property nodes and `definitions`. *Story 2.*
- ***word* is in order on staging,** and its list of allowed `wordTypes` is gone. *Story 3.*
- **So the Node reduction tab no longer holds words back because of *word*** on either instance. "Holland Lop, from 81b2ba84" and "wot.grapevine.network" can be reduced.

## 2. Epics & stories rolled up

### Epic: `word-property-nodes`

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 property-operations-accept-word | The code | Done | `reviews/word-property-nodes/1-property-operations-accept-word.md`: round 1 asked for changes, rounds 2 and 3 passed |
| #2 fix-word-on-david-tapestry-ninja | Backup and write there | Done | `reviews/word-property-nodes/2-fix-word-on-david-tapestry-ninja.md` |
| #3 fix-word-on-staging | Backup and write there | Done | `reviews/word-property-nodes/3-fix-word-on-staging.md` |

## 3. As-built inventory

- **User-facing:** no new operation, route or page. The six operations above gain the refusal `graph-context-kept` and the answer field `cacheNotRebuilt`. `cacheOutOfDate` now means that a node the write touched is still behind.
- **Code:** `src/operations/catalog/graph/_properties.js`, `_refresh.js`, `_schemas.js`, `_fields.js`, the six operations, `describe-concept.js`, `src/operations/catalog/import/file.js` and `src/lib/tapestry-derive.js`. `graph describe-concept` and `import file` share the changed parts.
- **Docs:** BIBLE §29 and `docs/GRAPH_OPERATIONS_CATALOG.md`.
- **Tests:** two new suites, `word-property-operations` (25) and `property-refresh-after-write` (38).
- **Domain:** *word* (`39998:<SBA>:word`) on two instances. Backup and change entry ids are in the book. No firmware file changed, and no reinstall is needed.
- **Data & contracts:** no event kind or stored shape changes.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Fix *word* on the two instances | Also: every property write, on any concept, now updates the Tapestry LMDB | constraint-discovered | The tab reads only the Tapestry LMDB, so without this a fixed *word* would still have read as broken (ADR 0001 Decision 5) | Pages show a property change at once | Other graph writes: § 6 |
| 2 | ADR 0001 Decision 5's list of nodes to refresh | A longer list | constraint-discovered | Review round 1 found two cases the list left behind (Amendment 1) | None left but the known limits | — |
| 3 | The frame is silent on the `wordTypes` list | Taken out on staging | added-beyond-scope | The owner: "Drop the list" (story 3) | "Rover" fits *word*. No JSON Schema check catches a misspelled word type there now | Ledger row `2026-12-22-corrected-word-not-in-firmware` |
| 4 | One story for both instances | Two stories, 2 and 3 | interpretation | Each instance needed its own yes | — | — |
| 5 | The change on staging made like the one on david.tapestry.ninja | Made over SSH as the instance's own local caller, since Zeus has no sign-in there | interpretation | Story 3, approved by the owner | The change entry names no person | — |

**A correction.** Stories 1 to 3 and the epic call staging's `wordTypes` list "old". It isn't a leftover: a full firmware install writes it on purpose. It does go stale with the first concept made afterwards, and the graph writes ignore it (ADR `graph-operations-first-slice/0104` Decision 20).

**Undocumented work:** none. Every file in the diff traces to story 1, ADR 0001 or its Amendment 1.

## 5. Quality state at close

- **Test gate:** `npm test` was not run on this Mac, by rule: it writes to the live agent-memory instance (row `2026-11-14-harness-points-tests-at-agent-memory`). CI ran it in full on #594 (run 51144011782, on `3fa78ec8d`), and every part passed.
- **Close gate:** scoped, not the full gate, over the closed tree on this Mac. The 52 top-level suites that name the ledger, the audits, the epics or the harness scripts pass, and so do the book's two suites (25 and 38 tests). They ran outside the gate runner, so there is no `gate:status` line. `safe-to-merge-check` first failed because the local safety wrapper replaces `curl`; with the real one it passes 17 of 17. `harness-lint` is clean.
- **Real Neo4j:** story 1 ran on a scratch stack in both instances' states before the merge (its review, round 2).
- **Staging's smoke test** after #594 passed.
- **Not seen:** the Node reduction tab in a browser after the writes. Its own operation gave the verdicts.
- **Epic close-out:** the epic is Done. Its folders stay outside `done/`, since the headers of its suites cite them (§ 7 F3).
- **Known limits:** ADR 0001, Consequences and Amendment 1 item 6. All are rare, and the next write or `set-schema` puts most of them right.
- **Production** has neither the code nor the fix.

## 6. Carry-forward register

- [ ] Take the corrected *word* into firmware, and fix production and the other instances: row `2026-12-22-corrected-word-not-in-firmware`.
- [x] Promote #594 to `main`, at the owner's word. *(On `main` since 2026-12-23, through #607.)*
- [x] Creating Atoms (`node-reduction-verdict`, story 2) has the property nodes for *word* it was waiting for. The owner starts it himself. *(Done: story 2 shipped on 2026-12-23, and that book closed on 2026-12-26.)*
- [ ] Other graph writes still leave the Tapestry LMDB behind, such as `move-element` and `remove-from-concept` (story 1, Out of scope).
- [ ] *graph* and *dog* have a second section, `word`, in their JSON Schemas, so the property operations refuse them. They hold back only their own words, "Rover" among them (story 1, Out of scope).
- [ ] *word*'s own JSON Schema node still can't be reduced: 7 of 23 rows on david.tapestry.ninja, 5 of 23 on staging.

## 7. Process findings (harness)

`scripts/harness-stats.sh` at retro time: 534 reviews parsed, a 1% final kick-back rate, 4 stories with more than one review file. This book had one kick-back, at story 1's first review. No review logged any harness friction.

| # | Finding | Source | Terminal state |
|---|---|---|---|
| F1 | The ADR's list of nodes to refresh was short, and the tests were written from that list, so they passed. A reviewer working from the graph, not the list, found both gaps | Story 1's review, round 1 | Declined: the review caught it before the merge, which is its job |
| F2 | #594 was merged from outside the session, with this Mac's GitHub login, while the session's safe-to-merge check still waited for another deploy. The check can't hold a merge made elsewhere. No harm: the check found nothing running two minutes later | This session, 2026-12-22 | Declined: `staging` has no merge rule by design (OPERATIONS § 4), and its deploys queue instead of cancelling each other |
| F3 | The epic's folders can't move to `done/` while suites cite them | This close, § 5 | Recurrence note on OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths` (meta) |
| F4 | Stories 2 and 3 changed an instance and no code. The session that made each write also reviewed it, from before and after reads | Stories 2 and 3's reviews | Declined: the owner approved each change from a dry run, and the checks are repeatable reads |
