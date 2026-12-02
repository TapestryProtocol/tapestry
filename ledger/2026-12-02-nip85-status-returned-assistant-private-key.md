# The public GET /api/get-nip85-status answered with a person's assistant private key, not only its public key

**Id:** 2026-12-02-nip85-status-returned-assistant-private-key
**Type:** bug
**Opened:** 2026-12-02 (owner-assistant passive step checks; fixed in the hotfix lane, PRs #237–#240)
**Status:** OPEN
**Done:** —

A passive check of the owner-assistant steps on david.tapestry.ninja, staging.brainstorm.world and tapestry.brainstorm.world found that `GET /api/get-nip85-status?pubkey=` put the whole stored key record under `data.customer.relayKeys`: the private key (`privkey`, `nsec`) as well as `pubkey` and `npub`. The route needs no sign-in (the sign-up, about and customer pages read it), so anyone who knew a person's pubkey could read their assistant's private key.

Cause: `CustomerManager.getCustomerRelayKeysStatus` (`src/utils/customerManager.js`) returned the record from `getCustomerRelayKeys` as it was, and `getNip85Status` spread it into the answer. The spread dates to `74797d3d1` (2025-08-06). The route was public before it was marked PUBLIC_READ in `151e39fbe` (2026-10-10), so the exposure runs from 2025-08-06 to the fix.

Scope: every person with an assistant on an instance running that code, and on david.tapestry.ninja the owner's own assistant too. tags.brainstorm.world and magic-carpet.brainstorm.world had no customers and no owner's assistant when checked, so nothing was there to read.

Fix (hotfix lane, operator present; reviewed before merge by a fresh reviewer): `getCustomerRelayKeysStatus` now returns the public half only, `relayKeys: { pubkey, npub }`. Every page that reads the answer reads only `relayKeys.pubkey`, so nothing else changes. New stack-free suite `test/nip85-status-response.test.js` (registered in `test/registry.js`): no private key in the route's answer or the helper's, the answer still names the assistant by exactly `pubkey` and `npub`, and a person with no assistant still gets none. The owner-only `get-customer-relay-keys` route still returns the full record, as backup and restore need.

Shipped 2026-12-02 and checked from outside by field names only:
- staging, #237 (`c4eb65874`, `ec06d5ea7`)
- main, #238 (tapestry.brainstorm.world and david.tapestry.ninja)
- feat/tags, #239 (tags.brainstorm.world)
- feature-magic-carpet, #240 (magic-carpet.brainstorm.world). That branch has no deploy-safety endpoint, so its safe-to-merge check could not answer, and the merge went ahead on the owner's explicit decision.

Still open, which is why this row stays OPEN:
1. Read the instances' access logs for calls to the route during the window, to learn whether any key was actually read and whose.
2. Each key the route exposed is still in use: the fix stops further reads but does not undo past ones. Nothing exists yet to replace an assistant's key, so that needs a design first. David's own assistant on david.tapestry.ninja is the one known to have been read (by the passive check itself), and its key now sits in a session transcript on the operator's machine.
3. OPEN.md row 164 is a separate place assistant keys appear in plain text (`createAllCustomerRelays.js` writes and logs them).

**Pointer:** `src/utils/customerManager.js` (`getCustomerRelayKeysStatus`); `test/nip85-status-response.test.js`; PRs #237, #238, #239 and #240 in TapestryProtocol/tapestry.
