/**
 * tapestries #9 — Tapestries under another author's tapestry concept, in View Tapestries.
 *
 * Story: engineering-team/stories/tapestries/9-tapestries-under-another-authors-concept.md
 * ADR:   engineering-team/decisions/tapestries/0009-the-graph-names-the-other-tapestries-it-holds.md
 *
 * View Tapestries lists the elements of this instance's own tapestry concept, read from the
 * relay. A tapestry made on another instance is an element of that instance's tapestry concept,
 * so once it is imported it has a page and no row. The ADR keeps the relay scan for the own
 * concept and adds one graph read: the kind-39999 nodes whose `z` tag names another author's
 * tapestry concept. Each one's record is then read from the relay by its address.
 *
 * This suite is the BINDING, stack-free gate (the Node runner). Test classes follow
 * test/graph-only-concepts-in-tapestries.test.js:
 *
 *   P-class (executed, stack-free) — the pure client module
 *     ui/src/pages/tapestries/tapestryRows.mjs, loaded by dynamic import(): the row a record
 *     makes, which graph rows count, the relay filters that fetch their records, and the merge.
 *
 *   S-class (source assertions, stack-free) — the list page is wired as the ADR says, and the
 *     BIBLE says what the directory reads. Source-level because the harness has no jsdom.
 *
 *   H-class (live sentinel) — the graph read answers through the public query route on a
 *     reachable stack. It SKIPS when no stack is reachable.
 *
 * The browser round-trip is tests/brainstorm/tapestries-under-another-concept.spec.js.
 *
 * P1–P10 and S1–S5 FAIL until the feature lands. H1 needs no new server code, so it passes on
 * any reachable stack and SKIPS without one.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');

const ROWS_MJS = path.join(ROOT, 'ui/src/pages/tapestries/tapestryRows.mjs'); // NEW pure module
const INDEX    = path.join(ROOT, 'ui/src/pages/tapestries/Index.jsx');
const BIBLE    = path.join(ROOT, 'BIBLE.md');
const QUERY_POST = path.join(ROOT, 'src/api/neo4j/queryPost.js');

const PORT = process.env.TAPESTRY_PORT || process.env.TAPESTRY_CONTAINER_PORT || '7778';
const BASE = process.env.TAPESTRY_BASE || `http://127.0.0.1:${PORT}`;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }
function short(x, n = 260) { const s = typeof x === 'string' ? x : JSON.stringify(x); return s == null ? String(s) : s.slice(0, n); }

/* ── Fixtures ─────────────────────────────────────────────────────────────── */

// Stand-in pubkeys. Never a real deployment's: the code under test takes the instance's as an argument.
const TA     = 'a'.repeat(64);   // this instance's assistant
const PEER   = 'b'.repeat(64);   // another instance's assistant: the author of its tapestry concept
const WRITER = 'c'.repeat(64);   // someone who published an element of the peer's tapestry concept

const OWN_CONCEPT  = `39998:${TA}:tapestry`;
const PEER_CONCEPT = `39998:${PEER}:tapestry`;

/** A kind-39999 tapestry record, as /api/strfry/scan returns it. */
function record({ pubkey = TA, dTag, concept = OWN_CONCEPT, title, description = '', withJson = true, createdAt = 1790000000 }) {
  const tags = [['d', dTag], ['name', title || dTag], ['z', concept]];
  if (withJson) {
    tags.push(['json', JSON.stringify({
      tapestry: { slug: dTag, title: title || dTag, description },
      graph: { graphType: 'tapestry', nodes: [], relationshipTypes: [], relationships: [], imports: [] },
    })]);
  }
  return { id: 'e'.repeat(64), pubkey, kind: 39999, created_at: createdAt, tags, content: '', sig: '0'.repeat(128) };
}

/** A row of the graph read: the RETURN aliases of HELD_TAPESTRIES_CYPHER. */
function graphRow({ author = PEER, dTag, name, concept = PEER_CONCEPT }) {
  return { uuid: `39999:${author}:${dTag}`, author, name: name === undefined ? dTag : name, concept };
}

const DOG = record({ dTag: 'tapestry-for-dog-ca3b675e', title: 'Tapestry for Dog', description: 'Dog and dog breed.' });
const KERNEL_ROW = graphRow({ dTag: 'the-kernel-64a5bd77', name: 'the kernel' });
const KERNEL = record({
  pubkey: PEER, dTag: 'the-kernel-64a5bd77', concept: PEER_CONCEPT,
  title: 'the kernel', description: 'Sixteen nodes and twenty-four triples.',
});

/* ── Loader ───────────────────────────────────────────────────────────────── */

// Re-aimed by graph-operations-first-slice #113 (ADR graph-operations-first-slice/0113 Decision 12): tapestryConceptOf is
// gone, and heldTapestries takes the own concept's address, which the server answers, in place of a key.
const EXPORTS = ['rowFromEvent', 'heldTapestries', 'recordFilters', 'mergeTapestryRows'];

let _rows;
async function loadRows() {
  if (_rows) return _rows;
  assert(fs.existsSync(ROWS_MJS),
    'ui/src/pages/tapestries/tapestryRows.mjs does not exist yet — the pure row builders ' +
    `(ADR tapestries/0009: ${EXPORTS.join(', ')}, HELD_TAPESTRIES_CYPHER) are not implemented.`);
  try { _rows = await import(pathToFileURL(ROWS_MJS).href); }
  catch (e) { throw new Error(`tapestryRows.mjs exists but failed to import (it must be React-free and DOM-free): ${e.message}`); }
  for (const fn of EXPORTS) {
    assert(typeof _rows[fn] === 'function',
      `tapestryRows.mjs does not export ${fn} (ADR tapestries/0009). Exports found: [${Object.keys(_rows).join(', ')}]`);
  }
  assert(typeof _rows.HELD_TAPESTRIES_CYPHER === 'string', 'tapestryRows.mjs does not export HELD_TAPESTRIES_CYPHER (ADR tapestries/0009).');
  return _rows;
}

/* ── P-class: the pure module ─────────────────────────────────────────────── */

test('P1 (AC4): a record of the own tapestry concept makes the row it made before', async () => {
  const { rowFromEvent } = await loadRows();
  const row = rowFromEvent(DOG);
  assert(row && row.uuid === `39999:${TA}:tapestry-for-dog-ca3b675e`, `uuid must be 39999:<pubkey>:<d-tag> (got ${short(row)}).`);
  assert(row.title === 'Tapestry for Dog' && row.description === 'Dog and dog breed.' && row.author === TA,
    `title, description and author come from the record as before (got ${short(row)}).`);
  assert(row.concept === OWN_CONCEPT, `the row names the concept its z tag names (got ${short(row.concept)}).`);
});

test('P2 (AC4): a record with no d tag makes no row; one with no JSON, or JSON that does not parse, falls back to its d tag', async () => {
  const { rowFromEvent } = await loadRows();
  assert(rowFromEvent({ pubkey: TA, kind: 39999, tags: [['z', OWN_CONCEPT]] }) === null, 'a record with no d tag has no address, so no row.');
  assert(rowFromEvent(null) === null && rowFromEvent(undefined) === null, 'no record, no row.');
  const bare = rowFromEvent(record({ dTag: 'tapestry-broken-00000000', withJson: false }));
  assert(bare && bare.title === 'tapestry-broken-00000000' && bare.description === '', `no json tag: the d tag is the title (got ${short(bare)}).`);
  const broken = rowFromEvent({ pubkey: TA, kind: 39999, tags: [['d', 'x-1'], ['json', '{not json']] });
  assert(broken && broken.title === 'x-1', `unparseable JSON: the d tag is the title (got ${short(broken)}).`);
});

test('P3 (AC1): a graph row under another author\'s tapestry concept is kept, with its address split', async () => {
  const { heldTapestries } = await loadRows();
  const held = heldTapestries([KERNEL_ROW], OWN_CONCEPT);
  assert(held.length === 1, `one graph row, one held tapestry (got ${short(held)}).`);
  const h = held[0];
  assert(h.uuid === KERNEL_ROW.uuid && h.author === PEER && h.dTag === 'the-kernel-64a5bd77' && h.name === 'the kernel' && h.concept === PEER_CONCEPT,
    `a held tapestry is { uuid, author, dTag, name, concept } (got ${short(h)}).`);
  const colon = heldTapestries([graphRow({ dTag: 'a:b:c' })], OWN_CONCEPT);
  assert(colon.length === 1 && colon[0].dTag === 'a:b:c', `a d tag may hold colons: split the address on its first two only (got ${short(colon)}).`);
});

test('P4 (AC1, AC6): only an element of some tapestry concept other than the instance\'s own counts', async () => {
  const { heldTapestries } = await loadRows();
  const rows = [
    graphRow({ author: TA, dTag: 'own-1', concept: OWN_CONCEPT }),                    // the own concept: the relay scan lists it
    graphRow({ dTag: 'near-1', concept: `39998:${PEER}:tapestry-protocol-rule` }),    // another concept whose slug starts the same
    graphRow({ dTag: 'near-2', concept: `39998:${PEER}:my:tapestry` }),               // a d tag that only ends in :tapestry
    graphRow({ dTag: 'near-3', concept: `39999:${PEER}:tapestry` }),                  // not a concept header's kind
    graphRow({ dTag: 'near-4', concept: `39998:${'B'.repeat(64)}:tapestry` }),        // not a lowercase hex pubkey
    graphRow({ dTag: 'near-5', concept: `39998:${'b'.repeat(63)}:tapestry` }),        // a short pubkey
    graphRow({ dTag: 'near-6', concept: null }),
    KERNEL_ROW,
  ];
  const held = heldTapestries(rows, OWN_CONCEPT);
  assert(held.length === 1 && held[0].uuid === KERNEL_ROW.uuid,
    `only 39998:<64 hex>:tapestry, and not the instance's own, counts (got ${short(held.map((h) => h.uuid))}).`);
});

test('P5: a graph row with no usable address is dropped, a uuid returned twice is one tapestry, and no rows is no tapestries', async () => {
  const { heldTapestries } = await loadRows();
  const rows = [
    { uuid: null, author: PEER, name: 'x', concept: PEER_CONCEPT },
    { uuid: 'f'.repeat(64), author: PEER, name: 'x', concept: PEER_CONCEPT },                    // keyed by id: no address
    { uuid: `39999:${PEER}:`, author: PEER, name: 'x', concept: PEER_CONCEPT },                  // no d tag
    { uuid: `30023:${PEER}:an-article`, author: PEER, name: 'x', concept: PEER_CONCEPT },        // not kind 39999
    KERNEL_ROW,
    { ...KERNEL_ROW, concept: `39998:${WRITER}:tapestry` },                                      // the same node under a second concept
  ];
  const held = heldTapestries(rows, OWN_CONCEPT);
  assert(held.length === 1 && held[0].concept === PEER_CONCEPT, `one entry per uuid, the first kept (got ${short(held)}).`);
  assert(held[0].author === PEER, 'the author is the pubkey in the address.');
  for (const empty of [undefined, null, []]) {
    assert(Array.isArray(heldTapestries(empty, OWN_CONCEPT)) && heldTapestries(empty, OWN_CONCEPT).length === 0, `heldTapestries(${empty}) must be [].`);
  }
});

test('P6 (AC2): the relay filters ask for the held records by address, a batch at a time', async () => {
  const { heldTapestries, recordFilters } = await loadRows();
  assert(recordFilters([]).length === 0, 'nothing held, nothing to ask the relay.');
  const held = heldTapestries([
    KERNEL_ROW,
    graphRow({ dTag: 'second-1' }),
    graphRow({ author: WRITER, dTag: 'third-1' }),
  ], OWN_CONCEPT);
  const [one, ...rest] = recordFilters(held);
  assert(rest.length === 0, `three addresses fit one filter (got ${rest.length + 1}).`);
  assert(JSON.stringify(one.kinds) === '[39999]', `the filter is for kind 39999 (got ${short(one)}).`);
  assert(one.authors.length === 2 && one.authors.includes(PEER) && one.authors.includes(WRITER), `each author once (got ${short(one.authors)}).`);
  assert(one['#d'].length === 3 && one['#d'].includes('the-kernel-64a5bd77'), `each d tag once (got ${short(one['#d'])}).`);
  assert(!('#z' in one), 'the records are asked for by address: the relay may not hold the concept header a z filter would need.');
  const many = heldTapestries(Array.from({ length: 45 }, (_, i) => graphRow({ dTag: `t-${i}` })), OWN_CONCEPT);
  const batches = recordFilters(many, 20);
  assert(batches.length === 3 && batches[0]['#d'].length === 20 && batches[2]['#d'].length === 5,
    `45 addresses in batches of 20 are three filters of 20, 20 and 5 (got ${short(batches.map((f) => f['#d'].length))}).`);
});

test('P7 (AC1, AC2, AC3): a held tapestry whose record the relay has is a row from that record, marked as another author\'s concept', async () => {
  const { heldTapestries, mergeTapestryRows } = await loadRows();
  const rows = mergeTapestryRows({ ownEvents: [DOG], held: heldTapestries([KERNEL_ROW], OWN_CONCEPT), heldEvents: [KERNEL] });
  assert(rows.length === 2, `the own tapestry and the held one (got ${short(rows.map((r) => r.title))}).`);
  const [dog, kernel] = rows;
  assert(dog.uuid === `39999:${TA}:tapestry-for-dog-ca3b675e` && dog.ownConcept === true && dog.inRelay === true,
    `own-concept rows come first and are marked so (got ${short(dog)}).`);
  assert(kernel.uuid === KERNEL_ROW.uuid && kernel.title === 'the kernel' && kernel.description === 'Sixteen nodes and twenty-four triples.',
    `the held tapestry's title and description come from its record (got ${short(kernel)}).`);
  assert(kernel.author === PEER && kernel.ownConcept === false && kernel.concept === PEER_CONCEPT && kernel.inRelay === true,
    `it is marked as under another author's tapestry concept, with a record in the relay (got ${short(kernel)}).`);
});

test('P8 (AC5): a held tapestry with no record in the relay is still a row, named from the graph and marked', async () => {
  const { heldTapestries, mergeTapestryRows } = await loadRows();
  const held = heldTapestries([KERNEL_ROW, graphRow({ dTag: 'unnamed-1', name: null })], OWN_CONCEPT);
  const rows = mergeTapestryRows({ ownEvents: [], held, heldEvents: [] });
  assert(rows.length === 2, `both held tapestries are listed (got ${short(rows)}).`);
  const kernel = rows.find((r) => r.uuid === KERNEL_ROW.uuid);
  assert(kernel.title === 'the kernel' && kernel.description === '' && kernel.inRelay === false && kernel.ownConcept === false,
    `no record: the graph's name is the title and the row says the relay lacks it (got ${short(kernel)}).`);
  const unnamed = rows.find((r) => r.uuid.endsWith(':unnamed-1'));
  assert(unnamed.title === 'unnamed-1', `no name in the graph either: the d tag is the title (got ${short(unnamed)}).`);
  const unknown = mergeTapestryRows({ ownEvents: [], held, heldEvents: null });
  assert(unknown.length === 2 && unknown.every((r) => r.inRelay === null),
    `when the record scan failed, whether the relay has a record is unknown, not false (got ${short(unknown.map((r) => r.inRelay))}).`);
});

test('P9 (AC2, AC4): the relay\'s answer is matched by address, the newest version wins, and a tapestry in both reads is one row', async () => {
  const { heldTapestries, mergeTapestryRows } = await loadRows();
  const held = heldTapestries([KERNEL_ROW, graphRow({ author: WRITER, dTag: 'third-1', name: 'third' })], OWN_CONCEPT);
  // authors × d tags also matches PEER:third-1, which the graph does not hold.
  const stray = record({ pubkey: PEER, dTag: 'third-1', concept: PEER_CONCEPT, title: 'not held' });
  const older = record({ pubkey: PEER, dTag: 'the-kernel-64a5bd77', concept: PEER_CONCEPT, title: 'older title', createdAt: 1780000000 });
  const rows = mergeTapestryRows({ ownEvents: [DOG], held, heldEvents: [older, stray, KERNEL] });
  assert(rows.length === 3 && !rows.some((r) => r.title === 'not held'),
    `a record at an address the graph does not hold is not a row (got ${short(rows.map((r) => r.title))}).`);
  assert(rows.find((r) => r.uuid === KERNEL_ROW.uuid).title === 'the kernel', 'of two versions at one address, the later created_at is used.');
  assert(rows.find((r) => r.uuid === `39999:${WRITER}:third-1`).inRelay === false, 'the stray record does not stand in for the held one.');
  // A node in both reads: listed once, as the own-concept scan gave it.
  const both = mergeTapestryRows({
    ownEvents: [DOG],
    held: [{ uuid: `39999:${TA}:tapestry-for-dog-ca3b675e`, author: TA, dTag: 'tapestry-for-dog-ca3b675e', name: 'x', concept: PEER_CONCEPT }],
    heldEvents: [],
  });
  assert(both.length === 1 && both[0].ownConcept === true && both[0].title === 'Tapestry for Dog',
    `one row per uuid, the own-concept row kept (got ${short(both)}).`);
  // Same own scan with nothing held: exactly the rows the page listed before.
  const before = mergeTapestryRows({ ownEvents: [DOG, record({ dTag: 'tapestry-broken-00000000', withJson: false })], held: [], heldEvents: [] });
  assert(before.length === 2 && before[0].title === 'Tapestry for Dog' && before[1].title === 'tapestry-broken-00000000',
    `with nothing held, the list is the own-concept scan in the relay's order (got ${short(before.map((r) => r.title))}).`);
  assert(mergeTapestryRows({}).length === 0, 'mergeTapestryRows({}) must be [].');
});

test('P10: the graph read is a plain read the public query route accepts, anchored on the kind index, with the own concept as a parameter', async () => {
  const { HELD_TAPESTRIES_CYPHER: q } = await loadRows();
  // The route's own guard, read from its source so this follows it.
  const m = safeRead(QUERY_POST).match(/const WRITE_KEYWORDS = (\/.+\/i);/);
  assert(m, 'src/api/neo4j/queryPost.js no longer declares WRITE_KEYWORDS — re-baseline.');
  const WRITE_KEYWORDS = new RegExp(m[1].slice(1, -2), 'i');
  assert(!WRITE_KEYWORDS.test(q), `the query text trips the public route's write guard (${q.match(WRITE_KEYWORDS)}), so a visitor would get 403.`);
  assert(/\(\w+:NostrEvent\)/.test(q) && /\.kind\s*=\s*39999/.test(q),
    'the read must start from NostrEvent nodes of kind 39999 (the nostrEvent_kind index), not from every tag node: tag values have no index.');
  assert(/\$ownConcept/.test(q) && !/[0-9a-f]{64}/.test(q), 'the instance\'s own concept is the $ownConcept parameter, never text in the query.');
  assert(/type\s*=\s*'z'|\{\s*type:\s*'z'\s*\}/.test(q) && /ENDS WITH ':tapestry'/.test(q) && /STARTS WITH '39998:'/.test(q),
    'the read keeps z tags that name a 39998:…:tapestry header.');
  for (const alias of ['uuid', 'author', 'name', 'concept']) {
    assert(new RegExp(`AS ${alias}\\b`).test(q), `the read must RETURN … AS ${alias} (heldTapestries reads that alias).`);
  }
});

/* ── S-class: wiring ──────────────────────────────────────────────────────── */

test('S1 (AC4): the list still scans the relay for the instance\'s own tapestry concept', () => {
  const src = safeRead(INDEX);
  assert(src, 'ui/src/pages/tapestries/Index.jsx missing — re-baseline.');
  assert(/queryRelay\(/.test(src) && /'#z'/.test(src) && /useTapestryConcept/.test(src),
    'Index.jsx must still read kind-39999 records z-tagged to the own tapestry concept from the relay (ADR tapestries/0001), at the address the server answers (ADR graph-operations-first-slice/0113 Decision 12).');
  assert(!/['"`][0-9a-f]{64}['"`]/.test(src) && !/39998/.test(src), 'no key literal, and no tapestry concept address built in the page.');
});

test('S2 (AC1): the list reads the graph for tapestries under another author\'s concept, through the existing public query route', () => {
  const src = safeRead(INDEX);
  assert(/from '..\/..\/api\/cypher'/.test(src) && /cypher\(\s*HELD_TAPESTRIES_CYPHER\s*,\s*\{\s*ownConcept/.test(src),
    'Index.jsx must run HELD_TAPESTRIES_CYPHER through cypher() with { ownConcept } as its parameter (no new backend: epic guardrail).');
  assert(/heldTapestries\(/.test(src) && /recordFilters\(/.test(src) && /mergeTapestryRows\(/.test(src) && /tapestryRows\.mjs/.test(src),
    'the rows must come from heldTapestries, recordFilters and mergeTapestryRows in tapestryRows.mjs — the tested functions, not a second copy in the page.');
});

test('S3 (AC6): the two reads settle on their own, and a failed graph read is said on the page', () => {
  const src = safeRead(INDEX);
  assert(/allSettled/.test(src), 'the relay scan and the graph read must settle independently (Promise.allSettled): a failed graph read must leave the own tapestries listed.');
  assert(/graphFailed/.test(src) && /couldn't be read/.test(src),
    'when the graph read fails the page must say so (OPEN.md #138 is what a silent degrade costs).');
});

test('S4 (AC3, AC5): the table marks whose tapestry concept a row is under, and a row with no record in the relay', () => {
  const src = safeRead(INDEX);
  assert(/label:\s*'Tapestry concept'/.test(src), 'Index.jsx has no "Tapestry concept" column.');
  assert(/This instance's/.test(src) && /Another author's/.test(src), 'the column must say "This instance\'s" or "Another author\'s".');
  assert(/inRelay === false/.test(src) && /No record in this relay/.test(src),
    'a row whose record the relay lacks must say so: its page reads the relay and cannot open.');
});

test('S5: BIBLE.md says what the directory reads now', () => {
  const src = safeRead(BIBLE);
  assert(/ADR tapestries\/0009/.test(src), 'BIBLE.md does not cite ADR tapestries/0009 where it describes what the Tapestries UI reads (§6, Graph-embedding convention).');
  assert(/another author's tapestry concept/.test(src), 'BIBLE.md does not say the directory also lists tapestries under another author\'s tapestry concept.');
});

/* ── H-class: live sentinel ───────────────────────────────────────────────── */

test('H1 (live): the graph read answers through POST /api/neo4j/query as a public read', async () => {
  const { HELD_TAPESTRIES_CYPHER, heldTapestries } = await loadRows();
  let res;
  try {
    res = await fetch(`${BASE}/api/neo4j/query`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cypher: HELD_TAPESTRIES_CYPHER, params: { ownConcept: `39998:${TA}:tapestry` } }),
      signal: AbortSignal.timeout(8000),
    });
  } catch { return 'SKIP'; }                     // no stack reachable
  const ct = res.headers.get('content-type') || '';
  if (!/json/.test(ct)) return 'SKIP';           // something other than the API answered
  const data = await res.json();
  assert(res.status === 200 && data.success === true && Array.isArray(data.data),
    `a visitor's read must be answered with { success:true, data[] } (status ${res.status}, got ${short(data)}).`);
  // Whatever the stack holds, every row must be one heldTapestries can judge.
  for (const row of data.data) {
    assert('uuid' in row && 'author' in row && 'name' in row && 'concept' in row, `each row must carry uuid, author, name and concept (got ${short(row)}).`);
  }
  heldTapestries(data.data, OWN_CONCEPT);
});

/* ── Run ──────────────────────────────────────────────────────────────────── */

async function run() {
  console.log('\n--- tapestries-under-another-concept tests (epic tapestries, Story 9) ---');
  let pass = 0, fail = 0, skipped = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      const r = await fn();
      if (r === 'SKIP') { console.log(`  SKIP  ${name}`); skipped++; }
      else { console.log(`  PASS  ${name}`); pass++; }
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`\ntapestries-under-another-concept: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
