# Test Plan: Story 3 — list a concept's elements that don't fit now, with their problems

**Story:** `engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.md`
**ADR:** `engineering-team/decisions/dlist-watchlist/0003-list-misfits-judges-a-concepts-elements-now.md` (with Amendment 1, added in this phase)
**Date:** 2026-12-05

## Coverage map

The new tests are in two stack-free suites that `test/operations.test.js` finds under `test/operations/`, so neither needs a line in `test/registry.js`:
- `test/operations/graph/list-misfits.test.js` (LM1–LM25);
- `test/operations/graph/list-misfits-agent-through-cli.test.js` (XM1).

Their seed is a new helper, `test/helpers/misfitsGraph.js` (see Test infrastructure).

| Criterion | Test | Level |
|---|---|---|
| AC1 | LM1: gadget's misfits from the owner's point of view are exactly its four (Command Beagle, peerLucky, scrolled, twoFaced), each once, in tapestryKey order. gizmo and gadgetPet, which fit, aren't named. The answer counts 6 judged and 4 misfits, nothing not judged, names the concept `{ tapestryKey, name }`, and has Decision 7's ten fields | integration (fake graph) |
| AC1 | LM2: each misfit gives list-elements' five facts, `keptIn` (`beside` for peerLucky, `json-tag` for the others), `outcome: 'misfit'` and `problem: null`. Its findings equal, word for word, what add-to-concept tolerated for it in SETUP; none ends "Nothing changed." | integration |
| AC1 | LM3: twoFaced is judged against gadget only: one finding, rule 7's, about its size. Its pet section, which lacks pet's description, isn't named | integration |
| AC1, AC2 | LM4: beagle, rabbit breed's stand-in, names Dutch (kept beside) with its missing description, as its add tolerated it. It also names Lop (an import's element, no beagle section) and bare (one of the instance's own), neither ever tolerated. lucky, rover and pluto, which fit, aren't named | integration |
| AC2 | LM5: after graph update-node gives Dutch its description, beagle no longer names it, with nothing else run in between: the list reads the graph, not the derived cache, which update-node left as it was | integration |
| AC2 | LM6: a whole fix drops peerLucky (kept beside). A partial fix with `tolerate` leaves Command Beagle named with only its color: its findings equal what that update-node tolerated | integration |
| AC2 | LM7: rule 10. bot's elements whose values its links don't allow are named, each with its field: Grok One, Four, Five and Peer Bot. Grok One, also given a `mixed` its schema doesn't allow, has both rules' findings, rule 7's first. Once Infinite Harness moves from project to person, Grok Two, whose project names it, is named | integration |
| AC2 | LM8: after gadget's schema comes to require `weight`, gizmo and gadgetPet, never tolerated, are named with weight's problem, and the four stay named | integration |
| AC3 | LM9: the owner's point of view by default; `pov=owner` and the owner's pubkey answer the same. Everyone's names ace too (the admin's, kept beside), with what its add tolerated. `kept`, `leftOut` and `pov` are list-elements' for both | integration |
| AC3 | LM10: beagle: drifter and ace, which the owner's point of view leaves out, are named in no outcome; every element named is one list-elements keeps | integration |
| AC3 | LM11: rule 10 judges from the owner's point of view whatever `pov` is. From everyone's, Grok Five (whose project names Peer Lo's, left out by the owner's point of view) is still named, with the same finding | integration |
| AC4 | LM12: no JSON or unreadable JSON is named apart. mute is `no-json`; garble, phantom, listy, doubleJson, twofer, peerGarbled and peerBadOwn are `unreadable-json`. Each has no findings and a `problem` saying why (doubleJson's: its tags differ), and is counted in `notJudged`, never in `misfits`. judged + noJson + unreadable = kept | integration |
| AC4 | LM13: `unknown-node` 404 for a key that names no node and for a change entry. `not-a-concept` 409 for an element and a set, saying list-misfits lists a concept's misfits, and for a superset, naming beagle. `no-schema` 409 for scroll, saying so. Each names `concept` where the ADR says | integration |
| AC4 | LM14: `unknown-pov` and malformed inputs (`invalid-input`: pov, key, limit 0 and 201) are refused, and so are no concept (`missing-input`) and `set` (`unknown-input`). `invalid-cursor` for: text that doesn't parse, another read's, another concept's, a position of the wrong shape, and the owner's cursor sent with `pov=everyone` | integration |
| AC4 | LM15: a visitor gets 401 and a stranger 403, by status, as LE23 checks them (the middleware's refusals carry no code); an admin reads what the owner reads | integration |
| AC4 | LM16: through the route, a misfit a page (`limit=1`): following each cursor reaches the four, each once, in order. Pages before the last stopped `page-full` with a cursor; the last has `stopped` and `cursor` null and the totals; the counts never go down | integration (several harness runs) |
| AC4 | LM17: `_misfits.js`'s `walk`, called in a child over SETUP's graph (Amendment 1), with WALK's bounds, answers what the route answers for beagle. Calling it with `{ read: 2, items: 3 }` stops `item-limit`, with `{ read: 2, ms: 10 }` and a clock a second a look stops `time-limit`, and with limits 1, 2 and 3 stops `page-full`. Each, carried on from `next`, names the same elements once, in order, to the same totals; `next` is null exactly when `stopped` is, and is a position `{ after, judged, misfits, noJson, unreadable }` | unit (child process, fake graph) |
| AC4 | LM18: the main run changes nothing, records nothing and signs nothing: the graph is compared whole, no change entry is added, and the spy saw nothing | integration |
| AC5 | LM19: the command, with no sign-in, answers what the route answers | integration (CLI) |
| AC5 | LM20: the listing: a GET read for the owner and admins, its route, `tapestry graph list-misfits`; inputs exactly `concept` (required), `pov`, `limit`, `cursor`; the refusals with their statuses. `/docs` has the GET with the four parameters, and its text names A10.31 and enumerated-value-allowed | integration |
| AC5 | LM21: its summary is Decision 9's. Its description names both rules, `tapestryOwnSections`, the derived cache (not what it judges), `update-node`, `everyone` and the owner's point of view, `no-json`, `unreadable-json`, the bounds (20,000 and 20 seconds), `rules check` and A10.31. Nothing published says "rule 10", which BIBLE §10 numbers differently | unit (declaration) |
| AC1, AC4 | LM22: every answer validates against the declared result. The result requires the ten fields; `pov` is reads.js's `POV`; a finding is `_schemas.js`'s `TOLERATED_ITEM`; `outcome`, `keptIn` and `stopped` are their enums | unit (schema) |
| AC5 | LM23: the rulebook's rules 7 and 10 name graph list-misfits in their Check fields and this ADR in their Source; firmware's copies (`element-fits-schema.json`, `enumerated-value-allowed.json`) carry it; the catalog has a `list-misfits` row, and its "At a glance" counts 66 operations and 11 graph reads, list-misfits among them; BIBLE §10's Tolerated misfits bullet names it | doc check |
| AC5 | LM24: add-to-concept's and update-node's descriptions name graph list-misfits. The note of a tolerated add (add-cb, add-dutch) and of a tolerated update-node (cb-partial) says `graph list-misfits with concept <key>` | integration |
| — | LM25: the design. list-elements.js defines no walk of its own, and list-misfits requires the module it takes it from (Decision 2). The numbers of WALK aren't copied (Decision 6). `_memberships.js` exports `jsonFrom`, which, given each beagle element's row and tags, answers or refuses as `jsonOf` does (Decision 8) | unit (source, child process) |
| AC5 | XM1: an admin agent with its own key, through the external CLI and with no change to it: adds Dutch to beagle with `--tolerate true`, lists beagle's misfits and finds Dutch with the findings its add tolerated (its missing description), gives Dutch its description with graph update-node, and lists them again: no Dutch, Lop still named, one misfit fewer | integration (external CLI, real sign-in) |

**The live check** on a running instance (the owner's rabbit breed, Dutch and Belgian Hare) isn't automated, as stories 1 and 2's weren't. It runs at Review on a scratch stack (`scripts/scratch-stack.sh`), as follows:
- `graph list-misfits --concept 5cad8c24-77e3-4f93-bfa9-b501b2ceff64`;
- fix Dutch with `graph update-node`;
- run the list again.

If no scratch stack boots, it joins ledger row `2026-12-06-dlist-1-live-check-not-run` (ADR Consequences), and XM1 stands in.

## Edge cases

- [x] **A node kept beside, judged with its owner's section over the letter** (LM2, LM4, LM6, LM9): peerLucky, Dutch, ace.
- [x] **An element never tolerated** (LM4, LM8): an import's (Lop), one of the instance's own (bare), and two that fitted until the schema changed (gizmo, gadgetPet).
- [x] **Both rules on one element** (LM7): Grok One. Both run, rule 7's first, as tolerate runs them.
- [x] **A concept's other sections aren't judged** (LM3): twoFaced's pet section.
- [x] **A value naming an element the owner's point of view leaves out** (LM7, LM11): Grok Five, from both points of view.
- [x] **The cursor's scope** (LM14): another read's, another concept's, another point of view's, a position of the wrong shape.
- [x] **A page that names nothing** (LM16, LM17): allowed. The tests ask only that pages together name each element once and that the last holds the totals.
- [x] **Bounds per call** (LM17): the item bound and the time bound with small numbers, and the clock injected, so the stop is certain and the suite fast.
- [ ] **Concurrent calls:** not new. It is a read, opening no write transaction; a write between pages moves no other element (tapestryKey order, as list-elements). No test here.
- [ ] **Concept Graph API unavailable:** not applicable. The suites run over fake graphs, with no stack.
- [ ] **A concept with more than 20,000 elements:** covered by LM17's small item bound, not by a seed that size.

## Existing suites

**Re-aimed in this phase:**

- `test/graph-rules-builder.test.js` **GB3**: rules 7 and 10's Source gains ADR dlist-watchlist/0003 (Decision 9: "Check fields, plus this ADR in Source"). It pins each Source word for word, so it fails until the rulebook's two entries name this ADR.
- `test/operations/graph/declare-shared.test.js` **DS14**, `enumerate.test.js` **EN29** and `mark-field.test.js` **MF15** (re-aimed in the kick-back below): each pins the catalog's "At a glance" count, 65 since story graph-operations-first-slice #48. The `list-misfits` row makes it 66, so each now pins 66 and says why, as story #48 moved them from 62.

**Unchanged, and must stay green once the feature lands:**

- `test/operations/graph/list-elements.test.js` (LE1–LE30) and `list-elements-agent-through-cli.test.js`. Its walk moves to a shared module, and its answers must not change (ADR Consequences).
- The suites over `jsonOf`'s callers, which `jsonFrom`'s split must leave answering as today: `add-to-concept.test.js`, `add-to-concept-tolerate.test.js`, `update-node-beside.test.js`, `memberships-shared.test.js`, `update-node.test.js`. No test pins the tolerated note word for word, so its new sentence breaks none.
- The rules suites (`test/operations/rules/*`), if WALK moves to `src/operations/reads.js`: `_rules.js` must then require it, unchanged.
- The rulebook and firmware-sync suites, once `node src/firmware/graph-rules.js` has regenerated the graph-rule element files.

## Kick-back from Implementation (2026-12-05)

The Implementer found two defects in this phase's tests, and three pins the catalog's new row breaks. The owner sent them back to the Tester ("Yes, do that"). None changes what the feature must do:

- **LM15** asserted `code: 'sign-in-required'` and `code: 'not-allowed'`. The route table's middleware (`src/middleware/auth.js`) refuses a visitor and a stranger before the operation's own gate runs, and its body is `{ success: false, error }`, with no code, for every route. LM15 now checks the status and `success: false`, as list-elements' LE23 checks the status.
- **XM1** read `inst.recordFile`, which `startInstance` didn't hand back, so it crashed before its first assertion on the list. `startInstance` now resolves `{ url, recordFile }`.
- **DS14, EN29 and MF15** pinned "At a glance (65 operations)". They now pin 66, and LM23 checks the count and the graph reads line itself.

## Test infrastructure

- **Test framework:** Node's built-in runner, through `test/helpers/graphOpsSuite.js` (`makeSuite`, `runHarness`, `answered`, `childEnv`), as every graph operation's suite does.
- **Concept Graph API:** not used. The suites are stack-free by design, as stories 1 and 2's are.
- **Firmware state:** none. The fake graphs are seeded per run.
- **Fixtures:**
  - **`test/helpers/misfitsGraph.js`, new:** `test/helpers/membershipGraph.js`'s seed, plus:
    - OTHER's letter Dutch, `{ "name": "Dutch" }`, in no concept;
    - OTHER's letter Lop, `{ "name": "Lop" }`, in beagle by its own z tag;
    - OTHER's NostrUser scored 0.2, so OTHER's elements count from the owner's point of view, as the watchlist's do (story Background).

    Its keys are stories 1 and 2's for Dutch and Lop.
  - **SETUP:** one run of add-to-concept calls that every later run copies:
    - Dutch into beagle;
    - peerLucky and Command Beagle into gadget with color blue;
    - scrolled and ace into gadget.

    Each is tolerated, and its `tolerated` is kept for comparing findings.
  - **SCHEMA** edits gadget's schema node's json tag in a copy (`required` gains `weight`, an integer).
  - **`test/helpers/enumerationGraph.js`'s `prepareLinked`**, for bot's elements and project's links. Grok One gains a `mixed` its schema doesn't allow, through update-node with `tolerate`. Infinite Harness moves from project to person with add-to-concept and then remove-from-concept, since a node must stay in some concept (design D9).
  - **The walk's child** reads SETUP's graph through `graphFake`'s `readerOver`, as `element-schemas.test.js`'s child does.
  - **XM1** starts `test/helpers/externalCliServer.js` with its own owner and admin keys, as `list-elements-agent-through-cli.test.js` does.
- **The expectations** were checked against the seeds before writing, with the rules' own `findingsOf` over each element's `jsonOf` view.

## How to run

```bash
node test/operations/graph/list-misfits.test.js
node test/operations/graph/list-misfits-agent-through-cli.test.js
node test/graph-rules-builder.test.js
```

The whole gate is `npm test`. Read its result with `npm run gate:status`, never from the exit code.

## Verification

Run on 2026-12-05 at `d976a6d24` (the ADR's commit), with this phase's files uncommitted. Every failure is the feature not existing yet. Every setup step passed: the adds with tolerate, the update-node fixes, Grok One's tolerated `mixed`, and Infinite Harness's move.

**`list-misfits.test.js`:** 0 pass, 25 fail.

- **No declaration yet:** LM1–LM16, LM18–LM22, `src/operations/catalog/graph/list-misfits.js does not exist yet (ADR dlist-watchlist/0003 Decision 1)`.
- **No walk yet:** LM17, `src/operations/catalog/graph/_misfits.js exports walk (ADR dlist-watchlist/0003 Amendment 1); got Cannot find module …/_misfits.js`.
- **The docs aren't written yet:** LM23, `the rulebook's 7. element-fits-schema says, in its Check field, that graph list-misfits judges one concept's elements now (Decision 9); got "- **Check:** the same violations over a set of nodes, each as { node }, judges each node's tapestryJson …"`.
- **add-to-concept's and update-node's descriptions don't name it yet:** LM24, `add-to-concept.js's description, in its tolerate paragraph, names graph list-misfits; it doesn't yet`.
- **The walk hasn't moved yet:** LM25, `list-elements.js no longer defines walkOf and types itself: they moved to a shared module (Decision 2)`.

**`list-misfits-agent-through-cli.test.js`:** 0 pass, 1 fails. XM1's add with `--tolerate true` succeeds. Its list then fails: `list-misfits.js does not exist yet …: the external CLI exited 2: 'graph list-misfits' isn't among the operations npub1… may call on http://127.0.0.1:…`.

**`graph-rules-builder.test.js`:** 25 pass, 1 fails. GB3: `element-fits-schema: source is "…, ADR dlist-watchlist/0002 and ADR dlist-watchlist/0003", without the full stop; got "…"`.
