'use strict';
/**
 * Writing firmware v2 into an empty graph, for lifecycle seed-warp (the warp and the strata the app carries) and
 * lifecycle install-setup (the warp alone; its wefts follow, each as a load of its own).
 *
 *   seed({ woven, caller, operation, onStep })  → { target, change, cacheOutOfDate }
 *
 * woven is what fibercode's load gives: { warp, wefts, nodes, triples }. One transaction: the check wire judges what it
 * wrote before the commit, and a broken end rolls it all back. A graph that holds any node is refused (not-empty).
 * onStep(phase, done, total) is told as the work goes: 'write', then 'cache' for each node whose JSON is built.
 */

const C = require('./_common');
const { refusal } = require('../../refusal');

const D = (code, status, when) => Object.freeze({ code, status, when });
const NOT_EMPTY = D('not-empty', 409, 'The graph already holds a node; firmware is written into an empty graph only');
const NO_ASSISTANT = D('no-assistant', 409, "The instance has no assistant key, whose pubkey every firmware node's address carries");
const NOT_V2 = D('not-v2', 409, 'The instance is not set to run firmware v2 (TAPESTRY_FIRMWARE=v2)');

async function seed({ woven, caller, operation, onStep = () => {} }) {
  const F = require('../../../lib/installedFirmware');
  const ta = require('../graph/_concepts').assistant();
  if (!ta) throw refusal(NO_ASSISTANT.code, "This instance has no assistant key, so the firmware's nodes have no address. Nothing changed.");
  const target = require('../../../firmware/v2/target').buildTarget({ woven, ta });
  const { warp } = woven;
  const sums = new Map([[null, warp.sha256], ...woven.wefts.map((w) => [w.weft.name, w.sha256])]);
  const W = require('./_warp');
  const graph = require('../../graph');
  const store = require('./_store');
  const { KEY_RULE, UUID_INDEX, COUNTER, COUNTER_RULE } = require('../../../lib/tapestry-key-cypher');
  const L = require('./_local');
  const lock = await C.begin('seed-firmware');
  try {
    const at = new Date().toISOString();
    onStep('write', 0, 1);
    // R0: one node a key. Neo4j takes a rule and an index only in a transaction of their own; both are harmless alone.
    await graph.writeTransaction(async (tx) => {
      await tx.run(`CREATE CONSTRAINT ${KEY_RULE} IF NOT EXISTS FOR (n:TapestryNode) REQUIRE n.tapestryKey IS UNIQUE`);
      await tx.run(`CREATE INDEX ${UUID_INDEX} IF NOT EXISTS FOR (n:TapestryNode) ON (n.uuid)`);
      await tx.run(`CREATE CONSTRAINT ${COUNTER_RULE} IF NOT EXISTS FOR (c:${COUNTER}) REQUIRE c.name IS UNIQUE`);
    });
    const change = await graph.writeTransaction(async (tx) => {
      const read = (cypher, params) => tx.read(cypher, params);
      const there = await W.held(read);
      if (there.count) throw refusal(NOT_EMPTY.code, `The graph already holds ${there.count} node${there.count === 1 ? '' : 's'} (${there.labels.map((l) => l.join(':')).join(', ')}). Firmware is written into an empty graph only. Nothing changed.`);
      await L.start(tx); // a counter left from before counts on: no number is given twice
      await W.write(tx, target, { sums, at });
      // The reader finds the firmware as this transaction holds it, so the check knows the nodes the rules name.
      F.invalidate();
      await F.ensure(read);
      await require('../../checkwire').requireTight(read);
      const entry = { at, caller, operation };
      const seeded = await require('../../changes').recordChange(tx, { ...entry, changes: [{ change: 'warp-seeded', field: 'warp', now: warp.sha256, count: warp.nodes.size }] });
      for (const w of woven.wefts) await W.recordWeft(tx, { name: w.weft.name, version: w.weft.version, sha256: w.sha256, text: w.text, nodes: w.nodes.size }, entry);
      return seeded;
    });
    onStep('write', 1, 1);
    F.invalidate();
    await F.ensure((cypher, params) => graph.read(cypher, params));
    const keys = target.nodes.map((n) => n.key);
    let built = 0;
    const cacheOutOfDate = await require('./_seed').refreshCache({ json: keys, records: [] }, () => onStep('cache', ++built, keys.length));
    return { target, change, cacheOutOfDate };
  } finally {
    F.invalidate(); // whatever it read inside a transaction that may have failed
    store.releaseLock(lock.runId);
  }
}

module.exports = { NOT_EMPTY, NO_ASSISTANT, NOT_V2, seed };
