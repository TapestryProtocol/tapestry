'use strict';
/**
 * The Tapestries pages read the instance's concepts from the graph: the pages' pure code and their wiring.
 *   Story: engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0113-tapestries-pages-read-the-graph.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.test-plan.md
 *
 * Stack-free. ui/src/pages/tapestries/conceptOptions.mjs, tapestryDraft.mjs and tapestryRows.mjs are loaded by dynamic
 * import(). The harness has no DOM, so the hooks and pages are checked as text, as the older Tapestries suites check them.
 * FX is tests/brainstorm/fixtures/tapestries-seeded.json, which test/operations/tapestries-routes-read-graph.test.js
 * (TR15) pins to the real handlers' answers over a graph seed-firmware filled alone.
 *
 *   P1 to P9   conceptOptions.mjs: the picker's options from the graph's headers alone, and the import lookup by address
 *              (AC1, AC2, AC5, AC7)
 *   P10 to P12 the tapestry concept's address is given to the pages, never built by them (AC13)
 *   S1 to S9   the hooks, the clients, the routes and the pages' words (AC1, AC4, AC5, AC8, AC12 to AC14)
 *   Review round 1: P13 the mark must be true, the first header at a handle wins, an array is no graph block (finding
 *   7, U2, U3, U5); P14 addressChunks leaves out an address over 512 characters and keeps each request under the
 *   length budget (finding 5); P15 fetchNodeJson over 51 imports, an address with & in it and one over 512 characters,
 *   with a stand-in fetch (findings 5 and 6, V17, V18); S10 with the graph down the directory lists the own Tapestries
 *   from the relay, at the address the failed answer gave (finding 1)
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const S = require('./helpers/graphOpsSuite');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('tapestries-pages-read-graph (graph-operations-first-slice #113)');

const PAGES = path.join(ROOT, 'ui/src/pages/tapestries');
const OPTIONS_MJS = path.join(PAGES, 'conceptOptions.mjs');
const DRAFT_MJS = path.join(PAGES, 'tapestryDraft.mjs');
const ROWS_MJS = path.join(PAGES, 'tapestryRows.mjs');
const USE_OPTIONS = path.join(PAGES, 'useConceptOptions.js');
const USE_GRAPH = path.join(PAGES, 'useTapestryGraph.js');
const USE_CONCEPT = path.join(PAGES, 'useTapestryConcept.js');
const USE_CREATE = path.join(PAGES, 'useCreateTapestry.js');
const DETAIL = path.join(PAGES, 'TapestryDetail.jsx');
const INDEX = path.join(PAGES, 'Index.jsx');
const NEW = path.join(PAGES, 'NewTapestry.jsx');
const NODE_JSON_CLIENT = path.join(ROOT, 'ui/src/api/nodeJson.js');
const CONCEPT_CLIENT = path.join(ROOT, 'ui/src/api/firmwareConcept.js');
const CG_INDEX = path.join(ROOT, 'src/api/concept-graph/index.js');
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');
const OPENAPI = path.join(ROOT, 'src/api/openapi.yaml');
const OPENAPI_GAPS = path.join(ROOT, 'test/fixtures/openapi-known-gaps.json');
const BIBLE = path.join(ROOT, 'BIBLE.md');
const FIXTURE = path.join(ROOT, 'tests/brainstorm/fixtures/tapestries-seeded.json');

const TA = S.TA;
const OTHER = 'ee'.repeat(32);
const MOVED = `39998:${OTHER}:tapestry-moved`;
const OPTION_FIELDS = ['handle', 'shortSlug', 'conceptGraphSlug', 'descriptiveSlug', 'name', 'searchText'];
const NOT_INSTALLED_INDEX = 'The tapestry concept is not installed on this instance, so it has no Tapestries of its own.';
const NOT_INSTALLED_NEW = "The tapestry concept is not installed on this instance, so a Tapestry can't be made here.";
const CONCEPT_FAILED = 'Could not read the tapestry concept:';
const GRAPH_FAILED = "The graph couldn't be read, so this page shows what the relay holds.";
const RELAY_LISTED = "The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept.";

const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
const code = (p) => S.stripComments(read(p));
const same = (a, b) => show(a) === show(b);

let FX_CACHE = null;
function FX() {
  if (FX_CACHE) return FX_CACHE;
  assert(fs.existsSync(FIXTURE), `${path.relative(ROOT, FIXTURE)} does not exist: run test/operations/tapestries-routes-read-graph.test.js with UPDATE_FIXTURES=1`);
  FX_CACHE = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  assert(FX_CACHE.ta === TA, `the fixture's ta is the suites' TA; got ${show(FX_CACHE.ta)}`);
  return FX_CACHE;
}

const mods = {};
async function load(file) {
  if (!mods[file]) mods[file] = await import(pathToFileURL(file).href);
  return mods[file];
}
async function options() {
  const m = await load(OPTIONS_MJS);
  for (const fn of ['optionFromHeader', 'conceptOptionsFromHeaders', 'importGraphsFromNodeJson', 'addressChunks']) {
    assert(typeof m[fn] === 'function', `conceptOptions.mjs exports ${fn} (ADR 0113 Decisions 2 and 5); exports found: ${show(Object.keys(m))}`);
  }
  return m;
}

/** A concept header's JSON, as the graph holds it. */
function headerJson(slug, singular) {
  return {
    word: { slug: `concept-header-for-the-concept-of-${slug}s`, name: `concept header for the concept of ${singular}s` },
    conceptHeader: { oNames: { singular, plural: `${singular}s` }, oSlugs: { singular: slug, plural: `${slug}s` } },
  };
}
const own = (slug, singular = slug, ta = TA) => ({ handle: `39998:${ta}:${slug}`, name: singular, json: headerJson(slug, singular), own: true });

// ── P-class: conceptOptions.mjs (AC1, AC2, AC5, AC7) ──

test('P1 [AC1]: conceptOptions.mjs exports the four builders, and none of the three it drops', async () => {
  const m = await options();
  for (const gone of ['optionFromEvent', 'mergeConceptOptions', 'importGraphsFromCoreNodes']) {
    assert(!(gone in m), `conceptOptions.mjs no longer exports ${gone}`);
  }
});

test('P2 [AC1, AC13]: one option per handle the server marks own, sorted by name; the mark decides, not the handle\'s author', async () => {
  const { conceptOptionsFromHeaders } = await options();
  const out = conceptOptionsFromHeaders({
    graphHeaders: [own('cow'), own('ant'), own('bee'), own('ant'), { ...own('fox'), own: false }, (() => { const h = own('gnu'); delete h.own; return h; })()],
    taPubkey: TA,
  });
  assert(same(out.map((o) => o.name), ['ant', 'bee', 'cow']), `ant, bee, cow; got ${show(out.map((o) => o.name))}`);
  for (const o of out) assert(same(Object.keys(o).sort(), [...OPTION_FIELDS].sort()), `the six keys; got ${show(Object.keys(o))}`);
  for (const ta of [TA, OTHER, undefined]) {
    const marked = conceptOptionsFromHeaders({ graphHeaders: [own('yak', 'yak', OTHER), { ...own('emu'), own: false }], taPubkey: ta });
    assert(same(marked.map((o) => o.handle), [`39998:${OTHER}:yak`]), `taPubkey ${show(ta)}: the yak marked own is offered and the emu marked not is left out; got ${show(marked.map((o) => o.handle))}`);
  }
});

test('P3 [AC1]: a relay source is ignored', async () => {
  const { conceptOptionsFromHeaders } = await options();
  const cow = { id: 'e'.repeat(64), pubkey: TA, kind: 39998, created_at: 1, tags: [['d', 'cow'], ['json', JSON.stringify(headerJson('cow', 'cow'))]], content: '', sig: '0'.repeat(128) };
  const out = conceptOptionsFromHeaders({ graphHeaders: [own('dog')], relayEvents: [cow], taPubkey: TA });
  assert(same(out.map((o) => o.name), ['dog']), `only dog; got ${show(out.map((o) => o.name))}`);
});

test('P4 [AC1]: missing or malformed input answers []; a header with no JSON is offered under its d-tag; a number name becomes a string', async () => {
  const { conceptOptionsFromHeaders } = await options();
  for (const arg of [undefined, {}, { graphHeaders: undefined }, { graphHeaders: [null, 5, { own: true }] }]) {
    const out = conceptOptionsFromHeaders(arg);
    assert(Array.isArray(out) && out.length === 0, `${show(arg)} answers []; got ${show(out)}`);
  }
  const out = conceptOptionsFromHeaders({
    graphHeaders: [
      { handle: `39998:${TA}:bare`, name: 'bare', json: null, own: true },
      { handle: `39998:${TA}:odd`, name: 'odd', json: { conceptHeader: { oNames: { singular: 7 } } }, own: true },
    ],
  });
  const bare = out.find((o) => o.shortSlug === 'bare');
  const odd = out.find((o) => o.shortSlug === 'odd');
  assert(bare && bare.name === 'bare', `the bare header is offered under its d-tag; got ${show(bare)}`);
  assert(odd && typeof odd.name === 'string' && odd.name, `the odd header has a string name; got ${show(odd)}`);
});

test('P5 [AC2]: over the seeded fixture, dog and word are offered, and a Tapestry of them imports the addresses the graph answers', async () => {
  const fx = FX();
  const { conceptOptionsFromHeaders } = await options();
  const { buildTapestryDraft } = await load(DRAFT_MJS);
  const out = conceptOptionsFromHeaders({ graphHeaders: fx.seeded.conceptHeaders.headers });
  const dog = out.find((o) => o.handle === `39998:${TA}:dog`);
  const word = out.find((o) => o.handle === `39998:${TA}:word`);
  assert(dog && dog.name === 'dog' && dog.conceptGraphSlug === 'dog' && dog.descriptiveSlug === 'concept-header-for-the-concept-of-dogs', `dog's option; got ${show(dog)}`);
  assert(word, 'word is offered');
  const draft = buildTapestryDraft({ title: 'Seeded', members: [word, dog], taPubkey: TA, tapestryConcept: fx.seeded.tapestryConcept.address, dTagSuffix: 'p5p5p5p5' });
  const fromGraph = fx.seeded.nodeJson.nodes.map((n) => n.uuid);
  assert(same(draft.graph.imports.map((i) => i.uuid).sort(), [...fromGraph].sort()), `the draft imports the fixture's addresses; got ${show(draft.graph.imports.map((i) => i.uuid))}`);
  for (const n of fx.seeded.nodeJson.nodes) assert(n.json && n.json.graph, `the graph answers ${n.uuid} with a graph block`);
});

test('P6 [AC7]: over the kernel fixture, one option per header, each named by its d-tag; over the empty fixture none', async () => {
  const fx = FX();
  const { conceptOptionsFromHeaders } = await options();
  const k = conceptOptionsFromHeaders({ graphHeaders: fx.kernel.conceptHeaders.headers });
  const n = fx.kernel.conceptHeaders.headers.length;
  assert(n > 0 && k.length === n && k.every((o) => o.name === o.shortSlug), `${n} options named by d-tag; got ${show(k.map((o) => [o.name, o.shortSlug]))}`);
  const e = conceptOptionsFromHeaders({ graphHeaders: fx.empty.conceptHeaders.headers });
  assert(same(e, []), `none; got ${show(e)}`);
});

test('P7 [AC5]: importGraphsFromNodeJson maps an address to its graph block, and skips the rest', async () => {
  const { importGraphsFromNodeJson } = await options();
  const graph = { nodes: [] };
  const m = importGraphsFromNodeJson([
    { uuid: 'a', json: { graph } }, { uuid: 'b', json: null }, { uuid: 'c', json: { word: {} } },
    { uuid: 'd', json: { graph: 'text' } }, { uuid: 7, json: { graph: {} } }, null,
  ]);
  assert(m instanceof Map && m.size === 1 && m.get('a') === graph, `one key, a, holding its graph; got ${show(m instanceof Map ? [...m.keys()] : m)}`);
  for (const x of [undefined, {}, 'text']) {
    const e = importGraphsFromNodeJson(x);
    assert(e instanceof Map && e.size === 0, `${show(x)} answers an empty Map`);
  }
});

test('P8 [AC5]: over the fixtures, the seeded node-json answer maps both addresses, and the empty one none', async () => {
  const fx = FX();
  const { importGraphsFromNodeJson } = await options();
  const s = importGraphsFromNodeJson(fx.seeded.nodeJson.nodes);
  assert(same([...s.keys()].sort(), fx.seeded.nodeJson.nodes.map((n) => n.uuid).sort()), `both addresses; got ${show([...s.keys()])}`);
  assert(importGraphsFromNodeJson(fx.empty.nodeJson.nodes).size === 0, 'the empty answer maps none');
});

test('P9 [AC5]: addressChunks: distinct strings in order, fifty a chunk by default', async () => {
  const { addressChunks } = await options();
  const list = Array.from({ length: 120 }, (_, i) => `a${i}`);
  const c = addressChunks(list);
  assert(same(c.map((x) => x.length), [50, 50, 20]) && same(c.flat(), list), `50, 50, 20 in order; got ${show(c.map((x) => x.length))}`);
  const d = addressChunks(['a', 'b', 'a', 7, '', null, 'c']);
  assert(same(d, [['a', 'b', 'c']]), `duplicates, non-strings and empties dropped; got ${show(d)}`);
  assert(same(addressChunks([], 50), []) && same(addressChunks(undefined), []), 'no addresses answers []');
  assert(addressChunks(list, 20).every((x) => x.length <= 20) && addressChunks(list, 20).length === 6, 'size 20 gives chunks of at most 20');
});

test('P13 [AC1, AC5; review finding 7, U2, U3, U5]: own must be true; the first header at a handle wins; a graph block that is an array is none', async () => {
  const { conceptOptionsFromHeaders, importGraphsFromNodeJson } = await options();
  const out = conceptOptionsFromHeaders({
    graphHeaders: [{ ...own('elk'), own: 'yes' }, { ...own('emu'), own: 1 }, own('owl', 'owl first'), own('owl', 'owl second')],
  });
  assert(same(out.map((o) => o.name), ['owl first']), `only the first owl: 'yes' and 1 are not true; got ${show(out.map((o) => o.name))}`);
  const m = importGraphsFromNodeJson([{ uuid: 'a', json: { graph: [] } }, { uuid: 'b', json: { graph: [{ nodes: [] }] } }]);
  assert(m.size === 0, `a graph block that is an array is skipped; got ${show([...m.keys()])}`);
});

test('P14 [AC5; review finding 5]: addressChunks leaves out an address over 512 characters, and cuts each chunk to the request budget', async () => {
  const m = await options();
  assert(m.ADDRESS_MAX_LENGTH === 512, `ADDRESS_MAX_LENGTH is 512; got ${show(m.ADDRESS_MAX_LENGTH)}`);
  assert(Number.isInteger(m.NODE_JSON_QUERY_MAX) && m.NODE_JSON_QUERY_MAX > 0 && m.NODE_JSON_QUERY_MAX <= 7168,
    `NODE_JSON_QUERY_MAX leaves the request line under nginx's 8 KB; got ${show(m.NODE_JSON_QUERY_MAX)}`);
  assert(typeof m.overLongAddresses === 'function', 'conceptOptions.mjs exports overLongAddresses');
  const long = 'x'.repeat(513);
  const edge = `39999:${TA}:${'e'.repeat(512 - 71)}`;
  assert(edge.length === 512, 'guard: the edge address is 512 characters');
  const c = m.addressChunks(['a', long, edge, 'b']);
  assert(same(c.flat(), ['a', edge, 'b']), `the 513 is left out, the 512 kept; got ${show(c.flat().map((x) => x.length))}`);
  assert(same(m.overLongAddresses(['a', long, long, edge, 7]), [long]), 'overLongAddresses names the 513 once');
  const big = Array.from({ length: 50 }, (_, i) => `39999:${TA}:${String(i).padStart(3, '0')}${'&'.repeat(400)}`);
  const chunks = m.addressChunks(big);
  const query = (chunk) => chunk.map((a) => `uuid=${encodeURIComponent(a)}`).join('&');
  assert(chunks.length > 1 && same(chunks.flat(), big), `50 long addresses take several chunks, all kept in order; got ${chunks.length}`);
  for (const ch of chunks) {
    assert(ch.length <= 50 && query(ch).length <= m.NODE_JSON_QUERY_MAX, `each chunk's query is within ${m.NODE_JSON_QUERY_MAX}; got ${query(ch).length} for ${ch.length}`);
  }
});

test('P15 [AC5, AC8; review findings 5 and 6, V17, V18]: fetchNodeJson asks for every import, an & kept, the 513 left out and warned, no answer lost', async () => {
  const client = await import(pathToFileURL(NODE_JSON_CLIENT).href);
  const urls = [];
  const realFetch = globalThis.fetch;
  const realWarn = console.warn;
  const warned = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    const asked = new URL(String(url), 'http://origin').searchParams.getAll('uuid');
    const nodes = [...new Set(asked)].map((uuid) => ({ uuid, json: { graph: { nodes: [{ slug: uuid }] } } }));
    return { ok: true, status: 200, json: async () => ({ success: true, count: nodes.length, nodes }) };
  };
  console.warn = (...a) => warned.push(a.join(' '));
  try {
    const amp = `39999:${OTHER}:cats&dogs-concept-graph`;
    const long = `39999:${TA}:${'z'.repeat(600)}`;
    const list = [...Array.from({ length: 51 }, (_, i) => `39999:${TA}:p15-${i}-concept-graph`), amp, long];
    const nodes = await client.fetchNodeJson(list);
    const got = nodes.map((n) => n.uuid);
    assert(same([...got].sort(), [...list.slice(0, 52)].sort()), `every import but the 513 is answered, & intact; got ${got.length}: ${show(got.filter((u) => !list.includes(u)))}`);
    assert(urls.length >= 2, `more than one request for 52 addresses; got ${urls.length}`);
    const sent = urls.flatMap((u) => new URL(u, 'http://origin').searchParams.getAll('uuid'));
    assert(sent.includes(amp) && !sent.includes(long), 'the & address is sent whole; the over-long one is not sent');
    for (const u of urls) assert(u.startsWith('/api/concept-graph/node-json?') && u.length < 8192, `each request line is under 8 KB; got ${u.length}`);
    assert(warned.some((w) => w.includes('512')), `the left-out address is reported; got ${show(warned)}`);
  } finally {
    globalThis.fetch = realFetch;
    console.warn = realWarn;
  }
});

// ── P-class: the tapestry concept's address is given, never built (AC13) ──

const member = { handle: `39998:${TA}:dog`, shortSlug: 'dog', conceptGraphSlug: 'dog', descriptiveSlug: 'concept-header-for-the-concept-of-dogs', name: 'dog' };

test('P10 [AC13]: buildTapestryDraft writes the tapestry concept it is given as the z tag, and refuses with none', async () => {
  const { buildTapestryDraft } = await load(DRAFT_MJS);
  const d = buildTapestryDraft({ title: 'Moved', members: [member], taPubkey: TA, tapestryConcept: MOVED, dTagSuffix: 'p10p10p1' });
  const z = d.unsignedEvent.tags.filter((t) => t[0] === 'z');
  assert(same(z, [['z', MOVED]]), `the z tag is MOVED; got ${show(z)}`);
  assert(!JSON.stringify(d.unsignedEvent.tags).includes(`39998:${TA}:tapestry`), 'the tags do not hold the address the kernel rule would build');
  for (const tapestryConcept of [undefined, null, '']) {
    let msg = null;
    try { buildTapestryDraft({ title: 'Moved', members: [member], taPubkey: TA, tapestryConcept, dTagSuffix: 'p10p10p1' }); } catch (e) { msg = e.message; }
    assert(msg === "A tapestry needs the instance's tapestry concept.", `${show(tapestryConcept)}: throws the plain refusal; got ${show(msg)}`);
  }
});

test('P11 [AC13]: tapestryRows.mjs builds no concept address: heldTapestries drops the own concept it is given, by address', async () => {
  const rows = await load(ROWS_MJS);
  assert(!('tapestryConceptOf' in rows), 'tapestryRows.mjs no longer exports tapestryConceptOf');
  const row = (concept, d) => ({ uuid: `39999:${OTHER}:${d}`, author: OTHER, name: d, concept });
  const all = [row(`39998:${TA}:tapestry`, 'one'), row(`39998:${OTHER}:tapestry`, 'two'), row(MOVED, 'three')];
  const concepts = (held) => held.map((h) => h.concept).sort();
  const m = rows.heldTapestries(all, MOVED);
  assert(same(concepts(m), [`39998:${TA}:tapestry`, `39998:${OTHER}:tapestry`].sort()), `MOVED as own: the TA's and OTHER's rows kept, MOVED's dropped; got ${show(concepts(m))}`);
  const o = rows.heldTapestries(all, `39998:${OTHER}:tapestry`);
  assert(same(concepts(o), [`39998:${TA}:tapestry`]), `OTHER's concept as own: only the TA's row kept; got ${show(concepts(o))}`);
  // The row under MOVED is out with no own concept too: its address isn't a tapestry concept's shape, which
  // TAPESTRY_CONCEPT keeps (ADR 0113 Decision 13), so "keep all" is the two rows of that shape.
  for (const none of [null, '']) {
    const n = rows.heldTapestries(all, none);
    assert(same(concepts(n), [`39998:${TA}:tapestry`, `39998:${OTHER}:tapestry`].sort()), `${show(none)}: nothing dropped as own; got ${show(concepts(n))}`);
  }
});

test('P12 [AC13]: no file under ui/src/pages/tapestries/ builds a header address; the new client and hook hold no address', () => {
  for (const f of fs.readdirSync(PAGES)) {
    const c = code(path.join(PAGES, f));
    assert(!/`39998:\$\{/.test(c) && !/'39998:' \+/.test(c), `${f} builds no header address`);
  }
  for (const f of [CONCEPT_CLIENT, USE_CONCEPT]) {
    const t = read(f);
    assert(t, `${path.relative(ROOT, f)} exists`);
    assert(!/3999[89]/.test(t), `${path.relative(ROOT, f)} holds neither 39998 nor 39999`);
  }
});

// ── S-class: the wiring (AC1, AC4, AC5, AC8, AC12 to AC14) ──

test('S1 [AC1]: the picker hook reads the graph\'s headers alone, and keeps its catch and finally', () => {
  const t = read(USE_OPTIONS);
  assert(/fetchConceptHeaders/.test(t) && /conceptOptionsFromHeaders/.test(t), 'useConceptOptions.js calls fetchConceptHeaders and conceptOptionsFromHeaders');
  for (const gone of ['queryRelay', '39998', 'allSettled']) assert(!t.includes(gone), `useConceptOptions.js holds no ${gone}`);
  assert(!/['"]\.\.\/\.\.\/api\/relay['"]/.test(t), 'useConceptOptions.js does not import ../../api/relay');
  assert(/\bcatch\s*\(\s*\w+\s*\)\s*\{[^}]*setConceptsError\(/.test(t), 'a catch sets conceptsError');
  assert(/\bfinally\s*\{[^}]*setConceptsLoading\(false\)/.test(t), 'a finally clears conceptsLoading');
  assert(!/[0-9a-f]{64}/.test(t), 'no 64-character hex literal');
});

test('S2 [AC5, AC6]: the Tapestry\'s page resolves imports through node-json, and keeps the relay read for the rest', () => {
  const t = read(USE_GRAPH);
  assert(/fetchNodeJson/.test(t) && /importGraphsFromNodeJson/.test(t), 'useTapestryGraph.js calls fetchNodeJson and importGraphsFromNodeJson');
  assert(!/fetchConceptCoreNodes/.test(t) && !/importGraphsFromCoreNodes/.test(t), 'useTapestryGraph.js no longer reads members\' core nodes');
  assert((t.match(/readByUuid\(/g) || []).length >= 3, 'readByUuid( appears at its definition, the element\'s read and an import\'s read');
  assert(/composeGraph\(/.test(t), 'composeGraph is still called');
});

test('S3 [AC8]: a failed graph read is said on the Tapestry\'s page', () => {
  assert(/graphFailed/.test(read(USE_GRAPH)), 'useTapestryGraph.js holds graphFailed');
  const d = read(DETAIL);
  assert(d.includes(GRAPH_FAILED) && /graphFailed/.test(d), 'TapestryDetail.jsx holds the line and reads graphFailed');
});

test('S4 [AC5]: ui/src/api/nodeJson.js exports fetchNodeJson over the new route, in chunks', () => {
  const t = read(NODE_JSON_CLIENT);
  assert(t, 'ui/src/api/nodeJson.js exists');
  assert(/export\s+(async\s+)?function\s+fetchNodeJson\b/.test(t) && t.includes('/api/concept-graph/node-json') && /addressChunks/.test(t),
    'it exports fetchNodeJson, calls /api/concept-graph/node-json and uses addressChunks');
});

test('S5 [AC4]: the node-json route is registered, public, documented and in the BIBLE', () => {
  const idx = read(CG_INDEX);
  assert(/app\.get\(\s*['"]\/api\/concept-graph\/node-json['"]/.test(idx), 'src/api/concept-graph/index.js registers GET /api/concept-graph/node-json');
  assert(/require\(['"]\.\.\/\.\.\/lib\/nodeJson['"]\)/.test(idx) && /require\(['"]\.\.\/\.\.\/lib\/installedFirmware['"]\)/.test(idx), 'it requires ../../lib/nodeJson and ../../lib/installedFirmware');
  assert(/'GET \/api\/concept-graph\/node-json':\s*PUBLIC_READ/.test(read(ROUTE_ACCESS)), 'routeAccess.js makes it PUBLIC_READ');
  assert(/^\s{2}\/api\/concept-graph\/node-json:\s*$/m.test(read(OPENAPI)), 'openapi.yaml has the path');
  const gaps = JSON.parse(read(OPENAPI_GAPS) || '[]');
  assert(!gaps.some((g) => /node-json/.test(g)), 'openapi-known-gaps.json does not name it');
  assert(read(BIBLE).includes('/api/concept-graph/node-json'), 'BIBLE.md names it');
});

test('S6 [story, out of scope]: what the story leaves alone is still there', () => {
  assert(/fetchConceptCoreNodes\(/.test(read(DETAIL)), 'TapestryDetail.jsx still calls fetchConceptCoreNodes for a member\'s detail pane');
  const idx = read(INDEX);
  assert(/queryRelay\(/.test(idx) && /cypher\(HELD_TAPESTRIES_CYPHER/.test(idx), 'Index.jsx still calls queryRelay and cypher(HELD_TAPESTRIES_CYPHER');
  assert(/-concept-graph`/.test(read(DRAFT_MJS)), 'tapestryDraft.mjs still writes an import\'s address ending -concept-graph');
});

test('S7 [AC13]: conceptOptions.mjs holds neither 39998 nor taPubkey', () => {
  const t = read(OPTIONS_MJS);
  assert(!t.includes('39998') && !t.includes('taPubkey'), 'conceptOptions.mjs holds neither');
});

test('S8 [AC12, AC13]: the pages ask the server for the tapestry concept through one client and one hook', () => {
  const c = read(CONCEPT_CLIENT);
  assert(/export\s+(async\s+)?function\s+fetchFirmwareConcept\b/.test(c) && c.includes('/api/concept-graph/firmware-concept/'), 'ui/src/api/firmwareConcept.js exports fetchFirmwareConcept over the route');
  assert(/fetchFirmwareConcept\(/.test(read(USE_CONCEPT)), 'useTapestryConcept.js calls it');
  for (const f of [INDEX, USE_CREATE]) {
    const t = read(f);
    assert(/useTapestryConcept/.test(t) && !/tapestryConceptOf/.test(t), `${path.basename(f)} uses useTapestryConcept and not tapestryConceptOf`);
  }
  assert(/app\.get\(\s*['"]\/api\/concept-graph\/firmware-concept\/:slug['"]/.test(read(CG_INDEX)), 'the route is registered');
  assert(/'GET \/api\/concept-graph\/firmware-concept\/:slug':\s*PUBLIC_READ/.test(read(ROUTE_ACCESS)), 'it is PUBLIC_READ');
  assert(/^\s{2}\/api\/concept-graph\/firmware-concept\/\{slug\}:\s*$/m.test(read(OPENAPI)), 'openapi.yaml has the path');
  assert(read(BIBLE).includes('/api/concept-graph/firmware-concept/'), 'BIBLE.md names it');
});

test('S9 [AC14]: the pages say when the tapestry concept is not installed, and when it can\'t be read', () => {
  const i = read(INDEX);
  const n = read(NEW);
  assert(i.includes(NOT_INSTALLED_INDEX), 'Index.jsx holds its not-installed line');
  assert(n.includes(NOT_INSTALLED_NEW), 'NewTapestry.jsx holds its not-installed line');
  assert(i.includes(CONCEPT_FAILED) && n.includes(CONCEPT_FAILED), 'both hold the failed-read line');
});

test('S10 [AC14; review finding 1]: with the tapestry concept\'s read failed, the directory lists the own Tapestries from the relay at the address the answer gave, and says so', () => {
  const c = code(CONCEPT_CLIENT);
  assert(/\berr(or)?\.address\s*=/.test(c), 'the client carries the failed answer\'s address on its error');
  const h = code(USE_CONCEPT);
  assert(/relayAddress/.test(h), 'useTapestryConcept exposes relayAddress');
  const i = read(INDEX);
  assert(i.includes(RELAY_LISTED), 'Index.jsx holds the relay line');
  assert(/relayAddress/.test(code(INDEX)), 'Index.jsx scans by the relayAddress the hook gives');
  for (const f of [CONCEPT_CLIENT, USE_CONCEPT, INDEX]) assert(!/3999[89]:/.test(code(f)), `${path.basename(f)} builds no address`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
