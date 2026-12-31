'use strict';
/**
 * What is asked of a device, and whether its answer is good (ADR security-auth-exposure/0016 Decision 5). The only file
 * that loads the passkey library, so the routes load this one when they first need it.
 *
 * The library checks the kind of answer, the challenge, the origin, the site id, the person check and the signature.
 * This file adds what it leaves to its caller:
 *   - an answer made in a frame of another site is refused, also when the browser doesn't name the outer site;
 *   - a new passkey that brings a certificate is refused. None is asked for, and checking one can ask other servers;
 *   - the owner handle in an answer must be the stored one.
 * The counter is judged by the store, in the step that saves it.
 */

const lib = require('@simplewebauthn/server');
const { decodeClientDataJSON, decodeAttestationObject, isoBase64URL } = require('@simplewebauthn/server/helpers');

/** The kinds of key a new passkey may have: ES256, EdDSA and RS256. */
const ALGORITHMS = [-7, -8, -257];
const TRANSPORTS = new Set(['internal', 'hybrid', 'usb', 'nfc', 'ble', 'smart-card', 'cable']);
const KEPT_IN = new Set(['platform', 'cross-platform']);
const TIMEOUT = 5 * 60 * 1000;

const bytes = (text) => Uint8Array.from(Buffer.from(text, 'base64url'));
const named = (passkeys) => passkeys.map(({ id, transports }) => ({ id, transports }));

/** Options for making a passkey, which leave out a device that has one of `known`. */
function newPasskeyOptions({ siteId, handle, known }) {
  return lib.generateRegistrationOptions({
    rpName: siteId, rpID: siteId, userName: 'Owner', userDisplayName: 'Owner', userID: bytes(handle),
    attestationType: 'none', supportedAlgorithmIDs: ALGORITHMS, timeout: TIMEOUT, excludeCredentials: named(known),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
}

/** Options for approving with a passkey: one of `known`, or, when that isn't given, whichever the device has. */
function approvalOptions({ siteId, known }) {
  return lib.generateAuthenticationOptions({
    rpID: siteId, userVerification: 'required', timeout: TIMEOUT, ...(known ? { allowCredentials: named(known) } : {}),
  });
}

function madeInAFrame(answer) {
  const { crossOrigin, topOrigin } = decodeClientDataJSON(answer.response.clientDataJSON);
  return (crossOrigin !== undefined && crossOrigin !== false) || topOrigin !== undefined;
}

function bringsACertificate(answer) {
  const statement = decodeAttestationObject(isoBase64URL.toBuffer(answer.response.attestationObject));
  const format = statement.get('fmt');
  // A device may sign for itself when it is asked for nothing.
  return !(format === 'none' || (format === 'packed' && !statement.get('attStmt').has('x5c')));
}

const asked = ({ origin, siteId, challenge }) => ({
  expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: siteId, requireUserVerification: true,
});

/** The new passkey in a device's answer to a setup, as the store keeps it, or null when the answer isn't good. */
async function newPasskey(answer, question) {
  try {
    if (madeInAFrame(answer) || bringsACertificate(answer)) return null;
    const { verified, registrationInfo: info } = await lib.verifyRegistrationResponse({ response: answer, supportedAlgorithmIDs: ALGORITHMS, ...asked(question) });
    if (!verified) return null;
    const { transports } = answer.response;
    return {
      id: info.credential.id,
      publicKey: Buffer.from(info.credential.publicKey).toString('base64url'),
      counter: info.credential.counter,
      synced: info.credentialDeviceType === 'multiDevice',
      keptIn: KEPT_IN.has(answer.authenticatorAttachment) ? answer.authenticatorAttachment : null,
      transports: Array.isArray(transports) ? transports.filter((t) => TRANSPORTS.has(t)) : [],
    };
  } catch {
    return null; // The library throws for every answer that isn't good.
  }
}

/**
 * Whether a device's answer is a good approval by this passkey; → { counter } or null. `named` says that the question
 * named the passkeys that may answer. A device may leave the handle out then, and only then.
 */
async function approval(answer, { passkey, named: askedByName, ...question }) {
  try {
    if (madeInAFrame(answer)) return null;
    const { userHandle } = answer.response;
    const left = userHandle === undefined || userHandle === null;
    if (left ? !askedByName : userHandle !== passkey.handle) return null;
    const { verified, authenticationInfo } = await lib.verifyAuthenticationResponse({
      response: answer, ...asked(question),
      credential: { id: passkey.id, publicKey: bytes(passkey.publicKey), counter: 0, transports: passkey.transports },
    });
    return verified ? { counter: authenticationInfo.newCounter } : null;
  } catch {
    return null; // As above.
  }
}

module.exports = { newPasskeyOptions, approvalOptions, newPasskey, approval };
