'use strict';
/**
 * The saved read of the owner's instance that laid out the picture "Concept headers only"
 * (test/fixtures/concept-headers-only/owner-2026-12-19.json), in the two shapes the suites of story
 * tapestry-explorer-concept-headers-only #1 need. Its test plan, "The fixture", says why one read serves both.
 *
 *   keyOf(text)         a made-up tapestryKey, UUID-shaped as KEY_PATTERN asks: the md5 of the text, so the same name
 *                       always gives the same key. Headers are keyed 'header:<name>', supersets and sets 'node:<name>',
 *                       properties 'property:<concept>:<name>', tapestries 'tapestry:<name>'.
 *   names(view)         the concepts in view, in name order: 'whole' for the whole graph, or a tapestry of the fixture.
 *   supersetNames()     Map(concept name → the name of its own superset), as graphState gives each concept one.
 *   answer(view)        graph concept-integration's answer for that view (ADR tapestry-explorer-concept-headers-only/0001
 *                       Decision 1): { pov, kept, leftOut, tapestry, concepts, lines }, each line's routes built from the
 *                       read's rows. On 2026-12-19 neither tapestry nor the sample gains a line under the tapestry rule
 *                       (PRD D66), so a tapestry's lines are the whole graph's between its own concepts.
 *   graphState(opts)    a graphFake state (test/helpers/graphFake.js) that holds the read's structure: each concept
 *                       header with its superset, every IS_A_SUPERSET_OF and HAS_ELEMENT on a route, each ENUMERATES
 *                       with its target in a property tree or a JSON Schema node, and the three tapestries with their
 *                       lists. A graph made of the routes' own relationships gives back the same lines and routes: each
 *                       is a relationship of the owner's graph, and every route of the read is in it.
 *                       opts.author (the pubkey every node carries), opts.oneOffEdges (stored SUBSUMES, HAS_INSTANCE and
 *                       PROVIDES_VALUES_FOR between headers, as the 237 on david.tapestry.ninja), opts.elements (that many
 *                       ordinary elements under each superset) and opts.bulk (that many NostrUser and Set nodes outside).
 */

const crypto = require('crypto');
const path = require('path');

const FIXTURE = path.resolve(__dirname, '..', 'fixtures', 'concept-headers-only', 'owner-2026-12-19.json');
const READ = Object.freeze(require(FIXTURE));

const TYPES = Object.freeze(['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR']);
const POV = Object.freeze({ name: 'everyone', observer: null, cutoff: null, scored: null });

function keyOf(textIn) {
  const h = crypto.createHash('md5').update(String(textIn)).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const headerKey = (name) => keyOf(`header:${name}`);
const nodeKey = (name) => keyOf(`node:${name}`);
const propertyKey = (concept, name) => keyOf(`property:${concept}:${name}`);
const tapestryKey = (name) => keyOf(`tapestry:${name}`);
const ref = (key, name) => ({ tapestryKey: key, name });

/** nameOrder (src/operations/catalog/graph/_conceptParts.js): A to Z without case, then as written, then key. */
function nameOrder(a, b) {
  const an = (a.name || '').toLowerCase();
  const bn = (b.name || '').toLowerCase();
  if (!a.name !== !b.name) return a.name ? -1 : 1;
  if (an !== bn) return an < bn ? -1 : 1;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0;
}

function names(view = 'whole') {
  const inView = view === 'whole' ? READ.headers : READ.tapestries[view];
  if (!inView) throw new Error(`conceptHeadersFixture: no view ${view}`);
  return inView.map((n) => ({ name: n, tapestryKey: headerKey(n) })).sort(nameOrder).map((x) => x.name);
}

/** The read's own superset of each concept: the first node of a route from it or to it, or its ENUMERATES superset. */
function supersetNames() {
  const out = new Map();
  for (const r of [...READ.subsumes, ...READ.hasInstance]) out.set(r.a, r.route[0]);
  for (const r of READ.subsumes) out.set(r.b, r.route[r.route.length - 1]);
  for (const r of READ.providesValuesFor) out.set(r.a, r.superset);
  for (const h of READ.headers) if (!out.has(h)) out.set(h, `superset for the concept of ${h}`);
  return out;
}

const stepsOf = (route) => route.slice(1).map((n, i) => ({ type: 'IS_A_SUPERSET_OF', from: ref(nodeKey(route[i]), route[i]), to: ref(nodeKey(n), n) }));
const routeKey = (r) => r.map((s) => `${s.from.tapestryKey}>${s.to.tapestryKey}`).join('|');
const byRoute = (a, b) => a.length - b.length || (routeKey(a) < routeKey(b) ? -1 : routeKey(a) > routeKey(b) ? 1 : 0);

function answer(view = 'whole') {
  const shown = names(view);
  const at = new Map(shown.map((n, i) => [n, i]));
  const lines = new Map();
  const line = (type, a, b) => {
    const k = `${type}|${a}|${b}`;
    if (!lines.has(k)) lines.set(k, { type, from: headerKey(a), to: headerKey(b), properties: 0, routes: [], routesLeftOut: 0, a, b, props: new Set() });
    return lines.get(k);
  };
  for (const r of READ.subsumes) if (at.has(r.a) && at.has(r.b)) line('SUBSUMES', r.a, r.b).routes.push(stepsOf(r.route));
  for (const r of READ.hasInstance) {
    if (!at.has(r.a) || !at.has(r.b)) continue;
    const last = r.route[r.route.length - 1];
    line('HAS_INSTANCE', r.a, r.b).routes.push([...stepsOf(r.route), { type: 'HAS_ELEMENT', from: ref(nodeKey(last), last), to: ref(headerKey(r.b), r.b) }]);
  }
  for (const r of READ.providesValuesFor) {
    if (!at.has(r.a) || !at.has(r.b)) continue;
    const l = line('PROVIDES_VALUES_FOR', r.a, r.b);
    const to = r.targetKind === 'schema' ? ref(nodeKey(r.target), r.target) : ref(propertyKey(r.b, r.target), r.target);
    if (r.targetKind === 'property') l.props.add(to.tapestryKey);
    l.routes.push([{ type: 'ENUMERATES', from: ref(nodeKey(r.superset), r.superset), to, toKind: r.targetKind }]);
  }
  const out = [...lines.values()]
    .sort((x, y) => at.get(x.a) - at.get(y.a) || TYPES.indexOf(x.type) - TYPES.indexOf(y.type) || at.get(x.b) - at.get(y.b))
    .map((l) => ({ type: l.type, from: l.from, to: l.to, properties: l.props.size, routes: l.routes.sort(byRoute), routesLeftOut: 0 }));
  return {
    pov: POV,
    kept: shown.length,
    leftOut: 0,
    tapestry: view === 'whole' ? null : { tapestryKey: tapestryKey(view), name: view },
    concepts: shown.map((n) => ({ tapestryKey: headerKey(n), name: n, address: null, author: null, own: true })),
    lines: out,
  };
}

function graphState(opts = {}) {
  const author = opts.author || 'ab'.repeat(32);
  const s = { nodes: [], rels: [], failures: {}, log: [], nextEid: 1 };
  const byKey = new Map();
  const add = (labels, props) => {
    if (props.tapestryKey && byKey.has(props.tapestryKey)) return byKey.get(props.tapestryKey);
    const n = { eid: s.nextEid++, labels, props: { pubkey: author, ...props } };
    s.nodes.push(n);
    if (props.tapestryKey) byKey.set(props.tapestryKey, n);
    return n;
  };
  const seen = new Set();
  const link = (from, type, to) => {
    const k = `${from.eid}|${type}|${to.eid}`;
    if (seen.has(k)) return;
    seen.add(k);
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };
  const header = (n) => add(['ListHeader', 'ConceptHeader', 'TapestryNode'], { tapestryKey: headerKey(n), name: n, uuid: `39998:${author}:${slug(n)}` });
  const sups = supersetNames();
  const supNames = new Set(sups.values());
  const node = (n) => add(['ListItem', supNames.has(n) ? 'Superset' : 'Set', 'TapestryNode'], { tapestryKey: nodeKey(n), name: n, uuid: `39999:${author}:${slug(n)}` });
  for (const h of READ.headers) link(header(h), 'IS_THE_CONCEPT_FOR', node(sups.get(h)));
  const chain = (route) => { for (let i = 1; i < route.length; i++) link(node(route[i - 1]), 'IS_A_SUPERSET_OF', node(route[i])); };
  for (const r of READ.subsumes) chain(r.route);
  for (const r of READ.hasInstance) { chain(r.route); link(node(r.route[r.route.length - 1]), 'HAS_ELEMENT', header(r.b)); }
  const schemaOf = new Map();
  for (const r of READ.providesValuesFor) if (r.targetKind === 'schema') schemaOf.set(r.b, r.target);
  const schema = (b) => {
    const nm = schemaOf.get(b) || `JSON schema for the concept of ${b}`;
    const js = add(['ListItem', 'JSONSchema', 'TapestryNode'], { tapestryKey: nodeKey(nm), name: nm, uuid: `39999:${author}:${slug(nm)}` });
    link(js, 'IS_THE_JSON_SCHEMA_FOR', header(b));
    return js;
  };
  const primary = (b) => {
    const nm = `primary property for ${b}`;
    const p = add(['ListItem', 'Property', 'TapestryNode'], { tapestryKey: propertyKey(b, nm), name: nm, uuid: `39999:${author}:${slug(nm)}` });
    link(p, 'IS_THE_PRIMARY_PROPERTY_FOR', header(b));
    link(p, 'IS_A_PROPERTY_OF', schema(b));
    return p;
  };
  for (const r of READ.providesValuesFor) {
    let target;
    if (r.targetKind === 'schema') target = schema(r.b);
    else {
      target = add(['ListItem', 'Property', 'TapestryNode'], { tapestryKey: propertyKey(r.b, r.target), name: r.target, uuid: `39999:${author}:${slug(`${r.b} ${r.target}`)}` });
      link(target, 'IS_A_PROPERTY_OF', primary(r.b));
    }
    link(node(r.superset), 'ENUMERATES', target);
  }
  for (const [t, members] of Object.entries(READ.tapestries)) {
    const tap = add(['ListItem', 'TapestryNode'], { tapestryKey: tapestryKey(t), name: t, uuid: `39999:${author}:tapestry-${slug(t)}` });
    const tag = add(['NostrEventTag', 'TapestryNode'], { type: 'json', value: JSON.stringify({ graph: { nodes: members.map((m) => ({ uuid: `39998:${author}:${slug(m)}`, slug: slug(m) })) } }) });
    link(tap, 'HAS_TAG', tag);
  }
  if (opts.oneOffEdges) {
    // As stored on david.tapestry.ninja: some copy a line the picture works out, some join two concepts it never joins.
    const pairs = [['SUBSUMES', 'word', 'node type'], ['SUBSUMES', 'graperank', 'web of trust'], ['HAS_INSTANCE', 'concept header', 'word'],
      ['HAS_INSTANCE', 'web of trust', 'graperank'], ['PROVIDES_VALUES_FOR', 'graperank', 'tag'], ['PROVIDES_VALUES_FOR', 'grok bot', 'grok bot']];
    for (const [type, a, b] of pairs) link(header(a), type, header(b));
  }
  for (let i = 0; i < (opts.elements || 0); i++) {
    for (const supName of supNames) {
      const e = add(['ListItem', 'TapestryNode'], { tapestryKey: keyOf(`element:${supName}:${i}`), name: `${supName} element ${i}` });
      link(node(supName), 'HAS_ELEMENT', e);
    }
  }
  for (let i = 0; i < (opts.bulk || 0); i++) {
    if (i % 2 === 0) add(['NostrUser', 'TapestryNode'], { tapestryKey: keyOf(`bulk-user:${i}`), pubkey: String(i).padStart(64, 'c') });
    else add(['Set', 'SetOfNostrUserWotMetricsCards', 'TapestryNode'], { tapestryKey: keyOf(`bulk-set:${i}`), name: `wot card set ${i}` });
  }
  return s;
}

module.exports = { READ, FIXTURE, TYPES, POV, keyOf, headerKey, nodeKey, propertyKey, tapestryKey, nameOrder, names, supersetNames, answer, graphState };
