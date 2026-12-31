'use strict';
/**
 * Who may read this brain (ADR security-auth-exposure/0012).
 *
 * A brain is `private` or `public`. This module is the only place that compares a mode, says who passes or lists what is
 * open to everyone. A door asks mayRead(req) and nothing else, so a change to the rule changes no door.
 *
 *   getReadAccess()     { mode, source, leftPublicByUpgrade, leftPublicSince }
 *   isPublic()          whether the mode in force is `public`
 *   mayRead(req)        whether this caller may read the brain
 *   isMode(value)       whether a value names a mode
 *   isAlwaysOpen(method, path)   whether a request is on the list of what a private brain answers everyone
 *   saveOwnerChoice(mode)        saves the owner's choice, for PUT /api/read-access: { saved, error, unreadable }
 *   recordFirstStart()  bin/control-panel.js calls it once, before the app is built (Decision 7)
 *
 * The mode is found on every call, so a change holds from the next request. The first source that answers wins:
 *
 *   unreadable    the settings file is there and can't be read, or doesn't hold an object   → private
 *   owner         closedByOwner in the first-start record, which a save of `private` sets → private
 *   owner         readAccess.mode in the settings file, saved by PUT /api/read-access
 *   first-start   read-access.json in the data folder is there, and it can't be read or names no mode → private
 *   environment   BRAINSTORM_READ_ACCESS, not empty
 *   conf          the same name in brainstorm.conf, not empty; a conf that is there and can't be read → private
 *   first-start   the mode in read-access.json, which the first start writes
 *   default       none of these                                                             → private
 *
 * In every source only the exact word `public` opens the brain. An empty value counts as not set in the environment and
 * the conf, where a line without a value is written that way; a saved mode is never empty, so an empty one is private.
 *
 * The mark says that an upgrade left the brain public and its owner hasn't chosen since. The first-start record holds it,
 * or BRAINSTORM_READ_ACCESS_LEFT_PUBLIC does. It is true only while the mode in force is `public`.
 *
 * The owner's `private` is kept in two files, the settings and the record, and either one keeps the brain closed: a
 * settings file that is lost or replaced doesn't open it. The record itself only moves from public to private.
 *
 * Nothing here starts a process.
 */

const fs = require('fs');
const path = require('path');
const { confPath, dataPath } = require('./instance-paths');
const { isDirectLocal } = require('./instance-access');
const { isOn: passkeysOn } = require('./passkeys/setting');

const PRIVATE = 'private';
const PUBLIC = 'public';
const MODES = Object.freeze([PRIVATE, PUBLIC]);

const SETTING = 'BRAINSTORM_READ_ACCESS';
const LEFT_PUBLIC = 'BRAINSTORM_READ_ACCESS_LEFT_PUBLIC';
const FIRST_START_FILE = 'read-access.json';

const isMode = (value) => MODES.includes(value);
const modeOf = (value) => (value === PUBLIC ? PUBLIC : PRIVATE);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Whether something is at `file`. Only "absent" is false: any other reason it can't be looked at throws. */
function isThere(file) {
  try {
    fs.lstatSync(file);
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
  fs.statSync(file); // a link that leads nowhere is not "absent"
  return true;
}

// ── The sources ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** The owner's saved choice, or null when there is none. Throws when the settings file is there and can't be read. */
function ownerChoice() {
  const settings = require('../config/settings');
  if (!isThere(settings.getSettingsPath())) return null;
  const { readAccess } = settings.getOverridesStrict();
  if (readAccess === undefined) return null;
  if (!isObject(readAccess)) return PRIVATE;
  return readAccess.mode === undefined ? null : modeOf(readAccess.mode);
}

// A line that sets the name, `export` before it or not, and what follows the `=`. A comment line doesn't match.
const CONF_LINE = new RegExp(`^[ \\t]*(?:export[ \\t]+)?${SETTING}=([^]*)$`);
// What follows as one plain word: pieces with or without quotes, joined, then nothing, a `;` or a comment.
const CONF_WORD = /^((?:"[^"]*"|'[^']*'|[^\s"';#]|(?<=[^\s;])#)*)[ \t]*(?:;[ \t]*)?(?:(?<=[\s;])#[^]*)?$/;

/**
 * A plain NAME=value line counts, `export` before it or not; of several, the last one. A value that isn't one plain word
 * is given as it stands, which names no mode and so opens nothing. Anything else that bash can do in the file isn't
 * followed.
 */
function confWord(text) {
  const last = text.split('\n').map((line) => CONF_LINE.exec(line)).filter(Boolean).pop();
  if (!last) return null;
  const word = CONF_WORD.exec(last[1]);
  return word ? word[1].replace(/"([^"]*)"|'([^']*)'/g, (_, a, b) => a || b || '') : last[1];
}

let confRead = { stamp: null, value: null };

/**
 * The conf file's value, or null when it has none. Throws when the file is there and can't be read. The value is kept
 * until the file's time or size changes. getConfigFromFile is not used: it runs bash for a key the file doesn't have.
 */
function confValue() {
  const file = confPath();
  if (!isThere(file)) return null;
  const { mtimeMs, ctimeMs, size } = fs.statSync(file);
  const stamp = [file, mtimeMs, ctimeMs, size].join('|');
  if (confRead.stamp !== stamp) {
    confRead = { stamp, value: confWord(fs.readFileSync(file, 'utf8')) || null };
  }
  return confRead.value;
}

// A decision this process made about the record and could not write: { record, isNew, triedAt }. It counts as the record
// until it is written.
let held = null;

/** What the first start recorded: null when it recorded nothing, {} when the record can't be read. */
function firstStartRecord() {
  if (held) return held.record;
  const file = dataPath(FIRST_START_FILE);
  try {
    if (!isThere(file)) return null;
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    return isObject(record) ? record : {};
  } catch {
    return {};
  }
}

/** Whether the record says that the owner closed the brain. Any value but `false` does. */
const isClosedByOwner = (record) => !!record && record.closedByOwner !== undefined && record.closedByOwner !== false;

/** Whether the record is there and names no mode, as one that can't be read. */
const isDamaged = (record) => record !== null && !isMode(record.mode);

/** The value set in the environment or the conf, as { value, source }, or null. Throws as confValue() does. */
function configuredValue() {
  if (process.env[SETTING]) return { value: process.env[SETTING], source: 'environment' };
  const value = confValue();
  return value ? { value, source: 'conf' } : null;
}

function modeInForce() {
  retryHeld();
  let choice;
  try {
    choice = ownerChoice();
  } catch {
    return { mode: PRIVATE, source: 'unreadable' };
  }
  const record = firstStartRecord();
  if (isClosedByOwner(record)) return { mode: PRIVATE, source: 'owner' };
  if (choice !== null) return { mode: choice, source: 'owner' };
  if (isDamaged(record)) return { mode: PRIVATE, source: 'first-start' };
  let configured;
  try {
    configured = configuredValue();
  } catch {
    return { mode: PRIVATE, source: 'conf' };
  }
  if (configured) return { mode: modeOf(configured.value), source: configured.source };
  return record ? { mode: modeOf(record.mode), source: 'first-start' } : { mode: PRIVATE, source: 'default' };
}

// ── The answers ───────────────────────────────────────────────────────────────────────────────────────────────────────

const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value));

/** @returns {{ mode: string, source: string, leftPublicByUpgrade: boolean, leftPublicSince: string|null }} */
function getReadAccess() {
  const { mode, source } = modeInForce();
  const none = { mode, source, leftPublicByUpgrade: false, leftPublicSince: null };
  if (mode !== PUBLIC || source === 'owner') return none;
  const record = firstStartRecord() || {};
  const marked = process.env[LEFT_PUBLIC];
  if (!marked && !(source === 'first-start' && record.leftPublicByUpgrade === true)) return none;
  const since = [marked, record.decidedAt].find(isDate) || null;
  return { mode, source, leftPublicByUpgrade: true, leftPublicSince: since };
}

function isPublic() {
  return modeInForce().mode === PUBLIC;
}

/**
 * Whether this caller may read the brain: anyone on a public one; on a private one a genuinely local caller, the owner
 * and an admin. Being signed in is not enough. The local test comes first and reads neither the session nor the
 * response. An error means no.
 */
function mayRead(req) {
  try {
    if (isDirectLocal(req) || isPublic()) return true;
    // Loaded here, so that the first start loads no more than it needs.
    return require('../middleware/auth').isOwnerOrAdmin(req) === true;
  } catch {
    return false;
  }
}

// ── What is open to everyone ──────────────────────────────────────────────────────────────────────────────────────────

const WHY_LENGTH = 20;

/**
 * The whole list. An entry names a `path`, matched exactly, or a `pattern` that holds the whole path, and says why the
 * path is open. One with `when` is open only while when() says so. A GET entry covers HEAD. Case, a slash at the end and
 * an escape all count: another spelling isn't open.
 */
const ALWAYS_OPEN = Object.freeze([
  { method: 'GET', path: '/sign-in', why: 'the page where the owner signs in' },
  { method: 'GET', pattern: /^\/assets\/[A-Za-z0-9_-][A-Za-z0-9._-]*$/, why: "the web app's own code and styles, the same in every install" },
  { method: 'GET', path: '/brainstorm.svg', why: "the sign-in page's icon" },
  { method: 'GET', path: '/brand/tapestry-mark-small.svg', why: "the sign-in page's icon on a brain, the same file in every install" },
  { method: 'GET', pattern: /^\/fonts\/(?:figtree-latin|figtree-latin-ext|ibm-plex-mono-500-latin|ibm-plex-mono-600-latin|instrument-sans-latin|red-hat-mono-500-latin|commissioner-latin)\.woff2$/, why: "the web app's own fonts, the same in every install" },
  { method: 'GET', path: '/api/auth/status', why: 'tells the page whether this browser is signed in, and answers about the caller only' },
  { method: 'POST', path: '/api/auth/verify', why: "the first step of the owner's sign-in" },
  { method: 'POST', path: '/api/auth/verify-user', why: "the first step of a person's sign-in" },
  { method: 'POST', path: '/api/auth/login', why: "the signed step of the owner's sign-in" },
  { method: 'POST', path: '/api/auth/login-user', why: "the signed step of a person's sign-in" },
  { method: 'POST', path: '/api/auth/passkey/sign-in/options', when: passkeysOn, why: "the first step of the owner's sign-in with a passkey" },
  { method: 'POST', path: '/api/auth/passkey/sign-in', when: passkeysOn, why: "the approved step of the owner's sign-in with a passkey" },
  { method: 'POST', path: '/api/auth/passkey/setup/options', when: passkeysOn, why: 'the first step of adding a passkey with a one-time link, which it asks for' },
  { method: 'POST', path: '/api/auth/passkey/setup', when: passkeysOn, why: 'the approved step of adding a passkey with a one-time link, which it asks for' },
  { method: 'POST', path: '/api/auth/logout', why: "ends the caller's own session" },
  { method: 'GET', path: '/api/ready', why: 'says only whether the instance is ready, for whoever waits on its start' },
  { method: 'GET', path: '/robots.txt', why: 'tells crawlers to stay out' },
].map((entry) => {
  if (typeof entry.why !== 'string' || entry.why.length < WHY_LENGTH) {
    throw new Error(`src/lib/readAccess.js: ${entry.method} ${entry.path || entry.pattern} needs a reason of ${WHY_LENGTH} characters or more`);
  }
  return Object.freeze(entry);
}));

function isAlwaysOpen(method, pathname) {
  const asked = method === 'HEAD' ? 'GET' : method;
  return ALWAYS_OPEN.some((entry) => entry.method === asked
    && (entry.pattern ? entry.pattern.test(pathname) : entry.path === pathname)
    && (!entry.when || entry.when())); // Asked last, so that no other path depends on it.
}

// ── The first start ───────────────────────────────────────────────────────────────────────────────────────────────────

const holdsAFile = (dir) => isThere(dir) && fs.readdirSync(dir, { withFileTypes: true }).some((entry) => !entry.isDirectory());

/**
 * Whether the install already holds data, by a list of files that only use creates. The container's own start-up makes
 * session.secret, secure-keys/ and some state folders before the app's first start, so none of those is on the list.
 * Every path is looked at, and one that can't be throws: the install may hold data that this start can't see.
 */
function holdsData() {
  const store = require('./tapestry-store');
  const files = [
    require('../config/settings').getSettingsPath(),
    process.env.FIRMWARE_ON_BOOT_MARKER || dataPath('firmware-on-boot.installed'), // as src/api/firmware/ready.js
    path.join(store.storePath(), 'data.mdb'),
    path.join(store.legacyPath(), 'data.mdb'),
    dataPath('customers', 'customers.json'),
    dataPath('scheduled-tasks.json'),
  ];
  const found = [...files.map(isThere), ...[dataPath('user-prefs'), dataPath('generated')].map(holdsAFile)];
  return found.includes(true);
}

/** Write the record whole or not at all: a temporary file beside it, then a rename. */
function writeFirstStart(record) {
  const file = dataPath(FIRST_START_FILE);
  const temporary = `${file}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(record, null, 2)}\n`);
    fs.renameSync(temporary, file);
  } catch (err) {
    fs.rmSync(temporary, { force: true });
    throw err;
  }
}

const RETRY_SECONDS = 60;

/** Try a held decision again, once a minute at most. A new record gives way to one that has come to be there since. */
function retryHeld() {
  if (!held || process.uptime() - held.triedAt < RETRY_SECONDS) return;
  held.triedAt = process.uptime();
  try {
    if (!held.isNew || !isThere(dataPath(FIRST_START_FILE))) writeFirstStart(held.record);
    held = null;
  } catch { /* still held */ }
}

/** Whether the environment or the conf holds a value that closes the brain. A conf that can't be read holds none. */
function isClosedByConfiguration() {
  try {
    const configured = configuredValue();
    return configured !== null && modeOf(configured.value) === PRIVATE;
  } catch {
    return false;
  }
}

/**
 * The record this start has to write, or null. One that is there stays as it is, with one exception: when it says public
 * and the environment or the conf closes the brain, it becomes private, so dropping that value later opens nothing.
 */
function recordToWrite() {
  if (isThere(dataPath(FIRST_START_FILE))) {
    const record = firstStartRecord();
    const closes = modeOf(record.mode) === PUBLIC && isClosedByConfiguration();
    return closes ? { ...record, mode: PRIVATE, leftPublicByUpgrade: false } : null;
  }
  const data = holdsData();
  const isSet = ownerChoice() !== null || configuredValue() !== null;
  const keepPublic = data && !isSet;
  return { mode: keepPublic ? PUBLIC : PRIVATE, leftPublicByUpgrade: keepPublic, decidedAt: new Date().toISOString() };
}

/** Decide and write the record, when there is one to write. Returns what the start's log line adds: '' for nothing. */
function decideFirstStart() {
  let record;
  let isNew;
  try {
    isNew = !isThere(dataPath(FIRST_START_FILE));
    record = recordToWrite();
  } catch (err) {
    return ` Nothing was recorded, because this start can't tell whether the install holds data (${err.code || err.name}); the next start decides.`;
  }
  if (record === null) return '';
  try {
    writeFirstStart(record);
    return '';
  } catch (err) {
    held = { record, isNew, triedAt: process.uptime() };
    return ` The first-start record could not be written (${err.code || err.name}); it is tried again while the app runs.`;
  }
}

/**
 * At the first start with this setting, record whether the install already held data: `public` with the mark when it did
 * and nothing is set, else `private`. A later start can only close it. Logs one line. Never throws.
 */
function recordFirstStart() {
  const note = decideFirstStart();
  const { mode, source } = getReadAccess();
  const damaged = source === 'first-start' && isDamaged(firstStartRecord());
  const unset = source === 'default' || (source === 'first-start' && !damaged);
  const hint = mode === PRIVATE && unset ? ` ${SETTING}=${PUBLIC} opens it.` : '';
  const why = damaged ? " The first-start record can't be read, so the brain is private until its owner saves a choice." : '';
  console.log(`Read access: ${mode} (${source}).${note}${why}${hint}`);
}

// ── The owner's choice ────────────────────────────────────────────────────────────────────────────────────────────────

/** The record of a brain its owner closed: private, without the mark, with the date it had. */
function closeRecord() {
  const { decidedAt } = firstStartRecord() || {};
  writeFirstStart({ mode: PRIVATE, leftPublicByUpgrade: false, decidedAt: isDate(decidedAt) ? decidedAt : new Date().toISOString(), closedByOwner: true });
  held = null;
}

/** Take the owner's `private` out of the record. Its mode stays private. Returns what puts the record back as it was. */
function reopenRecord() {
  const record = firstStartRecord();
  if (!isClosedByOwner(record)) return () => {};
  const { closedByOwner, ...rest } = record;
  writeFirstStart(rest);
  return () => writeFirstStart(record);
}

/**
 * Save the owner's choice. The record is written first, and when that fails nothing is saved.
 *
 * `private` is saved once the record holds it; the settings then get it too. `public` is saved once the record no longer
 * says closed and the settings hold it, and it is refused, with nothing changed, when the settings file can't be read.
 * When the settings can't be written, the record is put back as it was.
 *
 * @returns {{ saved: boolean, error: Error|null, unreadable: boolean }}  error: what could not be read or written, which
 *   can be there though `private` is saved. unreadable: it was the settings file that could not be read.
 */
function saveOwnerChoice(mode) {
  let saved = false;
  let unreadable = false;
  let putBack = () => {};
  const checkSettings = () => {
    try { ownerChoice(); } catch (err) { unreadable = true; throw err; }
  };
  try {
    if (mode === PRIVATE) {
      closeRecord();
      saved = true;
      checkSettings(); // updateOverrides would write over a file that can't be read
    } else {
      checkSettings();
      putBack = reopenRecord();
    }
    require('../config/settings').updateOverrides({ readAccess: { mode } });
    return { saved: true, error: null, unreadable };
  } catch (err) {
    try { putBack(); } catch { /* the save has failed either way, and the route answers the mode in force */ }
    return { saved, error: err, unreadable };
  }
}

module.exports = { getReadAccess, isPublic, mayRead, isMode, ALWAYS_OPEN, isAlwaysOpen, saveOwnerChoice, recordFirstStart };
