'use strict';
/**
 * What export file's suites share (story firmware-from-file #1; ADR firmware-from-file/0001). Its test plan,
 * engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.test-plan.md, says what each suite holds.
 *
 * Generic dummy data only, never the real firmware (the story's Background). It is built on export nostr's world
 * (test/helpers/exportFixtures.js: firmware as an install leaves it, pet and dog, alice's cat), which gives the
 * Tapestry concept, nodes outside the dummy tapestry to link to, another author's concept, and a tapestry (pets and dogs)
 * whose dog concept holds lmdb: values, for offloaded-value.
 *
 * The dummy tapestry ("Widgets and Gadgets"), made by the REAL graph operations on the Cypher engine, then:
 *   widget        graph create-concept; create-set Blue Widgets; add-property size (which brings name, slug and
 *                 description); create-element Sprocket in Blue Widgets
 *   gadget        graph create-concept; add-property partner, enumerated from widget; create-element Cog, whose
 *                 description links [the sprocket](tapestry:<Sprocket>), [Rex](tapestry:<pet's Rex>) and a ghost key no
 *                 node has, and whose partner is tapestry:<Sprocket> as its whole value; add-relationship Cog CITES
 *                 Sprocket (given weight 3, an integer, here on the engine) and Cog CITES Rex (outside the tapestry)
 *   by hand       Sprocket gets a property no list names (color), and its json tag a graphContext, on the engine
 *   the tapestry  a letter the assistant signed, as today's Tapestries UI publishes one (imported by today's builder and
 *                 wired under firmware's tapestry superset): its graph lists widget's and gadget's headers and alice's
 *                 cat header (another author's), imports their two concept graphs, and its description links
 *                 [the sprocket](tapestry:<Sprocket>)
 * dummy() → { w, state, ownEvents, lmdb, keys, addr, expected: { nodes, relationships } }, built once a process. keys and
 * addr name each dummy node (and w.keys the world's); expected.nodes is the tapestryKeys the file must hold (story AC2;
 * ADR Decision 2) and expected.relationships the [from, type, to] addresses among them, HAS_TAG aside (Decision 3).
 *
 * Runs: runFile(opts) is export nostr's runExport (the Cypher engine, the fake relays and strfry import, the spy) with
 * this world. opts.maxNodes shrinks the declaration's MAX_NODES for the call (relayFake.js's exportTiming
 * FILE_MAX_NODES). get(id, caller, graph) is a request.
 * Readers: fileOf(r, id) → { status, headers, text, doc } for a 200 file answer, asserting it is one; neutral(s) the
 * string as the file must write it ({{ASSISTANT_PUBKEY}} for the assistant's key); reportsOf(doc, code); recordAt(doc,
 * address) the node record at a (neutral) address; deepStrings(x) every string in x, and in each string that is JSON.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('./graphOpsSuite');
const X = require('./exportFixtures');
const F = require('./importFixtures');
const CG = require('./cypherGraphFake');
const E = require('./cypherEngine');

const { ROOT, show } = S;
const { TA, KEYS } = X;

const ROUTE = '/api/tapestry/export/file';
const DECL = path.join(ROOT, 'src/operations/catalog/export/file.js');
const PUBKEY_PLACEHOLDER = '{{ASSISTANT_PUBKEY}}';
const KEPT_LABELS = Object.freeze(['ListHeader', 'ListItem', 'ConceptHeader', 'Superset', 'JSONSchema', 'Property', 'Set']);
const KEPT_PROPERTIES = Object.freeze(['aTag', 'name', 'slug', 'tapestryValue', 'content', 'pubkey']);
// dParent is optional: a node whose d-tag hash was computed over a parent's address (ADR firmware-from-file/0001
// Amendment 2; ADR firmware-from-file/0002 Decision 4).
const NODE_RECORD_KEYS = Object.freeze(['address', 'kind', 'labels', 'properties', 'integers', 'tags', 'dParent']);
const REL_RECORD_KEYS = Object.freeze(['type', 'from', 'to', 'properties', 'integers']);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/export/file.js does not exist yet (ADR firmware-from-file/0001 Decision 1)');
}

const get = (id, caller, graph) => ({ id, method: 'GET', url: `${ROUTE}?graph=${encodeURIComponent(graph)}`, caller });
const neutral = (s) => String(s).split(TA).join(PUBKEY_PLACEHOLDER);
const keyLink = (address) => `tapestry:{{KEY:${neutral(address)}}}`;

/** Setup only: an operation's data, or a failure naming the step (never the feature). */
function setupData(a, id, what) { return X.setupData(a, id, `${what} (export file's dummy tapestry)`); }

let DUMMY = null;
function dummy() {
  if (!DUMMY) DUMMY = buildDummy().catch((e) => { DUMMY = null; throw e; });
  return DUMMY;
}

async function buildDummy() {
  const w = await X.world();
  const dir = S.tmp('export-file-dummy-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, X.copy(w.state));
  const keys = {};
  const op = X.op;

  let a = X.runOps(file, [
    op('widget', 'create-concept', { name: 'widget', plural: 'widgets', description: 'A made-up part.' }),
    op('gadget', 'create-concept', { name: 'gadget', plural: 'gadgets' }),
  ]);
  const widget = setupData(a, 'widget', 'graph create-concept widget').concept;
  const gadget = setupData(a, 'gadget', 'graph create-concept gadget').concept;
  keys.widgetHeader = widget.conceptHeader;
  keys.gadgetHeader = gadget.conceptHeader;
  keys.widgetNodes = [...new Set([widget.conceptHeader, ...Object.values(widget.nodes)])];
  keys.gadgetNodes = [...new Set([gadget.conceptHeader, ...Object.values(gadget.nodes)])];
  keys.widgetSuperset = widget.nodes.superset;
  keys.widgetPrimaryProperty = widget.nodes.primaryProperty;
  keys.gadgetPrimaryProperty = gadget.nodes.primaryProperty;
  keys.widgetConceptGraph = widget.nodes.conceptGraph;
  keys.gadgetConceptGraph = gadget.nodes.conceptGraph;

  a = X.runOps(file, [
    op('blue', 'create-set', { parent: keys.widgetSuperset, name: 'Blue Widgets' }),
    op('size', 'add-property', { concept: keys.widgetHeader, name: 'size', type: 'string', description: 'how big it is' }),
    op('partner', 'add-property', { concept: keys.gadgetHeader, name: 'partner', type: 'string', description: 'the widget it works with' }),
  ]);
  keys.blueWidgets = setupData(a, 'blue', 'graph create-set').set.tapestryKey;
  keys.size = setupData(a, 'size', 'graph add-property size').property.property;
  keys.partner = setupData(a, 'partner', 'graph add-property partner').property.property;

  a = X.runOps(file, [
    op('sprocket', 'create-element', { concept: keys.widgetHeader, name: 'Sprocket', set: keys.blueWidgets, fields: { description: 'a toothed wheel' } }),
    op('enumerate', 'enumerate', { property: keys.partner, source: keys.widgetHeader }),
  ]);
  keys.sprocket = setupData(a, 'sprocket', 'graph create-element Sprocket').element.tapestryKey;
  setupData(a, 'enumerate', 'graph enumerate partner from widget');

  keys.ghost = crypto.randomUUID();
  const cogText = `turns [the sprocket](tapestry:${keys.sprocket}), unlike [Rex](tapestry:${w.keys.rex}) or [a ghost](tapestry:${keys.ghost})`;
  a = X.runOps(file, [
    op('cog', 'create-element', { concept: keys.gadgetHeader, name: 'Cog', fields: { description: cogText, partner: `tapestry:${keys.sprocket}` } }),
  ]);
  keys.cog = setupData(a, 'cog', 'graph create-element Cog').element.tapestryKey;
  a = X.runOps(file, [
    op('cites-in', 'add-relationship', { from: keys.cog, type: 'CITES', to: keys.sprocket }),
    op('cites-out', 'add-relationship', { from: keys.cog, type: 'CITES', to: w.keys.rex }),
  ]);
  setupData(a, 'cites-in', 'graph add-relationship Cog CITES Sprocket');
  setupData(a, 'cites-out', 'graph add-relationship Cog CITES Rex');

  // By hand, on the engine: what the graph operations don't make.
  const s = CG.readState(file);
  const one = (q, p, what) => {
    const r = E.run(s, q, p);
    if (!r.rows.length) throw new Error(`export file's dummy tapestry: ${what} matched nothing (test/helpers/fileExportFixtures.js's setup, not the feature's)`);
    return r.rows;
  };
  one('MATCH (a:TapestryNode {tapestryKey: $a})-[r:CITES]->(b:TapestryNode {tapestryKey: $b}) SET r.weight = 3 RETURN type(r) AS t', { a: keys.cog, b: keys.sprocket }, 'the weight of Cog CITES Sprocket');
  one('MATCH (n:TapestryNode {tapestryKey: $k}) SET n.color = \'blue\' RETURN n.tapestryKey AS k', { k: keys.sprocket }, "Sprocket's color");
  const [jsonTag] = one('MATCH (n:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(t) WHERE t.type = \'json\' RETURN t.value AS value, t.uuid AS uuid', { k: keys.sprocket }, "Sprocket's json tag");
  const withContext = { ...JSON.parse(jsonTag.value), graphContext: { local: 'only here' } };
  one('MATCH (t {uuid: $u}) SET t.value = $v RETURN t.uuid AS u', { u: jsonTag.uuid, v: JSON.stringify(withContext) }, "Sprocket's json tag, given a graphContext");

  // The tapestry, as today's Tapestries UI publishes one.
  const addr = {};
  const uuidOf = (k) => { const n = X.nodeByKey(s, k); if (!n) throw new Error(`export file's dummy tapestry found no node ${k}`); return n.props.uuid; };
  for (const name of ['widgetHeader', 'gadgetHeader', 'widgetConceptGraph', 'gadgetConceptGraph', 'blueWidgets', 'sprocket', 'cog', 'size', 'partner']) addr[name] = uuidOf(keys[name]);
  addr.rex = uuidOf(w.keys.rex);
  addr.catHeader = w.addr.catHeader;
  keys.catHeader = w.keys.catHeader;
  const tapestryJson = {
    word: { slug: 'widgets-and-gadgets', name: 'Widgets and Gadgets', wordTypes: ['word'] },
    tapestry: { slug: 'widgets-and-gadgets', title: 'Widgets and Gadgets', description: `parts, starting with [the sprocket](tapestry:${keys.sprocket})` },
    graph: {
      graphType: 'tapestry',
      nodes: [
        { slug: 'concept-header-for-the-concept-of-widgets', uuid: addr.widgetHeader, name: 'widget' },
        { slug: 'concept-header-for-the-concept-of-gadgets', uuid: addr.gadgetHeader, name: 'gadget' },
        { slug: 'concept-header-for-the-concept-of-cats', uuid: addr.catHeader, name: 'cat' },
      ],
      relationshipTypes: [],
      relationships: [],
      imports: [{ slug: 'concept-graph-for-widget', uuid: addr.widgetConceptGraph }, { slug: 'concept-graph-for-gadget', uuid: addr.gadgetConceptGraph }],
    },
  };
  const tapestry = F.letter(KEYS.ta, { kind: 39999, at: 1690002000, tags: [['d', 'tapestry-widgets-and-gadgets-1'], ['name', 'Widgets and Gadgets'], ['z', w.fw.header('tapestry')], ['json', JSON.stringify(tapestryJson)]] });
  F.today(s, tapestry);
  F.wire(s, w.fw.superset('tapestry'), 'HAS_ELEMENT', X.addressOf(tapestry));
  addr.tapestry = X.addressOf(tapestry);
  keys.tapestry = F.nodesAt(s, addr.tapestry)[0].props.tapestryKey;
  keys.tapestryEventId = tapestry.id;
  keys.tapestrySig = tapestry.sig;

  // What the file must hold (story AC2; ADR Decisions 2 and 3).
  const treeOf = (primary) => E.run(s, 'MATCH (p:Property)-[:IS_A_PROPERTY_OF*1..32]->(pp:TapestryNode {tapestryKey: $k}) RETURN DISTINCT p.tapestryKey AS key', { k: primary }).rows.map((r) => r.key);
  const nodes = [...new Set([
    keys.tapestry, ...keys.widgetNodes, ...keys.gadgetNodes, keys.blueWidgets, keys.sprocket, keys.cog,
    ...treeOf(keys.widgetPrimaryProperty), ...treeOf(keys.gadgetPrimaryProperty), keys.size, keys.partner, keys.catHeader,
  ])];
  const inScope = new Set(nodes);
  const relationships = F.relsOf(s)
    .filter((r) => r.type !== 'HAS_TAG' && r.fromNode && r.toNode && inScope.has(r.fromNode.props.tapestryKey) && inScope.has(r.toNode.props.tapestryKey))
    .map((r) => [r.fromNode.props.uuid, r.type, r.toNode.props.uuid]);
  const tagKeys = nodes.flatMap((k) => F.tagsOf(s, X.nodeByKey(s, k)).map((t) => t.props.tapestryKey)).filter(Boolean);

  return { w, state: s, ownEvents: [...w.ownEvents, tapestry], lmdb: w.lmdb, keys, addr, expected: { nodes, relationships, tagKeys } };
}

/** One harness run of export file's world: export nostr's runExport, with MAX_NODES shrunk when maxNodes is given. */
function runFile({ maxNodes = null, exportTiming = {}, ...opts } = {}) {
  const timing = Number.isFinite(maxNodes) ? { ...exportTiming, FILE_MAX_NODES: maxNodes } : exportTiming;
  return X.runExport({ label: 'export-file', ...opts, exportTiming: timing });
}

/** A 200 file answer, asserted to be one: → { status, headers, text, doc }. */
function fileOf(r, id) {
  const x = r.req(id);
  const text = Buffer.from(x.bodyBase64 || '', 'base64').toString('utf8');
  if (!(x.status === 200)) throw new Error(`${id} answers 200 with the file; got ${x.status} ${text.slice(0, 700)}`);
  let doc = null;
  try { doc = JSON.parse(text); } catch (e) { throw new Error(`${id}'s body is one JSON document; it doesn't parse (${e.message}): ${text.slice(0, 300)}`); }
  return { status: x.status, headers: x.headers || {}, text, doc };
}

const reportsOf = (doc, code) => ((doc && doc.reports) || []).filter((r) => (r.report || r.code) === code);
const recordAt = (doc, address) => ((doc && doc.nodes) || []).find((n) => n.address === neutral(address)) || null;

/** Every string in x, and in any string that is itself JSON (a json tag's value), however deep. */
function deepStrings(x, out = []) {
  if (typeof x === 'string') {
    out.push(x);
    if (/^\s*[[{]/.test(x)) { try { deepStrings(JSON.parse(x), out); } catch { /* not JSON */ } }
  } else if (Array.isArray(x)) x.forEach((v) => deepStrings(v, out));
  else if (x && typeof x === 'object') Object.values(x).forEach((v) => deepStrings(v, out));
  return out;
}

/** A document with its export time taken out, for comparing two exports (story AC5). */
function withoutTime(text) { return String(text).replace(/"exportedAt"\s*:\s*"[^"]*"/, '"exportedAt":"<time>"'); }

module.exports = {
  ROOT, ROUTE, DECL, TA, PUBKEY_PLACEHOLDER, KEPT_LABELS, KEPT_PROPERTIES, NODE_RECORD_KEYS, REL_RECORD_KEYS,
  needDecl, get, neutral, keyLink, dummy, runFile, fileOf, reportsOf, recordAt, deepStrings, withoutTime, show,
};
