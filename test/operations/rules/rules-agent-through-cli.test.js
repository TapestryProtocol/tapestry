'use strict';
/**
 * An admin agent meets a property hung under two parents, and is told the rule is retired and where the property is
 * reported, through the external CLI — run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/45-property-has-one-parent.md (AC8), as story
 *          engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.md
 *          changes it: rules check and rules repair no longer run property-has-one-parent (ADR
 *          graph-operations-first-slice/0106 Decisions 2, 6 and 12)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0045-property-has-one-parent.md (Decisions 5 to 9),
 *          engineering-team/decisions/graph-operations-first-slice/0106-rules-check-retires-the-five-dropped-rules.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/106-rules-check-retires-the-five-dropped-rules.test-plan.md
 *   Model: test/operations/graph/enumerate-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over a graph seeded by
 * test/helpers/propertyGraph.js; the agent is clients/cli/bin/tapestry.js, holding an admin's own key. No operation
 * makes the tangle, so the test hangs the agent's new property on its concept's schema node by hand, in the graph's
 * file, as an old enumerate route would.
 *
 *   XR1 the agent makes robot and its field venture; with venture hung on robot's schema too, update-property is
 *       refused tangled-tree; rules check on robot finds nothing and names property-has-one-parent retired; rules repair
 *       of that rule is refused not-checkable, naming rules check-brain; rules list-rules says the rule is retired;
 *       graph describe-concept of robot reports the tangled tree, naming venture; and venture's history is its add
 *   XR2 the agent pages a check of robot to the end with --cursor, over three elements made to lack robot's key, and
 *       the pages are one call's findings
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const G = require('../../helpers/graphFake');
const { RULES } = require('../../helpers/rulebook');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent meets a property hung under two parents through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const READY = 'externalCliServer-ready ';
const CHECK_DECL = path.join(ROOT, 'src/operations/catalog/rules/check.js');
const REPAIR_DECL = path.join(ROOT, 'src/operations/catalog/rules/repair.js');
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('rules-agent-');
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

function cli(args, env) {
  return new Promise((resolve) => {
    const home = tmp('rules-agent-home-');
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
function needDecl(r, file, name, decision) {
  if (!fs.existsSync(file)) throw new Error(`src/operations/catalog/rules/${name}.js does not exist yet (ADR graph-operations-first-slice/0045 ${decision}): the external CLI exited ${r.code}: ${String(r.stderr || r.stdout).trim().split(NL)[0]}`);
}

test('XR1 [AC8; story 106]: the agent meets venture hung on robot\'s schema too, is told the rule is retired, and finds where the property is reported', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const seed = await P.seedProperties();
  const file = seed.file(tmp('rules-agent-graph-'));
  const inst = await startInstance(owner, admin, file);
  const keyFile = path.join(tmp('rules-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };
  const step = async (what, args) => {
    const r = await cli(args, env);
    assert(r.code === 0, `the agent's ${what} must succeed; ${said(r)}`);
    return json(r.stdout).data;
  };

  const made = (await step('create-concept of robot', ['graph', 'create-concept', '--name', 'robot'])).concept;
  const robot = made.conceptHeader;
  const field = (await step('add-property', ['graph', 'add-property', '--concept', robot, '--name', 'venture', '--type', 'string'])).property.property;

  // As an old enumerate route would leave it: venture hung on robot's JSON schema node too.
  const s = S.readState(file);
  const byKey = (k) => s.nodes.find((n) => n.props.tapestryKey === k);
  const schemaRel = s.rels.find((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === byKey(robot).eid);
  assert(schemaRel, "robot has a JSON schema node, as create-concept makes one");
  s.rels.push({ eid: s.nextEid++, type: 'IS_A_PROPERTY_OF', from: byKey(field).eid, to: schemaRel.from, props: {} });
  G.writeState(file, s);

  const tangled = await cli(['graph', 'update-property', '--property', field, '--description', 'The venture the robot works on'], env);
  const t = json(tangled.stdout);
  assert(tangled.code === 1 && t && t.code === 'tangled-tree', `with venture under two parents, update-property is refused tangled-tree; ${said(tangled)}`);

  const checked = await cli(['rules', 'check', '--scope', robot], env);
  needDecl(checked, CHECK_DECL, 'check', 'Decision 5');
  const c = json(checked.stdout);
  assert(checked.code === 0 && c && c.data.found === 0 && show(c.data.rules) === show(['word-types-hold-concept-keys']), `rules check on robot runs the one rule and finds nothing; ${said(checked)}`);
  const retired = c.data.notRun.find((x) => x.rule === 'property-has-one-parent');
  assert(retired && retired.why === 'retired' && c.data.notRun.length === RULES - 1 && c.data.complete === false, `the agent is told property-has-one-parent is retired, and that the check isn't complete; got ${show(c.data.notRun)}`);
  const sent = fs.readFileSync(inst.recordFile, 'utf8').split(NL).filter(Boolean).map(json).find((r) => r && r.path === '/api/tapestry/rules/check');
  assert(sent && new URL(sent.url, 'http://x').searchParams.get('scope') === robot, `the CLI sent the scope as it was given: no change to the CLI; got ${show(sent && sent.url)}`);

  const repair = await cli(['rules', 'repair', '--rule', 'property-has-one-parent', '--scope', robot], env);
  needDecl(repair, REPAIR_DECL, 'repair', 'Decision 6');
  const rp = json(repair.stdout);
  assert(repair.code === 1 && rp && rp.code === 'not-checkable' && /rules check-brain/.test(rp.error), `rules repair of the rule is refused not-checkable, naming rules check-brain; ${said(repair)}`);

  // Story graph-operations-first-slice #51 (ADR 0051), LR9: the agent reads what a rule it was told of asks for.
  const listed = await cli(['rules', 'list-rules'], env);
  needDecl(listed, path.join(ROOT, 'src/operations/catalog/rules/list-rules.js'), 'list-rules', 'Decision 1 of ADR 0051');
  const rulesHeld = json(listed.stdout).data.rules;
  const named = rulesHeld.find((x) => x.name === retired.rule);
  assert(listed.code === 0 && rulesHeld.length === RULES && named && named.number === retired.number && named.says && named.retired === true && named.checked === false && named.repaired === false,
    `rules list-rules says what the retired rule asks for, and that it is retired; ${said(listed)}`);

  const described = await step('describe-concept of robot', ['graph', 'describe-concept', '--concept', robot]);
  const problem = (described.problems || []).find((p) => p.code === 'tangled-tree');
  assert(problem && /venture/.test(problem.message), `graph describe-concept reports robot's tangled tree, naming venture; got ${show(described.problems)}`);

  const hist = await cli(['graph', 'history', '--node', field], env);
  const h = json(hist.stdout);
  const ops = h && h.success ? h.data.entries.map((e) => e.operation) : null;
  assert(show(ops) === show(['graph add-property']), `venture's history is its add: nothing for the refusals, the check or the reads; got ${show(h).slice(0, 500)}`);
  assert(h.data.entries.every((e) => e.by.role === 'admin' && e.by.pubkey === admin.pubkey), "each entry is the agent's own");
});

// Story graph-operations-first-slice #53 (ADR graph-operations-first-slice/0053): an agent pages a check to the end.
test('XR2 [story 53, AC10]: the agent pages a check of robot to the end with --cursor, and the pages are one call\'s findings', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const seed = await P.seedProperties();
  const file = seed.file(tmp('rules-agent-pages-'));
  const inst = await startInstance(owner, admin, file);
  const keyFile = path.join(tmp('rules-agent-pages-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };
  const step = async (what, args) => {
    const r = await cli(args, env);
    assert(r.code === 0, `the agent's ${what} must succeed; ${said(r)}`);
    return json(r.stdout).data;
  };
  const RULE = 'word-types-hold-concept-keys';
  const robot = (await step('create-concept of robot', ['graph', 'create-concept', '--name', 'robot'])).concept.conceptHeader;
  const made = [];
  // graph create-concept's starter schema requires a description.
  for (const name of ['Tin Man', 'Clank', 'Rusty']) made.push((await step(`create-element ${name}`, ['graph', 'create-element', '--concept', robot, '--name', name, '--fields', '{"description":"A robot."}'])).element.tapestryKey);
  // Story graph-operations-first-slice #106 retires property-has-one-parent, so the pages are word-types-hold-concept-keys'
  // findings: as raw Cypher might leave them, robot's key taken out of each element's wordTypes.
  const s = S.readState(file);
  const b = P.over(s);
  for (const key of made) b.editJson(b.byKey(key), (j) => { j.word.wordTypes = j.word.wordTypes.filter((x) => x !== 'robot'); });
  G.writeState(file, s);

  const whole = await step('check of robot', ['rules', 'check', '--scope', robot, '--rules', RULE, '--limit', '200']);
  assert(whole.found === 3 && whole.cursor === null && whole.stopped === null, `one call finds the three, and has no cursor; got ${show({ found: whole.found, cursor: whole.cursor, stopped: whole.stopped })}`);
  const pages = [];
  let cursor = null;
  do {
    const page = await step(`page ${pages.length + 1}`, ['rules', 'check', '--scope', robot, '--rules', RULE, '--limit', '1', ...(cursor ? ['--cursor', cursor] : [])]);
    pages.push(page);
    cursor = page.cursor;
  } while (cursor && pages.length < 10);
  assert(show(pages.flatMap((p) => p.violations.map((v) => v.id))) === show(whole.violations.map((v) => v.id)), `the pages, in order, are the one call's findings; got ${show(pages.map((p) => p.violations.length))}`);
  const end = pages[pages.length - 1];
  assert(end.cursor === null && end.stopped === null && end.found === 3 && end.judged === whole.judged, `the last page has no cursor, and the totals; got ${show({ cursor: end.cursor, stopped: end.stopped, found: end.found, judged: end.judged })}`);
  for (const p of pages.slice(0, -1)) assert(p.stopped === 'page-full' && p.complete === false && p.violations.length === 1 && p.violations[0].subject.kind === 'node', `a page with a cursor says why it stopped, and isn't complete; got ${show({ stopped: p.stopped, complete: p.complete })}`);
  assert(pages.map((p) => p.found).every((n, i, all) => i === 0 || n >= all[i - 1]), `found counts so far; got ${show(pages.map((p) => p.found))}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

module.exports = { run: runAll };
if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));
