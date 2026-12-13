# Review: doc lane — production's Tapestry LMDB build, recorded (2026-12-12)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-12 (UTC)
**Diff:** `git diff origin/staging...HEAD`: one commit, `1c941214d`, on `docs/production-lmdb-build-2026-12-12`, over `0238c1aa1` (this checkout's `origin/staging` and the merge base). Three files, +38 −4:
- `ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md` closes: Status and Done (lines 6–7), a new "Resolved (2026-12-12)" section (lines 22–53), and the Pointer (line 55);
- `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md` gains one Evidence bullet (line 162);
- `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md` gains one "Seen 2026-12-12" passage under "Not yet" (line 85).

**Lane:** doc lane (`engineering-team/workflows/0-intake.md` step 3). A non-numbered review, with no story or test plan of its own. This file is the lane's record. It uses the template's docs-mode variant: a claims table in place of acceptance criteria.
**Spec:** record the build of production's Tapestry LMDB, run on 2026-12-12 on the owner's yes: a derive-all of the seven labels that have derivers, through the container's trusted loopback. Close the ledger row it resolves, and note it in the two stories' production evidence.
**Filed under:** tapestry-lmdb-protocol, the epic whose story #5 moved the store onto the data volume.

## Quality gates (run by reviewer, not trusted)

- [x] `git diff --check origin/staging...HEAD`: no output, exit 0. All three changed files are `.md`.
- [x] `bash scripts/harness-lint.sh` before this file was written: last line `harness-lint: clean (0 violations)`. With this file in place: the same last line, plus the `INFO non-numbered-review` line that L4 prints for every non-numbered review.
- [ ] `npm test`: **not run, on purpose.** The `tapestry` container on this Mac is the owner's live agent-memory instance, and suites write to it; the brief rules it out. The diff changes no code, so there is no gate run to quote with `npm run gate:status`. CI's `stack-free` job runs `npm test` on the pull request.
- [x] **Evidence read:** all seven files in `tmp/production-lmdb-build/` (`run.sh`, `peek.sh`, `after.sh`, `run.log`, `build.log`, `after.log`, and `rover-after-2026-12-12T2206Z.jpg`), each identical by `cmp` to the main checkout's copy. Also the main checkout's `tmp/production-tapestry-keys/` (`status-after.txt`, `before-counts-and-plan.md`, `session-reads-before.txt`, `after.log`).
- [x] **Re-checked live, read-only,** at 22:12 UTC, after the run:
  - production's `GET /api/tapestry-key/derive-status`, `/offload-status`, `/status` (200 in 15.3 s) and `/api/deploy-safety/status`;
  - staging's `GET /api/tapestry-key/status` (200 in 12.8 s).
  - **One read beyond the brief's list:** `GET /api/tapestry-key/<Rover's key>` on production. It is public (`PUBLIC_READ`, `src/middleware/routeAccess.js:479`) and read-only. I made it and then made no other read outside the list.
  - No SSH, no POST, no Chrome, and no write to any instance.
- [x] **GitHub and git, read-only:** `gh run list --workflow deploy-tapestry.yml`, `gh pr list --base main --state all`, and `git log origin/main --first-parent` after `git fetch origin main`.
- [ ] *Independent checker (5-review.md, optional):* not applied.
- [ ] _Lint, typecheck, build: not configured._

## Claims adherence

"Seen" means I read it in the evidence or code, or confirmed it with a command. "Attested" means it rests on the session that ran the build, with no record I could check.

### `ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md`

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 6 | Status DONE | OPEN.md:23 (close a row by setting Status DONE and filling Done) | Seen |
| 7 | Built 22:04:20 to 22:05:05 UTC; holds 516 words' Tapestry JSON; Rover at Tier 2 | `build.log:3`, `:25`; `after.log:104` (`cached: 516`); live status `lmdb.derived 516`; the screenshot | Seen. No PR named: Non-blocking 5 |
| 22 | All three ways run `deriveAll`, once a label | Route `src/api/tapestry-key/index.js:326–329` calls `deriveAll`. Pass 3 (`src/firmware/install.js:1308–1311`) and the Dashboard (`ui/src/pages/Dashboard.jsx:566–569`) both POST that route | Seen |
| 23 | Pass 3 runs after Passes 1 and 2 and the community references, which sign and publish firmware's concepts again | `install.js:1288–1300`; re-signing at `install.js:31–37` | Seen. "Only after" is too strong: Non-blocking 3 |
| 24 | The Dashboard sends the seven calls from a browser through nginx; its card shows only once `/status` answers | `Dashboard.jsx:569` (relative fetch); `:529` sets status only on success, and `:591` is `if (!status) return null` | Seen |
| 24 | nginx answered `/status` with a 504 at 60 s, then in 14 s | No record. `/api/tapestry-key/` falls under `location /` in `docker/nginx.conf:67–73`, which sets no `proxy_read_timeout`, so nginx's 60 s default applies. My read took 15.3 s | Attested, consistent |
| 24 | If a call is cut off, the loop stops and later labels don't run | A 504's HTML body makes `res.json()` throw (`Dashboard.jsx:570`), so control jumps to the catch at `:584`. A JSON failure breaks at `:571–574` | Seen |
| 25 | The seven calls ran in the container over the trusted loopback, with no browser and no nginx, in Pass 3's order, via `docker exec -d`, logging to the data volume | `run.sh:18–27`. A loopback peer with no forwarding header is trusted (`src/middleware/auth.js:376–378`); derive-all is `OWNER_ACTION` (`routeAccess.js:481`). The order matches `install.js:1308`. The log path `/var/lib/brainstorm/…` (`run.sh:8`) is on `tapestry-data` (`docker-compose.yml:38`) | Seen. The log file stays there: Non-blocking 6 |
| 27 | Writes each node's JSON into the store (`rebuiltFrom: derive:<label>`) and `tapestryJsonUpdatedAt` on the node | `src/lib/tapestry-derive.js:130–138` | Seen. The label is the deriver's: Non-blocking 1 |
| 27 | "Nothing else in the graph changes" | `deriveNode`'s one write sets `tapestryJsonUpdatedAt` (`:135–138`). `store.put` writes one key (`src/lib/tapestry-store.js:183–192`). The derivers (`src/lib/derivers/word.js`, `set.js`) call only `runCypher` with `MATCH … RETURN`, and `store.get`. `schema-verdicts.js:26–30` reads only | Seen |
| 27 | All 455 `json` tags inline, none offloaded, so the JSON comes from the graph and no backup was needed | Live: `{"inline":455,"offloaded":0,"total":455}`; the handler counts tags whose value starts with `lmdb:` (`index.js:276–293`). The store held an empty 8 KB `data.mdb` (`run.log:11`), so the build overwrote nothing | Seen. On slugs, see Non-blocking 8 |
| 27 | Backup `20261212T210958Z-5344d3b3` holds the graph from before the run | Its `takenAt` is 21:09:58.634Z (`status-after.txt:8`), before this run | True. It also predates `tapestry-keys`: Non-blocking 2 |
| 30 | Deploy-safety safe at 22:03:59; no deploy running or queued; no PR into main open | Safe at 22:03:59: attested (my read at 22:12:08 was also safe). `gh run list`: last run 21:21:08 to 21:22:47 (#424), none since. `gh pr list --state all`: the latest PR into main is #424, merged 21:21:05 | Deploy part seen; the rest attested, consistent |
| 31 | Merges held about 22:04 to 22:06; deploy-safety doesn't see a derive job | Hold attested (lifted 22:05:55). `git log origin/main --first-parent`: no merge after 21:21:04. Deploy-safety's four sources (`src/api/deploy-safety/index.js:6–17`) don't include an HTTP derive-all | Seen; the hold is attested, consistent |
| 32 | Deployed commit `2f8655749` (#424) | `run.log:4` | Seen |
| 33 | Store folder at `/var/lib/brainstorm/tapestry-lmdb`, mode 0700, 8 KB `data.mdb` made 2026-12-09 05:39 UTC | `run.log:9–11`: `drwx------`, 8192 bytes, `Dec 9 05:39`. The folder's own mtime is also 05:39, so no file in it has been made since. #277's deploy (run 48237089586) ended 05:37:57 | Seen |
| 33 | It has outlived all 11 production deploys since, so it is on the volume | `gh run list --created '>2026-12-09T05:40:00Z'`: 11 runs, all success. Deploys run `docker compose up -d --build` (`.github/workflows/deploy-tapestry.yml:46`). "Up 41 minutes" at 22:04:16 (`run.log:6`) shows #424's deploy recreated the container, and `data.mdb` stayed | Seen |
| 34 | Derive-status read every label as derived, from earlier builds' stamps (Rover's from 22 Nov), with an empty store | Derive-status counts nodes that carry `tapestryJsonUpdatedAt` (`index.js:349–355`); `run.log:16`. Rover's stamp 1795327885 is 2026-11-22 06:11:25 UTC (`session-reads-before.txt:8`). 8,192 bytes is LMDB's two meta pages, so no data | Seen |
| 36–46 | Run 22:04:20 to 22:05:05 (45 s); the per-label derived, skipped, errors and times | `build.log:3–25`. Each row's JSON answer and its start and end times match (26, 4, 4, 3, 3, 3 and 2 s) | Seen |
| 48 | 721 derivations | 466 + 50 + 45 + 45 + 45 + 22 + 48 = 721 | Seen |
| 48 | "The labels overlap, so they came to 516 entries" | `deriveAll` derives every keyed, addressed node with the label (`tapestry-derive.js:166–170`), into one entry per key. Cached went from 0 to 516 (`after.log:104`; live 516). 721 − 516 = 205 = 45 + 45 + 45 + 22 + 48, and 466 + 50 = 516, production's NostrEvent count (`before-counts-and-plan.md:21`) | Seen |
| 48 | "The control panel's log has no `[tapestry-derive] Error` line" | `peek.sh:5` greps the stdout log. A derive error goes to stderr, which is `brainstorm-error.log` | **Wrong file checked: Blocking 1** |
| 51 | Cache part: 3,621 nodes, all keyed, 516 cached, 0 cached empty, 3,105 not cached | `after.log:99–107` | Seen |
| 51 | "3,105 is the count of production's tags, which no deriver builds" | `before-counts-and-plan.md:22` and `session-reads-before.txt:11`: NostrEventTag 3,105; 516 + 3,105 = 3,621. No deriver is registered for NostrEventTag (`src/lib/derivers/index.js:14–23`) | Seen |
| 51 | "Staging reads 549 of 3,910 for the same reason" | 549 derived and 3,361 missing of 3,910: attested, and my live read gives the same. No record splits staging's 3,910 into events and tags | **Cause unshown: Blocking 2** |
| 52 | `data.mdb` 1.2 MB | `after.log:7`, `:9`: 1,236,992 bytes, `du` 1.2M | Seen |
| 53 | In Chrome, signed in, about 22:06 UTC: Rover at "Tier 2, schema-driven", slug/breed/name, passes dog's schema, no RS5 | The screenshot shows: host `tapestry.brainstorm.world`; an avatar (signed in); "Tier 2, schema-driven · the fields that the JSON Schema of the concept dog names"; the three fields; "JSON schema for the concept of dogs — Passes"; no RS5 text. The file name and mtime (17:06 EST) give 22:06 UTC. The URL isn't in frame; the uuid matches `session-reads-before.txt:24`. Live: Rover's entry has `updatedAt` 1797113078 (22:04:38 UTC, inside ListItem's pass), `rebuiltFrom` `derive:ListItem`, and a `dog` section with slug rover, breed goldenRetriever, name Rover | Seen |
| 55 | Pointer to the records | Every named file exists in the main checkout's `tmp/` | Seen |

### `engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md`

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 162 | On the owner's yes, a derive-all of the seven labels filled the store (516 entries) | As ledger :7 and :48 | Seen |
| 162 | Rover then showed Tier 2 with dog's fields; it passes dog's schema; RS5 gone | As ledger :53 | Seen. "(22:06 UTC)" placement: Non-blocking 4 |
| 162 | The OPEN.md row records the build and is closed | The ledger file, Status DONE | Seen |

### `engineering-team/stories/tapestry-lmdb-protocol/5-the-lmdb-on-the-data-volume-and-in-the-backup.md`

| Line | Claim | Evidence | Result |
|---|---|---|---|
| 85 | At `/var/lib/brainstorm/tapestry-lmdb`, mode 0700, `data.mdb` made 2026-12-09 05:39 UTC, kept through every deploy since | As ledger :33 | Seen |
| 85 | Empty until a derive-all built it that day, on the owner's yes | 8,192 bytes at 22:04:16 with an mtime of 2026-12-09 05:39 (`run.log:11`), so no write had been committed since it was made; then 516 cached (`after.log:104`) | Seen. Still listed under "Not yet": Non-blocking 7 |

## ADR adherence
- [x] No ADR governs this record. What it says about the store's place and its rebuild agrees with ADR tapestry-lmdb-protocol/0003 as OPERATIONS.md:1210 restates it ("let the next derive rebuild the copies", :1212).
- [x] No code, no dependencies.

## Concept-graph integrity
- [x] No concept, handle or firmware change. The record says why no firmware install was used.
- [x] The SBA pubkey isn't written in any changed file (no 64-hex string in the diff).

## Things tests can't catch
- [x] No secrets. `run.sh` names an SSH key path and the droplet's address, but it sits in `tmp/`, which git ignores (`.gitignore:79`), and isn't committed.
- [x] Scope: three files, all about the build. Nothing unrelated.
- [x] Write discipline: the build was a write on production, taken on the owner's yes. It took no backup first, and the record gives the reason: the store was empty, and no `json` tag is offloaded. This review writes to no instance.

## House rules check
- [x] Concept Graph API authority: not touched.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **`ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md:48`**: "The control panel's log has no `[tapestry-derive] Error` line."
   - **Why it's wrong.** The check read a file that can't hold that line:
     - `peek.sh:5` greps `/var/log/supervisor/brainstorm.log`. That is the control panel's *stdout* log (`docker/supervisord.conf:65`).
     - `deriveAll` logs a failure with `console.error` (`src/lib/tapestry-derive.js:184`), which writes to stderr.
     - supervisord writes the control panel's stderr to `/var/log/supervisor/brainstorm-error.log` (`docker/supervisord.conf:66`). `start-brainstorm.sh` runs `exec node …` with no `2>&1` (`docker/entrypoint.sh:290–294`).
     - So the `0` in `build.log:26–27` could never have been anything else.
   - The repo's own records name `brainstorm-error.log` as the control panel's error log: `engineering-team/reviews/done/my-curated-dlists/3-items-method-and-update.md:325`, and story graph-operations-first-slice #32 :254.
   - **The conclusion stands on other evidence.** Every label's answer reads `errors: 0, skipped: 0` with `derived` equal to `total` (`build.log`). `deriveAll` counts errors in the same catch that logs them (`tapestry-derive.js:183–185`).
   - **Asked change.** Drop the sentence, or rest it on the answers: "Each answer counts 0 errors; `deriveAll` counts one in the same catch that would log it." A log check would have to read `brainstorm-error.log`, which needs an SSH read and the owner's yes; the record doesn't need one.

2. **`ledger/2026-12-12-production-lmdb-holds-no-tapestry-json.md:51`**: "Staging reads 549 of 3,910 for the same reason".
   - **The figures are right.** 549 derived and 3,361 missing of 3,910 are attested, and my read at 22:12 UTC gives the same.
   - **Nothing shows the cause.** "The same reason" means staging's 3,361 uncached nodes are its tags. No record splits staging's 3,910 nodes into events and tags, and `/status` gives only totals (`src/api/tapestry-key/index.js:38–87`). Any event on staging that no derive has reached since its last build would also count as missing (`:66–69`).
   - **Asked change.** Drop "for the same reason". Or record a read of staging's tag count that comes to 3,361, and cite it.

### Non-blocking

1. **`…-tapestry-json.md:27`: "`rebuiltFrom: derive:<label>`".** Beside line 25's `derive-all/<label>`, this reads as the label the call named. It isn't: `deriveNode` picks the node's most specific label that has a deriver (`tapestry-derive.js:65–78`) and stamps that (`:130–132`). A Superset node derived in the ListItem pass is stamped `derive:Superset`. Rover reads `derive:ListItem` because ListItem is its only such label. Optional: "`derive:<the node's most specific label with a deriver>`".
2. **`…-tapestry-json.md:27`: "Backup `20261212T210958Z-5344d3b3` holds the graph from before the run."** True, but it was taken at 21:09:58 (`status-after.txt:8`), before production's `tapestry-keys` run as well. Restoring it would also undo that run's 4,482,484 labels (`after.log:31`). Optional: name its time, so no one takes it for a clean restore point just before the derive.
3. **`…-tapestry-json.md:23`: "runs it only after Passes 1 and 2 and the community references".** The install route takes `pass1` and `pass2` flags (`src/api/firmware/installRoute.js:51`; `install.js:1271`), so both passes can be turned off. The community references always run (`install.js:1300`). Pass 3 itself also writes to the graph: apply-enumerations (`:1329`), wire-implicit-elements (`:1338`) and the community-reference edges after them. The conclusion, far more writing than the store needs, holds and is understated. Optional: "by default after Passes 1 and 2, and always after the community references; Pass 3 then writes more to the graph".
4. **Story 6 :162: "After production's store was built (22:06 UTC)".** The build ended at 22:05:05 (`build.log:25`); 22:06 is when the page was seen. Optional: "(built 22:04:20 to 22:05:05 UTC; seen about 22:06)".
5. **`…-tapestry-json.md:7`.** The Done field names no PR, where OPEN.md:27 asks for "ISO date + the session/book/PR". The sibling record named its PR in round 2. Optional: add the number once the PR is open.
6. **`…-tapestry-json.md:25`.** The build's log file stays on production's data volume, at `/var/lib/brainstorm/lmdb-build-20261212.log` (`run.sh:8`). It's about 1 KB, and backups don't take it (OPERATIONS.md:1208 lists what a backup holds). It also makes `run.sh` stop if run again (`run.sh:15`). Optional: say it was left there.
7. **Story 5 :85.** The item is now done but still sits under "Not yet:" (:84), so someone scanning that list sees production's check as pending. Optional: move it up into what was seen, keeping the italic date.
8. **Observation, no change asked.** "Each word's JSON comes from the graph" holds for each word's own sections. But the slugs in `graphContext` references are read from the store as it fills (`word.js:30–45`, and `set.js` the same). On a cold store, a word derived before its parent set in the same pass may carry a null slug for that parent until a later derive. All three ways share this, and I didn't check it live.

### Harness friction
1. None.

## Verdict
**CHANGES_REQUESTED**

Two blocking findings, both one-clause fixes:
- **Blocking 1:** the record cites a log check that read the stdout log, where a derive error can't appear (`docker/supervisord.conf:65–66`).
- **Blocking 2:** the staging comparison claims a cause that no record shows.

The rest of the record holds:
- Every number and time in the run table matches `build.log`.
- The after-state matches `after.log` and today's public reads (516 of 3,621; 455 inline, 0 offloaded).
- The "why not the Dashboard or a firmware install" reasoning matches the code, with Non-blocking 3's caveat.
- "Nothing else in the graph changes" holds for `deriveNode`, the derivers and `store.put`.
- 3,105 is production's tag count by its own earlier record, and the 516 entries follow from the overlap arithmetic.

This doc lane has no story of its own to mark Done. Stories tapestry-explorer-read #6 and tapestry-lmdb-protocol #5 are already Done.

---

## Round 2 (2026-12-12)

**Diff:** `git diff f85851b50..HEAD`, two commits. They touch the same three files, +15 −8, and not this review:
- `b0e801181` answers round 1;
- `848c564bf` records a second pass, which the owner approved ("Yes, run it again") after Non-blocking 8 was checked.

**New evidence,** in `tmp/production-lmdb-build/`, each file identical by `cmp` to the main checkout's copy:
- the null-slug reads: `null-slugs.mjs`, `null-targets.mjs`, `null-slugs-prod.txt`, `null-targets-prod.txt`, `null-targets-staging.txt`;
- the second pass: `run2.sh`, `peek2.sh`, `run2.log`, `build2.log`, `after2.log`, `null-slugs-prod-pass2.txt`.

### Quality gates (round 2)
- [x] `git diff --check f85851b50..HEAD`: no output, exit 0.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`, with this section in place.
- [ ] `npm test`: not run, for the same reason as round 1. The diff is still three `.md` files.
- [x] I re-derived each changed sentence as a new claim, my own round-1 wording included (reviewer.md, "How to act" 10).
- [x] **Live, read-only, public reads only,** at 22:34 UTC: production's `GET /api/tapestry-key/<key>` for Rover and for "the set of properties for the concept of node types", the first entry in `null-slugs-prod.txt`'s samples. No POST, no SSH, no Chrome.
- [x] **GitHub and git:** `gh run list --workflow deploy-tapestry.yml`, `gh pr list --base main --state all`, `gh pr list --head docs/production-lmdb-build-2026-12-12`, and `git log origin/main --first-parent` after `git fetch origin main`.

### Each round-1 finding, checked again

| Finding | The fix | Checked against | Result |
|---|---|---|---|
| **B1** (ledger :48) | "Each call answered `errors: 0`." The control panel's error log, `brainstorm-error.log`, kept since the container last started, held no `[tapestry-derive] Error` line, and "`peek.sh` … its own "0" proves nothing" | Every answer in `build.log` reads `errors: 0`. `peek2.sh:5` greps `/var/log/supervisor/brainstorm-error.log`, and `build2.log:26–27` gives `0` at 22:29:27. "Kept since the container last started": `/var/log/supervisor` isn't on a volume (`docker-compose.yml:35–39` mounts only `/var/log/brainstorm`), and the container came up about 21:23 ("Up 41 minutes" at 22:04:16, `run.log:6`), before the first pass. The brainstorm program sets no `stderr_logfile_maxbytes` (`docker/supervisord.conf:60–70`), so its log rotates only at supervisord's default size. So the 22:29:27 read covers both passes. `run2.log:1–2` reads `0` before the second pass | **Resolved.** One records point: R2-5 |
| **B2** (ledger :51) | "Staging reads 549 cached of 3,910" | Live and attested; no cause is claimed now | **Resolved** |
| **N1** (ledger :27) | `rebuiltFrom` names the deriver, the node's most specific label with a deriver; Rover's reads `derive:ListItem` | `tapestry-derive.js:65–78`, `:130–132`; live: Rover's entry reads `derive:ListItem` | **Resolved** |
| **N2** (ledger :27) | "The latest backup … was taken at 21:09:58 UTC, before the `tapestry-keys` run, so restoring it would undo that run too" | `status-after.txt:6–8`: `backup.last` is that id, `takenAt` 21:09:58.634Z, and no later backup is in any record. But the run that took it started at 21:09:48.145Z (`:50`), so the backup came *inside* that run, before it changed anything. That is my round-1 wording, and it was loose | **Resolved;** wording point R2-4 |
| **N3** (ledger :23) | By default Passes 1 and 2 run first (the install can switch them off); the community references always run; Pass 3 also applies enumerations and wires implicit elements | `install.js:1271`, `:1288–1300`, `:1329`, `:1338`; `installRoute.js:51` | **Resolved** |
| **N4** (story 6 :162) | "from 22:04:20 to 22:05:05 UTC. At about 22:06, Rover's word page showed …" | `build.log:3`, `:25`; the screenshot's name and mtime | **Resolved** |
| **N5** (ledger :7) | Deferred until the PR opens | `gh pr list --head docs/production-lmdb-build-2026-12-12`: none, and the branch isn't on origin | **Still open, by design** |
| **N6** (ledger :61) | Both logs stay on the data volume; each script stops if its log is there | `run.sh:8`, `:15`; `run2.sh:8`, `:15` | **Resolved** |
| **N7** (story 5) | The Not-yet item is restored to its original words; a new "Later (2026-12-12)" bullet (:88) holds what was seen | The facts are as round 1's row for :85: `run.log:9–11`; 11 deploys; `after.log:104` | **Resolved** |

### New claims, checked

**Ledger :54, the null-slug paragraph:**
- **The mechanism.** A word names its sets as `{ tapestryKey, slug }`, and each slug comes from that set's entry as it stands at that moment. That is `word.js:30–45` and `:110–122`, `:142–143`, and `set.js` the same. Seen.
- **The figures.** 138 of 516 entries, 252 nulls among 2,945 references, read by 22:23 UTC: `null-slugs-prod.txt:1–6`, with a file mtime of 17:23 EST. Seen. On how they were read: R2-2.
- **"27 distinct parents".** From `null-targets-prod.txt:5`. That script collects the targets of every null reference, children included, so "parents" holds only if every null is a parent reference. The code says it is:
  - the word deriver writes only `elementOf` references (`word.js:141–144`);
  - the Set and Superset nodes' last derives ran in the last two passes, after every ListItem and ListHeader had an entry;
  - every sample path in `null-slugs-prod.txt` is `graphContext.elementOf.*`.

  Seen.
- **"Each of those 27 had an entry with a slug by then".** `null-targets-prod.txt:6–8`: `targetNoEntry 0`, `targetResolvesNow 27`, `targetNoSlug 0`. Seen.
- **"Each derive rebuilds `graphContext`".** `word.js:136`, `set.js:196`. Seen.
- **Staging: 12 entries with nulls, filled the same way on 2026-12-09.** `null-targets-staging.txt:3–8`: 549 entries, 12 with nulls, 11 targets, all of which resolve now. As for "the same way", the main checkout's `tmp/lmdb-live-check/staging-store-judged-2026-12-09.json` reads 548 entries at 07:13:58Z that day, with `rebuiltFrom` spread across all seven deriver labels. Consistent.
- **"Rover's entry had none: it names its set's slug, "dogs"".** Live, Rover's `elementOf.direct` names the superset `17ae4edf-…` with the slug "dogs". But that entry is the second pass's (`updatedAt` 1797114558, 22:29:18 UTC). No record shows Rover's entry after the first pass: Rover isn't among the 8 samples. R2-3.

**Ledger :56–59, the second pass:**
- **The owner's yes; deploy-safety safe at 22:28:55; no PR into main; the hold from about 22:29 to 22:30.** Attested. They fit `gh run list` (no run after #424's at 21:21:08), `gh pr list --state all` (the latest PR into main is #424, merged 21:21:05) and `git log origin/main --first-parent` (no merge after 21:21:04).
- **"The same checks".** `run2.sh:9–16` repeats `run.sh`'s read-only checks, and `run2.log:4–19` holds their output: commit `2f8655749`, the store folder, no lock, and derive-status. Seen.
- **22:29:15 to 22:29:24 (9 s); a log of its own; the same counts, 0 skipped and 0 errors.** `build2.log:3–25` (466, 50, 45, 45, 45, 22, 48); `run2.sh:8`, `:19`. Seen.
- **"The error log still held no `[tapestry-derive] Error` line".** `peek2.sh:5` → `build2.log:26–27`, read at 22:29:27, after BUILD DONE. Seen.
- **Cache part 516 / 0 / 3,105; `data.mdb` 1.3 MB.** `after2.log:7`, `:9`, `:104–106`: 1,261,568 bytes, `du` 1.3M. Seen.
- **No null among the 2,945 references at 22:31.** `null-slugs-prod-pass2.txt`, with a file mtime of 17:31 EST. My spot check agrees: the sampled entry's three nulls now read "properties-sets", "sets" and "words", rebuilt at 22:29:15. Seen.
- **Rover's page at about 22:31, the same fields and verdict.** Attested, no screenshot. It fits the live entry, which has the same `dog` section (slug rover, breed goldenRetriever, name Rover) and the dog schema verdict `valid: true`.

**Ledger :7, the Done field:**
- The second pass's times and its purpose are seen (as above).
- "None with a null slug": R2-1.

**Ledger :61, the Pointer.** Every file it names exists.

### Findings (round 2)

#### Blocking
None.

#### Non-blocking
1. **R2-1. Ledger :7: "none with a null slug".** The check skips each entry's `word` section (`null-slugs.mjs:35`), so `word.slug` was never counted. Optional: "none with a null parent slug".
2. **R2-2. Ledger :54: "Read through the public `GET /api/tapestry-key/:key`".** The 516 keys came from the public `POST /api/neo4j/query` (`null-slugs.mjs:5–9`, `null-targets.mjs:5–9`). The GET read each entry. Optional: name both.
3. **R2-3. Ledger :54: "Rover's entry had none".** This is a session read with no record. Rover isn't in the 8 samples, and the second pass has rewritten the entry since. The slug "dogs" holds now. Optional: mark it as seen in the session, or drop it.
4. **R2-4. Ledger :27: "taken at 21:09:58 UTC, before the `tapestry-keys` run".** This came from my round-1 Non-blocking 2, and it was loose. The `tapestry-keys` run took this backup 10 s after it started (`status-after.txt:8`, `:50`), before changing anything. Optional: "taken by the `tapestry-keys` run at 21:09:58 UTC, before it changed anything".
5. **R2-5. The second pass's records.**
   - `run2.log:1–3` comes from a command that no script holds, and its third line, `15`, carries no label.
   - The usage comments at `run2.sh:4` and `peek2.sh:2` name `run.sh` and `peek.sh`.
   - The claim doesn't rest on either: `peek2.sh:5` → `build2.log:26–27` reads the right file after both passes.
   - Optional: note the command and what `15` counts, and fix the two usage lines. They are in `tmp/`, so nothing is committed.
6. **R2-6. Ledger :54: staging's 12 entries with null slugs are left as they are.** The record doesn't say so, and no row owns them. Optional: say they're left for staging's next derive-all, or give them an OPEN.md row.

#### Harness friction
1. None.

### Verdict (round 2)
**PASS**

Both blocking findings are resolved, and so are round 1's Non-blocking 1–4, 6 and 7. Non-blocking 5 waits, as planned, for the PR to open.

The new claims hold against the records and today's public reads:
- the null-slug mechanism and its counts;
- the 27 targets that all resolve;
- the second pass's times, counts and empty error log;
- the 2,945 references with no null.

The six points above are wording and records, and none changes what the record concludes. This doc lane has no story of its own to mark Done. Stories tapestry-explorer-read #6 and tapestry-lmdb-protocol #5 are already Done.

### Fix check (3c3415af4)

**Scope:** `git show 3c3415af4`, which changes four lines of the ledger row. Also two record changes in `tmp/production-lmdb-build/` that git doesn't hold, a new `README.md` and `rover-entry-after-pass1.json`, and the one-word usage fixes in `run2.sh` and `peek2.sh`. Each is identical by `cmp` to the main checkout's copy. `git diff --check` is clean, and harness-lint gives `clean (0 violations)` with this section in place.

| Point | The fix | Checked against | Result |
|---|---|---|---|
| R2-1 (:7) | "none with a null parent slug" | `null-slugs-prod-pass2.txt` (0 null references among 2,945) | Resolved |
| R2-2 (:54) | The keys came from the public `POST /api/neo4j/query`, and each entry from the GET | `null-slugs.mjs:5–9`, `:28`; `null-targets.mjs:5–12` | Resolved |
| R2-3 (:54) | "Rover's entry, read at 22:20 UTC, had none: it names its set's slug, "dogs"" | `rover-entry-after-pass1.json` (mtime 17:20:00 EST): `updatedAt` 1797113078 (22:04:38 UTC, the first pass), `rebuiltFrom` `derive:ListItem`, one reference, `{ 17ae4edf-…, "dogs" }`, no null | Resolved |
| R2-4 (:27) | "taken by the `tapestry-keys` run at 21:09:58 UTC, before that run changed anything" | `status-after.txt:8` (`takenAt` 21:09:58.634Z), `:50` (run `startedAt` 21:09:48.145Z) | Resolved |
| R2-5 (records) | The README names `run2.log`'s first three lines; the usage comments now name `run2.sh` and `peek2.sh` | `run2.sh:4` and `peek2.sh:2` now name their own files. Each file grew by one byte, and `peek2.sh:5` is unchanged | Resolved, with one slip, below |
| R2-6 (:54) | Staging's 12 entries, naming 11 parents that all have slugs, are left as they are: a derive-all there is a write on staging, the owner's call | `null-targets-staging.txt:4–8` | Resolved |

The README's other lines agree with the files:
- Rover's entry and its stamp;
- the first- and second-pass scripts and their outputs;
- `peek.sh`'s count proving nothing.

**One slip, non-blocking, in the records only.** `README.md:9` quotes the one-off count as `grep -c "[tapestry-derive] Error" …`, without the backslashes that `peek.sh:5` and `peek2.sh:5` use.
- Unescaped, `[tapestry-derive]` is a bracket expression whose `y-d` is a reversed range, and grep refuses it. This Mac's grep exits 2 with "invalid character class range".
- So that command can't have printed `run2.log:2`'s `0`. The command run must have been `grep -c "\[tapestry-derive\] Error" …`.
- The ledger doesn't rest on that line: `peek2.sh:5` → `build2.log:26–27` reads the error log after both passes.
- Optional: quote the command with its backslashes.

**Verdict:** **PASS** stands. No blocking finding is open. Round 1's Non-blocking 5 (the PR in the Done field) still waits for the PR to open.

### Fix check (cfbdd3376)

**Scope:** `git show cfbdd3376` only. It changes the ledger row, +7 −2: line 54 drops "left as they are", lines 61–64 record staging's pass, and the Pointer (:66) names its records.
- **The records** are the seven staging files in `tmp/production-lmdb-build/` and the README's new line 9. Each is identical by `cmp` to the main checkout's copy.
- **Checks:** `git diff --check` is clean, and harness-lint gives `clean (0 violations)` with this section in place.
- **Reads:** public reads of staging at 23:06–23:07 UTC (`derive-status`, `status`, `deploy-safety`). Also `gh run list --workflow deploy-staging.yml`, `gh pr list --base staging --state all`, and `git log origin/staging --first-parent` after a fetch.
- **Out of scope:** `c0da91add`, which names #428 in the Done field (round 1's Non-blocking 5), is not checked here.

| Line | Claim | Checked against | Result |
|---|---|---|---|
| 54 | Staging *had* 12 entries with nulls, naming 11 parents that all had slugs | `null-targets-staging.txt:4–7` | Seen |
| 61 | The owner's "Yes, run it on staging" | No file | Attested |
| 62 | Deploy-safety safe at 23:03:05; no staging deploy running or queued | Safe at 23:03:05: attested (it read safe again at 23:07:08). `gh run list`: the latest staging deploy is #426's, 21:56:36 to 21:58:33, and none came after | Deploy part seen; the rest attested, consistent |
| 62 | Deployed commit `0238c1aa1` (#426) | `run-staging.log:7` | Seen |
| 62 | PRs into staging were open, so merges were held from about 23:03 to 23:04 | `gh pr list`: #425, #427 and #428 open. `git log origin/staging --first-parent`: no merge after #426's at 21:56:33. The hold itself is attested (lifted 23:04:01) | Consistent |
| 62 | 2.1 MB `data.mdb`; no `[tapestry-derive] Error` line in the error log | `run-staging.log:14`, `:16` (2,150,400 bytes, `du` 2.1M); `run-staging.log:1–3`, labelled count 0 of a 2-line log | Seen |
| 63 | 23:03:29 to 23:03:43 (14 s); 492, 57, 46, 50, 49, 28 and 54, 776 in all; 0 skipped and 0 errors; error log still clean | `build-staging.log:3–25`; the sum is 776; `peek-staging.sh:5` greps `brainstorm-error.log`, and `build-staging.log:26–27` gives `0` at 23:03:55. The counts match staging's live derive-status | Seen |
| 64 | Cache part as before: 3,910, 549, 0, 3,361; `data.mdb` 2.2 MB | `after-staging.log:7`, `:9`, `:130–135`; live status `549 / 0 / 3,361` of 3,910 | Seen |
| 64 | At about 23:05, none of 549 entries holds a null parent slug | `null-targets-staging-after.txt:3–5` (549 entries, 0 with nulls), mtime 18:05:21 EST | Seen |
| 66 | The records, and staging's log at `/var/lib/brainstorm/lmdb-build-20261212-staging.log` | Every named file exists; `run-staging.sh:8`, `:19` | Seen |

My last fix check's slip is fixed: `README.md:10` now quotes `grep -c "\[tapestry-derive\] Error"`.

**One slip, non-blocking, in the records only.** The usage comment at `after-staging.sh:2` ends `< after.sh`, the same copy slip `run2.sh` and `peek2.sh` had. The two scripts' commands are the same, so the output doesn't change. Optional: make it name `after-staging.sh`.

**Verdict:** **PASS** stands. No blocking finding is open.
