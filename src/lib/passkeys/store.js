'use strict';
/**
 * Where passkeys are kept (ADR security-auth-exposure/0016 Decision 10): the public half of each, and nothing secret.
 *
 *   passkeys.json   { version, next, passkeys }. The server alone writes it.
 *   removed/<n>     one file for each removed passkey, with the date in it. The server and the host's command both make them,
 *                   so neither writes over the other's work. A passkey counts only while it has no such file.
 *
 * Every call reads the files, and every change is read, judged and written in one step, so two requests can't both pass
 * on one counter or one link. A file that is there and can't be read throws `damaged` and is never written over.
 */

const fs = require('fs');
const path = require('path');
const { makeFolder, writeWhole, readIfThere, coded } = require('./files');

const MOST = 10;
/** How many removed passkeys are remembered, so that their holder can be told. */
const REMEMBERED = 20;
const TEXT = ['id', 'publicKey', 'address', 'owner', 'handle', 'from', 'added'];

const damaged = () => coded('damaged', 'The passkeys file can\'t be read. It was left as it is.');
const isPasskey = (p) => p !== null && typeof p === 'object' && Number.isInteger(p.n) && p.n > 0
  && Number.isInteger(p.counter) && p.counter >= 0 && TEXT.every((k) => typeof p[k] === 'string' && p[k] !== '');

function createStore({ dir, now = Date.now }) {
  const file = path.join(dir, 'passkeys.json');
  const removedDir = path.join(dir, 'removed');

  /** The numbers of the removed passkeys. */
  function removals() {
    let names;
    try { names = fs.readdirSync(removedDir); } catch (err) { if (err.code === 'ENOENT') return new Set(); throw damaged(); }
    return new Set(names.filter((n) => /^\d+$/.test(n)).map(Number));
  }

  function read() {
    let kept;
    try {
      const text = readIfThere(file);
      kept = text === null ? { version: 1, next: 1, passkeys: [] } : JSON.parse(text);
    } catch { throw damaged(); }
    const good = kept !== null && typeof kept === 'object' && kept.version === 1 && Number.isInteger(kept.next)
      && Array.isArray(kept.passkeys) && kept.passkeys.every((p) => isPasskey(p) && p.n < kept.next);
    if (!good) throw damaged();
    const gone = removals();
    return { next: kept.next, passkeys: kept.passkeys.map((p) => ({ ...p, removed: gone.has(p.n) })) };
  }

  function write({ next, passkeys }) {
    const forget = new Set(passkeys.filter((p) => p.removed).slice(0, -REMEMBERED).map((p) => p.n));
    writeWhole(file, { version: 1, next, passkeys: passkeys.filter((p) => !forget.has(p.n)).map(({ removed, ...p }) => p) });
  }

  const isLive = (p, owner, address) => !p.removed && p.owner === owner && p.address === address;

  return {
    /** The passkeys that count for this owner at this address. */
    live(owner, address) { return read().passkeys.filter((p) => isLive(p, owner, address)); },

    /** Every passkey that is kept, the removed ones too. */
    all() { return read().passkeys; },

    /** The passkey with this id, removed or not, or null. */
    byId(id) { return read().passkeys.find((p) => p.id === id) || null; },

    /** Whether passkey n counts for this owner at this address. It never throws: when the files can't be read, none does. */
    stands(n, owner, address) {
      try { return read().passkeys.some((p) => p.n === n && isLive(p, owner, address)); } catch { return false; }
    },

    /** The random handle a device knows this owner by, or null before the first passkey. */
    handleFor(owner) {
      const known = read().passkeys.filter((p) => p.owner === owner).pop();
      return known ? known.handle : null;
    },

    /** Whether a passkey was ever saved with this link. */
    linkUsed(link) { return read().passkeys.some((p) => p.from === link); },

    /**
     * Save a new passkey; → its number. Throws `too-many`, `already-saved` or `link-used`. `before(n)` runs when all is
     * judged and nothing is written yet, and a throw from it saves nothing.
     */
    add(passkey, before = () => {}) {
      const { next, passkeys } = read();
      if (passkeys.some((p) => p.id === passkey.id)) throw coded('already-saved', 'This passkey is already saved.');
      if (passkey.from.startsWith('link:') && passkeys.some((p) => p.from === passkey.from)) throw coded('link-used', 'This link was already used.');
      if (passkeys.filter((p) => isLive(p, passkey.owner, passkey.address)).length >= MOST) throw coded('too-many', `An owner can have ${MOST} passkeys.`);
      const saved = { ...passkey, n: next, added: new Date(now()).toISOString(), lastUsed: null, removed: false };
      if (!isPasskey(saved)) throw new TypeError('The passkey to save is missing a field.');
      before(next);
      write({ next: next + 1, passkeys: [...passkeys, saved] });
      return next;
    },

    /** Note a use. Throws `not-live`, or `counter` when the device keeps a counter and it didn't rise. */
    used(id, counter) {
      const { next, passkeys } = read();
      const p = passkeys.find((k) => k.id === id);
      if (!p || p.removed) throw coded('not-live', 'This passkey was removed.');
      if ((p.counter > 0 || counter > 0) && counter <= p.counter) throw coded('counter', 'The passkey\'s counter did not rise.');
      write({ next, passkeys: passkeys.map((k) => (k === p ? { ...p, counter, lastUsed: new Date(now()).toISOString() } : k)) });
    },

    /** Remove passkey n; → whether this call did it. */
    remove(n) {
      if (!read().passkeys.some((p) => p.n === n && !p.removed)) return false;
      makeFolder(removedDir);
      try { fs.writeFileSync(path.join(removedDir, String(n)), `${new Date(now()).toISOString()}\n`, { flag: 'wx', mode: 0o600 }); } catch (err) {
        if (err.code === 'EEXIST') return false;
        throw err;
      }
      return true;
    },
  };
}

module.exports = { createStore, MOST };
