'use strict';
/**
 * Whether passkeys are on, and the one address they work at (ADR security-auth-exposure/0016 Decisions 1 and 2).
 *
 *   TAPESTRY_PASSKEYS   `off`, unset or empty: off. `on`: they work at https:// and DOMAIN_NAME, with no port.
 *                       `http://localhost:<port>`: they work there, for tests and for trying them out.
 *                       bin/control-panel.js refuses to start on anything else.
 *
 * With `on` and a DOMAIN_NAME that passkeys can't use, they stay off and the rest of the instance runs. The port is left
 * out because browsers keep a passkey for a host name and not for its port, so two instances on one name would share it.
 *
 * It reads the environment on each call, as src/lib/instance-access.js does.
 */

const { isIP } = require('net');

const SETTING = 'TAPESTRY_PASSKEYS';
const LOCAL = /^http:\/\/localhost:([1-9]\d{0,4})$/;
const FULL_HOST_NAME = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const value = () => process.env[SETTING] || 'off';

function isLocal(v) {
  const port = LOCAL.exec(v);
  return port !== null && Number(port[1]) <= 65535;
}

/** DOMAIN_NAME as a site id: { siteId }, or { why } it can't be one. */
function siteIdFromDomain() {
  const name = (process.env.DOMAIN_NAME || '').trim().toLowerCase();
  if (name === '') return { why: 'no name' };
  if (isIP(name.replace(/^\[|\]$/g, ''))) return { why: 'an IP address' };
  if (/:\d+$/.test(name)) return { why: 'a port' };
  if (name === 'localhost' || name.endsWith('.localhost')) return { why: 'localhost' };
  if (!FULL_HOST_NAME.test(name) || !URL.canParse(`https://${name}`) || new URL(`https://${name}`).hostname !== name) {
    return { why: 'not a full host name' };
  }
  return { siteId: name };
}

/** The one address passkeys work at, { origin, siteId }, or null when they are off or can't work. */
function address() {
  const v = value();
  if (isLocal(v)) return { origin: v, siteId: 'localhost' };
  if (v !== 'on') return null;
  const { siteId } = siteIdFromDomain();
  return siteId ? { origin: `https://${siteId}`, siteId } : null;
}

/** Whether passkeys work here. The two lists of routes ask it. */
const isOn = () => address() !== null;

/** Why passkeys don't work here, as a sentence, or null when they do. */
function whyNot() {
  if (address()) return null;
  if (value() !== 'on') return `Passkeys are off (${SETTING} is not on).`;
  return `Passkeys are off: they need a full host name in DOMAIN_NAME, and it has ${siteIdFromDomain().why}.`;
}

/** One line when the setting has a value nobody knows, naming the setting and never the value; else []. */
function problems() {
  const v = value();
  if (v === 'on' || v === 'off' || isLocal(v)) return [];
  return [`${SETTING} must be "on", "off", or http://localhost with a port (unset means off). The server did not start.`];
}

/** The line the server logs once it listens; [] with the setting off, so that nothing changes there. */
function bootLines() {
  const v = value();
  if (v === 'off') return [];
  const at = address();
  if (!at) return [whyNot()];
  return [isLocal(v)
    ? `Passkeys are on at ${at.origin}, for trying them out: every instance on localhost shares them.`
    : `Passkeys are on at ${at.origin}.`];
}

module.exports = { address, isOn, whyNot, problems, bootLines };
