'use strict';
/**
 * An agent signs in with no proxy in front — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/70-listen-host-and-local-trust.md (AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0070-listen-host-and-local-trust.md (Decision 3)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/70-listen-host-and-local-trust.test-plan.md
 *
 * Stack-free. test/helpers/externalCliServer.js serves a fixture catalog with the real sign-in and the real central
 * check, on a loopback port. With spec.forwarded false it adds no X-Forwarded-For, so a request reaches the central
 * check exactly as the CLI sent it, from a loopback peer. The agent is the external CLI, clients/cli/bin/tapestry.js.
 *
 *   LX1  TAPESTRY_LOCAL_TRUST=off, an admin's key: whoami signs in and answers admin; an operation then answers it
 *   LX2  the same server with the setting unset: whoami answers local, though the CLI signed in
 *   LX3  TAPESTRY_LOCAL_TRUST=off, a stranger's key: neither, and the operation is refused
 *   LX4  the helper with `forwarded` absent still makes the CLI sign in with the setting unset
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an agent signs in with no proxy when local trust is off');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const READY = 'externalCliServer-ready ';
const TRUST = 'TAPESTRY_LOCAL_TRUST';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  return { nsec: NT.nip19.nsecEncode(sk), npub: NT.nip19.npubEncode(pubkey), pubkey };
}

// One fixture operation, open to the owner and admins, that says who called it and counts its runs.
const ECHO_CALLER = `'use strict';
module.exports = {
  group: 'graph',
  name: 'echo-caller',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Say who called',
  description: 'Made by test/operations/local-trust-agent-through-cli.test.js.',
  inputs: {},
  result: { description: 'The caller', schema: { type: 'object' } },
  refusals: [],
  async run(inputs, context) {
    const runs = (globalThis.__opsRuns = globalThis.__opsRuns || {});
    runs['graph echo-caller'] = (runs['graph echo-caller'] || 0) + 1;
    return { role: context.caller.role, pubkey: context.caller.pubkey };
  },
};
`;

const children = [];
/** Start the helper; `forwarded` is passed only when given, and `trust` is set in its environment only when given. */
function startInstance({ owner, admin, forwarded, trust }) {
  const dir = tmp('local-trust-cli-');
  const catalogDir = path.join(dir, 'catalog');
  fs.mkdirSync(path.join(catalogDir, 'graph'), { recursive: true });
  fs.writeFileSync(path.join(catalogDir, 'graph/echo-caller.js'), ECHO_CALLER);
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const spec = { root: ROOT, catalogDir, recordFile };
  if (forwarded !== undefined) spec.forwarded = forwarded;
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify(spec));
  const env = S.childEnv(dir);
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [admin.pubkey] }));
  if (trust === undefined) delete env[TRUST]; else env[TRUST] = trust;
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '', err = '', ready = false;
    const timer = setTimeout(() => reject(new Error(`the test instance didn't start within 30 s: ${err.slice(-400)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      resolve({
        url: `http://127.0.0.1:${ports.port}`,
        control: ports.control,
        record: () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l)),
      });
    });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

/** How many times each fixture operation ran, from the helper's control port. */
function runsOf(inst) {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${inst.control}/runs`, (res) => {
      let b = '';
      res.on('data', (d) => { b += d; });
      res.on('end', () => { try { resolve(JSON.parse(b)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

/** An agent: a key in a file and a home of its own, which keeps its sign-in between calls. */
function agentOf(inst, key) {
  const home = tmp('local-trust-cli-home-');
  const keyFile = path.join(home, 'agent.key');
  fs.writeFileSync(keyFile, `${key.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  return { home, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile } };
}

function cli(args, agent) {
  return new Promise((resolve) => {
    const env = { PATH: process.env.PATH, HOME: agent.home, TAPESTRY_HOME: path.join(agent.home, 'tapestry-home'), ...agent.env };
    const child = spawn(process.execPath, [BIN, ...args], { cwd: agent.home, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-300))}`;
const brief = (rec) => rec.map((r) => `${r.method} ${r.path}${r.headers.cookie ? ' (cookie)' : ''}`);
const at = (rec, method, p, from = 0) => rec.findIndex((r, i) => i >= from && r.method === method && r.path === p);

test('LX1: with TAPESTRY_LOCAL_TRUST=off and no header added, an admin\'s CLI signs in, whoami answers admin, and an operation then answers it', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const inst = await startInstance({ owner, admin, forwarded: false, trust: 'off' });
  const agent = agentOf(inst, admin);

  const who = await cli(['whoami'], agent);
  const w = json(who.stdout);
  assert(who.code === 0 && w && w.role === 'admin' && w.pubkey === admin.pubkey && w.npub === admin.npub, `whoami: admin, with the key's pubkey; ${said(who)}`);
  const rec = inst.record();
  const verify = at(rec, 'POST', '/api/auth/verify-user');
  const login = verify >= 0 ? at(rec, 'POST', '/api/auth/login-user', verify + 1) : -1;
  const listed = login >= 0 ? rec.findIndex((r, i) => i > login && r.method === 'GET' && r.path === '/api/tapestry/operations' && r.headers.cookie) : -1;
  assert(verify >= 0 && login > verify && listed > login, `the server saw a sign-in, then the list asked with a cookie; saw ${show(brief(rec))}`);

  const call = await cli(['graph', 'echo-caller'], agent);
  const c = json(call.stdout);
  assert(call.code === 0 && c && c.success === true && c.data && c.data.role === 'admin' && c.data.pubkey === admin.pubkey, `the operation answers the admin by its key; ${said(call)}`);
  const all = inst.record();
  const signIns = all.filter((r) => r.method === 'POST' && r.path === '/api/auth/verify-user').length;
  assert(signIns === 1, `no second sign-in; saw ${show(brief(all))}`);
  const runs = await runsOf(inst);
  assert(runs['graph echo-caller'] === 1, `the operation ran once; got ${show(runs)}`);
});

test('LX2: the same server with the setting unset answers whoami with local, which it does only for a request with no forwarding header', async () => {
  // The CLI signs in before its first call when it keeps no sign-in for the instance (clients/cli/src/signin.js,
  // authed), so this server is asked a sign-in too; AC7 says it is asked none. The answer `local` is what shows
  // that nothing added the header: the rule stamps a request that carries a session as local when it has none. ADR
  // 0070, "Where the code and the design may differ", records this.
  const owner = makeKey();
  const admin = makeKey();
  const inst = await startInstance({ owner, admin, forwarded: false, trust: undefined });
  const who = await cli(['whoami'], agentOf(inst, admin));
  const w = json(who.stdout);
  assert(who.code === 0 && w && w.role === 'local', `whoami: local, as the rule answers a request with no forwarding header; ${said(who)}`);
  const rec = inst.record();
  assert(rec.some((r) => r.method === 'GET' && r.path === '/api/tapestry/operations' && r.headers.cookie), `the list was asked with the admin's sign-in, and still answered local; saw ${show(brief(rec))}`);
});

test('LX3: with TAPESTRY_LOCAL_TRUST=off, a stranger\'s key signs in as neither, and the operation is refused', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const stranger = makeKey();
  const inst = await startInstance({ owner, admin, forwarded: false, trust: 'off' });
  const agent = agentOf(inst, stranger);
  const who = await cli(['whoami'], agent);
  const w = json(who.stdout);
  assert(who.code === 1 && w && w.role === 'neither' && w.pubkey === stranger.pubkey, `whoami: neither, exit 1; ${said(who)}`);
  const rec = inst.record();
  assert(at(rec, 'POST', '/api/auth/verify-user') >= 0, `the stranger signed in; saw ${show(brief(rec))}`);
  const call = await cli(['graph', 'echo-caller'], agent);
  const c = json(call.stdout);
  assert(call.code === 1 && !(c && c.success === true), `the operation is refused; ${said(call)}`);
  const runs = await runsOf(inst);
  assert(!runs['graph echo-caller'], `the operation never ran; got ${show(runs)}`);
});

test('LX4: the helper with `forwarded` absent still makes the CLI sign in, with the setting unset', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const inst = await startInstance({ owner, admin, forwarded: undefined, trust: undefined });
  const who = await cli(['whoami'], agentOf(inst, admin));
  const w = json(who.stdout);
  assert(who.code === 0 && w && w.role === 'admin' && w.pubkey === admin.pubkey, `whoami: admin; ${said(who)}`);
  const rec = inst.record();
  assert(at(rec, 'POST', '/api/auth/verify-user') >= 0 && at(rec, 'POST', '/api/auth/login-user') >= 0, `the CLI signed in; saw ${show(brief(rec))}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
