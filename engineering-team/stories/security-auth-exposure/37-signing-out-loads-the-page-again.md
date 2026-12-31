# Story 37: Signing out loads the page again, and a sign-out that failed says so

**Status:** In progress
**Created:** 2026-12-31
**Type:** Bug
**Epic:** `security-auth-exposure`
**Depends on:** story 31

## Background

Signing out in the app ends the session, and the page then only forgets who was signed in. It stays where it is and draws
itself for a visitor. On a private instance that is a page the server wouldn't give a visitor: Home becomes the search page,
and a refresh is what brings the sign-in page.

The same step doesn't look at the server's answer. When the request fails, the page looks signed out and the session may
still stand.

## User-facing description

As someone who signs out, I want to see what a visitor sees, and to be told when the sign-out didn't work.

## Acceptance criteria

- [x] **AC-1 It loads again.** Given a signed-in person signs out and the server ends the session, then the page loads again
      at the same address, and the server decides what comes: on a private instance the sign-in page, which leads back to
      that address after a sign-in, with what follows its `#`, and on a public one the page as a visitor sees it. Before
      that, nothing is drawn as signed out, and a save that still waits for a signature is neither signed nor published.
- [x] **AC-2 A failed sign-out is said.** Given the server doesn't end the session, or no answer comes within 15 seconds, then the
      person stays signed in on screen and reads "Couldn’t sign out" and "You may still be signed in on this device. Check your
      connection, then try again." The next press tries again.
- [x] **AC-3 Every place.** Both hold wherever the app offers a sign-out: the account menus, the Tapestry header, the
      Explorer's menu, and "Use another account" on the sign-in page.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- The older pages under `/pages` and `/components`, which have a sign-out of their own.
- Other tabs of the same browser. They learn of it at their next request, as before.
- What a page shows a visitor of a public instance while it loads.

## Open questions

None.

## Linked artifacts
- ADR: none of its own. ADR `tapestry-explorer-read/0001` has an amendment.
- Test plan: `engineering-team/stories/security-auth-exposure/37-signing-out-loads-the-page-again.test-plan.md`
- Review: (filled in after Review phase)
