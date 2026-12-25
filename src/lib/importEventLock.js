'use strict';
/**
 * The firmware lock on what importing a Nostr event writes (ADR firmware-safety-switch/0006 Decision 2). The zip import
 * (src/api/io.js) and event-update (src/api/neo4j/eventSync.js) both ask here, so there is one place to change a check.
 * It mirrors what buildImportCypher writes from an event: a node at its address, a tag node per tag, and the links its
 * a, b and e tags make.
 *
 *   importEventRefusal(event, target, { req, read, scanIds, assistant })
 *     `target` is importEventTarget(event), valid. → null, or { status, code, message }. Refused:
 *       - a landing address, or a node already holding the event's id, that is locked;
 *       - a tag node the event would write, or its id, that belongs to a locked node;
 *       - a b tag whose link is locked;
 *       - an a tag that names the installed-firmware record, or an e tag that names it by event id. Those that name
 *         another firmware node are ordinary references;
 *       - an e tag that holds the address of a locked node, or of its tag node, in place of an event id;
 *       - a deletion by `assistant` that names a locked node (src/lib/firmwareDeletionLock.js).
 *     `assistant` is the assistant's public key. With none, no address can be told to be firmware's, so every event is
 *     refused with firmware-check-unavailable.
 *   graphLinkLock(read, uuids)
 *     → (from, to, type) => the refusal of a link between two of `uuids`, or null. A tag node counts as the node that
 *     holds it, and a HAS_TAG link counts as a change to both ends.
 *
 * Both answer null for the server's own firmware install. The caller loads the installed firmware first
 * (src/lib/routeFirmware.js's load). `read(cypher, params)` reads the graph.
 */

const firmwareLock = require('./routeFirmwareLock');
const { classifyBValue } = require('./bValueForms');
const { deletionLockRefusal } = require('./firmwareDeletionLock');

const NODES_AT = 'MATCH (n:NostrEvent|TapestryNode) WHERE n.id = $id OR n.uuid = $id OR n.uuid = $uuid RETURN DISTINCT n.uuid AS uuid';
const NODES_REFERENCED = 'MATCH (n:NostrEvent|TapestryNode) WHERE n.id IN $refs RETURN DISTINCT n.uuid AS uuid';
const TAG_OWNERS = 'MATCH (owner:NostrEvent|TapestryNode)-[:HAS_TAG]->(t:NostrEventTag) WHERE t.uuid IN $uuids RETURN DISTINCT t.uuid AS tag, owner.uuid AS owner';

/** The form of a node's address, `kind:author:d`. An event id never has it. */
const ADDRESS = /^\d+:/;

const refused = (err) => (err ? { status: 409, code: err.code, message: err.message } : null);

/** The first of `addresses` that is the installed-firmware record, refused; or null. */
function recordRefusal(addresses) {
  const { installedRecordRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  for (const address of addresses) {
    const err = installedRecordRefusal(address, { onCode: 'firmware-node', input: null });
    if (err) return err;
  }
  return null;
}

/** The links and nodes the event's own tags name, checked by the value buildImportCypher writes. */
function referenceRefusal(event, target) {
  for (const [name, value, type] of event.tags) {
    if (!value) continue;
    let err = null;
    if (name === 'a') err = recordRefusal([value]);
    else if (name === 'e' && ADDRESS.test(value)) err = firmwareLock.addressesLockRefusal([value]);
    else if (name === 'b' && ['a-tag', 'event-id'].includes(classifyBValue(value))) {
      err = firmwareLock.linkLockRefusal(target.uuid, value, type === 'inherit' ? 'INHERITS_FROM' : 'REFERENCES');
    }
    if (err) return err;
  }
  return null;
}

async function importEventRefusal(event, target, { req = null, read, scanIds, assistant = null }) {
  if (firmwareLock.isInstallRequest(req)) return null;
  if (!assistant) {
    return { status: 409, code: 'firmware-check-unavailable', message: 'Could not read the Tapestry Assistant pubkey to verify firmware safety. Nothing changed.' };
  }
  if (target.pubkey === assistant) {
    const deletion = await deletionLockRefusal(event, { read, scanIds });
    if (deletion) return deletion;
  }
  const byValue = firmwareLock.addressesLockRefusal([target.uuid]) || referenceRefusal(event, target);
  if (byValue) return refused(byValue);

  const held = await read(NODES_AT, { id: target.id, uuid: target.uuid });
  const onNode = firmwareLock.addressesLockRefusal(held.map((r) => r.uuid));
  if (onNode) return refused(onNode);

  // An e tag's value and the event's id each become a node's uuid, so neither may be a locked node's tag node.
  const refs = event.tags.filter((t) => t[0] === 'e' && t[1]).map((t) => t[1]);
  const owners = await read(TAG_OWNERS, { uuids: [...target.tagUuids, target.id, ...refs] });
  const onTags = firmwareLock.addressesLockRefusal(owners.map((r) => r.owner).filter((uuid) => uuid !== target.uuid));
  if (onTags) return refused(onTags);

  if (!refs.length) return null;
  const referenced = await read(NODES_REFERENCED, { refs });
  return refused(recordRefusal(referenced.map((r) => r.uuid)));
}

async function graphLinkLock(read, uuids, { req = null } = {}) {
  if (firmwareLock.isInstallRequest(req)) return () => null;
  const holders = new Map();
  for (const { tag, owner } of await read(TAG_OWNERS, { uuids })) holders.set(tag, [...(holders.get(tag) || []), owner]);
  return (from, to, type) => {
    const fromAddresses = [from, ...(holders.get(from) || [])];
    const toAddresses = [to, ...(holders.get(to) || [])];
    for (const a of fromAddresses) {
      for (const b of toAddresses) {
        const err = firmwareLock.linkLockRefusal(a, b, type);
        if (err) return refused(err);
      }
    }
    return type === 'HAS_TAG' ? refused(firmwareLock.addressesLockRefusal([...fromAddresses, ...toAddresses])) : null;
  };
}

module.exports = { importEventRefusal, graphLinkLock };
