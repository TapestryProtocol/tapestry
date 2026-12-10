# Review: Story 68, the server takes its paths from its settings

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-09
**Diff:** `git diff 36d2cbb93..da016999d` (the story's seven commits, 78 files).

## Quality gates

- [ ] `npm test`: not run here. The pull request's CI runs it.
- [x] `test/operations/paths-from-settings.test.js`: 17 passed, 0 failed, 0 skipped. `test/operations/empty-conf-value.test.js`: 9 passed, 0 failed, 0 skipped.
- [x] Both new suites, required in one process and run, leave `process.env` as they found it. Both pass under `env -i` and under an inherited environment that sets every one of the story's settings to a wrong value.
- [x] Every existing suite the diff changed, or whose code it changed, each run alone: `negentropy-sync-presets` 95, `lifecycle/backup` 21, `router-stream-tag-filters` 21, `stamped-composite-avatar` 13 (2 skipped, live), `tagging-edges-pass-routes` 40, `tagging-edges-confirm` 32, `tagging-edges-state-routes` 64, `admin-action-sweep` 9, `admin-action-named` 6, `admin-action-access` 13, `openapi-coverage` 13, `owner-assistant-sba-access` 8, `-sba-routes` 24, `-authoring` 15, `-which-server` 18, `-own-key` 26, `-slot-guards` 7, `config-source-stderr` 4, `config-secret-logging` 5, `external-cli` 53, `firmware-nodes-hold-their-concepts-keys` 11, `firmware-element-sync` 23, `firmware-install-leaves-tags-once` 24, `neo4j-query-public-reads` 30 (1 skipped), `offload-guard` 15, `schema-save-finds-the-right-header` 26 (2 skipped), `publish-switch-owner` 32, `publish-switch-uploads` 24, `setup-open-sign-up` 41, `suite-env-changes` 18, `word-elements-fit-the-installed-word-schema` 9, `router-config-reload-in-place` 41, `strfry-router-saved-state` 32, `strfry-router-value-hardening` 14, `strfry-router-owner-gate` 10, `assistant-self-map-publish` 96, `site-trust-signals` 20 (8 skipped), `llms-txt` 12 (15 skipped). None failed.
- [x] `router-stream-limit-on-connect`: 23 passed, 3 failed (P1, P2, P3). The same three fail on a copy of `36d2cbb93`: the test drives `sed` in a way macOS's `sed` refuses. Older than the story.
- [x] `bash scripts/harness-lint.sh`: clean, 0 violations.
- [x] `node test/operations.test.js`, the whole of it, once: 2059 passed, 0 failed, 20 skipped. No suite timed out.
- [x] `~/.tapestry` doesn't exist after any run.
- [x] The reviewer read the whole diff, the story, its test plan, ADR 0068, the design note the story came from, the model review of story 66, `docker/entrypoint.sh`, `config/brainstorm.conf.template`, the `Dockerfile`, and every caller of each name the diff converted or removed.
- [x] 104 mutation runs, one at a time, on two copies of `HEAD` in a scratch folder (`git archive`), each file put back after its run. The worktree was never changed. Section Mutations lists them.
- [x] Three probes outside the suites, each run on a copy of `36d2cbb93` and on a copy of `HEAD` and compared: the path every converted module computes (settings unset, at the template's values, set to empty, with a trailing slash); the file reads and writes 21 converted handlers attempt, recorded by the story's own child helper; how `nostr-tools` and `ws` resolve by the install path and by name.
- [ ] No container, image or scratch stack was run by the reviewer. What the image does is read from the `Dockerfile`, the entrypoint and the template, and from the two probes above.

## Spec and ADR adherence

- [ ] **AC1, modules by name.** The 22 modules that named the install path load `nostr-tools` or `ws` by name, once, and PS1 holds each. `git grep` finds the install path in no `require` under `src/`. One file the diff doesn't touch now tries the same load twice (finding 1). `auth.js`'s one guarded load is the one the story's last commit names.
- [x] **AC2, the data folder.** `dataDir()` is `BRAINSTORM_BASE_DIR`, else `/var/lib/brainstorm`. `dataPath` joins under it. Every converted site was read against its old text: the path is the same string with the settings unset. Empty counts as unset (I08, I10 killed).
- [x] **AC3, the log folder.** `logDir()` is `BRAINSTORM_LOG_DIR`, else `/var/log/brainstorm`. PS5 and PS9 hold the task queue's events file and the status checker's metrics file.
- [x] **AC4, the conf file.** `confPath()` is `BRAINSTORM_CONF_PATH`, else `/etc/brainstorm.conf`. `src/utils/config.js`, `lib/config.js`, `brainstormConfig.js` and the entry resolver read it per call. `PROD_CONFIG_PATH` is still exported and nothing imports it. `lifecycle/_identity.js` keeps a `confPath()` of its own with the same body (finding 8).
- [x] **AC5, the router config.** Five writes and the reads go through `routerConfigPath()`. The new suite holds two of the writes; the older router suites hold the other three (R06b to R08b).
- [x] **AC6, the store's legacy path and the secure-storage list.** `legacyPath()` reads `TAPESTRY_LMDB_LEGACY_PATH` per call (T01 to T04 killed). `secureStorageEnvFiles()` is tested as a function. The one statement in `bin/control-panel.js` that uses it is held by two patterns only (finding 4).
- [x] **AC7, it boots from a checkout.** PS12 to PS14 load the four modules in a child with no file at the install path and nothing mapping it. On `36d2cbb93` the same child dies at load.
- [x] **AC8, the container is unchanged.** This is the criterion the review spent most on.
  - The entrypoint's start script sources `/etc/brainstorm.conf` and execs node, so the process holds `BRAINSTORM_BASE_DIR="/var/lib/brainstorm"` and `BRAINSTORM_LOG_DIR="/var/log/brainstorm"`, neither with a trailing slash. Nothing in `docker/`, the `Dockerfile`, `setup/` or the template sets `BRAINSTORM_CONF_PATH`, `STRFRY_ROUTER_CONFIG`, `TAPESTRY_LMDB_LEGACY_PATH` or `BRAINSTORM_SECURE_STORAGE_ENV`.
  - The path probe gives the same string on both copies for every converted module, with the settings unset, at the template's values and set to empty. It differs in one case no container has: a value with a trailing slash, in `brainstormConfig.js`'s table for a missing conf file (Left 5).
  - The handler probe gives the same 63 lines on both copies, unset and at the template's values: the same files opened, in the same order, with the same results.
  - Load time against call time: `SETTINGS_PATH`, `SELF_MAP_CHOICE_PATH`, the firmware marker, the presets path and the scheduled-tasks path were read at load and still are. Nine sites that were constants are now read per call. In a container the value never changes after start, so the answer is the same.
  - `require('nostr-tools')` and `require('ws')` from a file under the image's `src/` resolve to `/usr/local/lib/node_modules/brainstorm/node_modules/`, the folder the old absolute path named. Both are direct dependencies in `package.json` (2.10.4 and 8.18.1), and no `package.json` or `node_modules` sits under `src/` to shadow them.
  - No removed export (`GENERATED_DIR`, `_store`'s `DEFAULT_DIR`, `DEFAULT_STATE_DIR`, `CONTAINER_MODULES`, the two `ROUTER_*_PATH` constants) is imported anywhere in `src/`, `bin/`, `lib/`, `test/` or `scripts/`.
  - PS14's frozen table of opened files passes on `36d2cbb93` once that copy's child maps the install path, so the table is the old code's behaviour and not the new code's.
- [x] **AC9, the empty quoted value.** `getConfigFromFile` answers the default for `NAME=""` and `NAME=''`, and no longer falls to a second pattern or to bash for it. Every caller was read. In a container the template renders two values empty: `BRAINSTORM_MANAGER_PUBKEYS` and, with no `ADMIN_PUBKEYS` given, `BRAINSTORM_ADMIN_PUBKEYS`. Both now read as an empty list where they read as `['']`. Every consumer of those lists tests membership of a 64-character key or filters by it, so no check changes its answer. `BRAINSTORM_RELAY_NPUB=''` is read by `bin/install.js` only.
- [x] **AC10, the admin handlers.** Add and remove keep only lower-case 64-character hex strings from the stored list, then add or remove. The key being added has been through `resolveIdentifier`, which answers lower-case hex for hex, npub, nprofile and NIP-05, so the filter can't drop it. A stored entry the filter drops (an empty string, an npub, upper-case hex) never matched a sign-in: every role check is `includes(session.pubkey)` and a session's key is lower-case hex. No valid key is lost. The tests don't hold the filter's exact shape (finding 2).
- [x] **AC11, what stays.** The ADR lists the scripts the server starts by the install path and the story leaves them. `docs/CONFIGURATION.md` has a row for each new setting, and each row's default matches the code.
- [x] **Hard rules.** `git diff --stat 36d2cbb93..HEAD` over `src/operations/rules`, `src/firmware`, `firmware`, `docs/GRAPH_RULES.md`, `src/operations/catalog/lifecycle/_seed.js`, `docker`, `Dockerfile`, `setup` and `config/brainstorm.conf.template` is empty. No person's name and no task id is in the added lines or the seven commit messages.

## Findings

### Blocking

None.

### Non-blocking

1. **`eventReadPath.js` now tries the same load twice.** Lines 39 and 40 of `src/api/event/eventReadPath.js` read `try { require(NOSTR_TOOLS_PATH) } catch { try { require('nostr-tools') } catch { null } }`. `NOSTR_TOOLS_PATH` comes from `relaySource.js`, which the story changed to `'nostr-tools'`, so the second try is the first one again. AC1 says once, with no second try. The file isn't in the diff and isn't in PS1's table, which lists the 22 files by name.

   Fix: one `require('nostr-tools')` there, and make PS1 scan every file under `src/` for a `require` of `nostr-tools` or `ws` inside a `catch`, with `auth.js`'s one guarded load as the listed exception.

2. **The admin tests don't hold the filter.** With `keysOnly` made case-insensitive (A03), or its pattern left unanchored (A06), both suites pass. EC7 and EC8 start from a list of an empty string and valid keys only.

   Fix: add to EC8's starting list an upper-case hex key, an npub and a 65-character hex string, and assert the stored list afterwards holds none of them. Separately, `lifecycle`'s `realPubkeys` lower-cases an entry before it tests it, and `keysOnly` drops an upper-case one. No role is lost either way. Pick one behaviour and say which in the ADR.

3. **"Read each time" has no test for the sites that became functions.** Seven mutations that put a path back to a constant read at load survive: the router's state path in `routerStatus.js` and `routerConfig.js` (R04, R09), the entry resolver's conf path (S09), the key folder in `assistantKeys.js` (S15), the avatar folder (S19), the user-prefs folder (S21) and customer-schedule's customers folder (S27). Each child in PS sets its environment before it loads the module, so load time and call time give the same answer.

   Fix: one test in one process that loads these modules, then changes `BRAINSTORM_BASE_DIR` and `BRAINSTORM_CONF_PATH`, then asks each for its path.

4. **`bin/control-panel.js`'s secure-storage list is held by two patterns.** Dropping the list's first entry (P02) or adding a file to it (P03) passes both suites, because PS reads the source for `secureStorageEnvFiles()` and for the absence of the old literal.

   Fix: assert the whole statement `const configPaths = secureStorageEnvFiles();`, or move the load loop into `instance-paths.js` as a function a test can call with a folder of its own.

5. **Two gaps in `instance-paths.js`'s own tests.** `dataPath` built with `path.resolve` in place of `path.join` survives (I07): no test gives a relative data folder. `HOME` unset falling back to another folder than `/root` survives (I14).

   Fix: one case for each in PS3.

6. **Two converted sites have no test in any suite.** The scores path in `generateForApi` can lose the slash before the pubkey and nothing fails, in the new suites or in `harden-compute-endpoint` (S18, S18b): the path is still a string concatenation onto `dataDir()`. `countInstanceCustomers` opening its key store at the literal default folder also survives (S39): PS13 calls its two neighbours under a changed data folder and not this one.

   Fix: build the scores path with `dataPath('api', 'personalizedPageRankForApi', pubkey, 'scores.json')` and add it to PS5's table; add `countInstanceCustomers` to PS13.

7. **A conf path with a space breaks both bash reads.** `lib/config.js`'s `getConfigValue` and `getConfigFromFile`'s last resort put the conf path into a shell command unquoted. Probed with `BRAINSTORM_CONF_PATH` set to a folder named `sp ace`: `getConfigValue` answers null where a path without a space answers the value, and `getConfigFromFile` answers the default. The interpolation is older than the story. The story is what lets the path be anything.

   Fix: pass the path to bash as an argument (`execFileSync('bash', ['-c', 'source "$1" && ...', '_', conf])`), or say in `docs/CONFIGURATION.md` that the path can hold no space.

8. **`lifecycle/_identity.js` has its own `confPath()`.** Same body as the one in `instance-paths.js`.

   Fix: import the shared one.

### Left

1. `getConfigFromFile` takes the first line that matches and bash would take the last. Its pattern has no anchor, so `X_NAME="a"` answers a read of `NAME`. Both are older than the story and the template has no such pair.
2. `bin/control-panel.js` and `lib/config.js` are booted by no test. The test plan says so and gives it to a later story.
3. Nothing here ran in a container. AC8 rests on the two differential probes and on reading the entrypoint, as above.
4. The added lines hold eight em dashes, all in code comments.
5. `brainstormConfig.js`'s table for a missing conf file answers a data folder with a trailing slash as given, where the old code answered its own literal. No container reaches it: the entrypoint always writes the conf file.
6. S16 and S17 (a caller's own folder losing to the data folder in `SecureKeyStorage` and `CustomerManager`) pass the new suites and are killed by the older ones: `owner-assistant-own-key`, `-which-server`, `-backup`, `-slot-guards` and `setup-open-sign-up`.

## Mutations

Ids: I in `instance-paths.js`, C in `src/utils/config.js`, A in the admin handlers, B in `brainstormConfig.js`, L in `lib/config.js`, R in `routerConfig.js` and `routerStatus.js`, T in `tapestry-store.js`, P in `bin/control-panel.js`, S in the other converted sites. A plain id ran against the two new suites. A trailing b ran against the older suites of the file it changes.

104 runs, 83 killed and 21 survived. Seven of the b runs repeat a plain run against other suites, so 97 distinct mutations, of which 15 survive every suite they were run against.

Killed by the new suites (72):
- `instance-paths.js` (16): I01 to I06, I08 to I13, I15 to I18. PS3 kills most, with PS7, PS8, PS11, PS13 and PS14.
- `config.js` (6): C01 to C06, by EC1 to EC5 and PS8, PS13.
- Admin handlers (5): A01, A02, A04, A05 (EC8), A07 (EC7, EC8).
- `brainstormConfig.js` and `lib/config.js` (5): B01 to B03, L01, L02, by PS5, PS7, PS13.
- Router (4): R01, R02, R03, R05, by PS5, PS8, PS13, PS14.
- Store (4): T01 to T04, by PS5, PS6, PS10, PS13, PS14.
- Control panel (1): P01 (PS5).
- Other sites (31): S01 to S08, S10 to S14, S20, S22 to S26, S28 to S38, S40, by PS1, PS2, PS5, PS6, PS8, PS9, PS12 to PS14.

Killed by the older suites (11): R06b, R07b, R08b, R10b (`router-config-reload-in-place`, `strfry-router-saved-state`, `publish-switch-uploads`); S16b, S17b (Left 6); S41b (`tagging-edges-state-routes` ST1); S42b (`lifecycle/backup` B17); S43b (`negentropy-sync-presets` P13); S44b (`assistant-self-map-publish` K1); P01b (`stamped-composite-avatar` S5).

Survived (21 runs):
- Finding 2 (2): A03, A06.
- Finding 3 (7): R04, R09, S09, S15, S19, S21, S27.
- Finding 4 (2): P02, P03.
- Finding 5 (2): I07, I14.
- Finding 6 (3): S18, S18b, S39.
- Killed elsewhere (5): R06, R07, R08 (three router writes to the literal default path; the new suite doesn't drive those handlers, and each is killed as b); S16, S17 (each killed as b).

Three older suites export only `run()`. The first runner started them with `node <file>`, which ran nothing, so P01b and S18b were run again through `run()`. P01b's result above is the second run's.

## Verdict

**PASS WITH FIXES**

Nothing blocks the merge. With the new settings unset and the two old ones at the template's values, every converted path is the same string as before, every probed handler opens the same files, and both packages resolve to the same folder in the image. The empty-value fix changes two lists from `['']` to `[]` and no check's answer. The admin filter can't drop a key a sign-in would match. Finding 1 is one line and makes AC1 true as written. Findings 2 to 6 are tests, with finding 3 the one to write first: seven of the 15 survivors are a path read at load again. Finding 7 is a quoting fix or a sentence in the docs, and finding 8 is one import.

## Fixes

By the builder, after the review: `7ba58409d` (the code and its tests) and `1df4e540d` (the ADR and the test plan). Each mutation below ran once on a copy of `7ba58409d` in a scratch folder (`git archive`), against the two new suites unless it says otherwise, with the file put back after its run. The worktree was never changed by a mutation. 31 runs, 28 killed.

1. **`eventReadPath.js` loads `nostr-tools` once.** Its `verify` makes one `require(NOSTR_TOOLS_PATH)` in a `try` whose `catch` sets null. PS1 now reads every `.js` file under `src/` for a `require` of `nostr-tools` or `ws` inside a `catch`, and counts `NOSTR_TOOLS_PATH` and `WS_PATH` imported from `relaySource.js` as the names they hold there. `auth.js` needs no exception in that scan: its guarded load is the `try`, and its `catch` loads nothing. Killed by PS1: F1 (the second try put back) and F1b (a second try added to `src/operations/resolve.js`, a file outside the 22).
2. **The admin filter matches lifecycle's.** `keysOnly` in `src/api/admin/index.js` reads a list as `realPubkeys` does: each entry trimmed and lower-cased, kept if it matches `^[0-9a-f]{64}$`, once each. A sign-in's key is always lower-case hex (`nostr-tools` won't hash an event whose pubkey has an upper-case letter, so such a login fails), so the filter drops no key a sign-in could match, and an upper-case entry is saved as the key it names. `handleRemoveAdmin` looks the key up in the cleaned list, so a key saved in upper case can be removed. EC8 starts from `""`, an empty entry, K1, KU in upper and in lower case, K3 with a space after it, an npub and a 65-character hex string, and checks an add, two removes and an add over a list with no valid key; EC9 reads the same start through `readAdmins` and gets the list the routes save. The ADR's "Where the code and the design may differ" records the change from Decision 8. Killed by EC8: A06 (the pattern unanchored), A03b (no lower-casing), A09 (no trim), A08 (no de-duplication), A10 (remove looks in the raw list). A03 (`/i` on the pattern) and A03c (`/i` on the filter's own test) survive and are equivalent now: every entry is lower-cased before it is tested.
3. **Read each time.** PS18 runs one child. It loads the router's two files, the entry resolver, `assistantKeys.js`, `avatar.js`, `userPrefsApi.js`, `pov.js`, `customer-schedule` and `src/utils/config.js` with `BRAINSTORM_BASE_DIR`, `BRAINSTORM_LOG_DIR`, `BRAINSTORM_CONF_PATH` and `BRAINSTORM_ROUTER_CONFIG_PATH` in one folder, moves all four to a second folder, and asks each site for its file: the router's status and a router save, a scheduled entry, the owner's Assistant key, the avatar folder, a user-prefs save and its read through `pov.js`, a customer's schedule, and a conf value. Nothing may be opened in the first folder afterwards but `settings.json`, which `settings.js` reads at load, as before. Killed by PS18: R04, R09, S09, S15, S19, S21, S27, and S21p (the same mutation on `pov.js`'s folder). Each of these wraps the site's path in a closure that computes it at load.
4. **`bin/control-panel.js`'s list.** The loop stays in `control-panel.js`. It needs `fs` and `dotenv`, and `instance-paths.js` loads only `path` (AC2, PS3), so moving it there would break that criterion. PS11 holds the statement `const configPaths = secureStorageEnvFiles();`, the one loop `for (const configPath of configPaths) {`, and no other use of `configPaths`. Killed by PS11: P02 (the first entry dropped), P03 (a file added), P04 (the list reversed before the loop).
5. **`instance-paths.js`.** PS3 adds `dataPath('a', 'b')` under `BRAINSTORM_BASE_DIR=relative/data`, and `secureStorageEnvFiles()` with `HOME` unset and with it empty. Killed by PS3: I07, I14.
6. **Two sites with no test.** `generateForApi` builds `dataPath('api', 'personalizedPageRankForApi', pubkey, 'scores.json')`, and PS5's table holds `api/personalizedPageRankForApi/*/scores.json`, `*` for the pubkey. PS13 runs `countInstanceCustomers` in the run folder and checks that it opens the run's key store and counts no customer. Killed: S18 (the pubkey joined onto `scores.json`) by PS5; S39 (the store opened at the literal folder, written in two halves so PS4 can't read it) by PS13. S18b, the same S18 run against `harden-compute-endpoint`, survives there; PS5 is the test that holds the path.
7. **A conf path with a space.** `lib/config.js`'s `getConfigValue` and `getConfigFromFile`'s bash read run `execFileSync` with `source "$1"` and the conf's path as `$1`. PS19 puts the conf in a folder named `sp ace's $HOME` and reads it through `getConfigValue` and through `getConfigFromFile`'s bash read (a `+=` line, which neither of its patterns matches). EC1 and EC2 count `execFileSync` as bash too. Two older suites read source for these calls and were widened to see them: `config-source-stderr` reads `execFileSync(` calls as well as `execSync(`, and `config-parse-leak` takes a quoted variable after `source`, with a self-test case for that form. Killed by PS19: F7a and F7b (each read put back as it was), F7c and F7d (`$1` left unquoted).
8. **`lifecycle/_identity.js`.** It imports `confPath` from `instance-paths.js` and still exports it. PS7 checks that the two are one function. Killed by PS7: F8 (the local copy put back).

After the fixes, at `1df4e540d`: `paths-from-settings` 19 passed and `empty-conf-value` 9 passed, 0 failed, 0 skipped. Every existing suite in `git diff --name-only 36d2cbb93..HEAD -- test`, and every suite that names a file these fixes changed, each run alone, passed: `negentropy-sync-presets` 95, `lifecycle/backup` 21, `router-stream-tag-filters` 21, `stamped-composite-avatar` 13 (2 skipped), `tagging-edges-pass-routes` 40, `config-source-stderr` 4, `config-parse-leak` 11, `config-secret-logging` 5, `config-loading`, `shell-input-hardening` 6, `nip05-ssrf-guard` 21, `admin-tools-dashboard-panel` 9, `admin-action-sweep` 9, `-named` 6, `-access` 13, `bullboard-admin-access` 9, `author-scoped-inspection-roster` 10 (5 skipped), `default-deny-mutations` 14, `event-page-read-path` 23, `harden-compute-endpoint` 4, `harden-user-data-error-path` 2, `login-signature-verification` 13, `publish-event-signature-verification` 5, `my-assistant-page` 31, `firmware-element-sync` 23, `neo4j-query-public-reads` 30 (1 skipped), `neo4j-sizing-override` 16, `owner-assistant-score-handover` 58, `-score-surfaces` 41, `-which-server` 18, `-own-key` 26, `-slot-guards` 7, `-sba-access` 8, `-sba-routes` 24, `schema-save-finds-the-right-header` 26 (2 skipped), `setup-open-sign-up` 41, `tagging-edges-confirm` 32, `-state-routes` 64, `-wiring` 87, `openapi-coverage` 13, `router-config-reload-in-place` 41, `strfry-router-saved-state` 32, `publish-switch-uploads` 24, and the 22 suites under `test/operations/lifecycle/` (`seed-firmware-live` skips its 4 without a scratch stack). `node test/operations.test.js`, the whole of it: 2061 passed, 0 failed, 20 skipped, no suite timed out. `bash scripts/harness-lint.sh`: clean once the story is Done (its one violation was L1, this review against an open story). `~/.tapestry` doesn't exist after any run. Left 1 to 6 stand as the review wrote them; the fixes haven't been read by a second reviewer.
