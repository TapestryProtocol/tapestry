# Story 115: An input's value from a file or standard input

**Status:** Draft
**Created:** 2026-12-10
**Type:** Feature

## Background

The external CLI (`clients/cli`) takes every input's value from the command line: `tapestry <group> <operation> --input value`. It reads nothing from standard input.

`graph batch` takes its steps as one JSON list, and ADR graph-operations-first-slice/0079 Decision 12 gives the command line: `tapestry graph batch --steps "$(cat steps.json)"`. One argument holds 131,072 bytes on Linux, and macOS caps the whole command line at 1,048,576. A batch may hold 500 steps and 5,000,000 characters, so a long list doesn't fit. Decision 12's second form, one `--steps` for each step, needs `jq` and a shell loop, and the whole line still meets the same cap on macOS.

The same limit meets any long value: a concept's description, a `fields` or `schema` JSON, a list of addresses for an import. A value that starts with `--` has a second problem today: the flag rules read it as the next flag, so it can only be given as `--name=--value`.

The command inside the instance (`src/operations/cli.js`) takes inputs by the same flag rules, and `test/external-cli.test.js` K10 holds the two to each other. The same command line means the same inputs in both.

## User-facing description

As an agent or a person calling an operation, I want to write `--steps @steps.json` or pipe the list in with `--steps @-`, so that a long value reaches the instance whatever the shell's limit on an argument. As someone whose value starts with `@`, I want one plain way to send it as text.

## Acceptance criteria

- [ ] **AC1: A value from a file.** For any input of any operation the instance lists, a read or a write, `--<input> @<path>` and `--<input>=@<path>` send the text of that file as the input's value. A relative path is read from the working folder. The request the CLI sends is the one it sends today for the same text typed as the flag's value: the same method, route, query string or JSON body, and the same typing of a write's inputs.
- [ ] **AC2: A value from standard input.** `--<input> @-` sends the text on standard input as the value, by the same rules as a file. Standard input is read only when a value is `@-`: a call with none never waits on it.
- [ ] **AC3: A literal value that starts with `@`.** `--<input> @@text` sends `@text`: one `@` is taken off and no file is read. `@@@x` sends `@@x`. A value of `@` alone is a usage error that gives the three forms. A value with `@` anywhere but its first character goes as it is typed.
- [ ] **AC4: The text of a file.** The bytes are read as UTF-8. Bytes that aren't UTF-8 are a usage error. A byte order mark at the start is dropped. One line ending at the end (`\n` or `\r\n`) is dropped, and every other character is kept, blank lines at the end included. An empty file gives the empty text. The text of a file is never read again as a flag, a path or another `@` form.
- [ ] **AC5: A file that can't be read.** A missing file, a file the user may not read, a folder, and a file larger than 16,777,216 bytes are each a usage error: exit 2, stdout empty, and stderr names the input, the path as the CLI resolved it and the reason. For a missing file the message also says that a value starting with `@` names a file and gives the `@@` form. No request reaches the operation's route.
- [ ] **AC6: Standard input is read once.** Two values of `@-` in one call, on two inputs or on one input given twice, are a usage error that names them. `@-` with standard input on a terminal is a usage error that shows the command with `< <file>`. Nothing is read and nothing is sent.
- [ ] **AC7: A repeated flag.** Each value of a repeated flag is read on its own: `--steps @a.json --steps @b.json` gives a list of two texts, and a typed value, a file and one `@-` may sit side by side.
- [ ] **AC8: An operation whose body is a file.** For an operation the list marks as taking a file body, `@-` is a usage error that says standard input is kept for that file, and `@<path>` works.
- [ ] **AC9: The CLI's own files.** A path that resolves, links followed, to the CLI's home or anything in it, or to the key file a run uses, is a usage error, and no part of the file is sent.
- [ ] **AC10: Operations only.** The CLI's own commands and its global flags take their values as typed: `tapestry use`, `tapestry key new --file`, `--instance`, `--key-file` and `--profile` read no `@` form. `--help` on an operation reads no file and no standard input.
- [ ] **AC11: `graph batch` with a long list.** A `steps.json` larger than 131,072 bytes, within the batch's own limits, runs with `--steps @steps.json` and with `--steps @- < steps.json`, and each answers as the same list would by the two older command lines. On Linux the same list as one argument can't be started at all, which the test shows.
- [ ] **AC12: A read's long value.** A read's inputs still travel in the address. When the instance or a proxy answers a read 414 or 431, the CLI exits 3 and says the inputs were too long for a read's address.
- [ ] **AC13: The command inside the instance does the same.** `src/operations/cli.js` reads `@<path>`, `@-` and `@@` by the same rules, with the same messages and exit code 2. For an operation whose body is a file on standard input it refuses `@-` as AC8 says. A test holds the two commands to each other on the same argument lists and the same files. AC9 has no part there, since that command has no home and no key.
- [ ] **AC14: Help and docs.** Each operation's help that lists inputs, in both commands, ends its inputs with one line giving the three forms. The external CLI's operations page gives them too. `clients/cli/README.md` and `clients/cli/skill/SKILL.md` say how to give a value from a file and from standard input, how to send text that starts with `@`, that a file can't be read from the CLI's home, and that text taken from someone else must never be put on the command line where its first character could be `@`. `clients/cli/src/commands.js` holds the forms as a table, and the skill's test holds the skill to it.
- [ ] **AC15: Nothing else changes.** No route, declaration, catalog text or answer changes. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or lifecycle's `_seed.js` changes. A command line with no value starting with `@` sends what it sends today, and `test/external-cli.test.js` K10 passes with no edit.

## Concepts touched

None. The change is in the two commands and their docs.

## Out of scope

- A file as a write's body in the external CLI (`lifecycle upload-backup`). The external CLI can't send one today, and this story leaves that as it is.
- A longer address for reads, or a read's inputs in a body. Either is a change to the instance.
- The text of `graph batch`'s description, which still shows the two older command lines. Both still work.
- `~` in a path. The shell expands it at the start of a word only, so `@~/steps.json` reaches the CLI unexpanded and is read as a folder named `~`. `@$HOME/steps.json` works.
- An `@` form inside a JSON value, or for one step of a list typed on the command line.

## Open questions

Three for the repo's owner, each decided in the ADR and each cheap to turn before the build:

1. A value that starts with `@` on the command line today (a name, a plural, a description, a search's `q`, a backup's `note`, a `ref`) stops with a usage error after this story, or sends a file's text if a file of that name is there. ADR Decision 2 keeps the `@` form and names the cost.
2. The command inside the instance changes too (AC13), so the story touches `src/operations/cli.js`. ADR Decision 13 says why.
3. The CLI refuses to send its own home and key file (AC9). ADR Decision 3 says why.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0115-cli-input-from-a-file.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.test-plan.md`
