# Test Plan: Story 1 — `graph add-to-concept` tolerates a misfit

**Story:** `engineering-team/stories/dlist-watchlist/1-add-to-concept-tolerates-a-misfit.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0001-add-to-concept-tolerate.md`
**Date:** 2026-12-05

## Coverage map

Every test is in `test/operations/graph/add-to-concept-tolerate.test.js`, a stack-free suite that `test/operations.test.js` finds under `test/operations/`, so it needs no line in `test/registry.js`.

| Criterion | Test | Level |
|---|---|---|
| AC1 | TT1: a misfit of the instance's own node is added when tolerated: Command Beagle joins gadget without the size gadget requires, and none is made up | integration (fake graph) |
| AC1 | TT2: the answer lists every problem in `tolerated`, as the refusal would have, and its verdict for gadget says the node doesn't fit | integration |
| AC1 | TT6: a wrong type is tolerated too: Whiskers joins beagle with a description that isn't text | integration |
| AC1 | TT12: a call that writes no section, only keys in `wordTypes`, is tolerated too (the call story 22's AT54 refuses) | integration |
| AC1 | TT13: a value an enumerated field doesn't allow is tolerated, listed under `enumerated-value-allowed` | integration |
| AC1 | TT14: under tolerate, rule 10 runs beside a rule-4 misfit: both listed, rule 4's first | integration |
| AC2 | TT5: Dutch, another author's letter holding only `{ "name": "Dutch" }`, joins beagle as it is: kept beside, its letter and tags unchanged, the missing description listed, found by history | integration |
| AC3 | TT7: `tolerate` on a node that fits adds it as today: `tolerated` is `[]`, and there is no `misfit-tolerated` change | integration |
| AC3 | TT8: a tolerated add, repeated, is `already-element`: no entry, `tolerated` `[]`, and the verdict still says it doesn't fit | integration |
| AC3 | TT9: without `tolerate`, or with `tolerate: false`, a misfit is refused `invalid-fields` as today, nothing changes, and the refusal names tolerate | integration |
| AC3 | TT10: `tolerate` never lets through `no-schema`, whose message is unchanged | integration |
| AC3 | TT11: `tolerate` never lets through a refusal before the schema check: another name (`bad-fields`), a node looked after elsewhere (`made-elsewhere`), and `tolerate` that isn't a boolean (`invalid-input`) | integration |
| AC3 | TT15: without `tolerate`, rule 10's `value-not-allowed` names tolerate too, and nothing changes | integration |
| AC4 | TT3: the change entry has one `misfit-tolerated` change: the node, the concept, the rule, and the answer's problems | integration |
| AC4 | TT4: `graph history` finds the entry by the concept and by the node, with its `misfit-tolerated` change | integration |
| AC5 | TT16: the command takes `--tolerate true` with no sign-in, and its entry is the command's (`local`); nothing is signed | integration (CLI) |
| AC5 | TT17: it is listed with `tolerate`, a boolean, `false` by default, not required, and `repeatKey` unchanged; the description and `/docs` say what tolerate does | integration |
| AC1, AC4 | TT18: every answer validates against the declared result. The result requires `tolerated` (`{ rule, code, message, problems }`), and the published change shape has `problems` | unit (schema) |
| AC5 | TT19: the rulebook's §7 and §10 name tolerate, `tolerance` and this ADR; BIBLE §10's Intentional Violations and the catalog's add-to-concept row name tolerate | doc check |

**AC5's live check** (an admin agent with its own key, through the external CLI, on a scratch stack) isn't automated, as story graph-operations-first-slice #22's AC9 wasn't. It runs at Review on a scratch stack (`scripts/scratch-stack.sh`):

- add another author's item that lacks a required field to a concept: refused without `--tolerate`, added with `--tolerate true`;
- read the entry back through `graph history --node <concept>`;
- import the item's letter again and confirm that the membership and the owner's section are still there (AC2's last sentence).

## Edge cases

- [x] **A repeat after a tolerated add** (TT8): `already-element`, nothing recorded.
- [x] **`tolerate: false`, given explicitly** (TT9), behaves as leaving it out.
- [x] **`tolerate` with the wrong type** (TT11): `invalid-input`, before anything is read.
- [x] **Rule 10 alone, and rule 10 beside rule 4** (TT13, TT14): today rule 10 runs only once rule 4 passes; under tolerate both run.
- [x] **A call that writes no section** (TT12): the `wordTypes`-only path that Amendment 4's way-on covers.
- [x] **Another author's node whose letter is only a name** (TT5): the view is the letter with the owner's section over it, and the letter's tags and json tag are compared whole.
- [x] **Nothing is signed** (TT16, through the harness's spy).
- [ ] **Concurrent calls:** not new. A tolerated add takes the same locks in the same order as any add, and story 22's AT20 covers the order. No test here.
- [ ] **Re-import after a tolerated add (AC2):** the graph holds exactly what an ordinary add kept beside holds: the `HAS_ELEMENT` link, and the section in `tapestryOwnSections`. `test/operations/import/nostr-order.test.js` (around `:230–250`) already shows the import keeps both. The live check above repeats it.
- [ ] **Concept Graph API unavailable:** not applicable. The suite runs over the fake graph, with no stack.

**Existing suites that must stay green once the feature lands:**

- `test/operations/graph/add-to-concept.test.js`. AT59, AT60 and AT65 read refusal messages. The way-on sentence that Decision 4 adds doesn't match AT60's `WAY_ON` pattern, and `no-schema` is unchanged (AT65).
- `header-as-element.test.js`.
- `change-entry-fields.test.js`.
- The rulebook and firmware-sync suites (`test/graph-rule-firmware.test.js`, `test/firmware-element-sync.test.js`, `test/graph-rules-builder.test.js`). These pass once `node src/firmware/graph-rules.js` has regenerated the graph-rule element files from the new rulebook text.

## Amendment 1 — found in Implementation (2026-12-05)

This plan said the rulebook suites pass once the graph-rule element files are regenerated. That was wrong for one test. `test/graph-rules-builder.test.js`'s GB3 pins each rule's Source word for word, and Decision 9 adds ADR dlist-watchlist/0001 to the sources of rules 7 and 10. GB3's two entries gain it. Those are the only lines that change, in a `test:` commit of their own, made before the implementation's, as story graph-operations-first-slice #45's commit `488a48117` did for its rule. `enumerated-value-allowed.test.js:318` matches the Source by pattern, so it passes unchanged.

## Amendment 2 — found in Review, round 1 (2026-12-05)

Review round 1 found two words the plan didn't pin (Blocking 1 and 2), and ADR dlist-watchlist/0001's Amendment 1 settled them. The suite gains these assertions, in a `test:` commit of its own, before the fix:

- **TT13 and TT14:** no tolerated word ends "Nothing changed.": each `tolerated` item's `message`, its problems' messages and the `misfit-tolerated` changes' problems (Amendment 1, item 1). TT13 also pins that only the closing sentence goes: rule 10's message still ends "graph create-element there adds one.".
- **TT15:** the refusal without `tolerate` still says "Nothing changed.", since nothing did.
- **TT17:** the description and the result's `tolerated` descriptions name `element-fits-schema` and `enumerated-value-allowed`, and nothing the declaration publishes (description, inputs, result) says "rule 10", which in BIBLE §10's numbering is the slug rule (Amendment 1, item 2).
- **TT18** (the review's Non-blocking 2): the answers it validates gain rule 10's (`v-only`, `v-both`) and the wordTypes-only call's (`wt-gr`). They already validate, so this pins them rather than failing.

Confirmed failing on 2026-12-05 at `98cf3f9da` plus this suite's edits, for these reasons: TT13 and TT14 find rule 10's words ending "… graph create-element there adds one. Nothing changed."; TT17 finds the `tolerated` description saying "rule 4's first" and "rule 10's, one, the field and its values". 16 passed, 3 failed.

## Test infrastructure

- **Test framework:** Node's built-in runner, through `test/helpers/graphOpsSuite.js` (`makeSuite`, `runHarness`), as every graph operation's suite does.
- **Concept Graph API:** not used. The local stack was down on 2026-12-05, and the suite is stack-free by design, as story 22's is.
- **Firmware state:** none. The fake graph is seeded per run.
- **Fixtures:**
  - `test/helpers/membershipGraph.js`'s seed, with one node added by the suite: Dutch, OTHER's letter, `{ "name": "Dutch" }`, in no concept, tapestryKey `…0000000000f1`.
  - `test/helpers/enumerationGraph.js`'s `prepareLinked`, in which bot's `project` is enumerated by project's elements.
  - beagle stands in for rabbit breed: create-concept's schema, with name, slug and description required.

## How to run

```bash
node test/operations/graph/add-to-concept-tolerate.test.js
```

The whole gate is `npm test`. Read its result with `npm run gate:status`, never from the exit code. On this machine a clean worktree failed exactly 9 environmental suites on 2026-11-29.

## Verification

The new tests fail against the current code, for the reasons the spec gives. Confirmed on 2026-12-05 at commit `fafdfbe18`, plus this phase's uncommitted files:

```
=== operations: graph add-to-concept --tolerate ===
  FAIL  TT1 … own-missing must answer 200 (ADR dlist-watchlist/0001 Decision 1: add-to-concept takes tolerate); got 400
        {"success":false,"error":"'tolerate' is not an input of graph add-to-concept. Its inputs: node, concept, set, fields.","code":"unknown-input","input":"tolerate"}
  … TT2–TT8, TT10–TT14, TT16: the same unknown-input refusal
  FAIL  TT9 … Rover, tolerate left out: the refusal ends by naming tolerate, which adds the node anyway (Decision 4); got
        "The element's JSON doesn't fit the JSON schema of \"gadget\" (39998:ddd…:gadget): `gadget.size` is required."
  FAIL  TT15 … the rule's message, naming bot.project, then tolerate as the way on (Decision 4); got "bot.project holds a value its link doesn't allow: …"
  FAIL  TT17 … tolerate is listed: a boolean, false by default, not required; got {"node":…,"concept":…,"set":…,"fields":…}
  FAIL  TT18 … the declared result requires tolerated; got ["outcome","node","concept","set","kept","concepts","differs","copies","skipped","letterOutOfDate","cacheOutOfDate","change"]
  FAIL  TT19 … the rulebook's 7. `element-fits-schema` says add-to-concept with tolerate adds a misfit (invalid-fields) and reports it (Decision 9); it doesn't yet
operations: graph add-to-concept --tolerate: 0 passed, 19 failed, 0 skipped
```
