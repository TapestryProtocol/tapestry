# "Move it back"'s accessible name doesn't contain its visible words, as CH11's and CH127's don't

**Id:** 2026-12-22-move-back-label-not-in-name
**Type:** docs
**Opened:** 2026-12-22 (firmware-safety-switch #4, A12.15.d, review round 1, finding 17)
**Status:** OPEN
**Done:** —

For the product team. CH356's button reads "Move it back", and its accessible name is "Move {name} back to {set}". WCAG 2.5.3 (Label in Name) asks that the accessible name contain the visible label, so that a reader who speaks the words they see ("click Move it back") reaches the control. CH11 and CH127 follow the same pattern: a short visible label with a longer accessible name that doesn't start with it.

The code follows the approved words file exactly (`ui/src/pages/explorer/WordConcepts.jsx`, the CH356 button), so the fix is in the words: an accessible name that starts with the visible words, such as "Move it back: {name} to {set}", for CH356, CH11 and CH127 together. Row `2026-09-21-no-accessibility-baseline-without-prd` names this check as one no role makes.

**Pointer:** `product-team/guides/tapestry-explorer-design-words.md` § 4.9 (CH356) and the rows of CH11 and CH127; `engineering-team/reviews/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`, finding 17.
