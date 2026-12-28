'use strict';
/**
 * import file — refuses a clash with another tapestry or a hand-made own node. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md
 *   ADR:   engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *   Plan:  engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.test-plan.md
 *
 * Stack-free: generic made-up tapestries built on world B (test/helpers/fileImportFixtures.js; firmware under KEYS_B)
 * plus a seeded-firmware case on seedFirmwareFixtures.seededState() (under S.TA).
 *
 *   FC1   declaration & listing: import file declares held-by-another-tapestry at 409, and GET /api/tapestry/operations
 *         lists it
 *   FC2   one clashing concept between two tapestries whose content differs: refused 409 held-by-another-tapestry;
 *         every changing own node listed with key, name, reason, existing tapestry and arriving tapestry; nothing written
 *   FC3   three clashing concepts between two tapestries whose content differs: all three concept headers listed;
 *         nothing written
 *   FC4   dry run of clashes: exact same 409 held-by-another-tapestry answer, nothing written
 *   FC5   fifty-plus changing clashes (56 nodes across 7 concepts): every single clash listed in both body.clashes and
 *         body.error with no truncation; nothing written
 *   FC6   concept-key clash at a different address (nonce address carrying the same concept key): refused 409
 *         held-by-another-tapestry with reason 'concept-key' and incomingAddress, dry run and real identical
 *   FC7   same tapestry with nested sub-tapestry: re-import and upgrade succeed with zero false clashes; an unrelated
 *         second tapestry installs cleanly beside it; a clashing third tapestry is refused and attributes the clash to
 *         the enclosing tapestry
 *   FC8   another author's node at the same address in two different tapestries: reused and never changed, not refused
 *   FC9   records: docs/TAPESTRY_GRAPH_FILE.md, docs/GRAPH_OPERATIONS_CATALOG.md and ADR firmware-from-file/0002
 *         Amendment 2 document held-by-another-tapestry, full clash shape (reason, incomingAddress, existingTapestry),
 *         unchanged-node pass-through, hand-made concept protection, exemptions, and remaining boundaries
 *   FC10  unchanged layered tapestries pass 200 (rows 1, 3, 4); row 2 (a separate tapestry listing an already-owned
 *         concept without importing its tapestry) is refused 409 as a claim while the base's next version is taken; a
 *         layered file that alters its base — node content, removed link, changed link, or an added link between two
 *         nodes of another tapestry — is refused 409, while a link from the layer's own node to a base node stays allowed
 *   FC11  hand-made concepts belonging to no tapestry are protected (changed header or core node refused 409 naming
 *         "belongs to no tapestry" and existingTapestry: null; identical content passes 200; same concept key at a
 *         different address refused 409; dry run and real agree)
 *   FC12  bare placeholder filled in (NostrEvent with no created_at, no name, no text and no tags) passes 200 and then
 *         is held by its tapestry: another file can't change it, its concept key counts, and export file includes it, whether
 *         it has a created_at or not; both an ordinary file and a firmware file trying to change seeded
 *         firmware are refused 409 ("part of the installed firmware", never "belongs to no tapestry"), and a hand-made
 *         concept on that same seeded instance is also refused 409
 *   FC13  second clash check inside the write transaction (after tapestryLock): both a concept-key clash arriving
 *         mid-transaction and an initially unchanged node modified mid-transaction are refused 409 and rolled back
 *   FC14  re-importing or upgrading a tapestry when a second concept with the same key already exists at another
 *         address passes 200 (dry run and real) as long as the file neither creates that concept nor changes its key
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
const { test, run } = S.makeSuite('operations: import file — refuses a clash with another tapestry or hand-made node');
const { post, P, B } = I;

const CODE = 'held-by-another-tapestry';
const NOTHING = 'Nothing was imported.';

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}

function refused(r, id, status, code) {
  const x = r.req(id);
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code, `${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body;
}

/** Counts of live nodes, relationships, and import change entries for before/after equality checks. */
function countsOf(state) {
  return {
    nodes: F.live(state).length,
    rels: F.relsOf(state).length,
    changes: I.entriesOf(state).length,
  };
}

/**
 * Build a clean tapestry file exported by the real export file operation on a fresh instance of world A's firmware.
 * concepts: [{ name, plural, description? }], subTapestries: [{ d, name, concepts: [slug] }],
 * withCat: include alice's cat header in graph.nodes, mutateAllNodes: tag every concept node so all 56+ differ.
 */
async function buildTapestryFile({ dTag, name, concepts, withCat = false, subTapestries = [], mutateAllNodes = null }) {
  const state = F.emptyGraph();
  const fw = X.firmware(state, { key: X.KEYS.ta });
  const ownEvents = [...fw.letters];
  let catAddr = null;
  if (withCat) {
    const cat = F.conceptLetters(I.ALICE, 'cat', { at: 1690000700 });
    for (const e of cat.all) F.today(state, e);
    F.label(state, cat.addr.header, ['ConceptHeader']);
    F.label(state, cat.addr.superset, ['Superset']);
    for (const [f, t, to] of F.wiringOf(cat)) F.wire(state, f, t, to);
    catAddr = cat.addr.header;
  }
  const dir = S.tmp(`clash-build-${dTag}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, state);

  const built = new Map();
  const ops = concepts.map((c, i) => X.op(`c${i}`, 'create-concept', { name: c.name, plural: c.plural, ...(c.description ? { description: c.description } : {}) }));
  if (ops.length) {
    const a = X.runOps(file, ops);
    concepts.forEach((c, i) => {
      const res = X.setupData(a, `c${i}`, `create-concept ${c.name} (${dTag})`).concept;
      built.set(c.name, res);
    });
  }

  const s = CG.readState(file);
  const uuidOf = (k) => {
    const n = X.nodeByKey(s, k);
    if (!n) throw new Error(`setup (${dTag}): missing node ${k}`);
    return n.props.uuid;
  };

  if (mutateAllNodes) {
    for (const c of built.values()) {
      for (const k of Object.values(c.nodes)) {
        E.run(
          s,
          "MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $u, type: 'note', value: $v}) SET t.tapestryKey = randomUUID() RETURN t.uuid AS u",
          { k, u: `${dTag}-note-${k}`, v: mutateAllNodes },
        );
      }
    }
  }

  const subAddrs = [];
  for (const sub of subTapestries) {
    const subNodes = sub.concepts.map((cn) => {
      const c = built.get(cn);
      return { slug: cn, uuid: uuidOf(c.conceptHeader), name: cn };
    });
    const subImports = sub.concepts.map((cn) => {
      const c = built.get(cn);
      return { slug: `concept-graph-for-${cn}`, uuid: uuidOf(c.nodes.conceptGraph) };
    });
    const subJson = {
      word: { slug: sub.d, name: sub.name, wordTypes: ['word'] },
      tapestry: { slug: sub.d, title: sub.name, description: `Sub-tapestry ${sub.name}.` },
      graph: { graphType: 'tapestry', nodes: subNodes, relationshipTypes: [], relationships: [], imports: subImports },
    };
    const subLetter = F.letter(X.KEYS.ta, {
      kind: 39999,
      at: 1690002050,
      tags: [['d', sub.d], ['name', sub.name], ['z', fw.header('tapestry')], ['json', JSON.stringify(subJson)]],
    });
    F.today(s, subLetter);
    F.wire(s, fw.superset('tapestry'), 'HAS_ELEMENT', X.addressOf(subLetter));
    ownEvents.push(subLetter);
    subAddrs.push({ slug: sub.d, uuid: X.addressOf(subLetter), name: sub.name });
  }

  const graphNodes = [
    ...[...built.entries()].map(([cn, c]) => ({ slug: cn, uuid: uuidOf(c.conceptHeader), name: cn })),
    ...subAddrs,
    ...(catAddr ? [{ slug: 'cat', uuid: catAddr, name: 'cat' }] : []),
  ];
  const graphImports = [...built.entries()].map(([cn, c]) => ({
    slug: `concept-graph-for-${cn}`,
    uuid: uuidOf(c.nodes.conceptGraph),
  }));
  const tapJson = {
    word: { slug: dTag, name, wordTypes: ['word'] },
    tapestry: { slug: dTag, title: name, description: `Test tapestry ${name}.` },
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
  const tapKey = F.nodesAt(s, X.addressOf(letter))[0].props.tapestryKey;

  const r = D.runFile({ state: s, ownEvents, lmdb: null, label: `clash-export-${dTag}`, requests: [D.get('ex', 'owner', tapKey)] });
  const f = D.fileOf(r, 'ex');
  return { text: f.text, doc: f.doc, bytes: Buffer.from(f.text, 'utf8'), catAddr };
}

/**
 * Build a base tapestry (Alpha) and a layered tapestry (Layer) that imports Alpha through graph.imports on the same
 * instance, plus a third tapestry (SameConcept) that lists the exact same unmodified concept without importing Alpha,
 * and a modified copy of Layer that alters Alpha's concept description.
 */
async function buildLayeredTapestries() {
  const state = F.emptyGraph();
  const fw = X.firmware(state, { key: X.KEYS.ta });
  const ownEvents = [...fw.letters];
  const dir = S.tmp('clash-build-layered-');
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, state);

  const a = X.runOps(file, [
    X.op('c0', 'create-concept', { name: 'base-item', plural: 'base-items', description: 'Shared base concept.' }),
    X.op('c1', 'create-concept', { name: 'layer-item', plural: 'layer-items', description: 'Layered extension concept.' }),
    X.op('c2', 'create-concept', { name: 'peer-item', plural: 'peer-items', description: 'Peer concept.' }),
  ]);
  const baseC = X.setupData(a, 'c0', 'create-concept base-item').concept;
  const layerC = X.setupData(a, 'c1', 'create-concept layer-item').concept;
  const peerC = X.setupData(a, 'c2', 'create-concept peer-item').concept;
  const s = CG.readState(file);
  const uuidOf = (k) => X.nodeByKey(s, k).props.uuid;

  const makeTap = (dTag, title, nodes, imports) => {
    const json = {
      word: { slug: dTag, name: title, wordTypes: ['word'] },
      tapestry: { slug: dTag, title, description: `${title}.` },
      graph: { graphType: 'tapestry', nodes, relationshipTypes: [], relationships: [], imports },
    };
    const letter = F.letter(X.KEYS.ta, {
      kind: 39999,
      at: 1690002100,
      tags: [['d', dTag], ['name', title], ['z', fw.header('tapestry')], ['json', JSON.stringify(json)]],
    });
    F.today(s, letter);
    F.wire(s, fw.superset('tapestry'), 'HAS_ELEMENT', X.addressOf(letter));
    ownEvents.push(letter);
    return { addr: X.addressOf(letter), key: F.nodesAt(s, X.addressOf(letter))[0].props.tapestryKey };
  };

  const alphaTap = makeTap(
    'tapestry-layer-alpha',
    'Layer Alpha',
    [{ slug: 'base-item', uuid: uuidOf(baseC.conceptHeader), name: 'base-item' }],
    [{ slug: 'concept-graph-for-base-item', uuid: uuidOf(baseC.nodes.conceptGraph) }],
  );
  const layerTap = makeTap(
    'tapestry-layer-ext',
    'Layer Extension',
    [{ slug: 'layer-item', uuid: uuidOf(layerC.conceptHeader), name: 'layer-item' }],
    [
      { slug: 'tapestry-layer-alpha', uuid: alphaTap.addr },
      { slug: 'concept-graph-for-layer-item', uuid: uuidOf(layerC.nodes.conceptGraph) },
    ],
  );
  const sameConceptTap = makeTap(
    'tapestry-same-concept',
    'Same Concept Peer',
    [
      { slug: 'base-item', uuid: uuidOf(baseC.conceptHeader), name: 'base-item' },
      { slug: 'peer-item', uuid: uuidOf(peerC.conceptHeader), name: 'peer-item' },
    ],
    [
      { slug: 'concept-graph-for-base-item', uuid: uuidOf(baseC.nodes.conceptGraph) },
      { slug: 'concept-graph-for-peer-item', uuid: uuidOf(peerC.nodes.conceptGraph) },
    ],
  );

  const r = D.runFile({
    state: s,
    ownEvents,
    lmdb: null,
    label: 'clash-export-layered',
    requests: [
      D.get('alpha', 'owner', alphaTap.key),
      D.get('layer', 'owner', layerTap.key),
      D.get('same', 'owner', sameConceptTap.key),
    ],
  });
  const alpha = D.fileOf(r, 'alpha');
  const layer = D.fileOf(r, 'layer');
  const same = D.fileOf(r, 'same');

  // Create a copy of Layer that alters Alpha's base-item header description.
  const alteredDoc = I.copy(layer.doc);
  const baseHeader = alteredDoc.nodes.find((n) => n.address === `39998:${P}:base-item`);
  baseHeader.tags = baseHeader.tags.map((t) => (t[0] === 'description' ? ['description', 'Another base description.'] : t));
  const jTag = baseHeader.tags.find((t) => t[0] === 'json');
  if (jTag) {
    const parsed = JSON.parse(jTag[1]);
    if (parsed.conceptHeader) parsed.conceptHeader.description = 'Another base description.';
    jTag[1] = JSON.stringify(parsed);
  }
  const layerAltered = { doc: alteredDoc, bytes: I.bytesOf(alteredDoc) };

  // Copy of Layer missing one of Alpha's relationships (base-item IS_THE_CONCEPT_FOR base-item-superset).
  const removedLinkDoc = I.copy(layer.doc);
  removedLinkDoc.relationships = removedLinkDoc.relationships.filter(
    (rel) => !(rel.from === `39998:${P}:base-item` && rel.type === 'IS_THE_CONCEPT_FOR' && rel.to === `39999:${P}:base-item-superset`),
  );
  const layerRemovedLink = { doc: removedLinkDoc, bytes: I.bytesOf(removedLinkDoc) };

  // Copy of Layer changing properties on one of Alpha's relationships (base-item IS_THE_CONCEPT_FOR base-item-superset).
  const changedLinkDoc = I.copy(layer.doc);
  const targetRel = changedLinkDoc.relationships.find(
    (rel) => rel.from === `39998:${P}:base-item` && rel.type === 'IS_THE_CONCEPT_FOR' && rel.to === `39999:${P}:base-item-superset`,
  );
  targetRel.properties = { note: 'another' };
  const layerChangedLink = { doc: changedLinkDoc, bytes: I.bytesOf(changedLinkDoc) };

  // Copy of Layer adding a new link between two of Alpha's own nodes (base-item -> base-item-schema).
  const addedBetweenBaseDoc = I.copy(layer.doc);
  addedBetweenBaseDoc.relationships.push({
    type: 'CITES',
    from: `39998:${P}:base-item`,
    to: `39999:${P}:base-item-schema`,
    properties: {},
    integers: [],
  });
  const layerAddedBaseLink = { doc: addedBetweenBaseDoc, bytes: I.bytesOf(addedBetweenBaseDoc) };

  // Copy of Layer adding a link from Layer's own node (layer-item) to Alpha's node (base-item).
  const addedOwnToBaseDoc = I.copy(layer.doc);
  addedOwnToBaseDoc.relationships.push({
    type: 'CITES',
    from: `39998:${P}:layer-item`,
    to: `39998:${P}:base-item`,
    properties: {},
    integers: [],
  });
  const layerOwnToBaseLink = { doc: addedOwnToBaseDoc, bytes: I.bytesOf(addedOwnToBaseDoc) };

  // Updated copy of Alpha (V2) changing base-item description, to test older Layer arriving after Alpha was updated.
  const alphaV2Doc = I.copy(alpha.doc);
  const alphaV2Header = alphaV2Doc.nodes.find((n) => n.address === `39998:${P}:base-item`);
  alphaV2Header.tags = alphaV2Header.tags.map((t) => (t[0] === 'description' ? ['description', 'Shared base concept v2.'] : t));
  const aV2JTag = alphaV2Header.tags.find((t) => t[0] === 'json');
  if (aV2JTag) {
    const parsed = JSON.parse(aV2JTag[1]);
    if (parsed.conceptHeader) parsed.conceptHeader.description = 'Shared base concept v2.';
    aV2JTag[1] = JSON.stringify(parsed);
  }
  const alphaV2 = { doc: alphaV2Doc, bytes: I.bytesOf(alphaV2Doc) };

  return {
    alpha: { text: alpha.text, doc: alpha.doc, bytes: Buffer.from(alpha.text, 'utf8') },
    alphaV2,
    layer: { text: layer.text, doc: layer.doc, bytes: Buffer.from(layer.text, 'utf8') },
    same: { text: same.text, doc: same.doc, bytes: Buffer.from(same.text, 'utf8') },
    layerAltered,
    layerRemovedLink,
    layerChangedLink,
    layerAddedBaseLink,
    layerOwnToBaseLink,
  };
}

/** Build a tapestry file exported from a seeded instance with one modified firmware description. */
function buildFirmwareFileOverSeed(seededBase, {
  dTag = 'tapestry-firmware-update',
  name = 'Firmware Update',
  wordDesc = 'Word concept (firmware update from file).',
} = {}) {
  const s = I.copy(seededBase);
  const wordAddr = `39998:${S.TA}:word`;
  const wordCGAddr = `39999:${S.TA}:word-concept-graph`;
  const tapHeader = `39998:${S.TA}:tapestry`;
  const tapSup = `39999:${S.TA}:tapestry-superset`;
  // Modify word's description slightly so importing over a seeded instance actually changes a seeded firmware node.
  E.run(
    s,
    "MATCH (n:TapestryNode {uuid: $u})-[:HAS_TAG]->(t:NostrEventTag {type: 'description'}) SET t.value = $desc RETURN t.uuid AS u",
    { u: wordAddr, desc: wordDesc },
  );
  const tapJson = {
    word: { slug: dTag, name, wordTypes: ['word'] },
    tapestry: { slug: dTag, title: name, description: `${name}.` },
    graph: {
      graphType: 'tapestry',
      nodes: [{ slug: 'word', uuid: wordAddr, name: 'word' }],
      relationshipTypes: [],
      relationships: [],
      imports: [{ slug: 'word-concept-graph', uuid: wordCGAddr }],
    },
  };
  const tapAddr = `39999:${S.TA}:${dTag}`;
  E.run(
    s,
    'CREATE (n:ListItem:TapestryNode {uuid: $u, kind: 39999, pubkey: $ta, name: $name, tapestryValue: $name, created_at: 1700000100}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k',
    { u: tapAddr, ta: S.TA, name },
  );
  const tapNode = I.nodeAt(s, tapAddr);
  for (const [idx, [type, value]] of [['d', dTag], ['name', name], ['z', tapHeader], ['json', JSON.stringify(tapJson)]].entries()) {
    E.run(
      s,
      'MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $tu, type: $type, value: $val}) SET t.tapestryKey = randomUUID() RETURN t.uuid AS u',
      { k: tapNode.props.tapestryKey, tu: `${dTag}-tag-${idx}`, type, val: value },
    );
  }
  F.wire(s, tapSup, 'HAS_ELEMENT', tapAddr);
  const r = D.runFile({
    state: s,
    ownEvents: [],
    lmdb: null,
    label: `clash-export-${dTag}`,
    requests: [D.get('ex', 'owner', tapNode.props.tapestryKey)],
  });
  const f = D.fileOf(r, 'ex');
  return { text: f.text, doc: f.doc, bytes: Buffer.from(f.text, 'utf8') };
}

/** Run import/file on a seeded state (assistant = S.TA). */
function runOnSeeded({ state, label, requests }) {
  const dir = S.tmp(`${label}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, I.copy(state));
  const r = S.runHarness({
    timeoutMs: 60000,
    scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests }],
  }, { dir, timeout: 60000 });
  const a = S.answered(r);
  return { req: (id) => a.req(id), state: () => CG.readState(file), file };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const b = I.worldB();
    const common = { ownEvents: b.ownEvents };

    const [
      packOne,
      packTwoOneClash,
      packThreeFirst,
      packThreeSecond,
      packManyFirst,
      packManySecond,
      packNestedV1,
      packNestedV2,
      packUnrelated,
      packIntruder,
      packCatOne,
      packCatTwo,
      layered,
    ] = await Promise.all([
      buildTapestryFile({ dTag: 'tapestry-alpha-1', name: 'Alpha Pack', concepts: [{ name: 'quantity', plural: 'quantities', description: 'First pack quantity.' }, { name: 'unit', plural: 'units' }] }),
      buildTapestryFile({ dTag: 'tapestry-beta-1', name: 'Beta Pack', concepts: [{ name: 'quantity', plural: 'quantities', description: 'Second pack quantity.' }, { name: 'bolt', plural: 'bolts' }] }),
      buildTapestryFile({ dTag: 'tapestry-trio-a', name: 'Trio Pack A', concepts: [{ name: 'amber', plural: 'ambers' }, { name: 'beryl', plural: 'beryls' }, { name: 'coral', plural: 'corals' }] }),
      buildTapestryFile({ dTag: 'tapestry-trio-b', name: 'Trio Pack B', concepts: [{ name: 'amber', plural: 'ambers', description: 'B amber.' }, { name: 'beryl', plural: 'beryls', description: 'B beryl.' }, { name: 'coral', plural: 'corals', description: 'B coral.' }, { name: 'quartz', plural: 'quartzes' }] }),
      buildTapestryFile({
        dTag: 'tapestry-many-a',
        name: 'Many Pack A',
        concepts: [
          { name: 'item one', plural: 'item ones' }, { name: 'item two', plural: 'item twos' },
          { name: 'item three', plural: 'item threes' }, { name: 'item four', plural: 'item fours' },
          { name: 'item five', plural: 'item fives' }, { name: 'item six', plural: 'item sixes' },
          { name: 'item seven', plural: 'item sevens' },
        ],
      }),
      buildTapestryFile({
        dTag: 'tapestry-many-b',
        name: 'Many Pack B',
        mutateAllNodes: 'changed-in-many-b',
        concepts: [
          { name: 'item one', plural: 'item ones', description: 'B1' }, { name: 'item two', plural: 'item twos', description: 'B2' },
          { name: 'item three', plural: 'item threes', description: 'B3' }, { name: 'item four', plural: 'item fours', description: 'B4' },
          { name: 'item five', plural: 'item fives', description: 'B5' }, { name: 'item six', plural: 'item sixes', description: 'B6' },
          { name: 'item seven', plural: 'item sevens', description: 'B7' },
        ],
      }),
      buildTapestryFile({
        dTag: 'tapestry-outer-1',
        name: 'Outer Release',
        concepts: [{ name: 'measure', plural: 'measures', description: 'V1 measure.' }, { name: 'scale', plural: 'scales' }],
        subTapestries: [{ d: 'tapestry-inner-sub', name: 'Inner Sub', concepts: ['measure'] }],
      }),
      buildTapestryFile({
        dTag: 'tapestry-outer-1',
        name: 'Outer Release',
        concepts: [{ name: 'measure', plural: 'measures', description: 'V2 measure.' }, { name: 'scale', plural: 'scales' }, { name: 'gauge', plural: 'gauges' }],
        subTapestries: [{ d: 'tapestry-inner-sub', name: 'Inner Sub', concepts: ['measure'] }],
      }),
      buildTapestryFile({ dTag: 'tapestry-garden-1', name: 'Garden Pack', concepts: [{ name: 'seedling', plural: 'seedlings' }] }),
      buildTapestryFile({ dTag: 'tapestry-intruder-1', name: 'Intruder Pack', concepts: [{ name: 'measure', plural: 'measures', description: 'Intruder measure.' }] }),
      buildTapestryFile({ dTag: 'tapestry-cat-one', name: 'Cat Pack One', concepts: [{ name: 'collar', plural: 'collars' }], withCat: true }),
      buildTapestryFile({ dTag: 'tapestry-cat-two', name: 'Cat Pack Two', concepts: [{ name: 'leash', plural: 'leashes' }], withCat: true }),
      buildLayeredTapestries(),
    ]);

    // Concept-key clash at a different address (nonce ~1 carrying concept key 'quantity').
    const nonceDoc = I.copy(packTwoOneClash.doc);
    nonceDoc.root = `39999:${P}:tapestry-nonce-1`;
    const oldRoot = `39999:${P}:tapestry-beta-1`;
    const qOld = `39998:${P}:quantity`;
    const qNew = `39998:${P}:quantity~1`;
    const remap = new Map([[oldRoot, nonceDoc.root], [qOld, qNew]]);
    for (const n of nonceDoc.nodes) {
      if (n.address === oldRoot) {
        n.address = nonceDoc.root;
        n.properties.name = 'Nonce Pack';
        n.properties.tapestryValue = 'Nonce Pack';
        n.properties.aTag = nonceDoc.root;
        n.tags = n.tags.map((t) => {
          if (t[0] === 'd') return ['d', 'tapestry-nonce-1'];
          if (t[0] === 'name') return ['name', 'Nonce Pack'];
          if (t[0] === 'json') return ['json', I.rewrite(t[1], remap)];
          return t;
        });
      } else if (n.address === qOld) {
        n.address = qNew;
        n.tags = n.tags.map((t) => (t[0] === 'd' ? ['d', 'quantity~1'] : t));
      } else if (n.address.includes(':quantity-')) {
        const moved = n.address.replace(':quantity-', ':quantity-nonce-');
        remap.set(n.address, moved);
      }
    }
    const nonceRewritten = I.mapStrings(nonceDoc, (s) => I.rewrite(s, remap));
    for (const n of nonceRewritten.nodes) {
      const d = I.parts(n.address).d;
      n.tags = n.tags.map((t) => (t[0] === 'd' ? ['d', d] : t));
    }
    const nonceBytes = I.bytesOf(nonceRewritten);

    // FC1 + FC2 + FC4 + FC6
    const firstOne = I.runB({ ...common, state: I.copy(b.state), label: 'clash-one-init', requests: [post('init', 'owner', packOne.bytes), { id: 'ops', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' }] });
    const stateOne = firstOne.state();
    const clashOneDry = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-one-dry', requests: [post('dry', 'owner', packTwoOneClash.bytes, { dryRun: true })] });
    const clashOne = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-one', requests: [post('imp', 'owner', packTwoOneClash.bytes)] });
    const clashNonceDry = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-nonce-dry', requests: [post('dry', 'owner', nonceBytes, { dryRun: true })] });
    const clashNonce = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-nonce', requests: [post('imp', 'owner', nonceBytes)] });

    // FC3 + FC4
    const firstTrio = I.runB({ ...common, state: I.copy(b.state), label: 'clash-trio-init', requests: [post('init', 'owner', packThreeFirst.bytes)] });
    const stateTrio = firstTrio.state();
    const clashTrioDry = I.runB({ ...common, state: I.copy(stateTrio), label: 'clash-trio-dry', requests: [post('dry', 'owner', packThreeSecond.bytes, { dryRun: true })] });
    const clashTrio = I.runB({ ...common, state: I.copy(stateTrio), label: 'clash-trio', requests: [post('imp', 'owner', packThreeSecond.bytes)] });

    // FC5: 56 changing clashes across 7 concepts
    const firstMany = I.runB({ ...common, state: I.copy(b.state), label: 'clash-many-init', requests: [post('init', 'owner', packManyFirst.bytes)] });
    const stateMany = firstMany.state();
    const clashMany = I.runB({ ...common, state: I.copy(stateMany), label: 'clash-many', requests: [post('imp', 'owner', packManySecond.bytes)] });

    // FC7: Nested sub-tapestry
    const nested = I.runB({
      ...common,
      state: I.copy(b.state),
      label: 'clash-nested',
      requests: [
        post('v1', 'owner', packNestedV1.bytes),
        post('again', 'owner', packNestedV1.bytes),
        post('v2', 'owner', packNestedV2.bytes),
        post('garden', 'owner', packUnrelated.bytes),
      ],
    });
    const stateNested = nested.state();
    const intruder = I.runB({ ...common, state: I.copy(stateNested), label: 'clash-intruder', requests: [post('intruder', 'owner', packIntruder.bytes)] });

    // FC8: Other author's node
    const withCat = I.worldB({ withCat: true });
    const catBefore = I.copy(I.nodeAt(withCat.state, packCatOne.catAddr));
    const catRun = I.runB({
      ownEvents: withCat.ownEvents,
      state: I.copy(withCat.state),
      label: 'clash-cat',
      requests: [post('one', 'owner', packCatOne.bytes), post('two', 'owner', packCatTwo.bytes)],
    });

    // FC10: a layer and its base in either order, a tapestry that lists the base's concept without importing it, the
    // layer again, and layers that alter their base
    const layerAlphaInit = I.runB({ ...common, state: I.copy(b.state), label: 'clash-layers-alpha', requests: [post('alpha', 'owner', layered.alpha.bytes)] });
    const stateLayerAlpha = layerAlphaInit.state();
    const layersRow1 = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-r1', requests: [post('dry', 'owner', layered.layer.bytes, { dryRun: true }), post('imp', 'owner', layered.layer.bytes)] });
    const layersRow2 = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-r2', requests: [post('dry', 'owner', layered.same.bytes, { dryRun: true }), post('imp', 'owner', layered.same.bytes), post('base-v2', 'owner', layered.alphaV2.bytes)] });
    const layersRow3 = I.runB({ ...common, state: I.copy(b.state), label: 'clash-layers-r3', requests: [post('layer', 'owner', layered.layer.bytes), post('alpha-dry', 'owner', layered.alpha.bytes, { dryRun: true }), post('alpha', 'owner', layered.alpha.bytes)] });
    const layersRow4 = I.runB({ ...common, state: I.copy(layersRow3.state()), label: 'clash-layers-r4', requests: [post('re-dry', 'owner', layered.layer.bytes, { dryRun: true }), post('re', 'owner', layered.layer.bytes)] });
    const layerModifiedDry = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-mod-dry', requests: [post('dry', 'owner', layered.layerAltered.bytes, { dryRun: true })] });
    const layerModified = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-mod', requests: [post('imp', 'owner', layered.layerAltered.bytes)] });
    const layerRemovedLinkDry = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-rmlink-dry', requests: [post('dry', 'owner', layered.layerRemovedLink.bytes, { dryRun: true })] });
    const layerRemovedLink = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-rmlink', requests: [post('imp', 'owner', layered.layerRemovedLink.bytes)] });
    const layerChangedLinkDry = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-chglink-dry', requests: [post('dry', 'owner', layered.layerChangedLink.bytes, { dryRun: true })] });
    const layerChangedLink = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-chglink', requests: [post('imp', 'owner', layered.layerChangedLink.bytes)] });
    const layerAddedBaseLinkDry = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-addbaselink-dry', requests: [post('dry', 'owner', layered.layerAddedBaseLink.bytes, { dryRun: true })] });
    const layerAddedBaseLink = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-addbaselink', requests: [post('imp', 'owner', layered.layerAddedBaseLink.bytes)] });
    const layerOwnToBaseLink = I.runB({ ...common, state: I.copy(stateLayerAlpha), label: 'clash-layers-owntobase', requests: [post('dry', 'owner', layered.layerOwnToBaseLink.bytes, { dryRun: true }), post('imp', 'owner', layered.layerOwnToBaseLink.bytes)] });

    // FC15: Second-import guards on an imported base tapestry (both install orders, nodes & links, and older layer after base upgrade)
    const stateAlphaThenLayer = layersRow1.state(); // Alpha installed first, then Layer installed
    const stateLayerThenAlpha = layersRow3.state(); // Layer installed first, then Alpha installed
    const secondNodeAlteredDry = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-node-dry', requests: [post('dry', 'owner', layered.layerAltered.bytes, { dryRun: true })] });
    const secondNodeAltered = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-node', requests: [post('imp', 'owner', layered.layerAltered.bytes)] });
    const secondRmLinkDry = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-rmlink-dry', requests: [post('dry', 'owner', layered.layerRemovedLink.bytes, { dryRun: true })] });
    const secondRmLink = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-rmlink', requests: [post('imp', 'owner', layered.layerRemovedLink.bytes)] });
    const secondChgLinkDry = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-chglink-dry', requests: [post('dry', 'owner', layered.layerChangedLink.bytes, { dryRun: true })] });
    const secondChgLink = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-chglink', requests: [post('imp', 'owner', layered.layerChangedLink.bytes)] });
    const secondAddLinkDry = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-addlink-dry', requests: [post('dry', 'owner', layered.layerAddedBaseLink.bytes, { dryRun: true })] });
    const secondAddLink = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-addlink', requests: [post('imp', 'owner', layered.layerAddedBaseLink.bytes)] });
    const secondUnchanged = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-same', requests: [post('dry', 'owner', layered.layer.bytes, { dryRun: true }), post('imp', 'owner', layered.layer.bytes)] });
    const secondOwnToBase = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-2nd-ownbase', requests: [post('dry', 'owner', layered.layerOwnToBaseLink.bytes, { dryRun: true }), post('imp', 'owner', layered.layerOwnToBaseLink.bytes)] });
    const revOrderAlteredDry = I.runB({ ...common, state: I.copy(stateLayerThenAlpha), label: 'clash-rev-node-dry', requests: [post('dry', 'owner', layered.layerAltered.bytes, { dryRun: true })] });
    const revOrderAltered = I.runB({ ...common, state: I.copy(stateLayerThenAlpha), label: 'clash-rev-node', requests: [post('imp', 'owner', layered.layerAltered.bytes)] });
    const alphaUpgraded = I.runB({ ...common, state: I.copy(stateAlphaThenLayer), label: 'clash-alpha-v2', requests: [post('up', 'owner', layered.alphaV2.bytes)] });
    const stateAlphaV2 = alphaUpgraded.state();
    const olderLayerAfterUpgradeDry = I.runB({ ...common, state: I.copy(stateAlphaV2), label: 'clash-old-layer-dry', requests: [post('dry', 'owner', layered.layer.bytes, { dryRun: true })] });
    const olderLayerAfterUpgrade = I.runB({ ...common, state: I.copy(stateAlphaV2), label: 'clash-old-layer', requests: [post('imp', 'owner', layered.layer.bytes)] });

    // FC11: Hand-made concept belonging to no tapestry (created via real graph create-concept on world B)
    const handSetup = I.runB({
      ...common,
      state: I.copy(b.state),
      label: 'clash-hand-init',
      requests: [
        X.op('mk', 'create-concept', { name: 'quantity', plural: 'quantities', description: 'First pack quantity.' }),
      ],
    });
    const stateHand = handSetup.state();
    // Changing hand-made concept (Beta Pack has 'Second pack quantity.') -> refused 409, dry & real
    const handChangedDry = I.runB({ ...common, state: I.copy(stateHand), label: 'clash-hand-chg-dry', requests: [post('dry', 'owner', packTwoOneClash.bytes, { dryRun: true })] });
    const handChanged = I.runB({ ...common, state: I.copy(stateHand), label: 'clash-hand-chg', requests: [post('imp', 'owner', packTwoOneClash.bytes)] });
    // Unchanged hand-made concept (same assistant key as packOne so derived property slugs in property-tree-graph match) -> passes 200, dry & real
    const sHandA = F.emptyGraph();
    const fwA = X.firmware(sHandA, { key: X.KEYS.ta });
    const commonA = { ownEvents: [...fwA.letters] };
    const stateHandA = I.runA({
      ...commonA,
      state: sHandA,
      label: 'clash-hand-a-mk',
      requests: [X.op('mk', 'create-concept', { name: 'quantity', plural: 'quantities', description: 'First pack quantity.' })],
    }).state();
    const handSame = I.runA({ ...commonA, state: I.copy(stateHandA), label: 'clash-hand-same', requests: [post('dry', 'owner', packOne.bytes, { dryRun: true }), post('imp', 'owner', packOne.bytes)] });
    // Hand-made concept key at another address (Nonce Pack brings quantity~1) -> refused 409, dry & real
    const handKeyDry = I.runB({ ...common, state: I.copy(stateHand), label: 'clash-hand-key-dry', requests: [post('dry', 'owner', nonceBytes, { dryRun: true })] });
    const handKey = I.runB({ ...common, state: I.copy(stateHand), label: 'clash-hand-key', requests: [post('imp', 'owner', nonceBytes)] });

    // FC12: Bare placeholder filled in + post-fill protection (newly filled and previously filled) + firmware over seed
    const phState = I.copy(b.state);
    E.run(phState, 'CREATE (n:NostrEvent:TapestryNode {uuid: $u, kind: 39998, pubkey: $pk}) SET n.tapestryKey = randomUUID() RETURN n.uuid AS u', { u: `39998:${B}:quantity`, pk: B });
    const phRun = I.runB({ ...common, state: I.copy(phState), label: 'clash-ph', requests: [post('dry', 'owner', packOne.bytes, { dryRun: true }), post('imp', 'owner', packOne.bytes)] });
    const stateAfterPh = phRun.state();
    // After filling a bare placeholder: Beta arrives -> refused 409, dry and real; Nonce key-clash refused 409; Alpha export includes filled placeholder.
    const phAfterBetaDry = I.runB({ ...common, state: I.copy(stateAfterPh), label: 'clash-ph-beta-dry', requests: [post('dry', 'owner', packTwoOneClash.bytes, { dryRun: true })] });
    const phAfterBeta = I.runB({ ...common, state: I.copy(stateAfterPh), label: 'clash-ph-beta', requests: [post('imp', 'owner', packTwoOneClash.bytes)] });
    const phAfterNonce = I.runB({ ...common, state: I.copy(stateAfterPh), label: 'clash-ph-nonce', requests: [post('imp', 'owner', nonceBytes)] });
    const alphaRootKeyAfterPh = I.keyAt(stateAfterPh, `39999:${B}:tapestry-alpha-1`);
    const phExportAfter = I.runB({ ...common, state: I.copy(stateAfterPh), label: 'clash-ph-export-after', requests: [D.get('ex', 'owner', alphaRootKeyAfterPh)] });

    // Previously filled placeholder (still carries NostrEvent + null created_at, with real labels/name/tags).
    const stateUndatedPh = I.copy(stateAfterPh);
    const undatedNode = I.nodeAt(stateUndatedPh, `39998:${B}:quantity`);
    if (!undatedNode.labels.includes('NostrEvent')) undatedNode.labels.push('NostrEvent');
    delete undatedNode.props.created_at;
    const phUndatedBetaDry = I.runB({ ...common, state: I.copy(stateUndatedPh), label: 'clash-ph-undated-beta-dry', requests: [post('dry', 'owner', packTwoOneClash.bytes, { dryRun: true })] });
    const phUndatedBeta = I.runB({ ...common, state: I.copy(stateUndatedPh), label: 'clash-ph-undated-beta', requests: [post('imp', 'owner', packTwoOneClash.bytes)] });
    const phUndatedNonce = I.runB({ ...common, state: I.copy(stateUndatedPh), label: 'clash-ph-undated-nonce', requests: [post('imp', 'owner', nonceBytes)] });
    const phUndatedExport = I.runB({ ...common, state: I.copy(stateUndatedPh), label: 'clash-ph-undated-export', requests: [D.get('ex', 'owner', alphaRootKeyAfterPh)] });

    // FC14: Alpha is installed, and a second concept with key 'quantity' already sits at another address (quantity~1).
    // Re-importing Alpha unchanged (dry & real) and upgrading Alpha (changing description, keeping key) must pass 200.
    const stateDupKey = I.copy(stateOne);
    E.run(
      stateDupKey,
      'CREATE (n:ListHeader:ConceptHeader:TapestryNode {uuid: $u, kind: 39998, pubkey: $pk, name: $name, tapestryValue: $name, created_at: 1700000200}) SET n.tapestryKey = randomUUID() RETURN n.tapestryKey AS k',
      { u: `39998:${B}:quantity~1`, pk: B, name: 'quantity' },
    );
    const dupKeyNode = I.nodeAt(stateDupKey, `39998:${B}:quantity~1`);
    for (const [idx, [type, value]] of [['d', 'quantity~1'], ['name', 'quantity'], ['slug', 'quantity'], ['names', 'quantity']].entries()) {
      E.run(
        stateDupKey,
        'MATCH (n:TapestryNode {tapestryKey: $k}) CREATE (n)-[:HAS_TAG]->(t:NostrEventTag {uuid: $tu, type: $type, value: $val}) SET t.tapestryKey = randomUUID() RETURN t.uuid AS u',
        { k: dupKeyNode.props.tapestryKey, tu: `dup-q-tag-${idx}`, type, val: value },
      );
    }
    const packOneUpgrade = await buildTapestryFile({
      dTag: 'tapestry-alpha-1',
      name: 'Alpha Pack',
      concepts: [{ name: 'quantity', plural: 'quantities', description: 'First pack quantity v2.' }, { name: 'unit', plural: 'units' }],
    });
    const dupReimport = I.runB({
      ...common,
      state: I.copy(stateDupKey),
      label: 'clash-v3-reimport',
      requests: [
        post('re-dry', 'owner', packOne.bytes, { dryRun: true }),
        post('re', 'owner', packOne.bytes),
        post('up-dry', 'owner', packOneUpgrade.bytes, { dryRun: true }),
        post('up', 'owner', packOneUpgrade.bytes),
      ],
    });

    const seededBase = SF.seededState();
    const fwFile = buildFirmwareFileOverSeed(seededBase);
    const ordinaryOverFwFile = buildFirmwareFileOverSeed(seededBase, {
      dTag: 'tapestry-ordinary-fw',
      name: 'Ordinary Pack',
      wordDesc: 'Ordinary pack rewrites seeded firmware word.',
    });
    const ordinaryOverSeed = runOnSeeded({
      state: seededBase,
      label: 'clash-ord-over-seed',
      requests: [
        post('ord-dry', 'owner', ordinaryOverFwFile.bytes, { dryRun: true }),
        post('ord-imp', 'owner', ordinaryOverFwFile.bytes),
        post('fw-after-dry', 'owner', fwFile.bytes, { dryRun: true }),
        post('fw-after-imp', 'owner', fwFile.bytes),
      ],
    });
    const fwOverSeed = runOnSeeded({
      state: seededBase,
      label: 'clash-fw-over-seed',
      requests: [post('dry', 'owner', fwFile.bytes, { dryRun: true }), post('imp', 'owner', fwFile.bytes)],
    });
    // Also create a hand-made concept on the seeded instance and prove a file trying to change it is still refused 409
    const seededWithHand = runOnSeeded({
      state: seededBase,
      label: 'clash-seed-hand-mk',
      requests: [X.op('mk', 'create-concept', { name: 'quantity', plural: 'quantities', description: 'Hand-made on seeded instance.' })],
    });
    const stateSeededHand = seededWithHand.state();
    const seededHandRefused = runOnSeeded({
      state: stateSeededHand,
      label: 'clash-seed-hand-ref',
      requests: [post('dry', 'owner', packTwoOneClash.bytes, { dryRun: true }), post('imp', 'owner', packTwoOneClash.bytes)],
    });

    // FC13: Second clash check inside the write transaction (meanwhile after tapestryLock, without triggering already-here)
    // Case A: Nonce Pack arrives with quantity~1; no quantity exists at step 7; meanwhile inserts 39998:B:quantity after lock.
    const txKeyState = I.copy(b.state);
    txKeyState.failures = {
      meanwhile: [{
        match: `39998:${B}:concept-header`,
        query: 'tapestryLock',
        add: [{
          labels: ['ListHeader', 'ConceptHeader'],
          props: { uuid: `39998:${B}:quantity`, kind: 39998, pubkey: B, name: 'quantity', tapestryValue: 'quantity', created_at: 1700000000 },
        }],
      }],
    };
    const txKeyRace = I.runB({ ...common, state: I.copy(txKeyState), label: 'clash-tx-key', requests: [post('imp', 'owner', nonceBytes)] });

    // Case B: Layer Alpha is already installed; Layer Extension arrives carrying Alpha unchanged (passes step 7);
    // meanwhile mutates Alpha's base-item name right after tapestryLock so txCheck catches the address clash inside tx.
    const txAddrState = I.copy(stateLayerAlpha);
    const baseKey = I.keyAt(txAddrState, `39998:${B}:base-item`);
    txAddrState.failures = {
      meanwhile: [{
        match: `39998:${B}:concept-header`,
        query: 'tapestryLock',
        set: [{ key: baseKey, props: { name: 'mutated-meanwhile', tapestryValue: 'mutated-meanwhile' } }],
      }],
    };
    const txAddrRace = I.runB({ ...common, state: I.copy(txAddrState), label: 'clash-tx-addr', requests: [post('imp', 'owner', layered.layer.bytes)] });

    return {
      firstOne, stateOne, clashOneDry, clashOne, clashNonceDry, clashNonce,
      firstTrio, stateTrio, clashTrioDry, clashTrio,
      firstMany, stateMany, clashMany,
      nested, stateNested, intruder,
      packCatOne, catBefore, catRun,
      stateLayerAlpha, layersRow1, layersRow2, layersRow3, layersRow4, layerModifiedDry, layerModified,
      layerRemovedLinkDry, layerRemovedLink, layerChangedLinkDry, layerChangedLink, layerAddedBaseLinkDry, layerAddedBaseLink, layerOwnToBaseLink,
      stateAlphaThenLayer, stateLayerThenAlpha,
      secondNodeAlteredDry, secondNodeAltered, secondRmLinkDry, secondRmLink, secondChgLinkDry, secondChgLink,
      secondAddLinkDry, secondAddLink, secondUnchanged, secondOwnToBase,
      revOrderAlteredDry, revOrderAltered, alphaUpgraded, stateAlphaV2, olderLayerAfterUpgradeDry, olderLayerAfterUpgrade,
      stateHand, handChangedDry, handChanged, handSame, handKeyDry, handKey,
      phState, phRun, stateAfterPh, phAfterBetaDry, phAfterBeta, phAfterNonce, phExportAfter,
      stateUndatedPh, phUndatedBetaDry, phUndatedBeta, phUndatedNonce, phUndatedExport,
      stateDupKey, dupReimport,
      seededBase, ordinaryOverSeed, fwOverSeed, stateSeededHand, seededHandRefused,
      txKeyState, txKeyRace, txAddrState, txAddrRace,
    };
  })();
  return MAIN;
}

test('FC1: import file declares held-by-another-tapestry at 409 and GET /api/tapestry/operations lists it', async () => {
  const decl = require(I.DECL);
  const found = (decl.refusals || []).find((r) => r.code === CODE);
  assert(found && found.status === 409, `declaration lists ${CODE} at 409; got ${show(decl.refusals)}`);
  const { firstOne } = await main();
  const op = ((firstOne.req('ops').body.data || {}).operations || []).find((o) => o.group === 'import' && o.name === 'file');
  assert(op && (op.refusals || []).some((r) => r.code === CODE && r.status === 409), `operations list includes ${CODE} at 409; got ${show(op && op.refusals)}`);
});

test('FC2: two tapestries sharing one concept with differing content: refused 409 held-by-another-tapestry, changing clash listed, nothing written', async () => {
  const { firstOne, stateOne, clashOne } = await main();
  answered(firstOne, 'init');
  const body = refused(clashOne, 'imp', 409, CODE);
  assert(String(body.error).endsWith(NOTHING), `refusal ends with "${NOTHING}"; got ${show(body.error)}`);
  assert(Array.isArray(body.clashes) && body.clashes.length >= 1, `clashes lists changing own nodes; got ${show(body.clashes)}`);

  const qAddr = `39998:${B}:quantity`;
  const qKey = I.keyAt(stateOne, qAddr);
  const alphaAddr = `39999:${B}:tapestry-alpha-1`;
  const alphaKey = I.keyAt(stateOne, alphaAddr);
  const betaAddr = `39999:${B}:tapestry-beta-1`;

  const qClash = body.clashes.find((c) => c.address === qAddr);
  assert(qClash, `clashes includes quantity header ${qAddr}; got ${show(body.clashes.map((c) => c.address))}`);
  assert(qClash.key === qKey && qClash.name === 'quantity' && qClash.conceptKey === 'quantity' && qClash.reason === 'address', `quantity clash has key, name, conceptKey and reason; got ${show(qClash)}`);
  assert(qClash.existingTapestry && qClash.existingTapestry.address === alphaAddr && qClash.existingTapestry.key === alphaKey && qClash.existingTapestry.name === 'Alpha Pack', `existingTapestry names Alpha Pack; got ${show(qClash.existingTapestry)}`);
  assert(qClash.incomingTapestry && qClash.incomingTapestry.address === betaAddr && qClash.incomingTapestry.name === 'Beta Pack', `incomingTapestry names Beta Pack; got ${show(qClash.incomingTapestry)}`);

  for (const c of body.clashes) {
    assert(c.key === I.keyAt(stateOne, c.address), `clash ${c.address} carries existing tapestryKey`);
    assert(String(body.error).includes(c.key), `error text names clash key ${c.key}`);
    assert(String(body.error).includes(c.existingTapestry.name), `error text names existing tapestry ${c.existingTapestry.name}`);
    assert(String(body.error).includes(c.incomingTapestry.name), `error text names incoming tapestry ${c.incomingTapestry.name}`);
  }

  const after = clashOne.state();
  assert(show(countsOf(after)) === show(countsOf(stateOne)), `node, relationship and change-entry counts equal before and after: before ${show(countsOf(stateOne))}, after ${show(countsOf(after))}`);
  assert(F.sameGraph(stateOne, after), `graph unchanged after refusal; differs: ${show(F.graphDiff(stateOne, after))}`);
  assert(!I.nodeAt(after, `39998:${B}:bolt`), 'non-clashing concept bolt was not written');
});

test('FC3: two tapestries sharing three concepts with differing content: all three listed, nothing written', async () => {
  const { firstTrio, stateTrio, clashTrio } = await main();
  answered(firstTrio, 'init');
  const body = refused(clashTrio, 'imp', 409, CODE);
  assert(Array.isArray(body.clashes) && body.clashes.length >= 3, `clashes lists all changing concept headers; got ${body.clashes && body.clashes.length}`);
  for (const slug of ['amber', 'beryl', 'coral']) {
    const addr = `39998:${B}:${slug}`;
    const key = I.keyAt(stateTrio, addr);
    const hit = body.clashes.find((c) => c.address === addr);
    assert(hit && hit.key === key && hit.name === slug && hit.conceptKey === slug, `clash for ${slug} present with key and name; got ${show(hit)}`);
    assert(hit.existingTapestry.name === 'Trio Pack A' && hit.incomingTapestry.name === 'Trio Pack B', `tapestries named for ${slug}; got ${show(hit)}`);
    assert(String(body.error).includes(key) && String(body.error).includes(`"${slug}"`), `error text lists ${slug} and its key`);
  }
  const after = clashTrio.state();
  assert(show(countsOf(after)) === show(countsOf(stateTrio)), `counts equal before and after: ${show(countsOf(stateTrio))} vs ${show(countsOf(after))}`);
  assert(F.sameGraph(stateTrio, after), `graph unchanged; differs: ${show(F.graphDiff(stateTrio, after))}`);
  assert(!I.nodeAt(after, `39998:${B}:quartz`), 'non-clashing concept quartz was not written');
});

test('FC4: --dryRun returns the exact same held-by-another-tapestry refusal and writes nothing', async () => {
  const { stateOne, clashOneDry, clashOne, stateTrio, clashTrioDry, clashTrio } = await main();
  for (const [label, before, dryRun, realRun] of [
    ['one-clash', stateOne, clashOneDry, clashOne],
    ['three-clashes', stateTrio, clashTrioDry, clashTrio],
  ]) {
    const dryBody = refused(dryRun, 'dry', 409, CODE);
    const realBody = refused(realRun, 'imp', 409, CODE);
    assert(show(dryBody) === show(realBody), `${label}: dryRun and real import give the exact same refusal;\ndry=${show(dryBody).slice(0, 600)}\nreal=${show(realBody).slice(0, 600)}`);
    assert(show(countsOf(dryRun.state())) === show(countsOf(before)), `${label}: dryRun counts unchanged`);
    assert(F.sameGraph(before, dryRun.state()), `${label}: dryRun wrote nothing`);
  }
});

test('FC5: fifty-plus changing clashes (56 nodes across 7 concepts): all listed with no truncation, nothing written', async () => {
  const { firstMany, stateMany, clashMany } = await main();
  answered(firstMany, 'init');
  const body = refused(clashMany, 'imp', 409, CODE);
  assert(Array.isArray(body.clashes) && body.clashes.length >= 56, `all 56+ changing clashes listed (no cap at 50); got ${body.clashes && body.clashes.length}`);
  assert(!/and \d+ more/.test(String(body.error)), `error text does not truncate clashes; got ${String(body.error).slice(-200)}`);
  for (const c of body.clashes) {
    assert(String(body.error).includes(c.key), `every single clash key (${c.key}) appears in error text`);
  }
  assert(show(countsOf(clashMany.state())) === show(countsOf(stateMany)), 'counts equal before and after');
  assert(F.sameGraph(stateMany, clashMany.state()), 'graph unchanged');
});

test('FC6: concept-key clash at a different address (nonce): refused 409 held-by-another-tapestry in both dry run and real import', async () => {
  const { stateOne, clashNonceDry, clashNonce } = await main();
  const dryBody = refused(clashNonceDry, 'dry', 409, CODE);
  const realBody = refused(clashNonce, 'imp', 409, CODE);
  assert(show(dryBody) === show(realBody), 'dryRun and real import give identical refusal for concept-key clash');
  const qAddr = `39998:${B}:quantity`;
  const qKey = I.keyAt(stateOne, qAddr);
  const hit = realBody.clashes.find((c) => c.reason === 'concept-key' && c.conceptKey === 'quantity');
  assert(hit && hit.address === qAddr && hit.key === qKey && hit.incomingAddress === `39998:${B}:quantity~1`, `concept-key clash names existing header and incoming nonce address; got ${show(realBody.clashes)}`);
  assert(hit.existingTapestry.name === 'Alpha Pack' && hit.incomingTapestry.name === 'Nonce Pack', `both tapestries named; got ${show(hit)}`);
  assert(F.sameGraph(stateOne, clashNonce.state()), 'graph unchanged');
});

test('FC7: same tapestry with nested sub-tapestry upgrades cleanly; unrelated tapestry installs; clashing third tapestry is refused under the enclosing tapestry', async () => {
  const { nested, stateNested, intruder } = await main();
  answered(nested, 'v1');
  const again = answered(nested, 'again');
  assert(again.counts.nodes === 0 && again.counts.changed === 0, `re-import of tapestry with nested sub-tapestry changes nothing; got ${show(again.counts)}`);
  const v2 = answered(nested, 'v2');
  assert(v2.counts.nodes >= 8 && v2.counts.changed >= 1, `upgrade of tapestry with nested sub-tapestry succeeds; got ${show(v2.counts)}`);
  const garden = answered(nested, 'garden');
  assert(garden.counts.nodes >= 9, `unrelated second tapestry installs cleanly beside it; got ${show(garden.counts)}`);

  const body = refused(intruder, 'intruder', 409, CODE);
  const mClash = body.clashes.find((c) => c.address === `39998:${B}:measure`);
  assert(mClash && mClash.existingTapestry.name === 'Outer Release' && mClash.incomingTapestry.name === 'Intruder Pack',
    `clash attributes to enclosing Outer Release (not duplicated by Inner Sub); got ${show(body.clashes.filter((c) => c.address === `39998:${B}:measure`))}`);
  assert(body.clashes.filter((c) => c.address === `39998:${B}:measure`).length === 1, 'one clash per node when inner sub-tapestry is enclosed by outer');
  assert(F.sameGraph(stateNested, intruder.state()), 'graph unchanged after intruder refusal');
});

test('FC8: another author\'s node at the same address in two different tapestries is reused and never changed', async () => {
  const { packCatOne, catBefore, catRun } = await main();
  answered(catRun, 'one');
  const two = answered(catRun, 'two');
  assert(two.counts && two.counts.reused === 1, `second tapestry reuses alice's cat; got ${show(two.counts)}`);
  const after = catRun.state();
  const catNow = I.nodeAt(after, packCatOne.catAddr);
  assert(catNow && catNow.props.tapestryKey === catBefore.props.tapestryKey && I.canon(catNow.props) === I.canon(catBefore.props), 'alice\'s cat untouched');
  assert(I.nodeAt(after, `39998:${B}:collar`) && I.nodeAt(after, `39998:${B}:leash`), 'both tapestries\' own concepts installed');
});

test('FC9: docs, catalog, epic, story, test plan, help texts and ADR 0002 Amendment 2 state what import file does', () => {
  const readDoc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const guide = readDoc('docs/TAPESTRY_GRAPH_FILE.md');
  const catalog = readDoc('docs/GRAPH_OPERATIONS_CATALOG.md');
  const epic = readDoc('engineering-team/epics/firmware-from-file.md');
  const story = readDoc('engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md');
  const plan = readDoc('engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.test-plan.md');
  const adr = readDoc('engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md');
  const amend2 = adr.split(/## Amendment 2\b/)[1] || '';

  // What each one says
  assert(guide.includes(CODE) && guide.includes('reason') && guide.includes('incomingAddress'), 'docs/TAPESTRY_GRAPH_FILE.md documents held-by-another-tapestry with reason and incomingAddress');
  assert(/not-a-tapestry/.test(guide) && /firmware-record/.test(guide) && /left-out-installed-firmware/.test(guide), 'docs/TAPESTRY_GRAPH_FILE.md documents not-a-tapestry, firmware-record, and left-out-installed-firmware');
  assert(/lifecycle seed-firmware/i.test(guide) && /signed files/i.test(guide), 'docs/TAPESTRY_GRAPH_FILE.md documents firmware install via lifecycle seed-firmware and signed files');
  assert(/tapestries/.test(guide) && /takenOverConcepts/.test(guide), 'docs/TAPESTRY_GRAPH_FILE.md documents tapestries.{added,updated} and takenOverConcepts');
  assert([guide, catalog, amend2].every((d) => /`handedOver`/.test(d) && /`why/.test(d) && /`notListed`/.test(d)), 'the guide, the catalog and ADR 0002 Amendment 2 document handedOver, notListed and the why of a claim');
  const fileRow = catalog.split('\n').find((l) => l.startsWith('| `file` |') && l.includes('import/file')) || '';
  assert(/`why`/.test(fileRow) && ['held', 'shared', 'base-first'].every((w) => new RegExp(`\`${w}\``).test(fileRow)), 'the catalog\'s import file row lists why and its three values');
  for (const [where, text] of [['the guide', guide], ['the catalog', fileRow], ['ADR 0002 Amendment 2', amend2]]) {
    for (const kind of [/only a later (version of (its|the) base|base version) brings/i, /shares? a node or (a )?concept graph/i, /leaves out the base's tapestry node/i, /another tapestry (whose file |that )?carries (a|the base's) node/i, /another tapestry that lists the (whole )?base|another tapestry lists the base and all/i]) {
      assert(kind.test(text), `${where} names each order in which a base doesn't keep a node: ${kind}`);
    }
  }
  assert(/graph\.imports/.test(guide) && /its first version lists it/i.test(guide) && /two concepts by the same author under one concept key/i.test(guide) && /different authors sharing one concept key are accepted/i.test(guide), 'docs/TAPESTRY_GRAPH_FILE.md documents graph.imports for inner tapestries, layer instances, and same-author duplicate-key export');
  assert(catalog.includes(CODE) && catalog.includes('reason') && catalog.includes('incomingAddress'), 'docs/GRAPH_OPERATIONS_CATALOG.md documents held-by-another-tapestry');
  assert(/not-a-tapestry/.test(catalog) && /firmware-record/.test(catalog) && /left-out-installed-firmware/.test(catalog), 'docs/GRAPH_OPERATIONS_CATALOG.md documents new refusals and export report');
  assert(/Proposed/i.test(amend2) && amend2.includes(CODE) && amend2.includes('incomingAddress'), 'ADR 0002 Amendment 2 is Proposed and documents full clash shape');
  assert(/same root/i.test(amend2) && /signed files/i.test(amend2) && /stopgap/i.test(amend2), 'ADR 0002 Amendment 2 names both stopgaps and what replaces them');
  assert(/neither.*may change/i.test(amend2) || /neither file may change/i.test(amend2), 'ADR 0002 Amendment 2 states the updated shared-by-two rule');
  assert(/NostrEvent/i.test(amend2) && /created_at/i.test(amend2) && /graph\.imports/i.test(amend2), 'ADR 0002 Amendment 2 explains bare placeholder recognition and graph.imports');

  // What none of them says, since import file doesn't do it
  assert(!/or a seeded firmware address/i.test(guide), 'docs/TAPESTRY_GRAPH_FILE.md names no exemption for a seeded firmware address');
  assert(!/or seeded firmware address/i.test(epic), 'the epic names no exemption for a seeded firmware address');
  assert(!/none of the Tapestry content labels/i.test(amend2), 'ADR 0002 Amendment 2 tells a bare placeholder by its name, text, tags and created_at, not by its labels');
  assert(!/re-importing either finds that node in its own `selfScope` and can update it/i.test(amend2), 'ADR 0002 Amendment 2 gives no tapestry an update of a node two hold');
  assert(!/Stopgaps:\*\* none/i.test(amend2), 'ADR 0002 Amendment 2 names its stopgaps');
  assert(!/can't remove|cannot remove/i.test(guide + amend2), 'the docs and ADR say a layer may remove its own link to a base node');
  assert(!/overwrites/i.test(plan), 'the test plan says import file refuses a clash');
  assert(!/overwrites them/i.test(story), 'the story says import file refuses a clash');
  for (const rel of [
    'src/operations/catalog/graph/_nodes.js',
    'src/operations/catalog/graph/describe-node.js',
    'src/operations/catalog/graph/update-node.js',
    'src/operations/catalog/graph/list-nodes.js',
    'src/operations/catalog/rules/check-brain.js',
  ]) {
    const src = readDoc(rel);
    assert(!/a NostrEvent with no created_at(?! and no)/i.test(src), `${rel} help/refusal text must state full bare-placeholder rule (no name, text or tags)`);
  }
});

test('FC10: unchanged nodes never clash (layered tapestries and identical concepts pass 200 in either order, dry run and real; altered base — node, removed/changed link, or added link between base nodes — is refused 409)', async () => {
  const {
    stateLayerAlpha, layersRow1, layersRow2, layersRow3, layersRow4, layerModifiedDry, layerModified,
    layerRemovedLinkDry, layerRemovedLink, layerChangedLinkDry, layerChangedLink, layerAddedBaseLinkDry, layerAddedBaseLink, layerOwnToBaseLink,
  } = await main();

  // Row 1: Alpha is here; Layer arrives carrying Alpha whole with identical content -> 200, 12 new, 0 changed, 12 unchanged
  const r1Dry = answered(layersRow1, 'dry');
  const r1Real = answered(layersRow1, 'imp');
  assert(r1Dry.counts.nodes === 12 && r1Dry.counts.changed === 0 && r1Dry.counts.unchanged === 12, `row 1 dryRun: expected 12 new, 0 changed, 12 unchanged; got ${show(r1Dry.counts)}`);
  assert(r1Real.counts.nodes === 12 && r1Real.counts.changed === 0 && r1Real.counts.unchanged === 12, `row 1 real: expected 12 new, 0 changed, 12 unchanged; got ${show(r1Real.counts)}`);

  // Row 2: Alpha is here; another tapestry arrives claiming the identical concept without importing Alpha -> refused 409 dry & real, nothing written; Alpha V2 still taken!
  const r2Dry = refused(layersRow2, 'dry', 409, CODE);
  const r2Real = refused(layersRow2, 'imp', 409, CODE);
  assert(show(r2Dry) === show(r2Real), 'row 2 claim: dryRun and real refusal match');
  assert(r2Real.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
    `row 2 claim names Layer Alpha; got ${show(r2Real.clashes)}`);
  assert(/import.*instead of listing/i.test(String(r2Real.error)), `row 2 claim tells caller to import base tapestry instead; got ${show(r2Real.error)}`);
  const r2BaseV2 = answered(layersRow2, 'base-v2');
  assert(r2BaseV2.counts.changed >= 1, `base's next version is still taken after row 2 claim refusal; got ${show(r2BaseV2.counts)}`);

  // Row 3: Layer first, then Alpha -> 200, 0 new, 0 changed, 12 unchanged
  answered(layersRow3, 'layer');
  const r3Dry = answered(layersRow3, 'alpha-dry');
  const r3Real = answered(layersRow3, 'alpha');
  assert(r3Dry.counts.nodes === 0 && r3Dry.counts.changed === 0 && r3Dry.counts.unchanged === 12, `row 3 dryRun: got ${show(r3Dry.counts)}`);
  assert(r3Real.counts.nodes === 0 && r3Real.counts.changed === 0 && r3Real.counts.unchanged === 12, `row 3 real: got ${show(r3Real.counts)}`);

  // Row 4: Layer re-imported -> 200, 0 new, 0 changed, 24 unchanged
  const r4Dry = answered(layersRow4, 're-dry');
  const r4Real = answered(layersRow4, 're');
  assert(r4Dry.counts.nodes === 0 && r4Dry.counts.changed === 0 && r4Dry.counts.unchanged === 24, `row 4 dryRun: got ${show(r4Dry.counts)}`);
  assert(r4Real.counts.nodes === 0 && r4Real.counts.changed === 0 && r4Real.counts.unchanged === 24, `row 4 real: got ${show(r4Real.counts)}`);

  // Altered base: Layer carries Alpha with modified base-item -> refused 409 in both dry run and real, nothing written
  const modDry = refused(layerModifiedDry, 'dry', 409, CODE);
  const modReal = refused(layerModified, 'imp', 409, CODE);
  assert(show(modDry) === show(modReal), 'modified base dryRun and real refusal are identical');
  const hit = modReal.clashes.find((c) => c.address === `39998:${B}:base-item`);
  assert(hit && hit.reason === 'address' && hit.existingTapestry && hit.existingTapestry.name === 'Layer Alpha' && hit.incomingTapestry.name === 'Layer Extension',
    `modified base clash names base-item held by Layer Alpha; got ${show(modReal.clashes)}`);
  assert(F.sameGraph(stateLayerAlpha, layerModified.state()), 'modified base refusal wrote nothing');

  // Removed link on Alpha -> refused 409 in both dry run and real, nothing written
  const rmDry = refused(layerRemovedLinkDry, 'dry', 409, CODE);
  const rmReal = refused(layerRemovedLink, 'imp', 409, CODE);
  assert(show(rmDry) === show(rmReal), 'removed link dryRun and real refusal are identical');
  assert(rmReal.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
    `removed link clash names Layer Alpha; got ${show(rmReal.clashes)}`);
  assert(F.sameGraph(stateLayerAlpha, layerRemovedLink.state()), 'removed link refusal wrote nothing');

  // Changed link properties on Alpha -> refused 409 in both dry run and real, nothing written
  const chgDry = refused(layerChangedLinkDry, 'dry', 409, CODE);
  const chgReal = refused(layerChangedLink, 'imp', 409, CODE);
  assert(show(chgDry) === show(chgReal), 'changed link dryRun and real refusal are identical');
  assert(chgReal.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
    `changed link clash names Layer Alpha; got ${show(chgReal.clashes)}`);
  assert(F.sameGraph(stateLayerAlpha, layerChangedLink.state()), 'changed link refusal wrote nothing');

  // Added link between two of Alpha's own nodes (neither end in arriving tapestry) -> refused 409, nothing written
  const addDry = refused(layerAddedBaseLinkDry, 'dry', 409, CODE);
  const addReal = refused(layerAddedBaseLink, 'imp', 409, CODE);
  assert(show(addDry) === show(addReal), 'added link between base nodes: dryRun and real refusal identical');
  assert(addReal.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
    `added link between base nodes names Layer Alpha; got ${show(addReal.clashes)}`);
  assert(F.sameGraph(stateLayerAlpha, layerAddedBaseLink.state()), 'added link between base nodes refusal wrote nothing');

  // Allowed: Added link from Layer's own node (layer-item) to Alpha's node (base-item) -> passes 200
  const ownToBaseDry = answered(layerOwnToBaseLink, 'dry');
  const ownToBaseReal = answered(layerOwnToBaseLink, 'imp');
  assert(ownToBaseDry.counts.changed === 0 && ownToBaseReal.counts.changed === 0, `link from layer node to base node passes 200; got dry=${show(ownToBaseDry.counts)}, real=${show(ownToBaseReal.counts)}`);
  assert(I.relsBetween(layerOwnToBaseLink.state(), `39998:${B}:layer-item`, 'CITES', `39998:${B}:base-item`).length === 1, 'layer->base link was created');
});

test('FC11: hand-made concept belonging to no tapestry is protected when changed or key-clashed, and passes when unchanged (dry run and real agree)', async () => {
  const { stateHand, handChangedDry, handChanged, handSame, handKeyDry, handKey } = await main();
  const qAddr = `39998:${B}:quantity`;
  const qKey = I.keyAt(stateHand, qAddr);

  // Changed hand-made concept -> refused 409 with existingTapestry: null and "belongs to no tapestry"
  const chgDry = refused(handChangedDry, 'dry', 409, CODE);
  const chgReal = refused(handChanged, 'imp', 409, CODE);
  assert(show(chgDry) === show(chgReal), 'hand-made change: dryRun and real refusal are identical');
  const hit = chgReal.clashes.find((c) => c.address === qAddr);
  assert(hit && hit.key === qKey && hit.reason === 'address' && hit.existingTapestry === null && hit.incomingTapestry.name === 'Beta Pack',
    `hand-made clash carries key, reason address, existingTapestry null; got ${show(chgReal.clashes)}`);
  assert(String(chgReal.error).includes('belongs to no tapestry') && String(chgReal.error).includes(qKey), `error says belongs to no tapestry and names key; got ${show(chgReal.error)}`);
  assert(F.sameGraph(stateHand, handChanged.state()), 'hand-made change refusal wrote nothing');

  // Unchanged hand-made concept -> passes 200 with 0 changed in dry run and real
  const sameDry = answered(handSame, 'dry');
  const sameReal = answered(handSame, 'imp');
  assert(sameDry.counts.changed === 0 && sameDry.counts.unchanged === 11, `unchanged hand-made dryRun: expected 0 changed, 11 unchanged; got ${show(sameDry.counts)}`);
  assert(sameReal.counts.changed === 0 && sameReal.counts.unchanged === 11, `unchanged hand-made real: expected 0 changed, 11 unchanged; got ${show(sameReal.counts)}`);

  // Same concept key at another address against hand-made concept -> refused 409 in dry run and real
  const keyDry = refused(handKeyDry, 'dry', 409, CODE);
  const keyReal = refused(handKey, 'imp', 409, CODE);
  assert(show(keyDry) === show(keyReal), 'hand-made concept-key: dryRun and real refusal are identical');
  const kHit = keyReal.clashes.find((c) => c.reason === 'concept-key' && c.conceptKey === 'quantity');
  assert(kHit && kHit.address === qAddr && kHit.key === qKey && kHit.incomingAddress === `39998:${B}:quantity~1` && kHit.existingTapestry === null,
    `hand-made concept-key clash names existing header, incomingAddress, existingTapestry null; got ${show(keyReal.clashes)}`);
  assert(String(keyReal.error).includes('belongs to no tapestry'), `concept-key error says belongs to no tapestry; got ${show(keyReal.error)}`);
  assert(F.sameGraph(stateHand, handKey.state()), 'hand-made concept-key refusal wrote nothing');
});

test('FC12: bare placeholder filled in stays protected afterwards (both newly filled and undated filled), included in key checks and exports; ordinary and firmware files changing seeded firmware are refused 409', async () => {
  const {
    phState, phRun, stateAfterPh, phAfterBetaDry, phAfterBeta, phAfterNonce, phExportAfter,
    stateUndatedPh, phUndatedBetaDry, phUndatedBeta, phUndatedNonce, phUndatedExport,
    seededBase, ordinaryOverSeed, fwOverSeed, stateSeededHand, seededHandRefused,
  } = await main();

  // Bare placeholder at 39998:B:quantity (NostrEvent, created_at null, no content) is filled in and keeps its key
  const phKey = I.keyAt(phState, `39998:${B}:quantity`);
  const phDry = answered(phRun, 'dry');
  const phReal = answered(phRun, 'imp');
  assert(phDry.counts.changed === 1 && phReal.counts.changed === 1, `placeholder filled in dry and real; got dry=${show(phDry.counts)}, real=${show(phReal.counts)}`);
  assert(I.keyAt(stateAfterPh, `39998:${B}:quantity`) === phKey, 'placeholder kept its tapestryKey');
  const filledNode = I.nodeAt(stateAfterPh, `39998:${B}:quantity`);
  assert(filledNode && filledNode.props.created_at !== null && filledNode.props.created_at !== undefined, `newly filled placeholder receives created_at; got ${show(filledNode && filledNode.props)}`);

  // After filling a bare placeholder: Beta arriving is refused 409 (dry & real), nothing written
  const betaAfterDry = refused(phAfterBetaDry, 'dry', 409, CODE);
  const betaAfterReal = refused(phAfterBeta, 'imp', 409, CODE);
  assert(show(betaAfterDry) === show(betaAfterReal), 'filled placeholder with a created_at: dryRun and real refusal identical');
  assert(betaAfterReal.clashes.some((c) => c.address === `39998:${B}:quantity` && c.existingTapestry && c.existingTapestry.name === 'Alpha Pack'),
    `filled placeholder with a created_at clash names Alpha Pack; got ${show(betaAfterReal.clashes)}`);
  assert(F.sameGraph(stateAfterPh, phAfterBeta.state()), 'filled placeholder with a created_at refusal wrote nothing');
  // Concept-key check and export both include the newly filled placeholder
  const nonceAfter = refused(phAfterNonce, 'imp', 409, CODE);
  assert(nonceAfter.clashes.some((c) => c.reason === 'concept-key' && c.address === `39998:${B}:quantity`), `newly filled placeholder participates in concept-key check; got ${show(nonceAfter.clashes)}`);
  const exportedAfter = D.fileOf(phExportAfter, 'ex');
  assert(exportedAfter.doc.nodes.some((n) => n.address === `39998:${P}:quantity`), 'newly filled placeholder is included in export file');

  // A filled placeholder with no created_at (NostrEvent, with real labels and tags) is also protected, key-checked, and exported
  const betaUndatedDry = refused(phUndatedBetaDry, 'dry', 409, CODE);
  const betaUndatedReal = refused(phUndatedBeta, 'imp', 409, CODE);
  assert(show(betaUndatedDry) === show(betaUndatedReal), 'filled placeholder with no created_at: dryRun and real refusal identical');
  assert(betaUndatedReal.clashes.some((c) => c.address === `39998:${B}:quantity`),
    `filled placeholder with no created_at clash refused; got ${show(betaUndatedReal.clashes)}`);
  assert(F.sameGraph(stateUndatedPh, phUndatedBeta.state()), 'filled placeholder with no created_at refusal wrote nothing');
  const nonceUndated = refused(phUndatedNonce, 'imp', 409, CODE);
  assert(nonceUndated.clashes.some((c) => c.reason === 'concept-key' && c.address === `39998:${B}:quantity`), `undated filled placeholder participates in concept-key check; got ${show(nonceUndated.clashes)}`);
  const exportedUndated = D.fileOf(phUndatedExport, 'ex');
  assert(exportedUndated.doc.nodes.some((n) => n.address === `39998:${P}:quantity`), 'undated filled placeholder is included in export file');

  // An ordinary file attempting to change seeded firmware word is refused 409 (dry & real), writes nothing, and says "part of the installed firmware" (never "belongs to no tapestry").
  const ordDry = refused(ordinaryOverSeed, 'ord-dry', 409, CODE);
  const ordReal = refused(ordinaryOverSeed, 'ord-imp', 409, CODE);
  assert(show(ordDry) === show(ordReal), 'ordinary file over seeded firmware: dryRun and real refusal identical');
  const ordHit = ordReal.clashes.find((c) => c.address === `39998:${S.TA}:word`);
  assert(ordHit && ordHit.existingTapestry === null && ordHit.incomingTapestry.name === 'Ordinary Pack',
    `ordinary file clash names seeded firmware word; got ${show(ordReal.clashes)}`);
  assert(/part of the installed firmware/i.test(String(ordReal.error)) && !/belongs to no tapestry/i.test(String(ordReal.error)),
    `ordinary firmware refusal says part of the installed firmware and not belongs to no tapestry; got ${show(ordReal.error)}`);
  assert(!I.nodeAt(ordinaryOverSeed.state(), `39999:${S.TA}:tapestry-ordinary-fw`), 'ordinary tapestry node was not written');

  // Firmware's own file arriving afterwards (and directly over seeded instance) is also refused 409 (dry & real) with nothing written.
  const fwAfterDry = refused(ordinaryOverSeed, 'fw-after-dry', 409, CODE);
  const fwAfterReal = refused(ordinaryOverSeed, 'fw-after-imp', 409, CODE);
  assert(show(fwAfterDry) === show(fwAfterReal), 'firmware file after ordinary refusal: dryRun and real identical');
  const fwAfterHit = fwAfterReal.clashes.find((c) => c.address === `39998:${S.TA}:word`);
  assert(fwAfterHit && fwAfterHit.existingTapestry === null,
    `seeded firmware word stays installed firmware (not Ordinary Pack); got ${show(fwAfterReal.clashes)}`);
  assert(/part of the installed firmware/i.test(String(fwAfterReal.error)) && !/belongs to no tapestry/i.test(String(fwAfterReal.error)),
    `firmware refusal says part of the installed firmware; got ${show(fwAfterReal.error)}`);
  assert(F.sameGraph(seededBase, ordinaryOverSeed.state()), 'neither ordinary nor firmware file altered seeded graph');

  const fwDry = refused(fwOverSeed, 'dry', 409, CODE);
  const fwReal = refused(fwOverSeed, 'imp', 409, CODE);
  assert(show(fwDry) === show(fwReal), 'firmware over seeded instance: dryRun and real refusal identical');
  const fwHit = fwReal.clashes.find((c) => c.address === `39998:${S.TA}:word`);
  assert(fwHit && fwHit.existingTapestry === null && fwHit.incomingTapestry.name === 'Firmware Update',
    `firmware file clash names seeded firmware word; got ${show(fwReal.clashes)}`);
  assert(/part of the installed firmware/i.test(String(fwReal.error)) && !/belongs to no tapestry/i.test(String(fwReal.error)),
    `firmware direct refusal says part of the installed firmware; got ${show(fwReal.error)}`);
  assert(F.sameGraph(seededBase, fwOverSeed.state()), 'firmware over seeded refusal wrote nothing');

  // Hand-made concept on that same seeded instance (NOT in installed-firmware) is still protected and refused 409
  const shDry = refused(seededHandRefused, 'dry', 409, CODE);
  const shReal = refused(seededHandRefused, 'imp', 409, CODE);
  assert(show(shDry) === show(shReal), 'seeded hand-made refusal: dryRun and real identical');
  const shHit = shReal.clashes.find((c) => c.address === `39998:${S.TA}:quantity`);
  assert(shHit && shHit.existingTapestry === null && String(shReal.error).includes('belongs to no tapestry'), `hand-made concept on seeded instance refused; got ${show(shReal.clashes)}`);
  assert(F.sameGraph(stateSeededHand, seededHandRefused.state()), 'seeded hand-made refusal wrote nothing');
});

test('FC15: a tapestry carried in graph.imports is not owned by the layer on second import (either install order, nodes and links, and older layer after base upgrade)', async () => {
  const {
    stateAlphaThenLayer, stateLayerThenAlpha,
    secondNodeAlteredDry, secondNodeAltered, secondRmLinkDry, secondRmLink, secondChgLinkDry, secondChgLink,
    secondAddLinkDry, secondAddLink, secondUnchanged, secondOwnToBase,
    revOrderAlteredDry, revOrderAltered, alphaUpgraded, stateAlphaV2, olderLayerAfterUpgradeDry, olderLayerAfterUpgrade,
  } = await main();

  // 1. Base then Layer, then second import of Layer altering base node or adding/removing/changing base links -> 409 dry & real, nothing written
  for (const [label, dryRun, realRun] of [
    ['second import altered base node', secondNodeAlteredDry, secondNodeAltered],
    ['second import removed base link', secondRmLinkDry, secondRmLink],
    ['second import changed base link', secondChgLinkDry, secondChgLink],
    ['second import added base link', secondAddLinkDry, secondAddLink],
  ]) {
    const dryBody = refused(dryRun, 'dry', 409, CODE);
    const realBody = refused(realRun, 'imp', 409, CODE);
    assert(show(dryBody) === show(realBody), `${label}: dryRun and real refusal identical`);
    assert(realBody.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
      `${label}: clash names Layer Alpha; got ${show(realBody.clashes)}`);
    assert(F.sameGraph(stateAlphaThenLayer, realRun.state()), `${label}: wrote nothing`);
  }

  // 2. Same second import unchanged -> 200 and 0 changed
  const sameDry = answered(secondUnchanged, 'dry');
  const sameReal = answered(secondUnchanged, 'imp');
  assert(sameDry.counts.nodes === 0 && sameDry.counts.changed === 0 && sameReal.counts.nodes === 0 && sameReal.counts.changed === 0,
    `unchanged second import: expected 0 new, 0 changed; got dry=${show(sameDry.counts)} real=${show(sameReal.counts)}`);

  // 3. Second import adding a link from Layer's own node to Alpha's base node -> 200
  const ownLinkDry = answered(secondOwnToBase, 'dry');
  const ownLinkReal = answered(secondOwnToBase, 'imp');
  assert(ownLinkDry.counts.changed === 0 && ownLinkReal.counts.changed === 0 && ownLinkReal.counts.relationships === 1,
    `second import own->base link passes 200; got dry=${show(ownLinkDry.counts)} real=${show(ownLinkReal.counts)}`);
  assert(I.relsBetween(secondOwnToBase.state(), `39998:${B}:layer-item`, 'CITES', `39998:${B}:base-item`).length === 1, 'second import layer->base link created');

  // 4. Reverse order: Layer first, then Alpha, then altered Layer -> 409 dry & real, nothing written
  const revDry = refused(revOrderAlteredDry, 'dry', 409, CODE);
  const revReal = refused(revOrderAltered, 'imp', 409, CODE);
  assert(show(revDry) === show(revReal), 'reverse order altered layer: dryRun and real refusal identical');
  assert(revReal.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
    `reverse order altered layer names Layer Alpha; got ${show(revReal.clashes)}`);
  assert(F.sameGraph(stateLayerThenAlpha, revOrderAltered.state()), 'reverse order altered layer wrote nothing');

  // 5. Base upgraded (Alpha V2), then older Layer arrives -> 409 dry & real, and Alpha V2 update stands
  const up = answered(alphaUpgraded, 'up');
  assert(up.counts.changed >= 1, `Alpha V2 upgrade succeeded; got ${show(up.counts)}`);
  const oldDry = refused(olderLayerAfterUpgradeDry, 'dry', 409, CODE);
  const oldReal = refused(olderLayerAfterUpgrade, 'imp', 409, CODE);
  assert(show(oldDry) === show(oldReal), 'older layer after base upgrade: dryRun and real refusal identical');
  assert(oldReal.clashes.some((c) => c.address === `39998:${B}:base-item` && c.existingTapestry && c.existingTapestry.name === 'Layer Alpha'),
    `older layer clash names Layer Alpha; got ${show(oldReal.clashes)}`);
  assert(F.sameGraph(stateAlphaV2, olderLayerAfterUpgrade.state()), 'older layer refusal kept Alpha V2 update intact');
});

test('FC14: re-importing or upgrading a tapestry succeeds (dry run and real) even when another concept with the same key already exists at another address', async () => {
  const { dupReimport } = await main();
  const reDry = answered(dupReimport, 're-dry');
  const reReal = answered(dupReimport, 're');
  assert(reDry.counts.nodes === 0 && reDry.counts.changed === 0, `re-import dryRun passes 200 with 0 changed; got ${show(reDry.counts)}`);
  assert(reReal.counts.nodes === 0 && reReal.counts.changed === 0, `re-import real passes 200 with 0 changed; got ${show(reReal.counts)}`);
  const upDry = answered(dupReimport, 'up-dry');
  const upReal = answered(dupReimport, 'up');
  assert(upDry.counts.changed >= 1 && upReal.counts.changed >= 1, `upgrade dryRun and real pass 200; got dry=${show(upDry.counts)}, real=${show(upReal.counts)}`);
});

test('FC13: second clash check inside the write transaction catches mid-transaction clashes and rolls back', async () => {
  const { txKeyState, txKeyRace, txAddrState, txAddrRace } = await main();

  // Case A: concept-key clash arriving after tapestryLock (not in lookups, so already-here does not fire)
  const keyAfter = txKeyRace.state();
  assert((keyAfter.log || []).some((x) => x.call === 'meanwhile'), 'setup: meanwhile fired after tapestryLock (key race)');
  const keyBody = refused(txKeyRace, 'imp', 409, CODE);
  const kHit = keyBody.clashes.find((c) => c.reason === 'concept-key' && c.conceptKey === 'quantity');
  assert(kHit && kHit.address === `39998:${B}:quantity` && kHit.incomingAddress === `39998:${B}:quantity~1` && kHit.existingTapestry === null,
    `in-transaction concept-key clash caught; got ${show(keyBody.clashes)}`);
  assert(!I.nodeAt(keyAfter, `39998:${B}:quantity~1`) && !I.nodeAt(keyAfter, `39998:${B}:bolt`), 'rolled back: nothing of Nonce Pack written');
  assert(I.importEntries(keyAfter).length === 0, 'rolled back: no import file change entry');
  assert(F.live(keyAfter).length === F.live(txKeyState).length + 1, 'only the meanwhile node was added');

  // Case B: existing unchanged Alpha node modified after tapestryLock -> txCheck catches address clash inside tx
  const addrAfter = txAddrRace.state();
  assert((addrAfter.log || []).some((x) => x.call === 'meanwhile'), 'setup: meanwhile fired after tapestryLock (address race)');
  const addrBody = refused(txAddrRace, 'imp', 409, CODE);
  const aHit = addrBody.clashes.find((c) => c.address === `39998:${B}:base-item`);
  assert(aHit && aHit.reason === 'address' && aHit.existingTapestry && aHit.existingTapestry.name === 'Layer Alpha',
    `in-transaction address clash caught; got ${show(addrBody.clashes)}`);
  assert(!I.nodeAt(addrAfter, `39998:${B}:layer-item`), 'rolled back: Layer Extension nodes not written');
  assert(I.importEntries(addrAfter).length === I.importEntries(txAddrState).length, 'rolled back: no new import change entry');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
