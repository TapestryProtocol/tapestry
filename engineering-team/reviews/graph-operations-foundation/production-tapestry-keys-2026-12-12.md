# Review: doc lane — production's `tapestry-keys` run, recorded (2026-12-12)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12 (UTC)
**Diff:** `git diff origin/staging...HEAD`, one commit, `1fba73886`, on `docs/production-tapestry-keys-2026-12-12`, over `f20db6b44` (this checkout's `origin/staging`, and the merge base). Three files, +59 −3:
- `ledger/2026-12-12-production-items-lack-tapestrynode-label.md` closes, gaining "Cause, traced" and "Resolved" (lines 7, 24–60);
- `ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md` is new (19 lines);
- `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md` gains one Evidence bullet (line 161).

**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3). A non-numbered review, with no story or test plan of its own. This file is the lane's record. It uses the template's docs-mode variant: a claims table in place of acceptance criteria.
**Spec:** record production's `tapestry lifecycle migrate --migration tapestry-keys` run of 2026-12-12, taken on the owner's yes. Close the ledger row it resolves, open a row for the gap it exposed, and note it in story 6's Evidence.
**Filed under:** graph-operations-foundation, the epic whose story #3 built the migration and whose story #9 left production's run to the owner.

## Quality gates (run by reviewer, not trusted)

- [x] `git diff --check origin/staging...HEAD`: no output, exit 0. All three changed files are `.md`.
- [x] `bash scripts/harness-lint.sh` before this file was written: last line `harness-lint: clean (0 violations)`. L15 accepts both ledger files: the new id has six slug words and 49 characters, and its `**Id:**` repeats it. With this file in place: the same last line. The one new line is an `INFO non-numbered-review` line about this file, which L4 prints for every non-numbered review.
- [ ] `npm test`: **not run, on purpose.** The `tapestry` container on this Mac is the owner's live agent-memory instance, and suites write to it; the brief rules it out. The diff changes no code, so no gate run exists for it to quote with `npm run gate:status`. CI's `stack-free` job runs `npm test` on the pull request.
- [x] **Evidence read:** the five run records in the main checkout's `tmp/production-tapestry-keys/` (`before-counts-and-plan.md`, `precheck.log`, `after.log`, `status-after.txt`, `verify-after.log`) and `tmp/explorer-6/production/untagged-items.txt`.
- [x] **Re-checked live, read-only:** 15 bounded reads through production's and staging's public `POST /api/neo4j/query` (`tmp/production-tapestry-keys/q.mjs`), all count-store counts or scans of labels of 516 nodes or fewer. Also `GET /api/assistant/pubkey` on production, to read its SBA pubkey at runtime; it is not written here. No SSH, and no write to any instance.
- [x] **GitHub and git, read-only:** `gh run list --branch main` (Deploy to Tapestry runs) and `git log origin/main --first-parent` after `git fetch origin main`.
- [ ] *Independent checker (5-review.md, optional):* not applied.
- [ ] _Lint, typecheck, build: not configured._

## Claims adherence

"Seen" means I read it in the evidence or confirmed it with a command; "Attested" means it rests on the session that ran the migration, with no record I could check.

### `ledger/2026-12-12-production-items-lack-tapestrynode-label.md`

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 7 | Run `20261212T210944Z-669ccc93`, backup `20261212T210958Z-5344d3b3` | `after.log` run record; `status-after.txt` `lastRun` and `backup.last` | Seen |
| 24 | Production had never run `tapestry-keys` | `precheck.log`: `applied: false`, `lastRun: null`, note "No migration has run yet" | Seen |
| 24 | Story #3, ADR 0003, OPERATIONS §17 | Files exist; OPERATIONS.md:1257's heading names both | Seen |
| 24 | It gives nodes made before story 3 a key and the label | OPERATIONS.md:1259 ("Nodes made before it ship get theirs from a migration") | Seen |
| 25 | Staging ran it on 2026-11-13 | `ledger/2026-11-15-tapestry-keys-exceeds-transaction-memory.md:13` | Seen |
| 26 | Story 9 left production's run to the owner | story 9 :27, :33, :72 | Seen |
| 27 | "every path that makes **or touches** a node gives it the label (`keyNode`)", so "only nodes untouched since then lacked it" | OPERATIONS.md:1259, BIBLE.md:2089 and guard G4 all say *makes*. `calculateHops.sh:43`, `personalizedPageRank.sh` (CYPHER4) and `updateNeo4j.js:167` touch cards with MATCH…SET and no `keyNode` | **Wrong: Blocking 1** |
| 28 | The 148 are kind 39999, by production's assistant, made 2026-04-11 to 2026-10-02 | Only as prose in `before-counts-and-plan.md`; can't be re-read now that all are labelled. Today all 466 items are kind 39999: 463 by production's SBA and 3 by another key; the earliest is 2026-04-11 (Rover 1775876889, JSON Schema 1775876886) | Attested, consistent: Non-blocking 1 |
| 30–35 | 4,482,484 of 4,658,780 unlabelled: 2,967,342 + 1,123,776 + 390,460 + 152 + 754 | `before-counts-and-plan.md` table; the sum is exactly 4,482,484. Corroborated on its own by the report: `labelsGiven` 4,482,484 and `keysGiven` 4,481,578 = 2,967,342 + 1,123,776 + 390,460. Live today: cards 1,123,776, card sets 390,460, tags 3,105 | Seen |
| 32–33 | "all" cards; card sets "none of them keyed" | The card count came by subtraction (before table). It matches today's count-store count and the `keysGiven` arithmetic | Seen (corroborated) |
| 37 | The four headers' concepts account for the 4 ConceptHeader, Superset, Property and JSONSchema nodes without the label | "4 each" is in the before table. Live: every ConceptHeader is a ListHeader (45/45), and every Superset (48), Property (45) and JSONSchema (45) is a ListItem, so they sit inside the 4 headers and the 148 items. That they are *the same four concepts* has no record | Partly attested: Non-blocking 1 |
| 37 | Staging's 3,884,229 nodes all carried the label | The before file. Live now: 3,884,236 nodes, 3,884,236 `TapestryNode` | Seen |
| 37 | Status before: 176,297 labelled, 4,481,578 without a key, no rule, not applied | `precheck.log` | Seen |
| 39 | Explorer reads match `TapestryNode` by design; a lookup by key without the label reads every node | BIBLE.md:2089 (rule and index on `TapestryNode`); `_migrations.js:472`; `_word.js:65` | Seen |
| 42–44 | `2a5645bb3` (#421); 135 GB free; 7.3 GB store; 516 MB transaction logs; 3072m; no backup before | `precheck.log` | Seen |
| 45 | Safe-to-merge answered safe; no production deploy running | No safe-to-merge output in the records. `gh run list`: no Deploy to Tapestry run between 20:38:49 and 21:21:08 UTC | Deploy part seen; safe-to-merge attested: Non-blocking 1 |
| 46 | Merges into main held for the run | `git log origin/main --first-parent`: no merge between 20:37:07 (#421) and 21:21:04 (#424) | Consistent (the hold itself is attested) |
| 48 | `docker exec -d …`, 21:09:44 to 21:13:48 | The command line isn't recorded. Run record: `startedAt` 21:09:48.145Z, `finishedAt` 21:13:48.026Z; 21:09:44 is the run id's stamp | Non-blocking 1, 2 |
| 49 | Backup 1.6 GB; graph offline about 21:10 to 21:11:46; two programs paused | `du` 1.6G; dump file 21:10, manifest 21:11; OPERATIONS.md:1214 says the backup pauses `stream-consumer` and `tagging-edges-realtime`. The time 21:11:46 has no record | Mostly seen; 21:11:46 attested: Non-blocking 1 |
| 50–51 | `keysGiven`, `labelsGiven`, 1 pass, 0 failed, 0 retries; rule added, index already there, both online, no shared key | `after.log` report and note | Seen |
| 54 | Status after: applied, 4,658,783, all labelled, none without a key | `status-after.txt` | Seen |
| 55 | 0 of 466 items unlabelled; Rover's labels | `verify-after.log` | Seen |
| 56 | Every supervisor program running | `after.log`: 8 of 8 RUNNING | Seen |
| 57 | In Chrome, Rover's and JSON Schema's pages open at Tier 1, Fails, RS5 | Attested (session). JSON Schema `4547f03d` is in the 148's sample (`untagged-items.txt`). Both nodes carry `tapestryJsonUpdatedAt` 1795327885 = 2026-11-22 06:11:25 UTC, which fits RS5's "22 Nov 2026". `explorerWords.js:131` is RS5's text | Attested, consistent |
| 58 | `installed-firmware-list` can run now; not run | `status-after.txt` note; `applied: false`, `lastRun: null` | Seen |
| 60 | Pointer to the records | Every file exists in the main checkout | Seen |

### `ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md`

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 1 | Every word the Explorer opens there fails with RS5 | RS4 is the text for no build date (`explorerWords.js:130`). Live: all 516 NostrEvents, 466 ListItems and 50 ListHeaders carry `tapestryJsonUpdatedAt`, so RS5 is the text each would show | Seen |
| 3–7 | Header fields | Template and OPEN.md § "How to use this ledger"; L15 clean | Seen |
| 9 | Rover's and JSON Schema's pages show RS5's text; story 6 saw the same for dog's header | Attested (Chrome); story 6 :159 | Attested; story part seen |
| 11 | Cache part after: 3,621 nodes, all keyed, 0 cached, 3,621 not cached | `status-after.txt`. `precheck.log` shows the same before the run | Seen |
| 11 | "So the store holds no Tapestry JSON at all" | The cache part reads only nodes with a uuid or id (`src/api/tapestry-key/index.js:38–87`): 3,621 = 516 NostrEvents + 3,105 NostrEventTags. It shows no entry for any of them, not that the store is empty | Over-reads: Non-blocking 3 |
| 11 | Rover's `tapestryJsonUpdatedAt` is 2026-11-22 06:11 UTC, so a build stamped it then | `verify-after.log` 1795327885 → 06:11:25Z; BIBLE.md:2089: the stamp is written whenever the entry is | Seen |
| 11 | Staging's store holds Tapestry JSON: Rover's fields at TL1 from dog | story 6 :138 | Seen |
| 13 | **"Not traced"** why the 22 Nov entries are missing | OPERATIONS.md:1210, BIBLE.md:2087 and story tapestry-lmdb-protocol #5 :16, :67–:85 record it. Production's deploys of 2026-12-02 (run 46811267504) and 2026-12-06 (run 47713821471) fall between the build and #5's read on 2026-12-08 | **Answered in the repo: Blocking 2** |
| 13 | The 2026-12-12 backup holds the store as it was before the run | `after.log`: `tapestry-lmdb/` is in the backup. `precheck.log` shows 0 of 3,621 cached before the run, so the backup can't bring the 22 Nov entries back | True, but leaves a false hope: Blocking 2 |
| 16 | Rebuild through the Dashboard, a derive-all, or install Pass 3 | RL1 (Dashboard); `openapi.yaml:5446` `/api/tapestry-key/derive-all/{label}`; `install.js:1302` Pass 3 derives | Seen |
| 17 | Find where the entries went "so a deploy doesn't empty the store again"; "the loss … still needs explaining" | The store is on the volume now: `precheck.log` "LMDB opened at /var/lib/brainstorm/tapestry-lmdb"; OPERATIONS.md:1210 | **Already met: Blocking 2** |
| 17 | Under BIBLE §30, a value only the LMDB holds is part of the self | BIBLE.md:2207, :2223 (§30, as ADR tapestry-lmdb-protocol/0001 amended it) | Seen |

### `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 161 | Production ran the migration, which it had never run; every node carries the label | as rows 24 and 54 above | Seen |
| 161 | Rover opens at Tier 1, Fails, because the LMDB holds no Tapestry JSON (RS5) | Attested (Chrome); consistent with the store reads | Attested |
| 161 | "The row above records the run and is closed" | It is the OPEN.md row that :160 names; it is closed | Seen; citation form: Non-blocking 5 |

## ADR adherence
- [x] No ADR governs this record. Its statements about the migration agree with ADR graph-operations-foundation/0003 as OPERATIONS §17 restates it, except Blocking 1.
- [x] No code, no dependencies.

## Concept-graph integrity
- [x] No concept, handle or firmware change. The record says plainly that `installed-firmware-list` was not run.
- [x] The SBA pubkey isn't written in any changed file. The run's own record holds a prefix of it, read at runtime, and that record isn't committed.

## Things tests can't catch
- [x] No secrets. Node keys, run ids and backup ids are not secret, and production's read API is public.
- [x] Scope: three files, all about the run. Nothing unrelated.
- [x] Write discipline: the run was a write on production, taken on the owner's yes, with a backup first. This record writes to no instance.

## House rules check
- [x] Concept Graph API authority: not touched.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **`ledger/2026-12-12-production-items-lack-tapestrynode-label.md:27`**: "every path that makes or touches a node gives it the label (`keyNode`). So on production only nodes untouched since then lacked it."
   - **Why it's wrong.** `keyNode` goes in the statement that *makes* a node, a CREATE or a MERGE. That is OPERATIONS.md:1259 ("every path that makes a node … gives it both in the statement that makes it"), BIBLE.md:2089 ("Every node gets both when it is made") and guard G4 in `test/operations/lifecycle/tapestry-key-paths.test.js`. A statement that updates a node it only matched adds no label.
   - **The counterexamples are the cards' own updates:**
     - `src/algos/customers/calculateHops.sh:43` sets `hops` on every card of a customer;
     - `src/algos/customers/personalizedPageRank.sh` (CYPHER4) sets `personalizedPageRank`;
     - `src/algos/customers/personalizedGrapeRank/updateNeo4j.js:167` sets `influence`, `average`, `confidence` and `input`.

     None of the three carries `keyNode`. So a card a customer's run touched since story 3 stayed unlabelled. The cards are the 1,123,776 nodes the row counts at line 32, so "untouched" can't be inferred from "unlabelled".
   - **Asked change.** Say "every statement that makes or merges a node gives it the label (`keyNode`); one that only updates a node doesn't". Replace "only nodes untouched since then" with "only nodes that no such statement had made or merged since then".

2. **`ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md:13` and `:17`**: "Not traced: why the entries stamped on 22 Nov are missing", and the fix shape "find where the 22 Nov entries went, so a deploy doesn't empty the store again … the loss of the store still needs explaining".
   - **The repo already records the cause and its fix:**
     - OPERATIONS.md:1210: the store "used to be at `/root/.tapestry/lmdb`, which no volume held, so a recreate lost it";
     - BIBLE.md:2087 says the same;
     - story tapestry-lmdb-protocol #5, line 16: on 2026-12-08 "no keyed node has an entry in the store on staging, production, david.tapestry.ninja or avi.tapestry.ninja";
     - the same story's Evidence (lines 67–85): it moved the store onto the `tapestry-data` volume, and reached production through #277 on 2026-12-09.
   - **What else fits.** Production deployed, and so recreated its container, at least twice between the 22 Nov build and that read: 2026-12-02 (run 46811267504) and 2026-12-06 (run 47713821471). The run's own `precheck.log` shows `[tapestry-store] LMDB opened at /var/lib/brainstorm/tapestry-lmdb`, the volume path, so a deploy no longer empties the store. It also shows 0 of 3,621 cached *before* the run, so neither the run nor #424's deploy at 21:21 emptied it.
   - **Why it matters.** As written, the row asks the owner to investigate before rebuilding, against a risk the repo shows closed. Its mention of the 2026-12-12 backup also reads as if the backup might hold the missing entries.
   - **Asked change.** At :13, replace "Not traced" with the cause the repo records, cited to OPERATIONS §16, BIBLE §29 "Where it lives" and story tapestry-lmdb-protocol #5. No single recreate needs to be named. Add that `precheck.log` read 0 cached before the run, so the 2026-12-12 backup holds no entry for those nodes. At :17, drop the "find where … again" step, or restate it as already met since #277, citing the volume path in `precheck.log`. Drop "still needs explaining".

### Non-blocking

1. **Some claims have no record in `tmp/production-tapestry-keys/`, though the Pointer (:60) says the pre-checks are there.**
   - **No record:**
     - the safe-to-merge answer (:45);
     - the 148 items' kind, author and date range (:28), which appear only as prose in `before-counts-and-plan.md`;
     - "the four headers' concepts" (:37);
     - "21:11:46" (:49);
     - the `docker exec -d` command line (:48).
   - **What I could check fits:** no production deploy ran and no main merge landed in the window. All 466 items are kind 39999, 463 of them by production's SBA. The headers, Supersets, Properties and JSON Schemas sit inside the 4 headers and the 148 items as claimed.
   - **Optional:** add the outputs to the records, or mark these lines as seen in the session and not recorded.
2. **`…-label.md:48`**: "from 21:09:44". The run record's `startedAt` is 21:09:48.145Z; 21:09:44 is the run id's stamp. Optional: use 21:09:48, or say the run was minted at 21:09:44.
3. **`…-tapestry-json.md:11`**: "So the store holds no Tapestry JSON at all." The cache part reads only the 3,621 nodes with a uuid or id (516 events and 3,105 tags; `src/api/tapestry-key/index.js:38–87`), and it reads no other key. Optional: "holds no Tapestry JSON for any of the 3,621 nodes with an address, every event among them". The title holds either way: every event carries a build date, so each shows RS5.
4. **When the post-run checks ran isn't said.**
   - #424 merged into main at 21:21:04 UTC and deployed to production from 21:21:08 to 21:22:47 (run 49027763998, `2f8655749`). It changed `ui/src/pages/explorer/*`, `ValidationNodes.jsx` among them.
   - The record doesn't say whether the Chrome checks (:57) and the after-reads came before or after that deploy, or that the hold on merges ended with it.
   - Optional: one line naming the commit the Chrome check saw.
5. **Citation form.** `…-label.md:25` cites "ledger row `2026-11-15-…`". Story 6 :161 says "The row above". OPEN.md:22 asks for "OPEN.md row `<id>`". Story 9 uses the same "ledger row" form, so there is precedent. Optional: use the id form in both.
6. **`…-label.md:7`**: the Done field names no PR ("Recorded by the PR that closes this row"), where the template asks for the date and the PR. Earlier rows have used "PR to follow". Optional: add the number once the PR is open, or the branch now.

### Harness friction
1. None.

## Verdict
**CHANGES_REQUESTED**

Two blocking findings, both of fact.
- **Blocking 1:** a claim about which code paths label nodes is false as written. The code, OPERATIONS §17 and BIBLE §29 say otherwise.
- **Blocking 2:** the new row calls the empty store "not traced", and asks for an investigation the repo has already answered (OPERATIONS §16, BIBLE §29, story tapestry-lmdb-protocol #5).

The rest of the record holds. I re-derived every number from the run's records and from fresh public reads. The run itself was done as OPERATIONS §17 describes: owner's yes, backup first, report clean, schema online, every node labelled.

---

## Round 2 (2026-12-12)

**Diff:** `git diff 7861bce30 75bd6cb2c`. Two commits answer round 1: `bc01a3872` (the answers) and `75bd6cb2c` (the Done field names #426). They touch the same three files, +22 −18, and not this review. The branch is open as TapestryProtocol/tapestry#426 into staging, head `75bd6cb2c`.
**New evidence:** `session-reads-before.txt` and `verify-after-424.log`, both in the main checkout's `tmp/production-tapestry-keys/`.

### Quality gates (round 2)
- [x] `git diff --check origin/staging...HEAD`: no output, exit 0.
- [x] `bash scripts/harness-lint.sh` at `75bd6cb2c`: `harness-lint: clean (0 violations)`.
- [ ] `npm test`: not run, for the same reason as round 1. The diff is still three `.md` files.
- [x] I re-derived each changed sentence as a new claim, my own round-1 wording included (reviewer.md, "How to act" 10). I made no new reads of production: the code, the repo's records and the two new files settled each claim.

### Each round-1 finding, checked again

| Finding | The fix | Checked against | Result |
|---|---|---|---|
| **B1** (`…-label.md:27`) | "every statement that makes or merges a node gives it the label (`keyNode`). A statement that only updates a node, such as the trust pipeline's score writes, doesn't. So on production a node lacked the label unless an import or loader had made or merged it since then." | The rule now matches OPERATIONS.md:1259, BIBLE.md:2089 and guard G4. The example and the closing sentence are less exact: see Non-blocking R2-1 | **Resolved.** The false rule is gone |
| **B2** (`…-tapestry-json.md`) | Cause traced: no volume until #277, on the volume since; the 12-12 backup holds the empty store; the row asks only for the owner's build | OPERATIONS.md:1210; BIBLE.md:2087; story tapestry-lmdb-protocol #5 :14, :16 and :83 ("3,621 keyed nodes and an empty store"; #277 merged 2026-12-09 05:34:45 UTC); `precheck.log` has the volume path and 0 of 3,621 cached before the run; BIBLE.md:2173, the whole store rebuildable today | **Resolved.** One wording point: R2-3 |
| **N1** | `session-reads-before.txt`; the Pointer names each file; the "four headers' concepts" sentence becomes arithmetic | The 148: one row, production's SBA (equal to the runtime `/api/assistant/pubkey`), kind 39999, 1775876885 to 1790948980 = 2026-04-11 03:08 to 2026-10-02 13:49 UTC. Deploy-safety safe at 21:07:03 and 21:09:41; `gh run list` at 21:08; the `docker exec -d` line; the monitor's stages; the Chrome checks. "So the 4 … fall within those groups" follows from the five parts summing to the total, and fits my round-1 reads (ConceptHeader ⊂ ListHeader; Superset, Property, JSONSchema ⊂ ListItem) | **Resolved.** The Chrome lines are now recorded, still on the session's word |
| N1 (deploy-safety) | "counts firmware installs but not a migrate job" | `src/api/deploy-safety/index.js`, sources 1–4 and :104 ("migration isn't an install") | Seen |
| **N2** | 21:09:48 to 21:13:48, and "the lock was taken at 21:09:44" | `acquireLock` mints the run id when it takes the lock (`_store.js:301`), and the id's stamp is 21:09:44; `startedAt` and `finishedAt` are in the run file | **Resolved** |
| **N3** | The cache part counts the nodes with an address: 516 events and 3,105 tags, every node the derivers build among them | `src/api/tapestry-key/index.js:38–87`; 516 + 3,105 = 3,621; `precheck.log` and `status-after.txt` agree before and after the run | **Resolved** |
| **N4** | Chrome before 21:16:19; a re-check after #424's deploy | `session-reads-before.txt`. `verify-after-424.log`, checked at 21:30:33Z: 4,658,788 nodes, 4,658,788 labelled, 0 of 466 items unlabelled, Rover labelled. #424's deploy ran from 21:21:08 to 21:22:47 (`gh`) | **Resolved** |
| **N5** | "OPEN.md row `<id>`" at `…-label.md:25` and story 6 :161 | OPEN.md:22 | **Resolved** |
| **N6** | "Recorded by TapestryProtocol/tapestry#426." | `gh pr view 426`: OPEN, head `75bd6cb2c` | **Resolved** |

### New claims in the fix, checked
- **`…-tapestry-json.md:1`, the new title** ("show no fields from it"). D61 (story 6 :24, :79) says that with no Tapestry JSON, Name and Description read "Not set". Seen.
- **`…-tapestry-json.md:9`, staging's Rover at TL1.** Moved from "How wide". Story 6 :138. Seen.
- **`…-label.md:58`, after #424's deploy.** As N4 above. Seen.

### Findings (round 2)

#### Blocking
None.

#### Non-blocking
1. **R2-1. `ledger/2026-12-12-production-items-lack-tapestrynode-label.md:27`: the example and the closing sentence are looser than the rule they follow.**
   - **The example.** "Such as the trust pipeline's score writes": the docs use "trust pipeline" only at OPERATIONS.md:1259, for the stream, batch and reconciliation loaders, which *do* label. `src/pipeline` holds no score write. The update-only writes are in `src/algos`:
     - `calculateHops.sh:16`, which sets `hops` on every NostrUser;
     - `customers/calculateHops.sh:43`;
     - `customers/personalizedPageRank.sh` (CYPHER4);
     - `customers/personalizedGrapeRank/updateNeo4j.js:167`.
   - **The closing sentence.** "Unless an import or loader had made or merged it" is narrower than the rule just before it. OPERATIONS.md:1259 also lists the signing routes, add-subset, the brain write, the tagging-edges pass and the metrics cards.
   - **Optional:** "such as the web-of-trust score writes in `src/algos`", and "unless a statement that makes or merges had made or merged it since then".
2. **R2-2. `…-label.md:49`: "held the graph offline from about 21:10 to 21:11:46".**
   - `takeBackup` (`_jobs.js:247–260`) stops Neo4j at the backup's `takenAt`, 21:09:58.634. It starts Neo4j again before its second count and before writing the manifest, which `after.log` dates 21:11.
   - 21:11:46 is the monitor's first 45-second poll to see `stage=planning`. That is an upper bound on the backup stage, not the moment the graph came back.
   - Optional: "offline from 21:09:58 (the backup's `takenAt`); the backup stage had ended by 21:11:46". The manifest's `offlineMs` would give the exact window.
3. **R2-3. `ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md:17`: "the control panel opened the store at `/var/lib/brainstorm/tapestry-lmdb`".**
   - The `precheck.log` line that shows it, `[tapestry-store] LMDB opened at …`, comes from the `tapestry lifecycle status` command run in the container, not from the control panel. Both resolve the same `storePath()` there, so the conclusion stands.
   - Optional: "the `tapestry` command in the container opened the store at …".

#### Harness friction
1. None.

### Verdict (round 2)
**PASS**

Both blocking findings are resolved, and so are all six non-blocking ones. The three points above are wording, and none changes what the record concludes. This doc lane has no story of its own to mark Done; story 6, whose Evidence gains a bullet, is already Done.

### Check of 94445823b (2026-12-12)
All three wording points are taken, and each new phrase holds against its source:
- **R2-1.** `src/algos/calculateHops.sh:16` sets `hops` on every NostrUser, with no `keyNode`. "The paths OPERATIONS.md §17 lists" is the list at OPERATIONS.md:1259.
- **R2-2.** `takenAt` 21:09:58.634Z is in `status-after.txt`; `after.log` dates the dump 21:10 and the manifest 21:11. `takeBackup` starts Neo4j again just before the manifest, so "until about 21:11" holds.
- **R2-3.** `precheck.log:37` is the `tapestry lifecycle status` command's line, `LMDB opened at /var/lib/brainstorm/tapestry-lmdb`. OPERATIONS.md:1208 and :1210 put that path on the `tapestry-data` volume.

Checks: `git diff --check` clean, and `harness-lint: clean (0 violations)`. The round-2 PASS stands, with no finding open.
