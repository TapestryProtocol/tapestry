'use strict';
/**
 * graph lookup-nodes: batched lookup of tapestryKeys for names, worked-out names, kinds, and existence.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0002-a-node-that-is-not-a-word.md (Decision 2)
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.test-plan.md (LN1-LN6)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher'.
 *
 * EXPECTED NOW (pre-implementation): LN1 to LN6 FAIL because src/operations/catalog/graph/lookup-nodes.js
 * does not exist yet.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph lookup-nodes');

const NAME = 'lookup-nodes';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-nodes/0002';

const uk = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function needDecl() {
  if (!fs.existsSync(DECL)) {
    throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 2)`);
  }
}

const get = (id, params = {}, caller = 'owner') => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    for (const x of Array.isArray(v) ? v : [v]) u.append(k, String(x));
  }
  return { id, method: 'GET', url: u.toString() ? `${ROUTE}?${u}` : ROUTE, caller };
};

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && d.pov && Array.isArray(d.nodes), `${id} answers { pov, nodes }; got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code,
    `${id}: want ${status}/${code}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  if (input) assert(x.body.input === input, `${id}: want input=${input}; got ${show(x.body)}`);
}

test('LN1: declaration shape, catalog and skill docs', () => {
  needDecl();
  const op = require(DECL);
  assert(op.group === 'graph' && op.name === NAME && op.kind === 'read' && op.access === 'owner-and-admins',
    `declaration shape: got ${show({ group: op.group, name: op.name, kind: op.kind, access: op.access })}`);
  const doc = fs.readFileSync(CATALOG, 'utf8');
  assert(doc.includes('GET /api/tapestry/graph/lookup-nodes'), 'docs/GRAPH_OPERATIONS_CATALOG.md must list GET /api/tapestry/graph/lookup-nodes');
  const prob = OC.countedProblems(doc, 'Graph reads', ['lookup-nodes']);
  assert(prob.length === 0, `catalog countedProblems: ${show(prob)}`);
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes('lookup-nodes'), 'SKILL.md must mention lookup-nodes');
});

test('LN2–LN6: lookup-nodes deduplicates, returns word names, worked-out names, outside kind, missing keys, and validates inputs', () => {
  needDecl();
  const st = emptyState();
  const addNode = (labels, props) => {
    const eid = st.nextEid++;
    st.nodes.push({ eid, labels: ['TapestryNode', ...labels], props });
    return eid;
  };
  const addRel = (fromEid, type, toEid) => {
    st.rels.push({ eid: st.nextEid++, type, from: fromEid, to: toEid, props: {} });
  };

  const dogHeaderEid = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    tapestryKey: uk(1), uuid: `39998:${TA}:dog`, name: 'dog', pubkey: TA, kind: 39998, created_at: 1730000000,
  });
  const dogSupEid = addNode(['NostrEvent', 'ListItem', 'Superset'], {
    tapestryKey: uk(2), uuid: `39999:${TA}:dog-sup`, name: 'superset for dogs', pubkey: TA, kind: 39999, created_at: 1730000000,
  });
  addRel(dogHeaderEid, 'IS_THE_CONCEPT_FOR', dogSupEid);
  const roverKey = uk(3);
  const roverEid = addNode(['NostrEvent', 'ListItem'], {
    tapestryKey: roverKey, uuid: `39999:${TA}:rover`, name: 'Rover', pubkey: TA, kind: 39999, created_at: 1730000000,
  });
  addRel(dogSupEid, 'HAS_ELEMENT', roverEid);
  const personKey = uk(301);
  addNode(['NostrUser'], { tapestryKey: personKey, pubkey: 'abcd1234'.repeat(8) });
  const tagKey = uk(101);
  const tagEid = addNode(['NostrEventTag'], { tapestryKey: tagKey, type: 'json', value: '{}' });
  addRel(roverEid, 'HAS_TAG', tagEid);
  const changeKey = uk(201);
  addNode(['GraphChange'], { tapestryKey: changeKey, at: '2026-12-08T20:14:00.000Z', byRole: 'owner', operation: 'graph update-node', keys: [], changes: '[]' });
  const outsideKey = uk(501);
  addNode(['NostrEvent', 'ListItem'], { tapestryKey: outsideKey, uuid: `39999:${TA}:outside`, name: 'Outside Item', pubkey: TA, kind: 39999, created_at: 1730000000 });
  const missingKey = uk(999);

  const dir = tmp('lookup-nodes-');
  const file = path.join(dir, 'graph.json');
  writeState(file, st);

  const r = S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file, engine: 'cypher' },
      requests: [
        get('batch', { nodes: [roverKey, personKey, tagKey, outsideKey, changeKey, missingKey, roverKey], pov: 'everyone' }),
        get('bad-key', { nodes: ['bad-uuid'], pov: 'everyone' }),
        get('bad-pov', { nodes: [roverKey], pov: 'ee'.repeat(32) }),
        get('empty', { pov: 'everyone' }),
      ],
    }],
  }, { dir });

  const a = S.answered(r);
  const b = ok(a, 'batch');
  assert(b.nodes.length === 6, `deduped length 6 preserving first order; got ${show(b.nodes)}`);
  const [n0, n1, n2, n3, n4, n5] = b.nodes;
  assert(n0.tapestryKey === roverKey && n0.exists === true && n0.name === 'Rover' && n0.kind === 'word', `word row: ${show(n0)}`);
  assert(n1.tapestryKey === personKey && n1.exists === true && n1.workedOutName === 'person abcd1234…' && n1.kind === 'person-node', `person row: ${show(n1)}`);
  assert(n2.tapestryKey === tagKey && n2.exists === true && n2.workedOutName === 'json tag node of Rover' && n2.kind === 'tag-node', `tag row: ${show(n2)}`);
  assert(n3.tapestryKey === outsideKey && n3.exists === true && n3.name === 'Outside Item' && n3.kind === 'outside', `outside row: ${show(n3)}`);
  assert(n4.tapestryKey === changeKey && n4.exists === false && n4.kind === null, `change entry excluded -> exists false: ${show(n4)}`);
  assert(n5.tapestryKey === missingKey && n5.exists === false && n5.kind === null, `missing key -> exists false: ${show(n5)}`);

  refused(a, 'bad-key', 400, 'invalid-input', 'nodes');
  refused(a, 'bad-pov', 400, 'unknown-pov', 'pov');
  refused(a, 'empty', 400, 'missing-input', 'nodes');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
