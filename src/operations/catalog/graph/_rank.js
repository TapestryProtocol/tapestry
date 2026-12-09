'use strict';
/**
 * graph adopt's rank reader (story dlist-watchlist #4; ADR dlist-watchlist/0004 Decision 6 and Implementation notes):
 * an item's author's rank, as the owner's own Treasure Map says to read it.
 *
 *   defaultDeps()        the real reads, required lazily: scanLocal (the local strfry, strict), readRelay (an outside
 *                        relay, signatures verified), isPublicRelayHostWithin (the relay host guard), mapDefaultRelays,
 *                        getConfigFromFile, lookupNewest and treasureMapRelays (src/api/setup/status.js), and mapGroups
 *                        and winnerOf (src/lib/self-map). graph adopt calls it through this module's exports at each
 *                        call, so a suite replaces it (test/helpers/rankFake.js)
 *   rankReader(deps, { owner })  → rankOf(author) → { rank, detail }: rank a finite number, or null with detail
 *                        starting with the reason there is none (no-owner-map, map-unreadable, no-rank-provider,
 *                        no-assertion, assertion-unreadable). The Map is read once a reader, and each author once
 *
 * The owner's Map (kind 10040) is read as the setup checks read one: the local strfry first, then the current-Map
 * relays. Its provider for 30382:rank is the Map's most specific key that covers it (a broader 30382 or * counts, as the
 * Map's readers count it), and its first provider and relay are used. The assertion (kind 30382, d the author) is read
 * from the local strfry first, and only when that holds none from the relay the Map names for the provider, once the
 * relay host guard finds its host public. Nothing is stored: the next call reads again (CLAUDE.md principles 1–3).
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const PROBE = Object.freeze({ kind: 30382, scope: Object.freeze({ type: 'metric', metric: 'rank' }) });

/** The real dependencies, required lazily so the catalog loads with nothing opened. */
function defaultDeps() {
  const status = () => require('../../../api/setup/status');
  const selfMap = () => require('../../../lib/self-map');
  return {
    scanLocal: (filter) => status().scanLocalStrict(filter),
    readRelay: (url, filter) => require('../../../api/_shared/relaySource').readRelayEvents(url, filter),
    isPublicRelayHostWithin: (host) => require('../../../utils/relayHostGuard').isPublicRelayHostWithin(host),
    mapDefaultRelays: () => require('../../../api/export/nip85/currentMap').defaultRelays(),
    getConfigFromFile: (key, fallback) => require('../../../utils/config').getConfigFromFile(key, fallback),
    lookupNewest: (query, deps) => status().lookupNewest(query, deps),
    treasureMapRelays: (deps) => status().treasureMapRelays(deps),
    mapGroups: (event) => selfMap().mapGroups(event),
    winnerOf: (candidates, probe, keyOf) => selfMap().winnerOf(candidates, probe, keyOf),
  };
}

const words = (err) => (err && err.message) || String(err);

/** The newest of `events` by NIP-01's rule: the later created_at, on a tie the lower id. */
function newest(events) {
  let best = null;
  for (const e of events) {
    if (!best || e.created_at > best.created_at || (e.created_at === best.created_at && String(e.id) < String(best.id))) best = e;
  }
  return best;
}

/** The owner's Map's provider for rank → { provider, relay } or { detail } (why there is none). */
async function providerOf(deps, owner) {
  if (!owner) return { detail: 'no-owner-map: the instance has no owner configured, so it has no Map to read' };
  let got;
  try {
    got = await deps.lookupNewest({ kind: 10040, pubkey: owner, relays: deps.treasureMapRelays(deps) }, deps);
  } catch (err) {
    return { detail: `map-unreadable: the owner's Treasure Map couldn't be read (${words(err)})` };
  }
  // ADR 0004 Amendment 1, item 2: a lookup that didn't finish may have missed a Map that exists.
  if (!got || !got.finished) return { detail: `map-unreadable: the owner's Treasure Map couldn't be read (${(got && got.reason) || 'unknown'})` };
  if (!got.event) return { detail: "no-owner-map: the owner has no Treasure Map (kind 10040) on this instance's relay or the current-Map relays" };
  const winner = deps.winnerOf(deps.mapGroups(got.event), PROBE, (g) => g.key);
  if (!winner || !winner.providers.length) return { detail: "no-rank-provider: the owner's Treasure Map names no provider of 30382:rank" };
  return { provider: winner.providers[0], relay: winner.relays[0] || null };
}

/** One assertion's rank → { rank } or { detail }. */
function rankIn(event, provider) {
  const t = (event.tags || []).find((x) => Array.isArray(x) && x[0] === 'rank');
  const n = t && typeof t[1] === 'string' && t[1].trim() !== '' ? Number(t[1]) : NaN;
  if (!Number.isFinite(n)) return { rank: null, detail: `assertion-unreadable: ${provider}'s Trusted Assertion ${event.id} has no rank tag that is a number` };
  return { rank: n, detail: null };
}

function rankReader(deps, { owner }) {
  let map = null;
  const cache = new Map();

  async function read(author) {
    if (!map) map = providerOf(deps, owner);
    const p = await map;
    if (!p.provider) return { rank: null, detail: p.detail };
    const filter = { kinds: [30382], authors: [p.provider], '#d': [author] };
    const mine = (e) => e && e.kind === 30382 && e.pubkey === p.provider && Array.isArray(e.tags) && e.tags.some((t) => Array.isArray(t) && t[0] === 'd' && t[1] === author);
    let local;
    try {
      local = await deps.scanLocal(filter);
    } catch (err) {
      return { rank: null, detail: `assertion-unreadable: this instance's relay couldn't be scanned for ${p.provider}'s Trusted Assertion (${words(err)})` };
    }
    const held = (Array.isArray(local) ? local : []).filter(mine);
    if (held.length) return rankIn(newest(held), p.provider);
    if (!p.relay) return { rank: null, detail: `no-assertion: ${p.provider} has no Trusted Assertion for ${author} on this instance's relay, and the owner's Map names no relay for it` };
    let host = null;
    try { host = new URL(p.relay).hostname; } catch { host = null; }
    if (!host) return { rank: null, detail: `assertion-unreadable: the relay the owner's Map names for ${p.provider}, ${p.relay}, isn't a URL that can be read` };
    // ADR 0004 Amendment 1, item 3: a relay that isn't read leaves the assertion unknown.
    if (!(await deps.isPublicRelayHostWithin(host))) return { rank: null, detail: `assertion-unreadable: the relay the owner's Map names for ${p.provider}, ${p.relay}, is on a host that isn't public, so it isn't read` };
    let answer;
    try { answer = await deps.readRelay(p.relay, filter); } catch (err) { answer = { status: 'unreachable', error: words(err) }; }
    if (!answer || answer.status !== 'ok') return { rank: null, detail: `assertion-unreadable: ${p.relay} couldn't be read (${(answer && answer.error) || 'unknown'})` };
    const found = (Array.isArray(answer.events) ? answer.events : []).filter(mine);
    if (!found.length) return { rank: null, detail: `no-assertion: ${p.provider} has no Trusted Assertion for ${author}, on this instance's relay or on ${p.relay}` };
    return rankIn(newest(found), p.provider);
  }

  return function rankOf(author) {
    if (!cache.has(author)) cache.set(author, read(author));
    return cache.get(author);
  };
}

module.exports = { defaultDeps, rankReader, PROBE };
