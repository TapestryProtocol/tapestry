'use strict';
/**
 * Firmware safety lock helpers for older API routes (outside the operations catalog),
 * plus the per-call in-memory mark for the server's own firmware install bridge.
 *
 * Kept separate from src/lib/routeFirmware.js so routeFirmware.js preserves its exact 9-export
 * contract (ADR graph-operations-first-slice/0112 Decision 1).
 *
 *   markInstallRequest(req)                        mark a single in-process install bridge request; returns unmark()
 *   isInstallRequest(req)                          true only when `req` is currently in the in-memory WeakSet
 *   eventLandingAddress(event, pubkey?)            replaceable-event address `kind:pubkey:d-tag` or null
 *   eventAddresses(event, pubkey?)                 the address each of the event's d tags names
 *   importTagUuid(eventId, i, type)                the uuid an imported event's tag node gets at index i
 *   importEventTarget(event)                       shared target derivation & validation for event import
 *   unsignedEventError(template)                   why the event import wouldn't take `template` once signed, or null
 *   writeLockRefusal(namedAddress, event, opts)    refusal object or null across named + landing addresses
 *   addressesLockRefusal(addresses, opts)          refusal object or null across a list of target addresses
 *   linkLockRefusal(from, to, relType, opts)       refusal object or null for a link between two addresses
 *   refuseLockedNode(res, address, opts)           writes 409 if locked; returns true if refused
 *   refuseLockedWrite(res, namedAddress, ev, opts) writes 409 if named or landing address locked
 *   refuseLockedAddresses(res, addresses, opts)    writes 409 if any target address is locked
 *   refuseLockedLink(res, from, to, relType, opts) writes 409 if the link is locked
 *   refuseInstalledRecordWrite(res, named, ev, o)  installed-firmware record lock only
 *   recordReferenceRefusal(tags)                   refusal object or null when an a, b or e tag holds the record's address
 *   refuseRecordReference(res, tags, opts)         writes 409 for that; loads the reader only when one does
 *   refuseSharingWrite(res, named, ev, o)          record lock always; non-header nodes follow safety switch
 *   refuseNeo4jWrite(req, res)                     writes 409 for raw Cypher writes while firmware safety is on
 */

const reader = require('./installedFirmware');
const firmware = require('./routeFirmware');

/**
 * Per-call in-memory mark for requests dispatched by the server's own firmware install bridge
 * (src/firmware/install.js `createInternalBridge`). Keyed strictly by request object identity in
 * process memory: never read from headers, body, query, cookies, session, or module-wide flags.
 */
const INSTALL_REQUESTS = new WeakSet();

function markInstallRequest(req) {
  if (!req || typeof req !== 'object') return () => {};
  INSTALL_REQUESTS.add(req);
  let cleared = false;
  return function unmarkInstallRequest() {
    if (cleared) return;
    cleared = true;
    INSTALL_REQUESTS.delete(req);
  };
}

function isInstallRequest(req) {
  return !!(req && typeof req === 'object' && INSTALL_REQUESTS.has(req));
}

/**
 * Work out the replaceable-event address an unsigned or signed event will land on when signed by
 * `pubkey` (default: this instance's Tapestry Assistant): `kind:pubkey:first-d-tag`, or null.
 */
function eventLandingAddress(event, pubkey = null) {
  if (!event || typeof event !== 'object') return null;
  const kind = Number(event.kind);
  if (!Number.isInteger(kind)) return null;
  const tags = Array.isArray(event.tags) ? event.tags : [];
  const dTag = tags.find((t) => Array.isArray(t) && t[0] === 'd');
  if (!dTag || typeof dTag[1] !== 'string' || !dTag[1]) return null;
  const author = (typeof pubkey === 'string' && pubkey) || (typeof event.pubkey === 'string' && event.pubkey) || firmware.getTAPubkey();
  if (!author) return null;
  return `${kind}:${author}:${dTag[1]}`;
}

/** The address each d tag of `event` names. The first is where it lands; a route that publishes it checks them all. */
function eventAddresses(event, pubkey = null) {
  const tags = event && Array.isArray(event.tags) ? event.tags : [];
  return tags.filter((t) => Array.isArray(t) && t[0] === 'd')
    .map((t) => eventLandingAddress({ ...event, tags: [t] }, pubkey)).filter(Boolean);
}

/**
 * The uuid an imported event's tag node gets: the last 8 hex of the event's id, the tag's index and its type. The one
 * place it is worked out: the lock checks the tag nodes named here, and buildImportCypher and buildPruneCypher
 * (src/api/neo4j/eventSync.js) write and keep them (ADR community-reference/0035).
 */
function importTagUuid(eventId, i, type) {
  return `${eventId.slice(-8)}_${i}_${type}`;
}

/**
 * Derive and validate the target node and tag uuids for importing a Nostr event into Neo4j.
 * Shared by zip import (src/api/io.js) and buildImportCypher / buildPruneCypher / handleEventUpdate
 * (src/api/neo4j/eventSync.js) so the lock check and the write always agree on the exact target. Every tag is a list of
 * strings, as in a signed event, so the value a check reads is the value the import writes. A d tag may be empty.
 */
function importEventTarget(event) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    return { valid: false, error: 'Event must be an object' };
  }
  if (typeof event.kind !== 'number' || !Number.isInteger(event.kind)) {
    return { valid: false, error: 'Event kind must be an integer' };
  }
  if (typeof event.pubkey !== 'string' || !event.pubkey) {
    return { valid: false, error: 'Event pubkey must be a non-empty string' };
  }
  if (typeof event.id !== 'string' || !event.id) {
    return { valid: false, error: 'Event id must be a non-empty string' };
  }
  if (event.created_at !== undefined && (typeof event.created_at !== 'number' || !Number.isFinite(event.created_at))) {
    return { valid: false, error: 'Event created_at must be a finite number' };
  }
  if (!Array.isArray(event.tags)) {
    return { valid: false, error: 'Event tags must be an array' };
  }
  for (const t of event.tags) {
    if (!Array.isArray(t) || typeof t[0] !== 'string') {
      return { valid: false, error: 'Each event tag must be an array with a string name' };
    }
    if (!t.every((value) => typeof value === 'string')) {
      return { valid: false, error: `Every value of an event tag must be a string (tag "${t[0]}")` };
    }
  }
  if (event.content !== undefined && event.content !== null && typeof event.content !== 'string') {
    return { valid: false, error: 'Event content must be a string' };
  }
  const isReplaceable = event.kind >= 30000;
  let dTag = null;
  let uuid = event.id;
  let aTag = null;
  if (isReplaceable) {
    const dEntry = event.tags.find((t) => t[0] === 'd');
    if (!dEntry || typeof dEntry[1] !== 'string') {
      return { valid: false, error: 'Replaceable event requires a d tag with a string value' };
    }
    dTag = dEntry[1];
    uuid = `${event.kind}:${event.pubkey}:${dTag}`;
    aTag = uuid;
  }
  const tagUuids = [];
  for (let i = 0; i < event.tags.length; i++) {
    const t = event.tags[i];
    if (t[0]) tagUuids.push(importTagUuid(event.id, i, t[0]));
  }
  return {
    valid: true,
    isReplaceable,
    kind: event.kind,
    pubkey: event.pubkey,
    id: event.id,
    dTag,
    uuid,
    aTag,
    tagUuids,
  };
}

/**
 * Why importEventTarget would turn away the event a route is about to sign from `template` ({ kind, tags, content }), or
 * null. A route that imports what it signs asks this first, so an event the graph can't take is never signed or
 * published. The id and author are the signer's to give, so any text stands in for them here.
 */
function unsignedEventError(template) {
  const target = importEventTarget({ ...template, id: 'unsigned', pubkey: 'unsigned' });
  return target.valid ? null : target.error;
}

/**
 * Run the route firmware lock across a list of target addresses (all checked before first write).
 * Returns the first refusal object or null (never writes to `res`).
 */
function addressesLockRefusal(addresses, opts = {}) {
  const { req = null, ...rest } = opts || {};
  if (isInstallRequest(req)) return null;
  const { routeNodeLockRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  const seen = new Set();
  for (const addr of Array.isArray(addresses) ? addresses : []) {
    if (typeof addr !== 'string' || !addr || seen.has(addr)) continue;
    seen.add(addr);
    const err = routeNodeLockRefusal(addr, rest);
    if (err) return err;
  }
  return null;
}

/**
 * Run the route firmware lock on both `namedAddress` and every address the d tags of `event` name (when provided).
 * Returns the refusal object or null (never writes to `res`).
 */
function writeLockRefusal(namedAddress, event = null, opts = {}) {
  const { req = null, pubkey = null, ...rest } = opts || {};
  if (isInstallRequest(req)) return null;
  const addresses = [];
  if (typeof namedAddress === 'string' && namedAddress) addresses.push(namedAddress);
  addresses.push(...eventAddresses(event, pubkey));
  return addressesLockRefusal(addresses, rest);
}

/**
 * Run the route firmware link lock on a link between `fromAddress` and `toAddress`.
 * Returns the refusal object or null (never writes to `res`).
 */
function linkLockRefusal(fromAddress, toAddress, relType = null, opts = {}) {
  const { req = null } = opts || {};
  if (isInstallRequest(req)) return null;
  const { routeLinkLockRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  return routeLinkLockRefusal(fromAddress, toAddress, relType);
}

function membershipLockRefusal(setAddress, itemAddress, opts = {}) {
  const { req = null } = opts || {};
  if (isInstallRequest(req)) return null;
  const { routeMembershipLockRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  return routeMembershipLockRefusal(setAddress, itemAddress);
}

function sendLockRefusal(res, err) {
  res.status(409).json({ success: false, code: err.code, error: err.message });
  return true;
}

function refuseLockedNode(res, address, opts) {
  const { req = null, ...rest } = opts || {};
  if (isInstallRequest(req)) return false;
  const err = require('../operations/catalog/graph/_firmwareSafety').routeNodeLockRefusal(address, rest);
  if (!err) return false;
  return sendLockRefusal(res, err);
}

function refuseLockedWrite(res, namedAddress, event, opts) {
  const err = writeLockRefusal(namedAddress, event, opts);
  if (!err) return false;
  return sendLockRefusal(res, err);
}

function refuseLockedAddresses(res, addresses, opts) {
  const err = addressesLockRefusal(addresses, opts);
  if (!err) return false;
  return sendLockRefusal(res, err);
}

function refuseLockedLink(res, fromAddress, toAddress, relType, opts) {
  const err = linkLockRefusal(fromAddress, toAddress, relType, opts);
  if (!err) return false;
  return sendLockRefusal(res, err);
}

function refuseLockedMembership(res, setAddress, itemAddress, opts) {
  const err = membershipLockRefusal(setAddress, itemAddress, opts);
  if (!err) return false;
  return sendLockRefusal(res, err);
}

/**
 * Installed-firmware record lock alone (for routes that stay an exception to the firmware safety switch,
 * such as concept sharing): loads the installed-firmware reader only when the named or landing address
 * matches the reserved record address, then refuses with safety on or off.
 */
async function refuseInstalledRecordWrite(res, namedAddress, event = null, opts = {}) {
  const { req = null, pubkey = null } = opts || {};
  if (isInstallRequest(req)) return false;
  const { installedRecordRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  const addresses = [];
  if (typeof namedAddress === 'string' && namedAddress) addresses.push(namedAddress);
  addresses.push(...eventAddresses(event, pubkey));
  const recAddr = reader.listAddress();
  if (!recAddr || !addresses.includes(recAddr)) return false;
  await firmware.load();
  for (const addr of addresses) {
    const err = installedRecordRefusal(addr, { onCode: 'firmware-node', input: null });
    if (err) {
      return sendLockRefusal(res, err);
    }
  }
  return false;
}

/** The tag of `tags` whose a, b or e value is the installed-firmware record's address, or undefined. */
function recordReference(tags) {
  const recAddr = reader.listAddress();
  return recAddr ? (Array.isArray(tags) ? tags : []).find((t) => Array.isArray(t) && ['a', 'b', 'e'].includes(t[0]) && t[1] === recAddr) : undefined;
}

/**
 * The installed-firmware record's lock on the tags of an event that a route publishes in the assistant's name without
 * making the graph's links itself: a tag that names the record is refused, with safety on or off. The caller loads the
 * installed firmware first.
 */
function recordReferenceRefusal(tags) {
  const named = recordReference(tags);
  if (!named) return null;
  return require('../operations/catalog/graph/_firmwareSafety').installedRecordRefusal(named[1], { onCode: 'firmware-node', input: null });
}

async function refuseRecordReference(res, tags, { req = null } = {}) {
  if (isInstallRequest(req) || !recordReference(tags)) return false;
  await firmware.load();
  const err = recordReferenceRefusal(tags);
  return err ? sendLockRefusal(res, err) : false;
}

/**
 * Sharing-route lock: core concept headers (kind `KERNEL.headerKind`) stay an exception to the
 * firmware safety switch because sharing only adds or updates a pointer tag. The installed-firmware
 * record stays refused with safety on or off, and any non-header address (elements, schemas, sets)
 * follows `routeNodeLockRefusal`. Loads the reader only when an address is the record or non-header.
 */
async function refuseSharingWrite(res, namedAddress, event = null, opts = {}) {
  const { req = null, pubkey = null, ...rest } = opts || {};
  if (isInstallRequest(req)) return false;
  const { installedRecordRefusal, routeNodeLockRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  const addresses = [];
  if (typeof namedAddress === 'string' && namedAddress) addresses.push(namedAddress);
  addresses.push(...eventAddresses(event, pubkey));
  const recAddr = reader.listAddress();
  const headerPrefix = `${reader.KERNEL.headerKind}:`;
  const needsCheck = addresses.some((addr) => addr === recAddr || !addr.startsWith(headerPrefix));
  if (!needsCheck) return false;
  await firmware.load();
  for (const addr of addresses) {
    const err = addr === recAddr
      ? installedRecordRefusal(addr, { onCode: 'firmware-node', input: null })
      : (!addr.startsWith(headerPrefix) ? routeNodeLockRefusal(addr, rest) : null);
    if (err) {
      return sendLockRefusal(res, err);
    }
  }
  return false;
}

/**
 * Write lock for POST /api/neo4j/query: raw Cypher writes cannot be inspected node by node,
 * so while firmware safety is on, only calls carrying the server's internal firmware install mark
 * may run write Cypher. Reads stay unchanged.
 */
function refuseNeo4jWrite(req, res) {
  if (isInstallRequest(req)) return false;
  const FS = require('../operations/catalog/graph/_firmwareSafety');
  if (!FS.firmwareLocked()) return false;
  const err = FS.lockRefusal(
    'firmware-node',
    'Write queries on /api/neo4j/query require either the server\'s internal firmware install (POST /api/firmware/install) or firmware safety turned off. Nothing changed.',
  );
  return sendLockRefusal(res, err);
}

module.exports = {
  markInstallRequest,
  isInstallRequest,
  eventLandingAddress,
  eventAddresses,
  importTagUuid,
  importEventTarget,
  unsignedEventError,
  addressesLockRefusal,
  writeLockRefusal,
  linkLockRefusal,
  membershipLockRefusal,
  refuseLockedNode,
  refuseLockedWrite,
  refuseLockedAddresses,
  refuseLockedLink,
  refuseLockedMembership,
  refuseInstalledRecordWrite,
  recordReferenceRefusal,
  refuseRecordReference,
  refuseSharingWrite,
  refuseNeo4jWrite,
};
