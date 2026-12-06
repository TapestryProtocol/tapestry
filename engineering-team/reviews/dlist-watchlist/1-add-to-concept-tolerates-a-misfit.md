# Review: Story 1 — `graph add-to-concept` tolerates a misfit

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-05
**Diff:** `git diff ef922588f...HEAD` (HEAD `e10838111`), branch `feat/dlist-watchlist`. Five commits: `fcbc3b212` story, `fafdfbe18` ADR, `5655c7395` failing tests, `7f8f87355` GB3 re-aim (test plan Amendment 1), `e10838111` implementation.
**Against:** story [`1-add-to-concept-tolerates-a-misfit.md`](../../stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md) (AC1–AC5, two Deviations), ADR [`dlist-watchlist/0001`](../../decisions/dlist-watchlist/0001-add-to-concept-tolerate.md) (Decisions 1–10), test plan [`1-…test-plan.md`](../../stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.test-plan.md) (TT1–TT19, Amendment 1), book [`audits/dlist-watchlist/book.md`](../../audits/dlist-watchlist/book.md).

**Round 1.** The AC5 live check (an admin agent, the external CLI, a scratch stack) didn't finish in this round: the first scratch boot never answered, because the local image's packages lack `ioredis`, which today's `src/` needs. A second boot, borrowing the shared stack's package volume read-only, was under way when this verdict was recorded. The two blocking findings don't depend on it, so the verdict stands, and the live check runs against the fixes in round 2, its record under `tmp/live-check-dlist-1/`.

## Quality gates (run by reviewer, not trusted)

- [ ] **The full gate** (`npm test`): not run, by the session's constraint. The local stack on :7778 serves the main checkout, not this worktree, so its live-tier suites would test another branch, and the session was booting a scratch stack on this 8 GiB machine at the same time. The Implementer's full run `20261205T224129Z-55923-cfcb` (FAIL, 15 suites) was read for context only.
- [x] **A scoped gate**, at `e10838111` on a clean tree (`dirty: false`), every endpoint dead: `BRAINSTORM_BASE_URL=http://127.0.0.1:9 TAPESTRY_PORT=9 TAPESTRY_CONTAINER=no-such-container NEO4J_URI=bolt://127.0.0.1:9 REDIS_PORT=9`, `GATE_JOBS=4`. It ran the real engine (`runGate` from `test/helpers/gateRunner.js`) over 13 registry entries: `operations.test.js` (every suite under `test/operations/`), `graph-rules-builder`, `graph-rule-firmware`, `firmware-element-sync`, `external-cli`, `openapi-coverage`, `openapi-document`, `admin-action-sweep`, `admin-action-sweep-access`, `admin-action-sweep-named`, `schema-save-finds-the-right-header`, `llms-txt` and `harness-lint`. Its `npm run gate:status -- --run 20261205T231413Z-91176-2391` line, path shortened:

  ```
  20261205T231413Z-91176-2391 [dlist-1-review-r1] started 2026-12-05T23:14:13.864Z on e1083811 — FAIL, exit 1, 1964 passed, 79 failed, 41 skipped, 141/141 suites; failed: operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/graph/delete-set, operations/graph/update-node-shared · <worktree>/tmp/gate-runs/20261205T231413Z-91176-2391.json
  ```

  - **The eight `operations/export/*` failures are environmental, cause confirmed.** Every failure in the record is `Cannot find package 'micromark' imported from …/src/lib/markdownLinks.js`. `package.json:79` pins `micromark` 4.0.2, and the main checkout's `node_modules`, which the worktree links to, has no `micromark` folder. The diff touches no export code, no `markdownLinks.js` and no `package.json`.
  - **`operations/graph/delete-set` and `operations/graph/update-node-shared`** failed on timing, not on an assertion. delete-set: "the harness timed out after 100000 ms" (5 passed, 26 failed). update-node-shared: "the child printed no result" (12 passed, 1 failed). Load average was 30–37 on 8 CPUs while the scratch stack booted. Neither suite's code or fixtures is in the diff. Each re-run alone in the worktree, with the same variables: "graph delete-set: 31 passed, 0 failed, 0 skipped" and "what graph update-node shares: 13 passed, 0 failed, 0 skipped".
  - **The suites this diff touches or neighbours, from the same record:** add-to-concept-tolerate 19/19; add-to-concept 60/60; header-as-element 22; change-entry-fields 3; element-schemas 14; create-element 39; update-node 46; history 8; rules/element-fits-schema 11; rules/enumerated-value-allowed 17; rules/list-rules 8; import/nostr-order 11; external-cli 53; openapi-coverage 13; openapi-document 10; admin-action-sweep 9, -access 13, -named 6; graph-rules-builder 26; graph-rule-firmware 13, 4 skipped (live); firmware-element-sync 23; harness-lint 85; llms-txt 12, 15 skipped; schema-save-finds-the-right-header 26, 2 skipped.
- [x] **Red before green**, in scratch copies made with `git archive`:
  - At `7f8f87355`, `add-to-concept-tolerate.test.js`: 0 passed, 19 failed. The reasons match the test plan's Verification: `unknown-input` for `tolerate` (TT1–TT8, TT10–TT14, TT16); TT9 and TT15 got the old message with no way-on; TT17 found no `tolerate` input; TT18 found no `tolerated` in `required`; TT19 found nothing in the rulebook.
  - `graph-rules-builder`: 26/26 at `5655c7395`; 25/1 at `7f8f87355` (GB3, which then expects the new Source); 26/26 at HEAD. So the Amendment 1 re-aim is red until the rulebook changes, and changes only GB3's two Source strings.
  - `git diff 7f8f87355 HEAD -- test/` is empty, so the implementation changed no test. `git diff fafdfbe18 7f8f87355 -- src firmware docs BIBLE.md` is empty, so the test phase changed no code.
- [x] **Breaking the real code**, one break at a time in a scratch copy of HEAD, each run against the tolerate suite (and, where named, a neighbour). Each break was caught. The copy compared equal to HEAD afterwards (`diff -r -q`).

  | Broken | Failed |
  |---|---|
  | the `stop` throw gone, so `no-schema` is tolerated (`add-to-concept.js:250`) | TT10 |
  | rule 10 skipped under tolerate once rule 4 finds a misfit (`:251`) | TT14 |
  | rule 10's way-on sentence dropped (`:266`) | TT15 |
  | the `misfit-tolerated` changes dropped (`:318`) | TT3, TT4, TT5, TT12, TT13, TT14 |
  | the two rules' order swapped under tolerate (`:247`) | TT14 |
  | rule 4's way-on dropped, `memberMisfit` kept (`:260`) | TT9 (add-to-concept's own 60 still pass) |
  | `tolerated: []` gone from the `already-element` answer (`:176`) | TT8, TT18 |
  | rule 10's problem path not `f.field` (`:48`) | TT13 |
  | `findingsOf` not setting `rule` (`_schemas.js:312`) | TT2, TT3, TT5, TT6, TT9, TT10, TT12–TT16, TT18; create-element CE20, CE22, CE50, CE52–CE54 |

- [x] **Probes**, in a scratch copy of HEAD, through the suite's harness (`graphOpsSuite.runHarness`) over the suite's own fixtures:
  - The rule-10 answers (`v-only`, `v-both`, a project given as an object) and the wordTypes-only answer validate against the declared result (TT18 validates only the rule-4 answers).
  - Rule 10 runs safely over JSON rule 4 has refused: a project `{"a":1}` gives both findings, with no throw.
  - The rule-10 `tolerated` message, its one problem's message and the `misfit-tolerated` change's problem all end "… graph create-element there adds one. Nothing changed." `graph history --node <concept>` returns that text from the stored entry. This is Blocking 1.
  - For a value-not-allowed with no schema misfit, `concepts[0].fits` is `true` and `tolerated` lists the rule-10 finding. See Non-blocking 1.
  - The wordTypes-only refusal without tolerate reads: rule message, then `memberMisfit`'s way on, then "The same call with tolerate: true adds the node anyway …". The order matches Decision 4.
- [x] **`node src/firmware/graph-rules.js --check`**, in the scratch copy of HEAD: "the 12 items in firmware/active/concepts/graph-rule/elements are current."
- [ ] **AC5's live check:** not run in round 1 (see the note above). It runs in round 2, against the fixes.
- [ ] `npm run test:playwright`: not applicable; no UI change.
- [ ] _Lint, typecheck and build not configured: skipped._

## Spec adherence

| AC | Covered by | Result |
|---|---|---|
| AC1: a misfit is added when tolerated (invalid-fields, value-not-allowed, both); nothing made up; `outcome: added`; says it was tolerated; every problem, capped at twenty in the message; the verdict says it doesn't fit | TT1, TT2, TT6, TT12, TT13, TT14, TT18 | Met, with one wording gap: for a value-not-allowed alone, the `concepts` verdict says `fits: true`. Non-blocking 1. The capped message is rule 4's `listProblems`; `problems` is uncapped (Decision 5). |
| AC2: another author's item as it is, kept beside, letter unchanged, missing description listed; a re-import keeps membership and section | TT5; `import/nostr-order.test.js:225–250` (a kept-beside membership survives a re-import, whatever add made it); live check | Met in the stack-free tier. The re-import half rests on the existing nostr-order test, since a tolerated add stores exactly what any kept-beside add stores (`HAS_ELEMENT`, `tapestryOwnSections`). Live check pending. |
| AC3: without tolerate, refused as today and names tolerate; tolerate on a fit gives `[]`; never lets through no-schema or an earlier refusal; a repeat is `already-element` | TT7, TT8, TT9, TT10, TT11, TT15 | Met. TT11 samples three of the earlier refusals. The rest hold by construction: `inputs.tolerate` is read once, at `add-to-concept.js:245`, inside step 9, after every refusal in steps 1–8 (`git grep -n tolerate` on the file). |
| AC4: the entry records the tolerated add and every problem; `graph history` by concept and by node shows it | TT3, TT4, TT5 | Met in shape. Its content carries a false sentence for rule 10: Blocking 1. |
| AC5: rulebook §7 and §10, BIBLE §10, `/docs` and the agent listing from the declaration, the internal CLI, the external-CLI live check | TT16, TT17, TT19; `graph-rules.js --check`; live check | Met, except that the declaration's words name the wrong rule: Blocking 2. Live check pending. |

- [x] No criterion silently dropped.
- [x] No behavior added beyond the story. `tolerate` is on add-to-concept alone, and the other element writes are unchanged.

## ADR adherence

| Decision | Code | Holds |
|---|---|---|
| 1. The input, `inputs.tolerate === true`, `repeatKey` unchanged | `add-to-concept.js:68`, `:245`, `:124` | Yes. The description is the ADR's, word for word. |
| 2. `TOLERABLE` frozen; `no-schema` and steps 1–8 never tolerated | `:41`, `:249–250` | Yes |
| 3. Under tolerate: rule 7's findings, a non-tolerable one thrown as `checkElements` would; rule 10 always run; rule 7's kept first | `:245–253` | Yes. Rule 7's write form gives at most one finding for one item, `invalid-fields` or `no-schema` (`element-fits-schema.js:104–105`); rule 10 gives only `value-not-allowed` (`_enumerations.js:345`). |
| 4. Without tolerate, today's code; both tolerable refusals end with `tolerateWayOn`, after `memberMisfit`; code, status and `rule` unchanged | `:254–268`, `_memberships.js:162–164` | Yes. A section-writing call used to rethrow `e` itself and now rethrows `refusal(e.code, …, e.extra)`; `Refusal` keeps `rule` in `extra` (`refusal.js:22`), so the answer is the same apart from the added sentence. |
| 5. `tolerated`, required, `[]` when nothing tolerated; `{ rule, code, message, problems }`; the note's sentence | `:44–49`, `:83–96`, `:176`, `:307`, `_memberships.js:166–168` | Yes, as written. Following it literally carries rule 10's closing "Nothing changed." into the answer and the entry: Blocking 1. |
| 6. One `misfit-tolerated` change for each kept finding, after the others; CHANGE gains `problems`; `rule` widened | `:318`, `changes.js:78–83` | Yes |
| 7. `findingsOf`; `checkElements` and `checkRule` over it, with the same throws | `_schemas.js:302–341` | Yes. One shared `throwFindings`. |
| 8. The description's paragraph | `:61` | Yes, with the recorded Deviation (fix paths, not "story 2"). Its "rule 10" is Blocking 2. |
| 9. Rulebook §7 and §10, regeneration, BIBLE, catalog row | `docs/GRAPH_RULES.md`, the two element files, `BIBLE.md:504`, `docs/GRAPH_OPERATIONS_CATALOG.md` | Yes. `--check` is clean, and the BIBLE bullet is the ADR's word for word. |
| 10. No TIP | — | Yes: no rule's *Says* changes. |

- [x] Files match the implementation notes. `element-schemas.test.js` gained no direct `findingsOf` test, but break 9 shows the suites catch a broken one. Non-blocking 3.
- [x] Layering respected: one write, one helper module, the shared words in `_memberships.js`, the shape in `changes.js`.
- [x] No new dependency.

## Concept-graph integrity

- [x] Handles: the only concept touched is `graph-rule`, through its two element files. They are made by `src/firmware/graph-rules.js`, which keys them by the runtime TA. No handle is written into code.
- [x] **Firmware reinstall: none needed. I judged this rather than assumed it.**
  - The two element files are regenerated from the rulebook, as ADR graph-operations-first-slice/0041 requires (they are never kept by hand, and three stack-free suites fail when they drift). So not changing them was not an option once the rulebook changed.
  - Nothing reads that wording to decide a write, and nothing installs firmware unasked. The install runs only on `POST /api/firmware/install` (`src/api/normalize/index.js:5736`). No startup code, deploy workflow or UI calls it: `git grep` over `src/`, `setup/`, `docker/`, `bin/`, `.github/` and `ui/src` finds no caller, and `scripts/scratch-stack.sh` and `scripts/brain-drill.sh` call it for scratch stacks only.
  - What an instance sees without a reinstall: `rules list-rules` takes each rule's words from the deployed files and compares the graph's element with them. So on any instance whose graph holds the old elements, it shows the new words for 7 and 10 and reports them `installed: differs` until an install (`list-rules.js:6–8`, `:45`).
  - An install updates only the instance's own graph-rule elements in place and never signs over another author's (`element-sync.js`, `updateElements`). The operations refuse graph-rule edits in the graph ("a rule is changed in the rulebook, never in the graph", `_memberships.js:107`), so there is no owner edit of these elements for an install to overwrite.
  - That fits the owner's practice. One sentence of the ADR's Consequences is inaccurate: Non-blocking 4.
- [x] Orientation: the ADR records that the stack was down and that it followed AGENTS.md §2's fallback ladder. The new code reads the graph only through the existing operation helpers.

## Things tests can't catch

- [x] No secrets in committed files. The live check's `admin.key` and `keys.json` are under `tmp/`, which is gitignored; keep them out of the review commit.
- [x] No debug logging, no `console.log`, no TODO, no commented-out code in the diff (`git diff … -- src test`).
- [x] **Refusal ordering:** `tolerate` is read only inside step 9 (`:245`), so `bad-fields`, `made-elsewhere`, `name-in-use`, the length limit (`:228`) and every earlier refusal run as before. Under tolerate, `no-schema` throws before rule 10 runs, as it does without.
- [x] **A non-tolerable finding slipping through:** the `stop` check (`:249`) is per rule, and the codes each rule can give are bounded (see Decision 3). Break 1 shows TT10 catches its removal.
- [x] **The `memberMisfit` path:** without tolerate, a call that writes no section gets the rule's message, then `memberMisfit`, then the way-on (probe). With tolerate, that call is added and the misfit is listed (TT12). Fields given in such a call are still not written, and `differs` names them, as before.
- [x] **Schema and result validity:** every answer probed validates, rule-10 and wordTypes-only answers included. The change shape publishes `problems` in add-to-concept's and history's result.
- [x] **Concurrency:** no new lock or read order; the tolerate branch sits inside the same locked step 9.
- [x] **Security:** no new access path. The operation stays `owner-and-admins`, plus the in-instance command; `tolerate` is schema-validated as a boolean (TT11, `invalid-input`).
- [x] **Principles:** nothing subjective is stored on a node (principle 3). The record is history, and the current verdict is still computed at read (`concepts`). A tolerated add is an ordinary graph write, and the re-import keeps it (principle 4).
- [x] **Scope:** the diff matches the story. The book and epic files are the story commit's intake.

## House rules check

- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling; no new dependency (`package.json` is not in the diff).
- [x] No TA pubkey written into code: `git diff ef922588f...HEAD -- src test | grep 82b75e47` is empty.

## Product-guide adherence

Not applicable: an acceptance-frame book with no PRD, and no UI.

## Findings

### Blocking

1. **`src/operations/catalog/graph/add-to-concept.js:47–48` (with `:318`): a tolerated rule-10 finding records "Nothing changed." in the answer and, durably, in the change entry of a write that changed the graph.**
   - `toleratedOf` takes the finding's `message` whole, and for rule 10 also uses it as the one problem's message. That message is the refusal's text, which ends "… and graph create-element there adds one. Nothing changed." (`_enumerations.js:473`, `say.notAllowed`).
   - The probe shows the sentence in `tolerated[].message`, in `tolerated[].problems[0].message`, in the `misfit-tolerated` change's `problems`, and in what `graph history --node <concept>` returns.
   - AC4 exists so that "the owner or an LLM can list a concept's tolerated adds and see what each one lacks". The record it reads says nothing changed, inside the entry of the change, and history entries are never rewritten, so every tolerated value-not-allowed written before a fix keeps the false sentence.
   - Rule 4's message has no such sentence, so only rule 10 is affected.
   - Decision 5 asked for "the refusal's text", and the ADR didn't notice that this refusal's text ends in a claim about the call.
   - **Asked change:** a tolerated finding's words (both `message` and rule 10's problem message) must not carry the refusal's closing "Nothing changed.". For example, strip that closing sentence in `toleratedOf`, or have the rule 10 check give its reasons so that a problem is built without the refusal's ending. Pin it with an assertion in TT13/TT14 that no `tolerated` message and no `misfit-tolerated` problem says "Nothing changed". That is a Tester change (a test-plan amendment), and Decision 5's wording needs a matching amendment by the Architect.

2. **`src/operations/catalog/graph/add-to-concept.js:61` (and `:85`, `:93`): the published description calls `enumerated-value-allowed` "rule 10", which in this description's own numbering is a different rule.**
   - The description names rules by BIBLE §10's numbers: its third paragraph glosses "BIBLE §10, rule 4: the rule `element-fits-schema`". The new paragraph then says "Both rules still judge it, rule 10's even when rule 4 finds a misfit".
   - BIBLE §10's rule 10 is "Concept slugs MUST be locally unique" (`BIBLE.md` §10 table).
   - Five other operations already publish that meaning. `_concepts.js:757`, in the results of create-concept, update-concept, declare-shared, defer-sharing and wire-to-shared, says the slug is "what rule 10 keeps unique among this instance's concepts".
   - `enumerated-value-allowed` is rule 10 only in the rulebook's numbering, and the description never names it.
   - The `tolerated` result descriptions repeat the mix: "rule 4's first" (`:85`) and "rule 4's …; rule 10's …" (`:93`).
   - This text is exactly AC5's third bullet: it reaches `/docs` and the agent listing on every instance.
   - **Asked change:** in the description and the two result descriptions, name the rules as the answer's own `rule` values name them, `element-fits-schema` and `enumerated-value-allowed` (or BIBLE's rule 4 and the rule's name), so that no published "rule 10" means value-not-allowed. TT17's word list can gain `enumerated-value-allowed` to pin it (a Tester change).

### Non-blocking

1. **AC1's "the answer's verdict for the concept says that the node doesn't fit"** is met for `invalid-fields`, but not for a value-not-allowed alone. There `concepts[0].fits` is `true` (probe), because `concepts` is by definition the schema's verdict (`_elements.js:548–560`). `tolerated` and the note do say it. The ADR's Context reads AC1's clause as rule 4's verdict only. Optional: record that reading on the story (for example as a Deviation) so the AC and the build agree, or have TT13 assert what the answer does say.
2. **TT18 validates only the rule-4 answers** (`own-missing`, `own-missing-again`, `dutch`, `fits`, `own-type`). The rule-10 and wordTypes-only answers validate too (probe), but nothing pins them. Optional: add `v-only`, `v-both` and `wt-gr` to its list.
3. **No direct `findingsOf` test.** The ADR's notes asked for one in `element-schemas.test.js`, and the plan doesn't list one. The refactor is covered indirectly: break 9 failed both this suite and create-element. Optional.
4. **The ADR's Consequences, "The owner's instance":** "his copies of entries 7 and 10 keep their old text until he edits them". The operations refuse graph-rule edits in the graph (`_memberships.js:107`, `_elements.js:176`), and a firmware install is what brings them in line. It also doesn't mention the visible effect: `rules list-rules` shows the new words and reports 7 and 10 `installed: differs` until then. Optional wording fix when Decision 5 is amended.
5. **The tolerate way-on sentence "adds the node anyway"** is loose for a call that only puts a node already in the concept into a set (the wordTypes-only path). There, nothing new joins the concept; the set's link and `wordTypes` are written. Not misleading enough to block.

### Harness friction

1. **OPEN.md #28 still applies.** `templates/review-checklist.md:64` puts `## On PASS (same commit)` after `## Verdict`, and `scripts/lib/review-verdict.awk` takes the last verdict token on a heading or bold line. A two-line fixture through the awk prints `PASS` for a review that requests changes. This review puts its close-out above the verdict to avoid it, as earlier reviews did. The row is OPEN already, so no new row.
2. **The linked `node_modules` lacks `micromark`**, so the eight `operations/export/*` suites fail in this worktree as they do in the main checkout. That is ledger row `ledger/2026-12-03-main-checkout-lacks-micromark.md`, already open, so no new row.

## Close-out (same commit as the verdict, when it allows)

- Not applicable while the verdict below requests changes: the story stays `**Status:** Approved`.
- Completion detection: book `dlist-watchlist` has four acceptance-frame bullets, and this story serves the first alone. The book would not look complete even after this story is done, so no `/close-book` offer.

## Verdict

**CHANGES_REQUESTED**

Two blocking findings, both in the words the operation publishes and records: a tolerated rule-10 finding records "Nothing changed." in the entry of a write that changed the graph (Blocking 1), and the published description calls `enumerated-value-allowed` "rule 10", which in its own numbering is the slug rule (Blocking 2). Blocking 1 needs an amendment to Decision 5 and to the test plan before the Implementer's fix; Blocking 2 needs the test plan's TT17 to pin it. The behavior itself meets AC1–AC4 in the stack-free tier.

---

## Round 2 (2026-12-05)

**Diff since round 1:** `git diff 42fe8651f...419b4c52d`. Three commits:
- `98cf3f9da` ADR dlist-watchlist/0001 Amendment 1.
- `37dae92c9` test-plan Amendment 2 and the suite's new assertions.
- `419b4c52d` the fix, in `add-to-concept.js` alone.

I checked each fix as a new claim, including the one that adopted my own suggested wording (role rule 10).

### Quality gates (run by reviewer, not trusted)

- [ ] **The full gate** (`npm test`): not run, for round 1's reason. The local stack serves the main checkout, and this machine had no room for more.
- [x] **The same scoped gate as round 1**, at `419b4c52d` on a clean tree: the same 13 registry entries, the same dead endpoints, `GATE_JOBS=4`. Its `npm run gate:status -- --run 20261206T003553Z-37560-df93` line, path shortened:

  ```
  20261206T003553Z-37560-df93 [dlist-1-review-r2] started 2026-12-06T00:35:53.412Z on 419b4c52 — FAIL, exit 1, 1991 passed, 52 failed, 41 skipped, 141/141 suites; failed: operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr · <worktree>/tmp/gate-runs/20261206T003553Z-37560-df93.json
  ```

  - **The eight failures are round 1's `micromark` eight and nothing else.** Every failure in the record is `Cannot find package 'micromark'` (ledger row `2026-12-03-main-checkout-lacks-micromark`); the fix touches no export code.
    - `delete-set` and `update-node-shared`, which timed out under load in round 1, pass here: 31/0 and 13/0.
    - The suites the fix's words and answer reach all pass: add-to-concept-tolerate 19/0; add-to-concept 60/0; memberships-agent-through-cli 2/0; header-as-element 22; history 8; operations (the catalog's own checks) 49; external-cli 53; openapi-coverage 13; openapi-document 10; llms-txt 12, 15 skipped; harness-lint 85; graph-rules-builder 26; graph-rule-firmware 13, 4 skipped; firmware-element-sync 23.
- [x] **Red before green.**
  - At `37dae92c9` (a scratch copy), the suite is 16 passed, 3 failed: TT13 and TT14 find rule 10's tolerated words ending "… Nothing changed.", and TT17 finds "rule 4's first" in the `tolerated` description. That is Amendment 2's Verification exactly.
  - At `419b4c52d`: 19 passed, 0 failed.
  - Each phase changed only its own files. `git diff 37dae92c9 419b4c52d -- test/` is empty. `git diff 98cf3f9da 37dae92c9 -- src firmware docs BIBLE.md` is empty. `98cf3f9da` changes the ADR alone, and `419b4c52d` changes `add-to-concept.js` alone.
- [x] **Breaking the fix,** one break at a time in a scratch copy of `419b4c52d`. Each was caught, and the copy compared equal to HEAD afterwards.

  | Broken | Failed |
  |---|---|
  | the strip gone (`add-to-concept.js:50`) | TT13, TT14 |
  | rule 10's problem keeps the unstripped words (`:55`) | TT13, TT14 |
  | the strip cutting the whole last sentence, not just "Nothing changed." (`:44`) | TT13 |
  | the refusal without tolerate stripped too (`:274`) | TT15 |
  | "rule 10's even when rule 4 finds a misfit" back in the description (`:69`) | TT17 |
  | "rule 10's, one, the field and its values" back in the `problems` description (`:101`) | TT17 |

- [x] **The published words, read back.**
  - `withOperationDocs` for `POST /api/tapestry/graph/add-to-concept` has no "rule 10", and it names both `element-fits-schema` and `enumerated-value-allowed`.
  - The new paragraph is accurate. "Both rules still judge it, `enumerated-value-allowed` even when `element-fits-schema` finds a misfit" is the loop at `:255`. The parenthetical "(`invalid-fields`, by `element-fits-schema`) … (`value-not-allowed`, by `enumerated-value-allowed`)" pairs each code with its rule, as `TOLERABLE` and the two rules' declared refusals do.
  - The rest of the description still names "BIBLE §10, rule 4: the rule `element-fits-schema`", which is right in BIBLE's numbering.
- [x] **The AC5 live check, stack-free (reviewer probe XT1).**
  - The probe, in a scratch copy of `419b4c52d`, is built from `memberships-agent-through-cli.test.js`'s own harness. `test/helpers/externalCliServer.js` serves the real catalog with the real sign-in, over the membership seed plus Dutch: another author's letter, `{"name":"Dutch"}`.
  - The agent is `clients/cli/bin/tapestry.js`, unchanged, holding an admin's own key.
  - The steps and what each gave:
    1. `graph add-to-concept --node <Dutch> --concept <beagle>` exits 1 with `invalid-fields` by `element-fits-schema`. Its message names `beagle.description` and ends "The same call with tolerate: true adds the node anyway …". The graph is unchanged, with no entry.
    2. The same with `--tolerate true` exits 0: `outcome: added`, `kept: beside`, `by: { role: admin, pubkey: <the agent's> }`, `tolerated` naming `beagle.description`. The request the CLI sent has `"tolerate": true`, a boolean: the CLI typed it from the listing, with no change to the CLI.
    3. `graph history --node <beagle>` exits 0 and returns that entry, by the admin, with its `misfit-tolerated` change and problem.
    4. Dutch's tags and json tag are as they were.
  - XM1 itself never passes `--tolerate`, so on its own it proves less than claimed. The probe adds the missing step.

### The fixes, checked

| Round-1 finding | Fix | Holds |
|---|---|---|
| Blocking 1: "Nothing changed." recorded in a tolerated rule-10 finding | `toleratedOf` strips a closing `/\s*Nothing changed\.\s*$/` (`add-to-concept.js:44`, `:50`) and uses the stripped words for rule 10's one problem (`:55`), so in the `misfit-tolerated` change too. The `message` description says so (`:100`). ADR Amendment 1 item 1 amends Decision 5. | Yes. Only the closing sentence goes: TT13 pins that the message still ends "graph create-element there adds one.", and break C shows it. Rule 10's message always ends with that fixed sentence (`_enumerations.js:473`), so a quoted value can't be what is stripped. The refusal without tolerate keeps it (TT15, break D). Rule 7's message never had it. Entries written before this fix: none outside tests, since the feature isn't merged. |
| Blocking 2: "rule 10" in the published description | The tolerate paragraph (`:69`) and the `tolerated` and `problems` descriptions (`:93`, `:101`) name the rules by name. ADR Amendment 1 item 2. | Yes. TT17 now fails on any "rule 10" in the description, inputs or result (breaks E and F). The code comments keep the rulebook's numbers, which aren't published. |
| Non-blocking 2: TT18 left out the rule-10 and wordTypes-only answers | TT18 validates `v-only`, `v-both` and `wt-gr` too | Yes |
| Non-blocking 4: the ADR's "until he edits them" | Amendment 1 item 3 | Yes. It matches the code: graph-rule elements are refused for edits (`_elements.js:176`, `_memberships.js:107`), and `list-rules` reports `installed: differs` (`list-rules.js:45`). |
| Non-blocking 1 (AC1's verdict for a value-not-allowed alone), 3 (no direct `findingsOf` test), 5 ("adds the node anyway") | Not taken up | Each still non-blocking, as round 1 said. |

### The AC5 live check, judged

The scratch-stack live check didn't run, in either round. **I don't block on it.**

- **What the record shows** (`tmp/live-check-dlist-1/`):
  - Boot 1 was terminated (`boot.err`). Its cause, the image's packages lacking `ioredis`, is the session's diagnosis; the record shows only the termination. Git agrees with it: `src/api/streaming-etl/index.js:10` requires `ioredis`, which `package.json` first gained on 2026-04-11 (`be46dcb43`). I didn't check the image's date, since I made no container calls.
  - Boot 2 reached "installing firmware" and failed there: `boot2.out` is `exit 28`, curl's time limit.
  - Both are the environment's failures, not the branch's.
- **Why the gap is small enough to accept:**
  - The steps the live check would run, ran through the same external CLI with the real catalog and the real sign-in (probe XT1 above).
  - The tolerate branch adds no statement the graph runs. Under tolerate, step 9 calls the two rules it called before, in the same transaction, and step 10 writes what any add writes.
  - Rule 10 now also runs after a rule-4 misfit. Its read sends the graph only the strings that parse as references (`_enumerations.js`, `refOf`), so JSON that fails the schema adds no new parameter types to a statement.
  - The new data, `problems`, reaches Neo4j only inside the entry's `changes`, which is stored as JSON text (`changes.js:167`, `JSON.stringify(changes)`).
  - The re-import half of AC2 is `import/nostr-order.test.js:225–250`, and a tolerated add stores exactly what that test re-imports over.
  - Story 22's review, in its round 2, accepted no live re-check when no statement the graph runs had changed and the path was in-process logic the fake runs too. This case is weaker, since here no round ran live. Still, story 22's round-1 live check ran add-to-concept's statements, its refusal of `invalid-fields` included (that review's L1h), and this branch adds none.
- **What stays unproven:** these unchanged statements on a real Neo4j with this branch's code, and a real relay's re-import.
  - Record it on the story: the session should add a line under `## Deviations` in the review commit. AC5's last bullet was met stack-free by the reviewer's probe XT1, because no scratch stack could boot on this machine.
  - File a follow-up to run the live check once a scratch stack can boot here (ledger row `2026-12-01-scratch-stack-fails-on-stale-image`, OPEN #69), or on staging with the owner's OK.

### Findings

#### Blocking

None.

#### Non-blocking

1. **The coordinator's evidence note overstated XM1.** It said "TT16 and XM1 run the real catalog with the real sign-in, through the external CLI".
   - TT16 runs the command inside the instance, with no sign-in.
   - XM1 runs the external CLI but never passes `--tolerate`.
   - Probe XT1 closes the gap. Optional: add it to the suite as an XM-style test, so the external-CLI half of AC5 stays pinned without a scratch stack.
2. Round 1's Non-blocking 1, 3 and 5 stand as written.

#### Harness friction

1. **Known: the live check depends on a local image that can't run today's `src/`.** This is ledger row `ledger/2026-12-01-scratch-stack-fails-on-stale-image.md` (OPEN), with OPEN #69 behind it: the image predates `be46dcb4`, which added `ioredis`. The row records a workaround, `npm ci --omit=dev` inside the throwaway container. Round 2's boot 2 used a variant, borrowing the shared stack's package volume. That started the app, but the firmware install then ran out of time on a loaded 8 GiB machine. The row could gain that second limit. No new row.

### Close-out (same commit as the verdict)

- Story `**Status:**` → `Done`, in place (the session applies it, with the Deviation line above).
- Completion detection: book `dlist-watchlist`'s acceptance frame has four bullets, and this story satisfies the first alone ("Tolerated adds"). Fixing later, adopting and the trigger are stories still to plan, so the book doesn't look complete: no `/close-book` offer.
- Until the story's status is flipped, `harness-lint` L1 will flag the story against this verdict. That is expected, and the flip in the same commit clears it.

### Verdict (round 2)

Both round-1 blocking findings are fixed and pinned by tests that fail without the fix. The scoped gate fails only on the eight environmental `micromark` suites. The live check's steps ran stack-free through the unchanged external CLI. The story is ready to merge.

**PASS**
