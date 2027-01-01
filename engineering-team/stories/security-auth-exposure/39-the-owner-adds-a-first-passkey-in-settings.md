# Story 39: The owner adds a first passkey in Settings

**Status:** In Progress
**Created:** 2027-01-01
**Type:** Feature
**Epic:** `security-auth-exposure`
**Depends on:** stories 35 and 36

## Background

The Passkeys card in Settings can add a passkey only when there is one to approve it. For the first, it sends the owner to whoever
looks after the brain.

## User-facing description

As the owner of a brain, I want to add my first passkey in Settings and approve it with my Nostr key, so that I don't have to ask
somebody for a link.

## Acceptance criteria

- [x] **AC-1 The first one.** Given an owner with no passkey and a browser with a Nostr signer, when they press "Add a passkey",
      then the signer is asked to sign a text that names the act and the brain's address. After the signature the device makes the passkey, it
      is saved, and it signs in.
- [x] **AC-2 A signature for this alone.** Being signed in adds nothing. A signature adds one only when the owner's key made it,
      for this text and this question, within five minutes, in the session that asked, while the address is the one signed. It works once. A signature for signing in
      or for removing doesn't add, and one for adding does neither of those.
- [x] **AC-3 Only while there is none.** With a passkey there, the signature adds nothing, also when two are added at the same
      moment. Only the owner can ask.
- [x] **AC-4 How each came.** The card, the audit line and the host's `--list` say whether a passkey came with a link, with
      another passkey or with the Nostr key. A passkey whose audit line can't be written isn't saved.
- [x] **AC-5 No signer.** A browser that has no Nostr signer, or can't use passkeys, has no button. The card says which it is and where to
      go.
- [x] **AC-6 When a step goes wrong.** The card says so, nothing is added, and the next press works. When only the device's step was
      refused, the next press doesn't ask for a second signature.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- The card on an install that isn't a brain.
- A first passkey from the sign-in page.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0017-the-owners-nostr-key-adds-a-first-passkey.md`
- Test plan: `engineering-team/stories/security-auth-exposure/39-the-owner-adds-a-first-passkey-in-settings.test-plan.md`
- Review: (filled in after Review phase)
