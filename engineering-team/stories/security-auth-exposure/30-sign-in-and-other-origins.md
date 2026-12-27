# Story 30: The sign-in handshake answers every key alike, and another origin has no session

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `security-auth-exposure`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Background

A brain is one hosted Tapestry instance. An owner relies on two things: a sign-in that says nothing about whose brain it
is, and a session that counts only for the brain's own pages. ADR 0011 sets the rule for both. It holds on every
instance.

## User-facing description

As the owner of a brain, I want signing in to say nothing about whose brain it is, and my session to count only for the
brain's own pages, so that neither tells or gives anything to somebody else.

## Acceptance criteria

- [x] **AC-1 Every key gets the same answer.** Given a key of the right form, when a caller starts to sign in, then the
      status, the headers and the fields of the answer are the same for the owner, an admin, a stranger, and a brain with no
      owner set.
- [x] **AC-2 Only a checked signature decides.** The answer depends on whose key it is only after the signature has been
      checked. A key that may not use the owner's sign-in gets a fixed refusal and no new session, and its challenge can't be
      used again.
- [x] **AC-3 Failures are fixed sentences.** A failed handshake answers a fixed sentence, as ADR 0008 asks. The handshake's
      own log lines hold no key and no configuration text.
- [x] **AC-4 Another origin has no session.** A request that a browser sends from any origin but the brain's own is judged
      as having no session, whatever its method, and so is a WebSocket opened from there. A check route asked from
      there starts no session. This holds where the browser says which origin a request comes from, as browsers do
      over HTTPS and on `localhost`.
- [x] **AC-5 The owner's own use goes on.** A request from the brain's own pages keeps its session. So does following a
      link from another site to a page of the brain. Following one to an API path, or into a frame, doesn't. A caller
      that sends neither `Origin` nor `Sec-Fetch-Site`, such as the command-line client, is judged by its session.
- [x] **AC-6 Credentials stay on the brain's own origin.** A browser is allowed to send credentials to the brain from its
      own origin only, and the session cookie is restricted to same-site use. A cross-origin read that carries no
      credentials still answers wherever a visitor may read.
- [x] **AC-7 Another origin is never local.** A request that a browser sends from another origin doesn't count as a
      direct-local caller, whatever address it comes from.

## Concepts touched

None. This is server code.

## Out of scope

- Who may read a brain.
- The signed challenge itself (ADR 0003): its kind, its age and its single use stay.
- Signing in by any other means than a nostr key.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0011-sign-in-and-other-origins.md`
- Test plan: `engineering-team/stories/security-auth-exposure/30-sign-in-and-other-origins.test-plan.md`
- Review: `engineering-team/reviews/security-auth-exposure/30-sign-in-and-other-origins.md`
