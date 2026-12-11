# Story 25: The customer GrapeRank scripts run on the Bolt driver

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0010, which story 22 wrote for the move from `cypher-shell` to the Bolt driver. The fourth of eight
stories in that move, and the first to move scripts; the epic's breakdown is in `docs/loom/`.

## Background

Stories 22, 23 and 24 moved every route handler off `src/lib/cypher-shell.js`. Its other callers are scripts. This
story moves two of them, the child scripts of the customer GrapeRank run: 4 calls to `runCypherShellSync` in 2 files
under `src/algos/customers/personalizedGrapeRank/`.

| File | Call | What it does |
|---|---|---|
| `initializeScorecards.js` | `checkOwnerReachable` | reads the length of the shortest `FOLLOWS` path, at most 3 hops, from the customer to the owner; 30 s timeout, 1 MB buffer |
| `initializeScorecards.js` | `loadScorecardsFromNeo4j` | reads the customer's scores from `NostrUserWotMetricsCard` nodes; 300 s, 500 MB |
| `initializeScorecards.js` | `loadOwnerScorecards` | reads the owner's scores from `NostrUser` nodes; 300 s, 500 MB |
| `updateNeo4jWithApoc.js` | `updateNeo4jWithApoc` | writes the new scores onto the customer's cards with `apoc.periodic.iterate`; no timeout, 10 MB |

### Who runs them

`src/algos/customers/personalizedGrapeRank/personalizedGrapeRank.sh` runs both with `node`, as
`initializeScorecards.js <pubkey> <id> <name> [warmStart]` and `updateNeo4jWithApoc.js <pubkey> <id> <name>`, and
reads only their exit codes: 0 goes on, anything else emits a `TASK_ERROR` event and exits 1. It is a step of the
customer's score update (`updateAllScoresForSingleCustomer.sh`), the task `calculateCustomerGrapeRank` names. The
files they leave are read downstream: `calculateGrapeRank.js` reads `scorecards_init.json`, the task timeline reads
the `initialize_scorecards_summary` event, and `debugApocStall.sh` reads the update file in Neo4j's import folder.

### What the calls do today

- **`initializeScorecards.js`** writes `scorecards_init.json` in the customer's temp folder: the customer at
  `[1, 1, 1, 9999]`, and every pubkey of `ratees.csv` at a seed score or `[0, 0, 0, 0]`. With `warmStart` it seeds
  from the customer's own scores; with none, from the owner's when the customer is the owner or when the owner is
  within 3 hops; otherwise it starts cold. Each read first reads `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD` from
  `/etc/brainstorm.conf` through `source` and, with one empty, reads nothing (cold start).
- **The score reads hold the whole answer as text.** Each prints every row in `--format plain`, up to 500 MB, and the
  script splits it into lines and each line at commas and tabs, strips outer quotes, and keeps
  `[parseFloat(v) || 0, …]` under the first value.
- **The customer id and the pubkeys are written into the query text**: `{customer_id: ${customerId}}` from the
  command line, `{pubkey: '${customerPubkey}'}` from the command line and `'${ownerPubkey}'` from the conf.
- **A failed read** is a `CypherShellError` with the message `cypher-shell failed (<label>): <reason>`. A failed
  reachability check prints `shortestPath query failed: <message>` and starts cold. A failed score read is caught by
  the warm start, which prints `Warm start failed, falling back to cold start: <message>`, puts the message in the
  event's `warm_start_error`, and starts cold. The script still exits 0.
- **`updateNeo4jWithApoc.js`** reads the conf the same way and exits 1 with one empty, writes
  `graperank_updates_<name>.json` into `/var/lib/neo4j/import`, writes the `apoc.periodic.iterate` statement to
  `updateNeo4j.cypher` in the temp folder, and runs that file. The customer id is written into the inner statement and
  the update file's name into the outer one. On success it logs `cypher-shell`'s output and removes the update file;
  on failure it logs `Error executing APOC update: <message>`, `Error updating Neo4j: <message>` and the stack, and
  exits 1. Each line goes to stdout and to `updateNeo4jWithApoc.log`.
- **Both end with `process.exit`** on their failure paths, and `initializeScorecards.js` on a missing `ratees.csv`.

## User-facing description

As an operator whose instance computes customers' GrapeRank scores, I want the customer scripts to read and write
Neo4j over the driver's connection, streaming the score reads, so that a warm start doesn't build up to 500 MB of text
per read, no value from the command line or the conf is read as Cypher, and the scripts start no JVM per query.

## The change

ADR 0010 sets each choice, with its amendment of this story for the stream's timeout, the APOC call, the conf reads,
the close and the stand-in's preload form; this section says how each applies here.

- **Reads go through the driver.** Each file reaches the helper through a `driver()` function that requires it when
  called (Decision 9).
  - The reachability check is one `runCypher` call with `{ timeout: 30000 }`. The hops are the first row's `hops` when
    it is a whole number, and `null` otherwise or with no row, as the text's second line gave.
  - Each score read is one `streamCypher` call with `{ timeout: 300000 }`. Each row is handed to the script as it
    comes, and the script keeps `[influence, average, confidence, input]` under the row's `pubkey`, each value through
    `parseFloat(v) || 0` as before, which gives the same number for a number, `0` for `null` and the old answer for a
    string. A row whose `pubkey` is not a string of at least one character is skipped.
- **Query texts are constants**, named in `initializeScorecards.js`:
  - `OWNER_REACHABLE`: `MATCH p = shortestPath((c:NostrUser {pubkey: $customerPubkey})-[:FOLLOWS*..3]->(o:NostrUser {pubkey: $ownerPubkey})) RETURN length(p) AS hops`.
    The 3 comes from `OWNER_SEED_MAX_HOPS`: the bound of a variable-length pattern can't be a parameter.
  - `OWNER_SCORES`: `MATCH (u:NostrUser) WHERE u.influence IS NOT NULL RETURN u.pubkey AS pubkey, u.influence AS influence, u.average AS average, u.confidence AS confidence, u.input AS input`,
    the text it has.
  - `CUSTOMER_SCORES`: `MATCH (u:NostrUserWotMetricsCard {customer_id: $customerId}) WHERE u.influence IS NOT NULL RETURN u.observee_pubkey AS pubkey, u.influence AS influence, u.average AS average, u.confidence AS confidence, u.input AS input`.
- **The score update is one write.** `updateNeo4jWithApoc.js` runs `APOC_UPDATE` with one `writeCypher` call, a write
  session, with no timeout, as it had none (Decision 6), and with the parameters `file` and `customerId`.
  `APOC_UPDATE` is the statement it writes today, without its trailing semicolon, with `apoc.load.json($file)` in the outer statement,
  `{customer_id: $customerId}` in the inner one, and `params: {file: $file, customerId: $customerId}` added to the
  procedure's config: the two statements are strings, which the outer query's parameters don't reach, and APOC hands
  `params` to both. `file` is `file:///graperank_updates_<name>.json`, the name it has. It logs
  `Result: <the row as JSON>`.
- **The customer id is a Neo4j integer.** `customerId` is `wholeNumber(n)` (Decision 5) of the command-line id when
  that is 1 to 15 digits; the cards store it as an integer, as the old literal was. Any other id throws a `TypeError`
  before the call, so no read or write is sent, and the failure path below takes it.
- **`updateNeo4j.cypher` goes.** The file existed to hand the statement to `cypher-shell`; nothing else reads it, and
  the `Cypher command:` log line still shows the statement.
- **Failures are fixed sentences** (Decision 7). Each read and the write reject with `fixedFailure(label, err)`, their
  labels the ones they have: `owner reachable`, `customer scores`, `owner scores`, `apoc score update`. The lines that
  print them keep their words, so they read `shortestPath query failed: owner reachable failed: <reason>`,
  `Warm start failed, falling back to cold start: customer scores failed: <reason>`,
  `Error executing APOC update: apoc score update failed: <reason>` and `Error updating Neo4j: apoc score update
  failed: <reason>`, and the event's `warm_start_error` holds `customer scores failed: <reason>`. The stack logged
  after the last is the `FixedFailure`'s own.
- **The scripts' work is `async function main()`** (Decision 8), run as
  `main().catch(fail).then(closeDriver).catch(logClose)`: `fail` writes `logFailure(label, err)` and sets
  `process.exitCode = 1`, with the labels `initialize scorecards` and `apoc score update`; `logClose` writes
  `logFailure('close the driver', err)` and leaves the exit code. Neither file calls `process.exit`. Every path that
  called it sets `process.exitCode = 1` and returns, with the line it printed. `updateNeo4jWithApoc.js`'s usage check
  and the set-up of its log folder move into `main`, in the order they have.
- **The conf is read as it is** (the amendment). Both scripts keep their `source` reads of `NEO4J_URI`, `NEO4J_USER`
  and `NEO4J_PASSWORD`, which `test/config-parse-leak.test.js` checks, as the gate in front of the driver: with one
  empty, `initializeScorecards.js` reads nothing and starts cold, and `updateNeo4jWithApoc.js` prints its line and
  exits 1, as now. `updateNeo4jWithApoc.js` still logs the address and user. The driver takes its credentials from the
  helper's reader of the same conf. `initializeScorecards.js` keeps its `source` read of `BRAINSTORM_OWNER_PUBKEY`.
- **`cypher-shell` leaves these files.** Neither requires `src/lib/cypher-shell.js`; `connectionOf` goes.
- **The helper.** `streamCypher(cypher, params, onRecord, txConfig)` passes `txConfig` to `session.run`, as
  `runCypher` does (the amendment). Its one caller today, `_system.js`'s `cypherEach`, gives none and keeps none.

## Where outputs change

- **A failure line names the read in the helper's words**: `<label> failed: <reason>` where it was
  `cypher-shell failed (<label>): <reason>`, in the lines above and in `warm_start_error`.
- **`updateNeo4jWithApoc.js`'s `Cypher command:` line shows `$file` and `$customerId`**, and its `Result:` line shows
  the row as JSON, where both showed text. Its `Update statistics:` line goes: it went out only when the last line of
  `cypher-shell`'s output held `|`, which the plain format, the one `cypher-shell` gives when its output is not a
  terminal, never holds.
- **`updateNeo4j.cypher` is no longer written** in the customer's temp folder.
- **The helper's conf reader writes its lines** the first time a script reaches Neo4j: `Reading config for <key> from
  <path>` and `Found <key> (quoted)` for `NEO4J_USER`, `NEO4J_PASSWORD` and `NEO4J_URI`, key names only
  (security-auth-exposure #9). A cold start, which reaches no Neo4j, writes none.
- **A score row with no pubkey is skipped.** The old parse kept a `NULL` pubkey under the key `NULL`, which counted in
  the `loaded N existing scores` line and could decide between the customer's scores and the owner's. No ratee is
  `NULL`, so `scorecards_init.json` is the same.
- **An error the script doesn't catch** ends with one `[failure]` line where Node printed the error and its stack:
  `updateNeo4jWithApoc.js` failing to set up its log folder, for one. The exit code is 1, as it was.
- **A customer id that isn't a whole number** sends nothing to Neo4j. The warm start falls back with `customer scores
  failed: unexpected`, and the update exits 1 with `apoc score update failed: unexpected`; before, Neo4j refused the
  text and the reason was `exit 1`.
- **A timed-out read ends in Neo4j.** Neo4j ends the transaction when its timeout passes, where Node killed
  `cypher-shell` and Neo4j could go on. The reason is `timed out` in both.

## Acceptance criteria

- [x] **AC-1 No Neo4j child process.** While either script runs, in every case of the suite, no child process runs
      `cypher-shell`. Neither file requires `src/lib/cypher-shell.js` or names `runCypherShell`, and each requires
      `src/lib/neo4j-driver.js` only inside a function.
- [x] **AC-2 The reads go through the driver, with constant queries.** The reachability check is one `runCypher` call
      with `{ timeout: 30000 }` and each score read one `streamCypher` call with `{ timeout: 300000 }`, each query
      equal to its text in "The change". No other driver function is called by `initializeScorecards.js` but
      `closeDriver`.
- [x] **AC-3 The reads find what the old texts found.** On the Cypher engine, over a graph of cards of two customers
      and users, with and without `influence`, each score query with its parameters gives the rows the old text gives
      with the values written in. The reachability query with its values written in is the text story 13 recorded.
- [x] **AC-4 Same outputs and scorecards for the same rows.** For each case the suite recorded from the code before
      this story (warm start from the customer's scores, from the owner's within 3 hops, as the owner, with the owner
      out of reach, with no owner in the conf, with a conf value empty; cold start; `ratees.csv` missing; the update's
      success, its scorecards missing, its conf value empty, and its usage error), the script on the driver stand-in,
      given as rows what the `cypher-shell` stand-in printed, gives the same exit code, the same lines on stdout and
      stderr, the same `scorecards_init.json`, events and log file, and leaves the same files, but for the lines
      "Where outputs change" names.
- [x] **AC-5 Streaming bounds memory.** The two score reads reach the script only through `streamCypher`'s callback.
      The helper's `streamCypher`, run against a fake of the package's `driver()`, opens a read session, passes its
      `txConfig` to `session.run`, hands each record on before the result completes, never awaits the result whole,
      and closes the session.
- [x] **AC-6 Values are parameters.** The customer's and the owner's pubkeys reach the reachability read as
      `customerPubkey` and `ownerPubkey`; the customer id reaches the customer's score read and the update as a Neo4j
      integer equal to the command-line id; the update file's name reaches the update as `file`. No query text holds
      any of them. A customer id that isn't 1 to 15 digits sends no read and no write.
- [x] **AC-7 The score update is one write.** `updateNeo4jWithApoc.js` makes one `writeCypher` call with no
      transaction config. Its text, with the parameters' values written in and the `params` entry taken out, is the
      statement the old code wrote to `updateNeo4j.cypher`, without its trailing semicolon.
- [x] **AC-8 The driver is closed on every exit path.** In every case of the suite, failures included, the script's
      last driver call is `closeDriver`, and the script ends while the stand-in holds the event loop open until the
      driver is closed. Neither file calls `process.exit`.
- [x] **AC-9 Failures are fixed sentences.** For each driver failure kind (sign-in refused, Neo4j unreachable,
      database error, timed out) at each read, the warm start falls back to a cold start with its line and
      `warm_start_error` naming `<label> failed: <reason>`, and the script exits 0; at the update, the script exits 1
      with its lines naming `apoc score update failed: <reason>`. No line, log file, event or file left holds text
      from the driver's error.
- [x] **AC-10 The conf is read as the config suites allow.** Both files keep their `source` reads, with bash's stderr
      ignored and only `.status` logged; `test/config-parse-leak.test.js`, `test/config-source-stderr.test.js` and
      `test/graperank-shared-csv-race.test.js` pass unchanged.
- [x] **AC-11 The lists shrink.** Story 13's suite holds none of the 4 sites, the two scripts' cases or anything only
      they used, and its fixture none of their texts; it passes. `known.json` held no entry for these files, so its
      ceiling stays at 278 sites in 134 files, and the failure-answers scan passes.
- [ ] **AC-12 Live check.** On a running instance with this change, `calculateCustomerGrapeRank` runs to the end for
      a customer, with a warm start, and writes the same scorecards as before. No instance image is built on the
      development machine, so this runs in the epic's measurement record (the last story of the breakdown in
      `docs/loom/`).
- [x] **AC-13 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`. Gate run `20261211T181942Z-86370-025c` on 30aaa56d, 11732 passed, 3 failed, 670 skipped,
      614 of 614 suites; the three failures are `router-stream-limit-on-connect`, which fails the same way on unchanged
      staging on macOS (BSD `sed`).
- [x] **AC-14 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `test/customer-graperank-on-the-driver.test.js`: 29 passed, 0 failed. At the tests commit, before the change, 8
  passed and 21 failed: no case reached the driver, both scripts still started `cypher-shell` and called
  `process.exit`, `streamCypher` gave `session.run` no transaction config, and the warm start read the stand-in's
  default text. The 8 that passed were the 7 cases of AC-4 whose outputs don't depend on what a read answers (no owner
  in the conf, a conf value empty, cold start, and the update's four, whose changed lines AC-4 leaves out and AC-7
  checks), which hold before and after, and the stand-in's own held-loop case of AC-8.
- `test/one-helper-runs-cypher-shell.test.js` 49 passed (AC-11; 55 before, the 6 gone being the 4 sites' AC-2 cases,
  and the AC-5 cases of the two scripts). `test/config-parse-leak.test.js` 11, `test/config-source-stderr.test.js` 4,
  `test/graperank-shared-csv-race.test.js` 13 (AC-10); `test/answer-failure.test.js` 55,
  `test/failure-answers-scan.test.js` 31 with the ceiling at 278 sites in 134 files, `test/failure-answers-handlers.test.js`
  35, `test/failure-answers-walk.test.js` 21; `test/event-sync-on-the-driver.test.js` 31,
  `test/count-routes-on-the-driver.test.js` 28, `test/instance-status-reads-on-the-driver.test.js` 26 and
  `test/operations/lifecycle/migrate-job.test.js` 16, each with none failed. `scripts/harness-lint.sh` is clean.
- AC-12 is owed to the epic's measurement record. AC-13 holds on gate run `20261211T181942Z-86370-025c` (above).
- AC-14: `git diff --name-only` against the base names nothing under the protected paths.
- The review (`engineering-team/reviews/security-auth-exposure/25-customer-graperank-on-the-driver.md`): PASS WITH
  FIXES. 81 mutations on the two scripts and `streamCypher`: 58 killed, 9 equivalent, 14 findings, all of them gaps in
  the tests and none in the code. Each finding now has a case in the new suite (the test plan names them), and each
  case fails with its mutation applied on a copy and passes on the code:
  - Should-fix 1 (A1, the `params` entry taken out): AC-7 now requires the entry once in the procedure's config, every
    `$name` of its two statements as a key of it, and each of its values a parameter the driver was sent.
  - Should-fix 2 (I29, A19, A32): two AC-8 cases, `initializeScorecards.js` with no customer folder and
    `updateNeo4jWithApoc.js` with its log folder failing to be made. Each checks exit 1, the failure line, and that
    `closeDriver` runs with the exit code already set; the stand-in's `closeDriver` record now holds the exit code at
    the close.
  - Should-fix 3 (I32, I33, A23, A33): an AC-8 case with the stand-in's new `closeFails` scenario field, for each
    script and for a failed update: the exit code the work set, one `[failure] close the driver:` line, no unhandled
    rejection and no marker anywhere.
  - Should-fix 4 (D3, a default timeout): an AC-5 case calling `streamCypher` with three arguments, which gives
    `session.run` an `undefined` config.
  - Nits 1 and 4 (I13, I15): an edge case with an empty-string pubkey and a score given as a string. Nit 2 (I21): an
    edge case where the customer is the owner and a conf value is empty. Nit 3 (A20, A21): an AC-4 case comparing the
    log folder's set-up commands with the old code's.
- After the review's fixes, `test/customer-graperank-on-the-driver.test.js` 36 passed, 0 failed (29 before them);
  `test/one-helper-runs-cypher-shell.test.js` 49, `test/config-parse-leak.test.js` 11,
  `test/config-source-stderr.test.js` 4, `test/event-sync-on-the-driver.test.js` 31,
  `test/count-routes-on-the-driver.test.js` 28, `test/instance-status-reads-on-the-driver.test.js` 26,
  `test/failure-answers-scan.test.js` 31 and `test/operations/lifecycle/migrate-job.test.js` 16, each with none failed.
  `scripts/harness-lint.sh` is clean.

## Decisions beyond ADR 0010

ADR 0010's amendment of this story records the first four.

- **`streamCypher` takes a transaction config.** Decision 6 keeps the score reads' 300 seconds, and the helper's
  streaming read took no transaction config.
- **`apoc.periodic.iterate` goes through `writeCypher` on its own**, with its values in its `params` config.
- **The scripts keep their conf reads as the gate**, and the driver reads its credentials from the conf itself.
- **A failed close is logged and leaves the exit code.**
- **`updateNeo4j.cypher` goes.** The product owner may want it kept for whoever reads it by hand (Open questions).
- **A score row with no pubkey is skipped**, where the old parse kept it under `NULL`.
- **The update is sent without its trailing semicolon.** `cypher-shell` read the semicolon as the end of a statement;
  the driver is given one statement, as `executeCypher` strips its statements' semicolons (Decision 1).

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **The owner's GrapeRank scripts** under `src/algos/personalizedGrapeRank/`, and the customer scripts that don't call
  the helper (`calculateGrapeRank.js`, `interpretRatings.js`, `updateNeo4j.js`).
- **`debugApocStall.sh` and `recoverApocStall.sh`**, which run `cypher-shell` themselves (story 16 took their
  passwords off the command line).
- **The password the scripts still read** only to check that it is set.
- **The other `cypher-shell` calls** and the helper itself: the stories after this one.
- **Anything under the protected paths** in AC-14.

## Follow-ups

- **A presence check that reads no value.** The scripts' gate reads `NEO4J_PASSWORD` into the process to see that it is
  set; `[ -n "$NEO4J_PASSWORD" ]` would answer the same without the value.
- **One conf reader.** The scripts read the conf through `source` and the driver through `getConfigFromFile`, which can
  differ on a line bash reads and the pattern doesn't. The helper could expose whether it has credentials.
- **The update exits 0 when every batch fails.** With `errorHandler: 'IGNORE_AND_LOG'`, `apoc.periodic.iterate`
  reports failed batches in its row, which the `Result:` line logs, and the script exits 0, as it did before this
  story. It could exit 1 when `failedBatches` is more than 0 (the review's note 2 for the product owner).

## Open questions

- **`updateNeo4j.cypher`.** This story stops writing it, as nothing reads it. The product owner may want it kept, with
  the parameters written as comments, for someone running the update by hand.

## Phase path

Refactor, Standard strictness: Planning → Architecture (ADR 0010 and its amendments) → Test Design → Implementation →
Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
- Test plan: `engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`
