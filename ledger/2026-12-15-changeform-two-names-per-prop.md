# ChangeForm takes two names each for "submit off" and "title element"

**Id:** 2026-12-15-changeform-two-names-per-prop
**Type:** ui
**Opened:** 2026-12-15 (tapestry-explorer-change story 18, merging story 11)
**Status:** OPEN
**Done:** —

Story 18 (a concept's properties, ADR 0018) gave the shared `ChangeForm` `submitOff` and `titleTag`. Story 11 (rename and delete a concept, ADR 0011) gave it `submitDisabled`, `titleAs` and `titleClassName` for the same jobs. After the merge, `ChangeForm` accepts both: submit is off when either is set, and the title element is `titleAs`, else `titleTag`. Each story's tests pin its own names, and staging's `ConfirmDelete` already uses `titleTag`.

The fix: pick one name per job across ChangeForm and ConfirmDelete (likely `titleTag`, already on ConfirmDelete, and one of the submit names), amend ADRs 0011 and 0018, and have the Tester re-point the two tests that pin names (properties suite around line 1948; story 11's RD27).

**Pointer:** `ui/src/pages/explorer/ChangeForm.jsx` (the comment near line 40); `engineering-team/reviews/tapestry-explorer-change/18-a-concepts-properties.md`.
