'use strict';
/**
 * The installed firmware, for the older routes (story graph-operations-first-slice #112; ADR
 * graph-operations-first-slice/0112 Decision 1). Routes run outside callOperation, so nothing loads the installed-
 * firmware reader (src/lib/installedFirmware.js) for them: this module loads it and answers in the names the firmware's
 * files module gave them, so a route file changes its require line and keeps its identifier `firmware`.
 *
 *   await load({ current })    the reader's ensure for the current list, over runCypher: a snapshot under five seconds
 *                              old answers after one read of the list's stamp, and a list any process wrote since is
 *                              loaded (ADR graph-operations-first-slice/0080, Amendment 1). Call it once a request,
 *                              never once an item; { current: false } keeps the snapshot for its five seconds, for
 *                              what a request that has loaded calls in turn. A load that throws is logged in one line
 *                              and not rethrown. → true when the load ran or the snapshot is current, false when it
 *                              threw: the answers are then the snapshot the process had, or the kernel table
 *                              (Decision 2)
 *   loadFirst(req, res, next)  Express middleware: load(), then next(). Calls that carry one req.firmwareLoad object are
 *                              one request's own (src/firmware/install.js calls a route for each thing it makes): the
 *                              first loads the current list, the others keep the snapshot for its five seconds
 *   relNames(map)              a frozen object with one getter per key of map; reading a key answers the reader's
 *                              relName(map[key]) at that moment, so an unknown slug throws only when read
 *   REL                        relNames over the eleven structural slugs, each key its own slug
 *   relAlias(slug)             the reader's relName(slug)
 *   conceptUuid(slug)          the reader's conceptAddress(slug)
 *   getTAPubkey()              the owner's assistant's public key, or null
 *   JSON_SCHEMA_WORD_TYPES     src/lib/jsonSchemaWordTypes.js's list
 *   await communityReferences(addresses)  a Map from each header address to the addresses its pointer b tags name,
 *                              each in a-tag form and not the header's own, in order; headers with none are left out. With
 *                              no addresses it runs no statement (Decision 8)
 *
 * It holds no slug and no address rule: both stay in the reader's KERNEL. Nothing is opened when it loads; the driver,
 * the assistant's key and the b-value forms are required when first needed. It reads no file of the firmware.
 */

const reader = require('./installedFirmware');
const { JSON_SCHEMA_WORD_TYPES } = require('./jsonSchemaWordTypes');

/** A read in the form the reader's ensure takes: (cypher, params) → rows. */
const graphRead = (cypher, params) => require('./neo4j-driver').runCypher(cypher, params);

async function load({ current = true } = {}) {
  try {
    await reader.ensure(graphRead, { current });
    return true;
  } catch (err) {
    console.warn(`[route firmware] The installed firmware couldn't be loaded from the graph, so the routes answer from the snapshot this process had, or the kernel table: ${String((err && err.message) || err)}`);
    return false;
  }
}

async function loadFirst(req, res, next) {
  // Only a call made inside this process can carry it: nothing in an HTTP request sets a property of req by this name.
  const shared = req.firmwareLoad || {};
  const loaded = await load({ current: !shared.loaded });
  shared.loaded = shared.loaded || loaded;
  next();
}

function relNames(map) {
  const out = {};
  for (const [key, slug] of Object.entries(map)) {
    Object.defineProperty(out, key, { enumerable: true, get: () => reader.relName(slug) });
  }
  return Object.freeze(out);
}

/** The structural relationship types the older routes name, each key its own slug (Decision 3). */
const REL = relNames(Object.fromEntries(reader.KERNEL.types.filter((t) => t.category !== 'nostr').map((t) => [t.slug, t.slug])));

const relAlias = (slug) => reader.relName(slug);
const conceptUuid = (slug) => reader.conceptAddress(slug);

function getTAPubkey() {
  const { getOwnerAssistantPubkey } = require('../utils/assistantKeys');
  return getOwnerAssistantPubkey() || null;
}

async function communityReferences(addresses) {
  const out = new Map();
  const list = [...new Set((Array.isArray(addresses) ? addresses : []).filter((a) => typeof a === 'string' && a))];
  if (!list.length) return out;
  const { classifyBValue } = require('./bValueForms');
  const rows = await graphRead(`MATCH (h:NostrEvent|TapestryNode)-[:${reader.relName('HAS_TAG')}]->(t:NostrEventTag {type: 'b'})
WHERE h.uuid IN $addresses AND t.value1 = 'pointer'
RETURN h.uuid AS header, t.value AS reference
ORDER BY header, reference`, { addresses: list });
  for (const r of rows) {
    if (classifyBValue(r.reference) !== 'a-tag' || r.reference === r.header) continue;
    if (!out.has(r.header)) out.set(r.header, []);
    if (!out.get(r.header).includes(r.reference)) out.get(r.header).push(r.reference);
  }
  return out;
}

module.exports = {
  load, loadFirst, relNames, REL, relAlias, conceptUuid, getTAPubkey, JSON_SCHEMA_WORD_TYPES, communityReferences,
};
