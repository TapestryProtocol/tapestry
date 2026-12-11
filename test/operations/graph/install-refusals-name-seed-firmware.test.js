'use strict';
/**
 * The install refusals name lifecycle seed-firmware: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.md (AC3, AC4)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/94-install-refusals-name-seed-firmware.test-plan.md
 *
 * Stack-free. Each graph operation's sentence (S1 to S14) is held in its operation's suite, by running it; this suite
 * holds the sweep, and the class-thread refusal, run by the routes child (test/helpers/olderRoutesChild.js) over a graph
 * state whose installed firmware names the concept and its community reference (story graph-operations-first-slice
 * #112: the pull reads them from the graph, no longer from the firmware manifest).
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
const nt = require('nostr-tools');
const S = require('../../helpers/graphOpsSuite');
const H = require('../../helpers/installedFirmwareGraph');
const CG = require('../../helpers/cypherGraphFake');
const { emptyState } = require('../../helpers/graphFake');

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
  // The pull reads the concept and its community reference from the graph (story graph-operations-first-slice #112,
  // ADR graph-operations-first-slice/0112 Decision 9): an installed list naming moth, moth's header pointing at the
  // curator's moth, and no community Superset. The routes child runs the real route over that state.
  const dir = tmp('install-refusals-class-thread-');
  const curator = 'c'.repeat(64);
  const superset = `39999:${curator}:moth-superset`;
  const ta = nt.getPublicKey(Uint8Array.from(Buffer.from('11'.repeat(32), 'hex'))); // the routes child's assistant
  const moth = `39998:${ta}:moth`;
  const state = emptyState();
  H.seedFirmware(state, { ta, list: { version: '1.0.0', at: '2026-12-01T00:00:00Z', nodes: [moth] } });
  const h = { eid: state.nextEid++, labels: ['ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid: moth, pubkey: ta } };
  const b = { eid: state.nextEid++, labels: ['NostrEventTag'], props: { type: 'b', value: `39998:${curator}:moth`, value1: 'pointer' } };
  state.nodes.push(h, b);
  state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: h.eid, to: b.eid, props: {} });
  const stateFile = path.join(dir, 'graph.json');
  CG.writeState(stateFile, { ...state, failures: {}, log: [] });
  const specFile = path.join(dir, 'spec.json');
  const steps = [{ call: 'POST /api/concept/:handle/pull-community-class-thread', params: { handle: 'moth' } }];
  fs.writeFileSync(specFile, JSON.stringify({ stateFile, steps }));
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  const r = spawnSync(process.execPath, [path.join(ROOT, 'test/helpers/olderRoutesChild.js'), specFile], { cwd: ROOT, encoding: 'utf8', env, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the child answered (exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-600)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error && out.loadErrors.length === 0, `the routes registered; got ${show(out.error || out.loadErrors).slice(0, 600)}`);
  const { status, body, reads, writes, fetched, published } = out.results[0];
  // The route's own reads, the installed firmware's two loads aside: moth's references, then the anchor.
  const anchorReads = reads.filter((q) => q.params && q.params.u === superset);
  assert(anchorReads.length === 1 && reads.length === 2 && reads[0].params.addresses, `it read moth's references, then looked for the community Superset, ${superset}, and nothing else; got ${show(reads)}`);
  assert(writes.length === 0 && fetched.length === 0 && published.length === 0, `nothing writes, fetches or imports before the anchor is found; got ${show({ writes, fetched, published })}`);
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
