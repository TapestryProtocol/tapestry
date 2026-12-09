'use strict';
/**
 * The instance's assistant key and its admin list, as a backup carries them — ADR graph-operations-foundation/0002
 * Decision 6. A helper of the lifecycle operations.
 *
 * The key is secure-keys/tapestry-assistant.json, encrypted with secure-keys/.master-key (src/utils/secureKeyStorage.js,
 * as setup/create_nostr_identity.sh stores it). A backup copies both files byte for byte. A restore reads the backup's
 * key with the backup's own master key and stores it again under THIS instance's master key, which stays, so the other
 * keys in the folder still decrypt. It also rewrites the conf's BRAINSTORM_RELAY_PUBKEY and BRAINSTORM_RELAY_NPUB
 * lines, which the running processes read; the entrypoint rebuilds them from the key file at the next start.
 *
 * Nothing here logs or returns key material: only pubkeys and npubs leave these functions.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { dataPath } = require('../../../lib/instance-paths');

const KEY_FILE = 'tapestry-assistant.json';
const MASTER_FILE = '.master-key';
const ACCOUNT = 'tapestry-assistant';
/**
 * The owner's own Tapestry Assistant (ADR owner-assistant/0002 Decision 3): in secure-keys it is the slot named by the
 * owner's hex pubkey, as an admin's or a customer's is; in a backup it is identity/owner-assistant.json.
 */
const OWNER_KEY_ACCOUNT = 'owner-assistant';
const OWNER_KEY_MEMBER = `identity/${OWNER_KEY_ACCOUNT}.json`;

function keysDir() { return process.env.TAPESTRY_SECURE_KEYS_DIR || dataPath('secure-keys'); }
function confPath() { return process.env.BRAINSTORM_CONF_PATH || '/etc/brainstorm.conf'; }
const HEX64 = /^[0-9a-f]{64}$/;

function storageAt(dir, masterKey) {
  const { SecureKeyStorage } = require('../../../utils/secureKeyStorage');
  return new SecureKeyStorage({ storagePath: dir, masterKey, storageType: 'encrypted-file' });
}

/** The assistant the instance names now: TA_PUBKEY, else the conf's BRAINSTORM_RELAY_PUBKEY line (read fresh). */
function namedAssistant() {
  if (process.env.TA_PUBKEY && HEX64.test(process.env.TA_PUBKEY)) return process.env.TA_PUBKEY;
  const { getConfigFromFile } = require('../../../utils/config');
  const v = getConfigFromFile('BRAINSTORM_RELAY_PUBKEY', '');
  return HEX64.test(String(v || '')) ? v : null;
}
function ownerPubkey() {
  const { getConfigFromFile } = require('../../../utils/config');
  return getConfigFromFile('BRAINSTORM_OWNER_PUBKEY', '') || 'unassigned';
}
/** The owner's slot in secure-keys (their hex pubkey), or null when the instance names no owner. */
function ownerSlot() {
  const owner = String(ownerPubkey());
  return /^[0-9a-f]{64}$/i.test(owner) ? owner.toLowerCase() : null;
}

/**
 * Decrypt the key in `dir` with `masterKey` (or the folder's own .master-key file, or `masterFile`): the pubkey the
 * private key derives, after checking it matches the pubkey stored beside it. Null when it doesn't decrypt.
 * `account` is the file's name without .json: the assistant's by default.
 */
async function decryptedPubkey(dir, { masterKey, masterFile, account = ACCOUNT } = {}) {
  let mk = masterKey;
  if (!mk) {
    const f = masterFile || path.join(dir, MASTER_FILE);
    if (!fs.existsSync(f)) return null;
    mk = fs.readFileSync(f, 'utf8').trim();
  }
  if (!mk) return null;
  const quiet = console.error;
  console.error = () => {};
  let keys;
  try { keys = await storageAt(dir, mk).getRelayKeys(account); } catch { keys = null; } finally { console.error = quiet; }
  if (!keys || !keys.privkey || !/^[0-9a-f]{64}$/i.test(keys.privkey)) return null;
  const { getPublicKey } = require('nostr-tools');
  const derived = getPublicKey(Buffer.from(keys.privkey, 'hex'));
  return keys.pubkey && keys.pubkey !== derived ? null : derived;
}

/**
 * The identity a backup takes: the two files' bytes, and the assistant they hold — which must be the assistant the
 * instance names, or the backup fails before anything stops. With `forSafety` (the safety backup a restore takes), an
 * owner's key that doesn't decrypt is left out instead of failing it (ADR owner-assistant/0002 Amendment 1, A2).
 */
async function readIdentity({ forSafety = false } = {}) {
  const dir = keysDir();
  const keyPath = path.join(dir, KEY_FILE);
  const masterPath = path.join(dir, MASTER_FILE);
  if (!fs.existsSync(keyPath) || !fs.existsSync(masterPath)) {
    throw new Error(`the assistant's key isn't in ${dir} (${KEY_FILE} and ${MASTER_FILE})`);
  }
  const named = namedAssistant();
  if (!named) throw new Error('the instance names no assistant (no TA_PUBKEY and no BRAINSTORM_RELAY_PUBKEY line in its conf)');
  const held = await decryptedPubkey(dir);
  if (held !== named) {
    throw new Error(`the assistant key in ${dir} doesn't decrypt to the assistant the instance names (${named.slice(0, 8)}…)`);
  }
  const ownerAssistant = await readOwnerAssistant(dir, { forSafety });
  return { assistantPubkey: named, keyFile: fs.readFileSync(keyPath), masterKeyFile: fs.readFileSync(masterPath), ownerAssistant };
}

/**
 * The owner's own Tapestry Assistant, as a backup carries it (ADR owner-assistant/0002 Decision 3): { pubkey, keyFile },
 * or null when the owner's slot is empty. A slot that doesn't decrypt with the master key fails the backup, rather
 * than leaving the key out of it; for a safety backup it is left out, and null is returned (Amendment 1, A2).
 */
async function readOwnerAssistant(dir, { forSafety = false } = {}) {
  const slot = ownerSlot();
  if (!slot) return null;
  const file = path.join(dir, `${slot}.json`);
  if (!fs.existsSync(file)) return null;
  const pubkey = await decryptedPubkey(dir, { account: slot });
  if (!pubkey) {
    if (forSafety) return null;
    throw new Error(`the owner's own Tapestry Assistant key in ${dir} (${slot.slice(0, 8)}….json) doesn't decrypt with the instance's master key`);
  }
  return { pubkey, keyFile: fs.readFileSync(file) };
}

/** Does a backup folder's identity decrypt to `expectedPubkey`? */
async function checkIdentity(folder, expectedPubkey) {
  const dir = path.join(folder, 'identity');
  const got = await decryptedPubkey(dir, { masterFile: path.join(dir, 'master-key') });
  return !!got && got === expectedPubkey;
}

/** Does a backup folder's owner's key decrypt, with the backup's master key, to `expectedPubkey`? */
async function checkOwnerAssistant(folder, expectedPubkey) {
  const dir = path.join(folder, 'identity');
  const got = await decryptedPubkey(dir, { masterFile: path.join(dir, 'master-key'), account: OWNER_KEY_ACCOUNT });
  return !!got && got === expectedPubkey;
}

/** Replace (or add) `export NAME='value'` lines in the conf, through a temporary file, keeping its mode. */
function rewriteConf(values) {
  const file = confPath();
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const mode = fs.existsSync(file) ? fs.statSync(file).mode & 0o777 : 0o664;
  const lines = text.length ? text.replace(/\n$/, '').split('\n') : [];
  for (const [name, value] of Object.entries(values)) {
    const line = `export ${name}='${value}'`;
    const re = new RegExp(`^\\s*(export\\s+)?${name}=`);
    const at = lines.findIndex((l) => re.test(l));
    if (at >= 0) lines[at] = line; else lines.push(line);
  }
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, `${lines.join('\n')}\n`, { mode });
  fs.chmodSync(tmp, mode);
  fs.renameSync(tmp, file);
}

/**
 * Put a backup's assistant key in place, under this instance's master key, and the conf's two lines with it.
 * @returns {{ before: string|null, after: string, changed: boolean }}
 */
async function restoreIdentity(folder, expectedPubkey) {
  const before = namedAssistant();
  const src = path.join(folder, 'identity');
  const srcMaster = fs.readFileSync(path.join(src, 'master-key'), 'utf8').trim();
  const quiet = console.error;
  console.error = () => {};
  let keys;
  try { keys = await storageAt(src, srcMaster).getRelayKeys(ACCOUNT); } finally { console.error = quiet; }
  if (!keys || !keys.privkey) throw new Error('the backup\'s assistant key does not decrypt with its master key');
  const { getPublicKey, nip19 } = require('nostr-tools');
  const pubkey = getPublicKey(Buffer.from(keys.privkey, 'hex'));
  if (pubkey !== expectedPubkey) throw new Error('the backup\'s assistant key is not the assistant its manifest names');
  const npub = nip19.npubEncode(pubkey); // derived from the key itself, never taken from the stored copy

  const dir = keysDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  const masterPath = path.join(dir, MASTER_FILE);
  if (!fs.existsSync(masterPath)) throw new Error(`this instance has no ${MASTER_FILE} in ${dir} to store the key under`);
  const master = fs.readFileSync(masterPath, 'utf8').trim();
  const keyPath = path.join(dir, KEY_FILE);
  // The instance's own key file, to put back if the conf can't follow (ADR 0002 Amendment 1, A4).
  const old = fs.existsSync(keyPath) ? { bytes: fs.readFileSync(keyPath), mode: fs.statSync(keyPath).mode & 0o777 } : null;
  // Stored in a scratch folder beside secure-keys, then renamed over the old file, so it is never half written.
  const scratch = fs.mkdtempSync(path.join(path.dirname(dir), '.restore-key-'));
  try {
    const saved = console.log;
    console.log = () => {};
    try {
      await storageAt(scratch, master).storeRelayKeys(ACCOUNT, { privkey: keys.privkey, nsec: keys.nsec, pubkey, npub });
    } finally { console.log = saved; }
    fs.renameSync(path.join(scratch, KEY_FILE), keyPath);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
  try {
    rewriteConf({ BRAINSTORM_RELAY_PUBKEY: pubkey, BRAINSTORM_RELAY_NPUB: npub });
  } catch (err) {
    // The key file and the conf must name the same assistant, so the instance's own key goes back.
    try {
      if (old) {
        const back = `${keyPath}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp`;
        fs.writeFileSync(back, old.bytes, { mode: old.mode });
        fs.chmodSync(back, old.mode);
        fs.renameSync(back, keyPath);
      } else {
        fs.rmSync(keyPath, { force: true });
      }
    } catch (undo) {
      err.message = `${err.message} (and putting this instance's own key back failed too: ${undo.message})`;
    }
    throw err;
  }
  return { before, after: pubkey, changed: before !== pubkey };
}

/**
 * Put a backup's owner's key in the owner's slot, under this instance's master key (ADR owner-assistant/0002
 * Decision 3), when the backup carries one and was taken under this instance's owner. Otherwise the slot is left as
 * it is, with a warning when the owners differ.
 *
 * An owner's slot that doesn't decrypt (Amendment 1, A2) never stops the restore. The safety backup has already left
 * it out, so the answer warns. When the backup's key goes in, the old file is first renamed to
 * <owner hex>.json.unreadable-<safetyId> beside it: its bytes may decrypt under another master key, so they are never
 * deleted. `before` is null for such a slot.
 * @returns {{ before: string|null, after: string|null, changed: boolean, restored: boolean, warnings: string[] }}
 */
async function restoreOwnerAssistant(folder, source, { safetyId } = {}) {
  const dir = keysDir();
  const slot = ownerSlot();
  const slotPath = slot ? path.join(dir, `${slot}.json`) : null;
  const present = !!slotPath && fs.existsSync(slotPath);
  const before = present ? await decryptedPubkey(dir, { account: slot }) : null;
  const unreadable = present && !before;
  const warnings = [];
  if (unreadable) {
    warnings.push(`This instance's owner's own Tapestry Assistant key doesn't decrypt with its master key, so the safety backup${safetyId ? ` ${safetyId}` : ''} doesn't hold it.`);
  }
  const kept = () => ({ before, after: before, changed: false, restored: false, warnings });
  if (!(source && source.files && source.files[OWNER_KEY_MEMBER])) return kept();
  const theirs = String((source.instance && source.instance.ownerPubkey) || '');
  if (!slot || theirs.toLowerCase() !== slot) {
    warnings.push(`Backup ${source.id} carries the own Tapestry Assistant of owner ${theirs}, who isn't this instance's owner, so it wasn't restored: this instance's owner's key is as it was.`);
    return kept();
  }
  const src = path.join(folder, 'identity');
  const srcMaster = fs.readFileSync(path.join(src, 'master-key'), 'utf8').trim();
  const quiet = console.error;
  console.error = () => {};
  let keys;
  try { keys = await storageAt(src, srcMaster).getRelayKeys(OWNER_KEY_ACCOUNT); } finally { console.error = quiet; }
  if (!keys || !keys.privkey) throw new Error('the backup\'s owner\'s Tapestry Assistant key does not decrypt with its master key');
  const { getPublicKey, nip19 } = require('nostr-tools');
  const pubkey = getPublicKey(Buffer.from(keys.privkey, 'hex'));
  if (pubkey !== source.instance.ownerAssistantPubkey) throw new Error('the backup\'s owner\'s Tapestry Assistant key is not the one its manifest names');
  const npub = nip19.npubEncode(pubkey);

  const masterPath = path.join(dir, MASTER_FILE);
  if (!fs.existsSync(masterPath)) throw new Error(`this instance has no ${MASTER_FILE} in ${dir} to store the key under`);
  const master = fs.readFileSync(masterPath, 'utf8').trim();
  // Stored in a scratch folder beside secure-keys, then renamed over the slot, so it is never half written.
  const scratch = fs.mkdtempSync(path.join(path.dirname(dir), '.restore-owner-key-'));
  try {
    const saved = console.log;
    console.log = () => {};
    try {
      // The record's role goes with it: it records that the owner asked for this key (ADR owner-assistant/0003).
      await storageAt(scratch, master).storeRelayKeys(slot, { privkey: keys.privkey, nsec: keys.nsec, pubkey, npub, role: keys.role });
    } finally { console.log = saved; }
    if (unreadable) fs.renameSync(slotPath, `${slotPath}.unreadable-${safetyId || 'restore'}`);
    fs.renameSync(path.join(scratch, `${slot}.json`), slotPath);
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
  return { before, after: pubkey, changed: before !== pubkey, restored: true, warnings };
}

/**
 * Only real pubkeys. The conf reader once returned an empty quoted value, BRAINSTORM_ADMIN_PUBKEYS="", as the two
 * characters "" (it reads as unset since ADR graph-operations-first-slice/0068 Decision 8), and the admin routes once
 * saved such entries beside real keys, so a settings.json saved before may still hold one. Without this filter a
 * restore would write it into another instance's settings, where it would override that instance's own admins (found
 * by the live check).
 */
const realPubkeys = (list) => [...new Set((list || []).map((p) => String(p).trim().toLowerCase()).filter((p) => HEX64.test(p)))];

/** The admins in effect, and where they come from: the instance's settings, or its launch settings (the conf). */
function readAdmins() {
  const { getAdminPubkeys } = require('../../../utils/config');
  const { getSettings } = require('../../../config/settings');
  let fromSettings = false;
  try {
    const s = getSettings();
    fromSettings = Array.isArray(s.adminPubkeys) && s.adminPubkeys.length > 0;
  } catch { /* no settings file: the launch settings */ }
  return { pubkeys: realPubkeys(getAdminPubkeys()), from: fromSettings ? 'settings' : 'launch-settings' };
}

/** Make the backup's admins the instance's (in its settings). An empty list falls back to the launch settings. */
function restoreAdmins(pubkeys) {
  const { updateOverrides } = require('../../../config/settings');
  updateOverrides({ adminPubkeys: realPubkeys(pubkeys) });
  return readAdmins();
}

module.exports = {
  keysDir, confPath, namedAssistant, ownerPubkey, readIdentity, checkIdentity, restoreIdentity, readAdmins, restoreAdmins,
  OWNER_KEY_MEMBER, checkOwnerAssistant, restoreOwnerAssistant,
};
