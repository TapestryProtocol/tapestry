/**
 * A word's Atoms, drawn beside the property tree of one of its concepts: the tab "Graphical View" of a word's page (story
 * node-reduction-verdict #3; ADR node-reduction-verdict/0003 Decision 4). What the picture holds, where each part stands,
 * and the lines that say what it shows.
 *
 * The frame is the concept's own Graphical View, from explorerConceptGraph.js, with the word as its one element and only
 * the sets on the way to it. The Atoms are a second tree under the property tree, row for row: each stands as far below its
 * property as the word stands below the primary property. The values stand in one column at their left. Between the last
 * Atoms and the values each line from an Atom to its property has a strip of its own to go up in.
 *
 *   buildWordAtoms({ word, concept, answer, coreNodes, properties })  → a graph as buildConceptGraph gives one.
 *       `word` and `concept` are { key, name }, `answer` is graph describe-atoms', and the last two are list-core-nodes' and
 *       list-properties' rows for the concept. It adds
 *         kind atom   { path, value, proposed, differs }, named by its field, keyed by its tapestryKey when it is made
 *         kind value  { value, proposed }, one for each text, whichever Atoms have it
 *         kind place  { path, why }: a property, or a field with no property node, that has no Atom
 *       and `word: true` on the word's own node. An edge of a proposed Atom has `proposed`.
 *   layoutWordAtoms(graph)  → as layoutConceptGraph, and `focus`, what the view opens on: { x1, x2, far, y }
 *   nodeKeyOf(node)  → the tapestryKey the graph has for a node of this picture, when that is one with a page: null for a
 *       proposed one, an empty place, and a value whose key is its text
 *   atomLines(answer, conceptKey, WORDS)  → the lines over the picture, each { text, values, reduction }: a string of the
 *       words file, its slots, and whether "Node reduction" says more
 *
 * Pure CJS, no DOM. Imported by the browser through the `@tapestry/explorerWordAtoms` alias in ui/vite.config.js.
 */

'use strict';

const { buildConceptGraph, layoutConceptGraph, nodeBox, sizeOf } = require('./explorerConceptGraph');

const INTO = 'IS_ATOMIZED_INTO';
const OF = 'IS_AN_ATOM_OF';
const VALUE = 'HAS_TAPESTRY_VALUE';

const conceptOf = (answer, key) => answer.concepts.find((c) => c.tapestryKey === key) || { tapestryKey: key, name: null, tree: 'none', atoms: 0, sets: [], places: [] };
const namesOf = (path) => path.split('.');

// ── what it holds ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The concept's own picture, with the word as its one element. */
function frameOf({ word, concept, its, coreNodes, properties }) {
  const mine = coreNodes.filter((n) => n.role === 'superset').map((n) => n.tapestryKey);
  const drawn = new Set([concept.key, ...coreNodes.map((n) => n.tapestryKey), ...properties.map((p) => p.tapestryKey), ...its.sets.map((s) => s.tapestryKey)]);
  // A header can be a word of itself, and a set or a property one of its own concept: the word has its own place all the same.
  const key = drawn.has(word.key) ? `word ${word.key}` : word.key;
  const graph = buildConceptGraph({
    conceptKey: concept.key,
    conceptName: concept.name,
    coreNodes,
    sets: its.sets.map((s) => ({ tapestryKey: s.tapestryKey, name: s.name, superset: mine.includes(s.tapestryKey), inside: s.inside.map((k) => ({ tapestryKey: k })) })),
    links: its.sets.filter((s) => s.superset && !mine.includes(s.tapestryKey)).map((s) => ({ tapestryKey: s.tapestryKey, kind: 'superset', supersetOf: [s] })),
    elements: [{ tapestryKey: key, name: word.name, sets: its.sets.filter((s) => s.holds) }],
    // The sets that supply a property's values are the concept's story, not the word's.
    properties: properties.map((p) => ({ ...p, valuesFrom: [] })),
    supplies: null,
  });
  // With no keyed set to hold it the word is drawn all the same, with no line down to it.
  if (!graph.nodes.some((n) => n.key === key)) graph.nodes.push({ key, kind: 'element', name: word.name, side: 'down', row: null });
  Object.assign(graph.nodes.find((n) => n.key === key), { word: true, target: word.key });
  return { graph, wordKey: key };
}

function buildWordAtoms({ word, concept, answer, coreNodes, properties }) {
  const its = conceptOf(answer, concept.key);
  const { graph, wordKey } = frameOf({ word, concept, its, coreNodes, properties });
  const names = new Map(properties.map((p) => [p.tapestryKey, p.name]));
  // Which node a tapestryKey is drawn as. The empty places and the groups have keys of this view's own, so they are not in it.
  const drawnAs = new Map(graph.nodes.filter((n) => !['empty', 'more'].includes(n.kind)).map((n) => [n.word ? n.target : n.key, n.key]));
  drawnAs.set(concept.key, concept.key);
  const add = (node) => { graph.nodes.push({ side: 'atoms', row: null, ...node }); return node.key; };
  const join = (type, from, to, proposed, crossing = false) => graph.edges.push({ id: `${type} ${from} ${to}`, type, from, to, tree: 'atoms', crossing, proposed });

  const rows = its.places.map((p, i) => ({ ...p, key: p.atom || (p.proposed ? `atom ${i}` : `place ${i}`) }));
  const atomAt = new Map();
  for (const p of rows) {
    const name = p.path === null ? names.get(p.property) || null : namesOf(p.path).pop();
    const shared = { key: p.key, name, path: p.path, property: p.property };
    if (!p.atom && !p.proposed) { add({ ...shared, kind: 'place', why: p.why }); continue; }
    add({ ...shared, kind: 'atom', value: p.value, proposed: p.proposed, differs: p.differs });
    atomAt.set(p.path, p.key);
    if (p.atom) drawnAs.set(p.atom, p.atom);
  }
  const valueAt = new Map();
  for (const p of rows.filter((r) => r.atom || r.proposed)) {
    // An object's Atom can belong to another concept with the same key. The graph holds no line from the word then.
    const up = p.up === null ? wordKey : atomAt.get(p.up);
    if (up !== undefined) join(INTO, up, p.key, p.proposed);
    if (drawnAs.has(p.property)) join(OF, p.key, p.property, p.proposed);
    if (p.value === null) continue;
    const there = drawnAs.get(p.value);
    if (there !== undefined) { join(VALUE, p.key, there, p.proposed, true); continue; }
    if (!valueAt.has(p.value)) valueAt.set(p.value, add({ key: `value ${p.value}`, kind: 'value', name: p.value, value: p.value, proposed: p.proposed }));
    join(VALUE, p.key, valueAt.get(p.value), p.proposed);
  }
  return graph;
}

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function nodeKeyOf(n) {
  if (n.word) return n.target;
  if (n.kind === 'place' || n.proposed) return null;
  if (n.kind === 'value') return UUID_RE.test(n.value) ? n.value : null;
  return n.key;
}

// ── where each stands ───────────────────────────────────────────────────────────────────────────────────────────────────

const STEP = 180;            // from one level of a tree to the next, as the property tree has it
const ROW = 54;              // from one row to the next
const CLEAR = 24;            // between what stands above and what the Atoms' tree takes
const PRIMARY_X = -440;      // where the primary property stands, for a concept that has none
const WORD_Y = 246;          // the lowest the word stands when there is no set to stand under
const STRIP = 6;             // between two lines that go up side by side
const LANE = 12;             // over an object's Atom or property, between it and the name above

const top = (b) => b.y;
const bottom = (b) => b.y + b.h;

function layoutWordAtoms(graph) {
  const base = layoutConceptGraph(graph);
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  const places = new Map(base.places);
  const routes = new Map(base.routes);
  const kinds = new Map(graph.nodes.map((n) => [n.key, n.kind]));
  const half = (key) => { const { w, h } = sizeOf(kinds.get(key)); return { w: w / 2, h: h / 2 }; };
  const word = graph.nodes.find((n) => n.word);
  const fixed = graph.nodes.filter((n) => n !== word && base.places.has(n.key));
  const boxAt = (n) => nodeBox(n, places.get(n.key));
  const its = graph.nodes.filter((n) => n.kind === 'atom' || n.kind === 'place');

  const primary = graph.nodes.find((n) => n.kind === 'primary');
  const from = primary ? places.get(primary.key) : { x: PRIMARY_X, y: 0 };
  // The first row for a property stands under it. A second one, and a field with no property node, has a row at the end.
  const taken = new Set();
  const under = [];
  const last = [];
  for (const n of its) {
    if (places.has(n.property) && !taken.has(n.property)) { taken.add(n.property); under.push(n); } else last.push(n);
  }

  // How far below its property each stands: under the sets, and under whatever of the property tree is in its column.
  const down = fixed.filter((n) => n.side === 'down');
  const floor = Math.max(WORD_Y - CLEAR, ...down.map((n) => bottom(boxAt(n))));
  let drop = floor + CLEAR - from.y;
  // The word's own line goes left, and the first Atoms' line turns there: both stay under the frame.
  for (const n of fixed.filter((x) => x.side !== 'left' || x.kind !== 'property')) drop = Math.max(drop, bottom(boxAt(n)) + CLEAR - from.y);
  const rows = under.map((n) => { const p = places.get(n.property); return { n, p, box: nodeBox(n, p) }; });
  for (const { box, p } of rows) {
    for (const f of fixed) {
      const b = boxAt(f);
      // A set in the Atoms' columns has lines round it, so the Atoms stand under all of the sets.
      if (f.side === 'down' ? b.x < p.x + STEP : b.x < box.x + box.w && b.x + b.w > box.x) drop = Math.max(drop, (f.side === 'down' ? floor : bottom(b)) + CLEAR - top(box));
    }
  }
  // Where the property tree's lines turn, the Atoms' turn too, further down: past the end of the ones above.
  const spans = new Map();
  for (const [parent, children] of graph.left) {
    const p = places.get(parent);
    if (!p) continue;
    const ys = [p.y, ...children.filter((k) => places.has(k)).map((k) => places.get(k).y)];
    const s = spans.get(p.x) || [Infinity, -Infinity];
    spans.set(p.x, [Math.min(s[0], ...ys), Math.max(s[1], ...ys)]);
  }
  for (const [a, b] of spans.values()) drop = Math.max(drop, b - a + CLEAR);

  for (const { n, p } of rows) places.set(n.key, { x: p.x, y: p.y + drop });
  const home = base.places.get(word.key) || { x: 0, y: 0 };
  places.set(word.key, { x: 0, y: from.y + drop });
  const at = places.get(word.key);
  let low = Math.max(at.y, ...rows.map(({ n }) => places.get(n.key).y));
  for (const n of last) { low += ROW; places.set(n.key, { x: from.x - STEP * Math.max(1, (n.path ? namesOf(n.path).length : 2) - 1), y: low }); }

  // The word's line comes down where the concept's own picture has it, then runs across under the sets.
  const held = graph.edges.find((e) => e.type === 'HAS_ELEMENT' && e.to === word.key && !e.crossing);
  if (held && routes.has(held.id)) {
    const first = routes.get(held.id).slice(0, -1);
    const lane = floor + CLEAR / 2;
    routes.set(held.id, straight([...first, [home.x, lane], [at.x, lane], [at.x, at.y - half(word.key).h]]));
  }

  const lines = graph.edges.filter((e) => e.tree === 'atoms');
  const atoms = its.filter((n) => n.kind === 'atom').sort((a, b) => places.get(a.key).y - places.get(b.key).y || places.get(b.key).x - places.get(a.key).x);
  const parents = new Set(lines.filter((e) => e.type === INTO).map((e) => e.from));
  for (const e of lines.filter((x) => x.type === INTO)) {
    const [a, b] = [places.get(e.from), places.get(e.to)];
    const turn = b.x + STEP / 2;
    routes.set(e.id, straight([[a.x - half(e.from).w, a.y], [turn, a.y], [turn, b.y], [b.x + half(e.to).w, b.y]]));
  }

  // Up to the properties, each line in its own strip left of both trees: the top row's nearest them.
  const tree = [...its, ...graph.nodes.filter((n) => n.kind === 'property' || n.kind === 'primary')].filter((n) => places.has(n.key));
  let left = Math.min(from.x, ...tree.map((n) => boxAt(n).x)) - STRIP;
  for (const n of atoms) {
    const e = lines.find((x) => x.type === OF && x.from === n.key);
    if (!e) continue;
    const [a, p] = [places.get(n.key), places.get(e.to)];
    left -= STRIP;
    // An object has its own fields at its left, so its line leaves and arrives over it.
    const depth = (n.path ? namesOf(n.path).length : 0) % 3;
    const out = parents.has(n.key) ? [[a.x - 10, a.y - half(n.key).h], [a.x - 10, a.y - LANE + depth], [left, a.y - LANE + depth]] : [[a.x - half(n.key).w, a.y - 4], [left, a.y - 4]];
    const over = p.y - half(e.to).h - LANE / 2 + depth;
    const into = (graph.left.get(e.to) || []).length ? [[left, over], [p.x - 10, over], [p.x - 10, p.y - half(e.to).h]] : [[left, p.y], [p.x - half(e.to).w, p.y]];
    routes.set(e.id, straight([...out, ...into]));
  }

  // The values, level with the first Atom that has each. A further Atom's line goes up in a strip of its own.
  const values = graph.nodes.filter((n) => n.kind === 'value');
  const several = values.filter((v) => lines.filter((e) => e.type === VALUE && e.to === v.key).length > 1).map((v) => v.key);
  const column = left - STRIP * (several.length + 2) - (values.length ? (nodeBox(values[0], { x: 0, y: 0 }).w / 2) : 0);
  const order = new Map(atoms.map((n, i) => [n.key, i]));
  for (const v of values) {
    const mine = lines.filter((e) => e.type === VALUE && e.to === v.key).sort((a, b) => order.get(a.from) - order.get(b.from));
    const y = places.get(mine[0].from).y;
    places.set(v.key, { x: column, y });
    const strip = left - STRIP * (several.indexOf(v.key) + 1);
    for (const e of mine) {
      const a = places.get(e.from);
      routes.set(e.id, straight([[a.x - half(e.from).w, a.y], [strip, a.y], [strip, y], [column + half(v.key).w, y]]));
    }
  }

  const nodes = graph.nodes.filter((n) => places.has(n.key));
  const boxes = nodes.map(boxAt);
  const x1 = Math.min(...boxes.map((b) => b.x));
  const y1 = Math.min(...boxes.map(top));
  const bounds = { x: x1, y: y1, w: Math.max(...boxes.map((b) => b.x + b.w)) - x1, h: Math.max(...boxes.map(bottom)) - y1 };

  // What it opens on: the word with the nearest of the first Atoms, and as much of what is left of them as there is room for.
  const near = [...(atoms.length ? atoms : its)].sort((a, b) => places.get(b.key).x - places.get(a.key).x || Math.abs(places.get(a.key).y - at.y) - Math.abs(places.get(b.key).y - at.y))[0];
  const by = near ? places.get(near.key) : at;
  const x2 = at.x + half(word.key).w;
  const focus = { x1: near ? by.x - half(near.key).w : at.x - half(word.key).w, x2, far: Math.min(...boxes.filter((b, i) => nodes[i].side === 'atoms').map((b) => b.x), at.x - STEP), y: (at.y + by.y) / 2 };
  return { nodes, places, routes, kinds, bounds, focus };
}

/** The points with those on the way between two others left out. */
function straight(points) {
  const out = [];
  for (const p of points) {
    const a = out[out.length - 1];
    const b = out[out.length - 2];
    if (a && a[0] === p[0] && a[1] === p[1]) continue;
    if (b && ((b[0] === a[0] && a[0] === p[0]) || (b[1] === a[1] && a[1] === p[1]))) out.pop();
    out.push(p);
  }
  return out;
}

// ── what it says ────────────────────────────────────────────────────────────────────────────────────────────────────────

function atomLines(answer, conceptKey, WORDS) {
  const out = [];
  const say = (text, values = {}, reduction = false) => out.push({ text, values, reduction });
  const its = conceptOf(answer, conceptKey);
  const named = (c) => c.name || WORDS.X84;
  const concept = named(its);
  if (its.tree === 'too-large') { say(WORDS.X294[2], {}, true); return out; }

  if (answer.state === 'proposed') {
    if (answer.reducible === 'passes') say(WORDS.AT4);
    else say(WORDS.AT5[its.places.some((p) => p.proposed) ? 0 : 1], {}, true);
  } else {
    const m = answer.count;
    const n = its.atoms;
    const others = answer.concepts.filter((c) => c.tapestryKey !== conceptKey && c.atoms > 0);
    const rest = m - n - answer.unplaced;
    if (answer.concepts.length > 1) {
      if (n === m) say(WORDS.AT3[m === 1 ? 1 : 0], { m, concept });
      // The word's one Atom, seen from a concept that doesn't have it: say whose it is.
      else if (m === 1 && others.length === 1) say(WORDS.AT3[1], { concept: named(others[0]) });
      else {
        say(WORDS.AT1[n === 0 ? 2 : n === 1 ? 1 : 0], { n, m, concept });
        if (others.length && rest > 0) say(WORDS.AT2[n === 0 ? 2 : rest === 1 ? 1 : 0], { concepts: others.map(named).join(', ') });
      }
    }
    if (answer.matches === 'fails') say(WORDS.AT6, {}, true);
    if (answer.unplaced) say(WORDS.X300[answer.unplaced === 1 ? 1 : 0], { n: answer.unplaced }, true);
  }
  if (its.tree === 'none') say(WORDS.AT9, { concept });
  return out;
}

module.exports = { buildWordAtoms, layoutWordAtoms, nodeKeyOf, atomLines };
