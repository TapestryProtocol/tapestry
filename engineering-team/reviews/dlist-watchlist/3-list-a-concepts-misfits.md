# Review: Story 3 — List a concept's elements that don't fit now, with their problems

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-06
**Diff:** `git diff e22a64613...HEAD` (HEAD `93899a135`), branch `feat/dlist-watchlist`. `e22a64613` is the merge-base with `origin/staging`, which already holds stories 1 and 2. Five commits:
- `4fa7772f8` story;
- `d976a6d24` ADR 0003;
- `2debc072e` test plan and failing tests (`list-misfits.test.js` LM1–LM25, `list-misfits-agent-through-cli.test.js` XM1, GB3 re-aimed);
- `cfe3a3a47` the Tester's kick-back, owner-approved: LM15 checks status and `success: false`; XM1 reads `recordFile`; DS14, EN29 and MF15 pin 66 operations; LM23 checks "At a glance";
- `93899a135` implementation.

**Against:**
- story [`3-list-a-concepts-misfits.md`](../../stories/dlist-watchlist/3-list-a-concepts-misfits.md) (AC1–AC5, the owner's three choices of 2026-12-05);
- ADR [`dlist-watchlist/0003`](../../decisions/dlist-watchlist/0003-list-misfits-judges-a-concepts-elements-now.md) (Decisions 1–9 and Amendment 1);
- test plan [`3-…test-plan.md`](../../stories/dlist-watchlist/3-list-a-concepts-misfits.test-plan.md), its kick-back section included;
- book [`audits/dlist-watchlist/book.md`](../../audits/dlist-watchlist/book.md).

Scratch copies were made with `git archive` under the session's scratchpad (`<scratch>` below), each with the worktree's `node_modules` linked in: HEAD, the merge-base `e22a64613`, and the tests' commit `cfe3a3a47`. None of my work touched the repository. This file is the only thing I wrote there.

## Quality gates (run by reviewer, not trusted)

- [x] **The full gate** (`npm test`), started detached on the clean tree before anything else. Its `npm run gate:status` line, path shortened:

  ```
  20261206T121403Z-13982-1251 started 2026-12-06T12:14:03.101Z on 93899a13 — FAIL, exit 1, 9435 passed, 89 failed, 589 skipped, 506/506 suites; failed: pin-a-tag, tl-publication-from-pins, event-tagging-for-tag, router-stream-limit-on-connect, event-less-create-set, capture-a-goal-and-see-it, attach-the-world, return-the-four-on-every-read-surface, show-the-four-on-the-goal-screens-that-already-exist, information-for-agents, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr · <worktree>/tmp/gate-runs/20261206T121403Z-13982-1251.json
  ```

  The record has `git: { commit: 93899a135…, dirty: false }`. Eighteen suites failed: the nine this machine always fails, and nine live-tier suites run against the shared local stack. None of the eighteen comes from this diff.
  - **`router-stream-limit-on-connect`** (3 failures): each is BSD `sed: … invalid command code f`, the known environmental failure.
  - **The eight `operations/export/*`** (52 failures): every listed failure is `Cannot find package 'micromark'`, except nostr-send's ES8, "the twenty letters went out in one order; got 0", which follows from the same failure (story 2's review saw the same). This is ledger row `2026-12-03-main-checkout-lacks-micromark`. The diff touches no export code.
  - **Nine live-tier suites** (34 failures) run against `localhost:7778` or `docker exec tapestry`. `docker inspect tapestry` shows that stack mounts the main checkout (`/Users/clawds4/repos/nous-clawds4/tapestry`), not this worktree, so none of them ran this branch's code. The diff's only code is under `src/operations/catalog/graph/`, and none of these suites calls a graph operation. Their messages are about the stack's state:
    - pin-a-tag: `installedSlugs must include "tag-pinning"; got []`, and the tag-pinning header 404;
    - event-less-create-set: "the `set` concept's superset is missing on 'tapestry' — run firmware install there first";
    - capture-a-goal-and-see-it and attach-the-world: "already exists in this concept", fixtures left by earlier runs, then failed `docker exec … curl`s;
    - return-the-four-… and show-the-four-…: "no live goal stores a flag as false any more", and the live corpus has no prompt;
    - event-tagging-for-tag, information-for-agents and tl-publication-from-pins: no answer ("got null", "no response from the stack").
  - **Each was rerun alone after the gate**, one at a time:
    - information-for-agents passed (36/0, 21 skipped);
    - the other eight failed again, the same way.
  - **Those eight were then run on a scratch copy of the merge-base `e22a64613`:**
    - event-tagging-for-tag, event-less-create-set, show-the-four-… and return-the-four-… failed exactly as at HEAD;
    - pin-a-tag, tl-publication-from-pins, capture-a-goal-and-see-it and attach-the-world skipped their live tests: "control panel not reachable".
    - The stack was up but slow: `curl` to `/api/auth/user-classification` took 1.8, 8.1 and 5.0 s, and the suites' reachability probe gives up at 2 s.
    - So whether a live tier fails or skips depends on how slow the shared stack is at that moment, not on the branch (harness friction 1).
  - **Every suite the diff touches or sits beside passed in the same record:**
    - the new suites: list-misfits 25/0, list-misfits-agent-through-cli 1/0;
    - the re-aimed ones: declare-shared 14/0, enumerate 31/0, mark-field 17/0, graph-rules-builder 26/0;
    - list-elements 30/0 and list-elements-agent-through-cli 2/0, whose walk moved (ADR Consequences: "its answers must not change");
    - `jsonOf`'s callers: add-to-concept 60/0, add-to-concept-tolerate 19/0, update-node 46/0, update-node-beside 27/0, update-node-shared 13/0, memberships-shared 26/0, memberships-agent-through-cli 2/0, header-as-element 22/0, remove-from-concept 36/0;
    - create-element 39/0, element-schemas 14/0, unenumerate 17/0, history 8/0;
    - every `operations/rules/*` suite (check-by-rule 16/0, element-fits-schema 11/0, enumerated-value-allowed 17/0 among them);
    - the catalog's own checks: operations 49/0, external-cli 53/0, openapi-coverage 13/0, openapi-document 10/0, admin-action-sweep 9/0, -access 13/0, -named 6/0;
    - graph-rule-firmware 13/0 (4 skipped, live), firmware-element-sync 23/0, llms-txt 15/0 (12 skipped), harness-lint 85/0.
- [x] **The story's own suites, alone, after the gate:** list-misfits 25/0 (38 s), XM1 1/0, graph-rules-builder 26/0.
- [x] **Red before green**, in a scratch copy of `cfe3a3a47` (the tests, no implementation):
  - list-misfits 0/25; XM1 0/1; graph-rules-builder 25/1 (GB3); declare-shared 13/1 (DS14); enumerate 30/1 (EN29); mark-field 16/1 (MF15).
  - At HEAD each passes whole.
  - **Each phase changed only its own files.** `git diff cfe3a3a47 93899a135 -- test/` is empty, so the implementation changed no test. `git diff 4fa7772f8 cfe3a3a47 -- src firmware docs BIBLE.md clients` is empty, so the test phases changed no code.
- [x] **Breaking the real code**, one break at a time, each an exact string replacement that had to match once, in the HEAD copy and restored after each run (`diff` against the worktree confirmed it), run against `list-misfits.test.js`:

  | Broken | Failed |
  |---|---|
  | m1: rule 10 not run (`_misfits.js:99`) | LM7, LM11 |
  | m2: rule 10's findings put before rule 7's (`:103`) | LM7 |
  | m3: page-full one element late (`:170`, `>` for `>=`) | LM16, LM17 |
  | m4: the cursor advanced past the element that didn't fit the page (`:170–171` swapped) | LM16, LM17 |
  | m5: `no-json` never named apart (`:85`) | LM12 |
  | m6: the walk ignores the point of view (`:160`, `WHERE counts` dropped) | LM1, LM2, LM6, LM8, LM9, LM12, LM16 |
  | m7: item-limit never stops (`:150`) | LM17 |
  | m8: time-limit never stops (`:151`) | LM17 |
  | m9: a node kept beside judged without its letter (`:79`, `letter: false`) | LM7, LM12 |
  | m10: an unreadable element counted as a misfit (`:175`) | LM12 |
  | m11: findings built without `Sch.toleratedOf` (`:106`), so rule 10's keep "Nothing changed." | **none** (Non-blocking 2) |
  | m12: the mid-walk `no-schema` not thrown (`:98`) | **none** (a race guard; see Non-blocking 1) |
  | m13: the install record not passed to rule 7 (`:91`, `record: []`) | **none** (Non-blocking 3) |
  | m14: the up-front `no-schema` check dropped (`list-misfits.js:126`) | **none** (Non-blocking 1) |
  | m15: the ADR's literal `Sch.schemaOf` check in its place (`:124–125`) | **none** (Non-blocking 1) |
  | m16: the cursor's scope without the point of view (`:130`) | LM14 |
  | m17: `leftOut` always 0 (`:151`) | LM1, LM9, LM10 |
  | m18: the tolerated note's list-misfits sentence dropped (`_memberships.js:183`) | LM24 |
  | m19: `nodesWithJson` drops a node's tags (`_memberships.js:452`) | LM1–LM4, LM6–LM9, LM12, LM16 |

  14 of 19 breaks are caught. Of the five that aren't, m12 is a race guard, and the other four are Non-blocking 1–3.
- [x] **Probe P1, the schema refusal** (the deviation the session asked me to rule on). It ran in the HEAD copy, through the real catalog and route over `misfitsGraph`'s seed, with gadget's schema node edited in four ways:

  | gadget's schema and elements | At HEAD | With m15 (the ADR's literal `Sch.schemaOf`) |
  |---|---|---|
  | doesn't compile (`properties.gadget.type: "nonsense"`), 3 elements | 409 `no-schema`, `input: concept`: "…'s JSON schema doesn't compile: schema is invalid: …, so no element's JSON can be checked against its concept's schema (BIBLE §10, rule 4)." | 409 (caught by the mid-walk check) |
  | json tag `{not json`, 3 elements | 409 `no-schema`: "…'s JSON schema node (…) can't be read: …" | 409 |
  | doesn't compile, its whole class thread emptied (list-elements: kept 0) | 409 `no-schema`, "doesn't compile" | **200, `kept: 0`, `judged: 0`, no elements** |
  | compiles, class thread emptied | 200, nothing named | 200 |

  So `Sch.schemaOf` alone would answer 200 for a concept whose schema doesn't compile whenever no element reaches rule 7. AC4 refuses that. The ruling is under "ADR adherence", Decision 5.
- [x] **`node src/firmware/graph-rules.js --check`**: "the 12 items in firmware/active/concepts/graph-rule/elements are current."
- [x] **`bash scripts/harness-lint.sh`**, before this file existed: clean (0 violations). With this PASS file it flags L1 against the story until the session flips its Status (Close-out).
- [ ] **Real Neo4j:** not reached. A read-only `EXPLAIN` of the new statement U2 (`_memberships.js:434`) through `docker exec tapestry cypher-shell` failed to connect ("Connection to the database terminated"). U2 and the chunked walk have run only over `graphFake` (Close-out, ledger row).
- [ ] `npm run test:playwright`: not applicable; no UI change.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

| AC | Code | Covered by | Result |
|---|---|---|---|
| AC1: each misfit once, the class thread with its sets; tapestryKey, name, author, `keptIn`; every problem in a refusal's words; only this concept; fits not named; `judged` and `misfits`; Dutch named, Belgian Hare not | the walk `_misfits.js:155–165` (list-elements' `walkOf(T, { fromConcept: true, direct: false })`, `WITH DISTINCT e`, `ORDER BY tapestryKey`); `judgeChunk` `:65–111`, both rules over `{ concept, json: view, … }` for the named concept only (`:91`); an element named only with an outcome (`:168`, `:180`); the element schema `:37–50` | LM1–LM4, LM22; m1, m2, m6, m19 | Met. Belgian Hare's stand-ins (lucky, rover, pluto) aren't named (LM4); twoFaced's pet section isn't judged (LM3). |
| AC2: judged now, over the JSON readers get (letter with the owner's section laid over); a fix drops it, a partial fix leaves what is still wrong; a source element taken out; never-tolerated elements | `nodesWithJson` then `jsonFrom(…, { letter: true })` (`_misfits.js:69`, `:79`), the graph's JSON, never tapestryJson; rule 10 reads the source concept at the call | LM5–LM8; m9 | Met. LM5 shows Dutch dropped right after update-node, which left the derived cache as it was. |
| AC3: the owner's point of view by default, `everyone` available; says which, and how many were left out; rule 10 from the owner's always | `R.resolvePov` (`list-misfits.js:129`); `kept`/`leftOut` counted as list-elements counts them (`:134–143`); the walk's `R.trust('e')` + `WHERE counts` (`_misfits.js:159–160`); rule 10 resolves `'owner'` itself (`src/operations/rules/enumerated-value-allowed.js:40`) | LM9–LM11; m6, m16, m17 | Met. Grok Five is named from both points of view with the same finding (LM11). |
| AC4: JSON not built or unreadable named apart; refusals with nothing changed (`no-schema` missing/unreadable/doesn't compile, `unknown-node`, `not-a-concept`, not signed in); every misfit across pages, once; changes, records and signs nothing | not judged: `_misfits.js:80–88`, counted at `:174–175`; refusals `list-misfits.js:100–126`, then `R.resolvePov` and `R.decodeCursor`; access `owner-and-admins` (`:33`); paging and bounds `_misfits.js:126–184`; it only calls `graph.read` | LM12–LM18; m3–m5, m7, m8, m10; probe P1 | Met. A schema that doesn't compile is refused (probe P1), though no test pins it (Non-blocking 1). |
| AC5: `/docs` and the agents' listing from the declaration; rulebook rules 7 and 10's Check fields; the catalog row; add-to-concept's and update-node's tolerated answers point to it; the internal CLI with no sign-in; an admin agent through the external CLI | description `list-misfits.js:35–41`; `docs/GRAPH_RULES.md` §7 and §10 Check and Source; regenerated element files; catalog row and "At a glance (66)"; `toleratedNote` `_memberships.js:183`; tolerate paragraphs `add-to-concept.js:54`, `update-node.js:148` | LM19–LM21, LM23, LM24, XM1, GB3 | Met stack-free. XM1 runs the agent's add, list, fix and list through the unchanged external CLI with real sign-in. The live check on the owner's rabbit breed didn't run (Close-out). |

No criterion is silently dropped. Nothing outside the story is added: no whole-graph scan, no other rule, no fix, no UI, no history and no other point of view. `set` and `direct` are refused `unknown-input` (LM14).

**The owner's three choices, checked in the code:**
- **One concept at a time.** `concept` is the only scope input (`list-misfits.js:42–47`). The description and the rulebook leave the whole graph to `rules check` (A10.31).
- **The owner's point of view by default, `everyone` available.** `R.POV_INPUT`, as list-elements has it.
- **Both rules `tolerate` lets through, JSON not built named apart.** Rule 7 and rule 10 over every judged element; `no-json` and `unreadable-json` are their own outcomes, counted in `notJudged`.

## ADR adherence

- [x] **Files changed match the implementation notes:** new `list-misfits.js`, `_misfits.js` (Amendment 1) and `_walk.js`; `_memberships.js`, `list-elements.js`, `add-to-concept.js` and `update-node.js` changed; nothing in `_schemas.js` or `changes.js`; the three docs; the two regenerated graph-rule element files. Nothing else in `src/`.
- [x] **Layering.** `_walk.js` and `_misfits.js` open nothing at load: `types()` requires firmware's aliases when called, and `_misfits.js` requires `_memberships`, `_nodes` and `_schemas` inside `judgeChunk`. Both names start with `_`, so the catalog loader skips them. `WALK` is required from `rules/_rules.js` (`_misfits.js:25`, `list-misfits.js:16`), which loads `../../rules` and `../graph/_nodes` and opens nothing; nothing requires `_misfits.js` but list-misfits.
- [x] **No new dependencies.** `package.json` is untouched.

Decision by decision:

1. **A new read.** Group `graph`, kind `read`, access `owner-and-admins` (`list-misfits.js:30–33`). It calls only `graph.read`. Inputs `concept` (`KEY_PATTERN`, required), `pov`, `limit`, `cursor` (`:42–47`). LM18 compares the graph whole, counts change entries, and checks the signing spy.
2. **Which elements.** list-elements' walk, shared: `types` and `walkOf` moved, unchanged, to `_walk.js:14–30`, and list-elements requires them (`list-elements.js:19`). The trust filter and `kept`/`leftOut` read as list-elements' do. list-elements' suites pass whole (30/0, 2/0), and LM25 checks the move.
3. **Which JSON, judged how.** `jsonFrom` over the batch read, `view` for both rules. Rule 7 gets `{ concept, json, record: facts.record }`, rule 10 `{ concept, json }` (`_misfits.js:91`). Both always run, rule 7's findings first (`:96–107`). Each finding becomes `Sch.toleratedOf(f)` (`:106`). An element with no finding isn't named (`:108`, `:168`).
4. **Named apart.** `no-json` when there's no json tag and nothing kept beside (`:85`); `unreadable-json` from `jsonFrom`'s own refusal, its words as the `problem` (`:80–83`). Both are counted in `notJudged`, never as misfits (LM12, m5, m10).
5. **Refused up front, in order:** `unknown-node` (`list-misfits.js:100`, a change entry excluded at `:95`); `not-a-concept`, naming the set's concept when the walk up finds one (`:102–117`); `no-schema` (`:123–126`); `unknown-pov` and `invalid-cursor` (`:129–131`). A mid-walk `no-schema` refuses too (`_misfits.js:97–98`).
   - **The deviation, ruled.** The ADR's Implementation notes say to check the schema with `Sch.schemaOf`. The code runs rule 7's write form over `{}` and refuses with its `no-schema` finding instead (`list-misfits.js:119–126`). The code comment and the commit message say why.
   - **The ruling: this honors the ADR's intent, and is the only reading that meets the story.**
     - Decision 5's intent is a refusal before anything is judged, in rule 7's `no-schema` words, whenever the schema can't be judged against.
     - The story's AC4 names three such cases: missing, can't be read, doesn't compile.
     - `Sch.schemaOf` reads the schema but doesn't compile it (`_schemas.js:95–130`; `judge` compiles at `:269–272`). Probe P1 shows the literal reading answers 200, empty, for a schema that doesn't compile on a concept with no element to judge.
     - The code asks the very rule whose words the ADR names. `findingsOf` → `X.judge` → `schemaOf` plus `compile`, so it is the ADR's read plus the compile.
     - Over `{}` it finds `no-schema` only when `validate` is missing (`_schemas.js:286`, `element-fits-schema.js:104`). An `invalid-fields` about the empty JSON is ignored, and so is a `waiting`.
     - Its cost is one more schema compile per call.
   - **Severity: non-blocking.** It should be written down where the ADR's readers look, and pinned by a test (Non-blocking 1, Close-out).
6. **Paging and bounds.**
   - It reads `min(read, items − handled)` elements after `$after` (`_misfits.js:154–165`). It stops `page-full` before naming an element that doesn't fit the page (`:170`), `item-limit` (`:150`) and `time-limit` (`:151`), the last two looked at between reads.
   - `WALK` is required, not copied (LM25).
   - The cursor is `R.encodeCursor('graph list-misfits', R.scopeOf([concept, pov.name]), position)` (`list-misfits.js:130`, `:157`), and the position is checked by `isPosition` (`_misfits.js:53–59`).
   - `stopped` and `cursor` are null at the end (`:182`). A page may be short or empty and still carry a cursor (LM16, LM17).
7. **The answer.** The ten fields (`list-misfits.js:147–158`). Each element is `R.nodeOf`'s five fields plus `keptIn`, `outcome`, `findings` and `problem` (`_misfits.js:180`), validated against the declared result (LM22).
8. **Reading in chunks.**
   - `jsonFrom` is `jsonOf`'s former body, unchanged (`_memberships.js:405–431`), and `jsonOf` now reads then calls it (`:395–398`). LM25 compares the two for each of beagle's elements.
   - `nodesWithJson` is U1 with `UNWIND` and `n` (`:434–455`).
   - A finding is matched back by its item object (`_misfits.js:100–105`), never by a key. An unmatched finding throws.
9. **The words reach agents.**
   - The summary is Decision 9's word for word (LM21). The description covers each point Decision 9 lists. No published text says "rule 10" (LM21).
   - The rulebook's §7 and §10 Check fields and Sources, and their regenerated firmware copies (`--check` current).
   - The catalog row, with "At a glance" at 66 and graph reads at 11.
   - `toleratedNote`'s new sentence (LM24) and the two tolerate paragraphs.
   - BIBLE §10's *Tolerated misfits* bullet.

**Amendment 1.** `walk(read, { concept, pov, limit, from }, { bounds = WALK, now = Date.now } = {})` → `{ page, judged, misfits, notJudged, stopped, next }` (`_misfits.js:126–144`). `list-misfits.js` checks its inputs, counts, calls `walk` with `WALK` and encodes `next` (`:146`, `:157`). LM17 drives it with small bounds and an injected clock.

No other deviation from the ADR.

## Concept-graph integrity

- [x] **Handles are in `kind:pubkey:slug` form.** The diff adds no handle. The only concept it touches is `39998:<TA>:graph-rule`, through the regenerated element files. No TA pubkey is written into code: a search of the diff's added lines for 64-hex strings found none.
- [x] **Firmware reinstall: none required, and none performed.** No concept definition changes. The two graph-rule element files change only rules 7 and 10's Check and Source text. As stories 1 and 2 did, the owner's instance keeps the old words until a firmware install, and the book's frame puts reinstalling from the repository out of scope.
- [x] **Orientation.** The ADR records that `/summaries` on :7778 served the main checkout's near-empty graph, and followed AGENTS.md §2's fallback ladder, as ADRs 0001 and 0002 did. New code reads concepts through the existing `_memberships.js`, `_schemas.js` and `reads.js` helpers.

## Things tests can't catch

- [x] **No secrets.** No nsec, no key, no TA literal in the diff.
- [x] **No debug code.** No `console.*`, `debugger`, TODO or FIXME was added.
- [x] **No commented-out code.**
- [x] **Error paths.**
  - An element gone between the walk's read and the batch read is skipped, its key still advancing the cursor (`_misfits.js:75`, `:171–173`).
  - A finding about an item the walk didn't give throws loudly (`:105`), never misattributes.
  - A `limit` that isn't a whole number from 1 can't reach `run` (the input schema), and is guarded again (`list-misfits.js:88`, `_misfits.js:127`).
  - A forged cursor is refused unless it is this read's, for this concept and point of view, with a well-formed position. A well-formed forged position can only misstate the running counts of the caller's own read.
- [x] **Concurrency.** A read with no write transaction and no lock. A write between pages moves no other element in tapestryKey order. `kept` is counted in its own read, so a write between the count and the walk can make the two disagree for one call, as list-elements' count and page can. Not a defect.
- [x] **Security.**
  - Access is `owner-and-admins`; the route table refuses a visitor 401 and a stranger 403 before the operation runs (LM15, as `src/middleware/auth.js` does for every route).
  - No input reaches Cypher text. The read's size is a checked number from `WALK`, and the relationship types are firmware's aliases.
  - The time and item bounds cap each call's work.
- [x] **Principles.**
  - 1–3: the answer is computed at the call, from the asked point of view, over every author's assertions. Nothing per point of view is stored, and the cursor carries only a position and the counts. Rule 10 judges each value from the owner's point of view, which is the rule's own definition (rulebook §10).
  - 4: the list reads the graph, the definitive self, and never the subordinate cache. It writes nothing.
- [x] **Cost.** Each read of 500 re-runs the class-thread walk and sort, as list-elements' cursor does. A page that fills early has judged the rest of its chunk for nothing; the next call judges it again. Both are bounded by `WALK` and are the ADR's accepted cost.

## House rules check
- [x] Concept Graph API authority respected (see Concept-graph integrity).
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence
Not applicable: the story traces to an acceptance frame, not a PRD, and has no UI.

## AC5's live check

No scratch stack was booted. Boots fail on this machine (OPEN.md row `2026-12-01-scratch-stack-fails-on-stale-image`, still OPEN), as stories 1 and 2 found. During this review the shared stack on :7778 answered in 1.8–8 s, and its Neo4j refused a `cypher-shell` connection. The stand-in is **XM1**:
- an admin agent with its own key, through the unchanged external CLI, against `test/helpers/externalCliServer.js`, with the real catalog and the real sign-in;
- the agent adds Dutch to beagle (rabbit breed's stand-in) with `--tolerate true`;
- it lists beagle's misfits and finds Dutch with exactly the findings its add tolerated (the missing description);
- it fixes Dutch with `graph update-node`, lists again, and Dutch is gone while Lop stays;
- the instance's request record shows the CLI sent a GET.

**I don't block on the live run.**
- The walk's statement is list-elements' own (`walkOf` plus the trust test), with a `LIMIT` and an `$after`, and list-elements runs it on Neo4j today.
- Rules 7 and 10 run as every element write runs them.
- **What stays unproven:** U2 (`_memberships.js:434`), a new `UNWIND … MATCH … OPTIONAL MATCH` read, on a real Neo4j, and the owner's actual rabbit breed. U2's shape is the established one (`_removal.js:311–312` and `export/_record.js:42` unwind `$keys AS key` the same way), and `src/lib/neo4j-driver.js:163` gives a node as its properties with `_labels`, which `N.factsOf` reads. The session should extend the ledger row (Close-out).

## Findings

### Blocking

None.

### Non-blocking

1. **`src/operations/catalog/graph/list-misfits.js:119–126`: the up-front `no-schema` check is right but unpinned, and the deviation is written only in code.**
   - Mutations m14 (the check dropped) and m15 (the ADR's literal `Sch.schemaOf`) both pass all 25 tests. LM13 (`test/operations/graph/list-misfits.test.js:595–608`) tests only scroll, which has no schema node and has elements, so the mid-walk check refuses it anyway.
   - Probe P1 shows the case the up-front check exists for: a schema that doesn't compile, on a concept with nothing to judge.
   - Optional:
     - in MAIN, add a request for a concept whose schema doesn't compile, and one whose class thread holds nothing, and assert 409 `no-schema`, `input: concept`, with "doesn't compile" in the words;
     - record the deviation in the story's `## Deviations` (Close-out), or as an ADR 0003 Amendment 2, so the ADR's readers don't take `Sch.schemaOf` as the check.
   - (Mutation m12, the mid-walk refusal dropped, also passes. That guard only fires when the schema changes between the up-front check and a chunk, which a single run can't stage; no ask.)
2. **`src/operations/catalog/graph/_misfits.js:106`: rule 10's findings aren't checked against tolerate's words.**
   - Mutation m11 built findings without `Sch.toleratedOf`, so rule 10's messages kept "Nothing changed.". It passed all tests: LM2's word-for-word comparison and its "Nothing changed." check cover only gadget's rule-7 findings, and LM7 checks rule 10's rule, code, concept and path, not its words.
   - The code is right today.
   - Optional: in LM7 (`list-misfits.test.js:507–525`), assert no finding's message ends "Nothing changed.". Or compare Grok One's rule-10 finding with what `g1-mixed`'s update-node tolerated, if it tolerated one.
3. **`src/operations/catalog/graph/_misfits.js:91`: the install record's sections, which Decision 3 sets aside, are untested here.**
   - Mutation m13 (`record: []`) passes. No seeded element in a listed concept carries `cameFrom` or `installed` under a schema that forbids extra sections.
   - The set-aside itself is rule 7's, tested in its own suite. Only the wiring is unpinned here.
   - Optional, low value.

### Harness friction *(each becomes an OPEN.md row, type `meta`, if the session judges it new)*

1. **Nine live-tier suites failed in this gate against the shared stack, more than story 2's two, and four of them skipped at the merge-base minutes later.**
   - The causes are the shared stack's state:
     - its graph has no firmware (`set` superset missing, `installedSlugs: []`);
     - fixtures from earlier runs were left behind ("already exists");
     - its live goal corpus no longer holds what two suites check for;
     - its latency (1.8–8 s) sits around the 2 s reachability probe, so one suite fails on one run and skips on the next.
   - Telling this apart from a regression took a rerun of each suite alone and a merge-base run of eight.
   - This is the family of ledger row `2026-09-20-live-tier-fails-on-stale-stack`, and of the deferred "the local test gate lies" harness story (skip with a reason, fixtures that clean up after themselves). No new row; the session may add a line to that row.
2. **The test plan places AC5's live check on a scratch stack at Review, which this machine can't boot** (row `2026-12-01-scratch-stack-fails-on-stale-image`). It is the third story in a row whose live check falls to the same ledger row. No new row.

## Close-out (for the session, in the review commit)

- [ ] **Flip the story's status in place:** `**Status:** Done` in `engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.md`, and fill in its `Review:` link. Until then, `harness-lint` L1 flags the story against this verdict, as expected.
- [ ] **Add a `## Deviations` section to the story**, as stories 1 and 2 have:
  - the up-front `no-schema` check runs rule 7's write form over `{}` rather than `Sch.schemaOf`, since `schemaOf` doesn't compile the schema and AC4 refuses one that doesn't compile (ADR Decision 5's intent, Reviewer's ruling);
  - AC5's live check didn't run on a scratch stack, and XM1 stood in.

  Keep gate-verdict words out of those lines (harness-lint L14).
- [ ] **Extend ledger row `ledger/2026-12-06-dlist-1-live-check-not-run.md`** with story 3's steps, as the ADR's Consequences and the test plan say this check joins it:
  - `graph list-misfits --concept 5cad8c24-77e3-4f93-bfa9-b501b2ceff64` names Dutch with its missing description and not Belgian Hare;
  - fix Dutch with `graph update-node`;
  - list again without Dutch;
  - and so U2 runs once on a real Neo4j.
- [ ] **Completion detection** is reported in the chat, not here, per the template.
- [ ] **The memo on Loom A10.31** (what this story built, and that A10.31 chooses cache or graph for the whole-graph check) is offered at ship time, as the owner decides (story Out of scope; ADR Consequences).

## Verdict

The diff matches the story, the owner's three choices and the ADR. The one deviation, the up-front schema check, honors Decision 5's intent: probe P1 shows it is the only reading that meets AC4. Every acceptance criterion has a passing test, and the tests failed before the implementation and pass after it. 14 of 19 one-at-a-time breaks were caught, and the five that weren't are a race guard and three optional gaps. Of the gate's 18 failed suites, nine are this machine's usual nine. The other nine are live-tier suites against the shared stack, which mounts the main checkout. Each was rerun alone, and eight were run at the merge-base, which traced them to the stack's state and latency, never to this branch.

**PASS**
