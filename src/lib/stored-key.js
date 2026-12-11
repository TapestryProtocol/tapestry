'use strict';
/**
 * A stored private key, decoded (ADR security-auth-exposure/0008 Decision 4). The bech32 decoder quotes a key it can't
 * decode whole in its error message, so a malformed nsec would reach a log or an answer. decodeStoredKey catches that
 * error and throws its own, with a fixed message that names the setting and holds nothing of the key.
 *
 *   decodeStoredKey(nsec, setting)   the key's 32 bytes; throws StoredKeyError('<setting> could not be decoded')
 */

class StoredKeyError extends Error {
  constructor(setting) {
    super(`${setting} could not be decoded`);
    this.setting = setting;
  }
}
StoredKeyError.prototype.name = 'StoredKeyError';

function decodeStoredKey(nsec, setting = 'the stored key') {
  let decoded;
  try {
    decoded = require('nostr-tools').nip19.decode(String(nsec));
  } catch {
    throw new StoredKeyError(setting);
  }
  if (!decoded || decoded.type !== 'nsec' || !(decoded.data instanceof Uint8Array) || decoded.data.length !== 32) {
    throw new StoredKeyError(setting);
  }
  return decoded.data;
}

module.exports = { decodeStoredKey, StoredKeyError };
