# Review: Story 4 — Adopt an item of a watched DList: rank, dedupe and the two paths

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-09
**Diff:** `git diff d4ed7e85c..HEAD` (HEAD `405f3ddb4`), branch `feat/dlist-watchlist`. Two commits under review. The story `80c2f477e` and ADR `d4ed7e85c` commits were approved at their gates.
- `3082635a1`: the test plan, the failing tests (`adopt.test.js` AD1–AD44, `adopt-agent-through-cli.test.js` XA1), the helpers `adoptGraph.js` and `rankFake.js`, the harness and external-CLI hooks, the five catalog-count pins moved to 68, and ADR Amendment 1;
- `405f3ddb4`: the implementation (`adopt.js`, `_adopt.js`, `_rank.js`), the exports of `ownerKey` and `winnerOf`, the widened change-entry `path`, the catalog row, ADR Amendment 2, the cross-note in `graph-operations-foundation/0004`, and W1's named exception in `test/operations/write-path.test.js`.

**Against:**
- story [`4-adopt-an-item-of-a-watched-dlist.md`](../../stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md): AC1–AC5, the owner's five answers and the Implementer's `## Deviations`;
- ADR [`dlist-watchlist/0004`](../../decisions/dlist-watchlist/0004-graph-adopt-one-transaction-per-item.md): Decisions 1–10, Amendment 1 (Test Design, owner-ratified) and Amendment 2 (the owner's ruling of 2026-12-09 on W1);
- test plan [`4-…test-plan.md`](../../stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.test-plan.md).

**Safety.** This Mac's `tapestry` container is the live agent-memory instance. I ran nothing against it: no full `npm test`, no curl to :7778, no docker. Every node process went through `tmp/dlist-watchlist-4/safe-run.sh`, which puts stub `curl` and `docker` first on PATH, uses a dead Neo4j conf and dead endpoints, and unsets `TAPESTRY_CONTAINER`. No run printed a `safebin:` line. The probes and mutation runs below used a scratch copy of the tree under the session scratchpad, with `node_modules` linked in. Nothing in the repository was edited except this file.

## Quality gates (run by reviewer, not trusted)

- [x] **Scoped gate**, label `dlist-watchlist-4-review`, run through the wrapper with `test/helpers/gateRunner.js`'s `runGate`, 28 at a time. Its `npm run gate:status -- --label dlist-watchlist-4-review` line (read with `node test/gate-status.js` under the wrapper):

  ```
  20261209T194941Z-61591-6b94 [dlist-watchlist-4-review] started 2026-12-09T19:49:41.903Z on 405f3ddb — PASS, exit 0, 2377 passed, 0 failed, 22 skipped, 147/147 suites · tmp/gate-runs/20261209T194941Z-61591-6b94.json
  ```

  **The suites.** There are 11 registered entries, 147 units in all. Each was derived from the diff:
  - **`operations.test.js` with `expand: 'operations'`,** the registry's own entry, as CI runs it. Its 136 files run as suites of their own, so adopt, adopt-agent-through-cli, write-path, change-entry-fields, the five re-aimed count pins and every element-write suite are covered. None was listed twice.
  - **CI's other operations entries:** `external-cli.test.js` (names `externalCliServer`), `openapi-coverage.test.js` (a new route), `admin-action-sweep.test.js` (a new admin write) and `schema-save-finds-the-right-header.test.js`.
  - **`gate-result-record.test.js`,** because test files changed.
  - **The three registered suites that require `src/lib/self-map`:** `assistant-self-map-check.test.js`, `assistant-self-map-publish.test.js` and `owner-assistant-score-handover.test.js`.
  - **The two registered suites that load `graphOpsSuite`, and so the changed `operationsHarness`:** `firmware-nodes-hold-their-concepts-keys.test.js` and `suite-env-changes.test.js`.
  - **No registered suite outside `test/operations/` names `src/operations/changes.js` or `reads.js`.** I grepped `test/*.js` to check.
  - **Left out:** `event-tagging-firmware-seed` reads a live URL, and `safe-to-merge-check` and `router-stream-limit-on-connect` always fail on this Mac for environmental reasons.

  **The 22 skips** are the three scratch-stack live suites (`export/nostr-live` 6, `import/nostr-live` 6, `lifecycle/seed-firmware-live` 4), which skip by design with `TAPESTRY_CONTAINER` unset, plus `lifecycle/shared-keys` 4 and `schema-save-finds-the-right-header` 2. All are unrelated to this diff.

  **Key lines:** `operations/graph/adopt: PASS (44 passed)`, `operations/graph/adopt-agent-through-cli: PASS (1 passed)`, `operations/write-path: PASS (13 passed)`, `operations/change-entry-fields: PASS (3 passed)`, `external-cli: PASS (53 passed)`, `openapi-coverage: PASS (13 passed)`, `admin-action-sweep: PASS (9 passed)`.
- [x] **Reviewer probes and mutations**, each run through the wrapper on the scratch copy:
  - **Paging probe,** reusing `adoptGraph`'s fixtures: three fitting items with one `created_at`, adopted with `list`:
    - `PAGE` shortened to 2: one call, **2 adopted, `next: null`**, and the third was never read (Blocking 1);
    - `MAX_ITEMS` shortened to 2: one call, **3 adopted** (Non-blocking 1).
  - **Mutation: drop `fields` from the `add-to-concept` call** (`_adopt.js:238`): **44/44 still pass**, AD5 and AD6 included (Non-blocking 3).
  - **Mutation: drop the re-check under the lock** (`_adopt.js:206`): AD44 fails, so the re-check is pinned.
  - **Mutation: a dry run that commits** (`_adopt.js:278` returns instead of throwing): AD27–AD31 fail, so the rollback is pinned.
- [ ] `npm run test:playwright`: not applicable (no UI).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

- [x] **Every acceptance criterion has a passing test.**
  - AC1: AD1–AD4, AD7, AD10, AD11.
  - AC2: AD5, AD6.
  - AC3: AD12–AD24.
  - AC4: AD27–AD32, AD35.
  - AC5: AD36–AD42 and XA1. XA1 is an admin's own key through the unchanged external CLI: own element, tolerated item, and already adopted.
- [ ] **No criterion silently dropped.** One gap: AC4 says every item of the watched DList "goes through AC1 to AC3, each once". A list call skips items without saying so when more than `PAGE` items share one second (Blocking 1).
- [x] **The two live parts of the ACs stand on fixtures, as the test plan disclosed.**
  - AC4's dry run over the owner's rabbit breeds: AD28 stands in.
  - AC5's live run by an agent: XA1 stands in.
  - The test plan's live check found the owner's rank provider ranks Avi's Assistant at 2 and has no assertion for Vinney's. So a live run today would rightly answer `rank-too-low` or `no-rank`.
- [x] **No behaviour beyond the story, with one exception.** Decision 8's `nameTaken` case was ratified at the Architecture gate. The item-versus-list `watched-twice` behaviour is an interpretation the Implementer didn't log (Non-blocking 2).

## ADR adherence

- [x] **Files match the Implementation notes.**
  - New files: `adopt.js`, `_adopt.js` and `_rank.js`.
  - `write.js` unchanged.
  - The three element writes' `apply`s are required at call time (`_adopt.js:218, 238, 256, 273`).
  - The caps are on the declaration (`adopt.js:104–107`) and read through it at each call (`adopt.js:110, 145, 228, 234, 248`).
  - `_rank.defaultDeps()` is called through the module at each call (`adopt.js:141`), the seam the test plan's contract names.
- [x] **Decision 2's set-up check runs before any relay read** (`adopt.js:132–133`).
  - The handles are built from `K.assistant()` (`_adopt.js:71, 77`).
  - `relationship-type-allowed` runs with the ends left out (`_adopt.js:95–99`). That is sound: the rule reads only `type` (`src/operations/rules/relationship-type-allowed.js:147–171`).
  - `create-element`'s and `add-to-concept`'s guards have empty `items` (`create-element.js:94`, `add-to-concept.js:107`), so `adoptOne` bypasses no guard that judges anything.
- [x] **Decision 5's order holds** (`adopt.js:162–179`): not-found, not-watched, own, already-adopted, then the rank. `own` and `already-adopted` read no rank (AD13, AD14).
- [x] **Decision 6, the rank.**
  - The owner comes from `R.ownerKey()` at the call (`_adopt.js:70`, `reads.js:141–144`).
  - His Map is read with `lookupNewest` and `treasureMapRelays`, and the provider is picked with `winnerOf` over `mapGroups` (`_rank.js:59, 66`).
  - The assertion is read from the local strfry first (`_rank.js:91`). The Map's relay is read only after `isPublicRelayHostWithin` passes its host (`_rank.js:102–104`).
  - The newest assertion wins (`_rank.js:46–52`), each author is cached for the call (`_rank.js:111–114`), and nothing is stored.
  - Amendment 1's mapping of `lookupNewest`'s answers to reasons is at `_rank.js:60–65`.
- [x] **Decision 7, one transaction per item.**
  - `applyWrite` gets the inline `{ group: 'graph', name: 'adopt', declaration: { guards: [], apply } }` (`adopt.js:146, 181`).
  - The lock comes first (`_adopt.js:201`), then the re-check under it (`_adopt.js:204–208`), then the path chosen by `create-element`'s answer (`_adopt.js:216–231`; `TOLERABLE` at `_adopt.js:35`).
  - On the item path, `record` and then `add-to-concept` with `tolerate` (`_adopt.js:234–247`).
  - Then the external source, reused or made, with the d-tag suffix (`_adopt.js:251–270`), the link (`_adopt.js:273`), and the `item-adopted` line (`_adopt.js:277`).
  - **All or nothing per item.** `adoptOne` catches nothing after its first write, so any throw rolls the whole item back in `write.js:49–67`'s transaction. The dry-run mutation shows the fake rolls back a full adoption thrown away at its last line (AD28). `create-element` runs rules 4 and 10 (`create-element.js:157–158`) before `makeNode` (`:162`), as Decision 7.3 depends on.
  - **Errors.**
    - Neo4j being unreachable is re-thrown to fail the call (`adopt.js:184`, `_letters.js:59–62`).
    - Any other error makes that item `failed` (`adopt.js:185–186`).
    - The own relay unreachable at connect is a 500 (`adopt.js:192`, Deviation 8).
    - A per-item relay non-answer leaves the item `failed` (`adopt.js:212`).
- [x] **Decision 9's answer shape** is validated by AD42 for every answer of four fixtures.
- [x] **Decision 10 and the catalog.**
  - The § 2 row is at `docs/GRAPH_OPERATIONS_CATALOG.md:117`, and adopt is on the nodes line of "At a glance".
  - The counts are consistent: 11 + 30 + 6 + 4 + 4 + 4 + 3 + 6 = 68.
  - No rule text or firmware concept changed.
- [x] **Amendment 2 and W1 are narrow.**
  - `RUN_EXCEPTIONS = ['adopt']` (`test/operations/write-path.test.js:267`) only exempts that one name from "apply and no run". Every other graph write that declares `run`, or lacks `apply`, still fails (`:268–269`).
  - It also requires adopt itself to declare `run` and no `apply` (`:270–273`).
  - The cross-note in `graph-operations-foundation/0004-the-write-path.md:317` names adopt "and it alone".
  - W1 was edited in the implementation commit rather than by the Tester. Amendment 2 records the owner's ruling for that, so I accept it.
- [x] **No new dependencies.**

## Concept-graph integrity

- [x] **Handles are `39998:<TA>:<slug>`,** built from `K.assistant()` at the call (`_adopt.js:77`). The diff has no literal SBA or owner key: I grepped the added lines for `82b75e47`.
- [x] **No firmware reinstall.** No concept definition changed. The four concepts stay the owner's data (ADR Consequences).
- [x] **Orientation.** These concepts aren't in firmware, so the ADR oriented on david.tapestry.ninja's read routes rather than local `/summaries`, and said so. Sound.

## Things tests can't catch

- [x] **No secrets, debug logging, `console.log` or commented-out code** in the added lines.
- [x] **POV-first.**
  - The Watchlist counts only the instance's own entries (`_adopt.js:122–123`, AD16).
  - The rank is the owner's Map's provider (`_rank.js:59–68`).
  - Nothing is stored (principles 1–3).
- [x] **Local-first.**
  - Adopt only adds.
  - `record` refuses to touch an own node: `_adopt.js:237` throws if `record` answers `own`.
  - The item's letter stays unchanged. The owner's section is kept beside it.
  - A rollback leaves nothing.
  - No path deletes or overwrites locally authored state (principle 4).
- [x] **Access.** `access: 'owner-and-admins'` (`adopt.js:61`). AD36 shows a visitor gets 401, a stranger 403, and an admin is answered as the owner is.
- [x] **Relay reads.**
  - Items come only from `ws://127.0.0.1:7777` (`adopt.js:22, 191`).
  - Outside reads happen only through the host guard (`_rank.js:102`).
  - The Map lookup reuses `status.js`'s existing reader over its configured relays.
- [x] **Injection.** All Cypher is parameterised. `CONTAINS $contains` is a parameter (`_adopt.js:109`).
- [ ] **Edge cases: list paging.** See Blocking 1 and Non-blocking 1.
- [x] **The paging loop terminates.**
  - `until` strictly decreases on every full page: it becomes the held second, which is below the page's newest, or `s - 1` (`adopt.js:262`).
  - Fresh events are de-duplicated by id across pages (`adopt.js:240`).
  - An empty fresh set ends the loop (`adopt.js:241`).
  - So no item is read forever. The failure is skipping, not looping.
- [~] **Concurrency.**
  - The lock serialises adopts into one concept. AD44 drives the re-check deterministically, and the mutation shows it is pinned.
  - AD43 can't see a lost update, since the fake runs `together` calls in turn. The test plan disclosed that.
  - Lock order is always the watched concept, then external source, so two adopts can't take them in opposite orders.
  - There is one gap in the narrowed re-check (Non-blocking 5).

## House rules check

- [x] **Concept Graph API authority respected.** No concept data is re-derived from source.
- [x] **No new lint, typecheck or build tooling.**

## The Implementer's deviations: audit

The story's `## Deviations` lists **eight**, not seven. Each is audited against the ADR.

1. **`fields` passed to `add-to-concept` on the item path:** **accept the code, reject the stated reason.**
   - The Implementer says that without `fields` the owner's beside-section "holds only the name and slug", so an item that fits would be tolerated as lacking its description. That isn't what `add-to-concept` does.
     - `held` is `json.view[oKey]` (`add-to-concept.js:151`). For a node kept beside, that view overlays the owner's sections on the **letter's** JSON (`_memberships.js:395–424`, `letter = true`).
     - The section written is `mergeSection(held, fields)` (`add-to-concept.js:181`).
     - So with no `fields`, the letter's own section, description included, is what's kept.
   - The mutation shows it: with `fields` removed, all 44 adopt tests pass, AD6 included (Lucky fits, `tolerated` empty).
   - The `fields` passed are the same section minus name and slug, so merging them changes nothing. The code is a harmless no-op, and Decision 7.4's "with a node that fits, `tolerated` is empty" holds either way.
   - The written rationale is wrong, though, and it is now part of the record (Non-blocking 3).
2. **The change entry's `path` takes an array or `own-element`/`item`:** **accept.**
   - Decision 7.7 names the field `path`, and AD42 validates every answer's `change` against the shared schema.
   - It loosens one thing for other operations: a `path` of exactly `"own-element"` or `"item"` would now validate on any change line. That is narrow.
   - The schema isn't enforced at runtime (`write.js:59–66` checks only `change`'s kebab-case). It is the `/docs` contract and the tests' Ajv check. A property `path` that is any other string still fails.
3. **`R.ownerKey()` and `winnerOf` exported:** **accept.**
   - Both are additive. `ownerKey` already existed (`reads.js:141`). `winnerOf` is pure (`self-map/index.js:198`), and the test plan's contract required `defaultDeps` to carry it.
   - The self-map suites that require the module pass (95 and 96 tests).
4. **The tolerated note adds "Fill in what it lacks with graph update-node":** **accept.** Decision 9 requires pointing to both `list-misfits` and `update-node`, and `M.say.toleratedNote` names only the first.
5. **"Already adopted under the lock" answered from a rolled-back transaction:** **accept.**
   - Decision 7.2's "nothing written" is met more strictly. The lock's set-and-clear leaves nothing either way, and the throw also rules out any stray write.
   - The `Answer` sentinel is caught at `adopt.js:183`. AD44 covers it.
6. **An external source name taken by one naming the same item is reused:** **accept.**
   - It follows open question 5 (reuse rather than duplicate). It is only reachable when step 2's narrowed read missed that source, so it acts as a safety net.
   - It assumes `differs` always exists on `already-exists`. It does (`create-element.js:143, 194`).
7. **A list call stops between seconds:** **accept the principle, reject the deviation as complete.**
   - Never splitting a second across calls is right.
   - But the text claims "A full page's oldest second is read again from the next page". That is false when a full page holds only one second (`adopt.js:245` sets `held = null`, then `:262` steps to `s - 1`). The rest of that second is never read, and the call answers `next: null` (Blocking 1).
   - It also means `MAX_ITEMS` and `BUDGET_MS` are not bounds (Non-blocking 1).
8. **An unreachable own relay is a 500 `failed`:** **accept.** Decision 1 lists no refusal for it, and a failed connection is an unexpected error, as elsewhere. It is untested (Non-blocking 6).

## Findings

### Blocking

1. **`src/operations/catalog/graph/adopt.js:241–262` (`adoptList`): a list call silently skips items when more than `PAGE` of them share one `created_at`, and answers `next: null` as if it had read everything.**
   - **The cause.**
     - When a full page holds a single second, `held` is null (`:245`) and the page's events are judged.
     - Then `until = seconds[0] - 1` (`:262`), so the events of that second beyond the page are never requested.
     - The same happens when a held second itself holds `PAGE` or more.
   - **The probe.** `PAGE` shortened to 2 on the declaration, three fitting items at one second: one call, 2 adopted, `next: null`. The third item is never seen.
   - **Why it blocks.**
     - AC4 says every item "goes through AC1 to AC3, each once".
     - Deviation 7 tells the owner page boundaries are safe.
     - A bulk-published DList can plausibly share one timestamp across many items.
     - `import nostr` already solves the same problem: it sweeps the held second with `since = until = second` and splits by kinds, then authors, when crowded (`src/operations/catalog/import/nostr.js:529–560`).
   - **Asked change.** Never step past a second a full page may not have covered.
     - Either sweep it, as import does: by `since/until = s`, then split by kinds 9999 and 39999, then by authors.
     - Or, if it still can't be covered, stop and say so: an item or call-level `failed`, or a `next` with a detail, never `next: null`.
   - **A test is needed.** Pin it with `PAGE` shortened on the declaration, as AD32 shortens `MAX_ITEMS`: more than `PAGE` items in one second are each adopted once, or the call says it couldn't cover them.
   - **The record.** Correct Deviation 7's text to say what it does.

### Non-blocking

1. **`adopt.js:248`: `MAX_ITEMS` and `BUDGET_MS` are checked only between seconds, so a call can go past both.**
   - The probe: `MAX_ITEMS` 2 and three items in one second gave 3 in one call.
   - At the defaults, one call could judge up to `PAGE` (500) items of one second, each with its own transaction and possibly an 8-second outside rank read. The ADR's "up to 200 items a call within 40 seconds" doesn't hold.
   - Optional: fold this into the Blocking 1 fix, or state the real bound in the description and the ADR.
2. **`adopt.js:152–157, 165`: an item call and a list call disagree on an item whose `z` tags name two different headers, each watched by one entry.**
   - The item call collects entries across all its tags and answers `not-watched` `watched-twice`.
   - The list call uses only the list header's entries and adopts it into that concept.
   - ADR Decision 3 defines `watched-twice` as one header that two entries watch. This extension isn't in the Deviations.
   - It matters for story 5, whose trigger calls `--item`: such an item would never be adopted by the trigger, but would be by `--list`.
   - Asked: log it as a deviation and have the owner pick one behaviour for both entry points.
3. **Story `## Deviations`, first bullet: the rationale is inaccurate** (see the deviation audit, item 1).
   - `add-to-concept.js:151, 181` already keeps the letter's section. The mutation without `fields` passes all 44 tests.
   - Asked: correct the text, or drop the redundant `fields` at `_adopt.js:238`. Either way the record shouldn't claim the ADR's call would tolerate a fitting item.
4. **`src/operations/changes.js:70–120`: the `item-adopted` line's keys aren't declared in `CHANGE`.**
   - `path` was widened, but `item`, `author`, `element`, `externalSource`, `reused` and `tolerated` are not in `CHANGE.properties`. They validate only because the schema has no `additionalProperties: false`.
   - Earlier stories declared their change lines' keys. `/docs` (AC5, "made from its declaration") describes the entry only through the header comment.
   - Asked: declare the six keys.
5. **`_adopt.js:109, 145, 204`: the re-check under the lock narrows with `CONTAINS` on the raw `ref`.**
   - The stored JSON text escapes `"`, `\` and control characters. An address whose d tag holds one of them won't match, so the re-check under the lock misses a linked source.
   - The pre-check outside the lock (`adopt.js:140, 174–176`, no `CONTAINS`) still catches sequential re-runs. Only two adopts of such an item at once could both adopt it.
   - Optional: narrow with `JSON.stringify(ref).slice(1, -1)`.
6. **`adopt.js:192, 212, 236`: no test covers an unreachable own relay.** None covers the connect failure (Deviation 8), a per-item non-answer, or a first-page non-answer in a list call. Optional: one test each with the relay fake's failure modes.
7. **`test/operations/write-path.test.js:265–273`: W1 was changed in the implementation commit, not the Tester's.** The test plan listed `write-path.test.js` as unchanged. Amendment 2 records the owner's ruling, so this is noted only for the record.

### Harness friction

1. **The Architect missed an existing ruling.**
   - The ADR chose a graph write with `run` without seeing `graph-operations-foundation/0004` Amendment 2 ("every graph write applies") or W1, which holds it.
   - It surfaced only when W1 failed during implementation, and needed an owner ruling mid-phase (Amendment 2).
   - A `meta` OPEN.md row is warranted: the Architect's checklist, or the ADR template's constraints section, should prompt a search of earlier ADRs' amendments and gate tests for rules over the declaration shape chosen. I don't write that row; it's the parent's call.
2. **The parent's brief counted seven deviations; the story lists eight.** Noted only so the count in any summary is right.

## Verdict

**CHANGES_REQUESTED**

One blocking issue: Blocking 1. A `list` call silently drops the items of any second that holds more than `PAGE` of them, and answers `next: null`. The probe showed it, and it contradicts AC4 and Deviation 7. The rest of the diff conforms to the ADR and both amendments. The gate is green (`20261209T194941Z-61591-6b94`, PASS, 2377/0/22, 147/147), and the critical properties are pinned: all or nothing per item, the re-check under the lock, a dry run that rolls back, the owner's rank and Watchlist, owner-and-admins access, and the host guard on outside reads.

## Round 2

**Date:** 2026-12-09
**Diff:** `git diff 4b798ab50..HEAD` (HEAD `34c183474`): five commits.
- `f376704bd`: round 1's failing tests (AD45–AD61, CE4), ADR 0004 Amendment 3, and the meta ledger row `ledger/2026-12-09-architect-misses-standing-write-rules.md`;
- `03bb13f9f`: the fixes;
- `aaf72a4ce`: Amendment 3.2, changed to a cursor;
- `adf51d90c`: the cursor's tests;
- `34c183474`: the cursor.

**Against:** Amendment 3 (the owner's rulings, items 1–6) and the round-1 findings above. The owner ratifies Amendment 3.2's cursor at this gate.

**Safety:** the same as round 1. Everything ran through `tmp/dlist-watchlist-4/safe-run.sh`, and no run printed a `safebin:` line. The probes ran on scratch copies of the seed under the system temp directory. Nothing in the repository was edited except this section.

### Quality gates (run by reviewer)

- [x] **Scoped gate**, label `dlist-watchlist-4-review-r2`, derived from the full story diff `d4ed7e85c..HEAD`. Its `gate:status` line:

  ```
  20261209T202922Z-14772-5baf [dlist-watchlist-4-review-r2] started 2026-12-09T20:29:22.522Z on 34c18347 — PASS, exit 0, 2518 passed, 0 failed, 22 skipped, 150/150 suites · tmp/gate-runs/20261209T202922Z-14772-5baf.json
  ```

  **The suites.** There are 14 registered entries:
  - **Round 1's eleven:**
    - `operations.test.js` with `expand: 'operations'` (136 files, none listed twice);
    - `external-cli`, `openapi-coverage`, `admin-action-sweep`, `schema-save-finds-the-right-header` and `gate-result-record`;
    - `assistant-self-map-check`, `assistant-self-map-publish` and `owner-assistant-score-handover`;
    - `firmware-nodes-hold-their-concepts-keys` and `suite-env-changes`.
  - **Plus the three registered suites that read `ledger/` as a whole,** for the new ledger row: `harness-lint` (85), `ledger-row-ids` (6) and `session-start` (32).
  - **Left out, as before:** `deploy-safety-sees-installs` and the suites that name one other ledger row, `event-tagging-firmware-seed`, `safe-to-merge-check` and `router-stream-limit-on-connect`.

  **The 22 skips** are the same ones as round 1: three scratch-stack live suites (16), `shared-keys` (4) and `schema-save` (2).

  **Key lines:** `operations/graph/adopt: PASS (61 passed)`, `operations/graph/adopt-agent-through-cli: PASS (1 passed)`, `operations/change-entry-fields: PASS (4 passed)`, `operations/write-path: PASS (13 passed)`.
- [x] **The round-2 probe** (`probe-paging-r2.js`, in the session scratchpad). It follows `next` with `until` and `after` from a fresh seed, and logs every call. Results:

  | Case | Caps | What happened | Holds? |
  |---|---|---|---|
  | Round 1's probe: three items in one second | `PAGE` 2 | One call adopted 2; the second is named in `crowded` (`read` 2); `next` null | Yes. Amendment 3.1 names a second still full by kind instead of skipping it in silence |
  | Round 1's cap probe: three in one second | `MAX_ITEMS` 2 | 2 adopted, then `next { until, after }`; the second call adopts the third | Yes |
  | A stop at a second's boundary: 2 + 2 items in two seconds | `MAX_ITEMS` 2 | Call 1 answers the newer second's two, with `next { until: older second }` and no `after`; call 2 answers the other two | Yes |
  | A dry run with a cursor: five in one second | `MAX_ITEMS` 2, `dryRun` | Three calls, each item answered once; the whole graph is unchanged afterwards | Yes |
  | A crowded second, no stop inside it: four in one second plus one older item | `PAGE` 2 | The second is named crowded (`read` 2), and the call goes on to adopt the older item | Yes |
  | A crowded second a later call resumes: four in one second | `PAGE` 2, `MAX_ITEMS` 1 | Call 1 answers one item and stops inside the second with `crowded: []`. Call 2 resumes by `after`, answers one, and names the second with `read: 1`. Call 3 is empty | **Partly** (R2-2) |
  | Two versions of one address, plus another item, in one second | `MAX_ITEMS` 1 | The newer version is adopted. The call stops **before** passing the older version, with `after` = the newer version's id. Call 2 answers the same address again, from its older version (`already-adopted`) | **No** (R2-1) |
  | Newer version watched by two headers, older by one, in two seconds; one call | none | The newer is skipped `watched-twice`, the older passed over, nothing adopted | Yes |
  | The same two versions, with the call stopping between them | `MAX_ITEMS` 1 | Call 1 skips the newer as `watched-twice`. **Call 2 adopts the older version** | **No** (R2-1) |

  The bad-`after` cases are refused by `adopt.js:146–150` and pinned by AD59–AD61: no `until`, an item call, and not 64 lowercase hex (words, or 63 hex). An `after` that isn't a string can't reach `run`, since the input schema types it as a string (`adopt.js:78`).

### Round-1 findings

| Finding | Status | Evidence |
|---|---|---|
| **Blocking 1:** a crowded second skipped in silence with `next: null` | **Fixed** | `adopt.js:266–287` reads a full page's oldest second again on its own (`since` = `until` = that second), then by kind (Amendment 3.1). A part still full is named in `crowded` (`:328`), and the call goes on (`:331`). AD45 and AD46 pin it, and the probe's round-1 case now names the second |
| **Non-blocking 1:** the caps were checked only between seconds | **Fixed** | `spent()` is checked before each item (`:317`) and before a sweep (`:307`), and every answered item counts (`:320, :326`). The cursor (`:263`, `:316–318`) means a second holding `MAX_ITEMS` or more items still finishes, whatever their outcomes (AD48, AD49, AD58, and the probe's cap and dry-run cases) |
| **Non-blocking 2:** the item and list paths disagreed on two watched headers | **Fixed, with a gap across calls** | `entriesFor` (`:175–179`) no longer takes a list call's shortcut, so both paths answer `watched-twice` and name the headers (AD50, AD51). An older version can still be adopted across a call boundary (R2-1) |
| **Non-blocking 3:** Deviation 1's rationale was wrong | **Fixed** | The `fields` argument is gone (`_adopt.js:241`), matching Decision 7.4 exactly, and Deviation 1 is deleted from the story. Round 1's mutation showed the two behave the same |
| **Non-blocking 4:** the `item-adopted` keys weren't declared | **Fixed** | `changes.js:80, 86–91` declare `item`, `author`, `element`, `externalSource`, `reused` and `tolerated`, and describe `concept` for adoptions. Pinned by AD53 and CE4 |
| **Non-blocking 5:** `CONTAINS` on the raw address | **Fixed** | `_adopt.js:147` narrows on `JSON.stringify(ref).slice(1, -1)`. AD52 pins it with a d tag holding `"` and `\` |
| **Non-blocking 6:** no test for an unreachable relay | **Fixed** | AD54–AD57 cover a failed connection, an item request not answered, a first list read not answered, and a later list read not answered (which stops with `next`) |
| **Non-blocking 7:** W1 edited by the Implementer | No change needed | Record only |
| **Harness friction 1:** the Architect missed a standing rule | **Filed** | `ledger/2026-12-09-architect-misses-standing-write-rules.md`, type `meta`, OPEN, with a fix shape. `harness-lint` and `ledger-row-ids` pass with it |

### New findings

#### Blocking

None.

#### Non-blocking, ranked

1. **R2-1: `adopt.js:316–323`. An older version of an address is answered again after a call boundary, and can be adopted after its newer version was skipped.**
   - **What `done` covers.** `done` (`:323`) is per call. So an older version is passed over only when the same call answered the newer one first.
   - **Two ways it escapes.**
     - In one second: `spent()` (`:317`) is checked before the `done` test, so a call can stop right after answering the newer version and **before** passing over the older one. `after` is then the newer version's id, and the next call, with an empty `done`, judges the older version.
     - Across two seconds: no cursor covers the older second at all.
   - **The probe showed both.**
     - The address was answered twice, the second time `already-adopted`. That breaks Amendment 3.2's "each item is then answered once across the calls" and the description's "no item is answered twice" (`:66`).
     - With the newer version tagged by two watched headers and the older by one, call 1 skipped the newer as `watched-twice`, and **call 2 adopted the older version**. That goes against Amendment 3.3's ruling and Decision 4's "only the newest version is adopted".
   - **Why it isn't blocking.** strfry keeps only the newest version of an addressable event, so two versions of a 39999 address seldom coexist on the instance's own relay. The fixtures (AD31) put them there by hand. Kind 9999 items are each their own item.
   - **Asked change.** Pass over an older version before checking the caps, so a stop never falls between a newer version and the older versions in its second. For versions in different seconds, either check that the version in hand is the newest the relay holds for its address, or narrow the claims in the description and Amendment 3.2 to events rather than items.
2. **R2-2: `adopt.js:263, 307, 317, 328`. A call that stops inside a crowded second doesn't name it in `crowded`, and the call that finishes the second gives `read` as only its own share.**
   - **The cause.** `crowded.push` runs only after a second's loop ends (`:328`), and `stopAt` (`:263`) returns the list without the second in hand.
   - **It happens at the defaults every time.** A crowded second holds at least `PAGE` (500) read items, which is more than `MAX_ITEMS` (200), so the first call always stops inside it.
   - **The probe.** Call 1 answered `crowded: []`. Call 2 named the second with `read: 1`, while 2 items of it were answered across the calls and 4 were held.
   - **Why it isn't blocking.** Nothing is lost in silence: `next` is non-null, and the chain names the second once it finishes it.
   - **Asked change.** Have `stopAt` include the second in hand when it is crowded, with what was read so far. Make `read` mean what the declaration says ("how many of its items were answered"), either per call or as the sweep's count, and say which.
3. **R2-3: `docs/GRAPH_OPERATIONS_CATALOG.md:117`. The adopt row wasn't updated for Amendment 3.** It still lists only `` `item?` or `list?`, `dryRun?`, `until?` ``, with `next.until`. It doesn't mention `after`, `next.after`, `crowded` or `bad-cursor` (Decision 10: the catalog row). AD40 doesn't pin these. Asked: update the row.
4. **R2-4: `adopt.js:66` and `:102`. The description and the `next.after` schema call `after` "the id of the last item it answered there".** Amendment 3.2 (as amended in `34c183474`) and the code (`:318`) use the last item *passed*, which includes an older version passed over and an event that doesn't verify. Asked: align the wording with the amendment.
5. **R2-5: `adopt.js:260, 307, 317`. A call whose `BUDGET_MS` is already spent when it reaches its first item answers nothing and gives back the `next` it was given.**
   - `deadline` starts at `adoptList`'s start, so this needs the first page read plus a sweep to take more than 40 seconds against the instance's own relay. Then a caller that follows `next` makes no progress.
   - AD49 restores the budget before following `next`, so it doesn't cover this.
   - Optional: always answer at least one item per call before the time cap applies.

### Harness friction

None new.

### Round 2 verdict

**PASS**

Every round-1 finding is fixed as Amendment 3 rules. The round-1 blocker no longer reproduces: a crowded second is read again, then by kind, and named when it is still full, never skipped with `next: null`. The cursor holds at a second's boundary, through a resumed crowded second, and in a dry run. The gate is green (`20261209T202922Z-14772-5baf`: PASS, 2518 passed, 0 failed, 22 skipped, 150/150).

None of R2-1 to R2-5 blocks a merge. R2-1 needs two versions of one address on the own relay with a call stopping between them, which strfry's replacement makes rare. R2-2 loses nothing for a caller that follows `next`. R2-1 and R2-2 should still be fixed or written down before story 5 relies on `--list`. The story's status and any book offer are the parent's to do.

## Round 3

**Date:** 2026-12-09
**Diff:** `git diff 2c4dc8e64..HEAD` (HEAD `c760a7ce4`): three commits.
- `f7ca9be84`: ADR 0004 Amendment 4, and the owner's ratification of Amendment 3.2's cursor;
- `d8a98e40d`: the failing tests AD62–AD68;
- `c760a7ce4`: the fixes in `adopt.js` and the catalog row.

**Against:** Amendment 4, items 1–5, and R2-1 to R2-5 above. The owner ratifies Amendment 4's fixes at this gate.

**Safety:** the same as before. Everything ran through `tmp/dlist-watchlist-4/safe-run.sh`, and no run printed a `safebin:` line. The probe ran on scratch seeds. Nothing in the repository was edited except this section. The story's `**Status:** Done`, set by the round-2 commit, is left as it is.

### Quality gates (run by reviewer)

- [x] **Scoped gate**, label `dlist-watchlist-4-review-r3`. It uses round 2's 14 registered entries, derived again from `d4ed7e85c..HEAD`: this round changes no file that would add a suite. Its `gate:status` line:

  ```
  20261209T210834Z-30001-315a [dlist-watchlist-4-review-r3] started 2026-12-09T21:08:34.995Z on c760a7ce — PASS, exit 0, 2525 passed, 0 failed, 22 skipped, 150/150 suites · tmp/gate-runs/20261209T210834Z-30001-315a.json
  ```

  `operations/graph/adopt: PASS (68 passed)`, `adopt-agent-through-cli: PASS (1)`, `change-entry-fields: PASS (4)`, `write-path: PASS (13)`, `harness-lint: PASS (85)`, `ledger-row-ids: PASS (6)` and `session-start: PASS (32)`. The 22 skips are the same as rounds 1 and 2: three scratch-stack live suites, `shared-keys` and `schema-save`.
- [x] **The round-2 probe, re-run** (`probe-paging-r2.js` in the session scratchpad), with four round-3 cases added (F–I):

  | Case | Round 2 | Round 3 |
  |---|---|---|
  | Two versions of one address, then another item, one second, `MAX_ITEMS` 1 | address answered twice | **once**: `next.after` is the passed-over older version's id, and the second call answers only the other item |
  | Two versions only, one second, `MAX_ITEMS` 1 | answered twice | **once**: one call, `next` null |
  | Newer version `watched-twice`, older watched once, in **two seconds**, `MAX_ITEMS` 1 | older version **adopted** by call 2 | **one call**: newer skipped, older passed over, `next` null, nothing adopted. Passing over before the caps works across seconds too, as long as nothing else falls between the two versions |
  | Crowded second a later call resumes (`PAGE` 2, `MAX_ITEMS` 1) | call 1 `crowded: []`; call 2 `read: 1` | call 1 and call 2 each name it, `read: 2` |
  | **F:** X newer < Y < X older by id, one second, `MAX_ITEMS` 1 | — | **X answered twice**: adopted, then `already-adopted` in call 3 (R3-1) |
  | **G:** `BUDGET_MS` −1, a dry run, three items | — | each call answers exactly one item; three calls, then `next` null |
  | **H:** `BUDGET_MS` −1, first item **fails** (`bad-name`) | — | call 1 answers it `failed`, call 2 adopts the next; the chain ends |
  | **I:** crowded second, five items, `PAGE` 2, `MAX_ITEMS` 1 | — | both calls that read the second name it (`read: 2`), the third reads past it |
  | Round 1's cases, the boundary stop, the dry run with a cursor (graph unchanged), crowded with no stop | hold | still hold |

### R2 findings

| Finding | Status | Evidence |
|---|---|---|
| **R2-1:** older versions across call boundaries | **Fixed within a call; the rest is documented, with one gap in the ADR's wording** | `adopt.js:324` passes over an older version (`done.has(ref)`) before the caps at `:325`, and moves the cursor (`mark`) over it. The probe's two round-2 cases now answer the address once (AD62, AD63). Because the check precedes the caps in any second, the two-second `watched-twice` case is now handled in one call as well, better than Amendment 4.1 promised. Across calls, the description now rests "only the newest version is adopted" on strfry keeping only the newest version of an addressable item (`adopt.js:66`, pinned by AD64). That is honest: it names the relay as the guarantee, and says a kind 9999 item has no versions. I didn't verify the strfry behaviour against this instance's build; it is the amendment's stated basis. One gap remains: R3-1 |
| **R2-2:** crowded not named by a call that stops inside | **Fixed** | `adopt.js:314` names the second as soon as its sweep finds it crowded, before its items are answered, with `read` the number of its items the relay gave this call (`list.length`). The declared description (`:113`) says so. The probe and AD65 show the stopping call and the resuming call each name it |
| **R2-3:** catalog row | **Fixed** | `docs/GRAPH_OPERATIONS_CATALOG.md:117` names `after?` (with `until`, on a list call), `next.after` (the last item passed), `crowded` (null for an item call) and `bad-cursor`. AD67 pins it |
| **R2-4:** "answered" versus "passed" | **Fixed** | The description (`:66`), the `after` input (`:78`) and `next.after` (`:102`) all say the last item passed, an older version passed over included. AD68 pins it |
| **R2-5:** no progress with the budget spent | **Fixed** | `spent()` at `:262` lets the time cap stop a call only once it has counted an item. AD66, and probe G and H (a dry run, and a first item that fails), each make one item of progress a call |

### Regressions looked for

- **The crowded entry is now made before the second's items are answered** (`:314`). I see no false or doubled entry.
  - A call that stops *before* sweeping the second (`:309`) didn't read it, and doesn't name it.
  - A sweep that isn't answered stops the call with no entry.
  - A second is swept at most once per call, since `until` then moves below it (`:334`).
  - Each call that does sweep it names it once.
- **The cursor moving over passed-over older versions.** `mark` is set to the older version's id (`:324`). Older versions sort after their newer version by id within a second (NIP-01's tie rule), so `after` covers everything the call answered or passed over in that second. The next call skips them all. The probe shows the older version isn't answered again. Across seconds, `mark` moves into the older version's second, and a stop at that second's next item resumes after it. That is consistent: everything in that second with a lower id was handled first.
- **`counted > 0` in `spent()`** (`:262`).
  - In a dry run, `counted` rises per judged item exactly as in a real one (probe G).
  - A first item that fails is still counted (`failed`, then `counted += 1`; probe H). An item that doesn't verify is counted too.
  - Only passed-over versions and cursor skips don't count. Each needs an answered item first, or lies only in `until`'s own second, so a call can't run on past the time cap reading pages with nothing to count.
  - `MAX_ITEMS` still stops the call regardless.

### New findings

#### Blocking

None.

#### Non-blocking

1. **R3-1: ADR 0004 Amendment 4.1, line 344, and `adopt.js:324`. "A stop therefore never falls between an address's newer version and its older one in that second" holds only when no other item's id sorts between the two versions.**
   - Probe F: X newer < Y < X older by id, in one second, `MAX_ITEMS` 1. Call 1 adopts X and stops at Y. Call 2 answers Y and stops at X older (`after` = Y). Call 3 answers X again, `already-adopted`.
   - The same applies across seconds when an item lies between the two versions in time.
   - The outcome is benign here (`already-adopted`). With the newer version skipped `watched-twice` instead, it would adopt the older version, as in round 2.
   - It only needs two versions of one address on the instance's own relay, which the description already rests on strfry not keeping. So the code's documented guarantee covers it, but the ADR's "therefore" sentence overclaims.
   - Asked: qualify that sentence ("when nothing else sorts between them; otherwise, as across seconds, it rests on the relay keeping only the newest version"). A code change isn't needed. Optional, if wanted: skip an event whose address has a newer version in the same page's or sweep's events, which costs no extra read.

### Harness friction

None new.

### Round 3 verdict

**PASS**

R2-1 to R2-5 are fixed as Amendment 4 rules, and R2-1's within-call fix reaches further than promised (the two-second case too). The documented reliance on strfry across calls is stated honestly in the operation's description. I found no regressions from the crowded entry's new position, the cursor's move over passed-over versions, or `spent()`'s `counted > 0`. The gate is green (`20261209T210834Z-30001-315a`: PASS, 2525 passed, 0 failed, 22 skipped, 150/150). R3-1 is an ADR wording fix and doesn't block a merge.
