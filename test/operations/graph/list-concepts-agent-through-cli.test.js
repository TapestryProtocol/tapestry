'use strict';
/**
 * An admin agent lists the concepts and their counts through the external CLI: run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md (out of scope
 *          for the page, "An agent as a reader": agents use the graph operations, D18)
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 *          (Decision 1; Consequences: "Agents get graph list-concepts with the counts the page shows")
 *   Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md (LA1)
 *   Model: test/operations/graph/list-elements-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/conceptListGraph.js seeds for test/helpers/graphFake.js, with this suite's own owner and admin keys.
 * The agent is the external CLI, clients/cli/bin/tapestry.js, holding the admin's own key; the CLI sends a read's
 * flags as its query, so it needs no change for a new read.
 *
 * Test class: integration (a signed-in agent, over HTTP, through the real check).
 *
 *   LA1 the agent runs graph list-concepts --counts --pov everyone page by page, following each cursor to the end,
 *       and gets every concept once, in name order, with the counts the route answers; from the owner's point of view
 *       its own concept is left out (an admin counts by score); a refusal exits 1, naming the input
 *
 * EXPECTED NOW: LA1 fails at its first step, which checks that src/operations/catalog/graph/list-concepts.js exists
 * (ADR Decision 1), before any server starts. It is no guard.
 *
 * Story tapestry-explorer-read #2 adds six rows with no superset to test/helpers/conceptListGraph.js's seed (ADR
 * tapestry-explorer-read/0002 Decision 1). LA1 counts the seed's rows, so until the read answers every concept header
 * it fails on the count: 24 kept where the seed now holds 30.
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const CL = require('../../helpers/conceptListGraph');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent lists the concepts through the external CLI');

const ADR = 'ADR tapestry-explorer-read/0001';
const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('concepts-agent-');
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: path.join(ROOT, 'src/operations/catalog'), recordFile, graphFakeState: stateFile }));
  const env = S.childEnv(dir);
  // The owner and the admin are this suite's own keys, so the CLI's sign-in admits the admin.
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [admin.pubkey] }));
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '', err = '', ready = false;
    const timer = setTimeout(() => reject(new Error(`the test instance didn't start within 30 s: ${err.slice(-400)}`)), 30000);
    timer.unref();
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      resolve({ url: `http://127.0.0.1:${ports.port}` });
    });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

function cli(args, env) {
  return new Promise((resolve) => {
    const home = tmp('concepts-agent-home-');
    const child = spawn(process.execPath, [BIN, ...args], { cwd: home, env: { PATH: process.env.PATH, HOME: home, TAPESTRY_HOME: path.join(home, 'tapestry-home'), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
    timer.unref();
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-300))}`;
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const same = (a, b) => show(canon(a)) === show(canon(b));

/** The instance, its seeded graph and the agent's environment. */
let SETUP = null;
async function setup() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/list-concepts.js does not exist yet (${ADR} Decision 1)`);
  if (SETUP) return SETUP;
  const owner = makeKey();
  const admin = makeKey();
  const seed = CL.seedConcepts({ owner: owner.pubkey, admin: admin.pubkey });
  const file = seed.file(tmp('concepts-agent-graph-'));
  const inst = await startInstance(owner, admin, file);
  const keyFile = path.join(tmp('concepts-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  SETUP = { seed, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile } };
  return SETUP;
}

test('LA1: the agent lists every concept with its counts, page by page to the end, in name order; from the owner\'s point of view its own concept is left out; a refusal exits 1', async () => {
  const { seed, env } = await setup();
  const n = seed.rows.length;
  const rows = [];
  let cursor = null;
  let firstCursor = null;
  for (let page = 1; page <= 10; page++) {
    const r = await cli(['graph', 'list-concepts', '--counts', '--pov', 'everyone', '--limit', '5', ...(cursor ? ['--cursor', cursor] : [])], env);
    assert(r.code === 0, `page ${page}: the agent's read must succeed (${ADR} Decision 1); ${said(r)}`);
    const body = json(r.stdout);
    assert(body && body.success === true && body.data && Array.isArray(body.data.concepts), `page ${page} answers its concepts; got ${show(body).slice(0, 400)}`);
    assert(body.data.counted === true && body.data.kept === n && body.data.leftOut === 0, `page ${page}: counted, and from everyone all ${n} kept across the list; got ${show({ counted: body.data.counted, kept: body.data.kept, leftOut: body.data.leftOut })}`);
    rows.push(...body.data.concepts);
    cursor = body.data.cursor;
    if (page === 1) firstCursor = cursor;
    if (!cursor) break;
  }
  assert(cursor === null, 'the agent reaches the last page, whose cursor is null');
  assert(same(rows.map((c) => c.tapestryKey), seed.expected('everyone').map((r) => r.tapestryKey)), `every concept exactly once, in name order (${ADR} Decision 1, Order); got ${show(rows.map((c) => c.name))}`);
  for (const c of rows) {
    const id = (seed.rows.find((r) => r.tapestryKey === c.tapestryKey) || {}).id;
    assert(same(c.counts, CL.countsOf(id, 'everyone')), `${id}: the counts the route answers, ${show(CL.countsOf(id, 'everyone'))}; got ${show(c.counts)}`);
  }
  const mine = await cli(['graph', 'list-concepts', '--limit', '200'], env);
  const view = json(mine.stdout);
  const keep = seed.rows.filter((r) => r.kept).length;
  assert(mine.code === 0 && view && view.data && view.data.pov.name === 'owner' && view.data.kept === keep && view.data.leftOut === n - keep, `from the owner's point of view, the default: ${keep} kept and ${n - keep} left out; ${said(mine)}`);
  assert(!view.data.concepts.some((c) => c.tapestryKey === seed.keys['by-admin']), 'the agent\'s own concept is left out: an admin counts by score, and this one is scored 0.01');
  const house = await cli(['graph', 'list-concepts', '--pov', 'house'], env);
  const refusal = json(house.stdout);
  assert(house.code === 1 && refusal && refusal.code === 'invalid-input' && refusal.input === 'pov', `pov house: exit 1, invalid-input, naming pov; ${said(house)}`);
  const crossed = await cli(['graph', 'list-concepts', '--pov', 'everyone', '--limit', '5', '--cursor', firstCursor], env);
  const crossedBody = json(crossed.stdout);
  assert(crossed.code === 1 && crossedBody && crossedBody.code === 'invalid-cursor' && crossedBody.input === 'cursor', `a counts cursor sent to the names read: exit 1, invalid-cursor, naming cursor (${ADR} Decision 1, Order); ${said(crossed)}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
