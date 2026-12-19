'use strict';
/**
 * Streamable HTTP transport and OAuth 2.1 with NIP-07 consent — mcp-server #3.
 *   Story: engineering-team/stories/mcp-server/3-mcp-server-http-oauth.md
 *   ADR:   engineering-team/decisions/mcp-server/0003-streamable-http-and-oauth-signin.md
 *   Plan:  engineering-team/stories/mcp-server/3-mcp-server-http-oauth.test-plan.md
 *
 * Stack-free contract suite. Starts throwaway test/helpers/externalCliServer.js children and drives
 * clients/mcp/bin/tapestry-mcp.js --http as child processes over loopback HTTP using @modelcontextprotocol/client
 * (Client, StreamableHTTPClientTransport) and fetch.
 *
 *   D1–D4  discovery (RFC 9728, RFC 8414), 401 Bearer challenge, Host check, allowed-pubkey default [AC2, AC4; ADR 0003 D2, D3]
 *   F1–F4  end-to-end SDK flows (dynamic registration, CIMD HTTPS), writes gating, consent denial   [AC1, AC3, AC4, AC6; ADR 0003 D1–D5]
 *   K1–K6  audience/resource binding, tampered/unknown token, expiry, refresh rotation, code replay,
 *          hash-only 0600 store                                                                     [AC5; ADR 0003 D4, D5]
 *   R1–R7  redirect URI, PKCE S256, allowed signer, invalid consent, consent replay, expired code,
 *          registration validation                                                                  [AC3, AC4; ADR 0003 D3, D4]
 *   A1–A3  no token passthrough audit, package pins & boundaries, startup config validation         [AC1, AC6; ADR 0003 D1, D5]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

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

function signConsentEvent(key, challenge, overrides = {}) {
  const template = {
    kind: overrides.kind !== undefined ? overrides.kind : 22242,
    created_at: overrides.created_at !== undefined ? overrides.created_at : Math.floor(Date.now() / 1000),
    tags: overrides.tags !== undefined ? overrides.tags : [['challenge', challenge]],
    content: overrides.content !== undefined ? overrides.content : 'Tapestry authentication',
  };
  return NT.finalizeEvent(template, key.sk);
}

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
  },
  result: { description: 'Created element', schema: { type: 'object' } },
  refusals: [],
  repeatKey: ['concept', 'name'],
  async run(inputs) {
    globalThis.__opsRuns = globalThis.__opsRuns || {};
    globalThis.__opsRuns['graph create-element'] = (globalThis.__opsRuns['graph create-element'] || 0) + 1;
    return { outcome: 'created', concept: inputs.concept, name: inputs.name };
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
    '-addext', 'subjectAltName=IP:127.0.0.1,DNS:localhost',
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
    const server = https.createServer({ key: tls.key, cert: tls.cert }, (req, res) => {
      const addr = server.address();
      const base = `https://127.0.0.1:${addr.port}`;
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
      if (req.url === '/redirect.json') {
        res.writeHead(302, { Location: `${base}/client.json` });
        res.end();
        return;
      }
      res.writeHead(404);
      res.end('not found');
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
        close,
      });
    });
    server.on('error', reject);
  });
}

/** Extract hidden request_id and challenge from the HTML consent page. */
function parseConsentPage(html) {
  const reqIdMatch = html.match(/name="request_id"\s+value="([^"]+)"/i) || html.match(/data-request-id="([^"]+)"/i);
  const chalMatch = html.match(/name="challenge"\s+value="([^"]+)"/i) || html.match(/data-challenge="([^"]+)"/i);
  return {
    requestId: reqIdMatch ? reqIdMatch[1] : null,
    challenge: chalMatch ? chalMatch[1] : null,
  };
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

  const pageRes = await fetch(authUrl, { redirect: 'manual' });
  const html = await pageRes.text();
  assert(pageRes.status === 200, `expected 200 consent page; got ${pageRes.status}: ${html}`);
  const parsed = parseConsentPage(html);
  assert(parsed.requestId && parsed.challenge, `consent page must expose request_id and challenge; html=${html.slice(0, 400)}`);

  const signedEvent = signConsentEvent(signerKey, parsed.challenge);
  const approveRes = await fetch(`${origin}/oauth/authorize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ request_id: parsed.requestId, decision: 'approve', event: signedEvent }),
    redirect: 'manual',
  });
  const approveText = await approveRes.text();
  assert(approveRes.status === 200, `expected 200 approve response; got ${approveRes.status}: ${approveText}`);
  const approveBody = JSON.parse(approveText);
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
  return { verifier, code, tokens, signedEvent, consentHtml: html, requestId: parsed.requestId, challenge: parsed.challenge };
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
    const reg = await registerClient(mcp.origin);
    assert(reg.status === 201, `register failed: ${reg.status}`);
    const auth = await directAuthorizeAndExchange(mcp.origin, {
      clientId: reg.data.client_id,
      signerKey: OWNER,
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
    const pageRes = await fetch(state.lastAuthorizationUrl, { redirect: 'manual' });
    assert(pageRes.status === 200, `consent page returned ${pageRes.status}`);
    const html = await pageRes.text();
    assert(html.includes('SDK Dynamic Client'), 'consent page must show client_name');
    assert(html.includes('127.0.0.1:43211'), 'consent page must show redirect URI host');
    const { requestId, challenge } = parseConsentPage(html);
    assert(requestId && challenge, 'consent page must expose request_id and challenge');

    // Approve with kind 22242 Nostr event signed by allowed key
    const event = signConsentEvent(OWNER, challenge);
    const postRes = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'approve', event }),
    });
    const postText = await postRes.text();
    assert(postRes.status === 200, `approve failed: ${postRes.status} ${postText}`);
    const { redirect_to } = JSON.parse(postText);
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
    // 1. Default server must refuse loopback CIMD URL (SSRF protection)
    const ssrfUrl = new URL(`${mcpStrict.origin}/oauth/authorize`);
    ssrfUrl.searchParams.set('response_type', 'code');
    ssrfUrl.searchParams.set('client_id', cimd.validUrl);
    ssrfUrl.searchParams.set('redirect_uri', redirectUri);
    ssrfUrl.searchParams.set('code_challenge', sha256B64u('a'.repeat(43)));
    ssrfUrl.searchParams.set('code_challenge_method', 'S256');
    const ssrfRes = await fetch(ssrfUrl, { redirect: 'manual' });
    assert(ssrfRes.status === 400, `SSRF guard must refuse loopback CIMD by default with 400; got ${ssrfRes.status}`);

    // 2. CIMD with mismatched client_id inside JSON or redirect must be refused 400
    for (const badCid of [cimd.mismatchUrl, cimd.redirectUrl]) {
      const badUrl = new URL(`${mcp.origin}/oauth/authorize`);
      badUrl.searchParams.set('response_type', 'code');
      badUrl.searchParams.set('client_id', badCid);
      badUrl.searchParams.set('redirect_uri', redirectUri);
      badUrl.searchParams.set('code_challenge', sha256B64u('b'.repeat(43)));
      badUrl.searchParams.set('code_challenge_method', 'S256');
      const r = await fetch(badUrl, { redirect: 'manual' });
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

    const pageRes = await fetch(state.lastAuthorizationUrl, { redirect: 'manual' });
    assert(pageRes.status === 200, `CIMD consent page returned ${pageRes.status}`);
    const html = await pageRes.text();
    assert(html.includes('CIMD Loopback Client'), 'consent page must render client_name fetched from CIMD');
    const { requestId, challenge } = parseConsentPage(html);
    const event = signConsentEvent(OWNER, challenge);
    const postRes = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'approve', event }),
    });
    assert(postRes.status === 200, `CIMD approve failed: ${postRes.status}`);
    const { redirect_to } = await postRes.json();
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

test('F3: writes stay gated by TAPESTRY_MCP_WRITES over HTTP and unoffered writes never reach the instance (AC1; ADR 0002)', async () => {
  const { Client, StreamableHTTPClientTransport } = await loadSdk();
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });
    const authProvider = { token: async () => tokens.access_token };
    const client = new Client({ name: 'test-http-writes', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(mcp.mcpUrl), { authProvider });
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      const names = tools.map((t) => t.name).sort();
      assert(JSON.stringify(names) === JSON.stringify(['graph_add_relationship', 'graph_create_element', 'graph_read_thing']),
        `phase-1 HTTP tools mismatch: ${show(names)}`);

      const createRes = await client.callTool({ name: 'graph_create_element', arguments: { concept: 'c1', name: 'E1' } });
      assert(!createRes.isError && JSON.parse(createRes.content[0].text).data.outcome === 'created',
        `phase-1 write should succeed over HTTP; got ${show(createRes)}`);

      // Unoffered phase-2 / delete / owner-only writes must fail locally without reaching instance
      const mark = INST.mark();
      const updBefore = await runsOf(INST, 'graph update-node');
      const delBefore = await runsOf(INST, 'graph delete-node');
      for (const blocked of ['graph_update_node', 'graph_delete_node', 'lifecycle_owner_thing']) {
        const res = await client.callTool({ name: blocked, arguments: { node: 'n1' } });
        assert(res.isError === true, `unoffered ${blocked} must return isError: true; got ${show(res)}`);
      }
      assert(INST.since(mark).length === 0, `unoffered HTTP tool calls must not contact instance; sent ${show(INST.since(mark))}`);
      assert((await runsOf(INST, 'graph update-node')) === updBefore, 'update-node must not run');
      assert((await runsOf(INST, 'graph delete-node')) === delBefore, 'delete-node must not run');
    } finally {
      await client.close();
    }
  } finally {
    await mcp.close();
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

    const page = await fetch(authUrl, { redirect: 'manual' });
    const { requestId } = parseConsentPage(await page.text());
    const denyRes = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'deny' }),
    });
    assert(denyRes.status === 200, `expected 200 deny JSON; got ${denyRes.status}`);
    const { redirect_to } = await denyRes.json();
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
    const regA = await registerClient(mcpA.origin);

    // (a) Wrong resource on /oauth/authorize -> redirect with error=invalid_target & iss
    const badResUrl = new URL(`${mcpA.origin}/oauth/authorize`);
    badResUrl.searchParams.set('response_type', 'code');
    badResUrl.searchParams.set('client_id', regA.data.client_id);
    badResUrl.searchParams.set('redirect_uri', 'http://127.0.0.1:43210/callback');
    badResUrl.searchParams.set('state', 's-bad-res');
    badResUrl.searchParams.set('code_challenge', sha256B64u('d'.repeat(43)));
    badResUrl.searchParams.set('code_challenge_method', 'S256');
    badResUrl.searchParams.set('resource', 'https://other.example/mcp');
    const badAuth = await fetch(badResUrl, { redirect: 'manual' });
    assert(badAuth.status === 302, `wrong resource on authorize should redirect with invalid_target; got ${badAuth.status}`);
    const badLoc = new URL(badAuth.headers.get('location'));
    assert(badLoc.searchParams.get('error') === 'invalid_target', `expected invalid_target; got ${badLoc}`);
    assert(badLoc.searchParams.get('iss') === mcpA.origin, 'iss required on error redirect');

    // Mint a valid token on Server A (written to sharedStore with resource = mcpA.mcpUrl)
    const { tokens: tokA } = await directAuthorizeAndExchange(mcpA.origin, { clientId: regA.data.client_id });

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
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });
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
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });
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
    const reg = await registerClient(mcp.origin);
    const { tokens: pair1 } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });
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
    const reg = await registerClient(mcp.origin);
    const { code, verifier, tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });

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
    const reg = await registerClient(mcp.origin);
    const { code, tokens, signedEvent } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });

    assert(fs.existsSync(storePath), `expected OAuth store file at ${storePath}`);
    if (process.platform !== 'win32') {
      const fileMode = fs.statSync(storePath).mode & 0o777;
      const dirMode = fs.statSync(path.dirname(storePath)).mode & 0o777;
      assert((fileMode & 0o077) === 0, `store file must be readable only by owner (0600); got 0${fileMode.toString(8)}`);
      assert((dirMode & 0o077) === 0, `store directory must be 0700; got 0${dirMode.toString(8)}`);
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    assert(!raw.includes(code), 'store file must NOT contain plaintext authorization code');
    assert(!raw.includes(tokens.access_token), 'store file must NOT contain plaintext access_token');
    assert(!raw.includes(tokens.refresh_token), 'store file must NOT contain plaintext refresh_token');
    assert(!raw.includes(signedEvent.id), 'store file must NOT contain plaintext consent event id');
    // Verify hashes ARE persisted
    const parsed = JSON.parse(raw);
    assert(parsed.version === 1, `expected store version 1; got ${show(parsed.version)}`);
    assert(Object.keys(parsed.accessTokens || {}).length >= 1, 'expected hashed access token in store');
    assert(Object.keys(parsed.refreshTokens || {}).length >= 1, 'expected hashed refresh token in store');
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
      const r = await fetch(u, { redirect: 'manual' });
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
    const redirectUri = 'http://127.0.0.1:43210/callback';
    const reg = await registerClient(mcp.origin, { redirect_uris: [redirectUri] });

    // Missing code_challenge, missing method, and plain method -> 302 error=invalid_request with iss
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
      const r = await fetch(u, { redirect: 'manual' });
      assert(r.status === 302, `bad PKCE (${show(extra)}) must redirect with error; got ${r.status}`);
      const loc = new URL(r.headers.get('location'));
      assert(loc.searchParams.get('error') === 'invalid_request', `expected invalid_request; got ${loc}`);
      assert(loc.searchParams.get('iss') === mcp.origin, 'iss required on error redirect');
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

    const page = await fetch(authUrl, { redirect: 'manual' });
    const { requestId, challenge } = parseConsentPage(await page.text());
    const approve = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'approve', event: signConsentEvent(OWNER, challenge) }),
    });
    const code = new URL((await approve.json()).redirect_to).searchParams.get('code');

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
    const reg = await registerClient(mcp.origin);
    const u = new URL(`${mcp.origin}/oauth/authorize`);
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('client_id', reg.data.client_id);
    u.searchParams.set('redirect_uri', 'http://127.0.0.1:43210/callback');
    u.searchParams.set('code_challenge', sha256B64u('g'.repeat(43)));
    u.searchParams.set('code_challenge_method', 'S256');
    u.searchParams.set('resource', mcp.mcpUrl);

    const page = await fetch(u, { redirect: 'manual' });
    const { requestId, challenge } = parseConsentPage(await page.text());
    const badKeyEvent = signConsentEvent(STRANGER, challenge);
    const res = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'approve', event: badKeyEvent }),
    });
    assert(res.status === 403, `non-allowed signer pubkey must be refused 403; got ${res.status}`);
    const body = await res.json();
    assert(!body.redirect_to || !String(body.redirect_to).includes('code='), 'must not issue a code for non-allowed pubkey');
  } finally {
    await mcp.close();
  }
});

test('R4: malformed consent events (bad signature, wrong kind, wrong challenge, wrong content, stale timestamp) are refused (AC4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const reg = await registerClient(mcp.origin);
    const getPending = async () => {
      const u = new URL(`${mcp.origin}/oauth/authorize`);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('client_id', reg.data.client_id);
      u.searchParams.set('redirect_uri', 'http://127.0.0.1:43210/callback');
      u.searchParams.set('code_challenge', sha256B64u('h'.repeat(43)));
      u.searchParams.set('code_challenge_method', 'S256');
      u.searchParams.set('resource', mcp.mcpUrl);
      const page = await fetch(u, { redirect: 'manual' });
      return parseConsentPage(await page.text());
    };

    const p1 = await getPending();
    const badSig = signConsentEvent(OWNER, p1.challenge);
    badSig.sig = (badSig.sig[0] === '0' ? '1' : '0') + badSig.sig.slice(1);

    const cases = [
      ['bad-sig', p1.requestId, badSig],
      ['wrong-kind', (await getPending()).requestId, signConsentEvent(OWNER, 'ignored', { kind: 1 })],
      ['wrong-challenge', (await getPending()).requestId, signConsentEvent(OWNER, 'not-the-challenge')],
      ['wrong-content', (await getPending()).requestId, null],
      ['stale-timestamp', (await getPending()).requestId, null],
    ];
    // Fill exact challenge for wrong-content and stale-timestamp so only those fields fail
    const pContent = await getPending();
    cases[3] = ['wrong-content', pContent.requestId, signConsentEvent(OWNER, pContent.challenge, { content: 'wrong text' })];
    const pStale = await getPending();
    cases[4] = ['stale-timestamp', pStale.requestId, signConsentEvent(OWNER, pStale.challenge, { created_at: Math.floor(Date.now() / 1000) - 3600 })];

    for (const [label, requestId, event] of cases) {
      const res = await fetch(`${mcp.origin}/oauth/authorize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ request_id: requestId, decision: 'approve', event }),
      });
      assert(res.status === 400 || res.status === 403, `${label}: expected 400/403; got ${res.status}`);
    }
  } finally {
    await mcp.close();
  }
});

test('R5: replaying a previously accepted consent signature is refused (same request and new request) (AC4; ADR 0003 D4)', async () => {
  const mcp = await startMcpHttp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_ALLOWED_PUBKEYS: OWNER.pubkey,
  });
  try {
    const reg = await registerClient(mcp.origin);
    const { signedEvent, requestId } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });

    // Replay against the same request_id
    const rSame = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'approve', event: signedEvent }),
    });
    assert(rSame.status === 400 || rSame.status === 403, `replaying consent on same request_id must fail; got ${rSame.status}`);

    // Replay exact signed event against a fresh authorize request
    const u = new URL(`${mcp.origin}/oauth/authorize`);
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('client_id', reg.data.client_id);
    u.searchParams.set('redirect_uri', 'http://127.0.0.1:43210/callback');
    u.searchParams.set('code_challenge', sha256B64u('i'.repeat(43)));
    u.searchParams.set('code_challenge_method', 'S256');
    u.searchParams.set('resource', mcp.mcpUrl);
    const page2 = await fetch(u, { redirect: 'manual' });
    const parsed2 = parseConsentPage(await page2.text());
    assert(parsed2.challenge !== signedEvent.tags[0][1], 'each authorize request must issue a fresh unique challenge');

    const rFresh = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: parsed2.requestId, decision: 'approve', event: signedEvent }),
    });
    assert(rFresh.status === 400 || rFresh.status === 403, `replaying consent on new request must fail; got ${rFresh.status}`);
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
    const page = await fetch(u, { redirect: 'manual' });
    const { requestId, challenge } = parseConsentPage(await page.text());
    const approve = await fetch(`${mcp.origin}/oauth/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ request_id: requestId, decision: 'approve', event: signConsentEvent(OWNER, challenge) }),
    });
    const code = new URL((await approve.json()).redirect_to).searchParams.get('code');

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
    const mark = INST.mark();
    const reg = await registerClient(mcp.origin);
    const { tokens } = await directAuthorizeAndExchange(mcp.origin, { clientId: reg.data.client_id });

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

// ── Runner ───────────────────────────────────────────────────────────────────────────────────────────────────────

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

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  try {
    await setup();
    for (const [name, fn] of tests) {
      try {
        await fn();
        pass += 1;
        console.log(`  ok - ${name}`);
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
  console.log(`mcp-server-http: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, failures, skipped: 0 };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
