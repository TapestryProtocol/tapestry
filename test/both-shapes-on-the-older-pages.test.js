'use strict';
/**
 * Both shapes of the primary property's link are read, by the older routes and pages and by the Explorer's own code.
 *   Story: engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0139-both-shapes-of-the-primary-propertys-link-are-read.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.test-plan.md
 *
 * Stack-free. The real handlers run in a child process (test/helpers/olderPagesChild.js) over the scene of
 * test/helpers/primaryPropertyShapes.js, its concepts' nodes given the label and id a letter gives, since these routes
 * read letters only. A write lands in the test's own graph; an event is recorded, never sent.
 *
 *   OP1  [AC1, AC3] the routes the older pages read (summaries, core nodes, the export set) answer alike in each shape
 *   OP2  [AC2] so do the audit's routes; none reports the new shape, and a primary property on something else is reported
 *   OP3  [AC2] and the hygiene check
 *   OP4  [AC4] the older routes that write do the same in each shape, and keep the shape
 *   OP5  [AC4, Decision 2] the two that rebuild a graph node's JSON say the link the graph has
 *   OP5b json and skeleton write the property tree graph's JSON with the link the graph has
 *   OP6  [Decision 5] POST /api/normalize/skeleton doesn't make a second primary property when the JSON Schema was lost
 *   OP7  [AC3] a concept's picture draws the links the graph has
 *   OP8  [AC3] and the property tree's
 *   OP9  [AC3] the relationship's sentence names the concept when the link ends at its JSON Schema
 *   OP10 [AC1-AC3, Decision 1] the sweep: no query pattern names the relationship outside the one module but for the
 *        writers listed here
 *   OP11 [Decision 1] that module requires nothing, so the UI can import it
 *   OP12 [AC13] the BIBLE and the rulebook say both shapes are read, today's is made, and the new one is coming
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('./helpers/graphOpsSuite');
const W = require('./helpers/wordPropertyFixtures');
const P = require('./helpers/primaryPropertyShapes');
const { literals } = require('./helpers/cypherSites');

const { ROOT, TA, assert, show } = S;
const { test, run } = S.makeSuite('both shapes of the primary property\'s link on the older pages (story graph-operations-first-slice #139)');
const ADR = 'ADR graph-operations-first-slice/0139';
const short = (x, n = 600) => String(show(x)).slice(0, n);
const once = (fn) => { let p = null; return () => (p = p || fn()); };
const FERRET = `39998:${TA}:ferret`;

// ── the routes ──

/** Give every node of the scene's own concepts what a letter gives it. */
function letters(state) {
  for (const n of state.nodes) {
    if (n.labels.includes('NostrEventTag') || n.labels.includes('NostrEvent') || n.labels.includes('GraphChange') || !String(n.props.uuid).includes(TA)) continue;
    n.labels.push('NostrEvent');
    n.props.id = `${'0'.repeat(48)}${String(n.eid).padStart(16, '0')}`;
  }
}
const lettered = (shape, more = null) => P.inShape(shape, (state, s) => { if (more) more(state, s); letters(state); });
function call(w, calls) {
  const file = `${w.dir}/routes.json`;
  fs.writeFileSync(file, JSON.stringify({ scenarios: [{ graphFake: { stateFile: w.file } }], taPrivkey: '22'.repeat(32), taPubkey: TA, calls }));
  const c = spawnSync(process.execPath, [path.join(ROOT, 'test/helpers/olderPagesChild.js'), file], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(w.dir), timeout: 110000, maxBuffer: 128 * 1024 * 1024 });
  const at = (c.stdout || '').lastIndexOf('@@RESULT@@');
  assert(at >= 0, `the routes' child answered; got ${String(c.stderr).slice(-800)}`);
  return JSON.parse(c.stdout.slice(at + 10));
}
const route = (module, register, method, p, more = {}) => ({ module, register, method, path: p, ...more });
const AUDIT = (p, query = {}) => route('src/api/audit', 'registerAuditRoutes', 'GET', `/api/audit/${p}`, { query });
const NORMALIZE = (p, body) => route('src/api/normalize', 'registerNormalizeRoutes', 'POST', `/api/normalize/${p}`, { body });
const READS = {
  summaries: route('src/api/concept-graph', 'registerConceptGraphRoutes', 'GET', '/api/concept-graph/summaries'),
  'core nodes': route('src/api/concept-graph', 'registerConceptGraphRoutes', 'GET', '/api/concept-graph/node/:handle/core-nodes', { params: { handle: FERRET } }),
  'export set': { module: 'src/api/concept/exportSet', handler: 'handleConceptExportSet', method: 'GET', params: { handle: FERRET } },
};
const AUDITS = { wiring: AUDIT('wiring'), concept: AUDIT('concept', { concept: 'ferret' }), 'concepts summary': AUDIT('concepts-summary'), skeletons: AUDIT('skeletons'), health: AUDIT('health') };
/** What each call answers in a shape: { name: answer }, and the ids the export set asks the relay for. */
const readIn = Object.fromEntries(P.SHAPES.map((shape) => [shape, once(() => {
  const all = { ...READS, ...AUDITS };
  const r = call(lettered(shape), Object.values(all));
  return { ...Object.fromEntries(Object.keys(all).map((k, i) => [k, r.results[i]])), scans: r.scans.map((x) => (x.match(/[0-9a-f]{64}/g) || []).sort()) };
})]));
const sorted = (x) => (Array.isArray(x) ? x.map(sorted).sort((a, b) => (show(a) < show(b) ? -1 : 1)) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
function firstDifference(a, b) { const [x, y] = [a, b].map((v) => show(sorted(v))); let i = 0; while (i < x.length && x[i] === y[i]) i += 1; return `today …${x.slice(Math.max(0, i - 90), i + 130)}, here …${y.slice(Math.max(0, i - 90), i + 130)}`; }
function alike(what, a, b) { assert(show(sorted(a)) === show(sorted(b)), `${what}: as in today's shape; ${firstDifference(a, b)}`); }
/** An answer without what the shape itself makes different: the two graph nodes' JSON, which says the link the graph has, and the count of links. */
const apart = (x) => (Array.isArray(x) ? x.map(apart) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, ['coreGraph', 'ptGraph'].includes(k) && v && v.json ? { ...v, json: null } : k === 'stats' && v ? { ...v, relationships: null } : apart(v)])) : x);
const worked = (what, r) => assert(r && !r.error && r.status === 200 && r.body && r.body.success !== false, `${what}: the setup: the route answers; got ${short(r)}`);

test('OP1 [AC1, AC3]: the routes the older pages read answer alike in each shape', () => {
  const today = readIn.today();
  for (const k of Object.keys(READS)) worked(`OP1 ${k}`, today[k]);
  assert(show(today['core nodes'].body).includes('ferret-primary-property'), `OP1: the setup: the core nodes name the primary property; got ${short(today['core nodes'].body)}`);
  assert(today.scans.length === 1 && today.scans[0].length > 8, `OP1: the setup: the export set asks for the concept's letters; got ${short(today.scans)}`);
  for (const shape of ['new', 'both']) {
    const here = readIn[shape]();
    for (const k of Object.keys(READS)) alike(`OP1 ${shape}, ${k}`, apart(today[k]), apart(here[k]));
    alike(`OP1 ${shape}, the letters the export set asks for`, today.scans, here.scans);
  }
});

test('OP2 [AC2]: the audit reports nothing because of the shape, and still reports a primary property on something else', () => {
  const today = readIn.today();
  for (const k of Object.keys(AUDITS)) worked(`OP2 ${k}`, today[k]);
  const s = P.scene();
  const other = `39999:${TA}:breed-superset`;
  assert(!show(today.wiring.body).includes('ferret'), `OP2: the setup: today's shape has no wiring fault at ferret; got ${short(today.wiring.body)}`);
  for (const shape of ['new', 'both']) for (const k of Object.keys(AUDITS)) alike(`OP2 ${shape}, ${k}`, apart(today[k].body), apart(readIn[shape]()[k].body));
  const wrong = lettered('new', (state) => state.rels.push({ eid: state.nextEid++, type: P.PRIMARY, from: P.byKey(state, s.ferret.primaryProperty).eid, to: P.byKey(state, s.breed.superset).eid, props: {} }));
  const r = call(wrong, [AUDITS.wiring, AUDITS.concept]).results;
  const rule = r[0].body.data.find((x) => /IS_THE_PRIMARY_PROPERTY_FOR/.test(x.rule));
  const was = today.wiring.body.data.find((x) => /IS_THE_PRIMARY_PROPERTY_FOR/.test(x.rule));
  assert(rule.count === was.count + 1, `OP2: one that points at a superset is one more wiring fault; got ${short(rule)}`);
  assert(show(r[1].body).includes(other), `OP2: and the concept's own audit names it; got ${short(r[1].body, 1500)}`);
});

test('OP3 [AC2]: the hygiene check finds the same in each shape', () => {
  const HYGIENE = route('src/api/brain', 'registerBrainRoutes', 'GET', '/api/brain/hygiene');
  const s = P.scene();
  const made = P.inShape('today');
  const goal = W.run(made, [W.post('g', 'create-concept', { name: 'tapestry owner goal' })], { real: false }).data('g').concept.nodes;
  assert(goal && s, 'OP3: the setup: the concept the check looks at');
  const got = Object.fromEntries(P.SHAPES.map((shape) => [shape, call(W.start({ from: made, label: 'shapes-goal-', edit: (state) => { P.relink(state, goal, shape); letters(state); } }), [HYGIENE]).results[0]]));
  worked('OP3', got.today);
  assert(got.today.body.checked.some((c) => c.concept === 'tapestry-owner-goal' && c.present), `OP3: the setup: that concept is checked; got ${short(got.today.body)}`);
  for (const shape of ['new', 'both']) alike(`OP3 ${shape}`, got.today.body, got[shape].body);
});

// ── the older writes ──

const WRITES = {
  'skeleton, whole': NORMALIZE('skeleton', { concept: 'ferret' }),
  'create-property': NORMALIZE('create-property', { concept: 'ferret', name: 'weight', type: 'number' }),
  'enumerate, making the property': NORMALIZE('enumerate', { enumeratingConcept: 'breed', property: 'cousin', targetConcept: 'ferret', createProperty: true }),
  'save-schema': NORMALIZE('save-schema', { concept: 'ferret', schema: { type: 'object', required: ['ferret'], properties: { ferret: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, coat: { type: 'object' } } } } } }),
  'reconcile-primary-property': NORMALIZE('reconcile-primary-property', { concept: 'ferret' }),
  'generate-json-schema': route('src/api/property', 'registerPropertyRoutes', 'POST', '/api/property/generate-json-schema', { body: { concept: 'ferret' } }),
};
const CORE = { json: NORMALIZE('json', { concept: 'ferret', node: 'core-graph' }) };
/** generate-property-tree runs over a graph of its own, since it writes the tree graph's JSON that create-property wrote. */
const TREE = { 'generate-property-tree': NORMALIZE('generate-property-tree', { concept: 'ferret' }) };
/** migrate-primary-property-ztags signs a letter for each concept's primary property, so its graph keeps ferret's link alone. */
const MIGRATE = { 'migrate-primary-property-ztags': NORMALIZE('migrate-primary-property-ztags', {}) };
const onlyFerrets = (state, s) => { const { eid } = P.byKey(state, s.ferret.primaryProperty); state.rels = state.rels.filter((r) => r.type !== P.PRIMARY || r.from === eid); };
const EACH = [...Object.keys(WRITES), ...Object.keys(CORE), ...Object.keys(TREE), ...Object.keys(MIGRATE)];
const wrote = Object.fromEntries(P.SHAPES.map((shape) => [shape, once(() => {
  const all = { ...WRITES, ...CORE };
  const w = lettered(shape);
  const r = call(w, Object.values(all));
  return { ...Object.fromEntries(Object.keys(all).map((k, i) => [k, r.results[i]])), 'generate-property-tree': call(lettered(shape), Object.values(TREE)).results[0], 'migrate-primary-property-ztags': call(lettered(shape, onlyFerrets), Object.values(MIGRATE)).results[0], state: W.stateOf(w) };
})]));
const settled = (x) => JSON.parse(show(x).replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, '<key>').replace(/"(id|sig)":"[0-9a-f]+"/g, '"$1":""').replace(/\b1[789]\d{8}(\d{3})?\b/g, '0'));

test('OP4 [AC4]: the older routes that write do the same in each shape, and keep it', () => {
  const today = wrote.today();
  const s = P.scene();
  for (const k of EACH) worked(`OP4 ${k}`, today[k]);
  assert(today['migrate-primary-property-ztags'].body.migrated.length && today['migrate-primary-property-ztags'].body.migrated.every((m) => m.uuid === `39999:${TA}:ferret-primary-property`), `OP4: the setup: ferret's primary property, and no other, is migrated; got ${short(today['migrate-primary-property-ztags'])}`);
  for (const shape of ['new', 'both']) {
    const here = wrote[shape]();
    for (const k of EACH) alike(`OP4 ${shape}, ${k}`, settled(today[k]), settled(here[k]));
    assert(show(P.linksOf(here.state, s.ferret)) === show(P.LINKS[shape]), `OP4 ${shape}: ferret keeps the links ${show(P.LINKS[shape])}; got ${show(P.linksOf(here.state, s.ferret))}`);
    const under = (state) => Object.keys(W.childrenOf(state, s.ferret.primaryProperty)).sort();
    assert(show(under(here.state)) === show(under(today.state)), `OP4 ${shape}: the same properties under the primary property, ${show(under(today.state))}; got ${show(under(here.state))}`);
  }
});

test('OP5 [AC4, Decision 2]: the two that rebuild a graph node\'s JSON say the link the graph has', () => {
  const s = P.scene();
  for (const [shape, tree, core] of [['today', P.MEMBER, FERRET], ['new', P.PRIMARY, `39999:${TA}:ferret-schema`]]) {
    const { state } = wrote[shape]();
    const edges = (key) => {
      const { graph } = JSON.parse(P.jsonTag(state, key).props.value);
      const at = (slug) => { const n = graph.nodes.find((x) => x.slug === slug); return n ? n.uuid : slug; };
      return graph.relationships.map((r) => ({ from: at(r.nodeFrom.slug), type: r.relationshipType.slug, to: at(r.nodeTo.slug) })).filter((r) => r.from === `39999:${TA}:ferret-primary-property`);
    };
    const [t, c] = [edges(s.ferret.propertyTreeGraph), edges(s.ferret.coreNodesGraph)];
    assert(t.length === 1 && t[0].type === tree && t[0].to === `39999:${TA}:ferret-schema`, `OP5 ${shape} (${ADR} Decision 2): create-property writes ${tree} to the JSON Schema; got ${show(t)}`);
    assert(c.length === 1 && c[0].type === P.PRIMARY && c[0].to === core, `OP5 ${shape} (${ADR} Decision 2): json writes ${P.PRIMARY} to ${core}; got ${show(c)}`);
  }
});

/** ferret without its property tree graph node. */
const noTree = (state, s) => {
  const { eid } = P.byKey(state, s.ferret.propertyTreeGraph);
  const gone = new Set([eid, ...state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === eid).map((r) => r.to)]);
  state.nodes = state.nodes.filter((n) => !gone.has(n.eid));
  state.rels = state.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
};
test('OP5b [AC4, Decision 2]: json and skeleton write the property tree graph with the link the graph has', () => {
  for (const [what, ask, change] of [
    ['json, every node', NORMALIZE('json', { concept: 'ferret' }), null],
    ['json, that one', NORMALIZE('json', { concept: 'ferret', node: 'property-graph' }), null],
    ['skeleton, that node missing', NORMALIZE('skeleton', { concept: 'ferret' }), noTree],
  ]) for (const [shape, type] of [['today', P.MEMBER], ['new', P.PRIMARY], ['both', P.MEMBER]]) {
    const w = lettered(shape, change);
    const r = call(w, [ask]);
    worked(`OP5b ${shape}, ${what}`, r.results[0]);
    const node = W.stateOf(w).nodes.find((n) => String(n.props.uuid).endsWith(':ferret-property-tree-graph'));
    assert(node && r.published.length, `OP5b ${shape}, ${what}: the setup: the property tree graph is written; got ${short(r.results[0])}`);
    const { graph } = JSON.parse(r.published.findLast((e) => e.tags.some((t) => t[0] === 'd' && t[1] === 'ferret-property-tree-graph')).tags.find((t) => t[0] === 'json')[1]);
    const own = graph.relationships.filter((x) => x.nodeFrom.slug.startsWith('primary-property-')).map((x) => `${x.relationshipType.slug} ${x.nodeTo.slug}`);
    assert(show(own) === show([`${type} json-schema-for-the-concept-of-ferrets`]), `OP5b ${shape}, ${what} (${ADR} Decision 2): it says ${type}; got ${show(own)}`);
    assert(graph.relationshipTypes.some((t) => t.slug === type), `OP5b ${shape}, ${what}: and lists that type; got ${show(graph.relationshipTypes)}`);
  }
});

test('OP6 [Decision 5]: skeleton doesn\'t make a second primary property when the JSON Schema was lost, and names the one it found', () => {
  const s = P.scene();
  const w = lettered('new', (state) => P.loseSchema(state, s.ferret));
  const primaries = (state) => state.nodes.filter((n) => n.labels.includes('Property') && /:ferret-primary-property$/.test(String(n.props.uuid))).length;
  assert(primaries(W.stateOf(w)) === 1, 'OP6: the setup: one, cut off');
  const r = call(w, [NORMALIZE('skeleton', { concept: 'ferret' })]);
  worked('OP6', r.results[0]);
  const { body } = r.results[0];
  const made = r.published.filter((e) => (e.tags.find((t) => t[0] === 'd') || [])[1] === 'ferret-primary-property');
  assert(primaries(W.stateOf(w)) === 1 && !made.length, `OP6 (${ADR} Decision 5): no second one is made; got ${primaries(W.stateOf(w))} and ${made.length} events`);
  assert(show(body).includes(`39999:${TA}:ferret-primary-property`), `OP6 (${ADR} Decision 5): the answer names the one it found; got ${short(body, 1500)}`);
  assert(W.stateOf(w).nodes.some((n) => n.labels.includes('JSONSchema') && /:ferret-schema$/.test(String(n.props.uuid))), `OP6: the JSON Schema is made again; got ${short(body, 1500)}`);
  // Called again, with the JSON Schema back: still no second one, and it is still named.
  const again = call(w, [NORMALIZE('skeleton', { concept: 'ferret' })]);
  worked('OP6 again', again.results[0]);
  assert(primaries(W.stateOf(w)) === 1 && !again.published.length && show(again.results[0].body).includes(`39999:${TA}:ferret-primary-property`), `OP6 again: nothing is made, and it is named; got ${short(again.results[0].body, 1500)}`);
});

// ── the Explorer's code ──

const row = (key, name, more = {}) => ({ tapestryKey: key, name, ...more });
const [H, JS, PP, COAT] = ['header', 'schema', 'primary', 'coat'];
/** list-properties' rows for a concept in a shape, as ADR 0139 Decision 3 says. */
const rowsIn = (shape) => [
  row(PP, 'primary property for ferret', { primary: true, parents: shape === 'new' ? [] : [row(JS, 'JSON schema')], primaryFor: { today: [row(H, 'ferret')], new: [row(JS, 'JSON schema')], both: [row(H, 'ferret'), row(JS, 'JSON schema')] }[shape], valuesFrom: [] }),
  row(COAT, 'coat', { primary: false, parents: [row(PP, 'primary property for ferret')], valuesFrom: [] }),
];

test('OP7 [AC3, Decision 3]: a concept\'s picture draws the links the graph has', () => {
  const L = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
  const WANT = { today: [`${P.MEMBER} ${PP} ${JS}`, `${P.PRIMARY} ${PP} ${H}`], new: [`${P.PRIMARY} ${PP} ${JS}`], both: [`${P.MEMBER} ${PP} ${JS}`, `${P.PRIMARY} ${PP} ${H}`, `${P.PRIMARY} ${PP} ${JS}`] };
  for (const shape of P.SHAPES) {
    const g = L.buildConceptGraph({
      conceptKey: H, conceptName: 'ferret', sets: [], links: [], elements: [], supplies: [], properties: rowsIn(shape),
      coreNodes: [row(H, 'ferret', { role: 'conceptHeader' }), row(JS, 'JSON schema', { role: 'jsonSchema' }), row(PP, 'primary property for ferret', { role: 'primaryProperty' })],
    });
    const edges = g.edges.filter((e) => e.from === PP).map((e) => `${e.type} ${e.from} ${e.to}`).sort();
    assert(show(edges) === show(WANT[shape]), `OP7 ${shape} (${ADR} Decision 3): the primary property's lines are ${show(WANT[shape])}; got ${show(edges)}`);
    assert(g.nodes.some((n) => n.key === COAT) && g.nodes.find((n) => n.key === PP).kind === 'primary', `OP7 ${shape}: it and the field are drawn; got ${short(g.nodes)}`);
    assert(show(g.left.get(JS)) === show([PP]) && show(g.left.get(PP)) === show([COAT]), `OP7 ${shape}: the primary property stands under the JSON Schema node, coat under it; got ${show([...g.left])}`);
  }
});

test('OP8 [AC3, Decision 3]: the property tree\'s picture draws the JSON Schema node over the primary property in each shape', () => {
  const L = require(path.join(ROOT, 'src/lib/explorerPicture.js'));
  const { WORDS, fill } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
  const drawn = (shape) => {
    const p = L.buildPropertyTree({ properties: rowsIn(shape), conceptKey: H, WORDS, fill });
    assert(p.layout, `OP8 ${shape}: a picture is drawn; got ${short(p)}`);
    const at = p.layout.lines.map((l) => [l.id, l.type]);
    const label = p.layout.labels.map((l) => l.text);
    return { cards: p.layout.cards.map((c) => c.key).sort(), lines: at.length, types: at.map(([, t]) => t).sort(), label };
  };
  const today = drawn('today');
  assert(show(today.cards) === show([COAT, PP, JS].sort()), `OP8: the setup: three cards today; got ${show(today)}`);
  assert(show(today.types) === show(Array(4).fill(P.MEMBER)) && show(today.label) === show([P.MEMBER, P.MEMBER]), `OP8: the setup: two trunks and two lines, each ${P.MEMBER}; got ${show(today)}`);
  assert(show(drawn('both')) === show(today), `OP8 both: the same picture, one line between two cards; got ${show(drawn('both'))}, today ${show(today)}`);
  const fresh = drawn('new');
  assert(show(fresh.cards) === show(today.cards) && fresh.lines === today.lines, `OP8 new: the same cards and lines; got ${show(fresh)}`);
  assert(show(fresh.types) === show([P.MEMBER, P.MEMBER, P.PRIMARY, P.PRIMARY]) && show([...fresh.label].sort()) === show([P.MEMBER, P.PRIMARY]), `OP8 new (${ADR} Decision 3): the primary property's line and its label say ${P.PRIMARY}, coat's ${P.MEMBER}; got ${show(fresh)}`);
});

test('OP9 [AC3, Decision 3]: the relationship\'s sentence names the concept when the link ends at its JSON Schema', () => {
  const L = require(path.join(ROOT, 'src/lib/explorerRelationship.js'));
  const from = { name: 'primary property for ferret', labels: ['Property'], concept: null };
  // Each end as describe-relationship answers it: a header has no concept beside it, a JSON Schema node has its own.
  const header = L.sentenceFor({ type: P.PRIMARY, from, to: { name: 'ferret', address: '39998:x:ferret', labels: ['ConceptHeader', 'ListHeader'], concept: null } });
  const schema = L.sentenceFor({ type: P.PRIMARY, from, to: { name: 'JSON schema for the concept of ferrets', address: '39999:x:ferret-schema', labels: ['JSONSchema', 'ListItem'], concept: { name: 'ferret' } } });
  assert(header && header.fills.concept === 'ferret', `OP9: the setup: it names the concept today; got ${short(header)}`);
  assert(show(schema) === show(header), `OP9 (${ADR} Decision 3): the same sentence at the JSON Schema; got ${short(schema)}`);
});

// ── the sweep ──

/** Who may still write the relationship's name into a query: each a writer of the link, whose shape a later story changes. */
const WRITERS = Object.freeze({
  'src/api/normalize/index.js': 'POST /api/normalize/skeleton and create-concept make today\'s link',
});
const MODULE = 'src/lib/primaryPropertyLink.js';
/** The one page whose query a suite runs as written, so it can't call the module: each pattern it has must be the module's, word for word. */
const WORD_FOR_WORD = Object.freeze({
  'ui/src/pages/concepts/ConceptList.jsx': (L) => [L.up('pp'), L.toSchema('p:Property', 'js', 1)],
});
function sources() {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'dist') walk(rel); } else if (/\.(js|jsx|cjs|mjs)$/.test(e.name)) out.push(rel);
    }
  };
  ['src', 'ui/src'].forEach(walk);
  return out;
}
// The relationship in a pattern, by its name or by any of the names the code gives it.
const NAMED = String.raw`(?:IS_THE_PRIMARY_PROPERTY_FOR|\$\{[^{}]*\b(?:PRIMARY|CORE_NODE_PRIMARY_PROPERTY|PRIMARY_PROPERTY)\b[^{}]*\})`;
const PATTERN = new RegExp(String.raw`\[[^\]\[]*:[^\]\[]*${NAMED}[^\]\[]*\]`);
function patternsIn(rel, text) {
  const found = [];
  for (const l of literals(rel, text)) {
    const body = text.slice(l.start, l.end);
    if (PATTERN.test(body)) found.push({ line: text.slice(0, l.start + body.search(PATTERN)).split('\n').length, write: /\b(MERGE|CREATE)\b/.test(body) });
  }
  return found;
}

test('OP10 [AC1-AC3, Decision 1]: no query pattern names the relationship outside the one module, but in the writers', () => {
  // It sees each way a query names it.
  for (const text of ['`MATCH (p)-[:IS_THE_PRIMARY_PROPERTY_FOR]->(h)`', '`MATCH (h)<-[r:${T.SCHEMA}|${T.PRIMARY}]-(c)`', '`(pp)-[:${REL.CORE_NODE_PRIMARY_PROPERTY}]->(h)`', "'MATCH (a)-[:IS_THE_JSON_SCHEMA_FOR|IS_THE_PRIMARY_PROPERTY_FOR]->(b)'"]) assert(patternsIn('x.js', `const q = ${text};`).length === 1, `OP10: the setup: the sweep sees ${text}`);
  assert(patternsIn('x.js', "const t = ['IS_THE_PRIMARY_PROPERTY_FOR']; // -[:IS_THE_PRIMARY_PROPERTY_FOR]->").length === 0, 'OP10: the setup: a list or a comment is no query');
  const left = [];
  for (const rel of sources()) {
    if (rel === MODULE) continue;
    let text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const pattern of WORD_FOR_WORD[rel] ? WORD_FOR_WORD[rel](require(path.join(ROOT, MODULE))) : []) {
      assert(text.includes(pattern), `OP10: ${rel} holds ${pattern}, as ${MODULE} writes it`);
      text = text.replace(pattern, '');
    }
    const found = patternsIn(rel, text).filter((f) => !(f.write && WRITERS[rel]));
    if (found.length) left.push(`${rel}:${found.map((f) => f.line).join(',')}`);
  }
  assert(!left.length, `OP10 (${ADR} Decision 1): each reader takes its pattern from ${MODULE}; ${left.length} files don't: ${left.join('\n      ')}`);
});

test('OP11 [Decision 1]: the module of patterns requires nothing', () => {
  assert(fs.existsSync(path.join(ROOT, MODULE)), `OP11 (${ADR} Decision 1): ${MODULE} is there`);
  const text = fs.readFileSync(path.join(ROOT, MODULE), 'utf8');
  assert(!/\brequire\s*\(|^\s*import\b/m.test(text), `OP11 (${ADR} Decision 1): it requires nothing, so the UI can import it`);
});

// ── the documents ──

test('OP12 [AC13]: the BIBLE and the rulebook say both shapes are read, today\'s is made, and the new one is coming', () => {
  const section = (file, from, to) => { const text = fs.readFileSync(path.join(ROOT, file), 'utf8'); const a = text.search(from); assert(a >= 0, `OP12: ${file} has ${from}`); const rest = text.slice(a + 5); const b = rest.search(to); return rest.slice(0, b < 0 ? undefined : b); };
  for (const [what, text] of [['BIBLE §6', section('BIBLE.md', /^## 6\./m, /^## 7\./m)], ['rule 11', section('docs/GRAPH_RULES.md', /^## 11\./m, /^## 12\./m)]]) {
    const near = text.split(/\n\s*\n/).filter((p) => p.includes(P.PRIMARY) && /JSON Schema/i.test(p) && /both shapes/i.test(p)).join('\n');
    assert(near, `OP12 ${what}: a paragraph names both shapes of ${P.PRIMARY}`);
    assert(/still (made|make)/i.test(near) || /goes? on being made/i.test(near), `OP12 ${what}: it says today's shape is still the one made; got ${near.slice(0, 500)}`);
    assert(/coming|later story|next stor/i.test(near), `OP12 ${what}: and that the new one is coming; got ${near.slice(0, 500)}`);
  }
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r && r.fail ? 1 : 0));
