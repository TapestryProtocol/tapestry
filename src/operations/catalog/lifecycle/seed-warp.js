'use strict';
/**
 * lifecycle seed-warp: firmware v2 into an empty graph, from the fibercode files the app carries, a warp and
 * the three wefts woven onto it, each on those before it (ADR fibercode-v2/0001, 0002). One transaction: the check wire judges what it wrote before the commit, and a broken end rolls it all
 * back. It never touches a graph that holds anything; moving a v1 graph to v2 is a migration, not built.
 */

const C = require('./_common');
const { refusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');

const D = (code, status, when) => Object.freeze({ code, status, when });
const NOT_EMPTY = D('not-empty', 409, 'The graph already holds a node; seed-warp writes into an empty graph only');
const NO_ASSISTANT = D('no-assistant', 409, "The instance has no assistant key, whose pubkey every firmware node's address carries");
const WARP_UNREADABLE = D('warp-unreadable', 409, "A firmware file the app carries isn't the recorded one, isn't canonical fibercode, or doesn't weave with the others");
const NOT_V2 = D('not-v2', 409, 'The instance is not set to run firmware v2 (TAPESTRY_FIRMWARE=v2)');

module.exports = {
  group: 'lifecycle',
  name: 'seed-warp',
  kind: 'write',
  access: 'owner-only',
  summary: 'Write firmware v2, from its fibercode files, into an empty graph',
  description: "Writes the firmware v2 files the app carries into an empty graph: the warp (firmware-slim.warp), then the wefts woven onto it, each on those before it (meaning.weft, nostr.weft, app.weft). It makes one node for each of their nodes and one link for each triple. A warp node's tapestryKey is its number, and a weft node's is the weft's name and its number (nostr#200000). Only the warp's nodes are firmware, which the app protects; a weft's are edited and deleted like any others. lifecycle load-weft adds more wefts. `wefts` lists each weft written, with its sha256. What is made in the app afterwards is numbered in a weft of its own, local (local#500000). Addresses under the instance's assistant, labels and JSON are added for the app. The firmware's rules R1 to R11 are judged before the commit, and nothing is written if any is broken. A graph that holds any node is refused (`not-empty`). Nothing is signed or sent to any relay. The instance must run with TAPESTRY_FIRMWARE=v2.",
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
    const ta = require('../graph/_concepts').assistant();
    if (!ta) throw refusal(NO_ASSISTANT.code, "This instance has no assistant key, so the firmware's nodes have no address. Nothing changed.");
    const fibercode = require('../../../firmware/v2/fibercode');
    let woven;
    try { woven = await fibercode.load(); } catch (e) { throw refusal(WARP_UNREADABLE.code, `The firmware files can't be used: ${e.message}. Nothing changed.`); }
    const target = require('../../../firmware/v2/target').buildTarget({ woven, ta });
    const { warp } = woven;
    const wefts = woven.wefts.map((w) => ({ name: w.weft.name, version: w.weft.version, sha256: w.sha256 }));
    const sums = new Map([[null, warp.sha256], ...wefts.map((w) => [w.name, w.sha256])]);
    const W = require('./_warp');
    const graph = require('../../graph');
    const store = require('./_store');
    const { KEY_RULE, UUID_INDEX, COUNTER, COUNTER_RULE } = require('../../../lib/tapestry-key-cypher');
    const L = require('./_local');
    const lock = await C.begin('seed-firmware');
    try {
      const at = new Date().toISOString();
      // R0: one node a key. Neo4j takes a rule and an index only in a transaction of their own; both are harmless alone.
      await graph.writeTransaction(async (tx) => {
        await tx.run(`CREATE CONSTRAINT ${KEY_RULE} IF NOT EXISTS FOR (n:TapestryNode) REQUIRE n.tapestryKey IS UNIQUE`);
        await tx.run(`CREATE INDEX ${UUID_INDEX} IF NOT EXISTS FOR (n:TapestryNode) ON (n.uuid)`);
        await tx.run(`CREATE CONSTRAINT ${COUNTER_RULE} IF NOT EXISTS FOR (c:${COUNTER}) REQUIRE c.name IS UNIQUE`);
      });
      const change = await graph.writeTransaction(async (tx) => {
        const read = (cypher, params) => tx.read(cypher, params);
        const there = await W.held(read);
        if (there.count) throw refusal(NOT_EMPTY.code, `The graph already holds ${there.count} node${there.count === 1 ? '' : 's'} (${there.labels.map((l) => l.join(':')).join(', ')}). seed-warp writes into an empty graph only. Nothing changed.`);
        await L.start(tx); // a counter left from before counts on: no number is given twice
        await W.write(tx, target, { sums, at });
        // The reader finds the firmware as this transaction holds it, so the check knows the nodes the rules name.
        F.invalidate();
        await F.ensure(read);
        await require('../../checkwire').requireTight(read);
        const entry = { at, caller: context && context.caller, operation: 'lifecycle seed-warp' };
        const seeded = await require('../../changes').recordChange(tx, { ...entry, changes: [{ change: 'warp-seeded', field: 'warp', now: warp.sha256, count: warp.nodes.size }] });
        for (const w of woven.wefts) await W.recordWeft(tx, { name: w.weft.name, version: w.weft.version, sha256: w.sha256, text: w.text, nodes: w.nodes.size }, entry);
        return seeded;
      });
      F.invalidate();
      await F.ensure((cypher, params) => graph.read(cypher, params));
      const keys = target.nodes.map((n) => n.key);
      const cacheOutOfDate = await require('./_seed').refreshCache({ json: keys, records: [] });
      return {
        sha256: warp.sha256, wefts, nodes: target.nodes.length, triples: target.links.length, tight: true, cacheOutOfDate, change,
        note: `Firmware v2 written: ${target.nodes.length} nodes and ${target.links.length} links, with no broken ends: the warp, and the wefts ${wefts.map((w) => `${w.name} ${w.version}`).join(', ')}. Nothing was signed or sent to any relay.${cacheOutOfDate ? ` The cache of ${cacheOutOfDate} nodes could not be built; cache rebuild can.` : ''}`,
      };
    } finally {
      F.invalidate(); // whatever it read inside a transaction that may have failed
      store.releaseLock(lock.runId);
    }
  },
};
