#!/usr/bin/env node
'use strict';
/**
 * Whoever runs the host makes a one-time link for the owner's passkey, lists the passkeys, or removes one (ADR
 * security-auth-exposure/0016 Decisions 4 and 7). It works on the files the server reads, so it needs no restart.
 *
 *   node bin/passkey-link.js [--minutes <1 to 60>]
 *   node bin/passkey-link.js --list
 *   node bin/passkey-link.js --remove <number>
 *
 * It must run with the server's own environment and user. In the container: docker exec tapestry node
 * /usr/local/lib/node_modules/brainstorm/bin/passkey-link.js. It ends with 0, with 1 when it could not do it, and with 2
 * for arguments it doesn't know.
 */

const { parseArgs } = require('util');

// Reading the configuration writes to the log, and this program's output holds the link.
console.log = () => {};
const say = (text) => process.stdout.write(`${text}\n`);

const { files, ownerKey } = require('../src/lib/passkeys');
const { address, whyNot } = require('../src/lib/passkeys/setting');

const USAGE = [
  'Usage:',
  '  node bin/passkey-link.js [--minutes <1 to 60>]   make a link that adds one passkey for the owner',
  '  node bin/passkey-link.js --list                  list the passkeys',
  '  node bin/passkey-link.js --remove <number>       remove one',
].join('\n');

/** A failure to tell in one sentence, with the exit code to end with. */
class Told extends Error {
  constructor(message, exit = 1) { super(message); this.exit = exit; }
}

const wholeNumber = (text) => {
  if (!/^[1-9]\d{0,8}$/.test(text)) throw new Told(USAGE, 2);
  return Number(text);
};

function makeLink(minutes) {
  const reason = whyNot();
  if (reason) throw new Told(`No link was made. ${reason}`);
  const owner = ownerKey();
  if (!owner) throw new Told('No link was made. This instance has no owner yet.');
  const { links, audit } = files();
  audit.write('link-made', { reason: 'by-host' });
  const { url } = links.make({ owner, address: address().origin, by: 'host', minutes });
  say(`${url}\n\nOpen this link on the device that will keep the passkey. It works once, for ${minutes === 1 ? '1 minute' : `${minutes} minutes`}, and a newer link cancels it.\nWhoever opens it first can sign in as the owner, so give it to nobody else.`);
}

const day = (iso) => iso.slice(0, 10);

/** What approved a passkey, where that wasn't a link from this command. */
function approvedWith({ link, by }) {
  if (by !== null) return ` with passkey ${by}`;
  return link === null ? ' with the Nostr key' : '';
}

function list() {
  const here = address();
  const owner = ownerKey();
  const kept = files().store.all().filter((p) => !p.removed);
  if (kept.length === 0) { say('There are no passkeys.'); return; }
  for (const p of kept) {
    const facts = [`added ${day(p.added)}${approvedWith(p)}`, p.lastUsed ? `last used ${day(p.lastUsed)}` : 'not used yet', ...(p.synced ? ['may be on several devices'] : [])];
    if (p.owner !== owner) facts.push('doesn\'t count: made for another owner');
    else if (here && p.address !== here.origin) facts.push('doesn\'t count: made for another address');
    say(`${p.n}  ${facts.join(', ')}`);
  }
}

function remove(n) {
  const { store, audit } = files();
  if (!store.remove(n)) throw new Told(`There is no passkey ${n}.`);
  audit.note('removed', { passkey: n, reason: 'by-host' });
  say(`Passkey ${n} is removed, and the sign-ins it made have ended.`);
}

function main() {
  let given;
  try {
    given = parseArgs({ options: { minutes: { type: 'string' }, list: { type: 'boolean' }, remove: { type: 'string' }, help: { type: 'boolean' } } }).values;
  } catch { throw new Told(USAGE, 2); }
  if (Object.keys(given).length > 1) throw new Told(USAGE, 2);
  if (given.help) { say(USAGE); return; }
  if (given.list) { list(); return; }
  if (given.remove !== undefined) { remove(wholeNumber(given.remove)); return; }
  const minutes = given.minutes === undefined ? 15 : wholeNumber(given.minutes);
  if (minutes > 60) throw new Told(USAGE, 2);
  makeLink(minutes);
}

try {
  main();
} catch (err) {
  const plain = err instanceof Told || err.code === 'damaged';
  process.stderr.write(`${plain ? err.message : `It could not be done (${err.code || err.name}).`}\n`);
  process.exitCode = err.exit || 1;
}
