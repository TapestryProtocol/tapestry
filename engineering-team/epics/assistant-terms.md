# Epic: assistant-terms

**Created:** 2026-11-29
**Status:** Active

## Goal

Bring tapestry's words in line with ADR [assistant-terms/0001](../decisions/assistant-terms/0001-the-instances-own-assistant-is-its-second-brain-assistant.md), which answers Loom decision task G5.8. The instance's own assistant is its Second Brain Assistant (SBA). A Tapestry Assistant is always someone's, so living docs say whose. "TA" retires from living docs in all three of its senses: the instance's key, a person's assistant and a Trusted Assertion. Records keep their words, and no identifier is renamed.

## Why it matters

"Tapestry Assistant" named both the instance's own key and each person's assistant, and "TA" also abbreviated Trusted Assertion. Readers of the docs, people and Claudes alike, could not tell which was meant. The owner-assistant book (Loom G5.9) has since given the owner a Tapestry Assistant of their own, apart from the SBA, so the two now differ on every instance where the owner asks.

## Stories

Numbered as the ADR's Implementation notes number them.

1. Bring tapestry's core docs in line with the assistant terms (Loom G5.8.b) ([story](../stories/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md)). Done, on `staging` (TapestryProtocol/tapestry#225) and `main` (#226); its book, [`assistant-terms-core-docs`](../audits/assistant-terms-core-docs/book.md), closed 2026-11-30.
2. Bring tapestry's protocol drafts in line (Loom G5.8.c).
3. CONCEPTS.md's definitions and its note retiring "TA" (Loom G5.8.a). It lands in NosFabrica/protocols, not here.
4. The words people read (Loom G5.8.d): UI text, API error messages, the OpenAPI descriptions and setup's log lines. It also takes docs/GRAPH_RULES.md, which firmware builds its graph-rule elements from, so its rename rebuilds those elements and updates the test that pins its preamble (story 1, settled at implementation).

The owner-assistant book's docs story ([owner-assistant #6](../stories/owner-assistant/), Loom G5.9.g) builds on story 1's words.
