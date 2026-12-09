'use strict';
/**
 * An admin agent lists a concept's misfits through the external CLI, fixes one, and lists them again — run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/3-list-a-concepts-misfits.md (AC5's last sentence: "An admin agent
 *          with its own key, through the external CLI, lists rabbit breed's misfits, fixes Dutch with graph update-node,
 *          and lists them again without Dutch")
 *   ADR:   engineering-team/decisions/dlist-watchlist/0003-list-misfits-judges-a-concepts-elements-now.md (Decision 9:
 *          the external CLI reads the catalog, unchanged)
 *   Model: test/operations/graph/list-elements-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/misfitsGraph.js seeds for test/helpers/graphFake.js: beagle stands for rabbit breed (its section's name,
 * slug and description required), and Dutch is OTHER's letter, its JSON only { "name": "Dutch" }, in no concept, OTHER
 * scored above the cutoff. The agent is clients/cli/bin/tapestry.js, holding an admin's own key.
 *
 *   XM1 the agent adds Dutch to beagle with --tolerate true, lists beagle's misfits and finds Dutch with its missing
 *       description, gives Dutch its description with graph update-node, and lists them again: no Dutch, Lop still there
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const MG = require('../../helpers/misfitsGraph');

const { ROOT, NL, assert, show, tmp } = S;
const { DUTCH, LOP, DUTCH_DESC } = MG;
const { test, run } = S.makeSuite('operations: an admin agent lists misfits through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('misfits-agent-');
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
    const home = tmp('misfits-agent-home-');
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
function needDecl(r) {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/list-misfits.js does not exist yet (ADR dlist-watchlist/0003 Decision 1): the external CLI exited ${r.code}: ${String(r.stderr || r.stdout).trim().split(NL)[0]}`);
}
const keysOf = (body) => body.data.elements.map((e) => e.tapestryKey);

test('XM1 [AC5]: the agent adds Dutch to rabbit breed\'s stand-in with tolerate, lists its misfits and finds Dutch\'s missing description, fixes it with graph update-node, and lists them again without Dutch', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const seed = await MG.seedMisfits();
  const k = seed.keys;
  const file = seed.file(tmp('misfits-agent-graph-'));
  const inst = await startInstance(owner, admin, file);
  const keyFile = path.join(tmp('misfits-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };

  const added = await cli(['graph', 'add-to-concept', '--node', DUTCH, '--concept', k.beagle, '--tolerate', 'true'], env);
  assert(added.code === 0, `the agent's add with tolerate must succeed first (story dlist-watchlist #1); ${said(added)}`);
  const a = json(added.stdout);
  assert(a && a.data.outcome === 'added' && a.data.tolerated.length === 1, `Dutch added, its misfit tolerated; got ${show(a)}`);

  const listed = await cli(['graph', 'list-misfits', '--concept', k.beagle, '--limit', '200'], env);
  needDecl(listed);
  assert(listed.code === 0, `the agent's list must succeed; ${said(listed)}`);
  const l = json(listed.stdout);
  assert(l && l.success && Array.isArray(l.data.elements), `it answers the concept's misfits; got ${show(l).slice(0, 500)}`);
  const dutch = l.data.elements.find((e) => e.tapestryKey === DUTCH);
  assert(dutch && dutch.outcome === 'misfit', `Dutch is named a misfit; got ${show(keysOf(l))}`);
  assert(show(dutch.findings) === show(a.data.tolerated), `with the findings its add tolerated; got ${show(dutch.findings)}`);
  assert(dutch.findings.some((f) => [f.message, ...f.problems.map((p) => p.message)].some((m) => /description/.test(String(m)))), `naming its missing description; got ${show(dutch.findings)}`);
  assert(l.data.elements.some((e) => e.tapestryKey === LOP) && l.data.pov.name === 'owner', `Lop, never fitting, is named too, from the owner's point of view; got ${show({ keys: keysOf(l), pov: l.data.pov })}`);
  const sent = fs.readFileSync(inst.recordFile, 'utf8').split(NL).filter(Boolean).map(json).find((r) => r && r.path === '/api/tapestry/graph/list-misfits');
  assert(sent && sent.method === 'GET', `the CLI sent a GET: no change to the CLI; got ${show(sent)}`);

  const fixed = await cli(['graph', 'update-node', '--node', DUTCH, '--fields', JSON.stringify({ description: DUTCH_DESC })], env);
  assert(fixed.code === 0, `the agent's fix must succeed (story dlist-watchlist #2); ${said(fixed)}`);
  assert(json(fixed.stdout).data.outcome === 'updated', `Dutch updated; got ${fixed.stdout.slice(0, 300)}`);

  const again = await cli(['graph', 'list-misfits', '--concept', k.beagle, '--limit', '200'], env);
  assert(again.code === 0, `the agent's second list must succeed; ${said(again)}`);
  const g = json(again.stdout);
  assert(g && g.success && !keysOf(g).includes(DUTCH), `Dutch fits now and isn't named; got ${show(keysOf(g || { data: { elements: [] } }))}`);
  assert(keysOf(g).includes(LOP) && g.data.misfits === l.data.misfits - 1, `Lop is still named: one misfit fewer; before ${l.data.misfits}, after ${g.data.misfits}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
