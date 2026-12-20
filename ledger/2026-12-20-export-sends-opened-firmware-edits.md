# With firmware safety off, export nostr can sign and send an edited firmware element

**Id:** 2026-12-20-export-sends-opened-firmware-edits
**Type:** bug (latent: it needs firmware safety off and an export nostr run; decide which way it should go)
**Opened:** 2026-12-20 (story firmware-safety-switch #2, review round 1 finding 1; ADR firmware-safety-switch/0002 Amendment 2 item 2)
**Status:** OPEN
**Done:** —

With firmware safety off, the owner's or an admin's agent can rename firmware's element, or change a section that only its json tag holds. The node then differs from its letter, and update-node answers `letterOutOfDate`. Firmware's elements are the assistant's kind-39999 letters, and export nostr's `classOf` has no firmware test. So `export nostr` with scope `node`, `graph` or `everything` would sign the edited element under the assistant's key and put it into the instance's own relay, and, unless the publish switch is set to local-only, send it to the outside relays too. Nothing holds back the owner's own export: local-only keeps the letter off outside relays only, and the protected concepts hold back only a guarded caller's export (an admin's), never the owner's or a local caller's.

Story firmware-safety-switch #2 puts publishing firmware edits out of scope and leaves this path as it is. Decide one of:
- export nostr leaves firmware's elements out (a firmware test in `classOf`, answering a reason of its own);
- or sending the owner's firmware edits is fine, and the docs say so.

**Pointer:** `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md`, Amendment 2 item 2; `src/operations/catalog/export/_letters.js` `classOf`; `src/operations/catalog/export/nostr.js` (`heldOf`, and the local-only branch); `src/operations/protected.js` `isGuarded`; `src/operations/catalog/graph/update-node.js` (`letterOutOfDate`).
