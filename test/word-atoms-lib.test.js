'use strict';
/**
 * node-reduction-verdict #3: the pure module behind a word's tab "Graphical View", its words and its address.
 *
 * Story: engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.md
 * ADR:   engineering-team/decisions/node-reduction-verdict/0003-one-read-places-a-words-atoms.md (Decisions 4 to 6)
 * Plan:  engineering-team/stories/node-reduction-verdict/3-the-picture-of-a-words-atoms.test-plan.md (WA-L1 to WA-L22)
 *
 * Stack-free. Drives src/lib/explorerWordAtoms.js over src/lib/explorerConceptGraph.js, with test/helpers/wordAtomsFixtures.js's
 * answers. A node is found by what it is (its kind and its path, value or key), never by the key the module gives it.
 *
 * EXPECTED before the story is built: every test FAILS. WA-L1 fails on the tab's address and WA-L2 on the words; the rest
 * on the missing module.
 */

const fs = require('fs');
const path = require('path');
const F = require('./helpers/wordAtomsFixtures');

const ROOT = path.resolve(__dirname, '..');
const ADR = 'ADR node-reduction-verdict/0003';
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const { key } = F;
const C = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
const { WORDS, fill } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
function lib() {
  const file = path.join(ROOT, 'src/lib/explorerWordAtoms.js');
  assert(fs.existsSync(file), `src/lib/explorerWordAtoms.js does not exist yet (${ADR} Decision 4)`);
  return require(file);
}

const lop = (concept, answer = F.holland()) => ({ word: F.LOP, concept, answer, coreNodes: F.core(concept), properties: F.tree(concept) });
function drawn(reads) {
  const L = lib();
  const graph = L.buildWordAtoms(reads);
  const layout = L.layoutWordAtoms(graph);
  const of = (kind) => graph.nodes.filter((n) => n.kind === kind);
  const at = (n) => layout.places.get(n.key);
  const atom = (p) => of('atom').find((n) => n.path === p);
  const property = (p) => graph.nodes.find((n) => n.key === F.PROP(p));
  const word = graph.nodes.find((n) => n.word === true);
  return { graph, layout, of, at, atom, property, word, place: (p) => of('place').find((n) => n.path === p), value: (v) => of('value').filter((n) => n.value === v) };
}
const edges = (d, type) => d.graph.edges.filter((e) => e.type === type);
const leaf = (p) => p.split('.').pop();
function overlaps(d) {
  const list = d.layout.nodes.map((n) => ({ n, ...C.nodeBox(n, d.at(n)) }));
  const out = [];
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => { if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push([a.n.kind, a.n.path || a.n.name || a.n.value, b.n.kind, b.n.path || b.n.name || b.n.value]); }));
  return out;
}
/** Each resting line that runs through the shape of a node it doesn't join; a line marked as crossing may, as in a concept's own picture. */
function through(d) {
  const out = [];
  for (const e of d.graph.edges.filter((x) => !x.crossing)) {
    const pts = C.linePoints(e, d.layout, d.layout.places);
    for (const n of d.layout.nodes) {
      if (n.key === e.from || n.key === e.to) continue;
      const b = C.shapeBox(n, d.at(n));
      for (let i = 1; i < pts.length; i++) {
        const [x1, x2] = [pts[i - 1][0], pts[i][0]].sort((a, c) => a - c);
        const [y1, y2] = [pts[i - 1][1], pts[i][1]].sort((a, c) => a - c);
        if (x1 < b.x + b.w && x2 > b.x && y1 < b.y + b.h && y2 > b.y) out.push([e.type, n.kind, n.path || n.name || n.value]);
      }
    }
  }
  return out;
}
/** A concept of `n` fields, each in one object when `deep`, with a word that has them all, in `sets` sets side by side. */
function wide(n, { deep = false, sets = 0 } = {}) {
  const concept = { key: key(50), name: 'wide' };
  const its = Array.from({ length: n }, (_, i) => (deep ? `wide.o${i}.f${i}` : `wide.f${String(i).padStart(2, '0')}`));
  const row = (p, more) => ({ path: p, property: F.PROP(p), up: p.split('.').length > 2 ? p.slice(0, p.lastIndexOf('.')) : null, object: false, atom: F.ATOM(p), proposed: false, value: null, differs: false, why: null, ...more });
  const places = its.flatMap((p) => (deep ? [row(p.slice(0, p.lastIndexOf('.')), { object: true })] : []).concat(row(p, { value: `value of ${p}` })));
  const more = Array.from({ length: sets }, (_, i) => ({ tapestryKey: key(400 + i), name: `set ${i}`, superset: false, inside: [key(51)], holds: true }));
  const answer = { node: F.LOP.key, state: 'made', reducible: 'passes', count: places.length, unplaced: 0, matches: 'passes', concepts: [{ tapestryKey: concept.key, name: concept.name, tree: 'whole', atoms: places.length, places, sets: [{ tapestryKey: key(51), name: 'superset', superset: true, inside: [], holds: !sets }, ...more] }] };
  const coreNodes = ['conceptHeader', 'superset', 'jsonSchema', 'primaryProperty'].map((role, i) => ({ role, tapestryKey: key(50 + i), name: `${role} for wide` }));
  const properties = [{ tapestryKey: key(53), name: 'primary property', primary: true, parents: [{ tapestryKey: key(52), name: 's' }], valuesFrom: [] },
    ...places.map((p) => ({ tapestryKey: p.property, name: leaf(p.path), primary: false, parents: [{ tapestryKey: p.up ? F.PROP(p.up) : key(53), name: 'p' }], valuesFrom: [] }))];
  return { word: F.LOP, concept, answer, coreNodes, properties };
}
/** Every arrangement the layout must hold for. */
const ALL = () => ({
  'external source': lop(F.SOURCE), word: lop(F.WORD), proposed: lop(F.SOURCE, F.proposed(F.holland())), nested: F.nested(),
  'thirty fields': wide(30), 'ten objects': wide(10, { deep: true }), 'nine sets': wide(4, { sets: 9 }), 'one field': wide(1), 'one object': wide(1, { deep: true }), 'no field': wide(0),
});

test('WA-L1 (AC1): the address: NODE_TABS ends with graphical; nodePath, pageOf and nodeAddressOf take it, ?from= kept', () => {
  const A = require(path.join(ROOT, 'src/lib/explorerAddress.js'));
  assert(same(A.NODE_TABS, ['overview', 'relationships', 'graphical']), `NODE_TABS=${show(A.NODE_TABS)}`);
  const url = `/explorer/node/${F.LOP.key}/graphical`;
  assert(A.nodePath(F.LOP.key, F.WORD.key, 'graphical') === `${url}?from=${F.WORD.key}`, A.nodePath(F.LOP.key, F.WORD.key, 'graphical'));
  const pg = A.pageOf(url, `?from=${F.WORD.key}&route=concepts`);
  assert(pg.kind === 'node' && pg.tab === 'graphical' && pg.from === F.WORD.key && pg.route.length === 1, show(pg));
  assert(A.nodeAddressOf(url).form === 'open', `the tab opens; got ${show(A.nodeAddressOf(url))}`);
  const moved = A.nodeAddressOf(`/explorer/node/${F.LOP.key}/Graphical`);
  assert(moved.form === 'more' && moved.tab === 'graphical', `and in other letters it moves to it, as Relationships does; got ${show(moved)}`);
});

test('WA-L2 (all): the words are the ones the owner approved with the story and the design record', () => {
  const want = {
    AT1: ['{n} of its {m} Atoms belong to **{concept}**.', '1 of its {m} Atoms belongs to **{concept}**.', 'None of its {m} Atoms belong to **{concept}**.'],
    AT2: ['The others belong to **{concepts}**.', 'The other belongs to **{concepts}**.', 'They belong to **{concepts}**.'],
    AT3: ['All {m} of its Atoms belong to **{concept}**.', 'Its one Atom belongs to **{concept}**.'],
    AT4: 'It has no Atoms yet. The dashed ones are proposed.',
    AT5: ["It can't be reduced yet. The dashed Atoms are the ones it could have.", "It can't be reduced yet, and none of its fields here could have an Atom."],
    AT6: 'Its Atoms no longer match its data.',
    AT7: ['not filled', 'from the graph', 'a list', "can't be a value node", 'no Atom', 'no property node'],
    AT8: 'differs',
    AT9: "The concept **{concept}** has no property tree, so it holds none of this word's Atoms.",
    AT10: ['proposed Atom', 'proposed value'],
    AT11: ['Field', 'Value'],
    // Amendment 1, from the review.
    AT12: 'It has no Atoms yet, and none are proposed here.',
    AT13: ['{n} of its Atoms belong to none of its concepts.', '1 of its Atoms belongs to none of its concepts.'],
    // Story node-reduction-verdict #5 (ADR node-reduction-verdict/0004 Decision 3): "Create its Atoms…" on this tab.
    AT14: 'This makes the Atoms for all of its concepts, not only **{concept}**.',
    AT15: "{name} can't be reduced now.",
  };
  for (const [id, text] of Object.entries(want)) assert(same(WORDS[id], text), `WORDS.${id}: want ${show(text)}; got ${show(WORDS[id])} (${ADR} Decision 6)`);
});

test('WA-L3 (AC3): the frame is the concept\'s own: the header, its superset, its JSON Schema node and its property tree stand where that concept\'s Graphical View puts them', () => {
  for (const concept of [F.SOURCE, F.WORD]) {
    const d = drawn(lop(concept));
    // As list-sets and list-set-links answer them: the concept's own superset alone is marked so, and a link says whose the other is.
    const mine = F.core(concept)[1].tapestryKey;
    const sets = lop(concept).answer.concepts.find((c) => c.tapestryKey === concept.key).sets.map((s) => ({ ...s, superset: s.tapestryKey === mine, elements: 1, inside: s.inside.map((k) => ({ tapestryKey: k, name: null })) }));
    const links = sets.filter((s) => !s.superset).map((s) => ({ tapestryKey: s.tapestryKey, kind: 'superset', supersetOf: [{ tapestryKey: F.SOURCE.key, name: F.SOURCE.name }] }));
    const whole = C.layoutConceptGraph(C.buildConceptGraph({ conceptKey: concept.key, conceptName: concept.name, coreNodes: F.core(concept), sets, links, elements: [], properties: F.tree(concept), supplies: null }));
    assert(same(d.at({ key: concept.key }), { x: 0, y: 0 }), 'the header in the middle');
    for (const n of [...F.core(concept), ...F.tree(concept), ...sets]) assert(same(d.layout.places.get(n.tapestryKey), whole.places.get(n.tapestryKey)), `${concept.name}: ${n.name} at ${show(whole.places.get(n.tapestryKey))}; got ${show(d.layout.places.get(n.tapestryKey))}`);
  }
});

test('WA-L4 (AC3): below the superset stand only the sets on the way to the word, each once, and then the word, joined to each set that holds it. Seen from word, external source\'s superset is one of them', () => {
  const d = drawn(lop(F.WORD));
  assert(same(edges(d, 'IS_A_SUPERSET_OF').map((e) => [e.from, e.to]), [[key(21), key(11)]]) && same(edges(d, 'HAS_ELEMENT').map((e) => [e.from, e.to]), [[key(11), d.word.key]]), `the way down; got ${show(d.graph.edges.filter((e) => /SUPERSET|ELEMENT/.test(e.type)))}`);
  assert(d.word.name === F.LOP.name && d.at(d.word).y > d.layout.places.get(key(11)).y && d.layout.places.get(key(11)).y > d.layout.places.get(key(21)).y, 'one below the other');
  assert(d.graph.nodes.find((x) => x.key === key(11)).kind === 'superset', 'as a superset, which it is');
  const n = drawn(F.nested());
  assert(same(edges(n, 'HAS_ELEMENT').map((e) => e.from).sort(), [key(42), key(43)]), `both sets that hold it; got ${show(edges(n, 'HAS_ELEMENT'))}`);
  assert(same(edges(n, 'IS_A_SUPERSET_OF').map((e) => [e.from, e.to]).sort(), [[key(31), key(41)], [key(31), key(43)], [key(41), key(42)], [key(41), key(43)]]), show(edges(n, 'IS_A_SUPERSET_OF')));
  assert(edges(n, 'HAS_ELEMENT').filter((e) => !e.crossing).length === 1, 'one of the two its own, the other marked as crossing');
  assert(n.graph.nodes.filter((x) => x.kind === 'element' || x.word).length === 1 && !n.graph.nodes.some((x) => x.kind === 'more'), 'and no other element');
});

test('WA-L5 (AC2, AC4): seen from external source Holland Lop has six Atoms and six values, seen from word three and three. Each Atom hangs from the word, points to its property node and to its value, in the direction the graph holds', () => {
  for (const [concept, section] of [[F.SOURCE, 'externalSource'], [F.WORD, 'word']]) {
    const d = drawn(lop(concept));
    const its = Object.entries(F.DATA[section]);
    assert(d.of('atom').length === its.length && d.of('value').length === its.length, `${concept.name}: ${its.length} of each; got ${d.of('atom').length} and ${d.of('value').length}`);
    for (const [k, v] of its) {
      const a = d.atom(`${section}.${k}`);
      assert(a && a.key === F.ATOM(a.path) && a.name === k && a.proposed === false && a.value === v, `${k}: its own key, its field's name and its whole value; got ${show(a)}`);
      const has = (type, from, to) => d.graph.edges.some((e) => e.type === type && e.from === from && e.to === to);
      assert(has('IS_ATOMIZED_INTO', d.word.key, a.key) && has('IS_AN_ATOM_OF', a.key, F.PROP(a.path)) && has('HAS_TAPESTRY_VALUE', a.key, d.value(v)[0].key), `${k}: its three lines`);
    }
  }
});

test('WA-L6 (AC4): each Atom, and each empty place, stands straight below its property, as far as the word stands below the primary property, so the two trees match row for row; an Atom of an object has its own Atoms further left', () => {
  for (const [name, reads] of Object.entries(ALL())) {
    const d = drawn(reads);
    const primary = d.graph.nodes.find((n) => n.kind === 'primary');
    const down = d.at(d.word).y - d.at(primary).y;
    assert(down > 0, `${name}: the word is below`);
    for (const n of [...d.of('atom'), ...d.of('place')].filter((x) => d.property(x.path) && x.property)) {
      const p = d.at(d.property(n.path));
      assert(same(d.at(n), { x: p.x, y: p.y + down }), `${name}: ${n.path} at ${show({ x: p.x, y: p.y + down })}; got ${show(d.at(n))}`);
    }
  }
  const n = drawn(F.nested());
  assert(n.at(n.atom('breed.size.length')).x < n.at(n.atom('breed.size')).x && n.at(n.atom('breed.size.paw.print')).x < n.at(n.atom('breed.size.paw')).x, 'further left at each level');
  assert(n.graph.edges.some((e) => e.type === 'IS_ATOMIZED_INTO' && e.from === n.atom('breed.size').key && e.to === n.atom('breed.size.paw').key), 'and hangs from its object\'s Atom');
  assert(!n.graph.edges.some((e) => e.type === 'HAS_TAPESTRY_VALUE' && e.from === n.atom('breed.size').key), 'an object has no value of its own');
});

test('WA-L7 (AC4): two Atoms with one value share its node, level with the first of them, and every value stands in one column left of the last Atom', () => {
  const d = drawn(F.nested());
  const [v, ...more] = d.value('lop');
  assert(v && !more.length, 'one node for lop');
  assert(edges(d, 'HAS_TAPESTRY_VALUE').filter((e) => e.to === v.key).length === 2, 'and two lines to it');
  const ys = ['breed.ears', 'breed.size.tail.kind'].map((p) => d.at(d.atom(p)).y);
  assert(d.at(v).y === Math.min(...ys), `level with the higher of ${show(ys)}; got ${d.at(v).y}`);
  const xs = [...new Set(d.of('value').map((n) => d.at(n).x))];
  assert(xs.length === 1 && xs[0] < Math.min(...d.of('atom').map((n) => d.at(n).x)), `one column, left of the Atoms; got ${show(xs)}`);
  for (const a of d.of('atom').filter((n) => n.value !== null && n.value !== 'lop')) assert(d.at(d.value(a.value)[0]).y === d.at(a).y, `${a.path}: its value is level with it`);
});

test('WA-L8 (AC5): proposed Atoms and values are marked so, with the same lines, in the places the made ones take, and every line of theirs is marked too', () => {
  const [a, b] = [drawn(lop(F.SOURCE)), drawn(lop(F.SOURCE, F.proposed(F.holland())))];
  assert(b.of('atom').length === 6 && b.of('atom').every((n) => n.proposed === true) && b.of('value').length === 6 && b.of('value').every((n) => n.proposed === true), 'six and six, proposed');
  for (const n of a.of('atom')) assert(same(a.at(n), b.at(b.atom(n.path))) && n.name === b.atom(n.path).name, `${n.path} stands where it will`);
  const types = ['IS_ATOMIZED_INTO', 'IS_AN_ATOM_OF', 'HAS_TAPESTRY_VALUE'];
  for (const t of types) assert(edges(b, t).length === 6 && edges(b, t).every((e) => e.proposed === true) && edges(a, t).every((e) => !e.proposed), `${t}: six, proposed only when the Atom is`);
  assert(b.graph.edges.filter((e) => !types.includes(e.type)).every((e) => !e.proposed), 'and no other line');
});

test('WA-L9 (AC6): a property with no Atom has an empty place with its reason, and no line. A field with no property node stands below all the others, in the column of its depth', () => {
  const d = drawn(F.nested());
  const want = { 'breed.origin': 'not-filled', 'breed.home': 'not-filled', 'breed.home.town': 'not-filled', 'breed.tags': 'list', 'breed.age': 'no-value', 'breed.note': 'no-atom', 'breed.extra': 'no-property', 'breed.size.width': 'no-property' };
  assert(same(Object.fromEntries(d.of('place').map((n) => [n.path, n.why]).sort()), Object.fromEntries(Object.entries(want).sort())), `got ${show(d.of('place').map((n) => [n.path, n.why]))}`);
  for (const n of d.of('place')) assert(n.name === leaf(n.path) && !d.graph.edges.some((e) => e.from === n.key || e.to === n.key), `${n.path}: its name and no line`);
  const low = Math.max(...[...d.of('atom'), ...d.of('place').filter((n) => n.property)].map((n) => d.at(n).y));
  for (const p of ['breed.extra', 'breed.size.width']) assert(d.at(d.place(p)).y > low, `${p} is below the rest`);
  assert(d.at(d.place('breed.extra')).x === d.at(d.atom('breed.name')).x && d.at(d.place('breed.size.width')).x === d.at(d.atom('breed.size.length')).x, 'each in its column');
  const w = drawn(lop(F.WORD));
  assert(same(w.of('place').map((n) => n.why).sort(), ['not-filled', 'rebuilt', 'rebuilt']), 'and word\'s three');
});

test('WA-L10 (AC7): an Atom that differs is marked, and keeps its place and its own value', () => {
  const answer = F.change({ ...F.holland(), matches: 'fails' }, F.SOURCE, 'externalSource.slug', { differs: true });
  const d = drawn(lop(F.SOURCE, answer));
  assert(d.of('atom').filter((n) => n.differs).map((n) => n.path).join() === 'externalSource.slug', show(d.of('atom').filter((n) => n.differs)));
  assert(d.atom('externalSource.slug').value === F.DATA.externalSource.slug, 'with what it holds');
});

test('WA-L11 (AC3, AC4): no two nodes or names overlap, and at rest no line runs through a node it doesn\'t join, whatever the word: thirty fields, objects in objects, nine sets, one field or none', () => {
  for (const [name, reads] of Object.entries(ALL())) {
    const d = drawn(reads);
    const hit = overlaps(d);
    assert(hit.length === 0, `${name}: overlapping ${show(hit.slice(0, 4))}`);
    const run = through(d);
    assert(run.length === 0, `${name}: a line runs through ${show(run.slice(0, 4))}`);
    assert(d.graph.nodes.every((n) => d.layout.places.has(n.key)), `${name}: every node has its place`);
  }
});

test('WA-L12 (AC4): at rest the lines run across and down only, and each ends at its two nodes. A line to a property leaves its Atom above the value\'s line, goes round at the left of the property tree, and no two run on top of each other', () => {
  for (const [name, reads] of Object.entries(ALL())) {
    const d = drawn(reads);
    const byKey = new Map(d.layout.nodes.map((n) => [n.key, n]));
    const near = (p, k) => { const b = C.shapeBox(byKey.get(k), d.layout.places.get(k)); return p[0] >= b.x - 3 && p[0] <= b.x + b.w + 3 && p[1] >= b.y - 3 && p[1] <= b.y + b.h + 3; };
    const strips = [];
    for (const e of d.graph.edges.filter((x) => ['IS_ATOMIZED_INTO', 'IS_AN_ATOM_OF', 'HAS_TAPESTRY_VALUE'].includes(x.type))) {
      const pts = C.linePoints(e, d.layout, d.layout.places);
      assert(near(pts[0], e.from) && near(pts[pts.length - 1], e.to), `${name}: ${e.type} joins its two nodes; got ${show(pts)}`);
      for (let i = 1; i < pts.length; i++) assert(pts[i][0] === pts[i - 1][0] || pts[i][1] === pts[i - 1][1], `${name}: ${e.type} runs across and down; got ${show(pts)}`);
      if (e.type !== 'IS_AN_ATOM_OF') continue;
      const strip = Math.min(...pts.map((p) => p[0]));
      strips.push(strip);
      const left = Math.min(...d.graph.nodes.filter((n) => n.kind === 'property' || n.kind === 'primary').map((n) => C.nodeBox(n, d.at(n)).x));
      assert(strip < left, `${name}: round the left of the property tree, at ${left}; got ${strip}`);
      assert(pts[0][1] < d.layout.places.get(e.from).y, `${name}: it leaves above the middle of its Atom; got ${show(pts[0])}`);
    }
    assert(new Set(strips).size === strips.length, `${name}: each has a strip of its own; got ${show(strips)}`);
  }
});

test('WA-L13 (AC8): a node dragged takes its lines with it, wherever it goes', () => {
  const d = drawn(F.nested());
  const near = (p, k, places) => { const b = C.shapeBox(d.layout.nodes.find((n) => n.key === k), places.get(k)); return p[0] >= b.x - 3 && p[0] <= b.x + b.w + 3 && p[1] >= b.y - 3 && p[1] <= b.y + b.h + 3; };
  for (const n of [d.word, d.atom('breed.size'), d.value('lop')[0], d.property('breed.name')]) {
    const places = new Map(d.layout.places).set(n.key, { x: 333, y: -222 });
    for (const e of d.graph.edges) { const pts = C.linePoints(e, d.layout, places); assert(near(pts[0], e.from, places) && near(pts[pts.length - 1], e.to, places), `${n.kind}: ${e.type} follows; got ${show(pts)}`); }
  }
});

test('WA-L14 (ADR Decision 4): a value that is the key of a node drawn already gets its line there and no second shape; a value that only reads like one of the picture\'s own keys is a value. The word has a place of its own even when it is the header above', () => {
  const to = F.change(F.holland(), F.SOURCE, 'externalSource.bTag', { value: F.PROP('externalSource.name') });
  const d = drawn(lop(F.SOURCE, to));
  assert(d.of('value').length === 5 && d.graph.edges.some((e) => e.type === 'HAS_TAPESTRY_VALUE' && e.from === F.ATOM('externalSource.bTag') && e.to === F.PROP('externalSource.name')), 'its line ends at the property node');
  const odd = drawn(lop(F.SOURCE, F.change(F.change(F.holland(), F.SOURCE, 'externalSource.bTag', { value: 'empty' }), F.SOURCE, 'externalSource.name', { value: 'externalSource.slug' })));
  assert(odd.of('value').length === 6 && odd.value('empty').length === 1 && odd.value('externalSource.slug').length === 1, 'texts stay values');
  const self = drawn({ ...lop(F.SOURCE), word: F.SOURCE });
  const heads = self.graph.nodes.filter((n) => n.kind === 'header');
  assert(heads.length === 1 && self.word && self.word.key !== heads[0].key && self.at(self.word).y > 0, `two places for a header that is a word of itself; got ${show(self.word)}`);
  assert(edges(self, 'IS_ATOMIZED_INTO').every((e) => e.from === self.word.key), 'and its Atoms hang from the lower one');
});

test('WA-L15 (AC8): the view opens readable on the word and its Atoms. On a computer names are at 0.65 of their size or more; on a phone the word and the first column of Atoms are both on screen, at half size or more', () => {
  for (const [name, reads] of Object.entries(ALL())) {
    if (name === 'no field') continue;
    const d = drawn(reads);
    for (const [box, least] of [[{ w: 1100, h: 640 }, 0.65], [{ w: 340, h: 560 }, 0.5]]) {
      const v = C.openingView(d.layout, box);
      assert(v.zoom >= least && v.zoom <= 1, `${name}, ${box.w} px: readable; got ${show(v)}`);
      const seen = (n) => { const b = C.shapeBox(n, d.at(n)); const x = (b.x - v.x) * v.zoom; const y = (b.y - v.y) * v.zoom; return x >= 0 && x + b.w * v.zoom <= box.w && y >= 0 && y + b.h * v.zoom <= box.h; };
      assert(seen(d.word), `${name}, ${box.w} px: the word is on screen; it stands at ${show(d.at(d.word))} and the view is ${show(v)}`);
      const g = C.groundOf(d.layout, box, v.zoom);
      assert(g.x <= v.x && g.y <= v.y && g.x + g.w >= v.x + box.w / v.zoom && g.y + g.h >= v.y + box.h / v.zoom, `${name}, ${box.w} px: the drawing has room to scroll there; ${show([g, v])}`);
      const first = Math.max(...d.of('atom').map((n) => d.at(n).x));
      assert(d.of('atom').some((n) => d.at(n).x === first && seen(n)), `${name}, ${box.w} px: so is one of its Atoms at least`);
    }
  }
});

test('WA-L16 (AC2, AC5, AC7): the lines over the picture say how many Atoms are drawn and which concepts have the others, that they are proposed, that they no longer match, and what can\'t be drawn', () => {
  const L = lib();
  const said = (answer, concept) => L.atomLines(answer, concept.key, WORDS).map((l) => [fill(l.text, l.values || {}).replace(/\*\*/g, ''), l.reduction === true]);
  const is = (what, got, want) => assert(same(got, want), `${what}: want ${show(want)}; got ${show(got)}`);
  const h = F.holland();
  is('made, external source', said(h, F.SOURCE), [['6 of its 9 Atoms belong to external source.', false], ['The others belong to word.', false]]);
  is('made, word', said(h, F.WORD), [['3 of its 9 Atoms belong to word.', false], ['The others belong to external source.', false]]);
  const counts = (n, w, count = n + w) => { const a = F.holland(); a.count = count; a.concepts[0].atoms = n; a.concepts[1].atoms = w; return a; };
  is('one of two', said(counts(1, 1), F.SOURCE), [['1 of its 2 Atoms belongs to external source.', false], ['The other belongs to word.', false]]);
  is('none of two', said(counts(0, 2), F.SOURCE), [['None of its 2 Atoms belong to external source.', false], ['They belong to word.', false]]);
  is('all', said(counts(6, 0), F.SOURCE), [['All 6 of its Atoms belong to external source.', false]]);
  is('all of one', said(counts(1, 0), F.SOURCE), [['Its one Atom belongs to external source.', false]]);
  is('proposed', said(F.proposed(h), F.WORD), [['It has no Atoms yet. The dashed ones are proposed.', false]]);
  for (const reducible of ['fails', 'unchecked']) is(`can't be reduced, ${reducible}`, said({ ...F.proposed(h), reducible }, F.WORD), [["It can't be reduced yet. The dashed Atoms are the ones it could have.", true]]);
  const bare = { ...F.proposed(h), reducible: 'fails' };
  bare.concepts[0].places = bare.concepts[0].places.map((p) => ({ ...p, property: null, proposed: false, value: null, why: 'no-property' }));
  is('and none here could have one', said(bare, F.SOURCE), [["It can't be reduced yet, and none of its fields here could have an Atom.", true]]);
  is('they differ', said({ ...h, matches: 'fails' }, F.SOURCE).slice(2), [['Its Atoms no longer match its data.', true]]);
  const lost = said({ ...counts(5, 3, 9), unplaced: 1, matches: 'fails' }, F.SOURCE);
  is('one belongs nowhere', lost, [['5 of its 9 Atoms belong to external source.', false], ['Its Atoms no longer match its data.', true], ['1 of its Atoms belongs to none of its concepts.', true]]);
  const one = { ...F.nested().answer, matches: 'passes' };
  is('one concept, all there', said(one, { key: key(30) }), []);
  const none = F.holland();
  Object.assign(none.concepts[0], { tree: 'none', atoms: 0, places: [] });
  none.count = 3;
  is('no property tree', said(none, F.SOURCE).slice(-1), [["The concept external source has no property tree, so it holds none of this word's Atoms.", false]]);
  const large = F.holland();
  Object.assign(large.concepts[0], { tree: 'too-large', atoms: 0, places: [] });
  is('too large', said(large, F.SOURCE), [['Its property tree is too large to check.', true]]);
});

test('WA-L17 (AC8): with no property tree, no JSON Schema node or no fields the frame, the word and its sets still stand', () => {
  const none = F.holland();
  Object.assign(none.concepts[0], { tree: 'none', atoms: 0, places: [] });
  const d = drawn({ ...lop(F.SOURCE, none), coreNodes: F.core(F.SOURCE).slice(0, 2), properties: [] });
  assert(d.word && d.at(d.word).y > d.layout.places.get(key(11)).y && d.of('atom').length === 0 && d.graph.nodes.some((n) => n.kind === 'empty'), show(d.graph.nodes.map((n) => n.kind)));
  assert(overlaps(d).length === 0, 'and nothing overlaps');
});

test('WA-L18 (AC4; found while building): an Atom inside an object whose own Atom belongs to another concept has no line from the word, since the graph holds none; its other two lines stand, and it keeps its place', () => {
  const answer = F.nested().answer;
  Object.assign(answer.concepts[0].places.find((p) => p.path === 'breed.size'), { atom: null, object: true, why: 'no-atom' });
  const d = drawn({ ...F.nested(), answer });
  const length = d.atom('breed.size.length');
  assert(length && !d.graph.edges.some((e) => e.type === 'IS_ATOMIZED_INTO' && e.to === length.key), `no line into it; got ${show(d.graph.edges.filter((e) => e.to === length.key))}`);
  assert(d.graph.edges.filter((e) => e.from === length.key).length === 2 && d.place('breed.size'), 'its property and its value, and size is an empty place');
  assert(edges(d, 'IS_ATOMIZED_INTO').filter((e) => e.from === d.word.key).map((e) => d.graph.nodes.find((n) => n.key === e.to).path).sort().join() === 'breed.ears,breed.name', 'the word has its own two');
});

/** Every arrangement of `n` fields in objects, as paths: each field may hold the ones after it. */
function shapes(n) {
  if (n === 0) return [[]];
  const out = [];
  for (let inside = 0; inside < n; inside++) for (const a of shapes(inside)) for (const b of shapes(n - 1 - inside)) out.push([{ of: a }, ...b]);
  return out;
}
function shaped(forest) {
  const rows = [];
  const walk = (list, up) => list.forEach((f, i) => { const p = `${up}.${'abcdefg'[i]}`; rows.push([p, f.of.length > 0]); walk(f.of, p); });
  walk(forest, 'wide');
  const base = wide(0);
  const places = rows.map(([p, object]) => ({ path: p, property: F.PROP(p), up: p.split('.').length > 2 ? p.slice(0, p.lastIndexOf('.')) : null, object, atom: F.ATOM(p), proposed: false, value: object ? null : `value of ${p}`, differs: false, why: null }));
  Object.assign(base.answer.concepts[0], { places, atoms: places.length });
  base.properties.push(...places.map((p) => ({ tapestryKey: p.property, name: leaf(p.path), primary: false, parents: [{ tapestryKey: p.up ? F.PROP(p.up) : key(53), name: 'p' }], valuesFrom: [] })));
  return { rows, reads: base };
}

test('WA-L19 (AC4; found in review): of every arrangement of up to six fields in objects, no node overlaps, no line runs through a node it doesn\'t join, and no line to a property or a value runs on top of another', () => {
  for (let n = 1; n <= 6; n++) {
    for (const forest of shapes(n)) {
      const { rows, reads } = shaped(forest);
      const d = drawn(reads);
      const what = rows.map(([p]) => p.slice(5)).join(' ');
      assert(!overlaps(d).length && !through(d).length, `${what}: ${show([overlaps(d), through(d)].map((x) => x.slice(0, 3)))}`);
      const runs = d.graph.edges.filter((e) => ['IS_AN_ATOM_OF', 'HAS_TAPESTRY_VALUE'].includes(e.type)).flatMap((e) => {
        const pts = C.linePoints(e, d.layout, d.layout.places);
        return pts.slice(1).map((p, i) => ({ e, a: pts[i], b: p }));
      });
      runs.forEach((r, i) => runs.slice(i + 1).forEach((s) => {
        for (const [flat, along] of [[0, 1], [1, 0]]) {
          const level = r.a[flat] === r.b[flat] && s.a[flat] === s.b[flat] && Math.abs(r.a[flat] - s.a[flat]) < 1;
          const shared = Math.min(Math.max(r.a[along], r.b[along]), Math.max(s.a[along], s.b[along])) - Math.max(Math.min(r.a[along], r.b[along]), Math.min(s.a[along], s.b[along]));
          assert(r.e === s.e || !level || shared <= 1, `${what}: ${r.e.id} and ${s.e.id} run together for ${shared}`);
        }
      }));
    }
  }
});

test('WA-L20 (AC2, AC5, AC7; found in review): no line over the picture says more than the read does. With nothing dashed here it says nothing is proposed here; it doesn\'t say no field could have an Atom when that wasn\'t worked out; and "the others" are said only when every one of them has a concept', () => {
  const L = lib();
  const said = (answer, concept) => L.atomLines(answer, concept.key, WORDS).map((l) => [fill(l.text, l.values || {}).replace(/\*\*/g, ''), l.reduction === true]);
  const is = (what, got, want) => assert(same(got, want), `${what}: want ${show(want)}; got ${show(got)}`);
  const none = (why, reducible) => { const a = { ...F.proposed(F.holland()), reducible }; a.concepts[0].places = a.concepts[0].places.map((p) => ({ ...p, proposed: false, value: null, why })); return a; };
  const NONE = 'It has no Atoms yet, and none are proposed here.';
  is('it can be reduced, and another concept has them all', said(none('no-atom', 'passes'), F.SOURCE), [[NONE, false]]);
  is('it can be reduced, and has none of these fields', said(none('not-filled', 'passes'), F.SOURCE), [[NONE, false]]);
  is('its own data can\'t be read', said(none('no-atom', 'fails'), F.SOURCE), [[NONE, true]]);
  const counts = (n, w, count, unplaced) => { const a = F.holland(); Object.assign(a, { count, unplaced, matches: 'fails' }); a.concepts[0].atoms = n; a.concepts[1].atoms = w; return a; };
  const STALE = ['Its Atoms no longer match its data.', true];
  is('none here, two nowhere', said(counts(0, 3, 5, 2), F.SOURCE), [['None of its 5 Atoms belong to external source.', false], STALE, ['2 of its Atoms belong to none of its concepts.', true]]);
  is('its one Atom, nowhere', said(counts(0, 0, 1, 1), F.SOURCE), [STALE, ['1 of its Atoms belongs to none of its concepts.', true]]);
});

test('WA-L21 (AC4; found in review): a field whose name has a dot in it keeps its whole name, and isn\'t taken for a field inside another', () => {
  const at = (p, up, more) => ({ path: p, property: F.PROP(`${up} ${p}`), up, object: false, atom: F.ATOM(`${up} ${p}`), proposed: false, value: null, differs: false, why: null, ...more });
  const places = [
    at('wide.size', null, { object: true }), at('wide.size.paw', 'wide.size', { object: true }), at('wide.size.paw.print', 'wide.size.paw', { value: 'flat' }),
    at('wide.size.paw', null, { value: 'a text' }),
  ];
  const base = wide(0);
  Object.assign(base.answer.concepts[0], { places, atoms: 4 });
  const parents = [key(53), places[0].property, places[1].property, key(53)];
  base.properties.push(...places.map((p, i) => ({ tapestryKey: p.property, name: 'n', primary: false, parents: [{ tapestryKey: parents[i], name: 'p' }], valuesFrom: [] })));
  const d = drawn(base);
  assert(same(d.of('atom').map((n) => n.name), ['size', 'paw', 'print', 'size.paw']), `their names; got ${show(d.of('atom').map((n) => n.name))}`);
  const up = (p) => d.graph.edges.filter((e) => e.type === 'IS_ATOMIZED_INTO' && e.to === p.atom).map((e) => e.from);
  assert(same(up(places[2]), [places[1].atom]), 'print hangs from the paw inside size');
  assert(same(up(places[3]), [d.word.key]), 'and size.paw from the word');
});

test('WA-L22 (AC4; found in review): with a second property node for an object, and a field\'s node under both, the field\'s Atom hangs from the object\'s Atom, whichever node comes first', () => {
  const reads = F.nested();
  const its = reads.answer.concepts[0];
  const size = its.places.find((p) => p.path === 'breed.size');
  its.places.unshift({ ...size, property: key(77), atom: null, why: 'no-atom' });
  const parent = { tapestryKey: key(77), name: 'size' };
  reads.properties.push({ ...reads.properties.find((p) => p.tapestryKey === size.property), tapestryKey: key(77) });
  reads.properties.find((p) => p.tapestryKey === F.PROP('breed.size.length')).parents.unshift(parent);
  const d = drawn(reads);
  assert(d.graph.edges.some((e) => e.type === 'IS_ATOMIZED_INTO' && e.from === size.atom && e.to === F.ATOM('breed.size.length')), show(d.graph.edges.filter((e) => e.to === F.ATOM('breed.size.length'))));
  assert(!overlaps(d).length && !through(d).length, `and nothing overlaps; got ${show([overlaps(d), through(d)])}`);
});

async function run() {
  let passed = 0;
  let failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); passed++; } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\nword-atoms-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
