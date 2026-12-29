'use strict';
/**
 * concept-graphical-view #2: an element's Atoms in its concept's own picture, the pure modules.
 *
 * Story: engineering-team/stories/concept-graphical-view/2-an-elements-atomization.md
 * ADR:   engineering-team/decisions/concept-graphical-view/0002-an-elements-atoms-stand-left-of-the-sets.md (Decisions 1, 2, 5)
 * Plan:  engineering-team/stories/concept-graphical-view/2-an-elements-atomization.test-plan.md (CEA-L1 to CEA-L15)
 *
 * Stack-free. Drives src/lib/explorerWordAtoms.js's showWordAtoms and layoutShownAtoms over src/lib/explorerConceptGraph.js,
 * with test/helpers/shownAtomsFixtures.js's concepts and, for a word seen from its own page too, wordAtomsFixtures.js's. A
 * node is found by what it is (its kind, path, value or tapestryKey), never by the key the module gives it.
 *
 * Before the story was built every test failed: CEA-L1 on the words, the rest on the missing export showWordAtoms. CEA-L15
 * came with the implementation.
 */

const fs = require('fs');
const path = require('path');
const F = require('./helpers/shownAtomsFixtures');
const W = require('./helpers/wordAtomsFixtures');

const ROOT = path.resolve(__dirname, '..');
const ADR = 'ADR concept-graphical-view/0002';
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const same = (a, b) => show(a) === show(b);
const C = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
const LIB = path.join(ROOT, 'src/lib/explorerWordAtoms.js');
function lib() {
  const L = require(LIB);
  for (const name of ['showWordAtoms', 'layoutShownAtoms']) assert(typeof L[name] === 'function', `src/lib/explorerWordAtoms.js has no ${name} yet (${ADR}, Implementation notes)`);
  return L;
}

/** A concept's whole picture, and the same with one element's Atoms shown. */
function whole(reads, concept) {
  const graph = C.buildConceptGraph(F.graphReads(reads, concept));
  return { graph, base: C.layoutConceptGraph(graph), reads, concept };
}
function shown(w, word, answer) {
  const L = lib();
  const graph = L.showWordAtoms(w.graph, { word, concept: w.concept, answer, properties: w.reads.properties });
  const layout = L.layoutShownAtoms(graph, w.base);
  const was = new Set(w.graph.nodes.map((n) => n.key));
  const lines = new Set(w.graph.edges.map((e) => e.id));
  const added = graph.nodes.filter((n) => !was.has(n.key));
  return { ...w, was: w.graph, graph, layout, word, added, of: (kind) => added.filter((n) => n.kind === kind), its: graph.edges.filter((e) => !lines.has(e.id)), at: (k) => layout.places.get(k) };
}
const rover = (answer = F.answerFor(F.ROVER)) => shown(whole(F.dog(), F.DOG), F.ROVER, answer);
const THING = { key: F.key(1), name: 'thing' };
// Shaped as the five concepts the design was tried on: how many elements, sets and fields, and how many fields are objects.
const SIZES = {
  '41 elements in 4 sets': { elements: 41, sets: 4, fields: 6 },
  '54 elements in no set, 9 fields': { elements: 54, sets: 0, fields: 9 },
  '268 elements in 54 sets, with objects': { elements: 268, sets: 54, fields: 8, deep: 2 },
  '797 elements in 132 sets': { elements: 797, sets: 132, fields: 4 },
};
const built = new Map();
const sized = (name) => { if (!built.has(name)) { const m = F.madeUp(SIZES[name]); built.set(name, { m, w: whole(m.reads, THING) }); } return built.get(name); };
/** Up to `n` of the elements drawn, spread over the picture: the first and the last, those farthest from the properties, and more between. */
function spread(w, words, n) {
  const drawn = words.filter((x) => w.base.places.has(x.key));
  const far = [...drawn].sort((a, b) => w.base.places.get(b.key).y - w.base.places.get(a.key).y || w.base.places.get(b.key).x - w.base.places.get(a.key).x);
  const step = Math.max(1, Math.floor(drawn.length / n));
  return [...new Set([far[0], far[far.length - 1], ...drawn.filter((_, i) => i % step === 0)])];
}
/** Every arrangement the layout must hold for: [what, what is shown]. */
function* everyOne() {
  for (const word of [F.ROVER, F.FIDO, F.REX, F.HOUND]) yield [`dog, ${word.name}`, shown(whole(F.dog(), F.DOG), word, F.answerFor(word))];
  for (const name of Object.keys(SIZES)) {
    const { m, w } = sized(name);
    const some = spread(w, m.words, 14);
    assert(some.length >= 14, `guard: enough elements tried on ${name}; got ${some.length}`);
    for (const [i, word] of some.entries()) yield [`${name}, ${word.name}`, shown(w, word, m.answerFor(word.key, i % 2 === 0))];
  }
}
const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** A line's stretches, each as a box with no width or no height. */
const stretches = (pts) => pts.slice(1).map(([x, y], i) => ({ x: Math.min(x, pts[i][0]), y: Math.min(y, pts[i][1]), w: Math.abs(x - pts[i][0]), h: Math.abs(y - pts[i][1]) }));
const pointsOf = (d, e) => C.linePoints(e, d.layout, d.layout.places);
const called = (n) => `${n.kind} ${n.path || n.name || n.value || n.key}`;
/** The box of a node with its name, less a pixel all round: the room kept for a name is wider than its text, so a line along its edge crosses nothing. */
const inside = (n, p) => { const b = C.nodeBox(n, p); return { x: b.x + 1, y: b.y + 1, w: b.w - 2, h: b.h - 2 }; };
const few = (list) => `${list.length}, such as ${show(list.slice(0, 3))}`;

test('CEA-L1 (AC1, AC2): the three new words are the ones the owner approved: "Atomization", "Show atomization", "Hide atomization"', () => {
  const words = Object.values(C.GRAPHICAL_WORDS).flat();
  for (const want of ['Atomization', 'Show atomization', 'Hide atomization']) assert(words.includes(want), `GRAPHICAL_WORDS has "${want}" (${ADR} Decision 5)`);
});

test('CEA-L2 (AC2): it adds the same Atoms, values, empty places, notes and lines as the element\'s own Graphical View seen from this concept', () => {
  const L = lib();
  const more = Array.from({ length: 12 }, (_, i) => ({ tapestryKey: F.key(3000 + i), name: `another ${i}` }));
  const setsOf = (answer, concept) => answer.concepts.find((c) => c.tapestryKey === concept.key).sets.map((s) => ({ ...s, inside: s.inside.map((k) => ({ tapestryKey: k, name: null })) }));
  const nested = W.nested();
  const lop = (concept, answer) => ({ word: W.LOP, concept, answer, coreNodes: W.core(concept), properties: W.tree(concept) });
  const cases = {
    'external source, made': lop(W.SOURCE, W.holland()), 'external source, proposed': lop(W.SOURCE, W.proposed(W.holland())), 'word, made': lop(W.WORD, W.holland()),
    'one that differs': lop(W.SOURCE, W.change({ ...W.holland(), matches: 'fails' }, W.SOURCE, 'externalSource.slug', { differs: true })),
    'objects in objects, made': nested, 'objects in objects, proposed': { ...nested, answer: W.proposed(nested.answer) },
  };
  for (const [what, r] of Object.entries(cases)) {
    const own = L.buildWordAtoms(r);
    const sets = setsOf(r.answer, r.concept);
    const superset = sets.find((s) => s.superset);
    const reads = { coreNodes: r.coreNodes, sets, links: [], properties: r.properties, elements: [{ tapestryKey: r.word.key, name: r.word.name, sets: [superset] }, ...more.map((e) => ({ ...e, sets: [superset] }))] };
    const d = shown(whole(reads, r.concept), r.word, r.answer);
    const node = (n) => show([n.kind, n.name, n.path, n.property, n.value, n.why, !!n.proposed, !!n.differs].map((x) => (x === undefined ? null : x)));
    const line = (graph) => { const by = new Map(graph.nodes.map((n) => [n.key, n])); const end = (k) => { const n = by.get(k); return n.word || k === r.word.key ? 'the word' : n.path || n.value || n.key; }; return (e) => show([e.type, end(e.from), end(e.to), !!e.proposed]); };
    const want = own.nodes.filter((n) => ['atom', 'value', 'place'].includes(n.kind)).map(node).sort();
    assert(want.length >= 9, `${what}: guard: its own view has Atoms, values or places`);
    assert(same(d.added.map(node).sort(), want), `${what}: the same nodes; its own view has ${show(want.filter((x) => !d.added.map(node).includes(x)).slice(0, 3))} that this has not, and this ${show(d.added.map(node).filter((x) => !want.includes(x)).slice(0, 3))} more`);
    const wants = own.edges.filter((e) => e.tree === 'atoms').map(line(own)).sort();
    assert(wants.length >= 9 && same(d.its.map(line(d.graph)).sort(), wants), `${what}: the same lines; want ${wants.length}, got ${d.its.length}: ${show(d.its.map(line(d.graph)).filter((x) => !wants.includes(x)).slice(0, 3))}`);
  }
});

test('CEA-L3 (AC2, AC4): nothing of the concept changes: every node stands where it stood, every line runs as it ran, and what the module was given is left as it was', () => {
  const plain = (w) => show([w.graph.nodes, w.graph.edges, [...w.base.places], [...w.base.routes], w.base.bounds, w.base.nodes.length]);
  for (const name of ['dog', ...Object.keys(SIZES)]) {
    const { m, w } = name === 'dog' ? { m: null, w: whole(F.dog(), F.DOG) } : sized(name);
    const word = m ? spread(w, m.words, 3)[0] : F.ROVER;
    const before = plain(w);
    const d = shown(w, word, m ? m.answerFor(word.key) : F.answerFor(F.ROVER));
    assert(d.added.length > 3, `${name}: guard: its Atoms are added`);
    assert(plain(w) === before, `${name}: the graph and the layout it was given are not changed`);
    for (const n of w.base.nodes) assert(same(d.at(n.key), w.base.places.get(n.key)), `${name}: ${called(n)} stays at ${show(w.base.places.get(n.key))}; got ${show(d.at(n.key))}`);
    for (const e of w.graph.edges) assert(same(d.layout.routes.get(e.id), w.base.routes.get(e.id)), `${name}: the line ${e.type} runs as before`);
    assert(d.layout.nodes.length === w.base.nodes.length + d.added.length, `${name}: all of the concept and all that was added is drawn; got ${d.layout.nodes.length}`);
  }
});

test('CEA-L4 (AC2): no two nodes overlap, names and all, on a small concept and on one as large as any on staging, wherever the element stands', () => {
  for (const [what, d] of everyOne()) {
    const boxes = d.layout.nodes.map((n) => [n, C.nodeBox(n, d.at(n.key))]);
    const its = boxes.filter(([n]) => d.added.includes(n));
    assert(its.length === d.added.length && its.length > 3, `${what}: guard: every one of its Atoms is drawn`);
    const hits = its.flatMap(([a, x], i) => [...its.slice(i + 1), ...boxes.filter(([n]) => !d.added.includes(n))].filter(([, y]) => meet(x, y)).map(([b]) => [called(a), called(b)]));
    assert(hits.length === 0, `${what}: overlapping: ${few(hits)}`);
  }
});

test('CEA-L5 (AC2): no line of an Atom runs through a node it doesn\'t join, or through a name of the concept, and no line of the concept runs through an Atom, a value or an empty place', () => {
  for (const [what, d] of everyOne()) {
    const hits = [];
    let tried = 0;
    for (const e of d.its.filter((x) => !x.crossing)) {
      for (const s of stretches(pointsOf(d, e))) {
        tried += 1;
        for (const n of d.layout.nodes) {
          if (n.key === e.from || n.key === e.to) continue;
          // Among the Atoms a line passes over names, as on the word's own view, so there only the shape counts.
          if (meet(s, C.shapeBox(n, d.at(n.key))) || (!d.added.includes(n) && meet(s, inside(n, d.at(n.key))))) hits.push([e.type, called(n)]);
        }
      }
    }
    for (const e of d.was.edges.filter((x) => !x.crossing)) {
      for (const s of stretches(pointsOf(d, e))) for (const n of d.added) if (meet(s, inside(n, d.at(n.key)))) hits.push([e.type, called(n)]);
    }
    assert(tried > 6, `${what}: guard: its lines are drawn`);
    assert(hits.length === 0, `${what}: a line through a node: ${few(hits)}`);
  }
});

test('CEA-L6 (AC2): no line of an Atom lies along a line of the concept, where the two would read as one', () => {
  for (const [what, d] of everyOne()) {
    const theirs = d.was.edges.filter((e) => !e.crossing).flatMap((e) => stretches(pointsOf(d, e)));
    const along = (a, b, i, w) => a[w] === 0 && b[w] === 0 && Math.abs(a[i] - b[i]) < 2;
    const shared = (a, b, i, w) => Math.min(a[i] + a[w], b[i] + b[w]) - Math.max(a[i], b[i]);
    const hits = d.its.flatMap((e) => stretches(pointsOf(d, e)).flatMap((a) => theirs.filter((b) => (along(a, b, 'x', 'w') && shared(a, b, 'y', 'h') > 12) || (along(a, b, 'y', 'h') && shared(a, b, 'x', 'w') > 12)).map(() => e.type)));
    assert(theirs.length > 5 && hits.length === 0, `${what}: ${few(hits)}`);
  }
});

test('CEA-L7 (AC2): the Atoms keep the shape of the property tree: each stands as far from its property as every other does, below the lowest property, and never right of it', () => {
  for (const [what, d] of everyOne()) {
    const first = new Map();
    for (const n of [...d.of('atom'), ...d.of('place')].filter((x) => x.property)) if (!first.has(n.property)) first.set(n.property, n);
    const off = [...first.values()].map((n) => [d.at(n.key).x - d.at(n.property).x, d.at(n.key).y - d.at(n.property).y]);
    assert(off.length >= 4 && new Set(off.map(show)).size === 1, `${what}: one distance for all; got ${show([...new Set(off.map(show))].slice(0, 4))}`);
    assert(off[0][0] <= 0, `${what}: moved left or not at all; got ${off[0][0]}`);
    const low = Math.max(...d.was.nodes.filter((n) => ['property', 'primary'].includes(n.kind) && n.side === 'left').map((n) => { const b = C.nodeBox(n, d.at(n.key)); return b.y + b.h; }));
    for (const n of d.added) { const b = C.nodeBox(n, d.at(n.key)); assert(b.y > low, `${what}: ${called(n)} is below the property tree, which ends at ${low}; it starts at ${b.y}`); }
  }
  // Rover as the only element, as on staging.
  const reads = F.dog();
  Object.assign(reads, { sets: reads.sets.slice(0, 1), elements: reads.elements.slice(0, 1) });
  const d = shown(whole(reads, F.DOG), F.ROVER, F.answerFor(F.ROVER));
  assert(d.of('atom').length === 3 && d.of('atom').every((n) => d.at(n.key).x === d.at(n.property).x), `on a small concept nothing is in the way, so they stand in the properties' own columns; got ${show(d.of('atom').map((n) => [d.at(n.key).x, d.at(n.property).x]))}`);
});

test('CEA-L8 (AC2): the element\'s line leaves the element once: its lines to its first Atoms run together to one stem and part there, however far away it is', () => {
  let farthest = 0;
  for (const [what, d] of everyOne()) {
    const mine = d.its.filter((e) => e.type === 'IS_ATOMIZED_INTO' && d.graph.nodes.find((n) => n.key === e.from).key === d.word.key);
    assert(mine.length >= 2, `${what}: guard: more than one first Atom`);
    const lines = mine.map((e) => pointsOf(d, e));
    const { x, y } = d.at(d.word.key);
    const { w, h } = C.sizeOf(d.graph.nodes.find((n) => n.key === d.word.key).kind);
    for (const [i, pts] of lines.entries()) {
      assert(pts.every((p, k) => !k || p[0] === pts[k - 1][0] || p[1] === pts[k - 1][1]), `${what}: across and down alone; got ${show(pts.slice(0, 6))}`);
      assert(Math.abs(pts[0][0] - x) <= w / 2 + 1 && Math.abs(pts[0][1] - y) <= h / 2 + 1, `${what}: it starts at the element, ${show([x, y])}; got ${show(pts[0])}`);
      const to = d.at(mine[i].to);
      assert(pts[pts.length - 1][1] === to.y && pts[pts.length - 1][0] > to.x, `${what}: and ends at its Atom's right side`);
      assert(same(pts[0], lines[0][0]), `${what}: they leave it at one point; got ${show([pts[0], lines[0][0]])}`);
    }
    // The stem is the last turn, in the gap beside the first Atoms' column. One that comes level with its Atom runs straight on.
    const beside = (pts, e) => pts.length > 2 && pts[pts.length - 2][0] === pts[pts.length - 3][0] && pts[pts.length - 2][0] < d.at(e.to).x + 180;
    const turned = lines.filter((pts, i) => beside(pts, mine[i]));
    const stems = new Set(turned.map((pts) => pts[pts.length - 2][0]));
    assert(turned.length >= lines.length - 1 && stems.size === 1, `${what}: one stem; got ${show(lines.map((pts) => pts.slice(-3)))}`);
    const [stem] = stems;
    const way = (pts) => pts.slice(0, pts.findIndex((p) => p[0] === stem));
    assert(turned.every((pts) => same(way(pts), way(turned[0]))), `${what}: one way to it; got ${show(turned.map(way).slice(0, 2))}`);
    farthest = Math.max(farthest, y);
  }
  assert(farthest > 4000, `guard: one of them stood far below the property tree; the farthest at ${farthest}`);
});

test('CEA-L9 (AC2): what the view goes to: first the element with its Atoms and their properties, then the Atoms and their properties, then the Atoms alone, each rectangle holding its nodes with their names', () => {
  for (const [what, d] of everyOne()) {
    const { reveal } = d.layout;
    assert(Array.isArray(reveal) && reveal.length === 3 && reveal.every((r) => [r.x, r.y, r.w, r.h].every(Number.isFinite)), `${what}: reveal is three rectangles, { x, y, w, h } (${ADR} Decision 2); got ${show(reveal)}`);
    const holds = (r, n) => { const b = C.nodeBox(n, d.at(n.key)); return b.x >= r.x - 0.01 && b.y >= r.y - 0.01 && b.x + b.w <= r.x + r.w + 0.01 && b.y + b.h <= r.y + r.h + 0.01; };
    const properties = d.graph.nodes.filter((n) => n.kind === 'property' && d.of('atom').some((a) => a.property === n.key));
    const element = d.graph.nodes.find((n) => n.key === d.word.key);
    for (const [i, held] of [[0, [element, ...d.added, ...properties]], [1, [...d.added, ...properties]], [2, d.added]]) for (const n of held) assert(holds(reveal[i], n), `${what}: rectangle ${i + 1} holds ${called(n)}`);
    const size = reveal.map((r) => r.w * r.h);
    assert(size[0] >= size[1] && size[1] > size[2], `${what}: each smaller than the one before; got ${show(size)}`);
  }
});

test('CEA-L10 (AC2): with no Atom and no empty place to draw, as for a concept with no property tree, the concept is drawn as it is, with nothing to go to', () => {
  const answer = F.answerFor(F.ROVER);
  Object.assign(answer.concepts[0], { tree: 'none', atoms: 0, places: [] });
  const w = whole(F.dog(), F.DOG);
  for (const given of [answer, { ...answer, concepts: answer.concepts.slice(1) }]) {
    const d = shown(w, F.ROVER, given);
    assert(d.added.length === 0 && d.its.length === 0, `nothing added; got ${show(d.added.map(called))}`);
    assert(same([...d.layout.places], [...w.base.places]) && same([...d.layout.routes], [...w.base.routes]) && same(d.layout.bounds, w.base.bounds), 'the concept\'s own layout');
    assert(!d.layout.reveal || d.layout.reveal.length === 0, `nothing to go to; got ${show(d.layout.reveal)}`);
  }
});

test('CEA-L11 (AC2): a word whose Atoms are elements of the concept too, and one with a value that is the key of a node drawn: each node is still drawn once, each line has both its ends, and an Atom drawn twice opens its own page from either', () => {
  const L = lib();
  const answer = F.answerFor(F.ROVER, { made: true });
  const [breed, name] = answer.concepts[0].places;
  const reads = F.dog();
  reads.elements.push({ tapestryKey: breed.atom, name: 'breed of Rover', kind: 'atom', sets: [F.ref(2, 'superset for dogs')] });
  name.value = F.FIDO.key;
  const d = shown(whole(reads, F.DOG), F.ROVER, answer);
  const keys = d.graph.nodes.map((n) => n.key);
  assert(new Set(keys).size === keys.length, `each key once; twice: ${show(keys.filter((k, i) => keys.indexOf(k) !== i))}`);
  const ids = d.graph.edges.map((e) => e.id);
  assert(new Set(ids).size === ids.length && d.graph.edges.every((e) => keys.includes(e.from) && keys.includes(e.to)), 'each line once, between two nodes drawn');
  const atom = d.of('atom').find((n) => n.path === 'dog.breed');
  assert(atom && atom.key !== breed.atom && L.nodeKeyOf(atom) === breed.atom, `the Atom's own node opens ${breed.atom}; got ${show(atom && L.nodeKeyOf(atom))}`);
  assert(d.was.nodes.some((n) => n.key === breed.atom), 'and the element stays where it was');
  assert(d.its.some((e) => e.type === 'IS_AN_ATOM_OF' && e.from === atom.key && e.to === breed.property) && !d.its.some((e) => e.from === breed.atom), 'its lines leave the Atom, not the element');
});

test('CEA-L12 (AC4): the keys of what is only proposed, of values and of empty places carry their element\'s own, so one element\'s never pass for another\'s', () => {
  const w = whole(F.dog(), F.DOG);
  const [a, b] = [F.ROVER, F.REX].map((word) => shown(w, word, F.answerFor(word)));
  assert(a.added.length >= 7 && b.added.length >= 6, 'guard: both have some');
  const shared = a.added.map((n) => n.key).filter((k) => b.added.some((n) => n.key === k));
  assert(shared.length === 0, `no key in both; got ${show(shared)}`);
});

test('CEA-L13 (AC2): the key under the picture has the new shapes while they are drawn, and an element that is a concept\'s header has its Atoms as any other', () => {
  const kinds = C.kindsDrawn(rover().graph);
  for (const kind of ['atom', 'value', 'place']) assert(kinds.includes(kind), `${kind} in ${show(kinds)}`);
  const w = whole(F.dog(), F.DOG);
  assert(!C.kindsDrawn(w.graph).includes('atom'), 'and not before');
  const hound = shown(w, F.HOUND, F.answerFor(F.HOUND));
  assert(hound.was.nodes.find((n) => n.key === F.HOUND.key).kind === 'concept' && hound.of('atom').length === 2 && hound.of('place').length === 2, `two Atoms and two empty places; got ${show(hound.added.map(called))}`);
});

test('CEA-L14 (AC2): it is worked out as a press is, at once, on the largest concept; and the browser\'s build takes every module it needs', () => {
  const { m, w } = sized('797 elements in 132 sets');
  const L = lib();
  const took = spread(w, m.words, 9).map((word) => {
    const answer = m.answerFor(word.key);
    const from = process.hrtime.bigint();
    L.layoutShownAtoms(L.showWordAtoms(w.graph, { word, concept: THING, answer, properties: m.reads.properties }), w.base);
    return Number(process.hrtime.bigint() - from) / 1e6;
  }).sort((a, b) => a - b);
  // Ten times what the design measured, so a busy machine passes and a layout that grows with the square of the elements doesn't.
  assert(took[Math.floor(took.length / 2)] < 300, `the middle one of ${took.length} under 300 ms; got ${show(took.map(Math.round))}`);
  const way = path.join(ROOT, 'src/lib/explorerWay.js');
  assert(fs.existsSync(way), `src/lib/explorerWay.js does not exist yet (${ADR}, Implementation notes)`);
  // Vite transforms only the CommonJS files this list names. One left out works in dev and in Node, and breaks the build.
  const include = fs.readFileSync(path.join(ROOT, 'ui/vite.config.js'), 'utf8').match(/include: \[(.*)\]/)[1].split(',').map((x) => x.trim()).filter((x) => x.startsWith('/')).map((x) => new RegExp(x.slice(1, -1)));
  const needs = [...fs.readFileSync(LIB, 'utf8').matchAll(/require\('\.\/([^']+)'\)/g)].map((x) => `src/lib/${x[1]}.js`);
  assert(needs.includes('src/lib/explorerWay.js'), `explorerWordAtoms.js uses it; it requires ${show(needs)}`);
  for (const file of needs) assert(include.some((re) => re.test(file)), `commonjsOptions.include in ui/vite.config.js has ${file}`);
});

// Added in the implementation: the design says what is shown when a rectangle fits, and this is when none does.
test('CEA-L15 (AC2): the view takes the first rectangle that fits at half size or more, in the middle; on a window too narrow for any, the last at half size from its top right corner, where the element\'s line arrives', () => {
  const [far, near, alone] = [{ x: -1000, y: -200, w: 3000, h: 900 }, { x: -1000, y: -200, w: 1200, h: 900 }, { x: -1000, y: 200, w: 800, h: 400 }];
  const wide = C.revealView([far, near, alone], { w: 1100, h: 640 });
  const middle = (v, box) => [v.x + box.w / v.zoom / 2, v.y + box.h / v.zoom / 2].map(Math.round);
  assert(wide.zoom >= 0.5 && wide.zoom <= 1 && same(middle(wide, { w: 1100, h: 640 }), [-400, 250]), `the second, in the middle; got ${show(wide)}`);
  assert(C.revealView([{ x: 0, y: 0, w: 10, h: 10 }], { w: 1100, h: 640 }).zoom === 1, 'never larger than life');
  const phone = C.revealView([far, near, alone], { w: 340, h: 500 });
  assert(phone.zoom === 0.5 && Math.round(phone.x + 340 / 0.5) === -200 + 40 && phone.y <= 200 && phone.y + 500 / 0.5 >= 600, `the last, from its right end; got ${show(phone)}`);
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
  console.log(`\nconcept-atomization-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
