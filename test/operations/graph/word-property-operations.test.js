'use strict';
/**
 * The property operations on the concept word, whose JSON Schema has graphContext beside its own section. Its own suite,
 * found and run by test/operations.test.js.
 *   Story: engineering-team/stories/word-property-nodes/1-property-operations-accept-word.md (AC1, AC2, AC3, AC5)
 *   ADR:   engineering-team/decisions/word-property-nodes/0001-word-keeps-graph-context-and-writes-refresh-the-lmdb.md
 *          (Decisions 1 to 4 and 6)
 *   Plan:  engineering-team/stories/word-property-nodes/1-property-operations-accept-word.test-plan.md
 * Which nodes each write refreshes in the Tapestry LMDB (AC4) is property-refresh-after-write.test.js's.
 *
 * Stack-free, over test/helpers/wordPropertyFixtures.js: the graph a firmware install makes, on which word has the two
 * faults david.tapestry.ninja and staging have, and a Tapestry LMDB the real derive step filled. The runs of WP1 to WP6
 * use the real refresh, so the tab's read (graph check-reduction-readiness, which reads only the Tapestry LMDB) sees what
 * a person would.
 *
 *   WP1  one set-schema of word's own JSON Schema: six property nodes directly under its primary property, definitions,
 *        both of the tab's rows for word's JSON Schema passing in the next read, no word that stopped fitting
 *   WP2  the same again: unchanged, no change entry, the graph as it was but for a refresh's time stamp
 *   WP3  describe-concept no longer reports not-wrapped, before the write or after; list-properties shows each field with
 *        its node
 *   WP4  a field added to word, changed and removed, under the rules of any concept; after each, everything outside word
 *        is as it was, and graphContext keeps its place
 *   WP5  a word field's allowed values taken from another concept, and taken back; the outside as it was
 *   WP6  a word field can be marked (Decision 6)
 *   WP7  set-schema refuses a JSON Schema that leaves out or changes anything outside word: graph-context-kept, 409, each
 *        part named and no other; nothing written
 *   WP8  what isn't a change is taken: other key order, the four fill-ins left out; and word's own section changed
 *   WP8b when $schema is what differs, the refusal gives word's own (Amendment 1.5, which the review brought)
 *   WP9  a current JSON Schema with no graphContext has nothing to lose: the given one is taken. One that can't be read is
 *        answered as any other concept's is (today the write is refused invalid-fields, its node having lost its word)
 *   WP10 firmware safety on, or never set: all six operations refuse word (firmware-concept), whatever schema is given;
 *        the graph and the Tapestry LMDB as they were
 *   WP11 every other concept with a second top-level section is refused in today's words, and so is word with a third; the
 *        graph and the Tapestry LMDB as they were. WP11b: a concept nobody has is refused for that first
 *   WP12 with no assistant key to know word by, word reads as it does today; and no element is made for word by hand
 *   WP13 the declarations: graph-context-kept in set-schema's refusals; both not-wrapped refusals say word is the exception
 *
 * EXPECTED at Test Design: all fail but WP11 and WP12, which are guards. set-schema refuses word's own JSON Schema 400
 * not-wrapped (its top-level properties are "word" and "graphContext"), and describe-concept reports the same. WP7's
 * no-graph-context and all-gone fail because set-schema takes them today (200), which loses graphContext.
 */

const W = require('../../helpers/wordPropertyFixtures');
const S = require('../../helpers/graphOpsSuite');

const { SIX, TA, assert, show, copy, same, post, get } = W;
const { test, run } = S.makeSuite('operations: the property operations on the concept word (word-property-nodes #1)');
const ADR = 'ADR word-property-nodes/0001';
const DRAFT = 'https://json-schema.org/draft/2020-12/schema';
const NOBODY = '00000000-0000-4000-8000-0000000000bb';
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const edited = (doc, fn) => { const d = copy(doc); fn(d); return d; };
const docIn = (state, key) => { const j = W.jsonOf(state, key); return j && j.jsonSchema; };
const operationsIn = (state) => W.entries(state).map((e) => e.operation);
const fieldsOf = (list) => (list || []).map((p) => p.field);

/** The outside of word's JSON Schema is exactly as `was`: every part, and the order of its top-level properties. */
function outsideKept(state, keys, was, when, { filled = [] } = {}) {
  const doc = docIn(state, keys.wordSchema);
  assert(doc && doc.properties, `${when}: word's JSON Schema node still holds a JSON Schema; got ${show(doc).slice(0, 200)}`);
  const now = W.outside(doc);
  const want = W.outside(was);
  for (const k of filled) want[k] = now[k];
  const parts = [...new Set([...Object.keys(now), ...Object.keys(want)])].filter((k) => k !== 'properties' && !same(now[k], want[k]));
  assert(same(now.properties.graphContext, want.properties.graphContext), `${when} (AC3): graphContext is exactly as it was; got ${show(now.properties.graphContext).slice(0, 300)}`);
  assert(parts.length === 0, `${when} (AC3): what judges graphContext is exactly as it was; these differ: ${parts.join(', ')}`);
  assert(show(Object.keys(doc.properties)) === show(Object.keys(was.properties)), `${when} (${ADR} Decision 2): the top-level properties are the same, in their order; got ${show(Object.keys(doc.properties))}`);
  return doc;
}

/** The tab's row for one of a word's JSON Schemas, by its concept's name. */
function tabRow(data, concept) {
  const e = (data.schemas || []).find((x) => x.concept && x.concept.name === concept);
  assert(e, `check-reduction-readiness lists the JSON Schema of ${concept}; got ${show((data.schemas || []).map((x) => x.concept && x.concept.name))}`);
  return e;
}

/* ───────────────────────── one write, then the tab ───────────────────────── */

const fixed = once(async () => {
  const f = W.fresh();
  const k = f.keys;
  const where = W.start({ label: 'word-fixed-' });
  const tab = (id) => [get(`${id}-schema`, 'check-reduction-readiness', { node: k.dogSchema }), get(`${id}-header`, 'check-reduction-readiness', { node: k.dog })];
  const before = W.run(where, [...tab('before'), get('dc-before', 'describe-concept', { concept: k.word }), get('lp-before', 'list-properties', { concept: k.word })]);
  const start = before.state();
  const first = W.run(where, [post('set', 'set-schema', { concept: k.word, schema: f.own }), ...tab('after'), get('dc-after', 'describe-concept', { concept: k.word }), get('lp-after', 'list-properties', { concept: k.word })]);
  const state = first.state();
  const again = W.run(where, [post('again', 'set-schema', { concept: k.word, schema: f.own })]);
  return { f, k, where, before, start, first, state, again, last: again.state() };
});

test('WP1 [AC1]: one set-schema of word\'s own JSON Schema gives its six fields their nodes and passes both of the tab\'s rows', async () => {
  const { f, k, before, start, first, state } = await fixed();
  // The start is what the two instances have: neither row passes, and word has no property node.
  for (const id of ['before-schema', 'before-header']) {
    const row = tabRow(before.data(id), 'word');
    assert(row.ownSchemas.outcome === 'fails' && row.propertyTreeMatch.outcome === 'fails', `WP1's start: on a fresh install neither row passes for word's JSON Schema; got ${show({ own: row.ownSchemas.outcome, tree: row.propertyTreeMatch.outcome })}`);
  }
  assert(Object.keys(W.childrenOf(start, k.wordPrimary)).length === 0 && !('definitions' in docIn(start, k.wordSchema)), "WP1's start: word has no property node and its JSON Schema no definitions");

  const d = first.data('set');
  assert(d.outcome === 'set', `WP1: outcome set; got ${show(d.outcome)}`);
  assert(show(fieldsOf(d.caughtUp.added)) === show(SIX), `WP1: the answer names the six fields given a node; got ${show(fieldsOf(d.caughtUp.added))}`);
  assert(show(d.filledIn) === show(['definitions']), `WP1: definitions is filled in, and nothing else; got ${show(d.filledIn)}`);
  const kids = W.childrenOf(state, k.wordPrimary);
  assert(show(Object.keys(kids).sort()) === show([...SIX].sort()), `WP1: each of the six has a property node directly under word's primary property, and no other node is there; got ${show(Object.keys(kids))}`);
  for (const name of SIX) assert(W.nodeByKey(state, kids[name]).labels.includes('Property'), `WP1: ${name}'s node is a property node; got ${show(W.nodeByKey(state, kids[name]).labels)}`);
  const doc = outsideKept(state, k, f.own, 'WP1', { filled: ['definitions'] });
  assert(same(doc.definitions, {}), `WP1: its JSON Schema has definitions; got ${show(doc.definitions)}`);
  assert(same(doc.properties.word.properties, f.own.properties.word.properties), 'WP1: and its six fields as they were');

  // The next read, with no other step: the tab reads the Tapestry LMDB alone.
  for (const id of ['after-schema', 'after-header']) {
    const row = tabRow(first.data(id), 'word');
    assert(row.ownSchemas.outcome === 'passes', `WP1: "It fits its own JSON Schemas" passes for word's JSON Schema; got ${show(row.ownSchemas).slice(0, 500)}`);
    assert(row.propertyTreeMatch.outcome === 'passes', `WP1: "Its property tree and it match" passes for word's JSON Schema; got ${show(row.propertyTreeMatch).slice(0, 500)}`);
  }
  assert(d.elements.judged > 50 && d.elements.stoppedFitting.count === 0, `WP1: it judged the words with a stored JSON (more than 50), and none stopped fitting; got ${show(d.elements).slice(0, 300)}`);
  assert(show(operationsIn(state).filter((x) => x === 'graph set-schema')) === show(['graph set-schema']), 'WP1: one change entry');
  assert(d.cacheOutOfDate === false && show(d.cacheNotRebuilt) === show([]), `WP1: no stored copy is behind; got ${show({ c: d.cacheOutOfDate, n: d.cacheNotRebuilt })}`);
});

test('WP2 [AC1]: giving it the same JSON Schema again changes nothing', async () => {
  const { again, state, last } = await fixed();
  const d = again.data('again');
  assert(d.outcome === 'unchanged' && d.change === null, `WP2: unchanged, with no change entry; got ${show({ outcome: d.outcome, change: d.change })}`);
  assert(d.elements.stoppedFitting.count === 0, 'WP2: and no word stopped fitting');
  assert(W.graphOf(last, { stamps: false }) === W.graphOf(state, { stamps: false }), 'WP2: the graph is as it was, but for the time stamp a refresh leaves');
});

test('WP3 [AC2]: describe-concept reads word\'s JSON Schema into fields, and list-properties shows each with its node', async () => {
  const { k, before, first, state } = await fixed();
  const codes = (r, id) => r.data(id).problems.map((p) => p.code);
  assert(!codes(before, 'dc-before').includes('not-wrapped') && codes(before, 'dc-before').includes('tree-behind-schema'),
    `WP3 (${ADR} Decision 1): even before the write, it reads word's fields, so what it reports is the six with no node (tree-behind-schema), not not-wrapped; got ${show(before.data('dc-before').problems)}`);
  const after = first.data('dc-after');
  assert(show(codes(first, 'dc-after')) === show([]) && after.treeInLine === true, `WP3: after it, no problem is left and the tree says what the JSON Schema says; got ${show({ problems: after.problems, treeInLine: after.treeInLine })}`);
  assert(show(after.properties.map((p) => p.path.join('.')).sort()) === show([...SIX].sort()), `WP3: its properties are the six; got ${show(after.properties.map((p) => p.path))}`);

  assert(show([...before.data('lp-before').schemaFields.withNoNode].sort()) === show([...SIX].sort()), "WP3's start: list-properties names the six as fields with no property node");
  const lp = first.data('lp-after');
  const kids = W.childrenOf(state, k.wordPrimary);
  assert(lp.schemaFields.read === true && show(lp.schemaFields.withNoNode) === show([]), `WP3: no field is without a node; got ${show(lp.schemaFields)}`);
  for (const name of SIX) assert(lp.properties.some((p) => p.tapestryKey === kids[name] && p.name === name && p.parents.some((x) => x.tapestryKey === k.wordPrimary)), `WP3: ${name} is listed with its property node, under the primary property`);
});

/* ───────────────────────── word's fields, changed one at a time ───────────────────────── */

/** Each write in a run of its own, so the graph can be read after it. */
const edits = once(async () => {
  const { f, k, where } = await fixed();
  const base = W.start({ from: where, label: 'word-edits-' });
  const doc0 = docIn(W.stateOf(base), k.wordSchema);
  const step = (id, name, body) => { const r = W.run(base, [post(id, name, body)], { real: false }); return { r, state: r.state(), data: () => r.data(id) }; };
  const out = { f, k, doc0 };
  out.add = step('add', 'add-property', { concept: k.word, name: 'mood', type: 'string', description: 'How the word feels.' });
  const mood = W.childrenOf(out.add.state, k.wordPrimary).mood;
  out.mood = mood;
  out.clash = step('clash', 'add-property', { concept: k.word, name: 'slug', type: 'number' });
  out.origin = step('origin', 'add-property', { concept: k.word, name: 'origin', type: 'object' });
  out.place = step('place', 'add-property', { concept: k.word, name: 'place', type: 'string', parent: W.childrenOf(out.origin.state, k.wordPrimary).origin || NOBODY });
  out.update = step('update', 'update-property', { property: mood || NOBODY, description: 'How it feels today.', required: true });
  out.relax = step('relax', 'update-property', { property: mood || NOBODY, required: false });
  out.enumerate = step('enumerate', 'enumerate', { property: mood || NOBODY, source: k.image });
  out.unenumerate = step('unenumerate', 'unenumerate', { property: mood || NOBODY });
  out.remove = step('remove', 'remove-property', { property: mood || NOBODY });
  return out;
});

test('WP4 [AC2, AC3]: a field is added to word, changed and removed, as in any concept, and the rest of its JSON Schema stays', async () => {
  const { k, doc0, mood, add, clash, update, relax, remove } = await edits();
  const a = add.data();
  assert(a.outcome === 'added' && show(a.property.path) === show(['mood']) && mood === a.property.property, `WP4: mood is added, its node under the primary property; got ${show(a).slice(0, 300)}`);
  let doc = outsideKept(add.state, k, doc0, 'WP4, after add-property');
  assert(same(doc.properties.word.properties.mood, { type: 'string', description: 'How the word feels.' }), `WP4: the JSON Schema has the field; got ${show(doc.properties.word.properties.mood)}`);
  assert(show(Object.keys(doc.properties.word.properties)) === show([...SIX, 'mood']), 'WP4: after the six');

  const c = clash.r.refused('clash', 409, 'name-in-use');
  assert(/slug/.test(c.error), `WP4: "the same rules as in any other concept": slug is taken; got ${show(c.error)}`);

  const u = update.data();
  assert(u.outcome === 'updated', `WP4: mood is updated; got ${show(u.outcome)}`);
  doc = outsideKept(update.state, k, doc0, 'WP4, after update-property');
  assert(doc.properties.word.required.includes('mood') && doc.properties.word.properties.mood.description === 'How it feels today.', `WP4: required, with its new description; got ${show({ required: doc.properties.word.required, mood: doc.properties.word.properties.mood })}`);
  assert(u.elements.stoppedFitting.count > 0, `WP4: a required field no word holds: the answer reports the words that stopped fitting, as for any concept; got ${show(u.elements).slice(0, 300)}`);
  assert(relax.data().outcome === 'updated' && relax.data().elements.stoppedFitting.count === 0, 'WP4: and optional again');

  const r = remove.data();
  assert(r.outcome === 'removed' && show(fieldsOf(r.removed)) === show(['mood']), `WP4: mood is removed; got ${show(r).slice(0, 300)}`);
  doc = outsideKept(remove.state, k, doc0, 'WP4, after remove-property');
  assert(!('mood' in doc.properties.word.properties) && !W.nodeByKey(remove.state, mood), 'WP4: its field and its node are gone');
});

test('WP4b [AC2, AC3]: a field with a field under it is added to word the same way', async () => {
  const { k, doc0, origin, place } = await edits();
  assert(origin.data().outcome === 'added' && place.data().outcome === 'added', `WP4b: origin is added, and place under it; got ${show([origin.data().outcome, place.data().outcome])}`);
  const at = W.childrenOf(place.state, k.wordPrimary).origin;
  assert(at && show(Object.keys(W.childrenOf(place.state, at))) === show(['place']), 'WP4b: origin is under the primary property, and place under origin');
  outsideKept(place.state, k, doc0, 'WP4b, after add-property');
});

test('WP5 [AC2, AC3]: a word field\'s values can be taken from another concept, and taken back', async () => {
  const { k, doc0, mood, add, enumerate, unenumerate } = await edits();
  assert(add.data().outcome === 'added', "WP5's setup: word has the field mood");
  const e = enumerate.data();
  assert(e.outcome === 'enumerated' && e.property.property === mood, `WP5: enumerated; got ${show(e).slice(0, 300)}`);
  assert(W.relsOf(enumerate.state, { type: 'ENUMERATES', to: mood }).length === 1, 'WP5: the link is there');
  outsideKept(enumerate.state, k, doc0, 'WP5, after enumerate');
  assert(unenumerate.data().outcome === 'unenumerated' && W.relsOf(unenumerate.state, { type: 'ENUMERATES', to: mood }).length === 0, `WP5: and taken back; got ${show(unenumerate.data().outcome)}`);
  outsideKept(unenumerate.state, k, doc0, 'WP5, after unenumerate');
});

test('WP6 [Decision 6]: a field of word can be marked, as in any concept', async () => {
  const { k, where, first } = await fixed();
  assert(first.data('set').outcome === 'set', "WP6's setup: word's fields have their nodes");
  const r = W.run(W.start({ from: where, label: 'word-mark-' }), [post('mark', 'mark-field', { concept: k.word, field: 'title' })], { real: false });
  const d = r.data('mark');
  assert(d.outcome === 'marked', `WP6: word's title is found at the top of its section and marked; got ${show(d).slice(0, 400)}`);
});

/* ───────────────────────── what set-schema refuses for word, and what it takes ───────────────────────── */

/** Each: its id, the edit of word's own JSON Schema, and the parts the refusal names. */
const KEPT = [
  ['no-graph-context', (d) => { delete d.properties.graphContext; }, ['properties.graphContext']],
  ['graph-context-changed', (d) => { delete d.properties.graphContext.properties.derivedAt; }, ['properties.graphContext']],
  ['not-required', (d) => { d.required = ['word']; }, ['required']],
  ['no-all-of', (d) => { delete d.allOf; }, ['allOf']],
  ['defs-changed', (d) => { d.$defs = { ...d.$defs, more: { type: 'string' } }; }, ['$defs']],
  ['new-keyword', (d) => { d.anyOf = [{ required: ['graphContext'] }]; }, ['anyOf']],
  ['closed', (d) => { d.additionalProperties = false; }, ['additionalProperties']],
  ['title', (d) => { d.title = 'Another title'; }, ['title']],
  ['all-gone', (d) => { delete d.properties.graphContext; delete d.allOf; delete d.$defs; d.required = ['word']; }, ['$defs', 'allOf', 'properties.graphContext', 'required']],
];
/** Every name a refusal could give a part; one that names a part that didn't change is wrong. */
const PARTS = [...new Set(KEPT.flatMap((x) => x[2]))];

const refusals = once(async () => {
  const f = W.fresh();
  const { where } = await fixed();
  const reqs = KEPT.map(([id, fn]) => post(id, 'set-schema', { concept: f.keys.word, schema: edited(f.own, fn) }));
  const go = (w, list) => { const graph0 = W.graphOf(W.stateOf(w)); const store0 = show(W.dumpStore(w.dir)); return { ids: list.map((q) => q.id), graph0, store0, r: W.run(w, list) }; };
  // Over word as an install leaves it, every one; over word put right, the first and the last: the rule doesn't wait for the fix.
  return { raw: go(W.start({ label: 'word-kept-raw-' }), reqs), right: go(W.start({ from: where, label: 'word-kept-right-' }), [reqs[0], reqs[reqs.length - 1]]) };
});

for (const [id, , parts] of KEPT) {
  test(`WP7 [AC3] ${id}: set-schema refuses it and names ${parts.join(', ')}`, async () => {
    const x = await refusals();
    for (const which of ['raw', 'right'].filter((w) => x[w].ids.includes(id))) {
      const b = x[which].r.refused(id, 409, 'graph-context-kept');
      assert(b.input === 'schema', `WP7 ${id}: its input is schema; got ${show(b.input)}`);
      const named = PARTS.filter((p) => b.error.split(/[\s,:;]+/).map((w) => w.replace(/\.$/, '')).includes(p)).sort();
      assert(show(named) === show([...parts].sort()), `WP7 ${id} (${ADR} Decision 4): it names each part that differs, and no other; it named ${show(named)} in ${show(b.error)}`);
      assert(/Nothing changed\.$/.test(b.error), `WP7 ${id}: and says nothing changed; got ${show(b.error)}`);
    }
  });
}

test('WP7 [AC3, AC5]: and none of them wrote anything, to the graph or to the Tapestry LMDB', async () => {
  const x = await refusals();
  for (const which of ['raw', 'right']) {
    const { r, ids, graph0, store0 } = x[which];
    for (const id of ids) r.refused(id, 409, 'graph-context-kept');
    assert(W.graphOf(r.state()) === graph0, `WP7 (${which}): the graph is as it was`);
    assert(show(r.puts) === show([]) && show(r.store()) === store0, `WP7 (${which}): nothing was put in the Tapestry LMDB; got ${show(r.puts)}`);
  }
});

const taken = once(async () => {
  const f = W.fresh();
  const k = f.keys;
  const { where } = await fixed();
  const reversed = (x) => (Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).reverse().map((key) => [key, reversed(x[key])])) : x);
  const one = (label, schema, edit = null, from = null) => {
    const r = W.run(W.start({ from, edit, label }), [post('set', 'set-schema', { concept: k.word, schema })], { real: false });
    return { r, state: r.state() };
  };
  const setDoc = (fn, names = ['wordSchema']) => (state, keys) => {
    for (const name of names) {
      const tag = W.relsOf(state, { type: 'HAS_TAG', from: keys[name] }).map((x) => x.toNode).find((t) => t.props.type === 'json');
      assert(tag, `WP9's setup: ${name} has a json tag`);
      tag.props.value = JSON.stringify(fn(JSON.parse(tag.props.value)));
    }
  };
  const spoiled = W.run(W.start({ label: 'word-unreadable-', edit: setDoc((j) => ({ ...j, jsonSchema: 'not a JSON object' }), ['wordSchema', 'imageSchema']) }), [
    post('word', 'set-schema', { concept: k.word, schema: f.own }),
    post('image', 'set-schema', { concept: k.image, schema: { type: 'object', properties: { image: { type: 'object', properties: { name: { type: 'string' } } } } } }),
  ], { real: false });
  return {
    f,
    k,
    reordered: one('word-reordered-', edited(f.own, (d) => { d.properties = reversed(d.properties); d.$defs = reversed(d.$defs); }), null, where),
    unfilled: one('word-unfilled-', edited(f.own, (d) => { delete d.$schema; delete d.type; }), null, where),
    section: one('word-section-', edited(f.own, (d) => { d.properties.word.properties.mood = { type: 'string' }; delete d.properties.word.properties.title; }), null, where),
    without: one('word-without-', f.own, setDoc((j) => { delete j.jsonSchema.properties.graphContext; j.jsonSchema.required = ['word']; delete j.jsonSchema.allOf; return j; })),
    spoiled,
  };
});

test('WP8 [AC3, Decision 4]: other key order, or a fill-in left out, is no change; and word\'s own section may change', async () => {
  const t = await taken();
  for (const id of ['reordered', 'unfilled']) {
    t[id].r.data('set'); // 200, so it is taken
    const doc = docIn(t[id].state, t.k.wordSchema);
    assert(same(W.outside(doc), { ...W.outside(t.f.own), $schema: DRAFT, type: 'object', definitions: {} }), `WP8 ${id}: the outside of word is as it was, the fill-ins filled in; got ${show(W.outside(doc)).slice(0, 300)}`);
  }
  const d = t.section.r.data('set');
  assert(d.outcome === 'set' && show(fieldsOf(d.added)) === show(['mood']) && show(fieldsOf(d.removed)) === show(['title']), `WP8 section: word's own fields change: mood in, title out; got ${show({ outcome: d.outcome, added: fieldsOf(d.added), removed: fieldsOf(d.removed) })}`);
  outsideKept(t.section.state, t.k, t.f.own, 'WP8 section', { filled: ['definitions'] });
});

test('WP8b [AC3, Amendment 1.5]: when $schema is what differs, the refusal gives word\'s own, and giving that is taken', async () => {
  const f = W.fresh();
  const k = f.keys;
  const OLD = 'http://json-schema.org/draft-07/schema#';
  const where = W.start({ label: 'word-dialect-', edit: (state) => {
    const node = W.nodeByKey(state, k.wordSchema);
    const tag = state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === node.eid).map((r) => state.nodes.find((n) => n.eid === r.to)).find((t) => t.props.type === 'json');
    const json = JSON.parse(tag.props.value);
    json.jsonSchema = { ...json.jsonSchema, $schema: OLD };
    tag.props.value = JSON.stringify(json);
  } });
  const { $schema, ...bare } = docIn(W.stateOf(where), k.wordSchema);
  assert($schema === OLD, `WP8b's setup: word's JSON Schema has the older $schema; got ${show($schema)}`);
  const given = (schema) => W.run(where, [post('set', 'set-schema', { concept: k.word, schema })]);
  const no = given(bare).refused('set', 409, 'graph-context-kept');
  const text = show(no && no.body ? no.body : no);
  assert(text.includes('$schema') && text.includes(OLD), `WP8b (${ADR} Amendment 1.5): it names $schema and gives word's own, which describe-concept leaves out; got ${text.slice(0, 700)}`);
  assert(given({ $schema: OLD, ...bare }).data('set').outcome === 'set', 'WP8b: with that $schema it is taken');
});

test('WP9 [Decision 4]: a current JSON Schema with no graphContext has nothing to lose, so the given one is taken', async () => {
  const t = await taken();
  const d = t.without.r.data('set');
  assert(d.outcome === 'set', `WP9: taken; got ${show(d).slice(0, 300)}`);
  outsideKept(t.without.state, t.k, t.f.own, 'WP9', { filled: ['definitions'] });
  assert(show(Object.keys(W.childrenOf(t.without.state, t.k.wordPrimary)).sort()) === show([...SIX].sort()), 'WP9: with the six property nodes');
  // One that can't be read: word is answered as any other concept is, whatever that answer is.
  const word = t.spoiled.req('word');
  const image = t.spoiled.req('image');
  assert(word.status === image.status && word.body.code === image.body.code && word.body.error === image.body.error,
    `WP9: a current JSON Schema that can't be read is answered as image's is; image got ${image.status} ${show(image.body).slice(0, 200)}, word ${word.status} ${show(word.body).slice(0, 200)}`);
});

/* ───────────────────────── what is refused as before ───────────────────────── */

test('WP10 [AC5]: with firmware safety on, all six operations refuse word, and nothing changes', async () => {
  const { f, k, where, state } = await fixed();
  const slug = W.childrenOf(state, k.wordPrimary).slug;
  for (const safety of ['on', 'absent']) {
    const w = W.start({ from: where, label: `word-safety-${safety}-` });
    const g0 = W.graphOf(W.stateOf(w));
    const s0 = show(W.dumpStore(w.dir));
    const reqs = [
      post('set', 'set-schema', { concept: k.word, schema: f.own }),
      post('set-lost', 'set-schema', { concept: k.word, schema: edited(f.own, KEPT[0][1]) }),
      post('add', 'add-property', { concept: k.word, name: 'mood', type: 'string' }),
      post('update', 'update-property', { property: slug, description: 'another' }),
      post('remove', 'remove-property', { property: slug }),
      post('enumerate', 'enumerate', { property: slug, source: k.image }),
      post('unenumerate', 'unenumerate', { property: slug }),
    ];
    const r = W.run(w, reqs, { safety });
    for (const q of reqs) {
      const b = r.refused(q.id, 409, 'firmware-concept');
      assert(/^word \(/.test(b.error) && /Nothing changed\./.test(b.error), `WP10 (${safety}) ${q.id}: today's words, naming word; got ${show(b.error)}`);
    }
    assert(W.graphOf(r.state()) === g0, `WP10 (${safety}): the graph is as it was`);
    assert(show(r.puts) === show([]) && show(r.store()) === s0, `WP10 (${safety}): and so is the Tapestry LMDB`);
  }
});

test('WP11 [AC5]: every other concept with a second top-level section is refused in the same words as before', async () => {
  const f = W.fresh();
  const k = f.keys;
  const w = W.start({ label: 'word-others-' });
  const setup = W.run(w, [post('gadget', 'create-concept', { name: 'gadget' }), post('coat', 'add-property', { concept: k.image, name: 'coat', type: 'string' })], { real: false });
  const G = setup.data('gadget').concept.conceptHeader;
  const g0 = W.graphOf(setup.state());
  const s0 = show(W.dumpStore(w.dir));
  const two = (a, b) => ({ type: 'object', properties: { [a]: { type: 'object', properties: { name: { type: 'string' } } }, [b]: { type: 'object' } } });
  const shape = (keys) => `That schema can't be a concept's: its top-level properties are ${keys.map((x) => `"${x}"`).join(', ')}, where a wrapped schema has one: the concept's key. Nothing changed.`;
  const dogWords = `dog (39998:${TA}:dog)'s JSON schema can't be caught up to: its top-level properties are "word", "dog", where a wrapped schema has one: the concept's key, dog. These writes keep only a wrapped schema; graph set-schema, given one, replaces it. Nothing changed.`;
  const cases = [
    ['gadget-gc', post('gadget-gc', 'set-schema', { concept: G, schema: two('gadget', 'graphContext') }), shape(['gadget', 'graphContext'])],
    ['gadget-word', post('gadget-word', 'set-schema', { concept: G, schema: two('word', 'graphContext') }), shape(['word', 'graphContext'])],
    ['image-word', post('image-word', 'set-schema', { concept: k.image, schema: f.own }), shape(['word', 'graphContext'])],
    ['graph-word', post('graph-word', 'set-schema', { concept: k.graph, schema: f.own }), shape(['word', 'graphContext'])],
    ['word-third', post('word-third', 'set-schema', { concept: k.word, schema: edited(f.own, (d) => { d.properties.more = { type: 'object' }; }) }), shape(['word', 'graphContext', 'more'])],
    ['dog-add', post('dog-add', 'add-property', { concept: k.dog, name: 'mood', type: 'string' }), dogWords],
  ];
  const r = W.run(w, [...cases.map((c) => c[1]), get('dc-dog', 'describe-concept', { concept: k.dog })]);
  for (const [id, , words] of cases) {
    const b = r.req(id).body;
    assert(b.code === 'not-wrapped' && b.error === words, `WP11 ${id}: refused not-wrapped, word for word as today; expected ${show(words)}, got ${show(b)}`);
  }
  const p = r.data('dc-dog').problems.find((x) => x.code === 'not-wrapped');
  assert(p && p.message.startsWith(`dog (39998:${TA}:dog)'s JSON schema isn't wrapped: its top-level properties are "word", "dog"`), `WP11: describe-concept says of dog what it says today; got ${show(r.data('dc-dog').problems)}`);
  assert(W.graphOf(r.state()) === g0, 'WP11: the graph is as it was');
  assert(show(r.puts) === show([]) && show(r.store()) === s0, 'WP11: and so is the Tapestry LMDB');
});

test('WP11b [Decision 3]: a concept nobody has is refused for that, whatever its JSON Schema', async () => {
  const f = W.fresh();
  const w = W.start({ label: 'word-nobody-' });
  const g0 = W.graphOf(W.stateOf(w));
  const r = W.run(w, [post('nobody', 'set-schema', { concept: NOBODY, schema: f.own })], { real: false });
  r.refused('nobody', 404, 'unknown-concept');
  assert(W.graphOf(r.state()) === g0, 'WP11b: the graph is as it was');
});

test('WP12 [Decisions 1 and 6]: with no assistant key word reads as it does today, and no element is made for word by hand', async () => {
  const f = W.fresh();
  const k = f.keys;
  const w = W.start({ label: 'word-no-assistant-' });
  const r = W.run(w, [get('dc', 'describe-concept', { concept: k.word })], { real: false, noAssistant: true });
  assert(r.data('dc').problems.some((p) => p.code === 'not-wrapped'), `WP12: word can't be told from any other concept, so its JSON Schema is reported not wrapped, as today; got ${show(r.data('dc').problems)}`);
  const made = W.run(w, [post('hand', 'create-element', { concept: k.word, name: 'a word made by hand' })], { real: false });
  const b = made.req('hand');
  assert(b.status >= 400 && b.body.success === false && /reserved/.test(JSON.stringify(b.body)), `WP12: create-element refuses word, since its key is reserved, as today; got ${b.status} ${show(b.body).slice(0, 300)}`);
});

test('WP13 [Decisions 1 and 4]: the declarations say what changed', async () => {
  const w = W.start({ label: 'word-list-' });
  const list = W.run(w, [W.LIST], { real: false }).data('list');
  const ops = Array.isArray(list) ? list : list.operations;
  const op = (name) => { const o = ops.find((x) => x.group === 'graph' && x.name === name); assert(o, `WP13: the list has graph ${name}`); return o; };
  const kept = (op('set-schema').refusals || []).find((x) => x.code === 'graph-context-kept');
  assert(kept && kept.status === 409 && /graphContext/.test(kept.when), `WP13 (${ADR} Decision 4): set-schema declares graph-context-kept, 409, and when; got ${show(kept)}`);
  for (const name of ['set-schema', 'add-property']) {
    const nw = (op(name).refusals || []).find((x) => x.code === 'not-wrapped');
    assert(nw && /\bword\b/.test(nw.when) && /graphContext/.test(nw.when), `WP13: ${name}'s not-wrapped says word, with graphContext beside its section, is the exception; got ${show(nw && nw.when)}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
