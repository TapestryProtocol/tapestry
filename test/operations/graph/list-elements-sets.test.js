'use strict';
/**
 * graph list-elements, each element's direct sets: story tapestry-explorer-read #3's addition to the read, in a suite
 * of its own (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md (Decision 2)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *
 * Stack-free, over test/helpers/conceptPageGraph.js's seed for test/helpers/graphFake.js.
 *
 *   ES1  sets is a boolean input, false by default; the listing and /docs name it
 *   ES2  a concept's elements each carry the walk's sets that hold them directly: the superset first, then by name
 *   ES3  from the owner, the elements it keeps carry the same sets
 *   ES4  a set's elements: the listed set first, and only the sets below it
 *   ES5  a set keyed {} or with no key answers a null tapestryKey; a set outside the walk is none of an element's sets
 *   ES6  without sets, no element carries sets
 *   ES7  sets changes no row, no order, no count and no paging
 *   ES8  pages of 3 with sets give every element once, with the sets of one page of 200
 *   ES9  sets joins the cursor's scope
 *   ES10 one more statement a page for the sets, at most 8 more for their lock reasons (ADR concept-sets-workspace/0002
 *        Decision 6), and every statement a read
 *   ES11 every answer validates against the declared result
 *   ES12 the command graph list-elements --sets prints the route's body
 *   ES13 the catalog's list-elements row names sets and ADR 0003
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { seedPage } = require('../../helpers/conceptPageGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-elements, sets');

const ROUTE = '/api/tapestry/graph/list-elements';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-elements.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const same = (a, b) => show(a) === show(b);

const q = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${ROUTE}?${text}` : ROUTE;
};
const get = (id, params = {}) => ({ id, method: 'GET', url: q(params), caller: 'owner' });
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-elements-sets-run-') }));

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 2); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.elements), `${id} answers { elements, … }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
}
/**
 * Each element's sets by element id, through the seed's keys, each set as { tapestryKey, name }. Each set also carries
 * its lock reasons (ADR concept-sets-workspace/0002 Decision 1), which test/operations/graph/list-elements-lock-reasons.test.js
 * holds; this suite holds the sets themselves.
 */
function setsById(d, keys) {
  const idOf = new Map(Object.entries(keys).map(([id, k]) => [k, id]));
  const bare = (sets) => (Array.isArray(sets) ? sets.map((s) => ({ tapestryKey: s.tapestryKey, name: s.name })) : sets);
  return Object.fromEntries(d.elements.map((e) => [idOf.get(e.tapestryKey) || e.tapestryKey, bare(e.sets)]));
}
function compare(label, got, want) {
  const wrong = [];
  for (const id of new Set([...Object.keys(want), ...Object.keys(got)])) {
    if (!(id in got)) wrong.push(`${id} is missing`);
    else if (!(id in want)) wrong.push(`${id} is listed, and is no element here`);
    else if (!same(got[id], want[id])) wrong.push(`${id}: want ${show(want[id])}, got ${show(got[id])}`);
  }
  assert(wrong.length === 0, `${label} (${ADR} Decision 2): ${wrong.join('; ')}`);
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const seed = seedPage();
  const file = seed.file(tmp('list-elements-sets-main-'));
  const k = seed.keys;
  const all = { pov: 'everyone', limit: 200 };
  const a = runOver(file, [
    get('cn', { concept: k['custom-nip'], ...all, sets: true }),
    get('cn-plain', { concept: k['custom-nip'], ...all }),
    get('cn-false', { concept: k['custom-nip'], ...all, sets: false }),
    get('cn-owner', { concept: k['custom-nip'], limit: 200, sets: true }),
    get('cn-owner-plain', { concept: k['custom-nip'], limit: 200 }),
    get('dn', { set: k['draft-nip-superset'], ...all, sets: true }),
    get('ls', { set: k['a-loose-set'], ...all, sets: true }),
    get('dog', { concept: k.dog, ...all, sets: true }),
    get('image', { concept: k.image, ...all, sets: true }),
    get('cn-3', { concept: k['custom-nip'], pov: 'everyone', limit: 3, sets: true }),
    get('cn-3-plain', { concept: k['custom-nip'], pov: 'everyone', limit: 3 }),
    get('route-cli', { concept: k['custom-nip'], sets: true, pov: 'everyone' }),
    get('bad-sets', { concept: k['custom-nip'], sets: 'maybe' }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', 'list-elements', '--concept', k['custom-nip'], '--sets', '--pov', 'everyone'] },
  ], { spy: true });
  MAIN = { a, seed, k, file };
  return MAIN;
}

/** Each chain of pages followed to a null cursor, one harness run a round. */
function follow(file, chains, max = 20) {
  const ids = Object.keys(chains);
  const pages = Object.fromEntries(ids.map((id) => [id, []]));
  const cursors = {};
  const open = new Set(ids);
  for (let round = 1; open.size && round <= max; round++) {
    const now = [...open];
    const a = runOver(file, now.map((id) => get(`${id}-${round}`, { ...chains[id], cursor: cursors[id] })));
    for (const id of now) {
      const d = ok(a, `${id}-${round}`);
      pages[id].push(d);
      if (d.cursor === null) open.delete(id);
      else cursors[id] = d.cursor;
    }
  }
  assert(open.size === 0, `each chain of pages reaches a null cursor within ${max} pages; still open: ${[...open].join(', ')}`);
  return pages;
}

test('ES1: sets is a boolean input, false by default; the listing gives list-elements eight inputs, sets among them; /docs names it; a value that is no boolean is invalid-input', () => {
  assert(fs.existsSync(DECL), 'src/operations/catalog/graph/list-elements.js exists');
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ sets: d.inputs && d.inputs.sets, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-elements-sets-decl-')) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(x.sets && x.sets.schema && x.sets.schema.type === 'boolean' && x.sets.schema.default === false, `sets is a boolean, false by default (${ADR} Decision 2); got ${show(x.sets)}`);
  assert(same(x.docs, ['concept', 'cursor', 'direct', 'limit', 'pov', 'set', 'sets', 'valuesFor']), `/docs gives eight query parameters, sets among them; got ${show(x.docs)}`);
  const { a } = main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'list-elements');
  assert(e && same(Object.keys(e.inputs).sort(), ['concept', 'cursor', 'direct', 'limit', 'pov', 'set', 'sets', 'valuesFor']), `the listing gives list-elements its eight inputs; got ${show(e && Object.keys(e.inputs))}`);
  const bad = a.req('bad-sets');
  assert(bad.status === 400 && bad.body.code === 'invalid-input' && bad.body.input === 'sets', `sets=maybe is refused invalid-input naming sets; got ${bad.status} ${show(bad.body)}`);
});

test('ES2: custom nip\'s elements each carry the sets of its walk that hold them directly, once: its superset first, then the rest by name; Both NIP two, Loose NIP its superset before a loose set', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'cn');
  const shaped = d.elements.filter((e) => !same(Object.keys(e).sort(), [...NODE_KEYS, 'sets'].sort()) || !Array.isArray(e.sets));
  assert(shaped.length === 0, `with sets, each element is ${show([...NODE_KEYS, 'sets'])}, sets a list; got ${show(shaped.slice(0, 2))}`);
  compare('each element of custom nip carries its direct sets in the walk, as { tapestryKey, name }', setsById(d, k), seed.expected.customNipElements);
});

test('ES3: from the owner, the elements it keeps carry the same sets; Low NIP, by the low peer, is left out', () => {
  const { a, seed, k } = main();
  const d = ok(a, 'cn-owner');
  const want = { ...seed.expected.customNipElements };
  delete want['low-nip'];
  compare('from the owner, custom nip\'s elements carry the sets they carry from everyone (a set is structure, whoever wrote it)', setsById(d, k), want);
  assert(d.leftOut === 1, `the owner's point of view leaves Low NIP out; got leftOut ${show(d.leftOut)}`);
});

test('ES4: a set\'s elements carry the listed set first, then the sets below it that hold them; a set outside the listed one is none of their sets', () => {
  const { a, seed, k } = main();
  compare('draft nip\'s superset, listed as set: Both NIP carries it alone (nostrhub nip\'s superset is outside), Loose NIP carries a loose set alone (custom nip\'s superset is above)', setsById(ok(a, 'dn'), k), seed.expected.draftNipSetElements);
  compare('a loose set, listed as set', setsById(ok(a, 'ls'), k), { 'loose-nip': [{ tapestryKey: k['a-loose-set'], name: 'a loose set' }] });
});

test('ES5: Brace NIP\'s set is keyed {} and Keyless held NIP\'s has no key: each answers a null tapestryKey and its name; Foreign NIP carries draft nip\'s superset alone, foreign set being outside the walk; dog\'s Rover carries dog\'s superset', () => {
  const { a, k } = main();
  const got = setsById(ok(a, 'cn'), k);
  assert(same(got['brace-nip'], [{ tapestryKey: null, name: 'brace set' }]) && same(got['keyless-held-nip'], [{ tapestryKey: null, name: 'keyless set' }]), `a set keyed {} or with no key answers a null tapestryKey (${ADR} Decision 2); got ${show({ brace: got['brace-nip'], keyless: got['keyless-held-nip'] })}`);
  assert(same(got['foreign-nip'], [{ tapestryKey: k['draft-nip-superset'], name: 'superset for the concept of draft nips' }]), `foreign set holds Foreign NIP and is not in custom nip's walk, so it is none of its sets; got ${show(got['foreign-nip'])}`);
  const dog = setsById(ok(a, 'dog'), k);
  assert(same(dog.rover, [{ tapestryKey: k['dog-superset'], name: 'superset for the concept of dogs' }]), `Rover carries dog's superset; got ${show(dog)}`);
  assert(ok(a, 'image').elements.length === 0, 'image has no elements, with sets as without');
});

test('ES6: without sets, or with sets=false, no element carries sets', () => {
  const { a } = main();
  for (const id of ['cn-plain', 'cn-false', 'cn-owner-plain', 'cn-3-plain']) {
    const d = ok(a, id);
    const extra = d.elements.filter((e) => !same(Object.keys(e).sort(), NODE_KEYS));
    assert(extra.length === 0, `${id}: each element is ${show(NODE_KEYS)} and nothing more (${ADR} Decision 2, sets defaults to false); got ${show(extra.slice(0, 2))}`);
  }
});

test('ES7: sets changes no row, no order, no count and no paging: the same keys in the same order, the same kept, leftOut and concept, at limit 200 and at limit 3', () => {
  const { a } = main();
  for (const [withSets, without] of [['cn', 'cn-plain'], ['cn-owner', 'cn-owner-plain'], ['cn-3', 'cn-3-plain']]) {
    const x = ok(a, withSets);
    const y = ok(a, without);
    assert(same(x.elements.map((e) => e.tapestryKey), y.elements.map((e) => e.tapestryKey)), `${withSets}: the same elements in the same order as ${without} (${ADR} Decision 2: "The walk, the count, the order and the paging stay _walk.js's"); got ${show(x.elements.map((e) => e.name))} and ${show(y.elements.map((e) => e.name))}`);
    assert(x.kept === y.kept && x.leftOut === y.leftOut && x.concept === y.concept && (x.cursor === null) === (y.cursor === null), `${withSets}: kept, leftOut and concept as without sets; got ${show({ kept: x.kept, leftOut: x.leftOut })} and ${show({ kept: y.kept, leftOut: y.leftOut })}`);
  }
});

test('ES8: pages of 3 with sets, followed to the end, give every element once, with the sets one page of 200 gives', () => {
  const { a, seed, k } = main();
  const pages = follow(seed.file(tmp('list-elements-sets-pages-')), { cn: { concept: k['custom-nip'], pov: 'everyone', limit: 3, sets: true } });
  const all = pages.cn.flatMap((p) => p.elements);
  const keys = all.map((e) => e.tapestryKey);
  assert(new Set(keys).size === keys.length && keys.length === ok(a, 'cn').elements.length, `the pages give every element once; got ${keys.length} for ${ok(a, 'cn').elements.length}`);
  compare('the paged elements carry the sets one page carries', setsById({ elements: all }, k), seed.expected.customNipElements);
});

test('ES9: sets joins the cursor\'s scope: a cursor read with sets is refused without, and one read without is refused with', () => {
  const { a, seed, k } = main();
  const withSets = ok(a, 'cn-3').cursor;
  const without = ok(a, 'cn-3-plain').cursor;
  assert(typeof withSets === 'string' && typeof without === 'string', `pages of 3 give cursors; got ${show({ withSets, without })}`);
  const b = runOver(seed.file(tmp('list-elements-sets-cursor-')), [
    get('to-plain', { concept: k['custom-nip'], pov: 'everyone', limit: 3, cursor: withSets }),
    get('to-sets', { concept: k['custom-nip'], pov: 'everyone', limit: 3, sets: true, cursor: without }),
    get('own-sets', { concept: k['custom-nip'], pov: 'everyone', limit: 3, sets: true, cursor: withSets }),
    get('own-plain', { concept: k['custom-nip'], pov: 'everyone', limit: 3, cursor: without }),
  ]);
  refused(b, 'to-plain', 400, 'invalid-cursor');
  refused(b, 'to-sets', 400, 'invalid-cursor');
  ok(b, 'own-sets');
  ok(b, 'own-plain');
});

test('ES10: a page with sets reads one statement more than the same page without for its sets, and at most 8 more for their lock reasons; every statement is a read', () => {
  const { seed, k } = main();
  const statements = (params) => {
    const file = seed.file(tmp('list-elements-sets-count-'));
    const before = S.readState(file);
    const a = runOver(file, [get('one', params)]);
    ok(a, 'one');
    const log = S.readState(file).log.slice(before.log.length);
    assert(log.every((e) => e.call === 'read'), `list-elements opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
    return log.length;
  };
  for (const pov of ['everyone', 'owner']) {
    const base = { concept: k['custom-nip'], pov, limit: 200 };
    const plain = statements(base);
    const withSets = statements({ ...base, sets: true });
    // One statement for the sets (ADR tapestry-explorer-read/0003 Decision 2), and at most 8 for their lock reasons
    // (ADR concept-sets-workspace/0002 Decision 6), which list-elements-lock-reasons.test.js LR6 holds to the page.
    assert(withSets > plain && withSets <= plain + 9, `from ${pov}: one statement more a page for the sets (${ADR} Decision 2: "One statement a page"), and at most 8 for their reasons (ADR concept-sets-workspace/0002 Decision 6); got ${withSets} with sets and ${plain} without`);
  }
});

test('ES11: every answer validates against the declared result, each element\'s sets included', () => {
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-elements-sets-result-')) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  const item = schema && schema.properties && schema.properties.elements && schema.properties.elements.items;
  assert(item && item.properties && item.properties.sets, `the declared element describes sets (${ADR} Decision 2); got ${show(item && Object.keys(item.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const { a } = main();
  for (const id of ['cn', 'cn-owner', 'dn', 'dog', 'image', 'cn-3', 'cn-plain']) {
    const d = ok(a, id);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('ES12: the command graph list-elements --concept <key> --sets --pov everyone prints the route\'s body', () => {
  const { a } = main();
  const cmd = a.cmd('cli');
  assert(cmd.code === 0, `the command exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  let body = null;
  try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
  assert(body && show(body) === show(a.req('route-cli').body), `the command prints what the route answers; command ${show(body).slice(0, 300)}, route ${show(a.req('route-cli').body).slice(0, 300)}`);
  assert(ok(a, 'route-cli').elements.every((e) => Array.isArray(e.sets)), '--sets with no value is true');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('ES13: the catalog\'s list-elements row names the sets input and each element\'s sets, and cites ADR tapestry-explorer-read/0003', () => {
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith('| `list-elements` |')) || '';
  for (const w of ['`sets?`', 'tapestry-explorer-read/0003']) {
    assert(row.includes(w), `the catalog's §1 list-elements row names ${w} (${ADR} Implementation notes); got ${show(row.slice(0, 400))}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
