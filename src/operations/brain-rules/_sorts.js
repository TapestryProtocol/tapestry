'use strict';
/**
 * What R4, R7 and R9 read of a node's sorts (story graph-operations-first-slice #62, ADR
 * graph-operations-first-slice/0062 Decision 1), beside _thread.js, which R3, R5 and R6 share:
 *   SORTS                                   the engine's four sorts, in its order, each { name, param }
 *   sortsOf(read, keys, params, { set })    one read for a page's keys → Map key → { <param>: bool, …, isSet }
 *   wayOf(ways, labels, node)               the way on by the first that fits: firmware's own, another author's, a concept
 *                                           header, a JSON schema, superset, set or property another graph operation makes,
 *                                           the instance's own
 *
 * sortsOf collects the sets above each node once, with collect(DISTINCT …), which Neo4j reads breadth first, each set
 * once, where _thread.js's inst() and isSet() walk up path by path: a ladder of sets two wide and twelve deep has 4,096
 * paths from its foot to its top and 23 sets (ADR 0062 Context 4). For each param named, whether an IS_THE_CONCEPT_FOR
 * link from the TapestryNode at that address starts at a set on the node's class thread: the sets its HAS_ELEMENT
 * links start at, and those at most 12 sets above them by IS_A_SUPERSET_OF. With `set`, whether the node is a set: an
 * IS_THE_CONCEPT_FOR link ends at it, or at a node at most 12 sets above it. A key two nodes share answers a row for
 * each; the rules judge neither node, as _thread.js's judge() has left the key unjudged. Opens nothing at load.
 */

const T = require('./_thread');

const concepts = () => require('../catalog/graph/_concepts');

/** The engine's four sorts, in its order; `param` names the concept read for a sort, null for the sets. */
const SORTS = Object.freeze([
  Object.freeze({ name: 'concept', param: 'kappa' }),
  Object.freeze({ name: 'relationship type', param: 'rho' }),
  Object.freeze({ name: 'set', param: null }),
  Object.freeze({ name: 'intension', param: 'nu' }),
]);

/** A param, as a Cypher parameter and a variable's suffix. */
const PARAM = /^[a-z][a-z0-9]*$/;

/**
 * For each of `keys`: for each param of `params`, whether that concept's class thread reaches the node, and with
 * `set`, whether it is a set. One read. → Map key → { [param]: bool, isSet: bool | undefined }
 */
async function sortsOf(read, keys, params, { set = false } = {}) {
  const list = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k))];
  const names = Object.keys(params || {});
  for (const p of names) if (!PARAM.test(p)) throw new Error(`_sorts: ${JSON.stringify(p)} is not a param name`);
  if (!list.length) return new Map();
  const { INIT, PROP, TERM } = concepts().rel();
  const columns = names.map((p) => `size([a IN thread WHERE EXISTS { MATCH (a)<-[:${INIT}]-(of_${p}:TapestryNode) WHERE of_${p}.uuid = $${p} }]) > 0 AS ${p}`);
  if (set) columns.push(`size([b IN above WHERE EXISTS { ()-[:${INIT}]->(b) }]) > 0 AS isSet`);
  const above = set
    ? `OPTIONAL MATCH (n)<-[:${PROP}*0..${T.DEPTH}]-(b)
     WITH key, n, thread, collect(DISTINCT b) AS above`
    : 'WITH key, thread';
  const rows = await read(
    `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     WHERE ${T.exempt('n')}
     OPTIONAL MATCH (n)<-[:${TERM}]-()<-[:${PROP}*0..${T.DEPTH}]-(a)
     WITH key, n, collect(DISTINCT a) AS thread
     ${above}
     RETURN key, ${columns.length ? columns.join(', ') : 'size(thread) AS sets'}`,
    { ...params, keys: list },
  );
  const out = new Map();
  for (const row of rows) {
    if (typeof row.key !== 'string') continue;
    const got = {};
    for (const p of names) got[p] = row[p] === true;
    if (set) got.isSet = row.isSet === true;
    out.set(row.key, got);
  }
  return out;
}

/**
 * The labels of a concept header, a concept's JSON schema, a superset or set, and a property, as _elements.js's
 * changedElsewhere reads them: graph add-to-concept and graph remove-from-concept refuse each (made-elsewhere), a Set
 * only with an address.
 */
const HEADER = Object.freeze(['ConceptHeader', 'ListHeader']);
const SCHEMA = Object.freeze(['JSONSchema']);
const SETS = Object.freeze(['Superset', 'Set']);
const PROPERTY = Object.freeze(['Property']);

/**
 * The way on for a finding's node from `ways` ({ firmware, theirs, header?, schema?, set?, made?, own }), by the first
 * that fits: one of firmware's own; another author's; a concept header (`header`); a concept's JSON schema (`schema`,
 * else `made`); a superset, or a set with an address (`set`, else `made`); a property (`made`); the instance's own. A
 * text left out falls to the next that fits. A node that is an element of a concept whose elements another operation
 * makes, with none of these labels, gets the instance's own text, which says so.
 */
function wayOf(ways, labels, node) {
  if (concepts().isFirmwareNode(node.address)) return ways.firmware;
  if (!node.own) return ways.theirs;
  const has = (list) => labels.some((l) => list.includes(l));
  if (ways.header && has(HEADER)) return ways.header;
  if (has(SCHEMA) && (ways.schema || ways.made)) return ways.schema || ways.made;
  if ((has(['Superset']) || (node.address && has(['Set']))) && (ways.set || ways.made)) return ways.set || ways.made;
  if (has(PROPERTY) && ways.made) return ways.made;
  return ways.own;
}

module.exports = { SORTS, sortsOf, wayOf, HEADER, SCHEMA, SETS, PROPERTY };
