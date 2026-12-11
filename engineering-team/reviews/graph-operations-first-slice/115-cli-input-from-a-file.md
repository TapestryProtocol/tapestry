# Review: Story 115, an input's value from a file or standard input

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** the five commits after `e60151e6c` whose subject starts "story 115", ending at `83c62d44d`.

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `node test/operations/input-from-a-file-agent-through-cli.test.js`: 21 passed, 0 failed.
- [x] `node test/external-cli.test.js`: 55 passed. `node test/operations/graph/batch-agent-through-cli.test.js`: 3 passed. `node test/operations/help-matches-answers.test.js`: 23 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations, before this file was added.
- [x] The reviewer read the story, its test plan, ADR 0115 with Amendments 1 to 5, the whole diff of `clients/cli/src`, `src/operations/cli.js`, the README and the skill, the "Amended by" lines on ADR 0079 and ADR foundation/0006, and the four test files.
- [x] 79 mutation runs, one change at a time. 26 ran in this worktree, each undone with `git checkout -- <file>`. 53 ran in three clones of the branch in a scratch folder, because the machine was busy and one run of the suites took over a minute. Section Mutations lists them. After the runs `git status` in the worktree is empty.
- [x] Five probes outside the suites, lettered A to E, against copies of the branch's CLI and of the base's CLI in a scratch folder, each with a home made there. They are named where they are used. `~/.config/tapestry` was never read or written, and `~/.tapestry/lmdb` does not exist after the runs.
- [x] `git diff e60151e6c..HEAD --name-only` lists nothing under `src/operations/rules/`, `src/firmware/`, `firmware/` or `src/operations/catalog/`, and no `docs/GRAPH_RULES.md`. Under `src/` it lists `src/operations/cli.js` and a comment in `src/operations/declaration.js`.

## Spec and ADR adherence

- [x] **AC1, a value from a file.** The body and the query are the ones a typed value gives, with the same typing (FV1, FV2, F13, F33 and X4 killed). No key ending in `-file` is sent.
- [x] **AC2, standard input.** `-` and `=-` read it (FV4, probe B11). The code touches `opts.stdin` on one line, after the checks that need no stream, and `main.js` passes it as a getter. No test holds that (finding 7).
- [x] **AC3, typed values.** Probe A ran the base's CLI beside this one on 34 command lines with no file form, each with no standard input and again with a pipe left open: `@home`, `@-`, `-`, `./a.txt`, `/etc/hosts`, `--text=--count 9`, `--file a.txt`, a stray word, an unknown input, the CLI's own commands and the sign-in. Exit codes, stdout, stderr and the recorded requests were the same in all 68 runs but one, `key new`, which makes a new key each time. `parseFlags` is unchanged and K10 has no edit.
- [x] **AC4, the text.** Strict UTF-8, the byte order mark, one line ending, the empty file (F8 to F13 killed).
- [x] **AC5, a file that can't be read.** Each message names the flag, the resolved path and the reason, and none quotes the file (probes B12 and B23). The cap is read in chunks and stops one byte past it. The external CLI's cap has no test at the boundary (finding 8).
- [x] **AC6, once, and no terminal.** F27, F28, F30, X7, X9 and X14 killed. `/dev/stdin` goes around both rules (finding 3).
- [x] **AC7, a repeated form and no mixing.** The order typed is kept (F32, F34, F38 killed), and both ways together are refused before anything is read (F26, X8).
- [x] **AC8, a file body.** Refused for `-` in both commands (F29, M2, X1, X15 killed). `/dev/stdin` takes the body inside the instance (finding 3).
- [ ] **AC9, the CLI's own files.** A path into the home, a link, a hard link, `..`, another letter case on macOS, `/tmp` against `/private/tmp`, a home named through a link, and `/dev/fd/N` are each refused (probe E, and the direct calls listed under finding 2). Two ways around the guard are open (findings 1 and 2).
- [x] **AC10, an undeclared base.** No file is looked for, the flag goes as typed, and the note is one line (F22, F23, M5, X2, X12 killed; probe B5 with the key file's own path).
- [x] **AC11, operations only.** `whoami --text-file x` and `graph --text-file x` are refused in the base's words (probes B17, B18). Help reads nothing (M7 killed, probe B16).
- [x] **AC12.** XB3 runs 150 steps both ways over the real catalog.
- [x] **AC13.** 431 is reported (I2 killed). 414 has no test (finding 9).
- [x] **AC14, the command inside.** From `MAX_VALUE_BYTES` to the end of `resolveValues`, 166 lines, the two files are the same text (`diff` is empty). K13 compares them on 27 rows, and 15 of the 16 mutants of the inside copy were killed.
- [x] **AC15, help and docs.** The line is printed once, after the inputs, in both commands, and once on the operations page (O1 to O4, X3 killed). The README and the skill match the code, but for the sentence on the home (findings 1, 2 and 4).
- [x] **AC16.** No rules, firmware or catalog file is in the diff.
- [x] **ADR 0115 against the code.** Decisions 1 to 16 and the five amendments match. The order of checks is Decision 11's, and the messages are Decision 12's, word for word.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines.

## Findings

### Blocking

**1. Medium. The key file on standard input is sent.** `clients/cli/src/flags.js:118-133`, `readStdinValue`; the same lines in `src/operations/cli.js`.
The guard runs in `readFileValue` alone. Probe C, from a shell, with the run's key in `agent.key`:

```
tapestry graph echo-write --text-file - < agent.key          exit 0, the request's body holds the nsec
tapestry graph echo-write --text-file - < th/sessions.json   exit 0, the body holds the sign-ins
tapestry graph echo-write --text-file /dev/stdin < agent.key exit 2, "is in this CLI's home or is its key file"
```

AC9 and Decision 3 speak of a path, so the code does what they say. Decision 3 gives the reason for the guard as "the key must never be that text, by mistake or by a script's bad variable", and `- < "$FILE"` is the same mistake as `--text-file "$FILE"`. The third line shows the device and inode check already catches the file when it is opened by name.
Fix: before `readStdinValue` reads, when the stream has a numeric `fd`, `fs.fstatSync(fd)`, and if it is a regular file, run the same device and inode check against the key file and the home's files. Refuse with Decision 12's own-file message, with `standard input` as the path. A pipe or a socket has nothing to compare and is read as today. Test: FV15 gains `--text-file -` with `stdin: { file: AGENT.keyFile }` and with `<home>/sessions.json`: exit 2, nothing at the route, no byte of either in a request. Decision 3 and AC9 gain the sentence.

**2. Medium. A file under a folder link in the home is sent, by a path typed inside the home.** `flags.js:63-70` (`filesIn`), `flags.js:83-87` (`isGuarded`).
`isGuarded` compares the real path of the file with the real path of the home, and then looks for the file's inode among `filesIn(home)`, which does not go into a linked folder. A home whose `keys` is a link to a folder elsewhere fails both. The review of story 90 noted that `key new --profile` follows such a link and writes keys there. Probe B1 and B2, with `<home>/keys` linked to `<parent>/vault` and a second profile's key in it:

```
tapestry graph echo-write --text-file <home>/keys/other    exit 0, the body holds that key
tapestry graph echo-write --text-file <parent>/vault/other exit 0, the same
```

The run's own key file is still refused, by `guarded.keyFile`. Every other profile's key in that folder goes. The README says "A file in the CLI's home (`TAPESTRY_HOME`), or the key file a run uses, isn't sent", and the first command names a file in the home.
Fix: two lines of defence. First, refuse when the path as typed, made absolute with `path.resolve` and no link followed, is the home or under it, as the home was given and as it resolves. Second, let `filesIn` go into a linked folder, keeping a set of real paths it has visited so a loop ends, so the inode check finds the file under its other name too. Test: FV15 gains a home with `keys` linked outside it and a file there; both names exit 2 with no byte sent.

What was tried and held, in probes B, C and E and a table of 19 direct calls of `resolveValues`: `<home>/key`; `<work>/../home/key`; `../agent.key`; `<HOME>/KEY` and `<home>/SESSIONS.JSON` in another letter case (the real-path check misses these on macOS and the inode check catches them); the home reached through a link, and `TAPESTRY_HOME` given as a link; the key file reached by a link, and a key file that is itself a link; a hard link to the key, to `sessions.json` and to `keys/<name>`; `/dev/fd/N` open on the key; a dangling link (no such file); `--bogus-file <key file>` and `--text <key file>`, which send the path as text and read nothing; `--constructor-file` and `--toString-file` with no such input declared, which read nothing.

### Non-blocking

**3. Low. `/dev/stdin` reads standard input around the once rule, the terminal rule and the file-body rule.** `flags.js:166-179`.
The checks look for the value `-`. Decision 3 has "whatever opens is read", so `/dev/stdin`, `/dev/fd/0` and `/dev/tty` open and are read as files. Probe B9: `--text-file - --tags-file /dev/stdin` with `PIPED` on standard input exits 0 and sends `text` empty and `tags` `["PIPED"]`, since files are read first. Probe D, the command inside the instance over a file-body operation: `take-file --note-file /dev/stdin < backup.bin` exits 0 with the backup's bytes as the note and an empty file as the body, where `--note-file -` is refused.
Fix: after `path.resolve`, treat `/dev/stdin`, `/dev/fd/0` and `/proc/self/fd/0` as `-` for the three checks, or refuse them with a message that gives `-`. Test: a row in K13 for each rule, and FV14 gains the inside case.

**4. Low. A key file the run doesn't use is sent.** `clients/cli/src/main.js:181`; AC9.
`guarded.keyFile` is the file this run's key came from. Probe B25: with `TAPESTRY_SECRET_KEY` set, `--text-file <the key file>` sends the nsec. The same holds for a signer, and for another profile's `keyFile` or `config.json`'s `keyFile` when they lie outside the home and a higher source wins. AC9 says "the key file a run uses", so this is as written. The skill says "its key file", which a reader takes more widely.
Fix, either: guard every key file the environment and `config.json` name (`TAPESTRY_KEY_FILE`, `keyFile`, each profile's `keyFile`), which is one read of a file the run already reads; or have the skill say "the key file this run signs in with".

**5. Low. A write too large for a proxy is reported as "isn't JSON. Is it a Tapestry instance?".** `clients/cli/src/instance.js:96`.
Probe B14: a 2 MB file on `echo-write`, against the test instance's 1 MB body limit, exits 3 with `answered POST … with HTTP 413 that isn't JSON ("<!DOCTYPE html>…"). Is it a Tapestry instance?`. The repo's own nginx takes 100 MB, so the control panel is not at risk. An instance behind another proxy with a 1 MB default meets this on the first long `graph batch --steps-file`, which is the case the story is for. Decision 13 names the read's 414 and 431 and leaves this one out.
Fix: in `send`, a 413 says the body was too large for the instance or a proxy in front of it. Test: FV18 gains the 2 MB write.

**6. Low. The guard's tests leave five mutants alive (F18, F21, D2, D4, D5 survived).** `flags.js:68, 87`; `clients/cli/src/identity.js:215, 242, 247`; FV15.
FV15 hard-links the key file, which lies outside the home, and takes its key from `TAPESTRY_KEY_FILE`. So the inode check over the home's files can go (F18), `filesIn` can stop at the first level (F21), and `--key-file`, `config.json`'s `keyFile` and a profile's `keyFile` can each stop carrying their path (D2, D4, D5), and every test passes. F18, F21 and D2 were checked by hand against the real code, in probes E and B7, and the code refuses those files today. D4 and D5 were read in the code and not run.
Tests: FV15 gains a hard link to `<home>/sessions.json` and to `<home>/keys/<name>`; and three runs whose key comes from `--key-file`, from `config.json`'s `keyFile` outside the home, and from a profile's `keyFile` outside the home, each refusing that file.

**7. Low. The last commit, "standard input is touched only when a file form names -", has no test (M1 and F31 survived).** `main.js:178`, `flags.js:177`.
The commit changed three source files and no test. With `stdin: io.stdin()` in place of the getter, or `opts.stdin` read before the checks, all four suites pass. FV4 and FV17 show the CLI does not wait on an open pipe, which is true of both mutants, since making `process.stdin` reads nothing.
Test: call `resolveValues` from each copy with `opts` whose `stdin` is a getter that throws, for a call with no file form, a file form naming a file, and each usage error found before the read. K13 can hold it.

**8. Low. The cap's boundary has no test in the external CLI, and the inside copy's cap on standard input has none (F1 and X11 survived).** `flags.js:41`, `src/operations/cli.js:184`; FV9.
FV9 reads a file of 16,777,216 bytes through the command inside the instance only, since the test instance takes 1 MB. Its rows for standard input past the cap run the external CLI only.
Test: K13 gains three rows run through both copies of `resolveValues`: the file at the cap gives a text of that length, the file one byte past it is refused, and a stream one byte past it is refused.

**9. Low. 414 has no test, and nothing holds the message to reads (I1 and I3 survived).** `instance.js:90`; FV18.
The test instance answers 431. A 414 falls through to "isn't JSON" under I1, and under I3 a write answered 431 would be told its inputs travel in the address.
Test: a unit call of `send` against a server that answers 414 to a GET, and 431 to a POST, which keeps today's "isn't JSON" message.

**10. Low. Two rows missing from the form's own tests (F36 and F37 survived).** `flags.js:154, 157`.
F37: with `-file` matched anywhere in the name, `--text-file-x a.txt` reads the file. Today it goes as typed and the instance refuses `text-file-x` (probe E). F36: the text takes the place the flag stood in, which the function's comment promises; the mutant puts it last, and `canon` in the suite sorts keys before it compares.
Tests: FV16 gains `--text-file-x marker.txt`, with the marker in no request. K13 compares `Object.keys` of the inputs in order for `--text-file a.txt --count 3`.

**11. Low. K13 could hold the two copies as text.** `test/external-cli.test.js`, K13.
The two functions are the same 166 lines today. K13's 27 rows killed X5, X7, X13, X14 and X16, and X11 lived. A row table always has a hole. One more assertion closes it: read both files, cut from `/** The most one value may hold` to the end of `resolveValues`, and compare the two texts.

### Left

1. **F4, F7, F15 and F16 survived and are left.** F4 reads up to one chunk past the cap before it refuses, and the answer is the same. F7 drops the folder check on the opened file, and the read then fails with `EISDIR`, which `reasonOf` gives the same words. F15 and F16 drop the two real-path comparisons, and the inode check behind them catches every regular file. The real-path checks still matter for what is no regular file, such as a FIFO in the home, and finding 2's first fix gives them a case of their own.
2. **`--x-file -` with nothing on standard input sends the empty text.** Probe B8 (`/dev/null`) and probe C (`<&-`): exit 0, `"text": ""`. AC4 has an empty file give the empty text, and the instance judges it.
3. **The terminal message shows the words unquoted.** `main.js:182` joins the arguments with spaces, as the inside command's older message does, so a path with a space is shown as two words.
4. **`filesIn(home)` runs once for each file value.** A home is a handful of files. A `TAPESTRY_HOME` set to a large folder would be walked for each `--x-file`, and every file under it refused.
5. **A FIFO with no writer blocks the open for ever,** with no timeout. Decision 3 reads whatever opens.
6. **FV20 reads the history after a commit id held in the suite,** as `test/operations/graph/batch.test.js` already does. CI fetches the full history.
7. **ADR 0115 is `Proposed` and the story `In Progress`,** with every criterion unticked.

## Mutations

Ids: F in `flags.js`, M in `main.js`, O in `operations.js`, I in `instance.js`, D in `identity.js`, all under `clients/cli/src/`; X in `src/operations/cli.js`. Each is one small change, applied alone and put back. Each ran against the four suites in this order, stopping at the first that failed: `node test/operations/input-from-a-file-agent-through-cli.test.js`, `node test/external-cli.test.js`, `node test/operations/help-matches-answers.test.js`, `node test/operations/graph/batch-agent-through-cli.test.js`. The X runs that passed those four also ran `test/operations/write-path.test.js`, `test/operations/reads.test.js` and `test/operations/graph/batch.test.js`, which drive the command inside the instance. The last column gives the first test that failed, then the others in that suite.

79 runs, 62 killed and 17 survived.

| Id | Where | The mutation | Killed by |
|---|---|---|---|
| F1 | `flags.js:41` | the cap is one byte lower | **SURVIVED** |
| F2 | `flags.js:107` | a file one byte past the cap is read (and cut to the cap+1 bytes) | FV9 |
| F3 | `flags.js:125` | standard input has no cap | FV9 |
| F4 | `flags.js:101` | a file is read a whole chunk past the cap before it is refused | **SURVIVED** |
| F5 | `flags.js:48` | EACCES loses its words | FV9 |
| F6 | `flags.js:47` | ENOENT loses its words | FV9 |
| F7 | `flags.js:96` | the folder check on the opened file is dropped | **SURVIVED** |
| F8 | `flags.js:56` | bytes that aren't UTF-8 are replaced, not refused | FV7 |
| F9 | `flags.js:56` | a byte order mark is kept | FV6 |
| F10 | `flags.js:57` | \r\n at the end leaves the \r | FV6 |
| F11 | `flags.js:57` | no \r\n branch | FV6 |
| F12 | `flags.js:58` | every line feed at the end is dropped | FV6 |
| F13 | `flags.js:58` | a lone \n at the end is kept | FV1 (also FV2, FV3, FV4, FV6, FV8, FV12, FV14, FV15, FV21) |
| F14 | `flags.js:78` | isGuarded always answers no | FV15 |
| F15 | `flags.js:83` | the real-path check against the home is dropped (the inode check stays) | **SURVIVED** |
| F16 | `flags.js:84` | the real-path check against the key file is dropped (the inode check stays) | **SURVIVED** |
| F17 | `flags.js:87` | the device and inode check is dropped | FV15 |
| F18 | `flags.js:87` | the inode check covers the key file only, not the home's files | **SURVIVED** |
| F19 | `flags.js:87` | the inode check covers the home's files only, not the key file | FV15 |
| F20 | `flags.js:83` | a folder whose name starts with the home's counts as the home | FV15 |
| F21 | `flags.js:68` | filesIn doesn't go into folders | **SURVIVED** |
| F22 | `flags.js:155` | an undeclared base is read as a file | FV16 |
| F23 | `flags.js:160` | no note for an undeclared base | FV16 |
| F24 | `flags.js:166` | an empty path passes the no-path check | FV9 |
| F25 | `flags.js:166` | a flag with no value passes the no-path check | FV9 |
| F26 | `flags.js:169` | --x with --x-file is let through | FV13 |
| F27 | `flags.js:173` | one input naming - twice is let through | FV10 |
| F28 | `flags.js:174` | two inputs naming - are let through | FV10 |
| F29 | `flags.js:178` | - on a file-body operation is let through | FV14 |
| F30 | `flags.js:179` | a terminal on standard input is read | FV11 (the suite hung reading the terminal and was stopped at 420 s) |
| F31 | `flags.js:177` | opts.stdin is touched whenever a file form is given, - or not | **SURVIVED** |
| F32 | `flags.js:201` | standard input's text goes to the first place in its list | FV12 |
| F33 | `flags.js:204` | a single file form gives a list of one | K13 |
| F34 | `flags.js:204` | a repeated file form gives its first text only | FV12 |
| F35 | `flags.js:195` | the cwd option is ignored | K13 |
| F36 | `flags.js:157` | the text goes at the end of the inputs, not where the flag stood | **SURVIVED** |
| F37 | `flags.js:154` | -file anywhere in a flag's name counts | **SURVIVED** |
| F38 | `flags.js:156` | a repeated file form is read in reverse order | FV12 |
| F39 | `flags.js:185` | a read problem doesn't name the flag | FV9 |
| F40 | `flags.js:85` | the inode check runs only for what is not a regular file | FV15 |
| M1 | `main.js:178` | main reads io.stdin for every operation call | **SURVIVED** |
| M2 | `main.js:180` | the external CLI never sees a file body | FV14 |
| M3 | `main.js:181` | the key file is not guarded | FV15 |
| M4 | `main.js:181` | the home is not guarded | FV15 |
| M5 | `main.js:186` | the notes are not printed | FV16 |
| M6 | `main.js:185` | a file-form usage error lacks the --help line | FV9 |
| M7 | `main.js:172` | --help is answered after the file forms are read | FV17 |
| M8 | `main.js:230` | no fall back to process.stdin | FV4 (also FV9, FV12) |
| M9 | `main.js:182` | the terminal message shows no command words | FV11 |
| M10 | `main.js:179` | relative paths are read from the home | FV1 (also FV2, FV3, FV4, FV6, FV7, FV8, FV9, FV12, FV13, FV14, FV15, FV18, FV21) |
| M11 | `main.js:185` | a file-form problem exits 3 | FV7 (also FV9, FV10, FV11, FV13, FV14, FV15) |
| O1 | `operations.js:116` | the help line is printed for an operation with no inputs | FV19 |
| O2 | `operations.js:116` | no help line | FV19 |
| O3 | `operations.js:88` | no line on the operations page | FV19 |
| O4 | `operations.js:88` | the operations page's line is below the CLI's own commands | FV19 |
| I1 | `instance.js:90` | 414 is not reported | **SURVIVED** |
| I2 | `instance.js:90` | 431 is not reported | FV18 |
| I3 | `instance.js:90` | a write's 414 or 431 gets the read's message | **SURVIVED** |
| D1 | `identity.js:119` | no identity carries its key file | FV15 |
| D2 | `identity.js:242` | --key-file's file is not carried | **SURVIVED** |
| D3 | `identity.js:243` | TAPESTRY_KEY_FILE's file is not carried | FV15 |
| D4 | `identity.js:247` | config.json's keyFile is not carried | **SURVIVED** |
| D5 | `identity.js:215` | a profile's keyFile is not carried | **SURVIVED** |
| X1 | `cli.js:298` | inside: the file body is not told to resolveValues | FV14 |
| X2 | `cli.js:301` | inside: the notes are not printed | FV16 |
| X3 | `cli.js:74` | inside: no help line | FV19 |
| X4 | `cli.js:317` | inside: the operation gets the flags as parsed | FV1 (also FV4, FV9, FV12, FV14) |
| X5 | `cli.js:116` | inside: no \r\n branch | K13 |
| X6 | `cli.js:100` | inside: the cap is one byte lower | FV9 |
| X7 | `cli.js:232` | inside: one input naming - twice is let through | K13 |
| X8 | `cli.js:228` | inside: --x with --x-file is let through | FV13 |
| X9 | `cli.js:238` | inside: a terminal on standard input is read | FV11 (the suite hung reading the terminal and was stopped at 420 s) |
| X10 | `cli.js:300` | inside: a file-form usage error exits 1 | FV9 (also FV11, FV13, FV14) |
| X11 | `cli.js:184` | inside: standard input has no cap | **SURVIVED** |
| X12 | `cli.js:214` | inside: an undeclared base is read as a file | FV16 |
| X13 | `cli.js:115` | inside: bytes that aren't UTF-8 are replaced | K13 |
| X14 | `cli.js:233` | inside: two inputs naming - are let through | K13 |
| X15 | `cli.js:237` | inside: - on a file-body operation is let through | FV14 |
| X16 | `cli.js:263` | inside: a single file form gives a list of one | K13 |

## Verdict

**CHANGES_REQUESTED**

The form does what the owner ruled for. A typed value is never read as a path: 68 runs beside the base's CLI found no difference, `parseFlags` is untouched, and a file is opened only for a flag that ends in `-file` on a declared input. No message quotes a file. The two commands hold the same code, and 62 of 79 mutants were killed.

Before the merge:

- Finding 1: the device and inode check on standard input when it is a file, with FV15's two rows.
- Finding 2: the path as typed checked against the home, and `filesIn` going into linked folders, with FV15's row.

Both are a few lines in `isGuarded` and `resolveValues`, in both copies, and both close a way to send a key with a file form.

Before the story is Done:

- Finding 3: `/dev/stdin` under the three rules for `-`.
- Findings 6 and 7: the tests for the guard's other paths and for the last commit.

Findings 4, 5 and 8 to 11 are one doc sentence or a wider guard, one message, and six tests. They can follow.

## Fixes, by the builder

Findings 1 to 11 are fixed, in `8e6400408` (the new tests, failing) and `0a127e88c` (the fixes, ADR 0115 Amendments 6 to 9, and a sentence each in the README and the skill). Left 1 to 7 stand as the review wrote them.

1. `readStdinValue` takes `guarded`. When standard input has a numeric `fd` and `fstat` finds a regular file, it runs the same check as a path, before a byte is read, and refuses with Decision 12's own-file message, the path given as `standard input`. A pipe or a socket is read as before. FV22 redirects the run's key file and `<home>/sessions.json` to `--text-file -`, and the key file to `--text-file /dev/stdin`: each exits 2, nothing reaches the route, and neither the nsec nor the sign-in's cookie is in an address or a body. A file elsewhere on standard input is read. Amendment 6.
2. `isGuarded` also refuses the path as typed, made absolute with no link followed, when it is the home or under it, the home taken as given and as it resolves. `filesIn` follows a linked folder and walks each folder once by its real path. FV23 makes a home whose `keys` is a link to a folder outside it, with a file there and two links in it back to the home: `<home>/keys/other`, `<vault>/other` and `<home>/keys/loop/keys/other` each exit 2 with nothing sent, and the walk ends. With that folder at mode 0300, so it can't be listed, `<home>/keys/other` is still refused, by the path as typed. Amendment 7.
3. `readsStdin` takes `-`, and `/dev/stdin`, `/dev/fd/0` and `/proc/self/fd/0` after `path.resolve`, for the once, terminal and file-body checks and for the read. The terminal and file-body messages give the path as typed where they gave `-`, which reads the same for `-`. The file-body check now runs before `opts.stdin` is touched. FV24 holds the three rules and a plain read through the external CLI, and through the command inside the instance as a child with a redirected standard input, `take-file --note-file /dev/stdin` among them. K13 holds each rule and a plain read for each of the three paths, in both copies. Amendment 8.
4. `keyFilesOf` in `identity.js` lists every key file the run is given: `--key-file`'s, `TAPESTRY_KEY_FILE`'s, `config.json`'s `keyFile`, each profile's `keyFile` and `<home>/key`. `guarded` is `{ home, keyFiles }`, and Amendment 1's `keyFile` on the identity is gone. FV25 runs five homes: the key from `--key-file`, from `config.json`'s `keyFile` and from a profile's `keyFile`, each outside the home, and two runs that sign with `--key-file` or `TAPESTRY_SECRET_KEY` while `TAPESTRY_KEY_FILE`, `config.json` and a profile name other files. Every one of those files is refused. Amendment 6.
5. `send` answers 413 with a `Failed`, exit 3: the instance, or a proxy in front of it, refused the request's body, its size given in bytes, as too large. FV26 sends a 2 MB file to `echo-write` against the test instance's 1 MB limit. Amendment 9.
6. FV27 hard-links, in the working folder, `<home>/sessions.json` and `<home>/keys/other`: each is refused and nothing is sent.
7. FV28 calls the external CLI's `main` in this process with `io.stdin` a getter that counts its reads. A call with no file form, a file form naming a file, and the four usage errors found before the read leave it untouched; `--text-file -` reads it. K13 calls both copies of `resolveValues` with an `opts.stdin` getter that throws, for the same rows and one input naming `-` twice.
8. K13 runs both copies on a file at the cap, a file one byte past it, a stream at the cap and a stream one byte past it.
9. FV26 calls `send` against a server of its own: a GET answered 414 or 431 gets the read's words, and a POST answered 414 or 431 keeps the "isn't JSON" message.
10. FV16 sends `--text-file-x marker.txt` through both commands: no file is read, and the external CLI's body holds `text-file-x` with the typed path. K13 holds the inputs' key order for `--text-file a.txt --count 3` and the reverse.
11. K13 cuts both files from `/** The most one value may hold` to the end of `resolveValues` and compares the texts, naming the first line that differs.

Each listed mutant ran once more, alone, against the suite that should kill it, and each file was put back with `git checkout`. A mutant of `resolveValues` went into both copies, so K13's text comparison couldn't kill it. D2 to D5 now live in `keyFilesOf`.

| Id | Mutation | Result |
|---|---|---|
| F1 | the cap is one byte lower (both copies) | killed (K13) |
| X11 | standard input has no cap (both copies) | killed (K13) |
| F18 | the inode check covers the key files only, not the home's files | killed (FV27) |
| F21 | `filesIn` doesn't go into folders | killed (FV27) |
| F31 | `opts.stdin` is touched whenever a file form is given (both copies) | killed (K13) |
| F36 | the text goes at the end of the inputs (both copies) | killed (K13) |
| F37 | `-file` anywhere in a flag's name counts | killed (FV16) |
| M1 | `main` reads `io.stdin` for every operation call | killed (FV28) |
| I1 | 414 is not reported | killed (FV26) |
| I3 | a write's 414 or 431 gets the read's message | killed (FV26) |
| D2 | `--key-file`'s file is not listed | killed (FV25) |
| D3 | `TAPESTRY_KEY_FILE`'s file is not listed | killed (FV15, FV25) |
| D4 | `config.json`'s `keyFile` is not listed | killed (FV25) |
| D5 | the profiles' `keyFile`s are not listed | killed (FV25) |
| N1 | standard input that is a file is not checked | killed (FV22) |
| N2 | the path as typed is not checked against the home | killed (FV23) |
| N3 | `filesIn` walks a folder it has seen | killed (FV23, by its time limit) |
| N4 | only `-` reads standard input (both copies) | killed (FV24) |
| N5 | 413 is not reported | killed (FV26) |
| N6 | the file-body check is dropped (both copies) | killed (FV24) |
| F4 | a file is read a whole chunk past the cap before it is refused (both copies) | survived, as Left 1 says |
| F7 | the folder check on the opened file is dropped (both copies) | survived, as Left 1 says |
| F15 | the real-path check against the home is dropped, the typed path's kept | survived |
| F16 | the real-path check against the key files is dropped | survived |

F15 and F16 survive for Left 1's reason: the inode check behind them, and now the typed path's check, refuse every regular file they would. N1 to N6 are new, for the fixes themselves.

After the fixes, each suite ran alone with 0 failed and 0 skipped:

| Suite | Passed |
|---|---|
| `input-from-a-file-agent-through-cli` | 28 |
| `external-cli` | 55 |
| `graph/batch-agent-through-cli` | 3 |
| `help-matches-answers` | 23 |
| `write-path` | 13 |
| `reads` | 21 |
| `graph/batch` | 51 |
| `run-from-checkout` | 67 |

`scripts/harness-lint.sh` is clean. `~/.tapestry/lmdb` doesn't exist after any run.
