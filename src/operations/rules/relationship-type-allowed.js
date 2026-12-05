'use strict';
/**
 * relationship-type-allowed: a relationship the owner or an admin adds or removes has a type the graph declares, and
 * not one reserved for another operation or the nostr import (story graph-operations-foundation #4, AC2; ADR
 * graph-operations-foundation/0004 Decision 6 and Amendment 1). Its entry in the rules document is docs/GRAPH_RULES.md.
 *
 * Its items are { type, from, to }. For each, in this order:
 *   reserved    the type is one firmware declares (read from the active firmware's relationship type elements, so a
 *               type a later firmware adds is reserved with no edit here), or one the instance's own code writes
 *               (CODE_MADE): refused reserved-type, naming what makes it, even when the graph declares it;
 *   declared    otherwise the type must be the alias of an element in the class thread of this instance's
 *               relationship type concept, 39998:<TA>:relationship-type, read from each element's json tag (an LMDB
 *               reference resolved as src/lib/derivers/word.js does): refused undeclared-type if not.
 * Any element in that class thread counts, whoever wrote it: the rule asks only whether the owner's graph knows the
 * type. Which declarations are trusted is a question for whoever reads and ranks them, per point of view.
 *
 * As a check (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 5), its scan lists
 * the types in use, one item { type } for each, with no from or to: that shape tells a check's item from a guard's.
 * A guard's item always has its ends: the write path checks its inputs before the guard runs. A guard that passed an
 * item with neither would have it judged as a check's.
 * Over the graph it reads db.relationshipTypes(); over a concept, the types on the links of the nodes rule 12 lists for
 * it (_concepts.js's conceptNodeKeys); over a node, the types on its links. Each reads its types whole and pages them in
 * memory, in the order of their subjects' text (Amendment 1). Judging them, with the guard's own verdictOf:
 *   reserved    an entry that isn't a finding, counted in notJudged as reserved-type: no link records who made it, so
 *               the rule can't say whether its maker was the operation that may;
 *   declared    nothing;
 *   otherwise   undeclared-type, about the type, with details { count, examples }: how many links of the graph use
 *               it, and two of them at most, { from, to } by tapestryKey, read for that type alone. A type no link uses
 *               any more gives nothing.
 */

const NAME = 'relationship-type-allowed';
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

let firmwareReserved = null;
/** { alias: what makes it } for every relationship type the active firmware declares. Read once. */
function firmwareTypes() {
  if (firmwareReserved) return firmwareReserved;
  const fs = require('fs');
  const path = require('path');
  const firmware = require('../../api/normalize/firmware');
  const out = {};
  const add = (rt) => {
    if (!rt || typeof rt.alias !== 'string' || !rt.alias) return;
    out[rt.alias] = FIRMWARE_MADE[rt.alias] || BY_CATEGORY[rt.category] || 'firmware';
  };
  const entry = (firmware.getManifest().concepts || []).find((c) => c && c.slug === CONCEPT_SLUG);
  if (entry) {
    const dir = path.join(firmware.firmwareDir(), entry.dir, 'elements');
    if (fs.existsSync(dir)) {
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
        try { add(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).relationshipType); } catch { /* a broken file declares nothing */ }
      }
    }
  }
  for (const data of Object.values(firmware.allRelationshipTypes() || {})) add(data && data.relationshipType);
  firmwareReserved = Object.freeze(out);
  return firmwareReserved;
}

/** What makes `type` when it is reserved, or null. */
function reservedBy(type) {
  if (Object.prototype.hasOwnProperty.call(CODE_MADE, type)) return CODE_MADE[type];
  const fw = firmwareTypes();
  return Object.prototype.hasOwnProperty.call(fw, type) ? fw[type] : null;
}

/** The handle of this instance's relationship type concept, or null with no assistant pubkey. */
function conceptHandle() {
  const { getOwnerAssistantPubkey } = require('../../utils/assistantKeys');
  const ta = getOwnerAssistantPubkey();
  return ta ? `39998:${ta}:${CONCEPT_SLUG}` : null;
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

/** { found: boolean, aliases: Set } — the types the graph declares, read through `read`. */
async function declaredTypes(read, handle) {
  if (!handle) return { found: false, aliases: new Set() };
  const firmware = require('../../api/normalize/firmware');
  const INIT = firmware.relAlias('CLASS_THREAD_INITIATION');
  const PROP = firmware.relAlias('CLASS_THREAD_PROPAGATION');
  const TERM = firmware.relAlias('CLASS_THREAD_TERMINATION');
  const header = await read('MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader RETURN h.uuid AS uuid', { handle });
  if (!header.length) return { found: false, aliases: new Set() };
  const rows = await read(
    `MATCH (h:NostrEvent|TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
     MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e)
     WITH DISTINCT e
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN e.tapestryKey AS key, t.value AS json`,
    { handle },
  );
  const aliases = new Set();
  for (const r of rows) {
    const alias = aliasOf(r.json);
    if (alias) aliases.add(alias);
  }
  return { found: true, aliases };
}

// ── the check (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 5) ──
const EXAMPLES = 2;
const WHY = "A link's type can't be changed, and whether to declare the type or take its links out is the owner's choice: rules repair plans nothing for it";

/** A check's item: a type alone, with no ends. */
const isCheckItem = (item) => !!item && typeof item === 'object' && typeof item.type === 'string' && item.from === undefined && item.to === undefined;

/** A relationship type as Cypher names it: in backticks, each backtick in it written twice. */
const quoted = (type) => `\`${String(type).replace(/`/g, '``')}\``;

/** The types on the links of the nodes keyed `keys`, both ways, each once. */
async function typesOn(read, keys, one) {
  if (!keys.length) return [];
  const rows = one
    ? [
      ...await read('MATCH (n:TapestryNode {tapestryKey: $key})-[r]->(x) RETURN DISTINCT type(r) AS key', { key: keys[0] }),
      ...await read('MATCH (n:TapestryNode {tapestryKey: $key})<-[r]-(x) RETURN DISTINCT type(r) AS key', { key: keys[0] }),
    ]
    : [
      ...await read('MATCH (n:TapestryNode)-[r]->(x) WHERE n.tapestryKey IN $keys RETURN DISTINCT type(r) AS key', { keys }),
      ...await read('MATCH (n:TapestryNode)<-[r]-(x) WHERE n.tapestryKey IN $keys RETURN DISTINCT type(r) AS key', { keys }),
    ];
  return rows.map((r) => r.key);
}

/**
 * `types`, each once, in the order of their subjects' text and cut to `page` (ADR graph-operations-first-slice/0053
 * Decision 3): past the subject `after`, from it when `inclusive`, at most `limit`; all of them with no page. The walk
 * orders and pages by that text, type=<name through encodeURIComponent>, and the encoding changes the order of some
 * names (BACK`TICK, written %60, comes before BACK_TICK), so the types are ordered here, in memory, and never by name
 * in Cypher (ADR graph-operations-first-slice/0054 Amendment 1).
 */
function pagedTypes(types, page) {
  const { subjectOf, subjectText, pagedKeys } = require('./index');
  const byText = new Map();
  for (const type of types) if (typeof type === 'string' && type) byText.set(subjectText(subjectOf(module.exports, { type })), type);
  return pagedKeys([...byText.keys()], page).map((text) => ({ type: byText.get(text) }));
}

/**
 * The items a check over `scope` judges: { type } for each relationship type in use there, in the order of their
 * subjects' text. Every scope reads its types whole, and pages them in memory: their number is the number of types in
 * use, never the number of links.
 */
async function scan(read, scope, page) {
  if (!scope || scope.kind === 'graph') {
    return pagedTypes((await read('CALL db.relationshipTypes() YIELD relationshipType AS key RETURN key', {})).map((r) => r.key), page);
  }
  if (typeof scope.key !== 'string' || !scope.key) return [];
  if (scope.kind === 'concept') {
    const { conceptNodeKeys } = require('../catalog/graph/_concepts');
    return pagedTypes(await typesOn(read, await conceptNodeKeys(read, scope.key), false), page);
  }
  return pagedTypes(await typesOn(read, [scope.key], true), page);
}

/** The types the graph declares and its relationship type concept's handle, read once, when first asked for. */
function declaredOnce(read) {
  let got = null;
  return async () => {
    if (!got) { const handle = conceptHandle(); got = { handle, declared: await declaredTypes(read, handle) }; }
    return got;
  };
}

/**
 * A type's verdict, one definition for the guard and the check (story graph-operations-first-slice #54, ADR
 * graph-operations-first-slice/0054 Decision 5): reserved-type, with what makes it; undeclared-type, with whether the
 * graph holds the relationship type concept and its handle; or null when the graph declares it. graph() is
 * declaredOnce's. Each words the verdict in its own message.
 */
async function verdictOf(type, graph) {
  const maker = reservedBy(type);
  if (maker) return { code: 'reserved-type', maker };
  const { declared, handle } = await graph();
  if (declared.aliases.has(type)) return null;
  return { code: 'undeclared-type', found: declared.found, handle };
}

/** A check's items judged → the findings, and an entry for each reserved type. */
async function checked(items, read, graph) {
  const out = [];
  for (const item of items) {
    const { type } = item;
    const v = await verdictOf(type, graph);
    if (!v) continue;
    if (v.code === 'reserved-type') {
      out.push({ item, unjudged: true, code: 'reserved-type', message: `${type} is reserved, made by ${v.maker}, and no link records who made it, so the rule can't say whether its maker was one that may` });
      continue;
    }
    const { handle } = v;
    const counted = await read(`MATCH ()-[r:${quoted(type)}]->() RETURN count(r) AS count`, {});
    const count = counted.length ? Number(counted[0].count) || 0 : 0;
    if (!count) continue;
    const examples = (await read(`MATCH (a)-[r:${quoted(type)}]->(b) RETURN a.tapestryKey AS fromKey, b.tapestryKey AS toKey LIMIT ${EXAMPLES}`, {}))
      .map((r) => ({ from: typeof r.fromKey === 'string' ? r.fromKey : null, to: typeof r.toKey === 'string' ? r.toKey : null }));
    const links = `${count.toLocaleString('en-US')} ${count === 1 ? 'link has' : 'links have'} the type ${type}`;
    out.push({
      item,
      code: 'undeclared-type',
      // No closing full stop, as rule 11's: rules repair goes on after a finding's message.
      message: v.found
        ? `${links}, which this graph doesn't declare as an element of its relationship type concept (${handle})`
        : `${links}, and this graph declares no types: its relationship type concept${handle ? ` (${handle})` : ''} isn't in the graph`,
      details: { count, examples },
      fix: null,
      choice: {
        why: WHY,
        wayOn: `Declare ${type} as an element of the relationship type concept${handle ? ` (${handle})` : ''}, and the links stand. To take them out instead, declare it first: graph remove-relationship takes out only a link whose type the graph declares.`,
      },
    });
  }
  return out;
}

module.exports = {
  name: NAME,
  summary: 'A relationship the owner or an admin adds or removes has a type the graph declares, and not one reserved for another operation or the nostr import.',
  refuses: true,
  refusals: [
    { code: 'undeclared-type', status: 409, when: 'The relationship type is not one the graph declares as an element of its relationship type concept' },
    { code: 'reserved-type', status: 409, when: 'The relationship type is reserved for another operation, or for the nostr import, which make it with the checks it needs' },
  ],

  scan,
  subjectOf: (item) => ({ kind: 'type', key: item.type }),

  async violations(items, read) {
    const out = [];
    const graph = declaredOnce(read);
    const checks = (items || []).filter(isCheckItem);
    if (checks.length) out.push(...await checked(checks, read, graph));
    for (const item of items || []) {
      if (isCheckItem(item)) continue;
      const type = item && typeof item.type === 'string' ? item.type : '';
      const v = await verdictOf(type, graph);
      if (!v) continue;
      if (v.code === 'reserved-type') {
        out.push({ item, code: 'reserved-type', message: `${type} is reserved: it is made by ${v.maker}, with the checks it needs. graph add-relationship and remove-relationship take only a relationship type an owner or admin declares.` });
        continue;
      }
      const { handle } = v;
      out.push({
        item,
        code: 'undeclared-type',
        message: v.found
          ? `${type} isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (${handle}), then add relationships of it.`
          : `${type} isn't declared: this instance's relationship type concept${handle ? ` (${handle})` : ''} isn't in the graph, so it declares no types. Install the firmware first.`,
      });
    }
    return out;
  },
};
