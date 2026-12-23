'use strict';
/**
 * graph list-concepts with `identity` (story tapestry-explorer-change #11, rename a concept and delete one; Loom
 * A12.13). Found and run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0011-rename-and-delete-a-concept.md (Decisions 1, 1a, 1b)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.test-plan.md
 *
 * Stack-free: the real catalog through the harness (test/helpers/graphOpsSuite.js), over test/helpers/graphFake.js, on
 * test/helpers/conceptGraph.js's seed with { pair: true }, changed in two places so every fact has a row to show it:
 *   - bird's header loses its author (pubkey), so it is a concept with no author on record (authorAs none);
 *   - mouse's header loses its slug tag and its JSON's oSlugs, so its key is stored and its slug follows its name.
 * The seed already holds the rest: beagle and cat (the assistant's; cat's slug tag is feline), recipe (the owner's own
 * key), nostr relay (another author's), tapestry owner goal (the assistant's, kept by the server for its name), the
 * firmware's twelve (word among them), and plainhead (the assistant's, with no JSON and no slug tag).
 *
 *   LI1  with identity, each row says whose it is: assistant, owner, another or none, by describe-properties' rule
 *   LI2  with identity, firmware is true for a firmware concept and false for the instance's own
 *   LI3  with identity, nameKeyed is true for a concept the server finds by its name, false for any other
 *   LI4  with identity, key, slug, keyFollowsName and slugFollowsName: a stored key and slug; a slug tag that differs
 *        from the name (cat, feline); no JSON and no slug tag (plainhead); a stored key with a slug that follows the
 *        name (mouse)
 *   LI5  without identity, every row has exactly the keys it had, and the same rows come in the same order
 *   LI6  the cursor's scope holds identity: an identity cursor is refused by the plain read and the other way round,
 *        and pages of 3 with identity give the facts the whole read gives; `concept` with identity gives that row's
 *   LI7  the declaration: an `identity` input, boolean, default false; the row schema names the eight facts as optional
 *        properties, authorAs one of four; every answer validates; the description says what identity adds
 *   LI8  one source for authorAs: src/operations/reads.js exports authorAs; describe-properties.js no longer holds its
 *        own authorOf and takes it from reads.js, as list-concepts.js does
 *   LI9  the command graph list-concepts --identity prints what the route answers; the catalog row names identity
 *
 * EXPECTED at Test Design: LI1 to LI4, LI6 and LI9 fail at the input identity, which the read refuses
 * (unknown-input); LI5 passes (it guards the answer without identity, and must keep passing); LI7 fails at the
 * declaration's missing input; LI8 at reads.js exporting no authorAs.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-concepts with identity');

const ADR = 'ADR tapestry-explorer-change/0011';
const ROUTE = '/api/tapestry/graph/list-concepts';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const DESCRIBE_PROPERTIES = path.join(ROOT, 'src/operations/catalog/graph/describe-properties.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const FACTS = ['authorAs', 'firmware', 'nameKeyed', 'key', 'slug', 'keyFollowsName', 'slugFollowsName', 'atomsOnly'];
// The row's keys today (test/operations/graph/list-concepts-placement.test.js's ROW_KEYS), with story 16's asSource (ADR
// tapestry-explorer-change/0016 Decision 4), unioned when story 16 merged story 11.
const ROW_KEYS = ['address', 'asSource', 'author', 'description', 'hasSuperset', 'name', 'names', 'own', 'tapestryKey'];

const q = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${ROUTE}?${text}` : ROUTE;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(params), caller });
const runOver = (file, requests, cli = []) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-concepts-identity-run-') }));

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1: list-concepts takes identity); got ${x.status} ${show(x.body).slice(0, 400)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts), `${id} answers { pov, kept, leftOut, counted, concepts, cursor }; got ${show(d).slice(0, 400)}`);
  return d;
}
const rowOf = (d, key) => d.concepts.find((c) => c.tapestryKey === key) || null;

let MAIN = null;
async function main() {
  if (MAIN) return MAIN;
  const seed = await C.seedConcepts({ pair: true });
  const k = seed.keys;
  // bird: no author on record.
  delete C.node(seed.state, k.bird).props.pubkey;
  // mouse: a stored key, and a slug that follows the name (no slug tag, no oSlugs).
  const mouse = C.node(seed.state, k.mouse);
  const tagsOf = (n) => seed.state.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => seed.state.nodes.find((x) => x.eid === r.to));
  const slugTag = tagsOf(mouse).find((t) => t.props.type === 'slug');
  seed.state.rels = seed.state.rels.filter((r) => r.to !== slugTag.eid);
  seed.state.nodes = seed.state.nodes.filter((x) => x.eid !== slugTag.eid);
  const jsonTag = tagsOf(mouse).find((t) => t.props.type === 'json');
  const j = JSON.parse(jsonTag.props.value);
  delete j.conceptHeader.oSlugs;
  jsonTag.props.value = JSON.stringify(j);
  const file = seed.file(tmp('list-concepts-identity-'));
  const all = { pov: 'everyone', limit: 200 };
  const first = runOver(file, [
    get('identity', { ...all, identity: true }),
    get('plain', all),
    get('identity-false', { ...all, identity: false }),
    get('one', { concept: k.cat, pov: 'everyone', identity: true }),
    get('page-1', { pov: 'everyone', limit: 3, identity: true }),
    get('plain-page-1', { pov: 'everyone', limit: 3 }),
    get('route-cli', { pov: 'everyone', limit: 5, identity: true }),
  ], [
    { id: 'cli', argv: ['graph', 'list-concepts', '--identity', '--pov', 'everyone', '--limit', '5'] },
  ]);
  MAIN = { seed, k, file, a: first };
  return MAIN;
}

test('LI1: with identity, each row says whose it is: the assistant\'s, the owner\'s own key\'s, another author\'s, or no author\'s', async () => {
  const { a, k } = await main();
  const d = ok(a, 'identity');
  const want = { beagle: 'assistant', cat: 'assistant', goal: 'assistant', plainhead: 'assistant', recipe: 'owner', relay: 'another', bird: 'none' };
  const wrong = [];
  for (const [name, as] of Object.entries(want)) {
    const r = rowOf(d, k[name]);
    if (!r) wrong.push(`${name}: a row`);
    else if (r.authorAs !== as) wrong.push(`${name}: authorAs ${as}; got ${show(r.authorAs)}`);
  }
  assert(wrong.length === 0, `LI1 (${ADR} Decisions 1 and 1a: describe-properties' rule): ${wrong.join('; ')}`);
});

test('LI2: with identity, firmware is true for a concept that comes with the firmware and false for the instance\'s own', async () => {
  const { a, k } = await main();
  const d = ok(a, 'identity');
  const wrong = [];
  for (const [name, fw] of [['word', true], ['conceptHeader', true], ['beagle', false], ['recipe', false], ['relay', false], ['plainhead', false]]) {
    const r = rowOf(d, k[name]);
    if (!r || r.firmware !== fw) wrong.push(`${name}: firmware ${fw}; got ${show(r && r.firmware)}`);
  }
  assert(wrong.length === 0, `LI2 (${ADR} Decision 1, K.isFirmware): ${wrong.join('; ')}`);
});

test('LI3: with identity, nameKeyed is true for a concept the server finds by its name, and false for any other', async () => {
  const { a, k } = await main();
  const d = ok(a, 'identity');
  const wrong = [];
  for (const [name, keyed] of [['goal', true], ['beagle', false], ['cat', false], ['word', false]]) {
    const r = rowOf(d, k[name]);
    if (!r || r.nameKeyed !== keyed) wrong.push(`${name}: nameKeyed ${keyed}; got ${show(r && r.nameKeyed)}`);
  }
  assert(wrong.length === 0, `LI3 (${ADR} Decision 1, conceptHeaderEdit.nameKeyed): ${wrong.join('; ')}`);
});

test('LI4: with identity, each row gives its key and slug, and whether each follows the singular name', async () => {
  const { a, k } = await main();
  const d = ok(a, 'identity');
  const want = {
    beagle: { key: 'beagle', slug: 'beagle', keyFollowsName: false, slugFollowsName: false },
    cat: { key: 'cat', slug: 'feline', keyFollowsName: false, slugFollowsName: false },
    bird: { key: 'avian', slug: 'avian', keyFollowsName: false, slugFollowsName: false },
    plainhead: { key: 'plainhead', slug: 'plainhead', keyFollowsName: true, slugFollowsName: true },
    mouse: { key: 'mouse', slug: 'mouse', keyFollowsName: false, slugFollowsName: true },
  };
  const wrong = [];
  for (const [name, w] of Object.entries(want)) {
    const r = rowOf(d, k[name]);
    const got = r && { key: r.key, slug: r.slug, keyFollowsName: r.keyFollowsName, slugFollowsName: r.slugFollowsName };
    if (show(got) !== show(w)) wrong.push(`${name}: want ${show(w)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `LI4 (${ADR} Decisions 1 and 1b: derivedOf's branches): ${wrong.join('; ')}`);
});

test('LI5: without identity, every row has exactly the keys it had, and the read answers the same rows in the same order', async () => {
  const { a } = await main();
  const plain = ok(a, 'plain');
  const wrong = [];
  for (const r of plain.concepts) {
    const keys = Object.keys(r).sort();
    if (show(keys) !== show(ROW_KEYS)) { wrong.push(`${r.name}: the keys ${show(ROW_KEYS)}; got ${show(keys)}`); break; }
  }
  const x = a.req('identity');
  if (x.status === 200) {
    const withIt = ok(a, 'identity');
    if (show(withIt.concepts.map((c) => c.tapestryKey)) !== show(plain.concepts.map((c) => c.tapestryKey))) wrong.push('identity adds facts and changes no row and no order');
    for (const r of withIt.concepts) {
      const p = rowOf(plain, r.tapestryKey);
      const back = Object.fromEntries(Object.entries(r).filter(([key]) => !FACTS.includes(key)));
      if (show(back) !== show(p)) { wrong.push(`${r.name}: with identity, the row holds the plain row and the eight facts alone; got ${show(r).slice(0, 300)}`); break; }
    }
    const f = ok(a, 'identity-false');
    if (show(f) !== show(plain)) wrong.push('identity false answers what the plain read answers');
  }
  assert(wrong.length === 0, `LI5 (${ADR} Decision 1: "Without identity, the answer is unchanged"): ${wrong.join('; ')}`);
});

test('LI6: the cursor belongs to identity: each read refuses the other\'s cursor, pages give the whole read\'s facts, and one concept gives its own', async () => {
  const { a, k, file } = await main();
  const p1 = ok(a, 'page-1');
  const plainP1 = ok(a, 'plain-page-1');
  assert(p1.cursor && plainP1.cursor, `LI6: pages of 3 carry a cursor; got ${show(p1.cursor)} and ${show(plainP1.cursor)}`);
  const b = runOver(file, [
    get('plain-with-identity-cursor', { pov: 'everyone', limit: 3, cursor: p1.cursor }),
    get('identity-with-plain-cursor', { pov: 'everyone', limit: 3, identity: true, cursor: plainP1.cursor }),
    get('page-2', { pov: 'everyone', limit: 3, identity: true, cursor: p1.cursor }),
  ]);
  const wrong = [];
  for (const id of ['plain-with-identity-cursor', 'identity-with-plain-cursor']) {
    const x = b.req(id);
    if (x.status !== 400 || x.body.code !== 'invalid-cursor') wrong.push(`${id}: refused 400 invalid-cursor; got ${x.status} ${show(x.body && x.body.code)}`);
  }
  const whole = ok(a, 'identity');
  const p2 = ok(b, 'page-2');
  for (const r of [...p1.concepts, ...p2.concepts]) {
    const w = rowOf(whole, r.tapestryKey);
    if (show(r) !== show(w)) { wrong.push(`${r.name}: a page gives the facts the whole read gives`); break; }
  }
  const one = ok(a, 'one');
  if (one.concepts.length !== 1 || show(one.concepts[0]) !== show(rowOf(whole, k.cat))) wrong.push(`concept with identity: cat's row, as the whole read gives it; got ${show(one.concepts).slice(0, 300)}`);
  assert(wrong.length === 0, `LI6 (${ADR} Decision 1: "The cursor's scope adds identity"): ${wrong.join('; ')}`);
});

function declaration() {
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    process.stdout.write('RESULT:' + JSON.stringify({ inputs: d.inputs, result: d.result, description: d.description }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-identity-decl-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the declaration loads in a child; ${(child.stderr || '').slice(-300)}`);
  return JSON.parse(line);
}

test('LI7: the declaration takes identity, a boolean false by default, names the eight facts as optional row properties, and every answer fits it', async () => {
  const d = declaration();
  const wrong = [];
  const input = d.inputs && d.inputs.identity;
  if (!input || !input.schema || input.schema.type !== 'boolean' || input.schema.default !== false) wrong.push(`an input identity, { type: boolean, default: false }; got ${show(input)}`);
  const row = d.result && d.result.schema && d.result.schema.properties.concepts.items;
  for (const f of FACTS) if (!row || !row.properties || !row.properties[f]) wrong.push(`the row schema names ${f}`);
  if (row && Array.isArray(row.required) && FACTS.some((f) => row.required.includes(f))) wrong.push(`the eight facts are optional: a row without identity has none; required is ${show(row.required)}`);
  const as = row && row.properties && row.properties.authorAs;
  if (!as || show([...(as.enum || [])].sort()) !== show(['another', 'assistant', 'none', 'owner'])) wrong.push(`authorAs is one of assistant, owner, another and none; got ${show(as)}`);
  if (!/\bidentity\b/.test(String(d.description))) wrong.push('the description says what identity adds to each row');
  if (wrong.length === 0) {
    const { a } = await main();
    const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
    const valid = new Ajv({ allErrors: true, strict: false }).compile(d.result.schema);
    for (const id of ['identity', 'plain', 'one', 'page-1']) if (!valid(ok(a, id))) wrong.push(`${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 300)}`);
  }
  assert(wrong.length === 0, `LI7 (${ADR} Decision 1; Implementation notes, list-concepts.js): ${wrong.join('; ')}`);
});

const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

test('LI8: authorAs has one home, src/operations/reads.js, and describe-properties takes it from there as list-concepts does', () => {
  const wrong = [];
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    process.stdout.write('RESULT:' + JSON.stringify({ type: typeof R.authorAs, person: typeof R.authorAs === 'function' ? R.authorAs('${'ab'.repeat(32)}', true) : null, none: typeof R.authorAs === 'function' ? R.authorAs(null, false) : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-identity-reads-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  if (!x || x.type !== 'function') wrong.push(`reads.js exports authorAs(pubkey, isPerson); got ${show(x && x.type)} ${(child.stderr || '').slice(-200)}`);
  else {
    if (!x.person || x.person.as !== 'none') wrong.push(`a person node answers none, as describe-properties always has; got ${show(x.person)}`);
    if (!x.none || x.none.as !== 'none') wrong.push(`no pubkey answers none; got ${show(x.none)}`);
  }
  const dp = codeOf(fs.readFileSync(DESCRIBE_PROPERTIES, 'utf8'));
  if (/function\s+authorOf\s*\(/.test(dp)) wrong.push('describe-properties.js no longer holds its own authorOf');
  if (!/authorAs/.test(dp)) wrong.push('describe-properties.js calls reads.js\'s authorAs');
  const lc = codeOf(fs.readFileSync(DECL, 'utf8'));
  if (!/authorAs\s*\(/.test(lc)) wrong.push('list-concepts.js calls authorAs');
  assert(wrong.length === 0, `LI8 (${ADR} Decision 1a): ${wrong.join('; ')}`);
});

test('LI9: graph list-concepts --identity prints what the route answers, and the catalog\'s list-concepts row names identity', async () => {
  const { a } = await main();
  const wrong = [];
  const cmd = a.cmd('cli');
  let body = null;
  try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
  const route = a.req('route-cli');
  if (route.status !== 200) wrong.push(`the route with identity answers 200; got ${route.status} ${show(route.body && route.body.code)}`);
  else if (!(cmd.code === 0 && body && show(body) === show(route.body))) wrong.push(`the command prints what the route answers; exit ${cmd.code}, ${show(body).slice(0, 200)} ${String(cmd.stderr).slice(-200)}`);
  const row = fs.readFileSync(CATALOG, 'utf8').split('\n').find((l) => /^\|\s*`?(graph )?list-concepts`?\s*\|/.test(l) || /\|\s*`graph list-concepts`/.test(l));
  if (!row || !/identity/.test(row)) wrong.push(`docs/GRAPH_OPERATIONS_CATALOG.md's list-concepts row names identity; got ${show(row && row.slice(0, 200))}`);
  assert(wrong.length === 0, `LI9 (${ADR} Decision 1; Consequences: "graph list-concepts --identity"; Implementation notes, the catalog): ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
