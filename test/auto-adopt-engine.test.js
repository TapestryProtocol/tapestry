'use strict';
/**
 * Tests for story dlist-watchlist #5 — the automatic adopt's ENGINE, src/pipeline/auto-adopt/index.js, driven through
 * start(deps) with every dependency faked.
 *
 * Story: engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md (AC1 on arrival, AC2
 *        the sweep, AC3 the Watchlist as it is now, AC4 what it did, AC5 off stops both and the first sweep at once,
 *        not set up writes nothing)
 * ADR:   engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md — Decisions 1 (off:
 *        close, write, exit 0), 3 (arrivals), 4 (sweeps), 5 (how it calls graph adopt), 6 (two lanes), 7 (bounds), 8
 *        (the record), 9 (status and problems) and the Implementation notes' deps; Amendment 1 (Test Design) A1.1–A1.3
 *        (the seam), A1.5 (which 500 is relay-unreachable), A1.7 (an empty Watchlist) and A1.8 (the retry's time).
 *
 * Intentionally failing until index.js lands (red phase). The engine is required LAZILY through load() inside each
 * test, so the suite always loads and each test fails with "… index.js not implemented yet".
 *
 * The seam (ADR Implementation notes; A1.1, A1.2). start(deps) → { done } (or a promise that is `done`): `done` settles
 * with 0 once the engine has ended after seeing the switch off. deps:
 *   subscribe({ url, subscriptionId, filters, onEvent, onEose, onClose }) → { close() }   subscription.js's contract
 *   adopt(inputs)        → Promise<{ status, body }>, callOperation's answer with runAfterAnswer done
 *   readWatchlist()      → Promise<{ missing: string[], watchlist: Map<zTag, entry[]> | null }>
 *   now()                → ms
 *   timers               { setTimeout, clearTimeout, setInterval, clearInterval }: the engine waits only through these
 *   store                src/pipeline/auto-adopt/store.js, required fresh against this test's AUTO_ADOPT_STATE_DIR
 *   log(line)            collected
 * Time is a fake clock: clock.advance(ms) fires due timers in order, letting promises settle after each. Assertions
 * state only the bounds the story and ADR state — "within a minute", "every 2 s", "60 minutes after", "5 minutes after"
 * — in simulated time.
 *
 * Stack-free and connection-free: no Neo4j, no relay, no network. A guard at the top of this file makes every TCP or
 * TLS connect throw and records it, so an engine that ignored deps.subscribe or deps.adopt and reached for
 * ws://127.0.0.1:7777 fails its test rather than touching a live relay. Every test points AUTO_ADOPT_STATE_DIR at a
 * temp folder of its own; nothing is read from or written to /var/lib/brainstorm. Every pubkey is a fake.
 *
 *   AE1   index.js exports start, main and defaultDeps
 *   AE2   started with the switch off, it ends with 0 within 2 s and adopts nothing
 *   AE3   one subscription: ws://127.0.0.1:7777, id auto-adopt, kinds 9999 and 39999, #z the watched headers sorted
 *   AE4   the first sweep runs at once after the first EOSE: graph adopt { list } for each header, sorted (AC5, AC2)
 *   AE5   a kind 39999 arrival goes to graph adopt { item: its address } within a minute; its line says arrival (AC1)
 *   AE6   a kind 9999 arrival goes by its id
 *   AE7   the arrival queue is a set; a ref that arrives again while it is judged is judged again
 *   AE8   a sweep follows next — until, and after when given — until the whole list is covered (AC2)
 *   AE9   sweeps repeat sweepMinutes after the previous one started: 60 by default, the switch's value otherwise (AC2)
 *   AE10  an item skipped for rank is adopted by a later sweep: its adopted line is the newest (AC2 first bullet)
 *   AE11  a repeated skip is one line, with its last try (AC4 third bullet)
 *   AE12  nothing is skipped because of the record: an arrival already adopted goes to graph adopt again
 *   AE13  a header added to the Watchlist is subscribed and swept from the next sweep (AC3)
 *   AE14  a header removed is no longer subscribed or swept (AC3)
 *   AE15  not-watched-list ends that header's part of a sweep, records nothing for it, and the others go on
 *   AE16  not set up: no subscription, a sweep at once that calls nothing, problem not-set-up in adopt's words (AC5)
 *   AE17  an empty Watchlist: no subscription, a sweep at once that calls nothing, watching []
 *   AE18  a 409 not-set-up mid-sweep ends it uncovered, with the problem, and the next sweep comes 5 minutes later
 *   AE19  a 500 from adopt is adopt-failed with its words; adopt's own relay unreachable is relay-unreachable (AC4)
 *   AE20  a refused subscription is relay-unreachable; it subscribes again after 1 s, rising to 15 s; once it connects,
 *         a sweep runs and the problem clears
 *   AE21  a later connection's EOSE asks for a sweep (items stored between connections)
 *   AE22  never two sweeps at once: asks during a sweep make one more after it
 *   AE23  two lanes: an arrival is judged while a sweep's list call is still running
 *   AE24  crowded seconds are a crowded problem with adopt's note, and the sweep goes on
 *   AE25  off: the subscription closes, the record and status are written, done settles 0 within 2 s, nothing more
 *         is adopted (AC5)
 *   AE26  past 1,000 queued refs, a ref is not queued: counted in dropped, and a sweep is asked for
 *   AE27  status.json holds Decision 9's fields; seenAt is refreshed every 30 s; nextSweepDueAt is the next sweep's time
 *   AE28  an arrival's outcome reaches results.json within 10 s
 *   AE29  defaultDeps().adopt calls graph adopt in-process as the command does, local, and runs its after-work
 *   AE30  defaultDeps().readWatchlist reads setUp, then watchlistOf on its watchlist; with pieces missing, only setUp
 *   AE31  main() refuses to start unless the wrapper's lock is held on fd 8 (static: lockHeld(8))
 *   AE32  an item two of the owner's entries watch is recorded as adopt answered it: not-watched, watched-twice (AC3)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const tls = require('tls');
const crypto = require('crypto');

// ─── the connection guard: before anything else is required ──────────────────────────────────────────────────────
const NET_ATTEMPTS = [];
function refuse(what) {
  return function refused() {
    NET_ATTEMPTS.push(what);
    throw new Error(`auto-adopt engine suite: a real ${what} was attempted; every connection must go through deps.subscribe or deps.adopt`);
  };
}
net.connect = refuse('net.connect');
net.createConnection = refuse('net.createConnection');
net.Socket.prototype.connect = refuse('socket connect');
tls.connect = refuse('tls.connect');

const REPO = path.resolve(__dirname, '..');
const ENGINE_REL = 'src/pipeline/auto-adopt/index.js';
const ENGINE = path.join(REPO, ENGINE_REL);
const STORE = path.join(REPO, 'src/pipeline/auto-adopt/store.js');
const PIPE_DIR = path.dirname(ENGINE) + path.sep;

const SEC = 1000;
const MIN = 60 * SEC;
const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const iso = (ms) => new Date(ms).toISOString();
const AVI = 'a7'.repeat(32);
const VIN = 'f2'.repeat(32);
const H_RABBIT = `39998:${VIN}:rabbit-breed`;
const H_HAMSTER = `39998:${'a1'.repeat(32)}:hamster`;
const H_NEW = `39998:${'b5'.repeat(32)}:guinea-pig`;
const NOTE = "More items may be held in this second than this instance's relay answers one request, even read by kind: the items it didn't answer weren't read";
const SET_UP_WORDS = "graph adopt can't run on this instance yet";
const MISSING = "the Watchlist for DLists concept (39998:<TA>:watchlist-for-dlists) isn't in the graph";

// ─── harness ─────────────────────────────────────────────────────────────────────────────────────────────────────
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => { try { return JSON.stringify(v, (k, x) => (x instanceof Map ? [...x] : x)); } catch (_) { return String(v); } };
const firstLine = (e) => String((e && e.message) || e).split('\n')[0];
const sorted = (a) => [...a].sort();

function load() {
  try { fs.accessSync(ENGINE, fs.constants.R_OK); } catch (e) { throw new Error(`${ENGINE_REL} not implemented yet (ADR dlist-watchlist/0005 Decision 1; ${firstLine(e)})`); }
  return require(ENGINE);
}
function loadStore() {
  try { fs.accessSync(STORE, fs.constants.R_OK); } catch (e) { throw new Error(`src/pipeline/auto-adopt/store.js not implemented yet (ADR Implementation notes; ${firstLine(e)})`); }
  delete require.cache[require.resolve(STORE)];
  return require(STORE);
}

const TIMER_ERRORS = [];
const REJECTIONS = [];
process.on('unhandledRejection', (e) => { REJECTIONS.push(e); });

/** A fake clock: timers fire in time order; promises settle after each. */
function fakeClock(start) {
  let now = start;
  let seq = 0;
  const due = new Map();
  const handle = (id) => ({ id, unref() { return this; }, ref() { return this; }, hasRef() { return false; }, refresh() { return this; }, [Symbol.toPrimitive]() { return id; } });
  function add(fn, ms, repeat, args) {
    if (typeof fn !== 'function') throw new TypeError('fake timers: the callback must be a function');
    const id = ++seq;
    const d = Math.max(0, Number(ms) || 0);
    due.set(id, { at: now + d, every: repeat ? Math.max(1, d) : 0, fn, args, seq: id });
    return handle(id);
  }
  function clear(h) { due.delete(h && typeof h === 'object' ? h.id : h); }
  const timers = { setTimeout: (fn, ms, ...a) => add(fn, ms, false, a), clearTimeout: clear, setInterval: (fn, ms, ...a) => add(fn, ms, true, a), clearInterval: clear };
  async function flush() { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); }
  async function advance(ms) {
    const end = now + ms;
    let fired = 0;
    await flush();
    for (;;) {
      let next = null;
      for (const [id, t] of due) if (t.at <= end && (!next || t.at < next.t.at || (t.at === next.t.at && t.seq < next.t.seq))) next = { id, t };
      if (!next) break;
      if (++fired > 3e6) throw new Error('fake clock: too many timers fired (a zero-delay loop?)');
      now = Math.max(now, next.t.at);
      if (next.t.every) next.t.at += next.t.every; else due.delete(next.id);
      try { next.t.fn(...next.t.args); } catch (e) { TIMER_ERRORS.push(e); }
      await flush();
    }
    now = end;
    await flush();
  }
  return { now: () => now, timers, advance, flush };
}

let ROOT = null;
const ACTIVE = [];
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; } }
/** switch.json in its canonical form (ADR Decision 2), written atomically, as lifecycle auto-adopt writes it. */
function switchText(on, sweepMinutes = 60) {
  return JSON.stringify({ version: 1, on, sweepMinutes, onSince: on ? iso(T0 - MIN) : null, changedAt: iso(T0 - MIN), by: { role: 'local', pubkey: null } });
}
function writeSwitchFile(dir, on, sweepMinutes) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = path.join(dir, `.switch-${crypto.randomBytes(4).toString('hex')}`);
  fs.writeFileSync(tmp, switchText(on, sweepMinutes), { mode: 0o600 });
  fs.renameSync(tmp, path.join(dir, 'switch.json'));
}

/** graph adopt's answers (ADR dlist-watchlist/0004 Decision 9), as callOperation gives them. */
function itemAnswer(ref, o = {}) {
  const outcome = o.outcome || 'adopted';
  const adopted = outcome === 'adopted';
  return {
    item: ref, author: o.author === undefined ? AVI : o.author, outcome,
    reason: o.reason === undefined ? null : o.reason, detail: o.detail === undefined ? null : o.detail,
    path: adopted ? (o.path || 'own-element') : null, tolerated: [], nameTaken: false,
    rank: o.rank === undefined ? (adopted ? 7 : null) : o.rank,
    element: adopted ? `el-${ref.slice(-8)}` : null, externalSource: adopted ? `xs-${ref.slice(-8)}` : null, reused: false,
    change: adopted ? { id: `chg-${ref.slice(-8)}`, at: iso(T0), by: { role: 'local', pubkey: null }, operation: 'graph adopt', changes: [] } : null,
  };
}
const skipRank = (ref, rank = 2) => itemAnswer(ref, { outcome: 'skipped', reason: 'rank-too-low', detail: `rank-too-low: ${rank} is below the cutoff, 5`, rank });
const countsOf = (items) => ({ adopted: items.filter((i) => i.outcome === 'adopted').length, skipped: items.filter((i) => i.outcome === 'skipped').length, failed: items.filter((i) => i.outcome === 'failed').length });
const ok = (data) => ({ status: 200, body: { success: true, data }, after: [] });
const itemCall = (item) => ok({ source: 'item', list: null, dryRun: false, counts: countsOf([item]), items: [item], next: null, crowded: null });
const listCall = (header, items = [], next = null, crowded = []) => ok({ source: 'list', list: header, dryRun: false, counts: countsOf(items), items, next, crowded });
const refused = (status, code, error) => ({ status, body: { success: false, code, error }, after: [] });
const defaultHandler = (inputs) => (inputs.item !== undefined ? itemCall(itemAnswer(inputs.item)) : listCall(inputs.list));

function gate() { let release; const p = new Promise((r) => { release = r; }); return { p, release }; }
const hex = () => crypto.randomBytes(32).toString('hex');
function ev39999(d, { pubkey = AVI, headers = [H_RABBIT] } = {}) {
  return { id: hex(), pubkey, created_at: Math.floor(T0 / 1000), kind: 39999, tags: [['d', d], ['name', d], ...headers.map((h) => ['z', h])], content: '', sig: '00'.repeat(64) };
}
function ev9999({ pubkey = AVI, headers = [H_RABBIT] } = {}) {
  return { id: hex(), pubkey, created_at: Math.floor(T0 / 1000), kind: 9999, tags: [['name', 'x'], ...headers.map((h) => ['z', h])], content: '', sig: '00'.repeat(64) };
}
/** The #z of a subscription's one filter. */
const zOf = (s) => { const f = s && s.opts && s.opts.filters; return (Array.isArray(f) ? f[0] : f || {})['#z']; };
const addrOf = (e) => `39999:${e.pubkey}:${e.tags.find((t) => t[0] === 'd')[1]}`;

/** One engine over fakes: the switch on (unless asked otherwise), the Watchlist, a fake relay and a scripted adopt. */
async function engine(opts = {}) {
  const E = load();
  if (!ROOT) ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-adopt-engine-'));
  const dir = path.join(fs.mkdtempSync(path.join(ROOT, 't-')), 'auto-adopt');
  process.env.AUTO_ADOPT_STATE_DIR = dir;
  const store = loadStore();
  if (opts.on !== null) writeSwitchFile(dir, opts.on === undefined ? true : opts.on, opts.sweepMinutes || 60);
  const clock = fakeClock(T0);
  const subs = [];
  const wl = { missing: opts.missing || [], headers: opts.headers || [H_RABBIT], reads: 0 };
  const calls = [];
  let handler = opts.handler || defaultHandler;
  const logs = [];
  const deps = {
    subscribe(o) {
      const s = { opts: o, at: clock.now(), closed: false, closedAt: null };
      subs.push(s);
      return { close() { if (!s.closed) { s.closed = true; s.closedAt = clock.now(); } } };
    },
    adopt(inputs) {
      const c = { inputs: JSON.parse(JSON.stringify(inputs)), at: clock.now(), done: false };
      calls.push(c);
      return Promise.resolve().then(() => handler(inputs, c)).then((a) => { c.done = true; c.doneAt = clock.now(); return a; });
    },
    async readWatchlist() {
      wl.reads++;
      if (wl.missing.length) return { missing: [...wl.missing], watchlist: null };
      const m = new Map();
      for (const h of wl.headers) m.set(h, [{ key: `wl-${h.slice(-6)}`, name: h.split(':')[2], zTag: h, conceptTapestryKey: 'ck-rabbit-breed' }]);
      return { missing: [], watchlist: m };
    },
    now: () => clock.now(),
    timers: clock.timers,
    store,
    log: (l) => logs.push(String(l)),
  };
  let h;
  try { h = E.start(deps); } catch (e) { throw new Error(`start(deps) threw: ${firstLine(e)}`); }
  const done = h && typeof h.then === 'function' ? h : (h && h.done);
  assert(done && typeof done.then === 'function', `start(deps) returns { done }, a promise, or a promise itself (Amendment 1, A1.1); got ${show(h)}`);
  const ended = { settled: false, value: undefined, error: null, at: null };
  done.then((v) => { ended.settled = true; ended.value = v; ended.at = clock.now(); }, (e) => { ended.settled = true; ended.error = e; ended.at = clock.now(); });
  const sc = {
    dir, store, clock, subs, wl, calls, logs, ended, deps,
    setHandler(f) { handler = f; },
    live: () => subs.filter((s) => !s.closed),
    sub() { const l = subs.filter((s) => !s.closed); return l[l.length - 1] || null; },
    async eose(s = sc.sub()) { assert(s, 'no open subscription to answer EOSE on'); s.opts.onEose(); await clock.advance(0); },
    async event(e, s = sc.sub()) { assert(s, 'no open subscription to deliver an event on'); s.opts.onEvent(e); await clock.advance(0); },
    /** The relay ends the connection: the subscription is gone (marked closed here), and onClose tells the engine. */
    async drop(s = sc.sub(), reason = 'connection dropped', code = 1006) {
      assert(s, 'no open subscription to drop');
      s.closed = true; s.closedAt = clock.now(); s.dropped = true;
      s.opts.onClose({ code, reason });
      await clock.advance(0);
    },
    status: () => readJson(path.join(dir, 'status.json')),
    record: () => readJson(path.join(dir, 'results.json')),
    setSwitch: (on, m) => writeSwitchFile(dir, on, m),
    lists: () => calls.filter((c) => c.inputs.list !== undefined),
    items: () => calls.filter((c) => c.inputs.item !== undefined),
    async stop() {
      if (ended.settled) return;
      writeSwitchFile(dir, false);
      await clock.advance(5 * SEC);
    },
  };
  ACTIVE.push(sc);
  await clock.advance(0);
  return sc;
}
/** Advance in steps until pred() holds; the simulated time it took, or null within `ms`. */
async function until(sc, pred, ms, step = 250) {
  const start = sc.clock.now();
  if (pred()) return 0;
  while (sc.clock.now() - start < ms) {
    await sc.clock.advance(Math.min(step, ms - (sc.clock.now() - start)));
    if (pred()) return sc.clock.now() - start;
  }
  return null;
}
/** An engine that has subscribed, been answered EOSE, and run its first sweep. */
async function connected(opts) {
  const sc = await engine(opts);
  assert(await until(sc, () => sc.sub(), 5 * SEC) !== null, `the engine subscribed within 5 s (with the switch on and a set-up Watchlist); subscriptions ${sc.subs.length}`);
  await sc.eose();
  await until(sc, () => sc.lists().length > 0 && sc.lists().every((c) => c.done), 5 * SEC);
  return sc;
}

// ─── tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('AE1 [Implementation notes, A1.1]: index.js exports start, main and defaultDeps', () => {
  const E = load();
  for (const f of ['start', 'main', 'defaultDeps']) assert(typeof E[f] === 'function', `index.js exports ${f}(); got ${show(Object.keys(E))}`);
});

test('AE2 [Decision 1, AC5]: started with the switch off, the engine ends with 0 within 2 s and adopts nothing', async () => {
  const sc = await engine({ on: false });
  const t = await until(sc, () => sc.ended.settled, 2500, 100);
  assert(t !== null, 'done settles within 2 s of an off switch (it reads the switch every 2 s)');
  assert(sc.ended.error === null && sc.ended.value === 0, `done settles with 0; got ${show(sc.ended.value)} ${sc.ended.error ? firstLine(sc.ended.error) : ''}`);
  assert(sc.calls.length === 0, `nothing is adopted while off; calls ${show(sc.calls.map((c) => c.inputs))}`);
  assert(sc.live().length === 0, 'no subscription is left open');
});

test('AE3 [Decision 3, AC1]: one subscription — ws://127.0.0.1:7777, id auto-adopt, kinds 9999 and 39999, #z the watched headers sorted, no since', async () => {
  const sc = await engine({ headers: [H_RABBIT, H_HAMSTER] });
  await until(sc, () => sc.subs.length > 0, 5 * SEC);
  assert(sc.subs.length === 1, `one subscription; got ${sc.subs.length}`);
  const o = sc.subs[0].opts;
  assert(o.url === 'ws://127.0.0.1:7777', `the fixed local URL; got ${show(o.url)}`);
  assert(o.subscriptionId === 'auto-adopt', `subscriptionId auto-adopt; got ${show(o.subscriptionId)}`);
  const filters = Array.isArray(o.filters) ? o.filters : [o.filters];
  assert(filters.length === 1, `one filter; got ${show(filters)}`);
  const f = filters[0];
  assert(show([...(f.kinds || [])].sort((x, y) => x - y)) === show([9999, 39999]), `kinds 9999 and 39999; got ${show(f.kinds)}`);
  assert(show(f['#z']) === show(sorted([H_RABBIT, H_HAMSTER])), `#z: the headers, sorted; got ${show(f['#z'])}`);
  assert(f.since === undefined, `no since, so back-dated items are delivered too; got ${show(f.since)}`);
  for (const k of ['onEvent', 'onEose', 'onClose']) assert(typeof o[k] === 'function', `it passes ${k}`);
});

test('AE4 [Decision 4, AC5 "the first sweep runs at once", AC2]: the first sweep runs at once after the first EOSE — graph adopt { list } for each header, sorted — and lastSweep records it', async () => {
  const S1 = '39999:' + AVI + ':satin';
  const sc = await engine({
    headers: [H_RABBIT, H_HAMSTER],
    handler: (i) => (i.list === H_RABBIT ? listCall(i.list, [itemAnswer(`39999:${AVI}:lionhead`), skipRank(S1)]) : defaultHandler(i)),
  });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.clock.advance(3 * SEC);
  assert(sc.lists().length === 0, `no sweep before the first connection's EOSE; list calls ${show(sc.lists().map((c) => c.inputs))}`);
  const eoseAt = sc.clock.now();
  await sc.eose();
  await until(sc, () => sc.lists().length >= 2, 2 * SEC, 100);
  const lists = sc.lists();
  assert(lists.length === 2, `one list call per header; got ${show(lists.map((c) => c.inputs))}`);
  assert(show(lists.map((c) => c.inputs)) === show(sorted([H_RABBIT, H_HAMSTER]).map((h) => ({ list: h }))), `{ list: header } for each, sorted, and nothing else; got ${show(lists.map((c) => c.inputs))}`);
  assert(lists[0].at - eoseAt <= SEC, `at once after EOSE; it came ${lists[0].at - eoseAt} ms later`);
  await sc.clock.advance(SEC);
  const st = sc.status();
  assert(st && st.lastSweep, `status.json has lastSweep; got ${show(st)}`);
  const ls = st.lastSweep;
  assert(ls.startedAt && ls.finishedAt && ls.covered === true && show(ls.headers) === show(sorted([H_RABBIT, H_HAMSTER])), `lastSweep: startedAt, finishedAt, covered true, headers; got ${show(ls)}`);
  assert(ls.counts && ls.counts.adopted === 1 && ls.counts.skipped === 1 && ls.counts.failed === 0, `lastSweep.counts adds up the answers; got ${show(ls.counts)}`);
  await sc.stop();
});

test('AE5 [AC1, Decisions 3, 5 and 8]: a kind 39999 arrival goes to graph adopt { item: its address }, alone, within a minute; its line says arrival, list null, and copies the answer', async () => {
  const sc = await connected();
  const e = ev39999('lionhead');
  const before = sc.items().length;
  const at = sc.clock.now();
  await sc.event(e);
  const t = await until(sc, () => sc.items().length > before, 60 * SEC, SEC);
  assert(t !== null, 'graph adopt is called for the arrival within a minute');
  const c = sc.items()[before];
  assert(show(c.inputs) === show({ item: addrOf(e) }), `inputs are exactly { item: <address> } — nothing else from the event is passed; got ${show(c.inputs)}`);
  await sc.clock.advance(11 * SEC);
  const r = sc.record();
  const line = r && (r.items || []).find((x) => x.item === addrOf(e));
  const a = itemAnswer(addrOf(e));
  assert(line, `results.json has a line for the arrival; got ${show(r)}`);
  const want = { via: 'arrival', list: null, outcome: 'adopted', reason: null, detail: null, path: 'own-element', element: a.element, externalSource: a.externalSource, change: a.change.id, rank: 7, author: AVI, tries: 1 };
  for (const [k, v] of Object.entries(want)) assert(show(line[k]) === show(v), `the line's ${k}: want ${show(v)}, got ${show(line[k])}`);
  const st = sc.status();
  assert(st && st.lastArrivalAt && Date.parse(st.lastArrivalAt) >= at && Date.parse(st.lastArrivalAt) <= at + 60 * SEC, `status.lastArrivalAt is when it acted on the arrival; got ${show(st && st.lastArrivalAt)}`);
  await sc.stop();
});

test('AE6 [Decision 3]: a kind 9999 arrival goes to graph adopt by its event id', async () => {
  const sc = await connected();
  const e = ev9999();
  await sc.event(e);
  await until(sc, () => sc.items().length > 0, 60 * SEC, SEC);
  assert(sc.items().length === 1 && show(sc.items()[0].inputs) === show({ item: e.id }), `{ item: <id> }; got ${show(sc.items().map((c) => c.inputs))}`);
  await sc.stop();
});

test('AE7 [Decision 3 "the arrival queue"]: a ref already waiting isn\'t queued twice; one that arrives again while it is judged is judged again', async () => {
  const g = gate();
  const sc = await connected();
  const A = ev39999('a-item');
  const B = ev39999('b-item');
  sc.setHandler((i) => (i.item === addrOf(A) && !g.used ? (g.used = true, g.p) : defaultHandler(i)));
  await sc.event(A);
  await until(sc, () => sc.items().length === 1, 10 * SEC, 500);
  assert(sc.items().length === 1 && !sc.items()[0].done, 'A is being judged (held)');
  await sc.event(B); await sc.event(B); await sc.event(B);
  await sc.event({ ...A, id: hex(), created_at: A.created_at + 1 });
  g.release(itemCall(itemAnswer(addrOf(A))));
  await until(sc, () => sc.items().length >= 3 && sc.items().every((c) => c.done), 30 * SEC, 500);
  await sc.clock.advance(10 * SEC);
  const n = (ref) => sc.items().filter((c) => c.inputs.item === ref).length;
  assert(n(addrOf(B)) === 1, `B, queued three times while waiting, is judged once; got ${n(addrOf(B))}`);
  assert(n(addrOf(A)) === 2, `A, arriving again while judged, is judged again; got ${n(addrOf(A))}`);
  await sc.stop();
});

test('AE8 [Decision 4, AC2 "carries on until the whole list has been covered"]: a sweep follows next — until, and after when it has one — until next is null', async () => {
  const AFTER = 'ab'.repeat(32);
  const sc = await engine({
    handler: (i) => {
      if (i.list === undefined) return defaultHandler(i);
      if (i.until === undefined) return listCall(i.list, [skipRank(`39999:${AVI}:one`)], { until: 1700000100, after: AFTER });
      if (i.until === 1700000100) return listCall(i.list, [skipRank(`39999:${AVI}:two`)], { until: 1700000050 });
      return listCall(i.list, [itemAnswer(`39999:${AVI}:three`)], null);
    },
  });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.eose();
  await until(sc, () => sc.lists().length >= 3, 10 * SEC, 500);
  const seq = sc.lists().slice(0, 3).map((c) => c.inputs);
  const want = [{ list: H_RABBIT }, { list: H_RABBIT, until: 1700000100, after: AFTER }, { list: H_RABBIT, until: 1700000050 }];
  assert(show(seq) === show(want), `want ${show(want)}\n        got  ${show(seq)}`);
  await sc.clock.advance(5 * SEC);
  assert(sc.lists().length === 3, `then it stops: next was null; list calls ${sc.lists().length}`);
  const ls = (sc.status() || {}).lastSweep || {};
  assert(ls.covered === true && ls.counts && ls.counts.adopted === 1 && ls.counts.skipped === 2, `covered, with the three calls' counts; got ${show(ls)}`);
  await sc.stop();
});

test('AE9 [Decision 4, AC2 "once an hour by default, which the owner can change"]: the next sweep is sweepMinutes after the previous one started — 60 by default, 15 when the switch says 15', async () => {
  for (const [minutes, opts] of [[60, {}], [15, { sweepMinutes: 15 }]]) {
    const sc = await connected(opts);
    const first = sc.lists()[0].at;
    await sc.clock.advance(minutes * MIN - 60 * SEC - (sc.clock.now() - first));
    assert(sc.lists().length === 1, `${minutes}: no second sweep a minute early; list calls at ${show(sc.lists().map((c) => c.at - first))}`);
    const t = await until(sc, () => sc.lists().length >= 2, 63 * SEC, SEC);
    assert(t !== null, `${minutes}: the second sweep starts ${minutes} minutes after the first started`);
    await sc.stop();
  }
});

test('AE10 [AC2 first bullet]: an item skipped for rank is adopted by a later sweep, and its adopted line is the newest', async () => {
  const S = `39999:${AVI}:satin`;
  let n = 0;
  const sc = await connected({ handler: (i) => (i.list !== undefined ? (n++ === 0 ? listCall(i.list, [skipRank(S)]) : listCall(i.list, [itemAnswer(S, { rank: 5 })])) : defaultHandler(i)) });
  await until(sc, () => sc.lists().length >= 2, 61 * MIN, 30 * SEC);
  await sc.clock.advance(11 * SEC);
  const lines = ((sc.record() || {}).items || []).filter((x) => x.item === S);
  assert(lines.length === 2, `two lines: the skip, then the adoption; got ${show(lines)}`);
  assert(lines[0].outcome === 'adopted' && lines[0].via === 'sweep' && lines[0].list === H_RABBIT && lines[0].rank === 5, `the newest line is the adoption, by the sweep of the rabbit list; got ${show(lines[0])}`);
  assert(lines[1].outcome === 'skipped' && lines[1].reason === 'rank-too-low', `below it, the rank skip; got ${show(lines[1])}`);
  await sc.stop();
});

test('AE11 [AC4 third bullet, Decision 8]: an item skipped again for the same reason by a later sweep shows once, with the time it was last tried', async () => {
  const S = `39999:${AVI}:satin`;
  const sc = await connected({ handler: (i) => (i.list !== undefined ? listCall(i.list, [skipRank(S)]) : defaultHandler(i)) });
  const first = sc.lists()[0].at;
  await until(sc, () => sc.lists().length >= 3, 121 * MIN, 30 * SEC);
  const third = sc.lists()[2].at;
  await sc.clock.advance(11 * SEC);
  const lines = ((sc.record() || {}).items || []).filter((x) => x.item === S);
  assert(lines.length === 1, `three sweeps, one reason: one line; got ${show(lines)}`);
  assert(lines[0].tries === 3 && Date.parse(lines[0].firstAt) <= first + SEC && Date.parse(lines[0].lastTriedAt) >= third, `tries 3, firstAt the first sweep, lastTriedAt the third; got ${show(lines[0])}`);
  await sc.stop();
});

test('AE12 [Decision 4 "it never skips an item because of the record", principle 3]: an arrival of an item the record shows adopted goes to graph adopt again', async () => {
  const sc = await connected();
  const e = ev39999('lionhead');
  await sc.event(e);
  await until(sc, () => sc.items().length === 1 && sc.items()[0].done, 60 * SEC, SEC);
  await sc.clock.advance(11 * SEC);
  assert(((sc.record() || {}).items || []).some((x) => x.item === addrOf(e) && x.outcome === 'adopted'), 'the record shows it adopted');
  sc.setHandler((i) => (i.item !== undefined ? itemCall(itemAnswer(i.item, { outcome: 'skipped', reason: 'already-adopted', detail: 'already-adopted: …' })) : defaultHandler(i)));
  await sc.event({ ...e, id: hex(), created_at: e.created_at + 5 });
  const t = await until(sc, () => sc.items().length === 2, 60 * SEC, SEC);
  assert(t !== null, 'graph adopt is asked again; adopt, not the record, decides (already-adopted)');
  await sc.stop();
});

test('AE13 [AC3, Decision 3 "a Watchlist change"]: a header added to the Watchlist is subscribed and swept from the next sweep at the latest, with no restart', async () => {
  const sc = await connected({ headers: [H_RABBIT] });
  const first = sc.subs[0];
  sc.wl.headers = [H_RABBIT, H_NEW];
  await until(sc, () => sc.lists().some((c) => c.inputs.list === H_NEW), 61 * MIN, 30 * SEC);
  assert(sc.lists().some((c) => c.inputs.list === H_NEW), `the next sweep sweeps the new header; list calls ${show(sc.lists().map((c) => c.inputs.list))}`);
  assert(first.closed, 'the old subscription is closed');
  const now = sc.sub();
  assert(now && show(zOf(now)) === show(sorted([H_RABBIT, H_NEW])), `and one is opened with the new headers; got ${show(now && now.opts.filters)}`);
  assert(sc.ended.settled === false, 'with no restart');
  await sc.stop();
});

test('AE14 [AC3]: a header removed from the Watchlist is no longer subscribed or swept', async () => {
  const sc = await connected({ headers: [H_RABBIT, H_HAMSTER] });
  const swept = sc.lists().length;
  sc.wl.headers = [H_RABBIT];
  await until(sc, () => sc.lists().length > swept, 61 * MIN, 30 * SEC);
  await sc.clock.advance(5 * SEC);
  const later = sc.lists().slice(swept).map((c) => c.inputs.list);
  assert(later.length > 0 && later.every((h) => h === H_RABBIT), `the next sweep sweeps only the rabbit header; got ${show(later)}`);
  const now = sc.sub();
  assert(now && show(zOf(now)) === show([H_RABBIT]), `the subscription now watches only it; got ${show(now && now.opts.filters)}`);
  await sc.stop();
});

test('AE15 [Decision 4]: not-watched-list ends that header\'s part of a sweep and records nothing for it; the other headers go on', async () => {
  const [A, B] = sorted([H_RABBIT, H_HAMSTER]);
  const sc = await engine({
    headers: [H_RABBIT, H_HAMSTER],
    handler: (i) => (i.list === A ? refused(409, 'not-watched-list', `No Watchlist entry of this instance's own names ${A}. Nothing changed.`) : i.list === B ? listCall(B, [itemAnswer(`39999:${AVI}:lionhead`)]) : defaultHandler(i)),
  });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.eose();
  await until(sc, () => sc.lists().length >= 2, 5 * SEC, 250);
  await sc.clock.advance(11 * SEC);
  assert(sc.lists().filter((c) => c.inputs.list === A).length === 1 && sc.lists().some((c) => c.inputs.list === B), `A once, then B; got ${show(sc.lists().map((c) => c.inputs))}`);
  const r = sc.record() || {};
  assert(!(r.items || []).some((x) => x.list === A), `nothing is recorded for A; got ${show(r.items)}`);
  assert((r.items || []).some((x) => x.list === B && x.outcome === 'adopted'), 'B\'s item is');
  const st = sc.status() || {};
  assert(st.problem === null, `not-watched-list is no problem; got ${show(st.problem)}`);
  await sc.stop();
});

test('AE16 [AC5 last bullet, Decisions 3 and 9]: not set up — no subscription, a sweep at once that calls nothing, and the problem not-set-up in adopt\'s words', async () => {
  const sc = await engine({ missing: [MISSING] });
  await sc.clock.advance(5 * SEC);
  assert(sc.subs.length === 0, `no subscription; got ${sc.subs.length}`);
  assert(sc.calls.length === 0, `graph adopt is never called, so nothing is written; got ${show(sc.calls.map((c) => c.inputs))}`);
  await sc.clock.advance(11 * SEC);
  const st = sc.status() || {};
  assert(st.lastSweep && st.lastSweep.startedAt, `a sweep ran at once (status.lastSweep); got ${show(st.lastSweep)}`);
  assert(st.problem && st.problem.code === 'not-set-up' && String(st.problem.words).includes(SET_UP_WORDS) && String(st.problem.words).includes(MISSING),
    `problem { code: 'not-set-up', words: "${SET_UP_WORDS}: …" naming the missing piece }; got ${show(st.problem)}`);
  const r = sc.record() || {};
  assert((r.problems || []).some((p) => p.code === 'not-set-up'), `and the record's problems hold it; got ${show(r.problems)}`);
  await sc.stop();
  assert(sc.ended.settled && sc.ended.value === 0, 'it still turns off');
});

test('AE17 [Decision 3 "no headers", A1.7]: an empty Watchlist — no subscription, a sweep at once that calls nothing, watching []', async () => {
  const sc = await engine({ headers: [] });
  await sc.clock.advance(5 * SEC);
  assert(sc.subs.length === 0 && sc.calls.length === 0, `no subscription and no adopt; got ${sc.subs.length} subscriptions, ${sc.calls.length} calls`);
  await sc.clock.advance(SEC);
  const st = sc.status() || {};
  assert(st.lastSweep && show(st.watching) === '[]' && st.connected === false, `lastSweep set, watching [], connected false; got ${show(st)}`);
  await sc.stop();
});

test('AE18 [Decision 4, A1.8]: a 409 not-set-up mid-sweep ends it uncovered with the problem; the next sweep comes 5 minutes later, not an hour', async () => {
  const sc = await engine({ handler: (i) => (i.list !== undefined ? refused(409, 'not-set-up', `${SET_UP_WORDS}: ${MISSING}. Nothing changed.`) : defaultHandler(i)) });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.eose();
  await until(sc, () => sc.lists().length === 1 && sc.lists()[0].done, 5 * SEC, 250);
  const first = sc.lists()[0].at;
  await sc.clock.advance(SEC);
  const st = sc.status() || {};
  assert(st.lastSweep && st.lastSweep.covered === false, `covered false; got ${show(st.lastSweep)}`);
  assert(st.problem && st.problem.code === 'not-set-up' && String(st.problem.words).includes(SET_UP_WORDS), `problem not-set-up; got ${show(st.problem)}`);
  await sc.clock.advance(4 * MIN + 50 * SEC - (sc.clock.now() - first));
  assert(sc.lists().length === 1, 'no retry before 5 minutes');
  const t = await until(sc, () => sc.lists().length >= 2, 15 * SEC, SEC);
  assert(t !== null, `the retry comes 5 minutes after (RETRY_MINUTES); list calls at ${show(sc.lists().map((c) => (c.at - first) / SEC))} s`);
  await sc.stop();
});

test('AE19 [Decision 9, A1.5, AC4 fourth bullet]: a 500 from adopt is problem adopt-failed with its words; adopt\'s own relay unreachable is relay-unreachable', async () => {
  const cases = [
    ['adopt-failed', 'graph adopt failed: Neo4j is not answering (ServiceUnavailable)'],
    ['relay-unreachable', "graph adopt failed: this instance's own relay, ws://127.0.0.1:7777, couldn't be reached: connect ECONNREFUSED"],
  ];
  for (const [code, words] of cases) {
    const sc = await engine({ handler: (i) => (i.list !== undefined ? refused(500, 'failed', words) : defaultHandler(i)) });
    await until(sc, () => sc.sub(), 5 * SEC);
    await sc.eose();
    await until(sc, () => sc.lists().length === 1 && sc.lists()[0].done, 5 * SEC, 250);
    await sc.clock.advance(SEC);
    const st = sc.status() || {};
    assert(st.problem && st.problem.code === code && String(st.problem.words).includes(words.split(': ').slice(1).join(': ')),
      `${code}: problem { code: '${code}', words: adopt's error }; got ${show(st.problem)}`);
    assert(st.lastSweep && st.lastSweep.covered === false, `${code}: the sweep is not covered; got ${show(st.lastSweep)}`);
    await sc.stop();
  }
});

test('AE20 [Decisions 3 and 9]: a refused subscription is relay-unreachable; it subscribes again after 1 s, rising to 15 s; once connected, a sweep runs and the problem clears', async () => {
  const sc = await engine();
  await until(sc, () => sc.sub(), 5 * SEC);
  const gaps = [];
  for (let k = 0; k < 7; k++) {
    const s = sc.sub();
    const dropAt = sc.clock.now();
    await sc.drop(s, 'connection refused', 1006);
    if (k === 0) {
      await sc.clock.advance(100);
      const st = sc.status() || {};
      assert(st.problem && st.problem.code === 'relay-unreachable', `a refused subscription is problem relay-unreachable; got ${show(st.problem)}`);
      assert(st.connected === false, 'connected false');
    }
    const t = await until(sc, () => sc.subs.length === k + 2, 20 * SEC, 100);
    assert(t !== null, `subscribe again after the ${k + 1}th refusal (within 20 s)`);
    gaps.push(sc.subs[k + 1].at - dropAt);
  }
  assert(gaps[0] >= 900 && gaps[0] <= 1600, `the first wait is about 1 s; got ${show(gaps)}`);
  assert(gaps.every((g, i) => i === 0 || g >= gaps[i - 1] - 100), `the waits never shrink while it keeps failing; got ${show(gaps)}`);
  assert(gaps.every((g) => g <= 15500) && gaps[gaps.length - 1] >= 14000, `they rise to 15 s and no further; got ${show(gaps)}`);
  assert(sc.lists().length === 0, 'no sweep before a connection has answered EOSE');
  await sc.eose();
  const t = await until(sc, () => sc.lists().length >= 1, 2 * SEC, 100);
  assert(t !== null, 'once connected, its EOSE starts the first sweep');
  await sc.clock.advance(SEC);
  const st = sc.status() || {};
  assert(st.problem === null && st.connected === true, `the problem clears once it works again; got ${show({ problem: st.problem, connected: st.connected })}`);
  await sc.stop();
});

test('AE21 [Decision 3 "a dropped connection", Decision 4]: a later connection\'s EOSE asks for a sweep, since items stored between connections reached no subscription', async () => {
  const sc = await connected();
  const before = sc.lists().length;
  await sc.clock.advance(5 * MIN);
  await sc.drop();
  await until(sc, () => sc.sub(), 20 * SEC, 250);
  assert(sc.lists().length === before, 'no sweep before the new connection\'s EOSE');
  await sc.eose();
  const t = await until(sc, () => sc.lists().length > before, 2 * SEC, 100);
  assert(t !== null, `the new connection's EOSE starts a sweep, long before the hour; list calls ${sc.lists().length}`);
  await sc.stop();
});

test('AE22 [Decision 4 "never two at once"]: asks that come during a sweep make one more sweep after it, never a second at the same time', async () => {
  const g = gate();
  let held = false;
  const sc = await engine({ handler: (i) => (i.list !== undefined && !held ? (held = true, g.p) : defaultHandler(i)) });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.eose();
  await until(sc, () => sc.lists().length === 1, 2 * SEC, 100);
  for (let k = 0; k < 2; k++) {
    await sc.drop();
    await until(sc, () => sc.sub(), 20 * SEC, 250);
    await sc.eose();
    await sc.clock.advance(SEC);
  }
  assert(sc.lists().length === 1, `while the first sweep runs, no second starts; list calls ${sc.lists().length}`);
  g.release(listCall(H_RABBIT));
  await sc.clock.advance(5 * SEC);
  assert(sc.lists().length === 2, `the two asks make one more sweep after it, not two; list calls ${sc.lists().length}`);
  await sc.stop();
});

test('AE23 [Decision 6 "two lanes"]: an arrival is judged while a sweep\'s list call is still running', async () => {
  const g = gate();
  let held = false;
  const sc = await engine({ handler: (i) => (i.list !== undefined && !held ? (held = true, g.p) : defaultHandler(i)) });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.eose();
  await until(sc, () => sc.lists().length === 1, 2 * SEC, 100);
  const e = ev39999('lionhead');
  await sc.event(e);
  const t = await until(sc, () => sc.items().length === 1, 5 * SEC, 250);
  assert(t !== null && !sc.lists()[0].done, `the arrival goes to graph adopt within seconds, while the list call is held; items ${sc.items().length}`);
  g.release(listCall(H_RABBIT));
  await sc.stop();
});

test('AE24 [Decision 4 "crowded"]: crowded seconds are recorded as a crowded problem with adopt\'s note, and the sweep goes on', async () => {
  const sc = await engine({
    handler: (i) => {
      if (i.list === undefined) return defaultHandler(i);
      if (i.until === undefined) return listCall(i.list, [], { until: 1699999999 }, [{ second: 1700000000, read: 500, note: NOTE }]);
      return listCall(i.list, [], null, []);
    },
  });
  await until(sc, () => sc.sub(), 5 * SEC);
  await sc.eose();
  await until(sc, () => sc.lists().length >= 2, 5 * SEC, 250);
  assert(sc.lists().length === 2, `the sweep went on past the crowded call; list calls ${sc.lists().length}`);
  await sc.clock.advance(11 * SEC);
  const r = sc.record() || {};
  const p = (r.problems || []).find((x) => x.code === 'crowded');
  assert(p && String(p.words).includes(NOTE), `a crowded problem, with adopt's note; got ${show(r.problems)}`);
  const st = sc.status() || {};
  assert(st.problem === null && st.lastSweep && st.lastSweep.covered === true, `crowded is no stopping problem, and the sweep is covered; got ${show({ problem: st.problem, lastSweep: st.lastSweep })}`);
  await sc.stop();
});

test('AE25 [Decision 1 "off", AC5 "turning it off stops both"]: off — the subscription closes, the record and status are written, done settles 0 within 2 s, and nothing more is adopted', async () => {
  const sc = await connected();
  const e = ev39999('lionhead');
  await sc.event(e);
  await until(sc, () => sc.items().length === 1 && sc.items()[0].done, 10 * SEC, 250);
  sc.setSwitch(false);
  const offAt = sc.clock.now();
  const t = await until(sc, () => sc.ended.settled, 2500, 100);
  assert(t !== null && sc.ended.value === 0 && sc.ended.error === null, `done settles with 0 within 2 s; got ${show(sc.ended)}`);
  assert(sc.live().length === 0, 'the subscription is closed');
  const r = sc.record() || {};
  assert((r.items || []).some((x) => x.item === addrOf(e)), `results.json, written at exit, holds the last arrival's line; got ${show(r.items)}`);
  const st = sc.status() || {};
  assert(st.seenAt && Date.parse(st.seenAt) >= offAt, `status.json is written at exit; seenAt ${show(st.seenAt)}`);
  const n = sc.calls.length;
  await sc.clock.advance(2 * 60 * MIN);
  assert(sc.calls.length === n, `nothing is adopted after off, arrivals and sweeps alike; ${sc.calls.length - n} more calls`);
});

test('AE26 [Decision 7 "the arrival queue holds at most 1,000 refs"]: past 1,000, a ref is not queued — counted in dropped — and a sweep is asked for', async () => {
  const g = gate();
  let held = false;
  const sc = await connected();
  sc.setHandler((i) => (i.item !== undefined && !held ? (held = true, g.p) : defaultHandler(i)));
  const sweeps = sc.lists().length;
  await sc.event(ev39999('first'));
  await until(sc, () => sc.items().length === 1, 5 * SEC, 250);
  const s = sc.sub();
  for (let k = 0; k < 1005; k++) s.opts.onEvent(ev39999(`flood-${k}`));
  await sc.clock.advance(SEC);
  const st = sc.status() || {};
  assert(st.queued === 1000 && st.dropped === 5, `1,000 queued, 5 dropped; got queued ${show(st.queued)}, dropped ${show(st.dropped)}`);
  assert(sc.lists().length > sweeps, `a sweep is asked for, which reaches the dropped refs; list calls ${sc.lists().length}`);
  g.release(itemCall(itemAnswer(`39999:${AVI}:first`)));
  await sc.stop();
});

test('AE27 [Decision 9, AC4 first bullet]: status.json holds Decision 9\'s fields; seenAt is refreshed every 30 s; nextSweepDueAt is the next sweep\'s time', async () => {
  const sc = await connected();
  await sc.clock.advance(SEC);
  const st = sc.status() || {};
  for (const k of ['version', 'startedAt', 'seenAt', 'connected', 'watching', 'lastArrivalAt', 'lastSweep', 'sweepRunning', 'nextSweepDueAt', 'queued', 'dropped', 'problem']) {
    assert(Object.prototype.hasOwnProperty.call(st, k), `status.json has ${k}; got ${show(Object.keys(st))}`);
  }
  assert(st.version === 1 && st.connected === true && show(st.watching) === show([H_RABBIT]) && st.sweepRunning === false && st.queued === 0 && st.dropped === 0 && st.problem === null && st.lastArrivalAt === null,
    `the values after one connection and one sweep; got ${show(st)}`);
  const due = Date.parse(st.nextSweepDueAt);
  assert(due === Date.parse(st.lastSweep.startedAt) + 60 * MIN, `nextSweepDueAt is 60 minutes after the last sweep started; got ${show({ next: st.nextSweepDueAt, last: st.lastSweep.startedAt })}`);
  const seen = Date.parse(st.seenAt);
  await sc.clock.advance(31 * SEC);
  const st2 = sc.status() || {};
  assert(Date.parse(st2.seenAt) >= seen + 29 * SEC, `seenAt is refreshed every 30 s; ${show(st.seenAt)} → ${show(st2.seenAt)}`);
  await sc.stop();
});

test('AE28 [Decision 8 "written at most every 10 s while something has changed"]: an arrival\'s outcome reaches results.json within 10 s', async () => {
  const sc = await connected();
  const e = ev39999('lionhead');
  await sc.event(e);
  await until(sc, () => sc.items().length === 1 && sc.items()[0].done, 5 * SEC, 250);
  const t = await until(sc, () => ((sc.record() || {}).items || []).some((x) => x.item === addrOf(e)), 10500, 500);
  assert(t !== null, 'results.json holds the line within 10 s');
  await sc.stop();
});

test('AE29 [Decision 5, A1.3]: defaultDeps().adopt calls graph adopt in-process as the command does — local, inputs from the body — runs its after-work, and answers { status, body }', async () => {
  const OPS = require(path.join(REPO, 'src/operations/index.js'));
  const saved = { callOperation: OPS.callOperation, runAfterAnswer: OPS.runAfterAnswer };
  const seen = [];
  const afterFn = () => {};
  OPS.callOperation = async (op, raw, context, o) => { seen.push({ call: 'callOperation', op: op && `${op.group} ${op.name}`, raw, context, o }); return { status: 200, body: { success: true, data: { marker: 1 } }, after: [afterFn] }; };
  OPS.runAfterAnswer = async (after, op) => { seen.push({ call: 'runAfterAnswer', after, op: op && `${op.group} ${op.name}` }); };
  try {
    load();
    for (const k of Object.keys(require.cache)) if (k.startsWith(PIPE_DIR)) delete require.cache[k];
    const E = require(ENGINE);
    const deps = E.defaultDeps();
    assert(deps && typeof deps.adopt === 'function', `defaultDeps() has adopt; got ${show(deps && Object.keys(deps))}`);
    const ans = await deps.adopt({ item: `39999:${AVI}:lionhead` });
    const c = seen.find((x) => x.call === 'callOperation');
    assert(c && c.op === 'graph adopt', `it calls callOperation with graph adopt; got ${show(seen)}`);
    assert(show(c.raw) === show({ item: `39999:${AVI}:lionhead` }), `with the inputs as given; got ${show(c.raw)}`);
    assert(c.context && c.context.via === 'cli' && c.context.caller && c.context.caller.role === 'local' && c.context.caller.pubkey === null, `as the command does: { via: 'cli', caller: { role: 'local', pubkey: null } }; got ${show(c.context)}`);
    assert(c.o && c.o.source === 'body', `typed inputs: { source: 'body' }; got ${show(c.o)}`);
    const r = seen.find((x) => x.call === 'runAfterAnswer');
    assert(r && r.op === 'graph adopt' && Array.isArray(r.after) && r.after[0] === afterFn, `then runAfterAnswer(answer.after, op); got ${show(seen.map((x) => x.call))}`);
    assert(seen.indexOf(r) > seen.indexOf(c), 'after the call');
    assert(ans && ans.status === 200 && ans.body && ans.body.data && ans.body.data.marker === 1, `it answers { status, body }; got ${show(ans)}`);
  } finally {
    OPS.callOperation = saved.callOperation;
    OPS.runAfterAnswer = saved.runAfterAnswer;
    for (const k of Object.keys(require.cache)) if (k.startsWith(PIPE_DIR)) delete require.cache[k];
  }
});

test('AE30 [Decision 3, A1.2]: defaultDeps().readWatchlist reads setUp, then watchlistOf on its watchlist, and answers { missing, watchlist }; with a piece missing, watchlist is null', async () => {
  const AD = require(path.join(REPO, 'src/operations/catalog/graph/_adopt.js'));
  const saved = { setUp: AD.setUp, watchlistOf: AD.watchlistOf };
  const seen = [];
  const WL = { key: 'wl-concept', oKey: 'watchlistForDlists' };
  const MAP = new Map([[H_RABBIT, [{ key: 'e1', name: 'rabbits', zTag: H_RABBIT, conceptTapestryKey: 'ck' }]]]);
  let missing = [];
  AD.setUp = async (read) => { seen.push({ call: 'setUp', read: typeof read }); return { ta: 'x', owner: 'y', watchlist: missing.length ? null : WL, externalSource: {}, sourceType: {}, nostr: 'n', missing: [...missing] }; };
  AD.watchlistOf = async (read, wl) => { seen.push({ call: 'watchlistOf', read: typeof read, wl }); return MAP; };
  try {
    load();
    for (const k of Object.keys(require.cache)) if (k.startsWith(PIPE_DIR)) delete require.cache[k];
    const E = require(ENGINE);
    const deps = E.defaultDeps();
    assert(deps && typeof deps.readWatchlist === 'function', 'defaultDeps() has readWatchlist');
    const a = await deps.readWatchlist();
    assert(show(seen.map((x) => x.call)) === show(['setUp', 'watchlistOf']) && seen[0].read === 'function' && seen[1].wl === WL, `setUp(read), then watchlistOf(read, set.watchlist); got ${show(seen)}`);
    assert(a && Array.isArray(a.missing) && a.missing.length === 0 && a.watchlist === MAP, `{ missing: [], watchlist: <the map> }; got ${show(a)}`);
    seen.length = 0;
    missing = [MISSING];
    const b = await deps.readWatchlist();
    assert(show(seen.map((x) => x.call)) === show(['setUp']), `with a piece missing, only setUp; got ${show(seen)}`);
    assert(b && show(b.missing) === show([MISSING]) && b.watchlist === null, `{ missing: [...], watchlist: null }; got ${show(b)}`);
  } finally {
    AD.setUp = saved.setUp;
    AD.watchlistOf = saved.watchlistOf;
    for (const k of Object.keys(require.cache)) if (k.startsWith(PIPE_DIR)) delete require.cache[k];
  }
});

test('AE31 [Decision 1]: main() refuses to start unless the wrapper\'s lock is held on fd 8 — index.js calls lockHeld(8) from tagging-edges\' state.js', () => {
  load();
  const src = fs.readFileSync(ENGINE, 'utf8');
  assert(/require\([^)]*tagging-edges\/state(\.js)?['"]\)/.test(src) && /lockHeld\(\s*8\b/.test(src), 'index.js requires src/pipeline/tagging-edges/state.js and calls lockHeld(8)');
  assert(!/['"]wss?:\/\/(?!127\.0\.0\.1:7777)/.test(src), 'it names no relay URL but the fixed local one');
});

test('AE32 [AC3 last sentence]: an item two of the owner\'s entries watch is recorded as adopt answered it — skipped not-watched, watched-twice — with no special case', async () => {
  const sc = await connected();
  const e = ev39999('two-headed', { headers: [H_RABBIT, H_HAMSTER] });
  const words = `watched-twice: two of the owner's Watchlist entries watch it (${H_RABBIT}, ${H_HAMSTER}). Nothing changed.`;
  sc.setHandler((i) => (i.item !== undefined ? itemCall(itemAnswer(i.item, { outcome: 'skipped', reason: 'not-watched', detail: words })) : defaultHandler(i)));
  await sc.event(e);
  await until(sc, () => sc.items().length === 1 && sc.items()[0].done, 60 * SEC, SEC);
  await sc.clock.advance(11 * SEC);
  const line = ((sc.record() || {}).items || []).find((x) => x.item === addrOf(e));
  assert(line && line.outcome === 'skipped' && line.reason === 'not-watched' && line.detail === words, `got ${show(line)}`);
  await sc.stop();
});

// ─── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n--- auto-adopt engine tests (dlist-watchlist #5 — arrivals, sweeps, the record, over fakes and a fake clock) ---');
  let pass = 0, fail = 0;
  const failures = [];
  const before = process.env.AUTO_ADOPT_STATE_DIR;
  try {
    for (const [name, fn] of tests) {
      NET_ATTEMPTS.length = 0; TIMER_ERRORS.length = 0; REJECTIONS.length = 0;
      try {
        await fn();
        assert(NET_ATTEMPTS.length === 0, `a real connection was attempted: ${show(NET_ATTEMPTS)}`);
        assert(TIMER_ERRORS.length === 0, `a timer callback threw: ${firstLine(TIMER_ERRORS[0])}`);
        assert(REJECTIONS.length === 0, `an unhandled rejection: ${firstLine(REJECTIONS[0])}`);
        console.log(`  PASS  ${name}`); pass++;
      } catch (err) {
        console.log(`  FAIL  ${name}\n        ${err.message}`); failures.push({ name, message: err.message }); fail++;
      } finally {
        for (const sc of ACTIVE.splice(0)) { try { await sc.stop(); } catch (_) { /* left inert: its clock never moves again */ } }
      }
    }
  } finally {
    if (before === undefined) delete process.env.AUTO_ADOPT_STATE_DIR; else process.env.AUTO_ADOPT_STATE_DIR = before;
    if (ROOT) fs.rmSync(ROOT, { recursive: true, force: true });
    ROOT = null;
  }
  console.log(`\nauto-adopt-engine: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
