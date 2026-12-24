'use strict';
/**
 * Firmware safety lock helpers for older API routes (outside the operations catalog).
 *
 * Kept separate from src/lib/routeFirmware.js so routeFirmware.js preserves its exact 9-export
 * contract (ADR graph-operations-first-slice/0112 Decision 1).
 *
 *   eventLandingAddress(event, pubkey?)          replaceable-event address `kind:pubkey:d-tag` or null
 *   writeLockRefusal(namedAddress, event, opts)  refusal object or null across named + landing addresses
 *   refuseLockedNode(res, address, opts)         writes 409 if locked; returns true if refused
 *   refuseLockedWrite(res, namedAddress, ev, o)  writes 409 if named or landing address locked
 *   refuseInstalledRecordWrite(res, named, ev,o) installed-firmware record lock only (sharing exception)
 */

const reader = require('./installedFirmware');
const firmware = require('./routeFirmware');

/**
 * Work out the replaceable-event address an unsigned or signed event will land on when signed by
 * `pubkey` (default: this instance's Tapestry Assistant): `kind:pubkey:first-d-tag`, or null.
 */
function eventLandingAddress(event, pubkey = null) {
  if (!event || typeof event !== 'object') return null;
  const kind = Number(event.kind);
  if (!Number.isInteger(kind)) return null;
  const author = (typeof pubkey === 'string' && pubkey) || (typeof event.pubkey === 'string' && event.pubkey) || firmware.getTAPubkey();
  if (!author) return null;
  const tags = Array.isArray(event.tags) ? event.tags : [];
  const dTag = tags.find((t) => Array.isArray(t) && t[0] === 'd' && typeof t[1] === 'string');
  if (!dTag || !dTag[1]) return null;
  return `${kind}:${author}:${dTag[1]}`;
}

/**
 * Run the route firmware lock on both `namedAddress` and the landing address of `event` (when provided).
 * Returns the refusal object or null (never writes to `res`).
 */
function writeLockRefusal(namedAddress, event = null, opts = {}) {
  const { routeNodeLockRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  const { pubkey = null, ...rest } = opts || {};
  const addresses = [];
  if (typeof namedAddress === 'string' && namedAddress) addresses.push(namedAddress);
  const landing = event ? eventLandingAddress(event, pubkey) : null;
  if (landing && !addresses.includes(landing)) addresses.push(landing);
  for (const addr of addresses) {
    const err = routeNodeLockRefusal(addr, rest);
    if (err) return err;
  }
  return null;
}

function refuseLockedNode(res, address, opts) {
  const err = require('../operations/catalog/graph/_firmwareSafety').routeNodeLockRefusal(address, opts);
  if (!err) return false;
  res.status(409).json({ success: false, code: err.code, error: err.message });
  return true;
}

function refuseLockedWrite(res, namedAddress, event, opts) {
  const err = writeLockRefusal(namedAddress, event, opts);
  if (!err) return false;
  res.status(409).json({ success: false, code: err.code, error: err.message });
  return true;
}

/**
 * Installed-firmware record lock alone (for routes that stay an exception to the firmware safety switch,
 * such as concept sharing): loads the installed-firmware reader only when the named or landing address
 * matches the reserved record address, then refuses with safety on or off.
 */
async function refuseInstalledRecordWrite(res, namedAddress, event = null, opts = {}) {
  const { installedRecordRefusal } = require('../operations/catalog/graph/_firmwareSafety');
  const { pubkey = null } = opts || {};
  const addresses = [];
  if (typeof namedAddress === 'string' && namedAddress) addresses.push(namedAddress);
  const landing = event ? eventLandingAddress(event, pubkey) : null;
  if (landing && !addresses.includes(landing)) addresses.push(landing);
  const recAddr = reader.listAddress();
  if (!recAddr || !addresses.includes(recAddr)) return false;
  await firmware.load();
  for (const addr of addresses) {
    const err = installedRecordRefusal(addr, { onCode: 'firmware-node', input: null });
    if (err) {
      res.status(409).json({ success: false, code: err.code, error: err.message });
      return true;
    }
  }
  return false;
}

module.exports = {
  eventLandingAddress,
  writeLockRefusal,
  refuseLockedNode,
  refuseLockedWrite,
  refuseInstalledRecordWrite,
};
