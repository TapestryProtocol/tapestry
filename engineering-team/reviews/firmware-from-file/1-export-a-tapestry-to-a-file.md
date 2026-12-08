# Review: Story 1 — Export a tapestry to a file

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-08
**Diff:** `git diff 86f7c59ce 51929fffc` (the implementation commit 51929fffc on top of the Tester's failing tests in 86f7c59ce; the story is `engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md`, the ADR `engineering-team/decisions/firmware-from-file/0001-export-a-tapestry-to-a-file.md`, the test plan beside the story)

## Quality gates (run by reviewer, not trusted)

- [x] **The two new suites, run directly in this checkout (HEAD 54a6f7d7b, which holds 51929fffc plus one ledger file):**
  - `node test/operations/export/file.test.js`: 13 passed, 0 failed, 0 skipped.
  - `node test/operations/export/file-contents.test.js`: 14 passed, 0 failed, 0 skipped.
- [x] **`npm test`, reproduced in clean conditions.** The `.env` in this checkout's root, and the unrelated strfry on :7778, make a plain local `npm test` unreadable (ledger `2026-12-08-local-env-file-fails-test-gate`). So I made my own `git worktree`s with no `.env`, symlinked `node_modules`, and set `BRAINSTORM_BASE_URL=http://localhost:1 TAPESTRY_CONTAINER=no-such-container TAPESTRY_PORT=1`:
  - with the change (51929fffc): `20261208T172410Z-1052175-b46b [reviewer-ff1-change] … on 51929fff+dirty — FAIL, exit 1, 9246 passed, 219 failed, 664 skipped, 507/507 suites`
  - the base (86f7c59ce): `20261208T172728Z-1179229-dfc9 [reviewer-ff1-base] … on 86f7c59c+dirty — FAIL, exit 1, 9219 passed, 246 failed, 664 skipped, 507/507 suites`
  - I diffed the failing suites from the two run records:
    - no suite fails only with the change;
    - `operations/export/file` and `operations/export/file-contents` fail only at the base;
    - 24 suites fail in both.

    This matches the Implementer's report exactly.
  - ("+dirty" is the symlinked `node_modules`.)
- [x] **The 24 suites that fail in both runs are environmental.** I checked their causes in the log:
  - `Cannot find package 'micromark'`, `Cannot find module 'bullmq'` and `'cron-parser'`: all three are in `package.json` but not installed in this host's `node_modules`, and `micromark` isn't in the `tapestry` container's either. The cause is a stale `node_modules` here, not the symlink as the Implementer said.
  - The rest are docker or live-stack suites.
  - One consequence: the eight `operations/export/nostr*` and `markdown-links` suites can't run anywhere on this machine. Their non-regression from this diff's one shared-code change (`valueType` in the test Cypher engine) rests on that change being purely additive. It is: a new function name and a new `case`, where before the name threw "can't run".
- [x] **`npm run test:playwright`**, for `tests/brainstorm/tapestry-export-file.spec.js` against the built page on `http://localhost:8778`, whose served bundle contains "Export to file":
  - **24 passed:** all 8 tests on each of chromium, firefox and Mobile Chrome.
  - **16 failed:** the webkit and Mobile Safari projects. Every one fails at `browserType.launch: Executable doesn't exist at /nix/store/…-playwright-browsers/webkit_…/pw_run.sh`. The Nix browser bundle has no WebKit, so this is environmental. WebKit is unverified.
- [x] **The Tester's original EF10, run against the implementation in a throwaway worktree:** it fails with `got 200` and a full file (see Non-blocking 1).
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

**What I did not verify myself:**
- **The Implementer's live export on a scratch instance** (11 nodes, no raw keys, no assistant pubkey, node count unchanged, repeatable). I took it on report.
- **A real click** of the button on a real tapestry in a browser. Nobody has done this.

**What I did run against a real Neo4j:** two read-only queries through `src/lib/neo4j-driver.js` inside the `tapestry` dev container.
1. One with no data, to see how nested integers come back.
2. One count of integer-valued properties, which touches no data.

I wrote nothing there.

## Spec adherence
- [x] **Every acceptance criterion has a test, and each passes on the fake graph.** Mapping:
  - AC1: EF1, EF2, EF3, EF13, FC1, X1–X4 and X7;
  - AC2: FC2–FC5, X5 and X6;
  - AC3: FC6 and EF10;
  - AC4: FC7–FC10, EF8 and X8;
  - AC5: FC11;
  - AC6: FC12 and EF11;
  - AC7: FC13 and FC14.
- [ ] **No criterion is silently dropped.** AC4 fails on real Neo4j: "Values that are whole numbers in the graph are recorded so they can be restored as whole numbers." See Blocking 1. FC9 passes only because the test graph engine hands back plain JavaScript numbers.
- [x] **No behavior added that isn't in the story.** The `no-address` report and the wider `offloaded-value` check (any `lmdb:` value, not just the `json` tag) are both logged in Deviations, and both are conservative.

## ADR adherence
- [x] **Files match the ADR's implementation notes.** Two differences:
  - the dialog is `ExportToFile.jsx`, not `ExportToFileDialog.jsx`;
  - the property-tree read sits in `file.js` rather than in `_file.js` or `_scope.js`. The ADR allows either place.
- [x] **Layering is respected.**
  - The new operation registers through the catalog walk.
  - It reads only through `graph.read`.
  - It requires nothing at load that opens anything.
  - Cypher is parameterised, and only `rel()`'s checked type names reach query text.
- [x] **No new dependencies.** `nostr-tools` and `neo4j-driver` were already in use.
- [ ] **Decision 7 says "no LMDB read".** `_scope.scopeOf` can read an imported graph's offloaded JSON through `tapestry-resolve` (logged in Deviations; see Non-blocking 3).

## Concept-graph integrity
- [x] **Handles are in `kind:pubkey:slug` form.** The tapestry concept is resolved at runtime through `firmware.conceptUuid('tapestry')` (`file.js:107`).
- [x] **No concept definitions changed, so no firmware reinstall is needed** (ADR Consequences).
- [x] **Orientation is N/A.** The server code finds concepts through the firmware lookup, not by re-deriving them from BIBLE.

## Things tests can't catch
- [x] **No secrets.**
  - The only 64-hex literal added is `tests/brainstorm/tapestry-export-file.spec.js:40`, the browser specs' shared mock assistant key. Six earlier specs use the same value.
  - The SBA pubkey is resolved at runtime with `getOwnerAssistantPubkey()` (`file.js:129`) and is never hardcoded. `82b75e47…` appears nowhere in the diff.
- [x] **No debugging leftovers:** no `console.log`, `debugger`, TODO or FIXME in the diff.
- [x] **No commented-out code.**
- [ ] **Edge cases: integers read from real Neo4j are written wrong** (Blocking 1). Smaller edges are in Non-blocking.
- [x] **Concurrency:** read-only, with no shared state.
- [x] **Security:**
  - The route is `owner-and-admins`, and the router enforces it (EF2).
  - Refs are bounded (`maxLength` 1000) and go through `resolve.js`.
  - A cross-site GET can't read the attachment.
- [x] **The book's own rules:**
  - "kernel" appears nowhere in the book's artifacts, code, tests or docs. I grepped the whole diff from the story commit through 51929fffc, plus the book folders, the format doc and the new tests.
  - The dummy data is generic ("Widgets and Gadgets"). The world it is built on reads the repo's existing `firmware/versions/v1.0.0` schemas only as the "firmware is installed" precondition (`test/helpers/exportFixtures.js:140`). That is export nostr's existing world, not the firmware being authored.
  - A link to a node outside the file is reported, not refused (FC14).

## House rules check
- [x] **Concept Graph API authority is respected.**
- [x] **No new lint, typecheck or build tooling.**

## Product-guide adherence *(when the story traces to a PRD)*
- N/A. This book has no PRD; it has an acceptance frame.

## Findings

### Blocking

1. **`src/operations/catalog/export/file.js:156–158` and `:162–166` (the NODES and OUT reads), with `src/operations/catalog/export/_file.js:107` and `:130`: integers from real Neo4j are written as `{"high":0,"low":3}`, not `3`.**
   - **The cause.**
     - The two reads return each property as a map inside a list: `[p IN keys(n) | {k: p, v: n[p], int: …}]`.
     - `src/lib/neo4j-driver.js`'s `toJS` (`:153–185`) converts a top-level Neo4j Integer and maps over arrays, but it returns plain objects as they are.
     - The driver runs with lossless integers, the default (`getDriver`, `:35–38`).
     - So on a real instance each `v` that Neo4j holds as an integer reaches `nodeRecord` and `relRecord` as a driver `Integer` object. `JSON.stringify` writes that as `{"high":0,"low":3}`; `sortKeys` has already sorted its two keys.
   - **Confirmed on the dev stack's real Neo4j.** The query `WITH {weight: 3, label: 'x'} AS m RETURN [p IN keys(m) | {k: p, v: m[p], int: valueType(m[p]) STARTS WITH 'INTEGER'}] AS props` comes back through `runCypher` as `[{"v":{"low":3,"high":0},"int":true,"k":"weight"},…]`.
   - **What the export then writes.** Feeding `neo4j.int(3)` through `F.relRecord` gives `{"properties":{"weight":{"high":0,"low":3}},"integers":["weight"]}`. That is exactly FC9's case (Cog CITES Sprocket, weight 3).
   - **What is affected.**
     - Integer relationship properties.
     - Integer kept node properties.
     - `kind` survives, because `Number(Integer)` goes through `valueOf`.
   - **Why it matters now.** Story 2 is being built against this format, and AC4 and ADR Decision 4 promise that whole numbers come back as whole numbers.
   - **Why nothing caught it.** The test Cypher engine keeps every number as a JavaScript number, so the stack-free suites can't see it. The Implementer's live scratch export happened to hold no integer properties. On the local dev graph, the only integer-valued relationship property today is `FOLLOWS.timestamp`, which is out of any tapestry's scope.

   **Asked change (Implementer):** turn driver Integers into JavaScript numbers in the rows these reads return, before building records.
   - For example, `neo4j.isInt(v) ? v.toNumber() : v`, recursing into lists, so a list of integers is fixed too.
   - Also decide what happens to a value outside `Number.MAX_SAFE_INTEGER`: refuse it, report it, or write it some other way. Don't silently lose precision.
   - Do the same for any other nested value these reads return.

   **Asked change (Tester, Phase 3, first):** add a guard that fails on today's code, because no current test can see this. Either:
   - unit-test the record path with `neo4j.int(…)` values (both a relationship property and a kept node property), or
   - have the suites' read path hand back driver Integers for nested map values, as the real driver does.

### Non-blocking

1. **`test/operations/export/file.test.js:105–106`: the Implementer edited a test the Tester wrote.**
   - **The rule.** That is against `engineering-team/roles/implementer.md:11` ("If a test is wrong, kick it back to the Tester") and `engineering-team/templates/adr.md:37`.
   - **The edit is right on substance, and I re-derived that.**
     - The export fixtures give the child process `TA_PUBKEY` = the world's assistant key, so `assistantKeys: null` removes only the secret.
     - ADR Decision 1 and Decision 5 define `no-assistant-key` on the pubkey (`getOwnerAssistantPubkey`), which the export legitimately reads.
     - With the Tester's original line, the implementation answers 200 with a full file. I ran this in a worktree: "k-no-key is refused 409 no-assistant-key; got 200 {"format":"tapestry-graph-file",…}".
     - The only way to pass the original line would be to refuse on the missing secret, which contradicts the ADR.
     - The edit tightens the precondition. It doesn't loosen the assertion, and it was disclosed in Deviations.
   - **Ask:** since Blocking 1 sends this story back through the Tester anyway, the Tester should take ownership of this line in that round, so the test diff is the Tester's again.

2. **`test/helpers/cypherEngine.js:762–779` (`valueType`) is authorized.** The test plan's "For the Implementer" note foresaw it, and it is additive. Reading every whole JavaScript number as `INTEGER` is a fidelity gap: it is part of why Blocking 1 stayed invisible. That is worth stating in the engine's header beside the new line.

3. **Decision 7's "no LMDB read" isn't strictly met** (Deviations bullet 3).
   - `_scope.scopeOf` → `_scope.storedJson` (`_scope.js:121–132`) → `tapestry-resolve.resolveValue` → `tapestry-store.get` can read an imported graph's offloaded JSON.
   - It is read-only, and it only happens on a path that then ends in `offloaded-value`.
   - **Ask the operator to ratify it, or amend the ADR's wording.**

4. **Tags are sorted before the placeholders are substituted** (`_file.js:118`, then `file.js:223` and `:300`). So a file's tags aren't necessarily in sorted order of the values it actually writes.
   - One instance's exports are still identical (FC11).
   - The same graph exported from two instances may differ in tag order.
   - **Optional:** sort tags in `sortDoc`, after `neutralize`.

5. **`docs/TAPESTRY_GRAPH_FILE.md:72` says keys "so the file never carries one".** Keys of nodes *outside* the file can appear:
   - in an unresolved link left as it was;
   - in `unresolved-key-link.key`;
   - in `no-address.node`;
   - in `left-out-link.other` for an end with no address.

   **Reword** to "never carries the key of a node in the file".

6. **`file.js:236`: the `encoded-key` scan covers node records only,** not relationship properties. ADR Decision 5's encoded-key rule isn't limited by field. **Optional:** scan relationship records too.

7. **`file.js:116–118`: a root whose `json` tag is an `lmdb:` pointer,** and which the tapestry class thread doesn't reach, is refused `not-a-tapestry` rather than `offloaded-value`. The message misleads in that rare case.

8. **`file.js:211–212`: `nodeRows.find` inside `keys.filter`** is quadratic, up to 5,000 × 5,000 comparisons. That is fine at the cap; a `Map` would be cleaner.

9. **The ADR names `ExportToFileDialog.jsx`, and the dialog is built as `ui/src/pages/tapestries/ExportToFile.jsx`.** Deviations doesn't log this. Cosmetic.

### Harness friction *(each becomes an OPEN.md row, type `meta`)*

1. **This host's `node_modules` is stale.** `micromark`, `bullmq` and `cron-parser` are in `package.json` but not installed, and the dev container lacks `micromark` too. So the eight `operations/export/nostr*` and `markdown-links` suites, and about 15 others, can't run on this machine at all. The Implementer's note credits this to the symlink. Fold it into ledger row `2026-12-08-local-env-file-fails-test-gate`, or open a sibling row.
2. **The test graph engine and the real driver disagree on nested integers.** The engine returns plain numbers; the real driver returns `Integer` objects inside maps. Any operation that reads integers through a map or list projection passes stack-free and breaks live. It is worth a `meta` row, perhaps with a probe in the engine.
3. **Playwright can't launch webkit or Mobile Safari here.** The config runs those two projects on every local run, and they always fail on this NixOS host, because the Nix browser bundle has no WebKit. A reader has to tell those 16 failures apart from real ones by hand.

## Verdict
**CHANGES_REQUESTED**

The diff matches the story, ADR and test plan almost everywhere:
- the scope;
- the placeholders, including the `{{KEY:<address>}}` link rewriting the operator called very important;
- read-only behaviour;
- repeatability;
- access;
- the page's preview and Save/Cancel;
- the format doc and BIBLE rows.

The gate comparison is clean, and I reproduced it myself.

One defect blocks it. On a real Neo4j, every integer the export keeps, other than `kind`, is written as a driver object `{"high":0,"low":3}`, not as a number. That breaks AC4 and Decision 4's integer promise in the exact case FC9 tests, and story 2 is about to be built against this format. The stack-free suites can't see it, because the fake engine returns plain numbers.

The fix is small, but it needs a guard test that fails today. So route it Tester (guard, and take over the EF10 line) → Implementer (convert driver Integers) → re-review.

---

# Round 2

**Date:** 2026-12-08
**Diff:** `git diff 09f40db17 fb18ce0dd`, two commits:
- the Tester's guard, 074b24cce;
- the Implementer's fix, fb18ce0dd.

The ledger rows in 819f64642 are not part of this review.

## Quality gates (run by reviewer, not trusted)

- [x] **The two suites, run directly in this checkout** (HEAD 819f64642, which holds fb18ce0dd plus the three ledger files):
  - `file.test.js`: 13 passed, 0 failed, 0 skipped.
  - `file-contents.test.js`: 15 passed, 0 failed, 0 skipped, FC15 included.
- [x] **The guard fails on the round-1 code.** In a throwaway worktree of fb18ce0dd, I put back round 1's `src/operations/catalog/export/` (51929fffc). FC15 then fails with "no driver Integer ({high, low}) reaches the file; found "          \"high\": 0,"" (14 passed, 1 failed). So the guard tests the defect, not something near it.
- [x] **`npm test`, in a clean worktree of fb18ce0dd.** No `.env`, symlinked `node_modules`, and `BRAINSTORM_BASE_URL=http://localhost:1 TAPESTRY_CONTAINER=no-such-container TAPESTRY_PORT=1`:
  - the run: `20261208T174029Z-1347752-7403 [reviewer-ff1-round2] … on fb18ce0d+dirty — FAIL, exit 1, 9244 passed, 222 failed, 664 skipped, 507/507 suites`;
  - compared with my round-1 run of 51929fffc (`20261208T172410Z-1052175-b46b`, 9246 passed, 219 failed), one suite fails now that didn't then: **`harness-lint`**, with 3 failures;
  - the other 24 failing suites are the same environmental ones as round 1;
  - the arithmetic checks out: 9246 + 1 (FC15) − 3 (`harness-lint`) = 9244.
- [x] **The `harness-lint` failure doesn't come from this diff.** Running `scripts/harness-lint.sh` on fb18ce0dd reports one violation, the rule against verdict words in stories (L14), at `engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md:128`. That line is `- Review: … (round 1: CHANGES_REQUESTED)`.
  - The round-1 review commit 09f40db17 wrote that line. Neither the Tester nor the Implementer touched it.
  - Rule L14 forbids verdict history in stories (ADR harness-gate-integrity/0002).
  - I checked the same story line at 51929fffc (clean), 09f40db17 (violation, at line 118) and fb18ce0dd (violation, at line 128).
  - See "Required in the close-out commit" below.
- [x] **The fix, run on real driver output.** In the `tapestry` dev container I ran one Cypher query with no data, a literal map projected exactly as the export's reads project properties, through `runCypher` and then the new `_file.js`:
  - `relRecord` → `"properties":{"f":1.5,"kind":39999,"label":"x","list":[1,2],"weight":3}`, `"integers":["kind","weight"]`, `"tooLarge":["big"]`, where `big` was 9007199254740993;
  - `nodeRecord` → `"kind":39999`, `"properties":{"tapestryValue":3}`, `"integers":["tapestryValue"]`, `"tooLarge":["content"]`;
  - no `{high, low}` anywhere.

  This query touched no data. I didn't repeat the Implementer's check against a real `FOLLOWS` row.
- [ ] **Playwright not re-run.** The round-2 diff touches no UI file.
- **Taken on report, not verified:**
  - the Implementer's live check against a real `FOLLOWS` row (mine above covers the same code path);
  - the round-1 live scratch export;
  - nobody has clicked the button on a real tapestry in a browser yet.

## Round-1 findings, rechecked

- **Blocking 1, the driver's integers, is fixed.**
  - `_file.js:103–111` adds `plainValue`:
    - a driver Integer in the safe range becomes `toNumber()`;
    - one outside it is marked `tooLarge`;
    - a `bigint` is handled the same way;
    - lists are walked.
  - It is used for each kept node property (`_file.js:123`), for `kind` (`:132`) and for each relationship property (`:150`).
  - An integer that is too large is left out and reported `left-out-property`, never rounded (`file.js:233` for nodes, `:246` for relationships). ADR Amendment 1 item 2 and `docs/TAPESTRY_GRAPH_FILE.md` say the same.
  - `relRecord` now returns `{ record, tooLarge }`, and its only caller (`file.js:244–246`) was updated.
- **The guard is sound.** `cypherGraphFake.js`'s `driverShaped` mirrors what `toJS` leaves:
  - a whole number as a row value, or inside a top-level list, stays plain;
  - one anywhere inside a map becomes `neo4j.int(n)`, node maps included, which matches `toJS` spreading a node's `properties` without converting them.
  - It is opt-in (`driver: { integers: true }`), so no other suite's rows change. The gate comparison bears that out.
- **Non-blocking 1, the EF10 line:** the Tester adopted it in the test plan's "Round 2" section. Closed.
- **Non-blocking 3, the value-store read:** ADR Amendment 1 item 1 logs it as ratified by the operator. Decision 7 now reads "no LMDB write and no LMDB value in the file". Closed.
- **Non-blocking 4, tag order:**
  - `sortDoc` (`_file.js:203`) now re-sorts each node's tags after `neutralize`, so the order follows the values the file writes.
  - The format doc says so.
  - FC11 and FC15 still pass.
  - Closed.
- **Non-blocking 5, the doc's wording:** `docs/TAPESTRY_GRAPH_FILE.md:72` now says "never carries the key of a node it holds". Closed.
- **Non-blocking 9, the dialog's file name:** logged in Deviations. Closed.
- **Non-blocking 6, 7 and 8 stay open.** Deviations logs them as not addressed this round:
  - the encoded-key check skips relationship properties;
  - an offloaded root is refused `not-a-tapestry`;
  - a quadratic lookup.

  None blocks.

## New findings

### Blocking
None in this diff.

### Non-blocking
1. **`_file.js:103–111`: a list of integers loses its integer-ness.** `plainValue` writes the numbers plainly. But `integers` only names properties whose `valueType` *starts with* `INTEGER`, and a list's type is `LIST<INTEGER NOT NULL> NOT NULL`. So a list-of-integers property is in the file with no marker, and story 2 would write it back as floats.
   - None of the kept properties holds a list today.
   - Relationship properties could, though no firmware relationship property is a list on this dev graph.
   - **Ask:** note it for story 2's ADR, or widen the `integers` rule later.
2. **The safe-range path has no suite test.** `plainValue`'s `tooLarge` branch and its two `left-out-property` reports (`file.js:233`, `:246`) are covered only by my hand check above and the Implementer's. This is a small, conservative branch.
   - **Optional:** a FC-row where the fake holds a value past 2^53.
3. **`_file.js:96–99`: a stale doc comment.** The JSDoc that described `nodeRecord` now sits above `plainValue`'s section, and still lists `nodeRecord`'s old return shape, without `tooLarge`. Cosmetic. The header list at `:12–15` is correct.

### Harness friction
1. **The round-1 review's close-out wrote a verdict word into the story's "Linked artifacts" line, which rule L14 forbids.** `workflows/5-review.md` doesn't warn the session that fills in that line.
   - That line now fails `harness-lint` on the branch.
   - It is worth a `meta` row, or a sentence in the workflow: the Review link carries the path only.

## Required in the close-out commit (not a code change)

The main session's PASS commit, the one that sets `**Status:** Done` on the story, **must** also rewrite the story's line 128 from:

`- Review: engineering-team/reviews/firmware-from-file/1-export-a-tapestry-to-a-file.md (round 1: CHANGES_REQUESTED)`

to the path alone, with no verdict word.

Otherwise the branch carries a new `harness-lint` failure (rule L14) into the merge. Then re-run `bash scripts/harness-lint.sh` and confirm it reports 0 violations.

## Verdict (round 2)
**PASS**

The one blocking defect from round 1 is fixed at its root:
- driver Integers are turned into numbers wherever the export reads properties, and integers too large are reported rather than rounded;
- a guard the Tester owns now fails on the old code and passes on the new;
- I confirmed the fix on real driver output, not only on the fake.

Every non-blocking item is either closed or logged in Deviations. The test change is now the Tester's. The gate comparison shows no suite that this diff made fail.

The one new gate failure, `harness-lint`, comes from the round-1 review's own story edit. It is fixed in the close-out commit as stated above.
