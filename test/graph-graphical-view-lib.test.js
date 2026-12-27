'use strict';
/**
 * graph-graphical-view #1: the pure pieces of a graph's picture "Graphical View". Its address, and the module that
 * arranges the concept headers (src/lib/explorerIntegrationGraph.js).
 *
 * Story: engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.md
 * ADR:   engineering-team/decisions/graph-graphical-view/0001-the-arrangement-and-the-shared-drawing.md
 * Plan:  engineering-team/stories/graph-graphical-view/1-graphical-view-of-a-graph.test-plan.md
 *
 * Stack-free. The check figures are the story's, for the saved graph of 2026-12-19 (test/helpers/conceptHeadersFixture.js).
 * They are measured here from where the cards stand and how the lines run, not taken from the module.
 *
 * L18 to L23 were added after review 1 (ADR Decision 2 points 2, 5 and 7, as amended on 2026-12-26).
 *
 * EXPECTED NOW (before implementation): L1 FAILS because pictureChoiceOf reads picture=graphical as "supersets"; L16
 * because openingView does not know layout.whole; the others because src/lib/explorerIntegrationGraph.js does not exist.
 */

const fs = require('fs');
const path = require('path');
const FX = require('./helpers/conceptHeadersFixture');

const ROOT = path.resolve(__dirname, '..');
const LIB_FILE = path.join(ROOT, 'src/lib/explorerIntegrationGraph.js');
const { foldHubs } = require(path.join(ROOT, 'src/lib/explorerHeadersPicture.js'));
const S = 'SUBSUMES';
const I = 'HAS_INSTANCE';
const P = 'PROVIDES_VALUES_FOR';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib() {
  assert(fs.existsSync(LIB_FILE), 'src/lib/explorerIntegrationGraph.js does not exist yet (ADR graph-graphical-view/0001 Decision 2)');
  const M = require(LIB_FILE);
  for (const f of ['buildIntegrationGraph', 'layoutIntegrationGraph', 'integrationLinePoints']) assert(typeof M[f] === 'function', `explorerIntegrationGraph.js exports ${f}`);
  return M;
}

// ── a graph, arranged ──────────────────────────────────────────────────────────────────────────────────────────────────

/** What the page does with an answer: fold, build, arrange. Kept, since several tests look at the same arrangement. */
const kept = new Map();
function arrange(id, answer) {
  if (kept.has(id)) return kept.get(id);
  const M = lib();
  const folds = foldHubs(answer.concepts, answer.lines);
  const graph = M.buildIntegrationGraph({ concepts: answer.concepts, lines: answer.lines, folds });
  const layout = M.layoutIntegrationGraph(graph);
  const names = new Map(answer.concepts.map((c) => [c.tapestryKey, c.name]));
  const keys = new Map(answer.concepts.map((c) => [c.name, c.tapestryKey]));
  const out = {
    M, answer, folds, graph, layout, names, keys,
    at: (name) => layout.places.get(keys.get(name)),
    size: new Map(graph.nodes.map((n) => [n.key, n])),
    drawn: graph.edges.filter((e) => e.from !== e.to && !(e.folded && e.folded.length)),
    say: (e) => `${names.get(e.from)} -> ${names.get(e.to)}`,
  };
  kept.set(id, out);
  return out;
}
const saved = (view = 'whole') => arrange(view, FX.answer(view));

/** A made-up answer: concepts by name, in the read's order, and lines [type, from, to]. */
function made(names, lines) {
  const sorted = [...names].sort();
  const key = (n) => FX.keyOf(`header:${n}`);
  const at = (l) => [sorted.indexOf(l[1]), [S, I, P].indexOf(l[0]), sorted.indexOf(l[2])];
  return {
    concepts: sorted.map((name) => ({ tapestryKey: key(name), name, address: null, author: null, own: true })),
    lines: [...lines].sort((a, b) => at(a).reduce((d, v, i) => d || v - at(b)[i], 0))
      .map(([type, a, b]) => ({ type, from: key(a), to: key(b), properties: type === P ? 1 : 0, routes: [], routesLeftOut: 0 })),
  };
}
/** The saved graph with some concepts taken out and others put in. */
function altered({ drop = [], add = [], lines = [] }) {
  const a = FX.answer('whole');
  const gone = new Set(drop.map(FX.headerKey));
  const nameOf = new Map(a.concepts.map((c) => [c.tapestryKey, c.name]));
  return made(
    [...a.concepts.filter((c) => !gone.has(c.tapestryKey)).map((c) => c.name), ...add],
    [...a.lines.filter((l) => !gone.has(l.from) && !gone.has(l.to)).map((l) => [l.type, nameOf.get(l.from), nameOf.get(l.to)]), ...lines],
  );
}

// ── what the arrangement looks like, measured from outside ─────────────────────────────────────────────────────────────

const boxOf = (v, key, by = 0) => {
  const p = v.layout.places.get(key);
  const n = v.size.get(key);
  return { x1: p.x - n.w / 2 - by, y1: p.y - n.h / 2 - by, x2: p.x + n.w / 2 + by, y2: p.y + n.h / 2 + by };
};
const step = (v, e) => { const a = v.layout.places.get(e.from); const b = v.layout.places.get(e.to); return [b.x - a.x, b.y - a.y]; };
/** Lines against their direction: "subsumes" down-left, "has as an instance" down-right, "provides values for" rightward. */
const against = (v, type) => v.drawn.filter((e) => e.type === type).filter((e) => {
  const [dx, dy] = step(v, e);
  if (type === P) return !(dx > 0);
  return !(dy > 0 && (type === S ? dx < 0 : dx > 0));
}).map(v.say);
function overlaps(v) {
  const keys = [...v.layout.places.keys()];
  const out = [];
  keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => {
    const [p, q] = [boxOf(v, a), boxOf(v, b)];
    if (p.x1 < q.x2 && q.x1 < p.x2 && p.y1 < q.y2 && q.y1 < p.y2) out.push(`${v.names.get(a)} / ${v.names.get(b)}`);
  }));
  return out;
}
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
/** Whether the piece from a to b enters a box: what is left of it once each side has cut it. */
function enters(a, b, box) {
  let [from, to] = [0, 1];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  for (const [d, room] of [[-dx, a[0] - box.x1], [dx, box.x2 - a[0]], [-dy, a[1] - box.y1], [dy, box.y2 - a[1]]]) {
    if (d === 0) { if (room <= 0) return false; } else if (d < 0) from = Math.max(from, room / d); else to = Math.min(to, room / d);
  }
  return from < to;
}
function tangle(v) {
  const lines = v.drawn.map((e) => ({ e, pts: v.M.integrationLinePoints(e, v.layout, v.layout.places) }));
  const pieces = ({ pts }) => pts.slice(1).map((q, i) => [pts[i], q]);
  const crossing = [];
  const behind = [];
  lines.forEach((l, i) => {
    lines.slice(i + 1).forEach((m) => {
      if ([l.e.from, l.e.to].some((k) => k === m.e.from || k === m.e.to)) return;
      if (pieces(l).some(([a, b]) => pieces(m).some(([c, d]) => cross(a, b, c, d)))) crossing.push(`${v.say(l.e)} x ${v.say(m.e)}`);
    });
    for (const k of v.layout.places.keys()) {
      if (k !== l.e.from && k !== l.e.to && pieces(l).some(([a, b]) => enters(a, b, boxOf(v, k, -1)))) behind.push(`${v.say(l.e)} behind ${v.names.get(k)}`);
    }
  });
  return { crossing, behind: [...new Set(behind)] };
}
/**
 * The lines that run against their direction with nothing to excuse it: each could be turned round and leave every line that
 * follows its own direction as it is. One that couldn't would close a loop with them. Folded lines count among those that
 * follow, and are never asked to.
 */
function needless(v) {
  const follows = (e) => { const [dx, dy] = step(v, e); return e.type === P ? dx > 0 : dy > 0 && (e.type === S ? dx < 0 : dx > 0); };
  const leftFirst = (e) => (e.type === S ? [e.to, e.from] : [e.from, e.to]);
  const [across, down] = [new Map(), new Map()];
  const note = (map, a, b) => map.set(a, [...(map.get(a) || []), b]);
  for (const e of v.graph.edges.filter((x) => x.from !== x.to && follows(x))) {
    note(across, ...leftFirst(e));
    if (e.type !== P) note(down, e.from, e.to);
  }
  const leads = (map, from, to) => {
    const seen = new Set([from]);
    for (const k of seen) for (const n of map.get(k) || []) seen.add(n);
    return seen.has(to);
  };
  return v.drawn.filter((e) => !follows(e)).filter((e) => {
    const [left, right] = leftFirst(e);
    return !leads(across, right, left) && (e.type === P || !leads(down, e.to, e.from));
  }).map((e) => `${v.say(e)} (${e.type})`);
}
/** Every A, B and C where A provides values for B, A has C as an instance and B subsumes C. */
function triangles(v) {
  const has = new Set(v.answer.lines.map((l) => `${l.type} ${l.from} ${l.to}`));
  const keys = v.answer.concepts.map((c) => c.tapestryKey);
  return v.answer.lines.filter((l) => l.type === P && l.from !== l.to)
    .map((l) => ({ a: l.from, b: l.to, cs: keys.filter((k) => k !== l.from && k !== l.to && has.has(`${I} ${l.from} ${k}`) && has.has(`${S} ${l.to} ${k}`)) }))
    .filter((t) => t.cs.length);
}
function checkTriangles(v, where) {
  for (const t of triangles(v)) {
    const [a, b] = [boxOf(v, t.a), boxOf(v, t.b)];
    const who = `${where}: ${v.names.get(t.a)} and ${v.names.get(t.b)}`;
    assert(a.x2 < b.x1, `${who}: A stands wholly to the left of B`);
    const high = t.cs.filter((c) => { const y = boxOf(v, c).y1; return y < a.y2 || y < b.y2; });
    assert(high.length === 0, `${who}: every C stands below both; these don't: ${high.map((k) => v.names.get(k)).join(', ')}`);
  }
}

// ── the address ────────────────────────────────────────────────────────────────────────────────────────────────────────

test('GGV-L1 (AC-1): picture=graphical is the address of "Graphical View", beside a tapestry\'s own; every other address opens what it opened before', () => {
  const A = require(path.join(ROOT, 'src/lib/explorerAddress.js'));
  const tk = FX.tapestryKey('bot team');
  assert(A.pictureChoiceOf('?picture=graphical') === 'graphical', `picture=graphical is the choice "graphical"; got ${show(A.pictureChoiceOf('?picture=graphical'))}`);
  assert(A.pictureChoiceOf(`?graph=${tk}&picture=graphical`) === 'graphical', 'and beside graph');
  assert(A.picturePath(null, 'graphical') === `${A.PICTURE_PATH}?picture=graphical`, A.picturePath(null, 'graphical'));
  assert(A.picturePath(tk, 'graphical') === `${A.PICTURE_PATH}?graph=${tk}&picture=graphical`, A.picturePath(tk, 'graphical'));
  for (const s of ['', '?picture=', '?picture=other', '?picture=Graphical', `?graph=${tk}`]) assert(A.pictureChoiceOf(s) === 'supersets', `${show(s)} still opens "Concepts with their supersets"`);
  assert(A.pictureChoiceOf('?picture=headers') === 'headers' && A.picturePath(null, 'headers') === `${A.PICTURE_PATH}?picture=headers`, '"Concept headers only" keeps its address');
  assert(A.picturePath(null) === A.PICTURE_PATH && A.picturePath(null, 'other') === A.PICTURE_PATH, 'and the first picture its own');
});

// ── the module ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('GGV-L2 (AC-10): the module needs nothing else, never reads a clock or chance, and uses only arithmetic that every browser rounds alike', () => {
  lib();
  const src = fs.readFileSync(LIB_FILE, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  assert(!/\brequire\s*\(/.test(src) && !/^\s*import\s/m.test(src), 'plain CommonJS with no require and no import');
  assert(!/\bDate\b|\bperformance\b|Math\.random|\bcrypto\b/.test(src), 'no clock and no random source: the same graph must be arranged the same way');
  const ok = ['min', 'max', 'abs', 'round', 'floor', 'ceil', 'sqrt', 'imul', 'sign'];
  const odd = [...new Set([...src.matchAll(/Math\.(\w+)/g)].map((m) => m[1]))].filter((f) => !ok.includes(f));
  assert(odd.length === 0, `Math.${odd.join(', Math.')}: the last digit can differ between browsers (ADR Decision 2, point 5)`);
  assert(!/\*\*/.test(src), '** can differ between browsers too');
});

test('GGV-L3 (AC-2): it holds every concept once and every line of the read once, lines to itself included, for the whole graph and each tapestry', () => {
  const id = (l) => `${l.type} ${l.from} ${l.to}`;
  for (const view of ['whole', 'bot team', 'physics', 'reading list']) {
    const v = saved(view);
    const want = v.answer.concepts.map((c) => c.tapestryKey).sort();
    assert(show(v.graph.nodes.map((n) => n.key).sort()) === show(want), `${view}: ${want.length} concepts, each once; got ${v.graph.nodes.length}`);
    assert(show([...v.layout.places.keys()].sort()) === show(want), `${view}: each has one place`);
    assert(v.graph.nodes.every((n) => n.kind === 'card' && n.name === v.names.get(n.key) && n.w > 0 && n.h > 0), `${view}: each is a card with its name and its size`);
    assert(show(v.graph.edges.map(id).sort()) === show(v.answer.lines.map(id).sort()), `${view}: ${v.answer.lines.length} lines, each once, as the read gives them; got ${v.graph.edges.length}`);
    assert(new Set(v.graph.edges.map((e) => e.id)).size === v.graph.edges.length, `${view}: each line has an id of its own`);
  }
  assert(saved().graph.edges.filter((e) => e.from === e.to).length === 8, 'the whole graph has eight lines to itself');
});

test('GGV-L4 (AC-7): the lines "Concept headers only" folds carry the concepts that fold them, and no other line does', () => {
  const v = saved();
  const folded = v.graph.edges.filter((e) => e.folded && e.folded.length);
  assert(folded.length === 152 && v.drawn.length === 84, `61 and 91 folded, 84 drawn; got ${folded.length} and ${v.drawn.length}`);
  const by = (name, type) => folded.filter((e) => e.type === type && e.folded.includes(v.keys.get(name)));
  assert(by('word', S).length === 61 && by('word', S).every((e) => e.from === v.keys.get('word')), 'word folds the 61 it subsumes');
  assert(by('concept header', I).length === 91 && by('concept header', I).every((e) => e.from === v.keys.get('concept header')), 'concept header folds its 91 instances');
  assert(v.graph.edges.filter((e) => e.from === e.to).every((e) => !e.folded || !e.folded.length), 'a line to itself never folds');
  assert(saved('bot team').graph.edges.every((e) => !e.folded || !e.folded.length), 'and nothing folds in a small tapestry');
});

// ── the arrangement of the saved graph ─────────────────────────────────────────────────────────────────────────────────

test('GGV-L5 (AC-3): "subsumes" runs down and left, "has as an instance" down and right, "provides values for" left to right, to the story\'s figures', () => {
  const v = saved();
  const count = (t) => v.drawn.filter((e) => e.type === t).length;
  assert(count(S) === 27 && count(I) === 9 && count(P) === 48, show([count(S), count(I), count(P)]));
  assert(against(v, S).length === 0, `all 27 "subsumes" run down and left; against: ${against(v, S).join('; ')}`);
  assert(show(against(v, I)) === show(['node type -> word']), `"has as an instance" runs down and right but for node type -> word; against: ${against(v, I).join('; ')}`);
  assert(against(v, P).length <= 6, `at least 42 of 48 "provides values for" run left to right; against: ${against(v, P).join('; ')}`);
  const steep = v.drawn.filter((e) => e.type !== P).filter((e) => { const [dx, dy] = step(v, e); return dy > Math.abs(dx); });
  assert(steep.length >= 21, `at least 21 of the 36 vertical lines run more down than sideways; got ${steep.length}`);
});

test('GGV-L6 (AC-4): in every triangle A stands upper left, B upper right and the Cs below both, several Cs side by side in a row', () => {
  const v = saved();
  const found = triangles(v).map((t) => [v.names.get(t.a), v.names.get(t.b), t.cs.length]);
  assert(show(found) === show([['concept header', 'word', 60], ['dog breed', 'dog', 1], ['graph type', 'graph', 4]]), `the saved graph's triangles; got ${show(found)}`);
  checkTriangles(v, 'the saved graph');
  const row = triangles(v)[2].cs.map((k) => boxOf(v, k)).sort((a, b) => a.x1 - b.x1);
  assert(row.every((b) => b.y1 === row[0].y1) && row.slice(1).every((b, i) => b.x1 > row[i].x2), 'the four under graph type and graph stand side by side in one row');
  const [left, right] = [v.at('concept header'), v.at('word')];
  const others = v.graph.nodes.filter((n) => !['concept header', 'word'].includes(n.name)).map((n) => boxOf(v, n.key));
  assert(others.every((b) => b.y2 > left.y && b.y2 > right.y), 'concept header and word frame the picture from above');
  assert(others.every((b) => b.x1 > left.x - 200 && b.x2 < right.x + 200), 'one at its left end, the other at its right end');
});

test('GGV-L7 (AC-5): no two concepts overlap, the 28 with no other line stand in a strip at the bottom in name order, and the lines stay within the story\'s figures', () => {
  const v = saved();
  assert(overlaps(v).length === 0, `no overlap; got ${overlaps(v).join('; ')}`);
  const joined = new Set(v.drawn.flatMap((e) => [e.from, e.to]));
  const alone = v.answer.concepts.map((c) => c.tapestryKey).filter((k) => !joined.has(k));
  assert(alone.length === 28, `28 concepts with no line of their own; got ${alone.length}`);
  const lowest = Math.max(...[...joined].map((k) => boxOf(v, k).y2));
  assert(alone.every((k) => boxOf(v, k).y1 > lowest), 'the strip stands under everything else');
  const read = [...alone].sort((a, b) => boxOf(v, a).y1 - boxOf(v, b).y1 || boxOf(v, a).x1 - boxOf(v, b).x1);
  assert(show(read) === show(alone), 'read along its rows, the strip is in name order');
  const { crossing, behind } = tangle(v);
  assert(crossing.length <= 33, `at most 33 pairs of lines crossing; got ${crossing.length}`);
  assert(behind.length <= 8, `at most 8 lines behind a concept; got ${behind.length}: ${behind.join('; ')}`);
});

test('GGV-L8 (AC-10): the same graph is arranged the same way each time, in a bounded number of steps', () => {
  const v = saved();
  const again = v.M.layoutIntegrationGraph(v.M.buildIntegrationGraph({ ...FX.answer('whole'), folds: foldHubs(FX.answer('whole').concepts, FX.answer('whole').lines) }));
  assert(show([...again.places]) === show([...v.layout.places]), 'every concept stands where it stood');
  const run = (layout) => v.graph.edges.map((e) => v.M.integrationLinePoints(e, layout, layout.places));
  assert(show(run(again)) === show(run(v.layout)), 'and every line runs as it ran');
  // The trial took 11,856 steps in 0.6 s (ADR, Implementation notes). Review measures the second itself in a browser.
  assert(Number.isInteger(v.layout.steps) && v.layout.steps > 0 && v.layout.steps <= 15000, `at most 15,000 steps for the saved graph; got ${v.layout.steps}`);
  assert(again.steps === v.layout.steps, 'the same steps each time');
});

// ── other graphs ───────────────────────────────────────────────────────────────────────────────────────────────────────

const CATS = { add: ['cat', 'cat breed', 'siamese'], lines: [[S, 'cat', 'siamese'], [I, 'cat breed', 'siamese'], [P, 'cat breed', 'cat'], [S, 'word', 'cat'], [S, 'word', 'cat breed'], [S, 'word', 'siamese'], [I, 'concept header', 'cat'], [I, 'concept header', 'cat breed'], [I, 'concept header', 'siamese']] };
for (const [what, change] of [
  ['without "project"', { drop: ['project'] }],
  ['without "deployment" and "physics note"', { drop: ['deployment', 'physics note'] }],
  ['without "ruling"', { drop: ['ruling'] }],
  ['with a new triangle of cats', CATS],
]) {
  test(`GGV-L9 (AC-3 to AC-5): the rules hold when the graph changes a little: ${what}`, () => {
    const v = arrange(what, altered(change));
    assert(against(v, S).length === 0, `"subsumes" against its direction: ${against(v, S).join('; ')}`);
    assert(show(against(v, I)) === show(['node type -> word']), `"has as an instance" against: ${against(v, I).join('; ')}`);
    assert(against(v, P).length <= 6, `"provides values for" against: ${against(v, P).join('; ')}`);
    assert(overlaps(v).length === 0, `overlaps: ${overlaps(v).join('; ')}`);
    assert(triangles(v).length === (change === CATS ? 4 : 3), 'the triangles are there');
    checkTriangles(v, what);
    const { crossing, behind } = tangle(v);
    assert(crossing.length <= 40 && behind.length <= 8, `${crossing.length} crossings and ${behind.length} behind a concept`);
  });
}

test('GGV-L10 (AC-3): where lines conflict, only the conflict breaks a direction: a vertical line decides a pair, and one line gives way in a loop', () => {
  const pair = arrange('pair', made(['a', 'b'], [[S, 'a', 'b'], [P, 'a', 'b']]));
  assert(against(pair, S).length === 0, 'a subsumes b and provides values for it: b stands down and left');
  const both = arrange('both', made(['a', 'b'], [[P, 'a', 'b'], [P, 'b', 'a']]));
  assert(against(both, P).length === 1, 'values both ways: one of the two runs left to right');
  const ring = arrange('ring', made(['a', 'b', 'c'], [[P, 'a', 'b'], [P, 'b', 'c'], [P, 'c', 'a']]));
  assert(against(ring, P).length === 1, `a loop of values: one line runs back; got ${against(ring, P).join('; ')}`);
  const loop = arrange('loop', made(['a', 'b', 'c'], [[S, 'a', 'b'], [S, 'b', 'c'], [S, 'c', 'a']]));
  assert(show(against(loop, S)) === show(['c -> a']), `a loop of "subsumes" starts at its first concept by name; against: ${against(loop, S).join('; ')}`);
  for (const v of [pair, both, ring, loop]) assert(overlaps(v).length === 0, 'and nothing overlaps');
});

test('GGV-L11 (AC-4): two As over one B, and nine Cs under one pair, keep the triangle\'s shape', () => {
  const tri = (a, b, cs) => [[P, a, b], ...cs.flatMap((c) => [[I, a, c], [S, b, c]])];
  const two = arrange('two As', made(['breed', 'colour', 'dog', 'c1', 'c2', 'c3'], [...tri('breed', 'dog', ['c1', 'c2', 'c3']), [P, 'colour', 'dog'], [I, 'colour', 'c2']]));
  assert(triangles(two).length === 2, 'both As make a triangle');
  checkTriangles(two, 'two As');
  const many = arrange('many Cs', made(['breed', 'dog', ...Array.from({ length: 9 }, (_, i) => `c${i}`)], tri('breed', 'dog', Array.from({ length: 9 }, (_, i) => `c${i}`))));
  checkTriangles(many, 'nine Cs');
  const ys = new Set(triangles(many)[0].cs.map((k) => boxOf(many, k).y1));
  assert(ys.size === 1, 'nine Cs still stand in one row');
  assert(against(two, S).length + against(two, I).length + against(many, S).length + against(many, I).length === 0, 'and the lines to them run down and inward');
});

test('GGV-L12 (AC-2, AC-10): small tapestries, a graph with no line, one concept and none are arranged too', () => {
  for (const view of ['bot team', 'physics', 'reading list']) {
    const v = saved(view);
    assert(overlaps(v).length === 0, `${view}: ${overlaps(v).join('; ')}`);
    assert(against(v, S).length + against(v, I).length === 0, `${view}: the vertical lines follow their direction`);
    const back = v.drawn.filter((e) => e.type === P && step(v, e)[0] <= 0 && !v.drawn.some((o) => o.type === P && o.from === e.to && o.to === e.from));
    assert(back.length === 0, `${view}: only one of a pair that runs both ways may run back; ${back.map(v.say).join('; ')}`);
    assert(tangle(v).behind.length === 0, `${view}: no line behind a concept`);
  }
  const alone = arrange('alone', made(['a'], []));
  assert(alone.layout.places.size === 1 && Object.values(alone.layout.bounds).every(Number.isFinite), 'one concept');
  const none = arrange('none', made([], []));
  assert(none.layout.places.size === 0 && Object.values(none.layout.bounds).every(Number.isFinite), 'no concept, and no failure');
});

test('GGV-L17 (AC-5, AC-10): any graph at all: every concept has a place, none overlap, and the steps stay bounded', () => {
  let seed = 7;
  const pick = (n) => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed % n; };
  for (let g = 0; g < 8; g++) {
    const n = 12 + pick(24);
    const name = (i) => `c${String(i).padStart(2, '0')}`;
    const lines = new Map();
    for (let i = 0; i < n + pick(n); i++) { const l = [[S, I, P][pick(3)], name(pick(n)), name(pick(n))]; lines.set(l.join(' '), l); }
    // Half of them have concepts whose lines fold: one that subsumes most, one that has most as instances, one both.
    if (g % 2) for (let i = 2; i < n; i++) for (const l of [[S, name(0), name(i)], [I, name(1), name(i)], ...(g % 4 === 3 ? [[I, name(0), name(i)], [P, name(2), name(i)]] : [])]) lines.set(l.join(' '), l);
    const v = arrange(`any ${g}`, made(Array.from({ length: n }, (_, i) => name(i)), [...lines.values()]));
    const what = `graph ${g} (${n} concepts, ${lines.size} lines)`;
    assert(v.layout.places.size === n && [...v.layout.places.values()].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), `${what}: every concept has a place`);
    assert(overlaps(v).length === 0, `${what}: ${overlaps(v).slice(0, 4).join('; ')}`);
    // A step's cost grows with the lines it is scored against: the saved graph's bound is 15,000 steps for 84 lines.
    assert(v.layout.steps * v.drawn.length <= 15000 * 84, `${what}: ${v.layout.steps} steps for ${v.drawn.length} lines`);
    for (const e of v.graph.edges) assert(v.M.integrationLinePoints(e, v.layout, v.layout.places).flat().every(Number.isFinite), `${what}: ${v.say(e)} runs somewhere`);
  }
});

/** Every order of a list. */
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));
/** A tapestry of some of the saved graph's concepts, with the lines the saved graph gives them. */
function cut(names) {
  const a = FX.answer('whole');
  const nameOf = new Map(a.concepts.map((c) => [c.tapestryKey, c.name]));
  return made(names, a.lines.map((l) => [l.type, nameOf.get(l.from), nameOf.get(l.to)]).filter((l) => names.includes(l[1]) && names.includes(l[2])));
}

test('GGV-L18 (AC-4): a triangle keeps its shape under a concept that subsumes both its A and its B, whatever they are called', () => {
  for (const names of [['word', 'dog', 'dog breed', 'irish setter'], ['word', 'graph', 'graph type']]) {
    const more = names.includes('graph') ? triangles(saved())[2].cs.map((k) => saved().names.get(k)) : [];
    const v = arrange(`word over ${names[1]}`, cut([...names, ...more]));
    assert(triangles(v).length === 1, `${names.join(', ')}: a triangle`);
    checkTriangles(v, names.join(', '));
    assert(needless(v).length === 0, `${names.join(', ')}: ${needless(v).join('; ')}`);
  }
  const lines = (over, [a, b, c, top]) => [[S, b, c], [I, a, c], [P, a, b], ...over.map((k) => [S, top, k === 'a' ? a : b])];
  for (const over of [['a', 'b'], ['a'], ['b'], []]) {
    for (const names of orders(['ant', 'bee', 'cow', 'dog'])) {
      const v = arrange(`${over} ${names}`, made(over.length ? names : names.slice(0, 3), lines(over, names)));
      checkTriangles(v, `a concept over ${over.join(' and ') || 'neither'}, A B C and it called ${names.join(', ')}`);
      assert(needless(v).length === 0, `${names.join(', ')}: ${needless(v).join('; ')}`);
    }
  }
  // B further down: the top concept subsumes A, and something that subsumes B.
  const deep = arrange('deep', made(['a', 'b', 'c', 'mid', 'top'], [[S, 'top', 'a'], [S, 'top', 'mid'], [S, 'mid', 'b'], [S, 'b', 'c'], [I, 'a', 'c'], [P, 'a', 'b']]));
  checkTriangles(deep, 'B two steps down');
  assert(needless(deep).length === 0, needless(deep).join('; '));
  // Settling mends a direction whatever the rules do, so these two look at what only the rules keep.
  assert(deep.at('a').y === deep.at('b').y, `B two steps down: A stands level with B, not ${deep.at('a').y} and ${deep.at('b').y}`);
  const four = triangles(saved())[2].cs.map((k) => saved().names.get(k));
  const framed = arrange('graph type and graph under word and concept header', cut(['word', 'concept header', 'graph', 'graph type', ...four]));
  const heights = four.map((n) => framed.at(n).y);
  assert(four.length === 4 && new Set(heights).size === 1, `under word and concept header, ${four.join(', ')} stand in one row: ${heights.join(', ')}`);
});

test('GGV-L19 (AC-3): the concepts of a row stand in the order their lines ask for: the bot team under word', () => {
  const v = arrange('bot team under word', cut(['word', ...saved('bot team').answer.concepts.map((c) => c.name)]));
  assert(v.answer.concepts.length === 7, show(v.answer.concepts.map((c) => c.name)));
  assert(needless(v).length === 0, `against their direction with nothing to excuse it: ${needless(v).join('; ')}`);
  const names = ['e', 'd', 'c', 'b', 'a'];
  const chain = arrange('a chain under one', made(['top', ...names], [...names.map((n) => [S, 'top', n]), ...names.slice(1).map((n, i) => [P, names[i], n])]));
  assert(show([...names].sort((p, q) => chain.at(p).x - chain.at(q).x)) === show(names), 'e provides values for d, d for c, and so on: they stand in that order');
  assert(new Set(names.map((n) => chain.at(n).y)).size === 1, 'and still in one row');
});

test('GGV-L20 (AC-3 to AC-5): in any graph a line breaks its direction only where the lines conflict, and no two concepts overlap', () => {
  let seed = 11;
  const pick = (n) => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed % n; };
  const check = (what, answer) => {
    const v = arrange(what, answer);
    assert(needless(v).length === 0, `${what}: against their direction with nothing to excuse it: ${needless(v).slice(0, 4).join('; ')}`);
    assert(overlaps(v).length === 0, `${what}: overlapping: ${overlaps(v).slice(0, 4).join('; ')}`);
    assert([...v.layout.places.values()].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), `${what}: every concept has a place`);
  };
  // Tapestries cut from the saved graph, each grown along its lines so that it hangs together, half of them with word.
  const all = saved().answer.concepts.map((c) => c.name);
  const lines = saved().drawn.map((e) => [saved().names.get(e.from), saved().names.get(e.to)]);
  for (let g = 0; g < 24; g++) {
    const names = new Set([all[pick(all.length)], ...(g % 2 ? ['word'] : [])]);
    for (let tries = 0; names.size < 5 + (g % 12) && tries < 400; tries++) {
      const near = lines.filter(([a, b]) => names.has(a) !== names.has(b));
      if (near.length && pick(4)) near[pick(near.length)].forEach((n) => names.add(n)); else names.add(all[pick(all.length)]);
    }
    check(`${names.size} of the saved graph's concepts (${g})`, cut([...names]));
  }
  // Made-up graphs, up to four lines for each concept.
  for (const [n, m] of [[6, 9], [15, 45], [25, 75], [40, 60], [40, 80], [60, 90], [60, 120]]) {
    for (let g = 0; g < 4; g++) {
      const name = (i) => `c${String(i).padStart(2, '0')}`;
      const made_ = new Map();
      while (made_.size < m) { const l = [[S, I, P][pick(3)], name(pick(n)), name(pick(n))]; made_.set(l.join(' '), l); }
      check(`${n} concepts, ${m} lines (${g})`, made(Array.from({ length: n }, (_, i) => name(i)), [...made_.values()]));
    }
  }
});

test('GGV-L21 (AC-3, AC-5): so too where concepts are busy: the frame gives way to a line that needs it to, and the strip stays under everything', () => {
  const cs = Array.from({ length: 12 }, (_, i) => `c${String(i).padStart(2, '0')}`);
  const hub = [...cs.map((c) => [S, 'hub', c])];
  for (const [what, extra] of [
    ['something subsumes a busy concept', [[S, 'top', 'hub']]],
    ['something has a busy concept as an instance', [[I, 'top', 'hub']]],
    ['a busy concept provides values for something', [[P, 'hub', 'top']]],
    ['two busy concepts, and one subsumes the other', [...cs.map((c) => [I, 'top', c]), [S, 'top', 'hub']]],
  ]) {
    const v = arrange(what, made(['hub', 'top', 'zed', ...cs], [...hub, ...extra]));
    assert(v.graph.nodes.find((n) => n.name === 'hub').counts > 0, `${what}: hub folds its lines`);
    assert(needless(v).length === 0, `${what}: ${needless(v).join('; ')}`);
    assert(overlaps(v).length === 0, `${what}: ${overlaps(v).join('; ')}`);
    const zed = boxOf(v, v.keys.get('zed'));
    const joined = new Set(v.drawn.flatMap((e) => [e.from, e.to]));
    assert([...joined].every((k) => boxOf(v, k).y2 < zed.y1), `${what}: a concept with no line stands under those with one`);
  }
});

test('GGV-L22 (AC-10): the order the lines arrive in changes nothing', () => {
  const v = saved();
  const a = FX.answer('whole');
  let seed = 3;
  const pick = (n) => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed % n; };
  for (const lines of [[...a.lines].reverse(), a.lines.map((l) => [pick(1e6), l]).sort((p, q) => p[0] - q[0]).map((x) => x[1])]) {
    const w = v.M.layoutIntegrationGraph(v.M.buildIntegrationGraph({ concepts: a.concepts, lines, folds: foldHubs(a.concepts, lines) }));
    assert(show([...w.places]) === show([...v.layout.places]), 'every concept stands where it stood');
    const run = (layout) => v.graph.edges.map((e) => v.M.integrationLinePoints(e, layout, layout.places));
    assert(show(run(w)) === show(run(v.layout)), 'and every line runs as it ran');
  }
});

test('GGV-L23 (AC-5): a line that could go clear of a concept does, even where only the middle of a piece of its curve would touch it', () => {
  // A long curve's points are far apart, so a narrow card can stand between two of them.
  const v = saved();
  const { behind } = tangle(v);
  assert(behind.length <= 5, `the saved graph: at most 5 lines behind a concept (the story allows 8); got ${behind.length}: ${behind.join('; ')}`);
});

// ── the lines ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const rimGap = (v, key, [x, y], places = v.layout.places) => {
  const p = places.get(key);
  const n = v.size.get(key);
  const out = Math.max(Math.abs(x - p.x) - n.w / 2, Math.abs(y - p.y) - n.h / 2);
  return Math.abs(out);
};

test('GGV-L13 (AC-3, AC-6): every line runs from the edge of its origin to the edge of its destination; "provides values for" leaves a right side and enters a left side; the vertical kinds run straight', () => {
  const v = saved();
  for (const e of v.graph.edges.filter((x) => x.from !== x.to)) {
    const pts = v.M.integrationLinePoints(e, v.layout, v.layout.places);
    const [from, to] = [rimGap(v, e.from, pts[0]), rimGap(v, e.to, pts[pts.length - 1])];
    assert(from <= 4 && to <= 4, `${v.say(e)}: starts ${from.toFixed(1)} px from its origin's edge and ends ${to.toFixed(1)} px from its destination's`);
    if (e.type !== P) {
      const far = pts.map((p) => Math.abs(side(pts[0], pts[pts.length - 1], p)) / (Math.sqrt((pts[pts.length - 1][0] - pts[0][0]) ** 2 + (pts[pts.length - 1][1] - pts[0][1]) ** 2) || 1));
      assert(Math.max(...far) < 1, `${v.say(e)} (${e.type}) runs straight`);
    } else if (boxOf(v, e.to).x1 - boxOf(v, e.from).x2 > 30) {
      assert(Math.abs(pts[0][0] - boxOf(v, e.from).x2) <= 4 && Math.abs(pts[pts.length - 1][0] - boxOf(v, e.to).x1) <= 4, `${v.say(e)}: from a right side to a left side`);
    }
  }
});

test('GGV-L14 (AC-2): a line to itself is a small loop on its concept', () => {
  const v = saved();
  for (const e of v.graph.edges.filter((x) => x.from === x.to)) {
    const pts = v.M.integrationLinePoints(e, v.layout, v.layout.places);
    assert(rimGap(v, e.from, pts[0]) <= 4 && rimGap(v, e.from, pts[pts.length - 1]) <= 4, `${v.say(e)}: starts and ends on its card`);
    const b = boxOf(v, e.from);
    const out = Math.max(...pts.map(([x, y]) => Math.max(b.x1 - x, x - b.x2, b.y1 - y, y - b.y2)));
    assert(out >= 8 && out <= 60, `${v.say(e)}: stands out of its card, and stays small; it reaches ${out.toFixed(0)} px`);
  }
});

test('GGV-L15 (AC-8): when a concept is dragged its lines follow it, and no other line changes', () => {
  const v = saved();
  const key = v.keys.get('dog');
  const p = v.layout.places.get(key);
  const places = new Map(v.layout.places).set(key, { x: p.x + 260, y: p.y - 170 });
  let followed = 0;
  for (const e of v.graph.edges) {
    const [was, now] = [v.layout.places, places].map((q) => v.M.integrationLinePoints(e, v.layout, q));
    if (e.from !== key && e.to !== key) { assert(show(was) === show(now), `${v.say(e)} stays as it was`); continue; }
    followed += 1;
    assert(rimGap(v, e.from, now[0], places) <= 4 && rimGap(v, e.to, now[now.length - 1], places) <= 4, `${v.say(e)} still joins its two concepts`);
  }
  assert(followed >= 3, 'dog has lines to follow it');
});

test('GGV-L16 (AC-8): the arrangement opens whole: every concept in sight, in a wide box and in a narrow one', () => {
  const C = require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
  const long = { whole: true, bounds: { x: -100, y: -300, w: 4000, h: 2400 }, places: new Map() };
  const inside = (view, box, b, what) => {
    assert(view.x <= b.x && view.y <= b.y && view.x + box.w / view.zoom >= b.x + b.w && view.y + box.h / view.zoom >= b.y + b.h, `${what}: all of it in sight at ${view.zoom.toFixed(3)}`);
  };
  for (const box of [{ w: 1100, h: 640 }, { w: 340, h: 560 }]) {
    const view = C.openingView(long, box);
    inside(view, box, long.bounds, `a layout that asks to open whole, in ${box.w} by ${box.h}`);
    const g = C.groundOf(long, box, view.zoom);
    assert(g.x <= view.x && g.y <= view.y && g.x + g.w >= view.x + box.w / view.zoom && g.y + g.h >= view.y + box.h / view.zoom, 'and the ground reaches as far as the view');
  }
  const v = saved();
  assert(v.layout.whole === true, 'the arrangement asks for it');
  const b = v.layout.bounds;
  const cards = v.graph.nodes.map((n) => boxOf(v, n.key));
  assert(cards.every((c) => c.x1 >= b.x && c.y1 >= b.y && c.x2 <= b.x + b.w && c.y2 <= b.y + b.h), 'and its bounds hold every concept');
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
  console.log(`\ngraph-graphical-view-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
