'use strict';
/**
 * Repeat calls whose derived Tapestry JSON already matches the stored entry leave the node
 * (including tapestryJsonUpdatedAt) and the LMDB entry (including updatedAt) untouched,
 * making zero store.put and zero writeCypher calls.
 * Missing or out-of-date entries are still rebuilt on a repeat, and so is one whose updatedAt is not the node's
 * tapestryJsonUpdatedAt.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const E = require('../../helpers/createElementGraph');
const U = require('../../helpers/updateNodeGraph');
const M = require('../../helpers/membershipGraph');
const CG = require('../../helpers/cypherGraphFake');
const { addSeedList } = require('../../helpers/firmwareListSeed');

const { ROOT, TA, tmp } = S;
const CHILD = path.join(ROOT, 'test/helpers/refreshFromGraphChild.js');
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

function runChild(state, plan) {
  const dir = tmp('rru-child-');
  const sf = path.join(dir, 'state.json');
  const pf = path.join(dir, 'plan.json');
  fs.writeFileSync(sf, JSON.stringify(state));
  fs.writeFileSync(pf, JSON.stringify(plan));
  const r = spawnSync(process.execPath, [CHILD, sf, pf], { cwd: ROOT, encoding: 'utf8' });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert.ok(line, `child failed: stdout=${r.stdout}\nstderr=${r.stderr}`);
  const parsed = JSON.parse(line.slice(7));
  assert.ok(!parsed.error, parsed.error);
  return parsed.steps;
}

function runInChild(script, label) {
  const dir = tmp(`rru-${label}-`);
  const lmdbDir = path.join(dir, 'lmdb');
  const legacyDir = path.join(dir, 'lmdb-legacy');
  fs.mkdirSync(lmdbDir, { recursive: true });
  fs.mkdirSync(legacyDir, { recursive: true });
  const r = spawnSync(process.execPath, ['-e', script], {
    cwd: ROOT,
    encoding: 'utf8',
    env: {
      ...process.env,
      TAPESTRY_LMDB_PATH: lmdbDir,
      TAPESTRY_LMDB_LEGACY_PATH: legacyDir,
    },
  });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('OUT:'));
  assert.ok(line, `${label} child failed:\nstdout=${r.stdout}\nstderr=${r.stderr}`);
  return JSON.parse(line.slice(4));
}

test('create-element repeated twice leaves node, tapestryJsonUpdatedAt, and LMDB entry untouched with zero writes', () => {
  const dir = tmp('rru-ce-');
  const script = `
    const fs = require('fs');
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const dir = ${JSON.stringify(dir)};
    const E = require(path.join(ROOT, 'test/helpers/createElementGraph'));
    const CG = require(path.join(ROOT, 'test/helpers/cypherGraphFake'));
    const { addSeedList } = require(path.join(ROOT, 'test/helpers/firmwareListSeed'));
    const { TA } = require(path.join(ROOT, 'test/helpers/graphOpsSuite'));
    const driver = require(path.join(ROOT, 'src/lib/neo4j-driver'));
    const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    const keysMod = require(path.join(ROOT, 'src/utils/assistantKeys'));
    const installedFw = require(path.join(ROOT, 'src/lib/installedFirmware'));
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));

    (async () => {
      const seed = await E.seedCreateElement();
      const state = JSON.parse(JSON.stringify(seed.state));
      addSeedList(state);
      const sf = path.join(dir, 'graph.json');
      fs.writeFileSync(sf, JSON.stringify(state));
      const fake = CG.fakeGraph(sf);
      graph.read = fake.read;
      graph.writeTransaction = fake.writeTransaction;
      keysMod.getOwnerAssistantPubkey = () => TA;
      installedFw.invalidate();
      await installedFw.ensure((q, p) => fake.read(q, p));

      let putCount = 0;
      let writeCypherCount = 0;
      const origPut = store.put.bind(store);
      store.put = async (k, data, meta) => { putCount += 1; return origPut(k, data, meta); };
      driver.runCypher = async (q, p) => fake.read(q, p);
      driver.writeCypher = async (q, p) => {
        writeCypherCount += 1;
        return fake.writeTransaction((tx) => tx.run(q, p || {}));
      };
      // Patch cached module exports that tapestry-derive destructured at require time
      const drvPath = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver'));
      require.cache[drvPath].exports.runCypher = driver.runCypher;
      require.cache[drvPath].exports.writeCypher = driver.writeCypher;
      delete require.cache[require.resolve(path.join(ROOT, 'src/lib/tapestry-derive'))];

      const op = findOperation('graph', 'create-element');
      const inputs = { concept: seed.keys.beagle, name: 'Steady Pup', fields: { description: 'first' } };
      const caller = { role: 'owner', pubkey: null };
      const r1 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
      const key = r1.body.data.element.tapestryKey;
      const s1 = JSON.parse(fs.readFileSync(sf, 'utf8'));
      const node1 = JSON.parse(JSON.stringify(s1.nodes.find((n) => n.props.tapestryKey === key)));
      const entry1 = JSON.parse(JSON.stringify(store.get(key)));

      // Repeat 1
      putCount = 0; writeCypherCount = 0;
      await new Promise((res) => setTimeout(res, 1100));
      const r2 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
      const s2 = JSON.parse(fs.readFileSync(sf, 'utf8'));
      const node2 = JSON.parse(JSON.stringify(s2.nodes.find((n) => n.props.tapestryKey === key)));
      const entry2 = JSON.parse(JSON.stringify(store.get(key)));
      const counts2 = { putCount, writeCypherCount };

      // Repeat 2
      putCount = 0; writeCypherCount = 0;
      const r3 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
      const s3 = JSON.parse(fs.readFileSync(sf, 'utf8'));
      const node3 = JSON.parse(JSON.stringify(s3.nodes.find((n) => n.props.tapestryKey === key)));
      const entry3 = JSON.parse(JSON.stringify(store.get(key)));
      const counts3 = { putCount, writeCypherCount };

      // Remove stored entry -> repeat rebuilds it and moves date
      await store.remove(key);
      putCount = 0; writeCypherCount = 0;
      const r4 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
      const s4 = JSON.parse(fs.readFileSync(sf, 'utf8'));
      const node4 = JSON.parse(JSON.stringify(s4.nodes.find((n) => n.props.tapestryKey === key)));
      const entry4 = JSON.parse(JSON.stringify(store.get(key)));
      const counts4 = { putCount, writeCypherCount };

      // Mutate stored entry -> repeat rebuilds it and fixes content
      const mutated = JSON.parse(JSON.stringify(entry4.data));
      mutated.beagle.description = 'out of date copy';
      await origPut(key, mutated, { rebuiltFrom: entry4.rebuiltFrom });
      const beforeMutate = JSON.parse(JSON.stringify(store.get(key)));
      putCount = 0; writeCypherCount = 0;
      const r5 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
      const entry5 = JSON.parse(JSON.stringify(store.get(key)));
      const counts5 = { putCount, writeCypherCount };

      console.log('OUT:' + JSON.stringify({
        o1: r1.body.data.outcome, o2: r2.body.data.outcome, o3: r3.body.data.outcome,
        o4: r4.body.data.outcome, o5: r5.body.data.outcome,
        node1, node2, node3, node4,
        entry1, entry2, entry3, entry4, beforeMutate, entry5,
        counts2, counts3, counts4, counts5,
      }));
    })().catch((e) => { console.error(e.stack || e); process.exit(1); });
  `;
  const out = runInChild(script, 'ce');
  assert.strictEqual(out.o1, 'created');
  assert.strictEqual(out.o2, 'already-exists');
  assert.strictEqual(out.o3, 'already-exists');
  assert.strictEqual(out.o4, 'already-exists');
  assert.strictEqual(out.o5, 'already-exists');
  assert.deepStrictEqual(out.node2, out.node1, 'repeat 1 must not change node or tapestryJsonUpdatedAt');
  assert.deepStrictEqual(out.entry2, out.entry1, 'repeat 1 must not change LMDB entry or updatedAt');
  assert.deepStrictEqual(out.counts2, { putCount: 0, writeCypherCount: 0 }, 'repeat 1 must perform zero writes');
  assert.deepStrictEqual(out.node3, out.node1, 'repeat 2 must not change node or tapestryJsonUpdatedAt');
  assert.deepStrictEqual(out.entry3, out.entry1, 'repeat 2 must not change LMDB entry or updatedAt');
  assert.deepStrictEqual(out.counts3, { putCount: 0, writeCypherCount: 0 }, 'repeat 2 must perform zero writes');
  assert.ok(out.entry4, 'repeat after remove must rebuild entry');
  assert.strictEqual(out.counts4.putCount, 1, 'repeat after remove must call store.put once');
  assert.strictEqual(out.counts4.writeCypherCount, 1, 'repeat after remove must call writeCypher once');
  assert.ok(out.node4.props.tapestryJsonUpdatedAt >= out.node1.props.tapestryJsonUpdatedAt, 'rebuilt node must have tapestryJsonUpdatedAt');
  assert.strictEqual(out.counts5.putCount, 1, 'repeat after entry drift must call store.put once');
  assert.strictEqual(out.counts5.writeCypherCount, 1, 'repeat after entry drift must call writeCypher once');
  assert.strictEqual(out.entry5.data.beagle.description, 'first', 'repeat after drift must restore graph value');
});

test('add-to-concept repeat and update-node unchanged leave node and LMDB entry untouched with zero writes', () => {
  const dir = tmp('rru-atu-');
  const script = `
    const fs = require('fs');
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const dir = ${JSON.stringify(dir)};
    const M = require(path.join(ROOT, 'test/helpers/membershipGraph'));
    const U = require(path.join(ROOT, 'test/helpers/updateNodeGraph'));
    const CG = require(path.join(ROOT, 'test/helpers/cypherGraphFake'));
    const { addSeedList } = require(path.join(ROOT, 'test/helpers/firmwareListSeed'));
    const { TA } = require(path.join(ROOT, 'test/helpers/graphOpsSuite'));
    const driver = require(path.join(ROOT, 'src/lib/neo4j-driver'));
    const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    const keysMod = require(path.join(ROOT, 'src/utils/assistantKeys'));
    const installedFw = require(path.join(ROOT, 'src/lib/installedFirmware'));
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));

    let putCount = 0;
    let writeCypherCount = 0;
    const origPut = store.put.bind(store);
    store.put = async (k, data, meta) => { putCount += 1; return origPut(k, data, meta); };

    async function setup(seedFn, label) {
      const seed = await seedFn();
      const state = JSON.parse(JSON.stringify(seed.state));
      addSeedList(state);
      const sf = path.join(dir, label + '.json');
      fs.writeFileSync(sf, JSON.stringify(state));
      const fake = CG.fakeGraph(sf);
      graph.read = fake.read;
      graph.writeTransaction = fake.writeTransaction;
      keysMod.getOwnerAssistantPubkey = () => TA;
      installedFw.invalidate();
      await installedFw.ensure((q, p) => fake.read(q, p));
      const drvPath = require.resolve(path.join(ROOT, 'src/lib/neo4j-driver'));
      require.cache[drvPath].exports.runCypher = async (q, p) => fake.read(q, p);
      require.cache[drvPath].exports.writeCypher = async (q, p) => {
        writeCypherCount += 1;
        return fake.writeTransaction((tx) => tx.run(q, p || {}));
      };
      delete require.cache[require.resolve(path.join(ROOT, 'src/lib/tapestry-derive'))];
      return { seed, sf };
    }

    (async () => {
      const caller = { role: 'owner', pubkey: null };
      // add-to-concept repeat
      const m = await setup(() => M.seedMemberships(), 'mem');
      const addOp = findOperation('graph', 'add-to-concept');
      const addInputs = { node: m.seed.keys.rover, concept: m.seed.keys.pet, fields: { description: 'good dog' } };
      await callOperation(addOp, addInputs, { via: 'http', caller }, { source: 'body' });
      const ms1 = JSON.parse(fs.readFileSync(m.sf, 'utf8'));
      const mn1 = JSON.parse(JSON.stringify(ms1.nodes.find((n) => n.props.tapestryKey === m.seed.keys.rover)));
      const me1 = JSON.parse(JSON.stringify(store.get(m.seed.keys.rover)));
      putCount = 0; writeCypherCount = 0;
      const ar2 = await callOperation(addOp, addInputs, { via: 'http', caller }, { source: 'body' });
      const ms2 = JSON.parse(fs.readFileSync(m.sf, 'utf8'));
      const mn2 = JSON.parse(JSON.stringify(ms2.nodes.find((n) => n.props.tapestryKey === m.seed.keys.rover)));
      const me2 = JSON.parse(JSON.stringify(store.get(m.seed.keys.rover)));
      const addCounts = { putCount, writeCypherCount };

      // update-node unchanged
      const u = await setup(() => U.seedUpdateNode(), 'upd');
      const updOp = findOperation('graph', 'update-node');
      const updInputs = { node: u.seed.keys.rover, fields: { description: 'steady description' } };
      await callOperation(updOp, updInputs, { via: 'http', caller }, { source: 'body' });
      const us1 = JSON.parse(fs.readFileSync(u.sf, 'utf8'));
      const un1 = JSON.parse(JSON.stringify(us1.nodes.find((n) => n.props.tapestryKey === u.seed.keys.rover)));
      const ue1 = JSON.parse(JSON.stringify(store.get(u.seed.keys.rover)));
      putCount = 0; writeCypherCount = 0;
      const ur2 = await callOperation(updOp, updInputs, { via: 'http', caller }, { source: 'body' });
      const us2 = JSON.parse(fs.readFileSync(u.sf, 'utf8'));
      const un2 = JSON.parse(JSON.stringify(us2.nodes.find((n) => n.props.tapestryKey === u.seed.keys.rover)));
      const ue2 = JSON.parse(JSON.stringify(store.get(u.seed.keys.rover)));
      const updCounts = { putCount, writeCypherCount };

      console.log('OUT:' + JSON.stringify({
        addOutcome: ar2.body.data.outcome, mn1, mn2, me1, me2, addCounts,
        updOutcome: ur2.body.data.outcome, un1, un2, ue1, ue2, updCounts,
      }));
    })().catch((e) => { console.error(e.stack || e); process.exit(1); });
  `;
  const out = runInChild(script, 'atu');
  assert.strictEqual(out.addOutcome, 'already-element');
  assert.deepStrictEqual(out.mn2, out.mn1, 'add-to-concept repeat must not touch node');
  assert.deepStrictEqual(out.me2, out.me1, 'add-to-concept repeat must not touch LMDB entry');
  assert.deepStrictEqual(out.addCounts, { putCount: 0, writeCypherCount: 0 });
  assert.strictEqual(out.updOutcome, 'unchanged');
  assert.deepStrictEqual(out.un2, out.un1, 'update-node unchanged must not touch node');
  assert.deepStrictEqual(out.ue2, out.ue1, 'update-node unchanged must not touch LMDB entry');
  assert.deepStrictEqual(out.updCounts, { putCount: 0, writeCypherCount: 0 });
});

test('refreshFromGraph skips writes when only derivedAt and lastValidated differ, keeps guards, and leaves deriveByKey unconditional', async () => {
  const seed = await U.seedUpdateNode();
  const s = seed.state;
  const k = seed.keys;
  // First refresh populates entry and node timestamp
  const first = runChild(s, { steps: [{ id: 'init', call: 'refresh', key: k.rover }] });
  assert.strictEqual(first.init.answer.outcome, 'refreshed');
  assert.strictEqual(first.init.calls.filter((c) => c.op === 'put').length, 1);
  assert.strictEqual(first.init.writes.length, 1);

  const built = JSON.parse(JSON.stringify(first.init.after));
  const withNodeDate = JSON.parse(JSON.stringify(s));
  withNodeDate.nodes.find((n) => n.props.tapestryKey === k.rover).props.tapestryJsonUpdatedAt = built.updatedAt;

  // Same content with shifted derivedAt and lastValidated -> skipped (0 put, 0 writeCypher)
  const shifted = JSON.parse(JSON.stringify(built));
  if (shifted.data && shifted.data.graphContext) {
    shifted.data.graphContext.derivedAt = 1600000000;
    if (Array.isArray(shifted.data.graphContext.parentJsonSchemas)) {
      for (const p of shifted.data.graphContext.parentJsonSchemas) p.lastValidated = 1600000000;
    }
  }
  const second = runChild(withNodeDate, {
    entries: { [k.rover]: shifted },
    steps: [
      { id: 'repeat', call: 'refresh', key: k.rover },
      { id: 'derive', call: 'deriveByKey', key: k.rover },
    ],
  });
  assert.strictEqual(second.repeat.answer.outcome, 'refreshed');
  assert.strictEqual(second.repeat.answer.unchanged, true);
  assert.strictEqual(second.repeat.calls.filter((c) => c.op === 'put').length, 0, 'refresh must skip store.put when unchanged');
  assert.strictEqual(second.repeat.writes.length, 0, 'refresh must skip writeCypher when unchanged');
  assert.deepStrictEqual(second.repeat.after, shifted, 'stored entry must be byte-for-byte unchanged');

  // deriveByKey remains unconditional
  assert.strictEqual(second.derive.calls.filter((c) => c.op === 'put').length, 1, 'deriveByKey must still write unconditionally');
  assert.strictEqual(second.derive.writes.length, 1, 'deriveByKey must still write tapestryJsonUpdatedAt unconditionally');

  // Missing tapestryJsonUpdatedAt on node forces rebuild even when data matches
  const missingDate = runChild(s, {
    entries: { [k.rover]: shifted },
    steps: [{ id: 'nodate', call: 'refresh', key: k.rover }],
  });
  assert.strictEqual(missingDate.nodate.calls.filter((c) => c.op === 'put').length, 1);
  assert.strictEqual(missingDate.nodate.writes.length, 1);

  // Different derive: stamp forces rebuild even when data matches
  const otherStamp = { ...JSON.parse(JSON.stringify(shifted)), rebuiltFrom: 'derive:OtherLabel' };
  const badStamp = runChild(withNodeDate, {
    entries: { [k.rover]: otherStamp },
    steps: [{ id: 'stamp', call: 'refresh', key: k.rover }],
  });
  assert.strictEqual(badStamp.stamp.calls.filter((c) => c.op === 'put').length, 1);
  assert.strictEqual(badStamp.stamp.writes.length, 1);
});

const DATED = 1700000000; // before every date the child's store gives, so an entry it writes has another date

/** A graph and a stored entry in line with each other for one node, both dated DATED: { state, key, entry }. */
async function inLine() {
  const seed = await U.seedUpdateNode();
  const key = seed.keys.rover;
  const { init } = runChild(seed.state, { steps: [{ id: 'init', call: 'refresh', key }] });
  assert.strictEqual(init.answer.outcome, 'refreshed');
  const state = JSON.parse(JSON.stringify(seed.state));
  state.nodes.find((n) => n.props.tapestryKey === key).props.tapestryJsonUpdatedAt = DATED;
  return { state, key, entry: { ...init.after, updatedAt: DATED } };
}

test('a refresh whose date write on the node failed is put right by a repeat, and the call after that writes nothing', async () => {
  const { state, key, entry } = await inLine();
  const behind = JSON.parse(JSON.stringify(entry));
  behind.data.beagle.description = 'an earlier description';
  const s = runChild(state, {
    entries: { [key]: behind },
    steps: [
      { id: 'failed', call: 'refresh', key, failDate: true },
      { id: 'repeat', call: 'refresh', key },
      { id: 'settled', call: 'refresh', key },
    ],
  });
  assert.strictEqual(s.failed.answer.outcome, 'failed', 'a refresh whose date write fails answers failed');
  assert.strictEqual(s.failed.after.data.beagle.description, entry.data.beagle.description, 'setup: its entry is written');
  assert.strictEqual(s.failed.date, DATED, 'setup: the node keeps its date');
  assert.ok(s.failed.after.updatedAt > DATED, 'setup: the two dates differ');
  assert.strictEqual(s.repeat.answer.outcome, 'refreshed');
  assert.strictEqual(s.repeat.date, s.repeat.after.updatedAt, "a repeat leaves the node's tapestryJsonUpdatedAt equal to the entry's updatedAt");
  assert.strictEqual(s.settled.answer.unchanged, true);
  assert.strictEqual(s.settled.calls.filter((c) => c.op === 'put').length, 0, 'once the dates agree, a repeat puts nothing');
  assert.strictEqual(s.settled.writes.length, 0, 'once the dates agree, a repeat writes nothing on the node');
  assert.deepStrictEqual([s.settled.after, s.settled.date], [s.repeat.after, s.repeat.date]);
});

test("a node's date on either side of its entry's is brought in line", async () => {
  const { state, key, entry } = await inLine();
  for (const by of [-1, 1]) {
    const other = JSON.parse(JSON.stringify(state));
    other.nodes.find((n) => n.props.tapestryKey === key).props.tapestryJsonUpdatedAt = entry.updatedAt + by;
    const { go } = runChild(other, { entries: { [key]: entry }, steps: [{ id: 'go', call: 'refresh', key }] });
    assert.strictEqual(go.answer.outcome, 'refreshed');
    assert.strictEqual(go.writes.length, 1, `a date ${by} from the entry's is written again`);
    assert.strictEqual(go.date, go.after.updatedAt, `a date ${by} from the entry's ends equal to it`);
  }
});

// Each case changes one thing in a stored entry that is otherwise in line. The graph says otherwise, so the entry is
// built again. The unchanged entry beside them is left alone, so it is the change that each write answers.
const DIFFERENCES = {
  "a derivedAt in the element's own section": (d) => { d.beagle.derivedAt = 1600000000; },
  "a lastValidated in the element's own section": (d) => { d.beagle.lastValidated = 1600000000; },
  'a lastValidated directly in graphContext': (d) => { d.graphContext.lastValidated = 1600000000; },
  'a derivedAt in a schema verdict': (d) => { d.graphContext.parentJsonSchemas[0].derivedAt = 1600000000; },
  "a schema verdict's valid": (d) => { d.graphContext.parentJsonSchemas[0].valid = false; },
  "a schema verdict's errors": (d) => { d.graphContext.parentJsonSchemas[0].errors = ['description is missing']; },
  "a schema verdict's concept name": (d) => { d.graphContext.parentJsonSchemas[0].conceptName = 'hound'; },
  'no schema verdict': (d) => { d.graphContext.parentJsonSchemas = []; },
  'the order of an array': (d) => { d.word.wordTypes.reverse(); },
  'a null the graph lacks': (d) => { d.beagle.nickname = null; },
  'no key where the graph has null': (d) => { delete d.graphContext.elementOf.direct[0].slug; },
};
test('a stored entry that differs from the graph in one place is built again', async () => {
  const { state, key, entry } = await inLine();
  const { data } = entry;
  assert.strictEqual(data.graphContext.parentJsonSchemas.length, 1, 'setup: the element has one schema verdict');
  assert.strictEqual(data.graphContext.parentJsonSchemas[0].valid, true, 'setup: and fits its schema');
  assert.ok(new Set(data.word.wordTypes).size > 1, 'setup: wordTypes has an order');
  assert.strictEqual(data.graphContext.elementOf.direct[0].slug, null, 'setup: the graph gives a null');

  const same = runChild(state, { entries: { [key]: entry }, steps: [{ id: 'go', call: 'refresh', key }] }).go;
  assert.strictEqual(same.answer.unchanged, true, 'the unchanged entry is left alone');
  assert.strictEqual(same.writes.length, 0);

  const settle = (e) => {
    const c = JSON.parse(JSON.stringify(e.data));
    delete c.graphContext.derivedAt;
    for (const v of c.graphContext.parentJsonSchemas) delete v.lastValidated;
    return c;
  };
  const missed = [];
  for (const [what, change] of Object.entries(DIFFERENCES)) {
    const stored = JSON.parse(JSON.stringify(entry));
    change(stored.data);
    assert.notDeepStrictEqual(stored.data, entry.data, `setup: ${what} is a change`);
    const { go } = runChild(state, { entries: { [key]: stored }, steps: [{ id: 'go', call: 'refresh', key }] });
    const puts = go.calls.filter((c) => c.op === 'put').length;
    if (puts !== 1 || go.writes.length !== 1 || JSON.stringify(settle(go.after)) !== JSON.stringify(settle(entry))) missed.push(what);
  }
  assert.deepStrictEqual(missed, [], 'each of these is built again from the graph');
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      pass += 1;
      console.log(`  PASS  ${name}`);
    } catch (e) {
      fail += 1;
      console.log(`  FAIL  ${name}\n        ${e.message}`);
    }
  }
  console.log(`\nrefresh-repeat-unchanged: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
