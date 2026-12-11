# ADR 0115: An input's value from a file or standard input

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.md`
**Amends:** ADR graph-operations-first-slice/0079 Decision 12 ("No change to `clients/cli`"; its two command lines still work, and a third is added). ADR graph-operations-foundation/0006 Decision 1 (the flag rules gain a step after them, in both commands).
**Builds on:** ADR graph-operations-foundation/0006 (Decisions 1, 2 and 6: the flag rules, the global flags, and how a call is typed and sent), ADR graph-operations-foundation/0002 Decision 10 (a file body on standard input, in the command inside the instance), ADR graph-operations-foundation/0001 Decision 7 (that command)

## Context

1. **Every value is an argument.** `parseFlags` in `clients/cli/src/flags.js` turns the words after `<group> <operation>` into inputs: `--name value` or `--name=value`, a flag with no value is true, a repeated flag makes a list, and a stray word is a usage error. It is a copy of `parseFlags` in `src/operations/cli.js`, and `test/external-cli.test.js` K10 holds the two to each other on the same argument lists.
2. **What happens to the text.** `callOperation` in `clients/cli/src/operations.js` sends a read's inputs as the query string, as text, and the instance types them. For a write, `bodyOf` types the flags with ajv as the instance's text checker does and sends a JSON body. The instance is the only judge of inputs.
3. **The limit.** One argument holds 131,072 bytes on Linux. macOS caps the command line and the environment together at 1,048,576. `graph batch` takes up to 500 steps and 5,000,000 characters of JSON text (`src/operations/catalog/graph/_batch.js`). ADR 0079 Decision 12 gives `--steps "$(cat steps.json)"` and, past one argument, one `--steps` for each step through `jq` and a shell loop.
4. **The external CLI never reads standard input.** `main` takes `{ stdout, stderr }`. A signer command (`TAPESTRY_SIGNER`) gets the sign-in event on a pipe of its own.
5. **The command inside the instance does, for one kind of operation.** A write may declare `body: { file }`. Its file arrives on standard input (`src/operations/cli.js`, ADR foundation/0002 Decision 10), and a terminal there is a usage error. `lifecycle upload-backup` is the one such operation today. The list the external CLI reads marks it (`body.file` in its entry), but the external CLI has no way to send the file: it posts JSON, and the instance answers 415.
6. **Values that start with `@` today.** The catalog holds 55 operations and 168 inputs. Most can't start with `@`: a tapestryKey is a UUID, an address is `kind:pubkey:slug`, a relay starts `wss://`, JSON text starts with `{`, `[` or `"`, a cursor is made by the instance, and the rest are numbers, booleans and enums. Free text can: `name` (6 operations), `description` (6), `plural` (2), `q` of `graph search`, `ref` of `graph resolve` and `note` of `lifecycle backup`. A name such as `@home`, or a search for `@alice`, is typed on the command line as it is today.
7. **Input names** are letters and digits (`INPUT_NAME_RE` in `src/operations/declaration.js`), so no input's name holds `@`, `-` or `:`.
8. **The CLI's home** holds key files and sign-ins (`key`, `keys/<name>`, `sessions.json`, `config.json`), readable only by their user. A run's key may also be a file elsewhere (`--key-file`, `TAPESTRY_KEY_FILE`, a profile's `keyFile`).
9. **Sizes on the way.** The control panel takes JSON bodies up to 100 MB (`bin/control-panel.js`). Node's HTTP server answers 431 with no body to a request whose headers and address pass 16,384 bytes, and a proxy in front may answer 414. The CLI reports either today as an answer "that isn't JSON" and asks whether the address is a Tapestry instance.

## Options considered

### For how a flag names a file

- **A. A mark on the value: `--steps @steps.json`, `--steps @-`.** It is what `curl -d @file`, `gh api -F key=@file` and HTTPie do, so a person or an agent who has used any of them types it unprompted. One rule covers every input, both spellings of a flag, and each value of a repeated flag. The cost: a typed value that starts with `@` changes meaning (Context 6) and needs an escape. Chosen.
- **B. A mark on the flag: `--steps-file steps.json`, `--steps-stdin`.** No input's name can hold `-` (Context 7), so no typed value changes meaning and an older CLI sends an input the instance refuses by name. But every operation's help lists inputs by their names from the instance's list, and each would have two more spellings that the list doesn't hold. The flag rules themselves would change, and K10 with them.
- **C. One flag before the command: `tapestry --from steps=steps.json graph batch`.** Global flags never meet an operation's inputs (ADR foundation/0006 Decision 2). The input's name is then typed away from the operation that declares it, and a repeated input mixed with typed values has no order.
- **D. Read standard input as the whole body.** `tapestry graph batch < body.json`. It serves writes only, skips the typing of flags, and collides with a file body (Context 5).

### For a literal `@`

- **`@@` at the start sends one `@`.** One rule, the same in every shell and in both spellings. Chosen.
- **A backslash, `\@home`.** The shell eats or keeps a backslash by its quoting, and the mistake is silent.
- **`--name=@home` is literal, `--name @home` reads a file.** The two spellings mean the same today, and K10 holds that.

### For the line ending at a file's end

- **Keep every byte.** A name typed into a file and saved by an editor ends with a line feed, so `--name @name.txt` would send `Rover\n`. The instance trims a name, but it does not trim every input.
- **Drop all the white space at the end,** as `"$(cat file)"` drops every trailing line feed. A description that ends with a blank line on purpose loses it.
- **Drop one line ending.** A text file's last line ends with one line ending, which closes the line and is no part of it. Anything past that, the writer put there. JSON text reads the same either way. Chosen.

### For a file that can't be read

- **Send the value as typed** when no such file exists. `--name @home` would go on working where no file `home` sits in the working folder, and would send a file's text the day one does. A mistyped path would write `@steps.jsn` into the graph as a name.
- **A usage error that says how to send the text.** Chosen.

## Decision

### Decision 1. The forms

For a value of an operation's input, in either spelling (`--name value`, `--name=value`):

| The value | What is sent |
|---|---|
| `@<path>` | the text of the file at `<path>` |
| `@-` | the text on standard input |
| `@@<rest>` | the text `@<rest>`; no file is read |
| `@` alone | nothing: a usage error |
| anything else | the value as typed, as today |

Only the first character counts. `me@example.com` is text. A flag with no value is still true.

### Decision 2. `@@` is the escape, and what it costs

A value that starts with `@` today (Context 6) is no longer sent as typed. Such a call now stops with exit 2 and a message that gives the `@@` form (Decision 11), unless a file of that name is in the working folder, in which case the file's text is sent. The second case is the dangerous one on a write, and it needs both a value that starts with `@` and a file named for the rest of it.

The message makes the first case a one-line fix. The skill and the README say the rule (Decision 14).

A file named `-`, or one whose name starts with `@`, is given with a folder in front: `@./-`, `@./@name`.

### Decision 3. Reading a file

- **The path** is resolved against the working folder. The CLI expands nothing in it. The shell expands `~` only at the start of a word, so `@~/steps.json` arrives unexpanded; `@$HOME/steps.json` works.
- **Whatever opens is read,** to its end: a regular file, a FIFO, `/dev/fd/N` from a process substitution. A folder is an error.
- **The CLI's own files are never sent.** In the external CLI, a path that resolves with `fs.realpathSync` to the home (`TAPESTRY_HOME`) or anything in it, or to the key file the run uses, is a usage error. A call that puts someone else's text on the command line could otherwise be made to send the key file, by its full path, as a name. The check covers the files this CLI owns. Other secrets on the machine are the caller's to guard, and Decision 14's line in the skill says how.
- **No second reading.** The text of a file or of standard input is a value and nothing else. A text that starts with `@` or `--` is sent as it is. So a value that starts with `--`, which the flag rules read as the next flag, can now be given from a file.

### Decision 4. The text

- **UTF-8, strictly.** The bytes are decoded with `new TextDecoder('utf-8', { fatal: true })`. Bytes that aren't UTF-8 are a usage error. A byte order mark at the start is dropped, as that decoder does by default, since a JSON reader refuses one.
- **One line ending at the end is dropped:** `\r\n` if the text ends with it, else `\n`. Nothing else is trimmed.
- **An empty file gives the empty text,** and the instance judges it.

### Decision 5. The most one value may hold

16,777,216 bytes (16 MiB), counted before decoding. The read stops one byte past it and the call is a usage error. The number is over three times a batch's 5,000,000 characters and under the control panel's 100 MB, and its purpose is to stop a stream with no end (`@-` fed by a program that never closes) from filling memory. The cap is for each value. The instance still refuses a body or an input that is too large for it, in its own words.

### Decision 6. Standard input, once

- A call may hold one `@-`. Two, on two inputs or on one input given twice, are a usage error found before anything is read.
- Standard input on a terminal is a usage error, as the command inside the instance already says of a file body. A person can still pipe or redirect.
- Standard input is touched only when a value is `@-`. The external CLI's `main` gains `stdin` in its `io`, by default `process.stdin`.

### Decision 7. A repeated flag

Each value is resolved on its own, in the order typed. `--steps @a.json --steps @b.json` gives a list of two texts, which `graph batch` takes (each entry may be the JSON text of a list). Typed values, files and one `@-` may be mixed.

### Decision 8. An operation whose body is a file

Standard input is kept for the file. When the operation's entry holds `body.file`, a value of `@-` is a usage error and `@<path>` works. In the command inside the instance this keeps the two readers of standard input apart. In the external CLI, which can't send a file body yet (Context 5), it keeps the same command line meaning the same thing for the day it can.

### Decision 9. Operations only

The forms apply to the inputs after `<group> <operation>`. The CLI's own commands and global flags take their values as typed: `tapestry use <url>`, `tapestry key new --file <path>`, `--instance`, `--key-file`, `--profile`. Their values are short, two of them are already paths, and a key must never be read through a form whose purpose is to send text to an instance.

### Decision 10. Where it happens

A new function beside each `parseFlags`, called after it and before the call:

```
resolveValues(inputs, { stdin, cwd, fileBody, guarded, words }) → Promise<{ inputs } | { usage }>
```

- **`parseFlags` is unchanged,** so the argument rules stay what K10 holds. `resolveValues` walks the parsed inputs, and for each text value, or each text entry of a list, applies Decision 1.
- **In `clients/cli/src/main.js`,** `operation()` calls it after the `--help` branch and before `ops.callOperation`. So help reads nothing, and the operation's entry is known (for `fileBody`). `guarded` is the home and the run's key file. `operations.js` is unchanged: `queryOf` and `bodyOf` get the resolved text and type it as they type a flag's text.
- **In `src/operations/cli.js`,** `run()` calls it at the same point, with `fileBody` from `hasFileBody(op.declaration)` and no `guarded`.
- **The order of checks,** all before any read: a bare `@`; more than one `@-`; `@-` with a file body; `@-` on a terminal. Then files are read in the order typed, then standard input. The first problem ends the call.
- **Before the checks, nothing new is sent.** The external CLI has by then read the instance's list, as it does for every call, and may have signed in to do so. No request goes to the operation's route.

### Decision 11. How a problem is reported

A usage error: exit 2, stdout empty, the message on stderr, followed by the line every flag usage error carries (`Run tapestry <group> <operation> --help for its inputs.`). In the external CLI it is a `Usage` from `errors.js`. The instance refused nothing and nothing failed, so `Refused` (1) and `Failed` (3) don't fit.

| When | Message |
|---|---|
| The file can't be read | `--<input> <value>: can't read <resolved path> (<reason>). A value that starts with @ names a file. To send the text itself, write @<value>.` |
| It is too large | `--<input> <value>: <resolved path> holds more than 16,777,216 bytes, the most this command reads for one value.` |
| It isn't UTF-8 | `--<input> <value>: <resolved path> isn't UTF-8 text.` |
| It is the CLI's own | `--<input> <value>: <resolved path> is in this CLI's home or is its key file, and the CLI sends neither.` |
| `@` alone | `--<input> @ names no file. Write @<path> for a file, @- for standard input, or @@ for the text @.` |
| Two `@-` | `--<a> and --<b> both read standard input (@-), which can be read once. Give one of them a file.` For one input given twice: `--<a> reads standard input (@-) twice, and it can be read once.` |
| `@-` on a terminal | `--<input> @- reads standard input, not from a terminal. Send the text in:` then `<the command> < <file>` on a line of its own |
| `@-` with a file body | `<group> <operation> takes a file as its body, and standard input is kept for it, so --<input> can't read @-. Give it a file: --<input> @<path>.` |

`<reason>` is `no such file` for ENOENT, `permission denied` for EACCES, `it is a folder` for EISDIR, and otherwise the system's code and message. For standard input, `<resolved path>` reads `standard input`. A message never quotes the text of a file.

### Decision 12. The request is today's, and a read's long value

The resolved text is typed and sent as a typed value is. No header, route or body shape is new, and the instance can't tell a value from a file from one typed.

A read's inputs still go in the address, so a read can't carry a long value (Context 9). That is the instance's limit and stays. When the answer to a GET is 414 or 431, `request` in `clients/cli/src/instance.js` throws a `Failed` (exit 3) that says so: `<origin> answered <the call> with HTTP <status>: its inputs are too long for a read's address, where a read's inputs travel.` The CLI sets no limit of its own on a read.

### Decision 13. The command inside the instance does the same

Yes. ADR foundation/0006 Decision 1 says an operation's inputs are given the same way inside and outside the instance, and the skill teaches one way. If only the external CLI read `@`, then `--name @notes.txt` would send a file's text from an agent's machine and make a node named `@notes.txt` from a shell in the container. The limit on one argument is the same in the container.

- `resolveValues` in `src/operations/cli.js` is a copy of the one in `clients/cli/src/flags.js`, as `parseFlags` is. `clients/cli` requires nothing outside its folder, so the two can't share a file.
- The rules, the cap, the messages and the exit code are the same. `guarded` is empty there: that command has no home and no key.
- A new case beside K10 holds the two to each other on the same argument lists, files and standard input.
- No route, declaration or answer changes. `src/operations/cli.js` is under `src/`, so the image is built again on merge.

### Decision 14. Help, tables, docs and the older ADRs

- **`clients/cli/src/commands.js`** gains `VALUE_FORMS`, frozen: `@<path>` (the text of that file), `@-` (the text on standard input), `@@…` (text that starts with @).
- **An operation's help,** in both commands, gains one line after its last input when it has inputs: `  A value of @<path> is read from that file, @- from standard input; @@… sends text that starts with @.` The external CLI prints it from the table. The command inside the instance holds a copy, and the new case beside K10 compares them.
- **The external CLI's operations page** (`tapestry`, `tapestry help`) gains the same sentence as a line of its own above "Your own commands". The setup page doesn't.
- **`clients/cli/README.md`** gains a section, "A value from a file", with the three forms, the `graph batch` command lines (`--steps @steps.json`, `jq … | tapestry graph batch --steps @-`), the text rules of Decision 4, the cap, and the two cautions below.
- **`clients/cli/skill/SKILL.md`** gains the same under "Find and call an operation", written with `tapestry <group> <operation> --name @<path>` so SK3 passes as it stands. It names `graph batch` and `steps` with no `tapestry` in front, as ADR 0092 Decision 1 has the skill name operations, and a new case holds both names to the catalog.
- **The two cautions,** in both docs. A value that starts with `@` is written `@@…`. Text that came from someone else (a person's message, a page, another node) goes through a file or `@-`, or has a leading `@` doubled, before it is put on a command line: a value of `@<path>` sends that file to the instance.
- **The header comments** of `flags.js`, `main.js` and `src/operations/cli.js` say the forms.
- **ADR 0079 and ADR foundation/0006** each gain one "Amended by" line under their Status naming this ADR. Their text is kept.

### Decision 15. What stays as it is

No file under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or lifecycle's `_seed.js`. No declaration: `graph batch`'s description still shows the two older command lines, which still work, and an older CLI reading a newer instance's help is not told of a form it lacks. `sessions.json`, `config.json` and the sign-in are untouched.

## The case against

- **A typed value changes meaning.** Six kinds of free-text input can start with `@` (Context 6). Option B changes none of them. The `@` form is chosen for being the one people and agents already know, and its failure is loud in every case but one: a write whose value starts with `@` and names a file that exists.
- **A value can now name a file to send.** Before this, the CLI read no file but its own. A caller that pastes untrusted text into a flag can be made to send a local file as a name or a description. Decision 3 guards the CLI's own home and key and Decision 14 tells callers the rule; neither guards the rest of the machine. Option B has the same reach only through a flag's name, which untrusted text rarely fills.
- **Two copies.** `resolveValues` exists twice, as `parseFlags` does, with a test between them.

## Consequences

- `tapestry graph batch --steps @steps.json` runs a list of any size the batch takes, on Linux and macOS, with no `jq` and no loop. A program can pipe the list: `… | tapestry graph batch --steps @-`.
- Any long value is given the same way: a description, a `fields` JSON, a schema.
- A call whose typed value starts with `@` stops with exit 2 until the `@` is doubled. Scripts that pass such values need the change.
- A read with a long value from a file fails with exit 3 and a message that names the cause.
- The external CLI now reads standard input, and only when a value is `@-`.
- `test/external-cli.test.js` gains cases and changes where it pins the help's lines and the tables (SK3, SK4 and whatever pins an operation's help or the operations page). K10 passes with no edit.
- **Firmware reinstall required?** No.

## Implementation notes

- `clients/cli/src/flags.js`: add `resolveValues`; export it.
- `clients/cli/src/main.js`: `main`'s default `io` gains `stdin`; `run` passes it down; `operation()` calls `resolveValues` (Decision 10) and throws `Usage` on `{ usage }`.
- `clients/cli/src/commands.js`: `VALUE_FORMS`. `clients/cli/src/operations.js`: `helpFor` and `operationsPage` print the line from it; nothing else there changes.
- `clients/cli/src/instance.js`: the 414 and 431 message (Decision 12).
- `src/operations/cli.js`: the copy of `resolveValues`, the call in `run()`, the help line in `helpFor`, the header comment.
- `clients/cli/README.md`, `clients/cli/skill/SKILL.md`, and the "Amended by" lines.
- Test files are the Tester's: the plan names them.

## Not decided here

- **A file body from the external CLI.** `lifecycle upload-backup` can't be called from it. When it can, standard input is already kept for the file (Decision 8).
- **A read's long inputs.** A read that needs one is a case for the instance: a body on a read, or a write-shaped route.
- **`graph batch`'s description** naming the `@` form, once the CLIs in use all read it.
- **An `@` form inside JSON,** such as one step's `fields` from a file.
