'use strict';
/**
 * The automatic adopt's engine (story dlist-watchlist #5, ADR dlist-watchlist/0005 Decisions 1, 3–9 and Amendment 1).
 *
 * While the switch is on, it hands every item of a watched DList that reaches this instance's relay to `graph adopt`
 * (the arrival lane), and sweeps every watched DList with `graph adopt` on a schedule (the sweep lane). It decides
 * nothing itself: graph adopt reads the owner's Watchlist, rank and cutoff at each call, and judges every item again,
 * whatever the record says (CLAUDE.md principle 3). It signs nothing, publishes nothing and reads no key.
 *
 *   start(deps) → { done }   done settles with 0 once the engine has ended after seeing the switch off (A1.1)
 *   main()                   under the wrapper only: refuses unless fd 8 holds its lock, then start(defaultDeps())
 *   defaultDeps()            the real deps (A1.2, A1.3)
 *
 * deps: subscribe (subscription.js's contract, with subscriptionId), adopt(inputs) → { status, body }, readWatchlist()
 * → { missing, watchlist }, now() → ms, timers { setTimeout, clearTimeout, setInterval, clearInterval }, store
 * (./store.js) and log(line). The engine waits only through deps.timers and reads the time only through deps.now.
 *
 * Arrivals (Decision 3). One live subscription to the relay inside the container, for kinds 9999 and 39999 z-tagged
 * with a watched header. Each event gives only its ref, which joins a queue that is a set; the lane takes refs one at a
 * time and calls graph adopt { item }. A dropped connection subscribes again after 1 s, rising to 15 s, and every
 * EOSE asks for a sweep, since what was stored while it wasn't listening reached no subscription.
 *
 * Sweeps (Decision 4). The first runs at once after the first EOSE (or at once when nothing is watched, or 5 minutes
 * after a subscription closes before its EOSE when none is running or due, Amendment 2.2), then
 * sweepMinutes after the previous one started, or 5 minutes after one a problem ended. Never two at once. Each reads
 * the Watchlist again, re-subscribes when its headers changed, and calls graph adopt { list } for each header, sorted,
 * following `next` until the list is covered.
 */

const RELAY_URL = 'ws://127.0.0.1:7777';
const SUBSCRIPTION_ID = 'auto-adopt';
const ITEM_KINDS = [9999, 39999];
const SEC = 1000;
const MIN = 60 * SEC;
/** How often the switch is read (Decision 1: a change reaches the engine within about 2 s). */
const SWITCH_POLL_MS = 2 * SEC;
/** How often status.json is written while nothing else writes it (Decision 9). */
const HEARTBEAT_MS = 30 * SEC;
/** How often the record is written while something has changed (Decision 8). */
const RECORD_FLUSH_MS = 10 * SEC;
/** The next sweep after one a problem ended, unless sweepMinutes is shorter (Decision 4, A1.8). */
const RETRY_MINUTES = 5;
/** The arrival queue's bound (Decision 7). */
const QUEUE_MAX = 1000;
/** Arrival lanes (Decision 6; owner question 5). The lane below is one; a later story may raise this. */
const ARRIVAL_LANES = 1;

/** Wait before the n-th consecutive reconnect: 1 s doubling to 15 s (tagging-edges' reconnectDelay). */
const reconnectDelay = (n) => Math.min(15 * SEC, SEC * 2 ** Math.min(Math.max(0, n), 4));

const errorText = (e) => String((e && e.message) || e).split('\n')[0];

/** The problem a refused or failed adopt call is (Decision 9, A1.5). */
function problemOf(answer) {
  const body = (answer && answer.body) || {};
  const words = typeof body.error === 'string' && body.error ? body.error : `graph adopt answered ${answer && answer.status}`;
  if (body.code === 'not-set-up') return { code: 'not-set-up', words };
  // The item may or may not be adopted: no line says it failed. A later sweep asks graph adopt again, which reads the graph.
  if (body.code === 'outcome-unknown') return { code: 'outcome-unknown', words };
  if (answer && answer.status === 500 && /couldn't be reached/.test(words)) return { code: 'relay-unreachable', words };
  return { code: 'adopt-failed', words };
}

function start(deps) {
  const { timers, now, store } = deps;
  const log = (line) => { try { deps.log(`[auto-adopt] ${line}`); } catch (_) { /* logging */ } };
  const iso = (ms = now()) => new Date(ms).toISOString();

  let resolveDone;
  const done = new Promise((resolve) => { resolveDone = resolve; });

  let sw = store.readSwitch();
  const record = store.prune(store.readRecord(), now());
  const status = {
    version: 1, startedAt: iso(), seenAt: iso(), connected: false, watching: [], lastArrivalAt: null, lastSweep: null,
    sweepRunning: false, nextSweepDueAt: null, queued: 0, dropped: 0, problem: null,
  };

  let stopped = false;
  let recordDirty = false;
  let headers = [];
  let sub = null; // { handle } of the live subscription
  let reconnects = 0;
  let reconnectTimer = null;
  let statusTimer = null;
  const queue = new Set();
  let lanesBusy = 0;
  let sweepRunning = false;
  let sweepAsked = false;
  let sweepTimer = null;
  let nextDueMs = null;

  // ── the files ──

  function writeStatus() {
    if (statusTimer) { timers.clearTimeout(statusTimer); statusTimer = null; }
    status.seenAt = iso();
    status.queued = queue.size;
    status.sweepRunning = sweepRunning;
    status.nextSweepDueAt = nextDueMs === null ? null : iso(nextDueMs);
    store.writeStatus(status);
  }
  /** A status write soon, so a burst of events (a flood) writes once. */
  function writeStatusSoon() {
    if (!statusTimer && !stopped) statusTimer = timers.setTimeout(() => { statusTimer = null; writeStatus(); }, 0);
  }
  function flushRecord() {
    store.prune(record, now());
    store.writeRecord(record);
    recordDirty = false;
  }
  function raise(problem) {
    status.problem = problem;
    store.addProblem(record, problem, { at: iso() });
    recordDirty = true;
    log(`${problem.code}: ${problem.words}`);
  }

  // ── arrivals (Decision 3) ──

  function subscribe() {
    if (stopped || headers.length === 0) return;
    const mine = {};
    mine.handle = deps.subscribe({
      url: RELAY_URL,
      subscriptionId: SUBSCRIPTION_ID,
      filters: [{ kinds: ITEM_KINDS, '#z': [...headers] }],
      onEvent: (e) => { if (sub === mine) arrive(e); },
      onEose: () => {
        if (sub !== mine) return;
        mine.eosed = true;
        status.connected = true;
        reconnects = 0;
        if (status.problem && status.problem.code === 'relay-unreachable') status.problem = null;
        writeStatus();
        askSweep();
      },
      onClose: ({ reason, code } = {}) => {
        if (sub !== mine) return;
        sub = null;
        status.connected = false;
        log(`the subscription closed: ${reason} (${code})`);
        // A close before this subscription's EOSE, whatever its reason, stops arrivals: a problem, cleared at the next
        // EOSE. Sweeps don't wait for an EOSE then: one is scheduled unless one is running or due (Amendment 2.2).
        if (!mine.eosed) {
          raise({ code: 'relay-unreachable', words: `this instance's own relay, ${RELAY_URL}, refused the subscription: ${reason}` });
          if (!stopped && !sweepRunning && !sweepTimer) scheduleSweep(now() + Math.min(RETRY_MINUTES, sw.sweepMinutes) * MIN);
        }
        writeStatus();
        if (stopped) return;
        reconnectTimer = timers.setTimeout(() => { reconnectTimer = null; subscribe(); }, reconnectDelay(reconnects++));
      },
    });
    sub = mine;
  }
  function closeSubscription() {
    if (reconnectTimer) { timers.clearTimeout(reconnectTimer); reconnectTimer = null; }
    if (sub) {
      const s = sub;
      sub = null;
      try { s.handle.close(); } catch (_) { /* closing anyway */ }
    }
    status.connected = false;
  }
  /** Only the event's ref is kept: graph adopt reads the item from the relay again and verifies it. */
  function refOf(e) {
    const { keyOf } = require('../../operations/catalog/import/_letters');
    return keyOf(e).address || e.id;
  }
  function arrive(e) {
    if (stopped || !e || typeof e !== 'object') return;
    let ref;
    try { ref = refOf(e); } catch (_) { return; }
    if (typeof ref !== 'string' || ref === '' || queue.has(ref)) return;
    if (queue.size >= QUEUE_MAX) {
      // A flood costs bounded memory and loses nothing: the sweep asked for reaches the ref (Decision 7).
      status.dropped += 1;
      writeStatusSoon();
      askSweep();
      return;
    }
    queue.add(ref);
    writeStatusSoon();
    if (lanesBusy < ARRIVAL_LANES) arrivalLane();
  }
  async function arrivalLane() {
    lanesBusy += 1;
    try {
      while (!stopped && queue.size > 0) {
        const ref = queue.values().next().value;
        queue.delete(ref);
        let answer;
        try { answer = await deps.adopt({ item: ref }); } catch (e) { answer = { status: 500, body: { error: `graph adopt failed: ${errorText(e)}` } }; }
        if (stopped) return;
        status.lastArrivalAt = iso();
        if (answer && answer.status === 200) {
          for (const item of answer.body.data.items || []) store.addResult(record, item, { via: 'arrival', list: null, at: iso() });
          recordDirty = true;
        } else if (answer && answer.status >= 400 && answer.status < 500 && !(answer.body && answer.body.code === 'not-set-up')) {
          // An item adopt refuses doesn't stop the trigger: the record's problems only, as crowded (Amendment 2.3).
          store.addProblem(record, problemOf(answer), { at: iso() });
          recordDirty = true;
        } else {
          raise(problemOf(answer));
        }
        writeStatus();
      }
    } finally {
      lanesBusy -= 1;
    }
  }

  // ── sweeps (Decision 4) ──

  async function readHeaders() {
    const w = await deps.readWatchlist();
    if (w.missing && w.missing.length) return { missing: w.missing, headers: null };
    return { missing: [], headers: [...w.watchlist.keys()].sort() };
  }
  function askSweep() {
    if (stopped) return;
    if (sweepRunning) { sweepAsked = true; return; }
    if (sweepTimer) { timers.clearTimeout(sweepTimer); sweepTimer = null; }
    runSweep();
  }
  function scheduleSweep(atMs) {
    nextDueMs = atMs;
    if (sweepTimer) timers.clearTimeout(sweepTimer);
    sweepTimer = timers.setTimeout(() => { sweepTimer = null; askSweep(); }, Math.max(0, atMs - now()));
  }
  /** One header's part of a sweep: graph adopt { list }, then on through `next`. A problem that ends the sweep, or null. */
  async function sweepHeader(header, counts) {
    let inputs = { list: header };
    for (;;) {
      const answer = await deps.adopt(inputs);
      if (stopped) return null;
      if (answer.status === 409 && answer.body && answer.body.code === 'not-watched-list') return null; // removed meanwhile
      if (answer.status !== 200) return problemOf(answer);
      const data = answer.body.data;
      for (const item of data.items || []) {
        store.addResult(record, item, { via: 'sweep', list: header, at: iso() });
        if (counts[item.outcome] !== undefined) counts[item.outcome] += 1;
      }
      for (const c of data.crowded || []) {
        store.addProblem(record, { code: 'crowded', words: `second ${c.second} (${c.read} read): ${c.note}` }, { at: iso() });
      }
      recordDirty = true;
      if (!data.next) return null;
      // An answer that answered no item and whose next is the inputs just sent would repeat forever (Amendment 2.5).
      const sameAfter = data.next.after === undefined || data.next.after === null ? inputs.after === undefined : data.next.after === inputs.after;
      if ((data.items || []).length === 0 && data.next.until === inputs.until && sameAfter) {
        return { code: 'adopt-failed', words: `graph adopt made no progress on ${header} at second ${data.next.until}; the next sweep tries it again` };
      }
      inputs = { list: header, until: data.next.until };
      if (data.next.after !== undefined && data.next.after !== null) inputs.after = data.next.after;
    }
  }
  async function runSweep() {
    sweepRunning = true;
    const startedAt = now();
    writeStatus();
    const counts = { adopted: 0, skipped: 0, failed: 0 };
    let problem = null;
    try {
      const read = await readHeaders();
      if (stopped) return;
      if (read.missing.length) {
        problem = { code: 'not-set-up', words: `graph adopt can't run on this instance yet: ${read.missing.join('; ')}.` };
      } else {
        if (read.headers.join('\n') !== headers.join('\n')) {
          headers = read.headers;
          status.watching = [...headers];
          closeSubscription();
          subscribe();
        }
        for (const header of headers) {
          problem = await sweepHeader(header, counts);
          if (stopped) return;
          if (problem) break;
        }
      }
    } catch (e) {
      if (stopped) return;
      problem = { code: 'adopt-failed', words: `the sweep failed: ${errorText(e)}` };
    } finally {
      sweepRunning = false;
    }
    const finishedAt = now();
    status.lastSweep = { startedAt: iso(startedAt), finishedAt: iso(finishedAt), covered: problem === null, counts, headers: [...headers] };
    if (problem) {
      raise(problem);
    } else if (!(status.problem && status.problem.code === 'relay-unreachable' && headers.length > 0 && !status.connected)) {
      // A sweep that ends with no problem clears the rest; relay-unreachable clears at the next EOSE (A1.5).
      status.problem = null;
    }
    log(`sweep ${problem ? `ended by ${problem.code}` : 'covered'}: ${counts.adopted} adopted, ${counts.skipped} skipped, ${counts.failed} failed`);
    const due = problem ? finishedAt + Math.min(RETRY_MINUTES, sw.sweepMinutes) * MIN : startedAt + sw.sweepMinutes * MIN;
    flushRecord();
    if (sweepAsked) {
      sweepAsked = false;
      nextDueMs = null;
      writeStatus();
      runSweep();
      return;
    }
    scheduleSweep(due);
    writeStatus();
  }

  // ── the switch, the heartbeat and the record's timer ──

  const pollTimer = timers.setInterval(() => {
    const was = sw.sweepMinutes;
    sw = store.readSwitch();
    if (!sw.on) { finish(); return; }
    // A new interval applies to the sweep already due (AC2 "which the owner can change").
    if (sw.sweepMinutes !== was && sweepTimer && status.lastSweep) {
      const last = Date.parse(status.lastSweep.startedAt);
      if (status.lastSweep.covered) { scheduleSweep(last + sw.sweepMinutes * MIN); writeStatus(); }
    }
  }, SWITCH_POLL_MS);
  const heartbeatTimer = timers.setInterval(() => writeStatus(), HEARTBEAT_MS);
  const recordTimer = timers.setInterval(() => { if (recordDirty) flushRecord(); }, RECORD_FLUSH_MS);

  /** Off (Decision 1): close the subscription, write the record if it changed and the status, and end with 0. */
  function finish() {
    if (stopped) return;
    stopped = true;
    for (const t of [pollTimer, heartbeatTimer, recordTimer]) timers.clearInterval(t);
    if (sweepTimer) { timers.clearTimeout(sweepTimer); sweepTimer = null; }
    closeSubscription();
    nextDueMs = null;
    if (recordDirty) flushRecord(); // only when a line or a problem changed since the last write (Amendment 3.1)
    writeStatus();
    log('the switch is off: stopped');
    resolveDone(0);
  }

  (async () => {
    writeStatus();
    if (!sw.on) { finish(); return; }
    log(`started, sweeping every ${sw.sweepMinutes} minutes`);
    let read;
    try { read = await readHeaders(); } catch (e) { read = { missing: [], headers: [] }; log(`the Watchlist couldn't be read at start: ${errorText(e)}`); }
    if (stopped) return;
    if (read.headers && read.headers.length) {
      headers = read.headers;
      status.watching = [...headers];
      writeStatus();
      subscribe(); // the first sweep follows its EOSE
    } else {
      askSweep(); // nothing to subscribe to: the first sweep runs at once, and says why
    }
  })();

  return { done };
}

function defaultDeps() {
  return {
    subscribe: (opts) => require('../tagging-edges/realtime/subscription').subscribe(opts),
    /**
     * graph adopt, in-process, as `tapestry graph adopt` runs it (Decision 5): local, typed inputs, then its after-work.
     * The caller is held (story graph-operations-first-slice #126, ADR graph-operations-first-slice/0126 Decision 1): an
     * item into a concept the owner protects fails protected-concept, whoever turned the switch on. The change entry of
     * an item it adopts still records local.
     */
    async adopt(inputs) {
      const OPS = require('../../operations');
      const op = OPS.findOperation('graph', 'adopt');
      if (!op) return { status: 500, body: { success: false, code: 'failed', error: "graph adopt failed: it isn't in this instance's catalog" } };
      const answer = await OPS.callOperation(op, inputs, { via: 'cli', caller: { role: 'local', pubkey: null, held: true } }, { source: 'body' });
      await OPS.runAfterAnswer(answer.after, op);
      return { status: answer.status, body: answer.body };
    },
    /** The owner's Watchlist, as graph adopt reads it: setUp, then watchlistOf when nothing is missing. */
    async readWatchlist() {
      const A = require('../../operations/catalog/graph/_adopt');
      const graph = require('../../operations/graph');
      const read = (cypher, params) => graph.read(cypher, params);
      const set = await A.setUp(read);
      if (set.missing.length) return { missing: [...set.missing], watchlist: null };
      return { missing: [], watchlist: await A.watchlistOf(read, set.watchlist) };
    },
    now: () => Date.now(),
    timers: { setTimeout, clearTimeout, setInterval, clearInterval },
    store: require('./store'),
    log: (line) => console.log(line),
  };
}

function main() {
  const path = require('path');
  const state = require('../tagging-edges/state');
  const store = require('./store');
  // Only under the wrapper: fd 8 (run.sh's) must hold the exclusive flock on <dir>/daemon.lock, so one engine runs at
  // a time (Decision 1).
  if (!state.lockHeld(8, { file: path.join(store.stateDir(), 'daemon.lock') })) {
    console.error("[auto-adopt] refused: not started under the wrapper's lock (supervisord runs run.sh)");
    process.exit(2);
    return;
  }
  start(defaultDeps()).done.then((code) => process.exit(code));
}

if (require.main === module) main();

module.exports = { start, main, defaultDeps };
