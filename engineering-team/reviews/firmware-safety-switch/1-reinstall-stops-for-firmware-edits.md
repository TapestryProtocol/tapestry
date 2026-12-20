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
