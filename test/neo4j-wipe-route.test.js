'use strict';
/**
 * Dedicated POST /api/neo4j/wipe route tests.
 *
 * Stack-free: runs authMiddleware + handleWipeNeo4j in isolated child processes
 * over the in-memory cypherEngine and the real installedFirmware reader cache.
 * No live DB, relay, network, or container.
 *
 *   NW1  Caller authorization: unauthenticated 401, visitor 403, admin 403
 *        (both through authMiddleware and direct handler call); owner and
 *        direct-local callers pass authorization.
 *   NW2  Firmware safety: with safety on, owner and direct-local get 409
 *        (`firmware-node`) and nothing changes.
 *   NW3  With safety off, owner and direct-local wipe all nodes and edges
 *        (including the installed-firmware record) in one writeTransaction and
 *        get 200 `{ success: true, deleted: N }`; empty graph returns deleted 0.
 *   NW4  Request body query/options are ignored completely.
 *   NW5  Database refusal answers 500 with a fixed sentence saying nothing
 *        changed, leaks no raw DB message, and rolls back the graph.
 *   NW6  CommitOutcomeUnknown answers 500 with code `outcome-unknown`, says
 *        the wipe may or may not have happened, points to the counts, says
 *        wiping again is safe, and never says "nothing changed" or "graph history".
 *   NW7  installedFirmware.invalidate() runs after success, refusal, and
 *        outcome-unknown, so subsequent reads come from the graph.
 *        It runs once, after the wipe has ended, so a list read while the wipe
 *        ran doesn't stay.
 *   NW8  routeAccess.js, openapi.yaml, BIBLE.md, ADR 0004 Amendment 3, and
 *        ADR 0005 document POST /api/neo4j/wipe and Proposed status.
 *   NW9  docker/nginx.conf gives the route the long wait the firmware install has,
 *        and passes the caller's forwarding header on.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');
const OWNER = 'a'.repeat(64);
const ADMIN = 'c'.repeat(64);
const VISITOR = 'b'.repeat(64);
const TA_PUB = 'd'.repeat(64);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const CHILD_SRC = String.raw`
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');

const ROOT = process.env.TEST_REPO_ROOT;

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

async function main() {
  const spec = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'neo4j-wipe-'));
  const confPath = path.join(tmpDir, 'brainstorm.conf');
  const settingsPath = path.join(tmpDir, 'settings.json');
  fs.writeFileSync(confPath, 'export BRAINSTORM_OWNER_PUBKEY="' + spec.owner + '"\n');
  fs.writeFileSync(settingsPath, JSON.stringify({
    adminPubkeys: [spec.admin],
    firmwareSafety: { on: spec.safetyOn !== false },
  }));
  process.env.BRAINSTORM_CONF_PATH = confPath;
  process.env.BRAINSTORM_BASE_DIR = tmpDir;
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  process.env.TA_PUBKEY = spec.taPub;

  const stderrLines = [];
  const origStderrWrite = process.stderr.write.bind(process.stderr);
  process.stderr.write = (chunk, ...rest) => {
    stderrLines.push(String(chunk));
    return true;
  };

  stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
    getOwnerAssistantPubkey: () => spec.taPub,
    getOwnerAssistantKeys: async () => null,
  });

  const E = require(path.join(ROOT, 'test/helpers/cypherEngine'));
  let state = { nodes: [], rels: [], nextEid: 1 };
  const addNode = (labels, props) => {
    const n = { eid: state.nextEid++, labels: [...labels], props: { ...props } };
    state.nodes.push(n);
    return n;
  };
  if (spec.seed !== 'empty') {
    const rec = addNode(['ListItem', 'TapestryNode'], {
      uuid: '39999:' + spec.taPub + ':installed-firmware',
      name: 'graph: installed firmware',
      tapestryValue: 'graph: installed firmware',
      pubkey: spec.taPub,
      kind: 39999,
      installed: JSON.stringify({ version: '1.0.0' }),
    });
    const recJson = addNode(['NostrEventTag'], {
      uuid: 'tag-rec-json',
      type: 'json',
      value: JSON.stringify({
        word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
        installedFirmware: { version: '1.0.0', at: '2026-12-25T00:00:00.000Z', references: [] },
        graph: {
          graphType: 'graph',
          nodes: [
            { slug: '39998:' + spec.taPub + ':word' },
            { slug: '39999:' + spec.taPub + ':fw-item' },
          ],
          relationships: [],
        },
      }),
    });
    state.rels.push({ eid: state.nextEid++, from: rec.eid, type: 'HAS_TAG', to: recJson.eid, props: {} });
    const fw = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
      uuid: '39999:' + spec.taPub + ':fw-item',
      name: 'fw item',
      pubkey: spec.taPub,
      kind: 39999,
    });
    const ord = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
      uuid: '39999:' + spec.owner + ':ord-item',
      name: 'ord item',
      pubkey: spec.owner,
      kind: 39999,
    });
    state.rels.push({ eid: state.nextEid++, from: fw.eid, type: 'LINKS_TO', to: ord.eid, props: {} });
  }

  const runRead = (c, p = {}) => E.run(state, c, p || {}, { write: false }).rows;
  const runWrite = (c, p = {}) => E.run(state, c, p || {}, { write: true });

  stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
    runCypher: async (c, p) => runRead(c, p),
    writeCypher: async (c, p) => runWrite(c, p).rows,
    streamCypher: async (c, p, fn) => { for (const r of runRead(c, p)) fn(r); },
    explainCypher: async () => ({ operatorType: 'ProduceResults', arguments: {}, children: [] }),
    getDriver: () => { throw new Error('no live driver'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });

  const graph = require(path.join(ROOT, 'src/operations/graph'));
  const txCalls = [];
  const txStatements = [];
  const order = [];
  graph.read = async (c, p) => runRead(c, p);
  graph.writeTransaction = async (fn) => {
    txCalls.push(1);
    const snap = JSON.parse(JSON.stringify(state));
    const tx = {
      read: async (c, p) => runRead(c, p),
      run: async (c, p) => {
        txStatements.push({ cypher: c, params: p || {} });
        if (spec.fault === 'refuse') {
          throw Object.assign(new Error('Neo.TransientError.General.MemoryPoolOutOfMemoryError secret-host:7687'), {
            code: 'Neo.TransientError.General.MemoryPoolOutOfMemoryError',
          });
        }
        return runWrite(c, p);
      },
    };
    try {
      const out = await fn(tx);
      // A list read while the wipe runs, by any other request: the graph it reads is the one before the wipe.
      if (spec.readDuringWipe) {
        installedFirmware.invalidate(); order.pop(); invalidateCount--;
        await installedFirmware.ensure(async (c, p) => E.run(JSON.parse(JSON.stringify(snap)), c, p || {}, { write: false }).rows);
      }
      if (spec.fault === 'unknown') {
        throw graph.commitOutcomeUnknown();
      }
      return out;
    } catch (err) {
      if (spec.fault !== 'unknown' || !graph.isCommitOutcomeUnknown(err)) {
        state = snap;
      }
      throw err;
    } finally {
      order.push('wipe ended');
    }
  };

  const installedFirmware = require(path.join(ROOT, 'src/lib/installedFirmware'));
  let invalidateCount = 0;
  const origInvalidate = installedFirmware.invalidate.bind(installedFirmware);
  installedFirmware.invalidate = () => {
    invalidateCount++;
    order.push('list dropped');
    return origInvalidate();
  };

  let stateBefore = null;
  if (spec.warmCache) {
    await installedFirmware.ensure(async (c, p) => runRead(c, p));
    stateBefore = installedFirmware.firmwareState();
  }

  const { authMiddleware } = require(path.join(ROOT, 'src/middleware/auth'));
  const { handleWipeNeo4j } = require(path.join(ROOT, 'src/api/neo4j/wipe'));

  const req = {
    method: 'POST',
    path: '/api/neo4j/wipe',
    url: '/api/neo4j/wipe',
    query: {},
    params: {},
    body: spec.body === undefined ? {} : spec.body,
    headers: spec.proxied ? { 'x-forwarded-for': '203.0.113.7' } : {},
    ip: '127.0.0.1',
    connection: { remoteAddress: '127.0.0.1' },
    session: spec.session || {},
  };
  const res = {
    statusCode: 200,
    body: null,
    headersSent: false,
    status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; this.headersSent = true; return this; },
    end() { this.headersSent = true; return this; },
  };

  let reachedHandler = false;
  if (spec.directHandler) {
    if (spec.localTrusted) req.localTrusted = true;
    reachedHandler = true;
    await handleWipeNeo4j(req, res);
  } else {
    let nextCalled = false;
    await authMiddleware(req, res, () => { nextCalled = true; });
    if (nextCalled) {
      reachedHandler = true;
      await handleWipeNeo4j(req, res);
    }
  }

  let stateAfter = null;
  if (spec.warmCache) {
    await installedFirmware.ensure(async (c, p) => runRead(c, p));
    stateAfter = installedFirmware.firmwareState();
  }

  process.stderr.write = origStderrWrite;
  fs.rmSync(tmpDir, { recursive: true, force: true });
  process.stdout.write('@@RESULT@@' + JSON.stringify({
    status: res.statusCode,
    body: res.body,
    reachedHandler,
    txCallCount: txCalls.length,
    txStatements,
    nodesLeft: state.nodes.length,
    relsLeft: state.rels.length,
    invalidateCount,
    order,
    stateBefore,
    stateAfter,
    stderrText: stderrLines.join(''),
  }) + '\n');
}

main().catch((err) => {
  process.stdout.write('@@RESULT@@' + JSON.stringify({ fatal: String((err && err.stack) || err) }) + '\n');
  process.exit(1);
});
`;

function runCase(spec) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'neo4j-wipe-spec-'));
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({
    owner: OWNER,
    admin: ADMIN,
    visitor: VISITOR,
    taPub: TA_PUB,
    ...spec,
  }));
  const r = spawnSync(process.execPath, ['-e', CHILD_SRC, specFile], {
    cwd: ROOT,
    env: { ...process.env, TEST_REPO_ROOT: ROOT },
    encoding: 'utf8',
    timeout: 30000,
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const idx = String(r.stdout || '').indexOf('@@RESULT@@');
  assert(r.status === 0 && idx >= 0, `child failed (status=${r.status}): ${(r.stderr || '').slice(-400)} ${(r.stdout || '').slice(-300)}`);
  const out = JSON.parse(r.stdout.slice(idx + 10));
  assert(!out.fatal, `child fatal: ${out.fatal}`);
  return out;
}

test('NW1: caller auth refuses unauthenticated (401), visitor (403), and admin (403) in middleware and direct handler', () => {
  const unauth = runCase({ proxied: true, session: {}, safetyOn: false });
  assert(unauth.status === 401 && !unauth.reachedHandler && unauth.txCallCount === 0,
    `unauth expected 401 with 0 writes; got ${JSON.stringify(unauth)}`);

  const visitor = runCase({ proxied: true, session: { authenticated: true, pubkey: VISITOR }, safetyOn: false });
  assert(visitor.status === 403 && !visitor.reachedHandler && visitor.txCallCount === 0,
    `visitor expected 403 with 0 writes; got ${JSON.stringify(visitor)}`);

  const admin = runCase({ proxied: true, session: { authenticated: true, pubkey: ADMIN }, safetyOn: false });
  assert(admin.status === 403 && !admin.reachedHandler && admin.txCallCount === 0,
    `admin expected 403 with 0 writes; got ${JSON.stringify(admin)}`);

  const directVisitor = runCase({ directHandler: true, session: { authenticated: true, pubkey: VISITOR }, safetyOn: false });
  assert(directVisitor.status === 403 && directVisitor.txCallCount === 0,
    `direct handler visitor expected 403 with 0 writes; got ${JSON.stringify(directVisitor)}`);

  const directAdmin = runCase({ directHandler: true, session: { authenticated: true, pubkey: ADMIN }, safetyOn: false });
  assert(directAdmin.status === 403 && directAdmin.txCallCount === 0,
    `direct handler admin expected 403 with 0 writes; got ${JSON.stringify(directAdmin)}`);
});

test('NW2: firmware safety on refuses owner and direct-local with 409 and leaves graph untouched', () => {
  for (const [label, opts] of [
    ['owner', { proxied: true, session: { authenticated: true, pubkey: OWNER } }],
    ['direct-local', { proxied: false, session: {} }],
  ]) {
    const r = runCase({ ...opts, safetyOn: true });
    assert(r.status === 409 && r.body.success === false && r.body.code === 'firmware-node',
      `${label} safety on expected 409 firmware-node; got ${r.status} ${JSON.stringify(r.body)}`);
    assert(/firmware safety/i.test(r.body.error) && /Nothing changed\./.test(r.body.error),
      `${label} 409 error must name firmware safety and Nothing changed.; got ${r.body.error}`);
    assert(r.txCallCount === 0 && r.nodesLeft === 4 && r.relsLeft === 2,
      `${label} safety on must leave graph untouched; got nodes=${r.nodesLeft} rels=${r.relsLeft} tx=${r.txCallCount}`);
  }
});

test('NW3: with safety off, owner and direct-local wipe all nodes and links including the installed-firmware record in one transaction', () => {
  for (const [label, opts] of [
    ['owner', { proxied: true, session: { authenticated: true, pubkey: OWNER } }],
    ['direct-local', { proxied: false, session: {} }],
  ]) {
    const r = runCase({ ...opts, safetyOn: false });
    assert(r.status === 200 && r.body.success === true && r.body.deleted === 4,
      `${label} expected 200 deleted=4; got ${r.status} ${JSON.stringify(r.body)}`);
    assert(r.txCallCount === 1 && r.txStatements.length === 1,
      `${label} wipe must run as one transaction with one statement; got tx=${r.txCallCount} stmts=${r.txStatements.length}`);
    assert(r.nodesLeft === 0 && r.relsLeft === 0,
      `${label} wipe must delete every node and link; got nodes=${r.nodesLeft} rels=${r.relsLeft}`);
  }

  const empty = runCase({ proxied: true, session: { authenticated: true, pubkey: OWNER }, safetyOn: false, seed: 'empty' });
  assert(empty.status === 200 && empty.body.success === true && empty.body.deleted === 0,
    `empty graph wipe expected 200 deleted=0; got ${empty.status} ${JSON.stringify(empty.body)}`);
});

test('NW4: body query and options are ignored completely', () => {
  const r = runCase({
    proxied: true,
    session: { authenticated: true, pubkey: OWNER },
    safetyOn: false,
    body: {
      cypher: 'CREATE (x:ShouldNotRun {v: 1})',
      query: 'RETURN 42',
      dryRun: true,
      options: { keep: true },
    },
  });
  assert(r.status === 200 && r.body.success === true && r.body.deleted === 4 && r.nodesLeft === 0,
    `body must change nothing; got ${r.status} ${JSON.stringify(r.body)} nodesLeft=${r.nodesLeft}`);
  assert(r.txStatements.length === 1 && r.txStatements[0].cypher === 'MATCH (n) DETACH DELETE n',
    `expected sole statement MATCH (n) DETACH DELETE n; got ${JSON.stringify(r.txStatements)}`);
  assert(Object.keys(r.txStatements[0].params).length === 0,
    `expected no params from body; got ${JSON.stringify(r.txStatements[0].params)}`);
});

test('NW5: database refusal answers 500 with fixed sentence saying nothing changed, leaks no DB detail, and rolls back', () => {
  const r = runCase({
    proxied: true,
    session: { authenticated: true, pubkey: OWNER },
    safetyOn: false,
    fault: 'refuse',
  });
  assert(r.status === 500 && r.body.success === false, `expected 500 failure; got ${r.status} ${JSON.stringify(r.body)}`);
  assert(/nothing changed/i.test(r.body.error), `expected fixed sentence saying nothing changed; got ${r.body.error}`);
  assert(!/secret-host|MemoryPoolOutOfMemoryError|7687/i.test(JSON.stringify(r.body)),
    `raw DB error must not leak in response: ${JSON.stringify(r.body)}`);
  assert(r.nodesLeft === 4 && r.relsLeft === 2,
    `refused wipe must roll back; got nodes=${r.nodesLeft} rels=${r.relsLeft}`);
});

test('NW6: outcome-unknown answers 500 with code outcome-unknown, points to counts, says wiping again is safe, and never says nothing changed or graph history', () => {
  const r = runCase({
    proxied: true,
    session: { authenticated: true, pubkey: OWNER },
    safetyOn: false,
    fault: 'unknown',
  });
  assert(r.status === 500 && r.body.success === false && r.body.code === 'outcome-unknown',
    `expected 500 outcome-unknown; got ${r.status} ${JSON.stringify(r.body)}`);
  assert(!/nothing changed/i.test(r.body.error), `outcome-unknown must not say nothing changed: ${r.body.error}`);
  assert(!/graph history/i.test(r.body.error), `outcome-unknown must not point to graph history: ${r.body.error}`);
  assert(/may or may not/i.test(r.body.error) && /count/i.test(r.body.error) && /wiping again is safe/i.test(r.body.error),
    `outcome-unknown message missing guidance: ${r.body.error}`);
});

test('NW7: installedFirmware.invalidate() runs on success, refusal, and outcome-unknown', () => {
  const ok = runCase({ proxied: true, session: { authenticated: true, pubkey: OWNER }, safetyOn: false, warmCache: true });
  assert(ok.stateBefore === 'listed' && ok.stateAfter === 'none' && ok.invalidateCount >= 1,
    `success must invalidate cache so next read sees empty graph; got ${JSON.stringify({ before: ok.stateBefore, after: ok.stateAfter, invalidateCount: ok.invalidateCount })}`);

  const refused = runCase({ proxied: true, session: { authenticated: true, pubkey: OWNER }, safetyOn: false, warmCache: true, fault: 'refuse' });
  assert(refused.stateBefore === 'listed' && refused.stateAfter === 'listed' && refused.invalidateCount >= 1,
    `refusal must still call invalidate(); got ${JSON.stringify({ before: refused.stateBefore, after: refused.stateAfter, invalidateCount: refused.invalidateCount })}`);

  const unknown = runCase({ proxied: true, session: { authenticated: true, pubkey: OWNER }, safetyOn: false, warmCache: true, fault: 'unknown' });
  assert(unknown.stateBefore === 'listed' && unknown.stateAfter === 'none' && unknown.invalidateCount >= 1,
    `outcome-unknown must call invalidate() so next read sees empty graph; got ${JSON.stringify({ before: unknown.stateBefore, after: unknown.stateAfter, invalidateCount: unknown.invalidateCount })}`);
});

test('NW7b: the list is dropped after the wipe has ended, so one read while it ran is not kept', () => {
  for (const fault of [undefined, 'refuse', 'unknown']) {
    const r = runCase({ proxied: true, session: { authenticated: true, pubkey: OWNER }, safetyOn: false, warmCache: true, fault });
    assert(JSON.stringify(r.order) === JSON.stringify(['wipe ended', 'list dropped']), `[${fault || 'success'}] expected the wipe to end, then the list to be dropped once; got ${JSON.stringify(r.order)}`);
  }
  const during = runCase({ proxied: true, session: { authenticated: true, pubkey: OWNER }, safetyOn: false, warmCache: true, readDuringWipe: true });
  assert(during.status === 200 && during.stateAfter === 'none', `a list read during the wipe is gone after it; got ${JSON.stringify({ status: during.status, after: during.stateAfter })}`);
});

test('NW8: routeAccess.js, openapi.yaml, BIBLE.md, ADR 0004, and ADR 0005 document POST /api/neo4j/wipe', () => {
  const { ROUTE_ACCESS, resolveRouteAccess } = require(path.join(ROOT, 'src/middleware/routeAccess'));
  const entry = ROUTE_ACCESS['POST /api/neo4j/wipe'];
  assert(entry && entry.access === 'owner-only' && entry.kind === 'action',
    `routeAccess missing owner-only action entry for POST /api/neo4j/wipe; got ${JSON.stringify(entry)}`);
  assert(resolveRouteAccess('POST', '/api/neo4j/wipe') === 'owner-only', 'resolveRouteAccess must return owner-only');

  const doc = yaml.load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  const op = doc.paths && doc.paths['/api/neo4j/wipe'] && doc.paths['/api/neo4j/wipe'].post;
  assert(op, 'openapi.yaml missing POST /api/neo4j/wipe');
  for (const code of ['200', '401', '403', '409', '500']) {
    assert(op.responses && op.responses[code], `openapi.yaml missing response ${code} on POST /api/neo4j/wipe`);
  }

  const bible = fs.readFileSync(path.join(ROOT, 'BIBLE.md'), 'utf8');
  assert(bible.includes('/api/neo4j/wipe'), 'BIBLE.md must list /api/neo4j/wipe');

  const adr0004 = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/graph-operations-foundation/0004-the-write-path.md'), 'utf8');
  assert(adr0004.includes('src/firmware/install.js') && adr0004.includes('POST /api/neo4j/wipe'),
    'ADR 0004 Amendment 3 must name src/firmware/install.js and POST /api/neo4j/wipe');

  const adr0005 = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/firmware-safety-switch/0005-installed-firmware-record-stays-locked.md'), 'utf8');
  assert(adr0005.includes('/api/neo4j/wipe') && /Proposed/i.test(adr0005),
    'ADR 0005 must include a Proposed amendment naming /api/neo4j/wipe');
});

test('NW9: docker/nginx.conf waits as long for the wipe as for the firmware install, and keeps the forwarding header', () => {
  const conf = fs.readFileSync(path.join(ROOT, 'docker/nginx.conf'), 'utf8');
  const block = (route) => (conf.match(new RegExp(`location ${route} \\{([^}]*)\\}`)) || [])[1];
  const wipe = block('/api/neo4j/wipe');
  const install = block('/api/firmware/install');
  assert(wipe && install, 'docker/nginx.conf has a block of its own for each of the two routes');
  assert(wipe.replace(/\/api\/neo4j\/wipe/g, 'ROUTE') === install.replace(/\/api\/firmware\/install/g, 'ROUTE'), `the wipe's block is the install's, but for the route; got ${wipe}`);
  for (const line of ['proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;', 'proxy_pass http://127.0.0.1:7778/api/neo4j/wipe;', 'proxy_read_timeout 600s;', 'proxy_send_timeout 600s;']) {
    assert(wipe.includes(line), `the wipe's block has "${line}"; got ${wipe}`);
  }
});

test('NW10: wipe over real writeTransaction whose kept COMMIT answers DatabaseUnavailable reports outcome-unknown and never says Nothing changed', async () => {
  const { startCypherBoltStandIn, REQ } = require(path.join(ROOT, 'test/helpers/boltStandIn'));
  const state = {
    nodes: [
      { eid: 1, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { uuid: `39999:${OWNER}:ord-item`, name: 'ord item', pubkey: OWNER, kind: 39999 } },
    ],
    rels: [],
    nextEid: 2,
  };
  const standIn = await startCypherBoltStandIn(state, {
    planTransaction: () => ({
      mode: 'save-then-fail-on-commit',
      errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
      errorMessage: 'Database is shutting down',
      refuseLaterConnections: true,
    }),
  });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'neo4j-wipe-bolt-'));
  const confPath = path.join(tmpDir, 'brainstorm.conf');
  const settingsPath = path.join(tmpDir, 'settings.json');
  fs.writeFileSync(confPath, `export BRAINSTORM_OWNER_PUBKEY="${OWNER}"\nNEO4J_URI="${standIn.uri}"\nNEO4J_USER="neo4j"\nNEO4J_PASSWORD="test-password"\n`);
  fs.writeFileSync(settingsPath, JSON.stringify({ adminPubkeys: [ADMIN], firmwareSafety: { on: false } }));

  const { spawn } = require('child_process');
  const child = await new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['-e', `
    'use strict';
    const path = require('path');
    const ROOT = process.env.TEST_REPO_ROOT;
    const origStderr = process.stderr.write.bind(process.stderr);
    process.stderr.write = () => true;
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    graph._retryConfig = { maxRetryTimeMs: 120, initialRetryDelayMs: 10, multiplier: 1.5, jitterFactor: 0 };
    const { handleWipeNeo4j } = require(path.join(ROOT, 'src/api/neo4j/wipe'));
    const driverMod = require(path.join(ROOT, 'src/lib/neo4j-driver'));
    (async () => {
      const req = {
        method: 'POST', path: '/api/neo4j/wipe', url: '/api/neo4j/wipe',
        query: {}, params: {}, body: {}, headers: { 'x-forwarded-for': '203.0.113.7' },
        ip: '127.0.0.1', connection: { remoteAddress: '127.0.0.1' },
        session: { authenticated: true, pubkey: ${JSON.stringify(OWNER)} },
      };
      const res = {
        statusCode: 200, body: null, headersSent: false,
        status(c) { this.statusCode = c; return this; },
        json(o) { this.body = o; this.headersSent = true; return this; },
        end() { this.headersSent = true; return this; },
      };
      await handleWipeNeo4j(req, res);
      await driverMod.closeDriver().catch(() => {});
      process.stderr.write = origStderr;
      process.stdout.write('@@RESULT@@' + JSON.stringify({ status: res.statusCode, body: res.body }) + '\\n');
    })().catch((e) => { process.stderr.write = origStderr; console.error(e.stack || e); process.exit(1); });
  `], {
      cwd: ROOT,
      env: {
        ...process.env,
        TEST_REPO_ROOT: ROOT,
        BRAINSTORM_CONF_PATH: confPath,
        BRAINSTORM_BASE_DIR: tmpDir,
        TAPESTRY_SETTINGS_PATH: settingsPath,
        TA_PUBKEY: TA_PUB,
      },
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('NW10 child timed out')); }, 30000);
    p.stdout.on('data', (d) => { stdout += d; });
    p.stderr.on('data', (d) => { stderr += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (status) => { clearTimeout(timer); resolve({ status, stdout, stderr }); });
  });

  try {
    const idx = String(child.stdout || '').indexOf('@@RESULT@@');
    assert(child.status === 0 && idx >= 0, `child failed (status=${child.status}): ${(child.stderr || '').slice(-400)} ${(child.stdout || '').slice(-300)}`);
    const out = JSON.parse(child.stdout.slice(idx + 10));
    assert(out.status === 500 && out.body && out.body.success === false && out.body.code === 'outcome-unknown',
      `expected 500 outcome-unknown, got ${out.status} ${JSON.stringify(out.body)}`);
    assert(!/nothing changed/i.test(out.body.error), `must not say Nothing changed: ${out.body.error}`);
    assert(!/its change was not saved/i.test(out.body.error), `must not say its change was not saved: ${out.body.error}`);
    assert(/may or may not/i.test(out.body.error) && /wiping again is safe/i.test(out.body.error),
      `expected outcome-unknown guidance: ${out.body.error}`);
    assert(standIn.txCount === 1, `expected 1 transaction begun, got ${standIn.txCount}`);
    assert(standIn.log.filter((m) => m.sig === REQ.COMMIT).length === 1, 'expected 1 COMMIT');
    assert(standIn.committedCount === 1 && standIn.getState().nodes.length === 0,
      `expected wipe commit kept in graph, got committed=${standIn.committedCount} nodes=${standIn.getState().nodes.length}`);
  } finally {
    await standIn.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${(err && err.message) || err}`);
      fail++;
    }
  }
  console.log(`\nneo4j-wipe-route: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
