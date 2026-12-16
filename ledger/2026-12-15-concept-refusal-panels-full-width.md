# A concept's refusal panels stand at full width, while the drawing shows them at prose width

**Id:** 2026-12-15-concept-refusal-panels-full-width
**Type:** ui
**Opened:** 2026-12-15 (tapestry-explorer-change story 11 build and review 1; the owner chose to log it, not fix it now)
**Status:** OPEN
**Done:** —

On a concept's page, the refusal panels for CH300 to CH302, held and unreached keep story 7's `max-width: none` on `.explorer-change-failure`. RenameDeleteConcept.dc.html draws them at prose width. Only the blocked panel was narrowed in story 11. Narrowing them all would also narrow story 7's panels on a word's page, so the change is a design call for both pages at once.

**Pointer:** `engineering-team/reviews/tapestry-explorer-change/11-rename-and-delete-a-concept.md`, pending owner; `ui/src/pages/explorer/explorer.css` (`.explorer-change-failure`).
