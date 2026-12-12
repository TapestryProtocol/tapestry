'use strict';
/**
 * graph list-labels: each stored label some row of graph list-nodes carries, with the number of rows that carry it
 * (story tapestry-explorer-nodes #1; ADR tapestry-explorer-nodes/0001 Decision 6). A read: it opens no write
 * transaction and writes nothing. Its point of view is C2's (src/operations/reads.js).
 *
 * Its rows are graph list-nodes' (Decision 1): each node labelled TapestryNode whose tapestryKey is text other than ''
 * and '{}', once, judged by the point of view, with no trust test from everyone's. One statement counts them by label.
 * It is not paged: a graph holds tens of labels, so the answer holds them all, as graph describe-node lists a node's
 * labels. That is no exception to C1, which pages a list of nodes or relationships.
 *
 * On a large graph, one whose stored count of TapestryNode is above BOUND (50,000), counting node by node would work
 * through millions of nodes, so each label CALL db.labels() lists comes instead with its stored count, Neo4j's own,
 * which reads no node (Amendment 3, _storedCounts.js). `stored` says which the counts are.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { asCount } = require('./_walk');
// The bound and Neo4j's own counts, shared with graph list-nodes (Amendment 3).
const { BOUND, storedCounts } = require('./_storedCounts');

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Labels A to Z without case, then as written. */
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);

/** Each label of graph list-nodes' rows, with how many carry it. Its parameters are trustParams. */
const countsOf = (everyone) => `MATCH (n:TapestryNode)
     WHERE n.tapestryKey > '' AND n.tapestryKey <> '{}'${everyone ? '' : `
     ${R.trust('n')}
     WHERE counts`}
     UNWIND labels(n) AS label
     RETURN label, count(*) AS count`;

/** Every stored label. */
const LABELS = 'CALL db.labels() YIELD label RETURN label';

module.exports = {
  group: 'graph',
  name: 'list-labels',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Each stored label the nodes of the graph carry, with how many carry it; on a graph of more than 50,000 nodes, the stored count of each',
  description: [
    "Each stored label some node of graph list-nodes carries, with the number of those nodes that carry it: each node labelled TapestryNode whose tapestryKey is text other than '' and the placeholder {}, once, whoever wrote it. A label only nodes with no key carry is absent, since those nodes are no row of graph list-nodes. So TapestryNode's count is graph list-nodes' total with no labels, and each label's count is its total with that label alone.",
    "Read from a point of view: the owner's by default, or `pov=everyone`, which counts every author's nodes. From the owner's, a node counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff; a person node's author is its own pubkey.",
    '`labels` holds them as { label, count }, from A to Z without case, then as written. Not paged: a graph holds tens of labels, so the answer holds them all.',
    "On a graph whose stored count of TapestryNode is above 50,000 (`bound`), the counts are stored counts instead, and `stored` is true: each label the graph holds comes with Neo4j's own count of the nodes that carry it, with a key or none, by any author, which reads no node. A stored count is the same from every point of view, and can be more than the nodes graph list-nodes lists, never fewer. A label whose stored count is 0 is absent.",
  ].join('\n\n'),
  inputs: {
    pov: R.POV_INPUT,
  },
  result: {
    description: 'Each label the nodes carry, with how many carry it, from A to Z, and the point of view; the bound of 50,000 nodes, and whether the counts are stored counts',
    schema: {
      type: 'object',
      required: ['pov', 'labels', 'bound', 'stored'],
      properties: {
        pov: R.POV,
        labels: {
          type: 'array',
          description: 'Each stored label some node carries, with how many carry it, from A to Z without case, then as written',
          items: {
            type: 'object',
            required: ['label', 'count'],
            properties: {
              label: { type: 'string', description: 'The label' },
              count: { type: 'integer', minimum: 1, description: 'How many nodes of graph list-nodes carry it, from the point of view; when stored is true, every node that carries it' },
            },
          },
        },
        bound: { type: 'integer', minimum: 1, description: 'The most nodes one call counts node by node: 50,000' },
        stored: { type: 'boolean', description: "Whether the counts are stored counts, Neo4j's own, the same from every point of view: true when the graph holds more than 50,000 TapestryNodes" },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const stored = (await storedCounts(read, ['TapestryNode'])).get('TapestryNode') > BOUND;
    let counts;
    if (stored) {
      const known = (await read(LABELS, {})).map((r) => r.label).filter((l) => typeof l === 'string');
      counts = [...(await storedCounts(read, known)).entries()].map(([label, count]) => ({ label, count })).filter((x) => x.count > 0);
    } else {
      const rows = await read(countsOf(pov.name === 'everyone'), R.trustParams(pov));
      counts = rows.filter((r) => typeof r.label === 'string').map((r) => ({ label: r.label, count: asCount(r.count) }));
    }
    const labels = counts.sort((a, b) => labelOrder(a.label, b.label));
    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      labels,
      bound: BOUND,
      stored,
    };
  },
};
