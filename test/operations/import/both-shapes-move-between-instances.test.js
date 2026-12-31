'use strict';
/**
 * A concept in the new shape of the primary property's link moves between instances whole. Run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.md (AC7)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0139-both-shapes-of-the-primary-propertys-link-are-read.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/139-both-shapes-of-the-primary-propertys-link-are-read.test-plan.md
 *
 * Stack-free, as file-round-trip.test.js: world A's "Widgets and Gadgets" (test/helpers/fileImportFixtures.js), exported
 * by the real operation and imported by it into instance B, whose key differs. Each is done twice: with widget and gadget
 * in today's shape, and with both in the new one (test/helpers/primaryPropertyShapes.js).
 *
 *   MV1  export file holds the same nodes in each shape, and the link the graph has
 *   MV2  export nostr's preview names the same letters in each shape
 *   MV3  the import makes the concept whole on B, in the shape of the file, and B's reads of it say the same
 *   MV4  the same file again changes nothing, and one that no longer holds a property says so, as in today's shape
 *   MV5  a file that lists the primary property, or a property under it, of a concept made by hand names that concept as
 *        taken over, in each shape
 *   MV6  the tapestry that holds a concept made by hand holds its property nodes too, in each shape
 *   MV7  a primary property that no graph's list names is still the concept's, by its link alone
 */

const S = require('../../helpers/graphOpsSuite');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const F = require('../../helpers/importFixtures');
const O = require('../../helpers/fileOwnershipFixtures');
const X = require('../../helpers/exportFixtures');
const P = require('../../helpers/primaryPropertyShapes');

const { assert } = S;
const { B } = I;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: a concept in the new shape moves between instances (story graph-operations-first-slice #139)');
const once = (fn) => { let p = null; return () => (p = p || Promise.resolve().then(fn)); };
const SHAPES = ['today', 'new'];
const CONCEPTS = ['widget', 'gadget'];

function data(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
const get = (id, op, query) => ({ id, method: 'GET', url: `/api/tapestry/graph/${op}?${new URLSearchParams(query)}`, caller: 'owner' });
/** An answer with its keys, times and ids taken out, its lists in order: what two instances should give alike. */
function plain(x) {
  const canon = (v) => {
    if (Array.isArray(v)) return v.map(canon).sort((a, b) => (show(a) < show(b) ? -1 : 1));
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]));
    return v;
  };
  return show(canon(JSON.parse(JSON.stringify(x).replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, '<key>').replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>').replace(/\b1[789]\d{8}(\d{3})?\b/g, '0'))));
}
const firstDifference = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i += 1; return `…${a.slice(Math.max(0, i - 80), i + 160)}  =>  …${b.slice(Math.max(0, i - 80), i + 160)}`; };
const alike = (what, a, b) => { const [x, y] = [a, b].map(plain); assert(x === y, `${what}: the same as in today's shape; got ${firstDifference(x, y)}`); };

/** World A with both concepts in a shape, its file, and export nostr's preview. */
const exported = Object.fromEntries(SHAPES.map((shape) => [shape, once(async () => {
  const ext = await I.extended();
  const state = I.copy(ext.state);
  for (const c of CONCEPTS) P.relink(state, P.nodesOf(state, ext.keys[`${c}Header`]), shape);
  const r = D.runFile({ state, ownEvents: ext.d.ownEvents, lmdb: ext.d.lmdb, label: `shapes-export-${shape}`, requests: [
    D.get('a', 'owner', ext.keys.tapestry),
    { id: 'letters', method: 'POST', url: '/api/tapestry/export/nostr', caller: 'owner', body: { graph: ext.keys.tapestry, dryRun: true } },
  ] });
  return { ext, doc: D.fileOf(r, 'a').doc, r };
})]));
const headerAt = (name) => `39998:${B}:${name}`;
const nodesOnB = (state, name) => {
  const at = (d) => { const k = I.keyAt(state, `39999:${B}:${name}-${d}`); assert(k, `${name}'s ${d} is on B`); return k; };
  return { conceptHeader: I.keyAt(state, headerAt(name)), jsonSchema: at('schema'), primaryProperty: at('primary-property') };
};
const linksAre = (what, state, name, shape) => { const got = P.linksOf(state, nodesOnB(state, name)); assert(show(got) === show(P.LINKS[shape]), `${what}: ${name}'s primary property has the links of the ${shape} shape, ${show(P.LINKS[shape])}; got ${show(got)}`); };

test('MV1 [AC7]: export file holds the same nodes in each shape, and the link the graph has', async () => {
  const [today, here] = [await exported.today(), await exported.new()];
  const nodes = (doc) => show(doc.nodes.map((n) => n.address).sort());
  assert(nodes(here.doc) === nodes(today.doc), `MV1: the new shape's file holds today's ${today.doc.nodes.length} nodes; got ${here.doc.nodes.length}, without ${show(today.doc.nodes.map((n) => n.address).filter((a) => !here.doc.nodes.some((n) => n.address === a)))}`);
  for (const c of CONCEPTS) {
    const pp = `39999:${I.P}:${c}-primary-property`;
    const links = here.doc.relationships.filter((r) => r.from === pp && [P.PRIMARY, P.MEMBER].includes(r.type)).map((r) => `${r.type} ${r.to}`);
    assert(show(links) === show([`${P.PRIMARY} 39999:${I.P}:${c}-schema`]), `MV1: ${c}'s primary property has one link up in the file, to its JSON Schema; got ${show(links)}`);
  }
});

test('MV2 [AC7]: export nostr\'s preview names the same letters in each shape', async () => {
  const [a, b] = [await exported.today(), await exported.new()].map((x) => data(x.r, 'letters'));
  assert(show(a).includes('widget-primary-property'), `MV2: the setup: the preview names the primary property; got ${show(a).slice(0, 600)}`);
  const at = (x) => [...new Set(show(x).match(/3999[89]:[0-9a-f]{64}:[a-z0-9~_-]+/g))].sort();
  assert(show(at(a)) === show(at(b)), `MV2: the same nodes; got ${show(at(a).filter((k) => !at(b).includes(k)))} missing and ${show(at(b).filter((k) => !at(a).includes(k)))} more`);
});

/** B after A's file: the import, then B's reads of both concepts, the same file again, and one without depth. */
const imported = Object.fromEntries(SHAPES.map((shape) => [shape, once(async () => {
  const { doc } = await exported[shape]();
  const b = I.worldB();
  const imp = I.runB({ state: I.copy(b.state), ownEvents: b.ownEvents, label: `shapes-import-${shape}`, requests: [I.post('imp', 'owner', I.bytesOf(doc))] });
  const state = imp.state();
  const gone = doc.nodes.find((n) => /:depth-/.test(n.address)).address;
  const less = { ...I.copy(doc), nodes: doc.nodes.filter((n) => n.address !== gone), relationships: doc.relationships.filter((r) => r.from !== gone && r.to !== gone) };
  if (less.counts) less.counts = { ...less.counts, nodes: less.nodes.length, relationships: less.relationships.length };
  const reads = CONCEPTS.flatMap((c) => [['describe-concept', { }], ['list-properties', {}], ['list-core-nodes', {}], ['check-concept', {}]].map(([op]) => get(`${op} ${c}`, op, { concept: I.keyAt(state, headerAt(c)) })));
  const again = I.runB({ state: I.copy(state), ownEvents: b.ownEvents, label: `shapes-again-${shape}`, requests: [...reads, I.post('same', 'owner', I.bytesOf(doc)), I.post('less', 'owner', I.bytesOf(less))] });
  return { imp, state, reads, again, after: again.state(), gone };
})]));

test('MV3 [AC7]: the concept arrives whole, in the shape of the file, and reads the same', async () => {
  const [today, here] = [await imported.today(), await imported.new()];
  for (const [shape, x] of [['today', today], ['new', here]]) { data(x.imp, 'imp'); for (const c of CONCEPTS) linksAre('MV3', x.state, c, shape); }
  const bare = (x) => JSON.parse(show(x), (k, v) => (k === 'parents' || k === 'primaryFor' ? undefined : v));
  for (const q of today.reads) alike(`MV3 ${q.id}`, bare(data(today.again, q.id)), bare(data(here.again, here.reads[today.reads.indexOf(q)].id)));
  assert(data(here.again, 'describe-concept widget').concept.nodes.primaryProperty === nodesOnB(here.state, 'widget').primaryProperty, 'MV3: B\'s describe-concept names widget\'s primary property');
});

test('MV4 [AC7]: the same file again, and one that dropped a property, answer as in today\'s shape', async () => {
  const [today, here] = [await imported.today(), await imported.new()];
  const reports = (x, id) => { const d = data(x.again, id); return { counts: { ...d.counts, relationships: undefined, linksAdded: undefined }, reports: d.reports }; };
  for (const id of ['same', 'less']) alike(`MV4 ${id}`, reports(today, id), reports(here, id));
  assert(show(I.reportsOf(data(here.again, 'less'), 'no-longer-in-file')).includes('depth'), `MV4: the property the file dropped is reported no-longer-in-file; got ${show(data(here.again, 'less').reports).slice(0, 700)}`);
  for (const c of CONCEPTS) linksAre('MV4', here.after, c, 'new');
});

// ── which tapestry holds a concept's nodes (as file-takeovers.test.js's TK1 and TK4) ──

const PEBBLE = { name: 'pebble', plural: 'pebbles', description: 'A pebble.' };
const PEBBLE_HEADER = `39998:${I.TA_A}:pebble`;
/** World A with pebble made by hand and in no tapestry, in a shape; and the tapestry files Side Pack, Third Pack and Carrier. */
const packs = once(async () => {
  const empty = F.emptyGraph();
  const common = { ownEvents: [...X.firmware(empty, { key: X.KEYS.ta }).letters] };
  const made = I.runA({ ...common, state: empty, label: 'shapes-pebble', requests: [X.op('c', 'create-concept', PEBBLE)] });
  const nodes = data(made, 'c').concept.nodes;
  const pack = async (dTag, name, concept) => (await O.buildPack({ dTag, name, concepts: [concept] })).doc;
  const [side, third, carrier] = [await pack('tapestry-side-pack', 'Side Pack', { name: 'side-item', plural: 'side-items' }), await pack('tapestry-third-pack', 'Third Pack', { name: 'third-item', plural: 'third-items' }), await pack('tapestry-carrier', 'Carrier', PEBBLE)];
  const base = made.state();
  const property = base.nodes.find((n) => n.labels.includes('Property') && n.props.name === 'description' && base.rels.some((r) => r.type === P.MEMBER && r.from === n.eid && r.to === P.byKey(base, nodes.primaryProperty).eid)).props.uuid;
  return { common, side, third, carrier, property, state: (shape) => P.relink(I.copy(base), nodes, shape) };
});
const inFile = (address) => address.split(I.TA_A).join(I.P);

test('MV5 [AC7]: a file that lists the primary property, or a property under it, of a concept made by hand names the concept, in each shape', async () => {
  const w = await packs();
  for (const shape of P.SHAPES) for (const [part, address] of [['core node', `39999:${I.TA_A}:pebble-primary-property`], ['property', w.property]]) {
    const doc = I.copy(w.side);
    O.listNode(doc, inFile(address), part);
    const r = I.runA({ ...w.common, state: w.state(shape), label: 'shapes-takes', requests: [I.post('imp', 'owner', I.bytesOf(doc))] });
    const named = data(r, 'imp').takenOverConcepts;
    assert(named.length === 1 && named[0].address === PEBBLE_HEADER && named[0].parts.some((x) => x.address === address && x.part === part), `MV5 ${shape}, ${part}: names pebble, and the part; got ${show(named)}`);
  }
});

test('MV6 [AC7]: a tapestry that holds a concept holds its property nodes in each shape', async () => {
  const w = await packs();
  const inSet = (doc, superset) => doc.reports.push({ report: 'left-out-link', node: superset, name: 'superset', direction: 'out', type: 'HAS_ELEMENT', other: `39998:${I.P}:pebble`, otherName: 'pebble', words: 'left out' });
  const first = I.copy(w.side);
  inSet(first, `39999:${I.P}:side-item-superset`);
  O.listNode(first, `39998:${I.P}:pebble`, 'pebble');
  const second = I.copy(w.third);
  inSet(second, `39999:${I.P}:third-item-superset`);
  const property = I.copy(w.carrier.nodes.find((n) => n.address === inFile(w.property)));
  const next = I.copy(first);
  next.nodes.push(property);
  const bytes = O.renameDocNode(next, property.address, 'about').bytes;
  for (const shape of P.SHAPES) {
    const r = I.runA({ ...w.common, state: w.state(shape), label: 'shapes-holds', requests: [I.post('first', 'owner', I.bytesOf(first)), I.post('second', 'owner', I.bytesOf(second)), I.post('next', 'owner', bytes)] });
    data(r, 'first');
    data(r, 'second');
    assert(r.req('next').status === 200, `MV6 ${shape}: the first tapestry's next version is taken; got ${show(r.req('next').body).slice(0, 700)}`);
    assert(data(r, 'next').counts.changed === 1, `MV6 ${shape}: the first tapestry's next version changes pebble's property node; got ${show(r.req('next').body).slice(0, 700)}`);
  }
});

/** Take the primary property at `address` out of the lists of every graph's JSON, so that only its link leads to it. */
function unlisted(state, address) {
  for (const n of state.nodes) {
    if (n.props.type !== 'json' || !String(n.props.value).includes(address)) continue;
    const json = JSON.parse(n.props.value);
    if (!json.graph) continue;
    for (const at of ['nodes', 'imports']) if (Array.isArray(json.graph[at])) json.graph[at] = json.graph[at].filter((x) => x.uuid !== address);
    n.props.value = JSON.stringify(json);
  }
  return state;
}

test('MV7 [AC7]: a primary property that no graph\'s list names is still the concept\'s: export finds it by its link, and a tapestry that holds the concept holds it', async () => {
  const ext = await I.extended();
  const held = {};
  for (const shape of SHAPES) {
    const state = I.copy(ext.state);
    const nodes = P.nodesOf(state, ext.keys.widgetHeader);
    const address = P.byKey(state, nodes.primaryProperty).props.uuid;
    P.relink(state, nodes, shape);
    const r = D.runFile({ state: unlisted(state, address), ownEvents: ext.d.ownEvents, lmdb: ext.d.lmdb, label: `shapes-unlisted-${shape}`, requests: [
      D.get('a', 'owner', ext.keys.tapestry),
      { id: 'letters', method: 'POST', url: '/api/tapestry/export/nostr', caller: 'owner', body: { graph: ext.keys.tapestry, dryRun: true } },
    ] });
    assert(JSON.stringify(data(r, 'letters')).includes(address), `MV7 ${shape}: export nostr's preview holds ${address}; got ${show(data(r, 'letters')).slice(0, 700)}`);
    const there = data(I.runB({ ...(await I.worldB()), label: `shapes-unlisted-${shape}`, requests: [I.post('imp', 'owner', I.bytesOf(D.fileOf(r, 'a').doc))] }), 'imp');
    assert(!there.notListed.some((x) => x.address.endsWith(':widget-primary-property')), `MV7 ${shape}: the tapestry that arrives holds it, so notListed doesn't name it; got ${show(there.notListed)}`);
    held[shape] = there.notListed.map((x) => x.address).sort();
  }
  assert(show(held.new) === show(held.today), `MV7: and names the same nodes in each shape; got ${show(held)}`);
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r && r.fail ? 1 : 0));
