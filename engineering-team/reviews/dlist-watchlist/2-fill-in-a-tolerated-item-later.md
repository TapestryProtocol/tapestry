# Review: Story 2 — Fill in a tolerated item's fields later, the owner's section kept beside another author's item included

**Reviewer:** Claude (acting as Reviewer), fresh context
**Date:** 2026-12-05
**Diff:** `git diff cef794ba97...HEAD` (HEAD `6b626e018`), branch `feat/dlist-watchlist`. `cef794ba97` is the merge-base with `origin/staging`, which already holds story 1. Five commits:
- `32141ae6b` story;
- `4ae7adc10` ADR;
- `3948c8043` re-aims of AT58, AT61, TT18 and GB3;
- `f09aceb62` test plan and the new suite `update-node-beside.test.js` (UB1–UB27);
- `6b626e018` implementation.

**Against:**
- story [`2-fill-in-a-tolerated-item-later.md`](../../stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.md) (AC1–AC5, the owner's choices of 2026-12-05);
- ADR [`dlist-watchlist/0002`](../../decisions/dlist-watchlist/0002-update-node-edits-sections-kept-beside.md) (Decisions 1–12, Accepted with the owner's three readings);
- test plan [`2-…test-plan.md`](../../stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.test-plan.md);
- book [`audits/dlist-watchlist/book.md`](../../audits/dlist-watchlist/book.md).

Scratch copies were made with `git archive` under the session's scratchpad (`<scratch>` below), each with the worktree's `node_modules` linked in. None of my work touched the repository; this file is the only thing I wrote there.

## Quality gates (run by reviewer, not trusted)

- [x] **The full gate** (`npm test`), started detached on the clean tree before anything else. Its `npm run gate:status` line, path shortened:

  ```
  20261206T023750Z-74230-b183 started 2026-12-06T02:37:50.380Z on 6b626e01 — FAIL, exit 1, 9372 passed, 58 failed, 656 skipped, 504/504 suites; failed: router-stream-limit-on-connect, information-for-agents, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/lifecycle/migrate-job · <worktree>/tmp/gate-runs/20261206T023750Z-74230-b183.json
  ```

  The record has `git: { commit: 6b626e018…, dirty: false }`. Eleven suites failed: the nine this machine always fails, and two more caused by load and by the local stack. None comes from this diff.
  - **`router-stream-limit-on-connect`** (3 failures): every one is BSD `sed: … invalid command code f`. This is the known environmental failure.
  - **The eight `operations/export/*`** (52 failures): every failure is `Cannot find package 'micromark'`, except nostr-send's ES8, "the twenty letters went out in one order; got 0", which follows from the same export failing. This is ledger row `2026-12-03-main-checkout-lacks-micromark`. The diff touches no export code.
  - **`information-for-agents`**, H1 "expected 200; got null". This is a live-tier test against `localhost:7778`, which serves the main checkout, not this worktree.
    - Rerun alone, H1 and H2 both got `null`.
    - `curl -m 25` to `http://localhost:7778/` got no HTTP answer in 25 s; the load average was 16–18.
    - So the shared stack answered `stackPresent()`'s first request and then hung. The diff touches neither the briefing nor its route.
    - This is the family of ledger row `2026-09-20-live-tier-fails-on-stale-stack`: `stackPresent()` asks only whether the stack answers.
  - **`operations/lifecycle/migrate-job`**, K3 and K4: "the harness run (exit 1) wrote no result".
    - Rerun alone at HEAD: K3 and K4 failed again, the load average at 31. Another session's worktree (`exciting-banach-6a14a5`) was running its own test helpers at the time.
    - Run in a scratch copy of the merge-base `cef794ba97`: the same two fail the same way.
    - The diff touches no lifecycle code. Its one shared file, `src/operations/changes.js`, changes only a description string and a comment.
    - So it isn't this branch. This is ledger row `2026-12-04-co-tenant-gate-load-fails-suites`'s family.
    - My own mutation and probe runs also added load while the gate ran.
  - **Every suite the diff touches or neighbours passed in the same record:**
    - the new and re-aimed suites: update-node-beside 27/0; add-to-concept-tolerate 19/0; add-to-concept 60/0;
    - update-node 46/0, update-node-shared 13/0, update-node-agent-through-cli 1/0;
    - memberships-shared 26/0, memberships-agent-through-cli 2/0, header-as-element 22/0, change-entry-fields 3/0, history 8/0, remove-from-concept 36/0;
    - create-element 39/0, create-set 35/0, element-schemas 14/0, enumerate 31/0, unenumerate 17/0;
    - rules: element-fits-schema 11/0, enumerated-value-allowed 17/0, list-rules 8/0;
    - import/nostr-order 11/0;
    - operations (the catalog's own checks) 49/0, external-cli 53/0, openapi-coverage 13/0, openapi-document 10/0, admin-action-sweep 9/0, -access 13/0, -named 6/0;
    - graph-rules-builder 26/0, graph-rule-firmware 13/0 (4 skipped, live), firmware-element-sync 23/0, llms-txt 12/0 (15 skipped), harness-lint 85/0.
- [x] **Red before green**, in scratch copies:
  - **At `f09aceb62`** (the tests, no implementation):
    - `update-node-beside.test.js`: 2 passed, 25 failed. The two that pass are UB11 and UB15, the plan's two guards. The 25 failures match the test plan's Verification.
    - `graph-rules-builder` 25/1 (GB3); `add-to-concept-tolerate` 18/1 (TT18); `add-to-concept` 58/2 (AT58, AT61). That too is the plan's Verification, exactly.
  - **At `6b626e018`:** 27/0, 26/0, 19/0 and 60/0.
  - **Each phase changed only its own files:**
    - `git diff f09aceb62 6b626e018 -- test/` is empty, so the implementation changed no test.
    - `git diff 4ae7adc10 f09aceb62 -- src firmware docs BIBLE.md ledger clients` is empty, so the test phases changed no code.
- [x] **Breaking the real code**, one break at a time, each in its own fresh `git archive` copy of HEAD, run against `update-node-beside.test.js`. Each break was applied by an exact string replacement that had to match once.

  | Broken | Failed |
  |---|---|
  | m1: the way-on added whatever the findings (`_schemas.js:390`) | UB11 |
  | m2: the rename refusal for a node kept beside gone (`update-node.js:233`) | UB10, UB12, UB15 |
  | m3: a section the letter holds not refused as theirs (`:284`) | UB10, UB13 |
  | m4: the view, not the owner's sections, written to `tapestryOwnSections` (`:341`) | UB1, UB3 |
  | m5: `letterOutOfDate` true for a node kept beside (`:424`) | UB1, UB3 |
  | m6: `concept` dropped from `toleratedOf` (`_schemas.js:343`) | UB6, UB7, UB8, UB18, UB24, UB27 |
  | m7: `tolerateFindings` never throws a finding it may not let through (`_schemas.js:356`) | UB10, UB15 |
  | m8: the owner's other sections dropped on a change (`update-node.js:335`) | UB4 |
  | m9: the tolerated note sentence dropped (`:429–432`) | **none** (Non-blocking 1) |
  | m10: rule 10's way-on dropped (`:391`) | UB8 |
  | m11: the beside path's `no-section` refusal dropped (`:285`) | UB14 |
  | m12: `node.own` back to `true` always (`:355`) | UB1, UB3, UB22 |
  | m13: `property: tapestryOwnSections` dropped from `field-changed` (`:437`) | UB18 |
  | m14: the `misfit-tolerated` changes dropped (`:441`) | UB18, UB19 |
  | m15: the beside path also writes the json tag (`:408`) | UB2, UB3, UB4, UB21 |
  | m16: rule 10 skipped under tolerate (`:388`) | UB8 |
  | m17: the kept-beside note sentence dropped (`:427`) | UB2 |

- [x] **Probes**, in a scratch copy of HEAD unless said otherwise:
  - **XT2**: AC5's live check, stack-free. See "AC5's live check" below.
  - **DO1, "exactly as today" for the instance's own nodes** (AC3's fifth bullet).
    - The same 20 update-node calls without `tolerate` ran at `cef794ba97` and at HEAD, over the same membership seed.
    - The calls: description and field changes, a repeat, a rename, `name-in-use`, `invalid-fields`, `not-its-concept`, `concept-needed`, `bad-fields`, `nothing-to-change`, `unknown-node`, `unreadable-json` twice, `no-schema`, `not-an-element` and `reserved-key`. The nodes include a node with no author, the owner's own and a lettered node.
    - With the seed's random keys normalised, and the two additions the owner approved removed (`tolerated: []`, and the way-on sentence, which only `gizmo-bad`'s refusal gained), all 20 answers are byte-identical.
    - The graphs after the runs are identical too, apart from two tag uuids that also differ between two runs of the merge-base itself (seed randomness).
  - **P3, two beside-path branches the suite doesn't reach:**
    - A node kept beside whose derive-step cache is set (`tapestryJsonUpdatedAt`) answers `cacheOutOfDate: true`, with the cache sentence in its note.
    - A placeholder whose `tapestryOwnSections` is `{not json` is refused 409 `unreadable-json`, `input: node`, with `tolerate` and without it, and the property is left as it was.
  - **The cycle the ADR warned of** (Decision 8): `_schemas.js` now requires `./_elements` at load (`:66`). `_elements.js` doesn't require `_schemas.js`, so there is no cycle. Loading `_schemas.js` loads only `_elements`, `dtag`, `conceptNames`, `refusal`, `_sets` and `_nodes`, none of which opens a store or reads a key. `TOLERATED_ITEM`'s `problems.items` is `X.PROBLEM` whichever module loads first.
- [x] **`node src/firmware/graph-rules.js --check`**: "the 12 items in firmware/active/concepts/graph-rule/elements are current."
- [x] **`bash scripts/harness-lint.sh`** before this file existed: clean (0 violations). With this PASS file it flags L1 against the story until the session flips its Status (below).
- [ ] `npm run test:playwright`: not applicable; no UI change.
- [ ] _Lint not configured — skipped._
- [ ] _Typecheck not configured — skipped._
- [ ] _Build not configured — skipped._

## Spec adherence

| AC | Covered by | Result |
|---|---|---|
| AC1: a section kept beside is filled in; a field given as null is taken out; no other concept's section changes; the letter (tags, json tag) or firmware's file is unchanged; nothing is signed; still an element; every concept's verdict; Dutch fits | UB1, UB2, UB3, UB4, UB21, UB24; m4, m8, m15; XT2 steps 2, 11, 12 | Met. The null case is the existing `X.mergeSection`, which both paths share (`update-node.js:328`). The firmware file is never opened for writing: the only writes are `F.writeCopies` and `E.addTags` (`:398`, `:410`, `:412`). |
| AC2: a misfit is refused with every problem and the way-on, for both kinds of node; saved with `tolerate`, each problem listed; `tolerate` on a fit gives `[]`; `tolerate` lets nothing else through | UB5–UB11; m1, m6, m7, m10, m16; XT2 steps 4, 5 | Met. The way-on is never false: rule 10 has one code, `value-not-allowed` (`_enumerations.js:345`), so whenever every rule-7 finding is tolerable, the same call with `tolerate` saves the change. |
| AC3: a new name refused by kind; a section the letter holds stays theirs; `no-section`; a header kept beside is `made-elsewhere`; own nodes as today; the repeat is `unchanged` | UB12–UB17; m2, m3, m11; probe DO1; the unchanged suites update-node, update-node-shared, memberships-shared and header-as-element | Met. DO1 shows "exactly as today" across 20 own-node calls, within the owner's reading 1. |
| AC4: the entry records the section per field (`was`/`now`) and each tolerated problem; `graph history` finds it by node and by concept; a re-import keeps the membership and the fix; readers' view holds the fix | UB18, UB19, UB20, UB21; m13, m14; XT2 steps 8–10 | Met. Per-field `field-changed` entries are the owner's reading 2. UB20 imports the letter again, then a newer version of it, over the cypher engine. |
| AC5: `/docs` and the agents' listing from the declaration; add-to-concept's description; rulebook §7 and §10, BIBLE §10, the catalog; the internal CLI with no sign-in; an admin agent through the external CLI; the ledger row closed | UB22, UB23, UB25, UB26, AT58, AT61, GB3; `graph-rules.js --check`; probe XT2 | Met. The external-CLI half rests on probe XT2, since no scratch stack boots on this machine (below). |

No criterion is silently dropped. Nothing outside the story is added: `copy-node`, renaming a node kept beside, headers, `tolerate` on other writes, story 3's listing and search all stay out.

**The owner's decisions, checked in the code:**
- **Strict unless tolerated, for the instance's own nodes too.** UB7: Command Beagle's partial fix is refused, then saved in its json tag with `tolerate`.
- **Every node kept beside gets the fix path.** UB3 covers a person node, a placeholder, firmware's element and another author's node. Probe P3 adds a placeholder's refusal path.
- **Story 3 isn't here.** Nothing in the diff lists current misfits.
- **Reading 1:** the own-node answer gains only `tolerated: []` and the way-on (probe DO1).
- **Reading 2:** per-field `field-changed` entries, each with `was` and `now` (UB18).
- **Reading 3:** add-to-concept's tolerated items gain `concept` (TT18 re-aimed, UB24, XT2 steps 1 and 3).

## ADR adherence

- [x] **Files changed match the implementation notes, one for one:** `_schemas.js`, `add-to-concept.js`, `_memberships.js`, `_nodes.js`, `update-node.js`, `changes.js`, the three docs, the two graph-rule element files and the ledger row. Nothing else in `src/`.
- [x] **Layering.** The shared tolerate pieces live in `_schemas.js` (Decision 8), the note sentence in `_memberships.js` (Decision 7), and `whoseOf` in `_nodes.js` (Decision 2). add-to-concept imports them and keeps its own default branch, `memberMisfit` included.
- [x] **No new dependencies.**

Decision by decision:

1. `whoseNode`, then `keptIn` (`update-node.js:221–223`). `unknown-node` keeps `requireOwn`'s words exactly (`_nodes.js`'s `requireOwn`). `K.isFirmware` matches only a firmware concept's 39998 header address, so no 39999 own element can take the beside path by mistake.
2. The name is refused at step 4, after `made-elsewhere` and before `not-an-element` (`:233`). A section only the letter or file holds is refused by kind (`:284`); with neither, `no-section`, worded for both places (`:285`). `theirs()` (`:111–132`) checks the kinds in `requireOwn`'s order, uses `input: node`, and gives each kind its way on.
3. The beside read (`:274–286`), the merge into `kept.own` (`:316`, `:334–336`), the size check on the owner's sections (`:341`), and one property written, which must write 1 (`:397–400`). No tag is written.
4. The `tolerate` input is word for word add-to-concept's but for the verb (`:156`). `repeatKey` is unchanged (`:187`).
5. `Sch.tolerateFindings` over both rules, in order (`:388`).
6. `wayOn` on both checks (`:390–391`). `throwFindings` adds it only when every finding it names is tolerable (`_schemas.js:390`).
7. `tolerated` is required (`:162`). `node.own` is `facts.own` (`:355`). `letterOutOfDate` is `!beside && hasLetter` (`:424`). The two note sentences are at `:427` and `:429–432`.
8. `TOLERABLE`, `toleratedOf` (with `concept`), `tolerateFindings` and `TOLERATED_ITEM` are in `_schemas.js:328–379`. add-to-concept uses them at `:79` and `:229`.
   - Deviation, within the ADR's wording: `PROBLEM` is required at load (`_schemas.js:66`), not lazily. The ADR asked for a lazy require only "if `_schemas.js` and `_elements.js` would otherwise load each other". They don't (probe above), so this holds.
9. `property: tapestryOwnSections` on a beside `field-changed` (`:437`). `misfit-tolerated` comes after the other changes and names the finding's concept (`:441`). `changes.js:60–63` and `:86` are updated.
10. The summary and the description's first and tolerate paragraphs (`:142–149`), and the four kind refusals' own `when` (`:58–61`). `N.NOT_OWN_NODE`, `N.PERSON_NODE` and `N.PLACEHOLDER_NODE` are unchanged. `node`'s input description no longer limits it to the instance's own nodes (`:151`); `concept`'s never did. add-to-concept's two description changes are Decision 10's sentences exactly (`add-to-concept.js:54–55`). No published text says "rule 10" (UB23).
11. Rulebook §7 and §10, regenerated, with `--check` current. BIBLE §10's *Tolerated misfits* bullet is Decision 11's text. The catalog's update-node row says what the decision asks.
12. Ledger row `2026-11-18-update-node-refuses-owner-sections-beside` is DONE, naming this story.

No other deviation from the ADR.

## Concept-graph integrity

- [x] **Handles are in `kind:pubkey:slug` form.** The diff adds no handle. The only concept it touches is `39998:<TA>:graph-rule`, through the regenerated element files. No TA pubkey is written into code (`git diff … | grep` for 64-hex strings: none added).
- [x] **Firmware reinstall: none required, and none performed.** No concept definition changes, and the two graph-rule element files change only rules 7 and 10's wording and Source. As the ADR's Consequences say, the owner's instance keeps the old words until a firmware install, and `rules list-rules` shows them `installed: differs`. The book's frame puts reinstalling firmware from the repository out of scope.
- [x] **Orientation.** The ADR records that `/api/concept-graph/summaries` didn't answer from the host on 2026-12-05, and followed AGENTS.md §2's fallback ladder. New code reads concepts through the existing `_concepts.js` and `_memberships.js` helpers, as its siblings do.

## Things tests can't catch

- [x] **No secrets.** No nsec, no keys and no TA literal in the diff.
- [x] **No debug code.** No `console.*`, `debugger`, TODO or FIXME was added.
- [x] **No commented-out code.**
- [x] **Error paths.**
  - A node kept beside with a missing json tag reads as `{}` (Decision 3). Probe P3 covers `tapestryOwnSections` that can't be read, and `cacheOutOfDate` on a cached node.
  - A name given again is no rename (UB17).
  - The `tolerate` input is schema-checked: `"yes"` gets `invalid-input` (UB10).
- [x] **Concurrency.**
  - Both writers of `tapestryOwnSections` take the node's lock first: update-node at `:216`, add-to-concept and remove-from-concept through `M.lockOrder` (`_memberships.js`). Each rewrites the whole property, so two calls on one node can't lose each other's change.
  - The headers' locks follow in each operation's existing order, so no new lock order is introduced.
- [x] **Security.**
  - Access stays `owner-and-admins`.
  - The property name is a constant that never enters Cypher text: `F.writeCopies` passes it as a parameter map.
  - An admin's own letter is "another author's" (`keptIn`), so an admin can't rename it through update-node.
- [x] **Principles.**
  - Principle 4: the owner's section is graph state with no event behind it, written where the import keeps it. UB20 shows a re-import, and a newer letter, leave it in place.
  - Principles 1–3: nothing gates anyone's publishing, and the author's letter is never rewritten.

## House rules check
- [x] Concept Graph API authority respected (see Concept-graph integrity).
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence
Not applicable: the story traces to an acceptance frame, not a PRD, and has no UI.

## AC5's live check

No scratch stack was booted: two boots failed on this machine on 2026-12-05 (OPEN.md row `2026-12-01-scratch-stack-fails-on-stale-image`), and nothing has changed since. The local stack on :7778 serves the main checkout, and during this review it stopped answering HTTP at all. The stand-in is **probe XT2**, built from `memberships-agent-through-cli.test.js`'s own harness:
- `test/helpers/externalCliServer.js` serves the real catalog with the real sign-in, over the membership seed plus Dutch, OTHER's letter `{"name":"Dutch"}`, in no concept.
- The agent is the unchanged `clients/cli/bin/tapestry.js`, holding an admin's own key.

| Step | Command | Answer |
|---|---|---|
| 1 | `graph add-to-concept --node <Dutch> --concept <beagle> --tolerate true` | exit 0: `added`, `kept: beside`, `tolerated` naming `element-fits-schema`, `invalid-fields`, concept beagle; `by: { role: admin, pubkey: <agent> }` |
| 2 | `graph update-node --node <Dutch> --fields '{"description":"A small rabbit breed with a white blaze and saddle"}'` | exit 0: `updated`, `changed: [fields.description]`, `own: false`, `letterOutOfDate: false`, `tolerated: []`, beagle `fits: true`; one `field-changed` with `property: tapestryOwnSections`; the note names the letter and `tapestryOwnSections`; by the admin |
| 3 | `graph add-to-concept --node <Dutch> --concept <gadget> --fields '{"color":"blue"}' --tolerate true` | exit 0: `added`, tolerated naming gadget |
| 4 | `graph update-node --node <Dutch> --concept <gadget> --fields '{"size":3}'` | exit 1: `invalid-fields` by `element-fits-schema`, "`gadget.color` must be one of red, green. The same call with tolerate: true saves the change anyway and records every problem in its change entry." |
| 5 | the same with `--tolerate true` | exit 0: `updated`, `changed: [fields.size]`, `tolerated` naming gadget and `gadget.color`; changes `field-changed` (`tapestryOwnSections`), `copies-set` (`gadget_size`), `misfit-tolerated` (gadget); the note's tolerated sentence names gadget |
| 6 | `graph update-node --node <Dutch> --name "Dutch Rabbit"` | exit 1: `not-own-node`, `input: node`, "… So its name is that author's. update-node changes only this instance's own section kept beside a node, in its tapestryOwnSections property, never its name. … Nothing changed. graph copy-node (A10.24, to come) …" |
| 7 | step 5 again | exit 0: `unchanged`, `change: null`, `tolerated: []` |
| 8 | `graph history --node <Dutch>` | four entries, newest first: update-node (`field-changed`, `copies-set`, `misfit-tolerated`), add-to-concept, update-node (`field-changed`), add-to-concept; each by the agent |
| 9 | `graph history --node <beagle> --limit 200` | finds Dutch's step-2 fix and its add |
| 10 | `graph history --node <gadget> --limit 200` | finds the step-5 fix with its `misfit-tolerated`, and its add |
| 11 | Dutch's tags, read from the graph before and after | unchanged: `d`, `name`, and `json` `{"name":"Dutch"}` |
| 12 | Dutch's node | `name` "Dutch"; `tapestryOwnSections` holds `beagle` (with the description) and `gadget` (`color: blue, size: 3`) |
| 13 | the requests the instance recorded | the CLI sent `"tolerate": true`, a boolean, and `fields` as the JSON text it was given: no CLI change |

**I don't block on the live run.**
- The steps ran through the real external CLI, the real sign-in and the real catalog.
- The beside path runs no statement the graph didn't already run. Its reads are `N.whoseNode` and `M.jsonOf`'s, which update-node and add-to-concept already make. Its one write is `F.writeCopies`'s `SET n += row.props`, the call add-to-concept and remove-from-concept already write `tapestryOwnSections` with (`add-to-concept.js:262`, `remove-from-concept.js:180`). Story 22's live check ran it on a real Neo4j: its review cites L1g, L1i and L2 for adding another author's node, and R3 for a removal from a node kept beside.
- The re-import half is UB20, over the cypher engine.
- **What stays unproven:** these statements on a real Neo4j with this branch's code, and a real relay's re-import. That is the same gap story 1 left open (ledger row `2026-12-06-dlist-1-live-check-not-run`). The session should extend that row (close-out, below).

## Findings

### Blocking

None.

### Non-blocking

1. **`src/operations/catalog/graph/update-node.js:429–432`: Decision 7's tolerated note sentence is untested.** Mutation m9 removed it, and all 27 tests still pass. Probe XT2 step 5 shows it is right today ("It was saved with tolerate: its JSON doesn't fit what "gadget" … expects …"). Optional: in UB6 (`test/operations/graph/update-node-beside.test.js:349–362`), assert that `d.note` names gadget and `graph history with node <gadget key>`.
2. **Two beside-path branches aren't in the suite.** `cacheOutOfDate: true` on a cached node kept beside (`update-node.js:280`, `:425`), and `unreadable-json` from `tapestryOwnSections` that can't be read (`:278`, through `M.jsonOf`). Probe P3 shows both right. Optional: add both to UB3 or UB14's runs.
3. **`test/operations/graph/update-node-beside.test.js:417–420`: UB12's checks for the person-node and placeholder renames ask only for the word "name".** The Dutch case also pins "section … beside" and copy-node. Optional: pin "update-node changes only this instance's own section" for the other three kinds too.
4. **Probe XT2 could join the suite** as an XM-style test in `memberships-agent-through-cli.test.js` or `update-node-agent-through-cli.test.js`, so AC5's external-CLI half stays pinned without a scratch stack. Story 1's review asked the same of XT1, and it wasn't taken up. Optional.
5. **The refusal for unreadable sections reads oddly for a placeholder** (pre-existing; not this diff). For a placeholder it says "its sections kept beside its letter (tapestryOwnSections) aren't JSON of an object, so its JSON can't be read. So its sections can't be checked …": a placeholder has no letter, and the message says "can't be read" twice. The words are `src/operations/catalog/graph/_fields.js:145` joined with `_memberships.js:130`, which update-node now reaches too. Optional, any later story.

### Harness friction

1. **The local stack hung during the gate, and a live tier failed instead of skipping.**
   - `information-for-agents` H1 (and H2 on a rerun) got `null` from `localhost:7778`, and `curl` got no HTTP answer in 25 s.
   - `stackPresent()` had seen one answer to `/`, so the suite counted the stack as present.
   - That is the family of ledger row `2026-09-20-live-tier-fails-on-stale-stack`. The variant is new: a stack that answers once and then hangs, rather than one serving another branch.
   - No new row. The session may add a line to that row.
2. **Co-tenant load again failed a heavy suite** (`migrate-job` K3 and K4). It took a rerun alone and a merge-base run to clear it. This is ledger row `2026-12-04-co-tenant-gate-load-fails-suites`; no new row.

## Close-out (for the session, in the review commit)

- [ ] **Flip the story's status in place:** `**Status:** Done` in `engineering-team/stories/dlist-watchlist/2-fill-in-a-tolerated-item-later.md`, and fill in its `Review:` link. Until then, `harness-lint` L1 flags the story against this verdict, as expected.
- [ ] **Add a `## Deviations` line to the story**, as story 1 has: AC5's live check didn't run on a scratch stack; the Reviewer's stack-free probe XT2 ran its steps through the unchanged external CLI. Keep gate-verdict words out of that line (harness-lint L14).
- [ ] **Extend ledger row `ledger/2026-12-06-dlist-1-live-check-not-run.md`** with story 2's steps, as the test plan says this check "joins" it: `graph update-node --node <item> --fields '{"description": …}'`, a partial fix without and with `--tolerate true`, and `graph history --node <item>` and `--node <concept>`. Or retitle the row for both stories. Today it names story 1 only.
- [ ] **Completion detection.** Book `dlist-watchlist`'s acceptance frame has four bullets. Story 1 met "Tolerated adds" and this story meets "Fixing later". "Adopting" and "Automatic" are stories not yet planned, so the book doesn't look complete. No `/close-book` offer.

## Verdict

The diff matches the story, the ADR and the owner's three readings. Every acceptance criterion has a passing test; 16 of 17 one-at-a-time breaks were caught; probe DO1 shows the instance's own nodes answer exactly as before; and probe XT2 ran AC5's agent steps through the unchanged external CLI. The gate's eleven failures are all environmental or load, and the two outside the usual nine were each traced to their cause.

**PASS**
