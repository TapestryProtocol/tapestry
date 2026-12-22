'use strict';
/**
 * graph check-nodes: up to 100 tapestryKeys, each checked against every JSON Schema node of every concept whose class
 * thread reaches it, in the card's order, with its Nodes-table row, so the Nodes tab's marks are the word page's (story
 * tapestry-explorer-validation #1). Its own suite (ADR graph-operations-foundation/0001 Decision 12), run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md (Decisions 2, 5 and 6,
 *          and Amendment 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-validation/1-the-nodes-tab-checks-each-word.test-plan.md (CN1 to CN11)
 *
 * Stack-free. Every request goes through test/helpers/operationsHarness.js, with the real central check and the real
 * catalog, every statement run by test/helpers/cypherEngine.js (graphFake { engine: 'cypher' }), no installed-firmware
 * list (firmwareList false). The main graph is the marks seed (test/helpers/marksGraph.js's seedMarks(), unchanged),
 * with its store entries put into the run's own Tapestry LMDB (graphOpsSuite.js's childEnv) first, mutt's entry then
 * spoiled (bytes the store can't decode), and test/helpers/nodeMarksSeeds.js's marksAsWords() changes in the run: every
 * NostrEvent node given created_at (without it R1 calls each one a placeholder and the seed holds no word), a NostrUser
 * animal's superset reaches, and a placeholder. The oracles are the earlier reads, read in the same run: graph
 * list-words for which nodes are words, graph list-nodes for each word's row, graph check-node for its built, builtAt,
 * json and checks, and graph list-validation-nodes for the card's order. CN8 counts statements in runs of their own, one
 * request each, from the fake's state-file log. CN11 runs over the Nodes seed (test/helpers/nodesTableGraph.js's
 * seedNodes(), unchanged) with nodeMarksSeeds.js's ORDER_WORDS added, and loads src/lib/explorerNodeMarks.js inside the
 * test, so the suite loads without it.
 *
 *   CN1  listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/check-nodes, as tapestry graph
 *        check-nodes; its inputs exactly nodes (check-elements' nodes schema, required) and pov (reads.js's); its
 *        refusals; /docs lists the two
 *   CN2  the answer's shape: { entries, pov }; each entry { node, word, row, built, builtAt, json, checks }; each check
 *        check-node's CHECK, each finding its FINDING; a word's row has exactly list-nodes' row keys; every answer
 *        validates against the declared result
 *   CN3  an entry for each distinct key asked, in the order first asked: rover and dog's header words; a key no node has,
 *        the change entry, the orphan set, the tag node, a placeholder and a NostrUser a concept reaches word false, with
 *        row null, built false, builtAt null, json null and no check
 *   CN4  the word page's facts, for every word list-words gives on the marks seed: word true, row list-nodes' row, built,
 *        builtAt and json check-node's, checks check-node's in list-validation-nodes' order, and explorerWord.js's
 *        reasonsOf over each check what it gives over check-node's same check
 *   CN5  the card's order, by hand: Spot's checks run irish setter, dog, animal, word (B11's order, not check-node's);
 *        Twin's run A, then B, by name, though B has the lower key; lattice's run frame, then ontology
 *   CN6  every key of the marks seed, 100 a request: an entry each, in the order asked, word true exactly for the rows
 *        list-nodes gives the kind word
 *   CN7  100 keys answer 200 with 100 entries; 101 keys, a key that is no tapestryKey and no nodes are refused naming
 *        nodes; node= is unknown-input; a hex that is no owner's (a stranger's, an admin's) is unknown-pov and house is
 *        invalid-input; 401 and 403; an admin reads what the owner reads; the owner's point of view (named, by default,
 *        by hex) gives the entries everyone's does
 *   CN8  one call sends at most six statements, the same number for 3 keys as for 100, all reads; the store's entries
 *        and the graph are the same after every call, and nothing signs
 *   CN9  the command graph check-nodes --nodes <k> --nodes <k> --pov everyone prints the route's body, both keys asked;
 *        its refusal exits 1 and prints the route's; the catalog's §1 row cites ADR tapestry-explorer-validation/0001,
 *        and "At a glance" counts it among the graph reads
 *   CN10 one source: check-nodes.js takes checkOf from ./_check and defines no checkOf, findingOf or builtAtOf; takes
 *        something from ./_nodeRows; declares _check.js's CHECK as its checks' items; holds no 64-character hex
 *   CN11 a mark view lists words in list-nodes' order: over the Nodes seed with the order words added, each check-nodes
 *        entry given one passing check by hand, explorerNodeMarks.js's markPage with choice passes lists the very rows,
 *        in the very order, list-nodes lists once its rows of other kinds are dropped: by name and by labels, each way,
 *        with the filter apple and with the label ScoreCard
 *
 * Story 2 (2-check-every-word-meets-its-bound.md and its test plan; Amendment 3, Decision 9). One child, as one server,
 * runs check-nodes over the marks seed with 80 kinds and one referred kind added (nodeMarksSeeds.js's addKinds and
 * addReferredKind): every word, 100 keys a call, three rounds, with a json tag, a store entry a json tag names and a
 * word's Tapestry JSON changed between the second and the third.
 *   CN12 each JSON Schema's text is read once and compiled once in the first round, none in the second, and only the
 *        changed ones in the third
 *   CN13 every word's entry is its hand answer (wordGraph.js's and marksGraph.js's, and each kind's) in the first round
 *        and the second, and the second's entries are the first's, field for field
 *   CN14 the third round's marks follow the changed json tag, the changed store entry and the changed word, and every
 *        other entry is as it was
 *
 * EXPECTED at story 2's Test Design: CN12 fails, since check-nodes reads a JSON Schema's text for every check and
 * compiles again past 32 schemas. CN13 and CN14 pass: they hold what the change must keep.
 *
 * EXPECTED NOW (pre-implementation): every test fails. CN1 to CN10 fail at their first step, which checks that
 * src/operations/catalog/graph/check-nodes.js exists (ADR tapestry-explorer-validation/0001 Decision 2), before any
 * request is sent. CN11 fails first on src/lib/explorerNodeMarks.js, which does not exist yet (Decision 6, Amendment 1);
 * once it does, it fails on check-nodes.js.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const OC = require('../../helpers/operationsCatalog');
const { seedNodes } = require('../../helpers/nodesTableGraph');
const { PAIR_KEYS, BUILT_ISO } = require('../../helpers/wordGraph');
const SEEDS = require('../../helpers/nodeMarksSeeds');

const { ROOT, ADMIN, OWNER, STRANGER, assert, tmp } = S;
/** S.show, always text: an assertion's message is built before the assertion is judged, so show(undefined).slice must not throw. */
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: graph check-nodes');

const NAME = 'check-nodes';
const GRAPH = '/api/tapestry/graph';
const ROUTE = `${GRAPH}/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const CE_DECL = path.join(ROOT, 'src/operations/catalog/graph/check-elements.js');
const CHECK_FILE = path.join(ROOT, 'src/operations/catalog/graph/_check.js');
const SCHEMAS_FILE = path.join(ROOT, 'src/operations/catalog/graph/_schemas.js');
const READS = path.join(ROOT, 'src/operations/reads.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const MARKS_LIB = path.join(ROOT, 'src/lib/explorerNodeMarks.js');
const WORD_LIB = path.join(ROOT, 'src/lib/explorerWord.js');
const WORDS_LIB = path.join(ROOT, 'src/lib/explorerWords.js');
const ADR = 'ADR tapestry-explorer-validation/0001';
const D2 = `${ADR} Decision 2`;
const D5 = `${ADR} Decision 5`;
const D6 = `${ADR} Decision 6`;
const A1 = `${ADR} Amendment 1`;
const A3 = `${ADR} Amendment 3`;
const ANSWER_KEYS = ['entries', 'pov'];
const ENTRY_KEYS = ['built', 'builtAt', 'checks', 'json', 'node', 'row', 'word'];
const CHECK_KEYS = ['cause', 'concept', 'findings', 'olderWordSchema', 'outcome', 'problem', 'schema'];
const FINDING_KEYS = ['keyword', 'params', 'path', 'schemaPath', 'words'];
/** list-nodes' row: R.NODE's five facts with labels, kind, workedOutName, concepts and description. */
const ROW_KEYS = ['address', 'author', 'concepts', 'description', 'kind', 'labels', 'name', 'own', 'tapestryKey', 'workedOutName'];
const INPUTS = ['nodes', 'pov'];
const MOVED = ['checkOf', 'findingOf', 'builtAtOf'];
/** An entry for a key that is no word (test plan, "The read graph check-nodes"). */
const EMPTY = { row: null, built: false, builtAt: null, json: null, checks: [] };
const PAGE = 200;

const canon = (x) => String(JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v)));
const same = (a, b) => canon(a) === canon(b);
const sameRef = (a, b) => a.schema.tapestryKey === b.schema.tapestryKey && a.concept.tapestryKey === b.concept.tapestryKey;
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet: graph check-nodes, up to 100 tapestryKeys each checked against every JSON Schema node of its concepts, with its Nodes-table row (${D2})`);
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
const getOf = (op, id, params) => ({ id, method: 'GET', url: q(`${GRAPH}/${op}`, params), caller: 'owner' });
const LIST = { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' };
const ev = { pov: 'everyone' };
const fresh = (n) => Array.from({ length: n }, () => crypto.randomUUID());

function ok(a, id) {
  needDecl();
  const x = a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${D2}); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.entries), `${id} answers { pov, entries } (${D2}, Answer); got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(a, id, status, code, input) {
  needDecl();
  const x = a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code} (${D2}, Refusals); got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
/** An earlier read's answer in the same run: 200, its data. */
function other(a, id) {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `guard: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
  return x.body.data;
}

/** One harness run of `requests` (and `cli`) over the graph in `file`, every statement on the Cypher engine, no firmware list. */
const runOver = (file, dir, requests, cli = [], { spy = false } = {}) => S.answered(S.runHarness({ spy, firmwareList: false, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }] }, { dir }));

/** list-nodes' pages of 200 by offset, enough for every keyed row of `state`. */
const pagesOf = (state) => Math.max(1, Math.ceil(SEEDS.keyedRows(state).length / PAGE));
const nodePages = (prefix, params, n) => Array.from({ length: n }, (_, i) => getOf('list-nodes', `${prefix}-${i}`, { ...params, limit: PAGE, offset: i * PAGE }));
/** list-nodes' rows of pages `${prefix}-<i>`, joined, stopping at a page whose offset is not the one asked (the last page again). */
function rowsOf(a, prefix, n) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    const d = other(a, `${prefix}-${i}`);
    if (d.offset !== i * PAGE) break;
    rows.push(...d.nodes);
  }
  return rows;
}

/**
 * The store's entries in `dir`, by key, read in a child of childEnv(dir): each entry's stored bytes, base64, so mutt's
 * spoiled entry reads too (listKeys decodes every value, and throws on it).
 */
function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const db = require(${JSON.stringify(STORE)}).getDb();
    const out = {};
    for (const key of db.getKeys({ limit: 10000 })) { const bytes = db.getBinary(key); out[key] = bytes ? Buffer.from(bytes).toString('base64') : null; }
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `the store in ${dir} reads in a child; ${(child.stderr || '').slice(-600)}`);
  return out;
}

// ── MAIN: the marks seed as words, every request CN1 to CN7 and CN9 read, the oracles, the command, with the spy ──
let MAIN = null;
function main() {
  needDecl();
  if (MAIN) return MAIN;
  const seed = SEEDS.marksAsWords();
  const k = seed.keys;
  const dir = tmp(`${NAME}-run-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  seed.spoil(dir, ['mutt']);
  const storeBefore = storeIn(dir);
  const before = S.readState(file);
  const unknown = crypto.randomUUID();
  const candidates = SEEDS.elementTargets(seed.state);
  const every = SEEDS.keyedRows(seed.state);
  const pages = pagesOf(seed.state);
  const three = [k.rover, k.spot, k.garbled];
  const hundred = [...three, ...fresh(97)];
  const a = runOver(file, dir, [
    get('asked', { nodes: [k.rover, unknown, k['change-entry'], k.rover, k['orphan-set'], k['tag-node'], k.dog, k.placeholder, k['person-reached']], ...ev }),
    getOf('list-words', 'words', { pov: 'everyone', limit: PAGE }),
    ...nodePages('ln', ev, pages),
    ...candidates.map((key) => getOf('check-node', `cn-${key}`, { node: key, ...ev })),
    ...candidates.map((key) => getOf('list-validation-nodes', `vn-${key}`, { node: key, ...ev })),
    ...chunks(candidates, 100).map((keys, i) => get(`candidates-${i}`, { nodes: keys, ...ev })),
    get('card', { nodes: [k.spot, k.twin, k.lattice], ...ev }),
    ...chunks(every, 100).map((keys, i) => get(`every-${i}`, { nodes: keys, ...ev })),
    get('hundred', { nodes: hundred, ...ev }),
    get('too-many', { nodes: fresh(101), ...ev }),
    get('bad-node', { nodes: [k.rover, 'nope'], ...ev }),
    get('no-nodes', ev),
    get('unknown-input', { nodes: [k.rover], node: k.rover }),
    get('pov-stranger', { nodes: [k.rover], pov: STRANGER }),
    get('pov-admin', { nodes: [k.rover], pov: ADMIN }),
    get('pov-house', { nodes: [k.rover], pov: 'house' }),
    get('three', { nodes: three, ...ev }),
    get('three-owner', { nodes: three, pov: 'owner' }),
    get('three-default', { nodes: three }),
    get('three-owner-hex', { nodes: three, pov: OWNER }),
    get('visitor', { nodes: three, ...ev }, 'visitor'),
    get('stranger', { nodes: three, ...ev }, 'stranger'),
    get('admin', { nodes: [k.spot, k.twin, k.lattice], ...ev }, 'admin'),
    get('route-cli', { nodes: [k.lattice, k.stray], ...ev }),
    get('route-cli-refusal', { nodes: ['nope'] }),
    LIST,
  ], [
    { id: 'cli', argv: ['graph', NAME, '--nodes', k.lattice, '--nodes', k.stray, '--pov', 'everyone'] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--nodes', 'nope'] },
  ], { spy: true });
  const idOf = new Map();
  for (const [id, key] of Object.entries(k)) if (!idOf.has(key)) idOf.set(key, id);
  MAIN = {
    a, seed, k, dir, file, unknown, candidates, every, pages, hundred,
    before, after: S.readState(file), storeBefore, storeAfter: storeIn(dir),
    idOf: (key) => idOf.get(key) || key,
  };
  return MAIN;
}

/** The declaration, check-elements' nodes input, /docs and reads.js's pieces, loaded in a child. */
let DECLARED = null;
function declared() {
  needDecl();
  if (DECLARED) return DECLARED;
  const child = spawnSync(process.execPath, ['-e', `
    const R = require(${JSON.stringify(READS)});
    const d = require(${JSON.stringify(DECL)});
    const ce = require(${JSON.stringify(CE_DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    const pick = (r) => r && { code: r.code, status: r.status };
    process.stdout.write('RESULT:' + JSON.stringify({
      inputs: d.inputs, refusals: (d.refusals || []).map(pick), result: d.result, ceNodes: ce.inputs && ce.inputs.nodes,
      docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null,
      R: { pov: R.POV_INPUT, POV: R.POV, unknownPov: pick(R.UNKNOWN_POV) },
    }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-decl-`)) });
  DECLARED = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(DECLARED, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  return DECLARED;
}

/** Entry `e` for a key that is no word: word false and the empty fields. */
function compareStranger(e, key, label) {
  assert(e && e.node === key, `${label}: the entry is for the key asked, in the order first asked (${D2}, Answer); got ${show(e && e.node)}`);
  assert(e.word === false && same({ row: e.row, built: e.built, builtAt: e.builtAt, json: e.json, checks: e.checks }, EMPTY), `${label}: word false, row null, built false, builtAt null, json null, checks [] (${D2}: "word … False for a key that names no node, a change entry, a node of the first four kinds, or a node no concept reaches"); got ${show(e).slice(0, 400)}`);
}

test('CN1: it is listed for an admin as a GET read for the owner and admins at /api/tapestry/graph/check-nodes, as tapestry graph check-nodes; its inputs are exactly nodes (check-elements\' nodes schema, required: 1 to 100 tapestryKeys, one query value each) and pov (reads.js\'s); its refusals are missing-input, invalid-input, unknown-input, unknown-pov, 401 and 403; /docs lists the two', () => {
  const { a } = main();
  const list = a.req('list');
  const e = ((list.body && list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${D2}); problems: ${show(list.body && list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE && e.command === `tapestry graph ${NAME}`, `a GET read for the owner and admins at ${ROUTE}, as tapestry graph ${NAME} (${D2}; test plan, "The read graph check-nodes"); got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route, command: e.command })}`);
  assert(same(Object.keys(e.inputs).sort(), INPUTS), `its inputs are exactly nodes and pov (${D2}, Inputs); got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'invalid-input:400', 'unknown-input:400', 'unknown-pov:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c} (${D2}, Refusals; test plan, "The read graph check-nodes"); got ${show(codes)}`);
  }
  const x = declared();
  assert(same(x.docs, INPUTS), `/docs has GET ${ROUTE} with its two query parameters; got ${show(x.docs)}`);
  const n = x.inputs.nodes;
  assert(n && n.required === true && x.ceNodes && same(n.schema, x.ceNodes.schema), `nodes is required, with check-elements' nodes schema: an array of 1 to 100 tapestryKeys (KEY_PATTERN), one query value each (${D2}, Inputs: "MAX_NODES = 100, as check-elements"); got ${show(n)}, check-elements' ${show(x.ceNodes && x.ceNodes.schema)}`);
  assert(n.schema && n.schema.type === 'array' && n.schema.minItems === 1 && n.schema.maxItems === 100, `guard: nodes takes 1 to 100; got ${show(n.schema)}`);
  assert(x.inputs.pov && same(x.inputs.pov.schema, x.R.pov.schema), `its pov input is reads.js's POV_INPUT (${D2}, Inputs); got ${show(x.inputs.pov)}`);
  assert(x.R.unknownPov && x.refusals.some((r) => r && r.code === x.R.unknownPov.code && r.status === x.R.unknownPov.status), `it declares reads.js's ${show(x.R.unknownPov)} (${D2}, Refusals); got ${show(x.refusals)}`);
  const props = (x.result && x.result.schema && x.result.schema.properties) || {};
  assert(x.R.POV && same(props.pov, x.R.POV), `its answer's pov is reads.js's POV; got ${show(props.pov)}`);
});

test('CN2: the answer is { entries, pov }; each entry { node, word, row, built, builtAt, json, checks }; each check check-node\'s CHECK, each finding its FINDING; a word\'s row has exactly list-nodes\' row keys; every answer validates against the declared result', () => {
  const { a } = main();
  const ids = ['asked', 'card', 'hundred', 'three', 'three-owner', 'three-default', 'three-owner-hex', 'admin', 'route-cli', 'candidates-0', ...Object.keys(a.requests).filter((id) => /^every-\d+$/.test(id))];
  let words = 0;
  for (const id of ids) {
    const d = ok(a, id);
    assert(same(Object.keys(d).sort(), ANSWER_KEYS), `${id}: the answer is ${show(ANSWER_KEYS)}, in that key set (${D2}, Answer); got ${show(Object.keys(d))}`);
    assert(d.pov && same(Object.keys(d.pov).sort(), ['cutoff', 'name', 'observer', 'scored']), `${id}: pov is reads.js's POV; got ${show(d.pov)}`);
    for (const e of d.entries) {
      assert(same(Object.keys(e).sort(), ENTRY_KEYS), `${id}: an entry is ${show(ENTRY_KEYS)} (${D2}, Answer; test plan); got ${show(Object.keys(e))}`);
      if (e.word === true) {
        words++;
        assert(e.row && same(Object.keys(e.row).sort(), ROW_KEYS), `${id}: a word's row has exactly list-nodes' row keys, ${show(ROW_KEYS)} (${D2}: "the row list-nodes gives it, field for field (ROW)"); got ${show(e.row && Object.keys(e.row))}`);
      }
      for (const c of e.checks) {
        assert(same(Object.keys(c).sort(), CHECK_KEYS), `${id}: a check is check-node's CHECK, ${show(CHECK_KEYS)}; got ${show(Object.keys(c))}`);
        assert(same(Object.keys(c.schema).sort(), ['name', 'tapestryKey']) && same(Object.keys(c.concept).sort(), ['key', 'name', 'tapestryKey']), `${id}: schema { tapestryKey, name }, concept { tapestryKey, name, key }; got ${show([c.schema, c.concept])}`);
        for (const f of c.findings) {
          const want = [...FINDING_KEYS, ...(['const', 'enum', 'contains'].includes(f.keyword) ? ['holds'] : []), ...(f.keyword === 'contains' ? ['wants'] : [])].sort();
          assert(same(Object.keys(f).sort(), want), `${id}: a ${f.keyword} finding is ${show(want)}; got ${show(Object.keys(f))}`);
        }
      }
    }
  }
  assert(words > 20, `guard: the answers hold words to check the shape of; got ${words}`);
  const schema = declared().result && declared().result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const id of ids) assert(valid(ok(a, id)), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
});

test('CN3: rover, a key no node has, the change entry, rover again, the orphan set, the tag node, dog\'s header, a placeholder and a NostrUser a concept reaches: one entry for each distinct key, in the order first asked; rover and dog\'s header (an element of concept header) are words, and each other entry has word false, row null, built false, builtAt null, json null and no check', () => {
  const { a, k, unknown } = main();
  const d = ok(a, 'asked');
  const order = [k.rover, unknown, k['change-entry'], k['orphan-set'], k['tag-node'], k.dog, k.placeholder, k['person-reached']];
  assert(same(d.entries.map((e) => e.node), order), `one entry for each distinct key of nodes, in the order first asked, rover's second asking dropped (${D2}, Answer: "each key once"); got ${show(d.entries.map((e) => e.node))}, want ${show(order)}`);
  for (const [i, id] of [[0, 'rover'], [5, 'dog\'s header']]) {
    const e = d.entries[i];
    assert(e.word === true && e.row && e.row.kind === 'word' && e.row.tapestryKey === e.node, `${id} is a word: word true, a row of kind word for its key (${D2}; ${ADR} Decision 1); got ${show(e).slice(0, 400)}`);
  }
  compareStranger(d.entries[1], unknown, 'a key no node has');
  compareStranger(d.entries[2], k['change-entry'], 'a change entry');
  compareStranger(d.entries[3], k['orphan-set'], 'a set no concept reaches');
  compareStranger(d.entries[4], k['tag-node'], 'a tag node');
  compareStranger(d.entries[6], k.placeholder, 'a placeholder (R1\'s first form)');
  compareStranger(d.entries[7], k['person-reached'], 'a NostrUser animal\'s superset reaches: a person node');
});

test('CN4: the word page\'s facts, for every word list-words gives on the marks seed: word true; row list-nodes\' row; built, builtAt and json check-node\'s; checks check-node\'s, in list-validation-nodes\' order, matched by JSON Schema node and concept; and explorerWord.js\'s reasonsOf over each check with the entry gives what it gives over check-node\'s same check', () => {
  const { a, k, candidates, pages, idOf } = main();
  const { reasonsOf } = require(WORD_LIB);
  const { WORDS } = require(WORDS_LIB);
  const listed = other(a, 'words');
  assert(Array.isArray(listed.words) && listed.cursor === null, `guard: graph list-words answers its words in one page; got ${show(listed).slice(0, 300)}`);
  const words = listed.words.map((w) => w.tapestryKey);
  for (const id of ['spot', 'twin', 'lattice', 'mutt', 'garbled', 'never-built', 'broken-held', 'chicken']) {
    assert(words.includes(k[id]), `guard: list-words gives ${id}, a word of the marks seed (with created_at); got ${show(words.map(idOf))}`);
  }
  const rowOf = new Map(rowsOf(a, 'ln', pages).map((r) => [r.tapestryKey, r]));
  const entryOf = new Map();
  for (const id of Object.keys(a.requests).filter((x) => /^candidates-\d+$/.test(x))) for (const e of ok(a, id).entries) entryOf.set(e.node, e);
  const brief = (cs) => (cs || []).map((c) => `${idOf(c.concept.tapestryKey)}/${idOf(c.schema.tapestryKey)}:${c.outcome}`);
  const problems = [];
  for (const key of words) {
    const id = idOf(key);
    if (!candidates.includes(key)) { problems.push(`${id}: list-words gives it, but no set holds it through HAS_ELEMENT, so the word page's reads weren't sent for it`); continue; }
    const e = entryOf.get(key);
    const cn = other(a, `cn-${key}`);
    const vn = other(a, `vn-${key}`);
    if (!e || e.word !== true) { problems.push(`${id}: word ${show(e && e.word)}, want true`); continue; }
    if (!same(e.row, rowOf.get(key))) problems.push(`${id}: row ${canon(e.row).slice(0, 300)}, list-nodes' ${canon(rowOf.get(key)).slice(0, 300)}`);
    if (e.built !== cn.built || e.builtAt !== cn.builtAt || e.json !== cn.json) problems.push(`${id}: built, builtAt, json ${show([e.built, e.builtAt, e.json])}, check-node's ${show([cn.built, cn.builtAt, cn.json])}`);
    const want = vn.validationNodes.map((v) => cn.checks.find((c) => c.schema.tapestryKey === v.tapestryKey && c.concept.tapestryKey === v.concept));
    assert(want.every(Boolean) && want.length === cn.checks.length, `guard: ${id}'s list-validation-nodes rows and check-node's checks are the same (JSON Schema node, concept) pairs; rows ${show(vn.validationNodes.map((v) => `${idOf(v.concept)}/${idOf(v.tapestryKey)}`))}, checks ${show(brief(cn.checks))}`);
    if (!same(e.checks, want)) {
      problems.push(`${id}: checks ${show(brief(e.checks))}, want check-node's in the card's order ${show(brief(want))}${same(brief(e.checks), brief(want)) ? ` (a check differs: ${canon(e.checks).slice(0, 500)} vs ${canon(want).slice(0, 500)})` : ''}`);
      continue;
    }
    for (const c of cn.checks) {
      const mine = e.checks.find((x) => sameRef(x, c));
      const ours = reasonsOf(mine, e, WORDS);
      const theirs = reasonsOf(c, cn, WORDS);
      if (!same(ours, theirs)) problems.push(`${id}, ${idOf(c.concept.tapestryKey)}: reasonsOf with the entry ${canon(ours).slice(0, 300)}, with check-node's answer ${canon(theirs).slice(0, 300)}`);
    }
  }
  assert(problems.length === 0, `each word's entry is the word page's, so the Nodes tab's mark and reasons are the word page's, word for word (${D2}, Answer; story AC1): ${problems.join('; ')}`);
});

test('CN5: the card\'s order, by hand: Spot\'s checks run irish setter, dog, animal, word, B11\'s order, not check-node\'s by name; Twin\'s run A, then B, by name, though B has the lower tapestryKey; lattice\'s run frame, then ontology, as its card shows them', () => {
  const { a, k, idOf } = main();
  const d = ok(a, 'card');
  assert(same(d.entries.map((e) => e.node), [k.spot, k.twin, k.lattice]), `one entry each, in the order asked; got ${show(d.entries.map((e) => idOf(e.node)))}`);
  const [spot, twin, lattice] = d.entries;
  const concepts = (e) => e.checks.map((c) => idOf(c.concept.tapestryKey));
  assert(same(concepts(spot), ['irish-setter', 'dog', 'animal', 'word']), `Spot's checks run irish setter, dog, animal, word: concepts in B11's order, most specific first, as list-validation-nodes orders validationNodes (${D2}, Answer: "in the card's order"); check-node's order, animal, dog, irish setter, word, would be by name; got ${show(concepts(spot))}`);
  const schemas = twin.checks.map((c) => c.schema.tapestryKey);
  assert(same(schemas, [PAIR_KEYS.high, PAIR_KEYS.low]), `Twin's checks run A, then B: one concept's JSON Schema nodes by name, then tapestryKey (nameOrder), though B has the lower key (${D2}); got ${show(twin.checks.map((c) => c.schema.name))}`);
  assert(same(concepts(lattice), ['frame', 'ontology']), `lattice's checks run frame, then ontology: neither concept is under the other, so B11's tie goes by name, as its card shows them (${D2}); got ${show(concepts(lattice))}`);
});

test('CN6: every key of the marks seed, asked 100 a request: an entry each, in the order asked, and word is true exactly for the rows list-nodes gives the kind word', () => {
  const { a, every, pages, idOf } = main();
  const ids = Object.keys(a.requests).filter((id) => /^every-\d+$/.test(id)).sort((x, y) => Number(x.split('-')[1]) - Number(y.split('-')[1]));
  assert(ids.length === Math.ceil(every.length / 100) && ids.length > 1, `guard: the seed's ${every.length} keys go 100 a request; got ${ids.length} requests`);
  const entries = ids.flatMap((id) => ok(a, id).entries);
  assert(same(entries.map((e) => e.node), every), `an entry for each key asked, in the order asked (${D2}, Answer); got ${entries.length} entries for ${every.length} keys`);
  const rows = rowsOf(a, 'ln', pages);
  const kindOf = new Map(rows.map((r) => [r.tapestryKey, r.kind]));
  assert(rows.length === every.length, `guard: list-nodes lists every keyed row of the seed once; got ${rows.length} rows for ${every.length} keys`);
  const wrong = entries.filter((e) => e.word !== (kindOf.get(e.node) === 'word')).map((e) => `${idOf(e.node)}: word ${show(e.word)}, list-nodes' kind ${show(kindOf.get(e.node))}`);
  assert(wrong.length === 0, `word is true exactly for the rows list-nodes gives the kind word (${D2}: "word: whether the node is a word by Decision 1's tests"): ${wrong.join('; ')}`);
  assert(entries.some((e) => e.word) && entries.some((e) => !e.word), 'guard: the seed holds words and nodes that are not');
});

test('CN7: 100 keys answer 200 with 100 entries in the order asked; 101 keys, a key that is no tapestryKey and no nodes are refused, each naming nodes; node= is unknown-input; a hex that is no owner\'s (a stranger\'s, an admin\'s) is unknown-pov and house is invalid-input; a visitor gets 401, a stranger 403; an admin reads what the owner reads; the owner\'s point of view, named, by default and by hex, gives the entries everyone\'s does', () => {
  const { a, hundred } = main();
  const d = ok(a, 'hundred');
  assert(d.entries.length === 100 && same(d.entries.map((e) => e.node), hundred), `100 keys give 100 entries, in the order asked (${D2}, Inputs: 1 to 100); got ${d.entries.length}`);
  assert(same(d.entries.slice(0, 3).map((e) => e.word), [true, true, true]) && d.entries.slice(3).every((e) => e.word === false), `rover, Spot and Garbled are words, the 97 keys no node has are not; got ${show(d.entries.map((e) => e.word))}`);
  const cases = [
    ['too-many', 400, 'invalid-input', 'nodes'],
    ['bad-node', 400, 'invalid-input', 'nodes'],
    ['no-nodes', 400, 'missing-input', 'nodes'],
    ['unknown-input', 400, 'unknown-input', 'node'],
    ['pov-stranger', 400, 'unknown-pov', 'pov'],
    ['pov-admin', 400, 'unknown-pov', 'pov'],
    ['pov-house', 400, 'invalid-input', 'pov'],
  ];
  for (const [id, status, code, input] of cases) refused(a, id, status, code, input);
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403 (D1); got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok(a, 'admin').entries, ok(a, 'card').entries), 'an admin reads what the owner reads');
  const everyone = ok(a, 'three');
  for (const id of ['three-owner', 'three-default', 'three-owner-hex']) {
    const o = ok(a, id);
    assert(o.pov && o.pov.name === 'owner', `${id}: pov is the owner's, echoed; got ${show(o.pov)}`);
    assert(same(o.entries, everyone.entries), `${id}: the point of view decides nothing: concepts, JSON Schema nodes and the store are structure, so the owner's entries are everyone's (${D2}, Inputs); got ${canon(o.entries).slice(0, 300)}`);
  }
  const listed = (((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME) || { refusals: [] }).refusals.map((x) => `${x.code}:${x.status}`);
  const undeclared = [...new Set(cases.map(([, status, code]) => `${code}:${status}`))].filter((c) => !listed.includes(c));
  assert(undeclared.length === 0, `each refusal it gives is one it declares (${D2}, Refusals); undeclared ${show(undeclared)} of ${show(listed)}`);
});

/** CN8's two runs, each one request in a harness run of its own, with the statements its log holds. */
let COUNTS = null;
function counted() {
  needDecl();
  if (COUNTS) return COUNTS;
  const one = (label, nodes) => {
    const seed = SEEDS.marksAsWords();
    const dir = tmp(`${NAME}-count-${label}-`);
    const file = seed.file(dir);
    seed.storeIn(dir);
    const before = S.readState(file);
    const a = runOver(file, dir, [get(label, { nodes: nodes(seed.keys), ...ev })]);
    return { x: a.req(label), log: S.readState(file).log.slice(before.log.length) };
  };
  const three = (k) => [k.rover, k.spot, k.garbled];
  const extra = fresh(97);
  COUNTS = { three: one('three', three), hundred: one('hundred', (k) => [...three(k), ...extra]) };
  return COUNTS;
}

test('CN8: one call sends at most six statements to Neo4j, every one a read, the same number for 3 keys as for 100; the store\'s entries and the graph are the same after every call, and nothing signs or publishes', () => {
  const c = counted();
  const counts = {};
  for (const label of ['three', 'hundred']) {
    const { x, log } = c[label];
    assert(x.status === 200, `${label} answers 200 (${D2}); got ${x.status} ${show(x.body).slice(0, 400)}`);
    const words = x.body.data.entries.slice(0, 3);
    assert(words.every((e) => e.word === true) && words[1].checks.length === 4, `guard: ${label}'s first three keys are words, Spot's with four concepts, so the placement statement runs; got ${show(words.map((e) => [e.word, e.checks.length]))}`);
    assert(log.length > 0 && log.every((e) => e.call === 'read'), `${label}: every statement is a read, outside any write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
    counts[label] = log.length;
    assert(log.length <= 6, `${label}: one call sends at most six statements, each starting from keyed nodes (${D2}, Statements); got ${log.length}: ${show(log.map((e) => String(e.query).slice(0, 90)))}`);
  }
  assert(counts.three === counts.hundred, `3 keys and 100 send the same number of statements: none is sent for each key (${D2}; test plan, "Its statements"); got ${counts.three} for 3 and ${counts.hundred} for 100`);
  const { a, seed, before, after, storeBefore, storeAfter } = main();
  ok(a, 'card');
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `${NAME} opens no write transaction (D3); the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  const graphOf = (g) => show({ nodes: g.nodes, rels: g.rels });
  assert(graphOf(after) === graphOf(before), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  assert(Object.keys(storeBefore).length === seed.entries.length, `guard: the store holds the seed's ${seed.entries.length} entries before the calls; got ${Object.keys(storeBefore).length}`);
  assert(same(storeAfter, storeBefore), `the store's entries are the same after the calls: a mark reads the store and writes nothing (D57, D59, ${D2}); keys before ${Object.keys(storeBefore).length}, after ${Object.keys(storeAfter).length}`);
});

test('CN9: the command graph check-nodes --nodes <key> --nodes <key> --pov everyone prints the route\'s body, both keys asked; its refusal exits 1 and prints the route\'s; the catalog\'s §1 row cites ADR tapestry-explorer-validation/0001 and says Built, and "At a glance" counts it among the graph reads', () => {
  const { a, k } = main();
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
  assert(same(ok(a, 'route-cli').entries.map((e) => e.node), [k.lattice, k.stray]), `--nodes twice asks for both keys (test plan: "--nodes <key> [--nodes <key> …]"); got ${show(ok(a, 'route-cli').entries.map((e) => e.node))}`);
  refused(a, 'route-cli-refusal', 400, 'invalid-input', 'nodes');
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const row = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['tapestry-explorer-validation/0001', `Built: \`GET ${ROUTE}\``]) {
    assert(row.includes(w), `the catalog's §1 ${NAME} row names ${w} (${ADR} Consequences, "Catalog and counts"; Implementation notes); got ${show(row.slice(0, 400))}`);
  }
  const problems = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(problems.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${problems.join('; ')}`);
});

/**
 * Whether `code` takes `name` from the module it requires as `rel` (with or without .js): by destructuring the require,
 * by a member of the require itself, or by a member of a name the require is bound to.
 */
function takes(code, rel, name) {
  const req = `require\\(\\s*['"]${rel.replace(/[./]/g, '\\$&')}(?:\\.js)?['"]\\s*\\)`;
  if (new RegExp(`\\{[^}]*\\b${name}\\b[^}]*\\}\\s*=\\s*${req}`).test(code)) return true;
  if (new RegExp(`${req}\\s*\\.\\s*${name}\\b`).test(code)) return true;
  const bound = code.match(new RegExp(`(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*${req}`));
  return !!bound && new RegExp(`(?<![\\w$.])${bound[1].replace(/\$/g, '\\$')}\\s*\\.\\s*${name}\\b`).test(code);
}

test('CN10: one source: check-nodes.js takes checkOf from ./_check and defines no checkOf, findingOf or builtAtOf of its own; it takes something from ./_nodeRows; it declares _check.js\'s CHECK as its checks\' items; and it holds no 64-character hex', () => {
  needDecl();
  const src = fs.readFileSync(DECL, 'utf8');
  const code = S.stripComments(src);
  assert(takes(code, './_check', 'checkOf'), `check-nodes.js takes checkOf from ./_check, unchanged, so the cell's mark is the word page's (${D2}, The checks; ${ADR} Constraints: "One rule for every place a mark shows")`);
  const defines = MOVED.filter((n) => new RegExp(`(?:^|[^\\w$.])(?:function\\s*\\*?\\s*${n}\\s*\\(|(?:const|let|var)\\s+${n}\\s*=)`, 'm').test(code));
  assert(defines.length === 0, `check-nodes.js defines none of ${MOVED.join(', ')}: they are _check.js's (${D2}); it defines ${show(defines)}`);
  assert(/require\(\s*['"]\.\/_nodeRows(?:\.js)?['"]\s*\)/.test(code), `check-nodes.js takes something from ./_nodeRows: the kind tests, the class-thread pattern and wordRows, which builds list-nodes' ROW for words (${D5})`);
  const child = spawnSync(process.execPath, ['-e', `
    const C = require(${JSON.stringify(CHECK_FILE)});
    const d = require(${JSON.stringify(DECL)});
    const p = (s, k) => (s && s.properties ? s.properties[k] : null);
    const entries = p(d.result && d.result.schema, 'entries');
    const checks = p(entries && entries.items, 'checks');
    process.stdout.write('RESULT:' + JSON.stringify({ CHECK: C.CHECK || null, items: checks ? checks.items : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp(`${NAME}-shared-`)) });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(out, `_check.js and check-nodes.js load in a child; ${(child.stderr || '').slice(-600)}`);
  assert(out.CHECK && same(out.items, out.CHECK), `check-nodes.js declares _check.js's CHECK as the items of each entry's checks, so a check is check-node's (${D2}, Answer: "each checkOf's CHECK"); got ${show(out.items).slice(0, 300)}`);
  assert(!/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/.test(src), `${NAME}.js holds no 64-character hex (never hardcode the assistant key)`);
});

/** explorerNodeMarks.js, loaded inside the test that needs it, so the suite loads without it. */
function marksLib() {
  if (!fs.existsSync(MARKS_LIB)) throw new Error(`src/lib/explorerNodeMarks.js does not exist yet: the Nodes table's mark rules, markPage among them, which lists a mark view's rows in list-nodes' order (${D6}; ${A1}, item 1)`);
  let lib;
  try { lib = require(MARKS_LIB); } catch (e) { throw new Error(`src/lib/explorerNodeMarks.js does not load: ${e.message} (${A1}, item 1)`); }
  assert(typeof lib.markPage === 'function', `src/lib/explorerNodeMarks.js exports markPage(entries, view) (${D6}; ${A1}); it exports ${show(Object.keys(lib))}`);
  return lib;
}

/** CN11's run: the Nodes seed with the order words, check-nodes over every key, and list-nodes for each view. */
const VIEWS = [
  ['name-asc', { sort: 'name', dir: 'asc', filter: '', labels: [] }],
  ['name-desc', { sort: 'name', dir: 'desc', filter: '', labels: [] }],
  ['labels-asc', { sort: 'labels', dir: 'asc', filter: '', labels: [] }],
  ['labels-desc', { sort: 'labels', dir: 'desc', filter: '', labels: [] }],
  ['apple', { sort: 'name', dir: 'asc', filter: 'apple', labels: [] }],
  ['scorecard', { sort: 'name', dir: 'asc', filter: '', labels: ['ScoreCard'] }],
];
let ORDER = null;
function ordered() {
  needDecl();
  if (ORDER) return ORDER;
  const seed = seedNodes();
  const added = SEEDS.addOrderWords(seed);
  const dir = tmp(`${NAME}-order-`);
  const file = seed.file(dir);
  const every = SEEDS.keyedRows(seed.state);
  const a = runOver(file, dir, [
    get('order-entries', { nodes: every, ...ev }),
    ...VIEWS.map(([id, v]) => getOf('list-nodes', `view-${id}`, { pov: 'everyone', limit: PAGE, sort: v.sort, dir: v.dir, filter: v.filter || undefined, labels: v.labels.length ? v.labels : undefined })),
  ]);
  ORDER = { a, seed, added, every };
  return ORDER;
}

test('CN11: a mark view lists words in list-nodes\' order: over the Nodes seed with Zebra, zebra, Apple, two named apple, two with no name and one carrying ScoreCard added, each check-nodes entry given one passing check by hand, explorerNodeMarks.js\'s markPage with choice passes lists the very rows, in the very order, that list-nodes lists once its rows of other kinds are dropped: by name and by labels, each way, with the filter apple, and with the label ScoreCard', () => {
  const { markPage } = marksLib();
  const { a, seed, added } = ordered();
  const k = seed.keys;
  const d = ok(a, 'order-entries');
  const idOf = new Map(Object.entries(k).map(([id, key]) => [key, id]));
  const name = (key) => idOf.get(key) || key;
  const PASSES = { schema: { tapestryKey: '00000000-0000-4000-8000-00000000c011', name: 'JSON schema for the concept of words' }, concept: { tapestryKey: k.word, name: 'word', key: 'word' }, outcome: 'passes', cause: null, problem: null, findings: [], olderWordSchema: false };
  const entries = new Map(d.entries.map((e) => [e.node, e.word === true ? { ...e, checks: [PASSES] } : e]));
  const wordKeys = d.entries.filter((e) => e.word === true).map((e) => e.node);
  const want = [k.rover, k.lonely, k['unnamed-word'], ...added.map((id) => k[id])];
  assert(same([...wordKeys].sort(), [...want].sort()), `guard: check-nodes gives the Nodes seed's three words and the ${added.length} order words as words; got ${show(wordKeys.map(name))}`);
  const problems = [];
  for (const [id, v] of VIEWS) {
    const ln = a.req(`view-${id}`);
    assert(ln.status === 200 && ln.body && ln.body.data && Array.isArray(ln.body.data.nodes), `guard: list-nodes for ${id} answers 200; got ${ln.status} ${show(ln.body).slice(0, 300)}`);
    const expected = ln.body.data.nodes.filter((r) => r.kind === 'word').map((r) => r.tapestryKey);
    assert(expected.length > 0, `guard: list-nodes lists words for ${id}`);
    const page = markPage(entries, { page: 1, choice: 'passes', ...v });
    const got = page && Array.isArray(page.rows) ? page.rows.map((r) => r && r.tapestryKey) : null;
    if (!same(got, expected)) problems.push(`${id}: markPage lists ${show((got || []).map(name))}, list-nodes' words are ${show(expected.map(name))}`);
    else if (page.matched !== expected.length || page.offset !== 0) problems.push(`${id}: matched ${show(page.matched)} and offset ${show(page.offset)}, want ${expected.length} and 0`);
  }
  assert(problems.length === 0, `markPage's name and label orders are list-nodes' for words, names equal without case and names missing included (${D6}: "The Tester pins markPage's name and label orders against list-nodes' on the same rows"; test plan, "The pure modules"): ${problems.join('; ')}`);
});

// ── story 2 (ADR tapestry-explorer-validation/0001 Amendment 3, Decision 9): every word checked, 100 at a time, three times ──
const KINDS_ADDED = 80;
const OWNERS_SCHEMAS = 67;
const EVERY = 100;
/**
 * graph check-nodes run in one child, as one server runs it, over the marks seed with KINDS_ADDED kinds and the referred
 * kind added: every word, EVERY keys a call, three rounds. _schemas.js's readSchema and validatorOf are counted from
 * before _check.js loads, by the json tag's text and by the schema's JSON. Between rounds 2 and 3, and nowhere else:
 *   - kind 1's JSON Schema node's json tag asks for a note where it asked for a title;
 *   - the store's entry that the referred kind's json tag names (lmdb:<key>) asks for a note where it asked for a title,
 *     the tag itself the same;
 *   - the Tapestry JSON of 'kind-2-fits' loses its title.
 * → { seed, rounds: [{ entries, reads, compiles }], tags, … }, reads and compiles as [text, times].
 */
let ROUNDS = null;
function rounds() {
  needDecl();
  if (ROUNDS) return ROUNDS;
  const seed = SEEDS.marksAsWords();
  const kinds = SEEDS.addKinds(seed, KINDS_ADDED);
  const referred = SEEDS.addReferredKind(seed);
  const dir = tmp(`${NAME}-rounds-`);
  const file = seed.file(dir);
  seed.storeIn(dir);
  seed.spoil(dir, ['mutt']);
  const targets = SEEDS.elementTargets(seed.state);
  const spec = path.join(dir, 'rounds.json');
  fs.writeFileSync(spec, JSON.stringify({
    calls: chunks(targets, EVERY),
    kindOne: { was: JSON.stringify(SEEDS.kindSchema('kind1', 'title')), now: JSON.stringify(SEEDS.kindSchema('kind1', 'note')) },
    referred: [referred.reference, SEEDS.kindSchema('referred', 'note')],
    word: [seed.keys['kind-2-fits'], { ...seed.tapestryJson['kind-2-fits'], kind2: { note: 'its title is gone' } }],
  }));
  const child = spawnSync(process.execPath, ['-e', `
    const fs = require('fs');
    const spec = JSON.parse(fs.readFileSync(${JSON.stringify(spec)}, 'utf8'));
    const P = require(${JSON.stringify(SCHEMAS_FILE)});
    const out = { loadedBefore: Object.keys(require.cache).some((f) => f.endsWith('/_check.js')), rounds: [] };
    let reads = new Map(), compiles = new Map();
    const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    const { readSchema, validatorOf } = P;
    P.readSchema = function counted(value, ...rest) { bump(reads, String(value)); return readSchema.call(this, value, ...rest); };
    P.validatorOf = function counted(schema, ...rest) { bump(compiles, JSON.stringify(schema)); return validatorOf.call(this, schema, ...rest); };
    const CG = require(${JSON.stringify(path.join(ROOT, 'test/helpers/cypherGraphFake.js'))});
    const file = ${JSON.stringify(file)};
    const graph = require(${JSON.stringify(path.join(ROOT, 'src/operations/graph.js'))});
    const fake = CG.fakeGraph(file);
    graph.read = (cypher, params) => fake.read(cypher, params);
    const op = require(${JSON.stringify(DECL)});
    const store = require(${JSON.stringify(STORE)});
    const round = async () => {
      reads = new Map(); compiles = new Map();
      const entries = [];
      for (const nodes of spec.calls) entries.push(...(await op.run({ nodes, pov: 'everyone' })).entries);
      out.rounds.push({ entries, reads: [...reads], compiles: [...compiles] });
    };
    (async () => {
      await round();
      await round();
      const state = CG.readState(file);
      const tags = state.nodes.filter((n) => n.props.type === 'json' && n.props.value === spec.kindOne.was);
      out.changed = tags.length;
      for (const t of tags) t.props.value = spec.kindOne.now;
      CG.writeState(file, state);
      await store.put(...spec.referred);
      await store.put(...spec.word);
      await round();
      store.close();
    })().catch((e) => { out.error = String(e && e.stack || e); }).finally(() => fs.writeFileSync(${JSON.stringify(path.join(dir, 'out.json'))}, JSON.stringify(out)));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 100000 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(path.join(dir, 'out.json'), 'utf8')); } catch { /* reported below */ }
  assert(out && !out.error, `check-nodes runs in a child over the seed; ${out ? out.error : (child.stderr || '').slice(-600)}`);
  assert(out.loadedBefore === false && out.rounds.length === 3 && out.changed === 1, `guard: the counters stand before _check.js loads, three rounds ran, and one json tag was changed; got ${show([out.loadedBefore, out.rounds.length, out.changed])}`);
  // The json tags of the seed's keyed JSON Schema nodes, by text, told apart by hand: what reads as a schema by its text.
  const { state } = seed;
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const tags = new Map();
  for (const r of state.rels) {
    const n = byEid.get(r.from);
    const t = byEid.get(r.to);
    if (r.type === 'HAS_TAG' && n.labels.includes('JSONSchema') && t.props.type === 'json') tags.set(t.props.value, n.props.name);
  }
  ROUNDS = { ...out, seed, kinds, referred, targets, tags, calls: chunks(targets, EVERY).length };
  return ROUNDS;
}
/** The rounds' entries by key, each round's. */
const entriesOf = (round) => new Map(round.entries.map((e) => [e.node, e]));
/** A check with its problem, when it has one, as wordGraph.js's hand answers write it, and by its JSON Schema node and concept. */
const plainChecks = (checks) => checks.map((c) => ({ ...c, problem: typeof c.problem === 'string' && c.problem !== '' ? 'a string' : c.problem })).sort((x, y) => (canon([x.schema, x.concept]) < canon([y.schema, y.concept]) ? -1 : 1));
const plainEntry = (e) => ({ built: e.built, builtAt: e.builtAt, json: e.json, checks: plainChecks(e.checks) });
/** The hand answer for a kind's word against its one JSON Schema: passes, or fails for the field it lacks. */
function kindEntry(seed, id, end, lacks) {
  const section = id.replace('-', '');
  const ref = (x) => ({ tapestryKey: seed.keys[x], name: seed.names[x] });
  return {
    built: true, builtAt: BUILT_ISO, json: 'held',
    checks: [{
      schema: ref(`${id}-schema`), concept: { ...ref(id), key: section }, outcome: lacks ? 'fails' : 'passes', cause: null, problem: null, olderWordSchema: false,
      findings: lacks ? [{ keyword: 'required', path: section, schemaPath: `#/properties/${section}/required`, params: { missingProperty: lacks }, words: `\`${section}.${lacks}\` is required` }] : [],
    }],
  };
}
/** The hand answers of the seed, one for every word: story 5's and story 7's, mutt with its entry spoiled, plain, and each kind's two words. */
function handAnswers({ seed, kinds, referred }) {
  const want = new Map();
  for (const [id, e] of Object.entries({ ...seed.expected.checks, ...seed.expected.marks })) want.set(seed.keys[id], e);
  const mutt = seed.expected.checks.mutt;
  want.set(seed.keys.mutt, { ...mutt, json: 'unreadable', checks: mutt.checks.map((c) => ({ ...c, outcome: 'unchecked', cause: 'unreadable-json', findings: [] })) });
  // Story 5 gives plain no answer of check-node: an element of box, whose one JSON Schema node checks it, and of crate, which has none; no build date, no store entry.
  const ref = (id) => ({ tapestryKey: seed.keys[id], name: seed.names[id] });
  want.set(seed.keys.plain, { built: false, builtAt: null, json: 'missing', checks: [{ schema: ref('box-schema'), concept: { ...ref('box'), key: 'box' }, outcome: 'fails', cause: 'no-json', problem: null, olderWordSchema: false, findings: [] }] });
  for (const id of [...kinds, referred.id]) {
    want.set(seed.keys[`${id}-fits`], kindEntry(seed, id, 'fits', null));
    want.set(seed.keys[`${id}-lacks`], kindEntry(seed, id, 'lacks', 'title'));
  }
  return want;
}

test('CN12: each JSON Schema is worked out once: with more JSON Schemas in use than the owner\'s 67, every word checked 100 at a time reads and compiles each one once, however many words it checks; checking every word again reads and compiles none; and after one JSON Schema changes, only that one is read and compiled', () => {
  const r = rounds();
  const [first, second, third] = r.rounds;
  const usable = [...r.tags.keys()].filter((t) => !t.startsWith('lmdb:') && (() => { try { return !!JSON.parse(t); } catch { return false; } })());
  const name = (t) => r.tags.get(t) || t.slice(0, 60);
  const readIn = (round) => new Map(round.reads);
  const inUse = usable.filter((t) => readIn(first).has(t));
  assert(inUse.length > OWNERS_SCHEMAS && r.calls >= 2, `guard: the first round uses more JSON Schemas than the owner's ${OWNERS_SCHEMAS}, over two calls or more; got ${inUse.length} over ${r.calls}`);
  assert(first.entries.length === r.targets.length && first.entries.reduce((n, e) => n + e.checks.length, 0) > inUse.length * 1.5, `guard: the round checks every word, more checks than JSON Schemas; got ${first.entries.length} entries`);
  const over = (pairs, most) => pairs.filter(([, n]) => n > most).sort((a, b) => b[1] - a[1]);
  const told = (pairs) => `${pairs.length} (${pairs.slice(0, 3).map(([t, n]) => `${name(t)}: ${n}`).join('; ')})`;
  const problems = [];
  const readTwice = over(inUse.map((t) => [t, readIn(first).get(t)]), 1);
  if (readTwice.length) problems.push(`round 1 reads each JSON Schema's text once; read more than once: ${told(readTwice)}`);
  const compiledTwice = over(first.compiles, 1);
  if (compiledTwice.length) problems.push(`round 1 compiles each JSON Schema once; compiled more than once: ${told(compiledTwice)}`);
  const readAgain = over(inUse.map((t) => [t, readIn(second).get(t) || 0]), 0);
  if (readAgain.length) problems.push(`round 2 reads no JSON Schema's text again; read: ${told(readAgain)}`);
  if (second.compiles.length) problems.push(`round 2 compiles none; compiled: ${told(second.compiles)}`);
  const now = JSON.stringify(SEEDS.kindSchema('kind1', 'note'));
  const readChanged = third.reads.filter(([t, n]) => (t === now ? n !== 1 : inUse.includes(t)));
  if (readChanged.length || !readIn(third).has(now)) problems.push(`round 3 reads the one changed json tag, once; got ${told(readChanged)}${readIn(third).has(now) ? '' : ', the changed one unread'}`);
  const changed = [SEEDS.kindSchema('kind1', 'note'), SEEDS.kindSchema('referred', 'note')].map((x) => JSON.stringify(x.jsonSchema)).sort();
  if (!same(third.compiles.map(([t]) => t).sort(), changed) || over(third.compiles, 1).length) problems.push(`round 3 compiles the two changed JSON Schemas (kind 1's json tag, the referred kind's store entry), each once; got ${told(third.compiles)}`);
  assert(problems.length === 0, `each JSON Schema is read once and compiled once (${A3} Decision 9): ${problems.join('. ')}`);
});

test('CN13: the marks do not change: every word of the seed has its hand answer in the first round and again in the second, one that passes, one that fails, one with no Tapestry JSON, one whose Tapestry JSON can\'t be read and one whose JSON Schema can\'t be used among them; and the second round\'s entries are the first\'s, field for field', () => {
  const r = rounds();
  const want = handAnswers(r);
  const idOf = new Map(Object.entries(r.seed.keys).map(([id, key]) => [key, id]));
  const judged = new Set();
  for (const [i, round] of r.rounds.slice(0, 2).entries()) {
    const wrong = [];
    const words = round.entries.filter((e) => e.word === true).map((e) => e.node);
    const unanswered = words.filter((key) => !want.has(key)).map((key) => idOf.get(key));
    assert(words.length >= 2 * KINDS_ADDED + 20 && unanswered.length === 0, `guard: every word of the seed has a hand answer; ${words.length} words, without one: ${show(unanswered)}`);
    for (const [key, e] of entriesOf(round)) {
      if (!want.has(key)) continue;
      const got = plainEntry(e);
      const hand = plainEntry(want.get(key));
      for (const c of got.checks) judged.add(c.cause || c.outcome);
      if (e.word !== true || !same(got, hand)) wrong.push([idOf.get(key), got, hand]);
    }
    assert(wrong.length === 0, `round ${i + 1}: every word's answer is its hand answer (criterion 2; ${A3} Decision 9: "its answer … stay as they are"); wrong: ${wrong.length}, first ${show(wrong[0]).slice(0, 900)}`);
  }
  assert(['passes', 'fails', 'no-json', 'unreadable-json', 'schema'].every((x) => judged.has(x)), `guard: the answers judged hold each of the five kinds of check; got ${show([...judged])}`);
  const differs = r.rounds[0].entries.filter((e, i) => !same(e, r.rounds[1].entries[i])).map((e) => idOf.get(e.node));
  assert(r.rounds[0].entries.length === r.rounds[1].entries.length && differs.length === 0, `the second round's entries are the first's, field for field and in the same order: a remembered JSON Schema gives the same check, and no check changes it; differing: ${show(differs)}`);
});

test('CN14: a change counts at once: after kind 1\'s json tag, the store entry the referred kind\'s json tag names, and one word\'s Tapestry JSON change, the next round\'s marks follow each of them, and every other entry is as it was', () => {
  const r = rounds();
  const { seed } = r;
  const got = entriesOf(r.rounds[2]);
  const before = entriesOf(r.rounds[1]);
  const changed = new Map([
    ['kind-1-fits', ['kind-1', 'note', 'its JSON Schema asks for a note now: it fails']],
    ['kind-1-lacks', ['kind-1', null, 'its JSON Schema asks for a note now: it passes']],
    ['referred-fits', ['referred', 'note', 'the store entry its json tag names asks for a note now, the tag the same: it fails']],
    ['referred-lacks', ['referred', null, 'the store entry its json tag names asks for a note now, the tag the same: it passes']],
    ['kind-2-fits', ['kind-2', 'title', 'its Tapestry JSON lost its title: it fails (no word and no mark is kept, D57)']],
  ]);
  const problems = [];
  for (const [id, [kind, lacks, why]] of changed) {
    const was = before.get(seed.keys[id]);
    const e = got.get(seed.keys[id]);
    const want = kindEntry(seed, kind, id, lacks);
    if (same(plainEntry(was), want)) problems.push(`guard: ${id} read this way before the change too`);
    if (!e || !same(plainEntry(e), want)) problems.push(`${id}: ${why}; got ${show(e && e.checks).slice(0, 400)}`);
  }
  const keys = new Set([...changed.keys()].map((id) => seed.keys[id]));
  const others = [...before].filter(([key, e]) => !keys.has(key) && !same(e, got.get(key))).map(([key]) => key);
  if (others.length) problems.push(`every other entry is as it was; differing: ${show(others)}`);
  assert(problems.length === 0, `a changed JSON Schema is read and compiled again by the next check (criterion 3; ${A3} Decision 9: "A changed JSON Schema is a new text", "An LMDB reference is never remembered by its text", "Nothing about a word is kept"): ${problems.join('. ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
