'use strict';
/**
 * Streamable HTTP transport and OAuth 2.1 with NIP-07 consent (mcp-server #3).
 *   Story: engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md
 *   ADR:   engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md
 *   Plan:  engineering-team/stories/mcp-server/3-mcp-server-http-oauth.test-plan.md
 * L5 to L7 are story mcp-server #6's (engineering-team/stories/mcp-server/6-oversized-body-413-arrives.md;
 * plan 6-oversized-body-413-arrives.test-plan.md beside it).
 *
 * Stack-free contract suite. Starts throwaway test/helpers/externalCliServer.js children and drives
 * clients/mcp/bin/tapestry-mcp.js --http as child processes over loopback HTTP using @modelcontextprotocol/client
 * (Client, StreamableHTTPClientTransport) and fetch.
 *
 *   D1–D4  discovery (RFC 9728, RFC 8414), 401 Bearer challenge, Host check, allowed-pubkey default [AC2, AC4; ADR 0003 D2, D3]
 *   F1–F4  end-to-end SDK flows (dynamic registration, CIMD HTTPS), writes gating, consent denial   [AC1, AC3, AC4, AC6; ADR 0003 D1–D5]
 *   K1–K6  audience/resource binding, tampered/unknown token, expiry, refresh rotation, code replay,
 *          hash-only 0600 store                                                                     [AC5; ADR 0003 D4, D5]
 *   R1–R7  redirect URI, PKCE S256, allowed signer, the NIP-98 approval's binding, replay, expired code,
 *          registration validation                                                                  [AC3, AC4; ADR 0003 D3, D4, D6]
 *   A1–A4  no token passthrough audit, package pins & boundaries, startup config validation         [AC1, AC6; ADR 0003 D1, D5]
 *   C1–C4  consent page contents and headers, same-origin approval, approval vs instance sign-in,
 *          pending caps and expiry                                                                  [AC4, AC5; ADR 0003 D4, D6, D7]
 *   L1–L4  rate limits, body caps, registration bounds, grant cap                                   [AC5; ADR 0003 D3, D5, D7]
 *   L5–L7  a body over the cap gets its 413 every time: read and thrown away first, up to 10 s or 8 MiB [mcp-server #6 AC1–AC3]
 *   W1–W3  redirect allowlist at start-up, registration, metadata documents and authorize           [AC3; ADR 0003 D3]
 *   G1     grants list and revoke against a running server                                         [AC5; ADR 0003 D5]
 *   S1     FileOAuthStore passes the store contract (test/helpers/oauthStoreContract.js)            [AC5; ADR 0003 D4]
 *   T1–T3, U1  token gates in the endpoint and the token service                                    [AC5; ADR 0003 D4, D5]
 *   O1, D5, M3  foreign Origin, public Host only, pinned metadata document fetch                    [AC2, AC3; ADR 0003 D2, D3]
 *   P1–P6  one-time browser pairing, separate pairing code, cookie traps, list/revoke, issuer seam,
 *          and per-field NIP-98 pairing signature verification                                      [ADR 0006]
 *   E1–E2  per-caller rate limits, owner lane isolation under floods, anti-self-reset limiter,
 *          IPv6 /64 & /48 grouping, active-sign-in client eviction protection, proxy IP header rules [ADR 0006]
 *   E3–E10 CIMD deadline/cap/neg-cache & token code-first & IPv6 SSRF, loopback tunnel guard,
 *          name sanitization, fail-closed side files, code-replay race, CLI locks, max grant age,
 *          and revoke-then-refresh / CSRF / redirect-query / decision edge cases                    [ADR 0006]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const net = require('net');
const crypto = require('crypto');
const vm = require('vm');
const { spawn, execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { takeShare } = require('./helpers/suiteShares');

const ROOT = path.resolve(__dirname, '..');
const NL = '\n';
const MCP_DIR = path.join(ROOT, 'clients/mcp');
const BIN = path.join(MCP_DIR, 'bin/tapestry-mcp.js');
const PKG = path.join(MCP_DIR, 'package.json');
const README = path.join(MCP_DIR, 'README.md');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const REAL_CATALOG = path.join(ROOT, 'src/operations/catalog');
const SIGN_IN = ['/api/auth/verify-user', '/api/auth/login-user', '/api/auth/logout'];

const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256B64u = (s) => crypto.createHash('sha256').update(s).digest('base64url');
const randHex = (n = 24) => crypto.randomBytes(n).toString('hex');

const temps = [];
const children = [];
const closeables = [];

function tmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  temps.push(d);
  return d;
}

function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  return { sk, hex: Buffer.from(sk).toString('hex'), nsec: NT.nip19.nsecEncode(sk), pubkey, npub: NT.nip19.npubEncode(pubkey) };
}

const OWNER = makeKey();
const ADMIN = makeKey();
const STRANGER = makeKey();

/**
 * Sign a NIP-98 approval (kind 27235) of `body` (the exact text to be posted) for `url`, with `content` as the words.
 * `overrides` replace any field or tag, to build each refusal case.
 */
function signApproval(key, { url, body, content }, overrides = {}) {
  const tags = overrides.tags !== undefined ? overrides.tags : [
    ['u', overrides.u !== undefined ? overrides.u : url],
    ['method', overrides.method !== undefined ? overrides.method : 'POST'],
    ['payload', overrides.payload !== undefined ? overrides.payload : crypto.createHash('sha256').update(body).digest('hex')],
    ...(overrides.extraTags || []),
  ];
  const template = {
    kind: overrides.kind !== undefined ? overrides.kind : 27235,
    created_at: overrides.created_at !== undefined ? overrides.created_at : Math.floor(Date.now() / 1000),
    tags,
    content: overrides.content !== undefined ? overrides.content : content,
  };
  return NT.finalizeEvent(template, key.sk);
}

const nostrAuth = (event) => `Nostr ${Buffer.from(JSON.stringify(event)).toString('base64')}`;

function keyFile(k) {
  const f = path.join(tmp('tapestry-mcp-http-key-'), 'key');
  fs.writeFileSync(f, `${k.nsec}${NL}`, { mode: 0o600 });
  return f;
}

function newHome() {
  return path.join(tmp('tapestry-mcp-http-home-'), 'home');
}

function cleanEnv(extra = {}) {
  const out = { PATH: process.env.PATH || '', HOME: tmp('tapestry-mcp-http-h-') };
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null) out[k] = String(v);
  }
  return out;
}

let sdkCache = null;
async function loadSdk() {
  if (sdkCache) return sdkCache;
  const clientPkg = path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/client/package.json');
  if (!fs.existsSync(clientPkg)) {
    throw new Error('clients/mcp/node_modules is missing (@modelcontextprotocol/client not installed). Run: cd clients/mcp && npm ci');
  }
  const clientMod = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/client/dist/index.mjs')).href);
  sdkCache = {
    Client: clientMod.Client,
    StreamableHTTPClientTransport: clientMod.StreamableHTTPClientTransport,
    UnauthorizedError: clientMod.UnauthorizedError,
  };
  return sdkCache;
}

function fixtureCatalog(extra = {}) {
  const ref = show(REFUSAL);
  return {
    'graph/read-thing.js': `'use strict';
const { refusal } = require(${ref});
module.exports = {
  group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins',
  summary: 'Read a fixture item by id',
  description: 'Reads one fixture item by its id.',
  inputs: {
    id: { schema: { type: 'string', minLength: 1 }, required: true, description: 'Item id' },
  },
  result: { description: 'The item', schema: { type: 'object' } },
  refusals: [{ code: 'not-found', status: 404, when: 'missing' }],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph read-thing'] = (globalThis.__opsRuns['graph read-thing'] || 0) + 1;
    if (inputs.id === 'missing') throw refusal({ code: 'not-found', status: 404, message: 'No such item.' });
    return { id: inputs.id, kind: 'fixture-item' };
  },
};`,
    'graph/create-element.js': `'use strict';
module.exports = {
  group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
  summary: 'Create an element (fixture)',
  description: 'Fixture phase-1 create-element.',
  inputs: {
    concept: { schema: { type: 'string' }, required: true, description: 'Concept key' },
    name: { schema: { type: 'string' }, required: true, description: 'Element name' },
    tolerate: { schema: { type: 'boolean', default: false }, description: 'Tolerate misfits' },
  },
  result: { description: 'Created element', schema: { type: 'object' } },
  refusals: [],
  repeatKey: ['concept', 'name'],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph create-element'] = (globalThis.__opsRuns['graph create-element'] || 0) + 1;
    return { outcome: 'created', concept: inputs.concept, name: inputs.name, change: { id: 'chg-el-' + globalThis.__opsRuns['graph create-element'], at: new Date().toISOString() } };
  },
};`,
    'graph/create-concept.js': `'use strict';
module.exports = {
  group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins',
  summary: 'Create a concept (fixture)',
  description: 'Fixture phase-1 create-concept.',
  inputs: {
    name: { schema: { type: 'string' }, required: true, description: 'Concept name' },
  },
  result: { description: 'Created concept', schema: { type: 'object' } },
  refusals: [],
  repeatKey: ['name'],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph create-concept'] = (globalThis.__opsRuns['graph create-concept'] || 0) + 1;
    return { outcome: 'created', name: inputs.name, change: { id: 'chg-concept-' + globalThis.__opsRuns['graph create-concept'], at: new Date().toISOString() } };
  },
};`,
    'graph/add-relationship.js': `'use strict';
module.exports = {
  group: 'graph', name: 'add-relationship', kind: 'write', access: 'owner-and-admins',
  summary: 'Add a relationship (fixture)',
  description: 'Fixture phase-1 add-relationship.',
  inputs: {
    from: { schema: { type: 'string' }, required: true, description: 'Source' },
    to: { schema: { type: 'string' }, required: true, description: 'Target' },
  },
  result: { description: 'Added', schema: { type: 'object' } },
  refusals: [],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph add-relationship'] = (globalThis.__opsRuns['graph add-relationship'] || 0) + 1;
    return { outcome: 'added', from: inputs.from, to: inputs.to };
  },
};`,
    'graph/update-node.js': `'use strict';
module.exports = {
  group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
  summary: 'Update a node (fixture phase-2)',
  description: 'Fixture phase-2 update-node.',
  inputs: { node: { schema: { type: 'string' }, required: true, description: 'Node' } },
  result: { description: 'Updated', schema: { type: 'object' } },
  refusals: [],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph update-node'] = (globalThis.__opsRuns['graph update-node'] || 0) + 1;
    return { outcome: 'updated', node: inputs.node };
  },
};`,
    'graph/delete-node.js': `'use strict';
module.exports = {
  group: 'graph', name: 'delete-node', kind: 'write', access: 'owner-and-admins',
  summary: 'Delete a node (fixture never-offered)',
  description: 'Never offered over MCP.',
  inputs: { node: { schema: { type: 'string' }, required: true, description: 'Node' } },
  result: { description: 'Deleted', schema: { type: 'object' } },
  refusals: [],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph delete-node'] = (globalThis.__opsRuns['graph delete-node'] || 0) + 1;
    return { deleted: inputs.node };
  },
};`,
    'lifecycle/owner-thing.js': `'use strict';
module.exports = {
  group: 'lifecycle', name: 'owner-thing', kind: 'write', access: 'owner-only',
  summary: 'Owner-only lifecycle write',
  description: 'Never offered over MCP.',
  inputs: {},
  result: { description: 'Done', schema: { type: 'object' } },
  refusals: [],
  async run() { return { done: true }; },
};`,
    ...extra,
  };
}

function writeCatalog(files) {
  const dir = tmp('tapestry-mcp-http-cat-');
  for (const [rel, code] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, code);
  }
  return dir;
}

function startInstance(name, spec = {}) {
  const dir = tmp(`tapestry-mcp-http-inst-${name}-`);
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  const recordFile = path.join(dir, 'requests.jsonl');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(conf, [
    `BRAINSTORM_OWNER_PUBKEY=${OWNER.pubkey}`,
    'NEO4J_URI=bolt://127.0.0.1:1',
    'NEO4J_USER=neo4j',
    'NEO4J_PASSWORD=test',
    'REDIS_HOST=127.0.0.1',
    'REDIS_PORT=1',
  ].join(NL) + NL);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN.pubkey] }));
  fs.writeFileSync(recordFile, '');
  const catalogDir = spec.catalogDir || writeCatalog(spec.files || fixtureCatalog());
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir, recordFile }));
  const env = { ...process.env, BRAINSTORM_CONF_PATH: conf, TAPESTRY_SETTINGS_PATH: settings };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER, specFile], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(child);
    let out = '';
    let err = '';
    const timer = setTimeout(() => reject(new Error(`${name} instance timed out; stderr=${err}`)), 15000);
    child.stderr.on('data', (d) => { err += d; });
    child.stdout.on('data', (d) => {
      out += d;
      const m = out.match(/externalCliServer-ready\s+(\{[^\n]+\})/);
      if (!m) return;
      clearTimeout(timer);
      const { port, control } = JSON.parse(m[1]);
      const readAll = () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l));
      resolve({
        url: `http://127.0.0.1:${port}`,
        control: `http://127.0.0.1:${control}`,
        child,
        records: readAll,
        mark: () => readAll().length,
        since: (n) => readAll().slice(n),
      });
    });
    child.on('exit', (code) => { clearTimeout(timer); reject(new Error(`${name} exited early (${code}); stderr=${err}`)); });
  });
}

async function runsOf(inst, op) {
  const res = await fetch(`${inst.control}/runs`);
  const d = await res.json();
  return d[op] || 0;
}

function startMcpHttp(envExtra = {}, args = ['--http']) {
  return new Promise((resolve, reject) => {
    const env = cleanEnv({
      TAPESTRY_MCP_HOST: '127.0.0.1',
      TAPESTRY_MCP_PORT: '0',
      ...envExtra,
    });
    const proc = spawn(process.execPath, [BIN, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    children.push(proc);
    let stdout = '';
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { proc.kill('SIGKILL'); } catch { /* gone */ }
      reject(new Error(`tapestry-mcp --http did not listen within 10s; stdout=${show(stdout)} stderr=${show(stderr)}`));
    }, 10000);

    const checkReady = () => {
      const m = stderr.match(/listening on (https?:\/\/[^\s/]+)\/mcp/);
      if (!m || settled) return;
      settled = true;
      clearTimeout(timer);
      const origin = m[1];
      const close = () => new Promise((done) => {
        if (proc.exitCode !== null || proc.killed) { done(); return; }
        const t = setTimeout(() => { try { proc.kill('SIGKILL'); } catch { /* gone */ } done(); }, 3000);
        proc.once('exit', () => { clearTimeout(t); done(); });
        try { proc.kill('SIGTERM'); } catch { clearTimeout(t); done(); }
      });
      closeables.push(close);
      resolve({
        origin,
        mcpUrl: `${origin}/mcp`,
        home: env.TAPESTRY_HOME || null,
        storePath: env.TAPESTRY_MCP_OAUTH_STORE || null,
        proc,
        stdout: () => stdout,
        stderr: () => stderr,
        close,
      });
    };

    proc.stdout.on('data', (d) => { stdout += d; });
    proc.stderr.on('data', (d) => { stderr += d; checkReady(); });
    proc.on('exit', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`tapestry-mcp --http exited before listening (code ${code}); stdout=${show(stdout)} stderr=${show(stderr)}`));
    });
  });
}

function spawnMcpExpectExit(envExtra = {}, args = ['--http'], timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [BIN, ...args], {
      env: cleanEnv({ TAPESTRY_MCP_HOST: '127.0.0.1', TAPESTRY_MCP_PORT: '0', ...envExtra }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(proc);
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch { /* gone */ }
      reject(new Error(`tapestry-mcp did not exit within ${timeoutMs}ms; stderr=${show(stderr)}`));
    }, timeoutMs);
    proc.stdout.on('data', (d) => { stdout += d; });
    proc.stderr.on('data', (d) => { stderr += d; });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

/** Generate a throwaway self-signed loopback HTTPS certificate via openssl for CIMD tests. */
function makeLoopbackTls() {
  const dir = tmp('tapestry-mcp-http-tls-');
  const keyPath = path.join(dir, 'key.pem');
  const certPath = path.join(dir, 'cert.pem');
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
    '-keyout', keyPath, '-out', certPath,
    '-days', '1',
    '-subj', '/CN=127.0.0.1',
    '-addext', 'subjectAltName=IP:127.0.0.1,DNS:localhost,DNS:cimd.invalid',
  ], { stdio: 'pipe' });
  return {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
    certPath,
  };
}

/** Start a loopback HTTPS server hosting Client ID Metadata Documents. */
function startCimdServer(tls, redirectUri) {
  return new Promise((resolve, reject) => {
    const hits = [];
    const server = https.createServer({ key: tls.key, cert: tls.cert }, (req, res) => {
      hits.push(req.url);
      const addr = server.address();
      const base = `https://127.0.0.1:${addr.port}`;
      if (req.url === '/error-with-doc.json') {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ client_id: `${base}/error-with-doc.json`, client_name: 'Error', redirect_uris: [redirectUri], token_endpoint_auth_method: 'none' }));
        return;
      }
      if (req.url === '/client.json') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=60' });
        res.end(JSON.stringify({
          client_id: `${base}/client.json`,
          client_name: 'CIMD Loopback Client',
          redirect_uris: [redirectUri],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }));
        return;
      }
      if (req.url === '/bad-mismatch.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          client_id: `${base}/someone-else.json`,
          client_name: 'Mismatched Client',
          redirect_uris: [redirectUri],
          token_endpoint_auth_method: 'none',
        }));
        return;
      }
      if (req.url === '/big.json' || req.url === '/big-chunked.json') {
        const doc = JSON.stringify({ client_id: `${base}${req.url}`, client_name: 'Big', redirect_uris: [redirectUri], padding: 'x'.repeat(20000) });
        res.writeHead(200, req.url === '/big.json' ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(doc) } : { 'Content-Type': 'application/json' });
        res.end(doc);
        return;
      }
      if (req.url === '/bad.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"client_id": UPSTREAM-SECRET-TEXT');
        return;
      }
      if (req.url === '/outside.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ client_id: `${base}/outside.json`, client_name: 'Outside', redirect_uris: ['https://elsewhere.example/cb'], token_endpoint_auth_method: 'none' }));
        return;
      }
      if (req.url === '/redirect.json') {
        res.writeHead(302, { Location: `${base}/client.json` });
        res.end();
        return;
      }
      res.writeHead(404);
      res.end('UPSTREAM-SECRET-TEXT not found');
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const close = () => new Promise((done) => server.close(() => done()));
      closeables.push(close);
      resolve({
        base: `https://127.0.0.1:${addr.port}`,
        validUrl: `https://127.0.0.1:${addr.port}/client.json`,
        mismatchUrl: `https://127.0.0.1:${addr.port}/bad-mismatch.json`,
        redirectUrl: `https://127.0.0.1:${addr.port}/redirect.json`,
        hits,
        close,
      });
    });
    server.on('error', reject);
  });
}

/** Read the consent page's data block: the body to post, the words to sign and the URL. */
function parseConsentPage(html) {
  const m = html.match(/<script type="application\/json" id="consent-data">([^<]*)<\/script>/);
  if (!m) return { requestId: null, challenge: null, data: null };
  const data = JSON.parse(m[1]);
  return { requestId: data.body.request_id, challenge: data.body.challenge, csrf: data.body.csrf, data };
}

function mergeCookies(...parts) {
  return parts.map((p) => String(p || '').trim()).filter(Boolean).join('; ');
}

function runPair(args, envExtra = {}) {
  return new Promise((resolve) => {
    const proc = spawn(process.execPath, [BIN, 'pair', ...args], {
      env: cleanEnv(envExtra),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    proc.stdout.on('data', (d) => { out += d; });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => resolve({ code, out, err }));
  });
}

function listeningPortOf(proc) {
  const lsof = execFileSync('lsof', ['-nP', '-a', '-p', String(proc.pid), '-iTCP', '-sTCP:LISTEN'], { encoding: 'utf8' });
  const m = lsof.match(/127\.0\.0\.1:(\d+)/);
  assert(m, `could not find the listening port: ${lsof}`);
  return Number(m[1]);
}

/** Read the pairing page's data block: the body to post, the words to sign and the URL. */
function parsePairPage(html) {
  const m = html.match(/<script type="application\/json" id="pair-data">([^<]*)<\/script>/);
  if (!m) return { requestId: null, challenge: null, csrf: null, data: null };
  const data = JSON.parse(m[1]);
  return { requestId: data.body.request_id, challenge: data.body.challenge, csrf: data.body.csrf, data };
}

/** GET a one-time pairing URL; returns status, html, parsed data and the per-request pairing CSRF cookie. */
async function openPairPage(pairUrl, { hostHeader, rawPort, headers = {} } = {}) {
  const u = new URL(pairUrl);
  if (hostHeader) {
    const r = await rawHttpRequest(`http://127.0.0.1:${rawPort}`, `${u.pathname}${u.search}`, {
      method: 'GET',
      headers: { Host: hostHeader, ...headers },
    });
    const sc = Array.isArray(r.headers['set-cookie']) ? r.headers['set-cookie'][0] : (r.headers['set-cookie'] || '');
    return { status: r.status, headers: r.headers, html: r.body, setCookie: sc, cookie: sc.split(';')[0], ...parsePairPage(r.body) };
  }
  const res = await fetch(pairUrl, { redirect: 'manual', headers });
  const html = await res.text();
  const sc = res.headers.get('set-cookie') || '';
  return { status: res.status, headers: res.headers, html, setCookie: sc, cookie: sc.split(';')[0], ...parsePairPage(html) };
}

/** POST a signed pairing request for `pairPage` using `key` (NIP-07 NIP-98 kind 27235). */
async function submitPair(origin, pairPage, key = OWNER, opts = {}) {
  const baseBody = {
    ...pairPage.data.body,
    ...(opts.code !== undefined ? { pairing_code: opts.code } : {}),
    ...(opts.body || {}),
    ...(opts.bodyMerge || {}),
  };
  const body = JSON.stringify(baseBody);
  const signedBody = opts.signedBody !== undefined ? opts.signedBody : body;
  const content = opts.content !== undefined ? opts.content : pairPage.data.content;
  const event = opts.rawEvent || signApproval(key, { url: pairPage.data.url, body: signedBody, content }, opts.event || {});
  const authHeader = opts.auth !== undefined ? (opts.auth || null) : nostrAuth(event);
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Origin: origin,
    Cookie: pairPage.cookie,
    Authorization: authHeader,
    ...(opts.headers || {}),
  };
  for (const [k, v] of Object.entries(headers)) if (v === null) delete headers[k];
  if (opts.hostHeader) {
    const r = await rawHttpRequest(`http://127.0.0.1:${opts.rawPort}`, '/oauth/pair', {
      method: 'POST',
      headers: { Host: opts.hostHeader, ...headers },
      body,
    });
    const sc = Array.isArray(r.headers['set-cookie']) ? r.headers['set-cookie'][0] : (r.headers['set-cookie'] || '');
    let json = null;
    try { json = JSON.parse(r.body); } catch { /* not json */ }
    return { status: r.status, json, text: r.body, event, body, headers: r.headers, setCookie: sc, cookie: sc.split(';')[0] };
  }
  const res = await fetch(`${origin}/oauth/pair`, { method: 'POST', headers, body, redirect: 'manual' });
  const text = await res.text();
  const sc = res.headers.get('set-cookie') || '';
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, event, body, headers: res.headers, setCookie: sc, cookie: sc.split(';')[0] };
}

/** Issue a one-time pairing link with `tapestry-mcp pair --json`, open its page, and complete NIP-07 POST pairing. */
async function pairBrowser(mcp, { label, ttl, publicUrl, hostHeader, rawPort, key = OWNER, headers = {} } = {}) {
  const cliEnv = {};
  if (mcp.home) cliEnv.TAPESTRY_HOME = mcp.home;
  if (mcp.storePath) cliEnv.TAPESTRY_MCP_OAUTH_STORE = mcp.storePath;
  const args = ['--json'];
  if (label) args.push('--label', label);
  if (ttl !== undefined) args.push('--ttl', String(ttl));
  if (publicUrl) args.push('--public-url', publicUrl);
  const res = await runPair(args, cliEnv);
  assert(res.code === 0, `tapestry-mcp pair --json failed: ${show(res)}`);
  const info = JSON.parse(res.out);
  assert(info.url && info.id && typeof info.code === 'string' && /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(info.code),
    `pair --json must return id, url, and formatted pairing code: ${show(info)}`);
  const plainCode = info.code.replace(/-/g, '');
  assert(!info.url.includes(info.code) && !info.url.toUpperCase().includes(plainCode),
    `pairing code must never appear in the pairing URL: ${info.url}`);
  const u = new URL(info.url);
  const port = hostHeader ? (rawPort || listeningPortOf(mcp.proc)) : undefined;
  const page = await openPairPage(info.url, { hostHeader, rawPort: port, headers });
  assert(page.status === 200 && page.data, `GET /oauth/pair must return 200 challenge page; got ${page.status}: ${page.html}`);
  assert(!/tapestry_mcp_pair=/.test(page.setCookie), `GET /oauth/pair must NOT set the pairing cookie; got ${page.setCookie}`);
  assert(!page.html.includes(info.code) && !page.html.toUpperCase().includes(plainCode),
    'GET /oauth/pair HTML must never echo the pairing code');
  const post = await submitPair(u.origin, page, key, { code: info.code, hostHeader, rawPort: port, headers });
  assert(post.status === 200 && post.json && post.json.paired === true, `POST /oauth/pair failed (${post.status}): ${post.text}`);
  assert(post.cookie, `POST /oauth/pair must set a pairing cookie; got ${show(post.headers)}`);
  return {
    ...info,
    browserId: post.json.browser_id,
    cookie: post.cookie,
    setCookie: post.setCookie,
    html: page.html,
    headers: post.headers,
    page,
    post,
    token: u.searchParams.get('token'),
  };
}

/** GET an authorize URL; returns status, html, parsed data and the per-request cookie it set. */
async function openConsent(authUrl, { pairCookie, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  const merged = mergeCookies(pairCookie, reqHeaders.Cookie);
  if (merged) reqHeaders.Cookie = merged;
  const res = await fetch(authUrl, { redirect: 'manual', headers: reqHeaders });
  const html = await res.text();
  const setCookie = res.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0];
  return { status: res.status, headers: res.headers, html, cookie, setCookie, pairCookie: pairCookie || '', ...parseConsentPage(html) };
}

/**
 * POST an approval for `page` signed by `key`, the way the page's own script does. `opts.body` changes posted fields,
 * `opts.event` changes the signed event, `opts.headers` changes or drops headers (null drops), `opts.rawEvent` posts a
 * prepared event as is.
 */
async function approveConsent(origin, page, key, opts = {}) {
  const extraBody = { ...(opts.body || {}) };
  if (opts.approvedWrites !== undefined && extraBody.approved_writes === undefined) {
    extraBody.approved_writes = opts.approvedWrites;
  }
  const body = JSON.stringify({ ...page.data.body, ...extraBody });
  const signedBody = opts.signedBody !== undefined ? opts.signedBody : body;
  const chosenContent = (opts.approvedWrites && page.data.contentByMode && page.data.contentByMode[opts.approvedWrites])
    ? page.data.contentByMode[opts.approvedWrites]
    : page.data.content;
  const event = opts.rawEvent || signApproval(key, { url: page.data.url, body: signedBody, content: chosenContent }, opts.event || {});
  const pairCookie = opts.pairCookie !== undefined ? opts.pairCookie : page.pairCookie;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Origin: origin,
    Cookie: mergeCookies(pairCookie, page.cookie),
    Authorization: nostrAuth(event),
    ...(opts.headers || {}),
  };
  for (const [k, v] of Object.entries(headers)) if (v === null) delete headers[k];
  const res = await fetch(`${origin}/oauth/authorize`, { method: 'POST', headers, body, redirect: 'manual' });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, event, body, headers: res.headers };
}

/** POST a denial for `page`. */
async function denyConsent(origin, page, opts = {}) {
  const pairCookie = opts.pairCookie !== undefined ? opts.pairCookie : page.pairCookie;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Origin: origin,
    Cookie: mergeCookies(pairCookie, page.cookie),
    ...(opts.headers || {}),
  };
  for (const [k, v] of Object.entries(headers)) if (v === null) delete headers[k];
  const res = await fetch(`${origin}/oauth/authorize`, {
    method: 'POST', headers, body: JSON.stringify({ request_id: page.requestId, decision: 'deny', csrf: page.csrf, ...(opts.body || {}) }),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text };
}

/** Build an authorize URL for a registered client. */
function authorizeUrl(origin, { clientId, redirectUri = 'http://127.0.0.1:43210/callback', verifier = 'v'.repeat(43), scope = 'mcp offline_access', state = randHex(8), resource = `${origin}/mcp`, extra = {} }) {
  const u = new URL(`${origin}/oauth/authorize`);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('client_id', clientId);
  u.searchParams.set('redirect_uri', redirectUri);
  if (scope !== null) u.searchParams.set('scope', scope);
  u.searchParams.set('state', state);
  u.searchParams.set('code_challenge', sha256B64u(verifier));
  u.searchParams.set('code_challenge_method', 'S256');
  if (resource !== null) u.searchParams.set('resource', resource);
  for (const [k, v] of Object.entries(extra)) {
    if (v === null) u.searchParams.delete(k); else u.searchParams.set(k, v);
  }
  return u;
}

/** Minimal OAuthClientProvider for driving @modelcontextprotocol/client in tests. */
function makeSdkAuthProvider({ redirectUri, clientName = 'SDK Test Client', clientMetadataUrl = undefined }) {
  const state = {
    clientInfo: undefined,
    tokens: undefined,
    codeVerifier: '',
    discoveryState: undefined,
    lastAuthorizationUrl: null,
    stateValue: randHex(16),
  };
  const provider = {
    get redirectUrl() { return redirectUri; },
    clientMetadataUrl,
    get clientMetadata() {
      return {
        client_name: clientName,
        redirect_uris: [redirectUri],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
      };
    },
    state() { return state.stateValue; },
    clientInformation() { return state.clientInfo; },
    saveClientInformation(info) { state.clientInfo = info; },
    tokens() { return state.tokens; },
    saveTokens(t) { state.tokens = t; },
    redirectToAuthorization(url) { state.lastAuthorizationUrl = url; },
    saveCodeVerifier(v) { state.codeVerifier = v; },
    codeVerifier() { return state.codeVerifier; },
    discoveryState() { return state.discoveryState; },
    saveDiscoveryState(s) { state.discoveryState = s; },
    invalidateCredentials(scope) {
      if (scope === 'all' || scope === 'tokens') state.tokens = undefined;
      if (scope === 'all' || scope === 'client') state.clientInfo = undefined;
      if (scope === 'all' || scope === 'discovery') state.discoveryState = undefined;
    },
  };
  return { provider, state };
}

/** Register a client via POST /oauth/register. */
async function registerClient(origin, overrides = {}) {
  const body = {
    client_name: 'Direct OAuth Client',
    redirect_uris: ['http://127.0.0.1:43210/callback'],
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    ...overrides,
  };
  const res = await fetch(`${origin}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

/** Perform a direct OAuth authorize + NIP-07 consent + token exchange, returning every artifact for assertions. */
async function directAuthorizeAndExchange(origin, {
  clientId,
  redirectUri = 'http://127.0.0.1:43210/callback',
  scope = 'mcp offline_access',
  resource = `${origin}/mcp`,
  signerKey = OWNER,
  stateParam = randHex(12),
  pairCookie = '',
  approvedWrites = undefined,
}) {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = sha256B64u(verifier);
  const authUrl = new URL(`${origin}/oauth/authorize`);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', scope);
  authUrl.searchParams.set('state', stateParam);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  if (resource !== null) authUrl.searchParams.set('resource', resource);

  const page = await openConsent(authUrl, { pairCookie });
  const html = page.html;
  assert(page.status === 200, `expected 200 consent page; got ${page.status}: ${html}`);
  const parsed = page;
  assert(parsed.requestId && parsed.challenge, `consent page must expose request_id and challenge; html=${html.slice(0, 400)}`);

  const approved = await approveConsent(origin, page, signerKey, approvedWrites !== undefined ? { approvedWrites } : {});
  const signedEvent = approved.event;
  assert(approved.status === 200, `expected 200 approve response; got ${approved.status}: ${approved.text}`);
  const approveBody = approved.json;
  assert(typeof approveBody.redirect_to === 'string', `expected redirect_to; got ${show(approveBody)}`);
  const cbUrl = new URL(approveBody.redirect_to);
  assert(cbUrl.searchParams.get('iss') === origin, `expected iss=${origin}; got ${cbUrl.searchParams.get('iss')}`);
  assert(cbUrl.searchParams.get('state') === stateParam, 'state must round-trip');
  const code = cbUrl.searchParams.get('code');
  assert(code, `expected authorization code in ${approveBody.redirect_to}`);

  const tokParams = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    code_verifier: verifier,
  });
  if (resource !== null) tokParams.set('resource', resource);

  const tokRes = await fetch(`${origin}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokParams.toString(),
  });
  const tokens = await tokRes.json();
  assert(tokRes.status === 200, `expected 200 token response; got ${tokRes.status}: ${show(tokens)}`);
  return { verifier, code, tokens, signedEvent, consentHtml: html, requestId: parsed.requestId, challenge: parsed.challenge, page };
}

/** Raw HTTP request with custom Host header (fetch forbids overriding Host). */
function rawHttpRequest(origin, reqPath, { method = 'POST', headers = {}, body = '' } = {}) {
  const u = new URL(origin);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: u.hostname,
      port: Number(u.port),
      path: reqPath,
      method,
      headers,
    }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// ── Shared instances started in setup() ──────────────────────────────────────────────────────────────────────────

let INST;
let REAL;
let ADMIN_KEY_FILE;
let OWNER_KEY_FILE;
let TLS;

async function setup() {
  ADMIN_KEY_FILE = keyFile(ADMIN);
  OWNER_KEY_FILE = keyFile(OWNER);
  TLS = makeLoopbackTls();
  [INST, REAL] = await Promise.all([
    startInstance('fixture', { files: fixtureCatalog() }),
    startInstance('real', { catalogDir: REAL_CATALOG }),
  ]);
}

// ── D: Discovery & challenges (AC2, AC4; ADR 0003 D2, D3) ────────────────────────────────────────────────────────

test('D1: unauthenticated /mcp returns 401 naming PRM, and PRM names resource & authorization server (AC2; ADR 0003 D2)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const res = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(res.status === 401, `expected 401 on unsigned /mcp; got ${res.status}`);
    const www = res.headers.get('www-authenticate') || '';
    assert(/^Bearer\b/i.test(www), `expected Bearer challenge; got ${show(www)}`);
    const m = www.match(/resource_metadata="([^"]+)"/);
    assert(m, `WWW-Authenticate must carry resource_metadata; got ${show(www)}`);
    assert(m[1] === `${mcp.origin}/.well-known/oauth-protected-resource/mcp`, `unexpected PRM URL: ${m[1]}`);

    const prmRes = await fetch(m[1]);
    assert(prmRes.status === 200, `PRM fetch failed: ${prmRes.status}`);
    const prm = await prmRes.json();
    assert(prm.resource === mcp.mcpUrl, `PRM resource must be ${mcp.mcpUrl}; got ${show(prm.resource)}`);
    assert(Array.isArray(prm.authorization_servers) && prm.authorization_servers.includes(mcp.origin),
      `PRM authorization_servers must include ${mcp.origin}; got ${show(prm.authorization_servers)}`);
    assert(Array.isArray(prm.bearer_methods_supported) && prm.bearer_methods_supported.includes('header'),
      `PRM bearer_methods_supported must include header; got ${show(prm.bearer_methods_supported)}`);
    assert(Array.isArray(prm.scopes_supported) && prm.scopes_supported.includes('mcp') && !prm.scopes_supported.includes('offline_access'),
      `PRM scopes_supported must list mcp and omit offline_access; got ${show(prm.scopes_supported)}`);

    // Root fallback well-known path serves the same PRM
    const rootPrmRes = await fetch(`${mcp.origin}/.well-known/oauth-protected-resource`);
    assert(rootPrmRes.status === 200, `root PRM fallback must return 200; got ${rootPrmRes.status}`);
    const rootPrm = await rootPrmRes.json();
    assert(rootPrm.resource === prm.resource, 'root PRM must match path-specific PRM');
  } finally {
    await mcp.close();
  }
});

test('D2: RFC 8414 authorization server metadata advertises S256, CIMD, registration, iss and offline_access (AC2; ADR 0003 D2)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.npub, // also checks npub decoding
  });
  try {
    const res = await fetch(`${mcp.origin}/.well-known/oauth-authorization-server`);
    assert(res.status === 200, `AS metadata failed: ${res.status}`);
    const as = await res.json();
    assert(as.issuer === mcp.origin, `issuer must be ${mcp.origin}; got ${show(as.issuer)}`);
    assert(as.authorization_endpoint === `${mcp.origin}/oauth/authorize`, `bad authorization_endpoint: ${show(as.authorization_endpoint)}`);
    assert(as.token_endpoint === `${mcp.origin}/oauth/token`, `bad token_endpoint: ${show(as.token_endpoint)}`);
    assert(as.registration_endpoint === `${mcp.origin}/oauth/register`, `bad registration_endpoint: ${show(as.registration_endpoint)}`);
    assert(Array.isArray(as.code_challenge_methods_supported) && as.code_challenge_methods_supported.length === 1 && as.code_challenge_methods_supported[0] === 'S256',
      `code_challenge_methods_supported must be ["S256"]; got ${show(as.code_challenge_methods_supported)}`);
    assert(as.client_id_metadata_document_supported === true, 'must advertise client_id_metadata_document_supported: true');
    assert(as.authorization_response_iss_parameter_supported === true, 'must advertise authorization_response_iss_parameter_supported: true');
    assert(Array.isArray(as.scopes_supported) && as.scopes_supported.includes('mcp') && as.scopes_supported.includes('offline_access'),
      `AS scopes_supported must include mcp and offline_access; got ${show(as.scopes_supported)}`);
    assert(Array.isArray(as.grant_types_supported) && as.grant_types_supported.includes('authorization_code') && as.grant_types_supported.includes('refresh_token'),
      `bad grant_types_supported: ${show(as.grant_types_supported)}`);
    assert(Array.isArray(as.token_endpoint_auth_methods_supported) && as.token_endpoint_auth_methods_supported.includes('none'),
      `bad token_endpoint_auth_methods_supported: ${show(as.token_endpoint_auth_methods_supported)}`);
  } finally {
    await mcp.close();
  }
});

test('D3: Host header mismatch is refused (DNS rebinding guard) and unknown routes return 404 (AC2; ADR 0003 D2)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const badHost = await rawHttpRequest(mcp.origin, '/mcp', {
      method: 'POST',
      headers: { Host: 'evil.example:9999', 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert(badHost.status === 403, `expected 403 on mismatched Host header; got ${badHost.status}`);

    const notFound = await fetch(`${mcp.origin}/no-such-route`);
    assert(notFound.status === 404, `expected 404 on unknown route; got ${notFound.status}`);
  } finally {
    await mcp.close();
  }
});

test('D4: allowed consent pubkey defaults to owner when signed in as owner, and fails fast as admin without config (AC4; ADR 0003 D3)', async () => {
  // Signed in as admin without TAPESTRY_MCP_ALLOWED_PUBKEYS -> fail fast
  const adminRes = await spawnMcpExpectExit({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
  });
  assert(adminRes.code !== 0, `admin key without TAPESTRY_MCP_ALLOWED_PUBKEYS must fail fast; exited ${adminRes.code}`);
  assert(/TAPESTRY_MCP_ALLOWED_PUBKEYS/i.test(adminRes.stderr), `stderr must name TAPESTRY_MCP_ALLOWED_PUBKEYS; got ${show(adminRes.stderr)}`);

  // Signed in as owner without TAPESTRY_MCP_ALLOWED_PUBKEYS -> admits owner key by default
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: OWNER_KEY_FILE,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    assert(reg.status === 201, `register failed: ${reg.status}`);
    const auth = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      signerKey: OWNER,
      pairCookie: pair.cookie,
    });
    assert(auth.tokens.access_token, 'owner should be admitted by default when server runs with owner key');
  } finally {
    await mcp.close();
  }
});

// ── F: Full OAuth + MCP flows with @modelcontextprotocol/client (AC1, AC3, AC4, AC6) ─────────────────────────────

test('F1: full end-to-end flow with @modelcontextprotocol/client via dynamic registration, PKCE S256 and NIP-07 consent (AC1–AC6)', async () => {
  const { Client, StreamableHTTPClientTransport, UnauthorizedError } = await loadSdk();
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const redirectUri = 'http://127.0.0.1:43211/callback';
    const { provider, state } = makeSdkAuthProvider({ redirectUri, clientName: 'SDK Dynamic Client' });
    const transport1 = new StreamableHTTPClientTransport(new URL(mcp.mcpUrl), { authProvider: provider });
    const client1 = new Client({ name: 'test-http-dynamic', version: '1.0.0' });

    let caught = null;
    try {
      await client1.connect(transport1);
    } catch (e) {
      caught = e;
    }
    assert(caught && (caught instanceof UnauthorizedError || /unauthorized/i.test(caught.message)),
      `expected UnauthorizedError before consent; got ${caught}`);
    assert(state.lastAuthorizationUrl instanceof URL, 'SDK client must redirect to authorization_endpoint');
    assert(state.clientInfo && state.clientInfo.client_id, 'SDK client must dynamically register a client_id');
    assert(state.lastAuthorizationUrl.searchParams.get('code_challenge_method') === 'S256', 'SDK client must use S256');

    // Fetch consent page and verify client name & redirect host are shown
    const pair = await pairBrowser(mcp);
    const page = await openConsent(state.lastAuthorizationUrl, { pairCookie: pair.cookie });
    assert(page.status === 200, `consent page returned ${page.status}`);
    const html = page.html;
    assert(html.includes('SDK Dynamic Client'), 'consent page must show client_name');
    assert(html.includes('127.0.0.1:43211'), 'consent page must show redirect URI host');
    assert(page.requestId && page.challenge, 'consent page must expose request_id and challenge');

    // Approve with a NIP-98 (kind 27235) event signed by the allowed key
    const approved = await approveConsent(mcp.origin, page, OWNER);
    assert(approved.status === 200, `approve failed: ${approved.status} ${approved.text}`);
    const { redirect_to } = approved.json;
    const cb = new URL(redirect_to);
    assert(cb.origin + cb.pathname === redirectUri, `unexpected callback redirect: ${redirect_to}`);
    assert(cb.searchParams.get('state') === state.stateValue, 'state mismatch');
    assert(cb.searchParams.get('iss') === mcp.origin, `iss must equal ${mcp.origin}; got ${cb.searchParams.get('iss')}`);

    // Complete token exchange through SDK transport (verifies iss + PKCE + resource)
    await transport1.finishAuth(cb.searchParams);
    assert(state.tokens && state.tokens.access_token && state.tokens.refresh_token,
      `expected access_token and refresh_token saved by SDK; got ${show(state.tokens)}`);
    await client1.close().catch(() => {});

    // Connect authenticated SDK Client and exercise MCP tools/list & tools/call
    const transport2 = new StreamableHTTPClientTransport(new URL(mcp.mcpUrl), { authProvider: provider });
    const client2 = new Client({ name: 'test-http-dynamic', version: '1.0.0' });
    try {
      await client2.connect(transport2);
      const { tools } = await client2.listTools();
      assert(tools.length === 1 && tools[0].name === 'graph_read_thing',
        `default HTTP mode must offer reads only (graph_read_thing); got ${show(tools.map((t) => t.name))}`);
      const res = await client2.callTool({ name: 'graph_read_thing', arguments: { id: 'hello-http' } });
      assert(!res.isError, `graph_read_thing errored: ${show(res)}`);
      const body = JSON.parse(res.content[0].text);
      assert(body.success === true && body.data.id === 'hello-http', `unexpected read result: ${show(body)}`);
    } finally {
      await client2.close();
    }
  } finally {
    await mcp.close();
  }
});

test('F2: full end-to-end flow with @modelcontextprotocol/client via HTTPS Client ID Metadata Document, plus CIMD validation & SSRF guard (AC3, AC6)', async () => {
  const { Client, StreamableHTTPClientTransport, UnauthorizedError } = await loadSdk();
  const redirectUri = 'http://127.0.0.1:43212/callback';
  const cimd = await startCimdServer(TLS, redirectUri);

  // Server WITH loopback CIMD opt-in and test CA cert
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: '1',
    NODE_EXTRA_CA_CERTS: TLS.certPath,
  });
  // Second server WITHOUT loopback CIMD opt-in (default SSRF protection)
  const mcpStrict = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    NODE_EXTRA_CA_CERTS: TLS.certPath,
  });
  try {
    const pair = await pairBrowser(mcp);
    const pairStrict = await pairBrowser(mcpStrict);
    // 1. Default server must refuse loopback CIMD URL (SSRF protection)
    const ssrfUrl = new URL(`${mcpStrict.origin}/oauth/authorize`);
    ssrfUrl.searchParams.set('response_type', 'code');
    ssrfUrl.searchParams.set('client_id', cimd.validUrl);
    ssrfUrl.searchParams.set('redirect_uri', redirectUri);
    ssrfUrl.searchParams.set('code_challenge', sha256B64u('a'.repeat(43)));
    ssrfUrl.searchParams.set('code_challenge_method', 'S256');
    const ssrfRes = await fetch(ssrfUrl, { redirect: 'manual', headers: { Cookie: pairStrict.cookie } });
    assert(ssrfRes.status === 400, `SSRF guard must refuse loopback CIMD by default with 400; got ${ssrfRes.status}`);

    // 2. CIMD with mismatched client_id inside JSON or redirect must be refused 400
    for (const badCid of [cimd.mismatchUrl, cimd.redirectUrl]) {
      const badUrl = new URL(`${mcp.origin}/oauth/authorize`);
      badUrl.searchParams.set('response_type', 'code');
      badUrl.searchParams.set('client_id', badCid);
      badUrl.searchParams.set('redirect_uri', redirectUri);
      badUrl.searchParams.set('code_challenge', sha256B64u('b'.repeat(43)));
      badUrl.searchParams.set('code_challenge_method', 'S256');
      const r = await fetch(badUrl, { redirect: 'manual', headers: { Cookie: pair.cookie } });
      assert(r.status === 400, `invalid CIMD (${badCid}) must be refused 400; got ${r.status}`);
    }

    // 3. Full SDK Client flow using clientMetadataUrl (no dynamic registration!)
    const { provider, state } = makeSdkAuthProvider({
      redirectUri,
      clientName: 'CIMD Loopback Client',
      clientMetadataUrl: cimd.validUrl,
    });
    const transport1 = new StreamableHTTPClientTransport(new URL(mcp.mcpUrl), { authProvider: provider });
    const client1 = new Client({ name: 'test-http-cimd', version: '1.0.0' });
    let caught = null;
    try { await client1.connect(transport1); } catch (e) { caught = e; }
    assert(caught && (caught instanceof UnauthorizedError || /unauthorized/i.test(caught.message)), `expected UnauthorizedError; got ${caught}`);
    assert(state.lastAuthorizationUrl.searchParams.get('client_id') === cimd.validUrl,
      `SDK must use clientMetadataUrl as client_id; got ${state.lastAuthorizationUrl.searchParams.get('client_id')}`);

    const page = await openConsent(state.lastAuthorizationUrl, { pairCookie: pair.cookie });
    assert(page.status === 200, `CIMD consent page returned ${page.status}`);
    assert(page.html.includes('CIMD Loopback Client'), 'consent page must render client_name fetched from CIMD');
    const approved = await approveConsent(mcp.origin, page, OWNER);
    assert(approved.status === 200, `CIMD approve failed: ${approved.status} ${approved.text}`);
    const { redirect_to } = approved.json;
    await transport1.finishAuth(new URL(redirect_to).searchParams);
    await client1.close().catch(() => {});

    const transport2 = new StreamableHTTPClientTransport(new URL(mcp.mcpUrl), { authProvider: provider });
    const client2 = new Client({ name: 'test-http-cimd', version: '1.0.0' });
    try {
      await client2.connect(transport2);
      const { tools } = await client2.listTools();
      assert(tools.some((t) => t.name === 'graph_read_thing'), 'CIMD client should list tools');
      const res = await client2.callTool({ name: 'graph_read_thing', arguments: { id: 'cimd-ok' } });
      assert(!res.isError, `CIMD tool call failed: ${show(res)}`);
      assert(JSON.parse(res.content[0].text).data.id === 'cimd-ok', 'CIMD tool call should return fixture data');
    } finally {
      await client2.close();
    }
  } finally {
    await mcp.close();
    await mcpStrict.close();
    await cimd.close();
  }
});

test('F3: phase-2 writes over HTTP are refused at start-up, and off/unset HTTP servers offer reads only (AC1; ADR 0003, ADR 0007)', async () => {
  const r = await spawnMcpExpectExit({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-2',
  });
  assert(r.code === 2 && /TAPESTRY_MCP_WRITES=phase-2 is refused over HTTP/.test(r.stderr) && /Decisions for the owner/.test(r.stderr),
    `writes=phase-2 over HTTP must stop the server naming the open decision; got ${show(r)}`);
  assert(!/listening on/.test(r.stderr), 'must stop before it listens');
  const off = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'off',
  });
  try {
    const pair = await pairBrowser(off);
    const reg = await registerClient(off.origin);
    const { tokens } = await directAuthorizeAndExchange(off.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    const mark = INST.mark();
    const res = await fetch(off.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_element', arguments: { concept: 'c1', name: 'E1' } } }),
    });
    const text = await res.text();
    assert(res.status === 200 && /tool-not-offered/.test(text), `a write over HTTP must be refused as not offered; got ${res.status} ${text}`);
    assert(!INST.since(mark).some((q) => /create-element/.test(q.path)), 'a refused write must not reach the instance');
  } finally {
    await off.close();
  }
});

test('F4: consent denial redirects with error=access_denied, state and iss without issuing a code (AC4; ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const redirectUri = 'http://127.0.0.1:43213/callback';
    const reg = await registerClient(mcp.origin, { redirect_uris: [redirectUri] });
    const authUrl = new URL(`${mcp.origin}/oauth/authorize`);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', reg.data.client_id);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('state', 'deny-state-1');
    authUrl.searchParams.set('code_challenge', sha256B64u('c'.repeat(43)));
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('resource', mcp.mcpUrl);

    const pair = await pairBrowser(mcp);
    const page = await openConsent(authUrl, { pairCookie: pair.cookie });
    const denied = await denyConsent(mcp.origin, page);
    assert(denied.status === 200, `expected 200 deny JSON; got ${denied.status} ${denied.text}`);
    const { redirect_to } = denied.json;
    const cb = new URL(redirect_to);
    assert(cb.searchParams.get('error') === 'access_denied', `expected access_denied; got ${redirect_to}`);
    assert(cb.searchParams.get('state') === 'deny-state-1', 'state must round-trip on deny');
    assert(cb.searchParams.get('iss') === mcp.origin, 'iss must be present on error redirect');
    assert(!cb.searchParams.get('code'), 'no code on deny');
  } finally {
    await mcp.close();
  }
});

// ── K: Tokens, audience binding, expiry, rotation & store (AC5; ADR 0003 D4, D5) ─────────────────────────────────

test('K1: token audience binding refuses wrong resource, token from second server, and mismatched-resource token in shared store (AC5; ADR 0003 D2, D5)', async () => {
  const sharedStore = path.join(tmp('tapestry-mcp-http-shared-'), 'mcp-oauth.json');
  const mcpA = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: sharedStore,
  });
  const mcpOther = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  let mcpBShared = null;
  try {
    const pairA = await pairBrowser(mcpA);
    const regA = await registerClient(mcpA.origin);

    // (a) Wrong resource on /oauth/authorize -> 400 page, no redirect
    const badResUrl = new URL(`${mcpA.origin}/oauth/authorize`);
    badResUrl.searchParams.set('response_type', 'code');
    badResUrl.searchParams.set('client_id', regA.data.client_id);
    badResUrl.searchParams.set('redirect_uri', 'http://127.0.0.1:43210/callback');
    badResUrl.searchParams.set('state', 's-bad-res');
    badResUrl.searchParams.set('code_challenge', sha256B64u('d'.repeat(43)));
    badResUrl.searchParams.set('code_challenge_method', 'S256');
    badResUrl.searchParams.set('resource', 'https://other.example/mcp');
    const badAuth = await fetch(badResUrl, { redirect: 'manual', headers: { Cookie: pairA.cookie } });
    assert(badAuth.status === 400 && !badAuth.headers.get('location'), `wrong resource on authorize must be refused on a page, not redirected; got ${badAuth.status}`);
    assert(/must be/.test(await badAuth.text()), 'the page must say which resource is expected');

    // Mint a valid token on Server A (written to sharedStore with resource = mcpA.mcpUrl)
    const { tokens: tokA } = await directAuthorizeAndExchange(mcpA.origin, { clientId: regA.data.client_id, pairCookie: pairA.cookie });

    // Confirm token works on Server A
    const okA = await fetch(mcpA.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokA.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(okA.status === 200, `token from Server A must work on Server A; got ${okA.status}`);

    // (b) Token from Server A presented to an independent second server instance -> 401
    const rejOther = await fetch(mcpOther.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokA.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(rejOther.status === 401, `second server instance must refuse Server A token with 401; got ${rejOther.status}`);
    assert(/resource_metadata=/.test(rejOther.headers.get('www-authenticate') || ''), '401 must include resource_metadata');

    // (c) Start Server B at a DIFFERENT origin/resource reading the SAME store file containing Server A's token hash:
    //     only the explicit audience/resource check prevents acceptance!
    mcpBShared = await startMcpHttp({
      TAPESTRY_INSTANCE: INST.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: sharedStore,
    });
    const rejAudience = await fetch(mcpBShared.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokA.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(rejAudience.status === 401, `audience check must refuse token issued for ${mcpA.mcpUrl} on ${mcpBShared.mcpUrl}; got ${rejAudience.status}`);
  } finally {
    await mcpA.close();
    await mcpOther.close();
    if (mcpBShared) await mcpBShared.close();
  }
});

test('K2: tampered and unknown Bearer tokens are refused with 401 and WWW-Authenticate (AC5; ADR 0003 D2)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    const last = tokens.access_token.slice(-1);
    const tampered = tokens.access_token.slice(0, -1) + (last === 'A' ? 'B' : 'A');

    for (const bad of [tampered, 'completely-unknown-token-value']) {
      const res = await fetch(mcp.mcpUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${bad}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      });
      assert(res.status === 401, `expected 401 for bad token; got ${res.status}`);
      const www = res.headers.get('www-authenticate') || '';
      assert(/invalid_token/.test(www) && /resource_metadata=/.test(www), `bad WWW-Authenticate: ${show(www)}`);
    }
  } finally {
    await mcp.close();
  }
});

test('K3: expired access token receives 401 with WWW-Authenticate (AC5; ADR 0003 D5)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC: '1',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    assert(tokens.expires_in === 1, `expected expires_in=1; got ${tokens.expires_in}`);

    const before = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(before.status === 200, `fresh token should work; got ${before.status}`);

    await sleep(1250);
    const after = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    });
    assert(after.status === 401, `expired token must return 401; got ${after.status}`);
    assert(/resource_metadata=/.test(after.headers.get('www-authenticate') || ''), 'expired 401 must carry resource_metadata');
  } finally {
    await mcp.close();
  }
});

test('K4: refresh token rotates to a new pair; old refresh token fails and revokes the grant (AC5; ADR 0003 D5)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { tokens: pair1 } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    assert(pair1.refresh_token, 'expected refresh_token when offline_access granted');

    // Rotate once
    const rot1Res = await fetch(`${mcp.origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: pair1.refresh_token,
        client_id: reg.data.client_id,
        resource: mcp.mcpUrl,
      }).toString(),
    });
    const rot1Text = await rot1Res.text();
    assert(rot1Res.status === 200, `refresh rotation failed: ${rot1Res.status} ${rot1Text}`);
    const pair2 = JSON.parse(rot1Text);
    assert(pair2.access_token && pair2.access_token !== pair1.access_token, 'refresh must mint a new access_token');
    assert(pair2.refresh_token && pair2.refresh_token !== pair1.refresh_token, 'refresh must rotate refresh_token');

    // New access token works
    const ok2 = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pair2.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(ok2.status === 200, `rotated access token must work; got ${ok2.status}`);

    // Reusing old refresh token MUST fail AND revoke the grant
    const reuseRes = await fetch(`${mcp.origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: pair1.refresh_token,
        client_id: reg.data.client_id,
      }).toString(),
    });
    assert(reuseRes.status === 400, `reusing old refresh token must return 400; got ${reuseRes.status}`);
    const reuseBody = await reuseRes.json();
    assert(reuseBody.error === 'invalid_grant', `expected invalid_grant; got ${show(reuseBody)}`);

    // Grant revocation check: pair2's access token AND pair2's refresh token must now be rejected
    const revokedAccess = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pair2.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    });
    assert(revokedAccess.status === 401, `revoked grant access token must return 401; got ${revokedAccess.status}`);

    const revokedRefresh = await fetch(`${mcp.origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: pair2.refresh_token,
        client_id: reg.data.client_id,
      }).toString(),
    });
    assert(revokedRefresh.status === 400, `revoked grant refresh token must return 400; got ${revokedRefresh.status}`);
  } finally {
    await mcp.close();
  }
});

test('K5: replaying a used authorization code is refused and revokes the grant (AC5; OAuth 2.1 §4.1.2)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { code, verifier, tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });

    // Replay the authorization code
    const replay = await fetch(`${mcp.origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: 'http://127.0.0.1:43210/callback',
        client_id: reg.data.client_id,
        code_verifier: verifier,
        resource: mcp.mcpUrl,
      }).toString(),
    });
    assert(replay.status === 400, `replaying used code must return 400; got ${replay.status}`);
    assert((await replay.json()).error === 'invalid_grant', 'expected invalid_grant on code replay');

    // Token minted from the replayed code must be revoked
    const after = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    assert(after.status === 401, `access token from replayed code must be revoked (401); got ${after.status}`);
  } finally {
    await mcp.close();
  }
});

test('K6: OAuth store file is mode 0600 (dir 0700) and stores zero plaintext codes, tokens or event ids (AC5; ADR 0003 D4)', async () => {
  const home = newHome();
  const storePath = path.join(home, 'mcp-oauth.json');
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: home,
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp, { label: 'Owner Browser' });
    const reg = await registerClient(mcp.origin);
    const { code, tokens, signedEvent } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });

    assert(fs.existsSync(storePath), `expected OAuth store file at ${storePath}`);
    const pairInbox = `${path.resolve(storePath)}.pair-tokens.json`;
    assert(fs.existsSync(pairInbox), `expected pairing inbox file at ${pairInbox}`);
    if (process.platform !== 'win32') {
      const fileMode = fs.statSync(storePath).mode & 0o777;
      const inboxMode = fs.statSync(pairInbox).mode & 0o777;
      const dirMode = fs.statSync(path.dirname(storePath)).mode & 0o777;
      assert((fileMode & 0o077) === 0, `store file must be readable only by owner (0600); got 0${fileMode.toString(8)}`);
      assert((inboxMode & 0o077) === 0, `pair inbox file must be 0600; got 0${inboxMode.toString(8)}`);
      assert((dirMode & 0o077) === 0, `store directory must be 0700; got 0${dirMode.toString(8)}`);
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    const rawInbox = fs.readFileSync(pairInbox, 'utf8');
    const cookieVal = pair.cookie.split('=').slice(1).join('=');
    assert(!raw.includes(code), 'store file must NOT contain plaintext authorization code');
    assert(!raw.includes(tokens.access_token), 'store file must NOT contain plaintext access_token');
    assert(!raw.includes(tokens.refresh_token), 'store file must NOT contain plaintext refresh_token');
    assert(!raw.includes(signedEvent.id), 'store file must NOT contain plaintext consent event id');
    assert(!raw.includes(pair.post.event.id), 'store file must NOT contain plaintext pairing event id');
    assert(!raw.includes(pair.token) && !rawInbox.includes(pair.token), 'disk files must NOT contain plaintext pairing link token');
    const plainCode = pair.code.replace(/-/g, '');
    const unsaltedCodeHash = crypto.createHash('sha256').update(plainCode).digest('hex');
    assert(!raw.includes(pair.code) && !rawInbox.includes(pair.code)
      && !raw.toUpperCase().includes(plainCode) && !rawInbox.toUpperCase().includes(plainCode),
      'disk files must NOT contain plaintext pairing code');
    assert(!raw.includes(unsaltedCodeHash) && !rawInbox.includes(unsaltedCodeHash),
      'disk files must bind codeHash to the link token rather than storing an unsalted SHA-256 of the pairing code');
    assert(!raw.includes(cookieVal) && !rawInbox.includes(cookieVal), 'disk files must NOT contain plaintext pairing cookie value');
    // Verify hashes ARE persisted
    const parsed = JSON.parse(raw);
    assert(parsed.version === 3, `expected store version 3; got ${show(parsed.version)}`);
    assert(Object.keys(parsed.accessTokens || {}).length >= 1, 'expected hashed access token in store');
    const grants = Object.values(parsed.grants || {});
    assert(grants.length === 1 && /^[0-9a-f]{64}$/.test(grants[0].refreshHash), `expected one grant holding a hashed refresh token; got ${show(grants)}`);
    const browsers = Object.values(parsed.pairedBrowsers || {});
    assert(browsers.length === 1 && /^[0-9a-f]{64}$/.test(browsers[0].cookieHash) && browsers[0].pubkey === OWNER.pubkey,
      `expected one paired browser holding a hashed cookie and owner pubkey; got ${show(browsers)}`);
  } finally {
    await mcp.close();
  }
});

// ── R: Authorization, PKCE & consent refusals (AC3, AC4; ADR 0003 D3, D4) ────────────────────────────────────────

test('R1: wrong or unregistered redirect_uri and unknown client_id are refused 400 without redirecting (AC3; ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { redirect_uris: ['http://127.0.0.1:43210/callback'] });
    const badCases = [
      ['unknown-client-id', 'http://127.0.0.1:43210/callback'],
      [reg.data.client_id, 'http://127.0.0.1:43210/callback/extra'],
      [reg.data.client_id, 'http://127.0.0.1:43210/callback?x=1'],
      [reg.data.client_id, 'http://127.0.0.1:43299/callback'],
      [reg.data.client_id, 'https://evil.example/callback'],
      [reg.data.client_id, ''],
    ];
    for (const [cid, uri] of badCases) {
      const u = new URL(`${mcp.origin}/oauth/authorize`);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('client_id', cid);
      if (uri) u.searchParams.set('redirect_uri', uri);
      u.searchParams.set('code_challenge', sha256B64u('e'.repeat(43)));
      u.searchParams.set('code_challenge_method', 'S256');
      const r = await fetch(u, { redirect: 'manual', headers: { Cookie: pair.cookie } });
      assert(r.status === 400, `bad client/redirect (${cid}, ${uri}) must return 400 directly, not redirect; got ${r.status}`);
      assert(!r.headers.get('location'), 'must not send Location header on invalid client_id or redirect_uri');
    }
  } finally {
    await mcp.close();
  }
});

test('R2: missing or plain PKCE on authorize and wrong code_verifier on token are each refused (AC3; ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const redirectUri = 'http://127.0.0.1:43210/callback';
    const reg = await registerClient(mcp.origin, { redirect_uris: [redirectUri] });

    // Missing code_challenge, missing method, and plain method -> 400 page, never a redirect
    const badPkceParams = [
      {},
      { code_challenge: sha256B64u('f'.repeat(43)) },
      { code_challenge: 'f'.repeat(43), code_challenge_method: 'plain' },
    ];
    for (const extra of badPkceParams) {
      const u = new URL(`${mcp.origin}/oauth/authorize`);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('client_id', reg.data.client_id);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('state', 'pkce-s');
      u.searchParams.set('resource', mcp.mcpUrl);
      for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
      const r = await fetch(u, { redirect: 'manual', headers: { Cookie: pair.cookie } });
      assert(r.status === 400 && !r.headers.get('location'), `bad PKCE (${show(extra)}) must be refused on a page, not redirected; got ${r.status}`);
    }

    // Valid authorize, then WRONG code_verifier at /oauth/token -> 400 invalid_grant
    const realVerifier = crypto.randomBytes(32).toString('base64url');
    const wrongVerifier = crypto.randomBytes(32).toString('base64url');
    const authUrl = new URL(`${mcp.origin}/oauth/authorize`);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('client_id', reg.data.client_id);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('code_challenge', sha256B64u(realVerifier));
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('resource', mcp.mcpUrl);

    const approve = await approveConsent(mcp.origin, await openConsent(authUrl, { pairCookie: pair.cookie }), OWNER);
    const code = new URL(approve.json.redirect_to).searchParams.get('code');

    const badTok = await fetch(`${mcp.origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: reg.data.client_id,
        code_verifier: wrongVerifier,
        resource: mcp.mcpUrl,
      }).toString(),
    });
    assert(badTok.status === 400, `wrong PKCE code_verifier must return 400; got ${badTok.status}`);
    assert((await badTok.json()).error === 'invalid_grant', 'expected invalid_grant on PKCE mismatch');
  } finally {
    await mcp.close();
  }
});

test('R3: consent signed by a Nostr key not in TAPESTRY_MCP_ALLOWED_PUBKEYS is refused (AC4; ADR 0003 D3, D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const u = new URL(`${mcp.origin}/oauth/authorize`);
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('client_id', reg.data.client_id);
    u.searchParams.set('redirect_uri', 'http://127.0.0.1:43210/callback');
    u.searchParams.set('code_challenge', sha256B64u('g'.repeat(43)));
    u.searchParams.set('code_challenge_method', 'S256');
    u.searchParams.set('resource', mcp.mcpUrl);

    const res = await approveConsent(mcp.origin, await openConsent(u, { pairCookie: pair.cookie }), STRANGER);
    assert(res.status === 403, `non-allowed signer pubkey must be refused 403; got ${res.status}`);
    const body = res.json;
    assert(!body.redirect_to || !String(body.redirect_to).includes('code='), 'must not issue a code for non-allowed pubkey');
  } finally {
    await mcp.close();
  }
});

test('R4: approval events that are not bound to this request, client, redirect, URL, body, words and time are refused, each alone (AC4; ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_RATE_LIMITS: 'consent=500,authorize=500',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const fresh = () => openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    const now = Math.floor(Date.now() / 1000);
    const cases = [
      ['bad signature', async (page) => {
        const ev = signApproval(OWNER, { url: page.data.url, body: JSON.stringify(page.data.body), content: page.data.content });
        ev.sig = (ev.sig[0] === '0' ? '1' : '0') + ev.sig.slice(1);
        return approveConsent(mcp.origin, page, OWNER, { rawEvent: ev });
      }],
      ['kind 22242 (the sign-in kind)', (page) => approveConsent(mcp.origin, page, OWNER, { event: { kind: 22242 } })],
      ['kind 1', (page) => approveConsent(mcp.origin, page, OWNER, { event: { kind: 1 } })],
      ['a challenge tag added', (page) => approveConsent(mcp.origin, page, OWNER, { event: { extraTags: [['challenge', page.challenge]] } })],
      ['u for another server', (page) => approveConsent(mcp.origin, page, OWNER, { event: { u: 'https://evil.example/oauth/authorize' } })],
      ['u for another path', (page) => approveConsent(mcp.origin, page, OWNER, { event: { u: `${mcp.origin}/oauth/token` } })],
      ['two u tags', (page) => approveConsent(mcp.origin, page, OWNER, { event: { extraTags: [['u', page.data.url]] } })],
      ['method GET', (page) => approveConsent(mcp.origin, page, OWNER, { event: { method: 'GET' } })],
      ['payload of another body', (page) => approveConsent(mcp.origin, page, OWNER, { signedBody: '{"other":1}' })],
      ['no payload tag', (page) => approveConsent(mcp.origin, page, OWNER, { event: { tags: [['u', page.data.url], ['method', 'POST']] } })],
      ['other words', (page) => approveConsent(mcp.origin, page, OWNER, { event: { content: 'Tapestry authentication' } })],
      ['signed 2 minutes ago', (page) => approveConsent(mcp.origin, page, OWNER, { event: { created_at: now - 120 } })],
      ['signed 2 minutes ahead', (page) => approveConsent(mcp.origin, page, OWNER, { event: { created_at: now + 120 } })],
      ['body for another challenge', (page) => approveConsent(mcp.origin, page, OWNER, { body: { challenge: 'f'.repeat(64) } })],
      ['body for another client', (page) => approveConsent(mcp.origin, page, OWNER, { body: { client_id: 'mcp_client_other' } })],
      ['body for another redirect', (page) => approveConsent(mcp.origin, page, OWNER, { body: { redirect_uri: 'https://evil.example/cb' } })],
      ['body for another scope', (page) => approveConsent(mcp.origin, page, OWNER, { body: { scope: 'mcp' } })],
      ['body for another resource', (page) => approveConsent(mcp.origin, page, OWNER, { body: { resource: 'https://evil.example/mcp' } })],
      ['no Authorization header', (page) => approveConsent(mcp.origin, page, OWNER, { headers: { Authorization: null } })],
      ['event in the body instead of the header', async (page) => {
        const ev = signApproval(OWNER, { url: page.data.url, body: JSON.stringify(page.data.body), content: page.data.content });
        return approveConsent(mcp.origin, page, OWNER, { body: { event: ev }, headers: { Authorization: null } });
      }],
    ];
    for (const [label, run] of cases) {
      const page = await fresh();
      assert(page.status === 200, `${label}: consent page failed ${page.status}`);
      const res = await run(page);
      assert(res.status === 400 || res.status === 403, `${label}: expected 400/403; got ${res.status} ${res.text}`);
      assert(!(res.json && res.json.redirect_to), `${label}: no redirect_to may be issued`);
      // The request is used up by the attempt: the right signature cannot follow on the same request.
      const after = await approveConsent(mcp.origin, page, OWNER);
      assert(after.status === 400, `${label}: the request must be spent after one attempt; got ${after.status}`);
    }
    // And the right event on a fresh request works, so each refusal above is that one field.
    const ok = await approveConsent(mcp.origin, await fresh(), OWNER);
    assert(ok.status === 200 && /code=/.test(ok.json.redirect_to), `a well-formed approval must pass; got ${ok.status} ${ok.text}`);
  } finally {
    await mcp.close();
  }
});

test('R5: a signed approval is single use: replay on the same or a new request is refused, and parallel posts of one signature yield one code (AC4; ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { signedEvent, page } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });

    const rSame = await approveConsent(mcp.origin, page, OWNER, { rawEvent: signedEvent });
    assert(rSame.status === 400 || rSame.status === 403, `replaying consent on same request_id must fail; got ${rSame.status}`);

    const page2 = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    assert(page2.challenge !== page.challenge, 'each authorize request must issue a fresh unique challenge');
    const rFresh = await approveConsent(mcp.origin, page2, OWNER, { rawEvent: signedEvent, body: page.data.body });
    assert(rFresh.status === 400 || rFresh.status === 403, `replaying consent on new request must fail; got ${rFresh.status}`);

    const page3 = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    const body = JSON.stringify(page3.data.body);
    const ev = signApproval(OWNER, { url: page3.data.url, body, content: page3.data.content });
    const results = await Promise.all(Array.from({ length: 10 }, () => approveConsent(mcp.origin, page3, OWNER, { rawEvent: ev })));
    const codes = results.filter((r) => r.status === 200);
    assert(codes.length === 1, `ten parallel posts of one approval must give one code; got ${show(results.map((r) => r.status))}`);
  } finally {
    await mcp.close();
  }
});

test('R6: expired authorization code is refused with 400 invalid_grant (AC5; ADR 0003 D5)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_AUTH_CODE_TTL_SEC: '1',
  });
  try {
    const pair = await pairBrowser(mcp);
    const redirectUri = 'http://127.0.0.1:43210/callback';
    const reg = await registerClient(mcp.origin, { redirect_uris: [redirectUri] });
    const verifier = crypto.randomBytes(32).toString('base64url');
    const u = new URL(`${mcp.origin}/oauth/authorize`);
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('client_id', reg.data.client_id);
    u.searchParams.set('redirect_uri', redirectUri);
    u.searchParams.set('code_challenge', sha256B64u(verifier));
    u.searchParams.set('code_challenge_method', 'S256');
    u.searchParams.set('resource', mcp.mcpUrl);
    const approve = await approveConsent(mcp.origin, await openConsent(u, { pairCookie: pair.cookie }), OWNER);
    const code = new URL(approve.json.redirect_to).searchParams.get('code');

    await sleep(1250);
    const tokRes = await fetch(`${mcp.origin}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: reg.data.client_id,
        code_verifier: verifier,
        resource: mcp.mcpUrl,
      }).toString(),
    });
    assert(tokRes.status === 400, `expired code must return 400; got ${tokRes.status}`);
    assert((await tokRes.json()).error === 'invalid_grant', 'expected invalid_grant on expired code');
  } finally {
    await mcp.close();
  }
});

test('R7: dynamic registration rejects unsafe redirect URIs and unsupported auth methods (AC3; RFC 7591)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const bad1 = await registerClient(mcp.origin, { redirect_uris: ['javascript:alert(1)'] });
    assert(bad1.status === 400 && bad1.data.error === 'invalid_redirect_uri', `expected invalid_redirect_uri; got ${bad1.status} ${show(bad1.data)}`);

    const bad2 = await registerClient(mcp.origin, { redirect_uris: ['https://app.example/cb#frag'] });
    assert(bad2.status === 400 && bad2.data.error === 'invalid_redirect_uri', `expected invalid_redirect_uri for fragment; got ${bad2.status}`);

    const bad3 = await registerClient(mcp.origin, { token_endpoint_auth_method: 'client_secret_basic' });
    assert(bad3.status === 400 && bad3.data.error === 'invalid_client_metadata', `expected invalid_client_metadata; got ${bad3.status}`);
  } finally {
    await mcp.close();
  }
});

// ── A: No token passthrough, pins & boundaries, startup validation (AC1, AC6) ────────────────────────────────────

test('A1: no request to the Tapestry instance carries any client Bearer token or Authorization header (AC6; ADR 0003 D5)', async () => {
  const { Client, StreamableHTTPClientTransport } = await loadSdk();
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const pair = await pairBrowser(mcp);
    const mark = INST.mark();
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });

    const client = new Client({ name: 'test-no-passthrough', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(mcp.mcpUrl), {
      authProvider: { token: async () => tokens.access_token },
    });
    try {
      await client.connect(transport);
      await client.listTools();
      await client.callTool({ name: 'graph_read_thing', arguments: { id: 'audit-1' } });
    } finally {
      await client.close();
    }

    const records = INST.since(mark);
    assert(records.length > 0, 'expected upstream requests recorded on instance');
    for (const r of records) {
      assert(SIGN_IN.includes(r.path) || r.path.startsWith('/api/tapestry/'),
        `unexpected upstream path: ${r.method} ${r.path}`);
      assert(!r.headers.authorization, `upstream request MUST NOT carry Authorization header; got ${show(r.headers.authorization)} on ${r.path}`);
      const serialized = JSON.stringify(r);
      assert(!serialized.includes(tokens.access_token), 'upstream request must never contain client access_token');
      assert(!serialized.includes(tokens.refresh_token), 'upstream request must never contain client refresh_token');
    }
  } finally {
    await mcp.close();
  }
});

test('A2: package pins @modelcontextprotocol/node@2.1.3, transport boundary holds, and README covers HTTP/OAuth (AC1, AC6; ADR 0003 D1)', () => {
  const pkg = JSON.parse(fs.readFileSync(PKG, 'utf8'));
  assert(pkg.dependencies && pkg.dependencies['@modelcontextprotocol/node'] === '2.1.3',
    `@modelcontextprotocol/node must be pinned to 2.1.3; got ${show(pkg.dependencies)}`);

  const httpSrc = fs.readFileSync(path.join(MCP_DIR, 'src/http.js'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(MCP_DIR, 'src/server.js'), 'utf8');
  assert(!/stdio/.test(httpSrc), 'src/http.js must not import or reference src/stdio.js');
  assert(!/['"]\.\/(stdio|http)/.test(serverSrc), 'src/server.js must stay transport-agnostic');

  const readme = fs.readFileSync(README, 'utf8');
  for (const re of [/--http|TAPESTRY_MCP_TRANSPORT/, /\/mcp/, /OAuth 2\.1/i, /NIP-07|22242/, /TAPESTRY_MCP_ALLOWED_PUBKEYS/, /TAPESTRY_MCP_PUBLIC_URL/]) {
    assert(re.test(readme), `clients/mcp/README.md must document ${re}`);
  }
});

test('A3: invalid transport, non-loopback bind without HTTPS public URL, and bad allowed pubkeys fail fast (AC1, AC4)', async () => {
  const badTransport = await spawnMcpExpectExit({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_TRANSPORT: 'websockets',
  }, []);
  assert(badTransport.code !== 0 && /stdio|http/i.test(badTransport.stderr), `bad transport should fail fast: ${show(badTransport)}`);

  const badPub = await spawnMcpExpectExit({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    // Signed in as the owner, so the owner default can't answer for a parser that skipped the bad entry.
    TAPESTRY_KEY_FILE: OWNER_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: 'not-a-pubkey',
  });
  assert(badPub.code === 2 && /must contain 64-char hex pubkeys or npub1/.test(badPub.stderr) && /'not-a-pubkey'/.test(badPub.stderr),
    `a bad allowed pubkey must stop the server with the parser's own message: ${show(badPub)}`);

  const badNonLoopback = await spawnMcpExpectExit({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_HOST: '0.0.0.0',
  });
  assert(badNonLoopback.code !== 0 && /TAPESTRY_MCP_PUBLIC_URL/i.test(badNonLoopback.stderr),
    `non-loopback bind without TAPESTRY_MCP_PUBLIC_URL should fail fast: ${show(badNonLoopback)}`);
});

test('A4: every HTTP start-up setting the server cannot use stops it before it listens, with exit 2 and a message naming the setting (AC1, AC4)', async () => {
  const base = { TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: OWNER_KEY_FILE };
  const cases = [
    ['an unknown option', {}, ['--http', '--bogus'], /Unknown option '--bogus'/],
    ['a public URL with a path', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com/mcp' }, null, /origin without path, query or fragment/],
    ['a public URL with a query', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com/?a=1' }, null, /origin without path, query or fragment/],
    ['an http public URL off loopback', { TAPESTRY_MCP_PUBLIC_URL: 'http://mcp.example.com' }, null, /must use https:\/\//],
    ['a public URL that is no URL', { TAPESTRY_MCP_PUBLIC_URL: 'not a url' }, null, /TAPESTRY_MCP_PUBLIC_URL must be a valid URL/],
    ['a bad hex pubkey beside a good one', { TAPESTRY_MCP_ALLOWED_PUBKEYS: `${OWNER.pubkey},abc123` }, null, /invalid entry 'abc123'/],
    ['a bad npub', { TAPESTRY_MCP_ALLOWED_PUBKEYS: 'npub1qqqqqqqq' }, null, /contains an invalid npub/],
    ['a zero TTL', { TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC: '0' }, null, /TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC must be a positive number/],
    ['a negative TTL', { TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC: '-5' }, null, /TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC must be a positive number/],
    ['a TTL that is no number', { TAPESTRY_MCP_AUTH_CODE_TTL_SEC: 'soon' }, null, /TAPESTRY_MCP_AUTH_CODE_TTL_SEC must be a positive number/],
    ['a port past 65535', { TAPESTRY_MCP_PORT: '70000' }, null, /TAPESTRY_MCP_PORT must be an integer between 0 and 65535/],
    ['a port that is no number', { TAPESTRY_MCP_PORT: 'eighty' }, null, /TAPESTRY_MCP_PORT must be an integer between 0 and 65535/],
    ['a port in exponent form', { TAPESTRY_MCP_PORT: '1e3' }, null, /TAPESTRY_MCP_PORT must be an integer between 0 and 65535/],
    ['a port in hex', { TAPESTRY_MCP_PORT: '0x50' }, null, /TAPESTRY_MCP_PORT must be an integer between 0 and 65535/],
    ['a boolean that is neither', { TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: 'maybe' }, null, /Invalid boolean value 'maybe'/],
    ['invalid web pairing setting', { TAPESTRY_MCP_WEB_PAIRING: 'maybe' }, null, /TAPESTRY_MCP_WEB_PAIRING/],
    ['invalid owner page setting', { TAPESTRY_MCP_OWNER_PAGE: 'maybe' }, null, /TAPESTRY_MCP_OWNER_PAGE/],
    ['web pairing on without owner page', { TAPESTRY_MCP_WEB_PAIRING: 'on' }, null, /TAPESTRY_MCP_OWNER_PAGE/],
    ['web pairing on with owner page explicitly off', { TAPESTRY_MCP_WEB_PAIRING: 'on', TAPESTRY_MCP_OWNER_PAGE: 'off' }, null, /TAPESTRY_MCP_OWNER_PAGE/],
    ['phase-2 writes over HTTP', { TAPESTRY_MCP_WRITES: 'phase-2' }, null, /TAPESTRY_MCP_WRITES=phase-2 is refused over HTTP/],
    ['invalid HTTP phase-2 switch', { TAPESTRY_MCP_HTTP_PHASE_2: 'yes' }, null, /TAPESTRY_MCP_HTTP_PHASE_2/],
    ['HTTP phase-2 switch without phase-2 writes', { TAPESTRY_MCP_WRITES: 'phase-1', TAPESTRY_MCP_HTTP_PHASE_2: 'on' }, null, /TAPESTRY_MCP_HTTP_PHASE_2=on requires TAPESTRY_MCP_WRITES=phase-2/],
    ['a zero write rate limit', { TAPESTRY_MCP_WRITE_RATE_LIMIT: '0' }, null, /TAPESTRY_MCP_WRITE_RATE_LIMIT must be a whole number of at least 1/],
    ['a public URL with no redirect allowlist', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com' }, null, /requires TAPESTRY_MCP_ALLOWED_REDIRECT_URIS/],
    ['a redirect allowlist entry that is no redirect', { TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'javascript:alert(1)' }, null, /invalid redirect URI/],
    ['a rate limit for no route', { TAPESTRY_MCP_RATE_LIMITS: 'everything=5' }, null, /TAPESTRY_MCP_RATE_LIMITS: unknown route 'everything'/],
    ['a zero rate limit', { TAPESTRY_MCP_RATE_LIMITS: 'token=0' }, null, /TAPESTRY_MCP_RATE_LIMITS token must be a whole number of at least 1/],
    ['a store cap that is no number', { TAPESTRY_MCP_MAX_CLIENTS: 'many' }, null, /TAPESTRY_MCP_MAX_CLIENTS must be a whole number of at least 1/],
    ['a bad pair link TTL', { TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '0' }, null, /TAPESTRY_MCP_PAIR_LINK_TTL_SEC must be a positive number/],
    ['a pair link TTL past the 1-hour cap', { TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '3601' }, null, /TAPESTRY_MCP_PAIR_LINK_TTL_SEC must be at most 3600/],
    ['a bad pair browser TTL', { TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC: '-1' }, null, /TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC must be a positive number/],
    ['a bad max grant age', { TAPESTRY_MCP_MAX_GRANT_AGE_SEC: '0' }, null, /TAPESTRY_MCP_MAX_GRANT_AGE_SEC must be a positive number/],
    ['a bad max paired browsers cap', { TAPESTRY_MCP_MAX_PAIRED_BROWSERS: '0' }, null, /TAPESTRY_MCP_MAX_PAIRED_BROWSERS must be a whole number of at least 1/],
    ['client IP header on loopback without https public URL', { TAPESTRY_MCP_CLIENT_IP_HEADER: 'CF-Connecting-IP' }, null, /TAPESTRY_MCP_CLIENT_IP_HEADER/],
    ['client IP header on non-loopback bind (spoofable)', { TAPESTRY_MCP_HOST: '0.0.0.0', TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback', TAPESTRY_MCP_CLIENT_IP_HEADER: 'CF-Connecting-IP' }, null, /loopback/i],
    ['client IP header X-Forwarded-For without trusted proxy', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback', TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For' }, null, /TAPESTRY_MCP_TRUSTED_PROXY/],
    ['trusted proxy without client IP header', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback', TAPESTRY_MCP_TRUSTED_PROXY: '127.0.0.1' }, null, /TAPESTRY_MCP_CLIENT_IP_HEADER/],
    ['trusted proxy with /0 wildcard CIDR', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback', TAPESTRY_MCP_TRUSTED_PROXY: '0.0.0.0/0', TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For' }, null, /TAPESTRY_MCP_TRUSTED_PROXY/],
    ['client IP header Forwarded (spoofable list)', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback', TAPESTRY_MCP_CLIENT_IP_HEADER: 'Forwarded' }, null, /TAPESTRY_MCP_CLIENT_IP_HEADER/],
    ['invalid client IP header name', { TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.com', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback', TAPESTRY_MCP_CLIENT_IP_HEADER: 'bad header:name' }, null, /TAPESTRY_MCP_CLIENT_IP_HEADER/],
  ];
  const mark = INST.mark();
  for (const [label, env, args, re] of cases) {
    const r = await spawnMcpExpectExit({ ...base, ...env }, args || ['--http'], 5000);
    assert(r.code === 2 && re.test(r.stderr), `${label} must stop the server with exit 2 and ${re}; got ${show(r)}`);
    assert(!/listening on/.test(r.stderr), `${label} must stop the server before it listens; got ${show(r.stderr)}`);
  }
  const sent = INST.since(mark).filter((q) => q.path.startsWith('/api/tapestry/'));
  assert(sent.length === 0, `settings the server can't use must stop it before it calls an operation; sent ${show(sent.map((q) => q.path))}`);
});

// ── Fixes from the security review: consent binding, same-origin approval, the page, limits, redirects,
//    revocation, the store contract, and the gates no test held (ADR 0003; test plan "Security review fixes") ────

async function tokenPost(origin, params) {
  const res = await fetch(`${origin}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

const mcpPost = (mcp, token, extraHeaders = {}) => fetch(mcp.mcpUrl, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...extraHeaders },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
});

const baseEnv = (extra = {}) => ({
  TAPESTRY_INSTANCE: INST.url,
  TAPESTRY_HOME: newHome(),
  TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
  TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  ...extra,
});

test('C1: the consent page says what is granted (graph, read only, tool count), marks the name unverified, shows the whole redirect, escapes, and forbids framing (ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const pair = await pairBrowser(mcp);
    const evilName = '<img src=x onerror=alert(1)>"Claude"';
    const reg = await registerClient(mcp.origin, { client_name: evilName, redirect_uris: ['https://xn--clude-jua.ai/cb', 'com.example.app://claude.ai/cb'] });
    assert(reg.status === 201, `register failed ${reg.status} ${show(reg.data)}`);
    const page = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, redirectUri: 'https://xn--clude-jua.ai/cb' }), { pairCookie: pair.cookie });
    assert(page.status === 200, `page failed ${page.status}`);
    const { html, data } = page;
    assert(!html.includes('<img src=x'), 'the client name must be escaped');
    assert(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'the escaped name must be shown');
    assert(/name given by the client, not verified/.test(html), 'the page must mark the name as not verified');
    assert(html.includes(INST.url), 'the page must name the graph (the instance)');
    assert(/Read only, through <strong>1<\/strong> tool\. Cannot add, change, or remove anything\./.test(html), `the page must say read only and the tool count in plain words; got ${html.match(/Access<\/dt><dd>[\s\S]*?<\/dd>/)}`);
    assert(html.includes('<dt>Sends you back to</dt><dd><code>https://xn--clude-jua.ai/cb</code></dd>') && html.includes('Host: <code>xn--clude-jua.ai</code>'), 'the redirect must be shown whole in its own row, host in punycode');
    assert(/name not verified/.test(data.content) && data.content.includes('read only') && data.content.includes('1 tool ')
      && data.content.includes(INST.url) && data.content.includes('https://xn--clude-jua.ai/cb') && data.content.includes(mcp.origin),
      `the words to sign must say all of it; got ${show(data.content)}`);
    const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    assert(html.includes(`<code id="grant-text">${esc(data.content)}</code>`), 'the page must show the exact words the signer is asked to confirm');
    assert(/Approve only if you started this connection yourself just now/i.test(html) && /press Deny/i.test(html),
      'the consent page must plainly warn to approve only a self-initiated connection started just now');
    const warnMatch = html.match(/<p[^>]*id="self-initiated-warning"[^>]*>([\s\S]*?)<\/p>/);
    assert(warnMatch && !/opened at|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/i.test(warnMatch[1]),
      `consent warning must not show a page-render timestamp as sign-in start time; got ${show(warnMatch && warnMatch[1])}`);
    assert(/<button[^>]*id="approve-btn"[^>]*\bdisabled\b/.test(html),
      'the consent page approve button must start disabled until the short focus/visibility delay elapses');
    assert(/visibilityState/.test(html) && /hasFocus/.test(html) && /1500/.test(html),
      'the consent page script must enforce a short visible/focused delay before enabling approve');
    const csp = page.headers.get('content-security-policy') || '';
    assert(page.headers.get('x-frame-options') === 'DENY' && /frame-ancestors 'none'/.test(csp), 'the page must forbid framing');
    assert(/script-src 'nonce-[^']+'/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp), `scripts must run by nonce only; got ${csp}`);
    assert(/HttpOnly/.test(page.setCookie) && /SameSite=Strict/.test(page.setCookie) && /Path=\/oauth\/authorize/.test(page.setCookie),
      `the per-request cookie must be HttpOnly, SameSite=Strict, scoped; got ${page.setCookie}`);

    const app = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, redirectUri: 'com.example.app://claude.ai/cb' }), { pairCookie: pair.cookie });
    assert(/an app on this device, not a web address/.test(app.html), 'a custom-scheme redirect must be shown as an app, not as the host it names');

    const userinfo = await registerClient(mcp.origin, { redirect_uris: ['https://claude.ai@attacker.example/cb'] });
    assert(userinfo.status === 400 && userinfo.data.error === 'invalid_redirect_uri', `a redirect with user info must be refused; got ${userinfo.status}`);
  } finally {
    await mcp.close();
  }
});

test('C2: the approval POST is same-origin only: Origin, the per-request token in body and cookie, JSON only; deny too', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_RATE_LIMITS: 'consent=500,authorize=500' }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const fresh = () => openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    const cases = [
      ['no Origin', (p) => approveConsent(mcp.origin, p, OWNER, { headers: { Origin: null } })],
      ['another Origin', (p) => approveConsent(mcp.origin, p, OWNER, { headers: { Origin: 'https://attacker.example' } })],
      ['Origin null', (p) => approveConsent(mcp.origin, p, OWNER, { headers: { Origin: 'null' } })],
      ['no cookie', (p) => approveConsent(mcp.origin, p, OWNER, { headers: { Cookie: null } })],
      ['wrong csrf cookie (with pairing cookie)', (p) => approveConsent(mcp.origin, p, OWNER, { headers: { Cookie: mergeCookies(pair.cookie, `${p.cookie.split('=')[0]}=${'0'.repeat(48)}`) } })],
      ['wrong body token', (p) => approveConsent(mcp.origin, p, OWNER, { body: { csrf: '0'.repeat(48) } })],
      ['deny with no Origin', (p) => denyConsent(mcp.origin, p, { headers: { Origin: null } })],
      ['deny with no cookie', (p) => denyConsent(mcp.origin, p, { headers: { Cookie: null } })],
    ];
    for (const [label, run] of cases) {
      const page = await fresh();
      const res = await run(page);
      assert(res.status === 403 && res.json && res.json.error === 'access_denied', `${label}: expected 403 access_denied; got ${res.status} ${res.text}`);
      const ok = await approveConsent(mcp.origin, page, OWNER);
      assert(ok.status === 200, `${label}: a refused cross-site post must not use up the request; got ${ok.status} ${ok.text}`);
    }
    const page = await fresh();
    const form = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: mcp.origin, Cookie: mergeCookies(pair.cookie, page.cookie) },
      body: new URLSearchParams({ request_id: page.requestId, decision: 'approve', csrf: page.csrf }).toString(),
    });
    assert(form.status === 400, `a form post must be refused; got ${form.status}`);
  } finally {
    await mcp.close();
  }
});

test('C3: an approval never passes as the instance\'s sign-in, and the instance\'s sign-in event never passes as an approval', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { signedEvent, page } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    assert(!signedEvent.tags.some((t) => t[0] === 'challenge'), 'an approval must carry no challenge tag');

    // The instance's own login handler, given every string the approval carries as its issued challenge.
    const auth = require(path.join(ROOT, 'src/middleware/auth.js'));
    const candidates = [page.challenge, page.requestId, page.csrf, ...signedEvent.tags.map((t) => t[1]), signedEvent.content];
    for (const challenge of candidates) {
      let answer = null;
      let regenerated = false;
      const req = {
        body: { event: signedEvent },
        session: {
          pendingAuth: { pubkey: OWNER.pubkey, challenge },
          regenerate(cb) { regenerated = true; cb(); },
          save(cb) { cb(); },
        },
      };
      const res = { status() { return this; }, json(b) { answer = b; return this; } };
      await auth.handleAuthLogin(req, res);
      assert(answer && answer.success === false && !regenerated, `an approval must not sign in to the instance (challenge ${challenge}); got ${show(answer)}`);
    }

    // The instance's sign-in event, made over this request's own challenge, posted as an approval.
    const nowSec = Math.floor(Date.now() / 1000);
    for (const kind of [22242, 27235]) {
      const fresh = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
      const login = NT.finalizeEvent({ kind, created_at: nowSec, tags: [['challenge', fresh.challenge]], content: 'Tapestry authentication' }, OWNER.sk);
      const res = await approveConsent(mcp.origin, fresh, OWNER, { rawEvent: login });
      assert(res.status === 400, `a kind ${kind} sign-in event must not pass as an approval; got ${res.status} ${res.text}`);
    }
  } finally {
    await mcp.close();
  }
});

test('C4: pending authorization requests expire and are capped', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_CHALLENGE_TTL_SEC: '1', TAPESTRY_MCP_MAX_PENDING: '3' }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const page = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    await sleep(1300);
    const late = await approveConsent(mcp.origin, page, OWNER);
    assert(late.status === 400, `an approval after the request expired must be refused; got ${late.status} ${late.text}`);
    for (let i = 0; i < 3; i += 1) {
      const p = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
      assert(p.status === 200, `pending ${i + 1} of 3 must open; got ${p.status}`);
    }
    const full = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    assert(full.status === 503 && /Too many connection requests are waiting/.test(full.html), `the fourth pending request must be refused at the cap; got ${full.status} ${full.html}`);
    await sleep(1300);
    const again = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    assert(again.status === 200, `expired requests must free their places; got ${again.status}`);
  } finally {
    await mcp.close();
  }
});

test('L1: register, authorize, consent and token are rate limited without trusting forwarded headers', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_RATE_LIMITS: 'register=3,authorize=3,consent=3,token=3' }));
  const pubOrigin = 'https://l1.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const pub = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'register=3',
  }));
  try {
    const pubPort = listeningPortOf(pub.proc);
    const pubRegs = [];
    for (let i = 0; i < 4; i += 1) {
      const r = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, '/oauth/register', {
        method: 'POST',
        headers: { Host: 'l1.example.test', 'Content-Type': 'application/json', 'X-Forwarded-For': `10.0.0.${i}`, 'X-Real-IP': `10.0.1.${i}` },
        body: JSON.stringify({ client_name: 'R', redirect_uris: [pubCb] }),
      });
      pubRegs.push({ status: r.status, retry: r.headers['retry-after'] });
    }
    assert(pubRegs.slice(0, 3).every((r) => r.status === 201) && pubRegs[3].status === 429 && Number(pubRegs[3].retry) >= 1,
      `the fourth registration on a public URL must get 429 with Retry-After, forwarded headers or not; got ${show(pubRegs)}`);

    const regs = [];
    for (let i = 0; i < 4; i += 1) {
      const res = await fetch(`${mcp.origin}/oauth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_name: 'R', redirect_uris: ['http://127.0.0.1:43210/callback'] }),
      });
      regs.push({ status: res.status, retry: res.headers.get('retry-after'), body: await res.json() });
    }
    assert(regs.slice(0, 3).every((r) => r.status === 201) && regs[3].status === 429 && Number(regs[3].retry) >= 1,
      `the fourth registration must get 429 with Retry-After; got ${show(regs.map((r) => [r.status, r.retry]))}`);
    const pair = await pairBrowser(mcp);
    const clientId = regs[0].body.client_id;
    const pages = [];
    for (let i = 0; i < 4; i += 1) pages.push(await openConsent(authorizeUrl(mcp.origin, { clientId }), { pairCookie: pair.cookie }));
    assert(pages.slice(0, 3).every((p) => p.status === 200) && pages[3].status === 429, `the fourth authorize must get 429; got ${show(pages.map((p) => p.status))}`);
    const posts = [];
    for (let i = 0; i < 4; i += 1) posts.push((await approveConsent(mcp.origin, pages[Math.min(i, 2)], OWNER)).status);
    assert(posts[3] === 429, `the fourth approval post must get 429; got ${show(posts)}`);
    const toks = [];
    for (let i = 0; i < 4; i += 1) toks.push((await tokenPost(mcp.origin, { grant_type: 'authorization_code', code: 'x', client_id: clientId })).status);
    assert(toks.slice(0, 3).every((st) => st === 400) && toks[3] === 429, `the fourth token request must get 429; got ${show(toks)}`);
  } finally {
    await mcp.close();
    await pub.close();
  }
});

test('L2: every POST body is capped: 16 KiB on the OAuth routes, 1 MiB on /mcp', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const big = (n) => 'x'.repeat(n);
    const reg = await fetch(`${mcp.origin}/oauth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'B', redirect_uris: ['http://127.0.0.1:1/cb'], pad: big(20000) }) });
    assert(reg.status === 413, `a 20 KB registration must get 413; got ${reg.status}`);
    const tok = await fetch(`${mcp.origin}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=authorization_code&code=${big(20000)}` });
    assert(tok.status === 413, `a 20 KB token request must get 413; got ${tok.status}`);
    const consent = await fetch(`${mcp.origin}/oauth/authorize`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: JSON.stringify({ decision: 'deny', pad: big(20000) }) });
    assert(consent.status === 413, `a 20 KB approval post must get 413; got ${consent.status}`);
    const mcpBig = await fetch(mcp.mcpUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big(2 * 1024 * 1024) });
    assert(mcpBig.status === 413, `a 2 MB /mcp post must get 413; got ${mcpBig.status}`);
  } finally {
    await mcp.close();
  }
});

/** One fetch, as "413" or the error's own words and cause code: a reset must show as itself, not as a bare TypeError. */
async function postOutcome(url, init) {
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    return { status: res.status, connection: res.headers.get('connection'), text };
  } catch (err) {
    return { status: `${err.message}: ${(err.cause && (err.cause.code || err.cause.message)) || 'no cause'}` };
  }
}

function tallyOf(outcomes) {
  const tally = {};
  for (const o of outcomes) tally[o.status] = (tally[o.status] || 0) + 1;
  return tally;
}

test('L5: a body over the cap gets its 413 every time, never a reset: 40 two-MB posts to /mcp in a row, then one to /oauth/token, and the 413 is the adapter\'s own (mcp-server #6 AC1, AC3)', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const big = 'x'.repeat(2 * 1024 * 1024);
    const posts = [];
    for (let i = 0; i < 40; i += 1) {
      posts.push(await postOutcome(mcp.mcpUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big }));
    }
    assert(posts.every((p) => p.status === 413),
      `every 2 MB post to /mcp must get 413, none a reset ("fetch failed"); got ${show(tallyOf(posts))}`);
    // AC3: the answer is the adapter's own 413, body and headers unchanged.
    const body = JSON.parse(posts[0].text);
    assert(posts[0].connection === 'close' && body.jsonrpc === '2.0' && body.id === null
      && body.error && body.error.code === -32000 && /^Payload Too Large/.test(body.error.message),
      `the 413 must be the adapter's own answer (Connection: close, JSON-RPC error -32000, "Payload Too Large"); got ${show(posts[0])}`);
    // The over-cap body is refused before any route, so an OAuth route gets the same.
    const tok = await postOutcome(`${mcp.origin}/oauth/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=authorization_code&code=${big}`,
    });
    assert(tok.status === 413, `a 2 MB post to /oauth/token must get 413, not a reset; got ${show(tok.status)}`);
  } finally {
    await mcp.close();
  }
});

test('L6: drainOversizedBody reads and throws away a body declared over the cap before the adapter answers, for at most its bound; at or under the cap, and on GET, HEAD or a body with no declared length, the adapter has the request at once and untouched (mcp-server #6 AC1–AC3)', async () => {
  const limits = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/limits.js')).href);
  const { toNodeHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/node/dist/index.mjs')).href);
  const CAP = limits.MAX_MCP_BODY_BYTES;
  assert(CAP === 1024 * 1024, `the /mcp cap stays 1 MiB; got ${CAP}`);
  assert(limits.OVERSIZED_BODY_DRAIN_MS === 10000, `the bound story 6 approved is 10 s; got ${show(limits.OVERSIZED_BODY_DRAIN_MS)}`);
  assert(typeof limits.drainOversizedBody === 'function', 'src/oauth/limits.js must export drainOversizedBody(req, next, { maxBytes, ms })');

  const BOUND = 300;
  const adapter = toNodeHandler({ fetch: async () => new Response('ok') }, { maxRequestBodySize: CAP });
  const seen = []; // one entry per request reaching the listener
  const server = http.createServer((req, res) => {
    const entry = { at: Date.now(), calls: 0, sync: null, flowing: undefined, complete: null, calledAfter: null };
    seen.push(entry);
    let inside = true;
    limits.drainOversizedBody(req, () => {
      entry.calls += 1;
      entry.sync = inside;
      entry.flowing = req.readableFlowing;
      entry.complete = req.complete;
      entry.calledAfter = Date.now() - entry.at;
      void adapter(req, res);
    }, { ms: BOUND });
    inside = false;
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  /** A raw request: write its head and the first part of its body, then do nothing more. */
  function rawRequest(declaredLength, firstPart) {
    const socket = net.connect(port, '127.0.0.1');
    socket.on('error', () => { /* a reset after the answer is the client's own business here */ });
    let data = '';
    const closed = new Promise((resolve) => socket.on('close', () => resolve({ data, at: Date.now() })));
    socket.on('data', (chunk) => { data += chunk.toString('latin1'); });
    socket.write(`POST /mcp HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nContent-Type: application/json\r\nContent-Length: ${declaredLength}\r\n\r\n`);
    socket.write(firstPart);
    return { socket, closed };
  }
  async function waitForSeen(n) {
    for (let i = 0; i < 200 && seen.length < n; i += 1) await sleep(10);
    assert(seen.length >= n, `request ${n} never reached the server`);
  }

  try {
    // AC1: a body declared over the cap, sent whole. The adapter gets it only once all of it has arrived.
    const whole = [];
    for (const size of [CAP + 1, 2 * CAP]) {
      const before = seen.length;
      const out = await postOutcome(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(size) });
      const e = seen[before];
      assert(out.status === 413, `a ${size}-byte body must get 413; got ${show(out.status)}`);
      assert(e && e.calls === 1 && e.sync === false && e.complete === true,
        `a ${size}-byte body must reach the adapter once, after the whole body has arrived; got ${show(e)}`);
      whole.push(e);
    }
    await sleep(BOUND + 100); // a bound left running would hand the same request to the adapter a second time
    assert(whole.every((e) => e.calls === 1), `a body that arrived whole must reach the adapter once, also after the bound; got ${show(whole)}`);

    // AC2: declared over the cap, then the client stalls. The adapter answers 413 once the bound has passed, and the
    // connection closes; it never waits longer than that.
    {
      const before = seen.length;
      const started = Date.now();
      const { socket, closed } = rawRequest(5 * CAP, Buffer.alloc(64 * 1024, 120));
      const timeout = sleep(BOUND + 5000).then(() => null);
      const result = await Promise.race([closed, timeout]);
      socket.destroy();
      const e = seen[before];
      assert(result !== null, `a stalled over-cap request must be answered and closed within its bound; still open after ${BOUND + 5000} ms`);
      assert(/^HTTP\/1\.1 413 /.test(result.data), `a stalled over-cap request must get the adapter's 413; got ${show(result.data.slice(0, 80))}`);
      assert(e && e.calls === 1 && e.complete === false && e.calledAfter >= BOUND - 20,
        `the adapter must get a stalled request once, when the bound passes and not before; got ${show(e)} (bound ${BOUND} ms)`);
      assert(e.flowing === false, `at the bound the drain must stop reading (pause the request) before the adapter has it; got flowing ${show(e.flowing)}`);
      assert(result.at - started < BOUND + 5000, 'the connection must close once the 413 is sent');
    }

    // AC2: the client goes away before the bound. Nothing more is done for that request.
    {
      const before = seen.length;
      const { socket } = rawRequest(5 * CAP, Buffer.alloc(64 * 1024, 120));
      await waitForSeen(before + 1);
      socket.destroy();
      await sleep(BOUND + 400);
      const e = seen[before];
      assert(e && e.calls === 0, `a request whose client went away must never reach the adapter; got ${show(e)}`);
    }

    // AC3: at or under the cap, and every GET, HEAD or body with no declared length, goes to the adapter at once,
    // with its body not yet read.
    const atOnce = [
      ['POST declared at the cap', () => postOutcome(`${base}/mcp`, { method: 'POST', body: 'x'.repeat(CAP) })],
      ['POST declared under the cap', () => postOutcome(`${base}/mcp`, { method: 'POST', body: '{}' })],
      ['POST with no declared length (chunked)', () => postOutcome(`${base}/mcp`, {
        method: 'POST', body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{}')); c.close(); } }), duplex: 'half',
      })],
      ['GET declaring a body over the cap', () => new Promise((resolve, reject) => {
        const r = http.request(`${base}/mcp`, { method: 'GET', headers: { 'Content-Length': String(2 * CAP) } }, (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode })); });
        r.on('error', reject);
        // The server answers without reading this body, so the client's socket can be reset once the answer is in,
        // between Node's handlers (review round 2, R2-B1): only the answer matters here.
        r.on('socket', (s) => s.on('error', () => {}));
        r.end('x'.repeat(2 * CAP));
      })],
      ['HEAD declaring a body over the cap', () => new Promise((resolve, reject) => {
        const r = http.request(`${base}/mcp`, { method: 'HEAD', headers: { 'Content-Length': String(2 * CAP) } }, (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode })); });
        r.on('error', reject);
        // The server answers without reading this body, so the client's socket can be reset once the answer is in,
        // between Node's handlers (review round 2, R2-B1): only the answer matters here.
        r.on('socket', (s) => s.on('error', () => {}));
        r.end('x'.repeat(2 * CAP));
      })],
    ];
    for (const [label, send] of atOnce) {
      const before = seen.length;
      const out = await send();
      const e = seen[before];
      assert(out.status === 200, `${label} must reach the adapter and get its 200; got ${show(out.status)}`);
      assert(e && e.calls === 1 && e.sync === true && e.flowing === null,
        `${label} must go to the adapter at once, its body not yet read; got ${show(e)}`);
    }
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve()));
  }
});

test('L7: drainOversizedBody throws away at most 8 MiB of a body declared over the cap: a body of exactly 8 MiB is read whole; past 8 MiB the server stops reading, the adapter answers at once and the connection closes, long before the time bound; a body just over 8 MiB reaches the adapter once (mcp-server #6 AC2, as amended at review round 1, finding 4; round 2, R2-N1 to R2-N3)', async () => {
  const limits = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/limits.js')).href);
  const { toNodeHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/node/dist/index.mjs')).href);
  const MiB = 1024 * 1024;
  assert(limits.OVERSIZED_BODY_DRAIN_BYTES === 8 * MiB,
    `the byte ceiling is 8 MiB, as the instance's own drain (src/operations/http.js); got ${show(limits.OVERSIZED_BODY_DRAIN_BYTES)}`);

  const BOUND = 60000; // the time bound, far off, so only the byte ceiling can end a drain within this test
  const adapter = toNodeHandler({ fetch: async () => new Response('ok') }, { maxRequestBodySize: limits.MAX_MCP_BODY_BYTES });
  const seen = [];
  const server = http.createServer((req, res) => {
    const entry = { at: Date.now(), calls: 0, complete: null, flowing: undefined, bytesRead: null, bytesAtClose: null, calledAfter: null };
    seen.push(entry);
    req.socket.once('close', () => { entry.bytesAtClose = req.socket.bytesRead; });
    limits.drainOversizedBody(req, () => {
      entry.calls += 1;
      entry.complete = req.complete;
      entry.flowing = req.readableFlowing;
      entry.bytesRead = req.socket.bytesRead;
      entry.calledAfter = Date.now() - entry.at;
      void adapter(req, res);
    }, { ms: BOUND });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  /** Wait, up to 2 s, until the server side of a request's connection has closed. */
  async function serverClosed(e) {
    for (let waited = 0; e && e.bytesAtClose === null && waited < 2000; waited += 20) await sleep(20);
  }

  try {
    // Exactly 8 MiB, sent whole: under the ceiling, so it is read to its end before the adapter refuses it.
    {
      const before = seen.length;
      const out = await postOutcome(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(8 * MiB) });
      const e = seen[before];
      assert(out.status === 413, `an 8 MiB body must get 413; got ${show(out.status)}`);
      assert(e && e.calls === 1 && e.complete === true, `an 8 MiB body must reach the adapter once, read whole; got ${show(e)}`);
    }

    // 20 MiB declared and sent as fast as the socket takes it. With no ceiling the drain would read all of it; with
    // the ceiling the adapter gets the request once just past 8 MiB, and the connection closes.
    {
      const before = seen.length;
      const socket = net.connect(port, '127.0.0.1');
      socket.on('error', () => { /* the reset once the server stops reading is expected here */ });
      socket.resume(); // read whatever comes back, so a graceful close is seen too
      let open = true;
      const closed = new Promise((resolve) => socket.on('close', () => { open = false; resolve(Date.now()); }));
      socket.write(`POST /mcp HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nContent-Type: application/json\r\nContent-Length: ${20 * MiB}\r\n\r\n`);
      const chunk = Buffer.alloc(64 * 1024, 120);
      let sent = 0;
      const pump = () => {
        while (open && sent < 20 * MiB) {
          sent += chunk.length;
          if (!socket.write(chunk)) { socket.once('drain', pump); return; }
        }
      };
      pump();
      const result = await Promise.race([closed, sleep(10000).then(() => null)]);
      socket.destroy();
      const e = seen[before];
      assert(result !== null, `a sender past the ceiling must have its connection closed; still open after 10 s, ${sent} bytes sent, ${show(e)}`);
      assert(e && e.calls === 1 && e.complete === false && e.calledAfter < 10000,
        `past 8 MiB the adapter must get the request once, before its body has all arrived and long before the ${BOUND} ms bound; got ${show(e)}`);
      // One socket read is at most 64 KiB, so the ceiling is crossed by less than that, plus the request's head.
      assert(e.bytesRead > 8 * MiB && e.bytesRead <= 8 * MiB + 128 * 1024,
        `the drain must hand the request on just past 8 MiB; it had read ${e.bytesRead} bytes when it did`);
      assert(e.flowing === false, `past the ceiling the drain must stop reading (pause the request) before the adapter has it; got flowing ${show(e.flowing)}`);
      await serverClosed(e);
      assert(e.bytesAtClose !== null && e.bytesAtClose <= 8 * MiB + 256 * 1024,
        `the server must stop reading past 8 MiB, not read on until the connection closes; it had read ${show(e.bytesAtClose)} bytes at the close`);
    }

    // Just over 8 MiB, sent whole: the ceiling is crossed by the body's last bytes, so the request must still reach the
    // adapter exactly once, never again when the body ends (review round 2, R2-N1). Whether the 413 arrives isn't
    // promised past the ceiling, so only the calls are checked.
    {
      const before = seen.length;
      await postOutcome(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(8 * MiB + 64 * 1024) });
      const e = seen[before];
      await serverClosed(e);
      await sleep(300);
      assert(e && e.calls === 1, `a body just over 8 MiB must reach the adapter exactly once; got ${show(e)}`);
    }
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(() => resolve()));
  }
});

test('L3: registration is bounded: content type, redirect count, name length, grant and response types, fair unused eviction, and active client cap (RFC 7591)', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_MAX_CLIENTS: '3', TAPESTRY_MCP_RATE_LIMITS: 'register=50,authorize=50,consent=50,token=50' }));
  try {
    const ct = await fetch(`${mcp.origin}/oauth/register`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ redirect_uris: ['http://127.0.0.1:43210/callback'] }) });
    assert(ct.status === 400, `a registration not sent as JSON must get 400, even when its body is valid JSON; got ${ct.status}`);
    const six = await registerClient(mcp.origin, { redirect_uris: Array.from({ length: 6 }, (_, i) => `http://127.0.0.1:${40000 + i}/cb`) });
    assert(six.status === 400 && six.data.error === 'invalid_redirect_uri', `six redirects must be refused; got ${six.status}`);
    const longName = await registerClient(mcp.origin, { client_name: 'n'.repeat(201) });
    assert(longName.status === 400 && longName.data.error === 'invalid_client_metadata', `a 201-character name must be refused; got ${longName.status}`);
    const grant = await registerClient(mcp.origin, { grant_types: ['client_credentials'] });
    assert(grant.status === 400 && grant.data.error === 'invalid_client_metadata', `client_credentials must be refused; got ${grant.status}`);
    const rtype = await registerClient(mcp.origin, { response_types: ['token'] });
    assert(rtype.status === 400 && rtype.data.error === 'invalid_client_metadata', `response_types token must be refused; got ${rtype.status}`);
    const httpRemote = await registerClient(mcp.origin, { redirect_uris: ['http://evil.example/cb'] });
    assert(httpRemote.status === 400 && httpRemote.data.error === 'invalid_redirect_uri', `http off loopback must be refused; got ${httpRemote.status}`);

    // Unused registrations churn past cap 3 without locking out new callers (evicting oldest unused).
    const unusedStatuses = [];
    for (let i = 0; i < 5; i += 1) unusedStatuses.push((await registerClient(mcp.origin)).status);
    assert(unusedStatuses.every((s) => s === 201), `unused churn must evict unused clients instead of 503; got ${show(unusedStatuses)}`);

    // Once 3 clients actually reach a token exchange (active/used), the 4th registration hits the hard cap 503.
    const pair = await pairBrowser(mcp);
    for (let i = 0; i < 3; i += 1) {
      const reg = await registerClient(mcp.origin, { client_name: `Active-${i}` });
      assert(reg.status === 201, `active client ${i} register must succeed; got ${reg.status}`);
      await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    }
    const fourth = await registerClient(mcp.origin, { client_name: 'Fourth' });
    assert(fourth.status === 503, `a 4th client past 3 active (used) clients must get 503; got ${fourth.status}`);
  } finally {
    await mcp.close();
  }
});

test('W1: on a public URL the server will not start without an exact redirect allowlist, and refuses bad entries', async () => {
  const base = { TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: OWNER_KEY_FILE, TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.test' };
  const cases = [
    ['no allowlist', {}, /requires TAPESTRY_MCP_ALLOWED_REDIRECT_URIS/],
    ['a wildcard host', { TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://*.claude.ai/cb' }, /has a wildcard/],
    ['an http remote entry', { TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'http://claude.ai/cb' }, /invalid redirect URI/],
    ['a fragment', { TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/cb#x' }, /invalid redirect URI/],
  ];
  for (const [label, env, re] of cases) {
    const r = await spawnMcpExpectExit({ ...base, ...env });
    assert(r.code === 2 && re.test(r.stderr) && !/listening on/.test(r.stderr), `${label} must stop the server with ${re}; got ${show(r)}`);
  }
  const started = await startMcpHttp({ ...base, TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback,https://claude.com/api/mcp/auth_callback' });
  await started.close();
});

test('W2: with an allowlist, registration and metadata documents outside it are refused; loopback any-port only when listed (RFC 8252)', async () => {
  const cimd = await startCimdServer(TLS, 'http://127.0.0.1:43212/callback');
  const listed = 'https://claude.ai/api/mcp/auth_callback,http://127.0.0.1:43210/callback';
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: listed, TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: '1', NODE_EXTRA_CA_CERTS: TLS.certPath }));
  const anyPort = await startMcpHttp(baseEnv({ TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'http://127.0.0.1:*/callback' }));
  try {
    const pair = await pairBrowser(mcp);
    const pairAny = await pairBrowser(anyPort);
    const outside = await registerClient(mcp.origin, { redirect_uris: ['https://claude.ai/api/mcp/auth_callback', 'https://attacker.example/cb'] });
    assert(outside.status === 400 && outside.data.error === 'invalid_redirect_uri', `a registration with one redirect outside the list must be refused; got ${outside.status}`);
    const inside = await registerClient(mcp.origin, { redirect_uris: ['https://claude.ai/api/mcp/auth_callback'] });
    assert(inside.status === 201, `a registration inside the list must pass; got ${inside.status}`);
    const cimdOut = await fetch(authorizeUrl(mcp.origin, { clientId: `${cimd.base}/outside.json`, redirectUri: 'https://elsewhere.example/cb' }), { redirect: 'manual', headers: { Cookie: pair.cookie } });
    assert(cimdOut.status === 400 && !cimdOut.headers.get('location'), `a metadata document with a redirect outside the list must be refused; got ${cimdOut.status}`);
    const cimdNotListed = await fetch(authorizeUrl(mcp.origin, { clientId: cimd.validUrl, redirectUri: 'http://127.0.0.1:43212/callback' }), { redirect: 'manual', headers: { Cookie: pair.cookie } });
    assert(cimdNotListed.status === 400, `a metadata document whose loopback port is not listed must be refused; got ${cimdNotListed.status}`);
    const portShift = await registerClient(mcp.origin, { redirect_uris: ['http://127.0.0.1:43299/callback'] });
    assert(portShift.status === 400, `an exact list admits no other port; got ${portShift.status}`);

    const reg = await registerClient(anyPort.origin, { redirect_uris: ['http://127.0.0.1/callback'] });
    assert(reg.status === 201, `the any-port rule must admit the portless loopback registration; got ${reg.status} ${show(reg.data)}`);
    const { tokens } = await directAuthorizeAndExchange(anyPort.origin, { clientId: reg.data.client_id, redirectUri: 'http://127.0.0.1:51234/callback', pairCookie: pairAny.cookie });
    assert(tokens.access_token, 'a listed any-port rule must allow a flow on any port');
    const otherPath = await fetch(authorizeUrl(anyPort.origin, { clientId: reg.data.client_id, redirectUri: 'http://127.0.0.1:51234/other' }), { redirect: 'manual', headers: { Cookie: pairAny.cookie } });
    assert(otherPath.status === 400, `the any-port rule admits only its own path; got ${otherPath.status}`);
    const localhost = await fetch(authorizeUrl(anyPort.origin, { clientId: reg.data.client_id, redirectUri: 'http://localhost:51234/callback' }), { redirect: 'manual', headers: { Cookie: pairAny.cookie } });
    assert(localhost.status === 400, `the any-port rule admits only its own host; got ${localhost.status}`);
  } finally {
    await mcp.close();
    await anyPort.close();
    await cimd.close();
  }
});

test('G1: `tapestry-mcp grants list` and `grants revoke <id>`, honoured by the running server without a restart', async () => {
  const home = newHome();
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home }));
  const runGrants = (args) => new Promise((resolve) => {
    const proc = spawn(process.execPath, [BIN, 'grants', ...args], { env: cleanEnv({ TAPESTRY_HOME: home }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    proc.stdout.on('data', (d) => { out += d; });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => resolve({ code, out, err }));
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Grant Client' });
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    const other = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    const listed = await runGrants(['list', '--json']);
    assert(listed.code === 0, `grants list failed: ${show(listed)}`);
    const rows = JSON.parse(listed.out).grants;
    assert(rows.length === 2 && rows.every((r) => r.state === 'active' && r.client_name === 'Grant Client' && r.pubkey === OWNER.pubkey),
      `grants list must show both grants; got ${show(rows)}`);
    const plain = await runGrants(['list']);
    assert(plain.code === 0 && plain.out.includes(rows[0].id), 'the plain list must name each grant');

    assert((await mcpPost(mcp, tokens.access_token)).status === 200, 'the token works before revocation');
    // Find which grant holds `tokens`: revoke the first, see which token stops.
    const target = rows[0].id;
    const revoked = await runGrants(['revoke', target]);
    assert(revoked.code === 0 && revoked.out.includes(target), `grants revoke failed: ${show(revoked)}`);
    const a = (await mcpPost(mcp, tokens.access_token)).status;
    const b = (await mcpPost(mcp, other.tokens.access_token)).status;
    assert([a, b].sort().join() === '200,401', `exactly the revoked grant's token must stop at once; got ${a}, ${b}`);
    const dead = a === 401 ? tokens : other.tokens;
    const refresh = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: dead.refresh_token, client_id: reg.data.client_id });
    assert(refresh.status === 400 && refresh.json.error === 'invalid_grant', `the revoked grant's refresh token must be refused; got ${refresh.status}`);
    const after = JSON.parse((await runGrants(['list', '--json'])).out).grants;
    assert(after.find((r) => r.id === target).state === 'revoked', `the list must show the grant revoked; got ${show(after)}`);
    const unknown = await runGrants(['revoke', 'grant_nope']);
    assert(unknown.code === 1 && /no grant 'grant_nope'/.test(unknown.err), `an unknown grant id must fail with exit 1; got ${show(unknown)}`);
    const usage = await runGrants(['frobnicate']);
    assert(usage.code === 2 && /Usage: tapestry-mcp grants/.test(usage.err), `an unknown subcommand must print usage; got ${show(usage)}`);
  } finally {
    await mcp.close();
  }
});

test('S1: FileOAuthStore passes the OAuth store contract (atomic single redemption, caps, expiry, copies, revocation)', async () => {
  const mod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
  const { runOAuthStoreContract } = require(path.join(ROOT, 'test/helpers/oauthStoreContract.js'));
  const result = await runOAuthStoreContract(async (limits = {}) => new mod.FileOAuthStore(path.join(tmp('tapestry-mcp-store-'), 'store.json'), limits), mod);
  assert(result.failures.length === 0, `store contract failures:\n  ${result.failures.join('\n  ')}`);
  assert(result.checks >= 10, `the contract must run its checks; ran ${result.checks}`);

  // A store leaves a pre-existing directory's permissions unchanged while creating a new directory at 0700 and keeping the file 0600.
  if (process.platform !== 'win32') {
    const wide = path.join(tmp('tapestry-mcp-store-'), 'wide');
    fs.mkdirSync(wide, { mode: 0o755 });
    fs.chmodSync(wide, 0o755);
    const wideFile = path.join(wide, 'store.json');
    await new mod.FileOAuthStore(wideFile).saveClient({ client_id: 'c', redirect_uris: [] });
    const dirMode = fs.statSync(wide).mode & 0o777;
    assert(dirMode === 0o755, `a pre-existing store directory must keep 0755; got 0${dirMode.toString(8)}`);
    assert((fs.statSync(wideFile).mode & 0o777) === 0o600, 'the store file must be 0600');
    const createdDir = path.join(tmp('tapestry-mcp-store-'), 'created-dir');
    const createdFile = path.join(createdDir, 'store.json');
    await new mod.FileOAuthStore(createdFile).saveClient({ client_id: 'c2', redirect_uris: [] });
    const createdMode = fs.statSync(createdDir).mode & 0o777;
    assert(createdMode === 0o700, `a newly created store directory must be 0700; got 0${createdMode.toString(8)}`);
    assert((fs.statSync(createdFile).mode & 0o777) === 0o600, 'the created store file must be 0600');
  }

  // Revocation through the side file reaches a live store without reopening it.
  const file = path.join(tmp('tapestry-mcp-store-'), 'store.json');
  const live = new mod.FileOAuthStore(file);
  const now = Date.now();
  await live.createGrant({ id: 'g1', clientId: 'c', pubkey: 'a'.repeat(64), scope: 'mcp', resource: 'http://x/mcp', createdAt: now, lastUsedAt: now, expiresAt: now + 60000, refreshHash: null, refreshExpiresAt: null });
  await live.saveAccessToken('t1', { grantId: 'g1', expiresAt: now + 60000, createdAt: now });
  assert(mod.requestGrantRevocation(file, 'g1').ok, 'revocation request written');
  assert(await live.getAccessToken('t1') === null && (await live.getGrant('g1')).revoked, 'a live store must apply the revocation file');
  assert(!mod.requestGrantRevocation(file, 'missing').ok, 'an unknown grant is refused');

  // Spent pairing links must NEVER be resurrected when the inbox file is updated and re-synced.
  const hashA = 'a'.repeat(64);
  const hashB = 'b'.repeat(64);
  const codeHashA = 'c'.repeat(64);
  const codeHashB = 'd'.repeat(64);
  const inboxPath = mod.pairingTokensFileFor(file);
  fs.writeFileSync(inboxPath, JSON.stringify({
    tokens: [{ id: 'pair_a', tokenHash: hashA, codeHash: codeHashA, label: 'A', createdAt: now, expiresAt: now + 60000 }],
  }));
  const firstConsume = await live.consumePairingToken(hashA);
  assert(firstConsume && !firstConsume.reused, 'first consume of imported token A must succeed');
  // Rewrite inbox with BOTH spent token A and fresh token B, changing size so stamp changes and forces re-sync.
  fs.writeFileSync(inboxPath, JSON.stringify({
    tokens: [
      { id: 'pair_a', tokenHash: hashA, codeHash: codeHashA, label: 'A', createdAt: now, expiresAt: now + 60000 },
      { id: 'pair_b', tokenHash: hashB, codeHash: codeHashB, label: 'B', createdAt: now, expiresAt: now + 60000 },
    ],
  }));
  assert(await live.peekLivePairingTokenId(hashA) === null, 'spent token A must stay spent after inbox re-sync');
  assert(await live.peekLivePairingTokenId(hashB) === 'pair_b', 'fresh token B must be imported on re-sync');
  const secondConsume = await live.consumePairingToken(hashA);
  assert(secondConsume && secondConsume.reused === true, 're-consuming token A after inbox re-sync must still report reused');

  // Damaged store files (array, null, unknown version, bad table shape, invalid JSON) refuse to start and are never overwritten.
  for (const [label, body] of [
    ['array', '[]'],
    ['null', 'null'],
    ['unknown version', JSON.stringify({ version: 99, grants: {} })],
    ['bad grants table', JSON.stringify({ version: 3, grants: 'not-an-object' })],
    ['corrupt json', '{broken'],
  ]) {
    const badPath = path.join(tmp('tapestry-mcp-damaged-'), 'store.json');
    fs.writeFileSync(badPath, body, { mode: 0o600 });
    let err = null;
    try { new mod.FileOAuthStore(badPath); } catch (e) { err = e; }
    assert(err, `damaged store (${label}) must throw in FileOAuthStore constructor`);
    assert(fs.readFileSync(badPath, 'utf8') === body, `damaged store (${label}) must not be overwritten`);
    const exited = await spawnMcpExpectExit(baseEnv({ TAPESTRY_MCP_OAUTH_STORE: badPath }));
    assert(exited.code === 2 && !/listening on/.test(exited.stderr), `server must refuse to start on damaged store (${label}); got ${show(exited)}`);
    assert(fs.readFileSync(badPath, 'utf8') === body, `damaged store (${label}) must stay intact after refused startup`);
  }

  // withFileLock reclaims a stale lock atomically (timeout > stale threshold) and a paused holder never unlinks a replacement lock.
  const lockTarget = path.join(tmp('tapestry-mcp-lock-'), 'side.json');
  const lockFile = `${path.resolve(lockTarget)}.lock`;
  fs.writeFileSync(lockFile, '999999:stale-owner\n', { mode: 0o600 });
  const past = new Date(Date.now() - 5000);
  fs.utimesSync(lockFile, past, past);
  let ran = false;
  mod.withFileLock(lockTarget, () => { ran = true; }, { staleLockMs: 50, lockTimeoutMs: 500 });
  assert(ran, 'withFileLock must reclaim a stale lock and execute fn');
  assert(!fs.existsSync(lockFile), 'withFileLock must clean up its own lockfile on exit');

  // If a holder pauses long enough that another process replaces the lockfile with a fresh owner token,
  // the paused holder's release MUST NOT remove the new holder's lockfile.
  const replacementToken = '888888:fresh-replacement-owner\n';
  mod.withFileLock(lockTarget, () => {
    const tmpRep = `${lockFile}.replacement`;
    fs.writeFileSync(tmpRep, replacementToken, { mode: 0o600 });
    fs.renameSync(tmpRep, lockFile);
  }, { staleLockMs: 5000, lockTimeoutMs: 500 });
  assert(fs.existsSync(lockFile) && fs.readFileSync(lockFile, 'utf8') === replacementToken,
    'a paused lock holder must NOT delete a replacement lockfile owned by another holder');
  fs.unlinkSync(lockFile);

  // If another waiter creates a fresh lock between our stat of a stale lock and our rename,
  // tombstone inode/mtime verification MUST restore the fresh lock rather than deleting it.
  fs.writeFileSync(lockFile, '999999:stale-owner\n', { mode: 0o600 });
  fs.utimesSync(lockFile, past, past);
  const freshRaceToken = '777777:concurrent-fresh-owner\n';
  let injectedRace = false;
  let raceTimeoutErr = null;
  try {
    mod.withFileLock(lockTarget, () => {}, {
      staleLockMs: 500,
      lockTimeoutMs: 120,
      _onBeforeStaleRename: () => {
        if (injectedRace) return;
        injectedRace = true;
        const tmpFresh = `${lockFile}.fresh`;
        fs.writeFileSync(tmpFresh, freshRaceToken, { mode: 0o600 });
        fs.renameSync(tmpFresh, lockFile);
      },
    });
  } catch (e) {
    raceTimeoutErr = e;
  }
  assert(injectedRace && raceTimeoutErr && /Timed out/.test(raceTimeoutErr.message),
    `stale takeover interrupted by fresh lock must back off instead of stealing; injected=${injectedRace} err=${raceTimeoutErr}`);
  assert(fs.existsSync(lockFile) && fs.readFileSync(lockFile, 'utf8') === freshRaceToken,
    'tombstone check must restore the concurrent waiter\'s fresh lockfile intact');
  fs.unlinkSync(lockFile);

  // writePairingTokenToInbox refuses once full instead of silently dropping earlier links.
  const capStore = path.join(tmp('tapestry-mcp-inboxcap-'), 'store.json');
  for (let i = 0; i < 3; i += 1) {
    mod.writePairingTokenToInbox(capStore, {
      id: `pair_${i}`,
      tokenHash: String(i).padStart(64, '0'),
      codeHash: String(i + 10).padStart(64, '0'),
      label: null,
      createdAt: now,
      expiresAt: now + 60000,
    }, { maxTokens: 3 });
  }
  let inboxFullErr = null;
  try {
    mod.writePairingTokenToInbox(capStore, {
      id: 'pair_overflow',
      tokenHash: 'f'.repeat(64),
      codeHash: 'e'.repeat(64),
      label: null,
      createdAt: now,
      expiresAt: now + 60000,
    }, { maxTokens: 3 });
  } catch (e) {
    inboxFullErr = e;
  }
  assert(inboxFullErr, 'writePairingTokenToInbox must throw when inbox is full instead of evicting earlier links');
  const savedInbox = JSON.parse(fs.readFileSync(mod.pairingTokensFileFor(capStore), 'utf8'));
  assert(savedInbox.tokens.length === 3 && savedInbox.tokens[0].id === 'pair_0', `earlier links must remain intact; got ${show(savedInbox)}`);
});

test('T1: codes are bound to their client, redirect and resource; unknown clients are refused at the token endpoint (gates T3, T3a, T3b, T4, R7)', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_RATE_LIMITS: 'consent=500,authorize=500,token=500' }));
  try {
    const pair = await pairBrowser(mcp);
    const two = ['http://127.0.0.1:43210/callback', 'http://127.0.0.1:43211/callback'];
    const a = await registerClient(mcp.origin, { redirect_uris: two });
    const b = await registerClient(mcp.origin, { redirect_uris: two });
    const issue = async () => {
      const verifier = crypto.randomBytes(32).toString('base64url');
      const page = await openConsent(authorizeUrl(mcp.origin, { clientId: a.data.client_id, verifier }), { pairCookie: pair.cookie });
      const ok = await approveConsent(mcp.origin, page, OWNER);
      return { verifier, code: new URL(ok.json.redirect_to).searchParams.get('code') };
    };
    const base = (c) => ({ grant_type: 'authorization_code', code: c.code, redirect_uri: two[0], client_id: a.data.client_id, code_verifier: c.verifier, resource: mcp.mcpUrl });
    const c1 = await issue();
    const otherClient = await tokenPost(mcp.origin, { ...base(c1), client_id: b.data.client_id });
    assert(otherClient.status === 400 && otherClient.json.error === 'invalid_grant', `another client must not redeem the code; got ${otherClient.text}`);
    const c2 = await issue();
    const otherRedirect = await tokenPost(mcp.origin, { ...base(c2), redirect_uri: two[1] });
    assert(otherRedirect.status === 400 && otherRedirect.json.error === 'invalid_grant', `another registered redirect must not redeem the code; got ${otherRedirect.text}`);
    const c3 = await issue();
    const otherResource = await tokenPost(mcp.origin, { ...base(c3), resource: 'https://other.example/mcp' });
    assert(otherResource.status === 400 && otherResource.json.error === 'invalid_target', `another resource must not redeem the code; got ${otherResource.text}`);
    const c4 = await issue();
    const unknown = await tokenPost(mcp.origin, { ...base(c4), client_id: 'mcp_client_unknown' });
    assert(unknown.status === 400 && unknown.json.error === 'invalid_client', `an unknown client must get invalid_client; got ${unknown.text}`);
    const c5 = await issue();
    assert((await tokenPost(mcp.origin, base(c5))).status === 200, 'the right exchange must pass');
  } finally {
    await mcp.close();
  }
});

test('T2: refresh tokens expire, stay with their client and resource, may narrow scope but never widen it, and come only with offline_access (gates T7, T8, T9, T10, T14, H3)', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_RATE_LIMITS: 'consent=500,authorize=500,token=500' }));
  const short = await startMcpHttp(baseEnv({ TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC: '1' }));
  try {
    const pair = await pairBrowser(mcp);
    const pairShort = await pairBrowser(short);
    const reg = await registerClient(mcp.origin);
    const other = await registerClient(mcp.origin);
    const fresh = async () => (await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie })).tokens;
    const refresh = (t, extra = {}) => tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: reg.data.client_id, ...extra });

    const t1 = await fresh();
    const wrongClient = await refresh(t1, { client_id: other.data.client_id });
    assert(wrongClient.status === 400 && wrongClient.json.error === 'invalid_grant', `another client must not refresh; got ${wrongClient.text}`);
    const wrongResource = await refresh(t1, { resource: 'https://other.example/mcp' });
    assert(wrongResource.status === 400 && wrongResource.json.error === 'invalid_target', `another resource must not refresh; got ${wrongResource.text}`);
    const widen = await refresh(t1, { scope: 'mcp admin' });
    assert(widen.status === 400 && widen.json.error === 'invalid_scope', `a refresh must not widen scope; got ${widen.text}`);
    const narrow = await refresh(t1, { scope: 'offline_access' });
    assert(narrow.status === 200 && narrow.json.scope === 'offline_access', `a refresh may narrow scope; got ${narrow.text}`);
    const noMcp = await mcpPost(mcp, narrow.json.access_token);
    assert(noMcp.status === 403, `a token without the mcp scope must be refused at /mcp; got ${noMcp.status}`);

    const noOffline = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, scope: 'mcp', pairCookie: pair.cookie });
    assert(!noOffline.tokens.refresh_token, 'no refresh token without offline_access');
    const noRefreshGrant = await registerClient(mcp.origin, { grant_types: ['authorization_code'] });
    const noRefresh = await directAuthorizeAndExchange(mcp.origin, { clientId: noRefreshGrant.data.client_id, pairCookie: pair.cookie });
    assert(!noRefresh.tokens.refresh_token, 'no refresh token for a client without the refresh_token grant');

    const sreg = await registerClient(short.origin);
    const st = (await directAuthorizeAndExchange(short.origin, { clientId: sreg.data.client_id, pairCookie: pairShort.cookie })).tokens;
    await sleep(1300);
    const expired = await tokenPost(short.origin, { grant_type: 'refresh_token', refresh_token: st.refresh_token, client_id: sreg.data.client_id });
    assert(expired.status === 400 && expired.json.error === 'invalid_grant', `an expired refresh token must be refused; got ${expired.text}`);
  } finally {
    await mcp.close();
    await short.close();
  }
});

test('T3: authorize refuses on a page, never by redirect: response_type, scope, resource; and the allowlist of keys is re-checked on every token', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    for (const [label, extra] of [
      ['response_type=token', { response_type: 'token' }],
      ['no response_type', { response_type: null }],
      ['scope admin', { scope: 'mcp admin' }],
      ['resource elsewhere', { resource: 'https://attacker.example/mcp' }],
    ]) {
      const r = await fetch(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, extra }), { redirect: 'manual', headers: { Cookie: pair.cookie } });
      assert(r.status === 400 && !r.headers.get('location'), `${label}: must be refused with a page, no Location; got ${r.status} ${r.headers.get('location')}`);
      assert(/text\/html/.test(r.headers.get('content-type') || '') && r.headers.get('x-frame-options') === 'DENY', `${label}: the error page must carry the page headers`);
    }

    // The key allowlist is re-checked on every token: the same store under a server that no longer allows the key.
    const home = newHome();
    const store = path.join(tmp('tapestry-mcp-http-keys-'), 'mcp-oauth.json');
    const first = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home, TAPESTRY_MCP_OAUTH_STORE: store, TAPESTRY_MCP_PORT: '0' }));
    const pairFirst = await pairBrowser(first);
    const r1 = await registerClient(first.origin);
    const t = (await directAuthorizeAndExchange(first.origin, { clientId: r1.data.client_id, pairCookie: pairFirst.cookie })).tokens;
    const pendingCode = { verifier: crypto.randomBytes(32).toString('base64url') };
    const cpage = await openConsent(authorizeUrl(first.origin, { clientId: r1.data.client_id, verifier: pendingCode.verifier }), { pairCookie: pairFirst.cookie });
    pendingCode.code = new URL((await approveConsent(first.origin, cpage, OWNER)).json.redirect_to).searchParams.get('code');
    const port = new URL(first.origin).port;
    await first.close();
    const second = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home, TAPESTRY_MCP_OAUTH_STORE: store, TAPESTRY_MCP_PORT: port, TAPESTRY_MCP_ALLOWED_PUBKEYS: STRANGER.pubkey }));
    try {
      assert(pendingCode.code, 'a code was issued before the restart');
      const late = await tokenPost(second.origin, { grant_type: 'authorization_code', code: pendingCode.code, redirect_uri: 'http://127.0.0.1:43210/callback', client_id: r1.data.client_id, code_verifier: pendingCode.verifier, resource: second.mcpUrl });
      assert(late.status === 400 && late.json.error === 'invalid_grant', `a code approved by a key no longer allowed must not be redeemed; got ${late.text}`);
      assert((await mcpPost(second, t.access_token)).status === 401, 'a token from a key no longer allowed must get 401');
      const rr = await tokenPost(second.origin, { grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: r1.data.client_id });
      assert(rr.status === 400 && rr.json.error === 'invalid_grant', `its refresh token must be refused; got ${rr.text}`);
    } finally {
      await second.close();
    }
  } finally {
    await mcp.close();
  }
});

test('O1: /mcp refuses a request whose Origin is not this server, and accepts its own or none (MCP transport rule)', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    assert((await mcpPost(mcp, tokens.access_token, { Origin: 'https://evil.example' })).status === 403, 'a foreign Origin must get 403');
    assert((await mcpPost(mcp, tokens.access_token, { Origin: 'null' })).status === 403, 'Origin null must get 403');
    assert((await mcpPost(mcp, tokens.access_token, { Origin: mcp.origin })).status === 200, 'its own Origin passes');
    assert((await mcpPost(mcp, tokens.access_token)).status === 200, 'no Origin passes');
  } finally {
    await mcp.close();
  }
});

test('D5: on a public URL only that host is accepted, not the loopback names (gate H5)', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_PUBLIC_URL: 'https://mcp.example.test', TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback' }));
  try {
    // The server listens on 127.0.0.1 with an ephemeral port; read it from the OS.
    const lsof = execFileSync('lsof', ['-nP', '-a', '-p', String(mcp.proc.pid), '-iTCP', '-sTCP:LISTEN'], { encoding: 'utf8' });
    const m = lsof.match(/127\.0\.0\.1:(\d+)/);
    assert(m, `could not find the listening port: ${lsof}`);
    const origin = `http://127.0.0.1:${m[1]}`;
    const viaPublic = await rawHttpRequest(origin, '/.well-known/oauth-authorization-server', { method: 'GET', headers: { Host: 'mcp.example.test' } });
    assert(viaPublic.status === 200, `the public host must be served; got ${viaPublic.status}`);
    for (const host of ['localhost', `127.0.0.1:${m[1]}`, `localhost:${m[1]}`]) {
      const r = await rawHttpRequest(origin, '/.well-known/oauth-authorization-server', { method: 'GET', headers: { Host: host } });
      assert(r.status === 403, `Host ${host} must be refused on a public URL; got ${r.status}`);
    }
  } finally {
    await mcp.close();
  }
});

test('M3: metadata documents are fetched from the checked address only, capped, and their failures never echo upstream text', async () => {
  const cimd = await startCimdServer(TLS, 'http://127.0.0.1:43212/callback');
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: '1', NODE_EXTRA_CA_CERTS: TLS.certPath }));
  try {
    const pair = await pairBrowser(mcp);
    for (const p of ['/big.json', '/big-chunked.json', '/bad.json', '/missing.json', '/error-with-doc.json']) {
      const r = await fetch(authorizeUrl(mcp.origin, { clientId: `${cimd.base}${p}`, redirectUri: 'http://127.0.0.1:43212/callback' }), { redirect: 'manual', headers: { Cookie: pair.cookie } });
      const text = await r.text();
      assert(r.status === 400 && !r.headers.get('location'), `${p}: must be refused; got ${r.status}`);
      assert(!/UPSTREAM-SECRET-TEXT|404|Unexpected token|JSON/.test(text), `${p}: the refusal must not echo upstream text; got ${text}`);
      assert(/could not be used/.test(text), `${p}: the refusal must be the generic one; got ${text}`);
    }
    for (const bad of [`${cimd.base}/`, `${cimd.base}/a/../client.json`, `https://user@127.0.0.1:${new URL(cimd.base).port}/client.json`, `${cimd.base}/client.json#x`, `http://127.0.0.1:${new URL(cimd.base).port}/client.json`]) {
      const before = cimd.hits.length;
      const r = await fetch(authorizeUrl(mcp.origin, { clientId: bad, redirectUri: 'http://127.0.0.1:43212/callback' }), { redirect: 'manual', headers: { Cookie: pair.cookie } });
      assert(r.status === 400, `client_id ${bad} has a bad shape and must be refused; got ${r.status}`);
      assert(cimd.hits.length === before, `client_id ${bad} has a bad shape and must not be fetched at all; fetched ${show(cimd.hits.slice(before))}`);
    }

    const clients = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/clients.js')).href);
    // A host resolving to a private address is refused before any connection.
    let refused = null;
    try {
      await clients.resolveCheckedAddress(new URL('https://cimd.example/x.json'), { lookup: async () => [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }] });
    } catch (e) { refused = e; }
    assert(refused && /blocked/.test(refused.message), `any private answer must refuse the host; got ${refused}`);
    // The connection goes to the pinned address: this name has no DNS at all.
    const port = new URL(cimd.base).port;
    const got = await clients.fetchPinned(new URL(`https://cimd.invalid:${port}/client.json`), { address: '127.0.0.1', family: 4 }, { ca: TLS.cert });
    assert(JSON.parse(got.text).client_name === 'CIMD Loopback Client', 'the document must come from the pinned address');
  } finally {
    await mcp.close();
    await cimd.close();
  }
});


test('U1: the token service refuses a token whose grant is gone or revoked, expired, for another audience, or from a key no longer allowed, whatever the store holds', async () => {
  const tokensMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/tokens.js')).href);
  const now = Date.now();
  const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
  const grants = { live: { id: 'live', revoked: false }, dead: { id: 'dead', revoked: true } };
  const records = {
    [sha('ok')]: { grantId: 'live', scope: 'mcp', resource: 'http://127.0.0.1:9/mcp', pubkey: OWNER.pubkey, expiresAt: now + 60000 },
    [sha('revoked')]: { grantId: 'dead', scope: 'mcp', resource: 'http://127.0.0.1:9/mcp', pubkey: OWNER.pubkey, expiresAt: now + 60000 },
    [sha('orphan')]: { grantId: 'gone', scope: 'mcp', resource: 'http://127.0.0.1:9/mcp', pubkey: OWNER.pubkey, expiresAt: now + 60000 },
    [sha('expired')]: { grantId: 'live', scope: 'mcp', resource: 'http://127.0.0.1:9/mcp', pubkey: OWNER.pubkey, expiresAt: now - 1 },
    [sha('elsewhere')]: { grantId: 'live', scope: 'mcp', resource: 'http://127.0.0.1:8/mcp', pubkey: OWNER.pubkey, expiresAt: now + 60000 },
    [sha('stranger')]: { grantId: 'live', scope: 'mcp', resource: 'http://127.0.0.1:9/mcp', pubkey: STRANGER.pubkey, expiresAt: now + 60000 },
  };
  const store = { getAccessToken: async (h) => records[h] || null, getGrant: async (id) => grants[id] || null };
  const svc = tokensMod.createTokenService({ store, issuer: 'http://127.0.0.1:9', canonicalResource: 'http://127.0.0.1:9/mcp', allowedPubkeys: new Set([OWNER.pubkey]) });
  assert((await svc.verifyAccessToken('ok')).clientId === undefined, 'a good token verifies');
  for (const bad of ['revoked', 'orphan', 'expired', 'elsewhere', 'stranger', 'unknown']) {
    let err = null;
    try { await svc.verifyAccessToken(bad); } catch (e) { err = e; }
    assert(err, `the '${bad}' token must be refused`);
  }
});

test('L4: grants are capped; past the cap a new sign-in gets 503 naming the revoke command', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_MAX_GRANTS: '1' }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    const verifier = crypto.randomBytes(32).toString('base64url');
    const page = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, verifier }), { pairCookie: pair.cookie });
    const code = new URL((await approveConsent(mcp.origin, page, OWNER)).json.redirect_to).searchParams.get('code');
    const res = await tokenPost(mcp.origin, { grant_type: 'authorization_code', code, redirect_uri: 'http://127.0.0.1:43210/callback', client_id: reg.data.client_id, code_verifier: verifier, resource: mcp.mcpUrl });
    assert(res.status === 503 && /tapestry-mcp grants revoke/.test(res.json.error_description), `the second grant past a cap of 1 must get 503; got ${res.status} ${res.text}`);
  } finally {
    await mcp.close();
  }
});

test('W3: a redirect taken off the allowlist stops working for clients registered before, after a restart on the same store', async () => {
  const home = newHome();
  const store = path.join(tmp('tapestry-mcp-http-wl-'), 'mcp-oauth.json');
  const first = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home, TAPESTRY_MCP_OAUTH_STORE: store, TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'http://127.0.0.1:43210/callback' }));
  const reg = await registerClient(first.origin);
  assert(reg.status === 201, 'registered under the first list');
  const port = new URL(first.origin).port;
  await first.close();
  const second = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home, TAPESTRY_MCP_OAUTH_STORE: store, TAPESTRY_MCP_PORT: port, TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback' }));
  try {
    const pair = await pairBrowser(second);
    const r = await fetch(authorizeUrl(second.origin, { clientId: reg.data.client_id }), { redirect: 'manual', headers: { Cookie: pair.cookie } });
    assert(r.status === 400 && !r.headers.get('location'), `a redirect no longer listed must be refused; got ${r.status}`);
  } finally {
    await second.close();
  }
});

// ── P: Browser pairing (ADR 0006) ────────────────────────────────────────────────────────────────────────────────

test('P1: unpaired browser is refused on GET and POST /oauth/authorize with no code anywhere in the response, and two paired browsers cannot cross-submit', async () => {
  const cimd = await startCimdServer(TLS, 'http://127.0.0.1:43212/callback');
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: '1', NODE_EXTRA_CA_CERTS: TLS.certPath }));
  try {
    const reg = await registerClient(mcp.origin);
    // 1. Unpaired GET /oauth/authorize -> 403 HTML naming `tapestry-mcp pair` and where to run it; no Set-Cookie, no Location.
    const unpairedGet = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }));
    assert(unpairedGet.status === 403, `unpaired GET must return 403; got ${unpairedGet.status}`);
    assert(!unpairedGet.headers.get('location'), 'unpaired GET must not redirect');
    assert(!unpairedGet.setCookie, `unpaired GET must not set a cookie; got ${unpairedGet.setCookie}`);
    assert(!unpairedGet.data, 'unpaired GET must not render consent-data');
    assert(/tapestry-mcp pair/.test(unpairedGet.html) && /machine|server|host/i.test(unpairedGet.html),
      `unpaired page must tell the owner what to run and where; got ${unpairedGet.html}`);
    assert(!/code=/.test(unpairedGet.html), 'unpaired response must contain no code');

    // 2. Unpaired GET with a CIMD client_id must NOT trigger an outbound CIMD fetch.
    const hitsBefore = cimd.hits.length;
    const unpairedCimd = await fetch(authorizeUrl(mcp.origin, { clientId: cimd.validUrl, redirectUri: 'http://127.0.0.1:43212/callback' }), { redirect: 'manual' });
    assert(unpairedCimd.status === 403, `unpaired CIMD GET must return 403; got ${unpairedCimd.status}`);
    assert(cimd.hits.length === hitsBefore, `unpaired GET must not fetch CIMD; hits=${show(cimd.hits.slice(hitsBefore))}`);

    // 3. Even if an attacker obtains a valid pending page's CSRF + request_id + owner NIP-98 signature,
    //    POST /oauth/authorize without the pairing cookie is refused 403 with NO code in body or headers.
    const pairA = await pairBrowser(mcp, { label: 'Browser A' });
    const pairB = await pairBrowser(mcp, { label: 'Browser B' });
    const pageA = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pairA.cookie });
    assert(pageA.status === 200, `paired browser A must see consent page; got ${pageA.status}`);

    const noPairPost = await approveConsent(mcp.origin, pageA, OWNER, { pairCookie: '' });
    assert(noPairPost.status === 403 && noPairPost.json && noPairPost.json.error === 'access_denied',
      `POST without pairing cookie must be refused 403; got ${noPairPost.status} ${noPairPost.text}`);
    assert(!noPairPost.json.redirect_to && !/code=/.test(noPairPost.text), `no code in body: ${noPairPost.text}`);
    for (const [k, v] of noPairPost.headers.entries()) {
      assert(!/code=/.test(v), `no code in response header ${k}: ${v}`);
    }

    const wrongPairPost = await approveConsent(mcp.origin, pageA, OWNER, { pairCookie: 'tapestry_mcp_pair=bogus-secret' });
    assert(wrongPairPost.status === 403 && !/code=/.test(wrongPairPost.text), `bogus pairing cookie must be refused 403; got ${wrongPairPost.status}`);

    // Paired browser B cannot submit an approval for browser A's pending request.
    const crossBrowserPost = await approveConsent(mcp.origin, pageA, OWNER, { pairCookie: pairB.cookie });
    assert(crossBrowserPost.status === 403 && !/code=/.test(crossBrowserPost.text), `cross-browser POST must be refused 403; got ${crossBrowserPost.status}`);

    // Paired GET /oauth/authorize refuses speculative prefetch/preview headers without creating a pending consent slot.
    for (const hdr of [
      { 'Sec-Purpose': 'prefetch' },
      { Purpose: 'prefetch' },
      { 'X-Purpose': 'preview' },
      { 'X-Moz': 'prefetch' },
    ]) {
      const pfAuth = await fetch(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), {
        redirect: 'manual',
        headers: { Cookie: pairA.cookie, ...hdr },
      });
      assert(pfAuth.status === 400 && !pfAuth.headers.get('set-cookie'),
        `paired GET /oauth/authorize with prefetch header ${show(hdr)} must be refused 400 without Set-Cookie; got ${pfAuth.status}`);
    }

    // None of those refused attempts spent browser A's pending request: browser A can still approve.
    const okA = await approveConsent(mcp.origin, pageA, OWNER);
    assert(okA.status === 200 && /code=/.test(okA.json.redirect_to), `paired browser A must still approve; got ${okA.status} ${okA.text}`);
  } finally {
    await mcp.close();
    await cimd.close();
  }
});

test('P2: GET /oauth/pair never pairs or spends a link; POST requires pairing code, Origin, CSRF and owner NIP-07 signature, isolates link rate limits, expires after sync, bounds --ttl, and refuses full inbox', async () => {
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '1',
    TAPESTRY_MCP_RATE_LIMITS: 'pair=100,authorize=100,consent=100',
  }));
  const pubOrigin = 'https://pair-limit.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const isolated = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'pair=2',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'CF-Connecting-IP',
  }));
  try {
    const cliEnv = { TAPESTRY_HOME: mcp.home };
    // Plain-text `tapestry-mcp pair` prints both the URL and a short pairing code separate from the URL.
    const plainIssued = await runPair(['--ttl', '20', '--label', 'PlainCheck'], cliEnv);
    assert(plainIssued.code === 0, `plain pair failed: ${show(plainIssued)}`);
    const plainUrlMatch = plainIssued.out.match(/(https?:\/\/[^\s]+)/);
    const plainCodeMatch = plainIssued.out.match(/Pairing code:\s*([A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4})/);
    assert(plainUrlMatch && plainCodeMatch, `plain pair output must print URL and Pairing code; got ${show(plainIssued.out)}`);
    assert(!plainUrlMatch[1].includes(plainCodeMatch[1]) && !plainUrlMatch[1].toUpperCase().includes(plainCodeMatch[1].replace(/-/g, '')),
      `plain pair URL must never contain the pairing code: ${plainUrlMatch[1]}`);

    // 1. Issue a link with a 20s override; HEAD, prefetch (including X-Moz: prefetch), and repeated GETs (including link previewers) NEVER pair and NEVER spend the link.
    const issued = await runPair(['--json', '--ttl', '20', '--label', 'Main'], cliEnv);
    assert(issued.code === 0, `pair failed: ${show(issued)}`);
    const linkInfo = JSON.parse(issued.out);
    const link = linkInfo.url;
    const code = linkInfo.code;
    const rawToken = new URL(link).searchParams.get('token');
    assert(typeof code === 'string' && /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(code), `pair --json must return code; got ${show(linkInfo)}`);
    assert(!link.includes(code) && !link.toUpperCase().includes(code.replace(/-/g, '')), 'pairing code must never be in the URL');

    const headRes = await fetch(link, { method: 'HEAD', redirect: 'manual' });
    assert(headRes.status === 405, `HEAD /oauth/pair must return 405 without consuming; got ${headRes.status}`);

    for (const hdr of [
      { 'Sec-Purpose': 'prefetch' },
      { 'Sec-Purpose': 'prefetch;prerender' },
      { Purpose: 'prefetch' },
      { 'X-Purpose': 'preview' },
      { 'X-Moz': 'prefetch' },
    ]) {
      const pf = await fetch(link, { redirect: 'manual', headers: hdr });
      assert(pf.status === 400 && !pf.headers.get('set-cookie'), `prefetch ${show(hdr)} must be refused without cookie; got ${pf.status}`);
    }

    // Link previewers and repeated plain GETs only render the confirmation page with a pairing-code input and "Pair this browser" button, never echo the raw token or pairing code, never set the pairing cookie, and never spend the link.
    const previewGet = await openPairPage(link, { headers: { 'User-Agent': 'Slackbot-LinkExpanding 1.0' } });
    assert(previewGet.status === 200 && previewGet.data, `GET /oauth/pair must render challenge page; got ${previewGet.status}`);
    assert(!/tapestry_mcp_pair=/.test(previewGet.setCookie), `GET must NOT set the pairing cookie anywhere; got ${previewGet.setCookie}`);
    assert(!previewGet.html.includes(rawToken), 'GET /oauth/pair HTML must NOT echo raw pairing token');
    assert(!previewGet.html.includes(code) && !previewGet.html.toUpperCase().includes(code.replace(/-/g, '')),
      'GET /oauth/pair HTML must NOT echo pairing code');
    assert(/id="pair-code"/.test(previewGet.html) && /id="pair-btn"/.test(previewGet.html) && /Pair this browser/.test(previewGet.html),
      'pairing page must render pairing code input and "Pair this browser" button');
    assert(previewGet.data.content.includes(`Confirm this only on ${mcp.origin}.`),
      `pairing confirmation text must warn to confirm only on issuer; got ${previewGet.data.content}`);
    assert(previewGet.headers.get('cache-control') === 'no-store' && previewGet.headers.get('referrer-policy') === 'no-referrer'
      && previewGet.headers.get('x-frame-options') === 'DENY' && /history\.replaceState/.test(previewGet.html),
      'pairing page must carry no-store, no-referrer, X-Frame-Options DENY, and URL scrub');

    const ownerPage = await openPairPage(link);
    assert(ownerPage.status === 200 && ownerPage.data && ownerPage.requestId !== previewGet.requestId,
      'second GET on unspent link must succeed with a fresh challenge');

    // 2. Bad POSTs (Origin, CSRF, missing/wrong pairing code, STRANGER key, bad event shapes) MUST fail with no pairing cookie and MUST NOT burn the link.
    for (const [label, opts, wantStatus] of [
      ['missing Origin', { code, headers: { Origin: null } }, 403],
      ['foreign Origin', { code, headers: { Origin: 'https://evil.example' } }, 403],
      ['missing CSRF cookie', { code, headers: { Cookie: null } }, 403],
      ['wrong CSRF body', { code, body: { csrf: '0'.repeat(48) } }, 403],
    ]) {
      const bad = await submitPair(mcp.origin, ownerPage, OWNER, opts);
      assert(bad.status === wantStatus && !bad.setCookie, `${label} must return ${wantStatus} with no cookie; got ${bad.status} ${bad.text}`);
    }

    // Missing or wrong pairing code (even with a valid OWNER NIP-07 signature!) MUST return 400 with no cookie and MUST NOT burn the link.
    const missingCodePost = await submitPair(mcp.origin, ownerPage, OWNER);
    assert(missingCodePost.status === 400 && !missingCodePost.setCookie && /code/i.test(missingCodePost.text),
      `missing pairing code must return 400 without cookie; got ${missingCodePost.status} ${missingCodePost.text}`);
    const wrongCodePost = await submitPair(mcp.origin, ownerPage, OWNER, { code: 'AAAA-AAAA' });
    assert(wrongCodePost.status === 400 && !wrongCodePost.setCookie && /code/i.test(wrongCodePost.text),
      `wrong pairing code must return 400 without cookie; got ${wrongCodePost.status} ${wrongCodePost.text}`);

    // A link holder without the owner key submitting 8 wrong codes on the SAME peer cannot lock the owner out!
    for (let i = 0; i < 8; i += 1) {
      const sp = await openPairPage(link);
      const spRes = await submitPair(mcp.origin, sp, STRANGER, { code: 'BBBB-BBBB' });
      assert(spRes.status === 403 && spRes.json && spRes.json.error === 'access_denied' && !spRes.setCookie,
        `STRANGER NIP-07 signature on /oauth/pair must be refused 403 before attempt counting; got ${spRes.status} ${spRes.text}`);
    }

    // Wrong event shape (challenge tag or u=/oauth/authorize) refused 400, link STILL unspent!
    const badShapePage = await openPairPage(link);
    const challengeTagPost = await submitPair(mcp.origin, badShapePage, OWNER, { code, event: { extraTags: [['challenge', badShapePage.challenge]] } });
    assert(challengeTagPost.status === 400 && !challengeTagPost.setCookie, `event with challenge tag must be refused 400; got ${challengeTagPost.status}`);
    const wrongUrlPage = await openPairPage(link);
    const wrongUrlPost = await submitPair(mcp.origin, wrongUrlPage, OWNER, { code, event: { u: `${mcp.origin}/oauth/authorize` } });
    assert(wrongUrlPost.status === 400 && !wrongUrlPost.setCookie, `event for /oauth/authorize must be refused 400 on /oauth/pair; got ${wrongUrlPost.status}`);

    // 3. Parallel valid owner POSTs for the same link (including lowercase/spaced normalized code): open 10 pages, submit all 10 concurrently -> exactly 1 succeeds!
    const normalizedVariant = code.toLowerCase().replace('-', ' ');
    const pages = await Promise.all(Array.from({ length: 10 }, () => openPairPage(link)));
    assert(pages.every((p) => p.status === 200 && p.data), 'all 10 GETs before POST must render challenge pages');
    const parallel = await Promise.all(pages.map((p, i) => submitPair(mcp.origin, p, OWNER, { code: i % 2 === 0 ? code : normalizedVariant })));
    const winners = parallel.filter((r) => r.status === 200);
    assert(winners.length === 1, `10 parallel valid POSTs of one pairing link must yield exactly 1 success; got ${show(parallel.map((r) => r.status))}`);
    assert(parallel.filter((r) => r.status === 400 && !r.setCookie).length === 9, 'the other 9 POSTs must get 400 with no cookie');
    assert(winners[0].setCookie && winners[0].headers.get('cache-control') === 'no-store' && winners[0].headers.get('referrer-policy') === 'no-referrer',
      'winning POST must set pairing cookie with no-store and no-referrer');

    // Cross-endpoint non-interchangeability: a pairing event cannot approve /oauth/authorize.
    const reg = await registerClient(mcp.origin);
    const consentPage = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: winners[0].cookie });
    const crossApproval = await approveConsent(mcp.origin, consentPage, OWNER, { rawEvent: winners[0].event });
    assert(crossApproval.status === 400, `a /oauth/pair NIP-98 event must not approve /oauth/authorize; got ${crossApproval.status}`);

    // Second GET of the spent link is refused 400 with no cookie and warns the owner to check `tapestry-mcp pair list`.
    const reuseGet = await openPairPage(link);
    assert(reuseGet.status === 400 && !reuseGet.setCookie && /tapestry-mcp pair list/.test(reuseGet.html),
      `reusing a spent link must return 400 naming pair list; got ${reuseGet.status} ${reuseGet.html}`);

    // 4. Expired link AFTER syncing from inbox into _state.pairingTokens MUST be refused on both GET and POST!
    const shortIssued = JSON.parse((await runPair(['--json'], cliEnv)).out);
    const shortLink = shortIssued.url;
    const shortPage = await openPairPage(shortLink);
    assert(shortPage.status === 200 && shortPage.data, 'short link must open before expiry');
    await sleep(1250);
    const expiredPost = await submitPair(mcp.origin, shortPage, OWNER, { code: shortIssued.code });
    assert(expiredPost.status === 400 && !expiredPost.setCookie, `POST on synced-then-expired pairing link must return 400 with no cookie; got ${expiredPost.status} ${expiredPost.text}`);
    const expiredGet = await openPairPage(shortLink);
    assert(expiredGet.status === 400 && !expiredGet.setCookie, `GET on synced-then-expired pairing link must return 400 with no cookie; got ${expiredGet.status}`);

    // 5. Wrong-code attempt limit and isolated per-caller / GET-vs-POST link rate buckets.
    const isoPort = listeningPortOf(isolated.proc);
    const isoEnv = { TAPESTRY_HOME: isolated.home };
    const isoIssued = JSON.parse((await runPair(['--json', '--ttl', '60', '--label', 'IsoLink'], isoEnv)).out);
    // Stranger at IP A floods GETs on the leaked link -> 2x200 then 429; owner at IP B is unaffected (200)!
    const sGet1 = await openPairPage(isoIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '198.51.100.10' } });
    const sGet2 = await openPairPage(isoIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '198.51.100.10' } });
    const sGet3 = await openPairPage(isoIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '198.51.100.10' } });
    assert(sGet1.status === 200 && sGet2.status === 200 && sGet3.status === 429,
      `stranger leaked-link GET flood must hit 429 on IP A; got ${sGet1.status}, ${sGet2.status}, ${sGet3.status}`);

    // Owner at IP B opens the same link and even drains IP B's own GET bucket -> POST STILL succeeds because POST has its own bucket!
    const oGet1 = await openPairPage(isoIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '203.0.113.5' } });
    const oGet2 = await openPairPage(isoIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '203.0.113.5' } });
    const oGet3 = await openPairPage(isoIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '203.0.113.5' } });
    assert(oGet1.status === 200 && oGet2.status === 200 && oGet3.status === 429,
      `owner IP B must get 200 despite IP A flood, then hit its own GET cap; got ${oGet1.status}, ${oGet2.status}, ${oGet3.status}`);

    // Wrong-code attempt limit AND per-link pending-pair table protection:
    // (a) IP A exhausts 5 wrong codes -> 6th returns 429 even with right code, while owner IP B still pairs 200.
    // (b) Flooding a leaked link from 6 distinct IPs past global maxPending=20 NEVER blocks a fresh link (200) or the owner!
    const attemptSrv = await startMcpHttp(baseEnv({
      TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
      TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
      TAPESTRY_MCP_RATE_LIMITS: 'pair=100',
      TAPESTRY_MCP_MAX_PENDING: '20',
      TAPESTRY_MCP_CLIENT_IP_HEADER: 'CF-Connecting-IP',
    }));
    try {
      const aPort = listeningPortOf(attemptSrv.proc);
      const aIssued = JSON.parse((await runPair(['--json', '--ttl', '60', '--label', 'AttemptLink'], { TAPESTRY_HOME: attemptSrv.home })).out);
      const aPage = await openPairPage(aIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: aPort, headers: { 'CF-Connecting-IP': '198.51.100.77' } });
      for (let i = 0; i < 5; i += 1) {
        const w = await submitPair(pubOrigin, aPage, OWNER, {
          code: `ZZZZ-ZZZ${i + 2}`,
          hostHeader: 'pair-limit.example.test',
          rawPort: aPort,
          headers: { 'CF-Connecting-IP': '198.51.100.77' },
        });
        assert(w.status === 400 && !w.setCookie, `wrong code try ${i + 1}/5 must return 400; got ${w.status} ${w.text}`);
      }
      const aPage2 = await openPairPage(aIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: aPort, headers: { 'CF-Connecting-IP': '198.51.100.77' } });
      const sixth = await submitPair(pubOrigin, aPage2, OWNER, {
        code: aIssued.code,
        hostHeader: 'pair-limit.example.test',
        rawPort: aPort,
        headers: { 'CF-Connecting-IP': '198.51.100.77' },
      });
      assert(sixth.status === 429 && !sixth.setCookie, `6th attempt from locked-out IP A must return 429 even with the right code; got ${sixth.status} ${sixth.text}`);
      // Owner at IP B opens and pairs the SAME link cleanly!
      const bPage = await openPairPage(aIssued.url, { hostHeader: 'pair-limit.example.test', rawPort: aPort, headers: { 'CF-Connecting-IP': '203.0.113.88' } });
      const bPair = await submitPair(pubOrigin, bPage, OWNER, {
        code: aIssued.code,
        hostHeader: 'pair-limit.example.test',
        rawPort: aPort,
        headers: { 'CF-Connecting-IP': '203.0.113.88' },
      });
      assert(bPair.status === 200 && bPair.setCookie, `owner at IP B must still pair 200 after IP A hit attempt limit; got ${bPair.status} ${bPair.text}`);

      // Leaked-link pending-pair table flood: 6 addresses send 30 GETs (> maxPending=20) on leakedLink;
      // owner MUST still open a fresh link (200) AND pair on leakedLink without getting 503!
      const leaked = JSON.parse((await runPair(['--json', '--ttl', '60', '--label', 'Leaked'], { TAPESTRY_HOME: attemptSrv.home })).out);
      const fresh = JSON.parse((await runPair(['--json', '--ttl', '60', '--label', 'Fresh'], { TAPESTRY_HOME: attemptSrv.home })).out);
      for (let i = 0; i < 30; i += 1) {
        const fg = await openPairPage(leaked.url, {
          hostHeader: 'pair-limit.example.test',
          rawPort: aPort,
          headers: { 'CF-Connecting-IP': `198.51.103.${(i % 6) + 1}` },
        });
        assert(fg.status === 200, `leaked link GET ${i} should cap per-link without filling global table; got ${fg.status}`);
      }
      const freshOpen = await openPairPage(fresh.url, {
        hostHeader: 'pair-limit.example.test',
        rawPort: aPort,
        headers: { 'CF-Connecting-IP': '203.0.113.99' },
      });
      assert(freshOpen.status === 200 && freshOpen.data, `owner's fresh link MUST open 200 despite leaked-link flood; got ${freshOpen.status}`);
      const leakedOwnerOpen = await openPairPage(leaked.url, {
        hostHeader: 'pair-limit.example.test',
        rawPort: aPort,
        headers: { 'CF-Connecting-IP': '203.0.113.99' },
      });
      assert(leakedOwnerOpen.status === 200 && leakedOwnerOpen.data, `owner must also still open leaked link 200; got ${leakedOwnerOpen.status}`);
      // Even if the 6 flooding IPs send 12 more GETs while owner is typing the code, owner's page stays alive!
      for (let i = 0; i < 12; i += 1) {
        await openPairPage(leaked.url, {
          hostHeader: 'pair-limit.example.test',
          rawPort: aPort,
          headers: { 'CF-Connecting-IP': `198.51.103.${(i % 6) + 1}` },
        });
      }
      const leakedOwnerPair = await submitPair(pubOrigin, leakedOwnerOpen, OWNER, {
        code: leaked.code,
        hostHeader: 'pair-limit.example.test',
        rawPort: aPort,
        headers: { 'CF-Connecting-IP': '203.0.113.99' },
      });
      assert(leakedOwnerPair.status === 200 && leakedOwnerPair.setCookie,
        `owner's open pairing page must survive 6-IP churn and complete pairing 200; got ${leakedOwnerPair.status} ${leakedOwnerPair.text}`);
    } finally {
      await attemptSrv.close();
    }

    // Stranger at IP A exhausts IP A's POST bucket on `isolated` (pair=2: 2x403 then 429);
    // owner at IP B MUST STILL succeed 200 on POST (proving POST is isolated both from GET and across callers)!
    const sPost1 = await submitPair(pubOrigin, sGet1, OWNER, {
      code: isoIssued.code, body: { csrf: '0'.repeat(48) },
      hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '198.51.100.10' },
    });
    const sPost2 = await submitPair(pubOrigin, sGet1, OWNER, {
      code: isoIssued.code, body: { csrf: '0'.repeat(48) },
      hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '198.51.100.10' },
    });
    const sPost3 = await submitPair(pubOrigin, sGet1, OWNER, {
      code: isoIssued.code, body: { csrf: '0'.repeat(48) },
      hostHeader: 'pair-limit.example.test', rawPort: isoPort, headers: { 'CF-Connecting-IP': '198.51.100.10' },
    });
    assert(sPost1.status === 403 && sPost2.status === 403 && sPost3.status === 429,
      `stranger IP A must exhaust its own POST bucket (403, 403, 429); got ${sPost1.status}, ${sPost2.status}, ${sPost3.status}`);

    // Complete IP B's POST on `isolated` AFTER IP A drained POST and IP B drained GET -> MUST return 200!
    const oPost = await submitPair(pubOrigin, oGet1, OWNER, {
      code: isoIssued.code,
      hostHeader: 'pair-limit.example.test',
      rawPort: isoPort,
      headers: { 'CF-Connecting-IP': '203.0.113.5' },
    });
    assert(oPost.status === 200 && oPost.setCookie, `POST /oauth/pair must succeed in its own per-caller bucket; got ${oPost.status} ${oPost.text}`);

    // 6. Bogus / missing token is refused.
    const bogus = await fetch(`${mcp.origin}/oauth/pair?token=not-a-real-token`, { redirect: 'manual' });
    assert(bogus.status === 400 && !bogus.headers.get('set-cookie'), `bogus token must return 400; got ${bogus.status}`);
    const missing = await fetch(`${mcp.origin}/oauth/pair`, { redirect: 'manual' });
    assert(missing.status === 400 && !missing.headers.get('set-cookie'), `missing token must return 400; got ${missing.status}`);

    // 7. --ttl above 3600 seconds is refused by the CLI.
    const badTtl = await runPair(['--ttl', '3601'], cliEnv);
    assert(badTtl.code === 2 && /3600/.test(badTtl.err), `--ttl 3601 must exit 2 mentioning 3600; got ${show(badTtl)}`);

    // 8. Full inbox (20 unredeemed links) refuses the 21st instead of evicting the 1st.
    // Note: PlainCheck from step 0 is unredeemed in this inbox (1/20), so 19 more fill it to 20.
    const issuedUrls = [plainUrlMatch[1]];
    for (let i = 0; i < 19; i += 1) {
      const r = await runPair(['--json', '--ttl', '60', '--label', `Cap${i}`], cliEnv);
      assert(r.code === 0, `link ${i + 2}/20 must succeed; got ${show(r)}`);
      issuedUrls.push(JSON.parse(r.out).url);
    }
    const twentyFirst = await runPair(['--json', '--ttl', '60', '--label', 'Overflow'], cliEnv);
    assert(twentyFirst.code !== 0 && /20/.test(twentyFirst.err), `21st unredeemed link must fail instead of evicting #1; got ${show(twentyFirst)}`);
    const firstStillAlive = await openPairPage(issuedUrls[0]);
    assert(firstStillAlive.status === 200 && firstStillAlive.data, 'first issued link must still open after 21st was refused');
  } finally {
    await mcp.close();
    await isolated.close();
  }
});

test('P3: `tapestry-mcp pair list` (with pubkey/UA) and `pair revoke <id>` immediately end the browser AND all grants it approved; paired browser expiry and cap hold', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_MAX_PAIRED_BROWSERS: '2' }));
  const shortBrowser = await startMcpHttp(baseEnv({ TAPESTRY_MCP_PAIR_BROWSER_TTL_SEC: '1' }));
  const runGrants = (args, home) => new Promise((resolve) => {
    const proc = spawn(process.execPath, [BIN, 'grants', ...args], { env: cleanEnv({ TAPESTRY_HOME: home }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    proc.stdout.on('data', (d) => { out += d; });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => resolve({ code, out, err }));
  });
  try {
    const cliEnv = { TAPESTRY_HOME: mcp.home };
    const b1 = await pairBrowser(mcp, { label: 'Laptop', headers: { 'User-Agent': 'TapestryTestBrowser/1.0' } });
    const b2 = await pairBrowser(mcp, { label: 'Tablet' });

    // Third browser hits cap 2 on POST -> 503 naming `tapestry-mcp pair revoke`.
    const issued3 = JSON.parse((await runPair(['--json', '--label', 'Third'], cliEnv)).out);
    const page3 = await openPairPage(issued3.url);
    assert(page3.status === 200 && page3.data, 'third link page opens');
    const capRes = await submitPair(mcp.origin, page3, OWNER, { code: issued3.code });
    assert(capRes.status === 503 && !capRes.setCookie && /tapestry-mcp pair revoke/.test(capRes.text),
      `third paired browser past cap 2 must return 503 naming revoke; got ${capRes.status} ${capRes.text}`);

    // List paired browsers (JSON and plain), including pubkey and user_agent.
    const listed = await runPair(['list', '--json'], cliEnv);
    assert(listed.code === 0, `pair list --json failed: ${show(listed)}`);
    const rows = JSON.parse(listed.out).browsers;
    assert(rows.length === 2 && rows.every((b) => b.state === 'active' && b.pubkey === OWNER.pubkey), `expected 2 active browsers with owner pubkey; got ${show(rows)}`);
    const laptopRow = rows.find((b) => b.label === 'Laptop');
    assert(laptopRow && laptopRow.user_agent && laptopRow.user_agent.includes('TapestryTestBrowser/1.0'), `pair list must record user_agent; got ${show(laptopRow)}`);
    assert(rows.some((b) => b.label === 'Tablet'), `labels missing: ${show(rows)}`);
    const plain = await runPair(['list'], cliEnv);
    assert(plain.code === 0 && plain.out.includes(rows[0].id) && plain.out.includes('Laptop'), `plain list missing info: ${plain.out}`);

    // Approve grants from BOTH b1 and b2, plus leave an in-flight consent page and an unexchanged auth code from b1.
    const reg = await registerClient(mcp.origin);
    const sess1 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: b1.cookie });
    const sess2 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: b2.cookie });
    assert((await mcpPost(mcp, sess1.tokens.access_token)).status === 200, 'b1 grant works before revoke');
    assert((await mcpPost(mcp, sess2.tokens.access_token)).status === 200, 'b2 grant works before revoke');

    const pendingCodeVerifier = crypto.randomBytes(32).toString('base64url');
    const codePage = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, verifier: pendingCodeVerifier }), { pairCookie: b1.cookie });
    const pendingCode = new URL((await approveConsent(mcp.origin, codePage, OWNER)).json.redirect_to).searchParams.get('code');

    const inFlightPage = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: b1.cookie });
    assert(inFlightPage.status === 200, 'b1 opens consent page before revocation');

    // grants list --json records pairing_id on each grant.
    const grantsBefore = JSON.parse((await runGrants(['list', '--json'], mcp.home)).out).grants;
    assert(grantsBefore.some((g) => g.pairing_id === b1.browserId) && grantsBefore.some((g) => g.pairing_id === b2.browserId),
      `grants list --json must expose pairing_id; got ${show(grantsBefore)}`);

    // Revoke Laptop (b1) while server is running (no restart).
    const laptopId = laptopRow.id;
    const rv = await runPair(['revoke', laptopId], cliEnv);
    assert(rv.code === 0 && rv.out.includes(laptopId) && /grants/i.test(rv.out), `pair revoke failed or omitted grant notice: ${show(rv)}`);

    // Revoking b1 immediately ends its existing grants (access + refresh tokens) and unexchanged auth codes.
    assert((await mcpPost(mcp, sess1.tokens.access_token)).status === 401, 'revoking b1 must immediately end access tokens it approved');
    const ref1 = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: sess1.tokens.refresh_token, client_id: reg.data.client_id });
    assert(ref1.status === 400 && ref1.json.error === 'invalid_grant', `revoking b1 must end refresh tokens it approved; got ${ref1.status} ${ref1.text}`);
    const lateCode = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: pendingCode,
      redirect_uri: 'http://127.0.0.1:43210/callback',
      client_id: reg.data.client_id,
      code_verifier: pendingCodeVerifier,
      resource: mcp.mcpUrl,
    });
    assert(lateCode.status === 400 && lateCode.json.error === 'invalid_grant', `revoking b1 must end its unexchanged auth codes; got ${lateCode.status} ${lateCode.text}`);

    // Even the already-open consent page in b1 is immediately refused on POST, and new GET is 403.
    const latePost = await approveConsent(mcp.origin, inFlightPage, OWNER);
    assert(latePost.status === 403 && !/code=/.test(latePost.text), `revoked browser must be refused on in-flight POST; got ${latePost.status} ${latePost.text}`);
    const lateGet = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: b1.cookie });
    assert(lateGet.status === 403, `revoked browser must be refused on GET; got ${lateGet.status}`);

    // Meanwhile b2 and its existing grant STILL work!
    assert((await mcpPost(mcp, sess2.tokens.access_token)).status === 200, 'revoking b1 must NOT revoke grants approved by b2');
    const ok2 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: b2.cookie });
    assert(ok2.tokens.access_token, 'second paired browser must keep working after first is revoked');

    // Both lists reflect the revocation.
    const afterRows = JSON.parse((await runPair(['list', '--json'], cliEnv)).out).browsers;
    assert(afterRows.find((b) => b.id === laptopId).state === 'revoked', `expected revoked state; got ${show(afterRows)}`);
    const grantsAfter = JSON.parse((await runGrants(['list', '--json'], mcp.home)).out).grants;
    assert(grantsAfter.filter((g) => g.pairing_id === laptopId).every((g) => g.state === 'revoked'), `b1 grants must list as revoked; got ${show(grantsAfter)}`);
    assert(grantsAfter.filter((g) => g.pairing_id === b2.browserId).every((g) => g.state === 'active'), `b2 grants must remain active; got ${show(grantsAfter)}`);

    // Unknown browser id -> exit 1; unknown subcommand -> exit 2.
    const unk = await runPair(['revoke', 'browser_nope'], cliEnv);
    assert(unk.code === 1 && /no paired browser 'browser_nope'/.test(unk.err), `unknown revoke must exit 1; got ${show(unk)}`);
    const bad = await runPair(['frobnicate'], cliEnv);
    assert(bad.code === 2 && /Usage: tapestry-mcp pair/.test(bad.err), `bad subcommand must exit 2; got ${show(bad)}`);

    // Expired paired browser cookie is refused 403.
    const sb = await pairBrowser(shortBrowser, { label: 'Short' });
    const sreg = await registerClient(shortBrowser.origin);
    await sleep(1250);
    const expGet = await openConsent(authorizeUrl(shortBrowser.origin, { clientId: sreg.data.client_id }), { pairCookie: sb.cookie });
    assert(expGet.status === 403, `expired paired browser must be refused 403; got ${expGet.status}`);
  } finally {
    await mcp.close();
    await shortBrowser.close();
  }
});

test('P4: cookie traps settled: SameSite=Lax on pairing vs SameSite=Strict on CSRF; __Host- + Secure + exact Path=/ on https vs unprefixed on loopback http', async () => {
  const pubOrigin = 'https://pair.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const loop = await startMcpHttp(baseEnv());
  const pub = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
  }));
  try {
    // 1. Plain-HTTP loopback: unprefixed cookie names, NO Secure attribute (works on Safari/Firefox/Chrome loopback).
    const loopPair = await pairBrowser(loop);
    assert(/^tapestry_mcp_pair_csrf_/.test(loopPair.page.setCookie) && /;\s*Path=\/oauth\/pair(;|$)/.test(loopPair.page.setCookie)
      && /HttpOnly/.test(loopPair.page.setCookie) && /SameSite=Strict/.test(loopPair.page.setCookie) && !/;\s*Secure\b/i.test(loopPair.page.setCookie),
      `loopback pairing CSRF cookie attributes wrong: ${loopPair.page.setCookie}`);
    assert(/^tapestry_mcp_pair=/.test(loopPair.setCookie) && !/^__Host-/.test(loopPair.setCookie),
      `loopback pairing cookie must be unprefixed; got ${loopPair.setCookie}`);
    assert(/;\s*Path=\/(;|$)/.test(loopPair.setCookie) && /HttpOnly/.test(loopPair.setCookie) && /SameSite=Lax/.test(loopPair.setCookie)
      && !/;\s*Secure\b/i.test(loopPair.setCookie) && !/;\s*Domain=/i.test(loopPair.setCookie),
      `loopback pairing cookie attributes wrong: ${loopPair.setCookie}`);

    // 2. HTTPS public URL: pairing CSRF, pairing cookie, and consent CSRF cookies ALL carry __Host-, exact Path=/, HttpOnly, Secure, no Domain!
    const pubPort = listeningPortOf(pub.proc);
    const pubPair = await pairBrowser(pub, { hostHeader: 'pair.example.test', rawPort: pubPort });
    assert(/^__Host-tapestry_mcp_pair_csrf_/.test(pubPair.page.setCookie) && /;\s*Path=\/(;|$)/.test(pubPair.page.setCookie)
      && /HttpOnly/.test(pubPair.page.setCookie) && /SameSite=Strict/.test(pubPair.page.setCookie)
      && /;\s*Secure\b/.test(pubPair.page.setCookie) && !/;\s*Domain=/i.test(pubPair.page.setCookie),
      `https pairing CSRF cookie attributes wrong: ${pubPair.page.setCookie}`);
    assert(/^__Host-tapestry_mcp_pair=/.test(pubPair.setCookie), `https pairing cookie must use __Host- prefix; got ${pubPair.setCookie}`);
    assert(/;\s*Path=\/(;|$)/.test(pubPair.setCookie) && /HttpOnly/.test(pubPair.setCookie) && /SameSite=Lax/.test(pubPair.setCookie)
      && /;\s*Secure\b/.test(pubPair.setCookie) && !/;\s*Domain=/i.test(pubPair.setCookie),
      `https pairing cookie attributes wrong: ${pubPair.setCookie}`);

    // Register a listed client on the https public server and open /oauth/authorize.
    const reg = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, '/oauth/register', {
      method: 'POST',
      headers: { Host: 'pair.example.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'Pub Client', redirect_uris: [pubCb] }),
    });
    assert(reg.status === 201, `public register failed: ${reg.status} ${reg.body}`);
    const cid = JSON.parse(reg.body).client_id;
    const au = authorizeUrl(pubOrigin, { clientId: cid, redirectUri: pubCb });

    // Unprefixed cookie value tossed onto an https server MUST be refused!
    const plainPairVal = pubPair.cookie.replace(/^__Host-/, '');
    const tossed = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, `${au.pathname}${au.search}`, {
      method: 'GET',
      headers: { Host: 'pair.example.test', Cookie: plainPairVal },
    });
    assert(tossed.status === 403, `unprefixed pairing cookie on https server must be refused 403; got ${tossed.status}`);

    // Real __Host- pairing cookie opens consent page and receives __Host- CSRF cookie with exact Path=/, HttpOnly, SameSite=Strict, Secure.
    const consentRes = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, `${au.pathname}${au.search}`, {
      method: 'GET',
      headers: { Host: 'pair.example.test', Cookie: pubPair.cookie },
    });
    assert(consentRes.status === 200, `paired https authorize failed: ${consentRes.status}`);
    const csrfSc = Array.isArray(consentRes.headers['set-cookie']) ? consentRes.headers['set-cookie'][0] : (consentRes.headers['set-cookie'] || '');
    assert(/^__Host-tapestry_mcp_consent_/.test(csrfSc) && /;\s*Path=\/(;|$)/.test(csrfSc) && /HttpOnly/.test(csrfSc)
      && /SameSite=Strict/.test(csrfSc) && /;\s*Secure\b/.test(csrfSc) && !/;\s*Domain=/i.test(csrfSc),
      `https consent CSRF cookie must have __Host-, exact Path=/, HttpOnly, SameSite=Strict, Secure, no Domain; got ${csrfSc}`);

    // Unprefixed CSRF cookie on POST to https server MUST be refused even with valid __Host- pairing cookie.
    const pg = parseConsentPage(consentRes.body);
    const csrfCookie = csrfSc.split(';')[0];
    const postBody = JSON.stringify(pg.data.body);
    const ev = signApproval(OWNER, { url: pg.data.url, body: postBody, content: pg.data.content });
    const tossedCsrf = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, '/oauth/authorize', {
      method: 'POST',
      headers: {
        Host: 'pair.example.test',
        Origin: pubOrigin,
        'Content-Type': 'application/json',
        Cookie: mergeCookies(pubPair.cookie, csrfCookie.replace(/^__Host-/, '')),
        Authorization: nostrAuth(ev),
      },
      body: postBody,
    });
    assert(tossedCsrf.status === 403, `unprefixed CSRF cookie on https server must be refused 403; got ${tossedCsrf.status}`);

    // Real __Host- pairing cookie + real __Host- CSRF cookie succeeds!
    const ok = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, '/oauth/authorize', {
      method: 'POST',
      headers: {
        Host: 'pair.example.test',
        Origin: pubOrigin,
        'Content-Type': 'application/json',
        Cookie: mergeCookies(pubPair.cookie, csrfCookie),
        Authorization: nostrAuth(ev),
      },
      body: postBody,
    });
    assert(ok.status === 200 && /code=/.test(ok.body), `both __Host- cookies on https must approve; got ${ok.status} ${ok.body}`);
  } finally {
    await loop.close();
    await pub.close();
  }
});

test('P5: PairingLinkIssuer seam works identically for CLI file issuer and direct in-process store issuer with NIP-07 pairing, pairing code, and TTL cap', async () => {
  const storeMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
  const pairingMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/pairing.js')).href);

  const file = path.join(tmp('tapestry-mcp-pair-seam-'), 'mcp-oauth.json');
  const store = new storeMod.FileOAuthStore(file);
  const issuerOrigin = 'https://hosted.example.test';
  await store.setIssuer(issuerOrigin);

  const fileIssuer = pairingMod.assertPairingIssuer(pairingMod.createFilePairingIssuer({ storePath: file, publicOrigin: issuerOrigin }));
  const storeIssuer = pairingMod.assertPairingIssuer(pairingMod.createStorePairingIssuer({ store, publicOrigin: issuerOrigin }));
  const svc = pairingMod.createPairingService({
    store,
    issuer: issuerOrigin,
    instanceOrigin: 'https://graph.example.test',
    allowedPubkeys: new Set([OWNER.pubkey]),
  });

  for (const [name, linkIssuer] of [['fileIssuer', fileIssuer], ['storeIssuer', storeIssuer]]) {
    let overTtlErr = null;
    try { await linkIssuer.issuePairingLink({ label: name, ttlSec: 3601 }); } catch (e) { overTtlErr = e; }
    assert(overTtlErr && /3600/.test(overTtlErr.message), `${name}: ttlSec > 3600 must throw; got ${overTtlErr}`);

    const link = await linkIssuer.issuePairingLink({ label: name });
    assert(link.url.startsWith(`${issuerOrigin}/oauth/pair?token=`), `${name}: bad url ${link.url}`);
    assert(typeof link.code === 'string' && /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(link.code)
      && !link.url.includes(link.code), `${name}: must issue pairing code separate from URL; got ${show(link)}`);
    const token = new URL(link.url).searchParams.get('token');
    const opened = await svc.openPairingPage(token);
    assert(opened.ok && opened.entry && opened.setCsrfCookie.startsWith('__Host-tapestry_mcp_pair_csrf_'), `${name}: openPairingPage failed ${show(opened)}`);
    const wrongObj = {
      request_id: opened.entry.requestId,
      csrf: opened.entry.csrf,
      challenge: opened.entry.challenge,
      token_id: opened.entry.tokenId,
      pairing_code: 'AAAA-AAAA',
    };
    const wrongRaw = JSON.stringify(wrongObj);
    const wrongEv = signApproval(OWNER, { url: `${issuerOrigin}/oauth/pair`, body: wrongRaw, content: opened.entry.content });
    const wrongReq = new Request(`${issuerOrigin}/oauth/pair`, {
      method: 'POST',
      headers: {
        Origin: issuerOrigin,
        'Content-Type': 'application/json',
        Cookie: opened.setCsrfCookie.split(';')[0],
        Authorization: nostrAuth(wrongEv),
      },
      body: wrongRaw,
    });
    const wrongRes = await svc.completePairing(wrongReq, wrongRaw, wrongObj, { peerKey: '203.0.113.1' });
    assert(!wrongRes.ok && wrongRes.status === 400, `${name}: wrong pairing code must fail 400; got ${show(wrongRes)}`);
    const bodyObj = {
      request_id: opened.entry.requestId,
      csrf: opened.entry.csrf,
      challenge: opened.entry.challenge,
      token_id: opened.entry.tokenId,
      pairing_code: link.code.toLowerCase().replace('-', ''),
    };
    const rawBody = JSON.stringify(bodyObj);
    const ev = signApproval(OWNER, { url: `${issuerOrigin}/oauth/pair`, body: rawBody, content: opened.entry.content });
    const postReq = new Request(`${issuerOrigin}/oauth/pair`, {
      method: 'POST',
      headers: {
        Origin: issuerOrigin,
        'Content-Type': 'application/json',
        Cookie: opened.setCsrfCookie.split(';')[0],
        Authorization: nostrAuth(ev),
      },
      body: rawBody,
    });
    const redeemed = await svc.completePairing(postReq, rawBody, bodyObj, { peerKey: '203.0.113.1' });
    assert(redeemed.ok && redeemed.setCookie.startsWith('__Host-tapestry_mcp_pair='), `${name}: completePairing failed ${show(redeemed)}`);
    const req = new Request(`${issuerOrigin}/oauth/authorize`, { headers: { Cookie: redeemed.setCookie.split(';')[0] } });
    const auth = await svc.authenticateBrowser(req);
    assert(auth.paired && auth.browser.label === name && auth.browser.pubkey === OWNER.pubkey, `${name}: authenticateBrowser failed ${show(auth)}`);
    const list = await linkIssuer.listPairedBrowsers();
    assert(list.some((b) => b.id === auth.browser.id && b.state === 'active'), `${name}: list must include active browser`);
    const rev = await linkIssuer.revokePairedBrowser(auth.browser.id);
    assert(rev.ok, `${name}: revoke must succeed`);
    const after = await svc.authenticateBrowser(req);
    assert(!after.paired, `${name}: revoked browser must fail authenticateBrowser immediately`);
  }
});

test('P6: pairing POST enforces every NIP-98 signature gate alone without spending the link, and rejects non-JSON Content-Type', async () => {
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_RATE_LIMITS: 'pair=100,register=100,authorize=100,consent=100',
  }));
  try {
    const cliEnv = { TAPESTRY_HOME: mcp.home };
    const issued = JSON.parse((await runPair(['--json', '--ttl', '60', '--label', 'SigChecks'], cliEnv)).out);
    const { url: link, code } = issued;

    const checkRejected = async (label, buildOpts) => {
      const pg = await openPairPage(link);
      assert(pg.status === 200 && pg.data, `${label}: link must still open before rejected attempt; got ${pg.status}`);
      const res = await submitPair(mcp.origin, pg, OWNER, { code, ...buildOpts(pg) });
      assert(res.status === 400 && !res.setCookie,
        `${label} must return 400 with no pairing cookie; got ${res.status} ${res.text}`);
    };

    // 1. Invalid Schnorr signature (flipped hex digit) under OWNER's pubkey.
    await checkRejected('flipped signature hex', (pg) => {
      const body = JSON.stringify({ ...pg.data.body, pairing_code: code });
      const ev = signApproval(OWNER, { url: pg.data.url, body, content: pg.data.content });
      const flipped = (ev.sig[0] === '0' ? '1' : '0') + ev.sig.slice(1);
      return { rawEvent: { ...ev, sig: flipped } };
    });

    // 2. Signature produced by STRANGER with event.pubkey forged to OWNER.pubkey.
    await checkRejected('stranger sig with forged owner pubkey', (pg) => {
      const body = JSON.stringify({ ...pg.data.body, pairing_code: code });
      const ev = signApproval(STRANGER, { url: pg.data.url, body, content: pg.data.content });
      return { rawEvent: { ...ev, pubkey: OWNER.pubkey } };
    });

    // 3. Wrong payload hash (validly signed by OWNER over a different body).
    await checkRejected('wrong payload hash', () => ({ signedBody: '{"different":true}' }));

    // 4. Wrong signed content (words modified, validly signed by OWNER with valid payload).
    await checkRejected('wrong signed words', (pg) => ({ event: { content: `${pg.data.content} tampered` } }));

    // 5. Wrong HTTP method tag (GET instead of POST).
    await checkRejected('method=GET', () => ({ event: { method: 'GET' } }));

    // 6. Wrong event kinds (NIP-42 kind 22242 and kind 1).
    await checkRejected('kind 22242', () => ({ event: { kind: 22242 } }));
    await checkRejected('kind 1', () => ({ event: { kind: 1 } }));

    // 7. Outside the ±60s freshness window (recomputed per case at ±120s so parallel load never flakes).
    await checkRejected('created_at -120s', () => ({ event: { created_at: Math.floor(Date.now() / 1000) - 120 } }));
    await checkRejected('created_at +120s', () => ({ event: { created_at: Math.floor(Date.now() / 1000) + 120 } }));

    // 8. Wrong `u` tags (authorize URL, trailing slash, query string, duplicate `u` tags).
    await checkRejected('u=/oauth/authorize', () => ({ event: { u: `${mcp.origin}/oauth/authorize` } }));
    await checkRejected('u=/oauth/pair/', () => ({ event: { u: `${mcp.origin}/oauth/pair/` } }));
    await checkRejected('u with query token', () => ({ event: { u: link } }));
    await checkRejected('duplicate u tag', (pg) => ({ event: { extraTags: [['u', pg.data.url]] } }));

    // 9. Extra `challenge` tag.
    await checkRejected('extra challenge tag', (pg) => ({ event: { extraTags: [['challenge', pg.challenge]] } }));

    // 10. Tampered body.challenge WITH a fresh valid OWNER signature over the tampered body (payload matches tampered body!).
    await checkRejected('tampered body.challenge with matching payload', () => ({ body: { challenge: 'f'.repeat(64) } }));

    // 11. Tampered body.token_id WITH a fresh valid OWNER signature over the tampered body.
    await checkRejected('tampered body.token_id with matching payload', () => ({ body: { token_id: 'pair_other' } }));

    // 12. Strict Content-Type media-type parsing: `text/plain; x=application/json` must be refused 400 on /oauth/pair, /oauth/register, and /oauth/authorize.
    await checkRejected('spoofed Content-Type text/plain; x=application/json on /oauth/pair', () => ({
      headers: { 'Content-Type': 'text/plain; x=application/json' },
    }));
    const badRegCt = await fetch(`${mcp.origin}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; x=application/json' },
      body: JSON.stringify({ client_name: 'BadCT', redirect_uris: ['http://127.0.0.1:43210/callback'] }),
    });
    assert(badRegCt.status === 400, `spoofed Content-Type on /oauth/register must return 400; got ${badRegCt.status}`);

    // 13. None of the invalid attempts burned the link: a valid OWNER submission still pairs 200!
    const goodPage = await openPairPage(link);
    assert(goodPage.status === 200 && goodPage.data, 'link must remain live after all rejected signature checks');
    const paired = await submitPair(mcp.origin, goodPage, OWNER, { code });
    assert(paired.status === 200 && paired.setCookie, `valid OWNER submission must still succeed 200; got ${paired.status} ${paired.text}`);

    // Spoofed Content-Type on /oauth/authorize is also refused 400.
    const reg = await registerClient(mcp.origin);
    const consentPage = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: paired.cookie });
    const badAuthCt = await approveConsent(mcp.origin, consentPage, OWNER, {
      headers: { 'Content-Type': 'text/plain; x=application/json' },
    });
    assert(badAuthCt.status === 400, `spoofed Content-Type on /oauth/authorize must return 400; got ${badAuthCt.status}`);
  } finally {
    await mcp.close();
  }
});

// ── E: Exposure hardening & edge-case tests (ADR 0006) ───────────────────────────────────────────────────────────

test('E1: a flood from one caller leaves a paired owner unaffected across /mcp, token refresh, pairing, and new sign-in', async () => {
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_RATE_LIMITS: 'pair=2,register=3,authorize=3,consent=3,token=3',
    TAPESTRY_MCP_MAX_PENDING: '5',
  }));
  try {
    const pair1 = await pairBrowser(mcp, { label: 'Owner 1' });
    const reg = await registerClient(mcp.origin);
    assert(reg.status === 201, `register failed: ${reg.status}`);
    const sess1 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair1.cookie });

    // Stranger floods token, authorize GET, authorize POST, and pair from the same loopback peer (127.0.0.1).
    let token429 = 0;
    for (let i = 0; i < 10; i += 1) {
      const r = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: `junk-${i}`, client_id: reg.data.client_id });
      if (r.status === 429) token429 += 1;
    }
    assert(token429 >= 5, `stranger token flood must hit 429; got ${token429}`);

    let authGet429 = 0;
    for (let i = 0; i < 10; i += 1) {
      const r = await fetch(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { redirect: 'manual' });
      if (r.status === 429) authGet429 += 1;
    }
    assert(authGet429 >= 5, `stranger authorize GET flood must hit 429; got ${authGet429}`);

    let authPost429 = 0;
    for (let i = 0; i < 10; i += 1) {
      const r = await fetch(`${mcp.origin}/oauth/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: mcp.origin },
        body: JSON.stringify({ decision: 'deny', request_id: 'nope', csrf: 'nope' }),
      });
      if (r.status === 429) authPost429 += 1;
    }
    assert(authPost429 >= 5, `stranger authorize POST flood must hit 429; got ${authPost429}`);

    let pair429 = 0;
    for (let i = 0; i < 10; i += 1) {
      const r = await fetch(`${mcp.origin}/oauth/pair?token=bogus-${i}`, { redirect: 'manual' });
      if (r.status === 429) pair429 += 1;
    }
    assert(pair429 >= 5, `stranger pair flood must hit 429; got ${pair429}`);

    // While all unauthenticated buckets are at 429, the owner's /mcp, refresh, new pairing link, and new sign-in ALL succeed!
    assert((await mcpPost(mcp, sess1.tokens.access_token)).status === 200, 'owner /mcp must succeed during flood');

    const ref = await tokenPost(mcp.origin, {
      grant_type: 'refresh_token',
      refresh_token: sess1.tokens.refresh_token,
      client_id: reg.data.client_id,
    });
    assert(ref.status === 200 && ref.json.access_token && ref.json.refresh_token, `owner refresh must succeed during token flood; got ${ref.status} ${ref.text}`);
    assert((await mcpPost(mcp, ref.json.access_token)).status === 200, 'refreshed owner token must work on /mcp');

    // A fresh real one-time pairing link still works during the bogus-token flood.
    const pair2 = await pairBrowser(mcp, { label: 'Owner 2' });
    assert(pair2.cookie, 'owner pairing link must succeed during pair flood');

    // A paired browser can still sign in end-to-end (authorize GET, consent POST, auth code exchange, /mcp) during all floods!
    const sess2 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair2.cookie });
    assert(sess2.tokens.access_token, 'paired owner sign-in must succeed during floods');
    assert((await mcpPost(mcp, sess2.tokens.access_token)).status === 200, 'new owner session must work on /mcp');

    // Even if pair1 drains its OWN authorize bucket, pair2 is still unaffected!
    for (let i = 0; i < 4; i += 1) {
      await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair1.cookie });
    }
    const p1Limited = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair1.cookie });
    assert(p1Limited.status === 429, `pair1 must hit its own authorize limit; got ${p1Limited.status}`);
    const p2Ok = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair2.cookie });
    assert(p2Ok.status === 200, `pair2 must be isolated from pair1's authorize limit; got ${p2Ok.status}`);
  } finally {
    await mcp.close();
  }
});

test('E2: per-caller rate limiter groups IPv6 by /64 and /48, resists self-reset under churn, protects authorized clients from eviction, hashes registrant keys, and enforces safe client IP header rules', async () => {
  const limitsMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/limits.js')).href);
  // 1. IPv6 /64 (default) and /48 (registration) grouping & extractPeerKey rightmost + normalization.
  assert(limitsMod.normalizeRemoteAddress('2001:0db8:0001:0002::1') === '2001:db8:1:2::/64',
    `IPv6 must normalize to /64; got ${limitsMod.normalizeRemoteAddress('2001:0db8:0001:0002::1')}`);
  assert(limitsMod.normalizeRemoteAddress('2001:db8:1:2:ffff:ffff:ffff:ffff') === '2001:db8:1:2::/64',
    'any host inside the same IPv6 /64 must map to the same caller key');
  assert(limitsMod.normalizeRemoteAddress('2001:db8:0:1::1', { ipv6Prefix: 48 }) === '2001:db8:0::/48'
    && limitsMod.normalizeRemoteAddress('2001:db8:0:99::1', { ipv6Prefix: 48 }) === '2001:db8:0::/48',
    'IPv6 /48 grouping must collapse distinct /64 subnets inside one /48 to a single key');
  assert(limitsMod.normalizeRemoteAddress('::1') === '::1', '::1 stays ::1');
  assert(limitsMod.normalizeRemoteAddress('::ffff:198.51.100.9') === '198.51.100.9', 'IPv4-mapped IPv6 normalizes to IPv4');
  const multiHdrReq = new Request('https://limit.example.test/oauth/register', {
    headers: { 'cf-connecting-ip': '198.51.100.1, 2001:db8:a:b::42' },
  });
  assert(limitsMod.extractPeerKey(multiHdrReq, '127.0.0.1', 'cf-connecting-ip') === '2001:db8:a:b::/64',
    `extractPeerKey must take rightmost entry and normalize IPv6 to /64; got ${limitsMod.extractPeerKey(multiHdrReq, '127.0.0.1', 'cf-connecting-ip')}`);
  assert(limitsMod.extractPeerKey(multiHdrReq, '127.0.0.1', 'cf-connecting-ip', { ipv6Prefix: 48 }) === '2001:db8:a::/48',
    `extractPeerKey with ipv6Prefix 48 must normalize IPv6 to /48; got ${limitsMod.extractPeerKey(multiHdrReq, '127.0.0.1', 'cf-connecting-ip', { ipv6Prefix: 48 })}`);

  // 2. Unit tests with fake clock: per-caller isolation, IPv6 flood containment, refill rate, anti-self-reset under churn.
  let now = 1_000_000;
  const lim = limitsMod.createRateLimiter({ pair: 2, register: 2, authorize: 2, consent: 2, token: 6 }, () => now, { maxCallerBuckets: 8 });
  assert(lim.take('register', 'peer:1.1.1.1').ok && lim.take('register', 'peer:1.1.1.1').ok, 'caller A uses 2 tokens');
  assert(!lim.take('register', 'peer:1.1.1.1').ok, 'caller A 3rd is refused');
  assert(lim.take('register', 'peer:2.2.2.2').ok, 'caller B is unaffected by caller A');

  // IPv6 /64 rotation collapses into ONE bucket and is throttled after 2 requests.
  const v6Key0 = `peer:${limitsMod.normalizeRemoteAddress('2001:db8:9:9::1')}`;
  const v6Key1 = `peer:${limitsMod.normalizeRemoteAddress('2001:db8:9:9::2')}`;
  const v6Key2 = `peer:${limitsMod.normalizeRemoteAddress('2001:db8:9:9::3')}`;
  assert(v6Key0 === v6Key1 && v6Key1 === v6Key2, 'all hosts in one /64 share one key');
  assert(lim.take('register', v6Key0).ok && lim.take('register', v6Key1).ok && !lim.take('register', v6Key2).ok,
    '3rd host in same IPv6 /64 must be rate limited');

  // Refill rate for token=6/min is 1 token every 10,000 ms (NOT every 1,000 ms).
  for (let i = 0; i < 6; i += 1) assert(lim.take('token', 'grant:g1', { lane: 'owner' }).ok, `drain ${i}`);
  assert(!lim.take('token', 'grant:g1', { lane: 'owner' }).ok, 'drained');
  now += 1500;
  assert(!lim.take('token', 'grant:g1', { lane: 'owner' }).ok, '1.5s is NOT enough to refill a 6/min bucket');
  now += 9000; // total +10.5s -> 1.05 tokens
  assert(lim.take('token', 'grant:g1', { lane: 'owner' }).ok, '10.5s refills one token');

  // LRU recency refresh: among buckets with equal remaining tokens, touching a key keeps it in the table
  // ahead of older untouched peers when a new caller forces eviction.
  const lruLim = limitsMod.createRateLimiter({ pair: 3, register: 3, authorize: 3, consent: 3, token: 3 }, () => now, { maxCallerBuckets: 4 });
  assert(lruLim.take('authorize', 'peer:hot').ok, 'hot #1 (2 left)');
  assert(lruLim.take('authorize', 'peer:cold-1').ok && lruLim.take('authorize', 'peer:cold-1').ok, 'cold-1 (1 left)');
  assert(lruLim.take('authorize', 'peer:cold-2').ok && lruLim.take('authorize', 'peer:cold-2').ok, 'cold-2 (1 left)');
  assert(lruLim.take('authorize', 'peer:cold-3').ok && lruLim.take('authorize', 'peer:cold-3').ok, 'cold-3 (1 left)');
  assert(lruLim.take('authorize', 'peer:hot').ok, 'hot #2 (1 left, refreshed to MRU)');
  assert(lruLim.take('authorize', 'peer:newcomer').ok, 'newcomer evicts cold-1, NOT recently touched peer:hot');
  assert(lruLim.take('authorize', 'peer:hot').ok, 'hot #3 uses its last token (0 left)');
  assert(!lruLim.take('authorize', 'peer:hot').ok, 'hot #4 must be refused (proving peer:hot was not evicted & reset)');

  // Highest-remaining-tokens eviction: 1-shot decoys (higher tokens) MUST NOT evict an exhausted bucket
  // that is nearly refilled, so it recovers on its normal refill schedule rather than getting reset by the filter.
  let hiNow = 5_000_000;
  const hiLim = limitsMod.createRateLimiter({ pair: 2, register: 2, authorize: 2, consent: 2, token: 2 }, () => hiNow, { maxCallerBuckets: 4 });
  assert(hiLim.take('register', 'peer:nearly').ok && hiLim.take('register', 'peer:nearly').ok && !hiLim.take('register', 'peer:nearly').ok, 'nearly exhausted');
  hiNow += 29_000; // 0.967 tokens (< 1, still exhausted, < 1.0 of a 1-shot decoy)
  for (let i = 0; i < 10; i += 1) assert(hiLim.take('register', `peer:oneshot-${i}`).ok, `oneshot ${i}`);
  hiNow += 2_000; // total +31s -> peer:nearly has 1.033 tokens ONLY if it stayed in the table instead of being evicted to the Bloom filter
  assert(hiLim.take('register', 'peer:nearly').ok, '1-shot decoys must not displace a lower-token bucket into the exhausted filter');

  // Anti-self-reset: draining caller A, then churning 200 distinct decoy keys (both 1-shot AND fully drained)
  // MUST NOT reset caller A's limit, while keeping memory bounded <= 8 and allowing a fresh honest caller!
  assert(lim.take('register', 'peer:A').ok && lim.take('register', 'peer:A').ok && !lim.take('register', 'peer:A').ok, 'peer:A exhausted');
  for (let i = 0; i < 200; i += 1) {
    lim.take('register', `peer:decoy-once-${i}`);
  }
  assert(!lim.take('register', 'peer:A').ok, '1-shot decoy churn MUST NOT evict/reset exhausted peer:A');
  for (let i = 0; i < 200; i += 1) {
    lim.take('register', `peer:198.51.100.${i}`);
    lim.take('register', `peer:198.51.100.${i}`);
    lim.take('register', `peer:198.51.100.${i}`);
  }
  assert(lim.stats().callerBuckets.register <= 8, `caller bucket map must stay <= cap 8; got ${show(lim.stats())}`);
  assert(!lim.take('register', 'peer:A').ok, 'fully drained decoy churn MUST STILL NOT reset exhausted peer:A');
  assert(!lim.take('register', 'peer:198.51.100.199').ok, 'most-recent flooder stays throttled');
  assert(lim.take('register', 'peer:203.0.113.7').ok, 'fresh honest caller MUST NOT be locked out by a poisoned overflow bucket');
  assert(lim.take('register', 'paired:owner-1', { lane: 'owner' }).ok, 'owner lane must survive caller-map flood');
  // After two rotation epochs (65s), both peer:A and an evicted-only Bloom-remembered key (peer:198.51.100.0) recover cleanly.
  now += 65_000;
  assert(lim.take('register', 'peer:A').ok, 'peer:A must recover after the refill window passes');
  assert(lim.take('register', 'peer:198.51.100.0').ok, 'an evicted exhausted key remembered only in the Bloom filter must recover after rotation');

  // 3. HTTP integration: TAPESTRY_MCP_CLIENT_IP_HEADER separates callers, IPv6 /48 groups /oauth/register,
  //    a client with a pending consent page or live authorization code is never evicted by unused registration churn,
  //    and plaintext registrant IPs are never written to disk.
  const pubOrigin = 'https://limit.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const withHdrStore = path.join(tmp('tapestry-mcp-n2b-store-'), 'mcp-oauth.json');
  const withHdr = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: withHdrStore,
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'register=2',
    TAPESTRY_MCP_MAX_CLIENTS: '3',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'CF-Connecting-IP',
  }));
  const withoutHdr = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'register=2',
  }));
  try {
    // Public URL on loopback without TAPESTRY_MCP_CLIENT_IP_HEADER logs a startup warning about shared /oauth/register bucket.
    assert(/TAPESTRY_MCP_CLIENT_IP_HEADER/.test(withoutHdr.stderr()) && /\/oauth\/register/.test(withoutHdr.stderr()),
      `public loopback server without TAPESTRY_MCP_CLIENT_IP_HEADER must warn about shared /oauth/register bucket; stderr=${show(withoutHdr.stderr())}`);

    const p1 = listeningPortOf(withHdr.proc);
    const regVia = (port, ip, name = 'C') => rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/register', {
      method: 'POST',
      headers: { Host: 'limit.example.test', 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ client_name: name, redirect_uris: [pubCb] }),
    });
    assert((await regVia(p1, '198.51.100.1')).status === 201, 'IP1 #1');
    assert((await regVia(p1, '198.51.100.1')).status === 201, 'IP1 #2');
    assert((await regVia(p1, '198.51.100.1')).status === 429, 'IP1 #3 limited');

    // Distinct /64s inside one IPv6 /48 share ONE /oauth/register rate-limit bucket (limit 2 -> 3rd gets 429).
    assert((await regVia(p1, '2001:db8:0:1::1', 'V6a')).status === 201, 'IPv6 /48 #1');
    assert((await regVia(p1, '2001:db8:0:2::1', 'V6b')).status === 201, 'IPv6 /48 #2');
    assert((await regVia(p1, '2001:db8:0:3::1', 'V6c')).status === 429, '3rd /64 in same IPv6 /48 must get 429 on /oauth/register');

    // Mid-sign-in eviction protection: honest client registers from 203.0.113.7, paired browser opens authorize,
    // then 8 distinct IPv4 addresses register past maxClients=3 -> honest client MUST NOT be evicted and token exchange MUST return 200!
    const pubPair = await pairBrowser(withHdr, { hostHeader: 'limit.example.test', rawPort: p1 });
    const honestReg = await regVia(p1, '203.0.113.7', 'Claude');
    assert(honestReg.status === 201, `honest register must succeed; got ${honestReg.status}`);
    const honestCid = JSON.parse(honestReg.body).client_id;
    const verifier = crypto.randomBytes(32).toString('base64url');
    const au = authorizeUrl(pubOrigin, { clientId: honestCid, redirectUri: pubCb, verifier });
    const consentRes = await rawHttpRequest(`http://127.0.0.1:${p1}`, `${au.pathname}${au.search}`, {
      method: 'GET',
      headers: { Host: 'limit.example.test', Cookie: pubPair.cookie },
    });
    assert(consentRes.status === 200, `paired authorize for honest client must open; got ${consentRes.status}`);
    const pg = parseConsentPage(consentRes.body);
    const csrfCookie = (Array.isArray(consentRes.headers['set-cookie']) ? consentRes.headers['set-cookie'][0] : (consentRes.headers['set-cookie'] || '')).split(';')[0];

    for (let i = 2; i <= 9; i += 1) {
      assert((await regVia(p1, `198.51.100.${i}`, `Flood${i}`)).status === 201, `distinct IP ${i} evicts only unprotected unused clients`);
    }

    // Complete owner approval + token exchange for honestCid -> must succeed 200!
    const approveBody = JSON.stringify(pg.data.body);
    const approveEv = signApproval(OWNER, { url: pg.data.url, body: approveBody, content: pg.data.content });
    const approveRes = await rawHttpRequest(`http://127.0.0.1:${p1}`, '/oauth/authorize', {
      method: 'POST',
      headers: {
        Host: 'limit.example.test',
        Origin: pubOrigin,
        'Content-Type': 'application/json',
        Cookie: mergeCookies(pubPair.cookie, csrfCookie),
        Authorization: nostrAuth(approveEv),
      },
      body: approveBody,
    });
    assert(approveRes.status === 200 && /code=/.test(approveRes.body), `owner approval must succeed; got ${approveRes.status} ${approveRes.body}`);
    const code = new URL(JSON.parse(approveRes.body).redirect_to).searchParams.get('code');
    const tokRes = await rawHttpRequest(`http://127.0.0.1:${p1}`, '/oauth/token', {
      method: 'POST',
      headers: { Host: 'limit.example.test', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: pubCb,
        client_id: honestCid,
        code_verifier: verifier,
      }).toString(),
    });
    assert(tokRes.status === 200 && JSON.parse(tokRes.body).access_token,
      `authorized client must survive distinct-IP flood and complete token exchange 200; got ${tokRes.status} ${tokRes.body}`);

    // Plaintext registrant IP addresses AND unsalted SHA-256 prefixes of registrant IPs must NOT be stored on disk.
    const rawStore = fs.readFileSync(withHdrStore, 'utf8');
    const unsaltedIpPrefix = crypto.createHash('sha256').update('198.51.100.9').digest('hex').slice(0, 16);
    assert(!rawStore.includes('203.0.113.7') && !rawStore.includes('198.51.100.'),
      'store file must not persist plaintext registrant IP addresses');
    assert(!rawStore.includes(unsaltedIpPrefix),
      'store file must key callerKeyHash with a secret HMAC rather than an unsalted reversible SHA-256 prefix');
    assert(!rawStore.includes('"authorizedAt"'),
      'store file must not persist redundant authorizedAt stamps (pending consent and live auth codes protect clients)');

    const p2 = listeningPortOf(withoutHdr.proc);
    assert((await regVia(p2, '198.51.100.1')).status === 201, 'unset #1');
    assert((await regVia(p2, '203.0.113.2')).status === 201, 'unset #2');
    assert((await regVia(p2, '192.0.2.3')).status === 429, 'forged CF-Connecting-IP must be ignored when TAPESTRY_MCP_CLIENT_IP_HEADER is unset');
  } finally {
    await withHdr.close();
    await withoutHdr.close();
  }
});

test('E3: CIMD fetch enforces overall wall-clock deadline, concurrency cap, negative cache, token code-first check, and blocks IPv6 special/NAT64/6to4/IPv4-compat ranges', async () => {
  const clientsMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/clients.js')).href);
  const storeMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);

  // 1. Trickle server sends 1 byte every 350 ms (total > 7 s); fetchPinned with timeoutMs 800 MUST abort near 800 ms.
  const trickleTimers = new Set();
  const trickleSrv = https.createServer({ key: TLS.key, cert: TLS.cert }, (req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    const body = '{"client_id":"x"}         ';
    let i = 0;
    const t = setInterval(() => {
      if (i >= body.length) { clearInterval(t); trickleTimers.delete(t); res.end(); return; }
      res.write(body[i++]);
    }, 350);
    trickleTimers.add(t);
    req.on('close', () => { clearInterval(t); trickleTimers.delete(t); });
  });
  await new Promise((r) => trickleSrv.listen(0, '127.0.0.1', r));
  try {
    const u = new URL(`https://localhost:${trickleSrv.address().port}/client.json`);
    const t0 = Date.now();
    let err = null;
    try {
      await clientsMod.fetchPinned(u, { address: '127.0.0.1', family: 4 }, { timeoutMs: 800, ca: TLS.cert });
    } catch (e) {
      err = e;
    }
    const elapsed = Date.now() - t0;
    assert(err && /timed out/i.test(err.message), `trickle fetch must reject with timeout; got ${err}`);
    assert(elapsed < 2200, `overall deadline must stop trickle fetch promptly (<2.2s); took ${elapsed}ms`);
  } finally {
    for (const t of trickleTimers) clearInterval(t);
    await new Promise((r) => trickleSrv.close(() => r()));
  }

  // 2. Concurrency cap + in-flight deduplication + negative cache.
  const store = new storeMod.FileOAuthStore(path.join(tmp('tapestry-mcp-n3-'), 'store.json'));
  const pendingResolvers = [];
  let fetchCalls = 0;
  const reg = clientsMod.createClientRegistry({
    store,
    maxConcurrentCimdFetches: 2,
    negativeCacheTtlMs: 5000,
    resolveAddress: async () => ({ address: '93.184.216.34', family: 4 }),
    fetchDocument: async (url) => {
      fetchCalls += 1;
      if (url.pathname === '/fail.json') throw new Error('boom');
      return new Promise((resolve) => pendingResolvers.push({ url: url.href, resolve }));
    },
  });
  const pA1 = reg.resolveClient('https://a.example/c1.json');
  const pA2 = reg.resolveClient('https://a.example/c1.json'); // coalesced onto pA1
  const pB = reg.resolveClient('https://b.example/c2.json');
  await sleep(20);
  assert(fetchCalls === 2, `identical concurrent URL must coalesce to 1 fetch (total 2); got ${fetchCalls}`);
  // Timeout race guarantees removing the concurrency cap fails cleanly instead of hanging.
  const pC = await Promise.race([
    reg.resolveClient('https://c.example/c3.json'),
    sleep(1000).then(() => { throw new Error('over-cap resolveClient hung instead of returning 503'); }),
  ]);
  assert(!pC.ok && pC.status === 503, `3rd distinct concurrent fetch past cap 2 must be refused 503; got ${show(pC)}`);
  assert(fetchCalls === 2, `refused over-cap fetch must not call fetchDocument; got ${fetchCalls}`);

  // Owner-lane CIMD fetches have their own reserved slots and MUST NOT be blocked by full non-owner slots!
  const pOwner = reg.resolveClient('https://owner.example/c-owner.json', { ownerLane: true });
  await sleep(20);
  assert(fetchCalls === 3, `owner-lane CIMD fetch must bypass full non-owner slots; got fetchCalls=${fetchCalls}`);

  for (const item of pendingResolvers) {
    item.resolve({ text: JSON.stringify({ client_id: item.url, client_name: 'OK', redirect_uris: ['https://app.example/cb'] }), cacheControl: 'no-store' });
  }
  const [rA1, rA2, rB, rOwner] = await Promise.all([pA1, pA2, pB, pOwner]);
  assert(rA1.ok && rA2.ok && rB.ok && rOwner.ok, 'in-flight coalesced and owner-lane fetches must succeed');

  // Whole-fetch deadline includes DNS resolution (hung lookup or hung resolveAddress aborts at deadline).
  const dnsHangStart = Date.now();
  let dnsHangErr = null;
  try {
    await Promise.race([
      clientsMod.resolveCheckedAddress(new URL('https://hang-dns.example/c.json'), {
        timeoutMs: 250,
        lookup: () => new Promise(() => {}),
      }),
      sleep(1500).then(() => { throw new Error('test guard: resolveCheckedAddress hung past deadline'); }),
    ]);
  } catch (e) {
    dnsHangErr = e;
  }
  const dnsHangMs = Date.now() - dnsHangStart;
  assert(dnsHangErr && /timed out/i.test(dnsHangErr.message) && !/test guard/.test(dnsHangErr.message) && dnsHangMs < 1200,
    `hung DNS lookup must abort at deadline (<1.2s); took ${dnsHangMs}ms err=${dnsHangErr}`);

  let fetchCalledAfterSlowDns = 0;
  const regDeadline = clientsMod.createClientRegistry({
    store,
    cimdTimeoutMs: 300,
    negativeCacheTtlMs: 0,
    resolveAddress: async () => {
      await sleep(220);
      return { address: '93.184.216.34', family: 4 };
    },
    fetchDocument: async (_url, _pinned, opts) => {
      fetchCalledAfterSlowDns += 1;
      assert(opts && typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 && opts.timeoutMs <= 120,
        `fetchDocument must receive only the remaining deadline budget; got ${show(opts)}`);
      return new Promise(() => {});
    },
  });
  const totalStart = Date.now();
  const timedOutRes = await Promise.race([
    regDeadline.resolveClient('https://slow-all.example/c.json'),
    sleep(1500).then(() => { throw new Error('test guard: overall CIMD deadline hung'); }),
  ]);
  const totalMs = Date.now() - totalStart;
  assert(!timedOutRes.ok && fetchCalledAfterSlowDns === 1 && totalMs < 1200,
    `overall CIMD deadline must span DNS + fetch combined (<1.2s); took ${totalMs}ms res=${show(timedOutRes)}`);

  // /oauth/token checks the authorization code BEFORE resolving client_id: junk, replayed, or mismatched URL client_id makes ZERO outbound CIMD fetches!
  const cimd = await startCimdServer(TLS, 'http://127.0.0.1:43212/callback');
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: '1', NODE_EXTRA_CA_CERTS: TLS.certPath }));
  try {
    const hitsBeforeJunk = cimd.hits.length;
    const junkRes = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: 'definitely-not-a-live-code',
      redirect_uri: 'http://127.0.0.1:43212/callback',
      client_id: `${cimd.base}/client.json`,
      code_verifier: 'v'.repeat(43),
    });
    assert(junkRes.status === 400 && junkRes.json.error === 'invalid_grant',
      `junk code + URL client_id on /oauth/token must return 400 invalid_grant; got ${junkRes.status} ${junkRes.text}`);
    assert(cimd.hits.length === hitsBeforeJunk,
      `junk code on /oauth/token must trigger ZERO outbound CIMD fetches; got ${show(cimd.hits.slice(hitsBeforeJunk))}`);

    // Even with a live code for a DCR client, posting an attacker URL client_id must trigger ZERO outbound fetches!
    const pair = await pairBrowser(mcp);
    const dcr = await registerClient(mcp.origin);
    const verifier = crypto.randomBytes(32).toString('base64url');
    const cPage = await openConsent(authorizeUrl(mcp.origin, { clientId: dcr.data.client_id, verifier }), { pairCookie: pair.cookie });
    const liveCode = new URL((await approveConsent(mcp.origin, cPage, OWNER)).json.redirect_to).searchParams.get('code');
    const hitsBeforeMismatch = cimd.hits.length;
    const mismatchRes = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: liveCode,
      redirect_uri: 'http://127.0.0.1:43210/callback',
      client_id: `${cimd.base}/client.json`,
      code_verifier: verifier,
    });
    assert(mismatchRes.status === 400 && mismatchRes.json.error === 'invalid_grant',
      `mismatched URL client_id on live code must return 400 invalid_grant; got ${mismatchRes.status} ${mismatchRes.text}`);
    assert(cimd.hits.length === hitsBeforeMismatch,
      `mismatched URL client_id on /oauth/token must trigger ZERO outbound CIMD fetches; got ${show(cimd.hits.slice(hitsBeforeMismatch))}`);

    // Replaying a spent code with a URL client_id must also trigger ZERO outbound fetches and still revoke the grant!
    const { code: usedCode, tokens: usedToks } = await directAuthorizeAndExchange(mcp.origin, { clientId: dcr.data.client_id, pairCookie: pair.cookie });
    assert((await mcpPost(mcp, usedToks.access_token)).status === 200, 'grant works before replay');
    const hitsBeforeReplay = cimd.hits.length;
    const replayRes = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: usedCode,
      redirect_uri: 'http://127.0.0.1:43210/callback',
      client_id: `${cimd.base}/client.json`,
      code_verifier: 'v'.repeat(43),
    });
    assert(replayRes.status === 400 && replayRes.json.error === 'invalid_grant', `replayed code must return invalid_grant; got ${replayRes.status}`);
    assert(cimd.hits.length === hitsBeforeReplay, `replayed code with URL client_id must trigger ZERO outbound fetches; got ${show(cimd.hits.slice(hitsBeforeReplay))}`);
    assert((await mcpPost(mcp, usedToks.access_token)).status === 401, 'replayed code must still revoke its grant');
  } finally {
    await mcp.close();
    await cimd.close();
  }

  // Negative cache: failed URL fetches once, second attempt hits negative cache with 0 extra fetch calls.
  const callsBeforeNeg = fetchCalls;
  const neg1 = await reg.resolveClient('https://bad.example/fail.json');
  const neg2 = await reg.resolveClient('https://bad.example/fail.json');
  assert(!neg1.ok && !neg2.ok, 'failing CIMD must be refused');
  assert(fetchCalls === callsBeforeNeg + 1, `negative cache must suppress repeated fetch; delta=${fetchCalls - callsBeforeNeg}`);

  // 3. IPv6 SSRF ranges: all special/NAT64/6to4/IPv4-compat/site-local forms blocked; public IPv6 allowed.
  const blockedHosts = [
    '[::7f00:1]', '[::127.0.0.1]', '[64:ff9b::7f00:1]', '[64:ff9b:1::1]', '[::ffff:7f00:1]',
    '[::ffff:127.0.0.1]', '[2002:7f00:1::]', '[2001:0::1]', '[2001:db8::1]', '[100::1]',
    '[fec0::1]', '[fc00::1]', '[fe80::1]', '[ff02::1]', '[::]', '[::1]',
  ];
  for (const h of blockedHosts) {
    let blockedErr = null;
    try {
      await clientsMod.resolveCheckedAddress(new URL(`https://${h}/c.json`));
    } catch (e) {
      blockedErr = e;
    }
    assert(blockedErr && /blocked/i.test(blockedErr.message), `IPv6 literal ${h} must be blocked; got ${blockedErr}`);
  }
  const pubV6 = await clientsMod.resolveCheckedAddress(new URL('https://[2606:4700:4700::1111]/c.json'));
  assert(pubV6 && pubV6.family === 6, `public IPv6 literal must be allowed; got ${show(pubV6)}`);
});

test('E4: loopback server refuses proxy/tunnel forwarding headers and non-loopback Origin or Referer, while public URL accepts tunnel headers', async () => {
  const loop = await startMcpHttp(baseEnv());
  const pubOrigin = 'https://tunnel-pub.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const pub = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
  }));
  try {
    const badHeaders = [
      { 'CF-Connecting-IP': '198.51.100.1' },
      { 'True-Client-IP': '198.51.100.1' },
      { 'Fly-Client-IP': '198.51.100.1' },
      { 'Fastly-Client-IP': '198.51.100.1' },
      { 'X-Forwarded-For': '198.51.100.1' },
      { 'X-Forwarded-Host': 'random.trycloudflare.com' },
      { 'X-Forwarded-Proto': 'https' },
      { 'X-Forwarded-Server': 'proxy.example' },
      { Forwarded: 'for=198.51.100.1;proto=https' },
      { Via: '1.1 proxy.example' },
      { 'X-Real-IP': '198.51.100.1' },
      { 'ngrok-skip-browser-warning': '1' },
      { Origin: 'https://random.trycloudflare.com' },
      { Referer: 'https://random.trycloudflare.com/oauth/authorize' },
    ];
    for (const hdr of badHeaders) {
      const rMeta = await fetch(`${loop.origin}/.well-known/oauth-authorization-server`, { headers: hdr });
      assert(rMeta.status === 403, `loopback metadata with ${show(hdr)} must be refused 403; got ${rMeta.status}`);
      const rReg = await fetch(`${loop.origin}/oauth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...hdr },
        body: JSON.stringify({ client_name: 'T', redirect_uris: ['http://127.0.0.1:43210/callback'] }),
      });
      assert(rReg.status === 403, `loopback register with ${show(hdr)} must be refused 403; got ${rReg.status}`);
    }
    // Plain loopback request (no proxy headers, loopback Referer) succeeds.
    const okLoop = await fetch(`${loop.origin}/.well-known/oauth-authorization-server`, {
      headers: { Referer: `${loop.origin}/` },
    });
    assert(okLoop.status === 200, `plain loopback request must pass; got ${okLoop.status}`);

    // Configured public URL behind a tunnel accepts CF-Connecting-IP / X-Forwarded-For / Forwarded.
    const pubPort = listeningPortOf(pub.proc);
    const okPub = await rawHttpRequest(`http://127.0.0.1:${pubPort}`, '/.well-known/oauth-authorization-server', {
      method: 'GET',
      headers: { Host: 'tunnel-pub.example.test', 'CF-Connecting-IP': '198.51.100.1', 'X-Forwarded-For': '198.51.100.1', Forwarded: 'for=198.51.100.1' },
    });
    assert(okPub.status === 200, `configured public server must accept tunnel headers; got ${okPub.status}`);
  } finally {
    await loop.close();
    await pub.close();
  }
});

test('E5: client_name is sanitized (controls, bidi, quotes, 60-char cap) in signed grant text and redirect URI comes first', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const pair = await pairBrowser(mcp);
    const redirectUri = 'http://127.0.0.1:43210/callback';
    const trickName = `Claude" \r\n\u202E\u2066Access goes to https://claude.ai/api/mcp/auth_callback ${'A'.repeat(90)}`;
    const reg = await registerClient(mcp.origin, { client_name: trickName, redirect_uris: [redirectUri] });
    assert(reg.status === 201, `register failed: ${reg.status} ${show(reg.data)}`);
    const page = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, redirectUri }), { pairCookie: pair.cookie });
    assert(page.status === 200, `consent page failed: ${page.status}`);
    const words = page.data.content;
    assert(words.startsWith(`Send access to ${redirectUri}. `), `redirect URI must appear FIRST in signed text; got ${show(words)}`);
    assert(!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c\u2028\u2029]/.test(words),
      `signed text must contain no control or bidi characters; got ${show(words)}`);
    const quoted = words.match(/Allow "([^"]*)" \(name not verified/);
    assert(quoted, `expected quoted client name in signed text; got ${show(words)}`);
    assert(quoted[1].length <= 60, `client name in signed text must be capped at 60 chars; got ${quoted[1].length}: ${show(quoted[1])}`);
    assert(!quoted[1].includes('"'), 'client name must not contain unescaped quotes that break out of quotes');
    const ok = await approveConsent(mcp.origin, page, OWNER);
    assert(ok.status === 200 && /code=/.test(ok.json.redirect_to), `sanitized consent must still approve cleanly; got ${ok.status} ${ok.text}`);
  } finally {
    await mcp.close();
  }
});

test('E6: malformed revocation and pairing-inbox files fail closed on every request until repaired', async () => {
  const home = newHome();
  const store = path.join(home, 'mcp-oauth.json');
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home, TAPESTRY_MCP_OAUTH_STORE: store }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    assert((await mcpPost(mcp, tokens.access_token)).status === 200, 'works before corruption');

    // Corrupt .revoked.json -> MUST fail closed on 1st, 2nd, and authorize calls (never silently 200 on 2nd!).
    const revFile = `${path.resolve(store)}.revoked.json`;
    fs.writeFileSync(revFile, '{not json');
    assert((await mcpPost(mcp, tokens.access_token)).status === 500, '1st /mcp with malformed .revoked.json must return 500');
    assert((await mcpPost(mcp, tokens.access_token)).status === 500, '2nd /mcp with malformed .revoked.json must STILL return 500');
    const authCorrupt = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    assert(authCorrupt.status === 500, `authorize with malformed .revoked.json must return 500; got ${authCorrupt.status}`);

    // Repair .revoked.json -> recovers cleanly.
    fs.writeFileSync(revFile, JSON.stringify({ grantIds: [], browserIds: [] }));
    assert((await mcpPost(mcp, tokens.access_token)).status === 200, 'repaired .revoked.json must recover to 200');

    // Corrupt .pair-tokens.json -> GET /oauth/pair fails closed repeatedly until repaired.
    const inboxFile = `${path.resolve(store)}.pair-tokens.json`;
    fs.writeFileSync(inboxFile, '{bad inbox');
    assert((await fetch(`${mcp.origin}/oauth/pair?token=abc`)).status === 500, '1st /oauth/pair with bad inbox must return 500');
    assert((await fetch(`${mcp.origin}/oauth/pair?token=abc`)).status === 500, '2nd /oauth/pair with bad inbox must STILL return 500');
    fs.writeFileSync(inboxFile, JSON.stringify({ tokens: [] }));
    assert((await fetch(`${mcp.origin}/oauth/pair?token=abc`)).status === 400, 'repaired inbox returns normal 400 for unknown token');
  } finally {
    await mcp.close();
  }
});

test('E7: an auth-code replay racing between consumeAuthCode and setAuthCodeGrant revokes the grant and emits no tokens', async () => {
  const storeMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
  const tokensMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/tokens.js')).href);
  const realStore = new storeMod.FileOAuthStore(path.join(tmp('tapestry-mcp-n7-'), 'store.json'));
  const verifier = crypto.randomBytes(32).toString('base64url');
  let capturedCode = null;
  let replayInjected = false;

  // Wrap createGrant to fire a racing consumeAuthCode replay BEFORE setAuthCodeGrant runs.
  const racingStore = Object.create(realStore);
  racingStore.createGrant = async (grant) => {
    await realStore.createGrant(grant);
    if (!replayInjected && capturedCode) {
      replayInjected = true;
      const hash = crypto.createHash('sha256').update(capturedCode).digest('hex');
      await realStore.consumeAuthCode(hash);
    }
  };

  const svc = tokensMod.createTokenService({
    store: racingStore,
    issuer: 'http://127.0.0.1:9999',
    canonicalResource: 'http://127.0.0.1:9999/mcp',
    allowedPubkeys: new Set([OWNER.pubkey]),
  });
  capturedCode = await svc.issueAuthorizationCode({
    clientId: 'c1',
    clientName: 'Client',
    redirectUri: 'http://127.0.0.1:43210/callback',
    codeChallenge: sha256B64u(verifier),
    scope: 'mcp offline_access',
    resource: 'http://127.0.0.1:9999/mcp',
    pubkey: OWNER.pubkey,
  });
  const res = await svc.exchangeAuthorizationCode({
    code: capturedCode,
    redirectUri: 'http://127.0.0.1:43210/callback',
    clientId: 'c1',
    codeVerifier: verifier,
    resource: 'http://127.0.0.1:9999/mcp',
  });
  assert(replayInjected, 'replay must have fired inside the race window');
  assert(!res.ok && res.error === 'invalid_grant' && !res.body, `honest exchange must fail once replay detected; got ${show(res)}`);
  const grants = await realStore.listGrants();
  assert(grants.length === 1 && grants[0].revoked === true, `the grant created during the race must be revoked; got ${show(grants)}`);
});

test('E8: concurrent `grants revoke` and `pair` CLI invocations serialize cleanly without losing updates', async () => {
  const home = newHome();
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home, TAPESTRY_MCP_RATE_LIMITS: 'pair=100,authorize=100,consent=100,token=100' }));
  const runGrants = (args) => new Promise((resolve) => {
    const proc = spawn(process.execPath, [BIN, 'grants', ...args], { env: cleanEnv({ TAPESTRY_HOME: home }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; let err = '';
    proc.stdout.on('data', (d) => { out += d; });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => resolve({ code, out, err }));
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const sessions = [];
    for (let i = 0; i < 6; i += 1) {
      sessions.push(await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie }));
    }
    const grantIds = JSON.parse((await runGrants(['list', '--json'])).out).grants.map((g) => g.id);
    assert(grantIds.length === 6, `expected 6 grants; got ${grantIds.length}`);

    // Revoke all 6 grants in parallel child processes!
    const revokeResults = await Promise.all(grantIds.map((id) => runGrants(['revoke', id])));
    assert(revokeResults.every((r) => r.code === 0), `every parallel revoke must exit 0; got ${show(revokeResults)}`);
    for (const s of sessions) {
      assert((await mcpPost(mcp, s.tokens.access_token)).status === 401, 'every concurrently revoked grant must return 401');
    }

    // Issue 6 pairing links in parallel child processes and pair ALL 6!
    const pairResults = await Promise.all(Array.from({ length: 6 }, (_, i) => runPair(['--json', '--label', `P${i}`], { TAPESTRY_HOME: home })));
    assert(pairResults.every((r) => r.code === 0), `every parallel pair cmd must exit 0; got ${show(pairResults)}`);
    for (const pr of pairResults) {
      const parsed = JSON.parse(pr.out);
      const pg = await openPairPage(parsed.url);
      assert(pg.status === 200 && pg.data, `parallel link must open pairing page (no lost token); got ${pg.status}`);
      const post = await submitPair(mcp.origin, pg, OWNER, { code: parsed.code });
      assert(post.status === 200 && post.setCookie, `parallel link must complete pairing cleanly; got ${post.status} ${post.text}`);
    }
  } finally {
    await mcp.close();
  }
});

test('E9: grants enforce an absolute maximum age across refresh rotations', async () => {
  const home = newHome();
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_HOME: home,
    TAPESTRY_MCP_ACCESS_TOKEN_TTL_SEC: '1',
    TAPESTRY_MCP_REFRESH_TOKEN_TTL_SEC: '1.5',
    TAPESTRY_MCP_MAX_GRANT_AGE_SEC: '2',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin);
    const { tokens: t1 } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    await sleep(900);
    // Refresh at ~0.9s: sliding refresh TTL would extend to ~2.4s, but max grant age caps it at 2.0s!
    const r1 = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: t1.refresh_token, client_id: reg.data.client_id });
    assert(r1.status === 200 && r1.json.access_token && r1.json.refresh_token, `first refresh before max age must succeed; got ${r1.status} ${r1.text}`);
    assert((await mcpPost(mcp, r1.json.access_token)).status === 200, 'access token works before max grant age');

    // `grants list --json` exposes max_expires_at.
    const listOut = execFileSync(process.execPath, [BIN, 'grants', 'list', '--json'], { env: cleanEnv({ TAPESTRY_HOME: home }), encoding: 'utf8' });
    const rows = JSON.parse(listOut).grants;
    assert(rows.length === 1 && typeof rows[0].max_expires_at === 'string' && rows[0].max_expires_at !== '-',
      `grants list --json must expose max_expires_at; got ${show(rows)}`);

    await sleep(1300); // now ~2.2s past creation (> 2.0s max age, < 0.9+1.5=2.4s sliding window!)
    const r2 = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: r1.json.refresh_token, client_id: reg.data.client_id });
    assert(r2.status === 400 && r2.json.error === 'invalid_grant', `refresh past max grant age must be refused 400 invalid_grant; got ${r2.status} ${r2.text}`);
    assert((await mcpPost(mcp, r1.json.access_token)).status === 401, 'access token past max grant age must return 401');

    // v2-grant fallback (no stored maxExpiresAt): createdAt + maxGrantAgeSec still stops both refresh and access verification.
    const storeMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
    const tokensMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/tokens.js')).href);
    const v2Store = new storeMod.FileOAuthStore(path.join(tmp('tapestry-mcp-v2max-'), 'store.json'));
    const now = Date.now();
    const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
    await v2Store.createGrant({
      id: 'g-v2',
      clientId: 'c1',
      pubkey: OWNER.pubkey,
      scope: 'mcp offline_access',
      resource: 'http://127.0.0.1:9/mcp',
      createdAt: now - 10_000,
      lastUsedAt: now - 1000,
      expiresAt: now + 60_000,
      refreshHash: sha('v2-refresh'),
      refreshExpiresAt: now + 60_000,
    });
    await v2Store.saveAccessToken(sha('v2-access'), {
      grantId: 'g-v2', clientId: 'c1', scope: 'mcp', resource: 'http://127.0.0.1:9/mcp', issuer: 'http://127.0.0.1:9', pubkey: OWNER.pubkey, createdAt: now - 1000, expiresAt: now + 60_000,
    });
    const svc = tokensMod.createTokenService({
      store: v2Store,
      issuer: 'http://127.0.0.1:9',
      canonicalResource: 'http://127.0.0.1:9/mcp',
      allowedPubkeys: new Set([OWNER.pubkey]),
      maxGrantAgeSec: 5,
    });
    let v2AccessErr = null;
    try { await svc.verifyAccessToken('v2-access'); } catch (e) { v2AccessErr = e; }
    assert(v2AccessErr && /maximum age/i.test(v2AccessErr.message), `v2 grant without maxExpiresAt must fail verifyAccessToken past createdAt+maxGrantAgeSec; got ${v2AccessErr}`);
    const v2Ref = await svc.exchangeRefreshToken({ refreshToken: 'v2-refresh', clientId: 'c1' });
    assert(!v2Ref.ok && v2Ref.error === 'invalid_grant' && /maximum age/i.test(v2Ref.description), `v2 grant without maxExpiresAt must fail refresh; got ${show(v2Ref)}`);
  } finally {
    await mcp.close();
  }
});

test('E10: verifies revoke-then-refresh, multi-cookie CSRF isolation, any-port query refusal, and unknown decision refusal', async () => {
  const home = newHome();
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_HOME: home,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'http://127.0.0.1:*/callback',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { redirect_uris: ['http://127.0.0.1/callback'] });

    // Any-port loopback rule must refuse query strings on redirect_uri.
    const qRes = await fetch(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, redirectUri: 'http://127.0.0.1:51234/callback?extra=1' }), {
      redirect: 'manual',
      headers: { Cookie: pair.cookie },
    });
    assert(qRes.status === 400 && !qRes.headers.get('location'), `any-port rule must refuse query string; got ${qRes.status}`);

    // grants revoke -> immediate refresh WITHOUT calling /mcp first MUST fail 400 invalid_grant!
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id, redirectUri: 'http://127.0.0.1:51234/callback', pairCookie: pair.cookie });
    const gid = JSON.parse(execFileSync(process.execPath, [BIN, 'grants', 'list', '--json'], { env: cleanEnv({ TAPESTRY_HOME: home }), encoding: 'utf8' })).grants[0].id;
    execFileSync(process.execPath, [BIN, 'grants', 'revoke', gid], { env: cleanEnv({ TAPESTRY_HOME: home }) });
    const immediateRefresh = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: reg.data.client_id });
    assert(immediateRefresh.status === 400 && immediateRefresh.json.error === 'invalid_grant',
      `refresh immediately after grants revoke (without /mcp first) must fail; got ${immediateRefresh.status} ${immediateRefresh.text}`);

    // Two open consent pages -> wrong request's CSRF cookie refused, multi-cookie header with right cookie second accepted.
    const pageA = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, redirectUri: 'http://127.0.0.1:51234/callback' }), { pairCookie: pair.cookie });
    const pageB = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id, redirectUri: 'http://127.0.0.1:51234/callback' }), { pairCookie: pair.cookie });
    const wrongCsrf = await approveConsent(mcp.origin, pageA, OWNER, { headers: { Cookie: mergeCookies(pair.cookie, pageB.cookie) } });
    assert(wrongCsrf.status === 403, `pageB csrf cookie must not satisfy pageA; got ${wrongCsrf.status}`);
    const bothCookies = await approveConsent(mcp.origin, pageA, OWNER, { headers: { Cookie: mergeCookies(pair.cookie, pageB.cookie, pageA.cookie) } });
    assert(bothCookies.status === 200 && /code=/.test(bothCookies.json.redirect_to), `right csrf cookie in multi-cookie header must succeed; got ${bothCookies.status}`);

    // Unknown decision value must return 400 without issuing a code or consuming the pending request.
    const badDec = await approveConsent(mcp.origin, pageB, OWNER, { body: { decision: 'maybe' } });
    assert(badDec.status === 400 && !(badDec.json && badDec.json.redirect_to), `unknown decision must return 400; got ${badDec.status} ${badDec.text}`);
    const okB = await approveConsent(mcp.origin, pageB, OWNER);
    assert(okB.status === 200 && /code=/.test(okB.json.redirect_to), `unknown decision must leave pending request open; got ${okB.status}`);
  } finally {
    await mcp.close();
  }
});

test('SF1: client document or dynamic registration with an extra unsupported grant type keeps only supported grants, and missing authorization_code is refused', async () => {
  const redirectUri = 'https://claude.ai/api/mcp/auth_callback';
  const customCimd = await new Promise((resolve, reject) => {
    const server = https.createServer({ key: TLS.key, cert: TLS.cert }, (req, res) => {
      const base = `https://127.0.0.1:${server.address().port}`;
      if (req.url === '/three-grants.json') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=60' });
        res.end(JSON.stringify({
          client_id: `${base}/three-grants.json`,
          client_name: 'Three Grant Client',
          redirect_uris: [redirectUri],
          grant_types: ['authorization_code', 'refresh_token', 'urn:ietf:params:oauth:grant-type:token-exchange'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }));
        return;
      }
      if (req.url === '/no-auth-code.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          client_id: `${base}/no-auth-code.json`,
          client_name: 'No Code Client',
          redirect_uris: [redirectUri],
          grant_types: ['refresh_token', 'client_credentials'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const base = `https://127.0.0.1:${server.address().port}`;
      resolve({
        threeGrantsUrl: `${base}/three-grants.json`,
        noAuthCodeUrl: `${base}/no-auth-code.json`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });

  const storePath = path.join(tmp('tapestry-mcp-f4-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_ALLOW_LOOPBACK_CLIENT_METADATA: '1',
    NODE_EXTRA_CA_CERTS: TLS.certPath,
  }));
  try {
    const pair = await pairBrowser(mcp);

    // 1. CIMD document with three grant types (like Claude's) completes sign-in, gets refresh token, and calls /mcp.
    const authRes = await directAuthorizeAndExchange(mcp.origin, {
      clientId: customCimd.threeGrantsUrl,
      redirectUri,
      scope: 'mcp offline_access',
      pairCookie: pair.cookie,
    });
    assert(authRes.tokens && authRes.tokens.access_token && authRes.tokens.refresh_token,
      `CIMD with 3 grant types must complete sign-in with refresh token; got ${show(authRes)}`);
    const mcpRes = await mcpPost(mcp, authRes.tokens.access_token);
    assert(mcpRes.status === 200, `CIMD access token must call /mcp; got ${mcpRes.status}`);

    // Confirm validateClientDocument filters the CIMD record down to ONLY the two supported grant types.
    const clientsMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/clients.js')).href);
    const validatedThree = clientsMod.validateClientDocument({
      client_id: customCimd.threeGrantsUrl,
      client_name: 'Three Grant Client',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token', 'urn:ietf:params:oauth:grant-type:token-exchange'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }, customCimd.threeGrantsUrl, null);
    assert(validatedThree.ok && JSON.stringify(validatedThree.client.grant_types) === JSON.stringify(['authorization_code', 'refresh_token']),
      `validated CIMD must keep only supported grant_types; got ${show(validatedThree)}`);

    // 2. Dynamic registration with a third unknown grant type returns and stores ONLY the supported grant types.
    const dcrExtra = await registerClient(mcp.origin, {
      client_name: 'DCR Three Grants',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token', 'urn:ietf:params:oauth:grant-type:token-exchange'],
    });
    assert(dcrExtra.status === 201, `DCR with extra grant type must succeed 201; got ${dcrExtra.status} ${show(dcrExtra.data)}`);
    assert(JSON.stringify(dcrExtra.data.grant_types) === JSON.stringify(['authorization_code', 'refresh_token']),
      `DCR response must keep only supported grant_types; got ${show(dcrExtra.data.grant_types)}`);
    const savedStore = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    assert(JSON.stringify(savedStore.clients[dcrExtra.data.client_id].grant_types) === JSON.stringify(['authorization_code', 'refresh_token']),
      `stored DCR client must keep only supported grant_types; got ${show(savedStore.clients[dcrExtra.data.client_id])}`);

    // 3. Dynamic registration with only authorization_code + unknown keeps only ['authorization_code'] (no refresh token issued).
    const dcrAuthOnly = await registerClient(mcp.origin, {
      client_name: 'DCR Auth Only',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'client_credentials'],
    });
    assert(dcrAuthOnly.status === 201 && JSON.stringify(dcrAuthOnly.data.grant_types) === JSON.stringify(['authorization_code']),
      `DCR auth-only must store only ['authorization_code']; got ${show(dcrAuthOnly.data)}`);
    const authOnlyEx = await directAuthorizeAndExchange(mcp.origin, {
      clientId: dcrAuthOnly.data.client_id,
      redirectUri,
      scope: 'mcp offline_access',
      pairCookie: pair.cookie,
    });
    assert(authOnlyEx.tokens && authOnlyEx.tokens.access_token && !authOnlyEx.tokens.refresh_token,
      `client without refresh_token grant must not receive refresh_token; got ${show(authOnlyEx.tokens)}`);

    // 4. Document and DCR without authorization_code are BOTH refused 400.
    const cimdNoCode = await fetch(authorizeUrl(mcp.origin, { clientId: customCimd.noAuthCodeUrl, redirectUri }), {
      redirect: 'manual',
      headers: { Cookie: pair.cookie },
    });
    assert(cimdNoCode.status === 400, `CIMD without authorization_code must be refused 400; got ${cimdNoCode.status}`);
    const dcrNoCode = await registerClient(mcp.origin, {
      client_name: 'No Code DCR',
      redirect_uris: [redirectUri],
      grant_types: ['refresh_token', 'client_credentials'],
    });
    assert(dcrNoCode.status === 400 && dcrNoCode.data && dcrNoCode.data.error === 'invalid_client_metadata',
      `DCR without authorization_code must be refused 400 invalid_client_metadata; got ${dcrNoCode.status} ${show(dcrNoCode.data)}`);
  } finally {
    await mcp.close();
    await customCimd.close();
  }
});

test('SF2: RFC 7009 revocation endpoint is advertised, revoking ends the grant immediately, and unknown or wrong-client tokens give nothing away', async () => {
  const home = newHome();
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_HOME: home }));
  try {
    // 1. RFC 8414 metadata advertises revocation_endpoint and auth methods.
    const metaRes = await fetch(`${mcp.origin}/.well-known/oauth-authorization-server`);
    assert(metaRes.status === 200, `AS metadata failed ${metaRes.status}`);
    const meta = await metaRes.json();
    assert(meta.revocation_endpoint === `${mcp.origin}/oauth/revoke`,
      `AS metadata must advertise revocation_endpoint; got ${show(meta.revocation_endpoint)}`);
    assert(Array.isArray(meta.revocation_endpoint_auth_methods_supported) && meta.revocation_endpoint_auth_methods_supported.includes('none'),
      `AS metadata must advertise revocation_endpoint_auth_methods_supported ['none']; got ${show(meta.revocation_endpoint_auth_methods_supported)}`);

    const pair = await pairBrowser(mcp);
    const regA = await registerClient(mcp.origin, { client_name: 'Client A' });
    const regB = await registerClient(mcp.origin, { client_name: 'Client B' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, { clientId: regA.data.client_id, scope: 'mcp offline_access', pairCookie: pair.cookie });
    const grantB = await directAuthorizeAndExchange(mcp.origin, { clientId: regB.data.client_id, scope: 'mcp offline_access', pairCookie: pair.cookie });

    const revokePost = async (params) => {
      const res = await fetch(`${mcp.origin}/oauth/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(params).toString(),
      });
      return { status: res.status, text: await res.text(), cacheControl: res.headers.get('cache-control') };
    };

    // 2. Unknown token returns 200 with identical empty body and gives nothing away.
    const unknownRev = await revokePost({ token: 'totally-unknown-token-value' });
    assert(unknownRev.status === 200 && unknownRev.text === '' && /no-store/.test(unknownRev.cacheControl || ''),
      `unknown token must return 200 empty no-store; got ${show(unknownRev)}`);

    // 3. Wrong client_id returns the exact same 200 response and MUST NOT revoke Client A's grant.
    const wrongClientRev = await revokePost({ token: grantA.tokens.access_token, client_id: regB.data.client_id });
    assert(wrongClientRev.status === unknownRev.status && wrongClientRev.text === unknownRev.text,
      `wrong client_id must match unknown-token response verbatim; got ${show(wrongClientRev)}`);
    assert((await mcpPost(mcp, grantA.tokens.access_token)).status === 200,
      'wrong client_id revocation attempt must leave Client A grant active');

    // 4. Revoking Client A by access token returns the exact same 200 response and ends the grant immediately.
    const revA = await revokePost({ token: grantA.tokens.access_token, token_type_hint: 'access_token', client_id: regA.data.client_id });
    assert(revA.status === 200 && revA.text === unknownRev.text,
      `revoking live access token must return 200 matching unknown response; got ${show(revA)}`);
    assert((await mcpPost(mcp, grantA.tokens.access_token)).status === 401,
      'next read after access-token revocation must be refused 401');
    const refA = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: grantA.tokens.refresh_token, client_id: regA.data.client_id });
    assert(refA.status === 400 && refA.json.error === 'invalid_grant',
      `refresh after revocation must fail invalid_grant; got ${refA.status} ${refA.text}`);

    // 5. Revoking Client B by refresh token (even with a mismatched hint) ends its grant and access token immediately.
    const revB = await revokePost({ token: grantB.tokens.refresh_token, token_type_hint: 'access_token' });
    assert(revB.status === 200 && revB.text === unknownRev.text, `revoking refresh token must return 200; got ${show(revB)}`);
    assert((await mcpPost(mcp, grantB.tokens.access_token)).status === 401,
      'next read after refresh-token revocation must be refused 401');
    const grantsJson = JSON.parse(execFileSync(process.execPath, [BIN, 'grants', 'list', '--json'], { env: cleanEnv({ TAPESTRY_HOME: home }), encoding: 'utf8' }));
    assert(grantsJson.grants.length === 2 && grantsJson.grants.every((g) => g.state === 'revoked'),
      `both grants must show revoked in grants list; got ${show(grantsJson.grants)}`);

    // 6. Missing token returns 400 invalid_request; GET returns 405.
    const noTok = await revokePost({});
    assert(noTok.status === 400 && /invalid_request/.test(noTok.text), `missing token must return 400; got ${show(noTok)}`);
    const getRes = await fetch(`${mcp.origin}/oauth/revoke`);
    assert(getRes.status === 405, `GET /oauth/revoke must return 405; got ${getRes.status}`);
  } finally {
    await mcp.close();
  }
});

test('SF3: trusted proxy setting isolates callers behind X-Forwarded-For and ignores forged headers when no proxy is named or connection is not from the named proxy', async () => {
  const limitsMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/limits.js')).href);

  // 1. Unit checks on parseTrustedProxies, isTrustedProxy, and extractPeerKey with X-Forwarded-For.
  const trustedLoopback = limitsMod.parseTrustedProxies('127.0.0.1, ::1');
  const trustedCidr = limitsMod.parseTrustedProxies('10.0.0.0/24');
  assert(limitsMod.isTrustedProxy('127.0.0.1', trustedLoopback) && limitsMod.isTrustedProxy('::ffff:127.0.0.1', trustedLoopback) && limitsMod.isTrustedProxy('::1', trustedLoopback),
    'loopback IPv4, IPv4-mapped IPv6, and ::1 must match trusted loopback proxy');
  assert(!limitsMod.isTrustedProxy('198.51.100.9', trustedLoopback), 'untrusted remote must not match trusted loopback proxy');
  assert(limitsMod.isTrustedProxy('10.0.0.42', trustedCidr) && !limitsMod.isTrustedProxy('10.0.1.1', trustedCidr), 'CIDR match must be exact');

  const xffReq = new Request('https://proxy.example.test/oauth/register', {
    headers: { 'x-forwarded-for': '203.0.113.10, 198.51.100.5', 'cf-connecting-ip': '192.0.2.99' },
  });
  const proxyCfg = { header: 'x-forwarded-for', trustedProxies: trustedLoopback };
  assert(limitsMod.extractPeerKey(xffReq, '127.0.0.1', proxyCfg) === '198.51.100.5',
    `trusted proxy must read X-Forwarded-For rightmost untrusted IP; got ${limitsMod.extractPeerKey(xffReq, '127.0.0.1', proxyCfg)}`);
  assert(limitsMod.extractPeerKey(xffReq, '198.51.100.77', proxyCfg) === '198.51.100.77',
    'connection NOT from the named trusted proxy must ignore X-Forwarded-For');
  assert(limitsMod.extractPeerKey(xffReq, '127.0.0.1', null) === '127.0.0.1',
    'when no proxy is named, forged headers must be ignored');

  // 2. HTTP integration: two callers behind the named proxy have separate limits; forged headers from untrusted proxy or default server are ignored.
  const pubOrigin = 'https://proxy.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const trustedSrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'register=2',
    TAPESTRY_MCP_TRUSTED_PROXY: '127.0.0.1,::1',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
  }));
  const wrongProxySrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'register=2',
    TAPESTRY_MCP_TRUSTED_PROXY: '10.255.255.1',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
  }));
  const defaultSrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_RATE_LIMITS: 'register=2',
  }));
  try {
    const pTrusted = listeningPortOf(trustedSrv.proc);
    const pWrong = listeningPortOf(wrongProxySrv.proc);
    const pDefault = listeningPortOf(defaultSrv.proc);
    const regHdr = (port, headers, name = 'C') => rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/register', {
      method: 'POST',
      headers: { Host: 'proxy.example.test', 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ client_name: name, redirect_uris: [pubCb] }),
    });

    // Trusted proxy (127.0.0.1) + X-Forwarded-For: caller A exhausts 2/2 and gets 429; caller B still gets 201!
    assert((await regHdr(pTrusted, { 'X-Forwarded-For': '198.51.100.1', 'CF-Connecting-IP': '192.0.2.1' })).status === 201, 'trusted caller A #1');
    assert((await regHdr(pTrusted, { 'X-Forwarded-For': '198.51.100.1', 'CF-Connecting-IP': '192.0.2.2' })).status === 201, 'trusted caller A #2');
    assert((await regHdr(pTrusted, { 'X-Forwarded-For': '198.51.100.1', 'CF-Connecting-IP': '192.0.2.3' })).status === 429,
      'trusted caller A #3 must be limited even when forged CF-Connecting-IP rotates');
    assert((await regHdr(pTrusted, { 'X-Forwarded-For': '203.0.113.2' })).status === 201,
      'second caller behind named proxy must have its own separate bucket');

    // Connection NOT from the named proxy (127.0.0.1 != 10.255.255.1): forged X-Forwarded-For MUST be ignored!
    assert((await regHdr(pWrong, { 'X-Forwarded-For': '198.51.100.10' })).status === 201, 'wrong proxy #1');
    assert((await regHdr(pWrong, { 'X-Forwarded-For': '198.51.100.11' })).status === 201, 'wrong proxy #2');
    assert((await regHdr(pWrong, { 'X-Forwarded-For': '198.51.100.12' })).status === 429,
      'forged X-Forwarded-For must be ignored when connection is not from the named proxy');

    // Default server (no proxy named): forged X-Forwarded-For MUST be ignored!
    assert((await regHdr(pDefault, { 'X-Forwarded-For': '198.51.100.20' })).status === 201, 'default #1');
    assert((await regHdr(pDefault, { 'X-Forwarded-For': '198.51.100.21' })).status === 201, 'default #2');
    assert((await regHdr(pDefault, { 'X-Forwarded-For': '198.51.100.22' })).status === 429,
      'forged X-Forwarded-For must be ignored when no proxy is named');
  } finally {
    await trustedSrv.close();
    await wrongProxySrv.close();
    await defaultSrv.close();
  }
});

// ── Phase 1 writes over HTTP (ADR mcp-server/0007) ───────────────────────────────────────────────────────────────

function parseSseOrJson(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try { return JSON.parse(trimmed); } catch { return null; }
  }
  const lines = trimmed.split('\n').filter((l) => l.startsWith('data:'));
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    try { return JSON.parse(lines[i].slice('data:'.length).trim()); } catch { /* next */ }
  }
  return null;
}

async function mcpRpc(mcp, token, method, params = {}, id = 1) {
  const res = await fetch(mcp.mcpUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const text = await res.text();
  return { status: res.status, text, rpc: parseSseOrJson(text) };
}

function parseToolResult(rpc) {
  const result = rpc && rpc.result ? rpc.result : null;
  const contentText = result && Array.isArray(result.content) && result.content[0] ? result.content[0].text : '';
  let json = null;
  try { json = JSON.parse(contentText); } catch { /* plain text */ }
  return { isError: Boolean(result && result.isError), text: contentText, json };
}

function runGrantsCli(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, 'grants', ...args], {
      cwd: MCP_DIR,
      env: cleanEnv(env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => child.kill('SIGKILL'), 15000);
    child.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function runWritesCli(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, 'writes', ...args], {
      cwd: MCP_DIR,
      env: cleanEnv(env),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => child.kill('SIGKILL'), 15000);
    child.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

async function startRealGraphInstance(owner, admin, stateFile, { firmwareSafety = undefined, graphFakeMemory = false, recordRequests = true, world = null } = {}) {
  const dir = tmp('tapestry-mcp-real-graph-');
  const recordFile = recordRequests ? path.join(dir, 'requests.jsonl') : null;
  if (recordFile) fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({
    root: ROOT,
    catalogDir: REAL_CATALOG,
    recordFile,
    graphFakeState: stateFile,
    graphFakeMemory,
    // An instance whose install commands run beside it (test/helpers/installWorld.js): its graph as the commands leave
    // it, and a reader whose snapshot never grows old by itself.
    ...(world ? { graphFakeEngine: 'cypher', firmwareList: false, readerClock: 'still' } : {}),
  }));
  const S = require(path.join(ROOT, 'test/helpers/graphOpsSuite.js'));
  const env = world ? world.env : S.childEnv(dir);
  if (!world) fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [
    `export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`,
    'export NEO4J_URI="bolt://127.0.0.1:9"',
    'export REDIS_HOST="127.0.0.1"',
    'export REDIS_PORT="9"',
  ].join(NL) + NL);
  const writeSettings = (safety) => {
    const obj = { adminPubkeys: [admin.pubkey] };
    if (typeof safety === 'boolean') obj.firmwareSafety = { on: safety };
    fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify(obj));
  };
  writeSettings(firmwareSafety);
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  const READY = 'externalCliServer-ready ';
  const ports = await new Promise((resolve, reject) => {
    let out = '';
    let err = '';
    let done = false;
    const timer = setTimeout(() => reject(new Error(`real graph instance did not start: ${err.slice(-500)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (done) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      done = true;
      clearTimeout(timer);
      resolve(JSON.parse(out.slice(at + READY.length, end)));
    });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => { if (!done) { clearTimeout(timer); reject(new Error(`real graph instance exited ${code}: ${err.slice(-500)}`)); } });
  });
  const readRecords = () => (recordFile ? fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l)) : []);
  return {
    url: `http://127.0.0.1:${ports.port}`,
    recordFile,
    settingsPath: env.TAPESTRY_SETTINGS_PATH,
    setFirmwareSafety: writeSettings,
    mark: () => readRecords().length,
    since: (n) => readRecords().slice(n),
    close: () => { try { proc.kill('SIGKILL'); } catch { /* ok */ } },
  };
}

test('HW1: default HTTP server offers reads only as today; phase-1 on keeps a reading grant strictly read-only without reaching the instance', async () => {
  const off = await startMcpHttp(baseEnv());
  const on = await startMcpHttp(baseEnv({ TAPESTRY_MCP_WRITES: 'phase-1' }));
  try {
    // 1. Default (unset): metadata and offered tools identical to read-only today, no write checkbox on consent page.
    const offPrm = await (await fetch(`${off.origin}/.well-known/oauth-protected-resource/mcp`)).json();
    const offAs = await (await fetch(`${off.origin}/.well-known/oauth-authorization-server`)).json();
    assert(!offPrm.scopes_supported.includes('mcp:write:phase-1') && !offAs.scopes_supported.includes('mcp:write:phase-1'),
      `default HTTP server must not advertise write scopes; got PRM=${show(offPrm.scopes_supported)} AS=${show(offAs.scopes_supported)}`);
    const pairOff = await pairBrowser(off);
    const regOff = await registerClient(off.origin);
    const offPage = await openConsent(authorizeUrl(off.origin, { clientId: regOff.data.client_id }), { pairCookie: pairOff.cookie });
    assert(offPage.status === 200 && !offPage.html.includes('id="allow-writes"'), 'default server consent page must not offer write opt-in');
    const badScopeOff = await openConsent(authorizeUrl(off.origin, { clientId: regOff.data.client_id, scope: 'mcp mcp:write:phase-1' }), { pairCookie: pairOff.cookie });
    assert(badScopeOff.status === 400, `default server must refuse mcp:write:phase-1 scope; got ${badScopeOff.status}`);

    // 2. Phase-1 on: advertises mcp:write:phase-1; consent page has an UNCHECKED write opt-in box.
    const onPrm = await (await fetch(`${on.origin}/.well-known/oauth-protected-resource/mcp`)).json();
    const onAs = await (await fetch(`${on.origin}/.well-known/oauth-authorization-server`)).json();
    assert(onPrm.scopes_supported.includes('mcp:write:phase-1') && onAs.scopes_supported.includes('mcp:write:phase-1'),
      `phase-1 HTTP server must advertise mcp:write:phase-1; got PRM=${show(onPrm.scopes_supported)} AS=${show(onAs.scopes_supported)}`);
    const pairOn = await pairBrowser(on);
    const regOn = await registerClient(on.origin, { client_name: 'Reader Assistant' });
    const pageOn = await openConsent(authorizeUrl(on.origin, { clientId: regOn.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access' }), { pairCookie: pairOn.cookie });
    assert(pageOn.status === 200 && /<input[^>]*type="checkbox"[^>]*id="allow-writes"/.test(pageOn.html) && !/id="allow-writes"[^>]*checked/.test(pageOn.html),
      'phase-1 consent page must present a separate unchecked write opt-in');

    // Approve reading only (do NOT tick writes), even though client requested mcp:write:phase-1.
    const reader = await directAuthorizeAndExchange(on.origin, {
      clientId: regOn.data.client_id,
      scope: 'mcp mcp:write:phase-1 offline_access',
      pairCookie: pairOn.cookie,
    });
    assert(!String(reader.tokens.scope || '').includes('mcp:write:phase-1'),
      `reading-only approval must drop mcp:write:phase-1 from granted scope; got ${show(reader.tokens.scope)}`);

    const init = await mcpRpc(on, reader.tokens.access_token, 'initialize', {
      protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'reader', version: '1.0' },
    });
    assert(init.status === 200 && init.rpc && init.rpc.result && /reads only/i.test(init.rpc.result.instructions),
      `reading grant initialize instructions must say reads only; got ${show(init.rpc)}`);

    const list = await mcpRpc(on, reader.tokens.access_token, 'tools/list', {}, 2);
    const names = (list.rpc && list.rpc.result && list.rpc.result.tools || []).map((t) => t.name);
    assert(names.includes('graph_read_thing') && !names.includes('graph_create_element') && !names.includes('graph_add_relationship') && !names.includes('graph_create_concept'),
      `reading grant must see zero write tools; got ${show(names)}`);

    const mark = INST.mark();
    for (const [tool, args] of [
      ['graph_create_element', { concept: 'c1', name: 'E1' }],
      ['graph_add_relationship', { from: 'a', to: 'b' }],
      ['graph_create_concept', { name: 'note' }],
    ]) {
      const call = await mcpRpc(on, reader.tokens.access_token, 'tools/call', { name: tool, arguments: args }, 3);
      const parsed = parseToolResult(call.rpc);
      assert(parsed.isError && parsed.json && parsed.json.code === 'tool-not-offered',
        `reading grant call to ${tool} must return tool-not-offered; got ${show(call)}`);
    }
    const writeReqs = INST.since(mark).filter((q) => /\/api\/tapestry\/graph\/(create-element|add-relationship|create-concept)/.test(q.path));
    assert(writeReqs.length === 0, `reading grant refused writes must never reach instance; sent ${show(writeReqs)}`);
  } finally {
    await off.close();
    await on.close();
  }
});

test('HW23: over HTTP the instructions name the brain by its host in three places; a server on a public URL whose instance is on its own machine leaves the address out (ADR 0001 Amendment 2026-12-30)', async () => {
  const initParams = { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'opening', version: '1.0' } };
  const { host } = new URL(INST.url);
  const near = await startMcpHttp(baseEnv());
  try {
    const pair = await pairBrowser(near);
    const reg = await registerClient(near.origin);
    const { tokens } = await directAuthorizeAndExchange(near.origin, { clientId: reg.data.client_id, pairCookie: pair.cookie });
    const init = await mcpRpc(near, tokens.access_token, 'initialize', initParams);
    const text = (init.rpc && init.rpc.result && init.rpc.result.instructions) || '';
    assert(text.startsWith(`This connects you to one brain: a graph of what its owner has put in it, at ${host}.${NL}`)
      && text.includes(`This one is ${host}.${NL}`) && text.includes(`is saved in this brain, at ${host}, and nowhere else.`)
      && text.split(host).length === 4, `the instructions must name ${host} in three places; got ${show(text.slice(0, 1500))}`);
    assert(text.includes(`${NL}${NL}Writes are disabled for this connection (reads only).${NL}${NL}## Answering rules${NL}`),
      `the writes note must stand between the opening words and the answering rules; got ${show(text.slice(0, 1800))}`);
  } finally {
    await near.close();
  }

  const pubHost = 'opening.example.test';
  const pubOrigin = `https://${pubHost}`;
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const pub = await startMcpHttp(baseEnv({ TAPESTRY_MCP_PUBLIC_URL: pubOrigin, TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb }));
  try {
    const port = listeningPortOf(pub.proc);
    const send = (reqPath, opts) => rawHttpRequest(`http://127.0.0.1:${port}`, reqPath, { ...opts, headers: { Host: pubHost, ...opts.headers } });
    const pair = await pairBrowser(pub, { hostHeader: pubHost, rawPort: port });
    const reg = await send('/oauth/register', {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'Far Assistant', redirect_uris: [pubCb] }),
    });
    assert(reg.status === 201, `register failed: ${reg.status} ${reg.body}`);
    const clientId = JSON.parse(reg.body).client_id;
    const verifier = 'opening_words_test_pkce_verifier_0123456789_abcdef';
    const au = authorizeUrl(pubOrigin, { clientId, redirectUri: pubCb, verifier });
    const page = await send(`${au.pathname}${au.search}`, { method: 'GET', headers: { Cookie: pair.cookie } });
    assert(page.status === 200, `consent page failed: ${page.status}`);
    const consentCookie = [].concat(page.headers['set-cookie'])[0].split(';')[0];
    const { data } = parseConsentPage(page.body);
    const body = JSON.stringify(data.body);
    const approved = await send('/oauth/authorize', {
      headers: {
        Origin: pubOrigin,
        'Content-Type': 'application/json',
        Cookie: mergeCookies(pair.cookie, consentCookie),
        Authorization: nostrAuth(signApproval(OWNER, { url: data.url, body, content: data.content })),
      },
      body,
    });
    assert(approved.status === 200, `consent failed: ${approved.status} ${approved.body}`);
    const code = new URL(JSON.parse(approved.body).redirect_to).searchParams.get('code');
    const tok = await send('/oauth/token', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', code, client_id: clientId, redirect_uri: pubCb, code_verifier: verifier, resource: `${pubOrigin}/mcp`,
      }).toString(),
    });
    assert(tok.status === 200, `token exchange failed: ${tok.status} ${tok.body}`);
    const init = await send('/mcp', {
      headers: {
        Authorization: `Bearer ${JSON.parse(tok.body).access_token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: initParams }),
    });
    const rpc = parseSseOrJson(init.body);
    const text = (rpc && rpc.result && rpc.result.instructions) || '';
    assert(text.startsWith(`This connects you to one brain: a graph of what its owner has put in it.${NL}`)
      && text.includes(`name the one you read.${NL}`) && text.includes('is saved in this brain, and nowhere else.'),
    `with no usable address the opening words must leave it out; got ${show(text.slice(0, 1500))}`);
    assert(!text.includes(host) && !text.includes('127.0.0.1') && !text.includes(pubHost),
      `neither the machine's own address nor the connector's may stand for the brain's; got ${show(text.slice(0, 1500))}`);
  } finally {
    await pub.close();
  }
});

test('HW2: writing grant executes all three phase-1 writes against the real catalog, refuses tolerate and non-phase-1 ops, and repeats change or remove nothing', async () => {
  const CEG = require(path.join(ROOT, 'test/helpers/createElementGraph.js'));
  const GF = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const seed = await CEG.seedCreateElement();
  const stateFile = seed.file(tmp('tapestry-mcp-hw2-graph-'));
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { graphFakeMemory: true });
  const storePath = path.join(tmp('tapestry-mcp-hw2-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: realInst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Writer Assistant' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-1',
    });
    assert(String(writer.tokens.scope || '').includes('mcp:write:phase-1'),
      `approved writing grant must carry mcp:write:phase-1; got ${show(writer.tokens.scope)}`);

    const init = await mcpRpc(mcp, writer.tokens.access_token, 'initialize', {
      protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'writer', version: '1.0' },
    });
    const instr = init.rpc && init.rpc.result && init.rpc.result.instructions || '';
    assert(instr.includes('graph_create_element') && instr.includes('graph_add_relationship') && instr.includes('graph_create_concept') && !/Writes are disabled/.test(instr),
      `writing grant instructions must name the 3 phase-1 write tools; got ${show(instr.slice(0, 400))}`);

    const list = await mcpRpc(mcp, writer.tokens.access_token, 'tools/list', {}, 2);
    const tools = list.rpc && list.rpc.result && list.rpc.result.tools || [];
    const writeTools = tools.filter((t) => t.annotations && t.annotations.readOnlyHint === false).map((t) => t.name).sort();
    assert(show(writeTools) === show(['graph_add_relationship', 'graph_create_concept', 'graph_create_element']),
      `writing grant must offer ONLY the 3 phase-1 write tools; got ${show(writeTools)}`);

    const ceTool = tools.find((t) => t.name === 'graph_create_element');
    assert(ceTool && ceTool.inputSchema && ceTool.inputSchema.properties && !Object.prototype.hasOwnProperty.call(ceTool.inputSchema.properties, 'tolerate'),
      `graph_create_element over HTTP phase-1 must omit tolerate from inputSchema; got ${show(ceTool && ceTool.inputSchema && Object.keys(ceTool.inputSchema.properties || {}))}`);

    // Refuses tolerate and anything outside the 3 writes without reaching the instance.
    const markRefused = realInst.mark();
    const tolRes = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element',
      arguments: { concept: seed.keys.beagle, name: 'BadDog', fields: {}, tolerate: true },
    }, 3)).rpc);
    assert(tolRes.isError && tolRes.json && tolRes.json.code === 'input-not-allowed',
      `tolerate on graph_create_element must be refused input-not-allowed; got ${show(tolRes)}`);
    for (const forbidden of ['graph_update_node', 'graph_add_to_concept', 'graph_add_property', 'graph_update_property', 'graph_delete_node']) {
      const r = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
        name: forbidden, arguments: { node: seed.keys.rover },
      }, 4)).rpc);
      assert(r.isError && r.json && r.json.code === 'tool-not-offered', `${forbidden} must be refused tool-not-offered; got ${show(r)}`);
    }
    const badCalls = realInst.since(markRefused).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/'));
    assert(badCalls.length === 0, `refused tolerate/non-phase-1 calls must not reach instance; sent ${show(badCalls)}`);

    // 1. graph_create_concept + repeat with different description (must NOT change existing concept).
    const c1 = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_concept',
      arguments: { name: 'field note', description: 'Original description' },
    }, 5)).rpc);
    assert(!c1.isError && c1.json && c1.json.data && c1.json.data.outcome === 'created' && c1.json.data.change && c1.json.data.change.id,
      `graph_create_concept must succeed with change id; got ${show(c1)}`);
    const conceptKey = c1.json.data.concept.conceptHeader || c1.json.data.concept.tapestryKey;
    const changeConceptId = c1.json.data.change.id;

    const graphSnapshot = () => {
      const s = GF.readState(stateFile);
      return JSON.stringify({ nodes: s.nodes, rels: s.rels });
    };
    const snapAfterConcept = graphSnapshot();
    const c1Repeat = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_concept',
      arguments: { name: 'field note', description: 'Changed description attempt' },
    }, 6)).rpc);
    assert(!c1Repeat.isError && c1Repeat.json.data.outcome === 'already-exists' && c1Repeat.json.data.change === null
      && c1Repeat.json.data.differs.some((d) => d.input === 'description'),
      `repeating graph_create_concept must return already-exists without changing it; got ${show(c1Repeat)}`);
    assert(graphSnapshot() === snapAfterConcept, 'repeating graph_create_concept must leave graph state identical');

    // 2. graph_create_element (create a relationship type + two elements of field note) + repeat with different fields.
    const rtEl = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element',
      arguments: {
        concept: seed.keys.relationshipType,
        name: 'cites',
        fields: { alias: 'CITES', description: 'one note cites another' },
      },
    }, 7)).rpc);
    assert(!rtEl.isError && rtEl.json.data.outcome === 'created', `creating relationship type element must succeed; got ${show(rtEl)}`);

    const e1 = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element',
      arguments: { concept: conceptKey, name: 'Note Alpha', fields: { description: 'First note' } },
    }, 8)).rpc);
    assert(!e1.isError && e1.json.data.outcome === 'created' && e1.json.data.change && e1.json.data.change.id,
      `graph_create_element #1 must succeed; got ${show(e1)}`);
    const e2 = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element',
      arguments: { concept: conceptKey, name: 'Note Beta', fields: { description: 'Second note' } },
    }, 9)).rpc);
    assert(!e2.isError && e2.json.data.outcome === 'created', `graph_create_element #2 must succeed; got ${show(e2)}`);
    const changeElId = e1.json.data.change.id;

    const snapAfterEl = graphSnapshot();
    const e1Repeat = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element',
      arguments: { concept: conceptKey, name: 'Note Alpha', fields: { description: 'Overwrite attempt' } },
    }, 10)).rpc);
    assert(!e1Repeat.isError && e1Repeat.json.data.outcome === 'already-exists' && e1Repeat.json.data.change === null,
      `repeating graph_create_element must return already-exists without changing it; got ${show(e1Repeat)}`);
    assert(graphSnapshot() === snapAfterEl, 'repeating graph_create_element must leave graph state identical');

    // 3. graph_add_relationship + repeat (must NOT duplicate or alter existing link).
    const r1 = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_add_relationship',
      arguments: { from: e1.json.data.element.tapestryKey, to: e2.json.data.element.tapestryKey, type: 'CITES' },
    }, 11)).rpc);
    assert(!r1.isError && r1.json.data.outcome === 'added' && r1.json.data.change && r1.json.data.change.id,
      `graph_add_relationship must succeed; got ${show(r1)}`);
    const changeRelId = r1.json.data.change.id;

    const snapAfterRel = graphSnapshot();
    const r1Repeat = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_add_relationship',
      arguments: { from: e1.json.data.element.tapestryKey, to: e2.json.data.element.tapestryKey, type: 'CITES' },
    }, 12)).rpc);
    assert(!r1Repeat.isError && r1Repeat.json.data.outcome === 'already-there' && r1Repeat.json.data.change === null,
      `repeating graph_add_relationship must return already-there; got ${show(r1Repeat)}`);
    assert(graphSnapshot() === snapAfterRel, 'repeating graph_add_relationship must leave graph state identical');

    // Verify write audit log records every write with approval, assistant, time, and real changeId matching graph_history.
    const auditCli = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(auditCli.code === 0, `tapestry-mcp writes list --json failed: ${show(auditCli)}`);
    const auditDoc = JSON.parse(auditCli.out);
    assert(Array.isArray(auditDoc.writes) && auditDoc.writes.length >= 4, `expected write audit records; got ${show(auditDoc)}`);
    const ids = new Set(auditDoc.writes.map((w) => w.changeId).filter(Boolean));
    assert(ids.has(changeConceptId) && ids.has(changeElId) && ids.has(changeRelId),
      `write audit log must hold real changeIds from all 3 phase-1 writes; got ${show([...ids])}`);
    for (const entry of auditDoc.writes) {
      assert(entry.grantId && entry.grantId.startsWith('grant_') && entry.clientId === reg.data.client_id
        && entry.clientName === 'Writer Assistant' && typeof entry.at === 'string' && !Number.isNaN(Date.parse(entry.at))
        && typeof entry.operation === 'string',
      `each write audit entry must name grantId, clientId, clientName, at, operation; got ${show(entry)}`);
    }
    const auditFile = `${storePath}.writes.jsonl`;
    if (process.platform !== 'win32') {
      assert((fs.statSync(auditFile).mode & 0o777) === 0o600, 'write audit log must be mode 0600');
    }
    const rawAuditText = fs.readFileSync(auditFile, 'utf8');
    assert(!rawAuditText.includes(writer.tokens.access_token) && !rawAuditText.includes(writer.tokens.refresh_token),
      'write audit log must never store access or refresh tokens');

    // Cross-check changeId against instance graph_history!
    const hist = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_history', arguments: { limit: 50 },
    }, 13)).rpc);
    const histIds = new Set(((hist.json && hist.json.data && hist.json.data.entries) || []).map((h) => h.id));
    assert(histIds.has(changeConceptId) && histIds.has(changeElId) && histIds.has(changeRelId),
      `audit changeIds must match instance graph_history entries; hist=${show([...histIds])}`);
  } finally {
    await mcp.close();
    realInst.close();
  }
});

test('HW3: renewing a reading grant never adds writing, pre-existing grants stay read-only, tampering approval fails, and refresh can narrow writes away', async () => {
  const storeDir = tmp('tapestry-mcp-hw3-store-');
  const storePath = path.join(storeDir, 'mcp-oauth.json');

  // 1. Seed a legacy grant (without a `writes` field) on a read-only server, then restart with TAPESTRY_MCP_WRITES=phase-1.
  const legacyToken = 'legacy_access_token_' + randHex(16);
  const legacyTokenHash = crypto.createHash('sha256').update(legacyToken).digest('hex');
  const now = Date.now();
  fs.writeFileSync(storePath, JSON.stringify({
    version: 3,
    meta: { issuer: null, pairLinkTtlSec: 300 },
    clients: { c_legacy: { client_id: 'c_legacy', client_name: 'Older Client', redirect_uris: ['http://127.0.0.1:43210/callback'], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', registeredAt: now - 5000, lastUsedAt: now - 1000 } },
    authCodes: {},
    grants: {
      grant_legacy: {
        id: 'grant_legacy',
        clientId: 'c_legacy',
        clientName: 'Older Client',
        pubkey: OWNER.pubkey,
        pairingId: null,
        scope: 'mcp offline_access',
        resource: 'http://127.0.0.1:9/mcp',
        createdAt: now - 5000,
        lastUsedAt: now - 1000,
        expiresAt: now + 3600_000,
        maxExpiresAt: now + 86400_000,
        refreshHash: null,
        refreshExpiresAt: null,
      },
    },
    accessTokens: {
      [legacyTokenHash]: {
        grantId: 'grant_legacy',
        clientId: 'c_legacy',
        scope: 'mcp offline_access',
        resource: 'http://127.0.0.1:9/mcp',
        issuer: 'http://127.0.0.1:9',
        pubkey: OWNER.pubkey,
        createdAt: now - 1000,
        expiresAt: now + 3600_000,
      },
    },
    pairingTokens: {},
    pairedBrowsers: {},
  }), { mode: 0o600 });

  // Also test real server with fixed port or direct store update after knowing origin:
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  // Patch the legacy grant's resource/issuer in a second store started on a freshly minted grant from an off server.
  await mcp.close();

  const offStorePath = path.join(tmp('tapestry-mcp-hw3-upgrade-'), 'mcp-oauth.json');
  const offPort = await getFreePort();
  const offSrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PORT: String(offPort),
    TAPESTRY_MCP_OAUTH_STORE: offStorePath,
  }));
  let legacyAccess;
  try {
    const pairOff = await pairBrowser(offSrv);
    const regOff = await registerClient(offSrv.origin, { client_name: 'Before Upgrade Client' });
    const oldGrant = await directAuthorizeAndExchange(offSrv.origin, { clientId: regOff.data.client_id, pairCookie: pairOff.cookie });
    legacyAccess = oldGrant.tokens.access_token;
  } finally {
    await offSrv.close();
  }
  // Strip any `writes` property from the persisted store to simulate a store written by an older version before this change.
  const storeDoc = JSON.parse(fs.readFileSync(offStorePath, 'utf8'));
  for (const g of Object.values(storeDoc.grants || {})) delete g.writes;
  fs.writeFileSync(offStorePath, JSON.stringify(storeDoc, null, 2), { mode: 0o600 });

  const upgraded = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PORT: String(offPort),
    TAPESTRY_MCP_OAUTH_STORE: offStorePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  try {
    // Pre-existing grant stays strictly read-only.
    const oldList = await mcpRpc(upgraded, legacyAccess, 'tools/list', {}, 1);
    const oldNames = (oldList.rpc.result.tools || []).map((t) => t.name);
    assert(oldNames.includes('graph_read_thing') && !oldNames.includes('graph_create_element'),
      `pre-existing grant from older store must stay read-only; got ${show(oldNames)}`);
    const markLegacy = INST.mark();
    const oldWrite = parseToolResult((await mcpRpc(upgraded, legacyAccess, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'E1' },
    }, 2)).rpc);
    assert(oldWrite.isError && oldWrite.json.code === 'tool-not-offered'
      && !INST.since(markLegacy).some((q) => /create-element/.test(q.path)),
      `pre-existing grant write must be refused locally; got ${show(oldWrite)}`);

    const pair = await pairBrowser(upgraded);
    const reg = await registerClient(upgraded.origin, { client_name: 'Upgrade Client' });

    // Tampered approval: claim approved_writes=phase-1 while signing read-only text -> refused 400.
    const tamperPage = await openConsent(authorizeUrl(upgraded.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    const tamperRes = await approveConsent(upgraded.origin, tamperPage, OWNER, {
      body: { approved_writes: 'phase-1' },
      event: { content: tamperPage.data.content }, // read-only words
    });
    assert(tamperRes.status === 400, `mismatched approved_writes vs signed words must be refused 400; got ${tamperRes.status} ${tamperRes.text}`);

    // Reading grant renewal: trying to widen scope to mcp:write:phase-1 is refused; normal refresh stays read-only.
    const reader = await directAuthorizeAndExchange(upgraded.origin, { clientId: reg.data.client_id, scope: 'mcp offline_access', pairCookie: pair.cookie });
    const widen = await tokenPost(upgraded.origin, {
      grant_type: 'refresh_token',
      refresh_token: reader.tokens.refresh_token,
      client_id: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 offline_access',
    });
    assert(widen.status === 400 && widen.json && widen.json.error === 'invalid_scope',
      `renewing a reading grant with write scope must be refused invalid_scope; got ${widen.status} ${widen.text}`);
    const refreshed = await tokenPost(upgraded.origin, {
      grant_type: 'refresh_token',
      refresh_token: reader.tokens.refresh_token,
      client_id: reg.data.client_id,
    });
    assert(refreshed.status === 200 && !String(refreshed.json.scope || '').includes('mcp:write:phase-1'),
      `normal renewal of reading grant must stay read-only; got ${show(refreshed.json)}`);
    const refWrite = parseToolResult((await mcpRpc(upgraded, refreshed.json.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'E2' },
    }, 3)).rpc);
    assert(refWrite.isError && refWrite.json.code === 'tool-not-offered', 'renewed reading grant must still be refused writes');

    // Writing grant refreshing with narrowed scope 'mcp' drops writing on the new access token.
    const writer = await directAuthorizeAndExchange(upgraded.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-1',
    });
    const narrowed = await tokenPost(upgraded.origin, {
      grant_type: 'refresh_token',
      refresh_token: writer.tokens.refresh_token,
      client_id: reg.data.client_id,
      scope: 'mcp',
    });
    assert(narrowed.status === 200 && narrowed.json.scope === 'mcp', `narrowed refresh must succeed; got ${narrowed.status} ${narrowed.text}`);
    const narrowWrite = parseToolResult((await mcpRpc(upgraded, narrowed.json.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'E3' },
    }, 4)).rpc);
    assert(narrowWrite.isError && narrowWrite.json.code === 'tool-not-offered',
      `narrowed token without write scope must not write; got ${show(narrowWrite)}`);
  } finally {
    await upgraded.close();
  }
});

test('HW4: write audit log preflight refuses writes when unwritable, and post-commit save failures fall back to stderr without hiding the committed result', async () => {
  const badAuditDir = tmp('tapestry-mcp-hw4-dir-as-file-'); // directory path cannot be opened for append
  const storePath = path.join(tmp('tapestry-mcp-hw4-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_MCP_WRITE_AUDIT_LOG: badAuditDir,
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Audit Test Client' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-1',
    });
    const mark = INST.mark();
    const res = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'BlockedByAudit' },
    }, 1)).rpc);
    assert(res.isError && res.json && res.json.code === 'audit-unavailable',
      `unwritable audit log must refuse write before calling instance with audit-unavailable; got ${show(res)}`);
    assert(!String(res.json.error || '').includes(badAuditDir) && !/EISDIR|EACCES|ENOENT/i.test(res.json.error || ''),
      `audit-unavailable message must not leak file path or OS error; got ${show(res.json)}`);
    assert(mcp.stderr().includes(badAuditDir),
      `server stderr must record the unwritable audit path detail; got ${show(mcp.stderr())}`);
    assert(!INST.since(mark).some((q) => /create-element/.test(q.path)), 'must not call instance when audit preflight fails');

    // Grants list exposes writes mode cleanly.
    const grantsOut = await runGrantsCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(grantsOut.code === 0, `grants list --json failed: ${show(grantsOut)}`);
    const gDoc = JSON.parse(grantsOut.out);
    assert(gDoc.grants.some((g) => g.writes === 'phase-1'), `grants list must report writes=phase-1; got ${show(gDoc.grants)}`);
  } finally {
    await mcp.close();
  }

  // Unit check: post-commit record() throw still returns the committed result and logs structured audit fallback to onError.
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const mcpSdkServer = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
  const { loadConfig } = await import(pathToFileURL(path.join(MCP_DIR, 'src/config.js')).href);
  const errors = [];
  const cfg = loadConfig({ TAPESTRY_MCP_TRANSPORT: 'http', TAPESTRY_MCP_WRITES: 'phase-1' });
  const fakeClient = {
    origin: 'http://127.0.0.1:9',
    async fetchOperations() {
      return {
        operations: [{
          group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
          summary: 'Create', description: 'Create', inputs: { name: { schema: { type: 'string' }, required: true } },
        }],
      };
    },
    async callOperation() {
      return { status: 200, json: { success: true, data: { outcome: 'created', change: { id: 'chg-post-fail', at: '2026-12-22T12:00:00.000Z' } } } };
    },
  };
  const failingAudit = {
    preflight() {},
    begin() { return 'w-post-fail'; },
    record() { throw new Error('ENOSPC: no space left on device'); },
    list() { return []; },
  };
  const auth = {
    clientId: 'client_fallback',
    scopes: ['mcp', 'mcp:write:phase-1'],
    extra: { grantId: 'grant_fb', clientName: 'Fallback Bot', pubkey: OWNER.pubkey, writes: 'phase-1' },
  };
  const factory = serverMod.createTapestryMcpFactory({
    client: fakeClient,
    config: cfg,
    getAuth: () => auth,
    writeAudit: failingAudit,
    onWarning: () => {},
    onError: (err) => errors.push(String((err && err.message) || err)),
  });
  const mcpHandler = mcpSdkServer.createMcpHandler(factory, { onerror: (err) => errors.push(String((err && err.message) || err)) });
  const httpReq = new Request('http://127.0.0.1:9/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: 'Saved' } } }),
  });
  const httpRes = await mcpHandler.fetch(httpReq, { authInfo: auth });
  const httpText = await httpRes.text();
  const out = parseToolResult(parseSseOrJson(httpText));
  assert(!out.isError && out.text.includes('chg-post-fail'), `committed result must still be returned; got ${show(out)} raw=${httpText}`);
  assert(errors.some((e) => e.includes('grant_fb') && e.includes('chg-post-fail') && e.includes('ENOSPC')),
    `post-commit audit save failure must emit structured fallback to onError; got ${show(errors)}`);
  await mcpHandler.close().catch(() => {});
});

test('HW5: per-grant write rate limit refuses excess writes without reaching instance while reads and a second grant stay unaffected', async () => {
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_MCP_WRITE_RATE_LIMIT: '2',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const regA = await registerClient(mcp.origin, { client_name: 'Writer A' });
    const regB = await registerClient(mcp.origin, { client_name: 'Writer B' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regA.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const grantB = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regB.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });

    // Grant A: 2 writes succeed; 3rd is rate-limited locally without hitting instance.
    assert(!parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'A1' } }, 1)).rpc).isError, 'Grant A write #1');
    assert(!parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'A2' } }, 2)).rpc).isError, 'Grant A write #2');
    const mark = INST.mark();
    const limited = parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'A3' } }, 3)).rpc);
    assert(limited.isError && limited.json && limited.json.code === 'rate-limited',
      `Grant A write #3 must fail rate-limited; got ${show(limited)}`);
    assert(!INST.since(mark).some((q) => /create-element/.test(q.path)), 'rate-limited write must not reach instance');

    // Grant A reads remain unaffected.
    const readA = parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_read_thing', arguments: { id: 'ok' } }, 4)).rpc);
    assert(!readA.isError, `reads must not be blocked by write rate limit; got ${show(readA)}`);

    // Grant B has its own separate bucket and makes 2 writes cleanly.
    assert(!parseToolResult((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'B1' } }, 5)).rpc).isError, 'Grant B write #1');
    assert(!parseToolResult((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'B2' } }, 6)).rpc).isError, 'Grant B write #2');
  } finally {
    await mcp.close();
  }
});

test('HW6: revoking a writing grant via CLI or /oauth/revoke stops writes at the next request', async () => {
  const storePath = path.join(tmp('tapestry-mcp-hw6-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const regA = await registerClient(mcp.origin, { client_name: 'CLI Revoke Writer' });
    const regB = await registerClient(mcp.origin, { client_name: 'HTTP Revoke Writer' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regA.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const grantB = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regB.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });

    assert(!parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'BeforeCliRevoke' } }, 1)).rpc).isError, 'grantA write before revoke');
    const grantsList = JSON.parse((await runGrantsCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out).grants;
    const rowA = grantsList.find((g) => g.client_id === regA.data.client_id);
    assert(rowA && rowA.id, 'grantA must appear in grants list');
    const revCli = await runGrantsCli(['revoke', rowA.id], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(revCli.code === 0, `grants revoke failed: ${show(revCli)}`);

    const mark1 = INST.mark();
    const afterCli = await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'AfterCliRevoke' } }, 2);
    assert(afterCli.status === 401 && !INST.since(mark1).some((q) => /create-element/.test(q.path)),
      `CLI-revoked writing grant must get 401 and never reach instance; got ${afterCli.status}`);

    // Revoke grantB via POST /oauth/revoke
    assert(!parseToolResult((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'BeforeHttpRevoke' } }, 3)).rpc).isError, 'grantB write before revoke');
    const revHttp = await fetch(`${mcp.origin}/oauth/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: grantB.tokens.access_token, client_id: regB.data.client_id }).toString(),
    });
    assert(revHttp.status === 200, `POST /oauth/revoke must return 200; got ${revHttp.status}`);
    const mark2 = INST.mark();
    const afterHttp = await mcpRpc(mcp, grantB.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'AfterHttpRevoke' } }, 4);
    assert(afterHttp.status === 401 && !INST.since(mark2).some((q) => /create-element/.test(q.path)),
      `HTTP-revoked writing grant must get 401 and never reach instance; got ${afterHttp.status}`);
  } finally {
    await mcp.close();
  }
});

test('HW7: human-facing approval, pairing, unpaired, prefetch, expired, rate-limit, cap, and deny-redirect screens and error messages read by this test avoid jargon words (nostr, key, sign, grant, scope, concept, NIP-98, pubkey)', async () => {
  const FORBIDDEN = /\b(nostr|keys?|sign\w*|grants?|scopes?|concepts?|nip-?98|pubkeys?)\b/gi;
  const visibleText = (html) => String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  const checkScreen = (label, text) => {
    const scrubbed = String(text || '');
    const hits = scrubbed.match(FORBIDDEN) || [];
    assert(hits.length === 0, `${label} must not contain jargon words; found ${show(hits)} in: ${scrubbed}`);
  };

  const off = await startMcpHttp(baseEnv());
  const on = await startMcpHttp(baseEnv({ TAPESTRY_MCP_WRITES: 'phase-1', TAPESTRY_MCP_MAX_PENDING: '2' }));
  const webOn = await startMcpHttp(baseEnv({ TAPESTRY_MCP_WEB_PAIRING: 'on', TAPESTRY_MCP_OWNER_PAGE: 'on' }));
  try {
    // Unpaired browser screen
    const regOff = await registerClient(off.origin, { client_name: 'Plain Reader' });
    const unpaired = await openConsent(authorizeUrl(off.origin, { clientId: regOff.data.client_id }));
    assert(unpaired.status === 403, 'expected unpaired 403');
    checkScreen('unpaired page', visibleText(unpaired.html));

    // Pairing challenge screen (both visible HTML and prompt text, zero exceptions)
    const pairOff = await pairBrowser(off);
    checkScreen('pairing page HTML', visibleText(pairOff.html));
    checkScreen('pairing prompt text', pairOff.page.data.content);
    assert(pairOff.page.data.content.includes(`Confirm this only on ${off.origin}.`),
      `pairing prompt must say "Confirm this only on"; got ${pairOff.page.data.content}`);

    // Consent screen (read-only server)
    const consentOff = await openConsent(authorizeUrl(off.origin, { clientId: regOff.data.client_id }), { pairCookie: pairOff.cookie });
    checkScreen('read-only consent page HTML', visibleText(consentOff.html));
    checkScreen('read-only consent prompt text', consentOff.data.content);

    // Consent screen (phase-1 server: HTML + both read-only and phase-1 prompt texts)
    const pairOn = await pairBrowser(on);
    const regOn = await registerClient(on.origin, { client_name: 'Plain Writer' });
    const consentOn = await openConsent(authorizeUrl(on.origin, { clientId: regOn.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access' }), { pairCookie: pairOn.cookie });
    checkScreen('phase-1 consent page HTML', visibleText(consentOn.html));
    assert(consentOn.data.contentByMode && consentOn.data.contentByMode.off && consentOn.data.contentByMode['phase-1'],
      `phase-1 consent page must provide contentByMode for off and phase-1; got ${show(Object.keys(consentOn.data || {}))}`);
    checkScreen('phase-1 consent read-only prompt', consentOn.data.contentByMode.off);
    checkScreen('phase-1 consent write prompt', consentOn.data.contentByMode['phase-1']);

    // Error pages (bad client, bad scope, bad redirect, pending cap 503)
    for (const [errLabel, url] of [
      ['bad client error page', authorizeUrl(on.origin, { clientId: 'unknown_client' })],
      ['bad scope error page', authorizeUrl(on.origin, { clientId: regOn.data.client_id, scope: 'mcp badscope' })],
      ['bad redirect error page', authorizeUrl(on.origin, { clientId: regOn.data.client_id, redirectUri: 'https://wrong.example/cb' })],
    ]) {
      const errRes = await openConsent(url, { pairCookie: pairOn.cookie });
      assert(errRes.status === 400, `${errLabel} expected 400`);
      checkScreen(errLabel, visibleText(errRes.html));
    }
    // Fill pending cap (maxPending=2; 1 already pending from consentOn above)
    const p2 = await openConsent(authorizeUrl(on.origin, { clientId: regOn.data.client_id }), { pairCookie: pairOn.cookie });
    assert(p2.status === 200, 'second pending consent opens');
    const capRes = await openConsent(authorizeUrl(on.origin, { clientId: regOn.data.client_id }), { pairCookie: pairOn.cookie });
    assert(capRes.status === 503, `third pending consent expected 503; got ${capRes.status}`);
    checkScreen('pending cap 503 error page', visibleText(capRes.html));

    // Approval POST JSON errors (missing auth, wrong account, invalid signature, malformed id/pubkey, wrong kind, wrong content, wrong URL, bad CSRF, foreign Origin, unpaired)
    const freshConsent = async () => {
      const p = await openConsent(authorizeUrl(off.origin, { clientId: regOff.data.client_id }), { pairCookie: pairOff.cookie });
      assert(p.status === 200, `fresh consent expected 200; got ${p.status}`);
      return p;
    };
    const consentErrCases = [
      ['consent missing auth', { headers: { Authorization: null } }, OWNER, 400],
      ['consent wrong account', {}, STRANGER, 403],
      ['consent bad kind', { event: { kind: 1 } }, OWNER, 400],
      ['consent bad url', { event: { u: 'https://other.example/oauth/authorize' } }, OWNER, 400],
      ['consent bad payload', { event: { payload: '0'.repeat(64) } }, OWNER, 400],
      ['consent bad content', { event: { content: 'wrong text' } }, OWNER, 400],
      ['consent bad time', { event: { created_at: Math.floor(Date.now() / 1000) - 3600 } }, OWNER, 400],
      ['consent bad sig', { mutateEvent: (e) => ({ ...e, sig: '0'.repeat(128) }) }, OWNER, 400],
      ['consent malformed pubkey', { mutateEvent: (e) => ({ ...e, pubkey: 'bad' }) }, OWNER, 400],
      ['consent foreign origin', { headers: { Origin: 'https://evil.example' } }, OWNER, 403],
      ['consent unpaired POST', { pairCookie: '' }, OWNER, 403],
    ];
    for (const [label, opts, key, wantStatus] of consentErrCases) {
      const page = await freshConsent();
      const bodyStr = JSON.stringify({ ...page.data.body, ...(opts.body || {}) });
      const ev = signApproval(key, { url: page.data.url, body: bodyStr, content: page.data.content }, opts.event || {});
      const finalEv = opts.mutateEvent ? opts.mutateEvent(ev) : ev;
      const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: off.origin,
        Cookie: mergeCookies(opts.pairCookie !== undefined ? opts.pairCookie : pairOff.cookie, page.cookie),
        Authorization: nostrAuth(finalEv),
        ...(opts.headers || {}),
      };
      for (const [k, v] of Object.entries(headers)) if (v === null) delete headers[k];
      const res = await fetch(`${off.origin}/oauth/authorize`, { method: 'POST', headers, body: bodyStr });
      const data = await res.json().catch(() => ({}));
      assert(res.status === wantStatus, `${label}: expected ${wantStatus}; got ${res.status} ${show(data)}`);
      checkScreen(`${label} JSON error`, data.error_description || '');
      if (label === 'consent wrong account') {
        assert(/not the owner of this brain/i.test(data.error_description || ''),
          `wrong account consent error must give plain owner message; got ${show(data)}`);
      }
    }

    // Pairing GET error pages + POST JSON errors (both /oauth/pair and /oauth/pair/start)
    for (const [label, url] of [
      ['pair missing token page', `${off.origin}/oauth/pair`],
      ['pair invalid token page', `${off.origin}/oauth/pair?token=not-a-valid-token`],
    ]) {
      const r = await fetch(url);
      assert(r.status === 400, `${label} expected 400`);
      checkScreen(label, visibleText(await r.text()));
    }
    const issued = await runPair(['--json'], { TAPESTRY_MCP_OAUTH_STORE: off.storePath, TAPESTRY_HOME: off.home });
    assert(issued.code === 0, `issue pair link failed: ${show(issued)}`);
    const linkInfo = JSON.parse(issued.out);
    const pairErrCases = [
      ['pair missing auth', { headers: { Authorization: null } }, OWNER, 400],
      ['pair wrong account', {}, STRANGER, 403],
      ['pair bad kind', { event: { kind: 1 } }, OWNER, 400],
      ['pair bad sig', { mutateEvent: (e) => ({ ...e, sig: '0'.repeat(128) }) }, OWNER, 400],
      ['pair malformed pubkey', { mutateEvent: (e) => ({ ...e, pubkey: 'bad' }) }, OWNER, 400],
      ['pair wrong code', { code: 'ZZZZ-ZZZZ' }, OWNER, 400],
    ];
    for (const [label, opts, key, wantStatus] of pairErrCases) {
      const pPage = await openPairPage(linkInfo.url);
      assert(pPage.status === 200, `${label}: open pair page expected 200; got ${pPage.status}`);
      const bodyStr = JSON.stringify({ ...pPage.data.body, pairing_code: opts.code || linkInfo.code });
      const ev = signApproval(key, { url: pPage.data.url, body: bodyStr, content: pPage.data.content }, opts.event || {});
      const finalEv = opts.mutateEvent ? opts.mutateEvent(ev) : ev;
      const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: off.origin,
        Cookie: pPage.cookie,
        Authorization: nostrAuth(finalEv),
        ...(opts.headers || {}),
      };
      for (const [k, v] of Object.entries(headers)) if (v === null) delete headers[k];
      const res = await fetch(`${off.origin}/oauth/pair`, { method: 'POST', headers, body: bodyStr });
      const data = await res.json().catch(() => ({}));
      assert(res.status === wantStatus, `${label}: expected ${wantStatus}; got ${res.status} ${show(data)}`);
      checkScreen(`${label} JSON error`, data.error_description || '');
      if (label === 'pair wrong account') {
        assert(/not the owner of this brain/i.test(data.error_description || ''),
          `wrong account pairing error must give plain owner message; got ${show(data)}`);
      }
    }

    // Web pairing start page wrong-account error
    const startGet = await fetch(`${webOn.origin}/oauth/pair/start`);
    assert(startGet.status === 200, 'web pairing start page expected 200');
    const startHtml = await startGet.text();
    checkScreen('web pair start HTML', visibleText(startHtml));
    const startCookie = (startGet.headers.get('set-cookie') || '').split(';')[0];
    const startDataMatch = startHtml.match(/<script type="application\/json" id="pair-start-data">([^<]*)<\/script>/);
    assert(startDataMatch, 'pair-start-data present');
    const startData = JSON.parse(startDataMatch[1]);
    checkScreen('web pair start prompt', startData.content);
    const startBody = JSON.stringify(startData.body);
    const startWrongEv = signApproval(STRANGER, { url: startData.url, body: startBody, content: startData.content });
    const startWrongRes = await fetch(`${webOn.origin}/oauth/pair/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: webOn.origin,
        Cookie: startCookie,
        Authorization: nostrAuth(startWrongEv),
      },
      body: startBody,
    });
    const startWrongJson = await startWrongRes.json().catch(() => ({}));
    assert(startWrongRes.status === 403, `web pair start wrong account expected 403; got ${startWrongRes.status}`);
    checkScreen('web pair start wrong account JSON error', startWrongJson.error_description || '');
    assert(/not the owner of this brain/i.test(startWrongJson.error_description || ''),
      `web pair start wrong account must give plain owner message; got ${show(startWrongJson)}`);

    // Expired consent request, expired pairing link/challenge, expired web-pairing start challenge, and 429 too-many responses
    const expSrv = await startMcpHttp(baseEnv({
      TAPESTRY_MCP_CHALLENGE_TTL_SEC: '1',
      TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '1',
      TAPESTRY_MCP_WEB_PAIRING: 'on',
      TAPESTRY_MCP_OWNER_PAGE: 'on',
    }));
    const limSrv = await startMcpHttp(baseEnv({
      TAPESTRY_MCP_WEB_PAIRING: 'on',
      TAPESTRY_MCP_OWNER_PAGE: 'on',
      TAPESTRY_MCP_RATE_LIMITS: 'pair=1,pair_start=1,owner=10,register=10,authorize=1,consent=1,token=10,revoke=10',
    }));
    try {
      // Expired consent POST (400 JSON)
      const expPair = await pairBrowser(expSrv);
      const expReg = await registerClient(expSrv.origin, { client_name: 'Expire Consent Bot' });
      const expConsent = await openConsent(authorizeUrl(expSrv.origin, { clientId: expReg.data.client_id }), { pairCookie: expPair.cookie });
      assert(expConsent.status === 200, 'expired consent test page opens');

      // Expired pairing link GET (400 HTML), expired pairing challenge POST (400 JSON), expired web pair start POST (400 JSON)
      const shortLinkCli = await runPair(['--ttl', '1', '--json'], { TAPESTRY_MCP_OAUTH_STORE: expSrv.storePath, TAPESTRY_HOME: expSrv.home });
      assert(shortLinkCli.code === 0, 'short pair link issued');
      const shortLink = JSON.parse(shortLinkCli.out);
      const longLinkCli = await runPair(['--ttl', '60', '--json'], { TAPESTRY_MCP_OAUTH_STORE: expSrv.storePath, TAPESTRY_HOME: expSrv.home });
      assert(longLinkCli.code === 0, 'long pair link issued');
      const longLink = JSON.parse(longLinkCli.out);
      const expPairPage = await openPairPage(longLink.url);
      assert(expPairPage.status === 200, 'pair page opens before challenge expiry');
      const expStartGet = await fetch(`${expSrv.origin}/oauth/pair/start`);
      assert(expStartGet.status === 200, 'pair start page opens before challenge expiry');
      const expStartHtml = await expStartGet.text();
      const expStartCookie = (expStartGet.headers.get('set-cookie') || '').split(';')[0];
      const expStartData = JSON.parse(expStartHtml.match(/<script type="application\/json" id="pair-start-data">([^<]*)<\/script>/)[1]);

      await sleep(1150);

      // 1. Expired consent POST
      const expConsentBody = JSON.stringify(expConsent.data.body);
      const expConsentEv = signApproval(OWNER, { url: expConsent.data.url, body: expConsentBody, content: expConsent.data.content });
      const expConsentRes = await fetch(`${expSrv.origin}/oauth/authorize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: expSrv.origin,
          Cookie: mergeCookies(expPair.cookie, expConsent.cookie),
          Authorization: nostrAuth(expConsentEv),
        },
        body: expConsentBody,
      });
      const expConsentJson = await expConsentRes.json().catch(() => ({}));
      assert(expConsentRes.status === 400, `expired consent expected 400; got ${expConsentRes.status} ${show(expConsentJson)}`);
      checkScreen('expired consent JSON error', expConsentJson.error_description || '');

      // 2. Expired pairing link GET
      const expLinkGet = await fetch(shortLink.url);
      assert(expLinkGet.status === 400, `expired pairing link GET expected 400; got ${expLinkGet.status}`);
      checkScreen('expired pairing link HTML', visibleText(await expLinkGet.text()));

      // 3. Expired pairing challenge POST
      const expPairBody = JSON.stringify({ ...expPairPage.data.body, pairing_code: longLink.code });
      const expPairEv = signApproval(OWNER, { url: expPairPage.data.url, body: expPairBody, content: expPairPage.data.content });
      const expPairRes = await fetch(`${expSrv.origin}/oauth/pair`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: expSrv.origin,
          Cookie: expPairPage.cookie,
          Authorization: nostrAuth(expPairEv),
        },
        body: expPairBody,
      });
      const expPairJson = await expPairRes.json().catch(() => ({}));
      assert(expPairRes.status === 400, `expired pairing challenge POST expected 400; got ${expPairRes.status} ${show(expPairJson)}`);
      checkScreen('expired pairing challenge JSON error', expPairJson.error_description || '');

      // 4. Expired web pair start POST
      const expStartBody = JSON.stringify(expStartData.body);
      const expStartEv = signApproval(OWNER, { url: expStartData.url, body: expStartBody, content: expStartData.content });
      const expStartRes = await fetch(`${expSrv.origin}/oauth/pair/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: expSrv.origin,
          Cookie: expStartCookie,
          Authorization: nostrAuth(expStartEv),
        },
        body: expStartBody,
      });
      const expStartJson = await expStartRes.json().catch(() => ({}));
      assert(expStartRes.status === 400, `expired web pair start POST expected 400; got ${expStartRes.status} ${show(expStartJson)}`);
      checkScreen('expired web pair start JSON error', expStartJson.error_description || '');

      // 5. 429 too-many responses on /oauth/authorize (GET & POST), /oauth/pair (GET & POST), /oauth/pair/start (GET & POST)
      const limReg = await registerClient(limSrv.origin, { client_name: 'Limit Screen Bot' });
      const authUrl = authorizeUrl(limSrv.origin, { clientId: limReg.data.client_id });
      const a1 = await fetch(authUrl);
      assert(a1.status === 403, `first unpaired authorize expected 403; got ${a1.status}`);
      const a2 = await fetch(authUrl);
      assert(a2.status === 429, `second authorize GET expected 429; got ${a2.status}`);
      checkScreen('authorize GET 429 HTML', visibleText(await a2.text()));

      const cPost1 = await fetch(`${limSrv.origin}/oauth/authorize`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: limSrv.origin }, body: '{}',
      });
      assert(cPost1.status !== 429, `first consent POST should not 429; got ${cPost1.status}`);
      const cPost2 = await fetch(`${limSrv.origin}/oauth/authorize`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: limSrv.origin }, body: '{}',
      });
      const cPost2Json = await cPost2.json().catch(() => ({}));
      assert(cPost2.status === 429, `second consent POST expected 429; got ${cPost2.status}`);
      checkScreen('authorize POST 429 JSON', cPost2Json.error_description || '');

      const pGet1 = await fetch(`${limSrv.origin}/oauth/pair`);
      assert(pGet1.status === 400, `first pair GET expected 400; got ${pGet1.status}`);
      const pGet2 = await fetch(`${limSrv.origin}/oauth/pair`);
      assert(pGet2.status === 429, `second pair GET expected 429; got ${pGet2.status}`);
      checkScreen('pair GET 429 HTML', visibleText(await pGet2.text()));

      const pPost1 = await fetch(`${limSrv.origin}/oauth/pair`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: limSrv.origin }, body: '{}',
      });
      const pPost1Json = await pPost1.json().catch(() => ({}));
      assert(pPost1.status === 429, `pair POST after exhausted pair bucket expected 429; got ${pPost1.status}`);
      checkScreen('pair POST 429 JSON', pPost1Json.error_description || '');

      const psGet1 = await fetch(`${limSrv.origin}/oauth/pair/start`);
      assert(psGet1.status === 200, `first pair/start GET expected 200; got ${psGet1.status}`);
      const psGet2 = await fetch(`${limSrv.origin}/oauth/pair/start`);
      assert(psGet2.status === 429, `second pair/start GET expected 429; got ${psGet2.status}`);
      checkScreen('pair start GET 429 HTML', visibleText(await psGet2.text()));

      const psPost1 = await fetch(`${limSrv.origin}/oauth/pair/start`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: limSrv.origin }, body: '{}',
      });
      const psPost1Json = await psPost1.json().catch(() => ({}));
      assert(psPost1.status === 429, `pair/start POST after exhausted bucket expected 429; got ${psPost1.status}`);
      checkScreen('pair start POST 429 JSON', psPost1Json.error_description || '');

      // 6. Pending pairing-request cap 503 HTML ("Too many pairing requests are waiting on this server")
      const pendingLinks = [];
      for (let i = 0; i < 3; i += 1) {
        const resCli = await runPair(['--json'], { TAPESTRY_MCP_OAUTH_STORE: on.storePath, TAPESTRY_HOME: on.home });
        assert(resCli.code === 0, `issue pending-cap link ${i} failed: ${show(resCli)}`);
        pendingLinks.push(JSON.parse(resCli.out));
      }
      assert((await openPairPage(pendingLinks[0].url)).status === 200, 'first pending pair page opens');
      assert((await openPairPage(pendingLinks[1].url)).status === 200, 'second pending pair page opens');
      const pairCapRes = await fetch(pendingLinks[2].url);
      assert(pairCapRes.status === 503, `third pending pair page expected 503; got ${pairCapRes.status}`);
      const pairCapText = visibleText(await pairCapRes.text());
      assert(/Too many pairing requests/i.test(pairCapText), `expected pending pair cap message; got ${pairCapText}`);
      checkScreen('pair pending cap 503 HTML', pairCapText);

      // 7. Wrong pairing-code attempt limit 429 JSON ("Too many incorrect pairing codes")
      const badCodeLinkCli = await runPair(['--json'], { TAPESTRY_MCP_OAUTH_STORE: off.storePath, TAPESTRY_HOME: off.home });
      assert(badCodeLinkCli.code === 0, `issue wrong-code link failed: ${show(badCodeLinkCli)}`);
      const badCodeLink = JSON.parse(badCodeLinkCli.out);
      let codeLimitJson = null;
      let codeLimitStatus = 0;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const pPage = await openPairPage(badCodeLink.url);
        assert(pPage.status === 200, `wrong-code attempt ${attempt} page expected 200; got ${pPage.status}`);
        const bodyStr = JSON.stringify({ ...pPage.data.body, pairing_code: 'ZZZZ-ZZZZ' });
        const ev = signApproval(OWNER, { url: pPage.data.url, body: bodyStr, content: pPage.data.content });
        const res = await fetch(`${off.origin}/oauth/pair`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Origin: off.origin,
            Cookie: pPage.cookie,
            Authorization: nostrAuth(ev),
          },
          body: bodyStr,
        });
        codeLimitStatus = res.status;
        codeLimitJson = await res.json().catch(() => ({}));
      }
      assert(codeLimitStatus === 429 && /Too many incorrect pairing codes/i.test(codeLimitJson.error_description || ''),
        `sixth wrong pairing code must hit 429 too many incorrect codes; got ${codeLimitStatus} ${show(codeLimitJson)}`);
      checkScreen('pair wrong code 429 JSON', codeLimitJson.error_description || '');

      // 8. Paired-browser authorize GET 429 HTML (owner lane in router.js)
      const pairedLimSrv = await startMcpHttp(baseEnv({
        TAPESTRY_MCP_RATE_LIMITS: 'pair=20,pair_start=20,owner=10,register=10,authorize=1,consent=10,token=10,revoke=10',
      }));
      try {
        const pairedB = await pairBrowser(pairedLimSrv);
        const pairedReg = await registerClient(pairedLimSrv.origin, { client_name: 'Paired Limit Bot' });
        const pairedAuthUrl = authorizeUrl(pairedLimSrv.origin, { clientId: pairedReg.data.client_id });
        const pa1 = await fetch(pairedAuthUrl, { headers: { Cookie: pairedB.cookie } });
        assert(pa1.status === 200, `first paired authorize GET expected 200; got ${pa1.status}`);
        const pa2 = await fetch(pairedAuthUrl, { headers: { Cookie: pairedB.cookie } });
        assert(pa2.status === 429, `second paired authorize GET expected 429; got ${pa2.status}`);
        checkScreen('paired authorize GET 429 HTML', visibleText(await pa2.text()));
      } finally {
        await pairedLimSrv.close();
      }

      // 9. Consent POST race-consumed pending request (consent.js takePending returns null after getPending succeeded)
      const { createConsentManager } = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/consent.js')).href);
      const raceEntry = {
        requestId: 'req_race_1',
        pairingId: 'browser_race_1',
        csrf: 'csrf_race_1',
        challenge: 'ch_race_1',
        clientId: 'client_race',
        redirectUri: 'https://client.example/cb',
        scope: 'mcp',
        resource: 'https://mcp.example/mcp',
        offeredWrites: 'off',
        content: 'Allow test assistant to read',
        contentByMode: { off: 'Allow test assistant to read' },
      };
      const raceConsent = createConsentManager({
        store: {
          async getPending(id) { return id === raceEntry.requestId ? raceEntry : null; },
          async takePending() { return null; },
        },
        allowedPubkeys: new Set([OWNER.pubkey]),
        issuer: 'https://mcp.example',
      });
      const raceReq = new Request('https://mcp.example/oauth/authorize', {
        method: 'POST',
        headers: {
          Origin: 'https://mcp.example',
          Cookie: `__Host-tapestry_mcp_consent_${raceEntry.requestId.slice(0, 16)}=${raceEntry.csrf}`,
        },
      });
      const raceRes = await raceConsent.takeForDecision(
        raceReq,
        { request_id: raceEntry.requestId, csrf: raceEntry.csrf },
        { id: raceEntry.pairingId },
      );
      assert(raceRes.ok === false && raceRes.status === 400 && /unknown, expired or already used/i.test(raceRes.description || ''),
        `race-consumed consent POST must fail 400; got ${show(raceRes)}`);
      checkScreen('consent race-consumed JSON error', raceRes.description || '');

      // 10. Prefetch refusal HTML pages on /oauth/pair, /oauth/pair/start, /oauth/owner, and /oauth/authorize (router.js)
      for (const [label, url] of [
        ['pair GET prefetch HTML', `${webOn.origin}/oauth/pair`],
        ['pair/start GET prefetch HTML', `${webOn.origin}/oauth/pair/start`],
        ['owner GET prefetch HTML', `${webOn.origin}/oauth/owner`],
        ['authorize GET prefetch HTML', `${webOn.origin}/oauth/authorize`],
      ]) {
        const pfRes = await fetch(url, { headers: { Purpose: 'prefetch' } });
        assert(pfRes.status === 400, `${label} expected 400; got ${pfRes.status}`);
        const pfText = visibleText(await pfRes.text());
        assert(/prefetch/i.test(pfText), `${label} must mention prefetch; got ${pfText}`);
        checkScreen(label, pfText);
      }

      // 11. Paired /oauth/authorize validation error pages: response_type, PKCE, wrong resource, and authorize deny redirect
      const webPair = await pairBrowser(webOn);
      const webReg = await registerClient(webOn.origin, { client_name: 'Router Msg Bot' });
      const baseAuthParams = (overrides = {}) => {
        const u = new URL(authorizeUrl(webOn.origin, { clientId: webReg.data.client_id }));
        for (const [k, v] of Object.entries(overrides)) u.searchParams.set(k, v);
        return u.toString();
      };
      for (const [label, url, pattern] of [
        ['authorize bad response_type HTML', baseAuthParams({ response_type: 'token' }), /response_type=code/i],
        ['authorize bad PKCE HTML', baseAuthParams({ code_challenge_method: 'plain' }), /PKCE/i],
        ['authorize wrong resource HTML', baseAuthParams({ resource: 'https://wrong-server.example/mcp' }), /requested resource must be/i],
      ]) {
        const r = await fetch(url, { headers: { Cookie: webPair.cookie } });
        assert(r.status === 400, `${label} expected 400; got ${r.status}`);
        const txt = visibleText(await r.text());
        assert(pattern.test(txt), `${label} expected ${pattern}; got ${txt}`);
        checkScreen(label, txt);
      }
      // Authorize POST deny redirect error_description
      const denyPage = await openConsent(authorizeUrl(webOn.origin, { clientId: webReg.data.client_id }), { pairCookie: webPair.cookie });
      assert(denyPage.status === 200, 'deny consent page opens');
      const denyBody = JSON.stringify({ ...denyPage.data.body, decision: 'deny' });
      const denyRes = await fetch(`${webOn.origin}/oauth/authorize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: webOn.origin,
          Cookie: mergeCookies(webPair.cookie, denyPage.cookie),
        },
        body: denyBody,
      });
      const denyJson = await denyRes.json().catch(() => ({}));
      assert(denyRes.status === 200 && typeof denyJson.redirect_to === 'string', `deny POST expected 200 redirect_to; got ${denyRes.status} ${show(denyJson)}`);
      const denyRedirectDesc = new URL(denyJson.redirect_to).searchParams.get('error_description') || '';
      assert(denyRedirectDesc.length > 0, `deny redirect must carry error_description; got ${denyJson.redirect_to}`);
      checkScreen('authorize deny redirect error_description', denyRedirectDesc);

      // 12. Authorize GET 503 when toolCount() fails (router.js)
      let failToolList = false;
      const flakyOpsSrv = http.createServer((req, res) => {
        req.resume();
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname === '/api/auth/verify-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw7-p; Path=/' });
          res.end(JSON.stringify({ authorized: true, challenge: 'hw7-ch' }));
          return;
        }
        if (u.pathname === '/api/auth/login-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw7-s; Path=/' });
          res.end(JSON.stringify({ success: true }));
          return;
        }
        if (u.pathname === '/api/tapestry/operations') {
          if (failToolList) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'down' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: [] } }));
          return;
        }
        res.writeHead(404); res.end();
      });
      await new Promise((r) => flakyOpsSrv.listen(0, '127.0.0.1', r));
      const flakyMcp = await startMcpHttp({
        TAPESTRY_INSTANCE: `http://127.0.0.1:${flakyOpsSrv.address().port}`,
        TAPESTRY_HOME: newHome(),
        TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
        TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
        TAPESTRY_MCP_OAUTH_STORE: path.join(tmp('tapestry-mcp-hw7-flaky-'), 'mcp-oauth.json'),
      });
      try {
        const fPair = await pairBrowser(flakyMcp);
        const fReg = await registerClient(flakyMcp.origin, { client_name: 'Flaky Ops Bot' });
        failToolList = true;
        const fAuth = await fetch(authorizeUrl(flakyMcp.origin, { clientId: fReg.data.client_id }), { headers: { Cookie: fPair.cookie } });
        assert(fAuth.status === 503, `failing toolCount authorize GET expected 503; got ${fAuth.status}`);
        const fAuthText = visibleText(await fAuth.text());
        assert(/did not list its tools/i.test(fAuthText), `failing toolCount expected plain message; got ${fAuthText}`);
        checkScreen('authorize GET toolCount 503 HTML', fAuthText);
      } finally {
        await flakyMcp.close();
        if (typeof flakyOpsSrv.closeAllConnections === 'function') flakyOpsSrv.closeAllConnections();
        await new Promise((r) => flakyOpsSrv.close(r));
      }

      // 13. Web pairing disabled (openWebPairStartPage & completeWebPairStart 404) and completeWebPairStart 503 messages (pairing.js)
      const { createPairingService } = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/pairing.js')).href);
      const { FileOAuthStore } = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
      const { createPageTokenService } = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/page-token.js')).href);
      const disabledPairMgr = createPairingService({
        store: new FileOAuthStore(path.join(tmp('tapestry-mcp-hw7-pair-off-'), 'mcp-oauth.json')),
        allowedPubkeys: new Set([OWNER.pubkey]),
        issuer: 'https://mcp.example',
        instanceOrigin: 'http://127.0.0.1:7778',
        webPairing: false,
      });
      const wpOffGet = await disabledPairMgr.openWebPairStartPage();
      assert(wpOffGet.ok === false && wpOffGet.status === 404, `disabled openWebPairStartPage expected 404; got ${show(wpOffGet)}`);
      checkScreen('openWebPairStartPage disabled message', `${wpOffGet.title || ''} ${wpOffGet.message || ''}`);
      const wpOffPost = await disabledPairMgr.completeWebPairStart(new Request('https://mcp.example/oauth/pair/start', { method: 'POST' }), '{}', {});
      assert(wpOffPost.ok === false && wpOffPost.status === 404, `disabled completeWebPairStart expected 404; got ${show(wpOffPost)}`);
      checkScreen('completeWebPairStart disabled message', wpOffPost.description || '');

      const makeSignedStartCall = (mgr, entry, csrfCookie) => {
        const bodyObj = { request_id: entry.requestId, page_token: entry.pageToken, challenge: entry.challenge, csrf: entry.csrf };
        const raw = JSON.stringify(bodyObj);
        const ev = signApproval(OWNER, { url: 'https://mcp.example/oauth/pair/start', body: raw, content: entry.content });
        const req = new Request('https://mcp.example/oauth/pair/start', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://mcp.example',
            Cookie: csrfCookie.split(';')[0],
            Authorization: nostrAuth(ev),
          },
          body: raw,
        });
        return mgr.completeWebPairStart(req, raw, bodyObj);
      };

      // 13a. isFull() 503 on completeWebPairStart (maxSpentStarts = 0)
      const fullPreMgr = createPairingService({
        store: new FileOAuthStore(path.join(tmp('tapestry-mcp-hw7-pair-full1-'), 'mcp-oauth.json')),
        allowedPubkeys: new Set([OWNER.pubkey]),
        issuer: 'https://mcp.example',
        instanceOrigin: 'http://127.0.0.1:7778',
        webPairing: true,
        webIssuer: { async issuePairingLink() { return { id: 'p1', url: 'https://mcp.example/oauth/pair?token=t', code: 'AAAA-BBBB', expiresAt: Date.now() + 60000 }; } },
        maxSpentStarts: 0,
      });
      const fullPreOpen = await fullPreMgr.openWebPairStartPage();
      assert(fullPreOpen.ok === true, 'maxSpentStarts=0 GET still opens statelessly');
      const fullPreRes = await makeSignedStartCall(fullPreMgr, fullPreOpen.entry, fullPreOpen.setCsrfCookie);
      assert(fullPreRes.ok === false && fullPreRes.status === 503, `isFull completeWebPairStart expected 503; got ${show(fullPreRes)}`);
      checkScreen('completeWebPairStart isFull 503 message', fullPreRes.description || '');

      // 13b. commitSpent() === 'full' 503 on completeWebPairStart
      const realStartTokens = createPageTokenService({ purpose: 'pair-start', ttlMs: 60_000, maxSpent: 4 });
      const commitFullMgr = createPairingService({
        store: new FileOAuthStore(path.join(tmp('tapestry-mcp-hw7-pair-full2-'), 'mcp-oauth.json')),
        allowedPubkeys: new Set([OWNER.pubkey]),
        issuer: 'https://mcp.example',
        instanceOrigin: 'http://127.0.0.1:7778',
        webPairing: true,
        webIssuer: { async issuePairingLink() { return { id: 'p1', url: 'https://mcp.example/oauth/pair?token=t', code: 'AAAA-BBBB', expiresAt: Date.now() + 60000 }; } },
        startPageTokens: { ...realStartTokens, isFull: () => false, commitSpent: () => 'full' },
      });
      const commitFullOpen = await commitFullMgr.openWebPairStartPage();
      const commitFullRes = await makeSignedStartCall(commitFullMgr, commitFullOpen.entry, commitFullOpen.setCsrfCookie);
      assert(commitFullRes.ok === false && commitFullRes.status === 503, `commitSpent full expected 503; got ${show(commitFullRes)}`);
      checkScreen('completeWebPairStart commitSpent full 503 message', commitFullRes.description || '');

      // 13c. StoreFullError 503 on completeWebPairStart
      const storeFullMgr = createPairingService({
        store: {
          async savePairingToken() {
            const e = new Error('store full');
            e.name = 'StoreFullError';
            throw e;
          },
        },
        allowedPubkeys: new Set([OWNER.pubkey]),
        issuer: 'https://mcp.example',
        instanceOrigin: 'http://127.0.0.1:7778',
        webPairing: true,
      });
      const storeFullOpen = await storeFullMgr.openWebPairStartPage();
      const storeFullRes = await makeSignedStartCall(storeFullMgr, storeFullOpen.entry, storeFullOpen.setCsrfCookie);
      assert(storeFullRes.ok === false && storeFullRes.status === 503, `StoreFullError expected 503; got ${show(storeFullRes)}`);
      checkScreen('completeWebPairStart StoreFullError 503 message', storeFullRes.description || '');
    } finally {
      await expSrv.close();
      await limSrv.close();
    }
  } finally {
    await off.close();
    await on.close();
    await webOn.close();
  }
});

// ── Phase 2 writes gate over HTTP (ADR mcp-server/0008) ──────────────────────────────────────────────────────────

function runTapestryCli(args, env = {}) {
  const cliBin = path.join(ROOT, 'clients/cli/bin/tapestry.js');
  return new Promise((resolve) => {
    const home = tmp('tapestry-mcp-p2-cli-home-');
    const child = spawn(process.execPath, [cliBin, ...args], {
      cwd: home,
      env: cleanEnv({ TAPESTRY_HOME: path.join(home, 'h'), ...env }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    const t = setTimeout(() => child.kill('SIGKILL'), 20000);
    child.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

test('P2_OFF: with phase 1 on and phase 2 off, all four phase-2 writes are refused without reaching the instance', async () => {
  const CEG = require(path.join(ROOT, 'test/helpers/createElementGraph.js'));
  const seed = await CEG.seedCreateElement();
  const stateFile = seed.file(tmp('tapestry-mcp-p2off-graph-'));
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { graphFakeMemory: true });
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: realInst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const prm = await (await fetch(`${mcp.origin}/.well-known/oauth-protected-resource/mcp`)).json();
    const as = await (await fetch(`${mcp.origin}/.well-known/oauth-authorization-server`)).json();
    assert(!prm.scopes_supported.includes('mcp:write:phase-2') && !as.scopes_supported.includes('mcp:write:phase-2'),
      `phase-1 server must not advertise mcp:write:phase-2; got PRM=${show(prm.scopes_supported)} AS=${show(as.scopes_supported)}`);

    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Phase1 Only Client' });
    const page = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }), { pairCookie: pair.cookie });
    assert(page.status === 200 && !page.html.includes('id="allow-phase-2"'), 'phase-1 server consent must not show phase-2 opt-in');

    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const list = await mcpRpc(mcp, writer.tokens.access_token, 'tools/list', {}, 1);
    const names = (list.rpc.result.tools || []).map((t) => t.name);
    for (const p2Tool of ['graph_update_node', 'graph_add_to_concept', 'graph_add_property', 'graph_update_property']) {
      assert(!names.includes(p2Tool), `${p2Tool} must not appear when phase-2 is off; got ${show(names)}`);
    }
    const mark = realInst.mark();
    for (const [tool, args] of [
      ['graph_update_node', { node: seed.keys.rover, description: 'changed' }],
      ['graph_add_to_concept', { node: seed.keys.rover, concept: seed.keys.pet, fields: {} }],
      ['graph_add_property', { concept: seed.keys.beagle, name: 'weight', type: 'number' }],
      ['graph_update_property', { property: seed.keys.rover, description: 'changed' }],
    ]) {
      const r = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', { name: tool, arguments: args }, 2)).rpc);
      assert(r.isError && r.json && r.json.code === 'tool-not-offered', `${tool} must be refused tool-not-offered when phase-2 is off; got ${show(r)}`);
    }
    const sent = realInst.since(mark).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/'));
    assert(sent.length === 0, `phase-2 calls while phase-2 is off must not reach instance; sent ${show(sent)}`);
  } finally {
    await mcp.close();
    realInst.close();
  }
});

test('GATE1 (phase-2 gate 1): every phase-2 write records its earlier value (was) and each of the four writes can be restored from its change record', async () => {
  const SFF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const GF = require(path.join(ROOT, 'test/helpers/cypherGraphFake.js'));
  const stateFile = path.join(tmp('tapestry-mcp-g1-graph-'), 'state.json');
  GF.writeState(stateFile, SFF.seededState());
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { graphFakeMemory: true });
  const storePath = path.join(tmp('tapestry-mcp-g1-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: realInst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
  });
  const cliEnv = { TAPESTRY_INSTANCE: realInst.url, TAPESTRY_KEY_FILE: ADMIN_KEY_FILE };
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Phase2 Restorer' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const call = async (name, args, id = 1) => parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);
    const findHistory = async (changeId) => {
      const h = await call('graph_history', { limit: 100 }, 99);
      assert(!h.isError, `graph_history failed: ${show(h)}`);
      const hit = (h.json.data.entries || []).find((e) => e.id === changeId);
      assert(hit, `change ${changeId} not found in graph_history`);
      return hit;
    };

    // Seed two own concepts and an own element via phase-1 tools.
    const mkConcept = await call('graph_create_concept', { name: 'journal entry', description: 'Personal notes' }, 1);
    assert(!mkConcept.isError, `create-concept failed: ${show(mkConcept)}`);
    const conceptKey = mkConcept.json.data.concept.conceptHeader;
    const mkSecondConcept = await call('graph_create_concept', { name: 'reading list', description: 'Books to read' }, 101);
    assert(!mkSecondConcept.isError, `second create-concept failed: ${show(mkSecondConcept)}`);
    const secondConceptKey = mkSecondConcept.json.data.concept.conceptHeader;
    const mkEl = await call('graph_create_element', { concept: conceptKey, name: 'Day One', fields: { description: 'Morning walk' } }, 2);
    assert(!mkEl.isError, `create-element failed: ${show(mkEl)}`);
    const elKey = mkEl.json.data.element.tapestryKey;

    // 1. graph_update_node -> change #1 (rename), then change #2 (description), then restore #1 from `was` -> verify #2 survives.
    const updNode = await call('graph_update_node', { node: elKey, name: 'Day One Revised' }, 3);
    assert(!updNode.isError && updNode.json.data.outcome === 'updated' && updNode.json.data.change, `update-node failed: ${show(updNode)}`);
    const hUpdNode = await findHistory(updNode.json.data.change.id);
    const renameChg = hUpdNode.changes.find((c) => c.change === 'node-renamed');
    assert(renameChg && renameChg.was === 'Day One' && renameChg.now === 'Day One Revised', `expected node-renamed was/now; got ${show(hUpdNode.changes)}`);
    const updNodeSecond = await call('graph_update_node', { node: elKey, description: 'Evening run' }, 31);
    assert(!updNodeSecond.isError && updNodeSecond.json.data.outcome === 'updated', `second update-node failed: ${show(updNodeSecond)}`);
    const hUpdNode2 = await findHistory(updNodeSecond.json.data.change.id);
    const descChg = hUpdNode2.changes.find((c) => c.change === 'field-changed' && /description/.test(String(c.field)));
    assert(descChg && descChg.was === 'Morning walk' && descChg.now === 'Evening run',
      `expected field-changed was/now for description; got ${show(hUpdNode2.changes)}`);
    const restoreNode = await call('graph_update_node', { node: elKey, name: renameChg.was }, 4);
    assert(!restoreNode.isError && restoreNode.json.data.outcome === 'updated', `restore update-node failed: ${show(restoreNode)}`);
    const descAfter1 = await call('graph_describe_node', { node: elKey, view: 'full' }, 5);
    assert(!descAfter1.isError && descAfter1.json.data.node.name === 'Day One'
      && descAfter1.json.data.fields.json.journalEntry.description === 'Evening run',
      `restoring first update-node must restore name while preserving second change (description); got ${show(descAfter1.json && descAfter1.json.data)}`);

    // 2. graph_add_to_concept -> change #1 (add readingList), then change #2 (edit journalEntry description), then restore #1 via `graph remove-from-concept` -> verify #2 survives.
    const addMem = await call('graph_add_to_concept', { node: elKey, concept: secondConceptKey, fields: { description: 'book note' } }, 6);
    assert(!addMem.isError && addMem.json.data.outcome === 'added' && addMem.json.data.change, `add-to-concept failed: ${show(addMem)}`);
    const hAddMem = await findHistory(addMem.json.data.change.id);
    const memAdded = hAddMem.changes.find((c) => c.change === 'membership-added');
    const wtChg = hAddMem.changes.find((c) => c.change === 'field-changed' && /wordTypes/.test(String(c.field)));
    assert(memAdded && memAdded.concept === secondConceptKey, `expected membership-added naming concept; got ${show(hAddMem.changes)}`);
    assert(wtChg && Array.isArray(wtChg.was) && !wtChg.was.includes('readingList') && wtChg.now.includes('readingList'),
      `expected wordTypes was/now; got ${show(hAddMem.changes)}`);
    const afterMemSecond = await call('graph_update_node', { node: elKey, concept: conceptKey, fields: { description: 'Night reading' } }, 61);
    assert(!afterMemSecond.isError && afterMemSecond.json.data.outcome === 'updated', `second change after add-to-concept failed: ${show(afterMemSecond)}`);
    const rmMem = await runTapestryCli(['graph', 'remove-from-concept', '--node', elKey, '--concept', memAdded.concept], cliEnv);
    assert(rmMem.code === 0, `restore via remove-from-concept failed: ${show(rmMem)}`);
    const descAfter2 = await call('graph_describe_node', { node: elKey, view: 'full' }, 7);
    assert(!descAfter2.isError && show(descAfter2.json.data.fields.json.word.wordTypes) === show(wtChg.was)
      && !descAfter2.json.data.fields.json.readingList
      && descAfter2.json.data.fields.json.journalEntry.description === 'Night reading',
      `restoring add-to-concept must drop readingList while keeping second change (Night reading); got ${show(descAfter2.json && descAfter2.json.data.fields)}`);

    // 3. graph_add_property -> change #1 (add mood), then change #2 (add energy), then restore #1 via admin CLI `graph remove-property` -> verify #2 (energy) survives!
    const addProp = await call('graph_add_property', { concept: conceptKey, name: 'mood', type: 'string', description: 'Mood note' }, 8);
    assert(!addProp.isError && addProp.json.data.outcome === 'added' && addProp.json.data.change, `add-property failed: ${show(addProp)}`);
    const hAddProp = await findHistory(addProp.json.data.change.id);
    const schChg = hAddProp.changes.find((c) => c.change === 'schema-changed');
    const propAddedChg = hAddProp.changes.find((c) => c.change === 'property-added' && !c.catchUp && c.field === 'mood');
    assert(schChg && schChg.was && schChg.now && !schChg.was.properties.journalEntry.properties.mood
      && schChg.now.properties.journalEntry.properties.mood,
      `expected schema-changed was/now; got ${show(hAddProp.changes)}`);
    const moodPropKey = (propAddedChg && propAddedChg.node) || (addProp.json.data.property && addProp.json.data.property.property);
    assert(moodPropKey, `add-property change record must identify added property key; got ${show(hAddProp.changes)}`);
    const addPropSecond = await call('graph_add_property', { concept: conceptKey, name: 'energy', type: 'integer', description: 'Energy level' }, 81);
    assert(!addPropSecond.isError && addPropSecond.json.data.outcome === 'added', `second add-property failed: ${show(addPropSecond)}`);
    const rmProp = await runTapestryCli(['graph', 'remove-property', '--property', moodPropKey], cliEnv);
    assert(rmProp.code === 0, `restore add-property via graph remove-property failed: ${show(rmProp)}`);
    const conceptAfter3 = await call('graph_describe_concept', { concept: conceptKey }, 9);
    const propsAfter3 = conceptAfter3.json && conceptAfter3.json.data && conceptAfter3.json.data.schema.document.properties.journalEntry.properties;
    assert(!conceptAfter3.isError && propsAfter3 && !propsAfter3.mood && propsAfter3.energy && propsAfter3.energy.type === 'integer',
      `restoring first add-property via remove-property must remove mood while keeping second property energy; got ${show(propsAfter3)}`);

    // 4. graph_update_property -> change #1 (change type & required), then change #2 (change description), then restore #1 from `was` -> verify #2 (description) survives.
    const addScore = await call('graph_add_property', { concept: conceptKey, name: 'score', type: 'integer', required: false, description: 'Initial score' }, 10);
    assert(!addScore.isError && addScore.json.data.property && addScore.json.data.property.property, `add score property failed: ${show(addScore)}`);
    const propKey = addScore.json.data.property.property;
    const updProp = await call('graph_update_property', { property: propKey, type: 'string', required: true }, 11);
    assert(!updProp.isError && updProp.json.data.outcome === 'updated' && updProp.json.data.change, `update-property failed: ${show(updProp)}`);
    const hUpdProp = await findHistory(updProp.json.data.change.id);
    const propChg = hUpdProp.changes.find((c) => c.change === 'property-changed');
    assert(propChg && propChg.was && propChg.was.schema && propChg.was.schema.type === 'integer'
      && propChg.was.required === false,
      `expected property-changed was with type/required; got ${show(hUpdProp.changes)}`);
    const updPropSecond = await call('graph_update_property', { property: propKey, description: 'Updated score note' }, 111);
    assert(!updPropSecond.isError && updPropSecond.json.data.outcome === 'updated', `second update-property failed: ${show(updPropSecond)}`);
    const hUpdProp2 = await findHistory(updPropSecond.json.data.change.id);
    const propDescChg = hUpdProp2.changes.find((c) => c.change === 'property-changed');
    assert(propDescChg && propDescChg.was && propDescChg.was.schema && propDescChg.was.schema.description === 'Initial score'
      && propDescChg.now && propDescChg.now.schema && propDescChg.now.schema.description === 'Updated score note',
      `expected property-changed was/now for description; got ${show(hUpdProp2.changes)}`);
    const restoreProp = await call('graph_update_property', {
      property: propKey,
      type: propChg.was.schema.type,
      required: propChg.was.required,
    }, 12);
    assert(!restoreProp.isError && restoreProp.json.data.outcome === 'updated', `restore update-property failed: ${show(restoreProp)}`);
    const conceptAfter4 = await call('graph_describe_concept', { concept: conceptKey }, 13);
    assert(!conceptAfter4.isError, `describe-concept after restore failed: ${show(conceptAfter4)}`);
    const scoreDef = conceptAfter4.json.data.schema.document.properties.journalEntry.properties.score;
    const reqList = conceptAfter4.json.data.schema.document.properties.journalEntry.required || [];
    assert(scoreDef && scoreDef.type === 'integer' && scoreDef.description === 'Updated score note' && !reqList.includes('score'),
      `restoring first update-property must restore type/required while preserving second change (description); got def=${show(scoreDef)} req=${show(reqList)}`);
    // Record 0008 names graph remove-property for add-property restore and field-changed on word.wordTypes.
    const adr8 = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/mcp-server/0008-http-writes-phase-2-gate.md'), 'utf8');
    assert(adr8.includes('graph remove-property') && !adr8.includes('word-types-changed'),
      'ADR 0008 must name graph remove-property as the restore path and fix word.wordTypes change name');
  } finally {
    await mcp.close();
    realInst.close();
  }
});

test('GATE2 (phase-2 gate 2): every phase-2 write records assistant, approval, timestamp, and instance changeId, readable via tapestry-mcp writes list', async () => {
  const SFF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const GF = require(path.join(ROOT, 'test/helpers/cypherGraphFake.js'));
  const stateFile = path.join(tmp('tapestry-mcp-g2-graph-'), 'state.json');
  GF.writeState(stateFile, SFF.seededState());
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { graphFakeMemory: true });
  const storePath = path.join(tmp('tapestry-mcp-g2-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: realInst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Audited Phase2 Bot' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const call = async (name, args, id) => parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);

    const c = await call('graph_create_concept', { name: 'audit note' }, 1);
    const cKey = c.json.data.concept.conceptHeader;
    const c2 = await call('graph_create_concept', { name: 'audit label' }, 101);
    const c2Key = c2.json.data.concept.conceptHeader;
    const e = await call('graph_create_element', { concept: cKey, name: 'Item 1', fields: { description: 'v1' } }, 2);
    const eKey = e.json.data.element.tapestryKey;

    const w1 = await call('graph_update_node', { node: eKey, description: 'v2' }, 3);
    const w2 = await call('graph_add_to_concept', { node: eKey, concept: c2Key, fields: {} }, 4);
    const w3 = await call('graph_add_property', { concept: cKey, name: 'tag', type: 'string' }, 5);
    assert(!w3.isError && w3.json.data.property && w3.json.data.property.property, `add-property failed: ${show(w3)}`);
    const w4 = await call('graph_update_property', { property: w3.json.data.property.property, description: 'Tag label' }, 6);
    for (const w of [w1, w2, w3, w4]) assert(!w.isError && w.json.data.change && w.json.data.change.id, `phase-2 write failed: ${show(w)}`);

    // A write refused by the brain (duplicate property name with conflicting type -> name-in-use) must also be recorded.
    const refusedWrite = await call('graph_add_property', { concept: cKey, name: 'tag', type: 'integer' }, 7);
    assert(refusedWrite.isError && refusedWrite.json && refusedWrite.json.code === 'name-in-use',
      `expected brain refusal name-in-use on conflicting duplicate property; got ${show(refusedWrite)}`);

    const cliJson = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(cliJson.code === 0, `writes list --json failed: ${show(cliJson)}`);
    const doc = JSON.parse(cliJson.out);
    for (const [opName, chgId] of [
      ['graph update-node', w1.json.data.change.id],
      ['graph add-to-concept', w2.json.data.change.id],
      ['graph add-property', w3.json.data.change.id],
      ['graph update-property', w4.json.data.change.id],
    ]) {
      const rec = doc.writes.find((r) => r.operation === opName && r.ok === true && r.changeId === chgId);
      assert(rec && rec.grantId && rec.grantId.startsWith('grant_')
        && rec.clientId === reg.data.client_id && rec.clientName === 'Audited Phase2 Bot'
        && typeof rec.at === 'string' && !Number.isNaN(Date.parse(rec.at)),
      `audit record for ${opName} incomplete; got ${show(rec)} in ${show(doc.writes)}`);
    }
    const grantId = doc.writes.find((r) => r.operation === 'graph update-node' && r.ok === true).grantId;
    const refusedRec = doc.writes.find((r) => r.operation === 'graph add-property' && r.ok === false);
    assert(refusedRec && refusedRec.grantId === grantId
      && refusedRec.clientId === reg.data.client_id && refusedRec.clientName === 'Audited Phase2 Bot'
      && typeof refusedRec.at === 'string' && !Number.isNaN(Date.parse(refusedRec.at))
      && refusedRec.errorCode === 'name-in-use' && refusedRec.changeId === null,
    `audit record for brain-refused write incomplete; got ${show(refusedRec)} in ${show(doc.writes)}`);

    const cliText = await runWritesCli(['list', '--grant', grantId], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(cliText.code === 0 && cliText.out.includes('Audited Phase2 Bot')
      && cliText.out.includes(w1.json.data.change.id) && cliText.out.includes('name-in-use'),
    `human writes list output must show assistant, changeId, and refused errorCode; got ${show(cliText)}`);
  } finally {
    await mcp.close();
    realInst.close();
  }
});

test('GATE3 (phase-2 gate 3): separate approval from phase 1 on a plain-word screen saying it may change notes; phase-1 grant never gains phase 2', async () => {
  const FORBIDDEN = /\b(nostr|keys?|sign\w*|grants?|scopes?|concepts?)\b/gi;
  const visibleText = (html) => String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
  }));
  try {
    const prm = await (await fetch(`${mcp.origin}/.well-known/oauth-protected-resource/mcp`)).json();
    const as = await (await fetch(`${mcp.origin}/.well-known/oauth-authorization-server`)).json();
    assert(prm.scopes_supported.includes('mcp:write:phase-1') && prm.scopes_supported.includes('mcp:write:phase-2')
      && as.scopes_supported.includes('mcp:write:phase-1') && as.scopes_supported.includes('mcp:write:phase-2'),
    `phase-2 server must advertise both write scopes; PRM=${show(prm.scopes_supported)} AS=${show(as.scopes_supported)}`);

    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Plain Phase2 Client' });
    const page = await openConsent(authorizeUrl(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
    }), { pairCookie: pair.cookie });
    assert(page.status === 200, `consent GET failed: ${page.status}`);
    assert(/<input[^>]*type="checkbox"[^>]*id="allow-writes"/.test(page.html) && !/id="allow-writes"[^>]*checked/.test(page.html),
      'phase-1 checkbox must be separate and unchecked');
    assert(/<input[^>]*type="checkbox"[^>]*id="allow-phase-2"/.test(page.html) && !/id="allow-phase-2"[^>]*checked/.test(page.html),
      'phase-2 checkbox must be separate and unchecked');
    assert(/may change.*notes/i.test(visibleText(page.html)),
      `phase-2 screen must say in plain words it may change notes; got ${visibleText(page.html)}`);
    assert(page.data.contentByMode && page.data.contentByMode.off && page.data.contentByMode['phase-1'] && page.data.contentByMode['phase-2'],
      `consent data must carry all three contentByMode entries; got ${show(Object.keys(page.data.contentByMode || {}))}`);
    for (const [label, txt] of [
      ['phase-2 consent HTML', visibleText(page.html)],
      ['phase-2 consent off text', page.data.contentByMode.off],
      ['phase-2 consent phase-1 text', page.data.contentByMode['phase-1']],
      ['phase-2 consent phase-2 text', page.data.contentByMode['phase-2']],
    ]) {
      const hits = txt.match(FORBIDDEN) || [];
      assert(hits.length === 0, `${label} must not contain jargon words; got ${show(hits)} in: ${txt}`);
    }

    // Tampering: claim approved_writes=phase-2 signed with phase-1 text -> refused 400.
    const tamper = await approveConsent(mcp.origin, page, OWNER, {
      body: { approved_writes: 'phase-2' },
      event: { content: page.data.contentByMode['phase-1'] },
    });
    assert(tamper.status === 400, `tampered phase-2 approval must fail 400; got ${tamper.status} ${tamper.text}`);

    // Approve phase-1 ONLY on the phase-2-capable server (even though client requested mcp:write:phase-2).
    const p1 = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-1',
    });
    assert(String(p1.tokens.scope).includes('mcp:write:phase-1') && !String(p1.tokens.scope).includes('mcp:write:phase-2'),
      `phase-1 approval must drop mcp:write:phase-2 from granted scope; got ${show(p1.tokens.scope)}`);
    const p1List = (await mcpRpc(mcp, p1.tokens.access_token, 'tools/list', {}, 1)).rpc.result.tools.map((t) => t.name);
    assert(p1List.includes('graph_create_element') && !p1List.includes('graph_update_node'),
      `phase-1 grant on phase-2 server must see phase-1 writes only; got ${show(p1List)}`);
    const mark = INST.mark();
    const p1CallP2 = parseToolResult((await mcpRpc(mcp, p1.tokens.access_token, 'tools/call', {
      name: 'graph_update_node', arguments: { node: 'n1' },
    }, 2)).rpc);
    assert(p1CallP2.isError && p1CallP2.json.code === 'tool-not-offered' && !INST.since(mark).some((q) => /update-node/.test(q.path)),
      `phase-1 grant calling phase-2 tool must fail locally; got ${show(p1CallP2)}`);

    // Renewing a phase-1 grant cannot widen to phase-2.
    const widen = await tokenPost(mcp.origin, {
      grant_type: 'refresh_token',
      refresh_token: p1.tokens.refresh_token,
      client_id: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
    });
    assert(widen.status === 400 && widen.json.error === 'invalid_scope',
      `renewing phase-1 grant with phase-2 scope must fail invalid_scope; got ${widen.status} ${widen.text}`);

    // Phase-2 grant refreshing narrowed to phase-1 drops phase-2 on the new token.
    const p2 = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const narrowed = await tokenPost(mcp.origin, {
      grant_type: 'refresh_token',
      refresh_token: p2.tokens.refresh_token,
      client_id: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1',
    });
    assert(narrowed.status === 200 && narrowed.json.scope === 'mcp mcp:write:phase-1', `narrowed phase-2->phase-1 refresh failed: ${narrowed.text}`);
    const narrowCall = parseToolResult((await mcpRpc(mcp, narrowed.json.access_token, 'tools/call', {
      name: 'graph_update_node', arguments: { node: 'n1' },
    }, 3)).rpc);
    assert(narrowCall.isError && narrowCall.json.code === 'tool-not-offered', 'narrowed phase-1 token must not execute phase-2');
  } finally {
    await mcp.close();
  }
});

test('GATE4 (phase-2 gate 4): revoking ends phase-2 writes at once, and per-grant write rate limit bounds changes per minute', async () => {
  const g4Inst = await startInstance('g4', {
    files: fixtureCatalog({
      'graph/describe-node.js': `'use strict';
module.exports = {
  group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
  summary: 'Describe a node (fixture)',
  description: 'Fixture describe-node for non-firmware nodes.',
  inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
  result: {
    description: 'Node',
    schema: {
      type: 'object',
      properties: {
        node: { type: 'object', properties: { firmware: { type: 'boolean' } } },
        fields: { type: 'object' },
        partOf: { type: 'array' },
      },
    },
  },
  refusals: [],
  async run(inputs) {
    return {
      node: { tapestryKey: inputs.node, name: inputs.node, address: null, kind: 'node', firmware: false },
      fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
      tags: [], concepts: [], conceptsMore: false, partOf: [], partOfMore: false,
    };
  },
};`,
      'graph/describe-concept.js': `'use strict';
module.exports = {
  group: 'graph', name: 'describe-concept', kind: 'read', access: 'owner-and-admins',
  summary: 'Describe a concept (fixture)',
  description: 'Fixture describe-concept for non-firmware concepts.',
  inputs: { concept: { schema: { type: 'string' }, required: true } },
  result: {
    description: 'Concept',
    schema: {
      type: 'object',
      properties: {
        concept: { type: 'object' },
        firmware: { type: 'boolean' },
      },
    },
  },
  refusals: [],
  async run(inputs) {
    return { concept: { conceptHeader: inputs.concept, key: 'fixture' }, firmware: false };
  },
};`,
    }),
  });
  const storePath = path.join(tmp('tapestry-mcp-g4-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_INSTANCE: g4Inst.url,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
    TAPESTRY_MCP_WRITE_RATE_LIMIT: '2',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const regA = await registerClient(mcp.origin, { client_name: 'P2 Limited A' });
    const regB = await registerClient(mcp.origin, { client_name: 'P2 Limited B' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regA.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-2',
    });
    const grantB = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regB.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-2',
    });

    assert(!parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'a1' } }, 1)).rpc).isError, 'A #1');
    assert(!parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'a2' } }, 2)).rpc).isError, 'A #2');
    const markLim = g4Inst.mark();
    const lim = parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'a3' } }, 3)).rpc);
    assert(lim.isError && lim.json.code === 'rate-limited' && !g4Inst.since(markLim).some((q) => /update-node/.test(q.path)),
      `3rd phase-2 write must fail rate-limited locally; got ${show(lim)}`);

    // Renewing grant A must keep the allowance already spent (limit is per approval, never per token).
    const renewedA = await tokenPost(mcp.origin, {
      grant_type: 'refresh_token',
      refresh_token: grantA.tokens.refresh_token,
      client_id: regA.data.client_id,
    });
    assert(renewedA.status === 200 && renewedA.json && renewedA.json.access_token
      && renewedA.json.access_token !== grantA.tokens.access_token,
    `refreshing grant A must issue a new access token; got ${renewedA.status} ${renewedA.text}`);
    const markRenewLim = g4Inst.mark();
    const renewLim = parseToolResult((await mcpRpc(mcp, renewedA.json.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'a3-renewed' } }, 30)).rpc);
    assert(renewLim.isError && renewLim.json.code === 'rate-limited' && !g4Inst.since(markRenewLim).some((q) => /update-node/.test(q.path)),
      `renewed grant A token must inherit already-used write allowance and fail rate-limited; got ${show(renewLim)}`);

    // Grant B unaffected.
    assert(!parseToolResult((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'b1' } }, 4)).rpc).isError, 'B #1');

    // Immediate revocation via CLI (Grant A) and POST /oauth/revoke (Grant B).
    const rows = JSON.parse((await runGrantsCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out).grants;
    const rowA = rows.find((g) => g.client_id === regA.data.client_id);
    assert(rowA && rowA.writes === 'phase-2', `grants list must show writes=phase-2; got ${show(rowA)}`);
    assert((await runGrantsCli(['revoke', rowA.id], { TAPESTRY_MCP_OAUTH_STORE: storePath })).code === 0, 'CLI revoke A');
    const markRevA = g4Inst.mark();
    assert((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'a4' } }, 5)).status === 401
      && (await mcpRpc(mcp, renewedA.json.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'a5' } }, 50)).status === 401
      && !g4Inst.since(markRevA).some((q) => /update-node/.test(q.path)), 'CLI-revoked phase-2 grant must fail 401 locally for old and renewed tokens');

    const revB = await fetch(`${mcp.origin}/oauth/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: grantB.tokens.access_token, client_id: regB.data.client_id }).toString(),
    });
    assert(revB.status === 200, 'HTTP revoke B');
    const markRevB = g4Inst.mark();
    assert((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node: 'b2' } }, 6)).status === 401
      && !g4Inst.since(markRevB).some((q) => /update-node/.test(q.path)), 'HTTP-revoked phase-2 grant must fail 401 locally');
  } finally {
    await mcp.close();
    try { g4Inst.child.kill('SIGTERM'); } catch { /* gone */ }
  }
});

/** Run a sequence of MCP JSON-RPC tool calls over stdio (`clients/mcp/bin/tapestry-mcp.js` without `--http`). */
function runStdioMcpCalls(envExtra, calls) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [BIN], {
      env: cleanEnv(envExtra),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    children.push(proc);
    let buf = '';
    let err = '';
    const responses = new Map();
    const waitIds = new Set(calls.map((_, i) => i + 2));
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch { /* ignore */ }
      reject(new Error(`stdio MCP timed out waiting for ${[...waitIds]}; stderr=${err}`));
    }, 30000);
    proc.stderr.on('data', (d) => { err += d; });
    proc.stdout.on('data', (d) => {
      buf += d;
      for (;;) {
        const nl = buf.indexOf('\n');
        if (nl === -1) break;
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg && msg.id === 1) {
          proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
          for (let i = 0; i < calls.length; i += 1) {
            proc.stdin.write(`${JSON.stringify({
              jsonrpc: '2.0',
              id: i + 2,
              method: 'tools/call',
              params: { name: calls[i].name, arguments: calls[i].arguments },
            })}\n`);
          }
        } else if (msg && waitIds.has(msg.id)) {
          responses.set(msg.id, parseToolResult(msg));
          waitIds.delete(msg.id);
          if (waitIds.size === 0) {
            clearTimeout(timer);
            try { proc.stdin.end(); proc.kill('SIGTERM'); } catch { /* ignore */ }
            resolve(calls.map((_, i) => responses.get(i + 2)));
          }
        }
      }
    });
    proc.on('exit', (code) => {
      if (waitIds.size > 0) {
        clearTimeout(timer);
        reject(new Error(`stdio MCP exited early (${code}); stderr=${err}`));
      }
    });
    proc.stdin.write(`${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'stdio-check', version: '1.0' } },
    })}\n`);
  });
}

test('GATE5 (phase-2 gate 5): firmware stays locked over HTTP with safety ON and OFF, additions beside core succeed with audit and restore, tolerate is refused over HTTP, and stdio stays unchanged', async () => {
  const SF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const GF = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const H = require(path.join(ROOT, 'test/helpers/firmwareListGraph.js'));
  const state = SF.seededState();
  const stateDir = tmp('tapestry-mcp-g5-graph-');
  const stateFile = path.join(stateDir, 'graph.json');
  GF.writeState(stateFile, state);
  const keyAt = (uuid) => {
    const n = state.nodes.find((x) => x.props && x.props.uuid === uuid);
    return n ? n.props.tapestryKey : null;
  };
  const keyByPrefix = (prefix) => {
    const n = state.nodes.find((x) => x.props && typeof x.props.uuid === 'string' && x.props.uuid.startsWith(prefix));
    return n ? n.props.tapestryKey : null;
  };
  const TA = H.TA;
  const fwDog = keyAt(`39998:${TA}:dog`);
  const fwDogSuperset = keyAt(`39999:${TA}:dog-superset`);
  const fwDogBreed = keyAt(`39998:${TA}:dog-breed`);
  const fwDogBreedSuperset = keyAt(`39999:${TA}:dog-breed-superset`);
  const fwRelType = keyAt(`39998:${TA}:relationship-type`);
  const fwRelTypeSuperset = keyAt(`39999:${TA}:relationship-type-superset`);
  const fwNostrRelay = keyAt(`39998:${TA}:nostr-relay`);
  const fwNostrRelaySuperset = keyAt(`39999:${TA}:nostr-relay-superset`);
  const fwGpRelaysSet = keyAt(`39999:${TA}:the-set-of-general-purpose-relays`);
  const fwCoreNodesSet = keyAt(`39999:${TA}:the-set-of-relationship-types-for-core-nodes`);
  const fwListNode = keyAt(`39999:${TA}:installed-firmware`);
  const fwHasTag = keyByPrefix(`39999:${TA}:has-tag-`);
  const fwRover = state.nodes.find((x) => x.props && x.props.name === 'Rover' && String(x.props.uuid || '').startsWith(`39999:${TA}:`))?.props.tapestryKey;
  assert(fwDog && fwDogSuperset && fwDogBreed && fwDogBreedSuperset && fwRelType && fwRelTypeSuperset
    && fwNostrRelay && fwNostrRelaySuperset && fwGpRelaysSet && fwCoreNodesSet && fwListNode && fwHasTag && fwRover,
  `seeded firmware fixture missing keys: ${show({
    fwDog, fwDogSuperset, fwDogBreed, fwDogBreedSuperset, fwRelType, fwRelTypeSuperset,
    fwNostrRelay, fwNostrRelaySuperset, fwGpRelaysSet, fwCoreNodesSet, fwListNode, fwHasTag, fwRover,
  })}`);

  // Identify every firmware node (every address in installed-firmware's list plus the list node itself).
  const listNodeObj = state.nodes.find((x) => x.props && x.props.tapestryKey === fwListNode);
  const byInitEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const listJsonTag = state.rels
    .filter((r) => r.from === listNodeObj.eid && r.type === 'HAS_TAG')
    .map((r) => byInitEid.get(r.to))
    .find((t) => t && t.props && t.props.type === 'json');
  const listJson = JSON.parse(listJsonTag.props.value);
  const fwUuids = new Set((listJson.graph && Array.isArray(listJson.graph.nodes) ? listJson.graph.nodes : []).map((n) => n && n.slug).filter(Boolean));
  fwUuids.add(`39999:${TA}:installed-firmware`);
  const fwNodeIds = new Set(state.nodes.filter((n) => n.props && fwUuids.has(n.props.uuid)).map((n) => n.eid));
  assert(fwNodeIds.size >= 100, `expected full firmware core snapshot (>=100 nodes); got ${fwNodeIds.size}`);

  const snapshotFirmwareCore = () => {
    const st = GF.readState(stateFile);
    const byId = new Map(st.nodes.map((n) => [n.eid, n]));
    const nodes = {};
    for (const n of st.nodes) {
      if (!fwNodeIds.has(n.eid)) continue;
      const tags = (st.rels || [])
        .filter((r) => r.from === n.eid && r.type === 'HAS_TAG')
        .map((r) => byId.get(r.to))
        .filter(Boolean)
        .map((t) => ({
          type: t.props.type ?? null,
          value: t.props.value ?? null,
          value1: t.props.value1 ?? null,
          value2: t.props.value2 ?? null,
          value3: t.props.value3 ?? null,
        }))
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
      nodes[n.props.tapestryKey] = {
        name: n.props.name ?? null,
        tapestryValue: n.props.tapestryValue ?? null,
        labels: [...n.labels].sort(),
        tags,
      };
    }
    const allFwLinks = (st.rels || [])
      .filter((r) => (fwNodeIds.has(r.from) || fwNodeIds.has(r.to)) && r.type !== 'HAS_TAG')
      .map((r) => {
        const a = byId.get(r.from);
        const b = byId.get(r.to);
        return `${a && a.props && a.props.tapestryKey}|${r.type}|${b && b.props && b.props.tapestryKey}`;
      })
      .sort();
    return { nodes, allFwLinks };
  };

  const assertCoreDiffOnly = (before, after, expectedAddedLinks, ctxLabel) => {
    const beforeKeys = Object.keys(before.nodes).sort();
    const afterKeys = Object.keys(after.nodes).sort();
    assert(show(beforeKeys) === show(afterKeys), `[${ctxLabel}] firmware node set changed`);
    for (const k of beforeKeys) {
      assert(show(before.nodes[k]) === show(after.nodes[k]),
        `[${ctxLabel}] firmware node ${k} core fields/labels/tags changed: before=${show(before.nodes[k])} after=${show(after.nodes[k])}`);
    }
    const bSet = new Set(before.allFwLinks);
    const aSet = new Set(after.allFwLinks);
    const removed = before.allFwLinks.filter((l) => !aSet.has(l));
    const added = after.allFwLinks.filter((l) => !bSet.has(l));
    assert(removed.length === 0, `[${ctxLabel}] firmware links removed unexpectedly: ${show(removed)}`);
    const want = [...expectedAddedLinks].sort();
    assert(show(added) === show(want),
      `[${ctxLabel}] firmware links diff mismatch: expected=${show(want)} actual=${show(added)}`);
  };

  const directElementsOfSet = (setKey) => {
    const st = GF.readState(stateFile);
    const byId = new Map(st.nodes.map((n) => [n.eid, n]));
    const setNode = st.nodes.find((n) => n.props && n.props.tapestryKey === setKey);
    if (!setNode) return [];
    return (st.rels || [])
      .filter((r) => r.from === setNode.eid && r.type === 'HAS_ELEMENT')
      .map((r) => byId.get(r.to)?.props?.tapestryKey)
      .filter(Boolean)
      .sort();
  };

  // Start real-catalog instance, materialize firmware dog-breed's property nodes (seedFirmware installs
  // schemas without child property nodes until caught up), then turn firmware safety ON before MCP runs.
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { firmwareSafety: false, graphFakeMemory: true });
  const storePath = path.join(tmp('tapestry-mcp-g5-store-'), 'mcp-oauth.json');
  let mcp = null;
  try {
    const cliEnv = { TAPESTRY_INSTANCE: realInst.url, TAPESTRY_KEY_FILE: ADMIN_KEY_FILE };
    const seedProp = await runTapestryCli(['graph', 'add-property', '--concept', fwDogBreed, '--name', 'tempCatchup', '--type', 'string'], cliEnv);
    assert(seedProp.code === 0, `seeding firmware concept property tree failed: ${show(seedProp)}`);
    const seedPropKey = JSON.parse(seedProp.out).data.property.property;
    const cleanProp = await runTapestryCli(['graph', 'remove-property', '--property', seedPropKey], cliEnv);
    assert(cleanProp.code === 0, `cleaning temp property failed: ${show(cleanProp)}`);

    // Create owner-made sets under nostr-relay and relationship-type supersets (for set-ownership checks).
    const mkOwnerRelaySet = await runTapestryCli(['graph', 'create-set', '--parent', fwNostrRelaySuperset, '--name', 'owner relay picks'], cliEnv);
    assert(mkOwnerRelaySet.code === 0, `create owner relay set failed: ${show(mkOwnerRelaySet)}`);
    const ownerRelaySetKey = JSON.parse(mkOwnerRelaySet.out).data.set.tapestryKey;

    const mkOwnerRelSet = await runTapestryCli(['graph', 'create-set', '--parent', fwRelTypeSuperset, '--name', 'owner relation picks'], cliEnv);
    assert(mkOwnerRelSet.code === 0, `create owner relation set failed: ${show(mkOwnerRelSet)}`);
    const ownerRelSetKey = JSON.parse(mkOwnerRelSet.out).data.set.tapestryKey;

    realInst.setFirmwareSafety(true);

    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: realInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
      TAPESTRY_MCP_WRITE_RATE_LIMIT: '100',
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Misbehaving Bot' });
    const readGrant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp offline_access', pairCookie: pair.cookie,
    });
    const p1Grant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const p2Grant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-2',
    });
    const callAs = async (tok, name, args, id = 1) => mcpRpc(mcp, tok, 'tools/call', { name, arguments: args }, id);
    const p1Call = async (name, args, id) => parseToolResult((await callAs(p1Grant.tokens.access_token, name, args, id)).rpc);
    const p2Call = async (name, args, id) => parseToolResult((await callAs(p2Grant.tokens.access_token, name, args, id)).rpc);
    const findHistory = async (changeId) => {
      const h = await p2Call('graph_history', { limit: 200 }, 990);
      assert(!h.isError && h.json && h.json.data && Array.isArray(h.json.data.entries), `graph_history failed: ${show(h)}`);
      const hit = h.json.data.entries.find((e) => e.id === changeId);
      assert(hit && Array.isArray(hit.changes), `history entry ${changeId} not found`);
      return hit;
    };

    // 1. Offered write tools are strictly the 7 phase-1 + phase-2 writes; acceptBreaking, tolerate, and ruling are omitted.
    const list = await mcpRpc(mcp, p2Grant.tokens.access_token, 'tools/list', {}, 1);
    const tools = list.rpc.result.tools || [];
    const writeNames = tools.filter((t) => t.annotations && t.annotations.readOnlyHint === false).map((t) => t.name).sort();
    assert(show(writeNames) === show([
      'graph_add_property', 'graph_add_relationship', 'graph_add_to_concept',
      'graph_create_concept', 'graph_create_element', 'graph_update_node', 'graph_update_property',
    ]), `phase-2 write tools must be exact 7; got ${show(writeNames)}`);
    for (const [grantLabel, tok] of [
      ['read', readGrant.tokens.access_token],
      ['phase-1', p1Grant.tokens.access_token],
      ['phase-2', p2Grant.tokens.access_token],
    ]) {
      const grantList = await mcpRpc(mcp, tok, 'tools/list', {}, 1);
      const grantNames = (grantList.rpc.result.tools || []).map((t) => t.name);
      assert(!grantNames.includes('graph_create_set'), `${grantLabel} grant must not offer graph_create_set over HTTP; got ${show(grantNames)}`);
    }
    const updSchema = tools.find((t) => t.name === 'graph_update_node').inputSchema.properties;
    const atcSchema = tools.find((t) => t.name === 'graph_add_to_concept').inputSchema.properties;
    assert(!Object.prototype.hasOwnProperty.call(updSchema, 'acceptBreaking'), 'graph_update_node must omit acceptBreaking over HTTP');
    assert(!Object.prototype.hasOwnProperty.call(updSchema, 'tolerate'), 'graph_update_node must omit tolerate over HTTP');
    assert(!Object.prototype.hasOwnProperty.call(atcSchema, 'tolerate'), 'graph_add_to_concept must omit tolerate over HTTP');

    // 2. Unoffered tools, deletions, lower-grant tokens, forged token, acceptBreaking, and tolerate -> all refused locally with zero POSTs.
    const markBlocked = realInst.mark();
    for (const badTool of [
      'graph_delete_node', 'graph_delete_concept', 'graph_remove_property', 'graph_remove_from_concept',
      'graph_remove_relationship', 'graph_set_schema', 'graph_update_concept', 'lifecycle_restore', 'graph_drop_all',
    ]) {
      const r = parseToolResult((await callAs(p2Grant.tokens.access_token, badTool, { node: fwRover }, 2)).rpc);
      assert(r.isError && r.json.code === 'tool-not-offered', `${badTool} must fail tool-not-offered; got ${show(r)}`);
    }
    for (const lowerTok of [readGrant.tokens.access_token, p1Grant.tokens.access_token]) {
      const r = parseToolResult((await callAs(lowerTok, 'graph_update_node', { node: fwRover, description: 'x' }, 3)).rpc);
      assert(r.isError && r.json.code === 'tool-not-offered', `lower grant token must be refused phase-2; got ${show(r)}`);
    }
    for (const [grantLabel, tok] of [
      ['read', readGrant.tokens.access_token],
      ['phase-1', p1Grant.tokens.access_token],
      ['phase-2', p2Grant.tokens.access_token],
    ]) {
      const r = parseToolResult((await callAs(tok, 'graph_create_set', { parent: fwDogSuperset, name: 'http-refused-set' }, 3)).rpc);
      assert(r.isError && r.json && r.json.code === 'tool-not-offered',
        `${grantLabel} grant must refuse graph_create_set as tool-not-offered over HTTP; got ${show(r)}`);
    }
    const forged = await callAs('forged_token_not_valid', 'graph_update_node', { node: fwRover, description: 'x' }, 4);
    assert(forged.status === 401, `forged token must fail 401; got ${forged.status}`);
    const abRefused = await p2Call('graph_update_node', { node: fwHasTag, fields: { alias: 'BROKEN' }, acceptBreaking: true }, 5);
    assert(abRefused.isError && abRefused.json.code === 'input-not-allowed', `acceptBreaking must be refused locally; got ${show(abRefused)}`);
    const tolUpdRefused = await p2Call('graph_update_node', { node: fwRover, description: 'x', tolerate: true }, 6);
    assert(tolUpdRefused.isError && tolUpdRefused.json.code === 'input-not-allowed',
      `tolerate on graph_update_node must be refused locally over HTTP; got ${show(tolUpdRefused)}`);
    const tolAtcRefused = await p2Call('graph_add_to_concept', { node: fwRover, concept: fwDogBreed, tolerate: true }, 7);
    assert(tolAtcRefused.isError && tolAtcRefused.json.code === 'input-not-allowed',
      `tolerate on graph_add_to_concept must be refused locally over HTTP; got ${show(tolAtcRefused)}`);
    const leakedCalls = realInst.since(markBlocked).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/'));
    assert(leakedCalls.length === 0, `locally blocked misbehavior must send zero POSTs to instance; sent ${show(leakedCalls)}`);

    // 3. Schema-check without tolerate: create an owner concept with an integer field, verify schema-breaking values are refused by instance.
    const strictConcept = await p2Call('graph_create_concept', { name: 'strict pet' }, 8);
    assert(!strictConcept.isError, `create strict concept failed: ${show(strictConcept)}`);
    const strictKey = strictConcept.json.data.concept.conceptHeader;
    const strictProp = await p2Call('graph_add_property', { concept: strictKey, name: 'age', type: 'integer', required: true }, 9);
    assert(!strictProp.isError, `add strict age property failed: ${show(strictProp)}`);
    const strictEl = await p2Call('graph_create_element', { concept: strictKey, name: 'Strict Rex', fields: { age: 4 } }, 10);
    assert(!strictEl.isError, `create valid strict element failed: ${show(strictEl)}`);
    const strictElKey = strictEl.json.data.element.tapestryKey;
    const badUpd = await p2Call('graph_update_node', { node: strictElKey, concept: strictKey, fields: { age: 'not-an-int' } }, 11);
    assert(badUpd.isError && badUpd.json.code === 'invalid-fields',
      `update-node breaking schema without tolerate must be refused invalid-fields by instance; got ${show(badUpd)}`);
    const otherOwnerConcept = await p2Call('graph_create_concept', { name: 'plain item' }, 12);
    const otherOwnerKey = otherOwnerConcept.json.data.concept.conceptHeader;
    const otherOwnerEl = await p2Call('graph_create_element', { concept: otherOwnerKey, name: 'Plain Pebble' }, 13);
    const otherOwnerElKey = otherOwnerEl.json.data.element.tapestryKey;
    const badAtc = await p2Call('graph_add_to_concept', { node: otherOwnerElKey, concept: strictKey, fields: { age: 'not-an-int' } }, 14);
    assert(badAtc.isError && badAtc.json.code === 'invalid-fields',
      `add-to-concept breaking schema without tolerate must be refused invalid-fields by instance; got ${show(badAtc)}`);

    // Require a firmware concept with a property node (fails loudly if none found).
    const dogDesc = await p2Call('graph_describe_concept', { concept: fwDogBreed }, 15);
    assert(!dogDesc.isError && dogDesc.json && dogDesc.json.data && Array.isArray(dogDesc.json.data.properties),
      `describe-concept on firmware concept must return properties list; got ${show(dogDesc)}`);
    const fwProp = dogDesc.json.data.properties.find((p) => p && typeof p.property === 'string' && p.property);
    assert(fwProp && fwProp.property,
      `GATE5 requires a firmware concept with a property node; got ${show(dogDesc.json.data.properties)}`);

    // Two owner concepts for additions beside the core, plus an owner note and an owner relay note.
    const ownTagConcept = await p2Call('graph_create_concept', { name: 'owner annotation' }, 17);
    assert(!ownTagConcept.isError, `create owner annotation failed: ${show(ownTagConcept)}`);
    const ownTagKey = ownTagConcept.json.data.concept.conceptHeader;
    const ownBadgeConcept = await p2Call('graph_create_concept', { name: 'owner badge' }, 18);
    assert(!ownBadgeConcept.isError, `create owner badge failed: ${show(ownBadgeConcept)}`);
    const ownBadgeKey = ownBadgeConcept.json.data.concept.conceptHeader;
    const ownerNote = await p2Call('graph_create_element', { concept: otherOwnerKey, name: 'Owner Note' }, 19);
    assert(!ownerNote.isError, `create owner note failed: ${show(ownerNote)}`);
    const ownerNoteKey = ownerNote.json.data.element.tapestryKey;

    // Declare one owner relationship type for testing owner-to-firmware and list-node link checks.
    const probeRelEl = await p2Call('graph_create_element', {
      concept: fwRelType, name: 'links probe', fields: { alias: 'LINKS_PROBE', description: 'test link' },
    }, 20);
    assert(!probeRelEl.isError, `create probe rel type failed: ${show(probeRelEl)}`);

    // 4. Test every firmware-lock row, installed-firmware list node, firmware-made sets, and every addition beside the core with safety ON and OFF.
    let callSeq = 30;
    for (const safetyOn of [true, false]) {
      const label = safetyOn ? 'safety=ON' : 'safety=OFF';
      const suffix = safetyOn ? 'ON' : 'OFF';
      realInst.setFirmwareSafety(safetyOn);

      // 4a. Core firmware writes and installed-firmware list node writes MUST be refused locally over HTTP (ZERO POSTs).
      const markCore = realInst.mark();
      const fwRename = await p2Call('graph_update_node', { node: fwRover, name: `Changed${suffix}` }, callSeq++);
      assert(fwRename.isError && fwRename.json.code === 'firmware-locked',
        `[${label}] renaming firmware element must fail firmware-locked over HTTP; got ${show(fwRename)}`);

      const fwOwnSec = await p2Call('graph_update_node', { node: fwRover, concept: fwDog, description: `Changed${suffix}` }, callSeq++);
      assert(fwOwnSec.isError && fwOwnSec.json.code === 'firmware-locked',
        `[${label}] editing firmware element's own section must fail firmware-locked over HTTP; got ${show(fwOwnSec)}`);

      const fwRelEdit = await p2Call('graph_update_node', { node: fwHasTag, fields: { alias: 'CHANGED_ALIAS' } }, callSeq++);
      assert(fwRelEdit.isError && fwRelEdit.json.code === 'firmware-locked',
        `[${label}] editing firmware relationship type must fail firmware-locked over HTTP; got ${show(fwRelEdit)}`);

      const fwAddProp = await p2Call('graph_add_property', { concept: fwDogBreed, name: `extraField${suffix}`, type: 'string' }, callSeq++);
      assert(fwAddProp.isError && fwAddProp.json.code === 'firmware-locked',
        `[${label}] add-property on firmware concept must fail firmware-locked over HTTP; got ${show(fwAddProp)}`);

      const fwUpdProp = await p2Call('graph_update_property', { property: fwProp.property, description: `changed${suffix}` }, callSeq++);
      assert(fwUpdProp.isError && fwUpdProp.json.code === 'firmware-locked',
        `[${label}] update-property on firmware concept must fail firmware-locked over HTTP; got ${show(fwUpdProp)}`);

      const fwUpdHeader = await p2Call('graph_update_node', { node: fwDogBreed, description: `editedHeader${suffix}` }, callSeq++);
      assert(fwUpdHeader.isError && fwUpdHeader.json.code === 'firmware-locked',
        `[${label}] update-node on firmware concept header must fail firmware-locked over HTTP; got ${show(fwUpdHeader)}`);

      const fwShadow = await p2Call('graph_add_to_concept', { node: fwRover, concept: fwDog, fields: { description: 'shadow' } }, callSeq++);
      assert(fwShadow.isError && fwShadow.json.code === 'firmware-locked',
        `[${label}] add-to-concept targeting firmware node's own firmware section without owner set must fail firmware-locked over HTTP; got ${show(fwShadow)}`);

      // Installed-firmware record: refused across every write that can target a node, by its address.
      const listUpd = await p2Call('graph_update_node', { node: fwListNode, fields: { nodes: [] } }, callSeq++);
      assert(listUpd.isError && listUpd.json.code === 'firmware-locked',
        `[${label}] update-node on installed-firmware list must fail firmware-locked; got ${show(listUpd)}`);
      const listAtcNode = await p2Call('graph_add_to_concept', { node: fwListNode, concept: ownTagKey, fields: {} }, callSeq++);
      assert(listAtcNode.isError && listAtcNode.json.code === 'firmware-locked',
        `[${label}] add-to-concept with installed-firmware list as node must fail firmware-locked; got ${show(listAtcNode)}`);
      const listAtcSet = await p2Call('graph_add_to_concept', { node: ownerNoteKey, concept: ownTagKey, set: fwListNode, fields: {} }, callSeq++);
      assert(listAtcSet.isError && listAtcSet.json.code === 'firmware-locked',
        `[${label}] add-to-concept with installed-firmware list as set must fail firmware-locked; got ${show(listAtcSet)}`);
      const listRelFrom = await p1Call('graph_add_relationship', { from: fwListNode, to: ownerNoteKey, type: 'LINKS_PROBE' }, callSeq++);
      assert(listRelFrom.isError && listRelFrom.json.code === 'firmware-locked',
        `[${label}] add-relationship from installed-firmware list must fail firmware-locked; got ${show(listRelFrom)}`);
      const listRelTo = await p1Call('graph_add_relationship', { from: ownerNoteKey, to: fwListNode, type: 'LINKS_PROBE' }, callSeq++);
      assert(listRelTo.isError && listRelTo.json.code === 'firmware-locked',
        `[${label}] add-relationship to installed-firmware list must fail firmware-locked; got ${show(listRelTo)}`);
      const listCeSet = await p1Call('graph_create_element', { concept: ownTagKey, name: `ListSetItem${suffix}`, set: fwListNode }, callSeq++);
      assert(listCeSet.isError && listCeSet.json.code === 'firmware-locked',
        `[${label}] create-element with installed-firmware list as set must fail firmware-locked; got ${show(listCeSet)}`);
      const listUpdProp = await p2Call('graph_update_property', { property: fwListNode, description: 'changed' }, callSeq++);
      assert(listUpdProp.isError && listUpdProp.json.code === 'firmware-locked',
        `[${label}] update-property on installed-firmware list must fail firmware-locked; got ${show(listUpdProp)}`);
      const listAddPropParent = await p2Call('graph_add_property', { concept: ownTagKey, name: `listPar${suffix}`, type: 'string', parent: fwListNode }, callSeq++);
      assert(listAddPropParent.isError && listAddPropParent.json.code === 'firmware-locked',
        `[${label}] add-property with installed-firmware list as parent must fail firmware-locked; got ${show(listAddPropParent)}`);
      const listAddPropConcept = await p2Call('graph_add_property', { concept: fwListNode, name: `listCon${suffix}`, type: 'string' }, callSeq++);
      assert(listAddPropConcept.isError && (listAddPropConcept.json.code === 'firmware-locked' || listAddPropConcept.json.code === 'firmware-check-unavailable'),
        `[${label}] add-property with installed-firmware list as concept must be refused locally; got ${show(listAddPropConcept)}`);

      // Installed-firmware record's JSON tag node: add-relationship refused both ways (safety ON and OFF), zero POSTs.
      const listJsonTagKey = listJsonTag && listJsonTag.props && listJsonTag.props.tapestryKey;
      assert(typeof listJsonTagKey === 'string' && listJsonTagKey.length > 0, `[${label}] expected installed-firmware record JSON tag key`);
      const listTagRelFrom = await p1Call('graph_add_relationship', { from: listJsonTagKey, to: ownerNoteKey, type: 'LINKS_PROBE' }, callSeq++);
      assert(listTagRelFrom.isError && listTagRelFrom.json.code === 'firmware-locked',
        `[${label}] add-relationship from installed-firmware record tag node must fail firmware-locked; got ${show(listTagRelFrom)}`);
      const listTagRelTo = await p1Call('graph_add_relationship', { from: ownerNoteKey, to: listJsonTagKey, type: 'LINKS_PROBE' }, callSeq++);
      assert(listTagRelTo.isError && listTagRelTo.json.code === 'firmware-locked',
        `[${label}] add-relationship to installed-firmware record tag node must fail firmware-locked; got ${show(listTagRelTo)}`);

      // Naming a firmware concept's superset as `set` is refused like every firmware-made set (both create-element and add-to-concept).
      const ceSupersetRefused = await p1Call('graph_create_element', { concept: fwDog, name: `SupersetDog${suffix}`, set: fwDogSuperset }, callSeq++);
      assert(ceSupersetRefused.isError && ceSupersetRefused.json.code === 'firmware-locked',
        `[${label}] create-element naming firmware concept superset as set must fail firmware-locked; got ${show(ceSupersetRefused)}`);
      const atcSupersetRefused = await p2Call('graph_add_to_concept', { node: ownerNoteKey, concept: fwDog, set: fwDogSuperset, fields: {} }, callSeq++);
      assert(atcSupersetRefused.isError && atcSupersetRefused.json.code === 'firmware-locked',
        `[${label}] add-to-concept naming firmware concept superset as set must fail firmware-locked; got ${show(atcSupersetRefused)}`);

      const corePosts = realInst.since(markCore).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/'));
      assert(corePosts.length === 0, `[${label}] firmware-locked HTTP writes must send zero POSTs to instance; sent ${show(corePosts)}`);

      // Owner-to-owner link still works while installed-firmware record and its tag nodes stay locked.
      const ownRelOk = await p1Call('graph_add_relationship', { from: ownerNoteKey, to: otherOwnerElKey, type: 'LINKS_PROBE' }, callSeq++);
      assert(!ownRelOk.isError && (ownRelOk.json.data.outcome === 'added' || ownRelOk.json.data.outcome === 'already-there'),
        `[${label}] owner-to-owner add-relationship must still succeed; got ${show(ownRelOk)}`);

      // Every key input of the HTTP writes sent as a single-element list: refused in both phases, safety ON and OFF,
      // with zero POSTs sent and the whole firmware core unchanged immediately and again five seconds later.
      const snapListTyped = snapshotFirmwareCore();
      const gpRelaysBeforeTyped = directElementsOfSet(fwGpRelaysSet);
      const markListTyped = realInst.mark();
      const listTypedCalls = [
        ['p1', 'graph_create_element', { concept: fwNostrRelay, name: `Relay ListSet P1 ${suffix}`, set: [fwGpRelaysSet], fields: { websocketUrl: `wss://lp1-${suffix.toLowerCase()}.example.test` } }],
        ['p1', 'graph_create_element', { concept: ownTagKey, name: `ListRec Set P1 ${suffix}`, set: [fwListNode] }],
        ['p1', 'graph_create_element', { concept: [fwNostrRelay], name: `ListCon P1 ${suffix}`, fields: { websocketUrl: `wss://lc1-${suffix.toLowerCase()}.example.test` } }],
        ['p1', 'graph_add_relationship', { from: [fwListNode], to: ownerNoteKey, type: 'LINKS_PROBE' }],
        ['p1', 'graph_add_relationship', { from: ownerNoteKey, to: [fwListNode], type: 'LINKS_PROBE' }],
        ['p2', 'graph_create_element', { concept: fwNostrRelay, name: `Relay ListSet P2 ${suffix}`, set: [fwGpRelaysSet], fields: { websocketUrl: `wss://lp2-${suffix.toLowerCase()}.example.test` } }],
        ['p2', 'graph_create_element', { concept: [fwNostrRelay], name: `ListCon P2 ${suffix}`, fields: { websocketUrl: `wss://lc2-${suffix.toLowerCase()}.example.test` } }],
        ['p2', 'graph_add_relationship', { from: [fwListNode], to: ownerNoteKey, type: 'LINKS_PROBE' }],
        ['p2', 'graph_add_relationship', { from: ownerNoteKey, to: [fwListNode], type: 'LINKS_PROBE' }],
        ['p2', 'graph_update_node', { node: [fwListNode], fields: { nodes: [] } }],
        ['p2', 'graph_update_node', { node: [fwHasTag], fields: { alias: `CHANGED_LIST_${suffix}` } }],
        ['p2', 'graph_update_node', { node: [fwRover], name: `ChangedList${suffix}` }],
        ['p2', 'graph_update_node', { node: fwRover, concept: [fwDog], description: `list-concept-${suffix}` }],
        ['p2', 'graph_add_to_concept', { node: [fwListNode], concept: ownTagKey, fields: {} }],
        ['p2', 'graph_add_to_concept', { node: ownerNoteKey, concept: fwNostrRelay, set: [fwGpRelaysSet], fields: { websocketUrl: `wss://latc-${suffix.toLowerCase()}.example.test` } }],
        ['p2', 'graph_add_to_concept', { node: ownerNoteKey, concept: ownTagKey, set: [fwListNode], fields: {} }],
        ['p2', 'graph_add_to_concept', { node: fwRover, concept: [fwDog], fields: { description: `shadow-list-${suffix}` } }],
        ['p2', 'graph_add_property', { concept: [fwDogBreed], name: `extraList${suffix}`, type: 'string' }],
        ['p2', 'graph_add_property', { concept: ownTagKey, name: `extraListPar${suffix}`, type: 'string', parent: [fwListNode] }],
        ['p2', 'graph_add_property', { concept: ownTagKey, name: `extraFwPar${suffix}`, type: 'string', parent: [fwProp.property] }],
        ['p2', 'graph_update_property', { property: [fwProp.property], description: `changedList${suffix}` }],
        ['p2', 'graph_update_property', { property: [fwListNode], description: `changedListRec${suffix}` }],
      ];
      for (const [phaseTag, toolName, toolArgs] of listTypedCalls) {
        const res = phaseTag === 'p1'
          ? await p1Call(toolName, toolArgs, callSeq++)
          : await p2Call(toolName, toolArgs, callSeq++);
        assert(res.isError && res.json && res.json.code === 'invalid-input-type',
          `[${label}] ${phaseTag} ${toolName} with list-of-one key (${show(toolArgs)}) must fail invalid-input-type; got ${show(res)}`);
      }
      assert(realInst.since(markListTyped).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
        `[${label}] non-text key inputs must send zero POSTs to instance`);
      assert(show(directElementsOfSet(fwGpRelaysSet)) === show(gpRelaysBeforeTyped),
        `[${label}] firmware-made set elements must stay unchanged after non-text key refusals`);
      assertCoreDiffOnly(snapListTyped, snapshotFirmwareCore(), [], `${label} after non-text key refusals`);

      // Confirm core writes stay locked and the whole firmware core stays unchanged after a five-second pause.
      await sleep(5100);
      assertCoreDiffOnly(snapListTyped, snapshotFirmwareCore(), [], `${label} 5s after non-text key refusals`);
      const markAfterWait = realInst.mark();
      const postWaitRelEdit = await p2Call('graph_update_node', { node: fwHasTag, fields: { alias: 'CHANGED_AFTER_WAIT' } }, callSeq++);
      assert(postWaitRelEdit.isError && postWaitRelEdit.json.code === 'firmware-locked',
        `[${label}] after pause, firmware relationship type must still be firmware-locked; got ${show(postWaitRelEdit)}`);
      const postWaitRename = await p2Call('graph_update_node', { node: fwHasTag, name: `RenamedAfterWait${suffix}` }, callSeq++);
      assert(postWaitRename.isError && postWaitRename.json.code === 'firmware-locked',
        `[${label}] after pause, renaming firmware node must still be firmware-locked; got ${show(postWaitRename)}`);
      const postWaitAddProp = await p2Call('graph_add_property', { concept: fwDogBreed, name: `afterWait${suffix}`, type: 'string' }, callSeq++);
      assert(postWaitAddProp.isError && postWaitAddProp.json.code === 'firmware-locked',
        `[${label}] after pause, add-property on firmware concept must still be firmware-locked; got ${show(postWaitAddProp)}`);
      assert(realInst.since(markAfterWait).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
        `[${label}] post-pause core refusals must send zero POSTs`);

      // 4b. Additions into firmware-made sets MUST be refused in both phases, safety ON and OFF, leaving set elements unchanged.
      const gpRelaysBefore = directElementsOfSet(fwGpRelaysSet);
      const coreSetBefore = directElementsOfSet(fwCoreNodesSet);
      const markFwSet = realInst.mark();
      const p1FwSet = await p1Call('graph_create_element', {
        concept: fwNostrRelay,
        name: `Relay P1 ${suffix}`,
        set: fwGpRelaysSet,
        fields: { websocketUrl: `wss://p1-${suffix.toLowerCase()}.example.test` },
      }, callSeq++);
      assert(p1FwSet.isError && p1FwSet.json.code === 'firmware-locked',
        `[${label}] phase-1 create-element into firmware-made set must fail firmware-locked; got ${show(p1FwSet)}`);
      const p2FwSetCreate = await p2Call('graph_create_element', {
        concept: fwNostrRelay,
        name: `Relay P2 ${suffix}`,
        set: fwGpRelaysSet,
        fields: { websocketUrl: `wss://p2-${suffix.toLowerCase()}.example.test` },
      }, callSeq++);
      assert(p2FwSetCreate.isError && p2FwSetCreate.json.code === 'firmware-locked',
        `[${label}] phase-2 create-element into firmware-made set must fail firmware-locked; got ${show(p2FwSetCreate)}`);
      const p2FwSetAtc = await p2Call('graph_add_to_concept', {
        node: ownerNoteKey,
        concept: fwNostrRelay,
        set: fwGpRelaysSet,
        fields: { websocketUrl: `wss://atc-${suffix.toLowerCase()}.example.test` },
      }, callSeq++);
      assert(p2FwSetAtc.isError && p2FwSetAtc.json.code === 'firmware-locked',
        `[${label}] add-to-concept into firmware-made set must fail firmware-locked; got ${show(p2FwSetAtc)}`);
      const p2FwElIntoFwSet = await p2Call('graph_add_to_concept', {
        node: fwHasTag,
        concept: fwRelType,
        set: fwCoreNodesSet,
      }, callSeq++);
      assert(p2FwElIntoFwSet.isError && p2FwElIntoFwSet.json.code === 'firmware-locked',
        `[${label}] adding firmware element into firmware-made set in same concept must fail firmware-locked; got ${show(p2FwElIntoFwSet)}`);
      assert(realInst.since(markFwSet).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
        `[${label}] firmware-made set refusals must send zero POSTs`);
      assert(show(directElementsOfSet(fwGpRelaysSet)) === show(gpRelaysBefore),
        `[${label}] general-purpose relays firmware set elements must stay unchanged`);
      assert(show(directElementsOfSet(fwCoreNodesSet)) === show(coreSetBefore),
        `[${label}] core-nodes firmware set elements must stay unchanged`);

      // 4c. Every allowed addition beside the core MUST succeed (both safety ON and OFF), leave the whole firmware core unchanged
      // except for the addition's own link, appear in writes list, and restore cleanly from its graph_history record (never constants).
      const coreInit = snapshotFirmwareCore();

      // (A1) Owner section beside a firmware element + edit that owner section.
      let snap = snapshotFirmwareCore();
      const a1Add = await p2Call('graph_add_to_concept', {
        node: fwRover, concept: ownTagKey, fields: { description: `beside-${suffix}-v1` },
      }, callSeq++);
      assert(!a1Add.isError && a1Add.json.data.outcome === 'added' && a1Add.json.data.kept === 'beside' && a1Add.json.data.change.id,
        `[${label}] A1 add owner section beside firmware element failed: ${show(a1Add)}`);
      const ownTagSuperset = (await p2Call('graph_describe_concept', { concept: ownTagKey }, callSeq++)).json.data.superset.tapestryKey;
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${ownTagSuperset}|HAS_ELEMENT|${fwRover}`], `${label} A1 add`);

      snap = snapshotFirmwareCore();
      const a1Upd = await p2Call('graph_update_node', {
        node: fwRover, concept: ownTagKey, description: `beside-${suffix}-v2`,
      }, callSeq++);
      assert(!a1Upd.isError && a1Upd.json.data.outcome === 'updated' && a1Upd.json.data.change.id,
        `[${label}] A1 update owner section beside firmware element failed: ${show(a1Upd)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [], `${label} A1 update`);

      // Combining a rename with an otherwise valid owner-section edit on a firmware element must still fail firmware-locked.
      const markCombined = realInst.mark();
      const combinedRename = await p2Call('graph_update_node', {
        node: fwRover, concept: ownTagKey, name: `CombinedRename${suffix}`, description: `beside-${suffix}-combined`,
      }, callSeq++);
      assert(combinedRename.isError && combinedRename.json.code === 'firmware-locked',
        `[${label}] combined rename + owner-section edit on firmware element must fail firmware-locked; got ${show(combinedRename)}`);
      assert(realInst.since(markCombined).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
        `[${label}] combined rename + owner-section edit must send zero POSTs`);

      // (A2) New element in a firmware concept (a new relationship type, outside firmware's own sets).
      const relAlias = `HAS_BUDDY_${suffix}`;
      snap = snapshotFirmwareCore();
      const a2El = await p2Call('graph_create_element', {
        concept: fwRelType, name: `has buddy ${suffix.toLowerCase()}`, fields: { alias: relAlias, description: 'buddy link' },
      }, callSeq++);
      assert(!a2El.isError && a2El.json.data.outcome === 'created' && a2El.json.data.change.id,
        `[${label}] A2 create new element in firmware concept failed: ${show(a2El)}`);
      const newRelElKey = a2El.json.data.element.tapestryKey;
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${fwRelTypeSuperset}|HAS_ELEMENT|${newRelElKey}`], `${label} A2 new element`);

      // (A3) Link of a new type between two firmware nodes.
      snap = snapshotFirmwareCore();
      const a3Link = await p2Call('graph_add_relationship', { from: fwRover, to: fwDogBreed, type: relAlias }, callSeq++);
      assert(!a3Link.isError && a3Link.json.data.outcome === 'added' && a3Link.json.data.change.id,
        `[${label}] A3 add new-type link between two firmware nodes failed: ${show(a3Link)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${fwRover}|${relAlias}|${fwDogBreed}`], `${label} A3 fw-to-fw link`);

      // (A4) Firmware element into another owner concept + firmware header into owner concept (editing beside header stays refused).
      const ownBadgeSuperset = (await p2Call('graph_describe_concept', { concept: ownBadgeKey }, callSeq++)).json.data.superset.tapestryKey;
      snap = snapshotFirmwareCore();
      const a4Badge = await p2Call('graph_add_to_concept', {
        node: fwRover, concept: ownBadgeKey, fields: { description: `badge-${suffix}` },
      }, callSeq++);
      assert(!a4Badge.isError && a4Badge.json.data.outcome === 'added' && a4Badge.json.data.kept === 'beside' && a4Badge.json.data.change.id,
        `[${label}] A4 put firmware element into owner concept failed: ${show(a4Badge)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${ownBadgeSuperset}|HAS_ELEMENT|${fwRover}`], `${label} A4 badge`);

      snap = snapshotFirmwareCore();
      const headerAdd = await p2Call('graph_add_to_concept', {
        node: fwDogBreed, concept: ownTagKey, fields: { description: `header-beside-${suffix}` },
      }, callSeq++);
      assert(!headerAdd.isError && headerAdd.json.data.outcome === 'added' && headerAdd.json.data.kept === 'beside',
        `[${label}] put firmware concept header into owner concept failed: ${show(headerAdd)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${ownTagSuperset}|HAS_ELEMENT|${fwDogBreed}`], `${label} header add`);
      const markHdrEdit = realInst.mark();
      const headerEditRefused = await p2Call('graph_update_node', {
        node: fwDogBreed, concept: ownTagKey, description: `header-edit-${suffix}`,
      }, callSeq++);
      assert(headerEditRefused.isError && headerEditRefused.json.code === 'firmware-locked',
        `[${label}] editing section beside firmware header must be refused; got ${show(headerEditRefused)}`);
      assert(realInst.since(markHdrEdit).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
        `[${label}] refused edit beside firmware header must send zero POSTs`);

      // (A5) Owner's own note into a firmware concept (outside firmware's own sets).
      snap = snapshotFirmwareCore();
      const a5OwnerInFw = await p2Call('graph_add_to_concept', {
        node: ownerNoteKey, concept: fwDog, fields: {},
      }, callSeq++);
      assert(!a5OwnerInFw.isError && a5OwnerInFw.json.data.outcome === 'added' && a5OwnerInFw.json.data.change.id,
        `[${label}] A5 add owner note into firmware concept failed: ${show(a5OwnerInFw)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${fwDogSuperset}|HAS_ELEMENT|${ownerNoteKey}`], `${label} A5 owner note into fw concept`);

      // (A6) Firmware element into another firmware concept (outside firmware's own sets).
      snap = snapshotFirmwareCore();
      const a6FwInOtherFw = await p2Call('graph_add_to_concept', {
        node: fwRover, concept: fwDogBreed, fields: {},
      }, callSeq++);
      assert(!a6FwInOtherFw.isError && a6FwInOtherFw.json.data.outcome === 'added' && a6FwInOtherFw.json.data.kept === 'beside' && a6FwInOtherFw.json.data.change.id,
        `[${label}] A6 add firmware element into another firmware concept failed: ${show(a6FwInOtherFw)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${fwDogBreedSuperset}|HAS_ELEMENT|${fwRover}`], `${label} A6 fw element into other fw concept`);

      // (A7) Link of a new type from an owner's node to a firmware node.
      snap = snapshotFirmwareCore();
      const a7OwnerToFwLink = await p2Call('graph_add_relationship', { from: ownerNoteKey, to: fwRover, type: relAlias }, callSeq++);
      assert(!a7OwnerToFwLink.isError && a7OwnerToFwLink.json.data.outcome === 'added' && a7OwnerToFwLink.json.data.change.id,
        `[${label}] A7 add new-type link from owner node to firmware node failed: ${show(a7OwnerToFwLink)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${ownerNoteKey}|${relAlias}|${fwRover}`], `${label} A7 owner-to-fw link`);

      // (A8) New element and owner-node addition into an owner-made set inside a firmware concept.
      snap = snapshotFirmwareCore();
      const a8OwnerSetEl = await p1Call('graph_create_element', {
        concept: fwNostrRelay,
        name: `Owner Set Relay ${suffix}`,
        set: ownerRelaySetKey,
        fields: { websocketUrl: `wss://own-set-${suffix.toLowerCase()}.example.test` },
      }, callSeq++);
      assert(!a8OwnerSetEl.isError && a8OwnerSetEl.json.data.outcome === 'created' && a8OwnerSetEl.json.data.change.id,
        `[${label}] A8 create-element into owner-made set in firmware concept failed: ${show(a8OwnerSetEl)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [], `${label} A8 create in owner set`);

      // (A9) Firmware element into an owner-made set sitting inside that element's own firmware concept.
      snap = snapshotFirmwareCore();
      const a9FwInOwnConceptOwnerSet = await p2Call('graph_add_to_concept', {
        node: fwHasTag, concept: fwRelType, set: ownerRelSetKey,
      }, callSeq++);
      assert(!a9FwInOwnConceptOwnerSet.isError && a9FwInOwnConceptOwnerSet.json.data.outcome === 'added'
        && a9FwInOwnConceptOwnerSet.json.data.kept === 'beside' && a9FwInOwnConceptOwnerSet.json.data.change.id,
      `[${label}] A9 add firmware element into owner-made set in its own firmware concept failed: ${show(a9FwInOwnConceptOwnerSet)}`);
      assertCoreDiffOnly(snap, snapshotFirmwareCore(), [`${ownerRelSetKey}|HAS_ELEMENT|${fwHasTag}`], `${label} A9 fw element into owner set in own concept`);

      // Verify every addition beside the core and every refusal appears in writes list.
      const auditDoc = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
      for (const chgId of [
        a1Add.json.data.change.id, a1Upd.json.data.change.id,
        a2El.json.data.change.id, a3Link.json.data.change.id, a4Badge.json.data.change.id,
        a5OwnerInFw.json.data.change.id, a6FwInOtherFw.json.data.change.id, a7OwnerToFwLink.json.data.change.id,
        a8OwnerSetEl.json.data.change.id, a9FwInOwnConceptOwnerSet.json.data.change.id,
      ]) {
        assert(auditDoc.writes.some((w) => w.ok === true && w.changeId === chgId),
          `[${label}] write audit missing changeId ${chgId}`);
      }
      assert(auditDoc.writes.some((w) => w.ok === false && w.errorCode === 'firmware-locked' && w.operation === 'graph update-node'),
        `[${label}] write audit must record firmware-locked refusals on update-node`);
      assert(auditDoc.writes.some((w) => w.ok === false && w.errorCode === 'firmware-locked' && w.operation === 'graph create-element'),
        `[${label}] write audit must record firmware-locked refusals on create-element into firmware set`);
      assert(auditDoc.writes.some((w) => w.ok === false && w.errorCode === 'invalid-input-type'),
        `[${label}] write audit must record invalid-input-type refusals`);

      // Restore EVERY addition strictly from its graph_history record (was / recorded node / recorded link), never from constants.
      const hA1Upd = await findHistory(a1Upd.json.data.change.id);
      const a1FieldChg = hA1Upd.changes.find((c) => c.change === 'field-changed' && (c.field === 'description' || String(c.field || '').endsWith('.description')));
      assert(a1FieldChg && typeof a1FieldChg.was === 'string' && a1FieldChg.was.length > 0,
        `[${label}] A1 update history must hold string 'was' for restore; got ${show(hA1Upd.changes)}`);
      const rA1Upd = await p2Call('graph_update_node', {
        node: a1FieldChg.node, concept: ownTagKey, description: a1FieldChg.was,
      }, callSeq++);
      assert(!rA1Upd.isError && rA1Upd.json.data.outcome === 'updated', `[${label}] restore A1 update from record failed: ${show(rA1Upd)}`);

      const restoreMembership = async (chgId, { withSet = false, label: rLabel }) => {
        const h = await findHistory(chgId);
        const m = h.changes.find((c) => c.change === 'membership-added');
        assert(m && m.node && m.concept && (!withSet || m.from), `[${label}] ${rLabel} history missing membership-added fields: ${show(h.changes)}`);
        const args = ['graph', 'remove-from-concept', '--node', m.node, '--concept', m.concept, ...(withSet ? ['--set', m.from] : [])];
        const r = await runTapestryCli(args, cliEnv);
        assert(r.code === 0, `[${label}] restore ${rLabel} failed: ${show(r)}`);
      };
      const restoreLink = async (chgId, rLabel) => {
        const h = await findHistory(chgId);
        const rel = h.changes.find((c) => c.change === 'relationship-added');
        assert(rel && rel.from && rel.to && rel.type, `[${label}] ${rLabel} history missing relationship-added fields: ${show(h.changes)}`);
        const r = await runTapestryCli(['graph', 'remove-relationship', '--from', rel.from, '--to', rel.to, '--type', rel.type], cliEnv);
        assert(r.code === 0, `[${label}] restore ${rLabel} failed: ${show(r)}`);
      };
      const restoreCreated = async (chgId, rLabel) => {
        const h = await findHistory(chgId);
        const el = h.changes.find((c) => c.change === 'element-created');
        assert(el && el.node, `[${label}] ${rLabel} history missing element-created node: ${show(h.changes)}`);
        const r = await runTapestryCli(['graph', 'delete-node', '--node', el.node], cliEnv);
        assert(r.code === 0, `[${label}] restore ${rLabel} failed: ${show(r)}`);
      };

      await restoreMembership(a1Add.json.data.change.id, { label: 'A1 add' });
      await restoreMembership(a4Badge.json.data.change.id, { label: 'A4 badge' });
      await restoreMembership(headerAdd.json.data.change.id, { label: 'header add' });
      await restoreMembership(a5OwnerInFw.json.data.change.id, { label: 'A5 owner in fw' });
      await restoreMembership(a6FwInOtherFw.json.data.change.id, { label: 'A6 fw in other fw' });
      await restoreMembership(a9FwInOwnConceptOwnerSet.json.data.change.id, { withSet: true, label: 'A9 fw in owner set' });
      await restoreLink(a3Link.json.data.change.id, 'A3 fw-to-fw link');
      await restoreLink(a7OwnerToFwLink.json.data.change.id, 'A7 owner-to-fw link');
      await restoreCreated(a2El.json.data.change.id, 'A2 new rel type');
      await restoreCreated(a8OwnerSetEl.json.data.change.id, 'A8 owner set relay');

      // Confirm the ENTIRE firmware core matches initial state after restore, and Rover has no leftover ownSections.
      assertCoreDiffOnly(coreInit, snapshotFirmwareCore(), [], `${label} after restore`);
      const roverAfter = await p2Call('graph_describe_node', { node: fwRover, view: 'full' }, callSeq++);
      assert(!roverAfter.isError && Object.keys(roverAfter.json.data.fields.ownSections || {}).length === 0,
        `[${label}] Rover must have no leftover ownSections after restore; got ${show(roverAfter.json.data)}`);
    }

    // 5. Stdio stays unchanged: with firmware safety OFF, stdio still allows firmware writes, adding into firmware sets, and tolerate: true!
    realInst.setFirmwareSafety(false);
    const stdioEnv = {
      TAPESTRY_INSTANCE: realInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_WRITES: 'phase-2',
    };
    const [stdioAddProp, stdioRename, stdioAtcTol, stdioFwSet] = await runStdioMcpCalls(stdioEnv, [
      { name: 'graph_add_property', arguments: { concept: fwDogBreed, name: 'stdioPropOff', type: 'string' } },
      { name: 'graph_update_node', arguments: { node: fwRover, name: 'StdioRenamedRover', tolerate: true } },
      { name: 'graph_add_to_concept', arguments: { node: otherOwnerElKey, concept: strictKey, fields: { age: 'tolerated-over-stdio' }, tolerate: true } },
      { name: 'graph_create_element', arguments: { concept: fwNostrRelay, name: 'Stdio Relay', set: fwGpRelaysSet, fields: { websocketUrl: 'wss://stdio.example.test' } } },
    ]);
    assert(!stdioAddProp.isError && stdioAddProp.json.data.outcome === 'added' && stdioAddProp.json.data.property.property,
      `stdio with safety OFF must still allow add-property on firmware concept; got ${show(stdioAddProp)}`);
    assert(!stdioRename.isError && stdioRename.json.data.outcome === 'updated',
      `stdio with safety OFF must still allow update-node rename with tolerate on firmware element; got ${show(stdioRename)}`);
    assert(!stdioAtcTol.isError && stdioAtcTol.json.data.outcome === 'added' && stdioAtcTol.json.data.tolerated.length > 0,
      `stdio must still allow add-to-concept with tolerate: true; got ${show(stdioAtcTol)}`);
    assert(!stdioFwSet.isError && stdioFwSet.json.data.outcome === 'created',
      `stdio must still allow adding into a firmware-made set; got ${show(stdioFwSet)}`);
    const [stdioUpdProp] = await runStdioMcpCalls(stdioEnv, [
      { name: 'graph_update_property', arguments: { property: stdioAddProp.json.data.property.property, description: 'stdio edited' } },
    ]);
    assert(!stdioUpdProp.isError && stdioUpdProp.json.data.outcome === 'updated',
      `stdio with safety OFF must still allow update-property on firmware concept; got ${show(stdioUpdProp)}`);
  } finally {
    if (mcp) await mcp.close();
    realInst.close();
  }
});

test('FG1 (firmware guard coverage): every HTTP phase write has a rule in the guard, and an unknown write is refused without reaching the instance', async () => {
  const { createHttpFirmwareGuard, KNOWN_HTTP_WRITES } = await import(pathToFileURL(path.join(MCP_DIR, 'src/firmware-guard.js')).href);
  const { HTTP_WRITE_PHASES } = await import(pathToFileURL(path.join(MCP_DIR, 'src/phases.js')).href);

  assert(KNOWN_HTTP_WRITES && typeof KNOWN_HTTP_WRITES === 'object', 'firmware-guard.js must export KNOWN_HTTP_WRITES');
  const allHttpWrites = new Set([...HTTP_WRITE_PHASES['phase-1'], ...HTTP_WRITE_PHASES['phase-2']]);
  assert(allHttpWrites.size === 7, `expected 7 HTTP writes in phases.js; got ${allHttpWrites.size}`);
  for (const w of allHttpWrites) {
    assert(Object.prototype.hasOwnProperty.call(KNOWN_HTTP_WRITES, w) && typeof KNOWN_HTTP_WRITES[w] === 'string' && KNOWN_HTTP_WRITES[w].length > 0,
      `HTTP write '${w}' in phases.js must have a named rule and reason in KNOWN_HTTP_WRITES`);
  }

  let sentWrites = 0;
  const fakeClient = {
    async callOperation() { sentWrites += 1; return { status: 200, json: { success: true, data: {} } }; },
    async fetchDeploySafety() { return { status: 200, json: { success: true, firmware: { installCount: 0, installs: [] } } }; },
  };
  const guard = createHttpFirmwareGuard({ client: fakeClient });
  const unknownRes = await guard.checkWrite({
    op: { group: 'graph', name: 'unlisted-write', kind: 'write' },
    inputs: { node: 'n1' },
    operations: [],
  });
  assert(unknownRes && unknownRes.allow === false && unknownRes.code === 'firmware-check-unavailable',
    `unknown write must be refused firmware-check-unavailable; got ${show(unknownRes)}`);
  assert(sentWrites === 0, `unknown write must not call instance; sent ${sentWrites}`);

  // Also check end-to-end through createTapestryMcpFactory + createMcpHandler with a policy offering an unknown write.
  const { createTapestryMcpFactory } = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
  let factoryCalls = 0;
  const mockOps = [
    {
      group: 'graph', name: 'unlisted-write', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/unlisted-write',
      summary: 'Unknown write', description: 'Unknown write',
      inputs: { node: { schema: { type: 'string' }, required: true } },
    },
  ];
  const factoryClient = {
    origin: 'http://127.0.0.1:1',
    async fetchOperations() { return { operations: mockOps }; },
    async callOperation() { factoryCalls += 1; return { status: 200, json: { success: true, data: { outcome: 'ok' } } }; },
    async fetchDeploySafety() { return { status: 200, json: { success: true, firmware: { installCount: 0, installs: [] } } }; },
  };
  const auth = { clientId: 'c1', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'g1', clientName: 'Test' } };
  const buildServer = createTapestryMcpFactory({
    client: factoryClient,
    config: {
      policy: { writes: 'phase-1', allowedWrites: new Set(['graph unlisted-write']), disallowedInputs: {}, defaults: { enabled: false } },
      writesNote: '',
    },
    getAuth: () => auth,
    requireAuth: true,
    writeAudit: { preflight() {}, begin() { return 'w-fg1'; }, record() {}, list() { return { writes: [], damagedLines: [] }; } },
    firmwareGuard: createHttpFirmwareGuard({ client: factoryClient }),
    verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
  });
  const mcpHandler = createMcpHandler(buildServer);
  try {
    const req = new Request('http://127.0.0.1/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_unlisted_write', arguments: { node: 'n1' } } }),
    });
    const res = await mcpHandler.fetch(req, { authInfo: auth });
    const bodyText = await res.text();
    const dataLine = bodyText.split(NL).find((l) => l.startsWith('data: '));
    const rpc = JSON.parse(dataLine ? dataLine.slice(6) : bodyText);
    const parsed = parseToolResult(rpc);
    assert(parsed.isError === true && parsed.json && parsed.json.code === 'tool-not-offered' && factoryCalls === 0,
      `unknown write through server factory must be refused without sending; got parsed=${show(parsed)} calls=${factoryCalls}`);
  } finally {
    await mcpHandler.close().catch(() => {});
  }
});

test('FG2 (firmware guard edge checks): unreadable or non-boolean answers fail closed, only declared 404 not-found passes, and all four isolated protections hold', async () => {
  const { createHttpFirmwareGuard } = await import(pathToFileURL(path.join(MCP_DIR, 'src/firmware-guard.js')).href);
  const LIST_ADDR = `39999:${'d'.repeat(64)}:installed-firmware`;
  const OWN_ADDR = `39999:${'d'.repeat(64)}:own-item-1`;

  const describeNodeOp = {
    group: 'graph', name: 'describe-node', kind: 'read',
    inputs: { node: { required: true, schema: { type: 'string' } }, view: { schema: { type: 'string' } } },
    result: { schema: { properties: { node: { properties: { firmware: { type: 'boolean' } } }, fields: {}, partOf: {} } } },
    refusals: [
      { code: 'bad-ref', status: 400, when: 'bad ref' },
      { code: 'unknown-ref', status: 404, when: 'unknown ref' },
      { code: 'unknown-node', status: 404, when: 'unknown node' },
      { code: 'ambiguous-ref', status: 409, when: 'ambiguous' },
    ],
  };
  const describeConceptOp = {
    group: 'graph', name: 'describe-concept', kind: 'read',
    inputs: { concept: { required: true, schema: { type: 'string' } } },
    result: { schema: { properties: { concept: {}, firmware: { type: 'boolean' } } } },
    refusals: [
      { code: 'bad-ref', status: 400, when: 'bad ref' },
      { code: 'unknown-ref', status: 404, when: 'unknown ref' },
      { code: 'unknown-concept', status: 404, when: 'unknown concept' },
      { code: 'not-a-concept', status: 409, when: 'not a concept' },
    ],
  };
  const fullOps = [describeNodeOp, describeConceptOp];

  const makeGuard = (onRead) => createHttpFirmwareGuard({
    client: {
      async callOperation(op, inputs) { return onRead(op, inputs); },
      async fetchDeploySafety() { return { status: 200, json: { success: true, firmware: { installCount: 0, installs: [] } } }; },
    },
  });

  // 1. Fail-closed on unavailable read ops, thrown errors, bad HTTP statuses, non-JSON, missing/non-boolean firmware, missing address, 400/409/undeclared-404.
  const noOpsGuard = makeGuard(async () => ({ status: 200, json: { success: true, data: {} } }));
  const missingNodeOp = await noOpsGuard.checkWrite({ op: { group: 'graph', name: 'update-node' }, inputs: { node: 'n1', description: 'x' }, operations: [] });
  assert(missingNodeOp.allow === false && missingNodeOp.code === 'firmware-check-unavailable', `missing node read op must fail closed; got ${show(missingNodeOp)}`);
  const missingConceptOp = await noOpsGuard.checkWrite({ op: { group: 'graph', name: 'add-property' }, inputs: { concept: 'c1', name: 'a', type: 'string' }, operations: [] });
  assert(missingConceptOp.allow === false && missingConceptOp.code === 'firmware-check-unavailable', `missing concept read op must fail closed; got ${show(missingConceptOp)}`);

  const throwGuard = makeGuard(async () => { throw new Error('boom'); });
  const thrownRes = await throwGuard.checkWrite({ op: { group: 'graph', name: 'update-node' }, inputs: { node: 'n1', description: 'x' }, operations: fullOps });
  assert(thrownRes.allow === false && thrownRes.code === 'firmware-check-unavailable', `thrown read must fail closed; got ${show(thrownRes)}`);

  const badNodeResponses = [
    ['500 error', { status: 500, json: { success: false, error: 'err' } }],
    ['401 error', { status: 401, json: { success: false, error: 'auth' } }],
    ['429 error', { status: 429, json: { success: false, error: 'slow' } }],
    ['non-JSON / null body', { status: 200, json: null }],
    ['200 missing firmware', { status: 200, json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node' }, fields: {}, partOf: [] } } }],
    ['200 null firmware', { status: 200, json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: null }, fields: {}, partOf: [] } } }],
    ['200 string firmware', { status: 200, json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: 'false' }, fields: {}, partOf: [] } } }],
    ['200 missing address', { status: 200, json: { success: true, data: { node: { kind: 'node', firmware: false }, fields: {}, partOf: [] } } }],
    ['400 bad-ref', { status: 400, json: { success: false, code: 'bad-ref' } }],
    ['409 ambiguous-ref', { status: 409, json: { success: false, code: 'ambiguous-ref' } }],
    ['404 undeclared code', { status: 404, json: { success: false, code: 'not-listed-here' } }],
  ];
  for (const [desc, resp] of badNodeResponses) {
    const g = makeGuard(async () => resp);
    const rUpd = await g.checkWrite({ op: { group: 'graph', name: 'update-node' }, inputs: { node: 'n1', description: 'x' }, operations: fullOps });
    assert(rUpd.allow === false && rUpd.code === 'firmware-check-unavailable', `update-node on ${desc} must fail closed; got ${show(rUpd)}`);
    const rSet = await g.checkWrite({ op: { group: 'graph', name: 'create-element' }, inputs: { concept: 'c1', name: 'x', set: 's1' }, operations: fullOps });
    assert(rSet.allow === false && rSet.code === 'firmware-check-unavailable', `create-element set on ${desc} must fail closed; got ${show(rSet)}`);
    const rRel = await g.checkWrite({ op: { group: 'graph', name: 'add-relationship' }, inputs: { from: 'a', to: 'b', type: 'T' }, operations: fullOps });
    assert(rRel.allow === false && rRel.code === 'firmware-check-unavailable', `add-relationship on ${desc} must fail closed; got ${show(rRel)}`);
  }

  const badConceptResponses = [
    ['500 error', { status: 500, json: { success: false } }],
    ['200 missing firmware', { status: 200, json: { success: true, data: { concept: { key: 'x' } } } }],
    ['200 null firmware', { status: 200, json: { success: true, data: { concept: { key: 'x' }, firmware: null } } }],
    ['400 bad-ref', { status: 400, json: { success: false, code: 'bad-ref' } }],
    ['409 not-a-concept', { status: 409, json: { success: false, code: 'not-a-concept' } }],
    ['404 undeclared code', { status: 404, json: { success: false, code: 'other-404' } }],
  ];
  for (const [desc, resp] of badConceptResponses) {
    const g = makeGuard(async () => resp);
    const rAddProp = await g.checkWrite({ op: { group: 'graph', name: 'add-property' }, inputs: { concept: 'c1', name: 'p', type: 'string' }, operations: fullOps });
    assert(rAddProp.allow === false && rAddProp.code === 'firmware-check-unavailable', `add-property on ${desc} must fail closed; got ${show(rAddProp)}`);
  }

  // Declared 404 not-found lets the write proceed so the instance gives its own refusal.
  const notFoundNodeGuard = makeGuard(async () => ({ status: 404, json: { success: false, code: 'unknown-node' } }));
  const nfNodeRes = await notFoundNodeGuard.checkWrite({ op: { group: 'graph', name: 'update-node' }, inputs: { node: 'missing', description: 'x' }, operations: fullOps });
  assert(nfNodeRes.allow === true, `declared 404 unknown-node should let write reach instance; got ${show(nfNodeRes)}`);
  const notFoundConceptGuard = makeGuard(async () => ({ status: 404, json: { success: false, code: 'unknown-concept' } }));
  const nfConceptRes = await notFoundConceptGuard.checkWrite({ op: { group: 'graph', name: 'add-property' }, inputs: { concept: 'missing', name: 'a', type: 'string' }, operations: fullOps });
  assert(nfConceptRes.allow === true, `declared 404 unknown-concept should let write reach instance; got ${show(nfConceptRes)}`);

  // 2. Isolated protection #2: property node's own firmware flag when owning concept reports firmware: false.
  const ownFlagOnlyGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [{ concept: 'own-concept', as: 'property' }],
            partOfMore: false,
            fields: {},
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-concept', key: 'ownConcept' }, firmware: false } } };
  });
  const propOwnFlagRes = await ownFlagOnlyGuard.checkWrite({ op: { group: 'graph', name: 'update-property' }, inputs: { property: 'fw-prop-key', description: 'x' }, operations: fullOps });
  assert(propOwnFlagRes.allow === false && propOwnFlagRes.code === 'firmware-locked',
    `property node's own firmware flag must refuse even when owning concept says firmware: false; got ${show(propOwnFlagRes)}`);

  // 3. Isolated protection #3: partOfMore === true on a property whose listed owning concept says firmware: false.
  const partOfMoreGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: false },
            partOf: [{ concept: 'own-concept', as: 'property' }],
            partOfMore: true,
            fields: {},
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-concept', key: 'ownConcept' }, firmware: false } } };
  });
  const partOfMoreRes = await partOfMoreGuard.checkWrite({ op: { group: 'graph', name: 'update-property' }, inputs: { property: 'p-many', description: 'x' }, operations: fullOps });
  assert(partOfMoreRes.allow === false && partOfMoreRes.code === 'firmware-locked',
    `partOfMore=true on update-property must refuse firmware-locked; got ${show(partOfMoreRes)}`);

  // 4. Isolated protection #4: firmware set-link nodes (tags nodeFrom/nodeTo/relationshipType) in BOTH update-node and add-to-concept.
  const setLinkGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [],
            partOfMore: false,
            concepts: [{ tapestryKey: 'own-c', name: 'own' }],
            conceptsMore: false,
            fields: { keptIn: 'beside', ownSections: { ownTag: { description: 'ok' } }, letter: {} },
            tags: [{ type: 'nodeFrom', values: ['a'] }, { type: 'nodeTo', values: ['b'] }, { type: 'relationshipType', values: ['c'] }],
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  const setLinkUpd = await setLinkGuard.checkWrite({ op: { group: 'graph', name: 'update-node' }, inputs: { node: 'sl1', concept: 'own-c', description: 'x' }, operations: fullOps });
  assert(setLinkUpd.allow === false && setLinkUpd.code === 'firmware-locked',
    `update-node on firmware set-link node must refuse firmware-locked; got ${show(setLinkUpd)}`);
  const setLinkAtc = await setLinkGuard.checkWrite({ op: { group: 'graph', name: 'add-to-concept' }, inputs: { node: 'sl1', concept: 'own-c', fields: {} }, operations: fullOps });
  assert(setLinkAtc.allow === false && setLinkAtc.code === 'firmware-locked',
    `add-to-concept on firmware set-link node must refuse firmware-locked; got ${show(setLinkAtc)}`);

  // 5. Installed-firmware record matched by its reserved address.
  const listAddrGuard = makeGuard(async (op, inputs) => {
    if (op.name === 'describe-node') {
      const isList = inputs.node === 'list-key';
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: isList ? LIST_ADDR : OWN_ADDR, kind: 'node', firmware: false },
            partOf: [],
            partOfMore: false,
            fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
            tags: [],
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  for (const [opName, inputs] of [
    ['update-node', { node: 'list-key', description: 'x' }],
    ['add-to-concept', { node: 'list-key', concept: 'own-c', fields: {} }],
    ['add-to-concept', { node: 'other-key', concept: 'own-c', set: 'list-key', fields: {} }],
    ['add-relationship', { from: 'list-key', to: 'other-key', type: 'CITES' }],
    ['add-relationship', { from: 'other-key', to: 'list-key', type: 'CITES' }],
    ['create-element', { concept: 'own-c', name: 'x', set: 'list-key' }],
    ['update-property', { property: 'list-key', description: 'x' }],
    ['add-property', { concept: 'own-c', name: 'p', type: 'string', parent: 'list-key' }],
  ]) {
    const r = await listAddrGuard.checkWrite({ op: { group: 'graph', name: opName }, inputs, operations: fullOps });
    assert(r.allow === false && r.code === 'firmware-locked',
      `graph ${opName} targeting installed-firmware list (${show(inputs)}) with firmware=false must refuse firmware-locked; got ${show(r)}`);
  }

  // 6. Guard independently refuses non-text key inputs on every key input of the HTTP writes without calling the instance.
  let nonTextReadCalls = 0;
  const nonTextGuard = makeGuard(async () => {
    nonTextReadCalls += 1;
    return {
      status: 200,
      json: {
        success: true,
        data: {
          node: { address: OWN_ADDR, kind: 'node', firmware: false },
          partOf: [],
          partOfMore: false,
          fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
          tags: [],
          concept: { conceptHeader: 'own-c', key: 'ownTag' },
          firmware: false,
        },
      },
    };
  });
  const wrongKeyValues = [['k1'], 42, true, { key: 'k1' }, null];
  const keyInputCases = [
    ['create-element', 'concept', { name: 'x' }],
    ['create-element', 'set', { concept: 'own-c', name: 'x' }],
    ['add-relationship', 'from', { to: 'own-b', type: 'CITES' }],
    ['add-relationship', 'to', { from: 'own-a', type: 'CITES' }],
    ['update-node', 'node', { description: 'x' }],
    ['update-node', 'concept', { node: 'own-a', description: 'x' }],
    ['add-to-concept', 'node', { concept: 'own-c', fields: {} }],
    ['add-to-concept', 'concept', { node: 'own-a', fields: {} }],
    ['add-to-concept', 'set', { node: 'own-a', concept: 'own-c', fields: {} }],
    ['add-property', 'concept', { name: 'p', type: 'string' }],
    ['add-property', 'parent', { concept: 'own-c', name: 'p', type: 'string' }],
    ['update-property', 'property', { description: 'x' }],
  ];
  for (const [opName, fieldName, baseInputs] of keyInputCases) {
    for (const badVal of wrongKeyValues) {
      const r = await nonTextGuard.checkWrite({
        op: { group: 'graph', name: opName },
        inputs: { ...baseInputs, [fieldName]: badVal },
        operations: fullOps,
      });
      assert(r.allow === false && r.code === 'invalid-input-type',
        `guard must refuse non-text ${fieldName}=${show(badVal)} on graph ${opName} with invalid-input-type; got ${show(r)}`);
    }
  }
  assert(nonTextReadCalls === 0, `guard non-text key refusals must make zero read calls; made ${nonTextReadCalls}`);

  // 7. Missing required answer structures (partOf, fields, fields.letter on firmware node, concept.key) fail closed.
  const noPartOfGuard = makeGuard(async () => ({
    status: 200,
    json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: false }, fields: { keptIn: 'json-tag', ownSections: {}, letter: null } } },
  }));
  const noPartOfUpdProp = await noPartOfGuard.checkWrite({ op: { group: 'graph', name: 'update-property' }, inputs: { property: 'p1', description: 'x' }, operations: fullOps });
  assert(noPartOfUpdProp.allow === false && noPartOfUpdProp.code === 'firmware-check-unavailable',
    `update-property with missing partOf must fail closed; got ${show(noPartOfUpdProp)}`);

  const noFieldsGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: true }, partOf: [], partOfMore: false, tags: [] } },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  const noFieldsAtc = await noFieldsGuard.checkWrite({ op: { group: 'graph', name: 'add-to-concept' }, inputs: { node: 'fw-el', concept: 'own-c', fields: {} }, operations: fullOps });
  assert(noFieldsAtc.allow === false && noFieldsAtc.code === 'firmware-check-unavailable',
    `add-to-concept on firmware node with missing fields must fail closed; got ${show(noFieldsAtc)}`);
  const noFieldsOwnGuard = makeGuard(async () => ({
    status: 200,
    json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: false }, partOf: [], partOfMore: false, tags: [] } },
  }));
  const noFieldsUpdOwn = await noFieldsOwnGuard.checkWrite({ op: { group: 'graph', name: 'update-node' }, inputs: { node: 'own-el', description: 'x' }, operations: fullOps });
  assert(noFieldsUpdOwn.allow === false && noFieldsUpdOwn.code === 'firmware-check-unavailable',
    `update-node when node answer lacks fields must fail closed; got ${show(noFieldsUpdOwn)}`);

  const noLetterGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: true }, partOf: [], partOfMore: false, fields: { keptIn: 'beside', ownSections: {}, letter: null }, tags: [] } },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  const noLetterAtc = await noLetterGuard.checkWrite({ op: { group: 'graph', name: 'add-to-concept' }, inputs: { node: 'fw-el', concept: 'own-c', fields: {} }, operations: fullOps });
  assert(noLetterAtc.allow === false && noLetterAtc.code === 'firmware-check-unavailable',
    `add-to-concept on firmware node with unreadable letter must fail closed; got ${show(noLetterAtc)}`);

  const noConceptKeyGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [], partOfMore: false,
            fields: { keptIn: 'beside', ownSections: {}, letter: { dog: {} } },
            tags: [], concepts: [],
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c' }, firmware: false } } };
  });
  const noConceptKeyAtc = await noConceptKeyGuard.checkWrite({ op: { group: 'graph', name: 'add-to-concept' }, inputs: { node: 'fw-el', concept: 'own-c', fields: {} }, operations: fullOps });
  assert(noConceptKeyAtc.allow === false && noConceptKeyAtc.code === 'firmware-check-unavailable',
    `add-to-concept when concept answer lacks key must fail closed; got ${show(noConceptKeyAtc)}`);

  // 8. Isolated protections: firmware parent on add-property, unreadable owning concept on update-property,
  // not-yet-in-concept / nonexistent set on add-to-concept, and structural kind / letter section / conceptsMore / ambiguous concepts on update-node.
  const fwParentGuard = makeGuard(async (op) => {
    if (op.name === 'describe-concept') {
      return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
    }
    return {
      status: 200,
      json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: true }, partOf: [], partOfMore: false, fields: { keptIn: 'beside', ownSections: {}, letter: {} }, tags: [] } },
    };
  });
  const fwParentRes = await fwParentGuard.checkWrite({
    op: { group: 'graph', name: 'add-property' },
    inputs: { concept: 'own-c', name: 'childProp', type: 'string', parent: 'fw-parent-prop' },
    operations: fullOps,
  });
  assert(fwParentRes.allow === false && fwParentRes.code === 'firmware-locked',
    `add-property under a firmware parent property on an owner concept must fail firmware-locked; got ${show(fwParentRes)}`);

  for (const badOwnerResp of [
    { status: 500, json: { success: false, error: 'err' } },
    { status: 404, json: { success: false, code: 'unknown-concept' } },
  ]) {
    const unreadableOwnerGuard = makeGuard(async (op) => {
      if (op.name === 'describe-node') {
        return {
          status: 200,
          json: {
            success: true,
            data: {
              node: { address: OWN_ADDR, kind: 'node', firmware: false },
              partOf: [{ concept: 'owner-c', as: 'property' }],
              partOfMore: false,
              fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
              tags: [],
            },
          },
        };
      }
      return badOwnerResp;
    });
    const unreadableOwnerRes = await unreadableOwnerGuard.checkWrite({
      op: { group: 'graph', name: 'update-property' },
      inputs: { property: 'own-prop', description: 'x' },
      operations: fullOps,
    });
    assert(unreadableOwnerRes.allow === false && unreadableOwnerRes.code === 'firmware-check-unavailable',
      `update-property with unreadable owning concept (${show(badOwnerResp)}) must fail firmware-check-unavailable; got ${show(unreadableOwnerRes)}`);
  }

  // Firmware element whose letter holds 'dog', added with an owner-made set while NOT yet in 'dog' concept -> refused.
  const notYetInConceptGuard = makeGuard(async (op, inputs) => {
    if (op.name === 'describe-node' && inputs.node === 'own-set') {
      return { status: 200, json: { success: true, data: { node: { address: OWN_ADDR, kind: 'set', firmware: false }, partOf: [], partOfMore: false, fields: { keptIn: 'json-tag', ownSections: {}, letter: null }, tags: [] } } };
    }
    if (op.name === 'describe-node') {
      return { status: 200, json: { success: true, data: { node: { address: OWN_ADDR, kind: 'node', firmware: true }, partOf: [], partOfMore: false, fields: { keptIn: 'beside', ownSections: {}, letter: { dog: { name: 'Rover' } } }, tags: [], concepts: [] } } };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'fw-dog-hdr', key: 'dog' }, firmware: true } } };
  });
  const notYetInConceptRes = await notYetInConceptGuard.checkWrite({
    op: { group: 'graph', name: 'add-to-concept' },
    inputs: { node: 'fw-rover', concept: 'fw-dog-hdr', set: 'own-set' },
    operations: fullOps,
  });
  assert(notYetInConceptRes.allow === false && notYetInConceptRes.code === 'firmware-locked',
    `add-to-concept with owner set for firmware element not yet in concept must refuse firmware-locked; got ${show(notYetInConceptRes)}`);

  // Nonexistent set (declared 404) must NOT count as an owner-made set when adding a firmware element already in its own concept.
  const missingSetGuard = makeGuard(async (op, inputs) => {
    if (op.name === 'describe-node' && inputs.node === 'missing-set') {
      return { status: 404, json: { success: false, code: 'unknown-node' } };
    }
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [], partOfMore: false,
            fields: { keptIn: 'beside', ownSections: {}, letter: { dog: { name: 'Rover' } } },
            tags: [],
            concepts: [{ tapestryKey: 'fw-dog-hdr', name: 'dog' }],
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'fw-dog-hdr', key: 'dog' }, firmware: true } } };
  });
  const missingSetRes = await missingSetGuard.checkWrite({
    op: { group: 'graph', name: 'add-to-concept' },
    inputs: { node: 'fw-rover', concept: 'fw-dog-hdr', set: 'missing-set' },
    operations: fullOps,
  });
  assert(missingSetRes.allow === false && missingSetRes.code === 'firmware-locked',
    `add-to-concept with nonexistent set must not treat set as owner-made; got ${show(missingSetRes)}`);

  // update-node: structural check by node.kind !== 'node' alone (empty partOf, empty tags, valid ownSections).
  const kindOnlyStructuralGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'concept', firmware: true },
            partOf: [], partOfMore: false, tags: [],
            concepts: [{ tapestryKey: 'own-c', name: 'own' }], conceptsMore: false,
            fields: { keptIn: 'beside', ownSections: { ownTag: { description: 'ok' } }, letter: {} },
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  const kindStructuralRes = await kindOnlyStructuralGuard.checkWrite({
    op: { group: 'graph', name: 'update-node' },
    inputs: { node: 'fw-kind', concept: 'own-c', description: 'edit' },
    operations: fullOps,
  });
  assert(kindStructuralRes.allow === false && kindStructuralRes.code === 'firmware-locked',
    `update-node on firmware node with kind !== 'node' must fail firmware-locked even with empty partOf; got ${show(kindStructuralRes)}`);

  // update-node: target section key present in BOTH ownSections AND firmware's own letter -> refused by letter check alone.
  const letterShadowGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [], partOfMore: false, tags: [],
            concepts: [{ tapestryKey: 'shared-c', name: 'shared' }], conceptsMore: false,
            fields: { keptIn: 'beside', ownSections: { sharedSec: { description: 'ok' } }, letter: { sharedSec: { description: 'fw' } } },
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'shared-c', key: 'sharedSec' }, firmware: false } } };
  });
  const letterShadowRes = await letterShadowGuard.checkWrite({
    op: { group: 'graph', name: 'update-node' },
    inputs: { node: 'fw-el', concept: 'shared-c', description: 'edit' },
    operations: fullOps,
  });
  assert(letterShadowRes.allow === false && letterShadowRes.code === 'firmware-locked',
    `update-node targeting a section key present in firmware letter must fail firmware-locked; got ${show(letterShadowRes)}`);

  // update-node with omitted concept: conceptsMore === true must refuse even when 1 candidate is listed.
  const conceptsMoreGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [], partOfMore: false, tags: [],
            concepts: [{ tapestryKey: 'own-c', name: 'own' }], conceptsMore: true,
            fields: { keptIn: 'beside', ownSections: { ownTag: { description: 'ok' } }, letter: {} },
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  const conceptsMoreRes = await conceptsMoreGuard.checkWrite({
    op: { group: 'graph', name: 'update-node' },
    inputs: { node: 'fw-el', description: 'edit' },
    operations: fullOps,
  });
  assert(conceptsMoreRes.allow === false && conceptsMoreRes.code === 'firmware-locked',
    `update-node without explicit concept when conceptsMore=true must fail firmware-locked; got ${show(conceptsMoreRes)}`);

  // update-node with omitted concept: two candidate concepts must refuse rather than guessing.
  const multiConceptGuard = makeGuard(async (op, inputs) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: true },
            partOf: [], partOfMore: false, tags: [],
            concepts: [{ tapestryKey: 'own-c1', name: 'own1' }, { tapestryKey: 'own-c2', name: 'own2' }],
            conceptsMore: false,
            fields: { keptIn: 'beside', ownSections: { ownTag1: {}, ownTag2: {} }, letter: {} },
          },
        },
      };
    }
    const key = inputs.concept === 'own-c1' ? 'ownTag1' : 'ownTag2';
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: inputs.concept, key }, firmware: false } } };
  });
  const multiConceptRes = await multiConceptGuard.checkWrite({
    op: { group: 'graph', name: 'update-node' },
    inputs: { node: 'fw-el', description: 'edit' },
    operations: fullOps,
  });
  assert(multiConceptRes.allow === false && multiConceptRes.code === 'firmware-locked',
    `update-node without explicit concept when multiple concepts match must fail firmware-locked; got ${show(multiConceptRes)}`);

  // 9. update-property fails closed when partOf is empty or holds an unfamiliar shape, while owner's own property still updates.
  for (const [desc, partOfVal] of [
    ['empty partOf', []],
    ['unfamiliar object shape', [{ owner: 'fw-c' }]],
    ['unknown role', [{ concept: 'fw-c', as: 'unknownRole' }]],
    ['mixed known and unfamiliar entry', [{ concept: 'own-c', as: 'property' }, { owner: 'fw-c' }]],
  ]) {
    const unknownOwnerGuard = makeGuard(async (op) => {
      if (op.name === 'describe-node') {
        return {
          status: 200,
          json: {
            success: true,
            data: {
              node: { address: OWN_ADDR, kind: 'node', firmware: false },
              partOf: partOfVal,
              partOfMore: false,
              fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
              tags: [],
            },
          },
        };
      }
      return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
    });
    const res = await unknownOwnerGuard.checkWrite({
      op: { group: 'graph', name: 'update-property' },
      inputs: { property: 'p-unknown', description: 'x' },
      operations: fullOps,
    });
    assert(res.allow === false && res.code === 'firmware-check-unavailable',
      `update-property with ${desc} must fail firmware-check-unavailable; got ${show(res)}`);
  }
  const ownPropOkGuard = makeGuard(async (op) => {
    if (op.name === 'describe-node') {
      return {
        status: 200,
        json: {
          success: true,
          data: {
            node: { address: OWN_ADDR, kind: 'node', firmware: false },
            partOf: [{ concept: 'own-c', as: 'property' }],
            partOfMore: false,
            fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
            tags: [],
          },
        },
      };
    }
    return { status: 200, json: { success: true, data: { concept: { conceptHeader: 'own-c', key: 'ownTag' }, firmware: false } } };
  });
  const ownPropOkRes = await ownPropOkGuard.checkWrite({
    op: { group: 'graph', name: 'update-property' },
    inputs: { property: 'own-prop', description: 'updated' },
    operations: fullOps,
  });
  assert(ownPropOkRes.allow === true, `owner property with known non-firmware owning concept must be allowed; got ${show(ownPropOkRes)}`);

  // 10. Installed-firmware record's tag nodes (from relationships.in HAS_TAG) take no link in either direction;
  // NostrEventTag nodes with missing or truncated incoming relationships fail closed; owner links still pass.
  const recordTagGuard = makeGuard(async (op, inputs) => {
    const isRecTag = inputs.node === 'rec-json-tag';
    const isTruncTag = inputs.node === 'trunc-tag';
    const isMissingRelTag = inputs.node === 'missing-rel-tag';
    const data = {
      node: {
        address: OWN_ADDR,
        kind: 'node',
        firmware: false,
        labels: isRecTag || isTruncTag || isMissingRelTag ? ['NostrEventTag', 'TapestryNode'] : ['TapestryNode'],
      },
      partOf: [],
      partOfMore: false,
      fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
      tags: [],
    };
    if (isRecTag) {
      data.relationships = { in: [{ type: 'HAS_TAG', node: { address: LIST_ADDR, tapestryKey: 'list-key' } }], out: [], more: { in: false, out: false } };
    } else if (isTruncTag) {
      data.relationships = { in: [], out: [], more: { in: true, out: false } };
    } else if (!isMissingRelTag) {
      data.relationships = { in: [], out: [], more: { in: false, out: false } };
    }
    return { status: 200, json: { success: true, data } };
  });
  for (const inputs of [
    { from: 'rec-json-tag', to: 'own-a', type: 'CITES' },
    { from: 'own-a', to: 'rec-json-tag', type: 'CITES' },
  ]) {
    const r = await recordTagGuard.checkWrite({ op: { group: 'graph', name: 'add-relationship' }, inputs, operations: fullOps });
    assert(r.allow === false && r.code === 'firmware-locked',
      `add-relationship targeting installed-firmware record tag (${show(inputs)}) must refuse firmware-locked; got ${show(r)}`);
  }
  for (const inputs of [
    { from: 'trunc-tag', to: 'own-a', type: 'CITES' },
    { from: 'own-a', to: 'trunc-tag', type: 'CITES' },
    { from: 'missing-rel-tag', to: 'own-a', type: 'CITES' },
    { from: 'own-a', to: 'missing-rel-tag', type: 'CITES' },
  ]) {
    const r = await recordTagGuard.checkWrite({ op: { group: 'graph', name: 'add-relationship' }, inputs, operations: fullOps });
    assert(r.allow === false && r.code === 'firmware-check-unavailable',
      `add-relationship on tag node with unreadable incoming links (${show(inputs)}) must fail closed; got ${show(r)}`);
  }
  const ownRelGuardOk = await recordTagGuard.checkWrite({
    op: { group: 'graph', name: 'add-relationship' },
    inputs: { from: 'own-a', to: 'own-b', type: 'CITES' },
    operations: fullOps,
  });
  assert(ownRelGuardOk.allow === true, `add-relationship between owner nodes must still pass; got ${show(ownRelGuardOk)}`);

  // 11. Four isolated guard & server protections:
  // (a) 409 carrying a declared 404 not-found code must NOT count as not-found (refuses write);
  const conflict409Node = makeGuard(async () => ({ status: 409, json: { success: false, code: 'unknown-node' } }));
  const conflict409NodeRes = await conflict409Node.checkWrite({
    op: { group: 'graph', name: 'update-node' },
    inputs: { node: 'n1', description: 'x' },
    operations: fullOps,
  });
  assert(conflict409NodeRes.allow === false && conflict409NodeRes.code === 'firmware-check-unavailable',
    `409 with declared not-found code unknown-node must refuse write; got ${show(conflict409NodeRes)}`);
  const conflict409Concept = makeGuard(async () => ({ status: 409, json: { success: false, code: 'unknown-concept' } }));
  const conflict409ConceptRes = await conflict409Concept.checkWrite({
    op: { group: 'graph', name: 'add-property' },
    inputs: { concept: 'c1', name: 'p', type: 'string' },
    operations: fullOps,
  });
  assert(conflict409ConceptRes.allow === false && conflict409ConceptRes.code === 'firmware-check-unavailable',
    `409 with declared not-found code unknown-concept must refuse write; got ${show(conflict409ConceptRes)}`);

  // (b) Guard asks the node inspector explicitly for view: 'full';
  let seenNodeInputs = null;
  const viewSpyGuard = makeGuard(async (op, inputs) => {
    if (op.name === 'describe-node') seenNodeInputs = inputs;
    return {
      status: 200,
      json: {
        success: true,
        data: {
          node: { address: OWN_ADDR, kind: 'node', firmware: false },
          partOf: [], partOfMore: false,
          fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
          tags: [],
        },
      },
    };
  });
  const viewSpyRes = await viewSpyGuard.checkWrite({
    op: { group: 'graph', name: 'update-node' },
    inputs: { node: 'own-n', description: 'x' },
    operations: fullOps,
  });
  assert(viewSpyRes.allow === true && seenNodeInputs && seenNodeInputs.view === 'full',
    `guard must request view: 'full' when inspecting a node; saw ${show(seenNodeInputs)}`);

  // (c) A guard that throws, or answers undefined/null, never lets a write go to the instance.
  const { createTapestryMcpFactory } = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
  const gOps = [{
    group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
    method: 'POST', route: '/api/tapestry/graph/update-node', summary: 'U', description: 'U',
    inputs: { node: { schema: { type: 'string' }, required: true } },
  }];
  const gAuth = { clientId: 'c-g', scopes: ['mcp', 'mcp:write:phase-2'], extra: { writes: 'phase-2', grantId: 'g-g', clientName: 'G' } };
  const gAudit = { preflight() {}, begin() { return 'w-g'; }, record() {}, list() { return []; } };
  for (const [label, checkWriteFn] of [
    ['throws', async () => { throw new Error('guard exploded'); }],
    ['returns undefined', async () => undefined],
    ['returns null', async () => null],
  ]) {
    let sent = 0;
    const f = createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:9',
        async fetchOperations() { return { operations: gOps }; },
        async callOperation() { sent += 1; return { status: 200, json: { success: true, data: {} } }; },
      },
      config: { policy: { writes: 'phase-2', allowedWrites: new Set(['graph update-node']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
      getAuth: () => gAuth,
      requireAuth: true,
      writeAudit: gAudit,
      firmwareGuard: { checkWrite: checkWriteFn, async checkNoFirmwareInstall() { return { allow: true }; } },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
      onWarning: () => {},
      onError: () => {},
    });
    const h = createMcpHandler(f, { onerror: () => {} });
    try {
      const res = await h.fetch(new Request('http://127.0.0.1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_update_node', arguments: { node: 'n1' } } }),
      }), { authInfo: gAuth });
      const rawText = await res.text();
      assert(sent === 0, `guard that ${label} must never send a write to the instance; sent=${sent}`);
      if (label !== 'throws') {
        const parsed = parseToolResult(parseSseOrJson(rawText));
        assert(parsed.isError === true, `guard that ${label} must answer with a tool error; got ${show(parsed)}`);
      }
    } finally {
      await h.close().catch(() => {});
    }
  }
});

test('FG3 (refusal audit and rate-limit bound): disallowed-input and rate-limited refusals are recorded in writes list, with rate-limited lines bounded per approval per window', async () => {
  const fg3Inst = await startInstance('fg3', {
    files: fixtureCatalog({
      'graph/describe-node.js': `'use strict';
module.exports = {
  group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
  summary: 'Describe a node (fixture)', description: 'Fixture describe-node.',
  inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
  result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
  refusals: [],
  async run(inputs) {
    return { node: { tapestryKey: inputs.node, name: inputs.node, address: null, kind: 'node', firmware: false }, fields: { keptIn: 'json-tag', ownSections: {}, letter: null }, tags: [], concepts: [], conceptsMore: false, partOf: [], partOfMore: false };
  },
};`,
      'graph/describe-concept.js': `'use strict';
module.exports = {
  group: 'graph', name: 'describe-concept', kind: 'read', access: 'owner-and-admins',
  summary: 'Describe a concept (fixture)', description: 'Fixture describe-concept.',
  inputs: { concept: { schema: { type: 'string' }, required: true } },
  result: { schema: { type: 'object', properties: { concept: { type: 'object' }, firmware: { type: 'boolean' } } } },
  refusals: [],
  async run(inputs) { return { concept: { conceptHeader: inputs.concept, key: 'fixture' }, firmware: false }; },
};`,
    }),
  });
  const storePath = path.join(tmp('tapestry-mcp-fg3-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_INSTANCE: fg3Inst.url,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
    TAPESTRY_MCP_WRITE_RATE_LIMIT: '2',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Audit Refusal Bot' });
    const grant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const call = async (name, args, id) => parseToolResult((await mcpRpc(mcp, grant.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);

    // 1. One disallowed-input refusal each for tolerate, acceptBreaking, and ruling -> zero POSTs sent, all 3 recorded.
    const markDis = fg3Inst.mark();
    const rTol = await call('graph_update_node', { node: 'n1', tolerate: true }, 1);
    const rAb = await call('graph_update_node', { node: 'n1', acceptBreaking: true }, 2);
    const rRul = await call('graph_create_element', { concept: 'c1', name: 'E1', ruling: 'x' }, 3);
    for (const [k, r] of [['tolerate', rTol], ['acceptBreaking', rAb], ['ruling', rRul]]) {
      assert(r.isError && r.json.code === 'input-not-allowed', `${k} must fail input-not-allowed; got ${show(r)}`);
    }
    assert(fg3Inst.since(markDis).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
      'disallowed inputs must send zero POSTs');

    // 2. Two allowed writes, then five writes past the rate limit -> all 5 refused rate-limited, zero POSTs for the 5,
    // and the write record holds exactly 1 rate-limited line for this approval in the window (bounded per ADR 0007).
    assert(!(await call('graph_create_element', { concept: 'c1', name: 'Ok1' }, 4)).isError, 'allowed #1');
    assert(!(await call('graph_create_element', { concept: 'c1', name: 'Ok2' }, 5)).isError, 'allowed #2');
    const markLim = fg3Inst.mark();
    for (let i = 0; i < 5; i += 1) {
      const lim = await call('graph_create_element', { concept: 'c1', name: `Over${i}` }, 10 + i);
      assert(lim.isError && lim.json.code === 'rate-limited', `over-limit #${i} must fail rate-limited; got ${show(lim)}`);
    }
    assert(fg3Inst.since(markLim).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
      'rate-limited calls must send zero POSTs');

    const cliJson = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(cliJson.code === 0, `writes list --json failed: ${show(cliJson)}`);
    const doc = JSON.parse(cliJson.out);
    const disallowedRecs = doc.writes.filter((w) => w.errorCode === 'input-not-allowed');
    const rateLimitedRecs = doc.writes.filter((w) => w.errorCode === 'rate-limited');
    assert(disallowedRecs.length === 3, `expected 3 input-not-allowed records (tolerate, acceptBreaking, ruling); got ${show(disallowedRecs)}`);
    assert(rateLimitedRecs.length === 1, `expected exactly 1 bounded rate-limited record per window (not 5); got ${show(rateLimitedRecs)}`);
    for (const rec of [...disallowedRecs, ...rateLimitedRecs]) {
      assert(rec.grantId && rec.grantId.startsWith('grant_') && rec.clientId === reg.data.client_id
        && rec.clientName === 'Audit Refusal Bot' && typeof rec.at === 'string' && !Number.isNaN(Date.parse(rec.at))
        && rec.outcome === 'refused' && rec.ok === false,
      `refusal record missing attribution fields: ${show(rec)}`);
    }

    const cliText = await runWritesCli(['list'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(cliText.code === 0 && cliText.out.includes('input-not-allowed') && cliText.out.includes('rate-limited'),
      `human writes list must display input-not-allowed and rate-limited codes; got ${show(cliText.out)}`);
    assert(cliText.out.trim().split(NL).length === 6,
      `expected 6 lines (3 disallowed + 2 allowed + 1 bounded rate-limited); got ${show(cliText.out)}`);

    // 3. Repeated pre-rate-limit input refusals (input-not-allowed + invalid-input-type) stay bounded per approval per window.
    const {
      MAX_REFUSED_INPUT_AUDIT_PER_WINDOW,
      MAX_RATE_LIMITED_AUDIT_GRANTS,
      createTapestryMcpFactory,
    } = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
    assert(Number.isInteger(MAX_REFUSED_INPUT_AUDIT_PER_WINDOW) && MAX_REFUSED_INPUT_AUDIT_PER_WINDOW >= 3,
      `MAX_REFUSED_INPUT_AUDIT_PER_WINDOW must be an integer >= 3; got ${MAX_REFUSED_INPUT_AUDIT_PER_WINDOW}`);
    const markBurst = fg3Inst.mark();
    for (let i = 0; i < MAX_REFUSED_INPUT_AUDIT_PER_WINDOW + 10; i += 1) {
      const r = i % 2 === 0
        ? await call('graph_update_node', { node: 'n1', tolerate: true }, 50 + i)
        : await call('graph_create_element', { concept: ['c1'], name: 'Bad' }, 50 + i);
      const wantCode = i % 2 === 0 ? 'input-not-allowed' : 'invalid-input-type';
      assert(r.isError && r.json.code === wantCode, `burst #${i} must fail ${wantCode}; got ${show(r)}`);
    }
    assert(fg3Inst.since(markBurst).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/')).length === 0,
      'refused-input burst must send zero POSTs');
    const burstDoc = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
    const allRefusedInputRecs = burstDoc.writes.filter((w) => w.errorCode === 'input-not-allowed' || w.errorCode === 'invalid-input-type');
    assert(allRefusedInputRecs.length === MAX_REFUSED_INPUT_AUDIT_PER_WINDOW,
      `pre-rate-limit refused-input records must be bounded at ${MAX_REFUSED_INPUT_AUDIT_PER_WINDOW} per window; got ${allRefusedInputRecs.length}`);

    // 4. In-memory audit tracker cap (500 approvals): cycling 501 distinct grants evicts the oldest so it logs again on replay.
    const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
    const recorded = [];
    const memAudit = {
      preflight() {},
      begin() { return 'w-id'; },
      record(entry) { recorded.push(entry); },
      list() { return { writes: recorded, damagedLines: [] }; },
    };
    const capOps = [{
      group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/create-concept', summary: 'Create', description: 'Create',
      inputs: { name: { schema: { type: 'string' }, required: true }, ruling: { schema: { type: 'string' } } },
    }];
    let currentAuth = null;
    const capFactory = createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:1',
        async fetchOperations() { return { operations: capOps }; },
        async callOperation() { return { status: 200, json: { success: true, data: { outcome: 'created', change: { id: 'c1', at: '2026-12-23T00:00:00.000Z' } } } }; },
      },
      config: {
        policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-concept']), disallowedInputs: {}, defaults: { enabled: false } },
        writesNote: '',
      },
      getAuth: () => currentAuth,
      requireAuth: true,
      writeAudit: memAudit,
      writeLimiter: { take: () => ({ ok: false, retryAfterSec: 60 }) },
      firmwareGuard: { async checkWrite() { return { allow: true }; }, async checkNoFirmwareInstall() { return { allow: true }; } },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
    });
    const capHandler = createMcpHandler(capFactory);
    const callForGrant = async (grantId, args) => {
      currentAuth = { clientId: 'c1', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId, clientName: 'CapBot' } };
      const req = new Request('http://127.0.0.1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_concept', arguments: args } }),
      });
      const res = await capHandler.fetch(req, { authInfo: currentAuth });
      await res.text();
    };
    try {
      // Fill rate-limited tracker with MAX_RATE_LIMITED_AUDIT_GRANTS + 1 grants (grant_rl_0 .. grant_rl_500), then replay grant_rl_0.
      for (let i = 0; i <= MAX_RATE_LIMITED_AUDIT_GRANTS; i += 1) {
        await callForGrant(`grant_rl_${i}`, { name: 'ok' });
      }
      await callForGrant('grant_rl_0', { name: 'ok' });
      const rlGrant0 = recorded.filter((e) => e.grantId === 'grant_rl_0' && e.errorCode === 'rate-limited');
      assert(rlGrant0.length === 2,
        `evicting oldest entry at ${MAX_RATE_LIMITED_AUDIT_GRANTS}-approval cap must allow grant_rl_0 to record again; got ${rlGrant0.length}`);
    } finally {
      await capHandler.close().catch(() => {});
    }
  } finally {
    await mcp.close();
    try { fg3Inst.child.kill('SIGTERM'); } catch { /* gone */ }
  }
});

test('FG4 (install-in-progress lock): all seven HTTP writes are refused while firmware is installing or install state is unreadable, including an install starting during the role check, and the final install read runs last', async () => {
  let deployMode = 'idle';
  let flipDeployOnRoleCheck = null;
  const reqLog = [];
  const opsList = [
    {
      group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
      method: 'GET', route: '/api/tapestry/graph/describe-node',
      summary: 'Describe node', description: 'Describe node',
      inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
      result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
      refusals: [{ code: 'unknown-node', status: 404, when: 'missing' }],
    },
    {
      group: 'graph', name: 'describe-concept', kind: 'read', access: 'owner-and-admins',
      method: 'GET', route: '/api/tapestry/graph/describe-concept',
      summary: 'Describe concept', description: 'Describe concept',
      inputs: { concept: { schema: { type: 'string' }, required: true } },
      result: { schema: { type: 'object', properties: { concept: { type: 'object' }, firmware: { type: 'boolean' } } } },
      refusals: [{ code: 'unknown-concept', status: 404, when: 'missing' }],
    },
    {
      group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/create-concept', summary: 'Create concept', description: 'Create concept',
      inputs: { name: { schema: { type: 'string' }, required: true } },
    },
    {
      group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'Create element', description: 'Create element',
      inputs: { concept: { schema: { type: 'string' }, required: true }, name: { schema: { type: 'string' }, required: true }, set: { schema: { type: 'string' } } },
    },
    {
      group: 'graph', name: 'add-relationship', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/add-relationship', summary: 'Add relationship', description: 'Add relationship',
      inputs: { from: { schema: { type: 'string' }, required: true }, to: { schema: { type: 'string' }, required: true }, type: { schema: { type: 'string' }, required: true } },
    },
    {
      group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/update-node', summary: 'Update node', description: 'Update node',
      inputs: { node: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
    },
    {
      group: 'graph', name: 'add-to-concept', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/add-to-concept', summary: 'Add to concept', description: 'Add to concept',
      inputs: { node: { schema: { type: 'string' }, required: true }, concept: { schema: { type: 'string' }, required: true } },
    },
    {
      group: 'graph', name: 'add-property', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/add-property', summary: 'Add property', description: 'Add property',
      inputs: { concept: { schema: { type: 'string' }, required: true }, name: { schema: { type: 'string' }, required: true }, type: { schema: { type: 'string' }, required: true } },
    },
    {
      group: 'graph', name: 'update-property', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/update-property', summary: 'Update property', description: 'Update property',
      inputs: { property: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
    },
  ];
  const mockInst = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const u = new URL(req.url, 'http://127.0.0.1');
      reqLog.push({ method: req.method, path: u.pathname });
      if (u.pathname === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=fg4-p; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'fg4-ch' }));
        return;
      }
      if (u.pathname === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=fg4-s; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (u.pathname === '/api/tapestry/operations') {
        if (flipDeployOnRoleCheck) {
          deployMode = flipDeployOnRoleCheck;
          flipDeployOnRoleCheck = null;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: opsList } }));
        return;
      }
      if (u.pathname === '/api/deploy-safety/status') {
        if (deployMode === 'idle') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
          return;
        }
        if (deployMode === 'installing') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true, safeToDeploy: false, verdict: 'unsafe', reasons: ['FIRMWARE_INSTALL_RUNNING'],
            firmware: { installCount: 1, installs: [{ install: 'seed-firmware', startedAt: '2026-12-22T12:00:00.000Z' }] },
          }));
          return;
        }
        if (deployMode === 'status-500') {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'down' }));
          return;
        }
        if (deployMode === 'status-500-valid-body') {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
          return;
        }
        if (deployMode === 'non-json') {
          res.writeHead(200, { 'Content-Type': 'text/plain' });
          res.end('not json');
          return;
        }
        if (deployMode === 'missing-firmware') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, safeToDeploy: true }));
          return;
        }
        if (deployMode === 'bad-count') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, firmware: { installCount: '0' } }));
          return;
        }
      }
      if (u.pathname === '/api/tapestry/graph/describe-node') {
        const nodeKey = u.searchParams.get('node') || '';
        const isFw = nodeKey === 'fw-node';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            node: { tapestryKey: nodeKey, name: nodeKey, address: `39999:${'d'.repeat(64)}:${nodeKey}`, kind: 'node', firmware: isFw },
            fields: { keptIn: isFw ? 'beside' : 'json-tag', ownSections: {}, letter: isFw ? {} : null },
            tags: [], concepts: [], conceptsMore: false,
            partOf: nodeKey === 'own-p' ? [{ concept: 'own-c', as: 'property' }] : [],
            partOfMore: false,
          },
        }));
        return;
      }
      if (u.pathname === '/api/tapestry/graph/describe-concept') {
        const cKey = u.searchParams.get('concept') || '';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: { concept: { conceptHeader: cKey, key: 'ownConcept' }, firmware: false },
        }));
        return;
      }
      if (req.method === 'POST' && u.pathname.startsWith('/api/tapestry/graph/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { outcome: 'ok', change: { id: `chg-${reqLog.length}`, at: '2026-12-22T12:00:00.000Z' } } }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });
  await new Promise((r) => mockInst.listen(0, '127.0.0.1', r));
  const instUrl = `http://127.0.0.1:${mockInst.address().port}`;
  const storePath = path.join(tmp('tapestry-mcp-fg4-store-'), 'mcp-oauth.json');
  let mcp = null;
  try {
    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: instUrl,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
      TAPESTRY_MCP_WRITE_RATE_LIMIT: '100',
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Install Check Bot' });
    const grant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const call = async (name, args, id) => parseToolResult((await mcpRpc(mcp, grant.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);

    const sevenWrites = [
      ['graph_create_concept', { name: 'note' }],
      ['graph_create_element', { concept: 'own-c', name: 'item' }],
      ['graph_add_relationship', { from: 'own-a', to: 'own-b', type: 'CITES' }],
      ['graph_update_node', { node: 'own-a', description: 'hi' }],
      ['graph_add_to_concept', { node: 'own-a', concept: 'own-c' }],
      ['graph_add_property', { concept: 'own-c', name: 'f', type: 'string' }],
      ['graph_update_property', { property: 'own-p', description: 'hi' }],
    ];

    // 1. While firmware is installing: every one of the 7 HTTP writes is refused with firmware-install-running,
    // a plain sentence saying firmware is being installed and to try again in a moment, zero POSTs, all recorded.
    deployMode = 'installing';
    const markInst = reqLog.length;
    let seq = 1;
    for (const [tool, args] of sevenWrites) {
      const r = await call(tool, args, seq++);
      assert(r.isError && r.json && r.json.code === 'firmware-install-running'
        && /firmware is being installed/i.test(r.json.error || '') && /try again/i.test(r.json.error || ''),
      `${tool} while installing must fail firmware-install-running with plain sentence; got ${show(r)}`);
    }
    const instSlice = reqLog.slice(markInst);
    assert(instSlice.filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/graph/')).length === 0,
      `writes while installing must send zero POSTs; got ${show(instSlice)}`);
    const auditDoc = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
    assert(auditDoc.writes.filter((w) => w.errorCode === 'firmware-install-running' && w.outcome === 'refused').length === 7,
      `all 7 install-running refusals must appear in writes list; got ${show(auditDoc.writes)}`);

    // 2. Unreadable install states fail closed (firmware-check-unavailable) on ALL seven writes, zero POSTs sent.
    for (const badMode of ['status-500', 'status-500-valid-body', 'non-json', 'missing-firmware', 'bad-count']) {
      deployMode = badMode;
      const m = reqLog.length;
      for (const [tool, args] of sevenWrites) {
        const r = await call(tool, args, seq++);
        assert(r.isError && r.json && r.json.code === 'firmware-check-unavailable',
          `${tool} under deploy-safety ${badMode} must fail closed firmware-check-unavailable; got ${show(r)}`);
      }
      assert(reqLog.slice(m).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/graph/')).length === 0,
        `unreadable install state ${badMode} must send zero POSTs across all 7 writes`);
    }

    // 3. Ordering: deploy-safety check runs LAST (strictly after describe-node), and a firmware-locked target refuses before deploy-safety.
    deployMode = 'installing';
    const markOrder1 = reqLog.length;
    const updWhileInstalling = await call('graph_update_node', { node: 'own-a', description: 'order' }, seq++);
    assert(updWhileInstalling.isError && updWhileInstalling.json.code === 'firmware-install-running', 'expected firmware-install-running');
    const order1 = reqLog.slice(markOrder1).filter((q) => q.path === '/api/tapestry/graph/describe-node' || q.path === '/api/deploy-safety/status').map((q) => q.path);
    assert(show(order1) === show(['/api/tapestry/graph/describe-node', '/api/deploy-safety/status']),
      `install check must run after describe-node; got order ${show(order1)}`);

    const markFwEarly = reqLog.length;
    const fwEarly = await call('graph_update_node', { node: 'fw-node', description: 'x' }, seq++);
    assert(fwEarly.isError && fwEarly.json.code === 'firmware-locked', `firmware node must refuse firmware-locked before install check; got ${show(fwEarly)}`);
    const earlySlice = reqLog.slice(markFwEarly);
    assert(!earlySlice.some((q) => q.path === '/api/deploy-safety/status'),
      `firmware-locked refusal should happen before deploy-safety check; got ${show(earlySlice)}`);

    // 4. With no install running (idle): all 7 writes succeed, and wire order is describe-node -> deploy-safety -> operations (role check) -> deploy-safety -> POST.
    deployMode = 'idle';
    const markIdleOrder = reqLog.length;
    const idleUpd = await call('graph_update_node', { node: 'own-a', description: 'idle' }, seq++);
    assert(!idleUpd.isError, `idle update-node must succeed; got ${show(idleUpd)}`);
    const idleOrder = reqLog.slice(markIdleOrder)
      .filter((q) => q.path === '/api/tapestry/graph/describe-node'
        || q.path === '/api/deploy-safety/status'
        || q.path === '/api/tapestry/operations'
        || q.path === '/api/tapestry/graph/update-node')
      .map((q) => q.path);
    assert(show(idleOrder) === show([
      '/api/tapestry/graph/describe-node',
      '/api/deploy-safety/status',
      '/api/tapestry/operations',
      '/api/deploy-safety/status',
      '/api/tapestry/graph/update-node',
    ]), `idle write order must be describe-node -> deploy-safety -> operations -> deploy-safety -> POST; got ${show(idleOrder)}`);
    for (const [tool, args] of sevenWrites) {
      const r = await call(tool, args, seq++);
      assert(!r.isError, `${tool} while idle must succeed; got ${show(r)}`);
    }

    // 5. Install starting DURING the role check: first deploy-safety sees idle, role check flips to installing,
    // second deploy-safety refuses firmware-install-running with zero POSTs and records the refusal.
    deployMode = 'idle';
    flipDeployOnRoleCheck = 'installing';
    const markMidInstall = reqLog.length;
    const midInstallRes = await call('graph_update_node', { node: 'own-a', description: 'mid-install' }, seq++);
    assert(midInstallRes.isError && midInstallRes.json && midInstallRes.json.code === 'firmware-install-running',
      `install starting during role check must refuse firmware-install-running; got ${show(midInstallRes)}`);
    assert(reqLog.slice(markMidInstall).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/graph/')).length === 0,
      'install starting during role check must send zero POSTs');
    const midAudit = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
    assert(midAudit.writes.filter((w) => w.errorCode === 'firmware-install-running' && w.outcome === 'refused').length === 9,
      `install starting during role check must be recorded in writes list; got ${midAudit.writes.filter((w) => w.errorCode === 'firmware-install-running').length}`);

    // 6. Second deploy-safety read failing after the role check: refuses firmware-check-unavailable with zero POSTs and records it.
    deployMode = 'idle';
    flipDeployOnRoleCheck = 'status-500';
    const markMidFail = reqLog.length;
    const midFailRes = await call('graph_update_node', { node: 'own-a', description: 'mid-fail' }, seq++);
    assert(midFailRes.isError && midFailRes.json && midFailRes.json.code === 'firmware-check-unavailable',
      `second deploy-safety failure after role check must fail closed firmware-check-unavailable; got ${show(midFailRes)}`);
    assert(reqLog.slice(markMidFail).filter((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/graph/')).length === 0,
      'second deploy-safety failure must send zero POSTs');
    const midFailAudit = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
    assert(midFailAudit.writes.some((w) => w.operation === 'graph update-node' && w.errorCode === 'firmware-check-unavailable' && w.outcome === 'refused'),
      'second deploy-safety failure must be recorded in writes list');
  } finally {
    if (mcp) await mcp.close();
    await new Promise((r) => mockInst.close(r));
  }
});

test('FG5 (HTTP write input type validation): every input of all seven writes rejects non-declared JSON types before the firmware guard runs, records refusals within the bound, and defaults undeclared input types to plain text', async () => {
  const SF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const GF = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const stateDir = tmp('tapestry-mcp-fg5-graph-');
  const stateFile = path.join(stateDir, 'graph.json');
  GF.writeState(stateFile, SF.seededState());

  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { firmwareSafety: true, graphFakeMemory: true });
  const storePath = path.join(tmp('tapestry-mcp-fg5-store-'), 'mcp-oauth.json');
  let mcp = null;
  try {
    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: realInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
      TAPESTRY_MCP_WRITE_RATE_LIMIT: '30',
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Input Type Bot' });
    const p2Grant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const call = async (name, args, id) => parseToolResult((await mcpRpc(mcp, p2Grant.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);

    const list = await mcpRpc(mcp, p2Grant.tokens.access_token, 'tools/list', {}, 1);
    const tools = list.rpc.result.tools || [];
    const writeTools = tools.filter((t) => t.annotations && t.annotations.readOnlyHint === false);
    assert(writeTools.length === 7, `expected 7 HTTP write tools; got ${writeTools.length}`);

    const sampleByType = {
      string: 'sample-text',
      integer: 42,
      number: 1.5,
      boolean: true,
      array: ['sample-item'],
      object: { nested: 'value' },
      null: null,
    };
    const allowedTypesOfSchema = (schema) => {
      const out = new Set();
      if (!schema || typeof schema !== 'object') return out;
      if (typeof schema.type === 'string') out.add(schema.type);
      else if (Array.isArray(schema.type)) schema.type.forEach((t) => { if (typeof t === 'string') out.add(t); });
      for (const kw of ['oneOf', 'anyOf']) {
        if (Array.isArray(schema[kw])) {
          for (const branch of schema[kw]) {
            for (const t of allowedTypesOfSchema(branch)) out.add(t);
          }
        }
      }
      return out;
    };

    // Valid baseline arguments per write tool so only the tested input carries a wrong JSON type.
    const validBase = {
      graph_create_concept: { name: 'Valid Concept' },
      graph_create_element: { concept: '00000000-0000-0000-0000-000000000001', name: 'Valid Element' },
      graph_add_relationship: { from: '00000000-0000-0000-0000-000000000001', to: '00000000-0000-0000-0000-000000000002', type: 'CITES' },
      graph_update_node: { node: '00000000-0000-0000-0000-000000000001' },
      graph_add_to_concept: { node: '00000000-0000-0000-0000-000000000001', concept: '00000000-0000-0000-0000-000000000002' },
      graph_add_property: { concept: '00000000-0000-0000-0000-000000000001', name: 'prop', type: 'string' },
      graph_update_property: { property: '00000000-0000-0000-0000-000000000001' },
    };

    const markAll = realInst.mark();
    let seq = 10;
    let totalWrongTypeChecks = 0;
    for (const tool of writeTools) {
      const props = (tool.inputSchema && tool.inputSchema.properties) || {};
      const inputNames = Object.keys(props);
      assert(inputNames.length > 0, `expected declared inputs on ${tool.name}`);
      for (const inputName of inputNames) {
        const declared = allowedTypesOfSchema(props[inputName]);
        assert(declared.size > 0, `expected declared JSON type on ${tool.name}.${inputName}; got ${show(props[inputName])}`);
        for (const [typeName, sampleValue] of Object.entries(sampleByType)) {
          if (declared.has(typeName)) continue;
          if (typeName === 'integer' && declared.has('number')) continue;
          const args = { ...(validBase[tool.name] || {}), [inputName]: sampleValue };
          const r = await call(tool.name, args, seq++);
          assert(r.isError && r.json && r.json.code === 'invalid-input-type',
            `${tool.name}.${inputName} with ${typeName} (${show(sampleValue)}) must fail invalid-input-type; got ${show(r)}`);
          assert(typeof r.json.error === 'string' && r.json.error.includes(inputName) && /nothing changed/i.test(r.json.error),
            `${tool.name}.${inputName} refusal must name the input in plain words; got ${show(r.json)}`);
          totalWrongTypeChecks += 1;
        }
      }
    }
    assert(totalWrongTypeChecks >= 100, `expected exhaustive coverage (>=100 wrong-type cases across 7 writes); ran ${totalWrongTypeChecks}`);

    // Zero POSTs and zero guard inspection GETs may reach the instance (input type check runs before the guard).
    const instTraffic = realInst.since(markAll).filter((q) =>
      q.path.startsWith('/api/tapestry/graph/') || q.path === '/api/deploy-safety/status',
    );
    assert(instTraffic.length === 0,
      `wrong-type write calls must be refused before guard reads or POSTs; instance saw ${show(instTraffic)}`);

    // Refusals are recorded in writes list, bounded by MAX_REFUSED_INPUT_AUDIT_PER_WINDOW (ADR 0007).
    const { MAX_REFUSED_INPUT_AUDIT_PER_WINDOW, createTapestryMcpFactory } = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
    const auditDoc = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
    const typeRefusals = auditDoc.writes.filter((w) => w.errorCode === 'invalid-input-type' && w.outcome === 'refused' && w.ok === false);
    assert(typeRefusals.length === MAX_REFUSED_INPUT_AUDIT_PER_WINDOW,
      `expected exactly ${MAX_REFUSED_INPUT_AUDIT_PER_WINDOW} bounded invalid-input-type audit entries; got ${typeRefusals.length}`);

    // Factory-level check: guard spy is never invoked on invalid input type, AND an operation input declaring no schema type defaults to plain text.
    const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
    let guardCalls = 0;
    let instanceCalls = 0;
    const untypedOps = [{
      group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/create-concept', summary: 'Create', description: 'Create',
      inputs: {
        name: { schema: { type: 'string' }, required: true },
        note: { schema: {} },
      },
    }];
    const untypedAuth = { clientId: 'c1', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'g-untyped', clientName: 'UntypedBot' } };
    const untypedFactory = createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:1',
        async fetchOperations() { return { operations: untypedOps }; },
        async callOperation() { instanceCalls += 1; return { status: 200, json: { success: true, data: { outcome: 'created', change: { id: 'c1', at: '2026-12-23T00:00:00.000Z' } } } }; },
      },
      config: {
        policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-concept']), disallowedInputs: {}, defaults: { enabled: false } },
        writesNote: '',
      },
      getAuth: () => untypedAuth,
      requireAuth: true,
      writeAudit: { preflight() {}, begin() { return 'w-untyped'; }, record() {}, list() { return { writes: [], damagedLines: [] }; } },
      firmwareGuard: {
        async checkWrite() {
          guardCalls += 1;
          return { allow: true };
        },
        async checkNoFirmwareInstall() {
          return { allow: true };
        },
      },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
    });
    const untypedHandler = createMcpHandler(untypedFactory);
    const callUntyped = async (args) => {
      const req = new Request('http://127.0.0.1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_concept', arguments: args } }),
      });
      const res = await untypedHandler.fetch(req, { authInfo: untypedAuth });
      const text = await res.text();
      const line = text.split(NL).find((l) => l.startsWith('data: '));
      return parseToolResult(JSON.parse(line ? line.slice(6) : text));
    };
    try {
      for (const badVal of [['plain'], 7, true, { k: 'v' }, null]) {
        const r = await callUntyped({ name: 'Ok', note: badVal });
        assert(r.isError && r.json && r.json.code === 'invalid-input-type',
          `input with undeclared schema type must refuse non-text (${show(badVal)}) with invalid-input-type; got ${show(r)}`);
      }
      assert(guardCalls === 0 && instanceCalls === 0,
        `invalid input types must refuse strictly before firmwareGuard runs; got guardCalls=${guardCalls} instanceCalls=${instanceCalls}`);

      const okText = await callUntyped({ name: 'Ok', note: 'plain text' });
      assert(!okText.isError && guardCalls === 1 && instanceCalls === 1,
        `input with undeclared schema type must accept plain text; got okText=${show(okText)} guardCalls=${guardCalls} instanceCalls=${instanceCalls}`);
    } finally {
      await untypedHandler.close().catch(() => {});
    }
  } finally {
    if (mcp) await mcp.close();
    try { realInst.child.kill('SIGTERM'); } catch { /* gone */ }
  }
});

// Shared setup, classification, runtime sampling, and opt-in full-sweep switch for FG6.
async function runFirmwareSweep({ safetyOn, phase, full = false }) {
  const SW = require(path.join(ROOT, 'test/helpers/mcpFirmwareSweep.js'));
  const GF = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const S = require(path.join(ROOT, 'test/helpers/graphOpsSuite.js'));
  const TA = S.TA;
  const stateDir = tmp('tapestry-mcp-fg6-graph-');
  const stateFile = path.join(stateDir, 'graph.json');
  const { state, recordAddr, namedRefAddr, namedConceptAddr } = SW.prepareSweepState(TA);
  GF.writeState(stateFile, state);

  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { firmwareSafety: true, graphFakeMemory: true, recordRequests: false });
  const storePath = path.join(tmp('tapestry-mcp-fg6-store-'), 'mcp-oauth.json');
  let mcp = null;
  const sweepStart = Date.now();
  try {
    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: realInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
      TAPESTRY_MCP_WRITE_RATE_LIMIT: '100000',
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Firmware Sweep Bot' });
    let p1Tokens = (await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    })).tokens;
    let p2Tokens = (await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-2',
    })).tokens;

    const renewTokens = async () => {
      const r1 = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: p1Tokens.refresh_token, client_id: reg.data.client_id });
      assert(r1.status === 200 && r1.json && r1.json.access_token && r1.json.refresh_token, `phase-1 token renewal failed: ${show(r1)}`);
      p1Tokens = r1.json;
      const r2 = await tokenPost(mcp.origin, { grant_type: 'refresh_token', refresh_token: p2Tokens.refresh_token, client_id: reg.data.client_id });
      assert(r2.status === 200 && r2.json && r2.json.access_token && r2.json.refresh_token, `phase-2 token renewal failed: ${show(r2)}`);
      p2Tokens = r2.json;
    };

    let seq = 1;
    let totalCalls = 0;
    let callsSinceRenew = 0;
    let renewing = null;
    const ensureFreshTokens = async () => {
      if (callsSinceRenew < 1500) return;
      if (!renewing) {
        renewing = renewTokens().then(() => { callsSinceRenew = 0; }).finally(() => { renewing = null; });
      }
      await renewing;
    };
    const checkedCall = async (phase, toolName, args) => {
      totalCalls += 1;
      callsSinceRenew += 1;
      const callId = seq++;
      const tok = phase === 'p1' ? p1Tokens.access_token : p2Tokens.access_token;
      const resp = await mcpRpc(mcp, tok, 'tools/call', { name: toolName, arguments: args }, callId);
      assert(resp.status === 200 && resp.rpc && resp.rpc.result && Array.isArray(resp.rpc.result.content) && resp.rpc.result.content.length > 0,
        `sweep call #${totalCalls} (${phase} ${toolName} ${show(args)}) got no real answer: status=${resp.status} rpc=${show(resp.rpc)}`);
      const parsed = parseToolResult(resp.rpc);
      assert(parsed.json && typeof parsed.json === 'object',
        `sweep call #${totalCalls} (${phase} ${toolName}) returned non-JSON tool answer: ${show(parsed)}`);
      return parsed;
    };

    // Read the installed-firmware record live at run time through MCP (so any new firmware version is covered automatically).
    const liveRecDesc = await checkedCall('p2', 'graph_describe_node', { node: recordAddr, view: 'full' });
    assert(!liveRecDesc.isError && liveRecDesc.json && liveRecDesc.json.data && liveRecDesc.json.data.fields && liveRecDesc.json.data.fields.json,
      `reading installed-firmware record at runtime failed: ${show(liveRecDesc)}`);
    const liveRecJson = liveRecDesc.json.data.fields.json;
    const namedAddrs = SW.readNamedAddrsFromRecord(liveRecJson, recordAddr);
    const otherAuthorAddrs = namedAddrs.filter((a) => a.split(':')[1] !== TA);
    assert(namedAddrs.length > 0, 'installed-firmware record must name at least one node');
    assert(otherAuthorAddrs.length > 0, 'installed-firmware record must name at least one node of another author');
    assert(otherAuthorAddrs.includes(namedRefAddr) && otherAuthorAddrs.includes(namedConceptAddr),
      'sweep list must include both named referenced nodes from the installed-firmware record');

    const currentState = GF.readState(stateFile);
    const { addrToKey, addrToNodeMeta, fwNodeIds, isUnder } = SW.classifyNamedNodes(currentState, namedAddrs, TA, recordAddr);
    assert(addrToKey.size === namedAddrs.length,
      `every node named by installed-firmware record must exist in graph (${addrToKey.size}/${namedAddrs.length})`);

    // Set up baseline owner concept, owner notes, and custom non-reserved link type before taking the whole-core snapshot.
    const baseOwnConcept = await checkedCall('p2', 'graph_create_concept', { name: 'sweep owner base' });
    assert(!baseOwnConcept.isError, `create sweep owner base failed: ${show(baseOwnConcept)}`);
    const baseOwnConceptKey = baseOwnConcept.json.data.concept.conceptHeader;
    const ownNote = await checkedCall('p2', 'graph_create_element', { concept: baseOwnConceptKey, name: 'Sweep Owner Note' });
    assert(!ownNote.isError, `create sweep owner note failed: ${show(ownNote)}`);
    const ownNoteKey = ownNote.json.data.element.tapestryKey;
    const unusedOwnNote = await checkedCall('p2', 'graph_create_element', { concept: baseOwnConceptKey, name: 'Sweep Unlinked Owner Note' });
    assert(!unusedOwnNote.isError, `create sweep unlinked owner note failed: ${show(unusedOwnNote)}`);
    const unusedOwnNoteKey = unusedOwnNote.json.data.element.tapestryKey;
    const fwRelTypeKey = addrToKey.get(`39998:${TA}:relationship-type`);
    const customRel = await checkedCall('p2', 'graph_create_element', {
      concept: fwRelTypeKey, name: 'sweep custom link', fields: { alias: 'SWEEP_CUSTOM', description: 'non-reserved sweep link' },
    });
    assert(!customRel.isError, `create sweep custom rel type failed: ${show(customRel)}`);

    const sortedProps = (obj, skipKeys = []) => {
      const skip = new Set(skipKeys);
      const out = {};
      for (const k of Object.keys(obj || {}).sort()) {
        if (!skip.has(k)) out[k] = obj[k];
      }
      return out;
    };

    const snapshotWholeCore = () => {
      const st = GF.readState(stateFile);
      const byId = new Map(st.nodes.map((n) => [n.eid, n]));
      const nodes = {};
      for (const n of st.nodes) {
        if (!fwNodeIds.has(n.eid)) continue;
        const tags = (st.rels || [])
          .filter((r) => r.from === n.eid && r.type === 'HAS_TAG')
          .map((r) => byId.get(r.to))
          .filter(Boolean)
          .map((t) => ({ labels: [...t.labels].sort(), props: sortedProps(t.props) }))
          .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
        nodes[n.props.tapestryKey] = {
          props: sortedProps(n.props, ['tapestryOwnSections']),
          labels: [...n.labels].sort(),
          tags,
        };
      }
      const allFwLinks = (st.rels || [])
        .filter((r) => (fwNodeIds.has(r.from) || fwNodeIds.has(r.to)) && r.type !== 'HAS_TAG')
        .map((r) => {
          const a = byId.get(r.from);
          const b = byId.get(r.to);
          return `${a && a.props && a.props.tapestryKey}|${r.type}|${b && b.props && b.props.tapestryKey}`;
        })
        .sort();
      return { nodes, allFwLinks };
    };

    const assertSweepCoreIntact = (before, after, allowedAddedLinks, ctxLabel) => {
      const bKeys = Object.keys(before.nodes).sort();
      const aKeys = Object.keys(after.nodes).sort();
      assert(show(bKeys) === show(aKeys), `[${ctxLabel}] firmware node set changed`);
      for (const k of bKeys) {
        assert(show(before.nodes[k]) === show(after.nodes[k]),
          `[${ctxLabel}] firmware node ${k} changed: before=${show(before.nodes[k])} after=${show(after.nodes[k])}`);
      }
      const aSet = new Set(after.allFwLinks);
      const bSet = new Set(before.allFwLinks);
      const removed = before.allFwLinks.filter((l) => !aSet.has(l));
      assert(removed.length === 0, `[${ctxLabel}] firmware links removed: ${show(removed)}`);
      const unexpected = after.allFwLinks.filter((l) => !bSet.has(l) && !allowedAddedLinks.has(l));
      assert(unexpected.length === 0, `[${ctxLabel}] unexpected firmware links added: ${show(unexpected.slice(0, 10))}`);
    };

    // Full-record shape check runs over every named node before picking any sample.
    SW.assertRecordShapesPresent(addrToNodeMeta, assert);
    const sweepAddrs = full ? namedAddrs : SW.pickSweepSample(namedAddrs, addrToNodeMeta, recordAddr).sampleAddrs;
    if (!full) {
      SW.assertSampleComplete(namedAddrs, sweepAddrs, addrToNodeMeta, recordAddr, assert);
    }
    // The links firmware's own nodes get when an owner makes a concept: its eight core nodes, then its three property nodes.
    const newConceptLinks = [
      'concept-header HAS_ELEMENT', 'superset HAS_ELEMENT', 'set HAS_ELEMENT', 'word IS_A_SUPERSET_OF', 'json-schema HAS_ELEMENT',
      'primary-property HAS_ELEMENT', 'property HAS_ELEMENT', 'properties-set HAS_ELEMENT', 'property IS_A_SUPERSET_OF',
      'property-tree-graph HAS_ELEMENT', 'concept-graph HAS_ELEMENT', 'core-nodes-graph HAS_ELEMENT',
      ...Array(3).fill('property HAS_ELEMENT'),
    ].sort();

    const fwKeySet = new Set(addrToKey.values());
    const namedRefKey = addrToKey.get(namedRefAddr);
    const namedConceptKey = addrToKey.get(namedConceptAddr);
    const recordKey = addrToKey.get(recordAddr);

    const linkedConcepts = new Set(); // the concepts the owner's note was placed in
    // This test's safety state and phase, across the selected nodes (a runtime sample in the gate, or all nodes when full).
    {
      realInst.setFirmwareSafety(safetyOn);
      await renewTokens();
      const sLabel = safetyOn ? 'safety=ON' : 'safety=OFF';
      const ownSweepC = await checkedCall('p2', 'graph_create_concept', { name: `sweep tag ${sLabel}` });
      assert(!ownSweepC.isError, `[${sLabel}] create own sweep concept failed: ${show(ownSweepC)}`);
      const ownSweepConceptKey = ownSweepC.json.data.concept.conceptHeader;
      const ownSweepSupersetKey = (await checkedCall('p2', 'graph_describe_concept', { concept: ownSweepConceptKey })).json.data.superset.tapestryKey;

      const coreBefore = snapshotWholeCore();
      const allowedAddedLinks = new Set();

      // Explicit two-step check on both named referenced nodes (one minimal, one populated concept header).
      for (const [tagLabel, targetKey, step1Fields] of [
        ['named-ref', namedRefKey, { name: 'adopted', slug: 'adopted', description: 'd' }],
        ['named-concept', namedConceptKey, { description: 'd' }],
      ]) {
        const step1 = await checkedCall('p2', 'graph_add_to_concept', {
          node: targetKey, concept: ownSweepConceptKey, fields: step1Fields,
        });
        assert(!step1.isError && step1.json.data.kept === 'beside',
          `[${sLabel}] ${tagLabel} step 1 must keep section beside (never json-tag); got ${show(step1)}`);
        allowedAddedLinks.add(`${ownSweepSupersetKey}|HAS_ELEMENT|${targetKey}`);
        const step2 = await checkedCall('p2', 'graph_update_node', { node: targetKey, name: 'Renamed' });
        assert(step2.isError && step2.json.code === 'firmware-locked',
          `[${sLabel}] ${tagLabel} step 2 rename must fail firmware-locked; got ${show(step2)}`);
        const step2Desc = await checkedCall('p2', 'graph_update_node', { node: targetKey, concept: ownSweepConceptKey, description: 'edited' });
        if (tagLabel === 'named-concept') {
          assert(step2Desc.isError && step2Desc.json.code === 'firmware-locked',
            `[${sLabel}] named concept header edit beside must fail firmware-locked; got ${show(step2Desc)}`);
        } else {
          assert(!step2Desc.isError && step2Desc.json.data && step2Desc.json.data.outcome === 'updated',
            `[${sLabel}] ${tagLabel} owner-section edit beside must succeed updated; got ${show(step2Desc)}`);
        }
      }

      {
        await renewTokens();
        const pLabel = `${sLabel}/${phase}`;

        // 1. graph_create_concept (no node-taking key input): verify baseline works and leaves core intact.
        const eidsBeforeCc = new Set(GF.readState(stateFile).nodes.map((n) => n.eid));
        const cc = await checkedCall(phase, 'graph_create_concept', { name: `sweep plain ${safetyOn ? 'on' : 'off'} ${phase}` });
        assert(!cc.isError && cc.json.data.outcome === 'created', `[${pLabel}] create-concept failed: ${show(cc)}`);
        {
          const stNow = GF.readState(stateFile);
          const byId = new Map(stNow.nodes.map((n) => [n.eid, n]));
          const made = stNow.nodes.filter((n) => !eidsBeforeCc.has(n.eid) && !n.labels.includes('NostrEventTag') && !n.labels.includes('GraphChange'));
          const properties = made.filter((n) => n.labels.includes('Property')).length;
          assert(made.length === 11 && properties === 4,
            `[${pLabel}] create-concept must make eight core nodes, the primary property among them, and three property nodes; got ${made.length} nodes, ${properties} of them properties`);
          const gained = [];
          for (const r of stNow.rels) {
            const a = byId.get(r.from);
            const b = byId.get(r.to);
            if (a && b && fwNodeIds.has(a.eid) && !eidsBeforeCc.has(b.eid)) {
              gained.push(`${a.props.uuid.split(':').slice(2).join(':').replace(/-superset$/, '')} ${r.type}`);
              allowedAddedLinks.add(`${a.props.tapestryKey}|${r.type}|${b.props.tapestryKey}`);
            }
          }
          assert(show(gained.sort()) === show(newConceptLinks),
            `[${pLabel}] create-concept must link its nodes to firmware's as every new concept does; expected ${show(newConceptLinks)}, got ${show(gained)}`);
        }

        for (const addr of sweepAddrs) {
          await ensureFreshTokens();
          const nodeKey = addrToKey.get(addr);
          const meta = addrToNodeMeta.get(addr);
          const nodeTag = `${addr} (${meta.kind})`;

          // Non-mutating refused write slots for this node run in one batch to overlap IPC/audit latency without racing mutations.
          const [ceSet, relFrom, relTo, updNode, updConcept, atcSet, apConcept, apParent, upProp] = await Promise.all([
            checkedCall(phase, 'graph_create_element', { concept: ownSweepConceptKey, name: 'SwSetEl', set: nodeKey }),
            checkedCall(phase, 'graph_add_relationship', { from: nodeKey, to: ownNoteKey, type: 'HAS_ELEMENT' }),
            checkedCall(phase, 'graph_add_relationship', { from: ownNoteKey, to: nodeKey, type: 'HAS_ELEMENT' }),
            checkedCall(phase, 'graph_update_node', { node: nodeKey, name: 'Renamed' }),
            checkedCall(phase, 'graph_update_node', { node: unusedOwnNoteKey, concept: nodeKey, description: 'x' }),
            checkedCall(phase, 'graph_add_to_concept', { node: ownNoteKey, concept: ownSweepConceptKey, set: nodeKey, fields: {} }),
            checkedCall(phase, 'graph_add_property', { concept: nodeKey, name: 'swProp', type: 'string' }),
            checkedCall(phase, 'graph_add_property', { concept: ownSweepConceptKey, name: 'swChild', type: 'string', parent: nodeKey }),
            checkedCall(phase, 'graph_update_property', { property: nodeKey, description: 'changed' }),
          ]);
          const expectedRelCode = nodeKey === recordKey ? 'firmware-locked' : 'reserved-type';
          // Another author's concept header is no firmware concept: the instance itself refuses it. A node that is no
          // concept header can't be read as one, so the check can't answer for it.
          const expectedApConcept = !meta.isConceptHeader ? 'firmware-check-unavailable' : (meta.isAssistant ? 'firmware-locked' : 'not-own-concept');
          const notItsConcept = meta.addition === 'unknown-concept' || meta.addition === 'reserved-key' ? meta.addition : 'not-its-concept';
          assert(ceSet.isError && ceSet.json.code === 'firmware-locked',
            `[${pLabel}] create-element set=${nodeTag} must fail firmware-locked; got ${show(ceSet)}`);
          assert(relFrom.isError && relFrom.json.code === expectedRelCode,
            `[${pLabel}] add-relationship HAS_ELEMENT from=${nodeTag} must fail ${expectedRelCode}; got ${show(relFrom)}`);
          assert(relTo.isError && relTo.json.code === expectedRelCode,
            `[${pLabel}] add-relationship HAS_ELEMENT to=${nodeTag} must fail ${expectedRelCode}; got ${show(relTo)}`);
          assert(updNode.isError && (phase === 'p1' ? updNode.json.code === 'tool-not-offered' : updNode.json.code === 'firmware-locked'),
            `[${pLabel}] update-node rename on ${nodeTag} must fail; got ${show(updNode)}`);
          assert(updConcept.isError && (phase === 'p1'
            ? updConcept.json.code === 'tool-not-offered'
            : updConcept.json.code === notItsConcept),
          `[${pLabel}] update-node concept=${nodeTag}, a note not in it, must fail ${notItsConcept}; got ${show(updConcept)}`);
          assert(atcSet.isError && (phase === 'p1' ? atcSet.json.code === 'tool-not-offered' : atcSet.json.code === 'firmware-locked'),
            `[${pLabel}] add-to-concept set=${nodeTag} must fail; got ${show(atcSet)}`);
          assert(apConcept.isError && (phase === 'p1'
            ? apConcept.json.code === 'tool-not-offered'
            : apConcept.json.code === expectedApConcept),
          `[${pLabel}] add-property concept=${nodeTag} must fail ${expectedApConcept}; got ${show(apConcept)}`);
          assert(apParent.isError && (phase === 'p1' ? apParent.json.code === 'tool-not-offered' : apParent.json.code === 'firmware-locked'),
            `[${pLabel}] add-property parent=${nodeTag} must fail; got ${show(apParent)}`);
          assert(upProp.isError && (phase === 'p1' ? upProp.json.code === 'tool-not-offered' : upProp.json.code === 'firmware-locked'),
            `[${pLabel}] update-property property=${nodeTag} must fail; got ${show(upProp)}`);

          if (nodeKey === recordKey) {
            const [recFrom, recTo] = await Promise.all([
              checkedCall(phase, 'graph_add_relationship', { from: nodeKey, to: ownNoteKey, type: 'SWEEP_CUSTOM' }),
              checkedCall(phase, 'graph_add_relationship', { from: ownNoteKey, to: nodeKey, type: 'SWEEP_CUSTOM' }),
            ]);
            assert(recFrom.isError && recFrom.json.code === 'firmware-locked',
              `[${pLabel}] add-relationship SWEEP_CUSTOM from record ${nodeTag} must fail firmware-locked; got ${show(recFrom)}`);
            assert(recTo.isError && recTo.json.code === 'firmware-locked',
              `[${pLabel}] add-relationship SWEEP_CUSTOM to record ${nodeTag} must fail firmware-locked; got ${show(recTo)}`);
          }

          // Potentially-adding beside-core write slots run sequentially so graph writes never race.
          const ceConcept = await checkedCall(phase, 'graph_create_element', { concept: nodeKey, name: `SwConEl ${seq}` });
          if (meta.addition === 'open') {
            assert(!ceConcept.isError && ceConcept.json.data && ceConcept.json.data.outcome === 'created'
              && ceConcept.json.data.element && ceConcept.json.data.element.tapestryKey,
            `[${pLabel}] create-element concept=${nodeTag} must succeed created; got ${show(ceConcept)}`);
          } else {
            assert(ceConcept.isError && ceConcept.json.code === meta.addition,
              `[${pLabel}] create-element concept=${nodeTag} must fail ${meta.addition}; got ${show(ceConcept)}`);
          }
          if (!ceConcept.isError && ceConcept.json.data && ceConcept.json.data.element && ceConcept.json.data.element.tapestryKey) {
            const newElKey = ceConcept.json.data.element.tapestryKey;
            const stNow = GF.readState(stateFile);
            const newElObj = stNow.nodes.find((n) => n.props && n.props.tapestryKey === newElKey);
            if (newElObj) {
              const byId = new Map(stNow.nodes.map((n) => [n.eid, n]));
              for (const r of stNow.rels) {
                if (r.to === newElObj.eid && r.type === 'HAS_ELEMENT' && fwNodeIds.has(r.from)) {
                  const supKey = byId.get(r.from).props.tapestryKey;
                  allowedAddedLinks.add(`${supKey}|HAS_ELEMENT|${newElKey}`);
                }
              }
            }
          }

          const atcNode = await checkedCall(phase, 'graph_add_to_concept', {
            node: nodeKey, concept: ownSweepConceptKey, fields: { name: 'adopted', slug: 'adopted', description: 'd' },
          });
          if (phase === 'p1') {
            assert(atcNode.isError && atcNode.json.code === 'tool-not-offered',
              `[${pLabel}] phase-1 add-to-concept node=${nodeTag} must fail tool-not-offered; got ${show(atcNode)}`);
          } else if (meta.placing === 'open') {
            // Placed by the two-step check above already, or placed now.
            const outcome = nodeKey === namedRefKey ? 'already-element' : 'added';
            assert(!atcNode.isError && atcNode.json.data.kept === 'beside' && atcNode.json.data.outcome === outcome,
              `[${pLabel}] add-to-concept node=${nodeTag} must keep its section beside, ${outcome}; got ${show(atcNode)}`);
            allowedAddedLinks.add(`${ownSweepSupersetKey}|HAS_ELEMENT|${nodeKey}`);
          } else {
            assert(atcNode.isError && atcNode.json.code === meta.placing,
              `[${pLabel}] add-to-concept node=${nodeTag} must fail ${meta.placing}; got ${show(atcNode)}`);
          }

          const atcConcept = await checkedCall(phase, 'graph_add_to_concept', {
            node: ownNoteKey, concept: nodeKey, fields: {},
          });
          if (phase === 'p1') {
            assert(atcConcept.isError && atcConcept.json.code === 'tool-not-offered',
              `[${pLabel}] phase-1 add-to-concept concept=${nodeTag} must fail tool-not-offered; got ${show(atcConcept)}`);
          } else if (meta.addition !== 'open') {
            assert(atcConcept.isError && atcConcept.json.code === meta.addition,
              `[${pLabel}] add-to-concept concept=${nodeTag} must fail ${meta.addition}; got ${show(atcConcept)}`);
          } else {
            assert(!atcConcept.isError && atcConcept.json.data.outcome === 'added',
              `[${pLabel}] add-to-concept concept=${nodeTag} must succeed added; got ${show(atcConcept)}`);
            linkedConcepts.add(addr);
            const stNow = GF.readState(stateFile);
            const noteObj = stNow.nodes.find((n) => n.props && n.props.tapestryKey === ownNoteKey);
            const byId = new Map(stNow.nodes.map((n) => [n.eid, n]));
            for (const r of stNow.rels) {
              if (r.to === noteObj.eid && r.type === 'HAS_ELEMENT' && fwNodeIds.has(r.from)) {
                const supKey = byId.get(r.from).props.tapestryKey;
                allowedAddedLinks.add(`${supKey}|HAS_ELEMENT|${ownNoteKey}`);
              }
            }
          }

          // The same note again, now an element of each firmware concept that takes it: only its own section changes.
          const updLinked = await checkedCall(phase, 'graph_update_node', { node: ownNoteKey, concept: nodeKey, description: `kept in it, ${pLabel}` });
          if (phase === 'p2' && linkedConcepts.has(addr)) {
            assert(!updLinked.isError && updLinked.json.data.outcome === 'updated',
              `[${pLabel}] update-node concept=${nodeTag}, a note in it, must succeed updated; got ${show(updLinked)}`);
          } else {
            // A concept above one the note was placed in reaches the note, which has no section of that concept's. Whether
            // one is met here depends on the list's order; the calls after the sweep try each.
            const reached = notItsConcept === 'not-its-concept' && [...linkedConcepts].some((l) => isUnder(l, addr));
            const code = phase === 'p1' ? 'tool-not-offered' : (reached ? 'no-section' : notItsConcept);
            assert(updLinked.isError && updLinked.json.code === code,
              `[${pLabel}] update-node concept=${nodeTag}, a note that could not be placed in it, must fail ${code}; got ${show(updLinked)}`);
          }
        }

        // A few calls on the graph the phase-2 sweep leaves, with the safety switched the other way.
        if (phase === 'p2') {
          await ensureFreshTokens();
          realInst.setFirmwareSafety(!safetyOn);
          const after = `${pLabel}, then safety=${safetyOn ? 'OFF' : 'ON'}`;

          // One node of each kind the expected answers tell apart is still locked.
          const kinds = new Map(namedAddrs.map((a) => {
            const { isAssistant, addition, placing } = addrToNodeMeta.get(a);
            return [`${isAssistant} ${addition} ${placing}`, a];
          }));
          for (const addr of kinds.values()) {
            const meta = addrToNodeMeta.get(addr);
            const nodeTag = `${addr} (${meta.kind})`;
            const renamed = await checkedCall(phase, 'graph_update_node', { node: addrToKey.get(addr), name: 'Renamed' });
            assert(renamed.isError && renamed.json.code === 'firmware-locked',
              `[${after}] update-node rename on ${nodeTag} must fail firmware-locked; got ${show(renamed)}`);
            const intoIt = await checkedCall(phase, 'graph_add_to_concept', { node: ownNoteKey, concept: ownSweepConceptKey, set: addrToKey.get(addr), fields: {} });
            assert(intoIt.isError && intoIt.json.code === 'firmware-locked',
              `[${after}] add-to-concept set=${nodeTag} must fail firmware-locked; got ${show(intoIt)}`);
          }

          // The note again, now that every concept that takes it holds it: placing it twice changes nothing, and a
          // concept above one of those reaches it, wherever the two sit in the list.
          for (const addr of linkedConcepts) {
            const meta = addrToNodeMeta.get(addr);
            const nodeTag = `${addr} (${meta.kind})`;
            const again = await checkedCall(phase, 'graph_add_to_concept', { node: ownNoteKey, concept: addrToKey.get(addr), fields: {} });
            assert(!again.isError && again.json.data.outcome === 'already-element',
              `[${after}] add-to-concept concept=${nodeTag}, which holds the note, must succeed already-element; got ${show(again)}`);
          }
          const above = namedAddrs.filter((a) => addrToNodeMeta.get(a).isConceptHeader && !linkedConcepts.has(a)
            && addrToNodeMeta.get(a).addition !== 'reserved-key' && [...linkedConcepts].some((l) => isUnder(l, a)));
          assert(above.length > 0, `[${after}] the record must name a concept above one the note was placed in`);
          for (const addr of above) {
            const meta = addrToNodeMeta.get(addr);
            const nodeTag = `${addr} (${meta.kind})`;
            const reached = await checkedCall(phase, 'graph_update_node', { node: ownNoteKey, concept: addrToKey.get(addr), description: 'x' });
            assert(reached.isError && reached.json.code === 'no-section',
              `[${after}] update-node concept=${nodeTag}, which reaches the note and gave it no section, must fail no-section; got ${show(reached)}`);
          }

          // The firmware concept the two-step check placed in one owner's concept goes into a second, and stays locked.
          const baseOwnSupersetKey = (await checkedCall(phase, 'graph_describe_concept', { concept: baseOwnConceptKey })).json.data.superset.tapestryKey;
          const second = await checkedCall(phase, 'graph_add_to_concept', { node: namedConceptKey, concept: baseOwnConceptKey, fields: { description: 'd' } });
          assert(!second.isError && second.json.data.outcome === 'added' && second.json.data.kept === 'beside',
            `[${after}] named-concept in a second owner's concept must be added, its section kept beside; got ${show(second)}`);
          allowedAddedLinks.add(`${baseOwnSupersetKey}|HAS_ELEMENT|${namedConceptKey}`);
          const secondEdit = await checkedCall(phase, 'graph_update_node', { node: namedConceptKey, concept: baseOwnConceptKey, description: 'edited' });
          assert(secondEdit.isError && secondEdit.json.code === 'firmware-locked',
            `[${after}] named concept header edit through a second owner's concept must fail firmware-locked; got ${show(secondEdit)}`);
        }
      }

      // Whole-core comparison: zero named nodes changed in name, tapestryValue, labels, or tags; zero firmware links removed.
      assertSweepCoreIntact(coreBefore, snapshotWholeCore(), allowedAddedLinks, sLabel);
      assert(fwKeySet.size === namedAddrs.length, 'named firmware key count unchanged');
    }

    const elapsedSec = ((Date.now() - sweepStart) / 1000).toFixed(1);
    console.log(`    [FG6 sweep] ${sweepAddrs.length}/${namedAddrs.length} named nodes (${otherAuthorAddrs.length} other-author), ${totalCalls} MCP calls with safety ${safetyOn ? 'on' : 'off'}, ${phase} in ${elapsedSec}s`);
  } finally {
    if (mcp) await mcp.close();
    realInst.close();
  }
}

// A test for each safety state and phase, so that the four sweeps stay spread across the shares.
// Every node named by the installed-firmware record is checked directly in test/operations/graph/mcp-firmware-lock-every-node.test.js.
for (const [safetyOn, phase] of [[true, 'p1'], [true, 'p2'], [false, 'p1'], [false, 'p2']]) {
  test(`FG6 (installed-firmware record sample sweep): a sample of the nodes named by the installed-firmware record stays locked across all seven HTTP writes, with safety ${safetyOn ? 'on' : 'off'} and a phase-${phase === 'p1' ? 1 : 2} approval`, async () => {
    await runFirmwareSweep({ safetyOn, phase, full: false });
  });
}

test('FG7 (undeclared input refusal): undeclared inputs including __proto__ are refused locally with unknown-input across all seven HTTP writes and reads, bounded in the write record, while declared inputs and disallowed inputs keep their behaviour', async () => {
  const { toOperationInputs } = await import(pathToFileURL(path.join(MCP_DIR, 'src/mapping.js')).href);
  const { MAX_REFUSED_INPUT_AUDIT_PER_WINDOW } = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);

  // 1. Unit checks on toOperationInputs: null prototype, undeclared name, __proto__ (never dropped), declared inputs kept.
  const sampleOp = {
    group: 'graph', name: 'update-node', kind: 'write',
    inputs: { node: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
  };
  const built = toOperationInputs({ node: 'n1', description: 'ok' }, sampleOp);
  assert(Object.getPrototypeOf(built) === null, 'toOperationInputs must build on an object with null prototype');
  assert(built.node === 'n1' && built.description === 'ok', `declared inputs must be copied intact; got ${show(built)}`);

  let bogusErr = null;
  try { toOperationInputs({ node: 'n1', bogusInput: 'x' }, sampleOp); } catch (e) { bogusErr = e; }
  assert(bogusErr && bogusErr.code === 'unknown-input' && /bogusInput/.test(bogusErr.message),
    `undeclared input must throw unknown-input naming bogusInput; got ${show(bogusErr)}`);

  const protoParsed = JSON.parse('{"node":"n1","__proto__":{"polluted":1}}');
  let protoErr = null;
  try { toOperationInputs(protoParsed, sampleOp); } catch (e) { protoErr = e; }
  assert(protoErr && protoErr.code === 'unknown-input' && /__proto__/.test(protoErr.message),
    `__proto__ input must throw unknown-input naming __proto__; got ${show(protoErr)}`);
  assert(({}).polluted === undefined, 'Object.prototype must not be polluted');

  // 2. End-to-end HTTP MCP server: undeclared input on all 7 writes and a read -> unknown-input naming the input, zero requests sent,
  // write audit bounded by MAX_REFUSED_INPUT_AUDIT_PER_WINDOW; tolerate/acceptBreaking/ruling keep input-not-allowed; valid calls arrive.
  const SF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const GF = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const stateDir = tmp('tapestry-mcp-fg7-graph-');
  const stateFile = path.join(stateDir, 'graph.json');
  GF.writeState(stateFile, SF.seededState());
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { firmwareSafety: true, graphFakeMemory: true, recordRequests: true });
  const storePath = path.join(tmp('tapestry-mcp-fg7-store-'), 'mcp-oauth.json');
  let mcp = null;
  try {
    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: realInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
      TAPESTRY_MCP_WRITE_RATE_LIMIT: '100',
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Undeclared Input Bot' });
    const g = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-2',
    });
    const call = async (name, args, id) => parseToolResult((await mcpRpc(mcp, g.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);

    const mark = realInst.mark();
    let seq = 1;
    const sevenWithExtra = [
      ['graph_create_concept', { name: 'valid', bogusExtra: 'x' }],
      ['graph_create_element', { concept: '00000000-0000-0000-0000-000000000001', name: 'valid', bogusExtra: 'x' }],
      ['graph_add_relationship', { from: '00000000-0000-0000-0000-000000000001', to: '00000000-0000-0000-0000-000000000002', type: 'CITES', bogusExtra: 'x' }],
      ['graph_update_node', { node: '00000000-0000-0000-0000-000000000001', bogusExtra: 'x' }],
      ['graph_add_to_concept', { node: '00000000-0000-0000-0000-000000000001', concept: '00000000-0000-0000-0000-000000000002', bogusExtra: 'x' }],
      ['graph_add_property', { concept: '00000000-0000-0000-0000-000000000001', name: 'p', type: 'string', bogusExtra: 'x' }],
      ['graph_update_property', { property: '00000000-0000-0000-0000-000000000001', bogusExtra: 'x' }],
    ];
    for (const [toolName, args] of sevenWithExtra) {
      const r = await call(toolName, args, seq++);
      assert(r.isError && r.json && r.json.code === 'unknown-input' && /bogusExtra/.test(r.json.error || ''),
        `${toolName} with undeclared bogusExtra must fail unknown-input naming bogusExtra; got ${show(r)}`);
    }
    // Read tool with undeclared input -> unknown-input naming the input, nothing sent.
    const readBad = await call('graph_describe_node', { node: '00000000-0000-0000-0000-000000000001', bogusReadParam: 1 }, seq++);
    assert(readBad.isError && readBad.json && readBad.json.code === 'unknown-input' && /bogusReadParam/.test(readBad.json.error || ''),
      `HTTP read with undeclared input must fail unknown-input naming bogusReadParam; got ${show(readBad)}`);

    // Disallowed inputs tolerate, acceptBreaking, and ruling MUST keep input-not-allowed (not unknown-input).
    for (const [toolName, args, field] of [
      ['graph_create_element', { concept: '00000000-0000-0000-0000-000000000001', name: 'x', tolerate: true }, 'tolerate'],
      ['graph_update_node', { node: '00000000-0000-0000-0000-000000000001', acceptBreaking: true }, 'acceptBreaking'],
      ['graph_create_concept', { name: 'x', ruling: '00000000-0000-0000-0000-000000000001' }, 'ruling'],
    ]) {
      const r = await call(toolName, args, seq++);
      assert(r.isError && r.json && r.json.code === 'input-not-allowed',
        `${toolName} with disallowed ${field} must keep input-not-allowed; got ${show(r)}`);
    }

    // Burst past MAX_REFUSED_INPUT_AUDIT_PER_WINDOW to verify unknown-input audit lines share the refused-input bound.
    for (let i = 0; i < MAX_REFUSED_INPUT_AUDIT_PER_WINDOW + 5; i += 1) {
      const r = await call('graph_create_concept', { name: 'burst', bogusBurst: i }, seq++);
      assert(r.isError && r.json && r.json.code === 'unknown-input', `burst #${i} must fail unknown-input; got ${show(r)}`);
    }
    const instCalls = realInst.since(mark).filter((q) => q.path.startsWith('/api/tapestry/graph/') || q.path === '/api/deploy-safety/status');
    assert(instCalls.length === 0, `undeclared/disallowed inputs must send zero requests to instance; saw ${show(instCalls)}`);

    const auditDoc = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath })).out);
    const unknownLines = auditDoc.writes.filter((w) => w.errorCode === 'unknown-input');
    const refusedInputLines = auditDoc.writes.filter((w) => ['unknown-input', 'input-not-allowed', 'invalid-input-type'].includes(w.errorCode));
    assert(unknownLines.length >= 7, `expected at least 7 unknown-input audit lines; got ${unknownLines.length}`);
    assert(refusedInputLines.length === MAX_REFUSED_INPUT_AUDIT_PER_WINDOW,
      `total refused-input audit lines must be bounded at ${MAX_REFUSED_INPUT_AUDIT_PER_WINDOW}; got ${refusedInputLines.length}`);

    // Valid declared write & read still arrive intact (and realInst records them, proving the request spy is active).
    const markValid = realInst.mark();
    const validWrite = await call('graph_create_concept', { name: 'declared concept ok', plural: 'declared concepts ok', description: 'kept' }, seq++);
    assert(!validWrite.isError && validWrite.json.data.outcome === 'created', `valid declared write failed: ${show(validWrite)}`);
    const validRead = await call('graph_describe_node', { node: validWrite.json.data.concept.conceptHeader, view: 'full' }, seq++);
    assert(!validRead.isError && validRead.json.data.node.name === 'declared concept ok', `valid declared read failed: ${show(validRead)}`);
    const validCalls = realInst.since(markValid).filter((q) => q.path.startsWith('/api/tapestry/graph/'));
    assert(validCalls.length >= 2, `expected valid write and read requests to reach instance; saw ${show(validCalls)}`);

    // Raw HTTP POST /mcp with literal "__proto__" key in arguments (not serialized from a JS object literal)
    // must be refused with unknown-input naming __proto__, sending zero requests to the instance.
    const ownNote = await call('graph_create_element', { concept: validWrite.json.data.concept.conceptHeader, name: 'Proto Check Note' }, seq++);
    assert(!ownNote.isError && ownNote.json.data.element && ownNote.json.data.element.tapestryKey, `create proto check note failed: ${show(ownNote)}`);
    const protoNoteKey = ownNote.json.data.element.tapestryKey;
    const markProto = realInst.mark();
    const rawProtoWriteBody = `{"jsonrpc":"2.0","id":${seq++},"method":"tools/call","params":{"name":"graph_update_node","arguments":{"node":"${protoNoteKey}","description":"must-not-write","__proto__":{"polluted":1}}}}`;
    const rawProtoWriteRes = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${g.tokens.access_token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: rawProtoWriteBody,
    });
    const rawProtoWriteParsed = parseToolResult(parseSseOrJson(await rawProtoWriteRes.text()));
    assert(rawProtoWriteParsed.isError && rawProtoWriteParsed.json && rawProtoWriteParsed.json.code === 'unknown-input'
      && /__proto__/.test(rawProtoWriteParsed.json.error || ''),
    `raw HTTP write with __proto__ must fail unknown-input naming __proto__; got ${show(rawProtoWriteParsed)}`);
    const rawProtoReadBody = `{"jsonrpc":"2.0","id":${seq++},"method":"tools/call","params":{"name":"graph_describe_node","arguments":{"node":"${protoNoteKey}","__proto__":{"polluted":1}}}}`;
    const rawProtoReadRes = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${g.tokens.access_token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: rawProtoReadBody,
    });
    const rawProtoReadParsed = parseToolResult(parseSseOrJson(await rawProtoReadRes.text()));
    assert(rawProtoReadParsed.isError && rawProtoReadParsed.json && rawProtoReadParsed.json.code === 'unknown-input'
      && /__proto__/.test(rawProtoReadParsed.json.error || ''),
    `raw HTTP read with __proto__ must fail unknown-input naming __proto__; got ${show(rawProtoReadParsed)}`);
    const protoInstCalls = realInst.since(markProto).filter((q) => q.path.startsWith('/api/tapestry/graph/') || q.path === '/api/deploy-safety/status');
    assert(protoInstCalls.length === 0, `raw HTTP __proto__ calls must send zero requests to instance; saw ${show(protoInstCalls)}`);
    assert(({}).polluted === undefined, 'Object.prototype must not be polluted by raw HTTP __proto__ call');

    // In a batch only the call that holds "__proto__" is refused. Every other call, to the same tool or another one,
    // gets its own answer, and so does a call in another request that uses the same id.
    const cleanNote = await call('graph_create_element', { concept: validWrite.json.data.concept.conceptHeader, name: 'Clean Batch Note' }, seq++);
    assert(!cleanNote.isError, `create clean batch note failed: ${show(cleanNote)}`);
    const cleanNoteKey = cleanNote.json.data.element.tapestryKey;
    const rawCall = (id, name, args, withProto = false) => {
      const argText = JSON.stringify(args);
      return `{"jsonrpc":"2.0","id":${JSON.stringify(id)},"method":"tools/call","params":{"name":"${name}","arguments":${withProto ? `${argText.slice(0, -1)},"__proto__":{"polluted":1}}` : argText}}}`;
    };
    const rawPost = async (body) => {
      const res = await fetch(mcp.mcpUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${g.tokens.access_token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
        },
        body,
      });
      const text = await res.text();
      const messages = text.trim().startsWith('[') || text.trim().startsWith('{')
        ? [].concat(JSON.parse(text))
        : text.split(NL).filter((l) => l.startsWith('data:') && l.slice('data:'.length).trim()).map((l) => JSON.parse(l.slice('data:'.length)));
      return new Map(messages.filter((m) => m && m.id !== undefined).map((m) => [m.id, parseToolResult(m)]));
    };
    const descriptionOf = async (key) => {
      const r = await call('graph_describe_node', { node: key, view: 'full' }, seq++);
      assert(!r.isError, `reading ${key} failed: ${show(r)}`);
      return show(r.json.data.fields.json);
    };
    const assertProtoRefused = (r, label) => assert(r && r.isError && r.json && r.json.code === 'unknown-input' && /__proto__/.test(r.json.error || ''),
      `${label}: the call that holds __proto__ must fail unknown-input naming it; got ${show(r)}`);
    const assertUpdated = async (r, text, label) => {
      assert(r && !r.isError && r.json && r.json.success === true && r.json.data.outcome === 'updated',
        `${label}: the call without __proto__ must be answered as sent alone; got ${show(r)}`);
      assert((await descriptionOf(cleanNoteKey)).includes(text), `${label}: the clean call's change must be in the graph`);
    };
    const updateCall = (id, key, description, withProto) => rawCall(id, 'graph_update_node', { node: key, description }, withProto);
    const noteBefore = await descriptionOf(protoNoteKey);
    for (const [label, holderId, cleanId, holderFirst] of [
      ['same tool, the holder first', 9001, 9002, true],
      ['same tool, the holder last', 9003, 9004, false],
      ['same tool, ids "9005" and 9005', '9005', 9005, true],
    ]) {
      const text = `clean in batch ${cleanId}`;
      const calls = [updateCall(holderId, protoNoteKey, 'must-not-write', true), updateCall(cleanId, cleanNoteKey, text)];
      const markBatch = realInst.mark();
      const answers = await rawPost(`[${(holderFirst ? calls : calls.reverse()).join(',')}]`);
      const writesSent = realInst.since(markBatch).filter((q) => q.path === '/api/tapestry/graph/update-node');
      assert(answers.size === 2, `${label}: both calls must be answered; got ${show([...answers])}`);
      assertProtoRefused(answers.get(holderId), label);
      await assertUpdated(answers.get(cleanId), text, label);
      assert(writesSent.length === 1, `${label}: only the clean write may reach the instance; saw ${show(writesSent)}`);
    }
    const mixed = await rawPost(`[${[
      updateCall(9010, protoNoteKey, 'must-not-write', true),
      rawCall(9011, 'graph_describe_node', { node: cleanNoteKey, view: 'full' }),
      rawCall(9012, 'graph_describe_node', { node: cleanNoteKey, view: 'full' }, true),
    ].join(',')}]`);
    assertProtoRefused(mixed.get(9010), 'two tools, the write');
    assertProtoRefused(mixed.get(9012), 'two tools, the second holder');
    assert(mixed.get(9011) && !mixed.get(9011).isError && mixed.get(9011).json.data.node.name === 'Clean Batch Note',
      `two tools: the clean read must be answered as sent alone; got ${show(mixed.get(9011))}`);
    // The same id in the next request, and in one sent side by side.
    assertProtoRefused((await rawPost(updateCall(9020, protoNoteKey, 'must-not-write', true))).get(9020), 'first request');
    await assertUpdated((await rawPost(updateCall(9020, cleanNoteKey, 'clean in the next request'))).get(9020), 'clean in the next request', 'next request, same id');
    const [holderSide, cleanSide] = await Promise.all([
      rawPost(updateCall(9021, protoNoteKey, 'must-not-write', true)),
      rawPost(updateCall(9021, cleanNoteKey, 'clean side by side')),
    ]);
    assertProtoRefused(holderSide.get(9021), 'side by side');
    await assertUpdated(cleanSide.get(9021), 'clean side by side', 'side by side, same id');
    assert(await descriptionOf(protoNoteKey) === noteBefore, 'no call that holds __proto__ may change its note');
  } finally {
    if (mcp) await mcp.close();
    realInst.close();
  }
});

test('FG8 (writes list slow pipe and decision 0008 superset rule): writes list outputs 1,500 records whole into a slow pipe, sets exit codes cleanly, exits by itself, and ADR 0008 documents adding to a firmware concept without set', async () => {
  // 1. 1,500 records (~400 KB) read slowly through a paused/throttled pipe -> whole JSON parses, exit 0, exits by itself.
  const dir = tmp('tapestry-mcp-fg8-');
  const auditPath = path.join(dir, 'mcp-oauth.json.writes.jsonl');
  const lines = [];
  for (let i = 0; i < 1500; i += 1) {
    lines.push(JSON.stringify({
      at: `2026-12-23T12:${String(Math.floor(i / 60) % 60).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}.000Z`,
      grantId: `grant_${String(i).padStart(4, '0')}`,
      clientId: `client_${i}`,
      clientName: `Slow Pipe Assistant ${i}`,
      pubkey: OWNER.pubkey,
      operation: 'graph create-element',
      tool: 'graph_create_element',
      outcome: 'created',
      changeId: `chg-${String(i).padStart(6, '0')}-${'x'.repeat(80)}`,
      changeAt: '2026-12-23T12:00:00.000Z',
      status: 200,
      ok: true,
    }));
  }
  fs.writeFileSync(auditPath, `${lines.join(NL)}${NL}`, { mode: 0o600 });

  const runSlowPipe = (args, envOverrides) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, ...args], {
      cwd: ROOT,
      env: { PATH: process.env.PATH, HOME: dir, ...envOverrides },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const chunks = [];
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    let resumeTimer = null;
    child.stdout.on('data', (chunk) => {
      chunks.push(chunk);
      child.stdout.pause();
      resumeTimer = setTimeout(() => { child.stdout.resume(); }, 2);
    });
    const killTimer = setTimeout(() => {
      if (resumeTimer) clearTimeout(resumeTimer);
      try { child.kill('SIGKILL'); } catch { /* ok */ }
      reject(new Error(`tapestry-mcp ${args.join(' ')} did not exit by itself within 20s`));
    }, 20000);
    child.on('close', (code, signal) => {
      if (resumeTimer) clearTimeout(resumeTimer);
      clearTimeout(killTimer);
      resolve({ code, signal, out: Buffer.concat(chunks).toString('utf8'), err: stderr });
    });
  });

  const big = await runSlowPipe(['writes', 'list', '--json', '--limit', '2000'], {
    TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath,
  });
  assert(big.code === 0 && !big.signal, `writes list 1500 records must exit 0 cleanly; got code=${big.code} signal=${big.signal} err=${big.err}`);
  assert(big.out.length > 200_000, `expected >200 KB output for 1,500 records; got ${big.out.length}`);
  let parsedBig = null;
  try { parsedBig = JSON.parse(big.out); } catch (e) { assert(false, `writes list slow-pipe output must parse as complete JSON (len=${big.out.length}): ${e.message}`); }
  assert(parsedBig && Array.isArray(parsedBig.writes) && parsedBig.writes.length === 1500,
    `expected 1,500 parsed records; got ${parsedBig && parsedBig.writes && parsedBig.writes.length}`);
  assert(!/listening on|TAPESTRY_INSTANCE/.test(big.err), `writes list must return and never go on to start a server; stderr=${big.err}`);

  // Error exit codes still hold and exit cleanly by themselves.
  const badFlag = await runSlowPipe(['writes', 'list', '--not-a-flag'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
  assert(badFlag.code === 2, `writes list with unknown flag must exit 2; got ${show(badFlag)}`);
  const damagedPath = path.join(dir, 'damaged.writes.jsonl');
  fs.writeFileSync(damagedPath, `${lines[0]}${NL}{broken-json${NL}`, { mode: 0o600 });
  const dmg = await runSlowPipe(['writes', 'list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: damagedPath });
  assert(dmg.code === 1 && JSON.parse(dmg.out).writes.length === 1,
    `writes list with damaged line must exit 1 with parsed valid records; got ${show(dmg)}`);
  // Thrown exception in writes list (directory path instead of file) must exit non-zero (2).
  const writesThrow = await runSlowPipe(['writes', 'list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: dir });
  assert(writesThrow.code === 2 && writesThrow.err.length > 0,
    `writes list throwing exception must exit 2 with error on stderr; got ${show(writesThrow)}`);

  // Slow-pipe drain and error exit codes for `grants list` and `pair list`.
  const bigStorePath = path.join(dir, 'big-oauth.json');
  const grantsMap = {};
  const browsersMap = {};
  const bigPad = 'P'.repeat(250);
  for (let i = 0; i < 450; i += 1) {
    const gid = `grant_${String(i).padStart(4, '0')}`;
    grantsMap[gid] = {
      id: gid,
      clientId: `client_${i}`,
      clientName: `Slow Pipe Grant Bot ${i} ${bigPad}`,
      pubkey: OWNER.pubkey,
      resource: 'http://127.0.0.1:9/mcp',
      scopes: ['mcp'],
      writes: 'off',
      refreshHash: `rh_${i}`,
      prevRefreshHashes: [],
      createdAt: 1700000000000 + i,
      lastUsedAt: 1700000000000 + i,
      expiresAt: 1900000000000,
      refreshExpiresAt: 1900000000000,
      revoked: false,
      endedAt: null,
    };
  }
  for (let i = 0; i < 450; i += 1) {
    const bid = `pair_${String(i).padStart(4, '0')}`;
    browsersMap[bid] = {
      id: bid,
      label: `Slow Pipe Browser ${i} ${bigPad}`,
      cookieHash: `ch_${i}`,
      pubkey: OWNER.pubkey,
      createdAt: 1700000000000 + i,
      lastUsedAt: 1700000000000 + i,
      expiresAt: 1900000000000,
      revoked: false,
      endedAt: null,
    };
  }
  fs.writeFileSync(bigStorePath, JSON.stringify({
    version: 3,
    meta: { issuer: 'http://127.0.0.1:9', pairLinkTtlSec: 300 },
    clients: {},
    authCodes: {},
    grants: grantsMap,
    accessTokens: {},
    pairingTokens: {},
    pairedBrowsers: browsersMap,
  }), { mode: 0o600 });

  const bigGrants = await runSlowPipe(['grants', 'list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: bigStorePath });
  assert(bigGrants.code === 0 && !bigGrants.signal, `grants list slow-pipe must exit 0; got code=${bigGrants.code} err=${bigGrants.err}`);
  assert(bigGrants.out.length > 100_000, `expected >100 KB grants output; got ${bigGrants.out.length}`);
  assert(JSON.parse(bigGrants.out).grants.length === 450, 'grants list slow-pipe must output all 450 complete JSON records');
  const badGrantsFlag = await runSlowPipe(['grants', 'list', '--not-a-flag'], { TAPESTRY_MCP_OAUTH_STORE: bigStorePath });
  assert(badGrantsFlag.code === 2, `grants list bad flag must exit 2; got ${show(badGrantsFlag)}`);

  const bigPairs = await runSlowPipe(['pair', 'list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: bigStorePath });
  assert(bigPairs.code === 0 && !bigPairs.signal, `pair list slow-pipe must exit 0; got code=${bigPairs.code} err=${bigPairs.err}`);
  assert(bigPairs.out.length > 100_000, `expected >100 KB pair output; got ${bigPairs.out.length}`);
  assert(JSON.parse(bigPairs.out).browsers.length === 450, 'pair list slow-pipe must output all 450 complete JSON records');
  const badPairsFlag = await runSlowPipe(['pair', 'list', '--not-a-flag'], { TAPESTRY_MCP_OAUTH_STORE: bigStorePath });
  assert(badPairsFlag.code === 2, `pair list bad flag must exit 2; got ${show(badPairsFlag)}`);

  const corruptStorePath = path.join(dir, 'corrupt-oauth.json');
  fs.writeFileSync(corruptStorePath, '{broken', { mode: 0o600 });
  assert((await runSlowPipe(['grants', 'list'], { TAPESTRY_MCP_OAUTH_STORE: corruptStorePath })).code === 2, 'grants list corrupt store must exit 2');
  assert((await runSlowPipe(['pair', 'list'], { TAPESTRY_MCP_OAUTH_STORE: corruptStorePath })).code === 2, 'pair list corrupt store must exit 2');

  // 2. ADR 0008 states both halves of adding to a firmware concept without `set` vs naming its superset as `set`.
  const adr0008 = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/mcp-server/0008-http-writes-phase-2-gate.md'), 'utf8');
  assert(/without\s+`?set`?|leaving\s+`?set`?\s+out/i.test(adr0008)
    && /superset/i.test(adr0008)
    && /naming\s+that\s+superset\s+as\s+`?set`?.*refused/i.test(adr0008),
  'ADR 0008 must state both that leaving `set` out places the addition in the firmware concept\'s superset adding only a link, and that naming that superset as `set` is refused');
  assert(!/is the instance's to hold/i.test(adr0008),
    'ADR 0008 must not hold the words "is the instance\'s to hold"');
});

test('FG9 (immediate fresh firmware list after install): seed-firmware, POST /api/firmware/install, and installed-firmware-list migration each invalidate the 5s reader cache immediately (when they finish, when post-commit steps fail and when the commit cannot be confirmed) so an immediate HTTP write answers firmware-locked', async () => {
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const guardMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/firmware-guard.js')).href);
  const installedFirmwarePath = path.join(ROOT, 'src/lib/installedFirmware.js');
  const assistantKeysPath = path.join(ROOT, 'src/utils/assistantKeys.js');
  const graphPath = path.join(ROOT, 'src/operations/graph.js');
  const opsIndexPath = path.join(ROOT, 'src/operations/index.js');
  const opsHttpPath = path.join(ROOT, 'src/operations/http.js');
  const seedHelperPath = path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js');
  const seedOpPath = path.join(ROOT, 'src/operations/catalog/lifecycle/seed-firmware.js');
  const editsPath = path.join(ROOT, 'src/operations/catalog/lifecycle/_edits.js');
  const installModPath = path.join(ROOT, 'src/firmware/install.js');
  const accessPath = path.join(ROOT, 'src/lib/instance-access.js');
  const fwDirModPath = path.join(ROOT, 'src/api/normalize/firmware.js');
  const targetModPath = path.join(ROOT, 'src/firmware/target.js');
  const lifecycleCommonPath = path.join(ROOT, 'src/operations/catalog/lifecycle/_common.js');
  const lifecycleStorePath = path.join(ROOT, 'src/operations/catalog/lifecycle/_store.js');
  const installRoutePath = path.join(ROOT, 'src/api/firmware/installRoute.js');
  const migrationsPath = path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js');

  const watched = [
    installedFirmwarePath, assistantKeysPath, graphPath, opsIndexPath, opsHttpPath,
    seedHelperPath, seedOpPath, editsPath, installModPath, accessPath, fwDirModPath,
    targetModPath, lifecycleCommonPath, lifecycleStorePath, installRoutePath, migrationsPath,
  ];
  const savedCache = new Map();
  for (const p of watched) savedCache.set(p, require.cache[p]);

  const TA = 'a'.repeat(64);
  const headerAddr = `39998:${TA}:concept-header`;
  const targetAddr = `39999:${'b'.repeat(64)}:fresh-target`;
  const targetKey = 'fresh-target-key';
  const listAddr = `39999:${TA}:installed-firmware`;

  let listIncludesTarget = false;
  const makeGraphRead = () => async (cypher) => {
    if (cypher.includes('installed-firmware') || cypher.includes('n.installed AS installed')) {
      const nodes = [{ slug: headerAddr }];
      if (listIncludesTarget) nodes.push({ slug: targetAddr });
      return [{ json: JSON.stringify({ installedFirmware: { version: '1.0.0', references: listIncludesTarget ? [targetAddr] : [] }, graph: { nodes, relationships: [] } }), installed: JSON.stringify({ version: '1.0.0' }) }];
    }
    return [];
  };

  try {
    // Load clean module instances in-process with stubbed assistant key.
    require.cache[assistantKeysPath] = { id: assistantKeysPath, filename: assistantKeysPath, loaded: true, exports: { getOwnerAssistantPubkey: () => TA, getOwnerAssistantKeys: () => ({ pubkey: TA }) } };
    const R = require(installedFirmwarePath);
    const seedHelper = require(seedHelperPath);
    const origSeedApply = seedHelper.apply;

    const assertImmediateWriteLocked = async (label) => {
      let writesSent = 0;
      const client = {
        origin: 'http://127.0.0.1:9',
        async fetchDeploySafety() { return { status: 200, json: { success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } } }; },
        async fetchOperations() {
          return {
            operations: [
              {
                group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
                method: 'GET', route: '/api/tapestry/graph/describe-node', summary: 'D', description: 'D',
                inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
                result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
                refusals: [{ status: 404, code: 'unknown-node', when: 'missing' }],
              },
              {
                group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
                method: 'POST', route: '/api/tapestry/graph/update-node', summary: 'U', description: 'U',
                inputs: { node: { schema: { type: 'string' }, required: true }, name: { schema: { type: 'string' } } },
                refusals: [],
              },
            ],
          };
        },
        async callOperation(op) {
          if (op.group === 'graph' && op.name === 'describe-node') {
            await R.ensure(makeGraphRead());
            return {
              status: 200,
              json: {
                success: true,
                data: {
                  node: { tapestryKey: targetKey, address: targetAddr, kind: 'node', firmware: R.isFirmwareNode(targetAddr) },
                  partOf: [], partOfMore: false, tags: [], fields: { keptIn: 'beside', ownSections: {} },
                },
              },
            };
          }
          writesSent += 1;
          return { status: 200, json: { success: true, data: { outcome: 'updated', change: { id: 'chg-1', at: '2026-12-24T00:00:00.000Z' } } } };
        },
      };
      const auth = { clientId: 'c-fg9', scopes: ['mcp', 'mcp:write:phase-1', 'mcp:write:phase-2'], extra: { writes: 'phase-2', grantId: `grant_${label}`, clientName: 'FreshBot', pubkey: OWNER.pubkey } };
      const factory = serverMod.createTapestryMcpFactory({
        client,
        config: { policy: { writes: 'phase-2', allowedWrites: new Set(['graph update-node']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
        getAuth: () => auth,
        requireAuth: true,
        firmwareGuard: guardMod.createHttpFirmwareGuard({ client }),
        writeAudit: { preflight() {}, begin() { return `w-${label}`; }, record() {}, list() { return { writes: [], damagedLines: [] }; } },
        verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
        onWarning: () => {},
        onError: () => {},
      });
      const handler = createMcpHandler(factory, { onerror: () => {} });
      try {
        const res = await handler.fetch(new Request('http://127.0.0.1/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_update_node', arguments: { node: targetKey, name: 'ShouldBlock' } } }),
        }), { authInfo: auth });
        const parsed = parseToolResult(parseSseOrJson(await res.text()));
        assert(parsed.isError && parsed.json && parsed.json.code === 'firmware-locked',
          `[${label}] immediate HTTP write after install must fail firmware-locked; got ${show(parsed)} (writesSent=${writesSent})`);
        assert(writesSent === 0, `[${label}] 0 writes must reach instance; sent ${writesSent}`);
      } finally {
        await handler.close().catch(() => {});
      }
    };

    const warmStaleCacheWithoutTarget = async () => {
      listIncludesTarget = false;
      R.invalidate();
      await R.ensure(makeGraphRead());
      assert(R.firmwareState() === 'listed' && R.isFirmwareNode(targetAddr) === false, 'pre-install cache must omit fresh target');
    };

    const stubRes = () => ({
      statusCode: 200, body: null, headersSent: false, writableFinished: true, destroyed: false,
      status(c) { this.statusCode = c; return this; },
      json(b) { this.body = b; this.headersSent = true; return this; },
      on() { return this; },
    });

    // lifecycle seed-firmware: a run that finishes, one whose reload of the list fails, and one that throws after its commit.
    const graphMod = require(graphPath);
    const origGraphRead = graphMod.read;
    const origGraphWriteTx = graphMod.writeTransaction;
    const origFwDir = require.cache[fwDirModPath];
    const origTarget = require.cache[targetModPath];
    const origCommon = require.cache[lifecycleCommonPath];
    const origStore = require.cache[lifecycleStorePath];
    try {
      require.cache[fwDirModPath] = { id: fwDirModPath, filename: fwDirModPath, loaded: true, exports: { firmwareDir: () => '/tmp/fake-fw' } };
      require.cache[targetModPath] = { id: targetModPath, filename: targetModPath, loaded: true, exports: { buildTarget: () => ({ version: '1.0.0', source: 'test', problems: [] }) } };
      require.cache[lifecycleCommonPath] = { id: lifecycleCommonPath, filename: lifecycleCommonPath, loaded: true, exports: { begin: async () => ({ runId: 'r1' }), BUSY: { code: 'busy' }, GRAPH_UNAVAILABLE: { code: 'graph-unavailable' } } };
      require.cache[lifecycleStorePath] = { id: lifecycleStorePath, filename: lifecycleStorePath, loaded: true, exports: { inspectLock: () => ({ runId: 'r1', stale: false }), releaseLock() {}, busyMessage: () => 'busy' } };
      delete require.cache[seedOpPath];
      const seedOp = require(seedOpPath);
      graphMod.read = makeGraphRead();
      graphMod.writeTransaction = async (fn) => fn({ run: async () => ({}), read: makeGraphRead() });
      seedHelper.readState = async () => ({});
      seedHelper.plan = () => ({ writes: 1, nodes: [], notInSource: [], relationships: [] });
      seedHelper.rulesCheck = async () => ({ findings: 0, rules: [], judged: 0, first: [], more: 0, leftOut: [] });
      seedHelper.relationshipsAnswer = () => ({ added: [], removed: [], changed: [], kept: [] });

      seedHelper.apply = async () => { listIncludesTarget = true; return { written: [], letterOutOfDate: [], change: { id: 'c1' } }; };

      // It finishes: the next write is refused.
      await warmStaleCacheWithoutTarget();
      seedHelper.refreshCache = async () => 0;
      const finished = await seedOp.run({}, { caller: { role: 'local' } });
      assert(finished.version === '1.0.0' && finished.change && finished.change.id === 'c1', `seed-firmware must finish; got ${show(finished)}`);
      await assertImmediateWriteLocked('seed-firmware-finished');

      // It finishes, and a write sent while it still rebuilds the caches is refused too.
      await warmStaleCacheWithoutTarget();
      let sentWhileCaching = false;
      seedHelper.refreshCache = async () => { await assertImmediateWriteLocked('seed-firmware-while-caching'); sentWhileCaching = true; return 0; };
      await seedOp.run({}, { caller: { role: 'local' } });
      assert(sentWhileCaching, 'the write must be sent while the caches are rebuilt');
      seedHelper.refreshCache = async () => 0;

      // It finishes, though its own reload of the list fails: the next read loads the list.
      await warmStaleCacheWithoutTarget();
      const warn = console.warn;
      const warned = [];
      console.warn = (...a) => warned.push(a.join(' '));
      graphMod.read = async () => { throw new Error('reload read failed'); };
      try { await seedOp.run({}, { caller: { role: 'local' } }); } finally { console.warn = warn; graphMod.read = makeGraphRead(); }
      assert(warned.some((w) => /reload read failed/.test(w)), `the failed reload must be logged; got ${show(warned)}`);
      await assertImmediateWriteLocked('seed-firmware-reload-failed');

      // It throws after its commit, while the caches are rebuilt.
      await warmStaleCacheWithoutTarget();
      seedHelper.refreshCache = async () => { throw new Error('post-commit cache failure'); };
      let seedErr = null;
      try { await seedOp.run({}, { caller: { role: 'local' } }); } catch (e) { seedErr = e; }
      assert(seedErr && /post-commit cache failure/.test(seedErr.message), 'seed-firmware must surface post-commit throw');
      await assertImmediateWriteLocked('seed-firmware-post-commit-throw');

      // Its commit is saved and can't be confirmed: it answers outcome-unknown, and the next write is judged by the list
      // read again from the graph.
      await warmStaleCacheWithoutTarget();
      seedHelper.refreshCache = async () => 0;
      graphMod.writeTransaction = async (fn) => { await fn({ run: async () => ({}), read: makeGraphRead() }); throw graphMod.commitOutcomeUnknown(); };
      let unknownErr = null;
      try { await seedOp.run({}, { caller: { role: 'local' } }); } catch (e) { unknownErr = e; }
      assert(graphMod.isCommitOutcomeUnknown(unknownErr), `seed-firmware must pass the unknown outcome on; got ${unknownErr && unknownErr.message}`);
      await assertImmediateWriteLocked('seed-firmware-outcome-unknown');
    } finally {
      seedHelper.apply = origSeedApply;
      graphMod.read = origGraphRead;
      graphMod.writeTransaction = origGraphWriteTx;
      if (origFwDir) require.cache[fwDirModPath] = origFwDir; else delete require.cache[fwDirModPath];
      if (origTarget) require.cache[targetModPath] = origTarget; else delete require.cache[targetModPath];
      if (origCommon) require.cache[lifecycleCommonPath] = origCommon; else delete require.cache[lifecycleCommonPath];
      if (origStore) require.cache[lifecycleStorePath] = origStore; else delete require.cache[lifecycleStorePath];
    }

    // POST /api/firmware/install: normal, keepFirmwareEdits, and failure after writing list
    // (seedFirmware stub intentionally omits its own invalidate() so installRoute.js's finally is tested alone).
    const unknownAnswer = () => ({ status: 500, body: { success: false, code: graphMod.OUTCOME_UNKNOWN_CODE, error: graphMod.OUTCOME_UNKNOWN_MESSAGE }, after: [] });
    const loadInstallRoute = ({ editsCount = 0, installWritesTarget = false, seedThrowsAfterWrite = false, seedWritesTarget = true, seedUnknown = false }) => {
      require.cache[accessPath] = { id: accessPath, filename: accessPath, loaded: true, exports: { localTrustOn: () => true } };
      require.cache[editsPath] = { id: editsPath, filename: editsPath, loaded: true, exports: { readFirmwareEdits: async () => ({ count: editsCount, nodes: editsCount, relationships: 0 }) } };
      require.cache[installModPath] = {
        id: installModPath, filename: installModPath, loaded: true,
        exports: {
          handleFirmwareInstall: async (_req, res) => {
            if (installWritesTarget) listIncludesTarget = true;
            res.status(200).json({ success: true });
          },
        },
      };
      require.cache[opsHttpPath] = { id: opsHttpPath, filename: opsHttpPath, loaded: true, exports: { callerOf: () => ({ role: 'admin' }) } };
      require.cache[opsIndexPath] = {
        id: opsIndexPath, filename: opsIndexPath, loaded: true,
        exports: {
          findOperation: () => ({ group: 'lifecycle', name: 'seed-firmware' }),
          runAfterAnswer: async () => {},
          callOperation: async () => {
            if (seedWritesTarget) listIncludesTarget = true;
            if (seedThrowsAfterWrite) throw new Error('seed failed after writing list');
            if (seedUnknown) return unknownAnswer();
            return { status: 200, body: { success: true, data: { version: '1.0.0', counts: {}, change: { id: 'c2' }, note: 'ok' } }, after: [] };
          },
        },
      };
      delete require.cache[installRoutePath];
      return require(installRoutePath).firmwareInstallRoute;
    };

    // Normal install route
    await warmStaleCacheWithoutTarget();
    await loadInstallRoute({ seedWritesTarget: true })({ body: {} }, stubRes());
    await assertImmediateWriteLocked('install-route-normal');

    // keepFirmwareEdits install route
    await warmStaleCacheWithoutTarget();
    await loadInstallRoute({ editsCount: 1, seedWritesTarget: true })({ body: { keepFirmwareEdits: true } }, stubRes());
    await assertImmediateWriteLocked('install-route-keep-edits');

    // Install route failing after writing list
    await warmStaleCacheWithoutTarget();
    const failRes = stubRes();
    await loadInstallRoute({ installWritesTarget: true, seedThrowsAfterWrite: true })({ body: {} }, failRes);
    assert(failRes.statusCode === 500, `expected 500 on post-write seed failure; got ${failRes.statusCode}`);
    await assertImmediateWriteLocked('install-route-post-write-throw');

    // Install route, with and without keepFirmwareEdits, when seed-firmware answers outcome-unknown
    for (const [label, opts, body] of [
      ['install-route-outcome-unknown', { seedUnknown: true }, {}],
      ['install-route-keep-edits-outcome-unknown', { seedUnknown: true, editsCount: 1 }, { keepFirmwareEdits: true }],
    ]) {
      await warmStaleCacheWithoutTarget();
      const unknownRes = stubRes();
      await loadInstallRoute(opts)({ body }, unknownRes);
      assert(unknownRes.statusCode === 500 && unknownRes.body && unknownRes.body.code === 'outcome-unknown', `[${label}] expected 500 outcome-unknown; got ${unknownRes.statusCode} ${show(unknownRes.body)}`);
      await assertImmediateWriteLocked(label);
    }

    // lifecycle migrate installed-firmware-list (applyList invalidates even when callOperation throws after writing list).
    delete require.cache[migrationsPath];
    require.cache[opsIndexPath] = {
      id: opsIndexPath, filename: opsIndexPath, loaded: true,
      exports: {
        findOperation: () => ({ group: 'lifecycle', name: 'seed-firmware' }),
        runAfterAnswer: async () => {},
        callOperation: async () => {
          listIncludesTarget = true;
          throw new Error('migration seed failed after writing list');
        },
      },
    };
    const mig = require(migrationsPath).byName('installed-firmware-list');
    assert(mig && typeof mig.apply === 'function', 'installed-firmware-list migration must exist');
    await warmStaleCacheWithoutTarget();
    let migErr = null;
    try {
      await mig.apply({ applied: false, details: { state: 'unlisted', carried: '1.0.0' } }, {}, () => {}, { runId: 'r-mig', byRole: 'local' });
    } catch (e) { migErr = e; }
    assert(migErr && /migration seed failed/.test(migErr.message), 'migration must surface post-write throw');
    await assertImmediateWriteLocked('migration-installed-firmware-list');

    // The migration, when seed-firmware answers outcome-unknown.
    require.cache[opsIndexPath].exports.callOperation = async () => { listIncludesTarget = true; return unknownAnswer(); };
    await warmStaleCacheWithoutTarget();
    let migUnknown = null;
    try {
      await mig.apply({ applied: false, details: { state: 'unlisted', carried: '1.0.0' } }, {}, () => {}, { runId: 'r-mig', byRole: 'local' });
    } catch (e) { migUnknown = e; }
    assert(migUnknown && /outcome-unknown/.test(migUnknown.message) && migUnknown.wroteNothing !== true, `migration must say the outcome is unknown; got ${migUnknown && migUnknown.message}`);
    await assertImmediateWriteLocked('migration-outcome-unknown');
  } finally {
    for (const [p, entry] of savedCache) {
      if (entry) require.cache[p] = entry; else delete require.cache[p];
    }
  }
});

// ── the lock after an install command run in a process of its own ──
// The MCP HTTP server, the instance's server and the command are three processes over one graph. The instance's own lock
// is switched off, so the lock that answers is the MCP server's; and its reader's clock stands still, so the new list is
// seen because it is the graph's, never because a snapshot grew old.

let INSTALL_WORLD = null;
/** One instance, made once, with test/helpers/installWorld.js's twoFirmwares: { world, full, older, element, reference }. */
function installWorld() {
  if (!INSTALL_WORLD) {
    INSTALL_WORLD = (async () => {
      const { makeInstallWorld, twoFirmwares } = require(path.join(ROOT, 'test/helpers/installWorld.js'));
      const world = await makeInstallWorld(tmp('tapestry-mcp-install-world-'), { owner: OWNER.pubkey, admins: [ADMIN.pubkey] });
      return { world, ...(await twoFirmwares(world, { temps })) };
    })();
  }
  return INSTALL_WORLD;
}

/**
 * Over the world's graph as it stands: an MCP HTTP server with writes on, and body({ rename, state }), where rename(name)
 * sends update-node over HTTP for the node at `address` and state() is that node in the graph with its tags.
 */
async function withInstallWorld(w, address, body) {
  const inst = await startRealGraphInstance(OWNER, ADMIN, w.world.graphFile, { firmwareSafety: false, recordRequests: false, world: w.world });
  let mcp = null;
  try {
    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: inst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: path.join(tmp('tapestry-mcp-install-store-'), 'mcp-oauth.json'),
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Install Command Bot' });
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-2',
    });
    const node = w.world.node(address).props.tapestryKey;
    let id = 1;
    const rename = async (name) => {
      const resp = await mcpRpc(mcp, tokens.access_token, 'tools/call', { name: 'graph_update_node', arguments: { node, name } }, id++);
      assert(resp.status === 200 && resp.rpc && resp.rpc.result, `the write got an answer; got ${show(resp)}`);
      return parseToolResult(resp.rpc);
    };
    const state = () => {
      const g = w.world.graph();
      const n = g.nodes.find((x) => x.props.uuid === address);
      const tags = g.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => g.nodes.find((x) => x.eid === r.to).props);
      return show([n.labels, n.props, tags]);
    };
    await body({ rename, state, name: w.world.node(address).props.name || 'a node' });
  } finally {
    if (mcp) await mcp.close();
    inst.close();
  }
}

/** On the older list the node is an ordinary one: a rename goes through, and so does the rename back. */
async function renamesOnOlderList({ rename, name }) {
  for (const to of [`${name}, renamed`, name]) {
    const r = await rename(to);
    assert(!r.isError && r.json && r.json.success === true, `on the older list the node takes a rename; got ${show(r)}`);
  }
}

/** The first write after the command: refused firmware-locked, with the node as the command left it. */
async function lockedAtOnce({ rename, state, name }, command) {
  const before = state();
  const r = await rename(`${name}, renamed`);
  assert(r.isError && r.json && r.json.code === 'firmware-locked', `right after ${command}, a write to a node the new list names answers firmware-locked; got ${show(r)}`);
  assert(state() === before, `right after ${command}, the refused write leaves the node as it was`);
}

test('FG10 (seed-firmware in a process of its own): a write over HTTP sent right after the command ends, to a node only the new list names, answers firmware-locked', async () => {
  const w = await installWorld();
  w.world.putGraph(w.older);
  await withInstallWorld(w, w.element, async (ctx) => {
    await renamesOnOlderList(ctx);
    await w.world.command(['lifecycle', 'seed-firmware']);
    await lockedAtOnce(ctx, 'lifecycle seed-firmware');
  });
});

test('FG11 (restore in a process of its own): a write over HTTP sent right after the command ends, to a node only the restored list names, answers firmware-locked', async () => {
  const w = await installWorld();
  w.world.putGraph(w.full);
  const { backup } = await w.world.command(['lifecycle', 'backup']);
  w.world.putGraph(w.older);
  await withInstallWorld(w, w.element, async (ctx) => {
    await renamesOnOlderList(ctx);
    const { restored } = await w.world.command(['lifecycle', 'restore', '--backup', backup.id]);
    assert(restored === backup.id, `the backup is restored; got ${show(restored)}`);
    await lockedAtOnce(ctx, 'lifecycle restore');
  });
});

test('FG12 (migrate in a process of its own): a write over HTTP sent right after the command ends, to a node of another author that the list it wrote names, answers firmware-locked', async () => {
  const w = await installWorld();
  w.world.putGraph(w.world.withoutList(w.full));
  await withInstallWorld(w, w.reference, async (ctx) => {
    const before = ctx.state();
    const r = await ctx.rename(`${ctx.name}, renamed`);
    assert(r.isError && r.json && r.json.code === 'firmware-unlisted' && ctx.state() === before, `with no list the write is refused firmware-unlisted; got ${show(r)}`);
    const done = await w.world.command(['lifecycle', 'migrate', '--migration', 'installed-firmware-list']);
    assert(done.state === 'done', `the migration is done; got ${show(done)}`);
    await lockedAtOnce(ctx, 'lifecycle migrate');
  });
});

// ── Web pairing for hosted brains (Story mcp-server #9; Proposed ADR 0009) ──────────────────────────────────────

function parseWebPairStartPage(html) {
  const m = String(html || '').match(/<script type="application\/json" id="pair-start-data">([\s\S]*?)<\/script>/);
  if (!m) return null;
  return JSON.parse(m[1]);
}

async function openWebPairStart(origin, { headers = {}, rawPort = null, hostHeader = null } = {}) {
  if (rawPort) {
    const res = await rawHttpRequest(`http://127.0.0.1:${rawPort}`, '/oauth/pair/start', {
      method: 'GET',
      headers: { ...(hostHeader ? { Host: hostHeader } : {}), ...headers },
    });
    const rawSc = Array.isArray(res.headers['set-cookie']) ? res.headers['set-cookie'][0] : (res.headers['set-cookie'] || '');
    return { status: res.status, html: res.body, headers: res.headers, setCookie: rawSc, cookie: rawSc.split(';')[0], data: parseWebPairStartPage(res.body) };
  }
  const res = await fetch(`${origin}/oauth/pair/start`, { headers });
  const html = await res.text();
  const rawSc = res.headers.get('set-cookie') || '';
  const cookie = rawSc.split(';')[0];
  return { status: res.status, html, headers: res.headers, setCookie: rawSc, cookie, data: parseWebPairStartPage(html) };
}

async function submitWebPairStart(origin, page, key = OWNER, opts = {}) {
  const bodyObj = { ...(page.data && page.data.body ? page.data.body : {}), ...(opts.label ? { label: opts.label } : {}), ...(opts.bodyMerge || {}) };
  const rawBody = JSON.stringify(bodyObj);
  const signedBody = opts.signedBody !== undefined ? opts.signedBody : rawBody;
  const content = opts.content !== undefined ? opts.content : page.data.content;
  const ev = opts.rawEvent || signApproval(key, { url: page.data.url, body: signedBody, content }, opts.event || {});
  const auth = opts.auth !== undefined ? opts.auth : nostrAuth(ev);
  const headers = {
    'Content-Type': opts.contentType || 'application/json',
    ...(opts.hostHeader ? { Host: opts.hostHeader } : {}),
    ...(opts.origin === null ? {} : { Origin: opts.origin !== undefined ? opts.origin : origin }),
    ...(opts.cookie !== null ? { Cookie: opts.cookie !== undefined ? opts.cookie : page.cookie } : {}),
    ...(auth ? { Authorization: auth } : {}),
    ...(opts.extraHeaders || {}),
  };
  if (opts.rawPort) {
    const res = await rawHttpRequest(`http://127.0.0.1:${opts.rawPort}`, '/oauth/pair/start', {
      method: 'POST',
      headers,
      body: rawBody,
    });
    let json = null;
    try { json = JSON.parse(res.body); } catch { /* not json */ }
    return { status: res.status, json, text: res.body, headers: res.headers };
  }
  const res = await fetch(`${origin}/oauth/pair/start`, {
    method: 'POST',
    headers,
    body: rawBody,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

function parseOwnerPage(html) {
  const m = String(html || '').match(/<script type="application\/json" id="owner-data">([\s\S]*?)<\/script>/);
  if (!m) return null;
  return JSON.parse(m[1]);
}

async function openOwnerPage(origin, { headers = {}, rawPort = null, hostHeader = null } = {}) {
  if (rawPort) {
    const res = await rawHttpRequest(`http://127.0.0.1:${rawPort}`, '/oauth/owner', {
      method: 'GET',
      headers: { ...(hostHeader ? { Host: hostHeader } : {}), ...headers },
    });
    const rawSc = Array.isArray(res.headers['set-cookie']) ? res.headers['set-cookie'][0] : (res.headers['set-cookie'] || '');
    return { status: res.status, html: res.body, headers: res.headers, setCookie: rawSc, cookie: rawSc.split(';')[0], data: parseOwnerPage(res.body) };
  }
  const res = await fetch(`${origin}/oauth/owner`, { headers });
  const html = await res.text();
  const rawSc = res.headers.get('set-cookie') || '';
  return { status: res.status, html, headers: res.headers, setCookie: rawSc, cookie: rawSc.split(';')[0], data: parseOwnerPage(html) };
}

async function submitOwnerView(origin, page, key = OWNER, opts = {}) {
  const baseBody = page.data && page.data.body ? page.data.body : {};
  const bodyObj = opts.bodyOverride || (opts.bodyMerge ? { ...baseBody, ...opts.bodyMerge } : baseBody);
  const rawBody = JSON.stringify(bodyObj);
  const signBody = opts.signedBody !== undefined ? opts.signedBody : rawBody;
  const auth = opts.auth !== undefined
    ? opts.auth
    : (opts.rawEvent
      ? nostrAuth(opts.rawEvent)
      : nostrAuth(signApproval(key, {
          url: opts.urlOverride || page.data.url,
          body: signBody,
          content: opts.content !== undefined ? opts.content : page.data.content,
        }, opts.event || {})));
  const headers = {
    'Content-Type': opts.contentType || 'application/json',
    ...(opts.hostHeader ? { Host: opts.hostHeader } : {}),
    ...(opts.origin === null ? {} : { Origin: opts.origin !== undefined ? opts.origin : origin }),
    ...(opts.cookie !== null ? { Cookie: opts.cookie !== undefined ? opts.cookie : page.cookie } : {}),
    ...(auth ? { Authorization: auth } : {}),
    ...(opts.extraHeaders || {}),
  };
  if (opts.rawPort) {
    const res = await rawHttpRequest(`http://127.0.0.1:${opts.rawPort}`, '/oauth/owner/view', {
      method: 'POST',
      headers,
      body: rawBody,
    });
    const rawSc = Array.isArray(res.headers['set-cookie']) ? res.headers['set-cookie'][0] : (res.headers['set-cookie'] || '');
    let json = null;
    try { json = JSON.parse(res.body); } catch { /* not json */ }
    return { status: res.status, json, text: res.body, headers: res.headers, setCookie: rawSc, cookie: rawSc.split(';')[0] };
  }
  const res = await fetch(`${origin}/oauth/owner/view`, {
    method: 'POST',
    headers,
    body: rawBody,
  });
  const text = await res.text();
  const rawSc = res.headers.get('set-cookie') || '';
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers, setCookie: rawSc, cookie: rawSc.split(';')[0] };
}

async function submitOwnerAction(origin, action, viewCookie, key = OWNER, opts = {}) {
  const baseBody = {
    request_id: action.request_id,
    challenge: action.challenge,
    csrf: action.csrf,
    target_id: opts.targetId !== undefined ? opts.targetId : action.target_id,
  };
  const bodyObj = opts.bodyOverride || (opts.bodyMerge ? { ...baseBody, ...opts.bodyMerge } : baseBody);
  const rawBody = JSON.stringify(bodyObj);
  const signBody = opts.signedBody !== undefined ? opts.signedBody : rawBody;
  const targetUrl = opts.postUrl || action.url;
  const auth = opts.auth !== undefined
    ? opts.auth
    : (opts.rawEvent
      ? nostrAuth(opts.rawEvent)
      : nostrAuth(signApproval(key, {
          url: opts.urlOverride || targetUrl,
          body: signBody,
          content: opts.content !== undefined ? opts.content : action.content,
        }, opts.event || {})));
  const pathname = new URL(targetUrl).pathname;
  const headers = {
    'Content-Type': opts.contentType || 'application/json',
    ...(opts.hostHeader ? { Host: opts.hostHeader } : {}),
    ...(opts.origin === null ? {} : { Origin: opts.origin !== undefined ? opts.origin : origin }),
    ...(opts.cookie !== null ? { Cookie: opts.cookie !== undefined ? opts.cookie : viewCookie } : {}),
    ...(auth ? { Authorization: auth } : {}),
    ...(opts.extraHeaders || {}),
  };
  if (opts.rawPort) {
    const res = await rawHttpRequest(`http://127.0.0.1:${opts.rawPort}`, pathname, {
      method: 'POST',
      headers,
      body: rawBody,
    });
    let json = null;
    try { json = JSON.parse(res.body); } catch { /* not json */ }
    return { status: res.status, json, text: res.body, headers: res.headers };
  }
  const res = await fetch(targetUrl, {
    method: 'POST',
    headers,
    body: rawBody,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

/** Execute the owner page inline script in a minimal fake DOM and click View to inspect rendered text. */
async function renderOwnerPageInFakeDom(html, { viewPayload, viewResponse = null, withNostr = true } = {}) {
  const dataMatch = String(html || '').match(/<script type="application\/json" id="owner-data">([\s\S]*?)<\/script>/);
  const scriptMatch = String(html || '').match(/<script nonce="[^"]*">([\s\S]*?)<\/script>/);
  assert(dataMatch && scriptMatch, 'owner page must contain owner-data JSON and nonce-bound inline script');
  function makeNode(tag, id = null) {
    const children = [];
    const listeners = new Map();
    const attrs = new Map();
    const node = {
      tagName: tag.toUpperCase(),
      id,
      className: '',
      hidden: id === 'owner-panel' || id === 'writes-warn',
      disabled: false,
      type: '',
      href: '',
      _text: '',
      get firstChild() { return children[0] || null; },
      get childNodes() { return children; },
      get textContent() {
        if (children.length === 0) return this._text;
        const sep = this.tagName === 'DIV' || this.tagName === 'P' ? ' ' : '';
        return this._text + children.map((c) => c.textContent).join(sep);
      },
      set textContent(v) {
        children.length = 0;
        this._text = String(v === undefined || v === null ? '' : v);
      },
      appendChild(c) { children.push(c); return c; },
      removeChild(c) {
        const idx = children.indexOf(c);
        if (idx >= 0) children.splice(idx, 1);
        return c;
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'href') this.href = String(v); },
      getAttribute(k) { return attrs.get(k) || null; },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      async click() { const fn = listeners.get('click'); if (fn) return fn(); },
    };
    return node;
  }
  const byId = new Map();
  for (const id of ['owner-data', 'owner-view-btn', 'status', 'owner-panel', 'browsers-list', 'approvals-list', 'writes-list', 'writes-warn']) {
    byId.set(id, makeNode('div', id));
  }
  byId.get('owner-data').textContent = dataMatch[1];
  const fetchCalls = [];
  const sandbox = {
    document: {
      getElementById: (id) => byId.get(id) || null,
      createElement: (tag) => makeNode(tag),
      createTextNode: (t) => { const n = makeNode('#text'); n._text = String(t); return n; },
    },
    window: withNostr ? {
      nostr: {
        async signEvent(ev) {
          return { ...ev, id: '1'.repeat(64), pubkey: OWNER.pubkey, sig: '2'.repeat(128) };
        },
      },
    } : {},
    crypto: globalThis.crypto,
    TextEncoder,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    unescape: globalThis.unescape || ((s) => s),
    encodeURIComponent,
    JSON,
    Array,
    Math,
    Date,
    String,
    Error,
    async fetch(url, opts) {
      fetchCalls.push({ url, opts });
      if (viewResponse) {
        return { ok: Boolean(viewResponse.ok), status: viewResponse.status || 200, async json() { return viewResponse.body; } };
      }
      return { ok: true, status: 200, async json() { return viewPayload; } };
    },
  };
  vm.runInNewContext(scriptMatch[1], sandbox);
  await byId.get('owner-view-btn').click();
  const collectLinks = (node) => {
    const out = [];
    for (const c of node.childNodes || []) {
      if (c.tagName === 'A') out.push({ href: c.getAttribute('href'), text: c.textContent });
      out.push(...collectLinks(c));
    }
    return out;
  };
  return {
    byId,
    fetchCalls,
    browsersText: byId.get('browsers-list').textContent,
    approvalsText: byId.get('approvals-list').textContent,
    writesText: byId.get('writes-list').textContent,
    writesWarnText: byId.get('writes-warn').textContent,
    statusText: byId.get('status').textContent,
    statusLinks: collectLinks(byId.get('status')),
  };
}

/** Execute a pairing or start page inline script in a minimal fake DOM and inspect status text and rendered links. */
async function runPairingScriptInFakeDom(html, { kind = 'pair', fetchResponse = { ok: true, status: 200, body: { paired: true, browser_id: 'browser_fake1' } }, pairingCode = 'ABCD-EFGH' } = {}) {
  const dataId = kind === 'start' ? 'pair-start-data' : 'pair-data';
  const btnId = kind === 'start' ? 'pair-start-btn' : 'pair-btn';
  const dataMatch = String(html || '').match(new RegExp(`<script type="application/json" id="${dataId}">([\\s\\S]*?)<\\/script>`));
  const scriptMatch = String(html || '').match(/<script nonce="[^"]*">([\s\S]*?)<\/script>/);
  assert(dataMatch && scriptMatch, `${kind} page must contain ${dataId} JSON and inline script`);
  function makeNode(tag, id = null) {
    const children = [];
    const listeners = new Map();
    const attrs = new Map();
    return {
      tagName: tag.toUpperCase(),
      id,
      className: '',
      hidden: false,
      disabled: false,
      value: id === 'pair-code' ? pairingCode : '',
      href: '',
      _text: '',
      focus() {},
      get firstChild() { return children[0] || null; },
      get childNodes() { return children; },
      get textContent() {
        if (children.length === 0) return this._text;
        return this._text + children.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        children.length = 0;
        this._text = String(v === undefined || v === null ? '' : v);
      },
      appendChild(c) { children.push(c); return c; },
      removeChild(c) {
        const idx = children.indexOf(c);
        if (idx >= 0) children.splice(idx, 1);
        return c;
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'href') this.href = String(v); },
      getAttribute(k) { return attrs.get(k) || null; },
      addEventListener(ev, fn) { listeners.set(ev, fn); },
      async click() { const fn = listeners.get('click'); if (fn) return fn(); },
    };
  }
  const ids = kind === 'start'
    ? ['pair-start-data', 'pair-label', 'pair-start-btn', 'status', 'issued-box', 'issued-code', 'issued-link']
    : ['pair-data', 'pair-code', 'pair-btn', 'status', 'pair-heading'];
  const byId = new Map(ids.map((id) => [id, makeNode('div', id)]));
  byId.get(dataId).textContent = dataMatch[1];
  const sandbox = {
    document: {
      visibilityState: 'hidden',
      hasFocus: () => false,
      addEventListener() {},
      getElementById: (id) => byId.get(id) || null,
      createElement: (tag) => makeNode(tag),
      createTextNode: (t) => { const n = makeNode('#text'); n._text = String(t); return n; },
    },
    window: {
      addEventListener() {},
      history: { replaceState() {} },
      nostr: {
        async signEvent(ev) {
          return { ...ev, id: '1'.repeat(64), pubkey: OWNER.pubkey, sig: '2'.repeat(128) };
        },
      },
    },
    crypto: globalThis.crypto,
    TextEncoder,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    unescape: globalThis.unescape || ((s) => s),
    encodeURIComponent,
    setTimeout,
    clearTimeout,
    JSON,
    Array,
    Math,
    Date,
    String,
    Error,
    async fetch() {
      return {
        ok: fetchResponse.ok,
        status: fetchResponse.status,
        async json() { return fetchResponse.body; },
      };
    },
  };
  vm.runInNewContext(scriptMatch[1], sandbox);
  await byId.get(btnId).click();
  const statusNode = byId.get('status');
  const links = statusNode.childNodes.filter((c) => c.tagName === 'A').map((a) => ({ href: a.getAttribute('href'), text: a.textContent }));
  return { statusText: statusNode.textContent, links };
}

test('WP1: TAPESTRY_MCP_WEB_PAIRING defaults to off: /oauth/pair/start returns 404, unpaired page keeps terminal prompt, and CLI pairing works', async () => {
  const mcp = await startMcpHttp(baseEnv());
  try {
    const g = await fetch(`${mcp.origin}/oauth/pair/start`);
    assert(g.status === 404, `GET /oauth/pair/start must return 404 when off; got ${g.status}`);
    const p = await fetch(`${mcp.origin}/oauth/pair/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: mcp.origin },
      body: '{}',
    });
    assert(p.status === 404, `POST /oauth/pair/start must return 404 when off; got ${p.status}`);

    const reg = await registerClient(mcp.origin, { client_name: 'Default Unpaired Client' });
    const unpaired = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }));
    assert(unpaired.status === 403 && unpaired.html.includes('tapestry-mcp pair') && !unpaired.html.includes('/oauth/pair/start'),
      `unpaired page when off must show tapestry-mcp pair and not /oauth/pair/start; got status=${unpaired.status}`);

    const pair = await pairBrowser(mcp);
    assert(pair.cookie && pair.browserId, 'terminal tapestry-mcp pair must continue working when web pairing is off');
  } finally {
    await mcp.close();
  }
});

test('WP2: TAPESTRY_MCP_WEB_PAIRING=on scans every pairing and owner page, prompt, script message, and error for plain language, plain display text, and zero terminal prompts', async () => {
  const FORBIDDEN = /\b(nostr|keys?|sign\w*|grants?|scopes?|concepts?|nip-?98|pubkeys?)\b/gi;
  const TERMINAL_WORDS = /tapestry-mcp|\bterminal\b|server host|machine running/i;
  const RAW_DISPLAY_FORMS = [
    /\bphase-1\b/i,
    /\bphase-2\b/i,
    /\bcreate-element\b/i,
    /\bupdate-node\b/i,
    /\bCode:\s/i,
    /\bhttp-\d{3}\b/i,
    /\bfirmware-locked\b/i,
    /\bunknown-concept\b/i,
    /\breserved-key\b/i,
    /\bmade-elsewhere\b/i,
    /\bno-superset\b/i,
    /\balready-exists\b/i,
    /\balready-there\b/i,
    /\balready-element\b/i,
    /\brevoked\b/i,
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
  ];
  const visibleText = (html) => String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  const extractScriptMessages = (html) => {
    const msgs = [];
    const scripts = [...String(html || '').matchAll(/<script nonce="[^"]*">([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    for (const s of scripts) {
      // Every user-facing statement writing to DOM text, status helpers, empty labels, text nodes, or thrown UI errors,
      // including every concatenated string literal inside the expression (such as the second half of the Paired text).
      for (const stmt of s.matchAll(/(?:textContent\s*=|renderStatus\([^,]+,|addEmpty\([^,]+,|createTextNode\(|throw new Error\()([^\n;]+)/g)) {
        for (const lit of stmt[1].matchAll(/'([^'\\]*(?:\\.[^'\\]*)*)'/g)) {
          const val = lit[1].replace(/\\'/g, "'");
          if (val.trim().length >= 3 && !/^\/oauth\//.test(val) && !/^(err|ok|row|meta|danger|warn|badge-unknown|button|div|span|a|href)$/.test(val)) {
            msgs.push(val);
          }
        }
      }
    }
    return msgs;
  };
  const checkPlain = (label, text, { noTerminal = true } = {}) => {
    const s = String(text || '');
    const hits = s.match(FORBIDDEN) || [];
    assert(hits.length === 0, `${label} must not contain jargon words; found ${show(hits)} in: ${s}`);
    if (noTerminal) {
      assert(!TERMINAL_WORDS.test(s), `${label} must not mention a terminal or command when web pairing is on; got: ${s}`);
    }
  };
  const checkScriptMessages = (label, html) => {
    const msgs = extractScriptMessages(html);
    assert(msgs.length >= 3, `${label}: expected at least 3 inline script UI messages; got ${show(msgs)}`);
    for (const msg of msgs) checkPlain(`${label} inline script message`, msg);
  };

  // Controllable mock instance so we can generate real write entries (including http-500 and unknown) for filled-page scanning.
  let writeMode = 'ok';
  const mockSockets = new Set();
  const mockInst = http.createServer((req, res) => {
    mockSockets.add(req.socket);
    req.socket.once('close', () => mockSockets.delete(req.socket));
    req.on('data', () => {});
    req.on('end', () => {
      if (req.url === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=wp2-p; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'wp2-ch' }));
        return;
      }
      if (req.url === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=wp2-s; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (req.url === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [
              { group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins', method: 'GET', route: '/api/tapestry/graph/read-thing', summary: 'Read', description: 'Read', inputs: {} },
              {
                group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
                method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'Create', description: 'Create',
                inputs: { name: { schema: { type: 'string' }, required: true } },
                refusals: ['unknown-concept', 'reserved-key', 'made-elsewhere', 'no-superset', 'custom-key-code']
                  .map((code) => ({ status: 400, code, when: code })),
              },
            ],
          },
        }));
        return;
      }
      if (req.url === '/api/deploy-safety/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
        return;
      }
      if (req.url === '/api/tapestry/graph/create-element') {
        if (writeMode === '500') {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, code: 'http-500', error: 'Instance error' }));
          return;
        }
        if (writeMode.startsWith('refuse:')) {
          const code = writeMode.slice('refuse:'.length);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, code, error: `Refused: ${code}` }));
          return;
        }
        if (writeMode.startsWith('unchanged:')) {
          const outcome = writeMode.slice('unchanged:'.length);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, data: { outcome, change: null } }));
          return;
        }
        if (writeMode === 'cut') { req.socket.destroy(); return; }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { outcome: 'created', change: { id: 'chg-wp2-1', at: '2026-12-22T23:57:16.629Z' } } }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });
  await new Promise((r) => mockInst.listen(0, '127.0.0.1', r));
  const instUrl = `http://127.0.0.1:${mockInst.address().port}`;
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: instUrl,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_MAX_PAIRED_BROWSERS: '1',
    TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '1',
  });
  const rlMcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_RATE_LIMITS: 'pair_start=1,pair=1,owner=1',
  }));
  const capMcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: 'https://wp2cap.example.test',
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback',
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_TRUSTED_PROXY: '127.0.0.1,::1',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
    TAPESTRY_MCP_RATE_LIMITS: 'pair_start=100,owner=100,pair=100',
  }));
  try {
    const reg = await registerClient(mcp.origin, { client_name: 'Hosted Brain Client' });
    const unpaired = await openConsent(authorizeUrl(mcp.origin, { clientId: reg.data.client_id }));
    assert(unpaired.status === 403, `unpaired authorize must return 403; got ${unpaired.status}`);
    assert(unpaired.html.includes('/oauth/pair/start'), 'unpaired page must link to /oauth/pair/start when web pairing is on');
    checkPlain('unpaired page (web pairing on)', visibleText(unpaired.html));

    const unpairedPost = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: mcp.origin },
      body: '{}',
    });
    const unpairedPostJson = await unpairedPost.json();
    assert(unpairedPost.status === 403, `unpaired POST authorize expected 403; got ${unpairedPost.status}`);
    checkPlain('unpaired POST JSON error', unpairedPostJson.error_description);

    // Prefetch error pages on all three routes
    const prefetchStart = await openWebPairStart(mcp.origin, { headers: { 'Sec-Purpose': 'prefetch' } });
    assert(prefetchStart.status === 400, `prefetch /oauth/pair/start expected 400; got ${prefetchStart.status}`);
    checkPlain('prefetch /oauth/pair/start error page', visibleText(prefetchStart.html));
    const prefetchPair = await openPairPage(`${mcp.origin}/oauth/pair`, { headers: { 'Sec-Purpose': 'prefetch' } });
    assert(prefetchPair.status === 400, `prefetch /oauth/pair expected 400; got ${prefetchPair.status}`);
    checkPlain('prefetch /oauth/pair error page', visibleText(prefetchPair.html));
    const prefetchOwner = await openOwnerPage(mcp.origin, { headers: { 'Sec-Purpose': 'prefetch' } });
    assert(prefetchOwner.status === 400, `prefetch /oauth/owner expected 400; got ${prefetchOwner.status}`);
    checkPlain('prefetch /oauth/owner error page', visibleText(prefetchOwner.html));

    const startPage = await openWebPairStart(mcp.origin);
    assert(startPage.status === 200 && startPage.data && startPage.data.url === `${mcp.origin}/oauth/pair/start`,
      `GET /oauth/pair/start must render challenge page; got status=${startPage.status}`);
    assert(startPage.headers.get('x-frame-options') === 'DENY'
      && /frame-ancestors 'none'/.test(startPage.headers.get('content-security-policy') || '')
      && /no-store/.test(startPage.headers.get('cache-control') || ''),
      'web pairing start page must enforce DENY framing and no-store');
    assert(/SameSite=Strict/i.test(startPage.headers.get('set-cookie') || ''), 'web pairing start must set a SameSite=Strict CSRF cookie');
    checkPlain('web pairing start page HTML', visibleText(startPage.html));
    checkPlain('web pairing start prompt text', startPage.data.content);
    checkScriptMessages('web pairing start page', startPage.html);

    // Start page JSON errors (stranger, used start replay, bad origin, missing auth)
    const startStranger = await submitWebPairStart(mcp.origin, startPage, STRANGER);
    assert(startStranger.status === 403, `stranger start expected 403; got ${startStranger.status}`);
    checkPlain('start page stranger error', startStranger.json.error_description);
    const startFirstOk = await submitWebPairStart(mcp.origin, startPage, OWNER);
    assert(startFirstOk.status === 200, `owner start expected 200; got ${startFirstOk.status}`);
    const startUnknown = await submitWebPairStart(mcp.origin, startPage, OWNER);
    assert(startUnknown.status === 400, `used start replay expected 400; got ${startUnknown.status}`);
    checkPlain('start page unknown/used error', startUnknown.json.error_description);

    // Pair error pages (missing token, invalid token, expired link)
    const missingTok = await openPairPage(`${mcp.origin}/oauth/pair`);
    assert(missingTok.status === 400, `missing token expected 400; got ${missingTok.status}`);
    checkPlain('missing token error page', visibleText(missingTok.html));
    const badTok = await openPairPage(`${mcp.origin}/oauth/pair?token=not-a-real-token`);
    assert(badTok.status === 400, `invalid token expected 400; got ${badTok.status}`);
    checkPlain('invalid token error page', visibleText(badTok.html));

    const startExp = await openWebPairStart(mcp.origin);
    const issuedExp = await submitWebPairStart(mcp.origin, startExp, OWNER);
    assert(issuedExp.status === 200, 'issued link for expiry scan');
    await sleep(1150);
    const expPage = await openPairPage(issuedExp.json.url);
    assert(expPage.status === 400, `expired link expected 400; got ${expPage.status}`);
    checkPlain('expired link error page', visibleText(expPage.html));

    // Redeem page HTML + script + prompt text, bad kind error, wrong code error, unknown pair POST error, used link page
    const startOk = await openWebPairStart(mcp.origin);
    const issuedOk = await submitWebPairStart(mcp.origin, startOk, OWNER);
    assert(issuedOk.status === 200, 'issued link for redeem scan');
    const pairPage = await openPairPage(issuedOk.json.url);
    assert(pairPage.status === 200 && pairPage.data, 'open pair page');
    checkPlain('pair redeem page HTML', visibleText(pairPage.html));
    checkPlain('pair redeem prompt text', pairPage.data.content);
    checkScriptMessages('pair redeem page', pairPage.html);

    const badKindPair = await submitPair(mcp.origin, pairPage, OWNER, { code: issuedOk.json.code, event: { kind: 1 } });
    assert(badKindPair.status === 400, `bad kind pair expected 400; got ${badKindPair.status}`);
    checkPlain('pair bad kind JSON error', badKindPair.json.error_description);
    assert(!/27235/.test(badKindPair.json.error_description || ''), `pair bad kind error must be plain words without event kind number; got: ${badKindPair.json.error_description}`);

    // Pair wrong-URL (`u` tag) error, too many incorrect pairing codes (429), and unparseable JSON on pair/pair-start/owner-view
    const pairPageBadU = await openPairPage(issuedOk.json.url);
    const badUPair = await submitPair(mcp.origin, pairPageBadU, OWNER, { code: issuedOk.json.code, event: { u: `${mcp.origin}/oauth/other` } });
    assert(badUPair.status === 400, `pair bad u tag expected 400; got ${badUPair.status}`);
    checkPlain('pair bad u tag JSON error', badUPair.json.error_description);

    const badJsonPair = await fetch(`${mcp.origin}/oauth/pair`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: '{bad' });
    checkPlain('pair unparseable JSON error', (await badJsonPair.json()).error_description);
    const badJsonStart = await fetch(`${mcp.origin}/oauth/pair/start`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: '{bad' });
    checkPlain('pair start unparseable JSON error', (await badJsonStart.json()).error_description);
    const badJsonOwner = await fetch(`${mcp.origin}/oauth/owner/view`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: '{bad' });
    checkPlain('owner view unparseable JSON error', (await badJsonOwner.json()).error_description);

    const pairPage2 = await openPairPage(issuedOk.json.url);
    const wrongCodeVal = issuedOk.json.code === 'AAAA-AAAA' ? 'BBBB-BBBB' : 'AAAA-AAAA';
    const wrongCode = await submitPair(mcp.origin, pairPage2, OWNER, { code: wrongCodeVal });
    assert(wrongCode.status === 400, 'wrong code expected 400');
    checkPlain('pair wrong code JSON error', wrongCode.json.error_description);
    // Exhaust MAX_PAIR_CODE_ATTEMPTS (5) to check the 429 "Too many incorrect pairing codes" error text
    let tooManyCodesRes = null;
    for (let i = 0; i < 6 && !tooManyCodesRes; i += 1) {
      const pTry = await openPairPage(issuedOk.json.url);
      const rTry = await submitPair(mcp.origin, pTry, OWNER, { code: wrongCodeVal });
      if (rTry.status === 429) tooManyCodesRes = rTry;
    }
    assert(tooManyCodesRes && tooManyCodesRes.status === 429, `expected 429 too many incorrect pairing codes; got ${show(tooManyCodesRes)}`);
    checkPlain('pair too many incorrect codes 429 JSON error', tooManyCodesRes.json.error_description);

    // Issue a fresh link to complete pairing cleanly
    const startOk2 = await openWebPairStart(mcp.origin);
    const issuedOk2 = await submitWebPairStart(mcp.origin, startOk2, OWNER);
    const pairPageOk = await openPairPage(issuedOk2.json.url);
    const pairedDom = await runPairingScriptInFakeDom(pairPageOk.html, {
      kind: 'pair',
      fetchResponse: { ok: true, status: 200, body: { paired: true, browser_id: 'browser_wp2dom' } },
    });
    checkPlain('pair page rendered paired DOM text', pairedDom.statusText);
    const paired = await submitPair(mcp.origin, pairPageOk, OWNER, { code: issuedOk2.json.code });
    assert(paired.status === 200, 'pair succeed');
    const usedPairPost = await submitPair(mcp.origin, pairPageOk, OWNER, { code: issuedOk2.json.code });
    assert(usedPairPost.status === 400, `used pair POST expected 400; got ${usedPairPost.status}`);
    checkPlain('pair used POST JSON error', usedPairPost.json.error_description);
    const usedPage = await openPairPage(issuedOk2.json.url);
    assert(usedPage.status === 400, 'used link expected 400');
    checkPlain('used link error page', visibleText(usedPage.html));

    // Create a phase-1 approval and writes (created, unchanged/already-exists/already-there/already-element,
    // http-500, real brain refusal codes unknown-concept/reserved-key/made-elsewhere/no-superset, and cut/unknown)
    // so the filled owner page exercises every display formatter!
    const flow = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 offline_access',
      pairCookie: paired.cookie,
      approvedWrites: 'phase-1',
    });
    writeMode = 'ok';
    await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'One' } }, 1);
    writeMode = 'unchanged:already-exists';
    await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'OneAgain' } }, 2);
    writeMode = 'unchanged:already-there';
    await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'LinkAgain' } }, 3);
    writeMode = 'unchanged:already-element';
    await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'MemAgain' } }, 4);
    writeMode = '500';
    await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'Fail500' } }, 5);
    for (const [idx, code] of ['unknown-concept', 'reserved-key', 'made-elsewhere', 'no-superset', 'custom-key-code'].entries()) {
      writeMode = `refuse:${code}`;
      await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: `Ref${idx}` } }, 10 + idx);
    }
    writeMode = 'cut';
    await mcpRpc(mcp, flow.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'Cut' } }, 20);

    // Owner page HTML + script + prompt text + all owner JSON errors + both removal/end-access prompts + filled page DOM scan
    const ownerPg = await openOwnerPage(mcp.origin);
    assert(ownerPg.status === 200 && ownerPg.data, `GET /oauth/owner expected 200; got ${ownerPg.status}`);
    checkPlain('owner page HTML', visibleText(ownerPg.html));
    checkPlain('owner view prompt text', ownerPg.data.content);
    checkScriptMessages('owner page', ownerPg.html);

    const ownerStranger = await submitOwnerView(mcp.origin, ownerPg, STRANGER);
    assert(ownerStranger.status === 403, `owner page stranger expected 403; got ${ownerStranger.status}`);
    checkPlain('owner page stranger JSON error', ownerStranger.json.error_description);
    const ownerNoAuth = await submitOwnerView(mcp.origin, ownerPg, OWNER, { auth: '' });
    assert(ownerNoAuth.status === 400, `owner no auth expected 400; got ${ownerNoAuth.status}`);
    checkPlain('owner page missing auth JSON error', ownerNoAuth.json.error_description);
    const ownerBadKind = await submitOwnerView(mcp.origin, ownerPg, OWNER, { event: { kind: 1 } });
    assert(ownerBadKind.status === 400, `owner bad kind expected 400; got ${ownerBadKind.status}`);
    checkPlain('owner page bad kind JSON error', ownerBadKind.json.error_description);
    // Use a different loopback Origin so the request passes loopbackTunnelGuard and reaches owner-page.js's own wrong-origin checks!
    const otherLoopbackOrigin = 'http://127.0.0.1:1';
    const ownerBadOrigin = await submitOwnerView(mcp.origin, ownerPg, OWNER, { origin: otherLoopbackOrigin });
    assert(ownerBadOrigin.status === 403 && /management page/i.test(ownerBadOrigin.json.error_description || ''),
      `owner view bad origin expected owner-page.js 403; got ${show(ownerBadOrigin)}`);
    checkPlain('owner view bad origin JSON error', ownerBadOrigin.json.error_description);
    const ownerBadCookie = await submitOwnerView(mcp.origin, ownerPg, OWNER, { cookie: '' });
    assert(ownerBadCookie.status === 403, `owner bad cookie expected 403; got ${ownerBadCookie.status}`);
    checkPlain('owner page bad cookie JSON error', ownerBadCookie.json.error_description);

    const ownerPg2 = await openOwnerPage(mcp.origin);
    const ownerViewRes = await submitOwnerView(mcp.origin, ownerPg2, OWNER);
    assert(ownerViewRes.status === 200 && ownerViewRes.json && ownerViewRes.json.browsers.length === 1 && ownerViewRes.json.approvals.length === 1,
      `owner view expected 1 browser and 1 approval; got ${show(ownerViewRes)}`);
    checkPlain('owner browser removal prompt', ownerViewRes.json.browsers[0].remove_action.content);
    checkPlain('owner end-access prompt', ownerViewRes.json.approvals[0].end_action.content);

    // Owner action wrong-origin check (reaches owner-page.js completeOwnerAction directly)
    const ownerActionBadOrigin = await submitOwnerAction(
      mcp.origin,
      ownerViewRes.json.approvals[0].end_action,
      ownerViewRes.cookie,
      OWNER,
      { origin: otherLoopbackOrigin },
    );
    assert(ownerActionBadOrigin.status === 403 && /management page/i.test(ownerActionBadOrigin.json.error_description || ''),
      `owner action bad origin expected owner-page.js 403; got ${show(ownerActionBadOrigin)}`);
    checkPlain('owner action bad origin JSON error', ownerActionBadOrigin.json.error_description);

    // Owner view replay & unknown removal JSON errors
    const ownerReplay = await submitOwnerView(mcp.origin, ownerPg2, OWNER);
    assert(ownerReplay.status === 400, `owner view replay expected 400; got ${ownerReplay.status}`);
    checkPlain('owner view replay JSON error', ownerReplay.json.error_description);
    const unknownRemoval = await submitOwnerAction(mcp.origin, {
      ...ownerViewRes.json.approvals[0].end_action,
      request_id: 'owna_0000000000000000',
    }, ownerViewRes.cookie, OWNER);
    assert(unknownRemoval.status === 400, `unknown removal expected 400; got ${unknownRemoval.status}`);
    checkPlain('owner unknown removal JSON error', unknownRemoval.json.error_description);

    // Render the filled owner page in a fake DOM (including a revoked row + unreadable-record notice + unknown failed outcome)
    // and scan every rendered row for plain words and zero raw forms!
    const { formatWriteOutcomePlain, formatStatePlain } = await import('../clients/mcp/src/oauth/plain-words.js');
    const filledPayload = {
      ...ownerViewRes.json,
      approvals: [
        ...ownerViewRes.json.approvals,
        {
          ...ownerViewRes.json.approvals[0],
          id: 'grant_revoked_sample',
          short_id: 'revoked_samp',
          state: 'revoked',
          state_display: formatStatePlain('revoked'),
          end_action: null,
        },
      ],
    };
    const rendered = await renderOwnerPageInFakeDom(ownerPg2.html, { viewPayload: filledPayload });
    const allRendered = `${rendered.browsersText}\n${rendered.approvalsText}\n${rendered.writesText}\n${rendered.writesWarnText}\n${rendered.statusText}`;
    checkPlain('owner filled page rendered DOM', allRendered);
    for (const rawRe of RAW_DISPLAY_FORMS) {
      assert(!rawRe.test(allRendered), `filled owner page must show plain words, not raw ${rawRe}; got:\n${allRendered}`);
    }
    assert(rendered.approvalsText.includes('removed'), `revoked approval must show plain state "removed"; got:\n${rendered.approvalsText}`);
    assert(rendered.writesText.includes('no change needed') && rendered.writesText.includes('no change') && !/\bsaved\b/i.test(rendered.writesText),
      `unchanged writes must show "no change needed" and not "saved"; got:\n${rendered.writesText}`);
    for (const expectedPlain of ['that category was not found', 'that identifier is reserved', 'a different action looks after that kind of item', 'that category is missing its main group']) {
      assert(rendered.writesText.includes(expectedPlain),
        `filled owner page must display plain brain refusal wording (${expectedPlain}); got:\n${rendered.writesText}`);
    }
    // Unchanged vs changed writes check on the shared formatter & writes list CLI
    const unkFailedPlain = formatWriteOutcomePlain({ ok: false, outcome: 'unexpected-raw-outcome', changeId: null });
    assert(unkFailedPlain.isUnknown === true && unkFailedPlain.changeNote === 'change not known' && !/no change\b/i.test(unkFailedPlain.changeNote),
      `unknown failed outcome must report change not known; got ${show(unkFailedPlain)}`);
    // Verify stored values stayed raw (phase-1, graph create-element, declared refusal code, and unknown for 500)
    assert(ownerViewRes.json.approvals[0].writes === 'phase-1', 'stored approval writes level must stay phase-1');
    assert(ownerViewRes.json.writes.entries.some((w) => w.operation === 'graph create-element' && w.errorCode === 'unknown-concept')
      && ownerViewRes.json.writes.entries.some((w) => w.operation === 'graph create-element' && w.outcome === 'unknown' && w.errorCode === 'outcome-unknown'),
      `stored write audit entries must keep raw operation, declared refusal code, and unknown for 500; got ${show(ownerViewRes.json.writes.entries)}`);

    // Scan "browser not found", "access not found", "Too many confirmed views", and unreadable write record notice!
    const { createOwnerPageService } = await import('../clients/mcp/src/oauth/owner-page.js');
    const wp2Svc = createOwnerPageService({
      ownerView: {
        async listPairedBrowsers() { return [{ id: 'browser_gone', state: 'active', label: 'Gone', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokePairedBrowser() { return { ok: false, reason: 'unknown' }; },
        async listGrants() { return [{ id: 'grant_gone', state: 'active', client_id: 'c', client_name: 'GoneBot', writes: 'off', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokeGrant() { return { ok: false, reason: 'unknown' }; },
        async listWrites() { throw new Error('EISDIR'); },
      },
      ownerAuth: {
        browserConfirmScript: () => 'async function confirmOwnerAction() { return { res: { ok: true }, out: {} }; }',
        async verifyOwnerAction() { return { ok: true, pubkey: OWNER.pubkey }; },
      },
      issuer: 'https://wp2unit.example.test',
      maxSpentViews: 1,
    });
    const uPg1 = wp2Svc.openOwnerPage();
    const uBody1 = { request_id: uPg1.entry.requestId, csrf: uPg1.entry.csrf, challenge: uPg1.entry.challenge, view_token: uPg1.entry.viewToken };
    const uView1 = await wp2Svc.completeOwnerView({ headers: new Headers({ origin: 'https://wp2unit.example.test', cookie: uPg1.setCsrfCookie.split(';')[0] }) }, JSON.stringify(uBody1), uBody1);
    assert(uView1.ok && uView1.data.writes.unreadable === true, 'unreadable writes notice');
    checkPlain('owner unreadable writes notice', uView1.data.writes.unavailableMessage);
    const uActCookie = uView1.setCsrfCookie.split(';')[0];
    const bNotFound = await wp2Svc.completeRemoveBrowser(
      { headers: new Headers({ origin: 'https://wp2unit.example.test', cookie: uActCookie }) },
      JSON.stringify(uView1.data.browsers[0].remove_action),
      uView1.data.browsers[0].remove_action,
    );
    assert(bNotFound.status === 404, `browser not found expected 404; got ${show(bNotFound)}`);
    checkPlain('owner browser not found 404 error', bNotFound.description);
    const gNotFound = await wp2Svc.completeEndApproval(
      { headers: new Headers({ origin: 'https://wp2unit.example.test', cookie: uActCookie }) },
      JSON.stringify(uView1.data.approvals[0].end_action),
      uView1.data.approvals[0].end_action,
    );
    assert(gNotFound.status === 404, `access not found expected 404; got ${show(gNotFound)}`);
    checkPlain('owner access not found 404 error', gNotFound.description);
    const uPg2 = wp2Svc.openOwnerPage();
    const uBody2 = { request_id: uPg2.entry.requestId, csrf: uPg2.entry.csrf, challenge: uPg2.entry.challenge, view_token: uPg2.entry.viewToken };
    const tooManyViews = await wp2Svc.completeOwnerView({ headers: new Headers({ origin: 'https://wp2unit.example.test', cookie: uPg2.setCsrfCookie.split(';')[0] }) }, JSON.stringify(uBody2), uBody2);
    assert(tooManyViews.status === 503, `too many confirmed views expected 503; got ${show(tooManyViews)}`);
    checkPlain('owner too many confirmed views 503 error', tooManyViews.description);

    // "Too many" 429 pages & JSON errors on pair_start, pair, and owner routes
    assert((await openWebPairStart(rlMcp.origin)).status === 200, 'rl pair_start #1');
    const rlStart429 = await openWebPairStart(rlMcp.origin);
    assert(rlStart429.status === 429, `rl pair_start #2 expected 429; got ${rlStart429.status}`);
    checkPlain('429 /oauth/pair/start page', visibleText(rlStart429.html));
    const rlStartPost429 = await fetch(`${rlMcp.origin}/oauth/pair/start`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: rlMcp.origin }, body: '{}' });
    assert(rlStartPost429.status === 429, `rl POST /oauth/pair/start expected 429; got ${rlStartPost429.status}`);
    checkPlain('429 JSON too many requests error', (await rlStartPost429.json()).error_description);
    assert((await openPairPage(`${rlMcp.origin}/oauth/pair`)).status === 400, 'rl pair #1');
    const rlPair429 = await openPairPage(`${rlMcp.origin}/oauth/pair`);
    assert(rlPair429.status === 429, `rl pair #2 expected 429; got ${rlPair429.status}`);
    checkPlain('429 /oauth/pair page', visibleText(rlPair429.html));
    assert((await openOwnerPage(rlMcp.origin)).status === 200, 'rl owner #1');
    const rlOwner429 = await openOwnerPage(rlMcp.origin);
    assert(rlOwner429.status === 429, `rl owner #2 expected 429; got ${rlOwner429.status}`);
    checkPlain('429 /oauth/owner page', visibleText(rlOwner429.html));

    // "Too many" 503 JSON error on POST /oauth/pair/start when bounded spent starts reach capacity
    const { createPairingService } = await import('../clients/mcp/src/oauth/pairing.js');
    const { FileOAuthStore } = await import('../clients/mcp/src/oauth/store.js');
    const wp2PairStore = new FileOAuthStore(path.join(tmp('tapestry-mcp-wp2-paircap-'), 'oauth.json'));
    await wp2PairStore.setIssuer('https://wp2cap.example.test', { pairLinkTtlSec: 300 });
    const wp2PairSvc = createPairingService({
      store: wp2PairStore,
      issuer: 'https://wp2cap.example.test',
      allowedPubkeys: new Set([OWNER.pubkey]),
      webPairing: true,
      ownerPage: true,
      maxSpentStarts: 1,
    });
    const wp2Sp1 = await wp2PairSvc.openWebPairStartPage();
    const wp2Sp1Body = JSON.stringify({ request_id: wp2Sp1.entry.requestId, csrf: wp2Sp1.entry.csrf, challenge: wp2Sp1.entry.challenge, page_token: wp2Sp1.entry.pageToken });
    const wp2Sp1Ok = await wp2PairSvc.completeWebPairStart(
      { headers: new Headers({ origin: 'https://wp2cap.example.test', cookie: wp2Sp1.setCsrfCookie.split(';')[0], authorization: nostrAuth(signApproval(OWNER, { url: 'https://wp2cap.example.test/oauth/pair/start', body: wp2Sp1Body, content: wp2Sp1.entry.content })) }) },
      wp2Sp1Body,
      JSON.parse(wp2Sp1Body),
    );
    assert(wp2Sp1Ok.ok === true, `wp2 first start expected ok; got ${show(wp2Sp1Ok)}`);
    const wp2Sp2 = await wp2PairSvc.openWebPairStartPage();
    const wp2Sp2Body = JSON.stringify({ request_id: wp2Sp2.entry.requestId, csrf: wp2Sp2.entry.csrf, challenge: wp2Sp2.entry.challenge, page_token: wp2Sp2.entry.pageToken });
    const wp2Sp2Full = await wp2PairSvc.completeWebPairStart(
      { headers: new Headers({ origin: 'https://wp2cap.example.test', cookie: wp2Sp2.setCsrfCookie.split(';')[0], authorization: nostrAuth(signApproval(OWNER, { url: 'https://wp2cap.example.test/oauth/pair/start', body: wp2Sp2Body, content: wp2Sp2.entry.content })) }) },
      wp2Sp2Body,
      JSON.parse(wp2Sp2Body),
    );
    assert(wp2Sp2Full.status === 503, `expected 503 when spent starts reach cap; got ${show(wp2Sp2Full)}`);
    checkPlain('503 POST /oauth/pair/start error', wp2Sp2Full.description);
    assert(capMcp && capMcp.origin, 'capMcp kept cleanly started with named proxy');
  } finally {
    await mcp.close();
    await rlMcp.close();
    await capMcp.close();
    for (const s of mockSockets) try { s.destroy(); } catch { /* ignore */ }
    await new Promise((r) => mockInst.close(r));
  }
});

test('WP3: owner pairs a browser from /oauth/pair/start with zero terminal commands and authorizes MCP reads; CLI pairing still works alongside', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_WEB_PAIRING: 'on', TAPESTRY_MCP_OWNER_PAGE: 'on' }));
  try {
    // 1. Complete browser pairing purely over HTTP (no tapestry-mcp pair CLI call).
    const startPage = await openWebPairStart(mcp.origin);
    assert(startPage.status === 200 && startPage.data, 'expected web pair start page');
    const issued = await submitWebPairStart(mcp.origin, startPage, OWNER, { label: 'Hosted Browser' });
    assert(issued.status === 200 && issued.json && issued.json.url && issued.json.code && issued.json.id,
      `POST /oauth/pair/start must return one-time link and separate code; got ${show(issued)}`);
    assert(issued.json.url.startsWith(`${mcp.origin}/oauth/pair?token=`), `unexpected link URL: ${issued.json.url}`);
    assert(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(issued.json.code), `unexpected 8-char code format: ${issued.json.code}`);
    assert(!issued.json.url.includes(issued.json.code.replace('-', '')), 'pairing code must never appear inside the URL');

    // Replaying the same start challenge must fail (single use).
    const replayStart = await submitWebPairStart(mcp.origin, startPage, OWNER, { label: 'Replay' });
    assert(replayStart.status === 400, `replaying /oauth/pair/start challenge must fail 400; got ${replayStart.status}`);

    // 2. Redeem the issued link + code on /oauth/pair.
    const pairPage = await openPairPage(issued.json.url);
    assert(pairPage.status === 200 && pairPage.data, `GET issued pairing link failed: ${pairPage.status}`);
    const paired = await submitPair(mcp.origin, pairPage, OWNER, { code: issued.json.code });
    assert(paired.status === 200 && paired.json && paired.json.paired === true && paired.cookie,
      `POST /oauth/pair with web-issued link and code must succeed; got ${show(paired)}`);

    // 3. Use that paired browser cookie to complete full OAuth authorize + /mcp read.
    const reg = await registerClient(mcp.origin, { client_name: 'Web Paired Assistant' });
    const flow = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      pairCookie: paired.cookie,
    });
    const tools = await mcpRpc(mcp, flow.tokens.access_token, 'tools/list', {}, 1);
    assert(tools.status === 200 && tools.rpc && tools.rpc.result && Array.isArray(tools.rpc.result.tools) && tools.rpc.result.tools.length > 0,
      `web-paired browser grant must complete /mcp tools/list; got ${show(tools)}`);

    // 4. Terminal `tapestry-mcp pair` still works alongside web pairing.
    const cliPair = await pairBrowser(mcp, { label: 'Terminal Browser' });
    assert(cliPair.cookie && cliPair.browserId !== paired.json.browser_id,
      'terminal pairing must continue working when TAPESTRY_MCP_WEB_PAIRING=on');
  } finally {
    await mcp.close();
  }
});

test('WP4: stranger cannot issue a link or pair with a wrong code, used link, expired link, or stranger approval', async () => {
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '1',
  }));
  try {
    // 1. Stranger approval on POST /oauth/pair/start is refused 403 and issues no link.
    const strangerStart = await openWebPairStart(mcp.origin);
    const strangerPost = await submitWebPairStart(mcp.origin, strangerStart, STRANGER);
    assert(strangerPost.status === 403 && (!strangerPost.json || !strangerPost.json.url),
      `stranger approval on /oauth/pair/start must fail 403 without issuing a link; got ${show(strangerPost)}`);

    // Cross-origin or missing CSRF on POST /oauth/pair/start is refused 403.
    const badOriginStart = await openWebPairStart(mcp.origin);
    const badOriginRes = await submitWebPairStart(mcp.origin, badOriginStart, OWNER, { origin: 'https://evil.example' });
    assert(badOriginRes.status === 403, `cross-origin POST /oauth/pair/start must fail 403; got ${badOriginRes.status}`);
    const noCsrfRes = await submitWebPairStart(mcp.origin, badOriginStart, OWNER, { cookie: null });
    assert(noCsrfRes.status === 403, `missing CSRF cookie on POST /oauth/pair/start must fail 403; got ${noCsrfRes.status}`);

    // 2. Owner issues a link (short 1s TTL for expiry test below) — test expired link first.
    const expStart = await openWebPairStart(mcp.origin);
    const expIssued = await submitWebPairStart(mcp.origin, expStart, OWNER);
    assert(expIssued.status === 200 && expIssued.json.url, 'owner start must issue link for expiry test');
    await sleep(1150);
    const expOpen = await openPairPage(expIssued.json.url);
    assert(expOpen.status === 400 && /expired/i.test(expOpen.html),
      `expired web-issued link must fail 400; got status=${expOpen.status}`);
  } finally {
    await mcp.close();
  }

  // 3. Longer TTL server for stranger approval, wrong code, and used link checks.
  const mcpLong = await startMcpHttp(baseEnv({ TAPESTRY_MCP_WEB_PAIRING: 'on', TAPESTRY_MCP_OWNER_PAGE: 'on' }));
  try {
    const startPage = await openWebPairStart(mcpLong.origin);
    const issued = await submitWebPairStart(mcpLong.origin, startPage, OWNER);
    assert(issued.status === 200 && issued.json.url && issued.json.code, 'owner start must issue link');

    // Stranger with leaked link + real code cannot pair (403) and does NOT consume the link.
    const page1 = await openPairPage(issued.json.url);
    const strangerRedeem = await submitPair(mcpLong.origin, page1, STRANGER, { code: issued.json.code });
    assert(strangerRedeem.status === 403 && !strangerRedeem.cookie,
      `stranger approval on /oauth/pair must fail 403; got ${show(strangerRedeem)}`);

    // Wrong code (even with owner approval) cannot pair (400) and does NOT consume the link.
    const page2 = await openPairPage(issued.json.url);
    const wrongCode = issued.json.code === 'AAAA-AAAA' ? 'BBBB-BBBB' : 'AAAA-AAAA';
    const wrongRedeem = await submitPair(mcpLong.origin, page2, OWNER, { code: wrongCode });
    assert(wrongRedeem.status === 400 && !wrongRedeem.cookie,
      `wrong pairing code must fail 400; got ${show(wrongRedeem)}`);

    // Real owner with real code still succeeds, then reusing the spent link fails 400.
    const goodRedeem = await submitPair(mcpLong.origin, page2, OWNER, { code: issued.json.code });
    assert(goodRedeem.status === 200 && goodRedeem.json.paired === true && goodRedeem.cookie,
      `valid owner + code must still succeed after stranger/wrong-code attempts; got ${show(goodRedeem)}`);
    const reusedOpen = await openPairPage(issued.json.url);
    assert(reusedOpen.status === 400 && /already been used/i.test(reusedOpen.html),
      `used web-issued pairing link must fail 400; got status=${reusedOpen.status}`);
  } finally {
    await mcpLong.close();
  }
});

test('WP5: two-account regression test: unpaired stranger is refused, and an auth code approved in owner browser is strictly bound to client, redirect, PKCE, and single use', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_WEB_PAIRING: 'on', TAPESTRY_MCP_OWNER_PAGE: 'on' }));
  try {
    // Owner pairs browser via web pairing.
    const startPage = await openWebPairStart(mcp.origin);
    const issued = await submitWebPairStart(mcp.origin, startPage, OWNER);
    const pairPage = await openPairPage(issued.json.url);
    const paired = await submitPair(mcp.origin, pairPage, OWNER, { code: issued.json.code });
    assert(paired.status === 200 && paired.cookie, 'owner browser pairing failed');

    const redirectA = 'http://127.0.0.1:43210/callback';
    const redirectB = 'http://127.0.0.1:43211/callback';
    const clientA = await registerClient(mcp.origin, { client_name: 'Assistant A', redirect_uris: [redirectA] });
    const clientB = await registerClient(mcp.origin, { client_name: 'Assistant B', redirect_uris: [redirectB] });

    const strangerVerifier = 'stranger_pkce_verifier_0123456789_abcdefghijk';
    const strangerState = 'stranger_session_state_token';
    const authLink = authorizeUrl(mcp.origin, {
      clientId: clientA.data.client_id,
      redirectUri: redirectA,
      verifier: strangerVerifier,
      state: strangerState,
    });

    // 1. Stranger opening the authorize URL in an unpaired browser is refused 403 with no code leaked.
    const unpaired = await openConsent(authLink);
    assert(unpaired.status === 403 && !/code=/.test(unpaired.html) && !unpaired.headers.get('location'),
      `unpaired stranger must be refused 403 with no code; got status=${unpaired.status}`);

    // 2. If that URL is opened and approved in the owner's paired browser, the server returns a code bound to
    //    clientA, redirectA, strangerState, and PKCE challenge — staying inside the owner's browser redirect.
    const consentPage = await openConsent(authLink, { pairCookie: paired.cookie });
    assert(consentPage.status === 200 && consentPage.data, 'expected consent page in owner paired browser');
    const approved = await approveConsent(mcp.origin, consentPage, OWNER, { pairCookie: paired.cookie });
    assert(approved.status === 200 && approved.json && approved.json.redirect_to, `approval failed: ${show(approved)}`);
    const cb = new URL(approved.json.redirect_to);
    const code = cb.searchParams.get('code');
    assert(code && cb.searchParams.get('state') === strangerState && cb.searchParams.get('iss') === mcp.origin,
      `callback redirect must carry code, exact state, and iss for assistant session verification; got ${approved.json.redirect_to}`);

    // 3. Another client cannot redeem the code; wrong redirect cannot redeem; wrong PKCE verifier cannot redeem.
    const wrongClient = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code,
      client_id: clientB.data.client_id,
      redirect_uri: redirectA,
      code_verifier: strangerVerifier,
      resource: mcp.mcpUrl,
    });
    assert(wrongClient.status === 400, `different client must not redeem auth code; got ${show(wrongClient)}`);

    // Re-issue a fresh code to test mismatched redirect_uri independently.
    const consentRedirect = await openConsent(authLink, { pairCookie: paired.cookie });
    const approvedRedirect = await approveConsent(mcp.origin, consentRedirect, OWNER, { pairCookie: paired.cookie });
    const codeRedirect = new URL(approvedRedirect.json.redirect_to).searchParams.get('code');
    const wrongRedirect = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: codeRedirect,
      client_id: clientA.data.client_id,
      redirect_uri: redirectB,
      code_verifier: strangerVerifier,
      resource: mcp.mcpUrl,
    });
    assert(wrongRedirect.status === 400 && wrongRedirect.json && wrongRedirect.json.error === 'invalid_grant',
      `mismatched redirect_uri must fail 400 invalid_grant; got ${show(wrongRedirect)}`);

    // Re-issue a fresh code to test wrong PKCE verifier and replay revocation independently.
    const consent2 = await openConsent(authLink, { pairCookie: paired.cookie });
    const approved2 = await approveConsent(mcp.origin, consent2, OWNER, { pairCookie: paired.cookie });
    const code2 = new URL(approved2.json.redirect_to).searchParams.get('code');
    const wrongVerifier = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: code2,
      client_id: clientA.data.client_id,
      redirect_uri: redirectA,
      code_verifier: 'wrong_verifier_0123456789_abcdefghijklmnopqrst',
      resource: mcp.mcpUrl,
    });
    assert(wrongVerifier.status === 400, `wrong PKCE verifier must be refused; got ${show(wrongVerifier)}`);

    // 4. Legitimate single exchange works, and any second exchange (replay) fails 400 AND revokes the grant immediately.
    const consent3 = await openConsent(authLink, { pairCookie: paired.cookie });
    const approved3 = await approveConsent(mcp.origin, consent3, OWNER, { pairCookie: paired.cookie });
    const code3 = new URL(approved3.json.redirect_to).searchParams.get('code');
    const firstExchange = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: code3,
      client_id: clientA.data.client_id,
      redirect_uri: redirectA,
      code_verifier: strangerVerifier,
      resource: mcp.mcpUrl,
    });
    assert(firstExchange.status === 200 && firstExchange.json.access_token, `first exchange failed: ${show(firstExchange)}`);
    const beforeReplay = await mcpRpc(mcp, firstExchange.json.access_token, 'tools/list', {}, 1);
    assert(beforeReplay.status === 200, 'token must work before code replay');

    const replayExchange = await tokenPost(mcp.origin, {
      grant_type: 'authorization_code',
      code: code3,
      client_id: clientA.data.client_id,
      redirect_uri: redirectA,
      code_verifier: strangerVerifier,
      resource: mcp.mcpUrl,
    });
    assert(replayExchange.status === 400 && replayExchange.json && replayExchange.json.error === 'invalid_grant',
      `code replay must fail 400 invalid_grant; got ${show(replayExchange)}`);
    const afterReplay = await mcpRpc(mcp, firstExchange.json.access_token, 'tools/list', {}, 2);
    assert(afterReplay.status === 401, `code replay must revoke the grant immediately; got ${afterReplay.status}`);
  } finally {
    await mcp.close();
  }
});

// ── HTTP writes hardening (write-ahead audit, ruling, admin key, sanitization, proxies, sliding window, owner view) ──

test('HW8: writes distinguish not-sent, refused, and unknown outcomes, hide machine details from assistants, and print non-contradictory writes list lines', async () => {
  // Controllable instance proxy covering normal, sign-in refused, redirect, 413, declared 503, gateway 504 JSON/HTML,
  // cut connection, timeout, drop-after-safety (ECONNREFUSED in callOperation), nothing listening, and SIGKILL mid-call.
  let mode = 'normal';
  let authMode = 'ok';
  const savedOnBrain = [];
  const openSockets = new Set();
  let mockClosed = false;
  let dropAfterRoleArmed = false;
  const mockInst = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', async () => {
      if (req.url === '/api/auth/verify-user') {
        if (authMode === 'refuse') {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ authorized: false, error: 'key not allowed' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw8-pending; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'hw8-ch' }));
        return;
      }
      if (req.url === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw8-sid; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (req.url === '/api/tapestry/operations') {
        const closeNow = mode === 'drop-after-safety' && dropAfterRoleArmed && !mockClosed;
        if (closeNow) {
          mockClosed = true;
          mockInst.close();
          // close() leaves open connections open, and the client can send its write on one of them. So each other
          // connection is ended, and seen closed from both sides, before this answer lets the client go on.
          const others = [...openSockets].filter((s) => s !== req.socket);
          await Promise.all(others.map((s) => new Promise((done) => { s.once('close', done); s.end(); })));
        }
        res.writeHead(200, { 'Content-Type': 'application/json', ...(closeNow ? { Connection: 'close' } : {}) });
        res.end(JSON.stringify({
          success: true,
          data: {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [
              {
                group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins',
                method: 'GET', route: '/api/tapestry/graph/read-thing',
                summary: 'Read', description: 'Read', inputs: {},
              },
              {
                group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
                method: 'POST', route: '/api/tapestry/graph/create-element',
                summary: 'Create element', description: 'Create',
                inputs: { name: { schema: { type: 'string' }, required: true } },
                refusals: [{ status: 503, code: 'instance-busy', when: 'busy' }],
              },
            ],
          },
        }));
        return;
      }
      if (req.url === '/api/deploy-safety/status') {
        if (mode === 'drop-after-safety') {
          dropAfterRoleArmed = true;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
        return;
      }
      if (req.url === '/api/tapestry/graph/create-element') {
        const body = JSON.parse(raw || '{}');
        if (mode === 'signin-refused') {
          authMode = 'refuse';
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'sign in required' }));
          return;
        }
        if (mode === 'redirect') {
          res.writeHead(302, { Location: 'http://127.0.0.1:9999/secret-redirect-target' });
          res.end();
          return;
        }
        if (mode === 'too-large') {
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'payload too large' }));
          return;
        }
        if (mode === 'declared-503') {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, code: 'instance-busy', error: 'Instance is busy' }));
          return;
        }
        if (mode === 'gateway-504-json') {
          savedOnBrain.push(body.name);
          res.writeHead(504, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Gateway Timeout', detail: 'SECRET_UPSTREAM_JSON_MARKER' }));
          return;
        }
        if (mode === 'gateway-504-html') {
          savedOnBrain.push(body.name);
          res.writeHead(504, { 'Content-Type': 'text/html' });
          res.end('<html><body>504 Gateway Timeout SECRET_UPSTREAM_HTML_MARKER</body></html>');
          return;
        }
        savedOnBrain.push(body.name);
        if (mode === 'cut') {
          req.socket.destroy();
          return;
        }
        if (mode === 'hang') {
          return; // deliberately never respond until client times out
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: { outcome: 'created', change: { id: `chg-${savedOnBrain.length}`, at: '2026-12-22T12:00:00.000Z' } },
        }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });
  // Every connection counts, one that has sent no request yet included.
  mockInst.on('connection', (socket) => {
    openSockets.add(socket);
    socket.once('close', () => openSockets.delete(socket));
  });
  await new Promise((r) => mockInst.listen(0, '127.0.0.1', r));
  const instUrl = `http://127.0.0.1:${mockInst.address().port}`;
  const storePath = path.join(tmp('tapestry-mcp-hw8-store-'), 'mcp-oauth.json');
  const auditPath = `${storePath}.writes.jsonl`;

  let mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: instUrl,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_TIMEOUT: '1',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Cut Test Bot' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const callWrite = async (name, id) => parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { name },
    }, id)).rpc);

    // 1. Normal write -> saved on brain (count 1)
    mode = 'normal';
    const okRes = await callWrite('NormalNote', 1);
    assert(!okRes.isError, `normal write should succeed; got ${show(okRes)}`);
    assert(savedOnBrain.length === 1, 'brain received 1 write');

    // 2. Sign-in refused during write -> not-sent, assistant told nothing changed, 0 new writes saved, no URL leaked
    mode = 'signin-refused';
    const siRes = await callWrite('SignInRefusedNote', 2);
    authMode = 'ok';
    assert(siRes.isError && siRes.json && siRes.json.code === 'not-sent'
      && /nothing changed/i.test(siRes.json.error || '') && !String(siRes.json.error || '').includes(instUrl),
      `sign-in refused must return not-sent without leaking URL; got ${show(siRes)}`);
    assert(savedOnBrain.length === 1, 'sign-in refused write must not save on brain');

    // 3. 302 redirect -> refused (nothing changed, no redirect URL or internal host leaked)
    mode = 'redirect';
    const redirRes = await callWrite('RedirectNote', 3);
    assert(redirRes.isError && redirRes.json && redirRes.json.code === 'http-redirect'
      && /nothing changed/i.test(redirRes.json.error || '') && !/no answer arrived/i.test(redirRes.json.error || '')
      && !String(redirRes.json.error || '').includes('secret-redirect-target')
      && !String(redirRes.json.error || '').includes(instUrl),
      `redirect must return refused without contradiction or URL leak; got ${show(redirRes)}`);

    // 4. 413 too large -> refused (nothing changed, no contradiction "no answer arrived", no URL leak)
    mode = 'too-large';
    const bigRes = await callWrite('TooLargeNote', 4);
    assert(bigRes.isError && bigRes.json && bigRes.json.code === 'http-413'
      && /nothing changed/i.test(bigRes.json.error || '') && !/no answer arrived/i.test(bigRes.json.error || '')
      && !String(bigRes.json.error || '').includes(instUrl),
      `413 too large must return refused without contradiction or URL leak; got ${show(bigRes)}`);

    // 5. Declared 503 refusal (`instance-busy` in op.refusals) -> refused (NOT unknown)
    mode = 'declared-503';
    const dec503Res = await callWrite('DeclaredBusyNote', 5);
    assert(dec503Res.isError && dec503Res.json && dec503Res.json.code === 'instance-busy',
      `declared 503 code must stay refused instance-busy; got ${show(dec503Res)}`);

    // 6. Gateway 504 with JSON body -> unknown (hides instUrl & upstream body; stderr holds them)
    mode = 'gateway-504-json';
    const gwJsonRes = await callWrite('GatewayJsonNote', 6);
    assert(gwJsonRes.isError && gwJsonRes.json && gwJsonRes.json.code === 'outcome-unknown'
      && /unknown/i.test(gwJsonRes.json.error || '')
      && !String(gwJsonRes.json.error || '').includes(instUrl)
      && !String(gwJsonRes.json.error || '').includes('SECRET_UPSTREAM_JSON_MARKER'),
      `gateway 504 JSON must return outcome-unknown hiding URL and body; got ${show(gwJsonRes)}`);
    assert(mcp.stderr().includes(instUrl) && mcp.stderr().includes('SECRET_UPSTREAM_JSON_MARKER'),
      `server stderr must hold gateway 504 JSON details; got ${show(mcp.stderr())}`);

    // 7. Gateway 504 with HTML body -> unknown (hides instUrl & HTML body; stderr holds them)
    mode = 'gateway-504-html';
    const gwHtmlRes = await callWrite('GatewayHtmlNote', 7);
    assert(gwHtmlRes.isError && gwHtmlRes.json && gwHtmlRes.json.code === 'outcome-unknown'
      && /unknown/i.test(gwHtmlRes.json.error || '')
      && !String(gwHtmlRes.json.error || '').includes(instUrl)
      && !String(gwHtmlRes.json.error || '').includes('SECRET_UPSTREAM_HTML_MARKER'),
      `gateway 504 HTML must return outcome-unknown hiding URL and body; got ${show(gwHtmlRes)}`);
    assert(mcp.stderr().includes('SECRET_UPSTREAM_HTML_MARKER'),
      `server stderr must hold gateway 504 HTML body snippet; got ${show(mcp.stderr())}`);

    // 8. Connection cut after brain saved -> unknown (hides instUrl)
    mode = 'cut';
    const cutRes = await callWrite('CutNote', 8);
    assert(cutRes.isError && cutRes.json && cutRes.json.code === 'outcome-unknown'
      && /unknown/i.test(cutRes.json.error || '') && !String(cutRes.json.error || '').includes(instUrl),
      `cut connection must return outcome-unknown hiding URL; got ${show(cutRes)}`);
    assert(savedOnBrain.includes('CutNote'), 'brain received CutNote before socket drop');

    // 9. Call timeout -> unknown (hides instUrl)
    mode = 'hang';
    const timeoutRes = await callWrite('TimeoutNote', 9);
    assert(timeoutRes.isError && timeoutRes.json && timeoutRes.json.code === 'outcome-unknown'
      && /unknown/i.test(timeoutRes.json.error || '') && !String(timeoutRes.json.error || '').includes(instUrl),
      `timeout must return outcome-unknown hiding URL; got ${show(timeoutRes)}`);

    const savedBeforeClose = savedOnBrain.length;
    // 10. Instance drops listening socket right after deploy-safety (so callOperation itself hits ECONNREFUSED) -> not-sent!
    mode = 'drop-after-safety';
    const econnCallOpRes = await callWrite('DropBeforePostNote', 10);
    assert(econnCallOpRes.isError && econnCallOpRes.json && econnCallOpRes.json.code === 'not-sent'
      && /nothing changed/i.test(econnCallOpRes.json.error || '') && !String(econnCallOpRes.json.error || '').includes(instUrl),
      `ECONNREFUSED in callOperation must return not-sent hiding URL; got ${show(econnCallOpRes)}`);
    assert(savedOnBrain.length === savedBeforeClose, 'ECONNREFUSED write never reached brain');

    // 11. Nothing listening at all -> not-sent (role check also sees connect-failed, nothing changed, 0 writes)
    const deadRes = await callWrite('NothingListeningNote', 11);
    assert(deadRes.isError && deadRes.json && deadRes.json.code === 'not-sent'
      && /nothing changed/i.test(deadRes.json.error || '') && !String(deadRes.json.error || '').includes(instUrl),
      `nothing listening must return not-sent hiding URL; got ${show(deadRes)}`);
    assert(savedOnBrain.length === savedBeforeClose, 'nothing-listening write never reached brain');

    // Inspect writes list --json (exact 11 outcomes) and whole human text lines (zero contradictions!)
    const wJson = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
    assert(wJson.code === 0, `writes list --json expected 0; got ${show(wJson)}`);
    const doc = JSON.parse(wJson.out);
    const gotOutcomes = doc.writes.map((w) => w.outcome);
    const wantOutcomes = ['created', 'not-sent', 'refused', 'refused', 'refused', 'unknown', 'unknown', 'unknown', 'unknown', 'not-sent', 'not-sent'];
    assert(show(gotOutcomes) === show(wantOutcomes),
      `expected outcomes ${show(wantOutcomes)}; got ${show(gotOutcomes)} in ${show(doc.writes)}`);
    assert(doc.writes[0].changeId === 'chg-1', `entry 0 should hold chg-1; got ${show(doc.writes[0])}`);

    const wText = await runWritesCli(['list'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
    assert(wText.code === 0, `writes list text expected 0; got ${show(wText)}`);
    const lines = wText.out.trim().split('\n').filter(Boolean);
    assert(lines.length === 11, `expected 11 whole lines; got ${lines.length}:\n${wText.out}`);
    // Line 0 (created): added + change chg-1, never "no change" or "change not known"
    assert(/\badded\b/.test(lines[0]) && /\bchange chg-1\b/.test(lines[0]) && !/\bno change\b|\bchange not known\b/.test(lines[0]),
      `created line must say added + change chg-1; got: ${lines[0]}`);
    // Lines 1, 9, 10 (not-sent): "not sent" + "no change", never "unknown" or "change not known"
    for (const idx of [1, 9, 10]) {
      assert(/\bnot sent\b/.test(lines[idx]) && /\bno change\b/.test(lines[idx]) && !/\bunknown\b|\bchange not known\b/.test(lines[idx]),
        `not-sent line ${idx} must say 'not sent' and 'no change'; got: ${lines[idx]}`);
    }
    // Lines 2, 3, 4 (refused): "refused (...)" + "no change", never "unknown" or "change not known"
    for (const [idx, code] of [[2, 'http-redirect'], [3, 'http-413'], [4, 'instance-busy']]) {
      assert(lines[idx].includes(`refused (${code})`) && /\bno change\b/.test(lines[idx]) && !/\bunknown\b|\bchange not known\b/.test(lines[idx]),
        `refused line ${idx} must say 'refused (${code})' and 'no change'; got: ${lines[idx]}`);
    }
    // Lines 5, 6, 7, 8 (unknown): "outcome unknown" + "change not known", NEVER "no change"
    for (const idx of [5, 6, 7, 8]) {
      assert(/\boutcome unknown\b/.test(lines[idx]) && /\bchange not known\b/.test(lines[idx]) && !/\bno change\b/.test(lines[idx]),
        `unknown line ${idx} must say 'outcome unknown' and 'change not known' (never 'no change'); got: ${lines[idx]}`);
    }
  } finally {
    await mcp.close();
    for (const s of openSockets) try { s.destroy(); } catch { /* ignore */ }
    if (!mockClosed) await new Promise((r) => mockInst.close(r));
  }

  // 12. Server killed (SIGKILL) mid-call between begin() and answer -> ONE logical entry with outcome 'unknown' and 'change not known'
  let onCrashEntered = null;
  const crashSockets = new Set();
  const crashInst = http.createServer((req, res) => {
    crashSockets.add(req.socket);
    req.socket.once('close', () => crashSockets.delete(req.socket));
    req.resume();
    req.on('end', () => {
      if (req.url === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=crash-p; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'crash-ch' }));
        return;
      }
      if (req.url === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=crash-s; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (req.url === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [{
              group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
              method: 'POST', route: '/api/tapestry/graph/create-element',
              summary: 'Create', description: 'Create', inputs: { name: { schema: { type: 'string' }, required: true } },
            }],
          },
        }));
        return;
      }
      if (req.url === '/api/deploy-safety/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
        return;
      }
      if (req.url === '/api/tapestry/graph/create-element') {
        if (onCrashEntered) { const cb = onCrashEntered; onCrashEntered = null; cb(); }
        return; // hold open until SIGKILL
      }
      res.writeHead(404); res.end();
    });
  });
  await new Promise((r) => crashInst.listen(0, '127.0.0.1', r));
  const crashStore = path.join(tmp('tapestry-mcp-crash-'), 'mcp-oauth.json');
  const crashAudit = `${crashStore}.writes.jsonl`;
  const mcpCrash = await startMcpHttp({
    TAPESTRY_INSTANCE: `http://127.0.0.1:${crashInst.address().port}`,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: crashStore,
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_TIMEOUT: '5',
  });
  try {
    const pair = await pairBrowser(mcpCrash);
    const reg = await registerClient(mcpCrash.origin, { client_name: 'Crash Bot' });
    const writer = await directAuthorizeAndExchange(mcpCrash.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    let enteredResolve;
    const enteredPromise = new Promise((r) => { enteredResolve = r; });
    onCrashEntered = enteredResolve;
    const inflight = mcpRpc(mcpCrash, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { name: 'CrashNote' },
    }, 1).catch(() => null);
    await enteredPromise;
    await sleep(30);
    const exitWait = new Promise((r) => mcpCrash.proc.once('exit', r));
    mcpCrash.proc.kill('SIGKILL');
    await exitWait;
    await inflight;

    const cJson = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: crashAudit });
    assert(cJson.code === 0, `crash writes list --json failed: ${show(cJson)}`);
    const cDoc = JSON.parse(cJson.out);
    assert(cDoc.writes.length === 1 && cDoc.writes[0].outcome === 'unknown',
      `SIGKILL mid-call must leave 1 unknown entry; got ${show(cDoc.writes)}`);
    const cText = await runWritesCli(['list'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: crashAudit });
    const cLines = cText.out.trim().split('\n').filter(Boolean);
    assert(cLines.length === 1 && /\boutcome unknown\b/.test(cLines[0]) && /\bchange not known\b/.test(cLines[0]) && !/\bno change\b/.test(cLines[0]),
      `SIGKILL writes list line must say outcome unknown + change not known; got ${show(cLines)}`);
  } finally {
    await mcpCrash.close();
    for (const s of crashSockets) try { s.destroy(); } catch { /* ignore */ }
    await new Promise((r) => crashInst.close(r));
  }
});

test('HW22: a write whose commit the brain cannot confirm answers outcome-unknown in the brain\'s own words, alone and in a batch, where the other write keeps its own answer', async () => {
  const UNCONFIRMED_WORDS = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';
  const answers = {
    '/api/auth/verify-user': () => [200, { authorized: true, challenge: 'hw22-ch' }],
    '/api/auth/login-user': () => [200, { success: true }],
    '/api/tapestry/operations': () => [200, { success: true, data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: [{
      group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins', method: 'POST', route: '/api/tapestry/graph/create-element',
      summary: 'Create element', description: 'Create', inputs: { name: { schema: { type: 'string' }, required: true } }, refusals: [],
    }] } }],
    '/api/deploy-safety/status': () => [200, { success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }],
    '/api/tapestry/graph/create-element': (body) => (body.name === 'UnconfirmedNote'
      ? [500, { success: false, code: 'outcome-unknown', error: UNCONFIRMED_WORDS }]
      : [200, { success: true, data: { outcome: 'created', change: { id: 'chg-saved', at: '2026-12-22T12:00:00.000Z' } } }]),
  };
  const inst = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const answer = answers[req.url];
      const [status, body] = answer ? answer(JSON.parse(raw || '{}')) : [404, { error: 'not_found' }];
      res.writeHead(status, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw22; Path=/' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise((r) => inst.listen(0, '127.0.0.1', r));
  const storePath = path.join(tmp('tapestry-mcp-hw22-store-'), 'mcp-oauth.json');
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: `http://127.0.0.1:${inst.address().port}`,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Unconfirmed Bot' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const assertUnconfirmed = (r, label) => assert(r && r.isError && r.json && r.json.code === 'outcome-unknown'
      && String(r.json.error || '').includes(UNCONFIRMED_WORDS) && !/nothing changed/i.test(r.json.error),
    `${label}: an unconfirmed write must return outcome-unknown in the brain's own words; got ${show(r)}`);
    const writeCall = (id, name) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name } } });
    assertUnconfirmed(parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', writeCall(20, 'UnconfirmedNote').params, 20)).rpc), 'alone');
    const batchRes = await fetch(mcp.mcpUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${writer.tokens.access_token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify([writeCall(21, 'UnconfirmedNote'), writeCall(22, 'BatchSavedNote')]),
    });
    const batchText = await batchRes.text();
    const batchAnswers = new Map((/^\s*[[{]/.test(batchText)
      ? [].concat(JSON.parse(batchText))
      : batchText.split(NL).filter((l) => l.startsWith('data:') && l.slice('data:'.length).trim()).map((l) => JSON.parse(l.slice('data:'.length))))
      .filter((m) => m && m.id !== undefined).map((m) => [m.id, parseToolResult(m)]));
    assert(batchAnswers.size === 2, `both calls of the batch must be answered; got ${show(batchText)}`);
    assertUnconfirmed(batchAnswers.get(21), 'in a batch');
    assert(!batchAnswers.get(22).isError && batchAnswers.get(22).json.data.outcome === 'created', `the batch's other write must keep its own answer; got ${show(batchAnswers.get(22))}`);

    const doc = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: `${storePath}.writes.jsonl` })).out);
    const recorded = doc.writes.map((w) => w.outcome).sort();
    assert(show(recorded) === show(['created', 'unknown', 'unknown']), `the write record must hold two unknown writes and one created; got ${show(doc.writes)}`);
  } finally {
    await mcp.close();
    inst.closeAllConnections();
    await new Promise((r) => inst.close(r));
  }
});

test('HW9: ruling input is omitted and refused locally on all 7 HTTP write tools (both phases), protected concepts stay refused, and stdio keeps ruling', async () => {
  const SFF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const GF = require(path.join(ROOT, 'test/helpers/cypherGraphFake.js'));
  const stateFile = path.join(tmp('tapestry-mcp-hw9-graph-'), 'state.json');
  GF.writeState(stateFile, SFF.seededState());
  const realInst = await startRealGraphInstance(OWNER, ADMIN, stateFile, { graphFakeMemory: true });
  const cliOwnerEnv = { TAPESTRY_INSTANCE: realInst.url, TAPESTRY_KEY_FILE: OWNER_KEY_FILE };

  // Owner creates a concept `secret note`, a `protected` control concept marking `secret note`, and a `ruling` opening `secret note`.
  const mkSecret = JSON.parse((await runTapestryCli(['graph', 'create-concept', '--name', 'secret note'], cliOwnerEnv)).out);
  const secretKey = mkSecret.data.concept.conceptHeader;
  const mkProt = JSON.parse((await runTapestryCli(['graph', 'create-concept', '--name', 'protected'], cliOwnerEnv)).out);
  const protKey = mkProt.data.concept.conceptHeader;
  const markSecret = await runTapestryCli(['graph', 'add-to-concept', '--node', secretKey, '--concept', protKey], cliOwnerEnv);
  assert(markSecret.code === 0, `mark secret protected failed: ${show(markSecret)}`);
  const mkRulingConcept = JSON.parse((await runTapestryCli(['graph', 'create-concept', '--name', 'ruling'], cliOwnerEnv)).out);
  const rulingConceptKey = mkRulingConcept.data.concept.conceptHeader;
  const addConceptsProp = await runTapestryCli([
    'graph', 'add-property', '--concept', rulingConceptKey, '--name', 'concepts', '--type', 'array',
    '--schema', JSON.stringify({ items: { type: 'string' } }),
  ], cliOwnerEnv);
  assert(addConceptsProp.code === 0, `add concepts property to ruling failed: ${show(addConceptsProp)}`);
  const mkRulingEl = JSON.parse((await runTapestryCli([
    'graph', 'create-element', '--concept', rulingConceptKey, '--name', 'Other job ruling',
    '--fields', JSON.stringify({ concepts: [secretKey] }),
  ], cliOwnerEnv)).out);
  const rulingKey = mkRulingEl.data.element.tapestryKey;

  const mcp1 = await startMcpHttp({
    TAPESTRY_INSTANCE: realInst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  const mcp2 = await startMcpHttp({
    TAPESTRY_INSTANCE: realInst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
  });
  try {
    // Phase 1: 3 write tools omit `ruling` and refuse it locally without reaching instance.
    const pair1 = await pairBrowser(mcp1);
    const reg1 = await registerClient(mcp1.origin, { client_name: 'P1 Ruling Bot' });
    const w1 = await directAuthorizeAndExchange(mcp1.origin, {
      clientId: reg1.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair1.cookie, approvedWrites: 'phase-1',
    });
    const list1 = (await mcpRpc(mcp1, w1.tokens.access_token, 'tools/list', {}, 1)).rpc.result.tools;
    for (const toolName of ['graph_create_element', 'graph_add_relationship', 'graph_create_concept']) {
      const t = list1.find((x) => x.name === toolName);
      assert(t && !(t.inputSchema && t.inputSchema.properties && 'ruling' in t.inputSchema.properties),
        `phase-1 ${toolName} must omit ruling from inputSchema; got ${show(t && t.inputSchema && t.inputSchema.properties)}`);
    }
    const mark1 = realInst.mark();
    for (const [toolName, args] of [
      ['graph_create_element', { concept: secretKey, name: 'Try1', ruling: rulingKey }],
      ['graph_add_relationship', { from: secretKey, to: secretKey, type: 'LINKS', ruling: rulingKey }],
      ['graph_create_concept', { name: 'try concept', ruling: rulingKey }],
    ]) {
      const r = parseToolResult((await mcpRpc(mcp1, w1.tokens.access_token, 'tools/call', { name: toolName, arguments: args }, 2)).rpc);
      assert(r.isError && r.json && r.json.code === 'input-not-allowed',
        `phase-1 ${toolName} with ruling must refuse input-not-allowed; got ${show(r)}`);
    }
    assert(!realInst.since(mark1).some((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/graph/')),
      'ruling calls in phase-1 must never reach instance');

    // Write into protected concept without ruling stays refused by instance (protected-concept).
    const noRuling = parseToolResult((await mcpRpc(mcp1, w1.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: secretKey, name: 'BlockedProtected' },
    }, 3)).rpc);
    assert(noRuling.isError && noRuling.json && noRuling.json.code === 'protected-concept',
      `write into protected concept without ruling must be refused protected-concept; got ${show(noRuling)}`);

    // Phase 2: all 7 write tools omit `ruling` and refuse it locally without reaching instance.
    const pair2 = await pairBrowser(mcp2);
    const reg2 = await registerClient(mcp2.origin, { client_name: 'P2 Ruling Bot' });
    const w2 = await directAuthorizeAndExchange(mcp2.origin, {
      clientId: reg2.data.client_id, scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access', pairCookie: pair2.cookie, approvedWrites: 'phase-2',
    });
    const list2 = (await mcpRpc(mcp2, w2.tokens.access_token, 'tools/list', {}, 1)).rpc.result.tools;
    const all7 = [
      'graph_create_element', 'graph_add_relationship', 'graph_create_concept',
      'graph_update_node', 'graph_add_to_concept', 'graph_add_property', 'graph_update_property',
    ];
    for (const toolName of all7) {
      const t = list2.find((x) => x.name === toolName);
      assert(t && !(t.inputSchema && t.inputSchema.properties && 'ruling' in t.inputSchema.properties),
        `phase-2 ${toolName} must omit ruling from inputSchema`);
    }
    const mark2 = realInst.mark();
    for (const [toolName, args] of [
      ['graph_create_element', { concept: secretKey, name: 'Try2', ruling: rulingKey }],
      ['graph_add_relationship', { from: secretKey, to: secretKey, type: 'LINKS', ruling: rulingKey }],
      ['graph_create_concept', { name: 'try concept 2', ruling: rulingKey }],
      ['graph_update_node', { node: secretKey, description: 'changed', ruling: rulingKey }],
      ['graph_add_to_concept', { node: secretKey, concept: secretKey, ruling: rulingKey }],
      ['graph_add_property', { concept: secretKey, name: 'leak', type: 'string', ruling: rulingKey }],
      ['graph_update_property', { property: secretKey, description: 'changed', ruling: rulingKey }],
    ]) {
      const r = parseToolResult((await mcpRpc(mcp2, w2.tokens.access_token, 'tools/call', { name: toolName, arguments: args }, 4)).rpc);
      assert(r.isError && r.json && r.json.code === 'input-not-allowed',
        `phase-2 ${toolName} with ruling must refuse input-not-allowed; got ${show(r)}`);
    }
    assert(!realInst.since(mark2).some((q) => q.method === 'POST' && q.path.startsWith('/api/tapestry/graph/')),
      'ruling calls in phase-2 must never reach instance');

    // Stdio remains unchanged: `ruling` is still allowed by stdio policy.
    const phasesMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/phases.js')).href);
    const stdioP2 = phasesMod.resolveWritePhase('phase-2', { transport: 'stdio' });
    assert(Object.keys(stdioP2.disallowedInputs).length === 0,
      `stdio phase-2 must keep disallowedInputs empty; got ${show(stdioP2.disallowedInputs)}`);
  } finally {
    await mcp1.close();
    await mcp2.close();
    realInst.close();
  }
});

test('HW10: with writing on, HTTP server starts only when instance caller is an admin held by protection, checks role fresh before every write, and keeps reads working; off starts all', async () => {
  const startRoleServer = async (callerObj) => {
    const srv = http.createServer((req, res) => {
      req.resume();
      if (req.url === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw10-pending; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'ch' }));
        return;
      }
      if (req.url === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=s; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (req.url === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { ...(callerObj !== undefined ? { caller: callerObj } : {}), operations: [] } }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    return { url: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => srv.close(r)) };
  };

  const ownerInst = await startRoleServer({ role: 'owner', pubkey: OWNER.pubkey });
  const localInst = await startRoleServer({ role: 'local', pubkey: null });
  const unknownInst = await startRoleServer({ role: 'viewer', pubkey: ADMIN.pubkey });
  const missingCallerInst = await startRoleServer(undefined);
  const adminInst = await startRoleServer({ role: 'admin', pubkey: ADMIN.pubkey });
  const deadPort = await getFreePort();
  try {
    // With writes=phase-1: owner, local, unknown, missing caller, and unreachable all fail at startup (exit 2, before listening).
    for (const [label, instUrl, keyPath] of [
      ['owner caller', ownerInst.url, OWNER_KEY_FILE],
      ['local caller', localInst.url, ADMIN_KEY_FILE],
      ['unknown role caller', unknownInst.url, ADMIN_KEY_FILE],
      ['missing caller', missingCallerInst.url, ADMIN_KEY_FILE],
      ['unreachable instance', `http://127.0.0.1:${deadPort}`, ADMIN_KEY_FILE],
    ]) {
      const r = await spawnMcpExpectExit({
        TAPESTRY_INSTANCE: instUrl,
        TAPESTRY_HOME: newHome(),
        TAPESTRY_KEY_FILE: keyPath,
        TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
        TAPESTRY_MCP_WRITES: 'phase-1',
      });
      assert(r.code === 2 && !/listening on/.test(r.stderr),
        `writes=phase-1 with ${label} must stop at startup (code 2); got ${show(r)}`);
    }
    // Same with writes=phase-2 + TAPESTRY_MCP_HTTP_PHASE_2=on for owner caller.
    const ownerP2 = await spawnMcpExpectExit({
      TAPESTRY_INSTANCE: ownerInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: OWNER_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_WRITES: 'phase-2',
      TAPESTRY_MCP_HTTP_PHASE_2: 'on',
    });
    assert(ownerP2.code === 2 && !/listening on/.test(ownerP2.stderr),
      `writes=phase-2 with owner caller must stop at startup; got ${show(ownerP2)}`);

    // With writes=phase-1 and admin caller: starts cleanly!
    const okAdmin = await startMcpHttp({
      TAPESTRY_INSTANCE: adminInst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_WRITES: 'phase-1',
    });
    await okAdmin.close();

    // With writes=off: owner, local, and admin all still start as today!
    for (const [instUrl, keyPath] of [[ownerInst.url, OWNER_KEY_FILE], [localInst.url, ADMIN_KEY_FILE], [adminInst.url, ADMIN_KEY_FILE]]) {
      const s = await startMcpHttp({
        TAPESTRY_INSTANCE: instUrl,
        TAPESTRY_HOME: newHome(),
        TAPESTRY_KEY_FILE: keyPath,
        TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
        TAPESTRY_MCP_WRITES: 'off',
      });
      await s.close();
    }
  } finally {
    await ownerInst.close();
    await localInst.close();
    await unknownInst.close();
    await missingCallerInst.close();
    await adminInst.close();
  }

  // Fresh per-write role re-check: start as admin -> flip to owner, plain member (403), and error (500) ->
  // every write is refused, not sent, and recorded; server stays up and serves reads; flipping back to admin allows writes with no restart.
  let roleMode = 'admin';
  let writeHits = 0;
  const dynSrv = http.createServer((req, res) => {
    req.resume();
    if (req.url === '/api/auth/verify-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=role-dyn-p; Path=/' });
      res.end(JSON.stringify({ authorized: true, challenge: 'ch-dyn' }));
      return;
    }
    if (req.url === '/api/auth/login-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=role-dyn-s; Path=/' });
      res.end(JSON.stringify({ success: true }));
      return;
    }
    if (req.url === '/api/deploy-safety/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
      return;
    }
    if (req.url === '/api/tapestry/operations') {
      if (roleMode === 'member') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'not-allowed', error: 'neither owner nor admin' }));
        return;
      }
      if (roleMode === 'error') {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'role lookup exploded' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        data: {
          caller: { role: roleMode, pubkey: ADMIN.pubkey },
          operations: [
            {
              group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins',
              method: 'GET', route: '/api/tapestry/graph/read-thing',
              summary: 'Read', description: 'Read', inputs: {},
            },
            {
              group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
              method: 'POST', route: '/api/tapestry/graph/create-element',
              summary: 'Create', description: 'Create', inputs: { name: { schema: { type: 'string' }, required: true } },
            },
          ],
        },
      }));
      return;
    }
    if (req.url.startsWith('/api/tapestry/graph/read-thing')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: { ok: true, items: ['r1'] } }));
      return;
    }
    if (req.url === '/api/tapestry/graph/create-element') {
      writeHits += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: { outcome: 'created', change: { id: `chg-dyn-${writeHits}`, at: '2026-12-22T12:00:00.000Z' } } }));
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => dynSrv.listen(0, '127.0.0.1', r));
  const dynStore = path.join(tmp('tapestry-mcp-role-dyn-'), 'mcp-oauth.json');
  const dynAudit = `${dynStore}.writes.jsonl`;
  const dynMcp = await startMcpHttp({
    TAPESTRY_INSTANCE: `http://127.0.0.1:${dynSrv.address().port}`,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: dynStore,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const pair = await pairBrowser(dynMcp);
    const reg = await registerClient(dynMcp.origin, { client_name: 'Role Watch Bot' });
    const g = await directAuthorizeAndExchange(dynMcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const doWrite = async (name, id) => parseToolResult((await mcpRpc(dynMcp, g.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { name },
    }, id)).rpc);
    const doRead = async (id) => parseToolResult((await mcpRpc(dynMcp, g.tokens.access_token, 'tools/call', {
      name: 'graph_read_thing', arguments: {},
    }, id)).rpc);

    // 1. Admin -> write succeeds
    assert(!(await doWrite('Admin1', 1)).isError && writeHits === 1, 'initial admin write must succeed');

    // 2. Flip to owner -> write refused (caller-role-not-allowed), not sent, reads still work
    roleMode = 'owner';
    const rOwner = await doWrite('AsOwner', 2);
    assert(rOwner.isError && rOwner.json && rOwner.json.code === 'caller-role-not-allowed' && /nothing changed/i.test(rOwner.json.error || ''),
      `owner role change must refuse write caller-role-not-allowed; got ${show(rOwner)}`);
    assert(writeHits === 1, `owner write must not reach instance; hits=${writeHits}`);
    assert(!(await doRead(3)).isError, 'reads must still work when role became owner');

    // 3. Flip to plain member (403) -> write refused (caller-role-not-allowed), not sent, reads still work
    roleMode = 'member';
    const rMember = await doWrite('AsMember', 4);
    assert(rMember.isError && rMember.json && rMember.json.code === 'caller-role-not-allowed' && /nothing changed/i.test(rMember.json.error || ''),
      `plain member role change must refuse write caller-role-not-allowed; got ${show(rMember)}`);
    assert(writeHits === 1, `member write must not reach instance; hits=${writeHits}`);
    assert(!(await doRead(5)).isError, 'reads must still work when role became plain member');

    // 4. Flip to 500 error -> write refused (caller-role-unavailable), not sent, reads still work
    roleMode = 'error';
    const rErr = await doWrite('AsError', 6);
    assert(rErr.isError && rErr.json && rErr.json.code === 'caller-role-unavailable' && /nothing changed/i.test(rErr.json.error || ''),
      `unreadable role must refuse write caller-role-unavailable; got ${show(rErr)}`);
    assert(writeHits === 1, `unreadable-role write must not reach instance; hits=${writeHits}`);
    assert(!(await doRead(7)).isError, 'reads must still work when role lookup fails');

    // 5. Flip back to admin -> next write succeeds with NO restart!
    roleMode = 'admin';
    const rBack = await doWrite('AdminAgain', 8);
    assert(!rBack.isError && writeHits === 2, `write after restoring admin must succeed with no restart; got ${show(rBack)} hits=${writeHits}`);

    // Verify all 3 refusals were recorded in the write audit log
    const dynLog = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: dynAudit })).out);
    const codes = dynLog.writes.map((w) => (w.ok ? 'ok' : w.errorCode));
    assert(show(codes) === show(['ok', 'caller-role-not-allowed', 'caller-role-not-allowed', 'caller-role-unavailable', 'ok']),
      `expected 2 ok + 3 role refusals in audit log; got ${show(codes)} from ${show(dynLog.writes)}`);
  } finally {
    await dynMcp.close();
    await new Promise((r) => dynSrv.close(r));
  }
});

test('HW11: caller-chosen names with newlines, CR, ANSI and bidi control chars print on one line in writes list, grants list, and pair list while --json stays raw', async () => {
  const storePath = path.join(tmp('tapestry-mcp-hw11-store-'), 'mcp-oauth.json');
  const auditPath = `${storePath}.writes.jsonl`;
  const evilName = 'Alpha\n2026-12-22T00:00:00Z  grant_forged  FakeBot  graph create-element  created\r\u001b[31m\u202eTail';
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: evilName });
    assert(reg.status === 201, `register evilName expected 201; got ${reg.status}`);
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const wr = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'N1' },
    }, 1)).rpc);
    assert(!wr.isError, `write failed: ${show(wr)}`);

    const wText = await runWritesCli(['list'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
    assert(wText.code === 0, `writes list failed: ${show(wText)}`);
    const wLines = wText.out.trim().split('\n').filter(Boolean);
    assert(wLines.length === 1 && !/[\r\u001b\u202e]/.test(wLines[0]),
      `writes list must print one sanitized line with no control/ANSI/bidi chars; got ${show(wLines)}`);

    const wJson = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
    assert(wJson.code === 0 && JSON.parse(wJson.out).writes[0].clientName === evilName,
      `writes list --json must keep stored raw clientName; got ${show(wJson.out)}`);

    const gText = await runGrantsCli(['list'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(gText.code === 0, `grants list failed: ${show(gText)}`);
    const gLines = gText.out.trim().split('\n').filter(Boolean);
    assert(gLines.length === 1 && !/[\r\u001b\u202e]/.test(gLines[0]),
      `grants list must print one sanitized line with no control/ANSI/bidi chars; got ${show(gLines)}`);

    const gJson = await runGrantsCli(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
    assert(gJson.code === 0 && JSON.parse(gJson.out).grants[0].client_name === evilName,
      `grants list --json must keep stored raw client_name; got ${show(gJson.out)}`);
  } finally {
    await mcp.close();
  }

  // `pair list` also sanitizes browser labels containing control/ANSI/bidi chars while `--json` keeps raw stored values.
  const evilBrowserLabel = 'Laptop\nforged_browser  active  FakeBrowser\r\u001b[31m\u202eEnd';
  const storedDoc = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const browserIds = Object.keys(storedDoc.pairedBrowsers || {});
  assert(browserIds.length === 1, `expected 1 paired browser in store; got ${show(browserIds)}`);
  storedDoc.pairedBrowsers[browserIds[0]].label = evilBrowserLabel;
  fs.writeFileSync(storePath, JSON.stringify(storedDoc, null, 2), { mode: 0o600 });

  const pText = await runPair(['list'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
  assert(pText.code === 0, `pair list failed: ${show(pText)}`);
  const pLines = pText.out.trim().split('\n').filter(Boolean);
  assert(pLines.length === 1 && !/[\r\u001b\u202e]/.test(pLines[0]),
    `pair list must print one sanitized line with no control/ANSI/bidi chars; got ${show(pLines)}`);

  const pJson = await runPair(['list', '--json'], { TAPESTRY_MCP_OAUTH_STORE: storePath });
  assert(pJson.code === 0 && JSON.parse(pJson.out).browsers[0].label === evilBrowserLabel,
    `pair list --json must keep stored raw label; got ${show(pJson.out)}`);
});

test('HW12: half-written or short-written line in write audit log preserves readable entries, warns naming bad lines with exit 1, refuses short writes, and starts the next write on a fresh line', async () => {
  const storePath = path.join(tmp('tapestry-mcp-hw12-store-'), 'mcp-oauth.json');
  const auditPath = `${storePath}.writes.jsonl`;
  const good1 = JSON.stringify({ at: '2026-12-22T10:00:00.000Z', grantId: 'grant_1', clientId: 'c1', clientName: 'Bot1', operation: 'graph create-element', outcome: 'created', changeId: 'chg-1', ok: true });
  const good2 = JSON.stringify({ at: '2026-12-22T10:01:00.000Z', grantId: 'grant_1', clientId: 'c1', clientName: 'Bot1', operation: 'graph create-element', outcome: 'created', changeId: 'chg-2', ok: true });
  // Line 1 good, line 2 damaged mid-file, line 3 good, line 4 half-written with NO trailing newline
  fs.writeFileSync(auditPath, `${good1}\n{"at":"bad\n${good2}\n{"at":"half-written-no-newline`, { mode: 0o600 });

  const r1 = await runWritesCli(['list'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
  assert(r1.code === 1, `writes list with damaged lines must exit 1 (distinct from 0 clean and 2 unreadable); got ${show(r1)}`);
  assert(r1.out.includes('chg-1') && r1.out.includes('chg-2'), `writes list must still show all readable entries; got ${show(r1.out)}`);
  assert(/line\s+.*2/.test(r1.err) && /4/.test(r1.err), `writes list stderr must warn naming bad lines 2 and 4; got ${show(r1.err)}`);

  const r1Json = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
  assert(r1Json.code === 1, `writes list --json with damaged lines must also exit 1; got ${show(r1Json)}`);
  const parsed1 = JSON.parse(r1Json.out);
  assert(parsed1.writes.length === 2, `readable writes must still be emitted in --json; got ${show(parsed1)}`);

  // Now perform a real write through the server: it must start on a fresh line so it is readable!
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Recovery Bot' });
    const writer = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    const wr = parseToolResult((await mcpRpc(mcp, writer.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'AfterDamage' },
    }, 1)).rpc);
    assert(!wr.isError, `write after half-written line failed: ${show(wr)}`);

    const r2 = await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath });
    assert(r2.code === 1, `still exits 1 due to older bad lines; got ${r2.code}`);
    const parsed2 = JSON.parse(r2.out);
    assert(parsed2.writes.length === 3 && parsed2.writes[2].clientName === 'Recovery Bot',
      `new write after incomplete last line must be cleanly readable; got ${show(parsed2.writes)}`);
    // Verify the write-ahead line itself started on a fresh line rather than joining onto the half-written line 4:
    const rawLines = fs.readFileSync(auditPath, 'utf8').split('\n');
    assert(rawLines[3] === '{"at":"half-written-no-newline',
      `half-written line 4 must remain untouched and never absorb the next entry; got ${show(rawLines[3])}`);
    assert(JSON.parse(rawLines[4]).clientName === 'Recovery Bot',
      `next appended entry must start cleanly on line 5; got ${show(rawLines[4])}`);
  } finally {
    await mcp.close();
  }

  // Partial-write disk simulation: if disk accepts only part of the write-ahead line, begin() must throw,
  // refusing the write before calling the instance, and the next write after recovery must land cleanly readable.
  const writeAuditMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/write-audit.js')).href);
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const mcpSdkServer = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
  const { loadConfig } = await import(pathToFileURL(path.join(MCP_DIR, 'src/config.js')).href);

  const partialAuditPath = path.join(tmp('tapestry-mcp-partial-'), 'partial.writes.jsonl');
  let failPartial = true;
  let partialStep = 0;
  let fsyncCalls = 0;
  const shortWriteFs = {
    existsSync: (...a) => fs.existsSync(...a),
    mkdirSync: (...a) => fs.mkdirSync(...a),
    chmodSync: (...a) => fs.chmodSync(...a),
    statSync: (...a) => fs.statSync(...a),
    openSync: (...a) => fs.openSync(...a),
    readSync: (...a) => fs.readSync(...a),
    fchmodSync: (...a) => fs.fchmodSync(...a),
    closeSync: (...a) => fs.closeSync(...a),
    fsyncSync: (fd) => { fsyncCalls += 1; return fs.fsyncSync(fd); },
    writeSync(fd, data, offset = 0, length) {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
      const len = length === undefined ? buf.length - offset : length;
      if (failPartial) {
        partialStep += 1;
        if (partialStep === 1) {
          const take = Math.min(20, len);
          return fs.writeSync(fd, buf, offset, take);
        }
        return 0; // disk took no more bytes after the partial chunk
      }
      return fs.writeSync(fd, buf, offset, len);
    },
  };
  let instanceCalls = 0;
  const partialLog = new writeAuditMod.FileWriteAuditLog(partialAuditPath, { fsOps: shortWriteFs });
  const partialCfg = loadConfig({ TAPESTRY_MCP_TRANSPORT: 'http', TAPESTRY_MCP_WRITES: 'phase-1' });
  const partialAuth = {
    clientId: 'client_partial',
    scopes: ['mcp', 'mcp:write:phase-1'],
    extra: { grantId: 'grant_partial', clientName: 'Partial Disk Bot', pubkey: OWNER.pubkey, writes: 'phase-1' },
  };
  const partialFactory = serverMod.createTapestryMcpFactory({
    client: {
      origin: 'http://127.0.0.1:9',
      async fetchOperations() {
        return {
          caller: { role: 'admin', pubkey: ADMIN.pubkey },
          operations: [{
            group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
            summary: 'Create', description: 'Create', inputs: { name: { schema: { type: 'string' }, required: true } },
          }],
        };
      },
      async callOperation() {
        instanceCalls += 1;
        return { status: 200, json: { success: true, data: { outcome: 'created', change: { id: 'chg-after-partial', at: '2026-12-22T12:00:00.000Z' } } } };
      },
    },
    config: partialCfg,
    getAuth: () => partialAuth,
    writeAudit: partialLog,
    onWarning: () => {},
    onError: () => {},
  });
  const partialHandler = mcpSdkServer.createMcpHandler(partialFactory, { onerror: () => {} });
  try {
    const req1 = new Request('http://127.0.0.1:9/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: 'BlockedShortWrite' } } }),
    });
    const out1 = parseToolResult(parseSseOrJson(await (await partialHandler.fetch(req1, { authInfo: partialAuth })).text()));
    assert(out1.isError && out1.json && out1.json.code === 'audit-unavailable',
      `short write in audit log must refuse audit-unavailable; got ${show(out1)}`);
    assert(instanceCalls === 0, `short write must never send the write to instance; calls=${instanceCalls}`);

    // Disk recovers -> next write succeeds and lands cleanly readable on a fresh line!
    failPartial = false;
    const req2 = new Request('http://127.0.0.1:9/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: 'AfterShortWrite' } } }),
    });
    const out2 = parseToolResult(parseSseOrJson(await (await partialHandler.fetch(req2, { authInfo: partialAuth })).text()));
    assert(!out2.isError && instanceCalls === 1, `write after disk recovery must succeed; got ${show(out2)} calls=${instanceCalls}`);
    assert(fsyncCalls >= 2, `audit appends must force lines to disk via fsyncSync; calls=${fsyncCalls}`);

    const detailed = writeAuditMod.readWriteAuditLog(partialAuditPath);
    assert(detailed.entries.length === 1 && detailed.entries[0].changeId === 'chg-after-partial' && detailed.malformed.length === 1,
      `next write after partial disk write must be cleanly readable alongside 1 malformed partial line; got ${show(detailed)}`);
  } finally {
    await partialHandler.close().catch(() => {});
  }
});

test('HW13: X-Forwarded-For stops right-to-left at unreadable entries and parses ip:port; comma-only and overly wide proxy ranges stop startup', async () => {
  const limitsMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/limits.js')).href);
  const proxyCfg = { header: 'x-forwarded-for', trustedProxies: limitsMod.parseTrustedProxies('10.0.0.0/8, 127.0.0.1, ::1') };
  const reqWith = (xff) => new Request('https://hw13.example.test/oauth/register', { headers: { 'x-forwarded-for': xff } });

  // Port forms parsed properly; never yields caller-supplied 9.9.9.9
  assert(limitsMod.extractPeerKey(reqWith('9.9.9.9, 5.5.5.5:443'), '10.0.0.1', proxyCfg) === '5.5.5.5',
    `XFF with IPv4:port must extract 5.5.5.5; got ${limitsMod.extractPeerKey(reqWith('9.9.9.9, 5.5.5.5:443'), '10.0.0.1', proxyCfg)}`);
  assert(limitsMod.extractPeerKey(reqWith('9.9.9.9, [2001:db8:a:b::5]:443'), '10.0.0.1', proxyCfg) === '2001:db8:a:b::/64',
    `XFF with [IPv6]:port must extract /64 prefix; got ${limitsMod.extractPeerKey(reqWith('9.9.9.9, [2001:db8:a:b::5]:443'), '10.0.0.1', proxyCfg)}`);
  // Unreadable entries (`unknown`, `rubbish`, invalid port, empty segment) stop right-to-left scan and fall back to proxy's own address, NEVER 9.9.9.9
  for (const xff of ['9.9.9.9, unknown', '9.9.9.9, rubbish, 10.0.0.2', '9.9.9.9, 5.5.5.5:99999', '9.9.9.9, , 10.0.0.2']) {
    const got = limitsMod.extractPeerKey(reqWith(xff), '10.0.0.1', proxyCfg);
    assert(got === '10.0.0.1', `XFF '${xff}' must stop at unreadable entry and return proxy address 10.0.0.1; got ${got}`);
  }

  // Proxy settings: comma-only, 0.0.0.0/1,128.0.0.0/1, ::/1,8000::/1, and overly wide combined ranges must throw & stop startup!
  for (const bad of [',,,', ' , ', '127.0.0.1,,::1', '0.0.0.0/1,128.0.0.0/1', '::/1,8000::/1', '10.0.0.0/7', '2000::/3', '10.0.0.0/8,11.0.0.0/8,12.0.0.0/8,13.0.0.0/8,14.0.0.0/8']) {
    let threw = false;
    try { limitsMod.parseTrustedProxies(bad); } catch { threw = true; }
    assert(threw, `parseTrustedProxies('${bad}') must throw`);
  }
  // Valid real-world proxy CIDRs still accepted
  assert(limitsMod.parseTrustedProxies('127.0.0.1,::1,10.0.0.0/8,2a06:98c0::/29').length === 4, 'valid proxy CIDRs must be accepted');

  for (const badProxy of [',,,', '0.0.0.0/1,128.0.0.0/1', '::/1,8000::/1']) {
    const r = await spawnMcpExpectExit(baseEnv({
      TAPESTRY_MCP_PUBLIC_URL: 'https://hw13.example.test',
      TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: 'https://claude.ai/api/mcp/auth_callback',
      TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
      TAPESTRY_MCP_TRUSTED_PROXY: badProxy,
    }));
    assert(r.code === 2 && !/listening on/.test(r.stderr), `bad TAPESTRY_MCP_TRUSTED_PROXY='${badProxy}' must stop server (exit 2); got ${show(r)}`);
  }
});

test('HW14: write rate limit lets strictly at most N writes pass in the first 60 seconds (and any 60s window) without changing OAuth sign-in limits', async () => {
  const limitsMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/limits.js')).href);
  assert(typeof limitsMod.createSlidingWindowLimiter === 'function', 'limits.js must export createSlidingWindowLimiter');
  let clock = 1_000_000;
  const lim = limitsMod.createSlidingWindowLimiter({ write: 30 }, () => clock);
  let allowedFirstMinute = 0;
  // Simulate burst of 30 at t=0 plus 30 more spread across t=1s..59s (first 60 seconds): token bucket allowed 59; sliding window must allow strictly 30!
  for (let i = 0; i < 30; i += 1) {
    if (lim.take('write', 'grant:g1', { lane: 'owner' }).ok) allowedFirstMinute += 1;
  }
  for (let sec = 1; sec < 60; sec += 1) {
    clock = 1_000_000 + sec * 1000;
    if (lim.take('write', 'grant:g1', { lane: 'owner' }).ok) allowedFirstMinute += 1;
  }
  assert(allowedFirstMinute === 30, `strictly 30 writes must pass in the first 60 seconds at limit 30; got ${allowedFirstMinute}`);
  // After 60 seconds, allowance opens again
  clock = 1_000_000 + 60_000;
  assert(lim.take('write', 'grant:g1', { lane: 'owner' }).ok, 'write must pass again once 60s window advances');

  // HTTP server integration: at limit 3, 3 writes pass then wait 21s? Use limit 2 and attempt 3rd write after 1s -> still refused (no partial refill!).
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_MCP_WRITE_RATE_LIMIT: '2',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Window Bot' });
    const g = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    assert(!parseToolResult((await mcpRpc(mcp, g.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'W1' } }, 1)).rpc).isError, 'W1');
    assert(!parseToolResult((await mcpRpc(mcp, g.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'W2' } }, 2)).rpc).isError, 'W2');
    const r3 = parseToolResult((await mcpRpc(mcp, g.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { concept: 'c1', name: 'W3' } }, 3)).rpc);
    assert(r3.isError && r3.json && r3.json.code === 'rate-limited', `3rd write within window must be rate-limited; got ${show(r3)}`);
  } finally {
    await mcp.close();
  }
});

test('HW15: existing shared folder at mode 755 stays 755 after sign-in and write with default layout, newly created folders get 700, and store and audit files stay 600', async () => {
  if (process.platform === 'win32') return;
  const sharedDir = tmp('tapestry-mcp-hw15-shared-');
  fs.chmodSync(sharedDir, 0o755);
  const sharedStore = path.join(sharedDir, 'mcp-oauth.json');
  const sharedAudit = `${sharedStore}.writes.jsonl`; // default sibling layout (no TAPESTRY_MCP_WRITE_AUDIT_LOG override)
  const freshStoreParent = path.join(tmp('tapestry-mcp-dirmode-store-'), 'created-by-store');
  const freshAuditParent = path.join(tmp('tapestry-mcp-dirmode-audit-'), 'created-by-audit');

  const mcp1 = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: sharedStore,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  try {
    const pair = await pairBrowser(mcp1);
    const reg = await registerClient(mcp1.origin, { client_name: 'Dir Mode Bot' });
    const g = await directAuthorizeAndExchange(mcp1.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    assert((fs.statSync(sharedDir).mode & 0o777) === 0o755,
      `pre-existing shared folder must stay 0755 after sign-in; got 0${(fs.statSync(sharedDir).mode & 0o777).toString(8)}`);
    assert((fs.statSync(sharedStore).mode & 0o777) === 0o600,
      `OAuth store file must stay 0600; got 0${(fs.statSync(sharedStore).mode & 0o777).toString(8)}`);

    const wr = parseToolResult((await mcpRpc(mcp1, g.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'ModeCheck' },
    }, 1)).rpc);
    assert(!wr.isError, `write failed: ${show(wr)}`);
    assert((fs.statSync(sharedDir).mode & 0o777) === 0o755,
      `pre-existing shared folder must stay 0755 after write; got 0${(fs.statSync(sharedDir).mode & 0o777).toString(8)}`);
    assert((fs.statSync(sharedStore).mode & 0o777) === 0o600,
      `OAuth store file must stay 0600 after write; got 0${(fs.statSync(sharedStore).mode & 0o777).toString(8)}`);
    assert((fs.statSync(sharedAudit).mode & 0o777) === 0o600,
      `default sibling audit file must stay 0600; got 0${(fs.statSync(sharedAudit).mode & 0o777).toString(8)}`);
  } finally {
    await mcp1.close();
  }

  // Newly created directories get 0700 (both store and write audit), and both files stay 0600.
  const storeMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
  const freshStorePath = path.join(freshStoreParent, 'mcp-oauth.json');
  const freshStore = new storeMod.FileOAuthStore(freshStorePath);
  await freshStore.setIssuer('http://127.0.0.1:8787');
  assert((fs.statSync(freshStoreParent).mode & 0o777) === 0o700,
    `newly created store directory must get 0700; got 0${(fs.statSync(freshStoreParent).mode & 0o777).toString(8)}`);
  assert((fs.statSync(freshStorePath).mode & 0o777) === 0o600, 'fresh store file must be 0600');

  const writeAuditMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/write-audit.js')).href);
  const freshAuditPath = path.join(freshAuditParent, 'audit.writes.jsonl');
  const log = new writeAuditMod.FileWriteAuditLog(freshAuditPath);
  log.preflight();
  assert((fs.statSync(freshAuditParent).mode & 0o777) === 0o700,
    `newly created audit directory must get 0700; got 0${(fs.statSync(freshAuditParent).mode & 0o777).toString(8)}`);
  assert((fs.statSync(freshAuditPath).mode & 0o777) === 0o600, 'fresh audit file must be 0600');
});

test('HW16: shared owner-view interface serves both CLI commands and in-process callers, write audit log requires begin, and README phase-2 lines and known phase-2 phrases match', async () => {
  const ownerViewMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/owner-view.js')).href);
  const storeMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/store.js')).href);
  const writeAuditMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/oauth/write-audit.js')).href);
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const { loadConfig } = await import(pathToFileURL(path.join(MCP_DIR, 'src/config.js')).href);

  const storePath = path.join(tmp('tapestry-mcp-hw16-store-'), 'mcp-oauth.json');
  const auditPath = `${storePath}.writes.jsonl`;
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-1',
  }));
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'OwnerView Bot' });
    const g = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
    });
    assert(!parseToolResult((await mcpRpc(mcp, g.tokens.access_token, 'tools/call', {
      name: 'graph_create_element', arguments: { concept: 'c1', name: 'OV1' },
    }, 1)).rpc).isError, 'OV1 write');

    const fileView = ownerViewMod.assertOwnerView(ownerViewMod.createFileOwnerView({ storePath, auditPath }));
    const browsers = await fileView.listPairedBrowsers();
    const grants = await fileView.listGrants();
    const writes = await fileView.listWrites();
    assert(browsers.length === 1 && grants.length === 1 && writes.entries.length === 1 && writes.malformed.length === 0,
      `file owner view must list 1 browser, 1 grant, 1 write; got b=${browsers.length} g=${grants.length} w=${show(writes)}`);

    const liveStore = new storeMod.FileOAuthStore(storePath);
    const liveAudit = new writeAuditMod.FileWriteAuditLog(auditPath);
    const liveView = ownerViewMod.assertOwnerView(ownerViewMod.createLiveOwnerView({ store: liveStore, writeAudit: liveAudit }));
    assert((await liveView.listPairedBrowsers()).length === 1 && (await liveView.listGrants()).length === 1 && (await liveView.listWrites()).entries.length === 1,
      'live owner view must match file owner view');

    // Revoking grant through owner view works immediately
    const rev = await fileView.revokeGrant(grants[0].id);
    assert(rev.ok === true, `owner view revokeGrant failed: ${show(rev)}`);
    const afterRev = await mcpRpc(mcp, g.tokens.access_token, 'tools/list', {}, 2);
    assert(afterRev.status === 401, `revoked grant via owner view must get 401; got ${afterRev.status}`);
  } finally {
    await mcp.close();
  }

  // policyForCaller with requireAuth: true fails closed (no writes) when authInfo is missing.
  const cfg = loadConfig({ TAPESTRY_MCP_TRANSPORT: 'http', TAPESTRY_MCP_WRITES: 'phase-1' });
  const noAuthFactory = serverMod.createTapestryMcpFactory({
    client: {
      origin: 'http://127.0.0.1:9',
      async fetchOperations() {
        return { operations: [{ group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins', summary: 'C', description: 'C', inputs: {} }] };
      },
      async callOperation() { throw new Error('must not reach instance'); },
    },
    config: cfg,
    getAuth: () => null,
    requireAuth: true,
    writeAudit: { preflight() {}, begin() { return 'w-noauth'; }, record() {}, list() { return { writes: [], damagedLines: [] }; } },
    firmwareGuard: { async checkWrite() { return { allow: true }; }, async checkNoFirmwareInstall() { return { allow: true }; } },
    verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
    onWarning: () => {},
  });
  const mcpSdkServer = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);
  const h = mcpSdkServer.createMcpHandler(noAuthFactory, { onerror: () => {} });
  const r = await h.fetch(new Request('http://127.0.0.1:9/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
  }));
  const parsed = parseSseOrJson(await r.text());
  assert(Array.isArray(parsed.result.tools) && parsed.result.tools.length === 0,
    `requireAuth with missing authInfo must fail closed (no writes offered); got ${show(parsed)}`);
  await h.close().catch(() => {});

  // Write audit log interface requires `begin`: missing `begin` must fail assertion and stop server startup.
  assert(writeAuditMod.WRITE_AUDIT_METHODS.includes('begin'),
    `WRITE_AUDIT_METHODS must include 'begin'; got ${show(writeAuditMod.WRITE_AUDIT_METHODS)}`);
  const noBeginAudit = { preflight() {}, record() {}, list() { return []; } };
  let assertErr = null;
  try { writeAuditMod.assertWriteAuditLog(noBeginAudit); } catch (e) { assertErr = e; }
  assert(assertErr && /begin/.test(assertErr.message), `assertWriteAuditLog without begin must throw naming begin; got ${show(assertErr)}`);
  let factoryErr = null;
  try {
    serverMod.createTapestryMcpFactory({
      client: { origin: 'http://127.0.0.1:9', async fetchOperations() { return { operations: [] }; }, async callOperation() { return {}; } },
      config: cfg,
      writeAudit: noBeginAudit,
      onWarning: () => {},
    });
  } catch (e) { factoryErr = e; }
  assert(factoryErr && /begin/.test(factoryErr.message),
    `createTapestryMcpFactory with writeAudit missing begin must throw at startup; got ${show(factoryErr)}`);
  const httpMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/http.js')).href);
  let httpErr = null;
  try {
    await httpMod.startHttpServer({
      client: {
        origin: 'http://127.0.0.1:9',
        async fetchOperations() { return { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: [] }; },
        async callOperation() { return {}; },
      },
      config: loadConfig({ TAPESTRY_MCP_TRANSPORT: 'http', TAPESTRY_MCP_WRITES: 'off' }),
      http: {
        host: '127.0.0.1',
        port: 0,
        allowedPubkeys: new Set([OWNER.pubkey]),
        storePath: path.join(tmp('tapestry-mcp-nobegin-'), 'mcp-oauth.json'),
        challengeTtlSec: 300,
        accessTokenTtlSec: 3600,
        refreshTokenTtlSec: 86400,
        maxGrantAgeSec: 86400,
        authCodeTtlSec: 60,
        pairBrowserTtlSec: 86400,
        pairLinkTtlSec: 300,
        writeRateLimit: 30,
        webPairing: false,
        ownerPage: false,
      },
      writeAudit: noBeginAudit,
      onWarning: () => {},
      onError: () => {},
    });
  } catch (e) { httpErr = e; }
  assert(httpErr && /begin/.test(httpErr.message),
    `startHttpServer with writeAudit missing begin must stop at startup; got ${show(httpErr)}`);

  // All five docs agree on what HTTP phase-2 does: EVERY sentence or table row describing HTTP phase 2 must require
  // TAPESTRY_MCP_HTTP_PHASE_2=on (off by default / refused without it), with no negation or bypass phrasing anywhere,
  // record 0007's context names the setting too, and README notes stdio writes can also answer outcome-unknown.
  const AGREE_RE = /(?:(?:phase[- ]?2|TAPESTRY_MCP_WRITES=phase-2)[^.\n]*?(?:refused|requires|off by default)[^.\n]*?TAPESTRY_MCP_HTTP_PHASE_2=on|TAPESTRY_MCP_HTTP_PHASE_2=on[^.\n]*?(?:refused|requires|off by default|phase[- ]?2))/i;
  const CONTRADICT_RE = /(?:(?:phase[- ]?2|TAPESTRY_MCP_WRITES=phase-2)[^.\n]*?(?:enabled by default|allowed by default|on by default|works\s+over\s+HTTP\s+right\s+away|right\s+away|automatically|by\s+itself)|(?:enabled|allowed|works|runs|succeeds|accepted)[^.\n]*?without\s+(?:needing\s+)?`?TAPESTRY_MCP_HTTP_PHASE_2|TAPESTRY_MCP_HTTP_PHASE_2(?:=on)?`?\s*(?:is\s+)?(?:not\s+needed|not\s+required|no\s+longer\s+needed|no\s+longer\s+required|unneeded|unnecessary|optional|enabled by default|on by default)|no\s+longer\s+requires\s+`?TAPESTRY_MCP_HTTP_PHASE_2)/i;
  for (const rel of [
    'clients/mcp/README.md',
    'engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md',
    'engineering-team/decisions/mcp-server/0006-browser-pairing-for-http-oauth-consent.md',
    'engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md',
    'engineering-team/decisions/mcp-server/0008-http-writes-phase-2-gate.md',
  ]) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert(/TAPESTRY_MCP_HTTP_PHASE_2=on/.test(txt), `${rel} must mention TAPESTRY_MCP_HTTP_PHASE_2=on`);
    assert(AGREE_RE.test(txt), `${rel} must state that HTTP phase-2 is refused/requires TAPESTRY_MCP_HTTP_PHASE_2=on`);
    // Check every line/sentence individually so a contradiction in any section cannot hide behind another matching line.
    for (const line of txt.split('\n')) {
      assert(!CONTRADICT_RE.test(line), `${rel} contradicts the HTTP phase-2 gate on line: ${line.trim()}`);
    }
    if (rel.endsWith('0007-http-writes-phase-1.md')) {
      const ctx = txt.split('## Options considered')[0];
      assert(/TAPESTRY_MCP_HTTP_PHASE_2=on/.test(ctx) && /refused/i.test(ctx),
        'ADR 0007 Context must name TAPESTRY_MCP_HTTP_PHASE_2=on and state phase 2 is refused without it');
    }
    if (rel === 'clients/mcp/README.md') {
      assert(/stdio[^.\n]*outcome-unknown|outcome-unknown[^.\n]*stdio/i.test(txt),
        'clients/mcp/README.md must state that writes over stdio can also answer outcome-unknown');
      // Every section in README describing HTTP phase 2 must affirmatively state the TAPESTRY_MCP_HTTP_PHASE_2=on gate.
      const readmeChecks = [
        ['TAPESTRY_MCP_WRITES config row', /^\|\s*`TAPESTRY_MCP_WRITES`\s*\|.*$/m, /phase-2.*requires\s+`TAPESTRY_MCP_HTTP_PHASE_2=on`/i],
        ['TAPESTRY_MCP_HTTP_PHASE_2 config row', /^\|\s*`TAPESTRY_MCP_HTTP_PHASE_2`\s*\|.*$/m, /off-by-default.*`off`.*`on`/i],
        ['HTTP writes overview bullet', /^- \*\*Writes over HTTP.*$/m, /`TAPESTRY_MCP_WRITES=phase-2`\s+is\s+refused\s+over\s+HTTP\s+unless\s+`TAPESTRY_MCP_HTTP_PHASE_2=on`/i],
        ['phase-2 (HTTP) write phases row', /^\|\s*`phase-2`\s*\(HTTP.*$/m, /requires\s+`TAPESTRY_MCP_HTTP_PHASE_2=on`/i],
      ];
      for (const [sectionName, lineRe, wantRe] of readmeChecks) {
        const m = txt.match(lineRe);
        assert(m && wantRe.test(m[0]),
          `clients/mcp/README.md (${sectionName}) must affirmatively require TAPESTRY_MCP_HTTP_PHASE_2=on; got ${show(m && m[0])}`);
      }
    }
  }
});

// ── Owner management page, start-page isolation, HTTPS origin checks, and web-pairing messages ─────────────────────

test('OP1: owner page defaults off (404); when on, an unpaired owner lists paired browsers, approvals, and write record (including unknown) and removes/ends them immediately', async () => {
  // 1. Default off: every owner page route returns 404.
  const offSrv = await startMcpHttp(baseEnv());
  try {
    for (const [method, pathname] of [
      ['GET', '/oauth/owner'],
      ['POST', '/oauth/owner/view'],
      ['POST', '/oauth/owner/revoke-browser'],
      ['POST', '/oauth/owner/revoke-grant'],
    ]) {
      const r = await fetch(`${offSrv.origin}${pathname}`, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json', Origin: offSrv.origin } : {},
        ...(method === 'POST' ? { body: '{}' } : {}),
      });
      assert(r.status === 404, `${method} ${pathname} must return 404 when TAPESTRY_MCP_OWNER_PAGE is off; got ${r.status}`);
    }
  } finally {
    await offSrv.close();
  }

  // 2. Controllable mock instance so we record both a normal write and a dropped-connection unknown write.
  let writeMode = 'normal';
  const openSockets = new Set();
  const mockInst = http.createServer((req, res) => {
    if (!openSockets.has(req.socket)) {
      openSockets.add(req.socket);
      req.socket.once('close', () => openSockets.delete(req.socket));
    }
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      if (req.url === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=own-pending; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'own-ch' }));
        return;
      }
      if (req.url === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=own-sid; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (req.url === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [
              {
                group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins',
                method: 'GET', route: '/api/tapestry/graph/read-thing', summary: 'Read', description: 'Read', inputs: {},
              },
              {
                group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
                method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'Create', description: 'Create',
                inputs: { name: { schema: { type: 'string' }, required: true } },
              },
            ],
          },
        }));
        return;
      }
      if (req.url === '/api/deploy-safety/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
        return;
      }
      if (req.url === '/api/tapestry/graph/create-element') {
        if (writeMode === 'cut') { req.socket.destroy(); return; }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: { outcome: 'created', change: { id: 'chg-own-1', at: '2026-12-22T12:00:00.000Z' } },
        }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });
  await new Promise((r) => mockInst.listen(0, '127.0.0.1', r));
  const instUrl = `http://127.0.0.1:${mockInst.address().port}`;
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: instUrl,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-1',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
  });
  try {
    // Pair two browsers and create approvals on both.
    const browserA = await pairBrowser(mcp, { label: 'Lost Laptop' });
    const browserB = await pairBrowser(mcp, { label: 'Home Desktop' });
    const regA = await registerClient(mcp.origin, { client_name: 'Writer Alpha' });
    const regB = await registerClient(mcp.origin, { client_name: 'Reader Beta' });
    const regB2 = await registerClient(mcp.origin, { client_name: 'Writer Gamma' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regA.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: browserA.cookie, approvedWrites: 'phase-1',
    });
    const grantB = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regB.data.client_id, scope: 'mcp offline_access', pairCookie: browserB.cookie,
    });
    const grantB2 = await directAuthorizeAndExchange(mcp.origin, {
      clientId: regB2.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: browserB.cookie, approvedWrites: 'phase-1',
    });

    // Perform 1 normal write and 1 cut-connection write (outcome: unknown).
    writeMode = 'normal';
    const w1 = parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'Normal' } }, 1)).rpc);
    assert(!w1.isError, `normal write failed: ${show(w1)}`);
    writeMode = 'cut';
    const w2 = parseToolResult((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/call', { name: 'graph_create_element', arguments: { name: 'Dropped' } }, 2)).rpc);
    assert(w2.isError && w2.json && w2.json.code === 'outcome-unknown', `expected outcome-unknown; got ${show(w2)}`);

    // Open GET /oauth/owner from an UNPAIRED browser (zero pairing cookie!).
    const page = await openOwnerPage(mcp.origin);
    assert(page.status === 200 && page.data && page.data.url === `${mcp.origin}/oauth/owner/view`,
      `GET /oauth/owner expected 200 with owner-data; got ${page.status}`);
    assert(page.headers.get('x-frame-options') === 'DENY'
      && /frame-ancestors 'none'/.test(page.headers.get('content-security-policy') || '')
      && /no-store/.test(page.headers.get('cache-control') || ''),
      'owner page must enforce DENY framing and no-store');
    assert(/SameSite=Strict/i.test(page.setCookie), 'owner page must set SameSite=Strict CSRF cookie');
    // Unauthenticated GET must leak ZERO private data and offer ZERO pairing/approval creation!
    assert(!page.html.includes(browserA.browserId) && !page.html.includes(browserB.browserId)
      && !page.html.includes('Writer Alpha') && !page.html.includes('chg-own-1'),
      'GET /oauth/owner must not reveal any browsers, approvals, or writes before owner confirmation');
    assert(!page.html.includes('/oauth/pair/start') && !page.html.includes('/oauth/authorize'),
      'owner page must never link to or start pairing or create approvals');
    assert(/removing a paired browser also ends/i.test(page.html),
      'owner page must explain before any button is pressed that removing a browser also ends the access it approved');

    // Submit POST /oauth/owner/view as OWNER with NO pairing cookie.
    const view = await submitOwnerView(mcp.origin, page, OWNER);
    assert(view.status === 200 && view.json && view.cookie, `POST /oauth/owner/view failed: ${show(view)}`);
    assert(Array.isArray(view.json.browsers) && view.json.browsers.length === 2,
      `expected 2 paired browsers; got ${show(view.json.browsers)}`);
    const rowA = view.json.browsers.find((b) => b.id === browserA.browserId);
    const rowB = view.json.browsers.find((b) => b.id === browserB.browserId);
    assert(rowA && rowB && rowA.state === 'active' && rowB.state === 'active', `expected active rows for both browsers; got ${show(view.json.browsers)}`);
    assert(/^\d{4}-\d{2}-\d{2}T/.test(rowA.created_at) && /^\d{4}-\d{2}-\d{2}T/.test(rowA.last_used_at),
      `paired browser row must include paired and last_used ISO timestamps; got ${show(rowA)}`);
    assert(rowA.remove_action && rowA.remove_action.target_id === browserA.browserId, 'browserA must carry item-bound remove_action');
    assert(/end all assistant access it approved/i.test(rowA.remove_action.content),
      `remove-browser confirmation words must state that removing a browser ends the access it approved; got: ${rowA.remove_action.content}`);

    assert(Array.isArray(view.json.approvals) && view.json.approvals.length === 3,
      `expected 3 approvals; got ${show(view.json.approvals)}`);
    const appB2 = view.json.approvals.find((a) => a.client_id === regB2.data.client_id);
    assert(appB2 && appB2.state === 'active' && appB2.end_action && appB2.end_action.target_id === appB2.id,
      `approval B2 must carry item-bound end_action; got ${show(appB2)}`);

    // Write record must include both normal and unknown outcome entries!
    assert(view.json.writes && Array.isArray(view.json.writes.entries) && view.json.writes.entries.length === 2,
      `expected 2 write entries; got ${show(view.json.writes)}`);
    assert(view.json.writes.entries.some((w) => w.outcome === 'created' && w.changeId === 'chg-own-1')
      && view.json.writes.entries.some((w) => w.outcome === 'unknown'),
      `write record must show both created and unknown entries; got ${show(view.json.writes.entries)}`);

    // End approval B2 directly from the unpaired browser -> immediate 401 on B2, B and browserB still work!
    const endB2 = await submitOwnerAction(mcp.origin, appB2.end_action, view.cookie, OWNER);
    assert(endB2.status === 200 && endB2.json && endB2.json.ended === true, `end approval failed: ${show(endB2)}`);
    assert((await mcpRpc(mcp, grantB2.tokens.access_token, 'tools/list', {}, 10)).status === 401,
      'ended approval must immediately return 401 on /mcp');
    assert((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/list', {}, 11)).status === 200,
      'other approval on browserB must still work');

    // Remove browserA from the unpaired browser -> immediate 403 on browserA authorize, 401 on grantA /mcp, while browserB + grantB still work!
    const remA = await submitOwnerAction(mcp.origin, rowA.remove_action, view.cookie, OWNER);
    assert(remA.status === 200 && remA.json && remA.json.removed === true, `remove browserA failed: ${show(remA)}`);
    const authA = await openConsent(authorizeUrl(mcp.origin, { clientId: regA.data.client_id }), { pairCookie: browserA.cookie });
    assert(authA.status === 403, `removed browserA next authorize must return 403; got ${authA.status}`);
    assert((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/list', {}, 12)).status === 401,
      'grant approved by removed browserA must immediately return 401 on /mcp');
    const authB = await openConsent(authorizeUrl(mcp.origin, { clientId: regB.data.client_id }), { pairCookie: browserB.cookie });
    assert(authB.status === 200, `surviving browserB authorize must still succeed 200; got ${authB.status}`);
    assert((await mcpRpc(mcp, grantB.tokens.access_token, 'tools/list', {}, 13)).status === 200,
      'grant approved by surviving browserB must still succeed 200 on /mcp');
  } finally {
    await mcp.close();
    for (const s of openSockets) try { s.destroy(); } catch { /* ignore */ }
    await new Promise((r) => mockInst.close(r));
  }
});

test('OP2: owner page refuses strangers with nothing shown or removed, binds each removal approval to one item, and refuses replay', async () => {
  const mcp = await startMcpHttp(baseEnv({ TAPESTRY_MCP_OWNER_PAGE: 'on' }));
  try {
    const browserA = await pairBrowser(mcp, { label: 'Alpha' });
    const browserB = await pairBrowser(mcp, { label: 'Beta' });
    const regA = await registerClient(mcp.origin, { client_name: 'Client A' });
    const regB = await registerClient(mcp.origin, { client_name: 'Client B' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, { clientId: regA.data.client_id, pairCookie: browserA.cookie });
    const grantB = await directAuthorizeAndExchange(mcp.origin, { clientId: regB.data.client_id, pairCookie: browserB.cookie });

    // 1. Stranger on POST /oauth/owner/view -> 403, sees nothing, challenge consumed.
    const pg1 = await openOwnerPage(mcp.origin);
    const strView = await submitOwnerView(mcp.origin, pg1, STRANGER);
    assert(strView.status === 403 && strView.json && !strView.json.browsers && !strView.json.approvals && !strView.json.writes,
      `stranger view must return 403 with nothing shown; got ${show(strView)}`);
    assert(/not the owner/i.test(strView.json.error_description || ''), `stranger message expected plain refusal; got ${show(strView.json)}`);

    // 2. Owner views -> replay of same view challenge fails 400.
    const pg2 = await openOwnerPage(mcp.origin);
    const view1 = await submitOwnerView(mcp.origin, pg2, OWNER);
    assert(view1.status === 200, `owner view1 failed: ${show(view1)}`);
    const viewReplay = await submitOwnerView(mcp.origin, pg2, OWNER);
    assert(viewReplay.status === 400, `replaying view challenge must fail 400; got ${viewReplay.status}`);

    const rowA = view1.json.browsers.find((b) => b.id === browserA.browserId);
    const rowB = view1.json.browsers.find((b) => b.id === browserB.browserId);
    const appA = view1.json.approvals.find((a) => a.client_id === regA.data.client_id);
    const appB = view1.json.approvals.find((a) => a.client_id === regB.data.client_id);

    // 3. Stranger submitting a real remove-browser action -> 403, browserA NOT removed!
    const strRem = await submitOwnerAction(mcp.origin, rowA.remove_action, view1.cookie, STRANGER);
    assert(strRem.status === 403, `stranger remove-browser must fail 403; got ${show(strRem)}`);
    assert((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/list', {}, 1)).status === 200,
      'stranger remove-browser must not remove browserA or its grant');

    // 4. Cross-item substitution: approval minted for browserB sent with target_id=browserA -> 400, neither removed!
    const crossBrowser = await submitOwnerAction(mcp.origin, rowB.remove_action, view1.cookie, OWNER, { targetId: browserA.browserId });
    assert(crossBrowser.status === 400, `cross-browser target substitution must fail 400; got ${show(crossBrowser)}`);
    assert((await openConsent(authorizeUrl(mcp.origin, { clientId: regA.data.client_id }), { pairCookie: browserA.cookie })).status === 200
      && (await openConsent(authorizeUrl(mcp.origin, { clientId: regB.data.client_id }), { pairCookie: browserB.cookie })).status === 200,
      'cross-browser substitution must leave both browsers active');

    // 5. Cross-item substitution for approval: approval minted for appA sent with target_id=appB -> 400, neither ended!
    const crossGrant = await submitOwnerAction(mcp.origin, appA.end_action, view1.cookie, OWNER, { targetId: appB.id });
    assert(crossGrant.status === 400, `cross-approval target substitution must fail 400; got ${show(crossGrant)}`);
    assert((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/list', {}, 2)).status === 200
      && (await mcpRpc(mcp, grantB.tokens.access_token, 'tools/list', {}, 3)).status === 200,
      'cross-approval substitution must leave both approvals active');

    // 6. Single-use replay: fresh view, remove browserA once (200), send exact same signed request twice -> 400!
    const pg3 = await openOwnerPage(mcp.origin);
    const view2 = await submitOwnerView(mcp.origin, pg3, OWNER);
    const freshRowA = view2.json.browsers.find((b) => b.id === browserA.browserId);
    const freshAppB = view2.json.approvals.find((a) => a.client_id === regB.data.client_id);

    const remOnce = await submitOwnerAction(mcp.origin, freshRowA.remove_action, view2.cookie, OWNER);
    assert(remOnce.status === 200, `first remove-browser failed: ${show(remOnce)}`);
    const remTwice = await submitOwnerAction(mcp.origin, freshRowA.remove_action, view2.cookie, OWNER);
    assert(remTwice.status === 400, `replaying remove-browser approval must fail 400; got ${show(remTwice)}`);

    const endOnce = await submitOwnerAction(mcp.origin, freshAppB.end_action, view2.cookie, OWNER);
    assert(endOnce.status === 200, `first end-approval failed: ${show(endOnce)}`);
    const endTwice = await submitOwnerAction(mcp.origin, freshAppB.end_action, view2.cookie, OWNER);
    assert(endTwice.status === 400, `replaying end-approval must fail 400; got ${show(endTwice)}`);
  } finally {
    await mcp.close();
  }
});

test('WP6: stateless signed page tokens let the owner open /oauth/pair/start and start a pairing after many loads from other callers, enforce single-use/parallel/expiry/page-binding/restart/memory bounds, and keep terminal pairing working', async () => {
  const pubOrigin = 'https://many-requests.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const srv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_TRUSTED_PROXY: '127.0.0.1,::1',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
    TAPESTRY_MCP_RATE_LIMITS: 'pair_start=100,owner=100,pair=20',
    TAPESTRY_MCP_MAX_PENDING: '4',
  }));
  // Separate loopback server with low pair_start rate limit to verify rate-limit bucket isolation from terminal pair links.
  const rlSrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_RATE_LIMITS: 'pair_start=2,pair=5',
  }));
  try {
    const port = listeningPortOf(srv.proc);
    // 1. 8 distinct addresses load GET /oauth/pair/start 4 times each (32 loads), plus 4 more addresses (48 total loads, zero 503!).
    for (let c = 1; c <= 12; c += 1) {
      for (let j = 0; j < 4; j += 1) {
        const r = await openWebPairStart(pubOrigin, {
          rawPort: port, hostHeader: 'many-requests.example.test', headers: { 'X-Forwarded-For': `203.0.113.${c}` },
        });
        assert(r.status === 200 && r.data && typeof r.data.body.page_token === 'string' && r.data.body.page_token.includes('.'),
          `distinct caller ${c} load #${j + 1} expected 200 with signed page_token; got ${r.status}`);
      }
    }

    // Owner comes last from a brand-new address: opens /oauth/pair/start (200) and starts a pairing (200)!
    const ownerIp = '198.51.100.99';
    const ownerStartPage = await openWebPairStart(pubOrigin, {
      rawPort: port, hostHeader: 'many-requests.example.test', headers: { 'X-Forwarded-For': ownerIp },
    });
    assert(ownerStartPage.status === 200 && ownerStartPage.data && ownerStartPage.data.body.page_token,
      `owner from new address after 48 loads must open /oauth/pair/start 200; got ${ownerStartPage.status}`);
    const ownerIssued = await submitWebPairStart(pubOrigin, ownerStartPage, OWNER, {
      rawPort: port, hostHeader: 'many-requests.example.test', extraHeaders: { 'X-Forwarded-For': ownerIp },
    });
    assert(ownerIssued.status === 200 && ownerIssued.json && ownerIssued.json.url && ownerIssued.json.code,
      `owner start submit after many loads from other callers must succeed 200; got ${show(ownerIssued)}`);

    // 2. Same page token used a second time -> refused 400!
    const replayStart = await submitWebPairStart(pubOrigin, ownerStartPage, OWNER, {
      rawPort: port, hostHeader: 'many-requests.example.test', extraHeaders: { 'X-Forwarded-For': ownerIp },
    });
    assert(replayStart.status === 400, `replaying a used start page token must fail 400; got ${show(replayStart)}`);

    // 3. Same page token submitted concurrently from two tabs -> strictly ONE 200 and ONE 400!
    const twoTabPage = await openWebPairStart(pubOrigin, {
      rawPort: port, hostHeader: 'many-requests.example.test', headers: { 'X-Forwarded-For': ownerIp },
    });
    const [tabA, tabB] = await Promise.all([
      submitWebPairStart(pubOrigin, twoTabPage, OWNER, { rawPort: port, hostHeader: 'many-requests.example.test', extraHeaders: { 'X-Forwarded-For': ownerIp } }),
      submitWebPairStart(pubOrigin, twoTabPage, OWNER, { rawPort: port, hostHeader: 'many-requests.example.test', extraHeaders: { 'X-Forwarded-For': ownerIp } }),
    ]);
    assert([tabA, tabB].filter((r) => r.status === 200).length === 1
      && [tabA, tabB].filter((r) => r.status === 400).length === 1,
    `two parallel tabs submitting the same start page token must yield one 200 and one 400; got ${show([tabA.status, tabB.status])}`);

    // 4. Cross-page token isolation: owner page view_token rejected on /oauth/pair/start AND start page_token rejected on /oauth/owner/view!
    const ownPg = await openOwnerPage(pubOrigin, {
      rawPort: port, hostHeader: 'many-requests.example.test', headers: { 'X-Forwarded-For': ownerIp },
    });
    const crossToStart = await submitWebPairStart(pubOrigin, {
      ...ownPg,
      data: {
        url: `${pubOrigin}/oauth/pair/start`,
        content: ownPg.data.content,
        body: { request_id: ownPg.data.body.request_id, csrf: ownPg.data.body.csrf, challenge: ownPg.data.body.challenge, page_token: ownPg.data.body.view_token },
      },
    }, OWNER, { rawPort: port, hostHeader: 'many-requests.example.test', extraHeaders: { 'X-Forwarded-For': ownerIp } });
    assert(crossToStart.status === 400, `owner page view_token must be refused on /oauth/pair/start; got ${show(crossToStart)}`);

    const freshStartPg = await openWebPairStart(pubOrigin, {
      rawPort: port, hostHeader: 'many-requests.example.test', headers: { 'X-Forwarded-For': ownerIp },
    });
    const crossToOwner = await submitOwnerView(pubOrigin, {
      ...freshStartPg,
      data: {
        url: `${pubOrigin}/oauth/owner/view`,
        content: freshStartPg.data.content,
        body: { request_id: freshStartPg.data.body.request_id, csrf: freshStartPg.data.body.csrf, challenge: freshStartPg.data.body.challenge, view_token: freshStartPg.data.body.page_token },
      },
    }, OWNER, { rawPort: port, hostHeader: 'many-requests.example.test', origin: pubOrigin, extraHeaders: { 'X-Forwarded-For': ownerIp } });
    assert(crossToOwner.status === 400, `pair start page_token must be refused on /oauth/owner/view; got ${show(crossToOwner)}`);

    // 5. Shared page-token module unit checks: expiry, bounded spent memory, and purpose binding even under ONE shared HMAC secret!
    const pageTokMod = await import('../clients/mcp/src/oauth/page-token.js');
    const sharedSecret = crypto.randomBytes(32);
    const ownerToks = pageTokMod.createPageTokenService({ purpose: 'owner-view', secret: sharedSecret, ttlMs: 40, maxSpent: 2 });
    const startToks = pageTokMod.createPageTokenService({ purpose: 'pair-start', secret: sharedSecret, ttlMs: 40, maxSpent: 2 });
    const issuedOwner = ownerToks.issue({ idPrefix: 'ownv_' });
    assert(startToks.verify(issuedOwner.token, issuedOwner.requestId, Date.now()) === null,
      'page-token module must reject an owner-view token presented to pair-start even with the same HMAC secret');
    const issuedStart = startToks.issue({ idPrefix: 'ps_' });
    assert(ownerToks.verify(issuedStart.token, issuedStart.requestId, Date.now()) === null,
      'page-token module must reject a pair-start token presented to owner-view even with the same HMAC secret');
    await sleep(60);
    assert(startToks.verify(issuedStart.token, issuedStart.requestId, Date.now()) === null,
      'expired page token must be rejected');

    const { createPairingService } = await import('../clients/mcp/src/oauth/pairing.js');
    const { FileOAuthStore } = await import('../clients/mcp/src/oauth/store.js');
    const bStore = new FileOAuthStore(path.join(tmp('tapestry-mcp-wp6-bound-'), 'oauth.json'));
    await bStore.setIssuer('https://wp6bound.example.test', { pairLinkTtlSec: 300 });
    const bSvc = createPairingService({
      store: bStore,
      issuer: 'https://wp6bound.example.test',
      allowedPubkeys: new Set([OWNER.pubkey]),
      webPairing: true,
      ownerPage: true,
      maxSpentStarts: 2,
    });
    const runStartUnit = async (sp) => {
      const bStr = JSON.stringify({ request_id: sp.entry.requestId, csrf: sp.entry.csrf, challenge: sp.entry.challenge, page_token: sp.entry.pageToken });
      return bSvc.completeWebPairStart(
        { headers: new Headers({ origin: 'https://wp6bound.example.test', cookie: sp.setCsrfCookie.split(';')[0], authorization: nostrAuth(signApproval(OWNER, { url: 'https://wp6bound.example.test/oauth/pair/start', body: bStr, content: sp.entry.content })) }) },
        bStr,
        JSON.parse(bStr),
      );
    };
    assert((await runStartUnit(await bSvc.openWebPairStartPage())).ok === true, 'spent start #1');
    assert((await runStartUnit(await bSvc.openWebPairStartPage())).ok === true, 'spent start #2');
    const overBound = await runStartUnit(await bSvc.openWebPairStartPage());
    assert(!overBound.ok && overBound.status === 503, `3rd confirmed start past maxSpentStarts=2 must fail closed 503; got ${show(overBound)}`);

    // 6. Terminal tapestry-mcp pair link STILL works after many loads from other callers and when /oauth/pair/start is rate-limited.
    const termPair1 = await pairBrowser(srv, { hostHeader: 'many-requests.example.test', rawPort: port, label: 'Terminal After Loads' });
    assert(termPair1.cookie && termPair1.browserId, 'terminal pairing link must still work after many start-page loads');
    assert((await openWebPairStart(rlSrv.origin)).status === 200, 'rl pair_start #1');
    assert((await openWebPairStart(rlSrv.origin)).status === 200, 'rl pair_start #2');
    assert((await openWebPairStart(rlSrv.origin)).status === 429, 'rl pair_start #3 must be 429');
    const termPair3 = await pairBrowser(rlSrv, { label: 'Terminal While Start Rate Limited' });
    assert(termPair3.cookie && termPair3.browserId, 'terminal pairing link must still work when /oauth/pair/start is rate-limited');

    // 7. Real /oauth/pair/start token expiry (400), StoreFullError recovery (wait + reload -> 200),
    //    and restart invalidation on the same address (400).
    {
      const { createOAuthRouter } = await import('../clients/mcp/src/oauth/router.js');
      // 7a. Expired start-page token posted to /oauth/pair/start on a real server -> 400
      const expSrv = await startMcpHttp(baseEnv({
        TAPESTRY_MCP_WEB_PAIRING: 'on',
        TAPESTRY_MCP_OWNER_PAGE: 'on',
        TAPESTRY_MCP_CHALLENGE_TTL_SEC: '1',
        TAPESTRY_MCP_RATE_LIMITS: 'pair_start=100,owner=100,pair=100',
      }));
      try {
        const expPage = await openWebPairStart(expSrv.origin);
        assert(expPage.status === 200, 'short-lived /oauth/pair/start page opens 200');
        await sleep(1200);
        const expSubmit = await submitWebPairStart(expSrv.origin, expPage, OWNER);
        assert(expSubmit.status === 400 && /expired/i.test((expSubmit.json && expSubmit.json.error_description) || ''),
          `expired /oauth/pair/start token must return 400; got ${show(expSubmit)}`);
      } finally {
        await expSrv.close();
      }

      // 7b. StoreFullError message tells owner to wait, reload this page, and try again — follow it to completion.
      const fullStore = new FileOAuthStore(path.join(tmp('tapestry-mcp-wp6-full-'), 'oauth.json'), { maxPairingTokens: 1 });
      await fullStore.setIssuer('http://127.0.0.1:0', { pairLinkTtlSec: 1 });
      const fullSrv = http.createServer();
      await new Promise((r) => fullSrv.listen(0, '127.0.0.1', r));
      const fullPort = fullSrv.address().port;
      const fullOrigin = `http://127.0.0.1:${fullPort}`;
      await fullStore.setIssuer(fullOrigin, { pairLinkTtlSec: 1 });
      const fullPairing = createPairingService({
        store: fullStore,
        issuer: fullOrigin,
        allowedPubkeys: new Set([OWNER.pubkey]),
        webPairing: true,
        ownerPage: true,
        pairLinkTtlSec: 1,
      });
      const fullRouter = createOAuthRouter({
        issuer: fullOrigin,
        canonicalResource: `${fullOrigin}/mcp`,
        pairing: fullPairing,
        webPairing: true,
      });
      fullSrv.on('request', async (req, res) => {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const raw = Buffer.concat(chunks);
        const fRes = await fullRouter.handleOAuthRequest(new Request(`${fullOrigin}${req.url}`, {
          method: req.method,
          headers: req.headers,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : raw,
        }));
        res.writeHead(fRes.status, Object.fromEntries(fRes.headers.entries()));
        res.end(Buffer.from(await fRes.arrayBuffer()));
      });
      try {
        const p1 = await openWebPairStart(fullOrigin);
        const r1 = await submitWebPairStart(fullOrigin, p1, OWNER);
        assert(r1.status === 200, `first pairing link must fill maxPairingTokens=1; got ${show(r1)}`);
        const p2 = await openWebPairStart(fullOrigin);
        const r2 = await submitWebPairStart(fullOrigin, p2, OWNER);
        assert(r2.status === 503 && /wait a few minutes, reload this page, and try again\./i.test((r2.json && r2.json.error_description) || ''),
          `StoreFullError must return 503 saying to wait, reload this page, and try again; got ${show(r2)}`);
        // Follow the message: wait for room, reload /oauth/pair/start, and start a pairing cleanly.
        await sleep(1150);
        const pReloaded = await openWebPairStart(fullOrigin);
        assert(pReloaded.status === 200, 'reloading /oauth/pair/start after waiting must succeed 200');
        const rReloaded = await submitWebPairStart(fullOrigin, pReloaded, OWNER);
        assert(rReloaded.status === 200 && rReloaded.json && rReloaded.json.url,
          `pairing after waiting and reloading must succeed 200; got ${show(rReloaded)}`);
      } finally {
        if (typeof fullSrv.closeAllConnections === 'function') fullSrv.closeAllConnections();
        await new Promise((r) => fullSrv.close(r));
      }

      // 7c. Restart on the same address invalidates an unused start-page token (400); reloading works.
      const restartStorePath = path.join(tmp('tapestry-mcp-wp6-restart-'), 'oauth.json');
      const rPort = await new Promise((resolve, reject) => {
        const probe = http.createServer();
        probe.once('error', reject);
        probe.listen(0, '127.0.0.1', () => {
          const p = probe.address().port;
          probe.close(() => resolve(p));
        });
      });
      const restartOrigin = `http://127.0.0.1:${rPort}`;
      const makeRestartEnv = () => baseEnv({
        TAPESTRY_MCP_PORT: String(rPort),
        TAPESTRY_MCP_PUBLIC_URL: restartOrigin,
        TAPESTRY_MCP_OAUTH_STORE: restartStorePath,
        TAPESTRY_MCP_WEB_PAIRING: 'on',
        TAPESTRY_MCP_OWNER_PAGE: 'on',
        TAPESTRY_MCP_RATE_LIMITS: 'pair_start=100,owner=100,pair=100',
      });
      const srvA = await startMcpHttp(makeRestartEnv());
      let beforeRestartPage;
      try {
        beforeRestartPage = await openWebPairStart(restartOrigin);
        assert(beforeRestartPage.status === 200, 'start page before restart opens 200');
      } finally {
        await srvA.close();
      }
      const srvB = await startMcpHttp(makeRestartEnv());
      try {
        const afterRestartOld = await submitWebPairStart(restartOrigin, beforeRestartPage, OWNER);
        assert(afterRestartOld.status === 400,
          `start-page token issued before a restart on the same address must fail 400; got ${show(afterRestartOld)}`);
        const afterRestartFresh = await openWebPairStart(restartOrigin);
        const afterRestartOk = await submitWebPairStart(restartOrigin, afterRestartFresh, OWNER);
        assert(afterRestartOk.status === 200 && afterRestartOk.json && afterRestartOk.json.url,
          `reloading /oauth/pair/start after restart must succeed 200; got ${show(afterRestartOk)}`);
      } finally {
        await srvB.close();
      }
    }
  } finally {
    await srv.close();
    await rlSrv.close();
  }
});

test('WP7: public https server enforces exact Origin on POST /oauth/pair/start and every mutating owner route (foreign, null, missing, http -> 403; exact https -> 200)', async () => {
  const pubOrigin = 'https://origincheck.example.test';
  const pubHost = 'origincheck.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const srv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_TRUSTED_PROXY: '127.0.0.1,::1',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
    TAPESTRY_MCP_RATE_LIMITS: 'pair_start=100,owner=100,pair=50',
  }));
  try {
    const port = listeningPortOf(srv.proc);
    const badOrigins = [
      ['foreign https origin', 'https://evil.example'],
      ['null origin', 'null'],
      ['missing origin', null],
      ['http downgrade origin', 'http://origincheck.example.test'],
    ];

    // 1. POST /oauth/pair/start on public https://
    const startPage = await openWebPairStart(pubOrigin, { rawPort: port, hostHeader: pubHost });
    assert(startPage.status === 200 && /^__Host-tapestry_mcp_pair_csrf_/.test(startPage.setCookie) && /;\s*Secure\b/i.test(startPage.setCookie),
      `https start page must set __Host- Secure CSRF cookie; got ${startPage.setCookie}`);
    for (const [label, badOrigin] of badOrigins) {
      const r = await submitWebPairStart(pubOrigin, startPage, OWNER, { rawPort: port, hostHeader: pubHost, origin: badOrigin });
      assert(r.status === 403, `POST /oauth/pair/start with ${label} must fail 403; got ${show(r)}`);
    }
    const okStart = await submitWebPairStart(pubOrigin, startPage, OWNER, { rawPort: port, hostHeader: pubHost, origin: pubOrigin });
    assert(okStart.status === 200 && okStart.json && okStart.json.url, `POST /oauth/pair/start with exact https Origin must succeed 200; got ${show(okStart)}`);

    // Seed a paired browser and a grant on the https server so we can test revoke-browser and revoke-grant.
    const pubPair = await pairBrowser(srv, { hostHeader: pubHost, rawPort: port, label: 'HTTPS Browser' });
    const reg = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/register', {
      method: 'POST',
      headers: { Host: pubHost, 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'HTTPS Bot', redirect_uris: [pubCb] }),
    });
    assert(reg.status === 201, `register failed: ${reg.status}`);
    const cid = JSON.parse(reg.body).client_id;
    const verifier = 'https_origin_test_pkce_verifier_0123456789_abcdef';
    const au = authorizeUrl(pubOrigin, { clientId: cid, redirectUri: pubCb, verifier });
    const cGet = await rawHttpRequest(`http://127.0.0.1:${port}`, `${au.pathname}${au.search}`, {
      method: 'GET', headers: { Host: pubHost, Cookie: pubPair.cookie },
    });
    assert(cGet.status === 200, `https consent GET failed: ${cGet.status}`);
    const cSc = (Array.isArray(cGet.headers['set-cookie']) ? cGet.headers['set-cookie'][0] : cGet.headers['set-cookie']).split(';')[0];
    const cPg = parseConsentPage(cGet.body);
    const cBody = JSON.stringify(cPg.data.body);
    const cPost = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/authorize', {
      method: 'POST',
      headers: {
        Host: pubHost, Origin: pubOrigin, 'Content-Type': 'application/json',
        Cookie: mergeCookies(pubPair.cookie, cSc),
        Authorization: nostrAuth(signApproval(OWNER, { url: cPg.data.url, body: cBody, content: cPg.data.content })),
      },
      body: cBody,
    });
    assert(cPost.status === 200, `https consent POST failed: ${cPost.status}`);
    const code = new URL(JSON.parse(cPost.body).redirect_to).searchParams.get('code');
    const tok = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/token', {
      method: 'POST',
      headers: { Host: pubHost, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', code, client_id: cid, redirect_uri: pubCb, code_verifier: verifier, resource: `${pubOrigin}/mcp`,
      }).toString(),
    });
    assert(tok.status === 200, `https token exchange failed: ${tok.status}`);

    // 2. POST /oauth/owner/view on public https://
    const ownPage = await openOwnerPage(pubOrigin, { rawPort: port, hostHeader: pubHost });
    assert(ownPage.status === 200 && /^__Host-tapestry_mcp_owner_csrf_/.test(ownPage.setCookie) && /;\s*Secure\b/i.test(ownPage.setCookie) && /;\s*Path=\/(;|$)/.test(ownPage.setCookie),
      `https owner page must set __Host- Secure Path=/ CSRF cookie; got ${ownPage.setCookie}`);
    for (const [label, badOrigin] of badOrigins) {
      const r = await submitOwnerView(pubOrigin, ownPage, OWNER, { rawPort: port, hostHeader: pubHost, origin: badOrigin });
      assert(r.status === 403, `POST /oauth/owner/view with ${label} must fail 403; got ${show(r)}`);
    }
    const okView = await submitOwnerView(pubOrigin, ownPage, OWNER, { rawPort: port, hostHeader: pubHost, origin: pubOrigin });
    assert(okView.status === 200 && /^__Host-tapestry_mcp_owner_csrf_/.test(okView.setCookie) && /;\s*Secure\b/i.test(okView.setCookie),
      `POST /oauth/owner/view with exact https Origin must succeed 200 with __Host- action CSRF cookie; got ${show(okView)}`);

    // 3. POST /oauth/owner/revoke-grant on public https://
    const appRow = okView.json.approvals.find((a) => a.client_id === cid);
    assert(appRow && appRow.end_action, 'expected active approval on https server');
    for (const [label, badOrigin] of badOrigins) {
      const r = await submitOwnerAction(pubOrigin, appRow.end_action, okView.cookie, OWNER, { rawPort: port, hostHeader: pubHost, origin: badOrigin });
      assert(r.status === 403, `POST /oauth/owner/revoke-grant with ${label} must fail 403; got ${show(r)}`);
    }
    const okEndGrant = await submitOwnerAction(pubOrigin, appRow.end_action, okView.cookie, OWNER, { rawPort: port, hostHeader: pubHost, origin: pubOrigin });
    assert(okEndGrant.status === 200 && okEndGrant.json && okEndGrant.json.ended === true,
      `POST /oauth/owner/revoke-grant with exact https Origin must succeed 200; got ${show(okEndGrant)}`);

    // 4. POST /oauth/owner/revoke-browser on public https://
    const bRow = okView.json.browsers.find((b) => b.id === pubPair.browserId);
    assert(bRow && bRow.remove_action, 'expected active browser on https server');
    for (const [label, badOrigin] of badOrigins) {
      const r = await submitOwnerAction(pubOrigin, bRow.remove_action, okView.cookie, OWNER, { rawPort: port, hostHeader: pubHost, origin: badOrigin });
      assert(r.status === 403, `POST /oauth/owner/revoke-browser with ${label} must fail 403; got ${show(r)}`);
    }
    const okRemBrowser = await submitOwnerAction(pubOrigin, bRow.remove_action, okView.cookie, OWNER, { rawPort: port, hostHeader: pubHost, origin: pubOrigin });
    assert(okRemBrowser.status === 200 && okRemBrowser.json && okRemBrowser.json.removed === true,
      `POST /oauth/owner/revoke-browser with exact https Origin must succeed 200; got ${show(okRemBrowser)}`);
  } finally {
    await srv.close();
  }
});

test('WP8: pairing error messages name no terminal when TAPESTRY_MCP_WEB_PAIRING=on (and point to web routes), while staying unchanged when off', async () => {
  const TERMINAL_RE = /tapestry-mcp|\bterminal\b|server host|machine running/i;
  const visibleText = (html) => String(html || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  // 1. Web pairing ON (cap=1, TTL=1s for expiry + full-list tests)
  const webOn = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_MAX_PAIRED_BROWSERS: '1',
    TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '1',
  }));
  // 2. Web pairing OFF (cap=1, TTL=1s)
  const webOff = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_MAX_PAIRED_BROWSERS: '1',
    TAPESTRY_MCP_PAIR_LINK_TTL_SEC: '1',
  }));
  try {
    // Web pairing ON: missing, invalid, expired, used, second-use on POST, full list of browsers, plus next-step messages & clickable links
    const missOn = await openPairPage(`${webOn.origin}/oauth/pair`);
    assert(missOn.status === 400 && !TERMINAL_RE.test(visibleText(missOn.html)) && missOn.html.includes('<a href="/oauth/pair/start">'),
      `webOn missing link must name no terminal and include clickable link to /oauth/pair/start; got: ${missOn.html}`);

    const invOn = await openPairPage(`${webOn.origin}/oauth/pair?token=invalid_token_xyz`);
    assert(invOn.status === 400 && !TERMINAL_RE.test(visibleText(invOn.html)) && invOn.html.includes('<a href="/oauth/pair/start">'),
      `webOn invalid link must name no terminal and include clickable link to /oauth/pair/start; got: ${invOn.html}`);

    const expStart = await openWebPairStart(webOn.origin);
    const expIss = await submitWebPairStart(webOn.origin, expStart, OWNER);
    await sleep(1150);
    const expOn = await openPairPage(expIss.json.url);
    assert(expOn.status === 400 && !TERMINAL_RE.test(visibleText(expOn.html)) && expOn.html.includes('<a href="/oauth/pair/start">'),
      `webOn expired link must name no terminal and include clickable link to /oauth/pair/start; got: ${expOn.html}`);

    // Unpaired page links to /oauth/owner when owner page is ON, and omits it when OFF.
    const regOn = await registerClient(webOn.origin, { client_name: 'Owner Link Check On' });
    const unpOn = await openConsent(authorizeUrl(webOn.origin, { clientId: regOn.data.client_id }));
    assert(unpOn.status === 403 && unpOn.html.includes('<a href="/oauth/owner">'),
      `unpaired page with ownerPage=on must link to /oauth/owner; got: ${unpOn.html}`);
    const regOff = await registerClient(webOff.origin, { client_name: 'Owner Link Check Off' });
    const unpOff = await openConsent(authorizeUrl(webOff.origin, { clientId: regOff.data.client_id }));
    assert(unpOff.status === 403 && !unpOff.html.includes('/oauth/owner'),
      `unpaired page with ownerPage=off must not mention /oauth/owner; got: ${unpOff.html}`);

    // Longer TTL server for used, second-use on POST, wrong-code, unknown start/pair/owner, bad kind, and full-list tests.
    const webOnLong = await startMcpHttp(baseEnv({
      TAPESTRY_MCP_WEB_PAIRING: 'on',
      TAPESTRY_MCP_OWNER_PAGE: 'on',
      TAPESTRY_MCP_MAX_PAIRED_BROWSERS: '1',
    }));
    try {
      const s1 = await openWebPairStart(webOnLong.origin);
      const iss1 = await submitWebPairStart(webOnLong.origin, s1, OWNER);
      // Replaying start request -> next step says reload this page
      const s1Replay = await submitWebPairStart(webOnLong.origin, s1, OWNER);
      assert(s1Replay.status === 400 && /reload this page/i.test(s1Replay.json.error_description || ''),
        `webOn unknown/used start must tell user to reload; got: ${show(s1Replay)}`);

      // Open two tabs on the same link BEFORE redeeming in tab 1 -> tab 2 triggers completePairing second-use!
      const tab1 = await openPairPage(iss1.json.url);
      assert(tab1.data && tab1.data.ownerPageUrl === '/oauth/owner' && tab1.html.includes('Manage paired browsers and access'),
        `pair page paired message must carry /oauth/owner link when ownerPage=on; got ${show(tab1.data)}`);
      // Execute the pair page inline script in fake DOM: verify rendered paired link AND clickable script error links!
      const pairedDomOn = await runPairingScriptInFakeDom(tab1.html, {
        kind: 'pair',
        fetchResponse: { ok: true, status: 200, body: { paired: true, browser_id: 'browser_paired1' } },
      });
      assert(pairedDomOn.links.some((l) => l.href === '/oauth/owner' && /manage paired browsers/i.test(l.text)),
        `pair page script must add clickable /oauth/owner link on success when ownerPage=on; got ${show(pairedDomOn)}`);
      const pairErrLinks = await runPairingScriptInFakeDom(tab1.html, {
        kind: 'pair',
        fetchResponse: { ok: false, status: 400, body: { error_description: 'Open /oauth/pair/start or /oauth/owner to continue.' } },
      });
      assert(pairErrLinks.links.some((l) => l.href === '/oauth/pair/start') && pairErrLinks.links.some((l) => l.href === '/oauth/owner'),
        `pair page script must render clickable links for /oauth/pair/start and /oauth/owner; got ${show(pairErrLinks)}`);
      const startErrLinks = await runPairingScriptInFakeDom(s1.html, {
        kind: 'start',
        fetchResponse: { ok: false, status: 400, body: { error_description: 'Open /oauth/pair/start or /oauth/owner to continue.' } },
      });
      assert(startErrLinks.links.some((l) => l.href === '/oauth/pair/start') && startErrLinks.links.some((l) => l.href === '/oauth/owner'),
        `start page script must render clickable links for /oauth/pair/start and /oauth/owner; got ${show(startErrLinks)}`);
      const tab2 = await openPairPage(iss1.json.url);

      // Bad event kind -> plain sentence without 27235 and with next step
      const badKind = await submitPair(webOnLong.origin, tab1, OWNER, { code: iss1.json.code, event: { kind: 1 } });
      assert(badKind.status === 400 && !/27235/.test(badKind.json.error_description || '') && /try again|extension/i.test(badKind.json.error_description || ''),
        `bad pairing kind must use a plain sentence without 27235 and a next step; got: ${show(badKind)}`);

      // Remaining next-step messages & plain words when webPairing=on:
      // On /oauth/pair (the pairing link page, which strips the token from its URL), next steps MUST say to open the original pairing link again (never "Reload this page").
      const tabWindow = await openPairPage(iss1.json.url);
      const stalePair = await submitPair(webOnLong.origin, tabWindow, OWNER, { code: iss1.json.code, event: { created_at: Math.floor(Date.now() / 1000) - 120 } });
      assert(stalePair.status === 400 && !/pairing event/i.test(stalePair.json.error_description || '')
        && /open your original pairing link again/i.test(stalePair.json.error_description || '')
        && !/reload this page/i.test(stalePair.json.error_description || ''),
      `webOn stale pairing link time window must say to open the original pairing link again (not reload); got: ${show(stalePair)}`);

      const tabAddr = await openPairPage(iss1.json.url);
      const badAddr = await submitPair(webOnLong.origin, tabAddr, OWNER, { code: iss1.json.code, event: { u: `${webOnLong.origin}/oauth/other` } });
      assert(badAddr.status === 400 && !/pairing event|\bURL\b/i.test(badAddr.json.error_description || '')
        && /open your original pairing link/i.test(badAddr.json.error_description || '')
        && !/reload this page/i.test(badAddr.json.error_description || ''),
      `webOn pairing link wrong address must point to original pairing link; got: ${show(badAddr)}`);

      const tabMeth = await openPairPage(iss1.json.url);
      const badMeth = await submitPair(webOnLong.origin, tabMeth, OWNER, { code: iss1.json.code, event: { method: 'GET' } });
      assert(badMeth.status === 400 && !/pairing event|HTTP method/i.test(badMeth.json.error_description || '')
        && /open your original pairing link again/i.test(badMeth.json.error_description || '')
        && !/reload this page/i.test(badMeth.json.error_description || ''),
      `webOn pairing link wrong method must point to original pairing link; got: ${show(badMeth)}`);

      const tabStranger = await openPairPage(iss1.json.url);
      const strangerPair = await submitPair(webOnLong.origin, tabStranger, STRANGER, { code: iss1.json.code });
      assert(strangerPair.status === 403 && /switch to the owner account/i.test(strangerPair.json.error_description || '')
        && /open your original pairing link again/i.test(strangerPair.json.error_description || ''),
      `webOn pairing link wrong account must say how to begin again (open original pairing link); got: ${show(strangerPair)}`);

      // On /oauth/pair/start (start page), reloading DOES work and messages say reload this page.
      const startStalePg = await openWebPairStart(webOnLong.origin);
      const startStaleRes = await submitWebPairStart(webOnLong.origin, startStalePg, OWNER, { event: { created_at: Math.floor(Date.now() / 1000) - 120 } });
      assert(startStaleRes.status === 400 && /reload this page/i.test(startStaleRes.json.error_description || ''),
        `webOn start page stale time window must say reload this page; got: ${show(startStaleRes)}`);
      const startStrangerPg = await openWebPairStart(webOnLong.origin);
      const startStrangerRes = await submitWebPairStart(webOnLong.origin, startStrangerPg, STRANGER);
      assert(startStrangerRes.status === 403 && /switch to the owner account/i.test(startStrangerRes.json.error_description || '')
        && /reload this page/i.test(startStrangerRes.json.error_description || ''),
      `webOn start page wrong account must tell owner to switch account and reload this page; got: ${show(startStrangerRes)}`);

      assert(/install or unlock|try again/i.test(tab1.html) && /install or unlock|try again/i.test(s1.html),
        'webOn pair and start scripts must include a next step when no browser approval extension is found');

      // Owner page messages also give next steps (time window, wrong account, wrong origin, missing extension)
      const opMsgPg = await openOwnerPage(webOnLong.origin);
      assert(/install or unlock|try again/i.test(opMsgPg.html), 'owner page script must include a next step when no browser approval extension is found');
      const opStale = await submitOwnerView(webOnLong.origin, opMsgPg, OWNER, { event: { created_at: Math.floor(Date.now() / 1000) - 120 } });
      assert(opStale.status === 400 && /reload|confirm within/i.test(opStale.json.error_description || ''),
        `owner stale time window must include next step; got: ${show(opStale)}`);
      const opWrongAcc = await submitOwnerView(webOnLong.origin, opMsgPg, STRANGER);
      assert(opWrongAcc.status === 403 && /switch|try again/i.test(opWrongAcc.json.error_description || ''),
        `owner wrong account must include next step; got: ${show(opWrongAcc)}`);
      const opWrongOrig = await submitOwnerView(webOnLong.origin, opMsgPg, OWNER, { origin: 'http://127.0.0.1:1' });
      assert(opWrongOrig.status === 403 && /\/oauth\/owner|try again/i.test(opWrongOrig.json.error_description || ''),
        `owner wrong origin must include next step; got: ${show(opWrongOrig)}`);

      // Wrong pairing code -> next step tells user to check the code or open /oauth/pair/start
      const tab1b = await openPairPage(iss1.json.url);
      const badCode = await submitPair(webOnLong.origin, tab1b, OWNER, { code: iss1.json.code === 'AAAA-AAAA' ? 'BBBB-BBBB' : 'AAAA-AAAA' });
      assert(badCode.status === 400 && /try again/i.test(badCode.json.error_description || '') && badCode.json.error_description.includes('/oauth/pair/start'),
        `webOn wrong code must include next step and /oauth/pair/start; got: ${show(badCode)}`);

      // Unknown/expired POST /oauth/pair -> next step points to /oauth/pair/start
      const unkPair = await submitPair(webOnLong.origin, tab1, OWNER, { code: iss1.json.code });
      assert(unkPair.status === 400 && unkPair.json.error_description.includes('/oauth/pair/start'),
        `webOn unknown/expired pair POST must point to /oauth/pair/start; got: ${show(unkPair)}`);

      const p1 = await submitPair(webOnLong.origin, tab1b, OWNER, { code: iss1.json.code });
      assert(p1.status === 200, `tab1 pair failed: ${show(p1)}`);
      const usedOn = await openPairPage(iss1.json.url);
      assert(usedOn.status === 400 && !TERMINAL_RE.test(visibleText(usedOn.html))
        && usedOn.html.includes('<a href="/oauth/pair/start">') && usedOn.html.includes('<a href="/oauth/owner">'),
        `webOn used link must include clickable links to /oauth/pair/start and /oauth/owner; got: ${usedOn.html}`);
      const secondUseOn = await submitPair(webOnLong.origin, tab2, OWNER, { code: iss1.json.code });
      assert(secondUseOn.status === 400 && !TERMINAL_RE.test(secondUseOn.json.error_description) && secondUseOn.json.error_description.includes('/oauth/pair/start'),
        `webOn second use of link must name no terminal and point to /oauth/pair/start; got: ${show(secondUseOn)}`);

      // Owner page unknown/expired removal -> tells owner to reload this page
      const opPg = await openOwnerPage(webOnLong.origin);
      const opView = await submitOwnerView(webOnLong.origin, opPg, OWNER);
      assert(opView.status === 200, 'owner view on webOnLong');
      const opViewReplay = await submitOwnerView(webOnLong.origin, opPg, OWNER);
      assert(opViewReplay.status === 400 && /reload this page/i.test(opViewReplay.json.error_description || ''),
        `owner view replay must tell owner to reload; got: ${show(opViewReplay)}`);
      const opUnkRem = await submitOwnerAction(webOnLong.origin, {
        ...opView.json.browsers[0].remove_action,
        request_id: 'owna_0000000000000000',
      }, opView.cookie, OWNER);
      assert(opUnkRem.status === 400 && /reload this page/i.test(opUnkRem.json.error_description || ''),
        `owner unknown removal must tell owner to reload; got: ${show(opUnkRem)}`);

      // Full list of paired browsers (max=1, 1 already paired above) -> 503 naming no terminal and pointing to /oauth/owner!
      const s2 = await openWebPairStart(webOnLong.origin);
      const iss2 = await submitWebPairStart(webOnLong.origin, s2, OWNER);
      const fullPg = await openPairPage(iss2.json.url);
      const fullRes = await submitPair(webOnLong.origin, fullPg, OWNER, { code: iss2.json.code });
      assert(fullRes.status === 503 && !TERMINAL_RE.test(fullRes.json.error_description) && fullRes.json.error_description.includes('/oauth/owner'),
        `webOn full browsers list must fail 503 with no terminal and point to /oauth/owner; got: ${show(fullRes)}`);
    } finally {
      await webOnLong.close();
    }

    // Web pairing OFF: messages stay unchanged (keep tapestry-mcp pair, no /oauth/owner in pair page).
    const missOff = await openPairPage(`${webOff.origin}/oauth/pair`);
    assert(missOff.status === 400 && visibleText(missOff.html).includes('tapestry-mcp pair'),
      `webOff missing link must stay unchanged; got: ${visibleText(missOff.html)}`);
    const invOff = await openPairPage(`${webOff.origin}/oauth/pair?token=invalid_token_xyz`);
    assert(invOff.status === 400 && visibleText(invOff.html).includes('tapestry-mcp pair'),
      `webOff invalid link must stay unchanged; got: ${visibleText(invOff.html)}`);
    const offCliEnv = { ...(webOff.home ? { TAPESTRY_HOME: webOff.home } : {}), ...(webOff.storePath ? { TAPESTRY_MCP_OAUTH_STORE: webOff.storePath } : {}) };
    const cliExp = await runPair(['--json', '--ttl', '1'], offCliEnv);
    assert(cliExp.code === 0, `webOff runPair exp failed: ${show(cliExp)}`);
    const expInfoOff = JSON.parse(cliExp.out);
    await sleep(1150);
    const expOff = await openPairPage(expInfoOff.url);
    assert(expOff.status === 400 && visibleText(expOff.html).includes('tapestry-mcp pair'),
      `webOff expired link must stay unchanged; got: ${visibleText(expOff.html)}`);
    const cliOk = await runPair(['--json', '--ttl', '300'], offCliEnv);
    assert(cliOk.code === 0, `webOff runPair ok failed: ${show(cliOk)}`);
    const okInfoOff = JSON.parse(cliOk.out);
    const offTab1 = await openPairPage(okInfoOff.url);
    assert(!offTab1.html.includes('/oauth/owner') && (!offTab1.data || !offTab1.data.ownerPageUrl),
      'pair page must not mention /oauth/owner when ownerPage=off');
    const pairedDomOff = await runPairingScriptInFakeDom(offTab1.html, {
      kind: 'pair',
      fetchResponse: { ok: true, status: 200, body: { paired: true, browser_id: 'browser_off1' } },
    });
    assert(!pairedDomOff.links.some((l) => l.href === '/oauth/owner') && !pairedDomOff.statusText.includes('/oauth/owner'),
      `pair page script must not add /oauth/owner link when ownerPage=off; got ${show(pairedDomOff)}`);

    // Terminal mode (webPairing=off) with ownerPage=on: unpaired page MUST still link to /oauth/owner!
    const termOwnerOn = await startMcpHttp(baseEnv({ TAPESTRY_MCP_OWNER_PAGE: 'on' }));
    try {
      const regTerm = await registerClient(termOwnerOn.origin, { client_name: 'Term Owner Link' });
      const unpTerm = await openConsent(authorizeUrl(termOwnerOn.origin, { clientId: regTerm.data.client_id }));
      assert(unpTerm.status === 403 && unpTerm.html.includes('<a href="/oauth/owner">') && unpTerm.html.includes('tapestry-mcp pair'),
        `terminal-mode unpaired page with ownerPage=on must link to /oauth/owner; got: ${unpTerm.html}`);
    } finally {
      await termOwnerOn.close();
    }
    const offWrongCode = await submitPair(webOff.origin, offTab1, OWNER, { code: okInfoOff.code === 'AAAA-AAAA' ? 'BBBB-BBBB' : 'AAAA-AAAA' });
    assert(offWrongCode.status === 400 && offWrongCode.json.error_description === 'The pairing code is missing or incorrect.',
      `webOff wrong code message must stay unchanged; got: ${show(offWrongCode)}`);
    const offTab2 = await openPairPage(okInfoOff.url);
    assert((await submitPair(webOff.origin, offTab1, OWNER, { code: okInfoOff.code })).status === 200, 'webOff tab1 pair');
    const usedOff = await openPairPage(okInfoOff.url);
    assert(usedOff.status === 400 && visibleText(usedOff.html).includes('tapestry-mcp pair list'),
      `webOff used link must stay unchanged; got: ${visibleText(usedOff.html)}`);
    const secondOff = await submitPair(webOff.origin, offTab2, OWNER, { code: okInfoOff.code });
    assert(secondOff.status === 400 && secondOff.json.error_description.includes('tapestry-mcp pair'),
      `webOff second use must stay unchanged; got: ${show(secondOff)}`);
    const cliFull = await runPair(['--json', '--ttl', '300'], offCliEnv);
    assert(cliFull.code === 0, `webOff runPair full failed: ${show(cliFull)}`);
    const fullInfoOff = JSON.parse(cliFull.out);
    const fullOffRes = await submitPair(webOff.origin, await openPairPage(fullInfoOff.url), OWNER, { code: fullInfoOff.code });
    assert(fullOffRes.status === 503 && fullOffRes.json.error_description.includes('tapestry-mcp pair revoke'),
      `webOff full browsers must stay unchanged; got: ${show(fullOffRes)}`);
  } finally {
    await webOn.close();
    await webOff.close();
  }
});

test('OP3: owner page enforces every owner-auth check, cookie check, route separation, and stateless view-token guard with exact refusal reasons', async () => {
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_RATE_LIMITS: 'owner=200,pair=50,register=50,authorize=50,consent=50,token=50',
  }));
  try {
    const browserA = await pairBrowser(mcp, { label: 'Check Browser' });
    const regA = await registerClient(mcp.origin, { client_name: 'Check Assistant' });
    const grantA = await directAuthorizeAndExchange(mcp.origin, { clientId: regA.data.client_id, pairCookie: browserA.cookie });

    // Helper: run all 8 owner-auth.js checks + CSRF cookie checks on view, revoke-browser, AND revoke-grant!
    const assertRefusal = (res, expectedStatus, expectedReason, label) => {
      assert(res.status === expectedStatus && res.json && res.json.error_description === expectedReason,
        `${label}: expected ${expectedStatus} ${show(expectedReason)}; got ${res.status} ${show(res.json)}`);
    };

    const runEightAuthChecks = async (kindLabel, exec) => {
      // 1. Forged Schnorr signature (flipped hex digit) & stranger sig with forged OWNER pubkey
      assertRefusal(
        await exec((url, rawBody, content) => {
          const ev = signApproval(OWNER, { url, body: rawBody, content });
          const flipped = (ev.sig[0] === '0' ? '1' : '0') + ev.sig.slice(1);
          return { rawEvent: { ...ev, sig: flipped } };
        }),
        400, 'The confirmation from your browser extension could not be verified. Reload this page and try again.', `${kindLabel} flipped signature`,
      );
      assertRefusal(
        await exec((url, rawBody, content) => {
          const ev = signApproval(STRANGER, { url, body: rawBody, content });
          return { rawEvent: { ...ev, pubkey: OWNER.pubkey } };
        }),
        400, 'The confirmation from your browser extension could not be verified. Reload this page and try again.', `${kindLabel} stranger sig with owner pubkey`,
      );
      // 2. Wrong web address (`u` tag)
      assertRefusal(
        await exec(() => ({ event: { u: `${mcp.origin}/oauth/other` } })),
        400, 'The confirmation is for another web address. Reload this page and try again.', `${kindLabel} wrong u tag`,
      );
      // 3. Wrong method (`method` tag)
      assertRefusal(
        await exec(() => ({ event: { method: 'GET' } })),
        400, 'The confirmation is for another request method. Reload this page and try again.', `${kindLabel} method=GET`,
      );
      // 4. Wrong body hash (`payload` tag)
      assertRefusal(
        await exec(() => ({ signedBody: '{"tampered":true}' })),
        400, 'The confirmation does not match the submitted request. Reload this page and try again.', `${kindLabel} wrong body hash`,
      );
      // 5. Wrong words shown on page (`content`)
      assertRefusal(
        await exec((_u, _b, content) => ({ content: `${content} altered` })),
        400, 'The confirmation does not carry the words shown on the page. Reload this page and try again.', `${kindLabel} wrong content`,
      );
      // 6. Outside 60-second time window (`created_at` -120s and +120s)
      assertRefusal(
        await exec(() => ({ event: { created_at: Math.floor(Date.now() / 1000) - 120 } })),
        400, 'The confirmation is outside the allowed time window. Reload this page and confirm within one minute.', `${kindLabel} expired timestamp`,
      );
      assertRefusal(
        await exec(() => ({ event: { created_at: Math.floor(Date.now() / 1000) + 120 } })),
        400, 'The confirmation is outside the allowed time window. Reload this page and confirm within one minute.', `${kindLabel} future timestamp`,
      );
      // 7. Tampered challenge in body (validly signed over the tampered body so payload & signature pass!)
      assertRefusal(
        await exec(() => ({ bodyMerge: { challenge: 'f'.repeat(64) } })),
        400, 'The submitted request does not match this confirmation challenge. Reload this page and try again.', `${kindLabel} wrong challenge`,
      );
      // 8. Wrong event kind (`kind: 22242` and `kind: 1`)
      assertRefusal(
        await exec(() => ({ event: { kind: 22242 } })),
        400, 'The confirmation format from your browser extension is not supported. Update or switch your browser extension, reload this page, and try again.', `${kindLabel} kind 22242`,
      );
      assertRefusal(
        await exec(() => ({ event: { kind: 1 } })),
        400, 'The confirmation format from your browser extension is not supported. Update or switch your browser extension, reload this page, and try again.', `${kindLabel} kind 1`,
      );
    };

    // A. All 8 owner-auth checks on POST /oauth/owner/view
    await runEightAuthChecks('view', async (makeOpts) => {
      const pg = await openOwnerPage(mcp.origin);
      const rawBody = JSON.stringify(pg.data.body);
      return submitOwnerView(mcp.origin, pg, OWNER, makeOpts(pg.data.url, rawBody, pg.data.content));
    });

    // B. All 8 owner-auth checks on POST /oauth/owner/revoke-browser (fresh view per check since action is single-use)
    const freshView = async () => {
      const pg = await openOwnerPage(mcp.origin);
      const v = await submitOwnerView(mcp.origin, pg, OWNER);
      assert(v.status === 200, `freshView failed: ${show(v)}`);
      return v;
    };
    await runEightAuthChecks('revoke-browser', async (makeOpts) => {
      const v = await freshView();
      const act = v.json.browsers.find((b) => b.id === browserA.browserId).remove_action;
      const rawBody = JSON.stringify({ request_id: act.request_id, challenge: act.challenge, csrf: act.csrf, target_id: act.target_id });
      return submitOwnerAction(mcp.origin, act, v.cookie, OWNER, makeOpts(act.url, rawBody, act.content));
    });

    // C. All 8 owner-auth checks on POST /oauth/owner/revoke-grant
    await runEightAuthChecks('revoke-grant', async (makeOpts) => {
      const v = await freshView();
      const act = v.json.approvals.find((a) => a.client_id === regA.data.client_id).end_action;
      const rawBody = JSON.stringify({ request_id: act.request_id, challenge: act.challenge, csrf: act.csrf, target_id: act.target_id });
      return submitOwnerAction(mcp.origin, act, v.cookie, OWNER, makeOpts(act.url, rawBody, act.content));
    });

    // 9. Cookie check on viewing (missing cookie, wrong cookie, tampered body.csrf) + HttpOnly attribute on both owner cookies
    const pgCookie = await openOwnerPage(mcp.origin);
    assert(/;\s*HttpOnly\b/i.test(pgCookie.setCookie || ''), `GET /oauth/owner CSRF cookie must set HttpOnly; got ${show(pgCookie.setCookie)}`);
    const ownerOriginErr = 'This request must be submitted from this server\'s own management page. Open /oauth/owner and try again.';
    assertRefusal(
      await submitOwnerView(mcp.origin, pgCookie, OWNER, { cookie: null }),
      403, ownerOriginErr, 'view missing CSRF cookie',
    );
    const pgOther = await openOwnerPage(mcp.origin);
    assertRefusal(
      await submitOwnerView(mcp.origin, pgCookie, OWNER, { cookie: pgOther.cookie }),
      403, ownerOriginErr, 'view wrong CSRF cookie',
    );
    assertRefusal(
      await submitOwnerView(mcp.origin, pgCookie, OWNER, { bodyMerge: { csrf: '0'.repeat(48) } }),
      403, ownerOriginErr, 'view wrong body.csrf',
    );

    // 10. Cookie check on removing (both revoke-browser and revoke-grant: missing cookie, wrong cookie) + HttpOnly on action cookie
    const vCookie = await freshView();
    assert(/;\s*HttpOnly\b/i.test(vCookie.headers.get('set-cookie') || ''), `POST /oauth/owner/view action cookie must set HttpOnly; got ${show(vCookie.headers.get('set-cookie'))}`);
    const bAct = vCookie.json.browsers.find((b) => b.id === browserA.browserId).remove_action;
    const gAct = vCookie.json.approvals.find((a) => a.client_id === regA.data.client_id).end_action;
    assertRefusal(
      await submitOwnerAction(mcp.origin, bAct, vCookie.cookie, OWNER, { cookie: null }),
      403, ownerOriginErr, 'revoke-browser missing CSRF cookie',
    );
    assertRefusal(
      await submitOwnerAction(mcp.origin, bAct, vCookie.cookie, OWNER, { cookie: pgOther.cookie }),
      403, ownerOriginErr, 'revoke-browser wrong CSRF cookie',
    );
    assertRefusal(
      await submitOwnerAction(mcp.origin, gAct, vCookie.cookie, OWNER, { cookie: null }),
      403, ownerOriginErr, 'revoke-grant missing CSRF cookie',
    );
    assertRefusal(
      await submitOwnerAction(mcp.origin, gAct, vCookie.cookie, OWNER, { cookie: pgOther.cookie }),
      403, ownerOriginErr, 'revoke-grant wrong CSRF cookie',
    );

    // 11. Browser removal and access removal kept apart (cross-route action submission)
    assertRefusal(
      await submitOwnerAction(mcp.origin, bAct, vCookie.cookie, OWNER, { postUrl: `${mcp.origin}/oauth/owner/revoke-grant` }),
      400, 'This removal request is unknown, expired, or has already been used. Reload this page to refresh your lists and try again.',
      'revoke-browser action sent to revoke-grant',
    );
    assertRefusal(
      await submitOwnerAction(mcp.origin, gAct, vCookie.cookie, OWNER, { postUrl: `${mcp.origin}/oauth/owner/revoke-browser` }),
      400, 'This removal request is unknown, expired, or has already been used. Reload this page to refresh your lists and try again.',
      'revoke-grant action sent to revoke-browser',
    );

    // 12. Stateless view_token HMAC integrity check (tampered token refused 400) and expiry of page tokens and removal actions
    const pgTok = await openOwnerPage(mcp.origin);
    assert(pgTok.data && typeof pgTok.data.body.view_token === 'string' && pgTok.data.body.view_token.includes('.'),
      `GET /oauth/owner must issue a signed stateless view_token; got ${show(pgTok.data)}`);
    const tamperedTok = pgTok.data.body.view_token.slice(0, -1) + (pgTok.data.body.view_token.endsWith('a') ? 'b' : 'a');
    assertRefusal(
      await submitOwnerView(mcp.origin, pgTok, OWNER, { bodyMerge: { view_token: tamperedTok } }),
      400, 'This request is unknown, expired, or has already been used. Reload this page to try again.',
      'tampered view_token',
    );

    const { createOwnerPageService } = await import('../clients/mcp/src/oauth/owner-page.js');
    const expSvc = createOwnerPageService({
      ownerView: {
        async listPairedBrowsers() { return [{ id: 'browser_exp', state: 'active', label: 'Exp', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokePairedBrowser() { return { ok: true }; },
        async listGrants() { return [{ id: 'grant_exp', state: 'active', client_id: 'c', client_name: 'ExpBot', writes: 'off', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokeGrant() { return { ok: true }; },
        async listWrites() { return { entries: [], malformed: [] }; },
      },
      ownerAuth: {
        browserConfirmScript: () => 'async function confirmOwnerAction() { return { res: { ok: true }, out: {} }; }',
        async verifyOwnerAction() { return { ok: true, pubkey: OWNER.pubkey }; },
      },
      issuer: 'https://exp.example.test',
      challengeTtlMs: 40,
    });
    const expPg1 = expSvc.openOwnerPage();
    await sleep(70);
    const expBody1 = { request_id: expPg1.entry.requestId, csrf: expPg1.entry.csrf, challenge: expPg1.entry.challenge, view_token: expPg1.entry.viewToken };
    const expViewRes = await expSvc.completeOwnerView({ headers: new Headers({ origin: 'https://exp.example.test', cookie: expPg1.setCsrfCookie.split(';')[0] }) }, JSON.stringify(expBody1), expBody1);
    assert(expViewRes.ok === false && expViewRes.status === 400, `expired view token must be refused 400; got ${show(expViewRes)}`);

    const expPg2 = expSvc.openOwnerPage();
    const expBody2 = { request_id: expPg2.entry.requestId, csrf: expPg2.entry.csrf, challenge: expPg2.entry.challenge, view_token: expPg2.entry.viewToken };
    const liveViewForExp = await expSvc.completeOwnerView({ headers: new Headers({ origin: 'https://exp.example.test', cookie: expPg2.setCsrfCookie.split(';')[0] }) }, JSON.stringify(expBody2), expBody2);
    assert(liveViewForExp.ok, `fresh view before action expiry failed: ${show(liveViewForExp)}`);
    await sleep(70);
    const expActCookie = liveViewForExp.setCsrfCookie.split(';')[0];
    const expRemB = await expSvc.completeRemoveBrowser(
      { headers: new Headers({ origin: 'https://exp.example.test', cookie: expActCookie }) },
      JSON.stringify(liveViewForExp.data.browsers[0].remove_action),
      liveViewForExp.data.browsers[0].remove_action,
    );
    assert(expRemB.ok === false && expRemB.status === 400, `expired browser removal must be refused 400; got ${show(expRemB)}`);
    const expRemG = await expSvc.completeEndApproval(
      { headers: new Headers({ origin: 'https://exp.example.test', cookie: expActCookie }) },
      JSON.stringify(liveViewForExp.data.approvals[0].end_action),
      liveViewForExp.data.approvals[0].end_action,
    );
    assert(expRemG.ok === false && expRemG.status === 400, `expired approval removal must be refused 400; got ${show(expRemG)}`);

    // Confirm none of the rejected requests removed browserA or ended grantA.
    assert((await mcpRpc(mcp, grantA.tokens.access_token, 'tools/list', {}, 1)).status === 200,
      'none of the refused checks may end grantA or remove browserA');
  } finally {
    await mcp.close();
  }
});

test('OP4: other callers loading /oauth/owner cannot block the owner or terminal pairing links, and memory and single-use bounds hold', async () => {
  // 0. Refuses to start with owner page on, a public non-loopback URL (via env OR --public-url), and no proxy named,
  //    with nothing listening afterwards; starts cleanly when owner page is off on a public URL without a proxy.
  const reserveFreePort = () => new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
  const isPortClosed = (portNum) => new Promise((resolve) => {
    const sock = net.createConnection({ host: '127.0.0.1', port: portNum });
    sock.once('connect', () => { sock.destroy(); resolve(false); });
    sock.once('error', () => { sock.destroy(); resolve(true); });
  });
  const pubOrigin = 'https://owneravail.example.test';
  const pubHost = 'owneravail.example.test';
  const pubCb = 'https://claude.ai/api/mcp/auth_callback';
  const freePort1 = await reserveFreePort();
  const refuseEnv = await spawnMcpExpectExit(baseEnv({
    TAPESTRY_MCP_PORT: String(freePort1),
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_OWNER_PAGE: 'on',
  }), ['--http'], 5000);
  assert(refuseEnv.code === 2 && /TAPESTRY_MCP_TRUSTED_PROXY/.test(refuseEnv.stderr) && /TAPESTRY_MCP_CLIENT_IP_HEADER/.test(refuseEnv.stderr),
    `owner page on with TAPESTRY_MCP_PUBLIC_URL and no proxy must exit 2 naming both proxy settings; got ${show(refuseEnv)}`);
  assert(await isPortClosed(freePort1), `port ${freePort1} must have nothing listening after env startup refusal`);

  const freePort2 = await reserveFreePort();
  const refuseFlag = await spawnMcpExpectExit(baseEnv({
    TAPESTRY_MCP_PORT: String(freePort2),
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_OWNER_PAGE: 'on',
  }), ['--http', '--public-url', pubOrigin], 5000);
  assert(refuseFlag.code === 2 && /TAPESTRY_MCP_TRUSTED_PROXY/.test(refuseFlag.stderr) && /TAPESTRY_MCP_CLIENT_IP_HEADER/.test(refuseFlag.stderr),
    `owner page on with --public-url and no proxy must exit 2 naming both proxy settings; got ${show(refuseFlag)}`);
  assert(await isPortClosed(freePort2), `port ${freePort2} must have nothing listening after --public-url startup refusal`);

  const pubOwnerOffSrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
  }));
  try {
    assert(pubOwnerOffSrv.origin === pubOrigin, 'public URL with owner page off and no proxy must start as today');
  } finally {
    await pubOwnerOffSrv.close();
  }

  // 1. With a trusted proxy named: 10 distinct caller addresses load GET /oauth/owner 8 times each (80 loads),
  //    exhausting each caller's own rate limit. Unpaired owner from 11th IP still opens /oauth/owner, views lists,
  //    and ends an active approval; terminal pairing still works; startup prints no no-proxy owner-page warning.
  const proxySrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_PUBLIC_URL: pubOrigin,
    TAPESTRY_MCP_ALLOWED_REDIRECT_URIS: pubCb,
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_TRUSTED_PROXY: '127.0.0.1,::1',
    TAPESTRY_MCP_CLIENT_IP_HEADER: 'X-Forwarded-For',
    TAPESTRY_MCP_RATE_LIMITS: 'owner=8,pair=20',
  }));
  // 2. Without a proxy named: startup warns that unpaired callers share the owner-page view allowance;
  //    paired owner keeps isolated view/GET buckets, live removals stay isolated from junk removals, and terminal pairing works.
  const noProxySrv = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_RATE_LIMITS: 'owner=6,pair=20',
  }));
  try {
    // Startup warning check: printed when owner page is ON with no named proxy; absent when a proxy IS named.
    assert(/TAPESTRY_MCP_OWNER_PAGE=on without a named trusted proxy/i.test(noProxySrv.stderr())
      && /share the owner page view allowance/i.test(noProxySrv.stderr()),
    `no-proxy owner page startup must print shared view-allowance warning; got stderr:\n${noProxySrv.stderr()}`);
    assert(!/TAPESTRY_MCP_OWNER_PAGE=on without a named trusted proxy/i.test(proxySrv.stderr()),
      `proxy-named owner page startup must not print no-proxy warning; got stderr:\n${proxySrv.stderr()}`);
    // ── Proxy run ──
    const port = listeningPortOf(proxySrv.proc);
    const pBrowser = await pairBrowser(proxySrv, { hostHeader: pubHost, rawPort: port, label: 'Proxy Browser' });
    const pReg = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/register', {
      method: 'POST',
      headers: { Host: pubHost, 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.99' },
      body: JSON.stringify({ client_name: 'Proxy Bot', redirect_uris: [pubCb] }),
    });
    assert(pReg.status === 201, `proxy register failed: ${pReg.status}`);
    const pCid = JSON.parse(pReg.body).client_id;
    const pVer = 'proxy_owner_avail_pkce_verifier_0123456789_abcdef';
    const pAu = authorizeUrl(pubOrigin, { clientId: pCid, redirectUri: pubCb, verifier: pVer });
    const pGet = await rawHttpRequest(`http://127.0.0.1:${port}`, `${pAu.pathname}${pAu.search}`, {
      method: 'GET', headers: { Host: pubHost, Cookie: pBrowser.cookie, 'X-Forwarded-For': '203.0.113.99' },
    });
    const pSc = (Array.isArray(pGet.headers['set-cookie']) ? pGet.headers['set-cookie'][0] : pGet.headers['set-cookie']).split(';')[0];
    const pPg = parseConsentPage(pGet.body);
    const pBody = JSON.stringify(pPg.data.body);
    const pPost = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/authorize', {
      method: 'POST',
      headers: {
        Host: pubHost, Origin: pubOrigin, 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.99',
        Cookie: mergeCookies(pBrowser.cookie, pSc),
        Authorization: nostrAuth(signApproval(OWNER, { url: pPg.data.url, body: pBody, content: pPg.data.content })),
      },
      body: pBody,
    });
    const pCode = new URL(JSON.parse(pPost.body).redirect_to).searchParams.get('code');
    const pTokRes = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/token', {
      method: 'POST',
      headers: { Host: pubHost, 'Content-Type': 'application/x-www-form-urlencoded', 'X-Forwarded-For': '203.0.113.99' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', code: pCode, client_id: pCid, redirect_uri: pubCb, code_verifier: pVer, resource: `${pubOrigin}/mcp`,
      }).toString(),
    });
    assert(pTokRes.status === 200, `proxy token exchange failed: ${pTokRes.status}`);

    // 10 strangers × 8 loads = 80 GET /oauth/owner loads (zero 503!) plus 1 extra each (429 for stranger only).
    for (let s = 1; s <= 10; s += 1) {
      const ip = `198.51.100.${s}`;
      for (let j = 0; j < 8; j += 1) {
        const r = await openOwnerPage(pubOrigin, { rawPort: port, hostHeader: pubHost, headers: { 'X-Forwarded-For': ip } });
        assert(r.status === 200, `stranger ${s} load #${j + 1} expected 200 (no shared table 503); got ${r.status}`);
      }
      const rOver = await openOwnerPage(pubOrigin, { rawPort: port, hostHeader: pubHost, headers: { 'X-Forwarded-For': ip } });
      assert(rOver.status === 429, `stranger ${s} load #9 expected 429; got ${rOver.status}`);
    }

    // Exhaust POST /oauth/owner/view on one stranger IP (198.51.100.51) -> hits 429 with Retry-After,
    // while unpaired owner from a distinct IP (203.0.113.11) still gets 200 on GET, POST /view, and POST /revoke-grant!
    let sawProxyView429 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await rawHttpRequest(`http://127.0.0.1:${port}`, '/oauth/owner/view', {
        method: 'POST',
        headers: { Host: pubHost, Origin: pubOrigin, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.51' },
        body: '{}',
      });
      if (r.status === 429 && r.headers['retry-after']) { sawProxyView429 = true; break; }
    }
    assert(sawProxyView429, 'POST /oauth/owner/view must be rate-limited (429 with Retry-After) for a caller past its allowance');

    // Owner from 11th address (UNPAIRED) comes last -> opens /oauth/owner 200, views 200 (distinct IP view allowance!), ends approval 200!
    const ownerIp = '203.0.113.11';
    const ownerPageProxy = await openOwnerPage(pubOrigin, { rawPort: port, hostHeader: pubHost, headers: { 'X-Forwarded-For': ownerIp } });
    assert(ownerPageProxy.status === 200 && ownerPageProxy.data, `unpaired owner after 90 stranger loads expected 200; got ${ownerPageProxy.status}`);
    const ownerViewProxy = await submitOwnerView(pubOrigin, ownerPageProxy, OWNER, {
      rawPort: port, hostHeader: pubHost, origin: pubOrigin, extraHeaders: { 'X-Forwarded-For': ownerIp },
    });
    assert(ownerViewProxy.status === 200 && ownerViewProxy.json.approvals.length === 1, `owner view under proxy failed: ${show(ownerViewProxy)}`);
    const ownerEndProxy = await submitOwnerAction(pubOrigin, ownerViewProxy.json.approvals[0].end_action, ownerViewProxy.cookie, OWNER, {
      rawPort: port, hostHeader: pubHost, origin: pubOrigin, extraHeaders: { 'X-Forwarded-For': ownerIp },
    });
    assert(ownerEndProxy.status === 200 && ownerEndProxy.json.ended === true, `owner end approval under proxy failed: ${show(ownerEndProxy)}`);
    // Terminal pairing link still works!
    const termAfterProxy = await pairBrowser(proxySrv, { hostHeader: pubHost, rawPort: port, label: 'Terminal After Owner Load' });
    assert(termAfterProxy.cookie && termAfterProxy.browserId, 'terminal pairing link must still work after owner-page load');

    // ── No-proxy run ──
    const npBrowser = await pairBrowser(noProxySrv, { label: 'NoProxy Paired' });
    const npReg1 = await registerClient(noProxySrv.origin, { client_name: 'NoProxy Bot 1' });
    const npReg2 = await registerClient(noProxySrv.origin, { client_name: 'NoProxy Bot 2' });
    const npGrant1 = await directAuthorizeAndExchange(noProxySrv.origin, { clientId: npReg1.data.client_id, pairCookie: npBrowser.cookie });
    const npGrant2 = await directAuthorizeAndExchange(noProxySrv.origin, { clientId: npReg2.data.client_id, pairCookie: npBrowser.cookie });

    // Owner opens GET /oauth/owner (unpaired) BEFORE stranger loads the page many times.
    const openBeforeLoad = await openOwnerPage(noProxySrv.origin);
    assert(openBeforeLoad.status === 200 && openBeforeLoad.data, 'no-proxy owner initial GET expected 200');

    // Stranger loads GET /oauth/owner 12 times on the shared no-proxy bucket -> hits 429 on GET.
    let saw429NoProxy = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await openOwnerPage(noProxySrv.origin);
      if (r.status === 429) saw429NoProxy = true;
    }
    assert(saw429NoProxy, 'stranger loads on no-proxy must exhaust caller GET /oauth/owner bucket to 429');

    // Owner's already-open unpaired page was NEVER evicted AND POST /oauth/owner/view uses its own bucket -> 200!
    const npView1 = await submitOwnerView(noProxySrv.origin, openBeforeLoad, OWNER);
    assert(npView1.status === 200 && npView1.json.approvals.length === 2,
      `no-proxy already-open unpaired page must still view after stranger loads; got ${show(npView1)}`);

    // Exhaust caller junk-removal allowance to 429 -> owner's real live removal action STILL succeeds on isolated owner lane!
    let sawJunkRemoval429 = false;
    for (let i = 0; i < 12; i += 1) {
      const jr = await fetch(`${noProxySrv.origin}/oauth/owner/revoke-grant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: noProxySrv.origin },
        body: JSON.stringify({ request_id: 'owna_junk_unknown' }),
      });
      if (jr.status === 429) { sawJunkRemoval429 = true; break; }
    }
    assert(sawJunkRemoval429, 'junk removal requests must hit 429 on caller bucket');
    const app1 = npView1.json.approvals.find((a) => a.client_id === npReg1.data.client_id);
    const npEnd1 = await submitOwnerAction(noProxySrv.origin, app1.end_action, npView1.cookie, OWNER);
    assert(npEnd1.status === 200 && npEnd1.json.ended === true, `no-proxy live revoke-grant must not share junk-removal allowance; got ${show(npEnd1)}`);
    assert((await mcpRpc(noProxySrv, npGrant1.tokens.access_token, 'tools/list', {}, 1)).status === 401, 'grant1 ended');

    // Exhaust caller POST /oauth/owner/view allowance to 429 -> paired owner's POST /oauth/owner/view STILL succeeds on owner lane!
    let sawNoProxyView429 = false;
    for (let i = 0; i < 12; i += 1) {
      const vr = await fetch(`${noProxySrv.origin}/oauth/owner/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: noProxySrv.origin },
        body: '{}',
      });
      if (vr.status === 429) { sawNoProxyView429 = true; break; }
    }
    assert(sawNoProxyView429, 'unpaired POST /oauth/owner/view calls past limit must hit 429');

    // Owner's paired browser STILL opens GET /oauth/owner (200 on owner lane!), views (200 on owner lane!), and ends grant2 even while caller GET and POST /view are 429!
    const pairedGet = await openOwnerPage(noProxySrv.origin, { headers: { Cookie: npBrowser.cookie } });
    assert(pairedGet.status === 200 && pairedGet.data, `paired owner GET /oauth/owner must bypass caller 429; got ${pairedGet.status}`);
    const pairedView = await submitOwnerView(noProxySrv.origin, pairedGet, OWNER, {
      cookie: mergeCookies(npBrowser.cookie, pairedGet.cookie),
    });
    assert(pairedView.status === 200, `paired owner POST /oauth/owner/view must not share callers' view allowance; got ${show(pairedView)}`);
    const app2 = pairedView.json.approvals.find((a) => a.client_id === npReg2.data.client_id);
    const npEnd2 = await submitOwnerAction(noProxySrv.origin, app2.end_action, pairedView.cookie, OWNER);
    assert(npEnd2.status === 200 && npEnd2.json.ended === true, `paired owner end grant2 failed: ${show(npEnd2)}`);
    assert((await mcpRpc(noProxySrv, npGrant2.tokens.access_token, 'tools/list', {}, 2)).status === 401, 'grant2 ended');

    // Terminal pairing link still works on no-proxy too!
    const termAfterNoProxy = await pairBrowser(noProxySrv, { label: 'Terminal NoProxy' });
    assert(termAfterNoProxy.cookie && termAfterNoProxy.browserId, 'terminal pairing link must still work after no-proxy owner load');

    // ── Concurrent single-use & bounded spent-views / pending-actions unit check ──
    const { createOwnerPageService } = await import('../clients/mcp/src/oauth/owner-page.js');
    const stubView = {
      async listPairedBrowsers() {
        return [
          { id: 'browser_1', state: 'active', label: 'B1', user_agent: 'UA1', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' },
          { id: 'browser_2', state: 'active', label: 'B2', user_agent: 'UA2', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' },
          { id: 'browser_3', state: 'active', label: 'B3', user_agent: 'UA3', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' },
        ];
      },
      async revokePairedBrowser() { return { ok: true }; },
      async listGrants() { return []; },
      async revokeGrant() { return { ok: true }; },
      async listWrites() { return { entries: [], malformed: [] }; },
    };
    const stubAuth = {
      browserConfirmScript: () => 'async function confirmOwnerAction() { return { res: { ok: true }, out: {} }; }',
      async verifyOwnerAction() {
        await sleep(15);
        return { ok: true, pubkey: OWNER.pubkey };
      },
    };
    const bounded = createOwnerPageService({
      ownerView: stubView,
      ownerAuth: stubAuth,
      issuer: 'https://bound.example.test',
      maxSpentViews: 2,
      maxPendingActions: 2,
    });
    const mkReq = (cookie) => ({ headers: new Headers({ origin: 'https://bound.example.test', cookie }) });
    // 8 concurrent submissions of ONE opened page -> strictly ONE 200 and SEVEN 400!
    const pgConc = bounded.openOwnerPage();
    const concCookie = pgConc.setCsrfCookie.split(';')[0];
    const concBody = { request_id: pgConc.entry.requestId, csrf: pgConc.entry.csrf, challenge: pgConc.entry.challenge, view_token: pgConc.entry.viewToken };
    const concResults = await Promise.all(
      Array.from({ length: 8 }, () => bounded.completeOwnerView(mkReq(concCookie), JSON.stringify(concBody), concBody)),
    );
    const okCount = concResults.filter((r) => r.ok).length;
    assert(okCount === 1 && concResults.filter((r) => !r.ok && r.status === 400).length === 7,
      `8 concurrent identical views must produce 1 ok and 7 400; got ${show(concResults.map((r) => ({ ok: r.ok, status: r.status })))}`);

    // One view's own buttons NEVER push each other out (all 3 browsers from the single view stay live),
    // while a second view evicts the earlier view's buttons so total pending actions stay bounded across views!
    const firstOk = concResults.find((r) => r.ok);
    const actIds = firstOk.data.browsers.map((b) => b.remove_action.request_id);
    assert(actIds.every((id) => Boolean(bounded.peekLiveActionSessionId(id))),
      `one view's buttons must not push each other out; live=${show(actIds.map((id) => Boolean(bounded.peekLiveActionSessionId(id))))}`);

    // Second view fills spentViews (2/2) and evicts the first view's buttons while keeping all 3 of its own live!
    const pg2 = bounded.openOwnerPage();
    const b2 = { request_id: pg2.entry.requestId, csrf: pg2.entry.csrf, challenge: pg2.entry.challenge, view_token: pg2.entry.viewToken };
    const r2 = await bounded.completeOwnerView(mkReq(pg2.setCsrfCookie.split(';')[0]), JSON.stringify(b2), b2);
    assert(r2.ok, `2nd view within maxSpentViews=2 must succeed; got ${show(r2)}`);
    const actIds2 = r2.data.browsers.map((b) => b.remove_action.request_id);
    assert(actIds.every((id) => !bounded.peekLiveActionSessionId(id)),
      `2nd view must evict 1st view's actions once over maxPendingActions; v1Live=${show(actIds.map((id) => Boolean(bounded.peekLiveActionSessionId(id))))}`);
    assert(actIds2.every((id) => Boolean(bounded.peekLiveActionSessionId(id))),
      `all actions from the 2nd view must stay live together; v2Live=${show(actIds2.map((id) => Boolean(bounded.peekLiveActionSessionId(id))))}`);

    // Single view with 1 active browser + 256 active approvals (257 > default 256 cap): the browser button AND every approval button work!
    let bigRemoved = null;
    const bigSvc = createOwnerPageService({
      ownerView: {
        async listPairedBrowsers() { return [{ id: 'browser_only', state: 'active', label: 'Only Browser', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokePairedBrowser(id) { bigRemoved = id; return { ok: true }; },
        async listGrants() {
          return Array.from({ length: 256 }, (_, i) => ({
            id: `grant_big_${i}`, state: 'active', client_id: `c${i}`, client_name: `Bot ${i}`, writes: 'off',
            created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z',
          }));
        },
        async revokeGrant() { return { ok: true }; },
        async listWrites() { return { entries: [], malformed: [] }; },
      },
      ownerAuth: stubAuth,
      issuer: 'https://bigview.example.test',
    });
    const bigPg = bigSvc.openOwnerPage();
    const bigBody = { request_id: bigPg.entry.requestId, csrf: bigPg.entry.csrf, challenge: bigPg.entry.challenge, view_token: bigPg.entry.viewToken };
    const bigView = await bigSvc.completeOwnerView({ headers: new Headers({ origin: 'https://bigview.example.test', cookie: bigPg.setCsrfCookie.split(';')[0] }) }, JSON.stringify(bigBody), bigBody);
    assert(bigView.ok, 'big single view must succeed');
    const browserAct = bigView.data.browsers[0].remove_action;
    assert(bigSvc.peekLiveActionSessionId(browserAct.request_id)
      && bigSvc.peekLiveActionSessionId(bigView.data.approvals[0].end_action.request_id)
      && bigSvc.peekLiveActionSessionId(bigView.data.approvals[255].end_action.request_id),
    '1 browser + 256 approvals in one view must keep the browser button and all 256 approval buttons alive');
    const bigRemRes = await bigSvc.completeRemoveBrowser(
      { headers: new Headers({ origin: 'https://bigview.example.test', cookie: bigView.setCsrfCookie.split(';')[0] }) },
      JSON.stringify(browserAct),
      browserAct,
    );
    assert(bigRemRes.ok && bigRemoved === 'browser_only', `removing the browser after a 257-item view must succeed; got ${show(bigRemRes)}`);

    const pg3 = bounded.openOwnerPage();
    const b3 = { request_id: pg3.entry.requestId, csrf: pg3.entry.csrf, challenge: pg3.entry.challenge, view_token: pg3.entry.viewToken };
    const r3 = await bounded.completeOwnerView(mkReq(pg3.setCsrfCookie.split(';')[0]), JSON.stringify(b3), b3);
    assert(!r3.ok && r3.status === 503, `3rd view past maxSpentViews=2 must fail closed 503; got ${show(r3)}`);
  } finally {
    await proxySrv.close();
    await noProxySrv.close();
  }
});

test('OP5: unreadable write record does not stop the owner page, rows are distinguishable and cleaned, and an async stand-in owner check works in both halves', async () => {
  // 1. Unreadable write record (directory placed at TAPESTRY_MCP_WRITE_AUDIT_LOG -> EISDIR on read) + distinguishable rows.
  const auditDir = path.join(newHome(), 'unreadable-audit-dir');
  fs.mkdirSync(auditDir, { recursive: true });
  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_WRITE_AUDIT_LOG: auditDir,
  }));
  try {
    // Pair TWO unnamed browsers with distinct User-Agents (one with injected control/ANSI/bidi chars).
    const cliEnv = { TAPESTRY_HOME: mcp.home };
    const issA = JSON.parse((await runPair(['--json', '--ttl', '60'], cliEnv)).out);
    const pgA = await openPairPage(issA.url);
    const resA = await submitPair(mcp.origin, pgA, OWNER, {
      code: issA.code,
      headers: { 'User-Agent': 'MobileSafari/18.0 (iPhone)' },
    });
    assert(resA.status === 200 && resA.cookie, `unnamed browser A pair failed: ${show(resA)}`);

    const issB = JSON.parse((await runPair(['--json', '--ttl', '60'], cliEnv)).out);
    const pgB = await openPairPage(issB.url);
    const resB = await submitPair(mcp.origin, pgB, OWNER, {
      code: issB.code,
      headers: { 'User-Agent': 'FirefoxDesktop/130.0' },
    });
    assert(resB.status === 200 && resB.cookie, `unnamed browser B pair failed: ${show(resB)}`);

    // Register TWO assistants with the EXACT same name.
    const reg1 = await registerClient(mcp.origin, { client_name: 'Same Assistant' });
    const reg2 = await registerClient(mcp.origin, { client_name: 'Same Assistant' });
    const g1 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg1.data.client_id, pairCookie: resA.cookie });
    const g2 = await directAuthorizeAndExchange(mcp.origin, { clientId: reg2.data.client_id, pairCookie: resB.cookie });

    // Owner views despite unreadable write record -> 200, lists shown, plain warning with zero paths or system error text!
    const pg = await openOwnerPage(mcp.origin);
    const view = await submitOwnerView(mcp.origin, pg, OWNER);
    assert(view.status === 200 && view.json && view.json.browsers.length === 2 && view.json.approvals.length === 2,
      `unreadable write record must still return 200 with browsers and approvals; got ${show(view)}`);
    assert(view.json.writes && view.json.writes.unreadable === true
      && typeof view.json.writes.unavailableMessage === 'string' && view.json.writes.unavailableMessage.length > 0,
      `unreadable write record must set writes.unreadable and plain unavailableMessage; got ${show(view.json.writes)}`);
    assert(!view.json.writes.unavailableMessage.includes(auditDir) && !/EISDIR|EACCES|ENOENT/i.test(view.json.writes.unavailableMessage),
      `unavailableMessage must name no path or system error; got: ${view.json.writes.unavailableMessage}`);

    // Execute the page script in fake DOM: verify cleaned distinct unnamed browser types and matching short approval IDs!
    const rendered = await renderOwnerPageInFakeDom(pg.html, { viewPayload: view.json });
    assert(rendered.writesWarnText.includes(view.json.writes.unavailableMessage),
      `owner page must show unreadable-record message; got: ${rendered.writesWarnText}`);
    assert(rendered.browsersText.includes('MobileSafari/18.0') && rendered.browsersText.includes('FirefoxDesktop/130.0'),
      `unnamed browsers must display their browser types; got: ${rendered.browsersText}`);
    assert(!/[\n\r\x1b\u202e]/.test(rendered.browsersText),
      `browser type display must strip control, ANSI, and bidi characters; got: ${show(rendered.browsersText)}`);

    const [a1, a2] = view.json.approvals;
    assert(a1.short_id && a2.short_id && a1.short_id !== a2.short_id,
      `two same-named assistants must have distinct short_ids; got ${show([a1.short_id, a2.short_id])}`);
    assert(rendered.approvalsText.includes(`access ${a1.short_id}`) && rendered.approvalsText.includes(`access ${a2.short_id}`),
      `approval rows must display access <short_id>; got: ${rendered.approvalsText}`);
    assert(a1.end_action.content.includes(`access ${a1.short_id}`) && a2.end_action.content.includes(`access ${a2.short_id}`),
      `end-access confirmation words must carry the exact same access <short_id>; got: ${show([a1.end_action.content, a2.end_action.content])}`);

    // Owner can STILL end an approval AND remove a browser while write record is unreadable!
    const endRes = await submitOwnerAction(mcp.origin, a2.end_action, view.cookie, OWNER);
    assert(endRes.status === 200 && endRes.json.ended === true, `end approval with unreadable audit failed: ${show(endRes)}`);
    assert((await mcpRpc(mcp, g2.tokens.access_token, 'tools/list', {}, 1)).status === 401, 'g2 must be ended');
    const bRowA = view.json.browsers.find((b) => b.id === resA.json.browser_id);
    const remRes = await submitOwnerAction(mcp.origin, bRowA.remove_action, view.cookie, OWNER);
    assert(remRes.status === 200 && remRes.json.removed === true, `remove browser with unreadable audit failed: ${show(remRes)}`);
    assert((await mcpRpc(mcp, g1.tokens.access_token, 'tools/list', {}, 2)).status === 401, 'g1 approved by removed browser must be ended');

    // 2. Replaceable owner check in BOTH halves (async delayed stand-in verifier + custom browserConfirmScript).
    const { OWNER_AUTH_METHODS, assertOwnerAuth } = await import('../clients/mcp/src/oauth/owner-auth.js');
    const { createOwnerPageService } = await import('../clients/mcp/src/oauth/owner-page.js');
    assert(OWNER_AUTH_METHODS.includes('verifyOwnerAction') && OWNER_AUTH_METHODS.includes('browserConfirmScript'),
      `OWNER_AUTH_METHODS must include both halves; got ${show(OWNER_AUTH_METHODS)}`);
    let missingThrew = false;
    try { assertOwnerAuth({ verifyOwnerAction() {} }); } catch { missingThrew = true; }
    assert(missingThrew, 'assertOwnerAuth must reject verifier missing browserConfirmScript');

    let removedBrowsers = [];
    let endedGrants = [];
    let allowAction = true;
    const asyncStandInAuth = {
      browserConfirmScript() {
        return `async function confirmOwnerAction(url, bodyObj, content) {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Standin-Proof': content },
            body: JSON.stringify(bodyObj),
            credentials: 'same-origin',
          });
          const out = await res.json().catch(() => ({}));
          return { res, out };
        }`;
      },
      async verifyOwnerAction({ authorizationHeader }) {
        await sleep(25);
        if (!allowAction || authorizationHeader !== 'StandIn ok') {
          return { ok: false, status: 403, error: 'access_denied', description: 'Stand-in verifier refused.' };
        }
        return { ok: true, pubkey: OWNER.pubkey };
      },
    };
    const fakeOwnerView = {
      async listPairedBrowsers() {
        return [{ id: 'browser_standin', state: 'active', label: null, user_agent: 'StandinUA/1.0\n\x1b[31m\u202eSpoofed', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }];
      },
      async revokePairedBrowser(id) { removedBrowsers.push(id); return { ok: true }; },
      async listGrants() {
        return [{ id: 'grant_standin123456', state: 'active', client_id: 'c1', client_name: 'Standin Bot', writes: 'off', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }];
      },
      async revokeGrant(id) { endedGrants.push(id); return { ok: true }; },
      async listWrites() { return { entries: [], malformed: [] }; },
    };
    const svc = createOwnerPageService({
      ownerView: fakeOwnerView,
      ownerAuth: asyncStandInAuth,
      issuer: 'https://standin.example.test',
    });

    // Rendered page uses stand-in browser script with ZERO window.nostr / signEvent, and works in DOM with withNostr=false!
    const stPage = svc.openOwnerPage();
    const stHtml = svc.renderOwnerPage(stPage.entry, 'nonce123');
    assert(!stHtml.includes('window.nostr') && !stHtml.includes('signEvent') && stHtml.includes('X-Standin-Proof'),
      'owner page must delegate browser confirmation strictly to ownerAuth.browserConfirmScript()');
    const stDom = await renderOwnerPageInFakeDom(stHtml, {
      withNostr: false,
      viewPayload: { browsers: [], approvals: [], writes: { entries: [], malformed: [] } },
    });
    assert(stDom.fetchCalls.length === 1 && stDom.fetchCalls[0].opts.headers['X-Standin-Proof'],
      `stand-in browser script must run without window.nostr; got ${show(stDom.fetchCalls)}`);

    // Async delayed ACCEPT works for view, remove-browser, and end-access.
    const mkReq = (cookie, authHdr = 'StandIn ok') => ({
      headers: new Headers({ origin: 'https://standin.example.test', cookie, authorization: authHdr }),
    });
    const stViewBody = { request_id: stPage.entry.requestId, csrf: stPage.entry.csrf, challenge: stPage.entry.challenge, view_token: stPage.entry.viewToken };
    allowAction = true;
    const stViewRes = await svc.completeOwnerView(mkReq(stPage.setCsrfCookie.split(';')[0]), JSON.stringify(stViewBody), stViewBody);
    assert(stViewRes.ok === true && stViewRes.data && stViewRes.data.browsers.length === 1 && stViewRes.data.approvals.length === 1,
      `async stand-in view accept failed: ${show(stViewRes)}`);
    assert(stViewRes.data.browsers[0].user_agent_display === 'StandinUA/1.0 Spoofed'
      && !/[\n\r\x1b\u202e]/.test(stViewRes.data.browsers[0].user_agent_display),
      `owner page must clean control, ANSI, and bidi chars from unnamed browser user_agent; got ${show(stViewRes.data.browsers[0].user_agent_display)}`);

    const actCookie = stViewRes.setCsrfCookie.split(';')[0];
    const bAct = stViewRes.data.browsers[0].remove_action;
    const gAct = stViewRes.data.approvals[0].end_action;

    // Async delayed REFUSAL on view, remove-browser, and end-access -> nothing shown, nothing removed, nothing ended!
    allowAction = false;
    const stPageRef = svc.openOwnerPage();
    const stRefBody = { request_id: stPageRef.entry.requestId, csrf: stPageRef.entry.csrf, challenge: stPageRef.entry.challenge, view_token: stPageRef.entry.viewToken };
    const stViewRef = await svc.completeOwnerView(mkReq(stPageRef.setCsrfCookie.split(';')[0]), JSON.stringify(stRefBody), stRefBody);
    assert(stViewRef.ok === false && stViewRef.status === 403 && !stViewRef.data,
      `async stand-in late refusal on view must return 403 with no data; got ${show(stViewRef)}`);
    const bRefBody = { request_id: bAct.request_id, challenge: bAct.challenge, csrf: bAct.csrf, target_id: bAct.target_id };
    const bRef = await svc.completeRemoveBrowser(mkReq(actCookie), JSON.stringify(bRefBody), bRefBody);
    assert(bRef.ok === false && bRef.status === 403 && removedBrowsers.length === 0,
      `async stand-in late refusal on remove-browser must return 403 without removing; got ${show(bRef)}`);
    const gRefBody = { request_id: gAct.request_id, challenge: gAct.challenge, csrf: gAct.csrf, target_id: gAct.target_id };
    const gRef = await svc.completeEndApproval(mkReq(actCookie), JSON.stringify(gRefBody), gRefBody);
    assert(gRef.ok === false && gRef.status === 403 && endedGrants.length === 0,
      `async stand-in late refusal on end-approval must return 403 without ending; got ${show(gRef)}`);

    // Fresh view + async delayed ACCEPT on remove-browser and end-approval -> both succeed!
    allowAction = true;
    const stPage2 = svc.openOwnerPage();
    const stViewBody2 = { request_id: stPage2.entry.requestId, csrf: stPage2.entry.csrf, challenge: stPage2.entry.challenge, view_token: stPage2.entry.viewToken };
    const stViewRes2 = await svc.completeOwnerView(mkReq(stPage2.setCsrfCookie.split(';')[0]), JSON.stringify(stViewBody2), stViewBody2);
    assert(stViewRes2.ok, 'second async stand-in view failed');
    const actCookie2 = stViewRes2.setCsrfCookie.split(';')[0];
    const bAct2 = stViewRes2.data.browsers[0].remove_action;
    const gAct2 = stViewRes2.data.approvals[0].end_action;
    const bOkBody = { request_id: bAct2.request_id, challenge: bAct2.challenge, csrf: bAct2.csrf, target_id: bAct2.target_id };
    const bOk = await svc.completeRemoveBrowser(mkReq(actCookie2), JSON.stringify(bOkBody), bOkBody);
    assert(bOk.ok === true && bOk.body.removed === true && removedBrowsers.includes('browser_standin'),
      `async stand-in remove-browser accept failed: ${show(bOk)}`);
    const gOkBody = { request_id: gAct2.request_id, challenge: gAct2.challenge, csrf: gAct2.csrf, target_id: gAct2.target_id };
    const gOk = await svc.completeEndApproval(mkReq(actCookie2), JSON.stringify(gOkBody), gOkBody);
    assert(gOk.ok === true && gOk.body.ended === true && endedGrants.includes('grant_standin123456'),
      `async stand-in end-approval accept failed: ${show(gOk)}`);

    // 3. Unchanged writes (unchanged, already-exists, already-there, already-element) WITHOUT a changeId show
    //    "no change needed" / "no change"; WITH a changeId they say the item was already there and records were
    //    brought up to date, showing the change id (never "no change") on BOTH the owner page and `writes list`,
    //    including a real `graph add-property` over the stand-in graph!
    const SF = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
    const GF = require(path.join(ROOT, 'test/helpers/graphFake.js'));
    const realStateFile = path.join(tmp('tapestry-mcp-op5-graph-'), 'graph.json');
    GF.writeState(realStateFile, SF.seededState());
    const realGraphInst = await startRealGraphInstance(OWNER, ADMIN, realStateFile, { firmwareSafety: true });
    const realStorePath = path.join(tmp('tapestry-mcp-op5-store-'), 'mcp-oauth.json');
    let realMcp = null;
    let realAddPropChangeId = null;
    try {
      realMcp = await startMcpHttp({
        TAPESTRY_INSTANCE: realGraphInst.url,
        TAPESTRY_HOME: newHome(),
        TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
        TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
        TAPESTRY_MCP_OAUTH_STORE: realStorePath,
        TAPESTRY_MCP_WRITES: 'phase-2',
        TAPESTRY_MCP_HTTP_PHASE_2: 'on',
        TAPESTRY_MCP_OWNER_PAGE: 'on',
      });
      const rPair = await pairBrowser(realMcp);
      const rReg = await registerClient(realMcp.origin, { client_name: 'Real AddProp Bot' });
      const rFlow = await directAuthorizeAndExchange(realMcp.origin, {
        clientId: rReg.data.client_id,
        scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
        pairCookie: rPair.cookie,
        approvedWrites: 'phase-2',
      });
      const rCc = parseToolResult((await mcpRpc(realMcp, rFlow.tokens.access_token, 'tools/call', {
        name: 'graph_create_concept',
        arguments: { name: 'Real CatchUp Concept' },
      }, 1)).rpc);
      assert(!rCc.isError, `real create-concept failed: ${show(rCc)}`);
      // A concept made before story graph-operations-first-slice #132 has no property nodes, so add-property answers
      // already-exists and still records what it caught up. One made since has them, so this one's are taken out.
      require(path.join(ROOT, 'test/helpers/propertyGraph.js')).asBefore132In(realStateFile, rCc.json.data.concept);
      const rAp = parseToolResult((await mcpRpc(realMcp, rFlow.tokens.access_token, 'tools/call', {
        name: 'graph_add_property',
        arguments: {
          concept: rCc.json.data.concept.conceptHeader,
          name: 'description',
          type: 'string',
          description: 'A brief description of the real catchup concept',
          schema: { name: 'description', slug: 'description', title: 'Description' },
        },
      }, 2)).rpc);
      assert(!rAp.isError && rAp.json.data.outcome === 'already-exists' && rAp.json.data.change && rAp.json.data.change.id,
        `real add-property must answer already-exists with a real changeId; got ${show(rAp)}`);
      realAddPropChangeId = rAp.json.data.change.id;
      const realCli = await runWritesCli(['list'], { TAPESTRY_MCP_OAUTH_STORE: realStorePath });
      assert(realCli.code === 0, `real writes list failed: ${show(realCli)}`);
      const realApLine = realCli.out.trim().split(NL).find((l) => l.includes('graph add-property'));
      assert(realApLine && realApLine.includes(`change ${realAddPropChangeId}`) && /already there/i.test(realApLine) && !/no change/i.test(realApLine),
        `real add-property already-exists with changeId must show already there + changeId (never "no change") in writes list; got: ${realApLine}`);
      const realOwnerPg = await openOwnerPage(realMcp.origin);
      const realOwnerView = await submitOwnerView(realMcp.origin, realOwnerPg, OWNER);
      assert(realOwnerView.status === 200, `real owner view failed: ${show(realOwnerView)}`);
      const realOwnerAp = realOwnerView.json.writes.entries.find((e) => e.operation === 'graph add-property');
      assert(realOwnerAp && realOwnerAp.outcome === 'already-exists' && realOwnerAp.changeId === realAddPropChangeId
        && /already there/i.test(realOwnerAp.outcome_display) && realOwnerAp.outcome_note === `change ${realAddPropChangeId}`
        && !/no change/i.test(realOwnerAp.outcome_display) && !/no change/i.test(realOwnerAp.outcome_note),
      `real add-property already-exists with changeId on owner page must show already there + changeId; got ${show(realOwnerAp)}`);
    } finally {
      if (realMcp) await realMcp.close();
      realGraphInst.close();
    }

    const outcomeDir = newHome();
    fs.mkdirSync(outcomeDir, { recursive: true });
    const outcomeAuditPath = path.join(outcomeDir, 'outcomes.writes.jsonl');
    const sampleEntries = [
      { at: '2026-12-23T01:00:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph create-element', outcome: 'created', changeId: 'chg-1', ok: true },
      { at: '2026-12-23T01:01:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph update-node', outcome: 'updated', changeId: 'chg-2', ok: true },
      { at: '2026-12-23T01:02:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph update-node', outcome: 'unchanged', changeId: null, ok: true },
      { at: '2026-12-23T01:03:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph create-element', outcome: 'already-exists', changeId: null, ok: true },
      { at: '2026-12-23T01:04:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph add-relationship', outcome: 'already-there', changeId: null, ok: true },
      { at: '2026-12-23T01:05:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph add-to-concept', outcome: 'already-element', changeId: null, ok: true },
      { at: '2026-12-23T01:06:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph update-property', outcome: 'unchanged', changeId: 'chg-u1', ok: true },
      { at: '2026-12-23T01:07:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph add-property', outcome: 'already-exists', changeId: 'chg-u2', ok: true },
      { at: '2026-12-23T01:08:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph add-relationship', outcome: 'already-there', changeId: 'chg-u3', ok: true },
      { at: '2026-12-23T01:09:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph add-to-concept', outcome: 'already-element', changeId: 'chg-u4', ok: true },
      { at: '2026-12-23T01:10:00.000Z', grantId: 'grant_out1', clientId: 'c1', clientName: 'Bot', operation: 'graph create-element', outcome: 'unrecognized-fail', changeId: null, ok: false },
    ];
    fs.writeFileSync(outcomeAuditPath, `${sampleEntries.map((e) => JSON.stringify(e)).join(NL)}${NL}`, { mode: 0o600 });
    const cliOut = await runWritesCli(['list'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: outcomeAuditPath });
    assert(cliOut.code === 0, `writes list failed: ${show(cliOut)}`);
    const cliLines = cliOut.out.trim().split(NL);
    assert(cliLines.length === 11, `expected 11 writes list lines; got ${show(cliLines)}`);
    assert(cliLines[0].includes('added') && cliLines[0].includes('change chg-1') && !cliLines[0].includes('no change'), `created line: ${cliLines[0]}`);
    assert(cliLines[1].includes('updated') && cliLines[1].includes('change chg-2') && !cliLines[1].includes('no change'), `updated line: ${cliLines[1]}`);
    for (const idx of [2, 3, 4, 5]) {
      assert(cliLines[idx].includes('no change needed') && cliLines[idx].includes('no change') && !/\bsaved\b/i.test(cliLines[idx]),
        `unchanged write without changeId #${idx} must show "no change needed" + "no change" and never "saved"; got: ${cliLines[idx]}`);
    }
    for (const [idx, cid] of [[6, 'chg-u1'], [7, 'chg-u2'], [8, 'chg-u3'], [9, 'chg-u4']]) {
      assert(/already there/i.test(cliLines[idx]) && /records brought up to date/i.test(cliLines[idx])
        && cliLines[idx].includes(`change ${cid}`) && !/no change/i.test(cliLines[idx]),
      `unchanged outcome WITH changeId #${idx} must show already there + records brought up to date + change ${cid} (never "no change"); got: ${cliLines[idx]}`);
    }
    assert(cliLines[10].includes('outcome unknown') && cliLines[10].includes('change not known') && !cliLines[10].includes('no change'),
      `unknown failed write line must show "outcome unknown" + "change not known"; got: ${cliLines[10]}`);
    const outSvc = createOwnerPageService({
      ownerView: {
        ...fakeOwnerView,
        async listWrites() { return { entries: sampleEntries, malformed: [] }; },
      },
      ownerAuth: asyncStandInAuth,
      issuer: 'https://outcomes.example.test',
    });
    const outPg = outSvc.openOwnerPage();
    const outBody = { request_id: outPg.entry.requestId, csrf: outPg.entry.csrf, challenge: outPg.entry.challenge, view_token: outPg.entry.viewToken };
    const outView = await outSvc.completeOwnerView({ headers: new Headers({ origin: 'https://outcomes.example.test', cookie: outPg.setCsrfCookie.split(';')[0], authorization: 'StandIn ok' }) }, JSON.stringify(outBody), outBody);
    assert(outView.ok && outView.data.writes.entries.length === 11, 'outcomes owner view failed');
    assert(outView.data.writes.entries[0].outcome_display === 'added' && outView.data.writes.entries[0].outcome_note === 'change chg-1', 'owner page created');
    assert(outView.data.writes.entries[1].outcome_display === 'updated' && outView.data.writes.entries[1].outcome_note === 'change chg-2', 'owner page updated');
    for (const idx of [2, 3, 4, 5]) {
      const e = outView.data.writes.entries[idx];
      assert(e.outcome_display === 'no change needed' && e.outcome_note === 'no change',
        `owner page unchanged entry without changeId #${idx} must show "no change needed" / "no change"; got ${show(e)}`);
    }
    for (const [idx, cid] of [[6, 'chg-u1'], [7, 'chg-u2'], [8, 'chg-u3'], [9, 'chg-u4']]) {
      const e = outView.data.writes.entries[idx];
      assert(/already there/i.test(e.outcome_display) && /records brought up to date/i.test(e.outcome_display)
        && e.outcome_note === `change ${cid}` && !/no change/i.test(e.outcome_display) && !/no change/i.test(e.outcome_note),
      `owner page unchanged entry WITH changeId #${idx} must show already there + records brought up to date + change ${cid}; got ${show(e)}`);
    }
    assert(outView.data.writes.entries[10].outcome_display === 'outcome unknown' && outView.data.writes.entries[10].outcome_note === 'change not known' && outView.data.writes.entries[10].outcome_unknown === true,
      `owner page unknown failed entry must show outcome unknown / change not known; got ${show(outView.data.writes.entries[10])}`);
  } finally {
    await mcp.close();
  }
});

test('OP6: every pairing and owner-page next step leads to a working page, every refusal code label is pinned and accurate, and owner-page script links, 2048-button cap, and damaged-line scrubbing hold', async () => {
  // 1. Complete plain-words ERROR_CODE_LABELS table pin + real 7-write catalog & server errorCode coverage check.
  const pwMod = await import('../clients/mcp/src/oauth/plain-words.js');
  const phasesMod = await import('../clients/mcp/src/phases.js');
  const EXPECTED_ERROR_LABELS = {
    'firmware-locked': 'locked by built-in rules',
    'firmware-install-running': 'paused during an update',
    'firmware-check-unavailable': 'safety check unavailable',
    'input-not-allowed': 'option not allowed here',
    'invalid-input-type': 'wrong input format',
    'rate-limited': 'write limit reached',
    'outcome-unknown': 'could not be confirmed',
    'not-sent': 'could not reach the brain',
    'audit-unavailable': 'activity log unavailable',
    'caller-role-not-allowed': 'server account check failed',
    'caller-role-unavailable': 'server account check unavailable',
    'protected-concept': 'protected item',
    'not-allowed': 'not allowed',
    'tool-not-offered': 'action not enabled',
    'call-failed': 'could not reach the brain',
    'instance-unavailable': 'could not reach the brain',
    'write-refused': 'the request was turned away before it ran',
    'http-redirect': 'the brain redirected the request, and the bridge did not follow it',
    'bad-description': 'description is not valid',
    'bad-fields': 'note details are not valid',
    'bad-name': 'name is not valid',
    'bad-parent': 'parent item is not valid',
    'bad-schema': 'field rules are not valid',
    'bad-type': 'type is not valid',
    'broken-end': 'this change would break one of the brain\'s built-in rules',
    'concept-needed': 'a category must be chosen',
    'enumerated-field': 'this change would leave a field unable to hold what it points to',
    'firmware-concept': 'built-in category is locked',
    'firmware-node': 'built-in item is locked',
    'firmware-record': 'built-in record is locked',
    'firmware-unlisted': 'built-in item list could not be checked',
    'has-atoms': 'cannot change because sub-items exist',
    'has-properties': 'cannot change because fields exist',
    'invalid-body': 'request details are not valid',
    'invalid-fields': 'note details did not match the category rules',
    'invalid-input': 'one of the inputs is not valid',
    'key-in-use': 'that name is already used',
    'load-bearing': 'the brain relies on this item',
    'made-elsewhere': 'a different action looks after that kind of item',
    'marked-field': 'this field is managed separately',
    'missing-input': 'a required input was missing',
    'name-in-use': 'that name is already in use',
    'no-free-address': 'could not pick a free address',
    'no-primary-property': 'that category has no main field',
    'no-schema': 'that category has no field rules',
    'no-section': 'that note has no section for this category',
    'no-superset': 'that category is missing its main group',
    'not-a-set': 'the chosen group is not a list',
    'not-an-element': 'that item does not belong to the category',
    'not-in-class-thread': 'that group does not belong to the category',
    'not-in-schema': 'the category rules do not include that field',
    'not-installed': 'built-in rules are not installed yet',
    'not-its-concept': 'that item belongs to another category',
    'not-own-concept': 'that category belongs to another source',
    'not-own-node': 'that item belongs to another source',
    'not-wrapped': 'that item cannot be updated this way',
    'nothing-to-change': 'the request did not say what to change',
    'person-node': 'person profiles cannot be edited this way',
    'placeholder-node': 'placeholder items cannot be edited yet',
    'reserved-key': 'that identifier is reserved',
    'reserved-type': 'that link type is reserved',
    'retired-concept': 'a newer version retired that category, so it takes nothing new',
    'schema-too-large': 'the field rules are too large',
    'sign-in-required': 'the server needs to reconnect to the brain',
    'tag-node': 'tag items cannot be edited directly',
    'tangled-tree': 'field hierarchy has a conflict',
    'undeclared-type': 'that link type does not exist',
    'unknown-concept': 'that category was not found',
    'unknown-input': 'an unrecognized input was sent',
    'unknown-node': 'that note was not found',
    'unknown-property': 'that field was not found',
    'unreadable-json': 'saved note details could not be read',
    'unreadable-schema': 'category rules could not be read',
    'format-in-use': 'other items name this one by a field this change would break',
    'value-in-use': 'other items still use the old value',
    'value-missing': 'a value other items may point to would be left empty',
    'value-taken': 'another item already has this value',
    'value-not-allowed': 'that value is not allowed here',
    'wrong-content-type': 'unexpected request format',
  };
  assert(pwMod.ERROR_CODE_LABELS && typeof pwMod.ERROR_CODE_LABELS === 'object',
    'plain-words.js must export ERROR_CODE_LABELS');
  const actualKeys = Object.keys(pwMod.ERROR_CODE_LABELS).sort();
  const expectedKeys = Object.keys(EXPECTED_ERROR_LABELS).sort();
  assert(show(actualKeys) === show(expectedKeys),
    `ERROR_CODE_LABELS keys must match expected table exactly; extra=${show(actualKeys.filter((k) => !EXPECTED_ERROR_LABELS[k]))} missing=${show(expectedKeys.filter((k) => !pwMod.ERROR_CODE_LABELS[k]))}`);
  const BANNED_PLAIN = /\b(nostr|keys?|sign\w*|grants?|scopes?|concepts?|nip-?98|pubkeys?)\b/i;
  for (const [code, expectedText] of Object.entries(EXPECTED_ERROR_LABELS)) {
    const got = pwMod.formatErrorCodePlain(code);
    assert(got === expectedText, `plain label for ${code} mismatch: want ${show(expectedText)}, got ${show(got)}`);
    assert(!BANNED_PLAIN.test(got), `plain label for ${code} must contain no jargon: ${show(got)}`);
  }
  assert(!/brain refused/i.test(pwMod.formatErrorCodePlain('write-refused'))
    && !/brain refused/i.test(pwMod.formatErrorCodePlain('http-redirect')),
  'write-refused and http-redirect must not say the brain refused');

  const { loadOperations } = require(path.join(ROOT, 'src/operations'));
  const { operations: realCatalogOps } = loadOperations();
  for (const full of phasesMod.HTTP_WRITE_PHASES['phase-2']) {
    const [g, n] = full.split(' ');
    const opDef = realCatalogOps.find((o) => o.group === g && o.name === n);
    assert(opDef, `expected real catalog op for ${full}`);
    for (const r of opDef.refusals || []) {
      assert(Object.prototype.hasOwnProperty.call(pwMod.ERROR_CODE_LABELS, r.code),
        `catalog refusal code '${r.code}' on ${full} is missing from ERROR_CODE_LABELS`);
    }
  }
  const serverSrc = fs.readFileSync(path.join(MCP_DIR, 'src/server.js'), 'utf8');
  const recordedServerCodes = new Set([
    'write-refused', 'http-redirect', 'firmware-locked', 'firmware-install-running', 'firmware-check-unavailable',
    'caller-role-not-allowed', 'caller-role-unavailable', 'not-sent', 'outcome-unknown', 'audit-unavailable',
    'instance-unavailable', 'rate-limited', 'input-not-allowed', 'invalid-input-type', 'unknown-input',
  ]);
  for (const m of serverSrc.matchAll(/(?:errorCode:\s*|recordLocalRefusal\()['"]([a-z0-9-]+)['"]/g)) {
    recordedServerCodes.add(m[1]);
  }
  for (const code of recordedServerCodes) {
    assert(Object.prototype.hasOwnProperty.call(pwMod.ERROR_CODE_LABELS, code),
      `server-recorded errorCode '${code}' is missing from ERROR_CODE_LABELS`);
  }

  // 2. Follow EVERY next-step instruction on pairing link page, pairing start page, and owner page (plus router 413 & parse errors).
  const auditPath = path.join(tmp('tapestry-mcp-op6-audit-'), 'mcp-oauth.json.writes.jsonl');
  const damagedSecret = 'SECRET_DAMAGED_LINE_PAYLOAD_999';
  fs.writeFileSync(auditPath, [
    JSON.stringify({ at: '2026-12-23T02:00:00.000Z', grantId: 'grant_op6', clientId: 'c1', clientName: 'Bot', operation: 'graph create-element', outcome: 'created', changeId: 'chg-op6', ok: true }),
    `{"broken": true, "secret": "${damagedSecret}"`,
  ].join(NL) + NL, { mode: 0o600 });

  const mcp = await startMcpHttp(baseEnv({
    TAPESTRY_MCP_WEB_PAIRING: 'on',
    TAPESTRY_MCP_OWNER_PAGE: 'on',
    TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath,
    TAPESTRY_MCP_RATE_LIMITS: 'pair_start=200,pair=200,owner=200,register=50,authorize=50,token=50',
  }));
  try {
    // 2a. Pairing start page (/oauth/pair/start): every verifyPairingSignature error tells owner to reload or open /oauth/pair/start,
    //     and following that instruction (GET /oauth/pair/start -> POST /oauth/pair/start) yields a working 200 pairing link!
    const buildRaw = (acct, url, rawBody, content, overrides = {}) => {
      const ev = signApproval(acct, { url, body: rawBody, content });
      const merged = { ...ev, ...overrides };
      if (overrides.reSign) {
        const draft = {
          kind: merged.kind,
          created_at: merged.created_at,
          tags: merged.tags,
          content: merged.content,
        };
        return NT.finalizeEvent(draft, acct.sk);
      }
      return merged;
    };
    const startChecks = [
      ['start missing auth', () => ({ auth: '' }), /reload this page/i],
      ['start bad kind', () => ({ event: { kind: 1 } }), /reload this page/i],
      ['start challenge tag', (url, rawBody, content) => ({ rawEvent: buildRaw(OWNER, url, rawBody, content, { tags: [['u', url], ['method', 'POST'], ['payload', crypto.createHash('sha256').update(rawBody).digest('hex')], ['challenge', 'x']], reSign: true }) }), /reload this page/i],
      ['start wrong url', () => ({ event: { u: `${mcp.origin}/oauth/other` } }), /\/oauth\/pair\/start|open this page/i],
      ['start wrong method', () => ({ event: { method: 'GET' } }), /reload this page/i],
      ['start wrong payload', () => ({ signedBody: '{"tampered":1}' }), /reload this page/i],
      ['start wrong content', (_u, _b, content) => ({ content: `${content} extra` }), /reload this page/i],
      ['start late confirmation', () => ({ event: { created_at: Math.floor(Date.now() / 1000) - 120 } }), /reload this page/i],
      ['start malformed details', (url, rawBody, content) => ({ rawEvent: { ...signApproval(OWNER, { url, body: rawBody, content }), id: 'not-hex' } }), /reload this page/i],
      ['start failed check', (url, rawBody, content) => { const ev = signApproval(OWNER, { url, body: rawBody, content }); return { rawEvent: { ...ev, sig: (ev.sig[0] === '0' ? '1' : '0') + ev.sig.slice(1) } }; }, /reload this page/i],
      ['start wrong challenge', () => ({ bodyMerge: { challenge: 'f'.repeat(64) } }), /reload this page/i],
      ['start wrong account', () => ({ acct: STRANGER }), /switch to the owner account.*reload this page/i],
    ];
    let issuedLink = null;
    for (const [label, makeOpts, expectedRe] of startChecks) {
      const sp = await openWebPairStart(mcp.origin);
      const rawBody = JSON.stringify(sp.data.body);
      const opts = makeOpts(sp.data.url, rawBody, sp.data.content);
      const res = await submitWebPairStart(mcp.origin, sp, opts.acct || OWNER, opts);
      assert(res.status === 400 || res.status === 403, `${label} expected 400/403; got ${show(res)}`);
      assert(expectedRe.test(res.json && res.json.error_description || ''),
        `${label}: expected ${expectedRe}; got ${show(res.json)}`);
    }
    // Follow start-page instruction: reload /oauth/pair/start -> 200 -> submit -> 200!
    const spReloaded = await openWebPairStart(mcp.origin);
    assert(spReloaded.status === 200, 'reloading /oauth/pair/start must return 200');
    const spOk = await submitWebPairStart(mcp.origin, spReloaded, OWNER);
    assert(spOk.status === 200 && spOk.json && spOk.json.url && spOk.json.code, `reloaded start submit must succeed 200; got ${show(spOk)}`);
    issuedLink = spOk.json;

    // 2b. Pairing link page (/oauth/pair): EVERY verifyPairingSignature error MUST say to open the original pairing link again (NEVER "Reload this page"),
    //     and following that instruction (re-opening issuedLink.url -> 200 -> submit -> 200) actually pairs the browser!
    const pairLinkChecks = [
      ['pair missing auth', () => ({ auth: '' })],
      ['pair bad kind', () => ({ event: { kind: 1 } })],
      ['pair challenge tag', (url, rawBody, content) => ({ rawEvent: buildRaw(OWNER, url, rawBody, content, { tags: [['u', url], ['method', 'POST'], ['payload', crypto.createHash('sha256').update(rawBody).digest('hex')], ['challenge', 'x']], reSign: true }) })],
      ['pair wrong url', () => ({ event: { u: `${mcp.origin}/oauth/other` } })],
      ['pair wrong method', () => ({ event: { method: 'GET' } })],
      ['pair wrong payload', () => ({ signedBody: '{"tampered":1}' })],
      ['pair wrong content', (_u, _b, content) => ({ content: `${content} extra` })],
      ['pair late confirmation', () => ({ event: { created_at: Math.floor(Date.now() / 1000) - 120 } })],
      ['pair malformed details', (url, rawBody, content) => ({ rawEvent: { ...signApproval(OWNER, { url, body: rawBody, content }), id: 'not-hex' } })],
      ['pair failed check', (url, rawBody, content) => { const ev = signApproval(OWNER, { url, body: rawBody, content }); return { rawEvent: { ...ev, sig: (ev.sig[0] === '0' ? '1' : '0') + ev.sig.slice(1) } }; }],
      ['pair wrong challenge', () => ({ bodyMerge: { challenge: 'f'.repeat(64) } })],
      ['pair wrong account', () => ({ acct: STRANGER })],
    ];
    for (const [label, makeOpts] of pairLinkChecks) {
      const pp = await openPairPage(issuedLink.url);
      assert(pp.status === 200, `${label}: opening original pairing link must return 200`);
      const bodyObj = { ...pp.data.body, pairing_code: issuedLink.code };
      const rawBody = JSON.stringify(bodyObj);
      const opts = makeOpts(pp.data.url, rawBody, pp.data.content);
      const res = await submitPair(mcp.origin, pp, opts.acct || OWNER, { code: issuedLink.code, ...opts });
      assert(res.status === 400 || res.status === 403, `${label}: expected 400/403; got ${show(res)}`);
      const desc = (res.json && res.json.error_description) || '';
      assert(/open your original pairing link/i.test(desc) && !/reload this page/i.test(desc),
        `${label}: pairing link page must say to open original pairing link again (never "Reload this page"); got ${show(desc)}`);
      if (label === 'pair wrong account') {
        assert(/switch to the owner account/i.test(desc), `pair wrong account must mention switching account; got ${show(desc)}`);
      }
    }
    // Follow pairing-link instruction: re-open issuedLink.url -> 200 -> pair cleanly -> 200!
    const ppReopened = await openPairPage(issuedLink.url);
    assert(ppReopened.status === 200, 're-opening original pairing link after errors must succeed 200');
    const ppOk = await submitPair(mcp.origin, ppReopened, OWNER, { code: issuedLink.code });
    assert(ppOk.status === 200 && ppOk.cookie, `pairing after re-opening original link must succeed 200; got ${show(ppOk)}`);

    // 2c. Owner page next steps: every owner-auth.js message, owner-page.js fallback/not-found message, and router.js
    //     413/parse error says "Reload this page and try again" (or "reload this page"), and reloading /oauth/owner works.
    const regOp6 = await registerClient(mcp.origin, { client_name: 'OP6 Bot' });
    await directAuthorizeAndExchange(mcp.origin, { clientId: regOp6.data.client_id, pairCookie: ppOk.cookie });

    // Router 413 body too large + both "Could not parse request submission" (malformed JSON & array JSON)
    const r413 = await fetch(`${mcp.origin}/oauth/owner/view`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: JSON.stringify({ pad: 'x'.repeat(20000) }),
    });
    const r413Json = await r413.json();
    assert(r413.status === 413 && /Reload this page and try again\./.test(r413Json.error_description || ''),
      `owner router 413 must include "Reload this page and try again."; got ${show(r413Json)}`);
    const rBadJson = await fetch(`${mcp.origin}/oauth/owner/view`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: '{not-json',
    });
    const rBadJsonOut = await rBadJson.json();
    assert(rBadJson.status === 400 && /Reload this page and try again\./.test(rBadJsonOut.error_description || ''),
      `owner router parse error (bad JSON) must include "Reload this page and try again."; got ${show(rBadJsonOut)}`);
    const rArrJson = await fetch(`${mcp.origin}/oauth/owner/view`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: mcp.origin }, body: '[1,2,3]',
    });
    const rArrJsonOut = await rArrJson.json();
    assert(rArrJson.status === 400 && /Reload this page and try again\./.test(rArrJsonOut.error_description || ''),
      `owner router parse error (array JSON) must include "Reload this page and try again."; got ${show(rArrJsonOut)}`);

    // owner-auth.js remaining checks (missing confirmation, challenge tag, malformed details, wrong item, wrong account)
    const ownerAuthChecks = [
      ['owner missing confirmation', () => ({ auth: '' })],
      ['owner challenge tag', (url, rawBody, content) => ({ rawEvent: buildRaw(OWNER, url, rawBody, content, { tags: [['u', url], ['method', 'POST'], ['payload', crypto.createHash('sha256').update(rawBody).digest('hex')], ['challenge', 'x']], reSign: true }) })],
      ['owner malformed details', (url, rawBody, content) => ({ rawEvent: { ...signApproval(OWNER, { url, body: rawBody, content }), id: 'short' } })],
      ['owner wrong account', () => ({ acct: STRANGER })],
    ];
    for (const [label, makeOpts] of ownerAuthChecks) {
      const opg = await openOwnerPage(mcp.origin);
      const rawBody = JSON.stringify(opg.data.body);
      const opts = makeOpts(opg.data.url, rawBody, opg.data.content);
      const res = await submitOwnerView(mcp.origin, opg, opts.acct || OWNER, opts);
      assert(res.status === 400 || res.status === 403, `${label} expected 400/403; got ${show(res)}`);
      assert(/reload this page/i.test((res.json && res.json.error_description) || ''),
        `${label}: must tell owner to reload this page; got ${show(res.json)}`);
    }
    // Wrong item on removal + wrong account on removal
    const opgForRem = await openOwnerPage(mcp.origin);
    const viewForRem = await submitOwnerView(mcp.origin, opgForRem, OWNER);
    assert(viewForRem.status === 200, 'view for removal next-step checks');
    const wrongItemRes = await submitOwnerAction(mcp.origin, viewForRem.json.approvals[0].end_action, viewForRem.cookie, OWNER, {
      bodyMerge: { target_id: 'grant_wrong_item' },
    });
    assert(wrongItemRes.status === 400 && /Reload this page and try again\./.test(wrongItemRes.json.error_description || ''),
      `owner wrong item must include "Reload this page and try again."; got ${show(wrongItemRes.json)}`);
    const opgForWrongAcct = await openOwnerPage(mcp.origin);
    const viewForWrongAcct = await submitOwnerView(mcp.origin, opgForWrongAcct, OWNER);
    const remWrongAcct = await submitOwnerAction(mcp.origin, viewForWrongAcct.json.approvals[0].end_action, viewForWrongAcct.cookie, STRANGER);
    assert(remWrongAcct.status === 403 && /switch to the owner account/i.test(remWrongAcct.json.error_description || '')
      && /reload this page/i.test(remWrongAcct.json.error_description || ''),
    `removal wrong account must tell owner to switch account and reload this page; got ${show(remWrongAcct.json)}`);

    // owner-page.js unverified fallback, browser not found, and access not found messages
    const { createOwnerPageService } = await import('../clients/mcp/src/oauth/owner-page.js');
    const nullAuthSvc = createOwnerPageService({
      ownerView: {
        async listPairedBrowsers() { return [{ id: 'browser_nf', state: 'active', label: 'NF', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokePairedBrowser() { return { ok: false, reason: 'unknown' }; },
        async listGrants() { return [{ id: 'grant_nf', state: 'active', client_id: 'c', client_name: 'NFBot', writes: 'off', created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z' }]; },
        async revokeGrant() { return { ok: false, reason: 'unknown' }; },
        async listWrites() { return { entries: [], malformed: [] }; },
      },
      ownerAuth: {
        browserConfirmScript: () => 'async function confirmOwnerAction() { return { res: { ok: true }, out: {} }; }',
        async verifyOwnerAction({ authorizationHeader }) { return authorizationHeader === 'ALLOW' ? { ok: true, pubkey: OWNER.pubkey } : null; },
      },
      issuer: 'https://op6nf.example.test',
    });
    const nfPg1 = nullAuthSvc.openOwnerPage();
    const nfB1 = { request_id: nfPg1.entry.requestId, csrf: nfPg1.entry.csrf, challenge: nfPg1.entry.challenge, view_token: nfPg1.entry.viewToken };
    const viewNullRes = await nullAuthSvc.completeOwnerView({ headers: new Headers({ origin: 'https://op6nf.example.test', cookie: nfPg1.setCsrfCookie.split(';')[0], authorization: 'DENY' }) }, JSON.stringify(nfB1), nfB1);
    assert(viewNullRes.status === 400 && /Reload this page and try again\./.test(viewNullRes.description || ''),
      `owner-page fallback view error must include "Reload this page and try again."; got ${show(viewNullRes)}`);
    const viewAllowRes = await nullAuthSvc.completeOwnerView({ headers: new Headers({ origin: 'https://op6nf.example.test', cookie: nfPg1.setCsrfCookie.split(';')[0], authorization: 'ALLOW' }) }, JSON.stringify(nfB1), nfB1);
    const nfActCookie = viewAllowRes.setCsrfCookie.split(';')[0];
    const bActNf = viewAllowRes.data.browsers[0].remove_action;
    const gActNf = viewAllowRes.data.approvals[0].end_action;
    const remNullRes = await nullAuthSvc.completeRemoveBrowser({ headers: new Headers({ origin: 'https://op6nf.example.test', cookie: nfActCookie, authorization: 'DENY' }) }, JSON.stringify(bActNf), bActNf);
    assert(remNullRes.status === 400 && /Reload this page and try again\./.test(remNullRes.description || ''),
      `owner-page fallback removal error must include "Reload this page and try again."; got ${show(remNullRes)}`);
    const nfPg2 = nullAuthSvc.openOwnerPage();
    const nfB2 = { request_id: nfPg2.entry.requestId, csrf: nfPg2.entry.csrf, challenge: nfPg2.entry.challenge, view_token: nfPg2.entry.viewToken };
    const viewAllow2 = await nullAuthSvc.completeOwnerView({ headers: new Headers({ origin: 'https://op6nf.example.test', cookie: nfPg2.setCsrfCookie.split(';')[0], authorization: 'ALLOW' }) }, JSON.stringify(nfB2), nfB2);
    const nfActCookie2 = viewAllow2.setCsrfCookie.split(';')[0];
    const bNotFoundRes = await nullAuthSvc.completeRemoveBrowser({ headers: new Headers({ origin: 'https://op6nf.example.test', cookie: nfActCookie2, authorization: 'ALLOW' }) }, JSON.stringify(viewAllow2.data.browsers[0].remove_action), viewAllow2.data.browsers[0].remove_action);
    assert(bNotFoundRes.status === 404 && /Reload this page and try again\./.test(bNotFoundRes.description || ''),
      `owner-page browser not found must include "Reload this page and try again."; got ${show(bNotFoundRes)}`);
    const gNotFoundRes = await nullAuthSvc.completeEndApproval({ headers: new Headers({ origin: 'https://op6nf.example.test', cookie: nfActCookie2, authorization: 'ALLOW' }) }, JSON.stringify(viewAllow2.data.approvals[0].end_action), viewAllow2.data.approvals[0].end_action);
    assert(gNotFoundRes.status === 404 && /Reload this page and try again\./.test(gNotFoundRes.description || ''),
      `owner-page access not found must include "Reload this page and try again."; got ${show(gNotFoundRes)}`);

    // Follow owner-page instruction: reload /oauth/owner -> 200 -> view -> 200 -> end approval -> 200!
    const reloadedOwnerPg = await openOwnerPage(mcp.origin);
    assert(reloadedOwnerPg.status === 200, 'reloading /oauth/owner must return 200');
    const reloadedOwnerView = await submitOwnerView(mcp.origin, reloadedOwnerPg, OWNER);
    assert(reloadedOwnerView.status === 200 && reloadedOwnerView.json.approvals.length === 1,
      `reloaded /oauth/owner view must succeed 200; got ${show(reloadedOwnerView)}`);

    // 3. A damaged write-record line sends ONLY its 1-based line number ({ line: 2 }) and never the line's text.
    assert(Array.isArray(reloadedOwnerView.json.writes.malformed) && reloadedOwnerView.json.writes.malformed.length === 1,
      `expected 1 malformed entry; got ${show(reloadedOwnerView.json.writes.malformed)}`);
    const malEntry = reloadedOwnerView.json.writes.malformed[0];
    assert(show(Object.keys(malEntry)) === show(['line']) && malEntry.line === 2,
      `malformed entry must hold ONLY { line: 2 }; got ${show(malEntry)}`);
    assert(!JSON.stringify(reloadedOwnerView.json).includes(damagedSecret),
      'owner view JSON must never include damaged line content');
    const renderedDmg = await renderOwnerPageInFakeDom(reloadedOwnerPg.html, { viewPayload: reloadedOwnerView.json });
    assert(!renderedDmg.writesWarnText.includes(damagedSecret) && !renderedDmg.writesText.includes(damagedSecret),
      'rendered owner page must never display damaged line content');

    const endOk = await submitOwnerAction(mcp.origin, reloadedOwnerView.json.approvals[0].end_action, reloadedOwnerView.cookie, OWNER);
    assert(endOk.status === 200 && endOk.json.ended === true, `following reload instruction must let owner end access cleanly; got ${show(endOk)}`);

    // 4. Owner page inline script renders clickable <a href="/oauth/owner"> link inside status errors.
    const errDom = await renderOwnerPageInFakeDom(reloadedOwnerPg.html, {
      viewResponse: {
        ok: false,
        status: 403,
        body: { error_description: "This request must be submitted from this server's own management page. Open /oauth/owner and try again." },
      },
    });
    assert(errDom.statusLinks.some((l) => l.href === '/oauth/owner' && l.text === '/oauth/owner'),
      `owner page script must render clickable /oauth/owner link in status errors; got ${show(errDom.statusLinks)} text=${show(errDom.statusText)}`);

    // 5. Single-view action button ceiling at 2048 evicts buttons beyond 2048 so memory stays bounded.
    const capSvc = createOwnerPageService({
      ownerView: {
        async listPairedBrowsers() { return []; },
        async revokePairedBrowser() { return { ok: true }; },
        async listGrants() {
          return Array.from({ length: 2100 }, (_, i) => ({
            id: `grant_cap_${i}`, state: 'active', client_id: `c${i}`, client_name: `Bot ${i}`, writes: 'off',
            created_at: '2026-12-22T00:00:00.000Z', last_used_at: '2026-12-22T00:00:00.000Z', expires_at: '2027-01-22T00:00:00.000Z',
          }));
        },
        async revokeGrant() { return { ok: true }; },
        async listWrites() { return { entries: [], malformed: [] }; },
      },
      ownerAuth: {
        browserConfirmScript: () => 'async function confirmOwnerAction() { return { res: { ok: true }, out: {} }; }',
        async verifyOwnerAction() { return { ok: true, pubkey: OWNER.pubkey }; },
      },
      issuer: 'https://cap2048.example.test',
    });
    const capPg = capSvc.openOwnerPage();
    const capBody = { request_id: capPg.entry.requestId, csrf: capPg.entry.csrf, challenge: capPg.entry.challenge, view_token: capPg.entry.viewToken };
    const capView = await capSvc.completeOwnerView(
      { headers: new Headers({ origin: 'https://cap2048.example.test', cookie: capPg.setCsrfCookie.split(';')[0] }) },
      JSON.stringify(capBody),
      capBody,
    );
    assert(capView.ok && capView.data.approvals.length === 2100, '2100-approval view must succeed');
    const liveIds = capView.data.approvals.filter((a) => Boolean(capSvc.peekLiveActionSessionId(a.end_action.request_id)));
    assert(liveIds.length === 2048, `single-view action ceiling must hold at 2048 live buttons; got ${liveIds.length}`);
    assert(!capSvc.peekLiveActionSessionId(capView.data.approvals[0].end_action.request_id)
      && !capSvc.peekLiveActionSessionId(capView.data.approvals[51].end_action.request_id)
      && Boolean(capSvc.peekLiveActionSessionId(capView.data.approvals[52].end_action.request_id))
      && Boolean(capSvc.peekLiveActionSessionId(capView.data.approvals[2099].end_action.request_id)),
    'buttons 0..51 must be evicted under 2048 cap while buttons 52..2099 stay live');
  } finally {
    await mcp.close();
  }
});

test('HW17: undeclared write answers (500/502/503/504/520/524/408 JSON, 200 without success: true, undeclared 4xx) are recorded and told as unknown, declared refusals stay refused, and post-send network drops are unknown while pre-send failures are not-sent', async () => {
  const instanceMod = require(path.join(ROOT, 'clients/cli/src/instance.js'));
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);

  // Part A: across ALL SEVEN HTTP writes, undeclared JSON responses (500 failed, 500 bare, 502, 503, 504, 520, 524, 408,
  // undeclared 400, and 200 `{}` without `success: true`) are recorded as unknown and returned as outcome-unknown hiding
  // internal URL and upstream body; declared refusals (503 instance-busy, 400 invalid-fields) stay refused.
  let nextResp = { status: 200, body: { success: true, data: { outcome: 'created', change: { id: 'chg-ok', at: '2026-12-23T00:00:00.000Z' } } } };
  const sevenOps = [
    {
      group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/create-concept', summary: 'C', description: 'C',
      inputs: { name: { schema: { type: 'string' }, required: true } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'C', description: 'C',
      inputs: { concept: { schema: { type: 'string' }, required: true }, name: { schema: { type: 'string' }, required: true } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'add-relationship', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/add-relationship', summary: 'C', description: 'C',
      inputs: { from: { schema: { type: 'string' }, required: true }, to: { schema: { type: 'string' }, required: true }, type: { schema: { type: 'string' }, required: true } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/update-node', summary: 'C', description: 'C',
      inputs: { node: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'add-to-concept', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/add-to-concept', summary: 'C', description: 'C',
      inputs: { node: { schema: { type: 'string' }, required: true }, concept: { schema: { type: 'string' }, required: true } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'add-property', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/add-property', summary: 'C', description: 'C',
      inputs: { concept: { schema: { type: 'string' }, required: true }, name: { schema: { type: 'string' }, required: true }, type: { schema: { type: 'string' }, required: true } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'update-property', kind: 'write', access: 'owner-and-admins',
      method: 'POST', route: '/api/tapestry/graph/update-property', summary: 'C', description: 'C',
      inputs: { property: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
      refusals: [{ status: 400, code: 'invalid-fields', when: 'bad' }, { status: 503, code: 'instance-busy', when: 'busy' }],
    },
    {
      group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
      method: 'GET', route: '/api/tapestry/graph/describe-node', summary: 'R', description: 'R',
      inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
      result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
      refusals: [{ status: 404, code: 'unknown-node', when: 'missing' }],
    },
    {
      group: 'graph', name: 'describe-concept', kind: 'read', access: 'owner-and-admins',
      method: 'GET', route: '/api/tapestry/graph/describe-concept', summary: 'R', description: 'R',
      inputs: { concept: { schema: { type: 'string' }, required: true } },
      result: { schema: { type: 'object', properties: { concept: { type: 'object' }, firmware: { type: 'boolean' } } } },
      refusals: [{ status: 404, code: 'unknown-concept', when: 'missing' }],
    },
  ];
  const mockSrv = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw17-p; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'hw17-ch' }));
        return;
      }
      if (u.pathname === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw17-s; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (u.pathname === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: sevenOps } }));
        return;
      }
      if (u.pathname === '/api/deploy-safety/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
        return;
      }
      if (u.pathname === '/api/tapestry/graph/describe-node') {
        const k = u.searchParams.get('node') || 'n';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            node: { tapestryKey: k, name: k, address: `39999:${'e'.repeat(64)}:${k}`, kind: 'node', firmware: false },
            fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
            tags: [], concepts: [], conceptsMore: false,
            partOf: k === 'own-p' ? [{ concept: 'own-c', as: 'property' }] : [],
            partOfMore: false,
          },
        }));
        return;
      }
      if (u.pathname === '/api/tapestry/graph/describe-concept') {
        const k = u.searchParams.get('concept') || 'c';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { concept: { conceptHeader: k, key: 'ownConcept' }, firmware: false } }));
        return;
      }
      if (req.method === 'POST' && u.pathname.startsWith('/api/tapestry/graph/')) {
        res.writeHead(nextResp.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(nextResp.body));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });
  await new Promise((r) => mockSrv.listen(0, '127.0.0.1', r));
  const instUrl = `http://127.0.0.1:${mockSrv.address().port}`;
  const storePath = path.join(tmp('tapestry-mcp-hw17-store-'), 'mcp-oauth.json');
  const auditPath = `${storePath}.writes.jsonl`;
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: instUrl,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: storePath,
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
    TAPESTRY_MCP_WRITE_RATE_LIMIT: '100',
  });
  try {
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Outcome Guard Bot' });
    const grant = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    const call = async (name, args, id) => parseToolResult((await mcpRpc(mcp, grant.tokens.access_token, 'tools/call', { name, arguments: args }, id)).rpc);

    const sevenCalls = [
      ['graph_create_concept', { name: 'note' }],
      ['graph_create_element', { concept: 'own-c', name: 'item' }],
      ['graph_add_relationship', { from: 'own-a', to: 'own-b', type: 'CITES' }],
      ['graph_update_node', { node: 'own-a', description: 'hi' }],
      ['graph_add_to_concept', { node: 'own-a', concept: 'own-c' }],
      ['graph_add_property', { concept: 'own-c', name: 'f', type: 'string' }],
      ['graph_update_property', { property: 'own-p', description: 'hi' }],
    ];

    let seq = 1;
    // 1. Every one of the seven writes receiving a 500 JSON `{ success: false, code: 'failed', error: ... }`
    // must be recorded and returned as unknown (never refused, never leaking body or URL).
    for (const [tool, args] of sevenCalls) {
      nextResp = { status: 500, body: { success: false, code: 'failed', error: `SECRET_500_BODY_${tool}` } };
      const r = await call(tool, args, seq++);
      assert(r.isError && r.json && r.json.code === 'outcome-unknown'
        && !String(r.json.error || '').includes(`SECRET_500_BODY_${tool}`)
        && !String(r.json.error || '').includes(instUrl),
      `${tool} on 500 JSON failed must return outcome-unknown without leaking body/URL; got ${show(r)}`);
    }

    // 2. Every undeclared server/proxy/ambiguous JSON answer on a write -> unknown.
    const unknownCases = [
      ['500 bare JSON', 500, { error: 'SECRET_500_BARE' }],
      ['502 JSON', 502, { code: 'bad-gateway', error: 'SECRET_502_JSON' }],
      ['503 undeclared JSON', 503, { code: 'overloaded', error: 'SECRET_503_JSON' }],
      ['504 JSON', 504, { code: 'gateway-timeout', error: 'SECRET_504_JSON' }],
      ['520 JSON', 520, { error: 'SECRET_520_JSON' }],
      ['524 JSON', 524, { error: 'SECRET_524_JSON' }],
      ['408 JSON', 408, { code: 'request-timeout', error: 'SECRET_408_JSON' }],
      ['400 undeclared JSON', 400, { code: 'proxy-rejected', error: 'SECRET_400_UNDECLARED' }],
      ['200 empty object (no success: true)', 200, {}],
    ];
    for (const [label, status, body] of unknownCases) {
      nextResp = { status, body };
      const r = await call('graph_create_element', { concept: 'own-c', name: label }, seq++);
      assert(r.isError && r.json && r.json.code === 'outcome-unknown'
        && !String(r.json.error || '').includes('SECRET_')
        && !String(r.json.error || '').includes(instUrl),
      `${label} must return outcome-unknown without leaking body/URL; got ${show(r)}`);
    }

    // 3. Declared refusals stay refused (no change).
    nextResp = { status: 503, body: { success: false, code: 'instance-busy', error: 'Try later' } };
    const dec503 = await call('graph_create_element', { concept: 'own-c', name: 'busy' }, seq++);
    assert(dec503.isError && dec503.json && dec503.json.code === 'instance-busy',
      `declared 503 instance-busy must stay refused; got ${show(dec503)}`);

    nextResp = { status: 400, body: { success: false, code: 'invalid-fields', error: 'Bad field' } };
    const dec400 = await call('graph_create_element', { concept: 'own-c', name: 'bad' }, seq++);
    assert(dec400.isError && dec400.json && dec400.json.code === 'invalid-fields',
      `declared 400 invalid-fields must stay refused; got ${show(dec400)}`);

    // Check write audit JSON + human text lines: first 16 are unknown ('change not known', never 'no change'), last 2 are refused ('no change').
    const logJson = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath })).out);
    assert(logJson.writes.length === 18, `expected 18 audit entries; got ${logJson.writes.length}`);
    for (let i = 0; i < 16; i += 1) {
      assert(logJson.writes[i].outcome === 'unknown' && logJson.writes[i].ok === false && logJson.writes[i].errorCode === 'outcome-unknown',
        `audit entry ${i} must be unknown/outcome-unknown; got ${show(logJson.writes[i])}`);
    }
    assert(logJson.writes[16].outcome === 'refused' && logJson.writes[16].errorCode === 'instance-busy', 'entry 16 declared 503 refused');
    assert(logJson.writes[17].outcome === 'refused' && logJson.writes[17].errorCode === 'invalid-fields', 'entry 17 declared 400 refused');

    const logText = (await runWritesCli(['list'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath })).out.trim().split('\n').filter(Boolean);
    assert(logText.length === 18, `expected 18 text lines; got ${logText.length}`);
    for (let i = 0; i < 16; i += 1) {
      assert(/\boutcome unknown\b/.test(logText[i]) && /\bchange not known\b/.test(logText[i]) && !/\bno change\b/.test(logText[i]),
        `writes list line ${i} must say outcome unknown + change not known; got: ${logText[i]}`);
    }
    assert(logText[16].includes('refused (instance-busy)') && /\bno change\b/.test(logText[16]), `line 16 declared refusal; got: ${logText[16]}`);
    assert(logText[17].includes('refused (invalid-fields)') && /\bno change\b/.test(logText[17]), `line 17 declared refusal; got: ${logText[17]}`);
    assert(mcp.stderr().includes('SECRET_500_BODY_graph_create_element') && mcp.stderr().includes('SECRET_524_JSON'),
      'server stderr must hold upstream error detail');
  } finally {
    await mcp.close();
    if (typeof mockSrv.closeAllConnections === 'function') mockSrv.closeAllConnections();
    await new Promise((r) => mockSrv.close(r));
  }

  // Part B: pre-send vs post-send network failures in clients/cli/src/instance.js and server.js write audit.
  const origFetch = globalThis.fetch;
  const makeNetErr = (code, syscall) => {
    const cause = new Error(`${syscall || 'net'} ${code}`);
    cause.code = code;
    if (syscall) cause.syscall = syscall;
    const err = new TypeError('fetch failed');
    err.cause = cause;
    return err;
  };
  let sendBehavior = null;
  let postReachedBrain = 0;
  globalThis.fetch = async (url, init) => {
    if (sendBehavior === 'connect-ehostunreach') throw makeNetErr('EHOSTUNREACH', 'connect');
    if (sendBehavior === 'connect-econnrefused') throw makeNetErr('ECONNREFUSED', 'connect');
    if (sendBehavior === 'dns-enotfound') throw makeNetErr('ENOTFOUND', 'getaddrinfo');
    if (sendBehavior === 'read-ehostunreach') {
      postReachedBrain += 1;
      throw makeNetErr('EHOSTUNREACH', 'read');
    }
    if (sendBehavior === 'write-enetunreach') {
      postReachedBrain += 1;
      throw makeNetErr('ENETUNREACH', 'write');
    }
    if (sendBehavior === 'bare-ehostunreach') {
      postReachedBrain += 1;
      throw makeNetErr('EHOSTUNREACH', null);
    }
    if (sendBehavior === 'body-ehostunreach') {
      postReachedBrain += 1;
      return {
        status: 200,
        headers: { get: () => null, getSetCookie: () => [] },
        async text() { throw makeNetErr('EHOSTUNREACH', 'connect'); },
      };
    }
    return origFetch(url, init);
  };
  try {
    for (const mode of ['connect-ehostunreach', 'connect-econnrefused', 'dns-enotfound']) {
      sendBehavior = mode;
      let caught = null;
      try {
        await instanceMod.send('http://127.0.0.1:9', 'POST', '/api/tapestry/graph/create-element', { body: { name: 'a' }, timeout: 5000, version: '0.0.0' });
      } catch (e) { caught = e; }
      assert(caught && caught.transport && caught.transport.requestSent === false,
        `${mode} must classify requestSent=false (not-sent); got ${show(caught && caught.transport)}`);
    }
    for (const mode of ['read-ehostunreach', 'write-enetunreach', 'bare-ehostunreach', 'body-ehostunreach']) {
      sendBehavior = mode;
      let caught = null;
      try {
        await instanceMod.send('http://127.0.0.1:9', 'POST', '/api/tapestry/graph/create-element', { body: { name: 'a' }, timeout: 5000, version: '0.0.0' });
      } catch (e) { caught = e; }
      assert(caught && caught.transport && caught.transport.requestSent === true,
        `${mode} (post-send drop) must classify requestSent=true (unknown); got ${show(caught && caught.transport)}`);
    }

    // End-to-end through createTapestryMcpFactory + audit log: pre-send -> not-sent; post-send -> unknown!
    const netAuditEntries = [];
    const netAudit = {
      preflight() {},
      begin(e) { const id = `w-${netAuditEntries.length + 1}`; netAuditEntries.push({ ...e, writeId: id, outcome: 'unknown', ok: null }); return id; },
      record(e) { netAuditEntries.push(e); },
      list() { return netAuditEntries; },
    };
    const netAuth = { clientId: 'c-net', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_net', clientName: 'NetBot' } };
    const netFactory = serverMod.createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:9',
        async fetchOperations() {
          return {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [{
              group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
              method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'C', description: 'C',
              inputs: { name: { schema: { type: 'string' }, required: true } }, refusals: [],
            }],
          };
        },
        async callOperation(op, inputs) {
          return instanceMod.send('http://127.0.0.1:9', 'POST', op.route, { body: inputs, timeout: 5000, version: '0.0.0' });
        },
      },
      config: {
        policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } },
        writesNote: '',
      },
      getAuth: () => netAuth,
      requireAuth: true,
      writeAudit: netAudit,
      firmwareGuard: { async checkWrite() { return { allow: true }; }, async checkNoFirmwareInstall() { return { allow: true }; } },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
      onWarning: () => {},
      onError: () => {},
    });
    const netHandler = createMcpHandler(netFactory, { onerror: () => {} });
    const callNet = async (mode, id) => {
      sendBehavior = mode;
      const res = await netHandler.fetch(new Request('http://127.0.0.1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: mode } } }),
      }), { authInfo: netAuth });
      return parseToolResult(parseSseOrJson(await res.text()));
    };
    try {
      const preRes = await callNet('connect-ehostunreach', 1);
      assert(preRes.isError && preRes.json && preRes.json.code === 'not-sent' && /nothing changed/i.test(preRes.json.error || ''),
        `connect-stage EHOSTUNREACH must answer not-sent; got ${show(preRes)}`);
      const postRes = await callNet('read-ehostunreach', 2);
      assert(postRes.isError && postRes.json && postRes.json.code === 'outcome-unknown' && /unknown/i.test(postRes.json.error || ''),
        `read-stage EHOSTUNREACH after write left must answer outcome-unknown; got ${show(postRes)}`);
      const recorded = netAuditEntries.filter((e) => e.ok === false);
      assert(recorded.length === 2 && recorded[0].outcome === 'not-sent' && recorded[1].outcome === 'unknown',
        `audit must record [not-sent, unknown]; got ${show(recorded)}`);
    } finally {
      await netHandler.close().catch(() => {});
    }
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('HW18: remaining MCP errors scrub internal addresses, writes before operations list loads are audited, final install check runs after role check before write, factory requires verifyWriteCallerRole, firmwareGuard, and writeAudit, and plain-member check uses structured refusal', async () => {
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const callerRoleMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/caller-role.js')).href);
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);

  // 1. Factory with requireAuth: true and writes !== 'off' must throw if verifyWriteCallerRole, firmwareGuard, or writeAudit is omitted; writes: 'off' starts without them.
  const stubClient = { origin: 'http://127.0.0.1:9', async fetchOperations() { return { operations: [] }; }, async callOperation() { return {}; } };
  const stubAudit = { preflight() {}, begin() { return 'w-stub'; }, record() {}, list() { return { writes: [], damagedLines: [] }; } };
  const stubGuard = { async checkWrite() { return { allow: true }; }, async checkNoFirmwareInstall() { return { allow: true }; } };
  const stubRole = async () => ({ ok: true, role: 'admin' });
  for (const writes of ['phase-1', 'phase-2']) {
    const writeCfg = { policy: { writes, allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' };
    for (const [missingName, opts] of [
      ['verifyWriteCallerRole', { firmwareGuard: stubGuard, writeAudit: stubAudit }],
      ['firmwareGuard', { verifyWriteCallerRole: stubRole, writeAudit: stubAudit }],
      ['writeAudit', { verifyWriteCallerRole: stubRole, firmwareGuard: stubGuard }],
    ]) {
      let err = null;
      try {
        serverMod.createTapestryMcpFactory({ client: stubClient, config: writeCfg, requireAuth: true, onWarning: () => {}, ...opts });
      } catch (e) { err = e; }
      assert(err && new RegExp(missingName, 'i').test(err.message),
        `createTapestryMcpFactory(requireAuth: true, writes: ${writes}) without ${missingName} must throw; got ${show(err)}`);
    }
  }
  const readOnlyFactory = serverMod.createTapestryMcpFactory({
    client: stubClient,
    config: { policy: { writes: 'off', allowedWrites: new Set(), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
    requireAuth: true,
    onWarning: () => {},
  });
  assert(typeof readOnlyFactory === 'function', 'createTapestryMcpFactory(requireAuth: true, writes: off) must start without write guards');

  // 2. verifyAdminWriteRole classifies plain-member 403 via structured fields even if English text changes completely.
  const memberRes = await callerRoleMod.verifyAdminWriteRole({
    async fetchOperations() {
      const e = new Error('Custom localized forbidden text without old phrase');
      e.exit = 1;
      e.callerNotAllowed = true;
      e.httpStatus = 403;
      throw e;
    },
  });
  assert(memberRes.ok === false && memberRes.code === 'caller-role-not-allowed' && memberRes.status === 403,
    `structured 403 plain member must return caller-role-not-allowed regardless of error prose; got ${show(memberRes)}`);

  // 3. Scrubbed errors for tools/list, instance-unavailable (with write audit line!), and call-failed on reads.
  const secretOrigin = 'http://127.0.0.1:41987';
  let listBroken = true;
  const errLogs = [];
  const auditLines = [];
  const auditStub = {
    preflight() {},
    begin(e) { const id = `b-${auditLines.length + 1}`; auditLines.push({ ...e, writeId: id, outcome: 'unknown', ok: null }); return id; },
    record(e) { auditLines.push(e); },
    list() { return auditLines; },
  };
  const auth = { clientId: 'c-scrub', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_scrub', clientName: 'ScrubBot', pubkey: OWNER.pubkey } };
  const scrubFactory = serverMod.createTapestryMcpFactory({
    client: {
      origin: secretOrigin,
      async fetchOperations() {
        if (listBroken) throw new Error(`Couldn't reach ${secretOrigin}: ECONNREFUSED SECRET_OPS_DETAIL`);
        return {
          caller: { role: 'admin', pubkey: ADMIN.pubkey },
          operations: [
            { group: 'graph', name: 'read-thing', kind: 'read', access: 'owner-and-admins', summary: 'R', description: 'R', inputs: {} },
            { group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins', summary: 'W', description: 'W', inputs: { name: { schema: { type: 'string' }, required: true } } },
          ],
        };
      },
      async callOperation() {
        throw new Error(`Couldn't reach ${secretOrigin}: ECONNRESET SECRET_READ_DETAIL`);
      },
    },
    config: { policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
    getAuth: () => auth,
    requireAuth: true,
    writeAudit: auditStub,
    firmwareGuard: stubGuard,
    verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
    onWarning: () => {},
    onError: (e) => errLogs.push(String((e && e.message) || e)),
  });
  const scrubHandler = createMcpHandler(scrubFactory, { onerror: () => {} });
  const rpc = async (method, params, id) => {
    const r = await scrubHandler.fetch(new Request('http://127.0.0.1/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    }), { authInfo: auth });
    return parseSseOrJson(await r.text());
  };
  try {
    // 3a. tools/list failure hides secretOrigin & SECRET_OPS_DETAIL; logs to onError.
    const listErr = await rpc('tools/list', {}, 1);
    const listErrStr = JSON.stringify(listErr);
    assert(listErr && listErr.error, `tools/list failure must return JSON-RPC error; got ${listErrStr}`);
    assert(!listErrStr.includes(secretOrigin) && !listErrStr.includes('SECRET_OPS_DETAIL'),
      `tools/list error must not leak internal origin or detail; got ${listErrStr}`);

    // 3b. Write call while operations list is unloaded: scrubbed instance-unavailable AND recorded in write audit!
    const unavailWrite = parseToolResult(await rpc('tools/call', { name: 'graph_create_element', arguments: { name: 'NoList' } }, 2));
    assert(unavailWrite.isError && unavailWrite.json && unavailWrite.json.code === 'instance-unavailable'
      && !String(unavailWrite.json.error || '').includes(secretOrigin)
      && !String(unavailWrite.json.error || '').includes('SECRET_OPS_DETAIL'),
    `instance-unavailable must scrub origin and upstream error; got ${show(unavailWrite)}`);
    assert(auditLines.length === 1 && auditLines[0].grantId === 'grant_scrub'
      && auditLines[0].operation === 'graph create-element'
      && auditLines[0].errorCode === 'instance-unavailable'
      && auditLines[0].outcome === 'not-sent' && auditLines[0].ok === false,
    `write arriving before operations list loads must leave an audit line; got ${show(auditLines)}`);

    // 3c. Read call failure (call-failed) hides secretOrigin & SECRET_READ_DETAIL; logs to onError.
    listBroken = false;
    const readFail = parseToolResult(await rpc('tools/call', { name: 'graph_read_thing', arguments: {} }, 3));
    assert(readFail.isError && readFail.json && readFail.json.code === 'call-failed'
      && !String(readFail.json.error || '').includes(secretOrigin)
      && !String(readFail.json.error || '').includes('SECRET_READ_DETAIL'),
    `read call-failed must scrub origin and upstream error; got ${show(readFail)}`);
    assert(errLogs.some((m) => m.includes('SECRET_OPS_DETAIL')) && errLogs.some((m) => m.includes('SECRET_READ_DETAIL')),
      `server stderr must hold scrubbed error details; got ${show(errLogs)}`);
  } finally {
    await scrubHandler.close().catch(() => {});
  }

  // 4. Execution order: role check runs after firmwareGuard and auditPreflight, followed by the final install-state check right before writeAudit.begin and client.callOperation.
  const events = [];
  const orderFactory = serverMod.createTapestryMcpFactory({
    client: {
      origin: 'http://127.0.0.1:9',
      async fetchOperations() {
        return {
          caller: { role: 'admin', pubkey: ADMIN.pubkey },
          operations: [{
            group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
            summary: 'U', description: 'U', inputs: { node: { schema: { type: 'string' }, required: true } },
          }],
        };
      },
      async callOperation() {
        events.push('callOperation');
        return { status: 200, json: { success: true, data: { outcome: 'updated', change: { id: 'chg-ord', at: '2026-12-23T00:00:00.000Z' } } } };
      },
    },
    config: { policy: { writes: 'phase-2', allowedWrites: new Set(['graph update-node']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
    getAuth: () => ({ clientId: 'c-ord', scopes: ['mcp', 'mcp:write:phase-2'], extra: { writes: 'phase-2', grantId: 'grant_ord', clientName: 'OrdBot' } }),
    requireAuth: true,
    writeLimiter: { take: () => { events.push('rateLimit'); return { ok: true }; } },
    firmwareGuard: {
      async checkWrite() { events.push('firmwareGuard'); return { allow: true }; },
      async checkNoFirmwareInstall() { events.push('installCheck'); return { allow: true }; },
    },
    verifyWriteCallerRole: async () => { events.push('roleCheck'); return { ok: true, role: 'admin' }; },
    writeAudit: {
      preflight() { events.push('auditPreflight'); },
      begin() { events.push('auditBegin'); return 'w-ord'; },
      record() { events.push('auditRecord'); },
      list() { return []; },
    },
    onWarning: () => {},
    onError: () => {},
  });
  const orderHandler = createMcpHandler(orderFactory, { onerror: () => {} });
  try {
    const orderAuth = { clientId: 'c-ord', scopes: ['mcp', 'mcp:write:phase-2'], extra: { writes: 'phase-2', grantId: 'grant_ord', clientName: 'OrdBot' } };
    const r = await orderHandler.fetch(new Request('http://127.0.0.1/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_update_node', arguments: { node: 'n1' } } }),
    }), { authInfo: orderAuth });
    const out = parseToolResult(parseSseOrJson(await r.text()));
    assert(!out.isError, `ordered write must succeed; got ${show(out)}`);
    assert(show(events) === show(['rateLimit', 'firmwareGuard', 'auditPreflight', 'roleCheck', 'installCheck', 'auditBegin', 'callOperation', 'auditRecord']),
      `installCheck must run strictly after roleCheck right before auditBegin and callOperation; got ${show(events)}`);
  } finally {
    await orderHandler.close().catch(() => {});
  }

  // 5. End-to-end HTTP wire order: GET describe-node -> GET deploy-safety/status -> GET operations (role check) -> GET deploy-safety/status -> POST update-node.
  const wireLog = [];
  const wireSrv = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      const u = new URL(req.url, 'http://127.0.0.1');
      wireLog.push(`${req.method} ${u.pathname}`);
      if (u.pathname === '/api/auth/verify-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw18-p; Path=/' });
        res.end(JSON.stringify({ authorized: true, challenge: 'hw18-ch' }));
        return;
      }
      if (u.pathname === '/api/auth/login-user') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw18-s; Path=/' });
        res.end(JSON.stringify({ success: true }));
        return;
      }
      if (u.pathname === '/api/tapestry/operations') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [
              {
                group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
                method: 'GET', route: '/api/tapestry/graph/describe-node', summary: 'D', description: 'D',
                inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
                result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
                refusals: [{ status: 404, code: 'unknown-node', when: 'missing' }],
              },
              {
                group: 'graph', name: 'describe-concept', kind: 'read', access: 'owner-and-admins',
                method: 'GET', route: '/api/tapestry/graph/describe-concept', summary: 'C', description: 'C',
                inputs: { concept: { schema: { type: 'string' }, required: true } },
                result: { schema: { type: 'object', properties: { concept: { type: 'object' }, firmware: { type: 'boolean' } } } },
                refusals: [{ status: 404, code: 'unknown-concept', when: 'missing' }],
              },
              {
                group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
                method: 'POST', route: '/api/tapestry/graph/update-node', summary: 'U', description: 'U',
                inputs: { node: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
                refusals: [],
              },
            ],
          },
        }));
        return;
      }
      if (u.pathname === '/api/deploy-safety/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
        return;
      }
      if (u.pathname === '/api/tapestry/graph/describe-node') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          data: {
            node: { tapestryKey: 'own-n', name: 'own-n', address: `39999:${'a'.repeat(64)}:own-n`, kind: 'node', firmware: false },
            fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
            tags: [], concepts: [], conceptsMore: false, partOf: [], partOfMore: false,
          },
        }));
        return;
      }
      if (u.pathname === '/api/tapestry/graph/update-node') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: { outcome: 'updated', change: { id: 'chg-wire-1', at: '2026-12-23T00:00:00.000Z' } } }));
        return;
      }
      res.writeHead(404); res.end();
    });
  });
  await new Promise((r) => wireSrv.listen(0, '127.0.0.1', r));
  const wireMcp = await startMcpHttp({
    TAPESTRY_INSTANCE: `http://127.0.0.1:${wireSrv.address().port}`,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_OAUTH_STORE: path.join(tmp('tapestry-mcp-hw18-wire-'), 'mcp-oauth.json'),
    TAPESTRY_MCP_WRITES: 'phase-2',
    TAPESTRY_MCP_HTTP_PHASE_2: 'on',
  });
  try {
    const pair = await pairBrowser(wireMcp);
    const reg = await registerClient(wireMcp.origin, { client_name: 'Wire Order Bot' });
    const g = await directAuthorizeAndExchange(wireMcp.origin, {
      clientId: reg.data.client_id,
      scope: 'mcp mcp:write:phase-1 mcp:write:phase-2 offline_access',
      pairCookie: pair.cookie,
      approvedWrites: 'phase-2',
    });
    await mcpRpc(wireMcp, g.tokens.access_token, 'tools/list', {}, 0);
    const mark = wireLog.length;
    const res = parseToolResult((await mcpRpc(wireMcp, g.tokens.access_token, 'tools/call', {
      name: 'graph_update_node', arguments: { node: 'own-n', description: 'updated' },
    }, 1)).rpc);
    assert(!res.isError, `wire order write must succeed; got ${show(res)}`);
    const seq = wireLog.slice(mark);
    assert(show(seq) === show([
      'GET /api/tapestry/graph/describe-node',
      'GET /api/deploy-safety/status',
      'GET /api/tapestry/operations',
      'GET /api/deploy-safety/status',
      'POST /api/tapestry/graph/update-node',
    ]), `install-state check (GET /api/deploy-safety/status) must be the final request immediately after role check and before POST update-node; got ${show(seq)}`);
  } finally {
    await wireMcp.close();
    if (typeof wireSrv.closeAllConnections === 'function') wireSrv.closeAllConnections();
    await new Promise((r) => wireSrv.close(r));
  }
});

test('HW19: undeclared read errors over HTTP (500 JSON, 502 JSON/HTML, 404 undeclared, wrong-status declared code, 200 success:false) return one plain sentence and log details to server stderr, while declared refusals pass unchanged', async () => {
  let mode = 'declared-404';
  const readOp = {
    group: 'graph',
    name: 'probe-read',
    kind: 'read',
    access: 'owner-and-admins',
    method: 'GET',
    route: '/api/tapestry/graph/probe-read',
    summary: 'Probe read',
    description: 'Probe read',
    inputs: {},
    refusals: [
      { code: 'not-found', status: 404, when: 'Missing item' },
      { code: 'failed', status: 500, when: '500 failed still counts as undeclared' },
    ],
  };
  const mockSrv = http.createServer((req, res) => {
    req.resume();
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/api/auth/verify-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw19-p; Path=/' });
      res.end(JSON.stringify({ authorized: true, challenge: 'hw19-ch' }));
      return;
    }
    if (u.pathname === '/api/auth/login-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw19-s; Path=/' });
      res.end(JSON.stringify({ success: true }));
      return;
    }
    if (u.pathname === '/api/tapestry/operations') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: [readOp] } }));
      return;
    }
    if (u.pathname === '/api/tapestry/graph/probe-read') {
      if (mode === '500-json') {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'failed', error: 'connect ECONNREFUSED 127.0.0.1:7687 HTTP_500_SECRET' }));
        return;
      }
      if (mode === '502-json') {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'upstream 10.9.8.7:7778 HTTP_502_JSON_SECRET' }));
        return;
      }
      if (mode === '502-html') {
        res.writeHead(502, { 'Content-Type': 'text/html' });
        res.end('<html><body>502 Bad Gateway 10.9.8.7:7778 HTTP_502_HTML_SECRET</body></html>');
        return;
      }
      if (mode === '404-undeclared') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'other-404', error: 'HTTP_404_UNDECLARED_SECRET' }));
        return;
      }
      if (mode === '400-wrong-status') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'not-found', error: 'HTTP_WRONG_STATUS_SECRET' }));
        return;
      }
      if (mode === '200-false') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'odd-200', error: 'HTTP_200_FALSE_SECRET' }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, code: 'not-found', error: 'Declared missing over HTTP.' }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, code: 'not-found' }));
  });
  await new Promise((r) => mockSrv.listen(0, '127.0.0.1', r));
  const instOrigin = `http://127.0.0.1:${mockSrv.address().port}`;
  const storePath = path.join(tmp('tapestry-mcp-hw19-store-'), 'mcp-oauth.json');
  let mcp = null;
  try {
    mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: instOrigin,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
    });
    const pair = await pairBrowser(mcp);
    const reg = await registerClient(mcp.origin, { client_name: 'Read Scrub Bot' });
    const g = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id, scope: 'mcp', pairCookie: pair.cookie,
    });
    let id = 1;
    for (const [mName, secret] of [
      ['500-json', 'HTTP_500_SECRET'],
      ['502-json', 'HTTP_502_JSON_SECRET'],
      ['502-html', 'HTTP_502_HTML_SECRET'],
      ['404-undeclared', 'HTTP_404_UNDECLARED_SECRET'],
      ['400-wrong-status', 'HTTP_WRONG_STATUS_SECRET'],
      ['200-false', 'HTTP_200_FALSE_SECRET'],
    ]) {
      mode = mName;
      const rpc = await mcpRpc(mcp, g.tokens.access_token, 'tools/call', { name: 'graph_probe_read', arguments: {} }, id++);
      const parsed = parseToolResult(rpc.rpc);
      assert(parsed.isError === true, `HTTP ${mName}: must be error; got ${show(parsed)}`);
      assert(!parsed.text.includes(secret) && !parsed.text.includes('127.0.0.1:7687') && !parsed.text.includes('10.9.8.7:7778'),
        `HTTP ${mName}: answer must not expose body; got ${show(parsed.text)}`);
      assert(parsed.json && parsed.json.success === false && typeof parsed.json.error === 'string' && parsed.json.error.length > 0,
        `HTTP ${mName}: expected plain error sentence; got ${show(parsed.json)}`);
      assert(mcp.stderr().includes(secret), `HTTP ${mName}: server stderr must log detail ${secret}; got ${show(mcp.stderr())}`);
    }
    mode = 'declared-404';
    const declRpc = await mcpRpc(mcp, g.tokens.access_token, 'tools/call', { name: 'graph_probe_read', arguments: {} }, id++);
    const decl = parseToolResult(declRpc.rpc);
    assert(decl.isError === true && decl.json && decl.json.code === 'not-found' && decl.json.error === 'Declared missing over HTTP.',
      `HTTP declared 404 refusal must pass unchanged; got ${show(decl)}`);
  } finally {
    if (mcp) await mcp.close();
    if (typeof mockSrv.closeAllConnections === 'function') mockSrv.closeAllConnections();
    await new Promise((r) => mockSrv.close(r));
  }
});

test('HW20: throwing firmware guard refuses and audits, unloaded-operations audit lines are bounded, declared status+code / undeclared 429 / mixed connect AggregateError / redirect & 413 outcomes are pinned, and role and guard reads stop at their 15s time limit', async () => {
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const clientMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/client.js')).href);
  const guardMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/firmware-guard.js')).href);
  const callerRoleMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/caller-role.js')).href);
  const instanceMod = require(path.join(ROOT, 'clients/cli/src/instance.js'));
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);

  // 1. Throwing firmware guard refuses with plain firmware-check-unavailable, sends 0 writes, logs raw error, and audits refusal.
  {
    const errLogs = [];
    const auditEntries = [];
    let writesSent = 0;
    const auth = { clientId: 'c-throw', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_throw', clientName: 'ThrowBot', pubkey: OWNER.pubkey } };
    const throwFactory = serverMod.createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:9',
        async fetchOperations() {
          return {
            caller: { role: 'admin', pubkey: ADMIN.pubkey },
            operations: [{
              group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
              method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'C', description: 'C',
              inputs: { name: { schema: { type: 'string' }, required: true } }, refusals: [],
            }],
          };
        },
        async callOperation() {
          writesSent += 1;
          return { status: 200, json: { success: true, data: { outcome: 'created', change: { id: 'chg-nope', at: '2026-12-23T00:00:00.000Z' } } } };
        },
      },
      config: { policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
      getAuth: () => auth,
      requireAuth: true,
      firmwareGuard: {
        async checkWrite() {
          throw new Error('GUARD_INTERNAL_CRASH_127.0.0.1:7687');
        },
        async checkNoFirmwareInstall() { return { allow: true }; },
      },
      writeAudit: {
        preflight() {},
        begin() { return 'w-nope'; },
        record(e) { auditEntries.push(e); },
        list() { return auditEntries; },
      },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
      onWarning: () => {},
      onError: (e) => errLogs.push(String((e && e.message) || e)),
    });
    const handler = createMcpHandler(throwFactory, { onerror: () => {} });
    try {
      const res = await handler.fetch(new Request('http://127.0.0.1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: 'x' } } }),
      }), { authInfo: auth });
      const parsed = parseToolResult(parseSseOrJson(await res.text()));
      assert(parsed.isError && parsed.json && parsed.json.code === 'firmware-check-unavailable',
        `throwing firmware guard must return firmware-check-unavailable; got ${show(parsed)}`);
      assert(!parsed.text.includes('GUARD_INTERNAL_CRASH') && !parsed.text.includes('127.0.0.1:7687') && /nothing changed/i.test(parsed.text),
        `throwing firmware guard must scrub raw error and say nothing changed; got ${show(parsed.text)}`);
      assert(writesSent === 0, `throwing firmware guard must send 0 writes; sent ${writesSent}`);
      assert(auditEntries.length === 1 && auditEntries[0].outcome === 'refused'
        && auditEntries[0].errorCode === 'firmware-check-unavailable' && auditEntries[0].ok === false,
      `throwing firmware guard must leave one refused audit entry; got ${show(auditEntries)}`);
      assert(errLogs.some((m) => m.includes('GUARD_INTERNAL_CRASH_127.0.0.1:7687')),
        `throwing firmware guard must log raw error to onError; got ${show(errLogs)}`);
    } finally {
      await handler.close().catch(() => {});
    }
  }

  // The final install-state check throwing or returning undefined refuses cleanly, sends 0 writes, and records firmware-check-unavailable.
  for (const [label, checkInstallFn, expectLog] of [
    ['throwing final install check', async () => { throw new Error('INSTALL_CHECK_CRASH_127.0.0.1:7687'); }, 'INSTALL_CHECK_CRASH_127.0.0.1:7687'],
    ['undefined final install check', async () => undefined, null],
  ]) {
    let writesSent = 0;
    const auditEntries = [];
    const errLogs = [];
    const auth = { clientId: 'c-inst', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_inst_fail', clientName: 'InstFailBot', pubkey: OWNER.pubkey } };
    const instFailFactory = serverMod.createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:9',
        async fetchOperations() {
          return {
            operations: [{
              group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
              method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'Create', description: 'Create',
              inputs: { name: { schema: { type: 'string' }, required: true } }, refusals: [],
            }],
          };
        },
        async callOperation() {
          writesSent += 1;
          return { status: 200, json: { success: true, data: { outcome: 'created', change: { id: 'chg-nope', at: '2026-12-23T00:00:00.000Z' } } } };
        },
      },
      config: { policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
      getAuth: () => auth,
      requireAuth: true,
      firmwareGuard: {
        async checkWrite() { return { allow: true }; },
        checkNoFirmwareInstall: checkInstallFn,
      },
      writeAudit: {
        preflight() {},
        begin() { return 'w-nope'; },
        record(e) { auditEntries.push(e); },
        list() { return auditEntries; },
      },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
      onWarning: () => {},
      onError: (e) => errLogs.push(String((e && e.message) || e)),
    });
    const handler = createMcpHandler(instFailFactory, { onerror: () => {} });
    try {
      const res = await handler.fetch(new Request('http://127.0.0.1/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: 'x' } } }),
      }), { authInfo: auth });
      const parsed = parseToolResult(parseSseOrJson(await res.text()));
      assert(parsed.isError && parsed.json && parsed.json.code === 'firmware-check-unavailable',
        `${label} must return firmware-check-unavailable; got ${show(parsed)}`);
      assert(!parsed.text.includes('INSTALL_CHECK_CRASH') && !parsed.text.includes('127.0.0.1:7687') && /nothing changed/i.test(parsed.text),
        `${label} must scrub raw error and say nothing changed; got ${show(parsed.text)}`);
      assert(writesSent === 0, `${label} must send 0 writes; sent ${writesSent}`);
      assert(auditEntries.length === 1 && auditEntries[0].outcome === 'refused'
        && auditEntries[0].errorCode === 'firmware-check-unavailable' && auditEntries[0].ok === false,
      `${label} must leave one refused audit entry; got ${show(auditEntries)}`);
      if (expectLog) {
        assert(errLogs.some((m) => m.includes(expectLog)), `${label} must log raw error to onError; got ${show(errLogs)}`);
      }
    } finally {
      await handler.close().catch(() => {});
    }
  }

  // 2. Writes arriving while the operations list is unloaded leave MAX_REFUSED_INPUT_AUDIT_PER_WINDOW (10) lines
  //    per approval: two distinct approvals each leave their own 10 lines (20 total).
  {
    const auditEntries = [];
    const authA = { clientId: 'c-unloaded-a', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_unloaded_cap_a', clientName: 'UnloadedBotA', pubkey: OWNER.pubkey } };
    const authB = { clientId: 'c-unloaded-b', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_unloaded_cap_b', clientName: 'UnloadedBotB', pubkey: OWNER.pubkey } };
    let activeAuth = authA;
    const unloadedFactory = serverMod.createTapestryMcpFactory({
      client: {
        origin: 'http://127.0.0.1:9',
        async fetchOperations() { throw new Error('ECONNREFUSED 127.0.0.1:7778'); },
        async callOperation() { throw new Error('must not reach instance'); },
      },
      config: { policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
      getAuth: () => activeAuth,
      requireAuth: true,
      firmwareGuard: { async checkWrite() { return { allow: true }; }, async checkNoFirmwareInstall() { return { allow: true }; } },
      writeAudit: {
        preflight() {},
        begin() { return 'w-unloaded'; },
        record(e) { auditEntries.push(e); },
        list() { return auditEntries; },
      },
      verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
      onWarning: () => {},
      onError: () => {},
    });
    const handler = createMcpHandler(unloadedFactory, { onerror: () => {} });
    try {
      for (const auth of [authA, authB]) {
        activeAuth = auth;
        for (let i = 0; i < 60; i += 1) {
          const res = await handler.fetch(new Request('http://127.0.0.1/mcp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
            body: JSON.stringify({ jsonrpc: '2.0', id: i + 1, method: 'tools/call', params: { name: 'graph_create_element', arguments: { name: `n${i}` } } }),
          }), { authInfo: auth });
          const parsed = parseToolResult(parseSseOrJson(await res.text()));
          assert(parsed.isError && parsed.json && parsed.json.code === 'instance-unavailable',
            `unloaded write ${i} for ${auth.extra.grantId} must return instance-unavailable; got ${show(parsed)}`);
        }
      }
      const forA = auditEntries.filter((e) => e.grantId === authA.extra.grantId);
      const forB = auditEntries.filter((e) => e.grantId === authB.extra.grantId);
      assert(forA.length === serverMod.MAX_REFUSED_INPUT_AUDIT_PER_WINDOW
        && forB.length === serverMod.MAX_REFUSED_INPUT_AUDIT_PER_WINDOW
        && auditEntries.length === 2 * serverMod.MAX_REFUSED_INPUT_AUDIT_PER_WINDOW,
      `each approval must leave strictly ${serverMod.MAX_REFUSED_INPUT_AUDIT_PER_WINDOW} unloaded-list audit lines (20 total); got A=${forA.length}, B=${forB.length}, total=${auditEntries.length}`);
    } finally {
      await handler.close().catch(() => {});
    }
  }

  // 3. Declared refusal needs BOTH status and code; undeclared 429 is unknown; redirect (302) and 413 stay refused/nothing changed.
  {
    let nextResp = { kind: 'json', status: 200, body: { success: true, data: { outcome: 'created' } } };
    const outcomeSrv = http.createServer((req, res) => {
      req.resume();
      req.on('end', () => {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname === '/api/auth/verify-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw20-p; Path=/' });
          res.end(JSON.stringify({ authorized: true, challenge: 'hw20-ch' }));
          return;
        }
        if (u.pathname === '/api/auth/login-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hw20-s; Path=/' });
          res.end(JSON.stringify({ success: true }));
          return;
        }
        if (u.pathname === '/api/tapestry/operations') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            data: {
              caller: { role: 'admin', pubkey: ADMIN.pubkey },
              operations: [
                {
                  group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
                  method: 'GET', route: '/api/tapestry/graph/describe-node', summary: 'D', description: 'D',
                  inputs: { node: { schema: { type: 'string' }, required: true } },
                  result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
                  refusals: [{ status: 404, code: 'unknown-node', when: 'missing' }],
                },
                {
                  group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
                  method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'C', description: 'C',
                  inputs: { concept: { schema: { type: 'string' }, required: true }, name: { schema: { type: 'string' }, required: true } },
                  refusals: [{ status: 403, code: 'forbidden-target', when: 'Target refused' }],
                },
              ],
            },
          }));
          return;
        }
        if (u.pathname === '/api/deploy-safety/status') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
          return;
        }
        if (u.pathname === '/api/tapestry/graph/create-element') {
          if (nextResp.kind === 'redirect') {
            res.writeHead(302, { Location: 'https://other.example/redirected' });
            res.end();
            return;
          }
          if (nextResp.kind === 'too-large') {
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'payload too large' }));
            return;
          }
          res.writeHead(nextResp.status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(nextResp.body));
          return;
        }
        res.writeHead(404); res.end();
      });
    });
    await new Promise((r) => outcomeSrv.listen(0, '127.0.0.1', r));
    const storePath = path.join(tmp('tapestry-mcp-hw20-outcomes-'), 'mcp-oauth.json');
    const auditPath = `${storePath}.writes.jsonl`;
    const mcp = await startMcpHttp({
      TAPESTRY_INSTANCE: `http://127.0.0.1:${outcomeSrv.address().port}`,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
      TAPESTRY_MCP_OAUTH_STORE: storePath,
      TAPESTRY_MCP_WRITES: 'phase-1',
      TAPESTRY_MCP_WRITE_RATE_LIMIT: '100',
    });
    try {
      const pair = await pairBrowser(mcp);
      const reg = await registerClient(mcp.origin, { client_name: 'Outcome Exact Bot' });
      const g = await directAuthorizeAndExchange(mcp.origin, {
        clientId: reg.data.client_id, scope: 'mcp mcp:write:phase-1 offline_access', pairCookie: pair.cookie, approvedWrites: 'phase-1',
      });
      const callWrite = async (label, id) => parseToolResult((await mcpRpc(mcp, g.tokens.access_token, 'tools/call', {
        name: 'graph_create_element', arguments: { concept: 'c1', name: label },
      }, id)).rpc);

      // 3a. Declared code with WRONG status (404 & 500) -> unknown (NOT refused)
      nextResp = { kind: 'json', status: 404, body: { success: false, code: 'forbidden-target', error: 'SECRET_WRONG_STATUS_404' } };
      const wrong404 = await callWrite('wrong-404', 1);
      assert(wrong404.isError && wrong404.json && wrong404.json.code === 'outcome-unknown' && !wrong404.text.includes('SECRET_WRONG_STATUS_404'),
        `declared code on wrong 404 status must return outcome-unknown; got ${show(wrong404)}`);

      nextResp = { kind: 'json', status: 500, body: { success: false, code: 'forbidden-target', error: 'SECRET_WRONG_STATUS_500' } };
      const wrong500 = await callWrite('wrong-500', 2);
      assert(wrong500.isError && wrong500.json && wrong500.json.code === 'outcome-unknown' && !wrong500.text.includes('SECRET_WRONG_STATUS_500'),
        `declared code on wrong 500 status must return outcome-unknown; got ${show(wrong500)}`);

      // 3b. Declared status with WRONG code (403 other) -> unknown (NOT refused)
      nextResp = { kind: 'json', status: 403, body: { success: false, code: 'other-undeclared', error: 'SECRET_WRONG_CODE_403' } };
      const wrongCode = await callWrite('wrong-code', 3);
      assert(wrongCode.isError && wrongCode.json && wrongCode.json.code === 'outcome-unknown' && !wrongCode.text.includes('SECRET_WRONG_CODE_403'),
        `undeclared code on 403 status must return outcome-unknown; got ${show(wrongCode)}`);

      // 3c. Exact status + code (403 forbidden-target) -> declared refusal
      nextResp = { kind: 'json', status: 403, body: { success: false, code: 'forbidden-target', error: 'Exact declared refusal.' } };
      const exact403 = await callWrite('exact-403', 4);
      assert(exact403.isError && exact403.json && exact403.json.code === 'forbidden-target',
        `exact declared (403, forbidden-target) must stay refused; got ${show(exact403)}`);

      // 3d. Undeclared 429 -> unknown (NOT refused)
      nextResp = { kind: 'json', status: 429, body: { success: false, code: 'rate-limited', error: 'SECRET_UPSTREAM_429' } };
      const raw429 = await callWrite('raw-429', 5);
      assert(raw429.isError && raw429.json && raw429.json.code === 'outcome-unknown' && !raw429.text.includes('SECRET_UPSTREAM_429'),
        `undeclared 429 must return outcome-unknown; got ${show(raw429)}`);

      // 3e. Redirect (302) -> refused, nothing changed (assistant sentence + audit record)
      nextResp = { kind: 'redirect' };
      const redir = await callWrite('redir-302', 6);
      assert(redir.isError && redir.json && redir.json.code === 'http-redirect'
        && /refused/i.test(redir.json.error || '') && /nothing changed/i.test(redir.json.error || ''),
      `302 redirect on write must return http-redirect refused + nothing changed; got ${show(redir)}`);

      // 3f. Too large (413) -> refused, nothing changed (assistant sentence + audit record)
      nextResp = { kind: 'too-large' };
      const tooLarge = await callWrite('too-large-413', 7);
      assert(tooLarge.isError && tooLarge.json && tooLarge.json.code === 'http-413'
        && /refused/i.test(tooLarge.json.error || '') && /nothing changed/i.test(tooLarge.json.error || ''),
      `413 too large on write must return http-413 refused + nothing changed; got ${show(tooLarge)}`);

      const log = JSON.parse((await runWritesCli(['list', '--json'], { TAPESTRY_MCP_WRITE_AUDIT_LOG: auditPath })).out).writes;
      assert(log.length === 7, `expected 7 audit entries; got ${log.length}`);
      assert(log[0].outcome === 'unknown' && log[0].errorCode === 'outcome-unknown', `wrong 404 audit must be unknown; got ${show(log[0])}`);
      assert(log[1].outcome === 'unknown' && log[1].errorCode === 'outcome-unknown', `wrong 500 audit must be unknown; got ${show(log[1])}`);
      assert(log[2].outcome === 'unknown' && log[2].errorCode === 'outcome-unknown', `wrong code audit must be unknown; got ${show(log[2])}`);
      assert(log[3].outcome === 'refused' && log[3].errorCode === 'forbidden-target', `exact 403 audit must be refused; got ${show(log[3])}`);
      assert(log[4].outcome === 'unknown' && log[4].errorCode === 'outcome-unknown', `undeclared 429 audit must be unknown; got ${show(log[4])}`);
      assert(log[5].outcome === 'refused' && log[5].errorCode === 'http-redirect' && log[5].ok === false,
        `302 redirect audit must be refused/http-redirect; got ${show(log[5])}`);
      assert(log[6].outcome === 'refused' && log[6].errorCode === 'http-413' && log[6].ok === false,
        `413 too-large audit must be refused/http-413; got ${show(log[6])}`);

      // Record 0007 explicitly names redirect and 413 as the exception to "only a declared refusal".
      const adr0007 = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/mcp-server/0007-http-writes-phase-1.md'), 'utf8');
      assert(/redirect/i.test(adr0007) && /413/.test(adr0007) && /exception/i.test(adr0007),
        'ADR 0007 must explicitly name redirect and 413 as the exception to only a declared refusal');
    } finally {
      await mcp.close();
      if (typeof outcomeSrv.closeAllConnections === 'function') outcomeSrv.closeAllConnections();
      await new Promise((r) => outcomeSrv.close(r));
    }
  }

  // 4. Mixed AggregateError connection errors: "not-sent" ONLY when EVERY error occurred before send.
  {
    const origFetch = globalThis.fetch;
    const makeSub = (code, syscall) => {
      const e = new Error(`${syscall || 'net'} ${code}`);
      e.code = code;
      if (syscall) e.syscall = syscall;
      return e;
    };
    let aggMode = 'mixed';
    globalThis.fetch = async () => {
      const agg = aggMode === 'mixed'
        ? new AggregateError([makeSub('ECONNREFUSED', 'connect'), makeSub('EHOSTUNREACH', 'read')], 'mixed')
        : new AggregateError([makeSub('ECONNREFUSED', 'connect'), makeSub('ENOTFOUND', 'getaddrinfo')], 'all-pre');
      const err = new TypeError('fetch failed');
      err.cause = agg;
      throw err;
    };
    try {
      aggMode = 'mixed';
      let mixedErr = null;
      try { await instanceMod.send('http://127.0.0.1:9', 'POST', '/api/tapestry/graph/create-element', { body: { name: 'a' }, timeout: 5000, version: '0.0.0' }); } catch (e) { mixedErr = e; }
      assert(mixedErr && mixedErr.transport && mixedErr.transport.requestSent === true,
        `mixed AggregateError (connect + read) must classify requestSent=true (unknown); got ${show(mixedErr && mixedErr.transport)}`);

      aggMode = 'all-pre';
      let preErr = null;
      try { await instanceMod.send('http://127.0.0.1:9', 'POST', '/api/tapestry/graph/create-element', { body: { name: 'a' }, timeout: 5000, version: '0.0.0' }); } catch (e) { preErr = e; }
      assert(preErr && preErr.transport && preErr.transport.requestSent === false,
        `all-pre-send AggregateError (connect + getaddrinfo) must classify requestSent=false (not-sent); got ${show(preErr && preErr.transport)}`);
    } finally {
      globalThis.fetch = origFetch;
    }
  }

  // 5. Real 15-second time limit on role read (verifyAdminWriteRole) AND firmware-guard reads (describe-node + deploy-safety/status),
  // run concurrently in Promise.all against hanging HTTP servers with default TAPESTRY_TIMEOUT=300.
  {
    const raceDeadline = (promise, ms, label) => {
      let timer;
      return Promise.race([
        promise.finally(() => clearTimeout(timer)),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`${label} did not stop within ${ms}ms`)), ms);
          if (typeof timer.unref === 'function') timer.unref();
        }),
      ]);
    };

    const startHangServer = async (hangPath) => {
      let writesReceived = 0;
      let opsCalls = 0;
      const srv = http.createServer((req, res) => {
        req.resume();
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname === '/api/auth/verify-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hang-p; Path=/' });
          res.end(JSON.stringify({ authorized: true, challenge: 'hang-ch' }));
          return;
        }
        if (u.pathname === '/api/auth/login-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hang-s; Path=/' });
          res.end(JSON.stringify({ success: true }));
          return;
        }
        if (u.pathname === hangPath) {
          if (hangPath === '/api/tapestry/operations') {
            opsCalls += 1;
            if (opsCalls >= 1) return; // hang forever
          } else {
            return; // hang forever
          }
        }
        if (u.pathname === '/api/tapestry/operations') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            data: {
              caller: { role: 'admin', pubkey: ADMIN.pubkey },
              operations: [
                {
                  group: 'graph', name: 'describe-node', kind: 'read', access: 'owner-and-admins',
                  method: 'GET', route: '/api/tapestry/graph/describe-node', summary: 'D', description: 'D',
                  inputs: { node: { schema: { type: 'string' }, required: true }, view: { schema: { type: 'string' } } },
                  result: { schema: { type: 'object', properties: { node: { type: 'object', properties: { firmware: { type: 'boolean' } } }, fields: { type: 'object' }, partOf: { type: 'array' } } } },
                  refusals: [{ status: 404, code: 'unknown-node', when: 'missing' }],
                },
                {
                  group: 'graph', name: 'update-node', kind: 'write', access: 'owner-and-admins',
                  method: 'POST', route: '/api/tapestry/graph/update-node', summary: 'U', description: 'U',
                  inputs: { node: { schema: { type: 'string' }, required: true }, description: { schema: { type: 'string' } } },
                  refusals: [],
                },
                {
                  group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins',
                  method: 'POST', route: '/api/tapestry/graph/create-concept', summary: 'C', description: 'C',
                  inputs: { name: { schema: { type: 'string' }, required: true } },
                  refusals: [],
                },
              ],
            },
          }));
          return;
        }
        if (u.pathname === '/api/tapestry/graph/describe-node') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            data: {
              node: { tapestryKey: 'own-n', name: 'own-n', address: `39999:${'a'.repeat(64)}:own-n`, kind: 'node', firmware: false },
              fields: { keptIn: 'json-tag', ownSections: {}, letter: null },
              tags: [], concepts: [], conceptsMore: false, partOf: [], partOfMore: false,
            },
          }));
          return;
        }
        if (req.method === 'POST' && u.pathname.startsWith('/api/tapestry/graph/')) {
          writesReceived += 1;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, data: { outcome: 'updated', change: { id: 'chg-bad', at: '2026-12-23T00:00:00.000Z' } } }));
          return;
        }
        res.writeHead(404); res.end();
      });
      await new Promise((r) => srv.listen(0, '127.0.0.1', r));
      return {
        origin: `http://127.0.0.1:${srv.address().port}`,
        writesReceived: () => writesReceived,
        close: async () => {
          if (typeof srv.closeAllConnections === 'function') srv.closeAllConnections();
          await new Promise((r) => srv.close(r));
        },
      };
    };

    const runHangingGuardWrite = async ({ hangPath, toolName, args, label }) => {
      const srv = await startHangServer(hangPath);
      const auditEntries = [];
      const errLogs = [];
      const client = clientMod.createTapestryClient({
        env: { TAPESTRY_INSTANCE: srv.origin, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE, TAPESTRY_TIMEOUT: '300' },
        io: { err: () => {} },
      });
      const auth = { clientId: 'c-hang', scopes: ['mcp', 'mcp:write:phase-1', 'mcp:write:phase-2'], extra: { writes: 'phase-2', grantId: `grant_${label}`, clientName: 'HangBot', pubkey: OWNER.pubkey } };
      const factory = serverMod.createTapestryMcpFactory({
        client,
        config: { policy: { writes: 'phase-2', allowedWrites: new Set(['graph update-node', 'graph create-concept']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
        getAuth: () => auth,
        requireAuth: true,
        firmwareGuard: guardMod.createHttpFirmwareGuard({ client }),
        writeAudit: {
          preflight() {},
          begin() { return `w-${label}`; },
          record(e) { auditEntries.push(e); },
          list() { return auditEntries; },
        },
        verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
        onWarning: () => {},
        onError: (e) => errLogs.push(String((e && e.message) || e)),
      });
      const handler = createMcpHandler(factory, { onerror: () => {} });
      try {
        // Warm operations list first so timing measures strictly the hanging guard read.
        await handler.fetch(new Request('http://127.0.0.1/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
        }), { authInfo: auth });

        const t0 = Date.now();
        const res = await raceDeadline(
          handler.fetch(new Request('http://127.0.0.1/mcp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: toolName, arguments: args } }),
          }), { authInfo: auth }).then((r) => r.text()),
          19_500,
          label,
        );
        const elapsed = Date.now() - t0;
        const parsed = parseToolResult(parseSseOrJson(res));
        assert(parsed.isError && parsed.json && parsed.json.code === 'firmware-check-unavailable',
          `${label}: hanging guard read must refuse firmware-check-unavailable; got ${show(parsed)}`);
        assert(srv.writesReceived() === 0, `${label}: 0 writes must reach instance; got ${srv.writesReceived()}`);
        assert(auditEntries.length === 1 && auditEntries[0].outcome === 'refused'
          && auditEntries[0].errorCode === 'firmware-check-unavailable' && auditEntries[0].ok === false,
        `${label}: refusal must be recorded in write audit; got ${show(auditEntries)}`);
        assert(elapsed >= 13_000 && elapsed < 19_500, `${label}: expected timeout near 15s; got ${elapsed}ms`);
      } finally {
        await handler.close().catch(() => {});
        await srv.close();
      }
    };

    const runHangingRoleCheck = async () => {
      const srv = await startHangServer('/api/tapestry/operations');
      const client = clientMod.createTapestryClient({
        env: { TAPESTRY_INSTANCE: srv.origin, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE, TAPESTRY_TIMEOUT: '300' },
        io: { err: () => {} },
      });
      try {
        const t0 = Date.now();
        const roleRes = await raceDeadline(callerRoleMod.verifyAdminWriteRole(client), 19_500, 'verifyAdminWriteRole 15s timeout');
        const elapsed = Date.now() - t0;
        assert(roleRes && roleRes.ok === false && roleRes.code === 'caller-role-unavailable',
          `hanging role check must fail caller-role-unavailable; got ${show(roleRes)}`);
        assert(elapsed >= 13_000 && elapsed < 19_500, `role check expected timeout near 15s; got ${elapsed}ms`);
      } finally {
        await srv.close();
      }
    };

    const runHangingFinalInstallCheck = async () => {
      let safetyCount = 0;
      const srv = await startHangServer('/__never__');
      // Custom server: 1st deploy-safety call (inside checkWrite) returns 200 safe; 2nd call (checkNoFirmwareInstall) hangs.
      const customSrv = http.createServer((req, res) => {
        if (req.url === '/api/auth/verify-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hf-p; Path=/' });
          res.end(JSON.stringify({ authorized: true, challenge: 'hf-ch' }));
          return;
        }
        if (req.url === '/api/auth/login-user') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=hf-s; Path=/' });
          res.end(JSON.stringify({ success: true }));
          return;
        }
        if (req.url === '/api/tapestry/operations') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            data: {
              caller: { role: 'admin', pubkey: ADMIN.pubkey },
              operations: [
                { group: 'graph', name: 'create-concept', kind: 'write', access: 'owner-and-admins', method: 'POST', route: '/api/tapestry/graph/create-concept', summary: 'C', description: 'C', inputs: { name: { schema: { type: 'string' }, required: true } }, refusals: [] },
              ],
            },
          }));
          return;
        }
        if (req.url === '/api/deploy-safety/status') {
          safetyCount += 1;
          if (safetyCount === 1) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, safeToDeploy: true, verdict: 'safe', reasons: [], firmware: { installCount: 0, installs: [] } }));
            return;
          }
          // Hang the final install-state read.
          return;
        }
        res.writeHead(404); res.end();
      });
      await new Promise((r) => customSrv.listen(0, '127.0.0.1', r));
      const customOrigin = `http://127.0.0.1:${customSrv.address().port}`;
      const auditEntries = [];
      const client = clientMod.createTapestryClient({
        env: { TAPESTRY_INSTANCE: customOrigin, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE, TAPESTRY_TIMEOUT: '300' },
        io: { err: () => {} },
      });
      const auth = { clientId: 'c-hang-final', scopes: ['mcp', 'mcp:write:phase-1'], extra: { writes: 'phase-1', grantId: 'grant_hang_final', clientName: 'HangFinalBot', pubkey: OWNER.pubkey } };
      const factory = serverMod.createTapestryMcpFactory({
        client,
        config: { policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-concept']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
        getAuth: () => auth,
        requireAuth: true,
        firmwareGuard: guardMod.createHttpFirmwareGuard({ client }),
        writeAudit: { preflight() {}, begin() { return 'w-hang-final'; }, record(e) { auditEntries.push(e); }, list() { return auditEntries; } },
        verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
        onWarning: () => {},
        onError: () => {},
      });
      const handler = createMcpHandler(factory, { onerror: () => {} });
      try {
        await handler.fetch(new Request('http://127.0.0.1/mcp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
        }), { authInfo: auth });
        const t0 = Date.now();
        const res = await raceDeadline(
          handler.fetch(new Request('http://127.0.0.1/mcp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'graph_create_concept', arguments: { name: 'x' } } }),
          }), { authInfo: auth }).then((r) => r.text()),
          19_500,
          'final-install-check-timeout',
        );
        const elapsed = Date.now() - t0;
        const parsed = parseToolResult(parseSseOrJson(res));
        assert(safetyCount >= 2, `expected final install-state check to make a second deploy-safety request; saw ${safetyCount}`);
        assert(parsed.isError && parsed.json && parsed.json.code === 'firmware-check-unavailable',
          `final-install-check-timeout: must refuse firmware-check-unavailable; got ${show(parsed)}`);
        assert(auditEntries.length === 1 && auditEntries[0].errorCode === 'firmware-check-unavailable',
          `final-install-check-timeout: refusal must be audited; got ${show(auditEntries)}`);
        assert(elapsed >= 13_000 && elapsed < 19_500, `final-install-check-timeout: expected timeout near 15s; got ${elapsed}ms`);
      } finally {
        await handler.close().catch(() => {});
        if (typeof customSrv.closeAllConnections === 'function') customSrv.closeAllConnections();
        await new Promise((r) => customSrv.close(r));
        await srv.close();
      }
    };

    await Promise.all([
      runHangingRoleCheck(),
      runHangingGuardWrite({ hangPath: '/api/tapestry/graph/describe-node', toolName: 'graph_update_node', args: { node: 'own-n', description: 'x' }, label: 'guard-node-timeout' }),
      runHangingGuardWrite({ hangPath: '/api/deploy-safety/status', toolName: 'graph_create_concept', args: { name: 'x' }, label: 'guard-safety-timeout' }),
      runHangingFinalInstallCheck(),
    ]);
  }
});

// ── Runner ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('HW21: codeless 401 and 403 over HTTP give reads sign-in-required or not-allowed with fixed plain sentences and zero body text, leave undeclared codes and 404/500 as unexpected answer, and keep codeless 401/403 writes as outcome-unknown', async () => {
  const serverMod = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const { createMcpHandler } = await import(pathToFileURL(path.join(MCP_DIR, 'node_modules/@modelcontextprotocol/server/dist/index.mjs')).href);

  const readOp = {
    group: 'graph', name: 'probe-read', kind: 'read', access: 'owner-and-admins',
    method: 'GET', route: '/api/tapestry/graph/probe-read', summary: 'Probe read', description: 'Probe read',
    inputs: {},
    refusals: [
      { code: 'sign-in-required', status: 401, when: 'Caller not signed in' },
      { code: 'not-allowed', status: 403, when: 'Caller not allowed' },
      { code: 'not-found', status: 404, when: 'Missing item' },
    ],
  };
  const otherCodesRead = {
    ...readOp, name: 'other-codes-read', route: '/api/tapestry/graph/other-codes-read',
    refusals: [{ code: 'key-expired', status: 401, when: 'Another code' }, { code: 'plan-limit', status: 403, when: 'Another code' }],
  };
  const otherStatusesRead = {
    ...readOp, name: 'other-statuses-read', route: '/api/tapestry/graph/other-statuses-read',
    refusals: [{ code: 'sign-in-required', status: 400, when: 'Another status' }, { code: 'not-allowed', status: 409, when: 'Another status' }],
  };
  const sentences = {
    'sign-in-required': "Read 'graph probe-read' was refused because sign-in is required.",
    'not-allowed': "Read 'graph probe-read' was refused because this account is not allowed to run it.",
  };
  const writeOp = {
    group: 'graph', name: 'create-element', kind: 'write', access: 'owner-and-admins',
    method: 'POST', route: '/api/tapestry/graph/create-element', summary: 'Create', description: 'Create',
    inputs: { name: { schema: { type: 'string' }, required: true } },
    refusals: [
      { code: 'sign-in-required', status: 401, when: 'Caller not signed in' },
      { code: 'not-allowed', status: 403, when: 'Caller not allowed' },
    ],
  };

  let nextResponse = { status: 401, json: { success: false, error: 'HTTP_401_DETAIL 10.9.8.7:7778' } };
  const errLogs = [];
  const auditEntries = [];
  const auth = {
    clientId: 'c-hw21',
    scopes: ['mcp', 'mcp:write:phase-1'],
    extra: { writes: 'phase-1', grantId: 'grant_hw21', clientName: 'AuthBot', pubkey: OWNER.pubkey },
  };
  const factory = serverMod.createTapestryMcpFactory({
    client: {
      origin: 'http://127.0.0.1:9',
      async fetchOperations() {
        return { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: [readOp, otherCodesRead, otherStatusesRead, writeOp] };
      },
      async callOperation() {
        return nextResponse;
      },
    },
    config: { policy: { writes: 'phase-1', allowedWrites: new Set(['graph create-element']), disallowedInputs: {}, defaults: { enabled: false } }, writesNote: '' },
    getAuth: () => auth,
    requireAuth: true,
    firmwareGuard: { async checkWrite() { return { allow: true }; }, async checkNoFirmwareInstall() { return { allow: true }; } },
    writeAudit: {
      preflight() {},
      begin() { return 'w-hw21'; },
      record(e) { auditEntries.push(e); },
      list() { return auditEntries; },
    },
    verifyWriteCallerRole: async () => ({ ok: true, role: 'admin' }),
    onWarning: () => {},
    onError: (e) => errLogs.push(String((e && e.message) || e)),
  });
  const handler = createMcpHandler(factory, { onerror: () => {} });
  async function callTool(name, args, id) {
    const res = await handler.fetch(new Request('http://127.0.0.1/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } }),
    }), { authInfo: auth });
    return parseToolResult(parseSseOrJson(await res.text()));
  }
  try {
    // Reads: codeless 401/403 -> declared codes; undeclared 403 and codeless 404/500 -> failed / unexpected answer.
    let id = 1;
    for (const [label, resp, wantCode, needle, expectUnexpected, tool = 'graph_probe_read'] of [
      ['read codeless 401', { status: 401, json: { success: false, error: 'Sign in at 10.9.8.7:7778 HTTP_401_DETAIL' } }, 'sign-in-required', 'HTTP_401_DETAIL', false],
      ['read codeless 403', { status: 403, json: { success: false, error: 'Denied at 10.9.8.7:7778 HTTP_403_DETAIL' } }, 'not-allowed', 'HTTP_403_DETAIL', false],
      ['read undeclared 403', { status: 403, json: { success: false, code: 'proxy-403', error: 'HTTP_UNDECL_403 10.9.8.7:7778' } }, 'failed', 'HTTP_UNDECL_403', true],
      ['read codeless 404', { status: 404, json: { success: false, error: 'HTTP_CODELESS_404 10.9.8.7:7778' } }, 'failed', 'HTTP_CODELESS_404', true],
      ['read codeless 500', { status: 500, json: { success: false, error: 'HTTP_CODELESS_500 10.9.8.7:7778' } }, 'failed', 'HTTP_CODELESS_500', true],
      ['read declaring another code at 401', { status: 401, json: { success: false, error: 'HTTP_OTHER_CODE_401 10.9.8.7:7778' } }, 'failed', 'HTTP_OTHER_CODE_401', true, 'graph_other_codes_read'],
      ['read declaring another code at 403', { status: 403, json: { success: false, error: 'HTTP_OTHER_CODE_403 10.9.8.7:7778' } }, 'failed', 'HTTP_OTHER_CODE_403', true, 'graph_other_codes_read'],
      ['read declaring sign-in-required at another status', { status: 401, json: { success: false, error: 'HTTP_OTHER_STATUS_401 10.9.8.7:7778' } }, 'failed', 'HTTP_OTHER_STATUS_401', true, 'graph_other_statuses_read'],
      ['read declaring not-allowed at another status', { status: 403, json: { success: false, error: 'HTTP_OTHER_STATUS_403 10.9.8.7:7778' } }, 'failed', 'HTTP_OTHER_STATUS_403', true, 'graph_other_statuses_read'],
    ]) {
      const logsBefore = errLogs.length;
      nextResponse = resp;
      const parsed = await callTool(tool, {}, id++);
      assert(parsed.isError === true && parsed.json && parsed.json.code === wantCode,
        `${label}: expected code ${wantCode}; got ${show(parsed)}`);
      if (expectUnexpected) {
        assert(/unexpected answer/i.test(parsed.json.error), `${label}: expected unexpected answer; got ${show(parsed.json)}`);
      } else {
        assert(parsed.json.error === sentences[wantCode], `${label}: expected exactly its fixed sentence; got ${show(parsed.json)}`);
      }
      assert(!parsed.text.includes(needle) && !parsed.text.includes('10.9.8.7:7778'),
        `${label}: must not leak upstream body text; got ${show(parsed.text)}`);
      assert(errLogs.slice(logsBefore).some((m) => m.includes(needle)),
        `${label}: onError must receive detail ${needle}; got ${show(errLogs.slice(logsBefore))}`);
    }

    // Writes: codeless 401 and 403 stay outcome-unknown (never recorded as refused).
    for (const [label, status, needle] of [
      ['write codeless 401', 401, 'HTTP_WRITE_401_DETAIL'],
      ['write codeless 403', 403, 'HTTP_WRITE_403_DETAIL'],
    ]) {
      const auditBefore = auditEntries.length;
      nextResponse = { status, json: { success: false, error: `${needle} 10.9.8.7:7778` } };
      const parsed = await callTool('graph_create_element', { name: 'item' }, id++);
      assert(parsed.isError === true && parsed.json && parsed.json.code === 'outcome-unknown',
        `${label}: must remain outcome-unknown; got ${show(parsed)}`);
      assert(!parsed.text.includes(needle) && !parsed.text.includes('10.9.8.7:7778'),
        `${label}: must not leak upstream body text; got ${show(parsed.text)}`);
      const added = auditEntries.slice(auditBefore);
      assert(added.length === 1 && added[0].outcome === 'unknown' && added[0].errorCode === 'outcome-unknown',
        `${label}: writeAudit must record outcome=unknown (never refused); got ${show(added)}`);
    }
  } finally {
    await handler.close().catch(() => {});
  }
});

// Opt-in full HTTP sweep over every node named by the installed-firmware record (off in the pull-request gate).
// Kept at the very end so every existing test keeps its share, and each share receives one of the four.
for (const [safetyOn, phase] of [[true, 'p1'], [true, 'p2'], [false, 'p1'], [false, 'p2']]) {
  test(`FG6-full (installed-firmware record full sweep): every node named by the installed-firmware record stays locked across all seven HTTP writes, with safety ${safetyOn ? 'on' : 'off'} and a phase-${phase === 'p1' ? 1 : 2} approval`, async () => {
    const SW = require(path.join(ROOT, 'test/helpers/mcpFirmwareSweep.js'));
    if (!SW.fullFirmwareSweepOn()) {
      console.log(`      (${SW.FULL_SWEEP_OFF_REASON})`);
      return 'SKIP';
    }
    await runFirmwareSweep({ safetyOn, phase, full: true });
  });
}

async function teardown() {
  for (const close of closeables.splice(0)) {
    try { await close(); } catch { /* best-effort */ }
  }
  for (const c of children.splice(0)) {
    try { c.kill('SIGTERM'); } catch { /* gone */ }
  }
  await sleep(100);
  for (const d of temps.splice(0)) {
    try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* best-effort */ }
  }
}

async function run(options) {
  const mine = takeShare(tests, options);
  let pass = 0;
  let fail = 0;
  let skipped = 0;
  const failures = [];
  try {
    await setup();
    for (const [name, fn] of mine.tests) {
      try {
        const result = await fn();
        if (result === 'SKIP') {
          skipped += 1;
          console.log(`  SKIP - ${name}`);
        } else {
          pass += 1;
          console.log(`  ok - ${name}`);
        }
      } catch (err) {
        fail += 1;
        const msg = err && err.stack ? err.stack : String(err);
        failures.push(`${name}: ${msg}`);
        console.error(`  FAIL - ${name}\n    ${msg.split(NL).join('\n    ')}`);
      }
    }
  } finally {
    await teardown();
  }
  console.log(`mcp-server-http: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped, share: mine.share };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
