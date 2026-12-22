/**
 * The trail "Where you are" (ADR tapestry-explorer-connections/0001 Decision 2): its model and rules, as pure functions.
 * The route's spelling and the page an address names are explorerAddress.js's (Decision 1); this module says what a link,
 * a tab and each step of the trail open, how many steps an address keeps, what a gone step becomes, how the trail folds,
 * how a long name is cut, what each step reads, and rule (f)'s route from where a node sits (Decision 3's `place`).
 *
 * A step is { table }, { concept }, { node } or { cut: true }. A trail, as linkTo and stepLinks take it, is the route's
 * steps followed by the page in view as a step; the graph step, "Whole graph", is not part of it.
 *
 *   addressOf(target, route)    the address of a target, { concept, tab? } or { node, from? }, with a route: the
 *                               target's path, its tab, from when given, then route, left out when it is empty or, for
 *                               a concept, the table "concepts" alone (Decision 1, "Left out when it adds nothing").
 *                               A node's target may carry advanced: then the node's own path, from, advanced, route
 *                               (ADR tapestry-explorer-nodes/0004 Decision 1)
 *   linkTo(trail, target, { table })  rules (a), (b) and (i), then keep: the address a link opens
 *   tabTo(page, tab)            rule (g): the page on another tab, its route kept
 *   stepLinks(trail)            what each step opens (B25): one entry for the graph step, then one for each step of the
 *                               trail; null for the last step and for a cut marker
 *   keep(route)                 twelve steps at most, counting the graph step and the page: past twelve, the route's
 *                               first step, a cut marker and its last nine
 *   dropGone(route, gone)       each node or concept step whose key is in the Set gone becomes a cut marker, a concept's
 *                               table step with it; neighbouring markers fold into one
 *   fold(items, open)           rule (e): more than six steps, markers not counted, show the first two, { more: n } and
 *                               the last three, unless open
 *   cut(name)                   the middle cut: 32 characters stand; longer, whole words from the start within 14, " … ",
 *                               whole words from the end within 16
 *   stepLabel(step, names, WORDS)  what a step reads: a table its word, a marker X18, the graph step X8, a node or
 *                               concept its name cut, X84 for none, its key cut to 8 until its name is known
 *   ruleF(page, place)          rule (f): the route of a page that carries none. A node page: null while its place is
 *                               unknown, the table "nodes" when it sits nowhere, else "concepts", its concept and the
 *                               table its place maps to. A concept page: "concepts". The graph's tables: none
 *
 * Pure CJS, no requires but ./explorerAddress. Imported by the browser through the `@tapestry/explorerTrail` alias in
 * ui/vite.config.js.
 */

'use strict';

const { conceptsPath, nodesPath, conceptPath, nodePath, relationshipPath, withGraph, writeRoute } = require('./explorerAddress');

const CUT = Object.freeze({ cut: true });
const MAX_STEPS = 12;
// The graph step and the page are two of the twelve, so a route keeps ten steps; past that, its first and its last nine.
const ROUTE_STEPS = MAX_STEPS - 2;
const FOLD_PAST = 6;
const NARROW_FOLD_PAST = 3;
const CUT_AT = 32;
const CUT_START = 14;
const CUT_END = 16;
const ELLIPSIS = String.fromCharCode(0x2026);

// Decision 3: the table each place sits under.
const TABLE_OF = {
  conceptHeader: 'core', jsonSchema: 'core', primaryProperty: 'core', properties: 'core', propertyTreeGraph: 'core',
  conceptGraph: 'core', coreNodesGraph: 'core', superset: 'sets', set: 'sets', property: 'properties', element: 'elements',
};
// B11: a node after these tables is seen from their concept.
const SEEN_FROM = ['elements', 'relationships'];

const isStep = (s) => !!s && !s.cut;
const keyOf = (s) => (s && (s.concept || s.node)) || null;

function mergeCuts(route) {
  const out = [];
  for (const s of route) {
    if (s.cut && out.length && out[out.length - 1].cut) continue;
    out.push(s.cut ? CUT : s);
  }
  return out;
}

function routeParam(route, target) {
  if (!route || !route.length) return '';
  if (target.concept && route.length === 1 && route[0].table === 'concepts') return '';
  return writeRoute(route);
}

function addressOf(target, route, graphKey = null) {
  const params = new URLSearchParams();
  let path;
  if (target.concept) {
    path = conceptPath(target.concept, target.tab);
  } else if (target.relationship) {
    path = relationshipPath(target.relationship.type, target.relationship.from, target.relationship.to);
  } else {
    // Advanced keeps the node's own path, whatever tab the page was on (ADR tapestry-explorer-nodes/0004 Decision 1).
    const advanced = typeof target.advanced === 'string' && target.advanced !== '' ? target.advanced : null;
    path = nodePath(target.node, null, advanced ? null : target.tab);
    if (typeof target.from === 'string' && target.from !== '') params.set('from', target.from);
    if (advanced) params.set('advanced', advanced);
  }
  const r = routeParam(route, target);
  if (r) params.set('route', r);
  const qs = params.toString();
  const base = qs ? `${path}?${qs}` : path;
  return graphKey ? withGraph(base, graphKey) : base;
}

function sameThing(step, target) {
  if (target.concept) return step.concept === target.concept;
  if (target.relationship) {
    const sr = step.relationship;
    const tr = target.relationship;
    return !!(sr && sr.type === tr.type && sr.from === tr.from && sr.to === tr.to);
  }
  return step.node === target.node;
}

function linkTo(trail, target, options = {}) {
  const steps = trail || [];
  let at = -1;
  for (let i = steps.length - 1; i >= 0; i--) if (sameThing(steps[i], target)) { at = i; break; }
  let route;
  if (at >= 0) {
    route = steps.slice(0, at);
  } else {
    route = steps.slice();
    const last = route[route.length - 1];
    if (options.table && !(last && last.table === options.table)) route.push({ table: options.table });
  }
  return addressOf(target, keep(route), options.graph || null);
}

function tabTo(page, tab) {
  const g = page && page.graph ? page.graph : null;
  if (page && page.kind === 'node') return addressOf({ node: page.key, from: page.from, tab }, page.route || [], g);
  return addressOf({ concept: page.key, tab }, page.route || [], g);
}

const readSeen = (seenByNode, key) => {
  if (!seenByNode || !key) return null;
  const v = typeof seenByNode.get === 'function' ? seenByNode.get(key) : seenByNode[key];
  return typeof v === 'string' && v !== '' ? v : null;
};

function routeSeenFrom(steps) {
  if (!Array.isArray(steps) || steps.length < 2) return null;
  const tableStep = steps[steps.length - 1];
  const prevStep = steps[steps.length - 2];
  if (tableStep && SEEN_FROM.includes(tableStep.table) && prevStep && prevStep.concept) {
    return prevStep.concept;
  }
  return null;
}

function stepLinks(trail, seenByNode = null, graphKey = null) {
  const steps = trail || [];
  const rootPath = conceptsPath(graphKey);
  const allNodesPath = nodesPath(graphKey);
  const out = [rootPath];
  steps.forEach((s, i) => {
    if (i === steps.length - 1 || s.cut) { out.push(null); return; }
    if (s.table === 'concepts') { out.push(rootPath); return; }
    if (s.table === 'nodes') { out.push(allNodesPath); return; }
    if (s.table) {
      const prev = steps[i - 1];
      if (prev && prev.concept) {
        out.push(addressOf({ concept: prev.concept, tab: s.table }, steps.slice(0, i - 1), graphKey));
      } else if (prev && prev.node && s.table === 'relationships') {
        const t = steps[i - 2];
        const c = steps[i - 3];
        const from = readSeen(seenByNode, prev.node) || (t && SEEN_FROM.includes(t.table) && c && c.concept ? c.concept : null);
        out.push(addressOf(from ? { node: prev.node, from, tab: 'relationships' } : { node: prev.node, tab: 'relationships' }, steps.slice(0, i - 1), graphKey));
      } else {
        out.push(null);
      }
      return;
    }
    if (s.concept) { out.push(addressOf({ concept: s.concept }, steps.slice(0, i), graphKey)); return; }
    if (s.relationship) { out.push(addressOf({ relationship: s.relationship }, steps.slice(0, i), graphKey)); return; }
    const t = steps[i - 1];
    const c = steps[i - 2];
    const from = readSeen(seenByNode, s.node) || (t && SEEN_FROM.includes(t.table) && c && c.concept ? c.concept : null);
    out.push(addressOf(from ? { node: s.node, from } : { node: s.node }, steps.slice(0, i), graphKey));
  });
  return out;
}

function keep(route) {
  const steps = mergeCuts(route || []);
  if (steps.filter(isStep).length <= ROUTE_STEPS) return steps;
  let start = steps.length;
  for (let n = 0; n < ROUTE_STEPS - 1; ) {
    start -= 1;
    if (isStep(steps[start])) n += 1;
  }
  return mergeCuts([steps[0], CUT, ...steps.slice(start)]);
}

function dropGone(route, gone) {
  const out = [];
  let dropTable = false;
  for (const s of route || []) {
    if (dropTable && s.table) { dropTable = false; out.push(CUT); continue; }
    dropTable = false;
    if (s.relationship && gone && (gone.has(s.relationship.from) || gone.has(s.relationship.to))) {
      out.push(CUT);
      continue;
    }
    const k = keyOf(s);
    if (k && gone && gone.has(k)) {
      out.push(CUT);
      if (s.concept) dropTable = true;
      continue;
    }
    out.push(s);
  }
  return mergeCuts(out);
}

function fold(items, open, narrow = false) {
  const list = items || [];
  const count = list.filter(isStep).length;
  if (narrow) {
    if (open || count <= NARROW_FOLD_PAST) return list;
    let head = 0;
    for (let n = 0; n < 1; head++) if (isStep(list[head])) n += 1;
    let tail = list.length;
    for (let n = 0; n < 2; ) { tail -= 1; if (isStep(list[tail])) n += 1; }
    return [...list.slice(0, head), { more: count - 3 }, ...list.slice(tail)];
  }
  if (open || count <= FOLD_PAST) return list;
  let head = 0;
  for (let n = 0; n < 2; head++) if (isStep(list[head])) n += 1;
  let tail = list.length;
  for (let n = 0; n < 3; ) { tail -= 1; if (isStep(list[tail])) n += 1; }
  return [...list.slice(0, head), { more: count - 5 }, ...list.slice(tail)];
}

function wordsWithin(words, limit) {
  const kept = [];
  let length = -1;
  for (const w of words) {
    if (length + 1 + w.length > limit) break;
    kept.push(w);
    length += 1 + w.length;
  }
  return kept;
}

function cut(name) {
  const whole = String(name === null || name === undefined ? '' : name).trim();
  if (whole.length <= CUT_AT) return whole;
  const words = whole.split(/\s+/);
  const first = wordsWithin(words, CUT_START);
  const last = wordsWithin(words.slice().reverse(), CUT_END).reverse();
  const start = first.length ? first.join(' ') : words[0].slice(0, CUT_START);
  const end = last.length ? last.join(' ') : words[words.length - 1].slice(-CUT_END);
  return `${start} ${ELLIPSIS} ${end}`;
}

function tableLabel(table, WORDS) {
  if (table === 'concepts') return WORDS.X172[0];
  if (table === 'nodes') return WORDS.X172[1];
  if (table === 'picture') return WORDS.X172[2]; // the Picture page's own step, never a route's (Amendment 3)
  if (table === 'health-audit') return WORDS.X172[3]; // the Health Audit page's own step, as the Picture page's
  const i = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships'].indexOf(table);
  return i > 0 ? WORDS.X177[i] : table;
}

function stepLabel(step, names, WORDS) {
  if (step.graph) {
    if (!step.tapestry) return WORDS.X8;
    if (!names || !names.has(step.tapestry)) return String(step.tapestry).slice(0, 8);
    const name = names.get(step.tapestry);
    return name === null || name === undefined || name === '' ? WORDS.X84 : cut(name);
  }
  if (step.cut) return WORDS.X18;
  if (step.search !== undefined) return WORDS.B13.split('{words}').join(String(step.search));
  if (step.table) return tableLabel(step.table, WORDS);
  if (step.relationship) return step.relationship.type;
  const k = keyOf(step);
  if (!names || !names.has(k)) return String(k).slice(0, 8);
  const name = names.get(k);
  return name === null || name === undefined || name === '' ? WORDS.X84 : cut(name);
}

function ruleF(page, place) {
  if (!page) return null;
  if (page.kind === 'concepts' || page.kind === 'nodes' || page.kind === 'picture' || page.kind === 'health-audit' || page.kind === 'search') return [];
  if (page.kind === 'concept') return [{ table: 'concepts' }];
  if (page.kind === 'relationship') {
    if (place === undefined) return null;
    return [...ruleF({ kind: 'node', key: page.from }, place), { node: page.from }, { table: 'relationships' }];
  }
  if (page.kind !== 'node' || place === undefined) return null;
  if (place === null || !place.concept || !TABLE_OF[place.as]) return [{ table: 'nodes' }];
  return [{ table: 'concepts' }, { concept: place.concept.tapestryKey }, { table: TABLE_OF[place.as] }];
}

module.exports = { CUT, addressOf, linkTo, tabTo, routeSeenFrom, stepLinks, keep, dropGone, fold, cut, stepLabel, ruleF };
