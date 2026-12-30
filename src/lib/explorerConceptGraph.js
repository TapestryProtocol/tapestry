/**
 * A concept drawn whole: the tab "Graphical View" of a concept's page (story concept-graphical-view #1; ADR
 * concept-graphical-view/0001). Which nodes and lines the view holds, where each stands, how a line runs, and how the
 * view opens. It reads nothing itself: it works on what the concept's reads answer.
 *
 * The arrangement never changes, so a reader finds their bearings in any concept. The concept header stands at (0, 0),
 * its superset straight below, its JSON Schema node straight to the left. The class threads run down from the superset
 * (IS_A_SUPERSET_OF through the sets, HAS_ELEMENT to the elements), and the property tree runs left from the JSON Schema
 * node (IS_A_PROPERTY_OF). Other concepts stand on the right.
 *
 *   buildConceptGraph({ conceptKey, conceptName, coreNodes, sets, links, elements, properties, supplies, suppliesTotal })
 *       → { nodes, edges, totals, conceptKey, kids, left, right }
 *       The rows are list-core-nodes', list-sets', list-set-links', list-elements' with sets, list-properties', and the
 *       outgoing ENUMERATES of the superset from list-node-relationships. elements and supplies are null while
 *       unread. suppliesTotal is how many of those ENUMERATES there are, when supplies holds only the first page.
 *       A node is { key, kind, name, side, row }, once for each key: the frame's role wins, then the property tree's,
 *       then a set's, then an element's. kind is one of KINDS, or empty (the place of a JSON Schema node the concept
 *       lacks) or more ({ holder, elements, sets }: what a group leaves out). side is frame, down, left or right.
 *       An edge is { id, type, from, to, tree, crossing }: the type and the direction the graph holds. crossing marks a
 *       line to a node that stands under another line's end, such as an element's second set.
 *       totals: { elements, drawnElements, sets, drawnSets }.
 *   layoutConceptGraph(graph) → { nodes, places, routes, kinds, bounds }: a Map of { x, y }, each node's middle, by key;
 *       the points of each line at rest, by edge id; each node's kind, by key; and the box that holds every node with
 *       its name
 *   linePoints(edge, layout, places) → the line's points: the resting ones while both ends stand where the layout put
 *       them, else a line between where they stand now
 *   openingView(layout, box) → { zoom, x, y, whole }, fitView(layout, box) → { zoom, x, y }: a scale, and the point of
 *       the layout at the box's top left corner. A layout with a `focus` opens on that: { x1, x2, far, y }, what must show
 *       from x1 to x2, what may as far as far, and the height in the middle (explorerWordAtoms.js). One with `whole` opens
 *       on all of it, however small that makes it (explorerIntegrationGraph.js)
 *   revealView(rects, box) → the view that shows the first of some rectangles { x, y, w, h } that fits at half size or more, in
 *       the middle of the box. When none does, the last at half size, from its top right corner
 *   seenWidth({ width, left, window }) → how much of a box's width is on screen
 *   groundOf(layout, box, zoom) → { x, y, w, h }: the ground the drawing stands and scrolls on
 *   sizeOf(kind), shapeOf(kind), shapeBox(node, place), labelOf(kind), nodeBox(node, place), kindsDrawn(graph)
 *   GRAPHICAL_WORDS the view's own strings, until the words file has them (ledger row
 *       2026-12-22-graphical-view-words-await-design)
 *
 * It also has the looks of a word's Atoms, their values and the places with none, which explorerWordAtoms.js adds to a
 * concept's own nodes (ADR node-reduction-verdict/0003 Decision 4).
 *
 * Pure CJS, no DOM. Imported by the browser through the `@tapestry/explorerConceptGraph` alias in ui/vite.config.js.
 */

'use strict';

const { byName } = require('./explorerConcept');
const { above } = require('./explorerPicture');

const GRAPHICAL_WORDS = {
  tab: 'Graphical View',
  noSchema: 'JSON Schema: not set',
  kinds: { primary: 'primary property', element: 'element' },
  headerElement: 'concept header as an element',
  key: 'What each shape is',
  help: 'Drag a node to move it, or the background to move the view. Select a node or a line to read about it.',
  putBack: 'Put back',
  moreElements: ['{n} more elements', '1 more element'],
  moreSets: ['{n} more sets', '1 more set'],
  moreLinks: ['{n} more', '1 more'],
  moreIn: '{more} in {name}',
  drawn: 'Draws {m} of {n} elements.',
  readingElements: 'Reading its elements…',
  elementsFailed: 'The Explorer could not read its elements. The rest of the concept is drawn.',
  suppliesFailed: 'The Explorer could not read which fields of other concepts it supplies values for.',
  lines: 'Relationships lists its relationships as a table.',
  named: '{name}, {role}',
  noJson: "The Explorer's prepared copy of this node is missing, so its JSON cannot be shown here. The Explorer may still be preparing it, for example just after an install.",
  unread: 'The Explorer could not read its prepared copy of this node.',
  atomization: 'Atomization',
  showAtoms: 'Show atomization',
  hideAtoms: 'Hide atomization',
};

const KINDS = ['header', 'superset', 'schema', 'primary', 'property', 'set', 'element', 'concept', 'atom', 'value', 'place'];
const MAX_IN_SET = 48;
const MAX_ELEMENTS = 400;
const MAX_SETS = 150;
const MAX_SIDE = 8;

// Each kind's shape, its size, and the box its name takes. A name stands under its node, the header's above it.
const LOOK = {
  header: { shape: 'square', w: 52, h: 52, label: { w: 220, h: 40, above: true, gap: 16 } },
  superset: { shape: 'round', w: 36, h: 36, label: { w: 150, h: 32, gap: 4 } },
  schema: { shape: 'diamond', w: 34, h: 34, label: { w: 176, h: 32, gap: 4 } },
  empty: { shape: 'diamond', w: 34, h: 34, label: { w: 150, h: 32, gap: 4 } },
  primary: { shape: 'rectangle', w: 48, h: 24, label: { w: 160, h: 32, gap: 4 } },
  property: { shape: 'rectangle', w: 36, h: 18, label: { w: 160, h: 16, gap: 4 } },
  set: { shape: 'round', w: 24, h: 24, label: { w: 150, h: 32, gap: 4 } },
  element: { shape: 'round', w: 16, h: 16, label: { w: 120, h: 32, gap: 4 } },
  concept: { shape: 'square', w: 24, h: 24, label: { w: 120, h: 32, gap: 4 } },
  atom: { shape: 'rectangle', w: 36, h: 16, label: { w: 160, h: 28, gap: 2 } },
  value: { shape: 'round', w: 16, h: 16, label: { w: 160, h: 32, gap: 3 } },
  place: { shape: 'rectangle', w: 36, h: 16, label: { w: 160, h: 28, gap: 2 } },
  more: { shape: 'words', w: 120, h: 44, label: null },
};
const sizeOf = (kind) => ({ w: LOOK[kind].w, h: LOOK[kind].h });
const shapeOf = (kind) => LOOK[kind].shape;
const labelOf = (kind) => LOOK[kind].label;

const isKey = (k) => typeof k === 'string' && k !== '' && k !== '{}';
const list = (x) => (Array.isArray(x) ? x : []);
const nameOf = (x) => (x && typeof x.name === 'string' && x.name.trim() !== '' ? x.name : null);
const HEADER_ADDRESS = /^39998:/; // a concept header's event kind (AGENTS.md §5)

/** How many elements each group draws so that the view stops at MAX_ELEMENTS: each up to `each`, and `over` groups one more. */
function shareOf(sizes) {
  const drawn = (cap) => sizes.reduce((n, size) => n + Math.min(size, cap), 0);
  let each = MAX_IN_SET;
  while (each > 0 && drawn(each) > MAX_ELEMENTS) each -= 1;
  return { each, over: MAX_ELEMENTS - drawn(each) };
}

function buildConceptGraph({ conceptKey, conceptName = null, coreNodes, sets, links, elements, properties, supplies, suppliesTotal = 0 }) {
  const nodes = new Map();
  const edges = new Map();
  const add = (key, kind, name, side, row = null, extra = {}) => {
    if (!nodes.has(key)) nodes.set(key, { key, kind, name, side, row, ...extra });
    return nodes.get(key);
  };
  const join = (type, from, to, tree, crossing = false) => {
    const id = `${type} ${from} ${to}`;
    if (from !== to && !edges.has(id)) edges.set(id, { id, type, from, to, tree, crossing });
  };
  const inRole = (role) => list(coreNodes).filter((n) => n && n.role === role && isKey(n.tapestryKey));

  // 1. The frame: the header, its superset, its validation node.
  const header = inRole('conceptHeader')[0];
  add(conceptKey, 'header', nameOf(header) || conceptName, 'frame', header || null);
  const setRows = new Map();
  for (const s of list(sets)) if (s && isKey(s.tapestryKey) && !setRows.has(s.tapestryKey)) setRows.set(s.tapestryKey, s);
  const supersets = inRole('superset');
  for (const s of setRows.values()) if (s.superset === true && !supersets.some((x) => x.tapestryKey === s.tapestryKey)) supersets.push(s);
  for (const s of supersets) {
    add(s.tapestryKey, 'superset', nameOf(s), 'down', setRows.get(s.tapestryKey) || null);
    join('IS_THE_CONCEPT_FOR', conceptKey, s.tapestryKey, 'frame');
  }
  const schemas = inRole('jsonSchema');
  for (const s of schemas) {
    add(s.tapestryKey, 'schema', nameOf(s), 'left', s);
    join('IS_THE_JSON_SCHEMA_FOR', s.tapestryKey, conceptKey, 'frame');
  }
  if (!schemas.length) add('empty', 'empty', GRAPHICAL_WORDS.noSchema, 'left');
  const root = schemas.length ? schemas[0].tapestryKey : 'empty';

  // 2. The property tree, left from the JSON Schema node. left holds each node's children there.
  const left = new Map();
  const under = (parent, child) => { if (!left.has(parent)) left.set(parent, []); left.get(parent).push(child); };
  const props = byName(list(properties).filter((p) => p && isKey(p.tapestryKey)));
  const propKeys = new Set(props.map((p) => p.tapestryKey));
  const schemaKeys = new Set(schemas.map((s) => s.tapestryKey));
  const parentsOf = (p) => above(p, conceptKey).map((x) => x.tapestryKey).filter((k) => propKeys.has(k) || schemaKeys.has(k));
  // The links the graph has from a property to a node it hangs under: a primary property's may be IS_THE_PRIMARY_PROPERTY_FOR.
  const linksTo = (p, k) => ['parents', 'primaryFor'].filter((at) => (at === 'parents' || p.primary === true) && list(p[at]).some((x) => x && x.tapestryKey === k))
    .map((at) => (at === 'parents' ? 'IS_A_PROPERTY_OF' : 'IS_THE_PRIMARY_PROPERTY_FOR'));
  const childrenOf = new Map();
  for (const p of props) for (const k of parentsOf(p)) { if (!childrenOf.has(k)) childrenOf.set(k, []); childrenOf.get(k).push(p); }
  const walkTree = (starts) => {
    const todo = [...starts];
    while (todo.length) {
      const at = todo.shift();
      for (const p of childrenOf.get(at) || []) {
        const placed = nodes.has(p.tapestryKey);
        if (!placed) { add(p.tapestryKey, p.primary === true ? 'primary' : 'property', nameOf(p), 'left', p); under(at, p.tapestryKey); todo.push(p.tapestryKey); }
        for (const type of linksTo(p, at)) join(type, p.tapestryKey, at, 'left', placed);
      }
    }
  };
  walkTree(schemas.map((s) => s.tapestryKey));
  // A property no walk from the JSON Schema node reaches still stands left: the primary property first, then the rest.
  for (const p of [...props.filter((x) => x.primary === true), ...props.filter((x) => x.primary !== true && !parentsOf(x).length), ...props]) {
    if (nodes.has(p.tapestryKey)) continue;
    add(p.tapestryKey, p.primary === true ? 'primary' : 'property', nameOf(p), 'left', p);
    under(root, p.tapestryKey);
    walkTree([p.tapestryKey]);
  }
  for (const p of props) if (p.primary === true && (!Array.isArray(p.primaryFor) || p.primaryFor.some((x) => x && x.tapestryKey === conceptKey))) join('IS_THE_PRIMARY_PROPERTY_FOR', p.tapestryKey, conceptKey, 'frame');

  // 3. The sets, down from the superset: breadth first, each set once.
  const othersSupersets = new Set(list(links).filter((l) => l && l.kind === 'superset' && list(l.supersetOf).length).map((l) => l.tapestryKey));
  const inside = new Map();
  for (const s of byName([...setRows.values()])) {
    for (const h of list(s.inside)) {
      if (!h || !isKey(h.tapestryKey) || !setRows.has(h.tapestryKey)) continue;
      if (!inside.has(h.tapestryKey)) inside.set(h.tapestryKey, []);
      inside.get(h.tapestryKey).push(s);
    }
  }
  const kids = new Map();
  const groupOf = (k) => { if (!kids.has(k)) kids.set(k, { sets: [], elements: [], more: null }); return kids.get(k); };
  const order = supersets.map((s) => s.tapestryKey);
  const cutSets = new Map();
  let drawnSets = 0;
  for (let i = 0; i < order.length; i++) {
    const at = order[i];
    for (const s of inside.get(at) || []) {
      const placed = nodes.has(s.tapestryKey);
      if (!placed) {
        if (drawnSets >= MAX_SETS) { cutSets.set(at, (cutSets.get(at) || 0) + 1); continue; }
        drawnSets += 1;
        add(s.tapestryKey, othersSupersets.has(s.tapestryKey) ? 'superset' : 'set', nameOf(s), 'down', s, othersSupersets.has(s.tapestryKey) ? { other: true } : {});
        groupOf(at).sets.push(s.tapestryKey);
        order.push(s.tapestryKey);
      }
      join('IS_A_SUPERSET_OF', at, s.tapestryKey, 'down', placed);
    }
  }

  // The sets that supply values for a property stand left of it, unless they are sets of this concept, drawn already.
  for (const p of props) {
    for (const v of list(p.valuesFrom)) {
      const start = v && v.start;
      if (!start || !isKey(start.tapestryKey)) continue;
      const placed = nodes.has(start.tapestryKey);
      const kind = v.concept ? 'superset' : 'set';
      if (!placed) { add(start.tapestryKey, kind, nameOf(start), 'left', null, { other: true }); under(p.tapestryKey, start.tapestryKey); }
      join('ENUMERATES', start.tapestryKey, p.tapestryKey, 'left', placed);
    }
  }

  // 4. The elements, each under the first set that holds it, or under the superset when no set does.
  const rank = new Map(order.map((k, i) => [k, i]));
  const isSuperset = new Set(supersets.map((s) => s.tapestryKey));
  const homes = new Map();
  const seen = new Set();
  for (const e of byName(list(elements).filter((x) => x && isKey(x.tapestryKey)))) {
    if (seen.has(e.tapestryKey)) continue;
    seen.add(e.tapestryKey);
    const holders = [...new Set(list(e.sets).map((s) => s && s.tapestryKey))].filter((k) => rank.has(k)).sort((a, b) => rank.get(a) - rank.get(b));
    if (!holders.length) continue;
    if (nodes.has(e.tapestryKey)) {
      for (const h of holders) join('HAS_ELEMENT', h, e.tapestryKey, 'down', true);
      continue;
    }
    const home = holders.find((k) => !isSuperset.has(k)) || holders[0];
    if (!homes.has(home)) homes.set(home, []);
    homes.get(home).push({ row: e, holders, home });
  }
  let drawnElements = [...seen].filter((k) => nodes.has(k)).length;
  let grid = 0;
  const { each, over } = shareOf(order.map((at) => (homes.get(at) || []).length));
  let spare = over;
  for (const at of order) {
    const all = homes.get(at) || [];
    const extra = all.length > each && spare > 0 && each < MAX_IN_SET ? 1 : 0;
    spare -= extra;
    const shown = all.slice(0, each + extra);
    grid += shown.length;
    for (const { row, holders, home } of shown) {
      add(row.tapestryKey, HEADER_ADDRESS.test(String(row.address || '')) ? 'concept' : 'element', nameOf(row), 'down', row);
      groupOf(at).elements.push(row.tapestryKey);
      for (const h of holders) join('HAS_ELEMENT', h, row.tapestryKey, 'down', h !== home);
    }
    const cut = all.length - shown.length;
    if (cut || cutSets.get(at)) groupOf(at).more = add(`more ${at}`, 'more', null, 'down', null, { holder: at, elements: cut, sets: cutSets.get(at) || 0 }).key;
  }
  drawnElements += grid;

  // 5. Other concepts, on the right: what holds this superset, and the fields it supplies values for.
  const right = { above: [], beside: [] };
  const mine = supersets.length ? supersets[0].tapestryKey : null;
  const side = (rows, group, draw, unread = 0) => {
    rows.slice(0, MAX_SIDE).forEach(draw);
    const cut = Math.max(0, rows.length - MAX_SIDE) + unread;
    if (cut) right[group].push(add(`more ${group}`, 'more', null, 'right', null, { holder: mine, links: cut }).key);
  };
  const holders = [];
  for (const s of supersets) for (const h of byName(list((setRows.get(s.tapestryKey) || {}).inside))) if (h && isKey(h.tapestryKey) && !setRows.has(h.tapestryKey)) holders.push([h, s.tapestryKey]);
  side(holders, 'above', ([h, to]) => {
    const placed = nodes.has(h.tapestryKey);
    if (!placed) { add(h.tapestryKey, 'superset', nameOf(h), 'right', null, { other: true }); right.above.push(h.tapestryKey); }
    join('IS_A_SUPERSET_OF', h.tapestryKey, to, 'right', placed || to !== mine);
  });
  const fields = list(supplies).filter((r) => r && r.type === 'ENUMERATES' && r.direction === 'out' && r.node && isKey(r.node.tapestryKey) && !edges.has(`ENUMERATES ${mine} ${r.node.tapestryKey}`));
  side(fields, 'beside', (r) => {
    const n = r.node;
    const placed = nodes.has(n.tapestryKey);
    if (!placed) {
      const kind = n.kind === 'json-schema' ? 'schema' : n.kind === 'primary-property' ? 'primary' : 'property';
      add(n.tapestryKey, kind, nameOf(n) || nameOf({ name: n.workedOutName }), 'right', null, { other: true });
      right.beside.push(n.tapestryKey);
    }
    join('ENUMERATES', mine, n.tapestryKey, 'right', placed);
  }, Math.max(0, suppliesTotal - list(supplies).length));

  return {
    conceptKey,
    nodes: [...nodes.values()],
    edges: [...edges.values()],
    kids,
    left,
    right,
    root,
    supersets: supersets.map((s) => s.tapestryKey),
    schemas: schemas.map((s) => s.tapestryKey),
    totals: { elements: seen.size, drawnElements, sets: Math.max(0, setRows.size - supersets.length), drawnSets },
  };
}

// ── the layout ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const SUPERSET_Y = 150;
const SCHEMA_X = -260;
const COL = 132;             // an element's column
const ROW = 84;              // from one row of elements to the next
const FIRST_ROW = 96;        // from a set to the first row under it
const BUS = 32;              // how far above a row its lines run across
const GAP = 28;              // between two sets side by side
const ROOM = 16;             // the strip left of a group that wraps, where its line runs down
const WRAP = 2200;           // a row of sets wider than this wraps
const LEFT_STEP = 180;       // from one level of the property tree to the next
const LEFT_GAP = 16;
const SCHEMA_STEP = 110;     // between two JSON Schema nodes of one concept
const ABOVE_X = 320;         // the other concepts on the right: those that hold the superset, and the fields it supplies
const ABOVE_Y = 40;
const BESIDE_X = 540;
const PRIMARY_LINE_Y = -34;  // the primary property's line passes over the JSON Schema node and under the header's name

const boxH = (kind) => LOOK[kind].h + (LOOK[kind].label ? LOOK[kind].label.gap + LOOK[kind].label.h : 0);

function shapeBox(node, p) {
  const { w, h } = LOOK[node.kind];
  return { x: p.x - w / 2, y: p.y - h / 2, w, h };
}
function nodeBox(node, p) {
  const s = shapeBox(node, p);
  const l = LOOK[node.kind].label;
  if (!l) return s;
  const x = Math.min(s.x, p.x - l.w / 2);
  const w = Math.max(s.w, l.w);
  return { x, y: l.above ? s.y - l.gap - l.h : s.y, w, h: s.h + l.gap + l.h };
}

const columns = (n) => (n <= 4 ? n : Math.min(8, Math.ceil(Math.sqrt(n * 1.6))));

/** The room each set needs for what stands under it: rows of blocks, a set with its own or a grid of elements. */
function measureDown(graph) {
  const size = new Map();
  const measure = (key) => {
    const g = graph.kids.get(key) || { sets: [], elements: [], more: null };
    const blocks = g.sets.map((k) => { const m = measure(k); return { set: k, w: m.w, h: m.h }; });
    const items = g.more ? [...g.elements, g.more] : g.elements;
    if (items.length) {
      const cols = columns(items.length);
      const rows = Math.ceil(items.length / cols);
      blocks.push({ items, cols, rows, room: rows > 1 ? ROOM : 0, w: cols * COL + (rows > 1 ? ROOM : 0), h: rows * ROW });
    }
    const lines = [];
    for (const b of blocks) {
      const last = lines[lines.length - 1];
      if (last && last.w + GAP + b.w <= WRAP) { last.blocks.push(b); last.w += GAP + b.w; last.h = Math.max(last.h, b.h); } else lines.push({ blocks: [b], w: b.w, h: b.h });
    }
    const room = lines.length > 1 ? ROOM : 0;
    const m = { lines, room, w: Math.max(COL, room + Math.max(0, ...lines.map((l) => l.w))), h: FIRST_ROW + lines.reduce((n, l) => n + l.h, 0) };
    size.set(key, m);
    return m;
  };
  graph.supersets.forEach(measure);
  return size;
}

function clean(points) {
  const out = [];
  for (const p of points) {
    const a = out[out.length - 1];
    const b = out[out.length - 2];
    if (a && a[0] === p[0] && a[1] === p[1]) continue;
    if (b && ((b[0] === a[0] && a[0] === p[0]) || (b[1] === a[1] && a[1] === p[1]))) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

function layoutConceptGraph(graph) {
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  const places = new Map();
  const routes = new Map();
  const half = (key) => { const { w, h } = LOOK[byKey.get(key).kind]; return { w: w / 2, h: h / 2 }; };
  const put = (key, x, y) => places.set(key, { x, y });
  const edgeId = (type, from, to) => `${type} ${from} ${to}`;

  put(graph.conceptKey, 0, 0);

  // Down: the sets and the elements.
  const size = measureDown(graph);
  const placeDown = (key, x, y) => {
    put(key, x, y);
    const m = size.get(key);
    const h = half(key);
    let rowY = y + FIRST_ROW;
    const firstBus = rowY - BUS;
    const strip = x - m.w / 2 + 4;
    // A line leaves its set, runs across above the first row, and for a later row runs down in the strip at the left.
    const drop = (to, tx, ty, inner) => {
      const bus = ty - BUS;
      const lead = inner === null || bus === firstBus ? [] : [[inner, firstBus], [inner, bus]];
      const type = byKey.get(to).kind === 'more' ? null : ['IS_A_SUPERSET_OF', 'HAS_ELEMENT'].find((t) => graph.edges.some((e) => e.id === edgeId(t, key, to)));
      if (type) routes.set(edgeId(type, key, to), clean([[x, y + h.h], [x, firstBus], ...lead, [tx, bus], [tx, ty - half(to).h]]));
    };
    m.lines.forEach((line, row) => {
      let at = x - (line.w + m.room) / 2 + m.room;
      for (const b of line.blocks) {
        if (b.set) {
          const cx = at + b.w / 2;
          placeDown(b.set, cx, rowY);
          drop(b.set, cx, rowY, row ? strip : null);
        } else {
          b.items.forEach((k, i) => {
            const r = Math.floor(i / b.cols);
            const inRow = Math.min(b.cols, b.items.length - r * b.cols);
            const cx = at + b.room + ((b.cols - inRow) / 2 + (i - r * b.cols) + 0.5) * COL;
            const cy = rowY + r * ROW;
            put(k, cx, cy);
            drop(k, cx, cy, row ? strip : r ? at + 4 : null);
          });
        }
        at += b.w + GAP;
      }
      rowY += line.h;
    });
  };
  // A second superset stands clear of the lines to the other concepts on the right.
  const aside = graph.right.beside.length ? BESIDE_X - 100 : graph.right.above.length ? ABOVE_X - 100 : 0;
  let nextLeft = null;
  graph.supersets.forEach((k) => {
    const w = size.get(k).w;
    const x = nextLeft === null ? 0 : Math.max(nextLeft + GAP + w / 2, aside + GAP + LOOK.superset.label.w / 2);
    placeDown(k, x, SUPERSET_Y);
    nextLeft = x + w / 2;
  });

  // Left: the property tree of each JSON Schema node. Each parent stands at the middle of its children. The first node's
  // tree is level with the header, and each further node stands with its tree above what is placed there already.
  const ceiling = new Map(); // the top of what stands in each level so far
  const xOf = (depth) => SCHEMA_X - LEFT_STEP * depth;
  [graph.root, ...graph.schemas.slice(1)].forEach((root, nth) => {
    const ys = new Map();
    const depths = new Map();
    let cursor = 0;
    const measureLeft = (key, depth) => {
      depths.set(key, depth);
      const children = graph.left.get(key) || [];
      children.forEach((k) => measureLeft(k, depth + 1));
      const tall = boxH(byKey.get(key).kind);
      if (!children.length) { ys.set(key, cursor + half(key).h); cursor += tall + LEFT_GAP; return; }
      ys.set(key, (ys.get(children[0]) + ys.get(children[children.length - 1])) / 2);
    };
    measureLeft(root, 0);
    const lift = ys.get(root);
    const tree = [...ys.keys()].filter((k) => k !== root);
    // One child keeps its parent's height, so a taller parent's name could touch the next branch: spread each level.
    const levels = new Map();
    for (const k of tree) { const d = depths.get(k); if (!levels.has(d)) levels.set(d, []); levels.get(d).push(k); }
    for (const level of levels.values()) {
      let floor = -Infinity;
      for (const k of level.sort((a, b) => ys.get(a) - ys.get(b))) {
        const top = ys.get(k) - half(k).h;
        if (top < floor) ys.set(k, floor + half(k).h);
        floor = ys.get(k) - half(k).h + boxH(byKey.get(k).kind) + 8;
      }
    }
    const lowOf = (k) => ys.get(k) - lift - half(k).h + boxH(byKey.get(k).kind);
    let shift = 0;
    const up = [0, 0]; // for the first level, and for the levels past it
    if (nth) {
      shift = Math.min(-SCHEMA_STEP * nth, ...[root, ...tree].filter((k) => ceiling.has(depths.get(k))).map((k) => ceiling.get(depths.get(k)) - LEFT_GAP - lowOf(k)));
    } else {
      // A tall level that would meet the sets below the superset moves up: the first level by itself, the rest together.
      const downLeft = -(size.get(graph.supersets[0]) || { w: 0 }).w / 2;
      [tree.filter((k) => depths.get(k) === 1), tree.filter((k) => depths.get(k) >= 2)].forEach((part, i) => {
        if (!part.length) return;
        const low = Math.max(...part.map(lowOf));
        const edge = Math.max(...part.map((k) => xOf(depths.get(k)))) + LOOK.property.label.w / 2 + GAP;
        if (low > SUPERSET_Y + FIRST_ROW - BUS - 20 && downLeft < edge) up[i] = low - 110;
      });
    }
    for (const k of [root, ...tree]) {
      const depth = depths.get(k);
      const y = ys.get(k) - lift + shift - (depth ? up[Math.min(depth, 2) - 1] : 0);
      put(k, xOf(depth), y);
      ceiling.set(depth, Math.min(ceiling.has(depth) ? ceiling.get(depth) : Infinity, y - half(k).h));
    }
  });
  for (const [parent, children] of graph.left) {
    const p = places.get(parent);
    if (!p) continue;
    const turn = p.x - LEFT_STEP / 2;
    for (const k of children) {
      const c = places.get(k);
      if (!c) continue;
      // Two links between the same two, as while a primary property is moved, run side by side.
      graph.edges.filter((x) => x.from === k && x.to === parent && x.tree === 'left').forEach((e, i) => routes.set(e.id, clean([[c.x + half(k).w, c.y + i * 8], [turn + i * 8, c.y + i * 8], [turn + i * 8, p.y + i * 8], [p.x - half(parent).w, p.y + i * 8]])));
    }
  }

  // The frame's own lines.
  for (const e of graph.edges.filter((x) => x.tree === 'frame')) {
    const a = places.get(e.from);
    const b = places.get(e.to);
    if (!a || !b) continue;
    if (e.type === 'IS_THE_CONCEPT_FOR' && a.x === b.x) routes.set(e.id, [[0, half(e.from).h], [0, b.y - half(e.to).h]]);
    else if (e.type === 'IS_THE_CONCEPT_FOR') routes.set(e.id, [[0, half(e.from).h], [0, b.y - 38], [b.x, b.y - 38], [b.x, b.y - half(e.to).h]]);
    else if (e.type === 'IS_THE_JSON_SCHEMA_FOR' && a.y === b.y) routes.set(e.id, [[a.x + half(e.from).w, 0], [-half(e.to).w, 0]]);
    else if (e.type === 'IS_THE_JSON_SCHEMA_FOR') routes.set(e.id, [[a.x + half(e.from).w, a.y], [-160, a.y], [-160, 14], [-half(e.to).w, 14]]);
    else if (e.type === 'IS_THE_PRIMARY_PROPERTY_FOR' && a.y === 0 && (graph.left.get(graph.root) || []).includes(e.from)) routes.set(e.id, [[a.x, -half(e.from).h], [a.x, PRIMARY_LINE_Y], [-60, PRIMARY_LINE_Y], [-60, -14], [-half(e.to).w, -14]]);
    else if (e.type === 'IS_THE_PRIMARY_PROPERTY_FOR') {
      // Beside its JSON Schema node or not, the line goes over that node, from the strip between the two.
      const over = graph.schemas.find((k) => (graph.left.get(k) || []).includes(e.from));
      if (over === undefined) continue;
      const top = places.get(over).y + PRIMARY_LINE_Y;
      const first = over === graph.root;
      const turn = first ? -60 : -140;
      const into = first ? -14 : 20;
      routes.set(e.id, clean([[a.x + half(e.from).w, a.y - 6], [-355, a.y - 6], [-355, top], [turn, top], [turn, into], [-half(e.to).w, into]]));
    }
  }

  // Right: other concepts. Those that hold this superset stand above it, the fields it supplies beside it.
  const mine = graph.supersets[0];
  const stack = (keys, x, y, turn, meet, into) => {
    let at = y;
    keys.forEach((k, i) => {
      if (i) at -= boxH(byKey.get(k).kind) + LEFT_GAP;
      put(k, x, at);
      const e = graph.edges.find((o) => !o.crossing && (into ? o.from === k && o.to === mine : o.from === mine && o.to === k));
      if (!e) return;
      const pts = clean([[x - half(k).w, at], [turn, at], [turn, meet], [half(mine).w, meet]]);
      routes.set(e.id, into ? pts : pts.reverse());
    });
  };
  if (mine) {
    stack(graph.right.above, ABOVE_X, ABOVE_Y, ABOVE_X - 100, SUPERSET_Y - 6, true);
    // With a second superset at the right, both stand high enough for the line to it to pass under them.
    stack(graph.right.beside, BESIDE_X, graph.supersets.length > 1 ? ABOVE_Y : SUPERSET_Y + 6, BESIDE_X - 100, SUPERSET_Y + 6, false);
  }

  const nodes = graph.nodes.filter((n) => places.has(n.key));
  let x1 = 0; let y1 = 0; let x2 = 0; let y2 = 0;
  for (const n of nodes) {
    const b = nodeBox(n, places.get(n.key));
    x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h);
  }
  return { nodes, places, routes, kinds: new Map(nodes.map((n) => [n.key, n.kind])), bounds: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } };
}

// ── a line ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Where a straight line from the middle of a node toward (dx, dy) leaves its shape. */
function rim(kind, p, dx, dy) {
  const { shape, w, h } = LOOK[kind];
  const far = Math.hypot(dx, dy) || 1;
  let t;
  if (shape === 'round') t = w / 2 / far;
  else if (shape === 'diamond') t = 1 / ((Math.abs(dx) / (w / 2) + Math.abs(dy) / (h / 2)) || 1);
  else t = Math.min(dx ? w / 2 / Math.abs(dx) : Infinity, dy ? h / 2 / Math.abs(dy) : Infinity);
  return [p.x + dx * Math.min(t, 1), p.y + dy * Math.min(t, 1)];
}

function linePoints(edge, layout, places) {
  const a = places.get(edge.from);
  const b = places.get(edge.to);
  const rest = layout.routes.get(edge.id);
  const still = (k) => { const p = places.get(k); const q = layout.places.get(k); return p.x === q.x && p.y === q.y; };
  if (rest && still(edge.from) && still(edge.to)) return rest;
  const ka = layout.kinds.get(edge.from);
  const kb = layout.kinds.get(edge.to);
  // Straight up or down between two nodes of one column, a line would lie on another: it goes round at the right.
  if (edge.crossing && Math.abs(a.x - b.x) < 30) {
    const turn = Math.max(a.x, b.x) + (Math.min(LOOK[ka].w, LOOK[kb].w) > 30 ? 180 : 60);
    return [[a.x + LOOK[ka].w / 2, a.y], [turn, a.y], [turn, b.y], [b.x + LOOK[kb].w / 2, b.y]];
  }
  if (!edge.crossing && edge.tree === 'down' && b.y - a.y > 70) {
    const mid = b.y - BUS;
    return clean([[a.x, a.y + LOOK[ka].h / 2], [a.x, mid], [b.x, mid], [b.x, b.y - LOOK[kb].h / 2]]);
  }
  if (!edge.crossing && edge.type === 'IS_ATOMIZED_INTO' && a.x - b.x > 70) {
    const mid = b.x + LEFT_STEP / 2;
    return clean([[a.x - LOOK[ka].w / 2, a.y], [mid, a.y], [mid, b.y], [b.x + LOOK[kb].w / 2, b.y]]);
  }
  if (!edge.crossing && edge.tree === 'left' && b.x - a.x > 70) {
    const mid = (a.x + b.x) / 2;
    return clean([[a.x + LOOK[ka].w / 2, a.y], [mid, a.y], [mid, b.y], [b.x - LOOK[kb].w / 2, b.y]]);
  }
  return [rim(ka, a, b.x - a.x, b.y - a.y), rim(kb, b, a.x - b.x, a.y - b.y)];
}

// ── the view ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const PAD = 20;
const GROUND = 240; // px of the layout round the drawing
const FRAME = { x: -345, w: 465, y: -90 }; // the header, the superset and the JSON Schema node with their names
const READABLE = 0.65;
const WHOLE = 0.75;
const SMALLEST = 0.5; // on a narrow screen, so that what a focus holds shows together

function fitView(layout, box) {
  const b = layout.bounds;
  const zoom = Math.min(1, Math.max(1, box.w - PAD * 2) / b.w, Math.max(1, box.h - PAD * 2) / b.h);
  return { zoom, x: b.x + b.w / 2 - box.w / zoom / 2, y: b.y + b.h / 2 - box.h / zoom / 2 };
}

function revealView(rects, box) {
  const room = { w: Math.max(1, box.w - PAD * 2), h: Math.max(1, box.h - PAD * 2) };
  const scaleOf = (r) => Math.min(1, room.w / r.w, room.h / r.h);
  const r = rects.find((x) => scaleOf(x) >= SMALLEST) || rects[rects.length - 1];
  const zoom = Math.max(SMALLEST, scaleOf(r));
  const [w, h] = [room.w / zoom, room.h / zoom];
  const pad = PAD / zoom;
  return { zoom, x: (r.w > w ? r.x + r.w - w : r.x + (r.w - w) / 2) - pad, y: (r.h > h ? r.y : r.y + (r.h - h) / 2) - pad };
}

/** How much of a box's width is on screen, from its left edge, when the page is wider than its window. The box's own
 *  margin is kept at the right too. A box that is out of sight is taken whole. */
function seenWidth({ width, left, window: across }) {
  const seen = across - left * 2;
  return seen > 0 && left + width > across ? Math.min(width, seen) : width;
}

/** Where the view on a layout's focus starts at a scale: all of it in the middle when it fits, else its right end near the
 *  box's. Up and down it stays within the drawing, so no room is left empty while part of the drawing is cut. */
function focusAt({ focus, bounds }, box, zoom) {
  const across = box.w / zoom;
  const down = box.h / zoom;
  const beside = Math.max(0, Math.min(PAD * 4, (across - (focus.x2 - focus.x1)) / 2)); // room for the names round the right end
  const end = focus.x2 + beside;
  const [low, high] = [bounds.y - PAD, bounds.y + bounds.h + PAD - down];
  return { x: end - focus.far <= across ? (focus.far + end - across) / 2 : end - across, y: Math.max(low, Math.min(high, focus.y - down / 2)) };
}

/** The ground a drawing stands on at a scale: the drawing with GROUND px round it to drag a node into, and enough for the
 *  box to scroll to where fitView and openingView start. `full` is the box's own width, `w` the part on screen. */
function groundOf(layout, box, zoom) {
  const b = layout.bounds;
  const across = box.w / zoom;
  const down = box.h / zoom;
  const span = (low, size, starts, whole) => {
    const from = Math.min(low - GROUND, ...starts);
    // Rounded up, or the last fraction of a pixel of the view it starts on is out of reach.
    return [from, Math.ceil(Math.max(low + size + GROUND, ...starts.map((s) => s + whole)) - from)];
  };
  const middle = { x: b.x + b.w / 2 - across / 2, y: b.y + b.h / 2 - down / 2 };
  const start = layout.whole ? middle : layout.focus ? focusAt(layout, box, zoom) : { x: FRAME.x + FRAME.w / 2 - across / 2, y: FRAME.y - PAD };
  const [x, w] = span(b.x, b.w, [middle.x, start.x], (box.full || box.w) / zoom);
  const [y, h] = span(b.y, b.h, [middle.y, start.y], down);
  return { x, y, w, h };
}

function openingView(layout, box) {
  const fit = fitView(layout, box);
  if (layout.whole || fit.zoom >= WHOLE) return { ...fit, whole: true };
  if (layout.focus) {
    const { x1, x2, far } = layout.focus;
    const least = Math.max(SMALLEST, Math.min(READABLE, (box.w - PAD / 2) / (x2 - x1)));
    const zoom = Math.max(least, Math.min(0.9, box.w / (x2 - far + PAD * 4)));
    return { zoom, ...focusAt(layout, box, zoom), whole: false };
  }
  const zoom = Math.max(READABLE, Math.min(0.9, box.w / FRAME.w));
  return { zoom, x: FRAME.x + FRAME.w / 2 - box.w / zoom / 2, y: FRAME.y - PAD, whole: false };
}

function kindsDrawn(graph) {
  const drawn = new Set(graph.nodes.map((n) => n.kind));
  return KINDS.filter((k) => drawn.has(k));
}

module.exports = {
  GRAPHICAL_WORDS, buildConceptGraph, layoutConceptGraph, linePoints, openingView, fitView, revealView, seenWidth, groundOf,
  sizeOf, shapeOf, labelOf, shapeBox, nodeBox, kindsDrawn,
};
