# "Save anyway" on a word's edit form saves the body last sent, not what the form holds once the reader has typed again

**Id:** 2026-12-22-save-anyway-sends-the-older-body
**Type:** bug
**Opened:** 2026-12-22 (found in passing in firmware-safety-switch #4, A12.15.d, review round 1)
**Status:** OPEN
**Done:** —

On a word's edit form (`ui/src/pages/explorer/EditWordFields.jsx`, story tapestry-explorer-change #20), a save the JSON Schema refuses shows CH44's problem lines with "Save anyway". The lines stay while the reader edits, as CH44 asks ("Change the fields and save again, or save now anyway"). But `saveAnyway` (`EditWordFields.jsx:202`) resends `last.current`, the body the refusal answered. A reader who fixes one field and then presses "Save anyway" for the rest saves the older body, the fix left out, and the form closes, so the typing is lost.

Story 4 fixed the same shape in its load-bearing card (review round 1, finding 1): typing closes that card, so the next Save sends what the form holds. The same fix doesn't fit CH44 as it stands, since its lines are meant to stay while the reader edits.

**Ask:** "Save anyway" sends what the form holds now, with `tolerate: true` (the refusal is re-checked on that body), or typing closes the problem lines as story 4's card does. Either is a small story in tapestry-explorer-change; the words file may need CH44 adjusted for the second.

**Pointer:** `engineering-team/reviews/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`, round 2.
