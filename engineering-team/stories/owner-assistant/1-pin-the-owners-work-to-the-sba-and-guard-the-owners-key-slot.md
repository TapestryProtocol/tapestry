# Story 1: Pin the owner's work on their instance to the SBA, and guard the owner's key slot

**Status:** Approved
**Created:** 2026-11-28
**Type:** Feature

## Background

ADR [owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md) (Loom G5.9, accepted 2026-11-28) gives a Tapestry instance's owner a Tapestry Assistant of their own, apart from the instance's Second Brain Assistant (SBA). The owner's key will live where admins' and customers' keys live: in the SecureKeyStorage slot named by the owner's hex pubkey. Story 2 (Loom G5.9.b) will mint it on the owner's request and route the owner to it. This story is Loom G5.9.a, the ADR's story 1. It readies the instance so that story 2 moves only what the ADR moves, and so that the owner's key can't be lost once it exists.

Two things are wrong for that today.

- **Routing would move too much.** Some routes sign as "the signed-in person's assistant", and for the owner today that is the SBA. When story 2 routes the owner to their own key, these routes would start signing the owner's concepts and curation with it:
  - Dictionary new concept and edit concept;
  - DList curation: creating the curated header, and Update, which publishes curation copies, deletion requests for copies and the header's upgrade;
  - the My Assistant list-header dispositions: Submit as a Shared Concept, Keep private, and Wire to an external shared concept.

  The ADR's decision 2 keeps all of this with the SBA. The instance counts only SBA-written headers as its own, and the owner's curated headers, copies and Map entries are already the SBA's.
- **Nothing protects the owner's slot.** The key store doesn't refuse to overwrite a slot. Add New Customer would write a customer key into the owner's slot, and Delete Customer removes a customer's slot by default. The lifecycle backup carries only the SBA's key, so a restore would lose the owner's. A hot nsec is state no rebuild can reproduce (BIBLE §30).

Who is affected: every instance's owner, but not yet. With today's routing, nothing in this story changes what anyone sees or signs.

## User-facing description

As an instance's owner, when I later get a Tapestry Assistant of my own, I want the concepts and curated lists I make on my instance to stay the instance's, and my own assistant's key never to be overwritten, deleted or left out of a backup, so that splitting my assistant from the SBA loses nothing and moves only what was meant to move.

## Acceptance criteria

The "owner routed to their own key" state below is the one story 2 will create. Here it is set up in a fixture: the owner's slot holds a key, and the assistant lookup returns it for the owner.

- [ ] **AC-1: the owner's work stays the SBA's.** Given an instance where the owner is routed to a key of their own, when the owner signed in uses any of these, then every event published is signed by the SBA, never by the owner's own key:
  - Dictionary new concept;
  - Dictionary edit concept;
  - DList curation's header creation;
  - DList curation's Update: copies, deletion requests and the header upgrade;
  - each of the three My Assistant list-header dispositions.
- [ ] **AC-2: nothing else changes.**
  - With today's routing, each route in AC-1 signs with the same key as before, for the owner, an admin and a customer.
  - With the owner routed to a key of their own, an admin and a customer still sign with their own assistants on those routes.
  - A refusal for a person who has no assistant reads as it does today.
- [ ] **AC-3: Add New Customer refuses the owner.** When Add New Customer is asked to add the instance owner's pubkey, it is refused with a reason that says so, and the owner's slot is left exactly as it was, whether it holds a key or not.
- [ ] **AC-4: Delete Customer never removes the owner's slot.** Given a customer entry whose pubkey is the owner's (one added by hand before this story), when it is deleted, removing keys included, then the entry is gone and the owner's slot is left exactly as it was. Deleting any other customer removes their slot as today.
- [ ] **AC-5: the backup carries the owner's key.**
  - Given the owner's slot holds a key, a lifecycle backup carries it.
  - Restoring that backup onto an instance puts it back in the owner's slot, readable there with that instance's master key, beside the SBA's.
  - Nothing a backup or a restore reports, logs or returns contains private key material.
- [ ] **AC-6: a backup with no owner's key works as before.** Given the owner's slot is empty, a backup and its restore behave as they do today. Restoring a backup made before this story, which has no owner's key, leaves the restoring instance's owner slot untouched.

## Concepts touched

None. No concept, schema or firmware changes, and no wire format changes. The handles the owner's concepts and curation are published under stay `39998:<SBA>:<slug>`.

## Out of scope

- **Minting the owner's key, routing the owner to it,** and the owner-only page for the SBA's own events: story 2 (Loom G5.9.b).
- **Moving the owner's scores and Treasure Map:** story 3 (Loom G5.9.c).
- **The docs:** story 4, memo 141 on G5.9.
- **Backing up admins' and customers' keys** in the lifecycle backup. Only the owner's is added here, as the ADR asks.
- **An owner slot that already holds a customer key,** because the owner was added as a customer by hand. This story keeps that key safe (AC-4). Whether story 2 then treats it as the owner's assistant or refuses it is story 2's to decide.
- **Who may publish through the SBA:** ADR security-auth-exposure/0005's decision 3, and P-165.

## Open questions

None open. The ADR settled what stays with the SBA. Which code carries the pin is the Architect's.

## Deviations

- **The owner's key is checked before anything changes.** The restore's checks (`verifyForRestore` in `_common.js`) and the upload also check that a carried owner's key decrypts to the pubkey its manifest names, as they already do for the SBA's key. So a bad key is refused as `damaged-backup` or `not-a-backup` before the graph is touched. The ADR put the check only in `restoreOwnerAssistant`, which runs after the load; that check stays too.
- **How Delete Customer learns the slot was kept.** `removeCustomerSecureKeys` returns `'instance-owner'` when it keeps the owner's slot, and `deleteCustomer` sets `secureKeysKept` from that.
- **The restore compares owners ignoring case,** as `isInstanceOwner` does. It writes the slot under the owner's pubkey in lowercase.
- **The download's description** now names the optional file and says the archive also holds the owner's key.
- **Review round 1, Amendment 1's A2.** `restoreOwnerAssistant` now returns a list of warnings rather than one, since an unreadable slot and another owner's backup can each add one. It names the kept bytes with the safety backup's id, which every restore has. The fallback suffix `restore`, for a call with no id, is never reached by the job.

## Linked artifacts

- Decision: [ADR owner-assistant/0001](../../decisions/owner-assistant/0001-the-owner-gets-a-tapestry-assistant-of-their-own.md), Implementation notes, story 1
- Loom task: G5.9.a
- ADR: [owner-assistant/0002](../../decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md)
- Test plan: [1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.test-plan.md](1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.test-plan.md)
- Review: [reviews/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md](../../reviews/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md)
