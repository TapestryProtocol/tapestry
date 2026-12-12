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
 */

const graph = require('../../graph');
const R = require('../../reads');
const { asCount } = require('./_walk');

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

module.exports = {
  group: 'graph',
  name: 'list-labels',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Each stored label the nodes of the graph carry, with how many carry it',
  description: [
    "Each stored label some node of graph list-nodes carries, with the number of those nodes that carry it: each node labelled TapestryNode whose tapestryKey is text other than '' and the placeholder {}, once, whoever wrote it. A label only nodes with no key carry is absent, since those nodes are no row of graph list-nodes. So TapestryNode's count is graph list-nodes' total with no labels, and each label's count is its total with that label alone.",
    "Read from a point of view: the owner's by default, or `pov=everyone`, which counts every author's nodes. From the owner's, a node counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff; a person node's author is its own pubkey.",
    '`labels` holds them as { label, count }, from A to Z without case, then as written. Not paged: a graph holds tens of labels, so the answer holds them all.',
  ].join('\n\n'),
  inputs: {
    pov: R.POV_INPUT,
  },
  result: {
    description: 'Each label the nodes carry, with how many carry it, from A to Z, and the point of view',
    schema: {
      type: 'object',
      required: ['pov', 'labels'],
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
              count: { type: 'integer', minimum: 1, description: 'How many nodes of graph list-nodes carry it, from the point of view' },
            },
          },
        },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const rows = await read(countsOf(pov.name === 'everyone'), R.trustParams(pov));
    const labels = rows
      .filter((r) => typeof r.label === 'string')
      .map((r) => ({ label: r.label, count: asCount(r.count) }))
      .sort((a, b) => labelOrder(a.label, b.label));
    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      labels,
    };
  },
};
