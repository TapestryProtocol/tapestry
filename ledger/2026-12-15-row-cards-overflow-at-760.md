# At 760 px, a card opened inside a table row runs past the table's visible edge

**Id:** 2026-12-15-row-cards-overflow-at-760
**Type:** ui
**Opened:** 2026-12-15 (tapestry-explorer-change story 18 build and review 1; the owner chose to log it, not fix it now)
**Status:** OPEN
**Done:** —

The Explorer's tables already scroll sideways inside their own box at 760 px (on dog's plain Phase 1 table, 857 px of content shows in 710 px). So a card opened inside a row (change, delete or refusal on the Properties tab, measured ending at x = 809 against a visible edge at x = 735) needs a sideways scroll to see its right edge. The page itself does not scroll. The drawing's 760 px state has the table fit.

The fix, needing a short design note and an ADR amendment: keep a row card within the table's visible part (for example, sticky to the scroll box's left edge with the box's width), or let column headings wrap so the table fits at 760 px.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md`, pending owner 2.
