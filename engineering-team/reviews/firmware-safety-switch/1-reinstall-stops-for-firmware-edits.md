# Review: Story 1 — The older reinstall stops for firmware edits, and the boot install keeps them

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-19
**Diff:** `git diff origin/staging...HEAD` (54b83ccf4 failing tests, d0f7bd4ce implementation; HEAD d0f7bd4ce, branch `A12.15.a-reinstall-stop`)
**Inputs:** story `engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md`, ADR `engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md` (Accepted, Amendment 1), test plan `…/1-reinstall-stops-for-firmware-edits.test-plan.md`, epic spec `docs/loom/A12.15.md` (story A12.15.a), CLAUDE.md invariant 4 / BIBLE §30.

## Quality gates (run by reviewer, not trusted)

Full `npm test` is not run on this Mac (it writes to the live agent-memory instance). The gate was run scoped, through the safe wrapper (curl and docker stubbed first on PATH, a dead `BRAINSTORM_CONF_PATH`, dead endpoints), with the main checkout's `node_modules` linked into the worktree for the run and removed afterwards.

- [x] **Scoped gate** — `npm run gate:status`:

  > `20261220T023218Z-70314-0859 [a12-15-a-review] started 2026-12-20T02:32:18.048Z on d0f7bd4c+dirty — FAIL, exit 1, 6433 passed, 39 failed, 121 skipped, 362/362 suites; failed: mcp-server, router-stream-limit-on-connect, failure-answers-walk`

  (`+dirty` is the untracked `node_modules` symlink, present only during the run.)

  Suite selection, chosen from the final diff: every suite under `test/operations/` (267 files), plus 94 top-level suites: each that names a changed path (`BIBLE.md`, `docs/STACK.md`, `installRoute`, `openapi.yaml`, `_edits`, `firmware-on-boot`, `ui/src/api/firmware`, `FirmwareExplorer`, the two install-route child helpers, `firmware-safety-switch`, `tools/`), each that walks `src/`, `ui/src`, `tools/` or `engineering-team/`, and 15 generic scanners (failure-answers-*, default-deny-mutations, information-for-agents, stack-free-npm-test, answer-failure, graph-rules-builder, firmware-element-sync and the like).

  **None of the 39 failures comes from this diff:**
  - **mcp-server, 35 cases.** Each says `clients/mcp/node_modules is missing (@modelcontextprotocol/client not installed)`. Neither the worktree nor the main checkout has those modules. The suite was picked up only because my `tools/` pattern matched the MCP string `tools/list`. It reads no changed file, and the diff adds no operation (the catalog loader skips `_edits.js`).
  - **router-stream-limit-on-connect P1–P3.** `sed: … invalid command code f`: the patch script uses GNU `sed -i`, which this Mac's BSD sed refuses. The diff touches no strfry or router file. The Implementer's gate saw the same three.
  - **failure-answers-walk, 1 case.** The case checks that the walk leaves no `~/.tapestry/lmdb`, and that folder already exists on this Mac. Run again with an empty `HOME`: 21 passed, 0 failed.
- [x] **The story's suites run alone** (safe wrapper, no `safebin:` line in any):
  - `test/operations/lifecycle/firmware-edits.test.js`: 12 passed, 0 failed
  - `test/operations/firmware-install-stops-for-edits.test.js`: 14 passed, 0 failed
  - `test/operations/firmware-install-leaves-a-list.test.js`: 11 passed, 0 failed
  - `test/operations/firmware-install-refuses-without-local-trust.test.js`: 15 passed, 0 failed
  - `test/operations/firmware-files-readers.test.js`: 10 passed, 0 failed
  - `test/operations/firmware-reading-docs.test.js`: 11 passed, 0 failed
  - `test/firmware-reinstall-control.test.js`: 7 passed, 0 failed
  - `test/brains-launcher-repo.test.js`: 51 passed, 0 failed
- [x] **`safebin:` refusals in the gate:** three lines of `safebin: docker refused`, all from `return-the-four-on-every-read-surface`'s live checks H1–H5, which then skipped as designed. None came from a suite this story touches.
- [x] **`bash scripts/harness-lint.sh`:** clean, 0 violations.
- [ ] `npm run test:playwright`: not run. The UI change is covered by the jsxRender page test (FR6, FR7), and nothing here needs a browser.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._ The UI isn't built here or by CI (see deviation 2).

**A probe of the counting rules.** I fed the real `editsOf` (pure; through the safe wrapper; no graph) the change shapes the graph operations actually write:

| Case | Input | Answer |
|---|---|---|
| 1 | firmware header `kept` (json, tags:description); entry `graph update-concept` `{change:'concept-updated', concept:<header>, field:'description'}` | `count: 0` |
| 2 | header `kept` (tags:slug); `concept-updated` field `slug` | `count: 0` |
| 3 | header and its superset `kept` (name); `concept-updated` field `name` plus `core-nodes-renamed` `nodes:[superset]` | only the superset is listed; the header is missing |
| 4 | firmware element `kept` for drift (json), nobody edited it; `graph add-to-concept` `membership-added` from an own set, `node:<element>` | `count: 1`, "last changed by the owner (graph add-to-concept)" |

Cases 1–3 are blocking finding 1 and case 4 is non-blocking finding 1.

## Spec adherence

| AC | Tests | Result |
|---|---|---|
| AC-1 the stop | RS1, RS2, RE1 (writes nothing: graph compared before and after) | Passes for the edits the counting rules see. **Not met for a firmware concept edited by `graph update-concept`** (blocking 1). |
| AC-2 the list | FE1–FE3, FE10, FE12, RE1, FR6 | Passes. A concept rename lists the core nodes but not the header (blocking 1). |
| AC-3 undo | RS3 | Passes |
| AC-4 no edits, no change | RE1 step 1 (a), FE4 + RE2 (b), FE5–FE8 + RE2 (c), RS4 | Passes. Over-counts one AC-4 (c) case (non-blocking 1). |
| AC-5 dry run | RS5 | Passes |
| AC-6 the page | FR6, FR7 | Passes |
| AC-7 boot install | BK1–BK3, RS6, RS7, RE3 | Passes. The script writes its marker on the skipped answer, logs one line, runs the migrations after, and never waits on the owner. |
| AC-8 untouched | RS10; `git diff --stat origin/staging...HEAD -- src/firmware/` is empty | Passes |

- [ ] Every acceptance criterion has a passing test. Each AC has one, but AC-1 and AC-2 hold only for part of the story's definition of a firmware edit (blocking 1).
- [ ] No criterion is silently dropped. The story counts "a change to a firmware node's name, its JSON, its tags, or its concept's properties or schema" (story line 37). A firmware concept's name, plural, slug or description, changed through `graph update-concept`, isn't counted.
- [x] No behaviour added that isn't in the story. The extras are the openapi docs, the dismiss button and the keep-failure wording: all are deviations, all are audited below, and none adds behaviour.

## ADR adherence

- [x] **Decision 1 / sub-choice 1a.** `_edits.js` builds the target as seed-firmware does, calls `readState` and `plan` in-process with no `take`, and takes no lock. It answers none for: no assistant key, target problems, `state.held`, `state.last === null`, and a thrown `address-held`. Candidates are the kept nodes with a key and the kept relationships whose ends have keys. The query is the ADR's, with the test plan's `size([…]) > 0` form, `coalesce(c.keys, [])` and aliased columns. Unreadable `changes` are skipped. The answer has the ADR's shape, order, `first` default of 20, and `last`. **It implements the ADR's node rule exactly. The rule itself misses `concept-updated`** (blocking 1).
- [x] **Decision 2 / sub-choice 2a.** The order is local trust (`installRoute.js:150`), the inputs (`:154`, 400 `bad-request`), the lazy-required edits read (`:160`), a throw to `answerFailure` with 500 `edits-unreadable` and a fixed sentence (`:163`), then 409 `firmware-edited` (`:170`) or the keep branch (`:169`), else as today. A dry run with edits adds `edits` (`:179`). `dryRun` is read with `handleFirmwareInstall`'s own defaults and truthiness (`src/firmware/install.js:1510`), so no body can pass the stop as a "dry run" and still write. The keep branch reuses the factored `seedFirmware()` (the same `callOperation` as the caller), and `afterResponse` is kept. RS11 shows that requiring the route loads neither the operations module nor `_edits.js`.
- [x] **Decision 3.** `tools/firmware-on-boot.sh:81` posts `{"keepFirmwareEdits":true}`. Line 86 logs the ADR's line on `"skipped":"firmware-edits"`. The marker, retries and migrations are unchanged. The route's 200 body starts `{"success":true,"skipped":…` (insertion order), so the script's prefix match holds.
- [x] **Decision 4.** `ui/src/api/firmware.js:41-42` attaches `code` and `edits`. The page shows the stop panel on `firmware-edited` (`FirmwareExplorer.jsx:255`), with its words in `FIRMWARE_REINSTALL_COPY`, no undo control, and the button still usable.
- [x] **Amendment 1.** `LISTED` holds six files and FL1 asserts six. STACK's bullet and BIBLE §7's paragraph say "Six files" and name `_edits.js`. DR7 and DR8 follow.
- [x] **Docs (BIBLE §7, the API table, STACK, openapi) against the code.** The §7 bullet's inputs, codes, the 20 cap and the boot keep match the code. The amended boot line keeps "runs today's signing install", which DR6 holds. The API row matches. The openapi 400, 409, 500 and 200 descriptions match. One clause is missing (non-blocking 3). §7's "reads the edits it would undo" overstates until blocking 1 is fixed.
- [x] No new dependencies; no `package.json` change.
- [x] Layering: the helper lives beside `_seed.js` under the lifecycle catalog (`_`-prefixed, so the loader skips it), and the route requires it lazily.

## Concept-graph integrity

- [x] Handles: none built. `_edits.js` resolves the SBA pubkey at runtime (`_concepts.assistant()`). No literal pubkey in `src/`, `ui/` or `tools/`.
- [x] Firmware reinstall: not needed. No concept definition changes (ADR Consequences).
- [x] Orientation: the helper reads seed-firmware's own state and plan, not BIBLE.

## Things tests can't catch

- [x] No secrets in committed files.
- [x] No leftover debug logging, `console.*`, TODOs or commented-out code in the diff.
- [x] **Failure answers.** The edits-read throw and the keep-branch throw answer fixed sentences through `answerFailure` (`installRoute.js:163`, `:130`; RS9 holds that the error's words don't leak). On a non-200, the keep branch passes on seed-firmware's own operation answer text (`:136`), as the existing `notWritten` branch does. Those are `callOperation`'s public failure words, not raw throws.
- [ ] **Edge cases.** One real gap: blocking 1. `readFirmwareEdits`' own early returns aren't tested directly (non-blocking 4).
- [x] **Concurrency.** The ADR accepts the window between the read and the older install (Consequences). There is no new race beyond it.
- [x] **Input validation.** Both inputs must be booleans and not both true, else 400 (RS8). `null` counts as not a boolean, and that is consistent with "absent or a boolean".

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint/typecheck/build tooling.

## Deviations (Implementer) — audited

1. **The local-trust suite's `_edits.js` stand-in.** Justified. It is test-only, and the diff confirms no assertion changed.
2. **No UI rebuild.** Justified. `public/kg/assets` was last touched in 71ae7237f (2026-04-14). `Dockerfile:127` runs `npm run build` in `ui/`, and `ui/vite.config.js:126` writes `../dist` (gitignored). The ADR's note was stale.
3. **"and N more not shown".** Copy only. No PRD style guide binds it, and FR6 matches `\b1 more\b`. Acceptable.
4. **A dismiss button on the stop panel.** It clears the panel and undoes nothing. It mirrors the error panel. Acceptable.
5. **The keep-branch failure's words and shape.** The code (`list-not-written`) and the status (500) are what the ADR says. The words change because "Firmware was installed" would be false here. The body carries `edits` instead of `install`, since no install ran. This is a small answer-shape change, but it is justified and the boot script treats it as any failure. It should be written into the ADR amendment that blocking 1 needs anyway (non-blocking 5).
6. **The openapi additions.** Justified. They document the new inputs and answers. The 409 keeps FR14's three schema fields.
7. **Amendment 1.** Ratified by the owner, per the ADR's status line. Implemented as amended.

## Findings

### Blocking

1. **`src/operations/catalog/lifecycle/_edits.js:99` (rule from ADR 0001 Decision 1, `…/0001-reinstall-stops-for-firmware-edits.md:121`). A firmware concept edited through `graph update-concept` is never counted, so the reinstall doesn't stop and the older install silently undoes the edit.**

   What update-concept records:
   - It records `{ change: 'concept-updated', concept: <header key>, field, was, now }` (`src/operations/catalog/graph/update-concept.js:182`). The header's key sits in `concept`, not `node`.
   - It changes the header's name, its JSON, and its `slug` and `description` tags (`:139-175`). So seed-firmware's plan reports the header `kept`.
   - The query does find the entry, since `keysOf` puts `concept` into `keys` (`src/operations/changes.js:176`). But `editsOf` reads only `c.node` and `c.nodes`.

   What follows, per the probe above:
   - A description, slug or plural change counts as nothing.
   - A rename stops only through `core-nodes-renamed`'s `nodes`, and lists the core nodes without the header.

   Why it blocks:
   - The story's definition includes a firmware node's name, JSON and tags (story line 37).
   - The epic spec puts update-concept under the `firmware-concept` guard that story b unlocks (`docs/loom/A12.15.md:15`; design spec line 85: "a firmware concept's schema, properties, names and existence").
   - The spec says story a "lands first so that no reinstall can silently undo a firmware edit, from the moment story b lets anyone make one" (`docs/loom/A12.15.md:71`).
   - With this gap, from story b on, the Settings reinstall and the boot install both see "no edits". Both run the older install, which puts firmware's names and description back. That is the invariant-4 / BIBLE §30 loss this story exists to prevent.
   - Story d's restore control reads the same helper (`docs/loom/A12.15.md`, "One read answers what the edits are"), so it would miss these edits too.

   **Asked change:**
   - Kick back to the Architect for an ADR 0001 amendment, ratified by the owner, so that a `concept-updated` change counts its `concept` (the header) as a node.
   - The Tester then adds FE cases: a description-only change, a slug-only change, and a rename that lists the header with its core nodes.
   - Then the Implementer implements it.
   - Recommended: a guard case that lists every change kind a graph operation records against an existing node, and how each is counted. Then the next operation that names a node outside `node`/`nodes` fails a test instead of slipping through.

2. **`engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md:197`. Amendment 1 replaced the accepted ADR's `## Out of scope` heading instead of being inserted before it.** The heading was at line 197 on staging. The six out-of-scope bullets (now lines 213–218: the safety switch, story 4's restore, the `GraphChange.keys` index, locking graph writes, edits outside the operations, and changing seed-firmware or the older install) now sit headless under Amendment 1. The ratified record now reads as if the owner's Amendment 1 ruling decided them. **Asked change:** restore `## Out of scope` above line 213, or move Amendment 1 below the Out of scope section. Change no other words.

### Non-blocking

1. **`src/operations/catalog/lifecycle/_edits.js:99-100`: the node rule over-counts.** Any graph change that names a kept node in `node` or `nodes` counts it, including changes that don't alter what seed-firmware compares:
   - `membership-added` / `membership-removed`'s `node`;
   - `copies-set` / `copies-removed`'s `nodes`;
   - `enumeration-*`'s `nodes: [concept]`;
   - `field-marked`.

   So a firmware element with the older installer's drift, which the owner only puts into one of their own sets, stops the reinstall. The list then says the owner last changed it (probe case 4). That fails safe: the stop fires and nothing is lost. But it contradicts the story's "differences the older installer left with nobody editing anything" (AC-4 (c)) and blames the drift on the owner. It is ADR-conformant, since Decision 1 says "`node` … or `nodes`". **Suggestion:** have the same amendment narrow the node rule to the changes that alter a node's name, JSON or tags (an allowlist), or at least drop the membership changes' `node`.
2. **`test/operations/firmware-files-readers.test.js:64-71`: the header now reads wrong.** The sixth-file block was inserted inside story 120's block. Its "FL1 as above, at 6" (`:68`) is followed by story 120's own "FL1 as above, at 5" (`:71`), which now reads as the current state. **Suggestion:** move the inserted lines after story 120's FL10 line.
3. **`src/api/openapi.yaml:3531`: the 200 description misses one case.** It documents the keep answer's shape but not that a dry run with edits gains `edits` (ADR Decision 2.5, AC-5). **Suggestion:** add one clause.
4. **`src/operations/catalog/lifecycle/_edits.js:129-150`: `readFirmwareEdits`' early returns aren't tested directly.** These are: no assistant key, target problems, `state.held`, a thrown `address-held`, and no candidate keys. RE1's first step covers `state.last === null` only. Each early return falls back to today's behaviour, as the ADR says, so a regression would be quiet. **Suggestion:** add one RE- or FE-level case for the held address and the missing key.
5. **ADR record of deviation 5.** The keep-branch failure carries `edits` where Decision 2.4 implies today's `install`. **Suggestion:** write it into the amendment that blocking 1 needs, so the ADR matches the answer shape.
6. **`src/operations/catalog/lifecycle/_edits.js:91`: `last` ties.** Two counting entries with the same `at` keep whichever the unordered query returned first, so `last.entry` and `operation` can vary between runs. `graph batch` already makes its steps' `at` strictly increase, so only separate writes in the same millisecond tie. **Suggestion:** break ties by entry id.

### Harness friction *(anything the process itself got wrong this story — stale doc, wrong port/path, contradictory instruction; each becomes an OPEN.md row, type `meta`)*

1. **ADR 0001's implementation notes told the Implementer to rebuild `public/kg/assets` "as the repo carries the built bundle".** That folder is a stale bundle from 2026-04-14. Deploys build `ui/` into `dist/`. The Implementer caught it (deviation 2). The note came from the Architect's own assumption, not an orientation doc, so I am not proposing a ledger row for it.
2. **Local scoped gates.** On this Mac, `failure-answers-walk` fails while `~/.tapestry/lmdb` exists. It passes with an empty `HOME`, as `describe-node` DN13/DN18 do. `mcp-server` fails without `clients/mcp/node_modules`, which no checkout here has. Neither is a repo defect. Each costs a reviewer a diagnosis per gate. Candidate: the local safe wrapper sets an empty `HOME`, and the scoped-gate note lists `mcp-server`'s extra install.

## Verdict
**CHANGES_REQUESTED**

The route, the boot script and the page do what ADR 0001 says, and every test passes. But the ADR's counting rule, implemented faithfully, doesn't see edits to a firmware concept's names, slug or description made through `graph update-concept`. Story b unlocks exactly those edits. So once story b lands, the stop this story exists for would let the older install undo them silently. Blocking 1 needs an owner-ratified ADR amendment, a test and a fix. Blocking 2 is a one-line restore of the accepted ADR's lost heading.

The independent pre-commit check (workflow 5, optional) was not applied.

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. (Not applicable: CHANGES_REQUESTED. The coordinator owns the story's status and links.)
- [ ] Completion detection: not applicable on CHANGES_REQUESTED.

## Round 2

**Date:** 2026-12-19
**Diff:** `git diff 9b4ea1016..HEAD`, three commits:
- f4a9c4e55: ADR 0001 Amendment 2, and the `## Out of scope` heading restored;
- a9431adde: the failing tests FE13–FE19 and the change to FE6;
- 6b9335c3b: the fixes in `_edits.js`, BIBLE §7, openapi and the readers suite's header, and the test plan.

The rest of the story's diff is unchanged since round 1. I checked each fix as a fresh claim (roles/reviewer.md item 10), including wording that echoes round 1's suggestions.

### Quality gates (round 2, run by reviewer)

- [x] **Scoped gate.** Same selection as round 1: 94 top-level suites plus the 267 under `test/operations/`. `npm run gate:status`:

  > `20261220T030914Z-59393-7926 [a12-15-a-review-r2] started 2026-12-20T03:09:14.169Z on 6b9335c3+dirty — FAIL, exit 1, 6440 passed, 39 failed, 121 skipped, 362/362 suites; failed: mcp-server, router-stream-limit-on-connect, failure-answers-walk`

  The same three suites fail as in round 1, from the same environment causes, and none from this diff. Seven more cases pass than in round 1: FE13–FE19. (`+dirty` is the `node_modules` symlink, which is gone again.)

  **A correction to round 1's account:** 30 of mcp-server's 35 failures say `clients/mcp/node_modules is missing`. The other 5 are the same missing package seen from the child: `Cannot find package '@modelcontextprotocol/server'`, and cases that then saw no requests or sign-ins.
- [x] **`safebin:` lines:** the same three `safebin: docker refused` lines, from `return-the-four-on-every-read-surface`'s live checks H1–H5, which skipped. None elsewhere.
- [x] **Suites alone** (safe wrapper, no `safebin:` line):
  - `lifecycle/firmware-edits`: 19 passed, 0 failed
  - `firmware-install-stops-for-edits`: 14 passed, 0 failed
  - `firmware-files-readers`: 10 passed, 0 failed
  - `firmware-reading-docs`: 11 passed, 0 failed
- [x] **`bash scripts/harness-lint.sh`:** clean (run after this section was added).
- [x] **The Implementer's fix-round gate record exists.** `tmp/gate-runs/20261220T025518Z-62362-b8ed.json` reads 5,274 passed, 3 failed, 70 skipped over 310 suites, at a9431adde with 5 files dirty, which is the fix before its commit, as the test plan says.

### The test plan's new claims, re-derived

- **Before the fixes.** I ran HEAD's FE suite over round 1's `_edits.js` (from 9b4ea1016), then restored the file and compared it byte for byte. Result: 14 passed, 5 failed: FE13, FE14, FE15, FE16 and FE18. FE18 names `concept-updated`, the four membership and enumeration kinds, and `misfit-tolerated`. FE17 and FE19 pass. This matches the plan.
- **The bite table.** I re-ran all eight rows with my own scratch edits: back up the file, edit it, run the suite, restore it, `cmp` (identical). The scratch file under the graph catalog was removed. Every row matches the plan:

  | Guard taken out of `_edits.js` | Cases that fail |
  |---|---|
  | `concept-updated`'s `concept` (`:114`) | FE13, FE18 |
  | the `continue` after a relationship change (`:112`) | FE14, FE18 |
  | `misfit-tolerated` in `NOTHING` (`:43`) | FE15, FE18 |
  | the tie-break by id (`:100`) | FE16 |
  | the assistant key check | FE19 |
  | the held-address check | FE19 |
  | the `address-held` catch | FE19 |
  | a scratch `src/operations/catalog/graph/_zz-review-scratch.js` recording `change: 'review-scratch-kind'` | FE17 |
- **Round 1's probe, run again.**
  - A description-only change and a slug-only change now each list the header.
  - A rename lists the header and its superset.
  - The drifted element put in an own set counts nothing.

### Round-1 findings

| Round 1 | The fix | Verified |
|---|---|---|
| Blocking 1, `concept-updated` | Amendment 2 item 1; `_edits.js:114`; FE13, FE18 | Resolved for `concept-updated`. See round-2 blocking 1 for a node the rule still can't see. |
| Blocking 2, the lost heading | `## Out of scope` restored above the bullets (ADR line 227) | Resolved |
| Non-blocking 1, over-counting | Item 2: a relationship change's `node` and `nodes` no longer count (`_edits.js:109-113`). Item 3: `misfit-tolerated` counts nothing. Item 4: `copies-*`, `field-marked`, `field-unmarked` and `properties-set-aligned` still count. | Resolved where narrowed, and reasoned and recorded where kept. Item 4's choice fails safe; acceptable. I checked item 2's premise against each writer that names a node in a relationship-shaped change (list below). It holds for those writers. |
| Non-blocking 2, the readers header | The story's block moved after story 120's (`firmware-files-readers.test.js:82-86`) | Resolved |
| Non-blocking 3, openapi | The 200 now says a dry run with edits adds `edits` | Resolved; matches `installRoute.js:179` |
| Non-blocking 4, the early returns | FE19, with all three returns bite-checked | Resolved |
| Non-blocking 5, deviation 5 | Amendment 2 item 7 | Resolved. Matches `installRoute.js:125-147`; `answerFailure` defaults to status 500 (`src/lib/answer-failure.js:182`). |
| Non-blocking 6, ties | Item 6; `_edits.js:100`; FE16 in both orders | Resolved |

Item 2's premise, writer by writer:
- **add-to-concept** records each JSON and tag write as its own change: `section-added`, `tag-added`, and `field-changed` for wordTypes (`add-to-concept.js:218`, `:258-303`).
- **move-element** records `tag-removed` and `tag-added` (`move-element.js:336-340`, `:364-367`).
- **remove-from-concept** records `section-removed`, `tag-removed` and `field-changed` (`remove-from-concept.js:158-212`).
- **create-element** makes a new node.
- **enumerate and unenumerate** write only the link; the schema doesn't change (`enumerate.js:13`, `:127-131`; `unenumerate.js:91-100`).

### Amendment 2's factual claims

- **Item 1, "No other change kind names a node it changes outside `node` and `nodes`."** It holds literally:
  - The headers that property, schema, membership, section, field-mark and misfit changes name in `concept` aren't written by those writes.
  - The parent that `element-created` and `set-created` name in `from` isn't changed.
  - `item-adopted`'s `element` is written by the sub-writes, whose own changes it carries.

  But the sentence's source, "the review's sweep of `src/operations/catalog/graph/` found none", is not mine: round 1 made no such sweep or claim (round-2 blocking 1, last bullet).
- **Item 2, "a write that changes a node's JSON or tags records that in a change of its own."** It is true for the relationship-shaped writes, and false for the property writes' tree graph (round-2 blocking 1).
- **Item 3, `misfit-tolerated` "writes nothing of its own".** It holds. Each of its three writers records the write's own change beside it: add-to-concept at `:296-304`, update-node at `:450-458`, create-element at `:261-265`. A call that changes nothing records no entry. The list "(`field-changed`, `section-added`, `membership-added`)" leaves out create-element's `element-created` (non-blocking 1).
- **The KINDS table.** It holds 32 kinds. My own scan of the graph catalog finds exactly those 32 recorded kinds, and none more. I checked each class against its writer:
  - The relationship-shaped kinds (`relationship-*`, `set-*linked`, `membership-*`, `enumeration-*`) each hold `type`, `from` and `to`.
  - The two deletions are `node-deleted` and `concept-deleted`.
  - `misfit-tolerated` and `item-adopted` are records whose writes are carried by other changes.
  - `concept-updated` names the header as `concept`.
  - The rest name the node they write, or a node made new.
- **FE17's patterns.** They find every kind the graph catalog records today. My wider scan found none of these: a `change:` value that isn't a single-quoted literal, a shorthand `{ change }`, or a kind in double quotes or a template. The one exception is `_properties.js:996`'s `entry` helper, which FE17's `entry('` pattern covers. Graph operations record no kind built outside the graph catalog: graph adopt records through `import/_letters.js`, but that writes its own entry as `import nostr` (`_letters.js:39`), and the read leaves that out. There is a blind spot for the future (non-blocking 2).

### BIBLE and OpenAPI

- **BIBLE §7, lines 451–452.** These match `_edits.js:108-115`: `node` and `nodes`, `concept-updated`'s `concept`, a relationship by type and both ends, the relationship change's end not counted, and the tolerated misfit not counted. "names as changed" overstates while round-2 blocking 1 stands.
- **`src/api/openapi.yaml:3531-3533`.** Matches the code.

### Anything the round broke

Nothing found:
- The story's suites and the scoped gate pass, apart from the three environment failures above.
- harness-lint is clean.
- The tree matches HEAD after every scratch edit.
- The new `continue` (`_edits.js:112`) means a relationship-shaped change never counts a node. That is intended (item 2), and FE14 and FE18 hold it.

### Findings (round 2)

#### Blocking

1. **`src/operations/catalog/lifecycle/_edits.js:108-115`, with ADR 0001 Amendment 2 item 2 (`0001-reinstall-stops-for-firmware-edits.md:217`). Every property write can rewrite the concept's property tree graph, and no change names it, so the stop can't see that edit.**

   What the code does:
   - All six property writes run `commit` (`_properties.js:766`): add-property (`add-property.js:120`), update-property (`update-property.js:146`), remove-property (`remove-property.js:128`), set-schema (`set-schema.js:90`), enumerate (`enumerate.js:123`) and unenumerate (`unenumerate.js:87`).
   - `commit` rewrites the tree graph's json tag whenever the property tree's regenerated JSON differs (`_properties.js:910-911`; `treeGraphJson` at `:1044`).
   - Its changes name the property nodes, the schema node and the properties set (`:996-1007`), and never the tree graph.
   - The tree graph is a firmware core node of every firmware concept (`src/firmware/target.js:54-56`, role `propertyTreeGraph`; `:311`). So once rewritten, seed-firmware's plan reports it `kept`.
   - Story b unlocks all six writes for firmware concepts (`docs/loom/A12.15.md:15`; `_properties.js:670`).

   Probe (pure `editsOf`, through the safe wrapper):
   - **(A)** A property write's entry holding `property-changed` and `schema-changed`, with the tree graph kept: the property node and the schema node are listed, the tree graph isn't.
   - **(B)** An enumerate whose catch-up adds one property node of the instance's own and leaves the schema as it was (`enumerate.js:13`), with the tree graph kept: `count: 0`.

   So:
   - (a) When a property write changes the schema, the stop fires, but the list leaves out the tree graph. That is the AC-2 shortfall round 1 found for the renamed header.
   - (b) An enumerate or unenumerate on a firmware concept whose property nodes lag its schema rewrites firmware's tree graph and stops nothing. That is the silent undo invariant 4 rules out.
   - Amendment 2 item 2's premise is false as written, and the owner is asked to ratify it at this gate.

   **Asked change:**
   - Count the concept's property tree graph for the property-write kinds (`property-added`, `property-changed`, `property-removed`, `schema-changed`, `properties-set-aligned`). Each carries `concept`, the header's key. The plan's nodes carry `role` and `concept` (`_seed.js:348`; `target.js:311`), so the header's concept slug finds its `propertyTreeGraph` node.
   - Add FE cases for an add-property shape and an enumerate-with-catch-up shape, add a note to KINDS, and check the bite.
   - Correct item 2's sentence, and have the owner ratify the corrected Amendment 2.
   - If the owner would rather accept the gap, Amendment 2 must say so plainly instead of "a write … records that in a change of its own", with an OPEN.md row that has to close before story b ships.
   - In item 1, replace "the review's sweep of `src/operations/catalog/graph/` found none" with the Architect's own sweep, or drop the attribution. Round 1 made no such claim.

#### Non-blocking

1. **ADR 0001 Amendment 2 item 3 (`0001-…md:218`).** The list of "the write's own change" leaves out create-element's `element-created`. create-element records `misfit-tolerated` too (`create-element.js:261-265`). Add it to the list.
2. **`test/operations/lifecycle/firmware-edits.test.js:344`.** FE17 finds a kind only as a single-quoted literal or `entry('…'`. A kind written in double quotes, as a template, through a ternary (the way `import/_letters.js:714` writes its kinds) or from a variable would pass unclassed. None exists in the graph catalog today. **Suggestion:** add a second check that fails on any `change:` whose value isn't a single-quoted literal, apart from `_properties.js:996`'s helper.

### Verdict (round 2)
**CHANGES_REQUESTED**

Every round-1 finding is resolved or reasoned and recorded. The bite table, the before-the-fix failures and the new BIBLE and OpenAPI words all check out. One blocking finding remains. The property writes' tree graph is a firmware node that story b's unlocked writes change and that no change names. The stop leaves it out of the list on a schema change, and can miss it entirely on an enumerate or unenumerate with catch-up. Amendment 2's claim that every node write is recorded in a change of its own is false for it. Count it, or record the gap plainly, before the owner ratifies Amendment 2.

## Round 3

**Date:** 2026-12-19
**Diff:** `git diff 6b9335c3b..HEAD`. 29aedf0aa only adds round 2's text. The other three commits:
- 4502ce703: ADR 0001 Amendment 2 revised, with item 9 new;
- 5fe4ae7b5: the failing tests FE20, FE18's `property` class and RE4;
- 0a6d2f555: the fix in `_edits.js`, BIBLE §7, FE21, the change to RE4's pick, and the test plan.

I checked each fix as a fresh claim (roles/reviewer.md item 10), including wording that echoes round 2's asks.

### Quality gates (round 3, run by reviewer)

- [x] **Scoped gate.** Same selection as rounds 1 and 2. `npm run gate:status`:

  > `20261220T034832Z-41273-2921 [a12-15-a-review-r3] started 2026-12-20T03:48:32.018Z on 0a6d2f55+dirty — FAIL, exit 1, 6443 passed, 39 failed, 121 skipped, 362/362 suites; failed: mcp-server, router-stream-limit-on-connect, failure-answers-walk`

  The same three suites fail as in rounds 1 and 2, from the same environment causes, and none from this diff: mcp-server 35, router-stream-limit-on-connect's P1–P3, and failure-answers-walk 1. Three more cases pass than in round 2: FE20, FE21 and RE4. (`+dirty` is the `node_modules` symlink, which is gone again.)
- [x] **`safebin:` lines:** the same three `safebin: docker refused` lines, from `return-the-four-on-every-read-surface`'s live checks H1–H5, which skipped. My probes and bite runs printed none.
- [x] **Suites alone** (safe wrapper, no `safebin:` line):
  - `lifecycle/firmware-edits`: 21 passed, 0 failed
  - `firmware-install-stops-for-edits`: 15 passed, 0 failed
  - `firmware-files-readers`: 10 passed, 0 failed
  - `firmware-reading-docs`: 11 passed, 0 failed
- [x] **`bash scripts/harness-lint.sh`:** clean (run after this section was added).
- [x] **The fix round's gate record.** `tmp/gate-runs/20261220T033018Z-15835-62e1.json` reads 5,277 passed, 3 failed, 70 skipped over 310 suites. It ran at 5fe4ae7b5 with 6 files dirty, which is the fix before its commit, as the test plan says. The 3 failures are `router-stream-limit-on-connect`'s.

### The test plan's new claims, re-derived

- **Before the fix.** I ran HEAD's two suites over round 2's `_edits.js` (from 6b9335c3b), then restored the file and compared it byte for byte. FE: 18 passed, 3 failed: FE18, FE20 and FE21. FE18 names the five property kinds. FE20 fails on its first assertion (the enumerate's catch-up, `count: 0`). FE21 was written during the fix, as the plan says, so its failing here is expected. Route suite: 14 passed, 1 failed: RE4. It answered 200, `kept: 8`. This matches the plan.
- **The new bite table.** I ran all four rows with my own scratch edits. For each, I backed up the file, edited it, ran both suites, restored it and ran `cmp`. The file came back identical every time. Every row matches the plan:

  | Guard taken out of `_edits.js` | FE fails | Route suite fails |
  |---|---|---|
  | the tree graph in a property write's names (`:132`) | FE18, FE20, FE21 | RE4 |
  | the headers in the read's keys (`:179`) | FE21 | nothing |
  | the named concept's tree graph, every tree counted instead | FE20 | nothing |
  | the property-write kinds, any kind naming a header counting its tree | FE18, FE20 | not run |

  My first scratch edit for row 3 was malformed: it left `PROPERTY_WRITES.has(…) && [...]`, which spreads `false`, and 17 cases failed. I re-ran it as `trees.size ? [...trees.values()] : []`, and only FE20 failed, as the plan says.
- **Two rows of my own**, to see whether anything holds the role mapping on real plan nodes. If the tree graph's role is misread (`:79`, read as `coreNodesGraph`), or the header's (`:76`, read as `superset`), FE18, FE20, FE21 and RE4 fail. RE4 holds the mapping through seed-firmware's real plan.
- **Rounds 1 and 2's rows, over the new code.** I ran nine rows: the seven from round 2, plus round 1's deletions and own-sections guards. Each fails as listed: FE13/FE18, FE14/FE18, FE15/FE18, FE16, FE19 three times, FE6/FE18 and FE7.
- **RE4 can't guard the read on the installed fixture, and FE21 does.** I checked this through seed-firmware's own plan over the RE suites' installed graph (a scratch probe):
  - The plan keeps 356 relationships: 315 `HAS_ELEMENT`, 36 `IS_A_SUPERSET_OF` and 5 `ENUMERATES`.
  - All 41 firmware headers are an end of one of them, so the read reaches a header's entries without the new keys.
  - The plan keeps 7 nodes before any edit: 4 schema nodes and 3 concept graphs. No tree graph or primary property is among them.
  - FE21's child holds the clean case: an unchanged header, a kept tree graph and no kept relationship. Its first assertion reads the keys the read asked for.

### Item 9 against `_properties.js`'s commit

- **All six writes reach the commit:**
  - add-property (`add-property.js:120`)
  - update-property (`update-property.js:146`, which runs even for an unchanged call)
  - remove-property (`remove-property.js:128`)
  - set-schema (`set-schema.js:90`)
  - enumerate (`enumerate.js:123`)
  - unenumerate (`unenumerate.js:87`)
- **Each of the five kinds carries the header as `concept`.** The `entry` helper writes it (`_properties.js:996`), and `schema-changed` and `properties-set-aligned` write it explicitly (`:1004-1006`).
- **When the tree graph changes, one of the five is recorded.** `treeGraphJson` (`:1044`) builds the tree graph from three things:
  - the slugs and uuids of the schema node, the primary property and the Properties Set, which no property write changes;
  - each node under the primary property;
  - each such node's parent.

  The third input changes only when a node is added or taken out, and that records `property-added` or `property-removed`, as a catch-up or as the write's own change. A node a catch-up would add and the write's own change takes out again ("phantom", `:771`) isn't in the new tree, so it changes nothing.
- **The "not counted" case is real and harmless as stated.** The tree graph's own JSON can be out of the form `treeGraphJson` gives, through an edit or an older install's leftover. A write then rewrites it with no change beside it: for example, an enumerate on a tree already in line. An edit by `graph update-node` names the tree graph itself and still counts. Any earlier property write's entry still counts it through item 9 once it is kept. What's left is a re-derivation from a tree firmware's own entries already describe.
- **The mapping on real plan nodes is right.** Plan nodes carry `role` and `concept` (`_seed.js:348`). The target gives every core node `concept: c.slug` (`src/firmware/target.js:311`). `candidatesOf` maps the header's key, whatever its outcome, to its concept's kept tree graph (`_edits.js:71-91`). The read adds those headers' keys (`:179`). Change entries carry the header in `keys`, since `keysOf` adds `concept` (`src/operations/changes.js:176`). My probe's add-property entry holds the header's key there.
- **But the tree graph isn't the only node the commit rewrites unnamed.** The primary property is a second one. See blocking 1.

### Any other graph write that changes a firmware node unnamed

- **The property writes:** the primary property (blocking 1). The schema node is safe: every one of firmware's 41 schema nodes is wrapped (`{ jsonSchema }`), so `writeCore` rewrites it (`_properties.js:902-911`) only when `docChanged`, and `schema-changed` names it then. The Properties Set's changes are recorded as `properties-set-aligned`.
- **update-concept:** `renameRows` puts every role whose name, tags or JSON it writes into `renamed` (`_concepts.js:1166-1208`). `core-nodes-renamed` names those, and `concept-updated` names the header (`update-concept.js:182-184`).
- **The rest:**
  - defer-sharing, declare-shared and wire-to-shared add the `b` tag as a `tag-added` change naming the header (`_dispositions.js:130`, `:138`).
  - map-fields records `copies-set`; unmark-field records `copies-removed` and `field-unmarked`; mark-field writes only the mark relationship.
  - delete-set's changes are `node-deleted` (`_removal.js:314`), and adopt carries its sub-writes' changes beside `item-adopted` (`_adopt.js:283`).
  - Round 2 already checked add-to-concept, move-element, remove-from-concept and create-element.

### Round-2 findings

| Round 2 | The fix | Verified |
|---|---|---|
| Blocking 1, the tree graph | Item 9; `_edits.js:50`, `:71-91`, `:129-133`, `:177-179`; FE18, FE20, FE21, RE4 | Resolved for the tree graph: the code, the tests and the bite table all check out. Item 1's attribution is fixed: "review round 2 confirmed it" is accurate, since round 2 found the sentence held literally. But the same commit leaves the primary property unnamed (blocking 1 below). Items 1, 2 and 9 now claim the tree graph is the only such node. |
| Non-blocking 1, `element-created` | Item 3 lists it | Resolved |
| Non-blocking 2, FE17's blind spot | Item 5 and the FE suite's header name it; no second check added | Accepted as recorded. Round 2 found no kind built that way today, and nothing in this round adds one. |

### BIBLE

- **§7, line 451.** "A property write also counts its concept's property tree graph, which it rewrites without naming it." That is accurate for the tree graph, and matches `_edits.js:129-133`. It is incomplete while blocking 1 stands: the bullet's "reads the edits it would undo" misses the primary property.

### Findings (round 3)

#### Blocking

1. **`src/operations/catalog/lifecycle/_edits.js:71-91` and `:129-133`, with ADR 0001 Amendment 2 items 1, 2 and 9 (`0001-reinstall-stops-for-firmware-edits.md:216`, `:217`, `:224-230`), and BIBLE.md:451. Every property write on a firmware concept also rewrites the concept's primary property, a firmware core node, and no change names it. The stop leaves it off the list, and Amendment 2 tells the owner it is the tree graph alone.**

   What the code does:
   - The commit's `kept` list begins with the primary property (`_properties.js:781`).
   - `rewritten` takes the primary property whenever its JSON differs from `jsonFor`'s (`:784`).
   - `jsonFor` rebuilds the primary property's `property` from its piece and its children (`:748`, with `viewOf` at `:299-306`), and the loop at `:880` writes it.
   - So the primary property changes when a top-level child is added or taken out, when a top-level child's type changes, when the section's own keys change (title, description, required), and on the first write's catch-up. Before that first write, a firmware primary property holds create-concept's form with no `schema` (`_concepts.js:361-377`).
   - The changes at `:996-1007` name the property nodes, the schema node and the Properties Set, and never the primary property.

   Probe (scratch, through the safe wrapper; not committed). The RE suites' installed graph, with the firmware-concept refusal (`_properties.js:670`) and the element-fits-schema check lifted in a child, which is story b's world. Then one real `graph add-property` through the route, then the real reinstall route:
   - **On node-type.** seed-firmware's plan newly keeps three nodes: the schema node, the primary property and the tree graph. The entry names only the schema node. The reinstall answers 409 `firmware-edited` with `count: 2`, listing the tree graph and the schema node. The primary property isn't there.
   - **On every firmware concept the write accepts** (36 of 41; 5 refuse `not-wrapped`). 105 nodes are newly kept: 33 schema nodes, 36 primary properties and 36 tree graphs. The other 3 schema nodes were already kept as the older installer's leftovers. The reinstall's count is 72: the 36 schema nodes and the 36 tree graphs. None of the 36 primary properties is named or counted.

   So:
   - **(a) AC-2 fails** for every property write on a firmware concept once story b ships. The list should hold each firmware edit, but it says 2 where the older install would put back 3. That is the shortfall round 2 found for the tree graph in its part (a).
   - **(b) Amendment 2 states three false premises**, and the owner is asked to ratify it at this gate:
     - item 1: "One node is changed with no change naming it at all: item 9";
     - item 2: "The property writes' tree graph is the exception";
     - item 9: the gap it describes.
   - **(c) The 409's own advice can lead to a silent undo.** This is reasoned, not run. The answer offers `take` (`seed-firmware.js:87` takes kept nodes by key or address). Suppose the owner takes back exactly the two listed nodes. The primary property stays edited, and nothing counts it: the tree graph is no longer kept, so item 9 finds nothing. The next reinstall's older install would put it back with no stop.

   In every case I could build from property writes alone, the stop itself still fires: the primary property changes beside the schema node or the tree graph. (A rewrite with no change recorded at all is the primary property's own "not counted" case: a catch-up where only `rootChanged` holds, `_properties.js:722`. It re-derives the node from firmware's own schema, so it is harmless in the way item 9's tree-graph case is.)

   Round 2 should have caught this. Its blocking 1 read the same commit (`:766`, `:910-911`, `:996-1007`) and looked only at the tree graph.

   **Asked change:**
   - Count the concept's primary property for the same five kinds, through the same lookup: the plan node with role `primaryProperty` and the header's concept slug, when kept.
   - Or have the commit record it, which item 9's last bullet weighs for the tree graph.
   - Extend FE20 and FE18's `property` class to hold it, and RE4 (or a sibling) to hold it on the real plan. Re-run the bite.
   - Correct items 1, 2 and 9, and BIBLE §7:451, to name both nodes. Add the primary property's catch-up-only rewrite to item 9's "Not counted".
   - Have the owner ratify the corrected Amendment 2.
   - If the owner would rather accept the gap: Amendment 2 must say plainly that the primary property is left off the list, and an OPEN.md row must close before story b ships.

#### Non-blocking

1. **ADR 0001 Amendment 2 item 9, "Over-counting" (`0001-…md:228`).** It names `schema-changed` and `properties-set-aligned` as kinds that may come with the tree graph unchanged. `property-changed` never changes it: `treeGraphJson` reads only places, slugs and uuids (`_properties.js:1044-1066`), and a changed property keeps its place. So an entry holding only `property-changed`, such as a description change, becomes the tree graph's `last` without having changed it. That touches AC-2's "when it was last changed". It fails safe for the stop, and on this fixture no tree graph is an older-installer leftover. **Ask:** name `property-changed` in that bullet. Once blocking 1 is fixed, keep it in `PROPERTY_WRITES`, since a type change does rewrite the primary property's view.

### Verdict (round 3)
**CHANGES_REQUESTED**

Round 2's blocking finding is resolved for the tree graph. The code, FE20, FE21 and RE4, the four-row bite table, and the test plan's account of why RE4 can't guard the read all check out, and both round-2 non-blocking findings are resolved or recorded. One blocking finding remains, from the same commit: the primary property is rewritten by every property write on a firmware concept, and no change names it. The stop omits it from the list (36 of 36 in my probe). Amendment 2, which the owner is asked to ratify at this gate, says the tree graph is the only such node. Count the primary property, or record the gap plainly, before ratification.

## Round 4

**Date:** 2026-12-19
**Diff:** `git diff ec9102d95..HEAD`. ec9102d95 is round 3's text, unedited. The three commits:
- d79ed87b9: ADR 0001 Amendment 2 item 9 revised, items 1 and 2 and the status line updated;
- 2e568e234: FE18, FE20, FE21 and RE4 extended to the primary property, written before the fix;
- f74ea9abb: the fix in `_edits.js`, BIBLE §7, and the test plan's table and gate record.

I checked each fix as a fresh claim (roles/reviewer.md item 10), including wording that echoes round 3's asks.

### Quality gates (round 4, run by reviewer)

- [x] **Scoped gate.** Same selection as rounds 1 to 3. `npm run gate:status`:

  > `20261220T041422Z-63877-1008 [a12-15-a-review-r4] started 2026-12-20T04:14:22.572Z on f74ea9ab+dirty — FAIL, exit 1, 6443 passed, 39 failed, 121 skipped, 362/362 suites; failed: mcp-server, router-stream-limit-on-connect, failure-answers-walk`

  The same three suites fail as in rounds 1 to 3, from the same environment causes, and none from this diff: mcp-server 35, router-stream-limit-on-connect's P1–P3, and failure-answers-walk 1. The counts equal round 3's, since this round extended cases and added none. (`+dirty` is the `node_modules` symlink, which is gone again.)
- [x] **`safebin:` lines:** the same three `safebin: docker refused` lines, from `return-the-four-on-every-read-surface`'s live checks H1–H5, which skipped. My probes and bite runs printed none.
- [x] **Suites alone** (safe wrapper, no `safebin:` line):
  - `lifecycle/firmware-edits`: 21 passed, 0 failed
  - `firmware-install-stops-for-edits`: 15 passed, 0 failed
  - `firmware-files-readers`: 10 passed, 0 failed
  - `firmware-reading-docs`: 11 passed, 0 failed
- [x] **`bash scripts/harness-lint.sh`:** one violation, run after this section was added. L1: the review now ends PASS while the story's Status is still `Approved`. Setting `**Status:** Done` in the review commit clears it (workflows/5-review.md step 11). The coordinator's instructions leave that edit to the coordinator. No other violation.
- [x] **The fix round's gate record.** `tmp/gate-runs/20261220T040242Z-12571-68da.json` reads 5,277 passed, 3 failed, 70 skipped over 310 suites. It ran at 2e568e234 with 4 files dirty, which is the fix before its commit, as the test plan says. The 3 failures are `router-stream-limit-on-connect`'s. The case count is unchanged from round 3's record, as expected: this round extended four cases and added none.

### Round 3's probe, re-run

I ran the same probe over the new code (scratch, through the safe wrapper; not committed). It uses the RE suites' installed graph, lifts the firmware-concept refusal and the element-fits-schema check in a child, makes real `graph add-property` writes on every firmware concept, and then calls the real reinstall route. This time I also ran `editsOf` over the resulting plan and every graph change entry, with no cap on the list:
- **Writes.** 36 concepts accepted the write. The other 5 refused `not-wrapped`, as in round 3.
- **What changed.** Seed-firmware's plan newly keeps 105 nodes: 33 schema nodes, 36 primary properties and 36 tree graphs.
- **What the stop counts.** The reinstall answers 409 `firmware-edited` with `count: 108`. `editsOf` gives the same 108: 36 schema nodes, 36 primary properties and 36 tree graphs. The extra 3 schema nodes were already kept before the writes, and now each has an entry naming it.
- **Nothing is missed.** Every newly kept node is counted (round 3: 72 of 105).
- **What stays uncounted.** Four nodes were kept before any write: the 3 concept graphs and word's schema node, which the older installer left and nobody edited. Leaving them out is Decision 1's design.

### The new claim: no other node of a firmware concept's property tree is firmware's

It holds, for the active firmware and the two versions beside it.

**Check 1, the firmware target.** I built `buildTarget` over the RE suites' firmware copy (a scratch script):
- It has 460 nodes. 41 are labelled `Property`, all of them role `primaryProperty`.
- Its only `IS_A_PROPERTY_OF` relationships are the 41 from each primary property to its schema node.
- The tree read (`TREE_KEYS`, `_properties.js:504-506`) walks `IS_A_PROPERTY_OF` into the primary property from nodes labelled `Property`. Nothing in the target can be reached that way.
- The 41 nodes z-tagged with the `property` concept's header are the 41 primary properties.
- No element has `property` among its word types.

**Check 2, pass 2.** Pass 2 (`src/firmware/target.js:449-476`, ending before the community references at `:478`) folds each schema into the primary property's JSON and makes no node.

**Check 3, the firmware folders.**
- `firmware/active/concepts/property/` holds only `concept-header.json` and `json-schema.json`.
- `primary-property/manifest.json` lists no elements.
- `IS_A_PROPERTY_OF` appears in `firmware/active` only in the relationship-type element `property-membership.json` and in two graph-rule elements that name it.
- `firmware/versions/` (v0.0.1, v1.0.0) and `firmware/versions-grapevine/` ship no property node either.

**Check 4, the probe.** The probe agrees: the only roles newly kept are `jsonSchema`, `primaryProperty` and `propertyTreeGraph`.

### The test plan's claims, re-derived

- **Before the fix.** I ran HEAD's two suites over round 3's `_edits.js` (from 0a6d2f555), then restored the file and compared it byte for byte. FE: 18 passed, 3 failed: FE18, FE20 and FE21, each for want of `kq`. FE18 names the five property kinds, each counting only 2. RE4 fails with `count: 1`, the tree graph alone. This matches the plan.
- **The bite table.** I ran all six rows with my own scratch edits. For each, I backed up the file, edited it, ran the suites, restored it and ran `cmp`. The file came back identical every time. Every row matches the plan:

  | Guard taken out of `_edits.js` | FE fails | Route suite fails |
  |---|---|---|
  | both rewritten nodes in a property write's names (`:136`) | FE18, FE20, FE21 | RE4 |
  | the headers in the read's keys (`:183`) | FE21 | nothing |
  | the named concept's nodes, every concept's counted instead | FE20 | nothing |
  | the property-write kinds, any kind naming a header counting its nodes | FE18, FE20 | not run |
  | the primary property (`REWRITTEN` holding the tree graph only, `:52`) | FE18, FE20, FE21 | RE4 |
  | the tree graph (`REWRITTEN` holding the primary property only) | FE18, FE20, FE21 | RE4 |

  I also ran my own header-role row from round 3. It fails FE18, FE20, FE21 and RE4. I re-ran five older rows over the new code, and each fails as listed: concept-updated (FE13, FE18), the relationship `continue` (FE14, FE18), the tie-break (FE16), the held address (FE19) and deletions (FE6, FE18).

### Item 9 and the BIBLE against the code

- **"The gap"** (`0001-…md:225-229`) holds:
  - `jsonFor` rebuilds the root's `property` (`_properties.js:744-751`), and `kept` and `rewritten` take the root (`:781-784`).
  - `planFor`'s `added`, `changed` and `removed` are filled only in `walk` over children (`:469-494`), so the root is never in them; `rootChanged` is a flag that no change records.
  - The line refs are right.
  - One nit: see non-blocking 1.
- **"The rule now"** matches `_edits.js:52` and `:75-86`. Both roles map to the header by concept slug, each when kept. FE21's plan keeps both under one header, and `trees` holds them as a list.
- **"Over-counting"** now names `property-changed` (round 3's non-blocking 1). Resolved.
- **"Not counted"** names both nodes. That case is real and harmless, as round 3 found for the tree graph. For the primary property it is a catch-up where only `rootChanged` holds (`_properties.js:722`): a re-derivation from the schema, which no write changed.
- **Items 1 and 2 and the status line** say "two nodes", "tree graph and primary property" and "rounds 2 and 3". Accurate, with non-blocking 1's nit.
- **BIBLE §7, line 451:** "A property write also counts its concept's property tree graph and primary property, which it rewrites without naming them." This matches `_edits.js:129-137`.

### Round-3 findings

| Round 3 | The fix | Verified |
|---|---|---|
| Blocking 1, the primary property | Item 9 revised; `REWRITTEN` (`_edits.js:52`), `trees` as lists (`:75-86`), the names (`:136`); FE18, FE20, FE21, RE4 | Resolved. The probe counts 108 of 108, the before-the-fix run fails as the plan says, and all six bite rows hold. The "no other property node" claim holds (above). |
| Non-blocking 1, `property-changed` in over-counting | Item 9's "Over-counting" names it | Resolved |

### Findings (round 4)

#### Blocking

None.

#### Non-blocking

1. **Wording left behind by the round.** None of this changes behaviour. **Ask:** fix these in passing.
   - **Item 5 (`0001-…md:220`)** still describes KINDS' class as "a node and its concept's property tree graph (item 9)". The class now counts the primary property too.
   - **Item 1 (`:216`)** says "Two nodes are changed with no change naming them at all". Item 9's own new bullet says a parent property is rewritten unnamed as well. "Two firmware nodes" would say what is meant.
   - **Item 9's "The gap"** says `jsonFor` rebuilds the root's view "from its children". It also rebuilds it from the section's own keys (title, description, required and `schema`; `viewOf`, `_properties.js:299-306`). The conclusion is unchanged.
   - **`test/operations/lifecycle/firmware-edits.test.js:423`.** FE20's comment still says "the property, the schema and the tree graph", above an assertion of four nodes.
   - **`src/operations/catalog/lifecycle/_edits.js:21`.** The header comment breaks after "a header. When two".

### Verdict (round 4)
**PASS**

Round 3's blocking finding is resolved:
- A property write now counts both nodes it rewrites unnamed, its concept's tree graph and its primary property.
- The real-write probe shows the stop counting every firmware node those writes change (108 of 108).
- The "no other property node is firmware's" claim holds against the target, pass 2 and every firmware folder.
- The before-the-fix run and all six bite rows match the test plan.
- The ADR and BIBLE match the code, apart from non-blocking 1's wording.

Amendment 2, as revised, is ready for the owner to ratify. Per the coordinator's instructions, this round leaves the story's Status line, and any book close-out offer, to the coordinator.

## Round 4 fix check

**Date:** 2026-12-19
**Commit:** ffee2e40f. It fixes round 4's non-blocking 1 and records that Amendment 2 is ratified. I checked each change as a fresh claim. I didn't run the gate, since the commit changes only prose and comments.

| Point | Verdict |
|---|---|
| ADR item 1: "Two firmware nodes" | Fixed |
| Item 5 names the primary property | Fixed. The `property` class now reads "property tree graph and primary property (item 9)". |
| Item 9's gap: `viewOf` and the section's own keys | Fixed. `viewOf` is `_properties.js:299-306`, as cited. One small leftover: the parenthetical lists title, description and required, but `jsonFor` also writes the piece's `type` (through `viewOf`) and the whole piece as `schema` (`:746`). Optional; the rule doesn't depend on it. |
| Item 9's new reason: "`planFor` sets the root's piece without comparing it (`:463`)" | The conclusion holds: `:463` sets the root's piece, and `added`, `changed` and `removed` are filled only in `walk` over children (`:469-494`), so the root is never in them. But "without comparing it" is not literally true. `planFor` does compare the root's piece, at `:496`, to set `rootChanged`; it is a flag that no change records. A new slip, non-blocking. **Suggested wording:** "`planFor` puts only children in its lists; it compares the root's piece only for `rootChanged` (`:496`), a flag no change records". |
| Status line and Amendment 2 heading record the ratification | Fixed. Both say ratified by David at the review gate ("Fix findings first"). Nothing else in the ADR still says "to ratify". |
| FE20's comment names four nodes | Fixed (`firmware-edits.test.js:423`) |
| `_edits.js` header reflowed, no code change | Fixed. A word diff shows only `*` markers moved, lines 31 onward are identical, and `node --check` passes. |

**Checks run** (safe wrapper; the `node_modules` link made for them was trashed after):
- `lifecycle/firmware-edits`: 21 passed, 0 failed.
- `firmware-install-stops-for-edits`: 15 passed, 0 failed.
- No `safebin:` line.
- `bash scripts/harness-lint.sh`: clean. The story's Status is now Done.

**New slips:** one, the "without comparing it" wording above. It is non-blocking and doesn't change the round-4 verdict (PASS).

## Round 4 fix check 2

ec412f8d7 fixes the slip. Each new claim matches `_properties.js`. `viewOf` (`:299-306`) takes the piece's type, title, description and required list, and `:746` adds the piece as `schema`. Only `walk` (`:469-494`) fills `planFor`'s lists. `:496` compares the root's piece only to set `rootChanged`, which `:722` uses to decide whether a catch-up runs, and no change records it. Nothing new slipped, and the round-4 verdict stays PASS.
