'use strict';
/**
 * An admin agent describes a node through the external CLI, by the address graph list-elements gave it, and goes on
 * from what it read — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/66-describe-a-node.md (AC6: an admin agent with its
 *          own key, through the external CLI, describes a node by its address and goes on from the answer; the CLI
 *          needed no change)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0066-describe-a-node-in-one-read.md (Decision 9:
 *          the external CLI reads the catalog, unchanged)
 *   Model: test/operations/graph/describe-concept-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/describeNodeGraph.js seeds for test/helpers/graphFake.js: bot's elements, among them Odd One (its letter,
 * the relays export sent it to, an admin's export among its change entries), Hub (more relationships each way than
 * one page holds), Hi Beside (another author's letter with a section kept beside it) and Broken Json (a json tag that
 * doesn't parse). The agent is clients/cli/bin/tapestry.js, holding an admin's own key.
 *
 *   NX1 the agent lists bot's elements, takes Odd One's address and runs graph describe-node --node <address>: it reads
 *       the fields, the concepts, the first relationships and the provenance (its letter, the relays in sent.to, a
 *       change by an admin); then it describes Hub, sees more.out, and lists the rest with graph list-relationships
 *   NX2 another author's node kept beside gives its letter and this instance's sections apart; a node whose JSON doesn't
 *       parse is described with unreadable-json; a key no node has is refused unknown-node
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const NG = require('../../helpers/describeNodeGraph');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent describes a node through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/describe-node.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('describe-node-agent-');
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
    const home = tmp('describe-node-agent-home-');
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
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/describe-node.js does not exist yet (ADR graph-operations-first-slice/0066 Decision 1): the external CLI exited ${r.code}: ${String(r.stderr || r.stdout).trim().split(NL)[0]}`);
}
const ROUTE = '/api/tapestry/graph/describe-node';
/** The requests the instance recorded for graph describe-node. */
const sentTo = (inst) => fs.readFileSync(inst.recordFile, 'utf8').split(NL).filter(Boolean).map(json).filter((r) => r && r.path === ROUTE);
/** Every file under clients/cli, as text. */
function cliSources(dir = path.join(ROOT, 'clients/cli')) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    // The skill is no code of the CLI's, and since ADR graph-operations-first-slice/0092 it names operations, each held to
    // the catalog by help-matches-answers' HM19, HM20 and HM23.
    if (e.name === 'node_modules' || f === path.join(ROOT, 'clients/cli/skill/SKILL.md')) continue;
    if (e.isDirectory()) out.push(...cliSources(f));
    else out.push(fs.readFileSync(f, 'utf8'));
  }
  return out;
}

let WORLD = null;
/** One instance over describeNodeGraph's seed, and an agent holding an admin's own key. */
function world() {
  if (WORLD) return WORLD;
  WORLD = (async () => {
    const owner = makeKey();
    const admin = makeKey();
    const ctx = await NG.prepareNodes('describe-node-agent');
    const inst = await startInstance(owner, admin, ctx.file);
    const keyFile = path.join(tmp('describe-node-agent-key-'), 'agent.key');
    fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
    fs.chmodSync(keyFile, 0o600);
    return { ctx, inst, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile } };
  })();
  return WORLD;
}

test('NX1 [AC6]: the agent takes Odd One\'s address from graph list-elements, describes it, reads its fields, concepts, relationships and provenance, then follows Hub\'s more.out with graph list-relationships', async () => {
  const { ctx, inst, env } = await world();
  const l = await cli(['graph', 'list-elements', '--concept', ctx.c.bot, '--limit', '200'], env);
  assert(l.code === 0, `the agent's list of bot's elements must succeed; ${said(l)}`);
  const listed = json(l.stdout);
  const odd = listed && listed.success && listed.data.elements.find((e) => e.name === 'Odd One');
  assert(odd && typeof odd.address === 'string' && odd.address.startsWith('39999:'), `bot's elements give Odd One with its address; got ${show(listed).slice(0, 400)}`);

  const r = await cli(['graph', 'describe-node', '--node', odd.address], env);
  needDecl(r);
  assert(r.code === 0, `the agent's describe must succeed; ${said(r)}`);
  const d = json(r.stdout);
  assert(d && d.success && d.data.node.tapestryKey === ctx.el.oddOne && d.data.node.address === odd.address, `Odd One, by its address, is described; got ${show(d).slice(0, 400)}`);
  assert(d.data.fields.keptIn === 'json-tag' && d.data.fields.json.bot.project === 'Somewhere' && d.data.fields.problem === null, `its fields; got ${show(d.data.fields)}`);
  // Word's too: create-concept puts each concept's superset under word's (story graph-operations-first-slice #104).
  assert(show(d.data.concepts.map((c) => c.name)) === show(['agent', 'bot', 'word']), `its concepts by name; got ${show(d.data.concepts)}`);
  assert(d.data.relationships.in.some((x) => x.type === 'HAS_ELEMENT' && x.from === ctx.sup.bot) && d.data.relationships.byType.some((x) => x.type === 'HAS_TAG'), `its first relationships, and its tags counted; got ${show(d.data.relationships)}`);
  const p = d.data.provenance;
  assert(p.letter && p.letter.address === odd.address && p.letter.kind === 39999 && typeof p.letter.id === 'string', `its letter; got ${show(p.letter)}`);
  assert(p.sent && p.sent.to.includes('own') && p.sent.to.some((u) => u.startsWith('wss://')), `the relays export sent it to; got ${show(p.sent)}`);
  const byAdmin = p.changes.entries.find((e) => e.by.role === 'admin');
  assert(byAdmin && byAdmin.operation === 'export nostr' && byAdmin.did.some((x) => x.change === 'letter-sent'), `a change by an admin: the export that sent its letter; got ${show(p.changes)}`);
  const sent = sentTo(inst);
  assert(sent.length === 1 && sent[0].method === 'GET', `the CLI sent one GET to the route; got ${show(sent)}`);
  assert(cliSources().every((s) => !s.includes('describe-node')), 'clients/cli names no describe-node: the CLI reads the catalog and needed no change');

  const hub = json((await cli(['graph', 'describe-node', '--node', ctx.nodes.hub], env)).stdout);
  assert(hub && hub.success && hub.data.relationships.more.out === true && hub.data.relationships.out.length === 25, `Hub has more relationships out than are listed; got ${show(hub && hub.data && hub.data.relationships.more)}`);
  const all = await cli(['graph', 'list-relationships', '--node', ctx.nodes.hub, '--direction', 'out', '--limit', '200'], env);
  assert(all.code === 0, `the agent's list of Hub's relationships out must succeed; ${said(all)}`);
  const rels = json(all.stdout).data.relationships;
  assert(show(rels.slice(0, 25)) === show(hub.data.relationships.out) && rels.length > 25 && json(all.stdout).data.cursor === null, `list-relationships gives the 25 describe-node listed and the rest; got ${rels.length}`);
});

test('NX2 [AC6]: another author\'s node kept beside gives its letter and this instance\'s sections apart; JSON that doesn\'t parse is reported, not refused; a key no node has is unknown-node', async () => {
  const { ctx, env } = await world();
  const beside = await cli(['graph', 'describe-node', '--node', ctx.el.hiBeside], env);
  needDecl(beside);
  const b = json(beside.stdout);
  assert(beside.code === 0 && b && b.data.node.own === false && b.data.fields.keptIn === 'beside', `Hi Beside: another author's, kept beside; ${said(beside)}`);
  assert(b.data.fields.letter.bot.description !== undefined && b.data.fields.ownSections.bot.besideField === 'kept beside' && b.data.fields.json.bot.besideField === 'kept beside', `its letter and this instance's bot section apart, json the two laid together; got ${show(b.data.fields)}`);

  const broken = await cli(['graph', 'describe-node', '--node', ctx.el.brokenJson], env);
  const bj = json(broken.stdout);
  assert(broken.code === 0 && bj && bj.data.fields.json === null && bj.data.problems.some((x) => x.code === 'unreadable-json'), `Broken Json: described, with unreadable-json; ${said(broken)}`);
  assert(bj.data.provenance.letter && bj.data.concepts.length > 0, 'the rest of its answer is there');

  const none = await cli(['graph', 'describe-node', '--node', crypto.randomUUID()], env);
  const no = json(none.stdout);
  assert(none.code === 1 && no && no.code === 'unknown-node' && no.input === 'node', `a key no node has: exit 1, unknown-node; ${said(none)}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
