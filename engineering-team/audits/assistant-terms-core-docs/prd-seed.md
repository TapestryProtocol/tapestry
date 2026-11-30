# PRD Seed: One name for each assistant in tapestry's docs

**Mode:** reconstructed from as-built *(no prior PRD)*
**Build audit:** `engineering-team/audits/assistant-terms-core-docs/audit.md`
**Anchor:** acceptance frame in `book.md`
**Confidence:** high for what the docs now say: it is grounded in ADR assistant-terms/0001, the frame and a PASS
review, and it shipped to `staging`. The product framing below is `[INFERRED]` scaffolding to accept or discard.
**Date:** 2026-11-30

> Reverse-engineered baseline in PRD shape, from what shipped. This book was a **terminology change in the docs**, not
> product discovery, and nothing a person sees in the app changed. The rules are solid `[FROM FRAME]`. The rest is a
> strawman.

## 1. Product vision
- `[FROM FRAME]` One word names one thing. The instance's own assistant is its **Second Brain Assistant (SBA)**. A
  **Tapestry Assistant** is always someone's, so the docs say whose. "TA" retires from living docs in all three of its
  old senses: the instance's key, a person's assistant and a Trusted Assertion.
- `[FROM FRAME]` Records keep their words, and the glossary (BIBLE §21) bridges the old words to the new, so a reader
  can still follow an ADR or review written before the change.
- `[INFERRED]` The change matters more now than when the word was coined: since the owner-assistant book, an owner
  who asks has a Tapestry Assistant of their own, apart from the SBA, so "the TA" no longer names one key.

## 2. Personas
- `[INFERRED]` **A reader of tapestry's docs** who needs to know which key does what: a contributor, an operator or a
  Claude session orienting from CLAUDE.md, AGENTS.md and the BIBLE. Their failure mode was reading "the TA" and not
  knowing whether it meant the instance's key, their own assistant or a kind-30382 event.
- `[INFERRED]` **A reader of an older record** (ADR, story, review, ledger row) that still says "TA". They need the
  glossary to say what it meant.
- `[UNKNOWN — product input needed]` **A person using an instance.** Nothing they see changed in this book. Whether
  and how the UI's words follow is story 4 (Loom G5.8.d).

## 3. Scope (as-built)
- `[FROM FRAME]` In: the whole BIBLE; CLAUDE.md, AGENTS.md and OPERATIONS.md; five `docs/` reference docs
  (ARCHITECTURE, CONFIGURATION, GRAPH_OPERATIONS_CATALOG, the event-tagging integration guide, NORMALIZATION_TOOLING).
- `[FROM FRAME]` Out, by the ADR: the protocol drafts (story 2), CONCEPTS.md's definitions (story 3, shipped in
  NosFabrica/protocols), the words people read and code comments (story 4), the owner's own Tapestry Assistant
  (owner-assistant #6), and the product team's files.
- `[FROM FRAME]` Out, by the owner at implementation: `docs/GRAPH_RULES.md`, because firmware builds from it (story 4).

## 4. Domain model
- `[FROM FRAME]` **Second Brain Assistant (SBA)** — one per instance. Made at first container startup; private key in
  SecureKeyStorage as `tapestry-assistant`; pubkey `BRAINSTORM_RELAY_PUBKEY` in `brainstorm.conf`, served at
  `GET /api/assistant/pubkey`. It is the instance's "me" (BIBLE §31): what it authored is what the instance asserts.
- `[FROM FRAME]` **Tapestry Assistant** — a person's assistant, tied to their npub. Kept in SecureKeyStorage under
  that person's hex pubkey: a customer's made at sign-up, an admin's on request, and (owner-assistant book) the
  owner's on request.
- `[FROM FRAME]` **Trust Assertions** — kind-30382 events; no longer abbreviated.
- `[FROM FRAME]` **Code names are unchanged.** `getOwnerAssistantPubkey`, `getOwnerAssistantKeys`, `TA_PUBKEY` and
  `useConfig().taPubkey` hold the SBA, except ADR 0015's legacy literals (two `TA_PUBKEY` UI constants and event-tags'
  canonical authority), which hold a fixed legacy key on purpose.

## 5. Design rules (as-built)
- `[FROM FRAME]` Write "Second Brain Assistant (SBA)" at a doc's first use and "SBA" after it (ADR decision 1). In
  handle placeholders, `<SBA>` replaces `<TA>`.
- `[FROM FRAME]` A doc that quotes a UI label keeps the UI's words until the UI changes.
- `[FROM FRAME]` Where renaming would make a sentence untrue, drop the clause rather than rename it.
- `[INFERRED]` No rule yet for the BIBLE's "Trust Assertions" versus CONCEPTS.md's and the UI's "Trusted Assertion"
  (§7).

## 6. Carry-forward & open questions
Promoted from audit §6.
- **Story 4 (Loom G5.8.d):** the words people read — UI text, API errors, OpenAPI descriptions, setup's log lines —
  and `docs/GRAPH_RULES.md`, whose rename rebuilds two firmware elements and a test.
- **Story 2 (Loom G5.8.c):** the protocol drafts, `protocols/README.md` and the worksheet.
- **Owner-assistant #6 (Loom G5.9.g):** describe the owner's own Tapestry Assistant in BIBLE §§14, 21, 31, on top of
  this book's words.
- Four small docs fixes in the ledger: stale line ranges in CLAUDE.md, the integration guide's one-`z` example, "Trust
  Assertions" versus "Trusted Assertion", and §14's "every admin has an assistant".

## 7. What product must validate
- [ ] **"Trust Assertions" or "Trusted Assertions"?** The BIBLE's glossary says the first; NosFabrica/protocols
      (CONCEPTS.md and its trusted-assertions spec) and the UI's page names say the second. One should win (ledger `2026-11-30-bible-says-trust-assertions`).
- [ ] **What a person sees.** Does the UI say "Second Brain Assistant" where it now says "Tapestry Assistant" for the
      instance's key, or something plainer? Story 4 needs the answer before it can write the strings.
- [ ] **Does the SBA get a default profile of its own** (memo 140 on G5.8), so a person can tell the instance's
      assistant from their own when both appear?
