# The event-tagging integration guide shows one z tag where the SDK writes one per namespace

**Id:** 2026-11-29-tagging-guide-shows-one-z
**Type:** docs
**Opened:** 2026-11-29 (assistant-terms #1, Loom G5.8.b; its round-1 review)
**Status:** OPEN
**Done:** —

`docs/INTEGRATION_GUIDE_event-tagging-for-external-clients.md` §2 says a tag-element carries `["z", "39998:<SBA>:tag"]` and a per-tag tagging header `["z", "39998:<SBA>:tagging-with-specific-tag"]`, one each. The SDK writes one `z` per concept namespace it is given (`conceptZTags` in `src/lib/event-tagging/builders.js`), typically `[canonical, local]`. Canonical is ADR 0015's legacy authority (`CANONICAL_AUTHORITY` in `src/api/event-tags/index.js`) and local is this instance's SBA. An external client that writes only the local `z` may not federate as the guide's readers expect.

The simplification predates assistant-terms #1, which only renamed `<TA>` to `<SBA>` there. Fix shape: say that the handle is written once per namespace, name the canonical one, and point to the SDK rather than restating it.

**Pointer:** `engineering-team/reviews/assistant-terms/1-bring-tapestrys-core-docs-in-line-with-the-assistant-terms.md` (non-blocking notes); the guide's §2
