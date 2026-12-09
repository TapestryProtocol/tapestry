/**
 * Unified assistant key access.
 *
 * Routes to the correct SecureKeyStorage key based on pubkey:
 *   - owner pubkey  → 'tapestry-assistant' key
 *   - anyone else   → customer relay key (keyed by their pubkey)
 *
 * Returns { privkey, pubkey, npub, nsec } or null.
 *
 * Three lookups, three meanings (ADRs owner-assistant/0002 and 0003):
 *   - getAssistantKeys: the key that does a person's work and duties on this instance — the SBA's for the owner.
 *   - getOwnAssistantKeys: the person's own Tapestry Assistant — for the owner, the key in their own slot once they
 *     have asked for it (its record carries role 'owner-assistant'), and the SBA's until then.
 *   - getAuthoringKeys: the key that signs what a person makes on this instance — the SBA's for the owner.
 * For anyone but the owner the three are the same key.
 */

const { SecureKeyStorage } = require('./secureKeyStorage');
const { getConfigFromFile, getAdminPubkeys } = require('./config');
const { getCustomerRelayKeys } = require('./customerRelayKeys');
const { dataPath } = require('../lib/instance-paths');

const HEX64 = /^[0-9a-f]{64}$/i;

/**
 * Get assistant keys for any role (owner, admin, or customer).
 * @param {string} pubkey - The user's hex pubkey
 * @returns {Promise<{privkey: string, pubkey: string, npub: string, nsec: string}|null>}
 */
async function getAssistantKeys(pubkey) {
  const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
  if (pubkey === ownerPubkey) {
    return getOwnerAssistantKeys();
  }
  return getCustomerRelayKeys(pubkey);
}

/**
 * Is `pubkey` this instance's owner (ADR owner-assistant/0002 Decision 1)? Only when BRAINSTORM_OWNER_PUBKEY is a
 * 64-hex pubkey and `pubkey` equals it, ignoring case. A missing, "unassigned" or malformed owner matches no one, so a
 * missing pubkey can never match a missing owner.
 * @param {string} pubkey
 * @param {{getOwnerPubkey?: Function}} [deps]
 * @returns {boolean}
 */
function isInstanceOwner(pubkey, deps = {}) {
  const owner = deps.getOwnerPubkey ? deps.getOwnerPubkey() : getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
  if (typeof owner !== 'string' || !HEX64.test(owner)) return false;
  return typeof pubkey === 'string' && HEX64.test(pubkey) && pubkey.toLowerCase() === owner.toLowerCase();
}

/**
 * The key that signs what a person makes on this instance (ADR owner-assistant/0002 Decision 1). For the owner it is
 * the SBA's key, since the owner's work on their own instance is the instance's (BIBLE §31), whichever key
 * getAssistantKeys gives the owner. For anyone else it is exactly what getAssistantKeys gives: their own Tapestry
 * Assistant, or null.
 * @param {string} pubkey - The signed-in person's hex pubkey
 * @param {{getOwnerPubkey?: Function, getOwnerAssistantKeys?: Function, getAssistantKeys?: Function}} [deps]
 * @returns {Promise<{privkey: string, pubkey: string, npub: string, nsec: string}|null>}
 */
async function getAuthoringKeys(pubkey, deps = {}) {
  const d = { getOwnerAssistantKeys, getAssistantKeys, ...deps };
  if (isInstanceOwner(pubkey, d)) return d.getOwnerAssistantKeys();
  return d.getAssistantKeys(pubkey);
}

// ── The owner's own Tapestry Assistant (ADR owner-assistant/0003) ──────────────────────────────────────────────────

const OWNER_ASSISTANT_ROLE = 'owner-assistant';
/** The key store's folder, read each time (ADR graph-operations-first-slice/0068 Decision 3). */
const secureKeysDir = () => dataPath('secure-keys');

/** The lookups' deps: the owner, the key store, and getAssistantKeys (what everyone but an owner who has asked gets). */
function ownDeps(deps = {}) {
  return {
    getOwnerPubkey: () => getConfigFromFile('BRAINSTORM_OWNER_PUBKEY'),
    openStore: () => new SecureKeyStorage({ storagePath: secureKeysDir() }),
    getAssistantKeys,
    ...deps,
  };
}
/** The owner's slot: the configured owner's pubkey, lower-case. Only called once isInstanceOwner has said yes. */
function ownerSlot(d) {
  return String(d.getOwnerPubkey()).toLowerCase();
}

/**
 * Has the instance's owner asked for a Tapestry Assistant of their own? True only when `pubkey` is the owner's and
 * their slot's record carries role 'owner-assistant'. Reads the record's envelope only, never the private fields.
 * @param {string} pubkey
 * @param {{getOwnerPubkey?: Function, openStore?: Function}} [deps]
 * @returns {Promise<boolean>}
 */
async function hasAskedForOwnAssistant(pubkey, deps = {}) {
  const d = ownDeps(deps);
  if (!isInstanceOwner(pubkey, d)) return false;
  try {
    return (await d.openStore().getStoredRole(ownerSlot(d))) === OWNER_ASSISTANT_ROLE;
  } catch {
    return false;
  }
}

/**
 * Does the instance owner's key slot hold a file this instance can't read as a key (ADR owner-assistant/0005 decision
 * 2)? True only when `pubkey` is the owner's, a file is in their slot, and its envelope gives no 64-hex pubkey. Opens
 * the envelope only, never the private fields. Any throw answers false.
 * @param {string} pubkey
 * @param {{getOwnerPubkey?: Function, openStore?: Function}} [deps]
 * @returns {Promise<boolean>}
 */
async function isOwnKeySlotUnreadable(pubkey, deps = {}) {
  try {
    const d = ownDeps(deps);
    if (!isInstanceOwner(pubkey, d)) return false;
    const store = d.openStore();
    const slot = ownerSlot(d);
    if (!(await store.hasStoredFile(slot))) return false;
    return !HEX64.test(String((await store.getStoredPubkey(slot)) || ''));
  } catch {
    return false;
  }
}

/**
 * A person's own Tapestry Assistant (ADR owner-assistant/0003 Decision 1): for the owner who has asked, the key in
 * their slot; for everyone else, and for the owner until they ask, exactly what getAssistantKeys gives.
 * @param {string} pubkey - The signed-in person's hex pubkey
 * @param {{getOwnerPubkey?: Function, openStore?: Function, getAssistantKeys?: Function}} [deps]
 * @returns {Promise<{privkey: string, pubkey: string, npub: string, nsec: string}|null>}
 */
async function getOwnAssistantKeys(pubkey, deps = {}) {
  const d = ownDeps(deps);
  if (await hasAskedForOwnAssistant(pubkey, d)) return d.openStore().getRelayKeys(ownerSlot(d));
  return d.getAssistantKeys(pubkey);
}

/**
 * The pubkey of a person's own Tapestry Assistant, or null — a STRING, never the key object, as getAssistantPubkeyFor.
 * A caller that already holds the work key's pubkey passes `getAssistantPubkeyFor` and no private key is read for the
 * fallback; otherwise the fallback is getAssistantKeys's pubkey.
 * @param {string} pubkey
 * @param {{getOwnerPubkey?: Function, openStore?: Function, getAssistantKeys?: Function, getAssistantPubkeyFor?: Function}} [deps]
 * @returns {Promise<string|null>}
 */
async function getOwnAssistantPubkeyFor(pubkey, deps = {}) {
  const d = ownDeps(deps);
  if (typeof pubkey !== 'string' || !HEX64.test(pubkey)) return null;
  try {
    if (await hasAskedForOwnAssistant(pubkey, d)) return await d.openStore().getStoredPubkey(ownerSlot(d));
    // As getAssistantPubkeyFor: a null pubkey never reaches the owner's slot through a null owner config.
    if (!/^[0-9a-f]{64}$/.test(pubkey)) return null;
    if (typeof deps.getAssistantPubkeyFor === 'function') return (await deps.getAssistantPubkeyFor(pubkey)) || null;
    const keys = await d.getAssistantKeys(pubkey);
    return keys && typeof keys.pubkey === 'string' ? keys.pubkey : null;
  } catch {
    return null;
  }
}

/** One ask at a time per owner, so two presses can't both mint (ADR owner-assistant/0003 Decision 3). */
const askLocks = new Map();
function underAskLock(key, fn) {
  const prev = askLocks.get(key) || Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.then(() => {}, () => {});
  askLocks.set(key, tail);
  tail.then(() => { if (askLocks.get(key) === tail) askLocks.delete(key); });
  return run;
}

/**
 * The owner asks for a Tapestry Assistant of their own (ADR owner-assistant/0003 Decision 3):
 *   - an empty slot: a new key, stored with the role → { created: true, keys };
 *   - a key with no role (one from a time the owner was a customer): that same key, re-stored with the role →
 *     { created: false, adopted: true, keys };
 *   - a key with the role: nothing written → { exists: true, keys }.
 * Checked first (Amendment 1): a slot file that doesn't read as a key — it doesn't parse, doesn't decrypt under this
 * instance's master key, or holds no pubkey and private key — is never written over: nothing is written, and the
 * answer is { unreadable: true }, with no key. A lifecycle restore is what repairs it.
 * Each write goes to a scratch folder beside secure-keys and is renamed into place, so the slot is never half written.
 * @param {string} owner - the owner's hex pubkey (refused for anyone else)
 * @param {{getOwnerPubkey?: Function, openStore?: Function}} [deps]
 */
async function askForOwnAssistant(owner, deps = {}) {
  const d = ownDeps(deps);
  if (!isInstanceOwner(owner, d)) throw new Error('only the instance owner can ask for the owner\'s own Tapestry Assistant');
  const slot = ownerSlot(d);
  return underAskLock(slot, async () => {
    const store = d.openStore();
    let existing = null;
    try {
      existing = await store.getRelayKeys(slot);
    } catch {
      existing = null; // a record that decrypts but holds no private key to decrypt
    }
    const isKey = !!existing && HEX64.test(String(existing.pubkey || '')) && HEX64.test(String(existing.privkey || ''));
    if (!isKey && (await store.hasStoredFile(slot))) return { unreadable: true };
    if (isKey && (await store.getStoredRole(slot)) === OWNER_ASSISTANT_ROLE) return { exists: true, keys: existing };
    const keys = existing || require('./customerRelayKeys').generateRelayKeys();
    const fs = require('fs');
    const path = require('path');
    const scratch = fs.mkdtempSync(path.join(path.dirname(store.storagePath), '.ask-owner-key-'));
    try {
      const scratchStore = new SecureKeyStorage({ storagePath: scratch, masterKey: store.masterKey, storageType: 'encrypted-file' });
      await scratchStore.storeRelayKeys(slot, {
        privkey: keys.privkey, nsec: keys.nsec, pubkey: keys.pubkey, npub: keys.npub, role: OWNER_ASSISTANT_ROLE,
        ...(existing ? { createdAt: existing.createdAt } : {}),
      });
      fs.renameSync(path.join(scratch, `${slot}.json`), path.join(store.storagePath, `${slot}.json`));
    } finally {
      fs.rmSync(scratch, { recursive: true, force: true });
    }
    const stored = await store.getRelayKeys(slot);
    return existing ? { created: false, adopted: true, keys: stored } : { created: true, keys: stored };
  });
}

/**
 * Get the owner's Tapestry Assistant keys from SecureKeyStorage.
 * @returns {Promise<{privkey: string, pubkey: string, npub: string, nsec: string}|null>}
 */
async function getOwnerAssistantKeys() {
  try {
    const storage = new SecureKeyStorage({ storagePath: secureKeysDir() });
    return await storage.getRelayKeys('tapestry-assistant');
  } catch {
    return null;
  }
}

/**
 * Get the owner's TA pubkey (sync, cached).
 * Reads from brainstorm.conf (pubkey only — no private key needed)
 * or falls back to SecureKeyStorage JSON file.
 * @returns {string|null}
 */
let _taPubkeyCache = null;

function getOwnerAssistantPubkey() {
  if (_taPubkeyCache) return _taPubkeyCache;

  // 1. Environment variable
  if (process.env.TA_PUBKEY) {
    _taPubkeyCache = process.env.TA_PUBKEY;
    return _taPubkeyCache;
  }

  // 2. brainstorm.conf (pubkey only — privkey is NOT in conf)
  const pubkey = getConfigFromFile('BRAINSTORM_RELAY_PUBKEY');
  if (pubkey && /^[0-9a-f]{64}$/.test(pubkey)) {
    _taPubkeyCache = pubkey;
    return _taPubkeyCache;
  }

  // 3. SecureKeyStorage file (sync read)
  try {
    const fs = require('fs');
    const path = require('path');
    const keysPath = path.join(secureKeysDir(), 'tapestry-assistant.json');
    if (fs.existsSync(keysPath)) {
      const keys = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
      if (keys.pubkey) {
        _taPubkeyCache = keys.pubkey;
        return _taPubkeyCache;
      }
    }
  } catch {
    // Fall through
  }

  return null;
}

/**
 * The assistant pubkey for one account — the instance's single main->delegate mapping
 * (ADR author-scoped-inspection/0001).
 *
 * Deliberately returns a STRING or null, never the key object getAssistantKeys returns. That
 * object carries privkey and nsec, and a caller that forwards it forwards those too; narrowing
 * here makes the boundary structural rather than a convention every call site has to remember.
 * Do not widen the return type.
 *
 * This is the function worksheet W13 plans as `resolveProvisionedDelegate(mainPubkey)`. When
 * open-ranking story 3 is built it adopts this one rather than minting a third mapping.
 *
 * @param {string} accountPubkey - a human's main hex pubkey
 * @returns {Promise<string|null>} the delegate's hex pubkey, or null when none is provisioned
 */
async function getAssistantPubkeyFor(accountPubkey) {
    // Guard before delegating: getAssistantKeys compares against a config read that is null when
    // brainstorm.conf is absent, so a null pubkey would compare equal to a null owner and route to
    // the owner's slot.
    if (typeof accountPubkey !== 'string' || !/^[0-9a-f]{64}$/.test(accountPubkey)) return null;
    try {
        const keys = await getAssistantKeys(accountPubkey);
        return keys && typeof keys.pubkey === 'string' ? keys.pubkey : null;
    } catch {
        return null;
    }
}

/**
 * Every account this instance holds an assistant key for, with the account that controls it
 * (ADR author-scoped-inspection/0001).
 *
 * Rows are { accountPubkey, assistantPubkey, role, displayName } and nothing else. An account with
 * no assistant provisioned is reported with assistantPubkey null — present and absent, never
 * omitted and never an error (admins only get a key on request).
 *
 * Admins are included only when the caller asks, and the caller may only ask when it is the owner:
 * GET /api/admin/list is behind requireOwnerOnly and this must not route around it.
 *
 * An account appearing in more than one role is reported once, under the most privileged. That is
 * a local disambiguation, not a fix for the multi-role gap.
 *
 * @param {{includeAdmins?: boolean}} [options]
 * @returns {Promise<Array<{accountPubkey: string, assistantPubkey: string|null, role: string, displayName: string}>>}
 */
async function listInstanceAssistants({ includeAdmins = false } = {}) {
    const seen = new Set();
    const out = [];

    const add = async (accountPubkey, role, displayName) => {
        if (typeof accountPubkey !== 'string' || !accountPubkey || seen.has(accountPubkey)) return;
        seen.add(accountPubkey);
        out.push({
            accountPubkey,
            assistantPubkey: await getAssistantPubkeyFor(accountPubkey),
            role,
            displayName: displayName || '',
        });
    };

    // Most privileged first, so the dedupe above resolves a multi-role account to its highest role.
    const ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
    if (ownerPubkey) await add(ownerPubkey, 'owner', 'Owner');

    if (includeAdmins) {
        let admins = [];
        try { admins = getAdminPubkeys() || []; } catch { admins = []; }
        for (const pk of admins) await add(pk, 'admin', '');
    }

    let customers = [];
    try {
        const CustomerManager = require('./customerManager');
        const cm = new CustomerManager();
        await cm.initialize();
        customers = await cm.listActiveCustomers();
    } catch {
        customers = [];
    }
    for (const c of customers || []) {
        await add(c && c.pubkey, 'customer', (c && (c.display_name || c.name)) || '');
    }

    return out;
}

/**
 * How many customers this instance has (ADR about-this-instance/0001 Decisions 2–5): every account the key store holds
 * an Assistant key for, minus the Owner, the Admins, and any account that is itself an Assistant this instance holds
 * the key for (the TA, or any key holder's Assistant). Status on the customer list plays no part.
 *
 * Returns a number, or null when the store cannot be opened or listed. Never returns a key object: it reads each
 * holder's Assistant pubkey through getStoredPubkey, which leaves the private fields encrypted.
 *
 * @param {{openStore?: Function, getOwnerPubkey?: Function, getAdminPubkeys?: Function, getTaPubkey?: Function}} [deps]
 * @returns {Promise<number|null>}
 */
async function countInstanceCustomers(deps = {}) {
    const d = {
        openStore: () => new SecureKeyStorage({ storagePath: secureKeysDir() }),
        getOwnerPubkey: () => getConfigFromFile('BRAINSTORM_OWNER_PUBKEY'),
        getAdminPubkeys,
        getTaPubkey: getOwnerAssistantPubkey,
        ...deps,
    };
    const hex = (pk) => (typeof pk === 'string' && /^[0-9a-f]{64}$/i.test(pk) ? pk.toLowerCase() : null);

    let store;
    let holders;
    try {
        store = d.openStore();
        holders = await store.listStoredAccounts();
    } catch {
        return null;
    }

    const notCustomers = new Set([hex(d.getOwnerPubkey()), hex(d.getTaPubkey())]);
    for (const pk of d.getAdminPubkeys() || []) notCustomers.add(hex(pk));
    for (const holder of holders) {
        const assistant = await store.getStoredPubkey(holder);
        if (assistant) notCustomers.add(hex(assistant));
    }
    return holders.filter((holder) => !notCustomers.has(holder)).length;
}

module.exports = {
  getAssistantKeys, getOwnerAssistantKeys, getOwnerAssistantPubkey, getAssistantPubkeyFor, listInstanceAssistants, countInstanceCustomers,
  isInstanceOwner, getAuthoringKeys,
  OWNER_ASSISTANT_ROLE, hasAskedForOwnAssistant, getOwnAssistantKeys, getOwnAssistantPubkeyFor, askForOwnAssistant,
  isOwnKeySlotUnreadable,
};
