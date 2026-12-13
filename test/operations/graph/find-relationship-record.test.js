'use strict';
/**
 * graph find-relationship-record: find the word recording a Neo4j relationship by matching (type, from, to) across
 * record tags (`nodeFrom`, `nodeTo`, `relationshipType`) or `relationship` JSON documents (D44).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0003-a-relationships-page.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.test-plan.md (FR1-FR8)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher'.
 *
 * EXPECTED NOW (pre-implementation): FR1 to FR8 FAIL because src/operations/catalog/graph/find-relationship-record.js
 * does not exist yet (and FR8 finds it absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const P = require('../../helpers/propertyGraph');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph find-relationship-record');

const NAME = 'find-relationship-record';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-connections/0003';

const UUID_PREFIX = '00000000-0000-4000-8000-';
const uk = (n) => `${UUID_PREFIX}${String(n).padStart(12, '0')}`;

function needDecl() {
  if (!fs.existsSync(DECL)) {
    throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
  }
}

const get = (id, params = {}, caller = 'owner') => {
  const qs = new URLSearchParams(params).toString();
  return { id, method: 'GET', url: qs ? `${ROUTE}?${qs}` : ROUTE, caller };
};

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && typeof d.type === 'string' && d.pov && ('record' in d),
    `${id} answers { type, from, to, pov, record }; got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code,
    `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: refusal names ${input}; got ${show(x.body.input)}`);
  return x.body;
}

function seedGraph(dir) {
  const s = emptyState();
  let seq = 1;
  const k = new Map();
  const add = (id, labels, props = {}) => {
    const key = uk(seq++);
    const n = { eid: s.nextEid++, labels, props: { tapestryKey: key, pubkey: TA, ...props } };
    s.nodes.push(n);
    if (id) k.set(id, key);
    return n;
  };
  const tag = (node, type, value) => {
    const t = add(null, ['NostrEventTag', 'TapestryNode'], { type, value });
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: node.eid, to: t.eid, props: {} });
  };
  const link = (from, type, to) => s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} });

  // Firmware relationship concept
  const relH = add('rel-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:relationship`, name: 'relationship', created_at: 1730000000,
  });
  const relSup = add('rel-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:relationship-sup`, name: 'superset for the concept of relationships', created_at: 1730000000,
  });
  link(relH, 'IS_THE_CONCEPT_FOR', relSup);

  const dogH = add('dog-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:dog`, name: 'dog', created_at: 1730000000,
  });
  const dogSup = add('dog-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:dog-sup`, name: 'superset for dogs', created_at: 1730000000,
  });
  const subSet = add('sub-set', ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
    uuid: `39999:${TA}:puppies`, name: 'puppies', created_at: 1730000000,
  });
  const rover = add('rover', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    uuid: `39999:${OWNER}:rover`, name: 'Rover', pubkey: OWNER, created_at: 1730000000,
  });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogSup);
  link(dogSup, 'IS_A_SUPERSET_OF', subSet);
  link(dogSup, 'HAS_ELEMENT', rover);

  // 1. Tag-only record matching by uuid + firmware slug CLASS_THREAD_PROPAGATION for IS_A_SUPERSET_OF (zero JSON document)
  const tagRec = add('tag-rec', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    uuid: `39999:${TA}:rel-tag-rec`, name: 'superset for dogs IS_A_SUPERSET_OF puppies', created_at: 1730000000,
  });
  link(relSup, 'HAS_ELEMENT', tagRec);
  tag(tagRec, 'z', `39998:${TA}:relationship`);
  tag(tagRec, 'nodeFrom', dogSup.props.uuid);
  tag(tagRec, 'nodeTo', subSet.props.uuid);
  tag(tagRec, 'relationshipType', 'CLASS_THREAD_PROPAGATION');

  // 2. Non-word node with matching tags (must be ignored!)
  const outsideTagRec = add('outside-rec', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    uuid: `39999:${TA}:outside-rec`, name: 'not a word record',
  });
  tag(outsideTagRec, 'nodeFrom', dogSup.props.tapestryKey);
  tag(outsideTagRec, 'nodeTo', rover.props.tapestryKey);
  tag(outsideTagRec, 'relationshipType', 'HAS_ELEMENT');

  // 3. Two records matching a custom CITES edge to test deterministic nameOrder
  const citesB = add('cites-b', ['NostrEvent', 'ListItem', 'TapestryNode'], { name: 'Beta CITES record', created_at: 1730000000 });
  const citesA = add('cites-a', ['NostrEvent', 'ListItem', 'TapestryNode'], { name: 'alpha CITES record', created_at: 1730000000 });
  for (const r of [citesB, citesA]) {
    link(relSup, 'HAS_ELEMENT', r);
    tag(r, 'nodeFrom', rover.props.tapestryKey);
    tag(r, 'nodeTo', subSet.props.tapestryKey);
    tag(r, 'relationshipType', 'CITES');
  }

  // 4. JSON-based record in LMDB (no nodeFrom/nodeTo/relationshipType tags)
  const jsonRec = add('json-rec', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    uuid: `39999:${TA}:json-rec`, name: 'JSON recorded edge', created_at: 1730000000,
  });
  link(relSup, 'HAS_ELEMENT', jsonRec);
  P.storeEntries(dir, [[jsonRec.props.tapestryKey, {
    relationship: { nodeFrom: dogH.props.uuid, nodeTo: dogSup.props.uuid, relationshipType: 'IS_THE_CONCEPT_FOR' },
  }]]);

  // 5. Json-tag fallback record (no LMDB, no nodeFrom tags)
  const jtagRec = add('jtag-rec', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    uuid: `39999:${TA}:jtag-rec`, name: 'JsonTag recorded edge', created_at: 1730000000,
  });
  link(relSup, 'HAS_ELEMENT', jtagRec);
  tag(jtagRec, 'json', JSON.stringify({
    relationship: { nodeFrom: subSet.props.tapestryKey, nodeTo: rover.props.tapestryKey, relationshipType: 'LINKS_TO' },
  }));

  add('change', ['GraphChange', 'TapestryNode'], { operation: 'test' });
  return { state: s, k };
}

let CACHED = null;
function main() {
  if (CACHED) return CACHED;
  const dir = tmp('find-relationship-record-');
  const file = path.join(dir, 'graph.json');
  const { state, k } = seedGraph(dir);
  writeState(file, state);
  const before = S.readState(file);
  const unknown = uk(9999);

  const reqs = [
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    get('tag-rec', { type: 'IS_A_SUPERSET_OF', from: k.get('dog-sup'), to: k.get('sub-set'), pov: 'everyone' }),
    get('tag-rec-admin', { type: 'IS_A_SUPERSET_OF', from: k.get('dog-sup'), to: k.get('sub-set'), pov: 'everyone' }, 'admin'),
    get('ignore-outside', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: 'everyone' }),
    get('ties', { type: 'CITES', from: k.get('rover'), to: k.get('sub-set'), pov: 'everyone' }),
    get('json-rec', { type: 'IS_THE_CONCEPT_FOR', from: k.get('dog-header'), to: k.get('dog-sup'), pov: 'everyone' }),
    get('jtag-rec', { type: 'LINKS_TO', from: k.get('sub-set'), to: k.get('rover'), pov: 'everyone' }),
    get('none', { type: 'FOLLOWS', from: k.get('dog-header'), to: k.get('rover'), pov: 'everyone' }),
    get('miss-type', { from: k.get('dog-sup'), to: k.get('sub-set') }),
    get('bad-from', { type: 'HAS_ELEMENT', from: 'bad', to: k.get('rover') }),
    get('unknown-from', { type: 'HAS_ELEMENT', from: unknown, to: k.get('rover') }),
    get('unknown-to', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: unknown }),
    get('change-node', { type: 'HAS_ELEMENT', from: k.get('change'), to: k.get('rover') }),
    get('unknown-pov', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: '88'.repeat(32) }),
    get('visitor', { type: 'IS_A_SUPERSET_OF', from: k.get('dog-sup'), to: k.get('sub-set'), pov: 'everyone' }, 'visitor'),
    get('stranger', { type: 'IS_A_SUPERSET_OF', from: k.get('dog-sup'), to: k.get('sub-set'), pov: 'everyone' }, 'stranger'),
  ];
  const cli = [
    { id: 'cli-ok', argv: ['graph', NAME, '--type', 'IS_A_SUPERSET_OF', '--from', k.get('dog-sup'), '--to', k.get('sub-set'), '--pov', 'everyone'] },
  ];
  const r = S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: reqs, cli }] }, { dir });
  const a = S.answered(r);
  const after = S.readState(file);
  CACHED = { a, before, after, k, dir };
  return CACHED;
}

test('FR1: listed for owner & admins as GET /api/tapestry/graph/find-relationship-record, auth 401/403, CLI parity', () => {
  const { a } = main();
  needDecl();
  const list = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(list && list.kind === 'read' && list.method === 'GET' && list.access === 'owner-and-admins' && list.route === ROUTE,
    `FR1: listed as GET read; got ${show(list)}`);
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, 'FR1: 401 visitor, 403 stranger');
  assert(show(ok(a, 'tag-rec-admin')) === show(ok(a, 'tag-rec')), 'FR1: admin matches owner');
  const cmd = a.cmd('cli-ok');
  assert(cmd.code === 0 && show(JSON.parse(cmd.stdout)) === show(a.req('tag-rec').body), 'FR1: CLI matches HTTP');
});

test('FR2: refusals for missing/invalid inputs, unknown/GraphChange nodes, unknown-pov', () => {
  const { a } = main();
  refused(a, 'miss-type', 400, 'missing-input', 'type');
  refused(a, 'bad-from', 400, 'invalid-input', 'from');
  refused(a, 'unknown-from', 404, 'unknown-node', 'from');
  refused(a, 'unknown-to', 404, 'unknown-node', 'to');
  refused(a, 'change-node', 404, 'unknown-node', 'from');
  refused(a, 'unknown-pov', 400, 'unknown-pov', 'pov');
});

test('FR3: finds tag-only record matching uuid + firmware slug CLASS_THREAD_PROPAGATION with zero JSON', () => {
  const { a, k } = main();
  const d = ok(a, 'tag-rec');
  assert(d.record && d.record.tapestryKey === k.get('tag-rec') && d.record.name === 'superset for dogs IS_A_SUPERSET_OF puppies',
    `FR3: expected tag-rec; got ${show(d.record)}`);
});

test('FR4: finds JSON-based records via Tapestry JSON or json tag fallback when tags are absent', () => {
  const { a, k } = main();
  assert(ok(a, 'json-rec').record && ok(a, 'json-rec').record.tapestryKey === k.get('json-rec'), 'FR4: LMDB JSON record');
  assert(ok(a, 'jtag-rec').record && ok(a, 'jtag-rec').record.tapestryKey === k.get('jtag-rec'), 'FR4: json tag record');
});

test('FR5: ignores non-word nodes with matching tags and returns record: null when absent', () => {
  const { a } = main();
  assert(ok(a, 'ignore-outside').record === null, 'FR5: outside node with tags is ignored');
  assert(ok(a, 'none').record === null, 'FR5: absent relationship returns null');
});

test('FR6: multiple matching records pick deterministically by nameOrder', () => {
  const { a, k } = main();
  assert(ok(a, 'ties').record && ok(a, 'ties').record.tapestryKey === k.get('cites-a'), 'FR6: alpha precedes Beta');
});

test('FR7: read-only, validates against declared schema, no 64-char hex', () => {
  const { a, before, after } = main();
  const { spawnSync } = require('child_process');
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-res-`)) });
  const schema = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null').schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ['tag-rec', 'json-rec', 'jtag-rec', 'none']) {
    assert(valid(ok(a, id)), `FR7 (${id}): validates: ${show(valid.errors)}`);
  }
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), 'FR7: read-only');
  assert(Array.isArray(a.spy) && a.spy.length === 0, 'FR7: nothing signed');
  assert(!/[0-9a-f]{64}/i.test(S.stripComments(fs.readFileSync(DECL, 'utf8'))), 'FR7: no 64-char hex');
});

test('FR8: GRAPH_OPERATIONS_CATALOG.md and SKILL.md list find-relationship-record', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  assert(OC.countedProblems(catalog, 'Graph reads', [NAME]).length === 0, 'FR8: catalog §1 & At a glance include find-relationship-record');
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes(`\`graph ${NAME}\``), 'FR8: SKILL.md lists graph find-relationship-record');
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
