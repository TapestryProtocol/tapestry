# Test Plan: Story 115, an input's value from a file or standard input

**Story:** `engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0115-cli-input-from-a-file.md`
**Date:** 2026-12-10

Stack-free, in three places:

- **A new suite, `test/operations/input-from-a-file-agent-through-cli.test.js`** (cases FV1 to FV20). `test/operations.test.js` finds every `*.test.js` under `test/operations/` (ADR graph-operations-foundation/0001 Decision 12), so it needs no line in `test/registry.js`. It also runs alone: `node test/operations/input-from-a-file-agent-through-cli.test.js`.
- **`test/operations/graph/batch-agent-through-cli.test.js`** gains XB3, the long list, beside XB1.
- **`test/external-cli.test.js`** gains K11 and SK5, and SK3 and SK4 change with the table.

## How the new suite runs

- **The external CLI** is `clients/cli/bin/tapestry.js`, run as a child with an environment built from scratch: `PATH`, `HOME` a temp folder, `TAPESTRY_HOME` a folder inside it, `TAPESTRY_KEY_FILE` an admin key the suite made, and `TAPESTRY_INSTANCE`. Each case sets the child's working folder and its standard input: a pipe the case writes to and closes, a file, or none.
- **The instance** is `test/helpers/externalCliServer.js`, unchanged, started as a child over a fixture catalog the suite writes into a temp folder, as `test/external-cli.test.js` writes its own. The catalog holds four operations: `graph echo-read` (GET) and `graph echo-write` (POST), each declaring `text` (string), `count` (integer), `flag` (boolean) and `tags` (a list of strings) and answering the inputs it was given; `graph take-file` (POST, `body: { file }`) with one input, `note`; and `graph no-inputs`.
- **What was sent** is read from the helper's record of requests (`spec.recordFile`): the method, the path, the query, the content type and the body of each.
- **The command inside the instance** is `require('src/operations/cli').main(argv, io, { dir })`, in the suite's process, over the same fixture catalog, with `io.stdin` a stream the case makes and `io.stdout` and `io.stderr` collectors. A case that needs a working folder changes into it and back.
- **Files** are written by each case into a temp folder. The 16 MiB files of FV9 are written once and removed at the end.
- **A terminal** is stood in for by a stream with `isTTY` true, for the command inside the instance. For the external CLI, FV11 calls `require('clients/cli/src/main').main` in-process with such a stream as `io.stdin`.

## The cases

| Criterion | Tests |
|---|---|
| AC1 | **FV1** a write: `graph echo-write --text-file value.txt --count-file count.txt --flag-file flag.txt`, the files holding `hello`, `7` and `true`. The recorded body equals, key for key and type for type, the body recorded for the same three values typed (`--text hello --count 7 --flag true`): `count` a number and `flag` a boolean. The method, path and content type are the same, and no key of the body ends in `-file`. Again with `--text-file=value.txt`. **FV2** a read: `graph echo-read --text-file value.txt --count-file count.txt`; the recorded query equals the one recorded for the typed values, as text, with no key ending in `-file`. **FV3** paths: a relative path is read from the child's working folder and a second run from another folder reads that folder's file; an absolute path works; a path with a space works; a path with `=` in it works after `--text-file=`, since the flag rules split at the first `=` only. |
| AC2 | **FV4** `graph echo-write --text-file -` with `hello\n` piped in: the body's `text` is `hello`. The same for `graph echo-read`. `--text-file ./-` reads a file named `-` and leaves the pipe unread. A call with no file form, its standard input a pipe the case never closes, exits 0 within the case's time limit, so the CLI did not wait on it. |
| AC3 | **FV5** typed values go as today, from answers frozen in the suite before the change: `--text @home`, `--text @-`, `--text @@x`, `--text -`, and `--text value.txt`, each with files named `home`, `x` and `value.txt` in the working folder holding marker words. Each request holds the typed text, and no marker is in any request. |
| AC4 | **FV6** a table of file bytes and the text sent: `Rover\n` gives `Rover`; `Rover\r\n` gives `Rover`; `Rover\n\n` gives `Rover\n`; `Rover` gives `Rover`; ` Rover \n` keeps both spaces; a byte order mark before `{"a":1}` is dropped; an empty file and a file of one `\n` each give the empty text; text with `é`, `日本` and an emoji arrives as written. **FV7** a file holding the byte `0xFF` exits 2 and stderr says the file isn't UTF-8 text; no request reaches the route. **FV8** no second reading: a file whose text is `--count 9` sends that text as `text`, and `count` is absent from the body; a file whose text is the path of a second file sends the path, and the second file's marker is in no request. |
| AC5 | **FV9** each exits 2 with stdout empty and no request at the operation's route: a missing file (stderr names `--text-file`, the resolved absolute path and `no such file`); a file at mode 000 (`permission denied`; skipped with a printed note when the suite runs as root); a folder (`it is a folder`); a file of 16,777,217 bytes (stderr names `16,777,216 bytes`); `--text-file` as the last word, and `--text-file=` (stderr shows `--text-file <path>` and the `-` form). A file of 16,777,216 bytes is read: through the command inside the instance, which has no HTTP body limit in the way, `graph echo-write` gets a text of that length. Standard input of 16,777,217 bytes exits 2 and names `standard input`. In every case stderr holds no text from the file. |
| AC6 | **FV10** `--text-file - --tags-file -` exits 2 and stderr names both flags; `--tags-file - --tags-file -` exits 2 and names `--tags-file` and the word twice; in both, the piped text's marker is in no request. **FV11** `--text-file -` with a terminal as standard input: exit 2, stderr holds `< <file>` and the command's words, for both commands. |
| AC7 | **FV12** `--tags-file a.txt --tags-file - --tags-file c.txt` with `b\n` piped: the body's `tags` is the three texts in the order typed. The same on the read, as three `tags` keys in the query. A single `--tags-file a.txt` sends what a single `--tags a` sends. **FV13** `--tags x --tags-file a.txt` exits 2 in either order; stderr names `--tags` and `--tags-file`; no file's marker and no request reaches the route. `--text hello --tags-file a.txt` runs, each input given its own way. |
| AC8 | **FV14** `graph take-file --note-file -` exits 2; stderr names the operation and says standard input is kept for its file; nothing reaches the route. `graph take-file --note-file note.txt` sends the note: the request reaches the instance with `note` set (the external CLI's JSON body is then refused 415, as it is today, and that answer is the one asserted). Through the command inside the instance, `--note-file note.txt` with a file on standard input runs the operation with both. |
| AC9 | **FV15** each exits 2 with no request at the route and no byte of the file in any request: `--text-file <home>/key`; `--text-file <home>/sessions.json`; a link in the working folder that points at `<home>/key`; and, with `TAPESTRY_KEY_FILE` naming a key file outside the home, `--text-file <that file>`. Stderr says the CLI sends neither its home nor its key file. A file beside the home, outside it, is read. |
| AC10 | **FV16** `graph echo-write --bogus-file marker.txt`: exit 1; stdout is the instance's refusal, which names `bogus-file`, the same answer frozen from the CLI before the change; the recorded body holds `bogus-file` with the typed path as text; the file's marker is in no request; stderr holds one line naming `bogus` and saying no file is read. The same with a path that doesn't exist: the same exit 1, so the file was never looked for. Through the command inside the instance, the same refusal and the same line. |
| AC11 | **FV17** `tapestry key new --file <path>` makes the key there, as today; `--instance-file x` before the command is refused in today's words, taken from the CLI before the change. `graph echo-write --text-file missing.txt --help` exits 0 and prints the help; `--text-file - --help` with an unclosed pipe exits 0 within the time limit. |
| AC12 | **XB3** (`test/operations/graph/batch-agent-through-cli.test.js`) over the real catalog and `test/helpers/createElementGraph.js`'s graph, as XB1: a `steps.json` of create-element steps whose JSON text is between 200,000 and 900,000 bytes (over one Linux argument, under the helper's 1 MB body limit, under 500 steps). `graph batch --steps-file steps.json` exits 0 and its answer holds one result for each step. On a fresh graph, `graph batch --steps-file - < steps.json` answers the same but for ids and times. On a third fresh graph, one `--steps` for each step answers the same on Linux, where the whole line fits. On Linux, starting the CLI with the list as one argument fails with E2BIG before the CLI runs, which the case asserts; on other systems the case prints that it skipped that line. The first command again changes nothing. |
| AC13 | **FV18** `graph echo-read --text-file long.txt`, the file holding 20,000 characters: the helper's Node server answers 431. The CLI exits 3, stdout is empty, and stderr names the status and says the inputs are too long for a read's address. The same file on `graph echo-write` exits 0. |
| AC14 | **K11** (`test/external-cli.test.js`, beside K10) a table of argument lists with files and standard input, run through `resolveValues` of `clients/cli/src/flags.js` and of `src/operations/cli.js` with the same options and no `guarded`: a file, `-`, a missing file, a folder, bad UTF-8, no path, two `-`, a terminal, a file body with `-`, a repeated file form, an input given both ways, an undeclared base name, typed values that start with `@`, and each line-ending row of FV6. Each row gives the same inputs and notes, or the same usage text, from both. The two help lines are the same text. FV1, FV4, FV9's missing file, FV12 and FV13 also run through `src/operations/cli.js`'s `main` and give the same inputs to the operation and the same exit codes. |
| AC15 | **FV19** in the new suite: `graph echo-write --help` ends its inputs with one line that holds `--<input>-file <path>` and the `-` form, in both commands; the help holds `-file` in that line only, so no input is listed twice; `graph no-inputs --help` holds no such line; `tapestry` and `tapestry help` hold the line once, above the CLI's own commands. **SK3** changes: the skill holds `FILE_FORM`'s suffix and its standard-input mark. **SK5** new: the README and the skill each hold `-file <path>` and `-file -`; each gives the text rules and the size limit; each says that a file in the CLI's home isn't sent; neither holds an `@` form; the skill's section names `graph batch` and `steps`, the real catalog has that operation, and it declares that input. **SK4** still passes with the page's new line. |
| AC16 | **K10** passes with no edit. **FV20** in the new suite: a diff of this story's commits against the branch's base touches no file under `src/operations/rules/`, `src/firmware/`, `firmware/`, `src/operations/catalog/`, nor `docs/GRAPH_RULES.md`; under `src/` it touches `src/operations/cli.js` and a comment in `src/operations/declaration.js`, where `INPUT_NAME_RE` is the pattern it was. Every input name in the real catalog matches that pattern, and none holds a hyphen. A table of command lines with no flag ending in `-file`, taken from K1, K2 and XB1, records the same requests as before the change, from answers frozen in the suite. |

## Edge cases

- [ ] A stream of unknown length stops at the cap and is refused (FV9's standard-input row).
- [ ] A process substitution, `--text-file <(printf hello)`, is read (FV3, run through `bash -c`; skipped with a note where `/dev/fd` is absent).
- [ ] `--flag-file flag.txt` where the file holds `maybe`: the text is sent untyped and the instance refuses it, exit 1, as it refuses the typed value.
- [ ] A fixture operation that declares an input named `file`: `--file-file value.txt` reads the file, and `--file value.txt` sends the typed text.

## The suites already there

The whole gate runs before the pull request (`npm test`), and its verdict is read with `npm run gate:status`.

- **`test/external-cli.test.js`**: K10 unchanged. O1, O3 and SK4 read the operations page and an operation's help; where one pins a whole page, it takes the new line. Every S, I, P and A case types no `-file` flag and must pass as it is.
- **`test/operations/named-profiles-agent-through-cli.test.js`** and the other agent-through-CLI suites type no `-file` flag. Their children get standard input as each suite sets it today, and the CLI never reads it.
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

The new cases fail on the code as it is, since no file form is read. The Tester records the failing output and the commit here before the build.

### The failing run, before the build

Recorded at the commit `story 115: failing tests (an input's value from a file)`, on the code before the build:

- `node test/operations/input-from-a-file-agent-through-cli.test.js`: 2 passed, 19 failed. FV5 and FV17 pass, since they hold today's answers. Every other case fails because the CLI sends `text-file` (or `tags-file`, `steps-file`) as an input and the instance refuses it as `unknown-input`, exit 1, or because no help line, stderr note or 431 message is there yet. FV14's `--note-file -` is answered 415 where a usage error is due. FV20 finds no commit of this story under `src/`. FV21 holds the plan's edge cases.
- `node test/operations/graph/batch-agent-through-cli.test.js`: XB3 fails, `'steps-file' is not an input of graph batch`; XB1 and XB2 pass.
- `node test/external-cli.test.js`: K13 (the plan's K11; this suite already has a K11), SK3 and SK5 fail: no `resolveValues`, no `FILE_FORM`, and no file form in the README. The other 52 pass.
- `node test/operations/help-matches-answers.test.js`: HM23 fails, since the skill doesn't name `graph batch` yet. HM23 now admits that one name beside the three older ones.
