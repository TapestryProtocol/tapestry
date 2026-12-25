'use strict';
/**
 * The firmware lock on what importing a Nostr event writes (ADR firmware-safety-switch/0006 Decision 2). The zip import
 * (src/api/io.js), event-update (src/api/neo4j/eventSync.js) and set-b-tag (src/api/normalize/index.js) ask here, so
 * there is one place to change a check. The zip import asks before it publishes an item, so its answer holds for the
 * relay and the graph alike.
 * It mirrors what buildImportCypher writes from an event: a node at its address, a tag node per tag, and the links its
 * a, b and e tags make.
 *
 *   importEventRefusal(event, target, { req, read, scanIds, assistant })
 *     `target` is importEventTarget(event), valid. → null, or { status, code, message }. Status 400, invalid-event, for
 *     an id, author or kind that isn't in the form Nostr gives it, so the graph and a relay read the same event. Refused:
 *       - a landing address, by any of its d tags, or a node already holding the event's id, that is locked;
 *       - a tag node the event would write, or its id, that belongs to a locked node;
 *       - a b tag whose link is locked;
 *       - an a tag that names the installed-firmware record, or an e tag that names it by event id. Those that name
 *         another firmware node are ordinary references;
 *       - an e tag that holds the address of a locked node, or of its tag node, in place of an event id;
 *       - a deletion by `assistant` that names a locked node, or its request to vanish (src/lib/firmwareDeletionLock.js).
 *     `assistant` is the assistant's public key. With none, no address can be told to be firmware's, so every event is
 *     refused with firmware-check-unavailable.
 *   tagsLockRefusal(tags, uuid, read)
 *     The part of that about an event's a, b and e tags, for the event of the node at `uuid`. → null, or as above. A route
 *     that signs an event asks it before it signs.
 *   graphLinkLock(read, uuids)
 *     → (from, to, type) => the refusal of a link between two of `uuids`, or null. A tag node counts as the node that
 *     holds it, and a HAS_TAG link counts as a change to both ends.
 *
 * importEventRefusal and graphLinkLock answer null for the server's own firmware install. The caller loads the installed firmware first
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

const HEX64 = /^[0-9a-f]{64}$/;
const HIGHEST_KIND = 65535;

/** Why the event's id, author or kind isn't in the form Nostr gives it, or null. */
function formError({ id, pubkey, kind }) {
  if (!HEX64.test(id)) return 'Event id must be 64 hex characters in small letters';
  if (!HEX64.test(pubkey)) return 'Event pubkey must be 64 hex characters in small letters';
  if (kind < 0 || kind > HIGHEST_KIND) return `Event kind must be from 0 to ${HIGHEST_KIND}`;
  return null;
}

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

/** The links and nodes that `tags` of the event at `uuid` name, checked by the value buildImportCypher writes. */
function referenceRefusal(tags, uuid) {
  for (const [name, value, type] of tags) {
    if (!value) continue;
    let err = null;
    if (name === 'a') err = recordRefusal([value]);
    else if (name === 'e' && ADDRESS.test(value)) err = firmwareLock.addressesLockRefusal([value]);
    else if (name === 'b' && ['a-tag', 'event-id'].includes(classifyBValue(value))) {
      err = firmwareLock.linkLockRefusal(uuid, value, type === 'inherit' ? 'INHERITS_FROM' : 'REFERENCES');
    }
    if (err) return err;
  }
  return null;
}

/** The other nodes that hold one of the tag nodes at `uuids`, checked against the node lock. */
async function tagOwnersRefusal(uuids, uuid, read) {
  const owners = await read(TAG_OWNERS, { uuids });
  return refused(firmwareLock.addressesLockRefusal(owners.map((r) => r.owner).filter((owner) => owner !== uuid)));
}

async function tagsLockRefusal(tags, uuid, read) {
  const byValue = referenceRefusal(tags, uuid);
  if (byValue) return refused(byValue);
  // An e tag's value becomes a node's uuid, so it may not be a locked node's tag node.
  const refs = tags.filter((t) => t[0] === 'e' && t[1]).map((t) => t[1]);
  if (!refs.length) return null;
  const onTags = await tagOwnersRefusal(refs, uuid, read);
  if (onTags) return onTags;
  const referenced = await read(NODES_REFERENCED, { refs });
  return refused(recordRefusal(referenced.map((r) => r.uuid)));
}

async function importEventRefusal(event, target, { req = null, read, scanIds, assistant = null }) {
  if (firmwareLock.isInstallRequest(req)) return null;
  if (!assistant) {
    return { status: 409, code: 'firmware-check-unavailable', message: 'Could not read the Tapestry Assistant pubkey to verify firmware safety. Nothing changed.' };
  }
  const invalid = formError(target);
  if (invalid) return { status: 400, code: 'invalid-event', message: invalid };
  if (target.pubkey === assistant) {
    const deletion = await deletionLockRefusal(event, { read, scanIds });
    if (deletion) return deletion;
  }
  const named = target.isReplaceable ? event.tags.filter((t) => t[0] === 'd').map((t) => `${target.kind}:${target.pubkey}:${t[1] || ''}`) : [];
  const onAddress = firmwareLock.addressesLockRefusal([target.uuid, ...named]);
  if (onAddress) return refused(onAddress);
  const onReferences = await tagsLockRefusal(event.tags, target.uuid, read);
  if (onReferences) return onReferences;

  const held = await read(NODES_AT, { id: target.id, uuid: target.uuid });
  const onNode = firmwareLock.addressesLockRefusal(held.map((r) => r.uuid));
  if (onNode) return refused(onNode);

  // The event's id becomes a node's uuid too, so it may not be a locked node's tag node either.
  return tagOwnersRefusal([...target.tagUuids, target.id], target.uuid, read);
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

module.exports = { importEventRefusal, tagsLockRefusal, graphLinkLock };
