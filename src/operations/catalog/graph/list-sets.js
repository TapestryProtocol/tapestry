'use strict';
/**
 * graph list-sets: a concept's sets, from its superset down, each with the sets it sits inside and how many elements
 * it holds directly (catalog §1; story tapestry-explorer-read #3; ADR tapestry-explorer-read/0003 Decision 3). A read:
 * it opens no write transaction and writes nothing. Its paging and its point of view are the read conventions of
 * src/operations/reads.js, and a row is R.NODE with three facts more.
 *
 * Its rows are every keyed node _conceptParts.js's setsWalk reaches from the concept's header, once: the walk and the
 * filter graph list-concepts counts `counts.sets` with, so the two can't drift (D7). A set is structure and counts
 * whoever wrote it. The point of view decides only which elements `elements` counts.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
const { types, asCount } = require('./_walk');
// The walk counts.sets counts with, and graph list-elements' two refusals of a concept (ADR 0003 Decision 3).
const { setsWalk, conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');

const READ = 'graph list-sets';
const KEY = new RegExp(KEY_PATTERN);

/** The rows: each keyed node the sets walk reaches, once. Its parameter is $key, the header's tapestryKey. */
const rowsOf = (T) => `${setsWalk(T)}
     WITH DISTINCT h, s
     WHERE s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}'`;

/** The count statement: how many rows there are, across the whole list. */
const countOf = (T) => `${rowsOf(T)}
     RETURN count(s) AS n`;

/**
 * The page statement: up to `limit` rows after $after (null for the first page), in tapestryKey order, each saying
 * whether the header points to it through the class thread's initiation. The text holds `limit`, a checked whole number.
 */
function pageOf(T, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-sets' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${rowsOf(T)}
       AND ($after IS NULL OR s.tapestryKey > $after)
     RETURN ${R.nodeColumns('s')}, EXISTS { MATCH (h)-[:${T.INIT}]->(s) } AS superset
     ORDER BY tapestryKey
     LIMIT ${limit}`;
}

/** Each set of the page keyed in $keys: each node that holds it directly through the class thread's propagation. */
const insideOf = (T) => `MATCH (s:TapestryNode)
     WHERE s.tapestryKey IN $keys
     MATCH (p)-[:${T.PROP}]->(s)
     RETURN DISTINCT s.tapestryKey AS key, elementId(p) AS id, p.tapestryKey AS tapestryKey, coalesce(p.tapestryValue, p.name) AS name`;

/** Each set of the page keyed in $keys: how many keyed elements it holds directly that the point of view keeps. */
const elementsOf = (T) => `MATCH (s:TapestryNode)
     WHERE s.tapestryKey IN $keys
     MATCH (s)-[:${T.TERM}]->(e)
     WITH DISTINCT s, e
     WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
     ${R.trust('e', ['s'])}
     RETURN s.tapestryKey AS key, count(CASE WHEN counts THEN 1 END) AS kept`;

/** A holder, { tapestryKey, name }: a key of {} or none, and a name of '' or none, read as null. */
const refOf = (r) => ({
  tapestryKey: typeof r.tapestryKey === 'string' && r.tapestryKey !== '' && r.tapestryKey !== '{}' ? r.tapestryKey : null,
  name: typeof r.name === 'string' && r.name !== '' ? r.name : null,
});

/** Holders by name A to Z without case, then as written, then by tapestryKey; a holder with no name last. */
function holderOrder(a, b) {
  const code = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  if (a.name === null || b.name === null) return ((a.name === null) - (b.name === null)) || code(a.tapestryKey || '', b.tapestryKey || '') || code(a.id, b.id);
  return code(a.name.toLowerCase(), b.name.toLowerCase()) || code(a.name, b.name) || code(a.tapestryKey || '', b.tapestryKey || '') || code(a.id, b.id);
}

const REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', nullable: true, description: "The holder's tapestryKey; null when it has none or the placeholder {}" },
    name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
  },
};

const SET = {
  type: 'object',
  required: [...R.NODE.required, 'superset', 'inside', 'elements'],
  description: 'A set of the concept: the node, answered (C3), with whether it is the concept\'s superset, the sets it sits inside and how many elements it holds directly',
  properties: {
    ...R.NODE.properties,
    superset: { type: 'boolean', description: "Whether the concept's header points to it through the class thread's initiation: this concept's superset" },
    inside: { type: 'array', items: REF, description: 'Every node that holds it directly through the class thread, once, from any thread, by name' },
    elements: { type: 'integer', minimum: 0, description: 'How many keyed elements it holds directly, each once, that the point of view keeps' },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-sets',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A concept's sets, from its superset down, each with the sets it sits inside and its count of elements directly in it",
  description: [
    "The sets of a concept (`concept`, its header's tapestryKey): every node its class thread reaches from its superset, to any depth, the superset included, once, with a tapestryKey other than the placeholder {}. The rows are the sets graph list-concepts counts in `counts.sets`. A set is structure: it counts whoever wrote it.",
    "`sets` holds the page, each set as { tapestryKey, name, address, author, own, superset, inside, elements }. `superset` is true for the concept's own superset, and false for every other row, another concept's superset among them. `inside` lists every node that holds the set directly through the class thread, once, from this concept's thread or another's, as { tapestryKey, name }, by name from A to Z without case, then as written, then by tapestryKey; a holder keyed {} or with no key answers a null tapestryKey. `elements` counts the keyed elements the set holds directly, each once, that the point of view keeps.",
    "Read from a point of view: the owner's by default. An element counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff (GrapeRank's influence, above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF). `pov=everyone` counts every author's claims.",
    "Up to `limit` sets a page in tapestryKey order; `total` counts every row across the whole list. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `concept` and the `pov` that gave it.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, required: true, description: "A concept header's tapestryKey: list its sets" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the concept's sets in tapestryKey order, the concept, the point of view, how many sets there are in all, and the cursor for the next page (null on the last)",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'total', 'sets', 'cursor'],
      properties: {
        concept: { type: 'string', description: 'The concept header listed' },
        pov: R.POV,
        total: { type: 'integer', minimum: 0, description: 'How many sets there are, across the whole list' },
        sets: { type: 'array', items: SET, description: 'This page of the sets, in tapestryKey order' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const concept = inputs.concept;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-sets' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([concept, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && KEY.test(p)) : null;
    await conceptNode(read, concept);

    const T = types();
    const total = await read(countOf(T), { key: concept });
    const rows = await read(pageOf(T, limit + 1), { key: concept, after });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    const keys = page.items.map((r) => r.tapestryKey);
    const inside = new Map(keys.map((k) => [k, []]));
    const kept = new Map();
    if (keys.length) {
      for (const r of await read(insideOf(T), { keys })) {
        const list = inside.get(r.key);
        if (list && !list.some((x) => x.id === r.id)) list.push({ id: String(r.id), ...refOf(r) });
      }
      for (const r of await read(elementsOf(T), { keys, ...R.trustParams(pov) })) kept.set(r.key, asCount(r.kept));
    }
    const sets = page.items.map((r) => ({
      ...R.nodeOf(r, pov.own),
      superset: r.superset === true,
      inside: inside.get(r.tapestryKey).sort(holderOrder).map(({ tapestryKey, name }) => ({ tapestryKey, name })),
      elements: kept.get(r.tapestryKey) || 0,
    }));
    return {
      concept,
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total: total.length ? asCount(total[0].n) : 0,
      sets,
      cursor: page.cursor,
    };
  },
};
