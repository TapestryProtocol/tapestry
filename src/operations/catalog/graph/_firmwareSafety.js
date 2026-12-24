'use strict';
/**
 * The graph operations' firmware locks follow the owner's firmware safety switch (story firmware-safety-switch #2,
 * ADR firmware-safety-switch/0002 §§ 2, 3 and 5).
 *
 * With safety on, which is the default, the four locks refuse as they always have: firmware-concept,
 * firmware-membership, firmware-link and firmware-node, each ending with SAFETY_LINE. With safety off, each lock site
 * goes on to the checks after it, as for the instance's own item, and a few load-bearing changes are refused
 * load-bearing unless the call passes acceptBreaking: true. The switch is read fresh at every call, with no cache
 * (src/api/firmware-safety), so a flip reaches the next write. Its answer is the same for every writer, so nothing here
 * needs the caller.
 *
 *   firmwareLocked()                         true unless the owner turned firmware safety off
 *   lockRefusal(code, message, extra)        a lock's refusal, its words ending with SAFETY_LINE
 *   SAFETY_LINE, FIRMWARE_NOTE               the lock's added line; the sentence a firmware delete's note adds
 *   LOCK_WHEN                                what the four locks' declarations add to their when
 *   LOAD_BEARING, ACCEPT_BREAKING            the refusal's declaration; the input that accepts it
 *   kernelConcept(address)                   whether the address is one of the concepts firmware's code looks up by name
 *   kernelType(read, key, conceptUuids)      a relationship type's element the code looks up by its slug: its section
 *   typeBreaks(section, fields)              every one of slug, alias and category a fields change would change, in that
 *                                            order, each with its words; or null
 *   loadBearingSet(address)                  { case, words }: what stops working when one of the two sets the code
 *                                            finds by address goes; or null
 *   loadBearing(message, facts)              the load-bearing refusal, facts its case and, for update-node, its fields
 *
 * Nothing here answers that safety is off (decision 7): a load-bearing refusal says what relies on the item.
 *
 * Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 §§ 1a and 2a, Implementation notes "Server"): the
 * refusal names its case, `loadBearing` (CASES), and update-node's names every field the save changes, `fields`; a
 * delete accepted with acceptBreaking says its case in its answer.
 */

const { refusal } = require('../../refusal');

const SAFETY_LINE = "Only the owner can open firmware's own items, by turning firmware safety off.";
const FIRMWARE_NOTE = "It is one of firmware's own, so the next firmware install puts it back.";

/** What each of the four locks' declarations adds to its `when` (ADR § 5): the catalog and --help show it. */
const LOCK_WHEN = "only while firmware safety is on, as it is by default: the owner turns it off with PUT /api/firmware-safety, and the lock then opens for everyone who can write";

const FIRMWARE_RECORD = Object.freeze({
  code: 'firmware-record',
  status: 409,
  when: 'The node that holds the record of the firmware installed here: it changes only when firmware is installed',
});
const RECORD_WORDS = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';

const LOAD_BEARING = Object.freeze({
  code: 'load-bearing',
  status: 409,
  when: "While firmware safety is off: a change firmware's own code relies on by name, so it would stop working. That is deleting one of the concepts firmware's code looks up by name, or changing its slug; deleting one of the relationship types the code names, or changing its slug, alias or category; and deleting the set of neo4j properties that are also fields, or the set of general-purpose relays. The refusal names what would stop working; acceptBreaking: true makes the change anyway",
});
/** The cases a load-bearing change names (ADR firmware-safety-switch/0004, Implementation notes "Server"). */
const CASES = Object.freeze({ kernelConcept: 'concept', conceptSlug: 'concept-slug', relationshipType: 'relationship-type', fieldsSet: 'fields-set', relaysSet: 'relays-set' });
/** A delete's answer accepted with acceptBreaking: its case, which the three deletes' result schemas declare. */
const LOAD_BEARING_ANSWER = Object.freeze({
  type: 'string',
  enum: [CASES.kernelConcept, CASES.relationshipType, CASES.fieldsSet, CASES.relaysSet],
  description: "Only when the delete is load-bearing and acceptBreaking accepted it, on would-delete and deleted: what firmware's code relies on, concept (one of the concepts it looks up by name), relationship-type (one of the relationship types it names), fields-set (the set of neo4j properties that are also fields) or relays-set (the set of general-purpose relays). Left out otherwise",
});
const ACCEPT_BREAKING = Object.freeze({
  schema: { type: 'boolean' },
  description: "true: make a load-bearing change to one of firmware's own items anyway, while firmware safety is off (load-bearing). Ignored for any other change",
});

/** true unless the owner turned firmware safety off: read from the settings file at every call. */
function firmwareLocked() {
  return require('../../../api/firmware-safety').isFirmwareSafetyOn();
}

/** One of the four locks' refusals: the site's own words, then the line, once. */
function lockRefusal(code, message, extra) {
  return refusal(code, `${message} ${SAFETY_LINE}`, extra);
}

/**
 * The refusal code when `address` is the installed-firmware record, or null for any other address.
 * With safety on and `onCode` given (firmware-node or firmware-membership), answers `onCode`;
 * otherwise answers `firmware-record`. Pass `{ locked }` when the caller already read `firmwareLocked()`.
 */
function installedRecordCode(address, onCode = null, { locked = null } = {}) {
  if (!reader().isInstalledRecord(address)) return null;
  const isLocked = locked === null ? firmwareLocked() : Boolean(locked);
  return onCode && isLocked ? onCode : FIRMWARE_RECORD.code;
}

/**
 * Refusal object for a write targeting the installed-firmware record, or null for any other address.
 * Never ends with SAFETY_LINE and never mentions the safety switch.
 */
function installedRecordRefusal(address, { onCode = null, input = 'node' } = {}) {
  const code = installedRecordCode(address, onCode);
  if (!code) return null;
  return refusal(code, RECORD_WORDS, input ? { input } : undefined);
}

/** Throws installedRecordRefusal when `address` is the installed-firmware record. */
function refuseInstalledRecord(address, opts) {
  const err = installedRecordRefusal(address, opts);
  if (err) throw err;
}

function underOtherAuthor(address) {
  const ta = assistant();
  if (!ta) return false;
  const m = /^\d+:([0-9a-f]{64}):/.exec(address);
  return !!(m && m[1] !== ta);
}

/**
 * Refusal object for a write route outside the operations list targeting `address`, or null when allowed:
 * the installed-firmware record stays locked with safety on (firmware-node) or off (firmware-record), and
 * any other firmware node follows the owner's firmware safety switch (firmware-node ending with SAFETY_LINE).
 * On an instance with firmware and no installed list, nodes authored by another Assistant cannot be
 * firmware's and skip the unlisted refusal.
 */
function routeNodeLockRefusal(address, { name = null, conceptCode = null } = {}) {
  if (typeof address !== 'string' || !address) return null;
  const recordErr = installedRecordRefusal(address, { onCode: 'firmware-node', input: null });
  if (recordErr) return recordErr;
  if (!underOtherAuthor(address)) {
    try {
      require('../../index').refuseUnlisted();
    } catch (err) {
      if (err && err.code === 'firmware-unlisted') return err;
      throw err;
    }
  }
  if (firmwareLocked() && reader().isFirmwareNode(address)) {
    const label = name ? `"${name}" (${address})` : address;
    const isConcept = Boolean(conceptCode) && Number(address.split(':')[0]) === reader().KERNEL.headerKind;
    if (isConcept) {
      return lockRefusal(conceptCode, `${label} is a firmware concept, which a firmware reinstall rebuilds from its definition. Nothing changed.`);
    }
    return lockRefusal('firmware-node', `${label} is one of firmware's own nodes, so its fields and tags stay as the firmware installed them. Nothing changed.`);
  }
  return null;
}

/**
 * Refusal object for a relationship write outside the operations list between `fromAddress` and `toAddress`:
 * any link touching the installed-firmware record stays refused (safety on or off); unlisted firmware fails closed;
 * and with safety on, a link between two of firmware's own nodes is refused `firmware-link` ending with SAFETY_LINE.
 */
function routeLinkLockRefusal(fromAddress, toAddress, relType = null) {
  for (const addr of [fromAddress, toAddress]) {
    if (typeof addr !== 'string' || !addr) continue;
    const recordErr = installedRecordRefusal(addr, { onCode: 'firmware-node', input: null });
    if (recordErr) return recordErr;
  }
  try {
    require('../../index').refuseUnlisted();
  } catch (err) {
    if (err && err.code === 'firmware-unlisted') return err;
    throw err;
  }
  if (firmwareLocked()
    && typeof fromAddress === 'string' && fromAddress
    && typeof toAddress === 'string' && toAddress) {
    const { TERM, PROP } = reader().rel();
    const madeByFirmware = relType && reader().madeRelationship(relType, fromAddress, toAddress);
    const madeRef = (relType === PROP || relType === 'IS_A_SUPERSET_OF') && reader().madeReference(fromAddress, toAddress);
    const bothFirmware = reader().isFirmwareNode(fromAddress) && reader().isFirmwareNode(toAddress);
    if (madeByFirmware || madeRef || bothFirmware) {
      const isMembership = relType === TERM || relType === 'HAS_ELEMENT';
      const code = isMembership ? 'firmware-membership' : 'firmware-link';
      const typeText = relType ? ` (${relType})` : '';
      return lockRefusal(code, `The link${typeText} between ${fromAddress} and ${toAddress} is firmware's own, so it stays as firmware installed it. Nothing changed.`);
    }
  }
  return null;
}

/**
 * Refusal object for adding an item to a set (POST /api/normalize/add-to-set):
 * checks both the item and the set. The installed-firmware record is always refused on either side
 * (safety on or off). With safety on, a firmware item is refused `firmware-node` and a firmware-made
 * set follows the membership lock (`firmware-membership`).
 */
function routeMembershipLockRefusal(setAddress, itemAddress) {
  for (const addr of [itemAddress, setAddress]) {
    if (typeof addr !== 'string' || !addr) continue;
    const recordErr = installedRecordRefusal(addr, { onCode: 'firmware-node', input: null });
    if (recordErr) return recordErr;
  }
  try {
    require('../../index').refuseUnlisted();
  } catch (err) {
    if (err && err.code === 'firmware-unlisted') return err;
    throw err;
  }
  if (firmwareLocked()) {
    if (typeof itemAddress === 'string' && itemAddress && reader().isFirmwareNode(itemAddress)) {
      return lockRefusal('firmware-node', `${itemAddress} is one of firmware's own nodes, so its memberships and tags stay as firmware installed them. Nothing changed.`);
    }
    if (typeof setAddress === 'string' && setAddress && reader().isFirmwareNode(setAddress)) {
      return lockRefusal('firmware-membership', `${setAddress} is a set firmware installed, so memberships in it stay as firmware installed them. Nothing changed.`);
    }
  }
  return null;
}

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const reader = () => require('../../../lib/installedFirmware');
function assistant() {
  const { getOwnerAssistantPubkey } = require('../../../utils/assistantKeys');
  return getOwnerAssistantPubkey() || null;
}

/** Whether `address` is the header of one of the concepts firmware's code looks up by name (KERNEL.slugs). */
function kernelConcept(address) {
  if (typeof address !== 'string' || !address) return false;
  const R = reader();
  return R.KERNEL.slugs.some((slug) => R.conceptAddress(slug) === address);
}

/**
 * The node keyed `key`, an element of the relationship-type concept (one of `conceptUuids` is its header), whose
 * JSON's relationshipType.slug is one of the relationship types firmware's code names (KERNEL.types) → that section of
 * its JSON, its json tag's, as the installed-firmware reader reads it; else null. JSON that can't be read is no
 * type the code reads, so null.
 */
async function kernelType(read, key, conceptUuids) {
  const R = reader();
  const header = R.conceptAddress('relationship-type');
  if (!header || !(conceptUuids || []).includes(header)) return null;
  const M = require('./_memberships');
  const { row, tags } = await M.readNode(read, key);
  const got = M.jsonRead(row, tags, 'json-tag');
  if (got.why || !isObject(got.base)) return null;
  return kernelSection(got.base.relationshipType);
}

/** A relationshipType section whose slug is one of KERNEL.types → the section; else null. */
function kernelSection(section) {
  if (!isObject(section) || typeof section.slug !== 'string') return null;
  return reader().KERNEL.types.some((t) => t.slug === section.slug) ? section : null;
}

const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);

/**
 * What the code relies on in a relationship type's section, by field, in words (ADR § 3's table, update-node's row).
 * `fields` is [[field, value]] → every one of slug, alias and category the change would change, in that order, each
 * { field, words }; or null when it changes none (ADR firmware-safety-switch/0004 § 2a).
 */
const TYPE_WORDS = Object.freeze({
  slug: 'the code reads it by its slug; with another, the element becomes unreadable, and the code falls back to its own table for the type',
  alias: "about 90 statements in the code name the type by its alias, so they would disagree with the graph's",
  category: 'its category decides which relationships the rules allow, and what import and export carry',
});
function typeBreaks(section, fields) {
  if (!isObject(section)) return null;
  const breaks = [];
  for (const name of ['slug', 'alias', 'category']) {
    const given = (fields || []).find(([f]) => f === name);
    if (given && !same(given[1], section[name])) breaks.push({ field: name, words: TYPE_WORDS[name] });
  }
  return breaks.length ? breaks : null;
}

/**
 * The two firmware sets the code finds by a fixed address (ADR § 3, Sub-choice 2): `address` → { case, words }, its
 * case and what stops working when it goes, in words; or null for any other set.
 */
function loadBearingSet(address) {
  const ta = assistant();
  if (!ta || typeof address !== 'string') return null;
  if (address === `39999:${ta}:${require('./_fields').FIRST_SET_SLUG}`) return { case: CASES.fieldsSet, words: 'every field mark disappears, and graph mark-field refuses not-installed until the next firmware install puts it back' };
  if (address === `39999:${ta}:${require('../../../api/_shared/relaySource').RELAY_SET_SLUG}`) return { case: CASES.relaysSet, words: "feeds and notes stop using this instance's own relays, and fall back to fixed ones, until the next firmware install puts it back" };
  return null;
}

/**
 * The load-bearing refusal: what relies on the item, then the way on. `facts` is { loadBearing: <case> }, and for
 * update-node also { fields }: the refusal's answer carries them beside input (ADR firmware-safety-switch/0004).
 */
function loadBearing(message, facts) {
  return refusal(LOAD_BEARING.code, `${message} Nothing changed. The same call with acceptBreaking: true makes the change anyway.`, { ...(facts || {}), input: 'acceptBreaking' });
}

module.exports = {
  SAFETY_LINE, FIRMWARE_NOTE, LOCK_WHEN, FIRMWARE_RECORD, RECORD_WORDS, LOAD_BEARING, ACCEPT_BREAKING, CASES, LOAD_BEARING_ANSWER,
  firmwareLocked, lockRefusal, installedRecordCode, installedRecordRefusal, refuseInstalledRecord, routeNodeLockRefusal, routeLinkLockRefusal, routeMembershipLockRefusal, kernelConcept, kernelType, kernelSection, typeBreaks, loadBearingSet, loadBearing,
};
