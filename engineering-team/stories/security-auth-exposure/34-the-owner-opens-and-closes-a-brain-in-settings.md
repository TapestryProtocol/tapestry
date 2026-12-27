# Story 34: The owner opens and closes a brain in Settings

**Status:** Done
**Created:** 2026-12-27
**Type:** Feature
**Epic:** `security-auth-exposure`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** story 31

## Background

Story 31 made a brain private unless its owner opens it, and gave the owner a route to do that. It left a screen for it out
of scope. The book asks that the owner can open the brain to everyone and close it again from inside it.

**Words.** A *guest* is signed in and is neither the owner nor an admin. The *notice* is story 31's notice on a brain that
an upgrade left public.

## User-facing description

As the owner of a brain, I want to open it and close it in Settings, so that I don't need the API for it.

As an admin, I want to see whether the brain is open, so that I know who can read what is in it.

## Acceptance criteria

- [x] **AC-1 The place and the words.** Settings → Accounts shows, above "Open sign-up", the label and the two choices of
      ADR 0015 Decision 4, word for word.
- [x] **AC-2 The state.** The choice shown is the one in force on the server. While its source is neither the owner nor an
      unreadable settings file, the owner sees the starting line. An admin never does. While the settings file can't be
      read, the page says so. When the setting can't be read, at first or after a save, neither choice is shown as the one
      in force, and none can be made.
- [x] **AC-3 It asks once.** Given the owner picks the other choice, then the page asks with that choice's own words and
      answers. Nothing is sent until the owner agrees. The other answer leaves everything as it was, and so does Escape
      while the focus is inside the question.
- [x] **AC-4 An admin sees it.** An admin sees the same state, disabled, and the line that only the owner can change it.
      `GET /api/read-access` answers the owner, admins and direct-local callers. A guest, a signed-out caller and a request
      from another origin get nothing from it, on a private brain and on a public one. `PUT` answers whom it did.
- [x] **AC-5 After a save.** The page reads the state again. A save that is refused or fails leaves the choice as it was,
      and the page says why until a later save works. When the answer to a save is lost and the state can't be read after it,
      the page says only that it can't be read. The owner who closes the brain stays signed in and on the page.
- [x] **AC-6 The notice follows.** Given the notice is showing, when the owner saves either choice in Settings, then it
      stops saying that the brain is open, with no page load. A save in the notice shows in Settings the same way.
- [x] **AC-7 The docs.** The API document and `docs/CONFIGURATION.md` say where the control is, who sees it, who can change
      it, and whom the `GET` answers.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- A list of invited readers.
- Any change to who may save the choice.
- The relay path and the database pages.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0015-the-owner-opens-and-closes-a-brain-in-settings.md`
- Test plan: `engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.test-plan.md`
- Review: `engineering-team/reviews/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.md`
