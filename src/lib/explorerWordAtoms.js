/**
 * A word's Atoms, drawn beside the property tree of one of its concepts: the tab "Graphical View" of a word's page (story
 * node-reduction-verdict #3; ADR node-reduction-verdict/0003 Decision 4), and an element's Atoms in its concept's own picture
 * (story concept-graphical-view #2; ADR concept-graphical-view/0002 Decision 1). What the picture holds, where each part
 * stands, and the lines that say what it shows. A change to how Atoms are drawn reaches both views.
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
 *   showWordAtoms(graph, { word, concept, answer, properties })  → a concept's graph, from buildConceptGraph, with the same
 *       nodes and lines added for `word`, an element it draws. The graph it is given stays as it was. Each added node has a
 *       key with the element's own in it, so that a reader's drag of one never moves another element's, and an Atom that is
 *       made has its tapestryKey in `target`
 *   layoutShownAtoms(graph, base)  → the concept's layout, `base`, with the added nodes and lines, and `reveal`, what the view
 *       goes to: the rectangles { x, y, w, h } round the element, its Atoms and their properties, round the Atoms and their
 *       properties, and round the Atoms. Nothing of the concept moves. With nothing added it is `base`
 *   nodeKeyOf(node)  → the tapestryKey the graph has for a node of this picture, when that is one with a page: null for a
 *       proposed one, an empty place, and a value whose key is its text
 *   atomLines(answer, conceptKey, WORDS)  → the lines over the picture, each { text, values, reduction }: a string of the
 *       words file, its slots, and whether "Node reduction" says more
 *
 * Pure CJS, no DOM. Imported by the browser through the `@tapestry/explorerWordAtoms` alias in ui/vite.config.js.
 */

'use strict';

const { buildConceptGraph, layoutConceptGraph, nodeBox, shapeBox, sizeOf } = require('./explorerConceptGraph');
const { wayRound } = require('./explorerWay');

const INTO = 'IS_ATOMIZED_INTO';
const OF = 'IS_AN_ATOM_OF';
const VALUE = 'HAS_TAPESTRY_VALUE';

const conceptOf = (answer, key) => answer.concepts.find((c) => c.tapestryKey === key) || { tapestryKey: key, name: null, tree: 'none', atoms: 0, sets: [], places: [] };
/** The field's own name: what its path has after its object's, or after its section's key. A name can have dots in it. */
const nameOf = (p) => p.path.slice((p.up === null ? p.path.indexOf('.') : p.up.length) + 1);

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

/**
 * Adds a word's Atoms, their values, the empty places and their lines to a picture. `drawnAs` says which node a tapestryKey is
 * drawn as. With `mark`, every key added starts with it, and an Atom that is made has its own as `target`.
 */
function addAtoms(graph, { wordKey, its, properties, drawnAs, mark = '' }) {
  const names = new Map(properties.map((p) => [p.tapestryKey, p.name]));
  const add = (node) => { graph.nodes.push({ side: 'atoms', row: null, ...node }); return node.key; };
  const join = (type, from, to, proposed, crossing = false) => graph.edges.push({ id: `${type} ${from} ${to}`, type, from, to, tree: 'atoms', crossing, proposed });

  const keyOf = (p, i) => (p.atom && !mark ? p.atom : `${mark}${p.atom || p.proposed ? 'atom' : 'place'} ${i}`);
  const rows = its.places.map((p, i) => ({ ...p, key: keyOf(p, i) }));
  // The row of the object each is in. Names with dots can give two rows one path: the property tree tells them apart.
  const above = new Map(properties.map((p) => [p.tapestryKey, p.parents.map((x) => x.tapestryKey)]));
  const upOf = (p) => {
    const at = rows.filter((r) => r.path === p.up);
    const over = at.filter((r) => (above.get(p.property) || []).includes(r.property));
    return over.find((r) => r.atom || r.proposed) || over[0] || at[0];
  };
  const depthOf = (p) => { let n = 1; for (let r = p; r && r.up !== null && n < rows.length; n++) r = upOf(r); return n; };
  for (const p of rows) {
    const name = p.path === null ? names.get(p.property) || null : nameOf(p);
    const shared = { key: p.key, name, path: p.path, property: p.property, depth: depthOf(p) };
    if (!p.atom && !p.proposed) { add({ ...shared, kind: 'place', why: p.why }); continue; }
    add({ ...shared, ...(mark && p.atom ? { target: p.atom } : {}), kind: 'atom', value: p.value, proposed: p.proposed, differs: p.differs });
    if (p.atom) drawnAs.set(p.atom, p.key);
  }
  const valueAt = new Map();
  for (const p of rows.filter((r) => r.atom || r.proposed)) {
    // An object's Atom can belong to another concept with the same key. The graph holds no line from the word then.
    const up = p.up === null ? { key: wordKey, atom: true } : upOf(p);
    if (up && (up.atom || up.proposed)) join(INTO, up.key, p.key, p.proposed);
    if (drawnAs.has(p.property)) join(OF, p.key, p.property, p.proposed);
    if (p.value === null) continue;
    const there = drawnAs.get(p.value);
    if (there !== undefined) { join(VALUE, p.key, there, p.proposed, true); continue; }
    if (!valueAt.has(p.value)) valueAt.set(p.value, add({ key: `${mark}value ${p.value}`, kind: 'value', name: p.value, value: p.value, proposed: p.proposed }));
    join(VALUE, p.key, valueAt.get(p.value), p.proposed);
  }
}

function buildWordAtoms({ word, concept, answer, coreNodes, properties }) {
  const its = conceptOf(answer, concept.key);
  const { graph, wordKey } = frameOf({ word, concept, its, coreNodes, properties });
  // The empty places and the groups have keys of this view's own, so they are not in it.
  const drawnAs = new Map(graph.nodes.filter((n) => !['empty', 'more'].includes(n.kind)).map((n) => [n.word ? n.target : n.key, n.key]));
  drawnAs.set(concept.key, concept.key);
  addAtoms(graph, { wordKey, its, properties, drawnAs });
  return graph;
}

function showWordAtoms(whole, { word, concept, answer, properties }) {
  const its = conceptOf(answer, concept.key);
  const graph = { ...whole, nodes: whole.nodes.map((n) => (n.key === word.key ? { ...n, word: true } : n)), edges: [...whole.edges] };
  // What the word's own picture draws too. A value that is the key of any other node here is a value node, as it is there.
  const sets = new Set([...whole.supersets, ...its.sets.map((s) => s.tapestryKey)]);
  const drawn = graph.nodes.filter((n) => n.word || n.kind === 'header' || sets.has(n.key) || (n.side === 'left' && n.kind !== 'empty' && !n.other));
  addAtoms(graph, { wordKey: word.key, its, properties, drawnAs: new Map(drawn.map((n) => [n.key, n.key])), mark: `${word.key} ` });
  return graph;
}

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function nodeKeyOf(n) {
  if (n.kind === 'place' || n.proposed) return null;
  if (n.kind === 'value') return UUID_RE.test(n.value) ? n.value : null;
  return n.target || n.key;
}

// ── where each stands ───────────────────────────────────────────────────────────────────────────────────────────────────

const STEP = 180;            // from one level of a tree to the next, as the property tree has it
const ROW = 54;              // from one row to the next
const CLEAR = 24;            // between what stands above and what the Atoms' tree takes
const PRIMARY_X = -440;      // where the primary property stands, for a concept that has none
const WORD_Y = 246;          // the lowest the word stands when there is no set to stand under
const STRIP = 6;             // between two lines that go up side by side
const ABOVE = 4;             // over an object's Atom or property, between it and the name above
const BESIDE = 82;           // from the middle of a column to between it and the next: past its names, short of its lines' turn

const top = (b) => b.y;
const bottom = (b) => b.y + b.h;

/** What the two layouts start from: the frame's places and lines to add to, and the Atoms with the property each is for. */
function startFrom(graph, base) {
  const places = new Map(base.places);
  const kinds = new Map(graph.nodes.map((n) => [n.key, n.kind]));
  const primary = graph.nodes.find((n) => n.kind === 'primary' && !n.other);
  const its = graph.nodes.filter((n) => n.kind === 'atom' || n.kind === 'place');
  // The first row for a property stands under it. A second one, and a field with no property node, has a row at the end.
  const taken = new Set();
  const under = [];
  const last = [];
  for (const n of its) {
    if (places.has(n.property) && !taken.has(n.property)) { taken.add(n.property); under.push(n); } else last.push(n);
  }
  return {
    graph,
    places,
    routes: new Map(base.routes),
    kinds,
    half: (key) => { const { w, h } = sizeOf(kinds.get(key)); return { w: w / 2, h: h / 2 }; },
    boxAt: (n) => nodeBox(n, places.get(n.key)),
    word: graph.nodes.find((n) => n.word),
    from: primary ? places.get(primary.key) : { x: PRIMARY_X, y: 0 },
    its,
    under,
    last,
    lines: graph.edges.filter((e) => e.tree === 'atoms'),
    values: graph.nodes.filter((n) => n.kind === 'value'),
  };
}

/** The values that more than one Atom has: a line to each goes up in a strip of its own. */
const valuesOfSeveral = ({ values, lines }) => values.filter((v) => lines.filter((e) => e.type === VALUE && e.to === v.key).length > 1).map((v) => v.key);

/** The smallest box round some others. */
function boxRound(boxes) {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map(top));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map(bottom)) - y };
}

/**
 * The lines of the Atoms, once each Atom and empty place has its place, and the values, which get theirs here. A line to an
 * Atom that has its route already keeps it. Gives the Atoms from the top down.
 */
function drawLines({ graph, places, routes, half, boxAt, from, its, lines, values }) {
  const atoms = its.filter((n) => n.kind === 'atom').sort((a, b) => places.get(a.key).y - places.get(b.key).y || places.get(b.key).x - places.get(a.key).x);
  const parents = new Set(lines.filter((e) => e.type === INTO).map((e) => e.from));
  for (const e of lines.filter((x) => x.type === INTO && !routes.has(x.id))) {
    const [a, b] = [places.get(e.from), places.get(e.to)];
    const turn = b.x + STEP / 2;
    routes.set(e.id, straight([[a.x - half(e.from).w, a.y], [turn, a.y], [turn, b.y], [b.x + half(e.to).w, b.y]]));
  }

  // Up to the properties, each line in its own strip left of both trees: the top row's nearest them. The property tree ends
  // with the sets that supply a property's values, where the picture has them.
  const tree = [...its, ...graph.nodes.filter((n) => n.side === 'left' && n.kind !== 'schema' && n.kind !== 'empty')].filter((n) => places.has(n.key));
  let left = Math.min(from.x, ...tree.map((n) => boxAt(n).x)) - STRIP;
  // An object has its own fields at its left, so its line leaves and arrives over it, and runs left where there is room:
  // clear of every node and its line, of the names too when it can be, and of the other lines like it.
  const lanes = [];
  const laneOver = (key) => {
    const at = places.get(key);
    const from = at.y - half(key).h - ABOVE;
    const near = tree.filter((n) => Math.abs(places.get(n.key).y - at.y) < 2 * ROW);
    const free = (y, box) => !lanes.some((l) => Math.abs(l - y) < 2) && !near.some((n) => { const b = box(n); return y > b.y - 2 && y < b.y + b.h + 2; });
    const named = (n) => (places.get(n.key).x < at.x ? boxAt(n) : shapeBox(n, places.get(n.key)));
    const tries = Array.from({ length: 2 * ROW }, (_, i) => from + (i % 2 ? (i + 1) / 2 : -i / 2));
    const y = [...tries.filter((t) => free(t, named)), ...tries.filter((t) => free(t, (n) => shapeBox(n, places.get(n.key)))), from][0];
    lanes.push(y);
    const x = at.x - 10;
    const edge = at.y - half(key).h;
    if (y < edge && y > edge - 3 * ABOVE) return [[x, edge], [x, y]];
    // Out of the way of its own column first, then up or down to its lane between the two columns.
    const step = tries.find((t) => t < edge && !lanes.some((l) => Math.abs(l - t) < 1));
    lanes.push(step);
    const beside = at.x - BESIDE - 2 * (lanes.length % 3);
    return [[x, edge], [x, step], [beside, step], [beside, y]];
  };
  for (const n of atoms) {
    const e = lines.find((x) => x.type === OF && x.from === n.key);
    if (!e) continue;
    const [a, p] = [places.get(n.key), places.get(e.to)];
    left -= STRIP;
    const out = parents.has(n.key) ? laneOver(n.key) : [[a.x - half(n.key).w, a.y - 4]];
    const into = (graph.left.get(e.to) || []).length ? laneOver(e.to).reverse() : [[p.x - half(e.to).w, p.y]];
    routes.set(e.id, straight([...out, [left, out[out.length - 1][1]], [left, into[0][1]], ...into]));
  }

  // The values, level with the first Atom that has each. A further Atom's line goes up in a strip of its own.
  const several = valuesOfSeveral({ values, lines });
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
  return atoms;
}

function layoutWordAtoms(graph) {
  const base = layoutConceptGraph(graph);
  const all = startFrom(graph, base);
  const { places, routes, kinds, half, boxAt, word, from, its, under, last } = all;
  const fixed = graph.nodes.filter((n) => n !== word && base.places.has(n.key));

  // How far below its property each stands: under the sets, and under all of the property tree, so a line that runs left
  // from one tree meets no node of the other.
  const down = fixed.filter((n) => n.side === 'down');
  const floor = Math.max(WORD_Y - CLEAR, ...down.map((n) => bottom(boxAt(n))));
  let drop = floor + CLEAR - from.y;
  // The word's own line goes left, and the first Atoms' line turns there: both stay under the frame.
  for (const n of fixed.filter((x) => x.side !== 'left' || x.kind !== 'property')) drop = Math.max(drop, bottom(boxAt(n)) + CLEAR - from.y);
  const rows = under.map((n) => { const p = places.get(n.property); return { n, p, box: nodeBox(n, p) }; });
  if (rows.length) {
    const first = Math.min(...rows.map((r) => top(r.box)));
    const right = Math.max(...rows.map((r) => r.p.x)) + STEP;
    for (const f of fixed) {
      const b = boxAt(f);
      // A set in the Atoms' columns has lines round it, so the Atoms stand under all of the sets.
      if (f.side === 'down') { if (b.x < right) drop = Math.max(drop, floor + CLEAR - first); } else if (b.x < right - STEP / 2) drop = Math.max(drop, bottom(b) + CLEAR - first);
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
  for (const n of last) { low += ROW; places.set(n.key, { x: from.x - STEP * n.depth, y: low }); }

  // The word's line comes down where the concept's own picture has it, then runs across under the sets.
  const held = graph.edges.find((e) => e.type === 'HAS_ELEMENT' && e.to === word.key && !e.crossing);
  if (held && routes.has(held.id)) {
    const first = routes.get(held.id).slice(0, -1);
    const lane = floor + CLEAR / 2;
    routes.set(held.id, straight([...first, [home.x, lane], [at.x, lane], [at.x, at.y - half(word.key).h]]));
  }
  const atoms = drawLines(all);

  const nodes = graph.nodes.filter((n) => places.has(n.key));
  const boxes = nodes.map(boxAt);
  // What it opens on: the word with the nearest of the first Atoms, and as much of what is left of them as there is room for.
  const near = [...(atoms.length ? atoms : its)].sort((a, b) => places.get(b.key).x - places.get(a.key).x || Math.abs(places.get(a.key).y - at.y) - Math.abs(places.get(b.key).y - at.y))[0];
  const by = near ? places.get(near.key) : at;
  const x2 = at.x + half(word.key).w;
  const focus = { x1: near ? by.x - half(near.key).w : at.x - half(word.key).w, x2, far: Math.min(...boxes.filter((b, i) => nodes[i].side === 'atoms').map((b) => b.x), at.x - STEP), y: (at.y + by.y) / 2 };
  return { nodes, places, routes, kinds, bounds: boxRound(boxes), focus };
}

/** Where an element's Atoms go in its concept's picture: how far their block stands from the property tree, { x, y }. */
function clearOfTheSets({ graph, places, routes, boxAt, from, under, its, lines, values }, at, turn) {
  // The block as it would stand on the property tree itself, with the strips its lines go up in at its left, then its values.
  const boxes = its.map((n) => nodeBox(n, at.get(n.key)));
  const names = Math.min(...boxes.map((b) => b.x));
  const strips = names - STRIP * (lines.filter((e) => e.type === OF).length + valuesOfSeveral({ values, lines }).length + 3);
  const block = {
    x: strips - (values.length ? nodeBox(values[0], { x: 0, y: 0 }).w : 0) - CLEAR,
    right: Math.max(turn + CLEAR / 2, ...boxes.map((b) => b.x + b.w)) + CLEAR,
    y: Math.min(...boxes.map(top)) - CLEAR / 2, // room over the first row for the line of an object
    bottom: Math.max(...boxes.map(bottom)),
  };
  // Under the property tree, so that no line of the one runs through the other.
  const drawn = graph.nodes.filter((n) => places.has(n.key));
  const floor = Math.max(...drawn.filter((n) => (n.side === 'left' || n.side === 'frame') && boxAt(n).x < block.right).map((n) => bottom(boxAt(n))), from.y);
  const y = floor + CLEAR - block.y;

  // Then left, until nothing of the sets is in the block, or in the strips on their way up to the properties.
  const sets = new Set(drawn.filter((n) => n.side === 'down' || n.side === 'right').map((n) => n.key));
  const between = graph.edges.filter((e) => sets.has(e.from) && sets.has(e.to) && routes.has(e.id)).map((e) => routes.get(e.id));
  const pieces = between.flatMap((pts) => pts.slice(1).map((p, i) => boxRound([pts[i], p].map((q) => ({ x: q[0], y: q[1], w: 0, h: 0 })))));
  const others = [...drawn.filter((n) => sets.has(n.key)).map(boxAt), ...pieces];
  const roof = Math.min(from.y, ...under.map((n) => places.get(n.property).y)) - ROW;
  const over = (b, x1, x2, y1, y2) => b.x < x2 && b.x + b.w > x1 && b.y < y2 && b.y + b.h > y1;
  const inTheWay = (x) => others.filter((b) => over(b, x + block.x, x + block.right, y + block.y - CLEAR, y + block.bottom + CLEAR) || over(b, x + strips - CLEAR, x + names, roof, y + block.bottom));
  let x = 0;
  for (let hit = inTheWay(x); hit.length; hit = inTheWay(x)) x = Math.min(...hit.map((b) => b.x)) - block.right - 1;
  return { x, y };
}

function layoutShownAtoms(graph, base) {
  const all = startFrom(graph, base);
  const { places, routes, kinds, half, boxAt, word, from, its, under, last, lines } = all;
  if (!its.length) return base;

  // Each on its property, and the rest in rows of their own at the end: the block of them moves from there as one.
  const at = new Map(under.map((n) => [n.key, places.get(n.property)]));
  let low = Math.max(from.y, ...[...at.values()].map((p) => p.y));
  for (const n of last) { low += ROW; at.set(n.key, { x: from.x - STEP * n.depth, y: low }); }
  // The stem that the first Atoms hang from, right of them all.
  const firsts = lines.filter((e) => e.type === INTO && e.from === word.key);
  const stem = Math.max(from.x - STEP / 2, ...firsts.map((e) => at.get(e.to).x + STEP / 2));
  const by = clearOfTheSets(all, at, stem);
  for (const [key, p] of at) places.set(key, { x: p.x + by.x, y: p.y + by.y });

  if (firsts.length) {
    const home = places.get(word.key);
    const { w, h } = half(word.key);
    const own = boxAt(word);
    const turn = stem + by.x;
    const ys = firsts.map((e) => places.get(e.to).y);
    const way = wayRound({
      // Its own name is in the way too, and its shape isn't.
      boxes: [...graph.nodes.filter((n) => n !== word && places.has(n.key)).map(boxAt), { ...own, y: home.y + h, h: own.h - 2 * h }],
      starts: [[home.x - w, home.y], [home.x + w, home.y]],
      turn,
      low: Math.min(...ys),
      high: Math.max(...ys),
      lines: [...routes.values()],
    }) || [[home.x - w, home.y], [turn, home.y]];
    for (const e of firsts) { const p = places.get(e.to); routes.set(e.id, straight([...way, [turn, p.y], [p.x + half(e.to).w, p.y]])); }
  }
  drawLines(all);

  const nodes = graph.nodes.filter((n) => places.has(n.key));
  const properties = new Set(under.map((n) => n.property));
  const atoms = nodes.filter((n) => n.side === 'atoms');
  const theirs = nodes.filter((n) => properties.has(n.key));
  const reveal = [[word, ...atoms, ...theirs], [...atoms, ...theirs], atoms].map((some) => boxRound(some.map(boxAt)));
  return { ...base, nodes, places, routes, kinds, bounds: boxRound(nodes.map(boxAt)), reveal };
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
    const fits = answer.reducible === 'passes';
    if (its.places.some((p) => p.proposed)) say(fits ? WORDS.AT4 : WORDS.AT5[0], {}, !fits);
    // `no-atom` doesn't say that a field couldn't have one: its Atom goes to another concept, or its data can't be read.
    else if (fits || its.places.some((p) => p.why === 'no-atom')) say(WORDS.AT12, {}, !fits);
    else say(WORDS.AT5[1], {}, true);
  } else {
    const m = answer.count;
    const n = its.atoms;
    const others = answer.concepts.filter((c) => c.tapestryKey !== conceptKey && c.atoms > 0);
    const rest = m - n;
    if (answer.concepts.length > 1) {
      if (n === m) say(WORDS.AT3[m === 1 ? 1 : 0], { m, concept });
      // The word's one Atom, seen from a concept that doesn't have it: say whose it is.
      else if (m === 1 && others.length === 1) say(WORDS.AT3[1], { concept: named(others[0]) });
      else if (m > 1) {
        say(WORDS.AT1[n === 0 ? 2 : n === 1 ? 1 : 0], { n, m, concept });
        if (others.length && rest > 0 && !answer.unplaced) say(WORDS.AT2[n === 0 ? 2 : rest === 1 ? 1 : 0], { concepts: others.map(named).join(', ') });
      }
    }
    if (answer.matches === 'fails') say(WORDS.AT6, {}, true);
    if (answer.unplaced) say(WORDS.AT13[answer.unplaced === 1 ? 1 : 0], { n: answer.unplaced }, true);
  }
  if (its.tree === 'none') say(WORDS.AT9, { concept });
  return out;
}

module.exports = { buildWordAtoms, layoutWordAtoms, showWordAtoms, layoutShownAtoms, nodeKeyOf, atomLines };
