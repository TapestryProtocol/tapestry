# Story 1: Bring tapestry's core docs in line with the assistant terms

**Status:** Done
**Created:** 2026-11-29
**Type:** Doc

## Background

ADR [assistant-terms/0001](../../decisions/assistant-terms/0001-the-instances-own-assistant-is-its-second-brain-assistant.md) (Loom G5.8, accepted in TapestryProtocol/tapestry#216 and #217) names the instance's own assistant the Second Brain Assistant (SBA). It makes "Tapestry Assistant" always someone's, and retires "TA" from living docs in all three of its senses: the instance's key, a person's assistant and a Trusted Assertion. This story is the ADR's Implementation notes story 1, Loom **G5.8.b**.

Tapestry's core docs still call the instance's key "the Tapestry Assistant (TA)". The BIBLE does so in about 45 lines, CLAUDE.md in 10, AGENTS.md in 7, and six reference docs in `docs/` in 21. The BIBLE also uses "TAs" for kind-30382 Trust Assertions.

The owner-assistant book (Loom G5.9.a–e, TapestryProtocol/tapestry#219–#223) has shipped since G5.8.b was written. An owner who asks now gets a Tapestry Assistant of their own, apart from the SBA. So G5.8.b's line "the startup key is both the owner's Tapestry Assistant and the SBA today" no longer always holds. This story renames and says no more about the owner. Describing the owner's own key is the book's docs story, [owner-assistant #6](../owner-assistant/) (Loom G5.9.g), which is written, approved and waiting for this story's words.

Who is affected: anyone who reads tapestry's docs to learn which key does what, people and Claudes alike. Nothing changes for anyone using an instance.

## User-facing description

As someone reading tapestry's docs, I want them to call the instance's own assistant the Second Brain Assistant (SBA), to say whose each Tapestry Assistant is, and to write Trust Assertions out, so that one word names one thing and I can still read older records through the glossary.

## Acceptance criteria

Each is checked by reading the doc it names, against the ADR's decisions 1 to 4.

- [ ] **AC-1: BIBLE §21's glossary points to CONCEPTS.md and keeps tapestry's facts.**
  - The "Assistant" and "Tapestry Assistant (TA)" entries are one line each. Each points to NosFabrica/protocols' CONCEPTS.md "Cross-cutting vocabulary" for the definition and adds tapestry's facts: where each key is kept and who makes it.
  - "Tapestry Assistant (TA)" becomes "Tapestry Assistant", a person's assistant: kept in SecureKeyStorage under that person's hex pubkey, a customer's made at sign-up and an admin's on request.
  - A new one-line "Second Brain Assistant (SBA)" entry points the same way and adds its facts:
    - it is made at first container startup;
    - it is kept in SecureKeyStorage as `tapestry-assistant`, with its pubkey in `brainstorm.conf`;
    - it is the instance's "me" (§31);
    - the code keeps its old names for it;
    - records before ADR assistant-terms/0001 call it the Tapestry Assistant (TA).
  - "Trust Assertions (TAs)" drops "(TAs)".
- [ ] **AC-2: BIBLE §31 names the SBA and keeps its doctrine.**
  - Its opening sentence, keys table and text say SBA where they said TA: the first-person rule answers `authors:[SBA]`, and the SBA, not the owner, is Jarvis.
  - Every rule reads as before: the owner as a correspondent, identity attaching to the instance and not its key custodian, the external layer, absorption and the ruling.
  - The keys table's customer row says those keys are each customer's Tapestry Assistant.
- [ ] **AC-3: BIBLE §14 says which assistant each key slot holds.**
  - `brainstorm.conf`'s `BRAINSTORM_RELAY_PUBKEY` is the SBA's public key.
  - Under Assistant Keys, the `tapestry-assistant` slot holds the SBA, and a slot named by a person's hex pubkey holds that person's Tapestry Assistant (a customer's, an admin's).
  - The lookups that return the SBA say so, with the note that the code keeps its "owner assistant" and `TA` names (decision 3).
  - The React UI's pubkey paragraph names the SBA's pubkey and keeps `/api/assistant/pubkey` and `useConfig().taPubkey`.
  - The kind-10040 designation paragraph speaks of a person's Tapestry Assistant, not "the TA".
- [ ] **AC-4: The rest of the BIBLE follows.**
  - Every other use of TA is sorted into one of three:
    - the instance's key becomes the SBA, and `<TA>` in a handle becomes `<SBA>`;
    - a person's assistant names whose it is;
    - a Trust Assertion is written out.
  - §16's feature list follows, since it describes what is built.
  - The **Last updated** line gets a new first entry for this change. Its "prior:" entries are a log of earlier edits and keep their words.
- [ ] **AC-5: CLAUDE.md and AGENTS.md follow, at their line budgets.**
  - CLAUDE.md's heading reads exactly "Per-deployment SBA pubkey (formerly the TA pubkey) — NEVER hardcode".
  - Every use of TA in either file follows, the first use in each spelled out as "Second Brain Assistant (SBA)".
  - AGENTS.md §1 calls the pubkey the SBA's and keeps the `/api/assistant/pubkey` route.
  - CLAUDE.md says the code keeps its `TA_PUBKEY`, `taPubkey` and `getOwnerAssistantPubkey` names.
  - The ADR 0015 named exception, its `LEGACY_*` constants and their names read as before.
  - Neither file gains a line: CLAUDE.md stays at 190 and AGENTS.md at 102.
- [ ] **AC-6: OPERATIONS.md and the six `docs/` reference docs follow.** The six are ARCHITECTURE, CONFIGURATION, GRAPH_OPERATIONS_CATALOG, GRAPH_RULES, INTEGRATION_GUIDE_event-tagging-for-external-clients and NORMALIZATION_TOOLING.
  - Where a sentence being renamed also says the SBA's private key is in `brainstorm.conf`, it says what BIBLE §14 says instead: SecureKeyStorage holds the private key and `brainstorm.conf` only the pubkey. This touches docs/ARCHITECTURE and docs/CONFIGURATION.
  - A UI label a doc quotes keeps the UI's words, such as the New DList form's "Tapestry Assistant" option. The UI's words are the epic's story 4.
  - docs/GRAPH_RULES keeps its words, by the owner's decision at implementation (see Open questions). Firmware builds its graph-rule elements from that file, and a test pins its preamble's handle, so its rename goes with story 4.
- [ ] **AC-7: What stays as it is.**
  - **Identifiers:** every identifier, route, parameter, key file and conf key: `getOwnerAssistantPubkey`, `getOwnerAssistantKeys`, `TA_PUBKEY`, `taPubkey`, `/api/assistant/pubkey`, `signAs: "assistant"`, `tapestry-assistant`, `BRAINSTORM_RELAY_PUBKEY`, `LEGACY_*`.
  - **Records:** ADRs, stories, reviews, audits, the ledger, OPEN.md's rows and closed handoffs.
  - **Words that already say whose:** names of tag definitions and quotes, such as "My Tapestry Assistant" and "Nous' Tapestry Assistant".
  - **Code, firmware and wire formats:** this story changes none of them, and needs no firmware reinstall.
- [ ] **AC-8: Nothing says more about the owner than the code holds.**
  - No passage describes the owner's own Tapestry Assistant; that is owner-assistant #6.
  - Where renaming would make a sentence untrue because an owner who asks now has a key of their own, the clause naming the owner's assistant is dropped rather than renamed. One is §14's "(the Owner's is the TA)" on the profile writer.
  - The passages owner-assistant #6 rewrites are renamed only: §31's Scope paragraph, §14's owner lines and §28's `ownerSuffix` line.

**Checks for the Reviewer.**
- A search of the files in scope for "TA" or "TAs" as a word of its own finds only kept identifiers, the Last updated line's "prior:" entries, quotes, §21's mention of what records used to say, and docs/GRAPH_RULES.
- `bash scripts/harness-lint.sh` reports no new violation.
- `npm test`, read with `npm run gate:status`, shows no suite failing that passes on the base, `ceeefbc0b`.

## Concepts touched

None. No concept, schema, firmware or wire format changes. `<TA>` in a handle is a placeholder in prose, and `<SBA>` takes its place.

## Out of scope

- **The protocol drafts,** `protocols/README.md` and the worksheet: story 2, Loom G5.8.c.
- **CONCEPTS.md's definitions:** story 3, Loom G5.8.a, in NosFabrica/protocols.
- **The words people read** (UI text, API errors, OpenAPI descriptions, setup's log lines) **and code comments:** story 4, and comments when their code next changes.
- **The owner's own Tapestry Assistant:** owner-assistant #6, Loom G5.9.g.
- **The product team's files,** which follow when that team next edits them.
- **Other stale facts in these docs** that this story's sentences don't touch. The integration guide's repo and branch names are one example.

## Open questions

**For the owner at the planning gate:**
1. **A third §21 entry, for the SBA.** The ADR names two entries, "Assistant" and "Tapestry Assistant (TA)". The SBA's facts were the old TA entry's facts, and a reader who meets "SBA" should find it in the glossary. The recommendation is to add it, as AC-1 does.
2. **The two private-key corrections** in docs/ARCHITECTURE and docs/CONFIGURATION go a step past renaming. The sentences being renamed say the private key is in `brainstorm.conf`, which has not been true since it moved to SecureKeyStorage (BIBLE §14). The recommendation is to correct them, as AC-6 does, rather than rewrite a false sentence under the new name.
3. **CONCEPTS.md isn't there yet.** G5.8.a hasn't merged, and NosFabrica/protocols has no pull request for it yet. Its "Cross-cutting vocabulary" section exists on `main` today, and the ADR puts the three words there. It has no anchor for each word, so §21 links to the section. The recommendation is to build now and hold the merge until G5.8.a lands, since Loom answers G5.8.b "not ready" until then.

The owner approved all three on 2026-11-29. G5.8.a's pull request has opened since, NosFabrica/protocols#19, so the merge hold waits on it.

**Settled by the owner at implementation, 2026-11-29:**
- **docs/GRAPH_RULES keeps its words for now.** It turned out to be firmware source: `node src/firmware/graph-rules.js` builds the graph-rule elements from it, so renaming entries 2 and 3 changes two firmware element files. `test/graph-rules-builder.test.js` (GB10) also pins the preamble's `39998:<TA>:graph-rule`. The owner chose to leave the file for story 4, a build story whose test phase can rebuild the elements and update the test. The alternatives were renaming only the preamble with a one-string test edit, or renaming all of it and rebuilding the firmware.

**For the Implementer (docs mode, no new ADR, no test plan):**
- Open pull requests TapestryProtocol/tapestry#8 and #10 edit some of the same lines: CLAUDE.md's TA-pubkey paragraph, and AGENTS.md §1's last line and §5's last line. Change only the words at those lines, so whichever pull request merges second resolves by taking the other's sentence and renaming its TA.
- CLAUDE.md and AGENTS.md are harness-definition paths, so the commit that touches them also adds a row to `engineering-team/CHANGELOG.md` (lint L10). OPERATIONS.md's **Last updated** header moves with it (lint L9).

## Linked artifacts

- Decision: [ADR assistant-terms/0001](../../decisions/assistant-terms/0001-the-instances-own-assistant-is-its-second-brain-assistant.md), decisions 1–4 and Implementation notes story 1
- Loom task: G5.8.b; waits on G5.8.a
- ADR: none (docs mode; the ADR above is the decision)
- Test plan: none (docs mode)
- Review: [review](../../reviews/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md)
