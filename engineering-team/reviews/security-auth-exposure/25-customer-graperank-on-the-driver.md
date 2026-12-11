# Review of Story 25, the customer GrapeRank scripts run on the Bolt driver

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff origin/staging..HEAD` at `30aaa56de`: commits `acf7fac4a` (story, test plan, ADR 0010's amendment),
`eec63a710` (tests) and `facd980aa` (the change), then a merge of `staging` (holding stories 22 to 24).
**Story:** `engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/25-customer-graperank-on-the-driver.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its amendment
"the customer GrapeRank scripts"
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The two scripts do what the story and ADR 0010 say. The three reads and the update send their
values as parameters, the customer id goes as a Neo4j integer, which is how the cards store it, and APOC hands the
update's `params` to both of its statements. Every failure path exits as before and the driver is closed on each. The
four should-fixes are tests: the suite passes with the `params` entry taken out of the APOC call, with three exit-code
paths changed, with a failed close unlogged, and with a default timeout added to `streamCypher`. None changes code, and
none blocks the merge.

- The reachability check is one `runCypher` with `{ timeout: 30000 }`, each score read one `streamCypher` with
  `{ timeout: 300000 }`, and the update one `writeCypher` with no transaction config. The texts are constants equal to
  the story's; no pubkey, id or file name reaches a query's text.
- Each failure rejects with `fixedFailure(label, err)` under the labels story 13 used, and the lines keep their words.
  No line, log, event or file holds text from the driver's error in any of the 16 failure runs.
- Neither file calls `process.exit`. Both end `main().catch(fail).then(closeDriver).catch(logClose)`, and each path that
  exited 1 sets `process.exitCode = 1` and returns.
- `streamCypher` passes its fourth argument to `session.run`. `_system.js`'s `cypherEach` gives three, so it passes
  `undefined`, as before.

81 mutations: 58 killed, 23 survived. 9 of the survivors are equivalent; 14 are findings (should-fixes 1 to 4, nits 1
to 4).

## Quality gates

- [x] Gate, run by the coordinator on `30aaa56de` and read back with `node test/gate-status.js` in the worktree:

      ```
      20261211T181942Z-86370-025c [g69d-story25] started 2026-12-11T18:19:42.981Z on 30aaa56d: FAIL, exit 1, 11732 passed, 3 failed, 670 skipped, 614/614 suites; failed: router-stream-limit-on-connect
      ```

      The three failures are all in `router-stream-limit-on-connect`, which uses GNU `sed` options and fails the same
      way on `staging` on macOS (stories 22 to 24 record the same three). In that run `customer-graperank-on-the-driver`
      passed 29, `one-helper-runs-cypher-shell` 49, `config-parse-leak` 11, `config-source-stderr` 4,
      `graperank-shared-csv-race` 13, `failure-answers-scan` 31, `instance-status-reads-on-the-driver` 26 and
      `operations/lifecycle/migrate-job` 16. AC-13 holds.
- [x] Suites on a copy of the worktree, unmutated: customer-graperank-on-the-driver 29 passed; one-helper-runs-cypher-shell
      49; config-parse-leak 11; config-source-stderr 4; graperank-shared-csv-race 13 (through its `run()`, as the
      registry runs it); failure-answers-scan 31; failure-answers-handlers 35; failure-answers-walk 21;
      operations/lifecycle/migrate-job 16. None failed.
- [x] The story's "before" claim: the new suite run on the copy holding the tests commit's versions of the two scripts
      and `src/lib/neo4j-driver.js` gives 8 passed and 21 failed, the eight being the ones the story names.
- [x] Mutations: 81 on the two scripts and `streamCypher`, one at a time on a copy, each restored and checked by hash
      before the next.
- [x] `bash scripts/harness-lint.sh` on the copy: clean, 0 violations.
- [x] AC-14: `git diff --name-only origin/staging..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] The tests commit touches only `test/`; the code commit touches the two scripts, `src/lib/neo4j-driver.js`, the
      story and the test plan. Nothing under `test/` changed after the tests commit.
- [ ] AC-12 live check: not run (no Neo4j here). Owed to the epic's measurement record.

## Acceptance criteria

| AC | Met by the code | A test fails when it breaks |
|---|---|---|
| AC-1 no `cypher-shell`; lazy require | yes; `initializeScorecards.js:22`, `updateNeo4jWithApoc.js:11` | yes (I35, A26, and both hang mutants) |
| AC-2 constant reads, timeouts | yes; `initializeScorecards.js:43-48`, `:84`, `:101-104` | yes (I1 to I8, I20) |
| AC-3 same rows as the old texts | yes | yes (I3 to I7, I39) |
| AC-4 same outputs and scorecards | yes | yes (I17, I22, I23, I28, A15 to A17, A24, A25); `main`'s catch and the log set-up are not (should-fix 2, nit 3) |
| AC-5 streaming, `txConfig` | yes; `neo4j-driver.js:159-176` | yes (D1, D4 to D7); a caller with no config is not shown to pass none (should-fix 4) |
| AC-6 values as parameters, the id an integer | yes; `initializeScorecards.js:125-128`, `updateNeo4jWithApoc.js:117-120`, `:170` | yes (I18, I19, I24 to I26, I38, I39, A8 to A11, A28) |
| AC-7 one write, the old statement | yes; `updateNeo4jWithApoc.js:28-40`, `:171` | yes for the text (A2 to A7, A12, A27, A29, A30); the `params` entry is not (should-fix 1) |
| AC-8 the driver closed on every path | yes; `initializeScorecards.js:339-342`, `updateNeo4jWithApoc.js:243-246` | yes (I31, A22); a failed close is not (should-fix 3) |
| AC-9 fixed sentences | yes | yes (I11, I12, I18, I34, I40, A13, A14, A31) |
| AC-10 conf read as allowed | yes; the `source` reads are unchanged | the three suites pass unchanged |
| AC-11 lists shrink | yes; 4 sites, 2 scripts, `CONF_RULES`, `SOURCE_CONF`, `OWNER_PK`, `CUSTOMER_PK` and the 4 `SITE_LIMITS` rows gone; `known.json` unchanged | story 13's suite 49, the scan 31 at 278 in 134 |
| AC-12 live check | not shown | owed |
| AC-13 gate | the coordinator's run above | holds |
| AC-14 protected paths | yes | checked by hand |

## Against Neo4j, where the tests can't reach

- **How the cards store `customer_id`.** One writer makes `NostrUserWotMetricsCard` nodes: `src/cns/addMetricsCards.sh:50-52`,
  `MERGE (s) -[:SPECIFIC_INSTANCE]-> (c:NostrUserWotMetricsCard {observer_pubkey: '$CUSTOMER_PUBKEY', customer_id: $CUSTOMER_ID})`,
  with `$CUSTOMER_ID` expanded by bash, unquoted, so Cypher reads an integer literal. The id is a JSON number
  (`src/utils/customerManager.js:201-207` gives `nextId`, a number from 0), passed through `jq -r` and the shell
  scripts' arguments as digits. Every other script that matches cards (`recoverApocStall.sh:73-78`,
  `calculateVerifiedFollowerCounts.sh:78-89`, `calculateVerifiedMuterCounts.sh:70-81`) writes the id the same way, and
  no JavaScript under `src/` writes the property. The cards' index and constraint (`setup/neo4jConstraintsAndIndexes.sh:66`,
  `:68`) are on that integer. `wholeNumber(Number(id))` sends a Neo4j integer, so the customer's read and the update
  match what the old literal matched. A float would match too (Cypher compares numbers across the two types), and no
  writer stores a string.
- **The other parameters.** `customerPubkey` and `ownerPubkey` are strings, matched against `NostrUser.pubkey`, a
  string. `file` is a string, the URL `apoc.load.json` took as a literal. The owner's scores take none.
- **APOC's `params`.** `apoc.periodic.iterate` reads `config.params` once and passes it to the iterate statement
  (`tx.execute(..., params)`) and to each batch (`tx.execute(innerStatement, merge(params, p))`), in
  `core/src/main/java/apoc/periodic/Periodic.java` on the `neo4j/apoc` `dev` branch. The iterate statement uses
  `$file` and the inner statement `$customerId`, both keys of the map. The two `$` names inside the outer query's
  string literals are text to the outer query, which reads `$file` and `$customerId` only in the config map, and the
  driver sends both. A missing key would fail the iterate statement loudly for `$file`, and fail every batch quietly
  for `$customerId` (see "For the product owner" 2).
- **The write.** `writeCypher` runs one auto-commit statement in a WRITE session, which the driver does not run again,
  as the amendment says. The procedure commits its own batches.

## Exit codes and the end of the process

- **`initializeScorecards.js`.** A missing `ratees.csv` (`:254-258`) and `main`'s catch (`:331-334`) set
  `process.exitCode = 1`; the warm start's failures leave it at 0, as before. `main` can't reject, as everything in it
  is inside its own try, so `fail` (`:340`) can't run.
- **`updateNeo4jWithApoc.js`.** The usage check (`:191-195`), the conf gate (`:203-206`) and `main`'s catch (`:234-238`)
  set it to 1. `main` rejects only from `setUpLog` (`:196`) or from `log` failing inside the catch, and `fail` sets 1.
- **The callers.** `personalizedGrapeRank.sh:188` and `:290` run each script as `if node …; then`, so they read 0 and
  not 0, as before. Nothing else runs either script (`grep` of `src`, `scripts`, `bin` and `setup`).
- **What holds the loop.** The `readline` over `ratees.csv` is read to its end, `emitTaskEvent` writes files, and the
  driver is closed on every path. With no Neo4j read (a cold start, a conf value empty, the usage error),
  `driver().closeDriver()` requires the helper and finds no driver to close.

## Streaming and `_system.js`

- Each score row reaches `readScorecards`'s callback and leaves only its four numbers in the map; the text the old code
  held (up to 500 MB) is gone. The map is what the old parse built.
- `scorecards_init.json` is the same for the same rows in every recorded case (AC-4). The one change, a row with no
  pubkey skipped, is in the story.
- `_system.js:95-97` calls `streamCypher(query, params || {}, onRow)`, so `txConfig` is `undefined` and
  `session.run(cypher, params, undefined)` is the call it made before. K6 in `migrate-job` passes.

## Secrets and leaks

- The conf reads are the `source` calls they were, with bash's stderr ignored and `.status` logged; `config-parse-leak`
  passes unchanged. The scripts hand the values to nothing: the driver reads its own.
- `updateNeo4jWithApoc.js` still logs the address and user (`:207-208`), as before and as the story says.
- In the 16 failure runs, no output, log file, event or file left holds the marker, the stand-in's host or its query
  text (AC-9).

## Findings

### Must fix

None.

### Should fix

1. **The update's `params` entry is never required (mutation A1).** `updateNeo4jWithApoc.js:38`. Taking
   `, params: {file: $file, customerId: $customerId}` out of the procedure's config passes every suite: AC-7's
   `.replace(/,\s*params:…/, '')` (`test/customer-graperank-on-the-driver.test.js:523`) does nothing when the entry is
   absent, and AC-6 reads the parameters the driver was given, not the config. That entry is the story's one claim
   about APOC, and the stand-in can't run APOC. Fix: in the AC-7 test, assert that the statement holds
   `params: {file: $file, customerId: $customerId}` once, and that every `$name` inside the procedure's two string
   arguments is a key of that map.
2. **Three exit-code paths are never run (mutations I29, A19, A32).** `initializeScorecards.js:333`,
   `updateNeo4jWithApoc.js:244` and the order at `:243-245`. Dropping `process.exitCode = 1` from
   `initializeScorecards.js`'s catch, dropping it from the update's `fail`, or closing the driver before `fail` passes
   every suite: no case makes `main`'s catch run in the first script, or `main` reject in the second. The old code
   exited 1 on both, and the story's "Where outputs change" names the second. Fix: two cases in the new suite. One runs
   `initializeScorecards.js` with no customer folder (so `scorecards_init.json` can't be written) and asserts exit 1
   and the `Error initializing scorecards:` line. One makes `setUpLog` fail (a stand-in rule failing `mkdir`) and
   asserts exit 1, one `[failure] apoc score update:` line and `closeDriver` as the last driver call.
3. **A failed close is never shown (mutations I32, I33, A23, A33).** `initializeScorecards.js:342`,
   `updateNeo4jWithApoc.js:246`. Dropping `logClose` or making it set exit 1 passes every suite: the stand-in's
   `closeDriver` (`test/helpers/neo4jDriverStandIn.js:178`) can't fail. Without `logClose`, a failed close is an
   unhandled rejection, which Node prints with the driver's message. The amendment rules that a failed close is written
   through `logFailure` and leaves the exit code. Fix: a scenario field in the preload form that makes `closeDriver`
   reject with the marker, and a case per script asserting one `[failure] close the driver:` line, the exit code the
   work set and no marker in any output.
4. **A caller with no transaction config is not shown to pass none (mutation D3).** `src/lib/neo4j-driver.js:166`.
   `session.run(cypher, params, { timeout: 300000, ...txConfig })` passes every suite, and would give backup's
   `cypherEach` a 300-second deadline over millions of rows. The amendment says a caller that gives none keeps none.
   Fix: in the AC-5 helper test (line 459), a second `streamCypher` call with three arguments, asserting `run` was given
   `undefined`.

### Nits

1. **A score row whose pubkey is an empty string is not shown to be skipped (mutation I13).**
   `initializeScorecards.js:102`. `if (row.pubkey === null) return;` passes. The old parse skipped an empty first
   field. Fix: add a row with `pubkey: ''` to the edge case at line 632.
2. **The owner's-scores conf gate is never reached (mutation I21).** `initializeScorecards.js:116-119`. It runs only when
   the customer is the owner and a conf value is empty, which no case holds. Fix: that case, asserting no driver call
   but `closeDriver`.
3. **The log folder's set-up is not checked (mutations A20, A21).** `updateNeo4jWithApoc.js:196`. Dropping `setUpLog()`,
   or running it before the usage check, passes: the suite makes the log folder itself (line 134), and AC-4 compares
   outputs and files, not the commands the `child_process` stand-in recorded. Fix: compare the recorded `mkdir`,
   `chown` and `touch` commands with the old run's in AC-4.
4. **The test plan's edge case lists a string score, and no row holds one (mutation I15).** Test plan line 115.
   `score = (v) => v || 0` passes. Cards hold floats, so this is a claim in the plan, not a live risk. Fix: add a row
   with a score as a string, or take "and a string" out of the line.

### Harness friction

1. The coordinator's gate was reading the worktree, so the suites and mutations ran on copies. The suites that make a
   script hang (the stand-in holds the loop until `closeDriver`) take about 30 seconds per run, so a hanging mutant
   costs several minutes.
2. The branch name holds the board's task id, which a public pull request shows as its head ref (story 24's review
   noted the same).

## Public-repository check

No person's name, no board or proposal id and no host in the added lines (`git diff origin/staging..HEAD`, added lines
searched for names, ids of the board's form and em dashes). No em dash in the added lines. The code's comments name the
story as `security-auth-exposure #25`. The story points to `docs/loom/`, as stories 22 to 24 did.

## Mutation table

81 mutations, one at a time on a copy of the worktree. Each ran `customer-graperank-on-the-driver` first; a survivor
then ran `one-helper-runs-cypher-shell`, `config-parse-leak`, `config-source-stderr`, `failure-answers-scan`,
`failure-answers-handlers`, `failure-answers-walk` and `operations/lifecycle/migrate-job` (the `streamCypher`
mutations ran `migrate-job`, `event-sync-on-the-driver`, `count-routes-on-the-driver`,
`instance-status-reads-on-the-driver` and `one-helper-runs-cypher-shell`). **Killed: 58. Survived: 23, 9 equivalent and
14 findings.** The test named is the first that failed.

`src/algos/customers/personalizedGrapeRank/initializeScorecards.js`

| # | Mutation | Result |
|---|---|---|
| I1 | reachability timeout 3000 | killed, AC-2 |
| I2 | score timeout 30000 | killed, AC-2 |
| I3 | hop bound 4 in the text | killed, AC-2, AC-3 |
| I4 | reachability undirected | killed, AC-2, AC-3 |
| I5 | customer scores read `observer_pubkey` | killed, AC-2, AC-3 |
| I6 | customer scores without the influence filter | killed, AC-2, AC-3 |
| I7 | owner's `average` and `confidence` aliases swapped | killed, AC-2, AC-3 |
| I8 | reachability through `writeCypher` | killed, AC-2, AC-3 |
| I9 | hops from the last row | survived, equivalent: `shortestPath` with `RETURN length(p)` gives one row at most |
| I10 | hops not checked as an integer | survived, equivalent: `length(p)` is an integer, and `null` or a missing column takes the same branch |
| I11 | reachability line prints the driver's message | killed, AC-9 |
| I12 | reachability failure rethrown | killed, AC-9 |
| I13 | only a `null` pubkey skipped | **survived, finding** (nit 1) |
| I14 | pubkey not checked as a string | survived, equivalent: `observee_pubkey` and `pubkey` are strings on every writer |
| I15 | score kept as given | **survived, finding** (nit 4) |
| I16 | score through `Number` | survived, equivalent: rows hold numbers or `null`, for which `Number` and `parseFloat` agree |
| I17 | `average` and `confidence` swapped in the card | killed, AC-4 |
| I18 | score read rethrows the driver's error | killed, AC-6, AC-9 |
| I19 | parameters built outside the try | killed, AC-6 |
| I20 | score read without its timeout | killed, AC-2 |
| I21 | owner's-scores conf gate dropped | **survived, finding** (nit 2) |
| I22 | customer's-scores conf gate dropped | killed, AC-4 |
| I23 | reachability conf gate dropped | killed, AC-4 |
| I24 | customer id up to 16 digits | killed, AC-6 |
| I25 | id pattern without `$` | killed, AC-6 |
| I26 | id a JavaScript number | killed, AC-6 |
| I27 | id through `parseInt` | survived, equivalent: the pattern admits digits only |
| I28 | missing `ratees.csv` exits 0 | killed, AC-4 |
| I29 | `main`'s catch leaves the exit code | **survived, finding** (should-fix 2) |
| I30 | `fail` swallows a rejection | survived, equivalent: `main` can't reject |
| I31 | driver never closed | killed, AC-1, AC-2, AC-3 (the script doesn't end) |
| I32 | a failed close sets exit 1 | **survived, finding** (should-fix 3) |
| I33 | `logClose` dropped | **survived, finding** (should-fix 3) |
| I34 | `warm_start_error` as `String(error)` | killed, AC-9 |
| I35 | driver helper required at load | killed, AC-1 |
| I36 | close before `fail` | survived, equivalent: `main` can't reject |
| I38 | owner's scores given a parameter | killed, AC-6 |
| I39 | reachability parameters swapped | killed, AC-3, AC-6 |
| I40 | customer scores label changed | killed, AC-6, AC-9 |
| I41 | no row skipped | killed, edge case |

`src/algos/customers/personalizedGrapeRank/updateNeo4jWithApoc.js`

| # | Mutation | Result |
|---|---|---|
| A1 | no `params` entry | **survived, finding** (should-fix 1) |
| A2 | `params` hold only the customer id | killed, AC-7 |
| A3 | inner match on `toString($customerId)` | killed, AC-7 |
| A4 | file quoted as a literal | killed, AC-7 |
| A5 | batch size 1000 | killed, AC-7 |
| A6 | update through `runCypher` | killed, AC-7 |
| A7 | update with a 30 s timeout | killed, AC-7 |
| A8 | `file://` for `file:///` | killed, AC-6 |
| A9 | file the whole path | killed, AC-6 |
| A10 | id a JavaScript number | killed, AC-6 |
| A11 | id any digits | killed, AC-6 |
| A12 | `Result:` logs every row | killed, AC-7 |
| A13 | APOC error line the driver's message | killed, AC-6, AC-9 |
| A14 | rethrows the driver's error | killed, AC-9 |
| A15 | stack not logged | killed, AC-4 |
| A16 | usage exits 0 | killed, AC-4 |
| A17 | conf value empty exits 0 | killed, AC-4 |
| A18 | `main`'s catch exits 0 | killed, AC-4, AC-6, AC-9 |
| A19 | `fail` leaves the exit code | **survived, finding** (should-fix 2) |
| A20 | log set up before the usage check | **survived, finding** (nit 3) |
| A21 | log never set up | **survived, finding** (nit 3) |
| A22 | driver never closed | killed, AC-1, AC-4, AC-6, AC-7 (the script doesn't end) |
| A23 | a failed close sets exit 1 | **survived, finding** (should-fix 3) |
| A24 | conf gate dropped | killed, AC-4 |
| A25 | update file not removed | killed, AC-4 |
| A26 | driver helper required at load | killed, AC-1 |
| A27 | `Cypher command:` line dropped | killed, AC-7 |
| A28 | parameters built before the try | killed, AC-6 |
| A29 | `parallel: true` | killed, AC-7 |
| A30 | a trailing semicolon | killed, AC-7 |
| A31 | the write's label changed | killed, AC-6, AC-9 |
| A32 | close before `fail` | **survived, finding** (should-fix 2) |
| A33 | `logClose` dropped | **survived, finding** (should-fix 3) |

`src/lib/neo4j-driver.js`, `streamCypher`

| # | Mutation | Result |
|---|---|---|
| D1 | `txConfig` not passed | killed, AC-5 |
| D2 | `txConfig \|\| {}` | survived, equivalent: the driver reads an empty config as none |
| D3 | a default 300 s timeout | **survived, finding** (should-fix 4) |
| D4 | WRITE session | killed, AC-5 |
| D5 | session not closed | killed, AC-5 |
| D6 | `txConfig` and `onRecord` swapped in the signature | killed, AC-5 |
| D7 | records handed on at completion | killed, AC-5 |
| D8 | config passed only when it holds a timeout | survived, equivalent: every caller gives a timeout or nothing |

## For the product owner

1. **`updateNeo4j.cypher`** (the story's open question). Nothing in the repository reads it (`grep` of `src`, `scripts`,
   `bin`, `setup` and `docs`), and the `Cypher command:` line still logs the statement with `$file` and `$customerId`
   named. I recommend accepting its removal.
2. **The update exits 0 when every batch fails.** With `errorHandler: 'IGNORE_AND_LOG'` the procedure reports failed
   batches in `failedBatches` and `errorMessages` and returns a row; the script logs it on its `Result:` line and exits
   0. That was true before this story. It matters more now that the inner statement's values come through `params`: a
   missing key there fails every batch and still exits 0. A follow-up could exit 1 when `failedBatches` is more than 0.
   `errorMessages` is Neo4j's text, logged as before; it is the procedure's answer, not a driver error.
3. **AC-12 is owed** to the epic's measurement record, and with it the three claims the test plan's Known limits leave
   to Neo4j: APOC's `params`, the 300-second timeout on a streamed read, and the integer `customer_id` match.

## On PASS

- [ ] The story's `**Status:**` flip to `Done` is left to the coordinator: by brief, this commit holds the review file
      alone.
- [ ] Completion detection: the story belongs to no book yet, so there is none to offer.
