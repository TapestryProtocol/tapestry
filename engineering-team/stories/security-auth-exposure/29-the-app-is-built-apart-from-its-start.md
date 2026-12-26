# Story 29: The app is built apart from its start

**Status:** Done
**Created:** 2026-12-26
**Type:** Refactor
**Epic:** `security-auth-exposure`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Background

This book makes a brain, one hosted Tapestry instance, private by default. A test of that has to ask the whole app for
every door it has, and to do so it has to build the app and leave it stopped. This story separates the two.

The book also asks who the direct-local caller of ADRs 0001 and 0002 is, in more than one place. This story puts that test
in one function, so two places can't disagree.

No answer to a request changes.

## User-facing description

As a maintainer, I want to build the whole app in a test without starting it, so that a test can check every route, page
and folder the app serves.

## Acceptance criteria

- [x] **AC-1 The app builds without starting.** Given a session store held in memory, when a test builds the app, then it
      gets the whole app, and no port is opened and no connection is made. Without a session store the build refuses.
- [x] **AC-2 The entry point starts it only as the program.** When another file loads the entry point, nothing starts. When
      it is run as the program, it starts as before: the same steps in the same order, except that the stop handlers go in first
      and the settings are checked before the app's modules load.
- [x] **AC-3 It is the same app.** The routes, folders and middleware, and their order, are the same before and after. The
      same requests get the same status, headers and body.
- [x] **AC-4 One function says who a direct-local caller is.** The central check asks it. For each kind of peer, with and
      without a forwarding header, and with local trust on and off, the answer is what it was.
- [x] **AC-5 No check is lost.** A suite that read the entry point's text reads the file that now holds that text. No
      assertion is removed or weakened.

## Concepts touched

None. This is server code.

## Out of scope

- Any change in who may reach a route.
- The routes' own handlers.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md`, amended by this story
- Test plan: `engineering-team/stories/security-auth-exposure/29-the-app-is-built-apart-from-its-start.test-plan.md`
- Review: `engineering-team/reviews/security-auth-exposure/29-the-app-is-built-apart-from-its-start.md`
