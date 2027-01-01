# ADR 0018: A sign-in signs one of the instance's sign-in texts

**Status:** Proposed
**Date:** 2027-01-01
**Story:** `engineering-team/stories/security-auth-exposure/40-a-sign-in-signs-one-of-the-sign-in-texts.md`
**Amends:** ADR 0003, Decision item 4: both login handlers also check the event's text.

## Context

ADR 0003 has the server check a sign-in event's kind, key, challenge, date and signature. The event also has a `content`,
and everything in this repo that signs in puts a fixed text there:

- The web app and the command line sign `Tapestry authentication`, with kind 22242.
- `sign-in.html` and `sign-in-owner.html` sign `Brainstorm Control Panel Authentication`, with kind 27235.

A sign-in event should be one made for signing in to a Tapestry instance.

Adding a first passkey and removing one with a Nostr key (ADRs 0016 and 0017) use the same check of the signed challenge,
and then compare a text of their own.

No concepts are touched.

## Options considered

### Option A: The shared check compares the text

`verifyLoginEvent` refuses any content but a sign-in text.

- For: one function.
- Against: the passkey approvals call it too, and sign other texts.

### Option B: A check for sign-in, over the shared one *(chosen)*

A second function calls `verifyLoginEvent` and then compares the text. Both sign-in routes call it.

- For: the shared check keeps its meaning, and both sign-in routes still use one function.
- Against: two functions with close names.

## Decision

**Option B.**

1. **The sign-in texts are one list in the server**, `SIGN_IN_TEXTS` in `src/middleware/auth.js`. It holds the two texts
   above. A test compares it with what the pages and the command line sign.
2. **A sign-in is accepted only when its `content` is exactly one of them.** Either text is good at either sign-in route
   and with either kind.
3. **Any other text gets the answer that the route gives when a signature doesn't hold.** The challenge is spent, as on every
   try.

## Consequences

- Every page and command in this repo signs in as before.
- A client of someone else's that signs in to an instance has to sign one of the two texts. The API document names them.
- A sign-in page or a command with a new text needs that text in the list first.
- **Firmware reinstall required?** No.

## Implementation notes

- `src/middleware/auth.js`: `SIGN_IN_TEXTS`, exported, and `verifySignInEvent`, called by `handleAuthLogin` and
  `handleAuthLoginUser`. `verifyLoginEvent` is unchanged.
- `src/api/openapi.yaml` (`AuthLoginRequest`), `docs/ARCHITECTURE.md` and `BIBLE.md` (the command line's sign-in) say what
  the content is.

## Out of scope

- The kinds a sign-in may have, the challenge, the dates and the session.
- The pages, the command line and the passkey routes.
