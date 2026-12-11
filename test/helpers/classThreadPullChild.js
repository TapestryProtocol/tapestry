'use strict';
/**
 * The child process of test/operations/graph/class-thread-pull-anchor.test.js (graph-operations-first-slice #98): it
 * loads handlePullCommunityClassThread with its Neo4j driver, its importer, the installed firmware, the assistant's
 * keys and fetch stood in for, and calls it once per run, the runs sharing one small graph state. A child of its own,
 * so the stand-ins it puts in require.cache never reach another suite.
 *
 * argv[2]: a JSON file holding the spec:
 *   address     the community Superset's address, 39999:<curator>:moth-superset
 *   curator     the curator's pubkey
 *   assistant   the instance's assistant pubkey, or null for no assistant key
 *   manifest    { concepts: [{ slug, communityReference? }] }: the installed firmware's concepts and their references
 *   handle      the request's handle (default 'moth')
 *   runs        how many times the handler is called on the one state (default 1)
 *   node        the node at the address: null, or { labels, id, pubkey, kind }
 *   header      whether the header at 39998:<assistant>:moth is in the graph
 *   supersets   the addresses of the supersets that header IS_THE_CONCEPT_FOR
 *   link        whether the link from the one superset to the address is there
 *   anchor      how GET /api/relay/external answers a request whose filter has '#d':
 *               { json: <body> }, { reject: true } or { notJson: true }
 *   walk        { n: [events], s: [events], z: [events] }: the walk's first-level answers (none by default)
 *   publish     how POST /api/strfry/publish answers: { json: <body> } (default { success: true }) or { reject: true }
 *   failWrite   n: the nth writeCypher call, counted from 1 across the runs, throws WRITE_FAILED and changes nothing
 *   goneBeforeLink  the node at the address is gone when the link's statement runs (deleted between the two)
 *
 * stdout: one line `@@RESULT@@<json>` with { results: [{ status, body }], log, state }. log holds, in order, every
 * call: { run, via: 'read' | 'write', cypher, params } for runCypher and writeCypher, { run, via: 'execute',
 * statements } for executeCypher, and { run, via: 'fetch', method, path, query, body } for fetch.
 */

const fs = require('fs');
const path = require('path');
const Module = require('module');

const ROOT = path.resolve(__dirname, '../..');
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const NOT_INSTALLED = 'cypher-shell failed (event import): not installed';
const WRITE_FAILED = 'Neo.TransientError.Transaction.Terminated: the write failed';

function stub(rel, exportsObj) {
  const file = require.resolve(path.join(ROOT, rel));
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

const state = {
  node: spec.node ? { ...spec.node, labels: [...(spec.node.labels || [])] } : null,
  header: !!spec.header,
  supersets: spec.supersets || [],
  link: !!spec.link,
};
const log = [];
let run = 0;
let writeCount = 0;
const valuesOf = (params) => Object.values(params || {});
const names = (params, x) => valuesOf(params).includes(x);

// The graph: the node at the address, the header's supersets and the link, as the handler's statements change them.
function read(cypher, params = {}) {
  log.push({ run, via: 'read', cypher, params });
  if (/IS_THE_CONCEPT_FOR/.test(cypher)) {
    if (!spec.assistant || !state.header || !names(params, `39998:${spec.assistant}:moth`)) return [];
    return state.supersets.map((uuid) => ({ uuid }));
  }
  if (names(params, spec.address)) {
    if (!state.node) return [];
    const n = state.node;
    return [{ labels: n.labels, id: n.id === undefined ? null : n.id, pubkey: n.pubkey === undefined ? null : n.pubkey, kind: n.kind === undefined ? null : n.kind }];
  }
  return [];
}

function write(cypher, params = {}) {
  writeCount++;
  if (spec.failWrite === writeCount) {
    log.push({ run, via: 'write', cypher, params, failed: true });
    throw new Error(WRITE_FAILED);
  }
  log.push({ run, via: 'write', cypher, params });
  const at = spec.address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const imported = cypher.match(new RegExp(`MERGE \\(e:NostrEvent \\{uuid: '${at}'\\}\\) SET e\\.id = '([0-9a-f]+)', e\\.pubkey = '([0-9a-f]+)', e\\.created_at = \\d+, e\\.kind = (\\d+)`));
  if (imported) {
    const labels = state.node ? state.node.labels : ['NostrEvent', 'TapestryNode'];
    state.node = { labels: [...new Set([...labels, 'NostrEvent', 'ListItem', 'TapestryNode'])], id: imported[1], pubkey: imported[2], kind: Number(imported[3]) };
    return [];
  }
  // The link: from one of the header's supersets to the address (the walk's own IS_A_SUPERSET_OF starts at it). Its
  // MATCH finds both ends or answers no row, as on a real graph: no row when the node at the address is gone, or when
  // the superset's uuid is not a string.
  if (/IS_A_SUPERSET_OF/.test(cypher) && names(params, spec.address) && valuesOf(params).some((v) => state.supersets.includes(v))) {
    if (spec.goneBeforeLink) state.node = null;
    if (!state.node || !valuesOf(params).every((v) => typeof v === 'string')) return [];
    const had = state.link;
    state.link = true;
    return [{ had }];
  }
  if (/SET \w+:Superset\b/.test(cypher) && names(params, spec.address) && state.node) {
    if (!state.node.labels.includes('Superset')) state.node.labels.push('Superset');
    return [];
  }
  return [];
}

stub('src/lib/neo4j-driver.js', {
  runCypher: async (cypher, params) => read(cypher, params),
  writeCypher: async (cypher, params) => write(cypher, params),
});
const real = require(path.join(ROOT, 'src/api/neo4j/eventSync.js'));
stub('src/api/neo4j/eventSync.js', {
  buildImportCypher: real.buildImportCypher,
  buildPruneCypher: real.buildPruneCypher,
  executeCypher: async (statements) => { log.push({ run, via: 'execute', statements }); throw new Error(NOT_INSTALLED); },
});
// The installed firmware, as the route reads it since story graph-operations-first-slice #112 (ADR 0112 Decision 9):
// the list's concepts, each at its header 39998:<assistant>:<slug>, and the community references that header's
// pointer b tags name. Both are made from the spec's manifest, so these cases stay the anchor step's: a concept with a
// communityReference has its headerATag as its one reference, and a concept with none has none.
const concepts = ((spec.manifest && spec.manifest.concepts) || []).map((c) => ({ slug: c.slug, address: `39998:${spec.assistant || 'a'.repeat(64)}:${c.slug}`, ref: c.communityReference }));
stub('src/lib/installedFirmware.js', { concepts: () => concepts.map(({ slug, address }) => ({ slug, address })) });
stub('src/lib/routeFirmware.js', {
  load: async () => {},
  communityReferences: async (addresses) => new Map(addresses.map((a) => {
    const c = concepts.find((x) => x.address === a);
    return [a, c && c.ref && typeof c.ref.headerATag === 'string' ? [c.ref.headerATag] : []];
  })),
});
stub('src/utils/assistantKeys.js', { getOwnerAssistantPubkey: () => spec.assistant || null });

const answer = (how) => {
  if (how && how.reject) return Promise.reject(new Error('connect ECONNREFUSED'));
  if (how && how.notJson) return Promise.resolve({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token < in JSON at position 0'); } });
  const body = how && 'json' in how ? how.json : { success: true };
  return Promise.resolve({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) });
};

globalThis.fetch = (url, init = {}) => {
  const u = new URL(url);
  const method = (init.method || 'GET').toUpperCase();
  const query = Object.fromEntries(u.searchParams.entries());
  let body = null;
  if (init.body) { try { body = JSON.parse(init.body); } catch { body = init.body; } }
  log.push({ run, via: 'fetch', method, path: u.pathname, query, body });
  if (u.pathname === '/api/relay/external') {
    let filter = {};
    try { filter = JSON.parse(query.filter || '{}'); } catch { /* answered as no events */ }
    if (filter['#d']) return answer(spec.anchor);
    const walk = spec.walk || {};
    for (const [tag, list] of [['#n', walk.n], ['#s', walk.s]]) {
      if (filter[tag] && filter[tag].includes(spec.address)) return answer({ json: { success: true, events: list || [] } });
    }
    if (filter['#z']) return answer({ json: { success: true, events: walk.z || [] } });
    return answer({ json: { success: true, events: [] } });
  }
  if (u.pathname === '/api/strfry/publish') return answer(spec.publish || { json: { success: true } });
  return Promise.reject(new Error(`no stand-in answers ${method} ${u.pathname}`));
};

for (const k of ['log', 'info', 'warn', 'debug', 'error']) console[k] = () => {};

const { handlePullCommunityClassThread } = require(path.join(ROOT, 'src/api/concept/pullClassThread.js'));

(async () => {
  const results = [];
  const runs = spec.runs || 1;
  for (run = 0; run < runs; run++) {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    const handle = spec.handle === undefined ? 'moth' : spec.handle;
    await handlePullCommunityClassThread({ params: { handle }, body: {}, query: {} }, res);
    results.push({ status: res.code, body: res.body });
  }
  process.stdout.write('@@RESULT@@' + JSON.stringify({ results, log, state }) + '\n');
})();
