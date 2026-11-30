'use strict';
/**
 * owner-assistant #1 (Loom G5.9.a): customer code never writes or removes the owner's key slot.
 *
 * Story: engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md
 * ADR:   engineering-team/decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md
 * Plan:  engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.test-plan.md
 *
 * Stack-free. SecureKeyStorage is replaced in require.cache by an in-memory store that logs every write and delete,
 * the owner comes from a temporary conf (BRAINSTORM_CONF_PATH), and customers live in a temporary folder.
 *
 *   C1  Add New Customer refuses the owner's pubkey, in either case: 409 instance-owner, no entry, no key (AC-3)
 *   C2  … and still adds anyone else: the entry, then their key (the path the refusal sits on runs)
 *   C3  createSingleCustomerRelay refuses the owner's pubkey before it makes or stores a key, and stores anyone
 *       else's (ADR Decision 2)
 *   C4  removeCustomerSecureKeys leaves the owner's slot, and removes anyone else's (AC-4)
 *   C5  deleting a customer entry that carries the owner's pubkey removes the entry, keeps the slot, and says why:
 *       secureKeysKept 'instance-owner' (AC-4)
 *   C6  a customer restore stores the restored customers' keys but never the owner's (ADR Decision 2)
 *   C7  with no owner configured, every guard lets every pubkey through, as today
 *
 * EXPECTED NOW (pre-implementation): C1, C3, C4, C5 and C6 FAIL; C2 and C7 PASS (what must not change).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SKS = path.join(ROOT, 'src/utils/secureKeyStorage.js');
const RELAY_KEYS = path.join(ROOT, 'src/utils/customerRelayKeys.js');
const MANAGER = path.join(ROOT, 'src/utils/customerManager.js');
const ADD = path.join(ROOT, 'src/api/customers/commands/add-new-customer.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

const OWNER = '1a'.repeat(32);
const CUST = '6f'.repeat(32);
const OTHER = '92'.repeat(32);
const NSEC = 'nsec1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq';

// ── the stand-ins ──────────────────────────────────────────────────────────────────────────────────────────────────

const STORE = { slots: new Map(), writes: [], deletes: [] };
class MemoryKeyStorage {
  constructor() {}
  async storeRelayKeys(slot, keys) { STORE.writes.push(slot); STORE.slots.set(slot, { ...keys }); return true; }
  async getRelayKeys(slot) { return STORE.slots.has(slot) ? { ...STORE.slots.get(slot) } : null; }
  async deleteRelayKeys(slot) { STORE.deletes.push(slot); return STORE.slots.delete(slot); }
  async listStoredAccounts() { return [...STORE.slots.keys()].filter((k) => /^[0-9a-f]{64}$/.test(k)); }
}
require.cache[SKS] = { id: SKS, filename: SKS, loaded: true, exports: { SecureKeyStorage: MemoryKeyStorage }, children: [], paths: [] };

const ownerSlotKey = () => ({ privkey: 'ab'.repeat(32), pubkey: '3c'.repeat(32), npub: 'npub-owner-own', nsec: 'nsec-owner-own' });
function resetStore() {
  STORE.slots = new Map([[OWNER, ownerSlotKey()]]);
  STORE.writes = [];
  STORE.deletes = [];
}

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'owner-assistant-guards-'));
function useOwner(owner) {
  const conf = path.join(BASE, `brainstorm-${owner === null ? 'none' : owner.slice(0, 4)}.conf`);
  fs.writeFileSync(conf, owner === null ? 'export BRAINSTORM_RELAY_URL="wss://x"\n' : `export BRAINSTORM_OWNER_PUBKEY='${owner}'\n`);
  process.env.BRAINSTORM_CONF_PATH = conf;
}
let dirs = 0;
const customersDir = () => fs.mkdtempSync(path.join(BASE, `customers-${dirs++}-`));

function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}

/** Add New Customer with its CustomerManager stood in for, and the real createSingleCustomerRelay over the store. */
function addHandler() {
  const created = [];
  class FakeManager {
    async initialize() {}
    async getAllCustomers() { return { customers: {} }; }
    async createCustomer(data) {
      created.push(data.pubkey);
      return { id: created.length, ...data, subscription: { service_tier: data.service_tier, when_signed_up: new Date().toISOString() } };
    }
  }
  const saved = require.cache[MANAGER];
  require.cache[MANAGER] = { id: MANAGER, filename: MANAGER, loaded: true, exports: FakeManager, children: [], paths: [] };
  delete require.cache[ADD];
  delete require.cache[RELAY_KEYS];
  try {
    const { handleAddNewCustomer } = require(ADD);
    return { handleAddNewCustomer, created };
  } finally {
    if (saved) require.cache[MANAGER] = saved; else delete require.cache[MANAGER];
  }
}
function realManager() {
  delete require.cache[MANAGER];
  const CustomerManager = require(MANAGER);
  const cm = new CustomerManager({ customersDir: customersDir() });
  cm.removeCustomerFromBrainstormConf = () => {}; // the legacy conf cleanup reads /etc/brainstorm.conf; not this story's
  return cm;
}
const entry = (pubkey, name) => ({
  name, display_name: name, pubkey, status: 'active', directory: name, observer_id: pubkey,
  comments: 'test', service_tier: 'free', update_interval: 604800,
});

// ── C ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('C1: Add New Customer refuses the owner\'s pubkey, in either case — 409 instance-owner, no entry written, the owner\'s slot as it was (AC-3)', async () => {
  useOwner(OWNER);
  for (const asked of [OWNER, OWNER.toUpperCase()]) {
    resetStore();
    const before = show(STORE.slots.get(OWNER));
    const { handleAddNewCustomer, created } = addHandler();
    const res = response();
    await handleAddNewCustomer({ body: { pubkey: asked } }, res);
    assert(res.statusCode === 409 && res.body && res.body.success === false && res.body.code === 'instance-owner',
      `adding ${asked === OWNER ? 'the owner' : 'the owner in capitals'} must be refused 409 { code: 'instance-owner' }; got ${res.statusCode} ${show(res.body)}`);
    assert(/owner/i.test(String(res.body.error || '')), `the refusal says the pubkey is the owner's; got ${show(res.body.error)}`);
    assert(created.length === 0, `no customer entry is created for the owner; createCustomer got ${show(created)}`);
    assert(STORE.writes.length === 0 && STORE.deletes.length === 0, `the key store is not touched; writes ${show(STORE.writes)}, deletes ${show(STORE.deletes)}`);
    assert(show(STORE.slots.get(OWNER)) === before, 'the owner\'s slot holds exactly what it held');
  }
  // An empty owner's slot stays empty too.
  resetStore();
  STORE.slots.delete(OWNER);
  const { handleAddNewCustomer } = addHandler();
  const res = response();
  await handleAddNewCustomer({ body: { pubkey: OWNER } }, res);
  assert(res.statusCode === 409 && !STORE.slots.has(OWNER), `with the owner's slot empty, adding the owner is refused and the slot stays empty; got ${res.statusCode}, slot ${STORE.slots.has(OWNER) ? 'written' : 'empty'}`);
});

test('C2: Add New Customer still adds anyone else — their entry, then their key in their own slot', async () => {
  useOwner(OWNER);
  resetStore();
  const { handleAddNewCustomer, created } = addHandler();
  const res = response();
  await handleAddNewCustomer({ body: { pubkey: CUST } }, res);
  assert(res.statusCode === 200 && res.body && res.body.success === true, `a customer is added; got ${res.statusCode} ${show(res.body)}`);
  assert(show(created) === show([CUST]), `their entry is created; got ${show(created)}`);
  assert(show(STORE.writes) === show([CUST]), `their key is stored in their own slot, and nothing else is written; got ${show(STORE.writes)}`);
});

test('C3: createSingleCustomerRelay refuses the owner\'s pubkey before it makes or stores a key, and stores anyone else\'s (ADR Decision 2)', async () => {
  useOwner(OWNER);
  resetStore();
  delete require.cache[RELAY_KEYS];
  const { createSingleCustomerRelay } = require(RELAY_KEYS);
  let threw = null;
  try { await createSingleCustomerRelay(OWNER, 7, 'owner_by_hand'); } catch (err) { threw = err; }
  assert(threw, 'createSingleCustomerRelay(owner) must throw: the owner\'s slot is not a customer\'s');
  assert(STORE.writes.length === 0, `nothing is stored for the owner; writes ${show(STORE.writes)}`);
  assert(show(STORE.slots.get(OWNER)) === show(ownerSlotKey()), 'the owner\'s slot holds what it held');
  const keys = await createSingleCustomerRelay(CUST, 8, 'customer');
  assert(keys && /^[0-9a-f]{64}$/.test(keys.pubkey) && show(STORE.writes) === show([CUST]), `a customer's key is made and stored in their slot; writes ${show(STORE.writes)}`);
});

test('C4: removeCustomerSecureKeys leaves the owner\'s slot, and removes anyone else\'s (AC-4)', async () => {
  useOwner(OWNER);
  resetStore();
  STORE.slots.set(CUST, { privkey: 'cd'.repeat(32) });
  const cm = realManager();
  await cm.removeCustomerSecureKeys({ pubkey: OWNER, name: 'owner_by_hand' });
  assert(!STORE.deletes.includes(OWNER) && show(STORE.slots.get(OWNER)) === show(ownerSlotKey()),
    `the owner's slot is never deleted by customer code; deletes ${show(STORE.deletes)}`);
  await cm.removeCustomerSecureKeys({ pubkey: CUST, name: 'customer' });
  assert(STORE.deletes.includes(CUST) && !STORE.slots.has(CUST), `a customer's slot is removed as today; deletes ${show(STORE.deletes)}`);
});

test('C5: deleting a customer entry that carries the owner\'s pubkey removes the entry, keeps the owner\'s slot, and says why (AC-4)', async () => {
  useOwner(OWNER);
  resetStore();
  const cm = realManager();
  await cm.initialize();
  await cm.createCustomer(entry(OWNER, 'owner_by_hand'));
  await cm.createCustomer(entry(CUST, 'customer'));
  STORE.slots.set(CUST, { privkey: 'cd'.repeat(32) });
  const out = await cm.deleteCustomer(OWNER, { createBackup: false });
  const summary = out && out.deletionSummary;
  assert(summary && summary.customerDeleted === true, `the owner's customer entry is deleted; got ${show(summary)}`);
  assert(!(await cm.getCustomer(OWNER)), 'the entry is gone from the customer list');
  assert(!STORE.deletes.includes(OWNER) && show(STORE.slots.get(OWNER)) === show(ownerSlotKey()), `the owner's slot is left exactly as it was; deletes ${show(STORE.deletes)}`);
  assert(summary.secureKeysRemoved === false && summary.secureKeysKept === 'instance-owner',
    `the summary says the keys were kept because the pubkey is the instance owner's: secureKeysRemoved false, secureKeysKept 'instance-owner'; got ${show(summary)}`);
  const other = await cm.deleteCustomer(CUST, { createBackup: false });
  assert(other.deletionSummary.secureKeysRemoved === true && !STORE.slots.has(CUST) && other.deletionSummary.secureKeysKept === undefined,
    `deleting any other customer removes their slot as today, with no secureKeysKept; got ${show(other.deletionSummary)}`);
});

test('C6: a customer restore stores the restored customers\' keys but never the owner\'s (ADR Decision 2)', async () => {
  useOwner(OWNER);
  resetStore();
  const cm = realManager();
  await cm.initialize();
  const backup = fs.mkdtempSync(path.join(BASE, 'customer-backup-'));
  fs.writeFileSync(path.join(backup, 'backup-manifest.json'), JSON.stringify({ timestamp: new Date().toISOString(), files: ['customers.json', 'secure-keys-manifest.json'] }));
  fs.writeFileSync(path.join(backup, 'customers.json'), JSON.stringify({ customers: { owner_by_hand: entry(OWNER, 'owner_by_hand'), customer: entry(CUST, 'customer') } }));
  fs.writeFileSync(path.join(backup, 'secure-keys-manifest.json'), JSON.stringify({ customers: [
    { customer_pubkey: OWNER, relay_nsec: NSEC, relay_pubkey: OTHER },
    { customer_pubkey: CUST, relay_nsec: NSEC, relay_pubkey: OTHER },
  ] }));
  const quiet = console.error;
  console.error = () => {};
  try { await cm.restoreCustomerData(backup, { merge: false }); } finally { console.error = quiet; }
  assert(STORE.writes.includes(CUST), `the restore still stores a restored customer's key (the loop ran); writes ${show(STORE.writes)}`);
  assert(!STORE.writes.includes(OWNER) && show(STORE.slots.get(OWNER)) === show(ownerSlotKey()),
    `the restore never writes the owner's slot, whatever the customer backup says; writes ${show(STORE.writes)}`);
});

test('C7: with no owner configured, every guard lets every pubkey through, as today', async () => {
  useOwner(null);
  resetStore();
  const { handleAddNewCustomer, created } = addHandler();
  const res = response();
  await handleAddNewCustomer({ body: { pubkey: OWNER } }, res);
  assert(res.statusCode === 200 && show(created) === show([OWNER]), `with no owner, this pubkey is just a customer; got ${res.statusCode} ${show(res.body)}`);
  assert(STORE.writes.includes(OWNER), `its key is stored as any customer's; writes ${show(STORE.writes)}`);
  const cm = realManager();
  await cm.removeCustomerSecureKeys({ pubkey: OWNER, name: 'x' });
  assert(STORE.deletes.includes(OWNER), `and removed as any customer's; deletes ${show(STORE.deletes)}`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #1 — customer code never writes or removes the owner\'s key slot\n');
  const log = console.log;
  // useOwner() points the config reader at a temporary conf; the gate requires process.env as it was after run().
  const hadConf = Object.prototype.hasOwnProperty.call(process.env, 'BRAINSTORM_CONF_PATH');
  const savedConf = process.env.BRAINSTORM_CONF_PATH;
  for (const t of tests) {
    console.log = () => {}; // the config reader and the customer manager log every step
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
  if (hadConf) process.env.BRAINSTORM_CONF_PATH = savedConf; else delete process.env.BRAINSTORM_CONF_PATH;
  try { fs.rmSync(BASE, { recursive: true, force: true }); } catch { /* a leftover temp folder is harmless */ }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
