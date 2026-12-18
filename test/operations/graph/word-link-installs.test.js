'use strict';
/**
 * A concept's superset goes under word's (R10) on each install route: word's allowed list of wordTypes, which the old
 * install writes into word's schema, is set aside by the fit readers (story graph-operations-first-slice #104; ADR
 * graph-operations-first-slice/0104 Decision 20, the owner's ruling on question 1; review finding 9).
 *
 * Each row is an install the harness builds: lifecycle seed-firmware on an empty graph (seededState), the old install
 * (todayState, whose word schema holds an allowed list of two stand-in values) and lifecycle seed-firmware over the old
 * install (seededOverTodayState). On each, graph create-concept makes lamp, graph create-element makes Anglepoise in
 * lamp, then graph describe-node, graph list-misfits and rules check read it, and the migration word-over-concepts plans
 * over the graph with word's link to lamp's superset cut. A copy of the graph then has word's schema given two more
 * constraints Anglepoise breaks (wordTypes at most one item, slug one of a list) and lamp's schema an allowed list of
 * wordTypes at word's own path, and describe-node and list-misfits read Anglepoise again.
 *
 *   WI1 lifecycle seed-firmware on an empty graph: word waiting in create-element's concepts, fitting in describe-node;
 *       list-misfits names Anglepoise nowhere; the plan reads no allowed list and has no note
 *   WI2 the old install: the same answers as WI1, its list of 2 set aside
 *   WI3 lifecycle seed-firmware over the old install: the same answers as WI1, the old install's list set aside
 *   WI4 on each route, rules check over Anglepoise finds nothing of element-fits-schema: the check declares that rule
 *       no-scan in notRun and refuses it by name not-checkable, and its default rules find no violation of Anglepoise
 *   WI5 on each route, word's schema with wordTypes at most one item and slug one of a list: Anglepoise is a misfit of
 *       word at word.slug and word.wordTypes and nowhere else, in describe-node and in list-misfits by word
 *   WI6 on each route, lamp's schema with an allowed list of wordTypes at word's own path: Anglepoise is a misfit of lamp
 *       at word.wordTypes.1, in describe-node and in list-misfits by lamp
 *
 * Since story graph-operations-first-slice #110 (ADR 0110 Decisions 6 and 7) the install route writes an
 * installed-firmware list after the old install, and a graph write over firmware with none is refused
 * firmware-unlisted. WI2's old install carries a list naming what firmware 1.0.0's files define and the install made
 * (test/helpers/membershipGraph.js's firmwareListOf, through test/helpers/firmwareListSeed.js), so its writes run and
 * its 41 concepts are firmware's, as the files said before the list; WI3's list is seed-firmware's own. The whole
 * list-misfits reads are read page by page, since firmware's own misfits can fill a page of 200 before the walk reaches
 * Anglepoise.
 */

const path = require('path');
const F = require('../../helpers/seedFirmwareFixtures');
const S = require('../../helpers/graphOpsSuite');
const LF = require('../../helpers/lifecycleFakes');
const { addSeedList } = require('../../helpers/firmwareListSeed');
const { firmwareListOf } = require('../../helpers/membershipGraph');

const { assert, show, ROOT } = F;
const { test, run } = S.makeSuite("operations: a concept's superset goes under word's (R10), on each install route");

const GRAPH = '/api/tapestry/graph';
const PROP = 'IS_A_SUPERSET_OF';
const post = (id, op, body) => ({ id, method: 'POST', url: `${GRAPH}/${op}`, caller: 'owner', body });
const get = (id, op, query) => ({ id, method: 'GET', url: `${GRAPH}/${op}?${new URLSearchParams(query).toString()}`, caller: 'owner' });
const check = (id, query) => ({ id, method: 'GET', url: `/api/tapestry/rules/check?${new URLSearchParams(query).toString()}`, caller: 'owner' });
const copy = (x) => JSON.parse(JSON.stringify(x));
const data = (a, id) => { const r = a.req(id); assert(r.status === 200 && r.body && r.body.success === true, `${id} answers 200; got ${r.status} ${show(r.body).slice(0, 500)}`); return r.body.data; };

/** The key of word's header and of its superset in `s`. */
function wordOf(s) {
  const h = s.nodes.find((n) => n.props && typeof n.props.uuid === 'string' && /^39998:[0-9a-f]{64}:word$/.test(n.props.uuid) && !n.labels.includes('NostrEventTag'));
  assert(h, 'the install holds word\'s header');
  const sup = s.rels.filter((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === h.eid).map((r) => s.nodes.find((n) => n.eid === r.to).props.tapestryKey).sort()[0];
  return { header: h.props.tapestryKey, superset: sup };
}

/** The JSON of the JSON schema node of the concept whose header is `header` in `s`, edited in place by `edit`. */
function editSchema(s, header, edit) {
  const h = s.nodes.find((n) => n.props.tapestryKey === header);
  const js = s.rels.filter((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === h.eid).map((r) => s.nodes.find((n) => n.eid === r.from));
  assert(js.length === 1, `the concept ${header} has one JSON schema node; got ${js.length}`);
  const tag = s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === js[0].eid).map((r) => s.nodes.find((n) => n.eid === r.to)).find((t) => t.props.type === 'json');
  assert(tag && typeof tag.props.value === 'string' && tag.props.value.startsWith('{'), `its json tag holds the JSON inline; got ${show(tag && tag.props.value).slice(0, 80)}`);
  const json = JSON.parse(tag.props.value);
  edit(json.jsonSchema && typeof json.jsonSchema === 'object' ? json.jsonSchema : json);
  tag.props.value = JSON.stringify(json);
}

/** The migration's plan over `state`, through the lifecycle fake's system (as word-over-concepts.test.js runs it). */
function planOver(state) {
  const dir = S.tmp('word-link-installs-plan-');
  const file = path.join(dir, 'state.json');
  LF.newFakeState(file, { graph: LF.nodeGraph({ nodes: [], schema: LF.migratedSchema(), concepts: state }) });
  const script = `
'use strict';
const F = require(${JSON.stringify(path.join(ROOT, 'test/helpers/lifecycleFakes.js'))});
const M = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/lifecycle/_migrations.js'))});
M.byName('word-over-concepts').plan(F.fakeSystem(${JSON.stringify(file)}))
  .then((p) => process.stdout.write('RESULT:' + JSON.stringify(p)), (e) => process.stdout.write('RESULT:' + JSON.stringify({ crashed: String(e && e.stack) })));
`;
  const r = require('child_process').spawnSync(process.execPath, ['-e', script], { cwd: ROOT, env: S.childEnv(dir), encoding: 'utf8', timeout: 120000 });
  const at = (r.stdout || '').indexOf('RESULT:');
  assert(at >= 0, `the plan ran; got ${(r.stderr || '').slice(-600)}`);
  const p = JSON.parse(r.stdout.slice(at + 7));
  assert(!p.crashed, `the plan ran; got ${p.crashed}`);
  return p;
}

const ROWS = new Map();
/** One install's answers: lamp, Anglepoise, describe-node, list-misfits (whole graph, by word, by lamp), the plan. */
function row(name, stateOf) {
  if (ROWS.has(name)) return ROWS.get(name);
  const p = (async () => {
    const state = await stateOf();
    const word = wordOf(state);
    const a = F.runSeed({ state, firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-`, requests: [post('lamp', 'create-concept', { name: 'lamp' })] });
    const lamp = data(a, 'lamp').concept;
    const b = F.runSeed({ state: a.state(), firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-b-`, requests: [post('anglepoise', 'create-element', { concept: lamp.conceptHeader, name: 'Anglepoise', fields: { description: 'a desk lamp' } })] });
    const made = data(b, 'anglepoise');
    const anglepoise = made.element.tapestryKey;
    const c = F.runSeed({ state: b.state(), firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-c-`, requests: [
      get('node', 'describe-node', { node: anglepoise }),
      get('all', 'list-misfits', { limit: '200' }),
      get('by-word', 'list-misfits', { concept: word.header, limit: '200' }),
      get('by-lamp', 'list-misfits', { concept: lamp.conceptHeader, limit: '200' }),
    ] });
    const cut = copy(b.state());
    const eid = (k) => cut.nodes.find((n) => n.props.tapestryKey === k).eid;
    cut.rels = cut.rels.filter((r) => !(r.type === PROP && r.from === eid(word.superset) && r.to === eid(lamp.nodes.superset)));
    // Each read's later pages, each from the cursor the one before answered, until the last.
    const everyPage = (id, query) => {
      const first = data(c, id);
      const elements = [...(first.elements || [])];
      for (let cursor = first.cursor, i = 0; cursor; i++) {
        assert(i < 20, `list-misfits (${id}) ends within 20 pages`);
        const n = F.runSeed({ state: b.state(), firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-${id}-p${i}-`, requests: [get('page', 'list-misfits', { ...query, limit: '200', cursor })] });
        const d = data(n, 'page');
        elements.push(...(d.elements || []));
        cursor = d.cursor;
      }
      return { ...first, elements, cursor: null };
    };
    const checked = F.runSeed({ state: b.state(), firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-check-`, requests: [
      check('check', { scope: anglepoise }),
      check('check-fits', { scope: anglepoise, rules: 'element-fits-schema' }),
    ] });
    // Word's schema with two more constraints Anglepoise breaks, and lamp's with an allowed list at word's own path.
    const edited = copy(b.state());
    editSchema(edited, word.header, (js) => {
      const w = js.properties.word.properties;
      w.wordTypes.maxItems = 1;
      w.slug.enum = ['no-such-slug'];
    });
    editSchema(edited, lamp.conceptHeader, (js) => {
      js.properties = { ...(js.properties || {}), word: { type: 'object', properties: { wordTypes: { type: 'array', items: { type: 'string', enum: ['word'] } } } } };
    });
    const n = F.runSeed({ state: edited, firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-narrow-`, requests: [
      get('node', 'describe-node', { node: anglepoise }),
      get('by-word', 'list-misfits', { concept: word.header, limit: '200' }),
      get('by-lamp', 'list-misfits', { concept: lamp.conceptHeader, limit: '200' }),
    ] });
    // list-misfits by word, page by page: with slug held to one value, every firmware node of word is a misfit too.
    const pages = (first, query, label) => {
      const elements = [...(first.elements || [])];
      for (let cursor = first.cursor, i = 0; cursor; i++) {
        assert(i < 20, `list-misfits (${label}) ends within 20 pages`);
        const m = F.runSeed({ state: edited, firmwareDir: F.sharedFirmware(), label: `word-link-installs-${name}-${label}-p${i}-`, requests: [get('page', 'list-misfits', { ...query, limit: '200', cursor })] });
        const d = data(m, 'page');
        elements.push(...(d.elements || []));
        cursor = d.cursor;
      }
      return { ...first, elements, cursor: null };
    };
    const narrow = { node: data(n, 'node'), byWord: pages(data(n, 'by-word'), { concept: word.header }, 'narrow-word'), byLamp: pages(data(n, 'by-lamp'), { concept: lamp.conceptHeader }, 'narrow-lamp') };
    return { word, lamp, anglepoise, made, node: data(c, 'node'), all: everyPage('all', {}), byWord: everyPage('by-word', { concept: word.header }), byLamp: everyPage('by-lamp', { concept: lamp.conceptHeader }), plan: planOver(cut), checked, narrow };
  })();
  ROWS.set(name, p);
  return p;
}
/** The keys a list-misfits page names; the page must be the last, so that a key it lacks is in none. */
const names = (d) => { assert(d.cursor === null || d.cursor === undefined, `one page holds the whole answer; got a cursor after ${show(d.counts)}`); return (d.elements || []).map((e) => e.tapestryKey); };
const wordEntry = (r) => r.made.concepts.find((x) => x.concept === r.word.header);

const nodeEntry = (d, header) => d.concepts.find((x) => x.tapestryKey === header || x.concept === header);
const ROUTES = [
  ['WI1', 'seeded', async () => F.seededState(), 'lifecycle seed-firmware on an empty graph'],
  ['WI2', 'today', async () => { const st = copy(await F.todayState()); addSeedList(st, firmwareListOf(st)); return st; }, 'the old install, its allowed list of 2 set aside'],
  ['WI3', 'seeded-over-today', () => F.seededOverTodayState(), 'lifecycle seed-firmware over the old install, the old install\'s list set aside'],
];

for (const [id, name, stateOf, what] of ROUTES) {
  test(`${id} [AC17, AC23; Decision 20]: ${what}: Anglepoise created; word waiting in create-element's concepts and fitting in describe-node; list-misfits names it nowhere; the plan reads no allowed list`, async () => {
    const r = await row(name, stateOf);
    const w = wordEntry(r);
    assert(r.made.outcome === 'created' && w && w.fits === null && w.waiting === true && w.problems.length === 0, `created; word fits null, waiting, with no problem, as on a fresh install; got ${show(r.made.concepts)}`);
    assert(r.made.concepts.find((x) => x.concept === r.lamp.conceptHeader).fits === true, 'lamp fits');
    const nw = nodeEntry(r.node, r.word.header);
    assert(nw && nw.fits === true && nw.problems.length === 0, `describe-node: word fits; got ${show(nw)}`);
    assert(!names(r.all).includes(r.anglepoise) && !names(r.byWord).includes(r.anglepoise) && !names(r.byLamp).includes(r.anglepoise), `list-misfits names Anglepoise nowhere; got ${show({ all: names(r.all).includes(r.anglepoise), word: names(r.byWord).includes(r.anglepoise), lamp: names(r.byLamp).includes(r.anglepoise) })}`);
    assert(!('allowedWordTypes' in r.plan.details) && !('misfitsOfWord' in r.plan.details) && r.plan.note === undefined, `the plan reads no allowed list and has no note; got ${show({ details: r.plan.details, note: r.plan.note })}`);
  });
}

test('WI4 [AC18; Decision 20]: on each route, rules check over Anglepoise finds nothing of element-fits-schema: no-scan in notRun, refused by name not-checkable, and no violation of Anglepoise', async () => {
  for (const [, name, stateOf] of ROUTES) {
    const r = await row(name, stateOf);
    const d = data(r.checked, 'check');
    const fits = d.notRun.find((x) => x.rule === 'element-fits-schema');
    assert(fits && fits.why === 'no-scan', `${name}: element-fits-schema is in notRun, no-scan; got ${show(d.notRun)}`);
    assert(!d.violations.some((v) => v.rule === 'element-fits-schema') && !d.violations.some((v) => v.node === r.anglepoise), `${name}: no violation of element-fits-schema, and none of Anglepoise; got ${show(d.violations).slice(0, 500)}`);
    const by = r.checked.req('check-fits');
    assert(by.status === 409 && by.body && by.body.code === 'not-checkable', `${name}: rules check refuses element-fits-schema by name, not-checkable; got ${by.status} ${show(by.body).slice(0, 300)}`);
  }
});

test('WI5 [Decision 20]: on each route, word\'s schema with wordTypes at most one item and slug one of a list: Anglepoise is a misfit of word at word.slug and word.wordTypes and nowhere else, in describe-node and list-misfits by word', async () => {
  for (const [, name, stateOf] of ROUTES) {
    const r = await row(name, stateOf);
    const nw = nodeEntry(r.narrow.node, r.word.header);
    assert(nw && nw.fits === false, `${name}: describe-node: word doesn't fit; got ${show(nw)}`);
    assert(show(nw.problems.map((p) => p.path).sort()) === show(['word.slug', 'word.wordTypes']), `${name}: the problems are at word.slug and word.wordTypes alone; got ${show(nw.problems)}`);
    const e = (r.narrow.byWord.elements || []).find((x) => x.tapestryKey === r.anglepoise);
    assert(e && e.outcome === 'misfit', `${name}: list-misfits by word names Anglepoise; got ${show(e)}`);
    const paths = e.findings.flatMap((f) => f.problems.map((p) => p.path)).sort();
    assert(show(paths) === show(['word.slug', 'word.wordTypes']), `${name}: list-misfits by word gives the same two problems; got ${show(e.findings)}`);
  }
});

test('WI6 [Decision 20]: on each route, lamp\'s schema with an allowed list of wordTypes at word\'s own path: Anglepoise is a misfit of lamp at word.wordTypes.1, in describe-node and list-misfits by lamp', async () => {
  for (const [, name, stateOf] of ROUTES) {
    const r = await row(name, stateOf);
    const nl = nodeEntry(r.narrow.node, r.lamp.conceptHeader);
    assert(nl && nl.fits === false && show(nl.problems.map((p) => p.path)) === show(['word.wordTypes.1']), `${name}: describe-node: lamp doesn't fit, at word.wordTypes.1; got ${show(nl)}`);
    const e = (r.narrow.byLamp.elements || []).find((x) => x.tapestryKey === r.anglepoise);
    assert(e && e.outcome === 'misfit' && show(e.findings.flatMap((f) => f.problems.map((p) => p.path))) === show(['word.wordTypes.1']), `${name}: list-misfits by lamp names Anglepoise at word.wordTypes.1; got ${show(e)}`);
  }
});

/**
 * The check wire is off here (ADR check-wire/0001): on the old install's graph word's class thread reaches no other
 * concept, so it refuses the create-concept these cases start from. They test what comes after it.
 */
async function runUnchecked() {
  const saved = process.env.CHECK_WIRE;
  process.env.CHECK_WIRE = 'off';
  try { return await run(); } finally { if (saved === undefined) delete process.env.CHECK_WIRE; else process.env.CHECK_WIRE = saved; }
}

if (require.main === module) runUnchecked().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runUnchecked };
