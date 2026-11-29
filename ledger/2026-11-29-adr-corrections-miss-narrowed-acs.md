# An ADR narrowed two acceptance criteria without listing them as story corrections, and the tests pinned the narrower reading

**Id:** 2026-11-29-adr-corrections-miss-narrowed-acs
**Type:** meta
**Opened:** 2026-11-29 (owner-assistant #3, Loom G5.9.c, review round 1)
**Status:** OPEN
**Done:** —

ADR owner-assistant/0006 § 7 listed two story corrections. Two more of its lines narrowed the story silently:
- decision 4's last line, "for everyone else it stays the placeholder", against AC-3's "the page then shows the step as done";
- decision 6's editor row, "relay hints for either", against AC-7's "marked as theirs".

Phase 3's source-pattern tests (U4, E2) then pinned the narrower readings, and the gap passed Phase 3 and Phase 4 unseen. Review round 1 caught both as blocking.

Fix shape: the ADR template's corrections section, or the Phase 3 coverage map, walks every AC sentence and names the ADR decision, or the behaviour test, that carries it.

**Pointer:** engineering-team/reviews/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md, round 1, § Harness friction
