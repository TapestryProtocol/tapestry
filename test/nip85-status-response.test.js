'use strict';
/**
 * GET /api/get-nip85-status answers what an assistant's NIP-85 setup looks like: whether the person has an assistant,
 * whether their kind 10040 names it, and how many kind 30382s it has signed. The route is public (the sign-up and
 * about pages read it), so its answer may name the assistant (pubkey, npub) and must never carry its private key.
 * Every page that reads the answer reads `customer.relayKeys.pubkey` and nothing else from `relayKeys`.
 *
 * Stack-free. The key store is a stand-in (`src/utils/customerRelayKeys.js` in require's cache) holding a key made
 * for this run, and the two relay reads (`checkKind10040Status`, `checkKind30382Status`) are stood in on the
 * prototype, so no strfry is needed. The route handler and CustomerManager.getNip85Status are the real ones.
 *
 *   K1  the route's answer carries no private key: neither the hex key nor the nsec appears anywhere in it, and no
 *       field is named privkey, nsec, privateKey or secretKey
 *   K2  the helper's own answer, CustomerManager.getNip85Status, carries none either, for any other caller
 *   P1  the answer still names the assistant: customer.relayKeys.pubkey and .npub, hasRelayKeys, relayPubkey
 *   P2  a person with no assistant still gets hasRelayKeys false and no relayKeys, as before
 */

const path = require('path');
const nostrTools = require('nostr-tools');

const ROOT = path.resolve(__dirname, '..');
const KEYS_MODULE = require.resolve(path.join(ROOT, 'src/utils/customerRelayKeys.js'));
const MANAGER_MODULE = path.join(ROOT, 'src/utils/customerManager.js');
const ROUTE_MODULE = path.join(ROOT, 'src/api/export/nip85/queries/get-nip85-status.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }

// A key made for this run only; it never leaves the process.
const sk = nostrTools.generateSecretKey();
const KEY = {
  pubkey: nostrTools.getPublicKey(sk),
  privkey: Buffer.from(sk).toString('hex'),
};
KEY.npub = nostrTools.nip19.npubEncode(KEY.pubkey);
KEY.nsec = nostrTools.nip19.nsecEncode(sk);

const PERSON = 'a'.repeat(64); // has an assistant
const NOBODY = 'b'.repeat(64); // has none

const SECRET_FIELDS = new Set(['privkey', 'nsec', 'privateKey', 'secretKey']);

function secretFieldsIn(value, at = '$', found = []) {
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_FIELDS.has(k)) found.push(`${at}.${k}`);
      secretFieldsIn(v, `${at}.${k}`, found);
    }
  }
  return found;
}

function assertNoSecret(answer, where) {
  const text = JSON.stringify(answer);
  assert(!text.includes(KEY.privkey), `${where}: the hex private key appears in the answer`);
  assert(!text.includes(KEY.nsec), `${where}: the nsec appears in the answer`);
  const fields = secretFieldsIn(answer);
  assert(fields.length === 0, `${where}: secret-named fields in the answer: ${fields.join(', ')}`);
}

let saved;
function standIn() {
  saved = {
    keys: require.cache[KEYS_MODULE],
  };
  require.cache[KEYS_MODULE] = {
    id: KEYS_MODULE,
    filename: KEYS_MODULE,
    loaded: true,
    exports: {
      getCustomerRelayKeys: async (pubkey) => (pubkey === PERSON ? { ...KEY } : null),
    },
  };
  const CustomerManager = require(MANAGER_MODULE);
  saved.proto = {
    k10040: CustomerManager.prototype.checkKind10040Status,
    k30382: CustomerManager.prototype.checkKind30382Status,
  };
  CustomerManager.prototype.checkKind10040Status = async () => ({ exists: false, relayPubkey: null });
  CustomerManager.prototype.checkKind30382Status = async () => ({ count: 0, latestTimestamp: null, authorPubkey: null });
  return CustomerManager;
}

function restore(CustomerManager) {
  CustomerManager.prototype.checkKind10040Status = saved.proto.k10040;
  CustomerManager.prototype.checkKind30382Status = saved.proto.k30382;
  if (saved.keys) require.cache[KEYS_MODULE] = saved.keys;
  else delete require.cache[KEYS_MODULE];
}

async function callRoute(pubkey, extraQuery = {}) {
  const { handleGetNip85Status } = require(ROUTE_MODULE);
  let status = 200;
  let body;
  const res = {
    status(code) { status = code; return this; },
    json(b) { body = b; return this; },
  };
  await handleGetNip85Status({ query: { pubkey, ...extraQuery } }, res);
  return { status, body };
}

test('K1 the route\'s answer carries no private key, with or without returnRawEvents', async () => {
  for (const extra of [{}, { returnRawEvents: 'true' }]) {
    const { status, body } = await callRoute(PERSON, extra);
    const where = `GET /api/get-nip85-status ${JSON.stringify(extra)}`;
    assert(status === 200, `${where}: expected 200, got ${status}`);
    assertNoSecret(body, where);
  }
});

test('K2 CustomerManager.getNip85Status carries no private key, with or without includeEvents', async () => {
  const CustomerManager = require(MANAGER_MODULE);
  for (const options of [{}, { includeEvents: true }]) {
    const answer = await new CustomerManager().getNip85Status(PERSON, options);
    assertNoSecret(answer, `getNip85Status ${JSON.stringify(options)}`);
  }
});

test('P1 the answer still names the assistant, and only by its public half', async () => {
  const { body } = await callRoute(PERSON);
  const c = body && body.data && body.data.customer;
  assert(c, `no data.customer in ${JSON.stringify(body)}`);
  assert(c.hasRelayKeys === true, `hasRelayKeys should be true, got ${c.hasRelayKeys}`);
  assert(c.relayPubkey === KEY.pubkey, 'relayPubkey should be the assistant\'s pubkey');
  assert(c.relayKeys && c.relayKeys.pubkey === KEY.pubkey, 'customer.relayKeys.pubkey should be the assistant\'s pubkey');
  assert(c.relayKeys.npub === KEY.npub, 'customer.relayKeys.npub should be the assistant\'s npub');
  const fields = Object.keys(c.relayKeys).sort();
  assert(JSON.stringify(fields) === JSON.stringify(['npub', 'pubkey']),
    `customer.relayKeys should hold exactly pubkey and npub, got ${JSON.stringify(fields)}`);
});

test('P2 a person with no assistant gets no keys, as before', async () => {
  const { body } = await callRoute(NOBODY);
  const c = body && body.data && body.data.customer;
  assert(c && c.hasRelayKeys === false, `hasRelayKeys should be false, got ${JSON.stringify(c)}`);
  assert(c.relayPubkey === null, 'relayPubkey should be null');
  assert(!('relayKeys' in c), 'relayKeys should be absent');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nGET /api/get-nip85-status — names the assistant, never its private key\n');
  const CustomerManager = standIn();
  const log = console.log;
  const warn = console.warn;
  const error = console.error;
  try {
    for (const t of tests) {
      console.log = () => {};
      console.warn = () => {};
      console.error = () => {};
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
      } finally {
        console.log = log;
        console.warn = warn;
        console.error = error;
      }
    }
  } finally {
    restore(CustomerManager);
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
