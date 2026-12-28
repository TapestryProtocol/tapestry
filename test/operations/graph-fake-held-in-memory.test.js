'use strict';
/**
 * Parity and lifecycle tests for { holdInMemory: true } in test/helpers/graphFake.js and
 * test/helpers/cypherGraphFake.js, and its wiring in test/helpers/operationsHarness.js.
 *
 * Auto-discovered by the gate under test/operations/ (no registry entry needed).
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { isDeepStrictEqual } = require('util');
const neo4j = require('neo4j-driver');
const S = require('../helpers/graphOpsSuite');
const GF = require('../helpers/graphFake');
const CG = require('../helpers/cypherGraphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: stand-in graph held in memory');
const HARNESS = path.join(ROOT, 'test/helpers/operationsHarness.js');

const READ_ONE = 'MATCH (n:TapestryNode {tapestryKey: $k}) RETURN n';
const READ_NAME = 'MATCH (n:TapestryNode {tapestryKey: $k}) RETURN n.name AS name';
const READ_PATH = 'MATCH (a:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(t:NostrEventTag) RETURN t.value AS val';
const CREATE_KEY = (label) => `CREATE (n:TapestryNode {tapestryKey: $k, name: '${label}'}) RETURN n.tapestryKey AS key`;
const CREATE_ENTRY = 'CREATE (c:GraphChange:TapestryNode {tapestryKey: $k, operation: $op}) RETURN c.tapestryKey AS key';
const COPY_SET = 'UNWIND $rows AS row MATCH (n:TapestryNode {tapestryKey: row.key}) WHERE NOT n:GraphChange SET n += row.props RETURN count(n) AS n';
const LOCK_STMT = 'MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock RETURN n.tapestryKey AS key';
const MERGE_REL = 'MATCH (a:TapestryNode {tapestryKey: $a}), (b:TapestryNode {tapestryKey: $b}) MERGE (a)-[r:LINK]->(b) RETURN count(r) AS n';
const DELETE_REL = 'MATCH (a:TapestryNode {tapestryKey: $a})-[r:LINK]->(b:TapestryNode {tapestryKey: $b}) DELETE r RETURN count(r) AS n';
const DETACH_NODE = 'MATCH (n:TapestryNode {tapestryKey: $k}) WHERE NOT n:GraphChange DETACH DELETE n';

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

function baseState(extra = {}) {
  return {
    nodes: [
      { eid: 1, labels: ['TapestryNode', 'NostrEvent'], props: { tapestryKey: 'k0', uuid: 'u0', name: 'init', tags: ['a', 'b'], meta: { count: 1 } } },
      { eid: 2, labels: ['TapestryNode'], props: { tapestryKey: 'k2', name: 'other' } },
      { eid: 3, labels: ['TapestryNode', 'NostrEventTag'], props: { tapestryKey: 't1', type: 'json', value: '{"x":1}' } },
    ],
    rels: [
      { eid: 4, type: 'HAS_TAG', from: 1, to: 3, props: {} },
      { eid: 5, type: 'LINK', from: 1, to: 2, props: {} },
    ],
    failures: {},
    log: [],
    nextEid: 6,
    ...extra,
  };
}

function makeDir(label, mod, st = baseState()) {
  const dir = tmp(`ghm-${label}-`);
  const file = path.join(dir, 'graph.json');
  mod.writeState(file, JSON.parse(JSON.stringify(st)));
  return { dir, file };
}

function encodeInts(v) {
  if (neo4j.isInt(v)) return { __isNeoInt: true, str: v.toString() };
  if (Array.isArray(v)) return v.map(encodeInts);
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeInts(x)]));
  }
  return v;
}

async function bothModes(label, mod, st, fn) {
  const dDisk = makeDir(`${label}-disk`, mod, st);
  const dMem = makeDir(`${label}-mem`, mod, st);
  const fDisk = mod.fakeGraph(dDisk.file);
  const fMem = mod.fakeGraph(dMem.file, { holdInMemory: true });
  assert(fDisk.holdsInMemory === undefined, `${label}: default fake must not set holdsInMemory`);
  assert(fMem.holdsInMemory === true && typeof fMem.flush === 'function', `${label}: holdInMemory fake must expose holdsInMemory and flush`);

  const outDisk = await fn(fDisk, dDisk.file, false);
  const outMem = await fn(fMem, dMem.file, true);
  if (fMem.flush) fMem.flush();

  const stDisk = mod.readState(dDisk.file);
  const stMem = mod.readState(dMem.file);
  assert(isDeepStrictEqual(encodeInts(outMem), encodeInts(outDisk)),
    `${label}: outputs differ\n  disk=${show(encodeInts(outDisk))}\n  mem=${show(encodeInts(outMem))}`);
  assert(isDeepStrictEqual(stMem, stDisk),
    `${label}: final state/log differs\n  disk=${show(stDisk)}\n  mem=${show(stMem)}`);
  return { stDisk, stMem, outDisk, outMem };
}

function runHarnessChild(spec, env = {}) {
  const dir = tmp('ghm-harness-');
  const specFile = path.join(dir, 'spec.json');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [HARNESS, specFile, outFile], {
      cwd: ROOT,
      env: { ...S.childEnv(dir), ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : null;
      resolve({ code, signal, stderr, out, dir });
    });
  });
}

test('HM1: commit, rollback, and read parity, with a second fake seeing every commit immediately', async () => {
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    await bothModes(`hm1-${label}`, mod, baseState(), async (fake, file) => {
      const r0 = await fake.read(READ_NAME, { k: 'k0' });
      await fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('committed'), { k: 'kc' });
      });
      const observer = mod.fakeGraph(file);
      const seenByOther = await observer.read(READ_NAME, { k: 'kc' });
      assert(seenByOther.length === 1 && seenByOther[0].name === 'committed',
        `${label}: second fake must see commit immediately; got ${show(seenByOther)}`);
      const r1 = await fake.read(READ_NAME, { k: 'kc' });
      let rolled = false;
      await fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('dropped'), { k: 'kd' });
        throw new Error('rollback-now');
      }).catch(() => { rolled = true; });
      const r2 = await fake.read(READ_NAME, { k: 'kd' });
      const r3 = await fake.read(READ_ONE, { k: 'k0' });
      return { r0, r1, rolled, r2, r3 };
    });
  }
});

test('HM2: mutating a returned row never changes state, and driver.integers keeps Integer class', async () => {
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    const st = baseState(label === 'cypherGraphFake' ? { driver: { integers: true } } : {});
    await bothModes(`hm2-${label}`, mod, st, async (fake) => {
      const rows1 = await fake.read(READ_ONE, { k: 'k0' });
      assert(rows1.length === 1, `${label}: expected one node`);
      if (label === 'cypherGraphFake') {
        assert(neo4j.isInt(rows1[0].n.meta.count), 'driver.integers must return neo4j Integer inside nested map');
      }
      rows1[0].n.name = 'CORRUPTED';
      rows1[0].n.tags.push('injected');
      rows1[0].n.meta.count = 999;
      const rows2 = await fake.read(READ_ONE, { k: 'k0' });
      assert(rows2[0].n.name === 'init', `${label}: row mutation leaked into name`);
      assert(isDeepStrictEqual(rows2[0].n.tags, ['a', 'b']), `${label}: row mutation leaked into tags`);
      if (label === 'cypherGraphFake') {
        assert(neo4j.isInt(rows2[0].n.meta.count) && rows2[0].n.meta.count.toNumber() === 1,
          'driver.integers Integer must stay intact after mutation attempt');
      } else {
        assert(rows2[0].n.meta.count === 1, `${label}: row mutation leaked into meta.count`);
      }
      return rows2;
    });
  }
});

test('HM3: JSON-normalized values (undefined, NaN, -0) read back identically to the file', async () => {
  const { file: fG } = makeDir('hm3-gf', GF);
  const gf = GF.fakeGraph(fG, { holdInMemory: true });
  await gf.writeTransaction(async (tx) => {
    await tx.run(COPY_SET, { rows: [{ key: 'k0', props: { negZero: -0, keep: 'ok' } }] });
  });
  const gfRows = await gf.read('MATCH (n:TapestryNode {tapestryKey: $k}) RETURN n.negZero AS nz, n.missing AS m', { k: 'k0' });
  gf.flush();
  const gfDisk = GF.readState(fG);
  const gfNode = gfDisk.nodes.find((n) => n.props.tapestryKey === 'k0');
  assert(Object.is(gfNode.props.negZero, 0), 'graphFake file stores 0 for -0');
  assert(Object.is(gfRows[0].nz, 0), 'graphFake held state matches file for -0');
  assert(!Object.prototype.hasOwnProperty.call(gfNode.props, 'missing'), 'undefined omitted');

  // CypherGraphFake rejects non-finite NaN in storable(), and JSON.stringify drops undefined / turns -0 into 0.
  const { file: fC } = makeDir('hm3-cg', CG);
  const cg = CG.fakeGraph(fC, { holdInMemory: true });
  await cg.writeTransaction(async (tx) => {
    await tx.run(COPY_SET, { rows: [{ key: 'k0', props: { negZero: -0, gone: undefined, keep: 'ok' } }] });
  });
  const cgRows = await cg.read('MATCH (n:TapestryNode {tapestryKey: $k}) RETURN n.negZero AS nz, n.gone AS g', { k: 'k0' });
  cg.flush();
  const cgDisk = CG.readState(fC);
  const cgNode = cgDisk.nodes.find((n) => n.props.tapestryKey === 'k0');
  assert(Object.is(cgNode.props.negZero, 0) && Object.is(cgRows[0].nz, 0), 'cypherGraphFake held state matches file for -0');
  assert(!Object.prototype.hasOwnProperty.call(cgNode.props, 'gone') && cgRows[0].g === null, 'cypherGraphFake omits undefined as file does');
});

test('HM4: overlapping transactions and reads preserve exact pinned behavior (both modes, both files)', async () => {
  const summarize = (s) => ({
    keys: s.nodes.map((n) => n.props.tapestryKey),
    log: s.log.map((e) => e.call),
  });
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    const init = {
      nodes: [{ eid: 1, labels: ['TapestryNode'], props: { tapestryKey: 'k0', name: 'init' } }],
      rels: [],
      failures: {},
      log: [],
      nextEid: 2,
    };

    const a = await bothModes(`hm4A-${label}`, mod, init, async (fake) => {
      const gate = deferred();
      const tx1 = fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t1'), { k: 'k1' });
        await gate.promise;
      });
      const rRows = await fake.read(READ_NAME, { k: 'k0' });
      gate.resolve();
      await tx1;
      return rRows;
    });
    assert(isDeepStrictEqual(summarize(a.stMem), { keys: ['k0', 'k1'], log: ['begin', 'tx.run', 'commit'] }),
      `${label} case A unexpected: ${show(summarize(a.stMem))}`);

    const b = await bothModes(`hm4B-${label}`, mod, init, async (fake) => {
      const gate = deferred();
      const tx1 = fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t1'), { k: 'k1' });
        await gate.promise;
        throw new Error('boom-B');
      });
      const rRows = await fake.read(READ_NAME, { k: 'k0' });
      gate.resolve();
      await tx1.catch(() => {});
      return rRows;
    });
    assert(isDeepStrictEqual(summarize(b.stMem), { keys: ['k0'], log: ['begin', 'tx.run', 'rollback'] }),
      `${label} case B unexpected: ${show(summarize(b.stMem))}`);

    const c = await bothModes(`hm4C-${label}`, mod, init, async (fake) => {
      const gate = deferred();
      const tx1 = fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t1'), { k: 'k1' });
        await gate.promise;
      });
      await fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t2'), { k: 'k2' });
      });
      gate.resolve();
      await tx1;
      return true;
    });
    assert(isDeepStrictEqual(summarize(c.stMem), { keys: ['k0', 'k1'], log: ['begin', 'tx.run', 'commit'] }),
      `${label} case C unexpected: ${show(summarize(c.stMem))}`);

    const d = await bothModes(`hm4D-${label}`, mod, init, async (fake) => {
      const gate = deferred();
      const tx1 = fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t1'), { k: 'k1' });
        await gate.promise;
        throw new Error('boom-D');
      });
      await fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t2'), { k: 'k2' });
      });
      gate.resolve();
      await tx1.catch(() => {});
      return true;
    });
    assert(isDeepStrictEqual(summarize(d.stMem), { keys: ['k0'], log: ['begin', 'tx.run', 'rollback'] }),
      `${label} case D unexpected: ${show(summarize(d.stMem))}`);
  }

  for (const rollback of [false, true]) {
    const initSlow = {
      nodes: [{ eid: 1, labels: ['TapestryNode'], props: { tapestryKey: 'k0', name: 'init' } }],
      rels: [],
      failures: { slow: { ms: 60 } },
      log: [],
      nextEid: 2,
    };
    const e = await bothModes(`hm4E-slow-${rollback ? 'rb' : 'cm'}`, CG, initSlow, async (fake) => {
      const tx1 = fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('t1'), { k: 'k1' });
        if (rollback) throw new Error('boom-E');
      });
      await new Promise((r) => setTimeout(r, 15));
      await fake.read(READ_NAME, { k: 'k0' });
      await tx1.catch(() => {});
      return true;
    });
    const want = rollback ? { keys: ['k0'], log: ['begin', 'tx.run', 'rollback'] } : { keys: ['k0', 'k1'], log: ['begin', 'tx.run', 'commit'] };
    assert(isDeepStrictEqual(summarize(e.stMem), want), `slow case unexpected: ${show(summarize(e.stMem))}`);
  }
});

test('HM5: external file edits re-read cleanly without held lines, throw while held, and get overwritten on tx', async () => {
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    // 1. Change with NO held lines (right after commit) -> re-reads cleanly.
    const d1 = makeDir(`hm5-reread-${label}`, mod);
    const f1 = mod.fakeGraph(d1.file, { holdInMemory: true });
    await f1.writeTransaction(async (tx) => { await tx.run(CREATE_KEY('a'), { k: 'ka' }); });
    const ext1 = mod.readState(d1.file);
    ext1.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'outside';
    mod.writeState(d1.file, ext1);
    const seen = await f1.read(READ_NAME, { k: 'k0' });
    assert(seen[0].name === 'outside', `${label}: must re-read external change when no lines are held; got ${show(seen)}`);

    // 2. Change while lines are held -> throws.
    let threw = null;
    const ext2 = mod.readState(d1.file);
    ext2.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'outside-2';
    mod.writeState(d1.file, ext2);
    try { await f1.read(READ_NAME, { k: 'k0' }); } catch (e) { threw = e; }
    assert(threw && /outside/.test(threw.message) && /held/.test(threw.message),
      `${label}: expected external-change error while lines held; got ${show(threw && threw.message)}`);

    // 3. Change during an open transaction -> commit overwrites file as today.
    const d2 = makeDir(`hm5-tx-${label}`, mod);
    const f2 = mod.fakeGraph(d2.file, { holdInMemory: true });
    const gate = deferred();
    const tx = f2.writeTransaction(async (t) => {
      await t.run(CREATE_KEY('txw'), { k: 'kt' });
      await gate.promise;
    });
    const ext3 = mod.readState(d2.file);
    ext3.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'during-tx';
    mod.writeState(d2.file, ext3);
    gate.resolve();
    await tx;
    const afterTx = mod.readState(d2.file);
    assert(afterTx.nodes.find((n) => n.props.tapestryKey === 'k0').props.name === 'init'
      && afterTx.nodes.some((n) => n.props.tapestryKey === 'kt'),
      `${label}: commit must overwrite external edit made during open tx`);
  }
});

test('HM6: every graphFake failures switch and both read caches behave identically', async () => {
  // vanish + PLAIN_CACHE (single-node read) and INDEX_CACHE (path read) invalidation
  await bothModes('hm6-gf-vanish', GF, baseState({ failures: { vanish: { key: 'k0', add: [{ labels: ['TapestryNode'], props: { tapestryKey: 'k-add', name: 'added' } }] } } }), async (fake) => {
    const prePlain = await fake.read(READ_NAME, { k: 'k0' });
    const prePath = await fake.read(READ_PATH, { k: 'k0' });
    let err = null;
    try { await fake.writeTransaction(async (tx) => { await tx.read(READ_NAME, { k: 'k0' }); }); } catch (e) { err = e.code; }
    const postPlain = await fake.read(READ_NAME, { k: 'k0' });
    const postPath = await fake.read(READ_PATH, { k: 'k0' });
    const postAdd = await fake.read(READ_NAME, { k: 'k-add' });
    assert(prePlain.length === 1 && prePath.length === 1 && postPlain.length === 0 && postPath.length === 0 && postAdd.length === 1,
      `vanish must invalidate both caches: ${show({ prePlain, prePath, postPlain, postPath, postAdd })}`);
    return { prePlain, prePath, err, postPlain, postPath, postAdd };
  });

  // entityNotFound countdown
  await bothModes('hm6-gf-enf', GF, baseState({ failures: { entityNotFound: 2 } }), async (fake) => {
    const errs = [];
    for (let i = 0; i < 3; i++) {
      try {
        await fake.writeTransaction(async (tx) => { await tx.run(CREATE_ENTRY, { k: `c${i}`, op: 'op' }); });
        errs.push('ok');
      } catch (e) { errs.push(e.code); }
    }
    return errs;
  });

  // shrinkBeforeDetach
  await bothModes('hm6-gf-shrink', GF, baseState({ failures: { shrinkBeforeDetach: 'k0' } }), async (fake) => {
    await fake.writeTransaction(async (tx) => { await tx.run(DETACH_NODE, { k: 'k0' }); });
    return true;
  });

  // meanwhile (copies) and meanwhile.atLock (lock)
  const mwGraph = baseState();
  mwGraph.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'mw-name';
  await bothModes('hm6-gf-meanwhile', GF, baseState({ failures: { meanwhile: { at: 'k0', graph: mwGraph } } }), async (fake) => {
    await fake.writeTransaction(async (tx) => {
      await tx.run(COPY_SET, { rows: [{ key: 'k0', props: { extra: 1 } }] });
    });
    return fake.read(READ_NAME, { k: 'k0' });
  });
  await bothModes('hm6-gf-atlock', GF, baseState({ failures: { meanwhile: { atLock: true, graph: mwGraph } } }), async (fake) => {
    await fake.writeTransaction(async (tx) => {
      await tx.run(LOCK_STMT, { uuid: 'u0' });
    });
    return fake.read(READ_NAME, { k: 'k0' });
  });

  // beforeRelDelete
  await bothModes('hm6-gf-brd', GF, baseState({ failures: { beforeRelDelete: { drop: [{ type: 'LINK', from: 'k0', to: 'k2' }] } } }), async (fake) => {
    let deleted = null;
    await fake.writeTransaction(async (tx) => {
      deleted = await tx.run(DELETE_REL, { a: 'k0', b: 'k2' });
    });
    return deleted;
  });

  // beforeRelMerge
  await bothModes('hm6-gf-brm', GF, baseState({ failures: { beforeRelMerge: { add: [{ type: 'LINK', from: 'k2', to: 'k0' }] } } }), async (fake) => {
    let merged = null;
    await fake.writeTransaction(async (tx) => {
      merged = await tx.run(MERGE_REL, { a: 'k2', b: 'k0' });
    });
    return merged;
  });

  // entry & change failures (refused write must NOT persist even after an earlier write in the tx)
  await bothModes('hm6-gf-entry', GF, baseState({ failures: { entry: true } }), async (fake, file) => {
    let err = null;
    try {
      await fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('pre-entry'), { k: 'k-pre-entry' });
        await tx.run(CREATE_ENTRY, { k: 'ce1', op: 'test' });
      });
    } catch (e) { err = e.message; }
    assert(!GF.readState(file).nodes.some((n) => n.props.tapestryKey === 'k-pre-entry'),
      'refused entry write must not leave earlier tx write in file');
    return err;
  });
  await bothModes('hm6-gf-change', GF, baseState({ failures: { change: true } }), async (fake, file) => {
    let err = null;
    try {
      await fake.writeTransaction(async (tx) => {
        await tx.run(CREATE_KEY('pre-change'), { k: 'k-pre-change' });
        await tx.run(MERGE_REL, { a: 'k2', b: 'k0' });
      });
    } catch (e) { err = e.message; }
    assert(!GF.readState(file).nodes.some((n) => n.props.tapestryKey === 'k-pre-change'),
      'refused change write must not leave earlier tx write in file');
    return err;
  });
});

test('HM7: every cypherGraphFake failures switch behaves identically', async () => {
  // unreachable
  await bothModes('hm7-cg-unreach', CG, baseState({ failures: { unreachable: { after: 1 } } }), async (fake) => {
    await fake.writeTransaction(async (tx) => { await tx.run(CREATE_KEY('ok'), { k: 'k-ok' }); });
    const errs = [];
    for (const op of [
      () => fake.read(READ_NAME, { k: 'k0' }),
      () => fake.writeTransaction(async (tx) => { await tx.run(CREATE_KEY('no'), { k: 'k-no' }); }),
    ]) {
      try { await op(); errs.push('ok'); } catch (e) { errs.push(e.code); }
    }
    return errs;
  });

  // failReads countdown
  await bothModes('hm7-cg-failreads', CG, baseState({ failures: { failReads: { times: 2 } } }), async (fake) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      try { out.push(await fake.read(READ_NAME, { k: 'k0' })); } catch (e) { out.push(e.code); }
    }
    assert(out[0] === 'ServiceUnavailable' && out[1] === 'ServiceUnavailable' && Array.isArray(out[2]),
      `failReads must count down twice then answer; got ${show(out)}`);
    return out;
  });

  // failWrite with after and times
  await bothModes('hm7-cg-failwrite', CG, baseState({ failures: { failWrite: [{ match: 'ev1', after: 1, times: 1 }] } }), async (fake) => {
    const out = [];
    for (const k of ['w1', 'w2', 'w3']) {
      try {
        await fake.writeTransaction(async (tx) => { await tx.run(CREATE_KEY('ev1'), { k: `${k}-ev1` }); });
        out.push('ok');
      } catch (e) { out.push(e.code); }
    }
    return out;
  });

  // meanwhile with add, set, rels, cut, gone, query — checked in both commit and rollback
  for (const rollback of [false, true]) {
    const st = baseState({
      failures: {
        meanwhile: [{
          match: 'k2',
          query: 'CREATE',
          add: [{ labels: ['Added'], props: { tapestryKey: 'k-mw', name: 'mw' } }],
          set: [{ key: 'k2', props: { name: 'mw-updated' } }],
          rels: [{ type: 'MW_REL', from: 'k2', to: 'k-mw' }],
          cut: [{ type: 'LINK', from: 'k0', to: 'k2' }],
          gone: ['t1'],
        }],
      },
    });
    await bothModes(`hm7-cg-mw-${rollback ? 'rb' : 'cm'}`, CG, st, async (fake) => {
      try {
        await fake.writeTransaction(async (tx) => {
          await tx.run(CREATE_KEY('k2'), { k: 'k2-new' });
          if (rollback) throw new Error('rb-after-mw');
        });
      } catch { /* expected on rollback */ }
      return fake.read(READ_NAME, { k: 'k-mw' });
    });
  }
});

test('HM8: harness uses disk mode when fakeGraph is wrapped, and flushes held lines on finish, exit, and timeout', async () => {
  // 1. Wrapped fakeGraph forwarding only stateFile: harness sees holdsInMemory absent, so external edit while running does not throw.
  {
    const { dir, file } = makeDir('hm8-wrap', GF);
    const preload = path.join(dir, 'wrap.js');
    fs.writeFileSync(preload, `'use strict';
const fs = require('fs');
const GF = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
const orig = GF.fakeGraph;
GF.fakeGraph = (stateFile) => {
  const f = orig(stateFile);
  return { ...f, async read(q, p) {
    const rows = await f.read(q, p);
    const cur = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    fs.writeFileSync(stateFile, JSON.stringify(cur));
    return rows;
  } };
};
`);
    const r = await runHarnessChild({
      preload: [preload],
      firmwareList: false,
      scenarios: [{
        graphFake: { stateFile: file },
        cli: [
          { id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] },
          { id: 'c2', argv: ['graph', 'describe-node', '--node', 'k0'] },
        ],
      }],
    });
    assert(r.code === 0 && r.out && !r.out.error, `wrapped fake harness failed: ${show(r.out)} ${r.stderr}`);
  }

  // 2. Normal finish flushes all held read log lines into the state file.
  {
    const { file } = makeDir('hm8-finish', GF);
    const r = await runHarnessChild({
      firmwareList: false,
      scenarios: [{
        graphFake: { stateFile: file },
        cli: [{ id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] }],
      }],
    });
    assert(r.code === 0 && r.out && !r.out.error, `finish harness failed: ${show(r.out)} ${r.stderr}`);
    const st = GF.readState(file);
    assert(st.log.some((e) => e.call === 'read'), `finish must flush held read lines; log=${show(st.log)}`);
  }

  // 3. Direct process.exit flushes held read log lines via exit handler.
  {
    const { dir, file } = makeDir('hm8-exit', GF);
    const preload = path.join(dir, 'exit-after-read.js');
    fs.writeFileSync(preload, `'use strict';
const GF = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
const orig = GF.fakeGraph;
GF.fakeGraph = (stateFile, opts) => {
  const f = orig(stateFile, opts);
  return { ...f, async read(q, p) { const rows = await f.read(q, p); process.exit(0); return rows; } };
};
`);
    const r = await runHarnessChild({
      preload: [preload],
      firmwareList: false,
      scenarios: [{
        graphFake: { stateFile: file },
        cli: [{ id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] }],
      }],
    });
    assert(r.code === 0, `exit harness exited ${r.code}: ${r.stderr}`);
    assert(r.out === null, `direct process.exit must skip finish and write no result file; got ${show(r.out)}`);
    const st = GF.readState(file);
    assert(st.log.some((e) => e.call === 'read'), `process.exit must flush held read lines; log=${show(st.log)}`);
  }

  // 4. Harness timeoutMs flushes held read log lines before exiting 1.
  {
    const { dir, file } = makeDir('hm8-timeout', GF);
    const preload = path.join(dir, 'hang-after-read.js');
    fs.writeFileSync(preload, `'use strict';
const GF = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
const orig = GF.fakeGraph;
GF.fakeGraph = (stateFile, opts) => {
  const f = orig(stateFile, opts);
  let hung = false;
  return { ...f, async read(q, p) {
    const rows = await f.read(q, p);
    if (!hung) { hung = true; setInterval(() => {}, 10000); await new Promise(() => {}); }
    return rows;
  } };
};
`);
    const r = await runHarnessChild({
      preload: [preload],
      firmwareList: false,
      timeoutMs: 2500,
      scenarios: [{
        graphFake: { stateFile: file },
        cli: [{ id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] }],
      }],
    });
    assert(r.code === 1 && r.out && /timed out/.test(r.out.error || ''), `timeout harness unexpected: ${show(r.out)} ${r.stderr}`);
    const st = GF.readState(file);
    assert(st.log.some((e) => e.call === 'read'), `timeout must flush held read lines; log=${show(st.log)}`);
  }

  // 5. SIGKILL outright: every prior commit is already on disk.
  {
    const { dir, file } = makeDir('hm8-sigkill', GF);
    const script = path.join(dir, 'killme.js');
    fs.writeFileSync(script, `'use strict';
const GF = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
(async () => {
  const f = GF.fakeGraph(${JSON.stringify(file)}, { holdInMemory: true });
  await f.writeTransaction(async (tx) => { await tx.run(${JSON.stringify(CREATE_KEY('alive'))}, { k: 'k-alive' }); });
  await f.read(${JSON.stringify(READ_NAME)}, { k: 'k-alive' });
  process.kill(process.pid, 'SIGKILL');
})();
`);
    await new Promise((resolve) => {
      const c = spawn(process.execPath, [script], { stdio: 'ignore' });
      c.on('close', resolve);
    });
    const st = GF.readState(file);
    assert(st.nodes.some((n) => n.props.tapestryKey === 'k-alive'),
      `SIGKILL must keep every committed write on disk; nodes=${show(st.nodes.map((n) => n.props.tapestryKey))}`);
  }
});

test('HM9: same-length outside edit is seen without held lines and throws while lines are held', async () => {
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    const { file } = makeDir(`hm9-same-len-${label}`, mod);
    const fake = mod.fakeGraph(file, { holdInMemory: true });
    await fake.writeTransaction(async (tx) => { await tx.run(CREATE_KEY('a'), { k: 'ka' }); });

    // 1. Same-length edit with no held lines -> next read sees the new value.
    const sizeBefore1 = fs.statSync(file).size;
    const ext1 = mod.readState(file);
    ext1.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'edit';
    mod.writeState(file, ext1);
    const sizeAfter1 = fs.statSync(file).size;
    assert(sizeAfter1 === sizeBefore1, `${label}: first edit changed file size (${sizeBefore1} -> ${sizeAfter1})`);
    const st1 = fs.statSync(file);
    const later1 = new Date(st1.mtimeMs + 5000);
    fs.utimesSync(file, later1, later1);

    const seen = await fake.read(READ_NAME, { k: 'k0' });
    assert(seen.length === 1 && seen[0].name === 'edit',
      `${label}: must re-read same-length outside edit when no lines are held; got ${show(seen)}`);

    // 2. Same-length edit while a read line is held -> next read throws.
    const sizeBefore2 = fs.statSync(file).size;
    const ext2 = mod.readState(file);
    ext2.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'next';
    mod.writeState(file, ext2);
    const sizeAfter2 = fs.statSync(file).size;
    assert(sizeAfter2 === sizeBefore2, `${label}: second edit changed file size (${sizeBefore2} -> ${sizeAfter2})`);
    const st2 = fs.statSync(file);
    const later2 = new Date(Math.max(st2.mtimeMs, later1.getTime()) + 5000);
    fs.utimesSync(file, later2, later2);

    let threw = null;
    try { await fake.read(READ_NAME, { k: 'k0' }); } catch (e) { threw = e; }
    assert(threw && /outside/.test(threw.message) && /held/.test(threw.message),
      `${label}: expected outside-change error on same-length edit while lines held; got ${show(threw && threw.message)}`);
  }
});

test('HM10: flush throws on outside edit and leaves the file unchanged byte for byte', async () => {
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    const { file } = makeDir(`hm10-flush-${label}`, mod);
    const fake = mod.fakeGraph(file, { holdInMemory: true });
    await fake.read(READ_NAME, { k: 'k0' });

    const ext = mod.readState(file);
    ext.nodes.find((n) => n.props.tapestryKey === 'k0').props.name = 'outside-flush';
    mod.writeState(file, ext);
    const st = fs.statSync(file);
    const later = new Date(st.mtimeMs + 5000);
    fs.utimesSync(file, later, later);
    const rawBefore = fs.readFileSync(file);

    let threw = null;
    try { fake.flush(); } catch (e) { threw = e; }
    assert(threw && /outside/.test(threw.message) && /held/.test(threw.message),
      `${label}: expected outside-change error from flush(); got ${show(threw && threw.message)}`);
    const rawAfter = fs.readFileSync(file);
    assert(rawAfter.equals(rawBefore), `${label}: flush() overwrote the outside edit on disk`);
  }
});

test('HM11: a read that throws is not logged in either mode', async () => {
  for (const [label, mod] of [['graphFake', GF], ['cypherGraphFake', CG]]) {
    const { stMem } = await bothModes(`hm11-${label}`, mod, baseState(), async (fake) => {
      const r1 = await fake.read(READ_NAME, { k: 'k0' });
      let errMsg = null;
      try {
        await fake.read(CREATE_KEY('bad'), { k: 'k-bad' });
      } catch (e) {
        errMsg = e && e.message ? e.message : String(e);
      }
      assert(errMsg !== null, `${label}: write statement sent to read() must throw`);
      const r2 = await fake.read(READ_NAME, { k: 'k0' });
      return { r1, errMsg, r2 };
    });
    const readEntries = stMem.log.filter((e) => e.call === 'read');
    assert(readEntries.length === 2,
      `${label}: expected exactly 2 read log entries; got ${readEntries.length} (${show(stMem.log)})`);
  }
});

function writeFakeInspectorPreload(dir, fakeRelPath, recordFile) {
  const preload = path.join(dir, 'inspect-fake.js');
  fs.writeFileSync(preload, `'use strict';
const fs = require('fs');
const mod = require(${JSON.stringify(path.join(ROOT, fakeRelPath))});
const orig = mod.fakeGraph;
mod.fakeGraph = (...args) => {
  const f = orig(...args);
  fs.writeFileSync(${JSON.stringify(recordFile)}, JSON.stringify({
    hasProp: Object.prototype.hasOwnProperty.call(f, 'holdsInMemory'),
    holdsInMemory: f.holdsInMemory === undefined ? null : f.holdsInMemory,
  }));
  return f;
};
`);
  return preload;
}

test('HM12: harness flushes held read lines before writing the result file', async () => {
  for (const [label, mod, engine] of [['graphFake', GF, undefined], ['cypherGraphFake', CG, 'cypher']]) {
    const { dir, file } = makeDir(`hm12-pre-out-${label}`, mod);
    const snapFile = path.join(dir, 'state-before-out.json');
    const preload = path.join(dir, 'snap-before-out.js');
    fs.writeFileSync(preload, `'use strict';
const fs = require('fs');
const path = require('path');
const outPath = path.resolve(process.argv[3]);
const origWrite = fs.writeFileSync;
fs.writeFileSync = function (p, ...rest) {
  if (typeof p === 'string' && path.resolve(p) === outPath) {
    fs.copyFileSync(${JSON.stringify(file)}, ${JSON.stringify(snapFile)});
  }
  return origWrite.call(this, p, ...rest);
};
`);
    const graphFake = engine ? { stateFile: file, engine } : { stateFile: file };
    const r = await runHarnessChild({
      preload: [preload],
      firmwareList: false,
      scenarios: [{
        graphFake,
        cli: [{ id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] }],
      }],
    });
    assert(r.code === 0 && r.out && !r.out.error, `${label}: harness failed: ${show(r.out)} ${r.stderr}`);
    assert(fs.existsSync(snapFile), `${label}: snapshot before result write was not taken`);
    const snap = mod.readState(snapFile);
    assert(snap.log.some((e) => e.call === 'read'),
      `${label}: held read lines must be in state file before result file is written; log=${show(snap.log)}`);
  }
});

test('HM13: plain harness run passes holdInMemory to the stand-in', async () => {
  for (const [label, mod, fakeRel, engine] of [
    ['graphFake', GF, 'test/helpers/graphFake.js', undefined],
    ['cypherGraphFake', CG, 'test/helpers/cypherGraphFake.js', 'cypher'],
  ]) {
    const { dir, file } = makeDir(`hm13-plain-${label}`, mod);
    const recordFile = path.join(dir, 'fake-info.json');
    const preload = writeFakeInspectorPreload(dir, fakeRel, recordFile);
    const graphFake = engine ? { stateFile: file, engine } : { stateFile: file };
    const r = await runHarnessChild({
      preload: [preload],
      firmwareList: false,
      scenarios: [{
        graphFake,
        cli: [{ id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] }],
      }],
    });
    assert(r.code === 0 && r.out && !r.out.error, `${label}: plain harness failed: ${show(r.out)} ${r.stderr}`);
    assert(fs.existsSync(recordFile), `${label}: fake inspector did not record`);
    const rec = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
    assert(rec.holdsInMemory === true, `${label}: expected holdsInMemory === true; got ${show(rec)}`);
  }
});

test('HM14: harness keeps disk mode for progressFile, refreshStub real, and driverOverGraph', async () => {
  for (const [label, mod, fakeRel, engine] of [
    ['graphFake', GF, 'test/helpers/graphFake.js', undefined],
    ['cypherGraphFake', CG, 'test/helpers/cypherGraphFake.js', 'cypher'],
  ]) {
    const cases = [
      ['progressFile', (dir) => ({ progressFile: path.join(dir, 'progress.log') })],
      ['refreshStub-real', () => ({ refreshStub: 'real' })],
      ['driverOverGraph', () => ({ driverOverGraph: {} })],
    ];
    for (const [caseName, extraSpec] of cases) {
      const { dir, file } = makeDir(`hm14-${label}-${caseName}`, mod);
      const recordFile = path.join(dir, 'fake-info.json');
      const preload = writeFakeInspectorPreload(dir, fakeRel, recordFile);
      const graphFake = engine ? { stateFile: file, engine } : { stateFile: file };
      const r = await runHarnessChild({
        preload: [preload],
        firmwareList: false,
        ...extraSpec(dir),
        scenarios: [{
          graphFake,
          cli: [{ id: 'c1', argv: ['graph', 'describe-node', '--node', 'k0'] }],
        }],
      });
      assert(r.code === 0 && r.out && !r.out.error,
        `${label} ${caseName}: harness failed: ${show(r.out)} ${r.stderr}`);
      assert(fs.existsSync(recordFile), `${label} ${caseName}: fake inspector did not record`);
      const rec = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
      assert(rec.hasProp === false && rec.holdsInMemory === null,
        `${label} ${caseName}: expected no holdsInMemory; got ${show(rec)}`);
    }
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
