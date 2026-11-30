# CLAUDE.md's "Per-deployment SBA pubkey" section points at lines that no longer hold the helpers it names

**Id:** 2026-11-29-claude-md-key-helper-lines-stale
**Type:** meta
**Opened:** 2026-11-29 (assistant-terms #1, Loom G5.8.b; its round-1 review)
**Status:** OPEN
**Done:** —

The section's two "Always resolve" bullets cite line ranges that have drifted:
- **Server-side:** it cites `src/utils/assistantKeys.js:49–82` for the fallback chain. `getOwnerAssistantPubkey` now starts at `:238`; lines 49–82 hold `isInstanceOwner` and `getAuthoringKeys`, which the owner-assistant book added.
- **Client-side:** it cites `ui/src/context/ConfigContext.jsx:14–18` for the `taPubkey` fetch. The fetch of `/api/assistant/pubkey` is now at `:30–32`, and `:17` is a comment about the owner's own assistant.

A session following the citation reads the wrong code. Fix shape: cite the function names rather than line numbers, so the section survives later edits to both files. This needs no new line: CLAUDE.md is at its budget. Assistant-terms #1 left it alone because it renames words, and open PR #8 edits an earlier paragraph of the same section (CLAUDE.md:177).

**Pointer:** `engineering-team/reviews/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md` (non-blocking notes); CLAUDE.md lines 183–184
