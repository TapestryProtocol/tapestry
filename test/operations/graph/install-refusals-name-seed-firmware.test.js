'use strict';
/**
 * The install refusals name lifecycle seed-firmware: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md (AC3, AC4)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.test-plan.md
 *
 * Stack-free. Each graph operation's sentence (S1 to S14) is held in its operation's suite, by running it; this suite
 * holds the sweep, and the class-thread refusal, run in a child process with its Neo4j reader, its importer and the
 * firmware manifest stood in for in require.cache.
 *
 *   IR1  no .js file under src/operations/catalog/graph/ names /api/firmware/install; a failure names each file and
 *        line. It read files, and the folder holds the nine files of the story's table
 *   IR2  the class-thread pull, with its community Superset missing, answers 400 { success: false, error } and no other
 *        key, with its own sentence: the route, the local trust it needs, and that lifecycle seed-firmware doesn't fetch
 *        the community Superset
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph, the install refusals name lifecycle seed-firmware');

const GRAPH = path.join(ROOT, 'src/operations/catalog/graph');
const ROUTE = '/api/firmware/install';
const TABLE = ['_properties.js', '_elements.js', '_concepts.js', '_memberships.js', '_removal.js', '_fields.js', 'create-set.js', 'update-node.js', 'delete-node.js'];

/** Every .js file under dir, at any depth, as absolute paths, sorted. */
function jsFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsFiles(p));
    else if (e.isFile() && e.name.endsWith('.js')) out.push(p);
  }
  return out.sort();
}

test('IR1: no graph operation sends a caller to POST /api/firmware/install', () => {
  for (const f of TABLE) assert(fs.existsSync(path.join(GRAPH, f)), `src/operations/catalog/graph/${f}, one of the story's table, is there`);
  const files = jsFiles(GRAPH);
  assert(files.length >= TABLE.length, `the sweep read the graph operations' files; it found ${files.length}`);
  const hits = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (line.includes(ROUTE)) hits.push(`${path.relative(ROOT, f)}:${i + 1}`);
    });
  }
  assert(hits.length === 0, `no file under src/operations/catalog/graph/ names ${ROUTE} (story 94 AC3); found it at ${hits.join(', ')}`);
});

test('IR2: the class-thread refusal names the route, the local trust it needs, and why not lifecycle seed-firmware', () => {
  const dir = tmp('install-refusals-class-thread-');
  const curator = 'c'.repeat(64);
  const superset = `39999:${curator}:moth-superset`;
  const code = [
    "const path = require('path');",
    "const Module = require('module');",
    `const ROOT = ${JSON.stringify(ROOT)};`,
    'const stub = (rel, exports) => {',
    '  const file = require.resolve(path.join(ROOT, rel));',
    '  const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exports; require.cache[file] = m;',
    '};',
    'const reads = [];',
    "const refuse = () => { throw new Error('nothing writes or imports before the anchor is found'); };",
    "stub('src/lib/neo4j-driver.js', { runCypher: async (cypher, params) => { reads.push({ cypher, params }); return []; }, writeCypher: refuse });",
    "stub('src/api/neo4j/eventSync.js', { buildImportCypher: refuse, executeCypher: refuse });",
    `stub('src/api/normalize/firmware.js', { getManifest: () => ({ concepts: [{ slug: 'moth', communityReference: { headerATag: '39998:${curator}:moth', relayHints: ['wss://relay.invalid'] } }] }) });`,
    "for (const k of ['log', 'info', 'warn', 'debug']) console[k] = () => {};",
    "const { handlePullCommunityClassThread } = require(path.join(ROOT, 'src/api/concept/pullClassThread.js'));",
    'const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };',
    "handlePullCommunityClassThread({ params: { handle: 'moth' }, body: {}, query: {} }, res).then(() => {",
    "  process.stdout.write('@@RESULT@@' + JSON.stringify({ status: res.code, body: res.body, reads }) + '\\n');",
    '});',
  ].join('\n');
  const r = spawnSync(process.execPath, ['-e', code], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const at = (r.stdout || '').lastIndexOf('@@RESULT@@');
  assert(at >= 0, `the child answered (exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-600)}`);
  const { status, body, reads } = JSON.parse(r.stdout.slice(at + 10).split('\n')[0]);
  assert(reads.length === 1 && reads[0].params && reads[0].params.u === superset, `it looked for the community Superset, ${superset}, and nothing else; got ${show(reads)}`);
  assert(status === 400 && body && body.success === false && typeof body.error === 'string', `400 { success: false, error }; got ${status} ${show(body)}`);
  assert(show(Object.keys(body).sort()) === show(['error', 'success']), `the body's keys are success and error, and no other (story 94 AC4); got ${show(Object.keys(body))}`);
  const error = body.error;
  assert(error.includes(superset), `it names the missing community Superset; got ${show(error)}`);
  assert(error.includes(`Run firmware install first (POST ${ROUTE})`), `it still names the route, the one install that makes the community Superset (story 94 AC4); got ${show(error)}`);
  assert(error.includes('which needs TAPESTRY_LOCAL_TRUST on'), `it says the route needs local trust on (story 94 AC4); got ${show(error)}`);
  assert(error.includes("lifecycle seed-firmware doesn't fetch the community Superset"), `it says why not lifecycle seed-firmware (story 94 AC4); got ${show(error)}`);
  const sentence = `#11 anchor missing — community Superset ${superset} not present in local Neo4j. Run firmware install first (POST ${ROUTE}), which needs TAPESTRY_LOCAL_TRUST on, to wire the #11 anchor before invoking Phase B; lifecycle seed-firmware doesn't fetch the community Superset.`;
  assert(error === sentence, `the sentence is its own text, character for character; got ${show(error)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
