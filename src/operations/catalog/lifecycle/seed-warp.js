'use strict';
/**
 * lifecycle seed-warp: firmware v2 into an empty graph, from the fibercode files the app carries, a warp and
 * the weft woven onto it (ADR fibercode-v2/0001). One transaction: the check wire judges what it wrote before the commit, and a broken end rolls it all
 * back. It never touches a graph that holds anything; moving a v1 graph to v2 is a migration, not built.
 */

const C = require('./_common');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');

const D = (code, status, when) => Object.freeze({ code, status, when });
const NOT_EMPTY = D('not-empty', 409, 'The graph already holds a node; seed-warp writes into an empty graph only');
const NO_ASSISTANT = D('no-assistant', 409, "The instance has no assistant key, whose pubkey every firmware node's address carries");
const WARP_UNREADABLE = D('warp-unreadable', 409, "A firmware file the app carries isn't the recorded one, isn't canonical fibercode, or is a weft of another warp");
const NOT_V2 = D('not-v2', 409, 'The instance is not set to run firmware v2 (TAPESTRY_FIRMWARE=v2)');

module.exports = {
  group: 'lifecycle',
  name: 'seed-warp',
  kind: 'write',
  access: 'owner-only',
  summary: 'Write firmware v2, from its fibercode files, into an empty graph',
  description: "Writes the firmware v2 files the app carries into an empty graph: the warp (firmware-slim.warp), then the weft woven onto it (brainstorm.weft). It makes one node for each of their nodes and one link for each triple. A warp node's tapestryKey is its number, and a weft node's is the weft's name and its number (brainstorm#100000). `wefts` lists each weft written, with its sha256. Addresses under the instance's assistant, labels and JSON are added for the app. The firmware's rules R1 to R11 are judged before the commit, and nothing is written if any is broken. A graph that holds any node is refused (`not-empty`). Nothing is signed or sent to any relay. The instance must run with TAPESTRY_FIRMWARE=v2.",
  inputs: {},
  result: {
    description: 'What was written',
    schema: {
      type: 'object',
      properties: {
        sha256: { type: 'string', description: "The warp's sha256" },
        wefts: { type: 'array', description: 'Each weft woven onto it', items: { type: 'object', properties: { name: { type: 'string', description: "The weft's name" }, sha256: { type: 'string', description: "Its file's sha256" } } } },
        nodes: { type: 'integer', description: 'Nodes written' },
        triples: { type: 'integer', description: 'Links written' },
        tight: { type: 'boolean', description: 'Always true: a broken end would have refused the write' },
        cacheOutOfDate: { type: 'integer', description: "Nodes whose cache couldn't be built after the commit" },
        change: CHANGE_ENTRY,
        note: { type: 'string', description: 'What was done, in words' },
      },
    },
  },
  refusals: [NOT_V2, NOT_EMPTY, NO_ASSISTANT, WARP_UNREADABLE, C.BUSY, C.GRAPH_UNAVAILABLE],

  async run(inputs, context) {
    const F = require('../../../lib/installedFirmware');
    if (!F.isV2()) throw refusal(NOT_V2.code, 'This instance runs firmware v1: TAPESTRY_FIRMWARE is not v2. Nothing changed.');
    const ta = require('../graph/_concepts').assistant();
    if (!ta) throw refusal(NO_ASSISTANT.code, "This instance has no assistant key, so the firmware's nodes have no address. Nothing changed.");
    const fibercode = require('../../../firmware/v2/fibercode');
    let woven;
    try { woven = fibercode.load(); } catch (e) { throw refusal(WARP_UNREADABLE.code, `The firmware files can't be used: ${e.message}. Nothing changed.`); }
    const target = require('../../../firmware/v2/target').buildTarget({ woven, ta });
    const { warp } = woven;
    const wefts = woven.wefts.map((w) => ({ name: w.weft.name, sha256: w.sha256 }));
    const sums = new Map([[null, warp.sha256], ...wefts.map((w) => [w.name, w.sha256])]);
    const W = require('./_warp');
    const graph = require('../../graph');
    const store = require('./_store');
    const { KEY_RULE, UUID_INDEX } = require('../../../lib/tapestry-key-cypher');
    const lock = await C.begin('seed-firmware');
    try {
      const at = new Date().toISOString();
      // R0: one node a key. Neo4j takes a rule and an index only in a transaction of their own; both are harmless alone.
      await graph.writeTransaction(async (tx) => {
        await tx.run(`CREATE CONSTRAINT ${KEY_RULE} IF NOT EXISTS FOR (n:TapestryNode) REQUIRE n.tapestryKey IS UNIQUE`);
        await tx.run(`CREATE INDEX ${UUID_INDEX} IF NOT EXISTS FOR (n:TapestryNode) ON (n.uuid)`);
      });
      const change = await graph.writeTransaction(async (tx) => {
        const read = (cypher, params) => tx.read(cypher, params);
        const there = await W.held(read);
        if (there.count) throw refusal(NOT_EMPTY.code, `The graph already holds ${there.count} node${there.count === 1 ? '' : 's'} (${there.labels.map((l) => l.join(':')).join(', ')}). seed-warp writes into an empty graph only. Nothing changed.`);
        await W.write(tx, target, { sums, at });
        // The reader finds the firmware as this transaction holds it, so the check knows the nodes the rules name.
        F.invalidate();
        await F.ensure(read);
        await require('../../checkwire').requireTight(read);
        return require('../../changes').recordChange(tx, {
          at, caller: context && context.caller, operation: 'lifecycle seed-warp',
          changes: [{ change: 'warp-seeded', field: 'warp', now: warp.sha256, count: target.nodes.length }],
        });
      });
      F.invalidate();
      await F.ensure((cypher, params) => graph.read(cypher, params));
      const keys = target.nodes.map((n) => n.key);
      const cacheOutOfDate = await require('./_seed').refreshCache({ json: keys, records: [] });
      return {
        sha256: warp.sha256, wefts, nodes: target.nodes.length, triples: target.links.length, tight: true, cacheOutOfDate, change,
        note: `Firmware v2 written: ${target.nodes.length} nodes and ${target.links.length} links, with no broken ends: the warp, and the ${wefts.map((w) => w.name).join(', ')} weft. Nothing was signed or sent to any relay.${cacheOutOfDate ? ` The cache of ${cacheOutOfDate} nodes could not be built; cache rebuild can.` : ''}`,
      };
    } finally {
      F.invalidate(); // whatever it read inside a transaction that may have failed
      store.releaseLock(lock.runId);
    }
  },
};
