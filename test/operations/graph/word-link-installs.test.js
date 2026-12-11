'use strict';
/**
 * A concept's superset goes under word's (R10) on each install route: what word's allowed list of wordTypes does to the
 * elements of a concept under word's superset (story graph-operations-first-slice #104; ADR
 * graph-operations-first-slice/0104, Measured and open question 1; review finding 9).
 *
 * Each row is an install the harness builds: lifecycle seed-firmware on an empty graph (seededState), the old install
 * (todayState, whose word schema holds an allowed list of two stand-in values) and lifecycle seed-firmware over the old
 * install (seededOverTodayState). On each, graph create-concept makes lamp, graph create-element makes Anglepoise in
 * lamp, then graph describe-node and graph list-misfits read it, and the migration word-over-concepts plans over the
 * graph with word's link to lamp's superset cut. The rows hold what the build answers today; the owner's ruling on
 * question 1 changes them.
 *
 *   WI1 lifecycle seed-firmware on an empty graph: no allowed list; word waiting, not a misfit; list-misfits by word
 *       doesn't name Anglepoise; the plan counts no list and no misfits
 *   WI2 the old install: a list of 2; word a misfit at word.wordTypes.0 and .1, and still created; describe-node says
 *       word doesn't fit; list-misfits by word names Anglepoise, by lamp doesn't; the plan counts the list and 1 misfit
 *   WI3 lifecycle seed-firmware over the old install: the old install's list kept, and the same answers as WI2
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
const copy = (x) => JSON.parse(JSON.stringify(x));
const data = (a, id) => { const r = a.req(id); assert(r.status === 200 && r.body && r.body.success === true, `${id} answers 200; got ${r.status} ${show(r.body).slice(0, 500)}`); return r.body.data; };

/** The key of word's header and of its superset in `s`. */
function wordOf(s) {
  const h = s.nodes.find((n) => n.props && typeof n.props.uuid === 'string' && /^39998:[0-9a-f]{64}:word$/.test(n.props.uuid) && !n.labels.includes('NostrEventTag'));
  assert(h, 'the install holds word\'s header');
  const sup = s.rels.filter((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === h.eid).map((r) => s.nodes.find((n) => n.eid === r.to).props.tapestryKey).sort()[0];
  return { header: h.props.tapestryKey, superset: sup };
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
    return { word, lamp, anglepoise, made, node: data(c, 'node'), all: everyPage('all', {}), byWord: everyPage('by-word', { concept: word.header }), byLamp: everyPage('by-lamp', { concept: lamp.conceptHeader }), plan: planOver(cut) };
  })();
  ROWS.set(name, p);
  return p;
}
/** The keys a list-misfits page names; the page must be the last, so that a key it lacks is in none. */
const names = (d) => { assert(d.cursor === null || d.cursor === undefined, `one page holds the whole answer; got a cursor after ${show(d.counts)}`); return (d.elements || []).map((e) => e.tapestryKey); };
const wordEntry = (r) => r.made.concepts.find((x) => x.concept === r.word.header);

test('WI1 [AC17, AC23; question 1]: lifecycle seed-firmware on an empty graph: Anglepoise created; word waiting, not a misfit; list-misfits by word doesn\'t name it; the plan counts no allowed list', async () => {
  const r = await row('seeded', async () => F.seededState());
  const w = wordEntry(r);
  assert(r.made.outcome === 'created' && w && w.fits === null && w.waiting === true, `created; word fits null, waiting; got ${show(r.made.concepts)}`);
  assert(r.made.concepts.find((x) => x.concept === r.lamp.conceptHeader).fits === true, 'lamp fits');
  const nw = r.node.concepts.find((x) => x.tapestryKey === r.word.header || x.concept === r.word.header);
  assert(nw && nw.fits !== false, `describe-node: word not a misfit; got ${show(nw)}`);
  assert(!names(r.all).includes(r.anglepoise) && !names(r.byWord).includes(r.anglepoise) && !names(r.byLamp).includes(r.anglepoise), 'list-misfits names Anglepoise nowhere');
  assert(r.plan.details.allowedWordTypes === null && r.plan.details.misfitsOfWord === null && r.plan.note === undefined, `the plan: no list, no count, no note; got ${show(r.plan.details)}`);
});

for (const [id, name, stateOf, what] of [
  ['WI2', 'today', async () => { const st = copy(await F.todayState()); addSeedList(st, firmwareListOf(st)); return st; }, 'the old install'],
  ['WI3', 'seeded-over-today', () => F.seededOverTodayState(), 'lifecycle seed-firmware over the old install'],
]) {
  test(`${id} [AC17, AC23; question 1]: ${what}: Anglepoise created and a misfit of word at word.wordTypes.0 and .1; describe-node says so; list-misfits by word and over the whole graph name it, by lamp doesn't; the plan counts a list of 2 and 1 misfit`, async () => {
    const r = await row(name, stateOf);
    const w = wordEntry(r);
    assert(r.made.outcome === 'created' && w && w.fits === false, `created; word fits false; got ${show(r.made.concepts)}`);
    assert(show(w.problems.map((p) => p.path)) === show(['word.wordTypes.0', 'word.wordTypes.1']), `the problems are at word.wordTypes.0 and .1; got ${show(w.problems)}`);
    assert(r.made.concepts.find((x) => x.concept === r.lamp.conceptHeader).fits === true, 'lamp fits');
    const nw = r.node.concepts.find((x) => x.tapestryKey === r.word.header || x.concept === r.word.header);
    assert(nw && nw.fits === false, `describe-node: word doesn't fit; got ${show(nw)}`);
    assert(names(r.all).includes(r.anglepoise) && names(r.byWord).includes(r.anglepoise) && !names(r.byLamp).includes(r.anglepoise), `named over the whole graph and by word, not by lamp; got ${show({ all: names(r.all).includes(r.anglepoise), word: names(r.byWord).includes(r.anglepoise), lamp: names(r.byLamp).includes(r.anglepoise) })}`);
    assert(r.plan.details.allowedWordTypes === 2 && r.plan.details.misfitsOfWord === 1 && /1 element/.test(String(r.plan.note)), `the plan: a list of 2, 1 misfit, and a note; got ${show({ details: r.plan.details, note: r.plan.note })}`);
  });
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
