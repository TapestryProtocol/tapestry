'use strict';
/**
 * A graph's concept headers and how they are integrated: the picture "Graphical View" of a graph's Picture tab (story
 * graph-graphical-view #1; ADR graph-graphical-view/0001). It takes graph concept-integration's answer and what
 * foldHubs (explorerHeadersPicture.js) folds, and gives what the shared drawing (WholePicture.jsx) draws.
 *
 * SUBSUMES and HAS_INSTANCE are vertical integrations and run down; PROVIDES_VALUES_FOR is a horizontal one and runs left
 * to right. Where A provides values for B, A has C as an instance and B subsumes C, A stands at the upper left, B at the
 * upper right and C below them both.
 *
 *   buildIntegrationGraph({ concepts, lines, folds }) → { nodes, edges }
 *       A node is { key, kind: 'card', name, w, h, counts }: a card of that size, and how many counts stand on it.
 *       An edge is { id, type, from, to, folded, crossing }. folded: the keys of the concepts whose count stands for the
 *       line, [] for a line drawn at rest and for a concept's line to itself. crossing: true for a folded line, which the
 *       drawing makes faint, since it runs across everything.
 *   layoutIntegrationGraph(graph) → { nodes, places, sizes, routes, beside, bounds, strip, whole, steps }
 *       places    a Map of { x, y }, each card's middle, by key
 *       routes    the points of each line at rest, by edge id. A folded line and a line to itself have none.
 *       beside    how far a line stands off the middle, by edge id, where two run between the same two concepts
 *       bounds    { x, y, w, h }, the box that holds every card and every line at rest
 *       strip     { x, y, w, n }, where the words over the concepts with no line of their own stand, or null
 *       whole     true: the view opens on all of it
 *       steps     how many moves the search tried, so that a test can bound the work without a clock
 *   integrationLinePoints(edge, layout, places) → the line's points: the resting ones while both ends stand where the
 *       layout put them, else the plain line between where they stand now
 *   INTEGRATION_WORDS  the view's own strings, until the words file has them (ledger row
 *       2026-12-25-a-graphs-graphical-view-awaits-design)
 *
 * The arrangement depends on the concepts, in the order the read gives them, and on the lines, in any order. The same graph
 * gives the same one in every browser. So the search counts steps and reads no clock, its random numbers start from a fixed
 * seed, and the arithmetic is + - * / and exact functions (exp, pow and hypot may round differently from one browser to the
 * next).
 *
 * Plain CommonJS with no require and no import: vite bundles it for the UI (@tapestry/explorerIntegrationGraph) and the
 * Node tests require it.
 */

const SUBSUMES = 'SUBSUMES';
const INSTANCE = 'HAS_INSTANCE';
const VALUES = 'PROVIDES_VALUES_FOR';
const KINDS = [SUBSUMES, INSTANCE, VALUES];

const INTEGRATION_WORDS = {
  kinds: { SUBSUMES: 'subsumes', HAS_INSTANCE: 'has as an instance', PROVIDES_VALUES_FOR: 'provides values for' },
  key: 'Show or hide a kind of line',
  drawFolded: 'Draw the lines the counts stand for',
  help: 'Drag a concept to move it, or the background to move the view. Select a concept or a line to read about it.',
};

// ── the cards and the lines ──────────────────────────────────────────────────────────────────────────────────────────

const CARD_H = 44;
const CHAR = 7.3;         // px a letter of a card's name takes, about
const BREAK_AT = 104;     // px; a longer name takes two lines
const WIDEST = 260;
const BUSY_W = 190;       // a card with counts: a larger name, and a line for each count
const BUSY_H = 64;
const COUNT_H = 15;

function cardSize(name, counts) {
  if (counts) return { w: Math.max(BUSY_W, Math.min(WIDEST, name.length * 10 + 30)), h: BUSY_H + COUNT_H * (counts - 1) };
  const long = (words) => words.join(' ').length * CHAR;
  const words = name.split(' ');
  let across = long(words);
  if (across > BREAK_AT) for (let k = 1; k < words.length; k++) across = Math.min(across, Math.max(long(words.slice(0, k)), long(words.slice(k))));
  return { w: Math.round(Math.min(WIDEST, Math.max(76, across + 26))), h: CARD_H };
}

function buildIntegrationGraph({ concepts, lines, folds }) {
  const inView = new Set(concepts.map((c) => c.tapestryKey));
  return {
    nodes: concepts.map((c) => {
      const counts = folds.counts.filter((n) => n.concept === c.tapestryKey).length;
      const name = c.name || '';
      return { key: c.tapestryKey, kind: 'card', name, ...cardSize(name, counts), counts };
    }),
    edges: lines.filter((l) => inView.has(l.from) && inView.has(l.to)).map((l) => {
      const folded = l.from === l.to ? [] : folds.counts
        .filter((n) => n.type === l.type && n.concept === (n.dir === 'leaving' ? l.from : l.to)).map((n) => n.concept);
      return { id: `${l.type} ${l.from} ${l.to}`, type: l.type, from: l.from, to: l.to, folded, crossing: folded.length > 0 };
    }),
  };
}

// ── how a line runs ──────────────────────────────────────────────────────────────────────────────────────────────────

const PIECES = 24;        // a curve is drawn as this many straight pieces
const OFF = 3;            // px between a line's end and the card it points at
const TWO_WAY = 9;        // px off the middle for each of two lines that provide values both ways
const APART = 20;         // px between two straight lines of the same two concepts
const BOWS = [0, 45, -45, 90, -90, 150, -150, 230, -230]; // px a curve may bow down or up
const ROUND = [46, 80, 120, 170, 230]; // px a line that runs backward may go round a side

function curve([ax, ay], [bx, by], [cx, cy], [dx, dy]) {
  const points = [];
  for (let i = 0; i <= PIECES; i++) {
    const t = i / PIECES;
    const u = 1 - t;
    const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    points.push([p * ax + q * bx + r * cx + s * dx, p * ay + q * by + r * cy + s * dy]);
  }
  return points;
}

/** Where a straight line that starts at (x, y), inside a card, and runs along (dx, dy) comes out of the card. */
function comesOut(at, size, x, y, dx, dy, pad) {
  const reach = (from, middle, half, d) => (d === 0 ? 1 : ((d > 0 ? middle + half : middle - half) - from) / d);
  const t = Math.max(0, Math.min(1, reach(x, at.x, size.w / 2 + pad, dx), reach(y, at.y, size.h / 2 + pad, dy)));
  return [x + dx * t, y + dy * t];
}
/** A straight line, `off` px to one side of the middles: the same side whichever of the two concepts it starts from. */
function straight(a, A, b, B, off) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const far = (Math.sqrt(dx * dx + dy * dy) || 1) * (dy > 0 || (dy === 0 && dx > 0) ? 1 : -1);
  const [x, y] = [off * dy / far, -off * dx / far];
  return [comesOut(a, A, a.x + x, a.y + y, dx, dy, 0), comesOut(b, B, b.x + x, b.y + y, -dx, -dy, OFF)];
}

/**
 * The ways a line may run between two cards, the plain one first. A vertical kind runs straight. "Provides values for"
 * leaves the right side and enters the left side on a curve; one that must run backward goes round a side.
 */
function waysOf(type, a, A, b, B, off) {
  if (type !== VALUES) return [straight(a, A, b, B, off)];
  const [right, left] = [a.x + A.w / 2, b.x - B.w / 2];
  const ways = [];
  if (left - right > 12) {
    const [p, q] = [[right, a.y - off], [left - OFF, b.y - off]];
    for (const bow of BOWS) {
      for (const share of bow ? [0.45, 0.25] : [0.45, 0.7, 0.25]) {
        const k = Math.max(24, (q[0] - p[0]) * share);
        ways.push(curve(p, [p[0] + k, p[1] + bow], [q[0] - 10 - k, q[1] + bow], q));
      }
    }
    return ways;
  }
  if (Math.abs(b.y - a.y) > 30) {
    for (const side of [1, -1]) {
      const [p, q] = [[a.x + side * A.w / 2, a.y], [b.x + side * (B.w / 2 + OFF), b.y]];
      const edge = side * Math.max(side * p[0], side * (b.x + side * B.w / 2));
      for (const far of ROUND) ways.push(curve(p, [edge + side * far, p[1]], [edge + side * far, q[1]], q));
    }
    return ways;
  }
  const [p, q] = [[a.x - A.w / 2, a.y + TWO_WAY], [b.x + B.w / 2 + OFF, b.y + TWO_WAY]];
  const k = Math.max(20, Math.abs(p[0] - q[0]) * 0.4);
  for (const bow of BOWS.slice(0, 7)) ways.push(curve(p, [p[0] - k, p[1] + bow], [q[0] + 10 + k, q[1] + bow], q));
  return ways;
}

/** A concept's line to itself: a small loop at a corner of its card, one corner for each kind. */
function loopOf(type, at, { w, h }) {
  const across = type === INSTANCE ? -1 : 1;
  const down = type === SUBSUMES ? 1 : -1;
  const [x, y] = [at.x + across * w / 2, at.y + down * h / 2];
  return curve([x - across * 24, y], [x - across * 24, y + down * 30], [x + across * 30, y + down * 10], [x, y - down * 12]);
}

const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const meet = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const shareAnEnd = (l, m) => l.a === m.a || l.b === m.b || l.a === m.b || l.b === m.a;

function boxAround(points) {
  const box = [points[0][0], points[0][1], points[0][0], points[0][1]];
  for (const [x, y] of points) {
    if (x < box[0]) box[0] = x;
    if (y < box[1]) box[1] = y;
    if (x > box[2]) box[2] = x;
    if (y > box[3]) box[3] = y;
  }
  return box;
}
const clear = (p, q) => p[0] > q[2] || q[0] > p[2] || p[1] > q[3] || q[1] > p[3];
/** Whether the straight piece from a to b passes through a box: what is left of it once each side has cut it. */
function passes([ax, ay], [bx, by], [x1, y1, x2, y2]) {
  let [from, to] = [0, 1];
  const cut = (d, room) => {
    if (d < 0) from = Math.max(from, room / d);
    else if (d > 0) to = Math.min(to, room / d);
    else if (room <= 0) to = -1;
  };
  cut(ax - bx, ax - x1);
  cut(bx - ax, x2 - ax);
  cut(ay - by, ay - y1);
  cut(by - ay, y2 - ay);
  return from < to;
}

/**
 * Lets each line choose the way that passes behind the fewest cards, then crosses the fewest lines, then is shortest.
 * `at` and `size` hold the cards, `lines` are { type, a, b, off } with a and b their indexes. Gives the points of each
 * line, and how many pairs cross and how many lines pass behind a card.
 */
function runLines(at, size, lines) {
  const behind = (l, points, box, pad) => {
    let n = 0;
    for (let k = 0; k < at.length; k++) {
      if (k === l.a || k === l.b) continue;
      const { x, y } = at[k];
      const [w, h] = [size[k].w / 2 + pad, size[k].h / 2 + pad];
      const card = [x - w, y - h, x + w, y + h];
      if (clear(box, card)) continue;
      if (points.some((p, i) => i > 0 && passes(points[i - 1], p, card))) n += 1;
    }
    return n;
  };
  const cross = (v, w) => {
    if (clear(v.box, w.box)) return false;
    for (let i = 1; i < v.points.length; i++) for (let j = 1; j < w.points.length; j++) if (meet(v.points[i - 1], v.points[i], w.points[j - 1], w.points[j])) return true;
    return false;
  };
  const ways = lines.map((l) => waysOf(l.type, at[l.a], size[l.a], at[l.b], size[l.b], l.off).map((points) => {
    const box = boxAround(points);
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const [dx, dy] = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]];
      length += Math.sqrt(dx * dx + dy * dy);
    }
    return { points, box, length, behind: behind(l, points, box, OFF) };
  }));
  const taken = ways.map((w) => w[0]);
  for (let pass = 0; pass < 2; pass++) {
    lines.forEach((l, i) => {
      if (ways[i].length < 2) return;
      let best = Infinity;
      let chosen = taken[i];
      ways[i].forEach((way, z) => {
        let cost = way.behind * 400 + way.length * 0.6 + z * 2;
        for (let j = 0; j < lines.length && cost < best; j++) if (j !== i && !shareAnEnd(l, lines[j]) && cross(way, taken[j])) cost += 55;
        if (cost < best) { best = cost; chosen = way; }
      });
      taken[i] = chosen;
    });
  }
  let crossings = 0;
  let hidden = 0;
  lines.forEach((l, i) => {
    hidden += behind(l, taken[i].points, taken[i].box, -1);
    for (let j = i + 1; j < lines.length; j++) if (!shareAnEnd(l, lines[j]) && cross(taken[i], taken[j])) crossings += 1;
  });
  return { points: taken.map((w) => w.points), crossings, behind: hidden };
}

/** The two concepts of a line, the one that stands further left first. */
const leftAndRight = (l) => (l.type === SUBSUMES ? [l.b, l.a] : [l.a, l.b]);

/** Whether a line runs against its direction: down-left, down-right, or rightward. */
function isAgainst(type, dx, dy) {
  if (type === VALUES) return dx <= 0;
  return dy <= 0 || (type === SUBSUMES ? dx >= 0 : dx <= 0);
}

/** Whether a way leads from one to another, where next[i] lists what comes after i. */
function leads(next, from, to) {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length) {
    const i = queue.pop();
    if (i === to) return true;
    for (const j of next[i]) if (!seen.has(j)) { seen.add(j); queue.push(j); }
  }
  return false;
}

// ── what holds for any graph ─────────────────────────────────────────────────────────────────────────────────────────

const ASIDE = 64;         // how far past another card's middle a card is moved, to stand to the right of it
const ROOM = 60;          // between the two cards of a line of values, so that it runs from a right side to a left side
const UNDER = 125;        // and how far under another card's middle, to stand under it
const CLEAR = 18;         // and below a card that it stood on

/**
 * Moves cards, only where it must, until every line follows its direction that can and no two cards overlap. A line gives
 * way only where it closes a loop with lines that are kept. The vertical kinds are kept before "provides values for", and
 * what already follows its direction before what doesn't; a folded line is kept where it follows and asks for nothing.
 * Cards move to the right and down, each after those it must stand beyond, so one pass is enough. An arrangement with
 * nothing wrong comes back as it was. `at` holds the middles, or nothing for a card that has no place yet.
 */
function settle(at, size, lines) {
  const beyond = at.map(() => []); // the cards that must stand to the right of each
  const below = at.map(() => []);  // and those that must stand under it
  const byValues = new Set();      // the pairs in `beyond` that a line of values joins
  const wrong = (l) => isAgainst(l.type, at[l.b].x - at[l.a].x, at[l.b].y - at[l.a].y);
  const ranked = [[], [], [], []];
  for (const l of lines) if (at[l.a] && at[l.b] && !(l.folded && wrong(l))) ranked[(l.type === VALUES ? 2 : 0) + (wrong(l) ? 1 : 0)].push(l);
  for (const l of ranked.flat()) {
    const [p, q] = leftAndRight(l);
    if (leads(beyond, q, p) || (l.type !== VALUES && leads(below, l.b, l.a))) continue; // it would close a loop
    beyond[p].push(q);
    if (l.type === VALUES) byValues.add(`${p} ${q}`); else below[l.a].push(l.b);
  }

  const out = at.map((p) => p && { x: p.x, y: p.y });
  /** Each card after those that must come before it, the one with the least `by` first. */
  const inTurn = (next, by, visit) => {
    const waits = at.map(() => 0);
    for (const list of next) for (const j of list) waits[j] += 1;
    const left = at.map((_, i) => i).filter((i) => at[i]);
    while (left.length) {
      let k = -1;
      for (let j = 0; j < left.length; j++) if (!waits[left[j]] && (k < 0 || by(left[j]) < by(left[k]))) k = j;
      const [i] = left.splice(k, 1);
      visit(i);
      for (const j of next[i]) waits[j] -= 1;
    }
  };
  const aside = (i, j) => (byValues.has(`${i} ${j}`) ? Math.max(ASIDE, (size[i].w + size[j].w) / 2 + ROOM) : ASIDE);
  inTurn(beyond, (i) => out[i].x, (i) => { for (const j of beyond[i]) if (out[j].x <= out[i].x) out[j].x = out[i].x + aside(i, j); });
  const set = [];
  inTurn(below, (i) => out[i].y, (i) => {
    for (let again = true; again;) {
      again = false;
      for (const j of set) {
        if (Math.abs(out[i].x - out[j].x) < (size[i].w + size[j].w) / 2 && Math.abs(out[i].y - out[j].y) < (size[i].h + size[j].h) / 2) {
          out[i].y = out[j].y + (size[i].h + size[j].h) / 2 + CLEAR;
          again = true;
        }
      }
    }
    set.push(i);
    for (const j of below[i]) if (out[j].y <= out[i].y) out[j].y = out[i].y + UNDER;
  });
  return out;
}

// ── families, by rule ────────────────────────────────────────────────────────────────────────────────────────────────

const GAP = 26;           // between two families in a row
const LEAN = 34;          // B stands this far beyond the row it subsumes, so that its lines run down and to the left

/**
 * The families of the drawn lines. B stands at the upper right; what it subsumes stands in a row to its lower left, each
 * with its own family under it; every A that has some of that row as instances stands to the upper left. A family is
 * { spots: [{ i, x, y }], x1, x2, y1, y2 }, measured from B's own middle. Every concept but `busy` ones is in one.
 */
function familiesOf(size, lines, busy) {
  const all = size.map((_, i) => i).filter((i) => !busy.has(i));
  const ends = (type, from, to) => {
    const map = new Map(all.map((i) => [i, []]));
    for (const l of lines) if (l.type === type) map.get(l[from]).push(l[to]);
    return map;
  };
  const under = ends(SUBSUMES, 'a', 'b');
  const over = ends(SUBSUMES, 'b', 'a');
  const instances = ends(INSTANCE, 'a', 'b');
  const instanceOf = ends(INSTANCE, 'b', 'a');
  const supplies = ends(VALUES, 'a', 'b');

  const placed = new Set();
  const take = (list) => { const free = [...new Set(list)].filter((i) => !placed.has(i)); free.forEach((i) => placed.add(i)); return free; };
  const family = (spots) => {
    const head = spots.filter((s) => s.y === 0).reduce((p, q) => (q.x > p.x ? q : p));
    const out = spots.map((s) => ({ i: s.i, x: s.x - head.x, y: s.y }));
    return {
      spots: out,
      x1: Math.min(...out.map((s) => s.x - size[s.i].w / 2)),
      x2: Math.max(...out.map((s) => s.x + size[s.i].w / 2)),
      y1: Math.min(...out.map((s) => s.y - size[s.i].h / 2)),
      y2: Math.max(...out.map((s) => s.y + size[s.i].h / 2)),
    };
  };
  const alone = (i) => family([{ i, x: 0, y: 0 }]);

  /**
   * Families from left to right as the lines between them ask, and otherwise in the order they came. Where lines go round,
   * one gives way as in `settle`: the vertical kinds are kept first.
   */
  const asking = [...lines.filter((l) => l.type !== VALUES), ...lines.filter((l) => l.type === VALUES)].map(leftAndRight);
  const inOrder = (list) => {
    const home = new Map(list.flatMap((f, k) => f.spots.map((s) => [s.i, k])));
    const beyond = list.map(() => []);
    const waits = list.map(() => 0);
    for (const [left, right] of list.length > 1 ? asking : []) {
      const [p, q] = [home.get(left), home.get(right)];
      if (p === undefined || q === undefined || p === q || leads(beyond, q, p)) continue;
      beyond[p].push(q);
      waits[q] += 1;
    }
    const rest = list.map((_, k) => k);
    const out = [];
    while (rest.length) {
      const [k] = rest.splice(rest.findIndex((n) => !waits[n]), 1);
      out.push(list[k]);
      for (const n of beyond[k]) waits[n] -= 1;
    }
    return out;
  };

  // Which of the concepts that b subsumes are left for another family: the A of a triangle whose B stands somewhere under b
  // too. B's family gives it its place at the upper left. An A that subsumes something itself keeps a family of its own.
  const leftFor = (b) => {
    const free = (list) => list.filter((i) => !placed.has(i));
    const below = new Set(free(under.get(b)));
    for (const i of below) for (const k of free(under.get(i))) below.add(k); // grows as it is walked
    return (a) => !free(under.get(a)).length && supplies.get(a).some((B) => B !== a && below.has(B)
      && free(under.get(B)).some((c) => c !== a && instances.get(a).includes(c)));
  };

  // b is placed already.
  const familyOf = (b) => {
    const waits = leftFor(b);
    const kids = take(under.get(b).filter((i) => !waits(i))).map((i) => ({ i, family: null }));
    for (const k of kids) k.family = familyOf(k.i);
    for (const i of take(under.get(b))) kids.push({ i, family: familyOf(i) });
    // What b also supplies stands at its right end, then the larger families first.
    const right = new Set(supplies.get(b));
    kids.sort((p, q) => right.has(p.i) - right.has(q.i) || q.family.spots.length - p.family.spots.length || p.i - q.i);
    const above = inOrder(take(kids.flatMap((k) => instanceOf.get(k.i))).reverse().map(alone)).reverse().map((f) => f.spots[0].i);
    const row = inOrder([...take(above.flatMap((a) => instances.get(a))).map(alone), ...kids.map((k) => k.family)]);
    if (!row.length) return alone(b);

    const at = [];
    let x = 0;
    for (const f of row) { at.push(x - f.x1); x += f.x2 - f.x1 + GAP; }
    const width = x - GAP;
    const drop = Math.max(125, Math.min(400, Math.round(width * 0.56)));
    const spots = row.flatMap((f, r) => f.spots.map((s) => ({ i: s.i, x: at[r] + s.x, y: drop + s.y })));
    const bx = Math.max(at[at.length - 1] + LEAN + 30, width - size[b].w / 2 + LEAN);
    spots.push({ i: b, x: bx, y: 0 });
    if (above.length) {
      let ax = Math.min(at[0] - LEAN - 30, size[b].w / 2 - LEAN, bx - size[b].w / 2 - size[above[0]].w / 2 - 110);
      above.forEach((a, k) => {
        if (k) ax -= (size[above[k - 1]].w + size[a].w) / 2 + GAP;
        spots.push({ i: a, x: ax, y: 0 });
      });
    }
    return family(spots);
  };

  const families = [];
  for (const b of all) if (!placed.has(b) && under.get(b).length && !over.get(b).length) { placed.add(b); families.push(familyOf(b)); }
  // A loop of "subsumes" has no top: it is entered at its first concept by name.
  for (const b of all) if (!placed.has(b) && under.get(b).length) { placed.add(b); families.push(familyOf(b)); }
  // An A whose instances nothing subsumes: they stand in a row to its lower right.
  for (const a of all) {
    if (placed.has(a) || !instances.get(a).some((i) => !placed.has(i))) continue;
    placed.add(a);
    const spots = [{ i: a, x: 0, y: 0 }];
    let x = LEAN + 30;
    inOrder(take(instances.get(a)).map(alone)).map((f) => f.spots[0].i).forEach((i, k) => {
      spots.push({ i, x: x + (k ? size[i].w / 2 : 0), y: 120 });
      x += (k ? size[i].w : size[i].w / 2) + GAP;
    });
    families.push(family(spots));
  }
  for (const i of all) if (!placed.has(i)) { placed.add(i); families.push(alone(i)); }
  return families;
}

// ── a group of families, by search ───────────────────────────────────────────────────────────────────────────────────

const CROSSING = 90;      // what a crossing and a line behind a card add to the score of an arrangement
const BEHIND = 100;
const WARMTH = 250;       // the limit on a worse move at the start
const BENDS = 4;          // the search looks at a curve as this many pieces

/** Random numbers from 0 to 1 by whole-number arithmetic, the same ones each time. */
function chance(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const wideOf = (families, xs, ys) => {
  let [x1, x2, y1, y2] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let f = 0; f < families.length; f++) {
    if (xs[f] + families[f].x1 < x1) x1 = xs[f] + families[f].x1;
    if (xs[f] + families[f].x2 > x2) x2 = xs[f] + families[f].x2;
    if (ys[f] + families[f].y1 < y1) y1 = ys[f] + families[f].y1;
    if (ys[f] + families[f].y2 > y2) y2 = ys[f] + families[f].y2;
  }
  return { x1, x2, y1, y2 };
};
const spread = (box) => (box.x2 - box.x1) * 0.7 + (box.y2 - box.y1) * 1.1;

/** The box round some cards. */
const cardsBox = (at, size) => ({
  x1: Math.min(...at.map((p, k) => p.x - size[k].w / 2)),
  x2: Math.max(...at.map((p, k) => p.x + size[k].w / 2)),
  y1: Math.min(...at.map((p, k) => p.y - size[k].h / 2)),
  y2: Math.max(...at.map((p, k) => p.y + size[k].h / 2)),
});

/**
 * Moves the families of a group about until their lines run well. A move takes a whole family, never one concept of it, and
 * is scored on the lines and the families it touches alone: what each line scored before is kept. Gives the group's cards,
 * where each one stands once the arrangement is settled (at), the box round them, and the steps taken.
 */
function arrangeGroup(families, size, lines, random) {
  const m = families.length;

  // The cards, each standing off its family's own point, and the lines between them.
  const cards = families.flatMap((f, home) => f.spots.map((s) => ({ i: s.i, home, dx: s.x, dy: s.y, w: size[s.i].w / 2, h: size[s.i].h / 2 })));
  const cardSizes = cards.map((c) => size[c.i]);
  const cardOf = new Map(cards.map((c, k) => [c.i, k]));
  const L = lines.filter((l) => cardOf.has(l.a)).map((l) => {
    const [a, b] = [cardOf.get(l.a), cardOf.get(l.b)];
    return { type: l.type, off: l.off, a, b, from: cards[a].home, to: cards[b].home, down: l.type !== VALUES };
  });
  const [NL, NC] = [L.length, cards.length];
  const linesOf = families.map((_, f) => L.map((l, i) => i).filter((i) => L[i].from === f || L[i].to === f));
  const cardsOf = families.map((_, f) => cards.map((c, k) => k).filter((k) => cards[k].home === f));

  // Where each family stands, and with it each of its cards; the lines pass a card with 4 px to spare.
  const xs = new Array(m).fill(0);
  const ys = new Array(m).fill(0);
  const cardX = new Float64Array(NC);
  const cardY = new Float64Array(NC);
  const cardW = Float64Array.from(cards, (c) => c.w + 4);
  const cardH = Float64Array.from(cards, (c) => c.h + 4);
  const stand = (f, x, y) => {
    xs[f] = x;
    ys[f] = y;
    for (const k of cardsOf[f]) { cardX[k] = x + cards[k].dx; cardY[k] = y + cards[k].dy; }
  };

  // Each line as it runs now, in BENDS pieces (a straight one in one), and the box round it.
  const STRIDE = BENDS + 1;
  const px = new Float64Array(NL * STRIDE);
  const py = new Float64Array(NL * STRIDE);
  const box = new Float64Array(NL * 4);
  const trace = (i) => {
    const l = L[i];
    const wa = cards[l.a].w;
    const wb = cards[l.b].w;
    const ax = cardX[l.a];
    const ay = cardY[l.a];
    const bx = cardX[l.b];
    const by = cardY[l.b];
    const o = i * STRIDE;
    if (l.down) {
      px[o] = ax; py[o] = ay; px[o + BENDS] = bx; py[o + BENDS] = by;
      box[i * 4] = Math.min(ax, bx); box[i * 4 + 1] = Math.min(ay, by); box[i * 4 + 2] = Math.max(ax, bx); box[i * 4 + 3] = Math.max(ay, by);
      return;
    }
    // The plain way of waysOf.
    let x0; let y0; let x1; let y1; let x2; let y2; let x3; let y3;
    if (bx - wb - (ax + wa) > 12) {
      x0 = ax + wa; y0 = ay - l.off; x3 = bx - wb - OFF; y3 = by - l.off;
      const k = Math.max(24, (x3 - x0) * 0.45);
      x1 = x0 + k; y1 = y0; x2 = x3 - 10 - k; y2 = y3;
    } else if (Math.abs(by - ay) > 30) {
      const edge = Math.max(ax + wa, bx + wb) + ROUND[0];
      x0 = ax + wa; y0 = ay; x1 = edge; y1 = ay; x2 = edge; y2 = by; x3 = bx + wb + OFF; y3 = by;
    } else {
      x0 = ax - wa; y0 = ay + TWO_WAY; x3 = bx + wb + OFF; y3 = by + TWO_WAY;
      const k = Math.max(20, Math.abs(x0 - x3) * 0.4);
      x1 = x0 - k; y1 = y0; x2 = x3 + 10 + k; y2 = y3;
    }
    let low = Infinity; let top = Infinity; let high = -Infinity; let foot = -Infinity;
    for (let s = 0; s <= BENDS; s++) {
      const t = s / BENDS;
      const u = 1 - t;
      const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      px[o + s] = x; py[o + s] = y;
      if (x < low) low = x;
      if (x > high) high = x;
      if (y < top) top = y;
      if (y > foot) foot = y;
    }
    box[i * 4] = low; box[i * 4 + 1] = top; box[i * 4 + 2] = high; box[i * 4 + 3] = foot;
  };

  // These three run many thousands of times, so they are written plainly: no lists made and no calls back.
  const crosses = (i, j) => {
    const p = i * 4;
    const q = j * 4;
    if (box[p] > box[q + 2] || box[q] > box[p + 2] || box[p + 1] > box[q + 3] || box[q + 1] > box[p + 3]) return false;
    const l = L[i];
    const n = L[j];
    if (l.a === n.a || l.b === n.b || l.a === n.b || l.b === n.a) return false;
    const o = i * STRIDE;
    const w = j * STRIDE;
    const step = l.down ? BENDS : 1;
    const stride = n.down ? BENDS : 1;
    for (let s = 0; s < BENDS; s += step) {
      const ax = px[o + s];
      const ay = py[o + s];
      const bx = px[o + s + step];
      const by = py[o + s + step];
      if ((ax > box[q + 2] && bx > box[q + 2]) || (ax < box[q] && bx < box[q]) || (ay > box[q + 3] && by > box[q + 3]) || (ay < box[q + 1] && by < box[q + 1])) continue;
      for (let t = 0; t < BENDS; t += stride) {
        const cx = px[w + t];
        const cy = py[w + t];
        const dx = px[w + t + stride];
        const dy = py[w + t + stride];
        if (((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) * ((bx - ax) * (dy - ay) - (by - ay) * (dx - ax)) >= 0) continue;
        if (((dx - cx) * (ay - cy) - (dy - cy) * (ax - cx)) * ((dx - cx) * (by - cy) - (dy - cy) * (bx - cx)) < 0) return true;
      }
    }
    return false;
  };

  const passesBehind = (i, k) => {
    const p = i * 4;
    const x1 = cardX[k] - cardW[k];
    const x2 = cardX[k] + cardW[k];
    const y1 = cardY[k] - cardH[k];
    const y2 = cardY[k] + cardH[k];
    if (box[p] > x2 || box[p + 2] < x1 || box[p + 1] > y2 || box[p + 3] < y1) return false;
    const l = L[i];
    if (k === l.a || k === l.b) return false;
    const o = i * STRIDE;
    const step = l.down ? BENDS : 1;
    for (let s = 0; s < BENDS; s += step) {
      const ax = px[o + s];
      const ay = py[o + s];
      const bx = px[o + s + step];
      const by = py[o + s + step];
      if ((ax < x1 && bx < x1) || (ax > x2 && bx > x2) || (ay < y1 && by < y1) || (ay > y2 && by > y2)) continue;
      if ((ax >= x1 && ax <= x2 && ay >= y1 && ay <= y2) || (bx >= x1 && bx <= x2 && by >= y1 && by <= y2)) return true;
      // Neither end is inside: it passes behind when the card's corners lie on both sides of it.
      const dx = bx - ax;
      const dy = by - ay;
      const p1 = dx * (y1 - ay) - dy * (x1 - ax);
      const p2 = dx * (y1 - ay) - dy * (x2 - ax);
      const p3 = dx * (y2 - ay) - dy * (x1 - ax);
      const p4 = dx * (y2 - ay) - dy * (x2 - ax);
      if (!((p1 > 0 && p2 > 0 && p3 > 0 && p4 > 0) || (p1 < 0 && p2 < 0 && p3 < 0 && p4 < 0))) return true;
    }
    return false;
  };

  /** What a line between two families scores by itself: its length, and far more when it runs against its direction. */
  const ownScore = (i) => {
    const l = L[i];
    if (l.from === l.to) return 0;
    const dx = cardX[l.b] - cardX[l.a];
    const dy = cardY[l.b] - cardY[l.a];
    if (l.down) {
      const wrong = l.type === SUBSUMES ? dx : -dx;
      return Math.abs(dx) * 0.5 + Math.abs(dy) * 0.5 + (dy < 90 ? 900 + (90 - dy) * 2 : 0) + (wrong > 0 ? 700 + wrong : 0);
    }
    const room = dx - cards[l.a].w - cards[l.b].w;
    const drop = Math.abs(dy);
    return drop * 1.1 + Math.max(0, room - 60) * 0.45 + Math.max(0, drop - room * 0.8) * 1.2 + (room < 50 ? 700 + (50 - room) * 1.5 : 0);
  };

  /** What two families score for standing on each other, or within 30 px. */
  const overlap = (f, g) => {
    const F = families[f];
    const G = families[g];
    const across = Math.min(xs[f] + F.x2, xs[g] + G.x2) - Math.max(xs[f] + F.x1, xs[g] + G.x1) + 30;
    const down = Math.min(ys[f] + F.y2, ys[g] + G.y2) - Math.max(ys[f] + F.y1, ys[g] + G.y1) + 30;
    return across > 0 && down > 0 ? 900 + Math.min(across, down) * 12 : 0;
  };

  // The scores as they stand (own, crossed, hides) and as a move would leave them (the same with new). `moving` are the
  // families of a move, `touched` the lines that go with them.
  const own = new Float64Array(NL);
  const newOwn = new Float64Array(NL);
  const crossed = new Uint8Array(NL * NL);
  const newCrossed = new Uint8Array(NL * NL);
  const hides = new Uint8Array(NL * NC);
  const newHides = new Uint8Array(NL * NC);
  const isTouched = new Uint8Array(NL);
  const isMoving = new Uint8Array(m);
  let touched = [];
  const start = (moving) => {
    touched = [];
    for (const f of moving) {
      isMoving[f] = 1;
      for (const i of linesOf[f]) if (!isTouched[i]) { isTouched[i] = 1; touched.push(i); }
    }
  };
  const end = (moving) => {
    for (const i of touched) isTouched[i] = 0;
    for (const f of moving) isMoving[f] = 0;
  };
  const scoreOfPlaces = (moving) => {
    let c = spread(wideOf(families, xs, ys));
    for (const f of moving) for (let g = 0; g < m; g++) if (g !== f && (!isMoving[g] || g > f)) c += overlap(f, g);
    return c;
  };
  // A move can change a touched line and any line, a touched line and any card, and any line and a card that moves.
  const knownScore = (moving) => {
    let c = 0;
    for (const i of touched) {
      c += own[i];
      for (let j = 0, at = i * NL; j < NL; j++, at++) if (crossed[at] && (!isTouched[j] || j > i)) c += CROSSING;
      for (let k = 0, at = i * NC; k < NC; k++, at++) if (hides[at]) c += BEHIND;
    }
    for (const f of moving) for (const k of cardsOf[f]) for (let i = 0; i < NL; i++) if (hides[i * NC + k] && !isTouched[i]) c += BEHIND;
    return c;
  };
  /** The same after the move. Nothing in it is below zero, so it stops once it passes `enough`: the move is lost. */
  const newScore = (moving, enough) => {
    let c = 0;
    for (const i of touched) { newOwn[i] = ownScore(i); c += newOwn[i]; }
    for (const i of touched) {
      if (c > enough) return c;
      for (let j = 0, at = i * NL; j < NL; j++, at++) {
        if (isTouched[j] && j <= i) continue;
        newCrossed[at] = crosses(i, j) ? 1 : 0;
        if (newCrossed[at]) c += CROSSING;
      }
      for (let k = 0, at = i * NC; k < NC; k++, at++) {
        newHides[at] = passesBehind(i, k) ? 1 : 0;
        if (newHides[at]) c += BEHIND;
      }
    }
    for (const f of moving) {
      for (const k of cardsOf[f]) {
        if (c > enough) return c;
        for (let i = 0; i < NL; i++) {
          if (isTouched[i]) continue;
          newHides[i * NC + k] = passesBehind(i, k) ? 1 : 0;
          if (newHides[i * NC + k]) c += BEHIND;
        }
      }
    }
    return c;
  };
  const keep = (moving) => {
    for (const i of touched) {
      own[i] = newOwn[i];
      for (let j = 0; j < NL; j++) if (!isTouched[j] || j > i) { crossed[i * NL + j] = newCrossed[i * NL + j]; crossed[j * NL + i] = newCrossed[i * NL + j]; }
      for (let k = 0, at = i * NC; k < NC; k++, at++) hides[at] = newHides[at];
    }
    for (const f of moving) for (const k of cardsOf[f]) for (let i = 0; i < NL; i++) if (!isTouched[i]) hides[i * NC + k] = newHides[i * NC + k];
  };

  // An attempt starts from columns: a family stands to the right of those that supply it.
  const between = L.filter((l) => !l.down && l.from !== l.to);
  const column = new Array(m).fill(0);
  for (let pass = 0; pass < m; pass++) for (const l of between) if (column[l.to] <= column[l.from] && column[l.from] < 7) column[l.to] = column[l.from] + 1;
  const everyFamily = families.map((_, f) => f);

  const few = m <= 4;
  const tries = m === 1 ? 0 : few ? 60 * m : Math.round(300 * m * Math.min(1, 900 / (NL * NL)));
  const attempts = m === 1 ? 1 : few || NL > 100 ? 2 : 6;
  let steps = 0;
  let best = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    for (let f = 0; f < m; f++) stand(f, column[f] * 230, (f % 5) * 110);
    for (let i = 0; i < NL; i++) trace(i);
    start(everyFamily);
    let score = scoreOfPlaces(everyFamily) + newScore(everyFamily, Infinity);
    keep(everyFamily);
    end(everyFamily);
    let low = score;
    let kept = [xs.slice(), ys.slice()];

    for (let t = 0; t < tries; t++) {
      steps += 1;
      const left = 1 - t / tries;
      const warmth = WARMTH * left * left * left;
      const reach = Math.max(20, 420 * left);
      const f = Math.floor(random() * m);
      let moving = [f];
      let to;
      const kind = random();
      if (kind < 0.18) { // two families change places
        const g = Math.floor(random() * m);
        if (g === f) continue;
        moving = [f, g];
        to = [[xs[g], ys[g]], [xs[f], ys[f]]];
      } else if (kind < 0.38 && between.length) { // a family comes level with one that supplies it
        const l = between[Math.floor(random() * between.length)];
        moving = [l.to];
        to = [[xs[l.to], ys[l.from] + cards[l.a].dy - cards[l.b].dy]];
      } else { // a family moves a little way
        const x = xs[f] + (random() - 0.5) * 2 * reach;
        const y = ys[f] + (random() - 0.5) * 1.4 * reach;
        to = [[Math.round(x / 10) * 10, Math.round(y / 10) * 10]];
      }
      start(moving);
      const was = moving.map((g) => [xs[g], ys[g]]);
      const before = scoreOfPlaces(moving) + knownScore(moving);
      moving.forEach((g, z) => stand(g, to[z][0], to[z][1]));
      // A worse move is taken when it costs less than a limit that shrinks to nothing. The places are scored first, since
      // most bad moves fail there.
      const limit = warmth * random();
      let change = scoreOfPlaces(moving) - before;
      const traced = change <= limit;
      if (traced) {
        for (const i of touched) trace(i);
        change += newScore(moving, limit - change);
      }
      if (change <= limit) {
        keep(moving);
        score += change;
        if (score < low - 1e-6) { low = score; kept = [xs.slice(), ys.slice()]; }
      } else {
        moving.forEach((g, z) => stand(g, was[z][0], was[z][1]));
        if (traced) for (const i of touched) trace(i);
      }
      end(moving);
    }

    // Each attempt is settled first, so that only arrangements that hold are compared. The best has the fewest lines against their direction, then the fewest crossings and lines behind a card as
    // they are drawn, then the least spread. Without the first, a line too many can run backward.
    const at = settle(cards.map((c) => ({ x: kept[0][c.home] + c.dx, y: kept[1][c.home] + c.dy })), cardSizes, L);
    const drawn = runLines(at, cardSizes, L);
    const against = L.filter((l) => isAgainst(l.type, at[l.b].x - at[l.a].x, at[l.b].y - at[l.a].y)).length;
    const cost = against * 5000 + drawn.crossings * 200 + drawn.behind * 400 + spread(cardsBox(at, cardSizes));
    if (!best || cost < best.cost) best = { cost, at };
  }
  return { cards, at: best.at, box: cardsBox(best.at, cardSizes), steps };
}

/** The groups that the drawn lines join, largest first: { n, w, h, spots: [{ i, x, y }] }, from the top left corner. */
function groupsOf(size, lines, busy) {
  const families = familiesOf(size, lines, busy);
  const home = new Map(families.flatMap((f, k) => f.spots.map((s) => [s.i, k])));
  const parent = families.map((_, k) => k);
  const root = (k) => { let r = k; while (parent[r] !== r) r = parent[r]; return r; };
  for (const l of lines) parent[root(home.get(l.a))] = root(home.get(l.b));
  const joined = new Map();
  families.forEach((f, k) => { const r = root(k); if (!joined.has(r)) joined.set(r, []); joined.get(r).push(f); });

  const random = chance(6);
  let steps = 0;
  const groups = [...joined.values()].map((list) => {
    const found = arrangeGroup(list, size, lines, random);
    steps += found.steps;
    const { x1, x2, y1, y2 } = found.box;
    const spots = found.cards.map((c, k) => ({ i: c.i, x: found.at[k].x - x1, y: found.at[k].y - y1 }));
    return { n: spots.length, w: x2 - x1, h: y2 - y1, spots };
  }).sort((p, q) => q.n - p.n || q.w - p.w);
  return { groups, steps };
}

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const BETWEEN = 60;       // between two groups on a shelf, and between two framing concepts
const SHELF = 80;         // between two shelves
const BESIDE = 130;       // between the largest group and the shelves
const HEADED = 144;       // the strip's cards start this far under what is above them, its words between
const STRIP_GAP = 18;

/** Groups on shelves no wider than `across`, unless one group is. */
function shelve(groups, across) {
  const at = [];
  let [x, y, h, w] = [0, 0, 0, 0];
  for (const g of groups) {
    if (x && x + g.w > across) { y += h + SHELF; x = 0; h = 0; }
    at.push({ g, x, y });
    w = Math.max(w, x + g.w);
    h = Math.max(h, g.h);
    x += g.w + BETWEEN;
  }
  return { at, w, h: y + h };
}

function layoutIntegrationGraph(graph) {
  const { nodes } = graph;
  const index = new Map(nodes.map((n, i) => [n.key, i]));
  // The read's own order, whatever order the lines came in.
  const edges = [...graph.edges].sort((e, f) => index.get(e.from) - index.get(f.from) || KINDS.indexOf(e.type) - KINDS.indexOf(f.type) || index.get(e.to) - index.get(f.to));
  const size = nodes.map((n) => ({ w: n.w, h: n.h }));

  // Two lines between the same two concepts stand side by side. A folded one also leaves the middle to a line of values,
  // since the concepts of the frame stand level.
  const beside = new Map();
  const pairs = new Map();
  for (const e of edges) {
    if (e.from === e.to) continue;
    const pair = [e.from, e.to].sort().join(' ');
    if (!pairs.has(pair)) pairs.set(pair, { values: [], straight: [] });
    pairs.get(pair)[e.type === VALUES ? 'values' : 'straight'].push(e);
  }
  for (const pair of pairs.values()) {
    if (pair.values.length > 1) for (const e of pair.values) beside.set(e.id, TWO_WAY);
    const n = pair.straight.length;
    if (n > 1) pair.straight.forEach((e, k) => beside.set(e.id, (k - (n - 1) / 2) * APART));
    else if (n && pair.values.length && pair.straight[0].folded.length) beside.set(pair.straight[0].id, APART / 2);
  }

  const every = edges.filter((e) => e.from !== e.to)
    .map((e) => ({ id: e.id, type: e.type, a: index.get(e.from), b: index.get(e.to), off: beside.get(e.id) || 0, folded: e.folded.length > 0 }));
  const lines = every.filter((l) => !l.folded);

  // The frame: a concept whose instances fold stands at the top left, any other whose lines fold at the top right.
  const folds = (type) => new Set(edges.filter((e) => e.type === type && e.folded.includes(e.from)).map((e) => index.get(e.from)));
  const busy = new Set(edges.flatMap((e) => e.folded).map((k) => index.get(k)));
  const atLeft = [...folds(INSTANCE)].sort((p, q) => p - q);
  const subsuming = folds(SUBSUMES);
  const atRight = [...busy].filter((i) => !atLeft.includes(i)).sort((p, q) => subsuming.has(q) - subsuming.has(p) || p - q);

  const { groups, steps } = groupsOf(size, lines.filter((l) => !busy.has(l.a) && !busy.has(l.b)), busy);
  const joined = new Set(lines.flatMap((l) => [l.a, l.b]));
  const alone = groups.filter((g) => g.n === 1 && !joined.has(g.spots[0].i)).map((g) => g.spots[0].i).sort((p, q) => p - q);
  const largest = groups.find((g) => g.n > 1) || null;
  // Which side of the frame a group has a line to: it stands right under it.
  const reaches = (g, side_) => lines.some((l) => g.spots.some((s) => (l.a === s.i && side_.includes(l.b)) || (l.b === s.i && side_.includes(l.a))));
  const others = groups.filter((g) => g !== largest && !(g.n === 1 && alone.includes(g.spots[0].i)));
  const underRight = others.filter((g) => reaches(g, atRight));
  const underLeft = others.filter((g) => !underRight.includes(g) && reaches(g, atLeft));
  const rest = others.filter((g) => !underRight.includes(g) && !underLeft.includes(g)).sort((p, q) => q.h - p.h || q.w - p.w);

  // The width that best fills a box twice as wide as it is tall.
  const total = (list, w) => list.reduce((n, x) => n + w(x) + BETWEEN, 0);
  const wide = (i) => size[i].w;
  const least = Math.max(600, total(atLeft, wide) + total(atRight, wide), busy.size ? total(underLeft, (g) => g.w) + total(underRight, (g) => g.w) + 2 * BUSY_W + BETWEEN : 0);
  const [bigW, bigH] = largest ? [largest.w, largest.h] : [0, 0];
  let page = null;
  for (let across = 400; across <= 2600; across += 20) {
    const shelves = shelve(rest, across);
    const w = Math.max(least, bigW + (shelves.w ? BESIDE + shelves.w : 0));
    const h = Math.max(bigH, shelves.h) + 300;
    const fills = Math.min(2 / w, 1 / h);
    if (!page || fills > page.fills) page = { fills, w, shelves };
  }
  const W = page.w;

  const at = [];
  const put = (g, x, y) => g.spots.forEach((s) => { at[s.i] = { x: Math.round(x + s.x), y: Math.round(y + s.y) }; });
  const near = [...underLeft, ...underRight];
  const tall = Math.max(0, ...[...busy].map((i) => size[i].h));
  const roof = tall / 2 + 58;  // from the middle of the frame's cards to what stands right under them
  const top = near.length ? roof + 110 + Math.max(...near.map((g) => g.h)) : 158 + tall / 2;
  let x = 0;
  for (const i of atLeft) { at[i] = { x: Math.round(x + wide(i) / 2), y: Math.round(-top) }; x += wide(i) + BETWEEN; }
  x = W;
  for (const i of atRight) { at[i] = { x: Math.round(x - wide(i) / 2), y: Math.round(-top) }; x -= wide(i) + BETWEEN; }
  x = BUSY_W + BETWEEN;
  for (const g of underLeft) { put(g, x, roof - top); x += g.w + BETWEEN; }
  x = W - BUSY_W - BETWEEN;
  for (const g of underRight) { x -= g.w; put(g, x, roof - top); x -= BETWEEN; }
  if (largest) put(largest, 0, 0);
  for (const s of page.shelves.at) put(s.g, (largest ? bigW + BESIDE : 0) + s.x, s.y);
  // Once more, for the frame's own lines and the groups under it. The strip has no place yet.
  settle(Array.from(size, (_, i) => at[i]), size, every).forEach((p, i) => { if (p) at[i] = p; });

  // The strip, in the read's name order.
  const under = Math.max(
    largest || page.shelves.at.length ? Math.max(bigH, page.shelves.h) : -top + tall / 2 + (busy.size ? 60 : 0),
    ...at.flatMap((p, i) => [p.y + size[i].h / 2]), // flatMap passes over the cards with no place yet
  );
  let y = under + HEADED + CARD_H / 2;
  x = 0;
  for (const i of alone) {
    if (x && x + wide(i) > W) { x = 0; y += CARD_H + STRIP_GAP; }
    at[i] = { x: Math.round(x + wide(i) / 2), y: Math.round(y) };
    x += wide(i) + STRIP_GAP;
  }
  const strip = alone.length ? { x: 0, y: Math.round(under + 60), w: W, n: alone.length } : null;

  const run = runLines(at, size, lines);
  const seen = [
    ...at.flatMap((p, i) => [[p.x - size[i].w / 2, p.y - size[i].h / 2], [p.x + size[i].w / 2, p.y + size[i].h / 2]]),
    ...run.points.flat(),
    ...(strip ? [[strip.x, strip.y], [strip.x + strip.w, strip.y]] : []),
  ];
  const [x1, y1, x2, y2] = seen.length ? boxAround(seen) : [0, 0, 1, 1];
  return {
    nodes,
    places: new Map(nodes.map((n, i) => [n.key, at[i]])),
    sizes: new Map(nodes.map((n, i) => [n.key, size[i]])),
    routes: new Map(lines.map((l, i) => [l.id, run.points[i]])),
    beside,
    bounds: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 },
    strip,
    whole: true,
    steps,
  };
}

const same = (p, q) => p === q || (p.x === q.x && p.y === q.y);

function integrationLinePoints(edge, layout, places) {
  const [a, b] = [places.get(edge.from), places.get(edge.to)];
  const [A, B] = [layout.sizes.get(edge.from), layout.sizes.get(edge.to)];
  if (edge.from === edge.to) return loopOf(edge.type, a, A);
  const rest = layout.routes.get(edge.id);
  if (rest && same(a, layout.places.get(edge.from)) && same(b, layout.places.get(edge.to))) return rest;
  return waysOf(edge.type, a, A, b, B, layout.beside.get(edge.id) || 0)[0];
}

module.exports = { INTEGRATION_WORDS, buildIntegrationGraph, layoutIntegrationGraph, integrationLinePoints };
