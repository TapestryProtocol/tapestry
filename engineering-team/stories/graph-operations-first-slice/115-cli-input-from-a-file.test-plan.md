# Test Plan: Story 115, an input's value from a file or standard input

**Story:** `engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0115-cli-input-from-a-file.md`
**Date:** 2026-12-10

Stack-free, in three places:

- **A new suite, `test/operations/input-from-a-file-agent-through-cli.test.js`** (cases FV1 to FV18). `test/operations.test.js` finds every `*.test.js` under `test/operations/` (ADR graph-operations-foundation/0001 Decision 12), so it needs no line in `test/registry.js`. It also runs alone: `node test/operations/input-from-a-file-agent-through-cli.test.js`.
- **`test/operations/graph/batch-agent-through-cli.test.js`** gains XB3, the long list, beside XB1.
- **`test/external-cli.test.js`** gains K11 and SK5, and SK3 and SK4 change with the table.

## How the new suite runs

- **The external CLI** is `clients/cli/bin/tapestry.js`, run as a child with an environment built from scratch: `PATH`, `HOME` a temp folder, `TAPESTRY_HOME` a folder inside it, `TAPESTRY_KEY_FILE` an admin key the suite made, and `TAPESTRY_INSTANCE`. Each case sets the child's working folder and its standard input: a pipe the case writes to and closes, a file, or `'ignore'`.
- **The instance** is `test/helpers/externalCliServer.js`, unchanged, started as a child over a fixture catalog the suite writes into a temp folder, as `test/external-cli.test.js` writes its own. The catalog holds four operations: `graph echo-read` (GET) and `graph echo-write` (POST), each declaring `text` (string), `count` (integer), `flag` (boolean) and `tags` (a list of strings) and answering the inputs it was given; `graph take-file` (POST, `body: { file }`) with one input, `note`; and `graph no-inputs`.
- **What was sent** is read from the helper's record of requests (`spec.recordFile`): the method, the path, the query, the content type and the body of each.
- **The command inside the instance** is `require('src/operations/cli').main(argv, io, { dir })`, in the suite's process, over the same fixture catalog, with `io.stdin` a stream the case makes and `io.stdout` and `io.stderr` collectors. A case that needs a working folder changes into it and back.
- **Files** are written by each case into a temp folder. The 16 MiB files of FV9 are written once and removed at the end.
- **A terminal** is stood in for by a stream with `isTTY` true, for the command inside the instance. For the external CLI, FV11 calls `require('clients/cli/src/main').main` in-process with such a stream as `io.stdin`.

## The cases

| Criterion | Tests |
|---|---|
| AC1 | **FV1** a write: `graph echo-write --text @value.txt --count @count.txt --flag @flag.txt`, the files holding `hello`, `7` and `true`. The recorded body equals, key for key and type for type, the body recorded for the same three values typed (`--text hello --count 7 --flag true`): `count` a number and `flag` a boolean. The method, path and content type are the same. Again with `--text=@value.txt`. **FV2** a read: `graph echo-read --text @value.txt --count @count.txt`; the recorded query equals the one recorded for the typed values, as text. **FV3** paths: a relative path is read from the child's working folder and a second run from another folder reads that folder's file; an absolute path works; a path with a space works; `@./-` reads a file named `-` and `@./@x` a file named `@x`. |
| AC2 | **FV4** `graph echo-write --text @-` with `hello\n` piped in: the body's `text` is `hello`. The same for `graph echo-read`. A call with no `@-`, its standard input a pipe the case never closes, exits 0 within the case's time limit, so the CLI did not wait on it. |
| AC3 | **FV5** `--text @@home` sends `@home`, with a file named `home` and one named `@home` both in the working folder and neither read (each holds a marker word that is in no request). `--text @@@x` sends `@@x`. `--text=@@home` the same. `--text me@example.com` and `--text a@` go as typed. `--text @` exits 2; stderr names `--text`, `@<path>`, `@-` and `@@`; no request reaches the route. |
| AC4 | **FV6** a table of file bytes and the text sent: `Rover\n` gives `Rover`; `Rover\r\n` gives `Rover`; `Rover\n\n` gives `Rover\n`; `Rover` gives `Rover`; ` Rover \n` keeps both spaces; a byte order mark before `{"a":1}` is dropped; an empty file and a file of one `\n` each give the empty text; text with `é`, `日本` and an emoji arrives as written. **FV7** a file holding the byte `0xFF` exits 2 and stderr says the file isn't UTF-8 text; no request reaches the route. **FV8** no second reading: a file whose text is `@other.txt` sends that text, with `other.txt` present and its marker in no request; a file whose text is `--count 9` sends that text as `text`, and `count` is absent from the body. |
| AC5 | **FV9** each exits 2 with stdout empty and no request at the operation's route: a missing file (stderr names `--text`, the resolved absolute path, `no such file`, and `@@missing.txt`); a file at mode 000 (`permission denied`; skipped with a printed note when the suite runs as root); a folder (`it is a folder`); a file of 16,777,217 bytes (stderr names `16,777,216 bytes`). A file of exactly 16,777,216 bytes is read: through the command inside the instance, which has no HTTP body limit in the way, `graph echo-write` gets a text of that length. Standard input of 16,777,217 bytes exits 2 and names `standard input`. In every case stderr holds no text from the file. |
| AC6 | **FV10** `--text @- --tags @-` exits 2 and stderr names both inputs; `--tags @- --tags @-` exits 2 and names `--tags` and "twice"; in both, the piped text's marker is in no request. **FV11** `@-` with a terminal as standard input: exit 2, stderr holds `< <file>` and the command's words, for both commands. |
| AC7 | **FV12** `--tags @a.txt --tags b --tags @-` with `c\n` piped: the body's `tags` is the three texts in the order typed. The same on the read, as three `tags` keys in the query. |
| AC8 | **FV13** `graph take-file --note @-` exits 2; stderr names the operation and says standard input is kept for its file; nothing reaches the route. `graph take-file --note @note.txt` sends the note: the request reaches the route with `note` set (the external CLI's JSON body is then refused 415 by the instance, as it is today, and that answer is the one asserted). Through the command inside the instance, `--note @note.txt` with a file on standard input runs the operation with both. |
| AC9 | **FV14** each exits 2 with no request at the route and no byte of the file in any request: `--text @<home>/key`; `--text @<home>/sessions.json`; a link in the working folder that points at `<home>/key`; and, with `TAPESTRY_KEY_FILE` naming a key file outside the home, `--text @<that file>`. Stderr says the CLI sends neither its home nor its key file. A file beside the home, outside it, is read. |
| AC10 | **FV15** `tapestry use @x` is refused as the bad URL it is today, with a file `x` holding a good URL in the working folder; `tapestry key new --file @k` makes a file named `@k`; `--instance @x` and `--profile @p` are refused in today's words, taken from the CLI before the change. `graph echo-write --text @missing.txt --help` exits 0 and prints the help; `--text @- --help` with an unclosed pipe exits 0 within the time limit. |
| AC11 | **XB3** (`test/operations/graph/batch-agent-through-cli.test.js`) over the real catalog and `test/helpers/createElementGraph.js`'s graph, as XB1: a `steps.json` of create-element steps whose JSON text is between 200,000 and 900,000 bytes (over one Linux argument, under the helper's 1 MB body limit, under 500 steps). `graph batch --steps @steps.json` exits 0 and its answer holds one result for each step. On a fresh graph, `graph batch --steps @- < steps.json` answers the same but for ids and times. On a third fresh graph, one `--steps` for each step answers the same on Linux, where the whole line fits. On Linux, starting the CLI with the list as one argument fails with E2BIG before the CLI runs, which the case asserts; on other systems the case prints that it skipped that line. The first command again changes nothing. |
| AC12 | **FV16** `graph echo-read --text @long.txt`, the file holding 20,000 characters: the helper's Node server answers 431. The CLI exits 3, stdout is empty, and stderr names the status and says the inputs are too long for a read's address. The same value on `graph echo-write` exits 0. |
| AC13 | **K11** (`test/external-cli.test.js`, beside K10) a table of argument lists with files and standard input, run through `resolveValues` of `clients/cli/src/flags.js` and of `src/operations/cli.js` with the same options and no `guarded`: a file, `@-`, `@@x`, bare `@`, a missing file, a folder, bad UTF-8, two `@-`, a terminal, a file body with `@-`, a repeated flag, and each line-ending row of FV6. Each row gives the same inputs or the same usage text from both. The two help lines are the same text. FV1, FV4, FV5, FV9's missing file and FV12 also run through `src/operations/cli.js`'s `main` and give the same inputs to the operation and the same exit codes. |
| AC14 | **FV17** in the new suite: `graph echo-write --help` ends its inputs with one line that holds `@<path>`, `@-` and `@@`, in both commands, and `graph no-inputs --help` holds none; `tapestry` and `tapestry help` hold the line once, above the CLI's own commands. **SK3** changes: every form in `VALUE_FORMS` is in the skill. **SK5** new: the README and the skill each hold `@<path>`, `@-` and `@@`; each says that a file in the CLI's home isn't sent; each holds the caution about text from someone else; the skill's section names `graph batch` and `steps`, the real catalog has that operation, and it declares that input. **SK4** still passes with the page's new line. |
| AC15 | **K10** passes with no edit. **FV18** a diff of this story's commits against the branch's base touches no file under `src/operations/rules/`, `src/firmware/`, `firmware/`, `src/operations/catalog/`, nor `docs/GRAPH_RULES.md`; under `src/` it touches `src/operations/cli.js` only. A table of command lines with no value starting with `@`, taken from K1, K2 and XB1, records the same requests as before the change, from answers frozen in the suite. |

## Edge cases

- [ ] A file that grows while it is read stops at the cap and is refused (FV9's standard-input row covers a stream of unknown length).
- [ ] A process substitution, `--text @<(printf hello)`, is read (FV3, run through `bash -c`; skipped with a note where `/dev/fd` is absent).
- [ ] A value of `@` followed by a path that holds `=`: `--text=@a=b.txt` reads `a=b.txt`, since the flag rules split at the first `=` only.
- [ ] `--flag @flag.txt` where the file holds `maybe`: the text is sent untyped and the instance refuses it, exit 1, as it refuses the typed value.

## The suites already there

The whole gate runs before the pull request (`npm test`), and its verdict is read with `npm run gate:status`.

- **`test/external-cli.test.js`**: K10 unchanged. O1, O3 and SK4 read the operations page and an operation's help; where one pins a whole page, it takes the new line. Every S, I, P and A case types no `@` value and must pass as it is.
- **`test/operations/named-profiles-agent-through-cli.test.js`** and the other agent-through-CLI suites type no `@` value. Their children get standard input as each suite sets it today, and the CLI never reads it.
- **`test/operations/help-matches-answers.test.js`** reads declarations, which don't change.
- **Suites of the command inside the instance** that pin an operation's whole help take the new line.

Any other pin the gate finds is read before it is changed, and listed in the pull request.

## How to run

```
node test/operations/input-from-a-file-agent-through-cli.test.js
node test/operations/graph/batch-agent-through-cli.test.js
node test/external-cli.test.js
npm test
```

## Verification

The new cases fail on the code as it is, since no `@` form is read. The Tester records the failing output and the commit here before the build.
