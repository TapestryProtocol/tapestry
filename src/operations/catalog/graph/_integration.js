'use strict';
/**
 * The rule of graph concept-integration (story tapestry-explorer-concept-headers-only #1; ADR
 * tapestry-explorer-concept-headers-only/0001 Decision 2; design guide B22): the three kinds of line between the
 * concepts in view, worked out from the rows the operation read. A pure function, with no require and no I/O.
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
 * is an ordinary set on a route. SUBSUMES walks up from each superset of B, each route a simple path, and a route that
 * reaches a stop gives each of its concepts other than B a SUBSUMES to B and goes no further up. HAS_INSTANCE does the
 * same from each node that holds B's header, the route ending with that HAS_ELEMENT, and A may be B. PROVIDES_VALUES_FOR
 * takes one route for each ENUMERATES, with no rule of nearest; a concept's line to itself made only of ENUMERATES into
 * its own JSON Schema node makes nothing, since X184 counts properties only. Lines are unique by (type, from, to) and
 * run by their from-concept's place, then SUBSUMES, HAS_INSTANCE, PROVIDES_VALUES_FOR, then their to-concept's place; a
 * line's routes run by length, then by their keys in order, and it keeps the first ROUTE_CAP, counting the rest.
 */

const TYPES = Object.freeze(['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR']);
const ROUTE_CAP = 25;

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const routeKey = (route) => route.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');
const byRoute = (a, b) => a.length - b.length || byCode(routeKey(a), routeKey(b));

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

  // Each node's IS_A_SUPERSET_OF arriving from above, each once.
  const parents = new Map();
  const seenEdges = new Set();
  for (const step of upEdges) {
    const id = `${step.from.tapestryKey}>${step.to.tapestryKey}`;
    if (seenEdges.has(id)) continue;
    seenEdges.add(id);
    if (!parents.has(step.to.tapestryKey)) parents.set(step.to.tapestryKey, []);
    parents.get(step.to.tapestryKey).push(step);
  }

  const lines = new Map();
  const addRoute = (type, from, to, route) => {
    const id = `${type}|${from}|${to}`;
    if (!lines.has(id)) lines.set(id, { type, from, to, routes: [], seen: new Set(), props: new Set() });
    const line = lines.get(id);
    const key = routeKey(route);
    if (!line.seen.has(key)) {
      line.seen.add(key);
      line.routes.push(route);
    }
    return line;
  };

  /**
   * Walk up from `start` through `parents`, each route a simple path that never meets a node of `met` again; where a
   * route reaches a stop, hand it to `reach` and go no further up. `tail` ends every route.
   */
  const walkUp = (start, tail, met, reach) => {
    const visit = (node, route) => {
      for (const step of parents.get(node) || []) {
        const above = step.from.tapestryKey;
        if (met.has(above)) continue;
        const next = [step, ...route];
        if (stops.has(above)) {
          reach(above, next);
          continue;
        }
        met.add(above);
        visit(above, next);
        met.delete(above);
      }
    };
    visit(start, tail);
  };

  // SUBSUMES: up from each superset of each concept B in scope.
  for (const b of inScope) {
    for (const s of supersets.get(b) || []) {
      walkUp(s.tapestryKey, [], new Set([s.tapestryKey]), (stop, route) => {
        for (const a of stops.get(stop)) if (a !== b) addRoute('SUBSUMES', a, b, route);
      });
    }
  }

  // HAS_INSTANCE: from each node that holds B's header, directly or up from it.
  for (const step of arrivals) {
    const b = step.to.tapestryKey;
    const holder = step.from.tapestryKey;
    if (!inScope.has(b)) continue;
    if (stops.has(holder)) {
      for (const a of stops.get(holder)) addRoute('HAS_INSTANCE', a, b, [step]);
      continue;
    }
    walkUp(holder, [step], new Set([holder, b]), (stop, route) => {
      for (const a of stops.get(stop)) addRoute('HAS_INSTANCE', a, b, route);
    });
  }

  // PROVIDES_VALUES_FOR: one route for each ENUMERATES from A's superset into B's property tree or JSON Schema node.
  for (const { concept: b, step } of enumerations) {
    if (!inScope.has(b)) continue;
    for (const a of stops.get(step.from.tapestryKey) || []) {
      const line = addRoute('PROVIDES_VALUES_FOR', a, b, [step]);
      if (step.toKind === 'property') line.props.add(step.to.tapestryKey);
    }
  }

  return [...lines.values()]
    .filter((l) => !(l.type === 'PROVIDES_VALUES_FOR' && l.from === l.to && l.props.size === 0))
    .sort((p, q) => at.get(p.from) - at.get(q.from) || TYPES.indexOf(p.type) - TYPES.indexOf(q.type) || at.get(p.to) - at.get(q.to))
    .map((l) => {
      const routes = l.routes.sort(byRoute);
      return {
        type: l.type,
        from: l.from,
        to: l.to,
        properties: l.type === 'PROVIDES_VALUES_FOR' ? l.props.size : 0,
        routes: routes.slice(0, ROUTE_CAP),
        routesLeftOut: Math.max(0, routes.length - ROUTE_CAP),
      };
    });
}

module.exports = { TYPES, ROUTE_CAP, integrationLines };
