'use strict';
/**
 * graph describe-relationship: one Neo4j relationship by (type, from, to) with its own properties, worked-out end
 * names, endpoint concept roles (for RT1/RT2), and `from.place` for the trail's rule (f).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0003-a-relationships-page.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.test-plan.md (DR1-DR8)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher' over hand-seeded fixture graphs.
 *
 * EXPECTED NOW (pre-implementation): DR1 to DR8 FAIL because src/operations/catalog/graph/describe-relationship.js
 * does not exist yet (and DR8 finds it absent from GRAPH_OPERATIONS_CATALOG.md and SKILL.md).
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-relationship');

const NAME = 'describe-relationship';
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
  assert(
    d && typeof d.type === 'string' && d.pov && d.from && d.to && d.properties && typeof d.properties === 'object',
    `${id} answers { type, pov, from, to, properties }; got ${show(d).slice(0, 600)}`,
  );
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

function seedGraph() {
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
  const link = (from, type, to, props = {}) => {
    s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props });
  };

  const user = add('user', ['NostrUser', 'TapestryNode'], { name: 'StoredUserName', pubkey: '77'.repeat(32) });

  const dogH = add('dog-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:dog`, name: 'dog', pubkey: OWNER, created_at: 1730000000,
  });
  const dogSup = add('dog-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:dog-sup`, name: 'superset for the concept of dogs', pubkey: OWNER, created_at: 1730000000,
  });
  const dogSet = add('dog-set', ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
    uuid: `39999:${TA}:puppies`, name: 'puppies', pubkey: OWNER, created_at: 1730000000,
  });
  const dogSchema = add('dog-schema', ['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
    uuid: `39999:${TA}:dog-schema`, name: 'JSON Schema for the concept of dogs', created_at: 1730000000,
  });
  const dogPP = add('dog-pp', ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
    uuid: `39999:${TA}:dog-pp`, name: 'primary property for the concept of dogs', created_at: 1730000000,
  });
  const breedProp = add('breed-prop', ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
    uuid: `39999:${TA}:breed`, name: 'breed', created_at: 1730000000,
  });
  const breedSup = add('breed-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:breed-sup`, name: 'superset for the concept of dog breeds', created_at: 1730000000,
  });
  const breedH = add('breed-header', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:dog-breed`, name: 'dog breed', created_at: 1730000000,
  });

  link(dogH, 'IS_THE_CONCEPT_FOR', dogSup);
  link(dogSchema, 'IS_THE_JSON_SCHEMA_FOR', dogH);
  link(dogPP, 'IS_THE_PRIMARY_PROPERTY_FOR', dogH);
  link(dogPP, 'IS_A_PROPERTY_OF', dogSchema);
  link(breedProp, 'IS_A_PROPERTY_OF', dogPP);
  link(breedH, 'IS_THE_CONCEPT_FOR', breedSup);
  link(dogSup, 'IS_A_SUPERSET_OF', dogSet);

  // ENUMERATES: superset -> property, superset -> JSON Schema, and ordinary set -> property
  link(breedSup, 'ENUMERATES', breedProp, { weight: 2, active: true, tags: ['primary', 'breed'] });
  link(breedSup, 'ENUMERATES', dogSchema, { weight: 1 });
  link(dogSet, 'ENUMERATES', breedProp);

  const rover = add('rover', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Rover', pubkey: OWNER, created_at: 1730000000,
  });
  link(dogSup, 'HAS_ELEMENT', rover);

  // Non-word endpoints for W7 worked-out names & outside node (place: null)
  const tag = add('rover-tag', ['NostrEventTag', 'TapestryNode'], { type: 't', value: 'goodboy' });
  link(rover, 'HAS_TAG', tag);
  const ph = add('ph', ['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${OWNER}:missing-hdr`, kind: 39999, pubkey: OWNER });
  link(dogH, 'REFERENCES', ph);
  const outside = add('outside', ['TapestryNode'], { uuid: `39999:${TA}:outside`, name: 'stray' });
  link(outside, 'CITES', rover, { note: 'edge note', count: 3 });
  link(rover, 'FOLLOWS', user);

  // Parallel CITES edges (should pick lowest elementId deterministically)
  link(rover, 'CUSTOM_LINK', outside, { first: 'one' });
  link(rover, 'CUSTOM_LINK', outside, { first: 'two' });

  add('change', ['GraphChange', 'TapestryNode'], { operation: 'test' });
  return { state: s, k };
}

let CACHED = null;
function main() {
  if (CACHED) return CACHED;
  const dir = tmp('describe-relationship-');
  const file = path.join(dir, 'graph.json');
  const { state, k } = seedGraph();
  writeState(file, state);
  const before = S.readState(file);
  const unknown = uk(9999);

  const reqs = [
    get('list', {}, 'admin').url ? { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' } : null,
    get('has-el', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: 'everyone' }),
    get('has-el-owner', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover') }),
    get('admin-call', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: 'everyone' }, 'admin'),
    get('superset-rel', { type: 'IS_A_SUPERSET_OF', from: k.get('dog-sup'), to: k.get('dog-set'), pov: 'everyone' }),
    get('enum-prop', { type: 'ENUMERATES', from: k.get('breed-sup'), to: k.get('breed-prop'), pov: 'everyone' }),
    get('enum-schema', { type: 'ENUMERATES', from: k.get('breed-sup'), to: k.get('dog-schema'), pov: 'everyone' }),
    get('enum-set', { type: 'ENUMERATES', from: k.get('dog-set'), to: k.get('breed-prop'), pov: 'everyone' }),
    get('has-tag', { type: 'HAS_TAG', from: k.get('rover'), to: k.get('rover-tag'), pov: 'everyone' }),
    get('refs', { type: 'REFERENCES', from: k.get('dog-header'), to: k.get('ph'), pov: 'everyone' }),
    get('outside-cites', { type: 'CITES', from: k.get('outside'), to: k.get('rover'), pov: 'everyone' }),
    get('follow-user', { type: 'FOLLOWS', from: k.get('rover'), to: k.get('user'), pov: 'everyone' }),
    get('custom-parallel', { type: 'CUSTOM_LINK', from: k.get('rover'), to: k.get('outside'), pov: 'everyone' }),
    get('follows-none', { type: 'FOLLOWS', from: k.get('rover'), to: k.get('rover'), pov: 'everyone' }),
    get('miss-type', { from: k.get('dog-sup'), to: k.get('rover') }),
    get('miss-from', { type: 'HAS_ELEMENT', to: k.get('rover') }),
    get('miss-to', { type: 'HAS_ELEMENT', from: k.get('dog-sup') }),
    get('bad-type', { type: 'NOT VALID', from: k.get('dog-sup'), to: k.get('rover') }),
    get('bad-from', { type: 'HAS_ELEMENT', from: 'nope', to: k.get('rover') }),
    get('unknown-from', { type: 'HAS_ELEMENT', from: unknown, to: k.get('rover') }),
    get('unknown-to', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: unknown }),
    get('change-from', { type: 'HAS_ELEMENT', from: k.get('change'), to: k.get('rover') }),
    get('unknown-rel', { type: 'AUTHORS', from: k.get('dog-sup'), to: k.get('rover') }),
    get('bad-pov', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: 'nope' }),
    get('unknown-pov', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: '88'.repeat(32) }),
    get('unknown-input', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), extra: '1' }),
    get('visitor', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: 'everyone' }, 'visitor'),
    get('stranger', { type: 'HAS_ELEMENT', from: k.get('dog-sup'), to: k.get('rover'), pov: 'everyone' }, 'stranger'),
  ].filter(Boolean);

  const cli = [
    { id: 'cli-ok', argv: ['graph', NAME, '--type', 'HAS_ELEMENT', '--from', k.get('dog-sup'), '--to', k.get('rover'), '--pov', 'everyone'] },
    { id: 'cli-refuse', argv: ['graph', NAME, '--type', 'AUTHORS', '--from', k.get('dog-sup'), '--to', k.get('rover'), '--pov', 'everyone'] },
  ];

  const r = S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: reqs, cli }] }, { dir });
  const a = S.answered(r);
  const after = S.readState(file);
  CACHED = { a, before, after, k, dir };
  return CACHED;
}

test('DR1: listed for owner & admins as GET /api/tapestry/graph/describe-relationship, auth 401/403, CLI parity', () => {
  const { a } = main();
  needDecl();
  const list = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(list && list.kind === 'read' && list.method === 'GET' && list.access === 'owner-and-admins' && list.route === ROUTE,
    `DR1: listed as GET read for owner-and-admins; got ${show(list)}`);
  assert(sameKeys(Object.keys(list.inputs), ['from', 'pov', 'to', 'type']), `DR1: inputs; got ${show(Object.keys(list.inputs))}`);
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, 'DR1: 401 visitor, 403 stranger');
  assert(show(ok(a, 'admin-call')) === show(ok(a, 'has-el')), 'DR1: admin reads what owner reads');
  const cmd = a.cmd('cli-ok');
  assert(cmd.code === 0 && show(JSON.parse(cmd.stdout)) === show(a.req('has-el').body), 'DR1: CLI matches HTTP');
  const cmdR = a.cmd('cli-refuse');
  assert(cmdR.code === 1 && a.req('unknown-rel').status === 404, 'DR1: CLI refusal exits 1');
});

function sameKeys(got, want) {
  return show([...got].sort()) === show([...want].sort());
}

test('DR2: refusals for missing/invalid inputs, unknown nodes, GraphChange, unknown-relationship 404, pov and unknown-input', () => {
  const { a } = main();
  refused(a, 'miss-type', 400, 'missing-input', 'type');
  refused(a, 'miss-from', 400, 'missing-input', 'from');
  refused(a, 'miss-to', 400, 'missing-input', 'to');
  refused(a, 'bad-type', 400, 'invalid-input', 'type');
  refused(a, 'bad-from', 400, 'invalid-input', 'from');
  refused(a, 'unknown-from', 404, 'unknown-node', 'from');
  refused(a, 'unknown-to', 404, 'unknown-node', 'to');
  refused(a, 'change-from', 404, 'unknown-node', 'from');
  refused(a, 'unknown-rel', 404, 'unknown-relationship');
  refused(a, 'bad-pov', 400, 'invalid-input', 'pov');
  refused(a, 'unknown-pov', 400, 'unknown-pov', 'pov');
  refused(a, 'unknown-input', 400, 'unknown-input', 'extra');
});

test('DR3: HAS_ELEMENT, IS_A_SUPERSET_OF, and ENUMERATES endpoint concepts (superset -> property vs schema vs set -> property)', () => {
  const { a, k } = main();
  const he = ok(a, 'has-el');
  assert(he.type === 'HAS_ELEMENT' && he.from.tapestryKey === k.get('dog-sup') && he.to.tapestryKey === k.get('rover'),
    `DR3: HAS_ELEMENT ends match`);
  assert(he.from.concept && he.from.concept.name === 'dog' && he.to.concept === null,
    `DR3: HAS_ELEMENT from.concept is dog; got ${show([he.from.concept, he.to.concept])}`);

  const ep = ok(a, 'enum-prop');
  assert(ep.from.concept && ep.from.concept.name === 'dog breed' && ep.to.labels.includes('Property') && ep.to.concept === null,
    `DR3: ENUMERATES superset -> property; got ${show([ep.from.concept, ep.to.concept])}`);

  const es = ok(a, 'enum-schema');
  assert(es.from.concept && es.from.concept.name === 'dog breed' && es.to.concept && es.to.concept.name === 'dog',
    `DR3: ENUMERATES superset -> schema gives both concepts; got ${show([es.from.concept, es.to.concept])}`);

  const eset = ok(a, 'enum-set');
  assert(eset.from.concept === null && eset.to.labels.includes('Property'),
    `DR3: ENUMERATES ordinary set has from.concept null; got ${show(eset.from.concept)}`);
});

test('DR4: W7 worked-out names appear on non-word ends (tag node and placeholder)', () => {
  const { a } = main();
  const ht = ok(a, 'has-tag');
  assert(ht.to.workedOutName === 't tag node of Rover' && ht.to.name === null, `DR4: tag workedOutName; got ${show(ht.to)}`);
  const refs = ok(a, 'refs');
  assert(refs.to.workedOutName && refs.to.workedOutName.includes('dog'), `DR4: placeholder workedOutName; got ${show(refs.to)}`);
});

test('DR5: own relationship properties normalized (integers, booleans, arrays, strings, {}), first edge on parallel links', () => {
  const { a } = main();
  assert(show(ok(a, 'has-el').properties) === '{}', 'DR5: HAS_ELEMENT has no properties');
  const ep = ok(a, 'enum-prop');
  assert(ep.properties.weight === 2 && ep.properties.active === true && show(ep.properties.tags) === show(['primary', 'breed']),
    `DR5: normalized own properties; got ${show(ep.properties)}`);
  const oc = ok(a, 'outside-cites');
  assert(oc.properties.note === 'edge note' && oc.properties.count === 3, `DR5: CITES properties; got ${show(oc.properties)}`);
  const cp = ok(a, 'custom-parallel');
  assert(cp.properties.first === 'one', `DR5: deterministic parallel edge; got ${show(cp.properties)}`);
});

test('DR6: from.place computes placement for B13 rule (f) (superset, element, conceptHeader, outside)', () => {
  const { a, k } = main();
  assert(ok(a, 'has-el').from.place && ok(a, 'has-el').from.place.as === 'superset' && ok(a, 'has-el').from.place.concept.tapestryKey === k.get('dog-header'),
    `DR6: superset place`);
  assert(ok(a, 'has-tag').from.place && ok(a, 'has-tag').from.place.as === 'element' && ok(a, 'has-tag').from.place.concept.tapestryKey === k.get('dog-header'),
    `DR6: element place`);
  assert(ok(a, 'refs').from.place && ok(a, 'refs').from.place.as === 'conceptHeader', 'DR6: conceptHeader place');
  assert(ok(a, 'outside-cites').from.place === null, 'DR6: outside node has place null');
});

test('DR7: read-only, validates against declared schema, and holds no 64-char hex', () => {
  const { a, before, after } = main();
  const { spawnSync } = require('child_process');
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-res-`)) });
  const schema = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null').schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ['has-el', 'enum-prop', 'enum-schema', 'has-tag', 'refs', 'outside-cites']) {
    const d = ok(a, id);
    assert(valid(d), `DR7 (${id}): validates against schema: ${show(valid.errors)}`);
  }
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), 'DR7: read-only');
  assert(show({ n: after.nodes, r: after.rels }) === show({ n: before.nodes, r: before.rels }), 'DR7: graph untouched');
  assert(Array.isArray(a.spy) && a.spy.length === 0, 'DR7: nothing signed');
  assert(!/[0-9a-f]{64}/i.test(S.stripComments(fs.readFileSync(DECL, 'utf8'))), 'DR7: no 64-char hex');
});

test('DR8: GRAPH_OPERATIONS_CATALOG.md and SKILL.md list describe-relationship', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  assert(OC.countedProblems(catalog, 'Graph reads', [NAME]).length === 0, 'DR8: catalog §1 & At a glance include describe-relationship');
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes(`\`graph ${NAME}\``), 'DR8: SKILL.md lists graph describe-relationship');
});

test('DR9: every Cypher RETURN clause has unique column aliases and NostrUser ends keep name: null', () => {
  const { a } = main();
  const fu = ok(a, 'follow-user');
  assert(fu.to.name === null && typeof fu.to.workedOutName === 'string' && fu.to.workedOutName.includes('77777777'),
    `DR9: NostrUser keeps name: null and workedOutName; got ${show(fu.to)}`);

  const { spawnSync } = require('child_process');
  const probe = `
    const fw = require('./src/lib/installedFirmware');
    fw.rel = () => ({
      INIT: 'IS_THE_CONCEPT_FOR', PROP: 'IS_A_SUPERSET_OF', TERM: 'HAS_ELEMENT',
      SCHEMA: 'IS_THE_JSON_SCHEMA_FOR', PRIMARY: 'IS_THE_PRIMARY_PROPERTY_FOR',
      PROPERTIES: 'IS_THE_PROPERTIES_SET_FOR', TREE: 'IS_THE_PROPERTY_TREE_GRAPH_FOR',
      CORE: 'IS_THE_CORE_GRAPH_FOR', GRAPH: 'IS_THE_CONCEPT_GRAPH_FOR',
      MEMBER: 'IS_A_PROPERTY_OF', ENUM: 'ENUMERATES',
    });
    const graph = require('./src/operations/graph');
    const seen = [];
    graph.read = async (cypher) => {
      seen.push(cypher);
      if (cypher.includes('elementId(r)')) return [{ rid: 1, props: [] }];
      if (cypher.includes('workedOutName')) {
        return [{ tapestryKey: 'k', name: 'x', cleanName: 'x', address: null, author: null, workedOutName: null, labels: ['TapestryNode'] }];
      }
      if (cypher.includes('builtAt')) {
        return [{ tapestryKey: 'k', name: 'x', address: null, author: null, builtAt: null, header: false, labels: ['TapestryNode'] }];
      }
      return [];
    };
    require(${JSON.stringify(DECL)}).run({ type: 'HAS_ELEMENT', from: 'k1', to: 'k2', pov: 'everyone' })
      .then(() => process.stdout.write('CYPHER:' + JSON.stringify(seen)))
      .catch((err) => { console.error(err); process.exit(1); });
  `;
  const child = spawnSync(process.execPath, ['-e', probe], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-cypher-`)) });
  assert(child.status === 0, `DR9 probe failed: ${child.stderr}`);
  const stmts = JSON.parse((child.stdout || '').split('CYPHER:')[1] || '[]');
  assert(stmts.length >= 5, `DR9: expected full Cypher statements captured; got ${stmts.length}`);

  const returnCols = (cypher) => {
    const idx = cypher.search(/\bRETURN\b/i);
    assert(idx !== -1, `DR9: missing RETURN in ${cypher}`);
    const tail = cypher.slice(idx + 6).replace(/\bORDER\s+BY\b[\s\S]*$/i, '').replace(/\bLIMIT\b[\s\S]*$/i, '');
    const items = [];
    let depth = 0;
    let cur = '';
    for (const ch of tail) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) { items.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    if (cur.trim()) items.push(cur.trim());
    return items.map((item) => {
      const as = item.match(/\bAS\s+([A-Za-z_][A-Za-z0-9_]*)\s*$/i);
      if (as) return as[1];
      const dot = item.match(/([A-Za-z_][A-Za-z0-9_]*)\s*$/);
      return dot ? dot[1] : item;
    });
  };

  for (const stmt of stmts) {
    const cols = returnCols(stmt);
    const dupes = cols.filter((c, i) => cols.indexOf(c) !== i);
    assert(dupes.length === 0, `DR9: duplicate RETURN column(s) ${show(dupes)} in ${show(cols)} for: ${stmt}`);
  }
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
