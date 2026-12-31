'use strict';
/**
 * The older routes behind New Property, New Element and Generate JSON Schema, for a concept with no event behind it.
 *   Story: engineering-team/stories/graph-operations-first-slice/142-older-buttons-on-concepts-with-no-event.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0142-older-buttons-on-concepts-with-no-event.md
 *
 * Stack-free. The real handlers and the real operations run in a child process (test/helpers/olderPagesChild.js) over the
 * scene of test/helpers/primaryPropertyShapes.js, whose concepts graph create-concept made, so they have no event.
 *
 *   EB1  [AC1] create-property by the concept's name adds the property, and the schema holds it; nothing is signed
 *   EB2  [AC1] by the primary property's address, as the page sends it, the same; under an object property, nested there
 *   EB3  [AC2] create-element makes the element; a blank box counts as not given; a field that doesn't fit is refused
 *   EB4  [AC3] generate-json-schema says the schema already matches, and writes nothing
 *   EB5  [AC3] a property only the tree holds is named, and stays; adding it again puts it in the schema
 *   EB6  [AC4] a name two such concepts share is refused, naming both; one that is there already is refused
 *   EB7  [AC5] a concept with an event goes the old way: an event is signed
 *   EB8  [AC6] a caller who isn't signed in is refused, and nothing changes
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('./helpers/graphOpsSuite');
const W = require('./helpers/wordPropertyFixtures');
const P = require('./helpers/primaryPropertyShapes');

const { ROOT, TA, assert, show } = S;
const { test, run } = S.makeSuite('the older buttons on concepts with no event (story graph-operations-first-slice #142)');
const short = (x) => String(show(x)).slice(0, 900);
const PRIMARY = `39999:${TA}:ferret-primary-property`;

function call(w, calls) {
  const file = `${w.dir}/routes.json`;
  fs.writeFileSync(file, JSON.stringify({ scenarios: [{ graphFake: { stateFile: w.file } }], operations: true, taPrivkey: '22'.repeat(32), taPubkey: TA, calls }));
  const c = spawnSync(process.execPath, [path.join(ROOT, 'test/helpers/olderPagesChild.js'), file], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(w.dir), timeout: 110000, maxBuffer: 128 * 1024 * 1024 });
  const at = (c.stdout || '').lastIndexOf('@@RESULT@@');
  assert(at >= 0, `the routes' child answered; got ${String(c.stderr).slice(-800)}`);
  return JSON.parse(c.stdout.slice(at + 10));
}
const NORMALIZE = (p, body, more = {}) => ({ module: 'src/api/normalize', register: 'registerNormalizeRoutes', method: 'POST', path: `/api/normalize/${p}`, body, asPerson: true, ...more });
const GENERATE = (concept) => ({ module: 'src/api/property', register: 'registerPropertyRoutes', method: 'POST', path: '/api/property/generate-json-schema', body: { concept }, asPerson: true });
const ok = (what, r) => assert(r && r.status === 200 && r.body && r.body.success === true, `${what}: it worked; got ${short(r)}`);
const no = (what, r, re) => assert(r && r.body && r.body.success === false && re.test(r.body.error), `${what}: refused, saying ${re}; got ${short(r)}`);
const at = (state, uuid) => state.nodes.find((n) => n.props.uuid === uuid);
const section = (w) => JSON.parse(P.jsonTag(W.stateOf(w), P.scene().ferret.jsonSchema).props.value).jsonSchema.properties.ferret.properties;
const unsigned = (r) => assert(r.published.length === 0, `nothing is signed or sent; got ${short(r.published)}`);

test('EB1 [AC1]: create-property by name adds the property to the schema, unsigned', () => {
  const w = P.inShape('today');
  const r = call(w, [NORMALIZE('create-property', { concept: 'ferret', name: 'age', type: 'number', description: 'In years' })]);
  ok('EB1', r.results[0]); unsigned(r);
  const { property } = r.results[0].body;
  assert(property.name === 'age' && property.type === 'number' && at(W.stateOf(w), property.uuid), `EB1: the answer names the node made; got ${short(property)}`);
  assert(!at(W.stateOf(w), property.uuid).labels.includes('NostrEvent'), 'EB1: with no event');
  assert(section(w).age && section(w).age.type === 'number', `EB1: the schema holds it; got ${short(section(w))}`);
});

test('EB2 [AC1]: by the address the page sends, at the top level or under an object property', () => {
  const w = P.inShape('today');
  const coat = P.byKey(W.stateOf(w), P.scene().f.coat).props.uuid;
  const r = call(w, [NORMALIZE('create-property', { parentUuid: PRIMARY, name: 'age', type: 'number' }), NORMALIZE('create-property', { parentUuid: coat, name: 'length', type: 'string' })]);
  r.results.forEach((x, i) => ok(`EB2.${i}`, x)); unsigned(r);
  assert(section(w).age && section(w).coat.properties.length, `EB2: one at the top, one under coat; got ${short(section(w))}`);
});

test('EB3 [AC2]: create-element makes the element, blanks left out, and refuses what does not fit', () => {
  const w = P.inShape('today');
  const r = call(w, [
    NORMALIZE('create-element', { concept: 'ferret', name: 'Rex', json: { ferret: { name: 'Rex', slug: '', description: '' } } }),
    NORMALIZE('create-element', { concept: 'ferret', name: 'Rex' }),
    NORMALIZE('create-element', { concept: 'ferret', name: 'Max', json: { ferret: { coat: 7 } } }),
    NORMALIZE('create-element', { concept: 'ferret', name: 'Max', dTag: 'mine' }),
  ]);
  ok('EB3', r.results[0]); unsigned(r);
  assert(at(W.stateOf(w), r.results[0].body.element.uuid), `EB3: the answer names the node made; got ${short(r.results[0].body)}`);
  no('EB3 again', r.results[1], /already exists/);
  no('EB3 a coat that is a number', r.results[2], /coat/);
  no('EB3 its own address', r.results[3], /leave out dTag/);
});

test('EB4 [AC3]: generate-json-schema on a concept in line changes nothing', () => {
  const w = P.inShape('today');
  const before = W.graphOf(W.stateOf(w));
  const r = call(w, [GENERATE('ferret')]);
  ok('EB4', r.results[0]); unsigned(r);
  assert(/already matches/.test(r.results[0].body.message) && r.results[0].body.saved === false, `EB4: it says so; got ${short(r.results[0].body.message)}`);
  assert(W.graphOf(W.stateOf(w)) === before, 'EB4: the graph is as it was');
});

test('EB5 [AC3]: a property only the tree holds is named and kept, and adding it again mends the schema', () => {
  // What the older create-property left: the node under the primary property, and a schema that doesn't know it.
  const w = P.inShape('today', (state, s) => {
    const tag = P.jsonTag(state, s.ferret.jsonSchema);
    const json = JSON.parse(tag.props.value);
    delete json.jsonSchema.properties.ferret.properties.coat;
    tag.props.value = JSON.stringify(json);
  });
  const coat = P.byKey(W.stateOf(w), P.scene().f.coat).props.uuid;
  const r = call(w, [GENERATE('ferret')]);
  no('EB5', r.results[0], /lacks coat.*Add/);
  assert(at(W.stateOf(w), coat), 'EB5: the property is still there');
  const r2 = call(w, [NORMALIZE('create-property', { concept: 'ferret', name: 'coat', type: 'string' }), GENERATE('ferret')]);
  r2.results.forEach((x, i) => ok(`EB5 after.${i}`, x));
  assert(section(w).coat, 'EB5: the schema holds it');
});

test('EB6 [AC4]: a name two concepts share is refused, naming both, and so is a property that is there', () => {
  const w = P.inShape('today', (state, s) => { P.byKey(state, s.breed.conceptHeader).props.name = 'ferret'; });
  const r = call(w, [NORMALIZE('create-property', { concept: 'ferret', name: 'age' })]);
  no('EB6', r.results[0], /name of 2 concepts.*breed.*ferret/);
  no('EB6 there', call(P.inShape('today'), [NORMALIZE('create-property', { concept: 'ferret', name: 'coat', type: 'object' })]).results[0], /already (exists|has)/);
});

test('EB7 [AC5]: a concept with an event goes the old way', () => {
  const w = P.inShape('today', (state) => {
    for (const n of state.nodes) if (!n.labels.includes('NostrEventTag') && !n.labels.includes('NostrEvent') && !n.labels.includes('GraphChange') && String(n.props.uuid).includes(TA)) { n.labels.push('NostrEvent'); n.props.id = String(n.eid).padStart(64, '0'); }
  });
  const r = call(w, [NORMALIZE('create-property', { concept: 'ferret', name: 'age', type: 'number' }, { asPerson: false })]);
  ok('EB7', r.results[0]);
  assert(r.published.length > 0, 'EB7: an event is signed');
});

test('EB8 [AC6]: a caller who is not signed in is refused', () => {
  const w = P.inShape('today');
  const r = call(w, [NORMALIZE('create-property', { concept: 'ferret', name: 'age' }, { signedOut: true })]);
  assert(r.results[0].status === 401 && r.results[0].body.code === 'sign-in-required', `EB8: 401; got ${short(r.results[0])}`);
  assert(!section(w).age, 'EB8: nothing is made');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
