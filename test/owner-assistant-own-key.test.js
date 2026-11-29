'use strict';
/**
 * owner-assistant #2 (Loom G5.9.b): the owner can ask for a Tapestry Assistant of their own, recorded as a role on
 * the key's own record; a lookup of its own gives it; the old lookup keeps naming the SBA for the owner.
 *
 * Story: engineering-team/stories/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.md
 * ADR:   engineering-team/decisions/owner-assistant/0003-a-lookup-for-the-owners-own-assistant.md
 * Plan:  engineering-team/stories/owner-assistant/2-mint-the-owners-own-tapestry-assistant-and-route-the-owner-to-it.test-plan.md
 *
 * Stack-free. A real SecureKeyStorage over a temporary folder and master key stands in for secure-keys; the owner
 * comes from the lookups' deps (getOwnerPubkey) or a temporary conf (BRAINSTORM_CONF_PATH), always put back.
 *
 *   S1..S3  the key store keeps role 'owner-assistant' and drops any other; getRelayKeys returns it; getStoredRole
 *           reads it without decrypting the private fields (ADR Decision 2)
 *   K1..K5  getOwnAssistantKeys / getOwnAssistantPubkeyFor: the SBA's key until the owner has asked, even with a key
 *           in the slot (AC-1); the owner's own once they have (AC-4); exactly getAssistantKeys's for anyone else;
 *           getAssistantKeys, getAssistantPubkeyFor and listInstanceAssistants keep the SBA for the owner (AC-5);
 *           no owner configured, no own key
 *   Q1..Q4  askForOwnAssistant: an empty slot mints one with the role and leaves the SBA alone (AC-2); a key with no
 *           role is adopted, same key (AC-3); a key with the role is refused, nothing written (AC-2); two asks at
 *           once mint one key (Decision 3)
 *   P1..P3  POST /api/assistant/provision-key for the owner: 200 created, 200 adopted, 409 exists naming the pubkey;
 *           only the session's pubkey is ever asked about; an admin still takes today's path (AC-2, AC-3)
 *   P4      the status route says whether the owner has asked (ownAssistantAsked), so the page can offer the ask
 *   U1      user-classification answers ownAssistantPubkey beside assistantPubkey (AC-4)
 *   M1      mayCreateAssistant offers the ask to an owner who hasn't asked, and not after (AC-2)
 *
 * Round 1 (the review's blocking 1, and ADR 0003 Amendment 1):
 *   S4, S5  storeRelayKeys keeps a valid createdAt; hasStoredFile tells a file from an empty slot, decrypting nothing
 *   K6      a slot that doesn't read as a key reads as "not asked": the own lookups give the SBA
 *   Q5..Q7  asking over an unreadable slot writes nothing and answers { unreadable: true }; adopting keeps createdAt;
 *           nobody but the configured owner can ask
 *   P5      provision-key answers 409 owner-key-unreadable, naming no key
 *   U2      user-classification gives the own lookup the work key's pubkey (review non-blocking 2)
 *
 * Re-aimed by owner-assistant #5 (ADR owner-assistant/0005 decision 2): P5 pins § Words' unreadable line, which no longer
 * says any restore repairs the slot; U1 and U2 pin that only the owner's answer carries ownKeyUnreadable. P5 and U1
 * fail until story 5 is built; U2 passes before and after.
 *
 * EXPECTED NOW (pre-implementation): every test FAILS (the role, the lookups, the ask and the new fields don't exist).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
const SKS = path.join(ROOT, 'src/utils/secureKeyStorage.js');
const ASSISTANT_API = path.join(ROOT, 'src/api/assistant/index.js');
const CLASSIFY = path.join(ROOT, 'src/api/auth/getUserClassification.js');
const MENU = path.join(ROOT, 'ui/src/config/avatarMenuLinks.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const nostr = () => require(require.resolve('nostr-tools', { paths: [ROOT] }));

const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const CUST = '6f'.repeat(32);
const ROLE = 'owner-assistant';

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-assistant-own-key-'));
let n = 0;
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
function keypair() {
  const { generateSecretKey, getPublicKey, nip19 } = nostr();
  const sk = generateSecretKey();
  const pubkey = getPublicKey(sk);
  return { privkey: Buffer.from(sk).toString('hex'), pubkey, npub: nip19.npubEncode(pubkey), nsec: nip19.nsecEncode(sk) };
}
async function quiet(fn) {
  const log = console.log;
  const err = console.error;
  console.log = () => {};
  console.error = () => {};
  try { return await fn(); } finally { console.log = log; console.error = err; }
}
function ak() {
  let mod;
  try { mod = require(AK); } catch (err) { throw new Error(`${rel(AK)} must load stack-free — ${err.message.split('\n')[0]}`); }
  for (const name of ['getOwnAssistantKeys', 'getOwnAssistantPubkeyFor', 'askForOwnAssistant']) {
    assert(typeof mod[name] === 'function', `ADR owner-assistant/0003: ${rel(AK)} must export ${name}`);
  }
  return mod;
}
/** The deps ADR 0003's lookups take: the owner, the store, and what getAssistantKeys gives (today's routing). */
function depsFor(s, { owner = OWNER } = {}) {
  return {
    getOwnerPubkey: () => owner,
    openStore: s.open,
    getAssistantKeys: async (pk) => {
      if (owner && pk === owner) return s.open().getRelayKeys('tapestry-assistant');
      return s.open().getRelayKeys(pk);
    },
  };
}
const pk = (keys) => (keys && typeof keys.pubkey === 'string' ? keys.pubkey : keys);
const slotFile = (s, who = OWNER) => path.join(s.dir, `${who}.json`);

// ── S: the store keeps the role ────────────────────────────────────────────────────────────────────────────────────

test('S1: storeRelayKeys keeps role \'owner-assistant\', and getRelayKeys returns it', async () => {
  const s = await store();
  const k = keypair();
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...k, role: ROLE }));
  const back = await quiet(() => s.open().getRelayKeys(OWNER));
  assert(back && back.role === ROLE, `the record keeps its role; getRelayKeys gave ${show(back && back.role)}`);
  assert(back.privkey === k.privkey && back.pubkey === k.pubkey, 'the key itself is unchanged');
});

test('S2: any other role is dropped, and a record stored without one has none', async () => {
  const s = await store();
  await quiet(() => s.open().storeRelayKeys(CUST, { ...keypair(), role: 'admin' }));
  await quiet(() => s.open().storeRelayKeys(ADMIN, keypair()));
  const a = await quiet(() => s.open().getRelayKeys(CUST));
  const b = await quiet(() => s.open().getRelayKeys(ADMIN));
  assert(a && a.role === undefined, `a role outside the allow-list is dropped; got ${show(a && a.role)}`);
  assert(b && b.role === undefined, `no role in, no role out; got ${show(b && b.role)}`);
});

test('S3: getStoredRole reads the role from the outer envelope, null when there is none, without decrypting the private fields', async () => {
  const s = await store();
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...keypair(), role: ROLE }));
  await quiet(() => s.open().storeRelayKeys(CUST, keypair()));
  const st = s.open();
  assert(typeof st.getStoredRole === 'function', 'SecureKeyStorage must have getStoredRole(account) (ADR 0003 Decision 2)');
  assert(await st.getStoredRole(OWNER) === ROLE, 'the owner\'s record reads as owner-assistant');
  assert(await st.getStoredRole(CUST) === null, 'a record without a role reads as null');
  assert(await st.getStoredRole('ab'.repeat(32)) === null, 'an empty slot reads as null');
  const calls = [];
  const realDecrypt = st.decrypt.bind(st);
  st.decrypt = (v) => { calls.push(v); return realDecrypt(v); };
  await st.getStoredRole(OWNER);
  assert(calls.length === 1, `only the outer envelope is decrypted, never privkey or nsec; decrypt ran ${calls.length} times`);
});

test('S4: storeRelayKeys keeps a valid createdAt it is given, and stamps now otherwise (ADR 0003 Amendment 1)', async () => {
  const s = await store();
  const then = '2025-03-04T05:06:07.000Z';
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...keypair(), createdAt: then }));
  const kept = await quiet(() => s.open().getRelayKeys(OWNER));
  assert(kept && kept.createdAt === then, `a valid ISO createdAt is carried through; got ${show(kept && kept.createdAt)}`);
  for (const bad of [undefined, 'yesterday', 12345, '']) {
    const before = Date.now();
    await quiet(() => s.open().storeRelayKeys(CUST, { ...keypair(), createdAt: bad }));
    const got = await quiet(() => s.open().getRelayKeys(CUST));
    const at = Date.parse(got && got.createdAt);
    assert(Number.isFinite(at) && at >= before - 1000 && at <= Date.now() + 1000, `createdAt ${show(bad)} is stamped now; got ${show(got && got.createdAt)}`);
  }
});

test('S5: hasStoredFile says whether the account\'s file exists, readable or not, and decrypts nothing (ADR 0003 Amendment 1)', async () => {
  const s = await store();
  const st = s.open();
  assert(typeof st.hasStoredFile === 'function', 'SecureKeyStorage must have hasStoredFile(account) (ADR 0003 Amendment 1)');
  await quiet(() => unreadableSlot(s, 'other-master'));
  const calls = [];
  st.decrypt = () => { calls.push(1); throw new Error('hasStoredFile must not decrypt'); };
  assert(await st.hasStoredFile(OWNER) === true, 'a file this master key can\'t read still exists');
  assert(await st.hasStoredFile(CUST) === false, 'an empty slot has no file');
  assert(calls.length === 0, `nothing is decrypted; decrypt ran ${calls.length} times`);
});

/**
 * Put a file in the owner's slot that doesn't read as a key under the store's master key:
 *   'other-master'  a key with the role, stored under another master key (the master key changed after the ask)
 *   'not-json'      bytes that don't parse
 *   'no-privkey'    a record that decrypts but holds no private key
 */
async function unreadableSlot(s, how) {
  const { SecureKeyStorage } = require(SKS);
  if (how === 'other-master') {
    const other = new SecureKeyStorage({ storagePath: s.dir, masterKey: crypto.randomBytes(32).toString('hex'), storageType: 'encrypted-file' });
    await other.storeRelayKeys(OWNER, { ...keypair(), role: ROLE });
  } else if (how === 'not-json') {
    fs.writeFileSync(slotFile(s), 'this is not a key file\n', { mode: 0o640 });
  } else if (how === 'no-privkey') {
    const k = keypair();
    s.open().storeToEncryptedFile(OWNER, { pubkey: k.pubkey, npub: k.npub, createdAt: new Date().toISOString(), role: ROLE });
  } else {
    throw new Error(`unknown unreadable slot ${how}`);
  }
}
const UNREADABLE = ['other-master', 'not-json', 'no-privkey'];

// ── K: the lookups ─────────────────────────────────────────────────────────────────────────────────────────────────

test('K1: until the owner has asked, getOwnAssistantKeys gives the owner the SBA\'s key — even with a key already in the owner\'s slot (AC-1)', async () => {
  const { getOwnAssistantKeys, getOwnAssistantPubkeyFor } = ak();
  const s = await store();
  let got = await quiet(() => getOwnAssistantKeys(OWNER, depsFor(s)));
  assert(pk(got) === s.sba.pubkey, `an empty slot: the SBA's key; got ${show(pk(got))}`);
  const old = keypair();
  await quiet(() => s.open().storeRelayKeys(OWNER, old)); // a customer key from a time the owner was added by hand
  got = await quiet(() => getOwnAssistantKeys(OWNER, depsFor(s)));
  assert(pk(got) === s.sba.pubkey, `a key with no role in the slot: still the SBA's key; got ${show(pk(got))}`);
  assert(await quiet(() => getOwnAssistantPubkeyFor(OWNER, depsFor(s))) === s.sba.pubkey, 'getOwnAssistantPubkeyFor agrees');
});

test('K2: once the owner has asked, getOwnAssistantKeys gives the owner their own key (AC-4)', async () => {
  const { getOwnAssistantKeys, getOwnAssistantPubkeyFor } = ak();
  const s = await store();
  const own = keypair();
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...own, role: ROLE }));
  const got = await quiet(() => getOwnAssistantKeys(OWNER, depsFor(s)));
  assert(pk(got) === own.pubkey && got.privkey === own.privkey, `the owner's own key, private half included; got ${show(pk(got))}`);
  assert(await quiet(() => getOwnAssistantPubkeyFor(OWNER, depsFor(s))) === own.pubkey, 'getOwnAssistantPubkeyFor gives its pubkey');
  assert(await quiet(() => getOwnAssistantPubkeyFor(OWNER.toUpperCase(), depsFor(s))) === own.pubkey, 'the owner\'s pubkey in capitals too');
});

test('K3: for anyone but the owner, the own lookup gives exactly what getAssistantKeys gives', async () => {
  const { getOwnAssistantKeys } = ak();
  const s = await store();
  const custKey = keypair();
  await quiet(() => s.open().storeRelayKeys(CUST, custKey));
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...keypair(), role: ROLE }));
  const d = depsFor(s);
  assert(pk(await quiet(() => getOwnAssistantKeys(CUST, d))) === custKey.pubkey, 'a customer gets their own');
  assert(await quiet(() => getOwnAssistantKeys(ADMIN, d)) === null, 'an admin with no key gets none');
});

test('K4: once the owner has asked, the old lookups still name the SBA for the owner (AC-5, AC-6; ADR Decision 1)', async () => {
  const s = await store();
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...keypair(), role: ROLE }));
  // The real module, loaded over the temporary store and a conf naming the owner.
  await withRealModule(s, async (fresh) => {
    const a = await quiet(() => fresh.getAssistantKeys(OWNER));
    assert(pk(a) === s.sba.pubkey, `getAssistantKeys(owner) is still the SBA's key; got ${show(pk(a))}`);
    assert(await quiet(() => fresh.getAssistantPubkeyFor(OWNER)) === s.sba.pubkey, 'getAssistantPubkeyFor(owner) is still the SBA');
    const own = await quiet(() => fresh.getOwnAssistantKeys(OWNER));
    assert(pk(own) !== s.sba.pubkey && pk(own) === (await s.open().getStoredPubkey(OWNER)), `the default own lookup reads the owner's slot; got ${show(pk(own))}`);
  });
});

test('K5: with no owner configured, nobody gets an own key — not even the pubkey of a slot that holds one with the role', async () => {
  const { getOwnAssistantKeys } = ak();
  const s = await store();
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...keypair(), role: ROLE }));
  for (const owner of [null, '', 'unassigned']) {
    const got = await quiet(() => getOwnAssistantKeys(OWNER, depsFor(s, { owner })));
    assert(got === null || pk(got) === (await quiet(() => depsFor(s, { owner }).getAssistantKeys(OWNER))).pubkey,
      `owner configured as ${show(owner)}: the own lookup gives what getAssistantKeys gives, never the slot by its role; got ${show(pk(got))}`);
  }
});

test('K6: an owner\'s slot that doesn\'t read as a key reads as "not asked", and the own lookups give the SBA (ADR 0003 Amendment 1)', async () => {
  const { getOwnAssistantKeys, getOwnAssistantPubkeyFor, hasAskedForOwnAssistant } = ak();
  assert(typeof hasAskedForOwnAssistant === 'function', `${rel(AK)} must export hasAskedForOwnAssistant`);
  // The two real ways a slot stops reading: the master key changed, or the file broke. Both leave no readable role.
  // ('no-privkey' keeps a readable role and can only be made by hand; Q5 covers it, where the ask refuses it.)
  for (const how of ['other-master', 'not-json']) {
    const s = await store();
    await quiet(() => unreadableSlot(s, how));
    const d = depsFor(s);
    assert(await quiet(() => hasAskedForOwnAssistant(OWNER, d)) === false, `${how}: an unreadable slot is not an ask`);
    const keys = await quiet(() => getOwnAssistantKeys(OWNER, d));
    assert(pk(keys) === s.sba.pubkey, `${how}: getOwnAssistantKeys gives the SBA, the fail-safe side; got ${show(pk(keys))}`);
    assert(await quiet(() => getOwnAssistantPubkeyFor(OWNER, d)) === s.sba.pubkey, `${how}: getOwnAssistantPubkeyFor gives the SBA`);
  }
});

/**
 * The real assistantKeys, loaded fresh over a SecureKeyStorage whose default folder and master key are the
 * temporary store's, with a conf naming the owner. Module cache and environment are put back.
 */
async function withRealModule(s, fn) {
  const { SecureKeyStorage: Real } = require(SKS);
  class AtTempStore extends Real {
    constructor(config = {}) { super({ storageType: 'encrypted-file', ...config, storagePath: s.dir, masterKey: s.masterKey }); }
  }
  const saved = { ak: require.cache[AK], sks: require.cache[SKS] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\n`);
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    require.cache[SKS] = { id: SKS, filename: SKS, loaded: true, exports: { ...saved.sks.exports, SecureKeyStorage: AtTempStore }, children: [], paths: [] };
    delete require.cache[AK];
    return await fn(require(AK));
  } finally {
    require.cache[SKS] = saved.sks;
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
}

// ── Q: asking ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('Q1: asking with an empty slot mints a key into the owner\'s slot, with the role, and leaves the SBA\'s key alone (AC-2)', async () => {
  const { askForOwnAssistant } = ak();
  const s = await store();
  const sbaBytes = fs.readFileSync(path.join(s.dir, 'tapestry-assistant.json'));
  const out = await quiet(() => askForOwnAssistant(OWNER, depsFor(s)));
  assert(out && out.created === true && out.keys && /^[0-9a-f]{64}$/.test(out.keys.pubkey), `a new key is made; got ${show(out && { created: out.created, adopted: out.adopted, exists: out.exists })}`);
  const back = await quiet(() => s.open().getRelayKeys(OWNER));
  assert(back && back.pubkey === out.keys.pubkey && back.role === ROLE, `it is stored in the owner's slot with the role; got ${show(back && { pubkey: back.pubkey, role: back.role })}`);
  assert(back.pubkey !== s.sba.pubkey, 'it is not the SBA\'s key');
  assert(fs.readFileSync(path.join(s.dir, 'tapestry-assistant.json')).equals(sbaBytes), 'the SBA\'s slot is byte for byte as it was');
  const left = fs.readdirSync(path.dirname(s.dir)).filter((f) => f !== 'secure-keys');
  assert(left.length === 0, `no scratch folder is left behind; found ${show(left)}`);
});

test('Q2: asking with a key already in the slot and no role adopts that same key, with the role (AC-3)', async () => {
  const { askForOwnAssistant } = ak();
  const s = await store();
  const old = keypair();
  await quiet(() => s.open().storeRelayKeys(OWNER, old));
  const out = await quiet(() => askForOwnAssistant(OWNER, depsFor(s)));
  assert(out && out.created === false && out.adopted === true && out.keys && out.keys.pubkey === old.pubkey,
    `the key already there is adopted, nothing new is made; got ${show(out && { created: out.created, adopted: out.adopted, pubkey: out.keys && out.keys.pubkey })}`);
  const back = await quiet(() => s.open().getRelayKeys(OWNER));
  assert(back && back.privkey === old.privkey && back.role === ROLE, `the slot holds the same key, now with the role; got ${show(back && { pubkey: back.pubkey, role: back.role })}`);
});

test('Q3: asking when the owner already has one is refused, and nothing is written (AC-2)', async () => {
  const { askForOwnAssistant } = ak();
  const s = await store();
  const own = keypair();
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...own, role: ROLE }));
  const before = fs.readFileSync(slotFile(s));
  const out = await quiet(() => askForOwnAssistant(OWNER, depsFor(s)));
  assert(out && out.exists === true && !out.created && !out.adopted && out.keys && out.keys.pubkey === own.pubkey,
    `asking again says the owner already has one, naming it; got ${show(out && { exists: out.exists, created: out.created, adopted: out.adopted })}`);
  assert(fs.readFileSync(slotFile(s)).equals(before), 'the slot is byte for byte as it was');
});

test('Q4: two asks at once mint one key: one is created, the other finds it', async () => {
  const { askForOwnAssistant } = ak();
  const s = await store();
  const [a, b] = await quiet(() => Promise.all([askForOwnAssistant(OWNER, depsFor(s)), askForOwnAssistant(OWNER, depsFor(s))]));
  const created = [a, b].filter((x) => x && x.created);
  const found = [a, b].filter((x) => x && x.exists);
  assert(created.length === 1 && found.length === 1 && created[0].keys.pubkey === found[0].keys.pubkey,
    `exactly one ask mints, and the other names that same key; got ${show([a, b].map((x) => x && { created: x.created, exists: x.exists, pubkey: x.keys && x.keys.pubkey }))}`);
});

test('Q5: asking over a slot file that doesn\'t read as a key writes nothing and says so: the old bytes survive (AC-3; ADR 0003 Amendment 1)', async () => {
  const { askForOwnAssistant } = ak();
  for (const how of UNREADABLE) {
    const s = await store();
    await quiet(() => unreadableSlot(s, how));
    const before = fs.readFileSync(slotFile(s));
    const sbaBytes = fs.readFileSync(path.join(s.dir, 'tapestry-assistant.json'));
    const filesBefore = fs.readdirSync(s.dir).sort();
    let out;
    let threw = null;
    try { out = await quiet(() => askForOwnAssistant(OWNER, depsFor(s))); } catch (err) { threw = err; }
    assert(!threw, `${how}: the ask answers, it doesn't throw; threw ${threw && threw.message}`);
    assert(out && out.unreadable === true && !out.created && !out.adopted && !out.exists && !out.keys,
      `${how}: the answer is { unreadable: true } and names no key; got ${show(out && { unreadable: out.unreadable, created: out.created, adopted: out.adopted, exists: out.exists, keys: !!out.keys })}`);
    assert(fs.readFileSync(slotFile(s)).equals(before), `${how}: the owner's slot is byte for byte as it was — nothing is minted over it`);
    assert(fs.readFileSync(path.join(s.dir, 'tapestry-assistant.json')).equals(sbaBytes), `${how}: the SBA's slot is byte for byte as it was`);
    assert(show(fs.readdirSync(s.dir).sort()) === show(filesBefore), `${how}: no file is added beside the slot, not even one set aside; found ${show(fs.readdirSync(s.dir))}`);
    const left = fs.readdirSync(path.dirname(s.dir)).filter((f) => f !== 'secure-keys');
    assert(left.length === 0, `${how}: no scratch folder is made or left; found ${show(left)}`);
  }
});

test('Q6: adopting a key keeps the createdAt it was stored with (ADR 0003 Amendment 1)', async () => {
  const { askForOwnAssistant } = ak();
  const s = await store();
  const then = '2024-01-02T03:04:05.000Z';
  await quiet(() => s.open().storeRelayKeys(OWNER, { ...keypair(), createdAt: then }));
  const out = await quiet(() => askForOwnAssistant(OWNER, depsFor(s)));
  assert(out && out.adopted === true, `the key is adopted; got ${show(out && { adopted: out.adopted, created: out.created })}`);
  const back = await quiet(() => s.open().getRelayKeys(OWNER));
  assert(back && back.role === ROLE && back.createdAt === then, `the adopted key keeps its createdAt; got ${show(back && { role: back.role, createdAt: back.createdAt })}`);
});

test('Q7: nobody but the configured owner can ask, and a refused ask writes nothing (AC-2)', async () => {
  const { askForOwnAssistant } = ak();
  const cases = [
    [CUST, OWNER, 'a customer asking with the owner configured'],
    [OWNER, null, 'the owner\'s pubkey with no owner configured'],
    [OWNER, 'unassigned', 'the owner\'s pubkey with the owner unassigned'],
  ];
  for (const [who, owner, label] of cases) {
    const s = await store();
    const filesBefore = fs.readdirSync(s.dir).sort();
    let out;
    let threw = null;
    try { out = await quiet(() => askForOwnAssistant(who, depsFor(s, { owner }))); } catch (err) { threw = err; }
    assert(threw || (out && !out.created && !out.adopted && !out.keys), `${label}: the ask is refused; got ${show(out && { created: out.created, adopted: out.adopted })}`);
    assert(show(fs.readdirSync(s.dir).sort()) === show(filesBefore), `${label}: nothing is written; found ${show(fs.readdirSync(s.dir))}`);
    const left = fs.readdirSync(path.dirname(s.dir)).filter((f) => f !== 'secure-keys');
    assert(left.length === 0, `${label}: no scratch folder is made; found ${show(left)}`);
  }
});

// ── P: the route ───────────────────────────────────────────────────────────────────────────────────────────────────

function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}
/** The assistant API module, loaded fresh over a stand-in assistantKeys, with a conf naming the owner. */
async function withAssistantApi(stub, fn) {
  const saved = { ak: require.cache[AK], api: require.cache[ASSISTANT_API] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\nexport BRAINSTORM_ADMIN_PUBKEYS='${ADMIN}'\n`);
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    const real = require(AK);
    require.cache[AK] = { id: AK, filename: AK, loaded: true, exports: { ...real, ...stub }, children: [], paths: [] };
    delete require.cache[ASSISTANT_API];
    return await fn(require(ASSISTANT_API));
  } finally {
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (saved.api) require.cache[ASSISTANT_API] = saved.api; else delete require.cache[ASSISTANT_API];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
}
const ownerSession = (who = OWNER) => ({ session: { authenticated: true, pubkey: who }, body: { pubkey: CUST }, headers: {} });
const sample = keypair();

test('P1: provision-key for the owner asks askForOwnAssistant about the session\'s pubkey only, and answers 200 created / 200 adopted / 409 exists (AC-2, AC-3)', async () => {
  for (const [outcome, want] of [
    [{ created: true, keys: sample }, { status: 200, created: true }],
    [{ created: false, adopted: true, keys: sample }, { status: 200, created: false, adopted: true }],
    [{ exists: true, keys: sample }, { status: 409 }],
  ]) {
    const asked = [];
    await withAssistantApi({ askForOwnAssistant: async (who) => { asked.push(who); return outcome; } }, async (api) => {
      const res = response();
      await quiet(() => api.handleProvisionAssistantKey(ownerSession(), res));
      assert(show(asked) === show([OWNER]), `the owner's ask goes to askForOwnAssistant with the session's pubkey only (never the body's); asked ${show(asked)}`);
      assert(res.statusCode === want.status, `${show(outcome)}: answers ${want.status}; got ${res.statusCode} ${show(res.body)}`);
      const b = res.body || {};
      if (want.status === 200) {
        assert(b.success === true && b.pubkey === sample.pubkey && b.created === want.created && (want.adopted ? b.adopted === true : !b.adopted),
          `${show(outcome)}: the answer is ${show(want)} with the pubkey; got ${show(b)}`);
      } else {
        assert(b.success === false && b.pubkey === sample.pubkey, `an owner who already has one is refused, naming its pubkey; got ${show(b)}`);
      }
      assert(!show(b).includes(sample.privkey) && !show(b).includes(sample.nsec), 'no private key in the answer');
    });
  }
});

test('P2: an admin\'s provision-key still takes today\'s path: askForOwnAssistant is never asked', async () => {
  const asked = [];
  await withAssistantApi({ askForOwnAssistant: async (who) => { asked.push(who); return { created: true, keys: sample }; } }, async (api) => {
    const res = response();
    await quiet(() => api.handleProvisionAssistantKey(ownerSession(ADMIN), res));
    assert(asked.length === 0, `an admin's ask never reaches askForOwnAssistant; asked ${show(asked)}`);
    assert(res.statusCode !== 401 && res.statusCode !== 403, `an admin may still provision for themselves; got ${res.statusCode} ${show(res.body)}`);
  });
});

test('P3: provision-key with no session is refused before anything is asked', async () => {
  const asked = [];
  await withAssistantApi({ askForOwnAssistant: async (who) => { asked.push(who); return { created: true, keys: sample }; } }, async (api) => {
    const res = response();
    await quiet(() => api.handleProvisionAssistantKey({ session: {}, body: { pubkey: OWNER } }, res));
    assert(res.statusCode === 401 && asked.length === 0, `401, nothing asked; got ${res.statusCode}, asked ${show(asked)}`);
  });
});

test('P4: the status route tells the owner whether they have asked for their own (ownAssistantAsked)', async () => {
  // Every lookup is stood in for consistently, so the route may tell by any of them: the own key differs from the
  // SBA's exactly when the owner has asked.
  const sbaKeys = keypair();
  for (const [asked, own] of [[false, sbaKeys], [true, sample]]) {
    await withAssistantApi({
      getAssistantKeys: async (who) => (who === OWNER ? sbaKeys : null),
      getAssistantPubkeyFor: async (who) => (who === OWNER ? sbaKeys.pubkey : null),
      getOwnAssistantKeys: async (who) => (who === OWNER ? own : null),
      getOwnAssistantPubkeyFor: async (who) => (who === OWNER ? own.pubkey : null),
      hasAskedForOwnAssistant: async (who) => (who === OWNER ? asked : false),
    }, async (api) => {
      const handler = api.createAssistantStatusHandler({
        resolveAssistantProfileState: async () => ({ published: null, finished: true }),
        getPersonName: async () => 'Owner',
        describeInstance: () => ({}),
      });
      const res = response();
      await quiet(() => handler({ session: { authenticated: true, pubkey: OWNER }, query: { customerPubkey: OWNER, defaults: '0' }, headers: {} }, res));
      const b = res.body || {};
      assert(b.ownAssistantAsked === asked, `the owner's status says ownAssistantAsked: ${asked}; got ${res.statusCode} ${show(b).slice(0, 300)}`);
    });
  }
});

/** § Words' unreadable line (owner-assistant #5, ADR owner-assistant/0005 decision 2), word for word. */
const UNREADABLE_LINE = "Your key slot holds a key this instance can't read, so a Tapestry Assistant of your own can't be made here, and nothing was changed. Until it is repaired, your pages act on the Second Brain Assistant. Restoring a backup of this instance that holds your Tapestry Assistant's key repairs it.";

test('P5: provision-key answers 409 owner-key-unreadable when the owner\'s slot holds a key this instance can\'t read, naming no key, in § Words\' unreadable line (ADR 0003 Amendment 1; re-aimed by owner-assistant #5, ADR 0005 decision 2)', async () => {
  const asked = [];
  await withAssistantApi({ askForOwnAssistant: async (who) => { asked.push(who); return { unreadable: true }; } }, async (api) => {
    const res = response();
    await quiet(() => api.handleProvisionAssistantKey(ownerSession(), res));
    const b = res.body || {};
    assert(show(asked) === show([OWNER]), `the owner's ask is asked about the session's pubkey; asked ${show(asked)}`);
    assert(res.statusCode === 409 && b.success === false && b.code === 'owner-key-unreadable',
      `an unreadable slot is refused 409 with code owner-key-unreadable; got ${res.statusCode} ${show(b)}`);
    assert(typeof b.error === 'string' && /backup|restor/i.test(b.error), `the error says a backup restore repairs it; got ${show(b.error)}`);
    // Re-aimed by owner-assistant #5: the line no longer says that any restore repairs the slot (memo 143).
    assert(b.error === UNREADABLE_LINE, `the error is § Words' unreadable line (story 5); got ${show(b.error)}`);
    assert(b.pubkey === undefined && b.npub === undefined, `no key is named, since none was read; got ${show(b)}`);
  });
});

// ── U: the session ─────────────────────────────────────────────────────────────────────────────────────────────────

test('U1: user-classification answers ownAssistantPubkey beside assistantPubkey: the owner\'s own once asked, else the same key (AC-4)', async () => {
  const SBA = '2b'.repeat(32);
  const OWN = '3c'.repeat(32);
  const saved = { ak: require.cache[AK], c: require.cache[CLASSIFY] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\nexport BRAINSTORM_ADMIN_PUBKEYS='${ADMIN}'\n`);
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    const real = require(AK);
    require.cache[AK] = { id: AK, filename: AK, loaded: true, children: [], paths: [], exports: {
      ...real,
      getAssistantPubkeyFor: async (who) => (who === OWNER ? SBA : who === ADMIN ? '5e'.repeat(32) : null),
      getOwnAssistantPubkeyFor: async (who) => (who === OWNER ? OWN : who === ADMIN ? '5e'.repeat(32) : null),
    } };
    delete require.cache[CLASSIFY];
    const { handleGetUserClassification } = require(CLASSIFY);
    const ask = async (session) => { const res = response(); await quiet(() => handleGetUserClassification({ session }, res)); return res.body || {}; };
    const o = await ask({ authenticated: true, pubkey: OWNER });
    assert(o.classification === 'owner' && o.assistantPubkey === SBA && o.ownAssistantPubkey === OWN,
      `the owner: assistantPubkey stays the SBA, ownAssistantPubkey is their own; got ${show(o)}`);
    // Re-aimed by owner-assistant #5 (ADR 0005 decision 2): the owner's answer carries ownKeyUnreadable, false once they
    // have asked; no one else's answer has the field.
    assert(o.ownKeyUnreadable === false, `the owner after the ask: ownKeyUnreadable false; got ${show(o.ownKeyUnreadable)}`);
    const a = await ask({ authenticated: true, pubkey: ADMIN });
    assert(a.assistantPubkey === '5e'.repeat(32) && a.ownAssistantPubkey === a.assistantPubkey, `an admin: the two are the same; got ${show(a)}`);
    assert(!('ownKeyUnreadable' in a), `an admin's answer has no ownKeyUnreadable; got ${show(a)}`);
    const v = await ask({});
    assert(v.classification === 'unauthenticated' && v.ownAssistantPubkey === null, `signed out: ownAssistantPubkey is null; got ${show(v)}`);
    assert(!('ownKeyUnreadable' in v), `signed out: no ownKeyUnreadable; got ${show(v)}`);
  } finally {
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (saved.c) require.cache[CLASSIFY] = saved.c; else delete require.cache[CLASSIFY];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
});

test('U2: user-classification hands the own lookup the work key\'s pubkey, so it never reads a private key twice (review non-blocking 2)', async () => {
  const WORK = '5e'.repeat(32);
  const saved = { ak: require.cache[AK], c: require.cache[CLASSIFY] };
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  const conf = path.join(BASE, `conf-${n++}`);
  fs.writeFileSync(conf, `export BRAINSTORM_OWNER_PUBKEY='${OWNER}'\nexport BRAINSTORM_ADMIN_PUBKEYS='${ADMIN}'\n`);
  const given = [];
  try {
    process.env.BRAINSTORM_CONF_PATH = conf;
    const real = require(AK);
    require.cache[AK] = { id: AK, filename: AK, loaded: true, children: [], paths: [], exports: {
      ...real,
      getAssistantPubkeyFor: async (who) => (who === ADMIN ? WORK : null),
      getOwnAssistantPubkeyFor: async (who, deps) => {
        given.push({ who, fallback: deps && typeof deps.getAssistantPubkeyFor === 'function' ? await deps.getAssistantPubkeyFor(who) : 'none' });
        return deps && typeof deps.getAssistantPubkeyFor === 'function' ? deps.getAssistantPubkeyFor(who) : null;
      },
    } };
    delete require.cache[CLASSIFY];
    const { handleGetUserClassification } = require(CLASSIFY);
    const res = response();
    await quiet(() => handleGetUserClassification({ session: { authenticated: true, pubkey: ADMIN } }, res));
    const b = res.body || {};
    assert(b.assistantPubkey === WORK && b.ownAssistantPubkey === WORK, `an admin: both fields name the work key; got ${show(b)}`);
    assert(!('ownKeyUnreadable' in b), `an admin's answer has no ownKeyUnreadable (re-aimed by owner-assistant #5); got ${show(b)}`);
    assert(given.length === 1 && given[0].who === ADMIN && given[0].fallback === WORK,
      `the own lookup is given { getAssistantPubkeyFor } answering the work key already looked up, as attention.js and setup/status.js do; got ${show(given)}`);
  } finally {
    if (saved.ak) require.cache[AK] = saved.ak; else delete require.cache[AK];
    if (saved.c) require.cache[CLASSIFY] = saved.c; else delete require.cache[CLASSIFY];
    if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  }
});

// ── M: the menu offers the ask ─────────────────────────────────────────────────────────────────────────────────────

test('M1: mayCreateAssistant offers the ask to an owner who hasn\'t asked, and not after; admins and customers as today (AC-2)', async () => {
  const { mayCreateAssistant } = await import(pathToFileURL(MENU).href);
  const SBA = '2b'.repeat(32);
  const OWN = '3c'.repeat(32);
  const cases = [
    [{ classification: 'owner', assistantPubkey: SBA, ownAssistantPubkey: SBA }, true, 'an owner who hasn\'t asked'],
    [{ classification: 'owner', assistantPubkey: SBA, ownAssistantPubkey: OWN }, false, 'an owner who has asked'],
    [{ classification: 'admin', assistantPubkey: null, ownAssistantPubkey: null }, true, 'an admin'],
    [{ classification: 'customer', assistantPubkey: CUST, ownAssistantPubkey: CUST }, true, 'a customer'],
    [{ classification: 'guest' }, false, 'a guest'],
    [null, false, 'nobody signed in'],
  ];
  for (const [user, want, who] of cases) {
    assert(mayCreateAssistant(user) === want, `${who}: mayCreateAssistant must be ${want}; got ${mayCreateAssistant(user)}`);
  }
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #2 — the owner\'s own Tapestry Assistant: the store, the lookups and the ask\n');
  const log = console.log;
  for (const t of tests) {
    console.log = () => {};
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
  try { fs.rmSync(BASE, { recursive: true, force: true }); } catch { /* a leftover temp folder is harmless */ }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
