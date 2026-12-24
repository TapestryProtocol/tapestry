'use strict';
/**
 * relationship-type-allowed: a relationship the owner or an admin adds or removes has a type the graph declares, and
 * not one reserved for another operation or the nostr import (story graph-operations-foundation #4, AC2; ADR
 * graph-operations-foundation/0004 Decision 6 and Amendment 1). Its entry in the rules document is docs/GRAPH_RULES.md.
 *
 * Its items are { type, from, to }. For each, in this order:
 *   reserved    the type is one firmware declares (read from the installed firmware, through the installed-firmware
 *               reader, src/lib/installedFirmware.js, so a type a later firmware adds is reserved after the reader's
 *               next load with no edit here), or one the instance's own code writes
 *               (CODE_MADE): refused reserved-type, naming what makes it, even when the graph declares it;
 *   declared    otherwise the type must be the alias of an element in the class thread of this instance's
 *               relationship type concept, 39998:<TA>:relationship-type, read from each element's json tag (an LMDB
 *               reference resolved as src/lib/derivers/word.js does): refused undeclared-type if not.
 * Any element in that class thread counts, whoever wrote it: the rule asks only whether the owner's graph knows the
 * type. Which declarations are trusted is a question for whoever reads and ranks them, per point of view.
 */

const NAME = 'relationship-type-allowed';
/** A tapestryKey's shape: a UUID. '{}', the placeholder an older import left, and anything else is no key. */
const KEY = /^(?:[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))$/;
const CONCEPT_SLUG = 'relationship-type';

/** What the instance's own code writes that firmware doesn't declare, and what makes each (ADR Context 4, Amendment 1). */
const CODE_MADE = Object.freeze({
  INHERITS_FROM: 'import nostr, from a b tag',
  FOLLOWS: 'the trust pipeline, from follow lists',
  MUTES: 'the trust pipeline, from mute lists',
  REPORTS: 'the trust pipeline, from reports',
  TAGS: 'the tagging-edges pass',
  PROVIDED_THE_TEMPLATE_FOR: 'graph copy-node',
  IMPORT: 'graph merge-nodes (BIBLE §10, rule 8)',
  SUPERCEDES: 'graph merge-nodes (BIBLE §10, rule 8)',
  SPECIFIC_INSTANCE: "each customer's cards",
  WOT_METRICS_CARDS: "each customer's cards",
  SERVES: "the second brain's goals",
  IS_ATOMIZED_INTO: "graph create-atoms, from a word's own data",
  IS_AN_ATOM_OF: "graph create-atoms, from a word's own data",
  HAS_TAPESTRY_VALUE: "graph create-atoms, from a word's own data",
});

/** What makes the types firmware declares: by type where the catalog names an operation, else by category. */
const FIRMWARE_MADE = Object.freeze({
  IS_THE_CONCEPT_FOR: 'graph create-concept',
  IS_A_SUPERSET_OF: 'graph link-set and create-set',
  // Made and taken out by these four (story graph-operations-first-slice #22, ADR graph-operations-first-slice/0022
  // Decision 16; story #23, ADR graph-operations-first-slice/0023 Decision 15).
  HAS_ELEMENT: 'graph add-to-concept, remove-from-concept, move-element and create-element',
  IS_A_PROPERTY_OF: 'graph add-property',
  // Made and taken out by these two (story graph-operations-first-slice #19, ADR graph-operations-first-slice/0019
  // Decisions 2 and 5).
  ENUMERATES: 'graph enumerate and unenumerate',
  // Made by the import from a letter's tags, and by these two from the b they write (story
  // graph-operations-first-slice #48, ADR graph-operations-first-slice/0048 Amendment 2 item 1).
  REFERENCES: 'import nostr, and graph declare-shared and wire-to-shared from a b tag',
});
const BY_CATEGORY = Object.freeze({
  coreNodeWiring: 'graph create-concept',
  classThread: 'graph create-concept, link-set or add-to-concept',
  propertyTree: 'graph add-property or enumerate',
  nostr: 'import nostr',
});

/**
 * { alias: what makes it } for every relationship type the installed firmware declares, from the reader's snapshot
 * (ADR graph-operations-first-slice/0111 Decision 7, accepted 2026-12-11).
 */
function firmwareTypes() {
  const out = {};
  for (const data of Object.values(require('../../lib/installedFirmware').relationshipTypes())) {
    const rt = data && data.relationshipType;
    if (!rt || typeof rt.alias !== 'string' || !rt.alias) continue;
    out[rt.alias] = FIRMWARE_MADE[rt.alias] || BY_CATEGORY[rt.category] || 'firmware';
  }
  return out;
}

/** What makes `type` when it is reserved, or null. */
function reservedBy(type) {
  if (Object.prototype.hasOwnProperty.call(CODE_MADE, type)) return CODE_MADE[type];
  const fw = firmwareTypes();
  return Object.prototype.hasOwnProperty.call(fw, type) ? fw[type] : null;
}

/** The handle of this instance's relationship type concept, or null with no assistant pubkey. */
function conceptHandle() {
  return require('../../lib/installedFirmware').conceptAddress(CONCEPT_SLUG);
}

/** The relationship type a declared element's json names, or null. */
function aliasOf(raw) {
  if (raw === null || raw === undefined) return null;
  let data = raw;
  if (typeof raw === 'string') {
    const { isLmdbRef, resolveValue } = require('../../lib/tapestry-resolve');
    if (isLmdbRef(raw)) data = resolveValue(raw);
    else {
      try { data = JSON.parse(raw); } catch { return null; }
    }
  }
  const rt = data && typeof data === 'object' ? data.relationshipType : null;
  return rt && typeof rt.alias === 'string' && rt.alias ? rt.alias : null;
}

/**
 * { found: boolean, key, elements: [{ key, alias }] } — each element in the class thread of the relationship type
 * concept, with the relationship type its json names (null when it names none), read through `read`; and the
 * tapestryKey of the concept's header (null when it has none, or only the '{}' placeholder), which the refusal's
 * create-element call names. graph list-relationship-types reads the same walk (story tapestry-explorer-change #8, ADR
 * tapestry-explorer-change/0008 Decision 1).
 */
async function declarations(read, handle) {
  if (!handle) return { found: false, key: null, elements: [] };
  const { INIT, PROP, TERM } = require('../../lib/installedFirmware').rel();
  const header = await read('MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader RETURN h.uuid AS uuid, h.tapestryKey AS key', { handle });
  if (!header.length) return { found: false, key: null, elements: [] };
  const key = header.map((h) => h.key).find((k) => typeof k === 'string' && KEY.test(k)) || null;
  const rows = await read(
    `MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
     MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e)
     WITH DISTINCT e
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN e.tapestryKey AS key, t.value AS json`,
    { handle },
  );
  return { found: true, key, elements: rows.map((r) => ({ key: r.key === undefined ? null : r.key, alias: aliasOf(r.json) })) };
}

/** { found: boolean, aliases: Set, key } — the types the graph declares, from declarations(). */
async function declaredTypes(read, handle) {
  const d = await declarations(read, handle);
  return { found: d.found, aliases: new Set(d.elements.map((e) => e.alias).filter(Boolean)), key: d.key };
}

/** Every type the rule reserves, A to Z with no repeat: CODE_MADE's and the installed firmware's. */
function reservedTypes() {
  return [...new Set([...Object.keys(CODE_MADE), ...Object.keys(firmwareTypes())])].sort();
}

/**
 * The graph create-element call that declares `type` (story graph-operations-first-slice #128): an element of the
 * concept whose fields hold alias, the one field the rule reads. Its name is the type's words in lower case; the rule
 * never reads it. `type` matched TYPE_PATTERN, so it needs no escaping inside the quotes. A header with no tapestryKey
 * can't be named to create-element or found by graph resolve: the owner's tapestry-keys migration gives it one.
 */
function declareCall(type, key) {
  const concept = key || "<its header's tapestryKey: it has none yet, and the owner's lifecycle migrate --migration tapestry-keys gives it one>";
  const name = type.toLowerCase().replace(/_/g, ' ');
  return `graph create-element --concept ${concept} --name '${name}' --fields '{"alias":"${type}"}'`;
}

module.exports = {
  // Beside the rule's own keys, the pieces graph list-relationship-types reads, so its answer is the rule's judgment
  // (ADR tapestry-explorer-change/0008 Decision 1). The rules loader reads only the rule's keys.
  reservedTypes,
  reservedBy,
  conceptHandle,
  declarations,
  name: NAME,
  summary: 'A relationship the owner or an admin adds or removes has a type the graph declares, and not one reserved for another operation or the nostr import.',
  refuses: true,
  refusals: [
    { code: 'undeclared-type', status: 409, when: 'The relationship type is not one the graph declares as an element of its relationship type concept' },
    { code: 'reserved-type', status: 409, when: 'The relationship type is reserved for another operation, or for the nostr import, which make it with the checks it needs' },
  ],

  async violations(items, read) {
    const out = [];
    let declared = null;
    let handle;
    for (const item of items || []) {
      const type = item && typeof item.type === 'string' ? item.type : '';
      const maker = reservedBy(type);
      if (maker) {
        out.push({ item, code: 'reserved-type', message: `${type} is reserved: it is made by ${maker}, with the checks it needs. graph add-relationship and remove-relationship take only a relationship type an owner or admin declares.` });
        continue;
      }
      if (!declared) { handle = conceptHandle(); declared = await declaredTypes(read, handle); }
      if (declared.aliases.has(type)) continue;
      out.push({
        item,
        code: 'undeclared-type',
        message: declared.found
          ? `${type} isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (${handle}) with relationshipType.alias ${type} in its json, then add relationships of it: ${declareCall(type, declared.key)}`
          : `${type} isn't declared: this instance's relationship type concept${handle ? ` (${handle})` : ''} isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.`,
      });
    }
    return out;
  },
};
