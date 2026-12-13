'use strict';
/**
 * graph list-graphs — stack-free backend suite for Story tapestry-explorer-search-tapestries #2
 * (ADR tapestry-explorer-search-tapestries/0004 Decision 1).
 *
 *   LG1  Tapestries sorted in name order (case-insensitive, exact, tapestryKey; unnamed last)
 *   LG2  POV filtering (`owner` vs `everyone`), kept vs unverified/stranger nodes, `UNKNOWN_POV` 400
 *   LG3  Brain count is 0 when brain concept is absent, and counts elements when brain is installed
 *   LG4  Call 17 / D8 filing: `conceptGraph` (`concept-graph` + `IS_THE_CONCEPT_GRAPH_FOR`) vs `other` (`graph`,
 *        `property-tree-graph`, `core-nodes-graph`, `IS_THE_PROPERTY_TREE_GRAPH_FOR`, `IS_THE_CORE_GRAPH_FOR`),
 *        deduplicated so a node counted via both element walk and wiring counts once
 *   LG5  GraphChange exclusion and placeholder `{}` tapestryKey exclusion
 *   LG6  Auth (`owner-and-admins`; visitor 401, stranger 403, admin 200) and read-only enforcement
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState, readState } = require('../../helpers/graphFake');

const { ROOT, TA, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-graphs');

const ROUTE = '/api/tapestry/graph/list-graphs';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-graphs.js');
const STRANGER = 'ef'.repeat(32);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/list-graphs.js does not exist yet');
}

const get = (id, caller, params = {}) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.append(k, String(v));
  const qs = u.toString();
  return { id, method: 'GET', url: qs ? `${ROUTE}?${qs}` : ROUTE, caller };
};

function buildSeed({ withBrains = false, strangerTapestry = false } = {}) {
  const state = emptyState();
  const keys = {};

  const add = (labelName, labels, props) => {
    const p = { tapestryKey: crypto.randomUUID(), ...props };
    const n = { eid: state.nextEid++, labels, props: p };
    state.nodes.push(n);
    if (labelName) keys[labelName] = p.tapestryKey;
    return n;
  };
  const link = (from, type, to) => {
    state.rels.push({ eid: state.nextEid++, type, from: from.eid, to: to.eid, props: {} });
  };

  const makeConcept = (slug) => {
    const h = add(`h_${slug}`, ['ConceptHeader', 'TapestryNode'], {
      uuid: `39998:${TA}:${slug}`, name: slug, pubkey: TA,
    });
    const sup = add(`sup_${slug}`, ['Superset', 'Set', 'TapestryNode'], {
      uuid: `39999:${TA}:${slug}-superset`, name: `${slug}s`, pubkey: TA,
    });
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    return { h, sup };
  };

  const tapC = makeConcept('tapestry');
  const cgC = makeConcept('concept-graph');
  const gC = makeConcept('graph');
  const ptC = makeConcept('property-tree-graph');
  const cnC = makeConcept('core-nodes-graph');

  if (withBrains) {
    const ig = add('installed_fw', ['TapestryNode'], {
      uuid: `39999:${TA}:installed-firmware`,
      pubkey: TA,
      name: 'installed firmware',
      installed: JSON.stringify({ version: '1.0.0', at: '2026-12-01T00:00:00Z' }),
    });
    const fwJson = JSON.stringify({
      installedFirmware: {
        version: '1.0.0',
        at: '2026-12-01T00:00:00Z',
        references: [],
        keptRelationships: [],
      },
      graph: {
        nodes: ['tapestry', 'brain', 'concept-graph', 'graph', 'property-tree-graph', 'core-nodes-graph']
          .map((slug) => ({ slug: `39998:${TA}:${slug}` })),
        relationships: [],
        imports: [],
      },
    });
    const igTag = add('installed_fw_tag', ['NostrEventTag', 'TapestryNode'], { type: 'json', value: fwJson });
    link(ig, 'HAS_TAG', igTag);

    const brC = makeConcept('brain');
    const b1 = add('brain_1', ['TapestryNode'], { uuid: `39999:${TA}:brain-1`, name: 'Alpha Brain', pubkey: TA });
    link(brC.sup, 'HAS_ELEMENT', b1);
  }

  const dogH = add('h_dog', ['ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:dog`, name: 'dog', pubkey: TA });
  const dogSup = add('sup_dog', ['Superset', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:dog-superset`, name: 'dogs', pubkey: TA });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogSup);

  const tapPhysics = add('tap_physics', ['TapestryNode'], { uuid: `39999:${TA}:physics`, name: 'physics', pubkey: TA });
  const tapBot = add('tap_bot', ['TapestryNode'], { uuid: `39999:${TA}:bot`, name: 'Bot Team', pubkey: OWNER });
  const tapFirmware = add('tap_firmware', ['TapestryNode'], { uuid: `39999:${TA}:fw`, name: 'firmware', pubkey: TA });
  const tapUnnamed = add('tap_unnamed', ['TapestryNode'], { uuid: `39999:${TA}:unnamed`, pubkey: TA });
  const tapChange = add('tap_change', ['TapestryNode', 'GraphChange'], { name: 'should ignore change', pubkey: TA });
  const tapPlaceholder = { eid: state.nextEid++, labels: ['TapestryNode'], props: { tapestryKey: '{}', name: 'placeholder', pubkey: TA } };
  state.nodes.push(tapPlaceholder);

  link(tapC.sup, 'HAS_ELEMENT', tapPhysics);
  link(tapC.sup, 'HAS_ELEMENT', tapBot);
  link(tapC.sup, 'HAS_ELEMENT', tapFirmware);
  link(tapC.sup, 'HAS_ELEMENT', tapUnnamed);
  link(tapC.sup, 'HAS_ELEMENT', tapPlaceholder);
  link(tapChange, 'IS_THE_CORE_GRAPH_FOR', dogH);

  if (strangerTapestry) {
    const tapStranger = add('tap_stranger', ['TapestryNode'], { uuid: `39999:${STRANGER}:s`, name: 'alpha stranger', pubkey: STRANGER });
    link(tapC.sup, 'HAS_ELEMENT', tapStranger);
  }

  // One concept's own graph (`conceptGraph`): 1 via element + wiring (count ONCE) + 1 via element + 1 via wiring = 3
  const cgBoth = add('cg_both', ['TapestryNode'], { uuid: `39999:${TA}:dog-cg`, name: 'cg both', pubkey: TA });
  const cgElOnly = add('cg_el', ['TapestryNode'], { uuid: `39999:${TA}:el-cg`, name: 'cg el', pubkey: TA });
  const cgWireOnly = add('cg_wire', ['TapestryNode'], { uuid: `39999:${TA}:wire-cg`, name: 'cg wire', pubkey: TA });
  link(cgC.sup, 'HAS_ELEMENT', cgBoth);
  link(cgBoth, 'IS_THE_CONCEPT_GRAPH_FOR', dogH);
  link(cgC.sup, 'HAS_ELEMENT', cgElOnly);
  link(cgWireOnly, 'IS_THE_CONCEPT_GRAPH_FOR', dogH);

  // Other: `graph` + `property-tree-graph` (plus IS_THE_PROPERTY_TREE_GRAPH_FOR -> count ONCE) + `core-nodes-graph` + IS_THE_CORE_GRAPH_FOR = 4
  const oGraph = add('o_g', ['TapestryNode'], { uuid: `39999:${TA}:o-g`, name: 'other graph', pubkey: TA });
  const oPt = add('o_pt', ['TapestryNode'], { uuid: `39999:${TA}:o-pt`, name: 'other pt', pubkey: TA });
  const oCn = add('o_cn', ['TapestryNode'], { uuid: `39999:${TA}:o-cn`, name: 'other cn', pubkey: TA });
  const oCoreWire = add('o_core_wire', ['TapestryNode'], { uuid: `39999:${TA}:o-cw`, name: 'other cw', pubkey: TA });
  link(gC.sup, 'HAS_ELEMENT', oGraph);
  link(ptC.sup, 'HAS_ELEMENT', oPt);
  link(oPt, 'IS_THE_PROPERTY_TREE_GRAPH_FOR', dogH);
  link(cnC.sup, 'HAS_ELEMENT', oCn);
  link(oCoreWire, 'IS_THE_CORE_GRAPH_FOR', dogH);

  const file = path.join(tmp('list-graphs-'), 'graph.json');
  writeState(file, state);
  return { file, state, keys };
}

test('LG1/LG3/LG4/LG5: counts all four kinds per call 17 / D8 filing and sorts tapestries by name (unnamed last)', () => {
  needDecl();
  const { file, state, keys } = buildSeed();
  const res = S.answered(S.runHarness({
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [get('ok', 'owner')],
    }],
  }, { dir: tmp('lg-main-') }));

  const ans = res.req('ok');
  assert(ans.status === 200 && ans.body.success === true, `LG1: 200 ok; got ${ans.status} ${show(ans.body)}`);
  const { counts, tapestries } = ans.body.data;

  assert(counts.tapestry === 4, `LG1: 4 real tapestries (excluding GraphChange & {}); got ${counts.tapestry}`);
  assert(counts.brain === 0, `LG3: brain count is 0 when absent; got ${counts.brain}`);
  assert(counts.conceptGraph === 3, `LG4: 3 conceptGraphs (union without double counting); got ${counts.conceptGraph}`);
  assert(counts.other === 4, `LG4: 4 other graphs across graph/pt/cn + wiring; got ${counts.other}`);

  const names = tapestries.map((t) => t.name);
  assert(JSON.stringify(names) === JSON.stringify(['Bot Team', 'firmware', 'physics', null]),
    `LG1: tapestries in name order (case-insensitive, unnamed last); got ${show(names)}`);
  assert(tapestries[3].tapestryKey === keys.tap_unnamed, 'LG1: unnamed tapestry last');
  assert(state.nodes.length === readState(file).nodes.length, 'LG6: read-only operation writes nothing');
});

test('LG3: brain count reflects kept brain elements when brain firmware concept is installed', () => {
  needDecl();
  const { file } = buildSeed({ withBrains: true });
  const res = S.answered(S.runHarness({
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [get('brain', 'admin', { pov: 'everyone' })],
    }],
  }, { dir: tmp('lg-brain-') }));

  const ans = res.req('brain');
  assert(ans.status === 200 && ans.body.success === true, `LG3: 200 ok; got ${ans.status} ${show(ans.body)}`);
  assert(ans.body.data.counts.brain === 1, `LG3: brain count 1; got ${ans.body.data.counts.brain}`);
});

test('LG2/LG6: POV filtering excludes unverified strangers on owner, includes on everyone; auth & unknown-pov refused', () => {
  needDecl();
  const { file } = buildSeed({ strangerTapestry: true });
  const res = S.answered(S.runHarness({
    firmwareList: false,
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        get('owner', 'owner', { pov: 'owner' }),
        get('everyone', 'owner', { pov: 'everyone' }),
        get('bad-shape', 'owner', { pov: 'nobody' }),
        get('bad-pov', 'owner', { pov: '11'.repeat(32) }),
        get('visitor', 'visitor'),
        get('stranger', 'stranger'),
      ],
    }],
  }, { dir: tmp('lg-pov-') }));

  const ownerView = res.req('owner');
  assert(ownerView.status === 200 && ownerView.body.data.counts.tapestry === 4,
    `LG2: owner POV hides unverified stranger tapestry; got ${show(ownerView.body.data.counts)}`);

  const everyoneView = res.req('everyone');
  assert(everyoneView.status === 200 && everyoneView.body.data.counts.tapestry === 5,
    `LG2: everyone POV shows stranger tapestry; got ${show(everyoneView.body.data.counts)}`);
  assert(everyoneView.body.data.tapestries[0].name === 'alpha stranger',
    `LG2: stranger tapestry sorted first alphabetically; got ${show(everyoneView.body.data.tapestries.map((t) => t.name))}`);

  const badShape = res.req('bad-shape');
  assert(badShape.status === 400, `LG2: bad shape refused 400; got ${badShape.status} ${show(badShape.body)}`);
  const badPov = res.req('bad-pov');
  assert(badPov.status === 400 && badPov.body.code === 'unknown-pov', `LG2: bad pov refused unknown-pov; got ${badPov.status} ${show(badPov.body)}`);

  assert(res.req('visitor').status === 401, `LG6: visitor refused 401; got ${res.req('visitor').status}`);
  assert(res.req('stranger').status === 403, `LG6: stranger refused 403; got ${res.req('stranger').status}`);
});

if (require.main === module) {
  const r = run();
  Promise.resolve(r).then((out) => {
    console.log(`${out.pass} passed, ${out.fail} failed`);
    if (out.fail > 0) process.exit(1);
  });
}

module.exports = { run };
