'use strict';
/**
 * An admin agent builds a small graph in one call through the external CLI; run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/79-graph-batch.md (AC13)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0079-graph-batch.md (Decisions 3, 5, 6, 9 and 12)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/79-graph-batch.test-plan.md (XB1, XB2)
 *   Model: test/operations/graph/elements-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over a graph seeded by
 * test/helpers/createElementGraph.js, in which graph create-element has declared one relationship type, OWNS; the agent
 * is clients/cli/bin/tapestry.js, holding an admin's own key. Its steps go on the command line as JSON text, as the
 * CLI is today (Decision 12).
 *
 *   XB1 the agent runs a steps.json of three elements and two links by label with --steps "$(cat steps.json)", the same
 *       list one --steps for each step on a fresh graph, a list whose fourth step doesn't fit (refused, nothing
 *       written), and the first command again (nothing changed)
 *   XB2 this story's commits leave clients/cli as it was
 *   XB3 (story graph-operations-first-slice #115) a list longer than one argument, by --steps-file steps.json, by
 *       --steps-file - < steps.json, and by one --steps for each step; as one argument on Linux it can't start (E2BIG)
 */

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const E = require('../../helpers/createElementGraph');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent runs a batch through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));
const DECL = path.join(ROOT, 'src/operations/catalog/graph/batch.js');
// The commit this story's branch started from.
const BRANCH_BASE = '53781dd6b6d8ff424f1a1129883252c152784d14';

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('batch-agent-');
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: path.join(ROOT, 'src/operations/catalog'), recordFile, graphFakeState: stateFile }));
  const env = S.childEnv(dir);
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
      resolve({ url: `http://127.0.0.1:${JSON.parse(out.slice(at + READY.length, end)).port}`, recordFile });
    });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

/** The agent at a shell, in its own folder: `line` is run by sh, with `tapestry` the external CLI. */
function shell(line, env, cwd) {
  return new Promise((resolve) => {
    const child = spawn('sh', ['-c', line], { cwd, env: { PATH: process.env.PATH, HOME: cwd, TAPESTRY_HOME: path.join(cwd, 'tapestry-home'), TAPESTRY_CLI: `${process.execPath} ${BIN}`, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 60000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}
function cli(args, env, cwd) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, ...args], { cwd, env: { PATH: process.env.PATH, HOME: cwd, TAPESTRY_HOME: path.join(cwd, 'tapestry-home'), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 60000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}; stdout ${show(String(r.stdout).slice(-400))}; stderr ${show(String(r.stderr).slice(-300))}`;
function needDecl(r) {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/batch.js does not exist yet (ADR graph-operations-first-slice/0079 Decision 1): the external CLI exited ${r.code}: ${String(r.stderr || r.stdout).trim().split(NL)[0]}`);
}

/** A seeded graph with OWNS declared, in a file of its own; its keys. */
async function declaredGraph() {
  const seed = await E.seedCreateElement();
  const k = seed.keys;
  const dir = tmp('batch-agent-graph-');
  const file = seed.file(dir);
  const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
    { id: 'owns', method: 'POST', url: '/api/tapestry/graph/create-element', caller: 'owner', body: { concept: k.relationshipType, name: 'Owns', fields: { alias: 'OWNS' } } },
  ] }] }, { dir });
  const x = S.answered(r).req('owns');
  assert(x.status === 200, `the setup declares OWNS; got ${x.status} ${show(x.body).slice(0, 300)}`);
  return { file, k };
}

test('XB1: the agent builds three elements and two links in one call, two ways; a bad step refuses all; the repeat changes nothing', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const g1 = await declaredGraph();
  const g2 = await declaredGraph();
  const k = g1.k;
  const inst = await startInstance(owner, admin, g1.file);
  const fresh = await startInstance(owner, admin, g2.file);
  const keyFile = path.join(tmp('batch-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const home = tmp('batch-agent-home-');
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };

  // Each seeded graph has keys of its own, so each gets the list over its own keys.
  const stepsOver = (keys) => [
    { op: 'create-element', as: 'ann', inputs: { concept: keys.pet, name: 'Ann', fields: { description: 'a person with dogs' } } },
    { op: 'create-element', as: 'pip', inputs: { concept: keys.beagle, name: 'Pip', fields: { description: 'a beagle' } } },
    { op: 'create-element', as: 'bo', inputs: { concept: keys.beagle, name: 'Bo', fields: { description: 'another beagle' } } },
    { op: 'add-relationship', inputs: { from: { ref: 'ann' }, to: { ref: 'pip' }, type: 'OWNS' } },
    { op: 'add-relationship', inputs: { from: { ref: 'ann' }, to: { ref: 'bo' }, type: 'OWNS' } },
  ];
  const steps = stepsOver(k);
  fs.writeFileSync(path.join(home, 'steps.json'), JSON.stringify(steps, null, 2));
  const made = await shell('$TAPESTRY_CLI graph batch --steps "$(cat steps.json)"', env, home);
  needDecl(made);
  assert(made.code === 0, `the agent's batch must succeed; ${said(made)}`);
  const m = json(made.stdout);
  assert(m && m.success && m.data.steps.length === 5 && m.data.counts.changed === 5 && m.data.steps.every((s) => s.data.change && s.data.change.by.role === 'admin' && s.data.change.by.pubkey === admin.pubkey),
    `five steps, five change entries, each the agent's own; got ${show(m).slice(0, 600)}`);
  const sent = fs.readFileSync(inst.recordFile, 'utf8').split(NL).filter(Boolean).map(json).find((r) => r && r.path === '/api/tapestry/graph/batch');
  assert(sent && Array.isArray(sent.body.steps) && sent.body.steps.length === 1 && typeof sent.body.steps[0] === 'string', `the CLI sent the list as one text in a list, as it was given: no change to the CLI; got ${show(sent && sent.body).slice(0, 300)}`);
  const ann = m.data.labels.ann;
  const rels = await cli(['graph', 'list-relationships', '--node', ann, '--type', 'OWNS'], env, home);
  const r = json(rels.stdout);
  const ends = r && r.success ? r.data.relationships.map((x) => x.tapestryKey || (x.node && x.node.tapestryKey) || x.to || x.other).sort() : null;
  assert(rels.code === 0 && r && r.data.relationships.length === 2, `list-relationships on Ann shows her two links; ${said(rels)}`);
  assert(show(JSON.stringify(r.data.relationships)).includes(m.data.labels.pip) && show(JSON.stringify(r.data.relationships)).includes(m.data.labels.bo), `the links run to Pip and Bo; got ${show(ends)}`);

  const each = await cli(['graph', 'batch', ...stepsOver(g2.k).flatMap((s) => ['--steps', JSON.stringify(s)])], { ...env, TAPESTRY_INSTANCE: fresh.url }, home);
  assert(each.code === 0, `one --steps for each step must succeed on the fresh graph; ${said(each)}`);
  const e = json(each.stdout);
  assert(e && e.success && show(e.data.steps.map((s) => [s.index, s.op, s.as, s.data.outcome])) === show(m.data.steps.map((s) => [s.index, s.op, s.as, s.data.outcome])) && show(e.data.counts) === show(m.data.counts) && show(Object.keys(e.data.labels).sort()) === show(Object.keys(m.data.labels).sort()),
    `the same shape; got ${show(e).slice(0, 600)}`);

  const histBefore = json((await cli(['graph', 'history', '--limit', '200'], env, home)).stdout);
  const bad = [...steps.slice(0, 3).map((s) => ({ ...s, inputs: { ...s.inputs, name: `${s.inputs.name} Two` } })), { op: 'create-element', inputs: { concept: k.beagle, name: 'Nameless' } }];
  fs.writeFileSync(path.join(home, 'bad.json'), JSON.stringify(bad));
  const refused = await shell('$TAPESTRY_CLI graph batch --steps "$(cat bad.json)"', env, home);
  assert(refused.code === 1, `a refused batch exits 1; ${said(refused)}`);
  const b = json(refused.stdout);
  assert(b && b.success === false && b.code === 'invalid-fields' && b.step && b.step.index === 3 && b.step.op === 'create-element', `invalid-fields at step 3; got ${show(b)}`);
  const histAfter = json((await cli(['graph', 'history', '--limit', '200'], env, home)).stdout);
  assert(histBefore && histAfter && show(histAfter.data.entries) === show(histBefore.data.entries), 'graph history is as it was: nothing of the refused list was written');

  const again = await shell('$TAPESTRY_CLI graph batch --steps "$(cat steps.json)"', env, home);
  assert(again.code === 0, `the repeat must answer; ${said(again)}`);
  const g = json(again.stdout);
  assert(g && g.success && g.data.counts.changed === 0 && show(g.data.labels) === show(m.data.labels), `nothing changed, the same labels; got ${show(g && g.data && { counts: g.data.counts, labels: g.data.labels })}`);
});

// Story graph-operations-first-slice #115 (ADR 0115, AC12): a list longer than one argument holds on Linux.
const ARG_MAX_ONE = 131072;
test('XB3: a steps.json longer than one argument runs with --steps-file steps.json and with --steps-file - < steps.json, and answers as one --steps for each step does; as one argument it can\'t start on Linux; the first command again changes nothing (story 115)', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const graphs = [await declaredGraph(), await declaredGraph(), await declaredGraph()];
  const insts = [];
  for (const g of graphs) insts.push(await startInstance(owner, admin, g.file));
  const keyFile = path.join(tmp('batch-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const home = tmp('batch-agent-home-');
  const envOf = (i) => ({ TAPESTRY_INSTANCE: insts[i].url, TAPESTRY_KEY_FILE: keyFile });
  const N = 150;
  const words = 'a dog who likes long walks by the river and sleeps by the fire in the evening '.repeat(30);
  const stepsOver = (keys) => Array.from({ length: N }, (_, i) => ({
    op: 'create-element', as: `p${i}`, inputs: { concept: keys.pet, name: `Pet ${String(i).padStart(3, '0')}`, fields: { description: `${i} ${words}` } },
  }));
  const texts = graphs.map((g) => JSON.stringify(stepsOver(g.k), null, 2));
  for (const t of texts) assert(t.length > 200000 && t.length < 900000, `the list is between 200,000 and 900,000 bytes; got ${t.length}`);
  fs.writeFileSync(path.join(home, 'steps.json'), texts[0]);
  fs.writeFileSync(path.join(home, 'steps-2.json'), texts[1]);
  const shapeOf = (j) => show({ steps: j.data.steps.map((s) => [s.index, s.op, s.as, s.data.outcome]), counts: j.data.counts, labels: Object.keys(j.data.labels).sort() });

  const made = await cli(['graph', 'batch', '--steps-file', 'steps.json'], envOf(0), home);
  const m = json(made.stdout);
  assert(made.code === 0 && m && m.success && m.data.steps.length === N && m.data.counts.changed === N, `--steps-file steps.json runs every step; ${said(made)}`);
  const piped = await shell('$TAPESTRY_CLI graph batch --steps-file - < steps-2.json', envOf(1), home);
  const p = json(piped.stdout);
  assert(piped.code === 0 && p && p.success && shapeOf(p) === shapeOf(m), `--steps-file - < steps-2.json answers the same but for ids and times; ${said(piped)}`);
  const each = await cli(['graph', 'batch', ...stepsOver(graphs[2].k).flatMap((s) => ['--steps', JSON.stringify(s)])], envOf(2), home);
  const e = json(each.stdout);
  assert(each.code === 0 && e && e.success && shapeOf(e) === shapeOf(m), `one --steps for each step answers the same; ${said(each)}`);
  if (process.platform === 'linux') {
    assert(texts[0].length > ARG_MAX_ONE, 'the list is longer than one argument');
    // Node may refuse E2BIG by throwing from spawn, or by an 'error' event, and spawnSync by its .error: each counts.
    const args = [BIN, 'graph', 'batch', '--steps', texts[0]];
    const opts = { cwd: home, env: { PATH: process.env.PATH, HOME: home, ...envOf(0) }, stdio: 'ignore' };
    const tooLong = await new Promise((resolve) => {
      let child;
      try { child = spawn(process.execPath, args, opts); } catch (err) { resolve({ error: err.code, thrown: true }); return; }
      child.on('error', (err) => resolve({ error: err.code }));
      child.on('close', (code) => resolve({ code }));
    });
    assert(tooLong.error === 'E2BIG', `as one argument the CLI can't be started (E2BIG); got ${show(tooLong)}`);
    let sync;
    try { const r = spawnSync(process.execPath, args, { ...opts, timeout: 30000 }); sync = { error: r.error && r.error.code, status: r.status }; } catch (err) { sync = { error: err.code, thrown: true }; }
    assert(sync.error === 'E2BIG', `as one argument spawnSync can't start the CLI either (E2BIG); got ${show(sync)}`);
  } else {
    console.log(`        note: on ${process.platform}, one argument may hold the list, so the E2BIG line is skipped`);
  }
  const again = await cli(['graph', 'batch', '--steps-file', 'steps.json'], envOf(0), home);
  const g = json(again.stdout);
  assert(again.code === 0 && g && g.success && g.data.counts.changed === 0 && show(g.data.labels) === show(m.data.labels), `the first command again changes nothing; ${said(again)}`);
});

test('XB2: this story\'s commits leave clients/cli as it was', () => {
  const r = spawnSync('git', ['log', '--format=%s', `${BRANCH_BASE}..HEAD`, '--', 'clients/cli'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`could not read the history after ${BRANCH_BASE.slice(0, 9)} (a full history is needed): ${String(r.stderr).split(NL)[0]}`);
  const mine = r.stdout.split(NL).filter((l) => /^story 79\b/i.test(l));
  assert(!mine.length, `no commit of this story changes clients/cli; got ${show(mine)}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
