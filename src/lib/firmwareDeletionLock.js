'use strict';
/**
 * The firmware lock on an event that asks for others to be deleted: which nodes it names, and whether one of them is
 * locked (ADR firmware-safety-switch/0006 Decision 2). strfry/publish asks it for the assistant's own, and the zip import
 * and event-update through src/lib/importEventLock.js.
 *
 *   asksDeletion(event)  whether the event is a deletion (kind 5) or a request to vanish (kind 62)
 *   deletionLockRefusal(event, { read, scanIds })  → null, or { status, code, message }: 409 with a firmware lock's code
 *     when a deletion names, by address (an a tag) or by event id (an e tag), a node the firmware lock holds, or when
 *     neither the graph nor the relay can say what an event id names; 400 when a target isn't in the form Nostr gives
 *     it. A request to vanish names everything its author wrote, the installed-firmware record included, so it is
 *     refused as a write to the record is. Null for any other kind.
 *
 * `read(cypher, params)` reads the graph and `scanIds(ids)` answers the relay's events with those ids. The caller loads
 * the installed firmware first (src/lib/routeFirmware.js's load).
 */

const firmwareLock = require('./routeFirmwareLock');

const DELETION_KIND = 5;
const VANISH_KIND = 62;
/** A deletion's targets: an address `kind:author:d`, and an event id. Hex is in small letters, as in every event. */
const TARGET_FORMS = { a: /^(0|[1-9]\d{0,4}):[0-9a-f]{64}:/, e: /^[0-9a-f]{64}$/ };
const NODES_BY_ID = 'MATCH (n:NostrEvent|TapestryNode) WHERE n.id IN $ids OR n.uuid IN $ids RETURN DISTINCT n.uuid AS uuid';

const locked = (err) => (err ? { status: 409, code: err.code, message: err.message } : null);

function asksDeletion(event) {
  return Boolean(event) && [DELETION_KIND, VANISH_KIND].includes(Number(event.kind));
}

async function deletionLockRefusal(event, { read, scanIds }) {
  if (!asksDeletion(event)) return null;
  if (Number(event.kind) === VANISH_KIND) {
    return locked(firmwareLock.addressesLockRefusal([require('./installedFirmware').listAddress()]));
  }
  const addresses = [];
  const ids = [];
  for (const t of Array.isArray(event.tags) ? event.tags : []) {
    if (!Array.isArray(t) || (t[0] !== 'a' && t[0] !== 'e')) continue;
    if (typeof t[1] !== 'string' || !TARGET_FORMS[t[0]].test(t[1])) {
      return { status: 400, code: 'invalid-event', message: 'A deletion names an event by its id (64 hex characters in small letters) or by its address (kind:author:d)' };
    }
    (t[0] === 'a' ? addresses : ids).push(t[1]);
  }
  if (ids.length) {
    // Each source can know an event the other doesn't, so both are asked, and one answer is enough to go on.
    const [graph, relay] = await Promise.allSettled([read(NODES_BY_ID, { ids }), scanIds(ids)]);
    if (graph.status === 'rejected' && relay.status === 'rejected') {
      return { status: 409, code: 'firmware-check-unavailable', message: 'Could not verify which events this deletion targets. Nothing was published.' };
    }
    for (const row of graph.value || []) addresses.push(row.uuid);
    for (const ev of relay.value || []) addresses.push(firmwareLock.eventLandingAddress(ev, ev.pubkey), ev.id);
  }
  return locked(firmwareLock.addressesLockRefusal(addresses));
}

module.exports = { asksDeletion, deletionLockRefusal };
