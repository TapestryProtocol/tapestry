'use strict';
/**
 * The assistant's key (ADR graph-operations-first-slice/0071 Decision 5, story 71 AC6).
 *
 * Stored as a container's first start stores it (setup/create_nostr_identity.sh): a `.master-key` of 32 random bytes
 * in hex, readable by its user alone, in the key folder, and the key stored through
 * SecureKeyStorage.storeRelayKeys('tapestry-assistant', { privkey, nsec, pubkey, npub }) by the same class. The class
 * is given its folder, its kind of store and the file's master key, so neither RELAY_KEY_MASTER_KEY nor
 * RELAY_KEY_STORAGE in the environment can steer it. The key is read back and its pubkey compared. The answer holds
 * the public half alone; the secret half is never written in the clear and never printed.
 */

const fs = require('fs');
const path = require('path');
const { generateSecretKey, getPublicKey } = require('nostr-tools/pure');
const nip19 = require('nostr-tools/nip19');

const ASSISTANT_SLOT = 'tapestry-assistant';
const MASTER_KEY_FILE = '.master-key';

function defaultStore() {
  return require('../../src/utils/secureKeyStorage').SecureKeyStorage;
}

/**
 * Make the key and store it in `keysDir`. { pubkey, npub }.
 * @param {{ keysDir: string, random: (n: number) => Buffer, SecureKeyStorage?: Function, newSecretKey?: () => Uint8Array }} o
 */
async function makeAssistantKey({ keysDir, random, SecureKeyStorage = defaultStore(), newSecretKey = generateSecretKey }) {
  fs.mkdirSync(keysDir, { recursive: true, mode: 0o700 });
  fs.chmodSync(keysDir, 0o700);
  const masterFile = path.join(keysDir, MASTER_KEY_FILE);
  const masterKey = Buffer.from(random(32)).toString('hex');
  fs.writeFileSync(masterFile, `${masterKey}\n`, { mode: 0o600, flag: 'wx' });
  fs.chmodSync(masterFile, 0o600);

  const sk = newSecretKey();
  const pubkey = getPublicKey(sk);
  const npub = nip19.npubEncode(pubkey);
  const store = () => new SecureKeyStorage({ storagePath: keysDir, storageType: 'encrypted-file', masterKey: fs.readFileSync(masterFile, 'utf8').trim() });
  await store().storeRelayKeys(ASSISTANT_SLOT, {
    privkey: Buffer.from(sk).toString('hex'), nsec: nip19.nsecEncode(sk), pubkey, npub,
  });
  sk.fill(0);

  const back = await store().getRelayKeys(ASSISTANT_SLOT);
  const same = back && back.pubkey === pubkey && back.npub === npub && /^[0-9a-f]{64}$/.test(back.privkey)
    && getPublicKey(Uint8Array.from(Buffer.from(back.privkey, 'hex'))) === pubkey;
  if (!same) throw new Error('the assistant\'s key did not read back as it was stored');
  return { pubkey, npub };
}

module.exports = { ASSISTANT_SLOT, MASTER_KEY_FILE, makeAssistantKey };
