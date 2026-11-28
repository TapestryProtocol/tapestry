# The owner's-key restore has five small loose ends from its round-2 review: a window with no slot, an unnamed kept file, a fallback name that overwrites, two weak assertions, and one stale test message

**Id:** 2026-11-28-owner-key-restore-review-followups
**Type:** cleanup
**Opened:** 2026-11-28 (owner-assistant #1 review, round 2: Loom G5.9.a, PASS)
**Status:** OPEN
**Done:** —

The round-2 review of owner-assistant #1 passed the story. It left five non-blocking findings with no other home. Each is small, and none changes what the story does.

1. **A window with no slot** (R2-1). `src/operations/catalog/lifecycle/_identity.js:261-262` renames an unreadable owner's slot aside, then renames the restored key in. Between the two renames the slot is absent. If the second rename fails, the slot stays empty, with the old bytes kept beside it. The job's failure message (`_jobs.js:401`) doesn't name the kept file.
2. **The answer doesn't say where the bytes went** (R2-2). When an unreadable slot is kept aside, the restore's warning (`_identity.js:229`) says the safety backup doesn't hold the key. It never names the `<owner>.json.unreadable-<id>` file.
3. **The fallback name overwrites** (R2-3). With no safety id, the kept file is named `…unreadable-restore` (`_identity.js:261`). A second such call overwrites the first. The job always passes an id, so it never takes that path.
4. **Two mutants survive** (R2-4).
   - Renaming a readable slot aside as well isn't caught, because O5 doesn't check for kept files.
   - A warning that drops "the safety backup doesn't hold it" isn't caught: `warnsUnreadable` checks only "owner" and "decrypt".

   Separately, O10's upload asserts `status !== 200` rather than 422 (`test/operations/lifecycle/owner-assistant-backup.test.js:187`, `:370`, `:352`).
5. **A stale assertion message** (R2-5). `test/curated-dlist-update-publish.test.js:1603` still says the route signs with `getAssistantKeys`. Since ADR owner-assistant/0002 it is the authoring key, which is the SBA's for the owner. Story 4 (memo 141 on G5.9) is the natural place for it.

**Fix shape:** for 1 to 3, write the new key first, then swap, and name the kept file in both the warning and the failure. For 4, tighten O5, `warnsUnreadable` and O10. For 5, fix the message.

**Pointer:** `engineering-team/reviews/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md`, Round 2, non-blocking findings R2-1 to R2-5.
