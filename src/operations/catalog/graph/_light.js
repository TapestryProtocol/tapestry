'use strict';
/**
 * A light concept: one made with its header, its superset and its JSON schema node alone (story
 * graph-operations-first-slice #141, ADR graph-operations-first-slice/0141). The firmware's rules ask for no more, and a
 * concept from a firmware v2 file has the same three. graph create-concept makes one when it is asked to (`light`), and the
 * first write to its properties or its schema makes the rest (_fillOut.js).
 *
 *   LIGHT_ROLES             the three roles
 *   OTHER_ROLES             the five it lacks
 *   isLight(nodes, tops)    whether the nodes by role are a light concept's: the three, and none of the five. `tops` are
 *                           _properties.js's topsOf: a file's concept has its JSON schema node for one, so it isn't light
 *   lightOf(read, nodes, key)   the same, which reads the tops when the nodes leave the question open
 *   wholeWithThree(read, nodes, key)   'light', 'file' for a firmware v2 file's concept, or null for any other, which needs
 *                           all eight
 *   lightWhere(h, s, R)     the same, for a WHERE in which h is the header and s its JSON schema node
 *   lightRow(r)             the same, for a row of the audit routes, which name the roles their own way. They know no file's
 *                           concepts, whose three nodes are whole too
 *
 * A concept that has only some of the five is broken, and nothing here holds for it.
 */

const K = require('./_concepts');
const L = require('../../../lib/primaryPropertyLink');

const LIGHT_ROLES = Object.freeze(['conceptHeader', 'superset', 'jsonSchema']);
const OTHER_ROLES = Object.freeze(K.ROLES.filter((r) => !LIGHT_ROLES.includes(r)));
const held = (x) => typeof x === 'string';

const threeAlone = (nodes) => LIGHT_ROLES.every((r) => held(nodes[r])) && OTHER_ROLES.every((r) => !held(nodes[r]));
const isLight = (nodes, tops) => threeAlone(nodes) && tops.length === 0;

async function wholeWithThree(read, nodes, key) {
  if (!threeAlone(nodes)) return null;
  const tops = await require('./_properties').topsOf(read, key);
  if (isLight(nodes, tops)) return 'light';
  return tops.length === 1 && tops[0].schema && tops[0].key === nodes.jsonSchema ? 'file' : null;
}

async function lightOf(read, nodes, key) {
  return (await wholeWithThree(read, nodes, key)) === 'light';
}

const lightWhere = (h, s, R = K.rel()) => `(${s}.weft IS NULL AND ${s}.warp IS NULL AND EXISTS { MATCH (${h})-[:${R.INIT}]->(:Superset) }
       AND NOT EXISTS { MATCH ${L.down(h, '', R)} } AND NOT EXISTS { MATCH (${h})<-[:${[R.PROPERTIES, R.TREE, R.CORE, R.GRAPH].join('|')}]-() })`;

const lightRow = (r) => Boolean(r.superset && r.schema) && !(r.primaryProp || r.properties || r.coreGraph || r.conceptGraph || r.ptGraph);

module.exports = { LIGHT_ROLES, OTHER_ROLES, isLight, lightOf, wholeWithThree, lightWhere, lightRow };
