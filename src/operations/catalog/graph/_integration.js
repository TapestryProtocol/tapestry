'use strict';
/**
 * The rule of graph concept-integration (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 2 and Amendment 1; design guide B22): the three kinds of line
 * between the concepts in view, worked out from the rows the operation read. A pure function, with no imports and no I/O.
 *
 *   integrationLines({ concepts, supersetsOf, arrivals, upEdges, enumerations, scope }) → lines
 *     concepts      the concept headers in view, in the answer's order, each with its tapestryKey
 *     supersetsOf   Map(concept key → [{ tapestryKey, name }]): each concept's kept supersets
 *     arrivals      [step]: each HAS_ELEMENT that arrives at a concept header in view, its `to` the header
 *     upEdges       [step]: each IS_A_SUPERSET_OF above the scope's supersets and above the nodes that hold its headers
 *     enumerations  [{ concept, step }]: each ENUMERATES from a superset in scope into a property of `concept`'s property
 *                   tree (`step.toKind` 'property') or into its JSON Schema node ('schema')
 *     scope         the concept keys whose supersets count as between (PRD D66): every concept in view by default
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
 * The work is bounded (Amendment 1). From each start a breadth-first walk goes up, never into the start again (nor into
 * B's header), and never on past a stop: the stops it reaches are the lines' far ends, each node visited once. Where the
 * walk's nodes hold no loop, a best-first search down from each far end lists only the first ROUTE_CAP routes in order,
 * and a sum down the walk counts them all, up to MAX_COUNT. Where they loop, a depth-first listing within STEP_BUDGET
 * steps per start finds what it can, and the count is of the routes it found, so it may be fewer than there are. Every
 * far end keeps at least its shortest route, the one the walk took.
 */

const TYPES = Object.freeze(['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR']);
const ROUTE_CAP = 25;
const STEP_BUDGET = 10000;
const MAX_COUNT = Number.MAX_SAFE_INTEGER;

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const routeKey = (route) => route.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');
const sum = (a, b) => Math.min(MAX_COUNT, a + b);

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

/** Two node sequences in order, node by node, a sequence before its extensions. */
function bySequence(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const c = byCode(a[i], b[i]);
    if (c) return c;
  }
  return a.length - b.length;
}

/** A binary heap over `less`. */
function makeHeap(less) {
  const items = [];
  const swap = (i, j) => { const t = items[i]; items[i] = items[j]; items[j] = t; };
  return {
    get size() { return items.length; },
    push(item) {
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
 * The walk up from `start`: breadth first through `parents`, never into a node of `barred`, never on past a stop.
 *   dist     the start and each node between, with its fewest steps down to the start
 *   reached  each stop reached, with its fewest steps down to the start
 *   below    each node between and each stop reached, with its steps down into the start or a node between
 *   via      each node the walk reached, with the step by which it first got there (the shortest route's)
 *   loops    whether the start and the nodes between hold a loop
 *   counts   where they hold none, each node's count of routes down to the start, up to MAX_COUNT
 */
function walkUp(start, barred, parents, stops) {
  const dist = new Map([[start, 0]]);
  const reached = new Map();
  const below = new Map();
  const via = new Map();
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    const d = dist.get(node) + 1;
    for (const step of parents.get(node) || []) {
      const above = step.from.tapestryKey;
      if (barred.has(above)) continue;
      if (!below.has(above)) below.set(above, []);
      below.get(above).push(step);
      if (stops.has(above)) {
        if (!reached.has(above)) { reached.set(above, d); via.set(above, step); }
      } else if (!dist.has(above)) {
        dist.set(above, d);
        via.set(above, step);
        queue.push(above);
      }
    }
  }

  // Counts by a sum from the start up, each node once all the nodes under it are counted; a node never counted lies on
  // a loop or above one.
  const left = new Map();
  const ups = new Map();
  for (const node of dist.keys()) {
    const steps = node === start ? [] : below.get(node) || [];
    left.set(node, steps.length);
    for (const step of steps) {
      const under = step.to.tapestryKey;
      if (!ups.has(under)) ups.set(under, []);
      ups.get(under).push(node);
    }
  }
  const counts = new Map([[start, 1]]);
  const ready = [start];
  for (let i = 0; i < ready.length; i++) {
    const node = ready[i];
    for (const up of ups.get(node) || []) {
      counts.set(up, sum(counts.get(up) || 0, counts.get(node)));
      left.set(up, left.get(up) - 1);
      if (left.get(up) === 0) ready.push(up);
    }
  }
  const loops = ready.length < dist.size;
  return { start, barred, dist, reached, below, via, loops, counts: loops ? null : counts, found: null };
}

/** The shortest route from `stop` down to the walk's start, top down, by the steps the walk first took. */
function shortestRoute(walk, stop) {
  const route = [];
  for (let node = stop; node !== walk.start;) {
    const step = walk.via.get(node);
    route.push(step);
    node = step.to.tapestryKey;
  }
  return route;
}

/**
 * The first ROUTE_CAP routes from `stop` down to the start, in order, where the walk holds no loop: best first by length
 * so far plus the fewest steps left, then by the nodes so far. Every node's fewest steps are reachable without a loop,
 * so each entry it takes out begins one of the routes it keeps, and it stops at the last.
 */
function firstRoutes(walk, stop) {
  const less = (a, b) => a.f < b.f || (a.f === b.f && bySequence(a.nodes, b.nodes) < 0);
  const heap = makeHeap(less);
  heap.push({ f: walk.reached.get(stop), nodes: [stop], steps: [] });
  const out = [];
  while (heap.size && out.length < ROUTE_CAP) {
    const entry = heap.pop();
    const last = entry.nodes[entry.nodes.length - 1];
    if (last === walk.start) { out.push(entry.steps); continue; }
    for (const step of walk.below.get(last) || []) {
      const under = step.to.tapestryKey;
      heap.push({ f: entry.steps.length + 1 + walk.dist.get(under), nodes: [...entry.nodes, under], steps: [...entry.steps, step] });
    }
  }
  return out;
}

/** Where the walk holds a loop: the simple routes a depth-first listing up from the start finds within STEP_BUDGET steps. */
function foundRoutes(walk, parents, stops) {
  const found = new Map();
  const met = new Set(walk.barred);
  met.add(walk.start);
  const path = [];
  const frames = [{ node: walk.start, steps: parents.get(walk.start) || [], i: 0, step: null }];
  let budget = STEP_BUDGET;
  while (frames.length && budget > 0) {
    const frame = frames[frames.length - 1];
    if (frame.i >= frame.steps.length) {
      frames.pop();
      if (frame.step) { path.pop(); met.delete(frame.node); }
      continue;
    }
    const step = frame.steps[frame.i++];
    budget -= 1;
    const above = step.from.tapestryKey;
    if (met.has(above)) continue;
    if (stops.has(above)) {
      if (!found.has(above)) found.set(above, []);
      found.get(above).push([step, ...path.slice().reverse()]);
      continue;
    }
    met.add(above);
    path.push(step);
    frames.push({ node: above, steps: parents.get(above) || [], i: 0, step });
  }
  return found;
}

/** The routes from `stop` down to the walk's start, at most ROUTE_CAP in order, and how many there are in all. */
function routesTo(walk, stop, parents, stops) {
  if (!walk.loops) return { routes: firstRoutes(walk, stop), total: stopCount(walk, stop) };
  if (!walk.found) walk.found = foundRoutes(walk, parents, stops);
  const all = ordered([...(walk.found.get(stop) || []), shortestRoute(walk, stop)]);
  return { routes: all.slice(0, ROUTE_CAP), total: all.length };
}

/** A stop's count of routes down to the start: the sum of the counts under its steps. */
function stopCount(walk, stop) {
  let total = 0;
  for (const step of walk.below.get(stop) || []) total = sum(total, walk.counts.get(step.to.tapestryKey) || 0);
  return total;
}

function integrationLines({ concepts, supersetsOf, arrivals = [], upEdges = [], enumerations = [], scope } = {}) {
  const at = new Map((concepts || []).map((c, i) => [c.tapestryKey, i]));
  const inScope = new Set((scope || [...at.keys()]).filter((k) => at.has(k)));
  const supersets = supersetsOf instanceof Map ? supersetsOf : new Map(Object.entries(supersetsOf || {}));

  // The stop set: each superset of a concept in scope, with its concepts.
  const stops = new Map();
  for (const concept of inScope) {
    for (const s of supersets.get(concept) || []) {
      if (!stops.has(s.tapestryKey)) stops.set(s.tapestryKey, []);
      if (!stops.get(s.tapestryKey).includes(concept)) stops.get(s.tapestryKey).push(concept);
    }
  }

  // Each node's IS_A_SUPERSET_OF arriving from above, each once, and every node some such step leaves.
  const parents = new Map();
  const seenEdges = new Set();
  const above = new Set();
  for (const step of upEdges) {
    const id = `${step.from.tapestryKey}>${step.to.tapestryKey}`;
    if (seenEdges.has(id)) continue;
    seenEdges.add(id);
    above.add(step.from.tapestryKey);
    if (!parents.has(step.to.tapestryKey)) parents.set(step.to.tapestryKey, []);
    parents.get(step.to.tapestryKey).push(step);
  }

  const lines = new Map();
  const lineOf = (type, from, to) => {
    const id = `${type}|${from}|${to}`;
    if (!lines.has(id)) lines.set(id, { type, from, to, routes: [], total: 0, props: new Set() });
    return lines.get(id);
  };
  const give = (line, routes, total) => {
    line.routes.push(...routes);
    line.total = sum(line.total, total);
  };

  // One walk for each start, kept for each far end's routes.
  const walks = new Map();
  const walkFrom = (id, start, barred) => {
    if (!walks.has(id)) walks.set(id, { walk: walkUp(start, barred, parents, stops), to: new Map() });
    return walks.get(id);
  };
  const routesFrom = (w, stop) => {
    if (!w.to.has(stop)) w.to.set(stop, routesTo(w.walk, stop, parents, stops));
    return w.to.get(stop);
  };

  // SUBSUMES: up from each superset of each concept B in scope.
  for (const b of inScope) {
    const starts = [...new Set((supersets.get(b) || []).map((s) => s.tapestryKey))];
    for (const s of starts) {
      const w = walkFrom(`S|${s}`, s, new Set([s]));
      for (const stop of w.walk.reached.keys()) {
        const { routes, total } = routesFrom(w, stop);
        for (const a of stops.get(stop)) if (a !== b) give(lineOf('SUBSUMES', a, b), routes, total);
      }
    }
  }

  // HAS_INSTANCE: from each node that holds B's header, directly or up from it, the route ending with that HAS_ELEMENT.
  const seenArrivals = new Set();
  for (const step of arrivals) {
    const b = step.to.tapestryKey;
    const holder = step.from.tapestryKey;
    const id = `${holder}>${b}`;
    if (!inScope.has(b) || seenArrivals.has(id)) continue;
    seenArrivals.add(id);
    if (stops.has(holder)) {
      for (const a of stops.get(holder)) give(lineOf('HAS_INSTANCE', a, b), [[step]], 1);
      continue;
    }
    // B's header is barred too; it changes the walk only where some IS_A_SUPERSET_OF leaves it.
    const w = above.has(b) ? walkFrom(`H|${holder}|${b}`, holder, new Set([holder, b])) : walkFrom(`H|${holder}`, holder, new Set([holder]));
    for (const stop of w.walk.reached.keys()) {
      const { routes, total } = routesFrom(w, stop);
      for (const a of stops.get(stop)) give(lineOf('HAS_INSTANCE', a, b), routes.map((r) => [...r, step]), total);
    }
  }

  // PROVIDES_VALUES_FOR: one route for each ENUMERATES from A's superset into B's property tree or JSON Schema node.
  const seenValues = new Set();
  for (const { concept: b, step } of enumerations) {
    if (!inScope.has(b)) continue;
    for (const a of stops.get(step.from.tapestryKey) || []) {
      const line = lineOf('PROVIDES_VALUES_FOR', a, b);
      const id = `${a}|${b}|${routeKey([step])}`;
      if (!seenValues.has(id)) { seenValues.add(id); give(line, [[step]], 1); }
      if (step.toKind === 'property') line.props.add(step.to.tapestryKey);
    }
  }

  return [...lines.values()]
    .filter((l) => !(l.type === 'PROVIDES_VALUES_FOR' && l.from === l.to && l.props.size === 0))
    .sort((p, q) => at.get(p.from) - at.get(q.from) || TYPES.indexOf(p.type) - TYPES.indexOf(q.type) || at.get(p.to) - at.get(q.to))
    .map((l) => {
      const routes = ordered(l.routes).slice(0, ROUTE_CAP);
      return {
        type: l.type,
        from: l.from,
        to: l.to,
        properties: l.type === 'PROVIDES_VALUES_FOR' ? l.props.size : 0,
        routes,
        routesLeftOut: l.total >= MAX_COUNT ? MAX_COUNT : Math.max(0, l.total - routes.length),
      };
    });
}

module.exports = { TYPES, ROUTE_CAP, STEP_BUDGET, integrationLines };
