'use strict';
/**
 * An admin agent adopts items of a watched DList through the external CLI — run by test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/4-adopt-an-item-of-a-watched-dlist.md (AC5's last bullet: "An admin
 *          agent with its own key, through the external CLI, adopts a new rabbit breed that fits, one that doesn't, and
 *          one already in, and gets AC1's, AC2's and AC3's answers")
 *   ADR:   engineering-team/decisions/dlist-watchlist/0004-graph-adopt-one-transaction-per-item.md (Decision 1: through
 *          the loader, the declaration is also the external CLI's; no change to the CLI)
 *   Model: test/operations/graph/list-misfits-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/adoptGraph.js seeds, through test/helpers/cypherGraphFake.js, with the items on the instance's own relay
 * (test/helpers/relayFake.js) and the owner's ranks from test/helpers/rankFake.js's standard fixture. beagle stands for
 * rabbit breed; the owner's Watchlist entry "beagles" watches the peer's header into it. The owner is adoptGraph's
 * OWNER, whose Map names the rank provider; the agent is clients/cli/bin/tapestry.js, holding an admin's own key.
 *
 *   XA1 the agent adopts Lionhead (fits: AC1's answer), Mini Rex (no description: AC2's) and English Lop (already in:
 *       AC3's), each with --item
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const AG = require('../../helpers/adoptGraph');
const R = require('../../helpers/relayFake');
const RF = require('../../helpers/rankFake');

const { ROOT, NL, assert, show, tmp } = S;
const { ITEMS, refOf } = AG;
const { test, run } = S.makeSuite('operations: an admin agent adopts items through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/adopt.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(admin, stateFile, relayFile, rankFile) {
  const dir = path.dirname(stateFile);
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: path.join(ROOT, 'src/operations/catalog'), recordFile, graphFakeState: stateFile, graphFakeEngine: 'cypher', relayFake: relayFile, rankFake: rankFile }));
  const env = S.childEnv(dir);
  // The owner is adoptGraph's, whose Map names the rank provider; the admin is this suite's own key, so the CLI's
  // sign-in admits it. The assistant is adoptGraph's TA, whose handles the seed's concepts carry.
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${AG.OWNER}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [admin.pubkey] }));
  env.TA_PUBKEY = AG.TA;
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
      resolve({ url: `http://127.0.0.1:${ports.port}`, recordFile });
    });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

function cli(args, env) {
  return new Promise((resolve) => {
    const home = tmp('adopt-agent-home-');
    const child = spawn(process.execPath, [BIN, ...args], { cwd: home, env: { PATH: process.env.PATH, HOME: home, TAPESTRY_HOME: path.join(home, 'tapestry-home'), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 30000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-300))}`;
/** The one item a single-item call answers, asserted. */
function itemOf(r, label) {
  assert(r.code === 0, `the agent's adopt of ${label} must succeed; ${said(r)}`);
  const body = json(r.stdout);
  assert(body && body.success === true && body.data && Array.isArray(body.data.items) && body.data.items.length === 1, `${label}: it answers one item (ADR dlist-watchlist/0004 Decision 9); got ${show(body).slice(0, 500)}`);
  return body.data.items[0];
}

test('XA1 [AC5, AC1, AC2, AC3]: an admin agent with its own key, through the external CLI, adopts a rabbit breed that fits (own element), one that doesn\'t (the item path, tolerated) and one already in (skipped already-adopted)', async () => {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/adopt.js does not exist yet (ADR dlist-watchlist/0004 Decision 1): the agent has no graph adopt to call');
  const admin = makeKey();
  const { file, k } = await AG.fresh('adopt-agent');
  const dir = path.dirname(file);
  const relayFile = R.writeFixture(path.join(dir, 'relays.json'), { relays: { [AG.OWN_RELAY]: { events: AG.ALL_ITEMS } }, dns: {} });
  const rankFile = RF.writeFixture(path.join(dir, 'rank.json'), AG.rankFixture('standard'));
  const inst = await startInstance(admin, file, relayFile, rankFile);
  const keyFile = path.join(tmp('adopt-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };

  const fits = itemOf(await cli(['graph', 'adopt', '--item', refOf(ITEMS.lionhead)], env), 'Lionhead');
  assert(fits.outcome === 'adopted' && fits.path === 'own-element' && fits.rank === 7 && typeof fits.element === 'string' && typeof fits.externalSource === 'string', `Lionhead: AC1's answer, adopted by the own-element path, with the element's and the external source's tapestryKeys; got ${show(fits).slice(0, 500)}`);

  const misfit = itemOf(await cli(['graph', 'adopt', '--item', refOf(ITEMS.miniRex)], env), 'Mini Rex');
  assert(misfit.outcome === 'adopted' && misfit.path === 'item' && Array.isArray(misfit.tolerated) && /description/.test(show(misfit.tolerated)), `Mini Rex: AC2's answer, the item path, its missing description tolerated; got ${show(misfit).slice(0, 500)}`);
  assert(/list-misfits/.test(show(misfit)) && /update-node/.test(show(misfit)), 'and it points to graph list-misfits and graph update-node');

  const already = itemOf(await cli(['graph', 'adopt', '--item', refOf(ITEMS.englishLop)], env), 'English Lop');
  assert(already.outcome === 'skipped' && already.reason === 'already-adopted' && already.change === null, `English Lop: AC3's answer, skipped already-adopted, nothing recorded; got ${show(already).slice(0, 500)}`);

  const sent = fs.readFileSync(inst.recordFile, 'utf8').split(NL).filter(Boolean).map(json).filter((r) => r && r.path === '/api/tapestry/graph/adopt');
  assert(sent.length === 3 && sent.every((r) => r.method === 'POST'), `the CLI sent three POSTs to the route: no change to the CLI; got ${show(sent.map((r) => r.method))}`);
  assert(k.beagle, 'the seed names beagle');
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
