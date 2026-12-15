# Review: docs, the stack and agent setup (docs mode)

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `docs/stack-and-agent-setup` (base 71578853f, head fd8841233; commits d29d97d58 and fd8841233). Three files: `docs/STACK.md`, `README.md`, `docs/QUICKSTART.md`.

A docs-mode change: no story, ADR or test plan of its own. Each changed claim is checked below against the code, an operation's declaration or the ADR it cites. The Implementer's list of changed claims was read, and every changed line of the diff was checked whether or not the list named it.

## Quality gates (run by reviewer, not trusted)

- [x] Six suites, one process each, with `docker` and `curl` stubbed to fail and no container named, `JOBS=2`: `test/operations/firmware-reading-docs.test.js`, `test/operations/firmware-files-readers.test.js`, `test/legacy-update-path-retired.test.js`, `test/llms-txt.test.js`, `test/operations/catalog-counts.test.js`, `test/harness-lint.test.js`. Summary line: `SUITES 6  FAILED 0`. Per suite: firmware-reading-docs 11 passed, 0 failed; firmware-files-readers 10 passed, 0 failed; legacy-update-path-retired 10 passed, 0 failed; llms-txt 12 passed, 0 failed, 15 skipped (live link checks off); catalog-counts 15 passed, 0 failed.
- [x] `test/harness-lint.test.js` run alone prints nothing and exits 0: the file only exports `run()`, so that exit says nothing. Its `run()` was called directly under the same stubs: 85 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh` at the worktree's root: `harness-lint: clean (0 violations)`, exit 0.
- [ ] `npm test` not run, as the run's instructions say, so there is no `npm run gate:status` line.
- [x] Links: `clients/cli/README.md` and `clients/cli/skill/SKILL.md` resolve from `README.md`; `../clients/cli/README.md` and `../clients/cli/skill/SKILL.md` resolve from `docs/QUICKSTART.md`; the `#agent-setup` anchor still matches QUICKSTART's `## Agent Setup` heading; `docs/TAPESTRY_GRAPH_FILE.md` exists.
- [x] _Lint, typecheck and build not configured: skipped._

## Claims adherence

| # | Where | Claim | Evidence | Holds |
|---|---|---|---|---|
| 1 | STACK.md:3 | staging is 71578853f, 14 December 2026 | `git rev-parse origin/staging` is 71578853f3c0; its commit date is 2026-12-14 | yes |
| 2 | STACK.md:21 | the test concepts dog and dog-breed, with Rover an element of dog | `firmware/versions/v1.0.0/concepts/dog/elements/rover.json`; the manifest lists dog and dog-breed among its 41 concepts | yes |
| 3 | STACK.md:32 | 82 built: graph 64, rules 4, import 2, export 2, lifecycle 10; the catalog plans 101 | operation files (no leading `_`) under each `src/operations/catalog/<group>/`: 64, 4, 2, 2, 10; `docs/GRAPH_OPERATIONS_CATALOG.md` "At a glance (101 operations)" | yes |
| 4 | STACK.md:33 | guards run in `write.js` from `element-fits-schema`, `enumerated-value-allowed`, `relationship-type-allowed`, `node-has-a-concept` | `write.js:82-84` runs `decl.guards` through `findRule`; the only rules named in any `guards` are those four (`remove-from-concept.js:27`, `:83` for the fourth) | yes, but see non-blocking 1 |
| 5 | STACK.md:33 | no write refuses by the five dropped rules (ADRs 0101 to 0106) | no declaration names any of the five as a guard; `_rules.js:108` lists them as `RETIRED` | yes, but see non-blocking 2 |
| 6 | STACK.md:33 | `unlink-set` refuses `not-empty` | `unlink-set.js:31`, `:81`, `:141` | yes |
| 7 | STACK.md:33 | `create-element` and `add-to-concept` refuse `unreached-parent` | their `refusals` (`create-element.js:90`, `add-to-concept.js:103`) hold no `unreached-parent`; they refuse such a set as `not-in-class-thread` (`_elements.js:73`), and ADR 0101 Decision 10 says their refusals don't change | **no**: blocking 1 |
| 8 | STACK.md:33 | `create-set` and `link-set` refuse `unreached-parent` | `create-set.js:173`, `link-set.js:183`, both `S.UNREACHED_PARENT` from `_sets.js:571` | yes |
| 9 | STACK.md:33 | `create-concept` puts the new superset under word's, as R10 asks | `create-concept.js:41` (description), `:147` (ADR 0104) | yes |
| 10 | STACK.md:33 | `import nostr` checks no rule | `import/nostr.js:84`, "no rule is checked as it writes"; it declares no guard | yes |
| 11 | STACK.md:34 | `check-brain` runs R0 to R9 and the three kept rules; R10 and R11 not built | `src/operations/brain-rules/` holds `r0.js` to `r9.js` and the three kept files; `index.js:9` says R10 and R11 aren't built | yes |
| 12 | STACK.md:34 | `rules check` runs only `word-types-hold-concept-keys`, names five as `retired`; both report only | `_rules.js:85-92`, `:108`; `check.js:46` ("this check runs one"); `check.js:13` and `check-brain.js:55` say they change nothing | yes |
| 13 | STACK.md:35 | six operations are `access: 'owner-only'`, and an admin's list leaves them out | `lifecycle/restore.js`, `migrate.js`, `seed-firmware.js`, `upload-backup.js`, `download-backup.js`, `import/file.js`; `http.js:134` filters an admin's list to `owner-and-admins` | yes |
| 14 | STACK.md:40 | sessions are kept by instance and by key | `clients/cli/src/sessions.js:3-6`, keyed by origin, then pubkey | yes |
| 15 | STACK.md:41 | profiles: `--profile`, `TAPESTRY_PROFILE`, `key new --profile`, `key list`; a picked profile is the only key source | `identity.js:8`, `:139-147`; `commands.js:15`, `:17` | yes |
| 16 | STACK.md:42 | `--<input>-file <path>` and `--<input>-file -` (ADR 0115) | `clients/cli/src/flags.js:10`, `:240` | yes |
| 17 | STACK.md:44 | the CLI sends JSON and reads only a JSON object; `download-backup` answers a tar, `upload-backup` and `import file` take a file body | `instance.js:67-70`, `:98-101`; `upload-backup.js:32`; `import/file.js:58` | yes |
| 18 | STACK.md:48 | "The operations, by job" names every built operation once, under seven jobs (ADR foundation/0006, amendment of 2026-12-11) | the table's seven rows hold 82 names, 82 distinct, equal to the 82 operation files; ADR 0006 line 6 and its amendment at line 265 | yes |
| 19 | STACK.md:49 | HM23 holds the jobs table to the loaded operations | `test/operations/help-matches-answers.test.js:857-879` | yes |
| 20 | STACK.md:51 | README and QUICKSTART point agents to `clients/cli` and its skill | this diff's README.md:256-259 and QUICKSTART.md:10, :169-181 | yes |
| 21 | STACK.md:55 | nothing here is an agent runner's tool or plugin; an agent links the skill's folder (`clients/cli/README.md`) | `clients/cli/README.md:113-118`; `plugins/` holds strfry plugins only | yes |
| 22 | STACK.md:63 | an operation's test suite is registered in `test/registry.js` | `test/registry.js:441-445`: every suite under `test/operations/` runs through `operations.test.js`'s `expand`, "so an operation's own suite needs no line here"; `test/operations/graph/list-misfits.test.js` has no line | **no**: blocking 2 |
| 23 | STACK.md:65 | the skill gains the operation in its job's row and in that job's section | HM23's last assertion, `help-matches-answers.test.js:874-878` | yes |
| 24 | STACK.md:69 | `graph describe-stored-json` is the newest, landed in one commit with its declaration, suite, the suite's line in `test/registry.js`, catalog row and skill line | c97fbdf62 is the newest commit to add an operation file, and it adds the declaration, `test/operations/graph/describe-stored-json.test.js`, the catalog row and the skill lines. Its three `test/registry.js` lines are for the Explorer's suites, `tapestry-explorer-stored-json-lib.test.js` and `tapestry-explorer-stored-json.test.js`, not the operation's suite | **no**: blocking 2 |
| 25 | STACK.md:81 | the CLI does one key per agent: a home each, or a profile each | as rows 14 and 15 | yes |
| 26 | STACK.md:82 | `seed-firmware`, backup and restore with download and upload, `export file` and `import file` are built; a signed release over nostr is not; none has installed the new firmware | the operation files exist; `export/file.js:47`, `:56`; `firmware/versions/` holds only v0.0.1 and v1.0.0 | yes |
| 27 | STACK.md:84 | `raw` is refused (`groups.js`); write Cypher on `POST /api/neo4j/query` is the owner's and a local caller's; every concept-graph write route is owner-only (ADR 0125); read Cypher is open, with a plan check for all but the owner and a local caller | `groups.js:6`, `:20`; `queryPost.js:88-103`; ADR 0125 Status line and Decision 1; `routeAccess.js:13`, `:304` onward. The signed-in Dictionary routes make no graph node (`src/api/adoption/newConcept.js:26-27`) | yes |
| 28 | STACK.md:90 | the `/api/normalize/` writes and write Cypher are the owner's and a local caller's | every `POST /api/normalize/*` entry in `routeAccess.js` is `OWNER_ONLY_ACTION`; the two `GET` primitives are public reads | yes |
| 29 | STACK.md (removed rows) | the write-path and skill-naming open questions are settled | ADRs 0101 to 0106 and the ADR 0006 amendment settle them, as rows 4 to 12 and 18 show | yes |
| 30 | README.md:101, QUICKSTART.md:115-121 | `docker compose exec tapestry tapestry import nostr --filter '…'` runs the operation; no `--relay` reads the instance's own relay; at most 1,000 events a call; `next.until` goes into the filter as `until` | `Dockerfile:123` links `bin/tapestry.js` as `tapestry`; `docker-compose.yml:2` names the service `tapestry`; `import/nostr.js:29` (`MAX_READ = 1000`), `:35`, `:82`, `:85`, `:103` (the filter as an object or its JSON text), `:152-156` | yes |
| 31 | README.md:256-259, QUICKSTART.md:173-181 | the CLI signs in with the agent's own key and calls graph operations; install it as its README says; the owner makes the key an admin on the administrators page; the README says how to link the skill | `clients/cli/README.md:3`, `:16-17`, `:113-118`; `SKILL.md:59-61`; `public/pages/manage/manage-administrators.html` exists | yes |

## ADR adherence
- [x] No ADR governs this docs change. Each ADR it cites (foundation/0006 amendment; first-slice 0101 to 0106, 0115, 0125) was read for the claim it backs.
- [x] Only the three documents change; no code, test or tooling.

## Concept-graph integrity
- [x] No concept definitions change; no firmware reinstall is needed.

## Things tests can't catch
- [x] No secrets, debug code or private paths in the three files.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking
1. **docs/STACK.md:33**: it says `create-element` and `add-to-concept` refuse `unreached-parent`. Neither declares that refusal. Each refuses a set no superset reaches as `not-in-class-thread`, and move-element refuses one as `different-concepts` (ADR graph-operations-first-slice/0101 Decision 10). Asked change: say that `create-set` and `link-set` refuse `unreached-parent` (`catalog/graph/_sets.js`), and that `create-element` and `add-to-concept` refuse such a set as `not-in-class-thread`.
2. **docs/STACK.md:63 and :69**: line 63 says an operation's suite is "registered in `test/registry.js`", and line 69 says `describe-stored-json` landed with "the suite's line in `test/registry.js`". Both are wrong. `test/registry.js:441-445` says a suite under `test/operations/` needs no line, since `operations.test.js` runs each of them. The three registry lines in c97fbdf62 are for the Explorer's two suites, not `test/operations/graph/describe-stored-json.test.js`, and list-misfits' suites have no line either. An author who follows line 63 adds a line the registry says not to add. Asked change: on line 63, say the suite goes under `test/operations/`, where `operations.test.js` finds it with no registry line. On line 69, drop "and the suite's line in `test/registry.js`", or say the commit's registry lines are for the Explorer's suites.

### Non-blocking
1. **docs/STACK.md:33**: "four rule files of the earlier rulebook still in `src/operations/rules/`" can be read as saying only four are left. The folder holds ten: the four guards, `word-types-hold-concept-keys`, and the five retired rules, whose files stay until the rulebook is rewritten (ADR 0106 Context 2). Optional: "from four of the earlier rulebook's rule files in `src/operations/rules/`".
2. **docs/STACK.md:33**: "No write refuses by the five rules" is true of the rule files: no write runs one. But `graph mark-field` keeps `field-mark-allowed`'s eight refusals, with the same codes, as its own input checks (ADR 0105 Context 2, Decision 2), and every property write refuses `tangled-tree`, the shape `property-has-one-parent` named (ADR 0106 Context 8). Optional: add a clause naming those two, so a reader doesn't take the five checks as gone.
3. **README.md:102**: "If you hit limits, try doing each kind separately" now follows the import's 1,000-event cap, but the command it introduces is the strfry sync. Optional: "If the sync hits limits".

### Harness friction
1. `clients/cli/README.md:120`, outside this diff, still says "The skill names no operation but `lifecycle status`", which the ADR 0006 amendment and SKILL.md's jobs table contradict. README and QUICKSTART now send agents to that README. It becomes an OPEN.md row, type `meta`, unless a later change fixes it.
2. Run alone, `test/harness-lint.test.js` exports `run()` and calls it nowhere, so a run-each-file tool reports exit 0 with an empty log. Its result here comes from calling `run()` directly. A suite that can't be run on its own should say so, or call `run()` when it is the main module.

## Verdict
**CHANGES_REQUESTED**

---

# Round 2

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-14
**Diff:** `git diff origin/staging...HEAD` on `docs/stack-and-agent-setup` (base 71578853f, unchanged since round 1; the documents' head is b8af2cf77, the fix of round 1's findings, and 8b55bc2f7 above it adds only this review file). The same three documents change: `docs/STACK.md`, `README.md`, `docs/QUICKSTART.md`.

This round checks the whole diff again, not only the lines b8af2cf77 changed. Each row below was checked against the code, an operation's declaration or the ADR it cites, at the base commit. The Implementer's list of changed claims was read, and every changed line of the diff was checked whether or not the list named it. Where b8af2cf77 took up a sentence round 1 suggested, that sentence was checked as a new claim.

## Quality gates (run by reviewer, not trusted)

- [x] The same six suites, one process each, with `docker` and `curl` stubbed to fail and no container named, `JOBS=2`: `test/operations/firmware-reading-docs.test.js`, `test/operations/firmware-files-readers.test.js`, `test/legacy-update-path-retired.test.js`, `test/llms-txt.test.js`, `test/operations/catalog-counts.test.js`, `test/harness-lint.test.js`. Summary line: `SUITES 6  FAILED 0`. Per suite: firmware-reading-docs 11 passed, 0 failed; firmware-files-readers 10 passed, 0 failed; legacy-update-path-retired 10 passed, 0 failed; llms-txt 12 passed, 0 failed, 15 skipped (live link checks off); catalog-counts 15 passed, 0 failed.
- [x] `test/harness-lint.test.js` again prints nothing and exits 0 when run alone (round 1, harness friction 2). Its `run()` was called directly under the same stubs: 85 passed, 0 failed.
- [x] `bash scripts/harness-lint.sh` at the worktree's root: `harness-lint: clean (0 violations)`, exit 0.
- [ ] `npm test` not run, as the run's instructions say, so there is no `npm run gate:status` line.
- [x] Links: `clients/cli/README.md` and `clients/cli/skill/SKILL.md` resolve from `README.md`, and `../clients/cli/README.md` and `../clients/cli/skill/SKILL.md` from `docs/QUICKSTART.md`; `#agent-setup` matches QUICKSTART's `## Agent Setup` (line 169); `docs/TAPESTRY_GRAPH_FILE.md`, `GRAPH_OPERATIONS_CATALOG.md`, `GRAPH_OPERATIONS_DESIGN_HANDOFF.md` and `ARCHITECTURE.md` exist.
- [x] _Lint, typecheck and build not configured: skipped._

## Claims adherence

Rows 7, 7a, 7b, 22 and 24 are the claims b8af2cf77 changed; row 32 is new in this round.

| # | Where | Claim | Evidence | Holds |
|---|---|---|---|---|
| 1 | STACK.md:3 | staging is 71578853f, 14 December 2026 | `git rev-parse origin/staging` is 71578853f3c0, committed 2026-12-14; it is still the merge base | yes |
| 2 | STACK.md:21 | 41 concepts; the test concepts dog and dog-breed, with Rover an element of dog | `firmware/versions/v1.0.0/manifest.json` lists 41 concepts, dog and dog-breed among them; `concepts/dog/elements/rover.json` | yes |
| 3 | STACK.md:32 | 82 built: graph 64, rules 4, import 2, export 2, lifecycle 10; the catalog plans 101 | operation files without a leading `_` in each `src/operations/catalog/<group>/`: 64, 4, 2, 2, 10; `docs/GRAPH_OPERATIONS_CATALOG.md:42`, "At a glance (101 operations)" | yes |
| 4 | STACK.md:33 | guards run in `write.js`, from four of the earlier rulebook's rule files in `src/operations/rules/`: `element-fits-schema`, `enumerated-value-allowed`, `relationship-type-allowed`, `node-has-a-concept` | `write.js:82-86` runs each `decl.guards` entry through `findRule`; the rules named in any declaration's `guards` are those four (`remove-from-concept.js:27` for the fourth); the folder holds ten rule files and `index.js`, so "four of" reads right | yes |
| 5 | STACK.md:33 | none of the five dropped rules' files is a guard on any write (ADRs 0101 to 0106) | no declaration's `guards` names one; `catalog/rules/_rules.js:108` lists the five as `RETIRED` | yes, but see non-blocking 1 |
| 7a | STACK.md:33 | `mark-field` keeps `field-mark-allowed`'s eight refusals as its own input checks | `mark-field.js:11`, `:53` (`F.MARK_REFUSALS`); `_fields.js:69` holds eight codes, the same eight `rules/field-mark-allowed.js:61-70` declares; ADR 0105 | yes |
| 7b | STACK.md:33 | the property writes refuse a property tree that isn't a tree (`tangled-tree`) | `_properties.js:84` (`TANGLED_TREE`: a node with more than one parent, or more than 32 levels down), declared by `add-property`, `update-property`, `remove-property`, `set-schema`, `enumerate` and `unenumerate`; ADR 0106 Context 8 | yes |
| 6 | STACK.md:33 | `unlink-set` refuses `not-empty` | `unlink-set.js:31`, `:81`, `:141` | yes |
| 7 | STACK.md:33 | `create-set` and `link-set` refuse `unreached-parent` | `create-set.js:173` and `link-set.js:183`, both `S.UNREACHED_PARENT` from `_sets.js:571`; no other declaration names it. The round-1 claim about `create-element` and `add-to-concept` is gone, and nothing in its place says what they refuse, which leaves the sentence true | yes |
| 8 | STACK.md:33 | the set writes judge R6 themselves (`catalog/graph/_sets.js`) | `_sets.js:5`, `:56`; `unlink-set.js:56` | yes |
| 9 | STACK.md:33 | `create-concept` puts the new superset under word's, as R10 asks | `create-concept.js:41`, `:147` (ADR 0104) | yes |
| 10 | STACK.md:33 | `import nostr` checks no rule | `import/nostr.js:84`, "no rule is checked as it writes"; it declares no guard | yes |
| 11 | STACK.md:34 | `check-brain` runs R0 to R9 and the three kept rules; R10 and R11 not built | `src/operations/brain-rules/` holds `r0.js` to `r9.js` and the three kept rules' files; its `index.js` says R10 and R11 aren't built | yes |
| 12 | STACK.md:34 | `rules check` runs only `word-types-hold-concept-keys`, names the five as `retired`; both report only | `_rules.js:108`; `check.js:46`, "this check runs one", and the five named `retired` | yes |
| 13 | STACK.md:35 | six operations are `access: 'owner-only'`, and an admin's list leaves them out | the six files that declare it are `lifecycle/restore.js`, `migrate.js`, `seed-firmware.js`, `upload-backup.js`, `download-backup.js` and `import/file.js`; `http.js:134` keeps only `owner-and-admins` in an admin's list | yes |
| 14 | STACK.md:40 | sessions are kept by instance and by key | `clients/cli/src/sessions.js:3-6`, keyed by origin, then pubkey | yes |
| 15 | STACK.md:41 | profiles: `--profile`, `TAPESTRY_PROFILE`, `key new --profile`, `key list`; a picked profile is the only key source | `identity.js:8`, `:139-147`; `commands.js:15`, `:17`; `SKILL.md:55` | yes |
| 16 | STACK.md:42 | `--<input>-file <path>` and `--<input>-file -` (ADR 0115) | `clients/cli/src/flags.js:10`, `:240` | yes |
| 17 | STACK.md:44 | the CLI sends JSON and reads only a JSON object; `download-backup` answers a tar, `upload-backup` and `import file` take a file body | `instance.js` sets `Content-Type: application/json` and fails an answer that isn't a JSON object; `upload-backup.js:32`; `import/file.js:58` | yes |
| 18 | STACK.md:48 | "The operations, by job" names every built operation once, under seven jobs (ADR foundation/0006, amendment of 2026-12-11) | the section's table has seven rows and 82 backticked operations, 82 distinct, the 82 of row 3 | yes |
| 19 | STACK.md:49 | HM23 holds the jobs table to the loaded operations | `test/operations/help-matches-answers.test.js:857` | yes |
| 20 | STACK.md:51 | README and QUICKSTART point agents to `clients/cli` and its skill | README.md:256-259; QUICKSTART.md:10, :171-181 | yes |
| 21 | STACK.md:55 | nothing here is an agent runner's tool or plugin; an agent links the skill's folder (`clients/cli/README.md`) | `clients/cli/README.md`, "The agent's skill", links the folder for two runners; `plugins/` holds strfry plugins only | yes |
| 22 | STACK.md:63 | an operation's pull request holds its test suite and a test that drives the external CLI with an admin's key (`list-misfits-agent-through-cli.test.js`) | `test/operations/graph/list-misfits.test.js` and `list-misfits-agent-through-cli.test.js` exist; the registry claim is gone, and `test/registry.js:441-445` says such a suite needs no line | yes |
| 23 | STACK.md:65 | the skill gains the operation in its job's row and in that job's section | HM23's last assertion | yes |
| 24 | STACK.md:69 | `graph describe-stored-json` is the newest, landed in one commit with its declaration, suite, catalog row and skill line | c97fbdf62 is the newest commit to add an operation file and is in staging; it adds `catalog/graph/describe-stored-json.js`, `test/operations/graph/describe-stored-json.test.js`, the catalog's lines and `SKILL.md`'s. The registry clause is gone | yes |
| 25 | STACK.md:81 | the CLI does one key per agent: a home each, or a profile each | rows 14 and 15 | yes |
| 26 | STACK.md:82 | `seed-firmware`, backup and restore with download and upload, `export file` and `import file` are built; a signed release over nostr is not; none has installed the new firmware | the operation files exist; `firmware/versions/` holds only v0.0.1 and v1.0.0 | yes |
| 27 | STACK.md:84 | `raw` is refused (`groups.js`); write Cypher on `POST /api/neo4j/query` is the owner's and a local caller's; every concept-graph write route is owner-only (ADR 0125); read Cypher is open, with a plan check for all but the owner and a local caller | `groups.js:6`, `:20`; `src/api/neo4j/queryPost.js:88-105`; ADR 0125 Status line and Decision 1 | yes |
| 28 | STACK.md:90 | the `/api/normalize/` writes and write Cypher are the owner's and a local caller's | each of the 39 `POST /api/normalize/*` entries in `src/middleware/routeAccess.js` is `OWNER_ONLY_ACTION`; the only others are the two `GET` primitives, `PUBLIC_READ` | yes |
| 29 | STACK.md (removed rows) | the write-path and skill-naming open questions are settled | ADRs 0101 to 0106 and the ADR 0006 amendment, as rows 4 to 12 and 18 show | yes |
| 30 | README.md:101, QUICKSTART.md:115-121 | `docker compose exec tapestry tapestry import nostr --filter '…'` runs the operation; no `--relay` reads the instance's own relay; at most 1,000 events a call; `next.until` goes into the filter as `until` | `Dockerfile:123` links `bin/tapestry.js` as `tapestry`; `docker-compose.yml:2` names the service `tapestry`; `import/nostr.js:18`, `:29` (`MAX_READ = 1000`), `:103` (an object or its JSON text, with `until`), `:155`, `:653` | yes |
| 31 | README.md:256-259, QUICKSTART.md:173-181 | the CLI signs in with the agent's own key, calls the operations by group and name and reads their list from the instance; install it from a checkout as its README says; the agent gives its npub to the owner, who makes it an admin on the administrators page; the README says how to link the skill | `clients/cli/README.md:3`, its install section, "The agent's skill"; `SKILL.md:59-61`; `public/pages/manage/manage-administrators.html:183`, `:198` | yes |
| 32 | README.md:102 | "If the sync hits limits" introduces the strfry sync command below it | the code block that follows is `strfry sync wss://dcosl.brainstorm.world` | yes |

## ADR adherence
- [x] No ADR governs this docs change. Each ADR it cites (foundation/0006 amendment; first-slice 0101 to 0106, 0115, 0125) was read for the claim it backs.
- [x] Only the three documents change, besides this review file; no code, test or tooling.

## Concept-graph integrity
- [x] No concept definitions change; no firmware reinstall is needed.

## Things tests can't catch
- [x] No secrets, debug code or private paths in the three files.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Round 1's findings
- Blocking 1 (STACK.md:33, `create-element` and `add-to-concept`): fixed. The sentence now names only `create-set` and `link-set`, which do refuse `unreached-parent` (row 7). The fix drops the two rather than saying what they refuse instead, which round 1 offered as one way; the sentence makes no false claim.
- Blocking 2 (STACK.md:63 and :69, `test/registry.js`): fixed. Both registry clauses are gone (rows 22, 24).
- Non-blocking 1 ("four rule files ... still in"): taken up as "four of the earlier rulebook's rule files" (row 4).
- Non-blocking 2 (the five rules' checks that live on): taken up for `mark-field` and `tangled-tree` (rows 7a, 7b); see non-blocking 1 below for one more.
- Non-blocking 3 (README.md:102): taken up (row 32).

## Findings

### Blocking
None.

### Non-blocking
1. **docs/STACK.md:33**: "None of the five rule files ... is a guard on any write" is true, but two of the five still run. `lifecycle seed-firmware`'s check of what it installs runs `set-has-a-parent` and `property-has-one-parent` (`catalog/lifecycle/_seed.js:743`, `SEED_RULES`), as ADR 0106 Context 2 ruled it should until the rulebook is rewritten. It reports and refuses nothing, so the sentence stands. Optional: add "and `seed-firmware` still reports two of them over what it installs".

### Harness friction
1. Still open from round 1: `clients/cli/README.md:120`, outside this diff, says "The skill names no operation but `lifecycle status`". The skill's jobs table names all 82 (row 18). README and QUICKSTART now send agents to that README, so an agent that follows them reads the stale sentence. No OPEN.md row names it yet; it becomes one, type `meta`, unless a later change fixes it.
2. Still open from round 1: `test/harness-lint.test.js` exports `run()` and never calls it, so running the file on its own exits 0 with an empty log.

## Verdict
**PASS**
