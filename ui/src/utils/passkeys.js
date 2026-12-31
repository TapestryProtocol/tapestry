/**
 * Passkeys in the browser (ADR security-auth-exposure/0016): the requests to the brain, and the two asks of the device.
 *
 * The server speaks in base64url text and the browser in bytes, so each ask turns the one into the other and back. Newer
 * browsers can do that themselves, and older ones that have passkeys can't, so this does it for all of them alike. It is
 * a change of form only: the device signs, and the server checks.
 */

const AT = '/api/auth/passkey';

export function canUsePasskeys() {
  return typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function'
    && typeof navigator !== 'undefined' && Boolean(navigator.credentials);
}

/** One request as { reached, status, body }. An answer that is not JSON comes from something in front of the brain. */
export async function askBrain(path, body) {
  try {
    const res = await fetch(`${AT}${path}`, body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!json || typeof json !== 'object') return { reached: false };
    return { reached: true, status: res.status, body: json };
  } catch {
    return { reached: false };
  }
}

function toBytes(text) {
  const plain = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(plain, (c) => c.charCodeAt(0));
}

function toText(buffer) {
  let plain = '';
  for (const byte of new Uint8Array(buffer)) plain += String.fromCharCode(byte);
  return btoa(plain).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const withBytes = (list = []) => list.map((c) => ({ ...c, id: toBytes(c.id) }));

function answerOf(credential, response) {
  return {
    id: credential.id,
    rawId: toText(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment ?? undefined,
    clientExtensionResults: credential.getClientExtensionResults(),
    response: { clientDataJSON: toText(credential.response.clientDataJSON), ...response },
  };
}

/** The device's approval, to send to the server. Null when the person cancelled or the device has no passkey for it. */
export async function approveWithPasskey(options) {
  try {
    const credential = await navigator.credentials.get({
      publicKey: { ...options, challenge: toBytes(options.challenge), allowCredentials: withBytes(options.allowCredentials) },
    });
    const { authenticatorData, signature, userHandle } = credential.response;
    return answerOf(credential, {
      authenticatorData: toText(authenticatorData),
      signature: toText(signature),
      userHandle: userHandle ? toText(userHandle) : undefined,
    });
  } catch {
    return null; // The browser gives one answer for both.
  }
}

/** A new passkey as { answer }, to send to the server, or { why }: 'already', when the device has one, or 'cancelled'. */
export async function makePasskey(options) {
  try {
    const credential = await navigator.credentials.create({
      publicKey: {
        ...options,
        challenge: toBytes(options.challenge),
        user: { ...options.user, id: toBytes(options.user.id) },
        excludeCredentials: withBytes(options.excludeCredentials),
      },
    });
    const { attestationObject } = credential.response;
    return {
      answer: answerOf(credential, {
        attestationObject: toText(attestationObject),
        transports: credential.response.getTransports?.() ?? [],
      }),
    };
  } catch (err) {
    return { why: err?.name === 'InvalidStateError' ? 'already' : 'cancelled' };
  }
}
