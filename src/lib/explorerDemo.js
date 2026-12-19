'use strict';
/**
 * What the Findings page's demo panel sends (docs/fibercode-v2/DEMO.md gives the same requests for curl). Firmware v2
 * only: the keys are nodes of its warp and its brainstorm weft, so a fresh stand-up needs nothing made first.
 *
 *   TRIES   writes through the main path that a rule refuses, by id. `inputs` go to the operation at `path`. The last one
 *           needs a link type in use: `before` makes one, its key is the batch's label `type`, and `after` takes it out.
 *   BREAK   Cypher for POST /api/neo4j/query, which nothing judges: a concept with no superset and no intension (R5, R7)
 *           that has an element though it isn't a set (R6). Run twice, it adds nothing more.
 *   REPAIR  deletes the node BREAK made, found by its mark, with its links. Nothing else carries the mark.
 */

const RELAY = 'brainstorm#100054'; // nos lol
const OTHER_RELAY = 'brainstorm#100050'; // dcosl brainstorm world
const LINK = { from: RELAY, to: OTHER_RELAY, type: 'FIBER_DEMO_LINK' };

const TRIES = Object.freeze({
  concept: { path: '/api/tapestry/graph/link-set', inputs: { set: 'brainstorm#100049', parent: '99008' } },
  sorts: { path: '/api/tapestry/graph/add-to-concept', inputs: { node: '99004', concept: '99003', tolerate: true } },
  type: {
    path: '/api/tapestry/graph/delete-node',
    inputs: (type) => ({ node: type }),
    before: { steps: [
      { op: 'create-element', as: 'type', inputs: { concept: '99001', name: 'fiber demo link', fields: { alias: LINK.type } } },
      { op: 'add-relationship', inputs: LINK },
    ] },
    after: LINK,
  },
});

const MARK = 'break-behind-the-check-wire';
const NODE = 'f1be0000-0000-4000-8000-0000000000de';

const BREAK = `MATCH (s:TapestryNode {tapestryKey: '99008'}), (e:TapestryNode {tapestryKey: '${RELAY}'}) `
  + `MERGE (d:TapestryNode:ListHeader:ConceptHeader {tapestryKey: '${NODE}'}) `
  + `SET d.fiberDemo = '${MARK}', d.name = 'demo: half-made concept', d.tapestryValue = 'demo: half-made concept', d.uuid = 'fiber-demo:half-made', d.kind = 39998, d.created_at = 1 `
  + 'MERGE (s)-[:HAS_ELEMENT]->(d) MERGE (d)-[:HAS_ELEMENT]->(e) '
  + 'RETURN d.name AS made';
const REPAIR = `MATCH (d:TapestryNode {fiberDemo: '${MARK}'}) DETACH DELETE d RETURN count(*) AS removed`;

module.exports = { TRIES, BREAK, REPAIR, MARK, NODE };
