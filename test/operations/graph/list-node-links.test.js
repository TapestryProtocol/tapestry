'use strict';
/**
 * graph list-node-links: resolve tapestry:<key> link targets referenced inside a word's JSON sections (existence, name,
 * W7 workedOutName fallback for non-words, and target concept memberships under pov).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0004-links-by-key-in-a-word.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.test-plan.md (LL1-LL8)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher' and local LMDB store.
 *
 * EXPECTED NOW (pre-implementation): LL1 to LL8 FAIL because src/operations/catalog/graph/list-node-links.js does not
 * exist yet.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');
const P = require('../../helpers/propertyGraph');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-node-links');

const NAME = 'list-node-links';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-connections/0004';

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
  assert(d && typeof d.node === 'string' && d.pov && Array.isArray(d.targets),
    `${id} answers { node, pov, targets }; got ${show(d).slice(0, 600)}`);
  return d;
}

function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code,
    `${id} refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: input=${input}; got ${show(x.body.input)}`);
  return x.body;
}

function seedGraph(dir) {
  const s = emptyState();
  const k = new Map();
  let nextN = 100;
  const add = (id, labels, props = {}) => {
    const key = uk(nextN++);
    k.set(id, key);
    const node = { eid: s.nextEid++, labels, props: { tapestryKey: key, ...props } };
    s.nodes.push(node);
    return node;
  };
  const link = (a, type, b, props = {}) => {
    s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props });
  };
  const tag = (n, type, value) => {
    const tn = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { type, value, tapestryKey: uk(nextN++) } };
    s.nodes.push(tn);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: n.eid, to: tn.eid, props: {} });
    return tn;
  };

  // Concept A: dog (word elements Rover + otherAuthorDoc); Concept B: glossary
  const dogH = add('dog-h', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:dog`, name: 'dog', created_at: 1730000000,
  });
  tag(dogH, 'oKeys', JSON.stringify({ singular: 'dog', plural: 'dogs' }));
  const dogSup = add('dog-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:dog-sup`, name: 'superset for dogs', created_at: 1730000000,
  });
  const loopSet = add('loop-set', ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
    uuid: `39999:${TA}:loop-set`, name: 'loop set', created_at: 1730000000,
  });
  link(dogH, 'IS_THE_CONCEPT_FOR', dogSup);
  link(dogSup, 'IS_A_SUPERSET_OF', loopSet);
  link(loopSet, 'IS_A_SUPERSET_OF', loopSet); // self-loop to verify loop-pruned concept membership

  const glosH = add('glos-h', ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${TA}:glossary`, name: 'glossary', created_at: 1730000000,
  });
  tag(glosH, 'oKeys', JSON.stringify({ singular: 'glossary', plural: 'glossaries' }));
  const glosSup = add('glos-sup', ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: `39999:${TA}:glos-sup`, name: 'superset for glossaries', created_at: 1730000000,
  });
  link(glosH, 'IS_THE_CONCEPT_FOR', glosSup);

  const observer = add('observer', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Observer', pubkey: OWNER, created_at: 1730000000,
  });
  link(glosSup, 'HAS_ELEMENT', observer);

  const lowTrustAuthor = '99'.repeat(32);
  add('low-user', ['NostrUser', 'TapestryNode'], { pubkey: lowTrustAuthor, influence: 0.0 });
  const strayWord = add('stray-word', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Visitor Entry', pubkey: lowTrustAuthor, created_at: 1730000000,
  });
  link(loopSet, 'HAS_ELEMENT', strayWord);

  const tagTarget = tag(observer, 't', 'topic');
  k.set('tag-target', tagTarget.props.tapestryKey);

  // Word holding links in sections: value link, list link, inline link, reference link, autolink, code span/fence (ignored!), and missing key
  const missingKey = uk(9999);
  k.set('missing-target', missingKey);
  const codeOnlyKey = uk(8888);
  k.set('code-only', codeOnlyKey);

  const hub = add('hub', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Hub Word', pubkey: OWNER, created_at: 1730000000,
  });
  link(dogSup, 'HAS_ELEMENT', hub);

  const plainWord = add('plain', ['NostrEvent', 'ListItem', 'TapestryNode'], {
    name: 'Plain Word', pubkey: OWNER, created_at: 1730000000,
  });
  link(dogSup, 'HAS_ELEMENT', plainWord);

  const textBody = [
    `See [Observer term](tapestry:${k.get('observer')}),`,
    `also [tag node][tref] and <tapestry:${k.get('stray-word')}>.`,
    `Ignored code span \`[nope](tapestry:${codeOnlyKey})\` and plain text \`tapestry:${codeOnlyKey}\`.`,
    '```markdown',
    `[inside fence](tapestry:${codeOnlyKey})`,
    '```',
    '',
    `[tref]: tapestry:${k.get('tag-target')}`,
  ].join('\n');

  P.storeEntries(dir, [
    [hub.props.tapestryKey, {
      word: { name: 'Hub Word', description: textBody },
      dog: {
        singleRef: `tapestry:${k.get('observer')}`,
        listRefs: [`tapestry:${missingKey}`, 'plain text item', `tapestry:${k.get('stray-word').toUpperCase()}`],
      },
      unrelatedSection: { ignoredRef: `tapestry:${codeOnlyKey}` },
    }],
    [plainWord.props.tapestryKey, {
      word: { name: 'Plain Word', description: 'No links anywhere.' },
    }],
  ]);

  add('change', ['GraphChange', 'TapestryNode'], { operation: 'test' });
  return { state: s, k };
}

let CACHED = null;
function main() {
  if (CACHED) return CACHED;
  const dir = tmp('list-node-links-');
  const file = path.join(dir, 'graph.json');
  const { state, k } = seedGraph(dir);
  writeState(file, state);
  const before = S.readState(file);
  const unknown = uk(7777);

  const reqs = [
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    get('hub-everyone', { node: k.get('hub'), pov: 'everyone' }),
    get('hub-owner', { node: k.get('hub') }),
    get('hub-admin', { node: k.get('hub'), pov: 'everyone' }, 'admin'),
    get('plain-word', { node: k.get('plain'), pov: 'everyone' }),
    get('miss-node', { pov: 'everyone' }),
    get('bad-node', { node: 'bad-uuid' }),
    get('unknown-node', { node: unknown }),
    get('change-node', { node: k.get('change') }),
    get('bad-pov', { node: k.get('hub'), pov: 'bad-pov' }),
    get('unknown-pov', { node: k.get('hub'), pov: '88'.repeat(32) }),
    get('unknown-input', { node: k.get('hub'), extra: '1' }),
    get('visitor', { node: k.get('hub'), pov: 'everyone' }, 'visitor'),
    get('stranger', { node: k.get('hub'), pov: 'everyone' }, 'stranger'),
  ];
  const cli = [
    { id: 'cli-ok', argv: ['graph', NAME, '--node', k.get('hub'), '--pov', 'everyone'] },
    { id: 'cli-refuse', argv: ['graph', NAME, '--node', unknown] },
  ];

  const r = S.runHarness({ spy: true, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests: reqs, cli }] }, { dir });
  const a = S.answered(r);
  const after = S.readState(file);
  CACHED = { a, before, after, k, dir };
  return CACHED;
}

const sameKeys = (got, want) => show([...got].sort()) === show([...want].sort());

test('LL1: listed for owner & admins as GET /api/tapestry/graph/list-node-links, auth 401/403, CLI parity', () => {
  const { a } = main();
  needDecl();
  const list = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(list && list.kind === 'read' && list.method === 'GET' && list.access === 'owner-and-admins' && list.route === ROUTE,
    `LL1: listed as GET read for owner-and-admins; got ${show(list)}`);
  assert(sameKeys(Object.keys(list.inputs), ['node', 'pov']), `LL1: inputs; got ${show(Object.keys(list.inputs))}`);
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, 'LL1: 401 visitor, 403 stranger');
  assert(show(ok(a, 'hub-admin')) === show(ok(a, 'hub-everyone')), 'LL1: admin matches owner');
  const cmd = a.cmd('cli-ok');
  assert(cmd.code === 0 && show(JSON.parse(cmd.stdout)) === show(a.req('hub-everyone').body), 'LL1: CLI matches HTTP');
  const cmdR = a.cmd('cli-refuse');
  assert(cmdR.code === 1 && a.req('unknown-node').status === 404, 'LL1: CLI refusal exits 1');
});

test('LL2: refusals for missing/invalid node, unknown/GraphChange node, pov, unknown-input', () => {
  const { a } = main();
  refused(a, 'miss-node', 400, 'missing-input', 'node');
  refused(a, 'bad-node', 400, 'invalid-input', 'node');
  refused(a, 'unknown-node', 404, 'unknown-node', 'node');
  refused(a, 'change-node', 404, 'unknown-node', 'node');
  refused(a, 'bad-pov', 400, 'invalid-input', 'pov');
  refused(a, 'unknown-pov', 400, 'unknown-pov', 'pov');
  refused(a, 'unknown-input', 400, 'unknown-input', 'extra');
});

test('LL3: extracts whole-value, list, inline, reference, and autolink targets from displayed sections; skips code spans/fences and unrelated sections', () => {
  const { a, k } = main();
  const d = ok(a, 'hub-everyone');
  const gotKeys = d.targets.map((t) => t.tapestryKey);
  const wantKeys = [k.get('observer'), k.get('stray-word'), k.get('tag-target'), k.get('missing-target')].sort();
  assert(show(gotKeys) === show(wantKeys), `LL3: resolved keys mismatch; got ${show(gotKeys)}, want ${show(wantKeys)}`);
  assert(!gotKeys.includes(k.get('code-only')), 'LL3: ignores links in code spans/fences and unrelated sections');
  const p = ok(a, 'plain-word');
  assert(p.targets.length === 0, 'LL3: unlinked word answers targets: []');
});

test('LL4: existing word returns name, unnamed tag returns workedOutName, missing node returns exists: false', () => {
  const { a, k } = main();
  const d = ok(a, 'hub-everyone');
  const byKey = new Map(d.targets.map((t) => [t.tapestryKey, t]));
  const obs = byKey.get(k.get('observer'));
  assert(obs && obs.exists === true && obs.name === 'Observer' && obs.workedOutName === null, `LL4: Observer; got ${show(obs)}`);
  const tag = byKey.get(k.get('tag-target'));
  assert(tag && tag.exists === true && tag.name === null && tag.workedOutName === 't tag node of Observer', `LL4: tag node W7; got ${show(tag)}`);
  const miss = byKey.get(k.get('missing-target'));
  assert(miss && miss.exists === false && miss.name === null && miss.workedOutName === null && miss.concepts.length === 0,
    `LL4: missing key; got ${show(miss)}`);
});

test('LL5: target concepts respect loop-pruned class thread and pov trust filtering', () => {
  const { a, k } = main();
  const ev = new Map(ok(a, 'hub-everyone').targets.map((t) => [t.tapestryKey, t]));
  const ow = new Map(ok(a, 'hub-owner').targets.map((t) => [t.tapestryKey, t]));
  assert(show(ev.get(k.get('observer')).concepts) === show([k.get('glos-h')]), 'LL5: Observer belongs to glossary');
  assert(show(ev.get(k.get('stray-word')).concepts) === show([k.get('dog-h')]),
    `LL5: under pov=everyone stray-word belongs to dog via loopSet; got ${show(ev.get(k.get('stray-word')).concepts)}`);
  assert(show(ow.get(k.get('stray-word')).concepts) === show([]),
    `LL5: under pov=owner low-trust stray-word yields []; got ${show(ow.get(k.get('stray-word')).concepts)}`);
});

test('LL6: targets ordered deterministically by tapestryKey', () => {
  const { a } = main();
  const keys = ok(a, 'hub-everyone').targets.map((t) => t.tapestryKey);
  const sorted = [...keys].sort();
  assert(show(keys) === show(sorted), 'LL6: targets sorted by tapestryKey');
});

test('LL7: read-only, validates against declared schema, no 64-char hex', () => {
  const { a, before, after } = main();
  needDecl();
  const { spawnSync } = require('child_process');
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-res-`)) });
  const schema = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null').schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ['hub-everyone', 'hub-owner', 'plain-word']) {
    const d = ok(a, id);
    assert(valid(d), `LL7 (${id}): validates against result schema: ${show(valid.errors)}`);
  }
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), 'LL7: read-only');
  assert(show({ n: after.nodes, r: after.rels }) === show({ n: before.nodes, r: before.rels }), 'LL7: graph unchanged');
  assert(Array.isArray(a.spy) && a.spy.length === 0, 'LL7: zero writes/signs');
  const src = S.stripComments(fs.readFileSync(DECL, 'utf8'));
  assert(!/[0-9a-f]{64}/i.test(src), 'LL7: zero 64-char hex literals');
});

test('LL8: GRAPH_OPERATIONS_CATALOG.md and SKILL.md list list-node-links', () => {
  needDecl();
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  assert(OC.countedProblems(catalog, 'Graph reads', [NAME]).length === 0, 'LL8: catalog §1 & At a glance include list-node-links');
  const skill = fs.readFileSync(SKILL, 'utf8');
  assert(skill.includes(`\`graph ${NAME}\``), 'LL8: SKILL.md lists graph list-node-links');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
