'use strict';
/**
 * export file — its declaration, who may call it, the command, what it refuses, and where it is documented. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md (AC1, AC4's stop, AC6)
 *   ADR:   engineering-team/decisions/firmware-from-file/0001-export-a-tapestry-to-a-file.md (Decisions 1, 7, 8, 9)
 *   Plan:  engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.test-plan.md
 *
 * Stack-free: the real catalog over the Cypher engine's graph, with export nostr's world and the dummy tapestry of
 * test/helpers/fileExportFixtures.js (generic made-up data, never the real firmware), the fake relays and strfry import,
 * and the spy. R holds only refusals; C the callers and the command; B runs with MAX_NODES shrunk; K with no assistant key.
 *
 *   EF1  the declaration: export file, a read for the owner and admins with run, a file result of application/json, one
 *        required input graph, its seven refusals at their statuses, and MAX_NODES; listed for agents as GET
 *        /api/tapestry/export/file; its /docs entry is a GET
 *   EF2  a visitor 401, a stranger 403, and no file for either; the owner, an admin and a direct-local caller each get the
 *        file, as an attachment
 *   EF3  `tapestry export file --graph <ref>` writes the route's document to stdout, its stdout otherwise clean; with no
 *        graph it is refused, with nothing on stdout
 *   EF4  bad-ref (400): a ref empty once trimmed; one with a control character
 *   EF5  unknown-ref (404): a tapestryKey no node has; a name nothing has
 *   EF6  ambiguous-ref (409): a name two nodes share (pet's Rex and dog's), with the candidates
 *   EF7  not-a-tapestry (400): a graph that isn't a tapestry (pet picks); an element (Sprocket)
 *   EF8  offloaded-value (409): the pets-and-dogs tapestry, whose dog concept holds a node (big) whose json is an lmdb:
 *        pointer, names that node (story AC4: the export stops, names the node, produces no file)
 *   EF9  too-big (413): the dummy tapestry with MAX_NODES shrunk to 5
 *   EF10 no-assistant-key (409): no assistant key to replace
 *   EF11 every refusal is JSON in words, with no attachment, and wrote nothing, sent nothing and signed nothing; the run
 *        that answered also produced files, so the refusals aren't vacuous
 *   EF12 the format's description, docs/TAPESTRY_GRAPH_FILE.md, names the format, its version, both placeholders and the
 *        order a reader substitutes them; BIBLE §11 lists the route (Decision 9)
 *   EF13 the Tapestries page asks for the file: a file under ui/src/pages/tapestries/ calls /api/tapestry/export/file, and
 *        TapestryDetail.jsx offers "Export to file" (Decision 8; the browser behavior is
 *        tests/brainstorm/tapestry-export-file.spec.js)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');

const { ROOT, ADMIN, assert, tmp } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: export file — its declaration, its callers, its refusals');
const { get } = D;

const CODES = Object.freeze({
  'bad-ref': 400, 'unknown-ref': 404, 'ambiguous-ref': 409, 'not-a-tapestry': 400,
  'offloaded-value': 409, 'too-big': 413, 'no-assistant-key': 409,
});
const err = (body) => String(body && body.error);
const names = (body, word) => body.input === word || new RegExp(`\\b${word}\\b`).test(err(body));
const disposition = (x) => String((x.headers || {})['content-disposition'] || '');

/** A refusal: its status and code, JSON, with no attachment. */
function refused(r, id, status, code) {
  const x = r.req(id);
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code, `${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  assert(!/attachment/i.test(disposition(x)), `${id}: a refusal produces no file (no attachment); got Content-Disposition ${show(disposition(x))}`);
  return x.body;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    D.needDecl();
    const d = await D.dummy();
    const k = d.keys, wk = d.w.keys;
    const before = X.copy(d.state);
    const refusals = [
      get('r-blank', 'owner', '   '),
      get('r-control', 'owner', `wid${String.fromCharCode(7)}gets`),
      get('r-unknown-key', 'owner', crypto.randomUUID()),
      get('r-unknown-name', 'owner', 'no tapestry anywhere is called this'),
      get('r-ambiguous', 'owner', 'Rex'),
      get('r-graph', 'owner', wk.picks),
      get('r-element', 'owner', k.sprocket),
      get('r-offloaded', 'owner', wk.tapestry),
      get('r-offloaded-admin', 'admin', wk.tapestry),
    ];
    const common = { state: before, ownEvents: d.ownEvents, lmdb: d.lmdb };
    const r = D.runFile({ ...common, requests: [...refusals, get('r-works', 'owner', k.tapestry)], label: 'export-file-r' });
    const c = D.runFile({
      ...common, label: 'export-file-c',
      requests: [
        get('c-visitor', 'visitor', k.tapestry),
        get('c-stranger', 'stranger', k.tapestry),
        get('c-owner', 'owner', k.tapestry),
        get('c-admin', 'admin', k.tapestry),
        get('c-local', 'local', k.tapestry),
        get('c-by-address', 'owner', d.addr.tapestry),
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
      ],
      cli: [
        { id: 'cli-file', argv: ['export', 'file', '--graph', k.tapestry] },
        { id: 'cli-refused', argv: ['export', 'file'] },
      ],
    });
    const big = D.runFile({ ...common, maxNodes: 5, label: 'export-file-b', requests: [get('b-too-big', 'owner', k.tapestry)] });
    // No assistant pubkey at all: none in the environment (TA_PUBKEY empty), the conf or the key store, and no key.
    const nokey = D.runFile({ ...common, assistantKeys: null, env: { TA_PUBKEY: '' }, label: 'export-file-k', requests: [get('k-no-key', 'owner', k.tapestry)] });
    return { d, k, wk, before, refusals, r, afterR: r.state(), rLog: r.log(), c, big, nokey };
  })();
  return MAIN;
}

test('EF1 [AC1, Decision 1]: the declaration, a read for the owner and admins with a JSON file result and one required input; listed as GET /api/tapestry/export/file, and so in /docs', async () => {
  D.needDecl();
  const decl = require(D.DECL);
  assert(decl.group === 'export' && decl.name === 'file' && decl.kind === 'read' && decl.access === 'owner-and-admins',
    `export file, a read for the owner and admins; got ${show({ group: decl.group, name: decl.name, kind: decl.kind, access: decl.access })}`);
  assert(typeof decl.run === 'function', 'it runs with run');
  assert(decl.result && decl.result.file && decl.result.file.contentType === 'application/json', `its result is a file of application/json; got ${show(decl.result)}`);
  const ins = decl.inputs || {};
  assert(show(Object.keys(ins)) === show(['graph']) && ins.graph.required === true, `one input, graph, required; got ${show(ins)}`);
  assert(typeof ins.graph.description === 'string' && ins.graph.description.trim().length > 0, 'graph has a description');
  const own = Object.fromEntries((decl.refusals || []).map((x) => [x.code, x.status]));
  for (const [code, status] of Object.entries(CODES)) assert(own[code] === status, `it declares ${code} at ${status}; got ${show(decl.refusals)}`);
  assert(decl.MAX_NODES === 5000, `the declaration carries MAX_NODES, 5000, read at each call, so a suite can shrink it; got ${show(decl.MAX_NODES)}`);

  const { c } = await main();
  const e = ((c.req('list').body.data || {}).operations || []).find((o) => o.group === 'export' && o.name === 'file');
  assert(e, `export file is listed for agents; problems: ${show((c.req('list').body.data || {}).problems)}`);
  assert(e.route === D.ROUTE && e.method === 'GET' && e.kind === 'read' && e.access === 'owner-and-admins', `its route, method, kind and access; got ${show({ route: e.route, method: e.method, kind: e.kind, access: e.access })}`);
  const codes = (e.refusals || []).map((x) => x.code);
  for (const code of Object.keys(CODES)) assert(codes.includes(code), `its listed refusals include ${code}; got ${show(codes)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(D.ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('export-file-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['get']), `/docs has GET ${D.ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

test('EF2 [AC1]: a visitor 401 and a stranger 403, with no file; the owner, an admin and a direct-local caller each download it as an attachment', async () => {
  const { c } = await main();
  for (const [id, status] of [['c-visitor', 401], ['c-stranger', 403]]) {
    const x = c.req(id);
    assert(x.status === status && !/attachment/i.test(disposition(x)) && !(x.body && x.body.format), `${id}: ${status}, and no file; got ${x.status} ${disposition(x)} ${show(x.body).slice(0, 200)}`);
  }
  for (const id of ['c-owner', 'c-admin', 'c-local', 'c-by-address']) {
    const f = D.fileOf(c, id);
    assert(/^application\/json\b/.test(String(f.headers['content-type'])), `${id}: Content-Type application/json; got ${show(f.headers['content-type'])}`);
    assert(/^attachment;\s*filename="tapestry-[^"]+\.json"$/.test(disposition(c.req(id))), `${id}: Content-Disposition: attachment; filename="tapestry-….json"; got ${show(disposition(c.req(id)))}`);
    assert(f.doc.format === 'tapestry-graph-file' && f.doc.formatVersion === 1, `${id}: the file states its format and version; got ${show({ format: f.doc.format, formatVersion: f.doc.formatVersion })}`);
  }
  assert(D.withoutTime(D.fileOf(c, 'c-by-address').text) === D.withoutTime(D.fileOf(c, 'c-owner').text), 'the tapestry named by its address gives the file it gives named by its key');
});

test('EF3 [AC1, Decision 1]: `tapestry export file --graph <ref>` writes the route\'s document to stdout; with no graph it is refused and writes nothing there', async () => {
  const { c } = await main();
  const cmd = c.cmd('cli-file');
  const text = Buffer.from(cmd.stdoutBase64 || '', 'base64').toString('utf8');
  assert(/"format"\s*:\s*"tapestry-graph-file"/.test(text), `its stdout is a tapestry graph file; got ${text.slice(0, 300)}`);
  assert(cmd.code === 0, `the command exits 0; got ${show(cmd.code)} ${String(cmd.stderr).slice(-300)}`);
  assert(D.withoutTime(text) === D.withoutTime(D.fileOf(c, 'c-owner').text), `its stdout is the route's file, apart from the export time; got ${text.slice(0, 300)}`);
  assert(cmd.leaked === '', `the command kept the process's stdout clean; leaked ${show(cmd.leaked)}`);
  const no = c.cmd('cli-refused');
  assert(no.code !== 0 && !/tapestry-graph-file/.test(String(no.stdout)), `with no graph it is refused, and no file is written; got ${show(no.code)} ${String(no.stdout).slice(0, 200)}`);
});

test('EF4 [Decision 1]: bad-ref (400) for a ref empty once trimmed and one with a control character, naming graph', async () => {
  const { r } = await main();
  for (const id of ['r-blank', 'r-control']) assert(names(refused(r, id, 400, 'bad-ref'), 'graph'), `${id}: bad-ref names graph`);
});

test('EF5 [Decision 1]: unknown-ref (404) for a tapestryKey no node has and a name nothing has, naming graph', async () => {
  const { r } = await main();
  for (const id of ['r-unknown-key', 'r-unknown-name']) assert(names(refused(r, id, 404, 'unknown-ref'), 'graph'), `${id}: unknown-ref names graph`);
});

test('EF6 [Decision 1]: ambiguous-ref (409) for a name two nodes share, with both as candidates', async () => {
  const { r, wk } = await main();
  const b = refused(r, 'r-ambiguous', 409, 'ambiguous-ref');
  const keys = (b.candidates || []).map((x) => x.tapestryKey);
  assert(keys.includes(wk.rex) && keys.includes(wk.dogRex), `both Rexes are candidates, pet's and dog's; got ${show(b).slice(0, 600)}`);
});

test('EF7 [AC1, Decision 1]: not-a-tapestry (400) for a graph that isn\'t a tapestry and for an element, naming graph', async () => {
  const { r } = await main();
  for (const id of ['r-graph', 'r-element']) assert(names(refused(r, id, 400, 'not-a-tapestry'), 'graph'), `${id}: not-a-tapestry names graph`);
});

test('EF8 [AC4, Decision 1]: offloaded-value (409): a tapestry with a node whose content is held in the local value store stops, names that node, and produces no file', async () => {
  const { r, wk, d } = await main();
  const bigAddress = X.nodeByKey(d.state, wk.dogBig).props.uuid;
  for (const id of ['r-offloaded', 'r-offloaded-admin']) {
    const b = refused(r, id, 409, 'offloaded-value');
    const said = show(b);
    assert(said.includes(wk.dogBig) || said.includes(bigAddress) || said.includes(D.neutral(bigAddress)), `${id}: it names the node held outside the graph (dog's big, ${bigAddress}); got ${said.slice(0, 700)}`);
  }
});

test('EF9 [Decision 1]: too-big (413): the dummy tapestry with MAX_NODES shrunk to 5 is refused, with no file', async () => {
  const { big } = await main();
  const b = refused(big, 'b-too-big', 413, 'too-big');
  assert(/\b5\b/.test(err(b)), `it says the limit, 5; got ${err(b)}`);
});

test('EF10 [AC3, Decision 1]: no-assistant-key (409) when the instance has no assistant key to replace, with no file', async () => {
  const { nokey } = await main();
  refused(nokey, 'k-no-key', 409, 'no-assistant-key');
});

test('EF11 [AC6, Decision 7]: every refusal is JSON in words with no attachment, and wrote, sent and signed nothing; the same run answered a file, so this isn\'t vacuous', async () => {
  const { r, refusals, before, afterR, rLog } = await main();
  const works = D.fileOf(r, 'r-works');
  assert(works.doc && works.doc.format === 'tapestry-graph-file', 'the same run exported the dummy tapestry, so the path under test ran');
  for (const q of refusals) {
    const x = r.req(q.id);
    assert(x.status >= 400 && x.status < 500 && x.body && x.body.success === false && err(x.body).trim().length > 20, `${q.id} is a refusal in words; got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(!/attachment/i.test(disposition(x)), `${q.id} produced no file`);
  }
  assert(X.signings(r.spy) === 0, `nothing was signed; the spy saw ${show(r.spy)}`);
  assert(!rLog.some((x) => x.at === 'strfry-import' || x.at === 'publish' || x.at === 'connect'), `nothing was sent or connected to; the log has ${show(rLog.filter((x) => ['strfry-import', 'publish', 'connect'].includes(x.at)))}`);
  assert(F.sameGraph(before, afterR), `the graph after is the graph before; differs: ${show(F.graphDiff(before, afterR))}`);
});

test('EF12 [Decision 9]: docs/TAPESTRY_GRAPH_FILE.md describes the format, its version and both placeholders with their order; BIBLE §11 lists the route', async () => {
  const doc = path.join(ROOT, 'docs/TAPESTRY_GRAPH_FILE.md');
  assert(fs.existsSync(doc), 'docs/TAPESTRY_GRAPH_FILE.md exists (ADR firmware-from-file/0001 Decision 9)');
  const text = fs.readFileSync(doc, 'utf8');
  for (const s of ['tapestry-graph-file', 'formatVersion', '{{ASSISTANT_PUBKEY}}', '{{KEY:', 'integers']) assert(text.includes(s), `the format's description mentions ${s}`);
  const bible = fs.readFileSync(path.join(ROOT, 'BIBLE.md'), 'utf8');
  assert(bible.includes('/api/tapestry/export/file'), 'BIBLE.md lists GET /api/tapestry/export/file (§11)');
});

test('EF13 [AC1, Decision 8]: the Tapestries page asks for the file, and TapestryDetail.jsx offers "Export to file"', async () => {
  const dir = path.join(ROOT, 'ui/src/pages/tapestries');
  const files = fs.readdirSync(dir).filter((f) => /\.(jsx?|mjs)$/.test(f));
  const calling = files.filter((f) => fs.readFileSync(path.join(dir, f), 'utf8').includes('/api/tapestry/export/file'));
  assert(calling.length > 0, `a file under ui/src/pages/tapestries/ calls /api/tapestry/export/file; none of ${files.length} does`);
  const detail = fs.readFileSync(path.join(dir, 'TapestryDetail.jsx'), 'utf8');
  assert(/Export to file/.test(detail) || calling.some((f) => /Export to file/.test(fs.readFileSync(path.join(dir, f), 'utf8')) && detail.includes(f.replace(/\.(jsx?|mjs)$/, ''))),
    'TapestryDetail.jsx offers "Export to file" (itself, or through a component of its own folder that it imports)');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
