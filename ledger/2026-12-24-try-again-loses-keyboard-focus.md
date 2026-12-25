# Pressing "Try again" with the keyboard loses the person's place on the page

**Id:** 2026-12-24-try-again-loses-keyboard-focus
**Type:** bug
**Opened:** 2026-12-24 (the review of graph-health-overview #1)
**Status:** OPEN
**Done:** —

The failure panel goes when "Try again" is pressed, and the button with it, so the browser's focus falls to the page's body and stays there once the result is in. Someone who uses the keyboard starts again from the top of the page. Seen in Chromium on the whole graph's Health Audit, on "Overview" and on "JSON Schemas and Property Trees". Other places that use the same panel were not tried.

A concept's own Health Audit tab gives focus back after "Check again" (`ConceptHealthAudit.jsx`), which could serve as the pattern. One fix for every user of the panel is better than one for each tab.

**Pointer:** `ui/src/pages/explorer/FailurePanel.jsx`; `engineering-team/reviews/graph-health-overview/1-json-schemas-on-the-overview.md`, finding 5
