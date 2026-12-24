'use strict';
/**
 * graph list-relationship-types: the relationship types graph add-relationship and remove-relationship take, each with
 * the element of the relationship type concept that declares it, and the types the rule relationship-type-allowed
 * reserves — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/8-relationships.md (AC1's rows, AC2's type chooser)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0008-relationships.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/8-relationships.test-plan.md (LT1 to LT7)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js over test/helpers/graphFake.js, on
 * test/helpers/graphOpsSuite.js's seed (the relationship type concept with HAS_ELEMENT, REFERENCES and AUTHORS, which
 * firmware declares; CITES and DEPENDS_ON, which an admin declared; BROKEN, whose json does not parse; NO_ALIAS, whose
 * json names no alias), with these elements added:
 *   CITES_TOO   'also cites', alias CITES: a second element that declares one type
 *   FOLLOWS_D   'follows', alias FOLLOWS: a type the instance's own code makes, declared all the same
 *   LIVES_ON    'Lives on', alias LIVES_ON: a capital, so the order is by name without case
 *   HAS_BREED_SP 'has breed', alias "has breed", and DASHED 'part of', alias "PART-OF": aliases the two operations'
 *               `type` input refuses (its pattern, TYPE_PATTERN), added at review 1 (Blocking 1)
 * and a second seed with no relationship type concept at all.
 *
 *   LT1  the declaration: graph list-relationship-types, a read for the owner and admins with no inputs; the catalog's
 *        row and "At a glance"; the skill names it; the rule module exports reservedTypes, declarations and
 *        conceptHandle beside its rule's keys
 *   LT2  types: one entry for each element that declares a type that is not reserved, by the element's name without
 *        case, then the type, then the key; each { type, element: { tapestryKey, name } }; no BROKEN, NO_ALIAS, firmware
 *        type or code-made type
 *   LT3  reserved: every type the rule reserves (its reservedTypes), A to Z with no repeat, CODE_MADE's and firmware's
 *        among them; concept: the header's tapestryKey, its address, found
 *   LT4  the rule's own judgment, the same answer: each type of `types` meets no violation, each of `reserved` meets
 *        reserved-type, and a type in neither meets undeclared-type
 *   LT5  with no relationship type concept: found false, the header's key null, its address still the handle, no types,
 *        and reserved as before
 *   LT6  a visitor is refused 401 and a stranger 403; an admin reads the same answer as the owner
 *   LT7  the command answers as the route does; it writes nothing: the graph as it was and no change entry
 *   LT8  an alias outside TYPE_PATTERN is in neither list, and add-relationship refuses it invalid-input (review 1,
 *        Blocking 1)
 *
 * EXPECTED at Test Design: LT1 to LT7 fail at the missing src/operations/catalog/graph/list-relationship-types.js (each
 * test asks for it before reading an answer); LT1 and LT4 also at the rule module's missing exports.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/graphFake');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, TA, HANDLE, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-relationship-types');

const NAME = 'list-relationship-types';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const RULE_FILE = path.join(ROOT, 'src/operations/rules/relationship-type-allowed.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-change/0008';
const CODE_MADE = ['INHERITS_FROM', 'FOLLOWS', 'MUTES', 'REPORTS', 'TAGS', 'PROVIDED_THE_TEMPLATE_FOR', 'IMPORT', 'SUPERCEDES', 'SPECIFIC_INSTANCE', 'WOT_METRICS_CARDS', 'SERVES',
  // graph create-atoms' three (ADR node-reduction-verdict/0002 Decision 5).
  'IS_ATOMIZED_INTO', 'IS_AN_ATOM_OF', 'HAS_TAPESTRY_VALUE'];

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

const EXTRA = [
  { slug: 'CITES_TOO', name: 'also cites', alias: 'CITES' },
  { slug: 'FOLLOWS_D', name: 'follows', alias: 'FOLLOWS' },
  { slug: 'LIVES_ON', name: 'Lives on', alias: 'LIVES_ON' },
  // Review 1, Blocking 1: aliases add-relationship's and remove-relationship's `type` input refuses (TYPE_PATTERN).
  { slug: 'HAS_BREED_SP', name: 'has breed', alias: 'has breed' },
  { slug: 'DASHED', name: 'part of', alias: 'PART-OF' },
];

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const dir = tmp('list-rel-types-');
  const seed = S.seedGraph({ extraDeclared: EXTRA });
  const bare = S.seedGraph({ noConcept: true });
  const file = path.join(dir, 'graph.json');
  const bareFile = path.join(dir, 'bare.json');
  G.writeState(file, seed.state);
  G.writeState(bareFile, bare.state);
  const before = fs.readFileSync(file, 'utf8');
  const get = (id, caller = 'owner') => ({ id, method: 'GET', url: ROUTE, caller });
  // One harness run installs one graph fake, so the graph with no relationship type concept has a run of its own.
  const r = S.runHarness({
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        get('owner'), get('admin', 'admin'), get('visitor', 'visitor'), get('stranger', 'stranger'), { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
        ...['has breed', 'PART-OF'].map((type, i) => ({ id: `bad${i}`, method: 'POST', url: '/api/tapestry/graph/add-relationship', caller: 'owner', body: { from: seed.keys.A, to: seed.keys.B, type } })),
      ],
      cli: [{ id: 'cli', argv: ['graph', NAME] }],
    }],
  }, { dir });
  const bareDir = tmp('list-rel-types-bare-');
  const rb = S.runHarness({ scenarios: [{ graphFake: { stateFile: bareFile }, requests: [get('bare')], cli: [] }] }, { dir: bareDir });
  const a = S.answered(r);
  const b = S.answered(rb);
  MAIN = { r, a: { req: (id) => (id === 'bare' ? b.req(id) : a.req(id)), cmd: (id) => a.cmd(id) }, seed, file, before };
  return MAIN;
}
function ok(id) {
  needDecl();
  const x = main().a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && d.concept && Array.isArray(d.types) && Array.isArray(d.reserved),
    `${id} answers { concept, types, reserved } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`);
  return d;
}
/** The seed's element for a slug: its tapestryKey and name. */
function element(slug) {
  const n = main().seed.state.nodes.find((x) => x.props.slug === slug);
  assert(n, `the seed holds the element ${slug}`);
  return { tapestryKey: n.props.tapestryKey, name: n.props.name };
}

/** The rule module's exports and its judgments, read in a child with the suite's environment (TA set). */
const RULED_BY = new Map();
function ruled(types) {
  const at = JSON.stringify(types);
  if (RULED_BY.has(at)) return RULED_BY.get(at);
  let RULED;
  const dir = tmp('list-rel-types-rule-');
  const stateFile = path.join(dir, 'graph.json');
  G.writeState(stateFile, main().seed.state);
  const script = path.join(dir, 'rule.js');
  fs.writeFileSync(script, `
(async () => {
  const out = {};
  try {
    const { readerOver, readState } = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
    const mod = require(${JSON.stringify(RULE_FILE)});
    out.exports = Object.keys(mod).sort();
    out.reserved = typeof mod.reservedTypes === 'function' ? mod.reservedTypes() : null;
    out.handle = typeof mod.conceptHandle === 'function' ? mod.conceptHandle() : null;
    const read = readerOver(readState(${JSON.stringify(stateFile)}));
    out.declarations = typeof mod.declarations === 'function' ? await mod.declarations(read, out.handle) : null;
    out.judged = {};
    for (const type of ${JSON.stringify(types)}) {
      const v = await mod.violations([{ type, from: '00000000-0000-4000-8000-000000000001', to: '00000000-0000-4000-8000-000000000002' }], read);
      out.judged[type] = v.length ? v[0].code : null;
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  process.stdout.write('RESULT:' + JSON.stringify(out));
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000, maxBuffer: 16 * 1024 * 1024 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the rule's child must answer: ${(child.stderr || '').slice(-600)}`);
  RULED = JSON.parse(line);
  assert(!RULED.error, `the rule's child failed: ${String(RULED.error).split('\n').slice(0, 3).join(' | ')}`);
  RULED_BY.set(at, RULED);
  return RULED;
}

test('LT1: graph list-relationship-types is a read for the owner and admins with no inputs, in the catalog and the skill, built on the rule\'s exports', () => {
  needDecl();
  const op = require(DECL);
  assert(op.group === 'graph' && op.name === NAME && op.kind === 'read' && op.access === 'owner-and-admins',
    `LT1: the declaration is { group: graph, name: ${NAME}, kind: read, access: owner-and-admins } (${ADR} Decision 1); got ${show({ group: op.group, name: op.name, kind: op.kind, access: op.access })}`);
  assert(Object.keys(op.inputs || {}).length === 0, `LT1: it takes no inputs; got ${show(Object.keys(op.inputs || {}))}`);
  const listed = main().a.req('list');
  const e = ((listed.body.data && listed.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e && e.method === 'GET', `LT1: it is listed for an admin as a GET; got ${show(e && { method: e.method, kind: e.kind })}; problems: ${show(listed.body.data && listed.body.data.problems)}`);
  const doc = fs.readFileSync(CATALOG, 'utf8');
  assert(doc.includes(`GET ${ROUTE}`), `LT1: docs/GRAPH_OPERATIONS_CATALOG.md lists GET ${ROUTE} (${ADR} Decision 1)`);
  const prob = OC.countedProblems(doc, 'Graph reads', [NAME]);
  assert(prob.length === 0, `LT1: the catalog's graph reads hold a row for ${NAME} and "At a glance" lists it with its counts raised; ${show(prob)}`);
  assert(new RegExp(`graph ${NAME}`).test(fs.readFileSync(SKILL, 'utf8')), `LT1: clients/cli/skill/SKILL.md names graph ${NAME} (${ADR} Decision 1)`);
  const r = ruled([]);
  const lacking = ['reservedTypes', 'declarations', 'conceptHandle', 'violations', 'name', 'refusals'].filter((k) => !r.exports.includes(k));
  assert(lacking.length === 0, `LT1: the rule module exports reservedTypes, declarations and conceptHandle beside its rule's keys (${ADR} Decision 1); it lacks ${show(lacking)}`);
});

test('LT2: types holds one entry for each element that declares a type the rule takes, by name without case, then type, then key', () => {
  const d = ok('owner');
  const want = [
    { type: 'CITES', element: element('CITES_TOO') },
    { type: 'CITES', element: element('CITES') },
    { type: 'DEPENDS_ON', element: element('DEPENDS_ON') },
    { type: 'LIVES_ON', element: element('LIVES_ON') },
  ];
  assert(show(d.types) === show(want), `LT2 (${ADR} Decision 1): types are "also cites" and "cites" (both CITES), "depends on", then "Lives on"; got ${show(d.types)}`);
  const names = d.types.map((t) => t.type);
  for (const not of ['HAS_ELEMENT', 'REFERENCES', 'AUTHORS', 'FOLLOWS', 'BROKEN', 'NO_ALIAS']) {
    assert(!names.includes(not), `LT2: ${not} is not among the types; got ${show(names)}`);
  }
});

test('LT3: reserved is every type the rule reserves, A to Z with no repeat; concept names the header, its address and found', () => {
  const d = ok('owner');
  const r = ruled([]);
  assert(Array.isArray(r.reserved), `LT3: the rule module's reservedTypes() gives a list (${ADR} Decision 1); got ${show(r.reserved)}`);
  assert(show(d.reserved) === show(r.reserved), `LT3: reserved is the rule's reservedTypes(); got ${show(d.reserved)}, the rule ${show(r.reserved)}`);
  assert(show(d.reserved) === show([...new Set(d.reserved)].sort()), `LT3: reserved is A to Z with no repeat; got ${show(d.reserved)}`);
  const lacking = [...CODE_MADE, 'HAS_ELEMENT', 'REFERENCES'].filter((t) => !d.reserved.includes(t));
  assert(lacking.length === 0, `LT3: reserved holds every code-made type and firmware's; it lacks ${show(lacking)}`);
  const header = main().seed.state.nodes.find((n) => n.props.uuid === HANDLE);
  assert(show(d.concept) === show({ tapestryKey: header.props.tapestryKey, address: HANDLE, found: true }),
    `LT3: concept is { tapestryKey, address, found: true }; got ${show(d.concept)}`);
});

test('LT4: the rule judges each type as the answer sorts it: types meet no violation, reserved meets reserved-type, others undeclared-type', () => {
  const d = ok('owner');
  const typeNames = [...new Set(d.types.map((t) => t.type))];
  const others = ['BROKEN', 'NO_ALIAS', 'MENTIONS'];
  const r = ruled([...typeNames, ...d.reserved, ...others]);
  const wrong = [];
  for (const t of typeNames) if (r.judged[t] !== null) wrong.push(`${t} (in types) meets ${r.judged[t]}`);
  for (const t of d.reserved) if (r.judged[t] !== 'reserved-type') wrong.push(`${t} (reserved) meets ${show(r.judged[t])}`);
  for (const t of others) if (r.judged[t] !== 'undeclared-type') wrong.push(`${t} (in neither) meets ${show(r.judged[t])}`);
  const dec = r.declarations;
  if (!dec || !Array.isArray(dec.elements)) wrong.push(`declarations(read, handle) gives { found, key, elements }; got ${show(dec)}`);
  else {
    const aliases = dec.elements.map((x) => x.alias).filter(Boolean);
    for (const t of typeNames) if (!aliases.includes(t)) wrong.push(`declarations' elements hold ${t}`);
  }
  assert(wrong.length === 0, `LT4 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

test('LT5: with no relationship type concept, found is false, the key null, the address the handle, no types, and reserved as before', () => {
  const d = ok('bare');
  const own = ok('owner');
  assert(show(d.concept) === show({ tapestryKey: null, address: HANDLE, found: false }), `LT5: concept is { tapestryKey: null, address: the handle, found: false }; got ${show(d.concept)}`);
  assert(d.types.length === 0, `LT5: no types; got ${show(d.types)}`);
  assert(show(d.reserved) === show(own.reserved), `LT5: reserved as with the concept; got ${show(d.reserved)}`);
});

test('LT6: a visitor is refused 401 and a stranger 403; an admin reads the same answer as the owner', () => {
  needDecl();
  const { a } = main();
  const v = a.req('visitor');
  const s = a.req('stranger');
  assert(v.status === 401 && v.body.success === false, `LT6: a visitor is refused 401; got ${v.status} ${show(v.body)}`);
  assert(s.status === 403 && s.body.success === false, `LT6: a stranger is refused 403; got ${s.status} ${show(s.body)}`);
  assert(show(ok('admin')) === show(ok('owner')), `LT6: an admin reads what the owner reads; got ${show(ok('admin'))}`);
});

test('LT7: the command answers as the route does, and the read writes nothing', () => {
  needDecl();
  const c = main().a.cmd('cli');
  assert(c.code === 0, `LT7: the command exits 0; got ${c.code} ${String(c.stderr).slice(-400)}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && show(body.data) === show(ok('owner')), `LT7: the command answers as the route does; got ${show(body).slice(0, 400)}`);
  const after = fs.readFileSync(main().file, 'utf8');
  const changes = S.entriesOf(G.readState(main().file));
  assert(changes.length === 1, `LT7: no change entry is made (the seed's one stands alone); got ${changes.length}`);
  assert(S.relsOf(JSON.parse(after), 'CITES').length === S.relsOf(JSON.parse(main().before), 'CITES').length, 'LT7: no relationship is added');
  assert(JSON.parse(after).nodes.length === JSON.parse(main().before).nodes.length, 'LT7: no node is added');
});

test('LT8: a declared alias the operations\' type input refuses is in neither list, and add-relationship refuses it', () => {
  const d = ok('owner');
  const { TYPE_PATTERN } = require(path.join(ROOT, 'src/operations/catalog/graph/_nodes.js'));
  const wrong = [];
  for (const [i, type] of ['has breed', 'PART-OF'].entries()) {
    if (new RegExp(TYPE_PATTERN).test(type)) wrong.push(`${type} does not match TYPE_PATTERN`);
    if (d.types.some((t) => t.type === type)) wrong.push(`${show(type)} is not among the types`);
    if (d.reserved.includes(type)) wrong.push(`${show(type)} is not reserved`);
    const add = main().a.req(`bad${i}`);
    if (add.status !== 400 || !add.body || add.body.code !== 'invalid-input') wrong.push(`add-relationship refuses ${show(type)} 400 invalid-input; got ${add.status} ${show(add.body && add.body.code)}`);
  }
  for (const t of d.types) if (!new RegExp(TYPE_PATTERN).test(t.type)) wrong.push(`${show(t.type)} in types matches TYPE_PATTERN`);
  assert(wrong.length === 0, `LT8 (${ADR} Decision 1, review 1 Blocking 1): ${wrong.join('; ')}`);
});

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
