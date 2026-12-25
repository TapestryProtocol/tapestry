'use strict';
/**
 * The module that gives the older routes the installed firmware, src/lib/routeFirmware.js: its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.md (AC1, AC9)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0112-older-routes-read-the-graph.md (Decisions 1, 2, 8, 11)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/112-older-routes-read-the-graph.test-plan.md
 *
 * Stack-free. The reader keeps one snapshot per process, so each case runs in a child of its own, loaded the way
 * test/operations/installed-firmware-concepts.test.js loads the reader, with src/lib/neo4j-driver's runCypher answered
 * by the cypher engine over the case's state (built with test/helpers/installedFirmwareGraph.js, which reads no firmware
 * file), and the firmware folder empty.
 *
 *   RF1   the exports, exactly; requiring it runs no statement and opens no store
 *   RF2   REL before any load: the eleven structural slugs, each the kernel's alias, frozen
 *   RF3   REL and relAlias follow a renamed alias after load()
 *   RF4   relNames: a getter per key, read when asked; an unknown slug throws only when read
 *   RF5   conceptUuid and getTAPubkey: kernel slugs, a slug the list names, and no assistant key
 *   RF6   a failed load is logged in one line and answers false; a current snapshot costs one read
 *   RF7   loadFirst calls next once, with nothing, after the load settled, and never touches the response
 *   RF8   communityReferences: each header's pointer b tags that name another header's address
 *   RF9   JSON_SCHEMA_WORD_TYPES is the one frozen array of src/lib/jsonSchemaWordTypes.js
 *   RF10  the module holds no address rule and no slug
 *   RF11  communityReferences names each reference once, and joins the tags by the name the installed firmware gives
 *         HAS_TAG (review round 1, finding 7)
 *   RF12  a request reads the list's stamp once, and so does an install with all the routes it calls
 *   RF13  when the first of a request's own calls can't load, the next asks for the current list again
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const H = require('../helpers/installedFirmwareGraph');
const { emptyState } = require('../helpers/graphFake');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the module that gives the older routes the installed firmware');

const MODULE = path.join(ROOT, 'src/lib/routeFirmware.js');
const READER = path.join(ROOT, 'src/lib/installedFirmware.js');
const ENGINE = path.join(ROOT, 'test/helpers/cypherEngine.js');
const DRIVER = path.join(ROOT, 'src/lib/neo4j-driver.js');
const WORD_TYPES = path.join(ROOT, 'src/lib/jsonSchemaWordTypes.js');
const CUR = 'cc'.repeat(32);
const REF = `39998:${CUR}:dog`;
const REF2 = `39998:${CUR}:hound`;
const LIST = { version: '1.0.0', at: '2026-12-01T00:00:00Z' };
const STRUCTURAL = ['CLASS_THREAD_INITIATION', 'CLASS_THREAD_PROPAGATION', 'CLASS_THREAD_TERMINATION', 'CORE_NODE_JSON_SCHEMA',
  'CORE_NODE_PRIMARY_PROPERTY', 'CORE_NODE_PROPERTIES', 'CORE_NODE_PROPERTY_TREE_GRAPH', 'CORE_NODE_CORE_GRAPH',
  'CORE_NODE_CONCEPT_GRAPH', 'PROPERTY_MEMBERSHIP', 'PROPERTY_ENUMERATION'];

// ── the states ──
const kernel = () => { const s = emptyState(); H.seedFirmware(s); return s; };
const listed = (opts = {}) => { const s = emptyState(); H.seedFirmware(s, { list: { ...LIST }, ...opts }); return s; };
const renamed = (slug, alias) => listed({ change: { [slug]: { alias } } });
/** LISTED with the list naming 39998:<TA>:<slug> for each slug, and a header node at each. */
function listedPlus(slugs) {
  const s = emptyState();
  const nodes = slugs.map((slug) => `39998:${TA}:${slug}`);
  H.seedFirmware(s, { list: { ...LIST, nodes } });
  for (const uuid of nodes) s.nodes.push({ eid: s.nextEid++, labels: ['ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid, pubkey: TA } });
  return s;
}
/** A pointer b on the header at `header`: one NostrEventTag joined from it by HAS_TAG. */
function addB(state, header, value, marker = 'pointer', relType = 'HAS_TAG') {
  const h = state.nodes.find((n) => n.props && n.props.uuid === header && !n.labels.includes('NostrEventTag'));
  assert(h, `the state holds a node at ${header}`);
  const t = { eid: state.nextEid++, labels: ['NostrEventTag'], props: { type: 'b', value, value1: marker } };
  state.nodes.push(t);
  state.rels.push({ eid: state.nextEid++, type: relType, from: h.eid, to: t.eid, props: {} });
  return state;
}

/**
 * Run fn(M, ctx) in a child: M the module, freshly required after the stand-in driver is in place. ctx: { reader (the
 * installed-firmware reader), statements() (how many statements the driver has run), texts() (their texts), warns (console.warn lines),
 * cacheHas(name) (whether a module whose path holds `name` was required), dir (the child's folder), extra (opts.extra) }.
 * → what fn returned.
 */
function inChild(fn, { state = emptyState(), noAssistant = false, failReads = false, extra = null } = {}) {
  const dir = tmp('route-firmware-');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ state, fn: fn.toString(), failReads, extra }));
  const script = `
    const fs = require('fs');
    const Module = require('module');
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const spec = JSON.parse(fs.readFileSync(${show(specFile)}, 'utf8'));
      const E = require(${show(ENGINE)});
      let n = 0;
      const texts = [];
      const runCypher = async (cypher, params) => {
        n++;
        texts.push(String(cypher));
        if (spec.failReads) throw new Error('bolt://localhost secret detail');
        return E.run(spec.state, cypher, params || {}).rows;
      };
      const file = require.resolve(${show(DRIVER)});
      const m = new Module(file, module); m.filename = file; m.loaded = true;
      m.exports = { runCypher, writeCypher: async () => { throw new Error('no writes here'); }, streamCypher: async () => {}, explainCypher: async () => [], getDriver: () => { throw new Error('no driver'); }, closeDriver: async () => {}, toJS: (x) => x };
      require.cache[file] = m;
      const warns = [];
      console.warn = (...a) => warns.push(a.map(String).join(' '));
      console.log = () => {}; console.error = (...a) => warns.push('error: ' + a.map(String).join(' '));
      if (!fs.existsSync(${show(MODULE)})) { out({ missing: 'src/lib/routeFirmware.js does not exist yet (ADR 0112 Decision 1)' }); return; }
      const M = require(${show(MODULE)});
      const reader = require(${show(READER)});
      const cacheHas = (name) => Object.keys(require.cache).some((k) => k.includes(name));
      const fn = eval('(' + spec.fn + ')');
      out({ ok: await fn(M, { reader, statements: () => n, texts: () => texts.slice(), warns, cacheHas, dir: ${show(dir)}, extra: spec.extra }) });
    })().catch((e) => out({ error: String((e && e.stack) || e) }));`;
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  if (noAssistant) delete env.TA_PUBKEY;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.missing) throw new Error(res.missing);
  if (res.error) throw new Error(`the child failed: ${res.error.split('\n').slice(0, 4).join(' | ')}`);
  return res.ok;
}

test('RF1 [AC1; Decision 1]: the module exports exactly the nine names, and requiring it runs no statement and opens no store', () => {
  const x = inChild(async (M, ctx) => ({ keys: Object.keys(M).sort(), statements: ctx.statements(), store: ctx.cacheHas('tapestry-store'), lmdb: require('fs').existsSync(require('path').join(ctx.dir, 'lmdb')) }));
  const want = ['JSON_SCHEMA_WORD_TYPES', 'REL', 'communityReferences', 'conceptUuid', 'getTAPubkey', 'load', 'loadFirst', 'relAlias', 'relNames'];
  assert(show(x.keys) === show(want), `the exports are ${show(want)}; got ${show(x.keys)}`);
  assert(x.statements === 0, `requiring it runs no statement; ran ${x.statements}`);
  assert(!x.store && !x.lmdb, `requiring it opens no store; store required ${x.store}, lmdb folder made ${x.lmdb}`);
});

test('RF2 [AC1; Decisions 1 and 3]: before any load, REL is the eleven structural slugs, each the kernel\'s alias, and frozen', () => {
  const x = inChild(async (M, ctx) => ({
    keys: Object.keys(M.REL),
    values: Object.fromEntries(Object.keys(M.REL).map((k) => [k, M.REL[k]])),
    kernel: Object.fromEntries(ctx.reader.KERNEL.types.map((t) => [t.slug, t.alias])),
    frozen: Object.isFrozen(M.REL),
  }));
  assert(show([...x.keys].sort()) === show([...STRUCTURAL].sort()), `REL's keys are the eleven structural slugs; got ${show(x.keys)}`);
  for (const k of STRUCTURAL) assert(x.values[k] === x.kernel[k], `REL.${k} is the kernel's ${x.kernel[k]}; got ${show(x.values[k])}`);
  assert(x.frozen === true, 'REL is frozen');
});

test('RF3 [AC1, AC2; Decision 3]: over a renamed alias, REL and relAlias follow it after load(); an unknown slug throws', () => {
  const x = inChild(async (M) => {
    const R = M.REL;
    const before = R.CLASS_THREAD_TERMINATION;
    await M.load();
    let threw = null;
    try { M.relAlias('NOPE'); } catch (e) { threw = String(e.message); }
    return { before, after: R.CLASS_THREAD_TERMINATION, bySlug: M.relAlias('CLASS_THREAD_TERMINATION'), byAlias: M.relAlias('HOLDS'), threw };
  }, { state: renamed('CLASS_THREAD_TERMINATION', 'HOLDS') });
  assert(x.before === 'HAS_ELEMENT', `before the load, the kernel's HAS_ELEMENT; got ${show(x.before)}`);
  assert(x.after === 'HOLDS', `REL taken before the load answers HOLDS after it; got ${show(x.after)}`);
  assert(x.bySlug === 'HOLDS' && x.byAlias === 'HOLDS', `relAlias answers HOLDS for the slug and for the alias; got ${show([x.bySlug, x.byAlias])}`);
  assert(x.threw, 'relAlias(\'NOPE\') throws');
});

test('RF4 [AC1; Decision 1]: relNames gives a frozen object of getters; an unknown slug throws only when its key is read', () => {
  const x = inChild(async (M) => {
    let made = null;
    let o = null;
    try { o = M.relNames({ A: 'CLASS_THREAD_INITIATION', B: 'NOPE' }); } catch (e) { made = String(e.message); }
    if (!o) return { made };
    let b = null;
    try { b = o.B; } catch (e) { b = { threw: String(e.message) }; }
    return { made, frozen: Object.isFrozen(o), a: o.A, b };
  });
  assert(x.made === null, `relNames doesn't throw for an unknown slug; got ${show(x.made)}`);
  assert(x.frozen === true, 'the object is frozen');
  assert(x.a === 'IS_THE_CONCEPT_FOR', `.A answers IS_THE_CONCEPT_FOR; got ${show(x.a)}`);
  assert(x.b && x.b.threw, `reading .B throws; got ${show(x.b)}`);
});

test('RF5 [AC1, AC10; Decision 1]: conceptUuid answers kernel slugs, a slug the list names, and null with no assistant key; getTAPubkey the key', () => {
  const k = inChild(async (M) => { await M.load(); return { set: M.conceptUuid('set'), dog: M.conceptUuid('dog'), ta: M.getTAPubkey() }; }, { state: kernel() });
  assert(k.set === `39998:${TA}:set`, `conceptUuid('set') is 39998:<TA>:set; got ${show(k.set)}`);
  assert(k.dog === null, `conceptUuid('dog') is null over the kernel; got ${show(k.dog)}`);
  assert(k.ta === TA, `getTAPubkey() is the assistant; got ${show(k.ta)}`);
  const l = inChild(async (M) => { await M.load(); return M.conceptUuid('dog'); }, { state: listedPlus(['dog']) });
  assert(l === `39998:${TA}:dog`, `conceptUuid('dog') is 39998:<TA>:dog when the list names it; got ${show(l)}`);
  const n = inChild(async (M) => { await M.load(); return { set: M.conceptUuid('set'), ta: M.getTAPubkey() }; }, { state: kernel(), noAssistant: true });
  assert(n.set === null && n.ta === null, `with no assistant key both are null; got ${show(n)}`);
});

test('RF6 [AC1; Decision 2]: a failed load is logged in one line and answers false; a load over the kernel runs four statements (F1 to F4, with no list), and a second at once the list\'s stamp alone', () => {
  const f = inChild(async (M, ctx) => {
    const ok = await M.load();
    return { ok, warns: ctx.warns, init: M.REL.CLASS_THREAD_INITIATION, problems: ctx.reader.problems().map((p) => p.code) };
  }, { state: kernel(), failReads: true });
  assert(f.ok === false, `load() resolves false; got ${show(f.ok)}`);
  assert(f.warns.length === 1 && /installed firmware/.test(f.warns[0]), `exactly one warning, naming the installed firmware; got ${show(f.warns)}`);
  assert(f.init === 'IS_THE_CONCEPT_FOR', `REL answers the kernel's; got ${show(f.init)}`);
  assert(f.problems.includes('load-failed'), `the reader's problems() holds a load-failed; got ${show(f.problems)}`);
  const k = inChild(async (M, ctx) => {
    const first = await M.load();
    const after1 = ctx.statements();
    const second = await M.load();
    return { first, after1, second, after2: ctx.statements() };
  }, { state: kernel() });
  assert(k.first === true && k.after1 === 4, `load() resolves true after four statements; got ${show(k)}`);
  assert(k.second === true && k.after2 === 5, `a second load() at once resolves true and reads the list's stamp alone (ADR 0080, Amendment 1); got ${show(k)}`);
});

test('RF7 [AC1, AC2; Decision 2]: loadFirst calls next once, with no argument, after the load settled, and never touches the response', () => {
  const body = async (M, ctx) => {
    const touched = [];
    const res = new Proxy({}, { get: (t, p) => { touched.push(`get ${String(p)}`); return undefined; }, set: (t, p) => { touched.push(`set ${String(p)}`); return true; } });
    const calls = [];
    await new Promise((resolve) => {
      const r = M.loadFirst({}, res, (...args) => { calls.push({ args: args.length, statements: ctx.statements() }); resolve(); });
      Promise.resolve(r).then(() => setTimeout(resolve, 50), () => setTimeout(resolve, 50));
    });
    await new Promise((r) => setTimeout(r, 50));
    return { calls, touched };
  };
  const k = inChild(body, { state: kernel() });
  assert(k.calls.length === 1 && k.calls[0].args === 0, `next is called once, with no argument; got ${show(k.calls)}`);
  assert(k.calls[0].statements === 4, `next is called after the load ran its four statements; got ${show(k.calls[0])}`);
  assert(k.touched.length === 0, `the response is never touched; got ${show(k.touched)}`);
  const f = inChild(body, { state: kernel(), failReads: true });
  assert(f.calls.length === 1 && f.calls[0].args === 0, `with the driver throwing, next is still called once, with no argument; got ${show(f.calls)}`);
  assert(f.touched.length === 0, `the response is never touched; got ${show(f.touched)}`);
});

test('RF8 [AC1, AC7, AC8; Decision 8]: communityReferences answers each header\'s pointer b tags that name another header\'s address', () => {
  const H1 = `39998:${TA}:set`;
  const H2 = `39998:${TA}:graph`;
  const state = listed();
  addB(state, H1, REF);
  addB(state, H1, REF2, 'inherit');
  addB(state, H1, H1);
  addB(state, H1, 'b-tag-deferred');
  addB(state, H1, 'ab'.repeat(32));
  const x = inChild(async (M, ctx) => {
    const none = await M.communityReferences([]);
    const n0 = ctx.statements();
    const got = await M.communityReferences(ctx.extra);
    return { none: { isMap: none instanceof Map, size: none.size }, n0, isMap: got instanceof Map, entries: [...got.entries()] };
  }, { state, extra: [H1, H2] });
  assert(x.none.isMap && x.none.size === 0, `communityReferences([]) is an empty Map; got ${show(x.none)}`);
  assert(x.n0 === 0, `with no addresses it runs no statement; ran ${x.n0}`);
  assert(x.isMap, 'it answers a Map');
  assert(show(x.entries) === show([[H1, [REF]]]), `one entry, H1 → [REF]; got ${show(x.entries)}`);
});

test('RF11 [AC1, AC7; Decision 8; review round 1, finding 7]: communityReferences names a reference once, and joins the tags by the installed name of HAS_TAG', () => {
  const H1 = `39998:${TA}:set`;
  const twice = addB(addB(listed(), H1, REF), H1, REF);
  const x = inChild(async (M, ctx) => [...(await M.communityReferences(ctx.extra)).entries()], { state: twice, extra: [H1] });
  assert(show(x) === show([[H1, [REF]]]), `a reference two tags name is answered once; got ${show(x)}`);
  const state = addB(renamed('HAS_TAG', 'CARRIES'), H1, REF, 'pointer', 'CARRIES');
  const y = inChild(async (M, ctx) => {
    await M.load();
    const before = ctx.texts().length;
    const entries = [...(await M.communityReferences(ctx.extra)).entries()];
    return { alias: M.relAlias('HAS_TAG'), entries, text: ctx.texts().slice(before).join('\n') };
  }, { state, extra: [H1] });
  assert(y.alias === 'CARRIES', `the installed firmware calls HAS_TAG CARRIES; got ${show(y.alias)}`);
  assert(y.text.includes('-[:CARRIES]->') && !y.text.includes('HAS_TAG'), `the read joins by CARRIES; got ${show(y.text)}`);
  assert(show(y.entries) === show([[H1, [REF]]]), `and finds the reference; got ${show(y.entries)}`);
});

test('RF9 [AC9; Decision 11; ADR 0120 Decision 3]: JSON_SCHEMA_WORD_TYPES is the one frozen array of src/lib/jsonSchemaWordTypes.js', () => {
  const x = inChild(async (M, ctx) => {
    const [wordTypes] = ctx.extra;
    if (!require('fs').existsSync(wordTypes)) return { missing: true };
    const own = require(wordTypes).JSON_SCHEMA_WORD_TYPES;
    return { same: M.JSON_SCHEMA_WORD_TYPES === own, frozen: Object.isFrozen(own), value: own };
  }, { extra: [WORD_TYPES] });
  assert(!x.missing, 'src/lib/jsonSchemaWordTypes.js exists (ADR 0112 Decision 11)');
  assert(x.same, `the module's and the new file's are the same array; got ${show(x)}`);
  assert(x.frozen, 'it is frozen');
  assert(show(x.value) === show(['word', 'validationTool', 'jsonSchema']), `it is [word, validationTool, jsonSchema]; got ${show(x.value)}`);
});

test('RF10 [AC1; Decision 1]: the module holds no address rule and no slug: no 39998 or 39999, no path to the files module, none of the kernel\'s slugs as a quoted string', () => {
  assert(fs.existsSync(MODULE), 'src/lib/routeFirmware.js exists (ADR 0112 Decision 1)');
  const text = S.stripComments(fs.readFileSync(MODULE, 'utf8'));
  assert(!/3999[89]/.test(text), 'it names neither 39998 nor 39999');
  assert(!/normalize\/firmware/.test(text), 'it names no path to the files module');
  const quoted = H.SLUGS.filter((slug) => new RegExp(`['"\`]${slug}['"\`]`).test(text));
  assert(quoted.length === 0, `it holds none of the kernel's slugs as a quoted string; got ${show(quoted)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

// ── one read of the list's stamp a request (ADR graph-operations-first-slice/0080, Amendment 1) ──

test('RF12: each request reads the list\'s stamp once, and an install, which calls the normalize routes for each thing it makes, reads it once in all', () => {
  const x = inChild(async (M, ctx) => {
    process.env.TAPESTRY_FIRMWARE_DIR = ctx.extra.active;
    const path = require('path');
    const real = ctx.reader.ensure;
    ctx.reader.ensure = (read, opts) => real(read, { ...opts, now: 1000000 });
    const stamps = () => ctx.texts().filter((t) => /\)\s+RETURN n\.installed AS installed\s*$/.test(t)).length;
    const loads = () => ctx.texts().filter((t) => /RETURN t\.value AS json, n\.installed AS installed/.test(t)).length;
    await M.load();
    const out = { first: [loads(), stamps()] };
    for (let i = 0; i < 3; i += 1) await M.loadFirst({}, {}, () => {});
    out.three = [loads(), stamps()];
    let calls = 0;
    const app = { handle(req, res) {
      const answer = () => res.json({ success: true, data: [] });
      if (!req.path.startsWith('/api/normalize/')) { setImmediate(answer); return; }
      calls += 1;
      M.loadFirst(req, res, answer);
    } };
    const { handleFirmwareInstall } = require(path.join(ctx.extra.root, 'src/firmware/install.js'));
    const install = () => handleFirmwareInstall({ app, body: {} }, { status() { return this; }, json(b) { out.answer = b.success; return this; } });
    await install();
    out.install = [loads(), stamps()]; out.calls = calls;
    await install();
    out.again = [loads(), stamps()];
    return out;
  }, { state: listed(), extra: { root: ROOT, active: fs.realpathSync(path.join(ROOT, 'firmware/active')) } });
  assert(show(x.first) === show([1, 0]), `the list is loaded, with no read of the stamp; got ${show(x.first)}`);
  assert(show(x.three) === show([1, 3]), `three requests read the stamp three times and load nothing; got ${show(x.three)}`);
  assert(x.answer === true && x.calls > 100, `the install ran and called the normalize routes many times; got ${show([x.answer, x.calls])}`);
  assert(show(x.install) === show([1, 4]) && show(x.again) === show([1, 5]), `each install reads the stamp once in all; got ${show([x.install, x.again])}`);
});

test('RF13 [Decision 2]: when the first of a request\'s own calls can\'t load, the next one asks for the current list again', () => {
  const x = inChild(async (M, ctx) => {
    const real = ctx.reader.ensure;
    const asked = [];
    ctx.reader.ensure = async (read, opts) => { asked.push(opts.current); if (asked.length === 1) throw new Error('the graph is gone'); return real(read, opts); };
    const req = { firmwareLoad: {} };
    for (let i = 0; i < 3; i += 1) await M.loadFirst(req, {}, () => {});
    return asked;
  }, { state: listed() });
  assert(show(x) === show([true, true, false]), `current, current again after the failure, then the snapshot; got ${show(x)}`);
});

module.exports = { run };
