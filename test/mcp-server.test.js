'use strict';
/**
 * The MCP server over a Tapestry instance's operations — mcp-server #1 (reads only, stdio).
 *   Story: engineering-team/stories/mcp-server/1-mcp-server-reads.md
 *   ADR:   engineering-team/decisions/mcp-server/0001-mcp-server-made-from-the-operations-list.md
 *   Plan:  engineering-team/stories/mcp-server/1-mcp-server-reads.test-plan.md
 *
 * Stack-free contract suite. Starts throwaway test/helpers/externalCliServer.js instances (fixture catalogs and the
 * real src/operations/catalog) on ephemeral loopback ports, and drives clients/mcp/bin/tapestry-mcp.js as a child
 * process through @modelcontextprotocol/client. Asserts observable behavior at the MCP boundary so a replacement
 * implementation passes the same suite.
 *
 *   T1–T4   tools come from the instance's list at run time: names, descriptions, schemas, hints   [AC1; ADR 0001 D1, D7]
 *   G1–G4   reads-only default, never-offered exclusions, refusal of unoffered calls               [AC2; ADR 0001 D4, D6]
 *   C1–C9   calling tools, compact raw JSON answers, MCP lean/page defaults & override, paging, refusals [AC3; ADR 0001 D7, D8]
 *   S1–S6   sign-in, session reuse, repeated 401 retry, declared 401, CLI config, startup errors   [AC4; ADR 0001 D2, D3]
 *   N1–N4   MCP instructions generated from clients/cli/skill/SKILL.md and drift detection         [AC5]
 *   N5–N8   the opening words, the brain's address in them, the words without one, and the tool they name [ADR 0001 Amendment 2026-12-30]
 *   W1–W10  gated write phases (Story 2, ADR mcp-server/0002): off default, phase-1, phase-2,
 *           catalog validation, missing-write warnings, never-offered & unoffered call guards     [Story 2 AC1–AC6]
 *   (named) the deploy-safety read signs in when the instance asks for it, and only then          [ADR security-auth-exposure/0012]
 *   P1–P6   package pins, bin, .dockerignore, CI workflow, README, CLI context export              [AC6, AC7]
 *   A1–A3   audit over all requests: only sign-in & /api/tapestry/, no leaked secrets, no relays   [AC4]
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const { createRequire } = require('module');

const ROOT = path.resolve(__dirname, '..');
const NL = '\n';
const MCP_DIR = path.join(ROOT, 'clients/mcp');
const BIN = path.join(MCP_DIR, 'bin/tapestry-mcp.js');
const PKG = path.join(MCP_DIR, 'package.json');
const LOCK = path.join(MCP_DIR, 'package-lock.json');
const README = path.join(MCP_DIR, 'README.md');
const CLI_DIR = path.join(ROOT, 'clients/cli');
const CLI_MAIN = path.join(CLI_DIR, 'src/main.js');
const SKILL = path.join(CLI_DIR, 'skill/SKILL.md');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const DOCKERIGNORE = path.join(ROOT, '.dockerignore');
const WORKFLOW = path.join(ROOT, '.github/workflows/test.yml');
const REAL_CATALOG = path.join(ROOT, 'src/operations/catalog');
const ADR = 'ADR mcp-server/0001';
const SIGN_IN = ['/api/auth/verify-user', '/api/auth/login-user', '/api/auth/logout'];

const DELETE_LIKE_NAMES = [
  'delete-concept',
  'delete-node',
  'delete-set',
  'remove-from-concept',
  'remove-property',
  'remove-relationship',
  'unlink-set',
  'unenumerate',
  'unmark-field',
];

const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);
const tail = (s, n = 500) => String(s || '').slice(-n);
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const toolName = (group, name) => `${group}_${name}`.replace(/[^A-Za-z0-9_]/g, '_');

const temps = [];
const children = [];
const activeClients = [];

function tmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  temps.push(d);
  return d;
}

function mustExist(abs, why) {
  if (!fs.existsSync(abs)) throw new Error(`${path.relative(ROOT, abs)} does not exist yet (${why})`);
}

function filesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(abs));
    else out.push(abs);
  }
  return out;
}

// ── SDK client loader (fails plainly when clients/mcp/node_modules is missing; never skips) ──────────────────────

let cachedSdk = null;
async function loadMcpSdk() {
  if (cachedSdk) return cachedSdk;
  const clientPkgDir = path.join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'client');
  if (!fs.existsSync(clientPkgDir)) {
    throw new Error('clients/mcp/node_modules is missing (@modelcontextprotocol/client not installed). Run: cd clients/mcp && npm ci');
  }
  const req = createRequire(path.join(MCP_DIR, 'package.json'));
  const clientEntry = req.resolve('@modelcontextprotocol/client');
  const stdioEntry = req.resolve('@modelcontextprotocol/client/stdio');
  const clientMod = await import(pathToFileURL(clientEntry).href);
  const stdioMod = await import(pathToFileURL(stdioEntry).href);
  assert(typeof clientMod.Client === 'function', '@modelcontextprotocol/client must export Client');
  assert(typeof stdioMod.StdioClientTransport === 'function', '@modelcontextprotocol/client/stdio must export StdioClientTransport');
  cachedSdk = { Client: clientMod.Client, StdioClientTransport: stdioMod.StdioClientTransport };
  return cachedSdk;
}

// ── Keys ─────────────────────────────────────────────────────────────────────────────────────────────────────────

function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  return { sk, hex: Buffer.from(sk).toString('hex'), nsec: NT.nip19.nsecEncode(sk), pubkey, npub: NT.nip19.npubEncode(pubkey) };
}
const OWNER = makeKey();
const ADMIN = makeKey();
const STRANGER = makeKey();
const KEYS = [OWNER, ADMIN, STRANGER];

function holdsSecret(text) {
  const s = String(text || '');
  return KEYS.some((k) => s.includes(k.nsec) || s.includes(k.hex));
}

function keyFile(key, mode = 0o600) {
  const f = path.join(tmp('mcp-key-'), 'agent.key');
  fs.writeFileSync(f, `${key.nsec}${NL}`);
  fs.chmodSync(f, mode);
  return f;
}

const newHome = () => path.join(tmp('mcp-agent-'), 'tapestry-home');

// ── Fixture catalogs ─────────────────────────────────────────────────────────────────────────────────────────────

const BASE = {
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'A test operation',
  description: 'Fixture operation for test/mcp-server.test.js.',
  inputs: {},
  result: { description: 'Anything', schema: { type: 'object' } },
  refusals: [],
};
const COUNT = (key) => `const runs = (globalThis.__opsRuns = globalThis.__opsRuns || {}); runs[${show(key)}] = (runs[${show(key)}] || 0) + 1;`;

function declSource(fields, { run = 'async run() { return { ok: true }; }', head = '' } = {}) {
  const body = Object.entries(fields).map(([k, v]) => `  ${show(k)}: ${show(v)},`).join(NL);
  return `'use strict';${NL}${head}${NL}module.exports = {${NL}${body}${NL}  ${run}${NL}};${NL}`;
}

function writeCatalog(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}

const ECHO_INPUTS = {
  text: { schema: { type: 'string', minLength: 1 }, required: true, description: 'Some text' },
  limit: { schema: { type: 'integer', minimum: 1, maximum: 10, default: 3 }, required: false, description: 'A small number' },
  tags: { schema: { type: 'array', items: { type: 'string' } }, required: false, description: 'A list of words' },
  flag: { schema: { type: 'boolean' }, required: false, description: 'A switch' },
};

const WRITE_INPUTS = {
  n: { schema: { type: 'integer' }, required: true, description: 'A whole number' },
  label: { schema: { type: 'string' }, required: false, description: 'A label' },
};

function fixtureCatalog(extra = {}) {
  return {
    'graph/echo-inputs.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'echo-inputs',
      summary: 'Echo the inputs it was given',
      description: 'Returns the typed inputs and caller details.',
      inputs: ECHO_INPUTS,
    }, {
      run: `async run(inputs, context) { ${COUNT('graph echo-inputs')} return { inputs, via: context.via, role: context.caller.role, pubkey: context.caller.pubkey }; }`,
    }),
    'graph/write-thing.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'write-thing',
      kind: 'write',
      summary: 'Write some typed values',
      inputs: WRITE_INPUTS,
    }, {
      run: `async run(inputs, context) { ${COUNT('graph write-thing')} return { inputs, role: context.caller.role }; }`,
    }),
    'graph/delete-node.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'delete-node',
      kind: 'write',
      summary: 'Delete a node',
      inputs: { node: { schema: { type: 'string' }, required: true, description: 'Node key' } },
    }, {
      run: `async run(inputs) { ${COUNT('graph delete-node')} return { deleted: inputs.node }; }`,
    }),
    'graph/refusing.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'refusing',
      summary: 'Refuse or break as instructed',
      inputs: { mode: { schema: { type: 'string', enum: ['declared', 'broken'] }, required: true, description: 'Mode' } },
      refusals: [{ code: 'not-found', status: 404, when: 'Asked to refuse' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs) { ${COUNT('graph refusing')} if (inputs.mode === 'declared') throw refusal('not-found', 'There is nothing here.'); throw new Error('it broke on purpose'); }`,
    }),
    'graph/not-yours.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'not-yours',
      summary: 'Refuse with a 403 of its own',
      refusals: [{ code: 'not-yours', status: 403, when: 'Belongs to another' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run() { ${COUNT('graph not-yours')} throw refusal('not-yours', 'That belongs to someone else.'); }`,
    }),
    'graph/read-401.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'read-401',
      summary: 'Refuse with a declared 401 of its own',
      refusals: [{ code: 'needs-approval', status: 401, when: 'Needs approval' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run() { ${COUNT('graph read-401')} throw refusal('needs-approval', 'This read needs approval.'); }`,
    }),
    'graph/needs-approval.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'needs-approval',
      kind: 'write',
      summary: 'Write that refuses with a 401',
      refusals: [{ code: 'needs-approval', status: 401, when: 'Needs approval' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run() { ${COUNT('graph needs-approval')} throw refusal('needs-approval', 'Write needs approval.'); }`,
    }),
    'graph/pages.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'pages',
      summary: 'Answer pages by cursor',
      inputs: {
        plan: { schema: { type: 'string', enum: ['three', 'one'] }, required: true, description: 'Paging plan' },
        cursor: { schema: { type: 'string' }, required: false, description: 'Page cursor' },
      },
      refusals: [{ code: 'invalid-cursor', status: 400, when: 'Bad cursor' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs) {
        ${COUNT('graph pages')}
        const given = inputs.cursor === undefined ? null : inputs.cursor;
        if (given !== null && !/^c[1-9][0-9]*$/.test(given)) throw refusal('invalid-cursor', 'Bad cursor.');
        const page = given === null ? 1 : Number(given.slice(1)) + 1;
        const last = inputs.plan === 'one' ? 1 : 3;
        const cursor = page < last ? 'c' + page : null;
        return { page, given, plan: inputs.plan, cursor };
      }`,
    }),
    'lifecycle/owner-thing.js': declSource({
      ...BASE,
      group: 'lifecycle',
      name: 'owner-thing',
      access: 'owner-only',
      summary: 'Only for the owner',
    }, {
      run: `async run() { ${COUNT('lifecycle owner-thing')} return { ok: true }; }`,
    }),
    'lifecycle/status-stub.js': declSource({
      ...BASE,
      group: 'lifecycle',
      name: 'status-stub',
      kind: 'read',
      access: 'owner-and-admins',
      summary: 'A lifecycle read',
    }, {
      run: `async run() { ${COUNT('lifecycle status-stub')} return { ok: true }; }`,
    }),
    'graph/owner-read.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'owner-read',
      kind: 'read',
      access: 'owner-only',
      summary: 'An owner-only read in graph',
    }, {
      run: `async run() { ${COUNT('graph owner-read')} return { secret: true }; }`,
    }),
    ...extra,
  };
}

const ADDED_LATER = {
  'graph/added-later.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'added-later',
    summary: 'Added to the second instance only',
    description: 'Verifies tools come dynamically from the instance.',
  }, {
    run: `async run() { ${COUNT('graph added-later')} return { dynamic: true }; }`,
  }),
};

const PHASE_WRITES_FIXTURE = {
  'graph/create-concept.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'create-concept',
    kind: 'write',
    summary: 'Create a fixture concept',
    description: 'Fixture phase-1 write creating a concept.',
    inputs: {
      name: { schema: { type: 'string' }, required: true, description: 'Concept singular name' },
      plural: { schema: { type: 'string' }, required: false, description: 'Concept plural name' },
      description: { schema: { type: 'string' }, required: false, description: 'Description' },
    },
    repeatKey: ['name'],
  }, {
    run: `async run(inputs) { ${COUNT('graph create-concept')} return { outcome: 'created', inputs }; }`,
  }),
  'graph/create-set.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'create-set',
    kind: 'write',
    summary: 'Create a fixture set',
    description: 'Fixture phase-1 write creating a set under a superset or set.',
    inputs: {
      parent: { schema: { type: 'string' }, required: true, description: 'Parent superset or set key' },
      name: { schema: { type: 'string' }, required: true, description: 'Set name' },
      description: { schema: { type: 'string' }, required: false, description: 'Description' },
    },
    repeatKey: ['parent', 'name'],
  }, {
    run: `async run(inputs) { ${COUNT('graph create-set')} return { outcome: 'created', inputs }; }`,
  }),
  'graph/create-element.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'create-element',
    kind: 'write',
    summary: 'Create a fixture element',
    description: 'Fixture phase-1 write with object fields and boolean tolerate.',
    inputs: {
      concept: { schema: { type: 'string' }, required: true, description: 'Concept header key' },
      name: { schema: { type: 'string' }, required: true, description: 'Element name' },
      fields: { schema: { oneOf: [{ type: 'object' }, { type: 'string' }] }, required: false, description: 'Element fields' },
      tolerate: { schema: { type: 'boolean', default: false }, required: false, description: 'Allow misfits' },
    },
    refusals: [{ code: 'invalid-fields', status: 400, when: 'Fields rejected' }],
  }, {
    head: `const { refusal } = require(${show(REFUSAL)});`,
    run: `async run(inputs, context) { ${COUNT('graph create-element')} if (inputs.name === '__bad__') throw refusal('invalid-fields', 'Invalid element fields.'); return { outcome: 'created', inputs, role: context.caller.role }; }`,
  }),
  'graph/add-relationship.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'add-relationship',
    kind: 'write',
    summary: 'Add a fixture relationship',
    inputs: {
      from: { schema: { type: 'string' }, required: true, description: 'From node' },
      to: { schema: { type: 'string' }, required: true, description: 'To node' },
      type: { schema: { type: 'string' }, required: true, description: 'Relationship type' },
    },
  }, {
    run: `async run(inputs) { ${COUNT('graph add-relationship')} return { linked: true, inputs }; }`,
  }),
  'graph/update-node.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'update-node',
    kind: 'write',
    summary: 'Update a fixture node',
    inputs: {
      node: { schema: { type: 'string' }, required: true, description: 'Node key' },
      name: { schema: { type: 'string' }, required: false, description: 'New name' },
    },
  }, {
    run: `async run(inputs) { ${COUNT('graph update-node')} return { updated: true, inputs }; }`,
  }),
  'graph/add-to-concept.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'add-to-concept',
    kind: 'write',
    summary: 'Add a fixture node to a concept',
    inputs: {
      node: { schema: { type: 'string' }, required: true, description: 'Node key' },
      concept: { schema: { type: 'string' }, required: true, description: 'Concept key' },
    },
  }, {
    run: `async run(inputs) { ${COUNT('graph add-to-concept')} return { added: true, inputs }; }`,
  }),
  'graph/add-property.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'add-property',
    kind: 'write',
    summary: 'Add a fixture property',
    inputs: {
      concept: { schema: { type: 'string' }, required: true, description: 'Concept key' },
      name: { schema: { type: 'string' }, required: true, description: 'Property name' },
    },
  }, {
    run: `async run(inputs) { ${COUNT('graph add-property')} return { addedProperty: true, inputs }; }`,
  }),
  'graph/update-property.js': declSource({
    ...BASE,
    group: 'graph',
    name: 'update-property',
    kind: 'write',
    summary: 'Update a fixture property',
    inputs: {
      property: { schema: { type: 'string' }, required: true, description: 'Property key' },
      description: { schema: { type: 'string' }, required: false, description: 'Description' },
    },
  }, {
    run: `async run(inputs) { ${COUNT('graph update-property')} return { updatedProperty: true, inputs }; }`,
  }),
};

// ── Throwaway instances (externalCliServer.js) ───────────────────────────────────────────────────────────────────

const READY = 'externalCliServer-ready ';

function serverEnv(dir) {
  const conf = path.join(dir, 'brainstorm.conf');
  const settings = path.join(dir, 'settings.json');
  fs.writeFileSync(conf, [
    `export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`,
    'export NEO4J_URI="bolt://127.0.0.1:9"',
    'export REDIS_HOST="127.0.0.1"',
    'export REDIS_PORT="9"',
  ].join(NL) + NL);
  fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [ADMIN.pubkey] }));
  const env = {
    ...process.env,
    BRAINSTORM_CONF_PATH: conf,
    TAPESTRY_SETTINGS_PATH: settings,
    BRAINSTORM_BASE_DIR: dir,
    TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb'),
    BRAINSTORM_BASE_URL: 'http://127.0.0.1:9',
    TAPESTRY_BASE: 'http://127.0.0.1:9',
    MEILI_URL_HOST: 'http://127.0.0.1:9',
    TA_PUBKEY: 'dd'.repeat(32),
  };
  delete env.TASK_QUEUE_ENABLED;
  return env;
}

function startInstance(name, { files, catalogDir: existingCatalogDir } = {}) {
  const dir = tmp(`mcp-inst-${name}-`);
  const catalogDir = existingCatalogDir || writeCatalog(path.join(dir, 'catalog'), files || fixtureCatalog());
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir, recordFile }));
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env: serverEnv(dir), stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '';
    let err = '';
    let ready = false;
    const timer = setTimeout(() => reject(new Error(`test instance ${name} did not start within 30 s: ${tail(err)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      const requests = () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l));
      resolve({
        name,
        dir,
        catalogDir,
        recordFile,
        proc,
        url: `http://127.0.0.1:${ports.port}`,
        controlPort: ports.control,
        requests,
        mark: () => requests().length,
        since: (n) => requests().slice(n),
      });
    });
    proc.stderr.on('data', (d) => { err += d; if (err.length > 65536) err = err.slice(-65536); });
    proc.on('exit', (code) => {
      if (!ready) { clearTimeout(timer); reject(new Error(`test instance ${name} exited ${code} before ready: ${tail(err)}`)); }
    });
  });
}

function control(inst, method, p) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: inst.controlPort, method, path: p }, (res) => {
      let b = '';
      res.on('data', (d) => { b += d; });
      res.on('end', () => { try { resolve(JSON.parse(b || 'null')); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.end();
  });
}

const runsOf = async (inst, key) => ((await control(inst, 'GET', '/runs')) || {})[key] || 0;

// ── MCP client helper ────────────────────────────────────────────────────────────────────────────────────────────

function cleanEnv(extra = {}) {
  const homeDir = tmp('mcp-oshome-');
  const env = { PATH: process.env.PATH || '/usr/bin:/bin', HOME: homeDir };
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null) env[k] = String(v);
  }
  return env;
}

async function connectMcp(envExtra) {
  mustExist(BIN, `${ADR} Implementation notes`);
  const { Client, StdioClientTransport } = await loadMcpSdk();
  const stderrChunks = [];
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [BIN],
    env: cleanEnv(envExtra),
    stderr: 'pipe',
  });
  if (transport.stderr) {
    transport.stderr.on('data', (d) => stderrChunks.push(String(d)));
  }
  const client = new Client({ name: 'tapestry-mcp-test', version: '0.1.0' });
  await client.connect(transport);
  const handle = {
    client,
    transport,
    stderr: () => stderrChunks.join(''),
    async close() {
      try { await client.close(); } catch { /* already closed */ }
    },
  };
  activeClients.push(handle);
  return handle;
}

function spawnRawMcp(envExtra, timeoutMs = 10000) {
  mustExist(BIN, `${ADR} Implementation notes`);
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [BIN], { env: cleanEnv(envExtra), stdio: ['pipe', 'pipe', 'pipe'] });
    children.push(proc);
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch { /* gone */ }
      reject(new Error(`tapestry-mcp did not exit within ${timeoutMs} ms; stderr=${show(stderr)}`));
    }, timeoutMs);
    proc.stdout.on('data', (d) => { stdout += d; });
    proc.stderr.on('data', (d) => { stderr += d; });
    proc.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

function textOf(result) {
  assert(result && Array.isArray(result.content), `expected content array; got ${show(result)}`);
  const texts = result.content.filter((b) => b && b.type === 'text').map((b) => b.text);
  return texts.join(NL);
}

/** Parse the `## The operations, by job` markdown table from SKILL.md -> [{ job, ops: [{ group, name }] }]. */
function parseSkillJobs(skillText) {
  const start = skillText.indexOf('## The operations, by job');
  assert(start >= 0, 'SKILL.md must contain "## The operations, by job"');
  const lines = skillText.slice(start).split(NL);
  const rows = [];
  let inTable = false;
  for (const line of lines) {
    if (line.startsWith('| Job |')) { inTable = true; continue; }
    if (!inTable) continue;
    if (!line.startsWith('|')) break;
    if (/^\|\s*-+/.test(line)) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length < 2) continue;
    const job = cells[0];
    const ops = [];
    for (const m of cells[1].matchAll(/`([a-z]+)\s+([a-z][a-z0-9-]*)`/g)) {
      ops.push({ group: m[1], name: m[2] });
    }
    rows.push({ job, ops });
  }
  return rows;
}

// ── Shared instances started in setup() ──────────────────────────────────────────────────────────────────────────

let INST;
let INST2;
let WRITES_INST;
let REAL;
let ADMIN_KEY_FILE;
let OWNER_KEY_FILE;
let STRANGER_KEY_FILE;

async function setup() {
  ADMIN_KEY_FILE = keyFile(ADMIN);
  OWNER_KEY_FILE = keyFile(OWNER);
  STRANGER_KEY_FILE = keyFile(STRANGER);
  [INST, INST2, WRITES_INST, REAL] = await Promise.all([
    startInstance('fixture1', { files: fixtureCatalog() }),
    startInstance('fixture2', { files: fixtureCatalog(ADDED_LATER) }),
    startInstance('fixture-writes', { files: fixtureCatalog(PHASE_WRITES_FIXTURE) }),
    startInstance('real', { catalogDir: REAL_CATALOG }),
  ]);
}

// ── T: Tools come from the instance's list at run time (AC1; ADR 0001 D1, D7) ───────────────────────────────────

test('T1: tools come from the fixture instance list with normalized <group>_<operation> names (AC1; ADR 0001 D1, D7)', async () => {
  const mcp = await connectMcp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
  });
  try {
    const { tools } = await mcp.client.listTools();
    const names = tools.map((t) => t.name).sort();
    const want = [
      'graph_echo_inputs',
      'graph_not_yours',
      'graph_pages',
      'graph_read_401',
      'graph_refusing',
    ];
    assert(same(names, want), `expected exactly the fixture read tools ${show(want)}; got ${show(names)}`);
  } finally {
    await mcp.close();
  }
});

test('T2: an operation added on a second instance appears as a tool and runs with no server change (AC1; ADR 0001 D1)', async () => {
  const mcp1 = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  const mcp2 = await connectMcp({ TAPESTRY_INSTANCE: INST2.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const t1 = (await mcp1.client.listTools()).tools.map((t) => t.name);
    const t2 = (await mcp2.client.listTools()).tools.map((t) => t.name);
    assert(!t1.includes('graph_added_later'), `first instance must not list graph_added_later; got ${show(t1)}`);
    assert(t2.includes('graph_added_later'), `second instance must list graph_added_later; got ${show(t2)}`);
    const res = await mcp2.client.callTool({ name: 'graph_added_later', arguments: {} });
    assert(!res.isError, `graph_added_later should succeed; got ${show(res)}`);
    const body = json(textOf(res));
    assert(body && body.success === true && body.data && body.data.dynamic === true, `expected dynamic answer; got ${show(body)}`);
  } finally {
    await mcp1.close();
    await mcp2.close();
  }
});

test('T3: tool descriptions, JSON Schema inputSchema, and read-only annotations come from the declaration (AC1; ADR 0001 D7)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const { tools } = await mcp.client.listTools();
    const echo = tools.find((t) => t.name === 'graph_echo_inputs');
    assert(echo, 'graph_echo_inputs must be listed');
    assert(echo.description.includes('Echo the inputs it was given'), `description must include summary; got ${show(echo.description)}`);
    assert(echo.description.includes('Returns the typed inputs and caller details.'), `description must include declaration description; got ${show(echo.description)}`);
    assert(echo.inputSchema && echo.inputSchema.type === 'object', `inputSchema must be a JSON Schema object; got ${show(echo.inputSchema)}`);
    assert(same(Object.keys(echo.inputSchema.properties || {}).sort(), ['flag', 'limit', 'tags', 'text']),
      `inputSchema.properties must match declared inputs; got ${show(echo.inputSchema.properties)}`);
    assert(same(echo.inputSchema.required || [], ['text']), `required must be ['text']; got ${show(echo.inputSchema.required)}`);
    assert(echo.inputSchema.properties.limit.type === 'integer' && echo.inputSchema.properties.limit.maximum === 10,
      `limit schema preserved; got ${show(echo.inputSchema.properties.limit)}`);
    assert(echo.inputSchema.properties.text.description === 'Some text',
      `input description preserved; got ${show(echo.inputSchema.properties.text)}`);
    assert(echo.annotations && echo.annotations.readOnlyHint === true, `read tool must set readOnlyHint: true; got ${show(echo.annotations)}`);
    assert(echo.annotations.destructiveHint === false && echo.annotations.idempotentHint === true && echo.annotations.openWorldHint === false,
      `read annotations must match ADR 0001 D7; got ${show(echo.annotations)}`);
  } finally {
    await mcp.close();
  }
});

test('T4: against the real catalog, every allowed read operation are listed with normalized names, schemas and readOnlyHint (AC1; ADR 0001 D1, D7)', async () => {
  const { loadOperations } = require(path.join(ROOT, 'src/operations'));
  const { operations } = loadOperations();
  const expectedReads = operations
    .filter((o) => o.kind === 'read' && o.access !== 'owner-only' && o.group !== 'lifecycle' && !DELETE_LIKE_NAMES.includes(o.name))
    .map((o) => toolName(o.group, o.name))
    .sort();
  // No count is pinned (as test/operations/catalog-counts.test.js, CC4): the expected set comes from the loader.
  assert(expectedReads.length > 0, `sanity check: the real catalog has allowed reads; got ${expectedReads.length}`);

  const mcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const { tools } = await mcp.client.listTools();
    const got = tools.map((t) => t.name).sort();
    assert(same(got, expectedReads), `expected every real-catalog read; missing=${show(expectedReads.filter((n) => !got.includes(n)))}, extra=${show(got.filter((n) => !expectedReads.includes(n)))}`);
    for (const t of tools) {
      assert(/^[A-Za-z0-9_]+$/.test(t.name), `tool name must match [A-Za-z0-9_]+; got ${show(t.name)}`);
      assert(t.annotations && t.annotations.readOnlyHint === true, `${t.name} must have readOnlyHint: true`);
      assert(t.inputSchema && t.inputSchema.type === 'object', `${t.name} inputSchema must be an object`);
    }
    const walk = tools.find((t) => t.name === 'graph_walk');
    assert(walk && walk.inputSchema.properties && walk.inputSchema.properties.from, 'graph_walk must expose its from input');
    assert(tools.some((t) => t.name === 'graph_list_concepts'), 'graph_list_concepts must be listed');
  } finally {
    await mcp.close();
  }
});

// ── G: Reads-only default and never-offered exclusions (AC2; ADR 0001 D4, D6) ───────────────────────────────────

test('G1: writes are excluded by default on the fixture catalog (AC2; ADR 0001 D4)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const names = (await mcp.client.listTools()).tools.map((t) => t.name);
    assert(!names.includes('graph_write_thing'), 'graph_write_thing must not be offered');
    assert(!names.includes('graph_needs_approval'), 'graph_needs_approval must not be offered');
  } finally {
    await mcp.close();
  }
});

test('G2: never-offered exclusions (owner-only, lifecycle, delete-like) hold even when signed in as owner on the fixture catalog (AC2; ADR 0001 D6)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: OWNER_KEY_FILE });
  try {
    const names = (await mcp.client.listTools()).tools.map((t) => t.name);
    assert(names.includes('graph_echo_inputs'), 'sanity: allowed read must still appear');
    assert(!names.includes('lifecycle_owner_thing'), 'owner-only lifecycle op must never be offered');
    assert(!names.includes('lifecycle_status_stub'), 'lifecycle read must never be offered');
    assert(!names.includes('graph_owner_read'), 'owner-only read must never be offered even to owner');
    assert(!names.includes('graph_delete_node'), 'delete-like write must never be offered');
  } finally {
    await mcp.close();
  }
});

test('G3: never-offered exclusions hold on the real catalog for both owner and admin (AC2; ADR 0001 D6)', async () => {
  const { loadOperations } = require(path.join(ROOT, 'src/operations'));
  const { operations } = loadOperations();
  const forbidden = new Set(
    operations
      .filter((o) => o.kind !== 'read' || o.access === 'owner-only' || o.group === 'lifecycle' || DELETE_LIKE_NAMES.includes(o.name))
      .map((o) => toolName(o.group, o.name)),
  );
  assert(forbidden.size > 0, `sanity check: some real operations are excluded in reads-only mode; got ${forbidden.size}`);

  for (const [label, kf] of [['owner', OWNER_KEY_FILE], ['admin', ADMIN_KEY_FILE]]) {
    const mcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: kf });
    try {
      const names = (await mcp.client.listTools()).tools.map((t) => t.name);
      assert(names.length > 0, `${label}: expected some tools; got ${names.length}`);
      const leaked = names.filter((n) => forbidden.has(n));
      assert(leaked.length === 0, `${label}: forbidden tools leaked: ${show(leaked)}`);
      assert(!names.some((n) => n.startsWith('lifecycle_')), `${label}: no lifecycle_* tool allowed`);
      for (const del of DELETE_LIKE_NAMES) {
        assert(!names.includes(toolName('graph', del)), `${label}: delete-like ${del} must not be offered`);
      }
    } finally {
      await mcp.close();
    }
  }
});

test('G4: calling an unoffered tool returns an MCP tool error and sends no request for that route to the instance (AC2; ADR 0001 D6)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: OWNER_KEY_FILE });
  try {
    // Positive check: server is live and handles allowed calls on this connection.
    const ok = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'alive' } });
    assert(!ok.isError, `control call must succeed; got ${show(ok)}`);

    const mark = INST.mark();
    for (const forbidden of ['graph_write_thing', 'lifecycle_owner_thing', 'lifecycle_status_stub', 'graph_owner_read', 'graph_delete_node', 'graph_does_not_exist']) {
      const res = await mcp.client.callTool({ name: forbidden, arguments: { n: 1, node: 'x' } });
      assert(res.isError === true, `calling unoffered ${forbidden} must return isError: true; got ${show(res)}`);
      assert(textOf(res).length > 0, `error text for ${forbidden} must be non-empty`);
      const body = json(textOf(res));
      assert(body && body.code === 'tool-not-offered', `calling unoffered ${forbidden} must be refused as tool-not-offered by the server itself; got ${show(body)}`);
    }
    const sent = INST.since(mark);
    assert(sent.length === 0, `no unoffered tool call may reach the instance; sent ${show(sent.map((r) => `${r.method} ${r.path}`))}`);
    assert((await runsOf(INST, 'graph write-thing')) === 0, 'graph write-thing must have 0 runs');
    assert((await runsOf(INST, 'lifecycle owner-thing')) === 0, 'lifecycle owner-thing must have 0 runs');
    assert((await runsOf(INST, 'graph delete-node')) === 0, 'graph delete-node must have 0 runs');
  } finally {
    await mcp.close();
  }
});

// ── C: Calling tools, raw answers, paging and refusals (AC3; ADR 0001 D8) ────────────────────────────────────────

test('C1: calling an offered read reaches the right route with typed inputs and returns the instance JSON unchanged (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const mark = INST.mark();
    const res = await mcp.client.callTool({
      name: 'graph_echo_inputs',
      arguments: { text: 'hello world', limit: 7, tags: ['alpha', 'beta'], flag: true },
    });
    assert(!res.isError, `expected success; got ${show(res)}`);
    const body = json(textOf(res));
    assert(body && body.success === true, `expected raw instance JSON with success:true; got ${show(body)}`);
    assert(same(body.data.inputs, { text: 'hello world', limit: 7, tags: ['alpha', 'beta'], flag: true }),
      `inputs must arrive typed at instance; got ${show(body.data.inputs)}`);
    assert(body.data.role === 'admin' && body.data.pubkey === ADMIN.pubkey && body.data.via === 'http',
      `caller must be the admin over http; got ${show(body.data)}`);
    const sent = INST.since(mark).filter((r) => r.path === '/api/tapestry/graph/echo-inputs');
    assert(sent.length === 1 && sent[0].method === 'GET', `expected one GET to /api/tapestry/graph/echo-inputs; got ${show(sent)}`);
  } finally {
    await mcp.close();
  }
});

test('C2: a paged read returns its single page and cursor; the server does not follow cursors on its own (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const before = await runsOf(INST, 'graph pages');
    const r1 = await mcp.client.callTool({ name: 'graph_pages', arguments: { plan: 'three' } });
    assert(!r1.isError, `page 1 must succeed; got ${show(r1)}`);
    const b1 = json(textOf(r1));
    assert(b1 && b1.success === true && b1.data.page === 1 && b1.data.cursor === 'c1', `expected page 1 + cursor c1; got ${show(b1)}`);
    assert((await runsOf(INST, 'graph pages')) === before + 1, 'server must make exactly 1 request and not auto-follow cursors');

    const r2 = await mcp.client.callTool({ name: 'graph_pages', arguments: { plan: 'three', cursor: 'c1' } });
    assert(!r2.isError, `page 2 must succeed; got ${show(r2)}`);
    const b2 = json(textOf(r2));
    assert(b2 && b2.success === true && b2.data.page === 2 && b2.data.cursor === 'c2', `expected page 2 + cursor c2; got ${show(b2)}`);
    assert((await runsOf(INST, 'graph pages')) === before + 2, 'second call makes 1 more request');
  } finally {
    await mcp.close();
  }
});

test('C3: a declared refusal (404 not-found) comes back as an MCP tool error naming the refusal code (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const res = await mcp.client.callTool({ name: 'graph_refusing', arguments: { mode: 'declared' } });
    assert(res.isError === true, `refusal must set isError: true; got ${show(res)}`);
    const txt = textOf(res);
    assert(txt.includes('not-found'), `error text must name refusal code 'not-found'; got ${show(txt)}`);
    const body = json(txt);
    assert(body && body.success === false && body.code === 'not-found', `error text should preserve refusal JSON; got ${show(txt)}`);
  } finally {
    await mcp.close();
  }
});

test('C4: missing and invalid inputs reach the instance and return as MCP tool errors naming the instance refusal code (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const mark = INST.mark();
    const rMissing = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: {} });
    assert(rMissing.isError === true, `missing required input must return isError: true; got ${show(rMissing)}`);
    assert(textOf(rMissing).includes('missing-input'), `expected missing-input; got ${show(textOf(rMissing))}`);

    const rInvalid = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'ok', limit: 99 } });
    assert(rInvalid.isError === true, `invalid input must return isError: true; got ${show(rInvalid)}`);
    assert(textOf(rInvalid).includes('invalid-input'), `expected invalid-input; got ${show(textOf(rInvalid))}`);

    const sent = INST.since(mark).filter((r) => r.path === '/api/tapestry/graph/echo-inputs');
    assert(sent.length === 2, `both calls must have reached the instance (instance is sole judge); got ${sent.length}`);
  } finally {
    await mcp.close();
  }
});

test('C5: a declared 403 refusal returns an MCP tool error naming its refusal code (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const res = await mcp.client.callTool({ name: 'graph_not_yours', arguments: {} });
    assert(res.isError === true, `declared 403 must set isError: true; got ${show(res)}`);
    assert(textOf(res).includes('not-yours'), `expected code not-yours; got ${show(textOf(res))}`);
  } finally {
    await mcp.close();
  }
});

test('C6: an instance 500 failure returns a scrubbed MCP tool error naming failed and logs detail to stderr (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const res = await mcp.client.callTool({ name: 'graph_refusing', arguments: { mode: 'broken' } });
    assert(res.isError === true, `500 must set isError: true; got ${show(res)}`);
    const txt = textOf(res);
    const body = json(txt);
    assert(body && body.code === 'failed', `expected code failed; got ${show(txt)}`);
    assert(!txt.includes('it broke on purpose'), `500 error body must not pass through to assistant; got ${show(txt)}`);
    assert(mcp.stderr().includes('it broke on purpose'), `500 error detail must go to server stderr; got ${show(mcp.stderr())}`);
  } finally {
    await mcp.close();
  }
});

test('C10: undeclared read errors (500 JSON, 502 JSON/HTML, 404 undeclared, wrong-status declared code, 200 success:false) scrub the body to one plain sentence and log details to stderr, while declared refusals pass unchanged', async () => {
  const m = await mapping();
  const readOp = op({
    name: 'probe-read',
    kind: 'read',
    route: '/api/tapestry/graph/probe-read',
    method: 'GET',
    refusals: [
      { code: 'not-found', status: 404, when: 'Item missing' },
      { code: 'failed', status: 500, when: 'Even if listed, 500 failed counts as undeclared' },
    ],
  });

  // 1. Unit checks on formatOperationResult directly.
  const unitLogs = [];
  const unitCases = [
    ['500 JSON with internal address', { status: 500, json: { success: false, code: 'failed', error: 'connect ECONNREFUSED 127.0.0.1:7687' } }, ['127.0.0.1:7687', 'ECONNREFUSED']],
    ['502 JSON from proxy', { status: 502, json: { error: 'upstream 10.9.8.7:7778 refused', detail: 'PROXY_JSON_UNIT' } }, ['10.9.8.7:7778', 'PROXY_JSON_UNIT']],
    ['502 HTML from proxy', { status: 502, json: '<html><body>502 Bad Gateway 10.9.8.7:7778 PROXY_HTML_UNIT</body></html>' }, ['Bad Gateway', '10.9.8.7:7778', 'PROXY_HTML_UNIT']],
    ['404 undeclared code', { status: 404, json: { success: false, code: 'undeclared-404', error: 'SECRET_404_UNIT /srv/internal' } }, ['undeclared-404', 'SECRET_404_UNIT', '/srv/internal']],
    ['wrong status for declared code', { status: 400, json: { success: false, code: 'not-found', error: 'WRONG_STATUS_UNIT' } }, ['not-found', 'WRONG_STATUS_UNIT']],
    ['200 with success: false', { status: 200, json: { success: false, code: 'odd-200', error: 'SECRET_200_UNIT' } }, ['odd-200', 'SECRET_200_UNIT']],
  ];
  for (const [label, resp, forbidden] of unitCases) {
    const beforeLen = unitLogs.length;
    const formatted = m.formatOperationResult(readOp, resp, { onError: (e) => unitLogs.push(String((e && e.message) || e)) });
    assert(formatted.isError === true, `${label}: must return isError: true`);
    const txt = formatted.content[0].text;
    const parsed = json(txt);
    assert(parsed && parsed.success === false && parsed.code === 'failed' && typeof parsed.error === 'string' && parsed.error.length > 0,
      `${label}: must return plain scrubbed error; got ${show(txt)}`);
    for (const needle of forbidden) {
      assert(!txt.includes(needle), `${label}: scrubbed answer must not contain ${show(needle)}; got ${show(txt)}`);
    }
    assert(unitLogs.length === beforeLen + 1 && unitLogs[unitLogs.length - 1].includes(forbidden[0]),
      `${label}: onError must receive detail containing ${show(forbidden[0])}; got ${show(unitLogs.slice(beforeLen))}`);
  }
  const declaredRes = m.formatOperationResult(readOp, { status: 404, json: { success: false, code: 'not-found', error: 'Declared missing item.' } });
  assert(declaredRes.isError === true && same(json(declaredRes.content[0].text), { success: false, code: 'not-found', error: 'Declared missing item.' }),
    `declared 404 not-found must pass through unchanged; got ${show(declaredRes)}`);

  // 2. End-to-end stdio MCP server against a mock HTTP instance returning each error shape.
  const http = require('http');
  let mode = 'declared-404';
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/api/auth/verify-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=c10-p; Path=/' });
      res.end(JSON.stringify({ authorized: true, challenge: 'c10-ch' }));
      return;
    }
    if (u.pathname === '/api/auth/login-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=c10-s; Path=/' });
      res.end(JSON.stringify({ success: true }));
      return;
    }
    if (u.pathname === '/api/tapestry/operations') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        data: {
          caller: { role: 'admin', pubkey: ADMIN.pubkey },
          operations: [readOp],
        },
      }));
      return;
    }
    if (u.pathname === '/api/tapestry/graph/probe-read') {
      if (mode === '500-json') {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'failed', error: 'connect ECONNREFUSED 127.0.0.1:7687 STDIO_500' }));
        return;
      }
      if (mode === '502-json') {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'upstream 10.9.8.7:7778 STDIO_502_JSON' }));
        return;
      }
      if (mode === '502-html') {
        res.writeHead(502, { 'Content-Type': 'text/html' });
        res.end('<html><body>502 Bad Gateway 10.9.8.7:7778 STDIO_502_HTML</body></html>');
        return;
      }
      if (mode === '404-undeclared') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'other-404', error: 'STDIO_404_SECRET' }));
        return;
      }
      if (mode === '400-wrong-status') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'not-found', error: 'STDIO_WRONG_STATUS_SECRET' }));
        return;
      }
      if (mode === '200-false') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'odd-200', error: 'STDIO_200_SECRET' }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, code: 'not-found', error: 'Declared missing over stdio.' }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, code: 'not-found' }));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: origin, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    for (const [mName, secret] of [
      ['500-json', 'STDIO_500'],
      ['502-json', 'STDIO_502_JSON'],
      ['502-html', 'STDIO_502_HTML'],
      ['404-undeclared', 'STDIO_404_SECRET'],
      ['400-wrong-status', 'STDIO_WRONG_STATUS_SECRET'],
      ['200-false', 'STDIO_200_SECRET'],
    ]) {
      mode = mName;
      const r = await mcp.client.callTool({ name: 'graph_probe_read', arguments: {} });
      assert(r.isError === true, `stdio ${mName}: must be error`);
      const txt = textOf(r);
      assert(!txt.includes(secret) && !txt.includes('127.0.0.1:7687') && !txt.includes('10.9.8.7:7778'),
        `stdio ${mName}: answer must scrub body; got ${show(txt)}`);
      assert(mcp.stderr().includes(secret), `stdio ${mName}: server stderr must record detail ${secret}; got ${show(mcp.stderr())}`);
    }
    mode = 'declared-404';
    const decl = await mcp.client.callTool({ name: 'graph_probe_read', arguments: {} });
    assert(decl.isError === true && same(json(textOf(decl)), { success: false, code: 'not-found', error: 'Declared missing over stdio.' }),
      `stdio declared refusal must pass unchanged; got ${show(decl)}`);
  } finally {
    await mcp.close();
    await new Promise((r) => srv.close(r));
  }
});

test('C11: codeless 401 and 403 on a read declaring sign-in-required or not-allowed return that code with a fixed plain sentence and zero body text, an answer that is not a JSON object returns call-failed, and other statuses, undeclared codes, and writes stay unchanged', async () => {
  const m = await mapping();
  const readOp = op({
    name: 'probe-read',
    kind: 'read',
    route: '/api/tapestry/graph/probe-read',
    method: 'GET',
    refusals: [
      { code: 'sign-in-required', status: 401, when: 'Caller not signed in' },
      { code: 'not-allowed', status: 403, when: 'Caller not allowed' },
      { code: 'not-found', status: 404, when: 'Item missing' },
      { code: 'failed', status: 500, when: '500 failed still counts as undeclared' },
    ],
  });
  const readNoAuthOp = op({
    name: 'no-auth-read',
    kind: 'read',
    route: '/api/tapestry/graph/no-auth-read',
    method: 'GET',
    refusals: [{ code: 'not-found', status: 404, when: 'Item missing' }],
  });
  const readOtherCodesOp = op({
    name: 'other-codes-read',
    kind: 'read',
    route: '/api/tapestry/graph/other-codes-read',
    method: 'GET',
    refusals: [
      { code: 'key-expired', status: 401, when: 'Another code at 401' },
      { code: 'plan-limit', status: 403, when: 'Another code at 403' },
    ],
  });
  const readOtherStatusesOp = op({
    name: 'other-statuses-read',
    kind: 'read',
    route: '/api/tapestry/graph/other-statuses-read',
    method: 'GET',
    refusals: [
      { code: 'sign-in-required', status: 400, when: 'The code at another status than 401' },
      { code: 'not-allowed', status: 409, when: 'The code at another status than 403' },
    ],
  });
  const SENTENCES = {
    'sign-in-required': "Read 'graph probe-read' was refused because sign-in is required.",
    'not-allowed': "Read 'graph probe-read' was refused because this account is not allowed to run it.",
    'call-failed': "Read 'graph probe-read' failed because the server could not reach the brain or read its answer.",
    failed: "Read 'graph probe-read' failed because the brain returned an unexpected answer.",
  };
  const writeOp = op({
    name: 'create-element',
    kind: 'write',
    route: '/api/tapestry/graph/create-element',
    method: 'POST',
    refusals: [
      { code: 'sign-in-required', status: 401, when: 'Caller not signed in' },
      { code: 'not-allowed', status: 403, when: 'Caller not allowed' },
    ],
  });

  // 1. Unit checks: codeless 401/403 on declaring read -> declared code + fixed plain sentence + onError detail.
  const unitLogs = [];
  const authCases = [
    ['codeless 401 JSON', { status: 401, json: { success: false, error: 'Auth at 10.9.8.7:7778 UNIT_401_DETAIL' } }, 'sign-in-required', 'UNIT_401_DETAIL'],
    ['401 with an empty code', { status: 401, json: { success: false, code: '', error: 'Auth at 10.9.8.7:7778 UNIT_401_EMPTY' } }, 'sign-in-required', 'UNIT_401_EMPTY'],
    ['401 with a null code', { status: 401, json: { success: false, code: null, error: 'Auth at 10.9.8.7:7778 UNIT_401_NULL' } }, 'sign-in-required', 'UNIT_401_NULL'],
    ['codeless 403 JSON', { status: 403, json: { success: false, error: 'Denied at 10.9.8.7:7778 UNIT_403_DETAIL' } }, 'not-allowed', 'UNIT_403_DETAIL'],
    ['403 with an empty code', { status: 403, json: { success: false, code: '', error: 'Denied at 10.9.8.7:7778 UNIT_403_EMPTY' } }, 'not-allowed', 'UNIT_403_EMPTY'],
    ['403 with a null code', { status: 403, json: { success: false, code: null, error: 'Denied at 10.9.8.7:7778 UNIT_403_NULL' } }, 'not-allowed', 'UNIT_403_NULL'],
  ];
  for (const [label, resp, wantCode, needle] of authCases) {
    const beforeLen = unitLogs.length;
    const out = m.formatOperationResult(readOp, resp, { onError: (e) => unitLogs.push(String((e && e.message) || e)) });
    assert(out.isError === true, `${label}: must return isError: true`);
    const txt = out.content[0].text;
    const parsed = json(txt);
    assert(same(parsed, { success: false, code: wantCode, error: SENTENCES[wantCode] }),
      `${label}: expected code ${wantCode} with exactly its fixed sentence; got ${show(txt)}`);
    assert(!txt.includes('10.9.8.7:7778') && !txt.includes(needle),
      `${label}: must not leak upstream body text; got ${show(txt)}`);
    assert(unitLogs.length === beforeLen + 1 && unitLogs[unitLogs.length - 1].includes(needle) && unitLogs[unitLogs.length - 1].includes('10.9.8.7:7778'),
      `${label}: onError must receive raw detail containing ${needle}; got ${show(unitLogs.slice(beforeLen))}`);
  }

  // 2. Unit checks: undeclared code on 401/403, undeclared op, codeless 404/500, and writes stay unchanged.
  const unexpectedCases = [
    ['401 undeclared code', readOp, { status: 401, json: { success: false, code: 'proxy-401', error: '10.9.8.7:7778 UNDECL_401' } }, 'UNDECL_401'],
    ['403 undeclared code', readOp, { status: 403, json: { success: false, code: 'proxy-403', error: '10.9.8.7:7778 UNDECL_403' } }, 'UNDECL_403'],
    ['401 with a number code', readOp, { status: 401, json: { success: false, code: 401, error: '10.9.8.7:7778 NUMBER_401' } }, 'NUMBER_401'],
    ['403 with a number code', readOp, { status: 403, json: { success: false, code: 0, error: '10.9.8.7:7778 NUMBER_403' } }, 'NUMBER_403'],
    ['401 with an object code', readOp, { status: 401, json: { success: false, code: { name: 'sign-in-required' }, error: '10.9.8.7:7778 OBJECT_401' } }, 'OBJECT_401'],
    ['403 with an object code', readOp, { status: 403, json: { success: false, code: {}, error: '10.9.8.7:7778 OBJECT_403' } }, 'OBJECT_403'],
    ['read declaring another code at 401', readOtherCodesOp, { status: 401, json: { success: false, error: '10.9.8.7:7778 OTHER_CODE_401' } }, 'OTHER_CODE_401'],
    ['read declaring another code at 403', readOtherCodesOp, { status: 403, json: { success: false, error: '10.9.8.7:7778 OTHER_CODE_403' } }, 'OTHER_CODE_403'],
    ['read declaring sign-in-required at another status', readOtherStatusesOp, { status: 401, json: { success: false, error: '10.9.8.7:7778 OTHER_STATUS_401' } }, 'OTHER_STATUS_401'],
    ['read declaring not-allowed at another status', readOtherStatusesOp, { status: 403, json: { success: false, error: '10.9.8.7:7778 OTHER_STATUS_403' } }, 'OTHER_STATUS_403'],
    ['read without 401 declaration', readNoAuthOp, { status: 401, json: { success: false, error: '10.9.8.7:7778 NO_DECL_401' } }, 'NO_DECL_401'],
    ['read without 403 declaration', readNoAuthOp, { status: 403, json: { success: false, error: '10.9.8.7:7778 NO_DECL_403' } }, 'NO_DECL_403'],
    ['codeless 404', readOp, { status: 404, json: { success: false, error: '10.9.8.7:7778 CODELESS_404' } }, 'CODELESS_404'],
    ['codeless 500', readOp, { status: 500, json: { success: false, error: '10.9.8.7:7778 CODELESS_500' } }, 'CODELESS_500'],
    ['write codeless 401', writeOp, { status: 401, json: { success: false, error: '10.9.8.7:7778 WRITE_401' } }, 'WRITE_401'],
    ['write codeless 403', writeOp, { status: 403, json: { success: false, error: '10.9.8.7:7778 WRITE_403' } }, 'WRITE_403'],
  ];
  for (const [label, targetOp, resp, needle] of unexpectedCases) {
    assert(m.isDeclaredRefusal(targetOp, resp.status, resp.json) === false, `${label}: isDeclaredRefusal must remain false`);
    const out = m.formatOperationResult(targetOp, resp, { onError: (e) => unitLogs.push(String((e && e.message) || e)) });
    const txt = out.content[0].text;
    const parsed = json(txt);
    assert(out.isError === true && parsed && parsed.code === 'failed' && /unexpected answer/i.test(parsed.error),
      `${label}: must stay failed / unexpected answer; got ${show(txt)}`);
    assert(!txt.includes('10.9.8.7:7778') && !txt.includes(needle),
      `${label}: must not leak upstream body; got ${show(txt)}`);
  }

  // 3. End-to-end stdio MCP server, with the real client, against a mock HTTP instance.
  const http = require('http');
  // Bodies that are not a JSON object: the client can't read them as an answer.
  const unreadableBodies = {};
  for (const status of [401, 403]) {
    unreadableBodies[`${status}-html`] = { status, type: 'text/html', body: `<html>STDIO_${status}_HTML at 10.9.8.7:7778</html>` };
    unreadableBodies[`${status}-empty`] = { status, type: 'text/plain', body: '' };
    unreadableBodies[`${status}-list`] = { status, type: 'application/json', body: JSON.stringify([`STDIO_${status}_LIST 10.9.8.7:7778`]) };
    unreadableBodies[`${status}-string`] = { status, type: 'application/json', body: JSON.stringify(`STDIO_${status}_STRING 10.9.8.7:7778`) };
    unreadableBodies[`${status}-null`] = { status, type: 'application/json', body: 'null' };
  }
  let mode = '401-codeless';
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/api/auth/verify-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=c11-p; Path=/' });
      res.end(JSON.stringify({ authorized: true, challenge: 'c11-ch' }));
      return;
    }
    if (u.pathname === '/api/auth/login-user') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'connect.sid=c11-s; Path=/' });
      res.end(JSON.stringify({ success: true }));
      return;
    }
    if (u.pathname === '/api/tapestry/operations') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        data: { caller: { role: 'admin', pubkey: ADMIN.pubkey }, operations: [readOp] },
      }));
      return;
    }
    if (u.pathname === '/api/tapestry/graph/probe-read') {
      if (unreadableBodies[mode]) {
        res.writeHead(unreadableBodies[mode].status, { 'Content-Type': unreadableBodies[mode].type });
        res.end(unreadableBodies[mode].body);
        return;
      }
      if (mode === '401-codeless') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Sign in at 10.9.8.7:7778 STDIO_401_DETAIL' }));
        return;
      }
      if (mode === '403-codeless') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Denied at 10.9.8.7:7778 STDIO_403_DETAIL' }));
        return;
      }
      if (mode === '403-undeclared') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, code: 'proxy-403', error: 'STDIO_UNDECLARED_403 10.9.8.7:7778' }));
        return;
      }
      if (mode === '404-codeless') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'STDIO_CODELESS_404 10.9.8.7:7778' }));
        return;
      }
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'STDIO_CODELESS_500 10.9.8.7:7778' }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, code: 'not-found' }));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: origin, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    for (const [mName, wantCode, needle] of [
      ['401-codeless', 'sign-in-required', 'STDIO_401_DETAIL'],
      ['403-codeless', 'not-allowed', 'STDIO_403_DETAIL'],
      ['403-undeclared', 'failed', 'STDIO_UNDECLARED_403'],
      ['404-codeless', 'failed', 'STDIO_CODELESS_404'],
      ['500-codeless', 'failed', 'STDIO_CODELESS_500'],
      ['401-html', 'call-failed', 'STDIO_401_HTML'],
      ['401-empty', 'call-failed', "HTTP 401 that isn't JSON"],
      ['401-list', 'call-failed', 'STDIO_401_LIST'],
      ['401-string', 'call-failed', 'STDIO_401_STRING'],
      ['401-null', 'call-failed', "HTTP 401 that isn't JSON"],
      ['403-html', 'call-failed', 'STDIO_403_HTML'],
      ['403-empty', 'call-failed', "HTTP 403 that isn't JSON"],
      ['403-list', 'call-failed', 'STDIO_403_LIST'],
      ['403-string', 'call-failed', 'STDIO_403_STRING'],
      ['403-null', 'call-failed', "HTTP 403 that isn't JSON"],
    ]) {
      mode = mName;
      const r = await mcp.client.callTool({ name: 'graph_probe_read', arguments: {} });
      assert(r.isError === true, `stdio ${mName}: must be error`);
      const txt = textOf(r);
      const parsed = json(txt);
      assert(same(parsed, { success: false, code: wantCode, error: SENTENCES[wantCode] }),
        `stdio ${mName}: expected code ${wantCode} with exactly its fixed sentence; got ${show(txt)}`);
      assert(!txt.includes(needle) && !txt.includes('10.9.8.7:7778'),
        `stdio ${mName}: must not leak body text; got ${show(txt)}`);
      assert(mcp.stderr().includes(needle),
        `stdio ${mName}: stderr must log detail ${needle}; got ${show(mcp.stderr())}`);
    }
  } finally {
    await mcp.close();
    await new Promise((r) => srv.close(r));
  }
});

test('C7: tool answers and errors return compact JSON without pretty-print indentation (AC3; ADR 0001 D8)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const calls = [
      ['success', { name: 'graph_echo_inputs', arguments: { text: 'hello world', limit: 7, tags: ['alpha', 'beta'], flag: true } }],
      ['declared refusal', { name: 'graph_refusing', arguments: { mode: 'declared' } }],
      ['instance 500', { name: 'graph_refusing', arguments: { mode: 'broken' } }],
      ['unoffered tool error', { name: 'graph_write_thing', arguments: { n: 1 } }],
    ];
    for (const [label, req] of calls) {
      const res = await mcp.client.callTool(req);
      const txt = textOf(res);
      const parsed = json(txt);
      assert(parsed !== null, `${label}: answer must be valid JSON; got ${show(txt)}`);
      assert(txt === JSON.stringify(parsed), `${label}: answer must be compact JSON (no indentation/newlines); got ${show(txt)}`);
      assert(!txt.includes(NL), `${label}: compact JSON text must contain no unescaped newlines; got ${show(txt)}`);
    }
  } finally {
    await mcp.close();
  }
});

test('C8: MCP defaults read tools to view=lean and page size 25 from the operations list, letting callers ask for full or other sizes', async () => {
  const defaultsOps = {
    'graph/view-and-page.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'view-and-page',
      summary: 'Fixture paged read with view option',
      inputs: {
        view: { schema: { type: 'string', enum: ['full', 'lean'], default: 'full' }, required: false, description: 'Answer shape' },
        limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 }, required: false, description: 'Page size' },
        cursor: { schema: { type: 'string' }, required: false, description: 'Cursor' },
      },
    }, {
      run: 'async run(inputs) { return { view: inputs.view, limit: inputs.limit }; }',
    }),
    'graph/older-paged.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'older-paged',
      summary: 'Older instance paged read without view input',
      inputs: {
        limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 }, required: false, description: 'Page size' },
        cursor: { schema: { type: 'string' }, required: false, description: 'Cursor' },
      },
    }, {
      run: 'async run(inputs) { return { keys: Object.keys(inputs).sort(), limit: inputs.limit }; }',
    }),
  };
  const inst = await startInstance('fixture-defaults', { files: fixtureCatalog(defaultsOps) });
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: inst.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const { tools } = await mcp.client.listTools();
    const vp = tools.find((t) => t.name === 'graph_view_and_page');
    assert(vp, 'graph_view_and_page must be listed');
    assert(vp.inputSchema.properties.view.default === 'lean', `view schema default must be lean; got ${show(vp.inputSchema.properties.view)}`);
    assert(/full/i.test(vp.inputSchema.properties.view.description || ''), `view description must tell model how to ask for full; got ${show(vp.inputSchema.properties.view)}`);
    assert(vp.inputSchema.properties.limit.default === 25, `paged limit default must be 25; got ${show(vp.inputSchema.properties.limit)}`);

    // Default call receives view=lean and limit=25.
    const defRes = await mcp.client.callTool({ name: 'graph_view_and_page', arguments: {} });
    assert(!defRes.isError, `default call must succeed; got ${show(defRes)}`);
    assert(same(json(textOf(defRes)).data, { view: 'lean', limit: 25 }), `expected view=lean and limit=25; got ${textOf(defRes)}`);

    // Explicit caller override passes through unchanged.
    const fullRes = await mcp.client.callTool({ name: 'graph_view_and_page', arguments: { view: 'full', limit: 40 } });
    assert(!fullRes.isError, `explicit full call must succeed; got ${show(fullRes)}`);
    assert(same(json(textOf(fullRes)).data, { view: 'full', limit: 40 }), `expected view=full and limit=40; got ${textOf(fullRes)}`);

    // Invalid view still reaches the instance and is refused by the instance.
    const badRes = await mcp.client.callTool({ name: 'graph_view_and_page', arguments: { view: 'bogus' } });
    assert(badRes.isError === true && textOf(badRes).includes('invalid-input'), `invalid view refused by instance; got ${show(badRes)}`);

    // True older-instance paged read (has limit + cursor, no view): gets limit=25 and sends NO view.
    const olderTool = tools.find((t) => t.name === 'graph_older_paged');
    assert(olderTool && !olderTool.inputSchema.properties.view && olderTool.inputSchema.properties.limit.default === 25,
      `older paged read gets limit=25 and no view; got ${show(olderTool && olderTool.inputSchema.properties)}`);
    const olderRes = await mcp.client.callTool({ name: 'graph_older_paged', arguments: {} });
    assert(!olderRes.isError && same(json(textOf(olderRes)).data, { keys: ['limit'], limit: 25 }),
      `older paged read receives limit=25 without view; got ${textOf(olderRes)}`);

    // Non-paged read with small limit (graph_echo_inputs: limit default 3, no cursor) stays untouched.
    const echoTool = tools.find((t) => t.name === 'graph_echo_inputs');
    assert(echoTool.inputSchema.properties.limit.default === 3, `non-paged small limit stays 3; got ${show(echoTool.inputSchema.properties.limit)}`);
    const echoRes = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'compat' } });
    assert(!echoRes.isError && json(textOf(echoRes)).data.inputs.limit === 3, `graph_echo_inputs gets its own default 3; got ${textOf(echoRes)}`);
  } finally {
    await mcp.close();
  }

  // Real catalog advertises defaults generically across search, describe-node, walk, resolve, list-concepts, and rules checks.
  const realMcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const { tools } = await realMcp.client.listTools();
    const byName = new Map(tools.map((t) => [t.name, t]));
    assert(byName.get('graph_search').inputSchema.properties.view.default === 'lean'
      && byName.get('graph_search').inputSchema.properties.limit.default === 25,
      `real graph_search gets view=lean and limit=25`);
    assert(byName.get('graph_describe_node').inputSchema.properties.view.default === 'lean',
      `real graph_describe_node gets view=lean`);
    for (const paged of ['graph_walk', 'graph_resolve', 'graph_list_concepts', 'rules_check', 'rules_check_brain']) {
      const t = byName.get(paged);
      assert(t && t.inputSchema.properties.limit.default === 25, `real ${paged} gets limit=25; got ${show(t && t.inputSchema.properties.limit)}`);
    }
  } finally {
    await realMcp.close();
  }
});

test('C9: TAPESTRY_MCP_DEFAULTS=off disables MCP read defaults; invalid values stop the server at start', async () => {
  const defaultsOps = {
    'graph/view-and-page.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'view-and-page',
      summary: 'Fixture paged read with view option',
      inputs: {
        view: { schema: { type: 'string', enum: ['full', 'lean'], default: 'full' }, required: false, description: 'Answer shape' },
        limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 }, required: false, description: 'Page size' },
        cursor: { schema: { type: 'string' }, required: false, description: 'Cursor' },
      },
    }, {
      run: 'async run(inputs) { return { view: inputs.view, limit: inputs.limit }; }',
    }),
  };
  const inst = await startInstance('fixture-defaults-off', { files: fixtureCatalog(defaultsOps) });

  // off leaves declared schema defaults and call arguments untouched.
  const mcpOff = await connectMcp({
    TAPESTRY_INSTANCE: inst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_DEFAULTS: 'off',
  });
  try {
    const vp = (await mcpOff.client.listTools()).tools.find((t) => t.name === 'graph_view_and_page');
    assert(vp.inputSchema.properties.view.default === 'full' && vp.inputSchema.properties.limit.default === 50,
      `TAPESTRY_MCP_DEFAULTS=off keeps declared defaults full and 50; got ${show(vp.inputSchema.properties)}`);
    const res = await mcpOff.client.callTool({ name: 'graph_view_and_page', arguments: {} });
    assert(!res.isError && same(json(textOf(res)).data, { view: 'full', limit: 50 }),
      `TAPESTRY_MCP_DEFAULTS=off passes no MCP default overrides; got ${textOf(res)}`);
  } finally {
    await mcpOff.close();
  }

  // on behaves identically to unset.
  const mcpOn = await connectMcp({
    TAPESTRY_INSTANCE: inst.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_DEFAULTS: 'on',
  });
  try {
    const res = await mcpOn.client.callTool({ name: 'graph_view_and_page', arguments: {} });
    assert(!res.isError && same(json(textOf(res)).data, { view: 'lean', limit: 25 }),
      `TAPESTRY_MCP_DEFAULTS=on applies lean and 25; got ${textOf(res)}`);
  } finally {
    await mcpOn.close();
  }

  // Invalid values exit non-zero before contacting the instance.
  const mark = inst.mark();
  for (const bad of ['true', 'false', '0', 'ON', 'Off', '', ' ', '__proto__']) {
    const r = await spawnRawMcp({
      TAPESTRY_INSTANCE: inst.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_DEFAULTS: bad,
    }, 3000);
    assert(r.code !== 0, `TAPESTRY_MCP_DEFAULTS=${show(bad)} must exit non-zero; got ${r.code}`);
    assert(r.stdout.trim() === '', `invalid defaults setting must write nothing to stdout; got ${show(r.stdout)}`);
    assert(/TAPESTRY_MCP_DEFAULTS/.test(r.stderr) && /\bon\b/.test(r.stderr) && /\boff\b/.test(r.stderr),
      `stderr for ${show(bad)} must name TAPESTRY_MCP_DEFAULTS and valid values on/off; got ${show(r.stderr)}`);
  }
  assert(inst.since(mark).length === 0, 'invalid TAPESTRY_MCP_DEFAULTS must send zero requests to the instance');
});

// ── S: Sign-in, session reuse, 401 retry, CLI configuration (AC4; ADR 0001 D2, D3) ──────────────────────────────

test('S1: signs in once with the agent key and reuses the session across tool calls (AC4; ADR 0001 D2)', async () => {
  const mark = INST.mark();
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    await mcp.client.listTools();
    const r1 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'one' } });
    const r2 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'two' } });
    assert(!r1.isError && !r2.isError, 'both tool calls must succeed');
    const logins = INST.since(mark).filter((r) => r.path === '/api/auth/login-user');
    assert(logins.length === 1, `expected exactly 1 sign-in reused across calls; got ${logins.length}`);
  } finally {
    await mcp.close();
  }
});

test('S2: recovers from expired sessions via 401 re-sign-in, including a second expiry in the same server process (AC4; ADR 0001 D2)', async () => {
  const mark = INST.mark();
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const r1 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'before-forget-1' } });
    assert(!r1.isError, 'initial call must succeed');

    await control(INST, 'POST', '/forget');
    const r2 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'after-forget-1' } });
    assert(!r2.isError, `call after first /forget must re-sign-in and succeed; got ${show(r2)}`);

    await control(INST, 'POST', '/forget');
    const r3 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'after-forget-2' } });
    assert(!r3.isError, `call after second /forget in the same server process must also re-sign-in and succeed; got ${show(r3)}`);

    const logins = INST.since(mark).filter((r) => r.path === '/api/auth/login-user');
    assert(logins.length === 3, `expected 3 sign-ins (initial + 2 recoveries); got ${logins.length}`);
  } finally {
    await mcp.close();
  }
});

test('S3: an operation declared 401 is a refusal, never triggers re-sign-in or retry, and keeps the session valid (AC4; ADR 0001 D2)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const ok1 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'warm' } });
    assert(!ok1.isError, 'warm call must succeed');
    const mark = INST.mark();
    const runsBefore = await runsOf(INST, 'graph read-401');

    const res = await mcp.client.callTool({ name: 'graph_read_401', arguments: {} });
    assert(res.isError === true, `declared 401 must return isError: true; got ${show(res)}`);
    assert(textOf(res).includes('needs-approval'), `must name declared code needs-approval; got ${show(textOf(res))}`);
    assert((await runsOf(INST, 'graph read-401')) === runsBefore + 1, 'declared 401 must run once, never retried');

    const ok2 = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'still-signed-in' } });
    assert(!ok2.isError, 'kept session must still work after declared 401');
    const logins = INST.since(mark).filter((r) => r.path === '/api/auth/login-user');
    assert(logins.length === 0, `declared 401 must not trigger any re-sign-in; got ${logins.length}`);
  } finally {
    await mcp.close();
  }
});

test('S4: configuration shares CLI env and home settings: TAPESTRY_PROFILE + config.json and TAPESTRY_SECRET_KEY (AC4; ADR 0001 D2)', async () => {
  // Profile + config.json with default instance
  const home = newHome();
  fs.mkdirSync(path.join(home, 'keys'), { recursive: true, mode: 0o700 });
  const profKey = path.join(home, 'keys', 'reader');
  fs.writeFileSync(profKey, `${ADMIN.nsec}${NL}`, { mode: 0o600 });
  fs.chmodSync(profKey, 0o600);
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({
    instance: INST.url,
    profiles: { reader: { keyFile: 'keys/reader' } },
  }), { mode: 0o600 });

  const mcp1 = await connectMcp({ TAPESTRY_HOME: home, TAPESTRY_PROFILE: 'reader' });
  try {
    const res = await mcp1.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'via-profile' } });
    assert(!res.isError, `profile config call must succeed; got ${show(res)}`);
    const body = json(textOf(res));
    assert(body && body.data && body.data.pubkey === ADMIN.pubkey, `must sign in as profile key; got ${show(body)}`);
  } finally {
    await mcp1.close();
  }

  // TAPESTRY_SECRET_KEY directly (no key file)
  const home2 = newHome();
  const mcp2 = await connectMcp({ TAPESTRY_HOME: home2, TAPESTRY_INSTANCE: INST.url, TAPESTRY_SECRET_KEY: ADMIN.nsec });
  try {
    const res = await mcp2.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'via-env-secret' } });
    assert(!res.isError, `TAPESTRY_SECRET_KEY call must succeed; got ${show(res)}`);
    for (const f of filesUnder(home2)) {
      assert(!holdsSecret(fs.readFileSync(f, 'utf8')), `home file ${f} must never store secret key`);
    }
  } finally {
    await mcp2.close();
  }
});

test('S5: invalid local configuration stops the server at start with a plain error on stderr and non-zero exit (AC4)', async () => {
  const looseKey = keyFile(ADMIN, 0o644);
  const cases = [
    ['missing instance', { TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE }, /instance/i],
    ['missing key', { TAPESTRY_HOME: newHome(), TAPESTRY_INSTANCE: INST.url }, /key/i],
    ['loose key file', { TAPESTRY_HOME: newHome(), TAPESTRY_INSTANCE: INST.url, TAPESTRY_KEY_FILE: looseKey }, /chmod 600|other users/i],
    ['plain http non-loopback', { TAPESTRY_HOME: newHome(), TAPESTRY_INSTANCE: 'http://tapestry.example.com', TAPESTRY_KEY_FILE: ADMIN_KEY_FILE }, /https/i],
  ];
  const mark = INST.mark();
  for (const [label, env, pattern] of cases) {
    const r = await spawnRawMcp(env);
    assert(r.code !== 0, `${label}: expected non-zero exit; got ${r.code}`);
    assert(r.stdout.trim() === '', `${label}: must write nothing to stdout; got ${show(r.stdout)}`);
    assert(pattern.test(r.stderr), `${label}: stderr must match ${pattern}; got ${show(r.stderr)}`);
    assert(!holdsSecret(r.stderr), `${label}: stderr must never leak a secret`);
  }
  assert(INST.since(mark).length === 0, 'invalid startup config must send zero requests to the instance');
});

test('S6: a stranger key (neither owner nor admin) fails cleanly without leaking any secret (AC4)', async () => {
  mustExist(BIN, `${ADR} Implementation notes`);
  let failed = false;
  let msg = '';
  let mcp = null;
  try {
    mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: STRANGER_KEY_FILE });
    await mcp.client.listTools();
  } catch (e) {
    failed = true;
    msg = `${String(e && e.message ? e.message : e)}\n${mcp ? mcp.stderr() : ''}`;
  } finally {
    if (mcp) await mcp.close();
  }
  assert(failed, 'stranger key connection or tools/list must fail');
  assert(/neither|owner|admin|not allowed|403|closed/i.test(msg), `stranger error must explain access refusal; got ${show(msg)}`);
  assert(!holdsSecret(msg), 'stranger error must never leak secret');
});

// ── N: Instructions generated from SKILL.md (AC5; ADR 0001) ─────────────────────────────────────────────────────

test('N1: MCP instructions carry answering rules and match SKILL.md jobs table mapped to offered tool names (AC5)', async () => {
  const skillText = fs.readFileSync(SKILL, 'utf8');
  const jobs = parseSkillJobs(skillText);
  assert(jobs.length >= 6, `SKILL.md jobs table must have rows; got ${jobs.length}`);

  const mcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const instructions = mcp.client.getInstructions();
    assert(typeof instructions === 'string' && instructions.length > 100, `server must send MCP instructions; got ${show(instructions)}`);
    const { tools } = await mcp.client.listTools();
    const offered = new Set(tools.map((t) => t.name));

    // General answering rules required by Story 1 AC5
    assert(/graph_walk/.test(instructions) && /follow/i.test(instructions), 'instructions must say to follow links with graph_walk before answering');
    assert(/not in the graph|not found/i.test(instructions) && /search/i.test(instructions) && /walk/i.test(instructions),
      'instructions must say something is not in the graph only after a search and a walk found nothing');
    assert(/one call/i.test(instructions) && /many/i.test(instructions),
      'instructions must prefer one call returning many nodes to many calls returning one');
    assert(/cursor.*not null.*more pages/i.test(instructions),
      `instructions must state that a cursor that is not null means more pages exist; got ${show(instructions)}`);
    const answeringRules = (instructions.split('## Answering rules')[1] || '').split(`${NL}## `)[0];
    assert(
      answeringRules.includes('`graph_list_relationships`') && answeringRules.includes('`leftOut`') && /second link/i.test(answeringRules),
      `instructions' Answering rules must carry \`graph_list_relationships\` with \`leftOut\` and the walk second-link warning; got ${show(answeringRules)}`,
    );

    // Every offered tool in SKILL.md's jobs table must appear in instructions under its job
    let checkedOffered = 0;
    for (const { job, ops } of jobs) {
      const offeredInJob = ops.map((o) => toolName(o.group, o.name)).filter((n) => offered.has(n));
      const unofferedInJob = ops.map((o) => toolName(o.group, o.name)).filter((n) => !offered.has(n));
      if (offeredInJob.length > 0) {
        assert(instructions.includes(job), `instructions must include job "${job}"`);
        const jobLine = instructions.split(NL).find((l) => l.startsWith(`| ${job} |`));
        assert(jobLine, `instructions must carry a jobs table row for "${job}"`);
        for (const t of offeredInJob) {
          assert(jobLine.includes(`\`${t}\``), `instructions row for "${job}" must list offered tool \`${t}\``);
          checkedOffered++;
        }
        for (const t of unofferedInJob) {
          assert(!jobLine.includes(`\`${t}\``), `instructions row for "${job}" must NOT list unoffered tool \`${t}\``);
        }
      } else {
        const jobLine = instructions.split(NL).find((l) => l.startsWith(`| ${job} |`));
        assert(!jobLine, `instructions jobs table must not list empty/unoffered job "${job}"`);
      }
    }
    assert(checkedOffered > 0, `the offered real-catalog reads the skill names must appear in instructions; got ${checkedOffered}`);
  } finally {
    await mcp.close();
  }
});

test('N2: instructions are generated at run time from SKILL.md, not hand-copied into clients/mcp (AC5; ADR 0001 D1)', () => {
  const codeFiles = filesUnder(MCP_DIR).filter((f) => /\.(js|mjs|cjs)$/.test(f));
  assert(codeFiles.length >= 2, `clients/mcp must contain JS source files; found ${codeFiles.length}`);
  const sampleReadOps = [
    'list-concepts', 'list_concepts',
    'describe-tapestry', 'describe_tapestry',
    'list-validation-nodes', 'list_validation_nodes',
    'describe-stored-json', 'describe_stored_json',
    'check-brain', 'check_brain',
  ];
  for (const f of codeFiles) {
    const src = fs.readFileSync(f, 'utf8');
    for (const token of sampleReadOps) {
      assert(!src.includes(token), `${path.relative(ROOT, f)} must not hardcode read operation '${token}' (generate from SKILL.md and the instance list)`);
    }
  }
});

/** The real catalog's reads that are not never-offered, as tool names, from the loader (no count pinned). */
function realAllowedReads() {
  const { loadOperations } = require(path.join(ROOT, 'src/operations'));
  return loadOperations().operations
    .filter((o) => o.kind === 'read' && o.access !== 'owner-only' && o.group !== 'lifecycle' && !DELETE_LIKE_NAMES.includes(o.name))
    .map((o) => toolName(o.group, o.name));
}

// ── W: Gated write phases (Story 2, ADR mcp-server/0002) ────────────────────────────────────────────────────────

const PHASE_1_TOOLS = ['graph_add_relationship', 'graph_create_concept', 'graph_create_element', 'graph_create_set'];
const PHASE_2_TOOLS = [
  'graph_add_property',
  'graph_add_relationship',
  'graph_add_to_concept',
  'graph_create_concept',
  'graph_create_element',
  'graph_create_set',
  'graph_update_node',
  'graph_update_property',
];

test('W1: TAPESTRY_MCP_WRITES unset or off offers zero writes while reads remain available (Story 2 AC1; ADR 0002)', async () => {
  for (const val of [undefined, 'off']) {
    const mcp = await connectMcp({
      TAPESTRY_INSTANCE: WRITES_INST.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      ...(val !== undefined ? { TAPESTRY_MCP_WRITES: val } : {}),
    });
    try {
      const names = (await mcp.client.listTools()).tools.map((t) => t.name);
      assert(names.includes('graph_echo_inputs'), `mode ${show(val)}: reads must be offered`);
      for (const w of PHASE_2_TOOLS) {
        assert(!names.includes(w), `mode ${show(val)}: write ${w} must not be offered`);
      }
    } finally {
      await mcp.close();
    }
  }
});

test('W2: invalid TAPESTRY_MCP_WRITES values stop the server at start with a plain error and zero requests (Story 2 AC1; ADR 0002)', async () => {
  const mark = WRITES_INST.mark();
  for (const bad of ['phase-3', 'all', 'on', 'true', 'PHASE-1', 'Off', 'writes', '', ' ', 'toString', '__proto__', 'constructor', 'hasOwnProperty']) {
    const r = await spawnRawMcp({
      TAPESTRY_INSTANCE: WRITES_INST.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_WRITES: bad,
    }, 3000);
    assert(r.code !== 0, `TAPESTRY_MCP_WRITES=${show(bad)} must exit non-zero; got ${r.code}`);
    assert(r.stdout.trim() === '', `invalid writes setting must write nothing to stdout; got ${show(r.stdout)}`);
    assert(/TAPESTRY_MCP_WRITES/.test(r.stderr) && /phase-1/.test(r.stderr) && /phase-2/.test(r.stderr) && /off/.test(r.stderr),
      `stderr for ${show(bad)} must name TAPESTRY_MCP_WRITES and valid values; got ${show(r.stderr)}`);
  }
  assert(WRITES_INST.since(mark).length === 0, 'invalid TAPESTRY_MCP_WRITES must send zero requests to the instance');
});

test('W3: TAPESTRY_MCP_WRITES=phase-1 on the real catalog offers every allowed read plus phase-1 writes with write annotations (Story 2 AC2; ADR 0002)', async () => {
  const mcp = await connectMcp({
    TAPESTRY_INSTANCE: REAL.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const { tools } = await mcp.client.listTools();
    const names = tools.map((t) => t.name).sort();
    assert(tools.length === realAllowedReads().length + PHASE_1_TOOLS.length, `phase-1 on real catalog must offer every allowed read plus ${PHASE_1_TOOLS.length} writes (no count pinned); got ${tools.length}`);
    for (const w of PHASE_1_TOOLS) {
      const tool = tools.find((t) => t.name === w);
      assert(tool, `phase-1 must offer ${w}`);
      assert(tool.annotations && tool.annotations.readOnlyHint === false, `${w} must have readOnlyHint: false; got ${show(tool.annotations)}`);
      assert(tool.annotations.destructiveHint === true, `${w} must have destructiveHint: true`);
      assert(tool.annotations.idempotentHint === true, `${w} has repeatKey so idempotentHint must be true`);
      assert(tool.inputSchema && tool.inputSchema.type === 'object' && Object.keys(tool.inputSchema.properties || {}).length > 0,
        `${w} must carry its declared input schema`);
    }
    for (const p2Only of ['graph_update_node', 'graph_add_to_concept', 'graph_add_property', 'graph_update_property']) {
      assert(!names.includes(p2Only), `phase-1 must NOT offer phase-2-only write ${p2Only}`);
    }
  } finally {
    await mcp.close();
  }
});

test('W4: TAPESTRY_MCP_WRITES=phase-2 on the real catalog offers every allowed read plus all 8 phase-1 and phase-2 writes (Story 2 AC2; ADR 0002)', async () => {
  const mcp = await connectMcp({
    TAPESTRY_INSTANCE: REAL.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-2',
  });
  try {
    const { tools } = await mcp.client.listTools();
    const names = tools.map((t) => t.name).sort();
    assert(tools.length === realAllowedReads().length + PHASE_2_TOOLS.length, `phase-2 on real catalog must offer every allowed read plus ${PHASE_2_TOOLS.length} writes (no count pinned); got ${tools.length}`);
    for (const w of PHASE_2_TOOLS) {
      const tool = tools.find((t) => t.name === w);
      assert(tool, `phase-2 must offer ${w}`);
      assert(tool.annotations && tool.annotations.readOnlyHint === false, `${w} must have readOnlyHint: false`);
    }
    for (const excludedWrite of ['graph_batch', 'graph_set_schema', 'export_nostr', 'import_nostr', 'rules_repair']) {
      assert(!names.includes(excludedWrite), `phase-2 must NOT offer ${excludedWrite}`);
    }
  } finally {
    await mcp.close();
  }
});

test('W5: every operation named in clients/mcp/src/phases.js is a non-excluded write in the real catalog (Story 2 AC3; ADR 0002)', async () => {
  const phasesFile = path.join(MCP_DIR, 'src/phases.js');
  mustExist(phasesFile, 'ADR mcp-server/0002 Implementation notes');
  const mod = await import(pathToFileURL(phasesFile).href);
  assert(mod.WRITE_PHASES && typeof mod.WRITE_PHASES === 'object', 'phases.js must export WRITE_PHASES');
  const { loadOperations } = require(path.join(ROOT, 'src/operations'));
  const { operations } = loadOperations();
  const byFull = new Map(operations.map((o) => [`${o.group} ${o.name}`, o]));

  assert(same(Object.keys(mod.WRITE_PHASES).sort(), ['off', 'phase-1', 'phase-2']),
    `WRITE_PHASES keys must be off, phase-1, phase-2; got ${show(Object.keys(mod.WRITE_PHASES))}`);
  assert(mod.WRITE_PHASES.off.length === 0, 'off phase must be empty');
  assert(mod.WRITE_PHASES['phase-1'].length === 4, `phase-1 must have 4 writes; got ${show(mod.WRITE_PHASES['phase-1'])}`);
  assert(mod.WRITE_PHASES['phase-2'].length === 8, `phase-2 must have 8 writes; got ${show(mod.WRITE_PHASES['phase-2'])}`);

  for (const [phase, entries] of Object.entries(mod.WRITE_PHASES)) {
    for (const full of entries) {
      const op = byFull.get(full);
      assert(op, `phase '${phase}' names '${full}', which does not exist in src/operations/catalog`);
      assert(op.kind === 'write', `phase '${phase}' entry '${full}' must be kind 'write'; got ${show(op.kind)}`);
      assert(op.access !== 'owner-only', `phase '${phase}' entry '${full}' must not be owner-only`);
      assert(op.group !== 'lifecycle', `phase '${phase}' entry '${full}' must not be in lifecycle`);
      assert(!DELETE_LIKE_NAMES.includes(op.name), `phase '${phase}' entry '${full}' must not be delete-like`);
    }
  }
  for (const p1 of mod.WRITE_PHASES['phase-1']) {
    assert(mod.WRITE_PHASES['phase-2'].includes(p1), `phase-2 must include phase-1 entry '${p1}'`);
  }
});

test('W6: calling enabled phase-1 and phase-2 writes sends POST with typed JSON body and surfaces refusals with codes (Story 2 AC2; ADR 0002)', async () => {
  const mcp1 = await connectMcp({
    TAPESTRY_INSTANCE: WRITES_INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const mark = WRITES_INST.mark();
    const res = await mcp1.client.callTool({
      name: 'graph_create_element',
      arguments: { concept: 'c-1', name: 'Widget', fields: { color: 'blue', count: 2 }, tolerate: true },
    });
    assert(!res.isError, `phase-1 create-element must succeed; got ${show(res)}`);
    const body = json(textOf(res));
    assert(body && body.success === true && body.data.outcome === 'created', `expected created outcome; got ${show(body)}`);
    assert(same(body.data.inputs, { concept: 'c-1', name: 'Widget', fields: { color: 'blue', count: 2 }, tolerate: true }),
      `write body must arrive typed as JSON; got ${show(body.data.inputs)}`);
    const sent = WRITES_INST.since(mark).filter((r) => r.path === '/api/tapestry/graph/create-element');
    assert(sent.length === 1 && sent[0].method === 'POST', `expected one POST to create-element; got ${show(sent)}`);

    // Declared write refusal
    const refused = await mcp1.client.callTool({
      name: 'graph_create_element',
      arguments: { concept: 'c-1', name: '__bad__' },
    });
    assert(refused.isError === true, `write refusal must return isError: true; got ${show(refused)}`);
    assert(textOf(refused).includes('invalid-fields'), `write refusal must name code invalid-fields; got ${show(textOf(refused))}`);
  } finally {
    await mcp1.close();
  }

  const mcp2 = await connectMcp({
    TAPESTRY_INSTANCE: WRITES_INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-2',
  });
  try {
    const res = await mcp2.client.callTool({
      name: 'graph_update_node',
      arguments: { node: 'n-1', name: 'Renamed' },
    });
    assert(!res.isError, `phase-2 update-node must succeed; got ${show(res)}`);
    const body = json(textOf(res));
    assert(body && body.success === true && body.data.updated === true, `expected updated: true; got ${show(body)}`);
  } finally {
    await mcp2.close();
  }
});

test('W7: a write named in a phase that the instance does not list is omitted and warned once on stderr (Story 2 AC5; ADR 0002)', async () => {
  // INST does not declare any of the four phase-1 writes.
  const mcp = await connectMcp({
    TAPESTRY_INSTANCE: INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const r1 = await mcp.client.listTools();
    const names = r1.tools.map((t) => t.name);
    assert(
      !names.includes('graph_create_element')
      && !names.includes('graph_add_relationship')
      && !names.includes('graph_create_concept')
      && !names.includes('graph_create_set'),
      'missing phase writes must not appear in tools/list',
    );
    // Call tools/list a second time to verify warning is emitted only once per missing write.
    await mcp.client.listTools();
    // Give stderr pipe a brief tick to flush
    await new Promise((r) => setTimeout(r, 100));
    const err = mcp.stderr();
    for (const opName of ['graph create-element', 'graph add-relationship', 'graph create-concept', 'graph create-set']) {
      const matches = (err.match(new RegExp(opName, 'g')) || []).length;
      assert(matches === 1, `expected '${opName}' warned exactly once on stderr; got ${matches} in ${show(err)}`);
    }
  } finally {
    await mcp.close();
  }
});

test('W8: Rule 6 (no owner-only, lifecycle or delete-like tool) holds on every phase across fixture and real catalogs (Story 2 AC4; ADR 0002)', async () => {
  const { loadOperations } = require(path.join(ROOT, 'src/operations'));
  const realOps = loadOperations().operations;
  const realNever = new Set(
    realOps
      .filter((o) => o.access === 'owner-only' || o.group === 'lifecycle' || DELETE_LIKE_NAMES.includes(o.name))
      .map((o) => toolName(o.group, o.name)),
  );
  for (const phase of ['off', 'phase-1', 'phase-2']) {
    for (const [label, inst, kf] of [
      ['fixture-owner', WRITES_INST, OWNER_KEY_FILE],
      ['real-owner', REAL, OWNER_KEY_FILE],
      ['real-admin', REAL, ADMIN_KEY_FILE],
    ]) {
      const mcp = await connectMcp({
        TAPESTRY_INSTANCE: inst.url,
        TAPESTRY_HOME: newHome(),
        TAPESTRY_KEY_FILE: kf,
        TAPESTRY_MCP_WRITES: phase,
      });
      try {
        const names = (await mcp.client.listTools()).tools.map((t) => t.name);
        assert(!names.some((n) => n.startsWith('lifecycle_')), `${phase}/${label}: no lifecycle_* allowed`);
        assert(!names.includes('graph_owner_read'), `${phase}/${label}: owner-only read must never appear`);
        for (const del of DELETE_LIKE_NAMES) {
          assert(!names.includes(toolName('graph', del)), `${phase}/${label}: delete-like ${del} must never appear`);
        }
        if (inst === REAL) {
          const leaked = names.filter((n) => realNever.has(n));
          assert(leaked.length === 0, `${phase}/${label}: never-offered real ops leaked: ${show(leaked)}`);
        }
      } finally {
        await mcp.close();
      }
    }
  }
});

test('W9: calling a write outside the active phase returns an MCP error and never reaches the instance (Story 2 AC5; ADR 0002)', async () => {
  // Server runs phase-1; client attempts cached phase-2 write + unapproved write + delete.
  const mcp = await connectMcp({
    TAPESTRY_INSTANCE: WRITES_INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: OWNER_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    // Control call proves connection works.
    const ok = await mcp.client.callTool({ name: 'graph_add_relationship', arguments: { from: 'a', to: 'b', type: 'T' } });
    assert(!ok.isError, `phase-1 control call must succeed; got ${show(ok)}`);

    const mark = WRITES_INST.mark();
    const uBefore = await runsOf(WRITES_INST, 'graph update-node');
    const wBefore = await runsOf(WRITES_INST, 'graph write-thing');
    const dBefore = await runsOf(WRITES_INST, 'graph delete-node');

    for (const disallowed of ['graph_update_node', 'graph_add_to_concept', 'graph_write_thing', 'graph_delete_node', 'lifecycle_owner_thing']) {
      const res = await mcp.client.callTool({ name: disallowed, arguments: { node: 'n-1', n: 1 } });
      assert(res.isError === true, `phase-1 must refuse ${disallowed} as isError: true; got ${show(res)}`);
      const body = json(textOf(res));
      assert(body && body.code === 'tool-not-offered', `phase-1 must refuse ${disallowed} as tool-not-offered by the server itself; got ${show(body)}`);
    }
    const sent = WRITES_INST.since(mark);
    assert(sent.length === 0, `disallowed writes must never reach instance; sent ${show(sent.map((r) => `${r.method} ${r.path}`))}`);
    assert((await runsOf(WRITES_INST, 'graph update-node')) === uBefore, 'update-node must not run in phase-1');
    assert((await runsOf(WRITES_INST, 'graph write-thing')) === wBefore, 'write-thing must not run in phase-1');
    assert((await runsOf(WRITES_INST, 'graph delete-node')) === dBefore, 'delete-node must not run in phase-1');
  } finally {
    await mcp.close();
  }
});

test('W10: instructions and README state which writes are on for each phase (Story 2 AC6; ADR 0002)', async () => {
  const mcp1 = await connectMcp({
    TAPESTRY_INSTANCE: REAL.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-1',
  });
  try {
    const ins1 = mcp1.client.getInstructions();
    assert(/phase-1/.test(ins1), `phase-1 instructions must name phase-1; got ${show(ins1.slice(0, 300))}`);
    for (const w of PHASE_1_TOOLS) {
      assert(ins1.includes(`\`${w}\``), `phase-1 instructions must name ${w}`);
    }
    assert(!ins1.includes('`graph_update_node`'), 'phase-1 instructions must NOT list phase-2-only writes');
  } finally {
    await mcp1.close();
  }

  const mcp2 = await connectMcp({
    TAPESTRY_INSTANCE: REAL.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'phase-2',
  });
  try {
    const ins2 = mcp2.client.getInstructions();
    assert(/phase-2/.test(ins2), `phase-2 instructions must name phase-2; got ${show(ins2.slice(0, 300))}`);
    for (const w of PHASE_2_TOOLS) {
      assert(ins2.includes(`\`${w}\``), `phase-2 instructions must name ${w}`);
    }
    assert(!ins2.includes('`graph_delete_node`'), 'phase-2 instructions must NOT list delete tools');
  } finally {
    await mcp2.close();
  }

  const readme = fs.readFileSync(README, 'utf8');
  for (const re of [/TAPESTRY_MCP_WRITES/, /phase-1/, /phase-2/, /create-element/, /add-relationship/, /create-concept/, /create-set/, /update-node/, /add-to-concept/, /add-property/, /update-property/]) {
    assert(re.test(readme), `clients/mcp/README.md must cover ${re}`);
  }
  const stdioP1Row = readme.split(NL).find((line) => line.startsWith('| `phase-1` (stdio) |')) || '';
  for (const opName of ['graph create-element', 'graph add-relationship', 'graph create-concept', 'graph create-set']) {
    assert(stdioP1Row.includes(`\`${opName}\``), `clients/mcp/README.md phase-1 (stdio) row must name ${opName}; got ${show(stdioP1Row)}`);
  }
});

test('W11: graph_create_concept and graph_create_set stay refused when writes are off and send one POST each in phase-1 and phase-2 (ADR 0002 Amendment 2)', async () => {
  const conceptArgs = { name: 'coffee house', plural: 'coffee houses', description: 'Places serving coffee' };
  const setArgs = { parent: 'sup-1', name: 'roasters', description: 'Local roasters' };

  const mcpOff = await connectMcp({
    TAPESTRY_INSTANCE: WRITES_INST.url,
    TAPESTRY_HOME: newHome(),
    TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
    TAPESTRY_MCP_WRITES: 'off',
  });
  try {
    const names = (await mcpOff.client.listTools()).tools.map((t) => t.name);
    assert(!names.includes('graph_create_concept') && !names.includes('graph_create_set'),
      `writes off must omit graph_create_concept and graph_create_set; got ${show(names)}`);
    const mark = WRITES_INST.mark();
    const ccBefore = await runsOf(WRITES_INST, 'graph create-concept');
    const csBefore = await runsOf(WRITES_INST, 'graph create-set');
    for (const [tool, args] of [['graph_create_concept', conceptArgs], ['graph_create_set', setArgs]]) {
      const res = await mcpOff.client.callTool({ name: tool, arguments: args });
      assert(res.isError === true, `writes off must refuse ${tool} as isError: true; got ${show(res)}`);
      const body = json(textOf(res));
      assert(body && body.code === 'tool-not-offered', `writes off must refuse ${tool} as tool-not-offered; got ${show(body)}`);
    }
    assert(WRITES_INST.since(mark).length === 0, 'writes off must send zero requests for refused create-concept/create-set calls');
    assert((await runsOf(WRITES_INST, 'graph create-concept')) === ccBefore, 'create-concept must not run when writes are off');
    assert((await runsOf(WRITES_INST, 'graph create-set')) === csBefore, 'create-set must not run when writes are off');
  } finally {
    await mcpOff.close();
  }

  for (const phase of ['phase-1', 'phase-2']) {
    const mcp = await connectMcp({
      TAPESTRY_INSTANCE: WRITES_INST.url,
      TAPESTRY_HOME: newHome(),
      TAPESTRY_KEY_FILE: ADMIN_KEY_FILE,
      TAPESTRY_MCP_WRITES: phase,
    });
    try {
      const names = (await mcp.client.listTools()).tools.map((t) => t.name);
      assert(names.includes('graph_create_concept') && names.includes('graph_create_set'),
        `${phase} must offer graph_create_concept and graph_create_set; got ${show(names)}`);

      const markConcept = WRITES_INST.mark();
      const ccRes = await mcp.client.callTool({ name: 'graph_create_concept', arguments: conceptArgs });
      assert(!ccRes.isError, `${phase} graph_create_concept must succeed; got ${show(ccRes)}`);
      const ccBody = json(textOf(ccRes));
      assert(ccBody && ccBody.success === true && ccBody.data.outcome === 'created', `${phase} expected created concept; got ${show(ccBody)}`);
      assert(same(ccBody.data.inputs, conceptArgs), `${phase} create-concept inputs mismatch; got ${show(ccBody.data.inputs)}`);
      const ccSent = WRITES_INST.since(markConcept).filter((r) => r.path === '/api/tapestry/graph/create-concept');
      assert(ccSent.length === 1 && ccSent[0].method === 'POST', `${phase} expected one POST to create-concept; got ${show(ccSent)}`);

      const markSet = WRITES_INST.mark();
      const csRes = await mcp.client.callTool({ name: 'graph_create_set', arguments: setArgs });
      assert(!csRes.isError, `${phase} graph_create_set must succeed; got ${show(csRes)}`);
      const csBody = json(textOf(csRes));
      assert(csBody && csBody.success === true && csBody.data.outcome === 'created', `${phase} expected created set; got ${show(csBody)}`);
      assert(same(csBody.data.inputs, setArgs), `${phase} create-set inputs mismatch; got ${show(csBody.data.inputs)}`);
      const csSent = WRITES_INST.since(markSet).filter((r) => r.path === '/api/tapestry/graph/create-set');
      assert(csSent.length === 1 && csSent[0].method === 'POST', `${phase} expected one POST to create-set; got ${show(csSent)}`);
    } finally {
      await mcp.close();
    }
  }
});

test('N3: the answering rules come from SKILL.md\'s "## Answering" section, with operations named as tools; clients/mcp holds none of its own (AC5; ADR 0001 D1)', async () => {
  const skillText = fs.readFileSync(SKILL, 'utf8');
  const at = skillText.indexOf(`${NL}## Answering${NL}`);
  assert(at >= 0, 'SKILL.md must have a "## Answering" section');
  const after = skillText.slice(at + 1);
  const next = after.indexOf(`${NL}## `);
  const rules = (next >= 0 ? after.slice(0, next) : after).split(NL).filter((l) => l.startsWith('- '));
  assert(rules.length >= 4, `the skill's Answering section must hold its rules as bullets; got ${show(rules)}`);
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const instructions = mcp.client.getInstructions();
    for (const rule of rules) {
      const asTools = rule.replace(/`([a-z]+) ([a-z][a-z0-9-]*)`/g, (m, g, n) => `\`${toolName(g, n)}\``);
      assert(instructions.includes(asTools), `instructions must carry the skill's rule as written, operations named as tools: ${show(asTools)}`);
    }
  } finally {
    await mcp.close();
  }
  const src = fs.readFileSync(path.join(MCP_DIR, 'src/instructions.js'), 'utf8');
  for (const phrase of ['not in the graph', 'Prefer one call', 'follow the links']) {
    assert(!src.includes(phrase), `clients/mcp/src/instructions.js must not hold the answering rule "${phrase}" itself; it lives in SKILL.md`);
  }
});

test('N4: a skill missing "## Answering" or "## The operations, by job" stops the server before it serves (AC5; ADR 0001 D1)', async () => {
  const skillText = fs.readFileSync(SKILL, 'utf8');
  const { createTapestryMcpFactory } = await import(pathToFileURL(path.join(MCP_DIR, 'src/server.js')).href);
  const config = { policy: { writes: 'off', allowedWrites: new Set() }, writesNote: 'Writes are disabled.' };
  const client = { origin: 'http://127.0.0.1:1', fetchOperations: async () => { throw new Error('must not be called'); } };
  for (const heading of ['## Answering', '## The operations, by job']) {
    const broken = skillText.split(`${NL}${heading}${NL}`).join(`${NL}## Renamed${NL}`);
    assert(broken !== skillText, `fixture: SKILL.md must contain ${heading}`);
    let threw = null;
    try { createTapestryMcpFactory({ client, config, skillMarkdown: broken, onWarning: () => {} }); } catch (e) { threw = e; }
    assert(threw && threw.message.includes(heading), `a skill without "${heading}" must stop the server at start, naming the heading; got ${show(threw && threw.message)}`);
  }
});

/** The settled opening words (ADR 0001 Amendment 2026-12-30), for one address or, with null, without one. */
function openingWords(address) {
  const at = address ? `, at ${address}` : '';
  return [
    `This connects you to one brain: a graph of what its owner has put in it${at}.`,
    '',
    '## When to use it',
    '- When your person asks about themselves, their work or anything they may have put in their brain, look here first, before your own memory and before other sources. If you answer from somewhere else, say so.',
    `- If more than one brain is connected, name the one you read.${address ? ` This one is ${address}.` : ''}`,
    '',
    '## How to work in it',
    '- The brain may hold its own method. If you were given that method as a page, use the page. Otherwise, before your first answer, look up the entry whose whole name is "answering from a graph" with `graph_resolve` and read it first: it says where its steps and their rules are. The steps are entries of their own, linked from it. Walk to them and take them in the order their names give. Before you add anything, do the same with "building a graph from sources". If the brain has neither entry, the rules below are enough.',
    '',
    '## Where a write goes',
    `- What you save here is saved in this brain${at}. A key that begins \`local#\` marks an entry made in this brain. It does not mean the entry is on your person's computer.`,
  ].join(NL);
}

test('N5: over stdio the instructions open with the settled words, naming the brain by its host in three places, then the writes note, then the answering rules (ADR 0001 Amendment 2026-12-30)', async () => {
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const instructions = mcp.client.getInstructions();
    const { host } = new URL(REAL.url);
    const want = [openingWords(host), '', 'Writes are disabled (TAPESTRY_MCP_WRITES=off; reads only).', '', '## Answering rules', ''].join(NL);
    assert(instructions.startsWith(want), `instructions must open with the settled words; got ${show(instructions.slice(0, want.length))}`);
    assert(instructions.split(host).length === 4, `the address must appear in three places; got ${instructions.split(host).length - 1}`);
    assert(!instructions.includes(REAL.url), 'the address must be the host, not the whole URL');
  } finally {
    await mcp.close();
  }
});

test('N6: without an address the opening words still read whole, and everything after the writes note is the skill\'s, the same with an address or without (ADR 0001 Amendment 2026-12-30)', async () => {
  const { buildInstructions } = await import(pathToFileURL(path.join(MCP_DIR, 'src/instructions.js')).href);
  const skillMarkdown = fs.readFileSync(SKILL, 'utf8');
  const writesNote = 'The writes note.';
  const asTools = (text) => text.replace(/`([a-z]+) ([a-z][a-z0-9-]*)`/g, (m, g, n) => `\`${toolName(g, n)}\``);
  const rules = skillMarkdown.split(`${NL}## Answering${NL}`)[1].split(`${NL}## `)[0].split(NL).filter((l) => l.startsWith('- '));
  const rows = parseSkillJobs(skillMarkdown).filter(({ ops }) => ops.length > 0)
    .map(({ job, ops }) => `| ${job} | ${ops.map((o) => `\`${toolName(o.group, o.name)}\``).join(', ')} |`);
  const rest = [
    '', writesNote, '', '## Answering rules', ...rules.map(asTools), '', '## Offered tools, by job', '', '| Job | Tools |', '|---|---|', ...rows,
    '', 'Each tool\'s exact input schema, description and annotations come from `tools/list` on this instance.',
  ].join(NL);
  for (const [label, brainAddress] of [['a host', 'book.tapestry.ninja'], ['a host and port', 'localhost:8080'], ['null', null], ['nothing', undefined], ['an empty text', '']]) {
    const got = buildInstructions({ skillMarkdown, writesNote, brainAddress });
    const want = `${openingWords(brainAddress || null)}${NL}${rest}`;
    assert(got === want, `with ${label} as the address the instructions must be the opening words and the unchanged rest; got ${show(got)}`);
  }
  const bare = openingWords(null);
  assert(!/undefined|null|\bat\s*[,.]|This one is/.test(bare), `the words without an address must leave no gap; got ${show(bare)}`);
});

test('N7: the brain\'s address is the instance\'s host, and none, whatever that host is, when the connector serves other machines (ADR 0001 Amendment 2026-12-30)', async () => {
  const { brainAddressOf } = await import(pathToFileURL(path.join(MCP_DIR, 'src/brain-address.js')).href);
  const pub = 'https://mcp.example.com';
  for (const [origin, publicUrl, want] of [
    ['https://book.tapestry.ninja', undefined, 'book.tapestry.ninja'],
    ['https://book.tapestry.ninja', pub, null],
    ['https://brain-7:8443', pub, null],
    ['https://10.0.0.7', pub, null],
    ['https://book.tapestry.ninja', 'http://localhost:8787', 'book.tapestry.ninja'],
    ['https://book.tapestry.ninja:8443', null, 'book.tapestry.ninja:8443'],
    ['http://localhost:8080', null, 'localhost:8080'],
    ['http://localhost:8080', 'http://127.0.0.1:8787', 'localhost:8080'],
    ['http://[::1]:8080', null, '[::1]:8080'],
    ['http://localhost:8080', pub, null],
    ['http://127.0.0.1:8080', pub, null],
    ['http://[::1]:8080', pub, null],
    ['http://brain.localhost:8080', pub, null],
    [undefined, null, null],
    ['', null, null],
    ['not a url', null, null],
  ]) {
    const got = brainAddressOf(origin, { publicUrl });
    assert(got === want, `${show(origin)} behind ${show(publicUrl)} must give ${show(want)}; got ${show(got)}`);
  }
});

test('N8: the tool the opening words look the method up with is the mapped name of `graph resolve`, offered by the real catalog, and not written out in the source (ADR 0001 Amendment 2026-12-30)', async () => {
  const { toolNameFor } = await mapping();
  const mapped = toolNameFor('graph', 'resolve');
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: REAL.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const part = mcp.client.getInstructions().split(`## How to work in it${NL}`)[1].split(`${NL}## `)[0];
    const named = [...part.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    assert(same(named, [mapped]), `the part must name one tool, ${mapped}; got ${show(named)}`);
    const offered = (await mcp.client.listTools()).tools.map((t) => t.name);
    assert(offered.includes(mapped), `${mapped} must be a tool the connector offers`);
  } finally {
    await mcp.close();
  }
  const src = fs.readFileSync(path.join(MCP_DIR, 'src/instructions.js'), 'utf8');
  assert(!src.includes(mapped), `clients/mcp/src/instructions.js must take ${mapped} from the mapping, not write it out`);
});

test('L1: on one connection, a later tools/list follows the instance\'s list as it changes, and a call follows the latest list (AC1; ADR 0001 D1, Option 4C)', async () => {
  const op = encodeURIComponent('graph added-later');
  await control(INST2, 'POST', `/hide?op=${op}&on=1`);
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST2.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const first = (await mcp.client.listTools()).tools.map((t) => t.name);
    assert(!first.includes('graph_added_later'), `while the instance doesn't list it, graph_added_later must not be offered; got ${show(first)}`);
    await control(INST2, 'POST', `/hide?op=${op}&on=0`);
    const second = (await mcp.client.listTools()).tools.map((t) => t.name);
    assert(second.includes('graph_added_later'), `once the instance lists it, the next tools/list must offer graph_added_later; got ${show(second)}`);
    const ok = await mcp.client.callTool({ name: 'graph_added_later', arguments: {} });
    assert(!ok.isError, `graph_added_later must run once listed; got ${show(ok)}`);
    await control(INST2, 'POST', `/hide?op=${op}&on=1`);
    const third = (await mcp.client.listTools()).tools.map((t) => t.name);
    assert(!third.includes('graph_added_later'), `once the instance drops it, the next tools/list must drop graph_added_later; got ${show(third)}`);
    const mark = INST2.mark();
    const gone = await mcp.client.callTool({ name: 'graph_added_later', arguments: {} });
    assert(gone.isError === true && json(textOf(gone)) && json(textOf(gone)).code === 'tool-not-offered', `a call to a dropped tool must be refused as tool-not-offered; got ${show(gone)}`);
    assert(INST2.since(mark).length === 0, 'a call to a dropped tool must send nothing to the instance');
  } finally {
    await control(INST2, 'POST', `/hide?op=${op}&on=0`);
    await mcp.close();
  }
});

// ── U: The pure mapping, for list shapes the instance's loader never serves (ADR 0001 D4, D6, D7, D8) ────────────
// The loader refuses a declaration of another kind, a name two tools would share, and a 2xx answer that says it
// failed, so a fixture instance can't serve them. These cases hold the mapping's own gates for the day one does.

async function mapping() {
  return import(pathToFileURL(path.join(MCP_DIR, 'src/mapping.js')).href);
}
const op = (fields) => ({ group: 'graph', access: 'owner-and-admins', summary: 's', inputs: {}, ...fields });

test('U1: an operation of any kind but read or write is never offered, even when a policy names it (ADR 0001 D4)', async () => {
  const m = await mapping();
  for (const kind of ['other', 'admin', 'action', undefined, null, 'READ']) {
    const odd = op({ name: 'odd', kind });
    assert(m.isOperationOffered(odd, {}) === false, `kind ${show(kind)} must not be offered with writes off`);
    assert(m.isOperationOffered(odd, { allowedWrites: new Set(['graph odd']) }) === false, `kind ${show(kind)} must not be offered even when a policy names it`);
    assert(m.mapOperationsToTools([odd], { allowedWrites: new Set(['graph odd']) }).tools.length === 0, `kind ${show(kind)} must map to no tool`);
  }
});

test('U2: every delete-like write stays unoffered even when a policy names it (ADR 0001 D6)', async () => {
  const m = await mapping();
  assert(same([...m.NEVER_OFFERED_DELETE_NAMES].sort(), [...DELETE_LIKE_NAMES].sort()),
    `the server's delete-like list must match the suite's; got ${show([...m.NEVER_OFFERED_DELETE_NAMES])}`);
  for (const name of DELETE_LIKE_NAMES) {
    const del = op({ name, kind: 'write' });
    const policy = { allowedWrites: new Set([`graph ${name}`]) };
    assert(m.isNeverOffered(del) === true, `${name} must be never offered`);
    assert(m.isOperationOffered(del, policy) === false, `${name} must not be offered even when a policy names it`);
  }
});

test('U3: entries that are not objects are skipped, never offered, and break nothing (ADR 0001 D6)', async () => {
  const m = await mapping();
  for (const bad of [null, undefined, 'graph walk', 42, true]) {
    assert(m.isNeverOffered(bad) === true, `${show(bad)} must count as never offered`);
    assert(m.isOperationOffered(bad, { allowedWrites: new Set(['graph walk']) }) === false, `${show(bad)} must not be offered`);
  }
  const { tools } = m.mapOperationsToTools([null, 'x', 7, op({ name: 'walk', kind: 'read' })], {});
  assert(same(tools.map((t) => t.name), ['graph_walk']), `only the real entry may map to a tool; got ${show(tools.map((t) => t.name))}`);
});

test('U4: two offered operations whose names map to one tool name are refused, naming both (ADR 0001 D7)', async () => {
  const m = await mapping();
  let threw = null;
  try { m.mapOperationsToTools([op({ name: 'a-b', kind: 'read' }), op({ name: 'a.b', kind: 'read' })], {}); } catch (e) { threw = e; }
  assert(threw && /graph a-b/.test(threw.message) && /graph a\.b/.test(threw.message) && /graph_a_b/.test(threw.message),
    `a tool-name collision must throw naming both operations and the tool; got ${show(threw && threw.message)}`);
});

test('U5: a 2xx answer that says success: false comes back as a scrubbed tool error, never as an answer (ADR 0001 D8)', async () => {
  const m = await mapping();
  const logs = [];
  const coded = m.formatOperationResult(
    op({ name: 'x', kind: 'read' }),
    { status: 200, json: { success: false, code: 'odd-refusal', error: 'no' } },
    { onError: (e) => logs.push(String((e && e.message) || e)) },
  );
  const codedBody = json(coded.content[0].text);
  assert(coded.isError === true && codedBody.code === 'failed' && !coded.content[0].text.includes('odd-refusal'),
    `a 200 with success: false and an undeclared code must return a scrubbed error; got ${show(coded)}`);
  assert(logs.some((l) => l.includes('odd-refusal')), `undeclared 200 detail must go to onError; got ${show(logs)}`);
  const bare = m.formatOperationResult(op({ name: 'x', kind: 'read' }), { status: 200, json: { success: false } });
  assert(bare.isError === true && json(bare.content[0].text).code === 'failed', `a 200 with success: false must be a scrubbed error; got ${show(bare)}`);
  const good = m.formatOperationResult(op({ name: 'x', kind: 'read' }), { status: 200, json: { success: true, data: { n: 1 } } });
  assert(!good.isError && same(json(good.content[0].text), { success: true, data: { n: 1 } }), `a 200 success must come back unchanged; got ${show(good)}`);
});

test('U6: under phase-2, an operation of another kind that bears a phase write\'s name is still never offered (Story 2; ADR 0002)', async () => {
  const m = await mapping();
  const { resolveWritePhase } = await import(pathToFileURL(path.join(MCP_DIR, 'src/phases.js')).href);
  const { allowedWrites } = resolveWritePhase('phase-2');
  for (const kind of ['other', 'admin', undefined, 'READ']) {
    for (const full of allowedWrites) {
      const [group, name] = full.split(' ');
      const odd = { group, name, kind, access: 'owner-and-admins', summary: 's', inputs: {} };
      assert(m.isOperationOffered(odd, { allowedWrites }) === false, `${full} of kind ${show(kind)} must not be offered under phase-2`);
    }
  }
});

test('U7: formatToolError and all formatOperationResult branches emit compact JSON (ADR 0001 D8)', async () => {
  const m = await mapping();
  const readOp = op({ name: 'x', kind: 'read' });
  const samples = [
    ['formatToolError', m.formatToolError('tool-not-offered', 'not offered')],
    ['formatOperationResult 2xx', m.formatOperationResult(readOp, { status: 200, json: { success: true, data: { items: [1, 2], nested: { a: true } } } })],
    ['formatOperationResult coded refusal', m.formatOperationResult(readOp, { status: 404, json: { success: false, code: 'not-found', error: 'missing' } })],
    ['formatOperationResult fallback error', m.formatOperationResult(readOp, { status: 502, json: 'Bad Gateway' })],
  ];
  for (const [label, res] of samples) {
    const txt = res.content[0].text;
    const parsed = json(txt);
    assert(parsed !== null, `${label}: must emit valid JSON; got ${show(txt)}`);
    assert(txt === JSON.stringify(parsed), `${label}: must emit compact JSON without indentation; got ${show(txt)}`);
  }
});

test('U8: MCP input defaults live in one place in mapping.js with zero per-tool special cases', async () => {
  const m = await mapping();
  assert(typeof m.mcpDefaultForInput === 'function' && m.MCP_DEFAULTS && m.MCP_DEFAULTS.enabled === true && m.MCP_DEFAULTS.view === 'lean' && m.MCP_DEFAULTS.pageLimit === 25,
    'mapping.js exports MCP_DEFAULTS (enabled, view=lean, pageLimit=25) and mcpDefaultForInput');
  const readOp = op({
    name: 'any-read',
    kind: 'read',
    inputs: {
      view: { schema: { type: 'string', enum: ['full', 'lean'], default: 'full' }, description: 'Shape' },
      limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 }, description: 'Limit' },
      cursor: { schema: { type: 'string' }, description: 'Cursor' },
    },
  });
  const offsetOp = op({
    name: 'offset-read',
    kind: 'read',
    inputs: {
      limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 }, description: 'Limit' },
      offset: { schema: { type: 'integer', minimum: 0, default: 0 }, description: 'Offset' },
    },
  });
  const already25Op = op({
    name: 'already-25',
    kind: 'read',
    inputs: {
      limit: { schema: { type: 'integer', minimum: 1, maximum: 200, default: 25 }, description: 'Limit' },
      offset: { schema: { type: 'integer', minimum: 0, default: 0 }, description: 'Offset' },
    },
  });
  const writeOp = op({
    name: 'any-write',
    kind: 'write',
    inputs: readOp.inputs,
  });
  const otherViewOp = op({
    name: 'other-view',
    kind: 'read',
    inputs: { view: { schema: { type: 'string', enum: ['a', 'b'], default: 'a' } } },
  });
  assert(m.mcpDefaultForInput(readOp, 'view') === 'lean' && m.mcpDefaultForInput(readOp, 'limit') === 25, 'paged read with view gets lean + 25');
  assert(m.mcpDefaultForInput(offsetOp, 'limit') === 25, 'offset-paged read with default 50 gets limit 25');
  assert(m.mcpDefaultForInput(already25Op, 'limit') === undefined, 'offset-paged read already at 25 stays untouched');
  assert(m.mcpDefaultForInput(writeOp, 'view') === undefined && m.mcpDefaultForInput(writeOp, 'limit') === undefined, 'writes get no read defaults');
  assert(m.mcpDefaultForInput(otherViewOp, 'view') === undefined, 'non-lean view enum stays untouched');
  assert(same(m.toOperationInputs({}, readOp), { view: 'lean', limit: 25 }), 'toOperationInputs fills defaults when omitted');
  assert(same(m.toOperationInputs({ view: 'full', limit: 50 }, readOp), { view: 'full', limit: 50 }), 'toOperationInputs preserves caller overrides');
  assert(same(m.toOperationInputs({ view: null }, readOp), { view: null, limit: 25 }), 'toOperationInputs preserves explicit view: null without overwriting with lean');

  const disabled = { enabled: false, view: null, pageLimit: null };
  assert(m.mcpDefaultForInput(readOp, 'view', disabled) === undefined && m.mcpDefaultForInput(readOp, 'limit', disabled) === undefined, 'disabled defaults return undefined');
  assert(same(m.toOperationInputs({}, readOp, disabled), {}), 'disabled defaults inject nothing');
  const offSchema = m.toInputSchema(readOp, disabled);
  assert(offSchema.properties.view.default === 'full' && offSchema.properties.limit.default === 50, 'disabled defaults preserve original schema defaults');

  // toInputSchema delegates all view/limit default logic and note formatting to the single helper beside MCP_DEFAULTS.
  const toInputSchemaSrc = m.toInputSchema.toString();
  assert(!toInputSchemaSrc.includes("'view'") && !toInputSchemaSrc.includes("'full'"),
    `toInputSchema must not special-case 'view' or 'full'; got ${toInputSchemaSrc}`);

  const codeFiles = filesUnder(MCP_DIR).filter((f) => /\.(js|mjs|cjs)$/.test(f));
  for (const f of codeFiles) {
    const src = fs.readFileSync(f, 'utf8');
    for (const tok of ['describe-node', 'describe_node', 'graph_search', 'graph search']) {
      assert(!src.includes(tok), `${path.relative(ROOT, f)} must not special-case '${tok}'`);
    }
  }
});

test('U9: toOperationInputs uses a null-prototype object and refuses undeclared inputs including __proto__, on stdio reads and writes without reaching the instance', async () => {
  const m = await mapping();
  const readOp = op({
    name: 'echo-inputs',
    kind: 'read',
    inputs: {
      text: { schema: { type: 'string' }, required: true },
      limit: { schema: { type: 'integer', default: 3 } },
    },
  });
  const ok = m.toOperationInputs({ text: 'hello', limit: 5 }, readOp);
  assert(Object.getPrototypeOf(ok) === null, 'toOperationInputs must return a null-prototype object');
  assert(ok.text === 'hello' && ok.limit === 5, `declared inputs must arrive; got ${show(ok)}`);

  let bogusErr = null;
  try { m.toOperationInputs({ text: 'hello', bogusExtra: 1 }, readOp); } catch (e) { bogusErr = e; }
  assert(bogusErr && bogusErr.code === 'unknown-input' && /bogusExtra/.test(bogusErr.message),
    `undeclared input must throw unknown-input naming it; got ${show(bogusErr)}`);

  const protoArgs = JSON.parse('{"text":"hello","__proto__":{"polluted":true}}');
  let protoErr = null;
  try { m.toOperationInputs(protoArgs, readOp); } catch (e) { protoErr = e; }
  assert(protoErr && protoErr.code === 'unknown-input' && /__proto__/.test(protoErr.message),
    `__proto__ input must throw unknown-input naming __proto__, never be dropped; got ${show(protoErr)}`);
  assert(({}).polluted === undefined, 'Object.prototype must stay untouched');

  // Stdio read with an undeclared input is refused locally with unknown-input and zero requests to the instance.
  const mcp = await connectMcp({ TAPESTRY_INSTANCE: INST.url, TAPESTRY_HOME: newHome(), TAPESTRY_KEY_FILE: ADMIN_KEY_FILE });
  try {
    const mark = INST.mark();
    const res = await mcp.client.callTool({ name: 'graph_echo_inputs', arguments: { text: 'ok', bogusExtra: 'nope' } });
    assert(res.isError === true, `stdio read with undeclared input must fail; got ${show(res)}`);
    const body = json(textOf(res));
    assert(body && body.code === 'unknown-input' && /bogusExtra/.test(body.error || ''),
      `stdio read must answer unknown-input naming bogusExtra; got ${show(body)}`);
    const sent = INST.since(mark).filter((r) => r.path === '/api/tapestry/graph/echo-inputs');
    assert(sent.length === 0, `stdio undeclared input must send zero requests to instance; sent ${sent.length}`);
  } finally {
    await mcp.close();
  }
});

// ── D: The deploy-safety read, on a public instance and on a private one (ADR security-auth-exposure/0012) ───────

/**
 * An HTTP server on a loopback port that writes down each request and gives it to `answer(entry, req, res)`. Closed with
 * close(). Requests are { method, path, cookie }.
 */
async function recordingServer(answer) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const entry = { method: req.method, path: req.url, cookie: !!req.headers.cookie };
    requests.push(entry);
    answer(entry, req, res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, requests, close: () => { server.closeAllConnections(); return new Promise((resolve) => server.close(resolve)); } };
}

/** The real app, private or public, behind a stand-in for its web server, which adds the forwarding header. */
async function withInstance(readAccess, fn) {
  const { startBuiltApp } = require('./helpers/builtApp');
  const app = await startBuiltApp({ readAccess, conf: [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`, `export BRAINSTORM_ADMIN_PUBKEYS="${ADMIN.pubkey}"`] });
  const front = await recordingServer((entry, req, res) => {
    const headers = { ...req.headers, 'x-forwarded-for': '203.0.113.9' };
    req.pipe(http.request(app.url + req.url, { method: req.method, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }).on('error', () => res.destroy()));
  });
  try { return await fn(front); } finally { await front.close(); await app.stop(); }
}

async function mcpClient(url, key, home = newHome()) {
  const { createTapestryClient } = await import(pathToFileURL(path.join(MCP_DIR, 'src/client.js')).href);
  return createTapestryClient({ env: { TAPESTRY_INSTANCE: url, TAPESTRY_HOME: home, TAPESTRY_KEY_FILE: keyFile(key) }, io: { err: () => {} } });
}

const STATUS_READ = '/api/deploy-safety/status';
const steps = (requests) => requests.map((r) => `${r.method} ${r.path}${r.cookie ? ' with a cookie' : ''}`);
const SIGNING_IN = ['POST /api/auth/verify-user', 'POST /api/auth/login-user with a cookie'];

test('a public instance is asked once, with no sign-in', () => withInstance('public', async (instance) => {
  for (const key of [OWNER, STRANGER]) {
    instance.requests.length = 0;
    const r = await (await mcpClient(instance.url, key)).fetchDeploySafety();
    assert(r.status === 200 && r.json.success === true && r.json.firmware, `the status; got ${r.status} ${show(r.json)}`);
    assert(same(steps(instance.requests), [`GET ${STATUS_READ}`]), `one request, without a cookie; got ${show(steps(instance.requests))}`);
  }
}));

test("the MCP server's first read works with the owner's key", () => withInstance('private', async (instance) => {
  for (const key of [OWNER, ADMIN]) {
    instance.requests.length = 0;
    const client = await mcpClient(instance.url, key);
    const first = await client.fetchDeploySafety();
    assert(first.status === 200 && first.json.success === true && first.json.firmware, `the status; got ${first.status} ${show(first.json)}`);
    assert(same(steps(instance.requests), [`GET ${STATUS_READ}`, ...SIGNING_IN, `GET ${STATUS_READ} with a cookie`]), `asked, refused, signed in, asked again; got ${show(steps(instance.requests))}`);
    instance.requests.length = 0;
    assert((await client.fetchDeploySafety()).status === 200, 'a later read works too');
    assert(same(steps(instance.requests), [`GET ${STATUS_READ}`, `GET ${STATUS_READ} with a cookie`]), `with the sign-in it kept; got ${show(steps(instance.requests))}`);
  }
}));

test('a key that may not read gets the refusal back', () => withInstance('private', async (instance) => {
  const r = await (await mcpClient(instance.url, STRANGER)).fetchDeploySafety();
  assert(r.status === 401 && r.json.success === false && r.json.code === 'sign-in-required', `the instance's own refusal; got ${r.status} ${show(r.json)}`);
  const reads = instance.requests.filter((x) => x.path === STATUS_READ && x.cookie).length;
  assert(reads > 0 && reads <= 2, `after it signed in, and it doesn't go on trying; got ${show(steps(instance.requests))}`);
}));

test('a refusal that is not about signing in is given back as it came', async () => {
  for (const [status, body] of [[401, { success: false, code: 'needs-approval' }], [403, { success: false }], [500, { success: false }]]) {
    const instance = await recordingServer((entry, req, res) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); });
    try {
      const r = await (await mcpClient(instance.url, OWNER)).fetchDeploySafety();
      assert(r.status === status && same(r.json, body), `${status} ${show(body)}; got ${r.status} ${show(r.json)}`);
      assert(instance.requests.length === 1, `asked once, with no sign-in; got ${show(steps(instance.requests))}`);
    } finally { await instance.close(); }
  }
});

test("the caller's time limit holds for the signed-in read too", async () => {
  const instance = await recordingServer((entry, req, res) => {
    if (entry.cookie) return; // never answered
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, code: 'sign-in-required' }));
  });
  const home = newHome();
  try {
    const client = await mcpClient(instance.url, OWNER, home);
    require(path.join(CLI_DIR, 'src/sessions.js')).put(home, client.origin, OWNER.pubkey, { cookie: 'connect.sid=kept', expires: null });
    let limit = null;
    const late = new Promise((resolve) => { limit = setTimeout(() => resolve('no answer in 20 s'), 20000); });
    const ended = await Promise.race([client.fetchDeploySafety({ timeout: 1500 }).then((r) => `status ${r.status}`, (err) => (err.transport || {}).kind), late]);
    clearTimeout(limit);
    assert(ended === 'timeout', `it gives up; got ${ended}`);
    assert(same(steps(instance.requests), [`GET ${STATUS_READ}`, `GET ${STATUS_READ} with a cookie`]), `on the signed-in read; got ${show(steps(instance.requests))}`);
  } finally { await instance.close(); }
});

// ── P: Package, bin, Docker isolation, CI, README, CLI export (AC6, AC7) ────────────────────────────────────────

test('P1: clients/mcp/package.json pins exact SDK v2 versions, ESM, Node >=20, AGPL-3.0, private, with lockfile (AC7)', () => {
  mustExist(PKG, `${ADR} Implementation notes`);
  const pkg = JSON.parse(fs.readFileSync(PKG, 'utf8'));
  assert(pkg.name === 'tapestry-operations-mcp', `name must be tapestry-operations-mcp; got ${show(pkg.name)}`);
  assert(pkg.private === true, `private must be true; got ${show(pkg.private)}`);
  assert(pkg.license === 'AGPL-3.0', `license must be AGPL-3.0; got ${show(pkg.license)}`);
  assert(pkg.type === 'module', `type must be module; got ${show(pkg.type)}`);
  assert(pkg.engines && pkg.engines.node === '>=20', `engines.node must be >=20; got ${show(pkg.engines)}`);
  assert(pkg.bin && String(pkg.bin['tapestry-mcp']).replace(/^\.\//, '') === 'bin/tapestry-mcp.js',
    `bin['tapestry-mcp'] must be bin/tapestry-mcp.js; got ${show(pkg.bin)}`);
  assert(pkg.dependencies && pkg.dependencies['@modelcontextprotocol/server'] === '2.6.0',
    `@modelcontextprotocol/server must be pinned to 2.6.0; got ${show(pkg.dependencies)}`);
  assert(pkg.devDependencies && pkg.devDependencies['@modelcontextprotocol/client'] === '2.6.0',
    `@modelcontextprotocol/client must be pinned to 2.6.0 in devDependencies; got ${show(pkg.devDependencies)}`);
  mustExist(LOCK, `${ADR} Implementation notes`);
});

test('P2: clients/mcp/bin/tapestry-mcp.js has a node shebang and is executable (AC7)', () => {
  mustExist(BIN, `${ADR} Implementation notes`);
  assert(fs.readFileSync(BIN, 'utf8').split(NL)[0] === '#!/usr/bin/env node', 'first line must be #!/usr/bin/env node');
  assert((fs.statSync(BIN).mode & 0o111) !== 0, 'bin/tapestry-mcp.js must be executable');
});

test('P3: clients/mcp stays out of the Docker image, server code and root package.json (AC7)', () => {
  const lines = fs.readFileSync(DOCKERIGNORE, 'utf8').split(NL).map((l) => l.trim());
  assert(lines.includes('clients/'), '.dockerignore must list clients/');
  const serverFiles = [...filesUnder(path.join(ROOT, 'src')), ...filesUnder(path.join(ROOT, 'bin'))].filter((f) => f.endsWith('.js'));
  assert(serverFiles.length > 50, `scanned src/ and bin/; found ${serverFiles.length}`);
  const loads = serverFiles.filter((f) => /clients\/mcp/.test(fs.readFileSync(f, 'utf8')));
  assert(loads.length === 0, `server code must not load clients/mcp; found ${show(loads.map((f) => path.relative(ROOT, f)))}`);
  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const allRootDeps = { ...(rootPkg.dependencies || {}), ...(rootPkg.devDependencies || {}) };
  const mcpInRoot = Object.keys(allRootDeps).filter((k) => k.startsWith('@modelcontextprotocol/'));
  assert(mcpInRoot.length === 0, `root package.json must not depend on @modelcontextprotocol/*; found ${show(mcpInRoot)}`);
});

test('P4: CI workflow (.github/workflows/test.yml) installs clients/mcp dependencies before npm test (AC7; ADR 0001 Option 2B)', () => {
  const wf = fs.readFileSync(WORKFLOW, 'utf8');
  const mcpCi = wf.indexOf('clients/mcp');
  const npmTest = wf.indexOf('run: npm test');
  assert(mcpCi >= 0 && npmTest >= 0 && mcpCi < npmTest,
    '.github/workflows/test.yml must install clients/mcp dependencies before running npm test');
});

test('P5: clients/mcp/README.md covers install, stdio setup, configuration, never-offered ops and the read-only stopgap (AC7)', () => {
  mustExist(README, `${ADR} Implementation notes`);
  const text = fs.readFileSync(README, 'utf8');
  for (const re of [/npm ci/, /stdio/i, /TAPESTRY_INSTANCE/, /TAPESTRY_HOME/, /TAPESTRY_PROFILE/, /TAPESTRY_MCP_DEFAULTS/, /lifecycle/i, /owner-only/i, /stopgap|read-only/i]) {
    assert(re.test(text), `clients/mcp/README.md must cover ${re}`);
  }
});

test('P6: clients/cli/src/main.js exports context for reuse by clients/mcp (AC6; ADR 0001 D2)', () => {
  const cliMain = require(CLI_MAIN);
  assert(typeof cliMain.context === 'function', 'clients/cli/src/main.js must export context(io, env, home, g)');
  const home = newHome();
  const ctx = cliMain.context({ err: () => {} }, { TAPESTRY_INSTANCE: INST.url, TAPESTRY_KEY_FILE: ADMIN_KEY_FILE }, home, {});
  assert(ctx && ctx.origin === INST.url, `context.origin must match TAPESTRY_INSTANCE; got ${show(ctx && ctx.origin)}`);
  assert(ctx.identity && ctx.identity.pubkey === ADMIN.pubkey, `context.identity.pubkey must match key; got ${show(ctx && ctx.identity)}`);
  assert(ctx.home === home && ctx.http && typeof ctx.http.timeout === 'number', `context must hold home and http; got ${show(ctx)}`);
});

// ── A: Audit over all requests recorded by the test instances (AC4) ─────────────────────────────────────────────

test('A1: across this suite, the MCP server reached instances only through sign-in and /api/tapestry/, using CLI User-Agent (AC4)', () => {
  const all = [INST, INST2, WRITES_INST, REAL].flatMap((i) => i.requests());
  assert(all.length >= 20, `suite must have reached test instances; got ${all.length} requests`);
  const allowed = (x) => (x.method === 'POST' && SIGN_IN.includes(x.path)) || x.path.startsWith('/api/tapestry/');
  const other = all.filter((x) => !allowed(x));
  assert(other.length === 0, `only sign-in and /api/tapestry/ allowed; also reached ${show([...new Set(other.map((x) => `${x.method} ${x.path}`))])}`);
  const agents = [...new Set(all.map((x) => x.headers['user-agent']))];
  assert(agents.every((u) => /^tapestry-operations-cli\/\S+/.test(u || '')),
    `every request goes through the CLI library (User-Agent tapestry-operations-cli/<version>); got ${show(agents)}`);
});

test('A2: only kind-22242 sign-in events went to login-user, no other request carried a signature, and no secret leaked (AC4)', () => {
  const all = [INST, INST2, WRITES_INST, REAL].flatMap((i) => i.requests());
  const withEvent = all.filter((x) => x.body && typeof x.body === 'object' && x.body.event);
  assert(withEvent.length >= 5, `suite must have signed in several times; got ${withEvent.length}`);
  for (const x of withEvent) {
    assert(x.path === '/api/auth/login-user' && x.body.event.kind === 22242,
      `unexpected signed event at ${x.method} ${x.path}, kind ${x.body.event.kind}`);
  }
  const sigs = all.filter((x) => /"sig"\s*:/.test(JSON.stringify(x.body || {})) && x.path !== '/api/auth/login-user');
  assert(sigs.length === 0, `no non-login request may carry a signature; found ${show(sigs.map((x) => x.path))}`);
  const leaked = all.filter((x) => holdsSecret(JSON.stringify(x)));
  assert(leaked.length === 0, `no request may carry a secret key; found ${show(leaked.map((x) => `${x.method} ${x.path}`))}`);
});

test('A3: clients/mcp code opens no relay connection: no WebSocket, relay, pool or NIP-46 module (AC4)', () => {
  const files = filesUnder(MCP_DIR).filter((f) => /\.(js|mjs|cjs)$/.test(f));
  assert(files.length >= 2, `clients/mcp must contain JS files; found ${files.length}`);
  const re = /(?:require|from)\s*\(?['"](ws|websocket|websocket-polyfill)['"]|nostr-tools\/(relay|pool|nip46|abstract-relay|abstract-pool)|\bWebSocket\b/;
  const opening = files.filter((f) => re.test(fs.readFileSync(f, 'utf8')));
  assert(opening.length === 0, `MCP server must never talk to a relay; found ${show(opening.map((f) => path.relative(ROOT, f)))}`);
});

// ── Runner ───────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  console.log(`${NL}=== mcp-server ===`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  try {
    try {
      await setup();
    } catch (err) {
      console.log(`  FAIL  setup: ${err.message}`);
      return { pass: 0, fail: tests.length, failures: tests.map(([name]) => ({ name, message: `setup failed: ${err.message}` })), skipped: 0 };
    }
    for (const [name, fn] of tests) {
      try {
        await fn();
        console.log(`  PASS  ${name}`);
        pass++;
      } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    for (const c of activeClients) { try { await c.close(); } catch { /* best effort */ } }
    for (const p of children) { try { p.kill('SIGKILL'); } catch { /* gone */ } }
    for (const t of temps) { try { fs.rmSync(t, { recursive: true, force: true }); } catch { /* best effort */ } }
  }
  console.log(`${NL}mcp-server: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
