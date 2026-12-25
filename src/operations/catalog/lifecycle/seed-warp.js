'use strict';
/**
 * lifecycle seed-warp: firmware v2 into an empty graph, from the fibercode files the app carries, a warp and
 * the three wefts woven onto it, each on those before it (ADR fibercode-v2/0001, 0002). One transaction: the check wire judges what it wrote before the commit, and a broken end rolls it all
 * back. It never touches a graph that holds anything; moving a v1 graph to v2 is a migration, not built.
 */

const C = require('./_common');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');

const { NOT_EMPTY, NO_ASSISTANT, NOT_V2, seed } = require('./_seedWarp');

const WARP_UNREADABLE = Object.freeze({ code: 'warp-unreadable', status: 409, when: "A firmware file the app carries isn't the recorded one, isn't canonical fibercode, or doesn't weave with the others" });

module.exports = {
  group: 'lifecycle',
  name: 'seed-warp',
  kind: 'write',
  access: 'owner-only',
  summary: 'Write firmware v2, from its fibercode files, into an empty graph',
  description: "Writes the firmware v2 files the app carries into an empty graph: the warp (firmware-slim.warp), then the wefts woven onto it, each on those before it (meaning.weft, json.weft, nostr.weft, wot.weft, neo4j.weft, app.weft). It makes one node for each of their nodes and one link for each triple. A warp node's tapestryKey is its number, and a weft node's is the weft's name and its number (nostr#200000). Only the warp's nodes are firmware, which the app protects; a weft's are edited and deleted like any others. lifecycle load-weft adds more wefts. `wefts` lists each weft written, with its sha256. What is made in the app afterwards is numbered in a weft of its own, local (local#10000000). Addresses under the instance's assistant, labels and JSON are added for the app. The firmware's rules R1 to R11 are judged before the commit, and nothing is written if any is broken. A graph that holds any node is refused (`not-empty`). Nothing is signed or sent to any relay. The instance must run with TAPESTRY_FIRMWARE=v2.",
  inputs: {},
  result: {
    description: 'What was written',
    schema: {
      type: 'object',
      properties: {
        sha256: { type: 'string', description: "The warp's sha256" },
        wefts: { type: 'array', description: 'Each weft woven onto it', items: { type: 'object', properties: { name: { type: 'string', description: "The weft's name" }, version: { type: 'integer', description: 'Its version' }, sha256: { type: 'string', description: "Its file's sha256" } } } },
        nodes: { type: 'integer', description: 'Nodes written' },
        triples: { type: 'integer', description: 'Links written' },
        tight: { type: 'boolean', description: 'Always true: a broken end would have refused the write' },
        cacheOutOfDate: { type: 'integer', description: "Nodes whose cache couldn't be built after the commit" },
        change: CHANGE_ENTRY,
        note: { type: 'string', description: 'What was done, in words' },
      },
    },
  },
  refusals: [NOT_V2, NOT_EMPTY, NO_ASSISTANT, WARP_UNREADABLE, require('../../checkwire').BROKEN_END, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    const F = require('../../../lib/installedFirmware');
    if (!F.isV2()) throw refusal(NOT_V2.code, 'This instance runs firmware v1: TAPESTRY_FIRMWARE is not v2. Nothing changed.');
    const fibercode = require('../../../firmware/v2/fibercode');
    let woven;
    try { woven = await fibercode.load(); } catch (e) { throw refusal(WARP_UNREADABLE.code, `The firmware files can't be used: ${e.message}. Nothing changed.`); }
    const wefts = woven.wefts.map((w) => ({ name: w.weft.name, version: w.weft.version, sha256: w.sha256 }));
    const { target, change, cacheOutOfDate } = await seed({ woven, caller: context && context.caller, operation: 'lifecycle seed-warp' });
    return {
      sha256: woven.warp.sha256, wefts, nodes: target.nodes.length, triples: target.links.length, tight: true, cacheOutOfDate, change,
      note: `Firmware v2 written: ${target.nodes.length} nodes and ${target.links.length} links, with no broken ends: the warp, and the wefts ${wefts.map((w) => `${w.name} ${w.version}`).join(', ')}. Nothing was signed or sent to any relay.${cacheOutOfDate ? ` The cache of ${cacheOutOfDate} nodes could not be built; cache rebuild can.` : ''}`,
    };
  },
};
