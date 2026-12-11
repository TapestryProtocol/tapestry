# Story 23: The count routes run on the Bolt driver

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0010, which story 22 wrote for the move from `cypher-shell` to the Bolt driver. The second of eight
stories in that move; the epic's breakdown is in `docs/loom/`.

## Background

Story 22 moved event sync to the driver and wrote ADR 0010, which sets how every later story moves its calls. This
story moves the count reads: 8 calls to `runCypherShell` in 7 files, all behind public GET routes.

| File | Route | Label | What it counts |
|---|---|---|---|
| `src/api/algos/hops/queries/hops-count.js` | `GET /api/hops-count` | `count hops` | users with `hops <= threshold`, threshold from `?threshold` (`parseInt`, default 1) |
| `src/api/algos/graperank/queries/influence-count.js` | `GET /api/influence-count` | `count influence` | users with `influence >= threshold`, threshold from `?threshold` (`parseFloat`, default 0.5) |
| `src/api/lists/queries/blacklist-count.js` | `GET /api/blacklist-count` | `count blacklist` | users with `blacklisted = 1` |
| `src/api/lists/queries/whitelist-preview-count.js` | `GET /api/whitelist-preview-count` | `count whitelist preview` | users the whitelist would hold, from `?influence`, `?hops`, `?logic` and `?blacklist` |
| `src/api/lists/listStatus.js` | `GET /api/list-status` | `count blacklist` | users with `blacklisted = 1` |
| `src/api/ranking/rankingStatus.js` | `GET /api/ranking-status` | `count verified users` | users with `influence >= 0.05` |
| `src/api/network/networkStatus.js` | `GET /api/network-status` | `count users by hops` | users at each hops value from 0 to 10, and at 999 or none (12 calls) |
| `src/api/network/networkStatus.js` | `GET /api/network-status` | `count follows network` | users with `hops < 100` |

`GET /api/instance-status` calls the last three handlers in the same process, with a response that has only `json`.

### What the calls do today

- **The query is text with the request's values in it.** hops-count writes `n.hops <= ${threshold}`, influence-count
  `n.influence >= ${threshold}`, and whitelist-preview-count both. A threshold that doesn't parse is `NaN`, and `NaN`
  goes into the text, as does `Infinity`.
- **The count comes from text.** Each caller reads `cypher-shell`'s stdout with `stdout.match(/(\d+)/)` and `parseInt`.
  When nothing matches, the four count routes answer `{ success: false, error: 'Failed to parse user count from Neo4j
  response' }`, and the three status routes leave the count at 0.
- **No timeout.** None of the 8 calls gives `cypher-shell` one.
- **A gate in front.** The four count routes and the list status ask `systemctl is-active neo4j` first, then check for a
  password, and answer without a query when either fails. The ranking and network status check for a user and a
  password. These checks stay as they are.
- **Failures.** Story 14 gave the four count routes their fixed sentences. They answer 200 with `{ success: false,
  error }` and log the helper's error with `console.error`. The three status routes log it and answer with the count at
  0. None of the 7 files has an entry in `test/fixtures/failure-answers/known.json`.

### What whitelist-preview-count counts

The route builds `n.influence >= I AND n.hops <= H` or `n.influence >= I OR n.hops <= H` from `?logic`, and with
`?blacklist=true` appends `AND (n.blacklisted IS NULL OR n.blacklisted = 0)`. Cypher binds `AND` tighter than `OR`, so
the OR form reads `influence >= I OR (hops <= H AND not blacklisted)`: a blacklisted user above the influence threshold
is counted. `src/algos/exportWhitelist.sh`, which writes the whitelist this route previews, puts the two conditions in
parentheses before it appends the blacklist clause, so the export leaves that user out. The preview can count more
users than the whitelist will hold. This story keeps what the route counts and lists the difference under Follow-ups
for the product owner.

## User-facing description

As a person who reads an instance's counts, from the lists, ranking and network pages or the instance status, I want
each count read over the server's open connection to Neo4j with the request's values sent as parameters, so that a
count takes one round trip, a threshold can't change the query, and a bad threshold is answered plainly.

## The change

ADR 0010 sets each choice; this section says how each applies here.

- **Reads go through the driver.** Each of the 8 calls becomes one `runCypher` call, a read session, with
  `{ timeout: 15000 }`. The driver helper is required inside each file's `driver()` function, never when the file
  loads (Decision 9).
- **Query texts are constants.** Each file names its queries:
  - hops-count: `MATCH (n:NostrUser) WHERE n.hops <= $threshold RETURN count(n) AS userCount`
  - influence-count: `MATCH (n:NostrUser) WHERE n.influence >= $threshold RETURN count(n) AS userCount`
  - blacklist-count and list status: `MATCH (n:NostrUser) WHERE n.blacklisted = 1 RETURN count(n) AS userCount`
  - whitelist-preview-count, four texts, one for each of `AND` and `OR` with and without the blacklist clause, each
    with `$influence` and `$hops`, in the order and grouping the route builds today
  - ranking status: `MATCH (n:NostrUser) WHERE n.influence >= 0.05 RETURN count(n) AS verifiedCount`
  - network status: `MATCH (n:NostrUser) WHERE n.hops = $hops RETURN count(n) AS count` for 0 to 10,
    `MATCH (n:NostrUser) WHERE n.hops = 999 OR n.hops IS NULL RETURN count(n) AS count` and
    `MATCH (n:NostrUser) WHERE n.hops < 100 RETURN count(n) AS count`
- **Whole numbers go as Neo4j integers.** `src/lib/neo4j-driver.js` gains `wholeNumber(n)`, which returns
  `neo4j.int(n)` for a safe integer and throws a `TypeError` for anything else (Decision 5 names this story to add it).
  The hops thresholds and the network status's hops values go through it. The influence thresholds go as JavaScript
  numbers, which the driver sends as floats.
- **A threshold that isn't a number answers 400.** Before anything else, hops-count answers 400 when its threshold is
  not a safe integer after `parseInt`, influence-count when its threshold is not a finite number after `parseFloat`, and
  whitelist-preview-count when either of its values fails the same test. The body is the route's own shape,
  `{ success: false, error }`, with a fixed sentence. The parsing stays as it is, so every value that answered before
  answers the same.
- **Counts come from the row.** A route reads `rows[0].<alias>`, a number through the helper's `toJS`. A count is used
  when it is a whole number of 0 or more. Otherwise, or when there is no row, a route answers what it answered when the
  regex found nothing: the four count routes their parse sentence, the status routes the count left at 0.
- **Failures.** The four count routes answer through `answerFailure`, with status 200, their body
  `{ success: false, error }` and the sentences they have. The status routes log through `logFailure` with the labels
  in the table, keep the count at 0, and answer as before. No error object reaches `console.error`.
- **The gate stays.** The `systemctl` check and the user and password checks run in front of each query, unchanged. The
  driver itself does not check for an empty password.
- **`cypher-shell` leaves these files.** None of the 7 files requires `src/lib/cypher-shell.js`. The helper keeps its
  other callers until the stories after this one.

## Acceptance criteria

- [x] **AC-1 Reads go through the driver, with constant queries.** Each of the 8 calls is one `runCypher` call with
      `{ timeout: 15000 }` whose query equals the text in "The change". The parameters are `{ threshold }` for
      hops-count and influence-count, `{ influence, hops }` for whitelist-preview-count, `{ hops }` for the network
      status's 11 calls at 0 to 10, and none for the others. No query text holds a value from the request.
- [x] **AC-2 Whole numbers go as integers.** `wholeNumber(n)` is exported by `src/lib/neo4j-driver.js`. It returns a
      Neo4j integer equal to `n` for a safe integer, and throws a `TypeError` for 1.5, `NaN`, `Infinity`, 2^53, `'2'`,
      `null` and `undefined`. hops-count's threshold, whitelist-preview-count's hops and the network status's hops
      reach the driver as Neo4j integers; the influence thresholds reach it as JavaScript numbers. The shared stand-in
      exports the real `wholeNumber`.
- [x] **AC-3 Each route counts what it counted.** On the Cypher engine, over one graph of users, each new query with
      its parameters gives the count the old query text gives with the same values written into it. This holds for
      hops and influence thresholds above, below and at stored values, for the network status's 13 reads, and for each
      of whitelist-preview-count's four forms, the OR form with the blacklist clause included.
- [x] **AC-4 Answers keep their keys and counts.** Given rows holding the counts story 13's suite recorded, each route
      answers the body that suite recorded from the code before story 13, and the instance status's `whitelist`,
      `blacklist`, `grapeRank`, `pageRank` and `followsNetwork` equal the recorded ones.
- [x] **AC-5 No count answers as no match did.** For no row, and for a row whose count is null, negative or a
      fraction, the four count routes answer `{ success: false, error: 'Failed to parse user count from Neo4j
      response' }` with status 200, and the status routes answer with that count at 0.
- [x] **AC-6 A bad threshold answers 400.** hops-count given `abc`, `NaN` or `99999999999999999999`; influence-count
      given `abc`, `Infinity` or `1e400`; whitelist-preview-count given a bad influence or a bad hops. Each answers 400
      with `{ success: false, error }` and its fixed sentence, starts no child process and makes no driver call. Each
      value that answered 200 before (the defaults, `2.7` for hops, `0.5abc` for influence) still reaches the query.
- [x] **AC-7 Failures answer fixed sentences.** For each driver failure kind (sign-in refused, Neo4j unreachable,
      database error, timed out): the four count routes answer 200 with `{ success: false, error }`, the error their
      sentence, and write one line `[failure] <label>: <reason>`; the status routes answer with the failed count at 0
      and write one such line for each failed read. Neither an answer nor any log line holds text from the driver's
      error.
- [x] **AC-8 No child process for Neo4j.** While each route runs, the only child process started is
      `systemctl is-active neo4j`, and only by the routes that started it before. No file of the 7 requires
      `src/lib/cypher-shell.js` or names `runCypherShell`, and loading any of them loads neither helper.
- [x] **AC-9 The gate is as it was.** With `systemctl` answering other than `active`, or with no password, each route
      answers what it answered before and makes no driver call.
- [x] **AC-10 The lists shrink.** Story 13's suite holds none of the 8 sites, their handlers, their route cases or the
      instance status case, and its fixture holds none of their texts or answers; the suite passes, its scan still
      finding no start of `cypher-shell` outside the helper. `known.json` and the scan's ceiling (279 sites in 135
      files) are unchanged, and the scan passes.
- [x] **AC-11 Story 22's suite passes** with the shared stand-in's two additions: the real `wholeNumber` among its
      exports, and a rule's `rows` given as a function of the call's parameters.
- [ ] **AC-12 Live check.** On an instance with this change, each of the 7 routes answers the counts it answered
      before. No instance image is built on the development machine, so this runs in the epic's measurement record
      (the last story of the breakdown in `docs/loom/`).
- [x] **AC-13 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`.
- [x] **AC-14 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `test/count-routes-on-the-driver.test.js`: 28 passed, 0 failed (AC-1 to AC-9 and one control). Before the change,
  3 passed and 25 failed: no read reached the driver, the helper had no `wholeNumber`, and a bad threshold went to
  `cypher-shell` with `NaN` in its text. The three that passed were the old-text check of AC-3 and the two gate
  cases of AC-9, which hold before and after.
- `test/one-helper-runs-cypher-shell.test.js` 69 passed (AC-10); `test/event-sync-on-the-driver.test.js` 31 passed
  (AC-11); `test/failure-answers-scan.test.js` 31, `test/failure-answers-handlers.test.js` 35,
  `test/failure-answers-walk.test.js` 21, `test/answer-failure.test.js` 55 and `test/host-state-reads.test.js` 16,
  each with none failed. `scripts/harness-lint.sh` is clean.
- AC-12 is owed to the epic's measurement record.
- AC-13: gate run `20261211T170100Z-41056-64dd` on 7776c271, 11593 passed, 3 failed, 670 skipped, 608 of 608 suites.
  The three failures are `router-stream-limit-on-connect`, which fails the same way on unchanged staging on macOS
  (BSD `sed`).
- Review: PASS, 91 mutations, 85 killed, 6 argued equivalent (the review in `engineering-team/reviews/`).

## Changes a caller can see

- **A bad threshold answers 400**, with these bodies:
  - `GET /api/hops-count`: `{ "success": false, "error": "The hops threshold must be a whole number." }`
  - `GET /api/influence-count`: `{ "success": false, "error": "The influence threshold must be a number." }`
  - `GET /api/whitelist-preview-count`: `{ "success": false, "error": "The influence must be a number and the hops a
    whole number." }`

  Before, the route asked `systemctl` and sent `NaN` or `Infinity` in the query text, and answered 200 with whatever
  came back. The 400 comes before the `systemctl` check, so a bad threshold answers 400 whether or not Neo4j is running.
- **A count read can time out.** Each read gives up after 15 seconds, where `cypher-shell` waited as long as it took. A
  count route then answers its failure sentence; a status route answers with that count at 0.
- **With Neo4j stopped and `systemctl` still saying `active`**, the reads fail at once with `Neo4j unreachable`, as the
  driver's auto-commit reads are not retried.
- **From a checkout**, where there is no `cypher-shell`, the ranking and network status now reach Neo4j.

The success bodies, the gate's answers and the failure sentences do not change.

## Decisions beyond ADR 0010

- **The reads take 15 seconds.** Decision 6 keeps no timeout for a call site that had none, and these 8 had none. They
  take `{ timeout: 15000 }`, the event reads' value: they are public, the network status runs 13 at once, and the
  instance status runs them again, so a stuck Neo4j with no timeout would hold pooled connections (Option 5C). ADR
  0010's amendment of this story records it.
- **The 400 comes before the gate.** It reads the request alone, so no child process starts for a request the
  route will refuse.
- **A count is a whole number of 0 or more.** That is what `(\d+)` matched. Anything else answers as no match.
- **A rule of the shared stand-in can give its rows as a function of the parameters**, so the network status's 11 reads, which
  share one query text, can each answer their own count.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **What the routes count.** The whitelist preview's grouping stays (Follow-ups).
- **The `systemctl` check.** It starts a child process through a shell and answers "not running" on a host without
  `systemctl`. It is the gate, kept as it is.
- **The two `Promise.all` catches** in the ranking and network status, which answer `error.message`. Every promise they
  wait on resolves, so neither runs. They are left for the story that next edits those files.
- **The other `cypher-shell` calls** and the helper itself: the stories after this one.
- **Anything under the protected paths** in AC-14.

## Follow-ups

- **The whitelist preview counts blacklisted users the whitelist leaves out.** With `logic=OR` and `blacklist=true`
  the preview's `AND` binds to the hops condition alone, where `exportWhitelist.sh` groups the two conditions first.
  Grouping them in the preview would make it count what the export writes. That changes an answer, so it waits for the
  product owner's ruling.
- **A threshold that is a list.** `?threshold=1&threshold=2` reaches `parseInt` as an array and reads as 1, as today.
- **The `systemctl` check without a shell**, with `execFile`.
- **The review's nits.** One shared `countOf` in place of seven copies; `.then().catch()` in the count routes, so a
  throw while reading rows is answered; AC-4's instance-status case calling `handleGetInstanceStatus` itself.
- **Public reads share the driver's pool of 20 connections with the owner's writes.** The overview page sends 15
  reads at once. With Neo4j slow, two page loads at once can make an import wait for a connection. A pool of its own
  for public reads, or one query for the network counts, would stop that.

## Open questions

None.

## Phase path

Refactor, Standard strictness: Planning → Architecture (ADR 0010 and its amendment) → Test Design → Implementation →
Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
- Test plan: `engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`,
  `engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md`
