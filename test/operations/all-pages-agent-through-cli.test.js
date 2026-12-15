'use strict';
/**
 * An admin agent reads every page of graph list-misfits over the whole graph in one external CLI call, with
 * --all-pages — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/129-cli-follows-cursor.md (AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0129-the-cli-follows-cursor-and-returns-the-pages.md
 *          (Decisions 3 and 4: the loop, and the pages as one document)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/129-cli-follows-cursor.test-plan.md
 *   Model: test/operations/graph/list-misfits-agent-through-cli.test.js
 *
 * Stack-free. test/helpers/externalCliServer.js serves the REAL catalog, with the real sign-in, over the graph
 * test/helpers/misfitsGraph.js seeds for test/helpers/graphFake.js. With no concept and `limit` 1, whole-graph
 * graph list-misfits takes several pages, and its counts run on from page to page to the totals on the last. The agent
 * is clients/cli/bin/tapestry.js, holding an admin's own key.
 *
 *   XA1 one --all-pages call returns every page, one request a page; each page equals the page a hand-made loop of
 *       single calls reads, and the last holds the same totals
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const MG = require('../helpers/misfitsGraph');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: an admin agent reads every page through the external CLI');

const BIN = path.join(ROOT, 'clients/cli/bin/tapestry.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const ROUTE = '/api/tapestry/graph/list-misfits';
const READY = 'externalCliServer-ready ';
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

function makeKey() {
  const sk = NT.generateSecretKey();
  return { nsec: NT.nip19.nsecEncode(sk), pubkey: NT.getPublicKey(sk) };
}

const children = [];
function startInstance(owner, admin, stateFile) {
  const dir = tmp('all-pages-agent-');
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: path.join(ROOT, 'src/operations/catalog'), recordFile, graphFakeState: stateFile }));
  const env = S.childEnv(dir);
  // The owner and the admin are this suite's own keys, so the CLI's sign-in admits the admin.
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [`export BRAINSTORM_OWNER_PUBKEY="${owner.pubkey}"`, 'export NEO4J_URI="bolt://127.0.0.1:9"', 'export REDIS_HOST="127.0.0.1"', 'export REDIS_PORT="9"'].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [admin.pubkey] }));
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '', err = '', ready = false;
    const timer = setTimeout(() => reject(new Error(`the test instance didn't start within 30 s: ${err.slice(-400)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      const requests = () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l));
      resolve({ url: `http://127.0.0.1:${ports.port}`, requests });
    });
    proc.stderr.on('data', (d) => { err += d; });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`the test instance exited ${code} before it was ready: ${err.slice(-600)}`)); } });
  });
}

function cli(args, env, home) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, ...args], { cwd: home, env: { PATH: process.env.PATH, HOME: home, TAPESTRY_HOME: path.join(home, 'tapestry-home'), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill('SIGKILL'), 60000);
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}
const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
const said = (r) => `exit ${r.code}; stdout ${show(String(r.stdout).slice(-300))}; stderr ${show(String(r.stderr).slice(-300))}`;
/** The counts a page of whole-graph list-misfits gives, which run on to the totals on the last page. */
const countsOf = (d) => ({ kept: d.kept, leftOut: d.leftOut, judged: d.judged, misfits: d.misfits, notJudged: d.notJudged, firmware: { ...d.firmware, elements: undefined }, concepts: d.concepts });

test('XA1 [AC8]: one --all-pages call returns every page of whole-graph graph list-misfits at limit 1, one request a page, each page equal to a hand-made loop\'s, the last with its totals', async () => {
  const owner = makeKey();
  const admin = makeKey();
  const seed = await MG.seedMisfits();
  const file = seed.file(tmp('all-pages-agent-graph-'));
  const inst = await startInstance(owner, admin, file);
  const keyFile = path.join(tmp('all-pages-agent-key-'), 'agent.key');
  fs.writeFileSync(keyFile, `${admin.nsec}${NL}`);
  fs.chmodSync(keyFile, 0o600);
  const env = { TAPESTRY_INSTANCE: inst.url, TAPESTRY_KEY_FILE: keyFile };
  const home = tmp('all-pages-agent-home-');

  // The loop an agent writes today: one call, then --cursor with each answer's cursor, until it is null.
  const loop = [];
  let cursor = null;
  do {
    const r = await cli(['graph', 'list-misfits', '--limit', '1', ...(cursor ? ['--cursor', cursor] : [])], env, home);
    assert(r.code === 0, `page ${loop.length + 1} of the hand-made loop must succeed; ${said(r)}`);
    const page = json(r.stdout);
    assert(page && page.success === true && page.data.concept === null, `a whole-graph page; got ${show(page).slice(0, 400)}`);
    loop.push(page.data);
    cursor = page.data.cursor;
    assert(loop.length <= 50, 'the hand-made loop must end');
  } while (typeof cursor === 'string' && cursor !== '');
  assert(loop.length >= 3, `the fixture must take several pages at limit 1; it took ${loop.length}`);

  const before = inst.requests().filter((x) => x.path === ROUTE).length;
  const all = await cli(['--all-pages', 'graph', 'list-misfits', '--limit', '1'], env, home);
  assert(all.code === 0, `the --all-pages call must succeed; ${said(all)}`);
  const doc = json(all.stdout);
  assert(doc && doc.success === true && doc.pages === loop.length && Array.isArray(doc.data) && doc.data.length === loop.length,
    `one document with every page: ${loop.length} pages; got ${show(doc && { success: doc.success, pages: doc.pages, length: doc.data && doc.data.length })}`);
  const sent = inst.requests().filter((x) => x.path === ROUTE).slice(before);
  assert(sent.length === loop.length && sent.every((x) => x.method === 'GET'), `one GET a page; got ${sent.length} requests for ${loop.length} pages`);
  doc.data.forEach((d, i) => assert(show(d) === show(loop[i]), `page ${i + 1} equals the hand-made loop's; got ${show(d).slice(0, 400)}, loop ${show(loop[i]).slice(0, 400)}`));
  const last = doc.data[doc.data.length - 1];
  assert(last.cursor === null && last.stopped === null, `the last element is the last page; got cursor ${show(last.cursor)}, stopped ${show(last.stopped)}`);
  assert(show(countsOf(last)) === show(countsOf(loop[loop.length - 1])) && last.misfits > 0, `the last element's totals are the loop's: ${show(countsOf(loop[loop.length - 1]))}; got ${show(countsOf(last))}`);
});

async function runAll() {
  try { return await run(); } finally { for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } } }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run: runAll };
