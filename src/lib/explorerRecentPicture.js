/**
 * The Recent page's picture: which nodes and lines an activity draws, and where. No randomness and no measuring, so one
 * activity always gives one picture.
 *
 *   partsOf(effects, known)   → { nodes, links }
 *       nodes  [{ key, name, concept: boolean, look: 'new' | 'changed' | 'there' | 'deleted', in: [concept or set keys] }]
 *       links  [{ from, to, type, member: boolean, status: 'added' | 'removed' | 'there' }], member for a line that says
 *              a node belongs to a concept: type is '' for an element, and IS_A_SUPERSET_OF for a set
 *     known: { nameOf(key), isConcept(key), typeConcept, around: Map(key → { concepts: [key], links: [{ from, type, to }] }),
 *              held: { concepts: [key], elements: [{ key, concept }], links } | null }. held is what an install or an import holds
 *   layout(parts, { cap })    → { width, height, nodes, lines, hidden }: each node with x, y, w, h; each line with its path d
 *                             opts.say(link) → the words of a line; with them, the columns stand far enough apart.
 *                             opts.snug → as narrow as the words allow, for a card the roomy one is too wide for
 *   labelsOf(picture, picked) → { labels: [{ x, y, w, h, text, line }], unnamed }, the words that have room on their lines:
 *                             never over a card, another label or a line of another kind, and unnamed the lines left without.
 *                             Three or more lines of one kind that meet in a node share one. With a node picked, its
 *                             lines alone, which may cross each other's words
 *   relatedTo(lines, key)     the keys at the other end of a node's lines, with itself
 *
 * A concept is the head of a column, and its elements stand under it, joined by a dotted rail at the column's left edge.
 * A long column goes on in the next. Nodes with no concept in the picture stand in columns of their own. Every other line
 * runs in the space between columns, as a curve, and, past a column in its way, in the space between rows: never over a
 * card. Lines at one side of a node leave it apart from each other, in the order of where they go.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerRecentPicture` alias in ui/vite.config.js.
 */

'use strict';

const CAP = 30;
const CARD = { w: 156, h: 40 };
const INDENT = 20;
const RAIL = 10;
const COLUMN = CARD.w + INDENT;
const ROW = 66;
const BETWEEN = 72;
const EDGE = 40;
const TOP = 32;
const ROWS = 7; // under a column's head, before it goes on in the next
const BEND = 10;
const PORT = 9; // between two lines at one side of a node
// A line's words: 12px text, whose width is reckoned, not measured, on the wide side.
const LABEL = { h: 18, letter: 6.4, pad: 12, most: 250, room: 48 };
const SNUG = { edge: 20, room: 26, between: 56 };
const SHARED = 3;
const SET = 'IS_A_SUPERSET_OF';

function partsOf(effects, known) {
  const nodes = new Map();
  const links = new Map();
  const put = (key, look, extra = {}) => {
    if (!key || nodes.has(key)) return nodes.get(key);
    nodes.set(key, { key, name: known.nameOf(key), concept: extra.concept === undefined ? known.isConcept(key) : extra.concept, look, in: [] });
    return nodes.get(key);
  };
  const line = (from, to, type, member, status) => {
    const id = `${from} ${type} ${to}`;
    if (!links.has(id)) links.set(id, { from, to, type, member, status });
  };
  const belongs = (concept, key, status, type = '') => {
    if (!concept || concept === key) return;
    put(concept, 'there');
    if (status !== 'removed') nodes.get(key).in.push(concept);
    line(concept, key, type, true, status);
  };

  if (known.held) {
    const { concepts, elements, links: held } = known.held;
    concepts.forEach((k) => put(k, 'new', { concept: true }));
    elements.forEach(({ key, concept }) => { put(key, 'new', { concept: false }); belongs(concept, key, 'added'); });
    held.filter((l) => nodes.has(l.from) && nodes.has(l.to)).forEach((l) => line(l.from, l.to, l.type, false, 'added'));
    return { nodes: [...nodes.values()], links: [...links.values()] };
  }

  const all = [...effects.made.values()];
  const some = all.filter((m) => !(m.what === 'element' && m.concept && m.concept === known.typeConcept));
  // New relationship types name lines, so they are drawn only when they are all there is.
  const made = some.length || effects.changed.size || effects.links.length ? some : all;
  made.filter((m) => m.what === 'concept').forEach((m) => put(m.key, 'new', { concept: true }));
  made.filter((m) => m.what !== 'concept').forEach((m) => put(m.key, 'new', { concept: false }));
  effects.changed.forEach((c) => put(c.key, 'changed'));
  effects.deleted.forEach((d) => put(d.key, 'deleted', { concept: d.what === 'concept' }));
  // A set straight under a concept stands in its column; one under another set is joined to it by a line that says so.
  made.filter((m) => m.what === 'set').forEach((m) => {
    if (m.concept) belongs(m.concept, m.key, 'added', SET);
    else if (m.parent) { put(m.parent, 'there'); line(m.parent, m.key, SET, false, 'added'); }
  });
  effects.members.filter((m) => nodes.has(m.node)).forEach((m) => belongs(m.concept, m.node, m.status));
  const look = (key) => (effects.fresh.has(key) ? 'new' : 'there');
  effects.links.forEach((l) => { put(l.from, look(l.from)); put(l.to, look(l.to)); line(l.from, l.to, l.type, false, l.status); });
  effects.changed.forEach((c) => {
    const near = known.around.get(c.key);
    if (!near) return;
    near.concepts.forEach((k) => { if (!nodes.get(c.key).in.includes(k)) belongs(k, c.key, 'there'); });
    near.links.forEach((l) => { put(l.from, 'there'); put(l.to, 'there'); line(l.from, l.to, l.type, false, 'there'); });
  });
  return { nodes: [...nodes.values()], links: [...links.values()] };
}

/** The nodes to draw when there are more than `cap`: new concepts, then those with most lines, what changed before
 *  what was there. */
function chosen(nodes, links, cap) {
  if (nodes.length <= cap) return nodes;
  const lines = new Map();
  for (const l of links) for (const k of [l.from, l.to]) lines.set(k, (lines.get(k) || 0) + 1);
  const first = (n) => (n.concept && n.look === 'new' ? 0 : 1);
  const old = (n) => (n.look === 'there' ? 1 : 0);
  const best = nodes.map((n, i) => [n, i]).sort(([a, i], [b, j]) => first(a) - first(b) || (lines.get(b.key) || 0) - (lines.get(a.key) || 0) || old(a) - old(b) || i - j);
  const keep = new Set(best.slice(0, cap).map(([n]) => n.key));
  return nodes.filter((n) => keep.has(n.key));
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** The order of the columns in which linked ones stand close. Every order is tried up to six; past that each goes where it costs least. */
function arranged(blocks, pairs) {
  const cost = (list) => {
    const at = new Map();
    let x = 0;
    for (const b of list) { at.set(b, x); x += b.columns; }
    // Between two orders as short, the one whose lines run left to right, as their words do.
    return pairs.reduce((sum, [a, b]) => (at.has(a) && at.has(b) ? sum + Math.abs(at.get(a) - at.get(b)) + (at.get(a) > at.get(b) ? 0.01 : 0) : sum), 0);
  };
  let best = blocks;
  let least = cost(blocks);
  const consider = (list) => { const c = cost(list); if (c < least) { least = c; best = list; } };
  if (blocks.length <= 6) {
    const walk = (head, rest) => (rest.length ? rest.forEach((b, i) => walk([...head, b], [...rest.slice(0, i), ...rest.slice(i + 1)])) : consider(head));
    walk([], blocks);
    return best;
  }
  let list = [];
  for (const b of blocks) {
    let [here, low] = [null, Infinity];
    for (let i = list.length; i >= 0; i -= 1) {
      const next = [...list.slice(0, i), b, ...list.slice(i)];
      const c = cost(next);
      if (c < low) [here, low] = [next, c];
    }
    list = here;
  }
  consider(list);
  return best;
}

/** A path through points of right angles, its corners rounded. */
function rounded(points) {
  const p = points.filter(([x, y], i) => !i || x !== points[i - 1][0] || y !== points[i - 1][1]);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i += 1) {
    const [[ax, ay], [x, y], [bx, by]] = [p[i - 1], p[i], p[i + 1]];
    const [la, lb] = [Math.hypot(x - ax, y - ay), Math.hypot(bx - x, by - y)];
    const r = Math.min(BEND, la / 2, lb / 2);
    d += ` L${x - ((x - ax) / la) * r} ${y - ((y - ay) / la) * r} Q${x} ${y} ${x + ((bx - x) / lb) * r} ${y + ((by - y) / lb) * r}`;
  }
  const end = p[p.length - 1];
  return `${d} L${end[0]} ${end[1]}`;
}

const labelWidth = (text) => Math.min(LABEL.most, Math.ceil(text.length * LABEL.letter) + LABEL.pad);

function layout({ nodes: allNodes, links: allLinks }, { cap = CAP, say = null, snug = false } = {}) {
  const [edge, room, between] = snug ? [SNUG.edge, SNUG.room, SNUG.between] : [EDGE, LABEL.room, BETWEEN];
  const nodes = chosen(allNodes, allLinks, cap).map((n) => ({ ...n }));
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const links = allLinks.filter((l) => byKey.has(l.from) && byKey.has(l.to));
  const order = new Map(nodes.map((n, i) => [n.key, i]));

  // Columns: each node under the first of its concepts that is drawn.
  const parentOf = new Map();
  for (const n of nodes) {
    const p = n.concept ? null : n.in.find((k) => byKey.has(k) && byKey.get(k).concept);
    if (p) parentOf.set(n.key, p);
  }
  const under = new Map();
  for (const n of nodes) if (parentOf.has(n.key)) under.set(parentOf.get(n.key), [...(under.get(parentOf.get(n.key)) || []), n]);
  const blocks = nodes.filter((n) => under.has(n.key)).map((head) => ({ head, members: under.get(head.key), columns: Math.ceil(under.get(head.key).length / ROWS) }));
  const loose = (list) => { for (let i = 0; i < list.length; i += ROWS) blocks.push({ head: null, members: list.slice(i, i + ROWS), columns: 1 }); };
  const alone = nodes.filter((n) => !under.has(n.key) && !parentOf.has(n.key));
  loose(alone.filter((n) => n.concept));
  loose(alone.filter((n) => !n.concept));

  const blockOf = new Map();
  for (const b of blocks) for (const n of b.head ? [b.head, ...b.members] : b.members) blockOf.set(n.key, b);
  const pairs = links.map((l) => [blockOf.get(l.from), blockOf.get(l.to)]).filter(([a, b]) => a !== b);
  const placed = arranged(blocks, pairs);

  // Rows: each column's members near the rows they are linked to, a few times over.
  const near = new Map(nodes.map((n) => [n.key, []]));
  for (const l of links) if (!l.member) { near.get(l.from).push(l.to); near.get(l.to).push(l.from); }
  const row = new Map();
  const seat = (b) => b.members.forEach((n, i) => row.set(n.key, (i % ROWS) + (b.head ? 1 : 0)));
  for (const b of placed) { if (b.head) row.set(b.head.key, 0); seat(b); }
  for (let turn = 0; turn < 4; turn += 1) {
    for (const b of placed) {
      const pull = new Map(b.members.map((n) => {
        const rows = near.get(n.key).filter((k) => blockOf.get(k) !== b).map((k) => row.get(k));
        return [n.key, rows.length ? mean(rows) : Infinity];
      }));
      b.members = [...b.members].sort((x, y) => (pull.get(x.key) === pull.get(y.key) ? order.get(x.key) - order.get(y.key) : pull.get(x.key) - pull.get(y.key)));
      seat(b);
    }
  }

  let column = 0;
  let rows = 0;
  const yOf = (r) => TOP + r * ROW;
  for (const b of placed) {
    const set = (n, c, r, indent) => {
      rows = Math.max(rows, r + 1);
      Object.assign(n, { column: c, row: r, indent, y: yOf(r), w: COLUMN - indent, h: CARD.h });
    };
    if (b.head) set(b.head, column, 0, 0);
    b.members.forEach((n, i) => set(n, column + Math.floor(i / ROWS), row.get(n.key), b.head ? INDENT : 0));
    column += b.columns;
  }

  // The space after each column: as wide as the words on the lines in it ask for.
  const railed = (l) => l.member && l.status !== 'removed' && parentOf.get(l.to) === l.from;
  const after = Array.from({ length: column }, () => between);
  const turns = new Set(); // columns with a line between two of their own
  for (const l of links) {
    if (railed(l)) continue;
    const [a, b] = [byKey.get(l.from).column, byKey.get(l.to).column].sort((p, q) => p - q);
    if (a === b) turns.add(a);
    if (say && b - a < 2) after[a] = Math.max(after[a], labelWidth(say(l)) + room);
  }
  if (column && !turns.has(column - 1)) after[column - 1] = edge;
  const starts = [edge];
  after.forEach((space) => starts.push(starts[starts.length - 1] + COLUMN + space));
  const xOf = (c) => starts[c];
  nodes.forEach((n) => { n.x = xOf(n.column) + n.indent; });

  // Lines. Those that share a space between columns or rows stand a few pixels apart in it.
  const lanes = new Map();
  const lane = (id, step, most) => {
    const n = lanes.get(id) || 0;
    lanes.set(id, n + 1);
    const i = n % (2 * most + 1);
    return (i % 2 ? 1 : -1) * Math.ceil(i / 2) * step;
  };
  const middle = (n) => n.y + n.h / 2;
  const ends = (l) => { // the one on the left first; in one column, the upper one
    const [from, to] = [byKey.get(l.from), byKey.get(l.to)];
    return from.column < to.column || (from.column === to.column && from.row <= to.row) ? [from, to] : [to, from];
  };
  const sides = new Map(); // a node's side → its lines, and where each goes
  const sideOf = (n, right) => `${right ? 'r' : 'l'}${n.key}`;
  for (const l of links) {
    if (railed(l)) continue;
    const [a, b] = ends(l);
    for (const [id, to] of [[sideOf(a, true), b], [sideOf(b, a.column === b.column), a]]) sides.set(id, [...(sides.get(id) || []), { l, to }]);
  }
  const portOf = new Map();
  for (const [id, list] of sides) {
    const step = Math.min(PORT, (CARD.h - 12) / list.length);
    [...list].sort((p, q) => p.to.y - q.to.y || p.to.x - q.to.x).forEach(({ l }, i) => portOf.set(`${id} ${links.indexOf(l)}`, (i - (list.length - 1) / 2) * step));
  }
  const route = (l) => {
    const [a, b] = ends(l);
    const at = (n, right) => middle(n) + portOf.get(`${sideOf(n, right)} ${links.indexOf(l)}`);
    const [ya, yb] = [at(a, true), at(b, a.column === b.column)];
    const right = a.x + a.w;
    const forth = a.key === l.from;
    if (b.column === a.column + 1) {
      const mid = (right + b.x) / 2;
      return forth ? `M${right} ${ya} C${mid} ${ya} ${mid} ${yb} ${b.x} ${yb}` : `M${b.x} ${yb} C${mid} ${yb} ${mid} ${ya} ${right} ${ya}`;
    }
    let points;
    if (a.column === b.column) {
      const out = right + after[a.column] / 2 + lane(`c${a.column}`, 6, 4);
      points = [[right, ya], [out, ya], [out, yb], [b.x + b.w, yb]];
    } else {
      const first = right + after[a.column] / 2 + lane(`c${a.column}`, 6, 4);
      const gap = b.row > a.row ? a.row + 1 : a.row; // the space between rows on b's side of a, or above it
      const y = yOf(gap) - (ROW - CARD.h) / 2 + lane(`r${gap}`, 5, 2);
      const last = xOf(b.column) - after[b.column - 1] / 2 + lane(`c${b.column - 1}`, 6, 4);
      points = [[right, ya], [first, ya], [first, y], [last, y], [last, yb], [b.x, yb]];
    }
    return rounded(forth ? points : points.reverse());
  };
  const lines = links.map((l) => {
    const [from, to] = [byKey.get(l.from), byKey.get(l.to)];
    if (!railed(l)) return { ...l, d: route(l), text: say ? say(l) : null };
    const [x, bottom] = [xOf(to.column) + RAIL, from.y + from.h];
    const start = from.x + RAIL;
    const bend = bottom + (ROW - CARD.h) / 2;
    return { ...l, d: rounded([[start, bottom], ...(start === x ? [] : [[start, bend], [x, bend]]), [x, middle(to)], [to.x, middle(to)]]) };
  });

  return {
    width: column ? xOf(column) : 0,
    height: rows ? yOf(rows) - (ROW - CARD.h) + TOP / 2 : 0,
    nodes,
    lines,
    hidden: allNodes.length - nodes.length,
  };
}

function relatedTo(lines, key) {
  const out = new Set([key]);
  for (const l of lines) { if (l.from === key) out.add(l.to); if (l.to === key) out.add(l.from); }
  return out;
}

/** Points along one of layout()'s paths, about `step` apart. */
function along(d, step = 4) {
  const out = [];
  let at = null;
  for (const [, op, rest] of d.matchAll(/([MLQC])([^MLQC]*)/g)) {
    const n = rest.trim().split(/\s+/).map(Number);
    if (op === 'M') { at = n; out.push(at); continue; }
    const through = [at];
    for (let i = 0; i < n.length; i += 2) through.push([n[i], n[i + 1]]);
    const long = through.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - through[i][0], p[1] - through[i][1]), 0);
    const parts = Math.max(1, Math.ceil(long / step));
    for (let s = 1; s <= parts; s += 1) {
      let p = through;
      while (p.length > 1) p = p.slice(1).map((q, i) => [p[i][0] + (q[0] - p[i][0]) * (s / parts), p[i][1] + (q[1] - p[i][1]) * (s / parts)]);
      out.push(p[0]);
    }
    at = through[through.length - 1];
  }
  return out;
}

// Where on its line the words are tried: from the middle outwards.
const PLACES = Array.from({ length: 41 }, (_, i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.02);

function labelsOf(picture, picked = null) {
  const lines = picture.lines.map((line) => ({ line, points: along(line.d) })).filter(({ line }) => !picked || line.from === picked || line.to === picked);
  const named = lines.filter(({ line }) => line.text);
  const bundles = new Map();
  const meet = ({ line }, end) => named.filter(({ line: l }) => l.text === line.text && l[end] === line[end]).length >= SHARED;
  for (const l of named) {
    const id = meet(l, 'to') ? `to ${l.line.to} ${l.line.text}` : meet(l, 'from') ? `from ${l.line.from} ${l.line.text}` : l;
    bundles.set(id, [...(bundles.get(id) || []), l]);
  }
  const labels = [];
  const clear = (box, other, by) => box.x - by >= other.x + other.w || other.x >= box.x + box.w + by || box.y - by >= other.y + other.h || other.y >= box.y + box.h + by;
  const fits = (box, text, strict) => box.x >= 0 && box.y >= 0 && box.x + box.w <= picture.width && box.y + box.h <= picture.height
    && picture.nodes.every((n) => clear(box, n, 3)) && labels.every((l) => clear(box, l, 3))
    && (!strict || lines.every((o) => o.line.text === text || o.points.every(([x, y]) => x < box.x - 2 || x > box.x + box.w + 2 || y < box.y - 2 || y > box.y + box.h + 2)));
  let unnamed = 0;
  for (const mates of bundles.values()) {
    const inner = [...mates.slice(Math.floor(mates.length / 2)), ...mates.slice(0, Math.floor(mates.length / 2))];
    let found = null;
    // On the line, or a little above or below its middle, still over it. A picked node's words may cross its other lines.
    const tries = [0, -5, 5].map((beside) => [true, beside]);
    for (const [strict, beside] of picked ? [...tries, ...[0, -5, 5, -9, 9].map((beside) => [false, beside])] : tries) {
      for (const { line, points } of inner) {
        for (const p of PLACES) {
          const [x, y] = points[Math.round((points.length - 1) * p)];
          const w = labelWidth(line.text);
          const box = { x: x - w / 2, y: y - LABEL.h / 2 + beside, w, h: LABEL.h };
          if (!found && fits(box, line.text, strict)) found = { ...box, text: line.text, line };
        }
      }
    }
    if (found) labels.push(found); else unnamed += mates.length;
  }
  return { labels, unnamed };
}

module.exports = { CAP, partsOf, layout, labelsOf, relatedTo };
