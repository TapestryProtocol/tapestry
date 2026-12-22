'use strict';
/**
 * Whose key the CLI signs in with, and where its things live (ADR graph-operations-foundation/0006 Decision 3).
 *
 * How an agent keeps its key is its own business (the owner, at story 6's planning gate). The CLI takes it the way
 * the agent's setup gives it (ADR graph-operations-first-slice/0090 Decision 3):
 *
 * A profile, when one is picked (--profile, then TAPESTRY_PROFILE): config.json's profiles.<name>, and nothing else.
 *   With one picked, sources 1 to 4 set too is an error, and 5 and 6 are not read.
 * Otherwise the first of:
 *   1. --key-file <path>
 *   2. TAPESTRY_KEY_FILE
 *   3. TAPESTRY_SECRET_KEY            (an nsec, or 64 hex characters)
 *   4. TAPESTRY_SIGNER                a command of the agent's own that signs, with TAPESTRY_PUBKEY
 *   5. config.json's keyFile, or its signer with pubkey
 *   6. <home>/key                     what `tapestry key new` made
 * A profile's entry holds a keyFile (relative to the home), or a signer with the pubkey it signs for. A key file must
 * be readable by its user alone, as ssh insists for a private key. The secret is used only to sign the instance's
 * sign-in challenge: it is never stored by the CLI, printed, logged or sent.
 *
 * The home is TAPESTRY_HOME, by default ~/.config/tapestry, readable only by its user. Agents that share a machine
 * user may each set a home of their own, or each pick a profile in one home. A profile says which key a run used; it
 * keeps nothing from another process of the same OS user. Runs in one home may write config.json at once: each write
 * takes <home>/config.json.lock, so none drops what another wrote (ADR test-suite-hermeticity/0006).
 */

const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const path = require('path');
const { spawn } = require('child_process');
const { generateSecretKey, getPublicKey, finalizeEvent, verifyEvent } = require('nostr-tools/pure');
const nip19 = require('nostr-tools/nip19');
const { CliError, Usage, Setup, Failed } = require('./errors');

const SIGNER_TIMEOUT_MS = 180000;
const HEX64 = /^[0-9a-f]{64}$/i;
/** A profile's name (ADR graph-operations-first-slice/0090 Decision 2): it becomes a file name, <home>/keys/<name>. */
const PROFILE_NAME = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const NAME_RULE = 'A name is 1 to 32 characters, lower-case letters, digits, _ and -, starting with a letter or a digit.';
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** A profile's keyFile that is a key itself: never echoed, in any answer or message (review finding 4). */
const LOOKS_SECRET = 'a value that looks like a secret key, not a path';
const looksSecret = (v) => { const t = String(v).trim(); return t.startsWith('nsec1') || HEX64.test(t); };
/** Wait, without giving up the thread, for `ms` milliseconds. */
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

function homeDir(env) {
  return path.resolve(env.TAPESTRY_HOME || path.join(env.HOME || os.homedir(), '.config', 'tapestry'));
}
/** Make the home, readable only by its user, if it isn't there yet. */
function ensureHome(home) {
  if (!fs.existsSync(home)) fs.mkdirSync(home, { recursive: true, mode: 0o700 });
}
/** Write a file readable only by its user, whole or not at all: a temporary file in the same folder, then a rename. */
function writePrivate(file, text) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`);
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function readConfig(home) {
  const file = path.join(home, 'config.json');
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return {}; throw new Usage(`Can't read ${file}: ${e.message}`); }
  try {
    const c = JSON.parse(text);
    return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
  } catch (e) {
    throw new Usage(`${file} isn't JSON (${e.message}). Fix or remove it.`);
  }
}
// ── config.json's lock (ADR test-suite-hermeticity/0006) ─────────────────────────────────────────────────────────
//
// Every write of config.json reads it, changes it and writes it back whole, under <home>/config.json.lock, so a run
// that read the file before another run's write can never land a copy that drops it. The lock holds one line of JSON
// naming who took it: { pid, host, token, since }. It is made whole or not at all: the record is written to a
// temporary file, then linked into place, which fails with EEXIST while another run holds it (Decision 2). A lock from
// this host whose process is gone is stale, and the next run takes it over (Decision 3). A run removes only its own
// lock (Decision 4), and one that waits LOCK_WAIT_MS gives up and says why (Decision 5). Reads take no lock: every
// write is a rename, so a reader sees one whole file or another. No time decides whether a write keeps another's.

/** How long a run waits for another run's lock before it gives up (Decision 5). It decides nothing else. */
const LOCK_WAIT_MS = 10000;
/** link() codes that mean the filesystem has no hard links, so the lock is made with flag wx instead (Decision 2). */
const NO_LINKS = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS']);
const lockPath = (home) => path.join(home, 'config.json.lock');
const nowMs = () => Number(process.hrtime.bigint() / 1000000n);

/**
 * A lock's record from its text, or null when it doesn't parse: it needs a positive whole-number pid, and a host and a
 * token that are strings (ADR 0006 Amendment 1). One with no token can't be told from another, so it is never stale.
 */
function recordIn(text) {
  let r = null;
  try { r = JSON.parse(text); } catch { return null; }
  return isObject(r) && Number.isInteger(r.pid) && r.pid > 0 && typeof r.host === 'string' && typeof r.token === 'string' ? r : null;
}
/** A lock file's record: { gone } when there is none, else { record }, null when it doesn't parse. */
function readLockRecord(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { gone: true, record: null }; throw e; }
  return { gone: false, record: recordIn(text) };
}
/** Whether no process has this pid. EPERM is a live process that is someone else's. */
function processGone(pid) {
  try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
}
/** A record from this host whose process is gone, or of this run's pid under another token: its run died (Decision 3). */
function isStale(r, token) {
  if (!r || r.host !== os.hostname()) return false;
  if (r.pid === process.pid) return r.token !== token;
  return processGone(r.pid);
}
/** Make `lock` exclusively, holding `text`: a link from `from`, a file that holds it, else a write with flag wx. */
function placeLock(lock, from, text, state) {
  if (!state.noLinks) {
    try { fs.linkSync(from, lock); return; } catch (e) {
      if (!NO_LINKS.has(e.code)) throw e;
      state.noLinks = true;
    }
  }
  fs.writeFileSync(lock, text, { flag: 'wx', mode: 0o600 });
}
/**
 * Take a stale lock over (Decision 3): move it aside under this run's token, and remove it if it is the stale one. If
 * it isn't, another run took the lock between this run's read and its move, so it is put back. A third run that took
 * the lock in those microseconds keeps it, and the put-back fails: the one case two runs hold the lock at once.
 */
function takeOver(lock, stale, token, state) {
  const moved = `${lock}.stale.${token}`;
  try { fs.renameSync(lock, moved); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  try {
    const text = fs.readFileSync(moved, 'utf8'); // read once: the text judged is the text put back (Amendment 1)
    const record = recordIn(text);
    if (!(record && record.token === stale.token)) {
      try { placeLock(lock, moved, text, state); } catch (e) {
        if (e.code !== 'EEXIST') throw e; // EEXIST: a third run holds it now (Decision 3, What is left)
      }
    }
  } finally {
    try { fs.unlinkSync(moved); } catch { /* gone */ }
  }
}
/**
 * Take config.json's lock and return this run's token (Decision 2). `outcome`, if given, says what wasn't done, in the
 * message of a run that gives up (Decision 5). The temporary record is written inside the try, so a write of it that
 * fails part-way is removed too (Amendment 1).
 */
function takeConfigLock(home, outcome) {
  const lock = lockPath(home);
  const token = crypto.randomBytes(8).toString('hex');
  const text = `${JSON.stringify({ pid: process.pid, host: os.hostname(), token, since: new Date().toISOString() })}\n`;
  const tmp = path.join(home, `.config.json.lock.${token}.tmp`);
  const state = { noLinks: false };
  let deadline = null;
  try {
    fs.writeFileSync(tmp, text, { flag: 'wx', mode: 0o600 });
    for (;;) {
      try { placeLock(lock, tmp, text, state); return token; } catch (e) { if (e.code !== 'EEXIST') throw e; }
      if (deadline === null) deadline = nowMs() + LOCK_WAIT_MS;
      const { gone, record } = readLockRecord(lock);
      if (gone) continue;
      // This run's token: its own link made the lock, though it said EEXIST, as NFS can (Amendment 1). A wx open that
      // says EEXIST wrote nothing, so this can't help it.
      if (record && record.token === token) return token;
      if (isStale(record, token)) { takeOver(lock, record, token, state); continue; }
      if (nowMs() >= deadline) {
        const who = record ? `process ${record.pid} on ${record.host}${typeof record.since === 'string' ? `, since ${record.since}` : ''}` : "its lock doesn't say which";
        throw new Failed(`${configPath(home)} is being written by another run (${who}), which didn't finish within ${LOCK_WAIT_MS / 1000} seconds${outcome ? `, so ${outcome}` : ''}. If no tapestry run is writing it, remove ${lock} and run this again.`);
      }
      pause(10 + Math.floor(Math.random() * 31));
    }
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* gone */ }
  }
}
/** Remove the lock if it is still this run's (Decision 4). */
function releaseConfigLock(home, token) {
  const lock = lockPath(home);
  let record = null;
  try { ({ record } = readLockRecord(lock)); } catch { return; }
  if (record && record.token === token) { try { fs.unlinkSync(lock); } catch { /* gone */ } }
}
/**
 * The one writer of config.json (Decision 1): under the lock, read it, and write what `change(config)` returns, the
 * next whole config, unless it returns null. An error from `change` comes out as it was, and the lock is released
 * whatever happens.
 */
function updateConfig(home, change, outcome) {
  ensureHome(home);
  const token = takeConfigLock(home, outcome);
  try {
    const next = change(readConfig(home));
    if (next) writePrivate(configPath(home), `${JSON.stringify(next, null, 2)}\n`);
    return next;
  } finally {
    releaseConfigLock(home, token);
  }
}
/** Set the top-level keys in `patch`, keeping the rest of config.json. */
function writeConfig(home, patch) {
  return updateConfig(home, (c) => ({ ...c, ...patch }));
}

function secretFrom(text, where) {
  const s = String(text || '').trim();
  if (s.startsWith('nsec1')) {
    let d = null;
    try { d = nip19.decode(s); } catch { d = null; }
    if (d && d.type === 'nsec') return d.data;
    throw new Usage(`${where} holds an nsec that doesn't decode.`);
  }
  if (HEX64.test(s)) return Uint8Array.from(Buffer.from(s, 'hex'));
  throw new Usage(`${where} must hold a secret key: an nsec1… or 64 hex characters.`);
}
function pubkeyFrom(text, where) {
  const s = String(text || '').trim();
  if (s.startsWith('npub1')) {
    let d = null;
    try { d = nip19.decode(s); } catch { d = null; }
    if (d && d.type === 'npub') return d.data;
    throw new Usage(`${where} holds an npub that doesn't decode.`);
  }
  if (HEX64.test(s)) return s.toLowerCase();
  throw new Usage(`${where} must be a public key: an npub1… or 64 hex characters.`);
}

function readKeyFile(file) {
  let st;
  try { st = fs.statSync(file); } catch (e) {
    throw new Usage(`No key file at ${file}${e.code === 'ENOENT' ? '' : ` (${e.code})`}. Make one with \`tapestry key new\`, or point TAPESTRY_KEY_FILE at yours.`);
  }
  if (!st.isFile()) throw new Usage(`${file} isn't a file.`);
  if (process.platform !== 'win32' && (st.mode & 0o077) !== 0) {
    throw new Usage(`${file} can be read by other users on this machine, so it isn't used. Run: chmod 600 ${file}`);
  }
  return secretFrom(fs.readFileSync(file, 'utf8'), file);
}

function withKey(sk, source) {
  const pubkey = getPublicKey(sk);
  return {
    source,
    pubkey,
    npub: nip19.npubEncode(pubkey),
    sign: async (t) => finalizeEvent({ kind: t.kind, created_at: t.created_at, tags: t.tags, content: t.content }, sk),
  };
}
function withSigner(command, pubkeyText, source, io) {
  if (!pubkeyText) throw new Usage(`${source} needs the public key it signs for: set TAPESTRY_PUBKEY to its npub.`);
  const pubkey = pubkeyFrom(pubkeyText, 'TAPESTRY_PUBKEY');
  return { source, pubkey, npub: nip19.npubEncode(pubkey), sign: (t) => askSigner(command, t, io) };
}

// ── Profiles (ADR graph-operations-first-slice/0090) ─────────────────────────────────────────────────────────────

function nameProblem(name, where) {
  return `The profile name ${JSON.stringify(name)}${where ? ` (${where})` : ''} isn't allowed. ${NAME_RULE}`;
}
function checkName(name, where) {
  if (typeof name !== 'string' || !PROFILE_NAME.test(name)) throw new Usage(nameProblem(name, where));
  return name;
}

/** The profile this run picked: { name, via } from --profile, else a non-empty TAPESTRY_PROFILE, else null. */
function pickProfile(flag, env) {
  if (flag !== undefined) return { name: checkName(flag, '--profile'), via: '--profile' };
  const v = env.TAPESTRY_PROFILE;
  if (v === undefined || v === '') return null;
  return { name: checkName(v, 'TAPESTRY_PROFILE'), via: 'TAPESTRY_PROFILE' };
}
/** Whether a run picks a profile, before its name is checked. */
const picksProfile = (flag, env) => flag !== undefined || (env.TAPESTRY_PROFILE !== undefined && env.TAPESTRY_PROFILE !== '');

const configPath = (home) => path.join(home, 'config.json');

/** config.json's profiles: an object, or null when there are none; anything else is a Usage error. */
function profilesIn(config, file) {
  if (config.profiles === undefined) return null;
  if (!isObject(config.profiles)) throw new Usage(`${file}'s profiles must be an object, each key a profile's name.`);
  return config.profiles;
}

/**
 * A profile's entry, checked: { keyFile: <absolute path> } or { signer, pubkey: <hex> }. Anything else is a Usage
 * error that names the profile and what is wrong. Other keys in the entry are ignored.
 */
function entryOf(name, entry, home, file) {
  const at = `Profile '${name}' in ${file}`;
  if (!isObject(entry)) throw new Usage(`${at} must be an object holding keyFile, or signer with pubkey.`);
  const hasFile = entry.keyFile !== undefined;
  const hasSigner = entry.signer !== undefined;
  if (hasFile && hasSigner) throw new Usage(`${at} holds both keyFile and signer. Give it one of them.`);
  if (!hasFile && !hasSigner) throw new Usage(`${at} holds neither keyFile nor signer. Give it one of them.`);
  if (hasFile) {
    if (typeof entry.keyFile !== 'string' || !entry.keyFile) throw new Usage(`${at} has a keyFile that isn't a path: it must be a string.`);
    if (looksSecret(entry.keyFile)) throw new Usage(`${at} has, as its keyFile, ${LOOKS_SECRET}. Put the key in a file readable only by you, and give that file's path.`);
    return { keyFile: path.resolve(home, entry.keyFile) };
  }
  if (typeof entry.signer !== 'string' || !entry.signer) throw new Usage(`${at} has a signer that isn't a command: it must be a string.`);
  if (entry.pubkey === undefined || entry.pubkey === '') throw new Usage(`${at} has a signer and no pubkey. Add the npub it signs for.`);
  return { signer: entry.signer, pubkey: pubkeyFrom(entry.pubkey, `The pubkey of profile '${name}' in ${file}`) };
}

/**
 * A profile's key file, read with the usual checks. A missing file gets advice that fits a profile (review finding
 * 6): setting TAPESTRY_KEY_FILE beside a profile is refused, and a bare key new is refused while the profile exists.
 */
function readProfileKey(keyFile, name, file) {
  try { fs.statSync(keyFile); } catch (e) {
    if (e.code === 'ENOENT') {
      throw new Usage(`Profile '${name}' names the key file ${keyFile}, which isn't there. Put the file back, fix the profile's keyFile in ${file}, or remove the profile from ${file} and make it again with: tapestry key new --profile ${name}`);
    }
  }
  return readKeyFile(keyFile);
}

const listed = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** The identity of a picked profile, or a Usage error: never another key. */
function profileIdentity({ name, via }, { keyFile, env, home, io }) {
  const explicit = [
    keyFile ? '--key-file' : null,
    env.TAPESTRY_KEY_FILE ? 'TAPESTRY_KEY_FILE' : null,
    env.TAPESTRY_SECRET_KEY ? 'TAPESTRY_SECRET_KEY' : null,
    env.TAPESTRY_SIGNER ? 'TAPESTRY_SIGNER' : null,
  ].filter(Boolean);
  if (explicit.length) {
    throw new Usage(`Profile '${name}' (${via}) and ${listed(explicit)} are ${explicit.length > 1 ? 'all' : 'both'} set, and they may name different keys. Unset one: a profile is the only key source when one is picked.`);
  }
  const file = configPath(home);
  const profiles = profilesIn(readConfig(home), file);
  if (!profiles || !own(profiles, name)) {
    const names = profiles ? Object.keys(profiles).sort() : [];
    if (!names.length) throw new Usage(`No profile '${name}' in ${file}, which has no profiles. Make it with: tapestry key new --profile ${name}`);
    throw new Usage(`No profile '${name}' in ${file}. Profiles there: ${names.join(', ')}.`);
  }
  const entry = entryOf(name, profiles[name], home, file);
  if (entry.keyFile) return { ...withKey(readProfileKey(entry.keyFile, name, file), `key file ${entry.keyFile} (profile ${name})`), profile: name };
  return { ...withSigner(entry.signer, entry.pubkey, `signer (profile ${name})`, io), profile: name };
}

function noKeyHelp(home) {
  return [
    'No key to sign in with. Give the CLI your own key in one of these ways:',
    `  tapestry key new                 make one, kept in ${path.join(home, 'key')}, readable only by you`,
    '  TAPESTRY_KEY_FILE=<path>         a file holding your nsec (chmod 600)',
    '  TAPESTRY_SECRET_KEY=<nsec|hex>   your key, in the environment',
    '  TAPESTRY_SIGNER=<command>        a signer of your own, with TAPESTRY_PUBKEY=<npub>',
    "Then give your npub to the instance's owner, who can make it an admin.",
  ].join('\n');
}

/**
 * The identity this run signs in as: { source, pubkey, npub, profile, sign(template) }. `profile` is the picked
 * profile's name, or null.
 */
function resolveIdentity({ keyFile, profile, env, home, io }) {
  const picked = pickProfile(profile, env);
  if (picked) return profileIdentity(picked, { keyFile, env, home, io });
  return { ...firstSource({ keyFile, env, home, io }), profile: null };
}

/** With no profile: the first of the six sources, as before profiles. */
function firstSource({ keyFile, env, home, io }) {
  if (keyFile) { const f = path.resolve(keyFile); return withKey(readKeyFile(f), `key file ${f}`); }
  if (env.TAPESTRY_KEY_FILE) { const f = path.resolve(env.TAPESTRY_KEY_FILE); return withKey(readKeyFile(f), `key file ${f}`); }
  if (env.TAPESTRY_SECRET_KEY) return withKey(secretFrom(env.TAPESTRY_SECRET_KEY, 'TAPESTRY_SECRET_KEY'), 'TAPESTRY_SECRET_KEY');
  if (env.TAPESTRY_SIGNER) return withSigner(env.TAPESTRY_SIGNER, env.TAPESTRY_PUBKEY, 'signer (TAPESTRY_SIGNER)', io);
  const config = readConfig(home);
  if (config.keyFile) { const f = path.resolve(home, config.keyFile); return withKey(readKeyFile(f), `key file ${f} (config.json)`); }
  if (config.signer) return withSigner(config.signer, config.pubkey, 'signer (config.json)', io);
  const made = path.join(home, 'key');
  if (fs.existsSync(made)) return withKey(readKeyFile(made), `key file ${made}`);
  throw new Setup(noKeyHelp(home));
}

/**
 * Every key file this run is given, whether it signs with it or not (ADR graph-operations-first-slice/0115 Amendment
 * 6): --key-file's, TAPESTRY_KEY_FILE's, config.json's keyFile, each profile's keyFile, and <home>/key. A file form
 * never sends one. TAPESTRY_SECRET_KEY and a signer name no file. A config.json that can't be read names none here: a
 * run that needs it has already stopped on it, and it lies in the home, which is guarded whole.
 */
function keyFilesOf({ keyFile, env, home }) {
  const files = [];
  if (keyFile) files.push(path.resolve(keyFile));
  if (env.TAPESTRY_KEY_FILE) files.push(path.resolve(env.TAPESTRY_KEY_FILE));
  let config = {};
  try { config = readConfig(home); } catch { config = {}; }
  const isPath = (v) => typeof v === 'string' && v !== '' && !looksSecret(v);
  if (isPath(config.keyFile)) files.push(path.resolve(home, config.keyFile));
  if (isObject(config.profiles)) {
    for (const entry of Object.values(config.profiles)) if (isObject(entry) && isPath(entry.keyFile)) files.push(path.resolve(home, entry.keyFile));
  }
  files.push(path.join(home, 'key'));
  return [...new Set(files)];
}

/** The first line of `text` that parses as a JSON object, or null. */
function firstJsonObject(text) {
  for (const line of String(text).split('\n')) {
    const s = line.trim();
    if (!s.startsWith('{')) continue;
    try { const o = JSON.parse(s); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch { /* the next line */ }
  }
  return null;
}
/** What's wrong with a signer's event, compared with the sign-in event it was asked to sign, or null. */
function mismatch(ev, t) {
  if (ev.kind !== t.kind) return 'another kind';
  if (ev.pubkey !== t.pubkey) return 'another key';
  if (ev.content !== t.content) return 'other content';
  if (JSON.stringify(ev.tags) !== JSON.stringify(t.tags)) return 'other tags';
  if (typeof ev.created_at !== 'number' || Math.abs(ev.created_at - t.created_at) > 600) return 'another time';
  let ok = false;
  try { ok = verifyEvent(JSON.parse(JSON.stringify(ev))) === true; } catch { ok = false; }
  return ok ? null : "a signature that doesn't verify";
}

/**
 * Ask a signer command of the agent's own to sign the sign-in event. It gets the unsigned event as one line of JSON
 * on stdin, and its stdout's first JSON object is the signed event. Its stderr passes through, so its prompts reach
 * whoever runs the CLI. The CLI never sees the key.
 */
function askSigner(command, template, io) {
  return new Promise((resolve, reject) => {
    let child;
    // In the CLI's own process group, not detached: a detached child gets a session of its own, so it loses the
    // terminal (a signer asking for a passphrase on /dev/tty) and Ctrl-C no longer reaches it (review round 2, R2-B1).
    // The trade: the timeout ends the shell. A simple command, which the shell usually runs in its own place, ends with
    // it, but the programs of a pipeline, or of a list joined by ; or &&, may outlive it (review round 3).
    try { child = spawn('/bin/sh', ['-c', command], { stdio: ['pipe', 'pipe', 'pipe'] }); } catch (e) {
      reject(new Failed(`The signer command couldn't start: ${e.message}`));
      return;
    }
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => io.err(String(d)));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Failed(`The signer didn't answer within ${SIGNER_TIMEOUT_MS / 1000} seconds. Is it waiting for an approval?`));
    }, SIGNER_TIMEOUT_MS);
    child.on('error', (e) => { clearTimeout(timer); reject(new Failed(`The signer command couldn't start: ${e.message}`)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      const event = firstJsonObject(out);
      if (!event) { reject(new Failed(`The signer gave no signed event on stdout (it exited ${code}).`)); return; }
      const wrong = mismatch(event, template);
      if (wrong) { reject(new Failed(`The signer returned an event that isn't the sign-in it was asked for (${wrong}), so it wasn't sent.`)); return; }
      resolve(event);
    });
    child.stdin.on('error', () => { /* a signer that exits without reading its input */ });
    child.stdin.end(`${JSON.stringify(template)}\n`);
  });
}

/** `tapestry key new`: a new key in a file readable only by its user, never over an existing one. */
function newKey({ home, file }) {
  const target = file ? path.resolve(file) : path.join(home, 'key');
  if (file) fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 }); else ensureHome(home);
  const sk = generateSecretKey();
  try {
    fs.writeFileSync(target, `${nip19.nsecEncode(sk)}\n`, { mode: 0o600, flag: 'wx' });
  } catch (e) {
    if (e.code === 'EEXIST') throw new Usage(`${target} already exists, and key new never overwrites a key. Use it, or name another file with --file.`);
    throw e;
  }
  fs.chmodSync(target, 0o600);
  const pubkey = getPublicKey(sk);
  return { file: target, npub: nip19.npubEncode(pubkey), pubkey };
}

/**
 * Add profiles.<name> to config.json, keeping every other key and profile, under the lock (ADR
 * test-suite-hermeticity/0006 Decision 1, replacing ADR graph-operations-first-slice/0090's read-back). An entry of that
 * name already naming this key file is kept; one naming anything else is something another writer put there.
 */
function addProfile(home, file, name, entry) {
  try {
    updateConfig(home, (config) => {
      const profiles = profilesIn(config, file) || {};
      if (own(profiles, name)) {
        if (isObject(profiles[name]) && profiles[name].keyFile === entry.keyFile) return null;
        throw new Usage(`Profile '${name}' was put in ${file} by something else while key new ran, so it wasn't added.`);
      }
      return { ...config, profiles: { ...profiles, [name]: entry } };
    }, `profile '${name}' wasn't added`);
  } catch (e) {
    if (e instanceof CliError) throw e;
    throw new Failed(`${file} can't be written (${e.code || e.message}), so profile '${name}' wasn't added.`);
  }
}

/** Remove a key file this run made, only if it still holds what this run wrote. */
function removeOwnKey(target, text) {
  try { if (fs.readFileSync(target, 'utf8') === text) fs.unlinkSync(target); } catch { /* gone already, or not ours */ }
}

/**
 * `tapestry key new` for a profile (ADR graph-operations-first-slice/0090 Decision 7): a new key in <home>/keys/<name>
 * and profiles.<name> in config.json, keeping everything else there. It never replaces a profile or a file. When the
 * profile can't be added, the key file this run made is removed, so a run that doesn't answer leaves nothing behind.
 */
function newProfileKey({ home, name }) {
  const file = configPath(home);
  const profiles = profilesIn(readConfig(home), file) || {};
  if (own(profiles, name)) throw new Usage(`Profile '${name}' is already in ${file}, and key new never replaces a profile.`);
  ensureHome(home);
  const dir = path.join(home, 'keys');
  let made;
  // recursive: a folder that a run started at the same time just made is no error (review finding 2).
  try { made = fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); } catch (e) {
    if (e.code !== 'EEXIST' && e.code !== 'ENOTDIR') throw e;
  }
  if (made) fs.chmodSync(dir, 0o700);
  if (!fs.statSync(dir).isDirectory()) throw new Usage(`${dir} isn't a folder, so key new can't keep a profile's key there.`);
  const target = path.join(dir, name);
  const sk = generateSecretKey();
  const text = `${nip19.nsecEncode(sk)}\n`;
  try {
    fs.writeFileSync(target, text, { mode: 0o600, flag: 'wx' });
  } catch (e) {
    if (e.code === 'EEXIST') throw new Usage(`${target} already exists, and key new never overwrites a key. Remove it, or add profile '${name}' to ${file} by hand.`);
    throw e;
  }
  fs.chmodSync(target, 0o600);
  try {
    addProfile(home, file, name, { keyFile: `keys/${name}` });
  } catch (e) {
    removeOwnKey(target, text);
    const Kind = e instanceof Usage ? Usage : Failed;
    throw new Kind(`${e instanceof CliError ? e.message : `Profile '${name}' wasn't added (${e.message}).`} The key made for it was removed.`);
  }
  const pubkey = getPublicKey(sk);
  return { file: target, npub: nip19.npubEncode(pubkey), pubkey, profile: name };
}

/**
 * `tapestry key list` (ADR graph-operations-first-slice/0090 Decision 8): each profile with its key's npub and hex, or
 * the reason the CLI wouldn't use it. It reads key files, with the usual check, and runs no signer.
 */
function listProfiles(home) {
  const file = configPath(home);
  const profiles = profilesIn(readConfig(home), file) || {};
  const rows = Object.keys(profiles).sort().map((name) => {
    const row = { name, source: null, npub: null, pubkey: null, problem: null };
    let entry;
    try { entry = entryOf(name, profiles[name], home, file); } catch (e) { row.problem = e.message; return row; }
    row.source = entry.keyFile || 'signer';
    if (!PROFILE_NAME.test(name)) { row.problem = `${nameProblem(name)} It can't be picked.`; return row; }
    let pubkey;
    try { pubkey = entry.keyFile ? getPublicKey(readProfileKey(entry.keyFile, name, file)) : entry.pubkey; } catch (e) { row.problem = e.message; return row; }
    row.npub = nip19.npubEncode(pubkey);
    row.pubkey = pubkey;
    return row;
  });
  return { home, profiles: rows };
}

module.exports = {
  homeDir, ensureHome, writePrivate, readConfig, writeConfig, updateConfig, resolveIdentity, pickProfile, picksProfile, newKey,
  newProfileKey, listProfiles, pubkeyFrom, keyFilesOf,
};
