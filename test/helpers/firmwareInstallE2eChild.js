'use strict';
/**
 * Child process helper for real end-to-end POST /api/firmware/install over the in-memory cypherEngine.
 *
 * Mounts the real Express routes (`registerFirmwareApiRoutes`, `registerNormalizeRoutes`,
 * `registerTapestryKeyRoutes`, `POST /api/neo4j/query`, `POST /api/strfry/publish`,
 * `GET /api/strfry/scan`, `GET /api/relay/external`) backed by one shared in-memory `cypherEngine`
 * graph, an in-memory `strfry` event map, an in-memory LMDB map, and `lifecycleFakes.fakeSystem` for
 * `lifecycle seed-firmware`. Zero network calls, zero live DB, zero live relay, zero real keys.
 *
 * stdin JSON: {
 *   safetyOn?: boolean (default true),
 *   initialMode: 'empty' | 'seed-only' | 'installed' | 'edited-undo' | 'edited-keep' | 'unlisted' | 'sets-with-no-event',
 *   queries?: { sets, counts, setPage }, the pages' own query texts, for 'sets-with-no-event',
 *   requestBody?: object,
 *   extraRequests?: Array<{ method, url, body, headers }>,
 * }
 * stdout: `@@RESULT@@<json>`
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const childProcess = require('child_process');
const { EventEmitter } = require('events');

const ROOT = path.resolve(__dirname, '../..');
const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const origResolve = Module._resolveFilename;
Module._resolveFilename = function resolveInCheckout(request, ...rest) {
  if (typeof request === 'string' && request.startsWith(PREFIX)) {
    request = path.join(ROOT, request.slice(PREFIX.length));
  }
  return origResolve.call(this, request, ...rest);
};

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

function normalizeGraphSnapshot(state) {
  // Deterministic node-by-node and link-by-link snapshot ignoring random keys, elementIds, and timestamps.
  const nodeByEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const tagMapByNodeEid = new Map();
  for (const r of state.rels) {
    if (r.type !== 'HAS_TAG') continue;
    const tag = nodeByEid.get(r.to);
    if (!tag || !tag.labels.includes('NostrEventTag')) continue;
    if (!tagMapByNodeEid.has(r.from)) tagMapByNodeEid.set(r.from, []);
    const arr = [tag.props.type || '', tag.props.value ?? ''];
    if (tag.props.value1 !== undefined && tag.props.value1 !== null) arr.push(tag.props.value1);
    if (tag.props.value2 !== undefined && tag.props.value2 !== null) arr.push(tag.props.value2);
    tagMapByNodeEid.get(r.from).push(arr);
  }
  const nodes = [];
  for (const n of state.nodes) {
    if (n.labels.includes('NostrEventTag') || n.labels.includes('GraphChange')) continue;
    const id = n.props.uuid || n.props.pubkey || '';
    const props = {};
    for (const [k, v] of Object.entries(n.props || {})) {
      if (['tapestryKey', 'id', 'created_at', 'tapestryJsonUpdatedAt', 'installed', 'cameFrom'].includes(k)) continue;
      props[k] = v;
    }
    const tags = (tagMapByNodeEid.get(n.eid) || [])
      .map((t) => {
        if (t[0] === 'json') {
          try {
            const parsed = JSON.parse(t[1]);
            if (parsed && typeof parsed === 'object') {
              if (parsed.installedFirmware && typeof parsed.installedFirmware === 'object') {
                // Normalize volatile timestamps inside installedFirmware record
                const copy = JSON.parse(JSON.stringify(parsed));
                delete copy.installedFirmware.at;
                return [t[0], JSON.stringify(copy)];
              }
              return [t[0], JSON.stringify(parsed)];
            }
          } catch {}
        }
        return t;
      })
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    nodes.push({
      id,
      labels: [...n.labels].sort(),
      props,
      tags,
    });
  }
  nodes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : JSON.stringify(a.labels).localeCompare(JSON.stringify(b.labels))));

  const rels = [];
  for (const r of state.rels) {
    if (r.type === 'HAS_TAG') continue;
    const a = nodeByEid.get(r.from);
    const b = nodeByEid.get(r.to);
    if (!a || !b) continue;
    if (a.labels.includes('GraphChange') || b.labels.includes('GraphChange')) continue;
    if (a.labels.includes('NostrEventTag') || b.labels.includes('NostrEventTag')) continue;
    const fromId = a.props.uuid || a.props.pubkey || '';
    const toId = b.props.uuid || b.props.pubkey || '';
    const props = {};
    for (const [k, v] of Object.entries(r.props || {})) {
      if (k === 'at' || k === 'installed') continue;
      props[k] = v;
    }
    rels.push({ from: fromId, type: r.type, to: toId, props });
  }
  rels.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return { nodeCount: nodes.length, relCount: rels.length, nodes, rels };
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const spec = JSON.parse(raw || '{}');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-install-e2e-'));
  const settingsPath = path.join(tmpDir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({
    firmwareSafety: { on: spec.safetyOn !== false },
  }));
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  process.env.TAPESTRY_LOCAL_TRUST = 'on';
  process.env.TAPESTRY_BACKUPS_DIR = path.join(tmpDir, 'backups');
  fs.mkdirSync(process.env.TAPESTRY_BACKUPS_DIR, { recursive: true });

  const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
  const TA_PRIV = '33'.repeat(32);
  const TA_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(TA_PRIV, 'hex')));
  const OWNER_PUB = 'aa'.repeat(32);
  process.env.TA_PUBKEY = TA_PUB;
  process.env.BRAINSTORM_OWNER_PUBKEY = OWNER_PUB;

  // Silence console spam so stdout stays clean for @@RESULT@@
  const logs = [];
  for (const level of ['log', 'info', 'debug', 'warn', 'error']) {
    console[level] = (...a) => { logs.push(`[${level}] ${a.map(String).join(' ').slice(0, 300)}`); };
  }

  // Shared in-memory graph state + cypherEngine + lifecycleFake (kept in RAM; zero disk I/O per query)
  const E = require(path.join(ROOT, 'test/helpers/cypherEngine'));
  const { memoryGraph } = require(path.join(ROOT, 'test/helpers/firmwareInstallGraph'));
  const LF = require(path.join(ROOT, 'test/helpers/lifecycleFakes'));
  const lifecycleFile = path.join(tmpDir, 'lifecycle.json');
  const fakeGraph = memoryGraph();
  LF.newFakeState(lifecycleFile, { failures: {} });
  const fakeSys = LF.fakeSystem(lifecycleFile);

  // Stub neo4j-driver to use the exact same in-memory state via cypherEngine
  const toJS = (x) => x;
  const adaptCypher = (q) => String(q).replace(
    /MATCH\s+p\s*=\s*(\([\s\S]*?\))\s+RETURN\s+count\s*\(\s*p\s*\)\s+AS\s+(\w+)/i,
    'MATCH $1 RETURN count(*) AS $2',
  );
  const runCypher = async (cypher, params = {}) => E.run(fakeGraph.state, adaptCypher(cypher), params || {}, { write: false }).rows;
  const writeCypher = async (cypher, params = {}) => (await fakeGraph.write(adaptCypher(cypher), params || {})).rows;
  const writeStatements = async (statements) => {
    const out = [];
    for (const s of statements) {
      const cypher = typeof s === 'string' ? s : s.cypher;
      const params = typeof s === 'string' ? {} : (s.params || {});
      out.push((await fakeGraph.write(adaptCypher(cypher), params || {})).rows);
    }
    return out;
  };
  stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
    runCypher,
    writeCypher,
    writeStatements,
    streamCypher: async (cypher, params, onRow) => {
      for (const r of await runCypher(cypher, params)) onRow(r);
    },
    explainCypher: async () => ({ operatorType: 'ProduceResults', arguments: {}, children: [] }),
    getDriver: () => { throw new Error('no live driver'); },
    closeDriver: async () => {},
    toJS,
  });

  // Wire operations/graph.js to the exact same fakeGraph
  const opsGraph = require(path.join(ROOT, 'src/operations/graph'));
  opsGraph.read = fakeGraph.read;
  opsGraph.writeTransaction = fakeGraph.writeTransaction;

  // Wire lifecycle _system.js to fakeSys
  stubModule(require.resolve(path.join(ROOT, 'src/operations/catalog/lifecycle/_system')), fakeSys);

  // Stub assistant keys
  stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
    getOwnerAssistantKeys: async () => ({ privkey: TA_PRIV, pubkey: TA_PUB }),
    getOwnerAssistantPubkey: () => TA_PUB,
  });

  // Stub tapestry-store (in-memory LMDB)
  const lmdb = new Map();
  stubModule(require.resolve(path.join(ROOT, 'src/lib/tapestry-store')), {
    get: (k) => lmdb.get(k) || null,
    put: async (k, data, meta = {}) => {
      const env = { updatedAt: 1700000000, data, ...meta };
      lmdb.set(k, env);
      return env;
    },
    remove: async (k) => { lmdb.delete(k); },
    stats: () => ({ entries: lmdb.size }),
    listKeys: () => [...lmdb.keys()],
    close: async () => {},
    getDb: () => null,
  });

  // In-memory strfry relay backing exec('strfry import') and exec('strfry scan ...')
  const relayByAddr = new Map();
  const relayById = new Map();
  function storeEvent(ev) {
    if (!ev || typeof ev !== 'object' || !ev.id) return;
    relayById.set(ev.id, ev);
    const dTag = Array.isArray(ev.tags) ? ev.tags.find((t) => t[0] === 'd') : null;
    if (ev.kind >= 30000 && dTag) {
      const addr = `${ev.kind}:${ev.pubkey}:${dTag[1]}`;
      const prev = relayByAddr.get(addr);
      if (!prev || (ev.created_at || 0) >= (prev.created_at || 0)) relayByAddr.set(addr, ev);
    }
  }
  const scans = [];
  function scanEvents(filter = {}) {
    scans.push(filter);
    const out = [];
    for (const ev of relayById.values()) {
      if (filter.kinds && !filter.kinds.includes(ev.kind)) continue;
      if (filter.authors && !filter.authors.includes(ev.pubkey)) continue;
      if (filter.ids && !filter.ids.includes(ev.id)) continue;
      if (filter['#d']) {
        const d = (ev.tags || []).find((t) => t[0] === 'd')?.[1];
        if (!filter['#d'].includes(d)) continue;
      }
      out.push(ev);
    }
    return out;
  }

  childProcess.exec = function fakeExec(cmd, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    const s = String(cmd || '').trim();
    if (s.startsWith('strfry import')) {
      const stdin = new EventEmitter();
      let buf = '';
      stdin.write = (chunk) => { buf += String(chunk); return true; };
      stdin.end = (chunk) => {
        if (chunk) buf += String(chunk);
        for (const line of buf.split('\n')) {
          const t = line.trim();
          if (!t) continue;
          try { storeEvent(JSON.parse(t)); } catch {}
        }
        setImmediate(() => cb && cb(null, '', ''));
      };
      return { stdin };
    }
    if (s.startsWith('strfry scan')) {
      const m = s.match(/strfry scan '([\s\S]*)'/);
      let filter = {};
      if (m) {
        try { filter = JSON.parse(m[1].replace(/'\\''/g, "'")); } catch {}
      }
      const evs = scanEvents(filter);
      const stdout = evs.map((e) => JSON.stringify(e)).join('\n') + (evs.length ? '\n' : '');
      setImmediate(() => cb && cb(null, stdout, ''));
      return { stdin: new EventEmitter() };
    }
    setImmediate(() => cb && cb(new Error(`Unexpected exec in E2E child: ${s}`), '', ''));
    return { stdin: new EventEmitter() };
  };
  const blocked = (name) => () => { throw new Error(`${name} is disabled in E2E child`); };
  for (const fn of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'execSync', 'fork']) {
    childProcess[fn] = blocked(fn);
  }
  globalThis.fetch = async (url) => { throw new Error(`Network fetch disabled in E2E child: ${url}`); };

  // Build real Express app with real route handlers
  const express = require(path.join(ROOT, 'node_modules/express'));
  const app = express();
  app.use(express.json({ limit: '16mb' }));
  app.use((req, _res, next) => {
    if (req.ip === '127.0.0.1' || req.connection?.remoteAddress === '127.0.0.1' || req.socket?.remoteAddress === '127.0.0.1') {
      req.localTrusted = true;
    }
    next();
  });

  const { registerFirmwareApiRoutes } = require(path.join(ROOT, 'src/api/firmware'));
  const { registerNormalizeRoutes } = require(path.join(ROOT, 'src/api/normalize'));
  const { registerTapestryKeyRoutes } = require(path.join(ROOT, 'src/api/tapestry-key'));
  const { queryPost } = require(path.join(ROOT, 'src/api/neo4j/queryPost'));
  const { handlePublishEvent } = require(path.join(ROOT, 'src/api/strfry/commands/publishEvent'));

  registerFirmwareApiRoutes(app);
  await registerNormalizeRoutes(app);
  registerTapestryKeyRoutes(app);
  app.post('/api/neo4j/query', queryPost);
  app.post('/api/strfry/publish', handlePublishEvent);
  app.get('/api/strfry/scan', (req, res) => {
    let filter = {};
    if (req.query.filter) {
      try { filter = JSON.parse(req.query.filter); } catch {}
    } else {
      if (req.query.kinds) filter.kinds = String(req.query.kinds).split(',').map(Number);
      if (req.query.authors) filter.authors = String(req.query.authors).split(',');
      if (req.query.d) filter['#d'] = [req.query.d];
    }
    res.json({ success: true, events: scanEvents(filter) });
  });
  app.get('/api/relay/external', (_req, res) => {
    res.json({ success: true, events: [] });
  });

  function dispatch(method, urlStr, body = {}, opts = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(urlStr, 'http://localhost');
      const req = {
        method: method.toUpperCase(),
        url: url.pathname + url.search,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        params: {},
        body: method.toUpperCase() === 'POST' ? body : {},
        headers: { 'content-type': 'application/json', ...(opts.headers || {}) },
        get: (h) => {
          const k = h.toLowerCase();
          return k === 'content-type' ? 'application/json' : (opts.headers || {})[k];
        },
        connection: { remoteAddress: '127.0.0.1' },
        socket: { remoteAddress: '127.0.0.1' },
        ip: '127.0.0.1',
        session: { authenticated: true, pubkey: OWNER_PUB },
        app,
      };
      const res = new EventEmitter();
      res.statusCode = 200;
      res.headersSent = false;
      res.writableFinished = false;
      res._headers = {};
      res.status = (c) => { res.statusCode = c; return res; };
      res.set = (k, v) => { res._headers[k] = v; return res; };
      res.setHeader = (k, v) => { res._headers[k] = v; return res; };
      res.getHeader = (k) => res._headers[k];
      res.json = (data) => {
        res.headersSent = true;
        res.writableFinished = true;
        res.emit('finish');
        resolve({ status: res.statusCode, body: data });
      };
      res.send = (data) => res.json(data);
      app.handle(req, res, (err) => {
        if (err) reject(err);
        else resolve({ status: 404, body: { success: false, error: `No route for ${method} ${urlStr}` } });
      });
    });
  }

  const installedFirmware = require(path.join(ROOT, 'src/lib/installedFirmware'));
  const recAddr = `39999:${TA_PUB}:installed-firmware`;

  // Stage initial state according to initialMode (reusing pre-installed stateFile when provided)
  if (spec.loadStateFile && fs.existsSync(spec.loadStateFile)) {
    const loaded = JSON.parse(fs.readFileSync(spec.loadStateFile, 'utf8'));
    fakeGraph.state = loaded.state;
    for (const ev of loaded.relayEvents || []) storeEvent(ev);
    for (const [k, v] of loaded.lmdbEntries || []) lmdb.set(k, v);
  }
  const viaOwner = { via: 'http', caller: { role: 'owner', pubkey: OWNER_PUB } };
  /** One operation's data, run as the owner; it throws when the operation refuses. */
  const operate = async (group, name, inputs) => {
    const { findOperation, callOperation } = require(path.join(ROOT, 'src/operations'));
    const r = await callOperation(findOperation(group, name), inputs, viaOwner);
    if (r.status !== 200 || !r.body?.success) throw new Error(`Setup ${group} ${name} failed: ${r.status} ${JSON.stringify(r.body).slice(0, 600)}`);
    return r.body.data;
  };
  let made = null;
  if (spec.initialMode === 'seed-only') {
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));
    installedFirmware.invalidate();
    const seedData = await operate('lifecycle', 'seed-firmware', {});
    installedFirmware.invalidate();
    if (spec.saveStateFile) {
      fs.writeFileSync(spec.saveStateFile, JSON.stringify({
        state: fakeGraph.state,
        relayEvents: [...relayById.values()],
        lmdbEntries: [...lmdb.entries()],
      }));
    }
    const hasRecord = fakeGraph.state.nodes.some((n) => n.props && n.props.uuid === recAddr);
    const snapshot = normalizeGraphSnapshot(fakeGraph.state);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    process.stdout.write(`\n@@RESULT@@${JSON.stringify({
      taPub: TA_PUB,
      status: 200,
      body: { success: true, data: seedData },
      hasRecord,
      snapshot,
      made: null,
      errorLogs: logs.filter((l) => l.startsWith('[error]') || l.includes('Error') || l.includes('failed')).slice(0, 20),
    })}\n`);
    return;
  }
  if (spec.initialMode === 'sets-with-no-event') {
    await operate('lifecycle', 'seed-firmware', {});
    installedFirmware.invalidate();
    const { handleConceptExportSet } = require(path.join(ROOT, 'src/api/concept/exportSet'));
    app.get('/api/concept/:handle/export-set', handleConceptExportSet);
    const at = (uuid) => fakeGraph.state.nodes.find((n) => n.props && n.props.uuid === uuid);
    const keyAt = (uuid) => at(uuid).props.tapestryKey;
    const exported = async (header) => {
      const from = scans.length;
      const r = await dispatch('GET', `/api/concept/${encodeURIComponent(header)}/export-set`);
      return { status: r.status, asked: scans.slice(from).flatMap((f) => f.ids).sort(), addresses: (r.body.events || []).map((e) => `${e.kind}:${e.pubkey}:${e.tags.find((t) => t[0] === 'd')[1]}`).sort() };
    };
    const seen = async (header, set) => ({
      sets: await runCypher(spec.queries.sets.split('${uuid}').join(header)),
      counts: (await runCypher(spec.queries.counts, { conceptUuid: header }))[0],
      setPage: set ? await runCypher(spec.queries.setPage.split('${decodedSetUuid}').join(set)) : null,
      exported: await exported(header),
    });
    /** Two sets, one in the other, with three members among them, under the concept at `header`; every one with no event. */
    const makeSets = async (header, superset) => {
      const outer = (await operate('graph', 'create-set', { parent: keyAt(superset), name: 'Outer Set' })).set;
      const inner = (await operate('graph', 'create-set', { parent: outer.tapestryKey, name: 'Inner Set' })).set;
      const members = [];
      for (const [name, set] of [['Member One', outer], ['Member Two', outer], ['Member Three', inner]]) {
        members.push((await operate('graph', 'create-element', { concept: keyAt(header), name, set: set.tapestryKey, tolerate: true })).element.address);
      }
      return { header, superset, outer: outer.address, inner: inner.address, members };
    };
    // A concept whose nodes all have events, made by the route that signs them.
    const concept = await dispatch('POST', '/api/normalize/create-concept', { name: 'survey', plural: 'surveys' });
    if (concept.status !== 200 || !concept.body?.success) throw new Error(`Setup create-concept failed: ${concept.status} ${JSON.stringify(concept.body).slice(0, 600)}`);
    const headerOf = fakeGraph.state.nodes.find((n) => n.labels.includes('ListHeader') && n.props.name === 'survey').props.uuid;
    const supersetOf = (header) => {
      const h = at(header);
      const link = fakeGraph.state.rels.find((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === h.eid);
      return fakeGraph.state.nodes.find((n) => n.eid === link.to).props.uuid;
    };
    const before = await seen(headerOf, null);
    const own = await makeSets(headerOf, supersetOf(headerOf));
    const after = await seen(headerOf, own.outer);
    // The same under a concept of firmware's, whose class thread an install works on.
    const firmwareHeader = `39998:${TA_PUB}:nostr-kind`;
    const firmware = await makeSets(firmwareHeader, supersetOf(firmwareHeader));
    made = { own, firmware, before, after, setHasId: at(own.outer).props.id !== undefined && at(own.outer).props.id !== null };
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: spec.safetyOn !== false } }));
    installedFirmware.invalidate();
  } else if (spec.initialMode !== 'empty') {
    if (!spec.loadStateFile) {
      // First run a clean install with safety off to establish a real installed graph
      fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));
      installedFirmware.invalidate();
      const initResp = await dispatch('POST', '/api/firmware/install', {});
      if (initResp.status !== 200 || !initResp.body?.success) {
        throw new Error(`Setup initial install failed: ${initResp.status} ${JSON.stringify(initResp.body).slice(0, 600)}`);
      }
    }
    if (spec.initialMode === 'edited-undo' || spec.initialMode === 'edited-keep') {
      // Make a real firmware edit via graph update-node (safety off) so _edits.js detects it!
      fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));
      installedFirmware.invalidate();
      const rover = fakeGraph.state.nodes.find((n) => n.props && typeof n.props.uuid === 'string' && n.props.uuid.startsWith(`39999:${TA_PUB}:rover-`));
      if (!rover) throw new Error('Setup: could not find firmware rover element');
      const { findOperation, callOperation } = require(path.join(ROOT, 'src/operations'));
      const updOp = findOperation('graph', 'update-node');
      const updRes = await callOperation(updOp, { node: rover.props.tapestryKey, name: 'Rover Local Edit', tolerate: true }, { via: 'http', caller: { role: 'owner', pubkey: OWNER_PUB } });
      if (updRes.status !== 200 || !updRes.body?.success) {
        throw new Error(`Setup edit failed: ${updRes.status} ${JSON.stringify(updRes.body)}`);
      }
    } else if (spec.initialMode === 'unlisted') {
      // Remove the installed-firmware node + its tags so firmwareState() === 'unlisted'
      const gone = new Set(fakeGraph.state.nodes.filter((n) => n.props && n.props.uuid === recAddr).map((n) => n.eid));
      for (const r of fakeGraph.state.rels) if (r.type === 'HAS_TAG' && gone.has(r.from)) gone.add(r.to);
      fakeGraph.state.nodes = fakeGraph.state.nodes.filter((n) => !gone.has(n.eid));
      fakeGraph.state.rels = fakeGraph.state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
    }
    // Now restore requested safety setting and invalidate reader cache
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: spec.safetyOn !== false } }));
    installedFirmware.invalidate();
  }

  // Run the actual POST /api/firmware/install under test
  const response = await dispatch('POST', '/api/firmware/install', spec.requestBody || {});
  if (spec.saveStateFile) {
    fs.writeFileSync(spec.saveStateFile, JSON.stringify({
      state: fakeGraph.state,
      relayEvents: [...relayById.values()],
      lmdbEntries: [...lmdb.entries()],
    }));
  }
  const hasRecord = fakeGraph.state.nodes.some((n) => n.props && n.props.uuid === recAddr);
  const snapshot = normalizeGraphSnapshot(fakeGraph.state);

  fs.rmSync(tmpDir, { recursive: true, force: true });
  process.stdout.write(`\n@@RESULT@@${JSON.stringify({
    taPub: TA_PUB,
    status: response.status,
    body: response.body,
    hasRecord,
    snapshot,
    made,
    errorLogs: logs.filter((l) => l.startsWith('[error]') || l.includes('Error') || l.includes('failed')).slice(0, 20),
  })}\n`);
}

main().catch((err) => {
  process.stdout.write(`\n@@RESULT@@${JSON.stringify({ error: String((err && err.stack) || err) })}\n`);
  process.exitCode = 1;
});
