'use strict';
/**
 * Both shapes of the primary property's link are read, by the graph operations. Found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0139-both-shapes-of-the-primary-propertys-link-are-read.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.test-plan.md
 *
 * Stack-free: the graph a firmware install makes, and a real Tapestry LMDB in a temporary folder, changed by the real
 * operations. test/helpers/primaryPropertyShapes.js says what the scene holds and what the shapes are: today's, the new
 * one, and both at once. No Neo4j, relay, network or instance. The older routes, the Explorer's drawing code, the sweep
 * and the documents are in test/both-shapes-on-the-older-pages.test.js; moving between instances is in
 * test/operations/import/both-shapes-move-between-instances.test.js.
 *
 *   BS1  [AC1, AC3] every reading operation over the concept and each of its nodes answers in the new shape what it
 *        answers in today's, but for the primary property's own links
 *   BS2  [AC8] and so with both links at once: one primary property, each row once
 *   BS3  [AC1, AC3, Decision 3] the answers that list links give the ones the graph has; list-properties gives a primary
 *        property's parents as ever, and primaryFor; describe-part names the JSON Schema above it
 *   BS4  [AC4] a row of writes, one after another, does the same in each shape, and the concept keeps its shape
 *   BS5  [AC4] what is refused in today's shape is refused in each, with the same code
 *   BS6  [AC4, Decision 2] the property tree graph's JSON says the link the graph has
 *   BS7  [AC5] deleting the concept takes its primary property along, and leaves what it leaves today
 *   BS8  [AC6] a protected concept's primary property is refused to an admin in each shape
 *   BS9  [AC6] and a firmware concept's, while firmware safety is on
 *   BS10 [AC2] a real fault is still found in the new shape: a property on the JSON Schema node beside its tree parent
 *   BS11 [AC9, Decision 4] a primary property that points at two JSON Schemas, at another concept's, or at one of no
 *        concept is primary-property-misplaced; one whose JSON doesn't say its concept isn't reported for that
 *   BS12 [AC10, Decision 5] a new-shape concept that lost its JSON Schema: describe-concept names the property cut off,
 *        and only that one
 *   BS13 [AC5, Decision 5] delete-concept takes that one along
 *   BS14 [AC11] create-concept and promote-to-concept still make today's shape
 */

const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const W = require('../../helpers/wordPropertyFixtures');
const P = require('../../helpers/primaryPropertyShapes');
const G = require('../../helpers/protectedGraph');

const { TA, assert, show } = S;
const { post, get } = W;
const { test, run } = S.makeSuite('operations: both shapes of the primary property\'s link (story graph-operations-first-slice #139)');
const ADR = 'ADR graph-operations-first-slice/0139';
const quick = { real: false };
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const short = (x, n = 700) => String(show(x)).slice(0, n);
const rules = (id, query) => ({ id, method: 'GET', url: `/api/tapestry/rules/check?${new URLSearchParams(query)}`, caller: 'owner' });

/** The first places where two answers differ, for a message: 'a.b: x => y'. */
function differences(a, b, at = '', out = []) {
  if (show(a) === show(b) || out.length > 4) return out;
  const both = a && b && typeof a === 'object' && typeof b === 'object' && !(Array.isArray(a) && a.length !== (b || []).length);
  if (both) for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[k], b[k], at ? `${at}.${k}` : k, out);
  else out.push(`${at}: today ${short(a, 160)}, here ${short(b, 160)}`);
  return out;
}

// ── reading ──

/** Every read over the scene: [{ id, method, url, caller }]. Left out: search and search-explorer, whose index holds no link. */
function reads(s) {
  const { conceptHeader: h, primaryProperty: pp, jsonSchema: js } = s.ferret;
  const out = [];
  const q = (op, query, tag = '') => out.push(get(tag ? `${op} ${tag}` : op, op, query));
  for (const op of ['describe-concept', 'check-concept', 'list-core-nodes', 'list-properties', 'list-sets', 'list-elements', 'list-misfits', 'list-concept-relationships', 'list-set-links']) q(op, { concept: h, ...(op.startsWith('list-') ? { limit: 200 } : {}) });
  q('list-concepts', { limit: 200, counts: true, placement: true, takes: true, identity: true });
  q('list-concepts', { concept: h, counts: true, placement: true, takes: true, identity: true }, 'one');
  q('check-elements', { concept: h, nodes: s.fido });
  q('describe-section', { node: s.fido, concept: h });
  q('describe-stored-json', { node: s.fido });
  for (const op of ['concept-integration', 'list-graphs', 'list-node-status', 'list-relationship-types', 'list-labels', 'picture']) q(op, {});
  for (const op of ['list-words', 'check-json-schemas']) q(op, { limit: 200 });
  q('list-nodes', { labels: 'Property', limit: 200 });
  const nodes = { header: h, primary: pp, schema: js, coat: s.f.coat, colour: s.f.colour, breed: s.f.breed, Fido: s.fido };
  for (const op of ['check-reduction-states', 'check-validation']) q(op, { nodes: Object.values(nodes).join(',') });
  for (const op of ['check-nodes', 'lookup-nodes']) q(op, Object.values(nodes).map((k) => ['nodes', k]));
  for (const op of ['check-node', 'check-reduction-readiness', 'describe-atoms', 'describe-node', 'describe-non-word', 'describe-part', 'describe-properties', 'history', 'list-element-moves', 'list-node-concepts', 'list-node-fields', 'list-node-links', 'list-node-relationships', 'list-relationships', 'list-validation-nodes']) {
    for (const [name, node] of Object.entries(nodes)) q(op, { node }, name);
  }
  q('lookup-name', { name: 'coat', concept: h });
  q('resolve', { ref: 'ferret' });
  out.push(rules('rules check concept', { scope: h, limit: 200 }), { id: 'rules check-brain', method: 'GET', url: `/api/tapestry/rules/check-brain?${new URLSearchParams({ scope: h, limit: 200 })}`, caller: 'owner' });
  return out;
}
const readsIn = (shape) => { const s = P.scene(); const w = P.inShape(shape); const r = W.run(w, reads(s), { ...quick, limitMs: 200000 }); return Object.fromEntries(reads(s).map((q) => [q.id, r.req(q.id)])); };
const answers = Object.fromEntries(P.SHAPES.map((shape) => [shape, once(() => readsIn(shape))]));

const LINK_READS = /^(describe-node|list-node-relationships|list-relationships|list-concept-relationships)\b/;
const COUNTS = new Set(['total', 'kept', 'matched', 'count', 'in', 'out']);
const keyAt = (x) => (isObject(x) ? x.tapestryKey : x);
const canon = (x) => {
  if (Array.isArray(x)) return x.map(canon).sort((a, b) => (show(a) < show(b) ? -1 : 1));
  if (isObject(x)) return Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])]));
  return x;
};
/**
 * An answer without the primary property's own links: the rows of a link from it to the header or the JSON Schema,
 * parents and primaryFor in its own row, and, in an answer that lists links, the counts of them and the rows' order.
 */
function withoutOwnLinks(id, x, s) {
  const { conceptHeader: h, primaryProperty: pp, jsonSchema: js } = s.ferret;
  const own = (r) => isObject(r) && [P.PRIMARY, P.MEMBER].includes(r.type)
    && ((keyAt(r.from) === pp && [h, js].includes(keyAt(r.to))) || (r.count !== undefined && r.from === undefined));
  const links = LINK_READS.test(id);
  const walk = (v) => {
    if (Array.isArray(v)) return v.filter((r) => !own(r)).map(walk);
    if (!isObject(v)) return v;
    const row = v.tapestryKey === pp || (id === 'describe-part primary' && 'fieldName' in v);
    return Object.fromEntries(Object.entries(v)
      .filter(([k, y]) => !(row && ['parents', 'primaryFor'].includes(k)) && !(links && COUNTS.has(k) && typeof y === 'number'))
      .map(([k, y]) => [k, walk(y)]));
  };
  return links ? canon(walk(x)) : walk(x);
}
async function sameReads(name, shape) {
  const s = P.scene();
  const [today, here] = [await answers.today(), await answers[shape]()];
  const wrong = [];
  for (const id of Object.keys(today)) {
    assert(today[id].status === 200, `${name}: the setup: ${id} answers in today's shape; got ${today[id].status} ${short(today[id].body)}`);
    const [a, b] = [today, here].map((all) => withoutOwnLinks(id, all[id].body, s));
    if (show(a) !== show(b)) wrong.push(`${id} (${differences(a, b)[0]})`);
  }
  assert(!wrong.length, `${name} (${ADR} Decision 1): each of ${Object.keys(today).length} reads answers the same in the ${shape} shape; ${wrong.length} don't: ${wrong.join('\n      ')}`);
}

test('BS1 [AC1, AC3]: every reading operation answers in the new shape what it answers in today\'s', () => sameReads('BS1', 'new'));
test('BS2 [AC8]: and so with both links at once, each node and row once', async () => {
  await sameReads('BS2', 'both');
  const s = P.scene();
  const rows = (await answers.both())['list-properties'].body.data.properties.filter((p) => p.primary);
  assert(rows.length === 1 && rows[0].tapestryKey === s.ferret.primaryProperty, `BS2: one primary property; got ${short(rows)}`);
});

test('BS3 [AC1, AC3, Decision 3]: an answer that lists links gives the ones the graph has', async () => {
  const s = P.scene();
  const { conceptHeader: h, primaryProperty: pp, jsonSchema: js } = s.ferret;
  const nameOf = { [h]: 'header', [js]: 'schema' };
  const typeOf = { [P.PRIMARY]: 'PRIMARY', [P.MEMBER]: 'MEMBER' };
  let place = null;
  for (const shape of P.SHAPES) {
    const got = await answers[shape]();
    const { from } = W.run(P.inShape(shape), [get('d', 'describe-relationship', { type: P.PRIMARY, from: pp, to: shape === 'today' ? h : js })], quick).data('d');
    place = place || from.place;
    assert(from.place && show(from.place) === show(place), `BS3 ${shape}: describe-relationship places the primary property in its concept, ${show(place)}; got ${show(from.place)}`);
    for (const id of ['list-relationships primary', 'list-node-relationships primary', 'describe-node primary', 'list-concept-relationships']) {
      const found = new Set();
      const walk = (v) => {
        if (Array.isArray(v)) { v.forEach(walk); return; }
        if (!isObject(v)) return;
        if (typeOf[v.type] && keyAt(v.from) === pp && nameOf[keyAt(v.to)]) found.add(`${typeOf[v.type]} ${nameOf[keyAt(v.to)]}`);
        Object.values(v).forEach(walk);
      };
      walk(got[id].body.data);
      // list-concept-relationships gives the links the concept's own graph nodes list, and with both links in the graph
      // the core nodes graph lists the one to the header alone (ADR 0139 Decision 2).
      const want = P.LINKS[shape].filter((x) => !(id === 'list-concept-relationships' && shape === 'both' && x === 'PRIMARY schema'));
      assert(show([...found].sort()) === show(want), `BS3 ${shape}, ${id}: the primary property's links are ${show(want)}; got ${show([...found].sort())}`);
    }
    const rows = got['list-properties'].body.data.properties;
    const row = rows.find((p) => p.tapestryKey === pp);
    assert(row, `BS3 ${shape}: list-properties lists the primary property; got ${short(rows)}`);
    const keys = (xs) => (Array.isArray(xs) ? xs.map((x) => nameOf[x.tapestryKey] || x.tapestryKey).sort() : xs);
    assert(show(keys(row.parents)) === show(shape === 'new' ? [] : ['schema']), `BS3 ${shape} (${ADR} Decision 3): parents holds what IS_A_PROPERTY_OF runs to; got ${short(row.parents)}`);
    const want = { today: ['header'], new: ['schema'], both: ['header', 'schema'] }[shape];
    assert(show(keys(row.primaryFor)) === show(want), `BS3 ${shape} (${ADR} Decision 3): primaryFor holds ${show(want)}; got ${short(row.primaryFor)}`);
    assert(row.primaryFor.every((x) => typeof x.name === 'string' && x.name), `BS3 ${shape}: each with its name; got ${short(row.primaryFor)}`);
    assert(rows.filter((p) => p !== row).every((p) => p.primaryFor === undefined), `BS3 ${shape} (${ADR} Decision 3): only a primary property's row has primaryFor; got ${short(rows.filter((p) => p !== row))}`);
    const part = got['describe-part primary'].body.data;
    assert(part.role === 'primaryProperty' && show(part.property).includes(js), `BS3 ${shape}: describe-part names the JSON Schema node above the primary property; got ${short(part)}`);
  }
});

// ── writing ──

const EVENT = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g;
/** Text that two runs over copies of one graph give alike: a new node by its address, and times and other new keys as marks. */
function plainText(x, state, known) {
  const at = new Map(state.nodes.filter((n) => !n.labels.includes('NostrEventTag')).map((n) => [n.props.tapestryKey, n.props.uuid]));
  const text = show(x).replace(EVENT, (k) => (known.has(k) ? k : `<new ${at.get(k) || 'key'}>`));
  return text.replace(/\b\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>').replace(/\b1[789]\d{8}(\d{3})?\b/g, '0');
}
const same = (x, state, known) => canon(JSON.parse(plainText(x, state, known)));
/** The graph as text: each node by address with its labels, json and links, but for the primary property's own links. */
function graphText(state, nodes, known) {
  const eids = new Map(state.nodes.map((n) => [n.eid, n]));
  const pp = state.nodes.find((n) => n.props.tapestryKey === nodes.primaryProperty);
  const own = (r) => pp && r.from === pp.eid && (r.type === P.PRIMARY || r.type === P.MEMBER);
  const name = (n) => (n ? n.props.uuid || n.props.tapestryKey : 'no node');
  const out = {};
  for (const n of state.nodes) {
    if (n.labels.includes('NostrEventTag') || n.labels.includes('GraphChange')) continue;
    out[name(n)] = { labels: [...n.labels].sort(), name: n.props.name, links: [] };
  }
  for (const r of state.rels) {
    const from = eids.get(r.from);
    const to = eids.get(r.to);
    if (!from || !out[name(from)] || own(r)) continue;
    if (r.type !== 'HAS_TAG') { out[name(from)].links.push(`${r.type} ${name(to)}`); continue; }
    const p = to.props;
    const graph = p.type === 'json' && [nodes.propertyTreeGraph, nodes.coreNodesGraph].includes(from.props.tapestryKey);
    out[name(from)].links.push(`${p.type} ${graph ? '(a graph\'s JSON, BS6)' : [p.value, p.value1, p.value2].join(' ')}`);
  }
  for (const n of Object.values(out)) n.links.sort();
  return JSON.parse(plainText(out, state, known));
}

const WRITES = (s) => {
  const h = s.ferret.conceptHeader;
  const doc = W.copy(W.jsonOf(W.stateOf(s.where), s.ferret.jsonSchema).jsonSchema);
  const section = Object.values(doc.properties)[0];
  Object.assign(section.properties, { tail: { type: 'object', properties: { curl: { type: 'boolean' } } } });
  return [
    ['add-property', { concept: h, name: 'weight', type: 'number' }],
    ['add-property', { concept: h, parent: s.f.coat, name: 'length', type: 'number' }],
    ['update-property', { property: s.f.colour, description: 'What colour it is', schema: { enum: ['red', 'black'] } }],
    ['mark-field', { concept: h, field: 'breed' }],
    ['unmark-field', { concept: h, field: 'breed' }],
    ['unenumerate', { property: s.f.breed }],
    ['enumerate', { property: s.f.breed, source: s.breed.conceptHeader }],
    ['set-schema', { concept: h, schema: doc }],
    ['align-properties', { concept: h }],
    ['map-fields', { concept: h }],
    ['create-set', { parent: s.ferret.superset, name: 'Large ferrets' }],
    ['create-element', { concept: h, name: 'Bandit', fields: { breed: `tapestry:${s.sable}` } }],
    ['update-node', { node: s.fido, description: 'A small one' }],
    ['add-to-concept', { node: s.sable, concept: h }],
    ['remove-from-concept', { node: s.sable, concept: h }],
    ['remove-property', { property: s.f.colour }],
    ['update-concept', { concept: h, name: 'polecat', plural: 'polecats' }],
    ['promote-to-concept', { node: s.fido }],
  ].map(([op, body], i) => post(`${i + 1} ${op}`, op, body));
};
const written = Object.fromEntries(P.SHAPES.map((shape) => [shape, once(() => { const s = P.scene(); const r = W.run(P.inShape(shape), WRITES(s), { ...quick, limitMs: 200000 }); return { r, state: r.state() }; })]));
const known = once(() => new Set(W.stateOf(P.scene().where).nodes.map((n) => n.props.tapestryKey)));

test('BS4 [AC4]: every write does the same in each shape, and the concept keeps the shape it had', async () => {
  const s = P.scene();
  const keys = await known();
  const today = await written.today();
  for (const q of WRITES(s)) today.r.data(q.id);
  for (const shape of ['new', 'both']) {
    const here = await written[shape]();
    for (const q of WRITES(s)) {
      const [a, b] = [today, here].map((w) => { const { status, body } = w.r.req(q.id); return same(withoutOwnLinks(q.id, { status, body }, s), w.state, keys); });
      assert(show(a) === show(b), `BS4 ${shape}: ${q.id} answers what it answers in today's shape: ${differences(a, b).join('; ')}`);
    }
    const [a, b] = [today, here].map((w) => graphText(w.state, s.ferret, keys));
    assert(show(canon(a)) === show(canon(b)), `BS4 ${shape}: the graph after them is the same, the primary property's own links aside: ${differences(a, b).join('; ')}`);
    assert(show(P.linksOf(here.state, s.ferret)) === show(P.LINKS[shape]), `BS4 ${shape} (${ADR} Decision 2): the concept keeps its shape, ${show(P.LINKS[shape])}; got ${show(P.linksOf(here.state, s.ferret))}`);
  }
});

test('BS5 [AC4]: what is refused in today\'s shape is refused in each, with the same code', async () => {
  const s = P.scene();
  const { conceptHeader: h, primaryProperty: pp, jsonSchema: js } = s.ferret;
  const asks = [
    ['add-property', { concept: s.breed.conceptHeader, parent: s.f.coat, name: 'sheen', type: 'string' }],
    ['update-property', { property: pp, type: 'string' }],
    ['remove-property', { property: pp }],
    ['enumerate', { property: pp, source: s.breed.conceptHeader }],
    ['delete-node', { node: pp }],
    ['delete-node', { node: js }],
    ['delete-node', { node: s.f.coat }],
    ['update-node', { node: pp, name: 'mine' }],
    ['promote-to-concept', { node: pp }],
    ['promote-to-concept', { node: s.f.coat }],
    ['add-relationship', { from: pp, to: js, type: P.PRIMARY }],
    ['remove-relationship', { from: s.f.coat, to: pp, type: P.MEMBER }],
    ['create-element', { concept: h, name: 'Wrong', fields: { breed: 7 } }],
  ].map(([op, body], i) => post(`${i + 1} ${op}`, op, body));
  const got = {};
  for (const shape of P.SHAPES) {
    const w = P.inShape(shape);
    const was = W.graphOf(W.stateOf(w), { stamps: false });
    const r = W.run(w, asks, quick);
    got[shape] = asks.map((q) => { const { status, body } = r.req(q.id); return `${q.id}: ${status} ${body && body.code}`; });
    if (shape === 'today') assert(got.today.every((x) => !/: 200 /.test(x)), `BS5: the setup: each is refused in today's shape; got ${show(got.today)}`);
    assert(W.graphOf(r.state(), { stamps: false }) === was, `BS5 ${shape}: nothing refused changes the graph; got ${show(got[shape])}`);
  }
  for (const shape of ['new', 'both']) assert(show(got[shape]) === show(got.today), `BS5 ${shape}: the same refusals as today; got ${got[shape].filter((x, i) => x !== got.today[i]).join(', ')} for ${got.today.filter((x, i) => x !== got[shape][i]).join(', ')}`);
});

test('BS6 [AC4, Decision 2]: the property tree graph\'s JSON says the link the graph has', async () => {
  const s = P.scene();
  for (const [shape, type] of [['today', P.MEMBER], ['new', P.PRIMARY]]) {
    const { state } = await written[shape]();
    const { graph } = W.jsonOf(state, s.ferret.propertyTreeGraph);
    const slugOf = (key) => { const at = W.nodeByKey(state, key).props.uuid; const n = graph.nodes.find((x) => x.uuid === at); assert(n, `BS6 ${shape}: the graph lists ${at}; got ${short(graph.nodes)}`); return n.slug; };
    const [pp, js, coat] = [s.ferret.primaryProperty, s.ferret.jsonSchema, s.f.coat].map(slugOf);
    const types = (from, to) => graph.relationships.filter((r) => r.nodeFrom.slug === from && r.nodeTo.slug === to).map((r) => r.relationshipType.slug);
    assert(show(types(pp, js)) === show([type]), `BS6 ${shape} (${ADR} Decision 2): it writes ${type} from the primary property to the JSON Schema, once; got ${show(types(pp, js))}`);
    assert(show(types(coat, pp)) === show([P.MEMBER]), `BS6 ${shape}: and IS_A_PROPERTY_OF for the rest; got ${show(types(coat, pp))}`);
    const listed = graph.relationshipTypes.map((t) => t.slug);
    const used = [...new Set(graph.relationships.map((r) => r.relationshipType.slug))].sort();
    assert(show([...listed].sort()) === show(used), `BS6 ${shape}: relationshipTypes names each type it uses, once; got ${show(listed)} for ${show(used)}`);
  }
});

/** What stands in the way of deleting ferret, taken out first: Fido and the set Small ferrets. */
const EMPTY = (s) => [post('out', 'delete-node', { node: s.fido, acceptBreaking: true }), post('empty', 'delete-set', { set: s.set, withLinks: true, acceptBreaking: true })];

test('BS7 [AC5]: deleting the concept takes its primary property along, and leaves what it leaves today', async () => {
  const s = P.scene();
  const keys = await known();
  const got = {};
  for (const shape of P.SHAPES) {
    const w = P.inShape(shape);
    const body = { concept: s.ferret.conceptHeader, withLinks: true, acceptBreaking: true };
    const r = W.run(w, [...EMPTY(s), post('dry', 'delete-concept', { ...body, dryRun: true }), post('gone', 'delete-concept', body)], quick);
    const state = r.state();
    got[shape] = { dry: same(withoutOwnLinks('', r.data('dry'), s), state, keys), gone: same(withoutOwnLinks('', r.data('gone'), s), state, keys), graph: canon(graphText(state, s.ferret, keys)) };
    const left = Object.entries({ ...s.ferret, ...s.f }).filter(([, key]) => W.nodeByKey(state, key)).map(([name]) => name);
    assert(!left.length, `BS7 ${shape}: nothing of the concept is left; got ${show(left)}`);
  }
  // A change entry records each node that went with the links it had: the primary property's own are left out, on both ends.
  const { conceptHeader: h, primaryProperty: pp, jsonSchema: js } = s.ferret;
  // So is the JSON of its two graph nodes, which says the link the graph has.
  const forgetOwn = (x) => {
    for (const c of (x.change && x.change.changes) || []) {
      if ([s.ferret.coreNodesGraph, s.ferret.propertyTreeGraph].includes(c.node)) for (const t of (c.was && c.was.tags) || []) if (t.properties && t.properties.type === 'json') delete t.properties.value;
      const others = c.node === pp ? [h, js] : [h, js].includes(c.node) ? [pp] : [];
      if (!others.length || !c.was) continue;
      c.nodes = c.nodes.filter((k) => !others.includes(k));
      c.was.relationships = c.was.relationships.filter((r) => !([P.PRIMARY, P.MEMBER].includes(r.type) && others.includes(r.other)));
    }
    return x;
  };
  for (const shape of ['new', 'both']) for (const part of ['dry', 'gone', 'graph']) {
    const strip = (x) => (part === 'graph' ? x : forgetOwn(JSON.parse(show(x).replace(/"(total|relationships|links|counts?|removed)":\d+/g, '"$1":0'))));
    assert(show(strip(got[shape][part])) === show(strip(got.today[part])), `BS7 ${shape}, ${part}: as in today's shape: ${differences(strip(got.today[part]), strip(got[shape][part])).join('; ')}`);
  }
});

test('BS8 [AC6]: a protected concept\'s primary property is refused to an admin in each shape', async () => {
  const g = await G.world();
  const { state: base, keys } = G.withParts(g.state, g.k);
  const pp = g.k.toy.nodes.primaryProperty;
  for (const shape of P.SHAPES) {
    const { file, dir } = G.put(P.relink(JSON.parse(JSON.stringify(base)), { ...g.k.toy.nodes, conceptHeader: g.k.toy.conceptHeader }, shape));
    const a = G.go(file, dir, [
      post('link', 'add-relationship', { from: pp, to: g.k.oak, type: 'CITES' }, 'admin'),
      post('field', 'add-relationship', { from: keys.wheels, to: g.k.oak, type: 'CITES' }, 'admin'),
      post('schema', 'add-relationship', { from: g.k.toy.nodes.jsonSchema, to: g.k.oak, type: 'CITES' }, 'admin'),
    ]);
    for (const id of ['link', 'field', 'schema']) {
      const r = a.req(id);
      assert(r.status === 403 && r.body.code === 'protected-concept' && show(r.body.concepts) === show([g.k.toy.conceptHeader]), `BS8 ${shape}, ${id}: 403 protected-concept, naming toy; got ${r.status} ${short(r.body)}`);
    }
  }
  // With its JSON Schema node lost, and the fields under the primary property with it.
  for (const shape of P.SHAPES) {
    const nodes = { ...g.k.toy.nodes, conceptHeader: g.k.toy.conceptHeader };
    const { file, dir } = G.put(P.loseSchema(P.relink(JSON.parse(JSON.stringify(base)), nodes, shape), nodes));
    const a = G.go(file, dir, [pp, keys.wheels].map((from, i) => post(`lost${i}`, 'add-relationship', { from, to: g.k.oak, type: 'CITES' }, 'admin')));
    for (const id of ['lost0', 'lost1']) assert(a.req(id).status === 403 && a.req(id).body.code === 'protected-concept', `BS8 ${shape}, the JSON Schema lost, ${id}: 403 protected-concept still; got ${a.req(id).status} ${short(a.req(id).body)}`);
  }
  // Only a primary property is the concept's own through its JSON Schema node: another core node's link that ends there isn't.
  for (const shape of P.SHAPES) {
    const nodes = { ...g.k.toy.nodes, conceptHeader: g.k.toy.conceptHeader };
    const state = P.relink(JSON.parse(JSON.stringify(base)), nodes, shape);
    state.rels.push({ eid: state.nextEid++, type: 'IS_THE_CONCEPT_GRAPH_FOR', from: P.byKey(state, g.k.oak).eid, to: P.byKey(state, nodes.jsonSchema).eid, props: {} });
    const { file, dir } = G.put(state);
    const r = G.go(file, dir, [post('stray', 'add-relationship', { from: g.k.oak, to: g.k.shelf.conceptHeader, type: 'CITES' }, 'admin')]).req('stray');
    assert(r.status === 200, `BS8 ${shape}: a node whose concept graph link ends at toy's JSON Schema isn't toy's; got ${r.status} ${short(r.body)}`);
  }
});

test('BS9 [AC6]: a firmware concept\'s primary property is refused in each shape while firmware safety is on', () => {
  const { keys } = W.fresh();
  const nodes = { conceptHeader: keys.word, jsonSchema: keys.wordSchema, primaryProperty: keys.wordPrimary, propertyTreeGraph: keys.wordTree };
  const asks = [
    post('add', 'add-property', { concept: keys.word, name: 'mine', type: 'string' }), post('change', 'update-property', { property: keys.wordPrimary, description: 'mine now' }),
    post('node', 'update-node', { node: keys.wordPrimary, description: 'mine now' }), post('schema', 'set-schema', { concept: keys.word, schema: W.fresh().own }), post('gone', 'delete-concept', { concept: keys.word }),
  ];
  const got = {};
  for (const shape of P.SHAPES) {
    const r = W.run(W.start({ label: 'shapes-word-', edit: (state) => P.relink(state, nodes, shape, { graphs: false }) }), asks, { ...quick, safety: 'on' });
    got[shape] = asks.map((q) => { const { status, body } = r.req(q.id); return `${q.id}: ${status} ${body && body.code}`; });
  }
  assert(got.today.every((x) => !/: 200 /.test(x)), `BS9: the setup: each is refused in today's shape; got ${show(got.today)}`);
  for (const shape of ['new', 'both']) assert(show(got[shape]) === show(got.today), `BS9 ${shape}: refused as today, ${show(got.today)}; got ${show(got[shape])}`);
});

// ── the rule ──

const linkTo = (state, type, from, to) => state.rels.push({ eid: state.nextEid++, type, from: P.byKey(state, from).eid, to: P.byKey(state, to).eid, props: {} });
const unlink = (state, type, from, to) => { const [a, b] = [from, to].map((k) => P.byKey(state, k).eid); state.rels = state.rels.filter((r) => !(r.type === type && r.from === a && r.to === b)); };
/**
 * What the rule's own code finds over the whole graph, over ferret and over one node. The rule is retired from
 * `rules check` (story #106), so it is called as lifecycle seed-firmware calls it: scan, then violations.
 */
function findings(w, node) {
  const script = `
    const G = require('./test/helpers/graphFake.js');
    const read = G.readerOver(G.readState(process.argv[1]));
    const rule = require('./src/operations/rules/property-has-one-parent.js');
    (async () => {
      const listed = process.argv[1] + '.listed.json';
      require('fs').copyFileSync(process.argv[1], listed);
      require('./test/helpers/installedFirmwareGraph.js').addDefaultList(G, listed, { ta: process.env.TA_PUBKEY });
      const R = require('./src/lib/installedFirmware.js');
      R.invalidate();
      await R.ensure(G.readerOver(G.readState(listed)));
      const out = {};
      for (const [id, scope] of Object.entries(JSON.parse(process.argv[2]))) out[id] = await rule.violations(await rule.scan(read, scope), read);
      process.stdout.write('@@' + JSON.stringify(out), () => process.exit(0));
    })().catch((e) => { process.stderr.write(String(e && e.stack)); process.exit(1); });`;
  const scopes = { graph: { kind: 'graph' }, concept: { kind: 'concept', key: P.scene().ferret.conceptHeader }, node: { kind: 'node', key: node } };
  const c = spawnSync(process.execPath, ['-e', script, w.file, JSON.stringify(scopes)], { cwd: S.ROOT, encoding: 'utf8', env: S.childEnv(w.dir), timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  assert(c.status === 0 && c.stdout.includes('@@'), `the rule ran; got ${String(c.stderr).slice(0, 800)}`);
  return JSON.parse(c.stdout.slice(c.stdout.indexOf('@@') + 2));
}
const codesFor = (found, node) => found.filter((f) => f.item.node === node).map((f) => f.code);

test('BS10 [AC2]: a real fault is found in the new shape as it is today', () => {
  const s = P.scene();
  const got = {};
  for (const shape of P.SHAPES) {
    const w = P.inShape(shape, (state) => linkTo(state, P.MEMBER, s.f.coat, s.ferret.jsonSchema));
    const found = findings(w, s.f.coat);
    got[shape] = [codesFor(found.graph, s.f.coat), codesFor(found.concept, s.f.coat), codesFor(found.node, s.f.coat), codesFor(found.graph, s.ferret.primaryProperty)];
  }
  assert([0, 1, 2].every((i) => got.today[i].length === 1), `BS10: the setup: coat, which hangs on its JSON Schema node too, is reported today; got ${show(got.today)}`);
  for (const shape of ['new', 'both']) assert(show(got[shape]) === show(got.today), `BS10 ${shape}: the same finding, ${show(got.today)}; got ${show(got[shape])}`);
});

test('BS11 [AC9, Decision 4]: a primary property that points at the wrong JSON Schema is primary-property-misplaced', () => {
  const s = P.scene();
  const { primaryProperty: pp, jsonSchema: js, conceptHeader: h } = s.ferret;
  const other = s.breed.jsonSchema;
  const forget = (state) => { const t = P.jsonTag(state, pp); const j = JSON.parse(t.props.value); delete j.word.coreMemberOf; t.props.value = JSON.stringify(j); };
  const moved = (state) => { unlink(state, P.PRIMARY, pp, js); linkTo(state, P.PRIMARY, pp, other); };
  for (const [what, shape, edit, codes] of [
    ['in place', 'new', () => {}, []],
    ['in place, both links', 'both', () => {}, []],
    ['pointing at two JSON Schemas', 'new', (state) => linkTo(state, P.PRIMARY, pp, other), ['primary-property-misplaced']],
    ['pointing at another concept\'s alone', 'new', moved, ['primary-property-misplaced']],
    ['at another concept\'s, and its JSON doesn\'t say whose it is', 'new', (state) => { moved(state); forget(state); }, []],
    ['in place, and its JSON doesn\'t say whose it is', 'new', forget, []],
    ['at a JSON Schema of no concept', 'new', (state) => unlink(state, 'IS_THE_JSON_SCHEMA_FOR', js, h), ['primary-property-misplaced']],
    ['at its own header and another concept\'s JSON Schema', 'today', (state) => linkTo(state, P.PRIMARY, pp, other), ['primary-property-misplaced']],
  ]) {
    const found = findings(P.inShape(shape, edit), pp);
    for (const id of what.includes('of no concept') || what.includes('alone') || what.includes('and its JSON doesn') ? ['graph', 'node'] : ['graph', 'concept', 'node']) assert(show(codesFor(found[id], pp)) === show(codes), `BS11 ${what}, scope ${id} (${ADR} Decision 4): ${show(codes)}; got ${show(codesFor(found[id], pp))} of ${short(found[id])}`);
  }
});

// ── a concept that lost its JSON Schema ──

const lost = (more = null) => P.inShape('new', (state, s) => { P.loseSchema(state, s.ferret); if (more) more(state, s); });
const missing = (r) => r.data('c').problems.filter((p) => p.code === 'missing-core-node').map((p) => p.message).join(' ');

test('BS12 [AC10, Decision 5]: with its JSON Schema gone, describe-concept names the primary property that is cut off', () => {
  const s = P.scene();
  const { conceptHeader: h, primaryProperty: pp, properties } = s.ferret;
  const ask = [get('c', 'describe-concept', { concept: h })];
  const r = W.run(lost(), ask, quick);
  const said = missing(r);
  const at = W.nodeByKey(r.state(), pp).props.uuid;
  assert(/jsonSchema/.test(said), `BS12: it says the JSON Schema is missing; got ${short(r.data('c').problems)}`);
  assert(said.includes(pp) || said.includes(at), `BS12 (${ADR} Decision 5): and names the primary property cut off, ${pp} or ${at}; got ${said}`);
  assert(!said.includes(s.breed.primaryProperty) && !said.includes(':breed-primary-property'), `BS12: and no other concept's; got ${said}`);
  // It is found by either of the two lists, and only by its own JSON.
  const drop = (state, from) => { const [a, b] = [from, pp].map((k) => P.byKey(state, k).eid); state.rels = state.rels.filter((x) => !(x.type === 'HAS_ELEMENT' && x.from === a && x.to === b)); };
  const holders = W.relsOf(r.state(), { type: 'HAS_ELEMENT' }).filter((x) => x.toNode.props.tapestryKey === pp).map((x) => x.fromNode.props.tapestryKey);
  const firmwares = holders.filter((k) => k !== properties);
  assert(holders.includes(properties) && firmwares.length, `BS12: the setup: it is an element of its Properties Set and of firmware's; got ${show(holders)}`);
  for (const [what, gone] of [['its Properties Set', [properties]], ['firmware\'s concept', firmwares]]) {
    const x = missing(W.run(lost((state) => gone.forEach((k) => drop(state, k))), ask, quick));
    assert(x.includes(pp) || x.includes(at), `BS12: it is found when it is no element of ${what}; got ${x}`);
  }
  const other = missing(W.run(lost((state) => { const t = P.jsonTag(state, pp); t.props.value = t.props.value.split(`${TA}:ferret"`).join(`${TA}:weasel"`); }), ask, quick));
  assert(!other.includes(pp) && !other.includes(at), `BS12: one whose JSON names another header isn't named; got ${other}`);
  // Nor one by another author, whose claim it is.
  const peers = missing(W.run(lost((state) => { P.byKey(state, pp).props.pubkey = 'ab'.repeat(32); }), ask, quick));
  assert(!peers.includes(pp) && !peers.includes(at), `BS12: another author's isn't named; got ${peers}`);
});

test('BS13 [AC5, Decision 5]: and delete-concept takes it along', () => {
  const s = P.scene();
  const r = W.run(lost(), [...EMPTY(s), post('gone', 'delete-concept', { concept: s.ferret.conceptHeader, withLinks: true, acceptBreaking: true })], quick);
  r.data('gone');
  assert(!W.nodeByKey(r.state(), s.ferret.primaryProperty), `BS13 (${ADR} Decision 5): the primary property that was cut off is gone with its concept`);
  assert(W.nodeByKey(r.state(), s.breed.primaryProperty), 'BS13: and breed\'s stays');
  // Another author's property that names ferret's header is no part of ferret: the delete goes on, and leaves it.
  const PEER = 'ab'.repeat(32);
  const claim = (state) => { // a copy of ferret's primary property by another author, in firmware's concept of them
    const own = P.byKey(state, s.ferret.primaryProperty);
    const add = (n, props) => { const c = { ...n, eid: state.nextEid++, labels: [...n.labels], props: { ...n.props, ...props } }; state.nodes.push(c); return c; };
    const link = (from, type, to) => state.rels.push({ eid: state.nextEid++, type, from, to, props: {} });
    const node = add(own, { uuid: `39999:${PEER}:ferret-primary-property`, tapestryKey: 'abababab-abab-4bab-8bab-abababababab', pubkey: PEER });
    link(node.eid, 'HAS_TAG', add(P.jsonTag(state, s.ferret.primaryProperty), { uuid: 'peer-json' }).eid);
    const set = P.byKey(state, s.ferret.properties).eid;
    for (const r of state.rels.filter((x) => x.type === 'HAS_ELEMENT' && x.to === own.eid && x.from !== set)) link(r.from, 'HAS_ELEMENT', node.eid);
  };
  const theirs = W.run(lost(claim), [...EMPTY(s), post('gone', 'delete-concept', { concept: s.ferret.conceptHeader, withLinks: true, acceptBreaking: true })], quick);
  theirs.data('gone');
  assert(W.nodeByKey(theirs.state(), 'abababab-abab-4bab-8bab-abababababab') && !W.nodeByKey(theirs.state(), s.ferret.primaryProperty), 'BS13: another author\'s property stays, and doesn\'t stop the delete');
});

test('BS14 [AC11]: create-concept and promote-to-concept still make today\'s shape', async () => {
  const s = P.scene();
  const { r, state } = await written.new();
  const made = W.run(P.inShape('new'), [post('new', 'create-concept', { name: 'kettle' })], quick);
  for (const [what, st, nodes] of [['create-concept', made.state(), made.data('new').concept.nodes], ['promote-to-concept', state, r.data(WRITES(s).at(-1).id).concept.nodes]]) {
    assert(show(P.linksOf(st, nodes)) === show(P.LINKS.today), `BS14 ${what}: ${show(P.LINKS.today)}; got ${show(P.linksOf(st, nodes))}`);
  }
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r && r.fail ? 1 : 0));
