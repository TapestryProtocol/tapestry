'use strict';
/**
 * graph list-words: every word's tapestryKey, a page at a time by cursor, from a point of view (story
 * tapestry-explorer-validation #1; ADR tapestry-explorer-validation/0001 Decision 1). The Explorer's Nodes tab reads it
 * for "Check every word", to know every word there is to check. A read: it opens no write transaction and writes
 * nothing. Its paging and its point of view are the read conventions of src/operations/reads.js (C1, C2).
 *
 * A word is a row graph list-nodes answers with the kind word, from the same point of view: labelled TapestryNode, keyed
 * with text other than '' and '{}', of none of the first four kinds (_nodeRows.js's KIND, list-nodes' own test), and
 * reached by some concept's class thread. The walk goes down from the headers (_nodeRows.js's threadDown), the pattern
 * _walk.js's conceptsOf walks up, so nodes outside every class thread, the web-of-trust users of a large instance among
 * them, are never met.
 *
 * One call sends two statements, and one more from the owner's point of view, which reads whether scores exist:
 *   total  every word the point of view keeps: one count
 *   page   those after the cursor's key, in tapestryKey order, `limit` + 1 of them, so the page knows whether more come
 * The limit is a checked whole number, written into the statement's text (C1).
 */

const graph = require('../../graph');
const R = require('../../reads');
const { asCount } = require('./_walk');
// The kind test and the class thread down from the headers, shared with graph list-nodes (Decision 5).
const { KIND, threadDown } = require('./_nodeRows');

const READ = 'graph list-words';

/** The words the point of view keeps, walked down from the headers, each once; with `paged`, only those after $after. */
const wordsOf = (paged) => `${threadDown()}
     WITH DISTINCT n
     WHERE n:TapestryNode AND n.tapestryKey > '' AND n.tapestryKey <> '{}' AND ${KIND} IS NULL${paged ? `
       AND ($after IS NULL OR n.tapestryKey > $after)` : ''}
     ${R.trust('n')}
     WHERE counts`;

/** The total statement. */
const totalOf = () => `${wordsOf(false)}
     RETURN count(n) AS total`;

/** The page statement: up to `limit` words after $after, by tapestryKey. */
function pageOf(limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-words' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${wordsOf(true)}
     RETURN n.tapestryKey AS tapestryKey
     ORDER BY tapestryKey
     LIMIT ${limit}`;
}

module.exports = {
  group: 'graph',
  name: 'list-words',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "Every word's tapestryKey (`words`), a page at a time by cursor, from a point of view: each node `graph list-nodes` lists with the kind word",
  description: [
    "Every word of the graph, once: each node `graph list-nodes` lists with the kind word, judged from the same point of view. A word is a node labelled TapestryNode whose tapestryKey is text other than '' and the placeholder {}, that is none of a tag node (labelled NostrEventTag), a change entry (GraphChange), a person node (NostrUser) or a placeholder (rules check-brain's R1 test), and that some concept's class thread reaches: from its concept header, through its superset and the sets below it. A concept header can be a word. Read from a point of view: the owner's by default, or `pov=everyone`, which counts every author's nodes; from the owner's, a word counts as `graph list-nodes` counts a row.",
    "`words` holds the page, each as { tapestryKey }, up to `limit` a page in tapestryKey order. `total` counts every word from the point of view, the same on every page. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the point of view that gave it. `graph check-nodes` checks up to 100 of the words at a time; `graph list-nodes` with words=false lists every other row. Changes nothing.",
  ].join('\n\n'),
  inputs: {
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
    pov: R.POV_INPUT,
  },
  result: {
    description: 'A page of the words (`words`), how many words there are from the point of view (`total`), the point of view, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['pov', 'total', 'words', 'cursor'],
      properties: {
        pov: R.POV,
        total: { type: 'integer', minimum: 0, description: 'How many words there are from the point of view: the same on every page' },
        words: {
          type: 'array',
          description: 'This page of the words, in tapestryKey order',
          items: { type: 'object', required: ['tapestryKey'], properties: { tapestryKey: { type: 'string', description: "The word's tapestryKey" } } },
        },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-words' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([pov.name]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, (p) => typeof p === 'string' && p !== '') : null;
    const trust = R.trustParams(pov);

    const counted = await read(totalOf(), trust);
    const rows = await read(pageOf(limit + 1), { ...trust, after });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, last.tapestryKey));
    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total: counted.length ? asCount(counted[0].total) : 0,
      words: page.items.map((r) => ({ tapestryKey: r.tapestryKey })),
      cursor: page.cursor,
    };
  },
};
