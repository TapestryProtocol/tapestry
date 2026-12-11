# Review of Story 24, the instance status reads run on the Bolt driver

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff origin/staging..HEAD` at `fa359c2d7`: commits `e818bc745` (story, test plan, ADR 0010's amendment),
`fe89f3ba7` (tests) and `6d00c0a25` (the change), then a merge of `staging` (base `10b0bed1e`, holding stories 22 and
23).
**Story:** `engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/24-instance-status-reads-on-the-driver.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its amendment
"the instance status reads take 15 seconds"
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The code does what the story and ADR 0010 say, the three recorded answers come back the same, the
pages write every name as text, and the new index check names the 18 indexes the setup script creates. The one should-fix
is a test: the constraints route's "set up" needs every expected index, and no case shows it. It is a test commit on its
own and does not block the merge.

- The 16 reads are 16 `runCypher` calls, each with a constant query named in its file and `{ timeout: 15000 }`. Only the
  recent relationships take a parameter, `$since`, sent through `wholeNumber`. No value from the clock, the request or
  the conf reaches a query's text.
- `getNeo4jStatus` logs each failed read through `logFailure` under a fixed label and answers as before (a count at 0, a
  check at `error`). `GET /api/neo4j-status` stops at the first failed read and answers through `answerFailure` with
  status 200 and its old body. The constraints route answers through `answerFailure` with status 200, its old body and
  one sentence for every error, so its `known.json` entry goes and the ceiling is 278 sites in 134 files.
- Each file reaches the helper through `driver()`, required when called. None requires `src/lib/cypher-shell.js`; after
  this story only scripts do (`grep -rln lib/cypher-shell src`).
- The service checks, the password checks and `getNeo4jStatus`'s user check are kept, in front of every read.

95 mutations: 81 killed, 14 survived. 12 of the survivors are equivalent; 2 are findings (should-fix 1 and nit 2).

## Quality gates

- [x] Gate, run by the coordinator on `fa359c2d7` and read back with `node test/gate-status.js` in the worktree:

      ```
      20261211T173709Z-78463-1d2d [g69c-story24] started 2026-12-11T17:37:09.336Z on fa359c2d: FAIL, exit 1, 11604 passed, 3 failed, 670 skipped, 609/609 suites; failed: router-stream-limit-on-connect
      ```

      The three failures are all in `router-stream-limit-on-connect`, which uses GNU `sed` options and fails the same
      way on `staging` on macOS (stories 22 and 23 record the same three). In that run
      `instance-status-reads-on-the-driver` passed 25, `one-helper-runs-cypher-shell` 55, `failure-answers-scan` 31 and
      `operations/run-from-checkout` 67. AC-13 holds.
- [x] Suites on a copy of the worktree, unmutated: instance-status-reads-on-the-driver 25 passed; one-helper-runs-cypher-shell
      55; failure-answers-scan 31; failure-answers-handlers 35; failure-answers-walk 21; host-state-reads 16;
      answer-failure 55; count-routes-on-the-driver 28; event-sync-on-the-driver 31; operations/run-from-checkout 67.
      None failed.
- [x] The story's "before" claim: the new suite run on the copy holding the tests commit's three source files, two pages
      and `docs/DEVELOPMENT.md` gives 3 passed and 22 failed, the three being the ones the story names. The scan fails its
      two ceiling cases and run-from-checkout its RDOC4 there, as they should before the code commit.
- [x] Mutations: 95 on the three source files, the two pages' new display code and the docs line, one at a time on the
      copy, each restored and checked by hash before the next.
- [x] `bash scripts/harness-lint.sh` on the copy: clean, 0 violations.
- [x] AC-14: `git diff --name-only origin/staging..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] The tests commit touches only `test/` and the test plan; the code commit touches the three source files, the two
      pages, `docs/DEVELOPMENT.md` and the story. Nothing under `test/` changed after the tests commit.
- [ ] AC-12 live check: not run (no Neo4j here). Owed to the epic's measurement record.

## Acceptance criteria

| AC | Met by the code | A test fails when it breaks |
|---|---|---|
| AC-1 constant queries, 15 s, `runCypher` only | yes; `neo4jStatus.js:16-32`, `neo4j.js:20-26`, `neo4j-constraints.js:23-25` | yes (A1 to A4, A8, A9, A25, A35, B1, B3, B4, B18, B19, C1 to C3, C14) |
| AC-2 `$since` a Neo4j integer | yes; `neo4jStatus.js:169-170` | yes (A23, A24) |
| AC-3 same counts on the engine | yes | yes (A4, A5, A7, A32 to A34, B1) |
| AC-4 answers as recorded | yes; the fixture's three answers equal story 13's recorded ones (checked against `origin/staging`'s `before.json`) | yes (A10, A11, B8, B15, C12, C15); `ready`'s need for every index is not (should-fix 1) |
| AC-5 name lists; pages show them | yes; `neo4j.js:34-37`, `neo4j-control-panel.html:360-376`, `control-panel.html:686-702` | yes (B6, B7, B24, P1 to P3, P6 to P11, P13 to P15); a second press on `control-panel.html` is not (nit 2) |
| AC-6 index and constraint checks | yes; `neo4jStatus.js:40-46`, `:142-144` | yes (A13 to A18) |
| AC-7 fixed sentences, no driver text | yes | yes (A6, A19 to A22, A36, A37, B5, B11 to B14, B21, B23, C7 to C9, C16, C17) |
| AC-8 no Neo4j child; lazy require | yes | yes (A26, B17, C11) |
| AC-9 the gate as it was | yes | yes (A29, B9, B10, B20, C5, C6); the user check can't fail (A30, as story 23's R5) |
| AC-10 lists shrink | yes; the 8 sites and 3 handler cases left story 13's suite and fixture; `known.json` lost `neo4j-constraints.js` | the scan (278 in 134) and story 13's suite pass |
| AC-11 docs line | yes; `docs/DEVELOPMENT.md` | yes (D1, RDOC4) |
| AC-12 live check | not shown | owed |
| AC-13 gate | the coordinator's run above | holds |
| AC-14 protected paths | yes | checked by hand |

## Against ADR 0010

- **Sessions (Decision 3 and this story's amendment):** every read, `SHOW` included, goes through `runCypher`. The
  amendment's reading of "schema command" (one that creates or drops) is sound: `SHOW CONSTRAINTS` and `SHOW INDEXES`
  read, and `src/pipeline/tagging-edges/graph.js` already runs them in a READ session.
- **Constant texts (Decision 4):** the 16 texts are constants named in their files and equal the story's list (AC-1
  compares each exactly). The relationship types keep a text each, since a type can't be a parameter.
- **Whole numbers (Decision 5):** `$since` is `wholeNumber(Math.floor(Date.now() / 1000) - 3600)`, built inside the
  promise chain, so a `TypeError` from it would land in the read's `onFailure`. The value is always a safe integer.
- **Timeouts (Decision 6 and the amendment):** every read has `{ timeout: 15000 }`. The amendment says why reads that had
  none take one, as story 23's amendment asks.
- **Failures (Decision 7):** the two routes use `answerFailure` with status 200 and their old bodies; `getNeo4jStatus`,
  which answers a body inside the instance status, logs through `logFailure` and keeps its partial answer. The two new
  labels (`instance constraints`, `instance indexes`) are fixed strings; the dropped parse labels had nothing left to
  label.
- **Lazy loading (Decision 9):** `const driver = () => require(...)` in each file. AC-8 checks it in a child Node and by
  installing a stand-in after the constraints route loaded.

## Behaviour parity

- **The recorded answers.** I compared `test/fixtures/instance-status-reads-on-the-driver/answers-before.json` with
  `origin/staging:test/fixtures/one-helper-runs-cypher-shell/before.json`: the three answers are equal, and the eight
  site texts are the recorded `query` fields unwrapped from their JSON. `now` (1765360800000) gives the recorded
  `timestamp` and the recorded recent-relationships text.
- **`GET /api/neo4j-status` without a password.** The old code went on through all six steps with empty text and
  answered `success: !error`, so `false`, with `constraints` and `indexes` as `''`. The new code answers the same body at
  once, with `[]`. The story lists the change. `success: true` on the success path is the old `!neo4jStatus.error`, as
  the error can only be set on the no-password path, which returns first (mutation B16).
- **The constraints route without a password.** Same body as before. The old code also wrote
  `Error getting Neo4j constraints status:` with the error object to the log; the new code writes nothing. The error was
  its own fixed message, so nothing is lost.
- **The constraint check.** `setup/neo4jConstraintsAndIndexes.sh:53` creates `nostrUser_pubkey FOR (n:NostrUser) REQUIRE
  n.pubkey IS UNIQUE`, which Neo4j 5 lists with `type` `UNIQUENESS` (or `NODE_PROPERTY_UNIQUENESS` in newer releases),
  `labelsOrTypes` `["NostrUser"]` and `properties` `["pubkey"]`. `isPubkeyUniqueness` answers `ok` for that row. It would
  also take `RELATIONSHIP_UNIQUENESS`, but no relationship type is named `NostrUser`.
- **The index check.** `EXPECTED_INDEXES` (`src/api/status/queries/expectedNeo4jSchema.js:25-44`) holds the 18 names of
  the 18 `CREATE INDEX` lines in `setup/neo4jConstraintsAndIndexes.sh:49-80`, no more and no fewer, and
  `test/operations/run-from-checkout.test.js` RC2 already holds the two lists equal. A run from a checkout makes its
  schema from the same script (`scripts/run-from-checkout/schema.js`). The other code that creates indexes
  (`src/lib/graph-search-index.js`, `src/lib/tapestry-node-index.js`, tagging edges) adds names the check does not ask
  for, and an extra index does not make it `missing`. An instance whose setup ran answers `ok` once all 18 are `ONLINE`;
  during population it answers `missing`.
- **The old index check.** The fixture's `SHOW INDEXES` sample matches what Neo4j 5.26 prints (columns and `type`
  values), and holds no `INDEX` in capitals, so the story's claim that the old check always answered `missing` holds.
- **Who reads the changed keys.** A search of `public/`, `ui/src/`, `src/`, `scripts/` and `bin/` for the three routes
  and for `status.constraints`, `status.indexes`, `neo4j.constraints` and `neo4j.indexes`: the two control panels (now
  lists); `public/pages/overview.html:368-369`, in `updateUI`, which nothing calls, and `:585-586`, commented out; the
  overview bar reads only `service.status` and `users.total`; `FirmwareExplorer.jsx` reads the constraints route, whose
  keys did not change. Nothing else reads them.

## Secrets and leaks

- The pages write each name with `textContent` into an `<li>`; `innerHTML` is only set to `''` to clear. AC-5 shows
  `<img src=x onerror=alert(1)>` as text on both pages, and mutations P1 and P10 (`innerHTML = name`) fail it. The error
  line writes `data.error`, a fixed sentence, with `textContent`.
- No answer and no log line holds text from a driver error: AC-7 searches every answer and the captured stdout and
  stderr for the marker, the host and Node's error text, for each failure kind and each read.
- No password, user or URI reaches a query or a log line.

## Findings

### Must fix

None.

### Should fix

1. **The constraints route's "set up" is never shown to need the indexes (mutation C13).**
   `src/api/status/queries/neo4j-constraints.js:57`. Changing `ready` to `missingConstraints.length === 0` passes every
   suite: the recorded case misses constraints and indexes both, and the "set up" case holds both. The route gates
   Install Firmware (`ui/src/pages/settings/FirmwareExplorer.jsx:58`), and this story rewrote how it reads the index
   names. Fix: in `test/instance-status-reads-on-the-driver.test.js`, beside the "set up" case at line 431, add a case
   with every expected constraint and all but one expected index, asserting `status: 'not set up'`,
   `constraintsTimestamp: 0`, `missingConstraints: []` and `missingIndexes` naming the one left out.

### Nits

1. **A throw in a read's row handler reaches the `Promise.all` catch.** `src/api/neo4j/neo4jStatus.js:123` uses
   `.then(on, onFailure)`, so a throw inside `on` (a row that is `null`, rows that are not an array) rejects into the
   catch at `:180-184`, which answers `success: false`. The story's Out of scope says those catches can't run; with the
   real helper, rows are always an array of objects, so they still can't today. Mutation A27 (`.then(on).catch(onFailure)`)
   passes every suite. Fix, when the file is next edited: `.then(on).catch(onFailure)`, which keeps one part's bad row to
   that part, or a sentence in the story.
2. **A second press of "Check Neo4j" on `control-panel.html` is not tested (mutation P12).**
   `public/pages/control-panel.html:687`. Dropping `targetElement.innerHTML = ''` would put a second list under the first
   on the next press. The same mutation on `neo4j-control-panel.html` (P3) fails, because that page loads the status on
   page load and the test's press is the second. Fix: in the AC-5 page test (line 565), press the button twice and
   assert the items appear once.
3. **The test plan's eight edge cases are left unticked.** `24-instance-status-reads-on-the-driver.test-plan.md:99`.
   Each is covered: AC-4's recorded case, AC-4's count cases and AC-5's non-string names, AC-5's markup name, AC-6's two
   constraint cases, AC-6's populating index, AC-7's failure at each read, AC-7's both-fail case, and the paired
   assertions in AC-8 and AC-9. Fix: tick them, naming the test for each.

### Harness friction

1. The coordinator's gate was reading the worktree, so the suites and the mutations ran on a copy, and the gate line
   was read back after that run had finished.
2. The branch name carries the board's task id, which a public pull request shows as its head ref. Story 23's branch did
   the same and merged. If the epic's public-repo rule is meant to cover branch names, the next story's branch should be
   named for its slug alone.

## Public-repository check

No person's name, no board or proposal id and no host in the added lines (`git diff origin/staging..HEAD`, added lines
searched for names, ids of the board's form and em dashes). No em dash in the added lines. The code's comments name the
story as `security-auth-exposure #24`, the form the epic uses. The story points to `docs/loom/`, as stories 22 and 23
did.

## Mutation table

95 mutations, one at a time on a copy of the worktree. Each ran `instance-status-reads-on-the-driver` (the docs mutation
ran `operations/run-from-checkout` first); a survivor then ran `one-helper-runs-cypher-shell`, `failure-answers-scan`,
`failure-answers-handlers`, `failure-answers-walk`, `host-state-reads` and `operations/run-from-checkout`.
**Killed: 81. Survived: 14, 12 equivalent and 2 findings.** The test named is the first that failed.

`src/api/neo4j/neo4jStatus.js`

| # | Mutation | Result |
|---|---|---|
| A1 | constraints text with its columns reordered | killed, AC-1, AC-4, AC-6 |
| A2 | index text filters `ONLINE` in Cypher | killed, AC-1, AC-4, AC-6 |
| A3 | users text `count(DISTINCT n)` | killed, AC-1, AC-4 |
| A4 | relationships counted undirected | killed, AC-1, AC-3, AC-4 |
| A5 | reports and mutes texts swapped | killed, AC-3, AC-7 |
| A6 | follows and reports labels swapped | killed, AC-7 |
| A7 | recent `>=` to `>` | killed, AC-1, AC-3, AC-4 |
| A8 | timeout 1500 | killed, AC-1 |
| A9 | no transaction config | killed, AC-1 |
| A10 | `countOf` takes -1 | killed, AC-4 |
| A11 | `countOf` takes a fraction | killed, AC-4 |
| A12 | `countOf` reads the last row | survived, equivalent: `RETURN count(...)` with no grouping key gives one row |
| A13 | only the `UNIQUENESS` type name | killed, AC-6 |
| A14 | label not checked | killed, AC-6 |
| A15 | property not checked | killed, AC-6 |
| A16 | `some` to `every` | killed, AC-6 |
| A17 | index state ignored | killed, AC-6 |
| A18 | `every` to `some` | killed, AC-6 |
| A19 | failed constraints read answers `missing` | killed, AC-7 |
| A20 | failed constraints read not logged | killed, AC-7 |
| A21 | indexes label changed | killed, AC-7 |
| A22 | users label changed | killed, AC-7 |
| A23 | `since` a JavaScript number | killed, AC-2 |
| A24 | a minute, not an hour | killed, AC-2, AC-3 |
| A25 | a parameter on a read that takes none | killed, AC-1 |
| A26 | driver helper required at load | killed, AC-8 |
| A27 | `.then(on).catch(onFailure)` | survived, equivalent: rows are always an array of objects (nit 1) |
| A28 | driver called outside the promise chain | survived, equivalent: neither `require` nor `wholeNumber` can throw here |
| A29 | password check dropped | killed, AC-9 |
| A30 | user check dropped | survived, equivalent: `getConfigFromFile('NEO4J_USER', 'neo4j')` never answers empty (story 23's R5) |
| A31 | no count written as `n \|\| 0` | survived, equivalent: the count starts at 0 |
| A32 | relationship key upper case | killed, AC-3, AC-4 |
| A33 | type alias wrong | killed, AC-3, AC-4 |
| A34 | recent written to total | killed, AC-3, AC-4 |
| A35 | read through `writeCypher` | killed, AC-1, AC-2, AC-4 |
| A36 | failed users count left at -1 | killed, AC-7 |
| A37 | logs the driver's message as the error | killed, AC-7 |

`src/api/status/queries/neo4j.js`

| # | Mutation | Result |
|---|---|---|
| B1 | users alias `userCount` | killed, AC-1, AC-3, AC-4 |
| B2 | mutes and reports reads reordered | killed, AC-1, AC-7 |
| B3 | no `ORDER BY` | killed, AC-1, AC-4, AC-5 |
| B4 | timeout 30000 | killed, AC-1 |
| B5 | six reads in parallel | killed, AC-7 |
| B6 | non-string names kept | killed, AC-5 |
| B7 | names sorted | killed, AC-5 |
| B8 | `countOf` takes a fraction | killed, AC-4 |
| B9 | password check dropped | killed, AC-9 |
| B10 | no password answers `success: true` | killed, AC-9 |
| B11 | failure status 500 | killed, AC-7 |
| B12 | failure label changed | killed, AC-7 |
| B13 | failure body without `status` | killed, AC-7 |
| B14 | `status.error` not set on failure | killed, AC-7 |
| B15 | success answer without `error` | killed, AC-4, AC-5 |
| B16 | `success: !neo4jStatus.error`, as before | survived, equivalent: the error is set only on the no-password path, which returns first |
| B17 | driver helper required at load | killed, AC-8 |
| B18 | read through `writeCypher` | killed, AC-1, AC-4 |
| B19 | constraints read the index text | killed, AC-1, AC-4 |
| B20 | not-running answer gains `error` | killed, AC-9 |
| B21 | failure answers the driver's message | killed, AC-7 |
| B22 | no row read as 0 | survived, equivalent: the count starts at 0 |
| B23 | users failure swallowed | killed, AC-7 |
| B24 | only the first index | killed, AC-5 |

`src/api/status/queries/neo4j-constraints.js`

| # | Mutation | Result |
|---|---|---|
| C1 | semicolon kept | killed, AC-1, AC-4 |
| C2 | index text without the state filter | killed, AC-1, AC-4 |
| C3 | empty transaction config | killed, AC-1 |
| C4 | non-string names kept | survived, equivalent: a non-string in the Set can't equal an expected name |
| C5 | password check dropped | killed, AC-9 |
| C6 | no-password sentence changed | killed, AC-9 |
| C7 | failure label changed | killed, AC-7 |
| C8 | failure status 500 | killed, AC-7 |
| C9 | failure answers `error.message` | killed, AC-7 |
| C10 | the two reads one after the other | survived, equivalent in every answer and log line: the first failure answers, and one line is written either way |
| C11 | driver helper required at load | killed, AC-8 |
| C12 | constraints checked against index names | killed, AC-4 |
| C13 | `ready` ignores the indexes | **survived, finding** (should-fix 1) |
| C14 | read through `writeCypher` | killed, AC-1, AC-4 |
| C15 | reads `row.names` | killed, AC-4, AC-8 |
| C16 | failure timestamp `null` | killed, AC-7, AC-9 |
| C17 | the old `console.error(..., error)` back | killed, AC-7 |

`public/pages/neo4j-control-panel.html` (N) and `public/pages/control-panel.html` (C), `displayNameList` and its calls

| # | Mutation | Result |
|---|---|---|
| P1 | N: `li.innerHTML = name` | killed, AC-5 |
| P2 | N: empty text fixed as `No data available` | killed, AC-5 |
| P3 | N: output not cleared | killed, AC-5 (the page loads the status on load) |
| P4 | N: non-string names kept | survived, equivalent: the route answers strings only (`neo4j.js:36`) |
| P5 | N: no array check | survived, equivalent: the route answers lists when Neo4j runs |
| P6 | N: constraints show the indexes | killed, AC-5 |
| P7 | N: items not appended | killed, AC-5 |
| P8 | N: indexes' empty text wrong | killed, AC-5 |
| P9 | N: names joined as text | killed, AC-5 |
| P10 | C: `li.innerHTML = name` | killed, AC-5 |
| P11 | C: empty text blank | killed, AC-5 |
| P12 | C: output not cleared | **survived, finding** (nit 2) |
| P13 | C: list not shown | killed, AC-5 |
| P14 | C: constraints not shown | killed, AC-5 |
| P15 | C: first name dropped | killed, AC-5 |
| P16 | C: non-string names kept | survived, equivalent: as P4 |

`docs/DEVELOPMENT.md`

| # | Mutation | Result |
|---|---|---|
| D1 | the constraints route's line back | killed, RDOC4 |

## For the product owner

1. **The index check.** The story makes `indexes.status` mean "every index the setup script creates is online", the
   meaning the old code's comment gave it. I recommend accepting it: it is the check the constraints route already
   makes, and it answers `ok` on an instance whose setup ran. No page shows it today (`overview.html`'s `updateUI` is not
   called), so the change is visible only in the raw instance status.
2. **One instance status now needs more connections than the pool holds.** `handleGetInstanceStatus`
   (`src/api/index.js:787-793`) runs the Neo4j, list, ranking and network status at once: 8 reads here and 15 from story
   23, 23 in all, where the driver's pool holds 20 (`src/lib/neo4j-driver.js:45`). Three reads wait for a connection on
   every call, and two calls at once queue behind each other and any write. Each read is short, so the wait is short on
   a healthy Neo4j; with a slow one, a write can wait up to the 30-second acquisition timeout. The story lists "one read
   for the instance status's counts" as a follow-up. Accept for now, or rule that follow-up (or a second pool for public
   reads, as story 23's review asked) before the epic closes.
3. **`getNeo4jStatus`'s service check** still can't hold back the reads (the story's Follow-ups). Ruling it changes an
   answer, so it is yours.
4. **AC-12 is owed** to the epic's measurement record.

## On PASS

- [ ] The story's `**Status:**` flip to `Done` is left to the coordinator: by brief, this commit holds the review file
      alone.
- [ ] Completion detection: the story belongs to no book yet, so there is none to offer.
