# The external CLI: `tapestry` on your own machine

`tapestry` signs in to a Tapestry instance with your own nostr key, made an admin there by the instance's owner. It reads the instance's own list of operations (`GET /api/tapestry/operations`) and calls them by group and name. It defines no operations, so it works with whatever operations each instance has, the day they land.

- **Design:** ADR [`graph-operations-foundation/0006`](../../engineering-team/decisions/graph-operations-foundation/0006-external-cli-made-from-the-operations-list.md).
- **Story:** [`graph-operations-foundation` #6](../../engineering-team/stories/graph-operations-foundation/6-external-cli-and-agent-skill.md).
- **The design doc's D14:** a thin client, made from the instance's declarations.

## Install, from a checkout of this repo

The repo is at `https://github.com/TapestryProtocol/tapestry`. Node 20 or later.

```
which -a tapestry
cd clients/cli
npm ci --omit=dev
npm link
tapestry --version
```

- **`which -a tapestry` first.** If another `tapestry` is already on your PATH (an older Tapestry CLI, say), decide whether to remove it, with the npm that installed it, before `npm link`.
- **`npm ci` installs only this folder's two dependencies,** nostr-tools and ajv, and none of the server's.
- **`npm link`** puts `tapestry` on the PATH of the npm's node you run it with.

## Use

```
tapestry key new                     # a key of your own, if you have none; give its npub to the owner
tapestry use https://tapestry.example.com
tapestry whoami                      # owner, admin or neither
tapestry lifecycle status
tapestry                             # every operation you may call here
tapestry <group> <operation> --help
tapestry <group> <operation> --name value
tapestry <group> <operation> --name-file <path>   # the value from a file; --name-file - for standard input
tapestry --all-pages <group> <operation> …         # an operation that takes a cursor: every page in one answer
tapestry --file-body <path> <group> <operation> …  # an operation whose body is a file (--file-body - for stdin)
tapestry --output <path> <group> <operation> …     # an operation that answers with a file (--overwrite to replace)
```

The key can also come from `--key-file <path>` or `TAPESTRY_KEY_FILE`, from `TAPESTRY_SECRET_KEY`, or from a signer command of your own (`TAPESTRY_SIGNER` with `TAPESTRY_PUBKEY`), which gets the unsigned sign-in event on stdin and prints the signed one. The key signs only the instance's sign-in challenge, and the CLI never stores, prints or sends it. If a run picks a profile, with `--profile` or `TAPESTRY_PROFILE`, the profile is its only key source, and `tapestry key new` makes `keys/<name>` for it.

- **Exit codes,** as with the internal command: 0 answered, 1 refused, 2 usage, 3 failed. A write whose code is `outcome-unknown` also exits 3, with `outcome unknown` in place of `failed` on stderr: either the instance couldn't confirm that it was saved, or no clear answer arrived after it was sent (a non-JSON page, an undeclared 502, 503 or 504, a time-out, or a lost connection), so the change may have been saved. Read back what it would have changed, for instance with `tapestry graph history`, before you run it again.
- **A concept the owner protects.** A write refused `protected-concept` would have changed a concept the owner protects. Stop, ask the owner for a ruling that names the concepts in the refusal's `concepts`, then run the same command again with `--ruling <key>`. `import nostr` and `export nostr` hold only the items that would change one: each answers outcome `protected`, with its `concepts`, and the rest of the call goes on. The skill (`skill/SKILL.md`) says more.
- **An operation that is the owner's only.** `lifecycle restore`, `migrate`, `seed-firmware`, `upload-backup`, `download-backup` and `firmware-edits`, and `import file`, are the owner's alone: an admin's list leaves them out, and a call is refused 403, `Only the owner can do this.`, with nothing run. Stop, tell the owner what you meant to run and why, and leave it to them.
- **Output:** stdout holds the instance's JSON answer (or, when a write gets no clear answer, the CLI's own `{ "success": false, "code": "outcome-unknown", "error": … }` JSON), with `--all-pages` one document that holds each page's `data`, or, for an operation that answers with a file without `--output`, the file's raw bytes.

## Sending and receiving files

Some operations carry a whole file rather than JSON, marked in the instance's listing (check `tapestry <group> <operation> --help`):

- **Sending a file body.** Put `--file-body <path>` before the command, or `--file-body -` to stream standard input:

```
tapestry --file-body backup.tar lifecycle upload-backup
tapestry --file-body - import file --dryRun < tapestry.json
```

  The CLI streams the file with the operation's declared content type without buffering it in memory, and sends any other inputs in the query string. Missing, empty (0-byte), or over-limit files, terminals on standard input, and files in `TAPESTRY_HOME` or any key file are refused with exit 2 before anything is uploaded.
- **Receiving a file answer.** Put `--output <path>` before the command to save to disk, or pipe stdout (or give `--output -`). Writing a file directly to a terminal is refused with exit 2:

```
tapestry --output backup.tar lifecycle download-backup --backup <id>
tapestry --output backup.tar --overwrite lifecycle download-backup --backup <id>
tapestry lifecycle download-backup --backup <id> > backup.tar
```

  When you redirect stdout, check the exit code: on a refusal (exit 1) the file holds the instance's JSON refusal, as stdout always does. `--output` writes nothing on a refusal.

  With `--output <path>`, the CLI streams into a temporary file (mode `0600`) beside `<path>`, checks the byte count against what the instance declared, and renames it into place only once complete. An answer that declares no length and isn't sent chunked is refused (exit 3) and nothing is saved, since a cut-off copy of it would look whole. An existing target file is never overwritten unless `--overwrite` is given, and a failed or interrupted transfer, or one stopped with Ctrl-C (SIGINT) or SIGTERM, removes the temporary file and leaves `<path>` untouched. On success, stdout prints a JSON summary (`{ "success": true, "file", "bytes", "contentType" }`).
- **Timeouts, redirects and errors.** `TAPESTRY_TIMEOUT` measures silence (no bytes moving) during a transfer, so a large active transfer is not cut off. After the last byte of an upload it also counts the wait for the answer, while the instance checks what it received: for a backup of several GiB that check can take minutes, so raise `TAPESTRY_TIMEOUT` (in seconds) for large uploads. Redirects are never followed (exit 3), wrong content types fail without writing the target (exit 3), and a JSON refusal from the instance prints on stdout with exit 1. When the instance refuses a file body before reading all of it, it sends the refusal and drains up to 8 MiB and 2 seconds of the remaining body before closing so the refusal reaches the CLI cleanly. Past that bound, or if a proxy or network fault drops the connection while the file is being sent, the CLI says the connection closed while the file was being sent and that the instance probably refused it, exits 3, and names the operation's `--help`, which lists its refusals. If an upload times out or the connection drops after the file was sent, before a clear answer arrives, the CLI exits 3 with `outcome-unknown` on stdout and `outcome unknown` on stderr so you read back before sending it again.

## Every page in one call

An operation that takes a `cursor` input answers one page per call, with `data.cursor` for the next page, or null on the last. `--all-pages`, before the command, follows it: the CLI calls the operation again with each cursor, one call a page, in order, and prints one answer, `{ "success": true, "pages": <n>, "data": [ … ] }`, each page's `data` as the instance gave it. The CLI doesn't merge the pages. For an operation whose counts run on from page to page, such as `rules check`, the last element of `data` holds the totals.

```
tapestry --all-pages rules check --scope graph --limit 200
```

- **The bound.** `--max-pages <n>` stops after `<n>` pages, 1000 when it is left out. A cursor still to follow then fails the call, exit 3, with nothing on stdout.
- **A page that is refused or fails** is printed as a single call prints it, with its exit code, and stderr says which page it was and how many were read before it. The pages before it are not printed.
- **A repeated cursor** fails the call, exit 3, with nothing on stdout.
- **Only an operation that pages.** With an operation that takes no `cursor`, or with one of the CLI's own commands, `--all-pages` is a usage error, exit 2. A `--cursor` given with it is where the loop starts.

## A value from a file

Any input's value can come from a file: `--<input>-file <path>` sends the text of that file as the value of `<input>`, and `--<input>-file -` sends the text on standard input. It works for any input the operation declares, on a read or a write. One argument holds 131,072 bytes on Linux, so a long value, such as the steps of `graph batch`, goes in a file:

```
tapestry graph batch --steps-file steps.json
jq -c '.steps' plan.json | tapestry graph batch --steps-file -
```

- **The text.** The file is read as UTF-8, and bytes that aren't UTF-8 are a usage error. A byte order mark at the start is dropped, and so is one line ending at the end (`\n` or `\r\n`). Everything else is kept, blank lines at the end included. An empty file sends the empty text. The text is never read again as a flag or a path, so a value that starts with `--` can come from a file.
- **The size limit.** One value holds at most 16,777,216 bytes. A larger file, or more than that on standard input, is a usage error. A read's inputs travel in its address. When a long value makes the address too long, the instance answers HTTP 414 or 431, and the CLI exits 3 and says so. When a write's body is too large for the instance or a proxy in front of it, the answer is HTTP 413, and the CLI exits 3 and gives the body's size.
- **One input, one way.** `--steps-file a.json --steps-file b.json` sends a list of two texts, in that order. `--steps` with `--steps-file` is a usage error, since the order of their values can't be kept. Two inputs may each be given either way. Standard input is read once, so only one file form may name `-`, and it can't be a terminal.
- **What isn't sent.** A file in the CLI's home (`TAPESTRY_HOME`), or any key file the CLI is given (`--key-file`, `TAPESTRY_KEY_FILE`, `config.json`'s `keyFile` and each profile's), isn't sent, whether or not the run signs with it. Naming one is a usage error, by any link to it or through a linked folder, and so is redirecting one to standard input. A file outside the home that a link in the home points to counts as in the home. A relative path is read from the working folder. A file named `-` is given as `./-`, and `/dev/stdin`, or a link to it, reads standard input as `-` does.
- **Typed values stay text.** A value typed after `--<input>` goes as typed, whatever its first character. Only a flag that ends in `-file`, on an input the operation declares, reads a file. Any other such flag, `--bogus-file` say, is sent as typed, the instance refuses the unknown input, and the CLI says on stderr that no file was read.

The command inside an instance takes the same form, by the same rules.

## What it keeps

`TAPESTRY_HOME`, by default `~/.config/tapestry`, readable only by you, holds:

- `sessions.json`: the sign-ins, per instance and key;
- `config.json`: the default instance, and the profiles, if there are any;
- `key`: the key `tapestry key new` made, if it made one;
- `keys/<name>`: the key of each profile that `tapestry key new --profile <name>` made;
- `config.json.lock`, only while a run writes `config.json`: which run is writing it. Runs started at once take turns, so none drops what another wrote. A lock left by a run that has gone is taken over by the next run that writes.

If several agents share one machine user, give each its own `TAPESTRY_HOME`, or give each a profile in one home.

## Profiles

A person, Claude Code and another agent often run the CLI as one OS user. Each can have a profile in one home, with a key of its own. Make one per caller:

```
tapestry key new --profile me
tapestry key new --profile claude
tapestry key list                    # each profile with its npub, to give to the instance's owner
```

A profile's name is 1 to 32 characters, lower-case letters, digits, `_` and `-`, starting with a letter or a digit. A run picks a profile with `--profile <name>` before the command, or with `TAPESTRY_PROFILE=<name>`. The flag wins over the variable.

Claude Code takes it from the project's `.claude/settings.json`, as `"env": { "TAPESTRY_PROFILE": "claude" }`. A launcher script exports `TAPESTRY_PROFILE=agent` before it starts the agent. A person in a shell types `tapestry --profile me whoami`, or exports the variable.

`whoami`, `login`, `logout` and `key show` name the profile a run used. A profile for a key file or a signer you already have goes into `config.json` by hand:

```json
{
  "instance": "https://tapestry.example.com",
  "profiles": {
    "me":     { "keyFile": "keys/me" },
    "bunker": { "signer": "nak event --sec bunker://…", "pubkey": "npub1…" }
  }
}
```

A relative `keyFile` is read from the home. A signer profile takes its pubkey from its entry and never from `TAPESTRY_PUBKEY`.

With a profile picked, the CLI refuses to run if `--key-file`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY` or `TAPESTRY_SIGNER` is set too: a profile and an explicit key source can't be set together, since they may name two different keys. Unset one. `TAPESTRY_PROFILE= tapestry --key-file <path> …` runs one call with no profile. A name that `config.json` doesn't hold is an error, and the CLI never falls back to another key.

A profile records which key a caller used. A profile doesn't keep its key or its sign-ins from another process running as the same OS user: any such process can read `keys/`, `config.json` and `sessions.json`, and can pick any profile. To keep callers apart, run them as separate OS users.

## Signing in to an instance on this machine

The CLI reaches an instance on this machine at `http://localhost:<port>`. Plain http is allowed for this machine only. Such an instance trusts a call from its own loopback without a sign-in, and answers `whoami` with the role `local`. A write made as `local` names no pubkey, and `whoami` and `login` say so on stderr.

For each profile's writes to name its own key, start an instance run from a checkout with `TAPESTRY_LOCAL_TRUST=off`. The CLI then signs in as the profile. Each change entry names the key that made it. An instance in a container, reached from the host, doesn't see the call come from its own loopback, so the sign-in decides there already.

`http://localhost` and `http://127.0.0.1` are two origins to the CLI, each with its own sign-ins.

## The agent's skill

[`skill/SKILL.md`](skill/SKILL.md) tells an agent how to use the CLI. Link the folder into the agent's skills:

- **Claude Code:** `ln -s "$PWD/skill" ~/.claude/skills/tapestry-operations`
- **OpenClaw:** `ln -s "$PWD/skill" ~/.openclaw/workspace/skills/tapestry-operations`

The skill shows no command line that names a group and an operation but `tapestry lifecycle status`. SK3 in `test/external-cli.test.js` holds it to that, and keeps the skill and the CLI's own tables in `src/commands.js` in step: each command, `GLOBAL_FLAGS` entry, `PAGING` flag, `ENV` variable and exit code there is in the skill, and the skill shows none the tables lack but `--help`, `-h` and `--version`.

## Tests

From the repo root, `node test/external-cli.test.js`. It needs no stack: it starts loopback test instances of its own. CI runs it in the gate.
