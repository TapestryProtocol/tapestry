'use strict';
/**
 * graph list-nodes: every node of the graph, a page at a time, filtered by label and by name, sorted by name or by
 * labels, each row with its kind, its worked-out name, its labels, its concepts and its description (story
 * tapestry-explorer-nodes #1). Its own suite (ADR graph-operations-foundation/0001 Decision 12), run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0001-the-nodes-table-a-paged-read-of-every-node.md
 *          (Decisions 1 to 5, and its Amendment 1: a person node's row shows no stored name), with Amendment 7 to ADR
 *          graph-operations-first-slice/0011
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/1-the-nodes-table.test-plan.md (LN1-LN21)
 *
 * Stack-free. Every request goes through test/helpers/operationsHarness.js, with the real central check and the real
 * catalog, over the graph test/helpers/nodesTableGraph.js seeds, every statement run by test/helpers/cypherEngine.js
 * (graphFake { engine: 'cypher' }). The harness adds no installed-firmware list (firmwareList false), so the rows are the
 * seed's alone; firmwareUuid('word') is then the kernel's address, 39998:<TA>:word. The seed's header holds the table of
 * every node with its hand answers. Offset paging needs no cursor, so every page a test reads is asked for in one run.
 * The story's check figures (29,320 rows, 12 outside, 3 placeholders, 855 person nodes) come from the owner's instance
 * and are confirmed at review, not here.
 *
 * B11's order is A11.4's (conceptOrder in _conceptParts.js, on branch A11.4-one-word-marks when this suite was
 * written). The seed's hand answer for it was worked out from that rule, not by calling it.
 *
 *   LN1  listed for an admin as a GET read for the owner and admins, with its eight inputs and their schemas (words
 *        among them, story tapestry-explorer-validation #1), and its refusals; /docs lists the eight parameters; limit
 *        and pov are reads.js's, and so is the answer's pov
 *   LN2  the rows are every keyed TapestryNode, once; nodes keyed '' or '{}', or with no key, are no row; total counts
 *        the keyed rows
 *   LN3  the answer's key set and each row's key set; labels A to Z without case, TapestryNode included; R.NODE's facts,
 *        a person node's name null though it holds one (Amendment 1)
 *   LN4  each row's kind is the hand answer's; the six kinds; a NostrUser a concept reaches is a person node; a node only
 *        word reaches is a word; both of R1's placeholder forms; a named and an unnamed node no concept reaches are
 *        outside
 *   LN5  each W7 form, built from WORDS.W7 and MONTHS: json and other tag nodes, change entries in two months, two
 *        person nodes (one holding a name, Amendment 1), a placeholder named by one header and by two (the first name by
 *        code point)
 *   LN6  each null case of Decision 3's table, and every word and outside row, gives a null workedOutName
 *   LN7  the order by name, read across every page of 3, both ways: three groups, case, change entries by time, a person
 *        node by its worked-out name in the second group, the last tie by tapestryKey
 *   LN8  the order by labels, both ways: the Labels cell's words, ties in the name order A to Z
 *   LN9  labels: one, two that share no node (total a plain sum), one only keyless nodes carry, one no node carries,
 *        TapestryNode with another
 *   LN10 total and matched, with and without a filter and labels
 *   LN11 the filter: own and worked-out names, case ignored both ways, a date, no shown name matches only ''; a person
 *        node's stored name matches nothing and its pubkey's first 8 characters match it; pages of 2 by offset give every
 *        matched row once, in LN7's order
 *   LN12 an offset at or past the end answers the last page; nothing matched answers offset 0 and no row
 *   LN13 concepts in B11's order, word included; word alone; [] for every row that is not a word; wordKey, and null with
 *        no concept word
 *   LN14 description: an element's description tag, a header's from headersByKey, '' and none as null
 *   LN15 pov=owner leaves out the other author's node from total, matched and the rows; pov is echoed; owner is the
 *        default
 *   LN16 refusals: unknown-pov, invalid-input for each malformed input, unknown-input for cursor, 401 and 403
 *   LN17 every answer validates against the declared result
 *   LN18 it only reads, and signs nothing
 *   LN19 one source: r1.js exports PLACEHOLDER, the bare-placeholder test R1 runs; list-nodes.js takes something from ./_nodeRows (story
 *        tapestry-explorer-validation #1), and list-nodes.js and _nodeRows.js, read together, take PLACEHOLDER,
 *        conceptsOf, placementGraph, conceptOrder, W7 and MONTHS from their modules, define none of the first four,
 *        write no copy of W7 or the months, and hold no 64-character hex
 *   LN20 the docs: reads.js's C1 and the catalog's Paging bullet name the fourth exception; the catalog's §1 row; "At a
 *        glance" counts it
 *   LN21 the command graph list-nodes prints the route's body, refusals included
 *
 * ADR Amendment 3 (2026-12-12, after staging): one read works through at most 50,000 nodes. LN3 and LN17 now read the
 * answer's three new keys, bound, held and listed. A large graph is the seed padded with plain person nodes past the
 * bound (nodesTableGraph.js's opts.tapestryNodes); its statements are read from the fake's log.
 *   LN22 _storedCounts.js: BOUND, quoteLabel, storedCounts and the statements it sends
 *   LN23 a large graph past the bound: listed false, held, null total and matched, no rows, and only CALL db.labels(),
 *        the word header and stored counts sent; a label db.labels() does not list holds 0
 *   LN24 a large graph within the bound lists the small graph's very rows, held the sum of the labels' stored counts
 *   LN25 a large graph's total and page statements start from the asked labels, never from every TapestryNode
 *   LN26 exactly 50,000 is not large: Decision 5's statements, held 50,000; every small-graph answer carries the keys
 *   LN27 the declaration and the catalog name the bound; total and matched may be null
 *   LN28 one source: BOUND, quoteLabel and storedCounts come from ./_storedCounts
 *
 * Story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decisions 3 and 5; plan
 * engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md, "The earlier
 * stories' suites") adds the input words, a boolean, true by default: with false, every row of the kind word leaves
 * total, matched and the page, and nothing else changes, so the Nodes tab's marks sort can list the rows that are not
 * words after the words it holds. LN1 now counts eight inputs, words' schema among them; LN19 reads list-nodes.js and
 * the new shared module _nodeRows.js together for its one-source checks, and requires list-nodes.js to take something
 * from ./_nodeRows. Each new test checks first that the declaration has the words input. The hand answer with words
 * false is seed.expected.query's with the word rows taken out (rover, lonely and unnamed-word on the Nodes seed).
 *   LN29 words=false lists the rows of every other kind: on five views (no labels, labels ListItem, the filter o, by
 *        labels Z to A, from the owner) total, matched and the rows are the hand answer with the word rows taken out
 *   LN30 the words input's default: words=true and no words both answer exactly today's rows, totals and offset on the
 *        same five views
 *   LN31 paging with words=false: across every page of 3, each row once, in the hand order; an offset at or past the
 *        end answers the last page
 *   LN32 a graph with no concept word: words=false keeps lonely, now outside, and leaves out rover and unnamed-word
 *   LN33 a graph of 50,001 TapestryNodes: words=false with no labels answers listed false with held and bound as LN23's;
 *        with labels NostrEventTag it answers LN24's rows
 *   LN34 words=maybe is invalid-input naming words; the summary or the description says what words does; the command
 *        graph list-nodes --words=false --limit 3 --pov everyone prints the route's body, with no word row
 *
 * EXPECTED NOW for that story (pre-implementation): LN1 fails, since the declaration has seven inputs and no words;
 * LN19 fails on src/operations/catalog/graph/_nodeRows.js, which does not exist yet (Decision 5); LN29 to LN34 fail at
 * their first step, which checks that list-nodes declares the words input (Decision 3). LN2 to LN18 and LN20 to LN28
 * pass.
 *
 * EXPECTED NOW: every test fails, each for a reason this story's code removes. LN1 to LN4, LN6 to LN18 and LN21 fail at
 * their first step, which checks that src/operations/catalog/graph/list-nodes.js exists (ADR Decision 1), before any
 * request is sent. LN5 fails first on src/lib/explorerWords.js, which has no W7 and no MONTHS yet (Decision 3). LN19
 * fails first on src/operations/brain-rules/r1.js, which exports no PLACEHOLDER yet (Decision 2). LN20 fails on the
 * docs: reads.js's C1 paragraph does not name list-nodes yet (Decision 5).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedNodes, stored } = require('../../helpers/nodesTableGraph');

const { ROOT, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-nodes');

const NAME = 'list-nodes';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const R1 = path.join(ROOT, 'src/operations/brain-rules/r1.js');
const WORDS_FILE = path.join(ROOT, 'src/lib/explorerWords.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ADR = 'ADR tapestry-explorer-nodes/0001';
const NODE_KEYS = ['address', 'author', 'name', 'own', 'tapestryKey'];
const ROW_KEYS = [...NODE_KEYS, 'concepts', 'description', 'kind', 'labels', 'workedOutName'].sort();
const ANSWER_KEYS = ['bound', 'held', 'listed', 'matched', 'nodes', 'offset', 'pov', 'total', 'wordKey'];
// words: story tapestry-explorer-validation #1 (ADR tapestry-explorer-validation/0001 Decision 3).
const INPUTS = ['dir', 'filter', 'labels', 'limit', 'offset', 'pov', 'sort', 'words'];
const KINDS = ['tag-node', 'change-entry', 'person-node', 'placeholder', 'word', 'outside'];
/** The schemas the test plans fix ("Names this plan fixes"; ADR Implementation notes); words is story tapestry-explorer-validation #1's. */
const SCHEMAS = {
  labels: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 100 }, maxItems: 20 },
  filter: { type: 'string', maxLength: 200, default: '' },
  sort: { type: 'string', enum: ['name', 'labels'], default: 'name' },
  dir: { type: 'string', enum: ['asc', 'desc'], default: 'asc' },
  offset: { type: 'integer', minimum: 0, default: 0 },
  words: { type: 'boolean', default: true },
};
const VADR = 'ADR tapestry-explorer-validation/0001';
/** R1's bare-placeholder test as r1.js runs it (shared with export/_scope.js's barePlaceholderCypher). */
const PLACEHOLDER_TEXT = "(('NostrEvent' IN labels(n) AND n.created_at IS NULL AND NOT coalesce(n.name > '', false) AND NOT coalesce(n.tapestryValue > '', false) AND NOT coalesce(n.content > '', false) AND NOT EXISTS { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) }) OR (n.created_at IS NULL AND coalesce(n.uuid > '', false) AND size(labels(n)) = 1))";
/** The seed's rows, and how many pages of 3 they fill. */
const ROWS = 33;
const PAGES_OF_3 = Math.ceil(ROWS / 3);

/** JSON with every object's keys sorted, so a comparison holds whatever order an answer writes its keys in. */
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));
const same = (a, b) => canon(a) === canon(b);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

/**
 * The Explorer's words for the worked-out names, read when a test needs them: WORDS.W7's five forms and MONTHS (ADR
 * Decision 3; test plan, "Names this plan fixes").
 */
function words() {
  const W = require(WORDS_FILE);
  assert(Array.isArray(W.WORDS && W.WORDS.W7) && W.WORDS.W7.length === 5 && W.WORDS.W7.every((x) => typeof x === 'string'), `src/lib/explorerWords.js has no WORDS.W7 yet, the five worked-out names of the words file's §1.1 (${ADR} Decision 3); got ${show(W.WORDS && W.WORDS.W7)}`);
  assert(Array.isArray(W.MONTHS) && W.MONTHS.length === 12, `src/lib/explorerWords.js exports no MONTHS yet, the twelve three-letter month names beside WORDS (${ADR} Decision 3); got ${show(W.MONTHS)}`);
  return W;
}
/** A worked-out name built from WORDS.W7 and MONTHS: a date as the words file writes one, "8 Dec 2026, 20:14 UTC" (§2.8). */
function workedText(w, W) {
  if (w.form === 2) {
    const at = w.values.at;
    const date = `${Number(at.slice(8, 10))} ${W.MONTHS[Number(at.slice(5, 7)) - 1]} ${at.slice(0, 4)}, ${at.slice(11, 13)}:${at.slice(14, 16)} UTC`;
    return W.fill(W.WORDS.W7[2], { operation: w.values.operation, date });
  }
  return W.fill(W.WORDS.W7[w.form], w.values);
}

/** A query string; a list becomes one value for each item, as the CLIs send one. */
const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    for (const x of [].concat(v)) u.append(k, String(x));
  }
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
/** One harness run of `requests` (and `cli`) over the graph in `file`, every statement on the Cypher engine. */
const runOver = (file, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir: tmp(`${NAME}-run-`) }));

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.nodes), `${id} answers { pov, wordKey, total, matched, offset, nodes, bound, held, listed } (${ADR} Decision 1, Amendment 3); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}

const all = { pov: 'everyone', limit: 200 };
const TAGS = { pov: 'everyone', labels: ['NostrEventTag'], limit: 3 };
const pagesOf = (prefix, params, limit, n) => Array.from({ length: n }, (_, i) => get(`${prefix}-${i}`, { ...params, limit, offset: i * limit }));

// ── MAIN: one seeded graph, every request the tests read, the command, with the spy ──
let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = seedNodes();
  const file = seed.file(tmp(`${NAME}-main-`));
  const before = S.readState(file);
  const a = runOver(file, [
    get('all', all),
    get('all-owner', { pov: 'owner', limit: 200 }),
    get('default', {}),
    ...pagesOf('name-asc', { pov: 'everyone' }, 3, PAGES_OF_3),
    ...pagesOf('name-desc', { pov: 'everyone', dir: 'desc' }, 3, PAGES_OF_3),
    get('labels-asc', { ...all, sort: 'labels' }),
    get('labels-desc', { ...all, sort: 'labels', dir: 'desc' }),
    get('one-label', { ...all, labels: ['NostrUser'] }),
    get('two-labels', { ...all, labels: ['NostrEventTag', 'GraphChange'] }),
    get('keyless-label', { ...all, labels: ['LegacyNode'] }),
    get('no-such-label', { ...all, labels: ['NoSuchLabel'] }),
    get('every-label', { ...all, labels: ['TapestryNode', 'GraphChange'] }),
    get('filter-rover', { ...all, filter: 'rOvEr' }),
    get('filter-zebra', { ...all, filter: 'ZEBRA' }),
    get('filter-date', { ...all, filter: 'Dec 2026' }),
    get('filter-o', { ...all, filter: 'o' }),
    get('filter-ada', { ...all, filter: 'Ada' }),
    get('filter-owner-8', { ...all, filter: S.OWNER.slice(0, 8) }),
    get('filter-nothing', { ...all, filter: 'nothing holds this' }),
    get('tags-rover', { ...all, labels: ['NostrEventTag'], filter: 'rover' }),
    get('two-node', { ...all, labels: ['NostrEventTag', 'GraphChange'], filter: 'node' }),
    ...pagesOf('node-2', { pov: 'everyone', filter: 'node' }, 2, 3),
    get('past-9', { ...TAGS, offset: 9 }),
    get('past-100', { ...TAGS, offset: 100 }),
    get('at-8', { ...TAGS, offset: 8 }),
    get('in-7', { ...TAGS, offset: 7 }),
    get('in-6', { ...TAGS, offset: 6 }),
    get('first-0', { ...TAGS, offset: 0 }),
    get('nothing-6', { pov: 'everyone', filter: 'nothing holds this', limit: 3, offset: 6 }),
    get('owner-listitem', { pov: 'owner', labels: ['ListItem'], limit: 200 }),
    get('everyone-listitem', { ...all, labels: ['ListItem'] }),
    get('owner-their', { pov: 'owner', filter: 'their', limit: 200 }),
    get('everyone-their', { ...all, filter: 'their' }),
    get('pov-admin', { pov: ADMIN }),
    get('pov-house', { pov: 'house' }),
    get('labels-21', { labels: Array.from({ length: 21 }, (_, i) => `Label${i}`) }),
    get('label-101', { labels: ['L'.repeat(101)] }),
    get('label-empty', { labels: [''] }),
    get('filter-201', { filter: 'f'.repeat(201) }),
    get('sort-kind', { sort: 'kind' }),
    get('dir-up', { dir: 'up' }),
    get('offset-minus-1', { offset: -1 }),
    get('limit-0', { limit: 0 }),
    get('limit-201', { limit: 201 }),
    get('cursor', { cursor: 'abc' }),
    get('visitor', all, 'visitor'),
    get('stranger', all, 'stranger'),
    get('admin', all, 'admin'),
    get('route-cli', { labels: ['NostrEventTag', 'GraphChange'], filter: 'node', sort: 'labels', dir: 'desc', offset: 0, limit: 5, pov: 'everyone' }),
    get('route-cli-refusal', { sort: 'kind' }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  ], [
    { id: 'cli', argv: ['graph', NAME, '--labels', 'NostrEventTag', '--labels', 'GraphChange', '--filter', 'node', '--sort', 'labels', '--dir', 'desc', '--offset', '0', '--limit', '5', '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--sort', 'kind'] },
  ], { spy: true });
  const idOf = new Map(Object.entries(seed.keys).map(([i, k]) => [k, i]));
  MAIN = { a, seed, file, before, after: S.readState(file), idOf: (key) => idOf.get(key) || `(no seeded row: ${key})` };
  return MAIN;
}
const idsOf = (d, idOf) => d.nodes.map((r) => idOf(r.tapestryKey));

// ── the declaration and reads.js, read in a child ──
let DECLARED = null;
function declared() {
  needDecl();
  if (DECLARED) return DECLARED;
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const pick = (r) => r && { code: r.code, status: r.status };
    process.stdout.write('RESULT:' + JSON.stringify({
      inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result, summary: d.summary, description: d.description,
      docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null,
      R: { limit: R.LIMIT_INPUT, pov: R.POV_INPUT, POV: R.POV, unknownPov: pick(R.UNKNOWN_POV) },
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const x = line ? JSON.parse(line) : null;
  assert(x, `the declaration and reads.js load in a child; ${(child.stderr || '').slice(-600)}`);
  DECLARED = x;
  return x;
}

/** The text of a source file with its comments taken out, so prose may name what code may not. */
const codeOf = (src) => S.stripComments(src);
/**
 * Whether `code` takes one of `names` from the module it requires as `rel` (with or without .js): by destructuring
 * the require, by a member of the require itself, or by a member of a name the require is bound to.
 */
function takes(code, rel, names) {
  const req = `require\\(\\s*['"]${rel.replace(/[./]/g, '\\$&')}(?:\\.js)?['"]\\s*\\)`;
  const any = `(?:${names.join('|')})`;
  if (new RegExp(`\\{[^}]*\\b${any}\\b[^}]*\\}\\s*=\\s*${req}`).test(code)) return true;
  if (new RegExp(`${req}\\s*\\.\\s*${any}\\b`).test(code)) return true;
  const bound = code.match(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*${req}`));
  return !!bound && new RegExp(`(?<![\\w$.])${bound[1].replace(/\$/g, '\\$')}\\s*\\.\\s*${any}\\b`).test(code);
}

test('LN1: it is listed for an admin as a GET read for the owner and admins, with inputs labels, filter, sort, dir, offset, limit, pov and words, each with the schema the plans fix (words a boolean, true by default), and its refusals; /docs lists the eight parameters; limit, pov and the answer\'s pov are reads.js\'s', () => {
  const { a } = main();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}, as tapestry graph ${NAME} (${ADR} Decision 1); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are exactly ${INPUTS.join(', ')}: no cursor, since it pages by offset (${ADR} Decisions 1 and 5), and words, which leaves the word rows out (${VADR} Decision 3); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['unknown-pov:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c} (plan LN1); got ${show(codes)}`);
  }
  const x = declared();
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its eight query parameters; got ${show(x.docs)}`);
  for (const [input, schema] of Object.entries(SCHEMAS)) {
    const why = input === 'words' ? `${VADR} Decision 3; its test plan, "Names this plan fixes"` : `test plan, "Names this plan fixes"; ${ADR} Implementation notes`;
    assert(x.inputs[input] && same(x.inputs[input].schema, schema), `its ${input} input's schema is ${show(schema)} (${why}); got ${show(x.inputs[input] && x.inputs[input].schema)}`);
  }
  for (const input of ['limit', 'pov']) {
    assert(x.inputs[input] && x.R[input] && same(x.inputs[input].schema, x.R[input].schema), `its ${input} input is reads.js's ${input.toUpperCase()}_INPUT (${ADR} Decision 1, Inputs); got ${show(x.inputs[input])}`);
  }
  assert(x.R.unknownPov && x.refusals.some((r) => r && r.code === x.R.unknownPov.code && r.status === x.R.unknownPov.status), `it declares reads.js's ${show(x.R.unknownPov)} (${ADR} Decision 1, Refusals); got ${show(x.refusals)}`);
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && same(props.pov, x.R.POV), `its answer's pov is reads.js's POV; got ${show(props.pov)}`);
});

test('LN2: the rows are every keyed TapestryNode, once, whoever wrote it; nodes keyed \'\' or \'{}\', or with no key, are no row; total with no labels counts the keyed rows', () => {
  const { a, seed, idOf } = main();
  const d = ok(a, 'all');
  const got = d.nodes.map((r) => r.tapestryKey);
  assert(new Set(got).size === got.length, `each node is one row; got ${got.length} rows, ${new Set(got).size} distinct`);
  assert(same([...got].sort(), Object.values(seed.keys).sort()), `the rows are exactly the seed's ${Object.keys(seed.keys).length} keyed nodes (${ADR} Decision 1, Rows): every kind, every author; got ${show(idsOf(d, idOf))}`);
  const keyless = d.nodes.filter((r) => /^legacy /.test(String(r.name)) || ['', '{}'].includes(r.tapestryKey));
  assert(keyless.length === 0, `a node keyed '', keyed '{}' or with no key is no row (${ADR} Decision 1, Rows); got ${show(keyless)}`);
  assert(d.total === ROWS && d.matched === ROWS, `total counts every keyed row with no labels, ${ROWS}; got total ${show(d.total)}, matched ${show(d.matched)}`);
});

test('LN3: the answer is { pov, wordKey, total, matched, offset, nodes }; a row is R.NODE\'s five facts with labels, kind, workedOutName, concepts and description, and no other key; labels hold every stored label, TapestryNode included, A to Z without case, then as written', () => {
  const { a, seed, idOf } = main();
  const d = ok(a, 'all');
  assert(same(Object.keys(d).sort(), ANSWER_KEYS), `the answer is ${show(ANSWER_KEYS)}, in that key set and no other (${ADR} Decision 1, Answer); got ${show(Object.keys(d))}`);
  const wrong = [];
  for (const r of d.nodes) {
    const id = idOf(r.tapestryKey);
    if (!same(Object.keys(r).sort(), ROW_KEYS)) wrong.push(`${id}: keys ${show(Object.keys(r))}`);
    if (!Array.isArray(r.labels) || !same(r.labels, [...r.labels].sort(labelOrder)) || !r.labels.includes('TapestryNode')) wrong.push(`${id}: labels ${show(r.labels)} are not A to Z without case, then as written, with TapestryNode`);
    const h = seed.expected.rows[id];
    if (!h) continue;
    if (!same(r.labels, h.labels)) wrong.push(`${id}: labels ${show(r.labels)}, want ${show(h.labels)}`);
    for (const f of NODE_KEYS) if (r[f] !== h[f]) wrong.push(`${id}: ${f} ${show(r[f])}, want ${show(h[f])}`);
  }
  assert(wrong.length === 0, `each row is R.NODE (address, author, name, own, tapestryKey) with labels, kind, workedOutName, concepts and description, and no other key (${ADR} Decision 1, A row; test plan, "Names this plan fixes"): ${wrong.join('; ')}`);
  const owner = d.nodes.find((r) => r.tapestryKey === seed.keys['person-owner']);
  assert(owner && owner.name === null, `person-owner holds the name Ada, but a person node's row answers name null, whatever the node holds (${ADR} Amendment 1); got ${show(owner && owner.name)}`);
  const persons = d.nodes.filter((r) => r.kind === 'person-node' && r.name !== null);
  assert(persons.length === 0, `every person node's row answers name null (${ADR} Amendment 1); got ${show(persons.map((r) => `${idOf(r.tapestryKey)}: ${r.name}`))}`);
});

test('LN4: each row\'s kind is the hand answer: tag-node, change-entry, person-node, placeholder, word or outside, the first that fits (Decision 2); a NostrUser a concept reaches is a person node; a node only word reaches is a word; R1\'s two placeholder forms; a named and an unnamed node no concept reaches are both outside', () => {
  const { a, seed, idOf } = main();
  const d = ok(a, 'all');
  const kindOf = (id) => { const r = d.nodes.find((x) => x.tapestryKey === seed.keys[id]); return r ? r.kind : '(no row)'; };
  const named = [
    ['person-hi', 'person-node', 'a NostrUser that animal\'s superset reaches through HAS_ELEMENT: a person node, whatever reaches it (B20)'],
    ['lonely', 'word', 'a node that only the concept word reaches: a word (the story\'s accepted call on D53)'],
    ['placeholder-dog', 'placeholder', 'NostrEvent with no created_at: R1\'s first form'],
    ['placeholder-alone', 'placeholder', 'TapestryNode alone, with an address and no created_at: R1\'s second form, which _nodes.js\'s whoseNode does not tell'],
    ['stray', 'outside', 'a named item no concept reaches (D53)'],
    ['stray-unnamed', 'outside', 'an unnamed item no concept reaches (D53)'],
    ['loose-set', 'outside', 'a Set no concept reaches (D53)'],
    ['dog', 'outside', 'a concept header no concept reaches (D53)'],
    ['rover-json', 'tag-node', 'a NostrEventTag'],
    ['change-dec', 'change-entry', 'a GraphChange'],
    ['rover', 'word', 'an element dog, animal and word reach'],
  ];
  for (const [id, kind, why] of named) assert(kindOf(id) === kind, `${id} is ${kind}: ${why} (${ADR} Decision 2); got ${show(kindOf(id))}`);
  const wrong = d.nodes.filter((r) => !KINDS.includes(r.kind) || r.kind !== (seed.expected.rows[idOf(r.tapestryKey)] || {}).kind);
  assert(wrong.length === 0, `every row's kind is one of ${KINDS.join(', ')} and the hand answer's (${ADR} Decision 2): ${wrong.map((r) => `${idOf(r.tapestryKey)} reads ${show(r.kind)}, want ${show((seed.expected.rows[idOf(r.tapestryKey)] || {}).kind)}`).join('; ')}`);
  for (const k of KINDS) assert(d.nodes.some((r) => r.kind === k), `some row is ${k}`);
});

test('LN5: each W7 form, its text built from WORDS.W7 and MONTHS: "json tag node of Rover", "name tag node of Rover", a change entry\'s "graph update-node · 8 Dec 2026, 20:14 UTC" (no leading zero on the day, the hour and minute keep theirs) and one in another month, "person " + 8 characters + "…", and a placeholder named by one header and by two (the first name by code point)', () => {
  const W = words();
  const { a, seed } = main();
  const d = ok(a, 'all');
  const rowOf = (id) => d.nodes.find((x) => x.tapestryKey === seed.keys[id]) || null;
  const formed = Object.values(seed.expected.rows).filter((h) => h.worked);
  const setup = formed.filter((h) => workedText(h.worked, W) !== h.workedOutName);
  assert(setup.length === 0, `the seed's hand answers agree with WORDS.W7 and MONTHS, as this test expects: ${setup.map((h) => `${h.id}: hand ${show(h.workedOutName)}, words ${show(workedText(h.worked, W))}`).join('; ')}`);
  const why = {
    'rover-json': 'W7\'s first form, for a json tag node: the C3 name of the node that points to it through HAS_TAG',
    'animal-json': 'W7\'s first form, of a concept header',
    'rover-name': 'W7\'s second form, {type} from the tag node\'s type',
    'rover-description': 'W7\'s second form, a description tag node',
    'change-dec': 'W7\'s third form: the day with no leading zero, the month\'s first three letters, the year, then the hour and minute in UTC',
    'change-mar': 'W7\'s third form, in another month, its hour keeping its leading zero',
    'change-other': 'W7\'s third form, another operation',
    'person-hi': 'W7\'s fourth form: the first 8 characters of its pubkey',
    'person-owner': 'W7\'s fourth form from its pubkey, though the node holds the name Ada: a person node\'s row shows no stored name (Amendment 1)',
    'placeholder-dog': 'W7\'s fifth form: the C3 name of the node that points to it through REFERENCES',
    'placeholder-zebra': 'W7\'s fifth form, named by two headers: Zebra sorts before animal by code point, so Zebra is taken',
  };
  const wrong = [];
  for (const h of formed) {
    const want = workedText(h.worked, W);
    const r = rowOf(h.id);
    if (!r || r.workedOutName !== want) wrong.push(`${h.id} reads ${show(r && r.workedOutName)}, want ${show(want)}: ${why[h.id] || 'W7'}`);
  }
  assert(wrong.length === 0, `each worked-out name is W7's form, filled (${ADR} Decision 3): ${wrong.join('; ')}`);
});

test('LN6: a null workedOutName for each null case of Decision 3: a tag node no node points to, one whose type is \'\', one of a node with no name; a change entry whose operation is not text, one whose at is short; a person node with no pubkey; a placeholder no node points to; a tag node with a name of its own; every word and outside row', () => {
  const { a, seed, idOf } = main();
  const d = ok(a, 'all');
  const rowOf = (id) => d.nodes.find((x) => x.tapestryKey === seed.keys[id]) || null;
  const cases = [
    ['orphan-tag', 'a tag node no node points to'],
    ['rover-untyped', 'a tag node whose type is \'\''],
    ['unnamed-description', 'a tag node of a node with no name'],
    ['change-no-operation', 'a change entry whose operation is 42, not text'],
    ['change-short-at', 'a change entry whose at is \'2026-12-08\', shorter than 16 characters'],
    ['person-no-pubkey', 'a person node with no pubkey'],
    ['placeholder-alone', 'a placeholder no node points to'],
    ['pinned-tag', 'a tag node with a name of its own, "pinned tag", though Rover, which points to it, would give it one'],
    ['rover', 'a word with a name'],
    ['unnamed-word', 'a word with no name'],
    ['stray-unnamed', 'an outside row with no name'],
    ['stray', 'an outside row with a name'],
  ];
  const wrong = cases.filter(([id]) => !rowOf(id) || rowOf(id).workedOutName !== null).map(([id, why]) => `${id} (${why}) reads ${show(rowOf(id) && rowOf(id).workedOutName)}`);
  assert(wrong.length === 0, `each of Decision 3's null cases gives workedOutName null (${ADR} Decision 3): ${wrong.join('; ')}`);
  const others = d.nodes.filter((r) => ['word', 'outside'].includes(r.kind) && r.workedOutName !== null);
  assert(others.length === 0, `every word and outside row has a null workedOutName (${ADR} Decision 3); got ${show(others.map((r) => `${idOf(r.tapestryKey)}: ${r.workedOutName}`))}`);
  const hand = d.nodes.filter((r) => seed.expected.rows[idOf(r.tapestryKey)] && seed.expected.rows[idOf(r.tapestryKey)].workedOutName === null && r.workedOutName !== null);
  assert(hand.length === 0, `every row the hand answer gives no worked-out name has none; got ${show(hand.map((r) => `${idOf(r.tapestryKey)}: ${r.workedOutName}`))}`);
});

test('LN7: by name, read across every page of 3: own names first, then worked-out names, then neither, in either direction; inside a group the shown name lowercased, then as written; change entries of one operation oldest first; the last tie by tapestryKey; desc reverses inside each group', () => {
  const { a, seed, idOf } = main();
  const group = (id) => { const h = seed.expected.rows[id]; return h.name !== null ? 1 : h.workedOutName !== null ? 2 : 3; };
  for (const dir of ['asc', 'desc']) {
    const pages = Array.from({ length: PAGES_OF_3 }, (_, i) => ok(a, `name-${dir}-${i}`));
    pages.forEach((p, i) => assert(p.offset === i * 3 && p.nodes.length === Math.min(3, ROWS - i * 3) && p.total === ROWS && p.matched === ROWS, `${dir}, page ${i + 1}: offset ${i * 3}, ${Math.min(3, ROWS - i * 3)} rows, total and matched ${ROWS} (${ADR} Decision 5); got offset ${show(p.offset)}, ${p.nodes.length} rows, total ${show(p.total)}, matched ${show(p.matched)}`));
    const got = pages.flatMap((p) => idsOf(p, idOf));
    const at = (id) => got.indexOf(id);
    const groups = got.map(group);
    assert(same(groups, [...groups].sort()), `${dir}: the three groups stand in this order in either direction: own name, worked-out name only, neither (${ADR} Decision 4); got the groups ${show(groups)}`);
    if (dir === 'asc') {
      assert(at('zebra-header') + 1 === at('loose-set'), `asc: Zebra and zebra are equal lowercased, so as written Zebra comes first, right before zebra, and both after word (${ADR} Decision 4); got ${show(got.slice(0, 13))}`);
      assert(at('change-mar') + 1 === at('change-dec'), `asc: the two graph update-node entries go by time, March (9 Mar) before December (8 Dec), though their texts sort the other way (${ADR} Decision 4; Q2); got ${show(got.slice(13, 23))}`);
      assert(at('animal') === 0, `asc: animal comes first, though "Rover" and "Zebra" come before it by code point; got ${show(got.slice(0, 3))}`);
      assert(at('person-hi') + 1 === at('person-owner') && group('person-owner') === 2, `asc: person-owner, which holds the name Ada, stands in the second group by its worked-out name, right after person 11111111… (${ADR} Amendment 1); got ${show(got.slice(12, 23))}`);
    } else {
      assert(at('loose-set') + 1 === at('zebra-header') && at('loose-set') === 0, `desc: zebra, then Zebra, first (desc reverses the order inside each group); got ${show(got.slice(0, 3))}`);
      assert(at('change-dec') + 1 === at('change-mar'), `desc: December before March; got ${show(got.slice(13, 23))}`);
    }
    const third = got.filter((id) => group(id) === 3).map((id) => seed.keys[id]);
    const sorted = [...third].sort(byCode);
    assert(same(third, dir === 'asc' ? sorted : sorted.reverse()), `${dir}: the rows with neither name go by tapestryKey, in the same direction (${ADR} Decision 4: the last tie goes by tapestryKey); got ${show(third)}`);
    const want = seed.expected.query({ dir }).ids;
    assert(same(got, want), `${dir}: every page joined gives every row once, in the hand order (${ADR} Decision 4): got ${show(got)}, want ${show(want)}`);
  }
});

test('LN8: by labels: the words the Labels cell reads (the labels but TapestryNode, A to Z without case, joined by a space), lowercased, then as written; desc reverses that only; rows that tie keep the name order, A to Z, either way', () => {
  const { a, seed, idOf } = main();
  for (const dir of ['asc', 'desc']) {
    const d = ok(a, `labels-${dir}`);
    const got = idsOf(d, idOf);
    const headers = got.filter((id) => ['animal', 'dog', 'word', 'zebra-header'].includes(id));
    assert(same(headers, ['animal', 'dog', 'word', 'zebra-header']), `${dir}: the four rows whose Labels cell reads "ConceptHeader ListHeader NostrEvent" tie, so they keep the name order, A to Z (${ADR} Decision 4, By labels; B4); got ${show(headers)}`);
    const first = dir === 'asc' ? 'placeholder-alone' : 'loose-set';
    assert(got[0] === first, `${dir}: ${first} comes first: ${dir === 'asc' ? 'its Labels cell is empty (TapestryNode alone)' : 'its cell, "Set", sorts last A to Z'}; got ${show(got.slice(0, 3))}`);
    const want = seed.expected.query({ sort: 'labels', dir }).ids;
    assert(same(got, want), `${dir}: the hand order by labels (${ADR} Decision 4): got ${show(got)}, want ${show(want)}`);
  }
});

test('LN9: labels: one label lists the rows that carry it; two list the rows that carry either, total their sum (NostrEventTag 8 and GraphChange 5 share no node); a label only keyless nodes carry, or one no node carries, gives total 0 and no row; TapestryNode with another gives every row', () => {
  const { a, seed, idOf } = main();
  const one = ok(a, 'one-label');
  assert(one.total === 3 && same(idsOf(one, idOf), seed.expected.query({ labels: ['NostrUser'] }).ids), `labels=NostrUser lists the three person nodes, in name order (${ADR} Decision 1, Inputs); got total ${show(one.total)}, ${show(idsOf(one, idOf))}`);
  const two = ok(a, 'two-labels');
  assert(two.total === 13 && two.matched === 13, `NostrEventTag (8) and GraphChange (5) share no node, so the two labels' total is 13 (${ADR} Decision 1: a node counts when it carries any of them); got total ${show(two.total)}, matched ${show(two.matched)}`);
  assert(same(idsOf(two, idOf), seed.expected.query({ labels: ['NostrEventTag', 'GraphChange'] }).ids), `the two labels list the tag nodes and the change entries, in name order; got ${show(idsOf(two, idOf))}`);
  for (const id of ['keyless-label', 'no-such-label']) {
    const d = ok(a, id);
    assert(d.total === 0 && d.matched === 0 && d.nodes.length === 0 && d.offset === 0, `${id}: a label no row carries (LegacyNode, which only the keyless nodes carry; NoSuchLabel, which no node carries) gives total 0, no row and offset 0; got ${show({ total: d.total, matched: d.matched, offset: d.offset, rows: d.nodes.length })}`);
  }
  const every = ok(a, 'every-label');
  assert(every.total === ROWS && every.nodes.length === ROWS, `TapestryNode with GraphChange lists every row, since every row carries TapestryNode; got total ${show(every.total)}`);
});

test('LN10: total and matched: with no filter they are equal; with a filter total is unchanged and matched counts the rows whose shown name holds it; with labels and a filter both apply', () => {
  const { a } = main();
  const cases = [
    ['all', ROWS, ROWS, 'no labels, no filter'],
    ['filter-rover', ROWS, 4, 'the filter rOvEr: Rover and its json, name and description tag nodes'],
    ['tags-rover', 8, 3, 'NostrEventTag and the filter rover: Rover\'s json, name and description tag nodes'],
    ['two-node', 13, 6, 'NostrEventTag and GraphChange, and the filter node: four tag nodes and two change entries'],
  ];
  for (const [id, total, matched, why] of cases) {
    const d = ok(a, id);
    assert(d.total === total && d.matched === matched, `${id} (${why}): total ${total}, the rows that carry an asked label before the filter, and matched ${matched}, those whose shown name holds the filter (${ADR} Decision 1, Answer; Decision 4, The filter); got total ${show(d.total)}, matched ${show(d.matched)}`);
  }
});

test('LN11: the filter matches an own name and a worked-out name, ignoring case both ways, a change entry\'s date included; a row with no shown name matches only \'\'; a person node\'s stored name matches nothing, its pubkey\'s first 8 characters match it; pages of 2 by offset give every matched row once, in the name order', () => {
  const { a, seed, idOf } = main();
  const cases = [
    ['filter-rover', 'rOvEr', 'Rover, and json, name and description tag node of Rover'],
    ['filter-zebra', 'ZEBRA', 'Zebra, zebra and placeholder for Zebra'],
    ['filter-date', 'Dec 2026', 'the change entry of 8 Dec 2026 alone'],
    ['filter-o', 'o', 'every own or worked-out name with an o, and no row with neither'],
  ];
  for (const [id, filter, why] of cases) {
    const d = ok(a, id);
    const want = seed.expected.query({ filter });
    assert(same(idsOf(d, idOf), want.ids) && d.matched === want.matched, `filter ${show(filter)}: ${why}, in name order (${ADR} Decision 4, The filter; Q2); got ${show(idsOf(d, idOf))}, want ${show(want.ids)}`);
  }
  const ada = ok(a, 'filter-ada');
  assert(ada.matched === 0 && ada.nodes.length === 0, `filter "Ada", the name person-owner holds, matches no row: a person node's shown name is its worked-out name (${ADR} Amendment 1); got ${show(idsOf(ada, idOf))}`);
  const eight = ok(a, 'filter-owner-8');
  assert(eight.matched === 1 && same(idsOf(eight, idOf), ['person-owner']), `filter the first 8 characters of the owner's pubkey matches person-owner alone, by its worked-out name (${ADR} Amendment 1); got ${show(idsOf(eight, idOf))}`);
  const blank = ok(a, 'filter-o').nodes.filter((r) => seed.expected.shown(idOf(r.tapestryKey)) === null);
  assert(blank.length === 0, `a row with no shown name matches only '' (${ADR} Decision 4); filter o lists ${show(blank.map((r) => idOf(r.tapestryKey)))}`);
  assert(ok(a, 'all').nodes.some((r) => seed.expected.shown(idOf(r.tapestryKey)) === null), 'with the filter \'\' the rows with no shown name are listed');
  const pages = [0, 1, 2].map((i) => ok(a, `node-2-${i}`));
  pages.forEach((p, i) => assert(p.offset === i * 2 && p.nodes.length === 2 && p.matched === 6 && p.total === ROWS, `filter node, page ${i + 1} of 2 rows: offset ${i * 2}, matched 6, total ${ROWS}; got ${show({ offset: p.offset, rows: p.nodes.length, matched: p.matched, total: p.total })}`));
  const joined = pages.flatMap((p) => idsOf(p, idOf));
  assert(same(joined, seed.expected.query({ filter: 'node' }).ids), `pages of 2 by offset give every matched row once, in the name order (${ADR} Decision 5); got ${show(joined)}`);
});

test('LN12: an offset at or past the end answers the last page: with matched 8 and limit 3, offset 9, 8 and 100 each answer offset 6 and its last two rows; offset 7, 6 and 0 answer themselves; with nothing matched, offset is 0 and nodes is []', () => {
  const { a, seed, idOf } = main();
  const order = seed.expected.query({ labels: ['NostrEventTag'] }).ids;
  assert(order.length === 8, `the seed holds 8 tag nodes, as this test expects; got ${order.length}`);
  for (const id of ['past-9', 'at-8', 'past-100', 'in-6']) {
    const d = ok(a, id);
    assert(d.offset === 6 && d.matched === 8 && same(idsOf(d, idOf), order.slice(6)), `${id}: offset 6, limit × floor((matched − 1) ÷ limit), and its two rows, ${order.slice(6).join(' and ')} (${ADR} Decision 1, An offset past the end); got offset ${show(d.offset)}, ${show(idsOf(d, idOf))}`);
  }
  const inside = ok(a, 'in-7');
  assert(inside.offset === 7 && same(idsOf(inside, idOf), order.slice(7)), `offset 7, inside the 8 matched though not on a page of 3, answers itself and the one row from there, ${order[7]}; got offset ${show(inside.offset)}, ${show(idsOf(inside, idOf))}`);
  const first = ok(a, 'first-0');
  assert(first.offset === 0 && same(idsOf(first, idOf), order.slice(0, 3)), `offset 0 answers 0 and the first three; got offset ${show(first.offset)}, ${show(idsOf(first, idOf))}`);
  const none = ok(a, 'nothing-6');
  assert(none.matched === 0 && none.offset === 0 && none.nodes.length === 0 && none.total === ROWS, `nothing matched: offset 0 and no row, total still ${ROWS} (${ADR} Decision 1); got ${show({ total: none.total, matched: none.matched, offset: none.offset, rows: none.nodes.length })}`);
});

test('LN13: concepts: rover, which dog, animal and word reach, lists them in B11\'s order (dog, animal, word); lonely, which only word reaches, lists word alone; every row that is not a word has []; wordKey is the key at firmwareUuid(\'word\'), and null on a graph with no concept word', () => {
  const { a, seed, idOf } = main();
  const d = ok(a, 'all');
  const rowOf = (id) => d.nodes.find((x) => x.tapestryKey === seed.keys[id]) || null;
  const named = (list) => (list || []).map((c) => (c && c.tapestryKey ? idOf(c.tapestryKey) : show(c)));
  for (const id of ['rover', 'unnamed-word', 'lonely']) {
    const want = seed.expected.rows[id].concepts;
    assert(rowOf(id) && same(rowOf(id).concepts, want), `${id}'s concepts are ${show(named(want))} as { tapestryKey, name }, in B11's order: the most specific first, the concept word included (${ADR} Decision 1, A row; A11.4's conceptOrder); got ${show(rowOf(id) && rowOf(id).concepts)}`);
  }
  const others = d.nodes.filter((r) => r.kind !== 'word' && !same(r.concepts, []));
  assert(others.length === 0, `every row that is not a word has concepts [], person-hi too, though animal reaches it (${ADR} Decision 1); got ${show(others.map((r) => `${idOf(r.tapestryKey)}: ${show(named(r.concepts))}`))}`);
  assert(d.wordKey === seed.keys.word, `wordKey is the tapestryKey of word's header, at 39998:<TA>:word (${ADR} Decision 1, Answer); got ${show(d.wordKey)}`);
  const bare = seedNodes({ word: false });
  const b = runOver(bare.file(tmp(`${NAME}-no-word-`)), [get('no-word', all)]);
  const nw = ok(b, 'no-word');
  assert(nw.wordKey === null, `on a graph with no concept word, wordKey is null; got ${show(nw.wordKey)}`);
  const rover = nw.nodes.find((r) => r.tapestryKey === bare.keys.rover);
  assert(rover && same(rover.concepts, bare.expected.rows.rover.concepts), `with no concept word, rover's concepts are dog, then animal; got ${show(rover && rover.concepts)}`);
});

test('LN14: description: an element\'s description tag gives its text; a ConceptHeader with no description tag takes headersByKey\'s (its json tag\'s conceptHeader.description); an empty description and a node with neither give null', () => {
  const { a, seed, idOf } = main();
  const d = ok(a, 'all');
  const rowOf = (id) => d.nodes.find((x) => x.tapestryKey === seed.keys[id]) || null;
  const cases = [
    ['rover', 'A good dog.', 'its description tag'],
    ['animal', 'Living things that move.', 'a ConceptHeader whose json tag\'s conceptHeader.description headersByKey reads'],
    ['unnamed-word', null, 'its description tag holds \'\''],
    ['stray', null, 'a node with neither'],
    ['dog', null, 'a ConceptHeader with neither'],
  ];
  for (const [id, want, why] of cases) assert(rowOf(id) && rowOf(id).description === want, `${id}: description ${show(want)}, ${why} (${ADR} Decision 1, A row); got ${show(rowOf(id) && rowOf(id).description)}`);
  const wrong = d.nodes.filter((r) => r.description !== (seed.expected.rows[idOf(r.tapestryKey)] || {}).description);
  assert(wrong.length === 0, `every other row's description is null; got ${show(wrong.map((r) => `${idOf(r.tapestryKey)}: ${show(r.description)}`))}`);
});

test('LN15: from the owner\'s point of view, the other author\'s node is left out of total, of matched and of the rows; pov is echoed; with no pov the read is from the owner', () => {
  const { a, seed, idOf } = main();
  const owner = ok(a, 'all-owner');
  const everyone = ok(a, 'all');
  assert(owner.pov && owner.pov.name === 'owner' && everyone.pov && everyone.pov.name === 'everyone', `pov is echoed as reads.js's POV; got ${show(owner.pov)} and ${show(everyone.pov)}`);
  assert(!owner.nodes.some((r) => r.tapestryKey === seed.keys.theirs), `"their note", by an author the owner's web of trust doesn't score, is no row from the owner's point of view (${ADR} Decision 1, Rows: R.trust('n'))`);
  assert(owner.total === ROWS - 1 && owner.matched === ROWS - 1 && same(idsOf(owner, idOf), seed.expected.query({ pov: 'owner' }).ids), `from the owner: total and matched ${ROWS - 1}, every other row, in name order; got total ${show(owner.total)}, matched ${show(owner.matched)}, ${show(idsOf(owner, idOf))}`);
  const lo = ok(a, 'owner-listitem');
  const le = ok(a, 'everyone-listitem');
  assert(le.total === 9 && lo.total === 8, `labels=ListItem: total 9 from everyone, 8 from the owner; got ${show(le.total)} and ${show(lo.total)}`);
  const to = ok(a, 'owner-their');
  const te = ok(a, 'everyone-their');
  assert(te.matched === 1 && to.matched === 0 && to.nodes.length === 0, `the filter their: matched 1 from everyone, 0 from the owner; got ${show(te.matched)} and ${show(to.matched)}`);
  const def = ok(a, 'default');
  assert(def.pov.name === 'owner' && def.total === ROWS - 1, `with no pov the read is from the owner (R.POV_INPUT's default); got ${show(def.pov)}, total ${show(def.total)}`);
});

test('LN16: refusals: an admin\'s hex is unknown-pov; 21 labels, a label of 101 characters or none, a filter of 201, sort=kind, dir=up, offset=-1, limit=0 and limit=201 are invalid-input naming the input; cursor is unknown-input; a visitor gets 401 and a stranger 403; an admin reads what the owner reads', () => {
  const { a } = main();
  refused(a, 'pov-admin', 400, 'unknown-pov', 'pov');
  refused(a, 'pov-house', 400, 'invalid-input', 'pov');
  for (const [id, input] of [['labels-21', 'labels'], ['label-101', 'labels'], ['label-empty', 'labels'], ['filter-201', 'filter'], ['sort-kind', 'sort'], ['dir-up', 'dir'], ['offset-minus-1', 'offset'], ['limit-0', 'limit'], ['limit-201', 'limit']]) {
    refused(a, id, 400, 'invalid-input', input);
  }
  refused(a, 'cursor', 400, 'unknown-input', 'cursor');
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(show(ok(a, 'admin')) === show(ok(a, 'all')), 'an admin reads what the owner reads');
});

test('LN17: every answer validates against the declared result', () => {
  const { a } = main();
  const x = declared();
  const schema = x.result && x.result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const ids = ['all', 'all-owner', 'default', 'name-asc-0', `name-asc-${PAGES_OF_3 - 1}`, 'labels-desc', 'two-labels', 'keyless-label', 'filter-nothing', 'nothing-6', 'past-9', 'route-cli'];
  for (const id of ids) assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
});

test('LN18: it only reads: every statement a read, the graph as it was, nothing signed or published', () => {
  const { a, before, after } = main();
  ok(a, 'all');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

const NODE_ROWS = path.join(ROOT, 'src/operations/catalog/graph/_nodeRows.js');
function needNodeRows() {
  if (!fs.existsSync(NODE_ROWS)) throw new Error(`src/operations/catalog/graph/_nodeRows.js does not exist yet: what list-nodes, list-words and check-nodes share, moved from list-nodes unchanged (the kind CASE, labelOrder, the descriptions step, B11's order of a row's concepts) with the class-thread pattern down from the headers and wordRows (${VADR} Decision 5)`);
}

test('LN19: one source: r1.js exports PLACEHOLDER, the bare-placeholder test R1 runs; list-nodes.js takes something from ./_nodeRows; list-nodes.js and _nodeRows.js, read together, take PLACEHOLDER from ../../brain-rules/r1, conceptsOf from ./_walk, placementGraph and conceptOrder from ./_conceptParts, and W7 and MONTHS from src/lib/explorerWords.js, define none of the first four, write no copy of W7\'s words or of the months, and hold no 64-character hex', () => {
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify({ placeholder: require(${JSON.stringify(R1)}).PLACEHOLDER === undefined ? null : require(${JSON.stringify(R1)}).PLACEHOLDER }))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-r1-`)) });
  const r1 = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(r1 && typeof r1.placeholder === 'string', `src/operations/brain-rules/r1.js exports PLACEHOLDER, the text of its placeholder test (${ADR} Decision 2); got ${show(r1)} ${(child.stderr || '').slice(-300)}`);
  assert(r1.placeholder === PLACEHOLDER_TEXT, `r1.js's PLACEHOLDER is the bare-placeholder test R1 runs: ${show(PLACEHOLDER_TEXT)} (${ADR} Decision 2); got ${show(r1.placeholder)}`);
  needDecl();
  needNodeRows();
  const src = fs.readFileSync(DECL, 'utf8');
  const rowsSrc = fs.readFileSync(NODE_ROWS, 'utf8');
  const own = codeOf(src);
  assert(/require\(\s*['"]\.\/_nodeRows(?:\.js)?['"]\s*\)/.test(own), `${NAME}.js takes something from ./_nodeRows, the pieces it shares with list-words and check-nodes (${VADR} Decision 5: "list-nodes imports these and answers exactly as before")`);
  // The two files sit in one folder, so a require reads the same from either: their code is read as one.
  const code = `${own}\n${codeOf(rowsSrc)}`;
  const defines = ['PLACEHOLDER', 'conceptsOf', 'placementGraph', 'conceptOrder'].filter((n) => new RegExp(`(?:^|[^\\w$.])(?:function\\s*\\*?\\s*${n}\\s*\\(|(?:const|let|var)\\s+${n}\\s*=)`, 'm').test(code));
  assert(defines.length === 0, `neither ${NAME}.js nor _nodeRows.js defines its own ${defines.join(', ')}: each is taken from its module (${VADR} test plan, "The shared server module": "no file defines its own")`);
  const missing = [
    [takes(code, '../../brain-rules/r1', ['PLACEHOLDER']), 'PLACEHOLDER from ../../brain-rules/r1 (Decision 2: this table and check-brain count the same placeholders)'],
    [takes(code, './_walk', ['conceptsOf']), 'conceptsOf from ./_walk (Decision 2: the word page and this table agree on which nodes are words)'],
    [takes(code, './_conceptParts', ['placementGraph']), 'placementGraph from ./_conceptParts'],
    [takes(code, './_conceptParts', ['conceptOrder']), 'conceptOrder from ./_conceptParts (A11.4: B11\'s order)'],
    [/require\(\s*['"](?:\.\.\/)+lib\/explorerWords(?:\.js)?['"]\s*\)/.test(code) && /\bW7\b/.test(code) && /\bMONTHS\b/.test(code), 'W7 and MONTHS from src/lib/explorerWords.js (Decision 3: the words have one source)'],
  ].filter(([found]) => !found).map(([, what]) => what);
  assert(missing.length === 0, `${NAME}.js and _nodeRows.js, read together, take ${missing.join('; ')}`);
  const copies = ['tag node of', 'placeholder for', "'Dec'", '"Dec"', "'Jan'", '"Jan"'].filter((w) => code.includes(w));
  assert(copies.length === 0, `${NAME}.js and _nodeRows.js write no copy of W7's words or of the months into their code: they pass them from the module as parameters (${ADR} Decision 3); found ${show(copies)}`);
  for (const [file, text] of [[`${NAME}.js`, src], ['_nodeRows.js', rowsSrc]]) {
    assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(text), `${file} holds no 64-character hex (never hardcode the assistant key)`);
  }
});

test('LN20: the docs: reads.js\'s C1 and the catalog\'s Paging bullet name list-nodes, the fourth exception, which pages by offset; the catalog\'s §1 row cites tapestry-explorer-nodes/0001 and says Built; "At a glance" counts it among the graph reads', () => {
  const readsText = fs.readFileSync(READS, 'utf8');
  const c1 = readsText.slice(readsText.indexOf(' * C1.'), readsText.indexOf(' * C2.'));
  assert(/list-nodes/.test(c1) && /Amendment 7/.test(c1), `reads.js's C1 paragraph names list-nodes and ADR 0011's Amendment 7 (${ADR} Decision 5; Implementation notes); got ${show(c1.slice(0, 400))}`);
  assert(/walk/.test(c1) && /search/.test(c1) && /list-concepts/.test(c1) && /offset/.test(c1) && !/three exceptions/.test(c1), `C1 still names walk, search and list-concepts, says list-nodes pages by offset, and no longer says three exceptions; got ${show(c1.slice(0, 600))}`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const paging = catalog.split('\n').find((l) => /^\s*- \*\*Paging\.\*\*/.test(l)) || '';
  assert(/list-nodes/.test(paging) && /offset/.test(paging) && /list-concepts/.test(paging) && !/three exceptions/.test(paging), `the catalog's Paging bullet names list-nodes and its offset paging beside the other exceptions, and no longer says three (${ADR} Decision 5); got ${show(paging.slice(0, 400))}`);
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['tapestry-explorer-nodes/0001', `Built: \`GET ${ROUTE}\``, '`labels?`', '`filter?`', '`sort?`', '`dir?`', '`offset?`', '`limit?`', '`pov?`', '`nodes`', '`labels`', '`concepts`', '`total`', '`matched`', '`wordKey`']) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Decision 1; Implementation notes); got ${show(row.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
});

test('LN21: the command graph list-nodes --labels NostrEventTag --labels GraphChange --filter node --sort labels --dir desc --offset 0 --limit 5 --pov everyone prints the route\'s body; its refusal (--sort kind) exits 1 and prints the route\'s', () => {
  const { a } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  const d = ok(a, 'route-cli');
  assert(d.total === 13 && d.nodes.length === 5, `--labels twice asks for both labels, and --limit 5 gives five rows; got total ${show(d.total)}, ${d.nodes.length} rows`);
  refused(a, 'route-cli-refusal', 400, 'invalid-input', 'sort');
});

// ── Amendment 3: one read works through at most 50,000 nodes ──

const STORED_FILE = path.join(ROOT, 'src/operations/catalog/graph/_storedCounts.js');
const A3 = `${ADR} Amendment 3`;
const BOUND = 50000;
const LARGE = BOUND + 1;
/** The stored count statement for one label, as the plan fixes it (one line, as the fake's log writes it). */
const countText = (label) => `MATCH (n:\`${label.replace(/`/g, '``')}\`) RETURN count(n) AS count`;
/** The not-large anchor of Decision 5, and the start of the WORD statement, as the fake's log writes them. */
const ROWS_ANCHOR = 'MATCH (n:TapestryNode) WHERE n.tapestryKey';
const WORD_START = 'MATCH (h:TapestryNode {uuid: $word})';
/** The large-graph anchor for the asked labels, in the order asked (Amendment 3, "graph list-nodes"). */
const labelAnchor = (labels) => `MATCH (n:${labels.map((l) => `\`${l.replace(/`/g, '``')}\``).join('|')}) WHERE n:TapestryNode`;

function needStored() {
  if (!fs.existsSync(STORED_FILE)) throw new Error(`src/operations/catalog/graph/_storedCounts.js does not exist yet (${A3}, "The bound and Neo4j's own counts")`);
}
/** One harness run of `requests` over a seed padded to `size` TapestryNodes, with the statements it sent. */
function sizedRun(size, requests, label) {
  needDecl();
  const seed = seedNodes({ tapestryNodes: size });
  const file = seed.file(tmp(`${NAME}-${label}-`));
  const before = S.readState(file);
  const a = runOver(file, requests);
  const after = S.readState(file);
  const queries = after.log.slice(before.log.length).filter((e) => typeof e.query === 'string').map((e) => e.query);
  return { a, seed, queries, stored: (l) => stored(seed.state, l) };
}
const runs = {};
const once = (k, f) => { if (!runs[k]) runs[k] = f(); return runs[k]; };
/** Requests that a large graph answers with listed false, and one that holds nothing: none reads a node (LN23). */
const unlisted = () => once('unlisted', () => sizedRun(LARGE, [
  get('none', { pov: 'everyone' }),
  get('every', { pov: 'everyone', labels: ['TapestryNode'] }),
  get('tags-every', { pov: 'everyone', labels: ['NostrEventTag', 'TapestryNode'] }),
  get('nothing', { pov: 'everyone', labels: ['NoSuchLabel'] }),
], 'unlisted'));
/** Requests a large graph lists: each is one of MAIN's, so their rows must be MAIN's (LN24, LN25). */
const LISTED = ['first-0', 'in-7', 'past-100', 'tags-rover', 'two-node', 'owner-listitem', 'keyless-label'];
const listedReq = {
  'first-0': { ...TAGS, offset: 0 },
  'in-7': { ...TAGS, offset: 7 },
  'past-100': { ...TAGS, offset: 100 },
  'tags-rover': { ...all, labels: ['NostrEventTag'], filter: 'rover' },
  'two-node': { ...all, labels: ['NostrEventTag', 'GraphChange'], filter: 'node' },
  'owner-listitem': { pov: 'owner', labels: ['ListItem'], limit: 200 },
  'keyless-label': { ...all, labels: ['LegacyNode'] },
};
const listed = () => once('listed', () => sizedRun(LARGE, [
  ...LISTED.map((id) => get(id, listedReq[id])),
  get('two-desc', { ...all, labels: ['NostrEventTag', 'GraphChange'], sort: 'labels', dir: 'desc' }),
  get('tag-and-none', { ...all, labels: ['NostrEventTag', 'NoSuchLabel'] }),
  get('tags-once', { ...all, labels: ['NostrEventTag'] }),
  get('tags-twice', { ...all, labels: ['NostrEventTag', 'NostrEventTag'] }),
], 'listed'));
/** A graph of exactly 50,000 TapestryNodes, which is not large (LN26). */
const atBound = () => once('at-bound', () => sizedRun(BOUND, [get('first-0', { ...TAGS, offset: 0 }), get('two-node', listedReq['two-node'])], 'at-bound'));
const validator = () => {
  const schema = declared().result && declared().result.schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  return new Ajv({ allErrors: true, strict: false }).compile(schema);
};
const minus = (d) => { const o = { ...d }; delete o.bound; delete o.held; delete o.listed; return o; };

test('LN22: _storedCounts.js: BOUND is 50,000; quoteLabel writes a label between backticks, a backtick in it twice; storedCounts reads CALL db.labels() once, then one count statement for each asked label it lists, in the order asked, once each, and counts any other label 0 with no statement', async () => {
  needStored();
  const M = require(STORED_FILE);
  assert(M.BOUND === BOUND, `BOUND is ${BOUND}, the most nodes one read works through (${A3}); got ${show(M.BOUND)}`);
  assert(typeof M.quoteLabel === 'function' && typeof M.storedCounts === 'function', `_storedCounts.js exports quoteLabel and storedCounts (${A3}); got ${show(Object.keys(M))}`);
  for (const [l, want] of [['NostrUser', '`NostrUser`'], ['Odd`Label', '`Odd``Label`'], ['a b', '`a b`']]) {
    assert(M.quoteLabel(l) === want, `quoteLabel(${show(l)}) is ${show(want)}; got ${show(M.quoteLabel(l))}`);
  }
  const sent = [];
  const held = { NostrUser: 3138805, 'Odd`Label': 2, TapestryNode: 3883481 };
  const read = async (cypher) => {
    const one = String(cypher).replace(/\s+/g, ' ').trim();
    sent.push(one);
    if (one.startsWith('CALL db.labels()')) return Object.keys(held).map((label) => ({ label }));
    const hit = Object.keys(held).find((l) => one === countText(l));
    if (!hit) throw new Error(`a statement storedCounts should not send: ${one}`);
    return [{ count: held[hit] }];
  };
  const got = await M.storedCounts(read, ['TapestryNode', 'NoSuchLabel', 'Odd`Label', 'TapestryNode']);
  assert(got instanceof Map, `storedCounts answers a Map from each asked label to its count (test plan, Amendment 3); got ${show(got)}`);
  assert(same([...got.entries()], [['TapestryNode', 3883481], ['NoSuchLabel', 0], ['Odd`Label', 2]]), `storedCounts gives each asked label once, in the order asked, with its stored count, and 0 for a label db.labels() does not list; got ${show([...got.entries()])}`);
  const want = ['CALL db.labels()', countText('TapestryNode'), countText('Odd`Label')];
  assert(sent.length === 3 && sent[0].startsWith(want[0]) && sent[1] === want[1] && sent[2] === want[2], `storedCounts sends CALL db.labels() once, then ${show(want.slice(1))}: no statement for NoSuchLabel, and none twice; sent ${show(sent)}`);
});

test('LN23: on a graph of 50,001 TapestryNodes, no labels, TapestryNode and NostrEventTag with TapestryNode each answer listed false with held their stored counts (a sum for two), bound 50,000, total and matched null, offset 0 and no rows; NoSuchLabel answers listed true, held 0, total 0; none sends a statement but CALL db.labels(), the word header and stored counts', () => {
  const { a, queries, stored: st } = unlisted();
  const valid = validator();
  const wordKey = ok(main().a, 'all').wordKey;
  // NostrUser is not among them: the padded graph holds 49,968 person nodes, within the bound (kick-back, 2026-12-12).
  const cases = [['none', st('TapestryNode')], ['every', st('TapestryNode')], ['tags-every', st('NostrEventTag') + st('TapestryNode')]];
  for (const [id, held] of cases) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer has ${show(ANSWER_KEYS)} (${A3}); got ${show(Object.keys(d))}`);
    assert(d.listed === false && d.held === held && d.bound === BOUND, `${id}: listed false, held ${held} (the stored count${id === 'tags-every' ? 's of both labels, summed' : ''}), bound ${BOUND} (${A3}); got listed ${show(d.listed)}, held ${show(d.held)}, bound ${show(d.bound)}`);
    assert(d.total === null && d.matched === null && d.offset === 0 && d.nodes.length === 0, `${id}: total and matched null, offset 0, no rows (${A3}); got total ${show(d.total)}, matched ${show(d.matched)}, offset ${show(d.offset)}, ${d.nodes.length} rows`);
    assert(d.wordKey === wordKey, `${id}: wordKey is answered as always, ${show(wordKey)}; got ${show(d.wordKey)}`);
    assert(valid(d), `${id}'s answer validates against the declared result, total and matched null; got ${show(valid.errors).slice(0, 400)}`);
  }
  const d = ok(a, 'nothing');
  assert(d.listed === true && d.held === 0 && d.total === 0 && d.matched === 0 && d.nodes.length === 0 && d.offset === 0, `nothing: a label db.labels() does not list holds 0, so listed true, total 0, matched 0, no rows (${A3}); got ${show(minus(d))}, held ${show(d.held)}, listed ${show(d.listed)}`);
  const allowed = (x) => x.startsWith('CALL db.labels()') || x.startsWith(WORD_START) || /^MATCH \(n:`(?:[^`]|``)+`\) RETURN count\(n\) AS count$/.test(x);
  const other = queries.filter((x) => !allowed(x));
  assert(queries.length > 0 && other.length === 0, `a read past the bound, and one that holds nothing, send only CALL db.labels(), the word header and stored counts, and read no node (${A3}); ${other.length} other statement(s): ${show(other.slice(0, 4))}`);
  for (const l of ['TapestryNode', 'NostrEventTag']) assert(queries.includes(countText(l)), `the stored count of ${l} is read as ${show(countText(l))}; the statements: ${show([...new Set(queries)].slice(0, 12))}`);
  assert(!queries.some((x) => x.includes('NoSuchLabel')), `NoSuchLabel, which db.labels() does not list, goes into no statement's text (${A3}); got ${show(queries.filter((x) => x.includes('NoSuchLabel')))}`);
});

test('LN24: on a graph of 50,001 TapestryNodes, a read of labels that hold no more than 50,000 answers listed true, held the sum of their stored counts, and the very rows, total, matched and offset the small graph answers: NostrEventTag pages, an offset past the end, a filter, two labels, from the owner, a label only keyless nodes carry; a label asked twice is held once', () => {
  const { a, stored: st } = listed();
  const m = main().a;
  const valid = validator();
  const wrong = [];
  for (const id of LISTED) {
    const d = ok(a, id);
    const want = ok(m, id);
    const held = (listedReq[id].labels || []).reduce((s, l) => s + st(l), 0);
    if (d.listed !== true || d.held !== held || d.bound !== BOUND) wrong.push(`${id}: listed ${show(d.listed)}, held ${show(d.held)} (want ${held}), bound ${show(d.bound)}`);
    if (!same(minus(d), minus(want))) wrong.push(`${id}: ${show(minus(d)).slice(0, 300)} differs from the small graph's ${show(minus(want)).slice(0, 300)}`);
    if (!valid(d)) wrong.push(`${id}: does not validate: ${show(valid.errors).slice(0, 200)}`);
  }
  assert(wrong.length === 0, `a large graph lists the asked labels' rows exactly as a small one does, judged, named, filtered, sorted and paged by Decisions 1 to 5 (${A3}); ${wrong.join('; ')}`);
  const desc = ok(a, 'two-desc');
  const small = seedNodes().expected.query({ labels: ['NostrEventTag', 'GraphChange'], sort: 'labels', dir: 'desc' });
  assert(desc.total === 13 && same(desc.nodes.map((r) => r.tapestryKey), small.ids.map((i) => seedNodes().keys[i])), `two-desc: NostrEventTag and GraphChange by labels, Z to A, give the hand answer's 13 rows in its order; got total ${show(desc.total)}`);
  // A label asked twice is held once, and goes into the anchor once (review round 3, Non-blocking 3).
  const twice = ok(a, 'tags-twice');
  assert(twice.listed === true && twice.held === st('NostrEventTag') && twice.total === 8 && same(twice, ok(a, 'tags-once')), `tags-twice: NostrEventTag asked twice is held once, ${st('NostrEventTag')}, and lists its 8 tag nodes as once; got held ${show(twice.held)}, total ${show(twice.total)}`);
  const doubled = listed().queries.filter((x) => x.includes('`NostrEventTag`|`NostrEventTag`'));
  assert(doubled.length === 0, `tags-twice: a label asked twice goes into the anchor once; got ${show(doubled.map((x) => x.slice(0, 90)))}`);
  const one = ok(a, 'tag-and-none');
  assert(one.listed === true && one.held === st('NostrEventTag') && one.total === 8, `tag-and-none: NoSuchLabel holds 0, so held is NostrEventTag's ${st('NostrEventTag')} and the 8 tag nodes are listed; got held ${show(one.held)}, total ${show(one.total)}`);
});

test('LN25: on a large graph, the total and page statements start from the asked labels, MATCH (n:`A`|`B`) WHERE n:TapestryNode, the labels in the order asked and only those db.labels() lists; no statement starts from every TapestryNode', () => {
  const { queries } = listed();
  const wide = queries.filter((x) => x.startsWith(ROWS_ANCHOR));
  assert(wide.length === 0, `a large graph's read never starts from every TapestryNode, ${show(ROWS_ANCHOR)} (${A3}); got ${show(wide.slice(0, 2).map((x) => x.slice(0, 160)))}`);
  const missing = [];
  // LegacyNode only keyless nodes carry: its total is 0, so no page statement follows it (Decision 5; kick-back, 2026-12-12).
  for (const [labels, want] of [[['NostrEventTag'], 2], [['NostrEventTag', 'GraphChange'], 2], [['ListItem'], 2], [['LegacyNode'], 1]]) {
    const start = labelAnchor(labels);
    const n = queries.filter((x) => x.startsWith(start)).length;
    if (n < want) missing.push(`${show(start)}: ${n} statement(s), want ${want === 2 ? "the total's and the page's" : "the total's"}`);
  }
  assert(missing.length === 0, `each listed read's total and page statements start from its labels (${A3}, "graph list-nodes"); ${missing.join('; ')}; the statements that start with MATCH (n:\`: ${show([...new Set(queries.filter((x) => x.startsWith('MATCH (n:`')).map((x) => x.slice(0, 90)))])}`);
  assert(!queries.some((x) => x.includes('NoSuchLabel')), `a label db.labels() does not list goes into no statement (${A3}); got ${show(queries.filter((x) => x.includes('NoSuchLabel')).map((x) => x.slice(0, 120)))}`);
});

test('LN26: a graph of exactly 50,000 TapestryNodes is not large: NostrEventTag answers listed true, held 50,000 and the small graph\'s rows, through the TapestryNode anchor of Decision 5 and the stored count of TapestryNode; on the small graph every answer carries bound 50,000, held its stored count of TapestryNode, listed true', () => {
  const { a, queries } = atBound();
  const m = main();
  for (const id of ['first-0', 'two-node']) {
    const d = ok(a, id);
    assert(d.listed === true && d.held === BOUND && d.bound === BOUND, `${id}: on a graph of ${BOUND} TapestryNodes, held is the stored count of TapestryNode, ${BOUND}, and the read lists (${A3}: a large graph has more than the bound); got listed ${show(d.listed)}, held ${show(d.held)}`);
    assert(same(minus(d), minus(ok(m.a, id))), `${id}: the rows are the small graph's; got ${show(minus(d)).slice(0, 300)}`);
  }
  assert(queries.includes(countText('TapestryNode')), `the read counts TapestryNode from Neo4j's count store first, ${show(countText('TapestryNode'))} (${A3}); the statements: ${show([...new Set(queries)].map((x) => x.slice(0, 80)).slice(0, 10))}`);
  assert(queries.some((x) => x.startsWith(ROWS_ANCHOR)) && !queries.some((x) => x.startsWith(labelAnchor(['NostrEventTag']))), `a graph that is not large keeps Decision 5's statements, from ${show(ROWS_ANCHOR)}, and no label anchor (${A3}: "nothing changes")`);
  const size = stored(m.seed.state, 'TapestryNode');
  for (const id of ['all', 'two-labels', 'filter-nothing', 'owner-listitem']) {
    const d = ok(m.a, id);
    assert(d.listed === true && d.held === size && d.bound === BOUND, `${id} on the small graph: bound ${BOUND}, held ${size} (the stored count of TapestryNode, keyless nodes included, whatever the labels), listed true (${A3}); got bound ${show(d.bound)}, held ${show(d.held)}, listed ${show(d.listed)}`);
  }
});

test('LN27: the declaration names the bound: bound and held are whole numbers, listed a boolean, total and matched may be null; the summary or description says 50,000 and what a read past it answers; the catalog\'s §1 row names it', () => {
  const x = declared();
  const p = (x.result && x.result.schema && x.result.schema.properties) || {};
  const types = (s) => [].concat((s && s.type) || []);
  const wrong = [];
  if (!types(p.bound).includes('integer')) wrong.push(`bound ${show(p.bound)}`);
  if (!types(p.held).includes('integer')) wrong.push(`held ${show(p.held)}`);
  if (!types(p.listed).includes('boolean')) wrong.push(`listed ${show(p.listed)}`);
  for (const k of ['total', 'matched']) if (!(types(p[k]).includes('integer') && types(p[k]).includes('null'))) wrong.push(`${k} ${show(p[k])} (integer or null)`);
  const req = (x.result && x.result.schema && x.result.schema.required) || [];
  for (const k of ['bound', 'held', 'listed']) if (!req.includes(k)) wrong.push(`${k} is not required`);
  assert(wrong.length === 0, `the declared result describes the bound (${A3}, "graph list-nodes"): ${wrong.join('; ')}`);
  const prose = [].concat(x.description || []).join(' ');
  assert(/50,000/.test(prose) && /\blisted\b/.test(prose), `the description names the bound, 50,000, and says that a read past it answers listed false (${A3}); got ${show(prose.slice(0, 300))}`);
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  assert(row.includes('50,000'), `the catalog's §1 ${NAME} row names the bound, 50,000 (${A3}, Implementation notes); got ${show(row.slice(0, 300))}`);
});

test('LN28: one source for the bound: list-nodes.js takes BOUND, quoteLabel and storedCounts from ./_storedCounts and writes no 50000 of its own', () => {
  needDecl();
  needStored();
  const code = codeOf(fs.readFileSync(DECL, 'utf8'));
  const missing = ['BOUND', 'quoteLabel', 'storedCounts'].filter((k) => !takes(code, './_storedCounts', [k]));
  assert(missing.length === 0, `list-nodes.js takes ${missing.join(', ')} from ./_storedCounts (${A3}); it does not`);
  assert(!/\b50_?000\b/.test(code), `list-nodes.js writes no bound of its own: BOUND comes from ./_storedCounts (${A3})`);
});

// ── story tapestry-explorer-validation #1: the words input (ADR tapestry-explorer-validation/0001 Decision 3) ──

const VD3 = `${VADR} Decision 3`;
/** The Nodes seed's word rows: rover, lonely and unnamed-word. Every other row is of another kind. */
const OTHER_ROWS = ROWS - 3;
const OTHER_PAGES = Math.ceil(OTHER_ROWS / 3);

/** The first step of LN29 to LN34: the declaration has the words input. */
function needWords() {
  const x = declared();
  assert(x.inputs && x.inputs.words, `${NAME}.js declares no words input yet: a boolean, true by default; with words=false every row of the kind word leaves total, matched and the page, and nothing else changes (${VD3}); its inputs are ${show(Object.keys(x.inputs || {}))}`);
}

/** The five views of LN29 and LN30: [id, list-nodes' query, the hand answer's query]. */
const WORD_VIEWS = [
  ['none', { pov: 'everyone' }, {}],
  ['listitem', { pov: 'everyone', labels: ['ListItem'] }, { labels: ['ListItem'] }],
  ['filter-o', { pov: 'everyone', filter: 'o' }, { filter: 'o' }],
  ['labels-desc', { pov: 'everyone', sort: 'labels', dir: 'desc' }, { sort: 'labels', dir: 'desc' }],
  ['owner', { pov: 'owner' }, { pov: 'owner' }],
];
/** The hand answer of `hq` with the word rows taken out: total, matched and the ids, in order (Decision 3). */
function withoutWords(seed, hq) {
  const isWord = (id) => seed.expected.rows[id].kind === 'word';
  const carried = seed.expected.query({ ...hq, filter: '' });
  const want = seed.expected.query(hq);
  return { total: want.total - carried.ids.filter(isWord).length, matched: want.matched - want.ids.filter(isWord).length, ids: want.ids.filter((id) => !isWord(id)) };
}
/** The Nodes seed, read with words=false, words=true and no words on each view, by pages of 3, and by the command. */
const wordsRun = () => once('words', () => {
  needDecl();
  const seed = seedNodes();
  const a = runOver(seed.file(tmp(`${NAME}-words-`)), [
    ...WORD_VIEWS.flatMap(([id, params]) => [
      get(`wf-${id}`, { ...params, limit: 200, words: false }),
      get(`wt-${id}`, { ...params, limit: 200, words: true }),
      get(`wn-${id}`, { ...params, limit: 200 }),
    ]),
    ...pagesOf('wf-page', { pov: 'everyone', words: false }, 3, OTHER_PAGES),
    get('wf-at-end', { pov: 'everyone', words: false, limit: 3, offset: OTHER_ROWS }),
    get('wf-past-100', { pov: 'everyone', words: false, limit: 3, offset: 100 }),
    get('words-maybe', { pov: 'everyone', words: 'maybe' }),
    get('route-words', { words: false, limit: 3, pov: 'everyone' }),
  ], [
    { id: 'cli-words', argv: ['graph', NAME, '--words=false', '--limit', '3', '--pov', 'everyone'] },
  ]);
  const idOf = new Map(Object.entries(seed.keys).map(([i, k]) => [k, i]));
  return { a, seed, idOf: (key) => idOf.get(key) || `(no seeded row: ${key})` };
});

test('LN29: words=false lists the rows of every other kind: on five views (no labels, labels ListItem, the filter o, by labels Z to A, from the owner) total, matched and the rows are the hand answer with the word rows taken out', () => {
  needWords();
  const { a, seed, idOf } = wordsRun();
  assert(withoutWords(seed, {}).total === OTHER_ROWS, `guard: the Nodes seed holds ${OTHER_ROWS} rows that are not words`);
  const wrong = [];
  for (const [id, , hq] of WORD_VIEWS) {
    const d = ok(a, `wf-${id}`);
    const want = withoutWords(seed, hq);
    if (d.total !== want.total || d.matched !== want.matched) wrong.push(`${id}: total ${show(d.total)} and matched ${show(d.matched)}, want ${want.total} and ${want.matched}`);
    if (!same(idsOf(d, idOf), want.ids)) wrong.push(`${id}: rows ${show(idsOf(d, idOf))}, want ${show(want.ids)}`);
    const words = d.nodes.filter((r) => r.kind === 'word');
    if (words.length) wrong.push(`${id}: word rows listed: ${show(words.map((r) => idOf(r.tapestryKey)))}`);
  }
  assert(wrong.length === 0, `with words=false every row of the kind word leaves total, matched and the page, and the order, the filter, the labels and the point of view are as before (${VD3}): ${wrong.join('; ')}`);
});

test('LN30: the words input defaults to true: words=true and no words both answer exactly today\'s rows, totals and offset on the same five views', () => {
  needWords();
  const { a, seed, idOf } = wordsRun();
  const wrong = [];
  for (const [id, , hq] of WORD_VIEWS) {
    const t = ok(a, `wt-${id}`);
    const n = ok(a, `wn-${id}`);
    if (!same(t, n)) wrong.push(`${id}: words=true ${show(t).slice(0, 200)} differs from no words ${show(n).slice(0, 200)}`);
    const want = seed.expected.query(hq);
    if (n.total !== want.total || n.matched !== want.matched || n.offset !== 0 || !same(idsOf(n, idOf), want.ids)) wrong.push(`${id}: no words gives total ${show(n.total)}, matched ${show(n.matched)}, offset ${show(n.offset)}, rows ${show(idsOf(n, idOf))}; today's hand answer is ${want.total}, ${want.matched}, 0, ${show(want.ids)}`);
  }
  assert(wrong.length === 0, `words=true, or no words, answers exactly what the read answers today (${VD3}; test plan, "graph list-nodes' new input"): ${wrong.join('; ')}`);
});

test('LN31: paging with words=false: read across every page of 3, it gives each row of every other kind once, in the hand order, total and matched the same on every page; an offset at or past the end (30, 100) answers the last page', () => {
  needWords();
  const { a, seed, idOf } = wordsRun();
  const want = withoutWords(seed, {});
  const pages = Array.from({ length: OTHER_PAGES }, (_, i) => ok(a, `wf-page-${i}`));
  pages.forEach((p, i) => assert(p.offset === i * 3 && p.nodes.length === Math.min(3, OTHER_ROWS - i * 3) && p.total === OTHER_ROWS && p.matched === OTHER_ROWS, `page ${i + 1} of 3 rows with words=false: offset ${i * 3}, ${Math.min(3, OTHER_ROWS - i * 3)} rows, total and matched ${OTHER_ROWS} (${VD3}: the offset's clamp is as before); got offset ${show(p.offset)}, ${p.nodes.length} rows, total ${show(p.total)}, matched ${show(p.matched)}`));
  const joined = pages.flatMap((p) => idsOf(p, idOf));
  assert(same(joined, want.ids), `every page joined gives each row of every other kind once, in the hand order (${VD3}); got ${show(joined)}, want ${show(want.ids)}`);
  const last = 3 * Math.floor((OTHER_ROWS - 1) / 3);
  for (const id of ['wf-at-end', 'wf-past-100']) {
    const d = ok(a, id);
    assert(d.offset === last && same(idsOf(d, idOf), want.ids.slice(last)), `${id}: an offset at or past the end answers the last page, offset ${last}, and its rows (${ADR} Decision 1, An offset past the end; ${VD3}); got offset ${show(d.offset)}, ${show(idsOf(d, idOf))}`);
  }
});

const noWordRun = () => once('words-no-word', () => {
  needDecl();
  const bare = seedNodes({ word: false });
  const a = runOver(bare.file(tmp(`${NAME}-words-no-word-`)), [get('nw-other', { pov: 'everyone', limit: 200, words: false })]);
  const idOf = new Map(Object.entries(bare.keys).map(([i, k]) => [k, i]));
  return { a, bare, idOf: (key) => idOf.get(key) || `(no seeded row: ${key})` };
});

test('LN32: on a graph with no concept word, words=false keeps lonely, which no concept reaches there (outside), and leaves out rover and unnamed-word, which dog and animal still reach', () => {
  needWords();
  const { a, bare, idOf } = noWordRun();
  const d = ok(a, 'nw-other');
  const got = idsOf(d, idOf);
  assert(got.includes('lonely') && !got.includes('rover') && !got.includes('unnamed-word'), `with no concept word, lonely is outside and stays; rover and unnamed-word are words and leave (${VD3}; ${VADR} Decision 1: a word is any concept's element); got ${show(got)}`);
  const want = withoutWords(bare, {});
  assert(d.total === want.total && d.matched === want.matched && same(got, want.ids), `the rows are the hand answer of the graph with no concept word, its two words taken out; got total ${show(d.total)}, ${show(got)}, want ${want.total}, ${show(want.ids)}`);
});

const largeWords = () => once('words-large', () => sizedRun(LARGE, [
  get('lw-none', { pov: 'everyone', words: false }),
  get('lw-tags', { ...TAGS, offset: 0, words: false }),
], 'words-large'));

test('LN33: on a graph of 50,001 TapestryNodes, words=false with no labels answers listed false, held the stored count of TapestryNode, bound 50,000, total and matched null, offset 0 and no rows, as LN23 gives; with labels=NostrEventTag it answers LN24\'s rows', () => {
  needWords();
  const { a, stored: st } = largeWords();
  const d = ok(a, 'lw-none');
  assert(d.listed === false && d.held === st('TapestryNode') && d.bound === BOUND && d.total === null && d.matched === null && d.offset === 0 && d.nodes.length === 0, `words=false with no labels on a large graph: listed false, held ${st('TapestryNode')}, bound ${BOUND}, total and matched null, offset 0, no rows: the bound and listed hold as before (${VD3}: "With words=false and no labels, the read on staging answers listed false"; ${A3}); got ${show(minus(d))}, held ${show(d.held)}, listed ${show(d.listed)}, bound ${show(d.bound)}`);
  const t = ok(a, 'lw-tags');
  const want = ok(main().a, 'first-0');
  assert(t.listed === true && t.held === st('NostrEventTag') && same(minus(t), minus(want)), `words=false with labels=NostrEventTag lists the tag nodes as LN24 does (no tag node is a word), held ${st('NostrEventTag')}; got listed ${show(t.listed)}, held ${show(t.held)}, ${show(minus(t)).slice(0, 300)}, want ${show(minus(want)).slice(0, 300)}`);
});

test('LN34: the declaration and the command: words=maybe is invalid-input naming words; the summary or the description says what words does; the command graph list-nodes --words=false --limit 3 --pov everyone prints the route\'s body, with no word row', () => {
  needWords();
  const { a, seed, idOf } = wordsRun();
  refused(a, 'words-maybe', 400, 'invalid-input', 'words');
  const x = declared();
  const prose = [x.summary, ...[].concat(x.description || [])].join(' ');
  assert(/`words`|\bwords=(?:false|true)\b/.test(prose), `the summary or the description says what words does, naming it (\`words\` or words=false) (${VD3}: "Its summary, description and catalog row say what words does"); got ${show(prose.slice(0, 300))}`);
  const cmd = a.cmd('cli-words');
  assert(cmd.code === 0, `cli-words exits 0; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
  let body = null;
  try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
  assert(body && show(body) === show(a.req('route-words').body), `--words=false sends words=false: the command prints what the route answers; command ${show(body).slice(0, 300)}, route ${show(a.req('route-words').body).slice(0, 300)}`);
  const d = ok(a, 'route-words');
  const want = withoutWords(seed, {}).ids.slice(0, 3);
  assert(d.nodes.length === 3 && !d.nodes.some((r) => r.kind === 'word') && same(idsOf(d, idOf), want), `the first page of 3 holds no word row: ${show(want)}; got ${show(idsOf(d, idOf))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
