# Book of Work: Tapestry's core docs use the assistant terms

**Slug:** assistant-terms-core-docs
**Status:** Closed
**Opened:** 2026-11-29
**Closed:** 2026-11-30
**Gating:** **Human-gated.** The owner answered every gate. No Direction mode.

## Intent anchor

**Acceptance frame (no PRD).** The ask is Loom task **G5.8.b**, "Bring tapestry's core docs in line with the assistant
terms": story 1 of the Implementation notes of ADR
[assistant-terms/0001](../../decisions/assistant-terms/0001-the-instances-own-assistant-is-its-second-brain-assistant.md).
Completion is *judged* against the bullets below.

**Written at the close.** No `book.md` was opened at intake, because the work entered at `/plan-feature` from another
session's brief (OPEN.md row 29). The bullets restate two anchors that were written before any doc was edited: the
Loom task's text and its "done when", and the story's AC-1 to AC-8, which the owner approved at the planning gate on
2026-11-29. The frame below adds nothing that those two don't say.

### Acceptance frame

*(Ticked at the close. Each tick rests on the round-2 PASS review, which re-derived every claim from the code, and on
the staging checks named in audit §1.)*

- [x] **The whole BIBLE calls the instance's own key the Second Brain Assistant (SBA).** A Tapestry Assistant says
      whose it is, and Trust Assertions are written out (AC-4).
- [x] **BIBLE §21:** "Assistant" and "Tapestry Assistant" are one line each, pointing to NosFabrica/protocols'
      CONCEPTS.md and keeping tapestry's facts, and "Trust Assertions (TAs)" drops "(TAs)" (AC-1). A third entry,
      "Second Brain Assistant (SBA)", was added by the owner's planning-gate decision 1.
- [x] **BIBLE §31** names the SBA and keeps its doctrine (AC-2).
- [x] **BIBLE §14** says which assistant each key slot holds (AC-3).
- [x] **CLAUDE.md, AGENTS.md and OPERATIONS.md follow.** CLAUDE.md's heading is "Per-deployment SBA pubkey (formerly
      the TA pubkey) — NEVER hardcode", AGENTS.md §1 keeps the `/api/assistant/pubkey` route, and neither file gains
      a line (AC-5).
- [x] **The `docs/` reference docs follow** (AC-6): ARCHITECTURE, CONFIGURATION, GRAPH_OPERATIONS_CATALOG, the
      event-tagging integration guide and NORMALIZATION_TOOLING. *(The sixth, `docs/GRAPH_RULES.md`, is firmware
      source, and the owner moved it to the epic's story 4 at implementation, 2026-11-29: audit §4 #1.)*
- [x] **What stays, stays** (AC-7): records keep their words, every identifier is unchanged, and ADR 0015's `LEGACY_*`
      constants keep their names.
- [x] **Rename only** (AC-8): nothing describes the owner's own key, which is owner-assistant #6 (Loom G5.9.g).
- [x] **Done when:** it passed review, shipped to `staging` in one PR naming G5.8.b (TapestryProtocol/tapestry#225),
      is recorded on Loom, and staging's BIBLE uses the SBA.

## Epics in this book

- `assistant-terms` — story 1 only. **The epic stays Active.** Story 3 (Loom G5.8.a) shipped in NosFabrica/protocols,
  and stories 2 (G5.8.c) and 4 (G5.8.d) are still to come. Harness-lint L2 reads a Closed book as "its epics are
  finished", so the epic is waived as `developers-pages` was (`scripts/harness-lint-waivers.txt`; OPEN.md row 322).

## Decisions taken (owner, 2026-11-29)

1. **At the planning gate, all three recommendations approved:** a third §21 entry for the SBA; correcting the two
   sentences that put the SBA's private key in `brainstorm.conf` (docs/ARCHITECTURE, docs/CONFIGURATION); and
   building at once, with the merge held until G5.8.a's NosFabrica/protocols#19 merged.
2. **At implementation: `docs/GRAPH_RULES.md` keeps its words for now**, and its rename goes with story 4. The other
   choices were renaming only its preamble with a one-string test edit, or renaming all of it and rebuilding two
   firmware elements.
3. **After the PASS:** open the PR and hold the merge; then, once #19 merged (2026-11-30, `4b4671a`), merge to
   `staging`. Nothing goes to `main` until the owner says. *(It went with promotion TapestryProtocol/tapestry#226,
   2026-11-30.)*
4. **After the merge:** the ADR's story 4 became Loom task G5.8.d, built from memos 140 and 145 on G5.8 plus
   `docs/GRAPH_RULES.md`.

## Provenance

- **Mode:** Acceptance-frame
- **Confidence at close:** high. Every bullet is backed by the round-2 PASS review, a test gate identical to the
  base's, a successful staging deploy and a live check of staging's BIBLE (audit §1, §5). What lowers it from
  certainty is only that this file was written at the close; the anchors it restates were not.

## Close artifacts *(filled by `/close-book`)*

- Build audit: `engineering-team/audits/assistant-terms-core-docs/audit.md`
- Product feedback: `engineering-team/audits/assistant-terms-core-docs/prd-seed.md`
