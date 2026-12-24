'use strict';
/**
 * An admin agent deletes a concept and a set through the external CLI — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.md (AC11: "An agent uses
 *          both through the external CLI")
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md (Decisions 1, 7, 8)
 *   Model: test/operations/graph/delete-node-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/deleteConceptGraph.js makes, on the Cypher engine; the agent is clients/cli/bin/tapestry.js, holding an
 * admin's own key, with no change to the CLI.
 *
 *   XDC1 the agent previews boat (blocked by its two sets), is refused it (not-empty), previews and deletes the two sets
 *        with delete-set, deletes boat, is told it is already gone, and reads the deletes back from graph history, each
 *        its own
 *   XDC2 it is refused cup (still-linked), previews it with --withLinks (would-delete) and deletes it; and is refused
 *        another author's concept and one of firmware's
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/deleteConceptGraph');
const { addSeedList } = require('../../helpers/firmwareListSeed');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent deletes a concept and a set through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('delete-concept-agent-');
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: path.join(ROOT, 'src/operations/catalog'), recordFile, graphFakeState: stateFile, graphFakeEngine: 'cypher' }));
  const env = S.childEnv(dir);
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [admin.pubkey] }));
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '', errText = '', ready = false;
    const timer = setTimeout(() => reject(new Error(`the test instance didn't start within 30 s: ${errText.slice(-400)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      resolve({ url: `http://127.0.0.1:${JSON.parse(out.slice(at + READY.length, end)).port}`, recordFile });
    });
    proc.stderr.on('data', (d) => { errText += d; });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${errText.slice(-600)}`)); } });
  });
}

function cli(args, env) {
  return new Promise((resolve) => {
    const home = tmp('delete-concept-agent-home-');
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

/** A running instance over a fresh copy of the graph, and the agent that calls it. */
async function agentOn(label) {
  const owner = makeKey();
  const admin = makeKey();
  // Story graph-operations-first-slice #110: what firmware made is read from the installed-firmware list, which the
  // seed holds, naming firmware's set of marked fields (first) besides the kernel's headers.
  const { file, p } = await G.fresh(label, { mutate: (s, q) => { addSeedList(s, { nodes: [G.nodeOf(s, q.set.first).props.uuid] }); } });
  const inst = await startInstance(owner, admin, file);
  const keyFile = path.join(tmp(`${label}-key-`), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };
  const call = async (...args) => {
    const r = await cli(args, env);
    const decl = args[0] === 'graph' && /^delete-(concept|set)$/.test(args[1]) ? `src/operations/catalog/graph/${args[1]}.js` : null;
    if (decl && !fs.existsSync(path.join(ROOT, decl))) throw new Error(`${decl} does not exist yet (ADR graph-operations-first-slice/0017 Implementation notes): the external CLI exited ${r.code}: ${String(r.stderr || r.stdout).trim().split(NL)[0]}`);
    return r;
  };
  const ok = async (...args) => { const r = await call(...args); assert(r.code === 0 && json(r.stdout) && json(r.stdout).success, `${args.join(' ')} must succeed; ${said(r)}`); return json(r.stdout).data; };
  const no = async (...args) => { const r = await call(...args); assert(r.code === 1 && json(r.stdout) && json(r.stdout).success === false, `${args.join(' ')} must be refused, and exit 1; ${said(r)}`); return json(r.stdout); };
  return { p, file, inst, ok, no, mine: (by) => by && by.role === 'admin' && by.pubkey === admin.pubkey };
}

test('XDC1: an agent previews a concept, is blocked, clears the way with delete-set, deletes it, repeats, and reads it back from history', async () => {
  const { p, file, inst, ok, no, mine } = await agentOn('delete-concept-agent');
  const boat = p.made.boat.conceptHeader;

  const preview = await ok('graph', 'delete-concept', '--concept', boat, '--dryRun', 'true');
  assert(preview.outcome === 'blocked' && preview.change === null && preview.reasons.length === 1 && preview.reasons[0].code === 'not-empty' && preview.reasons[0].kind === 'sets' && preview.reasons[0].count === 2, `the preview says its two sets are in the way; got ${show(preview.reasons).slice(0, 500)}`);
  const blocked = await no('graph', 'delete-concept', '--concept', boat);
  assert(blocked.code === 'not-empty' && /delete-set|unlink-set/.test(String(blocked.error)), `refused, naming the way on; got ${show(blocked)}`);

  const would = await ok('graph', 'delete-set', '--set', p.set.sloops, '--dryRun');
  assert(would.outcome === 'would-delete' && would.change === null && show(would.reasons) === '[]', `the first set would go; got ${show(would).slice(0, 300)}`);
  for (const id of ['sloops', 'ferries']) {
    const d = await ok('graph', 'delete-set', '--set', p.set[id]);
    assert(d.outcome === 'deleted' && mine(d.change.by), `${id} goes, recorded as the agent's own; got ${show(d).slice(0, 300)}`);
  }
  const gone = await ok('graph', 'delete-concept', '--concept', boat);
  // Eight core nodes, and the three property nodes graph create-concept makes (story graph-operations-first-slice #132).
  assert(gone.outcome === 'deleted' && mine(gone.change.by) && gone.nodes.length === 11, `then boat goes, whole; got ${show(gone).slice(0, 300)}`);
  const sent = fs.readFileSync(inst.recordFile, 'utf8').split(NL).filter(Boolean).map(json).filter((r) => r && r.path === G.OP('delete-concept')).pop();
  assert(sent && sent.body.concept === boat, `the CLI sent concept as given; got ${show(sent && sent.body)}`);
  const again = await ok('graph', 'delete-concept', '--concept', boat);
  assert(again.outcome === 'already-gone' && again.change === null && again.deletion.id === gone.change.id && mine(again.deletion.by), `the same call again: already-gone, naming its own delete; got ${show(again).slice(0, 300)}`);
  const setAgain = await ok('graph', 'delete-set', '--set', p.set.sloops);
  assert(setAgain.outcome === 'already-gone' && setAgain.change === null, `and the set's; got ${show(setAgain).slice(0, 200)}`);

  const h = await ok('graph', 'history', '--node', boat);
  assert(h.entries[0].operation === 'graph delete-concept' && mine(h.entries[0].by) && h.entries.filter((e) => e.operation === 'graph delete-concept').length === 1, `history of boat's header: one delete, the agent's, nothing for the preview, the refusal or the repeat; got ${show(h.entries.map((e) => e.operation))}`);
  const hs = await ok('graph', 'history', '--node', p.made.boat.nodes.superset);
  assert(show(hs.entries.slice(0, 3).map((e) => e.operation)) === show(['graph delete-concept', 'graph delete-set', 'graph delete-set']), `and of its superset: the three deletes; got ${show(hs.entries.map((e) => e.operation))}`);
  const after = S.readState(file);
  assert(!G.nodeOf(after, boat) && !G.nodeOf(after, p.made.boat.nodes.superset) && G.nodeOf(after, p.made.fish.conceptHeader), 'boat is gone, and the rest is there');
});

test('XDC2: an agent takes a concept\'s plain links with it only when it asks, and is refused another author\'s concept and firmware\'s', async () => {
  const { p, file, ok, no, mine } = await agentOn('delete-concept-agent-links');
  const cup = p.made.cup.conceptHeader;
  const linked = await no('graph', 'delete-concept', '--concept', cup);
  assert(linked.code === 'still-linked' && /withLinks/.test(String(linked.error)), `cup: still-linked, naming withLinks; got ${show(linked)}`);
  const would = await ok('graph', 'delete-concept', '--concept', cup, '--withLinks', 'true', '--dryRun', 'true');
  assert(would.outcome === 'would-delete' && show(would.reasons) === '[]', `with --withLinks it would go; got ${show(would.reasons)}`);
  const gone = await ok('graph', 'delete-concept', '--concept', cup, '--withLinks', 'true');
  assert(gone.outcome === 'deleted' && mine(gone.change.by) && gone.relationships.filter((r) => r.type === 'CITES').length === 7, `and it goes, its seven links with it; got ${show(gone).slice(0, 300)}`);
  assert((await no('graph', 'delete-concept', '--concept', p.k.relay)).code === 'not-own-node', 'another author\'s concept: not-own-node');
  assert((await no('graph', 'delete-concept', '--concept', p.k.word)).code === 'firmware-concept', 'firmware\'s word: firmware-concept');
  assert((await no('graph', 'delete-set', '--set', p.set.first)).code === 'firmware-node', 'and one of firmware\'s sets: firmware-node');
  const after = S.readState(file);
  assert(!G.nodeOf(after, cup) && p.node.cupLinked.every((key) => G.nodeOf(after, key)) && G.nodeOf(after, p.k.relay), 'cup is gone, and what it was linked with stays');
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
