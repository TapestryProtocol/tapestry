'use strict';
/**
 * owner-assistant #3 (Loom G5.9.c): the owner's scores move to their own Tapestry Assistant. This suite covers the
 * server's half: the one derived state ("handed over"), the hand-over route the score run asks first, the self-Map step
 * it runs through the switch's own press, the keys the publishers sign with, the loader's delegates and the two route
 * table entries.
 *
 * Story: engineering-team/stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md
 * ADR:   engineering-team/decisions/owner-assistant/0006-the-score-run-asks-the-control-panel-which-keys-sign-and-the-sba-hands-over-through-its-own-switch.md
 * Plan:  engineering-team/stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.test-plan.md
 *
 * Stack-free. Every side effect goes through the deps the plan's § Seams names (scanLocal, readRelay, the key lookups,
 * fetch, syncScoreClaims, gatherSelfMap, applySelfMap, readSelfMapChoice, now), stood in for and recorded.
 *
 *   M1..M7   scoresMoved: activate's literal rows for their own key, and the self-Map engine's duties for the SBA
 *   E1..E2   scoreSelfEntries: the self-entries that win a kind-30382 probe, scope keys included
 *   S1..S6   readOwnerScoresState: nothing read before the ask; the Map, their own key's landed scores, handedOver
 *   P1..P4   ownerScoresProviderFor: the key a Map's 30382 rows name
 *   O1..O3   ownerScoresColumnsPubkey: their own key from the hand-over on, memoized 60 seconds, a failure never kept
 *   H1..H10  POST /api/owner-scores/hand-over: who may call it, and which keys sign in each state
 *   T1       GET /api/owner-scores/status
 *   C1..C8   syncScoreClaims: only the score part triggers a press, with the remembered choice, inside the lock
 *   G1..G6   ownerScoreSigners: the route's answer, the fallback, never the SBA under their own key's name
 *   K1..K3   publish_kind30382.js: a module that runs only as a script, one event per user per key
 *   L1..L2   the legacy publishers
 *   D1..D2   the loader's owner delegates
 *   W1..W2   the route table and the registration
 *   N1       nothing deleted
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. None pins today's behavior.
 *
 * Round 1 (review round 1, non-blocking 1, M15): L3 runs the deprecated publisher's refusal, not just its source. The
 * strict-read tests for blocking 3 are OA1..OA3 in test/assistant-self-map-publish.test.js, beside the press's world.
 * L3 FAILS until round 1 is built.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(ROOT, p);
const LIB_OWNER_SCORES = path.join(ROOT, 'src/lib/owner-scores.js');
const LIB_SELF_MAP = path.join(ROOT, 'src/lib/self-map/index.js');
const API_OWNER_SCORES = path.join(ROOT, 'src/api/owner-scores/index.js');
const SELF_MAP_PUBLISH = path.join(ROOT, 'src/api/assistant/selfMapPublish.js');
const SIGNERS = path.join(ROOT, 'src/algos/nip85/ownerScoreSigners.js');
const PUBLISH = path.join(ROOT, 'src/algos/nip85/publish_kind30382.js');
const LEGACY_PUBLISH = path.join(ROOT, 'src/algos/nip85/brainstorm-publish-kind30382.js');
const DEPRECATED_PUBLISH = path.join(ROOT, 'src/algos/nip85/publish_nip85_30382.js');
const LOADER = path.join(ROOT, 'src/algos/nip85/loadScoresIntoMeilisearch.js');
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');
const API_INDEX = path.join(ROOT, 'src/api/index.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const src = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
const nostr = () => require(require.resolve('nostr-tools', { paths: [ROOT] }));

const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const CUST = '6f'.repeat(32);
const THIRD = '9c'.repeat(32);
const RELAY = 'wss://relay.tapestry.example.com';
const NOW_MS = 1_790_000_000_000;
const METRICS = ['rank', 'followers', 'personalizedGrapeRank_influence', 'personalizedGrapeRank_average', 'personalizedGrapeRank_confidence',
  'personalizedGrapeRank_input', 'personalizedPageRank', 'verifiedFollowerCount', 'verifiedMuterCount', 'verifiedReporterCount', 'hops'];

function keypair() {
  const { generateSecretKey, getPublicKey, nip19 } = nostr();
  const sk = generateSecretKey();
  const pubkey = getPublicKey(sk);
  return { privkey: Buffer.from(sk).toString('hex'), pubkey, npub: nip19.npubEncode(pubkey), nsec: nip19.nsecEncode(sk) };
}
const SBA_KEY = keypair();
const OWN_KEY = keypair();
const SBA = SBA_KEY.pubkey;
const OWN = OWN_KEY.pubkey;
const who = (pk) => (pk === SBA ? 'the SBA' : pk === OWN ? "the owner's own key" : show(pk));

async function quiet(fn) {
  const saved = { log: console.log, error: console.error, warn: console.warn };
  console.log = () => {}; console.error = () => {}; console.warn = () => {};
  try { return await fn(); } finally { Object.assign(console, saved); }
}
function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}

/** Load a module fresh, or fail with what the ADR says it holds. */
function load(abs, what) {
  assert(fs.existsSync(abs), `${rel(abs)} does not exist yet. ${what}`);
  delete require.cache[require.resolve(abs)];
  try { return require(abs); } catch (err) { throw new Error(`${rel(abs)} must load stack-free — ${String(err.message).split('\n')[0]}`); }
}
function need(mod, name, file, what) {
  assert(mod && typeof mod[name] === 'function', `${rel(file)} must export ${name}() (${what})`);
  return mod[name];
}
const libScores = () => load(LIB_OWNER_SCORES, 'ADR owner-assistant/0006 decision 1: the pure scoresMoved.');
const apiScores = () => load(API_OWNER_SCORES, 'ADR owner-assistant/0006 decisions 1 and 2: readOwnerScoresState, ownerScoresProviderFor, ownerScoresColumnsPubkey, createOwnerScoresHandlers.');

// ── fixtures ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A kind 10040 by the owner with these tags. */
const mapOf = (tags, createdAt = 1_789_000_000) => ({ id: 'ab'.repeat(32), kind: 10040, pubkey: OWNER, created_at: createdAt, tags, content: '' });
/** The eleven 30382:<metric> rows the builder writes, naming `pk`. */
const scoreRows = (pk, relay = RELAY) => METRICS.map((m) => [`30382:${m}`, pk, relay]);
const OTHER_ROWS = [['30392', SBA, RELAY], ['39998:dlist-header', SBA, RELAY], ['30393:ab', THIRD, 'wss://x.example']];
const MOVED_MAP = mapOf([...scoreRows(OWN), ...OTHER_ROWS]);
const SBA_MAP = mapOf([...scoreRows(SBA), ...OTHER_ROWS]);
const score = (author, createdAt = 1_789_999_000) => ({ id: 'cd'.repeat(32), kind: 30382, pubkey: author, created_at: createdAt, tags: [['d', THIRD], ['rank', '50']], content: '' });

/**
 * One instance's world: whether the owner has asked, the owner's newest Map (null: none; 'throw': the local read fails),
 * whether their own key has landed scores here, whether its private key reads. Every read is recorded in `calls`.
 */
function world(opts = {}) {
  const w = {
    asked: opts.asked !== undefined ? opts.asked : true,
    map: opts.map === undefined ? MOVED_MAP : opts.map,
    ownLanded: opts.ownLanded !== undefined ? opts.ownLanded : true,
    ownKeyReads: opts.ownKeyReads !== undefined ? opts.ownKeyReads : true,
    clock: { t: NOW_MS },
  };
  const calls = { scanLocal: [], readRelay: [], ownKeys: 0, sbaKeys: 0, assistantKeys: [], sync: [] };
  const deps = {
    getConfigFromFile: (k, f) => ({ BRAINSTORM_OWNER_PUBKEY: OWNER, BRAINSTORM_RELAY_URL: RELAY, BRAINSTORM_NIP85_HOME_RELAY: RELAY }[k] ?? f),
    hasAskedForOwnAssistant: async (pk) => pk === OWNER && w.asked,
    getOwnerAssistantPubkey: () => SBA,
    getOwnerAssistantKeys: async () => { calls.sbaKeys += 1; return { ...SBA_KEY }; },
    getOwnAssistantPubkeyFor: async (pk) => (pk === OWNER ? (w.asked ? OWN : SBA) : CUST),
    getOwnAssistantKeys: async (pk) => {
      calls.ownKeys += 1;
      if (pk !== OWNER) return null;
      if (!w.asked) return { ...SBA_KEY };
      return w.ownKeyReads ? { ...OWN_KEY } : null;
    },
    getAssistantKeys: async (pk) => { calls.assistantKeys.push(pk); return pk === OWNER ? { ...SBA_KEY } : { pubkey: CUST.replace(/6f/g, '7e'), privkey: '11'.repeat(32) }; },
    scanLocal: async (filter) => {
      calls.scanLocal.push(filter);
      const kinds = filter.kinds || [];
      if (kinds.includes(10040)) {
        if (w.map === 'throw') throw new Error('fixture: strfry scan failed');
        return w.map && (filter.authors || []).includes(OWNER) ? [w.map] : [];
      }
      if (kinds.includes(30382)) return (filter.authors || []).includes(OWN) && w.ownLanded ? [score(OWN)] : [];
      return [];
    },
    readRelay: async (url, filter) => { calls.readRelay.push({ url, filter }); return { status: 'ok', events: [], error: null }; },
    mapDefaultRelays: () => [],
    readConfiguredRelays: () => [],
    now: () => w.clock.t,
    privkeyBytesOf: (hex) => Uint8Array.from(Buffer.from(hex, 'hex')),
    syncScoreClaims: async (input) => {
      calls.sync.push({ viewer: input.viewer, assistantPubkey: input.assistantPubkey, hasKey: !!input.privkeyBytes });
      const out = (opts.sync && opts.sync[input.assistantPubkey]) || { ok: true, published: false, claimsScores: input.assistantPubkey === OWN };
      if (out === 'throw') throw new Error('fixture: the self-Map step threw');
      return out;
    },
  };
  return { w, deps, calls };
}
const ownerReq = (extra = {}) => ({ session: { authenticated: true, pubkey: OWNER }, body: {}, query: {}, ...extra });
const adminReq = () => ({ session: { authenticated: true, pubkey: ADMIN }, body: {}, query: {} });
const localReq = () => ({ session: {}, localTrusted: true, body: {}, query: {} });

// ── M: scoresMoved ────────────────────────────────────────────────────────────────────────────────────────────────

function moved(mapEvent) {
  const fn = need(libScores(), 'scoresMoved', LIB_OWNER_SCORES, 'ADR 0006 decision 1');
  return fn({ mapEvent, ownPubkey: OWN, sbaPubkey: SBA });
}

test('M1: a Map whose eleven 30382 rows name their own key, with the SBA kept for lists and curation, has moved (ADR 0006 decisions 1, 2C)', () => {
  assert(moved(MOVED_MAP) === true, 'the builder\'s Map after the move: every 30382 row names their own key, the 30392 and dlist entries the SBA');
});

test('M2: a Map that still names the SBA for rank or followers has not moved', () => {
  assert(moved(SBA_MAP) === false, 'every score row names the SBA');
  const half = mapOf([['30382:rank', OWN, RELAY], ['30382:followers', SBA, RELAY]]);
  assert(moved(half) === false, 'rank names their own key but followers the SBA');
});

test('M3: no Map, or a Map with no score rows, has not moved', () => {
  assert(moved(null) === false, 'no Map');
  assert(moved(mapOf(OTHER_ROWS)) === false, 'a Map with lists and curation only');
});

test('M4: rank and followers naming their own key is not enough while a scope key still gives the SBA scores (*, 3038x, 30382)', () => {
  const wrong = [];
  for (const scope of ['*', '3038x', '30382']) {
    const m = mapOf([['30382:rank', OWN, RELAY], ['30382:followers', OWN, RELAY], [scope, SBA, RELAY]]);
    if (moved(m) !== false) wrong.push(scope);
  }
  assert(wrong.length === 0, `under § 6 these still give the SBA the other metrics, so the SBA must keep publishing: ${show(wrong)}`);
});

test('M5: a score row left with the SBA, or the SBA named as an Alternate, keeps it publishing', () => {
  const hops = mapOf([...scoreRows(OWN).filter((t) => t[0] !== '30382:hops'), ['30382:hops', SBA, RELAY]]);
  assert(moved(hops) === false, '30382:hops still names the SBA');
  const alt = mapOf([...scoreRows(OWN), ['30382:rank', SBA, RELAY]]);
  assert(moved(alt) === false, 'the SBA as Alternate for rank still has the duty (§ 9: Preferred or Alternate)');
});

test('M6: the other metrics given to a third party, with rank and followers naming their own key, has moved: the SBA has no score duty', () => {
  const m = mapOf([['30382:rank', OWN, RELAY], ['30382:followers', OWN, RELAY], ...METRICS.slice(2).map((x) => [`30382:${x}`, THIRD, RELAY]), ...OTHER_ROWS]);
  assert(moved(m) === true, 'nothing gives the SBA a 30382 insight');
});

test('M7: scoresMoved is pure: CommonJS, no I/O module, no process.env', () => {
  const s = src(LIB_OWNER_SCORES);
  assert(s, `${rel(LIB_OWNER_SCORES)} does not exist yet`);
  const wrong = ['fs', 'child_process', 'net', 'http', 'https', 'ws'].filter((m) => new RegExp(`require\\(\\s*['"]${m}['"]`).test(s));
  if (/process\.env/.test(s)) wrong.push('process.env');
  assert(wrong.length === 0, `the pure module reads nothing: ${show(wrong)}`);
});

// ── E: scoreSelfEntries ───────────────────────────────────────────────────────────────────────────────────────────

test('E1: scoreSelfEntries keeps the self-entries that win a kind-30382 insight, metric keys and scope keys alike', () => {
  const lib = load(LIB_SELF_MAP, 'the self-Map library');
  const fn = need(lib, 'scoreSelfEntries', LIB_SELF_MAP, 'ADR 0006 decision 2, the score part');
  const entries = [
    { key: '30382:rank', relay: RELAY }, { key: '*', relay: RELAY }, { key: '3038x', relay: RELAY }, { key: '30382', relay: RELAY },
    { key: '30392', relay: RELAY }, { key: '39998', relay: RELAY }, { key: '30383', relay: RELAY },
  ];
  const got = fn(entries).map((e) => e.key).sort();
  assert(show(got) === show(['*', '30382', '30382:rank', '3038x']), `want the four that win a 30382 insight, got ${show(got)}`);
});

test('E2: scoreSelfEntries of none, or of non-score entries only, is empty', () => {
  const fn = need(load(LIB_SELF_MAP, 'the self-Map library'), 'scoreSelfEntries', LIB_SELF_MAP, 'ADR 0006 decision 2');
  assert(Array.isArray(fn([])) && fn([]).length === 0, 'none');
  assert(fn([{ key: '30392', relay: RELAY }, { key: '39998:dlist-header', relay: RELAY }]).length === 0, 'lists and concepts only');
});

// ── S: readOwnerScoresState ───────────────────────────────────────────────────────────────────────────────────────

async function state(opts) {
  const { deps, calls } = world(opts);
  const fn = need(apiScores(), 'readOwnerScoresState', API_OWNER_SCORES, 'ADR 0006 decision 1');
  return { s: await quiet(() => fn(deps)), calls };
}

test('S1: before the ask nothing is read: not asked, not handed over, their own key the SBA, no Map and no score lookup (AC-1)', async () => {
  const { s, calls } = await state({ asked: false });
  assert(s && s.finished === true && s.asked === false && s.handedOver === false, `got ${show(s)}`);
  assert(s.ownPubkey === SBA && s.sbaPubkey === SBA, `before the ask their own key is the SBA; got own ${who(s.ownPubkey)}, sba ${who(s.sbaPubkey)}`);
  assert(calls.scanLocal.length === 0 && calls.readRelay.length === 0, `an owner who hasn't asked costs no read; got ${show(calls.scanLocal)}`);
});

test('S2: asked, a moved Map, and their own key\'s scores landed here: handed over', async () => {
  const { s, calls } = await state({});
  assert(s.finished === true && s.asked === true && s.moved === true && s.ownScoresLanded === true && s.handedOver === true, `got ${show(s)}`);
  assert(s.ownPubkey === OWN && s.sbaPubkey === SBA, `got own ${who(s.ownPubkey)}, sba ${who(s.sbaPubkey)}`);
  const mapRead = calls.scanLocal.some((f) => (f.kinds || []).includes(10040) && (f.authors || []).includes(OWNER));
  const landedRead = calls.scanLocal.some((f) => (f.kinds || []).includes(30382) && show(f.authors) === show([OWN]));
  assert(mapRead && landedRead, `the owner's Map and their own key's 30382s are both read locally; got ${show(calls.scanLocal)}`);
});

test('S3: a moved Map before their own key has landed scores is not yet handed over', async () => {
  const { s } = await state({ ownLanded: false });
  assert(s.moved === true && s.ownScoresLanded === false && s.handedOver === false, `got ${show(s)}`);
});

test('S4: a Map naming the SBA is not moved, and not handed over', async () => {
  const { s } = await state({ map: SBA_MAP });
  assert(s.finished === true && s.moved === false && s.handedOver === false, `got ${show(s)}`);
});

test('S5: a Map read that does not finish answers finished: false, never handed over', async () => {
  const { s } = await state({ map: 'throw' });
  assert(s.finished === false && s.handedOver !== true && s.asked === true, `got ${show(s)}`);
});

test('S6: their own key\'s private key that cannot be read answers finished: false', async () => {
  const { s } = await state({ ownKeyReads: false });
  assert(s.finished === false && s.handedOver !== true, `got ${show(s)}`);
});

// ── P: ownerScoresProviderFor ─────────────────────────────────────────────────────────────────────────────────────

async function provider(pubkey, opts) {
  const { deps } = world(opts);
  const fn = need(apiScores(), 'ownerScoresProviderFor', API_OWNER_SCORES, 'ADR 0006 decisions 1 and 4');
  return quiet(() => fn(pubkey, deps));
}

test('P1: for the owner who has asked and whose own key has landed scores, the Map\'s score rows name their own key (AC-3, ADR 0006 decision 4)', async () => {
  const got = await provider(OWNER, {});
  assert(got === OWN, `want their own key, got ${who(got)}`);
});

test('P2: before their own key has landed scores, the rows still name the SBA, which still signs them (story correction 1)', async () => {
  const got = await provider(OWNER, { ownLanded: false, map: SBA_MAP });
  assert(got === SBA, `want the SBA, got ${who(got)}`);
});

test('P3: for an owner who hasn\'t asked, the SBA, as today (AC-1)', async () => {
  const got = await provider(OWNER, { asked: false });
  assert(got === SBA, `want the SBA, got ${who(got)}`);
});

test('P4: for anyone else, what getAssistantKeys gives, as today', async () => {
  const { deps, calls } = world({});
  const fn = need(apiScores(), 'ownerScoresProviderFor', API_OWNER_SCORES, 'ADR 0006 decision 1');
  const got = await quiet(() => fn(CUST, deps));
  assert(got === CUST.replace(/6f/g, '7e') && calls.assistantKeys.includes(CUST), `want the customer's own key from getAssistantKeys, got ${show(got)} (asked ${show(calls.assistantKeys)})`);
});

// ── O: ownerScoresColumnsPubkey ───────────────────────────────────────────────────────────────────────────────────

test('O1: search reads their own key\'s columns from the hand-over on, and the SBA\'s before it (AC-6)', async () => {
  const mod = apiScores();
  const fn = need(mod, 'ownerScoresColumnsPubkey', API_OWNER_SCORES, 'ADR 0006 decision 5');
  if (typeof mod.resetMemo === 'function') mod.resetMemo();
  const after = await quiet(() => fn(world({}).deps));
  if (typeof mod.resetMemo === 'function') mod.resetMemo();
  const before = await quiet(() => fn(world({ ownLanded: false }).deps));
  if (typeof mod.resetMemo === 'function') mod.resetMemo();
  const notAsked = await quiet(() => fn(world({ asked: false }).deps));
  assert(after === OWN && before === SBA && notAsked === SBA, `want own / SBA / SBA; got ${who(after)} / ${who(before)} / ${who(notAsked)}`);
});

test('O2: the answer is memoized for 60 seconds, and read again after', async () => {
  const mod = apiScores();
  const fn = need(mod, 'ownerScoresColumnsPubkey', API_OWNER_SCORES, 'ADR 0006 decision 5');
  assert(typeof mod.resetMemo === 'function', `${rel(API_OWNER_SCORES)} must export resetMemo() for tests (ADR 0006 Implementation notes)`);
  mod.resetMemo();
  const { w, deps, calls } = world({});
  await quiet(() => fn(deps));
  const first = calls.scanLocal.length;
  w.clock.t += 59_000;
  await quiet(() => fn(deps));
  assert(first > 0 && calls.scanLocal.length === first, `within a minute no second read; reads ${first} then ${calls.scanLocal.length}`);
  w.clock.t += 2_000;
  w.map = SBA_MAP;
  const later = await quiet(() => fn(deps));
  assert(calls.scanLocal.length > first && later === SBA, `after a minute it reads again and follows the newer Map; got ${who(later)}`);
});

test('O3: a failed read falls back to the SBA and is not memoized', async () => {
  const mod = apiScores();
  const fn = need(mod, 'ownerScoresColumnsPubkey', API_OWNER_SCORES, 'ADR 0006 decision 5');
  assert(typeof mod.resetMemo === 'function', `${rel(API_OWNER_SCORES)} must export resetMemo()`);
  mod.resetMemo();
  const { w, deps } = world({ map: 'throw' });
  const failed = await quiet(() => fn(deps));
  w.map = MOVED_MAP;
  const next = await quiet(() => fn(deps));
  assert(failed === SBA && next === OWN, `want the SBA on failure, then their own key at once; got ${who(failed)} then ${who(next)}`);
});

// ── H: the hand-over route ────────────────────────────────────────────────────────────────────────────────────────

async function handOver(req, opts) {
  const { deps, calls } = world(opts);
  const make = need(apiScores(), 'createOwnerScoresHandlers', API_OWNER_SCORES, 'ADR 0006 decision 2');
  const h = make(deps);
  assert(h && typeof h.handleHandOver === 'function' && typeof h.handleStatus === 'function', 'createOwnerScoresHandlers(deps) answers { handleHandOver, handleStatus }');
  const res = response();
  await quiet(() => h.handleHandOver(req, res));
  return { res, body: res.body || {}, calls };
}

test('H1: an admin is refused 403, and nothing is read or signed: nobody but the owner signs as the SBA', async () => {
  const { res, calls } = await handOver(adminReq(), {});
  assert(res.statusCode === 403 && res.body && res.body.success === false, `want 403, got ${res.statusCode} ${show(res.body)}`);
  assert(calls.sync.length === 0 && calls.sbaKeys === 0 && calls.ownKeys === 0, `no self-Map step and no key read; got ${show(calls)}`);
});

test('H2: a caller with no session and not on loopback is refused, and nothing runs', async () => {
  const { res, calls } = await handOver({ session: {}, body: {}, query: {} }, {});
  assert(res.statusCode === 401 || res.statusCode === 403, `want 401 or 403, got ${res.statusCode}`);
  assert(calls.sync.length === 0 && calls.sbaKeys === 0, `nothing runs; got ${show(calls)}`);
});

test('H3: before the ask: the SBA signs alone, and no self-Map step runs (AC-1)', async () => {
  const { res, body, calls } = await handOver(localReq(), { asked: false });
  assert(res.statusCode === 200 && body.success === true, `the loopback caller is answered; got ${res.statusCode} ${show(body)}`);
  assert(body.ownSigns === false && body.sbaSigns === true && body.asked === false, `got ${show(body)}`);
  assert(calls.sync.length === 0, `no self-Map step before the ask; got ${show(calls.sync)}`);
});

test('H4: asked, Map not moved: both keys sign; only their own key\'s self-Map step runs (AC-2)', async () => {
  const { res, body, calls } = await handOver(ownerReq(), { map: SBA_MAP });
  assert(res.statusCode === 200 && body.ownSigns === true && body.sbaSigns === true && body.handedOver === false, `got ${res.statusCode} ${show(body)}`);
  assert(calls.sync.length === 1 && calls.sync[0].assistantPubkey === OWN && calls.sync[0].viewer === OWNER && calls.sync[0].hasKey,
    `one step, their own key's, with the owner as viewer and its key; got ${show(calls.sync)}`);
});

test('H5: handed over, the SBA\'s step leaves no score claim: only their own key signs (AC-4)', async () => {
  const { body, calls } = await handOver(localReq(), { sync: { [SBA]: { ok: true, published: true, claimsScores: false } } });
  assert(body.success === true && body.handedOver === true && body.ownSigns === true && body.sbaSigns === false, `got ${show(body)}`);
  const order = calls.sync.map((c) => who(c.assistantPubkey));
  assert(show(order) === show(["the owner's own key", 'the SBA']), `their own key's step, then the SBA's; got ${show(order)}`);
  const sba = calls.sync[1];
  assert(sba.viewer === OWNER && sba.hasKey, `the SBA's step has the owner as viewer and the SBA's key; got ${show(sba)}`);
});

test('H6: handed over, but the SBA\'s remembered choice cannot be read: the SBA keeps signing this run', async () => {
  const { body } = await handOver(localReq(), { sync: { [SBA]: { ok: false, reason: 'choice-unknown', claimsScores: true } } });
  assert(body.sbaSigns === true && body.ownSigns === true, `got ${show(body)}`);
});

test('H7: handed over, but the SBA\'s newest self-Map still claims scores: the SBA keeps signing', async () => {
  const { body } = await handOver(localReq(), { sync: { [SBA]: { ok: true, published: false, claimsScores: true } } });
  assert(body.sbaSigns === true, `the SBA never stops while its self-Map claims scores; got ${show(body)}`);
});

test('H8: a Map read that does not finish fails safe: both sign, and the SBA\'s step does not run', async () => {
  const { body, calls } = await handOver(localReq(), { map: 'throw' });
  assert(body.sbaSigns === true && body.ownSigns === true, `got ${show(body)}`);
  assert(!calls.sync.some((c) => c.assistantPubkey === SBA), `no SBA step; got ${show(calls.sync)}`);
});

test('H9: a self-Map step that throws never answers sbaSigns: false', async () => {
  const { res, body } = await handOver(localReq(), { sync: { [SBA]: 'throw' } });
  assert(!(res.statusCode === 200 && body.success === true && body.sbaSigns === false), `a throw keeps the SBA signing; got ${res.statusCode} ${show(body)}`);
});

test('H10: a moved Map before their own key has landed scores: both sign, no SBA step (story correction 1)', async () => {
  const { body, calls } = await handOver(localReq(), { ownLanded: false });
  assert(body.sbaSigns === true && body.ownSigns === true && body.handedOver === false, `got ${show(body)}`);
  assert(!calls.sync.some((c) => c.assistantPubkey === SBA), `no SBA step; got ${show(calls.sync)}`);
});

test('T1: GET /api/owner-scores/status answers asked, handedOver and the SBA\'s pubkey, and no private key', async () => {
  const { deps } = world({});
  const h = need(apiScores(), 'createOwnerScoresHandlers', API_OWNER_SCORES, 'ADR 0006 decision 5')(deps);
  const res = response();
  await quiet(() => h.handleStatus(ownerReq(), res));
  const b = res.body || {};
  assert(res.statusCode === 200 && b.success === true && b.asked === true && b.handedOver === true && b.sbaPubkey === SBA, `got ${res.statusCode} ${show(b)}`);
  assert(!/privkey|nsec/.test(show(b)), `no private key in the answer; got ${show(b)}`);
});

// ── C: syncScoreClaims ────────────────────────────────────────────────────────────────────────────────────────────

/**
 * syncScoreClaims over stand-ins: `found` the self-entries the assistant's newest self-Map has, `shouldSay` what it
 * should say, `choice` the remembered choice, `applied` what the press answers.
 */
async function sync(opts = {}) {
  const mod = load(SELF_MAP_PUBLISH, 'the self-Map press');
  const fn = need(mod, 'syncScoreClaims', SELF_MAP_PUBLISH, 'ADR 0006 decision 2');
  const calls = { gather: [], apply: [], choice: [] };
  const A = opts.assistant || SBA;
  const deps = {
    readSelfMapChoice: (pk) => { calls.choice.push(pk); return opts.choice === undefined ? true : opts.choice; },
    gatherSelfMap: async (input) => {
      calls.gather.push(input);
      if (opts.gate) await opts.gate;
      if (opts.unfinished) return { answer: { finished: false, reason: 'no-relay-answered' }, lookup: null };
      return {
        answer: { finished: true, shouldSay: opts.shouldSay || [], published: { selfEntries: opts.found || [] }, current: false },
        lookup: { finished: true, latest: null, published: { selfEntries: opts.found || [] } },
      };
    },
    applySelfMap: async (input) => {
      calls.apply.push({ viewer: input.viewer, assistantPubkey: input.assistantPubkey, on: input.on, hasKey: !!input.privkeyBytes });
      if (opts.applied) return opts.applied;
      const entries = input.on ? (opts.shouldSay || []) : [];
      return { result: { ok: true, on: input.on, published: true, entries } };
    },
  };
  const out = await quiet(() => fn({ viewer: OWNER, assistantPubkey: A, privkeyBytes: new Uint8Array(32) }, deps));
  return { out, calls, mod };
}
const RANK = { key: '30382:rank', relay: RELAY };
const FOLLOWERS = { key: '30382:followers', relay: RELAY };
const LISTS = { key: '30392', relay: RELAY };
const CONCEPTS = { key: '39998', relay: RELAY };

test('C1: a remembered choice that cannot be read presses nothing, and says the self-Map still claims what it claims', async () => {
  const { out, calls } = await sync({ choice: null, found: [RANK, LISTS] });
  assert(calls.apply.length === 0, `no press; got ${show(calls.apply)}`);
  assert(out && out.ok === false && out.reason === 'choice-unknown' && out.claimsScores === true, `got ${show(out)}`);
});

test('C2: when the score part is already right, nothing is pressed, whatever else differs', async () => {
  const { out, calls } = await sync({ found: [LISTS], shouldSay: [LISTS, CONCEPTS] });
  assert(calls.apply.length === 0, `a Concepts difference alone is not the hand-over's; got ${show(calls.apply)}`);
  assert(out && out.ok === true && out.published === false && out.claimsScores === false, `got ${show(out)}`);
});

test('C3: the SBA claims rank and followers, and should say none: one press, on, as the switch would (AC-4)', async () => {
  const { out, calls } = await sync({ found: [RANK, FOLLOWERS, LISTS], shouldSay: [LISTS] });
  assert(calls.apply.length === 1 && calls.apply[0].on === true && calls.apply[0].assistantPubkey === SBA && calls.apply[0].viewer === OWNER && calls.apply[0].hasKey,
    `one press with the remembered choice, the owner as viewer and the SBA's key; got ${show(calls.apply)}`);
  assert(out.ok === true && out.published === true && out.claimsScores === false, `after the press it claims no scores; got ${show(out)}`);
});

test('C4: with the choice off, a scope-key self-entry that wins scores is pressed off', async () => {
  const { out, calls } = await sync({ choice: false, found: [{ key: '*', relay: RELAY }] });
  assert(calls.apply.length === 1 && calls.apply[0].on === false, `one press, off; got ${show(calls.apply)}`);
  assert(out.ok === true && out.claimsScores === false, `got ${show(out)}`);
});

test('C5: their own key should claim scores and doesn\'t yet: one press, on, and it now claims them (AC-2)', async () => {
  const { out, calls } = await sync({ assistant: OWN, found: [], shouldSay: [RANK, FOLLOWERS] });
  assert(calls.apply.length === 1 && calls.apply[0].on === true && calls.apply[0].assistantPubkey === OWN, `got ${show(calls.apply)}`);
  assert(out.ok === true && out.claimsScores === true, `got ${show(out)}`);
});

test('C6: their own key with the choice off never gains score self-entries', async () => {
  const { out, calls } = await sync({ assistant: OWN, choice: false, found: [], shouldSay: [RANK] });
  assert(calls.apply.length === 0, `off means its should-say score part is empty, which it already is; got ${show(calls.apply)}`);
  assert(out.claimsScores === false, `got ${show(out)}`);
});

test('C7: a press that is refused, or does not reach this instance\'s relay, is not ok, and the claim stands', async () => {
  const refused = await sync({ found: [RANK], shouldSay: [], applied: { refusal: { status: 503, code: 'not-read' } } });
  const local = await sync({ found: [RANK], shouldSay: [], applied: { result: { ok: false, stage: 'local', published: false } } });
  const unread = await sync({ found: [RANK], unfinished: true });
  assert(refused.out.ok === false && refused.out.claimsScores === true, `refused: got ${show(refused.out)}`);
  assert(local.out.ok === false && local.out.claimsScores === true, `local import failed: got ${show(local.out)}`);
  assert(unread.out.ok === false && unread.calls.apply.length === 0, `a read that didn't finish presses nothing: got ${show(unread.out)} ${show(unread.calls.apply)}`);
});

test('C8: syncScoreClaims runs inside the assistant\'s lock, after a press already running for it', async () => {
  const mod = load(SELF_MAP_PUBLISH, 'the self-Map press');
  need(mod, 'withAssistantLock', SELF_MAP_PUBLISH, 'the press lock');
  const fn = need(mod, 'syncScoreClaims', SELF_MAP_PUBLISH, 'ADR 0006 decision 2');
  const order = [];
  let release;
  const held = new Promise((r) => { release = r; });
  const press = mod.withAssistantLock(SBA, async () => { order.push('press starts'); await held; order.push('press ends'); });
  const deps = {
    readSelfMapChoice: () => true,
    gatherSelfMap: async () => { order.push('sync reads'); return { answer: { finished: true, shouldSay: [], published: { selfEntries: [] } }, lookup: { finished: true } }; },
    applySelfMap: async () => ({ result: { ok: true, published: false, entries: [] } }),
  };
  const run = quiet(() => fn({ viewer: OWNER, assistantPubkey: SBA, privkeyBytes: new Uint8Array(32) }, deps));
  await new Promise((r) => setTimeout(r, 20));
  release();
  await press; await run;
  assert(show(order) === show(['press starts', 'press ends', 'sync reads']), `the sync waits for the press; got ${show(order)}`);
});

// ── G: ownerScoreSigners ──────────────────────────────────────────────────────────────────────────────────────────

async function signers(opts = {}) {
  const mod = load(SIGNERS, 'ADR 0006 decision 2: the publishers\' side.');
  const fn = need(mod, 'ownerScoreSigners', SIGNERS, 'ADR 0006 decision 2');
  const calls = { fetch: [] };
  const deps = {
    getOwnerPubkey: () => OWNER,
    hasAskedForOwnAssistant: async () => (opts.asked !== undefined ? opts.asked : true),
    getOwnAssistantKeys: async () => (opts.ownKeys === undefined ? { ...OWN_KEY } : opts.ownKeys),
    getOwnerAssistantKeys: async () => ({ ...SBA_KEY }),
    fetch: async (url, init) => {
      calls.fetch.push({ url: String(url), method: init && init.method });
      if (opts.route === 'throw') throw new Error('fixture: connection refused');
      const body = opts.route || { success: true, ownSigns: true, sbaSigns: true };
      return { ok: body.success !== false, status: body.success === false ? 500 : 200, json: async () => body };
    },
  };
  const out = await quiet(() => fn(deps));
  return { out, calls, keys: (Array.isArray(out) ? out : []).map((k) => k && k.pubkey) };
}

test('G1: the route says only their own key signs: one key, their own, after a POST to the loopback route (AC-4)', async () => {
  const { keys, calls } = await signers({ route: { success: true, asked: true, handedOver: true, ownSigns: true, sbaSigns: false } });
  assert(calls.fetch.length === 1 && /^http:\/\/127\.0\.0\.1:7778\/api\/owner-scores\/hand-over$/.test(calls.fetch[0].url) && calls.fetch[0].method === 'POST',
    `one POST to http://127.0.0.1:7778/api/owner-scores/hand-over; got ${show(calls.fetch)}`);
  assert(show(keys) === show([OWN]), `got ${show(keys.map(who))}`);
});

test('G2: the route says both sign: their own key and the SBA, each once (AC-2)', async () => {
  const { keys, out } = await signers({});
  assert(keys.length === 2 && keys.includes(OWN) && keys.includes(SBA), `got ${show(keys.map(who))}`);
  assert(out.every((k) => typeof k.privkey === 'string' && k.privkey.length === 64), 'each comes with its private key');
});

test('G3: the route does not answer: the SBA signs, and their own key too once asked', async () => {
  const asked = await signers({ route: 'throw', asked: true });
  const notAsked = await signers({ route: 'throw', asked: false });
  assert(asked.keys.length === 2 && asked.keys.includes(OWN) && asked.keys.includes(SBA), `asked: got ${show(asked.keys.map(who))}`);
  assert(show(notAsked.keys) === show([SBA]), `not asked: got ${show(notAsked.keys.map(who))}`);
});

test('G4: an answer without success is the fallback, not an instruction', async () => {
  const { keys } = await signers({ route: { success: false, ownSigns: true, sbaSigns: false }, asked: true });
  assert(keys.includes(SBA), `a failed answer never stops the SBA; got ${show(keys.map(who))}`);
});

test('G5: never the SBA\'s key under their own key\'s name: an own lookup that gives the SBA, or nothing, adds no "own" signer', async () => {
  const same = await signers({ ownKeys: { ...SBA_KEY }, route: { success: true, ownSigns: true, sbaSigns: true } });
  assert(show(same.keys) === show([SBA]), `the SBA once; got ${show(same.keys.map(who))}`);
  assert(!same.out.some((k) => k.role === 'own'), `no signer called "own" holds the SBA's key; got ${show(same.out.map((k) => k.role))}`);
});

test('G6: their own key can\'t be read and the route said only it signs: the SBA signs rather than nothing', async () => {
  const { keys } = await signers({ ownKeys: null, route: { success: true, ownSigns: true, sbaSigns: false } });
  assert(show(keys) === show([SBA]), `the owner's scores never stop for want of a key; got ${show(keys.map(who))}`);
});

// ── K: publish_kind30382.js ───────────────────────────────────────────────────────────────────────────────────────

function publishModule() {
  const s = src(PUBLISH);
  assert(/require\.main\s*===\s*module/.test(s), `${rel(PUBLISH)} runs main() only under require.main === module, so a suite can require it (ADR 0006 Implementation notes)`);
  return load(PUBLISH, 'the owner\'s 30382 publisher');
}
const USER = { pubkey: THIRD, personalizedPageRank: 0.01, hops: 2, influence: 0.5, average: 0.6, confidence: 0.7, input: 3, verifiedFollowerCount: 9, verifiedMuterCount: 1, verifiedReporterCount: 0 };

test('K1: publish_kind30382.js signs with the keys ownerScoreSigners gives, never getOwnerAssistantKeys directly', () => {
  const s = src(PUBLISH);
  assert(/ownerScoreSigners/.test(s), `${rel(PUBLISH)} takes its keys from ownerScoreSigners`);
  assert(!/getOwnerAssistantKeys\s*\(/.test(s), `${rel(PUBLISH)} no longer calls getOwnerAssistantKeys itself`);
});

test('K2: createEvent(user, signer) signs one user\'s event with the signer given: two keys, the same tags', () => {
  const mod = publishModule();
  const fn = need(mod, 'createEvent', PUBLISH, 'ADR 0006 Implementation notes');
  const a = fn(USER, { privkey: OWN_KEY.privkey, pubkey: OWN });
  const b = fn(USER, { privkey: SBA_KEY.privkey, pubkey: SBA });
  const { verifyEvent } = nostr();
  assert(a.pubkey === OWN && b.pubkey === SBA && verifyEvent(a) && verifyEvent(b), `each signed by its own key; got ${who(a.pubkey)}, ${who(b.pubkey)}`);
  assert(a.kind === 30382 && show(a.tags) === show(b.tags), `the same tags apart from the author; got ${show(a.tags)} vs ${show(b.tags)}`);
  const names = a.tags.map((t) => t[0]);
  assert(names[0] === 'd' && a.tags[0][1] === THIRD && METRICS.every((m) => names.includes(m)), `d is the user, and the eleven metrics are there; got ${show(names)}`);
});

test('K3: buildEvents(users, signers) makes one event per user per key', () => {
  const mod = publishModule();
  const fn = need(mod, 'buildEvents', PUBLISH, 'ADR 0006 Implementation notes: one event per user per key');
  const users = [USER, { ...USER, pubkey: CUST }];
  const out = fn(users, [{ privkey: OWN_KEY.privkey, pubkey: OWN }, { privkey: SBA_KEY.privkey, pubkey: SBA }]);
  const pairs = (Array.isArray(out) ? out : []).map((e) => `${who(e.pubkey)}|${e.tags[0][1].slice(0, 4)}`).sort();
  assert(pairs.length === 4 && new Set(pairs).size === 4, `two users × two keys; got ${show(pairs)}`);
});

// ── L: the legacy publishers ──────────────────────────────────────────────────────────────────────────────────────

test('L1: the control panel\'s legacy publisher signs with ownerScoreSigners\' keys, never the SBA\'s directly (AC-4)', () => {
  const s = src(LEGACY_PUBLISH);
  assert(s, `${rel(LEGACY_PUBLISH)} exists`);
  assert(/ownerScoreSigners/.test(s) && !/getOwnerAssistantKeys\s*\(/.test(s), `${rel(LEGACY_PUBLISH)} takes its keys from ownerScoreSigners`);
});

test('L2: the deprecated publisher refuses once the owner has asked, rather than sign as the SBA', () => {
  const s = src(DEPRECATED_PUBLISH);
  assert(/hasAskedForOwnAssistant/.test(s), `${rel(DEPRECATED_PUBLISH)} asks whether the owner has asked`);
  assert(/publishNip85\.sh/.test(s) && /process\.exit\(\s*[1-9]|process\.exitCode\s*=\s*[1-9]/.test(s), `it exits non-zero, naming publishNip85.sh`);
});

test('L3 (round 1, M15): once the owner has asked, the deprecated publisher exits 1 before it reads any key', async () => {
  const s = src(DEPRECATED_PUBLISH);
  assert(/require\.main\s*===\s*module/.test(s) && /module\.exports\s*=\s*\{[^}]*publishNip85/.test(s),
    `${rel(DEPRECATED_PUBLISH)} runs publishNip85() only as a script and exports it, so its refusal can be run (test plan § Seams, round 1)`);
  const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
  const CONFIG = path.join(ROOT, 'src/utils/config.js');
  const keysRead = [];
  const saved = new Map([AK, CONFIG, DEPRECATED_PUBLISH].map((f) => [f, require.cache[f]]));
  require.cache[AK] = { id: AK, filename: AK, loaded: true, children: [], paths: [], exports: {
    ...require(AK),
    hasAskedForOwnAssistant: async (pk) => pk === OWNER,
    getOwnerAssistantKeys: async () => { keysRead.push('sba'); return { ...SBA_KEY }; },
  } };
  require.cache[CONFIG] = { id: CONFIG, filename: CONFIG, loaded: true, children: [], paths: [], exports: {
    ...require(CONFIG), getConfigFromFile: (k, f) => (k === 'BRAINSTORM_OWNER_PUBKEY' ? OWNER : f),
  } };
  delete require.cache[DEPRECATED_PUBLISH];
  const realExit = process.exit;
  let code = null;
  process.exit = (c) => { code = c; throw new Error(`exit ${c}`); };
  try {
    const mod = require(DEPRECATED_PUBLISH);
    await quiet(() => mod.publishNip85().catch(() => {}));
  } finally {
    process.exit = realExit;
    for (const [f, m] of saved) { if (m) require.cache[f] = m; else delete require.cache[f]; }
  }
  assert(code === 1 && keysRead.length === 0, `want exit 1 with no key read; got exit ${show(code)}, keys read ${show(keysRead)}`);
});

// ── D: the loader ─────────────────────────────────────────────────────────────────────────────────────────────────

test('D1: the loader\'s owner delegates: the SBA before the ask; both until the hand-over; their own key after (AC-6)', async () => {
  const mod = load(LOADER, 'the Meilisearch loader');
  const fn = need(mod, 'ownerDelegates', LOADER, 'ADR 0006 decision 5');
  const run = (s) => quiet(() => fn({ readOwnerScoresState: async () => s, getOwnerAssistantPubkey: () => SBA }));
  const before = await run({ finished: true, asked: false, handedOver: false, ownPubkey: SBA, sbaPubkey: SBA });
  const between = await run({ finished: true, asked: true, handedOver: false, ownPubkey: OWN, sbaPubkey: SBA });
  const after = await run({ finished: true, asked: true, handedOver: true, ownPubkey: OWN, sbaPubkey: SBA });
  const unknown = await run({ finished: false, asked: true, handedOver: false, ownPubkey: OWN, sbaPubkey: SBA });
  const wrong = [];
  if (show(before) !== show([SBA])) wrong.push(`before the ask ${show((before || []).map(who))}`);
  if (show([...(between || [])].sort()) !== show([OWN, SBA].sort())) wrong.push(`between ${show((between || []).map(who))}`);
  if (show(after) !== show([OWN])) wrong.push(`after ${show((after || []).map(who))}`);
  if (!(unknown || []).includes(SBA)) wrong.push(`a state that didn't finish keeps the SBA: ${show((unknown || []).map(who))}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('D2: with no arguments the loader loads each owner delegate; with --povPubkey/--delegatedPubkey it loads the one given, as today', () => {
  const s = src(LOADER);
  assert(/ownerDelegates\s*\(/.test(s), `${rel(LOADER)}'s main uses ownerDelegates for the no-argument case`);
  assert(/overrides\.delegatedPubkey/.test(s), 'the override path stays');
});

// ── W: routes ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('W1: the route table has the two routes: the hand-over an owner-side action, the status an owner-side read', () => {
  delete require.cache[require.resolve(ROUTE_ACCESS)];
  const { ROUTE_ACCESS: table } = require(ROUTE_ACCESS);
  const a = table && table['POST /api/owner-scores/hand-over'];
  const b = table && table['GET /api/owner-scores/status'];
  assert(a && a.access === 'owner' && a.kind === 'action', `POST /api/owner-scores/hand-over: want { access: 'owner', kind: 'action' }, got ${show(a)}`);
  assert(b && b.access === 'owner' && b.kind === 'read', `GET /api/owner-scores/status: want { access: 'owner', kind: 'read' }, got ${show(b)}`);
});

test('W2: src/api/index.js registers both, from src/api/owner-scores', () => {
  const s = src(API_INDEX);
  assert(/app\.post\(\s*['"]\/api\/owner-scores\/hand-over['"]/.test(s), 'app.post(\'/api/owner-scores/hand-over\', …)');
  assert(/app\.get\(\s*['"]\/api\/owner-scores\/status['"]/.test(s), 'app.get(\'/api/owner-scores/status\', …)');
  assert(/require\(\s*['"]\.\/owner-scores['"]\s*\)/.test(s), 'from ./owner-scores');
});

// ── N: nothing deleted ────────────────────────────────────────────────────────────────────────────────────────────

test('N1: the new code builds no deletion request and no empty score: nothing the SBA published is retracted (AC-5)', () => {
  const files = [LIB_OWNER_SCORES, API_OWNER_SCORES, SIGNERS];
  const absent = files.filter((f) => !fs.existsSync(f));
  assert(absent.length === 0, `these don't exist yet: ${show(absent.map(rel))}`);
  const wrong = files.filter((f) => /kind\s*:\s*5\b|kinds\s*:\s*\[\s*5\s*\]|NIP-09\s+deletion|"status"\s*,\s*"retracted"/.test(src(f)));
  assert(wrong.length === 0, `no deletion or retraction in ${show(wrong.map(rel))}`);
});

// ── runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #3 — the score run asks which keys sign, and the SBA hands over\n');
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
