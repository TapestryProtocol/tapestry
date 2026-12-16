'use strict';
/**
 * graph list-concepts, as story tapestry-explorer-read #2 extends it: every concept header, each with its description,
 * and on request each concept's placement under the concept word. Found and run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.md
 *          ("Sits under"; Concept headers with no superset)
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0002-every-concept-header-with-its-placement-and-the-table-rules-in-the-page.md
 *          (Decisions 1 and 2)
 *   Plan:  engineering-team/stories/tapestry-explorer-read/2-the-concepts-table-in-full-and-the-rules-every-table-shares.test-plan.md
 *          (LP1-LP14)
 *
 * Stack-free. Every request goes through test/helpers/operationsHarness.js, with the real central check and the real
 * catalog, over two seeded graphs: test/helpers/conceptListGraph.js's (story #1's, with story #2's rows with no
 * superset and its descriptions; no concept word) and test/helpers/conceptPlacementGraph.js's (the concept word and
 * every chain case of the rule; its header gives each row's placement by hand). LP9 and LP12 load _conceptParts.js in
 * a child and call its two placement functions directly. The story's check figures (98 rows; 98, 27, 65 and 6; the
 * chains of tapestry and draft nip) come from the owner's instance and are confirmed at review, not here.
 *
 *   LP1  every keyed concept header is a row, by any author, with no superset or with one, signed or not; two headers
 *        that share a name are two rows; a header with no key, or keyed {}, is none
 *   LP2  a row with no superset counts 0 sets and 0 elements; its properties follow the same walk as any row's, so a
 *        primary property with one property under it counts 2 (Decision 1, a call the owner may overturn)
 *   LP3  each row's description: the description tag, else the json tag's conceptHeader.description, else null, an
 *        empty string as null; the same in the names, counts and placement reads
 *   LP4  placement from everyone: each row of the placement seed reads as its hand placement, with its chain; the read
 *        only reads
 *   LP5  placement from the owner: the rows it keeps read as from everyone, a chain naming a concept it leaves out
 *   LP6  with no concept word in the graph, no row reads is-word or reaches-word; a header by another author named word
 *        is no stand-in for it
 *   LP7  placement rides on the rows alone: none without the input; with it exactly { reading, chain }, each step
 *        exactly { tapestryKey, name }; with counts too, both; the answer keeps its six keys; the command answers what
 *        the route answers
 *   LP8  a cursor belongs to its inputs: placement's is refused by the names read, the counts read and counts with
 *        placement; the names read's by the placement read; pages of 4 with placement give the same placements
 *   LP9  the placement statements walk no element: placementGraph's statements name no termination type
 *   LP10 the Explorer's three calls (names at 200, placement at 200, counts at 50), each followed to the end, answer the
 *        same rows in the same order
 *   LP11 every answer validates against the declared result, which describes description and placement
 *   LP12 placementOf, as a pure function over hand-built graphs: the chain rule's corners
 *   LP13 one source: list-concepts.js takes placementGraph and placementOf from ./_conceptParts and headersByKey from
 *        ./_concepts
 *   LP14 the declaration's summary and description say every concept header, and name placement, its five readings
 *        and the list `chain`
 *
 * EXPECTED NOW: every test fails, and none is a guard. LP1, LP2 and LP6 fail on the rows with no superset, which the
 * read answers none of today; LP3 and LP7 on the missing description; LP4, LP5, LP8, LP10 and LP11 on the input
 * placement, which the read refuses (unknown-input); LP9, LP12 and LP13 because _conceptParts.js exports no
 * placementGraph and no placementOf; LP14 on the declaration's words.
 *
 * Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 1) adds steps beside chain and word on the
 * answer with placement. LP4, LP6 and LP12 compare reading and chain alone (LP6 corrected at Implementation, story
 * #3's Deviations); LP7 asks for steps and word. test/operations/graph/list-concepts-one.test.js tests the steps and
 * word themselves.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const CL = require('../../helpers/conceptListGraph');
const CP = require('../../helpers/conceptPlacementGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-concepts, placement and every header');

const ADR = 'ADR tapestry-explorer-read/0002';
const ROUTE = '/api/tapestry/graph/list-concepts';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js');
const PARTS = path.join(ROOT, 'src/operations/catalog/graph/_conceptParts.js');
const READINGS = ['is-word', 'reaches-word', 'outside', 'under-none', 'no-superset'];
const ANSWER_KEYS = ['concepts', 'counted', 'cursor', 'kept', 'leftOut', 'pov'];
// Story #3: every row carries names and hasSuperset; with placement the answer carries word, and placement steps
// (ADR tapestry-explorer-read/0003 Decision 1). test/operations/graph/list-concepts-one.test.js tests each.
// Story tapestry-explorer-change #16 adds asSource (ADR tapestry-explorer-change/0016 Decision 4).
const ROW_KEYS = ['address', 'asSource', 'author', 'description', 'hasSuperset', 'name', 'names', 'own', 'tapestryKey'];
/** A placement's reading and chain, the parts story #2 pins; story #3's steps are list-concepts-one.test.js's. */
const readChain = (p) => (p ? { reading: p.reading, chain: p.chain } : p);

const q = (params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${ROUTE}?${text}` : ROUTE;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(params), caller });
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-concepts-placement-run-') }));
const opened = (cursor) => JSON.parse(Buffer.from(String(cursor), 'base64url').toString('utf8'));
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const same = (a, b) => show(canon(a)) === show(canon(b));
const keysOf = (concepts) => concepts.map((c) => c.tapestryKey);
const namesOf = (d) => d.concepts.map((c) => c.name);

function ok(a, id) {
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decisions 1 and 2); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts), `${id} answers { pov, kept, leftOut, counted, concepts, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
}
/** Each chain's pages followed to a null cursor, one harness run a round: { id: [page, ...] }. */
function follow(file, chains, max = 40) {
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
  assert(open.size === 0, `each chain of pages reaches a null cursor within ${max} pages (C1); still open: ${[...open].join(', ')}`);
  return pages;
}
/** A row's placement, said in words for a failure message. */
const said = (p) => (p ? `${p.reading}${p.chain && p.chain.length ? `: ${p.chain.map((x) => x && x.name).join(', then ')}` : ''}` : show(p));

// ── LIST: story #1's seed, with story #2's rows with no superset and descriptions; no concept word ──
let LIST = null;
function list() {
  if (LIST) return LIST;
  const seed = CL.seedConcepts();
  const file = seed.file(tmp('list-concepts-placement-list-'));
  const all = { pov: 'everyone', limit: 200 };
  const a = runOver(file, [
    get('names-everyone', all),
    get('counts-everyone', { ...all, counts: true }),
    get('place-everyone', { ...all, placement: true }),
    get('names-owner', { limit: 200 }),
    get('counts-owner', { limit: 200, counts: true }),
  ]);
  LIST = { a, seed, file };
  return LIST;
}

// ── PLACE: the placement seed, the concept word and every chain case ──
let PLACE = null;
function place() {
  if (PLACE) return PLACE;
  const seed = CP.seedPlacement();
  const file = seed.file(tmp('list-concepts-placement-place-'));
  const before = S.readState(file);
  const all = { pov: 'everyone', limit: 200 };
  const a = runOver(file, [
    get('names', all),
    get('place', { ...all, placement: true }),
    get('place-owner', { limit: 200, placement: true }),
    get('both', { ...all, placement: true, counts: true }),
    get('counts', { ...all, counts: true }),
    get('names-3', { pov: 'everyone', limit: 3 }),
    get('place-3', { pov: 'everyone', limit: 3, placement: true }),
    get('counts-3', { pov: 'everyone', limit: 3, counts: true }),
    get('both-3', { pov: 'everyone', limit: 3, counts: true, placement: true }),
    get('route-cli', { placement: true, pov: 'everyone', limit: 5 }),
  ], [
    { id: 'cli', argv: ['graph', 'list-concepts', '--placement', '--pov', 'everyone', '--limit', '5'] },
  ], { spy: true });
  PLACE = { a, seed, file, before, after: S.readState(file) };
  return PLACE;
}

/** Run `body` in a child with _conceptParts.js required as P, and parse what it prints after RESULT:. */
function inChild(label, body) {
  const child = spawnSync(process.execPath, ['-e', `
    const P = require(${JSON.stringify(PARTS)});
    const out = (async () => { ${body} })();
    out.then((x) => process.stdout.write('RESULT:' + JSON.stringify(x)), (e) => { process.stdout.write('RESULT:' + JSON.stringify({ threw: String(e && e.message || e) })); });
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`list-concepts-placement-${label}-`)) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `${label}: _conceptParts.js loads in a child; ${(child.stderr || '').slice(-600)}`);
  return JSON.parse(line);
}
/** The text of a source file with its comments taken out. */
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
function takes(code, rel, names) {
  const req = `require\\(\\s*['"]${rel.replace(/[./]/g, '\\$&')}(?:\\.js)?['"]\\s*\\)`;
  const any = `(?:${names.join('|')})`;
  if (new RegExp(`\\{[^}]*\\b${any}\\b[^}]*\\}\\s*=\\s*${req}`).test(code)) return true;
  if (new RegExp(`${req}\\s*\\.\\s*${any}\\b`).test(code)) return true;
  const bound = code.match(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*${req}`));
  return !!bound && new RegExp(`(?<![\\w$.])${bound[1].replace(/\$/g, '\\$')}\\s*\\.\\s*${any}\\b`).test(code);
}

test('LP1: every keyed concept header is a row, by any author, with no superset or with one, signed or not; two headers that share a name are two rows; a header with no key, or keyed {}, is none', () => {
  const { a, seed } = list();
  const d = ok(a, 'names-everyone');
  const got = keysOf(d.concepts);
  for (const id of CL.NO_SUPERSET) {
    const r = seed.rows.find((x) => x.id === id);
    assert(got.includes(r.tapestryKey), `${id}, a concept header with no superset in this graph, is a row from everyone, whoever wrote it and signed or not (${ADR} Decision 1, Rows; story: "Concept headers with no superset"); got ${show(namesOf(d))}`);
  }
  assert(same([...got].sort(), seed.rows.map((r) => r.tapestryKey).sort()), `the rows are exactly the ${seed.rows.length} keyed concept headers (${ADR} Decision 1); got ${d.concepts.length}: ${show(namesOf(d))}`);
  const dogs = d.concepts.filter((c) => c.name === 'dog');
  assert(dogs.length === 2 && dogs[0].tapestryKey !== dogs[1].tapestryKey, `two concept headers named dog (the assistant's, with a superset, and the low peer's, with none) are two rows (story: "Two concept headers that share a name are two rows"); got ${show(dogs)}`);
  const p = place();
  const pd = ok(p.a, 'names');
  assert(same(keysOf(pd.concepts).sort(), p.seed.rows.map((r) => r.tapestryKey).sort()), `the placement seed's rows are exactly its ${p.seed.rows.length} keyed headers; hidden kind (no key) and brace kind (keyed {}) are none; got ${show(namesOf(pd))}`);
});

test('LP2: a row with no superset counts 0 sets and 0 elements, from everyone and from the owner; its properties follow the same walk as any row\'s, so bare with property counts 2', () => {
  const { a, seed } = list();
  for (const [id, pov] of [['counts-everyone', 'everyone'], ['counts-owner', 'owner']]) {
    const d = ok(a, id);
    for (const x of CL.NO_SUPERSET) {
      const r = seed.rows.find((y) => y.id === x);
      const row = d.concepts.find((c) => c.tapestryKey === r.tapestryKey);
      if (pov === 'owner' && !r.kept) { assert(!row, `${x}, by the low peer, is left out from the owner's point of view`); continue; }
      const want = CL.countsOf(x, pov);
      assert(row && same(row.counts, want), `${x} from ${pov}: ${show(want)} (${ADR} Decision 1, "Counts of a header with no superset": the same walks as every row; a primary property with one property under it counts 2); got ${show(row && row.counts)}`);
    }
  }
});

test('LP3: each row\'s description is the description tag, else the json tag\'s conceptHeader.description, else null, an empty string as null; the names, counts and placement reads agree', () => {
  const { a, seed } = list();
  for (const id of ['names-everyone', 'counts-everyone', 'place-everyone']) {
    const d = ok(a, id);
    for (const r of seed.rows) {
      const row = d.concepts.find((c) => c.tapestryKey === r.tapestryKey);
      assert(row && 'description' in row, `${id}: ${r.id}'s row carries description (${ADR} Decision 1, "A row's description"); got ${show(row)}`);
      assert(row.description === r.description, `${id}: ${r.id}'s description is ${show(r.description)} (${ADR} Decision 1: the description tag, else the json tag's conceptHeader.description, else null; an empty string answers as null; the rule graph describe-concept follows); got ${show(row.description)}`);
    }
  }
});

test('LP4: placement from everyone: every row of the placement seed reads its hand placement, with its chain, nearest first; the read only reads', () => {
  const { a, seed, before, after } = place();
  const d = ok(a, 'place');
  const wrong = [];
  for (const r of seed.rows) {
    const row = d.concepts.find((c) => c.tapestryKey === r.tapestryKey);
    if (!row) { wrong.push(`${r.id}: no row`); continue; }
    if (!same(readChain(row.placement), r.placement)) wrong.push(`${r.id}: want ${said(r.placement)}, got ${said(row.placement)}`);
  }
  assert(wrong.length === 0, `each row's placement follows ${ADR} Decision 2's readings and chain rule (a chain that reaches the concept word wins, then the fewest steps, then the names A to Z without case, then as written; a set or an unkeyed header's superset between two supersets is passed through; a concept with two supersets takes the parents of both; a loop ends the chain; the word reads is-word though it sits under language; another author's header named word is no stand-in): ${wrong.join('; ')}`);
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `placement opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  assert(show({ nodes: after.nodes, rels: after.rels }) === show({ nodes: before.nodes, rels: before.rels }), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('LP5: placement from the owner: the rows it keeps read as from everyone, so lo child\'s chain names lo parent, which is no row', () => {
  const { a, seed } = place();
  const d = ok(a, 'place-owner');
  const everyone = ok(a, 'place');
  const keep = seed.rows.filter((r) => r.kept);
  assert(same(keysOf(d.concepts).sort(), keep.map((r) => r.tapestryKey).sort()), `from the owner, the rows are the headers it keeps (lo parent, by the low peer, left out); got ${show(namesOf(d))}`);
  for (const c of d.concepts) {
    const e = everyone.concepts.find((x) => x.tapestryKey === c.tapestryKey);
    assert(e && same(c.placement, e.placement), `${c.name}: placement is structure, whoever wrote it, so from the owner it reads as from everyone (${ADR} Decision 2, "Structure, whoever wrote it"); got ${said(c.placement)} against ${said(e && e.placement)}`);
  }
  const child = d.concepts.find((c) => c.tapestryKey === seed.keys['lo-child']);
  assert(child && child.placement && child.placement.chain.some((x) => x.tapestryKey === seed.keys['lo-parent']), `lo child's chain names lo parent, which the owner's point of view leaves out as a row; got ${said(child && child.placement)}`);
});

test('LP6: with no concept word in the graph no row reads is-word or reaches-word: dog reads outside under mammal, a header with no superset no-superset, every other under-none; another author\'s header named word is no stand-in', () => {
  const { a, seed } = list();
  const d = ok(a, 'place-everyone');
  const wrong = [];
  for (const r of seed.rows) {
    const row = d.concepts.find((c) => c.tapestryKey === r.tapestryKey);
    const want = r.id === 'dog'
      ? { reading: 'outside', chain: [{ tapestryKey: seed.keys.mammal, name: 'mammal' }] }
      : { reading: CL.NO_SUPERSET.includes(r.id) ? 'no-superset' : 'under-none', chain: [] };
    if (!row || !same(readChain(row.placement), want)) wrong.push(`${r.id}: want ${said(want)}, got ${said(row && row.placement)}`);
  }
  assert(wrong.length === 0, `story #1's seed holds no concept word (no header at the address firmware gives word), so nothing reads is-word or reaches-word (${ADR} Decision 2, "The concept word"): ${wrong.join('; ')}`);
  const p = place();
  const other = ok(p.a, 'place').concepts.find((c) => c.tapestryKey === p.seed.keys['other-child']);
  assert(other && other.placement && other.placement.reading === 'outside', `other child sits under a header named word by the high peer, which is no stand-in for the concept word, so it reads outside (story Open questions: "Another author's header named word is no stand-in for it"); got ${said(other && other.placement)}`);
});

test('LP7: placement rides on the rows: none without the input; with it exactly { reading, chain, steps } (story 3 adds steps), each chain step exactly { tapestryKey, name }; with counts, both; the answer keeps its six keys and gains word with placement (story 3); the command answers what the route answers', () => {
  const { a } = place();
  for (const id of ['names', 'counts']) {
    const d = ok(a, id);
    assert(d.concepts.every((c) => !('placement' in c)), `${id}: no row carries placement unless asked (${ADR} Decision 2: placement, default false)`);
  }
  for (const id of ['place', 'both']) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), [...ANSWER_KEYS, 'word'].sort()), `${id}: the answer keeps { pov, kept, leftOut, counted, concepts, cursor } and gains word (ADR tapestry-explorer-read/0003 Decision 1); placement rides on the rows; got ${show(Object.keys(d))}`);
    const want = id === 'both' ? [...ROW_KEYS, 'counts', 'placement'].sort() : [...ROW_KEYS, 'placement'].sort();
    for (const c of d.concepts) {
      assert(same(Object.keys(c).sort(), want), `${id}: a row is ${show(want)}; got ${show(Object.keys(c))}`);
      const p = c.placement;
      assert(p && same(Object.keys(p).sort(), ['chain', 'reading', 'steps']) && READINGS.includes(p.reading) && Array.isArray(p.chain), `${id}: ${c.name}'s placement is { reading, chain, steps } (story #3 adds steps), reading one of ${READINGS.join(', ')}; got ${show(p)}`);
      for (const step of p.chain) assert(step && same(Object.keys(step).sort(), ['name', 'tapestryKey']) && typeof step.tapestryKey === 'string' && (step.name === null || typeof step.name === 'string'), `${id}: each step of ${c.name}'s chain is { tapestryKey, name }; got ${show(step)}`);
      const empty = ['is-word', 'under-none', 'no-superset'].includes(p.reading);
      assert(empty ? p.chain.length === 0 : p.chain.length > 0, `${id}: ${c.name} reads ${p.reading}, whose chain is ${empty ? 'empty' : 'one step or more'} (${ADR} Decision 2's table); got ${show(p.chain)}`);
    }
  }
  const both = ok(a, 'both');
  const placeOnly = ok(a, 'place');
  const counts = ok(a, 'counts');
  for (const c of both.concepts) {
    const p = placeOnly.concepts.find((x) => x.tapestryKey === c.tapestryKey);
    const k = counts.concepts.find((x) => x.tapestryKey === c.tapestryKey);
    assert(p && k && same(c.placement, p.placement) && same(c.counts, k.counts), `${c.name}: counts and placement asked together answer what each answers alone`);
  }
  const cmd = a.cmd('cli');
  let body = null;
  try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
  assert(cmd.code === 0 && body && show(body) === show(a.req('route-cli').body), `graph list-concepts --placement --pov everyone --limit 5 prints what the route answers; exit ${cmd.code}, command ${show(body).slice(0, 300)}, route ${show(a.req('route-cli').body).slice(0, 300)} ${String(cmd.stderr).slice(-200)}`);
});

test('LP8: a cursor belongs to its inputs: the placement read\'s is refused by the names read, the counts read and counts with placement; the names read\'s by the placement read; pages of 4 with placement give the same placements as one page', () => {
  const { a, seed, file } = place();
  const cur = (id) => { const c = ok(a, id).cursor; assert(typeof c === 'string', `${id} gives a cursor (32 rows, pages of 3)`); return c; };
  const names = cur('names-3');
  const placement = cur('place-3');
  const counts = cur('counts-3');
  const both = cur('both-3');
  assert(opened(placement)[0] === 'graph list-concepts', `a placement cursor names the read graph list-concepts, as C1 makes one; got ${show(opened(placement)[0])}`);
  const b = runOver(file, [
    get('own', { pov: 'everyone', limit: 3, placement: true, cursor: placement }),
    get('place-to-names', { pov: 'everyone', limit: 3, cursor: placement }),
    get('place-to-counts', { pov: 'everyone', limit: 3, counts: true, cursor: placement }),
    get('place-to-both', { pov: 'everyone', limit: 3, counts: true, placement: true, cursor: placement }),
    get('names-to-place', { pov: 'everyone', limit: 3, placement: true, cursor: names }),
    get('counts-to-place', { pov: 'everyone', limit: 3, placement: true, cursor: counts }),
    get('both-to-place', { pov: 'everyone', limit: 3, placement: true, cursor: both }),
  ]);
  ok(b, 'own');
  for (const id of ['place-to-names', 'place-to-counts', 'place-to-both', 'names-to-place', 'counts-to-place', 'both-to-place']) {
    refused(b, id, 400, 'invalid-cursor', 'cursor');
  }
  const pages = follow(seed.file(tmp('list-concepts-placement-paged-')), { four: { pov: 'everyone', limit: 4, placement: true } });
  const joined = pages.four.flatMap((p) => p.concepts);
  const whole = ok(a, 'place').concepts;
  assert(same(keysOf(joined), keysOf(whole)), `pages of 4 with placement hold every row once, in order; got ${joined.length} rows`);
  for (const c of joined) {
    const w = whole.find((x) => x.tapestryKey === c.tapestryKey);
    assert(same(c.placement, w.placement), `${c.name}: a page of 4 gives the placement the whole list gives, since the walk reads the whole graph (${ADR} Decision 2, "The statements"); got ${said(c.placement)} against ${said(w.placement)}`);
  }
});

test('LP9: the placement statements walk no element: every statement placementGraph(read) sends names no termination type, and it answers { headers, links, wordKey }', () => {
  const x = inChild('lp9', `
    if (typeof P.placementGraph !== 'function') return { missing: true };
    const { relAlias } = require(${JSON.stringify(path.join(ROOT, 'src/api/normalize/firmware.js'))});
    const term = relAlias('CLASS_THREAD_TERMINATION');
    const seen = [];
    const graph = await P.placementGraph(async (cypher) => { seen.push(cypher); return []; });
    return { term, seen, keys: graph && typeof graph === 'object' ? Object.keys(graph).sort() : null };
  `);
  assert(!x.missing, `_conceptParts.js exports placementGraph(read) (${ADR} Implementation notes, Server)`);
  assert(!x.threw, `placementGraph(read), over a read that answers no rows, answers; it threw ${show(x.threw)}`);
  assert(x.seen.length > 0, 'placementGraph(read) reads through the read it is given');
  const naming = x.seen.filter((c) => new RegExp(`\\b${x.term}\\b`).test(c));
  assert(naming.length === 0, `no statement of the placement read walks to elements (${ADR} Decision 2, "The statements": "each over the class threads' structure alone and never over elements"); ${naming.length} name ${x.term}: ${show(naming.map((c) => c.slice(0, 160)))}`);
  assert(same(x.keys, ['headers', 'links', 'wordKey']), `placementGraph answers { headers, links, wordKey } (${ADR} Implementation notes; plan "Names this plan fixes"); got ${show(x.keys)}`);
});

test('LP10: the Explorer\'s three calls, names at limit 200, placement at limit 200 and counts at limit 50, each followed to the end, answer the same rows in the same order', () => {
  const seed = CL.seedConcepts({ bulk: 180 });
  const total = seed.rows.length;
  const pages = follow(seed.file(tmp('list-concepts-placement-three-')), {
    names: { pov: 'everyone', limit: 200 },
    placement: { placement: true, pov: 'everyone', limit: 200 },
    counts: { counts: true, pov: 'everyone', limit: 50 },
  });
  const names = pages.names.flatMap((p) => keysOf(p.concepts));
  assert(names.length === total, `the names read answers all ${total} rows; got ${names.length}`);
  for (const id of ['placement', 'counts']) {
    assert(same(pages[id].flatMap((p) => keysOf(p.concepts)), names), `the ${id} read answers the rows the names read answers, in the same order, so the page merges each by tapestryKey (${ADR} Decision 3)`);
  }
  assert(pages.placement.every((p) => p.concepts.every((c) => c.placement && READINGS.includes(c.placement.reading))), 'every row of the placement read carries its placement');
});

test('LP11: every answer validates against the declared result, which describes each row\'s description (a string or null) and its placement (reading one of five, chain a list of { tapestryKey, name })', () => {
  const { a } = place();
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    process.stdout.write('RESULT:' + JSON.stringify({ result: d.result }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-placement-decl-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  const schema = x && x.result && x.result.schema;
  assert(schema, `the declaration loads in a child; ${(child.stderr || '').slice(-300)}`);
  const text = show(schema);
  for (const w of ['description', 'placement', 'reading', 'chain', ...READINGS]) {
    assert(text.includes(`"${w}"`), `the declared result names ${w} (${ADR} Implementation notes: "The result schema gains description and placement"); got ${text.slice(0, 400)}`);
  }
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ['names', 'place', 'place-owner', 'both', 'counts', 'place-3', 'both-3']) {
    assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
  const bad = JSON.parse(JSON.stringify(ok(a, 'place')));
  bad.concepts[0].placement.reading = 'somewhere';
  assert(!valid(bad), `the declared result refuses a reading outside the five (${READINGS.join(', ')}): it names them as an enum`);
});

test('LP12: placementOf over hand-built graphs: the chain rule\'s corners', () => {
  // Each case: a graph as placementGraph answers one (plan, "Names this plan fixes"), the key asked, and the placement
  // wanted. A header's supersets and a link's ends are opaque ids; a link runs from the node that holds to the node held.
  const H = (key, name, ...supersets) => ({ tapestryKey: key, name, supersets });
  const L = (from, to) => ({ from, to });
  const step = (key, name) => ({ tapestryKey: key, name });
  const cases = [
    ['a header with no superset', { headers: [H('A', 'a')], links: [], wordKey: 'W' }, 'A', { reading: 'no-superset', chain: [] }],
    ['the word, though it sits under another concept', { headers: [H('W', 'word', 'w'), H('T', 'top', 't')], links: [L('t', 'w')], wordKey: 'W' }, 'W', { reading: 'is-word', chain: [] }],
    ['under the word through a set that is no superset', { headers: [H('W', 'word', 'w'), H('A', 'a', 'a')], links: [L('w', 'x'), L('x', 'a')], wordKey: 'W' }, 'A', { reading: 'reaches-word', chain: [step('W', 'word')] }],
    ['two steps to the word beat one step to a top named first', { headers: [H('W', 'word', 'w'), H('A', 'a', 'a'), H('AA', 'aa top', 'aa'), H('B', 'b', 'b')], links: [L('aa', 'a'), L('b', 'a'), L('w', 'b')], wordKey: 'W' }, 'A', { reading: 'reaches-word', chain: [step('B', 'b'), step('W', 'word')] }],
    ['the fewest steps to the word beat a chain of names that come first', { headers: [H('W', 'word', 'w'), H('A', 'a', 'a'), H('P', 'a parent', 'p'), H('X', 'a step', 'x'), H('Q', 'b parent', 'q')], links: [L('p', 'a'), L('x', 'p'), L('w', 'x'), L('q', 'a'), L('w', 'q')], wordKey: 'W' }, 'A', { reading: 'reaches-word', chain: [step('Q', 'b parent'), step('W', 'word')] }],
    ['names compare without case first', { headers: [H('A', 'a', 'a'), H('B1', 'Beta', 'b1'), H('B2', 'alpha', 'b2')], links: [L('b1', 'a'), L('b2', 'a')], wordKey: null }, 'A', { reading: 'outside', chain: [step('B2', 'alpha')] }],
    ['then as written', { headers: [H('A', 'a', 'a'), H('B1', 'beta', 'b1'), H('B2', 'Beta', 'b2')], links: [L('b1', 'a'), L('b2', 'a')], wordKey: null }, 'A', { reading: 'outside', chain: [step('B2', 'Beta')] }],
    ['then by tapestryKey', { headers: [H('A', 'a', 'a'), H('K2', 'same', 'k2'), H('K1', 'same', 'k1')], links: [L('k2', 'a'), L('k1', 'a')], wordKey: null }, 'A', { reading: 'outside', chain: [step('K1', 'same')] }],
    ['a parent with no name comes last', { headers: [H('A', 'a', 'a'), H('N', null, 'n'), H('Z', 'zed', 'z')], links: [L('n', 'a'), L('z', 'a')], wordKey: null }, 'A', { reading: 'outside', chain: [step('Z', 'zed')] }],
    ['the first top reached, not the first name overall', { headers: [H('A', 'a', 'a'), H('C', 'c', 'c'), H('M', 'm', 'm'), H('T', 'aa top', 't')], links: [L('c', 'a'), L('m', 'a'), L('t', 'c')], wordKey: null }, 'A', { reading: 'outside', chain: [step('M', 'm')] }],
    ['a loop of three ends at the last concept reached', { headers: [H('A', 'a', 'a'), H('B', 'b', 'b'), H('C', 'c', 'c')], links: [L('b', 'a'), L('c', 'b'), L('a', 'c')], wordKey: null }, 'A', { reading: 'outside', chain: [step('B', 'b'), step('C', 'c')] }],
    ['a concept is not its own parent', { headers: [H('A', 'a', 'a')], links: [L('a', 'x'), L('x', 'a')], wordKey: null }, 'A', { reading: 'under-none', chain: [] }],
    ['a superset two headers share makes both parents', { headers: [H('A', 'a', 'a'), H('H2', 'h two', 's'), H('H1', 'h one', 's')], links: [L('s', 'a')], wordKey: null }, 'A', { reading: 'outside', chain: [step('H1', 'h one')] }],
    ['two supersets: the parents of both', { headers: [H('W', 'word', 'w'), H('A', 'a', 'a1', 'a2'), H('T', 'b top', 't')], links: [L('t', 'a1'), L('w', 'a2')], wordKey: 'W' }, 'A', { reading: 'reaches-word', chain: [step('W', 'word')] }],
    ['no word key: a header named word is no stand-in', { headers: [H('W', 'word', 'w'), H('A', 'a', 'a')], links: [L('w', 'a')], wordKey: null }, 'A', { reading: 'outside', chain: [step('W', 'word')] }],
    ['no word key: the header named word reads under-none', { headers: [H('W', 'word', 'w')], links: [], wordKey: null }, 'W', { reading: 'under-none', chain: [] }],
  ];
  const x = inChild('lp12', `
    if (typeof P.placementOf !== 'function') return { missing: true };
    const cases = ${JSON.stringify(cases.map(([, graph, key]) => ({ graph, key })))};
    return { got: cases.map((c) => { try { return P.placementOf(c.key, c.graph); } catch (e) { return { threw: String(e && e.message || e) }; } }) };
  `);
  assert(!x.missing, `_conceptParts.js exports placementOf(key, graph), a pure function (${ADR} Implementation notes, Server)`);
  const wrong = [];
  cases.forEach(([what, , , want], i) => { if (!same(readChain(x.got[i]), want)) wrong.push(`${what}: want ${said(want)}, got ${show(x.got[i])}`); });
  assert(wrong.length === 0, `placementOf follows ${ADR} Decision 2's chain rule (plan LP12): ${wrong.join('; ')}`);
});

test('LP13: one source: list-concepts.js takes placementGraph and placementOf from ./_conceptParts and headersByKey from ./_concepts', () => {
  assert(fs.existsSync(DECL), 'src/operations/catalog/graph/list-concepts.js exists (story #1)');
  const code = codeOf(fs.readFileSync(DECL, 'utf8'));
  assert(takes(code, './_conceptParts', ['placementGraph']) && takes(code, './_conceptParts', ['placementOf']), `list-concepts.js takes placementGraph and placementOf from ./_conceptParts (${ADR} Implementation notes, Server)`);
  assert(takes(code, './_concepts', ['headersByKey']), `list-concepts.js takes each row's description from _concepts.js's headersByKey, so it follows the rule graph describe-concept follows (${ADR} Decision 1, "A row's description")`);
});

test('LP14: the declaration\'s summary and description say every concept header, and name placement, its five readings and the list `chain`', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    process.stdout.write('RESULT:' + JSON.stringify({ summary: d.summary, description: d.description }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-placement-words-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-300)}`);
  const all = `${x.summary || ''} ${x.description || ''}`;
  assert(/every concept header/i.test(all), `the summary or description says the read answers every concept header (${ADR} Implementation notes: "The summary and description say every concept header"); got ${show(all.slice(0, 300))}`);
  assert(!/A header with no superset is no row/.test(all), `the description no longer says a header with no superset is no row; got ${show(all.slice(0, 300))}`);
  for (const w of ['placement', ...READINGS]) assert(all.includes(w), `the description names ${w} (${ADR} Implementation notes); got ${show(all.slice(0, 300))}`);
  assert(all.includes('`chain`'), `the description names the list \`chain\` in backticks, as each list in an answer is named (${ADR} Implementation notes); got ${show(all.slice(0, 300))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
