'use strict';
/**
 * graph list-concepts: every concept header, in name order, with its description, and on request its counts and where
 * it sits under the concept word (catalog §1; stories tapestry-explorer-read #1 and #2; ADRs tapestry-explorer-read/0001
 * Decision 1 and tapestry-explorer-read/0002 Decisions 1 and 2). A read: it opens no write transaction and
 * writes nothing. Its paging, its point of view and the shape of each row are the read conventions of
 * src/operations/reads.js, with C1's third exception: it answers concepts by name, so a rename between two pages can
 * move a concept (ADR graph-operations-first-slice/0011, Amendment 6). A cursor's position is [name, tapestryKey], the
 * last row of a page, so the cursor is a keyset over the order.
 *
 * A row is a keyed concept header, with a superset or with none, and the point of view judges it by the header's own
 * author. Its description follows the rule graph describe-concept follows, through _concepts.js's headersByKey. Its
 * counts come from the shared walks: its sets and its properties from _conceptParts.js, and its elements from
 * _walk.js's count, the one graph list-elements gives. Its placement comes from _conceptParts.js's placementGraph and
 * placementOf: structure, whoever wrote it, read once for the page.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
// The walk to a concept's elements and its count, shared with graph list-elements, graph list-misfits and graph
// describe-concept; the walks to its sets and its properties (ADR tapestry-explorer-read/0001 Decision 1).
const { types, countElements, asCount } = require('./_walk');
const { countParts, placementGraph, placementOf } = require('./_conceptParts');
// Each row's description, by the rule graph describe-concept follows (ADR tapestry-explorer-read/0002 Decision 1).
const { headersByKey } = require('./_concepts');

const READ = 'graph list-concepts';
const KEY = new RegExp(KEY_PATTERN);

/** A cursor's position: the last row's name (null when it has none) and its tapestryKey. */
const isPosition = (p) => Array.isArray(p) && p.length === 2
  && (p[0] === null || (typeof p[0] === 'string' && p[0].length > 0))
  && typeof p[1] === 'string' && KEY.test(p[1]);

/** The rows: each keyed concept header, once, judged by the point of view (C2). Nothing comes from input. */
function rowsOf() {
  return `MATCH (h:TapestryNode)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     WITH DISTINCT h
     ${R.trust('h')}`;
}

/** The count statement: how many rows there are, and how many the point of view keeps. */
const countOf = () => `${rowsOf()}
     RETURN count(h) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`;

/**
 * The page statement: up to `limit` of the rows the point of view keeps after the cursor's position ($afterName,
 * $afterKey; both null for the first page), by name without case, then the name as written, then tapestryKey, a row
 * with no name last. The text holds `limit`, a checked whole number.
 */
function pageOf(limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-concepts' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${rowsOf()}
     WHERE counts
     WITH h, coalesce(h.tapestryValue, h.name) AS named
     WITH h, CASE WHEN named = '' THEN null ELSE named END AS sortName
     WITH h, sortName, toLower(sortName) AS sortLower
     WHERE $afterKey IS NULL
        OR (sortName IS NULL AND ($afterName IS NOT NULL OR h.tapestryKey > $afterKey))
        OR sortLower > toLower($afterName)
        OR (sortLower = toLower($afterName) AND (sortName > $afterName OR (sortName = $afterName AND h.tapestryKey > $afterKey)))
     RETURN ${R.nodeColumns('h')}, sortName, sortLower
     ORDER BY sortLower, sortName, tapestryKey
     LIMIT ${limit}`;
}

/** One concept's counts: its sets and properties, whoever wrote them, and its elements from the point of view. */
async function countsOf(read, T, key, trust) {
  const { sets, properties } = await countParts(read, key);
  const { seen, kept } = await countElements(read, T, { fromConcept: true, direct: false }, { key, ...trust });
  return { sets, properties, elements: kept, leftOut: Math.max(0, seen - kept) };
}

const COUNTS = {
  type: 'object',
  required: ['sets', 'properties', 'elements', 'leftOut'],
  description: "The concept's counts, when counts was asked",
  properties: {
    sets: { type: 'integer', minimum: 0, description: 'Every set its class thread reaches from its superset, to any depth, the superset included' },
    properties: { type: 'integer', minimum: 0, description: 'Every property node that reaches its primary property through property membership, to any depth, the primary property included' },
    elements: { type: 'integer', minimum: 0, description: 'The elements its class thread reaches that the point of view keeps, each once: graph list-elements\' kept' },
    leftOut: { type: 'integer', minimum: 0, description: 'The elements the point of view leaves out: graph list-elements\' leftOut' },
  },
};

const READINGS = ['is-word', 'reaches-word', 'outside', 'under-none', 'no-superset'];
const PLACEMENT = {
  type: 'object',
  required: ['reading', 'chain'],
  description: 'Where the concept sits under the concept word, when placement was asked',
  properties: {
    reading: { type: 'string', enum: READINGS, description: 'is-word, reaches-word, outside, under-none or no-superset' },
    chain: {
      type: 'array',
      description: 'The concepts it sits under, nearest first; empty for is-word, under-none and no-superset',
      items: {
        type: 'object',
        required: ['tapestryKey', 'name'],
        properties: {
          tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
          name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
        },
      },
    },
  },
};

const CONCEPT = {
  type: 'object',
  required: [...R.NODE.required, 'description'],
  description: "A concept: its header as a node, answered (C3), with its description, and its counts and its placement when asked",
  properties: {
    ...R.NODE.properties,
    description: { type: 'string', nullable: true, description: "The concept's description: its description tag, else its json tag's conceptHeader.description; null when it has none" },
    counts: COUNTS,
    placement: PLACEMENT,
  },
};

module.exports = {
  group: 'graph',
  name: 'list-concepts',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Every concept header, in name order, with its description, and on request its counts and where it sits under the concept word',
  description: [
    'Every concept header of the graph: each node labelled ConceptHeader, or ListHeader for one the nostr import brought in, with a tapestryKey other than the placeholder {}, once, with a superset or with none, whether or not it has a signed record; the point of view (below) decides which count. A header with no superset counts 0 sets and 0 elements.',
    "Read from a point of view: the owner's by default. A concept counts when its header has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff (GrapeRank's influence, above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF). `pov=everyone` counts every author's claims. The answer says how many concepts the point of view kept and left out, across the whole list.",
    '`concepts` holds the page, each concept as { tapestryKey, name, address, author, own, description }. Its description is its description tag, else its json tag\'s conceptHeader.description, as graph describe-concept reads it; null when it has none or an empty one. With `counts`, it also carries { sets, properties, elements, leftOut }, and the answer says `counted`. `sets` counts every set the class thread reaches from the superset, to any depth, the superset included. `properties` counts every property node that reaches a primary property of the concept through property membership, to any depth, the primary property included; a field of the JSON schema with no property node counts for nothing. `elements` and `leftOut` are graph list-elements\' kept and leftOut for the concept. Sets and properties count whoever wrote them, and the point of view decides the elements. The counts go through every superset and every primary property a concept has, and take each node once. A node with no tapestryKey, or the placeholder {}, counts in none of the three.',
    "graph describe-concept gives a concept's properties by another rule. Its `properties` lists the nodes below the primary property, is null with two primary properties, leaves out a node under two parents or more than 32 levels down, and keeps a node keyed {}. This read's `properties` counts the primary property, counts through each of two primary properties, counts a node under two parents or more than 32 levels down, and leaves out a node keyed {}. GET /api/concept-graph/summaries counts the primary property alone.",
    "With `placement`, each concept also carries { reading, chain }: where it sits under the concept word. A concept sits under another when its superset sits inside a set of the other, through the class threads. `reading` is is-word for the concept word itself; reaches-word when a chain of concepts above it reaches the word; outside when one stops short of it; under-none when no concept stands above it; no-superset for a header with no superset. `chain` lists the concepts above it, nearest first, each as { tapestryKey, name }: a chain that reaches the word when one does, with the fewest steps; otherwise the fewest steps to the first concept that sits under no other. Between chains of equal length the names decide, from A to Z, compared without case, then as written, then by tapestryKey. A chain names no concept twice, and a loop ends it. Where every concept above sits under another, only loops, the chain goes to the last concept the walk reached. `chain` is empty for is-word, under-none and no-superset. Placement is structure: it reads every author's headers and sets, whatever the point of view, and it reads no element.",
    "Up to `limit` concepts a page, by name from A to Z compared without case, then by the name as written, then by tapestryKey; a concept with no name comes last. A concept's name is its tapestryValue, else its name. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `counts`, the `placement` and the `pov` that gave it. A concept renamed between two pages can move: to a page already read, so it is missed, or to one still to come, so it shows twice. A concept that stands under the same name through every page is answered exactly once; one added between pages before the cursor is not answered, and one added after it is.",
  ].join('\n\n'),
  inputs: {
    counts: { schema: { type: 'boolean', default: false }, description: "Add each concept's counts: its sets, its properties, and its elements from the point of view" },
    placement: { schema: { type: 'boolean', default: false }, description: 'Add where each concept sits under the concept word: its reading and its chain' },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'A page of the concepts in name order, each with its description and, when asked, its placement, whether they carry counts, the point of view and what it kept and left out, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['pov', 'kept', 'leftOut', 'counted', 'concepts', 'cursor'],
      properties: {
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many concepts the point of view kept, across the whole list' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many it left out, across the whole list' },
        counted: { type: 'boolean', description: 'Whether each concept carries its counts' },
        concepts: { type: 'array', items: CONCEPT, description: 'This page of the concepts, in name order' },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const counts = inputs.counts === true;
    const placement = inputs.placement === true;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-concepts' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([counts, placement, pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, isPosition) : null;

    const T = types();
    const trust = R.trustParams(pov);
    const total = await read(countOf(), trust);
    const seen = total.length ? asCount(total[0].seen) : 0;
    const kept = total.length ? asCount(total[0].kept) : 0;
    const rows = await read(pageOf(limit + 1), { ...trust, afterName: after ? after[0] : null, afterKey: after ? after[1] : null });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, [typeof last.sortName === 'string' ? last.sortName : null, last.tapestryKey]));

    const described = new Map((await headersByKey(read, page.items.map((row) => row.tapestryKey))).map((h) => [h.key, h.description]));
    const placed = placement ? await placementGraph(read) : null;
    const concepts = [];
    for (const row of page.items) {
      const concept = R.nodeOf(row, pov.own);
      const description = described.get(row.tapestryKey);
      concept.description = typeof description === 'string' && description !== '' ? description : null;
      if (counts) concept.counts = await countsOf(read, T, row.tapestryKey, trust);
      if (placed) concept.placement = placementOf(row.tapestryKey, placed);
      concepts.push(concept);
    }
    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      kept,
      leftOut: Math.max(0, seen - kept),
      counted: counts,
      concepts,
      cursor: page.cursor,
    };
  },
};
