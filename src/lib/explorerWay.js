/**
 * The way of one line round everything a picture holds: across and down alone, past every node and name, with few turns,
 * and clear of the lines that are there (ADR concept-graphical-view/0002 Decision 1.3). It is the shortest path over the
 * lines that run just outside each box.
 *
 *   wayRound({ boxes, starts, turn, low, high, lines })  → the points, from one of `starts` to the vertical at x = `turn`,
 *       where it ends between `low` and `high`; null when every way is shut
 *       `boxes` { x, y, w, h } are what it goes round, `starts` the points it may leave from, and `lines` the points of each
 *       line drawn already. It may cross one of those, and runs beside one only where the way round would be much longer.
 *
 * Pure CJS, no DOM. Only explorerWordAtoms.js uses it.
 */

'use strict';

const CLEAR = 3;             // between the line and a box, up and down
const ASIDE = 6;             // and across
const TURN = 60;             // what a turn costs, in px of way
const NEAR = 8;              // a line that runs the same way nearer than this is beside
const BESIDE = 6;            // what a px beside another line costs

/** The place of the first value of a sorted list that is not under `v`. */
function firstFrom(sorted, v) {
  let a = 0;
  let b = sorted.length;
  while (a < b) { const m = (a + b) >> 1; if (sorted[m] < v) a = m + 1; else b = m; }
  return a;
}

/** A heap of [cost, state], the cheapest first. */
function heap() {
  const all = [];
  const swap = (i, j) => { [all[i], all[j]] = [all[j], all[i]]; };
  return {
    push(item) {
      let i = all.push(item) - 1;
      for (let up = (i - 1) >> 1; i && all[up][0] > all[i][0]; up = (i - 1) >> 1) { swap(i, up); i = up; }
    },
    pop() {
      swap(0, all.length - 1);
      const out = all.pop();
      for (let i = 0, k = 1; k < all.length; k = 2 * i + 1) {
        if (k + 1 < all.length && all[k + 1][0] < all[k][0]) k += 1;
        if (all[i][0] <= all[k][0]) break;
        swap(i, k);
        i = k;
      }
      return out;
    },
    get size() { return all.length; },
  };
}

function wayRound({ boxes, starts, turn, low, high, lines }) {
  const sorted = (values) => [...new Set(values)].sort((a, b) => a - b);
  const xs = sorted([turn, ...starts.map((s) => s[0]), ...boxes.flatMap((b) => [b.x - ASIDE, b.x + b.w + ASIDE])]);
  const ys = sorted([low, high, ...starts.map((s) => s[1]), ...boxes.flatMap((b) => [b.y - CLEAR, b.y + b.h + CLEAR])]);
  const wide = xs.length;
  const tall = ys.length;
  // What the step right of each crossing costs a px, and the step down from it. 0 is shut.
  const across = new Uint8Array(wide * tall).fill(1);
  const down = new Uint8Array(wide * tall).fill(1);
  /** Sets the cost of each step that touches the open rectangle from (x1, y1) to (x2, y2). */
  const mark = (steps, cost, x1, x2, y1, y2) => {
    const [i1, i2, j1, j2] = [firstFrom(xs, x1), firstFrom(xs, x2), firstFrom(ys, y1), firstFrom(ys, y2)];
    // A step that starts before the rectangle and ends in it touches it too.
    for (let j = steps === down ? Math.max(0, j1 - 1) : j1; j < j2; j++) for (let i = steps === across ? Math.max(0, i1 - 1) : i1; i < i2; i++) steps[j * wide + i] = cost;
  };
  for (const pts of lines) {
    for (let k = 1; k < pts.length; k++) {
      const [[ax, ay], [bx, by]] = [pts[k - 1], pts[k]];
      if (ay === by) mark(across, BESIDE, Math.min(ax, bx), Math.max(ax, bx), ay - NEAR, ay + NEAR);
      else mark(down, BESIDE, ax - NEAR, ax + NEAR, Math.min(ay, by), Math.max(ay, by));
    }
  }
  const by = CLEAR - 0.5;
  for (const b of boxes) for (const steps of [across, down]) mark(steps, 0, b.x - by, b.x + b.w + by, b.y - by, b.y + b.h + by);

  // A state is a crossing and the way the line came to it: 2n across, 2n + 1 down or up. The first step is no turn across.
  const cost = new Float64Array(wide * tall * 2).fill(Infinity);
  const before = new Int32Array(wide * tall * 2).fill(-1);
  const done = new Uint8Array(wide * tall * 2);
  const next = heap();
  for (const [x, y] of starts) {
    const state = (firstFrom(ys, y) * wide + firstFrom(xs, x)) * 2;
    cost[state] = 0;
    next.push([0, state]);
  }
  const goal = firstFrom(xs, turn);
  while (next.size) {
    const [spent, state] = next.pop();
    if (done[state]) continue;
    done[state] = 1;
    const at = state >> 1;
    const i = at % wide;
    const j = (at - i) / wide;
    if (i === goal && ys[j] >= low && ys[j] <= high) {
      const points = [];
      for (let s = state; s >= 0; s = before[s]) points.push([xs[(s >> 1) % wide], ys[Math.floor((s >> 1) / wide)]]);
      return points.reverse();
    }
    const go = (to, upright, px, rate) => {
      if (!rate) return;
      const then = to * 2 + upright;
      const total = spent + px * rate + (upright === (state & 1) ? 0 : TURN);
      if (total >= cost[then]) return;
      cost[then] = total;
      before[then] = state;
      next.push([total, then]);
    };
    if (i + 1 < wide) go(at + 1, 0, xs[i + 1] - xs[i], across[at]);
    if (i) go(at - 1, 0, xs[i] - xs[i - 1], across[at - 1]);
    if (j + 1 < tall) go(at + wide, 1, ys[j + 1] - ys[j], down[at]);
    if (j) go(at - wide, 1, ys[j] - ys[j - 1], down[at - wide]);
  }
  return null;
}

module.exports = { wayRound };
