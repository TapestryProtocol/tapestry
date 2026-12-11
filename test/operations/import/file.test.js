'use strict';
/**
 * import file — its declaration, who may call it, the command, what it refuses, and where it is documented. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md (AC1, AC2, AC6)
 *   ADR:   engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Decisions 1–3, 10, 11)
 *   Plan:  engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md
 *
 * Stack-free: the real catalog over the Cypher engine's graph, as instance B (test/helpers/fileImportFixtures.js: its
 * own assistant key, firmware as an install leaves it), reading world A's export of the extended "Widgets and Gadgets"
 * dummy (generic made-up data, never the real firmware), with the fake relays and the spy. R holds only refusals and a
 * dry run; C the callers and the command; G runs with MAX_NODES shrunk; K with no assistant key.
 *
 *   FI1  the declaration: import file, a write for the owner only with run, a file body of
 *        application/octet-stream up to 64 MiB, one optional input dryRun, its six refusals at their statuses, and
 *        MAX_NODES 5000; listed for agents as POST /api/tapestry/import/file; its /docs entry is a POST
 *   FI2  a visitor 401, a stranger 403 and an admin 403, and none imports; a direct-local caller's dry run and the
 *        owner's import are answered, and the change entry is the owner's (owner-only since PR #270's review)
 *   FI3  `tapestry import file --dryRun < file` previews and `tapestry import file < file` imports, recorded as local,
 *        stdout the JSON answer; from a terminal it is refused with usage
 *   FI4  bad-file (400): not JSON; not UTF-8; an empty body; a JSON list; a format other than tapestry-graph-file
 *   FI5  unknown-version (400): formatVersion 2; formatVersion "1", text
 *   FI6  bad-record (400), each naming the node or relationship at fault: a relationship to an address the file
 *        doesn't hold; an unknown label; no label; an unknown property; a property holding a map; a {{KEY:…}} naming
 *        no address of the file; a placeholder of neither kind; a dParent that isn't an address; two dParents naming
 *        each other; an address twice; a kind its address contradicts; an address whose key is neither 64 hex nor
 *        the placeholder; a HAS_TAG relationship; a type in lower case; integers naming a fraction; integers naming a
 *        property the node lacks; a tag seven long; a root the file doesn't hold
 *   FI7  bad-record names at most ten problems: twelve nodes with an unknown label
 *   FI8  too-big (413): MAX_NODES shrunk to 5, saying 5; and a body declared past 64 MiB is refused 413 before it is read
 *   FI9  no-assistant-key (409)
 *   FI10 a body sent as application/json or text/plain is refused 415, unread
 *   FI11 every refusal is JSON in words and the import's own end "Nothing was imported."; the graph is as it was, with no
 *        change entry, nothing signed and nothing sent; the same run's dry run was answered, so this isn't vacuous
 *   FI12 the docs: docs/TAPESTRY_GRAPH_FILE.md documents dParent and a "Reading a file" section with the overlap rule
 *        and the import's reports; BIBLE lists POST /api/tapestry/import/file; the catalog's import group names the route
 *   FI13 the Tapestries page: Index.jsx offers "Import from file" (itself, or through a component of its folder it
 *        imports), and a file under ui/src/pages/tapestries/ calls /api/tapestry/import/file (the browser behavior is
 *        tests/brainstorm/tapestry-import-file.spec.js)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');

const { ROOT, assert, tmp } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — its declaration, its callers, its refusals');
const { post, P, B } = I;

const CODES = Object.freeze({
  'bad-file': 400, 'unknown-version': 400, 'bad-record': 400, 'too-big': 413, 'no-assistant-key': 409, 'already-here': 409,
});
const NOTHING = 'Nothing was imported.';
const err = (body) => String(body && body.error);
const d = (address) => I.parts(address).d;

/** A refusal: its status and code, JSON. */
function refused(r, id, status, code) {
  const x = r.req(id);
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code, `${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body;
}
/** The answer's data, asserting 200 and success. */
function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const ex = await I.exported();
    const base = ex.doc;
    const bytes = Buffer.from(ex.text, 'utf8');
    const N = (name) => D.neutral(ex.ext.addr[name]);
    const at = (doc, address) => doc.nodes.find((n) => n.address === address);
    const V = (fn) => { const doc = I.copy(base); fn(doc); return I.bytesOf(doc); };
    const cog = N('cog'), sprocket = N('sprocket'), cat = ex.ext.addr.catHeader;
    const rel = (type, from, to, properties = {}, integers = []) => ({ type, from, to, properties, integers });

    // Each bad record, with a word its message must name: the node or relationship at fault.
    const badRecords = {
      'rel-to-nowhere': [V((x) => x.relationships.push(rel('CITES', cog, `39999:${P}:not-in-this-file`))), ['not-in-this-file']],
      'unknown-label': [V((x) => at(x, cog).labels.push('Wizard')), [d(cog), 'Wizard']],
      'no-label': [V((x) => { at(x, cog).labels = []; }), [d(cog)]],
      'unknown-property': [V((x) => { at(x, sprocket).properties.color = 'blue'; }), [d(sprocket), 'color']],
      'map-value': [V((x) => { at(x, sprocket).properties.name = { a: 1 }; }), [d(sprocket)]],
      'key-to-nowhere': [V((x) => {
        const t = at(x, cog).tags.find((y) => y[0] === 'json');
        t[1] = t[1].split(`{{KEY:${sprocket}}}`).join(`{{KEY:39999:${P}:ghost-node-here}}`);
      }), [d(cog), 'ghost-node-here']],
      'other-placeholder': [V((x) => { at(x, cog).tags.find((y) => y[0] === 'name')[1] = 'a {{NOT_A_PLACEHOLDER}} here'; }), [d(cog), 'NOT_A_PLACEHOLDER']],
      'dparent-not-address': [V((x) => { at(x, sprocket).dParent = 'not an address'; }), [d(sprocket)]],
      'dparent-cycle': [V((x) => { at(x, sprocket).dParent = cog; at(x, cog).dParent = sprocket; }), [d(sprocket), d(cog)]],
      'address-twice': [V((x) => x.nodes.push(I.copy(at(x, sprocket)))), [d(sprocket)]],
      'kind-contradicts': [V((x) => { at(x, cog).kind = 39998; }), [d(cog)]],
      'address-key': [V((x) => {
        const c = at(x, cat);
        c.address = '39998:not-a-pubkey:cat';
      }), ['not-a-pubkey']],
      'has-tag': [V((x) => x.relationships.push(rel('HAS_TAG', cog, sprocket))), ['HAS_TAG']],
      'type-case': [V((x) => x.relationships.push(rel('cites', cog, sprocket))), ['cites']],
      'integer-fraction': [V((x) => {
        const c = x.relationships.find((y) => y.type === 'CITES' && y.from === cog && y.to === sprocket);
        c.properties.weight = 2.5;
      }), ['weight']],
      'integer-missing': [V((x) => { at(x, cog).integers = ['nope']; }), [d(cog), 'nope']],
      'tag-seven-long': [V((x) => at(x, cog).tags.push(['x', '1', '2', '3', '4', '5', '6'])), [d(cog)]],
      'root-elsewhere': [V((x) => { x.root = `39999:${P}:elsewhere-entirely`; }), ['elsewhere-entirely']],
    };
    // Twelve problems at once: twelve of the instance's own nodes with an unknown label.
    const twelve = base.nodes.filter((n) => n.address.includes(P)).slice(0, 12).map((n) => n.address);
    const manyBad = V((x) => { for (const a of twelve) at(x, a).labels.push('Wizard'); });

    const badFiles = {
      'not-json': Buffer.from('this is not a tapestry file {', 'utf8'),
      'not-utf8': Buffer.from([0xff, 0xfe, 0xfd, 0x7b, 0x22, 0xc3, 0x28, 0x7d]),
      empty: Buffer.alloc(0),
      'json-list': Buffer.from('[]', 'utf8'),
      'other-format': V((x) => { x.format = 'some-other-graph-file'; }),
    };
    const versions = { 'version-2': V((x) => { x.formatVersion = 2; }), 'version-text': V((x) => { x.formatVersion = '1'; }) };

    const b = I.worldB();
    const before = I.copy(b.state);
    const refusals = [
      ...Object.entries(badFiles).map(([k, buf]) => post(`bf-${k}`, 'owner', buf)),
      ...Object.entries(versions).map(([k, buf]) => post(`uv-${k}`, 'owner', buf)),
      ...Object.entries(badRecords).map(([k, [buf]]) => post(`br-${k}`, 'owner', buf)),
      post('br-many', 'owner', manyBad),
      post('ct-json', 'owner', bytes, { contentType: 'application/json' }),
      post('ct-text', 'owner', bytes, { contentType: 'text/plain' }),
      { id: 'huge', method: 'POST', url: I.ROUTE, caller: 'owner', contentType: I.OCTET, headers: { 'Content-Length': String(65 * 1024 * 1024) }, declaredOnly: true },
    ];
    const r = I.runB({ state: I.copy(before), ownEvents: b.ownEvents, label: 'import-file-r', requests: [...refusals, post('r-dry', 'owner', bytes, { dryRun: true })] });

    const c = I.runB({
      state: I.copy(before), ownEvents: b.ownEvents, label: 'import-file-c',
      requests: [
        post('c-visitor', 'visitor', bytes),
        post('c-stranger', 'stranger', bytes),
        post('c-local-dry', 'local', bytes, { dryRun: true }),
        post('c-admin', 'admin', bytes),
        post('c-owner', 'owner', bytes),
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
      ],
    });
    const cli = I.runB({
      state: I.copy(before), ownEvents: b.ownEvents, label: 'import-file-cli',
      cli: [
        { id: 'cli-dry', argv: ['import', 'file', '--dryRun'], stdinBase64: bytes.toString('base64') },
        { id: 'cli', argv: ['import', 'file'], stdinBase64: bytes.toString('base64') },
        { id: 'cli-tty', argv: ['import', 'file'], stdinIsTTY: true },
      ],
    });
    const big = I.runB({ state: I.copy(before), ownEvents: b.ownEvents, maxNodes: 5, label: 'import-file-g', requests: [post('g-too-big', 'owner', bytes)] });
    // No assistant pubkey at all: none in the environment (TA_PUBKEY empty), the conf or the key store, and no key.
    const nokey = I.runB({ state: I.copy(before), ownEvents: b.ownEvents, assistantKeys: null, env: { TA_PUBKEY: '' }, label: 'import-file-k', requests: [post('k-no-key', 'owner', bytes)] });
    return { ex, base, bytes, before, refusals, badRecords, twelve, r, afterR: r.state(), rLog: r.log(), c, afterC: c.state(), cli, afterCli: cli.state(), big, afterBig: big.state(), nokey, afterK: nokey.state() };
  })();
  return MAIN;
}

test('FI1 [AC1, AC2, Decision 1]: the declaration, a write for the owner only with run, a file body of application/octet-stream, one optional input dryRun, six refusals and MAX_NODES; listed as POST /api/tapestry/import/file, and so in /docs', async () => {
  I.needDecl();
  const decl = require(I.DECL);
  assert(decl.group === 'import' && decl.name === 'file' && decl.kind === 'write' && decl.access === 'owner-only',
    `import file, a write for the owner only; got ${show({ group: decl.group, name: decl.name, kind: decl.kind, access: decl.access })}`);
  assert(typeof decl.run === 'function' && decl.apply === undefined, 'it runs with run, not apply: a file body\'s operation opens its own transaction (ADR Decision 1)');
  const body = decl.body && decl.body.file;
  assert(body && show(body.contentTypes) === show(['application/octet-stream']) && body.maxBytes === 64 * 1024 * 1024,
    `its body is a file of application/octet-stream alone, up to 64 MiB; got ${show(decl.body)}`);
  const ins = decl.inputs || {};
  assert(show(Object.keys(ins)) === show(['dryRun']) && !ins.dryRun.required, `one input, dryRun, optional; got ${show(ins)}`);
  const sch = ins.dryRun.schema || {};
  assert(sch.type === 'boolean' || show([...(sch.enum || [])].sort()) === show(['false', 'true']), `dryRun is a boolean (or, if the query can't coerce one, 'true' | 'false'); got ${show(sch)}`);
  assert(typeof ins.dryRun.description === 'string' && ins.dryRun.description.trim().length > 0, 'dryRun has a description');
  const own = Object.fromEntries((decl.refusals || []).map((x) => [x.code, x.status]));
  for (const [code, status] of Object.entries(CODES)) assert(own[code] === status, `it declares ${code} at ${status}; got ${show(decl.refusals)}`);
  assert(decl.MAX_NODES === 5000, `the declaration carries MAX_NODES, 5000, read at each call, so a suite can shrink it; got ${show(decl.MAX_NODES)}`);

  const { c } = await main();
  const e = ((c.req('list').body.data || {}).operations || []).find((o) => o.group === 'import' && o.name === 'file');
  assert(e, `import file is listed for agents; problems: ${show((c.req('list').body.data || {}).problems)}`);
  assert(e.route === I.ROUTE && e.method === 'POST' && e.kind === 'write' && e.access === 'owner-only', `its route, method, kind and access; got ${show({ route: e.route, method: e.method, kind: e.kind, access: e.access })}`);
  const codes = (e.refusals || []).map((x) => x.code);
  for (const code of Object.keys(CODES)) assert(codes.includes(code), `its listed refusals include ${code}; got ${show(codes)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(I.ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('import-file-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${I.ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

test('FI2 [AC2]: a visitor 401, a stranger 403 and an admin 403, and none imports; a direct-local caller\'s dry run and the owner\'s import are answered, the entry the owner\'s', async () => {
  const { c, afterC, ex } = await main();
  for (const [id, status] of [['c-visitor', 401], ['c-stranger', 403], ['c-admin', 403]]) {
    const x = c.req(id);
    assert(x.status === status && !(x.body && x.body.success === true), `${id}: ${status}; got ${x.status} ${show(x.body).slice(0, 200)}`);
  }
  const dry = answered(c, 'c-local-dry');
  assert(dry.dryRun === true, `the direct-local caller's dry run answers the plan; got ${show(dry).slice(0, 300)}`);
  const imp = answered(c, 'c-owner');
  assert(imp.dryRun === false || imp.dryRun === undefined, 'the owner\'s call imported');
  const entries = I.importEntries(afterC);
  assert(entries.length === 1 && entries[0].byRole === 'owner', `one import file entry, the owner's (the visitor, stranger and admin made none); got ${show(entries.map((x) => ({ by: x.byRole })))}`);
  const widget = F.nodesAt(afterC, `39998:${B}:widget`);
  assert(widget.length === 1, `widget's header is in the graph once, from the owner's import; got ${widget.length}`);
  assert(ex.doc.nodes.length === 32, 'setup: the file holds the extended dummy\'s 32 nodes');
});

test('FI3 [AC1, Decision 1]: `tapestry import file --dryRun < file` previews and `tapestry import file < file` imports as local, stdout its JSON answer; from a terminal it is refused with usage', async () => {
  const { cli, afterCli } = await main();
  const out = (id) => { const x = cli.cmd(id); let j = null; try { j = JSON.parse(x.stdout); } catch { /* reported below */ } return { x, j }; };
  const dry = out('cli-dry');
  assert(dry.x.code === 0 && dry.j && dry.j.success === true && dry.j.data && dry.j.data.dryRun === true, `--dryRun answers the plan, exit 0; got ${show(dry.x.code)} ${String(dry.x.stdout).slice(0, 300)} ${String(dry.x.stderr).slice(-300)}`);
  assert(!dry.j.data.change, 'a dry run records no change');
  const imp = out('cli');
  assert(imp.x.code === 0 && imp.j && imp.j.success === true && imp.j.data && imp.j.data.change, `the command imports, exit 0, with its change entry; got ${show(imp.x.code)} ${String(imp.x.stdout).slice(0, 300)} ${String(imp.x.stderr).slice(-300)}`);
  assert(imp.x.leaked === '', `the command kept the process's stdout clean; leaked ${show(imp.x.leaked)}`);
  const entries = I.importEntries(afterCli);
  assert(entries.length === 1 && entries[0].byRole === 'local', `one entry, recorded as local (the dry run recorded none); got ${show(entries.map((x) => x.byRole))}`);
  const tty = cli.cmd('cli-tty');
  assert(tty.code === 2 && /import file\s*</.test(String(tty.stderr)), `from a terminal: exit 2, with a hint to send the file on stdin; got ${show(tty.code)} ${show(tty.stderr)}`);
});

test('FI4 [AC6, Decision 1]: bad-file (400): not JSON, not UTF-8, an empty body, a JSON list, another format', async () => {
  const { r } = await main();
  for (const id of ['bf-not-json', 'bf-not-utf8', 'bf-empty', 'bf-json-list', 'bf-other-format']) refused(r, id, 400, 'bad-file');
});

test('FI5 [AC6, Decision 1]: unknown-version (400): formatVersion 2, and "1" as text', async () => {
  const { r } = await main();
  for (const id of ['uv-version-2', 'uv-version-text']) {
    const b = refused(r, id, 400, 'unknown-version');
    assert(/formatVersion|version/i.test(err(b)), `${id}: it says the version is the trouble; got ${err(b)}`);
  }
});

test('FI6 [AC6, Decision 3]: bad-record (400) for each way a file contradicts itself or the format, naming the node or relationship at fault', async () => {
  const { r, badRecords } = await main();
  const missed = [];
  for (const [k, [, words]] of Object.entries(badRecords)) {
    const b = refused(r, `br-${k}`, 400, 'bad-record');
    const said = show(b);
    if (!words.some((w) => said.includes(w))) missed.push(`${k}: names none of ${show(words)}: ${err(b).slice(0, 300)}`);
  }
  assert(!missed.length, `each bad-record names the node or relationship at fault; ${missed.join(' | ')}`);
});

test('FI7 [Decision 3]: bad-record names at most ten problems: twelve nodes with an unknown label', async () => {
  const { r, twelve } = await main();
  const b = refused(r, 'br-many', 400, 'bad-record');
  const named = twelve.filter((a) => err(b).includes(d(a)));
  assert(named.length >= 1 && named.length <= 10, `the message names between one and ten of the twelve nodes at fault; it names ${named.length}: ${err(b).slice(0, 600)}`);
});

test('FI8 [Decision 1]: too-big (413): MAX_NODES shrunk to 5, saying the limit; a body declared past 64 MiB is refused 413 unread', async () => {
  const { big, r } = await main();
  const b = refused(big, 'g-too-big', 413, 'too-big');
  assert(/\b5\b/.test(err(b)), `it says the limit, 5; got ${err(b)}`);
  const h = r.req('huge');
  // The file body's own limit answers before the operation runs (src/operations/http.js: too-large). ADR Decision 1's
  // table names it too-big; which code is the Architect's (test plan, "For the Architect").
  assert(h.status === 413 && h.body && ['too-large', 'too-big'].includes(h.body.code), `a body declared past 64 MiB: 413; got ${h.status} ${show(h.body).slice(0, 300)}`);
});

test('FI9 [AC3, Decision 1]: no-assistant-key (409): the instance has no key to put in the placeholder\'s place', async () => {
  const { nokey } = await main();
  const b = refused(nokey, 'k-no-key', 409, 'no-assistant-key');
  assert(err(b).includes(NOTHING), `it ends "${NOTHING}"; got ${err(b)}`);
});

test('FI10 [Decision 1]: a body sent as application/json or text/plain is refused 415, unread', async () => {
  const { r } = await main();
  for (const id of ['ct-json', 'ct-text']) {
    const x = r.req(id);
    assert(x.status === 415 && x.body && x.body.code === 'wrong-content-type', `${id}: 415 wrong-content-type; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
});

test('FI11 [AC6, AC10]: every refusal is JSON in words, the import\'s own ending "Nothing was imported."; nothing changed, signed or sent; the same run\'s dry run was answered', async () => {
  const { r, refusals, before, afterR, rLog, big, afterBig, nokey, afterK } = await main();
  const dry = answered(r, 'r-dry');
  assert(dry.dryRun === true && dry.counts && dry.counts.nodes === 32, `the same run's dry run answered the plan, so the path under test ran; got ${show(dry).slice(0, 300)}`);
  for (const q of refusals) {
    const x = r.req(q.id);
    assert(x.status >= 400 && x.status < 500 && x.body && x.body.success === false && err(x.body).trim().length > 20, `${q.id} is a refusal in words; got ${x.status} ${show(x.body).slice(0, 400)}`);
    if (['bad-file', 'unknown-version', 'bad-record'].includes(x.body.code)) assert(err(x.body).trim().endsWith(NOTHING), `${q.id}: the import's refusal ends "${NOTHING}"; got ${err(x.body).slice(-200)}`);
  }
  for (const [what, a, s, l] of [['R', r, afterR, rLog], ['G', big, afterBig, big.log()], ['K', nokey, afterK, nokey.log()]]) {
    assert(F.sameGraph(before, s), `${what}: the graph after is the graph before; differs: ${show(F.graphDiff(before, s))}`);
    assert(I.importEntries(s).length === 0, `${what}: no change entry was recorded`);
    assert(X.signings(a.spy) === 0, `${what}: nothing was signed; the spy saw ${show(a.spy)}`);
    assert(!l.some((x) => ['strfry-import', 'publish', 'connect'].includes(x.at)), `${what}: nothing was sent or connected to`);
  }
});

test('FI12 [Decision 11]: docs/TAPESTRY_GRAPH_FILE.md documents dParent and reading a file; BIBLE lists the route; the catalog\'s import group names it', async () => {
  const text = fs.readFileSync(path.join(ROOT, 'docs/TAPESTRY_GRAPH_FILE.md'), 'utf8');
  assert(/\bdParent\b/.test(text), 'the format\'s description documents dParent (ADR 0001 Amendment 2)');
  const reading = text.split(/^#{2,3} /m).find((s) => /^Reading a file/i.test(s));
  assert(reading, 'it has a "Reading a file" section (ADR 0002 Decision 11)');
  for (const w of ['already-here', 'already-here-reused', 'link-restored', 'link-not-restored']) assert(reading.includes(w), `"Reading a file" names ${w}`);
  const bible = fs.readFileSync(path.join(ROOT, 'BIBLE.md'), 'utf8');
  assert(bible.includes('/api/tapestry/import/file'), 'BIBLE.md lists POST /api/tapestry/import/file (§11)');
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const importGroup = catalog.slice(catalog.indexOf('## 5. Import'), catalog.indexOf('## 6. Export'));
  assert(importGroup.includes('/api/tapestry/import/file'), 'the catalog\'s import group has a row naming POST /api/tapestry/import/file');
});

test('FI13 [AC1, AC2, Decision 10]: the Tapestries page offers "Import from file", and a file of its folder calls /api/tapestry/import/file', async () => {
  const dir = path.join(ROOT, 'ui/src/pages/tapestries');
  const files = fs.readdirSync(dir).filter((f) => /\.(jsx?|mjs)$/.test(f));
  const calling = files.filter((f) => fs.readFileSync(path.join(dir, f), 'utf8').includes('/api/tapestry/import/file'));
  assert(calling.length > 0, `a file under ui/src/pages/tapestries/ calls /api/tapestry/import/file; none of ${files.length} does`);
  const index = fs.readFileSync(path.join(dir, 'Index.jsx'), 'utf8');
  const offering = files.filter((f) => /Import from file/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  assert(/Import from file/.test(index) || offering.some((f) => index.includes(f.replace(/\.(jsx?|mjs)$/, ''))),
    'Index.jsx offers "Import from file" (itself, or through a component of its own folder that it imports)');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
