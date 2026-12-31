'use strict';
/**
 * A stand-in for the device that keeps passkeys, on Node's own crypto. It answers what a browser would answer, and a
 * test can get any one part of an answer wrong.
 *
 *   const device = createDevice();
 *   device.create(options, { origin, ...wrong })   → the answer to a setup. The device keeps the new passkey
 *   device.get(options, { origin, ...wrong })      → the answer to an approval, by the passkey it made last or `with`
 *   device.passkeys                                what it keeps: { id, key, handle, siteId, counter }
 *
 * `wrong`: origin, type, challenge, crossOrigin, topOrigin, siteId, present, checked, synced, counter, id, handle
 * (null leaves it out), key (another private key to sign with), format and statement (of the certificate part; a function
 * is given the bytes that a certificate's key signs).
 * createDevice({ counts: true }) keeps a counter that rises with each approval; without it the counter stays 0.
 */

const crypto = require('crypto');

const b64 = (bytes) => Buffer.from(bytes).toString('base64url');
const sha256 = (bytes) => crypto.createHash('sha256').update(bytes).digest();

/** CBOR for the few forms an answer uses: whole numbers, text, bytes, lists and maps. */
function cbor(v) {
  const head = (major, n) => {
    if (n < 24) return Buffer.from([(major << 5) | n]);
    if (n < 256) return Buffer.from([(major << 5) | 24, n]);
    return Buffer.from([(major << 5) | 25, n >> 8, n & 0xff]);
  };
  if (Number.isInteger(v)) return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (Array.isArray(v)) return Buffer.concat([head(4, v.length), ...v.map(cbor)]);
  return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
}

const newKey = () => crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });

function publicKeyBytes(publicKey) {
  const { x, y } = publicKey.export({ format: 'jwk' });
  return cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(x, 'base64url')], [-3, Buffer.from(y, 'base64url')]]));
}

function clientData(type, options, { origin, type: otherType, challenge = options.challenge, crossOrigin = false, topOrigin }) {
  return Buffer.from(JSON.stringify({ type: otherType || type, challenge, origin, crossOrigin, ...(topOrigin === undefined ? {} : { topOrigin }) }));
}

function authData(siteId, { present = true, checked = true, synced = false, counter }, made) {
  const flags = (present ? 0x01 : 0) | (checked ? 0x04 : 0) | (synced ? 0x18 : 0) | (made ? 0x40 : 0);
  const count = Buffer.alloc(4);
  count.writeUInt32BE(counter);
  return Buffer.concat([sha256(siteId), Buffer.from([flags]), count, ...(made ? [made] : [])]);
}

function createDevice({ counts = false } = {}) {
  const passkeys = [];
  return {
    passkeys,
    create(options, wrong) {
      const { publicKey, privateKey } = newKey();
      const id = crypto.randomBytes(16);
      const size = Buffer.alloc(2);
      size.writeUInt16BE(id.length);
      const made = Buffer.concat([Buffer.alloc(16), size, id, publicKeyBytes(publicKey)]);
      const counter = wrong.counter === undefined ? 0 : wrong.counter;
      const data = authData(wrong.siteId || options.rp.id, { ...wrong, counter }, made);
      const client = clientData('webauthn.create', options, wrong);
      const statement = typeof wrong.statement === 'function' ? wrong.statement(Buffer.concat([data, sha256(client)])) : wrong.statement || new Map();
      passkeys.push({ id: b64(id), key: privateKey, handle: options.user.id, siteId: options.rp.id, counter });
      return {
        id: b64(id), rawId: b64(id), type: 'public-key', authenticatorAttachment: 'platform', clientExtensionResults: {},
        response: {
          clientDataJSON: b64(client),
          attestationObject: b64(cbor(new Map([['fmt', wrong.format || 'none'], ['attStmt', statement], ['authData', data]]))),
          transports: ['internal', 'hybrid'],
        },
      };
    },
    get(options, { with: chosen = passkeys[passkeys.length - 1], ...wrong }) {
      if (counts) chosen.counter += 1;
      const data = authData(wrong.siteId || chosen.siteId, { ...wrong, counter: wrong.counter === undefined ? chosen.counter : wrong.counter });
      const client = clientData('webauthn.get', options, wrong);
      const id = wrong.id || chosen.id;
      const handle = wrong.handle === undefined ? chosen.handle : wrong.handle;
      return {
        id, rawId: id, type: 'public-key', authenticatorAttachment: 'platform', clientExtensionResults: {},
        response: {
          clientDataJSON: b64(client), authenticatorData: b64(data),
          signature: b64(crypto.sign('sha256', Buffer.concat([data, sha256(client)]), wrong.key || chosen.key)),
          ...(handle === null ? {} : { userHandle: handle }),
        },
      };
    },
  };
}

module.exports = { createDevice, newKey };
