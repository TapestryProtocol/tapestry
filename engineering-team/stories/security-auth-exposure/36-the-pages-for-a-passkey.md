# Story 36: The pages for a passkey

**Status:** In Progress
**Created:** 2026-12-30
**Type:** Feature
**Epic:** `security-auth-exposure`

## Background

Story 35 built the server's part of passkey sign-in behind `TAPESTRY_PASSKEYS`, which is off. This story adds what the owner
sees: a button on the sign-in page, the page a one-time link opens, and a card in Settings.

## User-facing description

As the owner of a brain, I want to press one button on the sign-in page and approve with my fingerprint, face or passcode, so
that I can get in from a device with no Nostr extension.

As the owner, I want to see my passkeys in Settings, and add or remove one there.

## Acceptance criteria

- [ ] **AC-1 Off by default.** Given passkeys are off, then the sign-in page and Settings show and ask for exactly what they did
      before, also when the address ends in `#setup=…`.
- [ ] **AC-2 The button.** Given passkeys are on and the browser can use them, then the sign-in page has a second button. A good
      approval signs the owner in and goes to the page asked for. Each other outcome has its own sentence, and the person can
      press again.
- [ ] **AC-3 The link's page.** Given a link's address, then `/sign-in` shows the page for adding a passkey, whoever is signed in
      and whether or not the brain is private. The secret leaves the address bar and is sent in a request's body only. A
      browser that can't use passkeys keeps the address, so that "open in another browser" takes the link along.
      A good setup signs the owner in and goes to the first page. A cancelled one can be tried again.
- [ ] **AC-4 The card.** Given the owner is signed in, then Settings lists their passkeys, newest last, with the dates, whether each
      can sync, and which one opened this session. An admin, and any page with passkeys off, has no card.
- [ ] **AC-5 Adding.** The card adds a passkey here, or makes a link for another device to copy, after an approval with a passkey.
      With none or ten, the card says so and has neither button.
- [ ] **AC-6 Removing.** Remove asks first, and says more when it is the only one. An approval with a passkey removes it, and so does
      the owner's Nostr key where the browser has it. The row leaves the list.
- [ ] **AC-7 Words.** Every sentence is from `src/lib/brainHomeWords.js`. No browser error name, server message or number of an
      answer is shown.
- [ ] **AC-8 Keyboard and screen readers.** Each outcome is announced. The focus goes into the question when it opens, back to its
      button when the passkey is kept, and to a neighbour when a row goes. Nothing takes the focus off the page.
- [ ] **AC-9 Both looks.** Both looks already draw every part except the sign-in page's second button. Every state works
      at 320 px.

## Notes on the design

- **What the browser gives and takes.** The server speaks in base64url text and the browser in bytes. One small module,
  `ui/src/utils/passkeys.js`, turns one into the other for every browser, so there is one way and not two. It has no
  cryptography.
- **A second press after an approval.** Adding here asks the device twice: to approve, then to make the new passkey. Some browsers
  let a page ask only right after a press, and refuse the second. The page then keeps the server's second question for a few
  minutes, and the next press on "Add a passkey" answers that one. The server still takes each question once.
- **A public brain.** The sign-in page sends anyone who may read straight on, as before, so a public brain's owner doesn't meet the
  button there. The other places to sign in ask the Nostr extension.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- A passkey button in the account menu.
- A trial on a real phone, which needs one hosted test brain with the setting on.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0016-the-owner-signs-in-with-a-passkey.md`
- Test plan: `engineering-team/stories/security-auth-exposure/36-the-pages-for-a-passkey.test-plan.md`
- Review: (filled in after Review phase)
