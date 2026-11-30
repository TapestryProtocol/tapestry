'use strict';
/**
 * owner-assistant #5 (Loom G5.9.e): what the server tells the screens — which key is the owner's own Tapestry
 * Assistant, for every viewer, and whether the owner's key slot can't be read, for the owner only — and the refusal's
 * words (ADR owner-assistant/0005 decisions 1 and 2).
 *
 * Story: engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.md
 * ADR:   engineering-team/decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md
 * Plan:  engineering-team/stories/owner-assistant/5-say-which-assistant-each-screen-means.test-plan.md
 *
 * Stack-free. A real SecureKeyStorage over a temporary folder and master key stands in for secure-keys (as story 2's
 * test/owner-assistant-own-key.test.js); the route modules are loaded fresh over stand-ins in require.cache, which are
 * always put back, and BRAINSTORM_CONF_PATH is set only inside a test and restored in a finally.
 *
 *   K1..K6  isOwnKeySlotUnreadable: an empty slot, a readable key with or without the role, a file under another master
 *           key, bytes that don't parse, an envelope with no hex pubkey; the residual case (a pubkey, but private fields
 *           that don't decrypt) still shows the button; it never says "unreadable" when the ask would work; it reads no
 *           private field; only the owner; any throw answers false (AC-3; ADR decision 2)
 *   U1..U4  user-classification: the owner's answer carries ownKeyUnreadable before the ask, false after it, false on a
 *           throw; no one else's has the field (AC-3)
 *   O1..O4  GET /api/owner/pubkey: ownAssistantPubkey is null before the ask, the owner's own after it, never the SBA,
 *           null on a failure; no owner is still 404; it stays a public read (AC-1, AC-7; ADR decision 1)
 *   O5      the API document names ownKeyUnreadable, owner answers only (Implementation notes)
 *   P1, P2  provision-key's unreadable refusal: 409 owner-key-unreadable, § Words' line from one exported constant,
 *           naming no key; the server's line equals the UI's (AC-3, AC-7)
 *   G1      guard: step 1 of /setup stays done for the owner before and after the ask (AC-5)
 *
 * EXPECTED NOW (pre-implementation): K1–K6, U1–U3, O1, O2, O5, P1 and P2 FAIL (the check, the two fields and the new line
 * don't exist); U4, O3, O4 and G1 are guards and PASS — they pin what must not change.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
const SKS = path.join(ROOT, 'src/utils/secureKeyStorage.js');
const CONFIG = path.join(ROOT, 'src/utils/config.js');
const CUSTOMERS = path.join(ROOT, 'src/utils/customerManager.js');
const SETTINGS = path.join(ROOT, 'src/config/settings.js');
const CLASSIFY = path.join(ROOT, 'src/api/auth/getUserClassification.js');
const OWNER_API = path.join(ROOT, 'src/api/owner/index.js');
const ASSISTANT_API = path.join(ROOT, 'src/api/assistant/index.js');
const SETUP_STATUS = path.join(ROOT, 'src/api/setup/status.js');
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');
const WHICH = path.join(ROOT, 'ui/src/utils/whichAssistant.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const nostr = () => require(require.resolve('nostr-tools', { paths: [ROOT] }));

// Fixture keys, never live ones (CLAUDE.md: the TA pubkey is per deployment).
const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const CUST = '6f'.repeat(32);
const GUEST = '7e'.repeat(32);
const ROLE = 'owner-assistant';

/** § Words' unreadable line, word for word. */
const UNREADABLE_LINE = "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it.";

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-assistant-which-server-'));
let n = 0;

async function quiet(fn) {
  const log = console.log; const err = console.error; const warn = console.warn;
  console.log = () => {}; console.error = () => {}; console.warn = () => {};
  try { return await fn(); } finally { console.log = log; console.error = err; console.warn = warn; }
}
function keypair() {
  const { generateSecretKey, getPublicKey, nip19 } = nostr();
  const sk = generateSecretKey();
  const pubkey = getPublicKey(sk);
  return { privkey: Buffer.from(sk).toString('hex'), pubkey, npub: nip19.npubEncode(pubkey), nsec: nip19.nsecEncode(sk) };
}
/** A fresh key store: a folder, a master key, and the instance's SBA key in 'tapestry-assistant'. */
async function store() {
  const { SecureKeyStorage } = require(SKS);
  const dir = path.join(BASE, `keys-${n++}`, 'secure-keys');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const masterKey = crypto.randomBytes(32).toString('hex');
  const open = () => new SecureKeyStorage({ storagePath: dir, masterKey, storageType: 'encrypted-file' });
  const sba = keypair();
  await quiet(() => open().storeRelayKeys('tapestry-assistant', sba));
  return { dir, masterKey, open, sba };
}
const slotFile = (s, who = OWNER) => path.join(s.dir, `${who}.json`);

/**
 * Fill the owner's slot (or `who`'s). Returns the key written, when there is one, so a test can look for its private
 * half among what was decrypted.
 *   'empty'         nothing
 *   'roleless'      a readable key with no role (one from a time the owner was a customer): the ask adopts it
 *   'role'          a readable key with the role: the owner has asked
 *   'other-master'  a key with the role, stored under another master key (the master key changed after the ask)
 *   'not-json'      bytes that don't parse
 *   'no-pubkey'     an envelope that decrypts but names no pubkey
 *   'bad-pubkey'    an envelope whose pubkey isn't 64 hex
 *   'no-privkey'    an envelope with a pubkey but no private key (residual: the check can't tell)
 *   'bad-private'   an envelope with a pubkey whose private fields were encrypted under another master key (residual)
 */
async function fill(s, how, who = OWNER) {
  const { SecureKeyStorage } = require(SKS);
  const k = keypair();
  const write = (record) => s.open().storeToEncryptedFile(who, record);
  const now = new Date().toISOString();
  switch (how) {
    case 'empty': return null;
    case 'roleless': await s.open().storeRelayKeys(who, k); return k;
    case 'role': await s.open().storeRelayKeys(who, { ...k, role: ROLE }); return k;
    case 'other-master': {
      const other = new SecureKeyStorage({ storagePath: s.dir, masterKey: crypto.randomBytes(32).toString('hex'), storageType: 'encrypted-file' });
      await other.storeRelayKeys(who, { ...k, role: ROLE });
      return k;
    }
    case 'not-json': fs.writeFileSync(slotFile(s, who), 'this is not a key file\n', { mode: 0o640 }); return null;
    case 'no-pubkey': write({ npub: k.npub, privkey: s.open().encrypt(k.privkey), nsec: s.open().encrypt(k.nsec), createdAt: now, role: ROLE }); return k;
    case 'bad-pubkey': write({ pubkey: k.npub, npub: k.npub, privkey: s.open().encrypt(k.privkey), nsec: s.open().encrypt(k.nsec), createdAt: now, role: ROLE }); return k;
    case 'no-privkey': write({ pubkey: k.pubkey, npub: k.npub, createdAt: now, role: ROLE }); return k;
    case 'bad-private': {
      const other = new SecureKeyStorage({ storagePath: path.join(BASE, `other-${n++}`), masterKey: crypto.randomBytes(32).toString('hex'), storageType: 'encrypted-file' });
      write({ pubkey: k.pubkey, npub: k.npub, privkey: other.encrypt(k.privkey), nsec: other.encrypt(k.nsec), createdAt: now, role: ROLE });
      return k;
    }
    default: throw new Error(`unknown slot ${how}`);
  }
}
const READABLE = ['empty', 'roleless', 'role'];
const UNREADABLE = ['other-master', 'not-json', 'no-pubkey', 'bad-pubkey'];
const RESIDUAL = ['no-privkey', 'bad-private'];

/** A store whose every instance records what it decrypts and whether a private-key read was asked for. */
function spied(s) {
  const seen = { plaintexts: [], relayKeyReads: 0 };
  const openStore = () => {
    const st = s.open();
    const decrypt = st.decrypt.bind(st);
    st.decrypt = (v) => { const out = decrypt(v); seen.plaintexts.push(out); return out; };
    const getRelayKeys = st.getRelayKeys.bind(st);
    st.getRelayKeys = (...a) => { seen.relayKeyReads++; return getRelayKeys(...a); };
    return st;
  };
  return { seen, openStore };
}

function ak() {
  let mod;
  try { mod = require(AK); } catch (err) { throw new Error(`${rel(AK)} must load stack-free — ${err.message.split('\n')[0]}`); }
  assert(typeof mod.isOwnKeySlotUnreadable === 'function',
    `${rel(AK)} must export isOwnKeySlotUnreadable(pubkey, deps) (ADR owner-assistant/0005 decision 2); it exports ${show(Object.keys(mod))}`);
  return mod;
}
const depsFor = (s, { owner = OWNER, openStore = s.open } = {}) => ({
  getOwnerPubkey: () => owner,
  openStore,
  getAssistantKeys: async (pk) => (owner && pk === owner ? s.open().getRelayKeys('tapestry-assistant') : s.open().getRelayKeys(pk)),
});

// ── K: the check ───────────────────────────────────────────────────────────────────────────────────────────────────

test('K1: isOwnKeySlotUnreadable is false for an empty slot and for a readable key, with or without the role, and true for a file this instance can\'t read as a key — another master key, bytes that don\'t parse, an envelope with no 64-hex pubkey (AC-3; ADR decision 2)', async () => {
  const { isOwnKeySlotUnreadable } = ak();
  const wrong = [];
  for (const [how, want] of [...READABLE.map((h) => [h, false]), ...UNREADABLE.map((h) => [h, true])]) {
    const s = await store();
    await quiet(() => fill(s, how));
    const got = await quiet(() => isOwnKeySlotUnreadable(OWNER, depsFor(s)));
    if (got !== want) wrong.push(`${how}: expected ${want}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `isOwnKeySlotUnreadable: ${wrong.join('; ')}`);
});

test('K2: the residual case — an envelope that gives a pubkey but whose private fields don\'t decrypt (or are missing) still shows the button: the check says false, and the press is then refused by the ask with { unreadable: true } (ADR decision 2 "The residual case")', async () => {
  const { isOwnKeySlotUnreadable, askForOwnAssistant } = ak();
  const wrong = [];
  for (const how of RESIDUAL) {
    const s = await store();
    await quiet(() => fill(s, how));
    const before = fs.readFileSync(slotFile(s));
    const check = await quiet(() => isOwnKeySlotUnreadable(OWNER, depsFor(s)));
    if (check !== false) wrong.push(`${how}: the check opens the envelope only, which gives a pubkey, so it must say false; got ${show(check)}`);
    const asked = await quiet(() => askForOwnAssistant(OWNER, depsFor(s)));
    if (!asked || asked.unreadable !== true) wrong.push(`${how}: the ask, which reads the private key, refuses with { unreadable: true }; got ${show(asked && { unreadable: asked.unreadable, created: asked.created, adopted: asked.adopted })}`);
    if (!fs.readFileSync(slotFile(s)).equals(before)) wrong.push(`${how}: nothing is written over the slot`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('K3: the check never says "unreadable" when the ask would work — for every slot it calls unreadable the ask refuses as unreadable, and for every slot the ask fills it says false (ADR decision 2: "The check never shows the line when the ask would work")', async () => {
  const { isOwnKeySlotUnreadable, askForOwnAssistant } = ak();
  const wrong = [];
  for (const how of [...READABLE, ...UNREADABLE, ...RESIDUAL]) {
    const s = await store();
    await quiet(() => fill(s, how));
    const check = await quiet(() => isOwnKeySlotUnreadable(OWNER, depsFor(s)));
    const asked = await quiet(() => askForOwnAssistant(OWNER, depsFor(s)));
    const worked = !!asked && (asked.created === true || asked.adopted === true || asked.exists === true);
    if (check === true && !(asked && asked.unreadable === true)) wrong.push(`${how}: the check said unreadable, but the ask answered ${show(asked && { created: asked.created, adopted: asked.adopted, exists: asked.exists })}`);
    if (worked && check !== false) wrong.push(`${how}: the ask worked, so the check must have said false; it said ${show(check)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('K4: the check decrypts no private field — it opens the envelope only, never asks for the relay keys, and none of what it decrypts is a private key (ADR decision 2; Consequences: "No private field is decrypted")', async () => {
  const { isOwnKeySlotUnreadable } = ak();
  const wrong = [];
  for (const how of ['roleless', 'role', 'other-master', 'no-pubkey', 'bad-pubkey', 'no-privkey']) {
    const s = await store();
    const k = await quiet(() => fill(s, how));
    const { seen, openStore } = spied(s);
    await quiet(() => isOwnKeySlotUnreadable(OWNER, depsFor(s, { openStore })));
    if (seen.relayKeyReads > 0) wrong.push(`${how}: getRelayKeys was asked ${seen.relayKeyReads} time(s); it decrypts privkey and nsec`);
    const leaked = seen.plaintexts.filter((p) => k && (p === k.privkey || p === k.nsec || p.includes(k.nsec)));
    if (leaked.length) wrong.push(`${how}: a private field was decrypted`);
    if (seen.plaintexts.length > 2) wrong.push(`${how}: ${seen.plaintexts.length} decryptions for one check; the envelope is opened at most twice`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('K5: only the owner\'s slot is ever called unreadable — a customer\'s unreadable slot, or the owner\'s pubkey with no owner configured, is false; the owner\'s pubkey in capitals is the owner (ADR decision 2)', async () => {
  const { isOwnKeySlotUnreadable } = ak();
  const wrong = [];
  let s = await store();
  await quiet(() => fill(s, 'not-json', CUST));
  if ((await quiet(() => isOwnKeySlotUnreadable(CUST, depsFor(s)))) !== false) wrong.push('a customer\'s unreadable slot is not the owner\'s');
  for (const owner of [null, '', 'unassigned']) {
    s = await store();
    await quiet(() => fill(s, 'not-json'));
    const got = await quiet(() => isOwnKeySlotUnreadable(OWNER, depsFor(s, { owner })));
    if (got !== false) wrong.push(`owner configured as ${show(owner)}: expected false, got ${show(got)}`);
  }
  s = await store();
  await quiet(() => fill(s, 'not-json'));
  if ((await quiet(() => isOwnKeySlotUnreadable(OWNER.toUpperCase(), depsFor(s)))) !== true) wrong.push('the owner\'s pubkey in capitals is the owner, as isInstanceOwner says');
  if ((await quiet(() => isOwnKeySlotUnreadable(undefined, depsFor(s)))) !== false) wrong.push('no pubkey: false');
  assert(wrong.length === 0, wrong.join('; '));
});

test('K6: any throw answers false — a store that can\'t be opened, a file check or an envelope read that throws — and with no deps it reads the configured owner and this instance\'s key store (ADR decision 2)', async () => {
  const { isOwnKeySlotUnreadable } = ak();
  const s = await store();
  await quiet(() => fill(s, 'not-json'));
  const wrong = [];
  const boom = () => { throw new Error('boom'); };
  const variants = [
    ['openStore throws', { openStore: boom }],
    ['hasStoredFile throws', { openStore: () => Object.assign(s.open(), { hasStoredFile: async () => boom() }) }],
    ['getStoredPubkey throws', { openStore: () => Object.assign(s.open(), { getStoredPubkey: async () => boom() }) }],
    ['getOwnerPubkey throws', { getOwnerPubkey: boom }],
  ];
  for (const [label, extra] of variants) {
    let got;
    let threw = null;
    try { got = await quiet(() => isOwnKeySlotUnreadable(OWNER, { ...depsFor(s), ...extra })); } catch (err) { threw = err; }
    if (threw) wrong.push(`${label}: it threw (${threw.message}); it must answer false`);
    else if (got !== false) wrong.push(`${label}: expected false, got ${show(got)}`);
  }
  await withRealModule(s, async (fresh) => {
    const got = await quiet(() => fresh.isOwnKeySlotUnreadable(OWNER));
    if (got !== true) wrong.push(`with no deps, over this instance's store (the owner's slot holding bytes that don't parse): expected true, got ${show(got)}`);
  });
  assert(wrong.length === 0, wrong.join('; '));
});

/**
 * The real assistantKeys, loaded fresh over a SecureKeyStorage whose default folder and master key are the temporary
 * store's, with a conf naming the owner; `also` are module files to load fresh after it. Cache and env are put back.
 */
async function withRealModule(s, fn, also = []) {
  const { SecureKeyStorage: Real } = require(SKS);
  class AtTempStore extends Real {
    constructor(config = {}) { super({ storageType: 'encrypted-file', ...config, storagePath: s.dir, masterKey: s.masterKey }); }
  }
  const files = [AK, ...also];
  const saved = { sks: require.cache[SKS], mods: files.map((f) => require.cache[f]) };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\nexport BRAINSTORM_ADMIN_PUBKEYS='${ADMIN}'\n`);
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    require.cache[SKS] = { id: SKS, filename: SKS, loaded: true, exports: { ...saved.sks.exports, SecureKeyStorage: AtTempStore }, children: [], paths: [] };
    for (const f of files) delete require.cache[f];
    const fresh = require(AK);
    return await fn(fresh, ...also.map((f) => require(f)));
  } finally {
    require.cache[SKS] = saved.sks;
    files.forEach((f, i) => { if (saved.mods[i]) require.cache[f] = saved.mods[i]; else delete require.cache[f]; });
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
}

// ── U: the session ─────────────────────────────────────────────────────────────────────────────────────────────────

function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}
/**
 * The real classification handler over stand-ins: the owner, one admin, a customer record, and the key lookups. The
 * SBA is SBA_PK; `own` is what the own lookup gives the owner (SBA_PK before the ask); `check` stands in for
 * isOwnKeySlotUnreadable and every call it gets is recorded.
 */
const SBA_PK = '2b'.repeat(32);
const OWN_PK = '3c'.repeat(32);
async function classify(session, { own = SBA_PK, check = async () => false } = {}) {
  const asked = [];
  const stubs = {
    [CONFIG]: {
      getConfigFromFile: (k, d) => (k === 'BRAINSTORM_OWNER_PUBKEY' ? OWNER : d),
      getAdminPubkeys: () => [ADMIN],
    },
    [CUSTOMERS]: class { async initialize() {} async getCustomer(pk) { return pk === CUST ? { pubkey: CUST, status: 'active', name: 'c', id: 1 } : null; } },
    [AK]: {
      ...require(AK),
      getAssistantPubkeyFor: async (who) => (who === OWNER ? SBA_PK : who === ADMIN || who === CUST ? '5e'.repeat(32) : null),
      getOwnAssistantPubkeyFor: async (who, deps) => (who === OWNER ? own : deps && deps.getAssistantPubkeyFor ? deps.getAssistantPubkeyFor(who) : null),
      isOwnKeySlotUnreadable: async (who, ...rest) => { asked.push(who); return check(who, ...rest); },
    },
    [SETTINGS]: { getSettings: () => ({}), getDefaults: () => ({}), getOverrides: () => ({}) },
  };
  const saved = {};
  for (const [p, exp] of Object.entries(stubs)) {
    saved[p] = require.cache[p];
    require.cache[p] = { id: p, filename: p, loaded: true, exports: exp, children: [], paths: [] };
  }
  delete require.cache[CLASSIFY];
  try {
    const { handleGetUserClassification } = require(CLASSIFY);
    const res = response();
    await quiet(() => handleGetUserClassification({ session }, res));
    return { status: res.statusCode, body: res.body || {}, asked };
  } finally {
    delete require.cache[CLASSIFY];
    for (const [p, m] of Object.entries(saved)) { if (m) require.cache[p] = m; else delete require.cache[p]; }
  }
}
const signedIn = (pubkey) => ({ authenticated: true, pubkey });

test('U1: before the ask, the owner\'s user-classification answer carries ownKeyUnreadable — true when their key slot can\'t be read, false when it can — asked about the session\'s pubkey (AC-3; ADR decision 2)', async () => {
  const wrong = [];
  for (const flag of [true, false]) {
    const { status, body, asked } = await classify(signedIn(OWNER), { check: async () => flag });
    if (status !== 200 || body.classification !== 'owner') wrong.push(`the owner is still classified (got ${status} ${show(body)})`);
    if (body.ownKeyUnreadable !== flag) wrong.push(`slot ${flag ? 'unreadable' : 'readable'}: ownKeyUnreadable must be ${flag}, a boolean; got ${show(body.ownKeyUnreadable)}`);
    if (show(asked) !== show([OWNER])) wrong.push(`the check is asked once, about the session's pubkey; asked ${show(asked)}`);
    if (body.assistantPubkey !== SBA_PK || body.ownAssistantPubkey !== SBA_PK) wrong.push(`assistantPubkey and ownAssistantPubkey are unchanged; got ${show(body)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U2: after the ask the owner\'s answer says ownKeyUnreadable false, and the slot is not checked: it is checked only while ownAssistantPubkey equals assistantPubkey (ADR decision 2)', async () => {
  const { body, asked } = await classify(signedIn(OWNER), { own: OWN_PK, check: async () => true });
  assert(body.classification === 'owner' && body.ownAssistantPubkey === OWN_PK, `the owner after the ask; got ${show(body)}`);
  assert(body.ownKeyUnreadable === false, `after the ask ownKeyUnreadable is false; got ${show(body.ownKeyUnreadable)}`);
  assert(asked.length === 0, `after the ask the slot is not checked; it was asked about ${show(asked)}`);
});

test('U3: a check that fails never fails the answer — the owner is classified as always, with ownKeyUnreadable false (ADR Implementation notes: "Wrap it so a throw gives false")', async () => {
  const { status, body, asked } = await classify(signedIn(OWNER), { check: async () => { throw new Error('the slot could not be checked'); } });
  assert(asked.length === 1, `the path under test ran: the check was asked once; asked ${show(asked)}`);
  assert(status === 200 && body.success === true && body.classification === 'owner', `the owner is still classified; got ${status} ${show(body)}`);
  assert(body.ownKeyUnreadable === false, `a throw answers false; got ${show(body.ownKeyUnreadable)}`);
});

test('U4: guard — no one else\'s answer has the field, and no one else\'s slot is checked — an admin, a customer, a guest, or nobody signed in (AC-3: "Only the owner learns it")', async () => {
  const wrong = [];
  for (const [label, session, want] of [['an admin', signedIn(ADMIN), 'admin'], ['a customer', signedIn(CUST), 'customer'], ['a guest', signedIn(GUEST), 'guest'], ['nobody signed in', {}, 'unauthenticated']]) {
    const { body, asked } = await classify(session, { check: async () => true });
    if (body.classification !== want) wrong.push(`${label}: classified ${show(body.classification)}, expected ${want}`);
    if ('ownKeyUnreadable' in body) wrong.push(`${label}: the answer has ownKeyUnreadable ${show(body.ownKeyUnreadable)}`);
    if (asked.length) wrong.push(`${label}: the slot check was asked about ${show(asked)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── O: the owner's public answer ───────────────────────────────────────────────────────────────────────────────────

test('O1: GET /api/owner/pubkey answers ownAssistantPubkey beside pubkey — null before the ask (an empty slot, a key with no role, an unreadable slot), the owner\'s own key after it, never the SBA (AC-1; ADR decision 1)', async () => {
  const wrong = [];
  for (const how of ['empty', 'roleless', 'not-json', 'other-master', 'role']) {
    const s = await store();
    const k = await quiet(() => fill(s, how));
    await withRealModule(s, async (fresh, owner) => {
      const res = response();
      await quiet(() => owner.handleGetOwnerPubkey({ query: {}, headers: {} }, res));
      const b = res.body || {};
      const want = how === 'role' ? k.pubkey : null;
      if (res.statusCode !== 200 || b.success !== true || b.pubkey !== OWNER) wrong.push(`${how}: the answer keeps { success: true, pubkey: <owner> }; got ${res.statusCode} ${show(b)}`);
      if (!('ownAssistantPubkey' in b)) wrong.push(`${how}: no ownAssistantPubkey in ${show(b)}`);
      else if (b.ownAssistantPubkey !== want) wrong.push(`${how}: ownAssistantPubkey must be ${show(want)}; got ${show(b.ownAssistantPubkey)}`);
      if (b.ownAssistantPubkey === s.sba.pubkey) wrong.push(`${how}: the SBA is never named as the owner's own`);
    }, [OWNER_API]);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

/** The owner route, loaded fresh over a conf (or none) and a stand-in for assistantKeys. */
async function withOwnerApi({ ownerConfigured = true, stub = {} }, fn) {
  const saved = { ak: require.cache[AK], api: require.cache[OWNER_API] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, ownerConfigured ? `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\n` : '# no owner\n');
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    require.cache[AK] = { id: AK, filename: AK, loaded: true, exports: { ...require(AK), ...stub }, children: [], paths: [] };
    delete require.cache[OWNER_API];
    return await fn(require(OWNER_API));
  } finally {
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (saved.api) require.cache[OWNER_API] = saved.api; else delete require.cache[OWNER_API];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
}

test('O2: the owner\'s answer asks the own lookup with a fallback of none, so before the ask it can only be null — and a lookup that throws or answers nothing gives null, never a failed answer (ADR decision 1)', async () => {
  const wrong = [];
  const calls = [];
  // The own lookup as it is, before the ask: the fallback it is given is what it answers.
  await withOwnerApi({ stub: { getOwnAssistantPubkeyFor: async (who, deps) => { calls.push(who); return deps && typeof deps.getAssistantPubkeyFor === 'function' ? deps.getAssistantPubkeyFor(who) : '2b'.repeat(32); } } }, async (api) => {
    const res = response();
    await quiet(() => api.handleGetOwnerPubkey({ query: {}, headers: {} }, res));
    if (!res.body || res.body.ownAssistantPubkey !== null) wrong.push(`the fallback handed to the own lookup must answer null, so the SBA never comes back; got ${show(res.body)}`);
  });
  if (show(calls) !== show([OWNER])) wrong.push(`the own lookup is asked about the configured owner; asked ${show(calls)}`);
  for (const [label, impl] of [['throws', async () => { throw new Error('the store is gone'); }], ['answers undefined', async () => undefined]]) {
    await withOwnerApi({ stub: { getOwnAssistantPubkeyFor: impl } }, async (api) => {
      const res = response();
      await quiet(() => api.handleGetOwnerPubkey({ query: {}, headers: {} }, res));
      const b = res.body || {};
      if (res.statusCode !== 200 || b.success !== true || b.pubkey !== OWNER || b.ownAssistantPubkey !== null) wrong.push(`a lookup that ${label}: { success: true, pubkey, ownAssistantPubkey: null }; got ${res.statusCode} ${show(b)}`);
    });
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('O3: guard — with no owner configured the answer is still today\'s 404, and no key is looked up (ADR Implementation notes: "The 404 for no owner is unchanged")', async () => {
  const calls = [];
  await withOwnerApi({ ownerConfigured: false, stub: { getOwnAssistantPubkeyFor: async (who) => { calls.push(who); return null; } } }, async (api) => {
    const res = response();
    await quiet(() => api.handleGetOwnerPubkey({ query: {}, headers: {} }, res));
    assert(res.statusCode === 404 && show(res.body) === show({ success: false, error: 'Owner pubkey not configured' }), `expected today's 404; got ${res.statusCode} ${show(res.body)}`);
  });
  assert(calls.length === 0, `no owner, no lookup; asked ${show(calls)}`);
});

test('O4: guard — the owner\'s answer stays a public read, and provision-key and user-classification keep their entries (AC-7: no route renamed or re-gated)', () => {
  delete require.cache[ROUTE_ACCESS];
  const { resolveRouteAccess } = require(ROUTE_ACCESS);
  const want = [['GET', '/api/owner/pubkey', 'public'], ['GET', '/api/auth/user-classification', 'public'], ['POST', '/api/assistant/provision-key', 'signed-in']];
  const wrong = want.filter(([m, p, a]) => resolveRouteAccess(m, p) !== a).map(([m, p, a]) => `${m} ${p}: expected ${a}, got ${show(resolveRouteAccess(m, p))}`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('O5: the API document names ownKeyUnreadable in user-classification\'s answer, a boolean the owner\'s answers only carry, as signUpOpen is the guest\'s (ADR Implementation notes)', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8');
  const start = doc.indexOf('\n  /api/auth/user-classification:');
  assert(start >= 0, 'src/api/openapi.yaml documents /api/auth/user-classification');
  const rest = doc.slice(start + 1);
  const next = rest.search(/\n {2}\/api\//);
  const block = next >= 0 ? rest.slice(0, next) : rest;
  const m = block.match(/\n( +)ownKeyUnreadable:\n((?:\1 +.*\n?)+)/);
  assert(m, 'user-classification\'s schema has no ownKeyUnreadable property');
  assert(/type:\s*boolean/.test(m[2]), `ownKeyUnreadable is a boolean; got ${show(m[2].trim())}`);
  assert(/owner answers only/i.test(m[2].replace(/\s+/g, ' ')), `its description says owner answers only, as signUpOpen's says guest answers only; got ${show(m[2].trim())}`);
});

// ── P: the refusal's words ─────────────────────────────────────────────────────────────────────────────────────────

async function withAssistantApi(stub, fn) {
  const saved = { ak: require.cache[AK], api: require.cache[ASSISTANT_API] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\nexport BRAINSTORM_ADMIN_PUBKEYS='${ADMIN}'\n`);
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    require.cache[AK] = { id: AK, filename: AK, loaded: true, exports: { ...require(AK), ...stub }, children: [], paths: [] };
    delete require.cache[ASSISTANT_API];
    return await fn(require(ASSISTANT_API));
  } finally {
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (saved.api) require.cache[ASSISTANT_API] = saved.api; else delete require.cache[ASSISTANT_API];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
}

test('P1: provision-key refuses an unreadable slot with 409 owner-key-unreadable and § Words\' unreadable line, held in one exported constant, naming no key — no longer promising that any restore repairs it (AC-3, AC-7; ADR decision 2)', async () => {
  const asked = [];
  await withAssistantApi({ askForOwnAssistant: async (who) => { asked.push(who); return { unreadable: true }; } }, async (api) => {
    const res = response();
    await quiet(() => api.handleProvisionAssistantKey({ session: { authenticated: true, pubkey: OWNER }, body: {}, headers: {} }, res));
    const b = res.body || {};
    assert(show(asked) === show([OWNER]), `the owner's ask reached askForOwnAssistant; asked ${show(asked)}`);
    assert(res.statusCode === 409 && b.success === false && b.code === 'owner-key-unreadable', `the status and code are unchanged: 409 owner-key-unreadable; got ${res.statusCode} ${show(b)}`);
    assert(b.error === UNREADABLE_LINE, `the refusal's error is § Words' unreadable line; got ${show(b.error)}`);
    assert(b.pubkey === undefined && b.npub === undefined, `no key is named; got ${show(b)}`);
    const constants = Object.entries(api).filter(([, v]) => v === UNREADABLE_LINE).map(([k]) => k);
    assert(constants.length === 1, `${rel(ASSISTANT_API)} exports the line as one module constant, for a pin (ADR Implementation notes); exports holding it: ${show(constants)}`);
  });
});

test('P2: the server\'s refusal says exactly what the screens say before the press — the API\'s constant equals WHICH_ASSISTANT_COPY.unreadable (AC-3: "The refusal … says the same thing")', async () => {
  assert(fs.existsSync(WHICH), `${rel(WHICH)} does not exist yet (ADR owner-assistant/0005 decision 3)`);
  const { WHICH_ASSISTANT_COPY } = await import(pathToFileURL(WHICH).href);
  const ui = WHICH_ASSISTANT_COPY && WHICH_ASSISTANT_COPY.unreadable;
  const api = await withAssistantApi({}, async (mod) => Object.values(mod).filter((v) => typeof v === 'string' && /key slot/.test(v)));
  assert(ui === UNREADABLE_LINE, `the UI's line is § Words'; got ${show(ui)}`);
  assert(api.length === 1 && api[0] === ui, `the API's exported line equals the UI's; the API exports ${show(api)}`);
});

// ── G: guards ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('G1: guard — /setup\'s step 1 is done for the owner before the ask (the own lookup gives the SBA) and after it: status.js counts any key the own lookup gives (AC-5: "Step 1 still counts as done … before and after the press")', async () => {
  const { handleSetupStatus } = require(SETUP_STATUS);
  const wrong = [];
  for (const [label, own] of [['before the ask', SBA_PK], ['after the ask', OWN_PK]]) {
    const res = response();
    await quiet(() => handleSetupStatus({ session: signedIn(OWNER) }, res, {
      getOwnAssistantPubkeyFor: async () => own,
      getAssistantPubkeyFor: async () => SBA_PK,
      scanLocal: async () => [],
      readRelay: async () => ({ events: [] }),
      readConfiguredRelays: () => [],
      mapDefaultRelays: () => [],
      getConfigFromFile: (k, f) => f,
    }));
    const steps = res.body && res.body.steps;
    if (!steps || !steps.account || steps.account.done !== true) wrong.push(`${label}: step 1 is done; got ${show(steps && steps.account)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #5 — which key is the owner\'s own, whether their slot can be read, and the refusal\'s words\n');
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
  try { fs.rmSync(BASE, { recursive: true, force: true }); } catch { /* a leftover temp folder is harmless */ }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
