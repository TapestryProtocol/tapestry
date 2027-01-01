'use strict';
/**
 * A property names the format of its enumerated values: graph enumerate's `format`, rule 10 in that format, and the one
 * check at the end of a graph write that keeps the format dependable. Found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/136-a-property-names-the-format-of-its-values.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0136-a-property-names-the-format-of-its-values.md
 *          (with Amendment 1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/136-a-property-names-the-format-of-its-values.test-plan.md
 *
 * Stack-free: the graph a firmware install makes (test/helpers/wordPropertyFixtures.js), changed by the real operations.
 * No Neo4j, relay, network or instance. The scene (scene(), below):
 *   rabbit breed  name, slug, description; code (text), required and unique; nickname, unique but optional; origin,
 *                 required but not unique; weight, a required, unique number. Its elements: Holland Lop (promoted, so a
 *                 concept too), Dutch, Tan, Rex; and by an author nobody trusts, so not counted: Angora, and Shadow, whose
 *                 code is Dutch's
 *   rabbit        breed (text), kin (a list of text) and tag (text), each enumerated from rabbit breed with no format;
 *                 loose, short, picky and count, not enumerated. No rabbit but Pip, whose breed is Tan's tapestryKey
 *   pet           Mopsy; Dutch Twin, whose code would be Dutch's; and Flop, in its set pet corner
 *
 *   EF0  the scene, and what today's operations do with no format: each write AC4 refuses is allowed
 *   EF1  [AC1] a format is set, with or after the link, and stands in the property, the tree and the JSON Schema
 *   EF2  [AC1] left out it stays; again changes nothing; another replaces it; tapestryKey and unenumerate take it out
 *   EF3  [AC2] slugs fit, one or a list; a wrong slug, a key and an uncounted element's are refused, with what is allowed
 *   EF4  [AC2] an element made a moment ago is allowed at once; list-misfits judges in the format
 *   EF5  [AC3] each field that isn't dependable is refused by its code, and nothing changes; an uncounted element's value
 *        doesn't stand in the way
 *   EF6  [AC4] a schema change that would break the format is refused format-in-use, and nothing changes
 *   EF7  [AC4] an empty or repeated value is refused, with tolerate too
 *   EF8  [AC4] a held value can't change, by update-node or update-concept; one not held can
 *   EF9  [AC4] deleting a concept whose value is held is refused; an ordinary element's delete stays allowed
 *   EF10 [AC4, Decision 6] trouble that was there before doesn't stop a write that adds none
 *   EF11 [Amendment 1, item 2] a batch renames a breed and corrects its rabbits, and the stored JSON follows
 *   EF12 [Decision 5] a rename and a new rabbit can't pass each other
 *   EF13 [Decision 8] describe-concept and list-elements give the format and each value
 *   EF14 the declarations: the inputs, the outcome and the refusals
 *   EF17 [story 137] list-node-fields says which elements a word's readable values name, for the owner's point of view
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');

const { ROOT, assert, show } = S;
const { TA, post, get } = W;
const { test, run } = S.makeSuite('operations: a property names the format of its values (story graph-operations-first-slice #136)');
const ADR = 'ADR graph-operations-first-slice/0136';
const OTHER = 'e'.repeat(64);
const SLUG = 'rabbitBreed.slug';
const CODE = 'rabbitBreed.code';
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const quick = { real: false };
const ref = (key) => `tapestry:${key}`;
const text = (state) => show(W.graphOf(state, { stamps: false }));
const pieceOf = (state, key) => (W.jsonOf(state, key).property || {}).schema || {};
const formatIn = (piece) => (piece && piece['x-tapestry'] ? piece['x-tapestry'].valuesFrom : undefined);
const section = (doc, key) => doc.properties[key];

/** Refused: its status and code, and optionally keys that its body must name in `nodes`. */
function refused(r, id, status, code, nodes = null) {
  const x = r.req(id);
  assert(x.status === status && x.body.code === code, `${id}: refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (nodes) {
    assert(Array.isArray(x.body.nodes), `${id}: the refusal names its nodes in \`nodes\`; got ${show(x.body).slice(0, 400)}`);
    const got = x.body.nodes.map((n) => n.tapestryKey).sort();
    assert(show(got) === show([...nodes].sort()), `${id}: \`nodes\` are ${show(nodes)}; got ${show(x.body.nodes)}`);
  }
  return x.body;
}

const scene = once(async () => {
  const where = W.start({ label: 'format-scene-' });
  const k = {};
  const a = W.run(where, ['rabbit breed', 'rabbit', 'pet'].map((name) => post(name, 'create-concept', { name })).concat(
    [get('breed-schema', 'describe-concept', { concept: `39998:${TA}:rabbit-breed` })],
  ), quick);
  k.breed = a.data('rabbit breed').concept.nodes;
  k.rabbit = a.data('rabbit').concept.nodes;
  k.pet = a.data('pet').concept.nodes;
  const state0 = W.stateOf(where);
  const breedDoc = W.copy(W.jsonOf(state0, k.breed.jsonSchema).jsonSchema);
  const rabbitDoc = W.copy(W.jsonOf(state0, k.rabbit.jsonSchema).jsonSchema);
  const bs = section(breedDoc, 'rabbitBreed');
  Object.assign(bs.properties, { code: { type: 'string' }, nickname: { type: 'string' }, origin: { type: 'string' }, weight: { type: 'number' } });
  bs.required = ['name', 'slug', 'code', 'origin', 'weight'];
  bs['x-tapestry'] = { unique: ['name', 'slug', 'code', 'nickname', 'weight'] };
  Object.assign(section(rabbitDoc, 'rabbit').properties, {
    breed: { type: 'string', 'x-tapestry': { note: 'kept' } },
    kin: { type: 'array', items: { type: 'string' } },
    tag: { type: 'string' },
    loose: { type: 'string' },
    short: { type: 'string', maxLength: 4 },
    picky: { type: 'array', items: { type: 'string', enum: ['dutch'] } },
    count: { type: 'number' },
  });
  k.breedDoc = breedDoc;
  const el = (name, code, weight) => post(name, 'create-element', { concept: k.breed.conceptHeader, name, fields: { code, origin: 'somewhere', weight } });
  const b = W.run(where, [
    post('bs', 'set-schema', { concept: k.breed.conceptHeader, schema: breedDoc }),
    post('rs', 'set-schema', { concept: k.rabbit.conceptHeader, schema: rabbitDoc }),
    el('Holland Lop', 'HL', 1), el('Dutch', 'DU', 2), el('Tan', 'TA', 3), el('Rex', 'RX', 4), el('Angora', 'AN', 5), el('Shadow', 'SH', 6),
    post('corner', 'create-set', { name: 'pet corner', parent: k.pet.superset }),
    post('Mopsy', 'create-element', { concept: k.pet.conceptHeader, name: 'Mopsy' }),
    post('Dutch Twin', 'create-element', { concept: k.pet.conceptHeader, name: 'Dutch Twin' }),
  ], quick);
  for (const id of ['bs', 'rs']) b.data(id);
  for (const name of ['Holland Lop', 'Dutch', 'Tan', 'Rex', 'Angora', 'Shadow', 'Mopsy', 'Dutch Twin']) k[name] = b.data(name).element.tapestryKey;
  k.corner = b.data('corner').set.tapestryKey;
  k.f = W.childrenOf(b.state(), k.rabbit.primaryProperty);
  k.bf = W.childrenOf(b.state(), k.breed.primaryProperty);
  const c = W.run(where, [
    post('Flop', 'create-element', { concept: k.pet.conceptHeader, set: k.corner, name: 'Flop' }),
    post('promote', 'promote-to-concept', { node: k['Holland Lop'] }),
    ...['breed', 'kin', 'tag'].map((f) => post(f, 'enumerate', { property: k.f[f], source: k.breed.conceptHeader })),
    post('Pip', 'create-element', { concept: k.rabbit.conceptHeader, name: 'Pip', fields: { breed: ref(k.Tan) } }),
  ], quick);
  k.Flop = c.data('Flop').element.tapestryKey;
  for (const id of ['promote', 'breed', 'kin', 'tag']) c.data(id);
  k.Pip = c.data('Pip').element.tapestryKey;
  // What no operation makes: two elements by an author the owner's web of trust doesn't score, one with Dutch's code.
  const CG = require('../../helpers/cypherGraphFake');
  const state = c.state();
  for (const name of ['Angora', 'Shadow']) { const n = W.nodeByKey(state, k[name]); n.props.uuid = n.props.uuid.replace(TA, OTHER); n.props.pubkey = OTHER; }
  editJson(state, k.Shadow, (j) => { j.rabbitBreed.code = 'DU'; });
  CG.writeState(where.file, { ...state, log: [], failures: {} });
  return { where, k, state: W.stateOf(where) };
});
const tagJson = (state, key) => W.relsOf(state, { type: 'HAS_TAG', from: key }).map((r) => r.toNode).find((n) => n.props.type === 'json');
function editJson(state, key, fn) { const t = tagJson(state, key); const j = JSON.parse(t.props.value); fn(j); t.props.value = JSON.stringify(j); }
const from = async (label, more = {}) => W.start({ from: (await scene()).where, label: `format-${label}-`, ...more });

/** The scene with breed and kin taking slugs and tag taking codes; Clover is a Dutch, Thumper a Holland Lop, Hazel's tag DU. */
const formatted = once(async () => {
  const { k: k0 } = await scene();
  const k = { ...k0 };
  const where = await from('set');
  const fmt = (f, format) => post(f, 'enumerate', { property: k.f[f], source: k.breed.conceptHeader, format });
  const rabbit = (name, fields) => post(name, 'create-element', { concept: k.rabbit.conceptHeader, name, fields });
  const r = W.run(where, [
    post('pip', 'update-node', { node: k.Pip, fields: { breed: null } }),
    fmt('breed', SLUG), fmt('kin', SLUG), fmt('tag', CODE),
    rabbit('Clover', { breed: 'dutch' }), rabbit('Thumper', { breed: 'holland-lop' }), rabbit('Hazel', { tag: 'DU', kin: ['holland-lop', 'dutch'] }),
  ], quick);
  for (const id of ['pip', 'breed', 'kin', 'tag']) r.data(id);
  for (const name of ['Clover', 'Thumper', 'Hazel']) k[name] = r.data(name).element.tapestryKey;
  return { where, k, r, state: W.stateOf(where) };
});
const fromSet = async (label, more = {}) => W.start({ from: (await formatted()).where, label: `format-${label}-`, ...more });

/** Schema changes that would break slug's or code's promise: [id, operation, inputs]. */
const schemaBreaks = (k) => {
  const without = W.copy(k.breedDoc);
  section(without, 'rabbitBreed')['x-tapestry'].unique = ['name', 'code', 'nickname', 'weight'];
  const optional = W.copy(k.breedDoc);
  optional.required = [];
  return [
    ['optional', 'update-property', { property: k.bf.code, required: false }],
    ['a-number', 'update-property', { property: k.bf.code, type: 'number' }],
    ['removed', 'remove-property', { property: k.bf.code }],
    ['not-unique', 'set-schema', { concept: k.breed.conceptHeader, schema: without }],
    ['optional-section', 'set-schema', { concept: k.breed.conceptHeader, schema: optional }],
  ];
};
/** Element writes that leave a counted element with no code, or with one another has: [id, operation, inputs, code]. */
const valueBreaks = (k) => {
  const add = (node, fields, more = {}) => ({ node, concept: k.breed.conceptHeader, fields: { origin: 'x', weight: 9, ...fields }, ...more });
  return [
    ['emptied', 'update-node', { node: k.Rex, fields: { code: '' } }, 'value-missing', ['Rex']],
    ['cleared', 'update-node', { node: k.Rex, fields: { code: null }, tolerate: true }, 'value-missing', ['Rex']],
    ['added-without', 'add-to-concept', add(k.Mopsy, {}, { tolerate: true }), 'value-missing', ['Mopsy']],
    ['repeated', 'update-node', { node: k.Rex, fields: { code: 'DU' } }, 'value-taken', ['Dutch', 'Rex']],
    ['repeated-tolerated', 'update-node', { node: k.Rex, fields: { code: 'DU' }, tolerate: true }, 'value-taken', ['Dutch', 'Rex']],
    ['added-repeated', 'add-to-concept', add(k['Dutch Twin'], { code: 'DU' }), 'value-taken', ['Dutch', 'Dutch Twin']],
    ['set-linked', 'link-set', { set: k.corner, parent: k.breed.superset }, 'value-missing', ['Flop']],
    ['made-repeated', 'create-element', { concept: k.breed.conceptHeader, name: 'Another', fields: { code: 'DU', origin: 'x', weight: 9 } }, 'value-taken', null],
  ];
};
/** Changes of a value: [id, operation, inputs]. */
const renames = (k) => [
  ['element', 'update-node', { node: k.Dutch, name: 'Dutch Belted' }],
  ['concept', 'update-concept', { concept: k['Holland Lop'], name: 'dwarf lop' }],
  ['field', 'update-node', { node: k.Dutch, fields: { code: 'DB' } }],
];

test('EF0: the scene is what the tests take it for, and with no format each write AC4 refuses is allowed today', async () => {
  const { where, k, state } = await scene();
  assert(['breed', 'kin', 'tag'].every((f) => formatIn(pieceOf(state, k.f[f])) === undefined), 'EF0: no property has a format');
  const cases = [...schemaBreaks(k), ...valueBreaks(k), ...renames(k)];
  const wrong = [];
  for (const [id, op, inputs] of cases) {
    const w = W.start({ from: where, label: 'format-today-' });
    const x = W.run(w, [post(id, op, inputs)], quick).req(id);
    if (x.status !== 200 || !x.body.data.change) wrong.push(`${id}: ${x.status} ${show(x.body).slice(0, 260)}`);
  }
  assert(!wrong.length, `EF0: each write changes the graph when no format needs the field: ${wrong.join(' | ')}`);
  const r = W.run(await from('counted'), [get('le', 'list-elements', { concept: k.breed.conceptHeader })], quick).data('le');
  const got = r.elements.map((e) => e.name).sort();
  assert(got.length === 4 && !got.includes('Angora') && !got.includes('Shadow') && r.leftOut === 2, `EF0: four breeds count and two don't; got ${show(got)}, ${r.leftOut} left out`);
});

test('EF1 [AC1, Decisions 1 and 2]: a format is set after the link or with it, and stands in the property, its tree and the JSON Schema', async () => {
  const { k, state: before } = await scene();
  const w = await from('ef1');
  const r = W.run(w, [
    post('go', 'enumerate', { property: k.f.breed, source: k.breed.conceptHeader, format: SLUG }),
    post('with', 'enumerate', { property: k.f.loose, source: k.breed.conceptHeader, format: SLUG }),
  ], quick);
  const d = r.data('go');
  assert(d.outcome === 'format-changed' && d.format === SLUG, `EF1: format-changed, saying the format; got ${show([d.outcome, d.format])}`);
  const s = r.state();
  assert(show(pieceOf(s, k.f.breed)['x-tapestry']) === show({ note: 'kept', valuesFrom: SLUG }), `EF1: x-tapestry gains valuesFrom and keeps the rest; got ${show(pieceOf(s, k.f.breed))}`);
  const inSchema = (key) => section(W.jsonOf(s, k.rabbit.jsonSchema).jsonSchema, 'rabbit').properties[key];
  assert(formatIn(inSchema('breed')) === SLUG && formatIn(inSchema('loose')) === SLUG, `EF1: the JSON Schema holds both; got ${show([inSchema('breed'), inSchema('loose')])}`);
  assert(d.change.changes.some((c) => c.change === 'property-changed' && c.node === k.f.breed), `EF1: recorded as property-changed; got ${show(d.change.changes.map((c) => c.change))}`);
  const values = Object.fromEntries(d.allowed.elements.map((e) => [e.name, e.value]));
  assert(values.Dutch === 'dutch' && values.Tan === 'tan' && Object.values(values).includes('holland-lop'), `EF1: allowed gives each element's value; got ${show(d.allowed.elements)}`);
  const w2 = r.data('with');
  assert(w2.outcome === 'enumerated' && w2.format === SLUG && W.relsOf(s, { type: 'ENUMERATES', to: k.f.loose }).length === 1, `EF1: a link and its format in one call; got ${show([w2.outcome, w2.format])}`);
  assert(W.relsOf(s, { type: 'ENUMERATES', to: k.f.breed }).length === W.relsOf(before, { type: 'ENUMERATES', to: k.f.breed }).length, 'EF1: the link that was there is the only one');
});

test('EF2 [AC1, Decision 2]: left out the format stays; the same again changes nothing; another replaces it; tapestryKey and unenumerate take it out', async () => {
  const { k } = await formatted();
  const base = { property: k.f.breed, source: k.breed.conceptHeader };
  const w = await fromSet('ef2');
  const steps = [['left-out', {}, 'already-enumerated', SLUG], ['again', { format: SLUG }, 'already-enumerated', SLUG], ['code', { format: CODE }, 'format-changed', CODE], ['key', { format: 'tapestryKey' }, 'format-changed', undefined], ['key-again', { format: 'tapestryKey' }, 'already-enumerated', undefined]];
  for (const [id, more, outcome, want] of steps) {
    const was = text(W.stateOf(w));
    const r = W.run(w, [post(id, 'enumerate', { ...base, ...more })], quick);
    const d = r.data(id);
    assert(d.outcome === outcome && d.format === (want === undefined ? null : want), `EF2 ${id}: ${outcome}, format ${show(want || null)}; got ${show([d.outcome, d.format])}`);
    assert(formatIn(pieceOf(r.state(), k.f.breed)) === want, `EF2 ${id}: the property holds ${show(want)}; got ${show(pieceOf(r.state(), k.f.breed))}`);
    if (outcome === 'already-enumerated') assert(d.change === null && text(r.state()) === was, `EF2 ${id}: nothing changed or recorded`);
    if (want === undefined) assert(show(d.allowed.elements.map((e) => e.value).sort()) === show(d.allowed.elements.map((e) => ref(e.node)).sort()), `EF2 ${id}: each value is a tapestryKey's; got ${show(d.allowed.elements)}`);
  }
  assert(show(pieceOf(W.stateOf(w), k.f.breed)['x-tapestry']) === show({ note: 'kept' }), 'EF2: what else x-tapestry held stays');
  const u = W.run(w, [post('un', 'unenumerate', { property: k.f.tag })], quick);
  assert(u.data('un').outcome === 'unenumerated' && !('x-tapestry' in pieceOf(u.state(), k.f.tag)), `EF2: unenumerate takes the format out, and an x-tapestry left empty; got ${show(pieceOf(u.state(), k.f.tag))}`);
  assert(!W.relsOf(u.state(), { type: 'ENUMERATES', to: k.f.tag }).length, 'EF2: with the link');
});

test('EF3 [AC2, Decision 4]: slugs fit, one or a list; a wrong slug, a key and an uncounted element\'s slug are refused with what is allowed', async () => {
  const { k, r: made } = await formatted();
  for (const name of ['Clover', 'Thumper', 'Hazel']) assert(made.data(name).outcome === 'created', `EF3: ${name} is made with its readable values`);
  const w = await fromSet('ef3');
  const was = text(W.stateOf(w));
  const rabbit = (id, fields) => post(id, 'create-element', { concept: k.rabbit.conceptHeader, name: `Bun ${id}`, fields });
  const r = W.run(w, [
    rabbit('misspelt', { breed: 'holand-lop' }), rabbit('a-key', { breed: ref(k['Holland Lop']) }), rabbit('a-name', { breed: 'Holland Lop' }),
    rabbit('uncounted', { breed: 'angora' }), rabbit('in-a-list', { kin: ['dutch', 'nope'] }),
    post('updated', 'update-node', { node: k.Clover, fields: { breed: 'nope' } }),
  ], quick);
  for (const id of ['misspelt', 'a-key', 'a-name', 'uncounted', 'in-a-list', 'updated']) {
    const b = refused(r, id, 400, 'value-not-allowed');
    assert(b.error.includes(SLUG) && b.error.includes('holland-lop') && b.error.includes('dutch'), `EF3 ${id}: it names the format and the values allowed now; got ${b.error}`);
  }
  assert(r.req('in-a-list').body.error.includes('nope'), 'EF3: a list is judged item by item, and the wrong one named');
  assert(text(r.state()) === was, 'EF3: nothing changed');
});

test('EF4 [AC2, Decision 4]: an element made a moment ago is allowed at once, and list-misfits judges in the format', async () => {
  const { k } = await formatted();
  const w = await fromSet('ef4', { edit: (s) => editJson(s, k.Thumper, (j) => { j.rabbit.breed = ref(k['Holland Lop']); }) });
  const r = W.run(w, [
    post('new', 'create-element', { concept: k.breed.conceptHeader, name: 'Mini Rex', fields: { code: 'MR', origin: 'x', weight: 8 } }),
    post('bun', 'create-element', { concept: k.rabbit.conceptHeader, name: 'Bun', fields: { breed: 'mini-rex', tag: 'MR' } }),
    get('misfits', 'list-misfits', { concept: k.rabbit.conceptHeader }),
  ], quick);
  assert(r.data('new').outcome === 'created' && r.data('bun').outcome === 'created', 'EF4: the new breed is allowed at once, in both formats');
  const m = r.data('misfits');
  assert(m.misfits === 1 && show(m.elements).includes(k.Thumper) && !show(m.elements).includes(k.Clover), `EF4: only Thumper, which holds a key, misfits; got ${show(m).slice(0, 500)}`);
});

test('EF5 [AC3, Decision 3]: a field that isn\'t dependable is refused by its code, and nothing changes; an uncounted element\'s value doesn\'t stand in the way', async () => {
  const { k } = await scene();
  const ask = (id, property, format) => post(id, 'enumerate', { property: k.f[property], source: k.breed.conceptHeader, format });
  const w = await from('ef5');
  const was = text(W.stateOf(w));
  const cases = [
    ['no-such-field', 'breed', 'rabbitBreed.nope', 'unknown-format'], ['no-section', 'breed', 'slug', 'unknown-format'], ['not-its-section', 'breed', 'rabbit.slug', 'unknown-format'],
    ['a-number', 'breed', 'rabbitBreed.weight', 'unknown-format'], ['the-section', 'breed', 'rabbitBreed', 'unknown-format'],
    ['optional', 'breed', 'rabbitBreed.nickname', 'format-not-dependable'], ['not-unique', 'breed', 'rabbitBreed.origin', 'format-not-dependable'],
    ['too-long', 'short', SLUG, 'refuses-values'], ['not-in-its-list', 'picky', SLUG, 'refuses-values'], ['holds-a-number', 'count', SLUG, 'not-enumerable'],
  ];
  const r = W.run(w, cases.map(([id, p, format]) => ask(id, p, format)), quick);
  for (const [id, , , code] of cases) refused(r, id, 409, code);
  assert(text(r.state()) === was, 'EF5: nothing changed');
  for (const [label, name, value, nodes] of [['empty', 'Rex', '', ['Rex']], ['shared', 'Rex', 'DU', ['Dutch', 'Rex']]]) {
    const bad = W.run(await from(`ef5-${label}`, { edit: (s) => editJson(s, k[name], (j) => { j.rabbitBreed.code = value; }) }), [ask(label, 'tag', CODE)], quick);
    refused(bad, label, 409, 'format-not-dependable', nodes.map((n) => k[n]));
  }
  // Shadow, which doesn't count, holds Dutch's code.
  assert(W.run(await from('ef5-uncounted'), [ask('ok', 'tag', CODE)], quick).data('ok').outcome === 'format-changed', 'EF5: a value only an uncounted element repeats is no trouble');
});

test('EF6 [AC4, Decision 6]: a schema change that would break a format in use is refused format-in-use, and nothing changes', async () => {
  const { k } = await formatted();
  const w = await fromSet('ef6');
  const was = text(W.stateOf(w));
  const cases = [...schemaBreaks(k), ['its-own-schema', 'update-property', { property: k.f.breed, schema: { maxLength: 3 } }]];
  const r = W.run(w, [...cases.map(([id, op, inputs]) => post(id, op, inputs)), post('harmless', 'update-property', { property: k.bf.code, description: 'A short code' })], quick);
  for (const [id] of cases) {
    const b = refused(r, id, 409, 'format-in-use');
    const by = id === 'its-own-schema' ? [k.f.breed] : id === 'not-unique' ? [k.f.breed, k.f.kin] : id === 'optional-section' ? [k.f.breed, k.f.kin, k.f.tag] : [k.f.tag];
    assert(by.includes(b.property), `EF6 ${id}: it names the property that relies on the field; got ${show(b.property)}`);
  }
  assert(r.data('harmless').outcome === 'updated', 'EF6: a change that breaks nothing passes');
  const after = W.run(await fromSet('ef6-alone'), cases.map(([id, op, inputs]) => post(id, op, inputs)), quick);
  assert(text(after.state()) === was, 'EF6: a refused change leaves the graph as it was');
});

test('EF7 [AC4, Decision 6]: an empty or repeated value is refused, with tolerate too, naming the elements', async () => {
  const { k } = await formatted();
  const w = await fromSet('ef7');
  const was = text(W.stateOf(w));
  const cases = valueBreaks(k);
  const r = W.run(w, cases.map(([id, op, inputs]) => post(id, op, inputs)), quick);
  for (const [id, , , code, nodes] of cases) {
    const b = refused(r, id, 409, code, nodes && nodes.map((n) => k[n]));
    // Flop has neither a code nor a rabbit breed's slug, so linking its set breaks all three properties with a format. The
    // refusal names the first by tapestryKey, which a run makes at random.
    const named = id === 'set-linked' ? [k.f.tag, k.f.breed, k.f.kin] : [k.f.tag];
    assert(named.includes(b.property), `EF7 ${id}: it names tag, which takes codes, or for set-linked breed or kin, which take slugs; got ${show(b.property)}`);
  }
  assert(text(r.state()) === was, 'EF7: nothing changed');
});

test('EF8 [AC4, Decision 6]: a held value can\'t change, as an element, a concept or a field, with who holds it; one not held can', async () => {
  const { k } = await formatted();
  const w = await fromSet('ef8');
  const was = text(W.stateOf(w));
  const cases = renames(k);
  const r = W.run(w, cases.map(([id, op, inputs]) => post(id, op, inputs)), quick);
  // Dutch's slug is held at breed by Clover and at kin by Hazel, Holland Lop's by Thumper and Hazel.
  const holders = { element: { [k.f.breed]: ['Clover'], [k.f.kin]: ['Hazel'] }, concept: { [k.f.breed]: ['Thumper'], [k.f.kin]: ['Hazel'] }, field: { [k.f.tag]: ['Hazel'] } };
  for (const [id] of cases) {
    const b = refused(r, id, 409, 'value-in-use');
    const want = holders[id][b.property];
    assert(want && show(b.nodes.map((n) => n.name)) === show(want) && b.holders === want.length, `EF8 ${id}: a property that relies on it, and who holds it; got ${show([b.property, b.holders, b.nodes])}`);
    assert(/graph batch/.test(b.error) && /tapestryKey/.test(b.error), `EF8 ${id}: it gives both ways on; got ${b.error}`);
  }
  assert(text(r.state()) === was, 'EF8: nothing changed');
  const free = W.run(await fromSet('ef8-free'), [post('tan', 'update-node', { node: k.Tan, name: 'Tawny' }), post('same', 'update-node', { node: k.Dutch, fields: { origin: 'Holland' } })], quick);
  assert(free.data('tan').outcome === 'updated' && free.data('same').outcome === 'updated', 'EF8: a value nobody holds can change, and so can another field of a breed in use');
});

test('EF9 [AC4, Amendment 1 item 1]: a concept whose value is held can\'t be deleted, as when it is named by key; an ordinary element still can', async () => {
  const { k: s0 } = await scene();
  const { k } = await formatted();
  const lop = k['Holland Lop'];
  const dry = (id, concept) => post(id, 'delete-concept', { concept, dryRun: true });
  const reasons = (d) => (d.reasons || []).map((x) => x.kind);
  const free = W.run(await from('ef9-free'), [dry('free', lop)], quick).data('free');
  const byKey = W.run(await from('ef9-key', { edit: (s) => editJson(s, s0.Pip, (j) => { j.rabbit.breed = ref(lop); }) }), [dry('key', lop)], quick).data('key');
  assert(!reasons(free).includes('field-value') && reasons(byKey).includes('field-value'), `EF9: today a rabbit that names it by key is in the way, and only then; got ${show([reasons(free), reasons(byKey)])}`);
  const r = W.run(await fromSet('ef9'), [dry('value', lop), post('element', 'delete-node', { node: k.Dutch }), get('misfits', 'list-misfits', { concept: k.rabbit.conceptHeader })], quick);
  const d = r.data('value');
  const why = (d.reasons || []).find((x) => x.kind === 'field-value');
  assert(d.outcome === 'blocked' && why && show(why.nodes).includes(k.Thumper), `EF9: a rabbit that names it by slug is in the way too; got ${show(d.reasons).slice(0, 500)}`);
  assert(r.data('element').outcome === 'deleted' && show(r.data('misfits').elements).includes(k.Clover), 'EF9: an ordinary breed in use can still be deleted, and its rabbit is then a misfit');
});

test('EF10 [Decision 6]: trouble that was there before doesn\'t stop a write that adds none', async () => {
  const { k } = await formatted();
  // As a change of trust, or an import, would leave it: Rex and Tan share a code.
  const w = await fromSet('ef10', { edit: (s) => editJson(s, k.Rex, (j) => { j.rabbitBreed.code = 'TA'; }) });
  const r = W.run(w, [
    post('new', 'create-element', { concept: k.breed.conceptHeader, name: 'Mini Rex', fields: { code: 'MR', origin: 'x', weight: 8 } }),
    post('edit', 'update-node', { node: k.Rex, fields: { origin: 'France' } }),
    post('worse', 'update-node', { node: k.Dutch, fields: { code: 'TA' } }),
    post('mend', 'update-node', { node: k.Rex, fields: { code: 'RX' } }),
  ], quick);
  assert(r.data('new').outcome === 'created' && r.data('edit').outcome === 'updated', 'EF10: a new breed, and another field of a sharing one, are saved');
  assert(r.req('worse').status === 409, `EF10: but a third can't join them; got ${show(r.req('worse')).slice(0, 300)}`);
  assert(r.data('mend').outcome === 'updated', 'EF10: and the sharing can be mended');
});

test('EF11 [AC4, Amendment 1 item 2]: one batch renames a breed and corrects its rabbits, and the stored JSON follows; without the rabbits it is refused whole', async () => {
  const { k } = await formatted();
  const lop = k['Holland Lop'];
  const step = (op, inputs) => ({ op, inputs });
  const rename = step('update-concept', { concept: lop, name: 'dwarf lop' });
  const thumper = step('update-node', { node: k.Thumper, fields: { breed: 'dwarf-lop' } });
  const hazel = step('update-node', { node: k.Hazel, fields: { kin: ['dwarf-lop', 'dutch'] } });
  const w = await fromSet('ef11');
  const was = text(W.stateOf(w));
  const short = W.run(w, [post('short', 'batch', { steps: [rename, thumper] })], quick);
  const b = refused(short, 'short', 409, 'value-in-use');
  assert(b.property === k.f.kin && b.nodes.map((n) => n.name).join() === 'Hazel', `EF11: Hazel's kin still holds it; got ${show([b.property, b.nodes])}`);
  assert(text(short.state()) === was, 'EF11: and no step was kept');
  const r = W.run(w, [post('all', 'batch', { steps: [rename, thumper, hazel] })]);
  const d = r.data('all');
  assert(d.counts.changed === 3, `EF11: all three are saved; got ${show(d.counts)}`);
  const s = r.state();
  assert(W.jsonOf(s, lop).rabbitBreed.slug === 'dwarf-lop' && W.jsonOf(s, k.Thumper).rabbit.breed === 'dwarf-lop' && W.jsonOf(s, k.Hazel).rabbit.kin[0] === 'dwarf-lop', 'EF11: the graph holds the new value in each');
  const stored = new Set(r.puts);
  assert([lop, k.Thumper, k.Hazel].every((key) => stored.has(key)), `EF11: the stored Tapestry JSON of each was built again after the commit; got ${show(r.puts)}`);
});

test('EF12 [Decision 5]: a rename and a new rabbit can\'t pass each other, whichever is first', async () => {
  const { k } = await formatted();
  const race = async (label, one, request) => {
    const w = await fromSet(`race-${label}`);
    const s = W.stateOf(w);
    fs.writeFileSync(w.file, JSON.stringify({ ...s, failures: { meanwhile: [one(s)] } }));
    const r = W.run(w, [request], quick);
    assert((r.state().log || []).some((e) => e.call === 'meanwhile'), `EF12 ${label}: rabbit breed's header is locked, and the other call saved just before`);
    return r;
  };
  const change = (s, key, fn) => { const t = tagJson(s, key); const j = JSON.parse(t.props.value); fn(j); return { key: t.props.tapestryKey, props: { value: JSON.stringify(j) } }; };
  const renamed = await race('rabbit', (s) => ({ match: k.breed.conceptHeader, set: [change(s, k.Tan, (j) => { j.rabbitBreed.slug = 'tawny'; })] }),
    post('go', 'create-element', { concept: k.rabbit.conceptHeader, name: 'Bun', fields: { breed: 'tan' } }));
  refused(renamed, 'go', 400, 'value-not-allowed');
  const taken = await race('rename', (s) => ({ match: k.breed.conceptHeader, set: [change(s, k.Pip, (j) => { j.rabbit.breed = 'tan'; })] }),
    post('go', 'update-node', { node: k.Tan, name: 'Tawny' }));
  refused(taken, 'go', 409, 'value-in-use', [k.Pip]);
});

test('EF13 [AC5, Decision 8]: describe-concept gives the format, and list-elements each element\'s value for a property', async () => {
  const { k } = await formatted();
  const w = await fromSet('ef13', { edit: (s) => editJson(s, k.Rex, (j) => { delete j.rabbitBreed.code; }) });
  const ask = (id, valuesFor, more = {}) => get(id, 'list-elements', { concept: k.breed.conceptHeader, ...(valuesFor ? { valuesFor } : {}), ...more });
  const r = W.run(w, [
    get('rabbit', 'describe-concept', { concept: k.rabbit.conceptHeader }), ask('slugs', k.f.breed), ask('codes', k.f.tag), ask('plain', null),
    get('other', 'list-elements', { concept: k.pet.conceptHeader, valuesFor: k.f.breed }), ask('not-linked', k.f.loose),
  ], quick);
  const e = Object.fromEntries(r.data('rabbit').properties.map((p) => [p.name, p.enumerates]));
  assert(e.breed && e.breed.format === SLUG && e.tag.format === CODE && e.loose === null, `EF13: each property's format; got ${show(e)}`);
  const by = (id) => Object.fromEntries(r.data(id).elements.map((x) => [x.tapestryKey, x.value]));
  assert(by('slugs')[k['Holland Lop']] === 'holland-lop' && by('codes')[k.Dutch] === 'DU' && by('codes')[k.Rex] === null, `EF13: each element's value, null where it has none; got ${show([by('slugs'), by('codes')])}`);
  assert(r.data('plain').elements.every((x) => !('value' in x)), 'EF13: without valuesFor the answer is as it was');
  for (const id of ['other', 'not-linked']) assert(r.req(id).body.code === 'not-its-source', `EF13 ${id}: refused not-its-source; got ${show(r.req(id).body).slice(0, 300)}`);
  const none = W.run(await from('ef13-none'), [get('rabbit', 'describe-concept', { concept: k.rabbit.conceptHeader }), ask('keys', k.f.breed)], quick);
  assert(none.data('rabbit').properties.find((p) => p.name === 'breed').enumerates.format === null, 'EF13: null for a property with no format');
  assert(none.data('keys').elements.every((x) => x.value === ref(x.tapestryKey)), 'EF13: and then each value is the tapestryKey\'s');
});

test('EF15 [AC4, Decision 6; review round 1, finding 1]: a change that takes the format out must leave a property that can hold a reference', async () => {
  const { k } = await formatted();
  const upd = (id, field, more) => post(id, 'update-property', { property: k.f[field], ...more });
  const run = async (label, ...calls) => { const w = await fromSet(`ef15-${label}`); return W.run(w, calls, quick); };
  const pattern = await run('pattern', upd('narrow', 'breed', { schema: { pattern: '^[a-z-]+$' } }), upd('drop', 'breed', { schema: { 'x-tapestry': { note: 'mine' } } }), upd('null', 'breed', { schema: { 'x-tapestry': null } }));
  pattern.data('narrow');
  for (const id of ['drop', 'null']) refused(pattern, id, 409, 'enumerated-field');
  assert(formatIn(pieceOf(pattern.state(), k.f.breed)) === SLUG, 'EF15: the format stays');
  const typed = await run('type', upd('short', 'tag', { schema: { maxLength: 4 } }), upd('number', 'tag', { type: 'number', schema: { 'x-tapestry': null } }));
  typed.data('short');
  refused(typed, 'number', 409, 'enumerated-field');
  const able = await run('able', upd('drop', 'breed', { schema: { 'x-tapestry': { note: 'mine' } } }));
  assert(able.data('drop').outcome === 'updated' && formatIn(pieceOf(able.state(), k.f.breed)) === undefined, `EF15: one that can hold a reference lets the format go; got ${show(able.data('drop').outcome)}`);
});

test('EF16 [AC4, Decision 6; review round 1, finding 3]: the holders of a value are read to the last, and only a read with a limit is cut', async () => {
  const E = require(path.join(ROOT, 'src/operations/catalog/graph/_enumerations.js'));
  const rows = Array.from({ length: 7 }, (_, i) => ({ tapestryKey: `k${i}`, json: JSON.stringify({ rabbit: { breed: i === 6 ? 'dutch' : 'tan' } }), own: null }));
  const asked = [];
  const read = async (query, params) => {
    asked.push(params.after);
    const n = Number(/LIMIT (\d+)/.exec(query)[1]);
    assert(/ORDER BY e\.tapestryKey/.test(query), 'EF16: pages in tapestryKey order');
    return rows.filter((r) => r.tapestryKey > params.after).slice(0, n);
  };
  const go = (more) => E.holdersOf(read, { key: 'h', oKey: 'rabbit' }, [{ path: ['breed'] }], { wanted: (f, v) => v === 'dutch', texts: ['dutch'], ...more });
  const whole = await go({ page: 2 });
  assert(show(whole.rows.map((r) => r.tapestryKey)) === show(['k6']) && whole.more === false && asked.length === 4, `EF16: the holder on the last page is found; got ${show([whole, asked])}`);
  const cut = await go({ limit: 2 });
  assert(!cut.rows.length && cut.more === true, `EF16: a read with a limit says it was cut; got ${show(cut)}`);
  assert(!/limit/.test((/holdersOf\([^;]*;/.exec(fs.readFileSync(path.join(ROOT, 'src/operations/formats.js'), 'utf8')) || [''])[0]), 'EF16: the end check gives no limit');
});

test('EF17 [story 137, AC1 to AC4]: list-node-fields names the elements a word\'s readable values name, from the owner\'s point of view, and none for a value no element has', async () => {
  const { k, state } = await formatted();
  // The store as the page's reader finds it: each rabbit's JSON as the graph holds it, Clover's breed a value no element has.
  const held = (key, fn = () => {}) => { const j = JSON.parse(tagJson(state, key).props.value); fn(j); return [key, j]; };
  const entries = [held(k.Thumper), held(k.Hazel, (j) => { j.rabbit.kin.push('angora'); }), held(k.Clover, (j) => { j.rabbit.breed = 'gone'; })];
  const ask = (id, node, pov) => get(id, 'list-node-fields', { node, ...(pov ? { pov } : {}) });
  const r = W.run(await fromSet('ef17', { entries }), [ask('thumper', k.Thumper), ask('everyone', k.Thumper, 'everyone'), ask('hazel', k.Hazel), ask('hazel-everyone', k.Hazel, 'everyone'), ask('clover', k.Clover)], quick);
  const of = (id) => Object.fromEntries(r.data(id).enumerated.filter((e) => e.concept === k.rabbit.conceptHeader).map((e) => [e.field, e]));
  const lop = { value: 'holland-lop', tapestryKey: k['Holland Lop'], name: 'Holland Lop' };
  const dutch = { value: 'dutch', tapestryKey: k.Dutch, name: 'Dutch' };
  for (const id of ['thumper', 'everyone']) assert(of(id).breed.format === SLUG && show(of(id).breed.named) === show([lop]), `EF17 ${id}: breed names Holland Lop; got ${show(of(id).breed)}`);
  // By an author nobody trusts: Angora, whom only Hazel's last kin names, and Shadow, who has Dutch's code. Neither is
  // named, from either point of view: the page asks for everyone's.
  for (const hazel of [of('hazel'), of('hazel-everyone')]) assert(show(hazel.kin.named) === show([lop, dutch]) && show(hazel.tag.named) === show([{ ...dutch, value: 'DU' }]) && show(hazel.breed.named) === '[]', `EF17: a list's values in order, a code, and nothing for an empty field; got ${show(hazel)}`);
  assert(show(of('clover').breed.named) === '[]', `EF17: a value no element has names none; got ${show(of('clover').breed)}`);
  const plain = W.run(await from('ef17-none', { entries: [held(k.Pip)] }), [ask('pip', k.Pip)], quick).data('pip').enumerated;
  assert(plain.length && plain.every((e) => show(Object.keys(e).sort()) === show(['concept', 'field', 'source'])), `EF17: with no format, the answer is as it was; got ${show(plain)}`);
});

test('EF14 [Decisions 2, 3, 6 and 8; Amendment 1]: the declarations, and the docs', () => {
  const load = (name) => require(path.join(ROOT, `src/operations/catalog/graph/${name}.js`));
  const en = load('enumerate');
  assert(en.inputs.format && en.inputs.format.required !== true && /tapestryKey/.test(en.inputs.format.description), 'EF14: enumerate takes an optional format, and says how to go back to tapestryKey');
  assert(en.result.schema.properties.outcome.enum.includes('format-changed') && en.result.schema.properties.format, 'EF14: its outcome and answer have the format');
  const codes = en.refusals.map((x) => x.code);
  for (const c of ['unknown-format', 'format-not-dependable', 'refuses-values']) assert(codes.includes(c), `EF14: enumerate declares ${c}`);
  const wants = {
    'format-in-use': ['update-property', 'remove-property', 'set-schema', 'batch'],
    'value-missing': ['create-element', 'update-node', 'add-to-concept', 'link-set', 'batch'],
    'value-taken': ['create-element', 'update-node', 'add-to-concept', 'link-set', 'batch'],
    'value-in-use': ['update-node', 'update-concept', 'batch'],
  };
  const missing = Object.entries(wants).flatMap(([code, ops]) => ops.filter((op) => !load(op).refusals.some((x) => x.code === code && x.status === 409)).map((op) => `${op} ${code}`));
  assert(!missing.length, `EF14: each operation declares the refusals it can meet; missing ${missing.join(', ')}`);
  const kinds = Object.keys(load('_batch').KINDS).sort();
  assert(show(kinds) === show(['add-relationship', 'create-concept', 'create-element', 'link-set', 'remove-relationship', 'update-concept', 'update-node']), `EF14: batch's kinds; got ${show(kinds)}`);
  assert(load('list-elements').inputs.valuesFor && load('list-elements').refusals.some((x) => x.code === 'not-its-source'), 'EF14: list-elements takes valuesFor');
  const doc = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const rule = doc('docs/GRAPH_RULES.md').split('\n## 10. ')[1].split('\n## ')[0];
  assert(/valuesFrom/.test(rule) && /valuesFrom/.test(doc('BIBLE.md')), 'EF14: rule 10 and the BIBLE describe valuesFrom');
  const row = doc('docs/GRAPH_OPERATIONS_CATALOG.md').split('\n').find((l) => l.startsWith('| `enumerate` |')) || '';
  assert(/format/.test(row), 'EF14: the catalog\'s enumerate row names the format');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
