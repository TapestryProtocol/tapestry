'use strict';
/**
 * graph list-misfits: one schema judge for each call — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/91-one-schema-judge-a-call.md (AC1–AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0091-one-schema-judge-a-call.md (Decisions 1–5)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/91-one-schema-judge-a-call.test-plan.md
 *
 * Stack-free. Each run is a child process over test/helpers/graphFake.js's reader, as list-misfits-whole-graph.test.js's
 * LW8 run is, with a `read` that logs three kinds of statement before passing it on:
 *   a schema read  holds (js:JSONSchema) and jt.value AS json (_schemas.js's schemaOf), by params.key, marked by
 *                  where it falls in its chunk: judging between the chunk's JSON read and its first fields read, which
 *                  is where rule 7 runs; else other (the walk's sorting, after the chunk's page read, or unsort, after
 *                  rule 10's fields reads);
 *   a fields read  starts as _enumerations.js's FIELDS does, by params.concept;
 *   a JSON read    starts UNWIND $keys AS key and holds n.tapestryOwnSections AS own, one for each chunk.
 * Sch.judge is replaced by one that calls the real one and keeps the distinct judges it answers. Chunks are made small
 * with the walks' own bounds, two nodes a read.
 *
 * SEED is test/helpers/wholeMisfitsGraph.js's; ENUM is test/helpers/enumerationGraph.js's linked seed, where bot has
 * enumerated fields; CHANGE is SEED with a read that changes the state at a chosen JSON read, as LW29's run does.
 *
 *   OJ1  with no concept, a usable concept's schema is read twice a call, once to sort it and once to judge it
 *   OJ2  with no concept, a concept's enumerated fields are read once a call
 *   OJ3  with no concept, Sch.judge answers two judges a call: the sorting's and the judging's
 *   OJ4  with a concept, its schema and its fields are read once a call, and one judge answered
 *   OJ5  nothing is kept between calls: each call reads again, and a schema changed between passes is judged as changed
 *   OJ6  judgePairs(read, pairs) shares nothing between two calls, even over a read Sch.sharing made
 *   OJ7  one chunk or many, a page a node or a page of 200: the same answers
 *   OJ8  every pair the walk judged is judged alone as the walk judged it
 *   OJ9  a schema changed in the middle of a named concept's call: the call judges by the first, the next by the new
 *   OJ10 a schema broken at the first JSON read of a call with no concept: LW29's answers, and no more reads of it
 *   OJ11 a judge keeps no read that threw
 *   OJ12 graph describe-node reads each listed concept's schema and fields once a call, as before
 *   OJ13 Sch.sharing and Sch.judge: one judge for the function sharing made, a new one for any other read
 *   OJ14 enumeratedFieldsOf over a shared read reads once; both rules answer over it as over a plain read
 *   OJ15 no rule names sharing or sharedOf, each rule's violations takes two arguments, and only _misfits.js calls
 *        sharing
 *   OJ16 the walks' stops, and one judge a call that stops early and carries on
 *   OJ17 a concept's enumerated fields changed in the middle of a call: the call keeps the fields it read, the next
 *        call reads the new ones
 *   OJ18 a named concept's walk is refused no-schema when its chunk's first row has no JSON and the rest are judged
 *   OJ19 with no concept, over SPARE (ENUM with values at bot.spare, which firmware's form of link enumerates from
 *        person's superset), bot's firmware-form fields are read once a call and person, the source, once a call
 *        (story graph-operations-first-slice #123, AC9)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const WM = require('../../helpers/wholeMisfitsGraph');
const EG = require('../../helpers/enumerationGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-misfits, one schema judge a call');

const RULES = path.join(ROOT, 'src/operations/rules');
const TWO = { read: 2, items: 20000, ms: 1e9 };
const ONE = { read: 500, items: 20000, ms: 1e9 };

// ── reading a run's log ──
/** { key: count } of one kind of read in a log; `how` keeps only schema reads marked judging or other. */
function tally(log, kind, how = null) {
  const m = {};
  for (const [k, key, h] of log) if (k === kind && (how === null || h === how)) m[key] = (m[key] || 0) + 1;
  return m;
}
const jsonReads = (log) => log.filter(([k]) => k === 'json').length;
const keysOf = (xs) => xs.map((e) => e.tapestryKey);
const mentions = (x, word) => JSON.stringify(x).includes(word);

// ── the child ──
/**
 * Runs `body` in a child over a copy of the state file `from`, with the run's environment → what the body put in out.
 * The prelude gives it: G, R, Sch, E, W, A; st, the state, and read, the logging reader over it; log; part(name, f),
 * which keeps f's answer or its throw under out[name]; watch(f) → { value, log, judges }; passAll and passOne, which
 * follow a walk's cursors to its end → [{ answer, log, judges }], one entry a call.
 */
function childRun(prefix, from, body) {
  const dir = tmp(prefix);
  const file = path.join(dir, 'graph.json');
  fs.copyFileSync(from, file);
  const outFile = path.join(dir, 'out.json');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const FILE = ${JSON.stringify(file)};
const out = {};
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(FILE));
    const R = require(ROOT + '/src/operations/reads.js');
    const Sch = require(ROOT + '/src/operations/catalog/graph/_schemas.js');
    const E = require(ROOT + '/src/operations/catalog/graph/_enumerations.js');
    const W = require(ROOT + '/src/operations/catalog/graph/_misfits.js');
    const A = require(ROOT + '/src/operations/catalog/graph/_allMisfits.js');
    const isSchemaRead = (c) => c.includes('(js:JSONSchema)') && c.includes('jt.value AS json');
    const isFieldsRead = (c) => c.startsWith('MATCH (h:TapestryNode {tapestryKey: $concept})') && c.includes('(pp:Property|JSONSchema)') && c.includes('AS superset');
    const isJsonRead = (c) => c.startsWith('UNWIND $keys AS key') && c.includes('n.tapestryOwnSections AS own');
    const isPageRead = (c) => c.includes('ORDER BY tapestryKey');
    const log = [];
    // Where the walk is in its chunk: sort after the page read, judge after the JSON read (rule 7 runs there), after
    // once rule 10 has read fields (unsort's reads come then).
    let phase = 'sort';
    const logging = (raw) => async (cypher, params) => {
      const c = String(cypher);
      if (isSchemaRead(c)) log.push(['schema', params && params.key, phase === 'judge' ? 'judging' : 'other']);
      else if (isFieldsRead(c)) { log.push(['fields', params && params.concept]); phase = 'after'; }
      else if (isJsonRead(c)) { log.push(['json']); phase = 'judge'; }
      else if (isPageRead(c)) phase = 'sort';
      return raw(cypher, params);
    };
    let st = G.readState(FILE);
    let read = logging(G.readerOver(st));
    // The operations route loads the installed-firmware reader before a call (story 110); a direct call loads it here.
    await require(ROOT + '/src/lib/installedFirmware').ensure(G.readerOver(st)).catch(() => {});
    const realJudge = Sch.judge;
    let judges = new Set();
    Sch.judge = (r) => { const j = realJudge(r); judges.add(j); return j; };
    const part = async (name, f) => {
      try { out[name] = { value: await f() }; } catch (e) { out[name] = { threw: true, code: e && e.code, message: String(e && e.message), stack: e && e.code ? undefined : String(e && e.stack).slice(0, 1500) }; }
    };
    const watch = async (f) => { log.length = 0; judges = new Set(); const value = await f(); return { value, log: log.slice(), judges: judges.size }; };
    const shapeAll = (r) => ({ page: r.page, firmwarePage: r.firmwarePage, counts: r.counts, firmwareCounts: r.firmwareCounts, conceptsNotJudged: r.conceptsNotJudged, conceptsNotJudgedMore: r.conceptsNotJudgedMore, stopped: r.stopped, next: r.next });
    const shapeOne = (r) => ({ page: r.page, judged: r.judged, misfits: r.misfits, notJudged: r.notJudged, stopped: r.stopped, next: r.next });
    const follow = async (call, shape, calls = 400) => {
      const got = [];
      let from = null;
      for (let i = 0; i < calls; i++) {
        const c = await watch(() => call(from));
        got.push({ answer: shape(c.value), log: c.log, judges: c.judges });
        if (!c.value.next) break;
        from = c.value.next;
      }
      return got;
    };
    const passAll = async (r, pov, { limit = 200, bounds, now, calls } = {}) => follow((from) => A.walkAll(r, { pov, limit, from }, { bounds, ...(now ? { now } : {}) }), shapeAll, calls);
    const passOne = async (r, pov, concept, { limit = 200, bounds, now, calls } = {}) => follow((from) => W.walk(r, { concept, pov, limit, from }, { bounds, ...(now ? { now } : {}) }), shapeOne, calls);
    const pov = await R.resolvePov(read, 'owner');
    // The body runs in a function of its own, so a return in it still writes what it found.
    await (async () => {
    ${body}
    })();
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 300000, maxBuffer: 256 * 1024 * 1024 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
  assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
  return out;
}

/** A part of a child's answer, asserted answered. */
function got(out, name) {
  const p = out[name];
  assert(p && !p.threw, `${name}: the run answers; got ${show(p).slice(0, 900)}`);
  return p.value;
}

// ── SEED ──
let SEED = null;
function seedRun() {
  if (SEED) return SEED;
  SEED = (async () => {
    const seed = await WM.seedWholeMisfits();
    const file = seed.file(tmp('oj-seed-'));
    return { file, k: seed.keys };
  })();
  return SEED;
}

/** The SEED child: OJ1, OJ3 to OJ8, OJ11 to OJ13, OJ16. */
let SEED_CHILD = null;
function seedChild() {
  if (SEED_CHILD) return SEED_CHILD;
  SEED_CHILD = (async () => {
    const { file, k } = await seedRun();
    return childRun('oj-seed-run-', file, `
    const k = ${JSON.stringify(k)};
    // OJ1, OJ3: the walk with no concept, two nodes a read.
    await part('all2', () => passAll(read, pov, { bounds: ${JSON.stringify(TWO)} }));
    // OJ4: the walk of gadget, two nodes a read.
    await part('gadget2', () => passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} }));
    // OJ5: two calls each, the second from the first's next.
    await part('allSplit', () => passAll(read, pov, { bounds: { read: 2, items: 8, ms: 1e9 }, calls: 2 }));
    await part('gadgetSplit', () => passOne(read, pov, k.gadget, { bounds: { read: 2, items: 4, ms: 1e9 }, calls: 2 }));
    // OJ6: judgePairs twice with one read, then twice with a read Sch.sharing made.
    const pairs = [k.both, k.scrollGadget, k.fwMisfitA].map((key) => ({ row: { tapestryKey: key }, concept: k.gadget }));
    await part('twice', async () => [await watch(() => W.judgePairs(read, pairs)), await watch(() => W.judgePairs(read, pairs))].map((x) => ({ log: x.log, value: x.value })));
    await part('twiceShared', async () => {
      const s = Sch.sharing(read);
      return [await watch(() => W.judgePairs(s, pairs)), await watch(() => W.judgePairs(s, pairs))].map((x) => ({ log: x.log, value: x.value }));
    });
    // OJ7: one chunk against chunks of two, and a page a node.
    await part('all1', () => passAll(read, pov, { bounds: ${JSON.stringify(ONE)} }));
    await part('allPages', () => passAll(read, pov, { limit: 1, bounds: ${JSON.stringify(TWO)} }));
    await part('gadget1', () => passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(ONE)} }));
    await part('gadgetPages', () => passOne(read, pov, k.gadget, { limit: 1, bounds: ${JSON.stringify(TWO)} }));
    // OJ8: every pair the one-chunk walk judged, judged again alone.
    await part('alone', async () => {
      const realCJ = W.callJudge;
      const realJP = W.judgePairs;
      const caught = [];
      if (typeof realCJ === 'function') W.callJudge = (r) => { const j = realCJ(r); return { ...j, judgePairs: async (p) => { const a = await j.judgePairs(p); caught.push(...a); return a; } }; };
      W.judgePairs = async (r, p) => { const a = await realJP(r, p); caught.push(...a); return a; };
      try { await A.walkAll(read, { pov, limit: 200, from: null }, { bounds: ${JSON.stringify(ONE)} }); } finally { W.callJudge = realCJ; W.judgePairs = realJP; }
      const fact = (e) => ({ keptIn: e.keptIn, outcome: e.outcome, findings: e.findings, problem: e.problem });
      const all = [];
      for (const e of caught) {
        if (e.gone) continue;
        const [one] = await realJP(read, [{ row: e.row, concept: e.concept }]);
        all.push({ key: e.row.tapestryKey, concept: e.concept, walk: fact(e), alone: fact(one) });
      }
      const walked = await W.walk(read, { concept: k.gadget, pov, limit: 200, from: null }, { bounds: ${JSON.stringify(ONE)} });
      const one = [];
      for (const e of walked.page) {
        const [x] = await realJP(read, [{ row: { tapestryKey: e.tapestryKey }, concept: k.gadget }]);
        one.push({ key: e.tapestryKey, walk: fact(e), alone: fact(x) });
      }
      return { all, one };
    });
    // OJ11: a read that throws once, at a schema read or at a fields read.
    for (const kind of ['schema', 'fields']) {
      await part('flaky-' + kind, async () => {
        const isIt = kind === 'schema' ? isSchemaRead : isFieldsRead;
        let left = 1;
        const flaky = (c, p) => { if (isIt(String(c)) && left-- > 0) return Promise.reject(new Error('oj11 the ' + kind + ' read failed')); return read(c, p); };
        const j = W.callJudge(flaky);
        let first = null;
        try { await j.judgePairs(pairs); first = 'answered'; } catch (e) { first = String(e && e.message); }
        const second = await j.judgePairs(pairs);
        return { first, second, plain: await W.judgePairs(read, pairs) };
      });
    }
    // OJ12: graph describe-node on both, twice.
    await part('describe', async () => {
      const g = require(ROOT + '/src/operations/graph.js');
      const fakeRead = g.read;
      g.read = logging(fakeRead);
      try {
        const D = require(ROOT + '/src/operations/catalog/graph/describe-node.js');
        const a = await watch(() => D.run({ node: k.both }));
        const b = await watch(() => D.run({ node: k.both }));
        return [a, b].map((x) => ({ log: x.log, concepts: (x.value.concepts || []).map((c) => c.tapestryKey) }));
      } finally { g.read = fakeRead; }
    });
    // OJ13: Sch.sharing and Sch.judge, the real one.
    await part('sharing', async () => {
      const s1 = Sch.sharing(read);
      const s2 = Sch.sharing(read);
      const statements = [
        ['MATCH (h:TapestryNode {tapestryKey: $key}) WHERE h:ConceptHeader OR h:ListHeader RETURN h.name AS name', { key: k.gadget }],
        ['MATCH (h:TapestryNode {tapestryKey: $key}) WHERE h:ConceptHeader OR h:ListHeader RETURN h.name AS name', { key: k.beagle }],
      ];
      const same = [];
      for (const [c, p] of statements) same.push(JSON.stringify(await s1(c, p)) === JSON.stringify(await read(c, p)) && JSON.stringify(await read(c, p)) !== '[]');
      return {
        plainNew: realJudge(read) !== realJudge(read),
        sharedOne: realJudge(s1) === realJudge(s1),
        ownJudge: realJudge(s2) !== realJudge(s1) && s2 !== s1,
        sharedOfPlain: Sch.sharedOf(read),
        sharedOfShared: !!Sch.sharedOf(s1),
        same,
      };
    });
    // OJ16: the stops, with small bounds, and carrying on.
    await part('allItems', () => passAll(read, pov, { bounds: { read: 2, items: 3, ms: 1e9 } }));
    await part('gadgetItems', () => passOne(read, pov, k.gadget, { bounds: { read: 2, items: 3, ms: 1e9 } }));
    let t = 0;
    await part('allTime', () => passAll(read, pov, { bounds: { read: 2, items: 1e9, ms: 3000 }, now: () => (t += 1000), calls: 1 }));
    let u = 0;
    await part('gadgetTime', () => passOne(read, pov, k.gadget, { bounds: { read: 2, items: 1e9, ms: 3000 }, now: () => (u += 1000), calls: 1 }));
    `);
  })();
  return SEED_CHILD;
}

// ── ENUM ──
let ENUM_CHILD = null;
function enumChild() {
  if (ENUM_CHILD) return ENUM_CHILD;
  ENUM_CHILD = (async () => {
    const ctx = await EG.prepareLinked('oj-enumerated');
    const json = (key) => {
      const s = S.readState(ctx.file);
      const n = s.nodes.find((x) => x.props.tapestryKey === key);
      const tag = s.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => s.nodes.find((x) => x.eid === r.to)).find((x) => x && x.props.type === 'json');
      return JSON.parse(tag.props.value);
    };
    // Four of bot's elements, which rule 10 finds fault with, and an empty JSON, which lacks what bot's schema requires.
    const items = [...['grokOne', 'grokTwo', 'grokFour', 'grokFive'].map((id) => ({ concept: ctx.c.bot, json: json(ctx.el[id]) })), { concept: ctx.c.bot, json: {} }];
    const out = childRun('oj-enum-run-', ctx.file, `
    const bot = ${JSON.stringify(ctx.c.bot)};
    const items = ${JSON.stringify(items)};
    // OJ2, OJ7: the walk with no concept, two nodes a read, one chunk, a page a node.
    await part('all2', () => passAll(read, pov, { bounds: ${JSON.stringify(TWO)} }));
    await part('all1', () => passAll(read, pov, { bounds: ${JSON.stringify(ONE)} }));
    await part('allPages', () => passAll(read, pov, { limit: 1, bounds: ${JSON.stringify(TWO)} }));
    // OJ4, OJ7: the walk of bot.
    await part('bot2', () => passOne(read, pov, bot, { bounds: ${JSON.stringify(TWO)} }));
    await part('bot1', () => passOne(read, pov, bot, { bounds: ${JSON.stringify(ONE)} }));
    await part('botPages', () => passOne(read, pov, bot, { limit: 1, bounds: ${JSON.stringify(TWO)} }));
    // OJ14: enumeratedFieldsOf and both rules over a plain read and over a shared one.
    await part('fields', async () => {
      const plain = await watch(async () => [await E.enumeratedFieldsOf(read, bot), await E.enumeratedFieldsOf(read, bot)]);
      const s = Sch.sharing(read);
      const shared = await watch(async () => [await E.enumeratedFieldsOf(s, bot), await E.enumeratedFieldsOf(s, bot)]);
      return { plain: { log: plain.log, value: plain.value }, shared: { log: shared.log, value: shared.value } };
    });
    await part('rules', async () => {
      const { findRule } = require(ROOT + '/src/operations/rules');
      const seven = findRule('element-fits-schema');
      const ten = findRule('enumerated-value-allowed');
      const items7 = items.map((i) => ({ ...i, record: [] }));
      const plain = { seven: await seven.violations(items7, read), ten: await ten.violations(items, read) };
      const s = Sch.sharing(read);
      const shared = await watch(async () => ({
        seven: [await seven.violations(items7, s), await seven.violations(items7, s)],
        ten: [await ten.violations(items, s), await ten.violations(items, s)],
      }));
      return { plain, shared: shared.value, log: shared.log };
    });
    // OJ17, last, since it swaps the state: bot's walk with every ENUMERATES gone at its second JSON read.
    await part('midFields', async () => {
      const fresh = (n, change) => {
        st = G.readState(FILE);
        const raw = G.readerOver(st);
        let seen = 0;
        const changed = { at: null };
        read = logging(async (c, p) => {
          if (change && isJsonRead(String(c)) && ++seen === n) { change(st); changed.at = n; }
          return raw(c, p);
        });
        return changed;
      };
      fresh(0, null);
      const base = await passOne(read, pov, bot, { bounds: ${JSON.stringify(TWO)} });
      const changed = fresh(2, (s) => { s.rels = s.rels.filter((r) => r.type !== 'ENUMERATES'); });
      const during = await passOne(read, pov, bot, { bounds: ${JSON.stringify(TWO)} });
      const next = await passOne(read, pov, bot, { bounds: ${JSON.stringify(TWO)} });
      return { base, during, next, changed: changed.at };
    });
    `);
    return { out, ctx };
  })();
  return ENUM_CHILD;
}

// ── CHANGE ──
let CHANGE_CHILD = null;
function changeChild() {
  if (CHANGE_CHILD) return CHANGE_CHILD;
  CHANGE_CHILD = (async () => {
    const { file, k } = await seedRun();
    return childRun('oj-change-run-', file, `
    const k = ${JSON.stringify(k)};
    const BROKEN = ${JSON.stringify(WM.BROKEN_SCHEMA)};
    const header = (s) => s.nodes.find((n) => n.props.tapestryKey === k.gadget);
    const schemaTags = (s) => s.rels.filter((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === header(s).eid)
      .map((l) => s.rels.filter((r) => r.from === l.from && r.type === 'HAS_TAG').map((r) => s.nodes.find((n) => n.eid === r.to)).find((n) => n && n.props.type === 'json'));
    const setSchema = (s, f) => { for (const t of schemaTags(s)) { const j = JSON.parse(t.props.value); t.props.value = JSON.stringify(j.jsonSchema ? { ...j, jsonSchema: f(j.jsonSchema) } : f(j)); } };
    const needExtra = (sc) => ({ ...sc, required: [...(sc.required || []), 'ojExtra'] });
    // A fresh state, and a read that changes it at the n-th JSON read, before that read runs.
    const fresh = (n, change) => {
      st = G.readState(FILE);
      const raw = G.readerOver(st);
      let seen = 0;
      const changed = { at: null };
      read = logging(async (c, p) => {
        if (change && isJsonRead(String(c)) && ++seen === n) { change(st); changed.at = n; }
        return raw(c, p);
      });
      return changed;
    };
    // OJ5: gadget's schema given a new required field between two whole passes, each walk.
    await part('between', async () => {
      fresh(0, null);
      const allBefore = await passAll(read, pov, { bounds: ${JSON.stringify(TWO)} });
      const oneBefore = await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} });
      setSchema(st, needExtra);
      const allAfter = await passAll(read, pov, { bounds: ${JSON.stringify(TWO)} });
      const oneAfter = await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} });
      return { allBefore, oneBefore, allAfter, oneAfter };
    });
    // OJ9: a named concept's call, gadget's schema changed at its second JSON read.
    await part('midNeed', async () => {
      fresh(0, null);
      const base = await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} });
      const changed = fresh(2, (s) => setSchema(s, needExtra));
      const during = await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} });
      const next = await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} });
      return { base, during, next, changed: changed.at };
    });
    await part('midBroken', async () => {
      const changed = fresh(2, (s) => setSchema(s, () => BROKEN));
      let during;
      try { during = { value: await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} }) }; } catch (e) { during = { threw: true, code: e && e.code, message: String(e && e.message) }; }
      let next;
      try { next = { value: await passOne(read, pov, k.gadget, { bounds: ${JSON.stringify(TWO)} }) }; } catch (e) { next = { threw: true, code: e && e.code, message: String(e && e.message) }; }
      return { during, next, changed: changed.at };
    });
    // OJ10: the walk with no concept, gadget's schema broken at its first JSON read.
    await part('firstBroken', async () => {
      const changed = fresh(1, (s) => setSchema(s, () => BROKEN));
      log.length = 0;
      const r = await A.walkAll(read, { pov, limit: 200, from: null }, { bounds: ${JSON.stringify(TWO)} });
      const l = log.slice();
      return { answer: shapeAll(r), log: l, changed: changed.at };
    });
    // OJ18: gadget's walk from just before Firmware No Json, so the chunk's first row has no JSON.
    await part('noJsonFirst', async () => {
      fresh(0, null);
      const from = { after: k.fwFits, judged: 0, misfits: 0, noJson: 0, unreadable: 0 };
      const plain = shapeOne(await W.walk(read, { concept: k.gadget, pov, limit: 200, from }, { bounds: ${JSON.stringify(ONE)} }));
      setSchema(st, () => BROKEN);
      let broken;
      try { broken = { value: shapeOne(await W.walk(read, { concept: k.gadget, pov, limit: 200, from }, { bounds: ${JSON.stringify(ONE)} })) }; } catch (e) { broken = { threw: true, code: e && e.code, message: String(e && e.message) }; }
      return { plain, broken };
    });
    `);
  })();
  return CHANGE_CHILD;
}

// ── AC1 ──
test('OJ1 [AC1, Decisions 1 and 2]: with no concept, two nodes a read: each usable concept\'s schema is read twice in the call, once by the sorting and once by the judging; scroll and broken once, by the sorting', async () => {
  const { k } = await seedRun();
  const calls = got(await seedChild(), 'all2');
  assert(calls.length === 1 && calls[0].answer.stopped === null, `setup: one call walks the whole graph; got ${calls.length} calls, stopped ${show(calls.map((c) => c.answer.stopped))}`);
  const { log } = calls[0];
  assert(jsonReads(log) >= 3, `setup: the call reads in many chunks; got ${jsonReads(log)} JSON reads`);
  const all = tally(log, 'schema');
  const judging = tally(log, 'schema', 'judging');
  const other = tally(log, 'schema', 'other');
  const over = Object.keys(all).filter((c) => all[c] > 2 || (judging[c] || 0) > 1 || (other[c] || 0) > 1);
  assert(over.length === 0, `no concept's schema is read more than once to sort and once to judge; got ${show(over.map((c) => [c, other[c] || 0, judging[c] || 0]))}`);
  for (const c of [k.gadget, k.beagle]) assert(other[c] === 1 && judging[c] === 1, `${c === k.gadget ? 'gadget' : 'beagle'}: one read to sort, one to judge; got ${other[c] || 0} and ${judging[c] || 0}`);
  for (const [name, c] of [['scroll', k.scroll], ['broken', k.broken]]) assert(all[c] === 1 && !judging[c], `${name}: one read, the sorting's; got ${all[c] || 0}, ${judging[c] || 0} of them judging`);
});

test('OJ2 [AC1, Decision 1]: with no concept, two nodes a read over ENUM: each concept\'s enumerated fields are read once in the call, bot\'s among them', async () => {
  const { out, ctx } = await enumChild();
  const calls = got(out, 'all2');
  assert(calls.length === 1 && calls[0].answer.stopped === null, `setup: one call walks the whole graph; got ${calls.length}`);
  const fields = tally(calls[0].log, 'fields');
  assert(jsonReads(calls[0].log) >= 3, `setup: the call reads in many chunks; got ${jsonReads(calls[0].log)}`);
  assert(fields[ctx.c.bot] === 1, `bot's fields are read once; got ${fields[ctx.c.bot] || 0}`);
  const over = Object.entries(fields).filter(([, n]) => n !== 1);
  assert(over.length === 0, `every concept's fields are read once; got ${show(over)}`);
});

test('OJ3 [AC1, Decision 2]: in one walkAll call of many chunks, Sch.judge answers two distinct judges: the sorting\'s, and one for every chunk\'s judging', async () => {
  const calls = got(await seedChild(), 'all2');
  assert(calls.length === 1 && jsonReads(calls[0].log) >= 3, 'setup: one call of many chunks');
  assert(calls[0].judges === 2, `two judges in the call; got ${calls[0].judges}`);
});

// ── AC2 ──
test('OJ4 [AC2, Decision 1]: the walk of a named concept, two nodes a read: gadget\'s schema read once and one judge in the call; over ENUM, bot\'s fields read once', async () => {
  const { k } = await seedRun();
  const calls = got(await seedChild(), 'gadget2');
  assert(calls.length === 1 && calls[0].answer.stopped === null && jsonReads(calls[0].log) >= 2, `setup: one call of more than one chunk; got ${calls.length} calls, ${jsonReads(calls[0].log)} JSON reads`);
  const schema = tally(calls[0].log, 'schema');
  assert(schema[k.gadget] === 1 && Object.keys(schema).length === 1, `gadget's schema is read once, and no other; got ${show(schema)}`);
  assert(calls[0].judges === 1, `one judge in the call; got ${calls[0].judges}`);
  const { out, ctx } = await enumChild();
  const bot = got(out, 'bot2');
  assert(bot.length === 1 && jsonReads(bot[0].log) >= 2, `setup: bot's call reads in more than one chunk; got ${jsonReads(bot[0].log)}`);
  const fields = tally(bot[0].log, 'fields');
  assert(fields[ctx.c.bot] === 1, `bot's fields are read once; got ${show(fields)}`);
});

// ── AC3 ──
test('OJ5 [AC3, Decision 5]: nothing is kept between calls: a call carried on from the last one\'s next reads each schema it judges again; a schema changed between two passes is judged as changed, by both walks', async () => {
  const { k } = await seedRun();
  const s = await seedChild();
  const split = got(s, 'allSplit');
  assert(split.length === 2 && split[0].answer.stopped === 'item-limit', `setup: two calls, the first stopped item-limit; got ${show(split.map((c) => c.answer.stopped))}`);
  const [a, b] = split.map((c) => tally(c.log, 'schema', 'judging'));
  const both = Object.keys(a).filter((c) => b[c]);
  assert(both.length > 0, `a concept judged in both calls is read to judge in both; got ${show([a, b])}`);
  const one = got(s, 'gadgetSplit');
  assert(one.length === 2 && one[0].answer.stopped === 'item-limit', `setup: gadget's walk in two calls; got ${show(one.map((c) => c.answer.stopped))}`);
  assert(one.every((c) => tally(c.log, 'schema')[k.gadget] >= 1), `each of gadget's calls reads its schema; got ${show(one.map((c) => tally(c.log, 'schema')))}`);

  const ch = got(await changeChild(), 'between');
  const allNamed = (calls) => calls.flatMap((c) => [...c.answer.page, ...c.answer.firmwarePage]);
  const before = allNamed(ch.allBefore);
  const after = allNamed(ch.allAfter);
  assert(!mentions(before, 'ojExtra') && !mentions(ch.oneBefore, 'ojExtra'), 'setup: before the change, no finding names the new field');
  const lacking = after.filter((e) => e.findings.some((f) => f.concept === k.gadget && mentions(f, 'ojExtra')));
  assert(lacking.length > 0 && after.every((e) => !(e.concepts || []).some((c) => c.tapestryKey === k.gadget && c.outcome === 'fits')), `after it, with no concept, the gadget elements are named for lacking it, and none fits gadget; got ${lacking.length} named`);
  const last = ch.oneAfter[ch.oneAfter.length - 1].answer;
  const page = ch.oneAfter.flatMap((c) => c.answer.page).filter((e) => e.outcome === 'misfit');
  assert(last.judged > 0 && last.misfits === last.judged && page.length === last.misfits && page.every((e) => mentions(e.findings, 'ojExtra')), `after it, gadget's walk names every element it judges for lacking it; got judged ${last.judged}, misfits ${last.misfits}`);
});

test('OJ6 [AC3, AC7, Decision 1]: judgePairs(read, pairs) twice with one read reads gadget\'s schema once and its fields once each time; the same over a read Sch.sharing made', async () => {
  const { k } = await seedRun();
  const s = await seedChild();
  for (const name of ['twice', 'twiceShared']) {
    const runs = got(s, name);
    for (const [i, r] of runs.entries()) {
      assert(tally(r.log, 'schema')[k.gadget] === 1 && tally(r.log, 'fields')[k.gadget] === 1, `${name}, call ${i + 1}: gadget's schema and fields read once each; got ${show([tally(r.log, 'schema'), tally(r.log, 'fields')])}`);
    }
    assert(show(runs[0].value) === show(runs[1].value), `${name}: the two calls answer alike`);
  }
});

// ── AC4 ──
test('OJ7 [AC4]: both walks, over SEED and over ENUM, as one chunk and as chunks of two answer the same pages, counts, stops and next; a page a node names the one-chunk pass\'s nodes, each once', async () => {
  const s = await seedChild();
  const { out: e } = await enumChild();
  const cases = [
    ['SEED, no concept', s, 'all1', 'all2', 'allPages', true],
    ['SEED, gadget', s, 'gadget1', 'gadget2', 'gadgetPages', false],
    ['ENUM, no concept', e, 'all1', 'all2', 'allPages', true],
    ['ENUM, bot', e, 'bot1', 'bot2', 'botPages', false],
  ];
  for (const [what, out, one, two, pages, whole] of cases) {
    const a = got(out, one);
    const b = got(out, two);
    assert(a.length === 1 && b.length === 1, `${what}: one call each`);
    assert(show(a[0].answer) === show(b[0].answer), `${what}: one chunk and chunks of two answer alike; got ${show(a[0].answer).slice(0, 300)} beside ${show(b[0].answer).slice(0, 300)}`);
    const p = got(out, pages);
    assert(p.length > 2 && p[p.length - 1].answer.next === null, `${what}: a page a node takes many calls, the last one ending the pass; got ${p.length}`);
    const lists = whole ? ['page', 'firmwarePage'] : ['page'];
    for (const list of lists) {
      const named = p.flatMap((c) => keysOf(c.answer[list]));
      assert(show(named) === show(keysOf(a[0].answer[list])) && new Set(named).size === named.length, `${what}: the calls' ${list} name the one-chunk pass's nodes, each once; got ${named.length} for ${a[0].answer[list].length}`);
    }
    const counts = (x) => (whole ? show([x.counts, x.firmwareCounts]) : show([x.judged, x.misfits, x.notJudged]));
    assert(counts(p[p.length - 1].answer) === counts(a[0].answer), `${what}: the last call gives the one-chunk pass's counts`);
  }
});

test('OJ8 [AC4, Decision 1]: every pair the one-chunk pass judged, judged alone with judgePairs, gives the outcome, findings, keptIn and problem the walk gave it', async () => {
  const { all, one } = got(await seedChild(), 'alone');
  assert(all.length > 10 && one.length > 2, `setup: the walks judged many pairs; got ${all.length} and ${one.length}`);
  for (const x of [...all, ...one]) assert(show(x.walk) === show(x.alone), `${x.key} for ${x.concept || 'gadget'}: alone as in the walk; got ${show(x.alone).slice(0, 300)} beside ${show(x.walk).slice(0, 300)}`);
});

// ── AC5 ──
test('OJ9 [AC5, Decision 3]: gadget\'s walk with its schema changed at the second JSON read: the call judges by the schema it read first, and the next call by the new one; a schema broken there: the call answers, and the next is refused no-schema', async () => {
  const ch = await changeChild();
  const m = got(ch, 'midNeed');
  assert(m.changed === 2, `setup: the schema changed at the second JSON read; got ${show(m.changed)}`);
  assert(m.base.length === 1 && jsonReads(m.base[0].log) >= 3, 'setup: gadget is walked in three chunks or more');
  const during = m.during[0].answer;
  const base = m.base[0].answer;
  assert(!mentions(during, 'ojExtra'), `the call names no element for the new field; got ${show(during.page.filter((e) => mentions(e, 'ojExtra')).map((e) => e.name))}`);
  assert(show(during) === show(base), 'the call answers as it did before the change');
  const next = m.next[0].answer;
  assert(next.judged > 0 && next.misfits === next.judged && next.page.filter((e) => e.outcome === 'misfit').every((e) => mentions(e.findings, 'ojExtra')), `the next call names every element it judges for lacking the new field; got judged ${next.judged}, misfits ${next.misfits}`);
  const b = got(ch, 'midBroken');
  assert(b.changed === 2, 'setup: the schema broke at the second JSON read');
  assert(b.during && !b.during.threw && b.during.value[0].answer.stopped === null, `the call answers; got ${show(b.during).slice(0, 400)}`);
  assert(show(b.during.value[0].answer) === show(base), 'it answers as it did before the change');
  assert(b.next && b.next.threw && b.next.code === 'no-schema' && /compile/.test(b.next.message), `the next call is refused no-schema; got ${show(b.next).slice(0, 400)}`);
});

test('OJ10 [AC5, Decisions 2 and 3]: with no concept, gadget\'s schema broken at the first JSON read, two nodes a read: LW29\'s answers, and after that chunk no read of gadget\'s schema but unsort\'s', async () => {
  const { k } = await seedRun();
  const f = got(await changeChild(), 'firstBroken');
  assert(f.changed === 1, `setup: the schema broke at the first JSON read; got ${show(f.changed)}`);
  const r = f.answer;
  const gb = r.conceptsNotJudged.find((c) => c.tapestryKey === k.gadget);
  assert(gb && /compile/.test(gb.problem), `gadget is in conceptsNotJudged, saying its schema doesn't compile; got ${show(r.conceptsNotJudged)}`);
  const both = r.page.find((e) => e.tapestryKey === k.both);
  const outcome = (e, c) => ((e.concepts || []).find((x) => x.tapestryKey === c) || {}).outcome;
  assert(both && outcome(both, k.gadget) === 'no-schema' && outcome(both, k.beagle) === 'misfit' && both.findings.every((x) => x.concept === k.beagle), `both is named for beagle alone; got ${show(both).slice(0, 400)}`);
  assert(![...r.page, ...r.firmwarePage].some((e) => e.tapestryKey === k.fwMisfitA), 'Firmware A, which gadget alone reaches, is passed over');
  assert(r.counts.judged > 0 && r.stopped === null, `the call answers to the end; got ${show([r.counts, r.stopped])}`);
  const at = f.log.findIndex(([kind]) => kind === 'json');
  const second = f.log.findIndex(([kind], i) => kind === 'json' && i > at);
  assert(at >= 0 && second > at, 'setup: the call reads JSON in more than one chunk');
  const gadget = (from, to) => f.log.slice(from, to).filter(([kind, key]) => kind === 'schema' && key === k.gadget);
  const firstChunk = gadget(at, second);
  assert(firstChunk.length === 2 && firstChunk.filter(([, , h]) => h === 'judging').length === 1, `in the first chunk, one read of gadget's schema to judge and unsort's one; got ${show(firstChunk)}`);
  assert(gadget(second).length === 0, `after that chunk, no read of gadget's schema; got ${gadget(second).length}`);
});

test('OJ11 [AC5, Decision 3]: a judge whose schema read, or fields read, threw: that judgePairs rejects with the error, and the next on the same judge reads again and judges', async () => {
  const s = await seedChild();
  for (const kind of ['schema', 'fields']) {
    const x = got(s, `flaky-${kind}`);
    assert(x.first === `oj11 the ${kind} read failed`, `${kind}: the first judgePairs rejects with the read's error; got ${show(x.first)}`);
    assert(show(x.second) === show(x.plain), `${kind}: the second judges as a fresh one does; got ${show(x.second).slice(0, 300)}`);
  }
});

// ── AC6 ──
test('OJ12 [AC6]: graph describe-node on both, in gadget and beagle: one schema read and one fields read for each listed concept in a call, and the same in a second call', async () => {
  const { k } = await seedRun();
  const runs = got(await seedChild(), 'describe');
  for (const [i, r] of runs.entries()) {
    assert(r.concepts.includes(k.gadget) && r.concepts.includes(k.beagle), `setup: call ${i + 1} lists gadget and beagle; got ${show(r.concepts)}`);
    const schema = tally(r.log, 'schema');
    const fields = tally(r.log, 'fields');
    for (const c of [k.gadget, k.beagle]) assert(schema[c] === 1 && fields[c] === 1, `call ${i + 1}: ${c}'s schema and fields read once each; got ${show([schema, fields])}`);
  }
});

// ── AC7 ──
test('OJ13 [AC7, Decision 1]: Sch.judge over a plain read answers a new judge each time; over a function Sch.sharing made, one judge; another Sch.sharing, a judge of its own; the function reads what read reads', async () => {
  const x = got(await seedChild(), 'sharing');
  assert(x.plainNew === true, 'a plain read gets a new judge each time');
  assert(x.sharedOne === true, 'a shared read gets one judge however often it is asked');
  assert(x.ownJudge === true, 'Sch.sharing called again answers a function with a judge of its own');
  assert(x.sharedOfPlain === null && x.sharedOfShared === true, `sharedOf: null for a plain read, a store for a shared one; got ${show([x.sharedOfPlain, x.sharedOfShared])}`);
  assert(x.same.length === 2 && x.same.every(Boolean), `the shared function reads what read reads, parameters and all; got ${show(x.same)}`);
});

test('OJ14 [AC7, Decision 1]: enumeratedFieldsOf over a plain read reads each time, over a shared one once, with equal answers; both rules over a shared read, run twice, give the plain read\'s findings word for word, with one schema read and one fields read in all', async () => {
  const { out, ctx } = await enumChild();
  const f = got(out, 'fields');
  const bot = ctx.c.bot;
  assert(tally(f.plain.log, 'fields')[bot] === 2, `a plain read reads twice; got ${show(tally(f.plain.log, 'fields'))}`);
  assert(tally(f.shared.log, 'fields')[bot] === 1, `a shared read reads once; got ${show(tally(f.shared.log, 'fields'))}`);
  assert(f.plain.value[0].length > 0 && show(f.shared.value[0]) === show(f.plain.value[0]) && show(f.shared.value[1]) === show(f.plain.value[0]), 'the answers are equal, and bot has enumerated fields');
  const r = got(out, 'rules');
  assert(r.plain.ten.length > 0 && r.plain.seven.length > 0, `setup: both rules find something over the plain read; got ${r.plain.seven.length} and ${r.plain.ten.length}`);
  for (const i of [0, 1]) {
    assert(show(r.shared.seven[i]) === show(r.plain.seven), `element-fits-schema, run ${i + 1}: the plain read's findings`);
    assert(show(r.shared.ten[i]) === show(r.plain.ten), `enumerated-value-allowed, run ${i + 1}: the plain read's findings`);
  }
  assert(show(tally(r.log, 'schema')) === show({ [bot]: 1 }) && show(tally(r.log, 'fields')) === show({ [bot]: 1 }), `one schema read and one fields read in all; got ${show([tally(r.log, 'schema'), tally(r.log, 'fields')])}`);
});

test('OJ15 [AC7, Decision 1]: no file under src/operations/rules/ names sharing or sharedOf; each rule\'s violations takes two arguments; under src/, only _misfits.js calls sharing, and only _schemas.js and _enumerations.js call sharedOf', () => {
  const files = require('../../helpers/discoverSuites').filesUnder(RULES).filter((f) => f.endsWith('.js'));
  assert(files.length > 2, `setup: the rules' folder holds the rules; got ${files.length} files`);
  const naming = files.filter((f) => /\bsharing\b|\bsharedOf\b/.test(fs.readFileSync(f, 'utf8')));
  assert(naming.length === 0, `no rule names sharing or sharedOf; got ${show(naming.map((f) => path.relative(ROOT, f)))}`);
  for (const name of ['element-fits-schema.js', 'enumerated-value-allowed.js']) {
    const rule = require(path.join(RULES, name));
    assert(typeof rule.violations === 'function' && rule.violations.length === 2, `${name}'s violations takes (items, read); got ${rule.violations && rule.violations.length} arguments`);
  }
  // The code of each file under src/, its comments left out.
  const code = (f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const src = require('../../helpers/discoverSuites').filesUnder(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js'));
  const calling = (word) => src.filter((f) => new RegExp(`(?<!function )\\b${word}\\(`).test(code(f))).map((f) => path.basename(f)).sort();
  assert(show(calling('sharing')) === show(['_misfits.js']), `only _misfits.js calls sharing (ADR 0091 Decision 1); got ${show(calling('sharing'))}`);
  assert(show(calling('sharedOf')) === show(['_enumerations.js', '_schemas.js']), `only _schemas.js and _enumerations.js call sharedOf; got ${show(calling('sharedOf'))}`);
});

// ── AC8 ──
test('OJ16 [AC8, Decision 4]: with items 3 every call but the last stops item-limit, and with a moved clock time-limit; each call, stopped early or not, makes one judge to judge with', async () => {
  const s = await seedChild();
  for (const [what, name, most] of [['no concept', 'allItems', 2], ['gadget', 'gadgetItems', 1]]) {
    const calls = got(s, name);
    assert(calls.length > 2 && calls.slice(0, -1).every((c) => c.answer.stopped === 'item-limit') && calls[calls.length - 1].answer.next === null, `${what}: item-limit until the last call; got ${show(calls.map((c) => c.answer.stopped))}`);
    assert(calls.every((c) => c.judges <= most) && calls.some((c) => c.judges === most), `${what}: at most ${most} judge(s) a call; got ${show(calls.map((c) => c.judges))}`);
  }
  for (const [what, name, most] of [['no concept', 'allTime', 2], ['gadget', 'gadgetTime', 1]]) {
    const [c] = got(s, name);
    assert(c.answer.stopped === 'time-limit' && jsonReads(c.log) === 3, `${what}: time-limit after three chunks; got ${c.answer.stopped}, ${jsonReads(c.log)} JSON reads`);
    assert(c.judges === most, `${what}: ${most} judge(s) in the call; got ${c.judges}`);
  }
});

// ── AC5, review 91's findings 3 and 4 ──
test('OJ17 [AC5, Decision 3]: bot\'s walk with every ENUMERATES gone at its second JSON read: the call judges by the fields it read first and answers as before; the next call reads the change and names no value for them', async () => {
  const { out } = await enumChild();
  const m = got(out, 'midFields');
  assert(m.changed === 2, `setup: the links went at the second JSON read; got ${show(m.changed)}`);
  const base = m.base[0].answer;
  const tenOf = (a) => a.page.flatMap((e) => e.findings).filter((f) => f.rule === 'enumerated-value-allowed');
  assert(jsonReads(m.base[0].log) >= 3 && tenOf(base).length > 1, `setup: bot is walked in three chunks or more, and rule 10 finds values; got ${jsonReads(m.base[0].log)} JSON reads, ${tenOf(base).length} findings`);
  assert(show(m.during[0].answer) === show(base), `the call answers as it did before the change; got ${tenOf(m.during[0].answer).length} of rule 10's findings for ${tenOf(base).length}`);
  assert(tenOf(m.next[0].answer).length === 0, `the next call finds no value for a field no link enumerates now; got ${tenOf(m.next[0].answer).length}`);
});

test('OJ18 [AC5]: gadget\'s walk whose chunk starts at a node with no JSON, its schema broken: refused no-schema, found past the first row', async () => {
  const { k } = await seedRun();
  const x = got(await changeChild(), 'noJsonFirst');
  const first = x.plain.page[0];
  assert(first && first.tapestryKey === k.fwNoJson && first.outcome === 'no-json' && x.plain.judged > 0, `setup: the chunk's first row is Firmware No Json, and nodes after it are judged; got ${show(first).slice(0, 300)}, judged ${x.plain.judged}`);
  assert(x.broken && x.broken.threw && x.broken.code === 'no-schema', `the walk is refused no-schema; got ${show(x.broken).slice(0, 400)}`);
});

// ── SPARE (story graph-operations-first-slice #123) ──
let SPARE_CHILD = null;
/** ENUM with values at bot.spare on five of bot's elements, walked with no concept, two nodes a read. */
function spareChild() {
  if (SPARE_CHILD) return SPARE_CHILD;
  SPARE_CHILD = (async () => {
    const ctx = await EG.prepareLinked('oj-spare');
    const s = S.readState(ctx.file);
    const b = EG.builder(s);
    const spare = { grokOne: 'nope', grokTwo: 'ada', grokThree: 'nope', grokFour: 'grace', grokFive: 'nope' };
    for (const [id, value] of Object.entries(spare)) b.editJson(b.byKey(ctx.el[id]), (j) => { j.bot.spare = value; });
    require('../../helpers/graphFake').writeState(ctx.file, s);
    const out = childRun('oj-spare-run-', ctx.file, `
    const seen = [];
    // A firmware-form fields read names destinationPath and a concept; a source read names a superset.
    const counting = async (c, p) => {
      const q = String(c);
      if (/destinationPath/.test(q) && p && typeof p.concept === 'string') seen.push(['schemaFields', p.concept]);
      else if (p && typeof p.superset === 'string') seen.push(['source', p.superset]);
      return read(c, p);
    };
    await part('spare', async () => {
      seen.length = 0;
      const calls = await passAll(counting, pov, { bounds: ${JSON.stringify(TWO)} });
      return { calls, seen: seen.slice() };
    });`);
    return { out, ctx };
  })();
  return SPARE_CHILD;
}

test('OJ19 [story 123, AC9]: with no concept, two nodes a read over SPARE: bot\'s firmware-form fields are read once in the call, and person, the source of bot.spare, once', async () => {
  const { out, ctx } = await spareChild();
  const { calls, seen } = got(out, 'spare');
  assert(calls.length === 1 && calls[0].answer.stopped === null, `setup: one call walks the whole graph; got ${calls.length}`);
  assert(jsonReads(calls[0].log) >= 3, `setup: the call reads in many chunks; got ${jsonReads(calls[0].log)}`);
  const spareFindings = [...calls[0].answer.page, ...calls[0].answer.firmwarePage].flatMap((e) => e.findings || []).filter((f) => f.rule === 'enumerated-value-allowed' && f.problems.some((p) => p.path === 'bot.spare'));
  assert(spareFindings.length === 3, `setup: rule 10 finds the three elements holding 'nope' at bot.spare; got ${spareFindings.length}`);
  const count = (kind, key) => seen.filter(([k, v]) => k === kind && v === key).length;
  assert(count('schemaFields', ctx.c.bot) === 1, `bot's firmware-form fields are read once; got ${count('schemaFields', ctx.c.bot)}`);
  assert(count('source', ctx.sup.person) === 1, `person, the source, is read once; got ${count('source', ctx.sup.person)}`);
  const over = [...new Set(seen.map((x) => x.join(' ')))].filter((id) => seen.filter((x) => x.join(' ') === id).length !== 1);
  assert(over.length === 0, `every concept's firmware-form fields and every source are read once; got ${show(over)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
