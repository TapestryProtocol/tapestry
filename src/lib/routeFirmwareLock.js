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
 *   writeLockRefusal(namedAddress, event, opts)    refusal object or null across named + landing addresses
 *   addressesLockRefusal(addresses, opts)          refusal object or null across a list of target addresses
 *   linkLockRefusal(from, to, relType, opts)       refusal object or null for a link between two addresses
 *   refuseLockedNode(res, address, opts)           writes 409 if locked; returns true if refused
 *   refuseLockedWrite(res, namedAddress, ev, opts) writes 409 if named or landing address locked
 *   refuseLockedAddresses(res, addresses, opts)    writes 409 if any target address is locked
 *   refuseLockedLink(res, from, to, relType, opts) writes 409 if the link is locked
 *   refuseInstalledRecordWrite(res, named, ev, o)  installed-firmware record lock only (sharing exception)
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
 * Create an internal API bridge that calls Express route handlers directly in-process,
 * marking each synthetic request in `INSTALL_REQUESTS` strictly for the duration of that call.
 */
function createInternalBridge(app) {
  function callRoute(method, endpoint, bodyOrParams) {
    return new Promise((resolve, reject) => {
      const url = new URL(endpoint, 'http://localhost');
      if (method === 'GET' && bodyOrParams) {
        for (const [k, v] of Object.entries(bodyOrParams)) {
          url.searchParams.set(k, v);
        }
      }

      const req = {
        method: method.toUpperCase(),
        url: url.pathname + url.search,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        params: {},
        body: method === 'POST' ? bodyOrParams : {},
        headers: { 'content-type': 'application/json' },
        get: (h) => {
          const key = h.toLowerCase();
          if (key === 'content-type') return 'application/json';
          return undefined;
        },
        connection: { remoteAddress: '127.0.0.1' },
        socket: { remoteAddress: '127.0.0.1' },
        ip: '127.0.0.1',
        session: {},
      };

      const unmark = markInstallRequest(req);
      let settled = false;
      const doneResolve = (data) => {
        if (settled) return;
        settled = true;
        unmark();
        resolve(data);
      };
      const doneReject = (err) => {
        if (settled) return;
        settled = true;
        unmark();
        reject(err);
      };

      const res = {
        statusCode: 200,
        _headers: {},
        status(code) { this.statusCode = code; return this; },
        json(data) { doneResolve(data); return this; },
        send(data) { doneResolve(data); return this; },
        set(k, v) { this._headers[k] = v; return this; },
        setHeader(k, v) { this._headers[k] = v; },
        getHeader(k) { return this._headers[k]; },
      };

      try {
        app.handle(req, res, (err) => {
          if (err) doneReject(err);
          else doneReject(new Error(`No handler found for ${method} ${endpoint}`));
        });
      } catch (syncErr) {
        doneReject(syncErr);
      }
    });
  }

  return {
    get: (endpoint, params) => callRoute('GET', endpoint, params),
    post: (endpoint, body) => callRoute('POST', endpoint, body),
  };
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
  const dTag = tags.find((t) => Array.isArray(t) && t[0] === 'd' && typeof t[1] === 'string');
  if (!dTag || !dTag[1]) return null;
  const author = (typeof pubkey === 'string' && pubkey) || (typeof event.pubkey === 'string' && event.pubkey) || firmware.getTAPubkey();
  if (!author) return null;
  return `${kind}:${author}:${dTag[1]}`;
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
 * Run the route firmware lock on both `namedAddress` and the landing address of `event` (when provided).
 * Returns the refusal object or null (never writes to `res`).
 */
function writeLockRefusal(namedAddress, event = null, opts = {}) {
  const { req = null, pubkey = null, ...rest } = opts || {};
  if (isInstallRequest(req)) return null;
  const addresses = [];
  if (typeof namedAddress === 'string' && namedAddress) addresses.push(namedAddress);
  const landing = event ? eventLandingAddress(event, pubkey) : null;
  if (landing && !addresses.includes(landing)) addresses.push(landing);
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
  const landing = event ? eventLandingAddress(event, pubkey) : null;
  if (landing && !addresses.includes(landing)) addresses.push(landing);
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

/**
 * Stopgap write lock for POST /api/neo4j/query: raw Cypher writes cannot be inspected node by node,
 * so while firmware safety is on, only calls carrying the server's internal firmware install mark
 * may run write Cypher. Reads stay unchanged; with firmware safety off, owner writes pass.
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
  createInternalBridge,
  eventLandingAddress,
  addressesLockRefusal,
  writeLockRefusal,
  linkLockRefusal,
  refuseLockedNode,
  refuseLockedWrite,
  refuseLockedAddresses,
  refuseLockedLink,
  refuseInstalledRecordWrite,
  refuseNeo4jWrite,
};
