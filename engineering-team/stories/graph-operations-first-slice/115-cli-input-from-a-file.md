# Story 115: An input's value from a file or standard input

**Status:** In Progress
**Created:** 2026-12-10
**Type:** Feature

## Background

The external CLI (`clients/cli`) takes every input's value from the command line: `tapestry <group> <operation> --input value`. It reads nothing from standard input.

`graph batch` takes its steps as one JSON list, and ADR graph-operations-first-slice/0079 Decision 12 gives the command line: `tapestry graph batch --steps "$(cat steps.json)"`. One argument holds 131,072 bytes on Linux, and macOS caps the whole command line at 1,048,576. A batch may hold 500 steps and 5,000,000 characters, so a long list doesn't fit. Decision 12's second form, one `--steps` for each step, needs `jq` and a shell loop, and the whole line is still under the same cap on macOS.

Any long value has the same trouble: a concept's description, a `fields` or `schema` JSON, a list of addresses for an import. A value that starts with `--` has a second problem today: the flag rules read it as the next flag, so it can only be given as `--name=--value`.

The command inside the instance (`src/operations/cli.js`) takes inputs by the same flag rules, and `test/external-cli.test.js` K10 holds the two to each other. The same command line gives the same inputs in both.

An input's name is letters and digits (`INPUT_NAME_RE` in `src/operations/declaration.js`), so no operation can declare an input whose name ends in `-file`.

## User-facing description

As an agent or a person calling an operation, I want to write `--steps-file steps.json`, or pipe the list in with `--steps-file -`, so that a long value reaches the instance whatever the shell's limit on an argument. As someone who types values on the command line today, I want every one of them to go as it goes now.

## Acceptance criteria

- [ ] **AC1: A value from a file.** For any input the operation declares, on a read or a write, `--<input>-file <path>` and `--<input>-file=<path>` send the text of that file as the input's value. A relative path is read from the working folder. The request the CLI sends is the one it sends today for the same text typed as `--<input>`'s value: the same method, route, query string or JSON body, and the same typing of a write's inputs. No request holds a key ending in `-file`.
- [ ] **AC2: A value from standard input.** `--<input>-file -` sends the text on standard input as the value, by the same rules as a file. Standard input is read only when a file form names `-`: a call with none never waits on it. `--<input>-file ./-` reads a file named `-`.
- [ ] **AC3: No typed value changes.** A value typed after `--<input>` goes as it goes today, whatever its first character: `@home`, `@-` and `-` are text. No file is read for it.
- [ ] **AC4: The text of a file.** The bytes are read as UTF-8. Bytes that aren't UTF-8 are a usage error. A byte order mark at the start is dropped. One line ending at the end (`\n` or `\r\n`) is dropped, and every other character is kept, blank lines at the end included. An empty file gives the empty text. The text of a file is never read again as a flag or a path.
- [ ] **AC5: A file that can't be read.** A missing file, a file the user may not read, a folder, and a file larger than 16,777,216 bytes are each a usage error: exit 2, stdout empty, and stderr names the flag, the path as the CLI resolved it and the reason. `--<input>-file` with no path, or an empty one, is a usage error that shows the form. No request reaches the operation's route.
- [ ] **AC6: Standard input is read once.** Two file forms that name `-` in one call, on two inputs or on one input given twice, are a usage error that names them. `-` with standard input on a terminal is a usage error that shows the command with `< <file>`. Nothing is read and nothing is sent. Here and in AC8, `/dev/stdin`, `/dev/fd/0`, `/proc/self/fd/0`, a path that resolves to one of them, and a file that opens as standard input under another name count as `-`.
- [ ] **AC7: A repeated file form, and no mixing.** `--steps-file a.json --steps-file b.json` gives a list of two texts in the order typed, and one of them may be `-`. `--<input>` and `--<input>-file` together for one input are a usage error that names both, since the order of their values can't be kept. Two different inputs may each be given either way.
- [ ] **AC8: An operation whose body is a file.** For an operation the list marks as taking a file body, `--<input>-file -` is a usage error that says standard input is kept for that file, and `--<input>-file <path>` works.
- [ ] **AC9: The CLI's own files.** No part of a file in the CLI's home, or of a key file the CLI is given, is sent. The key files are those named by `--key-file`, `TAPESTRY_KEY_FILE`, `config.json`'s `keyFile` and each profile's `keyFile`, and `<home>/key`, whether the run signs with one or not. A path is a usage error when the home is the path or a folder above it, as typed or with links followed, the home told by its device and inode; when it resolves to a key file; or when it is one of those files by another name, as a hard link is, or a file that a link in the home points to. Standard input redirected from one of them is refused the same way. A call with no file form lists no key file and reads no `config.json` for one, and a call walks the home's files at most once.
- [ ] **AC10: An input the operation doesn't declare.** `--bogus-file <path>`, where the operation declares no `bogus`, reads no file. The flag goes as it came, as `bogus-file` with the typed path as its text, and the instance refuses it by name as it does today, exit 1. One line on stderr says the operation declares no input `bogus`, so the flag was sent as typed.
- [ ] **AC11: Operations only.** The CLI's own commands and its global flags are unchanged: `tapestry key new --file <path>` still names where a key goes, and `--instance`, `--key-file` and `--profile` have no file form. `--help` on an operation reads no file and no standard input.
- [ ] **AC12: `graph batch` with a long list.** A `steps.json` larger than 131,072 bytes, within the batch's own limits, runs with `--steps-file steps.json` and with `--steps-file - < steps.json`, and each answers as the same list would by the two older command lines. On Linux the same list as one argument can't be started at all, which the test shows.
- [ ] **AC13: A read's long value.** A read's inputs still travel in the address. When the instance or a proxy answers a read 414 or 431, the CLI exits 3 and says the inputs were too long for a read's address. When either answers 413, the CLI exits 3 and says the body, of the size it gives in bytes, was too large.
- [ ] **AC14: The command inside the instance does the same.** `src/operations/cli.js` reads `--<input>-file` by the same rules, with the same messages and exit code 2. For an operation whose body is a file on standard input it refuses `-` as AC8 says. A test holds the two commands to each other on the same argument lists and the same files. AC9 has no part there, since that command has no home and no key.
- [ ] **AC15: Help and docs.** Each operation's help that lists inputs, in both commands, ends its inputs with one line that gives the file form for any input. No input gets a second line of its own. The external CLI's operations page gives the form too. `clients/cli/README.md` and `clients/cli/skill/SKILL.md` say how to give a value from a file and from standard input, the text rules of AC4, the size limit, and that a file in the CLI's home isn't sent. `clients/cli/src/commands.js` holds the form as data, and the skill's test holds the skill to it.
- [ ] **AC16: Nothing else changes.** No route, declaration, catalog text or answer changes. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or lifecycle's `_seed.js` changes. A command line with no flag ending in `-file` sends what it sends today, and `test/external-cli.test.js` K10 passes with no edit.

## Concepts touched

None. The change is in the two commands and their docs.

## Out of scope

- A file as a write's body in the external CLI (`lifecycle upload-backup`). The external CLI can't send one today, and this story leaves that as it is.
- A longer address for reads, or a read's inputs in a body. Either is a change to the instance.
- The text of `graph batch`'s description, which still shows the two older command lines. Both still work.
- A mark on the value itself, such as `--steps @steps.json`. The repo's owner ruled it out (ADR 0115, "The owner's ruling").
- A file for one value inside a JSON input, such as one step's `fields`.

## Open questions

None. The owner ruled on the form, and the ADR decides the rest.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0115-cli-input-from-a-file.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.test-plan.md`
