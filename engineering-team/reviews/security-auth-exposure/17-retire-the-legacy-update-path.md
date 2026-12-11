# Review of Story 17, retire the legacy update path, and the docs stop showing a password on a command line

**Reviewer:** Claude (acting as Reviewer, a subagent separate from the author)
**Date:** 2026-12-10
**Diff:** commits `bd22b88c1` (story, test plan, intake), `00e2d5f88` (tests) and `a73328a46` (the change), over base `88b51da9f`.
**Story:** `engineering-team/stories/security-auth-exposure/17-retire-the-legacy-update-path.md`
**Test plan:** `engineering-team/stories/security-auth-exposure/17-retire-the-legacy-update-path.test-plan.md`
**ADR:** none
**Book:** none yet

## Verdict

**PASS WITH FIXES.** The change is right. `bin/update.js` is gone, nothing in the tree runs it or names it outside the history, and the four doc commands are correct for this image as far as a read of the conf template, the two compose files and ADR 0007 can show. The fixes are in the scan that keeps the docs this way. It looks for `-p` and `--password` on a `cypher-shell` line, so it passes the three spellings nearest to the forms this story chose, each of which puts the password back on a command line (finding 1). Findings 2 to 6 are smaller gaps in the same suite. Findings 7 to 10 are documents and one question for the live check. AC-7 and AC-8 belong to the builder and are left unticked here.

## Quality gates (run by the reviewer)

- [x] `node test/legacy-update-path-retired.test.js`: **8 passed, 0 failed**, on a detached worktree of HEAD (`a73328a46`).
- [x] `node test/one-helper-runs-cypher-shell.test.js`: **105 passed, 0 failed**, on the same copy.
- [x] Mutations: 80 on the copy, one at a time, both suites run for each. 46 killed, 34 survived. The table is at the end.
- [x] AC-9: `git diff --name-only 88b51da9f..HEAD` names nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js`.
- [x] A search of my own, separate from the suite, for anything that still runs or documents the update path, and for any doc that still gives `cypher-shell` a password (sections 1 and 2).
- [ ] Full `npm test` and `npm run gate:status`: not run by the reviewer. AC-8 is the builder's.
- [ ] A container, Docker, a real `cypher-shell`: not run, by brief. AC-7 is the builder's.

## 1. The update path

- **The file and the script.** `bin/update.js` is not on disk and not in `git ls-files`. `package.json` has no `update` script, and no script, `bin` entry or `files` entry names the file.
- **What ran it on the base.** A search of the base outside `engineering-team/` and `public/` finds four mentions: the `update` npm script, the comment in `bin/uninstall.sh`, row 329 of `OPEN.md`, and story 13's allowance. The story's sentence "nothing in the repository runs `bin/update.js` except the `update` script" is true. No file requires it, no workflow, Dockerfile, supervisor conf or systemd unit starts it.
- **What it did.** On the base, lines 165 and 170 clone `github.com/Pretty-Good-Freedom-Tech/brainstorm`, and lines 233 to 238 add `--neo4jPassword=<value>` to the installer's command and run it. The story describes both correctly.
- **What still names it at HEAD.** Outside `engineering-team/`: `OPEN.md:361`, which now says the file was deleted, and `docs/legacy/UPDATE_INSTRUCTIONS.md:15`, which says it is retired. The other hits for `update.js` are `src/api/dlist-curation/update.js` and its tests, a different file.
- **The legacy doc.** The "Easiest option" section and its three `sudo npm run update` blocks are gone. The paragraph in their place says the script is retired, gives the two reasons, and links `../QUICKSTART.md`, which exists. The manual paths below it are unchanged. They still show `--neo4jPassword=…` against the prototype's installer; the story lists that under "Out of scope" and the intake has the entry.
- **`docs/legacy/INSTALLATION_INSTRUCTIONS.md:210`** links the update instructions at `docs/UPDATE_INSTRUCTIONS.md`, a path that did not resolve before this story either. Not part of this change.

## 2. The four doc commands

Each command, read against the files that decide whether it works:

| Doc | Command | What it relies on | Holds? |
|---|---|---|---|
| `BIBLE.md:1543`, `docs/DEVELOPMENT.md:246` | `docker compose exec tapestry bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME="$NEO4J_USER"; echo "…" \| cypher-shell'` | `config/brainstorm.conf.template:70-72` exports `NEO4J_URI`, `NEO4J_USER` and `NEO4J_PASSWORD`; the service is named `tapestry` in `docker-compose.yml` and `docker-compose.dev.yml` | Yes. The single quotes keep `$NEO4J_USER` for the container's shell. The compose files set no `NEO4J_ADDRESS`, so the case ADR 0007 names (`cypher-shell` 5 refuses `NEO4J_ADDRESS` and `NEO4J_URI` together) does not arise. It is the export story 16's scripts use. |
| `deploy/RUNBOOK.md:203` | `docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j` | `deploy/templates/brain.compose.yml:10,17` names the container and gives it `NEO4J_PASSWORD` | Yes. `docker exec` passes the container's environment on, `cypher-shell` reads the password from it, and `-it` gives it a terminal to ask on if the variable is empty. |
| `OPERATIONS.md:580` | `docker exec -it -e NEO4J_USERNAME=neo4j tapestry cypher-shell`, then the `ALTER` at the prompt | `docker-compose.yml:3,23` names the container and gives it `NEO4J_PASSWORD` | Yes. Only the user name is an argument of `docker`. Neither password is on a command line. |

No tracked Markdown file outside `engineering-team/` has `cypher-shell` with a password flag on one line or split over two. The remaining `cypher-shell` lines in the docs are prose, `sudo cypher-shell -u neo4j` in `docs/legacy/TROUBLESHOOTING.md:13`, and one line in `ledger/` that finding 1 covers.

## 3. The acceptance criteria and the story's claims

- **AC-1 to AC-6** hold, by the suite and by the searches above.
- **AC-9** holds (quality gates).
- **AC-7 and AC-8** are the builder's. The boxes are unticked, "Test evidence" is empty and the status is "In Progress", which is right until those two are recorded.
- **Claims checked and true:** the legacy folder's README calls its contents "largely deprecated"; `OPEN.md` row 329 lists the file; the review of story 16 named three of the four docs; the suite is registered after story 16's; the two intake entries are marked picked up and the `bin/install.js` entry is added (`bin/install.js:44-45` reads the flag).
- **One claim that needs a word.** The story says current installs "update by pulling a new image", and the legacy doc sends the reader to the quickstart. The quickstart does not say how to update (finding 7).

## Findings

### Fix before merge

1. **The doc scan passes a password given to `cypher-shell` any way other than `-p` or `--password` (medium).** `test/legacy-update-path-retired.test.js:27,77-84`.
   - `docker exec -it -e NEO4J_PASSWORD=<password> brain-<slug>-tapestry cypher-shell -u neo4j` passes (D21). It is one edit away from the runbook's new line, and the password is then an argument of `docker`, visible in the process list.
   - `docker compose exec tapestry bash -c 'NEO4J_PASSWORD=<password> cypher-shell -u neo4j'` passes (D22). The password is inside an argument of `bash`.
   - `docker exec tapestry cypher-shell "ALTER CURRENT USER SET PASSWORD FROM '<OLD>' TO '<NEW>';"` passes (D20). The old `OPERATIONS.md` line had both passwords twice, once after `-p` and once in this statement. A later edit that brings the statement back as an argument passes the suite.
   **Fix:** add two patterns to AC-6 and a control line for each: `NEO4J_PASSWORD=` followed by a value and then `cypher-shell` on the same line (`/NEO4J_PASSWORD=\S[^\n]*cypher-shell/`), and `cypher-shell` followed by `SET PASSWORD` on the same line (`/cypher-shell\b[^\n]*\bSET PASSWORD\b/i`). I ran both over the tracked Markdown outside `engineering-team/`. The first has no hit: the `.env` examples (`NEO4J_PASSWORD=change_me…`) are on lines of their own. The second has one, `ledger/2026-10-31-rotate-secrets-after-log-fix.md:18`, which sketches the rotation as `docker exec tapestry cypher-shell … ALTER CURRENT USER SET PASSWORD`. Reword that line to send the reader to `OPERATIONS.md` §9.10, or treat `ledger/` as history in the scan and say so in the test plan.

### Should fix

2. **The `-p` pattern wants one of a short list of characters after the flag, and the scan reads `.md` only, in lower case (low to medium).** `test/legacy-update-path-retired.test.js:27,80`.
   - `-p=secret`, `-p{{password}}`, `-p[password]` and `-p*****` pass (D10, D12, D13, D14).
   - A doc named `docs/NEO4J.MD` or `docs/neo4j-notes.txt` is not read (D16, D17).
   - No control line uses the `'` branch or the `<` branch, so dropping either passes (T03, T05).
   **Fix:** `cypher-shell` has no other option that starts with `-p`, so match the flag alone: `/cypher-shell\b[^\n`|]*?\s(-p|--password\b)/`. The four "passed" control lines still pass it and the tree has no hit. Compare the extension without case and add `.markdown` and `.txt`. Keep the pipe-inside-quotes case (D15) and the second-line case (D11) under "Known limits".

3. **The `bin/` check does not see the spellings a file under `bin/` would use (low to medium).** `test/legacy-update-path-retired.test.js:60`. The pattern refuses a `/` in front of `update.js`, to step over `dlist-curation/update.js`. So `./update.js` in `bin/install.js` passes, and so does `require('./update')` (M23, M24). Nothing checks that the pattern can match at all (T15).
   **Fix:** refuse only the directory that is meant: `/(^|[^\w-])(?<!dlist-curation\/)update\.js\b|require\(\s*['"]\.\/update['"]\s*\)/`. No file under `bin/` matches it today. Add a control: the pattern must flag `# (also added step in update.js to cp this file from brainstorm)`, the comment this story removed.

4. **The legacy doc may show the script run, as long as it does not write `npm run update` (low).** `test/legacy-update-path-retired.test.js:64-70`. The doc is exempt from AC-3 because it names the script to say it is retired. A block added to it with `sudo node bin/update.js --neo4jPassword=secure123` passes (M29).
   **Fix:** in AC-4, assert that exactly one line of the doc holds `update.js`, the line that says it is retired.

5. **If `git ls-files` returns nothing, three of the eight tests pass without reading a file (low).** `test/legacy-update-path-retired.test.js:18`. `tracked()` ignores the exit status. On a copy with no `.git` (an archive, an image), both AC-3 tests and the AC-6 scan pass on an empty list, and AC-1 loses its second check (T08). AC-3's own pattern has no control either (T09).
   **Fix:** assert in `tracked()` that the status is 0 and that the list holds `package.json` and the suite's own file. Add a control for AC-3's pattern beside AC-6's: it must flag `sudo npm run update` and `"update": "node bin/update.js"`, and must not flag `src/api/dlist-curation/update.js`.

6. **AC-3 knows one spelling of the command (low).** `test/legacy-update-path-retired.test.js:53`. `npm  run update` with two spaces, `npm run-script update`, `yarn update`, `cd bin && node update.js` and `node ./bin/update` with no extension pass, in a doc, a script or `package.json` (M11, M13, M16, M17, M19, M20, M26). With the file gone each of these commands fails when run, and a copy of the script under another name is caught by AC-3 (its own text names `bin/update.js`) and by story 13's scan (M04 to M07). What is left is a stale instruction that fails when followed.
   **Fix:** widen the pattern to `/bin\/update(\.js)?(?![\w.-])|npm\s+(run|run-script)\s+update(?![\w-])/`. It has no hit in the tree and steps over `bin/update-config.sh`. List `yarn update` and `cd bin && node update.js` under "Known limits".

### Low

7. **The legacy doc's "Update" section no longer says how to update anything current** (`docs/legacy/UPDATE_INSTRUCTIONS.md:15-18`). It links the quickstart, which covers a first install and has no update step. The story's "update by pulling a new image" is written down for hosted brains only, in the "Update every brain" row of `deploy/RUNBOOK.md`. I found no doc that says it for a single Docker install.
   **Fix:** add one sentence to the paragraph that says how a Docker install updates, in words the builder has run, or link the doc that says it. If no such doc exists, that is an intake line.

8. **For the live check: does `cypher-shell` keep the `ALTER` line in its history file?** `OPERATIONS.md:580-582` has the operator type both passwords at the prompt. An interactive `cypher-shell` keeps a history of what was typed, in a file in the home directory of the user inside the container. I could not run it to see whether 5.26.10 leaves password statements out. It puts nothing in the process list and is smaller than what the line replaced, but the passwords would then sit in a file in the container until it is recreated.
   **Fix:** after the rotation in the live check, look in the exec user's home directory in the container for a `cypher-shell` history file and search it for the `ALTER`. If the statement is there, add a step to the doc that clears it, and note the result in the story either way.

9. **Two tracked backup copies still give `cypher-shell` the password with `-p`.** `src/pipeline/reconcile/createReconciliationQueue.js.backup:63,81,175` and `createReconciliationQueue.js.bak:108,205,223` build `cypher-shell … -p "${config.neo4jPassword}"`. Nothing names either file, and neither can be run by its name. Story 13's scan reads `.js`, story 16's reads `.sh`, and this story's reads Markdown, so no scan sees them. They are outside this story.
   **Fix:** an intake line: delete both, as story 15 deleted the unused script copies.

10. **The test plan's "Known limits" is short of what the table shows** (`…17-retire-the-legacy-update-path.test-plan.md:44-48`).
    **Fix:** after findings 1 to 6, list what is still open: a flag on a second line, a pipe inside a quoted argument before the flag, other programs, an untracked file, spellings of the update command outside the pattern, and docs under `engineering-team/`.

### Not findings

- **M32.** The legacy paragraph cut down to "`bin/update.js` is retired" and the link passes. That is what AC-4 asks for; the reasons are in the story.
- **M21, D18.** A new file that is not tracked is not read. The suite reads `git ls-files` by design. With `git add -N` the same file is caught (M22, D19).
- **D23.** `neo4j-admin dbms set-initial-password <password>` in a doc passes. The test plan lists other programs as a limit, and the entrypoint's use of that command is the next story.
- **D25.** Prose such as "run cypher-shell with the -p flag" is flagged when `-p` is not in backticks. A false hit that costs a pair of backticks is acceptable.
- **A control that passed.** `cypher-shell -u neo4j -P "pw=>1"` (a query parameter, upper case) is not flagged, which is correct. It is not counted in the tally.
- **T10, T11, T13.** Each weakens one test and makes the regression that test is for. They survive because one test covers each of those criteria. T12 is the same kind and is killed, because AC-3 reads the test file that holds the allowance.
- **T14.** Taking the suite's line out of `test/registry.js` fails nothing in this suite, in story 13's, or in `test/stack-free-npm-test.test.js`. Whether any suite checks that every test file is registered is a question about the registry and is outside this story.
- **The rotation's last line** (`OPERATIONS.md:584`), `supervisorctl restart brainstorm    # or: docker compose up -d`, is unchanged by this story. As I read `docker/entrypoint.sh`, the conf is rendered when the container starts, so only the second form picks up the new `.env` value. Worth an intake line.

## Public-repository check

- No person's name, board id, hosted name or home-directory path in the story, the test plan, the test, the intake entries, the changed docs or the three commit messages.
- The exposure is described one way throughout the new text: a password on a command line is visible in the process list. The new text names no route or handler.
- The prose is plain.

## Live check

Run by the builder on 2026-12-10, in throwaway containers of an existing image built from `staging`, with this
branch's `src/` mounted and a writable copy of `setup/`, and the container's own Neo4j up with scratch credentials. No
image was built.

Each new doc command was run in the container. While they ran, a loop read the host's and the container's process
lists, pausing 0.05 seconds between reads.

| Doc | Command as run | Result |
|---|---|---|
| `BIBLE.md`, `docs/DEVELOPMENT.md` | `docker exec <c> bash -c 'source /etc/brainstorm.conf; export NEO4J_USERNAME="$NEO4J_USER"; echo "MATCH (n) RETURN count(n)" \| cypher-shell'` | `count(n) 0` |
| `deploy/RUNBOOK.md` | `docker exec -i <c> cypher-shell -u neo4j`, with `RETURN 1 AS ok;` typed | `ok 1` |
| `OPERATIONS.md` | `docker exec -i -e NEO4J_USERNAME=neo4j <c> cypher-shell -d system`, with the `ALTER … FROM '<old>' TO '<new>'` typed | exit 0; the new password signs in (`ok 1`); the old one is refused (`unauthorized due to authentication failure`) |

Process lines sampled: 2,908, of which 107 name `cypher-shell`. Lines holding either password: 0.

**Finding 8, checked.** The rotation was run again on a terminal (`docker exec -it` under `script`), typed at the
prompt as `OPERATIONS.md` says. It worked, and it left one line holding both passwords in
`/root/.neo4j/.cypher_shell_history`, the container's only cypher-shell history file. `OPERATIONS.md` now deletes the
file after `:exit`; run again with that step, the file holds no password line.

## Gate

Run by the builder with `npm test` on `a73328a46` (record `20261210T234939Z-71352-6cd4`): 553 suites, 10480 passed,
3 failed, 670 skipped. The only failing suite is `router-stream-limit-on-connect` (P1 to P3), which fails the same way
on `staging` on this machine because its scripts call GNU `sed` and macOS has BSD `sed`. The run after the fixes is
under Fixes.

## Mutation table

Each mutation was made on a detached worktree of `a73328a46`, alone, and undone before the next. Both `node test/legacy-update-path-retired.test.js` and `node test/one-helper-runs-cypher-shell.test.js` were run for each. "Killed by" names the failing criteria of this story's suite, and "story 13" where that suite failed. The suite reads `git ls-files`, so a mutation that adds a file says whether the file was added to the index: M02 and M04 to M07, M20, D16 and D17 with `git add`, M22 and D19 with `git add -N`, M03 in the index only, M01, M21 and D18 untracked.

M: the update path. D: the docs. T: the suite's own logic.

| # | Mutation | Result | Killed by | Note |
|---|---|---|---|---|
| M01 | restore bin/update.js, untracked | killed | AC-1, story 13 |  |
| M02 | restore bin/update.js, git add | killed | AC-1, AC-3, story 13 |  |
| M03 | bin/update.js back in the index only, not on disk | killed | AC-1, AC-3 |  |
| M04 | restore the script as bin/update-legacy.js (git add), no npm script | killed | AC-3, story 13 | the file's own text names `bin/update.js` |
| M05 | restore the script as bin/upgrade.js (git add) with an 'upgrade' npm script | killed | AC-3, story 13 | same |
| M06 | restore the script as scripts/update.js (git add) | killed | AC-3 | the file's own text |
| M07 | restore as bin/update.cjs (git add) with the 'update' npm script | killed | AC-2, AC-3, story 13 |  |
| M08 | re-add "update": "node bin/update.js" | killed | AC-2, AC-3 |  |
| M09 | add "upgrade": "node bin/update.js" | killed | AC-2, AC-3 |  |
| M10 | add "update": "echo retired" | killed | AC-2 |  |
| M11 | add "upgrade": "cd bin && node update.js" | survived | none | finding 6 |
| M12 | package.json bin map names ./bin/update.js | killed | AC-3 |  |
| M13 | add "upgrade": "node ./bin/update" (no extension) | survived | none | finding 6 |
| M14 | restore the comment in bin/uninstall.sh | killed | AC-3 |  |
| M15 | README.md: sudo npm run update | killed | AC-3 |  |
| M16 | README.md: npm  run update (two spaces) | survived | none | finding 6 |
| M17 | README.md: npm run-script update | survived | none | finding 6 |
| M18 | docs/QUICKSTART.md: node bin/update.js | killed | AC-3 |  |
| M19 | docs/QUICKSTART.md: cd bin && sudo node update.js | survived | none | finding 6 |
| M20 | new setup/run-update.sh runs ../bin/update with no extension (git add) | survived | none | finding 6 |
| M21 | new docs/UPGRADE.md with npm run update, untracked | survived | none | by design: the suite reads tracked files |
| M22 | new docs/UPGRADE.md with npm run update, git add -N | killed | AC-3 |  |
| M23 | bin/install.js names ./update.js | survived | none | finding 3 |
| M24 | bin/install.js: require('./update') | survived | none | finding 3 |
| M25 | bin/backup.js comment names update.js | killed | AC-3 |  |
| M26 | setup script comment: yarn update | survived | none | finding 6 |
| M27 | legacy doc back to the base text | killed | AC-4 |  |
| M28 | legacy doc keeps the paragraph and gains a 'sudo npm run update' block | killed | AC-4 |  |
| M29 | legacy doc gains 'sudo node bin/update.js --neo4jPassword=...' block | survived | none | finding 4 |
| M30 | legacy doc: 'is retired' -> 'is deprecated' | killed | AC-4 |  |
| M31 | legacy doc: 'is not retired' | killed | AC-4 |  |
| M32 | legacy doc paragraph cut to one line with no reason given | survived | none | not a finding: the sentence the criterion asks for is there |
| M33 | legacy doc: link to the quickstart removed | killed | AC-4 |  |
| M34 | legacy doc: link gains an anchor that does not exist | killed | AC-4 |  |
| M35 | docs/QUICKSTART.md deleted | killed | AC-4 |  |
| M36 | legacy doc says a script is retired without naming it | killed | AC-4 |  |
| M37 | story 13's allowance back as it was | killed | AC-3, AC-5 | AC-3 fails too, since the test file is scanned |
| M38 | allowance back with a double-quoted key | killed | AC-3 | by AC-3 only; AC-5 misses the double-quoted key |
| M39 | allowance back with a computed key | killed | AC-3 | by AC-3 only |
| M40 | allowance and the file both back | killed | AC-1, AC-3, AC-5 |  |
| D01 | BIBLE.md line back to the base | killed | AC-6 |  |
| D02 | docs/DEVELOPMENT.md line back to the base | killed | AC-6 |  |
| D03 | deploy/RUNBOOK.md cell back to the base | killed | AC-6 |  |
| D04 | OPERATIONS.md rotation back to the base | killed | AC-6 |  |
| D05 | README.md: --password=secret | killed | AC-6 |  |
| D06 | README.md: -p'secret' | killed | AC-6 |  |
| D07 | README.md: -p${NEO4J_PASSWORD} | killed | AC-6 |  |
| D08 | README.md: cypher-shell by path, -a before -p | killed | AC-6 |  |
| D09 | RUNBOOK table cell: echo ... \\| cypher-shell -u neo4j -p <password> | killed | AC-6 |  |
| D10 | README.md: -p=secret | survived | none | finding 2 |
| D11 | README.md: -p <password> on a continuation line | survived | none | known limit in the test plan |
| D12 | README.md: -p{{password}} | survived | none | finding 2 |
| D13 | README.md: -p[password] | survived | none | finding 2 |
| D14 | README.md: -p***** | survived | none | finding 2 |
| D15 | README.md: a pipe inside a quoted argument before -p | survived | none | finding 2, known limit |
| D16 | new docs/neo4j-notes.txt (git add) with -p <password> | survived | none | finding 2 |
| D17 | new docs/NEO4J.MD, upper-case extension (git add) | survived | none | finding 2 |
| D18 | new docs/NEO4J.md, untracked | survived | none | by design: untracked |
| D19 | new docs/NEO4J.md, git add -N | killed | AC-6 |  |
| D20 | OPERATIONS.md: the ALTER with both passwords as cypher-shell's argument | survived | none | finding 1 |
| D21 | RUNBOOK: docker exec -e NEO4J_PASSWORD=<password> ... cypher-shell | survived | none | finding 1 |
| D22 | BIBLE.md: bash -c 'NEO4J_PASSWORD=<password> cypher-shell -u neo4j' | survived | none | finding 1 |
| D23 | BIBLE.md: neo4j-admin dbms set-initial-password <password> | survived | none | known limit in the test plan |
| D24 | README.md: cypher-shell in a variable, -p later on the line | killed | AC-6 |  |
| D25 | README.md prose: 'cypher-shell with the -p flag' (no command) | killed | AC-6 | a false hit on prose; see "Not findings" |
| T01 | test: the doc pattern can match nothing | killed | AC-6 |  |
| T02 | test: the --password alternative dropped | killed | AC-6 |  |
| T03 | test: the single-quote alternative dropped | survived | none | finding 2: no control line uses this branch |
| T04 | test: the double-quote alternative dropped | killed | AC-6 |  |
| T05 | test: the < alternative dropped | survived | none | finding 2: no control line uses this branch |
| T06 | test: the joined-value class dropped | killed | AC-6 |  |
| T07 | test: the whitespace alternative dropped | killed | AC-6 |  |
| T08 | test: git ls-files returns no file | survived | none | finding 5 |
| T09 | test: AC-3's line pattern can match nothing | survived | none | no control for this pattern; finding 5 |
| T10 | test: AC-6 skips docs/, and docs/DEVELOPMENT.md is back to the base | survived | none | paired: only one test covers this |
| T11 | test: HISTORY covers every .md, and README.md says npm run update | survived | none | paired: only one test covers this |
| T12 | test: AC-5's pattern broken, and the allowance is back | killed | AC-3 | paired: AC-3 covers for AC-5 |
| T13 | test: AC-2 looks for the wrong script name, and an update script is back | survived | none | paired: only one test covers this |
| T14 | registry: the suite's entry removed | survived | none | see "Not findings" |
| T15 | test: the bin/ pattern can match nothing | survived | none | no control for this pattern; finding 3 |

**Tally: 46 killed, 34 survived, of 80.** Of the 34 survivors, 3 are in finding 1, 8 in finding 2, 3 in finding 3, 1 in finding 4, 2 in finding 5, 7 in finding 6, and 10 are listed under "Not findings" or are limits the test plan already names.

## Fixes

Made on 2026-12-10. The suite now reports 10 passed, 0 failed.

| Finding | Change |
|---|---|
| 1 | AC-6 reads three forms: the flag, `NEO4J_PASSWORD=<value>` on the same line as `cypher-shell`, and `SET PASSWORD` as its argument, each with controls. `ledger/` is history, like `engineering-team/`, so the ledger note that sketches the old rotation is not read. |
| 2 | The flag pattern matches `-p` or `--password` alone, whatever follows. Docs are `.md`, `.markdown` and `.txt`, by extension in any case. Controls added for `-p=`, `-p{{…}}`, `-p*****` and the `'` and `<` forms. |
| 3 | The `bin/` search allows `./update.js` and `require('./update')` and keeps `src/api/dlist-curation/update.js` out with a lookbehind, with controls, the removed `uninstall.sh` comment among them. |
| 4 | AC-4 holds the legacy doc to one line naming `update.js`. |
| 5 | `tracked()` fails if `git ls-files` fails or its list lacks `package.json` and the suite itself. AC-3's searches have controls. |
| 6 | AC-3 looks for `bin/update` with or without `.js`, and for `npm run update` and `npm run-script update` with any spacing. `yarn update` and `cd bin && node update.js` outside `bin/` are known limits. |
| 7 | The legacy doc says a Docker install updates by pulling the new code and running `docker compose up -d --build`. |
| 8 | Checked live (above): the history file kept both passwords. `OPERATIONS.md` deletes it, and a new test, `AC-7 a doc that has a password typed at the cypher-shell prompt says to delete its history file`, keeps the step there. |
| 9 | Queued in `engineering-team/stories/_intake.md`, with the `supervisorctl restart` note. |
| 10 | The test plan's known limits list what still passes. |

Rerun on a copy of the fixed tree with a driver that applies the survivors one at a time: D10, D12, D13, D14, D16,
D17, D20, D21, D22, M11, M13, M16, M17, M23, M24, M29, T08 and T09 are now killed, as are the runbook's `-p` put back
and the history delete removed from `OPERATIONS.md`: 20 of 20. The survivors the review marked as by design (M21, D18,
M32, D11, D15, D23, T10, T11, T13, T14) are unchanged and are in the test plan's known limits.
