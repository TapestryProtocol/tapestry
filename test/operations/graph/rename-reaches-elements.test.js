'use strict';
/**
 * graph update-concept carries a new name to the concept's elements. Its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/134-a-rename-reaches-the-elements.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0134-a-rename-reaches-the-elements.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/134-a-rename-reaches-the-elements.test-plan.md
 *
 * Stack-free: every run starts from the graph a firmware install makes and a real Tapestry LMDB in a temporary folder,
 * with the real refresh (test/helpers/wordPropertyFixtures.js). No Neo4j, relay, network or instance.
 *
 *   RE1  [AC1] an element's stored name and title follow, and match what a new element gets
 *   RE2  [AC1] an element in a set of the concept follows
 *   RE3  [AC1] a second rename: neither older name is left
 *   RE4  [AC1] the plural alone changes no element
 *   RE5  [AC2] a name written another way stays, while its title follows
 *   RE6  [AC2] another author's element stays as it is
 *   RE7  [AC2] elements made in another concept stay: shared, in a linked concept, or in one that took the old name
 *   RE8  [AC2] a concept header that is an element stays as it is
 *   RE9  [AC2] a colon in the element's own name
 *   RE10 [AC2] names, slugs, addresses, tapestryKeys, fields and memberships are the same
 *   RE11 [AC3] the Tapestry LMDB holds what the graph holds for each element changed, each stored once
 *   RE12 [AC3] a store write that fails: the rename stands, and that element is named
 *   RE13 [AC4] a failure while the elements are written leaves the concept and every element as they were
 *   RE14 [AC5] the same names again retry the element left behind, and no other, and record nothing
 *   RE15 [AC6] a concept renamed before this story is mended by its own names
 *   RE16 [AC6] and by another rename
 *   RE17 [AC7] one elements-renamed, found by history from an element; the count; a letter counts; the answer fits
 *   RE18 an admin's rename that would change an element of a protected concept is refused, and changes nothing
 *   RE19 an element whose JSON can't be read, or whose json tag has no tapestryKey, stays, and the rename lands
 *   RE20 2,001 elements take three bulk writes
 *   RE21 a marked field of word's follows: its name's copy on each element changed
 *   RE22 an element with Atoms: the rename lands, and its Atoms no longer match
 * From the review:
 *   RE23 [AC2] an element made in a concept that holds this one's old name and slug stays
 *   RE24 [AC2] a node of firmware's own stays while firmware safety is on
 *   RE25 [AC2] a field of the word block named like one of JavaScript's own stays
 *   RE26 [AC5] a title written by hand on the header: the same names again change nothing
 *   RE27 [AC5, AC6] the name the concept holds given beside a new plural mends and retries its elements too
 *   RE28 [AC1] an element taken out of the concept and put back, while in another as well, follows
 *   RE29 [AC2] an address that says nothing: the slug and the word types tell where an element was made
 *   RE30 [AC1] a header with no key: its elements follow a second rename too
 *   RE31 [AC2] the installed-firmware record stays when firmware's concept graph is renamed with firmware safety off
 *   RE32 [AC1] an address given by hand that ends in a date: its element follows
 *   RE33 [AC2] a header with no key: an element whose address alone says it was made in another concept stays
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const { TYPES } = require('../../helpers/atomsGraph');

const { ROOT, assert, show } = S;
const { post, get } = W;
const { test, run } = S.makeSuite("operations: a rename reaches the concept's elements (story graph-operations-first-slice #134)");
const ADR = 'ADR graph-operations-first-slice/0134';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/update-concept.js');
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };

const nodeOf = (state, key) => state.nodes.find((n) => n.props.tapestryKey === key);
const tagsOf = (state, key) => W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode);
/** The json tag of a node of `state`, as the state holds it. */
const jsonTag = (state, key) => { const t = tagsOf(state, key).find((x) => x.props.type === 'json'); return state.nodes.find((n) => n.eid === t.eid); };
function editJson(state, key, fn) {
  const tag = jsonTag(state, key);
  const json = JSON.parse(tag.props.value);
  fn(json);
  tag.props.value = JSON.stringify(json);
}
const said = (state, key) => { const w = W.jsonOf(state, key).word; return [w.name, w.title]; };
const storedSaid = (store, key) => { const w = store[key].data.word; return [w.name, w.title]; };
/** What the graph says of one node: labels, props but the refresh's time stamp, tags, and what holds it. */
function saysOf(state, key) {
  const n = nodeOf(state, key);
  const { tapestryJsonUpdatedAt, ...props } = n.props;
  return { labels: n.labels, props, tags: tagsOf(state, key).map((t) => t.props), held: W.relsOf(state, { type: 'HAS_ELEMENT', to: key }).map((r) => r.fromNode.props.tapestryKey).sort() };
}
const same = (id, was, now, key) => assert(show(saysOf(now, key)) === show(saysOf(was, key)), `${id}: it is as it was; got ${show(saysOf(now, key))}`);
const ofKind = (d, kind) => ((d.change && d.change.changes) || []).filter((c) => c.change === kind);

/**
 * gadget, with elements in it (spoon, fork, mine, "gadget: deluxe") and in its set kitchen (knife); tool, whose element
 * mallet is in gadget too, as fork is in tool; spork, linked under gadget, with titan; and vault's header in gadget.
 */
const before = once(async () => {
  const where = W.start({ label: 'rename-elements-' });
  const a = W.run(where, ['gadget', 'tool', 'spork', 'vault'].map((x) => post(x, 'create-concept', { name: x })));
  const [gadget, tool, spork, vault] = ['gadget', 'tool', 'spork', 'vault'].map((x) => a.data(x).concept);
  const g = gadget.conceptHeader;
  const b = W.run(where, [post('set', 'create-set', { parent: gadget.nodes.superset, name: 'kitchen' }), post('link', 'link-set', { parent: gadget.nodes.superset, set: spork.nodes.superset })]);
  b.data('link');
  const set = b.data('set').set.tapestryKey;
  const made = { spoon: [g, 'spoon'], fork: [g, 'fork', { fields: { description: 'gadget: fork' } }], knife: [g, 'knife', { set }], mine: [g, 'mine'], colon: [g, 'gadget: deluxe'], mallet: [tool.conceptHeader, 'mallet'], titan: [spork.conceptHeader, 'titan'] };
  const c = W.run(where, Object.entries(made).map(([id, [concept, name, more]]) => post(id, 'create-element', { concept, name, ...more })));
  const el = Object.fromEntries(Object.keys(made).map((id) => [id, c.data(id).element.tapestryKey]));
  const d = W.run(where, [post('a', 'add-to-concept', { node: el.fork, concept: tool.conceptHeader }), post('b', 'add-to-concept', { node: el.mallet, concept: g }), post('c', 'add-to-concept', { node: vault.conceptHeader, concept: g })]);
  for (const id of ['a', 'b', 'c']) d.data(id);
  const state = d.state();
  assert(show(said(state, el.spoon)) === show(['gadget: spoon', 'Gadget: spoon']), `the setup: an element holds its concept's name; got ${show(said(state, el.spoon))}`);
  return { where, gadget, tool, spork, vault, el, state, store: d.store() };
});
const FOLLOW = ['spoon', 'fork', 'knife', 'mine', 'colon'];

/** gadget renamed gizmo, with a new element made after it. */
const main = once(async () => {
  const b = await before();
  const where = W.start({ from: b.where, label: 'rename-elements-main-' });
  const c = b.gadget.conceptHeader;
  const r = W.run(where, [post('n', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('n');
  const [now, store1] = [r.state(), r.store()];
  const ladle = W.run(where, [post('ladle', 'create-element', { concept: c, name: 'ladle' })]);
  return { ...b, where, c, x, puts: r.puts, now, store1, ladle: said(ladle.state(), ladle.data('ladle').element.tapestryKey) };
});
/** A rename of gadget to gizmo over the start, its graph changed by edit(state, el) first. */
async function renamed(label, edit = null, opts = {}) {
  const b = await before();
  const where = W.start({ from: b.where, label, edit: edit && ((s) => edit(s, b.el, b)) });
  const was = W.stateOf(where);
  const r = W.run(where, [post('n', 'update-concept', { concept: b.gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' })], opts);
  return { ...b, where, was, r, x: r.data('n'), now: r.state() };
}

test("RE1 [AC1]: an element's stored name and title follow, and match what a new element gets", async () => {
  const { el, x, now, ladle } = await main();
  assert(x.outcome === 'updated', `RE1: the path under test ran; got ${show(x).slice(0, 300)}`);
  assert(show(said(now, el.spoon)) === show(['gizmo: spoon', 'Gizmo: spoon']), `RE1 (${ADR} Decision 2): spoon follows; got ${show(said(now, el.spoon))}`);
  assert(show(ladle) === show(['gizmo: ladle', 'Gizmo: ladle']), `RE1: as an element made now reads; got ${show(ladle)}`);
});

test('RE2 [AC1]: an element in a set of the concept follows', async () => {
  const { el, now } = await main();
  assert(show(said(now, el.knife)) === show(['gizmo: knife', 'Gizmo: knife']), `RE2 (${ADR} Decision 1): got ${show(said(now, el.knife))}`);
});

test('RE3 [AC1]: after a second rename neither older name is left', async () => {
  const { where, c, el } = await main();
  const w = W.start({ from: where, label: 'rename-elements-second-' });
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'doodad', plural: 'doodads' })]);
  r.data('n');
  for (const id of ['spoon', 'fork', 'knife']) assert(show(said(r.state(), el[id])) === show([`doodad: ${id}`, `Doodad: ${id}`]), `RE3 ${id}: got ${show(said(r.state(), el[id]))}`);
});

test('RE4 [AC1]: the plural alone changes no element', async () => {
  const b = await before();
  const w = W.start({ from: b.where, label: 'rename-elements-plural-' });
  const r = W.run(w, [post('p', 'update-concept', { concept: b.gadget.conceptHeader, plural: 'gadgetry' })]);
  const x = r.data('p');
  assert(show(x.changed) === show(['plural']) && x.elementsRenamed === 0 && ofKind(x, 'elements-renamed').length === 0, `RE4: none is counted; got ${show(x).slice(0, 300)}`);
  for (const key of Object.values(b.el)) { same('RE4', b.state, r.state(), key); assert(!r.puts.includes(key), 'RE4: and none is stored again'); }
});

test('RE5 [AC2]: a name written another way stays, while its title follows', async () => {
  const { x, now, el } = await renamed('rename-elements-mine-', (s, e) => editJson(s, e.mine, (j) => { j.word.name = 'the one gadget I use'; }));
  assert(show(said(now, el.mine)) === show(['the one gadget I use', 'Gizmo: mine']), `RE5 (${ADR} Decision 2): each is judged by itself; got ${show(said(now, el.mine))}`);
  assert(ofKind(x, 'elements-renamed')[0].nodes.includes(el.mine), 'RE5: and it is named, since its title changed');
});

test("RE6 [AC2]: another author's element stays as it is", async () => {
  const { x, was, now, el, r } = await renamed('rename-elements-theirs-', (s, e) => { nodeOf(s, e.spoon).props.pubkey = 'e'.repeat(64); });
  same(`RE6 (${ADR} Decision 1)`, was, now, el.spoon);
  assert(!r.puts.includes(el.spoon) && x.elementsRenamed === FOLLOW.length - 1, `RE6: it isn't counted or stored again; got ${show(x.elementsRenamed)}`);
});

test('RE7 [AC2]: elements made in another concept stay: shared, in a linked concept, or in one that took the old name', async () => {
  const { state, now, el, where, c, tool } = await main();
  for (const id of ['mallet', 'titan']) same(`RE7 ${id}`, state, now, el[id]);
  // tool takes the name gizmo gave up, and an element made in it then is shared with gizmo.
  const w = W.start({ from: where, label: 'rename-elements-took-' });
  const a = W.run(w, [post('n', 'update-concept', { concept: tool.conceptHeader, name: 'gadget' }), post('e', 'create-element', { concept: tool.conceptHeader, name: 'chisel' })]);
  a.data('n');
  const chisel = a.data('e').element.tapestryKey;
  const b = W.run(w, [post('add', 'add-to-concept', { node: chisel, concept: c }), post('n', 'update-concept', { concept: c, name: 'doodad' })]);
  b.data('add');
  b.data('n');
  assert(show(said(b.state(), chisel)) === show(['gadget: chisel', 'Gadget: chisel']), `RE7 (${ADR} Decision 2): its slug says it was made in the other concept; got ${show(said(b.state(), chisel))}`);
  assert(said(b.state(), el.spoon)[0] === 'doodad: spoon', 'RE7: the path under test ran');
});

test('RE8 [AC2]: a concept header that is an element stays as it is', async () => {
  const { state, now, vault, x } = await main();
  same('RE8', state, now, vault.conceptHeader);
  assert(!ofKind(x, 'elements-renamed')[0].nodes.includes(vault.conceptHeader), 'RE8: and is not named');
});

test("RE9 [AC2]: a colon in the element's own name", async () => {
  const { now, el } = await main();
  assert(show(said(now, el.colon)) === show(['gizmo: gadget: deluxe', 'Gizmo: gadget: deluxe']), `RE9: only the concept's name changes; got ${show(said(now, el.colon))}`);
});

test('RE10 [AC2]: names, slugs, addresses, tapestryKeys, fields and memberships are the same', async () => {
  const { state, now, el } = await main();
  for (const id of FOLLOW) {
    const strip = (s) => { const f = saysOf(s, el[id]); const { word, ...rest } = W.jsonOf(s, el[id]); const { name, title, ...left } = word; return show({ ...f, tags: f.tags.filter((t) => t.type !== 'json'), json: { word: left, ...rest } }); };
    assert(strip(now) === strip(state), `RE10 ${id}: all but the stored name and title stays; got ${strip(now)}`);
  }
  assert(W.jsonOf(now, el.fork).gadget.description === 'gadget: fork', 'RE10: a field that reads like the old name stays');
});

test('RE11 [AC3]: the Tapestry LMDB holds what the graph holds for each element changed, each stored once', async () => {
  const { x, puts, now, store1, el } = await main();
  assert(x.cacheOutOfDate === false && show(x.cacheNotRebuilt) === show([]), `RE11 (${ADR} Decision 6): none is behind; got ${show(x.cacheNotRebuilt)}`);
  for (const id of FOLLOW) {
    assert(show(storedSaid(store1, el[id])) === show(said(now, el[id])), `RE11 ${id}: got ${show(storedSaid(store1, el[id]))}`);
    assert(puts.filter((k) => k === el[id]).length === 1, `RE11 ${id}: stored once; got ${puts.filter((k) => k === el[id]).length}`);
  }
  for (const id of ['mallet', 'titan']) assert(!puts.includes(el[id]), `RE11 ${id}: an element that didn't change isn't stored again`);
});

/** One element's store write failed: where RE12 and RE14 start. */
const failed = once(async () => {
  const b = await before();
  return renamed('rename-elements-put-', null, { driverOverGraph: { failPutFor: [b.el.fork] } });
});
test('RE12 [AC3]: a store write that fails leaves the rename standing, and that element named', async () => {
  const { x, now, r, el } = await failed();
  assert(x.outcome === 'updated' && x.change && x.cacheOutOfDate === true, `RE12: the rename stands; got ${show(x).slice(0, 300)}`);
  assert(show(x.cacheNotRebuilt.map((n) => [n.key, n.name, n.outcome])) === show([[el.fork, 'fork', 'failed']]) && x.cacheNotRebuilt[0].why, `RE12: it is named once, with why; got ${show(x.cacheNotRebuilt)}`);
  assert(said(now, el.fork)[0] === 'gizmo: fork' && storedSaid(r.store(), el.fork)[0] === 'gadget: fork' && storedSaid(r.store(), el.spoon)[0] === 'gizmo: spoon', 'RE12: the graph is right, and only that entry is behind');
});

test('RE13 [AC4]: a failure while the elements are written leaves the concept and every element as they were', async () => {
  const b = await before();
  const where = W.start({ from: b.where, label: 'rename-elements-broke-' });
  const s = W.stateOf(where);
  const start = W.graphOf(s);
  require('../../helpers/cypherGraphFake').writeState(where.file, { ...s, failures: { failWrite: [{ match: jsonTag(s, b.el.knife).props.tapestryKey, message: 'the write broke' }] } });
  const r = W.run(where, [post('n', 'update-concept', { concept: b.gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' })]);
  assert(r.req('n').status >= 500, `RE13: the call fails; got ${show(r.req('n')).slice(0, 300)}`);
  assert(W.graphOf(r.state()) === start && r.puts.length === 0, `RE13 (${ADR} Decision 5): nothing changed, in the graph or the store; got ${r.puts.length} store writes`);
});

test('RE14 [AC5]: the same names again retry the element left behind, and no other, and record nothing', async () => {
  const { where, gadget, el, now } = await failed();
  const w = W.start({ from: where, label: 'rename-elements-again-' });
  const r = W.run(w, [post('n', 'update-concept', { concept: gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('n');
  assert(x.outcome === 'unchanged' && x.change === null && x.elementsRenamed === 0 && x.cacheOutOfDate === false, `RE14: nothing recorded, nothing behind; got ${show(x).slice(0, 400)}`);
  const all = new Set(Object.values(el));
  assert(show(r.puts.filter((k) => all.has(k))) === show([el.fork]), `RE14 (${ADR} Decision 7): that element alone is stored again; got ${r.puts.filter((k) => all.has(k)).length}`);
  assert(storedSaid(r.store(), el.fork)[0] === 'gizmo: fork', 'RE14: and it is in line');
  assert(W.graphOf(r.state(), { stamps: false }) === W.graphOf(now, { stamps: false }), 'RE14: the graph says what it said');
});

/** gizmo as today's rename left it: its elements, in the graph and the store, still say gadget. */
const older = once(async () => {
  const m = await main();
  const ids = ['spoon', 'knife'];
  const where = W.start({
    from: m.where,
    label: 'rename-elements-older-',
    edit: (s) => { for (const id of ids) jsonTag(s, m.el[id]).props.value = JSON.stringify(W.jsonOf(m.state, m.el[id])); },
    entries: ids.map((id) => [m.el[id], m.store[m.el[id]].data, { rebuiltFrom: 'derive:test' }]),
  });
  return { ...m, where, ids };
});
test('RE15 [AC6]: a concept renamed before this story is mended by its own names', async () => {
  const { where, c, el, ids } = await older();
  const w = W.start({ from: where, label: 'rename-elements-own-' });
  assert(said(W.stateOf(w), el.spoon)[0] === 'gadget: spoon', 'RE15: the path under test starts behind');
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('n');
  assert(x.outcome === 'updated' && show(x.changed) === show([]) && x.elementsRenamed === ids.length, `RE15 (${ADR} Decision 3): the elements alone change; got ${show(x).slice(0, 400)}`);
  for (const id of ids) assert(show(said(r.state(), el[id])) === show([`gizmo: ${id}`, `Gizmo: ${id}`]) && show(storedSaid(r.store(), el[id])) === show(said(r.state(), el[id])), `RE15 ${id}: got ${show([said(r.state(), el[id]), storedSaid(r.store(), el[id])])}`);
  const listed = ofKind(x, 'elements-renamed');
  assert(show(x.change.changes.map((q) => q.change)) === show(['elements-renamed']) && listed[0].was === 'gadget' && listed[0].now === 'gizmo', `RE15: the entry says what they held; got ${show(x.change.changes)}`);
});

test('RE16 [AC6]: and by another rename', async () => {
  const { where, c, el } = await older();
  const w = W.start({ from: where, label: 'rename-elements-next-' });
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'doodad' })]);
  const x = r.data('n');
  for (const id of ['spoon', 'fork', 'knife']) assert(said(r.state(), el[id])[0] === `doodad: ${id}`, `RE16 ${id}: got ${show(said(r.state(), el[id]))}`);
  assert(show(ofKind(x, 'elements-renamed').map((q) => [q.was, q.now, q.count])) === show([['gadget', 'doodad', 2], ['gizmo', 'doodad', 4]]), `RE16: one change for each name they held; got ${show(ofKind(x, 'elements-renamed').map((q) => [q.was, q.now, q.count]))}`);
});

test('RE17 [AC7]: one elements-renamed, found by history from an element; the count; a letter counts; the answer fits', async () => {
  const { x, where, el, c } = await main();
  const listed = ofKind(x, 'elements-renamed');
  assert(show(listed) === show([{ change: 'elements-renamed', concept: c, nodes: FOLLOW.map((id) => el[id]).sort(), count: FOLLOW.length, was: 'gadget', now: 'gizmo' }]), `RE17 (${ADR} Decision 8): got ${show(listed)}`);
  assert(x.elementsRenamed === FOLLOW.length && x.letterOutOfDate === false, `RE17: the answer counts them; got ${show(x.elementsRenamed)}`);
  const h = W.run(where, [get('h', 'history', { node: el.knife })]).data('h');
  assert(h.entries.some((e) => e.id === x.change.id), `RE17: history by knife's node finds it; got ${show(h.entries.map((e) => e.id))}`);
  const letter = await renamed('rename-elements-letter-', (s, e) => { const n = nodeOf(s, e.spoon); n.props.id = 'f'.repeat(64); n.labels.push('NostrEvent'); });
  assert(letter.x.letterOutOfDate === true, 'RE17: an element with a letter puts it out of date');
  const schema = require(DECL).result.schema;
  assert(schema.required.includes('elementsRenamed'), 'RE17: elementsRenamed is always answered');
  const valid = new (require('ajv'))({ allErrors: true, strict: false }).compile(schema);
  assert(valid(x), `RE17: the answer fits its declaration; got ${show(valid.errors)}`);
});

test("RE18: an admin's rename that would change an element of a protected concept is refused, and changes nothing", async () => {
  const b = await before();
  const w = W.start({ from: b.where, label: 'rename-elements-protected-' });
  const p = W.run(w, [post('p', 'create-concept', { name: 'protected' })]).data('p').concept;
  const set = W.run(w, [post('a', 'add-to-concept', { node: b.spork.conceptHeader, concept: p.conceptHeader }), post('b', 'add-to-concept', { node: b.vault.conceptHeader, concept: p.conceptHeader }), post('c', 'add-to-concept', { node: b.el.spoon, concept: b.vault.conceptHeader })]);
  for (const id of ['a', 'b', 'c']) set.data(id);
  const start = W.graphOf(W.stateOf(w));
  const body = { concept: b.gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' };
  const r = W.run(w, [post('admin', 'update-concept', body, 'admin')]);
  r.refused('admin', 403, 'protected-concept');
  assert(W.graphOf(r.state()) === start && r.puts.length === 0, 'RE18: nothing changed');
  const o = W.run(w, [post('owner', 'update-concept', body)]);
  assert(o.data('owner').elementsRenamed === FOLLOW.length && said(o.state(), b.el.spoon)[0] === 'gizmo: spoon', "RE18: the owner's lands");
});

for (const [what, edit] of [["whose JSON can't be read", (t) => { t.props.value = '{"word": '; }], ['whose json tag has no tapestryKey', (t) => { delete t.props.tapestryKey; }]]) {
  test(`RE19: an element ${what} stays, and the rename lands`, async () => {
    const { x, was, now, el } = await renamed('rename-elements-odd-', (s, e) => edit(jsonTag(s, e.spoon)));
    assert(x.outcome === 'updated' && x.elementsRenamed === FOLLOW.length - 1 && said(now, el.fork)[0] === 'gizmo: fork', `RE19: the others follow; got ${show(x).slice(0, 300)}`);
    same('RE19', was, now, el.spoon);
  });
}

test('RE20: 2,001 elements take three bulk writes', async () => {
  const b = await before();
  const MANY = 2001;
  const where = W.start({
    from: b.where,
    label: 'rename-elements-many-',
    edit: (s) => {
      const like = nodeOf(s, b.el.spoon);
      const tag = jsonTag(s, b.el.spoon);
      const [holds, has] = ['HAS_ELEMENT', 'HAS_TAG'].map((type) => s.rels.find((r) => r.type === type && (type === 'HAS_TAG' ? r.from === like.eid && r.to === tag.eid : r.to === like.eid)));
      const id = (n, x) => `${String(n).padStart(8, '0')}-0000-4000-8000-00000000000${x}`;
      for (let n = FOLLOW.length; n < MANY; n++) {
        const name = `part ${n}`;
        s.nodes.push({ eid: `many-${n}`, labels: [...like.labels], props: { ...like.props, tapestryKey: id(n, 1), uuid: `${like.props.uuid}-${n}`, name, tapestryValue: name } });
        s.nodes.push({ eid: `many-tag-${n}`, labels: [...tag.labels], props: { ...tag.props, tapestryKey: id(n, 2), uuid: `${tag.props.uuid}-${n}`, value: JSON.stringify({ word: { slug: `gadget--part-${n}`, name: `gadget: ${name}`, title: `Gadget: ${name}`, wordTypes: ['word', 'gadget'] }, gadget: { name, slug: `part-${n}` } }) } });
        s.rels.push({ ...holds, eid: `many-holds-${n}`, to: `many-${n}` }, { ...has, eid: `many-has-${n}`, from: `many-${n}`, to: `many-tag-${n}` });
      }
    },
  });
  const r = W.run(where, [post('n', 'update-concept', { concept: b.gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' })], { real: false, limitMs: 400000 });
  const x = r.data('n');
  assert(x.elementsRenamed === MANY && ofKind(x, 'elements-renamed')[0].count === MANY, `RE20: every one follows; got ${show(x.elementsRenamed)}`);
  const writes = r.state().log.filter((q) => q.kind === 'write' && /AS written/.test(q.query)).length;
  assert(writes === 4, `RE20 (${ADR} Decision 5): one write for the concept's nodes, and three for 2,001 elements; got ${writes}`);
});

test("RE21: a marked field of word's follows: its name's copy on each element changed", async () => {
  const b = await before();
  const w = W.start({ from: b.where, label: 'rename-elements-marked-' });
  const word = W.fresh().keys.word;
  const a = W.run(w, [post('fill', 'set-schema', { concept: word, schema: W.fresh().own }), post('mark', 'mark-field', { concept: word, field: 'name' }), post('title', 'mark-field', { concept: word, field: 'title' })]);
  for (const id of ['fill', 'mark', 'title']) a.data(id);
  const copy = (s, id) => nodeOf(s, b.el[id]).props.word_name;
  assert(copy(a.state(), 'spoon') === 'gadget: spoon', `RE21: the path under test ran: spoon carries the copy; got ${show(copy(a.state(), 'spoon'))}`);
  const r = W.run(w, [post('n', 'update-concept', { concept: b.gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' })]);
  const x = r.data('n');
  assert(copy(r.state(), 'spoon') === 'gizmo: spoon' && copy(r.state(), 'mallet') === 'tool: mallet', `RE21 (${ADR} Decision 9): got ${show([copy(r.state(), 'spoon'), copy(r.state(), 'mallet')])}`);
  assert(nodeOf(r.state(), b.el.spoon).props.word_title === 'Gizmo: spoon', `RE21: its title's copy too; got ${show(nodeOf(r.state(), b.el.spoon).props.word_title)}`);
  assert(show(ofKind(x, 'copies-set').map((q) => [q.property, q.count]).sort()) === show([['word_name', FOLLOW.length], ['word_title', FOLLOW.length]]), `RE21: and the entry says so; got ${show(ofKind(x, 'copies-set'))}`);
});

test('RE22: an element with Atoms: the rename lands, and its Atoms no longer match', async () => {
  const b = await before();
  const w0 = W.start({ from: b.where, label: 'rename-elements-atoms-' });
  const { word, wordPrimary } = W.fresh().keys;
  W.run(w0, [post('fill', 'set-schema', { concept: word, schema: W.fresh().own })]).data('fill');
  // spoon's Atoms, laid out by hand as ADR node-reduction-verdict/0002 draws them: one for each field of its own data.
  const w = W.start({
    from: w0,
    label: 'rename-elements-atoms-',
    edit: (s) => {
      const { word: own, gadget } = W.jsonOf(s, b.el.spoon);
      const trees = [[W.childrenOf(s, wordPrimary), { slug: own.slug, name: own.name, title: own.title }], [W.childrenOf(s, b.gadget.nodes.primaryProperty), gadget]];
      const eid = (key) => nodeOf(s, key).eid;
      const spoon = eid(b.el.spoon);
      let n = 0;
      for (const [tree, fields] of trees) {
        for (const [field, value] of Object.entries(fields)) {
          n += 1;
          const atom = `atom-${n}`;
          if (!nodeOf(s, value)) s.nodes.push({ eid: `value-${n}`, labels: ['TapestryValue', 'TapestryNode'], props: { tapestryKey: value } });
          const at = eid(value);
          s.nodes.push({ eid: atom, labels: ['Atom', 'TapestryNode'], props: { tapestryKey: `00000000-0000-4000-8000-00000000000${n}` } });
          for (const [type, from, to] of [[TYPES.INTO, spoon, atom], [TYPES.OF, atom, eid(tree[field])], [TYPES.VALUE, atom, at]]) s.rels.push({ eid: `${atom}-${type}`, type, from, to, props: {} });
        }
      }
    },
  });
  const read = (id) => get(id, 'check-reduction-readiness', { node: b.el.spoon, pov: 'everyone' });
  const r = W.run(w, [read('was'), post('n', 'update-concept', { concept: b.gadget.conceptHeader, name: 'gizmo', plural: 'gizmos' }), read('now')]);
  const matchOf = (id) => r.data(id).atoms.match;
  assert(matchOf('was').outcome === 'passes', `RE22: its Atoms match at the start; got ${show(r.data('was').atoms)}`);
  assert(r.data('n').elementsRenamed === FOLLOW.length && said(r.state(), b.el.spoon)[0] === 'gizmo: spoon', `RE22: the rename reaches it; got ${show(r.data('n')).slice(0, 300)}`);
  assert(matchOf('now').outcome === 'fails' && show(matchOf('now').differences.map((d) => d.path)) === show(['word.name', 'word.title']), `RE22: its stored name and title alone differ; got ${show(matchOf('now'))}`);
});

test("RE23 [AC2]: an element made in a concept that holds this one's old name and slug stays", async () => {
  const { where, c, tool } = await main();
  const w = W.start({ from: where, label: 'rename-elements-twin-' });
  // tool takes gadget's name and its slug, which gizmo still holds, so chisel reads "gadget--chisel", as gizmo's own do.
  const a = W.run(w, [post('n', 'update-concept', { concept: tool.conceptHeader, name: 'gadget', slug: 'gadget' }), post('e', 'create-element', { concept: tool.conceptHeader, name: 'chisel' })]);
  a.data('n');
  const chisel = a.data('e').element.tapestryKey;
  assert(W.jsonOf(a.state(), chisel).word.slug === 'gadget--chisel', 'RE23: the path under test: its slug names no concept apart');
  const b = W.run(w, [post('add', 'add-to-concept', { node: chisel, concept: c }), post('own', 'update-concept', { concept: c, name: 'gizmo' }), post('next', 'update-concept', { concept: c, name: 'doodad' })]);
  b.data('add');
  assert(b.data('own').outcome === 'unchanged' && b.data('next').elementsRenamed > 0, 'RE23: the path under test ran');
  assert(show(said(b.state(), chisel)) === show(['gadget: chisel', 'Gadget: chisel']), `RE23 (${ADR} Amendment 1): its address says where it was made; got ${show(said(b.state(), chisel))}`);
  const mine = W.run(w, [post('n', 'update-concept', { concept: tool.conceptHeader, name: 'chisel kind' })]);
  mine.data('n');
  assert(said(mine.state(), chisel)[0] === 'chisel kind: chisel', `RE23: and it follows its own concept; got ${show(said(mine.state(), chisel))}`);
});

test("RE24 [AC2]: a node of firmware's own stays while firmware safety is on", async () => {
  const b = await before();
  // The list names spoon, as if firmware had made it: spoon's address goes where the list keeps firmware's nodes.
  const edit = (s) => {
    const spoon = nodeOf(s, b.el.spoon).props.uuid;
    const list = s.nodes.find((n) => typeof n.props.uuid === 'string' && n.props.uuid.endsWith(':installed-firmware'));
    editJson(s, list.props.tapestryKey, (j) => { j.graph.nodes.push({ slug: spoon, uuid: spoon, name: 'spoon' }); });
  };
  const rename = async (safety) => { const w = W.start({ from: b.where, label: `rename-elements-firmware-${safety}-`, edit }); const r = W.run(w, [post('n', 'update-concept', { concept: b.gadget.conceptHeader, name: 'gizmo' })], { safety }); return { x: r.data('n'), now: r.state() }; };
  const on = await rename('on');
  assert(on.x.elementsRenamed === FOLLOW.length - 1 && said(on.now, b.el.spoon)[0] === 'gadget: spoon' && said(on.now, b.el.fork)[0] === 'gizmo: fork', `RE24 (${ADR} Amendment 1): it alone stays; got ${show([on.x.elementsRenamed, said(on.now, b.el.spoon)])}`);
  const off = await rename('off');
  assert(off.x.elementsRenamed === FOLLOW.length && said(off.now, b.el.spoon)[0] === 'gizmo: spoon', `RE24: with it off it follows, as graph update-node allows; got ${show([off.x.elementsRenamed, said(off.now, b.el.spoon)])}`);
});

test("RE25 [AC2]: a field of the word block named like one of JavaScript's own stays", async () => {
  const { now, el } = await renamed('rename-elements-field-', (s, e) => editJson(s, e.spoon, (j) => { j.word.constructor = 'mine'; j.word.toString = 'mine too'; }));
  const { word } = W.jsonOf(now, el.spoon);
  assert(word.name === 'gizmo: spoon' && word.constructor === 'mine' && word.toString === 'mine too', `RE25: got ${show(word)}`);
});

test('RE26 [AC5]: a title written by hand on the header: the same names again change nothing', async () => {
  const { where, c } = await main();
  const w = W.start({ from: where, label: 'rename-elements-title-', edit: (s) => editJson(s, c, (j) => { j.conceptHeader.oTitles.singular = 'The Gizmo'; }) });
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo' })]);
  const x = r.data('n');
  assert(x.outcome === 'unchanged' && x.change === null && x.elementsRenamed === 0, `RE26 (${ADR} Amendment 1): no element holds an earlier name; got ${show([x.outcome, x.change, x.elementsRenamed])}`);
});

test('RE27 [AC5, AC6]: the name the concept holds given beside a new plural mends and retries its elements too', async () => {
  const { where, c, el, ids } = await older();
  const w = W.start({ from: where, label: 'rename-elements-plural-', edit: (s) => editJson(s, el.fork, (j) => { j.word.name = 'my fork'; }) });
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo', plural: 'gizmoes' })]);
  const x = r.data('n');
  assert(show(x.changed) === show(['plural']) && x.elementsRenamed === ids.length, `RE27 (${ADR} Amendment 1): got ${show([x.changed, x.elementsRenamed])}`);
  for (const id of ids) assert(said(r.state(), el[id])[0] === `gizmo: ${id}`, `RE27 ${id}: got ${show(said(r.state(), el[id]))}`);
  assert(storedSaid(r.store(), el.fork)[0] === 'my fork', `RE27: an element whose stored JSON was behind is stored again; got ${show(storedSaid(r.store(), el.fork))}`);
});

/** The element's address given a d-tag that names no concept, as one given by hand does. */
const plainly = (s, key) => { nodeOf(s, key).props.uuid = `39999:${nodeOf(s, key).props.pubkey}:by-hand-${key.slice(0, 2)}`; };

test('RE28 [AC1]: an element taken out of the concept and put back, while in another as well, follows', async () => {
  const b = await before();
  const c = b.gadget.conceptHeader;
  const w = W.start({ from: b.where, label: 'rename-elements-back-' });
  const r = W.run(w, [post('out', 'remove-from-concept', { node: b.el.fork, concept: c }), post('back', 'add-to-concept', { node: b.el.fork, concept: c }), post('n', 'update-concept', { concept: c, name: 'gizmo' })]);
  for (const id of ['out', 'back', 'n']) r.data(id);
  assert(show(W.jsonOf(r.state(), b.el.fork).word.wordTypes) === show(['word', 'tool', 'gadget']), `RE28: the path under test: the other concept's key comes first; got ${show(W.jsonOf(r.state(), b.el.fork).word.wordTypes)}`);
  assert(said(r.state(), b.el.fork)[0] === 'gizmo: fork', `RE28 (${ADR} Amendment 1): its address says it was made here; got ${show(said(r.state(), b.el.fork))}`);
});

test('RE29 [AC2]: an address that says nothing: the slug and the word types tell where an element was made', async () => {
  // Each reads "gadget: …" at an address given by hand: spoon as it was made, knife with tool's slug, fork with tool's key.
  const { x, now, el } = await renamed('rename-elements-by-hand-', (s, e) => {
    for (const id of ['spoon', 'knife', 'fork']) plainly(s, e[id]);
    editJson(s, e.knife, (j) => { j.word.slug = 'tool--knife'; });
    editJson(s, e.fork, (j) => { j.word.wordTypes = ['word', 'tool', 'gadget']; });
  });
  assert(show(['spoon', 'knife', 'fork'].map((id) => said(now, el[id])[0])) === show(['gizmo: spoon', 'gadget: knife', 'gadget: fork']), `RE29 (${ADR} Amendment 1): got ${show(['spoon', 'knife', 'fork'].map((id) => said(now, el[id])[0]))}`);
  assert(x.elementsRenamed === FOLLOW.length - 2, `RE29: and the rest follow; got ${show(x.elementsRenamed)}`);
});

test('RE30 [AC1]: a header with no key: its elements follow a second rename too', async () => {
  const b = await before();
  const c = b.gadget.conceptHeader;
  const w = W.start({ from: b.where, label: 'rename-elements-keyless-', edit: (s) => { editJson(s, c, (j) => { delete j.conceptHeader.oKeys; }); plainly(s, b.el.spoon); } });
  const r = W.run(w, [post('one', 'update-concept', { concept: c, name: 'gizmo' }), post('two', 'update-concept', { concept: c, name: 'doodad' })]);
  for (const id of ['one', 'two']) r.data(id);
  for (const id of ['spoon', 'knife']) assert(said(r.state(), b.el[id])[0] === `doodad: ${id}`, `RE30 ${id} (${ADR} Amendment 1): the key its name gives moved, and tells nothing; got ${show(said(r.state(), b.el[id]))}`);
});

test("RE31 [AC2]: the installed-firmware record stays when firmware's concept graph is renamed with firmware safety off", async () => {
  const b = await before();
  const record = (s) => s.nodes.find((n) => typeof n.props.uuid === 'string' && n.props.uuid.endsWith(':installed-firmware')).props.tapestryKey;
  const header = (s) => s.nodes.find((n) => n.labels.includes('ConceptHeader') && /^39998:[0-9a-f]+:graph$/.test(n.props.uuid)).props.tapestryKey;
  // The record's node is named as lifecycle seed-firmware names it, so its word block is "<concept>: <its name>".
  const w = W.start({ from: b.where, label: 'rename-elements-record-', edit: (s) => { for (const p of ['name', 'tapestryValue']) nodeOf(s, record(s)).props[p] = 'installed firmware'; } });
  const was = W.stateOf(w);
  const key = record(was);
  assert(said(was, key)[0] === 'graph: installed firmware' && W.relsOf(was, { type: 'HAS_ELEMENT', to: key }).length > 0, `RE31: the path under test: it is an element of graph; got ${show(said(was, key))}`);
  const r = W.run(w, [post('n', 'update-concept', { concept: header(was), name: 'diagram' })], { safety: 'off' });
  assert(r.data('n').changed.includes('name'), 'RE31: graph is renamed');
  same(`RE31 (${ADR} Amendment 1)`, was, r.state(), key);
});

test('RE32 [AC1]: an address given by hand that ends in a date: its element follows', async () => {
  const { now, el } = await renamed('rename-elements-dated-', (s, e) => { nodeOf(s, e.spoon).props.uuid = `39999:${nodeOf(s, e.spoon).props.pubkey}:spoon-20261225`; });
  assert(said(now, el.spoon)[0] === 'gizmo: spoon', `RE32 (${ADR} Amendment 1): the date is no concept's hash; got ${show(said(now, el.spoon))}`);
});

test('RE33 [AC2]: a header with no key: an element whose address alone says it was made in another concept stays', async () => {
  const b = await before();
  const c = b.gadget.conceptHeader;
  // mallet, made in tool, reads as gadget's own in all but its address, and gadget has no key to tell its word types by.
  const w = W.start({
    from: b.where,
    label: 'rename-elements-address-',
    edit: (s) => {
      editJson(s, c, (j) => { delete j.conceptHeader.oKeys; });
      editJson(s, b.el.mallet, (j) => { Object.assign(j.word, { name: 'gadget: mallet', title: 'Gadget: mallet', slug: 'gadget--mallet' }); });
    },
  });
  const r = W.run(w, [post('n', 'update-concept', { concept: c, name: 'gizmo' })]);
  r.data('n');
  assert(said(r.state(), b.el.spoon)[0] === 'gizmo: spoon', 'RE33: the path under test ran');
  assert(show(said(r.state(), b.el.mallet)) === show(['gadget: mallet', 'Gadget: mallet']), `RE33 (${ADR} Amendment 1): got ${show(said(r.state(), b.el.mallet))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
