'use strict';
/**
 * What the ownership suites of import file share (test/operations/import/file-ownership.test.js and
 * file-ownership-orders.test.js): the answer checks, made-up tapestries built and exported by the real operations, a
 * base ("Own Alpha") with a layer on it ("Own Layer"), and small edits of a file's document. Stack-free.
 */

const path = require('path');
const S = require('./graphOpsSuite');
const X = require('./exportFixtures');
const F = require('./importFixtures');
const D = require('./fileExportFixtures');
const I = require('./fileImportFixtures');
const SF = require('./seedFirmwareFixtures');
const CG = require('./cypherGraphFake');
const E = require('./cypherEngine');

const { assert } = S;
const show = (x) => String(S.show(x));
const { P } = I;

const CLASH = 'held-by-another-tapestry';
const NOTHING = 'Nothing was imported.';

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}

function refused(r, id, status, code = null) {
  const x = r.req(id);
  const ok = x.status === status && x.body && x.body.success === false && (!code || x.body.code === code);
  assert(ok, `${id} is refused ${status}${code ? ` ${code}` : ''}; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body;
}

function runOnSeeded({ state, label, requests, cli = undefined, firmwareList = undefined, preload = undefined }) {
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(state));
  const spec = {
    timeoutMs: 60000,
    scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, ...(cli ? { cli } : {}) }],
  };
  if (firmwareList !== undefined) spec.firmwareList = firmwareList;
  if (preload !== undefined) spec.preload = preload;
  const r = S.runHarness(spec, { dir, timeout: 60000 });
  const a = S.answered(r);
  return { req: (id) => a.req(id), cmd: (id) => a.cmd(id), state: () => CG.readState(file), file };
}

/** Build a clean tapestry file exported from a fresh world A instance. */
async function buildPack({ dTag, name, concepts = [], extraNodes = [], extraImports = [], extraRels = [], subTapestries = [] }) {
  const state = F.emptyGraph();
  const fw = X.firmware(state, { key: X.KEYS.ta });
  const ownEvents = [...fw.letters];
  const dir = S.tmp(`own-build-${dTag}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, state);

  const built = new Map();
  if (concepts.length) {
    const a = X.runOps(file, concepts.map((c, i) => X.op(`c${i}`, 'create-concept', {
      name: c.name, plural: c.plural, ...(c.description ? { description: c.description } : {}),
    })));
    concepts.forEach((c, i) => built.set(c.name, X.setupData(a, `c${i}`, `create-concept ${c.name}`).concept));
  }
  const s = CG.readState(file);
  const uuidOf = (k) => X.nodeByKey(s, k).props.uuid;

  const subAddrs = [];
  for (const sub of subTapestries) {
    const subJson = {
      word: { slug: sub.d, name: sub.name, wordTypes: ['word'] },
      tapestry: { slug: sub.d, title: sub.name, description: `${sub.name}.` },
      graph: {
        graphType: 'tapestry',
        nodes: (sub.concepts || []).map((cn) => ({ slug: cn, uuid: uuidOf(built.get(cn).conceptHeader), name: cn })).concat(sub.extraNodes || []),
        relationshipTypes: [],
        relationships: [],
        imports: (sub.concepts || []).map((cn) => ({ slug: `concept-graph-for-${cn}`, uuid: uuidOf(built.get(cn).nodes.conceptGraph) })).concat(sub.extraImports || []),
      },
    };
    const sl = F.letter(X.KEYS.ta, {
      kind: 39999,
      at: 1690002050,
      tags: [['d', sub.d], ['name', sub.name], ['z', fw.header('tapestry')], ['json', JSON.stringify(subJson)]],
    });
    F.today(s, sl);
    F.wire(s, fw.superset('tapestry'), 'HAS_ELEMENT', X.addressOf(sl));
    ownEvents.push(sl);
    subAddrs.push({ slug: sub.d, uuid: X.addressOf(sl), name: sub.name });
  }

  const graphNodes = [
    ...[...built.entries()].map(([cn, c]) => ({ slug: cn, uuid: uuidOf(c.conceptHeader), name: cn })),
    ...subAddrs,
    ...extraNodes,
  ];
  const graphImports = [
    ...[...built.entries()].map(([cn, c]) => ({ slug: `concept-graph-for-${cn}`, uuid: uuidOf(c.nodes.conceptGraph) })),
    ...extraImports,
  ];
  const tapJson = {
    word: { slug: dTag, name, wordTypes: ['word'] },
    tapestry: { slug: dTag, title: name, description: `${name}.` },
    graph: { graphType: 'tapestry', nodes: graphNodes, relationshipTypes: [], relationships: [], imports: graphImports },
  };
  const letter = F.letter(X.KEYS.ta, {
    kind: 39999,
    at: 1690002100,
    tags: [['d', dTag], ['name', name], ['z', fw.header('tapestry')], ['json', JSON.stringify(tapJson)]],
  });
  F.today(s, letter);
  F.wire(s, fw.superset('tapestry'), 'HAS_ELEMENT', X.addressOf(letter));
  ownEvents.push(letter);
  for (const [from, type, to] of extraRels) F.wire(s, from, type, to);
  const tapKey = F.nodesAt(s, X.addressOf(letter))[0].props.tapestryKey;

  const r = D.runFile({ state: s, ownEvents, lmdb: null, label: `own-export-${dTag}`, requests: [D.get('ex', 'owner', tapKey)] });
  const f = D.fileOf(r, 'ex');
  return { text: f.text, doc: f.doc, bytes: Buffer.from(f.text, 'utf8') };
}

/** Add a tapestry node directly on a seeded/world state (as made on the brain). */
function addLocalTapestry(state, ta, { dTag, name, nodes = [], imports = [] }) {
  const tapHeader = `39998:${ta}:tapestry`;
  const tapSup = `39999:${ta}:tapestry-superset`;
  const tapAddr = `39999:${ta}:${dTag}`;
  const tapJson = {
    word: { slug: dTag, name, wordTypes: ['word'] },
    tapestry: { slug: dTag, title: name, description: `${name}.` },
    graph: { graphType: 'tapestry', nodes, relationshipTypes: [], relationships: [], imports },
  };
  E.run(
    state,
    'CREATE (n:ListItem:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: $name, tapestryValue: $name, created_at: 1700000100}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k',
    { u: tapAddr, ta, name },
  );
  const tapNode = I.nodeAt(state, tapAddr);
  for (const [idx, [type, value]] of [['d', dTag], ['name', name], ['z', tapHeader], ['json', JSON.stringify(tapJson)]].entries()) {
    E.run(
      state,
      'MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $tu, type: $type, value: $val}) SET t.tapestryKey = randomUUID() RETURN t.uuid AS u',
      { k: tapNode.props.tapestryKey, tu: `${dTag}-tag-${idx}`, type, val: value },
    );
  }
  if (I.nodeAt(state, tapSup)) F.wire(state, tapSup, 'HAS_ELEMENT', tapAddr);
  return { addr: tapAddr, key: tapNode.props.tapestryKey };
}

/** Export a tapestry from a seeded state (assistant = S.TA). */
function exportFromSeeded(state, tapKey, label, more = {}) {
  const r = D.runFile({
    ...more,
    state: I.copy(state),
    ownEvents: [],
    lmdb: null,
    label,
    env: { TA_PUBKEY: S.TA },
    requests: [D.get('ex', 'owner', tapKey)],
  });
  const f = D.fileOf(r, 'ex');
  return { text: f.text, doc: f.doc, bytes: Buffer.from(f.text, 'utf8') };
}

/** Mutate a concept header's description in a copied file doc. */
function mutateHeaderDesc(doc, slug, newDesc) {
  const out = I.copy(doc);
  const h = out.nodes.find((n) => n.address === `39998:${P}:${slug}`);
  assert(h, `setup: missing header ${slug} in doc`);
  const dTag = h.tags.find((t) => t[0] === 'description');
  if (dTag) dTag[1] = newDesc;
  else h.tags.push(['description', newDesc]);
  const jTag = h.tags.find((t) => t[0] === 'json');
  if (jTag) {
    const parsed = JSON.parse(jTag[1]);
    if (parsed.conceptHeader) parsed.conceptHeader.description = newDesc;
    jTag[1] = JSON.stringify(parsed);
  }
  return { doc: out, bytes: I.bytesOf(out) };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const b = I.worldB();
    const common = { ownEvents: b.ownEvents };
    COMMON = common;

    // ── Base + Layer fixture (shared across multiple tests) ──
    const sBuild = F.emptyGraph();
    const fwA = X.firmware(sBuild, { key: X.KEYS.ta });
    const evA = [...fwA.letters];
    const dirL = S.tmp('own-layered-');
    const fileL = path.join(dirL, 'graph.json');
    CG.writeState(fileL, sBuild);
    const aOps = X.runOps(fileL, [
      X.op('c0', 'create-concept', { name: 'base-item', plural: 'base-items', description: 'Base v1.' }),
      X.op('c1', 'create-concept', { name: 'layer-item', plural: 'layer-items', description: 'Layer v1.' }),
      X.op('c2', 'create-concept', { name: 'unrelated-thing', plural: 'unrelated-things', description: 'Unrelated.' }),
    ]);
    const baseC = X.setupData(aOps, 'c0', 'base-item').concept;
    const layerC = X.setupData(aOps, 'c1', 'layer-item').concept;
    const unrelC = X.setupData(aOps, 'c2', 'unrelated-thing').concept;
    // Also create a base element so we can test layer putting a base element in its own set
    const aOps2 = X.runOps(fileL, [
      X.op('e0', 'create-element', { concept: baseC.conceptHeader, name: 'Base Elem', fields: { description: 'base elem v1' } }),
    ]);
    const baseElemKey = X.setupData(aOps2, 'e0', 'Base Elem').element.tapestryKey;
    const sL = CG.readState(fileL);
    const uuidOf = (k) => X.nodeByKey(sL, k).props.uuid;

    const alphaTap = addLocalTapestry(sL, X.KEYS.ta.pubkey, {
      dTag: 'tapestry-own-alpha',
      name: 'Own Alpha',
      nodes: [{ slug: 'base-item', uuid: uuidOf(baseC.conceptHeader), name: 'base-item' }],
      imports: [{ slug: 'concept-graph-for-base-item', uuid: uuidOf(baseC.nodes.conceptGraph) }],
    });
    const layerTap = addLocalTapestry(sL, X.KEYS.ta.pubkey, {
      dTag: 'tapestry-own-layer',
      name: 'Own Layer',
      nodes: [{ slug: 'layer-item', uuid: uuidOf(layerC.conceptHeader), name: 'layer-item' }],
      imports: [
        { slug: 'tapestry-own-alpha', uuid: alphaTap.addr },
        { slug: 'concept-graph-for-layer-item', uuid: uuidOf(layerC.nodes.conceptGraph) },
      ],
    });
    // Export alpha & layer BEFORE unrelated link
    const expClean = D.runFile({
      state: I.copy(sL), ownEvents: evA, lmdb: null, label: 'own-exp-clean',
      requests: [D.get('alpha', 'owner', alphaTap.key), D.get('layer', 'owner', layerTap.key)],
    });
    const alphaDoc = D.fileOf(expClean, 'alpha').doc;
    const layerDoc = D.fileOf(expClean, 'layer').doc;

    // Export layer from a brain where unrelated-thing CITES base-item (real layer case)
    const sWithUnrelLink = I.copy(sL);
    F.wire(sWithUnrelLink, uuidOf(unrelC.conceptHeader), 'CITES', uuidOf(baseC.conceptHeader));
    const expWithUnrel = D.runFile({
      state: sWithUnrelLink, ownEvents: evA, lmdb: null, label: 'own-exp-unrel',
      requests: [D.get('layer', 'owner', layerTap.key)],
    });
    const layerWithUnrelDoc = D.fileOf(expWithUnrel, 'layer').doc;

    const out = {
      b, common, alphaDoc, layerDoc, layerWithUnrelDoc,
      baseElemAddrP: D.neutral(uuidOf(baseElemKey)),
      // The instance both were exported from, for a test that changes it with the graph operations and exports again.
      source: { state: sL, ownEvents: evA, alphaTap, layerTap, baseC, layerC, baseElemKey },
    };
    // A graph lifecycle seed-firmware made. Only some suites start from it, so the seed runs when a test first reads it;
    // it isn't enumerable, so a copy of the rest, { ...m }, neither runs it nor holds it.
    return Object.defineProperty(out, 'seeded', { get: () => SF.seededState() });
  })();
  return MAIN;
}

function setGraphJson(doc, addr, updater) {
  const node = doc.nodes.find((n) => n.address === addr);
  assert(node, `setup: missing node ${addr}`);
  const jTag = node.tags.find((t) => t[0] === 'json');
  assert(jTag, `setup: missing json tag on ${addr}`);
  const parsed = JSON.parse(jTag[1]);
  updater(parsed);
  jTag[1] = JSON.stringify(parsed);
}

function addPlainGraphNode(doc, { dTag, name, listedNodes = [], listedImports = [] }) {
  const addr = `39999:${P}:${dTag}`;
  const json = {
    word: { slug: dTag, name, wordTypes: ['word'] },
    graph: {
      nodes: listedNodes.map((u) => ({ slug: u.split(':').slice(2).join(':'), uuid: u, name: u.split(':').slice(2).join(':') })),
      relationshipTypes: [],
      relationships: [],
      imports: listedImports.map((u) => ({ slug: u.split(':').slice(2).join(':'), uuid: u })),
    },
  };
  doc.nodes.push({
    address: addr,
    kind: 39999,
    labels: ['ListItem'],
    properties: { name, pubkey: P, tapestryValue: name },
    integers: [],
    tags: [['d', dTag], ['name', name], ['json', JSON.stringify(json)]],
  });
  return addr;
}

function renameDocNode(doc, addr, newName) {
  const out = I.copy(doc);
  const n = out.nodes.find((x) => x.address === addr);
  assert(n, `setup: missing node ${addr}`);
  n.properties.name = newName;
  n.properties.tapestryValue = newName;
  const nt = n.tags.find((t) => t[0] === 'name');
  if (nt) nt[1] = newName;
  else n.tags.push(['name', newName]);
  return { doc: out, bytes: I.bytesOf(out) };
}

/** Put `uuid` in the graph.nodes of the tapestry `tapestry` (the file's root when left out). */
function listNode(doc, uuid, name, tapestry = doc.root) {
  setGraphJson(doc, tapestry, (j) => { j.graph.nodes.push({ slug: name, uuid, name }); });
}

/** Add a relationship with no properties to a file's document. */
function link(doc, from, type, to) {
  doc.relationships.push({ type, from, to, properties: {}, integers: [] });
}

const BASE_TAPESTRY = `39999:${P}:tapestry-own-alpha`;

/** Run `fn`, naming the step in its failure. */
function named(label, fn) {
  try { return fn(); } catch (e) { e.message = `[${label}] ${e.message}`; throw e; }
}

let COMMON = null; // what every run on world B is given; main() sets it
const onWorldB = (state, label, requests) => I.runB({ ...COMMON, state: I.copy(state), label, requests });
const onSeeded = (state, label, requests) => runOnSeeded({ state, label, requests });

/**
 * One step: the file as a dry run, then for real, on `state`; both give `want`, and a refusal changes nothing. Runs on
 * world B after main(), or, with `on` onSeeded, on an instance whose firmware lifecycle seed-firmware installed.
 */
function step(state, label, doc, want, on = onWorldB) {
  const bytes = I.bytesOf(doc);
  const r = on(state, `step-${label.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}`, [I.post('dry', 'owner', bytes, { dryRun: true }), I.post('imp', 'owner', bytes)]);
  if (want === 200) {
    const [dry, real] = named(label, () => [answered(r, 'dry'), answered(r, 'imp')]);
    assert(show(dry.takenOverConcepts) === show(real.takenOverConcepts), `${label}: dry run and real run name the same concepts taken over`);
    const named_ = (list) => show(list.map(({ key, ...h }) => h)); // a node this file makes gets a new key each run
    assert(named_(dry.handedOver) === named_(real.handedOver), `${label}: dry run and real run name the same nodes handed over`);
    assert(named_(dry.notListed) === named_(real.notListed), `${label}: dry run and real run name the same nodes the tapestry doesn't list`);
    return { state: r.state(), data: real };
  }
  const [dry, real] = named(label, () => [refused(r, 'dry', 409, CLASH), refused(r, 'imp', 409, CLASH)]);
  assert(show(dry) === show(real), `${label}: dry run and real run give the same refusal`);
  assert(F.sameGraph(state, r.state()), `${label}: the refusal leaves the graph as it was`);
  return { state, body: real };
}

/** The base's next two versions are taken on `state`, each changing its header, its element and its own node. */
function baseMoves(state, label, { alphaDoc, baseElemAddrP }) {
  let now = state;
  for (const v of ['two', 'three']) {
    const doc = renameDocNode(renameDocNode(alphaDoc, baseElemAddrP, `Base Elem ${v}`).doc, BASE_TAPESTRY, `Own Alpha ${v}`).doc;
    const next = step(now, `${label}: base version ${v}`, mutateHeaderDesc(doc, 'base-item', `Base ${v}.`).doc, 200);
    assert(next.data.counts.changed >= 3, `${label}: the base's version ${v} changes its header, element and tapestry node; got ${show(next.data.counts)}`);
    now = next.state;
  }
}

module.exports = {
  BASE_TAPESTRY, listNode, link, step, onSeeded, baseMoves,
  CLASH, NOTHING, answered, refused, runOnSeeded, buildPack, addLocalTapestry, exportFromSeeded, mutateHeaderDesc, main, setGraphJson, addPlainGraphNode, renameDocNode,
};
