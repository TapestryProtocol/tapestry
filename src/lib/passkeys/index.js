'use strict';
/** The passkey files of this instance: the store, the links and the audit file, in <data folder>/passkeys. */

const { dataPath } = require('../instance-paths');
const { getConfigFromFile } = require('../../utils/config');
const { createStore } = require('./store');
const { createLinks } = require('./link');
const { createAudit } = require('./audit');
const { address } = require('./setting');

let made = null;

/** The three, made once. Nothing is written until one of them is told to. */
function files() {
  if (made === null) {
    const dir = dataPath('passkeys');
    const store = createStore({ dir });
    made = { store, links: createLinks({ dir, store }), audit: createAudit({ dir }) };
  }
  return made;
}

/** The key that owns the instance now, or '' when it has no owner, for whom no passkey and no link counts. */
const ownerKey = () => getConfigFromFile('BRAINSTORM_OWNER_PUBKEY') || '';

/** Whether a session that this passkey, { n, mark }, opened for this key still stands: it counts, here, for today's owner. */
function sessionStands(passkey, pubkey) {
  const here = address();
  const owner = ownerKey();
  return here !== null && pubkey === owner && files().store.stands(passkey, owner, here.origin);
}

/**
 * Once, as the server starts. The sessions of every passkey that doesn't count now end for good: with passkeys off, all of
 * them. Without this, one that asks for nothing meanwhile would stand again once its passkey counts again. It makes no
 * file where there is none.
 */
function atStart() {
  const here = address();
  const owner = here && ownerKey();
  try {
    files().store.endSessions((p) => here === null || p.owner !== owner || p.address !== here.origin);
  } catch (err) {
    console.warn(`Passkeys: the sessions of passkeys that don't count could not be ended (${err.code || err.name}).`);
  }
}

module.exports = { files, ownerKey, sessionStands, atStart };
