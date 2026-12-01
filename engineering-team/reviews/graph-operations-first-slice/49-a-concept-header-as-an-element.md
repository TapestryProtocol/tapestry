# Review: Story 49 — `graph add-to-concept` and `remove-from-concept` take a concept header

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-01
**Diff:** `git diff origin/staging...HEAD`, at `bb35c8697`: 19 files, +1351 −71. The merge base is `014638fcb`, the merge of PR #233, which took the story (`72841f9e1`) and ADR 0049 (`c847e7a9a`) to staging. The range holds the branch's four later commits, in this order:
- `704438e44`: ADR Amendment 1, at test design;
- `af57a3087`: the test plan and the failing tests;
- `2aed6f011`: the implementation;
- `bb35c8697`: Decision 8's live run, recorded as ADR Amendment 2, with a wording correction in two source files and the catalog, and ledger row `2026-12-01-scratch-stack-fails-on-stale-image`.

**Against:**
- the story, [49-a-concept-header-as-an-element.md](../../stories/graph-operations-first-slice/49-a-concept-header-as-an-element.md);
- [ADR 0049](../../decisions/graph-operations-first-slice/0049-a-concept-header-as-an-element.md), with Amendments 1 and 2;
- the [test plan](../../stories/graph-operations-first-slice/49-a-concept-header-as-an-element.test-plan.md);
- ADR 0022 and story 22, which this extends.

**How it was made.** A reviewer agent with no Edit access wrote this review at the session's request. This file is its only write to a tracked file, and it commits nothing: the session does the bookkeeping. Its gate records are under the ignored `tmp/gate-runs/`, and its probes and the staging copy are under the session's scratchpad.

## Quality gates (run by reviewer, not trusted)

Every run had every service pointed dead (`BRAINSTORM_BASE_URL=http://127.0.0.1:9 TAPESTRY_PORT=9 TAPESTRY_CONTAINER=no-such-container NEO4J_URI=bolt://127.0.0.1:9 REDIS_PORT=9`) and `TAPESTRY_LMDB_PATH` in a fresh scratch directory. `~/.tapestry/lmdb`, which an earlier agent's probe made at 11:59, was not touched (its mtime is still 11:59).

- [x] **`npm test` on the branch** (clean tree, `dirty: false` in the record):
  ```
  20261201T214015Z-91240-8d06 [reviewer-49-branch] started 2026-12-01T21:40:15.789Z on bb35c869 — FAIL, exit 1, 9028 passed, 57 failed, 656 skipped, 487/487 suites; failed: create-concept-duplicate-check, router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr
  ```
- [x] **The same gate on a clean copy of `origin/staging`** (`fe4c44887`, by `git archive`, the main checkout's `node_modules` and `ui/node_modules` linked in):
  ```
  20261201T215130Z-96577-8b18 [reviewer-49-staging] started 2026-12-01T21:51:30.296Z on an unknown commit — FAIL, exit 1, 8995 passed, 65 failed, 654 skipped, 486/486 suites; failed: create-concept-duplicate-check, harness-lint, router-stream-limit-on-connect, brains-launcher-repo, gate-result-record, appearance-setting, appearance-setting-light, appearance-setting-working, appearance-setting-home, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr
  ```
  - **Every suite the branch fails, staging fails too, with the same counts:** create-concept-duplicate-check 3/2/1, router-stream-limit-on-connect 23/3/0, markdown-links 0/10/0, nostr-agent-through-cli 0/1/0, nostr-letters 6/6/0, nostr-links 3/5/0, nostr-own 2/4/0, nostr-send 3/21/0, nostr-shared-concepts 2/4/0, nostr 14/1/0 (passed/failed/skipped). The causes are this Mac's, on both trees:
    - the eight export suites: `Cannot find package 'micromark'` (51 times in each log). The main checkout's `node_modules`, which both trees link to, has no `micromark`;
    - router-stream-limit-on-connect P1–P3: BSD `sed` (`invalid command code`);
    - create-concept-duplicate-check H1–H2: "no response from the stack", with the stack pointed dead.
  - **The seven that fail on staging only** (harness-lint, brains-launcher-repo, gate-result-record and the four appearance-setting suites) fail on `fatal: not a git repository`: the archive copy has no `.git`. They pass on the branch.
  - The branch's one extra suite is the story's new `operations/graph/header-as-element`. No suite timed out on either tree, so none needed a re-run alone.
- [x] **The story's suites, in the branch run:** header-as-element 22 passed, add-to-concept 60, remove-from-concept 36, memberships-shared 26, update-concept 13, memberships-agent-through-cli 2, move-element 44, update-node 46, delete-node 40, create-concept 23, rules/check 11, external-cli, openapi-coverage, harness-lint, firmware-nodes-hold-their-concepts-keys and firmware-install-leaves-tags-once all PASS, none skipped.
- [x] **Red before green.** `af57a3087` (the failing tests, 14:47) comes before `2aed6f011` (the implementation, 15:05). Neither implementation commit touches a file under `test/` (`git show --name-only`), and `git diff af57a3087 HEAD -- test` is empty. At `af57a3087`, in a scratch archive, `header-as-element` alone: `1 passed, 21 failed, 0 skipped`, HA20 the one pass, HA1 failing on today's `made-elsewhere` "… is a concept header, which graph update-concept looks after …". That is the test plan's Verification.
- [ ] _`npm run test:playwright`: not applicable, nothing a person sees._
- [ ] _Lint, typecheck, build: not configured._
- [x] **Two probes** (scratchpad `review49/probe-key-collision.js` and its `-fwschema` variant), the real catalog through the suites' harness over `test/helpers/headerElementGraph.js`'s seed. They are blocking 1's evidence.

## Spec adherence

| Criterion | Tests | Live (Amendment 2) | Result |
|---|---|---|---|
| AC1: add a header | HA1, HA1b, HA2, HA7, HA8, HA16 | L1 | Met, except for a concept keyed `conceptHeader` (blocking 1) |
| AC2: into one of B's sets | HA3, HA17 | L1 (saucer into top shelf) | Met |
| AC3: A stays A | HA4, HA5, HA5b | L1, the rename row | Met, except for a concept keyed `conceptHeader`, where B's fields change A's own `conceptHeader` section (blocking 1) |
| AC4: take it out | HA6, HA6b, HA6c, HA9, HA9b, HA18, HA21 | L1, L8 | Met, except for a concept keyed `conceptHeader`, where the removal deletes A's own `conceptHeader` section (blocking 1) |
| AC5: what stays refused | HA10–HA14b, HA19, HA21; AT33, RM32 re-aimed | L1 | Met |
| AC6: it reaches agents; what happens next is on record | HA1b, HA14, HA14b, HA17 | L1 by loopback; L2–L4, L6–L9; L5 not run | Not met as written (blocking 2) |

- No behaviour beyond the story's: the guard's `last-concept` for a header (Amendment 1) and the corrected way-on wording (Amendment 2, item 1) are both on record.

## ADR adherence

- [x] **Files** match the Implementation notes: `_memberships.js`, both declarations, `_concepts.js`'s `renameRows`, `categoryToSlug` moved to `src/api/normalize/firmware.js:176` and required by `install.js:145`, and the catalog's two rows. `rules/node-has-a-concept.js` is Amendment 1's. No new dependency. The other copies of `categoryToSlug` (`_sets.js:268`, `src/firmware/target.js:71`) predate this and the ADR didn't ask to fold them in.
- [x] **Decision 1.** `theNode` lets a `concept-header` hit through (`_memberships.js:217–225`, `isHeaderHit` at `:228`). It returns `isHeader`, not Decision 1's `header: true` (non-blocking 3). `lookedAfterElsewhere` is unchanged.
- [x] **Decision 2 and Amendment 1 item 2.** `theConcept(…, { add, nodeIsHeader })` runs `X.madeElsewhere` on a header's removal and refuses with the new `MADE_ELSEWHERE_FROM_CONCEPT` (`:274–278`); `say.madeElsewhereFromConcept` names delete-concept for the concept-header concept (`:115–119`). `MADE_ELSEWHERE_REMOVE`, move-element's, keeps its text (HA20).
- [x] **Decision 3.** `keptIn` (`:204–207`). `K.isFirmware(uuid)` is true only at a firmware concept's header address (`_concepts.js:94–98`), so nothing but a firmware header changes.
- [x] **Decision 4.** Part (c) of `firmwareMemberships` (`:505–516`) keys `superset-of:39998:<TA>:<parent> node:39998:<TA>:<concept>`, the form `S.descriptorsOf` gives a superset (`_sets.js:378`), with the runtime TA. Only remove-from-concept and move-element read it, and move-element refuses a header first.
- [x] **Decision 5.** `M.lockOrder` (`:236–241`) reads the labels through the transaction, then both operations lock in its order (`add-to-concept.js:109`, `remove-from-concept.js:98`). Two locks on one key, for a header added to its own concept, are harmless (`_sets.js` `lockNode` sets and removes a property).
- [x] **Decision 6.** `renameRows` (`_concepts.js:680`, `:731–735`) follows the other sections through `X.renamedJson`'s rule, never `word`, `conceptHeader` or `graphContext`, and touches no field.
- [x] **Decision 7.** `say.madeElsewhere` names create-concept for the superset and the five other core nodes (`:104–108`). Both descriptions, `MADE_ELSEWHERE_ADD` and the new `MADE_ELSEWHERE_MEMBER` (`:65`) drop update-concept. `MADE_ELSEWHERE_NODE` (`:62`) still names it, for move-element, as Amendment 1 item 2 has it.
- [x] **Amendment 1 item 1.** The guard skips a hit only when it isn't a header (`node-has-a-concept.js:73–75`) and stays silent for a header and a concept `X.madeElsewhere` names (`:80`). The check form is unchanged.
- [ ] **Decision 8.** Four of its five surfaces were run on the three headers; the restore (L5) wasn't (blocking 2). Its accepted text was also changed in place (non-blocking 1).

## Concept-graph integrity

- [x] Handles: the only new one, part (c)'s edge key, is built `kind:pubkey:slug` from `getOwnerAssistantPubkey()`. No TA pubkey literal in the diff.
- [x] No concept definition changed, so no firmware reinstall is needed (the ADR says so too).
- [x] Orientation: nothing here reads a concept's shape from BIBLE.md. The Architect noted the local graph was unreachable and used firmware v1.0.0; the live run re-checked on a scratch stack.

## Things tests can't catch

- [x] No secrets in committed files. The live run's throwaway key and state live in the session scratchpad.
- [x] No debug logging, no commented-out code.
- [ ] **Error paths and edge cases:** a header and a concept keyed `conceptHeader` (blocking 1).
- [x] **Concurrency.** The header case takes its locks in key order; L7 ran two crossed adds on Neo4j. One gap, no change asked: `lockOrder` judges a header by its labels (`_memberships.js:239`), `theNode` by its concepts or its labels (`:228`). A node in the concept-header concept with neither label would lock node-first while taken as a header. Decision 5 says labels, and no operation makes such a node.
- [x] **Security.** No new route or input. Both operations stay owner-and-admins, and HA17 runs the external CLI with an admin's key against the real server.

## House rules check
- [x] Concept Graph API authority respected.
- [x] No new lint, typecheck or build tooling.

## Findings

### Blocking

1. **A concept header's own `conceptHeader` section is taken for a concept's section, when that concept's key is `conceptHeader`.** Asked change below.
   - **Where:** `src/operations/catalog/graph/_memberships.js:271` refuses only the keys `word` and `graphContext` (`X.RESERVED_KEYS`). `:274–278` refuses by this instance's firmware addresses only. A header's JSON keeps a third key for itself, `conceptHeader`. Every header's `conceptHeader` section is also its section for this instance's concept-header concept, whose key is `conceptHeader`. So any other concept keyed `conceptHeader` shares that section:
     - the add merges B's fields into it (`add-to-concept.js:138`, `:168`);
     - the removal deletes it, and takes `conceptHeader` out of `wordTypes` (`remove-from-concept.js:153`, `:157–158`). The header stays in the concept-header concept with no `conceptHeader` section, so it misfits that concept's schema.
   - **The probe.** Pet's key was set to `conceptHeader`, and pet given firmware's own concept-header JSON schema, as another instance's concept-header concept would carry. Then:
     - `add-to-concept { node: beagle's header, concept: pet, fields: { description: "B's words, not beagle's" } }` answered 200 `added`, `kept: json-tag`, fitting. Beagle's `conceptHeader.description` went from "Beagle is a concept." to "B's words, not beagle's". That breaks AC3: A's description changed.
     - `remove-from-concept { node: beagle's header, concept: pet }` answered 200 `removed`. Beagle's header JSON was left as `{"word":{…,"wordTypes":["word"]}}`, its whole `conceptHeader` section gone. That breaks AC4 ("otherwise as in AC3"), and it destroys locally-authored state (BIBLE §30). The change entry still holds the section.
   - **Who can reach it.** `create-concept` can't make a second concept named "concept header": it answers `already-exists` with firmware's (probed). Another author's can exist:
     - every instance's assistant publishes its own `39998:<its TA>:concept-header` concept;
     - `import nostr` wires an imported concept's header to its superset (`src/operations/catalog/import/_letters.js:464–470`);
     - `X.madeElsewhere` doesn't match it, since it isn't at this instance's firmware address. The Tester's seed already holds other authors' copies of firmware concepts (their word and set).
   - The ADR's Context item 4 says B's section "can sit beside" a header's own sections. That holds for every key but this one.
   - **Asked change:** an amendment from the Architect deciding the refusal. One shape: for a header as the node, `theConcept` refuses a concept keyed `conceptHeader` on add and on removal, as `reserved-key` names `word` and `graphContext`, and the guard stays silent for it as it does at `node-has-a-concept.js:80`. Then a Tester test with another author's concept keyed `conceptHeader`, and the fix.
   - Two nodes in two concepts that share a key also share one section, for any node, under ADR 0022. That is older than this story and not asked here. For a header the collision is certain, because every header already holds `conceptHeader`.

2. **AC6 and Decision 8 aren't met as written, and nothing on record says the owner let them go.** Asked change below.
   - **AC6** (`stories/…/49-a-concept-header-as-an-element.md:47`) asks for two things the run didn't do:
     - **The agent, on a scratch stack, through the external CLI, with its own key.** Amendment 2's L1 row (`decisions/…/0049-a-concept-header-as-an-element.md:138`) says it ran "through the loopback routes; the external CLI's own path is HA17's, stack-free", and gives no reason. The test plan's L1 (`…test-plan.md:101`) asks for the external CLI on the scratch stack, as story 22's L1 did. HA17 runs the real CLI and the real server with an admin's key over the fake graph. So the substance is likely covered, but it is a substitution, not the AC.
     - **"The ADR records, from a run on a scratch stack, what … a restored backup … do[es]".** L5 (`:143`) was not run: `lifecycle backup` failed on this Mac's seven-month-old image. The record says so, gives the reason, and a follow-up re-runs it on a current image.
   - **What holds:** Decision 8's other surfaces were run on all three headers: reinstall, seed-firmware, export and derive. The session scratchpad's `live/state.json` backs L1–L3: the before-L2, after-L2 and after-L3 snapshots hold the same links, `z`/`n` tags and sections, and only the firmware header's letter id changes at L2.
   - **What's missing:** Amendment 2 is "for the owner's approval", and the ADR's status still reads "with Amendment 1" (`:3`). The story has no `## Deviations` entry for AC6.
   - **Asked change:** either run L1 through the external CLI with an admin agent's own key on a scratch stack, and L5 on a current image; or record both as deviations from AC6, with L1's reason, in the story's `## Deviations` and in Amendment 2, for the owner to accept or not. Once the owner accepts Amendment 2, its status line should name it.

### Non-blocking

1. **Decision 8's accepted text was changed in place.** `bb35c8697` rewrote Decision 8 (`decisions/…/0049-…md:78`) and the Consequences' follow-ups (`:86`) from "a Loom subtask of A10.22.a", as PR #233 accepted them, to "of A10.22, A10.22.a's parent". The sentence still ends "(owner, 2026-12-01)".
   - The re-parenting itself is sound. Loom makes no subtask of a subtask, and Amendment 2 item 2 (`:150`) gives the reason.
   - **The edit and AC6.** AC6's own last clause is about surfaces that drop or change the link, and the record found none: the two follow-ups are L8's finding and L5's re-run. So the parent is no deviation from AC6.
   - **What to fix:** restore the accepted text and let Amendment 2 carry the change, or mark the edit as Amendment 2's. Name the two Loom ids, which the session's brief gives as A10.22.b and A10.22.c, in Amendment 2 item 2. They appear nowhere in the repo, and this review had no Loom access to check them.
2. **"Both are recorded in OPEN.md"** (`:134`): the row is `ledger/2026-12-01-scratch-stack-fails-on-stale-image.md`. Name it.
3. **The story has no `## Deviations`** for the Implementer's smaller calls, which the role asks for (`roles/implementer.md` step 9):
   - `theNode` returns `isHeader`, not Decision 1's `header: true` (`_memberships.js:224`);
   - the new `MADE_ELSEWHERE_MEMBER` (`:65`) instead of changing `MADE_ELSEWHERE_NODE`, which Amendment 1 item 2's intent forced;
   - Amendment 1's specified way-on wording was changed in Phase 4 (`node-has-a-concept.js:55`, `remove-from-concept.js:51`, the catalog row). The change is right, since pass 1d½ wires only `ConceptHeader`-labelled nodes and L8 confirms it. It is on record in Amendment 2 item 1, pending the owner.
4. **Prose this story makes stale:**
   - `node-has-a-concept.js:12–16` says the guard gives no finding for any node another operation looks after; it now judges headers.
   - Its published `when` (`:31`) and `docs/GRAPH_RULES.md:140` and `:142` name delete-node as the way on, with no header case.
   - `FIRMWARE_MEMBERSHIP.when` (`_memberships.js:71`) and `firmwareMemberships`' doc comment (`:440–449`) list two sources, not the manifest's `elements`.
   - remove-from-concept's re-check message (`remove-from-concept.js:210`) names delete-node, for a header in a race.
5. **The test plan and seed after Amendment 2.** The test plan's HA21 text (`…test-plan.md:23`: "a firmware reinstall wires every concept header") and L8's expectation (`:108`: "the same removal is `removed`") are what L8 disproved. So is `test/helpers/headerElementGraph.js:24`'s "as a reinstall's pass 1d½ leaves it" for another author's header. HA21's assertions still hold. These are the Tester's to correct when blocking 1's test goes in.
6. **`theNode` takes the first hit.** `changedElsewhere` returns its first hit, and the concept-header row comes first. So a node that is both a header and, by concept or label, another kind would be let through. No graph operation makes one: add refuses the concept-header and core-node concepts. No change asked.
7. **move-element's words for a header** (`move-element.js:94`, through `CHANGED_ELSEWHERE`'s operation) still say update-concept looks after it, which is no longer true of its memberships. Amendment 1 item 2 kept it on purpose. Worth carrying into the move-element-for-a-header follow-up.
8. **L9's count can't see a re-signed replaceable letter.** A kind 39998 or 39999 letter replaces its predecessor, so the count stays the same; L2's re-signed firmware header shows it. "Nothing signed" rests on the harness spy (HA1b, HA19, HA21), which is the stronger evidence.
9. **`bb35c8697` changes source.** Billed as the live-run record, it also changes `node-has-a-concept.js`, `remove-from-concept.js` and the catalog. It touches no test file. Noted only.

### Harness friction
1. The scratch stack can't run this story's live checks on this Mac's stale image. Already filed by the Implementer as `ledger/2026-12-01-scratch-stack-fails-on-stale-image.md`.
2. The test plan's "How to run" (`…test-plan.md:87`) sets no `TAPESTRY_LMDB_PATH`. A probe that loads `src/` in its own process, as the Tester's did over `graphFake.readerOver`, opens the default store, `~/.tapestry/lmdb` (`src/lib/tapestry-store.js:27–28`). That is how that directory appeared at 11:59. A `meta` row is the session's call.

## Verdict
**CHANGES_REQUESTED**

The code follows ADR 0049 and both amendments decision by decision. The gate's failures are staging's own, and the new suite was red before the implementation. Two things stand in the way:
- a header added to, then taken out of, any concept keyed `conceptHeader` loses its own `conceptHeader` section (blocking 1);
- AC6's scratch-stack agent run and restore record are missing, with no owner decision letting them go (blocking 2).

## The story's status (same commit)
- [ ] Not applicable: CHANGES_REQUESTED. The story's status and its link to this review are the session's.

## Round 2

**Date:** 2026-12-01
**Diff:** `git diff de9650fb6..HEAD`, at `3071cdca5`. Round 1's review commit is `de9650fb6`. The range holds four commits, all docs and ledger:
- `c84d9bf94`: this file's close-out heading renamed, so harness-lint L1 reads the round-1 verdict right;
- `ca78b6bc9`: ledger row `2026-10-07-on-pass-heading-reads-as-verdict`, seen again;
- `965da9103`: the story's `## Deviations`, and ADR 0049 Amendment 2's record of the owner's decision on blocking 2;
- `3071cdca5`: the owner's decision on blocking 1, Decision 8's accepted text restored, and the ledger row named.

**The gate.** `git diff --name-only bb35c8697 HEAD -- src test` is empty: nothing under `src/` or `test/` has changed since the commit round 1's gate ran on (`20261201T214015Z-91240-8d06`, at `bb35c869`). That gate's account stands, and the full gate wasn't run again. harness-lint was run again after this section was written, since the story, the ADR, the ledger and this file changed (see below).

### Round 1's findings, against the records

- Blocking 2, AC6's two gaps: accepted by the owner as deviations.
  - The story's `## Deviations` (story `:76–80`) says L1 ran through loopback calls, its external-CLI path HA17's, stack-free, and that L5 wasn't run, its re-run Loom A10.22.c.
  - Amendment 2's paragraph "The owner's decision on the record" (ADR `:152`) says the same, and names the follow-ups A10.22.b (an imported header never wired into the concept-header concept) and A10.22.c (L5's re-run).
  - The ADR's status line (`:3`) now reads "with Amendments 1 and 2".
  - That is what the session reports the owner decided. Resolved.
- Blocking 1, the `conceptHeader`-key collision: shipped by the owner as a known gap, its fix Loom A10.22.d.
  - The story's Deviations (`:81`) and Amendment 2's last paragraph (ADR `:154`) describe it as round 1's probe found it. An add merges the given fields into the header's own `conceptHeader` section; a removal deletes that section. AC3 and AC4 don't hold for such a concept.
  - Both name the fix: refuse such a concept when the node is a header, on add and removal.
  - Resolved by the owner's decision. The code is unchanged, so the gap is in what ships.
- Non-blocking 1, taken. Decision 8 (`:78`) and the Consequences' follow-ups (`:86`) again read their text as PR #233 accepted it (compared with `git show 014638fcb`), each with a pointer to Amendment 2 item 2 for the filing under A10.22. The Loom ids are named, in Amendment 2's new paragraph and in the story's Deviations (`:82`).
- Non-blocking 2, taken. `:134` names ledger row `2026-12-01-scratch-stack-fails-on-stale-image`.
- Non-blocking 3, taken. The story's Deviations (`:83–86`) log `isHeader`, `MADE_ELSEWHERE_MEMBER` and the corrected way-on wording.
- Non-blocking 4 and 5 (the stale comments and `when` texts, the test plan's HA21 and L8 text, the seed's comment) are left for later, by the session's choice. Round 1 asked no change for 6 to 9.

### What this review couldn't check

- The owner's two decisions were made in chat. This review checked that the records say what the session reports, not the chat itself. The owner's merge of the pull request is where they stand on the record.
- Loom A10.22.b, A10.22.c and A10.22.d: this review had no Loom access, so it didn't confirm they exist.

### One new note, no change asked

The gap's warning reaches only the ADR and the story. Amendment 2 says "Until then, don't add a header to, or take one out of, a concept keyed `conceptHeader`". An agent reads the operations' declarations and `/docs`, and those say nothing of it. Until A10.22.d lands, the operations themselves can still damage a header's own definition through such a concept. Whether A10.22.d goes first in the queue, or the declarations carry a caution until then, is the owner's call.

### harness-lint

`bash scripts/harness-lint.sh`, run after this section was written, reports one violation, L1 on story 49: this review now reads as final-passing while the story's status is still Approved. It clears when the session sets the story's Status to Done in the commit that records this round, as workflow 5 asks. Nothing else is reported, L14 included, for the story's, the ADR's or the ledger row's new text.

### The story's status

Not flipped here: the story's `**Status:**` and its link to this review are the session's.

## Round 2 verdict
**PASS**

Nothing under `src/` or `test/` changed, so round 1's code findings and gate account stand. Both blockers are now settled by the owner's decisions, which the story's Deviations and ADR 0049 Amendment 2 record accurately:
- AC6's two live-check gaps are accepted deviations, their follow-ups filed;
- the `conceptHeader`-key collision ships as a known gap, its fix filed as A10.22.d.

With the story as the owner has now bounded it, the diff matches the story, the ADR and the test plan. The remaining notes are non-blocking.
