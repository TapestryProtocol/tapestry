'use strict';
/**
 * The picture "Concept headers only" (tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 4). One card for each concept header in view, and three kinds of
 * line between them: SUBSUMES (solid, running down), HAS_INSTANCE (dotted, running down) and PROVIDES_VALUES_FOR
 * (dashed, running sideways). It takes graph concept-integration's answer, `concepts` in name order and `lines` in the
 * answer's order, and gives what the pieces under ui/src/pages/explorer/ draw. It ports the design guide's entries
 * "Count on a card" and "Concept headers only" (product-team/guides/tapestry-explorer-design-guide.md).
 *
 *   foldHubs(concepts, lines)                         { counts, drawn, own }: the hubs that fold into counts
 *   layoutHeadersPicture({ concepts, lines, folds })  { width, height, cards, lines, band }: cards, groups, families,
 *                                                     gutters and lanes, the routed lines, the band
 *   placeTargets(lines, layout)                       one 44 by 44 target on each line, in the lines' order
 *   lightOf({ selection, folds, layout })             what a selection lights, keeps and tints; null for none
 *   fitScale(hostWidth, boxWidth)                     the scale of "Fit all"
 *   tabOrder({ concepts, folds, layout })             the stops Tab moves through
 *
 * Pure and deterministic. Every card's place depends on the answer alone, never on the filter, the selection or the
 * kinds pressed, which change only looks. Plain CommonJS with no require and no import: vite bundles it for the UI
 * (@tapestry/explorerHeadersPicture) and the Node tests require it.
 */

const TYPES = ['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR'];
const VALUES = 'PROVIDES_VALUES_FOR';
const DASH = { SUBSUMES: '', HAS_INSTANCE: '2 4', PROVIDES_VALUES_FOR: '6 6' };

const CARD_W = 312;        // a node card
const CARD_H = 72;         // with no row of counts or buttons
const ROW_H = 36;          // a count, or an own-line button
const NAMES_H = 32;        // the line of names under a count, which may run to two lines
const GUT = 96;            // a gutter between two columns or two rows of cells
const EDGE = 48;           // the gutters at a group's edges; the band's margins and spacing
const LANE = 16;           // lanes in a gutter
const GROUP_GAP = 48;      // between two groups, beyond the gutters at their edges
const BAND_COLS = 5;
const BAND_CARDS = 72;     // the band's cards start this far under its rule
const TARGET = 44;
const HEAD_LEN = 10;       // the filled head, on the last segment
const HEAD_HALF = 5;

const typeOrder = (a, b) => TYPES.indexOf(a) - TYPES.indexOf(b);

/** The answer's name order as a comparison of keys. */
function nameOrderOf(concepts) {
  const rank = new Map((concepts || []).map((c, i) => [c.tapestryKey, i]));
  return { rank, byName: (a, b) => rank.get(a) - rank.get(b) };
}

// ── hubs fold (PRD D65, D71, D73) ────────────────────────────────────────────────────────────────────────────────────

/** Every concept under (leaving) or over (arriving) one concept at any depth, through the SUBSUMES lines. */
function reachThroughSubsumes(lines, from, dir) {
  const next = new Map();
  for (const l of lines) {
    if (l.type !== 'SUBSUMES' || l.from === l.to) continue;
    const [a, b] = dir === 'leaving' ? [l.from, l.to] : [l.to, l.from];
    if (!next.has(a)) next.set(a, []);
    next.get(a).push(b);
  }
  const seen = new Set();
  const todo = [from];
  while (todo.length) for (const b of next.get(todo.pop()) || []) if (!seen.has(b)) { seen.add(b); todo.push(b); }
  return seen;
}

/**
 * The lines of one kind that leave one concept, or that arrive at one concept, fold into a count on its card when they
 * number more than a quarter of the concepts in view and at least 10. Both ends look at every line; a line to itself
 * counts for neither, and a line that either end folds is not drawn.
 *
 *   counts  { concept, type, dir: 'leaving'|'arriving', n, stands, leftOut }, in the name order of their cards, then
 *           leaving before arriving, then by kind. stands: the keys of the cards it stands for, in name order.
 *           leftOut: the keys in view it leaves out, in name order (SUBSUMES: not under, or not over, the concept at
 *           any depth; the other kinds: no such line), [] for none, null for more than 5 (no line of names).
 *   drawn   the lines no count folds and that do not run to their own concept, in the answer's order.
 *   own     { concept, type, properties, line } for each line from a concept to itself, in name order, then by kind.
 */
function foldHubs(concepts, lines) {
  const keys = (concepts || []).map((c) => c.tapestryKey);
  const { rank, byName } = nameOrderOf(concepts);
  const inView = (lines || []).filter((l) => rank.has(l.from) && rank.has(l.to));
  const ends = new Map();
  const end = (type, dir, concept, l) => {
    const k = `${type} ${dir} ${concept}`;
    if (!ends.has(k)) ends.set(k, { type, dir, concept, lines: [] });
    ends.get(k).lines.push(l);
  };
  for (const l of inView) {
    if (l.from === l.to) continue;
    end(l.type, 'leaving', l.from, l);
    end(l.type, 'arriving', l.to, l);
  }
  const hubs = [...ends.values()].filter((e) => e.lines.length > keys.length / 4 && e.lines.length >= 10);
  const folded = new Set(hubs.flatMap((h) => h.lines));
  const counts = hubs.map((h) => {
    const stands = h.lines.map((l) => (h.dir === 'leaving' ? l.to : l.from)).sort(byName);
    const reached = h.type === 'SUBSUMES' ? reachThroughSubsumes(inView, h.concept, h.dir) : new Set(stands);
    const left = keys.filter((k) => k !== h.concept && !reached.has(k));
    return { concept: h.concept, type: h.type, dir: h.dir, n: h.lines.length, stands, leftOut: left.length > 5 ? null : left };
  }).sort((a, b) => byName(a.concept, b.concept) || (a.dir === b.dir ? 0 : a.dir === 'leaving' ? -1 : 1) || typeOrder(a.type, b.type));
  const drawn = inView.filter((l) => l.from !== l.to && !folded.has(l));
  const own = inView.filter((l) => l.from === l.to)
    .map((l) => ({ concept: l.from, type: l.type, properties: l.properties || 0, line: l }))
    .sort((a, b) => byName(a.concept, b.concept) || typeOrder(a.type, b.type));
  return { counts, drawn, own };
}

// ── the layout ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Cards that the drawn lines join, directly or through other cards, form a group; the rest stand in the band. */
function components(keys, drawn) {
  const up = new Map(keys.map((k) => [k, k]));
  const root = (k) => {
    let r = k;
    while (up.get(r) !== r) r = up.get(r);
    while (up.get(k) !== r) { const n = up.get(k); up.set(k, r); k = n; }
    return r;
  };
  for (const l of drawn) up.set(root(l.from), root(l.to));
  const touched = new Set(drawn.flatMap((l) => [l.from, l.to]));
  const groups = new Map();
  for (const k of keys) {
    if (!touched.has(k)) continue;
    const r = root(k);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(k);
  }
  return { groups: [...groups.values()], lonely: keys.filter((k) => !touched.has(k)) };
}

/** Depth first in name order, an edge that closes a loop is dropped. */
function acyclic(nodes, edges, byName) {
  const adj = new Map(nodes.map((n) => [n, []]));
  for (const e of edges) adj.get(e[0]).push(e);
  const state = new Map();
  const keep = [];
  const visit = (n) => {
    state.set(n, 1);
    for (const e of adj.get(n).sort((x, y) => byName(x[1], y[1]))) {
      if (state.get(e[1]) === 1) continue;
      keep.push(e);
      if (!state.has(e[1])) visit(e[1]);
    }
    state.set(n, 2);
  };
  for (const n of [...nodes].sort(byName)) if (!state.has(n)) visit(n);
  return keep;
}

/** The longest path into each node of an acyclic graph. */
function longest(nodes, edges) {
  const into = new Map(nodes.map((n) => [n, []]));
  for (const [a, b] of edges) into.get(b).push(a);
  const memo = new Map();
  const r = (n) => {
    if (!memo.has(n)) memo.set(n, into.get(n).length ? Math.max(...into.get(n).map((a) => r(a) + 1)) : 0);
    return memo.get(n);
  };
  return new Map(nodes.map((n) => [n, r(n)]));
}

const uniquePairs = (list) => {
  const seen = new Map();
  for (const [a, b] of list) if (a !== b) seen.set(`${a} ${b}`, [a, b]);
  return [...seen.values()];
};

/**
 * One group on a grid of cells: gc (grid column), gr (grid row). A card hangs under its first parent in name order,
 * by SUBSUMES before HAS_INSTANCE, and each family is a tidy tree. A family that provides values for another, or holds
 * a card that another family's card hangs under, stands to its left; families in one column stack, the one holding a
 * count first, then the larger. Every card stands below each card over it by a drawn vertical line.
 */
function placeGroup(nodes, lines, hubSet, byName) {
  // A class thread that loops can make two concepts each subsume the other: placement keeps the vertical lines that
  // close no loop, and the routing still draws every line.
  const vertical = lines.filter((l) => l.type !== VALUES);
  const kept = new Set(acyclic(nodes, vertical.map((l) => [l.from, l.to]), byName).map(([a, b]) => `${a} ${b}`));
  const V = vertical.filter((l) => kept.has(`${l.from} ${l.to}`));
  const parent = new Map();
  for (const type of ['SUBSUMES', 'HAS_INSTANCE']) {
    for (const l of V.filter((v) => v.type === type).sort((a, b) => byName(a.from, b.from))) if (!parent.has(l.to)) parent.set(l.to, l.from);
  }
  const kids = new Map(nodes.map((n) => [n, []]));
  for (const [c, p] of parent) kids.get(p).push(c);
  for (const n of nodes) kids.get(n).sort(byName);
  const roots = nodes.filter((n) => !parent.has(n)).sort(byName);
  const famOf = new Map();
  const mark = (n, r) => { famOf.set(n, r); for (const c of kids.get(n)) mark(c, r); };
  for (const r of roots) mark(r, r);
  const widths = new Map();
  const width = (n) => {
    if (!widths.has(n)) widths.set(n, kids.get(n).length ? kids.get(n).reduce((s, c) => s + width(c), 0) : 1);
    return widths.get(n);
  };
  const depths = new Map();
  const depth = (n) => {
    if (!depths.has(n)) depths.set(n, 1 + Math.max(0, ...kids.get(n).map(depth)));
    return depths.get(n);
  };
  const holdsCount = (r) => {
    const walk = (n) => hubSet.has(n) || kids.get(n).some(walk);
    return walk(r) ? 1 : 0;
  };
  const famV = uniquePairs(V.map((l) => [famOf.get(l.from), famOf.get(l.to)]));
  const famP = lines.filter((l) => l.type === VALUES).map((l) => [famOf.get(l.from), famOf.get(l.to)]);
  const column = longest(roots, acyclic(roots, uniquePairs([...famV, ...famP]), byName));
  const cols = new Map();
  for (const r of roots) {
    if (!cols.has(column.get(r))) cols.set(column.get(r), []);
    cols.get(column.get(r)).push(r);
  }
  const ncol = Math.max(...cols.keys()) + 1;
  const rel = new Map();
  const stack = [];
  let gc0 = 0;
  const place = (n, left, row) => {
    rel.set(n, { gc: gc0 + left + Math.floor((width(n) - 1) / 2), dr: row });
    let x = left;
    for (const c of kids.get(n)) { place(c, x, row + 1); x += width(c); }
  };
  for (let c = 0; c < ncol; c++) {
    const fams = (cols.get(c) || []).sort((x, y) => holdsCount(y) - holdsCount(x) || width(y) * depth(y) - width(x) * depth(x) || byName(x, y));
    // a family whose card is a vertical parent of another family's card goes first
    for (let i = 0; i < fams.length; i++) {
      for (let j = i + 1; j < fams.length; j++) {
        if (famV.some(([a, b]) => a === fams[j] && b === fams[i])) fams.splice(i, 0, fams.splice(j, 1)[0]);
      }
    }
    let wmax = 1;
    for (const r of fams) { place(r, 0, 0); wmax = Math.max(wmax, width(r)); }
    stack.push(fams);
    gc0 += wmax;
  }
  const start = new Map(roots.map((r) => [r, 0]));
  const rowOf = (n) => start.get(famOf.get(n)) + rel.get(n).dr;
  for (let it = 0, changed = true; changed && it < 400; it++) {
    changed = false;
    for (const fams of stack) {
      for (let i = 0; i < fams.length; i++) {
        const fam = fams[i];
        let s0 = i ? start.get(fams[i - 1]) + depth(fams[i - 1]) : 0;
        for (const l of V) if (famOf.get(l.to) === fam && famOf.get(l.from) !== fam) s0 = Math.max(s0, rowOf(l.from) + 1 - rel.get(l.to).dr);
        if (s0 !== start.get(fam)) { start.set(fam, s0); changed = true; }
      }
    }
  }
  const pos = new Map();
  let nr = 0;
  for (const n of nodes) {
    const p = { gc: rel.get(n).gc, gr: rowOf(n) };
    pos.set(n, p);
    nr = Math.max(nr, p.gr + 1);
  }
  return { pos, nc: gc0, nr };
}

/**
 * Routes every line of a group through the gutters, in lanes 16 px apart, turning only at right angles. Gutter V[i]
 * stands between grid columns i-1 and i, H[j] between grid rows j-1 and j. Points end on the card's edge here.
 */
function routeGroup(pos, lines, nc, nr, heights) {
  const occupied = new Set([...pos.values()].map((p) => `${p.gc},${p.gr}`));
  // a values line's stub at each end: the side edge it uses, and whether it runs right or left there
  const sides = (A, B) => {
    if (B.gc > A.gc) return { ea: 'R', ra: 'r', eb: 'L', rb: 'r' };
    if (B.gc < A.gc) return { ea: 'L', ra: 'l', eb: 'R', rb: 'l' };
    return { ea: 'R', ra: 'r', eb: 'R', rb: 'l' };
  };
  const runs = new Map();
  const run = (k, r) => { if (!runs.has(k)) runs.set(k, new Set()); runs.get(k).add(r); };
  for (const l of lines) {
    if (l.type !== VALUES) continue;
    const e = sides(pos.get(l.from), pos.get(l.to));
    run(`${l.from} ${e.ea}`, e.ra);
    run(`${l.to} ${e.eb}`, e.rb);
  }
  // on a side edge that carries values lines running both ways, one that runs right there meets it at the upper third
  // and one that runs left at the lower third (PRD D77); on any other side edge, at the middle
  const frac = (n, edge, r) => ((runs.get(`${n} ${edge}`) || new Set()).size > 1 ? (r === 'r' ? 1 / 3 : 2 / 3) : 1 / 2);
  const rowsFree = (gc, from, to) => { for (let r = from; r < to; r++) if (occupied.has(`${gc},${r}`)) return false; return true; };
  const routes = lines.map((l) => {
    const A = pos.get(l.from);
    const B = pos.get(l.to);
    const route = { l, A, B, fa: 1 / 2, fb: 1 / 2 };
    if (l.type !== VALUES) {
      // bottom of A to top of B; a line that would run up (only where the class thread loops) takes the long way round
      if (B.gr > A.gr && A.gc === B.gc && rowsFree(A.gc, A.gr + 1, B.gr)) route.shape = { t: 'down' };
      else if (B.gr === A.gr + 1) route.shape = { t: 'dz', h: A.gr + 1 };
      else route.shape = { t: 'dzd', h1: A.gr + 1, v: B.gc < A.gc ? A.gc : A.gc + 1, h2: B.gr };
      return route;
    }
    const e = sides(A, B);
    route.fa = frac(l.from, e.ea, e.ra);
    route.fb = frac(l.to, e.eb, e.rb);
    const level = heights.get(l.from) === heights.get(l.to) && route.fa === route.fb;
    const h = B.gr >= A.gr ? A.gr + 1 : A.gr;
    if (B.gc > A.gc) {
      if (B.gr === A.gr && B.gc === A.gc + 1 && level) route.shape = { t: 'across', dir: 1 };
      else if (B.gc === A.gc + 1) route.shape = { t: 'zr', v: A.gc + 1, dir: 1 };
      else route.shape = { t: 'zrz', v1: A.gc + 1, h, v2: B.gc, dir: 1 };
    } else if (B.gc < A.gc) {
      if (B.gr === A.gr && B.gc === A.gc - 1 && level) route.shape = { t: 'across', dir: -1 };
      else if (B.gc === A.gc - 1) route.shape = { t: 'zr', v: A.gc, dir: -1 };
      else route.shape = { t: 'zrz', v1: A.gc, h, v2: B.gc + 1, dir: -1 };
    } else route.shape = { t: 'bracket', v: A.gc + 1 };
    return route;
  });

  // Lanes, gutter by gutter, by interval colouring in grid units. Lines of one kind that leave one card share a trunk
  // (one lane) until they part, and so do lines of one kind that arrive at one card. topRight: for a sideways line's
  // lane, whether its stub at the upper row runs right.
  const claims = new Map();
  const claim = (g, lo, hi, r, slot, key, side = 'L', topRight = 0.5) => {
    if (!claims.has(g)) claims.set(g, []);
    const list = claims.get(g);
    const same = key && list.find((c) => c.key === key);
    if (same) {
      same.lo = Math.min(same.lo, lo, hi);
      same.hi = Math.max(same.hi, lo, hi);
      same.routes.push([r, slot]);
    } else list.push({ lo: Math.min(lo, hi), hi: Math.max(lo, hi), routes: [[r, slot]], key, side, topRight });
  };
  for (const r of routes) {
    const { A, B, shape: s } = r;
    const out = `${r.l.from} ${r.l.type} out`;
    const inn = `${r.l.to} ${r.l.type} in`;
    if (s.t === 'dz') claim(`H${s.h}`, A.gc, B.gc, r, 'h', out);
    if (s.t === 'dzd') {
      claim(`H${s.h1}`, A.gc, s.v - 0.5, r, 'h1', out);
      claim(`V${s.v}`, A.gr + 0.5, B.gr - 0.5, r, 'v');
      claim(`H${s.h2}`, s.v - 0.5, B.gc, r, 'h2', inn, 'R');
    }
    if (s.t === 'zr') {
      const upperIsB = B.gr < A.gr;
      const tr = s.dir > 0 ? (upperIsB ? 1 : 0) : (upperIsB ? 0 : 1);
      claim(`V${s.v}`, A.gr, B.gr, r, 'v', out + s.dir, s.dir > 0 ? 'R' : 'L', A.gr === B.gr ? 0.5 : tr);
    }
    if (s.t === 'zrz') {
      claim(`V${s.v1}`, A.gr, s.h - 0.5, r, 'v1', out + s.dir, s.dir > 0 ? 'L' : 'R');
      claim(`H${s.h}`, s.v1 - 0.5, s.v2 - 0.5, r, 'h');
      claim(`V${s.v2}`, s.h - 0.5, B.gr, r, 'v2', inn + s.dir, s.dir > 0 ? 'R' : 'L');
    }
    if (s.t === 'bracket') claim(`V${s.v}`, A.gr, B.gr, r, 'v', `${out}b`);
  }
  // Lanes fill from the side of the card a line turns into. Where a line leaves a card's side and another arrives at the
  // facing card's side at the same height, the leaving line takes the lane nearer its own card.
  const color = (list) => {
    list.sort((x, y) => x.lo - y.lo || x.hi - y.hi || (x.side === 'R' ? y.topRight - x.topRight : x.topRight - y.topRight));
    const ends = [];
    for (const c of list) {
      let lane = ends.findIndex((e) => e < c.lo - 1e-9);
      if (lane < 0) { lane = ends.length; ends.push(c.hi); } else ends[lane] = c.hi;
      c.lane = lane;
    }
    return ends.length;
  };
  const lanes = new Map();
  for (const [g, cs] of claims) {
    const nL = color(cs.filter((c) => c.side !== 'R'));
    const nR = color(cs.filter((c) => c.side === 'R'));
    for (const c of cs) {
      const lane = c.side === 'R' ? nL + nR - 1 - c.lane : c.lane;
      for (const [r, slot] of c.routes) r[slot] = lane;
    }
    lanes.set(g, nL + nR);
  }

  // A gutter is 96 px, or 16 px for each lane plus 16 where that is more; a group's edge gutters are 48 px.
  const vw = Array.from({ length: nc + 1 }, (_, i) => Math.max(i === 0 || i === nc ? EDGE : GUT, LANE * ((lanes.get(`V${i}`) || 0) + 1)));
  const hw = Array.from({ length: nr + 1 }, (_, j) => Math.max(j === 0 || j === nr ? EDGE : GUT, LANE * ((lanes.get(`H${j}`) || 0) + 1)));
  const colX = [];
  let x = vw[0];
  for (let i = 0; i < nc; i++) { colX[i] = x; x += CARD_W + vw[i + 1]; }
  const rowH = Array.from({ length: nr }, () => CARD_H);
  for (const [n, p] of pos) rowH[p.gr] = Math.max(rowH[p.gr], heights.get(n));
  const rowY = [];
  let y = hw[0];
  for (let j = 0; j < nr; j++) { rowY[j] = y; y += rowH[j] + hw[j + 1]; }
  const vx = (i) => (i === 0 ? 0 : colX[i - 1] + CARD_W);
  const hy = (j) => (j === 0 ? 0 : rowY[j - 1] + rowH[j - 1]);
  const laneV = (i, k) => vx(i) + LANE * (k + 1);
  const laneH = (j, k) => hy(j) + LANE * (k + 1);
  const box = (n) => ({ x: colX[pos.get(n).gc], y: rowY[pos.get(n).gr], w: CARD_W, h: heights.get(n) });
  for (const r of routes) {
    const a = box(r.l.from);
    const b = box(r.l.to);
    const third = r.l.type === 'SUBSUMES' ? 1 / 3 : 2 / 3;
    const ax = a.x + Math.round(a.w * third);
    const bx = b.x + Math.round(b.w * third);
    const amy = a.y + Math.round(a.h * r.fa);
    const bmy = b.y + Math.round(b.h * r.fb);
    const s = r.shape;
    let pts;
    if (s.t === 'down') pts = [[ax, a.y + a.h], [bx, b.y]];
    if (s.t === 'dz') { const ly = laneH(s.h, r.h); pts = [[ax, a.y + a.h], [ax, ly], [bx, ly], [bx, b.y]]; }
    if (s.t === 'dzd') {
      const y1 = laneH(s.h1, r.h1);
      const lx = laneV(s.v, r.v);
      const y2 = laneH(s.h2, r.h2);
      pts = [[ax, a.y + a.h], [ax, y1], [lx, y1], [lx, y2], [bx, y2], [bx, b.y]];
    }
    if (s.t === 'across') pts = s.dir > 0 ? [[a.x + a.w, amy], [b.x, bmy]] : [[a.x, amy], [b.x + b.w, bmy]];
    if (s.t === 'zr') {
      const lx = laneV(s.v, r.v);
      pts = s.dir > 0 ? [[a.x + a.w, amy], [lx, amy], [lx, bmy], [b.x, bmy]] : [[a.x, amy], [lx, amy], [lx, bmy], [b.x + b.w, bmy]];
    }
    if (s.t === 'zrz') {
      const x1 = laneV(s.v1, r.v1);
      const ly = laneH(s.h, r.h);
      const x2 = laneV(s.v2, r.v2);
      const ax0 = s.dir > 0 ? a.x + a.w : a.x;
      const bx0 = s.dir > 0 ? b.x : b.x + b.w;
      pts = [[ax0, amy], [x1, amy], [x1, ly], [x2, ly], [x2, bmy], [bx0, bmy]];
    }
    if (s.t === 'bracket') { const lx = laneV(s.v, r.v); pts = [[a.x + a.w, amy], [lx, amy], [lx, bmy], [b.x + b.w, bmy]]; }
    r.pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  }
  const cards = [...pos.keys()].map((n) => ({ key: n, ...box(n) }));
  return { W: x, H: y, cards, routes };
}

/** The last point moves 1 px short of the card the line points at, and the filled head sits on the last segment. */
function tipAndHead(pts) {
  const [x1, y1] = pts[pts.length - 2];
  const [x2, y2] = pts[pts.length - 1];
  const dx = Math.sign(x2 - x1);
  const dy = Math.sign(y2 - y1);
  const tip = [x2 - dx, y2 - dy];
  const bx = tip[0] - dx * HEAD_LEN;
  const by = tip[1] - dy * HEAD_LEN;
  return {
    points: [...pts.slice(0, -1).map((p) => [p[0], p[1]]), [tip[0], tip[1]]],
    head: [[tip[0], tip[1]], [bx - dy * HEAD_HALF, by + dx * HEAD_HALF], [bx + dy * HEAD_HALF, by - dx * HEAD_HALF]],
  };
}

/**
 * The whole picture: groups first (the one holding a count, then from the largest down, two of a size by their first
 * name), filling rows from the left no wider than the widest group, then the band of cards with no line of their own.
 *
 *   cards  { key, x, y, w, h, band }, in name order. A card is 72 px high, plus 36 for each count and 32 for its line of
 *          names, plus 36 for each own-line button.
 *   lines  one for each of folds.drawn, in order: { type, from, to, points, head, dash }. points start on the card's
 *          edge and end at the tip, 1 px short of the card it points at; head is the filled head's three corners.
 *   band   null with no card in it; else { top, rule, caption, noLines }: top is the y of the rule (or of X261's heading),
 *          rule a hairline over it when any line is drawn, caption X260 when a count folds lines, noLines X261 in the
 *          place of X259 when no line is drawn and none folds.
 */
function layoutHeadersPicture({ concepts, lines, folds } = {}) {
  const keys = (concepts || []).map((c) => c.tapestryKey);
  const { byName } = nameOrderOf(concepts);
  const f = folds || foldHubs(concepts, lines);
  const hubSet = new Set(f.counts.map((c) => c.concept));
  const heights = new Map(keys.map((k) => [k, CARD_H]));
  for (const c of f.counts) heights.set(c.concept, heights.get(c.concept) + ROW_H + (c.leftOut ? NAMES_H : 0));
  for (const o of f.own) heights.set(o.concept, heights.get(o.concept) + ROW_H);

  const { groups, lonely } = components(keys, f.drawn);
  const holdsCount = (g) => (g.some((k) => hubSet.has(k)) ? 1 : 0);
  groups.sort((x, y) => holdsCount(y) - holdsCount(x) || y.length - x.length || byName(x[0], y[0]));
  const blocks = groups.map((g) => {
    const inGroup = new Set(g);
    const ls = f.drawn.filter((l) => inGroup.has(l.from));
    const { pos, nc, nr } = placeGroup(g, ls, hubSet, byName);
    return routeGroup(pos, ls, nc, nr, heights);
  });
  const widest = Math.max(0, ...blocks.map((b) => b.W));
  const cards = [];
  const routed = new Map();
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const b of blocks) {
    if (x > 0 && x + b.W > widest) { x = 0; y += shelf + GROUP_GAP; shelf = 0; }
    for (const c of b.cards) cards.push({ ...c, x: c.x + x, y: c.y + y, band: false });
    for (const r of b.routes) routed.set(r.l, r.pts.map(([px, py]) => [px + x, py + y]));
    x += b.W + GROUP_GAP;
    shelf = Math.max(shelf, b.H);
  }
  y += shelf;

  const top = y + EDGE;
  const cols = Math.max(1, Math.min(BAND_COLS, lonely.length));
  const rowTop = [];
  for (let r = 0, at = top + BAND_CARDS; r * cols < lonely.length; r++) {
    rowTop.push(at);
    at += Math.max(...lonely.slice(r * cols, (r + 1) * cols).map((k) => heights.get(k))) + EDGE;
  }
  const bandCards = lonely.map((k, i) => ({ key: k, x: EDGE + (i % cols) * (CARD_W + EDGE), y: rowTop[Math.floor(i / cols)], w: CARD_W, h: heights.get(k), band: true }));
  cards.push(...bandCards);
  cards.sort((a, b) => byName(a.key, b.key));

  return {
    width: Math.max(widest, lonely.length ? EDGE + cols * (CARD_W + EDGE) : 0),
    height: lonely.length ? Math.max(...bandCards.map((c) => c.y + c.h)) + EDGE : y + EDGE,
    cards,
    lines: f.drawn.map((l) => ({ type: l.type, from: l.from, to: l.to, ...tipAndHead(routed.get(l)), dash: DASH[l.type] })),
    band: lonely.length
      ? { top, rule: f.drawn.length > 0, caption: f.counts.length > 0, noLines: f.drawn.length === 0 && f.counts.length === 0 }
      : null,
  };
}

// ── the line targets ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * One 44 by 44 target for each line, its center on a segment of its own line. The lines take their places in the order
 * Tab reaches them, which is the lines' order. A target tries the segments from the longest down, the first and last
 * only after the others where the line has three or more; on each it starts at the middle and moves toward the
 * segment's start and then its end, in steps of 48 px, then all again in steps of 4 px. The first place that touches no
 * card, no other target and no other line wins; failing that, the first that touches no card and no other target. Where
 * none is left, an earlier target in its way moves to its next place that leaves room.
 */
function placeTargets(lines, layout) {
  const ls = lines || [];
  const cards = (layout && layout.cards) || [];
  const half = TARGET / 2;
  const segsOf = (l) => l.points.slice(1).map((q, i) => [l.points[i], q]);
  const len = (s) => Math.abs(s[1][0] - s[0][0]) + Math.abs(s[1][1] - s[0][1]);
  const touches = (b, o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y;
  const strips = ls.map((l) => segsOf(l).map(([p, q]) => ({ x: Math.min(p[0], q[0]) - 1, y: Math.min(p[1], q[1]) - 1, w: Math.abs(q[0] - p[0]) + 2, h: Math.abs(q[1] - p[1]) + 2 })));
  const orders = ls.map((l) => {
    const segs = segsOf(l);
    const inner = segs.length >= 3 ? segs.slice(1, -1) : segs;
    const byLength = (s, t) => len(t) - len(s);
    return [...[...inner].sort(byLength), ...segs.filter((s) => !inner.includes(s)).sort(byLength)];
  });
  const places = ls.map((l, i) => {
    const others = strips.filter((_, j) => j !== i).flat();
    const out = [];
    const seen = new Set();
    for (const step of [48, 4]) {
      for (const sg of orders[i]) {
        const L = len(sg);
        const cx = (sg[0][0] + sg[1][0]) / 2;
        const cy = (sg[0][1] + sg[1][1]) / 2;
        const dx = Math.sign(sg[1][0] - sg[0][0]);
        const dy = Math.sign(sg[1][1] - sg[0][1]);
        const offsets = [0];
        for (let k = step; k <= L / 2; k += step) offsets.push(-k);
        for (let k = step; k <= L / 2; k += step) offsets.push(k);
        for (const o of offsets) {
          const b = { x: Math.round(cx + o * dx - half), y: Math.round(cy + o * dy - half), w: TARGET, h: TARGET };
          const k = `${b.x},${b.y}`;
          if (seen.has(k)) continue;
          seen.add(k);
          if (cards.some((c) => touches(b, c))) continue;
          out.push({ b, line: others.some((o2) => touches(b, o2)) });
        }
      }
    }
    return out;
  });
  const targets = [];
  const firstFree = (i) => {
    const free = (c) => !targets.some((t) => touches(c.b, t));
    return (places[i].find((c) => !c.line && free(c)) || places[i].find(free) || {}).b || null;
  };
  ls.forEach((l, i) => {
    let t = firstFree(i);
    if (!t) {
      search: for (let p = i - 1; p >= 0; p--) {
        if (!places[i].some((c) => touches(c.b, targets[p]))) continue;
        const was = targets[p];
        for (const c of places[p]) {
          if (c.b === was || targets.some((o, j) => j !== p && touches(c.b, o))) continue;
          targets[p] = c.b;
          t = firstFree(i);
          if (t) break search;
        }
        targets[p] = was;
      }
    }
    if (!t && places[i].length) t = places[i][0].b;
    if (!t) {
      // every place on the line touches a card: the middle of its first segment in order
      const sg = orders[i][0];
      t = { x: Math.round((sg[0][0] + sg[1][0]) / 2 - half), y: Math.round((sg[0][1] + sg[1][1]) / 2 - half), w: TARGET, h: TARGET };
    }
    targets.push(t);
  });
  return targets.map((b, line) => ({ line, x: b.x, y: b.y, w: TARGET, h: TARGET }));
}

// ── selecting, Fit all, Tab ──────────────────────────────────────────────────────────────────────────────────────────

/**
 * What a selection picks out: lit (indexes into layout.lines), unmuted (the card keys that keep their names) and
 * tinted (the card keys a count tints). A concept lights its drawn lines and keeps the cards they join; a line lights
 * itself and keeps its two cards; a count lights nothing, tints the cards it stands for and keeps those and its own; an
 * own-line button keeps its own card. Null when nothing is selected.
 */
function lightOf({ selection, folds, layout } = {}) {
  if (!selection) return null;
  const lines = (layout && layout.lines) || [];
  if (selection.kind === 'concept') {
    const lit = lines.map((l, i) => (l.from === selection.key || l.to === selection.key ? i : -1)).filter((i) => i >= 0);
    const unmuted = [...new Set([selection.key, ...lit.flatMap((i) => [lines[i].from, lines[i].to])])];
    return { lit, unmuted, tinted: [] };
  }
  if (selection.kind === 'line') {
    const l = lines[selection.index];
    return l ? { lit: [selection.index], unmuted: [...new Set([l.from, l.to])], tinted: [] } : { lit: [], unmuted: [], tinted: [] };
  }
  if (selection.kind === 'count') {
    const c = ((folds && folds.counts) || []).find((x) => x.concept === selection.concept && x.type === selection.type && x.dir === selection.dir);
    return c ? { lit: [], unmuted: [...c.stands, c.concept], tinted: [...c.stands] } : { lit: [], unmuted: [], tinted: [] };
  }
  if (selection.kind === 'own') return { lit: [], unmuted: [selection.concept], tinted: [] };
  return null;
}

/** "Fit all" scales the picture to the width of the box, and never above its own size (PRD D72). */
function fitScale(hostWidth, boxWidth) {
  return Math.min(1, boxWidth / hostWidth);
}

/**
 * The stops Tab moves through: each card in name order, its name { kind: 'concept', key }, then its counts
 * { kind: 'count', concept, type, dir } in the counts' order, then its own-line buttons { kind: 'own', concept, type };
 * then each line { kind: 'line', index } in the lines' order, which is the order B22 gives them.
 */
function tabOrder({ concepts, folds, layout } = {}) {
  const counts = (folds && folds.counts) || [];
  const own = (folds && folds.own) || [];
  const out = [];
  for (const c of concepts || []) {
    const key = c.tapestryKey;
    out.push({ kind: 'concept', key });
    for (const n of counts) if (n.concept === key) out.push({ kind: 'count', concept: key, type: n.type, dir: n.dir });
    for (const o of own) if (o.concept === key) out.push({ kind: 'own', concept: key, type: o.type });
  }
  ((layout && layout.lines) || []).forEach((_, index) => out.push({ kind: 'line', index }));
  return out;
}

// ── The words of the picture's pieces and previews (ADR tapestry-explorer-concept-headers-only/0001 Decision 4, "Names
// and previews"). Each takes the words and `fill` from the caller, so this module stays free of require: `W` is
// src/lib/explorerWords.js's WORDS, `nameOf` maps a concept's key to its name.

const KIND_ORDER = ['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR'];
const countText = (n) => Number(n || 0).toLocaleString('en-US');

/** A count's words (X252 or X253), its line of names (X254 to X257, or null) and its accessible name (L27). */
function countWords(count, nameOf, W, fill) {
  const i = KIND_ORDER.indexOf(count.type);
  const leaving = count.dir === 'leaving';
  const name = nameOf(count.concept);
  const words = fill((leaving ? W.X252 : W.X253)[i], { n: countText(count.n) });
  let names = null;
  if (Array.isArray(count.leftOut)) {
    names = count.leftOut.length === 0
      ? fill((leaving ? W.X255 : W.X257)[i], { name })
      : fill((leaving ? W.X254 : W.X256)[i], { name, names: count.leftOut.map(nameOf).join(', ') });
  }
  return { words, names, label: fill(W.L27, { name, words }) };
}

/** An own-line button's words (X258, or X184 with its count of properties) and its accessible name (L28 or L24). */
function ownWords(own, nameOf, W, fill) {
  const concept = nameOf(own.concept);
  if (own.type === 'HAS_INSTANCE') return { words: W.X258, label: fill(W.L28, { words: W.X258, concept }) };
  const words = own.properties === 1 ? W.X184[1] : fill(W.X184[0], { n: countText(own.properties) });
  return { words, label: fill(W.L24, { words, concept }) };
}

/** A line's title (X264), its plain sentence (RT14 to RT17) and its target's accessible name (L26). */
function lineWords(line, nameOf, W, fill) {
  const a = nameOf(line.from);
  const b = nameOf(line.to);
  const head = fill(W.X264[KIND_ORDER.indexOf(line.type)], { a, b });
  let sentence;
  if (line.type === 'SUBSUMES') sentence = fill(W.RT14, { a, b });
  else if (line.type === 'HAS_INSTANCE') sentence = fill(W.RT15, { a, b });
  else if (line.properties === 0) sentence = fill(W.RT17, { a, b });
  else if (line.properties === 1) sentence = fill(W.RT16[1], { a, b });
  else sentence = fill(W.RT16[0], { a, n: countText(line.properties), b });
  return { head, sentence, label: fill(W.L26, { head, sentence }) };
}

/**
 * The rows "Behind this line" (X268): each relationship of each route, in order, with its link's accessible name (L30)
 * and its plain sentence (RT1 to RT4) as a template and its values, for the caller's `parts`. A concept's line to itself
 * lists only what makes it (B14), each once: X258's each HAS_ELEMENT (RT4), X184's each ENUMERATES into a property (RT1).
 */
function makesOwnLine(line, s) {
  if (line.from !== line.to) return true;
  if (line.type === 'HAS_INSTANCE') return s.type === 'HAS_ELEMENT';
  if (line.type === 'PROVIDES_VALUES_FOR') return s.type === 'ENUMERATES' && s.toKind === 'property';
  return true;
}

function routeRows(line, nameOf, W, fill) {
  const rows = [];
  const seen = new Set();
  for (const route of line.routes || []) {
    for (const s of route) {
      if (!makesOwnLine(line, s)) continue;
      if (line.from === line.to) {
        const id = `${s.type}|${s.from.tapestryKey}|${s.to.tapestryKey}`;
        if (seen.has(id)) continue;
        seen.add(id);
      }
      let template;
      let values;
      if (s.type === 'IS_A_SUPERSET_OF') { template = W.RT3; values = { 'set B': s.to.name, 'set A': s.from.name }; }
      else if (s.type === 'HAS_ELEMENT') { template = W.RT4; values = { node: s.to.name, set: s.from.name }; }
      else if (s.toKind === 'schema') { template = W.RT2; values = { B: nameOf(line.from), A: nameOf(line.to) }; }
      else { template = W.RT1; values = { property: s.to.name, concept: nameOf(line.from) }; }
      rows.push({
        type: s.type,
        from: s.from,
        to: s.to,
        toKind: s.toKind || null,
        label: fill(W.L30, { type: s.type, from: s.from.name, to: s.to.name }),
        template,
        values,
      });
    }
  }
  return rows;
}

/**
 * The block "Its lines in this picture" (X265) of a concept's preview: for each kind, leaving then arriving, the keys of
 * the concepts at the other end of its drawn lines, in the read's name order, or the count that folds that kind. Empty
 * when the concept has no line of its own in the picture (X266).
 */
function conceptLines(key, concepts, folds) {
  const order = new Map(concepts.map((c, i) => [c.tapestryKey, i]));
  const rows = [];
  KIND_ORDER.forEach((type, k) => {
    for (const dir of ['leaving', 'arriving']) {
      const label = 1 + k * 2 + (dir === 'arriving' ? 1 : 0);
      const count = folds.counts.find((c) => c.concept === key && c.type === type && c.dir === dir);
      if (count) { rows.push({ label, type, dir, n: count.n }); continue; }
      const keys = folds.drawn
        .filter((l) => l.type === type && (dir === 'leaving' ? l.from === key : l.to === key))
        .map((l) => (dir === 'leaving' ? l.to : l.from));
      const unique = [...new Set(keys)].sort((x, y) => (order.get(x) ?? 0) - (order.get(y) ?? 0));
      if (unique.length) rows.push({ label, type, dir, keys: unique });
    }
  });
  return rows;
}

/** What the preview panel opens for a concept, for a line between two (one that `folds.drawn` or a count holds) and for a
 *  line from a concept to itself (one of `folds.own`). "Concept headers only" and "Graphical View" both call these, so
 *  that they say the same (ADR graph-graphical-view/0001 Decision 5). */
function conceptPreview(key, concepts, folds, nameOf, W, fill) {
  const lines = conceptLines(key, concepts, folds).map((r) => ({
    label: W.X265[r.label],
    count: r.n === undefined ? null : fill(W.X267, { n: countText(r.n) }),
    concepts: (r.keys || []).map((k) => ({ key: k, name: nameOf(k) })),
  }));
  return { kind: 'headers-concept', key, name: nameOf(key), lines };
}
function linePreview(line, nameOf, W, fill) {
  const w = lineWords(line, nameOf, W, fill);
  return { kind: 'headers-line', name: w.head, sentence: w.sentence, rows: routeRows(line, nameOf, W, fill) };
}
function ownPreview(own, nameOf, W, fill) {
  const { label } = ownWords(own, nameOf, W, fill);
  const rows = routeRows(own.line, nameOf, W, fill);
  if (own.type === 'HAS_INSTANCE') return { kind: 'headers-self-instance', conceptKey: own.concept, name: label, rows };
  const items = rows.map((r) => ({ key: r.to.tapestryKey, name: r.to.name || W.X84, template: r.template, values: r.values }));
  return { kind: 'own-properties', conceptKey: own.concept, name: label, items };
}

module.exports = {
  foldHubs, layoutHeadersPicture, placeTargets, lightOf, fitScale, tabOrder,
  countWords, ownWords, lineWords, routeRows, conceptLines, conceptPreview, linePreview, ownPreview,
};
