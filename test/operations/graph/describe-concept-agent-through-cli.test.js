'use strict';
/**
 * An admin agent describes a concept through the external CLI, by name, and goes on from what it read — run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/65-describe-a-concept.md (AC6: an admin agent with its
 *          own key, through the external CLI, describes a concept by name and goes on from the answer; the CLI needed
 *          no change)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0065-describe-a-concept-in-one-read.md (Decision 7:
 *          the external CLI reads the catalog, unchanged)
 *   Model: test/operations/graph/list-relationships-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/describeConceptGraph.js seeds for test/helpers/graphFake.js: bot, its fields set by graph set-schema,
 * flag marked and project enumerated from project's superset, its elements among them Odd One (holding a field bot's
 * schema lacks) and Crew Mate (in crew, a set under bot's superset); and OTHER's concept also named bot, which only
 * everyone's point of view counts. The agent is clients/cli/bin/tapestry.js, holding an admin's own key.
 *
 *   CX1 the agent runs graph describe-concept --concept bot with only a name: it reads the definition, the properties
 *       with one marked and one enumerated, the element count, and from fieldsUsed a field the items use that the schema
 *       doesn't declare; then it passes a set's key from sets.listed to graph list-elements --set
 *   CX2 a name two concepts share from everyone's point of view is refused ambiguous-ref; the agent takes a tapestryKey
 *       from the candidates and gets the description; a set's key is refused not-a-concept, naming the concept to ask for
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const DG = require('../../helpers/describeConceptGraph');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent describes a concept through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/describe-concept.js');
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('describe-agent-');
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
    const home = tmp('describe-agent-home-');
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
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/describe-concept.js does not exist yet (ADR graph-operations-first-slice/0065 Decision 1): the external CLI exited ${r.code}: ${String(r.stderr || r.stdout).trim().split(NL)[0]}`);
}
const ROUTE = '/api/tapestry/graph/describe-concept';
/** The requests the instance recorded for graph describe-concept. */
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
/** One instance over describeConceptGraph's seed, and an agent holding an admin's own key. */
function world() {
  if (WORLD) return WORLD;
  WORLD = (async () => {
    const owner = makeKey();
    const admin = makeKey();
    const ctx = await DG.prepareDescribe('describe-agent');
    const inst = await startInstance(owner, admin, ctx.file);
    const keyFile = path.join(tmp('describe-agent-key-'), 'agent.key');
    fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
    fs.chmodSync(keyFile, 0o600);
    return { ctx, inst, env: { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile } };
  })();
  return WORLD;
}

test('CX1 [AC6]: the agent describes bot by name, reads its definition, its marked and enumerated properties, its element count and an undeclared field the items use, then lists a set\'s elements from sets.listed', async () => {
  const { ctx, inst, env } = await world();
  const r = await cli(['graph', 'describe-concept', '--concept', 'bot'], env);
  needDecl(r);
  assert(r.code === 0, `the agent's describe must succeed; ${said(r)}`);
  const d = json(r.stdout);
  assert(d && d.success && d.data.concept.conceptHeader === ctx.c.bot, `bot, by its name alone, is described; got ${show(d).slice(0, 400)}`);
  assert(d.data.concept.names.singular === 'bot' && d.data.schema.document && d.data.schema.node === ctx.schema.bot, 'its definition: its names and its schema');
  const marked = d.data.properties.filter((p) => p.marked);
  const enumerated = d.data.properties.find((p) => p.name === 'project');
  assert(marked.length === 1 && marked[0].name === 'flag' && marked[0].marked === ctx.marked, `one property is marked, flag, as bot_flag; got ${show(marked)}`);
  assert(enumerated && enumerated.enumerates && enumerated.enumerates.concept === ctx.c.project, `project's values come from project; got ${show(enumerated)}`);
  assert(Number.isInteger(d.data.elements.kept) && d.data.elements.kept >= 10 && d.data.elements.first.length === 10, `the element count, and the first ten; got ${show({ kept: d.data.elements.kept, first: d.data.elements.first.length })}`);
  const undeclared = d.data.fieldsUsed.fields.find((f) => f.declared === false && f.count > 0 && f.field === 'undeclared');
  assert(undeclared, `fieldsUsed shows a field the items use that the schema doesn't declare; got ${show(d.data.fieldsUsed.fields.filter((f) => !f.declared))}`);
  const sent = sentTo(inst);
  assert(sent.length === 1 && sent[0].method === 'GET', `the CLI sent one GET to the route; got ${show(sent)}`);
  assert(cliSources().every((s) => !s.includes('describe-concept')), 'clients/cli names no describe-concept: the CLI reads the catalog and needed no change');

  const crew = d.data.sets.listed.find((s) => s.kind === 'set' && s.links > 0);
  assert(crew && crew.tapestryKey === ctx.set.crew, `sets.listed gives crew, a set with an element; got ${show(d.data.sets)}`);
  const l = await cli(['graph', 'list-elements', '--set', crew.tapestryKey], env);
  assert(l.code === 0, `the agent's list of crew must succeed; ${said(l)}`);
  const le = json(l.stdout);
  assert(le && le.success && le.data.elements.map((e) => e.tapestryKey).includes(ctx.el.crewMate), `crew's elements hold Crew Mate; got ${show(le).slice(0, 400)}`);
});

test('CX2 [AC6]: an ambiguous name is refused with the candidates; the agent passes a candidate\'s key and gets the description; a set\'s key is refused not-a-concept, naming the concept to ask for', async () => {
  const { ctx, env } = await world();
  const amb = await cli(['graph', 'describe-concept', '--concept', 'bot', '--pov', 'everyone'], env);
  needDecl(amb);
  const refusal = json(amb.stdout);
  assert(amb.code === 1 && refusal && refusal.code === 'ambiguous-ref' && refusal.input === 'concept', `"bot" from everyone's point of view: exit 1, ambiguous-ref, naming concept; ${said(amb)}`);
  const keys = (refusal.candidates || []).map((c) => c.tapestryKey).sort();
  assert(show(keys) === show([ctx.c.bot, ctx.c.otherBot].sort()), `the refusal gives both bots as candidates; got ${show(refusal.candidates)}`);
  const theirs = refusal.candidates.find((c) => c.own === false);
  const got = await cli(['graph', 'describe-concept', '--concept', theirs.tapestryKey, '--pov', 'everyone'], env);
  assert(got.code === 0, `the agent's describe by the candidate's key must succeed; ${said(got)}`);
  const d = json(got.stdout);
  assert(d && d.data.concept.conceptHeader === ctx.c.otherBot && d.data.own === false && d.data.author === theirs.author, `OTHER's bot is described, as OTHER's; got ${show(d).slice(0, 400)}`);

  const set = await cli(['graph', 'describe-concept', '--concept', ctx.set.crew], env);
  const no = json(set.stdout);
  assert(set.code === 1 && no && no.code === 'not-a-concept' && no.input === 'concept', `crew's key: exit 1, not-a-concept; ${said(set)}`);
  assert(Array.isArray(no.concepts) && no.concepts.includes(ctx.c.bot) && no.error.includes(ctx.c.bot), `the refusal names bot, whose class thread reaches crew, to ask for instead; got ${show(no)}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
