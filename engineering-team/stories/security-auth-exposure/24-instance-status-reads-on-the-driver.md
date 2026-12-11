# Story 24: The instance status reads run on the Bolt driver

**Status:** Done
**Created:** 2026-12-11
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** ADR 0010, which story 22 wrote for the move from `cypher-shell` to the Bolt driver. The third of eight
stories in that move; the epic's breakdown is in `docs/loom/`.

## Background

Story 22 moved event sync to the driver and wrote ADR 0010. Story 23 moved the count routes. This story moves the
reads behind the Neo4j parts of the instance status: 8 calls to `runCypherShell` in 3 files. After it, no route
handler calls `src/lib/cypher-shell.js`; only scripts do.

| File | Route | What it reads |
|---|---|---|
| `src/api/neo4j/neo4jStatus.js` (`getNeo4jStatus`) | none of its own: `GET /api/instance-status` calls it in the same process, with a response that has only `json` | constraints, indexes, users, relationships, relationships of each of 3 types, relationships of the past hour (6 call sites, 8 reads) |
| `src/api/status/queries/neo4j.js` (`handleNeo4jStatus`) | `GET /api/neo4j-status` | users, relationships of each of 3 types, constraints, indexes (1 call site, 6 reads in turn) |
| `src/api/status/queries/neo4j-constraints.js` (`handleGetNeo4jConstraintsStatus`) | `GET /api/status/neo4j-constraints` | constraint names, names of online indexes (1 call site, 2 reads at once) |

### What the calls do today

- **`getNeo4jStatus`** asks `supervisorctl` or `systemctl` whether Neo4j runs, checks for a user and password, and
  starts its 8 reads at once. Each count comes from `stdout.match(/(\d+)/)`. The relationships of the past hour are
  counted with `WHERE r.timestamp >= ${oneHourAgo}`, a number written into the text. The constraint check is
  `stdout.includes('UNIQUENESS') && stdout.includes('NostrUser') && stdout.includes('pubkey')` over the whole output of
  `SHOW CONSTRAINTS`. The index check is `stdout.includes('INDEX')` over the output of `SHOW INDEXES`. A failed count
  is logged and left at 0; a failed constraint or index read sets that part's status to `error` and logs nothing.
- **The index check never finds an index on Neo4j 5.** The instance runs Neo4j 5.26 (`Dockerfile`). Its `SHOW
  INDEXES` prints the columns `id, name, state, populationPercent, type, entityType, labelsOrTypes, properties,
  indexProvider, owningConstraint, lastRead, readCount`, and the values of `type` are `RANGE`, `LOOKUP`, `TEXT`,
  `POINT`, `FULLTEXT` and `VECTOR`. No column name or value holds `INDEX` in capitals, and an index Neo4j names
  itself is `index_<hex>`, in lower case. The check matched the `INDEX ON :Label(property)` descriptions that
  `db.indexes()` gave on Neo4j 3.5 and 4.0. On Neo4j 5 the instance status answers `indexes: { status: 'missing' }`
  whatever indexes Neo4j holds. The code's own comment says what the check was for: "Check if the expected indexes
  exist".
- **The service check does not hold back the reads.** `getNeo4jStatus` compares `result.service.status` with
  `stopped` right after it starts the service check, before the check has answered, so the status is still
  `checking...` and the reads start whether or not Neo4j runs. Only a missing user or password answers early.
- **`handleNeo4jStatus`** asks the same service check, and with Neo4j running runs its 6 reads one after another
  through a local `executeCypher`. Before each it checks for a password; with none it sets the error sentence and
  hands the next step empty text. The first read that fails answers at once with `{ success: false, status, error }`,
  the status holding what was read so far and `error` the sentence `Could not run a status query against Neo4j.`. The
  answer's `constraints` and `indexes` are the raw text `cypher-shell` printed for `SHOW CONSTRAINTS` and
  `SHOW INDEXES`, where their starting values are `[]`.
- **`handleGetNeo4jConstraintsStatus`** reads constraint names and the names of online indexes at once, through a
  local function named `runCypher` (the driver helper's export has that name). It takes every quoted token of the
  output as a name, and answers which of the names in `expectedNeo4jSchema.js` are missing. The Firmware settings
  page reads it to decide whether Install Firmware is offered. Its failure answer is
  `error instanceof CypherShellError ? QUERY_FAILED : error.message`: the one site of these files on
  `test/fixtures/failure-answers/known.json`. With no password it answers the message of the error it throws itself,
  `Neo4j password not configured (NEO4J_PASSWORD)`.
- **No timeout.** None of the 8 calls gives `cypher-shell` one.
- **From a checkout**, where there is no `cypher-shell`, the constraints route answers "not set up", and
  `docs/DEVELOPMENT.md` lists it among what such a run doesn't do.

### Who reads the answers

A search of `public/`, `ui/src/` and `src/` for the three routes and for the `constraints` and `indexes` keys:

- `public/pages/neo4j-control-panel.html` and `public/pages/control-panel.html` read `GET /api/neo4j-status` and show
  `status.constraints` and `status.indexes`. The first calls `.trim()` on them and parses them as comma-separated
  text into a table; given a list it throws, and the page shows its error line. The second does the same for text and
  joins a list with line breaks inside a `<div>`, where the breaks collapse.
- `public/pages/overview.html` reads `GET /api/neo4j-status` for its counts only; its lines that would show
  constraints and indexes are commented out. Its `updateUI`, which reads the instance status's
  `neo4j.constraints.status` and `neo4j.indexes.status`, is never called.
- `public/components/overviewBar_deprecating/overviewBar.js` reads the instance status's `neo4j.service.status` and
  `neo4j.users.total`.
- `ui/src/pages/settings/FirmwareExplorer.jsx` reads `GET /api/status/neo4j-constraints`, whose keys don't change.

## User-facing description

As a person who reads an instance's Neo4j status, on the control panels, the overview or the Firmware settings page, I
want each read made over the server's open connection to Neo4j, the constraints and indexes listed by name, and the
index check to say whether the indexes are there, so that the status takes one round trip per read, the control panels
show what Neo4j holds, and the index line stops saying `missing` on every instance.

## The change

ADR 0010 sets each choice, with its amendment of this story for the timeout and the `SHOW` commands; this section says
how each applies here.

- **Reads go through the driver.** Each of the 16 reads is one `runCypher` call, a read session, with
  `{ timeout: 15000 }`. `SHOW CONSTRAINTS` and `SHOW INDEXES` only read, so they go through `runCypher` too
  (Decision 3, as the amendment reads it), as `src/pipeline/tagging-edges/graph.js` already runs them in a READ
  session. Each file reaches the helper through a `driver()` function that requires it when called (Decision 9).
- **Query texts are constants**, each named in its file:
  - `getNeo4jStatus`:
    - `SHOW CONSTRAINTS YIELD name, type, labelsOrTypes, properties RETURN name, type, labelsOrTypes, properties`
    - `SHOW INDEXES YIELD name, state RETURN name, state`
    - `MATCH (n:NostrUser) RETURN count(n) AS userCount`
    - `MATCH ()-[r]->() RETURN count(r) AS relationshipCount`
    - `MATCH ()-[r:FOLLOWS]->() RETURN count(r) AS count`, and the same for `REPORTS` and `MUTES`: three texts, since a
      relationship type can't be a parameter
    - `MATCH ()-[r]->() WHERE r.timestamp >= $since RETURN count(r) AS recentCount`
  - `handleNeo4jStatus`:
    - `MATCH (u:NostrUser) RETURN count(u) AS count`
    - `MATCH ()-[r:FOLLOWS]->() RETURN count(r) AS count`, and the same for `MUTES` and `REPORTS`
    - `SHOW CONSTRAINTS YIELD name RETURN name ORDER BY name`
    - `SHOW INDEXES YIELD name RETURN name ORDER BY name`
  - `handleGetNeo4jConstraintsStatus`, its two texts without their semicolons:
    - `SHOW CONSTRAINTS YIELD name`
    - `SHOW INDEXES YIELD name, state WHERE state = 'ONLINE' RETURN name`
- **The hour's start goes as a Neo4j integer.** `$since` is `wholeNumber(Math.floor(Date.now() / 1000) - 3600)`. The
  pipeline stores `r.timestamp` as an event's `created_at`, a whole number of seconds (`apoc.load.json` and the
  reconcile queue's parameters both store it as an integer), so the parameter is one too (Decision 5).
- **Counts come from the row**, as story 23 reads them: a count is used when it is a whole number of 0 or more;
  otherwise, or with no row, it stays at 0, which is what a text with no digits gave.
- **Constraints and indexes are read by name.**
  - `GET /api/neo4j-status` answers `status.constraints` and `status.indexes` as lists of names, in the order the rows
    come: every constraint, and every index whatever its state. With no password they stay `[]`.
  - `getNeo4jStatus`'s constraint check is `ok` when one row is a uniqueness constraint on `NostrUser`'s `pubkey`:
    its `type` holds `UNIQUENESS` (Neo4j 5 writes `UNIQUENESS` or `NODE_PROPERTY_UNIQUENESS`), its `labelsOrTypes`
    holds `NostrUser` and its `properties` hold `pubkey`. Otherwise `missing`.
  - `getNeo4jStatus`'s index check is `ok` when every name in `EXPECTED_INDEXES` (`expectedNeo4jSchema.js`, the
    indexes `setup/neo4jConstraintsAndIndexes.sh` creates) is the name of an index whose `state` is `ONLINE`, and
    `missing` otherwise. This is the check the code's comment describes, and the one the constraints route makes for
    indexes. The state is compared in the handler, so a test sees it without a stand-in for Neo4j's `WHERE`.
  - The constraints route takes the `name` of each row, as it took each quoted token.
- **The control panels show the lists.** `neo4j-control-panel.html` and `control-panel.html` show each name as an
  item of a list, written as text, and `No constraints found` or `No indexes found` for an empty list. Their
  `displayCsvAsTable`, which only these lines used, goes.
- **Failures.**
  - `getNeo4jStatus` logs each failed read through `logFailure` and answers as before: a failed count at 0, a failed
    constraint or index read with that status `error`. Its labels are the ones it has for the counts (`counting
    nostruser nodes`, `counting relationships`, `counting follows relationships`, `counting reports relationships`,
    `counting mutes relationships`, `counting recent relationships`) and two new ones, `instance constraints` and
    `instance indexes`, for the reads that logged nothing. The parse labels go: a row can't fail to parse.
  - `handleNeo4jStatus` answers its first failed read at once through `answerFailure`, label `neo4j status`, with
    status 200 and the body it has: `{ success: false, status, error }`, `error` and `status.error` both
    `Could not run a status query against Neo4j.`, and `status` holding what was read before. No later read runs.
  - The constraints route answers a failed read through `answerFailure`, label `read schema names`, with status 200
    and `{ success: false, error, constraintsTimestamp: 0, status: 'not set up', setupTime: null }`, `error` being
    `Could not read constraints and indexes from Neo4j.` for every error. Its `known.json` entry goes, and the
    failure-answers scan's ceiling drops from 279 sites in 135 files to 278 in 134, in the tests commit.
- **The gate stays.** The service checks, the user and password check of `getNeo4jStatus` and the password checks of
  the two routes run in front of the reads, as they do. `handleNeo4jStatus` checks the password once before its first
  read, where it checked it before each: no read happens between them, so every answer is the one it gave. The
  constraints route checks it before its two reads and answers, with none, its sentence
  `Neo4j password not configured (NEO4J_PASSWORD)` as a constant.
- **`cypher-shell` leaves these files.** None of the 3 files requires `src/lib/cypher-shell.js`. The constraints route's
  local `runCypher` becomes `readNames`, so no local name shadows the helper's.
- **Docs.** `docs/DEVELOPMENT.md` stops listing `GET /api/status/neo4j-constraints` among what a run from a checkout
  doesn't do.

## Acceptance criteria

- [x] **AC-1 Reads go through the driver, with constant queries and a 15-second timeout.** `getNeo4jStatus` makes 8
      reads, `handleNeo4jStatus` 6 and the constraints route 2, each one `runCypher` call with `{ timeout: 15000 }`
      whose query equals its text in "The change". The parameters are `{ since }` for the recent relationships and
      none for the others. No other driver function is called.
- [x] **AC-2 The hour's start is a Neo4j integer parameter.** `since` reaches the driver as a Neo4j integer equal to
      the current second less 3600, and the query text holds no number from the clock.
- [x] **AC-3 Counts are what they were.** On the Cypher engine, over one graph of users and relationships with
      timestamps before, at and after the hour's start and relationships with none, each new count query gives what
      the old text gives with the value written in.
- [x] **AC-4 Answers keep their keys and counts.** Given rows holding the values story 13's suite recorded (5 for
      each count, and the names its stand-in printed), each of the three answers the body that suite recorded from
      the code before story 13, but for the changes AC-5 and AC-6 name. The constraints route answers what was
      recorded. `GET /api/neo4j-status` answers it with `constraints` and `indexes` the lists of AC-5.
      `getNeo4jStatus` answers it unchanged when its rows also hold a uniqueness constraint on `NostrUser`'s `pubkey`
      and every expected index online. The constraints route answers `set up`, with the current time, when every
      expected name is held.
- [x] **AC-5 Constraint and index answers are name lists, and the pages show them.** `GET /api/neo4j-status`'s
      `status.constraints` and `status.indexes` are the `name` of each row, in order, and `[]` with no row or no
      password. Run on a stand-in page, `neo4j-control-panel.html` and `control-panel.html` show each name as a list
      item, a name with markup in it as text, and `No constraints found` or `No indexes found` for an empty list.
- [x] **AC-6 The index check reports Neo4j's indexes.** The old check, given what `SHOW INDEXES` prints on Neo4j 5,
      answers `missing`. `getNeo4jStatus` answers `indexes.status` `ok` when every expected index is online and
      `missing` when one is absent or not online. Its constraint check answers `ok` for a uniqueness constraint on
      `NostrUser`'s `pubkey` under either of Neo4j 5's type names, and `missing` for none, for one on another label
      or property, or for another kind of constraint.
- [x] **AC-7 Failures answer fixed sentences.** For each driver failure kind (sign-in refused, Neo4j unreachable,
      database error, timed out): `getNeo4jStatus` answers with each failed count at 0 and each failed status
      `error`, and writes one `[failure] <label>: <reason>` line per failed read; `handleNeo4jStatus`, failing at each
      of its 6 reads, answers 200 with its sentence and what was read before, makes no later read, and writes one
      line; the constraints route answers 200 with its sentence and writes one line. Neither an answer nor any log
      line holds text from the driver's error.
- [x] **AC-8 No Neo4j child process.** While each runs, the only child process started is the service check, and only
      by `getNeo4jStatus` and `handleNeo4jStatus`. None of the 3 files requires `src/lib/cypher-shell.js` or names
      `runCypherShell`, the constraints route defines no `runCypher`, and loading any of them loads neither helper.
- [x] **AC-9 The gate is as it was.** With the service check answering other than running, `handleNeo4jStatus`
      answers `{ success: true, status }` with no driver call. With no password, `getNeo4jStatus` answers its early
      body, `handleNeo4jStatus` its sentence, and the constraints route `Neo4j password not configured
      (NEO4J_PASSWORD)`, each with no driver call.
- [x] **AC-10 The lists shrink.** Story 13's suite holds none of the 8 sites, its three handler cases or anything only
      they used, and its fixture none of their texts or answers; it passes, its scan still finding no start of
      `cypher-shell` outside the helper. `known.json` has no entry for `neo4j-constraints.js`, the ceiling is 278
      sites in 134 files, and the failure-answers scan passes.
- [x] **AC-11 The docs line.** `docs/DEVELOPMENT.md`'s list of what a run from a checkout doesn't do no longer names
      `GET /api/status/neo4j-constraints`, and `test/operations/run-from-checkout.test.js`'s RDOC4 holds it to that.
- [ ] **AC-12 Live check.** On an instance with this change, the instance status, `GET /api/neo4j-status` and the
      constraints route answer the counts they answered before, the control panels list the constraints and indexes
      Neo4j holds, and the index check answers `ok`. No instance image is built on the development machine, so this
      runs in the epic's measurement record (the last story of the breakdown in `docs/loom/`).
- [x] **AC-13 The test gate is as it was.** Every suite that passed on the base passes after the change, read with
      `npm run gate:status`.
- [x] **AC-14 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

## Test evidence

- `test/instance-status-reads-on-the-driver.test.js`: 25 passed, 0 failed. Before the change, 3 passed and 22 failed:
  no read reached the driver, the three files still started `cypher-shell`, `GET /api/neo4j-status` answered text
  where the lists go, `neo4j-control-panel.html` stopped on `constraints.trim is not a function`, and
  `control-panel.html` showed the names as one block of text. The three that passed were the old-text check of AC-3,
  the old index check of AC-6 and the gate case of AC-9, which hold before and after.
- `test/one-helper-runs-cypher-shell.test.js` 55 passed (AC-10; 69 before, the 14 gone being the 8 sites' AC-2 cases
  and the 3 AC-4 and 3 AC-6 handler cases). `test/failure-answers-scan.test.js` 31, with the ceiling at 278 sites in
  134 files; `test/failure-answers-handlers.test.js` 35, `test/failure-answers-walk.test.js` 21,
  `test/answer-failure.test.js` 55, `test/host-state-reads.test.js` 16, `test/count-routes-on-the-driver.test.js` 28,
  `test/event-sync-on-the-driver.test.js` 31 and `test/operations/run-from-checkout.test.js` 67 (AC-11), each with
  none failed. `scripts/harness-lint.sh` is clean.
- AC-12 is owed to the epic's measurement record.
- AC-13: gate run `20261211T173709Z-78463-1d2d` on fa359c2d, 11604 passed, 3 failed, 670 skipped, 609 of 609 suites.
  The three failures are `router-stream-limit-on-connect`, which fails the same way on unchanged staging on macOS
  (BSD `sed`).
- Review: PASS WITH FIXES, 95 mutations, 81 killed, 12 argued equivalent, 2 findings. The should-fix (no test showed
  that "set up" needs every expected index) has its case in the suite, now 26 passed; it fails with `ready` reading the
  constraints alone.

## Changes a caller can see

- **`GET /api/neo4j-status`'s `status.constraints` and `status.indexes` are lists of names**, where they were
  `cypher-shell`'s text. With no password they are `[]`, where they were `''`.
- **The instance status's `neo4j.indexes.status` is `ok`** on an instance whose expected indexes are online, where it
  was `missing` on every Neo4j 5 instance.
- **The constraint check reads one constraint at a time.** Before, `UNIQUENESS`, `NostrUser` and `pubkey` could come
  from three different constraints.
- **A failed constraint or index read in the instance status writes a `[failure]` line**, where it wrote none.
- **The constraints route answers its sentence for every failure**, where an error other than the helper's answered
  its own message.
- **A read can time out.** Each gives up after 15 seconds, where `cypher-shell` waited as long as it took. A count is
  then 0, a status `error`, and `GET /api/neo4j-status` and the constraints route answer their sentences.
- **With Neo4j stopped and the service check still saying it runs**, the reads fail at once with `Neo4j
  unreachable`, as the driver's auto-commit reads are not retried.
- **From a checkout** the constraints route reaches Neo4j and answers what it holds, so Install Firmware is offered
  when the schema is set up.

## Decisions beyond ADR 0010

- **The reads take 15 seconds.** Story 23's amendment asks a later story moving a read behind a public route to say
  whether it keeps no timeout. These reads sit behind three public GET routes, and the instance status runs 8 of them
  next to the 15 count reads, so they take `{ timeout: 15000 }` for the reason that amendment gives. ADR 0010's
  amendment of this story records it.
- **What the index check checks.** It takes the expected index names, where the old check meant "the expected indexes
  exist" and could no longer match. Two other readings were open: `ok` when Neo4j holds any index (always true on
  Neo4j 5, which makes two lookup indexes of its own), or a list of names in the instance status (a new key no page
  reads). The product owner may rule otherwise (Open questions).
- **The constraint check keeps what it checks** and reads it from one row.
- **`GET /api/neo4j-status` lists every index, whatever its state**, as `SHOW INDEXES` printed every one. The index
  check counts online ones, as the constraints route does.
- **`handleNeo4jStatus` keeps its order and its first-failure answer.** It reads one statement after another and
  stops at the first that fails, as the nested callbacks did.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **The service check of `getNeo4jStatus`**, which can't hold back the reads (Background). It is the gate, kept as it
  is (Follow-ups).
- **The `Promise.all` catches** of `getNeo4jStatus`, which can't run: every promise they wait on resolves.
- **`public/pages/overview.html`'s unused `updateUI`** and its commented lines.
- **The other `cypher-shell` calls**, all in scripts now, and the helper itself: the stories after this one.
- **Anything under the protected paths** in AC-14.

## Follow-ups

- **`getNeo4jStatus`'s service check.** Waiting for it before the reads would let a stopped Neo4j answer at once with
  `service: stopped` and no reads. That changes an answer, so it waits for the product owner's ruling.
- **The service check without a shell**, with `execFile`, as story 23 noted for `systemctl`.
- **One read for the instance status's counts.** It makes 23 reads across its parts, each a pooled connection. The
  driver's pool holds 20, so three wait on every call, and with Neo4j slow a write can wait for a connection.
- **The review's nits.** `.then(on).catch(onFailure)` in `getNeo4jStatus`'s reads; a test that presses "Check Neo4j"
  twice on `control-panel.html`, so the list is cleared before it is filled again.

## Open questions

- **The index check.** This story makes it check the expected indexes. The product owner may prefer another meaning
  (Decisions beyond ADR 0010).

## Phase path

Refactor, Standard strictness: Planning → Architecture (ADR 0010 and its amendments) → Test Design → Implementation →
Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`
- Test plan: `engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.test-plan.md`
- Before: `engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/22-event-sync-on-the-driver.md`,
  `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.md`,
  `engineering-team/stories/security-auth-exposure/14-failure-answers-are-fixed-sentences.md`
