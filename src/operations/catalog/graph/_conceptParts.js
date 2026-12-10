'use strict';
/**
 * The walks from a concept to its sets and to its properties, and the statements that count them (ADR
 * tapestry-explorer-read/0001 Decision 1, "One source for the walks"). _walk.js keeps the walk to a concept's elements;
 * this module keeps the other two. graph list-concepts builds its counts on them, and a later Sets or Properties table
 * pages over the same walks, so the table and the count can't drift.
 *
 *   setsWalk(T)            the walk from a concept header to `s`: its superset, then every node the class thread's
 *                          propagation reaches from it, to any depth, the superset included. T is _walk.js's types().
 *                          Its parameter is $key, the header's tapestryKey
 *   propertiesWalk(rels)   the walk from a concept header to `p`: its primary property, then every node labelled
 *                          Property that reaches it through property membership, to any depth, the primary property
 *                          included. rels is _concepts.js's rel(). Its parameter is $key. The walk runs toward the
 *                          primary property, so it never passes the JSON schema above it
 *   countParts(read, key)  both walks counted → { sets, properties }
 *
 * A walk goes through every superset or primary property a concept has, and the count takes each node once. Sets and
 * properties are structure: they count whoever wrote them. A node with no tapestryKey or the placeholder '{}' counts for
 * nothing, as _walk.js's count leaves one out. Each walk uses *0.. and keeps distinct end nodes, so a loop ends it.
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const { types, asCount } = require('./_walk');
const { rel } = require('./_concepts');

/** The walk to `s`, a concept's sets, its superset among them. Nothing comes from input. */
function setsWalk(T) {
  return `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s)`;
}

/** The walk to `p`, a concept's property nodes, its primary property among them. Nothing comes from input. */
function propertiesWalk(rels) {
  return `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     MATCH (h)<-[:${rels.PRIMARY}]-(:Property)<-[:${rels.MEMBER}*0..]-(p:Property)`;
}

/** Each keyed node at the end of `walk`, ending at `v`, once: how many there are. */
const countOf = (walk, v) => `${walk}
       WITH DISTINCT ${v}
       WHERE ${v}.tapestryKey IS NOT NULL AND ${v}.tapestryKey <> '{}'
       RETURN count(${v}) AS n`;

/** The concept header keyed `key`: how many sets and how many property nodes it has. */
async function countParts(read, key) {
  const sets = await read(countOf(setsWalk(types()), 's'), { key });
  const properties = await read(countOf(propertiesWalk(rel()), 'p'), { key });
  return {
    sets: sets.length ? asCount(sets[0].n) : 0,
    properties: properties.length ? asCount(properties[0].n) : 0,
  };
}

module.exports = { setsWalk, propertiesWalk, countParts };
