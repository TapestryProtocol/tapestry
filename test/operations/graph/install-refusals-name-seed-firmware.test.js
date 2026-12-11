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
 *   IR2  the class-thread pull, with its community Superset missing and the community relay unreadable, answers 409
 *        anchor-unread with its own sentence, which names none of the route, TAPESTRY_LOCAL_TRUST or seed-firmware
 *
 * Story graph-operations-first-slice #98 (ADR graph-operations-first-slice/0098 Decision 6) rewrote IR2: the pull now
 * makes its own anchor, so story 94's AC4 sentence is never answered. It runs story 112's routes child over the graph
 * a seed-firmware install leaves, with a relay route that answers no relay read; story 98's own cases are in
 * class-thread-pull-anchor.test.js.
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

test('IR2: the class-thread pull, its community Superset missing and the community relay unreadable, answers anchor-unread (story 98)', () => {
  // The pull reads the concept and its community reference from the graph (story graph-operations-first-slice #112,
  // ADR graph-operations-first-slice/0112 Decision 9): an installed list naming moth, moth's header pointing at the
  // curator's moth, and no community Superset. The routes child runs the real route over that state, and the relay
  // route answers that no relay could be read, so the anchor step (story 98, ADR 0098) refuses anchor-unread.
  const dir = tmp('install-refusals-class-thread-');
  const curator = 'c'.repeat(64);
  const superset = `39999:${curator}:moth-superset`;
  const relay = 'wss://dcosl.brainstorm.world';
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
  const fetch = [{ match: '/api/relay/external', json: { success: false, error: 'no relay answered', unreachable: [relay] } }];
  fs.writeFileSync(specFile, JSON.stringify({ stateFile, steps, fetch }));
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
  assert(fetched.length === 1 && fetched[0].includes('/api/relay/external'), `it asked the relay route once, for the anchor; got ${show(fetched)}`);
  assert(writes.length === 0 && published.length === 0, `nothing writes or imports; got ${show({ writes, published })}`);
  assert(status === 409 && body && body.success === false && body.code === 'anchor-unread', `409 { success: false, code: anchor-unread }; got ${status} ${show(body)}`);
  const error = body.error;
  const sentence = `The community Superset ${superset} isn't in this instance's graph, and the community relay could not be read (${relay}). Nothing changed. Pull again when it answers, or record the letter with import nostr from a relay that holds it (addresses: ${superset}) and pull again.`;
  assert(error === sentence, `the sentence is its own text, character for character (story 98 AC6); got ${show(error)}`);
  for (const w of [ROUTE, 'TAPESTRY_LOCAL_TRUST', 'seed-firmware']) assert(!error.includes(w), `it names no ${w} (story 98 AC6); got ${show(error)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
