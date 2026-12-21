'use strict';
/**
 * The rule of graph concept-integration (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 2 and Amendment 1; design guide B22): the three kinds of line
 * between the concepts in view, worked out from the rows the operation read. A pure function, with no imports and no I/O.
 *
 *   integrationLines({ concepts, supersetsOf, arrivals, upEdges, enumerations, scope }, { stepBudget, counts }) → lines
 *     concepts      the concept headers in view, in the answer's order, each with its tapestryKey
 *     supersetsOf   Map(concept key → [{ tapestryKey, name }]): each concept's kept supersets
 *     arrivals      [step]: each HAS_ELEMENT that arrives at a concept header in view, its `to` the header
 *     upEdges       [step]: each IS_A_SUPERSET_OF above the scope's supersets and above the nodes that hold its headers
 *     enumerations  [{ concept, step }]: each ENUMERATES from a superset in scope into a property of `concept`'s property
 *                   tree (`step.toKind` 'property') or into its JSON Schema node ('schema')
 *     scope         the concept keys whose supersets count as between (PRD D66): every concept in view by default
 *     stepBudget    the read's budget, STEP_BUDGET unless a test gives a smaller one; the operation never passes it
 *     counts        an object a test may pass to see the searches' work: the rule sets its searchEntries to 0, then adds
 *                   1 for each entry any search adds to its heap; the operation never passes it (story
 *                   test-suite-hermeticity #7, ADR test-suite-hermeticity/0005 Decision 1)
 *   A step is a route's relationship as the answer gives it: { type, from: { tapestryKey, name }, to: { … }, toKind? }.
 *
 * The stop set is each superset of a concept in scope, mapped to its concepts; a superset of a concept outside the scope
 * is an ordinary set on a route. A route is a simple path from a stop down to a start through no other stop. SUBSUMES
 * starts at each superset of B, and a route's stop gives each of its concepts other than B a SUBSUMES to B. HAS_INSTANCE
 * starts at each node that holds B's header, the route ending with that HAS_ELEMENT, and A may be B. PROVIDES_VALUES_FOR
 * takes one route for each ENUMERATES, with no rule of nearest; a concept's line to itself made only of ENUMERATES into
 * its own JSON Schema node makes nothing, since X184 counts properties only. Lines are unique by (type, from, to) and
 * run by their from-concept's place, then SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then their to-concept's place; a
 * line's routes run by length, then by their keys in order, and it keeps the first ROUTE_CAP, counting the rest.
 *
 * The answer, and the work of finding, counting and listing routes, are bounded (Amendment 1). An IS_A_SUPERSET_OF from
 * a node to itself is dropped. For each concept B in scope and each kind, one breadth-first walk goes up from all of
 * B's starts at once, never into B's header for HAS_INSTANCE, and never on past a stop: the stops it reaches are the
 * far ends of B's lines. The walks are not bounded; their cost is the concepts in scope times the sets above their
 * starts. Direct routes are gathered once: B's holders, and each superset's ENUMERATES into B, are put in order once,
 * however many concepts share that superset, and a line takes the first ROUTE_CAP of its supersets' routes and counts
 * the rest. That gathering is not bounded either: a step for each superset of a line's concept that gives it direct
 * routes and, where it has two or more, a step for each property of all but the one with the most. A sum from the
 * starts up counts each node's routes, up to MAX_COUNT, where no loop lies below it. Each line's routes come from a
 * best-first search down from its far ends, in the answer's order, loop or not. Where a loop lies below a far end, a
 * depth-first listing of at most LOOP_STEPS steps for each line counts its routes, exactly if it finishes and as a
 * lower bound if not. One budget of STEP_BUDGET steps covers the searches, the listings and each relationship a kept
 * route lists, direct or found, at LISTED_STEP_COST each, and it is shared fairly: each concept, and each line within
 * it, keeps a floor that no concept or line before it can spend. A floor can be small: it falls with the concepts in
 * scope times the lines into a concept, and steps a floor kept back and did not need pass on, never back. A line
 * searches only if its part can pay for listing its shortest route, which does not price the search; a line lists no
 * route its part cannot pay for, and one that keeps none has a routesLeftOut of at least 1.
 */

const TYPES = Object.freeze(['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR']);
const ROUTE_CAP = 25;
const STEP_BUDGET = 1000000;
const LISTED_STEP_COST = 20;
const LOOP_STEPS = 10000;
const MAX_COUNT = Number.MAX_SAFE_INTEGER;

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const routeKey = (route) => route.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');
const sum = (a, b) => Math.min(MAX_COUNT, a + b);
const NONE = Object.freeze({ first: Object.freeze([]), count: 0 });

/** Routes in the answer's order, each once: by length, then by their keys in order. */
function ordered(routes) {
  const seen = new Set();
  const keyed = [];
  for (const route of routes) {
    const key = routeKey(route);
    if (seen.has(key)) continue;
    seen.add(key);
    keyed.push({ route, key });
  }
  keyed.sort((a, b) => a.route.length - b.route.length || byCode(a.key, b.key));
  return keyed.map((k) => k.route);
}

/** A binary heap over `less`, counting each item pushed into `counts.searchEntries` when given `counts`. */
function makeHeap(less, counts) {
  const items = [];
  const swap = (i, j) => { const t = items[i]; items[i] = items[j]; items[j] = t; };
  return {
    get size() { return items.length; },
    push(item) {
      if (counts) counts.searchEntries += 1;
      items.push(item);
      let i = items.length - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (!less(items[i], items[up])) break;
        swap(i, up);
        i = up;
      }
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        items[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < items.length && less(items[l], items[m])) m = l;
          if (r < items.length && less(items[r], items[m])) m = r;
          if (m === i) break;
          swap(i, m);
          i = m;
        }
      }
      return top;
    },
  };
}

/**
 * A budget of steps. `part(steps, use)` lends `use` a budget of its own and charges back what it spent, never more than
 * its steps, so a part that runs over takes nothing from the parts after it.
 */
function makeBudget(steps) {
  let left = steps;
  return {
    spend(n) { left -= n; },
    affords(n) { return left >= n; },
    get spent() { return left <= 0; },
    get left() { return left; },
    part(n, use) {
      const lent = Math.max(0, n);
      const p = makeBudget(lent);
      use(p);
      left -= Math.min(lent, lent - p.left);
    },
  };
}

/**
 * The walk for one concept and kind: breadth first up from all of `starts` at once through `parents`, never into a
 * node of `barred`, never on past a stop.
 *   dist       each start (0) and each node between, with its fewest steps down to a start
 *   reached    each stop reached, with its fewest steps down to a start
 *   below      each node between and each stop reached, with its steps down into a start or a node between
 *   loopy(n)   whether a loop lies at or below n, where no sum can count simple routes
 *   cnt        each start and node between with no loop below, its routes down to a start, ending there or passing on
 *   rootCount  each stop reached with no loop below, its routes down to a start
 *   validFar   whether a stop reached has a route at all: a start that is reached only by a loop back to itself has none
 */
function walkUp(starts, barred, parents, stops) {
  const startSet = new Set(starts);
  const passable = (n) => !stops.has(n) && !barred.has(n);
  const dist = new Map();
  const reached = new Map();
  const below = new Map();
  const queue = [];
  for (const s of starts) { dist.set(s, 0); queue.push(s); }
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    const d = dist.get(node) + 1;
    for (const step of parents.get(node) || []) {
      const above = step.from.tapestryKey;
      if (barred.has(above)) continue;
      if (!below.has(above)) below.set(above, []);
      below.get(above).push(step);
      if (stops.has(above)) {
        if (!reached.has(above)) reached.set(above, d);
      } else if (!dist.has(above)) {
        dist.set(above, d);
        queue.push(above);
      }
    }
  }

  // Sums from the starts up, each node once every node under it is summed; a node never summed lies on a loop or above
  // one. A stop that is also a start is one node here, so a loop through it is seen. The nodes above a node the walk
  // went up from are its parents that are not barred; a stop it only reached has none in the walk.
  const left = new Map();
  const ready = [];
  const count = (node) => {
    const n = (below.get(node) || []).length;
    left.set(node, n);
    if (n === 0) ready.push(node);
  };
  for (const node of dist.keys()) count(node);
  for (const node of reached.keys()) if (!dist.has(node)) count(node);
  const cnt = new Map();
  const rootCount = new Map();
  const summed = new Set();
  for (let i = 0; i < ready.length; i++) {
    const node = ready[i];
    summed.add(node);
    let under = 0;
    for (const step of below.get(node) || []) under = sum(under, cnt.get(step.to.tapestryKey));
    if (reached.has(node)) rootCount.set(node, under);
    if (!dist.has(node)) continue;
    cnt.set(node, sum(startSet.has(node) ? 1 : 0, passable(node) ? under : 0));
    for (const step of parents.get(node) || []) {
      const up = step.from.tapestryKey;
      if (barred.has(up)) continue;
      const n = left.get(up) - 1;
      left.set(up, n);
      if (n === 0) ready.push(up);
    }
  }
  const loopy = (n) => !summed.has(n);

  // Up to two of the starts below each node between, for the one far end a walk from several starts could get wrong.
  let sources = null;
  const findSources = () => {
    const src = new Map();
    const work = [];
    for (const s of starts) { src.set(s, [s]); work.push(s); }
    for (let i = 0; i < work.length; i++) {
      const mine = src.get(work[i]);
      for (const step of parents.get(work[i]) || []) {
        const above = step.from.tapestryKey;
        if (!passable(above)) continue;
        const theirs = src.get(above) || [];
        let grew = false;
        for (const s of mine) if (theirs.length < 2 && !theirs.includes(s)) { theirs.push(s); grew = true; }
        if (grew) { src.set(above, theirs); work.push(above); }
      }
    }
    return src;
  };
  const validFar = (stop) => {
    if (!startSet.has(stop) || summed.has(stop)) return true;
    if (!sources) sources = findSources();
    return (below.get(stop) || []).some((step) => {
      const under = step.to.tapestryKey;
      return under !== stop && (startSet.has(under) || (sources.get(under) || []).some((s) => s !== stop));
    });
  };

  return { dist, reached, below, cnt, rootCount, loopy, validFar, passable, isStart: (n) => startSet.has(n) };
}

/** An entry's ancestors 1, 2, 4, … levels up, for comparing two routes in steps logarithmic in their length. */
function jumpsFrom(up) {
  const jumps = [up];
  for (let i = 0; jumps[i].jumps[i]; i++) jumps.push(jumps[i].jumps[i]);
  return jumps;
}

/** Two search entries' routes so far in order, node by node from the top, a route before its extensions. */
function bySequence(a, b, budget) {
  if (a === b) return 0;
  let x = a;
  let y = b;
  let steps = 1;
  const lift = (e, depth) => {
    for (let i = e.jumps.length - 1; i >= 0 && e.depth > depth; i--) {
      if (e.depth - (1 << i) >= depth) { e = e.jumps[i]; steps += 1; }
    }
    return e;
  };
  x = lift(x, b.depth);
  y = lift(y, a.depth);
  if (x === y) { budget.spend(steps); return a.depth - b.depth; }
  for (let i = x.jumps.length - 1; i >= 0; i--) {
    if (i < x.jumps.length && x.jumps[i] !== y.jumps[i]) { x = x.jumps[i]; y = y.jumps[i]; steps += 1; }
  }
  budget.spend(steps);
  return byCode(x.node, y.node);
}

/**
 * At most `want` routes from `roots` down to a start, the first in the answer's order: best first by length so far plus
 * the fewest steps left, which never overstates a route's length, then by the nodes so far. Each entry points to the one
 * it came from. Where a loop lies below, an entry never meets a node twice; it need not look back while each node has
 * fewer steps left than every node before it. `arrival` maps each start to the HAS_ELEMENT a HAS_INSTANCE route ends
 * with. `counts`, a test's, goes to the heap, which counts each entry the search adds.
 */
function firstRoutes(walk, roots, want, budget, arrival, counts) {
  const route = (e) => e.done ? e.of : e;
  const less = (a, b) => {
    if (a.f !== b.f) return a.f < b.f;
    const c = bySequence(route(a), route(b), budget);
    return c ? c < 0 : a.done && !b.done;
  };
  const heap = makeHeap(less, counts);
  for (const root of roots) {
    if (budget.spent) return [];
    const least = walk.dist.has(root) ? walk.dist.get(root) : Infinity;
    heap.push({ node: root, up: null, jumps: [], step: null, depth: 0, f: walk.reached.get(root), least });
    budget.spend(1);
  }
  const out = [];
  while (heap.size && out.length < want && !budget.spent) {
    const entry = heap.pop();
    if (entry.done) {
      const length = entry.of.depth + (arrival ? 1 : 0);
      if (!budget.affords(length * LISTED_STEP_COST)) break;
      budget.spend(length * LISTED_STEP_COST);
      const steps = [];
      for (let e = entry.of; e.up; e = e.up) steps.push(e.step);
      steps.reverse();
      if (arrival) steps.push(arrival.get(entry.of.node));
      out.push(steps);
      continue;
    }
    const node = entry.node;
    if (entry.depth > 0) {
      if (walk.isStart(node)) { heap.push({ done: true, of: entry, f: entry.depth }); budget.spend(1); }
      if (!walk.passable(node)) continue;
    }
    for (const step of walk.below.get(node) || []) {
      const under = step.to.tapestryKey;
      const fewest = walk.dist.get(under);
      if (fewest >= entry.least && walk.loopy(under)) {
        if (!budget.affords(entry.depth + 1)) return out;
        let met = false;
        for (let e = entry; e && !met; e = e.up) met = e.node === under;
        budget.spend(entry.depth + 1);
        if (met) continue;
      }
      heap.push({ node: under, up: entry, jumps: jumpsFrom(entry), step, depth: entry.depth + 1, f: entry.depth + 1 + fewest, least: Math.min(entry.least, fewest) });
      budget.spend(1);
      if (budget.spent) return out;
    }
  }
  return out;
}

/**
 * Where a loop lies below `root`: its simple routes down to a start, by a depth-first listing that adds a node's sum
 * where no loop lies below that node. `limit` is the line's own steps left; `done` is false if they or the budget ran out.
 */
function loopCount(walk, root, limit, budget) {
  let n = 0;
  const met = new Set([root]);
  const frames = [{ node: root, steps: walk.below.get(root) || [], i: 0 }];
  while (frames.length) {
    const frame = frames[frames.length - 1];
    if (frame.i >= frame.steps.length) {
      frames.pop();
      if (frames.length) met.delete(frame.node);
      continue;
    }
    if (limit.left <= 0 || budget.spent) return { n, done: false };
    const step = frame.steps[frame.i++];
    limit.left -= 1;
    budget.spend(1);
    const under = step.to.tapestryKey;
    if (met.has(under)) continue;
    if (!walk.loopy(under)) { n = sum(n, walk.cnt.get(under)); continue; }
    if (walk.isStart(under)) n = sum(n, 1);
    if (walk.passable(under)) {
      met.add(under);
      frames.push({ node: under, steps: walk.below.get(under) || [], i: 0 });
    }
  }
  return { n, done: true };
}

/** The size of the union of `sets`, looking only at the members of all but the largest. */
function unionSize(sets) {
  const largest = sets.reduce((m, x) => (x.size > m.size ? x : m));
  const more = new Set();
  for (const x of sets) if (x !== largest) for (const v of x) if (!largest.has(v)) more.add(v);
  return largest.size + more.size;
}

function integrationLines({ concepts, supersetsOf, arrivals = [], upEdges = [], enumerations = [], scope } = {}, { stepBudget = STEP_BUDGET, counts } = {}) {
  if (counts) counts.searchEntries = 0;
  const at = new Map((concepts || []).map((c, i) => [c.tapestryKey, i]));
  const inScope = new Set((scope || [...at.keys()]).filter((k) => at.has(k)));
  const supersets = supersetsOf instanceof Map ? supersetsOf : new Map(Object.entries(supersetsOf || {}));
  const byPlace = (p, q) => at.get(p) - at.get(q);

  // The stop set: each superset of a concept in scope, with its concepts.
  const stops = new Map();
  for (const concept of inScope) {
    for (const s of supersets.get(concept) || []) {
      if (!stops.has(s.tapestryKey)) stops.set(s.tapestryKey, []);
      if (!stops.get(s.tapestryKey).includes(concept)) stops.get(s.tapestryKey).push(concept);
    }
  }

  // Each node's IS_A_SUPERSET_OF arriving from above, each once and by key, none from a node to itself, and every
  // node some such step leaves.
  const parents = new Map();
  const seenEdges = new Set();
  const above = new Set();
  for (const step of upEdges) {
    const from = step.from.tapestryKey;
    const to = step.to.tapestryKey;
    const id = `${from}>${to}`;
    if (from === to || seenEdges.has(id)) continue;
    seenEdges.add(id);
    above.add(from);
    if (!parents.has(to)) parents.set(to, []);
    parents.get(to).push(step);
  }
  for (const steps of parents.values()) steps.sort((a, b) => byCode(a.from.tapestryKey, b.from.tapestryKey));

  // HAS_ELEMENT into each concept in scope, each holder once; ENUMERATES into each, as rows.
  const holdersOf = new Map();
  for (const step of arrivals) {
    const b = step.to.tapestryKey;
    if (!inScope.has(b)) continue;
    if (!holdersOf.has(b)) holdersOf.set(b, new Map());
    if (!holdersOf.get(b).has(step.from.tapestryKey)) holdersOf.get(b).set(step.from.tapestryKey, step);
  }
  const valuesOf = new Map();
  for (const row of enumerations) {
    if (!inScope.has(row.concept)) continue;
    if (!valuesOf.has(row.concept)) valuesOf.set(row.concept, []);
    valuesOf.get(row.concept).push(row.step);
  }

  const budget = makeBudget(stepBudget);
  const lines = [];
  const line = (type, from, to) => {
    const l = { type, from, to, routes: [], total: 0, properties: 0 };
    lines.push(l);
    return l;
  };

  // A line's routes within its part `p` of the budget: its direct ones first (each one step, the first ROUTE_CAP of them
  // in order, with their count), then, if what is left can pay for listing its shortest route, the search's and a loop's
  // listing; its sums count its routes in any case.
  const serve = ({ l, direct, walk, roots, arrival }, p) => {
    l.total = sum(l.total, direct.count);
    let whole = true;
    for (const r of direct.first) {
      if (l.routes.length >= ROUTE_CAP) break;
      if (!p.affords(r.length * LISTED_STEP_COST)) { whole = false; break; }
      p.spend(r.length * LISTED_STEP_COST);
      l.routes.push(r);
    }
    if (!roots.length) return;
    let shortest = Infinity;
    for (const root of roots) shortest = Math.min(shortest, walk.reached.get(root) + (arrival ? 1 : 0));
    const affords = whole && p.affords(shortest * LISTED_STEP_COST);
    if (affords && l.routes.length < ROUTE_CAP) {
      l.routes.push(...firstRoutes(walk, roots, ROUTE_CAP - l.routes.length, p, arrival, counts));
    }
    const limit = { left: LOOP_STEPS };
    for (const root of roots) {
      if (!walk.loopy(root)) l.total = sum(l.total, walk.rootCount.get(root));
      else if (affords) l.total = sum(l.total, loopCount(walk, root, limit, p).n);
    }
  };
  const farEnds = (walk, b, others) => {
    const of = new Map();
    for (const stop of [...walk.reached.keys()].sort(byCode)) {
      if (!walk.validFar(stop)) continue;
      for (const a of stops.get(stop)) {
        if (others && a === b) continue;
        if (!of.has(a)) of.set(a, []);
        of.get(a).push(stop);
      }
    }
    return of;
  };

  // Each concept B in scope in turn: its lines once both its walks are made, the walks dropped once they are served.
  // The budget is shared so that no concept or line can take what another is owed. Each concept may spend what is left
  // less a floor kept for each concept after it, the floors half the budget in all; each of its lines may spend what is
  // left of the concept's less a floor kept for each of its lines after it, the floors half the concept's.
  const order = [...inScope].sort(byPlace);
  const conceptFloor = Math.floor(stepBudget / (2 * Math.max(1, order.length)));
  order.forEach((b, i) => {
    const jobs = [];

    // SUBSUMES: up from B's supersets.
    const sups = [...new Set((supersets.get(b) || []).map((s) => s.tapestryKey))].sort(byCode);
    if (sups.length) {
      const walk = walkUp(sups, new Set(), parents, stops);
      const of = farEnds(walk, b, true);
      for (const a of [...of.keys()].sort(byPlace)) jobs.push({ l: line('SUBSUMES', a, b), direct: NONE, walk, roots: of.get(a), arrival: null });
    }

    // HAS_INSTANCE: a stop that holds B's header gives its route directly, taken in order, so each concept of the stop
    // keeps the first ROUTE_CAP and counts the rest; the walk goes up from every other holder, never into B's header,
    // which changes the walk only where some IS_A_SUPERSET_OF leaves it.
    const held = [...(holdersOf.get(b) || new Map())].sort((p, q) => byCode(routeKey([p[1]]), routeKey([q[1]])));
    const direct = new Map();
    const arrival = new Map();
    for (const [holder, step] of held) {
      if (stops.has(holder)) {
        for (const a of stops.get(holder)) {
          if (!direct.has(a)) direct.set(a, { first: [], count: 0 });
          const d = direct.get(a);
          d.count += 1;
          if (d.first.length < ROUTE_CAP) d.first.push([step]);
        }
      } else arrival.set(holder, step);
    }
    let walk = null;
    let of = new Map();
    if (arrival.size) {
      walk = walkUp([...arrival.keys()].sort(byCode), above.has(b) ? new Set([b]) : new Set(), parents, stops);
      of = farEnds(walk, b, false);
    }
    for (const a of [...new Set([...direct.keys(), ...of.keys()])].sort(byPlace)) {
      jobs.push({ l: line('HAS_INSTANCE', a, b), direct: direct.get(a) || NONE, walk, roots: of.get(a) || [], arrival });
    }

    // PROVIDES_VALUES_FOR: one route for each ENUMERATES from A's superset into B's property tree or JSON Schema node.
    // Each superset's ENUMERATES into B are gathered and put in order once, however many concepts share it; a line takes
    // the first ROUTE_CAP of its supersets' routes and counts the rest, and its properties are their union.
    const fromStop = new Map();
    for (const step of valuesOf.get(b) || []) {
      const s = step.from.tapestryKey;
      if (!stops.has(s)) continue;
      if (!fromStop.has(s)) fromStop.set(s, { stop: s, byKey: new Map(), props: new Set() });
      const g = fromStop.get(s);
      const key = routeKey([step]);
      if (!g.byKey.has(key)) g.byKey.set(key, step);
      if (step.toKind === 'property') g.props.add(step.to.tapestryKey);
    }
    const values = new Map();
    for (const [s, g] of [...fromStop].sort((p, q) => byCode(p[0], q[0]))) {
      g.routes = [...g.byKey].sort((p, q) => byCode(p[0], q[0])).map(([, step]) => [step]);
      for (const a of stops.get(s)) {
        if (!values.has(a)) values.set(a, []);
        values.get(a).push(g);
      }
    }
    const unions = new Map();
    for (const a of [...values.keys()].sort(byPlace)) {
      const groups = values.get(a);
      const l = line('PROVIDES_VALUES_FOR', a, b);
      let first;
      if (groups.length === 1) {
        first = groups[0].routes.slice(0, ROUTE_CAP);
        l.properties = groups[0].props.size;
      } else {
        const key = groups.map((g) => g.stop).join('|');
        if (!unions.has(key)) {
          unions.set(key, {
            first: ordered(groups.flatMap((g) => g.routes.slice(0, ROUTE_CAP))).slice(0, ROUTE_CAP),
            properties: unionSize(groups.map((g) => g.props)),
          });
        }
        ({ first, properties: l.properties } = unions.get(key));
      }
      jobs.push({ l, direct: { first, count: groups.reduce((n, g) => n + g.routes.length, 0) }, walk: null, roots: [], arrival: null });
    }

    budget.part(budget.left - (order.length - 1 - i) * conceptFloor, (mine) => {
      const lineFloor = Math.floor(mine.left / (2 * Math.max(1, jobs.length)));
      jobs.forEach((job, j) => mine.part(mine.left - (jobs.length - 1 - j) * lineFloor, (p) => serve(job, p)));
    });
  });

  return lines
    .filter((l) => !(l.type === 'PROVIDES_VALUES_FOR' && l.from === l.to && l.properties === 0))
    .sort((p, q) => byPlace(p.from, q.from) || TYPES.indexOf(p.type) - TYPES.indexOf(q.type) || byPlace(p.to, q.to))
    .map((l) => ({
      type: l.type,
      from: l.from,
      to: l.to,
      properties: l.properties,
      routes: l.routes,
      routesLeftOut: l.total >= MAX_COUNT ? MAX_COUNT : Math.max(l.total, l.routes.length, 1) - l.routes.length,
    }));
}

module.exports = { TYPES, ROUTE_CAP, STEP_BUDGET, LISTED_STEP_COST, LOOP_STEPS, integrationLines };
