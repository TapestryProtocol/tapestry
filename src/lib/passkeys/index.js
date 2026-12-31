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

/** Whether a session that passkey n opened for this key still stands: the passkey counts, here, for today's owner. */
function sessionStands(n, pubkey) {
  const here = address();
  const owner = ownerKey();
  return here !== null && pubkey === owner && files().store.stands(n, owner, here.origin);
}

module.exports = { files, ownerKey, sessionStands };
