# ADR 0016: The owner signs in with a passkey

**Status:** Proposed. Merging this record does not accept it. ADR 0017 replaces a part of Decision 3, and ADR 0020 adds
to Decisions 6 and 7.
**Date:** 2026-12-30
**Story:** `engineering-team/stories/security-auth-exposure/35-the-owner-signs-in-with-a-passkey.md` (the server's part; the pages
are a story of their own)
**Builds on:** ADRs 0003 (a session is made only after a proof), 0008 (fixed failure answers), 0011 (which requests have a
session), 0012 (what a private brain keeps open), 0014 (the cookie over HTTPS) and `brain-home/0004` (what a page may say).
**Supersedes:** nothing. Signing in with a Nostr key works as before.

## Context

The owner of an instance signs in with a Nostr key held by a browser extension. A phone or a borrowed computer often has
no such extension. A passkey is a key pair that a device or a password manager keeps. The device checks the person by
fingerprint, face or device code and signs an answer for one site. The instance keeps the public half.

The project owner ruled on 2026-12-23, and on 2026-12-30 that the instance's own sign-in comes first:

- The instance checks each approval itself. No secret of the person's reaches it, and no key is unlocked in a page.
- The fingerprint, face or device code check is required every time, and the instance checks that it happened.
- A one-time link sets up the first passkey, and is the way back in after losing every one.
- An owner can add another passkey after approving with one they have. An approval by an extension alone never makes a link.
- The Nostr key stays as a way to sign in and to own an instance.

What the code gives this record to work with:

- `finalizeAuthenticatedSession` in `src/middleware/auth.js` is the one place that makes a signed-in session.
- A private instance answers a stranger only on the paths in `ALWAYS_OPEN` (`src/lib/readAccess.js`), each with a reason.
- `DOMAIN_NAME` holds the full host name. The web server in front passes the host name on without its port.
- The data folder outlives an update. The instance's own backup copies a fixed list of files from it.

No concepts, event kinds or firmware are touched.

## Options considered

### Who checks an approval

- **A: a maintained library, `@simplewebauthn/server`** *(chosen)*. It reads the formats and checks the signatures.
- **B: a verifier written here.** It would add no packages. Refused: the project writes no cryptography of its own, and the
  formats have many cases to get wrong.

### Where passkeys are kept

- **C: a file of their own in the data folder** *(chosen)*. One module reads and writes it.
- **D: the graph.** Refused: admins can write the graph, and parts of it are exported and shared.
- **E: `settings.json`.** Refused: general settings routes write it, and admins can use them.

### How a request is tied to what was approved

- **F: the server keeps the purpose with the challenge** *(chosen)*. The session holds one waiting request: a random
  challenge, what it is for, which passkey it concerns, and when it runs out. The answer names none of these.
- **G: a challenge computed from the action, the address and the body.** It suits pages with no session. This sign-in has
  one, so it would add a format of our own and no protection.

## Decision

**Options A, C and F, behind a setting that is off.**

1. **The setting.** `TAPESTRY_PASSKEYS` is `off`, `on` or `http://localhost:<port>`. Unset and empty mean `off`. Any other
   value stops the start, and the message names the setting without its value.
   - `off`: the routes answer as a path that doesn't exist, no file is made, the library isn't loaded, and every other
     answer is byte for byte what it was.
   - `on`: the one address is `https://` and `DOMAIN_NAME`, with no port. If `DOMAIN_NAME` is missing, an IP address or
     `localhost`, passkeys stay off, a start-up line says why, and the rest of the instance runs.
   - `http://localhost:<port>`: for tests and for trying it out. A start-up line says so.

2. **One address, compared whole.** The site id is the full host name, never a parent of it. The origin must equal the one
   address, with scheme, host and port.
   - Browsers leave the port out of a site id. Two instances on one host name with different ports would share it, and a
     device would offer either one's passkeys at both. That is why `on` takes no port.
   - Everything on `localhost` shares one site id. The device may offer a passkey of another local instance, and the
     server refuses it.
   - Each passkey is stored with the address it was made for. After a change of address it no longer counts.

3. **A one-time link adds the first passkey.** A command on the host makes the link. The same way leads back in after the last
   passkey is lost, and the Nostr key goes on working beside it. Settings offers no way to add a first passkey: the page says
   to ask whoever looks after the instance for a link. Two ways were refused: adding it in Settings after a Nostr sign-in,
   and doing so only until an owner can be without a Nostr key. An owner's passkey then always starts from access to the
   host or from another passkey.

   *Replaced on 2027-01-01 by ADR 0017: in Settings, an owner who has no passkey can add the first with a fresh signature of the
   Nostr key. The link works as before.*

4. **The link.** `node bin/passkey-link.js` prints one. It opens `/sign-in`, with the secret after the `#`, so the browser
   doesn't send the secret when it opens the page. The page takes it out of the address bar and sends it in a request body.
   A browser that can't use passkeys keeps it there, because "open in another browser" takes the address along.
   - It is 32 random bytes. Only its SHA-256 hash is stored, in a file that holds one link, so a new link cancels an
     earlier one.
   - It lasts 15 minutes, or up to an hour if the command says so. It works once: the saved passkey names the link that
     made it, and a link that is named is spent. A cancelled try leaves it good.
   - The command prints no link while the setting is off or the address isn't one that Decision 1 accepts. It says which, and
     what to change.
   - Setting up through a link also signs the person in. That session is tied to the new passkey, as in Decision 6. Until it
     is used or runs out, a link is worth as much as the owner's own sign-in.
   - Whoever opens it first can add a passkey for the owner. Its short life, its single use and the audit line limit that.
     The command says to send it to nobody else.

5. **What is checked, at setup and at every approval.** The library checks the challenge, the kind of answer, the origin,
   the site id, the person check and the signature. This server adds what the library leaves to its caller:
   - An answer marked as made inside another site's frame is refused, whether or not the browser names the outer site.
   - A request from another origin starts no session and keeps no waiting request, as with the Nostr sign-in.
   - The waiting request is taken out of the session before anything is checked, so it is used at most once. It runs out
     after five minutes.
   - An owner handle in the answer must be the stored one. It is random, and is never the Nostr key or made from it.
   - The passkey must be live, made for this address, and belong to the key that owns the instance now.
   - The counter and the link are judged in the same step that saves, so two answers can't both pass on one counter or one link.
   - Setup asks for no certificate (attestation), and for a passkey that the device can offer without being told which. An
     answer that brings a certificate is refused, because checking one can make the server ask other servers.

6. **What a passkey sign-in gives.** The same session as the Nostr sign-in, made by `finalizeAuthenticatedSession` for the
   owner's key. The session also remembers which passkey opened it, by its number and a random mark. Removing that passkey
   ends the sessions it opened at their next request. If `passkeys.json` can't be read, a session opened by a passkey doesn't stand.
   A relay or database connection that is already open may last until it closes. Admins sign in with their Nostr keys as
   before.
   - Turning the setting off ends those sessions for good, and so does a start with another owner or address. As the server
     starts, each passkey that doesn't count then gets a new mark. The passkey counts again once the setting, the owner or
     the address is back, and the person signs in again.
   - That step runs only at a start. The setting and the address can't change without one. The owner's key in the conf file
     can: if it is changed and put back while the server runs, a session that made no request in between still stands.
   - *Added on 2027-01-01 by ADR 0020:* when the owner's key can't be read at a start, no passkey gets a new mark. A missing conf file
     counts as one that can't be read. With passkeys off, every passkey gets a new mark as before, and a conf file that is read and
     names no owner counts as another owner.
   - The mark is there because a number can come again when `passkeys/` is deleted. A session of the passkey that had the
     number before doesn't match the new one.

7. **Adding and removing.** Adding another takes a fresh approval with a live passkey, and then the new passkey may be saved
   on this device or through a link for another device. Removing one takes a fresh approval too, tied to that one passkey.
   `node bin/passkey-link.js --list` and `--remove <n>` do the same on the host, also while the
   setting is off, so that a passkey can be removed before it is turned on again. An owner can have ten.
   - A fresh signature by the owner's Nostr key may remove one too, so an owner who has lost the device can end its access
     without the host. The text that is signed names the instance's address and the passkey to remove, and the server checks
     both. It is used once and leaves an audit line.
   - Removing the last one shows first which ways back are left.
   - *Added on 2027-01-01 by ADR 0020:* removing a passkey, however it is removed, also ends the access of every assistant it
     approved. In Settings the question before the removal names them, and the host's command says it in its closing
     sentence when the instance has a connector's key set.
   - A passkey that syncs is one passkey on many devices, so removing it for a lost phone removes it on all of them. The
     device still shows it until the person deletes it there.

8. **What a caller can learn.** The options for signing in name no passkey and are of the same form whether or not one exists.
   A refusal is one fixed answer. The exception is a removed passkey whose signature is good: its holder is told that it was
   removed. `/api/auth/status` says that passkeys are on only when they are. That is true of any install, so it doesn't say
   that this one is a brain.

9. **What the person reads.** No browser error name, HTTP number or raw message is shown. Each case has words of its own and a
   next step that works. A browser gives one answer for a cancelled approval and for a device with no passkey, so one
   message covers both.

10. **Files.** `<data folder>/passkeys/`, mode 0700, with files of mode 0600. `passkeys.json` is written whole and renamed into
    place. If it is there and can't be read, passkeys stop with a plain message, and the file is left as it is. For each
    passkey it holds the public key, id, counter, address, owner's key, random handle, mark, whether it can sync, where it is
    kept, the link it was made with, the passkey that approved it, and the dates it was added and last used.
    - The server alone writes `passkeys.json`. A removal is a file of its own in `passkeys/removed/`, which the server or the
      host's command makes, so the two never write over each other's work. A passkey counts only while it has no such file.
    - A saved passkey and a removal are flushed to the disk, with their folder, before the caller is told.
    - The device's handle for the owner is stored with each passkey, and a new one takes the handle of those before it.
    - The instance's own backup doesn't take this folder, so its restore changes no passkey.
    - Any other backup leaves `passkeys/` out, and a restore never writes it. A restore into a new instance therefore starts with
      no passkey, and the owner signs in with the Nostr key or asks for a link.
    - A copy of the whole data folder, made by hand, does hold it. Putting one back would bring back a passkey removed since,
      and the instance can't tell. The guide to restoring such a copy says to delete `passkeys/` first.

11. **The audit files.** `passkeys/audit.log` has a line for each link made, setup, sign-in and removal, with the time, a short
    passkey number, the number of the passkey that approved it, and a plain reason. Refusals go to `passkeys/refused.log`, a
    few a minute at most. Each file has a size limit of its own, so refusals never take the room of the other lines. They
    hold times and nothing of what is in the instance, and never a link, a challenge, an answer or a full id. A setup whose line can't be written is refused. A sign-in
    or a removal goes ahead and logs a warning.

12. **No lockout and no per-caller limit.** A link and a challenge are 32 random bytes, so counting tries adds nothing. A lockout
    would let strangers shut the owner out. The routes refuse a body larger than an answer can be.

## What a passkey doesn't show

The device's window names the site and never says what is being approved. The page says it, and the server ties the approval to
it, so the person relies on the page for the words. An extension's window does show the text it signs.

## The library

`@simplewebauthn/server` 14.2.1, MIT licence, released 2026-12-15, one maintainer, ten direct dependencies. It has one published
advisory (GHSA-6hxq-p678-4hr2, low, on attestation certificates), fixed in 13.3.2. Version 14 needs Node 22, which the image and
CI run. The root `package.json` says Node 18 or later and would say 22. The version is pinned.

## Consequences

- An owner can sign in on a device that has no Nostr extension.
- Pages that ask the extension to sign something still need it.
- An instance at a bare IP address, or at a host name with a port, can't use passkeys.
- Whoever can write to the data folder can add a passkey. They can already change the owner's key.
- **Trying it on a real phone** takes one hosted test instance with the setting on, because a phone can't open another machine's
  `localhost`. That is a change to that instance's settings and is made apart from this work.
- Not tested: Android, approving on one device for another, and password managers other than the browser's and the system's.
- **Later:** passkeys for the MCP server's pages (for hosted brains, ADR 0020 puts that approval on the brain), telling a device to
  drop a removed passkey, and accepting another signer as
  proof of the site. Such a signer would have to prove the site, the one request, that it is fresh, and the owner.
- **Firmware reinstall required?** No.

## Implementation notes

Each part can be replaced alone.

- **`src/lib/passkeys/setting.js`:** the setting, the one address, the start-up lines.
- **`src/lib/passkeys/verify.js`:** the only file that loads the library.
- **The pages (story 36):** `ui/src/utils/passkeys.js` asks the device, and `src/lib/passkeyPages.js` reads the server's answers.
  The words are in `src/lib/brainHomeWords.js`. The sign-in page always wears Linen or Kilim, so its second button is
  drawn in those two sheets, and `styles.css` has no rule for it.
- **`src/lib/passkeys/store.js`:** `passkeys.json`, behind an interface with a contract test.
- **`src/lib/passkeys/link.js`:** makes and checks a link. The command and the page use the same one.
- **`src/lib/passkeys/audit.js`:** the audit files.
- **`src/api/auth/passkeys.js`:** the routes under `/api/auth/passkey/`.
- **`src/lib/passkeys/index.js`:** what the server does with them as it starts, called by `src/app.js`.
- **`src/middleware/auth.js`:** the session remembers its passkey.
- **New `src/middleware/loadSession.js`:** the one place that loads a session. It drops one whose passkey no longer stands. The
  read-access gate, the routes and the check route that the web server asks all load sessions through it.
- **`src/lib/readAccess.js`, `src/middleware/routeAccess.js`:** the sign-in and link routes, each as one method and
  one exact path with its reason. Listing, adding and removing are `owner-only`. Every entry has a `when`, and neither list has
  the entry while passkeys are off. A caller then gets the answer of a path that isn't there.
- **Tests:** a stand-in authenticator in `test/helpers/`, over the real app. It covers each check failing alone, two instances on
  `localhost` with different ports, and a new process on the same data folder. A sweep shows that a session whose passkey was
  removed gets a stranger's answer on every route. With the setting off, the list of open paths answers as before. A browser
  run with a virtual authenticator
  isn't part of CI.

## Out of scope

- An owner with no Nostr key.
- Passkeys for admins and guests.
- Sending a link by email.
- Turning the setting on for hosted brains.
