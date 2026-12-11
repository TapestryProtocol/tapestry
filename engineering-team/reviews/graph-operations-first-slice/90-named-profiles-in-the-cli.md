# Review: Story 90, named profiles in the external CLI

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-10
**Diff:** `git diff origin/staging...5c9062140` (the story's four commits).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `node test/operations/named-profiles-agent-through-cli.test.js`: 19 passed, 0 failed.
- [x] `node test/external-cli.test.js`: 53 passed. `node test/operations/local-trust-agent-through-cli.test.js`: 4 passed.
- [x] `scripts/harness-lint.sh`: clean, 0 violations.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0090, the Amended-by line on ADR foundation/0006, and the code the change calls: `readConfig`, `writeConfig`, `writePrivate`, `readKeyFile`, `withKey`, `withSigner`, `askSigner`, `parseFlags`, `signIn`, `authed` and `signOut`.
- [x] 80 mutation runs on four copies of the tree in a scratch folder, each file put back after its run. Section Mutations lists them. After the runs each copy's `clients/` equals the worktree's, `git status` in the worktree shows this file alone, and `git diff HEAD -- clients test` is empty.
- [x] Eight probes outside the suites, lettered A to H, each in a home made in the scratch folder. They are named where they are used. `~/.config/tapestry` and `~/.tapestry` were never read or written, and `~/.tapestry/lmdb` does not exist after the runs.
- [x] `git diff origin/staging...HEAD --name-only` lists nothing under `src/`, `bin/`, `firmware/` or `docs/`, and `clients/cli/src/sessions.js` is not in it.

## Spec and ADR adherence

- [x] **AC1, picking.** The flag wins over the variable (I5 killed). An empty variable picks none (I6). The name rule holds at each end (I1 to I4, I39). Lookup is by own key (I18). Probe H gave `config.json` profiles named `__proto__` and `constructor`: `__proto__` is refused by the name rule, `constructor` is used only because the file holds it, and `key new --profile` keeps both entries when it rewrites the file.
- [x] **AC2, a profile's key.** Both, neither, a value that is no string, an entry that is no object and a `profiles` that is no object are each refused (I8, I9, I10, I41, I42). A relative `keyFile` resolves against the home (I11). A signer profile never reads `TAPESTRY_PUBKEY` (I23), and `askSigner` still refuses an event signed by another key. The no-pubkey message has a loose test (finding 9).
- [x] **AC3, an unknown profile.** Never another key (I19), names sorted (I20), no setup page (M14). The rule that it wins over a missing instance has no test (finding 7).
- [x] **AC4, the refusal.** Each of the four explicit sources is checked, and the check runs before `readConfig` and before any key file is opened (I13 to I17, I46, I47, M13).
- [x] **AC5, no profile.** Probe A ran `origin/staging`'s CLI beside this one for 34 runs with no profile picked, in homes whose `config.json` holds `profiles`: each of the six sources with a lower one set beside it, the no-key paths, `use`, `key new`, `key new --file`, an unreachable instance, and the usage errors of `key`, `use`, `help`, `whoami` and the global flags. Exit codes and the home's files and modes were the same in all 34. Stdout and stderr differ only by `"profile": null`, the help page's new lines, and the usage texts of `key` and `key new` (finding 12).
- [x] **AC6.** The fields and their order (M2, M11), the source text (I21, I48), the page's first line with and without a profile (O1, O2).
- [ ] **AC7, `key new --profile`.** It never replaces a profile or a file (I27, I28, I33, I44), and two runs for one name leave one whole profile (probe C). It is not whole when the second step fails or when runs for different names meet (findings 1, 2 and 3).
- [x] **AC8, `key list`.** No signer and no instance (I37, M18 killed, and the code touches only the file system). It can print a secret a person pasted into `keyFile` (finding 4). The row for a key that doesn't decode is missing from NP13 (finding 10).
- [x] **AC9, AC10.** NP15 to NP17 run the real sign-in and the real write path. The line appears for `local` alone, on both commands, with the origin, the npub and the setting (M3, M4, M5, O3, O4, O6, C2).
- [ ] **AC11, the docs.** Accurate where they speak of profiles, and both say a profile is no wall and name separate OS users. The skill's key table is wrong for a run with a profile picked (finding 5).
- [x] **AC12.** No server file changed. `sessions.json` is written by code this diff does not touch, and NP16 reads its shape back.
- [x] **ADR 0090 against the code.** Decisions 1 to 12 match, but for the two notes in findings 3 and 12.
- [x] **Hard rules.** No person's name, task id or private path is in the added lines.

## Findings

### Blocking

None. No path was found that signs in as an identity the caller didn't pick, and no secret the CLI made is printed.

### Non-blocking

**1. Medium. `key new --profile` leaves a key with no profile when `config.json` can't be written, and prints a stack trace.** `clients/cli/src/identity.js:320-328`.
The key file is written first and `writeConfig` runs second, with nothing around it. Probe B: a home at mode 0500 with `keys/` in it. `tapestry key new --profile solo` wrote `keys/solo`, failed in `writePrivate` with `EACCES`, printed `tapestry: Error: EACCES …` with a stack trace, and exited 3. The npub was never printed. A second run is refused because `keys/solo` exists. A full disk or a `config.json` that another process broke between the two steps ends the same way.
Fix: wrap the `writeConfig` call. On failure, remove the key file this run made (it was made with `wx`, so it is this run's own) and throw a `Failed` that names `config.json` and the cause. Test: the home of probe B; exit 3 with no `    at ` line, no file under `keys/`, `config.json` unchanged.

**2. Medium. Two `key new --profile` runs that start together can crash on `mkdir`.** `identity.js:317`.
`fs.existsSync(dir)` then `fs.mkdirSync(dir)` is two steps. Probe C started four runs at once in a new home, 20 times: in 2 of the 20 a run died with `EEXIST: file already exists, mkdir '<home>/keys'`, a stack trace and exit 3.
Fix: `fs.mkdirSync(dir, { recursive: true, mode: 0o700 })`, which accepts a folder that is already there, and keep the `isDirectory` check. Test: hard to race in a suite; a unit call of `newProfileKey` with `fs.existsSync` stubbed to answer false for `keys` once would hold it.

**3. Low. A run whose entry is lost to a second run still exits 0 and prints its npub.** `identity.js:313, 328`; ADR 0090, Consequences.
`profiles` is read at line 313 and written at line 328, with key generation and a file write between. Probe C, four runs with four names: all 20 trials lost entries (17 kept one or two of four, 3 kept three), and `config.json` was valid JSON each time. Six more trials recorded each run: all 24 runs exited 0 and printed `{ file, npub, pubkey, profile }`, and 14 of the 24 profiles were not in `config.json` afterwards. `key show` as one of them answers `No profile`. The ADR accepts the loss and says "can lose one entry". It does not say that the losing run reports success, so a person hands the owner an npub whose profile then fails with "No profile".
Fix, short of a lock: read `profiles` again once the key file exists, right before the write, which shrinks the window to the read and rename inside `writeConfig`. Then read `config.json` back and fail if `profiles.<name>` is not there. Either way, the ADR's sentence should say the losing run exits 0 today.

**4. Low. A secret pasted into `keyFile` is printed.** `identity.js:100, 166, 344`.
`entryOf` takes any non-empty string as a path. Probe D: `"keyFile": "nsec1…"`. `key show` with that profile answers `No key file at <home>/nsec1…` on stderr, and `key list` prints the same text twice on stdout, in `source` and in `problem`. The top-level `keyFile` and `TAPESTRY_KEY_FILE` echo a path the same way today. What is new is `key list`, which AC8 says prints no secret and which a person pastes to an instance's owner.
Fix: in `entryOf`, refuse a `keyFile` that starts with `nsec1` or is 64 hex characters, with a message that doesn't repeat it: `Profile 'x' has a keyFile that looks like a secret key. keyFile is a path to a file that holds the key.` Test: NP5 gains the row, and asserts that neither `key show` nor `key list` prints the value.

**5. Low. The skill's key table is wrong for an agent whose environment names a profile.** `clients/cli/skill/SKILL.md:34-41`.
The table says the CLI takes the key "in any of these ways, the first that is set", and that `tapestry key new` "makes one in `TAPESTRY_HOME/key`". With `TAPESTRY_PROFILE` set, the first three rows are refused, and a bare `tapestry key new` makes `keys/<name>` and a profile, or is refused because the profile exists (`main.js:125`, NP12). An agent that reads the table top to bottom reaches the Profiles section only after it has acted.
Fix: one sentence above the table: "If `TAPESTRY_PROFILE` is set, your key is that profile's and none of these ways applies; see Profiles." And in the `key new` row: "With a profile picked it makes that profile's key instead." The README's line 37 wants the same sentence.

**6. Low. A profile's missing key file is answered with advice that leads to a refusal.** `identity.js:100`, reached from `identity.js:193`.
`readKeyFile` says `Make one with tapestry key new, or point TAPESTRY_KEY_FILE at yours.` Probe E: a profile whose file was removed. A caller that follows the second half sets `TAPESTRY_KEY_FILE` beside its profile and gets the AC4 refusal. A caller that follows the first half runs `tapestry key new`, which is refused because the profile exists.
Fix: catch the missing-file case in `profileIdentity` and say `Profile 'x' names the key file <path>, which isn't there. Put the key back, or fix the profile in <config.json>.` NP14 pins `/No key file at/` for a profile and changes with it.

**7. Low. Decision 5's "even where no instance is set" has no test (M1 survived).** `clients/cli/src/main.js:58`.
The mutant was run by hand: an unknown profile in a home with no instance answers `No instance to talk to` for `whoami`, and `tapestry help` prints the setup page, which is what AC3 forbids. NP6 sets `TAPESTRY_INSTANCE` in every run, so it can't see this.
Test: NP6 again with no instance anywhere: `whoami`, `tapestry` and `tapestry help` exit 2, stderr names the profile, stdout is empty. The same for a profile set beside `TAPESTRY_KEY_FILE`.

**8. Low. `keys` as a file has no test (I43 survived).** `identity.js:318`.
Without the check, a home with a file named `keys` ends in a raw `ENOTDIR` and exit 3.
Test: a home with a file at `keys`; `key new --profile a` exits 2, names `<home>/keys`, and the home is as it was.

**9. Low. Three message checks that any Usage error passes (I12, M10, M15 survived).** `identity.js:169`, `main.js:120-121`; NP5 and NP12.
Each mutant still exits 2 with another message: a signer with no pubkey is answered by `pubkeyFrom`'s "must be a public key" (NP5 asks only for `/pubkey/`), `key new --profile` with no value is answered by the name rule, about the name `true`, and `--profile a --profile b` after `key new` is answered by the name rule, about the name `["a","b"]`. No key is made in any of them, so the fault is the wording.
Tests: NP5's row asserts `/no pubkey/`. NP12 gains `key new --profile` alone (stderr holds `<name>`) and `key new --profile a --profile b` (stderr holds `more than once`).

**10. Low. `key list` takes words after it with no test, and NP13 lacks one of AC8's rows (M16 survived).** `main.js:147`; NP13.
`tapestry key list x` is exit 2 in the code and unpinned. AC8 lists "a key that doesn't decode" among the entries with a problem. NP13 has a loose file, a missing file, a malformed entry and a bad name, and no file that holds text that is no key. NP14 covers that text for `key show` alone.
Tests: `key list x` exits 2; NP13 gains a profile whose file holds `not a key`, with `npub` and `pubkey` null and a problem.

**11. Low. The setup page's profile line has no test (M17 survived).** `main.js:42`; NP8.
NP8 checks that each of today's lines is still on the page in order, so any added or missing new line passes.
Test: NP8 asserts the page holds `tapestry key new --profile <name>` and `TAPESTRY_PROFILE`.

**12. Low. AC5 and the ADR's Consequences name two output changes for a run with no profile; there are four.** Story 90, AC5; ADR 0090, Consequences.
Probe A found, beside `"profile": null` and the stderr line for `local`: the help and setup page (named in Decision 11), and the usage texts of `tapestry key`, `tapestry key <unknown>`, `tapestry key new --help` and three `key new` usage errors, which now name `--profile` and `key list`. Each is right. The story and the ADR should list them so the next reader of "two places only" isn't misled.

**13. Low. Two `--profile` values before the command: the last wins, with no word.** `clients/cli/src/flags.js:52`.
Probe F: `tapestry --profile a --profile b key show` answers `b`. `key new` refuses two values that differ (`main.js:122`), and a shell alias that holds `--profile a` plus a typed `--profile b` is the case AC4's reasoning is about. `--instance` and `--key-file` behave the same way today.
Fix: in `parseGlobal`, a second `--profile` with another value is a usage error. Test: NP2 gains the row.

**14. Low. The docs never state the name rule.** `clients/cli/README.md`, `clients/cli/skill/SKILL.md`.
Whoever writes `.claude/settings.json` learns from an exit 2 that `Claude` or `my.agent` is no name. One sentence in each file would do: 1 to 32 characters, lower-case letters, digits, `_` and `-`, starting with a letter or a digit.

### Left

1. **I7 survived and is left.** `picksProfile` treating an empty `TAPESTRY_PROFILE` as picking changes only which of two errors comes first when a run has neither a key nor an instance. `pickProfile` still answers none, so the identity is the same.
2. **`--profile` after an operation's words.** It is the operation's input, as Decision 3 of ADR foundation/0006 has it. The real catalog refuses it as `unknown-input` (`src/operations/inputs.js:61`) after the run signed in with the default key, and no operation in `src/operations/catalog` declares an input named `profile`. If one ever does, a person who types the flag in the wrong place writes as the default key with no word. Worth a line in the README; no code.
3. **A symlink at `<home>/keys` is followed.** Probe G: `key new --profile` writes the key where the link points, at 0600. A link at `keys/<name>` itself, dangling or not, is refused by `wx`. Whoever can plant the link runs as the same OS user and can read every key already, so this is as the ADR's case against says.
4. **The frozen texts are today's.** `FROZEN_NO_KEY`, `FROZEN_KEY_SHOW`, `FROZEN_KEY_NEW`, `FROZEN_USE` and the lines of `FROZEN_SETUP` were compared with what `origin/staging`'s CLI prints in probe A. They match.
5. **ADR 0090 is `Proposed` and the story `In Progress`,** with every criterion unticked. The Product Owner's sign-off is not in the diff.

## Mutations

Ids: I in `identity.js`, M in `main.js`, F in `flags.js`, C in `commands.js`, O in `operations.js`, all under `clients/cli/src/`. Each is one small change, applied alone to a scratch copy and put back. Each ran against all three suites: `node test/operations/named-profiles-agent-through-cli.test.js`, `node test/external-cli.test.js` and `node test/operations/local-trust-agent-through-cli.test.js`. The last column gives the first test that failed, then the others. NP15 passes its home to NP16 and NP17, so those three often fail together.

80 runs, 72 killed and 8 survived.

| Id | Where | The mutation | Killed by |
|---|---|---|---|
| I1 | `identity.js:37` | the name rule lets 33 characters through | NP3 |
| I2 | `identity.js:37` | a name may start with _ | NP3 |
| I3 | `identity.js:37` | a name may start with an upper-case letter | NP3 (also NP12) |
| I4 | `identity.js:37` | the name rule loses its end anchor | NP3 |
| I5 | `identity.js:136` | pickProfile: the variable wins over the flag | NP2 |
| I6 | `identity.js:138` | pickProfile: an empty variable counts as set | NP2 (also NP7) |
| I7 | `identity.js:142` | picksProfile: an empty variable counts as picking | **SURVIVED** |
| I8 | `identity.js:149` | profilesIn: a profiles that is not an object is let through | NP5 |
| I9 | `identity.js:40` | isObject: an array counts as an object | NP5 |
| I10 | `identity.js:162` | entryOf: keyFile and signer together are let through, keyFile wins | NP5 (also NP13, NP19) |
| I11 | `identity.js:166` | entryOf: a relative keyFile resolves against the working folder | NP1 (also NP2, NP3, NP5, NP10, NP11, NP13, NP14, NP15, NP16, NP17) |
| I12 | `identity.js:169` | entryOf: the signer-with-no-pubkey check is dropped | **SURVIVED** |
| I13 | `identity.js:183` | profileIdentity: the refusal of an explicit source is dropped, the profile wins | NP7 (also NP19) |
| I14 | `identity.js:178` | the conflict list forgets --key-file | NP7 (also NP19) |
| I15 | `identity.js:181` | the conflict list forgets TAPESTRY_SIGNER | NP7 (also NP19) |
| I16 | `identity.js:180` | the conflict list forgets TAPESTRY_SECRET_KEY | NP7 (also NP19) |
| I17 | `identity.js:179` | the conflict list forgets TAPESTRY_KEY_FILE | NP7 (also NP19) |
| I18 | `identity.js:188` | the profile is looked up through the prototype chain | NP3 |
| I19 | `identity.js:189` | an unknown profile falls back to the six sources | NP3 (also NP6, NP19) |
| I20 | `identity.js:189` | the unknown-profile message lists names unsorted | NP6 |
| I21 | `identity.js:194` | a key-file profile's source loses (profile <name>) | NP1 (also NP10) |
| I22 | `identity.js:194` | a key-file profile's identity answers profile null | NP1 (also NP2, NP3, NP10, NP15, NP16, NP17) |
| I23 | `identity.js:195` | a signer profile takes TAPESTRY_PUBKEY over its entry | NP4 |
| I24 | `identity.js:221` | no profile: TAPESTRY_KEY_FILE wins over --key-file | NP8 |
| I25 | `identity.js:216` | no profile: the identity has no profile field | NP2 (also NP7, NP9) |
| I26 | `identity.js:103` | a key file the group can read is accepted | NP14 |
| I27 | `identity.js:314` | key new --profile replaces a profile already in config.json | NP12 |
| I28 | `identity.js:322` | key new --profile writes over a file at keys/<name> | NP12 |
| I29 | `identity.js:327` | a profile's new key file is left at 0644 | NP11 (also NP15, NP16, NP17) |
| I30 | `identity.js:317` | the keys folder is made 0755 | NP11 |
| I31 | `identity.js:328` | key new --profile drops the other profiles from config.json | NP11 (also NP15, NP16, NP17) |
| I32 | `identity.js:328` | key new --profile writes an absolute keyFile | NP11 |
| I33 | `identity.js:320` | key new --profile writes config.json before the key file | NP12 |
| I34 | `identity.js:330` | key new --profile's answer has no profile field | NP3 (also NP11, NP15, NP16, NP17, NP19) |
| I35 | `identity.js:340` | key list is unsorted | NP13 |
| I36 | `identity.js:345` | key list skips the name check | NP13 |
| I37 | `identity.js:344` | key list prints a signer profile's command as its source | NP13 |
| I38 | `identity.js:330` | key new --profile's answer holds the nsec | NP10 (also NP11, NP19) |
| I39 | `identity.js:130` | checkName checks only that the name is a string | NP3 (also NP12) |
| I40 | `identity.js:180` | the conflict message prints the value of TAPESTRY_SECRET_KEY | NP10 (also NP19) |
| I41 | `identity.js:165` | entryOf: a keyFile that is not a string is let through | NP5 |
| I42 | `identity.js:159` | entryOf: an entry that is not an object is let through | NP5 |
| I43 | `identity.js:318` | key new --profile skips the check that keys is a folder | **SURVIVED** |
| I44 | `identity.js:324` | key new --profile: a file already at keys/<name> is a raw error | NP12 |
| I45 | `identity.js:343` | key list throws on a malformed entry | NP13 |
| I46 | `identity.js:136` | pickProfile says the flag was the variable | NP7 |
| I47 | `identity.js:184` | the conflict message names only the first explicit source | NP7 |
| I48 | `identity.js:195` | a signer profile's source loses (profile <name>) | NP4 |
| I49 | `identity.js:347` | key list reads a key file with no check of its mode | NP13 |
| I50 | `identity.js:190` | the no-profiles message drops the key new hint | NP6 |
| M1 | `main.js:58` | context: the identity is no longer resolved before the instance | **SURVIVED** |
| M2 | `main.js:77` | whoami, login and logout answer no profile field | NP4 (also NP9, NP10, NP15, NP16, NP17) |
| M3 | `main.js:96` | the local line is written for every role | NP9 (also NP17) |
| M4 | `main.js:96` | the local line is never written | NP17 |
| M5 | `main.js:96` | the local line is written by whoami only | NP17 |
| M6 | `main.js:122` | key new: two differing --profile values are let through | NP12 |
| M7 | `main.js:130` | key new: --file with a profile is let through | NP12 |
| M8 | `main.js:125` | key new ignores --profile before the command | NP11 (also NP12) |
| M9 | `main.js:125` | key new ignores TAPESTRY_PROFILE | NP11 (also NP12) |
| M10 | `main.js:121` | key new: the --profile-with-no-value check is dropped | **SURVIVED** |
| M11 | `main.js:143` | key show answers no profile field | NP1 (also NP2, NP3, NP4, NP7, NP9, NP10) |
| M12 | `main.js:142` | key show ignores --profile | NP2 (also NP3, NP7) |
| M13 | `main.js:57` | context ignores --profile | NP7 (also NP19) |
| M14 | `main.js:67` | help shows the setup page for any CLI error | NP6 (also NP7) |
| M15 | `main.js:120` | key new: the more-than-once check is dropped | **SURVIVED** |
| M16 | `main.js:147` | key list takes words after it | **SURVIVED** |
| M17 | `main.js:42` | the setup page loses its profile line | **SURVIVED** |
| M18 | `main.js:148` | key list resolves the identity first | NP6 (also NP13) |
| F1 | `flags.js:52` | parseGlobal puts the value of --profile in keyFile | NP2 (also NP3, NP7, NP11, NP12, NP19) |
| F2 | `flags.js:50` | the needs-a-value message always says <path> | NP2 |
| C1 | `commands.js:34` | TAPESTRY_PROFILE leaves the ENV table | NP18 (also SK3) |
| C2 | `commands.js:42` | the table of instance settings is empty | NP17 (also NP18, SK3) |
| C3 | `commands.js:17` | key list leaves the COMMANDS table | NP8 (also NP18, SK3) |
| C4 | `commands.js:15` | key new's flags lose --profile | NP18 |
| O1 | `operations.js:81` | the operations page never names the profile | NP10 |
| O2 | `operations.js:81` | the operations page names a profile even with none | NP10 |
| O3 | `operations.js:31` | the local line loses the npub | NP17 |
| O4 | `operations.js:31` | the local line says =on | NP17 |
| O5 | `operations.js:74` | the Before-the-command line is the old fixed text | NP8 (also SK4) |
| O6 | `operations.js:31` | the local line loses the origin | NP17 |

The survivors, each with the test that would kill it:

- M1: finding 7.
- I43: finding 8.
- I12, M10, M15: finding 9.
- M16: finding 10.
- M17: finding 11.
- I7: Left 1. No test is asked for.

What the kills show. Every mutation that would sign in as a key the caller didn't pick died: the refusal dropped or one source forgotten (I13 to I17), an unknown profile falling back (I19), the prototype chain (I18), the variable over the flag (I5), `TAPESTRY_PUBKEY` over a signer profile's entry (I23), the flag ignored (M12, M13, F1). The two that print a secret died on NP10 and NP19, which scan every output of the suite (I38, I40). The four that overwrite or half-write in `key new --profile` died on NP12's snapshots (I27, I28, I33, I44).

## Verdict

**APPROVE WITH FIXES**

The design holds. A picked profile is the only key source or the run is an error, the check comes before any file is read, and a run with no profile behaves as `origin/staging` does in every run compared. The suite is strong where it matters most: 72 of 80 mutants died, and none of the 8 that lived changes which key signs.

Before the merge:

1. Finding 1: `key new --profile` cleans up and says what failed when `config.json` can't be written.
2. Finding 2: the `mkdir` of `keys` accepts a folder that is already there.
3. Finding 5: the skill's key table says what a picked profile changes.
4. Findings 7 and 8: the two tests, since each holds a refusal the story names.

Findings 3, 4, 6 and 9 to 14 can ride with those or follow in a small story. Finding 3's ADR sentence should go in with this one, since the ADR is what the next reader trusts.

## Fixes

Every finding was fixed on the same branch. The tests came first, in `97c9d51d5`, and failed before the fix. The code and docs are in `9d518b9b1`.

| Finding | What changed | Test |
|---|---|---|
| 1 | When `config.json` can't be written, `key new --profile` removes the key file it made, if it still holds what this run wrote, and exits 3 with a message naming `config.json`. No stack trace. | NP12, a home at 0500 |
| 2 | The keys folder is made with `mkdirSync(dir, { recursive: true, mode: 0o700 })`, then checked to be a folder. | NP11b, six runs at once, five times |
| 3 | After its write, a run reads `config.json` back, and again 100 ms later. If another run dropped its entry, it merges it in again, up to five times. A run that can't keep its entry exits 3, prints no npub and removes its key file. ADR 0090's Consequences and the story's Out of scope say so. | NP11b: every run that exits 0 has its profile in `config.json` |
| 4 | A profile's `keyFile` that starts with `nsec1` or is 64 hex characters is refused as "a value that looks like a secret key, not a path", and never echoed. | NP5, for `key show`, `whoami` and `key list` |
| 5 | The skill says above its key table that a picked profile is the only source, and its `key new` row says what it makes then. README line 37 says the same. | NP18 |
| 6 | A profile's missing key file is answered with `Profile 'x' names the key file …, which isn't there`, and advice to put it back, fix `keyFile` in `config.json`, or make the profile again. | NP13, NP14 |
| 7 | No code change: the identity was already resolved first. | NP6, with no instance, alone and beside `TAPESTRY_KEY_FILE` |
| 8 | Covered by finding 2's check. | NP12, a file at `keys` |
| 9 | No code change. | NP5 asserts `has a signer and no pubkey`; NP12 asserts `--profile needs a value` with `<name>`, and `more than once` |
| 10 | No code change. | NP13: `key list x` exits 2, and a key file holding `not a key` |
| 11 | No code change. | NP8 |
| 12 | Story AC5 and ADR 0090's Consequences list all four output changes with no profile picked. | None, doc only |
| 13 | `parseGlobal` refuses two different `--profile` values before the command. The same value twice is one profile. | NP2 |
| 14 | The README and the skill state the name rule. | NP18 |
