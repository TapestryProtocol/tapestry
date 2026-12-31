'use strict';
/**
 * The one-time link that adds a passkey (ADR security-auth-exposure/0016 Decisions 3 and 4). The host's command and the
 * page make it here. link.json holds one link, as a hash, so a newer one cancels it.
 *
 * A link has no "used" mark of its own: the passkey saved with it names it, so saving the passkey is what spends it.
 */

const path = require('path');
const crypto = require('crypto');
const { writeWhole, readIfThere, coded } = require('./files');

const MINUTE = 60 * 1000;
const LONGEST = 60;
const SECRET = /^[A-Za-z0-9_-]{43}$/;

const hashOf = (secret) => crypto.createHash('sha256').update(secret).digest();

function createLinks({ dir, store, now = Date.now }) {
  const file = path.join(dir, 'link.json');

  return {
    /**
     * Make a link for this owner at this address; → { url, expires, name }. `by` is 'host', or the { n, mark } of the
     * passkey that approved it. The secret is in `url` and nowhere else.
     */
    make({ owner, address, by, minutes = 15 }) {
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > LONGEST) throw coded('minutes', `A link lasts from 1 to ${LONGEST} minutes.`);
      const secret = crypto.randomBytes(32).toString('base64url');
      const name = `link:${crypto.randomBytes(8).toString('hex')}`;
      const expires = new Date(now() + minutes * MINUTE).toISOString();
      writeWhole(file, { version: 1, name, hash: hashOf(secret).toString('hex'), owner, address, by: by === 'host' ? by : { n: by.n, mark: by.mark }, expires });
      return { url: `${address}/sign-in#setup=${secret}`, expires, name };
    },

    /**
     * The link when this secret is good for this owner at this address now, else null: { name, by }, where `by` is the number
     * of the passkey that approved it, or null for the host's. It spends nothing.
     */
    check(secret, { owner, address }) {
      if (typeof secret !== 'string' || !SECRET.test(secret)) return null;
      let link;
      try { link = JSON.parse(readIfThere(file)); } catch { return null; }
      if (link === null || typeof link !== 'object' || link.version !== 1 || typeof link.hash !== 'string') return null;
      const kept = Buffer.from(link.hash, 'hex');
      const given = hashOf(secret);
      if (kept.length !== given.length || !crypto.timingSafeEqual(kept, given)) return null;
      const left = Date.parse(link.expires) - now();
      // The upper limit holds when the clock is set back.
      if (!(left > 0 && left <= LONGEST * MINUTE)) return null;
      if (link.owner !== owner || link.address !== address || store.linkUsed(link.name)) return null;
      if (link.by !== 'host' && !store.stands(link.by, owner, address)) return null;
      return { name: link.name, by: link.by === 'host' ? null : link.by.n };
    },
  };
}

module.exports = { createLinks };
