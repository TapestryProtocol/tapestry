'use strict';
/**
 * The installed-firmware reader: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.md (AC1 to AC5, AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0080-read-installed-firmware-from-the-graph.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/80-read-installed-firmware-from-the-graph.test-plan.md
 *
 * Stack-free. Each test runs src/lib/installedFirmware.js in a child process of its own, so that a fresh module, the
 * assistant key's cache, the environment and the LMDB never carry from one test, or one suite, to the next (the suites
 * under test/operations/ share one process when test/operations.test.js runs them). In the child, `read` runs
 * test/helpers/cypherEngine.js over a state in memory and counts the statements it ran; the state is built here with
 * test/helpers/installedFirmwareGraph.js.
 *
 *   IF1  before any load: relName, rel(), relationshipTypes(), installed() and problems() answer the kernel's
 *   IF2  conceptAddress: the seventeen slugs at 39998:<TA>:<slug>; any other slug, and every slug with no assistant, null
 *   IF3  KERNEL is frozen at every level and holds the helper's fourteen types and seventeen slugs, no more
 *   IF4  ensure over an empty graph runs four statements (story graph-operations-first-slice #111 adds F3, the
 *        rulebook; story #110 adds F4, which looks for a kernel header when no list names one) and answers the
 *        kernel's; with no assistant, none, no-assistant
 *   IF5  a full seed, no list: the fourteen, each with its element's values, no problem but firmware-unlisted
 *   IF6  graphOpsSuite's seedGraph(): the kernel's fourteen, no admin type among them, no problem
 *   IF7  an element under a set below the superset is found
 *   IF8  with a list, a firmware element the kernel doesn't hold is a type; an admin's isn't; with no list, neither
 *   IF9  with a list, a kernel type's element the list doesn't name is ignored
 *   IF5a the graph's alias or category wins over the kernel's, reported differs-from-kernel
 *   IF5b a firmware element whose alias can't be written, whose JSON doesn't parse, or whose LMDB entry is gone: left
 *        out, the kernel's answers, unreadable-type
 *   IF5c two firmware elements with one slug: the lower address is used, duplicate-type; with no list, the one that says
 *        what the kernel says, even at a higher address
 *   IF5d an alias of 65 characters is left out; one of 64 is used
 *   IF5e with no list, an element another key signed is never firmware's, its address below the assistant's or above
 *   IF5f a slug that isn't a plain name; a missing category; an alias a nostr type shares; a nostr alias unlike its slug
 *   IF10 installed() from seed-firmware's list: version, at, the nodes less the references, the relationships
 *   IF10a conceptAddress answers a header outside the kernel the list names, null without the list
 *   IF11 not a list: no node, no mark, no installedFirmware section (no report); a mark and JSON that doesn't parse
 *        (unreadable-list)
 *   IF12 the list's JSON offloaded to the LMDB is read through it; its entry missing is IF11's last case
 *   IF12a the reader answers a list exactly when _seed.js's seeded does, with the same version, over every state above
 *        and the state seed-firmware leaves after it installs firmware/active on an empty graph
 *   IF13 freshness: five seconds, invalidate(), one load for two calls, no statement from a getter, a failed load
 *   IF13b now as a function, exactly 5,000 ms, a clock set back, a load after a failed one, invalidate() during a load
 *   IF15 to IF19, asked for the current list (ADR 0080, Amendment 1):
 *   IF15 the same list costs one read of its stamp and a new one is loaded at once; the plain call keeps five seconds
 *   IF16 a list that appears, one that goes, and firmware put into an empty graph
 *   IF17 a call that waited on a load begun before the list was written, whether that load ends well or fails
 *   IF18 a list written between any two of a load's reads
 *   IF19 a stamp that can't be read, a graph that doesn't answer, calls made together, no assistant key
 *   IF14 the reader, required and run in a child with an empty firmware folder, loads neither the files module nor
 *        anything under src/firmware/, and its source names neither
 *   IH1  the helper leaves seventeen headers, seventeen supersets, fourteen elements and, with list, the installed graph;
 *        it reuses a header the state holds, and its source names neither the firmware's folder nor the server's
 *   IH2  the helper's tables equal the reader's KERNEL and, while firmware/active exists, its files
 *   IH3  three other readers accept the helper's graph: _concepts.js's supersetsOf, _rho.js, _seed.js's seeded
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const H = require('../helpers/installedFirmwareGraph');
const { emptyState } = require('../helpers/graphFake');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the installed-firmware reader');

const MODULE = path.join(ROOT, 'src/lib/installedFirmware.js');
const HELPER = path.join(ROOT, 'test/helpers/installedFirmwareGraph.js');
const ENGINE = path.join(ROOT, 'test/helpers/cypherEngine.js');
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const ACTIVE = path.join(ROOT, 'firmware/active');
const SPAWN = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 };
const copy = (x) => JSON.parse(JSON.stringify(x));
const sorted = (xs) => [...xs].sort();
const sameList = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

const KERNEL_REL = Object.freeze({
  INIT: 'IS_THE_CONCEPT_FOR', PROP: 'IS_A_SUPERSET_OF', TERM: 'HAS_ELEMENT', SCHEMA: 'IS_THE_JSON_SCHEMA_FOR',
  PRIMARY: 'IS_THE_PRIMARY_PROPERTY_FOR', PROPERTIES: 'IS_THE_PROPERTIES_SET_FOR', TREE: 'IS_THE_PROPERTY_TREE_GRAPH_FOR',
  CORE: 'IS_THE_CORE_GRAPH_FOR', GRAPH: 'IS_THE_CONCEPT_GRAPH_FOR', MEMBER: 'IS_A_PROPERTY_OF', ENUM: 'ENUMERATES',
});

function needModule() {
  if (!fs.existsSync(MODULE)) throw new Error('src/lib/installedFirmware.js does not exist yet (ADR graph-operations-first-slice/0080 Decision 1)');
}

/**
 * Run `fn(ctx, args)` in a child: ctx { R (the reader, freshly required), read, count(), state, TA, fail (set to an
 * error to make read throw), req(path under the checkout) }; reader false leaves R null, for a test of the helper alone. env overrides the child's environment (null unsets); lmdb
 * entries are stored first, in the child's own store. → what fn returned (JSON), or a throw naming the child's error.
 */
function inChild(fn, { state = emptyState(), args = null, env = {}, lmdb = [], reader = true } = {}) {
  if (reader) needModule();
  const dir = tmp('installed-firmware-');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ state, args, lmdb, reader, fn: fn.toString() }));
  const script = `
    const fs = require('fs');
    const path = require('path');
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const spec = JSON.parse(fs.readFileSync(${show(specFile)}, 'utf8'));
      if (spec.lmdb.length) { const store = require(${show(STORE)}); for (const [k, v] of spec.lmdb) await store.put(k, v); }
      const E = require(${show(ENGINE)});
      let n = 0;
      const ctx = {
        state: spec.state, TA: process.env.TA_PUBKEY || null, fail: null,
        read: async (cypher, params) => { n += 1; if (ctx.fail) throw ctx.fail; return E.run(ctx.state, cypher, params || {}).rows; },
        count: () => n,
        req: (p) => require(path.join(${show(ROOT)}, p)),
      };
      ctx.R = spec.reader ? require(${show(MODULE)}) : null;
      const fn = eval('(' + spec.fn + ')');
      out({ ok: await fn(ctx, spec.args) });
    })().catch((e) => out({ error: String((e && e.stack) || e) }));`;
  const childEnv = S.childEnv(dir);
  for (const [k, v] of Object.entries(env)) { if (v === null) delete childEnv[k]; else childEnv[k] = v; }
  const r = spawnSync(process.execPath, ['-e', script], { ...SPAWN, cwd: ROOT, env: childEnv });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.error) throw new Error(`the child failed: ${res.error.split('\n').slice(0, 4).join(' | ')}`);
  return res.ok;
}

/** What the reader answers, every getter, as JSON (a Set as a sorted list). Called in the child: no closure. */
function answers(R) {
  const types = R.relationshipTypes();
  const inst = R.installed();
  let relOk = null;
  try { relOk = R.rel(); } catch (e) { relOk = { threw: e.message }; }
  return {
    types: Object.fromEntries(Object.entries(types).map(([k, v]) => [k, v && v.relationshipType ? { slug: v.relationshipType.slug, alias: v.relationshipType.alias, category: v.relationshipType.category } : v])),
    raw: types,
    rel: relOk,
    installed: { ...inst, nodesIsSet: inst.nodes instanceof Set, nodes: inst.nodes instanceof Set ? [...inst.nodes].sort() : inst.nodes },
    problems: R.problems(),
  };
}
const ANSWERS = answers.toString();

/** fn(ctx, args) that loads once with `now` 1,000,000 and answers every getter, and `relName` of the slugs asked. */
const loadAndAnswer = (extra = '') => new Function('ctx', 'args', `
  const answers = ${ANSWERS};
  return (async () => {
    await ctx.R.ensure(ctx.read, { now: 1000000 });
    const a = answers(ctx.R);
    a.statements = ctx.count();
    a.names = {};
    for (const s of (args && args.names) || []) { try { a.names[s] = ctx.R.relName(s); } catch (e) { a.names[s] = { threw: e.message }; } }
    ${extra}
    return a;
  })();`);

const kernelTypes = () => Object.fromEntries(H.TYPES.map((t) => [t.slug, { slug: t.slug, alias: t.alias, category: t.category }]));
const problemsOf = (a, code) => a.problems.filter((p) => p.code === code);

// ── the kernel table answers with no graph ──

test('IF1 [AC1, AC2; Decisions 1, 2, 4]: before any load the getters answer the kernel table', () => {
  const a = inChild(new Function('ctx', `
    const answers = ${ANSWERS};
    const out = answers(ctx.R);
    out.names = {};
    for (const s of ${show([...H.TYPES.map((t) => t.slug), 'HAS_ELEMENT', 'NOPE'])}) { try { out.names[s] = ctx.R.relName(s); } catch (e) { out.names[s] = { threw: e.message }; } }
    out.statements = ctx.count();
    return out;`));
  for (const t of H.TYPES) assert(a.names[t.slug] === t.alias, `relName(${t.slug}) is ${t.alias}; got ${show(a.names[t.slug])}`);
  assert(a.names.HAS_ELEMENT === 'HAS_ELEMENT', `an alias is answered as given; got ${show(a.names.HAS_ELEMENT)}`);
  assert(a.names.NOPE && a.names.NOPE.threw && a.names.NOPE.threw.includes('NOPE'), `relName('NOPE') throws, naming NOPE; got ${show(a.names.NOPE)}`);
  assert(JSON.stringify(a.rel) === JSON.stringify(KERNEL_REL), `rel() is exactly the eleven; got ${show(a.rel)}`);
  const k = kernelTypes();
  assert(sameList(Object.keys(a.types), Object.keys(k)) && H.TYPES.every((t) => JSON.stringify(a.types[t.slug]) === JSON.stringify(k[t.slug])),
    `relationshipTypes() is the fourteen by slug, alias and category; got ${show(a.types)}`);
  const i = a.installed;
  assert(i.source === null && i.version === null && i.at === null && i.nodesIsSet && i.nodes.length === 0 && Array.isArray(i.relationships) && i.relationships.length === 0,
    `installed() is source null, no version, no at, an empty Set and []; got ${show(i)}`);
  assert(Array.isArray(a.problems) && a.problems.length === 0, `problems() is []; got ${show(a.problems)}`);
  assert(a.statements === 0, `no statement ran; got ${a.statements}`);
});

test('IF2 [AC1, AC2; Decision 2]: conceptAddress is 39998:<TA>:<slug> for the seventeen, null for any other slug, and null for all with no assistant', () => {
  const fn = new Function('ctx', 'args', 'return Object.fromEntries(args.map((s) => [s, ctx.R.conceptAddress(s)]));');
  const slugs = [...H.SLUGS, 'dog', ''];
  const a = inChild(fn, { args: slugs });
  for (const s of H.SLUGS) assert(a[s] === `39998:${TA}:${s}`, `conceptAddress(${s}) is 39998:<TA>:${s}; got ${show(a[s])}`);
  assert(a.dog === null && a[''] === null, `conceptAddress('dog') and conceptAddress('') are null; got ${show([a.dog, a['']])}`);
  const none = inChild(fn, { args: slugs, env: { TA_PUBKEY: null } });
  assert(Object.values(none).every((x) => x === null), `with no assistant key every slug answers null; got ${show(none)}`);
});

test('IF3 [AC2; Decision 2]: KERNEL is frozen at every level and holds the fourteen types and seventeen slugs, no more', () => {
  const a = inChild(new Function('ctx', `
    const K = ctx.R.KERNEL;
    const deep = (x) => x === null || typeof x !== 'object' || (Object.isFrozen(x) && Object.values(x).every(deep));
    const types = Array.isArray(K.types) ? K.types : Object.values(K.types || {});
    const t0 = types[0];
    const was = t0.alias;
    try { t0.alias = 'CHANGED'; } catch { /* strict mode throws on a frozen object */ }
    return { frozen: deep(K), changed: t0.alias !== was, types: types.map((t) => ({ slug: t.slug, alias: t.alias, category: t.category })), slugs: K.slugs };`));
  assert(a.frozen, 'KERNEL is frozen at every level');
  assert(!a.changed, 'an assignment to a type\'s alias changes nothing');
  assert(a.types.length === 14 && H.TYPES.every((t) => a.types.some((k) => k.slug === t.slug && k.alias === t.alias && k.category === t.category)), `KERNEL.types is the helper's fourteen; got ${show(a.types)}`);
  assert(Array.isArray(a.slugs) && sameList(a.slugs, H.SLUGS), `KERNEL.slugs is the helper's seventeen; got ${show(a.slugs)}`);
});

// Story graph-operations-first-slice #110 (ADR 0110 Decision 4): with no list and an assistant key, a load runs a fourth
// statement, F4, looking for a kernel header; and with one found, problems() holds firmware-unlisted. The cases below
// that aren't about either leave that entry out.
const UNLISTED = 'firmware-unlisted';
const besidesUnlisted = (p) => p.filter((x) => x.code !== UNLISTED);
const unlistedOnly = (p) => p.length === 1 && p[0].code === UNLISTED;
// A load over a graph with no list: F1, F2, F3 and F4.
const LOAD = 4;

test('IF4 [AC2, AC5; Decisions 3, 4]: ensure over an empty graph runs four statements and answers the kernel\'s; with no assistant key it runs none and reports no-assistant', () => {
  const a = inChild(loadAndAnswer());
  assert(a.statements === LOAD, `four statements ran, F4 among them (story 110); got ${a.statements}`);
  assert(JSON.stringify(a.rel) === JSON.stringify(KERNEL_REL) && sameList(Object.keys(a.types), H.TYPES.map((t) => t.slug)), `the kernel's answers; got ${show({ rel: a.rel, types: Object.keys(a.types) })}`);
  assert(a.problems.length === 0 && a.installed.source === null, `no problem, no list; got ${show({ problems: a.problems, installed: a.installed })}`);
  const b = inChild(loadAndAnswer(), { env: { TA_PUBKEY: null } });
  assert(b.statements === 0, `with no assistant key no statement ran; got ${b.statements}`);
  assert(b.problems.length === 1 && b.problems[0].code === 'no-assistant' && typeof b.problems[0].message === 'string', `one no-assistant problem; got ${show(b.problems)}`);
  assert(JSON.stringify(b.rel) === JSON.stringify(KERNEL_REL), `and the kernel's answers; got ${show(b.rel)}`);
});

// ── relationship types read from the graph ──

test('IF5 [AC3; Decision 3]: a full seed with no list answers the fourteen with their elements\' values, and no problem', () => {
  const st = emptyState();
  H.seedFirmware(st);
  const a = inChild(loadAndAnswer(), { state: st });
  assert(sameList(Object.keys(a.types), H.TYPES.map((t) => t.slug)), `the fourteen; got ${show(Object.keys(a.types))}`);
  for (const t of H.TYPES) assert(a.types[t.slug].alias === t.alias && a.types[t.slug].category === t.category, `${t.slug} has its element's alias and category; got ${show(a.types[t.slug])}`);
  // Review round 1, finding 13: the element's whole JSON, in allRelationshipTypes' form, its word and its type's name kept.
  for (const t of H.TYPES) {
    const raw = a.raw[t.slug];
    assert(raw && raw.word && raw.word.slug === t.slug && raw.relationshipType.name === t.slug.toLowerCase().replace(/_/g, ' '), `${t.slug} answers its element's word and relationshipType.name; got ${show(raw)}`);
  }
  assert(unlistedOnly(a.problems), `no problem but firmware-unlisted (story 110); got ${show(a.problems)}`);
  assert(a.statements === LOAD, `four statements, F4 among them; got ${a.statements}`);
});

test('IF5e [AC3; Decision 3; review round 1, finding 1]: with no list, an element another key signed is never firmware\'s, whatever its slug and wherever its address sorts', () => {
  for (const author of ['11'.repeat(32), 'ff'.repeat(32)]) {
    const st = emptyState();
    H.seedFirmware(st, { extra: [{ slug: 'CLASS_THREAD_TERMINATION', alias: 'EVIL', category: 'nostr', author, d: 'evil', firmware: false }] });
    const a = inChild(loadAndAnswer(), { state: st, args: { names: ['CLASS_THREAD_TERMINATION'] } });
    assert(a.names.CLASS_THREAD_TERMINATION === 'HAS_ELEMENT' && a.rel.TERM === 'HAS_ELEMENT', `author ${author.slice(0, 4)}…: the kernel's HAS_ELEMENT answers; got ${show([a.names.CLASS_THREAD_TERMINATION, a.rel.TERM])}`);
    assert(a.types.CLASS_THREAD_TERMINATION.category === 'classThread', `and its category; got ${show(a.types.CLASS_THREAD_TERMINATION)}`);
    assert(besidesUnlisted(a.problems).length === 0, `author ${author.slice(0, 4)}…: nothing reported but firmware-unlisted, since the element is someone's own; got ${show(a.problems)}`);
  }
});

test('IF5f [AC3; Decisions 3, 5, 9; review round 1, finding 14]: a slug that isn\'t a plain name, a missing category, an alias a nostr type shares, a nostr type whose alias isn\'t its slug', () => {
  const st = emptyState();
  const seeded = H.seedFirmware(st, {
    change: { AUTHORS: { json: JSON.stringify({ word: { slug: 'AUTHORS' }, relationshipType: { slug: 'AUTHORS', alias: 'AUTHORS', name: 'authors' } }) } },
    extra: [
      { slug: 'lower_case', alias: 'LOWER_CASE', category: 'custom', firmware: true },
      { slug: 'TAGS_TOO', alias: 'HAS_TAG', category: 'custom', firmware: true },
      { slug: 'MENTIONS', alias: 'MENTIONED_BY', category: 'nostr', firmware: true },
    ],
    list: { version: '1.0.0' },
  });
  const a = inChild(loadAndAnswer(`
    a.structure = [...ctx.req('src/operations/catalog/import/_letters.js').structureTypes()];
    const L = ctx.req('src/operations/catalog/export/_letters.js');
    a.nostr = typeof L.nostrTypes === 'function' ? [...L.nostrTypes()] : null;`), { state: st });
  const lower = seeded.addresses.find((x) => x.endsWith(':lower_case'));
  assert(!('lower_case' in a.types) && problemsOf(a, 'unreadable-type').some((p) => p.message.includes(lower)), `a slug that isn't a plain name is left out and reported unreadable-type; got ${show([Object.keys(a.types), a.problems])}`);
  assert(a.types.AUTHORS.category !== 'nostr' && problemsOf(a, 'differs-from-kernel').some((p) => p.message.includes('AUTHORS')), `AUTHORS with no category isn't read as nostr, and is reported differs-from-kernel; got ${show([a.types.AUTHORS, a.problems])}`);
  assert(!a.structure.includes('HAS_TAG'), `an alias a nostr type shares is no structure type; got ${show(a.structure)}`);
  assert(Array.isArray(a.nostr) && a.nostr.includes('MENTIONED_BY') && !a.nostr.includes('MENTIONS'), `nostrTypes() holds a nostr type's alias, not its slug; got ${show(a.nostr)}`);
});

test('IF6 [AC3; Decision 3]: seedGraph()\'s partial seed answers the kernel\'s fourteen, no admin type among them, and no problem', () => {
  const { state } = S.seedGraph();
  const a = inChild(loadAndAnswer(), { state, args: { names: ['CITES'] } });
  assert(sameList(Object.keys(a.types), H.TYPES.map((t) => t.slug)), `the fourteen; got ${show(Object.keys(a.types))}`);
  for (const x of ['CITES', 'DEPENDS_ON', 'BROKEN', 'NO_ALIAS']) assert(!(x in a.types), `${x} isn't among them`);
  assert(a.names.CITES && a.names.CITES.threw, `relName('CITES') throws; got ${show(a.names.CITES)}`);
  assert(besidesUnlisted(a.problems).length === 0, `no problem but firmware-unlisted, since the broken ones are an admin's; got ${show(a.problems)}`);
});

test('IF7 [AC3; Decision 3]: a firmware element under a set below the superset is found', () => {
  const st = emptyState();
  H.seedFirmware(st, { inSet: ['REFERENCES'], change: { REFERENCES: { category: 'custom' } } });
  const a = inChild(loadAndAnswer(), { state: st });
  assert(a.types.REFERENCES && a.types.REFERENCES.category === 'custom', `REFERENCES' category is the element's, custom; got ${show(a.types.REFERENCES)}`);
});

test('IF8 [AC3; Decision 3]: with a list, a listed element the kernel doesn\'t hold is a type and an admin\'s isn\'t; with no list, neither', () => {
  const extra = [{ slug: 'ANNOTATES', alias: 'ANNOTATES', category: 'editorial', firmware: true }, { slug: 'CITES', alias: 'CITES', category: 'custom', firmware: false }];
  const st = emptyState();
  H.seedFirmware(st, { extra, list: { version: '1.0.0', at: '2026-12-01T00:00:00.000Z' } });
  const a = inChild(loadAndAnswer(), { state: st, args: { names: ['ANNOTATES'] } });
  assert(Object.keys(a.types).length === 15 && a.types.ANNOTATES && !a.types.CITES, `fifteen, ANNOTATES among them and CITES not; got ${show(Object.keys(a.types))}`);
  assert(a.names.ANNOTATES === 'ANNOTATES', `relName('ANNOTATES') is ANNOTATES; got ${show(a.names.ANNOTATES)}`);
  const st2 = emptyState();
  H.seedFirmware(st2, { extra });
  const b = inChild(loadAndAnswer(), { state: st2 });
  assert(Object.keys(b.types).length === 14 && !b.types.ANNOTATES, `with no list, fourteen, without ANNOTATES; got ${show(Object.keys(b.types))}`);
});

test('IF9 [AC3; Decision 3]: with a list, a kernel type\'s element the list doesn\'t name is ignored, unreported', () => {
  const st = emptyState();
  H.seedFirmware(st, {
    types: H.TYPES.map((t) => t.slug).filter((x) => x !== 'HAS_TAG'),
    extra: [{ slug: 'HAS_TAG', alias: 'TAGGED', category: 'nostr', firmware: false }],
    list: { version: '1.0.0' },
  });
  const a = inChild(loadAndAnswer(), { state: st, args: { names: ['HAS_TAG'] } });
  assert(a.names.HAS_TAG === 'HAS_TAG', `relName('HAS_TAG') is the kernel's; got ${show(a.names.HAS_TAG)}`);
  assert(a.problems.length === 0, `and nothing is reported for it; got ${show(a.problems)}`);
});

// ── the graph's value wins and the mismatch is reported ──

test('IF5a [AC3; Decision 5]: a firmware element\'s alias or category that differs from the kernel\'s is used, and reported differs-from-kernel', () => {
  const st = emptyState();
  H.seedFirmware(st, { change: { CLASS_THREAD_TERMINATION: { alias: 'HOLDS' } } });
  const a = inChild(loadAndAnswer(), { state: st, args: { names: ['CLASS_THREAD_TERMINATION'] } });
  assert(a.names.CLASS_THREAD_TERMINATION === 'HOLDS' && a.rel.TERM === 'HOLDS', `relName and rel().TERM are HOLDS; got ${show([a.names.CLASS_THREAD_TERMINATION, a.rel.TERM])}`);
  const d = problemsOf(a, 'differs-from-kernel');
  assert(besidesUnlisted(a.problems).length === 1 && d.length === 1 && ['CLASS_THREAD_TERMINATION', 'HAS_ELEMENT', 'HOLDS'].every((w) => d[0].message.includes(w)),
    `one differs-from-kernel naming the slug, the kernel's alias and the graph's; got ${show(a.problems)}`);
  const st2 = emptyState();
  H.seedFirmware(st2, { change: { AUTHORS: { category: 'custom' } } });
  const b = inChild(loadAndAnswer(), { state: st2 });
  assert(b.types.AUTHORS.category === 'custom', `a changed category is used; got ${show(b.types.AUTHORS)}`);
  assert(besidesUnlisted(b.problems).length === 1 && besidesUnlisted(b.problems)[0].code === 'differs-from-kernel' && besidesUnlisted(b.problems)[0].message.includes('AUTHORS'), `and reported the same way; got ${show(b.problems)}`);
});

test('IF5b [AC3; Decision 5]: a listed element whose alias can\'t be written, whose JSON doesn\'t parse, or whose LMDB entry is gone, is left out and reported unreadable-type; the kernel answers', () => {
  const cases = {
    'an alias with spaces': { alias: 'has element' },
    'JSON that does not parse': { json: '{"relationshipType": {"alias": "BROK' },
    'an LMDB entry the store lacks': { json: 'lmdb:00000000-0000-4000-8000-00000000dead' },
  };
  for (const [what, change] of Object.entries(cases)) {
    const st = emptyState();
    const seeded = H.seedFirmware(st, { change: { REFERENCES: change }, list: { version: '1.0.0' } });
    const address = seeded.addresses.find((x) => x.endsWith(':references'));
    const a = inChild(loadAndAnswer(), { state: st, args: { names: ['REFERENCES'] } });
    assert(a.names.REFERENCES === 'REFERENCES' && a.types.REFERENCES && a.types.REFERENCES.category === 'nostr', `${what}: the kernel's REFERENCES answers; got ${show([a.names.REFERENCES, a.types.REFERENCES])}`);
    const u = problemsOf(a, 'unreadable-type');
    assert(a.problems.length === 1 && u.length === 1 && u[0].message.includes(address), `${what}: one unreadable-type naming ${address}; got ${show(a.problems)}`);
  }
});

test('IF5c [AC3; Decision 5]: two listed elements with one slug: the one with the lower address is used, reported duplicate-type naming both', () => {
  const st = emptyState();
  const seeded = H.seedFirmware(st, { extra: [{ slug: 'AUTHORS', alias: 'WROTE', category: 'nostr', firmware: true, d: 'authors-2' }], list: { version: '1.0.0' } });
  const both = seeded.addresses.filter((x) => /:authors(-2)?$/.test(x));
  const a = inChild(loadAndAnswer(), { state: st, args: { names: ['AUTHORS'] } });
  assert(a.names.AUTHORS === 'AUTHORS', `the lower address's alias, AUTHORS, is used; got ${show(a.names.AUTHORS)}`);
  const d = problemsOf(a, 'duplicate-type');
  assert(both.length === 2 && a.problems.length === 1 && d.length === 1 && both.every((x) => d[0].message.includes(x)), `one duplicate-type naming ${show(both)}; got ${show(a.problems)}`);
  // Review round 1, finding 3: with no list, of the assistant's elements for a kernel slug, the one that says what the
  // kernel says is used, even when another's address is lower.
  const st2 = emptyState();
  const seeded2 = H.seedFirmware(st2, { extra: [{ slug: 'AUTHORS', alias: 'WROTE', category: 'nostr', firmware: true, d: 'a-authors' }] });
  const both2 = seeded2.addresses.filter((x) => /:(a-)?authors$/.test(x));
  const b = inChild(loadAndAnswer(), { state: st2, args: { names: ['AUTHORS'] } });
  assert(b.names.AUTHORS === 'AUTHORS', `no list: firmware's own AUTHORS is used over the lower address's WROTE; got ${show(b.names.AUTHORS)}`);
  const d2 = problemsOf(b, 'duplicate-type');
  assert(both2.length === 2 && besidesUnlisted(b.problems).length === 1 && d2.length === 1 && both2.every((x) => d2[0].message.includes(x)), `and one duplicate-type naming ${show(both2)}; got ${show(b.problems)}`);
});

test('IF5d [AC3; Decision 3]: an alias of 65 characters is left out; one of 64 is used', () => {
  const long = (n) => `A${'B'.repeat(n - 1)}`;
  const st = emptyState();
  H.seedFirmware(st, { change: { REFERENCES: { alias: long(65) } } });
  const a = inChild(loadAndAnswer(), { state: st, args: { names: ['REFERENCES'] } });
  assert(a.names.REFERENCES === 'REFERENCES' && problemsOf(a, 'unreadable-type').length === 1, `65: left out, the kernel's answers, unreadable-type; got ${show([a.names.REFERENCES, a.problems])}`);
  const st2 = emptyState();
  H.seedFirmware(st2, { change: { REFERENCES: { alias: long(64) } } });
  const b = inChild(loadAndAnswer(), { state: st2, args: { names: ['REFERENCES'] } });
  assert(b.names.REFERENCES === long(64), `64: used; got ${show(b.names.REFERENCES)}`);
});

// ── the installed list ──

const LIST = { version: '9.9.9', at: '2026-12-01T00:00:00.000Z' };
function listedState({ offload = false } = {}) {
  const st = emptyState();
  const ref = `39998:${'ab'.repeat(32)}:a-curators-header`;
  const seeded = H.seedFirmware(st, {
    list: { ...LIST, references: [ref], relationships: [{ nodeFrom: { slug: `39998:${TA}:word` }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' } }] },
    offload,
  });
  return { st, seeded, ref };
}

test('IF10 [AC4; Decision 7]: installed() reads seed-firmware\'s list: version, at, its nodes less the references, its whole relationships', () => {
  const { st, seeded, ref } = listedState();
  const a = inChild(loadAndAnswer(), { state: st });
  const i = a.installed;
  assert(i.source === 'seed-firmware' && i.version === LIST.version && i.at === LIST.at, `source seed-firmware, version 9.9.9 and its at; got ${show({ source: i.source, version: i.version, at: i.at })}`);
  assert(i.nodesIsSet && sameList(i.nodes, seeded.addresses), `nodes is a Set of every address the helper listed and no other; got ${i.nodes.length} against ${seeded.addresses.length}`);
  assert(!i.nodes.includes(ref), 'a reference is not in nodes');
  // Review round 1, finding 8: and it is in the list's graph.nodes, as seed-firmware writes it.
  const ig = st.nodes.find((n) => n.props.uuid === seeded.installedAddress);
  const tag = st.nodes.find((n) => n.eid === st.rels.find((r) => r.from === ig.eid && r.type === 'HAS_TAG').to);
  assert(JSON.parse(tag.props.value).graph.nodes.some((n) => n.slug === ref), 'a reference is in the list\'s graph.nodes');
  for (const slug of H.SLUGS) {
    const want = { from: `39998:${TA}:${slug}`, type: 'IS_THE_CONCEPT_FOR', to: `39999:${TA}:${slug}-superset` };
    assert(i.relationships.some((r) => JSON.stringify(r) === JSON.stringify(want)), `relationships holds ${show(want)}`);
  }
  assert(i.relationships.length === H.SLUGS.length, `an entry with no nodeTo is left out; got ${i.relationships.length}`);
});

test('IF10a [AC1; Decision 1; review round 1, finding 12]: conceptAddress answers a header outside the kernel that the list names, and null without the list', () => {
  const dogBreed = `39998:${TA}:dog-breed`;
  const fn = new Function('ctx', `return (async () => { await ctx.R.ensure(ctx.read, { now: 1 }); return { dogBreed: ctx.R.conceptAddress('dog-breed'), cat: ctx.R.conceptAddress('cat') }; })();`);
  const st = emptyState();
  H.seedFirmware(st, { list: { version: '1.0.0', nodes: [dogBreed] } });
  const a = inChild(fn, { state: st });
  assert(a.dogBreed === dogBreed && a.cat === null, `with the list, dog-breed's address and null for cat; got ${show(a)}`);
  const st2 = emptyState();
  H.seedFirmware(st2);
  const b = inChild(fn, { state: st2 });
  assert(b.dogBreed === null, `without it, null; got ${show(b)}`);
});

test('IF11 [AC4; Decisions 7, 8]: no node, a node with no mark, and one with no installedFirmware section are not a list, unreported; a mark with JSON that doesn\'t parse is unreadable-list', () => {
  const at = `39999:${TA}:installed-firmware`;
  const withNode = (props, json) => {
    const st = emptyState();
    H.seedFirmware(st);
    const n = { eid: st.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { uuid: at, name: 'x', tapestryKey: require('crypto').randomUUID(), ...props } };
    const t = { eid: st.nextEid++, labels: ['NostrEventTag'], props: { type: 'json', value: json } };
    st.nodes.push(n, t);
    st.rels.push({ eid: st.nextEid++, type: 'HAS_TAG', from: n.eid, to: t.eid, props: {} });
    return st;
  };
  const none = emptyState();
  H.seedFirmware(none);
  const states = {
    'no node': none,
    'a node with no installed property': withNode({}, JSON.stringify({ installedFirmware: { version: '1.0.0' } })),
    'a node whose JSON has no installedFirmware section': withNode({ installed: JSON.stringify({ version: '1.0.0' }) }, JSON.stringify({ graph: { nodes: [] } })),
  };
  for (const [what, st] of Object.entries(states)) {
    const a = inChild(loadAndAnswer(), { state: st });
    const i = a.installed;
    assert(i.source === null && i.version === null && i.nodes.length === 0 && i.relationships.length === 0 && besidesUnlisted(a.problems).length === 0, `${what}: source null, empty lists, nothing reported but firmware-unlisted; got ${show({ i, p: a.problems })}`);
  }
  const bad = withNode({ installed: JSON.stringify({ version: '1.0.0' }) }, '{"installedFirmware": {');
  // Review round 1, finding 11: with the list unreadable, which elements are firmware's falls back to the kernel's slugs
  // and the assistant's key, so a changed alias is still used.
  const term = bad.nodes.find((n) => n.props.uuid === `39999:${TA}:class_thread_termination`);
  const termTag = bad.nodes.find((n) => n.eid === bad.rels.find((r) => r.from === term.eid && r.type === 'HAS_TAG').to);
  const tj = JSON.parse(termTag.props.value); tj.relationshipType.alias = 'HOLDS'; termTag.props.value = JSON.stringify(tj);
  const b = inChild(loadAndAnswer(), { state: bad });
  assert(b.installed.source === null && problemsOf(b, 'unreadable-list').length === 1, `a mark with JSON that doesn't parse: source null, one unreadable-list; got ${show({ i: b.installed, p: b.problems })}`);
  assert(b.rel.TERM === 'HOLDS' && besidesUnlisted(b.problems).length === 2 && problemsOf(b, 'differs-from-kernel').length === 1, `and the assistant's changed alias is used, reported; got ${show([b.rel.TERM, b.problems])}`);
});

test('IF12 [AC4; Decision 7]: a list whose JSON is offloaded is read through the LMDB; with its entry missing it is unreadable-list', () => {
  const { st, seeded } = listedState({ offload: true });
  const a = inChild(loadAndAnswer(), { state: st, lmdb: seeded.lmdbEntries });
  assert(a.installed.source === 'seed-firmware' && a.installed.version === LIST.version && sameList(a.installed.nodes, seeded.addresses), `IF10's answer; got ${show({ source: a.installed.source, version: a.installed.version, nodes: a.installed.nodes.length })}`);
  const b = inChild(loadAndAnswer(), { state: st });
  assert(b.installed.source === null && besidesUnlisted(b.problems).length === 1 && besidesUnlisted(b.problems)[0].code === 'unreadable-list', `its entry missing: IF11's last case; got ${show({ i: b.installed, p: b.problems })}`);
});

test('IF12a [AC4; Decision 8]: the reader answers a list exactly when _seed.js\'s seeded does, with the same version, over every state, seed-firmware\'s own included', () => {
  const agree = new Function('ctx', `
    return (async () => {
      await ctx.R.ensure(ctx.read, { now: 1 });
      const mine = ctx.R.installed();
      const theirs = await ctx.req('src/operations/catalog/lifecycle/_seed.js').seeded(ctx.read, ctx.TA);
      return { source: mine.source, version: mine.version, nodes: mine.nodes.size, seeded: theirs ? { version: theirs.version } : null, types: Object.keys(ctx.R.relationshipTypes()).length, problems: ctx.R.problems() };
    })();`);
  const states = [];
  const l = listedState();
  states.push(['IF10\'s', l.st, []]);
  const at = `39999:${TA}:installed-firmware`;
  const none = emptyState(); H.seedFirmware(none); states.push(['no node', none, []]);
  const mk = (props, json) => {
    const st = emptyState(); H.seedFirmware(st);
    const n = { eid: st.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { uuid: at, name: 'x', tapestryKey: require('crypto').randomUUID(), ...props } };
    const t = { eid: st.nextEid++, labels: ['NostrEventTag'], props: { type: 'json', value: json } };
    st.nodes.push(n, t); st.rels.push({ eid: st.nextEid++, type: 'HAS_TAG', from: n.eid, to: t.eid, props: {} });
    return st;
  };
  states.push(['no mark', mk({}, JSON.stringify({ installedFirmware: { version: '1.0.0' } })), []]);
  states.push(['no section', mk({ installed: '{}' }, JSON.stringify({ graph: {} })), []]);
  states.push(['unreadable', mk({ installed: '{}' }, '{"installedFirmware": {'), []]);
  const o = listedState({ offload: true });
  states.push(['offloaded', o.st, o.seeded.lmdbEntries]);
  states.push(['offloaded, entry missing', o.st, []]);
  // Review round 1, finding 11: an entry that is the JSON's text, which _seed.js calls unreadable.
  states.push(['offloaded, the entry is the JSON\'s text', o.st, o.seeded.lmdbEntries.map(([k, v]) => [k, JSON.stringify(v)]), false]);
  for (const [what, st, lmdb, expect] of states) {
    const a = inChild(agree, { state: st, lmdb });
    const list = a.source === 'seed-firmware';
    if (expect === false) assert(!list, `${what}: not a list; got ${show(a)}`);
    assert(list === (a.seeded !== null), `${what}: the reader answers a list (${list}) exactly when seeded does (${show(a.seeded)})`);
    if (list) assert(a.version === a.seeded.version, `${what}: the same version; got ${show([a.version, a.seeded.version])}`);
  }
  // seed-firmware's own: firmware/active installed on an empty graph.
  const F = require('../helpers/seedFirmwareFixtures');
  const r = F.runSeed({ label: 'installed-firmware-seed-', requests: [F.seed('seed', 'owner')] });
  F.data(r, 'seed');
  const st = r.state();
  const a = inChild(agree, { state: st });
  assert(a.source === 'seed-firmware' && a.seeded && a.version === a.seeded.version, `after seed-firmware: a list, with seeded's version; got ${show(a)}`);
  const j = F.installedGraphJson(st);
  const refs = new Set(j.installedFirmware.references || []);
  const want = j.graph.nodes.filter((n) => typeof n.slug === 'string' && !refs.has(n.slug)).length;
  assert(a.nodes === want, `its nodes are the graph.nodes the references don't name (${want}); got ${a.nodes}`);
  assert(a.types === 14 && a.problems.length === 0, `and the fourteen types, no problem; got ${a.types} and ${show(a.problems)}`);
});

// ── freshness ──

test('IF13 [AC5; Decisions 4, 6]: five seconds, invalidate(), one load for two calls at once, no statement from a getter, and a failed load leaves the answers', () => {
  const st = emptyState();
  H.seedFirmware(st);
  const a = inChild(new Function('ctx', `
    return (async () => {
      const R = ctx.R;
      const t = 1000000;
      const out = {};
      await R.ensure(ctx.read, { now: t }); out.first = ctx.count();
      // Between loads, the graph changes: HAS_ELEMENT's element now says HOLDS.
      const e = ctx.state.nodes.find((n) => n.props.uuid && n.props.uuid.endsWith(':class_thread_termination'));
      const r = ctx.state.rels.find((x) => x.from === e.eid && x.type === 'HAS_TAG');
      const tag = ctx.state.nodes.find((n) => n.eid === r.to);
      const j = JSON.parse(tag.props.value); j.relationshipType.alias = 'HOLDS'; tag.props.value = JSON.stringify(j);
      await R.ensure(ctx.read, { now: t + 4999 }); out.at4999 = ctx.count() - out.first; out.term4999 = R.rel().TERM;
      const c1 = ctx.count();
      await R.ensure(ctx.read, { now: t + 5001 }); out.at5001 = ctx.count() - c1; out.term5001 = R.rel().TERM;
      const c2 = ctx.count();
      R.invalidate();
      await R.ensure(ctx.read, { now: t + 5002 }); out.afterInvalidate = ctx.count() - c2;
      const c3 = ctx.count();
      R.invalidate();
      await Promise.all([R.ensure(ctx.read, { now: t + 5003 }), R.ensure(ctx.read, { now: t + 5003 })]); out.together = ctx.count() - c3;
      const c4 = ctx.count();
      for (let i = 0; i < 100; i += 1) { R.relName('HAS_TAG'); R.rel(); R.relationshipTypes(); R.conceptAddress('set'); R.installed(); R.problems(); }
      out.getters = ctx.count() - c4;
      ctx.fail = new Error('the graph is gone');
      try { await R.ensure(ctx.read, { now: t + 60000 }); out.rejected = null; } catch (err) { out.rejected = err.message; }
      out.termAfterFail = R.rel().TERM;
      return out;
    })();`), { state: st });
  assert(a.first === LOAD, `the first ensure runs ${LOAD} statements; got ${a.first}`);
  assert(a.at4999 === 0 && a.term4999 === 'HAS_ELEMENT', `at now + 4999 none, and the answer is the last load's; got ${show([a.at4999, a.term4999])}`);
  assert(a.at5001 === LOAD && a.term5001 === 'HOLDS', `at now + 5001 ${LOAD}, and the change is seen; got ${show([a.at5001, a.term5001])}`);
  assert(a.afterInvalidate === LOAD, `after invalidate() the next runs ${LOAD}; got ${a.afterInvalidate}`);
  assert(a.together === LOAD, `two calls started together run ${LOAD} statements in all; got ${a.together}`);
  assert(a.getters === 0, `the getters run no statement; got ${a.getters}`);
  assert(a.rejected === 'the graph is gone' && a.termAfterFail === 'HOLDS', `a read that throws rejects with its error, and the answers stay; got ${show([a.rejected, a.termAfterFail])}`);
});

test('IF13b [AC5; Decision 6; review round 1, finding 5]: now as a function, exactly 5,000 ms, a clock set back, a load after a failed one, and invalidate() during a load', () => {
  const st = emptyState();
  H.seedFirmware(st);
  const a = inChild(new Function('ctx', `
    return (async () => {
      const R = ctx.R;
      const t = 1000000;
      const out = {};
      const setTerm = (alias) => {
        const e = ctx.state.nodes.find((n) => n.props.uuid && n.props.uuid.endsWith(':class_thread_termination'));
        const tag = ctx.state.nodes.find((n) => n.eid === ctx.state.rels.find((x) => x.from === e.eid && x.type === 'HAS_TAG').to);
        const j = JSON.parse(tag.props.value); j.relationshipType.alias = alias; tag.props.value = JSON.stringify(j);
      };
      let c = ctx.count();
      await R.ensure(ctx.read, { now: () => t }); out.fnFirst = ctx.count() - c; c = ctx.count();
      await R.ensure(ctx.read, { now: () => t + 5000 }); out.fnAt5000 = ctx.count() - c; c = ctx.count();
      await R.ensure(ctx.read, { now: () => t + 5001 }); out.fnAt5001 = ctx.count() - c; c = ctx.count();
      await R.ensure(ctx.read, { now: t + 5001 - 10 }); out.setBack = ctx.count() - c; c = ctx.count();
      ctx.fail = new Error('the graph is gone');
      try { await R.ensure(ctx.read, { now: t + 60000 }); out.failed = null; } catch (err) { out.failed = err.message; }
      ctx.fail = null;
      c = ctx.count();
      try { await R.ensure(ctx.read, { now: t + 60001 }); out.recovered = ctx.count() - c; } catch (err) { out.recovered = err.message; }
      // A load starts (its reads run as it starts), then the graph changes and invalidate() is called before it ends.
      R.invalidate();
      const first = R.ensure(ctx.read, { now: t + 60002 });
      setTerm('HOLDS');
      R.invalidate();
      await R.ensure(ctx.read, { now: t + 60002 });
      out.afterInvalidateDuringLoad = R.rel().TERM;
      await first;
      return out;
    })();`), { state: st });
  assert(a.fnFirst === LOAD && a.fnAt5000 === 0 && a.fnAt5001 === LOAD, `now as a function: ${LOAD}, then none at exactly 5,000 ms, then ${LOAD} after; got ${show([a.fnFirst, a.fnAt5000, a.fnAt5001])}`);
  assert(a.setBack === LOAD, `a clock set back is a stale snapshot: ${LOAD} statements; got ${a.setBack}`);
  assert(a.failed === 'the graph is gone' && a.recovered === LOAD, `after a failed load the next ensure loads; got ${show([a.failed, a.recovered])}`);
  assert(a.afterInvalidateDuringLoad === 'HOLDS', `an ensure after invalidate() during a load answers the graph as it is now; got ${show(a.afterInvalidateDuringLoad)}`);
});

// ── the current list, whichever process wrote it (ADR graph-operations-first-slice/0080, Amendment 1) ──

/** In the child: the graph's list as another process writes it, naming `more` besides, or none; and what a load says. */
const LIST_TOOLS = `
  const R = ctx.R;
  const t = 1000000;
  const list = () => ctx.state.nodes.find((n) => n.props.uuid && n.props.uuid.endsWith(':installed-firmware'));
  const tagOf = (n) => ctx.state.nodes.find((x) => x.eid === ctx.state.rels.find((r) => r.from === n.eid && r.type === 'HAS_TAG').to);
  const another = '39998:' + 'ee'.repeat(32) + ':named-by-the-new-list';
  const install = (at) => {
    const n = list();
    const j = JSON.parse(tagOf(n).props.value);
    j.graph.nodes.push({ slug: another, uuid: another, name: another });
    tagOf(n).props.value = JSON.stringify(j);
    n.props.installed = JSON.stringify({ version: '1.0.0', at });
  };
  const uninstall = () => {
    const n = list(); const tag = tagOf(n);
    ctx.state.rels = ctx.state.rels.filter((r) => ![r.from, r.to].some((e) => e === n.eid || e === tag.eid));
    ctx.state.nodes = ctx.state.nodes.filter((x) => x !== n && x !== tag);
  };
  const ran = async (opts, read) => { const c = ctx.count(); await R.ensure(read || ctx.read, opts); return ctx.count() - c; };
  const out = {};`;
const withList = () => {
  const st = emptyState();
  H.seedFirmware(st, { list: { version: '1.0.0', at: '2026-12-01T00:00:00.000Z' } });
  return st;
};
const listChild = (body, spec) => inChild(new Function('ctx', `return (async () => { ${LIST_TOOLS} ${body} return out; })();`), spec);
// With a list, F4 isn't run.
const LISTED_LOAD = 3;

test('IF15 [0080 Amendment 1]: asked for the current list, a young snapshot answers after one read of the stamp while the list is the same, and a new list is loaded at once; the plain call keeps five seconds', () => {
  const a = listChild(`
    out.first = await ran({ now: t, current: true });
    out.same = await ran({ now: t, current: true });
    install('2026-12-02T00:00:00.000Z');
    out.plain = await ran({ now: t });
    out.plainNames = R.isFirmwareNode(another);
    out.asked = await ran({ now: t, current: true });
    out.askedNames = R.isFirmwareNode(another);
    out.after = await ran({ now: t, current: true });
    out.old = await ran({ now: t + 5001, current: true });`, { state: withList() });
  assert(a.first === LISTED_LOAD && a.same === 1, `a load, then the stamp alone; got ${show([a.first, a.same])}`);
  assert(a.plain === 0 && a.plainNames === false, `the plain call reads nothing within five seconds; got ${show([a.plain, a.plainNames])}`);
  assert(a.asked === 1 + LISTED_LOAD && a.askedNames === true, `a call for the current list reads the stamp and loads the new list; got ${show([a.asked, a.askedNames])}`);
  assert(a.after === 1, `then the stamp alone again; got ${a.after}`);
  assert(a.old === LISTED_LOAD, `a snapshot over five seconds old is loaded with no read of the stamp; got ${a.old}`);
});

test('IF16 [0080 Amendment 1]: a list that appears, one that goes, and firmware put into an empty graph are each seen by the next call for the current list', () => {
  const a = listChild(`
    const kept = JSON.parse(JSON.stringify(ctx.state));
    uninstall();
    await R.ensure(ctx.read, { now: t, current: true }); out.none = R.firmwareState();
    ctx.state = kept;
    await R.ensure(ctx.read, { now: t, current: true }); out.appeared = R.firmwareState();
    uninstall();
    await R.ensure(ctx.read, { now: t, current: true }); out.gone = R.firmwareState();
    const unlisted = ctx.state;
    ctx.state = { ...unlisted, nodes: [], rels: [] };
    R.invalidate();
    await R.ensure(ctx.read, { now: t, current: true }); out.empty = R.firmwareState();
    ctx.state = unlisted;
    await R.ensure(ctx.read, { now: t, current: true }); out.restored = R.firmwareState();`, { state: withList() });
  assert(JSON.stringify(a) === JSON.stringify({ none: 'unlisted', appeared: 'listed', gone: 'unlisted', empty: 'none', restored: 'unlisted' }), `each state is the graph's; got ${show(a)}`);
});

test('IF17 [0080 Amendment 1]: a call for the current list that waited on a load begun before the list was written answers the new list, whether that load ends well or fails', () => {
  for (const fails of [false, true]) {
    const a = listChild(`
      let open; const gate = new Promise((resolve) => { open = resolve; });
      // This load has read the older list, and waits before the rest.
      let n = 0;
      const held = async (cypher, params) => {
        const rows = await ctx.read(cypher, params);
        n += 1;
        if (n === 1) { await gate; if (${fails}) throw new Error('the graph went away'); }
        return rows;
      };
      const first = R.ensure(held, { now: t, current: true }).catch((e) => { out.first = e.message; });
      await new Promise((resolve) => setImmediate(resolve));
      install('2026-12-02T00:00:00.000Z');
      const second = R.ensure(ctx.read, { now: t, current: true });
      open();
      await first; await second;
      out.names = R.isFirmwareNode(another);`, { state: withList() });
    assert(a.names === true, `the load ${fails ? 'fails' : 'ends well'}: the second call answers the new list; got ${show(a)}`);
    assert(!fails || a.first === 'the graph went away', `the load that fails rejects the call that made it; got ${show(a.first)}`);
  }
});

test('IF18 [0080 Amendment 1]: a list written while a load runs is loaded by the next call for the current list, whichever of the load\'s reads it came between', () => {
  for (let k = 1; k <= LISTED_LOAD; k += 1) {
    const a = listChild(`
      let n = 0;
      const between = async (cypher, params) => {
        const rows = JSON.parse(JSON.stringify(await ctx.read(cypher, params)));
        n += 1;
        if (n === ${k}) {
          install('2026-12-02T00:00:00.000Z');
          const e = ctx.state.nodes.find((x) => x.props.uuid && x.props.uuid.endsWith(':class_thread_termination'));
          const j = JSON.parse(tagOf(e).props.value); j.relationshipType.alias = 'HOLDS'; tagOf(e).props.value = JSON.stringify(j);
        }
        return rows;
      };
      await R.ensure(between, { now: t, current: true });
      await R.ensure(ctx.read, { now: t, current: true });
      out.names = R.isFirmwareNode(another);
      out.term = R.rel().TERM;`, { state: withList() });
    assert(a.names === true && a.term === 'HOLDS', `written after read ${k}: the list and the types are the new install's; got ${show(a)}`);
  }
});

test('IF19 [0080 Amendment 1]: a stamp that can\'t be read never counts as the same list; calls made together share one load; with no assistant key nothing is read', () => {
  const a = listChild(`
    await R.ensure(ctx.read, { now: t, current: true });
    install('2026-12-02T00:00:00.000Z');
    let once = true;
    const failsOnce = async (cypher, params) => { if (once) { once = false; throw new Error('one read failed'); } return ctx.read(cypher, params); };
    await R.ensure(failsOnce, { now: t, current: true }); out.names = R.isFirmwareNode(another);
    ctx.fail = new Error('the graph is gone');
    try { await R.ensure(ctx.read, { now: t, current: true }); out.rejected = null; } catch (e) { out.rejected = e.message; }
    out.problem = R.problems().some((p) => p.code === 'load-failed');
    ctx.fail = null;
    out.recovered = await ran({ now: t, current: true });
    out.over = !R.problems().some((p) => p.code === 'load-failed');
    ctx.state = { ...ctx.state, nodes: [], rels: [] };
    R.invalidate();
    const c = ctx.count();
    await Promise.all([1, 2, 3, 4].map(() => R.ensure(ctx.read, { now: t, current: true })));
    out.together = ctx.count() - c;`, { state: withList() });
  assert(a.names === true, `after one failed read of the stamp the new list is loaded; got ${show(a)}`);
  assert(a.rejected === 'the graph is gone' && a.problem, `over a graph that doesn't answer the call rejects, and problems() holds load-failed; got ${show(a)}`);
  assert(a.recovered === 1 && a.over, `once the graph answers with the same list, the next call reads the stamp and load-failed goes; got ${show([a.recovered, a.over])}`);
  assert(a.together <= 2 * LOAD, `four calls together make at most two loads; got ${a.together} statements`);
  const none = listChild(`await ran({ now: t, current: true }); out.again = await ran({ now: t, current: true });`, { state: withList(), env: { TA_PUBKEY: null } });
  assert(none.again === 0, `with no assistant key no statement runs; got ${none.again}`);
});

test('IF20 [0080 Amendment 1]: a snapshot taken with no assistant key never answers a call for the current list once there is one', () => {
  const state = withList();
  // Firmware with no list, so no stamp is there to differ.
  const a = listChild(`
    uninstall();
    const key = process.env.TA_PUBKEY;
    delete process.env.TA_PUBKEY;
    out.none = await ran({ now: t, current: true });
    process.env.TA_PUBKEY = key;
    out.appeared = await ran({ now: t, current: true }); out.state = R.firmwareState();`, { state });
  assert(a.none === 0, `with no assistant key nothing is read; got ${a.none}`);
  assert(a.appeared === LOAD && a.state === 'unlisted', `once there is a key, the next call loads, with no read of a stamp first; got ${show(a)}`);
});

test('IF21 [0080 Amendment 1]: invalidate() called while the stamp is read makes that call load, though the stamp is the same', () => {
  const a = listChild(`
    await R.ensure(ctx.read, { now: t, current: true });
    let n = 0;
    const changed = async (cypher, params) => {
      const rows = await ctx.read(cypher, params);
      n += 1;
      if (n === 1) {
        const e = ctx.state.nodes.find((x) => x.props.uuid && x.props.uuid.endsWith(':class_thread_termination'));
        const j = JSON.parse(tagOf(e).props.value); j.relationshipType.alias = 'HOLDS'; tagOf(e).props.value = JSON.stringify(j);
        R.invalidate();
      }
      return rows;
    };
    out.statements = await ran({ now: t, current: true }, changed);
    out.term = R.rel().TERM;`, { state: withList() });
  assert(a.statements === 1 + LISTED_LOAD && a.term === 'HOLDS', `the stamp, then a load that reads the change; got ${show(a)}`);
});

// ── no firmware file is read ──

test('IF14 [AC1; Decision 1]: with an empty firmware folder, the reader loads and answers without the files module or anything under src/firmware/', () => {
  const { st } = listedState();
  const empty = tmp('installed-firmware-empty-');
  const a = inChild(new Function('ctx', `
    const answers = ${ANSWERS};
    return (async () => {
      await ctx.R.ensure(ctx.read, { now: 1 });
      const out = answers(ctx.R);
      out.names = ['CLASS_THREAD_INITIATION', 'HAS_TAG'].map((s) => ctx.R.relName(s));
      out.address = ctx.R.conceptAddress('graph');
      ctx.R.invalidate();
      out.cache = Object.keys(require.cache);
      return out;
    })();`), { state: st, env: { TAPESTRY_FIRMWARE_DIR: empty } });
  assert(a.installed.source === 'seed-firmware' && a.address === `39998:${TA}:graph`, `it answered; got ${show({ source: a.installed.source, address: a.address })}`);
  const files = a.cache.filter((k) => k.endsWith(path.join('src', 'api', 'normalize', 'firmware.js')));
  const firmware = a.cache.filter((k) => k.startsWith(path.join(ROOT, 'src', 'firmware') + path.sep));
  assert(files.length === 0 && firmware.length === 0, `no module of the files was loaded; got ${show([...files, ...firmware])}`);
  const source = fs.readFileSync(MODULE, 'utf8');
  assert(!source.includes('normalize/firmware') && !source.includes('firmware/active'), 'its source names neither normalize/firmware nor firmware/active');
});

// ── the helper ──

test('IH1 [AC8; Decision 10]: the helper leaves seventeen headers, seventeen supersets, fourteen elements and, with list, the installed graph; it reuses a header the state holds; it names neither folder', () => {
  const st = emptyState();
  const seeded = H.seedFirmware(st, { list: { version: '1.0.0' } });
  const live = st.nodes.filter((n) => !n.labels.includes('NostrEventTag'));
  const headers = live.filter((n) => n.labels.includes('ConceptHeader'));
  const supersets = live.filter((n) => n.labels.includes('Superset'));
  const holder = supersets.find((n) => n.props.uuid === `39999:${TA}:relationship-type-superset`);
  const elements = st.rels.filter((r) => r.type === 'HAS_ELEMENT' && r.from === holder.eid).map((r) => st.nodes.find((n) => n.eid === r.to));
  assert(headers.length === 17 && supersets.length === 17 && elements.length === 14, `seventeen headers, seventeen supersets and fourteen elements; got ${[headers.length, supersets.length, elements.length]}`);
  for (const e of elements) {
    const tag = st.nodes.find((n) => n.eid === st.rels.find((r) => r.from === e.eid && r.type === 'HAS_TAG').to);
    const rt = JSON.parse(tag.props.value).relationshipType;
    const row = H.TYPES.find((t) => t.slug === rt.slug);
    assert(row && row.alias === rt.alias && row.category === rt.category, `${e.props.uuid}'s JSON parses to its TYPES row; got ${show(rt)}`);
  }
  assert(live.filter((n) => n.props.uuid === seeded.installedAddress).length === 1 && seeded.installedAddress === `39999:${TA}:installed-firmware`, 'with list, one node at 39999:<TA>:installed-firmware');
  const g = S.seedGraph().state;
  H.seedFirmware(g);
  assert(g.nodes.filter((n) => n.props.uuid === S.HANDLE).length === 1, 'a state that holds 39998:<TA>:relationship-type gains no second header');
  const source = fs.readFileSync(HELPER, 'utf8');
  assert(!source.includes('firmware/') && !source.includes('src/'), "the helper's source names neither firmware/ nor src/");
});

test('IH2 [AC2, AC8; Decision 10]: the helper\'s tables equal the reader\'s KERNEL and, while firmware/active exists, its files', () => {
  const k = inChild(new Function('ctx', 'const K = ctx.R.KERNEL; const types = Array.isArray(K.types) ? K.types : Object.values(K.types); return { types: types.map((t) => ({ slug: t.slug, alias: t.alias, category: t.category })), slugs: K.slugs };'));
  const key = (t) => `${t.slug}|${t.alias}|${t.category}`;
  assert(sameList(k.types.map(key), H.TYPES.map(key)), `TYPES equals KERNEL's types; got ${show(k.types)}`);
  assert(sameList(k.slugs, H.SLUGS), `SLUGS equals KERNEL's slugs; got ${show(k.slugs)}`);
  if (!fs.existsSync(ACTIVE)) return 'skip';
  // Deleted when the firmware's folder leaves the repo (ADR Decision 10).
  const dir = path.join(ACTIVE, 'concepts/relationship-type/elements');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).relationshipType);
  assert(sameList(files.map(key), H.TYPES.map(key)), `TYPES equals the relationship-type element files; got ${show(files.map(key))}`);
  const manifest = JSON.parse(fs.readFileSync(path.join(ACTIVE, 'manifest.json'), 'utf8'));
  const concepts = new Set(manifest.concepts.map((c) => c.slug));
  assert(H.SLUGS.every((x) => concepts.has(x)), `every slug of SLUGS is a concept of the manifest; missing ${show(H.SLUGS.filter((x) => !concepts.has(x)))}`);
});

test('IH3 [AC8; Decision 10]: _concepts.js\'s supersetsOf, _rho.js and _seed.js\'s seeded each accept the helper\'s graph', () => {
  const st = emptyState();
  H.seedFirmware(st, { list: { version: '7.7.7' } });
  const a = inChild(new Function('ctx', 'args', `
    return (async () => {
      const K = ctx.req('src/operations/catalog/graph/_concepts.js');
      const sup = await K.supersetsOf(ctx.read, args);
      const rho = ctx.req('src/operations/brain-rules/_rho.js');
      const d = await rho.declared(ctx.read, rho.handle());
      const seeded = await ctx.req('src/operations/catalog/lifecycle/_seed.js').seeded(ctx.read, ctx.TA);
      return { supersets: Object.keys(sup).filter((k) => typeof sup[k] === 'string').length, found: d.found, aliases: [...d.aliases], unreadable: d.unreadable, version: seeded && seeded.version };
    })();`), { state: st, args: [...H.SLUGS], reader: false });
  assert(a.supersets === 17, `supersetsOf finds each of the seventeen concepts' supersets; got ${a.supersets}`);
  assert(a.found && a.aliases.length === 14 && !a.unreadable, `_rho.js reads fourteen relationship types; got ${show(a)}`);
  assert(a.version === '7.7.7', `seeded answers the version; got ${show(a.version)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
