# Test Plan: Story 35: The owner signs in with a passkey, the server's part

**Story:** `engineering-team/stories/security-auth-exposure/35-the-owner-signs-in-with-a-passkey.md`
**ADR:** `engineering-team/decisions/security-auth-exposure/0016-the-owner-signs-in-with-a-passkey.md`
**Date:** 2026-12-30
**State:** Planned before the code.

## Coverage map

Three suites: F is `test/passkey-files.test.js`, S is `test/passkey-sign-in.test.js`, C is `test/passkey-command.test.js`.

| Criterion | What is tested | Suite | Level |
|---|---|---|---|
| AC-1 | unset, empty and `off` give no address and no problem; a value nobody knows is a problem that doesn't print it | F | unit |
| AC-1 | with the setting off, each new route answers as a made-up path does, no folder is made and the library isn't loaded | S | integration |
| AC-1 | with the setting off, the status and sign-in answers and the list of open paths are what they were | S | integration |
| AC-2 | the address for each form of `DOMAIN_NAME`, and the reason for each that can't be used | F | unit |
| AC-2 | an answer made at another host, port, scheme, parent name or in a frame is refused, with and without the outer site named | S | integration |
| AC-2 | two instances on `localhost` with different ports refuse each other's passkeys | S | integration |
| AC-3 | a link is good once, until it runs out, until a newer one, for one owner and one address; only its hash is on disk | F | unit |
| AC-3 | two setups on one link at the same moment save one passkey; a cancelled setup leaves the link good | S | integration |
| AC-3 | the secret is in the command's output and in no log, answer or file | S, C | integration |
| AC-4 | a good answer gives the owner's session; one answer wrong in each single way gives the fixed refusal and no session | S | integration |
| AC-4 | an answer used twice, late, or for another purpose is refused | S | integration |
| AC-4 | a counter that doesn't rise is refused, also when two answers arrive together; a counter of zero passes | F, S | both |
| AC-5 | an answer without the person check is refused at setup, sign-in, adding, making a link and removing | S | integration |
| AC-6 | adding takes a passkey approval; an owner's session alone and a Nostr signature add nothing; the eleventh is refused | F, S | both |
| AC-7 | a passkey approval and a Nostr signature each remove the one passkey they name; either made for another passkey, or for another address, removes none | S | integration |
| AC-7 | a session whose passkey was removed gets a stranger's answer on every route, the web server's check route included | S | sweep |
| AC-7 | a session that asks nothing between the removal and a new passkey, made once the files are deleted, doesn't stand | F, S | both |
| AC-7 | a start with the setting off, another owner or another address ends the sessions for good, those that asked nothing meanwhile too; the passkey counts again after | F, S | both |
| AC-8 | after a change of owner or address the earlier passkeys and links don't count | F, S | both |
| AC-9 | the options and the refusals are equal with no passkey, one, and a removed one | S | integration |
| AC-10 | a new store on the same folder finds the passkeys; a damaged file is left as it is, and no passkey counts | F, S | both |
| AC-10 | a passkey, a use and a removal are flushed to the disk with their folder before the caller is told | F | unit |
| AC-11 | one line for each event; a word outside the lists is refused; refusals and the files stay within their limits; however many refusals there are, the other lines stay | F | unit |
| AC-11 | an added and a removed passkey's line, and both lists, name the passkey that approved it | F, S, C | both |
| AC-11 | a setup whose line can't be written is refused; a removal goes ahead | S | integration |
| AC-12 | the command makes, lists and removes, and the running server follows; while passkeys can't work it prints no link | C | integration |
| AC-13 | `docs/CONFIGURATION.md` names the setting and the command, and every new route is in the API document | S | structural |

## Test infrastructure

- `test/helpers/passkeyDevice.js`, a stand-in authenticator on Node's own `crypto`. A test sets the site, the flags, the counter
  and whether the passkey syncs, and can get any one of them wrong.
- The real app in a child process, with an in-memory session store, from `test/helpers/builtApp.js`.
- Every key is made for the run. All three suites are registered in `test/registry.js`.
- A run in Chrome with a virtual authenticator comes with the pages. It isn't part of CI.

## Mutations to try

| Break | The test that must fail |
|---|---|
| The setting's default is `on` | AC-1 |
| The port, the host or the frame isn't compared | AC-2, each alone |
| The link's life, its single use, its owner or the newer link's effect is dropped | AC-3, each alone |
| The person check isn't asked of the library | AC-5 |
| The waiting request isn't taken out before the checks | AC-4, used twice |
| The counter isn't looked at again as it is saved | AC-4, two together |
| A removal's file isn't read | AC-7 |
| The session isn't judged where it is loaded | AC-7, the sweep |
| The mark isn't compared, or the start gives no new one | AC-7, the files deleted; AC-7, the start |
| A refusal is written to `audit.log` | AC-11 |
| The HTTPS check is left out of the passkey routes | the test of its own |
| A damaged file is read as an empty one | AC-10 |
| A refusal gives its reason in the answer | AC-9 |
