'use strict';
/**
 * Standalone MCP HTTP commit confirmation suite.
 * Kept separate from test/mcp-server-http.test.js to avoid lengthening that CI shard.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const assert = require('assert');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

function tmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('isDeclaredRefusal never treats HTTP 500 outcome-unknown as a declared refusal', async () => {
  const mapping = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/mapping.js')).href);
  const forgedOp = {
    group: 'graph',
    name: 'create-element',
    kind: 'write',
    refusals: [
      { code: 'outcome-unknown', status: 500, when: 'forged' },
      { code: 'failed', status: 500, when: 'forged' },
      { code: 'bad-name', status: 400, when: 'legitimate' },
    ],
  };
  assert.strictEqual(mapping.isDeclaredRefusal(forgedOp, 500, { success: false, code: 'outcome-unknown', error: 'unknown' }), false);
  assert.strictEqual(mapping.isDeclaredRefusal(forgedOp, 500, { success: false, code: 'failed', error: 'failed' }), false);
  assert.strictEqual(mapping.isDeclaredRefusal(forgedOp, 400, { success: false, code: 'bad-name', error: 'bad' }), true);
});

test('the owner page and the writes list say of outcome-unknown that nobody knows whether it was saved', async () => {
  const words = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/oauth/plain-words.js')).href);
  assert.strictEqual(words.ERROR_CODE_LABELS['outcome-unknown'], 'could not be confirmed');
});

test('MCP factory maps brain HTTP 500 outcome-unknown to outcome-unknown tool error and unknown write audit entry', async () => {
  const serverMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/server.js')).href);
  const auditMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/oauth/write-audit.js')).href);
  const phasesMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/phases.js')).href);
  const { Client, InMemoryTransport } = require(require.resolve('@modelcontextprotocol/client', { paths: [path.join(ROOT, 'clients/mcp')] }));

  const dir = tmp('mcp-cc-');
  const auditFile = path.join(dir, 'mcp.writes.jsonl');
  const auditLog = new auditMod.FileWriteAuditLog(auditFile);

  const ops = [{
    group: 'graph',
    name: 'create-element',
    kind: 'write',
    access: 'owner-and-admins',
    method: 'POST',
    route: '/api/tapestry/graph/create-element',
    command: 'tapestry graph create-element',
    summary: 'Create an element',
    description: '',
    inputs: {
      concept: { schema: { type: 'string' }, required: true },
      name: { schema: { type: 'string' }, required: true },
    },
    result: { schema: { type: 'object', properties: { outcome: { type: 'string' }, change: { type: 'object', nullable: true } } } },
    refusals: [],
  }];

  const brainSrv = http.createServer((req, res) => {
    if (req.url === '/api/tapestry/operations') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: { caller: { role: 'admin', pubkey: 'a'.repeat(64) }, operations: ops, problems: [] } }));
      return;
    }
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: false,
      code: 'outcome-unknown',
      error: 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.',
    }));
  });
  await new Promise((r) => brainSrv.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${brainSrv.address().port}`;

  const client = {
    origin,
    identity: { pubkey: 'b'.repeat(64) },
    fetchOperations: async () => ({ operations: ops }),
    callOperation: async () => ({
      status: 500,
      json: {
        success: false,
        code: 'outcome-unknown',
        error: 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.',
      },
    }),
  };

  const factory = serverMod.createTapestryMcpFactory({
    client,
    config: {
      policy: {
        writes: 'phase-1',
        allowedWrites: phasesMod.httpAllowedWritesForPhase('phase-1'),
        disallowedInputs: phasesMod.httpDisallowedInputsForPhase('phase-1'),
        defaults: { enabled: false },
      },
    },
    requireAuth: true,
    writeAudit: auditLog,
    firmwareGuard: { checkWrite: async () => ({ allow: true }), checkNoFirmwareInstall: async () => ({ allow: true }) },
    verifyWriteCallerRole: async () => ({ ok: true, role: 'admin', pubkey: 'a'.repeat(64) }),
    getAuth: () => ({
      scopes: ['mcp:write:phase-1'],
      clientId: 'client-test',
      extra: {
        grantId: 'grant_test_cc',
        writes: 'phase-1',
        clientName: 'Test Client',
        pubkey: 'c'.repeat(64),
      },
    }),
    onError: () => {},
  });

  const server = await factory();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const mcpClient = new Client({ name: 'test-client', version: '1.0.0' });
  try {
    await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);
    const res = await mcpClient.callTool({
      name: 'graph_create_element',
      arguments: { concept: '11111111-1111-4111-8111-111111111111', name: 'Uncertain Item' },
    });
    assert.strictEqual(res.isError, true, `expected isError true, got ${JSON.stringify(res)}`);
    const body = JSON.parse(res.content[0].text);
    assert.strictEqual(body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(body)}`);
    assert.ok(body.error.includes('graph history'), `expected graph history advice, got ${body.error}`);
    assert.ok(!/nothing changed/i.test(body.error), `must not say nothing changed: ${body.error}`);
    assert.ok(body.error.includes('The write commit could not be confirmed, so the change may or may not be saved.'), `expected the brain's own sentence, got ${body.error}`);
    assert.ok(!/no clear answer/i.test(body.error), `an answer did arrive, and says so itself: ${body.error}`);

    const entries = auditMod.readWriteAuditEntries(auditFile);
    const final = entries.find((e) => e.outcome === 'unknown');
    assert.ok(final, `expected unknown entry in write audit log, got ${JSON.stringify(entries)}`);
    assert.strictEqual(final.changeId, null, 'unknown entry must have null changeId');
    assert.strictEqual(final.status, 500);
    assert.strictEqual(final.errorCode, 'outcome-unknown');
    assert.strictEqual(final.ok, false);
  } finally {
    await mcpClient.close().catch(() => {});
    await server.close().catch(() => {});
    await new Promise((r) => brainSrv.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MCP factory end-to-end: saved commit with lost reply answers outcome-unknown with one transaction and unknown write audit entry', async () => {
  const { startCypherBoltStandIn } = require('./helpers/boltStandIn');
  const E = require('./helpers/createElementGraph');
  const { addSeedList } = require('./helpers/firmwareListSeed');
  const { TA } = require('./helpers/graphOpsSuite');
  const serverMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/server.js')).href);
  const auditMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/oauth/write-audit.js')).href);
  const phasesMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/phases.js')).href);
  const { Client, InMemoryTransport } = require(require.resolve('@modelcontextprotocol/client', { paths: [path.join(ROOT, 'clients/mcp')] }));

  const dir = tmp('mcp-cc-e2e-');
  const prevConf = process.env.BRAINSTORM_CONF_PATH;
  const prevLmdb = process.env.TAPESTRY_LMDB_PATH;
  const prevLegacy = process.env.TAPESTRY_LMDB_LEGACY_PATH;
  const prevSettings = process.env.TAPESTRY_SETTINGS_PATH;
  let standIn = null;
  let driverMod = null;
  let graph = null;
  let origRead;
  let origRetry;
  let hasRetry = false;
  let mutatedGraph = false;
  let keysMod = null;
  let origPubkey;
  let mutatedKeys = false;
  let installedFw = null;
  let server = null;
  let mcpClient = null;
  try {
    const auditFile = path.join(dir, 'mcp.writes.jsonl');
    const auditLog = new auditMod.FileWriteAuditLog(auditFile);
    const lmdbDir = path.join(dir, 'lmdb');
    const legacyDir = path.join(dir, 'lmdb-legacy');
    fs.mkdirSync(lmdbDir, { recursive: true });
    fs.mkdirSync(legacyDir, { recursive: true });
    const settingsPath = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));

    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    const beforeChanges = state.nodes.filter((n) => n.labels.includes('GraphChange') && n.props.operation === 'graph create-element').length;

    standIn = await startCypherBoltStandIn(state, {
      planTransaction: (i) => (i === 0 ? 'save-then-close-at-commit' : 'confirm'),
    });
    const conf = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(conf, `NEO4J_URI="${standIn.uri}"\nNEO4J_USER="neo4j"\nNEO4J_PASSWORD="test-password"\n`);

    process.env.BRAINSTORM_CONF_PATH = conf;
    process.env.TAPESTRY_LMDB_PATH = lmdbDir;
    process.env.TAPESTRY_LMDB_LEGACY_PATH = legacyDir;
    process.env.TAPESTRY_SETTINGS_PATH = settingsPath;

    for (const rel of ['src/lib/neo4j-driver', 'src/operations/graph', 'src/utils/config', 'src/lib/instance-paths']) {
      delete require.cache[require.resolve(path.join(ROOT, rel))];
    }
    driverMod = require(path.join(ROOT, 'src/lib/neo4j-driver'));
    graph = require(path.join(ROOT, 'src/operations/graph'));
    keysMod = require(path.join(ROOT, 'src/utils/assistantKeys'));
    installedFw = require(path.join(ROOT, 'src/lib/installedFirmware'));
    const { loadOperations, callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));

    origRead = graph.read;
    origPubkey = keysMod.getOwnerAssistantPubkey;
    hasRetry = Object.prototype.hasOwnProperty.call(graph, '_retryConfig');
    origRetry = graph._retryConfig;
    graph.read = async (cypher, params) => standIn.read(cypher, params);
    if (hasRetry) {
      graph._retryConfig = { maxRetryTimeMs: 2000, initialRetryDelayMs: 5, multiplier: 1.5, jitterFactor: 0 };
    }
    mutatedGraph = true;
    keysMod.getOwnerAssistantPubkey = () => TA;
    mutatedKeys = true;
    installedFw.invalidate();
    await installedFw.ensure((q, p) => graph.read(q, p));

    const { operations: ops } = loadOperations();
    const createElOp = findOperation('graph', 'create-element');
    const client = {
      origin: 'http://127.0.0.1:1',
      identity: { pubkey: 'b'.repeat(64) },
      fetchOperations: async () => ({ operations: ops }),
      callOperation: async (_op, args) => {
        const r = await callOperation(createElOp, args, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        return { status: r.status, json: r.body };
      },
    };

    const factory = serverMod.createTapestryMcpFactory({
      client,
      config: {
        policy: {
          writes: 'phase-1',
          allowedWrites: phasesMod.httpAllowedWritesForPhase('phase-1'),
          disallowedInputs: phasesMod.httpDisallowedInputsForPhase('phase-1'),
          defaults: { enabled: false },
        },
      },
      requireAuth: true,
      writeAudit: auditLog,
      firmwareGuard: { checkWrite: async () => ({ allow: true }), checkNoFirmwareInstall: async () => ({ allow: true }) },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin', pubkey: 'a'.repeat(64) }),
      getAuth: () => ({
        scopes: ['mcp:write:phase-1'],
        clientId: 'client-test',
        extra: {
          grantId: 'grant_test_cc_e2e',
          writes: 'phase-1',
          clientName: 'Test Client',
          pubkey: 'c'.repeat(64),
        },
      }),
      onError: () => {},
    });

    server = await factory();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    mcpClient = new Client({ name: 'test-client', version: '1.0.0' });
    await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);
    const res = await mcpClient.callTool({
      name: 'graph_create_element',
      arguments: { concept: seed.keys.beagle, name: 'Saved Reply Lost', fields: { description: 'once' } },
    });
    assert.strictEqual(standIn.txCount, 1, `expected one transaction, got ${standIn.txCount}`);
    assert.strictEqual(res.isError, true, `expected isError true, got ${JSON.stringify(res)}`);
    const body = JSON.parse(res.content[0].text);
    assert.strictEqual(body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(body)}`);
    const entries = auditMod.readWriteAuditEntries(auditFile);
    const final = entries.find((e) => e.outcome === 'unknown');
    assert.ok(final, `expected unknown entry in write audit log, got ${JSON.stringify(entries)}`);
    assert.strictEqual(final.changeId, null);
    assert.strictEqual(final.status, 500);
    assert.strictEqual(final.errorCode, 'outcome-unknown');
    assert.strictEqual(final.ok, false);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Saved Reply Lost').length, 1);
    const afterChanges = after.nodes.filter((n) => n.labels.includes('GraphChange') && n.props.operation === 'graph create-element').length;
    assert.strictEqual(afterChanges - beforeChanges, 1);
  } finally {
    if (mcpClient) await mcpClient.close().catch(() => {});
    if (server) await server.close().catch(() => {});
    if (mutatedGraph && graph) {
      graph.read = origRead;
      if (hasRetry) graph._retryConfig = origRetry;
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
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MCP factory end-to-end: kept commit answered DatabaseUnavailable with later connections refused answers outcome-unknown with one transaction', async () => {
  const { startCypherBoltStandIn, REQ } = require('./helpers/boltStandIn');
  const E = require('./helpers/createElementGraph');
  const { addSeedList } = require('./helpers/firmwareListSeed');
  const { TA } = require('./helpers/graphOpsSuite');
  const serverMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/server.js')).href);
  const auditMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/oauth/write-audit.js')).href);
  const phasesMod = await import(pathToFileURL(path.join(ROOT, 'clients/mcp/src/phases.js')).href);
  const { Client, InMemoryTransport } = require(require.resolve('@modelcontextprotocol/client', { paths: [path.join(ROOT, 'clients/mcp')] }));

  const dir = tmp('mcp-cc-dbu-');
  const prevConf = process.env.BRAINSTORM_CONF_PATH;
  const prevLmdb = process.env.TAPESTRY_LMDB_PATH;
  const prevLegacy = process.env.TAPESTRY_LMDB_LEGACY_PATH;
  const prevSettings = process.env.TAPESTRY_SETTINGS_PATH;
  let standIn = null;
  let driverMod = null;
  let graph = null;
  let origRead;
  let origRetry;
  let hasRetry = false;
  let mutatedGraph = false;
  let keysMod = null;
  let origPubkey;
  let mutatedKeys = false;
  let installedFw = null;
  let server = null;
  let mcpClient = null;
  try {
    const auditFile = path.join(dir, 'mcp.writes.jsonl');
    const auditLog = new auditMod.FileWriteAuditLog(auditFile);
    const lmdbDir = path.join(dir, 'lmdb');
    const legacyDir = path.join(dir, 'lmdb-legacy');
    fs.mkdirSync(lmdbDir, { recursive: true });
    fs.mkdirSync(legacyDir, { recursive: true });
    const settingsPath = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));

    const seed = await E.seedCreateElement();
    const state = JSON.parse(JSON.stringify(seed.state));
    addSeedList(state);
    const beforeChanges = state.nodes.filter((n) => n.labels.includes('GraphChange') && n.props.operation === 'graph create-element').length;

    standIn = await startCypherBoltStandIn(state, {
      planTransaction: () => ({
        mode: 'save-then-fail-on-commit',
        errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
        errorMessage: 'Database is shutting down',
        refuseLaterConnections: true,
      }),
    });
    const conf = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(conf, `NEO4J_URI="${standIn.uri}"\nNEO4J_USER="neo4j"\nNEO4J_PASSWORD="test-password"\n`);

    process.env.BRAINSTORM_CONF_PATH = conf;
    process.env.TAPESTRY_LMDB_PATH = lmdbDir;
    process.env.TAPESTRY_LMDB_LEGACY_PATH = legacyDir;
    process.env.TAPESTRY_SETTINGS_PATH = settingsPath;

    for (const rel of ['src/lib/neo4j-driver', 'src/operations/graph', 'src/operations/write', 'src/operations/index', 'src/utils/config', 'src/lib/instance-paths']) {
      delete require.cache[require.resolve(path.join(ROOT, rel))];
    }
    driverMod = require(path.join(ROOT, 'src/lib/neo4j-driver'));
    graph = require(path.join(ROOT, 'src/operations/graph'));
    keysMod = require(path.join(ROOT, 'src/utils/assistantKeys'));
    installedFw = require(path.join(ROOT, 'src/lib/installedFirmware'));
    const { loadOperations, callOperation, findOperation } = require(path.join(ROOT, 'src/operations'));

    origRead = graph.read;
    origPubkey = keysMod.getOwnerAssistantPubkey;
    hasRetry = Object.prototype.hasOwnProperty.call(graph, '_retryConfig');
    origRetry = graph._retryConfig;
    graph.read = async (cypher, params) => standIn.read(cypher, params);
    if (hasRetry) {
      graph._retryConfig = { maxRetryTimeMs: 120, initialRetryDelayMs: 10, multiplier: 1.5, jitterFactor: 0 };
    }
    mutatedGraph = true;
    keysMod.getOwnerAssistantPubkey = () => TA;
    mutatedKeys = true;
    installedFw.invalidate();
    await installedFw.ensure((q, p) => graph.read(q, p));

    const { operations: ops } = loadOperations();
    const createElOp = findOperation('graph', 'create-element');
    const client = {
      origin: 'http://127.0.0.1:1',
      identity: { pubkey: 'b'.repeat(64) },
      fetchOperations: async () => ({ operations: ops }),
      callOperation: async (_op, args) => {
        const r = await callOperation(createElOp, args, { via: 'http', caller: { role: 'owner', pubkey: null } }, { source: 'body' });
        return { status: r.status, json: r.body };
      },
    };

    const factory = serverMod.createTapestryMcpFactory({
      client,
      config: {
        policy: {
          writes: 'phase-1',
          allowedWrites: phasesMod.httpAllowedWritesForPhase('phase-1'),
          disallowedInputs: phasesMod.httpDisallowedInputsForPhase('phase-1'),
          defaults: { enabled: false },
        },
      },
      requireAuth: true,
      writeAudit: auditLog,
      firmwareGuard: { checkWrite: async () => ({ allow: true }), checkNoFirmwareInstall: async () => ({ allow: true }) },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin', pubkey: 'a'.repeat(64) }),
      getAuth: () => ({
        scopes: ['mcp:write:phase-1'],
        clientId: 'client-test',
        extra: {
          grantId: 'grant_test_cc_dbu',
          writes: 'phase-1',
          clientName: 'Test Client',
          pubkey: 'c'.repeat(64),
        },
      }),
      onError: () => {},
    });

    server = await factory();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    mcpClient = new Client({ name: 'test-client', version: '1.0.0' });
    await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);
    const res = await mcpClient.callTool({
      name: 'graph_create_element',
      arguments: { concept: seed.keys.beagle, name: 'Saved Shutdown MCP', fields: { description: 'once' } },
    });
    assert.strictEqual(standIn.txCount, 1, `expected one transaction, got ${standIn.txCount}`);
    assert.strictEqual(standIn.log.filter((m) => m.sig === REQ.COMMIT).length, 1);
    assert.strictEqual(res.isError, true, `expected isError true, got ${JSON.stringify(res)}`);
    const body = JSON.parse(res.content[0].text);
    assert.strictEqual(body.code, 'outcome-unknown', `expected outcome-unknown, got ${JSON.stringify(body)}`);
    assert.ok(
      body.error.includes('The write commit could not be confirmed, so the change may or may not be saved.'),
      `expected brain's outcome-unknown sentence, got ${body.error}`,
    );
    assert.ok(!/no clear answer/i.test(body.error), `expected brain to answer outcome-unknown directly, got ${body.error}`);
    const entries = auditMod.readWriteAuditEntries(auditFile);
    const final = entries.find((e) => e.outcome === 'unknown');
    assert.ok(final, `expected unknown entry in write audit log, got ${JSON.stringify(entries)}`);
    assert.strictEqual(final.changeId, null);
    assert.strictEqual(final.status, 500);
    assert.strictEqual(final.errorCode, 'outcome-unknown');
    assert.strictEqual(final.ok, false);
    const after = standIn.getState();
    assert.strictEqual(after.nodes.filter((n) => n.props.name === 'Saved Shutdown MCP').length, 1);
    const afterChanges = after.nodes.filter((n) => n.labels.includes('GraphChange') && n.props.operation === 'graph create-element').length;
    assert.strictEqual(afterChanges - beforeChanges, 1);
  } finally {
    if (mcpClient) await mcpClient.close().catch(() => {});
    if (server) await server.close().catch(() => {});
    if (mutatedGraph && graph) {
      graph.read = origRead;
      if (hasRetry) graph._retryConfig = origRetry;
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
    fs.rmSync(dir, { recursive: true, force: true });
  }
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
      console.log(`  FAIL  ${name}\n        ${e.stack || e.message}`);
    }
  }
  console.log(`\nmcp-server-http-commit-confirmation: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
