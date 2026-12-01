'use strict';
/**
 * owner-assistant #4 (Loom G5.9.d): the SBA's own routes under /api/sba/ sign as the SBA, and only as the SBA, before
 * and after the owner asks for a Tapestry Assistant of their own; /api/sba/attention reads the SBA's four identity
 * actions; the attention hub's own answer is unchanged.
 *
 * Story: engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md
 * ADR:   engineering-team/decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md
 * Plan:  engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.test-plan.md
 *
 * Stack-free. src/api/sba/index.js is loaded fresh over a stand-in src/utils/assistantKeys.js in require.cache, so the
 * key each route signs with comes through the module's real binding (getOwnerAssistantKeys), and every other lookup is
 * recorded: getAssistantKeys, getAssistantPubkeyFor and getAuthoringKeys throw, and getOwnAssistantKeys gives the SBA's
 * key before the ask and the owner's own after it. Every other side effect (strfry, relays, settings, the self-Map's
 * files) is stood in for through createSbaHandlers' deps, as each factory's own suite does.
 *
 *   K1..K4  each publish route signs as the SBA before and after the ask, never the owner's own key, whatever the
 *           body names: the profile, the relay list, the Duty Menu, the self-Map (AC-2..AC-5, AC-6, AC-7)
 *   K5      the profile keeps its whose check: a body naming anyone but the session is refused 403, nothing signed
 *   K6      the status route answers about the SBA for the session's pubkey, ignoring the query's customerPubkey
 *   K7      before the ask an SBA route and its My Assistant twin sign with the same key; after it they split (AC-7)
 *   K8      with no SBA key, each route refuses as its My Assistant twin does when it has no key
 *   K9      a caller's own getAssistantKeys in deps never chooses the key (owner-assistant #7, Loom G5.9.f: mutant M8)
 *   T1..T4  /api/sba/attention: the SBA's pubkey and the four identity actions, by the hub's constants, computed for the
 *           owner as viewer and the SBA as assistant; no identification-tags or Trusted Content entry; a failing check
 *           falls back as the hub's does; no SBA configured, no check runs (ADR 0004 decision 2)
 *   T5      the viewer is the session's, never the request's (owner-assistant #7, Loom G5.9.f: mutant M16)
 *   H1..H4  attention.js exports identityActionsFor; the hub calls it; the hub's answer keeps all six checks' entries
 *           and its four identity entries are identityActionsFor's (AC-8)
 *   R1..R6  the module's ready handlers reach getOwnerAssistantKeys (getOwnerAssistantPubkey for attention) and no other
 *           lookup: with none configured each refuses before any other side effect
 *
 * EXPECTED NOW (pre-implementation): every test FAILS except H3, which pins what must not change (the hub's answer).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
const SBA = path.join(ROOT, 'src/api/sba/index.js');
const A = (p) => path.join(ROOT, 'src/api', p);
const ATTENTION = A('assistant/attention.js');
// Loaded fresh in each world: the SBA module and everything that reads assistantKeys at load (index.js destructures it).
const FRESH = [SBA, A('assistant/index.js'), A('assistant/relayListPublish.js'), A('assistant/dutyMenuPublish.js'), A('assistant/selfMapPublish.js'), ATTENTION];

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const nostr = () => require(require.resolve('nostr-tools', { paths: [ROOT] }));

const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const CUST = '6f'.repeat(32);
const NOW_MS = 1_790_000_000_000;
const OWN_RELAY = 'wss://relay.tapestry.example.com';
const R1 = 'wss://relay-one.example.com';
const PUBLIC_INSTANCE = { domain: 'tapestry.example.com', isPublic: true, website: 'https://tapestry.example.com', avatarUrl: 'https://tapestry.example.com/ta-avatar.png' };
const FORM = { name: 'The instance', display_name: 'The instance', about: 'Signs this instance\'s work.', picture: '', banner: '', website: '', lud16: '' };

function keypair() {
  const { generateSecretKey, getPublicKey, nip19 } = nostr();
  const sk = generateSecretKey();
  const pubkey = getPublicKey(sk);
  return { privkey: Buffer.from(sk).toString('hex'), pubkey, npub: nip19.npubEncode(pubkey), nsec: nip19.nsecEncode(sk) };
}
const SBA_KEY = keypair();
const OWN_KEY = keypair();
const who = (pk) => (pk === SBA_KEY.pubkey ? 'the SBA' : pk === OWN_KEY.pubkey ? 'the owner\'s own Tapestry Assistant' : show(pk));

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
const ownerSession = () => ({ authenticated: true, pubkey: OWNER });

/**
 * A stand-in for src/utils/assistantKeys.js. `world` is 'before' (the owner hasn't asked: their own key is the SBA's),
 * 'after' (they have: their own key is OWN_KEY) or 'none' (no SBA key on this instance). Every lookup is recorded in
 * `lookups` as [name, argument].
 */
function keyStub(world, lookups) {
  const own = world === 'after' ? OWN_KEY : SBA_KEY;
  const refuse = (name) => async (pk) => { lookups.push([name, pk]); throw new Error(`the SBA route asked ${name} (ADR owner-assistant/0004: through getOwnerAssistantKeys only)`); };
  return {
    getOwnerAssistantKeys: async (...args) => { lookups.push(['getOwnerAssistantKeys', args[0]]); return world === 'none' ? null : { ...SBA_KEY }; },
    getOwnerAssistantPubkey: (...args) => { lookups.push(['getOwnerAssistantPubkey', args[0]]); return world === 'none' ? null : SBA_KEY.pubkey; },
    getOwnAssistantKeys: async (pk) => { lookups.push(['getOwnAssistantKeys', pk]); return pk === OWNER && world !== 'none' ? { ...own } : null; },
    getOwnAssistantPubkeyFor: async (pk) => { lookups.push(['getOwnAssistantPubkeyFor', pk]); return pk === OWNER && world !== 'none' ? own.pubkey : null; },
    hasAskedForOwnAssistant: async (pk) => { lookups.push(['hasAskedForOwnAssistant', pk]); return pk === OWNER && world === 'after'; },
    getAssistantKeys: refuse('getAssistantKeys'),
    getAssistantPubkeyFor: refuse('getAssistantPubkeyFor'),
    getAuthoringKeys: refuse('getAuthoringKeys'),
    askForOwnAssistant: refuse('askForOwnAssistant'),
  };
}

/**
 * Load src/api/sba/index.js fresh over the stand-in assistantKeys for `world`, run `fn(mod, lookups)`, and put the
 * module cache back. A missing module fails with the ADR's words, not a stack trace.
 */
async function withSba(world, fn) {
  assert(fs.existsSync(SBA), `${rel(SBA)} does not exist yet (ADR owner-assistant/0004 decision 1: owner-only routes under /api/sba/, built from My Assistant's factories)`);
  const lookups = [];
  const real = require(AK);
  const saved = new Map([[AK, require.cache[AK]], ...FRESH.map((f) => [f, require.cache[f]])]);
  require.cache[AK] = { id: AK, filename: AK, loaded: true, exports: { ...real, ...keyStub(world, lookups) }, children: [], paths: [] };
  for (const f of FRESH) delete require.cache[f];
  try {
    let mod;
    try { mod = require(SBA); } catch (err) { throw new Error(`${rel(SBA)} must load stack-free — ${String(err.message).split('\n')[0]}`); }
    return await fn(mod, lookups);
  } finally {
    for (const [f, m] of saved) { if (m) require.cache[f] = m; else delete require.cache[f]; }
  }
}

const HANDLERS = ['attention', 'status', 'publishProfile', 'outboxRelays', 'dutyMenu', 'selfMap'];
/** createSbaHandlers(deps) — the seam this plan names — and its six handlers. */
function handlersOf(mod, deps) {
  assert(typeof mod.createSbaHandlers === 'function', `${rel(SBA)} must export createSbaHandlers(deps) (test plan § Seams)`);
  const h = mod.createSbaHandlers(deps);
  const missing = HANDLERS.filter((k) => !h || typeof h[k] !== 'function');
  assert(missing.length === 0, `createSbaHandlers(deps) must answer { ${HANDLERS.join(', ')} }, each a (req, res) handler; missing ${show(missing)}`);
  return h;
}

/** Every side effect the six factories reach, stood in for and recorded. No key lookup is among them. */
function sideEffects(opts = {}) {
  const calls = {
    imported: [], published: [], scans: [], reads: [], offerFor: [], menuLookups: [], writeRelays: [], gathers: [],
    choices: [], copies: [], names: [], nip05: [], profileStates: [], checks: {}, trusted: 0,
  };
  const check = (name, value) => async (input) => {
    calls.checks[name] = input;
    if ((opts.throwChecks || []).includes(name)) throw new Error(`fixture: the ${name} check threw`);
    return value;
  };
  const deps = {
    importEvent: async (event) => { calls.imported.push(event); },
    isLocalOnly: () => true,
    publishToRelays: async (event, relays) => { calls.published.push({ event, relays }); return relays.map((relay) => ({ relay, status: 'accepted', reason: '' })); },
    now: () => NOW_MS,
    isPublicHostname: async () => true,
    getConfiguredPublishRelays: () => [],
    getConfigFromFile: (k, f) => (k === 'BRAINSTORM_OWNER_PUBKEY' ? OWNER : f),
    outsideOnly: (urls) => (Array.isArray(urls) ? urls.slice() : []),
    scanLocal: async (filter) => { calls.scans.push(filter); return []; },
    readRelay: async (url, filter) => { calls.reads.push({ url, filter }); return { status: 'ok', events: [] }; },
    readConfiguredRelays: () => [],
    lookupNewestReplaceable: async () => ({ finished: true, event: null, source: null }),
    // The Duty Menu: the offer is the instance's, asked for the session's viewer.
    resolveOfferInputs: async (viewer) => { calls.offerFor.push(viewer); return { duties: [{ key: '39998' }], ownRelay: OWN_RELAY, dlistRelay: null }; },
    lookupPublishedMenu: async (input) => { calls.menuLookups.push(input); return { finished: true, published: null, latest: null }; },
    assistantWriteRelays: async (input) => { calls.writeRelays.push(input); return []; },
    nousWriteRelays: async () => [],
    // The self-Map: what it should say comes from the viewer's Map; the choice and the copy are per assistant.
    readSelfMapCopy: async () => null,
    writeSelfMapCopy: async (pk, event) => { calls.copies.push([pk, event]); },
    writeSelfMapChoice: async (pk, on) => { calls.choices.push([pk, on]); },
    gatherSelfMap: async (input) => {
      calls.gathers.push(input);
      return { answer: { finished: true, shouldSay: [{ key: '39998', relay: OWN_RELAY }] }, lookup: { finished: true, latest: null, onThisRelay: false } };
    },
    lookupSelfMap: async () => ({ finished: true, latest: null, onThisRelay: false }),
    lookupViewerMap: async () => ({ finished: true, event: null }),
    // The profile and the status.
    getOwnerPubkey: () => OWNER,
    getAdminPubkeys: () => [ADMIN],
    getPersonName: async (pk) => { calls.names.push(pk); return 'Olivia'; },
    describeInstance: () => ({ ...PUBLIC_INSTANCE }),
    updateNip05Mapping: (localPart, pk) => { calls.nip05.push([localPart, pk]); },
    getSettings: () => ({ aRelays: {} }),
    resolveAssistantProfileState: async (input) => { calls.profileStates.push(input); return { hasProfile: false, profile: null, source: null }; },
    // The attention answer's checks.
    checkProfile: check('profile', { finished: true, done: true, pending: false, items: [], fixture: 'profile' }),
    checkOutboxRelays: check('outbox', { finished: true, done: true, pending: false, outbox: [R1], fixture: 'outbox' }),
    checkDutyMenu: check('dutyMenu', { finished: true, done: true, pending: false, offer: [], fixture: 'duty-menu' }),
    checkSelfMap: check('selfMap', { finished: true, done: true, pending: false, shouldSay: [], fixture: 'self-map' }),
    checkTrustedContent: async () => { calls.trusted += 1; return {}; },
  };
  return { deps, calls };
}

/** What a run of one handler signed: the event this instance's relay was handed. */
const signedOf = (calls) => calls.imported[0] || null;
/** The lookups that hand out a private key, other than the SBA's. */
const otherKeyLookups = (lookups) => lookups.filter(([n]) => ['getAssistantKeys', 'getOwnAssistantKeys', 'getAuthoringKeys', 'askForOwnAssistant'].includes(n));

async function run1(world, handlerName, req, opts) {
  return withSba(world, async (mod, lookups) => {
    const { deps, calls } = sideEffects(opts);
    const h = handlersOf(mod, deps);
    const res = response();
    await quiet(() => h[handlerName](req, res));
    return { res, calls, lookups };
  });
}
function assertSignedBySba(label, world, { res, calls, lookups }, kind) {
  const ev = signedOf(calls);
  assert(res.statusCode === 200 && res.body && res.body.success === true, `${label} (${world} the ask): the route answers 200 success; got ${res.statusCode} ${show(res.body).slice(0, 300)}`);
  assert(ev && ev.kind === kind, `${label} (${world} the ask): a kind ${kind} reaches this instance's relay; got ${show(ev && { kind: ev.kind })}`);
  assert(ev.pubkey === SBA_KEY.pubkey, `${label} (${world} the ask): signed by the SBA's key; it was signed by ${who(ev.pubkey)}`);
  assert(nostr().verifyEvent(ev) === true, `${label} (${world} the ask): the event verifies under the SBA's key`);
  assert(lookups.some(([n]) => n === 'getOwnerAssistantKeys'), `${label} (${world} the ask): the key comes from getOwnerAssistantKeys; lookups ${show(lookups)}`);
  assert(otherKeyLookups(lookups).length === 0, `${label} (${world} the ask): no other key lookup is asked (never getAssistantKeys, getOwnAssistantKeys or getAuthoringKeys); asked ${show(otherKeyLookups(lookups))}`);
}

// ── K: the publish routes sign as the SBA ──────────────────────────────────────────────────────────────────────────

/** A body that names the owner's own assistant every way it can; none of it may choose the key. */
const naming = () => ({ which: 'own', assistantPubkey: OWN_KEY.pubkey, pubkey: OWN_KEY.pubkey, author: OWN_KEY.pubkey, keys: [OWN_KEY.pubkey] });

test('K1: POST /api/sba/publish-profile signs the SBA\'s kind 0, before and after the ask, whatever else the body names; its NIP-05 is the SBA\'s (AC-2, AC-6, AC-7)', async () => {
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'publishProfile', { session: ownerSession(), body: { ...naming(), customerPubkey: OWNER, content: { ...FORM } }, query: {}, headers: {} });
    assertSignedBySba('publish-profile', world, out, 0);
    const b = out.res.body;
    assert(b.assistantPubkey === SBA_KEY.pubkey, `${world}: the answer names the SBA as the assistant; got ${who(b.assistantPubkey)}`);
    const mapped = out.calls.nip05[0] || [];
    assert(mapped[1] === SBA_KEY.pubkey && String(mapped[0]).endsWith(SBA_KEY.pubkey.slice(-6)),
      `${world}: the NIP-05 names the SBA, ending with its pubkey's last six characters, so the owner's two assistants never share one; got ${show(mapped)}`);
  }
});

test('K2: POST /api/sba/outbox-relays/publish signs the SBA\'s relay list (kind 10002), before and after the ask (AC-3, AC-6, AC-7)', async () => {
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'outboxRelays', { session: ownerSession(), body: { ...naming(), relays: [R1] }, query: {}, headers: {} });
    assertSignedBySba('outbox-relays/publish', world, out, 10002);
    const ev = signedOf(out.calls);
    assert(ev.tags.some((t) => t[0] === 'r' && t[1] === R1), `${world}: the list is the draft the request sent; got ${show(ev.tags)}`);
  }
});

test('K3: POST /api/sba/duty-menu/publish signs the SBA\'s Duty Menu (kind 39999) from the instance\'s offer, asked for the owner\'s session (AC-4, AC-6, AC-7; ADR decision 1)', async () => {
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'dutyMenu', { session: ownerSession(), body: naming(), query: {}, headers: {} });
    assertSignedBySba('duty-menu/publish', world, out, 39999);
    assert(show(out.calls.offerFor) === show([OWNER]), `${world}: the offer is computed for the owner's session pubkey (the viewer); asked for ${show(out.calls.offerFor)}`);
    assert(out.calls.menuLookups.every((l) => l.assistantPubkey === SBA_KEY.pubkey), `${world}: the published menu looked up is the SBA's; looked up ${show(out.calls.menuLookups.map((l) => who(l.assistantPubkey)))}`);
  }
});

test('K4: POST /api/sba/self-map signs the SBA\'s self-Map (kind 10040): what the owner\'s Map gives the SBA, and the SBA\'s own remembered choice (AC-5, AC-6, AC-7; ADR decision 1)', async () => {
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'selfMap', { session: ownerSession(), body: { ...naming(), on: true }, query: {}, headers: {} });
    assertSignedBySba('self-map', world, out, 10040);
    const g = out.calls.gathers[0] || {};
    assert(g.viewer === OWNER && g.assistantPubkey === SBA_KEY.pubkey,
      `${world}: what the self-Map should say is gathered for the owner as viewer and the SBA as assistant; got viewer ${show(g.viewer)}, assistant ${who(g.assistantPubkey)}`);
    assert(out.calls.choices.length === 1 && out.calls.choices[0][0] === SBA_KEY.pubkey && out.calls.choices[0][1] === true,
      `${world}: the choice is remembered for the SBA, not the owner's own; got ${show(out.calls.choices.map(([pk, on]) => [who(pk), on]))}`);
  }
});

test('K5: the SBA\'s profile keeps the one writer\'s whose check — a body naming anyone but the signed-in owner is refused 403 not-your-assistant, and nothing is read or signed (AC-6; ADR decision 5)', async () => {
  for (const other of [CUST, ADMIN, SBA_KEY.pubkey]) {
    const out = await run1('after', 'publishProfile', { session: ownerSession(), body: { customerPubkey: other, content: { ...FORM } }, query: {}, headers: {} });
    assert(out.res.statusCode === 403 && out.res.body && out.res.body.code === 'not-your-assistant',
      `customerPubkey ${who(other)}: refused 403 not-your-assistant, as the one writer refuses it; got ${out.res.statusCode} ${show(out.res.body)}`);
    assert(out.calls.imported.length === 0 && out.lookups.length === 0, `customerPubkey ${who(other)}: nothing is signed and no key is read; signed ${out.calls.imported.length}, lookups ${show(out.lookups)}`);
  }
});

test('K6: GET /api/sba/status answers about the SBA for the session\'s pubkey — a customerPubkey in the query, or none, changes nothing (AC-2, AC-6; ADR Implementation notes)', async () => {
  for (const world of ['before', 'after']) {
    for (const query of [{ customerPubkey: CUST }, { customerPubkey: OWN_KEY.pubkey }, {}, { customerPubkey: [OWNER] }]) {
      const out = await run1(world, 'status', { session: ownerSession(), query: { ...query }, body: {}, headers: {} });
      const b = out.res.body || {};
      assert(out.res.statusCode === 200 && b.success === true && b.hasRelayKey === true, `${world}, query ${show(query)}: answers 200 with the SBA's key; got ${out.res.statusCode} ${show(b).slice(0, 300)}`);
      assert(b.assistantPubkey === SBA_KEY.pubkey && b.isOwner === true, `${world}, query ${show(query)}: about the SBA, for the owner; got assistant ${who(b.assistantPubkey)}, isOwner ${show(b.isOwner)}`);
      assert(out.calls.profileStates.every((s) => s.assistantPubkey === SBA_KEY.pubkey), `${world}, query ${show(query)}: the profile looked up is the SBA's; got ${show(out.calls.profileStates.map((s) => who(s.assistantPubkey)))}`);
      assert(out.calls.names.every((pk) => pk === OWNER), `${world}, query ${show(query)}: the defaults are the owner's, the session's; names asked for ${show(out.calls.names)}`);
      assert(b.computedNip05 && String(b.computedNip05.localPart).endsWith(SBA_KEY.pubkey.slice(-6)), `${world}, query ${show(query)}: the NIP-05 the next publish would carry is the SBA's; got ${show(b.computedNip05)}`);
      assert(otherKeyLookups(out.lookups).length === 0, `${world}, query ${show(query)}: no other key lookup is asked; asked ${show(otherKeyLookups(out.lookups))}`);
    }
  }
});

test('K7: before the ask an SBA route and its My Assistant twin sign with the same key; after it, the twin signs with the owner\'s own and the SBA route still with the SBA\'s (AC-7)', async () => {
  const twins = [
    ['publishProfile', 'assistant/index.js', 'createPublishProfileHandler', () => ({ body: { customerPubkey: OWNER, content: { ...FORM } } })],
    ['outboxRelays', 'assistant/relayListPublish.js', 'createPublishRelayListHandler', () => ({ body: { relays: [R1] } })],
    ['dutyMenu', 'assistant/dutyMenuPublish.js', 'createPublishDutyMenuHandler', () => ({ body: {} })],
    ['selfMap', 'assistant/selfMapPublish.js', 'createSelfMapHandler', () => ({ body: { on: true } })],
  ];
  const wrong = [];
  for (const world of ['before', 'after']) {
    for (const [name, file, factory, reqOf] of twins) {
      await withSba(world, async (mod) => {
        const sba = sideEffects();
        const twin = sideEffects();
        const h = handlersOf(mod, sba.deps);
        // The twin is built from its own factory with the same side effects; its key lookup is its own default.
        const twinHandler = require(A(file))[factory](twin.deps);
        await quiet(() => h[name]({ session: ownerSession(), query: {}, headers: {}, ...reqOf() }, response()));
        await quiet(() => twinHandler({ session: ownerSession(), query: {}, headers: {}, ...reqOf() }, response()));
        const a = signedOf(sba.calls);
        const b = signedOf(twin.calls);
        const want = world === 'before' ? SBA_KEY.pubkey : OWN_KEY.pubkey;
        if (!a || a.pubkey !== SBA_KEY.pubkey) wrong.push(`${world}: /api/sba ${name} signed by ${who(a && a.pubkey)}`);
        if (!b || b.pubkey !== want) wrong.push(`${world}: the My Assistant ${name} signed by ${who(b && b.pubkey)}, want ${who(want)}`);
      });
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('K8: with no SBA key on this instance, each route refuses as its My Assistant twin does with no key — and signs nothing (ADR decision 1: "Every route signs as the SBA or refuses")', async () => {
  const cases = [
    ['outboxRelays', { body: { relays: [R1] } }, (r) => r.statusCode === 403 && r.body && r.body.code === 'no-assistant'],
    ['dutyMenu', { body: {} }, (r) => r.statusCode === 403 && r.body && r.body.code === 'no-assistant'],
    ['selfMap', { body: { on: true } }, (r) => r.statusCode === 403 && r.body && r.body.code === 'no-assistant'],
    ['publishProfile', { body: { customerPubkey: OWNER, content: { ...FORM } } }, (r) => r.statusCode === 400 && r.body && r.body.success === false],
    ['status', { query: {} }, (r) => r.statusCode === 200 && r.body && r.body.hasRelayKey === false && r.body.isOwner === true],
  ];
  const wrong = [];
  for (const [name, extra, ok] of cases) {
    const out = await run1('none', name, { session: ownerSession(), query: {}, body: {}, headers: {}, ...extra });
    if (!ok(out.res)) wrong.push(`${name}: got ${out.res.statusCode} ${show(out.res.body).slice(0, 200)}`);
    if (out.calls.imported.length) wrong.push(`${name}: signed ${out.calls.imported.length} event(s) with no SBA key`);
    if (otherKeyLookups(out.lookups).length) wrong.push(`${name}: fell back to ${show(otherKeyLookups(out.lookups))}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// Added by owner-assistant #7 (Loom G5.9.f): G5.9.d's review left mutant M8 alive (the caller's deps applied over the
// bound lookup). Today's ready handlers pass no deps; a later caller that does must still get the SBA's key.
test('K9: a caller\'s own getAssistantKeys in createSbaHandlers\' deps never chooses the key — each publish route still signs as the SBA and the status route answers about it, before and after the ask, and the caller\'s lookup is never asked (story 7 AC-1; ADR 0004 decision 1: the lookup is applied on top of deps)', async () => {
  const routes = [
    ['publishProfile', { body: { customerPubkey: OWNER, content: { ...FORM } } }, 0],
    ['outboxRelays', { body: { relays: [R1] } }, 10002],
    ['dutyMenu', { body: {} }, 39999],
    ['selfMap', { body: { on: true } }, 10040],
    ['status', { query: {} }, null],
  ];
  for (const world of ['before', 'after']) {
    for (const [name, extra, kind] of routes) {
      await withSba(world, async (mod, lookups) => {
        const { deps, calls } = sideEffects();
        const asked = [];
        // The caller hands in a lookup that answers the owner's own key, whatever it is asked for.
        const h = handlersOf(mod, { ...deps, getAssistantKeys: async (pk) => { asked.push(pk); return { ...OWN_KEY }; } });
        const res = response();
        await quiet(() => h[name]({ session: ownerSession(), query: {}, body: {}, headers: {}, ...extra }, res));
        const out = { res, calls, lookups };
        if (kind === null) {
          const b = res.body || {};
          assert(res.statusCode === 200 && b.success === true && b.hasRelayKey === true,
            `${world}: status answers 200 with a key; got ${res.statusCode} ${show(b).slice(0, 300)}`);
          assert(b.assistantPubkey === SBA_KEY.pubkey, `${world}: status answers about the SBA, not the caller's lookup's key; got ${who(b.assistantPubkey)}`);
          assert(calls.profileStates.length > 0 && calls.profileStates.every((s) => s.assistantPubkey === SBA_KEY.pubkey),
            `${world}: the status route looked up the SBA's profile; got ${show(calls.profileStates.map((s) => who(s.assistantPubkey)))}`);
        } else {
          assertSignedBySba(`${name}, with a caller's getAssistantKeys in deps`, world, out, kind);
        }
        assert(asked.length === 0, `${world}: ${name} asked the caller's getAssistantKeys (${show(asked)}); the SBA's bound lookup must win over deps`);
      });
    }
  }
});

// ── T: GET /api/sba/attention ───────────────────────────────────────────────────────────────────────────────────────

function hubKeys() {
  const att = require(ATTENTION);
  return { PROFILE: att.PROFILE, OUTBOX_RELAYS: att.OUTBOX_RELAYS, DUTY_MENU: att.DUTY_MENU, TREASURE_MAP: att.TREASURE_MAP, IDENTIFICATION_TAGS: att.IDENTIFICATION_TAGS };
}

test('T1: GET /api/sba/attention answers the SBA\'s pubkey and exactly the four identity actions, by the hub\'s own constants, whatever the query names (ADR decision 2)', async () => {
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'attention', { session: ownerSession(), query: { assistantPubkey: OWN_KEY.pubkey, customerPubkey: CUST }, body: {}, headers: {} });
    const b = out.res.body || {};
    const K = hubKeys();
    assert(out.res.statusCode === 200 && b.success === true && b.signedIn === true && b.hasAssistant === true,
      `${world}: { success: true, signedIn: true, hasAssistant: true, … }; got ${out.res.statusCode} ${show(b).slice(0, 300)}`);
    assert(b.assistantPubkey === SBA_KEY.pubkey, `${world}: assistantPubkey is the SBA's; got ${who(b.assistantPubkey)}`);
    const keys = Object.keys(b.actions || {}).sort();
    const want = [K.PROFILE, K.OUTBOX_RELAYS, K.DUTY_MENU, K.TREASURE_MAP].sort();
    assert(show(keys) === show(want), `${world}: the actions are exactly ${show(want)} — no identification-tags or Trusted Content entry; got ${show(keys)}`);
    assert(b.actions[K.PROFILE].fixture === 'profile' && b.actions[K.OUTBOX_RELAYS].fixture === 'outbox'
      && b.actions[K.DUTY_MENU].fixture === 'duty-menu' && b.actions[K.TREASURE_MAP].fixture === 'self-map',
    `${world}: each entry is its check's own answer; got ${show(b.actions).slice(0, 300)}`);
  }
});

test('T2: the four checks are the hub\'s own, run for the owner as viewer and the SBA as assistant; identification tags and Trusted Content are not checked, and no private key is read (ADR decision 2)', async () => {
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'attention', { session: ownerSession(), query: {}, body: {}, headers: {} });
    const c = out.calls.checks;
    const wrong = [];
    for (const k of ['profile', 'outbox', 'dutyMenu', 'selfMap']) {
      if (!c[k] || c[k].assistantPubkey !== SBA_KEY.pubkey) wrong.push(`the ${k} check got assistant ${who(c[k] && c[k].assistantPubkey)}`);
    }
    for (const k of ['dutyMenu', 'selfMap']) if (c[k] && c[k].viewer !== OWNER) wrong.push(`the ${k} check got viewer ${show(c[k].viewer)}, want the owner's session`);
    if (out.calls.trusted !== 0) wrong.push('the Trusted Content check ran');
    if (out.calls.scans.length !== 0) wrong.push(`this instance's relay was scanned ${out.calls.scans.length} time(s) — the identification-tags check ran`);
    if (!out.lookups.some(([n]) => n === 'getOwnerAssistantPubkey')) wrong.push(`the SBA's pubkey must come from getOwnerAssistantPubkey; lookups ${show(out.lookups)}`);
    const keyReads = out.lookups.filter(([n]) => n !== 'getOwnerAssistantPubkey');
    if (keyReads.length) wrong.push(`no other lookup, and no private key: asked ${show(keyReads)}`);
    assert(wrong.length === 0, `${world}: ${wrong.join('; ')}`);
  }
});

test('T3: a check that throws falls back exactly as the hub\'s does for the same throw — the four entries equal the hub\'s (ADR decision 2)', async () => {
  const throwChecks = ['profile', 'outbox', 'dutyMenu', 'selfMap'];
  const sba = await run1('after', 'attention', { session: ownerSession(), query: {}, body: {}, headers: {} }, { throwChecks });
  const hub = await hubAnswer({ throwChecks });
  const K = hubKeys();
  const wrong = [];
  for (const k of [K.PROFILE, K.OUTBOX_RELAYS, K.DUTY_MENU, K.TREASURE_MAP]) {
    const a = sba.res.body && sba.res.body.actions && sba.res.body.actions[k];
    const b = hub.actions[k];
    if (!b || b.reason !== 'check-failed') wrong.push(`fixture: the hub's ${k} is not check-failed (${show(b)})`);
    if (show(a) !== show(b)) wrong.push(`${k}: /api/sba/attention ${show(a)}, the hub ${show(b)}`);
  }
  assert(sba.res.statusCode === 200, `the answer is still 200; got ${sba.res.statusCode}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('T4: with no SBA configured, /api/sba/attention answers hasAssistant: false with no actions, and no check runs (as the hub answers a viewer with no assistant)', async () => {
  const out = await run1('none', 'attention', { session: ownerSession(), query: {}, body: {}, headers: {} });
  const b = out.res.body || {};
  assert(out.res.statusCode === 200 && b.success === true && b.signedIn === true && b.hasAssistant === false && show(b.actions) === show({}),
    `want { success: true, signedIn: true, hasAssistant: false, actions: {} }; got ${out.res.statusCode} ${show(b)}`);
  assert(Object.keys(out.calls.checks).length === 0, `no check runs; ran ${show(Object.keys(out.calls.checks))}`);
});

// Added by owner-assistant #7 (Loom G5.9.f): G5.9.d's review left mutant M16 alive — T1's hostile query never names a
// viewer, so nothing pinned that the viewer is the session's.
test('T5: GET /api/sba/attention takes the viewer from the session, never the request — a query or body naming another viewer changes nothing: the Duty Menu and self-Map checks still get the owner, and with no session nothing is checked (story 7 AC-2; ADR 0004 decision 2)', async () => {
  const hostile = { viewer: CUST, viewerPubkey: CUST, pubkey: CUST, assistantPubkey: OWN_KEY.pubkey, customerPubkey: CUST };
  for (const world of ['before', 'after']) {
    const out = await run1(world, 'attention', { session: ownerSession(), query: { ...hostile }, body: { viewer: CUST }, headers: {} });
    const b = out.res.body || {};
    const c = out.calls.checks;
    assert(out.res.statusCode === 200 && b.success === true && b.signedIn === true && b.hasAssistant === true && b.assistantPubkey === SBA_KEY.pubkey,
      `${world}: the answer is the SBA's, for the signed-in owner; got ${out.res.statusCode} ${show(b).slice(0, 300)}`);
    assert(c.dutyMenu && c.selfMap, `${world}: the Duty Menu and self-Map checks ran; ran ${show(Object.keys(c))}`);
    assert(c.dutyMenu.viewer === OWNER && c.selfMap.viewer === OWNER,
      `${world}: the viewer is the owner's session, not the request's ${show(CUST.slice(0, 8))}…; the Duty Menu check got ${show(c.dutyMenu.viewer)}, the self-Map check ${show(c.selfMap.viewer)}`);
  }
  // With no signed-in session, a request that names a viewer is still answered signed out, and nothing is checked.
  for (const session of [{}, { authenticated: false, pubkey: OWNER }]) {
    const out = await run1('after', 'attention', { session, query: { ...hostile }, body: { viewer: CUST }, headers: {} });
    const b = out.res.body || {};
    assert(out.res.statusCode === 200 && b.success === true && b.signedIn === false,
      `session ${show(session)}: answered signed out; got ${out.res.statusCode} ${show(b).slice(0, 300)}`);
    assert(Object.keys(out.calls.checks).length === 0, `session ${show(session)}: no check runs for a viewer the request names; ran ${show(Object.keys(out.calls.checks))}`);
  }
});

// ── H: the hub and identityActionsFor ───────────────────────────────────────────────────────────────────────────────

/** The hub's answer for the owner, every check stood in for (the identification-tags check reads an empty relay). */
async function hubAnswer(opts = {}) {
  const saved = require.cache[ATTENTION];
  delete require.cache[ATTENTION];
  try {
    const att = require(ATTENTION);
    const { deps, calls } = sideEffects(opts);
    const { TRUSTED_CONTENT_ACTIONS } = require(A('assistant/trustedContent.js'));
    const trusted = Object.fromEntries(Object.entries(TRUSTED_CONTENT_ACTIONS).map(([key, category]) => [key, { category, finished: true, done: true, fixture: key }]));
    const res = response();
    await quiet(() => att.handleAssistantAttention({ session: ownerSession() }, res, {
      ...deps,
      getAssistantPubkeyFor: async () => SBA_KEY.pubkey,
      getOwnAssistantPubkeyFor: async () => OWN_KEY.pubkey,
      checkTrustedContent: async (input) => { calls.trusted += 1; calls.checks.trusted = input; return trusted; },
    }));
    return { res, actions: (res.body && res.body.actions) || {}, calls, att, trusted, deps };
  } finally {
    if (saved) require.cache[ATTENTION] = saved; else delete require.cache[ATTENTION];
  }
}

test('H1: attention.js exports identityActionsFor({ viewer, assistantPubkey }, d), which runs the four identity checks and answers their four entries, keyed by the hub\'s constants (ADR decision 2)', async () => {
  const att = require(ATTENTION);
  assert(typeof att.identityActionsFor === 'function', `${rel(ATTENTION)} must export identityActionsFor({ viewer, assistantPubkey }, d) (ADR owner-assistant/0004 decision 2)`);
  const { deps, calls } = sideEffects();
  const got = await quiet(() => att.identityActionsFor({ viewer: OWNER, assistantPubkey: SBA_KEY.pubkey }, deps));
  const K = hubKeys();
  const want = [K.PROFILE, K.OUTBOX_RELAYS, K.DUTY_MENU, K.TREASURE_MAP].sort();
  assert(got && show(Object.keys(got).sort()) === show(want), `the four entries ${show(want)}; got ${show(got && Object.keys(got))}`);
  assert(got[K.OUTBOX_RELAYS].fixture === 'outbox' && got[K.TREASURE_MAP].fixture === 'self-map', `each entry is its check's answer; got ${show(got).slice(0, 300)}`);
  assert(calls.checks.profile.assistantPubkey === SBA_KEY.pubkey && calls.checks.selfMap.viewer === OWNER, `the checks get the viewer and assistant given; got ${show(calls.checks).slice(0, 300)}`);
});

test('H2: the hub calls identityActionsFor for its four identity entries, so both answers come from one function (ADR decision 2; Implementation notes)', () => {
  const src = code(fs.readFileSync(ATTENTION, 'utf8'));
  const at = src.indexOf('async function handleAssistantAttention');
  assert(at >= 0, `${rel(ATTENTION)} has no handleAssistantAttention`);
  const end = src.indexOf('\nasync function ', at + 10) >= 0 ? src.indexOf('\nasync function ', at + 10) : src.indexOf('\nfunction ', at + 10);
  const body = src.slice(at, end > at ? end : src.length);
  assert(/\bidentityActionsFor\s*\(/.test(body), 'handleAssistantAttention must call identityActionsFor(…) for profile, outbox-relays, duty-menu and treasure-map');
});

test('H3: guard — the hub\'s answer keeps all six checks\' entries: identification tags, the four identity actions and the three Trusted Content actions, the identity checks about the person\'s own assistant and Trusted Content about the work key (AC-8)', async () => {
  const { res, actions, calls, att, trusted } = await hubAnswer();
  const K = hubKeys();
  const want = [K.IDENTIFICATION_TAGS, K.OUTBOX_RELAYS, K.PROFILE, K.DUTY_MENU, K.TREASURE_MAP, ...Object.keys(trusted)].sort();
  assert(res.statusCode === 200 && res.body && res.body.success === true && res.body.hasAssistant === true, `the hub answers; got ${res.statusCode} ${show(res.body).slice(0, 200)}`);
  assert(show(Object.keys(actions).sort()) === show(want), `the hub's actions are ${show(want)}; got ${show(Object.keys(actions).sort())}`);
  assert(actions[K.IDENTIFICATION_TAGS] && Array.isArray(actions[K.IDENTIFICATION_TAGS].taggings), `identification-tags is still computed; got ${show(actions[K.IDENTIFICATION_TAGS])}`);
  assert(res.body.assistantPubkey === undefined, `the hub's answer gains no assistantPubkey field; got ${show(res.body.assistantPubkey)}`);
  for (const k of ['profile', 'outbox', 'dutyMenu', 'selfMap']) {
    assert(calls.checks[k] && calls.checks[k].assistantPubkey === OWN_KEY.pubkey, `the hub's ${k} check is about the person's own assistant; got ${who(calls.checks[k] && calls.checks[k].assistantPubkey)}`);
  }
  assert(calls.checks.trusted && calls.checks.trusted.assistantPubkey === SBA_KEY.pubkey, `the hub's Trusted Content check still compares with the work key; got ${who(calls.checks.trusted && calls.checks.trusted.assistantPubkey)}`);
  assert(typeof att.handleAssistantAttention === 'function', 'the hub is still handleAssistantAttention');
});

test('H4: the hub\'s four identity entries are identityActionsFor\'s for the same viewer, assistant and checks — answered and check-failed alike (ADR decision 2: "its answer is unchanged")', async () => {
  const att = require(ATTENTION);
  assert(typeof att.identityActionsFor === 'function', `${rel(ATTENTION)} must export identityActionsFor`);
  const K = hubKeys();
  const wrong = [];
  for (const throwChecks of [[], ['profile', 'outbox', 'dutyMenu', 'selfMap']]) {
    const hub = await hubAnswer({ throwChecks });
    const { deps } = sideEffects({ throwChecks });
    const mine = await quiet(() => att.identityActionsFor({ viewer: OWNER, assistantPubkey: OWN_KEY.pubkey }, deps));
    for (const k of [K.PROFILE, K.OUTBOX_RELAYS, K.DUTY_MENU, K.TREASURE_MAP]) {
      if (show(hub.actions[k]) !== show(mine && mine[k])) wrong.push(`${throwChecks.length ? 'thrown' : 'answered'} ${k}: hub ${show(hub.actions[k])}, identityActionsFor ${show(mine && mine[k])}`);
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── R: the module's ready handlers bind getOwnerAssistantKeys ──────────────────────────────────────────────────────

/** The real conf seam for the defaults that read the owner (getOwnerPubkey), put back afterwards. */
async function withConf(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-assistant-sba-'));
  const conf = path.join(dir, 'brainstorm.conf');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\nexport BRAINSTORM_ADMIN_PUBKEYS='${ADMIN}'\n`);
  const had = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const saved = process.env.BRAINSTORM_CONF_PATH;
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    return await fn();
  } finally {
    if (had) process.env.BRAINSTORM_CONF_PATH = saved; else delete process.env.BRAINSTORM_CONF_PATH;
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* a leftover temp folder is harmless */ }
  }
}
const READY = {
  handleSbaAttention: 'attention', handleSbaStatus: 'status', handleSbaPublishProfile: 'publishProfile',
  handleSbaPublishRelayList: 'outboxRelays', handleSbaPublishDutyMenu: 'dutyMenu', handleSbaSelfMap: 'selfMap',
};
async function ready(name, req) {
  return withConf(() => withSba('none', async (mod, lookups) => {
    assert(typeof mod[name] === 'function', `${rel(SBA)} must export the ready handler ${name} (createSbaHandlers()'s ${READY[name]}; test plan § Seams)`);
    const res = response();
    await quiet(() => mod[name](req, res));
    return { res, lookups };
  }));
}
function assertOnlyOwnerLookup(label, { lookups }, want = 'getOwnerAssistantKeys') {
  assert(lookups.some(([n]) => n === want), `${label}: the ready handler's lookup must be ${want}; asked ${show(lookups)}`);
  const other = lookups.filter(([n]) => n !== want && n !== 'hasAskedForOwnAssistant');
  assert(other.length === 0, `${label}: no other lookup — never getAssistantKeys or getOwnAssistantKeys; asked ${show(other)}`);
}

test('R1: handleSbaPublishRelayList reaches getOwnerAssistantKeys and refuses 403 no-assistant when it has none (ADR Implementation notes)', async () => {
  const r = await ready('handleSbaPublishRelayList', { session: ownerSession(), body: { relays: [R1] }, query: {}, headers: {} });
  assertOnlyOwnerLookup('outbox-relays/publish', r);
  assert(r.res.statusCode === 403 && r.res.body && r.res.body.code === 'no-assistant', `today's no-assistant refusal; got ${r.res.statusCode} ${show(r.res.body)}`);
});

test('R2: handleSbaPublishDutyMenu reaches getOwnerAssistantKeys and refuses 403 no-assistant when it has none', async () => {
  const r = await ready('handleSbaPublishDutyMenu', { session: ownerSession(), body: {}, query: {}, headers: {} });
  assertOnlyOwnerLookup('duty-menu/publish', r);
  assert(r.res.statusCode === 403 && r.res.body && r.res.body.code === 'no-assistant', `today's no-assistant refusal; got ${r.res.statusCode} ${show(r.res.body)}`);
});

test('R3: handleSbaSelfMap reaches getOwnerAssistantKeys and refuses 403 no-assistant when it has none', async () => {
  const r = await ready('handleSbaSelfMap', { session: ownerSession(), body: { on: true }, query: {}, headers: {} });
  assertOnlyOwnerLookup('self-map', r);
  assert(r.res.statusCode === 403 && r.res.body && r.res.body.code === 'no-assistant', `today's no-assistant refusal; got ${r.res.statusCode} ${show(r.res.body)}`);
});

test('R4: handleSbaPublishProfile reaches getOwnerAssistantKeys and refuses 400 when it has none, as the one writer does for an owner with no key', async () => {
  const r = await ready('handleSbaPublishProfile', { session: ownerSession(), body: { customerPubkey: OWNER, content: { ...FORM } }, query: {}, headers: {} });
  assertOnlyOwnerLookup('publish-profile', r);
  assert(r.res.statusCode === 400 && r.res.body && r.res.body.success === false, `the one writer's no-key refusal; got ${r.res.statusCode} ${show(r.res.body)}`);
});

test('R5: handleSbaStatus reaches getOwnerAssistantKeys for the session and answers hasRelayKey: false when it has none', async () => {
  const r = await ready('handleSbaStatus', { session: ownerSession(), query: { customerPubkey: CUST, defaults: '0' }, body: {}, headers: {} });
  assertOnlyOwnerLookup('status', r);
  assert(r.res.statusCode === 200 && r.res.body && r.res.body.hasRelayKey === false && r.res.body.isOwner === true,
    `the owner's no-key answer; got ${r.res.statusCode} ${show(r.res.body)}`);
});

test('R6: handleSbaAttention reads the SBA\'s pubkey from getOwnerAssistantPubkey — no private key — and answers hasAssistant: false when there is none', async () => {
  const r = await ready('handleSbaAttention', { session: ownerSession(), query: {}, body: {}, headers: {} });
  assertOnlyOwnerLookup('attention', r, 'getOwnerAssistantPubkey');
  assert(r.res.statusCode === 200 && r.res.body && r.res.body.hasAssistant === false, `no SBA, no actions; got ${r.res.statusCode} ${show(r.res.body)}`);
});

// ── helpers ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Source with comments blanked, so a structural check can't be satisfied (or tripped) by prose. */
function code(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const d = s[i + 1];
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); const stop = e === -1 ? s.length : e + 2; for (let k = i; k < stop; k++) out += s[k] === '\n' ? '\n' : ' '; i = stop; }
    else if (c === '/' && d === '/' && s[i - 1] !== ':') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } }
    else { out += c; i++; }
  }
  return out;
}

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #4 — the SBA\'s own routes: they sign as the SBA, and /api/sba/attention reads it\n');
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
