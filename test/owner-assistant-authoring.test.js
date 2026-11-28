'use strict';
/**
 * owner-assistant #1 (Loom G5.9.a): the owner's work on their own instance stays the SBA's, whoever the owner's
 * own Tapestry Assistant turns out to be.
 *
 * Story: engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md
 * ADR:   engineering-team/decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md
 * Plan:  engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.test-plan.md
 *
 * Stack-free. "Owner routed to a key of their own" is story 2's routing, stood in for here: through
 * getAuthoringKeys's deps (A), or by replacing the assistant lookups the routes reach (W).
 *
 *   A1      src/utils/assistantKeys.js exports isInstanceOwner and getAuthoringKeys
 *   A2      isInstanceOwner: the configured owner, in either case, and nobody else; no owner configured matches no one
 *   A3..A4  the owner, routed to a key of their own, still gets the SBA's key, in either case (AC-1)
 *   A5      with today's routing, every role gets exactly what getAssistantKeys gives it (AC-2)
 *   A6      with the owner routed to a key of their own, admins and customers still get their own, and a person
 *           with none gets none (AC-2)
 *   A7      with no owner configured, nobody gets the SBA's key through it (the null-owner guard)
 *   A8      the owner branch with only the routing stood in: the real getOwnerAssistantKeys, over a key store stood in
 *           through require.cache, gives the owner the SBA's key (review round 1, finding 1)
 *   W1..W5  each route's default key lookup asks getAuthoringKeys with the session's pubkey, never getAssistantKeys,
 *           and a person it finds no key for gets today's refusal (AC-1, AC-2): the three list-header
 *           dispositions, Dictionary new concept, Dictionary edit concept, DList curation's header, DList curation's
 *           Update
 *   W6      sentinel: the three defaults name getAuthoringKeys, and newConcept, editConcept and resyncConcept keep
 *           inheriting theirs
 *   W7      the sixth route, Dictionary re-sync, asks getAuthoringKeys too (ADR 0002 Amendment 1, A1)
 *
 * EXPECTED NOW (pre-implementation): A1–A7 and W1–W6 FAIL (getAuthoringKeys doesn't exist, and the routes ask
 * getAssistantKeys). A8, W7 and W6's re-sync check were added in review round 1, after the implementation, and pass
 * on it; they fail on the mutants the review named.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
const DISPOSITION = path.join(ROOT, 'src/api/list-headers/myAssistantDisposition.js');
const NEW_CONCEPT = path.join(ROOT, 'src/api/adoption/newConcept.js');
const EDIT_CONCEPT = path.join(ROOT, 'src/api/adoption/editConcept.js');
const CURATION = path.join(ROOT, 'src/api/dlist-curation/index.js');
const UPDATE = path.join(ROOT, 'src/api/dlist-curation/update.js');
const RESYNC = path.join(ROOT, 'src/api/adoption/resyncConcept.js');
const SKS = path.join(ROOT, 'src/utils/secureKeyStorage.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);

const OWNER = '1a'.repeat(32);
const SBA = '2b'.repeat(32);
const OWN = '3c'.repeat(32); // the owner's own Tapestry Assistant, as story 2 will mint it
const ADMIN = '4d'.repeat(32);
const ADMIN_TA = '5e'.repeat(32);
const CUST = '6f'.repeat(32);
const CUST_TA = '70'.repeat(32);
const GUEST = '81'.repeat(32);

const keysOf = (pubkey) => ({ pubkey, privkey: pubkey.split('').reverse().join(''), npub: `npub-of-${pubkey.slice(0, 8)}`, nsec: `nsec-of-${pubkey.slice(0, 8)}` });

/** The person's own assistant: story 2's routing when ownerOwn, today's when not. */
function personal(ownerOwn) {
  return (pk) => {
    if (pk === OWNER) return keysOf(ownerOwn ? OWN : SBA);
    if (pk === ADMIN) return keysOf(ADMIN_TA);
    if (pk === CUST) return keysOf(CUST_TA);
    return null;
  };
}
/** getAuthoringKeys's deps (ADR owner-assistant/0002 Decision 1), with every call logged. */
function deps({ owner = OWNER, ownerOwn = true } = {}) {
  const calls = [];
  const route = personal(ownerOwn);
  return {
    calls,
    d: {
      getOwnerPubkey: () => owner,
      getOwnerAssistantKeys: async () => { calls.push(['sba']); return keysOf(SBA); },
      getAssistantKeys: async (pk) => { calls.push(['personal', pk]); return route(pk); },
    },
  };
}

function ak() {
  let mod;
  try { mod = require(AK); } catch (err) { throw new Error(`${rel(AK)} must load stack-free — ${err.message.split('\n')[0]}`); }
  for (const name of ['isInstanceOwner', 'getAuthoringKeys']) {
    assert(typeof mod[name] === 'function', `ADR owner-assistant/0002 Decision 1: ${rel(AK)} must export ${name}(pubkey, deps)`);
  }
  return mod;
}
const pk = (keys) => (keys && typeof keys.pubkey === 'string' ? keys.pubkey : keys);

// ── A: the lookup ──────────────────────────────────────────────────────────────────────────────────────────────────

test('A1: assistantKeys exports isInstanceOwner and getAuthoringKeys beside the other lookups', () => {
  const mod = ak();
  for (const name of ['getAssistantKeys', 'getOwnerAssistantKeys', 'getOwnerAssistantPubkey', 'getAssistantPubkeyFor']) {
    assert(typeof mod[name] === 'function', `the existing lookup ${name} must still be exported`);
  }
});

test('A2: isInstanceOwner is true for the configured owner, in either case, and false for anyone else or when no owner is configured', () => {
  const { isInstanceOwner } = ak();
  const owner = (o) => ({ getOwnerPubkey: () => o });
  assert(isInstanceOwner(OWNER, owner(OWNER)) === true, 'the owner is the owner');
  assert(isInstanceOwner(OWNER.toUpperCase(), owner(OWNER)) === true, 'the owner\'s pubkey in capitals is still the owner');
  assert(isInstanceOwner(OWNER, owner(OWNER.toUpperCase())) === true, 'an owner configured in capitals still matches');
  for (const who of [ADMIN, CUST, GUEST, SBA]) assert(isInstanceOwner(who, owner(OWNER)) === false, `${who.slice(0, 4)}… is not the owner`);
  for (const configured of [null, undefined, '', 'unassigned', 'not-a-pubkey', OWNER.slice(0, 63)]) {
    for (const who of [OWNER, null, undefined, '', 'unassigned', configured]) {
      assert(isInstanceOwner(who, owner(configured)) === false,
        `with the owner configured as ${show(configured)}, nobody is the owner (asked about ${show(who)}): a missing or malformed owner matches no one`);
    }
  }
});

test('A3: the owner, routed to a Tapestry Assistant of their own, still gets the SBA\'s key (AC-1)', async () => {
  const { getAuthoringKeys } = ak();
  const { d } = deps({ ownerOwn: true });
  const got = await getAuthoringKeys(OWNER, d);
  assert(pk(got) === SBA, `getAuthoringKeys(owner) must be the SBA's key even when the owner's own assistant is another key; got ${show(pk(got))} (the owner's own is ${OWN.slice(0, 8)}…)`);
  assert(got && got.privkey === keysOf(SBA).privkey, 'it is the SBA\'s whole key, private half included, as the signing routes need it');
});

test('A4: the owner\'s pubkey in capitals gets the SBA\'s key too', async () => {
  const { getAuthoringKeys } = ak();
  const { d } = deps({ ownerOwn: true });
  const got = await getAuthoringKeys(OWNER.toUpperCase(), d);
  assert(pk(got) === SBA, `getAuthoringKeys(OWNER in capitals) must be the SBA's key; got ${show(pk(got))}`);
});

test('A5: with today\'s routing, every role gets exactly what getAssistantKeys gives it (AC-2)', async () => {
  const { getAuthoringKeys } = ak();
  const today = personal(false);
  for (const who of [OWNER, ADMIN, CUST, GUEST]) {
    const { d } = deps({ ownerOwn: false });
    const got = await getAuthoringKeys(who, d);
    assert(show(got) === show(today(who)), `${who.slice(0, 4)}…: today getAuthoringKeys must give what getAssistantKeys gives (${show(pk(today(who)))}); got ${show(pk(got))}`);
  }
});

test('A6: with the owner routed to a key of their own, admins and customers still get their own, and a person with none gets none (AC-2)', async () => {
  const { getAuthoringKeys } = ak();
  for (const [who, want] of [[ADMIN, ADMIN_TA], [CUST, CUST_TA], [GUEST, null]]) {
    const { d, calls } = deps({ ownerOwn: true });
    const got = await getAuthoringKeys(who, d);
    assert(pk(got) === want, `${who.slice(0, 4)}…: getAuthoringKeys must give their own assistant (${show(want)}); got ${show(pk(got))}`);
    assert(calls.some((c) => c[0] === 'personal' && c[1] === who), `${who.slice(0, 4)}…: their key comes from getAssistantKeys(their pubkey); calls ${show(calls)}`);
    assert(!calls.some((c) => c[0] === 'sba'), `${who.slice(0, 4)}…: nobody but the owner reaches the SBA's key; calls ${show(calls)}`);
  }
});

test('A7: with no owner configured, nobody gets the SBA\'s key through getAuthoringKeys — not even a missing pubkey (null-owner guard)', async () => {
  const { getAuthoringKeys } = ak();
  for (const configured of [null, '', 'unassigned']) {
    for (const who of [null, undefined, '', OWNER]) {
      const { d, calls } = deps({ owner: configured, ownerOwn: true });
      const got = await getAuthoringKeys(who, d);
      assert(!calls.some((c) => c[0] === 'sba') && pk(got) !== SBA,
        `owner configured as ${show(configured)}, asked about ${show(who)}: the SBA's key must not be returned; got ${show(pk(got))}, calls ${show(calls)}`);
    }
  }
});

/**
 * A fresh copy of assistantKeys, loaded over a stand-in SecureKeyStorage that holds the SBA's key as
 * 'tapestry-assistant', with the owner named in a temporary conf. Everything is put back afterwards: the module
 * cache, and BRAINSTORM_CONF_PATH.
 */
async function withRealOwnerBranch(fn) {
  const os = require('os');
  const asked = [];
  class StandInKeyStorage {
    constructor(config = {}) { this.storagePath = config.storagePath; }
    async getRelayKeys(slot) { asked.push(slot); return slot === 'tapestry-assistant' ? keysOf(SBA) : null; }
  }
  const saved = { ak: require.cache[AK], sks: require.cache[SKS] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-assistant-authoring-'));
  const conf = path.join(dir, 'brainstorm.conf');
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\n`);
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    require.cache[SKS] = { id: SKS, filename: SKS, loaded: true, exports: { SecureKeyStorage: StandInKeyStorage }, children: [], paths: [] };
    delete require.cache[AK];
    const fresh = require(AK);
    return await fn(fresh, asked);
  } finally {
    if (saved.sks) require.cache[SKS] = saved.sks; else delete require.cache[SKS];
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('A8: with only the routing stood in, the owner gets the SBA\'s key from the real getOwnerAssistantKeys — never the key routing gives them (review round 1)', async () => {
  ak();
  await withRealOwnerBranch(async (fresh, asked) => {
    const routing = [];
    const ownRouting = { getAssistantKeys: async (who) => { routing.push(who); return personal(true)(who); } };
    const got = await fresh.getAuthoringKeys(OWNER, ownRouting);
    assert(pk(got) === SBA, `getAuthoringKeys(owner) must come from getOwnerAssistantKeys's 'tapestry-assistant' slot (the SBA), not from routing (the owner's own ${OWN.slice(0, 8)}…); got ${show(pk(got))}`);
    assert(asked.includes('tapestry-assistant'), `the real getOwnerAssistantKeys read the 'tapestry-assistant' slot; the store was asked ${show(asked)}`);
    assert(!routing.includes(OWNER), `the owner is never sent through routing; routing was asked ${show(routing)}`);
    const cust = await fresh.getAuthoringKeys(CUST, ownRouting);
    assert(pk(cust) === CUST_TA && routing.includes(CUST), `a customer still goes through routing to their own; got ${show(pk(cust))}`);
  });
});

// ── W: each route's default lookup ─────────────────────────────────────────────────────────────────────────────────

function load(p) {
  try { return require(p); } catch (err) { throw new Error(`${rel(p)} must load stack-free — ${err.message.split('\n')[0]}`); }
}
function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}
/** A request the route accepts as far as its key lookup: same host, the owner signed in. */
const request = (extra = {}) => ({
  headers: { host: 'localhost:7778', origin: 'http://localhost:7778', 'content-type': 'application/json' },
  session: { authenticated: true, pubkey: OWNER },
  params: {},
  body: {},
  ...extra,
});

/**
 * Run `fn` with the two lookups the routes can reach replaced, and say which were asked. The authoring lookup finds
 * no key, so the route stops at its refusal; the person's own lookup throws, so a route still wired to it stops too.
 */
async function probe(fn) {
  const mod = require(AK);
  const saved = { getAuthoringKeys: mod.getAuthoringKeys, getAssistantKeys: mod.getAssistantKeys };
  const calls = [];
  mod.getAuthoringKeys = async (who) => { calls.push(['getAuthoringKeys', who]); return null; };
  mod.getAssistantKeys = async (who) => { calls.push(['getAssistantKeys', who]); throw new Error('the route asked getAssistantKeys'); };
  const quiet = console.error;
  console.error = () => {};
  try {
    const res = response();
    await fn(res);
    return { calls, res };
  } finally {
    console.error = quiet;
    Object.assign(mod, saved);
  }
}
function assertAuthoring(label, { calls, res }, refusal) {
  assert(!calls.some((c) => c[0] === 'getAssistantKeys'),
    `${label}: the default lookup must be getAuthoringKeys, not getAssistantKeys (ADR owner-assistant/0002 Decision 1); asked ${show(calls)}, answered ${res.statusCode} ${show(res.body)}`);
  assert(calls.length === 1 && calls[0][0] === 'getAuthoringKeys' && calls[0][1] === OWNER,
    `${label}: the route must ask getAuthoringKeys once, with the session's pubkey; asked ${show(calls)}`);
  assert(res.statusCode === refusal.status && res.body && res.body.success === false && refusal.error.test(String(res.body.error || '')),
    `${label}: with no key found, the refusal must read as it does today (${refusal.status} ${refusal.error}); got ${res.statusCode} ${show(res.body)}`);
}
const asOwner = { requireAuth: () => OWNER };

test('W1: the three My Assistant list-header dispositions ask getAuthoringKeys for the session, and refuse as today when it finds none (AC-1, AC-2)', async () => {
  const { createMyAssistantDispositionHandler } = load(DISPOSITION);
  for (const action of ['self-declare', 'b-defer', 'b-append']) {
    const handler = createMyAssistantDispositionHandler(action, asOwner);
    const out = await probe((res) => handler(request({ params: { handle: `39998:${SBA}:recipes` }, body: action === 'b-append' ? { target: `39998:${'9'.repeat(64)}:recipes` } : {} }), res));
    assertAuthoring(`disposition ${action}`, out, { status: 403, error: /no Tapestry Assistant/i });
  }
});

test('W2: Dictionary new concept asks getAuthoringKeys for the session, and refuses as today when it finds none (AC-1, AC-2)', async () => {
  const { createNewConceptHandler } = load(NEW_CONCEPT);
  const handler = createNewConceptHandler(asOwner);
  const out = await probe((res) => handler(request({ body: { name: 'Owls' } }), res));
  assertAuthoring('new concept', out, { status: 403, error: /Tapestry Assistant/i });
  assert(out.res.body.code === 'no-assistant', `new concept's refusal keeps its code no-assistant; got ${show(out.res.body)}`);
});

test('W3: Dictionary edit concept asks getAuthoringKeys for the session, and refuses as today when it finds none (AC-1, AC-2)', async () => {
  const { createEditConceptHandler } = load(EDIT_CONCEPT);
  const handler = createEditConceptHandler(asOwner);
  const out = await probe((res) => handler(request({ body: { coord: `39998:${SBA}:owls` } }), res));
  assertAuthoring('edit concept', out, { status: 403, error: /no Tapestry Assistant/i });
  assert(out.res.body.code === 'no-assistant', `edit concept's refusal keeps its code no-assistant; got ${show(out.res.body)}`);
});

test('W4: DList curation\'s header creation asks getAuthoringKeys for the session, and refuses as today when it finds none (AC-1, AC-2)', async () => {
  const { createAuthorCurationHeaderHandler } = load(CURATION);
  const handler = createAuthorCurationHeaderHandler(asOwner);
  const out = await probe((res) => handler(request({ body: { aTag: `39998:${'9'.repeat(64)}:dogs` } }), res));
  assertAuthoring('curation header', out, { status: 400, error: /no Tapestry Assistant is provisioned/i });
});

test('W5: DList curation\'s Update (copies, deletion requests, the header\'s upgrade) asks getAuthoringKeys for the session, and refuses as today when it finds none (AC-1, AC-2)', async () => {
  const { createUpdateHandler } = load(UPDATE);
  const handler = createUpdateHandler(asOwner);
  const out = await probe((res) => handler(request({ body: {} }), res));
  assertAuthoring('curation Update', out, { status: 400, error: /Tapestry Assistant/i });
});

/** Source with comments blanked, so a structural check can't be satisfied (or tripped) by prose. */
function code(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const n = s[i + 1];
    if (c === '/' && n === '*') { const e = s.indexOf('*/', i + 2); const stop = e === -1 ? s.length : e + 2; for (let k = i; k < stop; k++) out += s[k] === '\n' ? '\n' : ' '; i = stop; }
    else if (c === '/' && n === '/') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } }
    else if (c === "'" || c === '"' || c === '`') { const q = c; out += c; i++; while (i < s.length) { if (s[i] === '\\') { out += s[i] + (s[i + 1] || ''); i += 2; continue; } out += s[i]; if (s[i] === q) { i++; break; } i++; } }
    else { out += c; i++; }
  }
  return out;
}
/** The body of `function defaultDeps() { … }`, up to the first line that is a lone closing brace. */
function defaultDepsOf(file) {
  const src = code(fs.readFileSync(file, 'utf8'));
  const at = src.indexOf('function defaultDeps()');
  assert(at >= 0, `${rel(file)} must keep its defaultDeps()`);
  const end = src.indexOf('\n}\n', at);
  return src.slice(at, end === -1 ? src.length : end);
}

test('W7: Dictionary re-sync, the sixth route, asks getAuthoringKeys for the session, and refuses as today when it finds none (ADR 0002 Amendment 1, A1)', async () => {
  const { createResyncConceptHandler } = load(RESYNC);
  const handler = createResyncConceptHandler(asOwner);
  const out = await probe((res) => handler(request({ body: { coord: `39998:${SBA}:owls`, copyFrom: 'ab'.repeat(32) } }), res));
  assertAuthoring('re-sync concept', out, { status: 403, error: /no Tapestry Assistant/i });
  assert(out.res.body.code === 'no-assistant', `re-sync's refusal keeps its code no-assistant; got ${show(out.res.body)}`);
});

test('W6: sentinel — the three defaults name getAuthoringKeys and never getAssistantKeys; newConcept, editConcept and resyncConcept keep inheriting theirs', () => {
  for (const file of [DISPOSITION, CURATION, UPDATE]) {
    const body = defaultDepsOf(file);
    assert(/\.getAuthoringKeys\s*\(/.test(body), `${rel(file)}: defaultDeps() must call assistantKeys' getAuthoringKeys (ADR owner-assistant/0002, Implementation notes)`);
    assert(!/\.getAssistantKeys\s*\(/.test(body), `${rel(file)}: defaultDeps() must no longer call getAssistantKeys`);
  }
  for (const file of [NEW_CONCEPT, EDIT_CONCEPT]) {
    const body = defaultDepsOf(file);
    assert(!/assistantKeys/.test(body), `${rel(file)}: defaultDeps() takes its key lookup from myAssistantDisposition's, and names no assistantKeys lookup of its own`);
    assert(/getAssistantKeys:\s*d\.getAssistantKeys/.test(body), `${rel(file)}: defaultDeps() still inherits getAssistantKeys from myAssistantDisposition's defaults`);
  }
  const resync = defaultDepsOf(RESYNC);
  assert(!/assistantKeys/.test(resync), `${rel(RESYNC)}: defaultDeps() names no assistantKeys lookup of its own`);
  assert(/\.\.\.\s*edit\.defaultDeps\(\)/.test(resync), `${rel(RESYNC)}: defaultDeps() still spreads editConcept's defaults, so re-sync keeps the authoring lookup (ADR 0002 Amendment 1, A1)`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #1 — the owner\'s work stays the SBA\'s (authoring key lookup)\n');
  const log = console.log;
  for (const t of tests) {
    console.log = () => {}; // the config reader logs every lookup
    try {
      await t.fn();
      console.log = log;
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      console.log = log;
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
