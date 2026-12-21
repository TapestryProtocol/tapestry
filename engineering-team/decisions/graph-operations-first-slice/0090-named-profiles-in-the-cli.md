# ADR 0090: Named profiles in the external CLI

**Status:** Proposed
**Date:** 2026-12-10
**Story:** `engineering-team/stories/graph-operations-first-slice/90-named-profiles-in-the-cli.md`
**Amends:** ADR graph-operations-foundation/0006 Decision 3 ("One agent per home is the rule"). One agent per home still works as it does today. It stops being the only way.
**Amended by:** test-suite-hermeticity ADR 0006 (2026-12-21): every CLI write of `config.json` takes a lock, `<home>/config.json.lock`, so a `key new --profile` run no longer reads its entry back and waits 100 ms, and `tapestry use` keeps what other runs wrote. That ADR replaces the Consequences bullet on writing `config.json` with no lock, and decides "A lock on `config.json`" under Not decided here.
**Builds on:** ADR graph-operations-foundation/0006 (Decisions 3, 4 and 5: the CLI's identity, instance and sign-in), ADR graph-operations-first-slice/0070 (Decision 3: local trust as a setting), ADR graph-operations-foundation/0004 (Decision 5: a change entry names who wrote it)

## Context

1. **One agent per home.** ADR foundation/0006 Decision 3 gives the CLI a home, `TAPESTRY_HOME`, with `config.json`, `sessions.json` and a key the CLI may have made. Agents that share a machine user each set their own home. The header of `clients/cli/src/identity.js`, the README and the skill say the same.
2. **Who shares a machine user.** A person, Claude Code and another agent often run the CLI as one OS user. Each home has its own default instance and its own `config.json`, so `tapestry use <url>` is run once per home, and whatever starts each caller must know a folder path.
3. **Where the key comes from today.** `resolveIdentity` takes the first of:
   1. `--key-file <path>`
   2. `TAPESTRY_KEY_FILE`
   3. `TAPESTRY_SECRET_KEY`
   4. `TAPESTRY_SIGNER`, with `TAPESTRY_PUBKEY`
   5. `config.json`'s `keyFile`, or its `signer` with `pubkey`
   6. `<home>/key`

   With none, a command that needs the key exits 2 with the no-key help.
4. **Sign-ins already fit.** `sessions.json` is `{ version: 1, sessions: { "<origin>": { "<pubkey hex>": { cookie, expires, signedInAt } } } }`. A run finds its sign-in by its own pubkey, and `test/external-cli.test.js` I7 holds that two keys in one home each sign in once and never share. Nothing in that file needs to change.
5. **What a write records.** `recordChange` in `src/operations/changes.js` writes `byRole` and `byPubkey` from the caller. `callerOf` in `src/operations/http.js` answers `{ role: 'local', pubkey: null }` for a request the central check stamped as local, before it reads the session. So a signed-in admin's write names its pubkey, and a local caller's write names none.
6. **When a caller is local.** A loopback peer with no `X-Forwarded-For` or `X-Real-IP` is local unless the server runs with `TAPESTRY_LOCAL_TRUST=off` (ADR 0070 Decision 3). From the host into a Docker container the peer isn't loopback, so the sign-in decides there. An instance run from a checkout with local trust on answers the CLI as `local` even though the CLI signed in first (ADR 0070, "Where the code and the design may differ").
7. **The CLI reaches a local instance already.** `originOf` in `clients/cli/src/instance.js` allows plain `http` for `localhost`, `127.0.0.1`, `[::1]` and `*.localhost`. Story 70's suite signs in to a loopback server with local trust off and no proxy.
8. **What starts a caller.** Claude Code reads `env` from a project's `.claude/settings.json`. A launcher script exports variables. A person types a flag or exports a variable in a shell. All three set a variable. A flag suits the person, who types the command.

## Options considered

### For several identities under one OS user

- **Leave it: one home per agent.** It works today and stays. Each caller needs a folder path, each home needs its own `tapestry use`, and nothing in the CLI's answers says which identity a run used beyond its npub.
- **A folder per profile inside the home** (`<home>/profiles/<name>/` with its own key, `config.json` and `sessions.json`). It is the first option with a shorter path. It splits `sessions.json`, which already keeps identities apart, and copies the default instance into each folder.
- **A name that is only a file name** (`TAPESTRY_PROFILE=x` means `<home>/keys/x`, with nothing in `config.json`). No config to write, but a profile could never be a signer, and a typo in the name would look like a missing key.
- **Named profiles in `config.json`, each naming a key file or a signer with its pubkey.** One home, one default instance, one `sessions.json`. A profile takes every form the top-level `keyFile` and `signer` take today. Chosen.

### For a profile set together with an explicit key source

A profile is picked, and `--key-file`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY` or `TAPESTRY_SIGNER` is set too.

- **The explicit source wins,** as the first four sources win over `config.json` today. Claude Code's settings name the profile `claude`, the shell it was started from still exports the person's `TAPESTRY_KEY_FILE`, and every write the agent makes is signed in as the person. Nothing says so.
- **The profile wins.** A person who types `--key-file other.key` in a shell that exports `TAPESTRY_PROFILE` signs in as the profile. Nothing says so.
- **Refuse.** A Usage error that names both, before anything is signed or sent. Chosen. Either winner signs in as an identity one of the two settings didn't ask for, and the point of a profile is that a write names the right key. The cost is one more thing to unset, and the message says which.

### For `--profile` as a global flag

- **The variable only.** One way to pick. A person who wants one call as another profile types `TAPESTRY_PROFILE=x tapestry …`, which works in a shell. But `key new` needs the name too, and a second spelling there (`tapestry key new --profile x`) with none elsewhere would be odd.
- **The variable and a global flag.** `--profile <name>` sits beside `--instance` and `--key-file`, before the command words, and wins over the variable as `--instance` wins over `TAPESTRY_INSTANCE`. Chosen. The instance and the key each have a flag and a variable; the profile follows them. Global flags never meet an operation's inputs (ADR foundation/0006 Decision 2), so an operation may still declare an input named `profile`.

### For saying the profile on an operation call

- **A line on stderr for every call.** Every run would say who it is. An agent reads stderr when a call goes wrong (the skill's exit table), and a line on every success teaches it to skip stderr.
- **Nothing on a successful call.** `whoami` and `key show` say the profile and pubkey when asked, and a write's own answer already names who made it: `data.change.by` holds the role and pubkey. Chosen.

### For `local` on `whoami`

- **Leave it.** The skill tells an agent what `local` means. A person who reads only the JSON sees a role and no hint that their writes name no pubkey.
- **Exit 1.** `local` may do everything, so a refusal would be wrong, and story 70's LX2 pins exit 0.
- **One line on stderr, exit 0.** Chosen, on `whoami` and `login`, the two commands whose job is to say who the caller is.

## Decision

### Decision 1. Profiles live in `config.json`

```json
{
  "instance": "http://localhost:7778",
  "profiles": {
    "me":     { "keyFile": "keys/me" },
    "claude": { "keyFile": "keys/claude" },
    "bunker": { "signer": "nak event --sec bunker://…", "pubkey": "npub1…" }
  }
}
```

- **An entry** holds exactly one of `keyFile`, or `signer` with `pubkey`. Both, neither, a `signer` with no `pubkey`, a value that isn't a string, an entry that isn't an object, or a `profiles` that isn't an object is a Usage error that names the profile and the fault. The CLI does not choose between two sources in one entry. Other keys in an entry are ignored, as unknown keys in `config.json` are today.
- **A relative `keyFile`** resolves against the home, as the top-level `keyFile` does. So a home moves or copies whole.
- **A key file** is read by `readKeyFile`, with its check: a file other users can read is refused, naming `chmod 600`.
- **A signer** is run as `TAPESTRY_SIGNER` is (Decision 3 of foundation/0006): through `/bin/sh -c`, only when a sign-in is needed, with the returned event checked. Its pubkey is the entry's. `TAPESTRY_PUBKEY` is not read for a profile.
- **Lookup** is by own key (`Object.prototype.hasOwnProperty`), so `constructor` or `toString` names a profile only when `config.json` holds one.
- The top-level `instance`, `keyFile`, `signer` and `pubkey` keep their meaning. There is no default profile and no instance per profile.

### Decision 2. A name

`^[a-z0-9][a-z0-9_-]{0,31}$`: 1 to 32 characters, lower-case letters, digits, `_` and `-`, starting with a letter or a digit.

- **It becomes a file name** (`<home>/keys/<name>`), so it holds no `/`, no `\`, no `.` and no space, and can't be `..` or a hidden file.
- **Lower case only.** Some file systems fold case, so `Claude` and `claude` would be two profiles with one key file.
- **No leading `-` or `_`.** A leading `-` reads as a flag, and `__proto__` is not a name.
- The rule is checked wherever a name is given: the flag, the variable, `key new`. A name in `config.json` that breaks it can never be picked; `key list` shows it with a problem.

### Decision 3. Picking a profile, and where it sits among the key's sources

A run's profile is `--profile <name>`, else a non-empty `TAPESTRY_PROFILE`, else none. The flag wins over the variable. An empty `TAPESTRY_PROFILE` is unset, so `TAPESTRY_PROFILE= tapestry …` runs one call with none.

With a profile picked, the six sources are not walked. The identity is the profile's, or the run is an error:

| A profile is picked, and | The run |
|---|---|
| any of sources 1 to 4 is set (`--key-file`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, `TAPESTRY_SIGNER`) | Usage error, exit 2 (Decision 4) |
| `config.json` holds no profile of that name | Usage error, exit 2 (Decision 5) |
| the entry is malformed, or its key file is missing, readable by others or not a key | Usage error, exit 2, as for any key file |
| none of these three | signs in as the profile |

Sources 5 and 6, the top-level `keyFile` or `signer` and `<home>/key`, are never read when a profile is picked. They are the home's default identity, which is another identity.

With no profile picked, sources 1 to 6 are walked in the order they have now and `profiles` is not read. So the list at the top of `identity.js` becomes:

```
A profile, when one is picked (--profile, then TAPESTRY_PROFILE): config.json's profiles.<name>, and nothing else.
  With one picked, sources 1 to 4 set too is an error, and 5 and 6 are not read.
Otherwise the first of:
  1. --key-file <path>
  2. TAPESTRY_KEY_FILE
  3. TAPESTRY_SECRET_KEY
  4. TAPESTRY_SIGNER, with TAPESTRY_PUBKEY
  5. config.json's keyFile, or its signer with pubkey
  6. <home>/key
```

`TAPESTRY_PUBKEY` alone is no key source today (it is read only with `TAPESTRY_SIGNER`), so it is no conflict. It is not used for a profile.

`tapestry use`, `tapestry --version` and `tapestry key list` need no key and read no profile. A bad `TAPESTRY_PROFILE` does not stop them.

### Decision 4. A profile with an explicit key source is refused

The check runs before any key is read. The message names every side that is set, for example:

`Profile 'claude' (TAPESTRY_PROFILE) and TAPESTRY_KEY_FILE are both set, and they may name different keys. Unset one: a profile is the only key source when one is picked.`

Exit 2. No key file is read, no signer runs, nothing is sent, and no file in the home is written. It holds for every command that resolves the identity: an operation, the listings, `whoami`, `login`, `logout` and `key show`.

To run one call with an explicit key from a session whose environment names a profile: `TAPESTRY_PROFILE= tapestry --key-file <path> …`.

### Decision 5. A profile that doesn't exist

`No profile 'x' in <home>/config.json. Profiles there: claude, me.` Or, with none: `No profile 'x' in <home>/config.json, which has no profiles. Make it with: tapestry key new --profile x`.

It is a Usage error and never the Setup kind. `tapestry help` shows the setup page only for a Setup error, so with an unknown profile it exits 2 with the message. A caller whose settings name a profile that isn't there is misconfigured, and the setup page would hide that.

### Decision 6. What the CLI says

- **`whoami`, `login`, `logout`:** `{ instance, npub, pubkey, source, profile, role }` (`signedOut` for `logout`). **`key show`:** `{ source, npub, pubkey, profile }`. `profile` is the name, or `null` with none picked.
- **`source`** for a profile is `key file <absolute path> (profile <name>)` or `signer (profile <name>)`. With no profile it is today's text.
- **The operations page** (`tapestry`, `tapestry help`) starts `Tapestry operations on <origin>, for <npub> (<role>, profile <name>): …`. With no profile the line is today's.
- **An operation call** prints the instance's JSON alone on stdout, and nothing about the profile on stderr when it succeeds. Messages that already name the npub (a refused sign-in, a key that is neither owner nor admin) are unchanged; the npub is the identity.
- **`"profile": null` with none picked** is the one change to those four commands' stdout for a home with no profiles. The field is always there, so a script reads one shape.

### Decision 7. `tapestry key new` for a profile

With a profile picked, `key new`:

1. checks the name (Decision 2);
2. refuses if `config.json` holds a profile of that name: `Profile 'x' is already in <home>/config.json, and key new never replaces a profile.`;
3. makes `<home>/keys` with mode 0700 if it isn't there, and writes the new `nsec` to `<home>/keys/<name>` with mode 0600 and flag `wx`. A file already there is refused, as `<home>/key` is today, since someone's key could be in it;
4. writes `profiles.<name> = { "keyFile": "keys/<name>" }` into `config.json`, keeping every other key and every other profile (`writeConfig` merges the top level only, so the caller passes the whole `profiles` object; since test-suite-hermeticity ADR 0006, one `updateConfig` call writes it under the lock, adding the entry to the `profiles` read there);
5. prints `{ file, npub, pubkey, profile }`.

The profile comes from `--profile` before the command, from `--profile` after `key new` (where a person will type it), or from `TAPESTRY_PROFILE`. Two flags that differ are a Usage error. `--file` with a profile is a Usage error: a profile's key made by the CLI has one place. An agent whose environment names a profile that already exists and that runs `tapestry key new` is refused at step 2, so it can't mint a stray key.

Sources 1 to 4 are not checked here, since `key new` reads no key.

With no profile, `key new` and `key new --file <path>` do what they do today, with the same output.

A profile for a key file or a signer the person already has is written into `config.json` by hand. The README shows the shape. A command for it is left out: two `key new --profile` commands meet the bar of two profiles with no hand-editing, and every further command is one more thing to hold the skill to.

### Decision 8. `tapestry key list`

`{ home, profiles: [{ name, source, npub, pubkey, problem }] }`, sorted by name. It reads each key file to derive its pubkey, with the usual check, and reports a fault in `problem` with `npub` and `pubkey` null. It runs no signer, contacts no instance and prints no secret.

It is worth its one command. Whoever writes a project's `.claude/settings.json` needs the names. Whoever asks the instance's owner for admin rights needs each npub. And since a profile exists to tie a name to a pubkey, the CLI should be able to show the tie. It sits under `key`, a first word the CLI already keeps, so no new word is reserved.

### Decision 9. `whoami` and `login` say what `local` means

When the list answers `caller.role` `local`, both print their JSON as today, exit 0, and write to stderr:

`<origin> answered as local: it trusts this machine's loopback without a sign-in, so it can't tell who is calling, and a write made now names no pubkey. To have writes name <npub>, run the instance with TAPESTRY_LOCAL_TRUST=off, or reach it at its public address.`

The line is the same with and without a profile. `clients/cli/src/commands.js` gains a small table of the instance's settings the CLI names in its messages and never reads, holding `TAPESTRY_LOCAL_TRUST`. The message is built from it, and the skill's test (SK3) allows the skill to name what that table holds.

### Decision 10. Signing in to a local instance is a test and docs, with no server code

Nothing in the server changes. What the story adds:

- **A test** (the test plan's NP15 and NP16): two profiles in one home, each made by `key new --profile`, each an admin on one helper instance reached at `http://localhost:<port>`, with `forwarded: false` and `TAPESTRY_LOCAL_TRUST=off`. The helper serves the real catalog over the graph fake, as `test/operations/graph/agent-through-cli.test.js` does, so `graph add-relationship` records its change entry through the real `recordChange` and `graph history` reads it back. No fixture operation and no change to the helper are needed.
- **Docs.** The README and the skill say that a local instance is reached at `http://localhost:<port>`; that a run from a checkout must have local trust off for writes to name the caller; that a container reached from the host is judged by the sign-in already; and that `http://localhost` and `http://127.0.0.1` are two origins, each with its own sign-ins.

### Decision 11. The older ADR, the comments and the tables

- ADR graph-operations-foundation/0006 is not a protected file. It gains one line under its Status, as other amended ADRs here have: `**Amended by:** graph-operations-first-slice ADR 0090 (2026-12-10): Decision 3's "one agent per home" is no longer the only way. A home may hold named profiles, each with its own key, picked by --profile or TAPESTRY_PROFILE. With none picked, Decision 3 holds as written.` Its text is otherwise kept.
- The header of `identity.js` takes the list of Decision 3 above, and its last sentence says that agents sharing a machine user may each set a home or each pick a profile. The header of `sessions.js` is still true as written.
- `commands.js`: `GLOBAL_FLAGS` gains `--profile`; `ENV` gains `TAPESTRY_PROFILE`; `COMMANDS` gains `key list`, and `key new`'s flags gain `--profile`. `parseGlobal`'s "needs a value" message says `<name>` for `--profile`. The help's "Before the command" line and the setup page name the flag.

### Decision 12. Profiles stay in the CLI

A profile's name is never sent. The instance sees a pubkey sign in, as it does today, and a change entry names that pubkey. Nothing about profiles is written to the graph, and no file under `src/` or `bin/` learns the word.

## The case against

Profiles give attribution and no isolation:

- Every process of one OS user can read `<home>/keys/*`, `config.json` and `sessions.json`. Mode 0600 keeps other users out and no one else.
- Any such process can set `TAPESTRY_PROFILE` to any name, or read a key file and sign in with it as an explicit source.
- So an agent that means to act as the person can. A profile records which identity a well-behaved caller used. It is no proof of which process made a call.

One home per agent is no better on this count. The homes belong to the same OS user, and each can read the other's. Real isolation is separate OS users (or a signer that asks its person before each sign-in, which the signer source already allows). The README and the skill say this in plain words, so no one takes a profile for a wall.

What profiles do buy: one place for the default instance, a name in place of a folder path, an error where a wrong name or a stray variable would have picked another key, and answers that say which identity a run used.

## Consequences

- A person runs `tapestry key new --profile me` and `tapestry key new --profile claude`, gives both npubs to the instance's owner, and sets `"env": { "TAPESTRY_PROFILE": "claude" }` in the project's `.claude/settings.json`. Each caller's writes then name its own pubkey, on any instance where the sign-in decides.
- A home with no `profiles` and no `TAPESTRY_PROFILE` behaves as before, but for four output changes: `"profile": null` in the JSON of `whoami`, `login`, `logout` and `key show`; the `local` line on stderr (Decision 10); the help and setup pages' new lines, among them `--profile <name>` in the flag line (Decision 11); and the usage texts of `tapestry key` and `tapestry key new`, which now name `--profile` and `key list`.
- A session whose environment names a profile can no longer be handed a key by `--key-file` or a variable without clearing the profile. That is the refusal working.
- A typo in `TAPESTRY_PROFILE` stops every call with a message that lists the right names.
- Two profiles that name one key share one sign-in, since sign-ins are kept by pubkey.
- *Replaced by test-suite-hermeticity ADR 0006 (2026-12-21):* `config.json` was read, merged and written with no lock, and a `key new --profile` run read its entry back, waited 100 ms, read it again and merged it in again up to five times. That counted on every other run writing within 100 ms, and NP11b failed on CI when one didn't (ledger row `2026-12-21-np11b-profile-dropped-under-load`). Now every CLI write of `config.json` (`key new --profile` and `tapestry use`) takes `<home>/config.json.lock`, so a run that exits 0 has its profile in `config.json` when it ends and no later CLI run drops it. A run that can't take the lock within 10 s exits 3, prints no npub, and removes the key file it made. A writer that isn't the CLI, such as a person's editor, can still drop an entry; the profile's key file then stays, and a second `key new --profile` for that name is refused, naming the file. The person adds the entry by hand or removes the file.
- `test/external-cli.test.js` changes where it pins the tables: SK3 (the skill may name the instance's settings the new table holds) and whatever pins the "Before the command" line. Every other case there runs with no profile and must pass unchanged, which is the broad check of AC5.

## Not decided here

- **A signed-in session winning over the loopback rule.** Today an instance with local trust on answers a loopback caller as `local` even when it sends a signed-in session, so its writes name no pubkey. The server could judge such a request by its session. The gain: a checkout instance left at the default would name the signed-in caller. The cost: it changes the rule in every container, where a loopback caller that sends a cookie would lose what `local` may do and an admin may not, and a caller with no session stays local, so it closes nothing. ADR 0070 turned this option down once for its own purpose. It is a separate choice for the owner, and this story changes no server code either way.
- **A default profile, an instance per profile, and commands to add, rename or remove a profile.** Each is a small addition to Decision 1 if wanted later.
- **A lock on `config.json`.** Decided by test-suite-hermeticity ADR 0006 (2026-12-21): every CLI write of `config.json` takes one.
- **Profiles for an MCP server made from the same list** (design D14). It would read the same `config.json`.
