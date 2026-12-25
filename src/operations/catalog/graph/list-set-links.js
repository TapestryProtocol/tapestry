'use strict';
/**
 * graph list-set-links: for each of a concept's sets, what the set writes would say of it (catalog §1; story
 * tapestry-explorer-change #9; ADR tapestry-explorer-change/0009 Decision 1). A read: it opens no write transaction
 * and writes nothing.
 *
 * Its rows are graph list-sets' rows, through the same walk (_conceptParts.js's setsWalk), in the same tapestryKey order.
 * Each row says what kind of node the set is (_sets.js kindOf), whether it is wired as a core node and what graph
 * delete-set's check of its target refuses it with (_setTarget.js, the check delete-set itself runs), and for each link
 * from a holder whether firmware made it (isFirmwareLink, as graph unlink-set asks) and whether a peer's letter claims
 * it (peerClaim, as graph unlink-set asks), and whether unlink-set refuses the holder itself as no parent or as a
 * concept's Properties Set (the checks requireEnds runs on a parent). A set delete-set's target check takes is weighed
 * against the count carryOut weighs first (_removal.js countsOf and CAP), so a set past that bound reads
 * too-many-relationships. Each row also names the concept headers that point to the node through the class thread's
 * initiation, as list-sets tests a superset (story concept-sets-workspace #3; ADR concept-sets-workspace/0003
 * Decision 4), so a page can tell which concept another concept's superset belongs to. No point of view: these are
 * facts of structure.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const N = require('./_nodes');
const S = require('./_sets');
const X = require('./_elements');
const D = require('./_removal');
const { types, asCount } = require('./_walk');
const { setsWalk, conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');
const { targetRefusal, wiredAsCore } = require('./_setTarget');
const { isPropertiesSet, atomConcepts } = require('./_concepts');
const FS = require('./_firmwareSafety');

const READ = 'graph list-set-links';
const KEY = new RegExp(KEY_PATTERN);

/** The rows: each keyed node the sets walk reaches, once (graph list-sets' rows). Its parameter is $key. */
const rowsOf = (T) => `${setsWalk(T)}
     WITH DISTINCT h, s
     WHERE s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}'`;

const countOf = (T) => `${rowsOf(T)}
     RETURN count(s) AS n`;

function pageOf(T, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-set-links' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${rowsOf(T)}
       AND ($after IS NULL OR s.tapestryKey > $after)
     RETURN s.tapestryKey AS tapestryKey
     ORDER BY tapestryKey
     LIMIT ${limit}`;
}

/** Each set of the page keyed in $keys: each node that holds it directly through the class thread's propagation. */
const holdersOf = (T) => `MATCH (s:TapestryNode)
     WHERE s.tapestryKey IN $keys
     MATCH (p)-[:${T.PROP}]->(s)
     RETURN DISTINCT s.tapestryKey AS key, elementId(p) AS id, p.tapestryKey AS tapestryKey, p.uuid AS uuid`;

/** Each node of the page keyed in $keys: each concept header that points to it through the class thread's initiation,
 *  named as list-sets names a holder: its tapestryValue, else its name. */
const supersetsOf = (T) => `MATCH (h:ConceptHeader|ListHeader)-[:${T.INIT}]->(s:TapestryNode)
     WHERE s.tapestryKey IN $keys
     RETURN DISTINCT s.tapestryKey AS key, h.tapestryKey AS tapestryKey, coalesce(h.tapestryValue, h.name) AS name`;

/** Which nodes of the page keyed in $keys the class thread of a concept at one of $uuids reaches, walking up from each. */
const underOf = (T) => `UNWIND $keys AS k
     MATCH (s:TapestryNode {tapestryKey: k})<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h)
     WHERE h.uuid IN $uuids AND (h:ConceptHeader OR h:ListHeader)
     RETURN DISTINCT k AS key`;

/** A to Z by name without case, then as written, then by tapestryKey (explorerConcept.byName's order). */
const headerOrder = (a, b) => {
  const code = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  const x = typeof a.name === 'string' && a.name !== '' ? a.name : null;
  const y = typeof b.name === 'string' && b.name !== '' ? b.name : null;
  if (x === null || y === null) return ((x === null) - (y === null)) || code(String(a.tapestryKey), String(b.tapestryKey));
  return code(x.toLowerCase(), y.toLowerCase()) || code(x, y) || code(String(a.tapestryKey), String(b.tapestryKey));
};

/** What graph unlink-set refuses a holder with as its parent (_sets.js requireEnds, in its order): not-a-parent, then
 *  properties-set; null for a holder it takes, and for a holder with no key. */
async function parentRefusal(read, parent) {
  if (!parent) return null;
  const node = await S.nodeOf(read, parent);
  if (!node) return null;
  if (S.kindOf(node) === 'other') return S.NOT_A_PARENT.code;
  return (await isPropertiesSet(read, parent)) ? S.PROPERTIES_SET.code : null;
}

const keyOf = (k) => (typeof k === 'string' && k !== '' && k !== '{}' ? k : null);
/** Links by the holder's tapestryKey, a holder with no key last, then by the holder's element id. */
const linkOrder = (a, b) => {
  const code = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  if (a.parent === null || b.parent === null) return ((a.parent === null) - (b.parent === null)) || code(a.id, b.id);
  return code(a.parent, b.parent) || code(a.id, b.id);
};

const LINK_ROW = {
  type: 'object',
  required: ['parent', 'firmware', 'peer', 'parentRefused'],
  properties: {
    parent: { type: 'string', nullable: true, description: "The holder's tapestryKey; null when it has none or the placeholder {}" },
    firmware: { type: 'boolean', description: 'Whether firmware made the link, or may have, as graph unlink-set judges it: unlink-set refuses it firmware-link' },
    peer: { type: 'string', nullable: true, description: "The pubkey of the peer whose letter for the set names the holder as its parent, as graph unlink-set judges it: unlink-set refuses the link peer-link; null when no peer's letter claims it" },
    parentRefused: { type: 'string', nullable: true, enum: ['not-a-parent', 'properties-set', null], description: "What graph unlink-set refuses the holder with as its parent before it looks at the link: not-a-parent for a node that is neither a superset nor a set, properties-set for a concept's Properties Set; null otherwise, and for a holder with no key" },
  },
};

const SET_ROW = {
  type: 'object',
  required: ['tapestryKey', 'kind', 'core', 'deleteRefused', 'linkRefused', 'links', 'supersetOf'],
  description: 'A set of the concept, as graph list-sets lists it, with what the set writes would say of it',
  properties: {
    tapestryKey: { type: 'string', description: "The set's tapestryKey" },
    kind: { type: 'string', enum: ['set', 'superset', 'other'], description: 'set, a node labelled Set with an address; superset, one labelled Superset with an address; other for any other node, which graph link-set and graph unlink-set refuse not-a-set' },
    core: { type: 'boolean', description: "Whether it is wired to a concept header as one of its core nodes, as a concept's superset is" },
    deleteRefused: { type: 'string', nullable: true, enum: ['not-a-set', 'person-node', 'placeholder-node', 'not-own-node', 'firmware-node', 'too-many-relationships', null], description: "What graph delete-set refuses the set with before it looks at what the set holds: its check of its target, then too-many-relationships when the set's own relationships pass the bound one call removes; null for one of this instance's own sets under that bound, whose dry run answers would-delete or blocked unless its tags' relationships take the count past the bound" },
    linkRefused: { type: 'string', nullable: true, enum: [X.NO_SETS.code, null], description: 'What graph create-set refuses the set with as a parent, and graph link-set as either end: made-elsewhere for a set of the concept atom or tapestry value; null for any other' },
    links: { type: 'array', items: LINK_ROW, description: "One for each node that holds the set directly through the class thread, once, by the holder's tapestryKey, a holder with no key last" },
    supersetOf: {
      type: 'array',
      description: "The concept headers that point to the node through the class thread's initiation, A to Z by name; empty when none does",
      items: {
        type: 'object',
        required: ['tapestryKey', 'name'],
        properties: {
          tapestryKey: { type: 'string', nullable: true, description: "The header's tapestryKey" },
          name: { type: 'string', nullable: true, description: "The header's name: its tapestryValue, else its name property; null when it has neither" },
        },
      },
    },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-set-links',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "For each of a concept's sets, what kind of node it is, what graph delete-set refuses it with, which of its links firmware or a peer made, and which concepts it is the superset of",
  description: [
    "The sets of a concept (`concept`, its header's tapestryKey), the rows graph list-sets answers, in the same tapestryKey order, each with what the set writes would say of it before they look at what it holds. A page that changes sets reads it to show a control only where the operation would take it.",
    "`sets` holds the page, each row as { tapestryKey, kind, core, deleteRefused, linkRefused, links, supersetOf }. `linkRefused` is made-elsewhere when the class thread of the concept atom or tapestry value reaches the set, since graph create-set and graph link-set put no set under it and it under no other, and null otherwise. `kind` is set, superset or other, as the set writes sort a node. `core` says whether the node is wired to a concept header as a core node. `deleteRefused` is the code graph delete-set refuses the node with after reading it: not-a-set, person-node, placeholder-node, not-own-node or firmware-node, then too-many-relationships when the set's own relationships number more than the 10,000 one call removes. It is null for one of this instance's own sets under that bound, whose dry run answers would-delete or blocked; the dry run can still refuse too-many-relationships when the relationships of the set's tags take the count past the bound, which this read does not weigh.",
    "`links` has one entry for each node that holds the set directly through the class thread, as list-sets' `inside` lists them, in the holder's tapestryKey order, a holder with no key last as a null parent. `firmware` is true when graph unlink-set would refuse the link firmware-link: firmware made it, or may have when no installed-firmware list says. `peer` is the pubkey of the peer whose letter for the set names the holder, when graph unlink-set would refuse the link peer-link; else null. `parentRefused` is not-a-parent when the holder is neither a superset nor a set, properties-set when it is a concept's Properties Set, as graph unlink-set refuses such a parent before it looks at the link; else null.",
    "`supersetOf` lists the concept headers that point to the node through the class thread's initiation, each as { tapestryKey, name }, A to Z by name: the concept a superset belongs to, so a page can tell another concept's superset from this concept's own sets. It is empty for a node no header points to, and like the rest of the read it takes no point of view.",
    "Up to `limit` sets a page; `total` counts every row across the whole list. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `concept` that gave it.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: list what the set writes would say of its sets" },
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the concept's sets in tapestryKey order, with what the set writes would say of each, the concept, how many sets there are in all, and the cursor for the next page (null on the last)",
    schema: {
      type: 'object',
      required: ['concept', 'total', 'sets', 'cursor'],
      properties: {
        concept: { type: 'string', description: 'The concept header listed' },
        total: { type: 'integer', minimum: 0, description: 'How many sets there are, across the whole list' },
        sets: { type: 'array', items: SET_ROW, description: 'This page of the sets, in tapestryKey order' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.INVALID_CURSOR],

  async run(inputs) {
    const concept = inputs.concept;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-set-links' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const scope = R.scopeOf([concept]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && KEY.test(p)) : null;
    await conceptNode(read, concept);

    const T = types();
    const total = await read(countOf(T), { key: concept });
    const rows = await read(pageOf(T, limit + 1), { key: concept, after });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    const keys = page.items.map((r) => r.tapestryKey);

    // The nodes as delete-set reads its target: whole, their facts, and their concepts' addresses.
    const whole = await D.nodesWhole(read, keys);
    const concepts = keys.length ? await D.conceptsFor(read, keys) : { addresses: new Map() };
    const holders = new Map(keys.map((k) => [k, []]));
    const headers = new Map(keys.map((k) => [k, []]));
    if (keys.length) {
      for (const r of await read(supersetsOf(T), { keys })) {
        const list = headers.get(r.key);
        const tapestryKey = keyOf(r.tapestryKey);
        if (list && !list.some((x) => x.tapestryKey === tapestryKey)) list.push({ tapestryKey, name: typeof r.name === 'string' ? r.name : null });
      }
    }
    if (keys.length) {
      for (const r of await read(holdersOf(T), { keys })) {
        const list = holders.get(r.key);
        if (list && !list.some((x) => x.id === String(r.id))) list.push({ id: String(r.id), parent: keyOf(r.tapestryKey), uuid: typeof r.uuid === 'string' ? r.uuid : null });
      }
    }

    // The count carryOut weighs first, for the sets delete-set's target check takes.
    const counts = await D.countsOf(read, keys);

    // unlink-set's firmware lock, and delete-set's through targetRefusal, follow the owner's firmware safety switch
    // (ADR firmware-safety-switch/0002 § 4).
    const firmwareLocked = FS.firmwareLocked();
    // The sets of atom and tapestry value, which take no link (ADR node-reduction-verdict/0002 Amendment 1, point 4).
    const noSets = new Set(keys.length ? (await read(underOf(T), { keys, uuids: Object.values(atomConcepts()).filter(Boolean) })).map((r) => r.key) : []);
    const sets = [];
    for (const key of keys) {
      const n = whole.get(key);
      const facts = n ? N.factsOf(key, n, whole.tagCounts ? whole.tagCounts.get(key) : undefined) : null;
      const kind = facts ? S.kindOf({ uuid: facts.uuid, labels: facts.labels }) : 'other';
      const core = !!(await wiredAsCore(read, key));
      const target = facts ? await targetRefusal(read, key, facts, concepts.addresses.get(key) || []) : null;
      const refused = target ? target.code : (facts && counts.get(key) > D.CAP ? D.TOO_MANY.code : null);
      const setNode = await S.nodeOf(read, key);
      const links = [];
      for (const h of holders.get(key).sort(linkOrder)) {
        const parentNode = { key: h.parent, uuid: h.uuid };
        const firmware = firmwareLocked && !!(setNode && (await S.isFirmwareLink(read, parentNode, setNode)));
        const claim = setNode && h.parent ? await S.peerClaim(read, parentNode, setNode) : null;
        links.push({ parent: h.parent, firmware, peer: claim ? claim.author : null, parentRefused: await parentRefusal(read, h.parent) });
      }
      sets.push({ tapestryKey: key, kind, core, deleteRefused: refused, linkRefused: noSets.has(key) ? X.NO_SETS.code : null, links, supersetOf: headers.get(key).sort(headerOrder) });
    }
    return {
      concept,
      total: total.length ? asCount(total[0].n) : 0,
      sets,
      cursor: page.cursor,
    };
  },
};
