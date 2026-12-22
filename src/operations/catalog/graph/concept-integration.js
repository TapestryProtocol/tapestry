'use strict';
/**
 * graph concept-integration: the concept headers in view, the whole graph's or a tapestry's own, and the three kinds
 * of line between them, worked out from the graph when read and never stored: SUBSUMES (by subset), HAS_INSTANCE (by
 * element) and PROVIDES_VALUES_FOR (by values), each with the relationships behind it, route by route (story
 * tapestry-explorer-concept-headers-only #1; ADR tapestry-explorer-concept-headers-only/0001 Decisions 1 to 3).
 *
 * A read: it opens no write transaction, writes nothing and signs nothing. Its point of view and node shape follow
 * src/operations/reads.js. Every walk starts from a concept header, a superset or a set that holds a header and goes
 * only up the class threads, never down, so the millions of elements under a superset never enter it; a tapestry's own
 * nodes, and the authors a point of view scores, are found by key. The rule that turns its rows into lines, with the
 * budget it shares between them, is _integration.js's; statements 1 and 2 are graph picture's, in _conceptHeaders.js; a tapestry's own list
 * comes from _tapestry.js's readTapestryMembers.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { rel } = require('./_concepts');
const { KEY_PATTERN } = require('./_nodes');
const { UNKNOWN_TAPESTRY, readTapestryMembers } = require('./_tapestry');
const { supersetsStatement, keptHeaders } = require('./_conceptHeaders');
const { TYPES, ROUTE_CAP, STEP_BUDGET, LISTED_STEP_COST, integrationLines } = require('./_integration');
const { topOf, isTop } = require('./_tops');

/** The most relationships one answer's routes list, under the read's budget (ADR Amendment 1). */
const MOST_LISTED = (STEP_BUDGET / LISTED_STEP_COST).toLocaleString('en-US');

const text = (x) => (typeof x === 'string' && x.length > 0 ? x : null);
const validKey = (k) => typeof k === 'string' && k.length > 0 && k !== '{}';
const ref = (key, name) => ({ tapestryKey: key, name: text(name) });

// ── Label-anchored Cypher statements (Decision 1); 1 and 2 are in _conceptHeaders.js ──

/** 3. Each HAS_ELEMENT arriving at a concept header in view, from a keyed and kept node. */
const arrivalsStatement = (T) => `MATCH (h:ConceptHeader|ListHeader)
     WHERE h.tapestryKey IN $headers
     MATCH (x)-[:${T.TERM}]->(h)
     WHERE x:TapestryNode AND x.tapestryKey IS NOT NULL AND x.tapestryKey <> '' AND x.tapestryKey <> '{}'
     WITH DISTINCT x, h.tapestryKey AS hKey
     ${R.trust('x', ['hKey'])}
     WHERE counts
     RETURN DISTINCT x.tapestryKey AS fromKey, coalesce(x.tapestryValue, x.name) AS fromName, labels(x) AS labels, hKey`;

/** The part of statements 4a and 4b after their walk up: each IS_A_SUPERSET_OF into a node above, from a kept node. */
const intoAbove = (T) => `WITH DISTINCT z
     MATCH (y)-[:${T.PROP}]->(z)
     WHERE y:TapestryNode AND y.tapestryKey IS NOT NULL AND y.tapestryKey <> '' AND y.tapestryKey <> '{}'
     WITH DISTINCT y, z
     ${R.trust('y', ['z'])}
     WHERE counts
     RETURN DISTINCT y.tapestryKey AS fromKey, coalesce(y.tapestryValue, y.name) AS fromName,
                     z.tapestryKey AS toKey, coalesce(z.tapestryValue, z.name) AS toName`;

/** 4a. The class threads above the supersets in scope. */
const aboveSupersetsStatement = (T) => `MATCH (st:Superset)
     WHERE st.tapestryKey IN $supersets
     MATCH (st)<-[:${T.PROP}*0..]-(z)
     ${intoAbove(T)}`;

/** 4b. The class threads above the nodes that hold a concept header in view. */
const aboveHoldersStatement = (T) => `MATCH (h:ConceptHeader|ListHeader)
     WHERE h.tapestryKey IN $headers
     MATCH (h)<-[:${T.TERM}]-(x)
     MATCH (x)<-[:${T.PROP}*0..]-(z)
     ${intoAbove(T)}`;

/** 5. ENUMERATES from a superset in scope into a kept property of a property tree in view, at any depth. */
const propertyEnumsStatement = (T) => `MATCH (s:Superset)-[:${T.ENUM}]->(p:Property)-[:${T.MEMBER}*0..]->(pp)
     MATCH ${topOf(T, 'h:ConceptHeader|ListHeader')}
     WHERE s.tapestryKey IN $supersets AND ${isTop(T)}
       AND h.tapestryKey IN $headers
       AND p:TapestryNode AND p.tapestryKey IS NOT NULL AND p.tapestryKey <> '' AND p.tapestryKey <> '{}'
     WITH DISTINCT s, p, h.tapestryKey AS targetConcept
     ${R.trust('p', ['s', 'targetConcept'])}
     WHERE counts
     RETURN DISTINCT s.tapestryKey AS fromKey, coalesce(s.tapestryValue, s.name) AS fromName,
                     p.tapestryKey AS toKey, coalesce(p.tapestryValue, p.name) AS toName,
                     targetConcept`;

/** 6. ENUMERATES from a superset in scope into a kept JSON Schema node of a concept in view (graph picture's statement 6). */
const schemaEnumsStatement = (T) => `MATCH (s:Superset)-[:${T.ENUM}]->(js:JSONSchema)-[:${T.SCHEMA}]->(h:ConceptHeader|ListHeader)
     WHERE s.tapestryKey IN $supersets
       AND h.tapestryKey IN $headers
       AND js:TapestryNode AND js.tapestryKey IS NOT NULL AND js.tapestryKey <> '' AND js.tapestryKey <> '{}'
     WITH DISTINCT s, js, h.tapestryKey AS targetConcept
     ${R.trust('js', ['s', 'targetConcept'])}
     WHERE counts
     RETURN DISTINCT s.tapestryKey AS fromKey, coalesce(s.tapestryValue, s.name) AS fromName,
                     js.tapestryKey AS toKey, coalesce(js.tapestryValue, js.name) AS toName,
                     targetConcept`;

// ── Result schema ──

const NODE_REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', description: "The node's tapestryKey" },
    name: { type: 'string', nullable: true, description: "The node's name; null when it has none" },
  },
};

const STEP = {
  type: 'object',
  required: ['type', 'from', 'to'],
  description: 'One relationship of a route, as stored',
  properties: {
    type: { type: 'string', description: 'Its type: IS_A_SUPERSET_OF, HAS_ELEMENT or ENUMERATES' },
    from: NODE_REF,
    to: NODE_REF,
    toKind: { type: 'string', enum: ['property', 'schema'], description: "An ENUMERATES only: whether it runs into a property of the concept's property tree or into its JSON Schema node" },
  },
};

const LINE = {
  type: 'object',
  required: ['type', 'from', 'to', 'properties', 'routes', 'routesLeftOut'],
  description: 'One line between two concepts in view, or from a concept to itself, with the relationships behind it',
  properties: {
    type: { type: 'string', enum: TYPES, description: 'SUBSUMES (by subset), HAS_INSTANCE (by element) or PROVIDES_VALUES_FOR (by values)' },
    from: { type: 'string', description: "The tapestryKey of the concept header the line runs from" },
    to: { type: 'string', description: 'The tapestryKey of the concept header it runs to; equal to from for a concept to itself' },
    properties: { type: 'integer', minimum: 0, description: 'PROVIDES_VALUES_FOR: how many distinct properties of the to-concept it enumerates into; 0 for the other two types' },
    routes: {
      type: 'array',
      description: `The routes that make the line, each its relationships from the top down, by length and then by their keys; at most ${ROUTE_CAP}, and fewer, perhaps none, once the line's part of the read's budget is spent`,
      items: { type: 'array', items: STEP },
    },
    routesLeftOut: { type: 'integer', minimum: 0, description: `How many of the line's routes are not listed, held at ${Number.MAX_SAFE_INTEGER} (2^53 - 1); where the class threads under the line loop, a bounded listing counts them, and if it runs out this is a lower bound; at least 1 when no route is listed` },
  },
};

module.exports = {
  group: 'graph',
  name: 'concept-integration',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'The concept headers in view and the SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR lines worked out between them, each with its routes',
  description: [
    "Every keyed concept header in view, in name order, and the three kinds of line between them, worked out from the graph's class threads and enumerations each time it is read: SUBSUMES from A to B when A's superset sits above B's through IS_A_SUPERSET_OF; HAS_INSTANCE from A to B when B's concept header is an element, through HAS_ELEMENT, of A's superset or of a set under it; PROVIDES_VALUES_FOR from A to B when A's superset ENUMERATES a property in B's property tree or B's JSON Schema node. SUBSUMES and HAS_INSTANCE are nearest-only: a line stands when no other concept's superset lies between the two on at least one route. PROVIDES_VALUES_FOR has no rule of nearest. A concept that has itself as an instance, or provides values for its own properties, has a line to itself.",
    "With no `tapestry`, every keyed concept header the point of view keeps is in view. With `tapestry`, a tapestryKey, the kept concept headers its own list names are in view, and only those concepts count as lying between two others: a concept the tapestry does not hold is an ordinary set on a route, so a tapestry can draw a line the whole graph does not. `tapestry` answers the tapestry's `tapestryKey` and `name`, or null.",
    "Read from a point of view: the owner's by default, or `pov=everyone` for every author's claims. From the owner's point of view, a node counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF. `kept` and `leftOut` count the concept headers in view kept and left out by `pov`.",
    `Each line carries its \`routes\`, the relationships that make it from the top down: for SUBSUMES each IS_A_SUPERSET_OF from A's superset down to B's; for HAS_INSTANCE the same down to the set that holds B's header, then that HAS_ELEMENT; for PROVIDES_VALUES_FOR one ENUMERATES each, with \`toKind\` property or schema, and \`properties\` counts the distinct properties. A line keeps at most ${ROUTE_CAP} routes, the shortest first, and \`routesLeftOut\` counts the rest without listing them, held at 2^53 - 1. One budget bounds the work of finding, listing and counting routes, though not the walks up the class threads or the gathering of each line's direct routes, and it is shared fairly between the concepts in view and their lines: a line keeps the routes its part pays for, perhaps none, still the first in order, so one answer lists at most ${MOST_LISTED} relationships. Each concept and line keeps a floor of the budget, but the floors shrink as the concepts in view and the lines into a concept grow, so with many concepts in view a line may keep no route. Where the class threads under a line loop, a bounded listing counts its routes, so \`routesLeftOut\` may then be a lower bound; a line that keeps no route has a \`routesLeftOut\` of at least 1. Lines run by their from-concept's place in \`concepts\`, then SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then their to-concept's place.`,
    'Not paged: a graph holds tens to hundreds of concepts, so one answer holds every line. The lines are never stored and the read writes nothing; stored SUBSUMES, HAS_INSTANCE or PROVIDES_VALUES_FOR relationships are not read. The walks start from concept headers, their supersets and the sets that hold them, and go only up the class threads, never down; a tapestry\'s own nodes, and the authors a point of view scores, are found by key. So the read stays fast on large graphs.',
  ].join('\n\n'),
  inputs: {
    pov: R.POV_INPUT,
    tapestry: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "Optional: a tapestry's tapestryKey, to read its own concepts in place of the whole graph's" },
  },
  result: {
    description: 'The concept headers in view and the lines between them: `pov`, `kept`, `leftOut`, `tapestry`, `concepts` and `lines`',
    schema: {
      type: 'object',
      required: ['pov', 'kept', 'leftOut', 'tapestry', 'concepts', 'lines'],
      properties: {
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many concept headers in view the point of view kept' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many concept headers in view the point of view left out' },
        tapestry: { ...NODE_REF, nullable: true, description: 'The tapestry read, as its tapestryKey and name; null for the whole graph' },
        concepts: { type: 'array', items: R.NODE, description: 'The kept concept headers in view, in name order' },
        lines: { type: 'array', items: LINE, description: 'Every SUBSUMES, HAS_INSTANCE and PROVIDES_VALUES_FOR line between the concepts in view' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV, UNKNOWN_TAPESTRY],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const povAnswer = { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored };
    const trust = R.trustParams(pov);

    // The tapestry's own list, when one is asked: its node, refusing UNKNOWN_TAPESTRY, and the headers it names.
    let tapestry = null;
    let inScope;
    if (inputs.tapestry) {
      const m = await readTapestryMembers(read, inputs.tapestry, pov);
      tapestry = ref(m.tapRow.tapestryKey, m.tapRow.name);
      const listed = new Set(m.listedEntries.map((e) => e.uuid));
      inScope = (node, counts) => m.memberHeaderSet.has(node.tapestryKey) || (!counts && listed.has(node.address));
    }

    // 1. The concept headers in view.
    const { headers, kept, leftOut } = await keptHeaders(read, pov, inScope);
    const answer = (lines) => ({ pov: povAnswer, kept, leftOut, tapestry, concepts: headers, lines });
    if (headers.length === 0) return answer([]);

    const T = rel();
    const headerKeys = headers.map((h) => h.tapestryKey);
    const nameOf = new Map(headers.map((h) => [h.tapestryKey, h.name]));

    // 2. Their supersets: every kept superset of each.
    const supersetsOf = new Map();
    for (const row of await read(supersetsStatement(T), { ...trust, headers: headerKeys })) {
      if (!validKey(row.hKey) || !validKey(row.tapestryKey)) continue;
      if (!supersetsOf.has(row.hKey)) supersetsOf.set(row.hKey, []);
      const list = supersetsOf.get(row.hKey);
      if (!list.some((s) => s.tapestryKey === row.tapestryKey)) list.push(ref(row.tapestryKey, row.name));
    }
    const supersetKeys = [...new Set([...supersetsOf.values()].flat().map((s) => s.tapestryKey))];
    if (supersetKeys.length === 0) return answer([]);

    // 3. HAS_ELEMENT arriving at a concept header in view.
    const arrivals = [];
    for (const row of await read(arrivalsStatement(T), { ...trust, headers: headerKeys })) {
      if (!validKey(row.fromKey) || !validKey(row.hKey)) continue;
      arrivals.push({ type: T.TERM, from: ref(row.fromKey, row.fromName), to: ref(row.hKey, nameOf.get(row.hKey)) });
    }

    // 4. The class threads above them: above the supersets (4a), and above the nodes that hold a header (4b).
    const upEdges = [];
    const pushEdges = (rows) => {
      for (const row of rows) {
        if (validKey(row.fromKey) && validKey(row.toKey)) {
          upEdges.push({ type: T.PROP, from: ref(row.fromKey, row.fromName), to: ref(row.toKey, row.toName) });
        }
      }
    };
    pushEdges(await read(aboveSupersetsStatement(T), { ...trust, supersets: supersetKeys }));
    if (arrivals.length) pushEdges(await read(aboveHoldersStatement(T), { ...trust, headers: headerKeys }));

    // 5 and 6. ENUMERATES into a property tree, and into a JSON Schema node.
    const enumerations = [];
    const pushEnums = (rows, toKind) => {
      for (const row of rows) {
        if (!validKey(row.fromKey) || !validKey(row.toKey) || !validKey(row.targetConcept)) continue;
        enumerations.push({
          concept: row.targetConcept,
          step: { type: T.ENUM, from: ref(row.fromKey, row.fromName), to: ref(row.toKey, row.toName), toKind },
        });
      }
    };
    pushEnums(await read(propertyEnumsStatement(T), { ...trust, supersets: supersetKeys, headers: headerKeys }), 'property');
    pushEnums(await read(schemaEnumsStatement(T), { ...trust, supersets: supersetKeys, headers: headerKeys }), 'schema');

    return answer(integrationLines({ concepts: headers, supersetsOf, arrivals, upEdges, enumerations, scope: headerKeys }));
  },
};
