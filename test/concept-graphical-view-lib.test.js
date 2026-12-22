'use strict';
/**
 * concept-graphical-view #1: the pure module behind a concept's tab "Graphical View".
 *
 * Story: engineering-team/stories/concept-graphical-view/1-graphical-view-tab.md
 * ADR:   engineering-team/decisions/concept-graphical-view/0001-a-concept-drawn-whole.md
 * Plan:  engineering-team/stories/concept-graphical-view/1-graphical-view-tab.test-plan.md
 *
 * Stack-free. Drives src/lib/explorerConceptGraph.js and the new address with answers shaped as the reads give them.
 */

const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const lib = () => require(path.join(ROOT, 'src/lib/explorerConceptGraph.js'));
const ref = (n, name) => ({ tapestryKey: key(n), name });

// The concept nostr relay, small: a superset, two sets under a middle set, an element in both, a property tree.
function relays() {
  return {
    conceptKey: key(1),
    conceptName: 'nostr relay',
    coreNodes: [
      { role: 'conceptHeader', tapestryKey: key(1), name: 'nostr relay' },
      { role: 'superset', tapestryKey: key(2), name: 'superset for nostr relays' },
      { role: 'jsonSchema', tapestryKey: key(3), name: 'JSON schema for nostr relays' },
      { role: 'primaryProperty', tapestryKey: key(4), name: 'primary property for nostr relay' },
      { role: 'conceptGraph', tapestryKey: key(9), name: 'concept graph for nostr relays' },
    ],
    sets: [
      { ...ref(2, 'superset for nostr relays'), superset: true, inside: [ref(90, 'superset for words')], elements: 1 },
      { ...ref(10, 'by purpose'), superset: false, inside: [ref(2, 'superset for nostr relays')], elements: 0 },
      { ...ref(11, 'outbox relays'), superset: false, inside: [ref(10, 'by purpose')], elements: 2 },
      { ...ref(12, 'profile relays'), superset: false, inside: [ref(10, 'by purpose')], elements: 1 },
    ],
    links: [],
    elements: [
      { ...ref(20, 'nos.lol'), sets: [ref(2, 'superset'), ref(11, 'outbox relays')] },
      { ...ref(21, 'relay.damus.io'), sets: [ref(11, 'outbox relays'), ref(12, 'profile relays')] },
      { ...ref(22, 'lone relay'), sets: [ref(2, 'superset')] },
    ],
    properties: [
      { ...ref(4, 'primary property for nostr relay'), primary: true, parents: [ref(3, 'JSON schema for nostr relays')], valuesFrom: [] },
      { ...ref(5, 'websocketUrl'), primary: false, parents: [ref(4, 'primary property for nostr relay')], valuesFrom: [] },
      { ...ref(6, 'software'), primary: false, parents: [ref(4, 'primary property for nostr relay')], valuesFrom: [{ start: ref(80, 'superset for relay software'), concept: ref(81, 'relay software') }] },
    ],
    supplies: [{ type: 'ENUMERATES', direction: 'out', from: key(2), to: key(70), node: { ...ref(70, 'homeRelay'), kind: 'property' } }],
  };
}
const edgeOf = (g, type, from, to) => g.edges.find((e) => e.type === type && e.from === key(from) && e.to === key(to));
const boxes = (L, layout) => layout.nodes.map((n) => ({ key: n.key, ...L.nodeBox(n, layout.places.get(n.key)) }));
function overlaps(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push([a.key.slice(-3), b.key.slice(-3)]);
    }
  }
  return out;
}

test('CGV-L1 (AC-1): the address: TABS ends with graphical after pictures; conceptPath, tabOf and pageOf take it, and TABLE_STEPS does not', () => {
  const A = require(path.join(ROOT, 'src/lib/explorerAddress.js'));
  assert(show(A.TABS.slice(-2)) === show(['pictures', 'graphical']) && A.TABS.length === 8, `TABS=${show(A.TABS)}`);
  assert(A.conceptPath(key(1), 'graphical') === `/explorer/concept/${key(1)}/graphical`, A.conceptPath(key(1), 'graphical'));
  assert(A.tabOf('graphical') === 'graphical', 'tabOf reads it back');
  const pg = A.pageOf(`/explorer/concept/${key(1)}/graphical`, '?route=concepts');
  assert(pg.kind === 'concept' && pg.tab === 'graphical' && pg.route.length === 1, show(pg));
  assert(!A.TABLE_STEPS.includes('graphical'), 'the view is no table, so no step of a route');
});

test('CGV-L2 (AC-2): the header is largest at (0, 0), the superset straight below, the JSON Schema node straight left, whatever the concept holds', () => {
  const L = lib();
  const small = { ...relays(), sets: relays().sets.slice(0, 1), elements: [], properties: [] };
  const big = relays();
  big.properties.push(...Array.from({ length: 30 }, (_, i) => ({ ...ref(300 + i, `field ${i}`), primary: false, parents: [ref(4, 'p')], valuesFrom: [] })));
  big.elements.push(...Array.from({ length: 200 }, (_, i) => ({ ...ref(500 + i, `relay ${i}`), sets: [ref(12, 'profile relays')] })));
  for (const reads of [small, relays(), big]) {
    const layout = L.layoutConceptGraph(L.buildConceptGraph(reads));
    const at = (n) => layout.places.get(key(n));
    assert(show(at(1)) === show({ x: 0, y: 0 }), `header at ${show(at(1))}`);
    assert(at(2).x === 0 && at(2).y === 150, `superset at ${show(at(2))}`);
    assert(at(3).y === 0 && at(3).x === -260, `JSON Schema at ${show(at(3))}`);
    const size = (n) => L.sizeOf(layout.nodes.find((x) => x.key === key(n)).kind);
    for (const n of layout.nodes) if (n.key !== key(1) && n.kind !== 'more') { const s = L.sizeOf(n.kind); assert(s.w * s.h < size(1).w * size(1).h, `${n.kind} is smaller than the header`); }
  }
});

test('CGV-L3 (AC-3): sets and elements stand below the superset, the property tree left of the JSON Schema node, and no two nodes or names overlap', () => {
  const L = lib();
  const big = relays();
  big.properties.push(...Array.from({ length: 30 }, (_, i) => ({ ...ref(300 + i, `field ${i}`), primary: false, parents: [ref(4, 'p')], valuesFrom: [] })));
  big.elements.push(...Array.from({ length: 90 }, (_, i) => ({ ...ref(500 + i, `relay ${i}`), sets: [ref(i % 2 ? 12 : 2, 's')] })));
  big.sets.push(...Array.from({ length: 40 }, (_, i) => ({ ...ref(700 + i, `set ${i}`), superset: false, inside: [ref(2, 's')], elements: 0 })));
  for (const reads of [relays(), big]) {
    const g = L.buildConceptGraph(reads);
    const layout = L.layoutConceptGraph(g);
    const at = (k) => layout.places.get(k);
    for (const n of layout.nodes) {
      if (n.side === 'down' && n.key !== key(2)) assert(at(n.key).y > 150, `${n.name} is below the superset; ${show(at(n.key))}`);
      if (n.side === 'left' && n.key !== key(3)) assert(at(n.key).x < -260, `${n.name} is left of the JSON Schema; ${show(at(n.key))}`);
    }
    const hit = overlaps(boxes(L, layout));
    assert(hit.length === 0, `overlapping: ${show(hit.slice(0, 6))}`);
  }
});

test('CGV-L4 (AC-3): every line is a relationship the graph holds, by its stored type and in its stored direction', () => {
  const g = lib().buildConceptGraph(relays());
  const want = [
    ['IS_THE_CONCEPT_FOR', 1, 2], ['IS_THE_JSON_SCHEMA_FOR', 3, 1], ['IS_THE_PRIMARY_PROPERTY_FOR', 4, 1],
    ['IS_A_PROPERTY_OF', 4, 3], ['IS_A_PROPERTY_OF', 5, 4], ['IS_A_PROPERTY_OF', 6, 4], ['ENUMERATES', 80, 6],
    ['IS_A_SUPERSET_OF', 2, 10], ['IS_A_SUPERSET_OF', 10, 11], ['IS_A_SUPERSET_OF', 10, 12], ['IS_A_SUPERSET_OF', 90, 2],
    ['HAS_ELEMENT', 2, 20], ['HAS_ELEMENT', 11, 20], ['HAS_ELEMENT', 11, 21], ['HAS_ELEMENT', 12, 21], ['HAS_ELEMENT', 2, 22],
    ['ENUMERATES', 2, 70],
  ];
  for (const w of want) assert(edgeOf(g, ...w), `missing ${show(w)}`);
  assert(g.edges.length === want.length, `${g.edges.length} lines, want ${want.length}: ${show(g.edges.map((e) => [e.type, e.from.slice(-3), e.to.slice(-3)]))}`);
});

test('CGV-L5 (AC-4): a node is drawn once; an element in several sets stands under the first set, not under the superset, and the other lines are marked as crossing', () => {
  const L = lib();
  const g = L.buildConceptGraph(relays());
  assert(new Set(g.nodes.map((n) => n.key)).size === g.nodes.length, 'each key once');
  assert(!edgeOf(g, 'HAS_ELEMENT', 11, 20).crossing && edgeOf(g, 'HAS_ELEMENT', 2, 20).crossing, 'nos.lol stands under outbox relays');
  assert(!edgeOf(g, 'HAS_ELEMENT', 11, 21).crossing && edgeOf(g, 'HAS_ELEMENT', 12, 21).crossing, 'relay.damus.io stands under the first set');
  assert(!edgeOf(g, 'HAS_ELEMENT', 2, 22).crossing, 'an element of no set stands under the superset');
});

test('CGV-L6 (AC-4): a header or a property that is an element too keeps its place in the frame, and a loop of sets ends', () => {
  const L = lib();
  const r = relays();
  r.elements.push({ ...ref(1, 'nostr relay'), sets: [ref(2, 's')] }, { ...ref(5, 'websocketUrl'), sets: [ref(12, 's')] });
  r.sets[1].inside.push(ref(12, 'profile relays'));
  const g = L.buildConceptGraph(r);
  assert(g.nodes.filter((n) => n.key === key(1)).length === 1 && g.nodes.find((n) => n.key === key(1)).kind === 'header', 'the header stays the header');
  assert(g.nodes.find((n) => n.key === key(5)).kind === 'property', 'the property stays in the tree');
  assert(edgeOf(g, 'HAS_ELEMENT', 2, 1).crossing && edgeOf(g, 'HAS_ELEMENT', 12, 5).crossing, 'their element lines cross to them');
  assert(edgeOf(g, 'IS_A_SUPERSET_OF', 12, 10).crossing, 'the line that closes the loop is drawn, and the walk ends');
  L.layoutConceptGraph(g);
});

test('CGV-L7 (AC-2): with no JSON Schema node the place is kept, empty, with no line; its properties still stand left', () => {
  const L = lib();
  const r = relays();
  r.coreNodes = r.coreNodes.filter((n) => n.role !== 'jsonSchema');
  r.properties[0].parents = [];
  const g = L.buildConceptGraph(r);
  const layout = L.layoutConceptGraph(g);
  const empty = g.nodes.find((n) => n.kind === 'empty');
  assert(empty && show(layout.places.get(empty.key)) === show({ x: -260, y: 0 }), 'the empty place stands where the node would');
  assert(!g.edges.some((e) => e.from === empty.key || e.to === empty.key), 'no line touches it');
  assert(layout.places.get(key(4)).x < -260 && layout.places.get(key(5)).x < layout.places.get(key(4)).x, 'the property tree stands left');
});

test('CGV-L8 (AC-9): a set draws up to 48 elements and the view up to 400; each cut group says how many more, and the totals add up', () => {
  const L = lib();
  const r = relays();
  r.elements = Array.from({ length: 100 }, (_, i) => ({ ...ref(1000 + i, `r${i}`), sets: [ref(11, 's')] }));
  const g = L.buildConceptGraph(r);
  const more = g.nodes.find((n) => n.kind === 'more');
  assert(g.nodes.filter((n) => n.kind === 'element').length === 48 && more && more.holder === key(11) && more.elements === 52, show(more));
  assert(g.totals.elements === 100 && g.totals.drawnElements === 48, show(g.totals));

  const many = relays();
  many.sets.push(...Array.from({ length: 20 }, (_, i) => ({ ...ref(700 + i, `set ${i}`), superset: false, inside: [ref(2, 's')], elements: 40 })));
  many.elements = Array.from({ length: 800 }, (_, i) => ({ ...ref(2000 + i, `r${i}`), sets: [ref(700 + (i % 20), 's')] }));
  const h = L.buildConceptGraph(many);
  assert(h.nodes.filter((n) => n.kind === 'element').length === 400, 'the view stops at 400');
  const left = h.nodes.filter((n) => n.kind === 'more').reduce((n, x) => n + x.elements, 0);
  assert(left === 400 && h.totals.drawnElements === 400, `the groups name the 400 left out; got ${left}`);
  assert(overlaps(boxes(L, L.layoutConceptGraph(h))).length === 0, 'nothing overlaps');
});

test('CGV-L9 (AC-9): past 150 sets the view stops, and the holder says how many more sets it holds', () => {
  const L = lib();
  const r = relays();
  r.elements = [];
  r.sets = [r.sets[0], ...Array.from({ length: 200 }, (_, i) => ({ ...ref(3000 + i, `set ${i}`), superset: false, inside: [ref(2, 's')], elements: 0 }))];
  const g = L.buildConceptGraph(r);
  assert(g.nodes.filter((n) => n.kind === 'set').length === 150, `${g.nodes.filter((n) => n.kind === 'set').length} sets`);
  assert(g.nodes.find((n) => n.kind === 'more').sets === 50, 'fifty more sets');
});

test('CGV-L10 (AC-3): another concept\'s superset inside this one is a superset, and an element that is a concept header is drawn as one', () => {
  const L = lib();
  const r = relays();
  r.links = [{ tapestryKey: key(12), kind: 'superset', supersetOf: [ref(60, 'profile relay')] }];
  r.elements.push({ ...ref(61, 'some concept'), address: `39998:${'a'.repeat(64)}:some-concept`, sets: [ref(2, 's')] });
  const g = L.buildConceptGraph(r);
  assert(g.nodes.find((n) => n.key === key(12)).kind === 'superset', 'drawn as a superset');
  assert(g.nodes.find((n) => n.key === key(61)).kind === 'concept', 'drawn as a concept header');
});

test('CGV-L11 (AC-6): a line runs between its two nodes wherever they stand, and at rest runs only across and down unless it crosses', () => {
  const L = lib();
  const g = L.buildConceptGraph(relays());
  const layout = L.layoutConceptGraph(g);
  const near = (p, n, places) => { const b = L.shapeBox(n, places.get(n.key)); return p[0] >= b.x - 3 && p[0] <= b.x + b.w + 3 && p[1] >= b.y - 3 && p[1] <= b.y + b.h + 3; };
  const byKey = new Map(layout.nodes.map((n) => [n.key, n]));
  const check = (places) => g.edges.forEach((e) => {
    const pts = L.linePoints(e, layout, places);
    assert(pts.length >= 2 && near(pts[0], byKey.get(e.from), places) && near(pts[pts.length - 1], byKey.get(e.to), places), `${e.type} ${e.from.slice(-3)} to ${e.to.slice(-3)}: ${show(pts)}`);
  });
  check(layout.places);
  for (const e of g.edges.filter((x) => !x.crossing)) {
    const pts = L.linePoints(e, layout, layout.places);
    for (let i = 1; i < pts.length; i++) assert(pts[i][0] === pts[i - 1][0] || pts[i][1] === pts[i - 1][1], `${e.type} runs across and down: ${show(pts)}`);
  }
  for (const n of [1, 2, 3, 4, 6, 10, 21]) check(new Map(layout.places).set(key(n), { x: 333, y: -222 }));
});

test('CGV-L12 (AC-3): no resting line runs through a node it does not join', () => {
  const L = lib();
  const r = relays();
  r.elements.push(...Array.from({ length: 30 }, (_, i) => ({ ...ref(500 + i, `relay ${i}`), sets: [ref(i % 3 ? 11 : 2, 's')] })));
  r.properties.push(...Array.from({ length: 9 }, (_, i) => ({ ...ref(300 + i, `field ${i}`), primary: false, parents: [ref(i % 2 ? 5 : 4, 'p')], valuesFrom: [] })));
  const g = L.buildConceptGraph(r);
  const layout = L.layoutConceptGraph(g);
  const wrong = [];
  for (const e of g.edges.filter((x) => !x.crossing)) {
    const pts = L.linePoints(e, layout, layout.places);
    for (const n of layout.nodes) {
      if (n.key === e.from || n.key === e.to) continue;
      const b = L.shapeBox(n, layout.places.get(n.key));
      for (let i = 1; i < pts.length; i++) {
        const [x1, x2] = [pts[i - 1][0], pts[i][0]].sort((a, c) => a - c);
        const [y1, y2] = [pts[i - 1][1], pts[i][1]].sort((a, c) => a - c);
        if (x1 < b.x + b.w && x2 > b.x && y1 < b.y + b.h && y2 > b.y) wrong.push([e.type, e.from.slice(-3), e.to.slice(-3), n.name]);
      }
    }
  }
  assert(wrong.length === 0, show(wrong.slice(0, 5)));
});

test('CGV-L13 (AC-8): a view that fits opens whole and never enlarged; a larger one opens readable with the header, superset and JSON Schema in the box, on a phone too', () => {
  const L = lib();
  const small = { ...relays(), sets: relays().sets.slice(0, 1), elements: [], properties: [], supplies: [] };
  const a = L.layoutConceptGraph(L.buildConceptGraph(small));
  const v = L.openingView(a, { w: 1200, h: 640 });
  assert(v.whole && v.zoom <= 1, show(v));
  const r = relays();
  r.elements.push(...Array.from({ length: 300 }, (_, i) => ({ ...ref(500 + i, `relay ${i}`), sets: [ref(i % 2 ? 11 : 12, 's')] })));
  const b = L.layoutConceptGraph(L.buildConceptGraph(r));
  for (const box of [{ w: 1200, h: 640 }, { w: 340, h: 480 }]) {
    const o = L.openingView(b, box);
    assert(!o.whole && o.zoom >= 0.65 && o.zoom <= 1, `readable; ${show(o)}`);
    for (const n of [1, 2, 3]) {
      const p = b.places.get(key(n));
      const x = (p.x - o.x) * o.zoom;
      const y = (p.y - o.y) * o.zoom;
      assert(x > 10 && x < box.w - 10 && y > 10 && y < box.h - 10, `node ${n} is in a ${box.w} px box: ${show([x, y])}`);
    }
    const f = L.fitView(b, box);
    assert(f.zoom < o.zoom && (b.bounds.x + b.bounds.w - f.x) * f.zoom <= box.w + 1 && (b.bounds.y + b.bounds.h - f.y) * f.zoom <= box.h + 1, `Fit all holds everything; ${show(f)}`);
  }
});

test('CGV-L14 (AC-5): the key names each kind drawn, once, in the frame\'s order, and each kind has a shape of its own or a size of its own', () => {
  const L = lib();
  const kinds = L.kindsDrawn(L.buildConceptGraph(relays()));
  assert(show(kinds) === show(['header', 'superset', 'schema', 'primary', 'property', 'set', 'element']), show(kinds));
  assert(L.shapeOf('property') === 'rectangle' && L.shapeOf('primary') === 'rectangle', 'properties are rectangles');
  assert(L.shapeOf('superset') === 'round' && L.shapeOf('set') === 'round', 'sets are round');
  assert(L.sizeOf('superset').w > L.sizeOf('set').w, 'a superset is larger than a set');
});

test('CGV-L15 (AC-10): before the elements are read the rest is drawn, and the frame stands where it will', () => {
  const L = lib();
  const g = L.buildConceptGraph({ ...relays(), elements: null, supplies: null });
  assert(!g.nodes.some((n) => n.kind === 'element') && g.nodes.some((n) => n.kind === 'set') && g.nodes.some((n) => n.kind === 'property'), 'sets and properties are drawn');
  assert(L.layoutConceptGraph(g).places.get(key(2)).y === 150, 'the frame stands');
});

test('CGV-L16 (AC-9): a view that stops at 400 shares them out: no set is left empty while another draws 48', () => {
  const L = lib();
  const r = relays();
  r.sets = [r.sets[0], ...Array.from({ length: 30 }, (_, i) => ({ ...ref(300 + i, `set ${i}`), superset: false, inside: [ref(2, 's')], elements: 80 }))];
  r.elements = Array.from({ length: 2400 }, (_, i) => ({ ...ref(5000 + i, `thing ${i}`), sets: [ref(300 + (i % 30), 's')] }));
  const g = L.buildConceptGraph(r);
  const drawn = r.sets.slice(1).map((s) => g.edges.filter((e) => e.type === 'HAS_ELEMENT' && e.from === s.tapestryKey).length);
  assert(Math.min(...drawn) >= 13 && Math.max(...drawn) <= 14, `each of 30 sets draws 13 or 14; got ${show(drawn)}`);
  assert(g.totals.drawnElements <= 400 && g.totals.drawnElements >= 390, show(g.totals));
});

test('CGV-L17 (AC-8): in a window narrower than the page, the view is worked out for the part of the box on screen', () => {
  const L = lib();
  assert(L.seenWidth({ width: 710, left: 25, window: 390 }) === 340, `25 px kept at the right too; got ${L.seenWidth({ width: 710, left: 25, window: 390 })}`);
  assert(L.seenWidth({ width: 1230, left: 105, window: 1440 }) === 1230, 'a box that fits is seen whole');
  assert(L.seenWidth({ width: 710, left: 380, window: 390 }) === 710, 'a box out of sight is taken whole');
});

test('CGV-L18 (AC-8): the drawing has room to scroll to where "Fit all" and the opening view stand, also when the box is cut short by the window', () => {
  const L = lib();
  const a = L.layoutConceptGraph(L.buildConceptGraph(relays()));
  for (const box of [{ w: 1200, h: 640, full: 1200 }, { w: 340, h: 640, full: 710 }]) {
    for (const v of [L.fitView(a, box), L.openingView(a, box)]) {
      const g = L.groundOf(a, box, v.zoom);
      const x = (v.x - g.x) * v.zoom;
      const y = (v.y - g.y) * v.zoom;
      assert(x >= -0.5 && x <= g.w * v.zoom - box.full + 0.5, `across in ${show(box)}: ${x} of ${g.w * v.zoom - box.full}`);
      assert(y >= -0.5 && y <= g.h * v.zoom - box.h + 0.5, `down in ${show(box)}: ${y} of ${g.h * v.zoom - box.h}`);
      assert(g.x <= a.bounds.x && g.x + g.w >= a.bounds.x + a.bounds.w, 'it holds the drawing');
    }
  }
});

/** The shapes a resting line runs through that it does not join. */
function through(L, g, layout) {
  const out = [];
  for (const e of g.edges.filter((x) => !x.crossing && layout.routes.has(x.id))) {
    const pts = L.linePoints(e, layout, layout.places);
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]];
      for (const n of layout.nodes) {
        if (n.key === e.from || n.key === e.to) continue;
        const s = L.shapeBox(n, layout.places.get(n.key));
        if (Math.max(a[0], b[0]) > s.x && Math.min(a[0], b[0]) < s.x + s.w && Math.max(a[1], b[1]) > s.y && Math.min(a[1], b[1]) < s.y + s.h) out.push([e.type, n.name]);
      }
    }
  }
  return out;
}

test('CGV-L19 (AC-2, AC-3): with two JSON Schema nodes every property is placed, left of its own schema, and nothing overlaps, wherever the primary property hangs', () => {
  const L = lib();
  const field = (n, parent, o = {}) => ({ ...ref(n, `field ${n}`), primary: false, parents: [ref(parent, 'p')], valuesFrom: [], ...o });
  const many = (from, parent) => Array.from({ length: 12 }, (_, i) => field(from + i, parent));
  const cases = {
    'the primary property under the second': [field(4, 30, { primary: true }), ...many(300, 4)],
    'one under each': [field(4, 3, { primary: true }), field(31, 30, { primary: true }), ...many(300, 4), ...many(400, 31)],
    'none under the second': [field(4, 3, { primary: true }), ...many(300, 4)],
    'several under each': [field(4, 3, { primary: true }), field(33, 3), field(34, 3), field(31, 30, { primary: true }), field(35, 30), ...many(300, 4), ...many(400, 31)],
  };
  for (const [name, properties] of Object.entries(cases)) {
    const r = { ...relays(), properties };
    r.coreNodes = [...r.coreNodes, { role: 'jsonSchema', ...ref(30, 'a second JSON schema') }];
    const g = L.buildConceptGraph(r);
    const layout = L.layoutConceptGraph(g);
    for (const p of properties) assert(layout.places.has(p.tapestryKey) && layout.places.get(p.tapestryKey).x < -260, `${name}: ${p.name} is placed left; ${show(layout.places.get(p.tapestryKey))}`);
    assert(show(layout.places.get(key(3))) === show({ x: -260, y: 0 }), `${name}: the first schema keeps its place`);
    const hit = overlaps(boxes(L, layout));
    assert(hit.length === 0, `${name}: overlapping ${show(hit.slice(0, 6))}`);
    const run = through(L, g, layout);
    assert(run.length === 0, `${name}: a line runs through ${show(run.slice(0, 4))}`);
    for (const e of g.edges.filter((x) => x.tree === 'frame')) assert(layout.routes.has(e.id), `${name}: ${e.type} runs across and down`);
  }
});

test('CGV-L23 (AC-3): many properties right under the JSON Schema node, or with no parent, stand clear of the sets too', () => {
  const L = lib();
  for (const parents of [[ref(3, 'JSON schema')], []]) {
    const r = relays();
    r.properties = Array.from({ length: 25 }, (_, i) => ({ ...ref(i ? 300 + i : 4, `field ${i}`), primary: i === 0, parents: i ? parents : [ref(3, 's')], valuesFrom: [] }));
    r.sets.push(...Array.from({ length: 12 }, (_, i) => ({ ...ref(700 + i, `set ${i}`), superset: false, inside: [ref(2, 's')], elements: 0 })));
    const g = L.buildConceptGraph(r);
    const layout = L.layoutConceptGraph(g);
    const hit = overlaps(boxes(L, layout));
    assert(hit.length === 0, `overlapping ${show(hit.slice(0, 6))}`);
    const run = through(L, g, layout);
    assert(run.length === 0, `a line runs through ${show(run.slice(0, 4))}`);
  }
});

test('CGV-L20 (AC-3, AC-9): a set of the concept that also supplies values for its own field stays in the set tree, with everything it holds', () => {
  const L = lib();
  for (const own of [true, false]) {
    const r = relays();
    r.properties[2] = { ...r.properties[2], valuesFrom: [own ? { start: ref(10, 'by purpose') } : { start: ref(10, 'by purpose'), concept: ref(62, 'purpose') }] };
    if (!own) r.links = [{ tapestryKey: key(10), kind: 'superset', supersetOf: [ref(62, 'purpose')] }];
    const g = L.buildConceptGraph(r);
    const layout = L.layoutConceptGraph(g);
    for (const n of [11, 12, 20, 21, 22]) assert(layout.places.has(key(n)), `${n} is drawn`);
    const set = g.nodes.find((n) => n.key === key(10));
    assert(set.side === 'down' && set.row && layout.places.get(key(10)).y > 150, `the set stands below the superset; ${show(set)}`);
    assert(edgeOf(g, 'ENUMERATES', 10, 6).crossing === true, 'its line to the field crosses');
    assert(g.totals.drawnElements === 3 && g.totals.drawnSets === 3, show(g.totals));
  }
});

test('CGV-L21 (AC-3): with two supersets nothing overlaps the other concepts on the right, and no line runs through a node', () => {
  const L = lib();
  for (const n of [0, 3, 20, 40]) {
    for (const supplied of [0, 1, 6]) {
      for (const held of [true, false]) {
        const r = relays();
        r.coreNodes = [...r.coreNodes, { role: 'superset', ...ref(40, 'a second superset') }];
        r.sets = [held ? r.sets[0] : { ...r.sets[0], inside: [] }, { ...ref(40, 'a second superset'), superset: true, inside: [], elements: 1 }];
        r.elements = [...Array.from({ length: n }, (_, i) => ({ ...ref(500 + i, `relay ${i}`), sets: [ref(2, 's')] })), { ...ref(41, 'other'), sets: [ref(40, 's')] }];
        r.supplies = Array.from({ length: supplied }, (_, i) => ({ type: 'ENUMERATES', direction: 'out', node: { ...ref(600 + i, `field ${i}`), kind: i === 1 ? 'json-schema' : 'property' } }));
        const g = L.buildConceptGraph(r);
        const layout = L.layoutConceptGraph(g);
        const said = `${n} elements, ${supplied} fields, held ${held}`;
        const hit = overlaps(boxes(L, layout));
        assert(hit.length === 0, `${said}: overlapping ${show(hit.slice(0, 6))}`);
        const run = through(L, g, layout);
        assert(run.length === 0, `${said}: a line runs through ${show(run.slice(0, 4))}`);
      }
    }
  }
});

test('CGV-L22 (AC-9): the fields it supplies past the page read still count in "more"', () => {
  const L = lib();
  const r = relays();
  r.supplies = Array.from({ length: 200 }, (_, i) => ({ type: 'ENUMERATES', direction: 'out', node: { ...ref(600 + i, `field ${i}`), kind: 'property' } }));
  r.suppliesTotal = 250;
  const more = L.buildConceptGraph(r).nodes.find((n) => n.key === 'more beside');
  assert(more && more.links === 242, show(more));
});

test('CGV-L24 (AC-3): a primary property that hangs under another property draws no resting line through one of the first level', () => {
  const L = lib();
  const r = relays();
  r.properties = [
    { ...ref(300, 'a'), primary: true, parents: [ref(3, 's')], valuesFrom: [] },
    { ...ref(301, 'b'), primary: false, parents: [ref(3, 's')], valuesFrom: [] },
    { ...ref(302, 'c'), primary: true, parents: [ref(3, 's')], valuesFrom: [] },
    { ...ref(4, 'primary'), primary: true, parents: [ref(301, 'b')], valuesFrom: [] },
  ];
  const g = L.buildConceptGraph(r);
  const layout = L.layoutConceptGraph(g);
  assert(layout.places.get(key(4)).y === 0, 'it is level with the header');
  assert(through(L, g, layout).length === 0 && !layout.routes.has(`IS_THE_PRIMARY_PROPERTY_FOR ${key(4)} ${key(1)}`), show(through(L, g, layout)));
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
  console.log(`\nconcept-graphical-view-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
