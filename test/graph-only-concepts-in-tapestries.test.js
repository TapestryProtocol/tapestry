/**
 * tapestries #8 — Graph-only concepts in tapestries.
 *
 * Story: engineering-team/stories/tapestries/8-graph-only-concepts-in-tapestries.md
 * ADR:   engineering-team/decisions/tapestries/0008-graph-first-concept-reads.md
 *
 * A concept the graph holds with no event behind it could not be picked for a tapestry, and
 * would have shown as a bare node if it could: the picker and the page's import lookup read
 * the relay alone. The ADR moves both reads to the graph first, with the relay kept for what
 * the graph does not hold.
 *
 * This suite is the BINDING, stack-free gate (the Node runner). Test classes follow
 * test/tapestry-per-concept-detail-views.test.js:
 *
 *   U-class (executed, stack-free) — the CommonJS server read src/lib/conceptHeaders.js,
 *     required directly with runCypher + resolveValue INJECTED: every concept header comes
 *     back as { handle, name, json }, the JSON read inline or through the LMDB store.
 *
 *   P-class (executed, stack-free) — the pure client module
 *     ui/src/pages/tapestries/conceptOptions.mjs, loaded by dynamic import(): one option per
 *     concept from either source, the graph's copy winning, relay-only headers kept, another
 *     key's concepts left out; and the map from a member's core nodes to its import's graph.
 *     P9–P11 carry a graph-only option through the EXISTING draft builders in
 *     tapestryDraft.mjs, which this story must not need to change.
 *
 *   S-class (source assertions, stack-free) — the route, the client fetch, and the two hooks
 *     are wired as the ADR says. Source-level because the harness has no jsdom.
 *
 *   H-class (live sentinel) — the new read answers on a stack that serves this code. It SKIPS
 *     when no stack is reachable or the route is absent: the local Docker stack serves the
 *     main checkout, not this worktree, so it binds on staging once the code is deployed.
 *
 * The browser round-trip (AC1–AC4, AC6 from the outside) is
 * tests/brainstorm/tapestry-graph-only-concepts.spec.js.
 *
 * U1–U5, P1–P11 and S1–S7 FAIL until the feature lands. H1 SKIPS until a stack serves it.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');

// Server
const HEADERS_LIB = path.join(ROOT, 'src/lib/conceptHeaders.js');          // NEW
const CG_INDEX    = path.join(ROOT, 'src/api/concept-graph/index.js');     // + GET /concept-headers
const BIBLE       = path.join(ROOT, 'BIBLE.md');
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');
const OPENAPI      = path.join(ROOT, 'src/api/openapi.yaml');
const OPENAPI_GAPS = path.join(ROOT, 'test/fixtures/openapi-known-gaps.json');
// Client
const CLIENT      = path.join(ROOT, 'ui/src/api/conceptHeaders.js');       // NEW: fetchConceptHeaders
const OPTIONS_MJS = path.join(ROOT, 'ui/src/pages/tapestries/conceptOptions.mjs'); // NEW pure module
const DRAFT_MJS   = path.join(ROOT, 'ui/src/pages/tapestries/tapestryDraft.mjs');  // existing, untouched
const USE_OPTIONS = path.join(ROOT, 'ui/src/pages/tapestries/useConceptOptions.js');
const USE_GRAPH   = path.join(ROOT, 'ui/src/pages/tapestries/useTapestryGraph.js');

const PORT = process.env.TAPESTRY_PORT || process.env.TAPESTRY_CONTAINER_PORT || '7778';
const BASE = process.env.TAPESTRY_BASE || `http://127.0.0.1:${PORT}`;

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }
function short(x, n = 260) { const s = typeof x === 'string' ? x : JSON.stringify(x); return s == null ? String(s) : s.slice(0, n); }

/* ── Fixtures ─────────────────────────────────────────────────────────────── */

// Stand-in pubkeys. Never a real deployment's TA: the code under test takes it as an argument.
const TA    = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);

/** A concept header's JSON in the shape the graph and the relay both carry. */
function headerJson(slug, singular, plural, { description, key, title, label } = {}) {
  return {
    word: {
      slug: `concept-header-for-the-concept-of-${slug}s`,
      name: `concept header for the concept of ${plural}`,
      wordTypes: ['word', 'conceptHeader'],
    },
    conceptHeader: {
      description: description || `The concept of ${plural}.`,
      oNames:  { singular, plural },
      oSlugs:  { singular: slug, plural: `${slug}s` },
      oKeys:   { singular: key || slug, plural: `${key || slug}s` },
      oTitles: { singular: title || singular, plural: `${title || singular}s` },
      oLabels: { singular: label || singular, plural: `${label || singular}s` },
    },
  };
}

// The concept from the story: in the graph, no event anywhere.
const RULE_JSON = headerJson('tapestry-protocol-rule', 'tapestry protocol rule', 'tapestry protocol rules', {
  description: 'A rule of the tapestry protocol: one of the set of rules that an entity implements.',
  key: 'tapestryProtocolRule', title: 'Tapestry Protocol Rule', label: 'TapestryProtocolRule',
});
const RULE_HANDLE = `39998:${TA}:tapestry-protocol-rule`;
const RULE_CG_UUID = `39999:${TA}:tapestry-protocol-rule-concept-graph`;

const DOG_JSON = headerJson('dog', 'dog', 'dogs');
const DOG_HANDLE = `39998:${TA}:dog`;
const COW_JSON = headerJson('cow', 'cow', 'cows');

/** A kind-39998 concept-header event, as /api/strfry/scan returns it. */
function headerEvent(pubkey, dTag, json) {
  return {
    id: 'e'.repeat(64), pubkey, kind: 39998, created_at: 1790000000,
    tags: [['d', dTag], ['json', JSON.stringify(json)]], content: '', sig: '0'.repeat(128),
  };
}

/** A concept-graph `graph` block that lists the header under its word.slug (the live shape). */
function conceptGraphBlock(handle, wordSlug) {
  const dTag = handle.split(':').slice(2).join(':');
  const pubkey = handle.split(':')[1];
  return {
    nodes: [
      { slug: wordSlug, uuid: handle },
      { slug: wordSlug.replace('concept-header-for', 'superset-for'), uuid: `39999:${pubkey}:${dTag}-superset` },
    ],
    relationshipTypes: [{ slug: 'IS_THE_CONCEPT_FOR', uuid: '' }],
    relationships: [{
      nodeFrom: { slug: wordSlug }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' },
      nodeTo: { slug: wordSlug.replace('concept-header-for', 'superset-for') },
    }],
    imports: [],
  };
}

/** What GET /api/concept-graph/node/:handle/core-nodes answers for a found concept. */
function coreNodesResult(handle, wordSlug, cgUuid) {
  return {
    found: true,
    nodes: {
      header: { uuid: handle, name: 'x', json: {} },
      conceptGraph: { uuid: cgUuid, name: 'cg', json: { graph: conceptGraphBlock(handle, wordSlug) } },
    },
  };
}

/* ── Loaders ──────────────────────────────────────────────────────────────── */

function loadHeadersLib() {
  assert(fs.existsSync(HEADERS_LIB),
    'src/lib/conceptHeaders.js does not exist yet — the graph read of every concept header ' +
    '(ADR tapestries/0008, Implementation notes: CONCEPT_HEADERS_CYPHER, shapeConceptHeaders, listConceptHeaders) is not implemented.');
  delete require.cache[require.resolve(HEADERS_LIB)];
  try { return require(HEADERS_LIB); }
  catch (e) { throw new Error(`src/lib/conceptHeaders.js exists but failed to require (it must load stack-free — lazy-require the driver and the resolver): ${e.message}`); }
}

let _options;
async function loadOptions() {
  if (_options) return _options;
  assert(fs.existsSync(OPTIONS_MJS),
    'ui/src/pages/tapestries/conceptOptions.mjs does not exist yet — the pure option builders ' +
    '(ADR tapestries/0008: optionFromHeader, optionFromEvent, mergeConceptOptions, importGraphsFromCoreNodes) are not implemented.');
  try { _options = await import(pathToFileURL(OPTIONS_MJS).href); }
  catch (e) { throw new Error(`conceptOptions.mjs exists but failed to import (it must be React-free and DOM-free): ${e.message}`); }
  for (const fn of ['optionFromHeader', 'optionFromEvent', 'mergeConceptOptions', 'importGraphsFromCoreNodes']) {
    assert(typeof _options[fn] === 'function',
      `conceptOptions.mjs does not export ${fn} (ADR tapestries/0008). Exports found: [${Object.keys(_options).join(', ')}]`);
  }
  return _options;
}

let _draft;
async function loadDraft() {
  if (!_draft) _draft = await import(pathToFileURL(DRAFT_MJS).href);
  return _draft;
}

const OPTION_FIELDS = ['handle', 'shortSlug', 'conceptGraphSlug', 'descriptiveSlug', 'name', 'searchText'];

/* ── U-class: the server read of concept headers ──────────────────────────── */

test('U1: shapeConceptHeaders returns one { handle, name, json } per row, parsing an inline JSON string', () => {
  const mod = loadHeadersLib();
  assert(typeof mod.shapeConceptHeaders === 'function', 'conceptHeaders.js must export shapeConceptHeaders(rows, resolve).');
  const out = mod.shapeConceptHeaders([
    { handle: RULE_HANDLE, name: 'tapestry protocol rule', json: JSON.stringify(RULE_JSON) },
    { handle: DOG_HANDLE, name: 'dog', json: JSON.stringify(DOG_JSON) },
  ]);
  assert(Array.isArray(out) && out.length === 2, `two rows must give two headers (got ${short(out)}).`);
  assert(out[0].handle === RULE_HANDLE && out[0].name === 'tapestry protocol rule', `handle and name must pass through (got ${short(out[0])}).`);
  assert(out[0].json && out[0].json.word && out[0].json.word.slug === RULE_JSON.word.slug,
    `an inline JSON string must come back parsed, with word.slug readable (got ${short(out[0].json)}).`);
  assert(out[0].json.conceptHeader.oSlugs.singular === 'tapestry-protocol-rule',
    'conceptHeader.oSlugs.singular must be readable — the picker derives the concept-graph import from it.');
});

test('U2: a header whose json tag is an "lmdb:<key>" pointer is resolved through the store, not returned as the pointer', () => {
  const mod = loadHeadersLib();
  const resolve = (v) => (v === 'lmdb:RULE_KEY' ? RULE_JSON : v);
  const out = mod.shapeConceptHeaders([{ handle: RULE_HANDLE, name: 'tapestry protocol rule', json: 'lmdb:RULE_KEY' }], resolve);
  assert(out[0].json && typeof out[0].json === 'object' && out[0].json.word && out[0].json.word.slug === RULE_JSON.word.slug,
    `an LMDB-held header JSON must be resolved (the store returns the parsed object) — got ${short(out[0].json)}.`);
});

test('U3: a header with no JSON, or JSON that does not parse, is kept with json null — never dropped', () => {
  const mod = loadHeadersLib();
  const out = mod.shapeConceptHeaders([
    { handle: `39998:${TA}:bare`, name: 'bare', json: null },
    { handle: `39998:${TA}:broken`, name: 'broken', json: '{not json' },
    { handle: DOG_HANDLE, name: 'dog', json: JSON.stringify(DOG_JSON) },
  ]);
  assert(out.length === 3, `all three headers must be returned — a concept with unreadable JSON still exists (got ${out.length}).`);
  assert(out[0].json === null && out[1].json === null, `missing and unparseable JSON must both become null (got ${short(out.slice(0, 2))}).`);
  assert(out[2].json && out[2].json.word, 'a readable sibling must be unaffected.');
});

test('U4: listConceptHeaders reads through the injected runCypher and resolveValue, and never opens a connection of its own', async () => {
  const mod = loadHeadersLib();
  assert(typeof mod.listConceptHeaders === 'function', 'conceptHeaders.js must export listConceptHeaders(deps).');
  const calls = [];
  const runCypher = async (cypher, params) => {
    calls.push({ cypher, params });
    return [{ handle: RULE_HANDLE, name: 'tapestry protocol rule', json: 'lmdb:RULE_KEY' }];
  };
  const resolveValue = (v) => (v === 'lmdb:RULE_KEY' ? RULE_JSON : v);
  const out = await mod.listConceptHeaders({ runCypher, resolveValue });
  assert(calls.length === 1, `one query must answer the whole list (got ${calls.length}) — the picker loads it on every open.`);
  assert(Array.isArray(out) && out.length === 1 && out[0].handle === RULE_HANDLE, `the headers must be returned as an array (got ${short(out)}).`);
  assert(out[0].json && out[0].json.conceptHeader && out[0].json.conceptHeader.oNames.singular === 'tapestry protocol rule',
    `the injected resolveValue must be applied to each row's json (got ${short(out[0].json)}).`);
});

test('U5: the query is keyed on the ConceptHeader label, reads the json tag, and returns the three aliases', () => {
  const mod = loadHeadersLib();
  const cy = mod.CONCEPT_HEADERS_CYPHER;
  assert(typeof cy === 'string' && cy.length > 0, 'conceptHeaders.js must export CONCEPT_HEADERS_CYPHER.');
  assert(/\(\s*\w+\s*:\s*ConceptHeader\b/.test(cy),
    'the query must match on the ConceptHeader label — an unlabelled match scans every node, and the unlabelled node read took 2.9 s on staging (ADR tapestries/0008 Context).');
  assert(/HAS_TAG/.test(cy) && /type:\s*'json'/.test(cy), 'the query must read each header\'s json tag (the same tag getConceptCoreNodes reads).');
  assert(/AS\s+handle\b/.test(cy) && /AS\s+name\b/.test(cy) && /AS\s+json\b/.test(cy),
    'the query must return handle, name and json — the aliases shapeConceptHeaders takes.');
  assert(/OPTIONAL\s+MATCH/i.test(cy), 'the json tag must be an OPTIONAL MATCH — a header with no json tag is still a concept (U3).');
});

/* ── P-class: one option per concept, from either source ──────────────────── */

test('P1 (AC1): a graph-only concept header becomes a complete picker option', async () => {
  const { optionFromHeader } = await loadOptions();
  const opt = optionFromHeader({ handle: RULE_HANDLE, json: RULE_JSON });
  assert(opt, 'a concept header from the graph must produce an option — this is the concept the picker could not offer.');
  for (const f of OPTION_FIELDS) assert(typeof opt[f] === 'string' && opt[f], `the option must carry a non-empty ${f} (got ${short(opt)}).`);
  assert(opt.handle === RULE_HANDLE, `handle must be the concept-header handle (got ${opt.handle}).`);
  assert(opt.shortSlug === 'tapestry-protocol-rule', `shortSlug must be the handle's d-tag (got ${opt.shortSlug}).`);
  assert(opt.name === 'tapestry protocol rule', `name must be oNames.singular (got ${opt.name}).`);
  assert(opt.descriptiveSlug === RULE_JSON.word.slug, `descriptiveSlug must be word.slug, the slug the concept graph lists the header under (got ${opt.descriptiveSlug}).`);
  assert(opt.conceptGraphSlug === 'tapestry-protocol-rule', `conceptGraphSlug must be oSlugs.singular (got ${opt.conceptGraphSlug}).`);
});

test('P2 (AC5): the same concept gives the same option whether it is read from the graph or from its relay event', async () => {
  const { optionFromHeader, optionFromEvent } = await loadOptions();
  const fromGraph = optionFromHeader({ handle: DOG_HANDLE, json: DOG_JSON });
  const fromRelay = optionFromEvent(headerEvent(TA, 'dog', DOG_JSON));
  assert(fromGraph && fromRelay, 'both sources must produce an option for dog.');
  for (const f of OPTION_FIELDS) {
    assert(fromGraph[f] === fromRelay[f],
      `${f} differs by source (graph: ${short(fromGraph[f], 80)} / relay: ${short(fromRelay[f], 80)}) — a concept must be offered under the same name and match the same searches as before.`);
  }
});

test('P3 (AC5): the search text covers every naming form and the description, in lower case', async () => {
  const { optionFromHeader } = await loadOptions();
  const { searchText } = optionFromHeader({ handle: RULE_HANDLE, json: RULE_JSON });
  const expected = {
    'the plural name': 'tapestry protocol rules',
    'the plural slug': 'tapestry-protocol-rules',
    'the key form': 'tapestryprotocolrule',
    'the title form': 'tapestry protocol rule',
    'the word slug': 'concept-header-for-the-concept-of-tapestry-protocol-rules',
    'a word only the description has': 'entity implements',
  };
  for (const [what, needle] of Object.entries(expected)) {
    assert(searchText.includes(needle), `searchText does not contain ${what} ("${needle}") — the typeahead would stop matching it (got ${short(searchText, 400)}).`);
  }
  assert(searchText === searchText.toLowerCase(), 'searchText must be lower-cased: the typeahead lower-cases what is typed.');
});

test('P4 (AC1): a concept the graph holds and the relay does not is offered', async () => {
  const { mergeConceptOptions } = await loadOptions();
  const out = mergeConceptOptions({
    graphHeaders: [{ handle: DOG_HANDLE, name: 'dog', json: DOG_JSON }, { handle: RULE_HANDLE, name: 'tapestry protocol rule', json: RULE_JSON }],
    relayEvents: [headerEvent(TA, 'dog', DOG_JSON)],
    taPubkey: TA,
  });
  assert(Array.isArray(out), `mergeConceptOptions must return an array (got ${short(out)}).`);
  const rule = out.find((o) => o.handle === RULE_HANDLE);
  assert(rule, `the graph-only concept must be among the options (got handles ${short(out.map((o) => o.handle))}).`);
  assert(rule.name === 'tapestry protocol rule' && rule.conceptGraphSlug === 'tapestry-protocol-rule', `and be a complete option (got ${short(rule)}).`);
});

test('P5 (AC5): a concept in both stores is offered once, and the graph\'s copy is the one used', async () => {
  const { mergeConceptOptions } = await loadOptions();
  const renamed = headerJson('dog', 'hound', 'hounds'); // the graph's copy, edited since the letter was sent
  const out = mergeConceptOptions({
    graphHeaders: [{ handle: DOG_HANDLE, name: 'hound', json: renamed }],
    relayEvents: [headerEvent(TA, 'dog', DOG_JSON)],
    taPubkey: TA,
  });
  const dogs = out.filter((o) => o.handle === DOG_HANDLE);
  assert(dogs.length === 1, `one concept must be one option (got ${dogs.length}) — the picker would show it twice.`);
  assert(dogs[0].name === 'hound', `where the two copies differ the graph's is the definitive one (BIBLE §30; ADR Decision 1-A) — got "${dogs[0].name}".`);
});

test('P6 (AC5): a header the relay holds and the graph does not is still offered', async () => {
  const { mergeConceptOptions } = await loadOptions();
  const out = mergeConceptOptions({
    graphHeaders: [{ handle: DOG_HANDLE, name: 'dog', json: DOG_JSON }],
    relayEvents: [headerEvent(TA, 'dog', DOG_JSON), headerEvent(TA, 'cow', COW_JSON)],
    taPubkey: TA,
  });
  const cow = out.find((o) => o.handle === `39998:${TA}:cow`);
  assert(cow && cow.name === 'cow', `a relay-only header must survive the merge — no instance may lose a concept it can pick today (got ${short(out.map((o) => o.handle))}).`);
  assert(out.length === 2, `dog once and cow once (got ${out.length}).`);
});

test('P7 (story, out of scope): a graph concept under another key\'s handle is not offered, and a handle the graph returns twice is one option', async () => {
  const { mergeConceptOptions } = await loadOptions();
  const out = mergeConceptOptions({
    graphHeaders: [
      { handle: DOG_HANDLE, name: 'dog', json: DOG_JSON },
      { handle: DOG_HANDLE, name: 'dog', json: DOG_JSON }, // six handles come back twice on the measured instance
      { handle: `39998:${OTHER}:nostr-relay`, name: 'nostr relay', json: headerJson('nostr-relay', 'nostr relay', 'nostr relays') },
    ],
    relayEvents: [],
    taPubkey: TA,
  });
  assert(out.some((o) => o.handle === DOG_HANDLE), 'guard: the instance\'s own concept must be offered, or this test proves nothing.');
  assert(!out.some((o) => o.handle.includes(OTHER)), 'the picker offers the instance\'s own concepts only (handle under its Tapestry Assistant) — another key\'s concept must not appear.');
  assert(out.filter((o) => o.handle === DOG_HANDLE).length === 1, 'a handle returned twice must still be one option.');
});

test('P8: options come back sorted by name; a header with no JSON falls back to its d-tag; missing inputs do not throw', async () => {
  const { mergeConceptOptions, optionFromHeader } = await loadOptions();
  const out = mergeConceptOptions({
    graphHeaders: [
      { handle: RULE_HANDLE, name: 'tapestry protocol rule', json: RULE_JSON },
      { handle: `39998:${TA}:bare`, name: 'bare', json: null },
      { handle: DOG_HANDLE, name: 'dog', json: DOG_JSON },
    ],
    relayEvents: [headerEvent(TA, 'cow', COW_JSON)],
    taPubkey: TA,
  });
  const names = out.map((o) => o.name);
  assert(JSON.stringify(names) === JSON.stringify([...names].sort((a, b) => a.localeCompare(b))), `options must be sorted by name (got ${short(names)}).`);
  const bare = out.find((o) => o.shortSlug === 'bare');
  assert(bare && bare.name === 'bare' && bare.conceptGraphSlug === 'bare' && bare.descriptiveSlug === 'concept-header-for-bare',
    `a header with no JSON keeps today's fallbacks: name and concept-graph slug from the d-tag, descriptive slug "concept-header-for-<d-tag>" (got ${short(bare)}).`);
  assert(optionFromHeader({ handle: 'not-a-handle', json: DOG_JSON }) === null, 'a handle with no d-tag has no stable identity and must give null, as an event with no d tag does today.');
  const empty = mergeConceptOptions({ graphHeaders: undefined, relayEvents: undefined, taPubkey: TA });
  assert(Array.isArray(empty) && empty.length === 0, 'one source failing leaves the other undefined — the merge must take that and return what there is.');
});

test('P9 (AC1, AC7): a graph-only option goes through the existing create builder, and its import is the uuid the graph\'s concept graph has', async () => {
  const { optionFromHeader } = await loadOptions();
  const { buildTapestryDraft } = await loadDraft();
  const rule = optionFromHeader({ handle: RULE_HANDLE, json: RULE_JSON });
  const draft = buildTapestryDraft({ title: 'Protocol', members: [rule], taPubkey: TA, dTagSuffix: 'abcd1234' });
  const node = draft.graph.nodes.find((n) => n.uuid === RULE_HANDLE);
  assert(node && node.slug === RULE_JSON.word.slug && node.name === 'tapestry protocol rule', `the member node must carry the header's handle, word.slug and name (got ${short(draft.graph.nodes)}).`);
  assert(draft.graph.imports.some((i) => i.uuid === RULE_CG_UUID),
    `the import must be ${RULE_CG_UUID} — the uuid the concept's concept-graph node has in the graph, so the page can resolve it there (got ${short(draft.graph.imports)}).`);
  const json = JSON.parse(draft.unsignedEvent.tags.find((t) => t[0] === 'json')[1]);
  assert(json.word && json.tapestry && json.graph, 'the letter must still carry word + tapestry + graph (story #7).');
});

test('P10 (AC3): a member\'s core nodes give its import\'s graph, keyed by the concept-graph uuid; unusable results are skipped', async () => {
  const { importGraphsFromCoreNodes } = await loadOptions();
  const map = importGraphsFromCoreNodes([
    coreNodesResult(RULE_HANDLE, RULE_JSON.word.slug, RULE_CG_UUID),
    null,                                                    // the fetch failed
    { found: false, nodes: {} },                             // a peer's concept this graph does not hold
    { found: true, nodes: { conceptGraph: { uuid: `39999:${TA}:dog-concept-graph`, json: { word: {} } } } }, // no graph block
    { found: true, nodes: { conceptGraph: { uuid: null, json: null } } },
  ]);
  assert(map instanceof Map, `importGraphsFromCoreNodes must return a Map (got ${short(map)}).`);
  assert(map.size === 1, `only the one usable result may be in the map (got ${map.size}: ${short([...map.keys()])}).`);
  const g = map.get(RULE_CG_UUID);
  assert(g && Array.isArray(g.nodes) && g.nodes.some((n) => n.uuid === RULE_HANDLE && n.slug === RULE_JSON.word.slug),
    `the map's value must be the concept graph's graph block — the nodes the page composes so the member is not a bare node (got ${short(g)}).`);
  assert(g.nodes.some((n) => /superset/.test(n.slug)), 'guard: the block must carry more than the header, or "not a bare node" proves nothing.');
  const empty = importGraphsFromCoreNodes(undefined);
  assert(empty instanceof Map && empty.size === 0, 'no members must give an empty Map, not a throw.');
});

test('P11 (AC2, AC4): a graph-only concept can be added to a tapestry and taken back out through the existing builders', async () => {
  const { mergeConceptOptions, importGraphsFromCoreNodes } = await loadOptions();
  const { buildTapestryDraft, buildAddConceptDraft, buildRemoveConceptDraft, authoredConceptMembers } = await loadDraft();
  const options = mergeConceptOptions({
    graphHeaders: [{ handle: DOG_HANDLE, name: 'dog', json: DOG_JSON }, { handle: RULE_HANDLE, name: 'tapestry protocol rule', json: RULE_JSON }],
    relayEvents: [headerEvent(TA, 'dog', DOG_JSON)],
    taPubkey: TA,
  });
  const dog = options.find((o) => o.handle === DOG_HANDLE);
  const rule = options.find((o) => o.handle === RULE_HANDLE);
  assert(dog && rule, 'both options must exist to run the round trip.');

  const created = buildTapestryDraft({ title: 'Farm', members: [dog], taPubkey: TA, dTagSuffix: 'abcd1234' });
  const base = { ...created.unsignedEvent, pubkey: TA, id: 'f'.repeat(64) };

  const added = buildAddConceptDraft({ event: base, member: rule, taPubkey: TA });
  const afterAdd = { ...added.unsignedEvent, pubkey: TA, id: 'f'.repeat(64) };
  const members = authoredConceptMembers(afterAdd);
  assert(members.some((m) => m.uuid === RULE_HANDLE) && members.length === 2, `after the add the tapestry must have dog and the graph-only concept as members (got ${short(members)}).`);

  // The page resolves the graph-only member's import from the graph (P10) — matcher (a)'s evidence.
  const map = importGraphsFromCoreNodes([coreNodesResult(RULE_HANDLE, RULE_JSON.word.slug, RULE_CG_UUID)]);
  const resolvedImports = [{ slug: 'concept-graph-for-tapestry-protocol-rule', uuid: RULE_CG_UUID, graph: map.get(RULE_CG_UUID) }];
  const removed = buildRemoveConceptDraft({ event: afterAdd, memberUuid: RULE_HANDLE, resolvedImports, conceptOptions: options });
  assert(removed.removed.node.name === 'tapestry protocol rule', `the removal must name the member it takes out (got ${short(removed.removed.node)}).`);
  assert(removed.removed.importUuids.includes(RULE_CG_UUID), `the member's import must leave with it, or it would come back at read time (got ${short(removed.removed.importUuids)}).`);
  const left = authoredConceptMembers({ ...removed.unsignedEvent, pubkey: TA });
  assert(left.length === 1 && left[0].uuid === DOG_HANDLE, `only dog may remain (got ${short(left)}).`);
});

test('P12 (ledger 2026-12-04-concept-picker-hangs-when-merge-throws): a concept whose name is not a string is still an option with a string name, and the merge does not throw', async () => {
  const { mergeConceptOptions, optionFromHeader } = await loadOptions();
  const odd = (dTag, singular, word) => ({ handle: `39998:${TA}:${dTag}`, name: dTag, json: { ...(word ? { word } : {}), conceptHeader: { oNames: { singular } } } });

  const viaWord = optionFromHeader(odd('odd-number', 7, { name: 'the odd one' }));
  assert(viaWord && viaWord.name === 'the odd one',
    `a non-string oNames.singular must fall through to word.name, as a missing one does (got ${short(viaWord && viaWord.name)}).`);
  const viaDTag = optionFromHeader(odd('odd-object', { bad: 1 }, { name: 42 }));
  assert(viaDTag && viaDTag.name === 'odd-object',
    `with no string name anywhere the option's name is its d-tag (got ${short(viaDTag && viaDTag.name)}).`);

  // The order that threw "a.name.localeCompare is not a function" before the fix.
  let out;
  try {
    out = mergeConceptOptions({
      graphHeaders: [
        { handle: `39998:${TA}:bare`, name: 'bare', json: null },
        odd('odd-object', { bad: 1 }),
        odd('odd-number', 7),
        { handle: DOG_HANDLE, name: 'dog', json: DOG_JSON },
      ],
      relayEvents: [headerEvent(TA, 'cow', COW_JSON)],
      taPubkey: TA,
    });
  } catch (e) {
    throw new Error(`one malformed concept must not stop the picker's options from being built (threw: ${e.message}).`);
  }
  assert(out.length === 5, `all five concepts must be offered, the malformed ones included (got ${short(out.map((o) => o.shortSlug))}).`);
  assert(out.every((o) => typeof o.name === 'string' && o.name), `every option's name must be a non-empty string (got ${short(out.map((o) => o.name))}).`);
  const names = out.map((o) => o.name);
  assert(JSON.stringify(names) === JSON.stringify([...names].sort((a, b) => a.localeCompare(b))), `options must still be sorted by name (got ${short(names)}).`);
});

/* ── S-class: the wiring ──────────────────────────────────────────────────── */

test('S1: GET /api/concept-graph/concept-headers is registered and answers from listConceptHeaders', () => {
  const src = safeRead(CG_INDEX);
  assert(/app\.get\(\s*['"]\/api\/concept-graph\/concept-headers['"]/.test(src),
    'src/api/concept-graph/index.js does not register GET /api/concept-graph/concept-headers (ADR tapestries/0008 Decision 1-A).');
  assert(/listConceptHeaders/.test(src) && /require\(['"]\.\.\/\.\.\/lib\/conceptHeaders['"]\)/.test(src),
    'the route must answer from src/lib/conceptHeaders.js\'s listConceptHeaders — the one tested read, not a second query written in the handler.');
  assert(/headers/.test(src) && /count/.test(src), 'the answer is { success, count, headers } (ADR Implementation notes).');
});

test('S2: ui/src/api/conceptHeaders.js exports fetchConceptHeaders and calls the new route', () => {
  const src = safeRead(CLIENT);
  assert(src, 'ui/src/api/conceptHeaders.js does not exist yet — the client for the new read (pattern: ui/src/api/conceptCoreNodes.js).');
  assert(/export\s+(async\s+)?function\s+fetchConceptHeaders\b/.test(src), 'it must export fetchConceptHeaders().');
  assert(/\/api\/concept-graph\/concept-headers/.test(src), 'it must call GET /api/concept-graph/concept-headers.');
});

test('S3 (AC1, AC5): the picker hook loads the graph headers AND the relay scan, and builds its options through the shared merge', () => {
  const src = safeRead(USE_OPTIONS);
  assert(src, 'useConceptOptions.js missing — re-baseline.');
  assert(/fetchConceptHeaders/.test(src), 'useConceptOptions.js does not load the graph\'s concept headers — a graph-only concept can still not be picked.');
  assert(/queryRelay/.test(src) && /39998/.test(src), 'useConceptOptions.js no longer scans kind-39998 headers on the relay — a relay-only header would stop being offered (AC5).');
  assert(/mergeConceptOptions/.test(src) && /conceptOptions\.mjs/.test(src), 'the options must come from mergeConceptOptions in conceptOptions.mjs — the tested merge, not a second copy in the hook.');
  assert(/allSettled/.test(src), 'the two loads must settle independently (Promise.allSettled): one source failing must leave the other\'s concepts pickable (ADR Consequences).');
  assert(/taPubkey/.test(src) && !/['"][0-9a-f]{64}['"]/.test(src), 'the TA pubkey must come from useConfig() at runtime — never a literal.');
});

test('S8 (ledger 2026-12-04-concept-picker-hangs-when-merge-throws): the picker hook reports an error from building its options and always clears its loading state', () => {
  const src = safeRead(USE_OPTIONS);
  assert(src, 'useConceptOptions.js missing — re-baseline.');
  assert(/\bcatch\s*\(\s*\w+\s*\)\s*\{[^}]*setConceptsError\(/.test(src),
    'useConceptOptions.js has no catch that sets conceptsError: if building the options throws, the owner sees no error (the loader it replaced showed one).');
  assert(/\bfinally\s*\{[^}]*setConceptsLoading\(false\)/.test(src),
    'useConceptOptions.js does not clear conceptsLoading in a finally: a throw after the loads settle leaves the picker on "Loading concepts…" forever.');
});

test('S4 (AC3, AC6): the tapestry page resolves imports from its members\' core nodes first and keeps the relay read for the rest', () => {
  const src = safeRead(USE_GRAPH);
  assert(src, 'useTapestryGraph.js missing — re-baseline.');
  assert(/fetchConceptCoreNodes/.test(src), 'useTapestryGraph.js does not read its members\' core nodes — a graph-only member\'s concept graph has no relay event to find.');
  assert(/importGraphsFromCoreNodes/.test(src), 'the member-to-import map must come from importGraphsFromCoreNodes in conceptOptions.mjs (the tested helper).');
  // readByUuid appears at its definition, at the element read, and at the import read. Fewer than
  // three means the import's relay read is gone (the browser spec's G4 proves it from the outside).
  assert((src.match(/readByUuid\(/g) || []).length >= 3 && /queryRelay/.test(src),
    'the relay read of an import must remain — a peer\'s concepts, and an instance whose graph is empty, resolve nowhere else (AC6).');
  assert(/composeGraph/.test(src), 'the page must still compose through composeGraph.');
});

test('S5: BIBLE.md lists the new route beside the other concept-graph reads', () => {
  const src = safeRead(BIBLE);
  assert(/\|\s*GET\s*\|\s*`\/api\/concept-graph\/concept-headers`/.test(src),
    'BIBLE.md\'s concept-graph API table has no row for GET /api/concept-graph/concept-headers.');
});

test('S6: the new route is in the route table as a public read, like the other concept-graph reads', () => {
  const src = safeRead(ROUTE_ACCESS);
  assert(/'GET \/api\/concept-graph\/concept-headers':\s*PUBLIC_READ/.test(src),
    'src/middleware/routeAccess.js has no entry opening GET /api/concept-graph/concept-headers — a route with no entry is the owner\'s side\'s ' +
    '(fail closed), and the ADR makes it a public read beside /summaries and /core-nodes, which already serve the same JSON.');
});

test('S7: the new route is documented in the OpenAPI document, not added to the known-gaps list', () => {
  const doc = safeRead(OPENAPI);
  assert(/^\s{2}\/api\/concept-graph\/concept-headers:\s*$/m.test(doc),
    'src/api/openapi.yaml has no path entry for /api/concept-graph/concept-headers — a new route is documented when it is added.');
  const gaps = JSON.parse(safeRead(OPENAPI_GAPS) || '[]');
  assert(!gaps.some((g) => /concept-headers/.test(g)),
    'test/fixtures/openapi-known-gaps.json names the new route — that list only shrinks (test/openapi-coverage.test.js); document the route instead.');
});

/* ── H-class: live sentinel ───────────────────────────────────────────────── */

test('H1 (live): the new read answers { success, count, headers } with one entry per concept header', async () => {
  let res;
  try { res = await fetch(`${BASE}/api/concept-graph/concept-headers`, { signal: AbortSignal.timeout(4000) }); }
  catch { return 'SKIP'; }                       // no stack reachable
  // A stack that does not serve this code yet: the route table fails closed (401), or the path is unknown (404).
  if (res.status === 401 || res.status === 404) return 'SKIP';
  const ct = res.headers.get('content-type') || '';
  if (!/json/.test(ct)) return 'SKIP';           // the SPA fallback answered: the route is absent
  const data = await res.json();
  assert(data.success === true && Array.isArray(data.headers) && data.count === data.headers.length,
    `expected { success:true, count, headers[] } (got ${short(data)}).`);
  if (data.headers.length === 0) return 'SKIP';  // an empty graph proves nothing about the entries
  const handles = new Set();
  for (const h of data.headers) {
    assert(typeof h.handle === 'string' && h.handle.startsWith('39998:') && 'name' in h && 'json' in h,
      `each entry must be { handle, name, json } with a 39998 handle (got ${short(h)}).`);
    assert(!handles.has(h.handle), `the read groups by header — ${h.handle} came back twice.`);
    handles.add(h.handle);
  }
});

/* ── Run ──────────────────────────────────────────────────────────────────── */

async function run() {
  console.log('\n--- graph-only-concepts-in-tapestries tests (epic tapestries, Story 8) ---');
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
  console.log(`\ngraph-only-concepts-in-tapestries: ${pass} passed, ${fail} failed, ${skipped} skipped`);
  return { pass, fail, failures, skipped };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
