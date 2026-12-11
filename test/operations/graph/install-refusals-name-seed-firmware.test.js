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
 *   IR2  the class-thread pull, with its community Superset missing and no relay it names readable, answers 409
 *        anchor-unread with its own sentence, which names none of the route, TAPESTRY_LOCAL_TRUST or seed-firmware
 *
 * Story graph-operations-first-slice #98 (ADR graph-operations-first-slice/0098 Decision 6) rewrote IR2: the pull now
 * makes its own anchor, so story 94's AC4 sentence is never answered. Its child and stand-ins are as they were, with a
 * fetch that rejects; story 98's own cases are in class-thread-pull-anchor.test.js.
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

test('IR2: the class-thread pull, its community Superset missing and no relay readable, answers anchor-unread (story 98)', () => {
  const dir = tmp('install-refusals-class-thread-');
  const curator = 'c'.repeat(64);
  const superset = `39999:${curator}:moth-superset`;
  const hint = 'wss://relay.invalid';
  const code = [
    "const path = require('path');",
    "const Module = require('module');",
    `const ROOT = ${JSON.stringify(ROOT)};`,
    'const stub = (rel, exports) => {',
    '  const file = require.resolve(path.join(ROOT, rel));',
    '  const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exports; require.cache[file] = m;',
    '};',
    'const reads = [];',
    'const requests = [];',
    "const refuse = () => { throw new Error('nothing writes or imports before the anchor is found'); };",
    "stub('src/lib/neo4j-driver.js', { runCypher: async (cypher, params) => { reads.push({ cypher, params }); return []; }, writeCypher: refuse });",
    "stub('src/api/neo4j/eventSync.js', { buildImportCypher: refuse, buildPruneCypher: refuse, executeCypher: refuse });",
    `stub('src/api/normalize/firmware.js', { getManifest: () => ({ concepts: [{ slug: 'moth', communityReference: { headerATag: '39998:${curator}:moth', relayHints: ['${hint}'] } }] }) });`,
    "globalThis.fetch = async (url) => { requests.push(String(url)); throw new Error('connect ECONNREFUSED'); };",
    "for (const k of ['log', 'info', 'warn', 'debug', 'error']) console[k] = () => {};",
    "const { handlePullCommunityClassThread } = require(path.join(ROOT, 'src/api/concept/pullClassThread.js'));",
    'const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };',
    "handlePullCommunityClassThread({ params: { handle: 'moth' }, body: {}, query: {} }, res).then(() => {",
    "  process.stdout.write('@@RESULT@@' + JSON.stringify({ status: res.code, body: res.body, reads, requests }) + '\\n');",
    '});',
  ].join('\n');
  const r = spawnSync(process.execPath, ['-e', code], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  const at = (r.stdout || '').lastIndexOf('@@RESULT@@');
  assert(at >= 0, `the child answered (exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-600)}`);
  const { status, body, reads, requests } = JSON.parse(r.stdout.slice(at + 10).split('\n')[0]);
  assert(reads.length === 1 && reads[0].params && reads[0].params.u === superset, `it looked for the community Superset, ${superset}, and nothing else; got ${show(reads)}`);
  assert(requests.length === 1 && requests[0].includes('/api/relay/external'), `it asked the relay route once, for the anchor; got ${show(requests)}`);
  assert(status === 409 && body && body.success === false && body.code === 'anchor-unread', `409 { success: false, code: anchor-unread }; got ${status} ${show(body)}`);
  const error = body.error;
  const sentence = `The community Superset ${superset} isn't in this instance's graph, and none of the relays its community reference names could be read (${hint}). Nothing changed. Pull again when one answers, or record the letter with import nostr from a relay that holds it (addresses: ${superset}) and pull again.`;
  assert(error === sentence, `the sentence is its own text, character for character (story 98 AC6); got ${show(error)}`);
  for (const w of [ROUTE, 'TAPESTRY_LOCAL_TRUST', 'seed-firmware']) assert(!error.includes(w), `it names no ${w} (story 98 AC6); got ${show(error)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
