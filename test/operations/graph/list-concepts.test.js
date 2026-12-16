'use strict';
/**
 * graph list-concepts: its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md (the Concepts
 *          table: every concept with a superset, in name order, with three counts that follow D7 and D43; only the
 *          owner and admins read)
 *   ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 *          (Decision 1; Decision 2's two calls), with Amendment 6 to ADR graph-operations-first-slice/0011
 *   Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md (LC1-LC20)
 *
 * Story tapestry-explorer-read #2 (ADR tapestry-explorer-read/0002 Decision 1; its test plan, "Story 1's suites") changes
 * the read's contract, and five tests follow it: LC1 (a fifth input, placement), LC3 (every keyed concept header is a
 * row, those with no superset too), LC4 and LC13 (each row carries its description), and LC20 (the catalog's row).
 * LC9 removes a concept by removing its header, since cutting its superset no longer takes it out of the list
 * (corrected at Implementation, story #2's Deviations).
 * test/operations/graph/list-concepts-placement.test.js tests the rest of story #2's read.
 * Story tapestry-explorer-read #3 (ADR tapestry-explorer-read/0003 Decision 1; its test plan, "Story 1's and story 2's
 * suites") adds the input concept and, on every row, names and hasSuperset. LC1 (the sixth input), LC4 and LC13 (the
 * row's keys) follow it; LC1's unknown input is `set`, since concept is now an input. LC4 compares R.NODE's facts and
 * the description alone (corrected at Implementation, story #3's Deviations).
 * test/operations/graph/list-concepts-one.test.js tests the rest of story #3's read.
 *
 * Stack-free. Every request goes through test/helpers/operationsHarness.js, with the real central check and the real
 * catalog, over the graph test/helpers/conceptListGraph.js seeds for test/helpers/graphFake.js; that file's header
 * gives each concept's shape and its counts by hand. A page's cursor is read from one harness run and sent in the next;
 * several cursors are followed side by side, one run a round; the graph is changed between runs where a test says so.
 * The story's check figures (92 rows; physics glossary entry 32, 16 and 55; dog 1, 1 and 1) come from the owner's
 * instance and are confirmed at review, not here (ADR Consequences).
 *
 * Test classes: integration (the route, its callers, the command and the listing, through the harness), and source
 * (LC15's requires, LC19's shared walks, LC20's docs).
 *
 *   LC1  listed for an admin as a GET read for the owner and admins, with inputs counts, cursor, limit and pov and its
 *        refusals; /docs lists the route with its four parameters; limit, cursor, pov and the answer's pov are reads.js's
 *   LC2  the owner and an admin get 200 and the same body; the local caller gets 200; a visitor 401, a stranger 403
 *   LC3  the rows are exactly the seeded concepts; bare, not-a-superset, no-key, brace-key and a lone superset are none;
 *        a header with no signed record (dog, made here; the one with no author; ladder, a placeholder) is a row, named
 *        and counted as any other
 *   LC4  a row is a node as the read conventions answer one, exactly its five facts (Decision 1, "A row"); counts in LC13
 *   LC5  the order: name without case, then as written, then tapestryKey, no name last, an empty name as none (added
 *        at review round 1); pages of 1 and of 2 agree
 *   LC6  exactly `limit` rows left gives a null cursor
 *   LC7  a cursor from the names read, the counts read, another pov or another read is refused invalid-cursor
 *   LC8  limit 0 and 201 are refused invalid-input naming limit; 200 is answered
 *   LC9  a rename between two pages moves only that concept (Amendment 6); adds and removals, the cursor's own row's
 *        included, move no other row, so the cursor is a keyset, not a count of rows read
 *   LC10 from everyone, each concept's counts are the hand count
 *   LC11 from the owner, sets and properties are as from everyone; elements and leftOut are list-elements' kept and leftOut
 *   LC12 the point of view: everyone keeps every row; the owner's (the default) leaves out authors it doesn't score;
 *        kept and leftOut cover the whole list on every page; an admin's or a stranger's hex, and house, are refused
 *   LC13 counted, and counts on each row only when asked, as four whole numbers
 *   LC14 the Explorer's two calls, each followed to the end, answer the same rows in the same order
 *   LC15 it only reads: graph.read alone, the graph as it was, no change entry, nothing signed; and since the spy sees
 *        no relay read, its source (and _conceptParts.js's) requires no nostr-tools and no ws (by name or by a path,
 *        written in the require or in a constant it requires), no module whose path names a relay or strfry, no module
 *        of import nostr (src/operations/catalog/import/), and opens no WebSocket of its own
 *   LC16 a loop in the class thread ends the walk, and the loop concept answers
 *   LC17 every answer validates against the declared result
 *   LC18 the command answers what the route answers, a refusal included
 *   LC19 one source for the walks: _walk.js's countElements, _conceptParts.js's setsWalk, propertiesWalk and countParts;
 *        no relationship type and no 64-character hex written into either file's code
 *   LC20 the docs: reads.js's C1, the catalog's Paging bullet, its §1 row and "At a glance" (its counts agree with the rows), and
 *        the declaration's description naming describe-concept
 *
 * EXPECTED NOW: every test fails, and none is a guard. LC1 to LC19 fail at their first step, which checks that
 * src/operations/catalog/graph/list-concepts.js exists (ADR Decision 1), before any request is sent: the central
 * check already answers a visitor 401 and a stranger 403 on this path today, so LC2 is anchored on the declaration and
 * the owner's 200, never on those statuses alone. LC20 fails on the docs: reads.js's C1 paragraph does not name
 * list-concepts yet.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const { writeState } = require('../../helpers/graphFake');
const CL = require('../../helpers/conceptListGraph');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, OWNER, ADMIN, STRANGER, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-concepts');

const ADR = 'ADR tapestry-explorer-read/0001';
const ROUTE = '/api/tapestry/graph/list-concepts';
const LIST_ELEMENTS = '/api/tapestry/graph/list-elements';
const READ = 'graph list-concepts';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js');
const PARTS = path.join(ROOT, 'src/operations/catalog/graph/_conceptParts.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
// Story #2: every row carries its description beside the node's five facts (ADR tapestry-explorer-read/0002 Decision 1).
// Story #3: every row carries names and hasSuperset too (ADR tapestry-explorer-read/0003 Decision 1).
// Story tapestry-explorer-change #16: every row carries asSource (ADR tapestry-explorer-change/0016 Decision 4).
const ROW_KEYS = [...NODE_KEYS, 'asSource', 'description', 'hasSuperset', 'names'].sort();
const ADR2 = 'ADR tapestry-explorer-read/0002';
const COUNT_KEYS = ['elements', 'leftOut', 'properties', 'sets'];
const ANSWER_KEYS = ['concepts', 'counted', 'cursor', 'kept', 'leftOut', 'pov'];
// Story #3 adds concept (ADR tapestry-explorer-read/0003 Decision 1).
// Story tapestry-explorer-change #11 (ADR tapestry-explorer-change/0011 Decision 1) adds identity.
const INPUTS = ['concept', 'counts', 'cursor', 'identity', 'limit', 'placement', 'pov'];
// ADR tapestry-explorer-change/0019 Decision 3 adds the opt-in input takes; LC1 allows it, and
// test/operations/graph/place-a-node.test.js (PN3) requires it.
const withTakes = (names) => (Array.isArray(names) ? names.filter((n) => n !== 'takes') : names);
const TYPES = ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT', 'IS_THE_PRIMARY_PROPERTY_FOR', 'IS_A_PROPERTY_OF'];
const EVERYONE_POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const OWNER_POV = { name: 'owner', observer: OWNER, cutoff: 0.05, scored: true };

/** Why each hand count is what it is, for the failure messages (conceptListGraph.js's header). */
const WHY = {
  dog: 'sets: its superset, walkers, puppies and lo-set, not the set with no key or the one keyed {}; properties: the primary property, color, size, unit, shared (two parents, once) and lo-prop, not the ones keyed {} or with no key, not schema-only (on the JSON schema alone), not the node that is no Property; elements: rover, bella (once), pip, lo-dog and lo-set-dog',
  mammal: "sets: its superset and dog's four, through the class link; no primary property; elements: whale and dog's five",
  ladder: 'sets: its superset and the seven below it; properties: the primary property and the 35 below it, past 32 levels',
  cabin: 'properties: through each of its two primary properties, frame once though it hangs under door and window',
  twin: 'sets: its two supersets; elements: twin-a, twin-b and twin-c, each once',
  cat: 'a header labelled ListHeader only counts like any other',
  loop: 'a loop of sets ends the walk: its superset and loop-1 to loop-3, each once; one element',
};
const why = (id) => WHY[id] || 'a superset alone: 1 set, no property, no element';

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/list-concepts.js does not exist yet (${ADR} Decision 1)`);
}

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, caller, params = {}) => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const elementsOf = (id, params) => ({ id, method: 'GET', url: q(LIST_ELEMENTS, params), caller: 'owner' });
/** One harness run of `requests` (and `cli`) over the graph in `file`. */
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: tmp('list-concepts-run-') }));
/** A fresh copy of a seed's graph, in a file of its own. */
const fileOf = (seed) => seed.file(tmp('list-concepts-graph-'));
const opened = (cursor) => JSON.parse(Buffer.from(String(cursor), 'base64url').toString('utf8'));
const sealed = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const same = (a, b) => show(canon(a)) === show(canon(b));
const keysOf = (concepts) => concepts.map((c) => c.tapestryKey);
const namesOf = (d) => d.concepts.map((c) => c.name);
const keyOf = (r) => r.tapestryKey;
const idOf = (seed, key) => { const r = seed.rows.find((x) => x.tapestryKey === key); return r ? r.id : `(no seeded row: ${key})`; };

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.concepts), `${id} answers { pov, kept, leftOut, counted, concepts, cursor } (${ADR} Decision 1); got ${show(d).slice(0, 600)}`);
  assert(d.cursor === null || (typeof d.cursor === 'string' && d.cursor.length > 0), `${id}: the cursor is text, or null on the last page (C1); got ${show(d.cursor)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  assert(typeof x.body.error === 'string' && x.body.error.length > 0, `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}

/**
 * Follow each chain's cursor to its end, one harness run a round, every open chain's next page in that run:
 * { id: [page, ...] } with each page's answer. `chains` is { id: params }.
 */
function follow(file, chains, max = 40) {
  const ids = Object.keys(chains);
  const pages = Object.fromEntries(ids.map((id) => [id, []]));
  const cursors = {};
  const open = new Set(ids);
  for (let round = 1; open.size && round <= max; round++) {
    const now = [...open];
    const a = runOver(file, now.map((id) => get(`${id}-${round}`, 'owner', { ...chains[id], cursor: cursors[id] })));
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

// ── MAIN: one seeded graph, most requests, the command, with the spy ──
let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = CL.seedConcepts();
  const file = fileOf(seed);
  const n = seed.rows.length;
  const before = S.readState(file);
  const all = { pov: 'everyone', limit: 200 };
  const le = seed.rows.flatMap((r) => [
    elementsOf(`le-${r.id}-everyone`, { concept: r.tapestryKey, pov: 'everyone', limit: 200 }),
    elementsOf(`le-${r.id}-owner`, { concept: r.tapestryKey, limit: 200 }),
  ]);
  const a = runOver(file, [
    get('names-everyone', 'owner', all),
    get('counts-everyone', 'owner', { ...all, counts: true }),
    get('names-owner', 'owner', { limit: 200 }),
    get('counts-owner', 'owner', { limit: 200, counts: true }),
    get('owner-named', 'owner', { pov: 'owner', limit: 200 }),
    get('owner-pubkey', 'owner', { pov: OWNER, limit: 200 }),
    get('counts-owner-named', 'owner', { pov: 'owner', limit: 200, counts: true }),
    get('owner-limit-2', 'owner', { limit: 2 }),
    get('counts-owner-limit-2', 'owner', { limit: 2, counts: true }),
    get('limit-3', 'owner', { pov: 'everyone', limit: 3 }),
    get('counts-limit-3', 'owner', { pov: 'everyone', limit: 3, counts: true }),
    get('owner-limit-3', 'owner', { limit: 3 }),
    get('limit-all', 'owner', { pov: 'everyone', limit: n }),
    get('limit-all-but-one', 'owner', { pov: 'everyone', limit: n - 1 }),
    get('limit-head', 'owner', { pov: 'everyone', limit: n - 3 }),
    get('limit-0', 'owner', { limit: 0 }),
    get('limit-201', 'owner', { limit: 201 }),
    get('unknown-input', 'owner', { set: seed.keys.dog }),
    get('pov-stranger', 'owner', { pov: STRANGER }),
    get('pov-admin', 'owner', { pov: ADMIN }),
    get('pov-house', 'owner', { pov: 'house' }),
    get('garbage', 'owner', { pov: 'everyone', cursor: 'garbage!!' }),
    get('visitor', 'visitor', { limit: 200 }),
    get('stranger', 'stranger', { limit: 200 }),
    get('admin', 'admin', { limit: 200 }),
    get('admin-counts', 'admin', { limit: 200, counts: true }),
    get('local', 'local', { limit: 200 }),
    get('local-counts', 'local', { limit: 200, counts: true }),
    get('route-cli', 'owner', { counts: true, pov: 'everyone', limit: 5 }),
    get('route-cli-refusal', 'owner', { pov: 'house' }),
    elementsOf('le-cursor', { concept: seed.keys.dog, pov: 'everyone', limit: 1 }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ...le,
  ], [
    { id: 'cli', argv: ['graph', 'list-concepts', '--counts', '--pov', 'everyone', '--limit', '5'] },
    { id: 'cli-refusal', argv: ['graph', 'list-concepts', '--pov', 'house'] },
  ], { spy: true });
  MAIN = { a, seed, file, n, before, after: S.readState(file) };
  return MAIN;
}

// ── PAGED: MAIN's graph paged three ways at once ──
let PAGED = null;
function paged() {
  const { seed } = main();
  if (PAGED) return PAGED;
  PAGED = follow(fileOf(seed), {
    one: { pov: 'everyone', limit: 1 },
    two: { limit: 2 },
    countsTwo: { pov: 'everyone', limit: 2, counts: true },
  });
  return PAGED;
}

// ── the declaration and reads.js, read in a child ──
let DECLARED = null;
function declared() {
  needDecl();
  if (DECLARED) return DECLARED;
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const d = require(${JSON.stringify(DECL)});
    const pick = (r) => r && { code: r.code, status: r.status };
    process.stdout.write('RESULT:' + JSON.stringify({
      inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result, description: d.description,
      R: { limit: R.LIMIT_INPUT, cursor: R.CURSOR_INPUT, pov: R.POV_INPUT, POV: R.POV, invalidCursor: pick(R.INVALID_CURSOR), unknownPov: pick(R.UNKNOWN_POV) },
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-decl-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  assert(x, `the declaration and reads.js load in a child; ${(child.stderr || '').slice(-600)}`);
  DECLARED = x;
  return x;
}

/** The text of a source file with its comments taken out, so prose may name what code may not. */
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

/**
 * Whether `code` takes one of `names` from the module it requires as `rel` (with or without .js): by destructuring
 * the require, by a member of the require itself, or by a member of a name the require is bound to. A require whose
 * value is never used, beside functions of the file's own, takes nothing.
 */
function takes(code, rel, names) {
  const req = `require\\(\\s*['"]${rel.replace(/[./]/g, '\\$&')}(?:\\.js)?['"]\\s*\\)`;
  const any = `(?:${names.join('|')})`;
  if (new RegExp(`\\{[^}]*\\b${any}\\b[^}]*\\}\\s*=\\s*${req}`).test(code)) return true;
  if (new RegExp(`${req}\\s*\\.\\s*${any}\\b`).test(code)) return true;
  const bound = code.match(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*${req}`));
  return !!bound && new RegExp(`(?<![\\w$.])${bound[1].replace(/\$/g, '\\$')}\\s*\\.\\s*${any}\\b`).test(code);
}

const IMPORT_DIR = path.join(ROOT, 'src/operations/catalog/import');
/**
 * Every module `code` requires or imports by a written name, at load or inside a function: require('x'), import('x'),
 * and require(NAME) where the file binds NAME to a written path (the codebase's NOSTR_TOOLS_PATH and WS_PATH idiom).
 */
function requiresOf(code) {
  const out = [];
  const re = /\b(?:require|import)\s*\(\s*(['"`])([^'"`$]*)\1\s*\)/g;
  for (let m = re.exec(code); m; m = re.exec(code)) out.push(m[2]);
  const bound = new Map();
  const bind = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(['"`])([^'"`$]*)\2/g;
  for (let m = bind.exec(code); m; m = bind.exec(code)) bound.set(m[1], m[3]);
  const byName = /\b(?:require|import)\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g;
  for (let m = byName.exec(code); m; m = byName.exec(code)) if (bound.has(m[1])) out.push(bound.get(m[1]));
  return out;
}
/**
 * Why the module `spec`, required from `file`, would reach a relay, or null when it would not. nostr-tools and ws count
 * by any path that names them (the container's /usr/local/lib/node_modules/brainstorm/node_modules/nostr-tools too).
 */
function relayIn(spec, file) {
  const parts = spec.split('/');
  if (parts.includes('nostr-tools')) return 'nostr-tools, which opens relays';
  if (parts.includes('ws')) return 'ws, a WebSocket client';
  if (/strfry/i.test(spec)) return "a strfry module, which reads the instance's own relay";
  if (/relay/i.test(spec)) return 'a module whose path names a relay';
  const at = spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : null;
  if (at && (at === IMPORT_DIR || at.startsWith(IMPORT_DIR + path.sep))) return 'a module of import nostr, which reads relays';
  return null;
}

test('LC1: it is listed for an admin as a GET read for the owner and admins, with inputs concept (story 3), counts, cursor, limit, placement and pov and its refusals; /docs lists it; its limit, cursor and pov and its answer\'s pov are reads.js\'s', () => {
  const { a } = main();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'list-concepts');
  assert(e, `graph list-concepts is listed for an admin (${ADR} Decision 1); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === 'tapestry graph list-concepts', `a GET read for the owner and admins, at ${ROUTE}, as tapestry graph list-concepts (${ADR} Decision 1); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(withTakes(Object.keys(e.inputs).sort()), INPUTS), `its inputs are exactly concept, counts, cursor, identity, limit, placement and pov, and takes may stand beside them (ADR tapestry-explorer-change/0019 Decision 3; ${ADR} Decision 1; ${ADR2} Decision 2 adds placement; ADR tapestry-explorer-read/0003 Decision 1 adds concept; ADR tapestry-explorer-change/0011 Decision 1 adds identity); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['unknown-pov:400', 'invalid-cursor:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c} (plan LC1); got ${show(codes)}`);
  }
  refused(a, 'unknown-input', 400, 'unknown-input', 'set');
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const names = p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null;
    process.stdout.write('RESULT:' + JSON.stringify({ methods: p ? Object.keys(p) : null, names }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const docs = line ? JSON.parse(line) : null;
  assert(docs && same(docs.methods, ['get']), `/docs has GET ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
  assert(same(withTakes(docs.names), INPUTS), `/docs gives its seven query parameters, and takes may stand beside them, concept, counts, cursor, identity, limit, placement and pov; got ${show(docs.names)}`);
  const x = declared();
  for (const input of ['limit', 'cursor', 'pov']) {
    assert(x.inputs[input] && x.R[input] && same(x.inputs[input].schema, x.R[input].schema), `its ${input} input is reads.js's ${input.toUpperCase()}_INPUT (${ADR} Decision 1, Inputs); got ${show(x.inputs[input])}`);
  }
  const counts = x.inputs.counts && x.inputs.counts.schema;
  assert(counts && counts.type === 'boolean' && counts.default === false, `counts is a boolean, false by default (${ADR} Decision 1, Inputs); got ${show(counts)}`);
  const placement = x.inputs.placement && x.inputs.placement.schema;
  assert(placement && placement.type === 'boolean' && placement.default === false, `placement is a boolean, false by default (${ADR2} Decision 2); got ${show(placement)}`);
  for (const r of [x.R.invalidCursor, x.R.unknownPov]) {
    assert(r && x.refusals.some((y) => y && y.code === r.code && y.status === r.status), `it declares reads.js's ${show(r)} (${ADR} Decision 1, Result); got ${show(x.refusals)}`);
  }
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && same(props.pov, x.R.POV), `its answer's pov is reads.js's POV (${ADR} Decision 1, Result); got ${show(props.pov)}`);
});

test('LC2: the owner and an admin get 200 and the same body; the local caller gets 200 too; a visitor gets 401 and a stranger 403', () => {
  const { a } = main();
  const owner = ok(a, 'names-owner');
  const ownerCounts = ok(a, 'counts-owner');
  assert(show(ok(a, 'admin')) === show(owner) && show(ok(a, 'admin-counts')) === show(ownerCounts), `an admin reads exactly what the owner reads (${ADR} Decision 1, access owner-and-admins)`);
  assert(show(ok(a, 'local')) === show(owner) && show(ok(a, 'local-counts')) === show(ownerCounts), 'the direct-local caller gets 200, and the same answer as the owner');
  const v = a.req('visitor');
  const s = a.req('stranger');
  assert(v.status === 401 && v.body && v.body.success === false, `a visitor gets 401 (${ADR} Decision 1; story: only the owner and admins read); got ${v.status} ${show(v.body).slice(0, 200)}`);
  assert(s.status === 403 && s.body && s.body.success === false, `a signed-in stranger gets 403; got ${s.status} ${show(s.body).slice(0, 200)}`);
});

test('LC3: the rows are exactly the seeded concept headers: ListHeader-only, two json tags, no author, no signed record, no superset and a class thread that starts at a Set are rows, the unsigned ones with their counts; no key, the key {} and a lone superset are none', () => {
  const { a, seed } = main();
  const d = ok(a, 'names-everyone');
  const got = keysOf(d.concepts);
  // The test's own setup: dog (made here) and the header with no author carry no signed record, no NostrEvent label and
  // no id; ladder is a placeholder, the NostrEvent label with no created_at and no id, as _nodes.js and the import read
  // one; and every other row's header carries one (conceptListGraph.js's header: the NostrEvent label, an event id and
  // created_at, as src/operations reads one).
  const headerOf = (id) => seed.state.nodes.find((x) => x.props.tapestryKey === seed.keys[id]);
  const held = (id) => CL.PLACEHOLDERS.includes(id);
  const how = (id) => (held(id) ? 'a placeholder: the NostrEvent label with no created_at and no event id' : 'no NostrEvent label, no event id');
  assert(CL.PLACEHOLDERS.length > 0 && CL.PLACEHOLDERS.every((id) => CL.UNSIGNED.includes(id)), `the seed holds a placeholder header among those with no signed record, as this test expects; got ${show(CL.PLACEHOLDERS)}`);
  for (const id of CL.UNSIGNED) {
    const h = headerOf(id);
    const shaped = h && h.props.id === undefined && (held(id) ? h.labels.includes('NostrEvent') && h.props.created_at === undefined : !h.labels.includes('NostrEvent'));
    assert(shaped, `the seed's ${id} header carries no signed record, ${how(id)}, as this test expects; got ${show(h && { labels: h.labels, id: h.props.id, created_at: h.props.created_at })}`);
  }
  const unsigned = seed.rows.filter((r) => !r.signed).map((r) => r.id);
  assert(same(unsigned.sort(), [...CL.UNSIGNED].sort()), `every other seeded row's header carries a signed record, as this test expects; the rows with none: ${show(unsigned)}`);
  assert(new Set(got).size === got.length, `each concept is one row (twin has two supersets, json twice two json tag nodes); got ${got.length} rows, ${new Set(got).size} distinct`);
  for (const id of CL.UNSIGNED) {
    const r = seed.rows.find((x) => x.id === id);
    const row = d.concepts.find((c) => c.tapestryKey === r.tapestryKey);
    assert(row && row.name === r.name, `${id}, whose header carries no signed record (${how(id)}), is a row like any other, named ${show(r.name)} (${ADR} Decision 1, Rows; story: "signed record or not"); got ${show(row)} among ${show(namesOf(d))}`);
  }
  assert(same([...got].sort(), seed.rows.map(keyOf).sort()), `the rows are exactly the ${seed.rows.length} seeded concept headers with a key, with or without a superset (${ADR2} Decision 1, Rows); got ${show(namesOf(d))}`);
  for (const id of ['cat', 'json-twice', 'by-nobody', 'twin']) assert(got.includes(seed.keys[id]), `${id} is a row (a ListHeader-only header; two json tags; no uuid and no author; two supersets)`);
  for (const id of CL.NO_SUPERSET) assert(got.includes(seed.keys[id]), `${id}, a header with no superset (or one whose class thread starts at a node labelled Set alone), is a row (${ADR2} Decision 1, Rows); got ${show(namesOf(d))}`);
  for (const id of ['not-a-superset-target', 'lone-superset']) assert(!got.includes(seed.keys[id]), `${id} is no row (a set, and a superset no header points to)`);
  assert(!got.includes('{}') && !d.concepts.some((c) => c.address === seed.addresses['no-key'] || c.address === seed.addresses['brace-key']), `a header with no tapestryKey, or keyed {}, is no row (${ADR} Decision 1, Rows)`);
  // A header with no signed record is counted as any other, from either point of view (both rows are kept by the owner's).
  for (const [id, pov] of [['counts-everyone', 'everyone'], ['counts-owner', 'owner']]) {
    const c = ok(a, id);
    for (const u of CL.UNSIGNED) {
      const row = c.concepts.find((x) => x.tapestryKey === seed.keys[u]);
      const want = CL.countsOf(u, pov);
      assert(row && same(row.counts, want), `${u}, with no signed record (${how(u)}), is counted from ${pov} as any concept is: ${show(want)}, ${why(u)} (${ADR} Decision 1, Rows and Counts); got ${show(row)}`);
    }
  }
});

test('LC4: a row is a node as the read conventions answer one: tapestryKey, name (tapestryValue before name), address, author and own, its description, and story 3\'s names and hasSuperset', () => {
  const { a, seed } = main();
  const d = ok(a, 'names-everyone');
  for (const c of d.concepts) {
    assert(same(Object.keys(c).sort(), ROW_KEYS), `without counts a row has exactly R.NODE's five facts and its description (${ADR} Decision 1, A row; ${ADR2} Decision 1); got ${show(c)}`);
    const r = seed.rows.find((x) => x.tapestryKey === c.tapestryKey);
    assert(r, `every row is a seeded concept; got ${show(c)}`);
    const want = { tapestryKey: r.tapestryKey, name: r.name, address: r.address, author: r.author, own: r.own, description: r.description };
    const facts = { tapestryKey: c.tapestryKey, name: c.name, address: c.address, author: c.author, own: c.own, description: c.description };
    assert(same(facts, want), `${r.id}: ${show(want)}; got ${show(c)}`);
  }
  const banana = d.concepts.find((c) => c.tapestryKey === seed.keys.banana);
  assert(banana && banana.name === 'Banana', `a header whose tapestryValue is Banana and name zzz is named Banana; got ${show(banana)}`);
  const nobody = d.concepts.find((c) => c.tapestryKey === seed.keys['by-nobody']);
  assert(nobody && nobody.author === null && nobody.address === null && nobody.own === true, `a header with no author and no uuid: author and address null, the instance's own; got ${show(nobody)}`);
});

test('LC5: the rows come by name without case, then the name as written, then tapestryKey, with no name last, and an empty name as no name; pages of 1 and of 2 joined give that order, each row once, the last cursor null', () => {
  const { a, seed } = main();
  const d = ok(a, 'names-everyone');
  const keys = keysOf(d.concepts);
  const at = (id) => keys.indexOf(seed.keys[id]);
  assert(at('apple-upper') >= 0 && at('apple-upper') + 1 === at('apple-title') && at('apple-title') + 1 === at('apple-lower'), `APPLE, Apple, apple: equal without case, they go by the name as written, though their keys run the other way (${ADR} Decision 1, Order); got ${show(namesOf(d))}`);
  assert(at('zebra-low') >= 0 && at('zebra-low') + 1 === at('zebra-high'), `two named zebra go by tapestryKey, the lower first; got ${show(keys.slice(-4))}`);
  assert(at('banana') === at('apple-lower') + 1, `a tapestryValue outranks the name: Banana (named zzz) comes right after apple; got ${show(namesOf(d))}`);
  assert(same(keys.slice(-3), [CL.KEYS.unnamedLow, CL.KEYS.unnamedEmpty, CL.KEYS.unnamedHigh]), `the three rows with no name come last by tapestryKey, the one whose name is the empty string among them (story Deviations: "An empty name sorts and answers as no name"); got ${show(d.concepts.slice(-3))}`);
  const emptyNamed = d.concepts.find((c) => c.tapestryKey === CL.KEYS.unnamedEmpty);
  assert(emptyNamed && emptyNamed.name === null, `a header whose name is the empty string answers a null name (story Deviations); got ${show(emptyNamed)}`);
  assert(same(keys, seed.expected('everyone').map(keyOf)), `from everyone, the whole list in that order; got ${show(namesOf(d))}`);
  const owner = ok(a, 'names-owner');
  assert(same(keysOf(owner.concepts), seed.expected('owner').map(keyOf)), `from the owner, the rows it keeps in the same order; got ${show(namesOf(owner))}`);
  const p = paged();
  assert(p.one.length === seed.rows.length && p.one.every((x) => x.concepts.length === 1), `pages of 1 from everyone: ${seed.rows.length} pages of one row each; got ${p.one.map((x) => x.concepts.length).join(',')}`);
  assert(same(p.one.flatMap((x) => keysOf(x.concepts)), seed.expected('everyone').map(keyOf)), `pages of 1 joined hold every row once, in order, across the case ties, the two zebras and the three unnamed rows; got ${show(p.one.flatMap((x) => namesOf(x)))}`);
  assert(same(p.two.flatMap((x) => keysOf(x.concepts)), seed.expected('owner').map(keyOf)), `pages of 2 from the owner joined hold every kept row once, in order; got ${show(p.two.flatMap((x) => namesOf(x)))}`);
  assert(same(p.countsTwo.flatMap((x) => keysOf(x.concepts)), seed.expected('everyone').map(keyOf)), `pages of 2 of the counts read joined hold every row once, in order; got ${show(p.countsTwo.flatMap((x) => namesOf(x)))}`);
  for (const id of ['one', 'two', 'countsTwo']) assert(p[id][p[id].length - 1].cursor === null, `${id}: the last page's cursor is null`);
});

test('LC6: a page that holds exactly the rows left answers a null cursor', () => {
  const { a, seed, file, n } = main();
  const all = ok(a, 'limit-all');
  assert(all.concepts.length === n && all.cursor === null, `limit ${n} over ${n} rows: all of them and a null cursor (C1; reads.js pageOf reads limit + 1); got ${all.concepts.length} and ${show(all.cursor)}`);
  const less = ok(a, 'limit-all-but-one');
  assert(less.concepts.length === n - 1 && typeof less.cursor === 'string', `limit ${n - 1}: one row is left, so a cursor; got ${less.concepts.length} and ${show(less.cursor)}`);
  const head = ok(a, 'limit-head');
  assert(head.concepts.length === n - 3 && typeof head.cursor === 'string', `limit ${n - 3}: three rows are left; got ${head.concepts.length}`);
  const b = runOver(file, [3, 4, 2].map((limit) => get(`tail-${limit}`, 'owner', { pov: 'everyone', limit, cursor: head.cursor })));
  const order = seed.expected('everyone').map(keyOf);
  const three = ok(b, 'tail-3');
  assert(same(keysOf(three.concepts), order.slice(n - 3)) && three.cursor === null, `exactly 3 left with limit 3: the last 3 and a null cursor (plan LC6); got ${three.concepts.length} and ${show(three.cursor)}`);
  const four = ok(b, 'tail-4');
  assert(same(keysOf(four.concepts), order.slice(n - 3)) && four.cursor === null, `3 left with limit 4: the last 3 and a null cursor; got ${four.concepts.length} and ${show(four.cursor)}`);
  const two = ok(b, 'tail-2');
  assert(same(keysOf(two.concepts), order.slice(n - 3, n - 1)) && typeof two.cursor === 'string', `3 left with limit 2: 2 and a cursor; got ${two.concepts.length} and ${show(two.cursor)}`);
});

test('LC7: a cursor works only for the read and the inputs that made it: the names read refuses the counts read\'s and the reverse, everyone refuses the owner\'s, and garbage, a list-elements cursor and a forged one are refused invalid-cursor', () => {
  const { a, seed, file } = main();
  const names = ok(a, 'limit-3').cursor;
  const counts = ok(a, 'counts-limit-3').cursor;
  const owner = ok(a, 'owner-limit-3').cursor;
  assert(typeof names === 'string' && typeof counts === 'string' && typeof owner === 'string', 'pages of 3 give cursors');
  const [read, scope] = opened(names);
  assert(read === READ && /^[0-9a-f]{16}$/.test(scope), `a cursor is [read, scope, position], as C1 makes one, the read named ${READ}; got ${show([read, scope])}`);
  const leCursor = a.req('le-cursor').body.data.cursor;
  assert(typeof leCursor === 'string', 'list-elements gives a cursor of its own');
  const b = runOver(file, [
    get('same', 'owner', { pov: 'everyone', limit: 3, cursor: names }),
    get('same-counts', 'owner', { pov: 'everyone', limit: 3, counts: true, cursor: counts }),
    get('same-owner', 'owner', { limit: 3, cursor: owner }),
    get('names-to-counts', 'owner', { pov: 'everyone', limit: 3, counts: true, cursor: names }),
    get('counts-to-names', 'owner', { pov: 'everyone', limit: 3, cursor: counts }),
    get('owner-to-everyone', 'owner', { pov: 'everyone', limit: 3, cursor: owner }),
    get('everyone-to-owner', 'owner', { limit: 3, cursor: names }),
    get('list-elements', 'owner', { pov: 'everyone', limit: 3, cursor: leCursor }),
    get('other-read', 'owner', { pov: 'everyone', limit: 3, cursor: sealed(['graph list-elements', scope, opened(names)[2]]) }),
  ]);
  const everyone = seed.expected('everyone').map(keyOf);
  assert(same(keysOf(ok(b, 'same').concepts), everyone.slice(3, 6)), `the names read's cursor pages its own list: rows 4 to 6; got ${show(namesOf(ok(b, 'same')))}`);
  assert(same(keysOf(ok(b, 'same-counts').concepts), everyone.slice(3, 6)), `the counts read's cursor pages its own list; got ${show(namesOf(ok(b, 'same-counts')))}`);
  assert(same(keysOf(ok(b, 'same-owner').concepts), seed.expected('owner').map(keyOf).slice(3, 6)), `the owner's cursor pages the owner's list; got ${show(namesOf(ok(b, 'same-owner')))}`);
  for (const id of ['names-to-counts', 'counts-to-names', 'owner-to-everyone', 'everyone-to-owner', 'list-elements', 'other-read']) {
    refused(b, id, 400, 'invalid-cursor', 'cursor');
  }
  refused(a, 'garbage', 400, 'invalid-cursor', 'cursor');
});

test('LC8: limit 0 and 201 are refused invalid-input naming limit; 200 is answered', () => {
  const { a, n } = main();
  refused(a, 'limit-0', 400, 'invalid-input', 'limit');
  refused(a, 'limit-201', 400, 'invalid-input', 'limit');
  for (const id of ['names-everyone', 'counts-everyone']) {
    const d = ok(a, id);
    assert(d.concepts.length === n && d.cursor === null, `${id}, limit 200: all ${n} rows and a null cursor; got ${d.concepts.length}`);
  }
});

test('LC9: between two pages, a rename moves only that concept, as Amendment 6 says; a concept added before the cursor is not answered, one added after it is; a removal moves no other row', () => {
  needDecl();
  const seed = CL.seedConcepts();
  const file = fileOf(seed);
  const k = seed.keys;
  const LIMIT = 5;
  const order = seed.expected('everyone');
  const first = order.slice(0, LIMIT).map((r) => r.id);
  // The test's own setup: page 1 holds Apple and apple and ends at Banana; mammal and empty come later.
  assert(first.includes('apple-title') && first.includes('apple-lower') && !first.includes('mammal') && !first.includes('empty') && first[LIMIT - 1] === 'banana', `the seed's first page is as this test expects; got ${show(first)}`);
  const p1 = ok(runOver(file, [get('p1', 'owner', { pov: 'everyone', limit: LIMIT })]), 'p1');
  assert(same(keysOf(p1.concepts), order.slice(0, LIMIT).map(keyOf)), `page 1: the first ${LIMIT} in order; got ${show(namesOf(p1))}`);
  const lastRead = order[LIMIT - 1];
  // Between the pages: Apple (read) is renamed to sort after the cursor; mammal (to come) to sort before it; apple
  // (read), Banana (read: the last row of page 1, the cursor's own row) and empty (to come) are removed, header and
  // every relationship it has, since a header with no superset is still a row (ADR tapestry-explorer-read/0002
  // Decision 1); one concept that sorts first and one that sorts last are added. Before the cursor that is one row
  // fewer than page 1 held, so a cursor that counted rows (an offset) or looked its last row up again, rather than a keyset over the
  // order (Decision 1), would miss or repeat a row whose name did not change.
  const st = S.readState(file);
  const nodeAt = (key) => st.nodes.find((x) => x.props.tapestryKey === key);
  nodeAt(k['apple-title']).props.name = 'yak';
  nodeAt(k.mammal).props.name = 'aardvark';
  for (const id of ['apple-lower', 'banana', 'empty']) {
    const eid = nodeAt(k[id]).eid;
    st.nodes = st.nodes.filter((x) => x.eid !== eid);
    st.rels = st.rels.filter((r) => r.from !== eid && r.to !== eid);
  }
  const FIRST = '00000000-0000-4000-8000-000000000000';
  const LAST = 'ffffffff-ffff-4fff-bfff-ffffffffffff';
  for (const [key, name] of [[FIRST, 'aaa first'], [LAST, 'zz last']]) {
    const h = { eid: st.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { kind: 39998, uuid: `39998:${TA}:${name.replace(' ', '-')}`, name, pubkey: TA, tapestryKey: key } };
    const sup = { eid: st.nextEid++, labels: ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], props: { kind: 39999, uuid: `39999:${TA}:${name.replace(' ', '-')}-superset`, name: `${name} superset`, pubkey: TA, tapestryKey: crypto.randomUUID() } };
    st.nodes.push(h, sup);
    st.rels.push({ eid: st.nextEid++, type: 'IS_THE_CONCEPT_FOR', from: h.eid, to: sup.eid, props: {} });
  }
  writeState(file, st);
  const rest = [];
  let cursor = p1.cursor;
  for (let i = 0; cursor && i < 10; i++) {
    const p = ok(runOver(file, [get('next', 'owner', { pov: 'everyone', limit: LIMIT, cursor })]), 'next');
    rest.push(...keysOf(p.concepts));
    cursor = p.cursor;
  }
  assert(cursor === null, 'the pages end with a null cursor');
  const answered = [...keysOf(p1.concepts), ...rest];
  const times = (key) => answered.filter((x) => x === key).length;
  const changed = ['apple-title', 'mammal', 'apple-lower', 'banana', 'empty'];
  for (const r of order) {
    if (changed.includes(r.id)) continue;
    assert(times(r.tapestryKey) === 1, `${r.id}, whose name did not change, is answered exactly once (Amendment 6); answered ${times(r.tapestryKey)} times`);
  }
  assert(times(k['apple-title']) === 2, `Apple, read on page 1 and renamed yak, sorts after the cursor: answered again (Amendment 6); answered ${times(k['apple-title'])} times`);
  assert(times(k.mammal) === 0, `mammal, still to come and renamed aardvark, sorts before the cursor: missed (Amendment 6); answered ${times(k.mammal)} times`);
  assert(times(k['apple-lower']) === 1 && times(k.banana) === 1 && times(k.empty) === 0, `a concept removed after it was read was answered once, the cursor's own row too; one removed before its page is not answered; got ${times(k['apple-lower'])}, ${times(k.banana)} and ${times(k.empty)}`);
  assert(times(FIRST) === 0 && times(LAST) === 1, `a concept added before the cursor is not answered, one added after it is; got ${times(FIRST)} and ${times(LAST)}`);
  // A keyset: what follows page 1 is every row of the changed graph that sorts after page 1's last row, in order.
  const renamed = { 'apple-title': 'yak', mammal: 'aardvark' };
  const now = [
    ...seed.rows.filter((r) => !['apple-lower', 'banana', 'empty'].includes(r.id)).map((r) => ({ tapestryKey: r.tapestryKey, name: renamed[r.id] || r.name })),
    { tapestryKey: FIRST, name: 'aaa first' },
    { tapestryKey: LAST, name: 'zz last' },
  ].sort(CL.byOrder).filter((r) => CL.byOrder(r, lastRead) > 0);
  assert(same(rest, now.map(keyOf)), `after page 1, the pages hold the rows of the changed graph that sort after ${lastRead.name}, in order (${ADR} Decision 1: a keyset); got ${rest.length} rows, wanted ${now.length}`);
});

test('LC10: from everyone, each concept\'s sets, properties and elements are the hand count, to any depth (D7, D43)', () => {
  const { a, seed } = main();
  const d = ok(a, 'counts-everyone');
  assert(d.concepts.length === seed.rows.length, `every row is counted; got ${d.concepts.length}`);
  for (const c of d.concepts) {
    const id = idOf(seed, c.tapestryKey);
    const want = CL.countsOf(id, 'everyone');
    assert(same(c.counts, want), `${id} from everyone: ${show(want)}, ${why(id)} (${ADR} Decision 1, Counts); got ${show(c.counts)}`);
  }
});

test('LC11: from the owner\'s point of view, sets and properties are as from everyone, and elements and leftOut are graph list-elements\' kept and leftOut for the same concept', () => {
  const { a, seed } = main();
  const everyone = ok(a, 'counts-everyone');
  for (const pov of ['owner', 'everyone']) {
    const d = ok(a, `counts-${pov}`);
    assert(same(keysOf(d.concepts), seed.expected(pov).map(keyOf)), `the counts read from ${pov} answers every row that point of view keeps, in order, so each is counted below; got ${show(namesOf(d))}`);
    for (const c of d.concepts) {
      const id = idOf(seed, c.tapestryKey);
      const e = everyone.concepts.find((x) => x.tapestryKey === c.tapestryKey);
      assert(e && c.counts && c.counts.sets === e.counts.sets && c.counts.properties === e.counts.properties, `${id} from ${pov}: sets and properties are structure, counted whoever wrote them, as from everyone (${ADR} Decision 1, Counts); got ${show(c.counts)} against ${show(e && e.counts)}`);
      const le = a.req(`le-${id}-${pov}`);
      const l = le.body && le.body.data;
      assert(le.status === 200 && l && c.counts.elements === l.kept && c.counts.leftOut === l.leftOut, `${id} from ${pov}: elements and leftOut are list-elements' kept and leftOut in the same run (${ADR} Decision 1: _walk.js's countElements); got ${show(c.counts)} against ${show(l && { kept: l.kept, leftOut: l.leftOut })}`);
      const want = CL.countsOf(id, pov);
      assert(same(c.counts, want), `${id} from ${pov}: ${show(want)} by hand; got ${show(c.counts)}`);
    }
  }
});

test('LC12: everyone keeps every row; the owner\'s point of view, the default, leaves out the rows by authors it doesn\'t score; kept and leftOut cover the whole list on every page; an admin\'s or a stranger\'s hex is refused unknown-pov, house invalid-input', () => {
  const { a, seed, n } = main();
  const keep = seed.rows.filter((r) => r.kept).length;
  for (const id of ['names-everyone', 'counts-everyone']) {
    const e = ok(a, id);
    assert(same(e.pov, EVERYONE_POV), `${id}: pov is ${show(EVERYONE_POV)}; got ${show(e.pov)}`);
    assert(e.kept === n && e.leftOut === 0, `${id}: every row kept, none left out; got ${show({ kept: e.kept, leftOut: e.leftOut })}`);
  }
  const d = ok(a, 'names-owner');
  assert(same(d.pov, OWNER_POV), `the default is the owner's point of view, ${show(OWNER_POV)}; got ${show(d.pov)}`);
  assert(d.kept === keep && d.leftOut === n - keep, `from the owner: ${keep} kept, ${n - keep} left out (lo's, noscore's and the admin's: an admin counts by score) (${ADR} Decision 1, Point of view); got ${show({ kept: d.kept, leftOut: d.leftOut })}`);
  for (const id of ['by-lo', 'by-noscore', 'by-admin']) assert(!keysOf(d.concepts).includes(seed.keys[id]), `${id} is left out from the owner's point of view`);
  for (const id of ['by-owner', 'by-hi', 'by-nobody', 'dog']) assert(keysOf(d.concepts).includes(seed.keys[id]), `${id} is kept from the owner's point of view`);
  for (const id of ['owner-named', 'owner-pubkey']) assert(show(ok(a, id)) === show(d), `${id}: pov=owner and the owner's hex answer what the default answers`);
  assert(show(ok(a, 'counts-owner-named')) === show(ok(a, 'counts-owner')), 'the counts read too');
  const c = ok(a, 'counts-owner');
  assert(c.kept === keep && c.leftOut === n - keep, `the counts read from the owner: ${keep} kept, ${n - keep} left out; got ${show({ kept: c.kept, leftOut: c.leftOut })}`);
  for (const id of ['owner-limit-2', 'counts-owner-limit-2']) {
    const x = ok(a, id);
    assert(x.concepts.length === 2 && x.kept === keep && x.leftOut === n - keep, `${id}: a page of 2 still says ${keep} kept and ${n - keep} left out, across the whole list; got ${show({ rows: x.concepts.length, kept: x.kept, leftOut: x.leftOut })}`);
  }
  const p = paged();
  for (const [id, k2, l2] of [['one', n, 0], ['countsTwo', n, 0], ['two', keep, n - keep]]) {
    p[id].forEach((x, i) => assert(x.kept === k2 && x.leftOut === l2, `${id}, page ${i + 1}: ${k2} kept and ${l2} left out, across the whole list; got ${show({ kept: x.kept, leftOut: x.leftOut })}`));
  }
  refused(a, 'pov-stranger', 400, 'unknown-pov', 'pov');
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
});

test('LC13: without counts, counted is false and no row carries counts (each row the node\'s facts, its description, names and hasSuperset); with counts=true, counted is true and every row\'s counts hold exactly sets, properties, elements and leftOut, each a whole number', () => {
  const { a } = main();
  for (const id of ['names-everyone', 'names-owner']) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer is { pov, kept, leftOut, counted, concepts, cursor } (${ADR} Decision 1, Result); got ${show(Object.keys(d))}`);
    assert(d.counted === false, `${id}: counted is false without counts; got ${show(d.counted)}`);
    assert(d.concepts.every((c) => !('counts' in c) && same(Object.keys(c).sort(), ROW_KEYS)), `${id}: no row carries counts unless asked; each is the node's five facts and its description (${ADR2} Decision 1)`);
  }
  for (const id of ['counts-everyone', 'counts-owner']) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer is { pov, kept, leftOut, counted, concepts, cursor }; got ${show(Object.keys(d))}`);
    assert(d.counted === true, `${id}: counted is true with counts=true; got ${show(d.counted)}`);
    for (const c of d.concepts) {
      assert(same(Object.keys(c).sort(), [...ROW_KEYS, 'counts'].sort()), `${id}: a row is the node's five facts, its description and counts (${ADR2} Decision 1); got ${show(c)}`);
      assert(c.counts && same(Object.keys(c.counts).sort(), COUNT_KEYS) && COUNT_KEYS.every((key) => Number.isInteger(c.counts[key]) && c.counts[key] >= 0), `${id}: counts are { sets, properties, elements, leftOut }, each a whole number; got ${show(c.counts)}`);
    }
  }
});

test('LC14: the Explorer\'s two calls, the names at limit 200 and then the counts at limit 50, each followed to the end, answer the same rows in the same order', () => {
  needDecl();
  const seed = CL.seedConcepts({ bulk: 180 });
  const total = seed.rows.length;
  const pages = follow(fileOf(seed), {
    names: { pov: 'everyone', limit: 200 },
    counts: { counts: true, pov: 'everyone', limit: 50 },
  });
  assert(pages.names.length === Math.ceil(total / 200) && pages.counts.length === Math.ceil(total / 50), `${total} rows: ${Math.ceil(total / 200)} names pages and ${Math.ceil(total / 50)} counts pages, each followed to a null cursor (${ADR} Decision 2); got ${pages.names.length} and ${pages.counts.length}`);
  const names = pages.names.flatMap((p) => keysOf(p.concepts));
  const counted = pages.counts.flatMap((p) => p.concepts);
  assert(same(names, seed.expected('everyone').map(keyOf)), `the names read answers every row once, in order; got ${names.length} rows`);
  assert(same(keysOf(counted), names), `the counts read answers the same rows in the same order, so each answer's counts go to the row with the same tapestryKey (${ADR} Decision 2); got ${counted.length} rows`);
  for (const c of counted) {
    const id = idOf(seed, c.tapestryKey);
    assert(same(c.counts, CL.countsOf(id, 'everyone')), `${id}: ${show(CL.countsOf(id, 'everyone'))} on whichever counts page it falls; got ${show(c.counts)}`);
  }
});

test('LC15: it only reads: every statement through graph.read, the graph as it was, no change entry, the spy saw nothing signed, published or read from a key, and its code requires nothing that reaches a relay and opens no WebSocket', () => {
  const { a, before, after } = main();
  ok(a, 'counts-owner');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `list-concepts opens no write transaction (D3; ${ADR} Decision 1, Reads only); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(S.entriesOf(after).length === S.entriesOf(before).length, 'no change entry was recorded');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  // No relay read: the spy can't see one, so the source says it. The read and its walks require nothing that reaches a
  // relay, at load or inside a function: no nostr-tools, no ws, no relay module, no module of the import.
  for (const file of [DECL, ...(fs.existsSync(PARTS) ? [PARTS] : [])]) {
    const name = path.relative(ROOT, file);
    const code = codeOf(fs.readFileSync(file, 'utf8'));
    const specs = requiresOf(code);
    if (file === DECL) assert(specs.length > 0, `${name}: the check reads the modules it requires, and found none (it reads the graph through ../../graph)`);
    for (const spec of specs) {
      const reason = relayIn(spec, file);
      assert(reason === null, `${name} requires ${show(spec)}, ${reason}: a read that only reads the graph reaches no relay (${ADR} Decision 1, Reads only: every statement runs through graph.read)`);
    }
    // Node 22 has a global WebSocket, so a relay can be opened with no require at all.
    assert(!/\bnew\s+WebSocket\s*\(/.test(code), `${name} opens a WebSocket of its own (new WebSocket): a read that only reads the graph reaches no relay (${ADR} Decision 1, Reads only)`);
  }
});

test('LC16: a loop in the class thread ends the walk, and the loop concept answers with each of its sets once', () => {
  const { a, seed } = main();
  assert(keysOf(ok(a, 'names-everyone').concepts).includes(seed.keys.loop), 'loop is a row');
  const row = ok(a, 'counts-everyone').concepts.find((c) => c.tapestryKey === seed.keys.loop);
  assert(row && same(row.counts, CL.countsOf('loop', 'everyone')), `loop: ${show(CL.countsOf('loop', 'everyone'))}, its superset and three sets in a loop each once, one element (${ADR} Decision 1: each walk aggregates distinct end nodes, so a loop ends it); got ${show(row)}`);
});

test('LC17: every answer validates against the declared result', () => {
  const { a } = main();
  const x = declared();
  const schema = x.result && x.result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')} (${ADR} Decision 1, Result); got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const ids = ['names-everyone', 'counts-everyone', 'names-owner', 'counts-owner', 'owner-limit-2', 'counts-owner-limit-2', 'limit-3', 'counts-limit-3', 'limit-all', 'admin', 'admin-counts', 'local', 'route-cli'];
  for (const id of ids) {
    const d = ok(a, id);
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
  const p = paged();
  for (const [id, page] of [['one, page 1', p.one[0]], ['one, last page', p.one[p.one.length - 1]], ['countsTwo, page 1', p.countsTwo[0]]]) {
    assert(valid(page), `${id} validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('LC18: the command graph list-concepts --counts --pov everyone --limit 5 prints the route\'s body; its refusal exits 1 and prints the route\'s', () => {
  const { a } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  const d = ok(a, 'route-cli');
  assert(d.counted === true && d.concepts.length === 5, `--counts with no value is true, and --limit 5 gives five rows; got ${show({ counted: d.counted, rows: d.concepts.length })}`);
  refused(a, 'route-cli-refusal', 400, 'invalid-input', 'pov');
});

test('LC19: one source for the walks: list-concepts.js takes countElements from ./_walk and the walks from ./_conceptParts, which exports setsWalk, propertiesWalk and countParts; neither holds a relationship type or a 64-character hex in its code', () => {
  needDecl();
  assert(fs.existsSync(PARTS), `src/operations/catalog/graph/_conceptParts.js does not exist yet (${ADR} Decision 1, One source for the walks)`);
  const child = spawnSync(process.execPath, ['-e', `
    const P = require(${JSON.stringify(PARTS)});
    process.stdout.write('RESULT:' + JSON.stringify({ setsWalk: typeof P.setsWalk, propertiesWalk: typeof P.propertiesWalk, countParts: typeof P.countParts }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-concepts-parts-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const parts = line ? JSON.parse(line) : null;
  assert(parts && same(parts, { setsWalk: 'function', propertiesWalk: 'function', countParts: 'function' }), `_conceptParts.js exports setsWalk, propertiesWalk and countParts as functions (${ADR} Decision 1); got ${line} ${(child.stderr || '').slice(-300)}`);
  const decl = fs.readFileSync(DECL, 'utf8');
  const declCode = codeOf(decl);
  assert(takes(declCode, './_walk', ['countElements']), `list-concepts.js takes countElements from ./_walk, unchanged, and uses it, rather than requiring ./_walk and counting by a function of its own (${ADR} Decision 1, Counts; Implementation notes)`);
  assert(takes(declCode, './_conceptParts', ['setsWalk', 'propertiesWalk', 'countParts']), `list-concepts.js takes its walks from ./_conceptParts and builds its counts on them, rather than requiring the module and walking by functions of its own (${ADR} Decision 1, One source for the walks)`);
  for (const [name, src] of [['list-concepts.js', decl], ['_conceptParts.js', fs.readFileSync(PARTS, 'utf8')]]) {
    const code = codeOf(src);
    for (const t of TYPES) assert(!new RegExp(`\\b${t}\\b`).test(code), `${name} writes no relationship type into its code: it takes ${t} through relAlias (${ADR} Context; house rule); found ${t}`);
    assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${name} holds no 64-character hex literal (never hardcode the assistant key)`);
  }
});

test('LC20: the docs: reads.js\'s C1 and the catalog\'s Paging bullet name the third exception; the catalog\'s §1 row, and "At a glance" lists list-concepts among the graph reads with counts that agree; the description names describe-concept', () => {
  const readsText = fs.readFileSync(READS, 'utf8');
  const c1 = readsText.slice(readsText.indexOf(' * C1.'), readsText.indexOf(' * C2.'));
  assert(/list-concepts/.test(c1) && /Amendment 6/.test(c1), `reads.js's C1 paragraph names list-concepts and Amendment 6 (${ADR} Implementation notes; ADR 0011 Amendment 6); got ${show(c1.slice(0, 300))}`);
  assert(/search/.test(c1) && /walk/.test(c1) && !/two exceptions/.test(c1), `C1 still names search and walk, and no longer says two exceptions; got ${show(c1.slice(0, 300))}`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const paging = catalog.split('\n').find((l) => /^\s*- \*\*Paging\.\*\*/.test(l)) || '';
  assert(/list-concepts/.test(paging) && /search/.test(paging) && /walk/.test(paging) && !/two exceptions/.test(paging), `the catalog's Paging bullet names list-concepts, search and walk, three exceptions (${ADR} Implementation notes); got ${show(paging.slice(0, 300))}`);
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith('| `list-concepts` |')) || '';
  for (const w of ['`counts?`', '`placement?`', '`pov?`', '`limit?`', '`cursor?`', 'counted', 'kept', 'leftOut', '`description`', '`placement`', 'tapestry-explorer-read/0001', 'tapestry-explorer-read/0002']) {
    assert(row.includes(w), `the catalog's §1 has a list-concepts row naming ${w} (plan LC20); got ${show(row.slice(0, 400))}`);
  }
  assert(row.includes('Built: `GET /api/tapestry/graph/list-concepts`'), `its row says Built: \`GET ${ROUTE}\`; got ${show(row.slice(-300))}`);
  assert(!/with a superset/.test(row), `its row no longer says the read lists only concepts with a superset: every concept header is a row (${ADR2} Decision 1); got ${show(row.slice(0, 300))}`);
  // The counts come from the catalog's own rows, never a literal (story test-suite-hermeticity #5).
  const counted = OC.countedProblems(catalog, 'Graph reads', ['list-concepts']);
  assert(counted.length === 0, `"At a glance" counts list-concepts among the graph reads; ${counted.join('; ')}`);
  needDecl();
  const x = declared();
  assert(/describe-concept/.test(String(x.description)), `the declaration's description names describe-concept, since the two count properties differently (${ADR} Decision 1); got ${show(String(x.description).slice(0, 300))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
