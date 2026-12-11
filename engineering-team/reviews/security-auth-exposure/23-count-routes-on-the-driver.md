# Review of Story 23, the count routes run on the Bolt driver

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-11
**Diff:** `git diff origin/staging..HEAD`, commits `d703f22ef` (story, test plan, ADR 0010's amendment), `05c14dd12`
(tests) and `7776c2712` (the change).
**Story:** `engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/23-count-routes-on-the-driver.test-plan.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0010-queries-move-to-the-bolt-driver.md`, with its amendment
"the count routes' reads take 15 seconds"
**Book:** none yet

## Verdict

**PASS.** The code does what the story and ADR 0010 say, every answer the fixture recorded comes back the same, and the
suite killed every mutation that changes behaviour. The findings below are nits; none blocks the merge.

- The 8 reads are 15 `runCypher` calls at run time (the network status makes 13), each with a constant query named in
  its file, a read session and `{ timeout: 15000 }`. No request value reaches a query's text.
- The hops thresholds and the network status's hops values go through `wholeNumber`, so Neo4j gets integers; the
  influence thresholds go as JavaScript numbers, so it gets floats. `wholeNumber` is called inside the promise chain,
  so a `TypeError` from it would answer the failure sentence; the 400 check in front makes that unreachable.
- A bad threshold answers 400 before `systemctl` runs and before any driver call. The parsing is unchanged, so every
  value that answered 200 before still reaches the query with the same number.
- The four count routes answer failures through `answerFailure` with status 200, their old body shape and their old
  sentences. The three status routes log through `logFailure` and leave the failed count at 0. Each file requires the
  driver helper inside `driver()`, never when it loads.
- The `systemctl` check and the user and password checks are untouched apart from the dropped `neo4jUser` locals in
  the count routes and the list status, which only the `cypher-shell` call read.

91 mutations: 85 killed, 6 survived, all 6 equivalent (the table below). AC-12 (the live check) is owed to the epic's
measurement record, as the story says.

## Quality gates

- [x] Gate, run by the coordinator on `7776c2712` and read back with `node test/gate-status.js` (the script behind
      `npm run gate:status`):

      ```
      20261211T170100Z-41056-64dd [g69b-story23] on 7776c271: FAIL, exit 1, 11593 passed, 3 failed, 670 skipped, 608/608 suites; failed: router-stream-limit-on-connect
      ```

      The three failures are all in `router-stream-limit-on-connect`, which uses GNU `sed` options and fails the same
      way on unchanged `staging` on macOS (story 22's review records the same three). `count-routes-on-the-driver`
      passed 28, `one-helper-runs-cypher-shell` 69, `event-sync-on-the-driver` 31. AC-13 holds.
- [x] Suites on a copy of the worktree, unmutated: count-routes-on-the-driver 28 passed; one-helper-runs-cypher-shell
      69; event-sync-on-the-driver 31; answer-failure 55; failure-answers-scan 31; failure-answers-handlers 35;
      failure-answers-walk 21; host-state-reads 16. None failed.
- [x] The story's "before" claim: the new suite run on a copy holding the tests commit's source files gives 3 passed,
      25 failed, the three being the old-text check of AC-3 and the two gate cases of AC-9, as the story says.
- [x] Mutations: 91 on the 7 route files and `wholeNumber`, one at a time on the copy, each restored and checked by
      hash before the next.
- [x] `bash scripts/harness-lint.sh` on the copy: clean, 0 violations.
- [x] AC-14: `git diff --name-only origin/staging..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`,
      `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] The code commit touches the 7 route files, `src/lib/neo4j-driver.js` and the story's Test evidence; nothing under
      `test/` changed after the tests commit.
- [ ] AC-12 live check: not run (no Neo4j here). Owed to the epic's measurement record.

## Acceptance criteria

| AC | Met by the code | A test fails when it breaks |
|---|---|---|
| AC-1 constant queries, 15 s | yes; `hops-count.js:65`, `influence-count.js`, `blacklist-count.js`, `whitelist-preview-count.js:83`, `listStatus.js:111`, `rankingStatus.js:66`, `networkStatus.js:108-124` | yes (H1, H3, H4, H17, H20, I1, I4, B1, B2, W9, W14, L1, L2, R1, R3, R8, N3 to N6, N13) |
| AC-2 whole numbers as integers | yes; `neo4j-driver.js:143-146` | yes (H2, W4, N2, D1 to D6) |
| AC-3 same counts on the engine | yes | yes (H9, I8, I9, W1, W3, W11, W13, L7, R2, N9, N10, N14) |
| AC-4 answers as recorded | yes; the fixture's 8 answers equal story 13's recorded ones (checked against `origin/staging`'s `before.json`) | yes (H18, L7, R2, N9, N10) |
| AC-5 no count as no match | yes; `countOf` in each file | yes (H10, H15, B5, L5) |
| AC-6 400 before anything | yes; `hops-count.js:37-39`, `influence-count.js:37-39`, `whitelist-preview-count.js:46-48` | yes (H5 to H8, I2, I6, W6, W7, W12) |
| AC-7 fixed sentences | yes | yes (H12 to H14, I5, I7, B3, B4, W10, L3, L4, R4, R6, N7, N8, N11) |
| AC-8 no child process for Neo4j; lazy require | yes | yes (H16, B6, L6, N15) |
| AC-9 the gate as it was | yes | yes (H19, H21, L8, L9); the ranking and network status's user check is not tested, and can't fail today (nit 4) |
| AC-10 lists shrink | yes; 8 sites and their handlers left story 13's suite; `known.json` unchanged | the scan and story 13's suite pass |
| AC-11 story 22's suite | yes | 31 passed |
| AC-12 live check | not shown | owed |
| AC-13 gate | the coordinator's run above | holds |
| AC-14 protected paths | yes | checked by hand |

## Against ADR 0010

- **Constant query texts (Decision 4):** each file names its queries as constants. The whitelist preview's four texts
  are the four the old code could build, grouping included.
- **Request values only as parameters (Option 3A):** `$threshold`, `$influence`, `$hops`. The network status's fixed
  hops values are parameters too, which the story asks for.
- **Whole numbers (Decision 5):** `wholeNumber(n)` returns `neo4j.int(n)` for a safe integer and throws a `TypeError`
  for anything else, as the decision words it. Floats stay JavaScript numbers.
- **Timeouts (Decision 6 and this story's amendment):** every read has `{ timeout: 15000 }`. The amendment says why a
  read with no timeout before takes one now, and the story repeats it under "Decisions beyond ADR 0010".
- **Failures (Decision 7):** the count routes answer through `answerFailure` with their old status (200) and body
  shape. The status routes don't fail as a whole, so they log each failed read through `logFailure` and answer with the
  count at 0; the story states this and the ADR has no rule against it.
- **Lazy loading (Decision 9):** `const driver = () => require(...)` in each file. AC-8 checks it twice: by loading each
  file in a child Node and reading `require.cache`, and by installing a stand-in after hops-count loaded.
- **The gate:** the `systemctl` check and the password check run in front of each query as before; the 400 comes
  first, as the story's decision says.

## Behaviour parity

- **Keys and counts.** AC-4 compares each route's whole answer with story 13's recording, with `Date.now` fixed. I
  checked the new fixture against `origin/staging:test/fixtures/one-helper-runs-cypher-shell/before.json`: the 8
  answers are equal, and the 8 site texts are the recorded `query` fields unwrapped from their JSON.
- **The whitelist preview's four forms.** `PREVIEW_OR_UNBLACKLISTED` (`whitelist-preview-count.js:22`) is the old OR
  text with the blacklist clause appended, so Cypher reads it as `influence >= I OR (hops <= H AND not blacklisted)`.
  Cypher's AND binds tighter than OR, and `src/algos/exportWhitelist.sh:56-64` groups the two conditions before it
  appends the clause, so the preview can count a blacklisted user the export leaves out. The story is right about the
  quirk and lists it under Follow-ups. Keeping it is the right call for this story: the story is a move with the same
  answers, and changing what the route counts changes an answer the owner reads. The AC-3 case asserts that its graph
  tells the two groupings apart, so the quirk is pinned, and a later fix has to change that test on purpose (mutation
  W1 shows it would fail). My recommendation for the product owner is below.
- **The instance status.** `handleGetInstanceStatus` (`src/api/index.js:762-811`) is unchanged and gives each handler a
  response with only `json`. The three status handlers call only `res.json` (they use `logFailure`, never
  `answerFailure`, which calls `res.status`), so the instance status answers as before. AC-4's instance case checks the
  five parts from the three handlers, built as `index.js` builds them (nit 1).
- **Bad input.** AC-6 asserts, for 12 bad requests, the 400 body, no child process and no driver call.

## Secrets and leaks

- The count routes answer only their fixed sentences. The status routes answer only counts.
- Every failure goes through `logFailure`, which writes the label, the reason from the closed list, the error's name
  and a short code, and frames from the checkout's own files. AC-7 throws each failure kind with a marker, a host and
  port and the query text in the driver error's message, and finds none of them in an answer or a log line, for every
  route and kind, and for one failed read among the network status's 13.
- The one new `console.error` (`listStatus.js:117`, a row with no count) is a fixed sentence.
- No password, URI or user reaches a query or a log line; the driver takes its credentials from the conf.

## The shared stand-in, `test/helpers/neo4jDriverStandIn.js`

Still faithful, and story 22's suite passes (31) with both changes.

- `wholeNumber` is the real one, loaded from a copy of the helper apart from `require.cache`, as `toJS` is. Mutations
  D2 to D5, made to the real helper, failed the suite's control through the stand-in, which shows it is the real
  function and not a copy.
- A rule's `rows` may be a function of the call's parameters. It gets the parameters as sent, Neo4j integers
  included, and its rows still go through the real `toJS`. A function that throws rejects the read, which AC-7's
  "one read of many fails" case uses.
- The engine form's rows don't go through `toJS`; the engine gives counts as plain numbers, so the routes see what
  the real helper would give. This is story 22's design and needs no change here.

## Findings

### Must fix

None.

### Should fix

None.

### Nits

1. **The instance status is checked through a copy of its builder.** `test/count-routes-on-the-driver.test.js:217-226`
   rebuilds the five parts the way `src/api/index.js:772-802` does, without calling `handleGetInstanceStatus`. A change
   to the real builder would not show here. Fix, when a later story next edits this suite or `index.js`: call the
   exported `handleGetInstanceStatus` with the strfry and Neo4j status reaching the child_process stand-in, or add a
   source check that `index.js` still takes `whitelist`, `blacklist`, `grapeRank`, `pageRank` and `followsNetwork` from
   the three handlers.
2. **`countOf` is copied into 7 files.** `hops-count.js:24`, `influence-count.js:24`, `blacklist-count.js:22`,
   `whitelist-preview-count.js:30`, `listStatus.js:19`, `rankingStatus.js:18`, `networkStatus.js:21`. The copies are
   identical today. Fix: one exported function (beside `wholeNumber`, or a small module under `src/api/`), in the next
   story that edits these files.
3. **A throw in a count route's success handler is not caught.** `hops-count.js:63-72` and the three like it use
   `.then(onRows, onError)`, so `onError` does not see a throw inside `onRows`. The old code had the same shape, and with
   the real helper `rows` is always an array, so nothing reaches it today. Fix: `.then(onRows).catch(onError)`;
   `answerFailure` already handles an answer that was sent.
4. **The ranking and network status's user check is untested (mutations R5, N16).** `rankingStatus.js:64`,
   `networkStatus.js:101`. Dropping `neo4jUser &&` passes every suite. It is equivalent today:
   `getConfigFromFile('NEO4J_USER', 'neo4j')` answers the default for a missing or empty key
   (`src/utils/config.js:34-43`, `:79-80`), so the user is never empty. Fix: none needed; a sentence in the story's
   "A gate in front" saying the user check can't fail would stop the next reader looking for its test.
5. **The test plan's eight edge cases are left unticked.** `23-count-routes-on-the-driver.test-plan.md`, "Edge
   cases". Each is covered (AC-1, AC-6, AC-5, AC-3, AC-1's `logic: 'and'` case, AC-7's one-of-many case, and the paired
   assertions). Fix: tick them, naming the test for each.

### Harness friction

1. The coordinator's gate was reading the worktree, so the gate line above was read from its run record with
   `node test/gate-status.js --run 20261211T170100Z-41056-64dd`, and every suite and mutation ran on a copy.

## Public-repository check

No person's name, no task or proposal id and no host in the added text (`git diff origin/staging..HEAD`, added lines,
searched for names, ids of the board's form and em dashes). No em dash in the added lines. The story points to
`docs/loom/`, which already exists on `staging`, as story 22 did. The code's comments name the story as
`security-auth-exposure #23`, the form the epic already uses.

## Mutation table

91 mutations, one at a time on a copy of the worktree. Each ran `count-routes-on-the-driver`; a survivor then ran
`one-helper-runs-cypher-shell`, `event-sync-on-the-driver`, `failure-answers-scan`, `failure-answers-handlers`,
`failure-answers-walk`, `host-state-reads` and `answer-failure`. **Killed: 85. Survived: 6, all equivalent.** Every
kill was by `count-routes-on-the-driver`; the test named is the first that failed.

`src/api/algos/hops/queries/hops-count.js`

| # | Mutation | Result |
|---|---|---|
| H1 | query `<=` to `<` | killed, AC-1 and AC-3 |
| H2 | threshold sent as a JavaScript number | killed, AC-2 |
| H3 | timeout 1500 | killed, AC-1 |
| H4 | no transaction config | killed, AC-1 |
| H5 | 400 check removed | killed, AC-6 |
| H6 | 400 check with `Number.isInteger` (past 2^53 let through) | killed, AC-6 |
| H7 | 400 becomes 500 | killed, AC-6 |
| H8 | 400 check moved after the `systemctl` gate | killed, AC-6 |
| H9 | `countOf` refuses 0 | killed, AC-3 |
| H10 | `countOf` takes a fraction | killed, AC-5 |
| H11 | `countOf` reads the last row | survived, equivalent: `RETURN count(n)` with no grouping key gives exactly one row |
| H12 | failure status 500 | killed, AC-7 |
| H13 | failure label changed | killed, AC-7 |
| H14 | failure answers `error.message` | killed, AC-7 |
| H15 | no-count sentence changed | killed, AC-5 |
| H16 | driver helper required at load | killed, AC-8 (both cases) |
| H17 | threshold written into the query text | killed, AC-1 |
| H18 | count answered as a string | killed, AC-3, AC-4, AC-6 |
| H19 | password check removed | killed, AC-9 |
| H20 | read through `writeCypher` | killed, AC-1, AC-2 |
| H21 | `systemctl` gate removed | killed, AC-9 |

`src/api/algos/graperank/queries/influence-count.js`

| # | Mutation | Result |
|---|---|---|
| I1 | query `>=` to `>` | killed, AC-1 and AC-3 |
| I2 | 400 check lets `Infinity` through | killed, AC-6 |
| I3 | threshold sent as a string | killed, AC-1, AC-2, AC-3 |
| I4 | no transaction config | killed, AC-1 |
| I5 | failure label changed | killed, AC-7 |
| I6 | 400 check removed | killed, AC-6 |
| I7 | failure answers the bad-input sentence | killed, AC-7 |
| I8 | `parseFloat` to `Number` (`0.5abc` refused) | killed, AC-3, AC-6 |
| I9 | threshold rounded to 2 places | killed, AC-3 |

`src/api/lists/queries/blacklist-count.js`

| # | Mutation | Result |
|---|---|---|
| B1 | query `= 1` to `>= 1` | killed, AC-1 |
| B2 | no transaction config | killed, AC-1 |
| B3 | failure label changed | killed, AC-7 |
| B4 | failure status 500 | killed, AC-7 |
| B5 | no count answers success with 0 | killed, AC-5 |
| B6 | driver helper required at load | killed, AC-8 |

`src/api/lists/queries/whitelist-preview-count.js`

| # | Mutation | Result |
|---|---|---|
| W1 | OR form grouped as the export groups it | killed, AC-1 and AC-3 |
| W2 | `logic=and` read as AND | killed, AC-1 |
| W3 | AND form ignores the blacklist | killed, AC-1 and AC-3 |
| W4 | hops sent as a JavaScript number | killed, AC-2 |
| W5 | influence sent as a string | killed, AC-1, AC-2, AC-3 |
| W6 | 400 check on influence only | killed, AC-6 |
| W7 | 400 check on hops only | killed, AC-6 |
| W8 | parameters swapped | killed, AC-1, AC-2, AC-3 |
| W9 | no transaction config | killed, AC-1 |
| W10 | failure label changed | killed, AC-7 |
| W11 | `blacklist=false` read as true | killed, AC-1 and AC-3 |
| W12 | 400 with the failure sentence | killed, AC-6 |
| W13 | OR with blacklist runs the AND text | killed, AC-1 and AC-3 |
| W14 | AND form `>=` to `>` | killed, AC-1 and AC-3 |

`src/api/lists/listStatus.js`

| # | Mutation | Result |
|---|---|---|
| L1 | query `= 1` to `= true` | killed, AC-1 and AC-3 |
| L2 | no transaction config | killed, AC-1 |
| L3 | failure label changed | killed, AC-7 |
| L4 | failure logs the error object | killed, AC-7 |
| L5 | no count written as `null` | killed, AC-5 |
| L6 | driver helper required at load | killed, AC-8 |
| L7 | alias `count` for `userCount` | killed, AC-3, AC-4 |
| L8 | `systemctl` gate removed | killed, AC-9 |
| L9 | password check removed | killed, AC-9 |

`src/api/ranking/rankingStatus.js`

| # | Mutation | Result |
|---|---|---|
| R1 | query threshold 0.5 | killed, AC-1 and AC-3 |
| R2 | alias `count` for `verifiedCount` | killed, AC-3, AC-4 |
| R3 | no transaction config | killed, AC-1 |
| R4 | failure label changed | killed, AC-7 |
| R5 | user check dropped | survived, equivalent: the user is never empty (nit 4) |
| R6 | failure not logged | killed, AC-7 |
| R7 | no count written as `count \|\| 0` | survived, equivalent: the count starts at 0 |
| R8 | query `>=` to `>` | killed, AC-1 and AC-3 |

`src/api/network/networkStatus.js`

| # | Mutation | Result |
|---|---|---|
| N1 | hops 10 not read | killed, AC-1, AC-2, AC-3 |
| N2 | hops sent as a JavaScript number | killed, AC-2 |
| N3 | disconnected read without `IS NULL` | killed, AC-1 and AC-3 |
| N4 | follows network `<` to `<=` | killed, AC-1 |
| N5 | hops reads without transaction config | killed, AC-1 |
| N6 | follows network read without transaction config | killed, AC-1 |
| N7 | hops failure label changed | killed, AC-7 |
| N8 | follows network failure under the hops label | killed, AC-7 |
| N9 | 999's count written at 0 | killed, AC-3, AC-4 |
| N10 | hops alias `userCount` | killed, AC-3, AC-4 |
| N11 | hops failure thrown on into `Promise.all` | killed, AC-7 |
| N12 | 999 read through the `$hops` text | killed, AC-1, AC-2, AC-3 |
| N13 | disconnected read without transaction config | killed, AC-1 |
| N14 | total also written to hops 0 | killed, AC-3, AC-5 |
| N15 | driver helper required at load | killed, AC-8 |
| N16 | user check dropped | survived, equivalent: the user is never empty (nit 4) |

`src/lib/neo4j-driver.js`, `wholeNumber`

| # | Mutation | Result |
|---|---|---|
| D1 | `Number.isInteger` (2^53 taken) | killed, AC-2 |
| D2 | plain `Error` | killed, AC-2 and the control |
| D3 | returns the JavaScript number | killed, AC-2 and the control |
| D4 | takes a fraction | killed, AC-2 and the control |
| D5 | no check | killed, AC-2 and the control |
| D6 | not exported | killed, AC-1, AC-2 |
| D7 | `neo4j.int(Math.trunc(n))` after the check | survived, equivalent: the check lets only integers through |
| D8 | check lets `null` through | survived, equivalent in effect: `neo4j.int(null)` throws its own `TypeError` |

## For the product owner

1. **The whitelist preview's grouping.** With `logic=OR` and `blacklist=true` the preview counts blacklisted users
   above the influence threshold, which `exportWhitelist.sh` leaves out of the whitelist. I recommend grouping the
   preview's OR conditions as the export does, so the preview counts what the export writes. It is a one-line change
   to `PREVIEW_OR_UNBLACKLISTED` and the AC-3 case, and it changes the number the owner sees for that combination, so
   it needs your ruling and its own story.
2. **Public reads share the driver's pool with the owner's writes.** The overview page loads the list, ranking and
   network status together, 15 reads at once, and the pool holds 20 connections. Two page loads at the same moment
   queue reads; with Neo4j slow, an event import or firmware install waits up to 30 seconds for a connection behind
   them. The 15-second timeout bounds how long Neo4j works on a read, but not the wait for a connection. Before this
   story each read started a `cypher-shell` JVM, which cost the host more. Accept this, or rule a later change: a
   second, smaller pool for public reads, or one query for the network status's 13 counts.
3. **AC-12 is owed** to the epic's measurement record: the 7 routes answering the counts they did on an instance.

## On PASS

- [ ] The story's `**Status:**` flip to `Done` is left to the coordinator: by brief, this commit holds the review file
      alone.
- [ ] Completion detection: the story belongs to no book yet, so there is none to offer.
