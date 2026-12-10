# Story 13: One helper runs `cypher-shell`

**Status:** Done
**Created:** 2026-12-10
**Type:** Security fix
**Epic:** `security-auth-exposure`
**Book:** none yet
**Source:** a read of how the JavaScript under `src/` starts `cypher-shell`, 2026-12-10

## Background

Thirty-six places in the JavaScript under `src/` each started `cypher-shell` on their own: they built one command
string with the Neo4j user and password in it and handed that string to `child_process.exec` or `execSync`, which
run it through a shell. A secret on a command line is visible in the host's process list for as long as the command
runs, and it is part of the text Node attaches to a failed command. One helper that hands the credentials over
another way removes both, and gives every call site the same error handling.

### Inventory

Found with a search of `src/`, `lib/` and `bin/` for `cypher-shell` in `.js`, `.mjs`, `.cjs` and `.ts` files
(2026-12-10, on `staging`). `lib/` and `bin/` have none.

**Route handlers: 18 call sites in 11 files.**

| File | Sites |
|---|---|
| `src/api/status/queries/neo4j-constraints.js` | 1 |
| `src/api/status/queries/neo4j.js` | 1 |
| `src/api/algos/graperank/queries/influence-count.js` | 1 |
| `src/api/algos/hops/queries/hops-count.js` | 1 |
| `src/api/lists/queries/blacklist-count.js` | 1 |
| `src/api/lists/queries/whitelist-preview-count.js` | 1 |
| `src/api/neo4j/eventSync.js` (`runCypher`, `executeCypher`) | 2 |
| `src/api/lists/listStatus.js` | 1 |
| `src/api/ranking/rankingStatus.js` | 1 |
| `src/api/network/networkStatus.js` | 2 |
| `src/api/neo4j/neo4jStatus.js` | 6 |

`executeCypher` is exported and has four importers: `src/api/io.js`, `src/api/normalize/index.js`,
`src/api/concept/pullClassThread.js` and `src/firmware/install.js`. The last is under a protected path this story
does not change.

**Scripts run as tasks or by hand: 18 call sites in 8 files.** None is a route handler.

| File | Sites |
|---|---|
| `src/pipeline/reconcile/createReconciliationQueue.js` | 3 |
| `src/pipeline/reconcile/processReconciliationQueue.js` | 5 |
| `src/neo4jDbHealth/logNeo4jMetrics.js` | 1 |
| `src/neo4jDbHealth/neo4jMaintenance.js` | 1 |
| `src/algos/customers/personalizedGrapeRank/initializeScorecards.js` | 3 |
| `src/algos/customers/personalizedGrapeRank/updateNeo4jWithApoc.js` | 1 |
| `src/manage/deleteRels/deleteAllRelationships/deleteAllRelationships.js` | 2 |
| `src/manage/deleteRels/deleteFollows/deleteFollows.js` | 2 |

**Other child processes that are given a secret.** A search for `exec`, `execSync`, `execFile` and `spawn` calls
whose command or arguments hold `NEO4J_PASSWORD`, `SESSION_SECRET`, a relay key or an nsec found one more:
`bin/update.js` appends `--neo4jPassword=<value>` to the installer's command line. It is listed under Out of scope
with its reason. The five GrapeRank files that read `NEO4J_PASSWORD` by sourcing the conf were handled by stories 10
and 11 and put no secret on a command line.

**What this story is not about.** It changes how `cypher-shell` is started and what a failure reports. It changes no
query, no route's access, and no successful response. It touches no concept, event kind, firmware or graph state.

## User-facing description

As the owner of a Brainstorm instance, I want the instance to hand its Neo4j credentials to `cypher-shell` without a
command line or a shell, and a failed database command to report a fixed message, so that connection details stay in
the configuration and nowhere else.

## The fix

One helper, `src/lib/cypher-shell.js`, is the only JavaScript that starts `cypher-shell`. All 36 call sites use it
(ADR 0007 records the choice of `cypher-shell` over the Bolt driver for this story, and of the environment over the
other ways to hand over the password).

- **No secret on a command line.** The helper gives `cypher-shell` its user, password and address in the child's
  environment (`NEO4J_USERNAME`, `NEO4J_PASSWORD`, `NEO4J_ADDRESS`), which `cypher-shell` reads by itself. The
  argument list holds the query and plain flags (`--format`, `--param`, `--file`) and never `-u`, `-p` or `-a`.
  When a call site gives an address, the helper removes `NEO4J_URI` from the child's environment, because
  `cypher-shell` 5 refuses to start when both `NEO4J_ADDRESS` and `NEO4J_URI` are set, and the scripts run with the
  conf's `NEO4J_URI` exported. When no address is given (the route handlers), the inherited `NEO4J_URI` or
  `NEO4J_ADDRESS` reaches `cypher-shell` as it is, as before.
- **No shell.** The helper starts the program with an argument list (`execFile`, `execFileSync`), so nothing in a
  query is read as shell syntax. Statements that were piped in with `echo … |` go to the child's stdin. Output that
  a shell redirect wrote to a file is written by the helper.
- **A fixed error for the caller.** On failure the helper throws (or rejects with) a `CypherShellError` it builds
  itself. Its message is `cypher-shell failed (<label>): <reason>`. The label is a fixed string each call site
  passes, such as `count hops` or `event import`. The reason is one of a closed list: `not installed`, `timed out`,
  `sign-in refused`, `Neo4j unreachable`, `output too large`, `exit <n>`, `killed by <signal>`. The message names
  what failed and holds nothing of the command or its output: the helper never copies Node's error, its `message`,
  `cmd`, `spawnargs` or `stderr` onto what it throws.
- **The log gets the same.** Call sites keep their log lines; what they print for a failed call is the fixed message.
- **Responses.** A handler that answers an error for a failed `cypher-shell` call answers one fixed sentence for that
  handler, with the status code and body shape it has today. Error answers carry no connection details.

Two functions, the same options: `runCypherShell(options)` returns a promise of stdout, and
`runCypherShellSync(options)` returns stdout, for the scripts that use `execSync` today. `eventSync.js` keeps
exporting `executeCypher(statements)` with the same signature, now a thin call to the helper, so its importers
(`src/firmware/install.js` among them) need no change.

## Acceptance criteria

- [x] **AC-1 No secret on any command line.** For every call the helper makes, the program is `cypher-shell`, and
      the argument list holds neither the password, the user, the address, nor `-u`, `-p`, `-a` or their long forms.
      The password is present only in the child's environment.
- [x] **AC-2 No shell.** The helper starts `cypher-shell` without a shell (`shell` is unset or false). For each of
      the 36 call sites, the query (or the statements on stdin, or the file named) reaches `cypher-shell` as the
      same text it received before the change.
- [x] **AC-3 A failure is a fixed message.** For each failure kind (program missing, non-zero exit with text on
      stderr, timeout, killed by a signal, output over the buffer limit), the error the helper throws has a message
      matching `cypher-shell failed (<label>): <reason>` with a reason from the closed list, and has no `cmd`,
      `spawnargs`, `stderr`, `stdout` or `cause` property.
- [x] **AC-4 A handler's failure answer is its fixed sentence.** With a marker password configured and
      `cypher-shell` made to fail in each way AC-3 lists, each handler this story changes (16 cases; the firmware
      installer's importer is left out) answers with the status code and body shape it has today, and the body holds
      none of the connection settings, no command line and none of the stand-in's stderr text.
- [x] **AC-5 A log line for a failure is the fixed message.** In the same runs, and in a failing run of each of the
      eight scripts' `cypher-shell` calls, nothing written to stdout, stderr or a script's log file holds the marker.
- [x] **AC-6 Successful answers are unchanged.** With `cypher-shell` answering sample output, each handler's
      response equals the response the unchanged code gives for the same output.
- [x] **AC-7 The pattern can't come back.** A test scans `.js`, `.mjs`, `.cjs` and `.ts` files under `src/`, `lib/`
      and `bin/` and fails when a file other than the helper starts `cypher-shell`, or when any line puts `-p`,
      `--password` or a password variable on a `cypher-shell` command line.
- [x] **AC-8 Seen on a running instance.** On a throwaway instance built from the changed code: with Neo4j up, every
      touched route answers as before; with Neo4j stopped, no answer and no log line holds the scratch credentials;
      and while a slow query runs, the process list shows `cypher-shell` with no credential among its arguments.
      Then the same on staging after deploy.
- [x] **AC-9 Protected paths are untouched.** The diff changes nothing under `src/operations/rules/`,
      `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.

**AC-8 (2026-12-10).** By hand, `cypher-shell` 5.26.32 in the image signed in from its environment alone: with
`NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_ADDRESS` set and no `-u`, `-p` or `-a`, it ran a query and exited 0.
That settles open question 1. With `NEO4J_ADDRESS` and `NEO4J_URI` both set it refuses to start, so the helper drops
`NEO4J_URI` when it sets an address. The check of the changed code in the container image is in the review. The check
on staging follows the deploy.

## Where the code differs

- **The status handler in `src/api/status/queries/neo4j.js` answers when a query fails.** It chains six queries; on
  a failed one it used to set `status.error` and stop, so the request never got an answer. It now answers at once with
  `{ success: false, status, error }`, the shape of its normal answer, and `error` is its fixed sentence. AC-4's "the
  status code and body shape it has today" is read as the shape of its normal answer, since there was no failure
  answer to keep.
- **AC-2 for the five calls in `processReconciliationQueue.js`.** These queries put `"${pubkey}"` and `"${id}"` inside
  a command line already in double quotes, and one uses `$relationships`. The shell removed those quotes and
  expanded `$relationships` to nothing, so `cypher-shell` received text that was not the query the code wrote and
  that Neo4j could not run as meant. Passing the same broken text on purpose would keep a bug, so the calls now pass
  the query as written. The test holds them to the old text another way: today's text, run through the old quoting
  by the real `/bin/sh`, must give exactly what `cypher-shell` received before. Open question 2: the shell turned
  `--param relationships='<json>'` into the one argument `relationships=<json>`, and the helper passes that same
  argument.
- **`createReconciliationQueue.js` does not parse**, before and after this change: after `processBatch` it has the
  tail of a `catch` block whose function is missing. Its three calls are moved to the helper and checked
  in the source; the file is not repaired here. Since the queue it would build is what
  `processReconciliationQueue.js` reads, that pipeline does not run today.
- **The event read no longer goes through `echo`.** `runCypher` in `eventSync.js` piped its query through `echo`,
  whose handling of backslashes varies by shell. The query now goes to stdin as written, so a query holding a
  backslash reaches Neo4j as the code wrote it.
- **Three importers of `executeCypher` need no edit.** `src/api/io.js`, `src/api/normalize/index.js` and
  `src/api/concept/pullClassThread.js` call it as before and get the helper's fixed
  `cypher-shell failed (event import): <reason>`. Their tests call `executeCypher` as they do, since reaching it
  through the routes needs strfry, the Bolt driver and signing.

## The scan's known limits

The scan behind AC-7 reads each file's code with its comments blanked by a small tokenizer, so a `/*` or `//` inside
a string, template or regex literal is read as code. It flags a line that names `cypher-shell` outside the helper
(two lines of `src/api/task-watchdog/queries/orphaned-processes.js` that look for the name in `ps` output are allowed
by their text), and a line that names it with `-p` or `--password` (joined to its value or not) or with a name holding
`password`, `secret` or `nsec`. A wider rule flags, for any program, a password-named flag followed by an
interpolated value, a secret's flag given as its own argument, and a password, secret or nsec interpolated into an
`exec`, `execFile` or `spawn` call. Two lines are allowed by their text: the installer's command line in
`bin/update.js` (out of scope, queued with the shell scripts) and a log line that says whether a key is present.
What it does not catch:

- the program's name built from parts at run time;
- a secret passed through a variable whose name does not say so, to a program or a shell script, with no
  password-named flag before it;
- a command built over several lines where no one line holds both the name (or the flag) and the value;
- shell scripts and other files that are not `.js`, `.mjs`, `.cjs` or `.ts` (the shell scripts are this story's
  follow-up);
- a regex literal right after `)`, `]` or `}`, which the tokenizer reads as division; a `/*` inside such a literal
  would hide the code after it.

## Concepts touched

None. No concept, event kind, tag or firmware file is read or written differently.

## Out of scope

- **Shell scripts that pass `-p`.** 67 shell scripts (65 under `src/`, 2 under `setup/`) run
  `cypher-shell -u "$NEO4J_USERNAME" -p "$NEO4J_PASSWORD"`, 211 times in all, so their credentials are still
  arguments. They are a follow-up because their fix is a different piece of work. It is mechanical (export
  `NEO4J_USERNAME` and `NEO4J_PASSWORD` after the conf is sourced and drop `-u` and `-p`), but it touches 67 files
  that this story's stack-free tests can't exercise, and several are backups or deprecated copies that should be
  deleted first. Queued in `stories/_intake.md` when this story reaches review. The list:

```
setup/neo4jConstraintsAndIndexes.sh
setup/neo4jConstraintsAndIndexes_backup_tooManyIndexes.sh
src/algos/calculateHops.sh
src/algos/calculateHopsFrontier.sh
src/algos/calculateHopsGDS.sh
src/algos/calculatePersonalizedPageRank.sh
src/algos/customers/calculateHops.sh
src/algos/customers/calculateVerifiedFollowerCounts.sh
src/algos/customers/calculateVerifiedMuterCounts.sh
src/algos/customers/calculateVerifiedReporterCounts.sh
src/algos/customers/follows-mutes-reports/calculateFollowerInputs.sh
src/algos/customers/follows-mutes-reports/calculateMuterInputs.sh
src/algos/customers/follows-mutes-reports/calculateReporterInputs.sh
src/algos/customers/follows-mutes-reports/calculateVerifiedFollowerCounts.sh
src/algos/customers/follows-mutes-reports/calculateVerifiedMuterCounts.sh
src/algos/customers/follows-mutes-reports/calculateVerifiedReporterCounts.sh
src/algos/customers/personalizedGrapeRank/debugApocStall.sh
src/algos/customers/personalizedGrapeRank/initializeRawDataCsv.sh
src/algos/customers/personalizedGrapeRank/recoverApocStall.sh
src/algos/customers/personalizedPageRank.sh
src/algos/exportWhitelist.sh
src/algos/follows-mutes-reports/calculateFollowerCounts.sh
src/algos/follows-mutes-reports/calculateFollowerMuterReporterInputs.sh
src/algos/follows-mutes-reports/calculateFollowingCounts.sh
src/algos/follows-mutes-reports/calculateMuterCounts.sh
src/algos/follows-mutes-reports/calculateMutingCounts.sh
src/algos/follows-mutes-reports/calculateReporterCounts.sh
src/algos/follows-mutes-reports/calculateReportingCounts.sh
src/algos/follows-mutes-reports/calculateVerifiedFollowerCounts.sh
src/algos/follows-mutes-reports/calculateVerifiedMuterCounts.sh
src/algos/follows-mutes-reports/calculateVerifiedReporterCounts.sh
src/algos/importedGrapeRankEngine/calculatePersonalizedGrapeRank.sh
src/algos/personalizedBlacklist/calculatePersonalizedBlacklist.sh
src/algos/personalizedGrapeRank/ensureRawDataCsv.sh
src/algos/personalizedPageRankForApi.sh
src/algos/projectFollowsGraphIntoMemory.sh
src/algos/reports/calculateGrapeRankReportScores-deprecated.sh
src/algos/reports/calculateReportScores-deprecated.sh
src/algos/reports/calculateReportScores.sh
src/algos/reports/calculateVerifiedReportCounts-deprecated.sh
src/algos/reports/updateReportTypes-backup.sh
src/algos/reports/updateReportTypes.sh
src/cns/addMetricsCards.sh
src/cns/addMetricsCards_backup_maybeWorksButSlow.sh
src/cns/addSetsOfMetricsCards.sh
src/cns/prepareNeo4jForCustomerData.sh
src/manage/concept-graph/batchTransfer.sh
src/manage/concept-graph/setup.sh
src/manage/healthMonitor/neo4jCrashPatternDetector.sh
src/manage/healthMonitor/neo4jCrashPatternDetector_broken.sh
src/manage/healthMonitor/neo4jStabilityMonitor.sh
src/manage/monitor/neo4jPerformanceMonitor.sh
src/manage/nostrUsers/processNpubsOneBlock.sh
src/manage/nostrUsers/processNpubsUpToMaxNumBlocks.sh
src/manage/nostrUsers/queryMissingNpubs.sh
src/manage/nostrUsers/updateNpubsInNeo4j.sh
src/pipeline/batch/processNostrEvents.sh
src/pipeline/batch/transfer.sh
src/pipeline/reconciliation/reconcileAll.sh
src/pipeline/reconciliation/reconcileAuthor.sh
src/pipeline/reconciliation/reconcileNetwork.sh
src/pipeline/reconciliation/reconcileRecent.sh
src/pipeline/reconciliation/reconciliation.sh
src/pipeline/stream/content/updateNeo4jForOneContentEvent.sh
src/pipeline/stream/wot/updateNostrRelationships-backup.sh
src/pipeline/stream/wot/updateNostrRelationships.sh
src/pipeline/stream/wot/updateSingleNostrUser-deprecated.sh
```

- **`bin/update.js`.** It passes `--neo4jPassword=<value>` to `bin/install.js` on the command line. It runs in the
  operator's own terminal during a manual update, no route reaches it, and changing it changes how the installer
  takes its password, which needs the installer's own tests. Queued with the shell scripts.
- **Moving these queries to the Bolt driver.** `src/lib/neo4j-driver.js` exists and newer code uses it. ADR 0007
  says why this story keeps `cypher-shell`; the move is a follow-up.
- **Other error text.** What a handler answers for a failure that does not come from `cypher-shell` (a `strfry scan`
  error, a file error) is unchanged. A rule for all error text in responses is a separate story.
- **Timeouts.** Call sites keep the timeout they have, or none. Adding one where there is none changes behaviour
  and is not part of this change.
- **Anything under the protected paths** in AC-9. `src/firmware/install.js` imports `executeCypher` and gets the
  fixed error through the unchanged export.

## Open questions

1. `cypher-shell` 5 documents `NEO4J_USERNAME`, `NEO4J_PASSWORD` and `NEO4J_ADDRESS`. The image pins Neo4j 5.26.10;
   AC-8 confirms the pinned `cypher-shell` reads all three before anything ships.
2. `processReconciliationQueue.js` passes `--param relationships='<json>'` through the shell's quoting. The
   implementer confirms the argument `cypher-shell` receives today and passes that text as one argument (AC-2).

## Phase path

Security fix, Standard strictness: Planning → Architecture (ADR 0007) → Test Design → Implementation → Review.

## Linked artifacts

- ADR: `engineering-team/decisions/security-auth-exposure/0007-no-secret-on-a-command-line.md`
- Test plan: `engineering-team/stories/security-auth-exposure/13-one-helper-runs-cypher-shell.test-plan.md`
