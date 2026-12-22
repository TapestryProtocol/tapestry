'use strict';
/**
 * lifecycle export-tapestry: one tapestry made in the app, as a .weft file of its own, kept as a version (ADR
 * fibercode-v2/0004). export-local writes everything made here; this writes the part of it one tapestry holds, with the
 * numbers it has there. It keeps each version that differs, as export-local does, so the next can be held to it.
 */

const C = require('./_common');
const L = require('./_local');
const T = require('./_tapestryWeft');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const { keyInput } = require('../graph/_nodes');
const { result, answerOf } = require('./_exported');

const NO_WARP = Object.freeze({ code: 'no-warp', status: 404, when: 'The graph holds no firmware that lifecycle seed-warp wrote' });
const named = (description, more = {}) => ({ type: 'array', description, items: { type: 'object', properties: { key: { type: 'string', description: "The node's tapestryKey" }, name: { type: 'string', description: 'Its name' }, ...more } } });

module.exports = {
  group: 'lifecycle',
  name: 'export-tapestry',
  kind: 'write',
  access: 'owner-only',
  summary: 'One tapestry made in the app as its own .weft file, kept as its next version',
  description: [
    "Writes the concepts a tapestry lists, with their core nodes, sets, properties and elements, as a canonical .weft file in `text`, named by the tapestry's slug. Each node keeps its number in the weft local, so local#10000000 here is weft-test#10000000 in a graph that loads weft-test.weft. The tapestry's own node is not in the file: the weft is the tapestry. One that lists no concept is a file with no node.",
    "It is kept as a version: the first is 1, and each later one that differs is the next. Asked again with nothing changed, it answers the version it kept, byte for byte, and records nothing. When a node or a link of the last version was taken out since, or a concept was taken off the tapestry's list, it is refused not-append-only: a weft's versions never remove anything.",
    "What the file can't hold is told, never dropped in silence. `outside` names what was made here and its nodes link to, and the tapestry doesn't hold; those links are not in the file. `elsewhere` names the concepts it lists that are in another weft the file doesn't sit on, and `missing` what it lists that the graph doesn't hold. `leftOut`, `leftNodes`, `sharesBlock`, `valuesLeft` and the text file in `textFile` are as for lifecycle export-local.",
  ].join('\n\n'),
  inputs: { tapestry: keyInput("The tapestry's tapestryKey, as lifecycle list-wefts gives it under `tapestries`") },
  result: {
    description: 'The file, as kept',
    schema: {
      ...result.schema,
      required: [...result.schema.required, 'outside', 'elsewhere', 'missing', 'change'],
      properties: {
        ...result.schema.properties,
        outside: named('Nodes made here that its nodes link to and the tapestry does not hold'),
        elsewhere: named('Concepts it lists that are in a weft the file does not sit on', { weft: { type: 'string', description: 'That weft' } }),
        missing: { type: 'array', items: { type: 'string' }, description: 'What it lists that the graph does not hold, by slug or address' },
        change: { ...CHANGE_ENTRY, nullable: true },
      },
    },
  },
  refusals: [NO_WARP, T.UNKNOWN, L.NOT_APPEND_ONLY, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    const graph = require('../../graph');
    const W = require('./_warp');
    const store = require('./_store');
    const { sha256 } = require('../../../firmware/v2/fibercode');
    await require('../../../lib/installedFirmware').ensure((cypher, params) => graph.read(cypher, params));
    const lock = await C.begin('export-tapestry');
    try {
      return await graph.writeTransaction(async (tx) => {
        const read = (cypher, params) => tx.read(cypher, params);
        if (!(await W.warpOf(read))) throw refusal(NO_WARP.code, 'The graph holds no firmware v2. lifecycle seed-warp writes it into an empty graph.');
        const now = await T.tapestryNow(read, await W.loadedWefts(read), inputs.tapestry);
        const change = now.changed
          ? await W.recordTapestry(tx, { tapestry: inputs.tapestry, name: now.weft.name, version: now.weft.version, sha256: sha256(now.text), text: now.text, textFile: now.textFile, nodes: now.nodes.size, was: now.was }, { at: new Date().toISOString(), caller: context && context.caller, operation: 'lifecycle export-tapestry' })
          : null;
        return { ...answerOf(now), outside: now.outside, elsewhere: now.elsewhere, missing: now.missing, change };
      });
    } finally {
      store.releaseLock(lock.runId);
    }
  },
};
