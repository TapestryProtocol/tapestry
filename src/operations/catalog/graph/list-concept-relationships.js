'use strict';
/**
 * graph list-concept-relationships: the relationships a concept's own graphs list and those along its class thread,
 * each once, with the graphs that list it (catalog §1; story tapestry-explorer-read #4; ADR tapestry-explorer-read/0004
 * Decision 3). A read: it opens no write transaction and writes nothing. Its paging and its point of view are the read
 * conventions of src/operations/reads.js.
 *
 * The concept's own graphs are the nodes in its roles propertyTreeGraph, conceptGraph and coreNodesGraph, as
 * _conceptParts.js's coreRoles finds them, and each further graph a core nodes graph names by address in its
 * graph.nodes or graph.imports whose JSON holds a graph object. Each graph's JSON is read as export reads one
 * (export/_scope.js's jsonOf and listed). One statement checks every listed entry against the graph, and keeps those it
 * holds. The class thread adds its rows: the header to each superset, each set the walk reaches to each set and each
 * element it holds directly, an element only when the point of view keeps it.
 *
 * The read builds the whole list on each page, then takes the page after the cursor.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { types } = require('./_walk');
const { kindsOf } = require('./_nodeRows');
// The walk of the class thread, the core roles' read, and graph list-elements' two refusals of a concept (ADR 0004 Decision 3).
const { setsWalk, coreRoles, conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');
// One list read one way: export's reading of a graph's JSON and its list of addresses.
const { jsonOf, listed } = require('../export/_scope');

const READ = 'graph list-concept-relationships';
/** A key a page may end at: a node's, or a value node's, which is the value itself (ADR node-reduction-verdict/0002 Decision 7). */
const isKey = (x) => typeof x === 'string' && x !== '';
/** The roles whose nodes are the concept's own graphs, in X113's order: the order `listedBy` names them in. */
const GRAPH_ROLES = Object.freeze(['conceptGraph', 'coreNodesGraph', 'propertyTreeGraph']);

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Each node a core nodes graph names by address, found by its uuid: keyed, and neither a tag node nor a change entry. */
const NAMED = `MATCH (n:TapestryNode)
     WHERE n.uuid IN $uuids AND NOT n:NostrEventTag AND NOT n:GraphChange
       AND n.tapestryKey IS NOT NULL AND n.tapestryKey <> '{}'
     RETURN DISTINCT n.tapestryKey AS tapestryKey, coalesce(n.tapestryValue, n.name) AS name`;

/**
 * Every listed entry the graph holds: a keyed node at each address, neither a tag node nor a change entry, and an edge
 * of the entry's type between them. Neo4j takes no relationship type from a parameter in a pattern, so the type test
 * stands in the WHERE. Each entry is { i, type, fromAddress, toAddress }.
 */
const HELD = `UNWIND $entries AS e
     MATCH (a:TapestryNode {uuid: e.fromAddress})-[r]->(b:TapestryNode {uuid: e.toAddress})
     WHERE type(r) = e.type
       AND NOT a:NostrEventTag AND NOT a:GraphChange AND NOT b:NostrEventTag AND NOT b:GraphChange
       AND a.tapestryKey IS NOT NULL AND a.tapestryKey <> '{}' AND b.tapestryKey IS NOT NULL AND b.tapestryKey <> '{}'
     RETURN DISTINCT e.i AS i, a.tapestryKey AS fromKey, coalesce(a.tapestryValue, a.name) AS fromName,
            b.tapestryKey AS toKey, coalesce(b.tapestryValue, b.name) AS toName`;

/** Each set the walk reaches, and each node it holds directly through the class thread's propagation, both keyed. */
const setsHeld = (T) => `${setsWalk(T)}
     WITH DISTINCT s
     MATCH (s)-[:${T.PROP}]->(c)
     WITH DISTINCT s, c
     WHERE s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}' AND c.tapestryKey IS NOT NULL AND c.tapestryKey <> '{}'
     RETURN s.tapestryKey AS fromKey, coalesce(s.tapestryValue, s.name) AS fromName, c.tapestryKey AS toKey, coalesce(c.tapestryValue, c.name) AS toName`;

/** Each set the walk reaches, and each keyed element it holds directly, with whether the point of view keeps it. */
const elementsHeld = (T) => `${setsWalk(T)}
     WITH DISTINCT s
     MATCH (s)-[:${T.TERM}]->(e)
     WITH DISTINCT s, e
     WHERE s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}' AND e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
     ${R.trust('e', ['s'])}
     RETURN s.tapestryKey AS fromKey, coalesce(s.tapestryValue, s.name) AS fromName, e.tapestryKey AS toKey, coalesce(e.tapestryValue, e.name) AS toName, counts`;

/** A type as the graph holds it: the installed firmware's name for a slug it knows, else the slug as written. */
function typeOf(slug) {
  const { relName } = require('../../../lib/installedFirmware');
  try { return relName(slug); } catch { return slug; }
}

/** Further graphs by name from A to Z without case, then as written, then by tapestryKey; a graph with no name last. */
function nameOrder(a, b) {
  if (a.name === null || b.name === null) return ((a.name === null) - (b.name === null)) || byCode(a.tapestryKey, b.tapestryKey);
  return byCode(a.name.toLowerCase(), b.name.toLowerCase()) || byCode(a.name, b.name) || byCode(a.tapestryKey, b.tapestryKey);
}

/** A graph's listed entries, each { type, fromAddress, toAddress }: an end by its uuid, else by its slug in the same graph's graph.nodes. */
function entriesOf(json) {
  const list = isObject(json) && isObject(json.graph) ? json.graph : null;
  if (!list || !Array.isArray(list.relationships)) return [];
  const bySlug = new Map();
  for (const n of Array.isArray(list.nodes) ? list.nodes : []) {
    if (isObject(n) && typeof n.slug === 'string' && text(n.uuid) && !bySlug.has(n.slug)) bySlug.set(n.slug, n.uuid);
  }
  const at = (end) => (!isObject(end) ? null : text(end.uuid) || (typeof end.slug === 'string' ? bySlug.get(end.slug) || null : null));
  const out = [];
  for (const x of list.relationships) {
    if (!isObject(x)) continue;
    const slug = isObject(x.relationshipType) ? text(x.relationshipType.slug) : null;
    const fromAddress = at(x.nodeFrom);
    const toAddress = at(x.nodeTo);
    if (slug && fromAddress && toAddress) out.push({ type: typeOf(slug), fromAddress, toAddress });
  }
  return out;
}

/** A cursor's position: the last row's type, its from end's tapestryKey and its to end's. */
const isPosition = (p) => Array.isArray(p) && p.length === 3 && typeof p[0] === 'string' && p[0] !== ''
  && isKey(p[1]) && isKey(p[2]);
/** Rows by type, then the from end's tapestryKey, then the to end's, each by code point. */
const rowOrder = (a, b) => byCode(a.type, b.type) || byCode(a.from.tapestryKey, b.from.tapestryKey) || byCode(a.to.tapestryKey, b.to.tapestryKey);

const END = {
  type: 'object',
  required: ['tapestryKey', 'name', 'element'],
  properties: {
    tapestryKey: { type: 'string', description: "The node's tapestryKey" },
    name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
    element: { type: 'boolean', description: "Whether the class thread's rows reach it as an element of the concept that the point of view keeps (story tapestry-explorer-read #5)" },
    kind: { type: 'string', enum: ['atom', 'tapestry-value'], description: 'Only for an end that is no word: atom for an Atom, tapestry-value for a value an Atom points to, whose tapestryKey is the value' },
  },
};

const RELATIONSHIP = {
  type: 'object',
  required: ['type', 'from', 'to', 'listedBy', 'classThread'],
  description: 'A relationship of the concept: its type and its two ends, the graphs that list it, and whether the class thread runs along it',
  properties: {
    type: { type: 'string', description: 'Its type, as the graph holds it' },
    from: END,
    to: END,
    listedBy: {
      type: 'array',
      description: 'Each of the concept\'s own graphs whose list holds it: the concept graph, then the core nodes graph, then the property tree graph, then further graphs by name',
      items: {
        type: 'object',
        required: ['role', 'tapestryKey', 'name'],
        properties: {
          role: { type: 'string', nullable: true, description: 'conceptGraph, coreNodesGraph or propertyTreeGraph; null for a further graph a core nodes graph names' },
          tapestryKey: { type: 'string', description: "The graph's tapestryKey" },
          name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
        },
      },
    },
    classThread: { type: 'boolean', description: 'Whether the class thread runs along it: the header to a superset, a set to a set, or a set to an element the point of view keeps' },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-concept-relationships',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The relationships a concept's own graphs list and those along its class thread, each once, with the graphs that list it",
  description: [
    "The relationships of a concept (`concept`, its header's tapestryKey). Its own graphs are its property tree graph, concept graph and core nodes graph (every node in those roles), and each further graph a core nodes graph names by address in its graph.nodes or graph.imports whose JSON holds a graph object. No import is followed further. Each entry of a graph's graph.relationships names its ends by uuid, or by a slug the same graph's graph.nodes gives an address, and its type by the installed firmware's name, or as written for a type the firmware doesn't know. An entry is a row only when the graph holds it: a keyed node at each address, neither a tag node nor a change entry, and an edge of that type between them. A graph whose JSON can't be read lists nothing.",
    "The class thread adds a row from the header to each superset it points to through IS_THE_CONCEPT_FOR, from each set the thread reaches to each set it holds directly through IS_A_SUPERSET_OF, and from each such set to each keyed element it holds directly through HAS_ELEMENT that the point of view keeps. Both ends of a row are keyed. A relationship is its type and its two ends' tapestryKeys, so two places that name one, or two edges, make one row.",
    "`relationships` holds the page, each as { type, from, to, listedBy, classThread }, `from` and `to` each { tapestryKey, name, element }, `element` whether the class thread's rows reach that node as an element the point of view keeps, with `kind`, atom or tapestry-value, when it is one of those and no word. `listedBy` names each own graph whose list holds the row, as { role, tapestryKey, name }: the concept graph, then the core nodes graph, then the property tree graph, then further graphs by name from A to Z, `role` null for a further graph. `classThread` says whether the class thread runs along it.",
    "Read from a point of view: the owner's by default. An element counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff (GrapeRank's influence, above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF). `pov=everyone` counts every author's claims. `leftOut` counts the HAS_ELEMENT rows the point of view leaves out. The rest is structure and counts whoever wrote it.",
    "Up to `limit` rows a page, by type, then the from end's tapestryKey, then the to end's; `total` counts every row. The read builds the whole list on each page. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `concept` and the `pov` that gave it.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: list its relationships" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the concept's relationships by type, then each end's tapestryKey, the concept, the point of view, how many there are in all, how many HAS_ELEMENT rows the point of view leaves out, and the cursor for the next page (null on the last)",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'total', 'leftOut', 'relationships', 'cursor'],
      properties: {
        concept: { type: 'string', description: 'The concept header listed' },
        pov: R.POV,
        total: { type: 'integer', minimum: 0, description: 'How many relationships there are, across the whole list' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many HAS_ELEMENT rows the point of view leaves out' },
        relationships: { type: 'array', items: RELATIONSHIP, description: 'This page of the relationships, by type, then the from end\'s tapestryKey, then the to end\'s' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const concept = inputs.concept;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-concept-relationships' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([concept, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, isPosition) : null;
    await conceptNode(read, concept);

    // The concept's own graphs: the role graphs, then each further graph a core nodes graph names.
    const core = await coreRoles(read, concept);
    const roleGraphs = core.rows.filter((r) => GRAPH_ROLES.includes(r.role))
      .sort((a, b) => GRAPH_ROLES.indexOf(a.role) - GRAPH_ROLES.indexOf(b.role) || byCode(a.tapestryKey, b.tapestryKey))
      .map((r) => ({ role: r.role, tapestryKey: r.tapestryKey, name: text(r.name) }));
    const roleKeys = new Set(roleGraphs.map((g) => g.tapestryKey));
    const stored = await jsonOf(read, [...roleKeys]);
    const named = new Set();
    for (const g of roleGraphs) {
      const json = g.role === 'coreNodesGraph' ? stored.get(g.tapestryKey) : null;
      if (json && isObject(json.graph)) for (const uuid of [...listed(json.graph.nodes), ...listed(json.graph.imports)]) named.add(uuid);
    }
    const further = new Map();
    if (named.size) {
      for (const r of await read(NAMED, { uuids: [...named] })) {
        if (!roleKeys.has(r.tapestryKey) && !further.has(r.tapestryKey)) further.set(r.tapestryKey, { role: null, tapestryKey: r.tapestryKey, name: text(r.name) });
      }
      for (const [key, json] of await jsonOf(read, [...further.keys()])) stored.set(key, json);
      for (const key of [...further.keys()]) {
        const json = stored.get(key);
        if (!json || !isObject(json.graph)) further.delete(key);
      }
    }
    const graphs = [...roleGraphs, ...[...further.values()].sort(nameOrder)];

    // Every entry the graphs list, once, with the graphs that list it; then those the graph holds.
    const entries = new Map();
    graphs.forEach((g, at) => {
      for (const x of entriesOf(stored.get(g.tapestryKey))) {
        const id = JSON.stringify([x.type, x.fromAddress, x.toAddress]);
        if (!entries.has(id)) entries.set(id, { i: String(entries.size), ...x, graphs: new Set() });
        entries.get(id).graphs.add(at);
      }
    });
    const byIndex = new Map([...entries.values()].map((x) => [x.i, x]));
    const rows = new Map();
    const rowAt = (type, fromKey, fromName, toKey, toName) => {
      const id = JSON.stringify([type, fromKey, toKey]);
      if (!rows.has(id)) rows.set(id, { type, from: { tapestryKey: fromKey, name: text(fromName) }, to: { tapestryKey: toKey, name: text(toName) }, graphs: new Set(), classThread: false });
      return rows.get(id);
    };
    if (entries.size) {
      const sent = [...entries.values()].map(({ i, type, fromAddress, toAddress }) => ({ i, type, fromAddress, toAddress }));
      for (const r of await read(HELD, { entries: sent })) {
        const x = byIndex.get(String(r.i));
        if (!x) continue;
        const row = rowAt(x.type, r.fromKey, r.fromName, r.toKey, r.toName);
        for (const at of x.graphs) row.graphs.add(at);
      }
    }

    // The class thread's rows.
    const T = types();
    const header = core.rows.find((r) => r.role === 'conceptHeader');
    for (const s of core.rows.filter((r) => r.role === 'superset')) rowAt(T.INIT, header.tapestryKey, header.name, s.tapestryKey, s.name).classThread = true;
    for (const r of await read(setsHeld(T), { key: concept })) rowAt(T.PROP, r.fromKey, r.fromName, r.toKey, r.toName).classThread = true;
    const leftOutIds = new Set();
    // The elements the class thread's rows reach and the point of view keeps: an end that is one says so (ADR
    // tapestry-explorer-read/0005 Decision 6).
    const elements = new Set();
    for (const r of await read(elementsHeld(T), { key: concept, ...R.trustParams(pov) })) {
      if (r.counts === true) {
        rowAt(T.TERM, r.fromKey, r.fromName, r.toKey, r.toName).classThread = true;
        elements.add(r.toKey);
      } else leftOutIds.add(JSON.stringify([T.TERM, r.fromKey, r.toKey]));
    }
    const leftOut = [...leftOutIds].filter((id) => !rows.has(id)).length;
    const endOf = (end) => ({ ...end, element: elements.has(end.tapestryKey) });

    const all = [...rows.values()].sort(rowOrder).map((r) => ({
      type: r.type,
      from: endOf(r.from),
      to: endOf(r.to),
      listedBy: [...r.graphs].sort((a, b) => a - b).map((at) => ({ role: graphs[at].role, tapestryKey: graphs[at].tapestryKey, name: graphs[at].name })),
      classThread: r.classThread,
    }));
    const rest = after ? all.filter((r) => rowOrder(r, { type: after[0], from: { tapestryKey: after[1] }, to: { tapestryKey: after[2] } }) > 0) : all;
    const page = R.pageOf(rest, limit, (last) => R.encodeCursor(READ, scope, [last.type, last.from.tapestryKey, last.to.tapestryKey]));
    const kinds = await kindsOf(read, [...new Set(page.items.flatMap((r) => [r.from.tapestryKey, r.to.tapestryKey]))]);
    for (const end of page.items.flatMap((r) => [r.from, r.to])) if (kinds.has(end.tapestryKey)) end.kind = kinds.get(end.tapestryKey);
    return {
      concept,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total: all.length,
      leftOut,
      relationships: page.items,
      cursor: page.cursor,
    };
  },
};
