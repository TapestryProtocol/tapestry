'use strict';
/**
 * lifecycle export-local: what was made in the app, written as local.weft and kept as a version (ADR fibercode-v2/0003).
 * The text is the one export-weft gives for `local`. This keeps it too, on a change entry as a load's file is kept: the
 * next version is compared with it, and other wefts can sit on it. With nothing changed since, it keeps nothing new.
 */

const C = require('./_common');
const L = require('./_local');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const { result, answerOf } = require('./_exported');

const NO_WARP = Object.freeze({ code: 'no-warp', status: 404, when: 'The graph holds no firmware that lifecycle seed-warp wrote' });

module.exports = {
  group: 'lifecycle',
  name: 'export-local',
  kind: 'write',
  access: 'owner-only',
  summary: 'What was made in the app as local.weft, kept as its next version',
  description: [
    "Writes the weft `local`, which every node made in the app is numbered in, as a canonical .weft file in `text`, and keeps it as a version: the first is 1, and each later one that differs is the next. Asked again with nothing changed, it answers the version it kept, byte for byte, and records nothing. lifecycle export-weft with weft local shows the same file without keeping it.",
    "It has an `on` line for each weft its triples name, at the version loaded. It can't sit on two wefts that number their nodes in the same block: links to the second are left out (`leftOut`, `sharesBlock`), and so is a node that belongs to no concept without them (`leftNodes`). A node's name, plural, slug and link alias are in the file. The fields and the description of each thing are in its text file, `textFile`, which is loaded with it; `valuesLeft` names each value that file can't say. A concept's description and its JSON schema are in neither.",
    "When a node or a link of the last version was taken out since, it is refused not-append-only: a weft's versions never remove anything.",
  ].join('\n\n'),
  inputs: {},
  result: { description: 'The file, as kept', schema: { ...result.schema, properties: { ...result.schema.properties, change: { ...CHANGE_ENTRY, nullable: true } } } },
  refusals: [NO_WARP, L.NO_LOCAL, L.NOT_APPEND_ONLY, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    const graph = require('../../graph');
    const W = require('./_warp');
    const store = require('./_store');
    const { sha256 } = require('../../../firmware/v2/fibercode');
    await require('../../../lib/installedFirmware').ensure((cypher, params) => graph.read(cypher, params));
    const lock = await C.begin('export-local');
    try {
      return await graph.writeTransaction(async (tx) => {
        const read = (cypher, params) => tx.read(cypher, params);
        if (!(await W.warpOf(read))) throw refusal(NO_WARP.code, 'The graph holds no firmware v2. lifecycle seed-warp writes it into an empty graph.');
        const now = await L.localNow(read, await W.loadedWefts(read));
        const change = now.changed
          ? await W.recordWeft(tx, { name: L.LOCAL, version: now.weft.version, sha256: sha256(now.text), text: now.text, textFile: now.textFile, nodes: now.nodes.size, was: now.was, change: 'weft-exported' }, { at: new Date().toISOString(), caller: context && context.caller, operation: 'lifecycle export-local' })
          : null;
        return { ...answerOf(now), change };
      });
    } finally {
      store.releaseLock(lock.runId);
    }
  },
};
