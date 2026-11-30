# Review: Story 1 — Bring tapestry's core docs in line with the assistant terms

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-11-29
**Diff:** `git diff ceeefbc0b..HEAD` (commits `f1ae7fc9f` story + epic, `59f1b97bb` implementation), branch `G5.8.b-assistant-terms-core-docs`
**Mode:** docs mode (protocol-spec-workflow "Docs-mode rules"). There is no test plan. This review audits accuracy, cross-references and ADR conformance, and `npm test` is run as a regression check.
**Inputs:** story `stories/assistant-terms/1-…` (AC-1 to AC-8, "Checks for the Reviewer"); ADR `decisions/assistant-terms/0001-…` (decisions 1–4, Implementation notes story 1); epic `epics/assistant-terms.md`.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`. `npm run gate:status -- --label reviewer-assistant-terms-1`:
  `20261130T000702Z-63254-2b90 [reviewer-assistant-terms-1] started 2026-11-30T00:07:02.360Z on 59f1b97b — FAIL, exit 1, 8981 passed, 55 failed, 659 skipped, 484/484 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`.
  This is the base `ceeefbc0b`'s baseline exactly: the same 9 environmental suites and the same counts. **No regression.**
- [x] `bash scripts/harness-lint.sh`: `harness-lint: clean (0 violations)`. L9 (OPERATIONS.md Last updated moved to 2026-11-29) and L10 (CHANGELOG row for CLAUDE.md/AGENTS.md) are both satisfied.
- [x] `node src/firmware/graph-rules.js --check`: "the 12 items in firmware/active/concepts/graph-rule/elements are current." `git diff --stat ceeefbc0b..HEAD -- docs/GRAPH_RULES.md firmware src ui test setup` is empty.
- [x] Line budgets (`scripts/harness-budgets.txt`): CLAUDE.md 190/190 and AGENTS.md 102/102, both unchanged from the base.
- [ ] `npm run test:playwright`: not applicable, since no UI code changed.
- [ ] _Lint not configured — skipped._ _Typecheck not configured — skipped._ _Build not configured — skipped._
- [x] Cross-references. `https://github.com/NosFabrica/protocols/blob/main/CONCEPTS.md#cross-cutting-vocabulary` resolves: `## Cross-cutting vocabulary` is a heading on `main`. The §14, §21 and §31 back-references exist. ADR `assistant-terms/0001` resolves. The story's and epic's relative links (`../owner-assistant/`, `../../decisions/assistant-terms/0001-…`) resolve. Three headings changed (AGENTS.md §1, CLAUDE.md's per-deployment section, docs/ARCHITECTURE "Second Brain Assistant (SBA)"), and no living file links to their old anchors. No BIBLE heading changed, so the ToC is unaffected.

## Spec adherence (acceptance criteria)

| AC | Verdict | Evidence |
|---|---|---|
| AC-1 §21 | Met | BIBLE.md:1759 adds the SBA entry: startup-made, `tapestry-assistant`, pubkey in `brainstorm.conf`, "me" (§31), code keeps names, records call it the TA. BIBLE.md:1761 "Assistant" and BIBLE.md:1763 "Tapestry Assistant" each fit on one line and point to CONCEPTS.md. The TA entry gives the hex-pubkey slot, a customer's made at sign-up and an admin's on request. BIBLE.md:1765 drops "(TAs)". |
| AC-2 §31 | Met | BIBLE.md:2080, 2086 and 2090 give `authors:[SBA]`, "the SBA is Jarvis", and the customer row "each customer's Tapestry Assistant" (2088). The correspondent, custodian, external-layer, absorption and ruling paragraphs read as before, with the noun swapped. |
| AC-3 §14 | Met, with blocking finding 1 | BIBLE.md:1243 makes `BRAINSTORM_RELAY_PUBKEY` the SBA's. Lines 1260–1264 cover the slots, 1267–1270 the lookups and the names note, 1279–1281 the UI pubkey paragraph, and 1288 the kind-10040 paragraph, which speaks of "their Tapestry Assistant". The names note at 1270 overclaims (finding 1). |
| AC-4 rest of BIBLE | Met | Every remaining hit is sorted: `<TA>` becomes `<SBA>` (351, 422, 1779), instance-key uses become SBA (530, 639, 690, 696, 1633, 1745, 1777–1816), and Trust Assertions are written out (742, 1064–1079, 1589). §16's list is at 1575 and 1589. The Last updated line has a new first entry, and its "prior:" entries are untouched. |
| AC-5 CLAUDE.md / AGENTS.md | Partly met (blocking finding 2) | CLAUDE.md:175 has the exact heading. CLAUDE.md:9 spells the term out at first use. CLAUDE.md:181 lists the kept names. The ADR 0015 paragraph (CLAUDE.md:190) keeps `LEGACY_*` and its meaning. Neither file gained a line. AGENTS.md §1 keeps `/api/assistant/pubkey`. **But AGENTS.md's first use (the §1 heading, AGENTS.md:7) is a bare "SBA"; it is spelled out at AGENTS.md:25.** |
| AC-6 OPERATIONS + docs | Partly met (blocking finding 2) | docs/ARCHITECTURE.md:140 and docs/CONFIGURATION.md:275 now say the private key is in SecureKeyStorage and the conf holds the pubkey, which matches `setup/create_nostr_identity.sh:125` (stores `tapestry-assistant`) and `:135–140` (pubkey only to conf, privkey lines deleted). The quoted New DList label "Tapestry Assistant" is kept (ARCHITECTURE:144; `ui/src/pages/lists/NewDList.jsx:268`). GRAPH_RULES is untouched by the owner's decision. **OPERATIONS.md:570 and docs/NORMALIZATION_TOOLING.md:63 use a bare "SBA" that is never spelled out in either doc** (ADR decision 1). |
| AC-7 what stays | Met | All listed identifiers, routes, the parameter, the key file, the conf key and `LEGACY_*` are unchanged. No record file edited, apart from the story and epic this diff creates. The quotes "My Tapestry Assistant" and "Nous' Tapestry Assistant" are kept (BIBLE.md:588, 1275). No code, firmware or wire change. |
| AC-8 owner | Met | No added line describes the owner's own Tapestry Assistant (searched every `+` line for owner's-own-assistant phrasing). §14's "(the Owner's is the TA)" on publish-profile is dropped (BIBLE.md:1273), which is correct: `publish-profile` now uses `getOwnAssistantKeys` (`src/api/assistant/index.js:181`). "Owner's assistant = the TA" becomes "The instance's own assistant = the SBA" (1260). The reserved passages (§31 Scope at 2111, §28 `ownerSuffix` at 1966, §14's owner routing at 1267) are renamed only. |

**Story's "Checks for the Reviewer":**
- Search for "TA"/"TAs" as a word across the nine edited files. It finds only BIBLE.md:8 (the new entry's mention of the retired word, plus the "prior:" entries), BIBLE.md:1759 (§21's note on what records say) and CLAUDE.md:175 ("formerly the TA pubkey"). docs/GRAPH_RULES.md is held, as recorded. The kept identifiers (`TA_PUBKEY`, `taPubkey`, `LEGACY_TA_PUBKEY`) don't match as words. **Holds.**
- harness-lint: clean. **Holds.**
- Gate vs base: identical failing set. **Holds.**

## Claims adherence (docs mode)

| Claim (where) | Verified against | Result |
|---|---|---|
| The SBA is made at first startup and kept as `tapestry-assistant`, with its pubkey `BRAINSTORM_RELAY_PUBKEY` in conf (BIBLE 1243, 1260, 1759; ARCHITECTURE 140; CONFIGURATION 275; AGENTS 31) | `setup/create_nostr_identity.sh:9–10, 36–39, 125–140` | True |
| `getAssistantKeys`: owner → `tapestry-assistant` (the SBA), anyone else → their own key (BIBLE 1267) | `src/utils/assistantKeys.js:29–35` | True |
| `getOwnerAssistantKeys` always returns the SBA's key, and `getOwnerAssistantPubkey` the SBA's pubkey (BIBLE 1268–1269) | `assistantKeys.js:221–228, 238–271` | True |
| A slot named by a person's hex pubkey holds that person's Tapestry Assistant (BIBLE 1262; §21 1763) | `assistantKeys.js:81–83, 130–133` (the owner's own key sits in the owner's hex slot); `customerRelayKeys` | True |
| `TA_PUBKEY` and `taPubkey` "all mean it" (BIBLE 1270) | `ui/src/hooks/useProfileTags.js:10`, `ui/src/utils/publishProfileTag.js:23` (`const TA_PUBKEY = '82b75e47…'`, the ADR 0015 literal); `src/lib/event-tagging/filters.js:43` with `src/api/event-tags/index.js:39, 111, 213` (`taPubkey` takes `CANONICAL_AUTHORITY`) | **False as a universal.** Blocking finding 1 |
| The generic signer signs only as the SBA, for the owner or a local call (BIBLE 1275) | `src/api/strfry/commands/publishEvent.js:33–36, 56–67` (`getOwnerAssistantKeys`) | True |
| `GET /api/assistant/pubkey` returns the SBA's pubkey (BIBLE 1280, 1759; AGENTS §1) | `src/api/assistant/index.js:467–478` (`getOwnerAssistantPubkey`) | True |
| `useConfig().taPubkey` is the SBA's pubkey (BIBLE 1281–1282; CLAUDE 184) | `ui/src/context/ConfigContext.jsx` ("never the SBA (taPubkey)" comment for the owner's own key) | True |
| `firmware.conceptUuid` builds from the SBA pubkey (BIBLE 425) | `src/api/normalize/firmware.js:197–225` | True |
| The brain-write hook takes letters authored by the SBA or the owner (BIBLE 1633) | `src/api/strfry/tapestryBrainWrite.js:36–58` | True |
| SBA-signed trusted lists and community-reference re-signs (BIBLE 1779; INTEGRATION_GUIDE 233–235) | `src/api/trustedList/index.js:45–46`; `src/api/normalize/helpers.js:28–31` (`loadTAKey` → `getOwnerAssistantKeys`) | True |
| The New DList "Tapestry Assistant" option signs with the SBA (ARCHITECTURE 144) | `ui/src/pages/lists/NewDList.jsx:98, 268` (`signAs: 'assistant'`) → generic signer | True |
| "the curating instance's SBA" is the authorship gate (BIBLE 1816) | `src/api/concept/pullClassThread.js:113, 226` (`curatorPk` from the reference's header a-tag) | Accurate, and less ambiguous than the old "the TA" |
| §21 agrees with CONCEPTS.md's definitions | `gh pr diff 19 -R NosFabrica/protocols` (Assistant, Tapestry/Brainstorm Assistant, SBA, retired-words note on "TA") | Consistent |

## ADR adherence

- [x] Files changed match Implementation notes story 1 (BIBLE, CLAUDE, AGENTS, OPERATIONS, and the `docs/` list minus GRAPH_RULES, which the owner moved to story 4 and the story, epic and CHANGELOG record).
- [x] Decision 2: §21 points to CONCEPTS.md and keeps tapestry's facts, §14 says which slot holds which assistant, §31 names the SBA.
- [x] Decisions 3 and 4: no identifier renamed, and no record edited.
- [ ] **Decision 1's first-use rule** ("Second Brain Assistant (SBA)" at a doc's first use) is missed in AGENTS.md, OPERATIONS.md and docs/NORMALIZATION_TOOLING.md. Blocking finding 2.
- [x] No new dependencies or tooling.
- [x] Overlap with open PRs #8 and #10 is held to word swaps. PR #8 rewrites CLAUDE.md:177 and OPERATIONS.md's Last updated line, and this diff swaps only the opening noun of the first and the date of the second. PR #10 edits AGENTS.md:31 and :91, and this diff swaps only "TA" for "SBA" on those lines.

## Concept-graph integrity
- [x] Handles stay in `kind:pubkey:slug` form; `<SBA>` is a prose placeholder for the pubkey segment.
- [x] No concept definition changed, and no firmware reinstall is needed. The graph-rules check is current, and GRAPH_RULES.md is untouched.
- [x] No code, so `/summaries` orientation doesn't apply.

## Things tests can't catch
- [x] No secrets: no 64-hex, nsec or privkey literal in any added line.
- [x] No debug leftovers or TODOs in added lines.
- [x] Scope: nothing beyond the story. The two private-key corrections are the owner's planning-gate decision 2.

## House rules check
- [x] Concept Graph API authority untouched.
- [x] No new lint/typecheck/build tooling.
- [x] The ADR 0015 named exception and its `LEGACY_*` constants read as before (CLAUDE.md:190). Finding 1 is about a new BIBLE sentence that contradicts that exception's two literal `TA_PUBKEY` constants.

## Findings

### Blocking

1. **BIBLE.md:1270.** "The code keeps its older names for the SBA: `getOwnerAssistantKeys`, `getOwnerAssistantPubkey`, `TA_PUBKEY` and `taPubkey` **all mean it**". This is a new claim, and it is false as a universal.
   - `ui/src/hooks/useProfileTags.js:10` and `ui/src/utils/publishProfileTag.js:23` declare `const TA_PUBKEY = '82b75e47…'`. These are the ADR 0015 literal hardcodes that CLAUDE.md:190 names as the named exception, and they are not the SBA on any deployment but the one that minted that key.
   - `taPubkey` is also the event-tagging SDK's namespace parameter (`src/lib/event-tagging/filters.js:43`), and `src/api/event-tags/index.js:111, 213` passes it `CANONICAL_AUTHORITY`, the same literal (`:39`).
   - Why it matters: a reader who trusts §14 reads those constants as hardcoded SBA pubkeys and "fixes" them to the runtime helper, which is the change ADR 0015 forbids because it orphans historical tag events. It is the same legacy-literal-versus-this-instance's-key confusion that OPEN.md #44 is open about and #223 says cost a session a false alarm.
   - **Asked change:** narrow the sentence so it claims only what holds. `getOwnerAssistantKeys` and `getOwnerAssistantPubkey` return the SBA's key or pubkey; `TA_PUBKEY` (the env var and the constants bound to `getOwnerAssistantPubkey()`) and `useConfig().taPubkey` hold its pubkey; and ADR 0015's named exception binds some `TA_PUBKEY` constants, and the canonical tagging authority, to the legacy z-tag literal instead (point to CLAUDE.md's named exception). The wording is the Implementer's. The next round re-derives it against the files above.

2. **ADR decision 1 / AC-5's first-use rule is missed in three files.** ADR decision 1: "Tapestry's docs write 'Second Brain Assistant (SBA)' at a doc's first use and 'SBA' after it". AC-5 applies it to CLAUDE.md and AGENTS.md by name.
   - **AGENTS.md:7.** The §1 heading "Find the local instance's port and SBA pubkey first" is the file's first use, and the term is spelled out only at :25.
   - **OPERATIONS.md:570.** "mints SBA-signed events" is the file's only use, and it is never spelled out.
   - **docs/NORMALIZATION_TOOLING.md:63.** "the SBA's" is the file's first use, and the term is never spelled out (it is used again at :141, :150 and :227).
   - A reader of OPERATIONS.md or NORMALIZATION_TOOLING.md meets a new, undefined acronym with no pointer to a definition, and this story exists to prevent exactly that.
   - **Asked change:** spell the term out at each first use. These are word swaps on lines already changed, with no new lines; PR #10 doesn't touch AGENTS.md:7. If the heading is spelled out, AGENTS.md:25 can shorten to "SBA" or stay as it is.

### Non-blocking

1. **BIBLE.md:1759 (§21 SBA entry).** "The code keeps older names for it (`TA_PUBKEY`, `taPubkey`, `getOwnerAssistantPubkey`)" is true as worded, since the code does use those names for it, but it carries the same risk as finding 1 for a reader who skims. Optional: add the same ADR 0015 caveat, or point to §14. CLAUDE.md:181 is fine where it is, because the named-exception paragraph at :190 sits in the same section.
2. **docs/GRAPH_OPERATIONS_CATALOG.md:86, 107.** `<SBA>` appears only in handle placeholders and is never spelled out. ADR decision 1 treats `<SBA>` in handles as a placeholder swap, so this is not blocking. Optional: gloss it once.
3. **docs/INTEGRATION_GUIDE_event-tagging-for-external-clients.md:53, 59.** The tag element and the per-tag header are described as carrying one `["z", "39998:<SBA>:…"]`. The SDK emits one concept `z` per namespace in `[canonical, local]` (`src/lib/event-tagging/builders.js:45–51`), and the canonical one is the ADR 0015 literal. The rename keeps the old meaning exactly (`<TA>` meant the local key), so the sentence is no less true than before. The simplification itself predates this story and is out of scope ("other stale facts"), and worth an intake or OPEN row.
4. **BIBLE.md:1258.** "Every owner, admin, and customer has an **assistant**" was untouched by this diff and is not made untrue by the rename. An admin has one only on request (BIBLE.md:1264). This is pre-existing and out of scope.
5. **Story:96 (Open question 3).** "NosFabrica/protocols has no pull request for it yet" was true at the planning gate. NosFabrica/protocols#19 is now open with the definitions. It is a dated planning-gate record, so it needs no edit, but the merge hold should be read against #19's state.
6. **BIBLE "Trust Assertions" vs CONCEPTS.md "Trusted Assertion".** The diff writes out the BIBLE's own glossary term (BIBLE.md:1765), which is internally consistent. Aligning the BIBLE with CONCEPTS.md's "Trusted Assertion" is not this story's job.
7. **Independent check (workflow 5, optional step for docs mode)** was not applied by this Reviewer, since this run doesn't commit. The session may run one before the review commits.

### Harness friction
1. **CLAUDE.md:183–184 cite stale line ranges.** `src/utils/assistantKeys.js:49–82` for `getOwnerAssistantPubkey`, which is now at :238–271, and `ui/src/context/ConfigContext.jsx:14–18`, which now holds an owner-profile comment and not the `taPubkey` fetch. These are pre-existing and outside this diff's changes, and OPEN.md doesn't track them. They point every reader of the "never hardcode" section at the wrong lines. Candidate `meta` row; the session owns OPEN.md edits.

## Verdict
**CHANGES_REQUESTED**

## On PASS (same commit)
- [ ] Story `**Status:**` flipped to `Done` in place. (Not applicable: CHANGES_REQUESTED.)
- [ ] Completion detection. (Not applicable this round.)
