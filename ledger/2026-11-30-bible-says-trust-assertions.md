# The BIBLE says "Trust Assertions" where CONCEPTS.md, NIP-85 and the UI say "Trusted Assertion"

**Id:** 2026-11-30-bible-says-trust-assertions
**Type:** docs
**Opened:** 2026-11-30 (book `assistant-terms-core-docs` close; review round 1 non-blocking 6)
**Status:** OPEN
**Done:** —

BIBLE §21's glossary entry for kind-30382 events is "Trust Assertions", and assistant-terms #1 wrote that term out
wherever the BIBLE had abbreviated it to "TAs". NosFabrica/protocols says "Trusted Assertion": CONCEPTS.md's
"Retired words" note names it as one of the old senses of "TA", and its `specs/trusted-assertions.md` defines it. The
UI says it too: the "Trusted Assertions" page (`ui/src/App.jsx:492`) and "NIP-85 Trusted Assertions"
(`ui/src/utils/agentPrompt.js:15`). So a reader moving between the BIBLE and CONCEPTS.md meets two names for one
event kind.

Fix shape: decide which word tapestry's docs use. If "Trusted Assertion", rename the §21 entry, keep "Trust Assertions"
as a former name there, and follow through the BIBLE's uses. This is a docs decision first; the UI's words are story 4
of `assistant-terms` (Loom G5.8.d).

**Pointer:** `engineering-team/reviews/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md`
(round 1, non-blocking 6); BIBLE §21; `engineering-team/audits/assistant-terms-core-docs/prd-seed.md` §7
