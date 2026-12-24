'use strict';
/**
 * import file — root validation, firmware ownership, left-out link ownership, installed-firmware record guard,
 * tapestry claim refusal & ownership tie-breaker, tapestry add/update summary, layer link lifecycle, duplicate
 * concept keys within one file, and hand-made concept takeover reporting. Run by test/operations.test.js.
 *
 * Stack-free: generic made-up tapestries on world B (test/helpers/fileImportFixtures.js) and seededState()
 * (test/helpers/seedFirmwareFixtures.js).
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const SF = require('../../helpers/seedFirmwareFixtures');
const CG = require('../../helpers/cypherGraphFake');
const E = require('../../helpers/cypherEngine');

const { ROOT, assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — ownership, root, firmware, claims and reporting');
const { post, P, B } = I;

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

function runOnSeeded({ state, label, requests, firmwareList = undefined, preload = undefined }) {
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(state));
  const spec = {
    timeoutMs: 60000,
    scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests }],
  };
  if (firmwareList !== undefined) spec.firmwareList = firmwareList;
  if (preload !== undefined) spec.preload = preload;
  const r = S.runHarness(spec, { dir, timeout: 60000 });
  const a = S.answered(r);
  return { req: (id) => a.req(id), state: () => CG.readState(file), file };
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
function exportFromSeeded(state, tapKey, label) {
  const r = D.runFile({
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
    const seeded = SF.seededState();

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

    return {
      b, common, seeded, alphaDoc, layerDoc, layerWithUnrelDoc,
      baseElemAddrP: D.neutral(uuidOf(baseElemKey)),
    };
  })();
  return MAIN;
}

// ── Root must be a tapestry + unified isTapestry ──
test('FO1: non-tapestry root (word header, word concept graph, hand-made concept, base concept graph) is refused dry & real; new and placeholder roots are taken; three callers agree', async () => {
  const { b, common, seeded, alphaDoc } = await main();

  // 1a. Word header and word concept graph as root on seeded state
  const sWord = I.copy(seeded);
  const wordTap = addLocalTapestry(sWord, S.TA, {
    dTag: 'tapestry-word-root-src',
    name: 'Word Root Src',
    nodes: [{ slug: 'word', uuid: `39998:${S.TA}:word`, name: 'word' }],
    imports: [{ slug: 'word-concept-graph', uuid: `39999:${S.TA}:word-concept-graph` }],
  });
  const wordExport = exportFromSeeded(sWord, wordTap.key, 'fo1-word-exp');
  // Re-root to word header and change word description
  const rootWordHdr = mutateHeaderDesc(wordExport.doc, 'word', 'Changed via word header root.').doc;
  rootWordHdr.root = `39998:${P}:word`;
  const rootWordCG = mutateHeaderDesc(wordExport.doc, 'word', 'Changed via word CG root.').doc;
  rootWordCG.root = `39999:${P}:word-concept-graph`;

  const rWordHdr = runOnSeeded({
    state: seeded, label: 'fo1-word-hdr',
    requests: [post('dry', 'owner', I.bytesOf(rootWordHdr), { dryRun: true }), post('imp', 'owner', I.bytesOf(rootWordHdr))],
  });
  const rWordCG = runOnSeeded({
    state: seeded, label: 'fo1-word-cg',
    requests: [post('dry', 'owner', I.bytesOf(rootWordCG), { dryRun: true }), post('imp', 'owner', I.bytesOf(rootWordCG))],
  });
  for (const [name, runObj] of [['word header root', rWordHdr], ['word concept-graph root', rWordCG]]) {
    const dryB = refused(runObj, 'dry', 409, 'not-a-tapestry');
    const impB = refused(runObj, 'imp', 409, 'not-a-tapestry');
    assert(show(dryB) === show(impB), `${name}: dry and real refusal match`);
    assert(String(impB.error).endsWith(NOTHING), `${name}: ends with Nothing was imported`);
    assert(F.sameGraph(seeded, runObj.state()), `${name}: graph unchanged`);
  }

  // 1b. Hand-made concept header as root, and base tapestry's concept graph as root
  const initBase = I.runB({
    ...common, state: I.copy(b.state), label: 'fo1-init-base',
    requests: [
      post('alpha', 'owner', I.bytesOf(alphaDoc)),
      X.op('hand', 'create-concept', { name: 'hand-solo', plural: 'hand-solos', description: 'Hand solo v1.' }),
    ],
  });
  const stateBase = initBase.state();
  const handPack = await buildPack({ dTag: 'tapestry-hand-src', name: 'Hand Src', concepts: [{ name: 'hand-solo', plural: 'hand-solos', description: 'Changed hand.' }] });
  const rootHand = I.copy(handPack.doc);
  rootHand.root = `39998:${P}:hand-solo`;
  const rootBaseCG = mutateHeaderDesc(alphaDoc, 'base-item', 'Changed via base CG root.').doc;
  rootBaseCG.root = `39999:${P}:base-item-concept-graph`;

  const rHand = I.runB({
    ...common, state: I.copy(stateBase), label: 'fo1-hand-root',
    requests: [post('dry', 'owner', I.bytesOf(rootHand), { dryRun: true }), post('imp', 'owner', I.bytesOf(rootHand))],
  });
  const rBaseCG = I.runB({
    ...common, state: I.copy(stateBase), label: 'fo1-basecg-root',
    requests: [post('dry', 'owner', I.bytesOf(rootBaseCG), { dryRun: true }), post('imp', 'owner', I.bytesOf(rootBaseCG))],
  });
  for (const [name, runObj] of [['hand-made concept root', rHand], ['base concept-graph root', rBaseCG]]) {
    refused(runObj, 'dry', 409, 'not-a-tapestry');
    refused(runObj, 'imp', 409, 'not-a-tapestry');
    assert(F.sameGraph(stateBase, runObj.state()), `${name}: graph unchanged`);
  }

  // 1c. Bare placeholder at root address is new and allowed
  const phRootState = I.copy(b.state);
  E.run(phRootState, 'CREATE (n:NostrEvent:TapestryNode {uuid: $u, kind: 39999, pubkey: $pk}) SET n.tapestryKey = randomUUID() RETURN n.uuid AS u', {
    u: `39999:${B}:tapestry-own-alpha`, pk: B,
  });
  const rPhRoot = I.runB({
    ...common, state: phRootState, label: 'fo1-ph-root',
    requests: [post('dry', 'owner', I.bytesOf(alphaDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(alphaDoc))],
  });
  answered(rPhRoot, 'dry');
  answered(rPhRoot, 'imp');

  // 1d. Unified isTapestry: export/_scope (isTapestry & tapestryKeysAmong), export/file, and import/file (existingTapestries) agree on all 7 node shapes
  const Sc = require(path.join(ROOT, 'src/operations/catalog/export/_scope'));
  const impMod = require(path.join(ROOT, 'src/operations/catalog/import/file'));
  assert(typeof Sc.isTapestry === 'function' && typeof Sc.tapestryKeysAmong === 'function' && typeof Sc.existingTapestries === 'function',
    'export/_scope.js exports unified isTapestry, tapestryKeysAmong, and existingTapestries');
  const hadTa = Object.prototype.hasOwnProperty.call(process.env, 'TA_PUBKEY');
  const savedTa = process.env.TA_PUBKEY;
  process.env.TA_PUBKEY = B;
  try {
    const uState = I.copy(b.state);
    const read = async (q, p) => E.run(uState, q, p || {}, { write: false }).rows;
    const mk = (dTag, { inThread = false, zTag = false, json = null, labels = ['ListItem', 'TapestryNode'] } = {}) => {
      const u = `39999:${B}:${dTag}`;
      const k = E.run(uState, `CREATE (n:${labels.join(':')} {uuid: $u, kind: 39999, pubkey: $b, name: $d, tapestryValue: $d, created_at: 1700000100}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k`, { u, b: B, d: dTag }).rows[0].k;
      if (zTag) E.run(uState, "MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $tu, type: 'z', value: $v}) SET t.tapestryKey = randomUUID()", { k, tu: `${dTag}-z`, v: `39998:${B}:tapestry` });
      if (json !== null) E.run(uState, "MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $tu, type: 'json', value: $v}) SET t.tapestryKey = randomUUID()", { k, tu: `${dTag}-j`, v: JSON.stringify(json) });
      if (inThread) F.wire(uState, `39999:${B}:tapestry-superset`, 'HAS_ELEMENT', u);
      return { k, u };
    };
    const cases = [
      ['class-thread-only', mk('tap-ct', { inThread: true }), true],
      ['z-tag-only', mk('tap-zt', { zTag: true }), true],
      ['json-tapestry-and-graph', mk('tap-jg', { json: { tapestry: { slug: 'tap-jg' }, graph: { nodes: [], imports: [] } } }), true],
      ['graphType-only-no-tapestry-obj', mk('not-tap-gt', { json: { graph: { graphType: 'tapestry', nodes: [], imports: [] } } }), false],
      ['plain-graph', mk('not-tap-g', { json: { graph: { nodes: [], imports: [] } } }), false],
      ['plain-element', mk('not-tap-el', {}), false],
    ];
    const allKeys = cases.map(([, c]) => c.k);
    const viaAmong = await Sc.tapestryKeysAmong(read, allKeys);
    const viaExisting = new Set((await Sc.existingTapestries(read, [B])).map((t) => t.key));
    for (const [label, c, want] of cases) {
      const viaSingle = await Sc.isTapestry(read, c.k);
      assert(viaSingle === want, `isTapestry(${label}) = ${viaSingle}, expected ${want}`);
      assert(viaAmong.has(c.k) === want, `tapestryKeysAmong(${label}) = ${viaAmong.has(c.k)}, expected ${want}`);
      assert(viaExisting.has(c.k) === want, `existingTapestries(${label}) = ${viaExisting.has(c.k)}, expected ${want}`);
    }
    // Also verify export/file itself agrees on graphType-only (400 not-a-tapestry) vs json-tapestry-and-graph (200)
    const expCheck = D.runFile({
      state: I.copy(uState), ownEvents: [], lmdb: null, label: 'fo1-exp-unified', env: { TA_PUBKEY: B },
      requests: [
        D.get('gt', 'owner', cases.find(([l]) => l === 'graphType-only-no-tapestry-obj')[1].k),
        D.get('jg', 'owner', cases.find(([l]) => l === 'json-tapestry-and-graph')[1].k),
      ],
    });
    assert(expCheck.req('gt').status === 400 && expCheck.req('gt').body.code === 'not-a-tapestry',
      `export file refuses graphType-only non-tapestry; got ${expCheck.req('gt').status} ${show(expCheck.req('gt').body)}`);
    assert(expCheck.req('jg').status === 200, `export file accepts tapestry+graph JSON; got ${expCheck.req('jg').status}`);
    assert(typeof impMod.run === 'function', 'import/file loaded cleanly');
  } finally {
    if (hadTa) process.env.TA_PUBKEY = savedTa;
    else delete process.env.TA_PUBKEY;
  }
});

// ── Seeded firmware address is never a file's own ──
test('FO2: firmware node is never a file\'s own (word two-step, local tapestry listing word, concept-header walk, firmware-to-firmware link, seed-firmware still works, unlisted refuses changes)', async () => {
  const { seeded, alphaDoc } = await main();

  // Build tapestry listing word unchanged (exported from seeded instance)
  const sWord = I.copy(seeded);
  const wTap = addLocalTapestry(sWord, S.TA, {
    dTag: 'tapestry-lists-word',
    name: 'Lists Word',
    nodes: [{ slug: 'word', uuid: `39998:${S.TA}:word`, name: 'word' }],
    imports: [{ slug: 'word-concept-graph', uuid: `39999:${S.TA}:word-concept-graph` }],
  });
  const wordOrig = exportFromSeeded(sWord, wTap.key, 'fo2-word-orig');
  const wordChanged = mutateHeaderDesc(wordOrig.doc, 'word', 'Changed word description.');

  // (a) List word unchanged: 200, 0 changed; then change it: 409 ("part of the installed firmware", NOT "belongs to no tapestry"), graph same; then original text: 200, 0 changed
  const rStep1 = runOnSeeded({
    state: seeded, label: 'fo2-a-1',
    requests: [post('s1', 'owner', wordOrig.bytes)],
  });
  const d1 = answered(rStep1, 's1');
  assert(d1.counts.changed === 0, `word unchanged: 0 changed; got ${show(d1.counts)}`);
  const stateAfterStep1 = rStep1.state();

  const rStep2 = runOnSeeded({
    state: stateAfterStep1, label: 'fo2-a-2',
    requests: [post('dry', 'owner', wordChanged.bytes, { dryRun: true }), post('imp', 'owner', wordChanged.bytes)],
  });
  const dry2 = refused(rStep2, 'dry', 409, CLASH);
  const imp2 = refused(rStep2, 'imp', 409, CLASH);
  assert(show(dry2) === show(imp2), 'word change after listing: dry and real refusal match');
  assert(/part of the installed firmware/i.test(String(imp2.error)), `error says part of the installed firmware; got ${show(imp2.error)}`);
  assert(!/belongs to no tapestry/i.test(String(imp2.error)), `error does not say belongs to no tapestry; got ${show(imp2.error)}`);
  assert(F.sameGraph(stateAfterStep1, rStep2.state()), 'word change refusal wrote nothing');

  const rStep3 = runOnSeeded({
    state: stateAfterStep1, label: 'fo2-a-3',
    requests: [post('orig', 'owner', wordOrig.bytes)],
  });
  const d3 = answered(rStep3, 'orig');
  assert(d3.counts.changed === 0, `original text after refusal: 200, 0 changed; got ${show(d3.counts)}`);

  // Also changing/adding a link between two firmware nodes is refused 409 ("part of the installed firmware")
  const fwLinkDoc = I.copy(wordOrig.doc);
  fwLinkDoc.relationships.push({
    type: 'CITES',
    from: `39998:${P}:word`,
    to: `39999:${P}:word-superset`,
    properties: {},
    integers: [],
  });
  const rFwLink = runOnSeeded({
    state: stateAfterStep1, label: 'fo2-fw-link',
    requests: [post('dry', 'owner', I.bytesOf(fwLinkDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(fwLinkDoc))],
  });
  const fwLinkErr = refused(rFwLink, 'imp', 409, CLASH);
  refused(rFwLink, 'dry', 409, CLASH);
  assert(/part of the installed firmware/i.test(String(fwLinkErr.error)), `firmware link refusal names installed firmware; got ${show(fwLinkErr.error)}`);
  assert(F.sameGraph(stateAfterStep1, rFwLink.state()), 'firmware link refusal wrote nothing');

  // (b) Tapestry already made ON THE INSTANCE with word as a member -> its file changing word: 409
  const rLocalWord = runOnSeeded({
    state: sWord, label: 'fo2-b-local',
    requests: [post('dry', 'owner', wordChanged.bytes, { dryRun: true }), post('imp', 'owner', wordChanged.bytes)],
  });
  refused(rLocalWord, 'dry', 409, CLASH);
  const bErr = refused(rLocalWord, 'imp', 409, CLASH);
  assert(/part of the installed firmware/i.test(String(bErr.error)), `local tapestry changing word names installed firmware; got ${show(bErr.error)}`);
  assert(F.sameGraph(sWord, rLocalWord.state()), 'local tapestry refusal wrote nothing');

  // (c) File lists concept-header unchanged, then changes a hand-made concept: 409 (walk must not follow firmware concepts!)
  const sHandOnSeed = runOnSeeded({
    state: seeded, label: 'fo2-c-mkhand',
    requests: [X.op('mk', 'create-concept', { name: 'hand-gem', plural: 'hand-gems', description: 'Hand gem v1.' })],
  }).state();
  const sCH = I.copy(sHandOnSeed);
  const chTap = addLocalTapestry(sCH, S.TA, {
    dTag: 'tapestry-lists-ch',
    name: 'Lists Concept Header',
    nodes: [{ slug: 'concept-header', uuid: `39998:${S.TA}:concept-header`, name: 'concept header' }],
    imports: [{ slug: 'concept-header-concept-graph', uuid: `39999:${S.TA}:concept-header-concept-graph` }],
  });
  const chOrig = exportFromSeeded(sCH, chTap.key, 'fo2-c-exp');
  // chOrig exported from sCH carries hand-gem unchanged because concept-header's superset reaches hand-gem.
  // On target brain (sHandOnSeed), import chOrig unchanged -> 200
  const rCH1 = runOnSeeded({
    state: sHandOnSeed, label: 'fo2-c-1',
    requests: [post('s1', 'owner', chOrig.bytes)],
  });
  answered(rCH1, 's1');
  const stateAfterCH = rCH1.state();
  // Next version of chOrig tries to change hand-gem.
  const chChanged = mutateHeaderDesc(chOrig.doc, 'hand-gem', 'Changed via concept-header!');
  const rCH2 = runOnSeeded({
    state: stateAfterCH, label: 'fo2-c-2',
    requests: [post('dry', 'owner', chChanged.bytes, { dryRun: true }), post('imp', 'owner', chChanged.bytes)],
  });
  refused(rCH2, 'dry', 409, CLASH);
  refused(rCH2, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAfterCH, rCH2.state()), 'concept-header walk did not grant ownership of hand-made concept');

  // (d) lifecycle seed-firmware still succeeds afterwards
  const rSeedAfter = SF.runSeed({
    state: stateAfterStep1, label: 'fo2-d-seed',
    requests: [SF.seed('seed', 'owner')],
  });
  SF.data(rSeedAfter, 'seed');

  // (e) unlisted state: never lets a change through on a guess (409 firmware-list-unavailable)
  const sUnlisted = I.copy(seeded);
  // Remove installed-firmware node + tags so firmwareState() === 'unlisted'
  const recAddr = `39999:${S.TA}:installed-firmware`;
  const gone = new Set(sUnlisted.nodes.filter((n) => n.props && n.props.uuid === recAddr).map((n) => n.eid));
  for (const r of sUnlisted.rels) if (r.type === 'HAS_TAG' && gone.has(r.from)) gone.add(r.to);
  sUnlisted.nodes = sUnlisted.nodes.filter((n) => !gone.has(n.eid));
  sUnlisted.rels = sUnlisted.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  // Install alpha first (new nodes allowed even unlisted, or install on listed then remove list)
  const rInitOnSeed = runOnSeeded({
    state: seeded, label: 'fo2-e-init',
    requests: [post('a1', 'owner', I.bytesOf(alphaDoc))],
  });
  answered(rInitOnSeed, 'a1');
  const sUnlistedWithAlpha = rInitOnSeed.state();
  const gone2 = new Set(sUnlistedWithAlpha.nodes.filter((n) => n.props && n.props.uuid === recAddr).map((n) => n.eid));
  for (const r of sUnlistedWithAlpha.rels) if (r.type === 'HAS_TAG' && gone2.has(r.from)) gone2.add(r.to);
  sUnlistedWithAlpha.nodes = sUnlistedWithAlpha.nodes.filter((n) => !gone2.has(n.eid));
  sUnlistedWithAlpha.rels = sUnlistedWithAlpha.rels.filter((r) => !gone2.has(r.from) && !gone2.has(r.to));

  const alphaV2 = mutateHeaderDesc(alphaDoc, 'base-item', 'Alpha v2 on unlisted.');
  const rUnlisted = runOnSeeded({
    state: sUnlistedWithAlpha, label: 'fo2-e-unlisted', firmwareList: false,
    requests: [post('dry', 'owner', alphaV2.bytes, { dryRun: true }), post('imp', 'owner', alphaV2.bytes)],
  });
  refused(rUnlisted, 'dry', 409, 'firmware-list-unavailable');
  refused(rUnlisted, 'imp', 409, 'firmware-list-unavailable');
  assert(F.sameGraph(sUnlistedWithAlpha, rUnlisted.state()), 'unlisted refusal wrote nothing');
});

// ── Left-out link with neither end own -> link-not-restored ──
test('FO3: left-out link with neither end own (base-to-base, firmware-to-firmware, real exported layer with unrelated link) is reported link-not-restored and never made; own-end link restores', async () => {
  const { b, common, alphaDoc, layerDoc, layerWithUnrelDoc } = await main();
  const init = I.runB({
    ...common, state: I.copy(b.state), label: 'fo3-init',
    requests: [
      post('alpha', 'owner', I.bytesOf(alphaDoc)),
      X.op('unrel', 'create-concept', { name: 'unrelated-thing', plural: 'unrelated-things', description: 'Unrelated.' }),
    ],
  });
  answered(init, 'alpha');
  const stateInit = init.state();

  // Case 1: Extra left-out-link between two base nodes AND between two firmware nodes -> 200, links NOT made, both reported link-not-restored, on first and second import
  const extraLinks = I.copy(layerDoc);
  extraLinks.reports.push(
    { report: 'left-out-link', node: `39998:${P}:base-item`, name: 'base-item', direction: 'out', type: 'CITES', other: `39999:${P}:base-item-schema`, otherName: 'base-item-schema', words: 'left out' },
    { report: 'left-out-link', node: `39998:${P}:word`, name: 'word', direction: 'out', type: 'CITES', other: `39999:${P}:word-superset`, otherName: 'words', words: 'left out' },
  );
  const rExtra = I.runB({
    ...common, state: I.copy(stateInit), label: 'fo3-extra',
    requests: [post('first', 'owner', I.bytesOf(extraLinks)), post('second', 'owner', I.bytesOf(extraLinks))],
  });
  for (const id of ['first', 'second']) {
    const d = answered(rExtra, id);
    const notRest = I.reportsOf(d, 'link-not-restored');
    assert(notRest.some((x) => x.node === `39998:${B}:base-item` && x.other === `39999:${B}:base-item-schema` && /belong to something else/i.test(String(x.words))),
      `${id}: base-to-base left-out link reported link-not-restored; got ${show(notRest)}`);
    assert(notRest.some((x) => x.node === `39998:${B}:word` && x.other === `39999:${B}:word-superset` && /belong to something else/i.test(String(x.words))),
      `${id}: firmware-to-firmware left-out link reported link-not-restored; got ${show(notRest)}`);
  }
  const afterExtra = rExtra.state();
  assert(I.relsBetween(afterExtra, `39998:${B}:base-item`, 'CITES', `39999:${B}:base-item-schema`).length === 0, 'base-to-base left-out link was NOT made');
  assert(I.relsBetween(afterExtra, `39998:${B}:word`, 'CITES', `39999:${B}:word-superset`).length === 0, 'firmware-to-firmware left-out link was NOT made');
  // Layer's own link (concept-header-superset HAS_ELEMENT layer-item) WAS restored!
  assert(I.relsBetween(afterExtra, `39999:${B}:concept-header-superset`, 'HAS_ELEMENT', `39998:${B}:layer-item`).length === 1, 'left-out link with one own end WAS restored');

  // Case 2: Real exported layer from brain where unrelated-thing CITES base-item, imported on brain holding both ends without the link
  const rRealLayer = I.runB({
    ...common, state: I.copy(stateInit), label: 'fo3-real-layer',
    requests: [post('imp', 'owner', I.bytesOf(layerWithUnrelDoc))],
  });
  const dReal = answered(rRealLayer, 'imp');
  assert(I.reportsOf(dReal, 'link-not-restored').some((x) => x.type === 'CITES' && x.node === `39998:${B}:base-item` && x.other === `39998:${B}:unrelated-thing`),
    `real layer reports unrelated-to-base link as link-not-restored; got ${show(dReal.reports)}`);
  assert(I.relsBetween(rRealLayer.state(), `39998:${B}:unrelated-thing`, 'CITES', `39998:${B}:base-item`).length === 0, 'unrelated-to-base link was NOT created');
  assert(I.nodeAt(rRealLayer.state(), `39998:${B}:layer-item`), 'rest of the real layer was imported');
});

// ── Installed-firmware record refused on import + omitted & reported on export file ──
test('FO4: file holding installed-firmware record is refused on instances with and without it; export file leaves it out and reports it', async () => {
  const { seeded, alphaDoc } = await main();
  const recAddrP = `39999:${P}:installed-firmware`;
  const recAddrS = `39999:${S.TA}:installed-firmware`;

  // File containing installed-firmware node (using {{ASSISTANT_PUBKEY}} placeholder so address must be tested after substitution/recompute!)
  const badDoc = I.copy(alphaDoc);
  badDoc.nodes.push({
    address: recAddrP,
    kind: 39999,
    labels: ['ListItem'],
    properties: { name: 'graph: installed firmware', pubkey: P, tapestryValue: 'graph: installed firmware' },
    integers: [],
    tags: [['d', 'installed-firmware'], ['name', 'graph: installed firmware']],
  });
  const badBytes = I.bytesOf(badDoc);

  // Refused on seeded instance (which holds the record)
  const rWith = runOnSeeded({
    state: seeded, label: 'fo4-with',
    requests: [post('dry', 'owner', badBytes, { dryRun: true }), post('imp', 'owner', badBytes)],
  });
  const dWith = refused(rWith, 'dry', 409, 'firmware-record');
  const iWith = refused(rWith, 'imp', 409, 'firmware-record');
  assert(show(dWith) === show(iWith), 'with record: dry and real refusal match');
  assert(/export.*again/i.test(String(iWith.error)), `error tells user to export again; got ${show(iWith.error)}`);
  assert(F.sameGraph(seeded, rWith.state()), 'with record: graph unchanged');

  // Refused on empty graph without the record, AND seed-firmware still succeeds afterwards!
  const empty = F.emptyGraph();
  const rWithout = runOnSeeded({
    state: empty, label: 'fo4-without', firmwareList: false,
    requests: [
      post('dry', 'owner', badBytes, { dryRun: true }),
      post('imp', 'owner', badBytes),
    ],
  });
  refused(rWithout, 'dry', 409, 'firmware-record');
  refused(rWithout, 'imp', 409, 'firmware-record');
  assert(F.sameGraph(empty, rWithout.state()), 'without record: graph unchanged');
  const rInstallAfter = SF.runSeed({
    state: rWithout.state(), label: 'fo4-seed-after', firmwareList: false,
    requests: [SF.seed('seed', 'owner')],
  });
  SF.data(rInstallAfter, 'seed');
  assert(I.nodeAt(rInstallAfter.state(), recAddrS), 'seed-firmware wrote installed-firmware record afterwards');

  // With no firmware installed (state none), the record lock keeps its state check while import still refuses the record.
  const noneWithRec = F.emptyGraph();
  const noneRecKey = E.run(
    noneWithRec,
    'CREATE (n:ListItem:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: $name, tapestryValue: $name, created_at: 1700000100}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k',
    { u: recAddrS, ta: S.TA, name: 'graph: installed firmware' },
  ).rows[0].k;
  const rNoneLock = runOnSeeded({
    state: noneWithRec, label: 'fo4-none-lock', firmwareList: false,
    requests: [
      { id: 'del', method: 'POST', url: '/api/tapestry/graph/delete-node', caller: 'owner', body: { node: noneRecKey, dryRun: true } },
    ],
  });
  const delBody = rNoneLock.req('del').body;
  assert(delBody && delBody.code !== 'firmware-record', `none-state delete-node does not return firmware-record; got ${show(delBody)}`);

  // Export of a tapestry with word as a member on seeded state omits installed-firmware and reports it, and file imports cleanly!
  const sWord = I.copy(seeded);
  const wTap = addLocalTapestry(sWord, S.TA, {
    dTag: 'tapestry-word-exp-rec',
    name: 'Word Export Rec',
    nodes: [{ slug: 'word', uuid: `39998:${S.TA}:word`, name: 'word' }],
    imports: [{ slug: 'word-concept-graph', uuid: `39999:${S.TA}:word-concept-graph` }],
  });
  // Ensure installed-firmware is in word-superset (real seeded state has it in graph-superset and word-superset)
  const expW = exportFromSeeded(sWord, wTap.key, 'fo4-exp-word');
  assert(!expW.doc.nodes.some((n) => n.address === recAddrP), `export file omitted installed-firmware record from doc.nodes`);
  const leftOutRec = expW.doc.reports.filter((r) => r.report === 'left-out-installed-firmware' && r.node === recAddrP);
  assert(leftOutRec.length === 1, `export file reported installed-firmware as left out; got ${show(expW.doc.reports.filter((r) => String(r.node).includes('installed-firmware')))}`);
  const rReimp = runOnSeeded({
    state: seeded, label: 'fo4-reimp-word',
    requests: [post('imp', 'owner', expW.bytes)],
  });
  answered(rReimp, 'imp');
});

// ── Claim refusal, brought-along claim, layer-set-instance, tie-breaker, shared-by-two ──
test('FO5: claims refused outright (concept, concept-graph-only, brought-along tapestry), layer-set-instance blocked while base updates, direct beats gathered, shared-by-two blocks changes', async () => {
  const { b, common, alphaDoc, layerDoc, baseElemAddrP } = await main();
  const alphaV2 = mutateHeaderDesc(alphaDoc, 'base-item', 'Base v2 updated.');

  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo5-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();

  // 1. Claim by listing base-item unchanged in graph.nodes -> 409 dry & real, names node & Own Alpha, says import it instead; Alpha v2 still taken!
  const claimer = await buildPack({
    dTag: 'tapestry-claimer', name: 'Claimer Tap',
    concepts: [{ name: 'base-item', plural: 'base-items', description: 'Base v1.' }],
  });
  const rClaim = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo5-claim',
    requests: [
      post('dry', 'owner', claimer.bytes, { dryRun: true }),
      post('imp', 'owner', claimer.bytes),
      post('base-v2', 'owner', alphaV2.bytes),
    ],
  });
  const cDry = refused(rClaim, 'dry', 409, CLASH);
  const cImp = refused(rClaim, 'imp', 409, CLASH);
  assert(show(cDry) === show(cImp), 'claim dry and real match');
  assert(String(cImp.error).includes('Own Alpha') && /import.*instead of listing/i.test(String(cImp.error)),
    `claim refusal names holding tapestry and says to import it instead; got ${show(cImp.error)}`);
  answered(rClaim, 'base-v2');

  // 2. Claim via base's concept graph ONLY in graph.imports (not in graph.nodes)
  const cgClaimDoc = I.copy(claimer.doc);
  const cgRoot = cgClaimDoc.nodes.find((n) => n.address === cgClaimDoc.root);
  const cgJ = cgRoot.tags.find((t) => t[0] === 'json');
  const parsedCG = JSON.parse(cgJ[1]);
  parsedCG.graph.nodes = []; // only graph.imports holds base-item-concept-graph!
  cgJ[1] = JSON.stringify(parsedCG);
  const rCGClaim = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo5-cg-claim',
    requests: [post('dry', 'owner', I.bytesOf(cgClaimDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(cgClaimDoc))],
  });
  refused(rCGClaim, 'dry', 409, CLASH);
  refused(rCGClaim, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rCGClaim.state()), 'concept-graph-only claim wrote nothing');

  // 3. Claim made by a tapestry the file brings along (not the root!)
  const broughtAlongDoc = I.copy(layerDoc);
  // Add a new brought-along tapestry SubClaimer listed in root's graph.nodes that lists base-item
  const subAddr = `39999:${P}:tapestry-sub-claimer`;
  const subJson = {
    word: { slug: 'tapestry-sub-claimer', name: 'Sub Claimer', wordTypes: ['word'] },
    tapestry: { slug: 'tapestry-sub-claimer', title: 'Sub Claimer', description: 'Sub.' },
    graph: {
      graphType: 'tapestry',
      nodes: [{ slug: 'base-item', uuid: `39998:${P}:base-item`, name: 'base-item' }],
      relationshipTypes: [],
      relationships: [],
      imports: [{ slug: 'concept-graph-for-base-item', uuid: `39999:${P}:base-item-concept-graph` }],
    },
  };
  broughtAlongDoc.nodes.push({
    address: subAddr, kind: 39999, labels: ['ListItem'],
    properties: { name: 'Sub Claimer', pubkey: P, tapestryValue: 'Sub Claimer' },
    integers: [],
    tags: [['d', 'tapestry-sub-claimer'], ['name', 'Sub Claimer'], ['z', `39998:${P}:tapestry`], ['json', JSON.stringify(subJson)]],
  });
  const baRoot = broughtAlongDoc.nodes.find((n) => n.address === broughtAlongDoc.root);
  const baJ = baRoot.tags.find((t) => t[0] === 'json');
  const baParsed = JSON.parse(baJ[1]);
  baParsed.graph.nodes.push({ slug: 'tapestry-sub-claimer', uuid: subAddr, name: 'Sub Claimer' });
  baJ[1] = JSON.stringify(baParsed);
  const rBrought = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo5-brought',
    requests: [post('dry', 'owner', I.bytesOf(broughtAlongDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(broughtAlongDoc))],
  });
  refused(rBrought, 'dry', 409, CLASH);
  refused(rBrought, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rBrought.state()), 'brought-along claim wrote nothing');

  // 4. Layer puts base header AND base element into Layer's own set -> taken 200; next Layer changing either -> 409; Alpha v2 updating both -> 200!
  const layerInSetDoc = I.copy(layerDoc);
  layerInSetDoc.relationships.push(
    { type: 'HAS_ELEMENT', from: `39999:${P}:layer-item-superset`, to: `39998:${P}:base-item`, properties: {}, integers: [] },
    { type: 'HAS_ELEMENT', from: `39999:${P}:layer-item-superset`, to: baseElemAddrP, properties: {}, integers: [] },
  );
  const rLayerSet1 = I.runB({ ...common, state: I.copy(stateAlpha), label: 'fo5-lset-1', requests: [post('l1', 'owner', I.bytesOf(layerInSetDoc))] });
  answered(rLayerSet1, 'l1');
  const stateLayerSet = rLayerSet1.state();

  const layerEditHdr = mutateHeaderDesc(layerInSetDoc, 'base-item', 'Layer tried to edit base header.');
  const layerEditElemDoc = I.copy(layerInSetDoc);
  const beNode = layerEditElemDoc.nodes.find((n) => n.address === baseElemAddrP);
  beNode.properties.name = 'Layer Renamed Base Elem';
  beNode.properties.tapestryValue = 'Layer Renamed Base Elem';

  const rLayerSet2 = I.runB({
    ...common, state: I.copy(stateLayerSet), label: 'fo5-lset-2',
    requests: [
      post('hdr-dry', 'owner', layerEditHdr.bytes, { dryRun: true }),
      post('hdr-imp', 'owner', layerEditHdr.bytes),
      post('el-dry', 'owner', I.bytesOf(layerEditElemDoc), { dryRun: true }),
      post('el-imp', 'owner', I.bytesOf(layerEditElemDoc)),
    ],
  });
  refused(rLayerSet2, 'hdr-dry', 409, CLASH);
  refused(rLayerSet2, 'hdr-imp', 409, CLASH);
  refused(rLayerSet2, 'el-dry', 409, CLASH);
  refused(rLayerSet2, 'el-imp', 409, CLASH);
  assert(F.sameGraph(stateLayerSet, rLayerSet2.state()), 'layer editing base nodes in its set wrote nothing');

  // Base's next version updates BOTH base header and base element -> 200!
  const alphaV2Both = I.copy(alphaV2.doc);
  const aBe = alphaV2Both.nodes.find((n) => n.address === baseElemAddrP);
  aBe.properties.name = 'Base Elem V2';
  aBe.properties.tapestryValue = 'Base Elem V2';
  const rBaseWins = I.runB({ ...common, state: I.copy(stateLayerSet), label: 'fo5-base-wins', requests: [post('a2', 'owner', I.bytesOf(alphaV2Both))] });
  const dBaseWins = answered(rBaseWins, 'a2');
  assert(dBaseWins.counts.changed >= 2, `base updates both base header and base element; got ${show(dBaseWins.counts)}`);

  // 5. Two unrelated tapestries already directly share base-item on the brain: unchanged re-import passes 200; changing by either is 409!
  const sShared = I.copy(stateAlpha);
  addLocalTapestry(sShared, B, {
    dTag: 'tapestry-co-holder',
    name: 'Co Holder',
    nodes: [{ slug: 'base-item', uuid: `39998:${B}:base-item`, name: 'base-item' }],
    imports: [{ slug: 'concept-graph-for-base-item', uuid: `39999:${B}:base-item-concept-graph` }],
  });
  const rShared = I.runB({
    ...common, state: I.copy(sShared), label: 'fo5-shared',
    requests: [
      post('same', 'owner', I.bytesOf(alphaDoc)),
      post('chg-dry', 'owner', alphaV2.bytes, { dryRun: true }),
      post('chg', 'owner', alphaV2.bytes),
    ],
  });
  answered(rShared, 'same');
  refused(rShared, 'chg-dry', 409, CLASH);
  const shErr = refused(rShared, 'chg', 409, CLASH);
  assert(String(shErr.error).includes('Co Holder'), `shared-by-two refusal names Co Holder; got ${show(shErr.error)}`);
});

// ── Tapestries updated & added in dry-run and real-run answers ──
test('FO6: dry run and real run name every tapestry added and updated, and never name an unchanged base as updated', async () => {
  const { b, common, alphaDoc, layerDoc } = await main();
  const alphaV2 = mutateHeaderDesc(alphaDoc, 'base-item', 'Base v2 for FO6.');

  // 1. New root -> named in added, not updated
  const rAdd = I.runB({
    ...common, state: I.copy(b.state), label: 'fo6-add',
    requests: [post('dry', 'owner', I.bytesOf(alphaDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(alphaDoc))],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(rAdd, id);
    assert(d.tapestries && Array.isArray(d.tapestries.added) && Array.isArray(d.tapestries.updated), `${id}: answer has tapestries.{added,updated}; got ${show(d.tapestries)}`);
    assert(d.tapestries.added.length === 1 && d.tapestries.added[0].address === `39999:${B}:tapestry-own-alpha` && typeof d.tapestries.added[0].words === 'string',
      `${id}: added names Own Alpha in plain words; got ${show(d.tapestries)}`);
    assert(d.tapestries.updated.length === 0, `${id}: nothing updated on first import; got ${show(d.tapestries)}`);
  }
  const stateAlpha = rAdd.state();

  // 2. Existing root with a change -> named in updated, not added
  const rUpd = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo6-upd',
    requests: [post('dry', 'owner', alphaV2.bytes, { dryRun: true }), post('imp', 'owner', alphaV2.bytes)],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(rUpd, id);
    assert(d.tapestries.updated.length === 1 && d.tapestries.updated[0].address === `39999:${B}:tapestry-own-alpha` && typeof d.tapestries.updated[0].words === 'string',
      `${id}: updated names Own Alpha in plain words; got ${show(d.tapestries)}`);
    assert(d.tapestries.added.length === 0, `${id}: nothing added on update; got ${show(d.tapestries)}`);
  }

  // 3. Layer carrying existing base unchanged -> names ONLY the layer in added, base in NEITHER
  const rLayer = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo6-layer',
    requests: [post('dry', 'owner', I.bytesOf(layerDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(layerDoc))],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(rLayer, id);
    assert(d.tapestries.added.length === 1 && d.tapestries.added[0].address === `39999:${B}:tapestry-own-layer`,
      `${id}: layer carrying base names only Own Layer as added; got ${show(d.tapestries)}`);
    assert(d.tapestries.updated.length === 0, `${id}: unchanged base is NOT named as updated; got ${show(d.tapestries)}`);
  }

  // 4. Unchanged re-import -> nothing in added or updated
  const rSame = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo6-same',
    requests: [post('dry', 'owner', I.bytesOf(alphaDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(alphaDoc))],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(rSame, id);
    assert(d.tapestries.added.length === 0 && d.tapestries.updated.length === 0, `${id}: unchanged re-import names nothing; got ${show(d.tapestries)}`);
  }
});

// ── Layer's own link to base may be added, changed, and removed; base-to-base stays refused ──
test('FO7: layer adds, changes properties on, and removes its own link to base; base-to-base add/change/remove stay refused', async () => {
  const { b, common, alphaDoc, layerDoc } = await main();
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo7-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();

  const layerV1 = I.copy(layerDoc);
  layerV1.relationships.push({ type: 'CITES', from: `39998:${P}:layer-item`, to: `39998:${P}:base-item`, properties: { weight: 1 }, integers: ['weight'] });
  const layerV2 = I.copy(layerDoc);
  layerV2.relationships.push({ type: 'CITES', from: `39998:${P}:layer-item`, to: `39998:${P}:base-item`, properties: { weight: 2 }, integers: ['weight'] });
  const layerV3 = I.copy(layerDoc); // link removed!

  const rSeq = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo7-seq',
    requests: [
      post('v1', 'owner', I.bytesOf(layerV1)),
      post('v2-dry', 'owner', I.bytesOf(layerV2), { dryRun: true }),
      post('v2', 'owner', I.bytesOf(layerV2)),
      post('v3-dry', 'owner', I.bytesOf(layerV3), { dryRun: true }),
      post('v3', 'owner', I.bytesOf(layerV3)),
    ],
  });
  answered(rSeq, 'v1');
  const d2Dry = answered(rSeq, 'v2-dry');
  const d2 = answered(rSeq, 'v2');
  assert(d2Dry.counts.relationshipsChanged === 1 && d2.counts.relationshipsChanged === 1, `v2 changed layer->base link; got dry=${show(d2Dry.counts)} real=${show(d2.counts)}`);
  const d3Dry = answered(rSeq, 'v3-dry');
  const d3 = answered(rSeq, 'v3');
  assert(d3Dry.counts.relationshipsRemoved === 1 && d3.counts.relationshipsRemoved === 1, `v3 removed layer->base link; got dry=${show(d3Dry.counts)} real=${show(d3.counts)}`);
  assert(I.relsBetween(rSeq.state(), `39998:${B}:layer-item`, 'CITES', `39998:${B}:base-item`).length === 0, 'layer->base link was removed');
  assert(I.relsBetween(rSeq.state(), `39998:${B}:base-item`, 'IS_THE_CONCEPT_FOR', `39999:${B}:base-item-superset`).length === 1, 'base own link intact');

  // Base-to-base links: add, change, and remove are ALL refused dry & real, nothing written
  const alphaWithLink = I.copy(alphaDoc);
  alphaWithLink.relationships.push({ type: 'CITES', from: `39998:${P}:base-item`, to: `39999:${P}:base-item-schema`, properties: { weight: 1 }, integers: ['weight'] });
  const rAlphaLink = I.runB({ ...common, state: I.copy(stateAlpha), label: 'fo7-base-link', requests: [post('a', 'owner', I.bytesOf(alphaWithLink))] });
  answered(rAlphaLink, 'a');
  const stateAlphaLink = rAlphaLink.state();
  const layerCarryBaseLink = I.copy(layerDoc);
  layerCarryBaseLink.relationships.push({ type: 'CITES', from: `39998:${P}:base-item`, to: `39999:${P}:base-item-schema`, properties: { weight: 1 }, integers: ['weight'] });

  const layerAddBase = I.copy(layerCarryBaseLink);
  layerAddBase.relationships.push({ type: 'MENTIONS', from: `39998:${P}:base-item`, to: `39999:${P}:base-item-superset`, properties: {}, integers: [] });
  const layerChgBase = I.copy(layerCarryBaseLink);
  layerChgBase.relationships.find((r) => r.type === 'CITES' && r.from === `39998:${P}:base-item`).properties = { weight: 9 };
  const layerRmBase = I.copy(layerDoc); // omits Alpha's CITES base-to-base link

  for (const [label, doc] of [['add base->base link', layerAddBase], ['change base->base link', layerChgBase], ['remove base->base link', layerRmBase]]) {
    const r = I.runB({
      ...common, state: I.copy(stateAlphaLink), label: `fo7-${label.replace(/[^a-z]/g, '')}`,
      requests: [post('dry', 'owner', I.bytesOf(doc), { dryRun: true }), post('imp', 'owner', I.bytesOf(doc))],
    });
    const dB = refused(r, 'dry', 409, CLASH);
    const iB = refused(r, 'imp', 409, CLASH);
    assert(show(dB) === show(iB), `${label}: dry and real match`);
    assert(F.sameGraph(stateAlphaLink, r.state()), `${label}: wrote nothing`);
  }
});

// ── Duplicate concept keys within one arriving file refused only within the same author ──
test('FO8: a file holding two concept headers with the same concept key is refused only within the same author; different authors pass, export, and re-import', async () => {
  const { b, common, alphaDoc } = await main();
  const dupDoc = I.copy(alphaDoc);
  const origHeader = dupDoc.nodes.find((n) => n.address === `39998:${P}:base-item`);
  const secondHeader = I.copy(origHeader);
  secondHeader.address = `39998:${P}:base-item~1`;
  secondHeader.tags = secondHeader.tags.map((t) => (t[0] === 'd' ? ['d', 'base-item~1'] : t));
  dupDoc.nodes.push(secondHeader);

  const rDup = I.runB({
    ...common, state: I.copy(b.state), label: 'fo8-dup',
    requests: [post('dry', 'owner', I.bytesOf(dupDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(dupDoc))],
  });
  const dBody = refused(rDup, 'dry', 400, 'bad-record');
  const iBody = refused(rDup, 'imp', 400, 'bad-record');
  assert(show(dBody) === show(iBody), 'duplicate concept key (same author): dry and real refusal match');
  assert(String(iBody.error).includes('base-item'), `refusal names the duplicate concept key base-item; got ${show(iBody.error)}`);
  assert(F.sameGraph(b.state, rDup.state()), 'duplicate concept key refusal wrote nothing');

  // Same concept key (cat) by two DIFFERENT authors (assistant and alice) -> accepted dry & real, both present, exportable, and re-importable!
  const alice = X.KEYS.alice;
  const aliceCat = F.letter(alice, {
    kind: 39998,
    at: 1690001000,
    tags: [
      ['d', 'cat'],
      ['name', 'cat'],
      ['names', 'cat', 'cats'],
      ['slug', 'cat'],
      ['json', JSON.stringify({ conceptHeader: { slug: 'cat', oNames: { singular: 'cat', plural: 'cats' }, oKeys: { singular: 'cat', plural: 'cats' } } })],
    ],
  });
  const aliceCatAddr = X.addressOf(aliceCat);
  const ownCatPack = await buildPack({
    dTag: 'tapestry-two-authors-cat',
    name: 'Two Authors Cat',
    concepts: [{ name: 'cat', plural: 'cats', description: 'Own cat concept.' }],
  });
  const twoAuthorDoc = I.copy(ownCatPack.doc);
  twoAuthorDoc.nodes.push({
    address: aliceCatAddr,
    kind: 39998,
    labels: ['ConceptHeader'],
    properties: { name: 'cat', pubkey: alice.pubkey, tapestryValue: 'cat' },
    integers: [],
    tags: [['d', 'cat'], ['name', 'cat'], ['names', 'cat', 'cats'], ['slug', 'cat'], ['json', JSON.stringify({ conceptHeader: { slug: 'cat', oNames: { singular: 'cat', plural: 'cats' }, oKeys: { singular: 'cat', plural: 'cats' } } })]],
  });
  setGraphJson(twoAuthorDoc, twoAuthorDoc.root, (j) => {
    j.graph.nodes.push({ slug: 'cat', uuid: aliceCatAddr, name: 'cat' });
  });
  const rTwoAuth = I.runB({
    ...common, state: I.copy(b.state), label: 'fo8-two-authors',
    requests: [post('dry', 'owner', I.bytesOf(twoAuthorDoc), { dryRun: true }), post('imp', 'owner', I.bytesOf(twoAuthorDoc))],
  });
  answered(rTwoAuth, 'dry');
  answered(rTwoAuth, 'imp');
  const stateTwoAuth = rTwoAuth.state();
  const ownCatAddrB = `39998:${B}:cat`;
  assert(I.nodeAt(stateTwoAuth, ownCatAddrB) && I.nodeAt(stateTwoAuth, aliceCatAddr), 'both own cat and alice cat exist in graph');
  const tapKey = I.keyAt(stateTwoAuth, `39999:${B}:tapestry-two-authors-cat`);
  const expTwoAuth = D.runFile({
    state: I.copy(stateTwoAuth), ownEvents: b.ownEvents, lmdb: null, label: 'fo8-exp-two', env: { TA_PUBKEY: B },
    requests: [D.get('ex', 'owner', tapKey)],
  });
  const expDoc = D.fileOf(expTwoAuth, 'ex');
  assert(expDoc.doc.nodes.some((n) => n.address === `39998:${P}:cat`) && expDoc.doc.nodes.some((n) => n.address === aliceCatAddr),
    'exported file carries both authors\' cat concepts');
  const rReimpSame = I.runB({
    ...common, state: I.copy(stateTwoAuth), label: 'fo8-reimp-same',
    requests: [post('re', 'owner', Buffer.from(expDoc.text, 'utf8'))],
  });
  assert(answered(rReimpSame, 're').counts.changed === 0, 're-importing exported two-author file on same instance passes 200');
  const rReimpFresh = I.runB({
    ...common, state: I.copy(b.state), label: 'fo8-reimp-fresh',
    requests: [post('fresh', 'owner', Buffer.from(expDoc.text, 'utf8'))],
  });
  answered(rReimpFresh, 'fresh');
  assert(I.nodeAt(rReimpFresh.state(), ownCatAddrB) && I.nodeAt(rReimpFresh.state(), aliceCatAddr), 'fresh instance holds both authors\' cat concepts');

  // Distinct concept keys in one file pass 200
  const distinctPack = await buildPack({
    dTag: 'tapestry-distinct-keys',
    name: 'Distinct Keys',
    concepts: [
      { name: 'acorn', plural: 'acorns', description: 'Acorn.' },
      { name: 'pinecone', plural: 'pinecones', description: 'Pinecone.' },
    ],
  });
  const rOk = I.runB({
    ...common, state: I.copy(b.state), label: 'fo8-ok',
    requests: [post('dry', 'owner', distinctPack.bytes, { dryRun: true }), post('imp', 'owner', distinctPack.bytes)],
  });
  answered(rOk, 'dry');
  answered(rOk, 'imp');
});

// ── Hand-made concept taken over named in dry-run & real-run answers ──
test('FO9: hand-made concepts taken over (one and two) are named in dry run and real run; second import names none; changing one is still refused 409', async () => {
  // Run on world A so derived property slugs in property-tree-graph match the pack built on world A.
  const sA = F.emptyGraph();
  const fwA = X.firmware(sA, { key: X.KEYS.ta });
  const commonA = { ownEvents: [...fwA.letters] };
  const packTwo = await buildPack({
    dTag: 'tapestry-takeover-two',
    name: 'Takeover Two',
    concepts: [
      { name: 'pebble', plural: 'pebbles', description: 'A pebble.' },
      { name: 'twig', plural: 'twigs', description: 'A twig.' },
    ],
  });
  const packOne = await buildPack({
    dTag: 'tapestry-takeover-one',
    name: 'Takeover One',
    concepts: [{ name: 'pebble', plural: 'pebbles', description: 'A pebble.' }],
  });

  // 1 hand-made concept
  const sOne = I.runA({
    ...commonA, state: I.copy(sA), label: 'fo9-mk1',
    requests: [X.op('c1', 'create-concept', { name: 'pebble', plural: 'pebbles', description: 'A pebble.' })],
  }).state();
  const rOne = I.runA({
    ...commonA, state: I.copy(sOne), label: 'fo9-take1',
    requests: [
      post('dry', 'owner', packOne.bytes, { dryRun: true }),
      post('imp', 'owner', packOne.bytes),
      post('again-dry', 'owner', packOne.bytes, { dryRun: true }),
      post('again', 'owner', packOne.bytes),
    ],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(rOne, id);
    assert(Array.isArray(d.takenOverConcepts) && d.takenOverConcepts.length === 1, `${id}: names 1 taken-over concept; got ${show(d.takenOverConcepts)}`);
    const hit = d.takenOverConcepts[0];
    assert(hit.name === 'pebble' && hit.address === `39998:${I.TA_A}:pebble`, `${id}: names pebble; got ${show(hit)}`);
    assert(/Takeover One/.test(String(hit.words)) && /later version/i.test(String(hit.words)), `${id}: words say tapestry holds it and later version can change it; got ${show(hit.words)}`);
  }
  for (const id of ['again-dry', 'again']) {
    const d = answered(rOne, id);
    assert(Array.isArray(d.takenOverConcepts) && d.takenOverConcepts.length === 0, `${id}: second import names none; got ${show(d.takenOverConcepts)}`);
  }

  // 2 hand-made concepts
  const sTwo = I.runA({
    ...commonA, state: I.copy(sA), label: 'fo9-mk2',
    requests: [
      X.op('c1', 'create-concept', { name: 'pebble', plural: 'pebbles', description: 'A pebble.' }),
      X.op('c2', 'create-concept', { name: 'twig', plural: 'twigs', description: 'A twig.' }),
    ],
  }).state();
  const rTwo = I.runA({
    ...commonA, state: I.copy(sTwo), label: 'fo9-take2',
    requests: [post('dry', 'owner', packTwo.bytes, { dryRun: true }), post('imp', 'owner', packTwo.bytes)],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(rTwo, id);
    const names = (d.takenOverConcepts || []).map((x) => x.name).sort();
    assert(show(names) === show(['pebble', 'twig']), `${id}: names both hand-made concepts; got ${show(d.takenOverConcepts)}`);
  }

  // First import that would change a hand-made concept is still refused 409 (dry & real)
  const changedPebble = mutateHeaderDesc(packOne.doc, 'pebble', 'Changed pebble description.');
  const rChgHand = I.runA({
    ...commonA, state: I.copy(sOne), label: 'fo9-chg-hand',
    requests: [post('dry', 'owner', changedPebble.bytes, { dryRun: true }), post('imp', 'owner', changedPebble.bytes)],
  });
  refused(rChgHand, 'dry', 409, CLASH);
  refused(rChgHand, 'imp', 409, CLASH);
  assert(F.sameGraph(sOne, rChgHand.state()), 'changing hand-made concept refused and wrote nothing');
});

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

test('FO10a: core link from a base element to a layer header does not move ownership from base', async () => {
  const { b, common, alphaDoc, layerDoc, baseElemAddrP } = await main();
  const layerHeaderAddrP = `39998:${P}:layer-item`;
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo10a-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();
  const alphaV2 = mutateHeaderDesc(renameDocNode(alphaDoc, baseElemAddrP, 'Base Elem V2').doc, 'base-item', 'Base V2.');

  const coreV1 = I.copy(layerDoc);
  coreV1.relationships.push({ type: 'IS_THE_JSON_SCHEMA_FOR', from: baseElemAddrP, to: layerHeaderAddrP, properties: {}, integers: [] });
  const rCore1 = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo10a-1',
    requests: [post('dry', 'owner', I.bytesOf(coreV1), { dryRun: true }), post('imp', 'owner', I.bytesOf(coreV1))],
  });
  const stateAfterCore = rCore1.state();
  if (rCore1.req('imp').status === 409) {
    refused(rCore1, 'dry', 409, CLASH);
    refused(rCore1, 'imp', 409, CLASH);
    assert(F.sameGraph(stateAlpha, stateAfterCore), 'core link refusal leaves graph unchanged');
  } else {
    answered(rCore1, 'dry');
    answered(rCore1, 'imp');
    const coreV2 = renameDocNode(coreV1, baseElemAddrP, 'Layer Core Edit');
    const rCore2 = I.runB({
      ...common, state: I.copy(stateAfterCore), label: 'fo10a-2',
      requests: [post('dry', 'owner', coreV2.bytes, { dryRun: true }), post('imp', 'owner', coreV2.bytes)],
    });
    refused(rCore2, 'dry', 409, CLASH);
    refused(rCore2, 'imp', 409, CLASH);
    assert(F.sameGraph(stateAfterCore, rCore2.state()), 'core link edit refusal leaves graph unchanged');
  }
  const rb = I.runB({ ...common, state: I.copy(stateAfterCore), label: 'fo10a-base', requests: [post('b2', 'owner', alphaV2.bytes)] });
  assert(answered(rb, 'b2').counts.changed >= 2, 'base updates both header and element');
});

test('FO10b: gathering a base element in a layer set then listing or editing it never moves ownership from base', async () => {
  const { b, common, alphaDoc, layerDoc, baseElemAddrP } = await main();
  const layerRootP = layerDoc.root;
  const layerSupAddrP = `39999:${P}:layer-item-superset`;
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo10b-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();
  const alphaV2 = mutateHeaderDesc(renameDocNode(alphaDoc, baseElemAddrP, 'Base Elem V2').doc, 'base-item', 'Base V2.');

  // Step 1: gather base element in layer set (allowed).
  const gatherV1 = I.copy(layerDoc);
  gatherV1.relationships.push({ type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseElemAddrP, properties: {}, integers: [] });
  const rGather1 = I.runB({ ...common, state: I.copy(stateAlpha), label: 'fo10b-1', requests: [post('imp', 'owner', I.bytesOf(gatherV1))] });
  answered(rGather1, 'imp');
  const stateGathered = rGather1.state();

  // Step 2: list it unchanged in graph.nodes (refused).
  const gatherListV2 = I.copy(gatherV1);
  setGraphJson(gatherListV2, layerRootP, (j) => {
    j.graph.nodes.push({ slug: 'base-elem', uuid: baseElemAddrP, name: 'Base Elem' });
  });
  const rGL2 = I.runB({
    ...common, state: I.copy(stateGathered), label: 'fo10b-2',
    requests: [post('dry', 'owner', I.bytesOf(gatherListV2), { dryRun: true }), post('imp', 'owner', I.bytesOf(gatherListV2))],
  });
  refused(rGL2, 'dry', 409, CLASH);
  refused(rGL2, 'imp', 409, CLASH);
  assert(F.sameGraph(stateGathered, rGL2.state()), 'gather-then-list refusal leaves graph unchanged');

  // Step 3: edit it (refused).
  const gatherEditV3 = renameDocNode(gatherV1, baseElemAddrP, 'Layer Gather Edit');
  const rGL3 = I.runB({
    ...common, state: I.copy(stateGathered), label: 'fo10b-3',
    requests: [post('dry', 'owner', gatherEditV3.bytes, { dryRun: true }), post('imp', 'owner', gatherEditV3.bytes)],
  });
  refused(rGL3, 'dry', 409, CLASH);
  refused(rGL3, 'imp', 409, CLASH);
  assert(F.sameGraph(stateGathered, rGL3.state()), 'gather-then-edit refusal leaves graph unchanged');

  const rb = I.runB({ ...common, state: I.copy(stateGathered), label: 'fo10b-base', requests: [post('b2', 'owner', alphaV2.bytes)] });
  assert(answered(rb, 'b2').counts.changed >= 2, 'base updates both header and element');
});

test('FO10c: a plain non-tapestry graph imported by a layer cannot claim or take ownership of a base element', async () => {
  const { b, common, alphaDoc, layerDoc, baseElemAddrP } = await main();
  const layerRootP = layerDoc.root;
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo10c-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();
  const alphaV2 = mutateHeaderDesc(renameDocNode(alphaDoc, baseElemAddrP, 'Base Elem V2').doc, 'base-item', 'Base V2.');

  const plainV1 = I.copy(layerDoc);
  const pgAddr = addPlainGraphNode(plainV1, { dTag: 'plain-mid-graph', name: 'Plain Mid Graph', listedNodes: [baseElemAddrP] });
  setGraphJson(plainV1, layerRootP, (j) => {
    j.graph.imports.push({ slug: 'plain-mid-graph', uuid: pgAddr });
  });
  const rPlain1 = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo10c-1',
    requests: [post('dry', 'owner', I.bytesOf(plainV1), { dryRun: true }), post('imp', 'owner', I.bytesOf(plainV1))],
  });
  refused(rPlain1, 'dry', 409, CLASH);
  refused(rPlain1, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rPlain1.state()), 'plain graph between refusal leaves graph unchanged');

  const rb = I.runB({ ...common, state: I.copy(rPlain1.state()), label: 'fo10c-base', requests: [post('b2', 'owner', alphaV2.bytes)] });
  assert(answered(rb, 'b2').counts.changed >= 2, 'base updates both header and element');
});

test('FO10d: a core link from a base tapestry node to a layer header does not enclose the base tapestry', async () => {
  const { b, common, alphaDoc, layerDoc, baseElemAddrP } = await main();
  const baseHeaderAddrP = `39998:${P}:base-item`;
  const baseTapAddrP = `39999:${P}:tapestry-own-alpha`;
  const layerHeaderAddrP = `39998:${P}:layer-item`;
  const layerSupAddrP = `39999:${P}:layer-item-superset`;
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo10d-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();
  const alphaV2 = mutateHeaderDesc(renameDocNode(alphaDoc, baseElemAddrP, 'Base Elem V2').doc, 'base-item', 'Base V2.');

  const encV1 = I.copy(layerDoc);
  encV1.relationships.push(
    { type: 'IS_THE_JSON_SCHEMA_FOR', from: baseTapAddrP, to: layerHeaderAddrP, properties: {}, integers: [] },
    { type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseHeaderAddrP, properties: {}, integers: [] },
    { type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseElemAddrP, properties: {}, integers: [] },
  );
  const rEnc1 = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo10d-1',
    requests: [post('dry', 'owner', I.bytesOf(encV1), { dryRun: true }), post('imp', 'owner', I.bytesOf(encV1))],
  });
  refused(rEnc1, 'dry', 409, CLASH);
  refused(rEnc1, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rEnc1.state()), 'core link from base tapestry node refusal leaves graph unchanged');

  const rb = I.runB({ ...common, state: I.copy(rEnc1.state()), label: 'fo10d-base', requests: [post('b2', 'owner', alphaV2.bytes)] });
  assert(answered(rb, 'b2').counts.changed >= 2, 'base updates both header and element');
});

test('FO10e: non-importing tapestries cannot take or lock out base nodes through supersets, plain graphs, or left-out thread links', async () => {
  const { b, common, alphaDoc, baseElemAddrP } = await main();
  const baseHeaderAddrP = `39998:${P}:base-item`;
  const baseSupAddrP = `39999:${P}:base-item-superset`;
  const baseHdrNode = alphaDoc.nodes.find((n) => n.address === baseHeaderAddrP);
  const baseSupNode = alphaDoc.nodes.find((n) => n.address === baseSupAddrP);
  assert(baseHdrNode && baseSupNode, 'setup: base header and superset in alphaDoc');
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo10e-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();
  const alphaV2 = mutateHeaderDesc(renameDocNode(alphaDoc, baseElemAddrP, 'Base Elem V2').doc, 'base-item', 'Base V2.');

  const otherPack = await buildPack({
    dTag: 'tapestry-other-side',
    name: 'Other Side',
    concepts: [{ name: 'side-item', plural: 'side-items', description: 'Side v1.' }],
  });
  const sideSupP = `39999:${P}:side-item-superset`;
  const sideRootP = otherPack.doc.root;

  // Sub-shape 1: superset above base superset.
  const supAbove = I.copy(otherPack.doc);
  supAbove.nodes.push(I.copy(baseSupNode));
  supAbove.relationships.push({ type: 'IS_A_SUPERSET_OF', from: sideSupP, to: baseSupAddrP, properties: {}, integers: [] });
  const rE1 = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo10e-1',
    requests: [post('dry', 'owner', I.bytesOf(supAbove), { dryRun: true }), post('imp', 'owner', I.bytesOf(supAbove))],
  });
  refused(rE1, 'dry', 409, CLASH);
  refused(rE1, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rE1.state()), 'superset above base superset refusal leaves graph unchanged');
  answered(I.runB({ ...common, state: I.copy(rE1.state()), label: 'fo10e-1-base', requests: [post('b2', 'owner', alphaV2.bytes)] }), 'b2');

  // Sub-shape 2: plain graph listing base header.
  const sidePlain = I.copy(otherPack.doc);
  sidePlain.nodes.push(I.copy(baseHdrNode));
  const pg2Addr = addPlainGraphNode(sidePlain, { dTag: 'side-plain-graph', name: 'Side Plain Graph', listedNodes: [baseHeaderAddrP] });
  setGraphJson(sidePlain, sideRootP, (j) => {
    j.graph.imports.push({ slug: 'side-plain-graph', uuid: pg2Addr });
  });
  const rE2 = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo10e-2',
    requests: [post('dry', 'owner', I.bytesOf(sidePlain), { dryRun: true }), post('imp', 'owner', I.bytesOf(sidePlain))],
  });
  refused(rE2, 'dry', 409, CLASH);
  refused(rE2, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rE2.state()), 'non-importing plain graph refusal leaves graph unchanged');
  answered(I.runB({ ...common, state: I.copy(rE2.state()), label: 'fo10e-2-base', requests: [post('b2', 'owner', alphaV2.bytes)] }), 'b2');

  // Sub-shape 3: node linked into tapestry superset through a left-out-link report.
  const sideLeftOut = I.copy(otherPack.doc);
  sideLeftOut.nodes.push(I.copy(baseHdrNode));
  const t2Addr = addPlainGraphNode(sideLeftOut, { dTag: 'side-thread-node', name: 'Side Thread Node', listedNodes: [baseHeaderAddrP] });
  sideLeftOut.reports.push({
    report: 'left-out-link',
    node: t2Addr,
    name: 'Side Thread Node',
    direction: 'in',
    type: 'HAS_ELEMENT',
    other: `39999:${P}:tapestry-superset`,
    otherName: 'tapestries',
    words: 'left out',
  });
  const rE3 = I.runB({
    ...common, state: I.copy(stateAlpha), label: 'fo10e-3',
    requests: [post('dry', 'owner', I.bytesOf(sideLeftOut), { dryRun: true }), post('imp', 'owner', I.bytesOf(sideLeftOut))],
  });
  refused(rE3, 'dry', 409, CLASH);
  refused(rE3, 'imp', 409, CLASH);
  assert(F.sameGraph(stateAlpha, rE3.state()), 'left-out-link tapestry thread refusal leaves graph unchanged');
  answered(I.runB({ ...common, state: I.copy(rE3.state()), label: 'fo10e-3-base', requests: [post('b2', 'owner', alphaV2.bytes)] }), 'b2');
});

test('FO11: a hand-made concept placed in a tapestry set without listing is named in takenOverConcepts (dry run and real)', async () => {
  const { b, common } = await main();
  const sHand = I.runB({
    ...common, state: I.copy(b.state), label: 'fo11-mkhand',
    requests: [X.op('h1', 'create-concept', { name: 'lantern', plural: 'lanterns', description: 'Lantern v1.' })],
  }).state();
  const lanternPack = await buildPack({
    dTag: 'tapestry-lantern-src',
    name: 'Lantern Src',
    concepts: [{ name: 'lantern', plural: 'lanterns', description: 'Lantern v1.' }],
  });
  const lanternHdr = lanternPack.doc.nodes.find((n) => n.address === `39998:${P}:lantern`);
  assert(lanternHdr, 'setup: built lantern header');
  const pack = await buildPack({
    dTag: 'tapestry-gather-hand',
    name: 'Gather Hand',
    concepts: [{ name: 'shelf', plural: 'shelves', description: 'Shelf v1.' }],
  });
  const doc = I.copy(pack.doc);
  doc.nodes.push(I.copy(lanternHdr));
  doc.relationships.push({ type: 'HAS_ELEMENT', from: `39999:${P}:shelf-superset`, to: `39998:${P}:lantern`, properties: {}, integers: [] });
  const r = I.runB({
    ...common, state: I.copy(sHand), label: 'fo11-imp',
    requests: [post('dry', 'owner', I.bytesOf(doc), { dryRun: true }), post('imp', 'owner', I.bytesOf(doc))],
  });
  for (const id of ['dry', 'imp']) {
    const d = answered(r, id);
    assert(Array.isArray(d.takenOverConcepts) && d.takenOverConcepts.some((x) => x.address === `39998:${B}:lantern`),
      `${id}: takenOverConcepts must name gathered hand-made concept lantern; got ${show(d.takenOverConcepts)}`);
  }
});

test('FO12: missing or bare-placeholder seeded firmware address in listed state is refused dry & real; seed-firmware still succeeds and real export still imports', async () => {
  const { seeded } = await main();
  const wordAddrS = `39998:${S.TA}:word`;
  const sWord = I.copy(seeded);
  const wTap = addLocalTapestry(sWord, S.TA, {
    dTag: 'tapestry-lists-word-missing',
    name: 'Lists Word Missing',
    nodes: [{ slug: 'word', uuid: wordAddrS, name: 'word' }],
    imports: [{ slug: 'word-concept-graph', uuid: `39999:${S.TA}:word-concept-graph` }],
  });
  const wordExport = exportFromSeeded(sWord, wTap.key, 'fo12-word-exp');

  // Normal seeded instance still accepts the real exported file unchanged.
  const rNormal = runOnSeeded({ state: seeded, label: 'fo12-normal', requests: [post('imp', 'owner', wordExport.bytes)] });
  answered(rNormal, 'imp');

  // (a) word missing from graph while still listed in installed-firmware.
  const sMissing = I.copy(seeded);
  const dropWord = new Set(sMissing.nodes.filter((n) => n.props && n.props.uuid === wordAddrS).map((n) => n.eid));
  for (const r of sMissing.rels) if (r.type === 'HAS_TAG' && dropWord.has(r.from)) dropWord.add(r.to);
  sMissing.nodes = sMissing.nodes.filter((n) => !dropWord.has(n.eid));
  sMissing.rels = sMissing.rels.filter((r) => !dropWord.has(r.from) && !dropWord.has(r.to));
  const rMissing = runOnSeeded({
    state: sMissing, label: 'fo12-missing',
    requests: [post('dry', 'owner', wordExport.bytes, { dryRun: true }), post('imp', 'owner', wordExport.bytes)],
  });
  for (const id of ['dry', 'imp']) {
    const b = refused(rMissing, id, 409, CLASH);
    assert(/part of the installed firmware/i.test(String(b.error)), `${id} missing word names installed firmware; got ${show(b.error)}`);
    assert(b.clashes.some((c) => c.address === wordAddrS && c.firmware === true), `${id} missing word clash carries firmware: true; got ${show(b.clashes)}`);
  }
  assert(F.sameGraph(sMissing, rMissing.state()), 'missing word refusal wrote nothing');
  SF.data(SF.runSeed({ state: rMissing.state(), label: 'fo12-missing-seed', requests: [SF.seed('seed', 'owner')] }), 'seed');

  // (b) word replaced by a bare placeholder while still listed in installed-firmware.
  const sPh = I.copy(sMissing);
  E.run(sPh, 'CREATE (n:NostrEvent:TapestryNode {uuid: $u, kind: 39998, pubkey: $ta}) SET n.tapestryKey = randomUUID() RETURN n.uuid AS u', {
    u: wordAddrS, ta: S.TA,
  });
  const rPh = runOnSeeded({
    state: sPh, label: 'fo12-ph',
    requests: [post('dry', 'owner', wordExport.bytes, { dryRun: true }), post('imp', 'owner', wordExport.bytes)],
  });
  for (const id of ['dry', 'imp']) {
    const b = refused(rPh, id, 409, CLASH);
    assert(/part of the installed firmware/i.test(String(b.error)), `${id} placeholder word names installed firmware; got ${show(b.error)}`);
    assert(b.clashes.some((c) => c.address === wordAddrS && c.firmware === true), `${id} placeholder word clash carries firmware: true; got ${show(b.clashes)}`);
  }
  assert(F.sameGraph(sPh, rPh.state()), 'placeholder word refusal wrote nothing');
  SF.data(SF.runSeed({ state: rPh.state(), label: 'fo12-ph-seed', requests: [SF.seed('seed', 'owner')] }), 'seed');
});

test('FO13: direct listing beats gathered membership when the import order points the other way', async () => {
  const { b, common, alphaDoc, layerDoc } = await main();
  const init = I.runB({ ...common, state: I.copy(b.state), label: 'fo13-init', requests: [post('alpha', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'alpha');
  const stateAlpha = init.state();

  // Layer (importing Alpha) creates a new element inside Alpha's superset AND lists it directly in Layer.graph.nodes.
  const layerElemAddrP = `39999:${P}:layer-listed-elem`;
  const layerV1 = I.copy(layerDoc);
  layerV1.nodes.push({
    address: layerElemAddrP,
    kind: 39999,
    labels: ['ListItem'],
    properties: { name: 'Layer Elem V1', pubkey: P, tapestryValue: 'Layer Elem V1' },
    integers: [],
    tags: [['d', 'layer-listed-elem'], ['name', 'Layer Elem V1']],
  });
  layerV1.relationships.push({ type: 'HAS_ELEMENT', from: `39999:${P}:base-item-superset`, to: layerElemAddrP, properties: {}, integers: [] });
  setGraphJson(layerV1, layerV1.root, (j) => {
    j.graph.nodes.push({ slug: 'layer-listed-elem', uuid: layerElemAddrP, name: 'Layer Elem V1' });
  });
  const rL1 = I.runB({ ...common, state: I.copy(stateAlpha), label: 'fo13-l1', requests: [post('imp', 'owner', I.bytesOf(layerV1))] });
  answered(rL1, 'imp');
  const stateBoth = rL1.state();

  // Layer (direct holder) updates Layer Elem -> 200.
  const layerV2 = renameDocNode(layerV1, layerElemAddrP, 'Layer Elem V2');
  const rL2 = I.runB({ ...common, state: I.copy(stateBoth), label: 'fo13-l2', requests: [post('dry', 'owner', layerV2.bytes, { dryRun: true }), post('imp', 'owner', layerV2.bytes)] });
  assert(answered(rL2, 'dry').counts.changed === 1 && answered(rL2, 'imp').counts.changed === 1, 'layer (direct holder) updates its element');

  // Alpha (gathered-only base) tries to change Layer Elem -> 409.
  const alphaWithElem = I.copy(alphaDoc);
  alphaWithElem.nodes.push(I.copy(layerV2.doc.nodes.find((n) => n.address === layerElemAddrP)));
  const rBaseEdit = I.runB({ ...common, state: I.copy(stateBoth), label: 'fo13-base', requests: [post('dry', 'owner', I.bytesOf(alphaWithElem), { dryRun: true }), post('imp', 'owner', I.bytesOf(alphaWithElem))] });
  refused(rBaseEdit, 'dry', 409, CLASH);
  refused(rBaseEdit, 'imp', 409, CLASH);
  assert(F.sameGraph(stateBoth, rBaseEdit.state()), 'base (gathered only) cannot edit layer element');
});

test('FO14: unread firmware state refuses changes with a working next step that succeeds when followed', async () => {
  const { seeded, alphaDoc } = await main();
  const init = runOnSeeded({ state: seeded, label: 'fo14-init', requests: [post('a1', 'owner', I.bytesOf(alphaDoc))] });
  answered(init, 'a1');
  const stateWithAlpha = init.state();
  const alphaV2 = mutateHeaderDesc(alphaDoc, 'base-item', 'Alpha v2 after unread.');

  // Preload makes the first two ensure() calls fail (dry + real stay unread), then allows the retry to succeed.
  const preloadDir = S.tmp('fo14-preload-');
  const preloadFile = path.join(preloadDir, 'fail-twice.js');
  const stateCounterFile = path.join(preloadDir, 'count.txt');
  fs.writeFileSync(stateCounterFile, '0', 'utf8');
  fs.writeFileSync(preloadFile, `
'use strict';
const fs = require('fs');
const path = require('path');
const R = require(${JSON.stringify(path.join(ROOT, 'src/lib/installedFirmware.js'))});
const origEnsure = R.ensure;
const countFile = ${JSON.stringify(stateCounterFile)};
R.ensure = async function (read, opts) {
  const n = Number(fs.readFileSync(countFile, 'utf8')) + 1;
  fs.writeFileSync(countFile, String(n), 'utf8');
  if (n <= 2) throw new Error('temporary read failure');
  return origEnsure.call(this, read, opts);
};
`, 'utf8');

  const rUnread = runOnSeeded({
    state: stateWithAlpha, label: 'fo14-unread', preload: [preloadFile],
    requests: [
      post('dry', 'owner', alphaV2.bytes, { dryRun: true }),
      post('imp', 'owner', alphaV2.bytes),
      post('retry', 'owner', alphaV2.bytes),
    ],
  });
  const dDry = refused(rUnread, 'dry', 409, 'firmware-list-unavailable');
  const dImp = refused(rUnread, 'imp', 409, 'firmware-list-unavailable');
  assert(/`tapestry import file`/.test(String(dDry.error)) && /`tapestry import file`/.test(String(dImp.error)),
    `unread refusal prescribes running tapestry import file again; got ${show(dImp.error)}`);
  // Following the prescribed step (re-running import file once Neo4j is reachable) succeeds.
  const retried = answered(rUnread, 'retry');
  assert(retried.counts.changed >= 1, `retry after unread succeeds with changes; got ${show(retried.counts)}`);
});

test('FO15: unlisted state refuses link add, change, and remove with zero node changes', async () => {
  const { seeded, alphaDoc } = await main();
  const alphaWithLink = I.copy(alphaDoc);
  alphaWithLink.relationships.push({
    type: 'CITES',
    from: `39998:${P}:base-item`,
    to: `39999:${P}:base-item-schema`,
    properties: { weight: 1 },
    integers: ['weight'],
  });
  const init = runOnSeeded({ state: seeded, label: 'fo15-init', requests: [post('a1', 'owner', I.bytesOf(alphaWithLink))] });
  answered(init, 'a1');
  const sUnlisted = init.state();
  const recAddr = `39999:${S.TA}:installed-firmware`;
  const gone = new Set(sUnlisted.nodes.filter((n) => n.props && n.props.uuid === recAddr).map((n) => n.eid));
  for (const r of sUnlisted.rels) if (r.type === 'HAS_TAG' && gone.has(r.from)) gone.add(r.to);
  sUnlisted.nodes = sUnlisted.nodes.filter((n) => !gone.has(n.eid));
  sUnlisted.rels = sUnlisted.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));

  const linkAdd = I.copy(alphaWithLink);
  linkAdd.relationships.push({ type: 'MENTIONS', from: `39998:${P}:base-item`, to: `39999:${P}:base-item-superset`, properties: {}, integers: [] });
  const linkChg = I.copy(alphaWithLink);
  linkChg.relationships.find((r) => r.type === 'CITES' && r.from === `39998:${P}:base-item`).properties = { weight: 9 };
  const linkRm = I.copy(alphaDoc);

  for (const [label, doc] of [['add-link', linkAdd], ['change-link', linkChg], ['remove-link', linkRm]]) {
    const r = runOnSeeded({
      state: sUnlisted, label: `fo15-${label}`, firmwareList: false,
      requests: [post('dry', 'owner', I.bytesOf(doc), { dryRun: true }), post('imp', 'owner', I.bytesOf(doc))],
    });
    refused(r, 'dry', 409, 'firmware-list-unavailable');
    refused(r, 'imp', 409, 'firmware-list-unavailable');
    assert(F.sameGraph(sUnlisted, r.state()), `${label} on unlisted wrote nothing`);
  }
});

test('FO16: ownership preservation holds for reversed step orders, gathered concept headers, and two layers on one base', async () => {
  const { b, common, alphaDoc, layerDoc, baseElemAddrP } = await main();
  const baseHeaderAddrP = `39998:${P}:base-item`;
  const baseTapAddrP = `39999:${P}:tapestry-own-alpha`;
  const layerRootP = layerDoc.root;
  const layerHeaderAddrP = `39998:${P}:layer-item`;
  const layerSupAddrP = `39999:${P}:layer-item-superset`;
  const alphaV2 = mutateHeaderDesc(renameDocNode(alphaDoc, baseElemAddrP, 'Base Elem V2').doc, 'base-item', 'Base V2.');

  // Layer installed FIRST, then Alpha, then gather-and-list combined in one step.
  const rRevInit = I.runB({ ...common, state: I.copy(b.state), label: 'fo16-rev-init', requests: [post('l', 'owner', I.bytesOf(layerDoc)), post('a', 'owner', I.bytesOf(alphaDoc))] });
  answered(rRevInit, 'l');
  answered(rRevInit, 'a');
  const stateBoth = rRevInit.state();

  const gatherAndList = I.copy(layerDoc);
  gatherAndList.relationships.push({ type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseElemAddrP, properties: {}, integers: [] });
  setGraphJson(gatherAndList, layerRootP, (j) => {
    j.graph.nodes.push({ slug: 'base-elem', uuid: baseElemAddrP, name: 'Base Elem' });
  });
  const rComb = I.runB({ ...common, state: I.copy(stateBoth), label: 'fo16-comb', requests: [post('dry', 'owner', I.bytesOf(gatherAndList), { dryRun: true }), post('imp', 'owner', I.bytesOf(gatherAndList))] });
  refused(rComb, 'dry', 409, CLASH);
  refused(rComb, 'imp', 409, CLASH);

  // Gather base-item header in v1, then list base-item header in v2.
  const gHdr1 = I.copy(layerDoc);
  gHdr1.relationships.push({ type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseHeaderAddrP, properties: {}, integers: [] });
  const rGH1 = I.runB({ ...common, state: I.copy(stateBoth), label: 'fo16-gh1', requests: [post('imp', 'owner', I.bytesOf(gHdr1))] });
  answered(rGH1, 'imp');
  const gHdr2 = I.copy(gHdr1);
  setGraphJson(gHdr2, layerRootP, (j) => {
    j.graph.nodes.push({ slug: 'base-item', uuid: baseHeaderAddrP, name: 'base-item' });
  });
  const rGH2 = I.runB({ ...common, state: I.copy(rGH1.state()), label: 'fo16-gh2', requests: [post('dry', 'owner', I.bytesOf(gHdr2), { dryRun: true }), post('imp', 'owner', I.bytesOf(gHdr2))] });
  refused(rGH2, 'dry', 409, CLASH);
  refused(rGH2, 'imp', 409, CLASH);

  // Set first, then core link from base tapestry node to layer header.
  const setFirst = I.copy(layerDoc);
  setFirst.relationships.push(
    { type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseHeaderAddrP, properties: {}, integers: [] },
    { type: 'HAS_ELEMENT', from: layerSupAddrP, to: baseElemAddrP, properties: {}, integers: [] },
  );
  const rSF1 = I.runB({ ...common, state: I.copy(stateBoth), label: 'fo16-sf1', requests: [post('imp', 'owner', I.bytesOf(setFirst))] });
  answered(rSF1, 'imp');
  const setThenCore = I.copy(setFirst);
  setThenCore.relationships.push({ type: 'IS_THE_JSON_SCHEMA_FOR', from: baseTapAddrP, to: layerHeaderAddrP, properties: {}, integers: [] });
  const rSF2 = I.runB({ ...common, state: I.copy(rSF1.state()), label: 'fo16-sf2', requests: [post('dry', 'owner', I.bytesOf(setThenCore), { dryRun: true }), post('imp', 'owner', I.bytesOf(setThenCore))] });
  refused(rSF2, 'dry', 409, CLASH);
  refused(rSF2, 'imp', 409, CLASH);

  // Two layers on one base: both gather Base Elem (allowed); base still updates; existing Layer 1 not in Helper v2 cannot gain a new direct hold via Helper v2 wiring its superset.
  const helperPack = await buildPack({
    dTag: 'tapestry-helper-two',
    name: 'Helper Two',
    concepts: [{ name: 'helper-item', plural: 'helper-items', description: 'Helper v1.' }],
  });
  const helperSupP = `39999:${P}:helper-item-superset`;
  const rTwo = I.runB({
    ...common, state: I.copy(stateBoth), label: 'fo16-two',
    requests: [post('g1', 'owner', I.bytesOf(gHdr1)), post('h1', 'owner', helperPack.bytes)],
  });
  answered(rTwo, 'g1');
  answered(rTwo, 'h1');
  const stateTwo = rTwo.state();

  // Existing Layer 1 (not in Helper v2's file!) gets its superset linked over helper-item-superset? Add layer-item-superset -[:IS_A_SUPERSET_OF]-> helper-superset in Helper v2!
  const helperV2 = I.copy(helperPack.doc);
  const baseElemNode = alphaDoc.nodes.find((n) => n.address === baseElemAddrP);
  const layerSupNode = layerDoc.nodes.find((n) => n.address === layerSupAddrP);
  helperV2.nodes.push(I.copy(baseElemNode), I.copy(layerSupNode));
  helperV2.relationships.push(
    { type: 'HAS_ELEMENT', from: helperSupP, to: baseElemAddrP, properties: {}, integers: [] },
    { type: 'IS_A_SUPERSET_OF', from: layerSupAddrP, to: helperSupP, properties: {}, integers: [] },
  );
  const rExistingTap = I.runB({
    ...common, state: I.copy(stateTwo), label: 'fo16-existing-tap',
    requests: [post('dry', 'owner', I.bytesOf(helperV2), { dryRun: true }), post('imp', 'owner', I.bytesOf(helperV2))],
  });
  refused(rExistingTap, 'dry', 409, CLASH);
  refused(rExistingTap, 'imp', 409, CLASH);
  assert(F.sameGraph(stateTwo, rExistingTap.state()), 'existing tapestry not in file cannot gain ownership via another file');

  // Existing importing Layer 1 (not in Helper v3) imports a not-yet-created plain graph address.
  // When Helper v3 creates that plain graph listing Alpha's direct header base-item, Layer 1 gains a
  // new direct hold while Alpha still wins by import order — so only Part I over afterTapestries catches it.
  const pendingGraphAddrP = `39999:${P}:pending-plain-graph`;
  const gHdr1WithPending = I.copy(gHdr1);
  setGraphJson(gHdr1WithPending, layerRootP, (j) => {
    j.graph.imports.push({ slug: 'pending-plain-graph', uuid: pendingGraphAddrP });
  });
  const rPendingInit = I.runB({
    ...common, state: I.copy(stateBoth), label: 'fo16-pending-init',
    requests: [post('g1', 'owner', I.bytesOf(gHdr1WithPending)), post('h1', 'owner', helperPack.bytes)],
  });
  answered(rPendingInit, 'g1');
  answered(rPendingInit, 'h1');
  const statePending = rPendingInit.state();

  const helperV3 = I.copy(helperPack.doc);
  const baseHeaderNode = alphaDoc.nodes.find((n) => n.address === baseHeaderAddrP);
  helperV3.nodes.push(I.copy(baseHeaderNode));
  addPlainGraphNode(helperV3, { dTag: 'pending-plain-graph', name: 'Pending Plain Graph', listedNodes: [baseHeaderAddrP] });
  const rExistingDirect = I.runB({
    ...common, state: I.copy(statePending), label: 'fo16-existing-direct',
    requests: [post('dry', 'owner', I.bytesOf(helperV3), { dryRun: true }), post('imp', 'owner', I.bytesOf(helperV3))],
  });
  refused(rExistingDirect, 'dry', 409, CLASH);
  refused(rExistingDirect, 'imp', 409, CLASH);
  assert(F.sameGraph(statePending, rExistingDirect.state()), 'existing importing tapestry cannot gain a new direct hold via another file');

  // Base's next version still updates both base-item and Base Elem.
  answered(I.runB({ ...common, state: I.copy(stateTwo), label: 'fo16-base', requests: [post('b2', 'owner', alphaV2.bytes)] }), 'b2');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
