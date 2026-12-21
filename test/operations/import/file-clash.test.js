'use strict';
/**
 * import file — refuses a clash between two tapestries. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.md
 *   ADR:   engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Amendment 2)
 *   Plan:  engineering-team/stories/firmware-from-file/5-import-refuses-tapestry-clash.test-plan.md
 *
 * Stack-free: generic made-up tapestries built on world B (test/helpers/fileImportFixtures.js; firmware under KEYS_B).
 *
 *   FC1  declaration & listing: import file declares held-by-another-tapestry at 409, and GET /api/tapestry/operations
 *        lists it
 *   FC2  one clashing concept between two tapestries: refused 409 held-by-another-tapestry; every clashing own node
 *        listed with key, name, existing tapestry and arriving tapestry; node, relationship and change-entry counts
 *        equal before and after, and nothing written
 *   FC3  three clashing concepts between two tapestries: all three concept headers and their clashing core nodes
 *        listed; nothing written
 *   FC4  dry run of both clashes: exact same 409 held-by-another-tapestry answer, nothing written
 *   FC5  fifty-plus clashing nodes (56 nodes across 7 concepts): every single clash listed in both body.clashes and
 *        body.error with no truncation; nothing written
 *   FC6  concept-key clash at a different address (nonce address carrying the same concept key): refused 409
 *        held-by-another-tapestry, naming the existing concept header, its key, name and both tapestries; nothing written
 *   FC7  same tapestry with nested sub-tapestry: re-import and upgrade succeed with zero false clashes; an unrelated
 *        second tapestry installs cleanly beside it; a clashing third tapestry is refused and attributes the clash to
 *        the enclosing tapestry
 *   FC8  another author's node at the same address in two different tapestries: reused and never changed, not refused
 *   FC9  records: docs/TAPESTRY_GRAPH_FILE.md, docs/GRAPH_OPERATIONS_CATALOG.md and ADR firmware-from-file/0002
 *        Amendment 2 document held-by-another-tapestry and how tapestry ownership is decided
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const CG = require('../../helpers/cypherGraphFake');

const { ROOT, assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — refuses a clash between two tapestries');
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
 * concepts: [{ name, plural, description? }], optional extraNodes, subTapestries: [{ d, name, concepts: [slug] }],
 * withCat: include alice's cat header in graph.nodes.
 */
async function buildTapestryFile({ dTag, name, concepts, withCat = false, subTapestries = [] }) {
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

  // Optional nested sub-tapestries (modeled on a pack carrying internal sub-listings).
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

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const b = I.worldB();
    const common = { ownEvents: b.ownEvents };

    // Build all test tapestries up front.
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
    ]);

    // Build a concept-key clash at a different address (nonce ~1 carrying concept key 'quantity').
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

    // FC1 + FC2 + FC4 + FC6: import Alpha Pack, then try Beta Pack (dry & real) and Nonce Pack (dry & real).
    const firstOne = I.runB({ ...common, state: I.copy(b.state), label: 'clash-one-init', requests: [post('init', 'owner', packOne.bytes), { id: 'ops', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' }] });
    const stateOne = firstOne.state();
    const clashOneDry = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-one-dry', requests: [post('dry', 'owner', packTwoOneClash.bytes, { dryRun: true })] });
    const clashOne = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-one', requests: [post('imp', 'owner', packTwoOneClash.bytes)] });
    const clashNonceDry = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-nonce-dry', requests: [post('dry', 'owner', nonceBytes, { dryRun: true })] });
    const clashNonce = I.runB({ ...common, state: I.copy(stateOne), label: 'clash-nonce', requests: [post('imp', 'owner', nonceBytes)] });

    // FC3 + FC4: Trio Pack A, then Trio Pack B (dry & real).
    const firstTrio = I.runB({ ...common, state: I.copy(b.state), label: 'clash-trio-init', requests: [post('init', 'owner', packThreeFirst.bytes)] });
    const stateTrio = firstTrio.state();
    const clashTrioDry = I.runB({ ...common, state: I.copy(stateTrio), label: 'clash-trio-dry', requests: [post('dry', 'owner', packThreeSecond.bytes, { dryRun: true })] });
    const clashTrio = I.runB({ ...common, state: I.copy(stateTrio), label: 'clash-trio', requests: [post('imp', 'owner', packThreeSecond.bytes)] });

    // FC5: Many Pack A (7 concepts = 56 clashing concept core nodes), then Many Pack B.
    const firstMany = I.runB({ ...common, state: I.copy(b.state), label: 'clash-many-init', requests: [post('init', 'owner', packManyFirst.bytes)] });
    const stateMany = firstMany.state();
    const clashMany = I.runB({ ...common, state: I.copy(stateMany), label: 'clash-many', requests: [post('imp', 'owner', packManySecond.bytes)] });

    // FC7: Outer Release v1 (with Inner Sub), re-import v1, upgrade to v2, install unrelated Garden Pack, refuse Intruder Pack.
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

    // FC8: Other author's node (alice's cat) shared across two distinct tapestries.
    const withCat = I.worldB({ withCat: true });
    const catBefore = I.copy(I.nodeAt(withCat.state, packCatOne.catAddr));
    const catRun = I.runB({
      ownEvents: withCat.ownEvents,
      state: I.copy(withCat.state),
      label: 'clash-cat',
      requests: [post('one', 'owner', packCatOne.bytes), post('two', 'owner', packCatTwo.bytes)],
    });

    return {
      firstOne, stateOne, clashOneDry, clashOne, clashNonceDry, clashNonce,
      firstTrio, stateTrio, clashTrioDry, clashTrio,
      firstMany, stateMany, clashMany,
      nested, stateNested, intruder,
      packCatOne, catBefore, catRun,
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

test('FC2: two tapestries sharing one concept: refused 409 held-by-another-tapestry, every clash listed, nothing written', async () => {
  const { firstOne, stateOne, clashOne } = await main();
  answered(firstOne, 'init');
  const body = refused(clashOne, 'imp', 409, CODE);
  assert(String(body.error).endsWith(NOTHING), `refusal ends with "${NOTHING}"; got ${show(body.error)}`);
  assert(Array.isArray(body.clashes) && body.clashes.length >= 8, `clashes lists all clashing own nodes (header + core nodes); got ${show(body.clashes)}`);

  const qAddr = `39998:${B}:quantity`;
  const qKey = I.keyAt(stateOne, qAddr);
  const alphaAddr = `39999:${B}:tapestry-alpha-1`;
  const alphaKey = I.keyAt(stateOne, alphaAddr);
  const betaAddr = `39999:${B}:tapestry-beta-1`;

  const qClash = body.clashes.find((c) => c.address === qAddr);
  assert(qClash, `clashes includes quantity header ${qAddr}; got ${show(body.clashes.map((c) => c.address))}`);
  assert(qClash.key === qKey && qClash.name === 'quantity' && qClash.conceptKey === 'quantity', `quantity clash has key, name and conceptKey; got ${show(qClash)}`);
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

test('FC3: two tapestries sharing three concepts: all three listed, nothing written', async () => {
  const { firstTrio, stateTrio, clashTrio } = await main();
  answered(firstTrio, 'init');
  const body = refused(clashTrio, 'imp', 409, CODE);
  assert(Array.isArray(body.clashes) && body.clashes.length >= 24, `clashes lists all nodes across 3 concepts; got ${body.clashes && body.clashes.length}`);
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

test('FC5: fifty-plus clashes (56 nodes across 7 concepts): all listed with no truncation, nothing written', async () => {
  const { firstMany, stateMany, clashMany } = await main();
  answered(firstMany, 'init');
  const body = refused(clashMany, 'imp', 409, CODE);
  assert(Array.isArray(body.clashes) && body.clashes.length >= 56, `all 56+ clashes listed (no cap at 50); got ${body.clashes && body.clashes.length}`);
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

test('FC9: docs, catalog and ADR 0002 Amendment 2 document held-by-another-tapestry and tapestry ownership', () => {
  const guide = fs.readFileSync(path.join(ROOT, 'docs/TAPESTRY_GRAPH_FILE.md'), 'utf8');
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const adr = fs.readFileSync(path.join(ROOT, 'engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md'), 'utf8');
  assert(guide.includes(CODE), `docs/TAPESTRY_GRAPH_FILE.md names ${CODE}`);
  assert(catalog.includes(CODE), `docs/GRAPH_OPERATIONS_CATALOG.md names ${CODE}`);
  assert(/## Amendment 2\b/.test(adr) && adr.includes(CODE) && /Proposed/i.test(adr.split(/## Amendment 2\b/)[1]), 'ADR 0002 has Proposed Amendment 2 naming held-by-another-tapestry');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
