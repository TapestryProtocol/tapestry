'use strict';
/**
 * Rule 10 on a fresh install: firmware's enumerations judged by the element writes, graph list-misfits, graph
 * describe-node and rules check-brain — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.md (AC1, AC2,
 *          AC6–AC8; Rulings, item 2)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0122-firmware-enumerations-follow-their-source.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.test-plan.md
 *          (Suite 2)
 *
 * Stack-free. FRESH is the graph a first lifecycle seed-firmware run leaves over a copy of firmware/active, in the
 * suites' harness (seedFirmwareFixtures' runSeed, over test/helpers/cypherEngine.js), as firmware-set-links.test.js's
 * INSTALLED builds it. Requests through the real catalog, by the owner, follow in a second run over that graph (the keys
 * they name are minted by the seed), and a third makes FI4's call on a node the second made. rules check-brain runs in
 * a child over the cypher engine with the install's environment, as check-brain-set-links.test.js runs it.
 *
 *   FI1 graph create-element of a graph whose graphType is fooGraph, and of a relationship whose relationshipType is
 *       NOT_A_TYPE: each refused 400 value-not-allowed by rule 10, naming the field, the source and its sourcePath,
 *       the graph types listed; nothing made
 *   FI2 graphType tapestry and relationshipType IS_A_SUPERSET_OF: made
 *   FI3 relationshipType MENTORS refused, then made once a relationship type whose alias is MENTORS is made
 *   FI4 graph add-to-concept of an own node to relationship, NOT_A_TYPE, tolerate: added, one tolerated finding of
 *       rule 10 at relationship.relationshipType, a misfit-tolerated change
 *   FI5 graph list-misfits, with no concept: Rover under firmware with one rule 10 finding, at dog.breed, naming
 *       goldenRetriever, and no other rule 10 finding; with dog: Rover, the same
 *   FI6 graph describe-node of Rover: its dog concept doesn't fit, a problem at dog.breed from rule 10
 *   FI7 rules check-brain, enumerated-value-allowed alone, every page: one violation, Rover at dog.breed, its way on
 *       naming a firmware release and not-a-source-value's sentence; the 22 set-link nodes counted no-json; and the
 *       items it listed are the elements of graph, property, relationship and dog, none of word's alone (review 1,
 *       finding 6)
 *   FI8 graph batch: a relationship type an earlier step makes allows a later step's value; reversed, refused at step 0
 *   FI9 graph update-node leaving a value no longer allowed as it was: refused
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, TA, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rule 10 on a fresh install, firmware\'s enumerations');

const RULE = 'enumerated-value-allowed';
const GRAPH_TYPES = ['conceptGraph', 'coreNodesGraph', 'propertyTreeGraph', 'tapestry'];
const ROVER = `39999:${TA}:${F.dtag.childDTag('Rover', `39998:${TA}:dog`)}`;
const post = (id, op, body) => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller: 'owner', body });
const get = (id, op, query) => ({ id, method: 'GET', url: `/api/tapestry/graph/${op}?${new URLSearchParams(query).toString()}`, caller: 'owner' });
const graphFields = (graphType) => ({ graphType, nodes: [], relationshipTypes: [], relationships: [] });
const linkFields = (relationshipType) => ({ nodeFrom: 'a', relationshipType, nodeTo: 'b' });

let FA = null;
const firmwareDir = () => { if (!FA) FA = F.copyFirmware({}, { label: 'fi-fw-' }); return FA; };

/** FRESH and the calls over it → { s1, env, header(slug), two, three, s2 } */
let FRESH = null;
function fresh() {
  if (FRESH) return FRESH;
  F.needDecl();
  const one = F.runSeed({ firmwareDir: firmwareDir(), requests: [F.seed('seed', 'owner')], label: 'fi-fresh-' });
  F.data(one, 'seed');
  const s1 = one.state();
  const keyOf = (address) => { const n = F.nodesAt(s1, address)[0]; assert(n && n.props.tapestryKey, `setup: FRESH holds ${address}`); return n.props.tapestryKey; };
  const header = (slug) => keyOf(`39998:${TA}:${slug}`);
  const rover = keyOf(ROVER);
  const two = F.runSeed({
    state: s1, firmwareDir: firmwareDir(), label: 'fi-calls-',
    requests: [
      get('misfits', 'list-misfits', { limit: '200' }),
      get('misfitsDog', 'list-misfits', { concept: header('dog'), limit: '200' }),
      get('rover', 'describe-node', { node: rover }),
      post('fooGraph', 'create-element', { concept: header('graph'), name: 'Foo Graph', fields: graphFields('fooGraph') }),
      post('notAType', 'create-element', { concept: header('relationship'), name: 'Bad Link', fields: linkFields('NOT_A_TYPE') }),
      post('tapestryGraph', 'create-element', { concept: header('graph'), name: 'Tapestry Graph', fields: graphFields('tapestry') }),
      post('superset', 'create-element', { concept: header('relationship'), name: 'Superset Link', fields: linkFields('IS_A_SUPERSET_OF') }),
      post('mentors1', 'create-element', { concept: header('relationship'), name: 'Mentor Link', fields: linkFields('MENTORS') }),
      post('mentorsType', 'create-element', { concept: header('relationship-type'), name: 'mentors', fields: { alias: 'MENTORS' } }),
      post('mentors2', 'create-element', { concept: header('relationship'), name: 'Mentor Link', fields: linkFields('MENTORS') }),
    ],
  });
  const s2 = two.state();
  const madeKey = (id) => { const r = two.req(id); return r.status === 200 && r.body && r.body.data && r.body.data.element ? r.body.data.element.tapestryKey : null; };
  const node = madeKey('tapestryGraph');
  const mentorsType = madeKey('mentorsType');
  const mentorLink = madeKey('mentors2');
  const three = node && mentorsType && mentorLink ? F.runSeed({
    state: s2, firmwareDir: firmwareDir(), label: 'fi-tolerate-',
    requests: [
      post('tolerate', 'add-to-concept', { node, concept: header('relationship'), fields: { slug: 'tapestry-graph', ...linkFields('NOT_A_TYPE') }, tolerate: true }),
      // The test plan's edge case 4: a batch whose first step makes the relationship type a later step names.
      post('batch', 'batch', { steps: [
        { op: 'create-element', inputs: { concept: header('relationship-type'), name: 'coaches', fields: { alias: 'COACHES' } } },
        { op: 'create-element', inputs: { concept: header('relationship'), name: 'Coach Link', fields: linkFields('COACHES') } },
      ] }),
      post('batchReversed', 'batch', { steps: [
        { op: 'create-element', inputs: { concept: header('relationship'), name: 'Guide Link', fields: linkFields('GUIDES') } },
        { op: 'create-element', inputs: { concept: header('relationship-type'), name: 'guides', fields: { alias: 'GUIDES' } } },
      ] }),
      // Edge case 5: mentors' alias becomes ADVISES, then Mentor Link changes another field.
      post('unmentor', 'update-node', { node: mentorsType, fields: { alias: 'ADVISES' } }),
      post('stale', 'update-node', { node: mentorLink, description: 'a mentor and a mentee' }),
    ],
  }) : null;
  FRESH = { s1, s2, env: one.env, file: one.file, header, rover, two, three, node, mentorLink };
  return FRESH;
}

/** The refusal of `id`, asserted 400 value-not-allowed from rule 10. */
function refusedByRule10(run1, id) {
  const r = run1.req(id);
  assert(r.status === 400 && r.body && r.body.success === false && r.body.code === 'value-not-allowed' && r.body.rule === RULE, `${id} is refused 400 value-not-allowed by ${RULE}; got ${r.status} ${show(r.body).slice(0, 700)}`);
  return { ...r.body, message: r.body.error };
}
/** Whether a state holds a live node named `name`. */
const holdsNamed = (s, name) => F.live(s).some((n) => n.props.name === name || n.props.tapestryValue === name);
/** The nodes the class thread of the concept keyed by `slug` holds as elements, in state `s`, by eid. */
function elementsOfConcept(s, slug) {
  const h = F.nodesAt(s, `39998:${TA}:${slug}`)[0];
  assert(h, `setup: the state holds ${slug}'s header`);
  const sups = s.rels.filter((r) => r.from === h.eid && r.type === 'IS_THE_CONCEPT_FOR').map((r) => r.to);
  const seen = new Set(sups);
  const todo = [...sups];
  const out = new Set();
  while (todo.length) {
    const at = todo.pop();
    for (const r of s.rels.filter((x) => x.from === at)) {
      if (r.type === 'HAS_ELEMENT') out.add(r.to);
      if (r.type === 'IS_A_SUPERSET_OF' && !seen.has(r.to)) { seen.add(r.to); todo.push(r.to); }
    }
  }
  return out;
}
/** The concepts a fresh install's firmware-form links make enumerated, word's link into word.wordTypes aside. */
const ENUMERATED = ['graph', 'property', 'relationship', 'dog'];
/** Rule 10's findings in a list-misfits element. */
const tenOf = (e) => (e.findings || []).filter((f) => f.rule === RULE);

test('FI1 [AC1]: a graph whose graphType is fooGraph, and a relationship whose relationshipType is NOT_A_TYPE: each refused 400 value-not-allowed by rule 10, naming the field, the source and its sourcePath; nothing made', async () => {
  const { two, s1, s2 } = fresh();
  const g = refusedByRule10(two, 'fooGraph');
  for (const part of ['graph.graphType', '"fooGraph"', 'graph type', 'conceptHeader.oKeys.singular', 'Nothing changed.']) {
    assert(String(g.message).includes(part), `the graph's refusal names ${part}; got ${show(g.message)}`);
  }
  assert(GRAPH_TYPES.every((t) => String(g.message).includes(t)), `it lists the four graph types; got ${show(g.message)}`);
  const r = refusedByRule10(two, 'notAType');
  for (const part of ['relationship.relationshipType', '"NOT_A_TYPE"', 'relationship type', 'relationshipType.alias']) {
    assert(String(r.message).includes(part), `the relationship's refusal names ${part}; got ${show(r.message)}`);
  }
  assert(!holdsNamed(s2, 'Foo Graph') && !holdsNamed(s2, 'Bad Link'), 'no node was made for either');
  const entries = (s) => s.nodes.filter((n) => n.labels.includes('GraphChange')).length;
  const madeByTwo = ['tapestryGraph', 'superset', 'mentorsType', 'mentors2'].filter((id) => two.req(id).status === 200).length;
  assert(entries(s2) - entries(s1) === madeByTwo, `no change entry for either refusal: one for each of the ${madeByTwo} calls that made something; got ${entries(s2) - entries(s1)}`);
});

test('FI2 [AC2]: graphType tapestry and relationshipType IS_A_SUPERSET_OF pass rule 10', async () => {
  const { two } = fresh();
  for (const id of ['tapestryGraph', 'superset']) {
    const d = F.data(two, id);
    assert(d.outcome === 'created', `${id} is made; got ${show(d).slice(0, 400)}`);
  }
});

test('FI3 [AC2, AC3]: relationshipType MENTORS is refused, then made once a relationship type whose alias is MENTORS is made', async () => {
  const { two } = fresh();
  const first = refusedByRule10(two, 'mentors1');
  assert(String(first.message).includes('"MENTORS"'), `the refusal names MENTORS; got ${show(first.message)}`);
  assert(F.data(two, 'mentorsType').outcome === 'created', 'the relationship type mentors is made');
  assert(F.data(two, 'mentors2').outcome === 'created', 'the relationship Mentor Link is then made, with no other call');
});

test('FI4 [AC6]: graph add-to-concept of an own node to relationship with NOT_A_TYPE and tolerate: added, one tolerated rule 10 finding at relationship.relationshipType, a misfit-tolerated change', async () => {
  const { three, node } = fresh();
  assert(three && node, 'setup: FI2 made the graph element the call adds');
  const d = F.data(three, 'tolerate');
  assert(d.outcome === 'added', `the node is added; got ${show(d).slice(0, 500)}`);
  const ten = (d.tolerated || []).filter((t) => t.rule === RULE);
  assert(ten.length === 1 && ten[0].code === 'value-not-allowed' && ten[0].problems.length === 1 && ten[0].problems[0].path === 'relationship.relationshipType', `one tolerated finding of rule 10 at relationship.relationshipType; got ${show(d.tolerated)}`);
  assert(!/Nothing changed\./.test(ten[0].message), `its words drop "Nothing changed."; got ${show(ten[0].message)}`);
  const changes = (d.change && Array.isArray(d.change.changes)) ? d.change.changes : [];
  const tolerated = changes.filter((x) => x.change === 'misfit-tolerated' && x.rule === RULE);
  assert(tolerated.length === 1 && tolerated[0].problems.length === 1 && tolerated[0].problems[0].path === 'relationship.relationshipType', `the change entry holds one misfit-tolerated change of rule 10; got ${show(changes.map((x) => [x.change, x.rule]))}`);
});

test('FI5 [AC7; Rulings, item 2]: graph list-misfits on a fresh install: Rover under firmware with one rule 10 finding, at dog.breed, naming goldenRetriever; no other rule 10 finding; with dog, the same', async () => {
  const { two, rover } = fresh();
  const all = two.req('misfits');
  assert(all.status === 200 && all.body.data && all.body.data.firmware, `list-misfits answers; got ${all.status} ${show(all.body).slice(0, 400)}`);
  const d = all.body.data;
  assert(d.cursor === null, `one call lists the whole graph; got ${show(d.cursor)}`);
  const withTen = d.firmware.elements.filter((e) => tenOf(e).length);
  assert(withTen.length === 1 && withTen[0].tapestryKey === rover, `under firmware, Rover alone has a rule 10 finding; got ${show(withTen.map((e) => [e.name, e.tapestryKey]))}`);
  const f = tenOf(withTen[0]);
  assert(f.length === 1 && f[0].problems.length === 1 && f[0].problems[0].path === 'dog.breed' && /goldenRetriever/.test(f[0].message), `one finding at dog.breed naming goldenRetriever; got ${show(f)}`);
  assert(!d.elements.some((e) => tenOf(e).length), `the top-level list holds no rule 10 finding; got ${show(d.elements.filter((e) => tenOf(e).length).map((e) => e.name))}`);
  const dog = two.req('misfitsDog');
  assert(dog.status === 200 && dog.body.data, `list-misfits of dog answers; got ${dog.status} ${show(dog.body).slice(0, 400)}`);
  const listed = [...(dog.body.data.elements || []), ...((dog.body.data.firmware && dog.body.data.firmware.elements) || [])];
  const r = listed.find((e) => e.tapestryKey === rover);
  assert(r && tenOf(r).length === 1 && tenOf(r)[0].problems[0].path === 'dog.breed', `with dog, Rover and the same finding; got ${show(listed.map((e) => [e.name, tenOf(e).length]))}`);
});

test('FI6 [AC7]: graph describe-node of Rover: its dog concept doesn\'t fit, a problem at dog.breed from rule 10', async () => {
  const { two } = fresh();
  const r = two.req('rover');
  assert(r.status === 200 && r.body.data, `describe-node answers; got ${r.status} ${show(r.body).slice(0, 400)}`);
  const text = show(r.body.data);
  const concepts = r.body.data.concepts || (r.body.data.node && r.body.data.node.concepts) || [];
  const dog = (Array.isArray(concepts) ? concepts : []).find((c) => c && (c.key === 'dog' || /dog/.test(String(c.name))));
  assert(dog, `Rover's concepts name dog; got ${text.slice(0, 800)}`);
  assert(dog.fits === false, `dog: fits false; got ${show(dog).slice(0, 600)}`);
  // describe-node's problems name no rule: rule 10's message is the one that says a link doesn't allow a value.
  const breed = (dog.problems || []).filter((p) => p.path === 'dog.breed');
  assert(breed.length === 1 && /its link doesn't allow/.test(breed[0].message) && /goldenRetriever/.test(breed[0].message), `one problem at dog.breed, rule 10's, naming goldenRetriever; got ${show(dog.problems).slice(0, 800)}`);
});

test('FI7 [AC8; Rulings, item 2]: rules check-brain, enumerated-value-allowed alone, every page: one violation, Rover at dog.breed, a way on naming a firmware release and not-a-source-value; the 22 set-link nodes counted no-json', async () => {
  const { file, env, rover } = fresh();
  const dir = tmp('fi-brain-');
  const outFile = path.join(dir, 'out.json');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    const E = require(ROOT + '/test/helpers/cypherEngine.js');
    const G = require(ROOT + '/test/helpers/graphFake.js');
    const state = G.readState(${JSON.stringify(file)});
    const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
    const read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : E.run(state, q, p || {}, { write: false }).rows);
    Object.assign(require(ROOT + '/src/operations/graph.js'), { read });
    const I = require(ROOT + '/src/operations/index.js');
    const op = I.findOperation('rules', 'check-brain');
    const violations = [];
    let cursor;
    let last = null;
    let calls = 0;
    do {
      const input = { scope: 'graph', rules: [${JSON.stringify(RULE)}], limit: 200, ...(cursor ? { cursor } : {}) };
      const r = await I.callOperation(op, input, { via: 'cli', caller: { role: 'owner', pubkey: ${JSON.stringify(OWNER)} } }, { source: 'body' });
      if (r.status !== 200) throw new Error('rules check-brain answered ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 400));
      last = r.body.data;
      calls += 1;
      violations.push(...last.violations);
      cursor = last.cursor;
    } while (cursor && calls < 500);
    out.check = { violations, rules: last.rules, notJudged: last.notJudged, found: last.found, judged: last.judged, cursor };
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env, timeout: 600000, maxBuffer: 256 * 1024 * 1024 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out && !out.error, `the child answered; got ${out ? String(out.error).slice(0, 800) : String(child.stderr).slice(-600)}`);
  const c = out.check;
  assert(show(c.rules) === show([RULE]) && !c.cursor, `${RULE} ran alone, to its last page; got ${show(c.rules)}`);
  assert(c.violations.length === 1 && c.found === 1, `one violation; got ${show(c.violations.map((v) => [v.node && v.node.name, v.key, v.reasons]))}`);
  const v = c.violations[0];
  assert(v.node && v.node.tapestryKey === rover && v.key === 'dog.breed' && v.code === 'value-not-allowed', `Rover, at dog.breed, value-not-allowed; got ${show(v).slice(0, 600)}`);
  // The answer's violations carry no reasons: the message and the way on say which, not-a-source-value's sentence.
  assert(/"goldenRetriever" isn't a value any element of dog breed gives/.test(v.message), `its message says no element of dog breed gives goldenRetriever; got ${show(v.message)}`);
  assert(v.choice && /firmware release/.test(v.choice.wayOn) && /A value no element of the source gives/.test(v.choice.wayOn), `a way on naming a firmware release, and not-a-source-value's sentence; got ${show(v.choice)}`);
  const noJson = (c.notJudged || []).filter((x) => x.rule === RULE && x.why === 'no-json');
  assert(noJson.length === 1 && noJson[0].count === 22, `the 22 set-link nodes counted no-json; got ${show(c.notJudged)}`);
  // Review 1, finding 6: the scan lists the elements of the four enumerated concepts and no node word alone reaches.
  const { s1 } = fresh();
  const scanned = new Set(ENUMERATED.flatMap((slug) => [...elementsOfConcept(s1, slug)]));
  assert(elementsOfConcept(s1, 'word').size > scanned.size, `setup: word reaches more nodes than the four; got ${elementsOfConcept(s1, 'word').size} and ${scanned.size}`);
  const unjudged = (c.notJudged || []).filter((x) => x.rule === RULE && x.why !== 'no-key').reduce((n, x) => n + x.count, 0);
  assert(c.judged + unjudged === scanned.size, `the check listed the ${scanned.size} elements of ${ENUMERATED.join(', ')}, none of word's alone: judged plus not judged; got ${c.judged} and ${unjudged}`);
});

test('FI8 [test plan, edge case 4]: in a graph batch, an element an earlier step made gives a value to a later step; a step whose value a later step would give is refused, and nothing is written', async () => {
  const { three } = fresh();
  assert(three, 'setup: the third run ran');
  const d = F.data(three, 'batch');
  assert(Array.isArray(d.steps) && d.steps.length === 2, `both steps ran; got ${show(d).slice(0, 500)}`);
  const r = refusedByRule10(three, 'batchReversed');
  assert(r.step && r.step.index === 0 && /"GUIDES"/.test(r.message), `the reversed batch is refused at step 0, naming GUIDES; got ${show({ step: r.step, message: r.message })}`);
  assert(!holdsNamed(three.state(), 'Guide Link') && !holdsNamed(three.state(), 'guides'), 'nothing of the reversed batch was written');
});

test('FI9 [test plan, edge case 5]: graph update-node that leaves relationship.relationshipType as it was, holding a value no element gives now, is refused', async () => {
  const { three } = fresh();
  assert(three, 'setup: the third run ran');
  const gone = three.req('unmentor');
  assert(gone.status === 200, `setup: mentors' alias becomes ADVISES; got ${gone.status} ${show(gone.body).slice(0, 400)}`);
  const r = refusedByRule10(three, 'stale');
  assert(/relationship\.relationshipType/.test(r.message) && /"MENTORS"/.test(r.message), `the refusal names the field and MENTORS; got ${show(r.message)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
