'use strict';
/**
 * The rank reader's fake, for graph adopt's suites (story dlist-watchlist #4; ADR dlist-watchlist/0004 Decision 6 and
 * Implementation notes, "src/operations/catalog/graph/_rank.js").
 *
 * install({ root, file }) runs in the child process before the catalog loads (test/helpers/operationsHarness.js, for a
 * scenario's rankFake: { file }; test/helpers/externalCliServer.js, for spec.rankFake):
 *   - src/operations/catalog/graph/_rank.js's `defaultDeps` becomes one that answers the real defaultDeps() with its
 *     five reads replaced by fakes over the fixture in `file`. The module must export an object whose `defaultDeps()`
 *     adopt calls through that object at each call (as src/operations/catalog/import/_relay.js's connect is called), so
 *     assigning it replaces every dependency the rank reader has. A module that is missing, or exports no defaultDeps,
 *     stops the install with the reason, which the harness reports as its error.
 *   - Everything else defaultDeps gives (lookupNewest and treasureMapRelays from src/api/setup/status.js, mapGroups and
 *     winnerOf from src/lib/self-map, and whatever else the Implementer adds) is the real one, so the real reads of the
 *     Map, its winning provider and the newest assertion run over the fakes.
 *   - caps: { MAX_ITEMS, PAGE, BUDGET_MS, RANK_CUTOFF } in the fixture are set on adopt.js's declaration
 *     (src/operations/catalog/graph/adopt.js) before the catalog loads, which adopt reads through the declaration at
 *     each call (ADR Implementation notes: "on the declaration, so a suite can shorten them, as import nostr does with
 *     BUDGET_MS"). Left out, nothing is set.
 *
 * The five fakes (ADR Implementation notes' list):
 *   scanLocal(filter)                 the instance's local strfry: the fixture's `local` events that match the filter
 *                                     (relayFake.js's matches), newest first. It throws, as scanLocalStrict does for a
 *                                     scan that failed, when the filter's kinds include one listed in `localThrows`
 *   readRelay(url, filter)            an outside relay, by url: { status: 'ok', events, error: null } with the matching
 *                                     events of `relays[url].events`, or { status: 'unreachable', events: [], error }
 *                                     when the fixture lists no such relay or gives it status 'unreachable'
 *   isPublicRelayHostWithin(host)     true only for a host listed in `publicHosts`
 *   mapDefaultRelays()                the fixture's `mapDefaultRelays` (the server's current-Map relays)
 *   getConfigFromFile(key, fallback)  the fixture's `config[key]`, else the fallback
 *
 * The fixture file (writeFixture):
 *   { local: [event…], localThrows: [kind…], relays: { '<url>': { events: [event…], status: 'ok' | 'unreachable' } },
 *     publicHosts: [host…], mapDefaultRelays: [url…], config: { key: value }, caps: { … } }
 *
 * The log, <file>.log.jsonl: one JSON line for each call, { call, filter? , url?, host?, key?, threw? }, so a suite can
 * assert that no rank was read (the log is empty) or that each author's assertion was read once a call. readLog(file)
 * reads it back. Nothing here opens strfry, a socket or a DNS resolver.
 */

const fs = require('fs');
const path = require('path');
const { matches, newestFirst, normalize } = require('./relayFake');

const RANK_MODULE = 'src/operations/catalog/graph/_rank.js';
const DECL_MODULE = 'src/operations/catalog/graph/adopt.js';

function writeFixture(file, { local = [], localThrows = [], relays = {}, publicHosts = [], mapDefaultRelays = [], config = {}, caps = {} } = {}) {
  fs.writeFileSync(file, JSON.stringify({ local, localThrows, relays, publicHosts, mapDefaultRelays, config, caps }));
  fs.writeFileSync(`${file}.log.jsonl`, '');
  return file;
}
function readFixture(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function log(file, entry) { fs.appendFileSync(`${file}.log.jsonl`, `${JSON.stringify(entry)}\n`); }
function readLog(file) {
  const f = `${file}.log.jsonl`;
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
const clone = (x) => JSON.parse(JSON.stringify(x));

/** The five reads, over the fixture in `file`. */
function fakeReads(file) {
  return {
    async scanLocal(filter) {
      const fx = readFixture(file);
      const kinds = Array.isArray(filter && filter.kinds) ? filter.kinds : [];
      const threw = kinds.some((k) => (fx.localThrows || []).includes(k));
      log(file, { call: 'scanLocal', filter: clone(filter || {}), threw });
      if (threw) throw new Error('strfry scan exited with code 1 (the rank fake: localThrows)');
      return clone((fx.local || []).filter((e) => matches(filter, e)).sort(newestFirst));
    },
    async readRelay(url, filter) {
      const fx = readFixture(file);
      const relays = Object.fromEntries(Object.entries(fx.relays || {}).map(([k, v]) => [normalize(k), v]));
      const relay = relays[normalize(url)];
      const ok = !!relay && relay.status !== 'unreachable';
      log(file, { call: 'readRelay', url: normalize(url), filter: clone(filter || {}), ok });
      if (!ok) return { status: 'unreachable', events: [], error: `connection refused: ${url} (the rank fake)` };
      return { status: 'ok', events: clone((relay.events || []).filter((e) => matches(filter, e)).sort(newestFirst)), error: null };
    },
    async isPublicRelayHostWithin(host) {
      const fx = readFixture(file);
      const name = String(host || '').trim().toLowerCase();
      const answer = (fx.publicHosts || []).map((h) => String(h).toLowerCase()).includes(name);
      log(file, { call: 'isPublicRelayHostWithin', host: name, answer });
      return answer;
    },
    mapDefaultRelays() {
      const fx = readFixture(file);
      log(file, { call: 'mapDefaultRelays' });
      return clone(fx.mapDefaultRelays || []);
    },
    getConfigFromFile(key, fallback) {
      const fx = readFixture(file);
      const config = fx.config || {};
      return Object.prototype.hasOwnProperty.call(config, key) ? config[key] : fallback;
    },
  };
}

/** Put the fake in, in the child, before the catalog loads. */
function install({ root, file }) {
  const abs = path.join(root, RANK_MODULE);
  if (!fs.existsSync(abs)) {
    throw new Error(`${RANK_MODULE} does not exist yet (ADR dlist-watchlist/0004 Implementation notes: _rank.js's defaultDeps(), the seam the rank fake replaces)`);
  }
  const seam = require(abs);
  if (!seam || typeof seam.defaultDeps !== 'function') {
    throw new Error(`${RANK_MODULE} exports no defaultDeps(), the seam a suite replaces (ADR dlist-watchlist/0004 Implementation notes: "rankReader(deps) … and defaultDeps()")`);
  }
  const real = seam.defaultDeps;
  const reads = fakeReads(file);
  seam.defaultDeps = function defaultDeps() {
    const base = real.apply(this, arguments) || {};
    return { ...base, ...reads };
  };
  const caps = readFixture(file).caps || {};
  const named = ['MAX_ITEMS', 'PAGE', 'BUDGET_MS', 'RANK_CUTOFF'].filter((k) => Number.isFinite(caps[k]));
  if (named.length) {
    const declFile = path.join(root, DECL_MODULE);
    if (!fs.existsSync(declFile)) throw new Error(`${DECL_MODULE} does not exist yet (ADR dlist-watchlist/0004 Decision 1)`);
    const decl = require(declFile);
    for (const k of named) decl[k] = caps[k];
  }
}

/** The log's reads of one author's assertion: scanLocal and readRelay calls whose filter is kind 30382 with #d [author]. */
function assertionReads(entries, author) {
  return entries.filter((e) => (e.call === 'scanLocal' || e.call === 'readRelay') && e.filter && Array.isArray(e.filter.kinds)
    && e.filter.kinds.includes(30382) && Array.isArray(e.filter['#d']) && e.filter['#d'].includes(author));
}
/** The log's reads of the owner's Map: scanLocal and readRelay calls whose filter is kind 10040. */
function mapReads(entries) {
  return entries.filter((e) => (e.call === 'scanLocal' || e.call === 'readRelay') && e.filter && Array.isArray(e.filter.kinds) && e.filter.kinds.includes(10040));
}

module.exports = { writeFixture, readFixture, readLog, fakeReads, install, assertionReads, mapReads, RANK_MODULE, DECL_MODULE };
