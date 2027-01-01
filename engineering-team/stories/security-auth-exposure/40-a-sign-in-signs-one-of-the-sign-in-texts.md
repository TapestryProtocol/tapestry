# Story 40: A sign-in signs one of the instance's sign-in texts

**Status:** In progress
**Created:** 2027-01-01
**Type:** Bug
**Epic:** `security-auth-exposure`
**Depends on:** stories 3 and 30

## Background

To sign in, a person signs an event that holds the instance's challenge. The web app, the command line and the two older
sign-in pages also put a fixed text in the event's `content`. Those are the instance's sign-in texts.

A sign-in event should be one made for signing in to a Tapestry instance. Its text says so, and the server asks for it.

## User-facing description

As someone who signs in to an instance, I want my sign-in to be the event whose text says that it is one.

## Acceptance criteria

- [x] **AC-1 The sign-in texts sign in.** Given an event that passes the other checks and whose `content` is
      `Tapestry authentication` or `Brainstorm Control Panel Authentication`, then it signs in at `POST /api/auth/login` and
      at `POST /api/auth/login-user`, as it did before.
- [x] **AC-2 Any other text doesn't.** Given the same event with any other `content`, then it gets the answer that the route
      gives when a signature doesn't hold, the session stays signed out, and the challenge is spent. No text, other
      capitals, an added space and added or missing words all count as another text.
- [x] **AC-3 The list is the one that is signed.** The server's list holds the texts that the web app, the command line and
      the two older pages sign, and no other.
- [x] **AC-4 The passkey approvals are as they were.** Adding a first passkey and removing one each take a text of
      their own (ADRs 0016 and 0017).
- [x] **AC-5 The docs.** The API document, `docs/ARCHITECTURE.md` and `BIBLE.md` say what the event's content is.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- The kinds a sign-in may have, the challenge, the dates and the session.
- The pages and the command line, which already sign these texts.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0018-a-sign-in-signs-one-of-the-sign-in-texts.md`
- Test plan: `engineering-team/stories/security-auth-exposure/40-a-sign-in-signs-one-of-the-sign-in-texts.test-plan.md`
- Review: (filled in after Review phase)
