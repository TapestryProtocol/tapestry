# ADR 0115: An input's value from a file or standard input

**Status:** Accepted
**Amended by:** graph-operations-first-slice ADR 0130 (2026-12-20): external CLI file bodies are now supported via `--file-body <path|->` before the command (resolving "Not decided here"), distinct from `--<input>-file`.
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/115-cli-input-from-a-file.md`
**Amends:** ADR graph-operations-first-slice/0079 Decision 12 ("No change to `clients/cli`"; its two command lines still work, and a third is added). ADR graph-operations-foundation/0006 Decision 1 (the flag rules gain a step after them, in both commands).
**Builds on:** ADR graph-operations-foundation/0006 (Decisions 1, 2 and 6: the flag rules, the global flags, and how a call is typed and sent), ADR graph-operations-foundation/0002 Decision 10 (a file body on standard input, in the command inside the instance), ADR graph-operations-foundation/0001 Decision 7 (that command)

## Context

1. **Every value is an argument.** `parseFlags` in `clients/cli/src/flags.js` turns the words after `<group> <operation>` into inputs: `--name value` or `--name=value`, a flag with no value is true, a repeated flag makes a list, and a stray word is a usage error. It is a copy of `parseFlags` in `src/operations/cli.js`, and `test/external-cli.test.js` K10 holds the two to each other on the same argument lists.
2. **What happens to the text.** `callOperation` in `clients/cli/src/operations.js` sends a read's inputs as the query string, as text, and the instance types them. For a write, `bodyOf` types the flags with ajv as the instance's text checker does and sends a JSON body. An input the operation doesn't declare goes as it came, and the instance refuses it by name. The instance is the only judge of inputs.
3. **The limit.** One argument holds 131,072 bytes on Linux. macOS caps the command line and the environment together at 1,048,576. `graph batch` takes up to 500 steps and 5,000,000 characters of JSON text (`src/operations/catalog/graph/_batch.js`). ADR 0079 Decision 12 gives `--steps "$(cat steps.json)"` and, past one argument, one `--steps` for each step through `jq` and a shell loop.
4. **The external CLI never reads standard input.** `main` takes `{ stdout, stderr }`. A signer command (`TAPESTRY_SIGNER`) gets the sign-in event on a pipe of its own.
5. **The command inside the instance does, for one kind of operation.** A write may declare `body: { file }`. Its file arrives on standard input (`src/operations/cli.js`, ADR foundation/0002 Decision 10), and a terminal there is a usage error. `lifecycle upload-backup` is the one such operation today. The list the external CLI reads marks it (`body.file` in its entry), but the external CLI has no way to send the file: it posts JSON, and the instance answers 415.
6. **Input names are letters and digits.** `INPUT_NAME_RE` in `src/operations/declaration.js` is `/^[A-Za-z][A-Za-z0-9]*$/`, and a declaration with any other input name is left out of every surface. So no operation, now or later, can declare an input whose name holds `-`, and `<input>-file` is never an input's own name. The catalog's 168 inputs across 55 operations were checked: none holds a hyphen. An input named `file` would take `--file-file`.
7. **Values that start with `@` today.** Free-text inputs can: `name` (6 operations), `description` (6), `plural` (2), `q` of `graph search`, `ref` of `graph resolve` and `note` of `lifecycle backup`. A name such as `@home`, or a search for `@alice`, is typed on the command line as it is.
8. **The CLI's home** holds key files and sign-ins (`key`, `keys/<name>`, `sessions.json`, `config.json`), readable only by their user. A run's key may also be a file elsewhere (`--key-file`, `TAPESTRY_KEY_FILE`, a profile's `keyFile`).
9. **Sizes on the way.** The control panel takes JSON bodies up to 100 MB (`bin/control-panel.js`). Node's HTTP server answers 431 with no body to a request whose headers and address pass 16,384 bytes, and a proxy in front may answer 414. The CLI reports either today as an answer "that isn't JSON" and asks whether the address is a Tapestry instance.

## Options considered

### For how a flag names a file

- **A. A mark on the value: `--steps @steps.json`, `--steps @-`,** with `@@` for text that starts with `@`. It is what `curl -d @file` and `gh api -F key=@file` do. But every typed value that starts with `@` (Context 7) changes meaning: it stops with an error, or sends a file's text if a file of that name is there. And any caller that puts someone else's text into a flag's value can be made to send a local file.
- **B. A mark on the flag: `--steps-file steps.json`, and `--steps-file -` for standard input.** No input's name can hold `-` (Context 6), so the form collides with nothing, and no typed value changes meaning. An older CLI given the new form sends an input named `steps-file`, which the instance refuses by name. `parseFlags` already reads the flag as it stands. Chosen, by the owner's ruling below.
- **C. One flag before the command: `tapestry --from steps=steps.json graph batch`.** Global flags never meet an operation's inputs (ADR foundation/0006 Decision 2). The input's name is then typed away from the operation that declares it.
- **D. Read standard input as the whole body.** `tapestry graph batch < body.json`. It serves writes only, skips the typing of flags, and collides with a file body (Context 5).

### The owner's ruling

An earlier draft of this ADR chose A. The repo's owner ruled for B, for two reasons:

- **No typed value changes meaning.** Every command line that runs today sends tomorrow what it sends today, `@` values included.
- **A file is read only when a caller writes `-file` on purpose.** The text of a value can never turn into a path, so text from someone else, put into a value, can't make the CLI read a file.

So the CLI has no `@` handling of any kind, and no escape is needed.

### For the line ending at a file's end

- **Keep every byte.** A name typed into a file and saved by an editor ends with a line feed, so `--name-file name.txt` would send `Rover\n`. The instance trims a name, but it does not trim every input.
- **Drop all the white space at the end,** as `"$(cat file)"` drops every trailing line feed. A description that ends with a blank line on purpose loses it.
- **Drop one line ending.** A text file's last line ends with one line ending, which closes the line and is no part of it. Anything past that, the writer put there. JSON text reads the same either way. Chosen.

### For `--x` and `--x-file` on one input

- **Allow both, typed values first.** `parseFlags` keeps each flag's values in order but not the order between two flags, so `--steps a --steps-file f --steps b` would arrive as a, b, f. A batch's steps run in order, so a silent reorder there runs them in the wrong one.
- **Allow both, in the order typed.** It needs `parseFlags` to keep positions, which changes the function K10 holds.
- **Refuse.** A usage error that names both. A caller who needs both puts the typed value in a file. Chosen.

### For a file form on an input the operation doesn't declare

- **Read the file and send it under the base name,** for the instance to refuse. A mistyped name would send a file's text to be refused, and a missing file would be reported before the real mistake.
- **A usage error from the CLI.** The CLI would then judge an input, which Context 2 leaves to the instance, and the exit would be 2 where an unknown input is 1 today.
- **Send the flag as it came, and read nothing.** The instance refuses `bogus-file` by name, as it does today, and the CLI adds a line saying why the flag wasn't read as a file. Chosen.

## Decision

### Decision 1. The form

For an input the operation declares, `--<input>-file <path>` and `--<input>-file=<path>` give the input's value as the text of the file at `<path>`. A path of `-` is standard input. The text is then the value of `<input>`, the same as one typed after `--<input>`, and the key `<input>-file` is in no request.

A flag is a file form when its name ends in `-file` and the part before it is one of the operation's declared inputs. Every other flag is as it is today.

`--<input>-file` with no value (which the flag rules read as true) or with an empty one is a usage error.

### Decision 2. No typed value is read as anything but text

A value after `--<input>` is sent as typed, whatever it starts with. There is no `@` form and no escape. A path is taken only from a file form's value.

### Decision 3. Reading a file

- **The path** is resolved against the working folder. The CLI expands nothing in it; the shell has already expanded `~` at the start of the word.
- **Whatever opens is read,** to its end: a regular file, a FIFO, `/dev/fd/N` from a process substitution. A folder is an error. A file named `-` is given as `./-`.
- **The CLI's own files are never sent.** In the external CLI, a path that resolves with `fs.realpathSync` to the home (`TAPESTRY_HOME`) or anything in it, or to the key file the run uses, is a usage error. A file form sends a file's text to an instance, and the key must never be that text, by mistake or by a script's bad variable. Amendments 2, 6 and 7 widen the check: a hard link, standard input that is one of those files, every key file the CLI is given, and a file reached through a linked folder in the home.
- **No second reading.** The text of a file or of standard input is a value and nothing else. A text that starts with `--` is sent as it is, so a value the flag rules would read as the next flag can now be given from a file.

### Decision 4. The text

- **UTF-8, strictly.** The bytes are decoded with `new TextDecoder('utf-8', { fatal: true })`. Bytes that aren't UTF-8 are a usage error. A byte order mark at the start is dropped, as that decoder does by default, since a JSON reader refuses one.
- **One line ending at the end is dropped:** `\r\n` if the text ends with it, else `\n`. Nothing else is trimmed.
- **An empty file gives the empty text,** and the instance judges it.

### Decision 5. The most one value may hold

16,777,216 bytes (16 MiB), counted before decoding. The read stops one byte past it and the call is a usage error. The number is over three times a batch's 5,000,000 characters and under the control panel's 100 MB, and its purpose is to stop a stream with no end (standard input fed by a program that never closes) from filling memory. The cap is for each value. The instance still refuses a body or an input that is too large for it, in its own words.

### Decision 6. Standard input, once

- A call may hold one file form whose path is `-`. Two, on two inputs or on one input given twice, are a usage error found before anything is read.
- Standard input on a terminal is a usage error, as the command inside the instance already says of a file body. A person can still pipe or redirect.
- Standard input is touched only when a file form names `-`. The external CLI's `main` gains `stdin` in its `io`, by default `process.stdin`.

### Decision 7. A repeated file form, and no mixing on one input

- `--steps-file a.json --steps-file b.json` gives a list of two texts in the order typed, which `graph batch` takes (each entry may be the JSON text of a list). One of them may be `-`. A single file form gives a text, as a single flag does.
- `--<input>` and `--<input>-file` in one call, for the same input, are a usage error. Different inputs may each be given either way.

### Decision 8. An operation whose body is a file

Standard input is kept for the file. When the operation's entry holds `body.file`, a file form whose path is `-` is a usage error and a path to a file works. In the command inside the instance this keeps the two readers of standard input apart. In the external CLI, which can't send a file body yet (Context 5), it keeps the same command line meaning the same thing for the day it can.

### Decision 9. An input the operation doesn't declare

`--bogus-file <path>`, where the operation declares no input `bogus`, is no file form (Decision 1). No file is read. The flag goes as it came, the instance refuses `bogus-file` by name, and the exit is 1, all as today. The CLI writes one line to stderr before the call: `<group> <operation> declares no input 'bogus', so --bogus-file is sent as typed and no file is read.` The instance stays the only judge of inputs, and a mistyped name sends no file's text anywhere.

### Decision 10. Operations only

The form applies to the flags after `<group> <operation>`. The CLI's own commands and global flags are unchanged: `tapestry key new --file <path>` names where a key goes, and `--instance`, `--key-file` and `--profile` have no file form.

### Decision 11. Where it happens

A new function beside each `parseFlags`, called after it and before the call:

```
resolveValues(inputs, { declared, stdin, cwd, fileBody, guarded, words }) → Promise<{ inputs, notes } | { usage }>
```

- **`parseFlags` is unchanged.** It already gives `--steps-file x` as the key `steps-file`, so the argument rules stay what K10 holds. `resolveValues` takes each key that ends in `-file` and whose base is in `declared`, reads its value or values, and puts the text under the base name. `notes` holds Decision 9's lines.
- **In `clients/cli/src/main.js`,** `operation()` calls it after the `--help` branch and before `ops.callOperation`, with `declared` from the operation's list entry. So help reads nothing. `guarded` is the home and the run's key file. `operations.js`'s `queryOf` and `bodyOf` are unchanged: they get the text under the input's name and type it as they type a flag's text.
- **In `src/operations/cli.js`,** `run()` calls it at the same point, with `declared` from the declaration, `fileBody` from `hasFileBody(op.declaration)` and no `guarded`.
- **The order of checks,** all before any read: a file form with no path; an input given both ways; more than one `-`; `-` with a file body; `-` on a terminal. Then files are read in the order typed, then standard input. The first problem ends the call.
- **Before the checks, nothing new is sent.** The external CLI has by then read the instance's list, as it does for every call, and may have signed in to do so. No request goes to the operation's route.

### Decision 12. How a problem is reported

A usage error: exit 2, stdout empty, the message on stderr, followed by the line every flag usage error has (`Run tapestry <group> <operation> --help for its inputs.`). In the external CLI it is a `Usage` from `errors.js`. The instance refused nothing and nothing failed, so `Refused` (1) and `Failed` (3) don't fit.

| When | Message |
|---|---|
| The file can't be read | `--<input>-file <path>: can't read <resolved path> (<reason>).` |
| It is too large | `--<input>-file <path>: <resolved path> holds more than 16,777,216 bytes, the most this command reads for one value.` |
| It isn't UTF-8 | `--<input>-file <path>: <resolved path> isn't UTF-8 text.` |
| It is the CLI's own | `--<input>-file <path>: <resolved path> is in this CLI's home or is its key file, and the CLI sends neither.` |
| No path | `--<input>-file needs a path: --<input>-file <path>, or --<input>-file - for standard input.` |
| Given both ways | `--<input> and --<input>-file are both given. Give the input one way, so its values keep their order.` |
| Two `-` | `--<a>-file and --<b>-file both read standard input (-), which is read once. Give one of them a file.` For one input given twice: `--<a>-file reads standard input (-) twice, and it is read once.` |
| `-` on a terminal | `--<input>-file - reads standard input, not from a terminal. Send the text in:` then `<the command> < <file>` on a line of its own |
| `-` with a file body | `<group> <operation> takes a file as its body, and standard input is kept for it, so --<input>-file can't read -. Give it a file: --<input>-file <path>.` |

`<reason>` is `no such file` for ENOENT, `permission denied` for EACCES, `it is a folder` for EISDIR, and otherwise the system's code and message. For standard input, `<resolved path>` reads `standard input`. A message never quotes the text of a file.

### Decision 13. The request is today's, and a read's long value

The text is typed and sent as a typed value is. No header, route or body shape is new, and the instance can't tell a value from a file from one typed.

A read's inputs still go in the address, so a read can't hold a long value (Context 9). That is the instance's limit and stays. When the answer to a GET is 414 or 431, `request` in `clients/cli/src/instance.js` throws a `Failed` (exit 3) that says so: `<origin> answered <the call> with HTTP <status>: its inputs are too long for a read's address, where a read's inputs travel.` The CLI sets no limit of its own on a read.

### Decision 14. The command inside the instance does the same

Yes. ADR foundation/0006 Decision 1 says an operation's inputs are given the same way inside and outside the instance, and the skill teaches one way. The limit on one argument is the same in the container, and an agent that learned `--steps-file` outside would meet an unknown-input refusal inside.

- `resolveValues` in `src/operations/cli.js` is a copy of the one in `clients/cli/src/flags.js`, as `parseFlags` is. `clients/cli` requires nothing outside its folder, so the two can't share a file.
- The rules, the cap, the messages and the exit code are the same. `guarded` is empty there: that command has no home and no key.
- A new case beside K10 holds the two to each other on the same argument lists, files and standard input.
- No route, declaration or answer changes. `src/operations/cli.js` is under `src/`, so the image is built again on merge.

### Decision 15. Help, tables, docs and the older ADRs

- **`clients/cli/src/commands.js`** gains `FILE_FORM`, frozen: `{ suffix: '-file', stdin: '-' }`.
- **An operation's help,** in both commands, gains one line after its last input when it has inputs: `  Any input's value can come from a file: --<input>-file <path>, or --<input>-file - for standard input.` It is one line for the operation. No input is listed a second time. The external CLI prints it from `FILE_FORM`. The command inside the instance holds a copy, and the new case beside K10 compares them.
- **The external CLI's operations page** (`tapestry`, `tapestry help`) gains the same sentence as a line of its own above "Your own commands". The setup page doesn't.
- **`clients/cli/README.md`** gains a section, "A value from a file", with the form, the `graph batch` command lines (`--steps-file steps.json`, `jq … | tapestry graph batch --steps-file -`), the text rules of Decision 4, the cap, that one input is given one way, and that a file in the CLI's home isn't sent.
- **`clients/cli/skill/SKILL.md`** gains the same under "Find and call an operation", written with `tapestry <group> <operation> --name-file <path>`. It names `graph batch` and `steps` with no `tapestry` in front, as ADR 0092 Decision 1 has the skill name operations, and a new case holds both names to the catalog.
- **The header comments** of `flags.js`, `main.js` and `src/operations/cli.js` say the form.
- **ADR 0079 and ADR foundation/0006** each gain one "Amended by" line under their Status naming this ADR. Their text is kept.

### Decision 16. What stays as it is

No file under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or lifecycle's `_seed.js`. No declaration: `graph batch`'s description still shows the two older command lines, which still work. `INPUT_NAME_RE` is not touched, and the form rests on it: a change that let an input's name hold `-` would have to rule on this form first, and the header comment in `declaration.js` beside the pattern says so. `sessions.json`, `config.json` and the sign-in are untouched.

## The case against

- **A longer flag, and a form people don't know from other tools.** `--steps-file` is five characters more than `@`, and nobody types it unprompted. The help line, the README and the skill have to teach it.
- **One input, one way.** A caller can't put a typed step between two files of steps. The typed step goes in a file.
- **The form rests on a rule kept elsewhere.** If input names ever took a hyphen, an input `steps-file` would collide. Decision 16 puts a note beside the pattern.
- **Two copies.** `resolveValues` exists twice, as `parseFlags` does, with a test between them.

## Consequences

- `tapestry graph batch --steps-file steps.json` runs a list of any size the batch takes, on Linux and macOS, with no `jq` and no loop. A program can pipe the list: `… | tapestry graph batch --steps-file -`.
- Any long value is given the same way: a description, a `fields` JSON, a schema.
- Every command line that runs today sends what it sends today. An older CLI given the new form gets the instance's unknown-input refusal, by name.
- A read with a long value from a file fails with exit 3 and a message that names the cause.
- The external CLI now reads standard input, and only when a file form names `-`.
- `test/external-cli.test.js` gains cases and changes where it pins the help's lines and the tables (SK3, SK4 and whatever pins an operation's help or the operations page). K10 passes with no edit.
- **Firmware reinstall required?** No.

## Implementation notes

- `clients/cli/src/flags.js`: add `resolveValues`; export it.
- `clients/cli/src/main.js`: `main`'s default `io` gains `stdin`; `run` passes it down; `operation()` calls `resolveValues` (Decision 11), throws `Usage` on `{ usage }`, and writes `notes` to stderr.
- `clients/cli/src/commands.js`: `FILE_FORM`. `clients/cli/src/operations.js`: `helpFor` and `operationsPage` print the line from it; nothing else there changes.
- `clients/cli/src/instance.js`: the 414 and 431 message (Decision 13).
- `src/operations/cli.js`: the copy of `resolveValues`, the call in `run()`, the help line in `helpFor`, the header comment.
- `src/operations/declaration.js`: one comment line beside `INPUT_NAME_RE` (Decision 16). No code there changes.
- `clients/cli/README.md`, `clients/cli/skill/SKILL.md`, and the "Amended by" lines.
- Test files are the Tester's: the plan names them.

## Not decided here

- **A file body from the external CLI.** `lifecycle upload-backup` can't be called from it. When it can, standard input is already kept for the file (Decision 8).
- **A read's long inputs.** A read that needs one is a case for the instance: a body on a read, or a write-shaped route.
- **`graph batch`'s description** naming the file form, once the CLIs in use all read it.
- **A file for one value inside JSON,** such as one step's `fields`.

## Amendment 1 (2026-12-10, at Implementation): the key file comes from the identity

Decision 11 gives `guarded` as the home and the run's key file, and says nothing of where the key file comes from. `clients/cli/src/identity.js` now puts `keyFile` on the identity it resolves: the file the key was read from (`--key-file`, `TAPESTRY_KEY_FILE`, `config.json`'s `keyFile`, a profile's `keyFile`, or `<home>/key`), or null for a key from the environment or a signer. No output names it. The implementation notes didn't list `identity.js`.

## Amendment 2 (2026-12-10, at Implementation): a hard link to the CLI's own files counts too

Decision 3 compares the real path, links followed, with the home and the key file. A hard link has a real path of its own, so a hard link to the key in the working folder would pass. The check also compares the opened file's device and inode with the key file's and with each file under the home. Where `fs.realpathSync` can't resolve a path that opened (Linux's `/proc/self/fd/N` for a pipe), the device and inode check is the one that runs. FV15 holds a hard link.

## Amendment 3 (2026-12-10, at Implementation): the 414 and 431 message is in `send`

Decision 13 places the message in `request` in `clients/cli/src/instance.js`. The function there is `send`, which every call goes through. The message is thrown there, for a GET only, before the answer is read as JSON.

## Amendment 4 (2026-12-10, at Implementation): `resolveValues` also takes `operation`

Decision 11's signature has no way to name the operation, which Decision 9's note and Decision 12's file-body message both name. `resolveValues` takes `operation`, the words `<group> <operation>`, beside the other options. Both commands export it, and the command inside the instance exports its copy of the help line as `FILE_FORM_LINE`, as the external CLI's `operations.js` does, so K13 compares the two.

## Amendment 5 (2026-12-10, at Implementation): K13, not K11, and HM23 admits `graph batch`

- The test plan names the new case in `test/external-cli.test.js` K11, a number that suite already gives the dots case. It is K13 there.
- Decision 15 has the skill name `graph batch` under "Find and call an operation". `test/operations/help-matches-answers.test.js` HM23 held that outside story 92's two sections the skill names only `import nostr`, `export nostr` and `graph declare-shared`. HM23 now admits `graph batch` beside them, and SK5 holds the name and its input `steps` to the catalog.
- The new suite also has FV21, for the plan's edge cases.

## Amendment 6 (2026-12-10, at review round 1): every key file, and standard input that is a file

- **Every key file the CLI is given is guarded,** whether this run signs with it or not: `--key-file`'s, `TAPESTRY_KEY_FILE`'s, `config.json`'s `keyFile`, each profile's `keyFile`, and `<home>/key`. `keyFilesOf` in `clients/cli/src/identity.js` lists them, reading `config.json` once more, and `guarded` is now `{ home, keyFiles }`. `TAPESTRY_SECRET_KEY` and a signer name no file. Amendment 1's `keyFile` on the identity is gone, since the list holds it. A run that signed with `TAPESTRY_SECRET_KEY` sent `config.json`'s key file, or another profile's, when that file lay outside the home.
- **Standard input that is a regular file is checked as a path is,** by device and inode, before a byte of it is read. `tapestry graph batch --steps-file - < "$FILE"` is the same mistake as `--steps-file "$FILE"`, and it sent the key file. A pipe or a socket has nothing to compare and is read as before. The message is Decision 12's, with `standard input` as the path: `--<input>-file -: standard input is in this CLI's home or is its key file, and the CLI sends neither.`

## Amendment 7 (2026-12-10, at review round 1): the path as typed, and linked folders in the home

A home whose `keys` folder is a link to a folder elsewhere held a profile's key that both checks missed: its real path lay outside the home, and the walk of the home's files didn't follow the link. Two checks are added:

- The path as typed, made absolute with `path.resolve` and no link followed, is refused when it is the home or under it, the home taken as given and as it resolves. So `<home>/keys/<name>` is refused even when the linked folder can't be listed.
- The walk of the home's files follows a linked folder, and walks each folder once by its real path, so a link that loops ends. So the same file named by its path outside the home is found by its device and inode.

## Amendment 8 (2026-12-10, at review round 1): the paths that name standard input

`/dev/stdin`, `/dev/fd/0` and `/proc/self/fd/0`, after `path.resolve`, read standard input as `-` does, so Decisions 6 and 8 hold for them: standard input is read once, never from a terminal, and kept for a file body. Before, they opened as files, so `--text-file - --tags-file /dev/stdin` read it twice, and inside the instance `--note-file /dev/stdin` took the file body's bytes as the note. Decision 12's terminal and file-body messages give the path as typed in place of `-`, which reads the same for `-`. The file-body check now runs before `opts.stdin` is touched, as Decision 11's order already put it.

## Amendment 9 (2026-12-10, at review round 1): a body too large

When the instance, or a proxy in front of it, answers 413, `send` throws a `Failed` (exit 3): `<origin> answered <the call> with HTTP 413: the instance, or a proxy in front of it, refused the request's body (<n> bytes) as too large.` Before, a long `--steps-file` against a proxy with a 1 MB limit was told the answer wasn't JSON and asked whether the address was a Tapestry instance. The 414 and 431 message stays a read's alone: a write answered 414 or 431 keeps the older words.

## Amendment 10 (2026-12-11, at review round 2): the key files are listed when a file is checked

Amendment 6 had `main` list the key files before it called `resolveValues`, so every operation call ran `keyFilesOf` and read `config.json`, with a file form or without one. A call that took its instance from `--instance` or `TAPESTRY_INSTANCE` and its key from the environment or a signer read `config.json` for nothing. `guarded.keyFiles` is now a getter, and `resolveValues` asks for it the first time a file or a redirected standard input is about to be checked, and keeps the list for the rest of the call. A call with no file form, and a usage error found before a read, never ask for it. FV29 holds this beside a `config.json` that isn't JSON.

## Amendment 11 (2026-12-11, at review round 2): the home is walked once a call, and what the walk covers

Amendment 7's walk ran once for each file value and held every path before it compared one. It now runs at most once a call, the first time a file needs it, and keeps only a set of device and inode pairs, which every later value in the call is compared with. Folders are told apart by device and inode too, so a link that loops still ends.

What the walk covers is unchanged and is stated here: it follows every link in the home, to a folder or to a file. So a file outside the home is the CLI's own, by any of its names, when a link in the home names it or names a folder above it. The cost grows with what the home and its links hold: a home that links to a folder of many thousands of files takes a fraction of a second for the call, once, and a home that holds only the CLI's own files takes a few milliseconds.

## Amendment 12 (2026-12-11, at review round 2): standard input under another name

Amendment 8's three names were matched as typed, after `path.resolve`. A link to `/dev/stdin`, or a FIFO that is also standard input named by its path, opened as a file, so `--text-file - --tags-file in` read standard input twice and, inside the instance, `--note-file in` took the file body's bytes as the note. Two checks are added:

- Before the checks of Decision 11, a path whose real path is one of the three names reads standard input as `-` does, so the once, terminal and file-body rules apply to it with their own messages. On macOS a link to `/dev/stdin` resolves to `/dev/fd/0` and is caught here.
- When a file is opened, if it is no regular file and has the device and inode of descriptor 0, it is standard input under a name no check knew. Before a byte is read the same rules are applied to it: a second reader of standard input in the call gives the once message, an operation whose body is a file gives the file-body message, and a terminal gives the terminal message. With none of those, it is read as a file, which reads standard input once. On Linux a link to `/dev/stdin` is caught here, since its real path is the pipe's.

A regular file that is also on standard input, named by its own path, is read as a file: a fresh open has its own offset, so it takes nothing from standard input. FV31 and K13 hold both checks.

## Amendment 13 (2026-12-11, at review round 2): the home told by device and inode

Amendment 7 compared the path as typed with the home as strings, the home taken as given and as it resolves. On macOS's file system, which ignores letter case, `<HOME>/keys/other` with the home's folder in capitals, `keys` a link to a folder that can't be listed, was sent; so was `<link to the home>/keys/other`. Now each folder above the path as typed, and above its real path, is compared with the home by device and inode, links followed. The home named in other capitals, through a link to it, or through a link it was given as, is the same folder. FV23 and FV32 hold this.

## Amendment 14 (2026-12-11, after review round 2): a link to standard input on Linux

Amendment 12 said its second check caught a link to `/dev/stdin` on Linux. It doesn't when standard input is a socket, as it is for a child Node spawns: opening `/dev/stdin`, which goes through `/proc/self/fd/0`, fails with ENXIO, and the link's real path is `socket:[n]`, which is no name for standard input. CI on Linux failed FV31 there. A path now also reads standard input as `-` does, before the checks of Decision 11 and before anything is opened, when:

- one of the three names, or `/proc/<this process>/fd/0`, is the path or any hop of a link from it, each hop read with `readlink` and taken both as written and under its folder's real path;
- a hop reads `socket:[n]` or `pipe:[n]` with descriptor 0's inode; or
- the path, links followed, is no regular file and no folder and has descriptor 0's device and inode, which `stat` gives for a socket or a pipe without opening it.

Amendment 12's real-path match and its check at open both stay, and a regular file on standard input, named by its own path, is still read as a file. FV31 adds a link to the link and a link to `/dev/fd/0`, and holds every row on Linux and macOS.
