# ADR 0017: The owner's Nostr key adds a first passkey

**Status:** Proposed. Merging this record does not accept it.
**Date:** 2027-01-01
**Story:** `engineering-team/stories/security-auth-exposure/39-the-owner-adds-a-first-passkey-in-settings.md`
**Builds on:** ADR 0016, and uses its words.
**Supersedes:** Decision 3 of ADR 0016, where it says that Settings offers no way to add a first passkey.

## Context

ADR 0016 let a first passkey come only from a link made on the host. An owner whose instance is run by somebody else has to ask
that person for one and use it within the hour. The owner can already sign in with a Nostr key, and can already remove a
passkey with a signature of that key. The project owner ruled on 2027-01-01 that an owner can add the first passkey in
Settings, approved with the Nostr key.

## Options considered

- **A: a fresh signature under a text that names the act and the address** *(chosen)*. It is how the Nostr key removes a passkey
  today (ADR 0016 Decision 7), so there is one way for that key to approve something and not two.
- **B: being signed in is enough.** Refused. Every other change to an owner's passkeys takes a fresh approval, and the first one
  should too.
- **C: the signature adds later passkeys as well.** Refused. An owner who has a passkey approves with it, on the same page and
  with one press less.

## Decision

1. **The approval.** The server asks a question for a first passkey and for nothing else, and gives the text to sign:
   `Add a passkey to <address>`, with the whole address. The owner's Nostr key signs that text with the question in it, and the passkey is saved for that address alone. The
   server compares the text whole and checks the signature, its time and its key. Then the device is asked to make the passkey,
   with every check of ADR 0016 Decision 5.
2. **The question.** It is kept as every other one is (ADR 0016 Decision 5): in the session that asked, for a request from the
   instance's own pages, for five minutes and one answer. A signature for signing in, for adding or for removing is good for that
   alone.
3. **Only while the owner has none.** The server looks when it is asked, when the signature comes, and in the step that saves. Of two
   first passkeys made at the same moment, one is saved. An owner who removed every passkey has none, and can add a first one again.
   A passkey on a lost device counts until it is removed, which the Nostr key can do.
4. **How each passkey came.** The list says it for each: with a link, with another passkey, or with the Nostr key. So do the audit
   line and the host's `--list`. It is read from what is stored already: the link a passkey was made with and the passkey that
   approved it. One with neither came by the Nostr key, so the file keeps its form.
5. **The link stays.** The host's command works as before, for an owner whose browser has no Nostr signer. An approval by the
   Nostr key still makes no link.

## Consequences

- An owner whose browser has a signer needs nobody else for a first passkey.
- On a device with no signer, the owner adds the first passkey where the signer is, and makes a link for the device from there.
- The Nostr key owns the instance, and it can now add a passkey as well as remove one. The owner sees in the list how each came.
- Settings has the card only on a brain. Elsewhere the first passkey takes the link, as before.
- **Firmware reinstall required?** No. No concept, event kind or firmware changes.

## Implementation notes

- **`src/api/auth/passkeys.js`:** `POST /approve/options` takes `first` too, and `POST /add/options` takes the signature in place of
  an approval. There is no new route, so the two lists of routes stay as they are.
- **`src/lib/brainHomeWords.js`, `ui/src/components/BrainPasskeys.jsx`:** the words and the card.

## Out of scope

- The card on an install that isn't a brain.
- A first passkey from the sign-in page.
