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
    firmwareGuard: { checkWrite: async () => ({ allow: true }) },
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
  console.log(`\nmcp-server-http-commit-confirmation: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
