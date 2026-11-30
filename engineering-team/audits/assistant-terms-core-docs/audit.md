# Build Audit: Tapestry's core docs use the assistant terms

**Book:** `engineering-team/audits/assistant-terms-core-docs/book.md`
**Date:** 2026-11-30
**Branch / commit range:** `ceeefbc0b..8131c1839` (branch `G5.8.b-assistant-terms-core-docs`, five commits), merged
into `staging` by TapestryProtocol/tapestry#225 as `5f9fa1b30`
**Provenance:** Acceptance-frame *(written at the close from anchors that predate the work: Loom G5.8.b's "done when"
and the story's owner-approved AC-1 to AC-8; book §Intent anchor)*
**Confidence:** high

> The Build Audit is the **as-built record**: what the docs say now, factual and source-linked. It does not propose
> changes; the seed does.

## 1. What shipped

A docs-only change. No code, firmware, schema or wire format changed, and no firmware reinstall is needed.

- **The instance's own key has one name in tapestry's core docs: the Second Brain Assistant (SBA).** A Tapestry
  Assistant always says whose it is, and kind-30382 Trust Assertions are written out, so "TA" no longer appears as a
  word in living text in the nine files in scope. — `stories/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md`
- **BIBLE §21's glossary points to the definitions** in NosFabrica/protocols' CONCEPTS.md "Cross-cutting vocabulary"
  (from NosFabrica/protocols#19, merged 2026-11-30 as `4b4671a`) and keeps tapestry's facts: where each key is kept
  and who makes it. A reader who meets "SBA" or the retired "TA" in an older record finds both in §21. — same story,
  AC-1
- **BIBLE §14 says which assistant each SecureKeyStorage slot holds**, and which code names hold the SBA's key or
  pubkey. It also says which `TA_PUBKEY` literals do *not*: under ADR 0015's named exception, two UI constants and
  event-tags' canonical authority hold a legacy key. — AC-3, review round 1 finding 1
- **Two docs stopped saying the SBA's private key is in `brainstorm.conf`.** docs/ARCHITECTURE and docs/CONFIGURATION
  now say what BIBLE §14 says: SecureKeyStorage holds it, and the conf holds only the pubkey. — AC-6, owner's
  planning-gate decision 2
- **It is live on `staging`.** Deploy run
  [46338147226](https://github.com/TapestryProtocol/tapestry/actions/runs/46338147226) for `5f9fa1b30` succeeded in
  2 m 19 s after a SAFE pre-merge check, and smoke tiers 1–3 and 5 were clean. Staging's BIBLE uses "SBA" 59 times;
  "TA" survives as a word only in its Last updated line and in §21's note on what older records say.
- **It is on `main` too.** The staging→main promotion TapestryProtocol/tapestry#226 ("the owner's own Tapestry
  Assistant, apart from the SBA") merged at 2026-11-30 05:10 UTC with #225 inside it, and production deploy run
  [46357774292](https://github.com/TapestryProtocol/tapestry/actions/runs/46357774292) for `3663882c8` succeeded.
  That promotion was another session's; this close did not smoke-test production.
- **Loom:** G5.8.b is done, recorded with its spec, branch, PR (#225) and deviations evidence. Loom marks it
  "verified, weakly" because the owner's bot merged #225 with no teammate's approval (§6).

## 2. Epics & stories rolled up

### Epic: `assistant-terms` *(remains Active; stories 2 and 4 are outside this book)*

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 bring-tapestrys-core-docs-in-line-with-the-assistant-terms | The terms in the BIBLE, CLAUDE.md, AGENTS.md, OPERATIONS.md and five `docs/` reference docs | Done | `reviews/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md` (round 1 CHANGES_REQUESTED, round 2 PASS) |

The rest of the epic, numbered as the ADR's Implementation notes number it:
- **Story 2,** the protocol drafts (Loom G5.8.c): proposed, not written here.
- **Story 3,** CONCEPTS.md's definitions (Loom G5.8.a): shipped in NosFabrica/protocols#19, outside this repo.
- **Story 4,** the words people read, plus `docs/GRAPH_RULES.md` (Loom G5.8.d): proposed and unowned, created
  2026-11-30 from memos 140 and 145 on G5.8.

**Epic housekeeping at close (workflow step 9):** the epic is not Done, so it stays Active and its folders stay outside
`done/`. `harness-lint` L2 would read the Closed book as a dangling epic; the epic is waived
(`scripts/harness-lint-waivers.txt`, citing OPEN.md row 322), as `developers-pages` is. The waiver prints
STALE-WAIVER once the epic is Done, which is the signal to remove it. The epic file now names story 4's Loom id
(G5.8.d) and this book.

## 3. As-built inventory

Derived from `git diff --stat ceeefbc0b..8131c1839`: 15 files, 450 insertions, 89 deletions.

- **User-facing:** none. No screen, endpoint, command or label changed. Labels the docs quote keep the UI's words
  (the New DList form's "Tapestry Assistant" option, docs/ARCHITECTURE); the UI's words are story 4.
- **Living docs (9):** BIBLE.md (104 lines changed: §§14, 16, 21, 22, 28, 31 and the rest), CLAUDE.md (20, still
  190 lines), AGENTS.md (14, still 102 lines), OPERATIONS.md (4: one sentence and its Last updated line),
  docs/ARCHITECTURE.md (8), docs/CONFIGURATION.md (2), docs/GRAPH_OPERATIONS_CATALOG.md (4),
  docs/INTEGRATION_GUIDE_event-tagging-for-external-clients.md (16), docs/NORMALIZATION_TOOLING.md (8).
- **Harness definition (1):** `engineering-team/CHANGELOG.md`, one row (lint L10, for CLAUDE.md and AGENTS.md).
- **Records (5):** the epic file and story (new), the review, and ledger rows
  `2026-11-29-claude-md-key-helper-lines-stale` and `2026-11-29-tagging-guide-shows-one-z`.
- **Domain:** no concept, handle, schema or firmware element touched. `<SBA>` replaces `<TA>` only as a prose
  placeholder in handles (`39998:<SBA>:<slug>`). `node src/firmware/graph-rules.js --check` reports all 12 graph-rule
  elements current.
- **Data & contracts:** none. Every identifier, route, parameter, key file and conf key is unchanged:
  `getOwnerAssistantPubkey`, `getOwnerAssistantKeys`, `TA_PUBKEY`, `taPubkey`, `/api/assistant/pubkey`,
  `signAs: "assistant"`, `tapestry-assistant`, `BRAINSTORM_RELAY_PUBKEY` and ADR 0015's `LEGACY_*` constants.

## 4. Deviations from intent

Harvested from the story's "Settled by the owner at implementation" and Open questions, the two review rounds, and
the session record; reconciled against the diff.

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Frame bullet 6 / AC-6: six `docs/` reference docs follow, GRAPH_RULES among them | Five follow; `docs/GRAPH_RULES.md` keeps `<TA>` | constraint-discovered | The file is firmware source: `node src/firmware/graph-rules.js` builds the graph-rule elements from it, and `test/graph-rules-builder.test.js` (GB10) pins its preamble's `39998:<TA>:graph-rule`. Editing it failed 5 suites at the implementation gate. The owner chose to move it to story 4, a build story whose test phase can rebuild the elements (story § "Settled by the owner at implementation") | None for users. A reader of GRAPH_RULES still meets `<TA>` meaning the SBA | §6 #1 (Loom G5.8.d) |
| 2 | AC-1: two §21 entries, "Assistant" and "Tapestry Assistant (TA)" (ADR decision 2) | A third entry, "Second Brain Assistant (SBA)" | added-beyond-scope | The SBA's facts were the old TA entry's facts, and a reader who meets "SBA" should find it in the glossary. Owner's planning-gate decision 1 | Readers find SBA in the glossary | — |
| 3 | Rename only | docs/ARCHITECTURE and docs/CONFIGURATION also correct where the SBA's private key is kept | intentional-change | The sentences being renamed said `brainstorm.conf` holds the private key, untrue since it moved to SecureKeyStorage (BIBLE §14); renaming a false sentence would carry the error forward. Owner's planning-gate decision 2; review "Claims adherence" checked it against `setup/create_nostr_identity.sh:125–140` | Corrects a wrong fact about key custody | — |
| 4 | AC-3: "the code keeps its 'owner assistant' and `TA` names" | §14 names which code names hold the SBA, and that ADR 0015 binds some `TA_PUBKEY` literals to a legacy key instead | interpretation | Round 1's blocking finding 1: "all mean it" was false as a universal, and a reader who trusted it would "fix" the ADR 0015 literals, which orphans historical tag events | Protects the named exception from a well-meant fix | — |
| 5 | AC-5 and ADR decision 1: "Second Brain Assistant (SBA)" at each doc's first use | Met in round 2 | — | Round 1's blocking finding 2 found the rule missed in AGENTS.md, OPERATIONS.md and docs/NORMALIZATION_TOOLING.md; round 2's per-file table shows each first use spelled out. `<SBA>` in GRAPH_OPERATIONS_CATALOG's handles is a placeholder swap (ADR decision 1) | — | — |
| 6 | Story Open question 3: build now, hold the merge until G5.8.a lands | Merge held; #225 merged after NosFabrica/protocols#19 (`4b4671a`) | — | The §21 lines were re-checked against `main`'s CONCEPTS.md after #19 merged and needed no change | — | — |

**Undocumented work:** none. Every file in the diff traces to the story, its ACs, the owner's gate decisions or a
review finding. The two ledger rows answer review round 1's non-blocking note 3 and its harness-friction item.

## 5. Quality state at close

- **Test gate at close** (after the book flip, the waiver and the ledger rows, on this close's tree): see the run
  recorded below. The book's own run, the Reviewer's on `c9a1253d3` (the last commit that changed a doc;
  `8131c1839` after it adds only the review and the story's Done), was `20261130T002639Z-96426-5af0` — FAIL, exit 1,
  8981 passed, 55 failed, 659 skipped, 484/484 suites — the same 9 suites and counts as the base `ceeefbc0b`
  (`router-stream-limit-on-connect` and 8 `operations/export/*` suites, which a clean worktree fails on this
  machine). No regression.
  - **Close run:** `20261130T051924Z-33211-5afc [book-close-assistant-terms-core-docs] started
    2026-11-30T05:19:24.250Z on e932a125+dirty — FAIL, exit 1, 8981 passed, 55 failed, 659 skipped, 484/484 suites`,
    the same 9 suites. No regression. The tree was this close's uncommitted changes on `origin/staging`. The only
    edits made after the run started were wording in this audit, the book and the epic file (the #226 facts), and
    harness-lint was re-run clean after them.
- **harness-lint at close:** `harness-lint: clean (0 violations)`, with the new line
  `WAIVED L2 engineering-team/epics/assistant-terms.md (OPEN.md row 322 — …)` (§2).
- **Known open issues:** the two ledger rows this book opened (§6 #4, #5) and the two the close opens (§6 #6, #7).
- **Debt logged:** none. ADR assistant-terms/0001 records no new debt for story 1.

## 6. Carry-forward register

- [ ] **1. `docs/GRAPH_RULES.md` still says `<TA>`.** Its rename rebuilds `relationship-type-allowed.json` and
      `field-mark-allowed.json` and updates GB10. In Loom G5.8.d. (§4 #1)
- [ ] **2. The words people read** (UI text, API errors, OpenAPI descriptions, setup's log lines) still say "TA" or
      "Tapestry Assistant" for the SBA, including the SBA tab's refusal and `assistantKeys.js`'s header comment. Loom
      G5.8.d (memos 140, 145 on G5.8).
- [ ] **3. The protocol drafts,** `protocols/README.md` and the worksheet. Loom G5.8.c (epic story 2).
- [ ] **4. CLAUDE.md's "never hardcode" section cites stale line ranges** for the helpers it names. Ledger
      `2026-11-29-claude-md-key-helper-lines-stale` (meta).
- [ ] **5. The event-tagging integration guide shows one `z` tag** where the SDK writes one per namespace. Ledger
      `2026-11-29-tagging-guide-shows-one-z` (docs).
- [ ] **6. The BIBLE says "Trust Assertions"** where NosFabrica/protocols (CONCEPTS.md, `specs/trusted-assertions.md`)
      and the UI say "Trusted Assertion(s)". Review round 1 non-blocking 6. Ledger `2026-11-30-bible-says-trust-assertions` (docs).
- [ ] **7. BIBLE §14 opens "Every owner, admin, and customer has an assistant"**, though an admin's is made only on
      request. Review round 1 non-blocking 4. Ledger `2026-11-30-bible-says-every-admin-has-assistant` (docs).
- [ ] **8. The owner's own Tapestry Assistant in the docs** — §31's Scope, §14's owner lines and §28's `ownerSuffix`
      line were renamed only, for owner-assistant #6 (Loom G5.9.g) to rewrite; its branch can rebase onto staging's
      words now. (AC-8)
- [ ] **9. Open PRs TapestryProtocol/tapestry#8 and #10** edit some of the same lines (CLAUDE.md:177, OPERATIONS.md's
      Last updated line, AGENTS.md:31 and :91). #225 merged first, so each resolves by taking its own sentence and
      renaming its TA (#225's description).
- [ ] **10. A teammate's review of G5.8.b on Loom**, or an approval of #225, turns "verified, weakly" into verified.
- [x] **11. Promotion to `main`.** Done by promotion #226 (2026-11-30), with the owner-assistant book's work. Only
      this close's own commit is left for the next promotion.

**Earlier audits' §6 items resolved by this book:** none. A search of every audit's unticked items for the assistant
terms found product questions that use "TA" (duty-menus-and-self-maps, assistant-profile, tl-treasure-map and
others) but none that this rename answers.

## 7. Process findings (harness)

`scripts/harness-stats.sh` at retro time: 12 books open and 98 closed before this close; 366 reviews decided, 123 with
a CHANGES_REQUESTED round in their history, this story among them; `assistant-terms` has 7 phase commits by the
script's heuristic; story to review in 0 days.

| Finding | Source | Terminal state |
|---|---|---|
| **No book was opened at intake, so completion detection judged the epic instead of the ask.** The work entered at `/plan-feature` from another session's brief; Phase 0's eager anchor never ran. Round 2's On-PASS check found no book and judged the epic incomplete, so no close was offered; the owner asked for it. Human-gated flow only: a Direction-mode book can't run without an armed `book.md` | review round 2 § On PASS; this close | OPEN.md row 29 (instance note added 2026-11-30) |
| **L2 can't model a closed book whose epic continues** — the second live instance after `developers-pages` | this close, workflow step 9 | OPEN.md row 322 (instance note added 2026-11-30; second waiver) |
| **CLAUDE.md's "never hardcode" section points at stale line ranges** | review round 1 § Harness friction | Ledger `2026-11-29-claude-md-key-helper-lines-stale` (meta) |
| **A docs-mode story edited a file that is a build input** (`docs/GRAPH_RULES.md` builds firmware) without the plan knowing | implementation gate (5 suites failed) | Declined: the docs-mode regression gate caught it before review, as it is meant to, at the cost of one revert. The file-level fix, saying at its top that firmware builds from it, belongs with Loom G5.8.d, which edits the file next (§6 #1) |
| **The Implementer missed ADR decision 1's first-use rule in three files** | review round 1 blocking finding 2 | Declined: the Reviewer derived the check from the ADR and caught it in one round. One instance; the story's "Checks for the Reviewer" could have listed it, but adding a per-rule checklist step is not worth a harness change on one miss |
| **A new sentence overclaimed about identifiers** ("all mean it") | review round 1 blocking finding 1 | Declined: docs-mode review re-derives claims from the code, and did; working as designed |
| **The coordinator's quoted gate record ran on a dirty tree** | review round 2 non-blocking 4 | Declined: the Reviewer re-ran the gate on the committed tree, which the rules already require, and the review rests on that run |
| **Loom refused the claim while #225 was open but unlinked, and flagged a PR body that named a dependency's task id** | session record | Declined: Loom's own procedure, outside this repo's harness. Recorded in the session's hand-over note |
