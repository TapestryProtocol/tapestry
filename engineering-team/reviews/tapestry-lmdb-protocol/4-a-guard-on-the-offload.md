# Review: Story 4 — A guard on the offload

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-04
**Diff:** `git diff 2dac868c1...HEAD` (commits `b9df32acc` story; `b729e509a` test plan and failing tests; `2e27fd8d0` implementation), branch `feat/tapestry-lmdb-protocol-offload-guard`, HEAD `2e27fd8d0`. 18 files.
**Mode:** code. A Bug story, Standard strictness. It has no ADR of its own and no Architecture phase (the owner, 2026-12-03), so the design is judged against the story and ADR `tapestry-lmdb-protocol/0001`: Decision 9 as Amendment 2, part 4, reads it ("no one offloads a `json` tag, on any instance"), Decision 10 (`POST /api/tapestry-key/:key` goes or changes with the builds) and Decision 13 (e) (what the offload becomes is the owner's to decide).
**Inputs:** the story (AC1–AC5, Out of scope, Notes, Deviations); its test plan; ADR 0001; ledger row `2026-12-01-offload-can-lose-node-content`; the epic and book `tapestry-lmdb-protocol`.
**How it was done:** by a reviewer with no view of the session that wrote the change. Every result below comes from a file read or a command run for this review. Line numbers are at HEAD `2e27fd8d0` unless marked. The reviewer wrote this file only: the session commits it and applies the bookkeeping.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, run as `GATE_JOBS=3 GATE_LABEL=reviewer-offload-guard npm test` on the clean tree at `2e27fd8d0`. `npm run gate:status -- --label reviewer-offload-guard`:
  `20261204T165510Z-82315-9d4a [reviewer-offload-guard] started 2026-12-04T16:55:10.861Z on 2e27fd8d — FAIL, exit 1, 9273 passed, 60 failed, 644 skipped, 500/500 suites; failed: tag-detail-curated-view-and-pin-polish-publish, unified-tag-index, event-tagging-notes-by-author, unified-tags-directory, router-stream-limit-on-connect, tapestry-per-concept-detail-views, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
  - **The nine known environmental failures, with their usual causes.** `router-stream-limit-on-connect` fails in a BSD `sed` call. The eight `operations/export/*` suites fail on `micromark`, which this worktree's `node_modules` lacks. Together they fail 55 tests.
  - **Five more, each failing one live check against the local stack at `:7778`, and each environmental.**
    - **What failed.** `unified-tag-index`, `event-tagging-notes-by-author` and `unified-tags-directory` got no response ("got null"). `tag-detail-curated-view-and-pin-polish-publish` got none from `refresh-all-pinned-tags` ("no response from the stack"). `tapestry-per-concept-detail-views` H1 found no concept `dog` in the stack's graph.
    - **Alone.** Run alone, `unified-tag-index`, `event-tagging-notes-by-author`, `unified-tags-directory` and `tapestry-per-concept-detail-views` each pass, with their live checks skipped, both here and at the tests-only baseline `b729e509a`. `tag-detail-curated-view-and-pin-polish-publish`, which publishes ephemeral-key events, skips alone at HEAD ("fetch failed"), so it published nothing.
    - **Why it isn't this diff.** The stack serves the main checkout (`docker inspect tapestry`: `/Users/clawds4/repos/nous-clawds4/tapestry -> /usr/local/lib/node_modules/brainstorm`), not this worktree. During the single runs a plain GET to `/api/tags/index` didn't answer within 30 s. None of the five suites, nor their helpers `test/helpers/livePov.js` and `stackHttp.js`, is in the diff.
    - **No regression.**
  - **No other session's gate overlapped this one.** None was running at its start (16:55Z), and only this one at about 17:02Z and 17:14Z. It finished at 17:20:05Z. The next one, from the worktree `g5-9-c-move-owner-scores`, started at 17:20:32Z, before the single-suite re-runs and the browser run.
  - **The suites AC4 names pass in this run:** `operations/lifecycle/seed-firmware` 40 of 40 (SF33 among them), `seed-firmware-record` 9 of 9 (SR7), `operations/graph/search` 34, `operations/lifecycle/backup` 21, `backup-job` 17, `restore` 23. `offload-guard` passes 15 of 15.
- [x] **The new suite, alone.**
  - `node test/offload-guard.test.js` at HEAD: 15 passed, 0 failed, 0 skipped.
  - At `b729e509a`, the tests without the implementation (a detached worktree in the scratchpad): 4 passed and 11 failed, the split the test plan records. G4, U3, R1 and R2 pass, and the rest fail.
- [x] **`npx playwright test tests/brainstorm/offload-guard.spec.js --project=chromium --reporter=line --workers=1`.** Run against this tree's build, served by `vite preview --outDir <tree>/dist --port 4182 --strictPort`, with `BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4182`: **18 passed (1.9m).** The server was stopped after.
  - **The build is current.** `dist/index.html` is from 08:08:26 local, after the last write to `ui/src/pages/Dashboard.jsx` (07:14:04) and `ui/src/pages/nodes/NodeOverview.jsx` (07:14:49). No file under `ui/src` is newer. Its bundle `dist/assets/index-Cn9bcF8s.js` holds "are inline in Neo4j", holds "A backup doesn't carry the LMDB" twice, and of the offload paths names only `/api/tapestry-key/offload-status`. It was not rebuilt.
  - **One request outside the spec.** The project's Playwright global setup, outside this spec, GETs `/api/neo4j-health` through the preview's `/api` proxy to `:7778` before any mock applies. It timed out after 30 s and the setup went on. It was a read, and the spec itself mocks every `/api` request.
- [x] **The rewritten helper (AC4's last line), checked apart from the test plan's own check.**
  - **What ran.** The base's `test/helpers/seedFirmwareOffloadChild.js` ran at `2dac868c1` (exported with `git archive`), where it drives the real `offload-all` handler. HEAD's ran from this tree, staging step for step. Both ran over one in-memory graph, each with a throwaway LMDB.
  - **The graph.** An inline tag with a `word` block, an inline tag without one, a tag already offloaded, a tag whose value isn't JSON, a node with no key, and a tag outside the set.
  - **What both left.**
    - The same counts: 2 offloaded, 1 error.
    - The same graph, timestamps aside: the two tags became `lmdb:` pointers, and the two nodes were stamped.
    - The same store entries and data: `rebuiltFrom` `offload-all` with no derive, and `derive:ListItem` after one.
    - The same derive output.
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`.
- [x] **Staging has moved.**
  - **The merge.** `origin/staging` is `0b87cc21e`: `2dac868c1` plus the six commits of tapestries #8. `git merge-tree --write-tree origin/staging HEAD` exits 0 with tree `a07ebd6ec…`, with no conflict.
  - **Shared files.** Staging touches four files this branch also touches:
    - BIBLE.md: one line at `:575`, between §8 and §29;
    - `src/api/openapi.yaml`: 38 lines at `:6582`, below the offload entries;
    - `src/middleware/routeAccess.js`: one entry at `:162`;
    - `test/registry.js`: one line after `:201`.
  - **Cited lines.**
    - The story's Deviations cite the route table's offload entries at `routeAccess.js:477–478`. After the merge they are at `:478–479`.
    - The test plan's `ui/src/pages/nodes/NodeJson.jsx:419–421` and `test/tapestry-key-put-await.test.js:12` don't move.
    - The ledger row's body keeps its 2026-12-01 lines, as the Deviations chose.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ (The UI build above is the browser spec's input, not a gate.)

## Spec adherence

- [x] Every acceptance criterion has a passing test.
- [x] No criterion is silently dropped.
- [x] No behavior added that isn't in the story.

| AC | Verdict | Evidence |
|---|---|---|
| AC1, both routes refuse | Met | `src/api/tapestry-key/index.js:228–230`. `handleOffloadClosed` answers 410 `{ success: false, error }` and reads and writes nothing. It is registered for both paths at `:380–381`, ahead of `POST /api/tapestry-key/:key` at `:387`. The message (`:224–226`) says closed, why ("where it can be lost"), and "See BIBLE §29". G1 and G2 cover the owner, an admin and a direct-local caller. G3 covers four bodies on both paths, for the owner and a direct-local caller. None of them writes to the store or the graph, and none is answered by `/:key`. G4: a visitor gets 401 and a signed-in stranger 403, before any handler, and the route table is unchanged (`src/middleware/routeAccess.js:477–478`, both `OWNER_ACTION`). A probe for this review, in the app's own order (body parser, session, `authMiddleware`, routes), got the same 410 for an upper-case path, a trailing slash and a `text/plain` body. Two edges are in non-blocking 2 and 3. |
| AC2, no button | Met | The Dashboard's button, its handler and its state are gone (`ui/src/pages/Dashboard.jsx:652–680` has no button). So are the Overview page's button, its handler, its `elementId` read and its `useAuth` import (`ui/src/pages/nodes/NodeOverview.jsx:104–127`). U1: no file under `ui/src` calls either route. U2. B0: the served bundle calls neither. B1: the owner, an admin and a visitor, each in all three states, with every button on the card clicked and every prompt accepted. B3. `public/kg/` still has both buttons. That is out of scope, and `.dockerignore:14` leaves it out of the image. |
| AC3, how the pages read | Met | **Dashboard** (`Dashboard.jsx:661–676`). With every tag inline, the row has a green light and green text: "All N JSON tags are inline in Neo4j". With any tag offloaded, it has a yellow light and amber text: "… are offloaded: their JSON is in the LMDB, not in Neo4j". Below that, "A backup doesn't carry the LMDB, so it doesn't hold their JSON.", with the inline count in the default colour. **Overview page** (`NodeOverview.jsx:108–123`). An offloaded tag shows a warning sign and amber text, "Offloaded: in the LMDB, not in Neo4j", then its key and the backup line. An inline tag shows "Inline in Neo4j (N chars)" in no colour. Green for inline is the Implementer's recorded call (Deviations); AC3 rules out only a warning colour or light. **The backup line is true.** `lifecycle backup` holds `neo4j.dump`, `admins.json` and the identity files (`src/operations/catalog/lifecycle/_store.js:26`). It warns that an offloaded tag's content is not in it (`_jobs.js:192`, `:237`). Tests: U3 to U5, B2, B3. |
| AC4, an instance that had offloaded | Met | The `offload-status` handler is unchanged (`index.js:277–301`; R1). `resolveValue` and `resolveJsonValue` are unchanged (R2), and B4 shows the stored JSON. SF33 and SR7 pass with the rewritten helper (above). No test runs an offload through a route. A `git grep` of `test/` and `tests/` finds the routes called only by this story's suite and spec, which check the refusal. The rewritten helper names `offload-all` only in its comments, and `test/helpers/pass3DeriveChild.js:105` registers the routes only to read `derive-status`. |
| AC5, the docs | Met, with non-blocking 1 and 2 | See "The docs, claim by claim". |

**What the tests prove.** Run at `b729e509a`, G1 to G3, U1, U2, U4, U5 and D1 to D4 fail, and so do B0 to B3 by the test plan's record. They would fail without the change. G4, U3, R1, R2 and B4 hold today by design: they pin what must not change.

### The docs, claim by claim

The test plan leaves the parts of AC5 that no test reads to the Reviewer, and the docs' wording beyond D1 to D4.

| Claim (where) | Checked against | Result |
|---|---|---|
| §8: both routes refuse every caller; the buttons are gone from the Dashboard and a node's Overview page; "Don't offload" stays, with why; §29's "Write / derive path" says what else holds the content (`BIBLE.md:456`) | `index.js:380–381`; the two pages; §29 at `:2053`–`:2063` | True. The short form no longer says "only", and points at §29 rather than restating it. |
| §29 "Where it lives": an entry the offload wrote holds a `json` tag's content; "Whose content is lost" says what else does (`:2047`) | §29 `:2059`–`:2063` | True, and tidied as the ledger row asked. |
| §29 "Write / derive path": the endpoints *took* a value, and "now refuse every caller"; "Don't offload, on any instance" stays (`:2053`) | the handler | True. |
| §29 "What its routes do now": 410, closed, nothing changes; anyone else turned away first with 401 or 403 (`:2056`) | the handler; G1 to G4; the probe | True, but not "whatever the request holds" for a body that isn't JSON (non-blocking 2). |
| Same bullet: "their place in the route table, ahead of `POST /api/tapestry-key/:key`" (`:2056`) | `routeAccess.js:26–27`, `:472`, `:477–478`; `index.js:380–387` | Not as written (non-blocking 1). |
| Same bullet: the buttons are gone; `public/kg/` still has both, and the routes refuse it; both pages still say inline or offloaded, and what a backup does (`:2056`) | the pages; `public/kg/assets/index-DeRPuVlD.js` (both `fetch` calls and both buttons are in it) | True. |
| "Whose content is lost", the backup clause: "a backup has the JSON of each node whose `json` tag was inline when the backup was made, as it was then" (`:2063`) | the ledger row's wording; `_store.js:26` (the backup is a Neo4j dump, so an offloaded tag is in it only as its pointer) | Verbatim, and true. |
| The first obligation's status: the routes refuse; "Whose content is lost" says what else holds an earlier offload's entry; no instance read has one (`:2078`) | `:2059`–`:2063`; "Where the instances stand" at `:2071` | True. |
| "A rebuild touches the cache table only", status: two places write to the store, the derive step and `POST /:key`; seed-firmware's refresh and the publish hook remove (`:2082`) | Every module that loads the store, read for calls other than reads: `put` at `src/lib/tapestry-derive.js:130` and `src/api/tapestry-key/index.js:190`; `remove` at `src/api/strfry/tapestryBrainWrite.js:115` and `src/operations/catalog/lifecycle/_seed.js:728` | True. |
| "Nothing lives only in the cache table", status (`:2088`) | as above | True. |
| The open list: "closed for good, or turned into a write to the value table"; until the owner decides, both refuse (`:2102`) | ADR 0001, Decision 13 (e) | True. It decides nothing. |
| The API reference: both routes answer 410 with `ErrorResponse` and no 2xx, keep 401 and 403, say closed, and point at BIBLE §29, "Write / derive path" (`src/api/openapi.yaml:5325–5368`) | the handler; `ErrorResponse` at `:6647`; the section heading at `BIBLE.md:2053` | True. |
| README step 8 quotes the Dashboard: "168 of 2045 nodes need a tapestryKey" and "All 259 JSON tags are inline in Neo4j"; "click its blue button"; the second line needs nothing (`README.md:130–135`) | `Dashboard.jsx:607` and `:665` as they render; the button is "Initialize N", `btn btn-primary`, at `:618–627` | True. It names no "Offload N tags". |
| The ledger row is closed: `**Status:** DONE`, `**Done:**` filled, body kept (`ledger/2026-12-01-offload-can-lose-node-content.md:6–7`) | OPEN.md, "How to use this ledger": "Close a row" | Done as the rules say. |
| The epic lists story 4 and drops the "To come" bullet (`engineering-team/epics/tapestry-lmdb-protocol.md:24–26`) | the file | True. |
| The comments: `index.js:207–223`, `Dashboard.jsx:652–653`, `NodeOverview.jsx:35–36`, `test/helpers/seedFirmwareFixtures.js:47–49` and `:449–451`, `test/tapestry-key-put-await.test.js:12–13` | the code each describes | True. `index.js:219–220` places the guard where it is: the registration order. |

## ADR adherence

- [x] **Files and layering.** ADR 0001 has no implementation notes for this story. The ledger row's fix shape ("both buttons go or are disabled, and both routes refuse") is followed, with the buttons removed, as the owner chose. The refusal sits in the API module, the route table is unchanged, and the pages only display.
- [x] **Decisions 9 and 13 (e).** No one offloads, the owner included, and what the offload becomes stays open in BIBLE §29 (`:2102`). The routes keep their paths and refuse. They are neither closed for good nor turned into a write to the value table.
- [x] **Decision 10.** `POST /api/tapestry-key/:key` is untouched, as the story's Out of scope says.
- [x] **No new dependencies.** `package.json` is unchanged; D1's `js-yaml` was already one (`package.json:77`).

## Concept-graph integrity

- [x] Handles: none touched.
- [x] No concept or firmware definition changes (nothing under `firmware/` in the diff), so no reinstall, as the story says.
- [x] New code reads no concept, so `/summaries` doesn't apply.

## Things tests can't catch

- [x] No secrets. The test pubkeys are made up (`'a1'.repeat(32)` and the like), and there is no SBA pubkey literal.
- [x] No debug logging added. The children silence `console`.
- [x] No commented-out code, and nothing dead left behind.
  - The removed handlers took their imports with them (`toLmdbRef`; `useAuth`), and no other module imported either handler at the base (`git grep handleOffload 2dac868c1`).
  - `NodeOverview.jsx`'s unused `useCallback` import is as it was at the base.
- [x] Error paths. The refusal can't fail. A body that isn't JSON is non-blocking 2.
- [x] Concurrency. The handler keeps no state.
- [x] Security. Who may call is unchanged (G4). `POST /api/tapestry-key/:key` was probed (non-blocking 3).

## House rules check

- [x] Concept Graph API authority respected: no concept read or written.
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence *(when the story traces to a PRD)*

- [x] Not applicable: the book has an acceptance frame and no PRD.

## Findings

### Blocking

None.

### Non-blocking

1. **BIBLE.md:2056** — "The routes keep their paths and their place in the route table, ahead of `POST /api/tapestry-key/:key`, which would otherwise take a request to either."
   - **The route table has no order that counts.** The BIBLE uses "the route table" for `src/middleware/routeAccess.js` (e.g. `BIBLE.md:778`, `:790`). There the strictest matching entry wins, "so the answer never depends on registration order" (`routeAccess.js:26–27`). Its offload entries (`:477–478`) also sit after `/:key` (`:472`).
   - **What does keep `/:key` from answering** is that `registerTapestryKeyRoutes` registers the two paths first (`src/api/tapestry-key/index.js:380–381`, before `:387`), as the code's own comment says (`:219–220`).
   - **Optional change:** "The routes keep their paths and their entries in the route table, and stay registered ahead of `POST /api/tapestry-key/:key` (`src/api/tapestry-key/index.js`), which would otherwise take a request to either."
2. **BIBLE.md:2056** — "they answer 410, say the offload is closed, and change nothing, whatever the request holds."
   - **Not for a body that isn't JSON.** The app parses JSON before it checks who is calling (`bin/control-panel.js:124`; `authMiddleware` at `:324`). Its one error handler serves only the Open Ranking paths and passes the rest on (`src/api/open-ranking/index.js:37–44`). So such a request never reaches either route: the owner, a direct-local caller and a visitor all got Express's 400, an HTML page, in the probe. It was the same at `2dac868c1`.
   - **AC1 still holds**, since nothing changes. The API reference says only that the routes refuse "whatever the body holds" (`src/api/openapi.yaml:5333`, `:5356`), which stays true.
   - **Optional change:** "whatever JSON the request holds".
3. **src/api/tapestry-key/index.js:387** — a percent-encoded spelling of either path is answered by `POST /api/tapestry-key/:key`.
   - **What the probe got.** `POST /api/tapestry-key/%6Fffload` has the letter "o" percent-encoded, which RFC 3986 §2.3 makes the same URI as `/offload`. Sent as the owner with `{ "data": { "a": 1 } }`, it got 200 from `handlePut`. That put the body in the store under the key "offload" and ran its Cypher write, which on a real graph matches no node, since tapestryKeys are UUIDs.
   - **Why.** Express matches the registered paths before it decodes, then decodes `:key`. It was the same at `2dac868c1`.
   - **The guard's aim holds.** Only the owner, an admin or a direct-local caller reaches `/:key` (`routeAccess.js:472`). They can already store anything under any key there, and it moves no `json` tag's content out of Neo4j. The story leaves that route out of scope.
   - **It falls short of** the story's Notes ("A request to either path must never be answered by that route") and of non-blocking 1's sentence.
   - **Optional:** a ledger row, so that the change to `/:key` with the builds (ADR 0001, Decision 10) covers it.
4. **ui/src/pages/nodes/NodeJson.jsx:419–421** — a node's JSON page still shows an offloaded tag in green ("This tag has been offloaded to LMDB …") and says nothing about a backup.
   - AC3 names only the Overview page and the Dashboard, and the test plan saw this ("Out of scope, seen").
   - **Optional:** a ledger row, so the third page gets the same caution when it is next touched.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*

1. **A slow shared stack turns live-tier skips into FAILs, and the record can't say so.**
   - **What happened.** Five live-tier suites failed in this gate and skipped when run alone minutes later. The shared stack at `:7778`, which serves the main checkout, answered each suite's presence probe and then dropped a later request: a plain GET didn't answer within 30 s during the re-runs.
   - **The cost.** The run reads as 14 failures, 5 more than the nine this machine is known for. Telling them from a regression took nine single-suite runs, a stack probe and a look at the stack's mounts.
   - **The rows it belongs with.** It is the family of `2026-09-20-live-tier-fails-on-stale-stack`, which is about a stack serving another branch, and of staging's `2026-12-04-co-tenant-gate-load-fails-suites`, which is about co-tenant load. Today's case is a third cause: the stack answers, then doesn't. A note on one of those rows may serve better than a new row.

## Verdict

**PASS**

## On PASS (same commit)

The session applies these. The reviewer leaves them unticked.

- [ ] Story `**Status:**` flipped to `Done` in place.
- [ ] Completion detection performed; the result and any book arithmetic recorded in the run journal (Direction) or the chat (human-gated) — never in this file. `/close-book` offered if the book looks complete.

## Re-check (2026-12-04)

Commit `2c6c4d1e7`, on top of this review's `9527eb0dd`, changes one line, `BIBLE.md:2056`, and nothing else (`git show --stat`: one file, one insertion, one deletion). It takes the wording that non-blocking 1 and 2 offered. Read only: no gate run for a one-line prose change, and no request to any instance.

1. **Non-blocking 1 holds.** "The routes keep their paths and their entries in the route table, and stay registered ahead of `POST /api/tapestry-key/:key` (`src/api/tapestry-key/index.js`), which would otherwise take a request to either."
   - The entries are there, unchanged: `src/middleware/routeAccess.js:477–478`, both `OWNER_ACTION`, with `/:key` at `:472`. The table claims no order (`:26–27`), and the sentence no longer gives it one.
   - Registration order is what holds `/:key` off: `index.js:380–381`, before `:387`. No other module registers those paths (`src/api/index.js:747–749` registers this one), and no route in `src/` or `bin/` has a catch-all, param-first or regex path that could take them first.
   - The percent-encoded spelling in non-blocking 3 is untouched by this, and stands as written there.
2. **Non-blocking 2 holds for every body a caller in the repo sends, but still overstates for one kind of JSON.** "…and change nothing, whatever JSON the request holds."
   - **True** for a JSON object or array, and for an empty body. The malformed body that non-blocking 2 found is no longer claimed, since it isn't JSON.
   - **True too for a body of another content type,** such as `text/plain`. `express.json()` doesn't parse it (`node_modules/body-parser/lib/types/json.js:120–124`), the body stays `{}` (`:108`), and the route answers 410. That is not an overstatement.
   - **Not true for JSON the parser refuses.** It refuses it before auth (`bin/control-panel.js:124`, `authMiddleware` at `:324`), so for anyone, the owner included:
     - a bare JSON value sent as `application/json` (`42`, `"x"`, `true`, `null`) gets 400 from strict mode (`json.js:81–88`, `node_modules/body-parser/lib/read.js:128–133`);
     - a charset that isn't UTF gets 415 (`json.js:127–135`);
     - a `Content-Encoding` other than gzip, deflate or identity gets 415 (`read.js:180–184`);
     - a body over 100 MB gets 413 (`node_modules/raw-body/index.js:162–163`, `:259–260`).
   - **The unchanged sentence before it has the same gap.** "Anyone else is turned away first, as before, with 401 or 403." A visitor who sends one of those bodies gets the parser's 400, 413 or 415 instead. The first pass marked that claim true; it should have tied it to non-blocking 2.
   - **What the probe got.** An in-process probe confirmed each case. It ran the app's two parsers, with its options and in its order, ahead of a stub route on a scratch path, and called no tapestry-key route.
     - 410: an object, an array, an empty body, and `text/plain`, octet-stream, form and untyped bodies.
     - 400: each bare value, and a malformed body.
     - 415: `charset=latin1`, and `Content-Encoding: br`.
     - 413: an array over 100 MB.
   - **Still non-blocking.** Nothing changes in any of these cases, so AC1 holds. Every caller in the repo sends an object or no body: `public/kg/` sends `{ elementId }` to `offload` and nothing to `offload-all`, and G3's four bodies are objects or empty.
   - **Optional, exact:** "whatever body the app's parsers accept" here, and for the sentence before it, "(a body the parsers refuse gets their 400, 413 or 415 first, from anyone)". Leaving both as they are is also reasonable, since no caller reaches the gap.
3. **Round 2 holds.** `424349c39`, on top of `2c6c4d1e7`, again changes only `BIBLE.md:2056` (one file, one insertion, one deletion). It takes the optional wording for the first sentence. It gives the parsers' refusals a sentence of their own instead of the parenthetical: "A body the parsers refuse gets their 400, 413 or 415 ahead of both, from anyone, as on any route." With that sentence there, the 401-or-403 sentence before it holds as it stands.
   - **Those are the only refusals a client's body can cause, in either parser.** The urlencoded parser's are `node_modules/body-parser/lib/types/urlencoded.js:111` (415), `:163` (413) and `:181` (400). `:286` is the simple parser, which the app doesn't use (`extended: true`, `bin/control-panel.js:125`). The other statuses are `read.js:113`'s 403, which needs a `verify` option the app doesn't set, and raw-body's 500s (`node_modules/raw-body/index.js:179`, `:185`), which no body can cause.
   - **"As on any route" is true.** Both parsers are app-wide and run before auth (`bin/control-panel.js:124–125`, `:324`). Only `cors` is ahead of them (`:117`), and its `origin: true` refuses nothing.

**Verdict unchanged: PASS.**
