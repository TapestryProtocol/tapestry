'use strict';
/**
 * The firmware lock on a deletion event (kind 5): which nodes it names, and whether one of them is locked (ADR
 * firmware-safety-switch/0006 Decision 2). strfry/publish asks it for the assistant's own deletions, and the zip import
 * and event-update through src/lib/importEventLock.js.
 *
 *   deletionLockRefusal(event, { read, scanIds })  → null, or { status, code, message }: 409 with a firmware lock's code
 *     when the event names, by address (an a tag) or by event id (an e tag), a node the firmware lock holds, or when
 *     neither the graph nor the relay can say what an event id names; 400 when a target isn't text. Null for any other
 *     kind.
 *
 * `read(cypher, params)` reads the graph and `scanIds(ids)` answers the relay's events with those ids. The caller loads
 * the installed firmware first (src/lib/routeFirmware.js's load).
 */

const firmwareLock = require('./routeFirmwareLock');

const DELETION_KIND = 5;
const NODES_BY_ID = 'MATCH (n:NostrEvent|TapestryNode) WHERE n.id IN $ids OR n.uuid IN $ids RETURN DISTINCT n.uuid AS uuid';

async function deletionLockRefusal(event, { read, scanIds }) {
  if (!event || Number(event.kind) !== DELETION_KIND) return null;
  const addresses = [];
  const ids = [];
  for (const t of Array.isArray(event.tags) ? event.tags : []) {
    if (!Array.isArray(t) || (t[0] !== 'a' && t[0] !== 'e')) continue;
    if (typeof t[1] !== 'string' || !t[1]) {
      return { status: 400, code: 'invalid-event', message: 'Deletion tag target must be a string' };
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
  const err = firmwareLock.addressesLockRefusal(addresses);
  return err ? { status: 409, code: err.code, message: err.message } : null;
}

module.exports = { DELETION_KIND, deletionLockRefusal };
