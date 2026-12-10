'use strict';
/**
 * The command's arguments (ADR graph-operations-first-slice/0071, story 71 AC1).
 *
 *   up      --admin <npub or hex> (one or more), --owner <npub or hex>, --name, --run-dir, --port, --bolt-port, --redis-port
 *   down    --name, --run-dir
 *   status  --name, --run-dir
 *
 * A flag takes its value as the next argument or after `=`. Anything else is a usage error: it carries exitCode 2 and
 * a message that names the flag and never the value given, since a value given in error may be a secret key.
 */

const nip19 = require('nostr-tools/nip19');

const DEFAULTS = Object.freeze({ name: 'default', port: 17778, boltPort: 17687, redisPort: 16379 });

const FLAGS = Object.freeze({
  up: ['--admin', '--owner', '--name', '--run-dir', '--port', '--bolt-port', '--redis-port'],
  down: ['--name', '--run-dir'],
  status: ['--name', '--run-dir'],
});

const USAGE = 'usage: node scripts/run-from-checkout.js up --admin <npub|hex> [--admin …] [--owner <npub|hex>] [--name <name>] [--run-dir <path>] '
  + '[--port <n>] [--bolt-port <n>] [--redis-port <n>] | down [--name <name>] [--run-dir <path>] | status [--name <name>] [--run-dir <path>]';

const NAME = /^[a-z0-9][a-z0-9-]{0,23}$/;

class UsageError extends Error {
  constructor(problem) {
    super(problem);
    this.exitCode = 2;
  }
}

/** A public key given as an npub or 64 hex characters, as lower-case hex. Names the flag, never the value. */
function publicKeyHex(value, flag) {
  const v = String(value);
  if (/^nsec1/i.test(v)) throw new UsageError(`${flag} takes a public key (npub or hex), and that is a secret key; keep it to yourself`);
  if (/^[0-9a-fA-F]{64}$/.test(v)) return v.toLowerCase();
  if (/^npub1/.test(v)) {
    try {
      const d = nip19.decode(v);
      if (d.type === 'npub' && /^[0-9a-f]{64}$/.test(d.data)) return d.data;
    } catch { /* refused below */ }
  }
  throw new UsageError(`${flag} must be an npub or 64 hex characters`);
}

function portOf(value, flag) {
  if (!/^[0-9]{1,5}$/.test(value)) throw new UsageError(`${flag} must be a port number from 1 to 65535`);
  const n = Number(value);
  if (n < 1 || n > 65535) throw new UsageError(`${flag} must be a port number from 1 to 65535`);
  return n;
}

/** The parsed command, or a thrown UsageError. */
function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (!command) throw new UsageError('no command given');
  if (!Object.prototype.hasOwnProperty.call(FLAGS, command)) throw new UsageError('the command must be up, down or status');
  const allowed = FLAGS[command];
  const given = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith('--')) throw new UsageError('an argument that is not a flag was given');
    const eq = arg.indexOf('=');
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    if (!allowed.includes(flag)) throw new UsageError(`${command} does not take that flag${/^--[a-z-]+$/.test(flag) ? ` (${flag})` : ''}`);
    let value;
    if (eq !== -1) value = arg.slice(eq + 1);
    else {
      value = rest[i + 1];
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${flag} needs a value`);
      i++;
    }
    if (flag === '--admin') (given[flag] = given[flag] || []).push(value);
    else if (Object.prototype.hasOwnProperty.call(given, flag)) throw new UsageError(`${flag} was given twice`);
    else given[flag] = value;
  }

  const name = given['--name'] === undefined ? DEFAULTS.name : given['--name'];
  if (!NAME.test(name)) throw new UsageError('--name must be 1 to 24 characters of a-z, 0-9 and -, starting with a letter or digit');
  const runDir = given['--run-dir'] === undefined ? null : given['--run-dir'];
  if (runDir === '') throw new UsageError('--run-dir needs a value');
  const out = { command, name, runDir };
  if (command !== 'up') return out;

  if (!given['--admin']) throw new UsageError('up needs --admin <npub or hex>');
  const admins = [];
  for (const a of given['--admin']) { const hex = publicKeyHex(a, '--admin'); if (!admins.includes(hex)) admins.push(hex); }
  const owner = given['--owner'] === undefined ? null : publicKeyHex(given['--owner'], '--owner');
  const port = given['--port'] === undefined ? DEFAULTS.port : portOf(given['--port'], '--port');
  const boltPort = given['--bolt-port'] === undefined ? DEFAULTS.boltPort : portOf(given['--bolt-port'], '--bolt-port');
  const redisPort = given['--redis-port'] === undefined ? DEFAULTS.redisPort : portOf(given['--redis-port'], '--redis-port');
  if (new Set([port, boltPort, redisPort]).size !== 3) throw new UsageError('--port, --bolt-port and --redis-port must differ');
  return { ...out, admins, owner, port, boltPort, redisPort };
}

/** Which flag names each port, for a refusal. */
const PORT_FLAGS = Object.freeze({ server: '--port', bolt: '--bolt-port', redis: '--redis-port' });

module.exports = { parseArgs, publicKeyHex, UsageError, USAGE, FLAGS, DEFAULTS, PORT_FLAGS, NAME };
