'use strict';
/**
 * Commit confirmation tests for graph.writeTransaction and its callers:
 *   - confirmCommit proof function (fresh session, empty bookmark, read-only bookmark, retry, stale bookmark)
 *   - outcome-unknown reservation outside BUILT_IN_REFUSALS and handling across HTTP, internal CLI, external CLI,
 *     and Explorer (answerOf, outcome helpers, refusal panels, and ChangeFailure JSX render)
 *   - all callers of writeTransaction (write.js, export/nostr.js, import/file.js, import/nostr.js,
 *     lifecycle/_seed.js rulesCheck, lifecycle/seed-firmware.js)
 *   - real neo4j-driver against the Bolt v5.8 stand-in (test/helpers/boltStandIn.js)
 *   - repeat safety after an unknown commit outcome for all seven MCP write operations and graph batch
 *   - deadlock retry resolves created with one commit
 *   - the loop's own parts: its time limit and waits, the failures it throws as they are, rollback, and closing sessions
 *
 * No Docker, no real Neo4j database, no fixed port.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const { startBoltStandIn, startCypherBoltStandIn, REQ } = require('../helpers/boltStandIn');
const S = require('../helpers/graphOpsSuite');
const C = require('../helpers/conceptGraph');
const E = require('../helpers/createElementGraph');
const W = require('../helpers/wordPropertyFixtures');
const F = require('../helpers/importFixtures');
const X = require('../helpers/exportFixtures');
const SF = require('../helpers/seedFirmwareFixtures');
const CG = require('../helpers/cypherGraphFake');
const jsx = require('../helpers/jsxRender');

const { ROOT, TA, tmp } = S;
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

const SCRATCH_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'wcc-lmdb-'));
function scratchLmdbEnv(label) {
  const dir = path.join(SCRATCH_ROOT, label);
  const leg = path.join(SCRATCH_ROOT, `${label}-legacy`);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(leg, { recursive: true });
  return { TAPESTRY_LMDB_PATH: dir, TAPESTRY_LMDB_LEGACY_PATH: leg };
}

function makeConf(uri) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bolt-confirm-'));
  const conf = path.join(dir, 'brainstorm.conf');
  fs.writeFileSync(conf, `NEO4J_URI="${uri}"\nNEO4J_USER="neo4j"\nNEO4J_PASSWORD="test-password"\n`);
  return { dir, conf };
}

function loadFreshGraph(conf) {
  process.env.BRAINSTORM_CONF_PATH = conf;
  const driverPath = require.resolve('../../src/lib/neo4j-driver');
  const graphPath = require.resolve('../../src/operations/graph');
  const configPath = require.resolve('../../src/utils/config');
  const pathsPath = require.resolve('../../src/lib/instance-paths');
  delete require.cache[driverPath];
  delete require.cache[graphPath];
  delete require.cache[configPath];
  delete require.cache[pathsPath];
  return { driverMod: require(driverPath), graph: require(graphPath) };
}

async function withStandIn(opts, fn) {
  const standIn = await startBoltStandIn(opts);
  const { dir, conf } = makeConf(standIn.uri);
  const prevConf = process.env.BRAINSTORM_CONF_PATH;
  const { driverMod, graph } = loadFreshGraph(conf);
  const origRetry = graph._retryConfig;
  if (Object.prototype.hasOwnProperty.call(graph, '_retryConfig')) {
    graph._retryConfig = { maxRetryTimeMs: 2000, initialRetryDelayMs: 5, multiplier: 1.5, jitterFactor: 0 };
  }
  try {
    return await fn({ standIn, graph, driverMod });
  } finally {
    if (Object.prototype.hasOwnProperty.call(graph, '_retryConfig')) graph._retryConfig = origRetry;
    await driverMod.closeDriver().catch(() => {});
    await standIn.close();
    if (prevConf === undefined) delete process.env.BRAINSTORM_CONF_PATH;
    else process.env.BRAINSTORM_CONF_PATH = prevConf;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function clearModule(rel) {
  try { delete require.cache[require.resolve(path.join(ROOT, rel))]; } catch { /* not loaded */ }
}

// ── confirmCommit proof function ──

test('confirmCommit: fresh session with bookmark confirms commit', () => {
  const { confirmCommit } = require('../../src/operations/graph');
  assert.strictEqual(confirmCommit({ lastBookmarks: () => ['FB:tx-1'] }, []), true);
});

test('confirmCommit: empty bookmarks do not confirm commit', () => {
  const { confirmCommit } = require('../../src/operations/graph');
  assert.strictEqual(confirmCommit({ lastBookmarks: () => [] }, []), false);
  assert.strictEqual(confirmCommit({ lastBookmarks: () => [''] }, []), false);
  assert.strictEqual(confirmCommit({ lastBookmarks: () => ['   '] }, []), false);
  assert.strictEqual(confirmCommit({}, []), false);
});

test('confirmCommit: unchanged prior bookmark does not confirm commit', () => {
  const { confirmCommit } = require('../../src/operations/graph');
  assert.strictEqual(confirmCommit({ lastBookmarks: () => ['FB:old'] }, ['FB:old']), false);
  assert.strictEqual(confirmCommit({ lastBookmarks: () => ['FB:new'] }, ['FB:old']), true);
});

test('confirmCommit: read-only / no-op explicit transaction with bookmark confirms commit', async () => {
  await withStandIn({
    planTransaction: () => 'confirm',
    onRun: () => ({ fields: ['x'], rows: [[1]], counters: {} }),
  }, async ({ standIn, graph }) => {
    const out = await graph.writeTransaction(async (tx) => {
      const r = await tx.read('RETURN 1 AS x');
      return { outcome: 'already-exists', x: r[0].x };
    });
    assert.strictEqual(out.outcome, 'already-exists');
    assert.strictEqual(out.x, 1);
    assert.strictEqual(standIn.committedCount, 1);
  });
});

test('confirmCommit: attempt 1 fails and attempt 2 receives bookmark confirms commit', async () => {
  await withStandIn({
    planTransaction: (i) => (i === 0 ? 'deadlock-on-run' : 'confirm'),
    onRun: () => ({ fields: ['id'], rows: [['change-retry-1']], counters: { nodesCreated: 1 } }),
  }, async ({ standIn, graph }) => {
    const out = await graph.writeTransaction(async (tx) => {
      const r = await tx.run('CREATE (c:GraphChange {id: $id}) RETURN c.id AS id', { id: 'change-retry-1' });
      return { outcome: 'created', changeId: r.rows[0].id };
    });
    assert.strictEqual(out.outcome, 'created');
    assert.strictEqual(out.changeId, 'change-retry-1');
    assert.strictEqual(standIn.txCount, 2);
    assert.strictEqual(standIn.committedCount, 1);
  });
});

// ── Reservation and surface handling (HTTP, CLIs, Explorer) ──

test('declaration reserves outcome-unknown outside BUILT_IN_REFUSALS', () => {
  const { validateDeclaration, builtInRefusalsFor, BUILT_IN_REFUSALS } = require('../../src/operations/declaration');
  assert.strictEqual(BUILT_IN_REFUSALS.some((r) => r.code === 'outcome-unknown'), false);
  const sampleWrite = {
    group: 'graph',
    name: 'sample-write',
    kind: 'write',
    access: 'owner-and-admins',
    summary: 'Sample write',
    inputs: { name: { schema: { type: 'string' }, required: true } },
    result: {
      schema: {
        type: 'object',
        properties: { outcome: { type: 'string' }, change: { type: 'object', nullable: true } },
      },
    },
    refusals: [{ code: 'outcome-unknown', status: 409, when: 'Never allowed' }],
    repeatKey: ['name'],
    async apply() { return { data: { outcome: 'ok' }, changes: [] }; },
  };
  assert.strictEqual(builtInRefusalsFor(sampleWrite).some((r) => r.code === 'outcome-unknown'), false);
  const problems = validateDeclaration(sampleWrite, { group: 'graph', name: 'sample-write' });
  assert.ok(problems.some((p) => p.includes("'outcome-unknown'")), `expected reservation error, got ${JSON.stringify(problems)}`);
});

test('shipped catalog never lists outcome-unknown in any operation refusals', () => {
  const { loadOperations } = require('../../src/operations');
  const { operations } = loadOperations();
  for (const op of operations) {
    assert.strictEqual(
      op.refusals.some((r) => r.code === 'outcome-unknown'),
      false,
      `${op.group} ${op.name} must not list outcome-unknown in refusals`,
    );
  }
});

test('HTTP route, internal CLI, and external CLI report outcome-unknown without saying nothing changed', async () => {
  const { callOperation } = require('../../src/operations');
  const graph = require('../../src/operations/graph');
  const origWriteTx = graph.writeTransaction;
  graph.writeTransaction = async () => { throw graph.commitOutcomeUnknown(); };
  try {
    const fakeOp = {
      group: 'graph',
      name: 'create-element',
      kind: 'write',
      access: 'owner-and-admins',
      method: 'POST',
      route: '/api/tapestry/graph/create-element',
      command: 'tapestry graph create-element',
      inputs: { name: { schema: { type: 'string' }, required: true } },
      result: { schema: { type: 'object', properties: { change: { type: 'object', nullable: true } } } },
      refusals: [],
      declaration: {
        group: 'graph',
        name: 'create-element',
        kind: 'write',
        access: 'owner-and-admins',
        repeatKey: ['name'],
        apply: async () => graph.writeTransaction(async () => ({})),
      },
    };
    const res = await callOperation(fakeOp, { name: 'Alpha' }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(res.status, 500);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.code, 'outcome-unknown');
    assert.strictEqual(res.body.change, undefined);
    assert.ok(res.body.error.includes('graph history'), `message should point to graph history: ${res.body.error}`);
    assert.ok(!/nothing changed/i.test(res.body.error), `message must not say nothing changed: ${res.body.error}`);

    // Internal CLI exit 3 with JSON outcome-unknown (via fixture catalog)
    const dir = tmp('wcc-cli-');
    const fix = path.join(dir, 'graph');
    fs.mkdirSync(fix, { recursive: true });
    const graphFile = path.join(ROOT, 'src/operations/graph.js');
    fs.writeFileSync(path.join(fix, 'unknown-op.js'), `'use strict';
const g = require(${JSON.stringify(graphFile)});
module.exports = {
  group: 'graph', name: 'unknown-op', kind: 'write', access: 'owner-and-admins',
  summary: 'Fixture throwing unknown commit outcome',
  inputs: { name: { schema: { type: 'string' }, required: true } },
  result: { schema: { type: 'object', properties: { change: { type: 'object', nullable: true } } } },
  refusals: [], repeatKey: ['name'],
  async apply() { throw g.commitOutcomeUnknown(); },
};
`);
    const cli = require('../../src/operations/cli');
    let stdout = '';
    let stderr = '';
    const exit = await cli.main(['graph', 'unknown-op', '--name', 'Alpha'], {
      stdout: { write: (s) => { stdout += s; } },
      stderr: { write: (s) => { stderr += s; } },
    }, { dir });
    assert.strictEqual(exit, 3, `internal CLI should exit 3, got ${exit} (${stderr})`);
    const parsed = JSON.parse(stdout);
    assert.strictEqual(parsed.code, 'outcome-unknown');
    assert.strictEqual(parsed.success, false);
    assert.ok(parsed.error.includes('graph history'));
    assert.ok(!/nothing changed/i.test(parsed.error));

    // External CLI end-to-end with a real loopback HTTP server answering /api/tapestry/operations + POST
    const http = require('http');
    const crypto = require('crypto');
    const srv2 = http.createServer((req, res) => {
      if (req.url === '/api/auth/verify-user') {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Set-Cookie': 'connect.sid=wcc-test; Path=/; HttpOnly',
        });
        res.end(JSON.stringify({ authorized: true, challenge: 'wcc-challenge-1' }));
        return;
      }
      if (req.url === '/api/auth/login-user') {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Set-Cookie': 'connect.sid=wcc-test; Path=/; HttpOnly',
        });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (req.url === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            caller: { role: 'owner', pubkey: null },
            operations: [{
              group: 'graph',
              name: 'create-element',
              kind: 'write',
              access: 'owner-and-admins',
              method: 'POST',
              route: '/api/tapestry/graph/create-element',
              command: 'tapestry graph create-element',
              summary: 'Create element',
              description: '',
              inputs: { name: { schema: { type: 'string' }, required: true } },
              result: { schema: { type: 'object', properties: { change: { type: 'object', nullable: true } } } },
              refusals: [],
            }],
            problems: [],
          },
        }));
        return;
      }
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, code: 'outcome-unknown', error: graph.OUTCOME_UNKNOWN_MESSAGE }));
    });
    await new Promise((r) => srv2.listen(0, '127.0.0.1', r));
    try {
      const extDir = tmp('wcc-ext-cli-');
      const testSecretKey = crypto.randomBytes(32).toString('hex');
      const extRun = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [
          path.join(ROOT, 'clients/cli/bin/tapestry.js'),
          'graph', 'create-element', '--name', 'Alpha',
        ], {
          cwd: ROOT,
          env: {
            ...process.env,
            HOME: extDir,
            TAPESTRY_INSTANCE: `http://127.0.0.1:${srv2.address().port}`,
            TAPESTRY_SECRET_KEY: testSecretKey,
          },
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => { stdout += d; });
        child.stderr.on('data', (d) => { stderr += d; });
        child.on('error', reject);
        child.on('close', (status) => resolve({ status, stdout, stderr }));
      });
      assert.strictEqual(extRun.status, 3, `external CLI should exit 3, got ${extRun.status} stdout=${extRun.stdout} stderr=${extRun.stderr}`);
      assert.ok(extRun.stderr.includes('outcome unknown'), `external CLI stderr should say outcome unknown: ${extRun.stderr}`);
      assert.ok(extRun.stderr.includes('graph history'), `external CLI stderr should show server sentence: ${extRun.stderr}`);
      assert.ok(!/nothing changed/i.test(extRun.stderr), `external CLI stderr must not say nothing changed: ${extRun.stderr}`);
      const extJson = JSON.parse(extRun.stdout);
      assert.strictEqual(extJson.code, 'outcome-unknown');
      assert.strictEqual(extJson.change, undefined);
    } finally {
      await new Promise((r) => srv2.close(r));
    }
  } finally {
    graph.writeTransaction = origWriteTx;
  }
});

test('Explorer answerOf, outcome helpers, and ChangeFailure show outcome-unknown sentence', async () => {
  const XC = require('../../src/lib/explorerChange');
  const XSW = require('../../src/lib/explorerSetsWorkspace');
  const XS = require('../../src/lib/explorerSafety');
  const { WORDS } = require('../../src/lib/explorerWords');
  const msg = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';
  const ans = XC.answerOf(500, { success: false, code: 'outcome-unknown', error: msg }, null);
  assert.strictEqual(ans.kind, 'unknown');
  assert.strictEqual(ans.code, 'outcome-unknown');
  assert.strictEqual(ans.message, msg);

  for (const [label, fn] of [
    ['deleteOutcome', XC.deleteOutcome],
    ['atomsOutcome', XC.atomsOutcome],
    ['relationshipOutcome', XC.relationshipOutcome],
    ['setOutcome', XC.setOutcome],
    ['moveOutcome', XC.moveOutcome],
    ['restoreOutcome', XC.restoreOutcome],
  ]) {
    const out = fn(ans);
    assert.strictEqual(out.kind, 'unknown', `${label} must preserve unknown`);
    assert.strictEqual(out.message, msg, `${label} must preserve brain sentence`);
  }

  const propPanel = XC.propertyFailure(ans, 'add', { property: 'note', concept: 'dog' }, WORDS);
  assert.strictEqual(propPanel.title, 'Outcome unknown');
  assert.strictEqual(propPanel.sentence, msg);
  assert.strictEqual(propPanel.tryAgain, false);
  assert.strictEqual(propPanel.reread, true, 'the Properties tab reads the graph again');

  const wsPanel = XSW.refusalPanel('add', ans, { name: 'Fido', conceptName: 'dog', set: 'dogs' }, WORDS);
  assert.strictEqual(wsPanel.title, 'Outcome unknown');
  assert.strictEqual(wsPanel.sentence, msg);
  assert.strictEqual(wsPanel.reread, true, 'the sets workspace reads the graph again');
  assert.strictEqual(wsPanel.ways.some((w) => w.way === 'try-again'), false);

  const env = jsx.jsxEnv({
    stubs: (h) => ({
      'react-router-dom': { __esModule: true, Link: ({ to, children, className }) => h('a', { href: to, className }, children) },
      '@tapestry/explorerSafety': { __esModule: true, ...XS },
      '@tapestry/explorerWords': { __esModule: true, ...require('../../src/lib/explorerWords') },
    }),
  });
  const ChangeFailure = env.load(path.join(ROOT, 'ui/src/pages/explorer/ChangeFailure.jsx')).default;
  const rendered = await env.mount(env.h(ChangeFailure, { answer: ans, concept: 'dog', name: 'Fido', onTryAgain: () => {} }));
  const text = jsx.text(rendered);
  assert.ok(text.includes('Outcome unknown'), `ChangeFailure should title Outcome unknown, got: ${text}`);
  assert.ok(text.includes(msg), `ChangeFailure should show brain sentence, got: ${text}`);
  assert.ok(!text.includes('Not saved'), `ChangeFailure must not say Not saved for unknown: ${text}`);
  assert.ok(!/nothing changed/i.test(text), `ChangeFailure must not say Nothing changed for unknown: ${text}`);
});

// ── All six callers of writeTransaction ──

test('caller write.js: afterCommit does not run when writeTransaction throws outcome-unknown', async () => {
  const graph = require('../../src/operations/graph');
  const { applyWrite } = require('../../src/operations/write');
  const orig = graph.writeTransaction;
  let hookCalled = 0;
  graph.writeTransaction = async () => { throw graph.commitOutcomeUnknown(); };
  try {
    const op = {
      group: 'graph',
      name: 'test-after-unknown',
      declaration: {
        afterCommit: async () => { hookCalled += 1; return { after: true }; },
        apply: async () => ({ data: { outcome: 'created' }, changes: [] }),
      },
    };
    let caught = null;
    try {
      await applyWrite(op, {}, { caller: { role: 'owner', pubkey: null } });
    } catch (e) {
      caught = e;
    }
    assert.ok(graph.isCommitOutcomeUnknown(caught));
    assert.strictEqual(hookCalled, 0, 'afterCommit must not run when commit outcome is unknown');
  } finally {
    graph.writeTransaction = orig;
  }
});

test('caller export/nostr.js: unknown record commit states letters may already have been sent', async () => {
  const dir = tmp('wcc-exp-nostr-');
  const script = `
    const fs = require('fs');
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    const recPath = require.resolve(path.join(ROOT, 'src/operations/catalog/export/_record.js'));
    let recordCalls = 0;
    require.cache[recPath] = {
      id: recPath, filename: recPath, loaded: true, children: [], paths: [],
      exports: { record: async () => { recordCalls += 1; throw graph.commitOutcomeUnknown(); } },
    };
    const { install: installRelay, installStrfry, writeFixture } = require(path.join(ROOT, 'test/helpers/relayFake.js'));
    const X = require(path.join(ROOT, 'test/helpers/exportFixtures.js'));
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));
    const { install: installKeys } = require(path.join(ROOT, 'test/helpers/assistantKeysFake.js'));
    const CG = require(path.join(ROOT, 'test/helpers/cypherGraphFake.js'));
    const { getPublicKey } = require('nostr-tools');
    (async () => {
      const w = await X.world();
      const privkey = X.TA_SECRET;
      installKeys({ root: ROOT, keys: { privkey } });
      const keysPath = require.resolve(path.join(ROOT, 'src/utils/assistantKeys.js'));
      const pubkey = getPublicKey(Uint8Array.from(Buffer.from(privkey, 'hex')));
      const origKeys = require(keysPath);
      require.cache[keysPath].exports = { ...origKeys, getOwnerAssistantKeys: async () => ({ privkey, pubkey }), getOwnerAssistantPubkey: () => pubkey };
      const rf = path.join(${JSON.stringify(dir)}, 'relay.json');
      writeFixture(rf, { relays: { [X.OWN_RELAY]: { events: w.ownEvents } }, dns: X.DNS, strfry: { mode: 'ok' } });
      installRelay({ root: ROOT, file: rf });
      installStrfry({ root: ROOT, file: rf });
      const gf = path.join(${JSON.stringify(dir)}, 'graph.json');
      fs.writeFileSync(gf, JSON.stringify(w.state));
      const fake = CG.fakeGraph(gf);
      graph.read = fake.read;
      const op = findOperation('export', 'nostr');
      const res = await callOperation(op, { node: w.keys.tweety }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
      console.log('OUT:' + JSON.stringify({ res, recordCalls }));
    })().catch((e) => { console.log('ERR:' + e.stack); process.exit(1); });
  `;
  const run = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...scratchLmdbEnv('exp-nostr') } });
  const line = (run.stdout || '').split('\n').find((l) => l.startsWith('OUT:'));
  assert.ok(line, `export nostr child failed: ${run.stdout}\n${run.stderr}`);
  const { res, recordCalls } = JSON.parse(line.slice(4));
  assert.strictEqual(recordCalls, 1, `expected _record.record to be called once, got ${recordCalls} (res=${JSON.stringify(res)})`);
  assert.strictEqual(res.status, 500, `expected 500, got ${res.status} ${JSON.stringify(res.body)}`);
  assert.strictEqual(res.body.code, 'outcome-unknown');
  assert.ok(/may already have been sent/i.test(res.body.error), `expected sent-to-relays warning, got: ${res.body.error}`);
  assert.ok(res.body.error.includes('graph history'));
});

test('caller import/file.js: unknown commit skips refreshCopies and returns 500 outcome-unknown', async () => {
  const dir = tmp('wcc-imp-file-');
  const R = require('../helpers/fileRebuildFixtures');
  const v = await R.versions();
  const filePath = path.join(dir, 'v1.json');
  fs.writeFileSync(filePath, v.v1.bytes);
  const script = `
    const fs = require('fs');
    const path = require('path');
    const { Readable } = require('stream');
    const ROOT = ${JSON.stringify(ROOT)};
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    const refreshMod = require(path.join(ROOT, 'src/operations/catalog/graph/_refresh'));
    const { install: installKeys } = require(path.join(ROOT, 'test/helpers/assistantKeysFake.js'));
    const { getPublicKey } = require('nostr-tools');
    const privkey = '01'.repeat(32);
    const pubkey = getPublicKey(Uint8Array.from(Buffer.from(privkey, 'hex')));
    installKeys({ root: ROOT, keys: { privkey } });
    const keysPath = require.resolve(path.join(ROOT, 'src/utils/assistantKeys.js'));
    const origKeys = require(keysPath);
    require.cache[keysPath].exports = { ...origKeys, getOwnerAssistantPubkey: () => pubkey };
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));
    let refreshCalls = 0;
    graph.read = async () => [];
    graph.writeTransaction = async () => { throw graph.commitOutcomeUnknown(); };
    refreshMod.refreshCopies = async () => { refreshCalls += 1; return { rebuilt: [], notRebuilt: [] }; };
    (async () => {
      const bytes = fs.readFileSync(${JSON.stringify(filePath)});
      const op = findOperation('import', 'file');
      const res = await callOperation(op, {}, { via: 'http', caller: { role: 'owner', pubkey: null }, body: Readable.from([bytes]) }, { source: 'query' });
      console.log('OUT:' + JSON.stringify({ res, refreshCalls }));
    })().catch((e) => { console.log('ERR:' + e.stack); process.exit(1); });
  `;
  const run = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...scratchLmdbEnv('imp-file') } });
  const line = (run.stdout || '').split('\n').find((l) => l.startsWith('OUT:'));
  assert.ok(line, `import file child failed: ${run.stdout}\n${run.stderr}`);
  const out = JSON.parse(line.slice(4));
  assert.strictEqual(out.res.status, 500, `expected 500, got ${out.res.status} ${JSON.stringify(out.res.body)}`);
  assert.strictEqual(out.res.body.code, 'outcome-unknown');
  assert.strictEqual(out.refreshCalls, 0, 'refreshCopies must not run when commit outcome is unknown');
});

test('caller import/nostr.js: unknown commit stops the import and answers 500 outcome-unknown', async () => {
  const dir = tmp('wcc-imp-nostr-');
  const n1 = F.letter(F.KEYS.alice, { kind: 1, at: 1700000001, tags: [['t', 'hello']], content: 'hello' });
  const relayFile = path.join(dir, 'relay.json');
  fs.writeFileSync(relayFile, JSON.stringify({
    dns: F.DNS,
    relays: { [F.PEER_RELAY]: F.relay([n1]) },
  }));
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    const F = require(path.join(ROOT, 'test/helpers/importFixtures.js'));
    const R = require(path.join(ROOT, 'test/helpers/relayFake.js'));
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));
    R.install({ root: ROOT, file: ${JSON.stringify(relayFile)} });
    graph.read = async () => [];
    graph.writeTransaction = async () => { throw graph.commitOutcomeUnknown(); };
    (async () => {
      const op = findOperation('import', 'nostr');
      const res = await callOperation(op, { ids: [${JSON.stringify(n1.id)}], relay: ${JSON.stringify(F.PEER_RELAY)} }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
      console.log('OUT:' + JSON.stringify(res));
    })().catch((e) => { console.log('ERR:' + e.stack); process.exit(1); });
  `;
  const run = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...scratchLmdbEnv('imp-nostr') } });
  const line = (run.stdout || '').split('\n').find((l) => l.startsWith('OUT:'));
  assert.ok(line, `import nostr child failed: ${run.stdout}\n${run.stderr}`);
  const res = JSON.parse(line.slice(4));
  assert.strictEqual(res.status, 500, `import nostr must stop with 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
  assert.strictEqual(res.body.code, 'outcome-unknown');
});

test('caller lifecycle/_seed.js rulesCheck: returns problem and never claims saved on outcome-unknown', async () => {
  const graph = require('../../src/operations/graph');
  const seed = require('../../src/operations/catalog/lifecycle/_seed');
  const orig = graph.writeTransaction;
  graph.writeTransaction = async () => { throw graph.commitOutcomeUnknown(); };
  try {
    const out = await seed.rulesCheck({ nodes: [] });
    assert.strictEqual(out.findings, null);
    assert.ok(typeof out.problem === 'string' && out.problem.includes('could not be confirmed'));
    assert.ok(!/saved/i.test(out.problem.replace(/may or may not be saved/i, '')));
  } finally {
    graph.writeTransaction = orig;
  }
});

test('caller lifecycle/seed-firmware.js: invalidates installedFirmware, releases lock, skips post-commit steps', async () => {
  const dir = tmp('wcc-seed-fw-');
  const fwDir = SF.copyFirmware({}, { label: 'wcc-fw-' });
  const script = `
    const path = require('path');
    const ROOT = ${JSON.stringify(ROOT)};
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    const fwMod = require(path.join(ROOT, 'src/api/normalize/firmware.js'));
    fwMod.firmwareDir = () => ${JSON.stringify(fwDir)};
    const installedFw = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
    let invalidated = 0;
    const origInvalidate = installedFw.invalidate;
    installedFw.invalidate = () => { invalidated += 1; return origInvalidate.call(installedFw); };
    const store = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_store.js'));
    const origRelease = store.releaseLock;
    let released = 0;
    store.releaseLock = (id) => { released += 1; return origRelease.call(store, id); };
    store.inspectLock = () => null;
    const common = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_common.js'));
    common.begin = async () => ({ runId: 'run-1' });
    const seed = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
    let refreshed = 0;
    let checked = 0;
    seed.refreshCache = async () => { refreshed += 1; return 0; };
    seed.rulesCheck = async () => { checked += 1; return { findings: 0 }; };
    const K = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
    K.assistant = () => ${JSON.stringify(TA)};
    graph.writeTransaction = async () => { throw graph.commitOutcomeUnknown(); };
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));
    (async () => {
      const op = findOperation('lifecycle', 'seed-firmware');
      const res = await callOperation(op, {}, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
      console.log('OUT:' + JSON.stringify({ res, invalidated, released, refreshed, checked }));
    })().catch((e) => { console.log('ERR:' + e.stack); process.exit(1); });
  `;
  const run = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...scratchLmdbEnv('seed-fw'), BRAINSTORM_BASE_DIR: dir } });
  const line = (run.stdout || '').split('\n').find((l) => l.startsWith('OUT:'));
  assert.ok(line, `seed-firmware child failed: ${run.stdout}\n${run.stderr}`);
  const out = JSON.parse(line.slice(4));
  assert.strictEqual(out.res.status, 500);
  assert.strictEqual(out.res.body.code, 'outcome-unknown');
  assert.strictEqual(out.invalidated, 1, 'installedFirmware.invalidate() must be called');
  assert.strictEqual(out.released, 1, 'lock must be released');
  assert.strictEqual(out.refreshed, 0, 'refreshCache must not run');
  assert.strictEqual(out.checked, 0, 'rulesCheck must not run');
});

// ── Real neo4j-driver against Bolt v5.8 stand-in ──

test('bolt-standin: confirmed commit with bookmark resolves with its change id', async () => {
  await withStandIn({
    planTransaction: () => 'confirm',
    onRun: ({ cypher }) => ({
      fields: ['id'],
      rows: [cypher.includes('CREATE') ? ['change-ok-1'] : ['row-1']],
      counters: { nodesCreated: 1, propertiesSet: 2 },
    }),
  }, async ({ standIn, graph }) => {
    const out = await graph.writeTransaction(async (tx) => {
      const r = await tx.run('CREATE (c:GraphChange {id: $id}) RETURN c.id AS id', { id: 'change-ok-1' });
      return { outcome: 'created', changeId: r.rows[0].id };
    });
    assert.strictEqual(out.outcome, 'created');
    assert.strictEqual(out.changeId, 'change-ok-1');
    assert.strictEqual(standIn.committedCount, 1);
  });
});

test('bolt-standin: empty SUCCESS after COMMIT never resolves as saved', async () => {
  await withStandIn({
    planTransaction: () => 'empty-after-commit',
    onRun: () => ({
      fields: ['id'],
      rows: [['change-unconfirmed-after']],
      counters: { nodesCreated: 1 },
    }),
  }, async ({ standIn, graph }) => {
    let resolved = false;
    let caught = null;
    try {
      await graph.writeTransaction(async (tx) => {
        const r = await tx.run('CREATE (c:GraphChange {id: $id}) RETURN c.id AS id', { id: 'change-unconfirmed-after' });
        return { outcome: 'created', changeId: r.rows[0].id };
      });
      resolved = true;
    } catch (e) {
      caught = e;
    }
    assert.strictEqual(resolved, false);
    assert.ok(caught && caught.code === 'outcome-unknown', `expected outcome-unknown, got ${caught && caught.code}: ${caught && caught.message}`);
    assert.strictEqual(standIn.committedCount, 0);
  });
});

test('bolt-standin: empty SUCCESS just before COMMIT is processed never resolves as saved', async () => {
  await withStandIn({
    planTransaction: () => ({ mode: 'empty-before-commit', sendBeforeCommitAtStatement: 1, delayMs: 25 }),
    onRun: () => ({
      fields: ['id'],
      rows: [['change-unconfirmed-before']],
      counters: { nodesCreated: 1 },
    }),
  }, async ({ standIn, graph }) => {
    let resolved = false;
    let caught = null;
    try {
      await graph.writeTransaction(async (tx) => {
        const r = await tx.run('CREATE (c:GraphChange {id: $id}) RETURN c.id AS id', { id: 'change-unconfirmed-before' });
        await new Promise((resolve) => setTimeout(resolve, 20));
        return { outcome: 'created', changeId: r.rows[0].id };
      });
      resolved = true;
    } catch (e) {
      caught = e;
    }
    assert.strictEqual(resolved, false);
    assert.ok(caught && caught.code === 'outcome-unknown', `expected outcome-unknown, got ${caught && caught.code}: ${caught && caught.message}`);
    assert.strictEqual(standIn.txCount, 1, 'the work is not run again');
    assert.strictEqual(standIn.committedCount, 0);
  });
});

test('bolt-standin: empty SUCCESS during an earlier statement never resolves as saved', async () => {
  await withStandIn({
    // From the 40th attempt on, the database confirms, so an endless loop would end here as saved.
    planTransaction: (i) => (i < 40 ? { mode: 'empty-during-statement', failAtStatement: 1 } : 'confirm'),
    onRun: () => ({
      fields: ['id'],
      rows: [['change-unconfirmed-stmt']],
      counters: { nodesCreated: 1 },
    }),
  }, async ({ standIn, graph }) => {
    graph._retryConfig = { maxRetryTimeMs: 60, initialRetryDelayMs: 20, multiplier: 1, jitterFactor: 0 };
    let resolved = false;
    let caught = null;
    try {
      await graph.writeTransaction(async (tx) => {
        await tx.run('CREATE (n:Item {name: $n})', { n: 'one' });
        await tx.run('CREATE (c:GraphChange {id: $id}) RETURN c.id AS id', { id: 'change-unconfirmed-stmt' });
        return { outcome: 'created' };
      });
      resolved = true;
    } catch (e) {
      caught = e;
    }
    assert.strictEqual(resolved, false);
    assert.ok(caught && caught.code !== 'outcome-unknown' && require('neo4j-driver').Neo4jError.isRetriable(caught), `expected a failure that can be tried again, since COMMIT was never sent, got ${caught && caught.code}: ${caught && caught.message}`);
    assert.ok(standIn.txCount > 1, `expected it to be tried again, got ${standIn.txCount} transactions`);
    assert.strictEqual(standIn.committedCount, 0);
  });
});

test('bolt-standin: connection closing at COMMIT with no SUCCESS never resolves as saved', async () => {
  await withStandIn({
    planTransaction: () => 'close-at-commit',
    onRun: () => ({
      fields: ['id'],
      rows: [['change-unconfirmed-close']],
      counters: { nodesCreated: 1 },
    }),
  }, async ({ standIn, graph }) => {
    let resolved = false;
    let caught = null;
    try {
      await graph.writeTransaction(async (tx) => {
        const r = await tx.run('CREATE (c:GraphChange {id: $id}) RETURN c.id AS id', { id: 'change-unconfirmed-close' });
        return { outcome: 'created', changeId: r.rows[0].id };
      });
      resolved = true;
    } catch (e) {
      caught = e;
    }
    assert.strictEqual(resolved, false);
    assert.ok(caught && caught.code === 'outcome-unknown', `expected outcome-unknown, got ${caught && caught.code}: ${caught && caught.message}`);
    assert.strictEqual(standIn.txCount, 1, 'the work is not run again');
    assert.strictEqual(standIn.committedCount, 0);
  });
});

// ── The time limit on tries: counted from the first failure ──

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const [where, mode] of [['at a statement', 'deadlock-on-run'], ['at COMMIT', 'deadlock-on-commit']]) {
  test(`time limit: a first attempt longer than the limit that ends in a deadlock ${where} is tried again and saved`, async () => {
    await withStandIn({
      planTransaction: (i) => (i === 0 ? mode : 'confirm'),
      onRun: () => ({ fields: ['x'], rows: [[1]], counters: {} }),
    }, async ({ standIn, graph }) => {
      graph._retryConfig = { ...graph._retryConfig, maxRetryTimeMs: 100 };
      let attempts = 0;
      const out = await graph.writeTransaction(async (tx) => {
        attempts += 1;
        if (attempts === 1) await wait(250);
        await tx.run('CREATE (n:Item {name: $n}) RETURN 1 AS x', { n: 'long' });
        return { outcome: 'created' };
      });
      assert.strictEqual(out.outcome, 'created');
      assert.strictEqual(standIn.txCount, 2, `expected a second attempt, got ${standIn.txCount} transactions`);
      assert.strictEqual(standIn.committedCount, 1);
    });
  });
}

/** graph.writeTransaction's rejection, or null when it resolves. */
const rejection = (p) => p.then(() => null, (e) => e);
const CREATE_ITEM = (tx) => tx.run('CREATE (n:Item {name: $n}) RETURN 1 AS x', { n: 'one' });
const ONE_ROW = () => ({ fields: ['x'], rows: [[1]], counters: {} });

for (const [where, mode] of [['at a statement', 'deadlock-on-run'], ['at COMMIT', 'deadlock-on-commit']]) {
  test(`time limit: deadlocks ${where} that go on past the limit end in the database's own failure`, async () => {
    // From the 40th attempt on, the database confirms, so an endless loop would end here as saved.
    await withStandIn({ planTransaction: (i) => (i < 40 ? mode : 'confirm'), onRun: ONE_ROW }, async ({ standIn, graph }) => {
      graph._retryConfig = { maxRetryTimeMs: 60, initialRetryDelayMs: 20, multiplier: 1, jitterFactor: 0 };
      const caught = await rejection(graph.writeTransaction(CREATE_ITEM));
      assert.ok(caught && caught.code === 'Neo.TransientError.Transaction.DeadlockDetected', `expected the deadlock, got ${caught && caught.code}`);
      assert.ok(standIn.txCount >= 2 && standIn.txCount < 40, `expected a few attempts, got ${standIn.txCount}`);
      assert.strictEqual(standIn.committedCount, 0);
    });
  });
}

/** Runs fn(advance) with Date.now standing still but for the ms given to advance, and puts the real clock back. */
async function withClock(fn) {
  const real = Date.now;
  let ms = real();
  Date.now = () => ms;
  try { return await fn((later) => { ms += later; }); } finally { Date.now = real; }
}

for (const [where, mode] of [['at a statement', 'deadlock-on-run'], ['at COMMIT', 'deadlock-on-commit']]) {
  test(`time limit: with the limit the app uses, a deadlock ${where} is tried again until 30 seconds after the first one, and not later`, async () => {
    for (const [later, saved] of [[30000, true], [30001, false]]) {
      await withStandIn({ planTransaction: (i) => (i < 2 ? mode : 'confirm'), onRun: ONE_ROW }, async ({ standIn, graph }) => {
        // Only the waits are short here. The limit is the one in graph.js.
        graph._retryConfig = { initialRetryDelayMs: 1, multiplier: 1, jitterFactor: 0 };
        let attempts = 0;
        const caught = await withClock((advance) => rejection(graph.writeTransaction((tx) => {
          attempts += 1;
          if (attempts === 2) advance(later);
          return CREATE_ITEM(tx);
        })));
        if (saved) assert.strictEqual(caught, null, `${later} ms after the first deadlock it is tried again, got ${caught && caught.code}`);
        else assert.ok(caught && caught.code === 'Neo.TransientError.Transaction.DeadlockDetected', `${later} ms after the first deadlock it ends in the deadlock, got ${caught && caught.code}`);
        assert.strictEqual(standIn.txCount, saved ? 3 : 2);
        assert.strictEqual(standIn.committedCount, saved ? 1 : 0);
      });
    }
  });
}

test('waits: each new attempt waits, and the second wait is longer than the first', async () => {
  await withStandIn({ planTransaction: (i) => (i < 2 ? 'deadlock-on-run' : 'confirm'), onRun: ONE_ROW }, async ({ standIn, graph }) => {
    graph._retryConfig = { maxRetryTimeMs: 5000, initialRetryDelayMs: 60, multiplier: 5, jitterFactor: 0 };
    const at = [];
    await graph.writeTransaction((tx) => { at.push(Date.now()); return CREATE_ITEM(tx); });
    assert.strictEqual(standIn.txCount, 3);
    // Lower bounds only, a little under the 60 ms and 300 ms asked for: a busy machine only makes a wait longer.
    assert.ok(at[1] - at[0] >= 50, `the first wait is 60 ms, got ${at[1] - at[0]}`);
    assert.ok(at[2] - at[1] >= 280, `the second wait is 300 ms, got ${at[2] - at[1]}`);
  });
});

// ── Certain failures: the database's or the work's own error, once ──

test('certain failure: a constraint the database reports at COMMIT is thrown as it is, with one attempt', async () => {
  await withStandIn({ planTransaction: (i) => (i === 0 ? 'refuse-on-commit' : 'confirm'), onRun: ONE_ROW }, async ({ standIn, graph }) => {
    const caught = await rejection(graph.writeTransaction(CREATE_ITEM));
    assert.ok(caught && caught.code === 'Neo.ClientError.Schema.ConstraintValidationFailed', `expected the constraint failure, got ${caught && caught.code}`);
    assert.strictEqual(standIn.txCount, 1);
    assert.strictEqual(standIn.committedCount, 0);
  });
});

test('certain failure: a statement the database refuses is thrown as it is, with one attempt', async () => {
  let runs = 0;
  await withStandIn({
    planTransaction: () => 'confirm',
    onRun: () => { runs += 1; return runs === 1 ? { error: { code: 'Neo.ClientError.Statement.SyntaxError', message: 'bad statement' } } : ONE_ROW(); },
  }, async ({ standIn, graph }) => {
    const caught = await rejection(graph.writeTransaction(CREATE_ITEM));
    assert.ok(caught && caught.code === 'Neo.ClientError.Statement.SyntaxError', `expected the statement's failure, got ${caught && caught.code}`);
    assert.strictEqual(standIn.txCount, 1);
    assert.strictEqual(standIn.committedCount, 0);
  });
});

test("certain failure: an error of the work's own rolls the transaction back and is thrown as it is, also when the rollback fails", async () => {
  for (const mode of ['confirm', 'fail-on-rollback']) {
    await withStandIn({ planTransaction: () => mode, onRun: ONE_ROW }, async ({ standIn, graph }) => {
      const own = new Error('a rule of the operation');
      const caught = await rejection(graph.writeTransaction(async (tx) => { await CREATE_ITEM(tx); throw own; }));
      assert.strictEqual(caught, own, `${mode}: expected the work's own error, got ${caught && caught.message}`);
      assert.ok(standIn.log.some((m) => m.sig === REQ.ROLLBACK), `${mode}: the database is told to roll back`);
      assert.strictEqual(standIn.txCount, 1);
      assert.strictEqual(standIn.committedCount, 0);
    });
  }
});

test('sessions: every session a write opens is closed, however the write ends', async () => {
  for (const [mode, sessions] of [['confirm', 1], ['refuse-on-commit', 1], ['close-at-commit', 1], ['empty-after-commit', 1], ['deadlock-on-run', 2], ['deadlock-on-commit', 2]]) {
    await withStandIn({ planTransaction: (i) => (i === 0 ? mode : 'confirm'), onRun: ONE_ROW }, async ({ graph, driverMod }) => {
      const driver = driverMod.getDriver();
      const open = driver.session.bind(driver);
      let opened = 0;
      let closed = 0;
      driver.session = (...a) => {
        const s = open(...a);
        const close = s.close.bind(s);
        opened += 1;
        s.close = async () => { await close(); closed += 1; };
        return s;
      };
      await rejection(graph.writeTransaction(CREATE_ITEM));
      assert.deepStrictEqual({ opened, closed }, { opened: sessions, closed: sessions }, `${mode}: sessions opened and closed`);
    });
  }
});

test('sessions: an error from session.close() is caught and logged, leaving the write outcome unchanged for saved, outcome-unknown, and failed', async () => {
  const cases = [
    {
      label: 'saved',
      planTransaction: () => 'confirm',
      work: CREATE_ITEM,
      verify(result, caught) {
        assert.strictEqual(caught, null, `saved write must resolve unchanged, got ${caught && caught.message}`);
        assert.strictEqual(result && result.rows && result.rows[0] && result.rows[0].x, 1, 'saved result must stay intact');
      },
    },
    {
      label: 'outcome-unknown',
      planTransaction: () => 'close-at-commit',
      work: CREATE_ITEM,
      verify(_result, caught, graph) {
        assert.ok(graph.isCommitOutcomeUnknown(caught), `outcome-unknown must propagate unchanged, got ${caught && caught.message}`);
      },
    },
    {
      label: 'failed',
      planTransaction: () => 'refuse-on-commit',
      work: CREATE_ITEM,
      verify(_result, caught, graph) {
        assert.ok(caught, 'failed write must reject');
        assert.strictEqual(graph.isCommitOutcomeUnknown(caught), false, 'certain failure must not become outcome-unknown');
        assert.strictEqual(caught.code, 'Neo.ClientError.Schema.ConstraintValidationFailed', `failed write must keep its Neo4j error, got ${caught && caught.message}`);
      },
    },
  ];

  for (const c of cases) {
    await withStandIn({ planTransaction: c.planTransaction, onRun: ONE_ROW }, async ({ graph, driverMod }) => {
      const driver = driverMod.getDriver();
      const open = driver.session.bind(driver);
      const closeError = new Error(`close boom (${c.label})`);
      const logged = [];
      const origErr = console.error;
      console.error = (...args) => { logged.push(args.map(String).join(' ')); };
      driver.session = (...a) => {
        const s = open(...a);
        const realClose = s.close.bind(s);
        s.close = async () => {
          await realClose();
          throw closeError;
        };
        return s;
      };
      let result = null;
      let caught = null;
      try {
        try {
          result = await graph.writeTransaction(c.work);
        } catch (err) {
          caught = err;
        }
      } finally {
        console.error = origErr;
      }
      c.verify(result, caught, graph);
      assert.ok(
        logged.some((line) => line.includes(`close boom (${c.label})`)),
        `${c.label}: close() error must be logged; logged=${JSON.stringify(logged)}`,
      );
    });
  }
});

test('sessions: a write that changes nothing is answered saved, though its commit brings the bookmark the last write brought', async () => {
  await withStandIn({ planTransaction: (i) => (i === 0 ? 'confirm' : 'confirm-wrote-nothing'), onRun: ONE_ROW }, async ({ standIn, graph }) => {
    const answers = [];
    for (let i = 0; i < 3; i += 1) {
      const caught = await rejection(graph.writeTransaction(CREATE_ITEM).then((r) => { answers.push(r.rows[0].x); }));
      assert.strictEqual(caught, null, `write ${i + 1} is saved, got ${caught && caught.code}`);
    }
    assert.deepStrictEqual(answers, [1, 1, 1]);
    assert.strictEqual(standIn.txCount, 3);
    const [first, ...repeats] = standIn.commitBookmarks;
    assert.ok(first, 'the first commit brought a bookmark');
    assert.deepStrictEqual(repeats, [first, first], 'the repeats brought the same bookmark');
  });
});

test("the API document's 500 answer for each write names outcome-unknown and what it means", () => {
  const { loadOperations } = require('../../src/operations');
  const { withOperationDocs } = require('../../src/operations/openapi');
  const { paths } = withOperationDocs({});
  const { operations } = loadOperations();
  const writes = operations.filter((o) => o.kind === 'write');
  assert.ok(writes.length > 0);
  for (const op of writes) {
    const text = paths[op.route][op.method.toLowerCase()].responses[500].description;
    assert.ok(/outcome-unknown/.test(text) && /may or may not be saved/.test(text), `${op.group} ${op.name}: ${text}`);
  }
});

// ── Repeat safety after unknown commit outcome (all 7 MCP writes + graph batch) ──

test('repeat safety: all seven MCP writes and graph batch leave one item and one change after unknown (both unsaved and saved)', async () => {
  const env = scratchLmdbEnv('repeat-safety');
  const prevLmdb = process.env.TAPESTRY_LMDB_PATH;
  const prevLegacy = process.env.TAPESTRY_LMDB_LEGACY_PATH;
  process.env.TAPESTRY_LMDB_PATH = env.TAPESTRY_LMDB_PATH;
  process.env.TAPESTRY_LMDB_LEGACY_PATH = env.TAPESTRY_LMDB_LEGACY_PATH;

  const dir = tmp('wcc-repeat-');
  const script = `
    const fs = require('fs');
    const path = require('path');
    const assert = require('assert');
    const ROOT = ${JSON.stringify(ROOT)};
    const dir = ${JSON.stringify(dir)};
    const CG = require(path.join(ROOT, 'test/helpers/cypherGraphFake.js'));
    const E = require(path.join(ROOT, 'test/helpers/createElementGraph.js'));
    const C = require(path.join(ROOT, 'test/helpers/conceptGraph.js'));
    const U = require(path.join(ROOT, 'test/helpers/updateNodeGraph.js'));
    const M = require(path.join(ROOT, 'test/helpers/membershipGraph.js'));
    const W = require(path.join(ROOT, 'test/helpers/wordPropertyFixtures.js'));
    const graph = require(path.join(ROOT, 'src/operations/graph.js'));
    const { callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));
    const { addSeedList } = require(path.join(ROOT, 'test/helpers/firmwareListSeed.js'));
    const installedFw = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
    const keysPath = require.resolve(path.join(ROOT, 'src/utils/assistantKeys.js'));
    const origKeys = require(keysPath);
    const { TA } = require(path.join(ROOT, 'test/helpers/graphOpsSuite.js'));
    require.cache[keysPath].exports = { ...origKeys, getOwnerAssistantPubkey: () => TA };
    const settingsPath = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));
    process.env.TAPESTRY_SETTINGS_PATH = settingsPath;

    async function runPair(name, seedFn, buildCall, checkState) {
      for (const mode of ['unsaved', 'saved']) {
        const { state, ctx } = await seedFn();
        addSeedList(state);
        const sf = path.join(dir, name + '-' + mode + '.json');
        fs.writeFileSync(sf, JSON.stringify(state));
        const fake = CG.fakeGraph(sf);
        const origRead = graph.read;
        const origWriteTx = graph.writeTransaction;
        graph.read = fake.read;
        installedFw.invalidate();
        await installedFw.ensure((q, p) => fake.read(q, p));
        const { opName, inputs } = buildCall(ctx);
        const op = findOperation('graph', opName);
        const caller = { role: 'owner', pubkey: null };

        // First call: unknown outcome (either rolled back before save, or saved before throwing unknown)
        graph.writeTransaction = async (work) => {
          if (mode === 'saved') {
            await fake.writeTransaction(work);
          }
          throw graph.commitOutcomeUnknown();
        };
        const r1 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
        assert.strictEqual(r1.status, 500, name + '/' + mode + ' call 1 must be 500, got ' + r1.status + ' ' + JSON.stringify(r1.body));
        assert.strictEqual(r1.body.code, 'outcome-unknown', name + '/' + mode + ' call 1 must be outcome-unknown');

        // Second call: normal confirmed write
        graph.writeTransaction = fake.writeTransaction;
        const r2 = await callOperation(op, inputs, { via: 'http', caller }, { source: 'body' });
        assert.strictEqual(r2.status, 200, name + '/' + mode + ' call 2 must be 200, got ' + r2.status + ' ' + JSON.stringify(r2.body));
        assert.strictEqual(r2.body.success, true);

        const finalState = JSON.parse(fs.readFileSync(sf, 'utf8'));
        checkState(finalState, ctx, mode, r2.body.data, state);
        graph.read = origRead;
        graph.writeTransaction = origWriteTx;
      }
    }

    const changesOf = (s, opName) => s.nodes.filter((n) => n.labels.includes('GraphChange') && n.props.operation === 'graph ' + opName);

    (async () => {
      // 1. create-element
      await runPair('create-element', async () => {
        const seed = await E.seedCreateElement();
        return { state: seed.state, ctx: seed.keys };
      }, (k) => ({ opName: 'create-element', inputs: { concept: k.beagle, name: 'Repeat Pup', fields: { description: 'once' } } }),
      (s, k, mode) => {
        const hits = s.nodes.filter((n) => n.props.name === 'Repeat Pup');
        assert.strictEqual(hits.length, 1, 'create-element ' + mode + ': expected 1 node, got ' + hits.length);
        assert.strictEqual(changesOf(s, 'create-element').length, 1, 'create-element ' + mode + ': expected 1 change');
      });

      // 2. add-relationship
      await runPair('add-relationship', async () => {
        const S = require(path.join(ROOT, 'test/helpers/graphOpsSuite.js'));
        const seed = S.seedGraph();
        return { state: seed.state, ctx: seed.keys };
      }, (k) => ({ opName: 'add-relationship', inputs: { from: k.A, to: k.B, type: 'CITES' } }),
      (s, k, mode, _data, before) => {
        const a = s.nodes.find((n) => n.props.tapestryKey === k.A);
        const b = s.nodes.find((n) => n.props.tapestryKey === k.B);
        const rels = s.rels.filter((r) => r.type === 'CITES' && r.from === a.eid && r.to === b.eid);
        assert.strictEqual(rels.length, 1, 'add-relationship ' + mode + ': expected 1 rel, got ' + rels.length);
        assert.strictEqual(changesOf(s, 'add-relationship').length - changesOf(before, 'add-relationship').length, 1, 'add-relationship ' + mode + ': expected 1 new change');
      });

      // 3. create-concept (including property nodes and their changes)
      await runPair('create-concept', async () => {
        const seed = await C.seedConcepts();
        return { state: seed.state, ctx: seed.keys };
      }, () => ({ opName: 'create-concept', inputs: { name: 'tea shop', plural: 'tea shops', description: 'Serves tea.' } }),
      (s, k, mode) => {
        const headers = s.nodes.filter((n) => n.labels.includes('ConceptHeader') && typeof n.props.uuid === 'string' && n.props.uuid.endsWith(':tea-shop'));
        assert.strictEqual(headers.length, 1, 'create-concept ' + mode + ': expected 1 ConceptHeader, got ' + headers.length);
        assert.strictEqual(changesOf(s, 'create-concept').length, 1, 'create-concept ' + mode + ': expected 1 change');
        const ch = changesOf(s, 'create-concept')[0];
        const parsed = JSON.parse(ch.props.changes);
        assert.ok(parsed.some((c) => c.change === 'concept-created'), 'create-concept must record concept-created');
        assert.ok(parsed.some((c) => c.change === 'property-added'), 'create-concept must record property-added entries');
      });

      // 4. update-node
      await runPair('update-node', async () => {
        const seed = await U.seedUpdateNode();
        return { state: seed.state, ctx: seed.keys };
      }, (k) => ({ opName: 'update-node', inputs: { node: k.rover, fields: { description: 'updated once' } } }),
      (s, k, mode) => {
        assert.strictEqual(changesOf(s, 'update-node').length, 1, 'update-node ' + mode + ': expected 1 change');
      });

      // 5. add-to-concept
      await runPair('add-to-concept', async () => {
        const seed = await M.seedMemberships();
        return { state: seed.state, ctx: seed.keys };
      }, (k) => ({ opName: 'add-to-concept', inputs: { node: k.rover, concept: k.pet, fields: { description: 'good dog' } } }),
      (s, k, mode) => {
        assert.strictEqual(changesOf(s, 'add-to-concept').length, 1, 'add-to-concept ' + mode + ': expected 1 change');
      });

      // 6. add-property
      await runPair('add-property', async () => {
        const f = await W.fresh();
        const st = JSON.parse(JSON.stringify(f.state));
        addSeedList(st);
        const sf = path.join(dir, 'prep-concept-add.json');
        fs.writeFileSync(sf, JSON.stringify(st));
        const fake = CG.fakeGraph(sf);
        graph.read = fake.read;
        graph.writeTransaction = fake.writeTransaction;
        installedFw.invalidate();
        await installedFw.ensure((q, p) => fake.read(q, p));
        const rc = await callOperation(findOperation('graph', 'create-concept'), { name: 'lamp', plural: 'lamps', description: 'A lamp.' }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        assert.strictEqual(rc.status, 200, 'prep create-concept failed: ' + JSON.stringify(rc.body));
        const after = JSON.parse(fs.readFileSync(sf, 'utf8'));
        return { state: after, ctx: { lamp: rc.body.data.concept.conceptHeader } };
      }, (k) => ({ opName: 'add-property', inputs: { concept: k.lamp, name: 'brightness', type: 'integer', description: 'Lumens' } }),
      (s, k, mode) => {
        assert.strictEqual(changesOf(s, 'add-property').length, 1, 'add-property ' + mode + ': expected 1 change');
      });

      // 7. update-property
      await runPair('update-property', async () => {
        const f = await W.fresh();
        const st = JSON.parse(JSON.stringify(f.state));
        addSeedList(st);
        const sf = path.join(dir, 'prep-prop.json');
        fs.writeFileSync(sf, JSON.stringify(st));
        const fake = CG.fakeGraph(sf);
        graph.read = fake.read;
        graph.writeTransaction = fake.writeTransaction;
        installedFw.invalidate();
        await installedFw.ensure((q, p) => fake.read(q, p));
        const rc = await callOperation(findOperation('graph', 'create-concept'), { name: 'lamp', plural: 'lamps', description: 'A lamp.' }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        assert.strictEqual(rc.status, 200, 'prep create-concept failed: ' + JSON.stringify(rc.body));
        const r = await callOperation(findOperation('graph', 'add-property'), { concept: rc.body.data.concept.conceptHeader, name: 'brightness', type: 'integer', description: 'Old' }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        assert.strictEqual(r.status, 200, 'prep add-property failed: ' + JSON.stringify(r.body));
        const after = JSON.parse(fs.readFileSync(sf, 'utf8'));
        return { state: after, ctx: { prop: r.body.data.property.property } };
      }, (k) => ({ opName: 'update-property', inputs: { property: k.prop, description: 'New' } }),
      (s, k, mode) => {
        assert.strictEqual(changesOf(s, 'update-property').length, 1, 'update-property ' + mode + ': expected 1 change');
      });

      // 8. graph batch
      await runPair('batch', async () => {
        const seed = await E.seedCreateElement();
        const st = JSON.parse(JSON.stringify(seed.state));
        addSeedList(st);
        const sf = path.join(dir, 'prep-batch.json');
        fs.writeFileSync(sf, JSON.stringify(st));
        const fake = CG.fakeGraph(sf);
        graph.read = fake.read;
        graph.writeTransaction = fake.writeTransaction;
        installedFw.invalidate();
        await installedFw.ensure((q, p) => fake.read(q, p));
        const r = await callOperation(findOperation('graph', 'create-element'), { concept: seed.keys.relationshipType, name: 'cites', fields: { alias: 'CITES' } }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        assert.strictEqual(r.status, 200, 'prep CITES failed: ' + JSON.stringify(r.body));
        const after = JSON.parse(fs.readFileSync(sf, 'utf8'));
        return { state: after, ctx: seed.keys };
      }, (k) => ({
        opName: 'batch',
        inputs: {
          steps: [
            { op: 'create-element', as: 'a', inputs: { concept: k.beagle, name: 'Batch Pup', fields: { description: 'batched' } } },
            { op: 'add-relationship', inputs: { from: { ref: 'a' }, to: k.rover, type: 'CITES' } },
          ],
        },
      }),
      (s, k, mode, _data, before) => {
        const hits = s.nodes.filter((n) => n.props.name === 'Batch Pup');
        assert.strictEqual(hits.length, 1, 'batch ' + mode + ': expected 1 Batch Pup, got ' + hits.length);
        assert.strictEqual(changesOf(s, 'create-element').length - changesOf(before, 'create-element').length, 1, 'batch ' + mode + ': expected 1 new element change');
        assert.strictEqual(changesOf(s, 'add-relationship').length - changesOf(before, 'add-relationship').length, 1, 'batch ' + mode + ': expected 1 new rel change');
      });

      console.log('REPEAT_OK');
    })().catch((e) => { console.error(e.stack || e); process.exit(1); });
  `;

  try {
    const run = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120000 });
    assert.strictEqual(run.status, 0, `repeat safety child failed:\n${run.stdout}\n${run.stderr}`);
    assert.ok(run.stdout.includes('REPEAT_OK'), run.stdout + '\n' + run.stderr);
  } finally {
    if (prevLmdb === undefined) delete process.env.TAPESTRY_LMDB_PATH;
    else process.env.TAPESTRY_LMDB_PATH = prevLmdb;
    if (prevLegacy === undefined) delete process.env.TAPESTRY_LMDB_LEGACY_PATH;
    else process.env.TAPESTRY_LMDB_LEGACY_PATH = prevLegacy;
  }
});

async function withCypherStandIn(initialState, opts, fn) {
  const standIn = await startCypherBoltStandIn(initialState, opts);
  const { dir, conf } = makeConf(standIn.uri);
  const prevConf = process.env.BRAINSTORM_CONF_PATH;
  const prevLmdb = process.env.TAPESTRY_LMDB_PATH;
  const prevLegacy = process.env.TAPESTRY_LMDB_LEGACY_PATH;
  const prevSettings = process.env.TAPESTRY_SETTINGS_PATH;
  const env = scratchLmdbEnv(`cypher-si-${Math.random().toString(36).slice(2, 8)}`);
  const settingsPath = path.join(dir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));
  process.env.TAPESTRY_LMDB_PATH = env.TAPESTRY_LMDB_PATH;
  process.env.TAPESTRY_LMDB_LEGACY_PATH = env.TAPESTRY_LMDB_LEGACY_PATH;
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  const { driverMod, graph } = loadFreshGraph(conf);
  const origRead = graph.read;
  const origRetry = graph._retryConfig;
  const keysMod = require(path.join(ROOT, 'src/utils/assistantKeys.js'));
  const origPubkey = keysMod.getOwnerAssistantPubkey;
  const installedFw = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
  keysMod.getOwnerAssistantPubkey = () => TA;
  graph.read = async (cypher, params) => standIn.read(cypher, params);
  if (Object.prototype.hasOwnProperty.call(graph, '_retryConfig')) {
    graph._retryConfig = { maxRetryTimeMs: 2000, initialRetryDelayMs: 5, multiplier: 1.5, jitterFactor: 0 };
  }
  installedFw.invalidate();
  await installedFw.ensure((q, p) => graph.read(q, p));
  try {
    return await fn({ standIn, graph, driverMod });
  } finally {
    graph.read = origRead;
    if (Object.prototype.hasOwnProperty.call(graph, '_retryConfig')) graph._retryConfig = origRetry;
    keysMod.getOwnerAssistantPubkey = origPubkey;
    installedFw.invalidate();
    await driverMod.closeDriver().catch(() => {});
    await standIn.close();
    if (prevConf === undefined) delete process.env.BRAINSTORM_CONF_PATH;
    else process.env.BRAINSTORM_CONF_PATH = prevConf;
    if (prevLmdb === undefined) delete process.env.TAPESTRY_LMDB_PATH;
    else process.env.TAPESTRY_LMDB_PATH = prevLmdb;
    if (prevLegacy === undefined) delete process.env.TAPESTRY_LMDB_LEGACY_PATH;
    else process.env.TAPESTRY_LMDB_LEGACY_PATH = prevLegacy;
    if (prevSettings === undefined) delete process.env.TAPESTRY_SETTINGS_PATH;
    else process.env.TAPESTRY_SETTINGS_PATH = prevSettings;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const changesCount = (s, opName) => s.nodes.filter((n) => n.labels.includes('GraphChange') && n.props.operation === `graph ${opName}`).length;

// ── Lost commit reply: no automatic retry after entering COMMIT ──

test('lost commit reply: create-element saved before drop answers outcome-unknown with one attempt and one change', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'save-then-close-at-commit' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'create-element');
    const res = await callOperation(op, { concept: seed.keys.beagle, name: 'Saved Then Dropped', fields: { description: 'once' } }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(standIn.txCount, 1, `expected work to run once, got ${standIn.txCount} transactions`);
    assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.code, 'outcome-unknown');
    assert.strictEqual(res.body.change, undefined);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Saved Then Dropped').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });
});

test('lost commit reply: add-relationship saved before drop answers outcome-unknown with one attempt and one change', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = S.seedGraph();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'add-relationship');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'save-then-close-at-commit' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'add-relationship');
    const res = await callOperation(op, { from: seed.keys.A, to: seed.keys.B, type: 'CITES' }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(standIn.txCount, 1, `expected work to run once, got ${standIn.txCount} transactions`);
    assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.code, 'outcome-unknown');
    const after = standIn.getState();
    const a = after.nodes.find((n) => n.props.tapestryKey === seed.keys.A);
    const b = after.nodes.find((n) => n.props.tapestryKey === seed.keys.B);
    assert.strictEqual(after.rels.filter((r) => r.type === 'CITES' && r.from === a.eid && r.to === b.eid).length, 1);
    assert.strictEqual(changesCount(after, 'add-relationship') - beforeChanges, 1);
  });
});

test('lost commit reply: create-concept saved before drop answers outcome-unknown with one attempt, property nodes, and one change', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = await C.seedConcepts();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-concept');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'save-then-close-at-commit' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'create-concept');
    const res = await callOperation(op, { name: 'tea shop', plural: 'tea shops', description: 'Serves tea.' }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(standIn.txCount, 1, `expected work to run once, got ${standIn.txCount} transactions`);
    assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.code, 'outcome-unknown');
    const after = standIn.getState();
    const headers = after.nodes.filter((n) => n.labels.includes('ConceptHeader') && typeof n.props.uuid === 'string' && n.props.uuid.endsWith(':tea-shop'));
    assert.strictEqual(headers.length, 1);
    assert.strictEqual(changesCount(after, 'create-concept') - beforeChanges, 1);
    const ch = after.nodes.find((n) => n.labels.includes('GraphChange') && n.props.operation === 'graph create-concept');
    const entries = JSON.parse(ch.props.changes);
    assert.ok(entries.some((e) => e.change === 'concept-created'));
    assert.ok(entries.some((e) => e.change === 'property-added'));
  });
});

test('certain failures still retry: close-before-commit ends created with one change', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'close-before-commit' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'create-element');
    const res = await callOperation(op, { concept: seed.keys.beagle, name: 'Retry Before Commit', fields: { description: 'retried' } }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(res.status, 200, `expected 200 created, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.data.outcome, 'created');
    assert.strictEqual(standIn.txCount, 2);
    assert.strictEqual(standIn.committedCount, 1);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Retry Before Commit').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });
});

test('certain failures still retry: deadlock-on-run ends created with one change', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'deadlock-on-run' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'create-element');
    const res = await callOperation(op, { concept: seed.keys.beagle, name: 'Retry Deadlock Run', fields: { description: 'retried' } }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(res.status, 200, `expected 200 created, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.data.outcome, 'created');
    assert.strictEqual(standIn.txCount, 2);
    assert.strictEqual(standIn.committedCount, 1);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Retry Deadlock Run').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });
});

test('certain failures still retry: deadlock-on-commit ends created with one change', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'deadlock-on-commit' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'create-element');
    const res = await callOperation(op, { concept: seed.keys.beagle, name: 'Retry Deadlock Commit', fields: { description: 'retried' } }, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(res.status, 200, `expected 200 created, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.data.outcome, 'created');
    assert.strictEqual(standIn.txCount, 2);
    assert.strictEqual(standIn.committedCount, 1);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Retry Deadlock Commit').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });
});

test('drop at commit before save answers outcome-unknown; caller second try creates it once', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const { callOperation, findOperation } = require('../../src/operations');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');
  await withCypherStandIn(state, {
    planTransaction: (i) => (i === 0 ? 'close-at-commit' : 'confirm'),
  }, async ({ standIn }) => {
    const op = findOperation('graph', 'create-element');
    const inputs = { concept: seed.keys.beagle, name: 'Dropped Before Save', fields: { description: 'once' } };
    const r1 = await callOperation(op, inputs, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(r1.status, 500, `call 1 must be 500 outcome-unknown, got ${r1.status} ${JSON.stringify(r1.body)}`);
    assert.strictEqual(r1.body.code, 'outcome-unknown');
    assert.strictEqual(standIn.txCount, 1);
    assert.strictEqual(standIn.committedCount, 0);
    assert.strictEqual(standIn.getState().nodes.filter((n) => n.props.name === 'Dropped Before Save').length, 0);

    const r2 = await callOperation(op, inputs, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
    assert.strictEqual(r2.status, 200, `call 2 must be 200 created, got ${r2.status} ${JSON.stringify(r2.body)}`);
    assert.strictEqual(r2.body.data.outcome, 'created');
    assert.strictEqual(standIn.txCount, 2);
    assert.strictEqual(standIn.committedCount, 1);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Dropped Before Save').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });
});

// ── Errors answered by the database at COMMIT: only listed rollback codes count as "not saved" ──

const countBolt = (standIn, sig) => standIn.log.filter((m) => m.sig === sig).length;

/**
 * Like withCypherStandIn, but also refreshes src/operations/write, index and http so write.js
 * uses the exact graph module whose _retryConfig and read the test configures.
 */
async function withCommitErrorStandIn(initialState, opts, fn) {
  const prevConf = process.env.BRAINSTORM_CONF_PATH;
  const prevLmdb = process.env.TAPESTRY_LMDB_PATH;
  const prevLegacy = process.env.TAPESTRY_LMDB_LEGACY_PATH;
  const prevSettings = process.env.TAPESTRY_SETTINGS_PATH;
  let standIn = null;
  let dir = null;
  let driverMod = null;
  let graph = null;
  let origRead;
  let origRetry;
  let mutatedGraph = false;
  let keysMod = null;
  let origPubkey;
  let mutatedKeys = false;
  let installedFw = null;
  try {
    standIn = await startCypherBoltStandIn(initialState, opts);
    const made = makeConf(standIn.uri);
    dir = made.dir;
    const conf = made.conf;
    const env = scratchLmdbEnv(`ce-si-${Math.random().toString(36).slice(2, 8)}`);
    const settingsPath = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));
    process.env.BRAINSTORM_CONF_PATH = conf;
    process.env.TAPESTRY_LMDB_PATH = env.TAPESTRY_LMDB_PATH;
    process.env.TAPESTRY_LMDB_LEGACY_PATH = env.TAPESTRY_LMDB_LEGACY_PATH;
    process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
    for (const rel of [
      'src/lib/neo4j-driver', 'src/operations/graph', 'src/operations/write',
      'src/operations/index', 'src/operations/http', 'src/utils/config', 'src/lib/instance-paths',
    ]) {
      clearModule(rel);
    }
    driverMod = require('../../src/lib/neo4j-driver');
    graph = require('../../src/operations/graph');
    const ops = require('../../src/operations');
    const opsHttp = require('../../src/operations/http');
    origRead = graph.read;
    origRetry = graph._retryConfig;
    keysMod = require(path.join(ROOT, 'src/utils/assistantKeys.js'));
    origPubkey = keysMod.getOwnerAssistantPubkey;
    installedFw = require(path.join(ROOT, 'src/lib/installedFirmware.js'));
    keysMod.getOwnerAssistantPubkey = () => TA;
    mutatedKeys = true;
    graph.read = async (cypher, params) => standIn.read(cypher, params);
    graph._retryConfig = { maxRetryTimeMs: 120, initialRetryDelayMs: 10, multiplier: 1.5, jitterFactor: 0 };
    mutatedGraph = true;
    installedFw.invalidate();
    await installedFw.ensure((q, p) => graph.read(q, p));
    return await fn({ standIn, graph, driverMod, ops, opsHttp });
  } finally {
    if (mutatedGraph && graph) {
      graph.read = origRead;
      graph._retryConfig = origRetry;
    }
    if (mutatedKeys && keysMod) keysMod.getOwnerAssistantPubkey = origPubkey;
    if (installedFw) installedFw.invalidate();
    if (driverMod) await driverMod.closeDriver().catch(() => {});
    if (standIn) await standIn.close().catch(() => {});
    if (prevConf === undefined) delete process.env.BRAINSTORM_CONF_PATH;
    else process.env.BRAINSTORM_CONF_PATH = prevConf;
    if (prevLmdb === undefined) delete process.env.TAPESTRY_LMDB_PATH;
    else process.env.TAPESTRY_LMDB_PATH = prevLmdb;
    if (prevLegacy === undefined) delete process.env.TAPESTRY_LMDB_LEGACY_PATH;
    else process.env.TAPESTRY_LMDB_LEGACY_PATH = prevLegacy;
    if (prevSettings === undefined) delete process.env.TAPESTRY_SETTINGS_PATH;
    else process.env.TAPESTRY_SETTINGS_PATH = prevSettings;
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('COMMIT_ROLLED_BACK_CODES is exported, frozen, and holds only the two sourced rollback codes', () => {
  const graph = require('../../src/operations/graph');
  assert.ok(Array.isArray(graph.COMMIT_ROLLED_BACK_CODES), 'COMMIT_ROLLED_BACK_CODES must be exported as an array');
  assert.ok(Object.isFrozen(graph.COMMIT_ROLLED_BACK_CODES), 'COMMIT_ROLLED_BACK_CODES must be frozen');
  assert.deepStrictEqual(graph.COMMIT_ROLLED_BACK_CODES, [
    'Neo.TransientError.Transaction.DeadlockDetected',
    'Neo.ClientError.Schema.ConstraintValidationFailed',
  ]);
});

test('commit error: kept commit answered DatabaseUnavailable with later connections refused answers outcome-unknown once', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');

  await withCommitErrorStandIn(state, {
    planTransaction: () => ({
      mode: 'save-then-fail-on-commit',
      errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
      errorMessage: 'Database is shutting down',
      refuseLaterConnections: true,
    }),
  }, async ({ standIn, graph, ops }) => {
    const op = ops.findOperation('graph', 'create-element');
    const res = await ops.callOperation(
      op,
      { concept: seed.keys.beagle, name: 'Saved Shutdown Refused', fields: { description: 'once' } },
      { via: 'http', caller: { role: 'owner', pubkey: null } },
      { source: 'body' },
    );
    assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.error, graph.OUTCOME_UNKNOWN_MESSAGE);
    assert.strictEqual(standIn.txCount, 1, `expected 1 transaction begun, got ${standIn.txCount}`);
    assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1, `expected 1 BEGIN, got ${countBolt(standIn, REQ.BEGIN)}`);
    assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1, `expected 1 COMMIT, got ${countBolt(standIn, REQ.COMMIT)}`);
    assert.strictEqual(standIn.committedCount, 1);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Saved Shutdown Refused').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });

  // Also verify direct writeTransaction attaches the DatabaseUnavailable error as cause.
  await withStandIn({
    planTransaction: () => ({
      mode: 'save-then-fail-on-commit',
      errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
      errorMessage: 'Database is shutting down',
      refuseLaterConnections: true,
    }),
    onRun: ONE_ROW,
  }, async ({ standIn, graph }) => {
    graph._retryConfig = { maxRetryTimeMs: 120, initialRetryDelayMs: 10, multiplier: 1.5, jitterFactor: 0 };
    const caught = await rejection(graph.writeTransaction(CREATE_ITEM));
    assert.ok(graph.isCommitOutcomeUnknown(caught), `expected CommitOutcomeUnknown, got ${caught && caught.code}: ${caught && caught.message}`);
    assert.strictEqual(caught.cause && caught.cause.code, 'Neo.TransientError.General.DatabaseUnavailable');
    assert.strictEqual(standIn.txCount, 1);
    assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
    assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
  });
});

test('commit error: kept commit answered DatabaseUnavailable with database back at once answers outcome-unknown with one transaction', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');

  await withCommitErrorStandIn(state, {
    planTransaction: (i) => (i === 0
      ? {
          mode: 'save-then-fail-on-commit',
          errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
          errorMessage: 'Database is shutting down',
        }
      : 'confirm'),
  }, async ({ standIn, ops }) => {
    const op = ops.findOperation('graph', 'create-element');
    const res = await ops.callOperation(
      op,
      { concept: seed.keys.beagle, name: 'Saved Back Immediately', fields: { description: 'once' } },
      { via: 'http', caller: { role: 'owner', pubkey: null } },
      { source: 'body' },
    );
    assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(res.body)}`);
    assert.strictEqual(standIn.txCount, 1, `expected 1 transaction begun, got ${standIn.txCount}`);
    assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
    assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
    assert.strictEqual(standIn.committedCount, 1);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Saved Back Immediately').length, 1);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
  });
});

test('commit error: unkept commit answered DatabaseUnavailable answers outcome-unknown with one transaction', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');

  await withCommitErrorStandIn(state, {
    planTransaction: (i) => (i === 0
      ? {
          mode: 'fail-on-commit',
          errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
          errorMessage: 'Database is shutting down',
        }
      : 'confirm'),
  }, async ({ standIn, ops }) => {
    const op = ops.findOperation('graph', 'create-element');
    const res = await ops.callOperation(
      op,
      { concept: seed.keys.beagle, name: 'Unkept Shutdown', fields: { description: 'none' } },
      { via: 'http', caller: { role: 'owner', pubkey: null } },
      { source: 'body' },
    );
    assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
    assert.strictEqual(res.body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(res.body)}`);
    assert.strictEqual(standIn.txCount, 1, `expected 1 transaction begun, got ${standIn.txCount}`);
    assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
    assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
    assert.strictEqual(standIn.committedCount, 0);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Unkept Shutdown').length, 0);
    assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 0);
  });
});

test('commit error: unlisted non-retriable Neo. code at COMMIT answers outcome-unknown both kept and not kept', async () => {
  const neo4j = require('neo4j-driver');
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const unlistedCode = 'Neo.DatabaseError.Transaction.TransactionCommitFailed';

  for (const [label, mode, expectedCommitted] of [
    ['kept', 'save-then-fail-on-commit', 1],
    ['not kept', 'fail-on-commit', 0],
  ]) {
    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    const beforeChanges = changesCount(state, 'create-element');

    await withCommitErrorStandIn(state, {
      planTransaction: (i) => (i === 0 ? { mode, errorCode: unlistedCode, errorMessage: 'Unable to commit' } : 'confirm'),
    }, async ({ standIn, ops }) => {
      const op = ops.findOperation('graph', 'create-element');
      const name = `Unlisted NonRetriable ${label}`;
      const res = await ops.callOperation(
        op,
        { concept: seed.keys.beagle, name, fields: { description: label } },
        { via: 'http', caller: { role: 'owner', pubkey: null } },
        { source: 'body' },
      );
      assert.strictEqual(res.status, 500, `[${label}] expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
      assert.strictEqual(res.body.code, 'outcome-unknown', `[${label}] expected outcome-unknown, got ${JSON.stringify(res.body)}`);
      assert.strictEqual(standIn.txCount, 1, `[${label}] expected 1 transaction begun, got ${standIn.txCount}`);
      assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
      assert.strictEqual(standIn.committedCount, expectedCommitted);
      const after = standIn.getState();
      assert.strictEqual(after.nodes.filter((n) => n.props.name === name).length, expectedCommitted);
      assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, expectedCommitted);
    });

    await withStandIn({
      planTransaction: () => ({ mode, errorCode: unlistedCode, errorMessage: 'Unable to commit' }),
      onRun: ONE_ROW,
    }, async ({ standIn, graph }) => {
      const caught = await rejection(graph.writeTransaction(CREATE_ITEM));
      assert.ok(graph.isCommitOutcomeUnknown(caught), `[${label}] expected CommitOutcomeUnknown, got ${caught && caught.code}`);
      assert.strictEqual(caught.cause && caught.cause.code, unlistedCode);
      assert.strictEqual(neo4j.Neo4jError.isRetriable(caught.cause), false, `${unlistedCode} must be non-retriable`);
      assert.strictEqual(standIn.txCount, 1);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
    });
  }
});

test('commit error: deadlock at COMMIT is retried and saved, and constraint violation at COMMIT still answers failed', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');

  // Deadlock at COMMIT: retried and saved on attempt 2.
  {
    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    const beforeChanges = changesCount(state, 'create-element');

    await withCommitErrorStandIn(state, {
      planTransaction: (i) => (i === 0 ? 'deadlock-on-commit' : 'confirm'),
    }, async ({ standIn, ops }) => {
      const op = ops.findOperation('graph', 'create-element');
      const res = await ops.callOperation(
        op,
        { concept: seed.keys.beagle, name: 'Deadlock Retried', fields: { description: 'saved' } },
        { via: 'http', caller: { role: 'owner', pubkey: null } },
        { source: 'body' },
      );
      assert.strictEqual(res.status, 200, `expected 200 created after deadlock retry, got ${res.status} ${JSON.stringify(res.body)}`);
      assert.strictEqual(res.body.data.outcome, 'created');
      assert.strictEqual(standIn.txCount, 2);
      assert.strictEqual(countBolt(standIn, REQ.BEGIN), 2);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 2);
      assert.strictEqual(standIn.committedCount, 1);
      const after = standIn.getState();
      assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Deadlock Retried').length, 1);
      assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
    });
  }

  // Constraint violation at COMMIT: answers failed with one attempt and nothing saved.
  {
    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    const beforeChanges = changesCount(state, 'create-element');

    await withCommitErrorStandIn(state, {
      planTransaction: (i) => (i === 0 ? 'refuse-on-commit' : 'confirm'),
    }, async ({ standIn, ops }) => {
      const op = ops.findOperation('graph', 'create-element');
      const res = await ops.callOperation(
        op,
        { concept: seed.keys.beagle, name: 'Constraint Broken', fields: { description: 'none' } },
        { via: 'http', caller: { role: 'owner', pubkey: null } },
        { source: 'body' },
      );
      assert.strictEqual(res.status, 500, `expected 500 failed, got ${res.status} ${JSON.stringify(res.body)}`);
      assert.strictEqual(res.body.code, 'failed', `expected failed, got ${JSON.stringify(res.body)}`);
      assert.strictEqual(standIn.txCount, 1);
      assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
      assert.strictEqual(standIn.committedCount, 0);
      const after = standIn.getState();
      assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Constraint Broken').length, 0);
      assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 0);
    });
  }
});

test('commit error: operations HTTP route answers 500 outcome-unknown for kept commit answered DatabaseUnavailable', async () => {
  const express = require('express');
  const http = require('http');
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const seed = await E.seedCreateElement();
  const state = JSON.parse(JSON.stringify(seed.state));
  addSeedList(state);
  const beforeChanges = changesCount(state, 'create-element');

  await withCommitErrorStandIn(state, {
    planTransaction: () => ({
      mode: 'save-then-fail-on-commit',
      errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
      errorMessage: 'Database is shutting down',
      refuseLaterConnections: true,
    }),
  }, async ({ standIn, graph, opsHttp }) => {
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.localTrusted = true; next(); });
    opsHttp.registerOperationRoutes(app);
    const srv = http.createServer(app);
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    try {
      const url = `http://127.0.0.1:${srv.address().port}/api/tapestry/graph/create-element`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ concept: seed.keys.beagle, name: 'Route Shutdown Saved', fields: { description: 'once' } }),
      });
      const body = await resp.json();
      assert.strictEqual(resp.status, 500, `expected HTTP 500, got ${resp.status} ${JSON.stringify(body)}`);
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(body)}`);
      assert.strictEqual(body.error, graph.OUTCOME_UNKNOWN_MESSAGE);
      assert.strictEqual(standIn.txCount, 1);
      assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
      assert.strictEqual(standIn.committedCount, 1);
      const after = standIn.getState();
      assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Route Shutdown Saved').length, 1);
      assert.strictEqual(changesCount(after, 'create-element') - beforeChanges, 1);
    } finally {
      await new Promise((resolve) => srv.close(resolve));
    }
  });
});

test('commit error: no retry is ever made after a COMMIT in doubt, including after an earlier pre-COMMIT retry', async () => {
  const { addSeedList } = require('../helpers/firmwareListSeed');
  const unlistedCodes = [
    'Neo.TransientError.General.DatabaseUnavailable',
    'Neo.TransientError.Transaction.LeaderSwitch',
    'Neo.DatabaseError.Transaction.TransactionCommitFailed',
    'Neo.ClientError.Statement.EntityNotFound',
  ];

  for (const code of unlistedCodes) {
    await withStandIn({
      planTransaction: (i) => (i === 0 ? { mode: 'save-then-fail-on-commit', errorCode: code, errorMessage: `commit error ${code}` } : 'confirm'),
      onRun: ONE_ROW,
    }, async ({ standIn, graph }) => {
      graph._retryConfig = { maxRetryTimeMs: 200, initialRetryDelayMs: 5, multiplier: 1.5, jitterFactor: 0 };
      let workCalls = 0;
      const caught = await rejection(graph.writeTransaction((tx) => { workCalls += 1; return CREATE_ITEM(tx); }));
      assert.ok(graph.isCommitOutcomeUnknown(caught), `[${code}] expected CommitOutcomeUnknown, got ${caught && caught.code}`);
      assert.strictEqual(workCalls, 1, `[${code}] work must run once`);
      assert.strictEqual(standIn.txCount, 1, `[${code}] expected 1 transaction begun, got ${standIn.txCount}`);
      assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1, `[${code}] expected 1 BEGIN`);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1, `[${code}] expected 1 COMMIT`);
    });
  }

  // write.js retries Neo.ClientError.Statement.EntityNotFound before COMMIT, but must never retry when it happens at COMMIT.
  {
    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    await withCommitErrorStandIn(state, {
      planTransaction: (i) => (i === 0
        ? { mode: 'save-then-fail-on-commit', errorCode: 'Neo.ClientError.Statement.EntityNotFound', errorMessage: 'entity vanished at commit' }
        : 'confirm'),
    }, async ({ standIn, ops }) => {
      const op = ops.findOperation('graph', 'create-element');
      const res = await ops.callOperation(
        op,
        { concept: seed.keys.beagle, name: 'No Vanished Retry At Commit', fields: { description: 'once' } },
        { via: 'http', caller: { role: 'owner', pubkey: null } },
        { source: 'body' },
      );
      assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
      assert.strictEqual(res.body.code, 'outcome-unknown');
      assert.strictEqual(standIn.txCount, 1);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
    });
  }

  // A pre-COMMIT deadlock retries once, then a COMMIT in doubt on attempt 2 stops immediately with no attempt 3.
  {
    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    await withCommitErrorStandIn(state, {
      planTransaction: (i) => {
        if (i === 0) return 'deadlock-on-run';
        if (i === 1) {
          return {
            mode: 'save-then-fail-on-commit',
            errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
            errorMessage: 'Database is shutting down',
          };
        }
        return 'confirm';
      },
    }, async ({ standIn, ops }) => {
      const op = ops.findOperation('graph', 'create-element');
      const res = await ops.callOperation(
        op,
        { concept: seed.keys.beagle, name: 'Retry Before Then Doubt At Commit', fields: { description: 'once' } },
        { via: 'http', caller: { role: 'owner', pubkey: null } },
        { source: 'body' },
      );
      assert.strictEqual(res.status, 500, `expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
      assert.strictEqual(res.body.code, 'outcome-unknown');
      assert.strictEqual(standIn.txCount, 2, `expected 2 transactions begun (1 pre-COMMIT retry, 0 after COMMIT in doubt), got ${standIn.txCount}`);
      assert.strictEqual(countBolt(standIn, REQ.BEGIN), 2);
      assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
      assert.strictEqual(standIn.committedCount, 1);
    });
  }
});

test('commit error: kept and unkept DatabaseUnavailable at COMMIT answer outcome-unknown with check wire in report and enforce', async () => {
  const CW = require('../../src/operations/checkwire');
  const prevCheckWire = process.env.CHECK_WIRE;
  const origWarn = console.warn;
  const origLog = console.log;

  try {
    for (const cwMode of ['report', 'enforce']) {
      for (const [label, plan, expectedCommitted] of [
        ['kept + refused', {
          mode: 'save-then-fail-on-commit',
          errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
          errorMessage: 'Database is shutting down',
          refuseLaterConnections: true,
        }, 1],
        ['not kept', {
          mode: 'fail-on-commit',
          errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
          errorMessage: 'Database is shutting down',
        }, 0],
      ]) {
        const state = JSON.parse(JSON.stringify(SF.seededState()));
        const beforeChanges = changesCount(state, 'create-concept');
        const warnings = [];
        process.env.CHECK_WIRE = cwMode;
        console.warn = (...a) => warnings.push(a.join(' '));
        console.log = () => {};
        try {
          assert.strictEqual(CW.mode(), cwMode, `CHECK_WIRE must resolve to ${cwMode}`);
          await withCommitErrorStandIn(state, {
            planTransaction: (i) => (i === 0 ? plan : 'confirm'),
          }, async ({ standIn, ops }) => {
            const op = ops.findOperation('graph', 'create-concept');
            const conceptName = `cw ${cwMode} ${expectedCommitted ? 'kept' : 'unkept'}`;
            const res = await ops.callOperation(
              op,
              { name: conceptName, plural: `${conceptName}s`, description: 'Check wire commit error test.' },
              { via: 'http', caller: { role: 'owner', pubkey: null } },
              { source: 'body' },
            );
            assert.strictEqual(res.status, 500, `[${cwMode}/${label}] expected 500 outcome-unknown, got ${res.status} ${JSON.stringify(res.body)}`);
            assert.strictEqual(res.body.code, 'outcome-unknown', `[${cwMode}/${label}] expected outcome-unknown, got ${JSON.stringify(res.body)}`);
            assert.strictEqual(standIn.txCount, 1, `[${cwMode}/${label}] expected 1 transaction begun, got ${standIn.txCount}`);
            assert.strictEqual(countBolt(standIn, REQ.BEGIN), 1);
            assert.strictEqual(countBolt(standIn, REQ.COMMIT), 1);
            assert.strictEqual(standIn.committedCount, expectedCommitted);
            assert.strictEqual(
              warnings.some((w) => w.includes('the write is not checked')),
              false,
              `[${cwMode}/${label}] check wire must bind and run, got warnings: ${JSON.stringify(warnings)}`,
            );
            const after = standIn.getState();
            assert.strictEqual(changesCount(after, 'create-concept') - beforeChanges, expectedCommitted);
          });
        } finally {
          console.warn = origWarn;
          console.log = origLog;
        }
      }
    }
  } finally {
    if (prevCheckWire === undefined) delete process.env.CHECK_WIRE;
    else process.env.CHECK_WIRE = prevCheckWire;
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  try {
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
  } finally {
    fs.rmSync(SCRATCH_ROOT, { recursive: true, force: true });
  }
  console.log(`\nwrite-commit-confirmation: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
