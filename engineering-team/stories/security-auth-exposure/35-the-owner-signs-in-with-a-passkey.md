# Story 35: The owner signs in with a passkey, the server's part

**Status:** In Progress
**Created:** 2026-12-30
**Type:** Feature
**Epic:** `security-auth-exposure`

## Background

The owner of an instance signs in with a Nostr key in a browser extension. Many phones and borrowed computers have no such
extension. A passkey is kept by the device or its password manager, and the person approves with a fingerprint, a face or the
device's code.

This story builds the server's part and the command on the host, behind a setting that is off. The buttons and the words on the
pages are a story of their own.

## User-facing description

As the owner of an instance, I want to sign in with a passkey, so that I can get in from a device that has no Nostr extension.

As whoever runs the host, I want to make a setup link that works once, so that I can give the owner a first passkey or a way
back in.

## Acceptance criteria

The decisions named here are those of ADR 0016.

- [ ] **AC-1 Off by default.** Given `TAPESTRY_PASSKEYS` is unset, empty or `off`, then every new route answers as a path that
      doesn't exist, no file is made, the library isn't loaded, and the sign-in and status routes answer as before. Any value
      Decision 1 doesn't name stops the start.
- [ ] **AC-2 One address.** Given the setting is `on`, then only an answer made at `https://` and `DOMAIN_NAME` counts. An IP
      address, `localhost` or no name leaves passkeys off with a start-up line, and the instance runs. An answer made at another
      host, another port, a parent name or in another site's frame is refused.
- [ ] **AC-3 The link.** The command prints a link that adds one passkey. A link that is used, run out or replaced by a newer one
      adds none, and two uses at the same moment add one. A cancelled try leaves it good. Its secret appears in the command's
      output and nowhere else.
- [ ] **AC-4 Signing in.** Given a live passkey of the owner's, when its answer passes every check of Decision 5, then the caller
      has the owner's session. An answer that fails any one check gets the one fixed refusal and no session. An answer works
      once.
- [ ] **AC-5 The person is checked.** An answer without the fingerprint, face or device code mark is refused, at setup and at
      every approval.
- [ ] **AC-6 Another passkey.** Given a fresh approval with a live passkey, the owner can add another here or make a link for
      another device. A signature by the Nostr key does neither. The eleventh is refused.
- [ ] **AC-7 Removing.** Given a fresh approval with a passkey, or a fresh signature by the owner's Nostr key that names the
      address and the passkey, then that passkey and no other is removed. It stops working at once, and every session it opened
      gets a stranger's answer on every route from its next request. That stays so when the files are deleted and a new
      passkey is made. After a start with the setting off, no session that a passkey opened stands again.
- [ ] **AC-8 A new owner.** Given the owner's key or the address has changed, then the passkeys made before don't count.
- [ ] **AC-9 What a stranger learns.** The sign-in options and every refusal are the same whether or not a passkey exists. The one
      exception is Decision 8's answer to the holder of a removed passkey.
- [ ] **AC-10 The files.** A new process on the same data folder finds the passkeys. A damaged file stops passkeys, ends the
      sessions they opened, and is left as it is. The Nostr sign-in works throughout.
- [ ] **AC-11 The audit file.** Each event of Decision 11 leaves one line with none of what it rules out. Refusals have a
      file and a limit of their own, so they push out none of the other lines.
- [ ] **AC-12 The command.** It makes a link, lists the passkeys and removes one, without a restart of the server.
      While passkeys can't work it prints no link and says why. Listing and removing still work then.
- [ ] **AC-13 The docs.** `docs/CONFIGURATION.md` has the setting and the command, and the API document has the routes.

## Concepts touched

None. No concept, event kind or firmware changes.

## Out of scope

- The pages and their words.
- Passkeys for admins and guests, and an owner with no Nostr key.
- Turning the setting on for hosted brains, and the trial on a real phone, which needs one hosted test instance with it on.
- The MCP server's pages.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0016-the-owner-signs-in-with-a-passkey.md`
- Test plan: `engineering-team/stories/security-auth-exposure/35-the-owner-signs-in-with-a-passkey.test-plan.md`
- Review: (filled in after Review phase)
