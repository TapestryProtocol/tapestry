# ADR 0006: Per-call internal install mark and firmware locks on write routes

**Status:** Proposed (maintainers accept this record in a change of its own; merging the PR that adds it does not accept it)
**Date:** 2026-12-23

## Context

`POST /api/firmware/install` runs the two-pass firmware installer (`src/firmware/install.js`) in-process by calling older Express routes through `createInternalBridge(app)`. Those routes also accept requests outside an install and must enforce the firmware safety switch and the installed-firmware record lock.

A module-wide flag (such as `_internalMode` or `src/firmware/inFlight.js`) cannot separate the install's own in-process route calls from an outside HTTP request arriving at the same time, and request headers, body fields, query parameters, cookies, and session values do not identify an in-process install call.

## Decision

1. **Per-call in-memory install mark.**
   `src/lib/routeFirmwareLock.js` holds a private `WeakSet` (`INSTALL_REQUESTS`) keyed strictly by the Express request object's identity in process memory.
   - `markInstallRequest(req)` adds a single synthetic request object and returns an idempotent `unmark()` function.
   - `isInstallRequest(req)` returns `true` only while that exact request object is in `INSTALL_REQUESTS`. It never reads headers, body fields, query parameters, cookies, sessions, `_internalMode`, or `src/firmware/inFlight.js`.
   - Only `createInternalBridge(app)` in `src/firmware/install.js` (and `handleApplyEnumerations` when forwarding an already-marked install request to its internal `handleSaveSchema` helper) marks a synthetic request right before dispatch and calls `unmark()` as soon as the response settles or throws.
   - `handleFirmwareInstall` binds each install's bridge inside an `AsyncLocalStorage` store (`bridgeStore`) so two concurrent installs do not overwrite or clear each other's bridge.
   - Running `node src/firmware/install.js` directly from another process cannot carry the in-memory mark; when firmware safety is on (and `--dry-run` is not set), the CLI exits before its first write with a plain message pointing to `POST /api/firmware/install` and `lifecycle seed-firmware`. With firmware safety off, the CLI runs.

2. **Routes checking the mark and locks.**
   `POST /api/normalize/create-element`, `POST /api/normalize/create-concept`, `POST /api/normalize/save-schema`, `POST /api/strfry/publish`, `POST /api/neo4j/event-update`, `POST /api/io/imports/:tempId/execute`, and `POST /api/neo4j/query` all check the firmware lock through `src/lib/routeFirmwareLock.js` before writing, letting only requests carrying the in-memory install mark pass while firmware safety is on.
   - `POST /api/normalize/create-element` checks the landing address before signing or writing: the installed-firmware record is refused with safety on and off, firmware nodes follow the switch, and new ordinary elements (including inside firmware concepts) remain allowed.
   - `POST /api/normalize/create-concept` checks the header and all seven core node landing addresses before the first write, and `POST /api/normalize/save-schema` checks the concept header, JSON schema node (and landing address), and primary property node (and landing address) before writing; firmware concepts refuse with `firmware-concept` and firmware non-header nodes refuse with `firmware-node`.
   - `POST /api/strfry/publish` checks the address each `d` tag names for assistant-authored replaceable events on both the server-signed (`signAs: 'assistant'`) and pre-signed (`signAs: 'client'`) paths before publishing to strfry, and refuses assistant-authored kind-5 deletions targeting firmware nodes (safety on) or the installed-firmware record (safety on and off) by address (`a` tag) or event id (`e` tag). A deletion's target is an event id, 64 hex characters in small letters, or an address, `kind:author:d`; any other form answers 400. The assistant's request to vanish (kind 62) names everything it wrote, the installed-firmware record included, so it is refused with safety on and off. An event in the assistant's name whose `a`, `b` or `e` tag holds the record's address is refused too. Ordinary events, and events by other authors, are published.
   - `POST /api/io/imports/:tempId/execute` and `POST /api/neo4j/event-update` ask one function, `importEventRefusal` in `src/lib/importEventLock.js`, before they write an event, whoever its author is. The zip import asks before it publishes an item, so one answer decides what the relay gets and what the graph gets. An event is refused when:
     - its landing address, by any of its `d` tags, a node that holds its event id, or a node that holds one of the tag nodes it would write is locked;
     - a `b` tag makes a link that the link lock refuses;
     - an `a` tag names the installed-firmware record, or an `e` tag names the record by event id, with safety on and off. An `a` or `e` tag that names another firmware node is an ordinary reference and goes in;
     - an `e` tag holds the address of a locked node, or of its tag node, where an event id belongs;
     - it is the assistant's kind-5 deletion of a locked node, or its request to vanish, by the same check as `strfry/publish` (`src/lib/firmwareDeletionLock.js`);
     - the assistant's public key can't be read (`firmware-check-unavailable`), since no address can then be told to be firmware's.
   - Both routes take only events whose tag values and content are text, so the value a check reads is the value that is written. An event's id and author are 64 hex characters in small letters and its kind is from 0 to 65535, as Nostr defines them; any other is malformed, and is not published. An event with an empty `d` tag is ordinary.
   - `POST /api/normalize/set-b-tag` imports the event it signs with the same importer, so it asks for the same shape first (`unsignedEventError` in `src/lib/routeFirmwareLock.js`). A node with no `d` tag, or a tag value that isn't text, answers 400 with `invalid-event` before anything is signed, published or written. It then asks `tagsLockRefusal`, the part of `importEventRefusal` about an event's `a`, `b` and `e` tags, for every tag of the event, so one link gets one answer from the three routes. Taking a `b` tag out asks about the tags that stay.
   - `POST /api/concept/:handle/b-append`, `POST /api/dictionaries/concepts/edit` and `POST /api/dictionaries/concepts/resync` publish tags and make no link in the graph. They refuse a tag that holds the installed-firmware record's address, with safety on and off, before they sign. The sharing exception for core concept headers (ADR 0005) stays as it is.
   - `event-update` also checks the address it is asked for, and the other holders of the tag nodes it deletes.
   - The zip import checks each item before writing to strfry or Neo4j, skips locked items while importing ordinary items, and enforces the label lock in phase 2 and the link lock in phases 2 and 3. In phase 3 a tag node counts as the node that holds it. The answer lists refused items and links under `refused`. It lists every other relationship it leaves out under `skippedRelationships`, with its reason: a slug, uuid or type that isn't text, a slug no imported word gives a uuid for, a type that can't be a type's name, an end the graph doesn't hold, a word that isn't a graph, or a graph that didn't answer. One relationship left out doesn't stop the others; a malformed item, or one whose check can't be made, is `failed`, and the others go on.

3. **Raw queries on `POST /api/neo4j/query`.**
   Arbitrary Cypher cannot be inspected node by node, so `POST /api/neo4j/query` refuses queries matching its `WRITE_KEYWORDS` check whenever firmware safety is on and the request does not carry the internal install mark; reads remain unchanged.

## Modularity and Cost

- **Replaceability:** `markInstallRequest` and `isInstallRequest` in `src/lib/routeFirmwareLock.js` are the single implementation of the mark, and every route lock checks them in one module. Replacing the older install route with `lifecycle seed-firmware` removes `createInternalBridge` and the `WeakSet` cleanly without touching individual routes' lock semantics.
- **Cost:** One `WeakSet` lookup per write request, and no lock query for a marked install request. The zip import and `event-update` read the graph two to four times for each event they write, `set-b-tag` twice more for an event with an `e` tag, and `event-update` once more for the tag nodes it deletes. A deletion by event id also asks the relay.

## Consequences

- `POST /api/firmware/install` runs end to end with firmware safety on across empty, installed, edited (`undoFirmwareEdits` and `keepFirmwareEdits`), and unlisted graphs while concurrent outside requests to these routes meet the lock.
- A route that publishes an event and then writes the graph does not undo the first when the second fails. A ledger row holds that debt: `ledger/2026-12-25-publish-then-graph-write-stops-half-way.md`.
- Running `node src/firmware/install.js` from a separate process requires turning firmware safety off or using `POST /api/firmware/install` / `lifecycle seed-firmware`.
