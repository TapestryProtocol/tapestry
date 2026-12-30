'use strict';
/**
 * firmware-safety-switch #3, "The switch and firmware's controls in the Explorer": the pure safety module
 * src/lib/explorerSafety.js, the `locked` input the change helpers of src/lib/explorerChange.js gain, and the story's
 * words, from the outside.
 *
 * Story: engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md
 * ADR:   engineering-team/decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md
 * Plan:  engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md:
 * section 4.9's rows CH320 to CH353, the seven rows that retire, and X33. A rule takes its words as WORDS. The rule
 * cases (FL, FB) pass the words module's WORDS with CH320 to CH341 laid over it as the words file gives them (a row of
 * several strings as a list, in order), so each tests its rule alone. FW1 tests the module's own copy.
 *
 *   FL1  explorerSafety.js exists, is plain CommonJS with no require and no import, and exports the twelve names the
 *        plan fixes (ADR § 1)
 *   FL2  safetyStart() is { status: 'reading', on: true, version: 0, change: null, failure: null }; locked is true while
 *        reading, for in and on, and after a failed read, and false only for in and off
 *   FL3  safetyRead, as a sequence: 200 off gives in, off, version 1; the same again keeps version 1; on gives version
 *        2; a network failure from off gives failed, on, and version rises; a 200 with no boolean `on` (and a 500)
 *        gives failed; a read leaves `change`; 401 and 403 leave the state, and gateStatus gives their status
 *   FL4  changeAsked: on asked off gives the confirm, off asked on gives sending; it clears `failure`; it changes
 *        nothing while reading, after a failed read, while a change is sending, or when `to` equals `on`
 *   FL5  changeKept gives `change: null`; changeSent turns 'confirm' into 'sending'
 *   FL6  changeDone: a 200 with a boolean `on` takes it, version rising only when locked changes; else `on` is kept,
 *        `change` null, `failure` 'unreached' (network, no status), 'settings' (500 settings-unreadable) or 'other'
 *        (400, a 502 with no code, a 200 with no boolean `on`); 401 and 403 give no failure
 *   FL7  groupView for the owner: reading (no switch, line or unread), unread (CH329 and X33), on (CH320 switch,
 *        checked, "On" pressed, CH321[0]), off (unchecked, "Off" pressed, CH321[1]); no CH322
 *   FL8  groupView with a change: confirming (CH323 to CH326, not sending, still checked), sending off (CH325[1],
 *        sending, switch disabled), sending on (no confirm, the switch's label CH327, disabled)
 *   FL9  groupView with a failure: CH328's title and its sentence for the failure with {state} as the graph holds it;
 *        X33 for unreached and settings, none for other
 *   FL10 groupView for an admin: the switch disabled, CH322, and no confirm even with a change set
 *   FL11 LOCK_CODES holds exactly the four codes; lockSentence gives CH333, CH334 (move), CH336 (take-out), CH339's two
 *        forms in fillRuns' runs, the concept bold; null for any other code
 *   FL12 lockFollow: CH340 when sentOff, then CH330 as a control for the owner or CH331 as text for an admin
 *   FB1  conceptControls(role, row, locked): a firmware row of the assistant's key, unlocked, gets rename and delete;
 *        two arguments or locked true give neither; nameKeyed still gives neither; an own row is unchanged by `locked`
 *   FB2  propertiesWriter: firmware, unlocked, for a writer is 'controls'; with no `locked` it is 'firmware'
 *   FB3  descriptionOffer: firmware, unlocked, is the offer; with no `locked` it is 'firmware'
 *   FB4  sectionEdit(answer, WORDS, locked): whose firmware, unlocked, has no CH252; with no `locked`, CH252; a rename
 *        that isn't 'yes' gives CH338 under the name; fields 'firmware-node' gives CH337
 *   FB5  moveSentence for firmware-membership gives CH334; takeOutRefusal for it gives CH336; PLACE_WORDS holds CH336 as
 *        the words file does, and no CH242
 *   FB6  deleteShown: a load-bearing refusal is false (re-aimed by story 4, below); firmware-node, not-own-node and a
 *        refusal with no code are false; would-delete and blocked stay true
 *   FW1  WORDS holds CH320 to CH358 equal to the words file, several strings as a list in order (re-aimed by story 4,
 *        below)
 *   FW2  the words file marks CH71, CH120, CH135, CH162, CH242, CH251 and CH253 retired; WORDS holds none; no file
 *        under ui/src/pages/explorer/ or src/lib/explorer*.js names any outside a comment
 *   FW3  CH321 to CH329 are named only in explorerSafety.js, explorerWords.js and FirmwareSafetyGroup.jsx; CH330, CH331
 *        and CH340 only there and in LockLine.jsx; no file under ui/src, and no src/lib/explorer*.js but the words
 *        module, holds the words of CH321 to CH331 or CH340 as text
 *
 * Readings of the plan, written down here:
 *   - PLACE_WORDS is not exported today. FB5 reads it from the module when it is exported, else evaluates the object
 *     literal `const PLACE_WORDS = { … };` from explorerChange.js's source, so the test asks for no new export.
 *   - The plan's `rename: 'no'` (FB4) stands for any value but 'yes'. FB4 sends 'firmware-node', the code
 *     describe-section answers for one of firmware's elements while safety is on.
 *   - FW3's "and in the lib" is read as src/lib/explorerSafety.js, whose lockFollow gives CH330, CH331 and CH340.
 *   - FL2 holds safetyStart() to the plan's five state keys. ADR § 1 also names `readFailed` in the state, but its own
 *     safetyStart() and the plan's "State keys" leave it out.
 *
 * EXPECTED NOW (pre-implementation):
 *   - FL1 to FL12 FAIL: src/lib/explorerSafety.js does not exist yet. Each test loads it on its own, so the FB and FW
 *     cases still run.
 *   - FB1 to FB6 FAIL on today's answers. FB1: conceptControls(owner, firmware row, false) gives neither control. FB2:
 *     propertiesWriter gives 'firmware' with locked false. FB3: descriptionOffer gives show 'firmware' with locked
 *     false. FB4: CH252 still stands with locked false. FB5: moveSentence gives CH135. FB6: deleteShown gives false for
 *     load-bearing. Some halves guard today's default and PASS now: two arguments or locked true giving neither
 *     control (FB1), no `locked` giving 'firmware' (FB2, FB3), CH252 with no `locked` (FB4), and would-delete and
 *     blocked true, firmware-node, not-own-node and no code false (FB6).
 *   - FW1 FAILS: WORDS has none of CH320 to CH341. Its other half, no CH342 to CH353 in WORDS, passes now.
 *   - FW2 FAILS: the seven rows are not yet marked retired. WORDS still holds them, and explorer files name them.
 *   - FW3 PASSES now, vacuously: no source file names CH321 to CH331 or CH340 yet. Its probe checks that the scanner
 *     would catch a breach.
 *
 * Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 § 1a and Implementation notes; its plan,
 * engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md, "Existing suites")
 * re-aims two cases:
 *   - FB6: a load-bearing refusal now gives false. The check sends acceptBreaking, so a load-bearing delete arrives as
 *     a would-delete carrying loadBearing, and story 3's branch goes. Its pair is RL13 in
 *     test/tapestry-explorer-firmware-restore-lib.test.js.
 *   - FW1: WORDS holds CH320 to CH358. Its half "none of CH342 to CH353" goes, since story 4 takes those words.
 * EXPECTED NOW (story 4, pre-implementation): FB6 FAILS, since deleteShown gives true for a load-bearing refusal; its
 * other halves pass. FW1 FAILS, since WORDS has none of CH342 to CH358. Every other case here passes.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SAFETY = path.join(ROOT, 'src/lib/explorerSafety.js');
const CHANGE = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const LIB_DIR = path.join(ROOT, 'src/lib');
const SRC_DIR = path.join(ROOT, 'src');
const UI_SRC = path.join(ROOT, 'ui/src');
const EXPLORER_UI = path.join(ROOT, 'ui/src/pages/explorer');
const ADR = 'ADR firmware-safety-switch/0003';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

/** Deep equality that ignores key order and treats a key holding undefined as absent. */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}
/** The named keys of an object, so a check holds the plan's keys and lets an extra key pass. */
const pick = (o, keys) => (o && typeof o === 'object' ? Object.fromEntries(keys.map((k) => [k, o[k]])) : o);
const ids = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `CH${from + i}`);

// ── the modules under test, loaded inside each test so a missing file fails only there ─────────────────────────────

const SAFETY_NAMES = ['safetyStart', 'locked', 'safetyRead', 'gateStatus', 'changeAsked', 'changeKept', 'changeSent', 'changeDone', 'groupView', 'LOCK_CODES', 'lockSentence', 'lockFollow'];

function safetyModule(id) {
  assert(fs.existsSync(SAFETY), `${id}: src/lib/explorerSafety.js does not exist yet (${ADR} § 1)`);
  delete require.cache[require.resolve(SAFETY)];
  return require(SAFETY);
}
function safety(id, ...names) {
  const m = safetyModule(id);
  for (const n of names) {
    if (n === 'LOCK_CODES') assert(Array.isArray(m.LOCK_CODES), `${id}: explorerSafety.js exports LOCK_CODES as an array (${ADR} § 1); got ${show(m.LOCK_CODES)}`);
    else assert(typeof m[n] === 'function', `${id}: explorerSafety.js exports no function ${n} (${PLAN})`);
  }
  return m;
}
function changeModule() {
  delete require.cache[require.resolve(CHANGE)];
  return require(CHANGE);
}
function change(id, name) {
  const m = changeModule();
  assert(typeof m[name] === 'function', `${id}: explorerChange.js exports no function ${name}`);
  return m[name];
}
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

// ── the words file, parsed at run time ─────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  assert(fs.existsSync(WORDS_MD), `${rel(WORDS_MD)} is missing; every expected string comes from it`);
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows (lines ${rows.get(cells[0]).line} and ${i + 1})`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function row(id) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  return r;
}
/** The quoted strings of one id's row, in one named column. */
function words(id, column = 'Exact text') {
  const r = row(id);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  const q = quoted(r.cells[column]);
  assert(q.length > 0, `the words file's row ${id} (line ${r.line}) holds no quoted string in its "${column}" column`);
  return q;
}
const ONE = (id) => words(id)[0];
/** How WORDS holds a row: its one string, or its strings as a list, in order (ADR § 7; the plan's FW1). */
const asHeld = (id) => { const w = words(id); return w.length === 1 ? w[0] : w; };
const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), t);

const NEW_IDS = ids(320, 341);
// Story 4 (ADR firmware-safety-switch/0004): FW1 holds WORDS to CH320 to CH358.
const FW1_IDS = ids(320, 358);
const RETIRED = ['CH71', 'CH120', 'CH135', 'CH162', 'CH242', 'CH251', 'CH253'];

/** The words module's WORDS with CH320 to CH341 laid over it from the words file, for the rule cases. */
function wordsIn() {
  const out = { ...wordsModule().WORDS };
  for (const id of NEW_IDS) out[id] = asHeld(id);
  return out;
}

/** A line as a string with its bold marks: a string as given, or runs [{ text, bold }] with ** round each bold run. */
function md(x) {
  if (typeof x === 'string') return x;
  if (Array.isArray(x)) return x.map((p) => (typeof p === 'string' ? p : p && p.bold ? `**${p.text}**` : String(p && p.text))).join('');
  return show(x);
}
/** A sentence's text, string or runs, with ** and ` marks taken out; '' for none. */
function flat(x) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x.replace(/\*\*/g, '').replace(/`/g, '');
  if (Array.isArray(x)) return x.map(flat).join('');
  if (typeof x === 'object') return flat(x.text !== undefined ? x.text : x.children !== undefined ? x.children : x.value);
  return String(x);
}
/**
 * The runs explorerChange.fillRuns gives for a template with no backtick and no mono slot, filled with values that hold
 * no marks: the filled text cut at each **, every other piece bold. FL11 checks this against fillRuns itself first.
 */
function runsOf(template, values) {
  const out = [];
  fill(template, values).split('**').forEach((piece, i) => { if (piece) out.push({ text: piece, bold: i % 2 === 1, mono: false }); });
  return out;
}

// ── the source scanner, for FW2 and FW3 ────────────────────────────────────────────────────────────────────────────

const STRIP = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g;
/**
 * The source with its comments blanked and its strings kept, in one pass left to right, so a quote inside a comment
 * or a comment mark inside a string is read as what it is (tapestry-explorer-lib L1's stripper, keeping strings).
 */
const withoutComments = (src) => src.replace(STRIP, (m) => (m[0] === '/' ? ' ' : m));
/** Which of the ids the source names outside a comment, as whole ids. */
const namesIn = (src, list) => { const code = withoutComments(src); return list.filter((id) => new RegExp(`\\b${id}\\b`).test(code)); };
/** Which of the pieces of text the source holds outside a comment, an escaped quote read as the quote. */
const piecesIn = (src, pieces) => { const code = withoutComments(src).replace(/\\(['"`])/g, '$1'); return pieces.filter((p) => code.includes(p)); };

const CODE_FILE = /\.(?:[cm]?jsx?|ts|tsx|css)$/;
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(f));
    else if (CODE_FILE.test(e.name)) out.push(f);
  }
  return out;
}
const explorerLibs = () => fs.readdirSync(LIB_DIR).filter((n) => /^explorer.*\.js$/.test(n)).map((n) => path.join(LIB_DIR, n));
const read = (f) => fs.readFileSync(f, 'utf8');

// ── the fixtures ───────────────────────────────────────────────────────────────────────────────────────────────────

/** The safety state, as the plan keys it: in and on unless the case says otherwise. */
const st = (o = {}) => ({ status: 'in', on: true, version: 1, change: null, failure: null, ...o });
const STATE_KEYS = ['status', 'on', 'version', 'change', 'failure'];
const stateOf = (s) => pick(s, STATE_KEYS);
/** One call's raw result, as the plan names it: { status, body, networkError }. */
const res = (status, body) => ({ status, body, networkError: null });
const NETWORK = { status: 0, body: null, networkError: 'Failed to fetch' };
const GATE_401 = res(401, { success: false, code: 'sign-in-required', error: 'Sign in first.' });
const GATE_403 = res(403, { success: false, code: 'not-allowed', error: 'Only the owner.' });
const ANSWER_ON = res(200, { success: true, on: true, source: 'owner' });
const ANSWER_OFF = res(200, { success: true, on: false, source: 'owner' });
const CONFIRMING = { to: false, phase: 'confirm' };
const SENDING_OFF = { to: false, phase: 'sending' };
const SENDING_ON = { to: true, phase: 'sending' };

// A concept's row, as tapestry-explorer-rename-delete-concept-lib RL2 gives it.
const conceptRow = (o = {}) => ({
  tapestryKey: 'tk-cat', name: 'cat', names: { singular: 'cat', plural: 'cats' }, own: true, hasSuperset: true,
  authorAs: 'assistant', firmware: false, nameKeyed: false, key: 'cat', slug: 'cat', keyFollowsName: false, slugFollowsName: false, ...o,
});

// dog with a required description, as tapestry-explorer-change-lib CL16 gives it.
const prop = (name, type, o = {}) => ({
  property: `tk-p-${name}`, name, path: o.path || [name], type, required: !!o.required, description: o.description || null, marked: null,
  enumerates: o.enumerates || null,
});
const DOG_PROPS = [prop('name', 'string'), prop('slug', 'string'), prop('description', 'string', { required: true }), prop('weight', 'number')];
const DOG_SCHEMA = {
  type: 'object',
  required: ['dog'],
  properties: {
    dog: {
      type: 'object',
      required: ['name', 'slug', 'weight', 'description'],
      properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' }, weight: { type: 'number' } },
    },
  },
};
const AUTHOR_AS = (as) => ({ as, pubkey: { assistant: '3c'.repeat(32), another: `9a410c3d${'0'.repeat(56)}` }[as] || null });

// describe-section's answer for Rover, as tapestry-explorer-edit-word-lib EL1 and EL2 give it, here one of firmware's.
const FIRMWARE_AUTHOR = 'dd'.repeat(32);
const sectionAnswer = (o = {}) => ({
  node: { tapestryKey: 'tk-rover', name: 'Rover', address: `39999:${FIRMWARE_AUTHOR}:rover`, author: FIRMWARE_AUTHOR, own: true, ...(o.node || {}) },
  concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' },
  keptIn: 'beside', whose: 'firmware', fields: 'yes', rename: 'yes', section: { name: 'Rover', slug: 'rover' },
  ...o,
});

// ── FL1: the module ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The source with comments and string literals blanked, so a word in a comment or a string cannot pass or fail FL1
 * (tapestry-explorer-lib L1's codeOnly).
 */
function codeOnly(src) {
  return src.replace(STRIP, (m) => (m[0] === '/' ? ' ' : m[0] + m[0]));
}

test('FL1: explorerSafety.js exists under src/lib, uses module.exports with no require and no import, and exports the twelve names', () => {
  const probe = codeOnly(['const a = "the instance\'s owner";', "const b = require('./x');", 'module.exports = { a, b };'].join(NL));
  assert(/\brequire\s*\(/.test(probe) && /\bmodule\.exports\b/.test(probe),
    `FL1: the suite's own stripper hides code after an apostrophe in a double-quoted string; it left ${show(probe)}`);
  assert(fs.existsSync(SAFETY), `FL1: src/lib/explorerSafety.js does not exist yet (${ADR} § 1)`);
  const code = codeOnly(read(SAFETY));
  const wrong = [];
  if (!/\bmodule\.exports\b/.test(code)) wrong.push('it does not use module.exports');
  if (/^\s*export\b/m.test(code)) wrong.push('it uses an ES export; it is plain CommonJS');
  if (/\brequire\s*\(/.test(code)) wrong.push('it holds a require()');
  if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('it holds an import');
  const m = safetyModule('FL1');
  for (const n of SAFETY_NAMES) {
    if (n === 'LOCK_CODES') { if (!Array.isArray(m[n])) wrong.push(`LOCK_CODES is ${show(m[n])}, not an array`); } else if (typeof m[n] !== 'function') wrong.push(`${n} is not an exported function`);
  }
  assert(wrong.length === 0, `FL1: src/lib/explorerSafety.js: ${wrong.join('; ')} (${ADR} § 1 and Implementation notes; ${PLAN}: ${SAFETY_NAMES.join(', ')})`);
});

// ── FL2 to FL6: the state ──────────────────────────────────────────────────────────────────────────────────────────

test('FL2: safetyStart() reads as on while reading, at version 0; locked is true while reading, for in and on, and after a failed read, and false only for in and off', () => {
  const { safetyStart, locked } = safety('FL2', 'safetyStart', 'locked');
  const wrong = [];
  const start = safetyStart();
  const want = { status: 'reading', on: true, version: 0, change: null, failure: null };
  if (!same(start, want)) wrong.push(`safetyStart() is ${show(start)}, want ${show(want)}`);
  const cases = [
    ['while reading (safetyStart())', safetyStart(), true],
    ['in and on', st({ on: true }), true],
    ['in and on, with the confirm open', st({ on: true, change: CONFIRMING }), true],
    ['after a failed read', st({ status: 'failed', on: true }), true],
    ['in and off', st({ on: false }), false],
    ['in and off, with the change to on still out: off until the server answers', st({ on: false, change: SENDING_ON }), false],
    ['reading, with on false: only in and off unlock', st({ status: 'reading', on: false }), true],
    ['failed, with on false: only in and off unlock', st({ status: 'failed', on: false }), true],
  ];
  for (const [what, s, w] of cases) {
    let got;
    try { got = locked(s); } catch (err) { got = `threw ${err.message}`; }
    if (got !== w) wrong.push(`locked, ${what}: ${w}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `FL2 (${ADR} § 1, safetyStart and locked; story AC-4): ${wrong.join('; ')}`);
});

test('FL3: safetyRead, as a sequence: off, the same again, on, a failed read from off, a read with no boolean on; a read leaves the change; 401 and 403 leave the state, and gateStatus gives their status', () => {
  const { safetyStart, safetyRead, gateStatus } = safety('FL3', 'safetyStart', 'safetyRead', 'gateStatus');
  const wrong = [];
  const step = (what, s, answer, want) => {
    const before = show(s);
    let got;
    try { got = safetyRead(s, answer); } catch (err) { wrong.push(`${what}: threw ${err.message}`); return s; }
    if (show(s) !== before) wrong.push(`${what}: safetyRead changed the state it was given; it gives a new one`);
    if (!same(pick(stateOf(got), Object.keys(want)), want)) wrong.push(`${what}: ${show(want)}; got ${show(stateOf(got))}`);
    return got;
  };
  const s1 = step('a 200 answering off, from reading', safetyStart(), ANSWER_OFF, { status: 'in', on: false, version: 1 });
  const s2 = step('the same answer again: locked did not change', s1, ANSWER_OFF, { status: 'in', on: false, version: 1 });
  const s3 = step('a 200 answering on, from off', s2, ANSWER_ON, { status: 'in', on: true, version: 2 });
  const s4 = step('a 200 with no boolean on, from on: failed, and still locked', s3, res(200, { success: true }), { status: 'failed', on: true, version: 2 });
  const s5 = step('a 200 answering off, after a failed read', s4, ANSWER_OFF, { status: 'in', on: false, version: 3 });
  step('a network failure from off: counted as on, so version rises', s5, NETWORK, { status: 'failed', on: true, version: 4 });
  step('a 200 whose on is the text "false", from off', s5, res(200, { success: true, on: 'false' }), { status: 'failed', on: true, version: 4 });
  step('a 500 from off', s5, res(500, { success: false, error: 'Firmware safety could not be read.' }), { status: 'failed', on: true, version: 4 });
  // A read never touches change (ADR § 1).
  step('a read answering on, with the confirm open', st({ on: true, version: 2, change: CONFIRMING }), ANSWER_ON, { status: 'in', on: true, version: 2, change: CONFIRMING });
  step('a failed read, with the change to on out', st({ on: false, version: 2, change: SENDING_ON }), NETWORK, { status: 'failed', on: true, version: 3, change: SENDING_ON });
  // A gate answer goes to onReadStatus; the state stays as it was.
  for (const [what, answer, status] of [['401', GATE_401, 401], ['403', GATE_403, 403]]) {
    let got;
    try { got = safetyRead(s5, answer); } catch (err) { got = `threw ${err.message}`; }
    if (!same(stateOf(got), stateOf(s5))) wrong.push(`a ${what} from off leaves the state as it was, ${show(stateOf(s5))}; got ${show(got)}`);
    const g = gateStatus(answer);
    if (g !== status) wrong.push(`gateStatus of a ${what}: ${status}; got ${show(g)}`);
  }
  for (const [what, answer] of [['a 200', ANSWER_ON], ['a network failure', NETWORK], ['a 500', res(500, null)], ['a 400', res(400, { success: false, code: 'bad-request' })]]) {
    const g = gateStatus(answer);
    if (g !== null) wrong.push(`gateStatus of ${what}: null; got ${show(g)}`);
  }
  assert(wrong.length === 0, `FL3 (${ADR} § 1, safetyRead; ${PLAN}, "Answers" and gateStatus): ${wrong.join('; ')}`);
});

test('FL4: changeAsked: on asked off opens the confirm, off asked on sends at once, each clearing the failure; nothing changes while reading, after a failed read, while a change is sending, or when to equals on', () => {
  const { safetyStart, changeAsked } = safety('FL4', 'safetyStart', 'changeAsked');
  const wrong = [];
  const ask = (what, s, to) => {
    const before = show(s);
    let got;
    try { got = changeAsked(s, to); } catch (err) { wrong.push(`${what}: threw ${err.message}`); return null; }
    if (show(s) !== before) wrong.push(`${what}: changeAsked changed the state it was given; it gives a new one`);
    return got;
  };
  const moved = [
    ['on, asked off: the confirm (AC-2)', st({ on: true, version: 2 }), false, { ...st({ on: true, version: 2 }), change: CONFIRMING }],
    ['off, asked on: sending, with no confirm (AC-3)', st({ on: false, version: 3 }), true, { ...st({ on: false, version: 3 }), change: SENDING_ON }],
    ['on with a failure shown, asked off: the failure goes', st({ on: true, failure: 'other' }), false, { ...st({ on: true }), change: CONFIRMING, failure: null }],
    ['off with a failure shown, asked on: the failure goes', st({ on: false, failure: 'unreached' }), true, { ...st({ on: false }), change: SENDING_ON, failure: null }],
  ];
  for (const [what, s, to, want] of moved) {
    const got = ask(what, s, to);
    if (got && !same(stateOf(got), want)) wrong.push(`${what}: ${show(want)}; got ${show(stateOf(got))}`);
  }
  const still = [
    ['while reading', safetyStart(), false],
    ['after a failed read', st({ status: 'failed', on: true }), false],
    ['while the change to off is sending', st({ on: true, change: SENDING_OFF }), false],
    ['while the change to on is sending', st({ on: false, change: SENDING_ON }), true],
    ['on, asked on', st({ on: true, failure: 'other' }), true],
    ['off, asked off', st({ on: false }), false],
  ];
  for (const [what, s, to] of still) {
    const got = ask(what, s, to);
    if (got && !same(stateOf(got), stateOf(s))) wrong.push(`${what}: nothing changes, ${show(stateOf(s))}; got ${show(stateOf(got))}`);
  }
  assert(wrong.length === 0, `FL4 (${ADR} § 1, changeAsked; ${PLAN}): ${wrong.join('; ')}`);
});

test('FL5: changeKept closes the confirm (change: null); changeSent turns the confirm into sending', () => {
  const { changeKept, changeSent } = safety('FL5', 'changeKept', 'changeSent');
  const wrong = [];
  const confirming = st({ on: true, version: 2, change: CONFIRMING });
  const before = show(confirming);
  const kept = changeKept(confirming);
  if (!same(stateOf(kept), { ...confirming, change: null })) wrong.push(`changeKept: ${show({ ...confirming, change: null })}; got ${show(stateOf(kept))}`);
  const sent = changeSent(confirming);
  if (!same(stateOf(sent), { ...confirming, change: SENDING_OFF })) wrong.push(`changeSent: ${show({ ...confirming, change: SENDING_OFF })}; got ${show(stateOf(sent))}`);
  if (show(confirming) !== before) wrong.push('changeKept or changeSent changed the state it was given; each gives a new one');
  assert(wrong.length === 0, `FL5 (${ADR} § 1, changeKept and changeSent; story AC-2): ${wrong.join('; ')}`);
});

test('FL6: changeDone: a 200 with a boolean on takes it, version rising only when locked changes; a refusal keeps on, closes the change and says why; with no readable answer the state is not known, so it counts as on until it is read; 401 and 403 give no failure', () => {
  const { changeDone } = safety('FL6', 'changeDone');
  const wrong = [];
  const done = (what, s, answer, want) => {
    const before = show(s);
    let got;
    try { got = changeDone(s, answer); } catch (err) { wrong.push(`${what}: threw ${err.message}`); return; }
    if (show(s) !== before) wrong.push(`${what}: changeDone changed the state it was given; it gives a new one`);
    if (!same(stateOf(got), want)) wrong.push(`${what}: ${show(want)}; got ${show(stateOf(got))}`);
  };
  const turningOff = st({ on: true, version: 3, change: SENDING_OFF });
  const turningOn = st({ on: false, version: 4, change: SENDING_ON });
  done('off answered off', turningOff, ANSWER_OFF, { status: 'in', on: false, version: 4, change: null, failure: null });
  done('on answered on', turningOn, ANSWER_ON, { status: 'in', on: true, version: 5, change: null, failure: null });
  done('off answered on (the graph kept it on): locked did not change', turningOff, ANSWER_ON, { status: 'in', on: true, version: 3, change: null, failure: null });
  const failed = (failure, s) => (failure === 'unreached'
    ? { status: 'failed', on: true, version: s.version + (s.on ? 0 : 1), change: null, failure }
    : { ...stateOf(s), change: null, failure });
  for (const [what, answer, failure] of [
    ['a network failure', NETWORK, 'unreached'],
    ['no status', { body: null }, 'unreached'],
    ['a 500 settings-unreadable', res(500, { success: false, code: 'settings-unreadable', error: 'x' }), 'settings'],
    ['a 400 bad-request', res(400, { success: false, code: 'bad-request', error: 'x' }), 'other'],
    ['a 502 with no code', res(502, null), 'unreached'],
    ['a 200 with no boolean on', res(200, { success: true }), 'unreached'],
    ['a 413 page that is no JSON', res(413, null), 'unreached'],
  ]) {
    done(`turning off, ${what}: on kept, the change closed, failure ${failure}`, turningOff, answer, failed(failure, turningOff));
  }
  done('turning on, a network failure: not known, so locked until read', turningOn, NETWORK, failed('unreached', turningOn));
  done('turning on, a 500 settings-unreadable: still off', turningOn, res(500, { success: false, code: 'settings-unreadable' }), failed('settings', turningOn));
  done('turning off, a 401: no failure, the change closed', turningOff, GATE_401, { ...stateOf(turningOff), change: null, failure: null });
  done('turning off, a 403: no failure, the change closed', turningOff, GATE_403, { ...stateOf(turningOff), change: null, failure: null });
  assert(wrong.length === 0, `FL6 (${ADR} § 1, changeDone; ${PLAN}, "Answers"; story AC-4): ${wrong.join('; ')}`);
});

// ── FL7 to FL10: what the menu group draws ─────────────────────────────────────────────────────────────────────────

const SWITCH_KEYS = ['name', 'checked', 'halves', 'pressed', 'disabled', 'label'];
const CONFIRM_KEYS = ['title', 'sentence', 'confirm', 'keep', 'sending'];
const PANEL_KEYS = ['title', 'sentence', 'tryAgain', 'reload'];

test('FL7: groupView for the owner: the head; reading draws no switch; a failed read draws CH329 with "Try again"; on and off draw the switch, its pressed half and CH321\'s form; no CH322', () => {
  const { safetyStart, groupView } = safety('FL7', 'safetyStart', 'groupView');
  const W = wordsIn();
  const [HEAD, ON, OFF] = words('CH320');
  const X33 = ONE('X33');
  const wrong = [];
  const view = (what, s) => { try { return groupView(s, 'owner', W); } catch (err) { wrong.push(`${what}: threw ${err.message}`); return null; } };
  const expect = (what, v, key, want) => { const got = key.includes('.') ? key.split('.').reduce((o, k) => (o == null ? o : o[k]), v) : v[key]; if (!same(got, want)) wrong.push(`${what}: ${key} ${show(want)}; got ${show(got)}`); };

  const reading = view('reading', safetyStart());
  if (reading) {
    expect('reading', reading, 'head', HEAD);
    expect('reading', reading, 'body', 'reading');
    for (const k of ['switch', 'line', 'unread', 'ownerOnly']) expect('reading', reading, k, null);
  }
  const unread = view('after a failed read', st({ status: 'failed', on: true }));
  if (unread) {
    expect('after a failed read', unread, 'head', HEAD);
    expect('after a failed read', unread, 'body', 'unread');
    if (!same(pick(unread.unread, PANEL_KEYS), { title: words('CH329')[0], sentence: words('CH329')[1], tryAgain: X33 })) {
      wrong.push(`after a failed read: unread ${show({ title: words('CH329')[0], sentence: words('CH329')[1], tryAgain: X33 })}; got ${show(unread.unread)}`);
    }
    for (const k of ['switch', 'line', 'ownerOnly']) expect('after a failed read', unread, k, null);
  }
  const on = view('on', st({ on: true }));
  if (on) {
    expect('on', on, 'head', HEAD);
    expect('on', on, 'body', 'switch');
    const want = { name: HEAD, checked: true, halves: [ON, OFF], pressed: ON, disabled: false, label: null };
    if (!same(pick(on.switch, SWITCH_KEYS), want)) wrong.push(`on: switch ${show(want)}; got ${show(on.switch)}`);
    expect('on', on, 'line', words('CH321')[0]);
    for (const k of ['unread', 'ownerOnly', 'confirm', 'failure']) expect('on', on, k, null);
  }
  const off = view('off', st({ on: false }));
  if (off) {
    expect('off', off, 'body', 'switch');
    const want = { name: HEAD, checked: false, halves: [ON, OFF], pressed: OFF, disabled: false, label: null };
    if (!same(pick(off.switch, SWITCH_KEYS), want)) wrong.push(`off: switch ${show(want)}; got ${show(off.switch)}`);
    expect('off', off, 'line', words('CH321')[1]);
    for (const k of ['unread', 'ownerOnly', 'confirm', 'failure']) expect('off', off, k, null);
  }
  assert(wrong.length === 0, `FL7 (${ADR} § 1, groupView; ${PLAN}; story AC-1, AC-13): ${wrong.join('; ')}`);
});

test('FL8: groupView with a change: the confirm with CH323 to CH326 while confirming; CH325\'s second form and a disabled switch while turning off; CH327 on a disabled switch, and no confirm, while turning on', () => {
  const { groupView } = safety('FL8', 'groupView');
  const W = wordsIn();
  const [C1, C2] = words('CH325');
  const wrong = [];
  const confirming = groupView(st({ on: true, change: CONFIRMING }), 'owner', W);
  const wantConfirm = { title: ONE('CH323'), sentence: ONE('CH324'), confirm: C1, keep: ONE('CH326'), sending: false };
  if (!same(pick(confirming.confirm, CONFIRM_KEYS), wantConfirm)) wrong.push(`confirming: confirm ${show(wantConfirm)}; got ${show(confirming.confirm)}`);
  if (!confirming.switch || confirming.switch.checked !== true) wrong.push(`confirming: the switch still reads checked, nothing sent yet; got ${show(confirming.switch)}`);
  if (confirming.line !== words('CH321')[0]) wrong.push(`confirming: CH321's form for on stays under the confirm; got ${show(confirming.line)}`);

  const sendingOff = groupView(st({ on: true, change: SENDING_OFF }), 'owner', W);
  const wantSending = { ...wantConfirm, confirm: C2, sending: true };
  if (!same(pick(sendingOff.confirm, CONFIRM_KEYS), wantSending)) wrong.push(`turning off: confirm ${show(wantSending)}; got ${show(sendingOff.confirm)}`);
  if (!sendingOff.switch || sendingOff.switch.disabled !== true || sendingOff.switch.checked !== true) wrong.push(`turning off: the switch disabled and still checked; got ${show(sendingOff.switch)}`);

  const sendingOn = groupView(st({ on: false, change: SENDING_ON }), 'owner', W);
  if (sendingOn.confirm !== null) wrong.push(`turning on: no confirm (AC-3); got ${show(sendingOn.confirm)}`);
  if (!sendingOn.switch || sendingOn.switch.label !== ONE('CH327') || sendingOn.switch.disabled !== true || sendingOn.switch.checked !== false) {
    wrong.push(`turning on: the switch's label ${show(ONE('CH327'))}, disabled, still unchecked; got ${show(sendingOn.switch)}`);
  }
  assert(wrong.length === 0, `FL8 (${ADR} § 1, groupView; story AC-2, AC-3, AC-4): ${wrong.join('; ')}`);
});

test('FL9: groupView with a failure: CH328\'s title and its sentence for the failure, {state} as the graph holds it; "Try again" for settings, none for any other refusal; for unreached CH508 with "Reload", and no switch and no line', () => {
  const { groupView } = safety('FL9', 'groupView');
  const W = wordsIn();
  const [TITLE, UNREACHED, SETTINGS, OTHER] = words('CH328');
  const UNREACHED_TITLE = ONE('CH508');
  const RELOAD = ONE('CH507');
  const states = words('CH328', 'Fill slots');
  assert(states.length === 2, `FL9: the words file's CH328 names {state}'s two values in its "Fill slots" cell; it quotes ${show(states)}`);
  const [S_ON, S_OFF] = states;
  const X33 = ONE('X33');
  const wrong = [];
  const cases = [
    ['unreached', st({ status: 'failed', on: true, failure: 'unreached' }), { title: UNREACHED_TITLE, sentence: UNREACHED, tryAgain: null, reload: RELOAD }],
    ['settings, off', st({ on: false, failure: 'settings' }), { title: TITLE, sentence: fill(SETTINGS, { state: S_OFF }), tryAgain: X33, reload: null }],
    ['other, on', st({ on: true, failure: 'other' }), { title: TITLE, sentence: fill(OTHER, { state: S_ON }), tryAgain: null, reload: null }],
    ['other, off', st({ on: false, failure: 'other' }), { title: TITLE, sentence: fill(OTHER, { state: S_OFF }), tryAgain: null, reload: null }],
  ];
  for (const [what, s, want] of cases) {
    const v = groupView(s, 'owner', W);
    if (!same(pick(v.failure, PANEL_KEYS), want)) wrong.push(`${what}: failure ${show(want)}; got ${show(v.failure)}`);
    if (s.failure === 'unreached') {
      if (v.switch || v.line || v.unread || v.confirm) wrong.push(`${what}: the panel alone, since nobody has read whether safety is on; got ${show(v)}`);
    } else if (v.body !== 'switch' || !v.switch || v.switch.checked !== s.on) wrong.push(`${what}: the switch still stands, reading what the graph holds; got body ${show(v.body)}, switch ${show(v.switch)}`);
  }
  const none = groupView(st({ on: true }), 'owner', W);
  if (none.failure !== null) wrong.push(`no failure: failure null; got ${show(none.failure)}`);
  assert(wrong.length === 0, `FL9 (${ADR} § 1, groupView; story AC-4): ${wrong.join('; ')}`);
});

test('FL9b: after a change with no readable answer, a read that answers gives the switch back and drops the failure; a read that fails keeps it; a refusal\'s failure stays through a read', () => {
  const { safetyRead } = safety('FL9b', 'safetyRead');
  const lost = st({ status: 'failed', on: true, version: 4, failure: 'unreached' });
  const wrong = [];
  const read = (what, s, answer, want) => { const got = stateOf(safetyRead(s, answer)); if (!same(got, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`); };
  read('read off', lost, res(200, { success: true, on: false }), { status: 'in', on: false, version: 5, change: null, failure: null });
  read('read on', lost, res(200, { success: true, on: true }), { status: 'in', on: true, version: 4, change: null, failure: null });
  read('the read fails', lost, NETWORK, { status: 'failed', on: true, version: 4, change: null, failure: 'unreached' });
  read('a refusal, then a read', st({ on: true, failure: 'other' }), res(200, { success: true, on: true }), stateOf(st({ on: true, failure: 'other' })));
  assert(wrong.length === 0, `FL9b (${ADR} Amendment 3): ${wrong.join('; ')}`);
});

test('FL10: groupView for an admin: the switch disabled, CH322 under CH321, and no confirm even with a change set', () => {
  const { groupView } = safety('FL10', 'groupView');
  const W = wordsIn();
  const wrong = [];
  for (const [what, s, line] of [['on', st({ on: true }), words('CH321')[0]], ['off', st({ on: false }), words('CH321')[1]]]) {
    const v = groupView(s, 'admin', W);
    if (!v.switch || v.switch.disabled !== true || v.switch.checked !== s.on) wrong.push(`${what}: the switch disabled, reading ${s.on ? 'checked' : 'unchecked'}; got ${show(v.switch)}`);
    if (v.ownerOnly !== ONE('CH322')) wrong.push(`${what}: ownerOnly ${show(ONE('CH322'))}; got ${show(v.ownerOnly)}`);
    if (v.line !== line) wrong.push(`${what}: line ${show(line)}; got ${show(v.line)}`);
  }
  for (const [what, change] of [['a confirm set', CONFIRMING], ['a change to off sending', SENDING_OFF]]) {
    const v = groupView(st({ on: true, change }), 'admin', W);
    if (v.confirm !== null) wrong.push(`${what}: no confirm for an admin; got ${show(v.confirm)}`);
  }
  assert(wrong.length === 0, `FL10 (${ADR} § 1, groupView; ${PLAN}; story AC-1): ${wrong.join('; ')}`);
});

// ── FL11 and FL12: the lock line ───────────────────────────────────────────────────────────────────────────────────

test('FL11: LOCK_CODES holds exactly the four codes; lockSentence gives CH333, CH334 in a move, CH336 in a take-out, and CH339\'s two forms as runs, the concept bold; null for any other code', () => {
  // The suite's runs, checked against fillRuns first: lockSentence gives runs "in explorerChange's fillRuns form".
  const fillRuns = change('FL11', 'fillRuns');
  const probeValues = { name: 'Rover', concept: 'dog' };
  const probe = ONE('CH336');
  assert(same(fillRuns(probe, probeValues), runsOf(probe, probeValues)),
    `FL11: the suite's runsOf disagrees with explorerChange.fillRuns on CH336: ${show(runsOf(probe, probeValues))} against ${show(fillRuns(probe, probeValues))}`);

  const { LOCK_CODES, lockSentence } = safety('FL11', 'LOCK_CODES', 'lockSentence');
  const W = wordsIn();
  const wrong = [];
  const four = ['firmware-concept', 'firmware-link', 'firmware-membership', 'firmware-node'];
  if (!same([...LOCK_CODES].sort(), four)) wrong.push(`LOCK_CODES holds ${show(four)}; got ${show(LOCK_CODES)}`);
  const name = 'is a superset of';
  const cases = [
    ['firmware-link', null, { name, parent: 'class relationship types' }, runsOf(ONE('CH333'), { name, parent: 'class relationship types' })],
    ['firmware-membership', 'move', { name, set: 'core relationship types' }, runsOf(ONE('CH334'), { name, set: 'core relationship types' })],
    ['firmware-membership', 'take-out', { name, concept: 'relationship type' }, runsOf(ONE('CH336'), { name, concept: 'relationship type' })],
    ['firmware-node', null, { name }, runsOf(words('CH339')[0], { name })],
    ['firmware-concept', null, { concept: 'relationship type' }, runsOf(words('CH339')[1], { concept: 'relationship type' })],
  ];
  for (const [code, place, fills, want] of cases) {
    let got;
    try { got = lockSentence(code, place, fills, W); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${code}${place ? ` in a ${place}` : ''}: ${show(want)}; got ${show(got)}`);
  }
  if (!cases[2][3].some((r) => r.bold && r.text === 'relationship type')) wrong.push('the words file\'s CH336 no longer holds {concept} in bold');
  for (const code of ['not-own-node', 'load-bearing', null]) {
    let got;
    try { got = lockSentence(code, null, { name }, W); } catch (err) { got = `threw ${err.message}`; }
    if (got !== null) wrong.push(`${show(code)}: null; got ${show(got)}`);
  }
  assert(wrong.length === 0, `FL11 (${ADR} § 1, LOCK_CODES and lockSentence's table; ${PLAN}; story AC-9, AC-12): ${wrong.join('; ')}`);
});

test('FL12: lockFollow gives CH340 when the page read safety off, then CH330 as a control for the owner, or CH331 as text for an admin', () => {
  const { lockFollow } = safety('FL12', 'lockFollow');
  const W = wordsIn();
  const wrong = [];
  const cases = [
    ['the owner, sent while the page read safety off', { role: 'owner', sentOff: true }, [{ text: ONE('CH340') }, { control: ONE('CH330') }]],
    ['the owner, on a page (sentOff false)', { role: 'owner', sentOff: false }, [{ control: ONE('CH330') }]],
    ['an admin, sent while the page read safety off', { role: 'admin', sentOff: true }, [{ text: ONE('CH340') }, { text: ONE('CH331') }]],
    ['an admin, on a page (sentOff false)', { role: 'admin', sentOff: false }, [{ text: ONE('CH331') }]],
  ];
  for (const [what, args, want] of cases) {
    let got;
    try { got = lockFollow(args, W); } catch (err) { got = `threw ${err.message}`; }
    if (!same(got, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `FL12 (${ADR} § 1, lockFollow; ${PLAN}; story AC-9, AC-12): ${wrong.join('; ')}`);
});

// ── FB1 to FB6: the change helpers follow `locked` ─────────────────────────────────────────────────────────────────

test('FB1: conceptControls(role, row, locked): a firmware row of the assistant\'s key, unlocked, gets rename and delete; two arguments or locked true give neither; nameKeyed still gives neither; an own row is unchanged by locked', () => {
  const conceptControls = change('FB1', 'conceptControls');
  const BOTH = { rename: true, delete: true };
  const NONE = { rename: false, delete: false };
  const DELETE = { rename: false, delete: true };
  const cases = [
    ['the owner, a firmware row of the assistant\'s key, unlocked', 'owner', conceptRow({ firmware: true }), [false], BOTH],
    ['an admin, a firmware row of the assistant\'s key, unlocked', 'admin', conceptRow({ firmware: true }), [false], BOTH],
    ['the owner, a firmware row, two arguments (today\'s call, locked by default)', 'owner', conceptRow({ firmware: true }), [], NONE],
    ['the owner, a firmware row, locked true', 'owner', conceptRow({ firmware: true }), [true], NONE],
    ['the owner, a firmware row the server finds by its name, unlocked (not a firmware lock)', 'owner', conceptRow({ firmware: true, nameKeyed: true }), [false], NONE],
    ['a signed-in reader who may not write, a firmware row, unlocked', 'signed-in', conceptRow({ firmware: true }), [false], NONE],
    ['the owner, an own row, locked', 'owner', conceptRow(), [true], BOTH],
    ['the owner, an own row, unlocked', 'owner', conceptRow(), [false], BOTH],
    ['the owner, an own row of the owner\'s key, locked', 'owner', conceptRow({ authorAs: 'owner' }), [true], DELETE],
    ['the owner, an own row of the owner\'s key, unlocked', 'owner', conceptRow({ authorAs: 'owner' }), [false], DELETE],
  ];
  const wrong = [];
  for (const [what, role, r, rest, want] of cases) {
    const got = conceptControls(role, r, ...rest);
    const two = got && { rename: got.rename === true, delete: got.delete === true };
    if (!two || !same(two, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `FB1 (${ADR} § 3, conceptControls(role, row, locked = true); story AC-6): ${wrong.join('; ')}`);
});

test('FB2: propertiesWriter: a firmware concept, unlocked, gives a writer \'controls\'; with no locked it is \'firmware\'', () => {
  const pw = change('FB2', 'propertiesWriter');
  const cases = [
    [{ role: 'owner', authorAs: 'assistant', firmware: true, locked: false }, 'controls', 'the owner, firmware, unlocked'],
    [{ role: 'admin', authorAs: 'assistant', firmware: true, locked: false }, 'controls', 'an admin, firmware, unlocked'],
    [{ role: 'owner', authorAs: 'assistant', firmware: true }, 'firmware', 'the owner, firmware, no locked (today\'s call)'],
    [{ role: 'owner', authorAs: 'assistant', firmware: true, locked: true }, 'firmware', 'the owner, firmware, locked'],
    [{ role: 'owner', authorAs: 'another', firmware: true, locked: false }, 'not-own', 'another author before firmware, unlocked'],
    [{ role: 'visitor', authorAs: 'assistant', firmware: true, locked: false }, 'none', 'a reader who may not write, unlocked'],
    [{ role: 'owner', authorAs: 'assistant', firmware: false, locked: true }, 'controls', 'an own concept, locked'],
  ];
  const wrong = cases.map(([input, want, what]) => { const got = pw(input); return got === want ? null : `${what}: ${want}; got ${show(got)}`; }).filter(Boolean);
  assert(wrong.length === 0, `FB2 (${ADR} § 3, propertiesWriter({ role, authorAs, firmware, locked = true }); story AC-6): ${wrong.join('; ')}`);
});

test('FB3: descriptionOffer: a firmware concept, unlocked, gives the offer; with no locked it gives show \'firmware\'', () => {
  const m = changeModule();
  assert(typeof m.descriptionOffer === 'function' && typeof m.formFields === 'function', 'FB3: explorerChange.js exports descriptionOffer and formFields');
  const entries = m.formFields(DOG_PROPS, DOG_SCHEMA, 'dog');
  assert(entries.some((e) => e.field === 'description' && e.required), `FB3: the fixture's description entry is required; got ${show(entries)}`);
  const facts = (o = {}) => ({ entries, properties: DOG_PROPS, firmware: false, author: AUTHOR_AS('assistant'), gone: false, ...o });
  const cases = [
    ['firmware, unlocked', { firmware: true, locked: false }, 'offer'],
    ['firmware, no locked (today\'s call)', { firmware: true }, 'firmware'],
    ['firmware, locked', { firmware: true, locked: true }, 'firmware'],
    ['firmware, unlocked, another author: the author first', { firmware: true, locked: false, author: AUTHOR_AS('another') }, 'not-own'],
    ['firmware, unlocked, gone: gone first', { firmware: true, locked: false, gone: true }, 'alone'],
  ];
  const wrong = [];
  for (const [what, o, want] of cases) {
    let got;
    try { const r = m.descriptionOffer(facts(o)); got = r && r.show; } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`${what}: show ${show(want)}; got ${show(got)}`);
  }
  const offer = m.descriptionOffer(facts({ firmware: true, locked: false }));
  if (!offer || offer.property !== 'tk-p-description') wrong.push(`firmware, unlocked: the offer carries the description property's tapestryKey; got ${show(offer)}`);
  assert(wrong.length === 0, `FB3 (${ADR} § 3, descriptionOffer({ …, firmware, locked = true }); story AC-6): ${wrong.join('; ')}`);
});

test('FB4: sectionEdit(answer, WORDS, locked): firmware\'s element, unlocked, has no CH252; with no locked, CH252; a rename that is not yes puts CH338 under the name; fields firmware-node gives CH337', () => {
  const sectionEdit = change('FB4', 'sectionEdit');
  const W = wordsIn();
  const wrong = [];
  const at = (what, run) => { try { return run(); } catch (err) { wrong.push(`${what}: threw ${err.message}`); return null; } };

  const unlocked = at('unlocked', () => sectionEdit(sectionAnswer(), W, false));
  if (unlocked) {
    if (unlocked.control !== true || !unlocked.form) wrong.push(`unlocked, fields yes: a control and its form; got ${show(unlocked)}`);
    else {
      if (flat(unlocked.form.sentence) !== '') wrong.push(`whose firmware, unlocked: no CH252 under the title (decision 55); got ${show(flat(unlocked.form.sentence))}`);
      if (unlocked.form.renamable !== true || flat(unlocked.form.nameLine) !== '') wrong.push(`unlocked, rename yes: the name an input, no line under it; got ${show(unlocked.form)}`);
    }
  }
  const CH252 = fill(ONE('CH252'), { name: 'Rover' });
  for (const [what, rest] of [['no locked (today\'s call)', []], ['locked true', [true]]]) {
    const got = at(what, () => sectionEdit(sectionAnswer(), W, ...rest));
    if (got && (!got.form || flat(got.form.sentence) !== CH252)) wrong.push(`whose firmware, ${what}: CH252 under the title, ${show(CH252)}; got ${show(got && got.form)}`);
  }
  const CH338 = fill(ONE('CH338'), { name: 'Rover' });
  for (const [what, rest] of [['no locked', []], ['unlocked: the line follows the server', [false]]]) {
    const got = at(what, () => sectionEdit(sectionAnswer({ rename: 'firmware-node' }), W, ...rest));
    if (got && (!got.form || got.form.renamable !== false || flat(got.form.nameLine) !== CH338)) wrong.push(`rename firmware-node, ${what}: the name plain, CH338 under it, ${show(CH338)}; got ${show(got && got.form && flat(got.form.nameLine))}`);
  }
  const CH337 = fill(ONE('CH337'), { name: 'Rover', 'concept key': 'dog' });
  for (const [what, rest] of [['no locked', []], ['unlocked: the line follows the server', [false]]]) {
    const got = at(what, () => sectionEdit(sectionAnswer({ fields: 'firmware-node', section: null }), W, ...rest));
    if (got && (got.control !== false || flat(got.why) !== CH337)) wrong.push(`fields firmware-node, ${what}: no control, why CH337, ${show(CH337)}; got ${show(got && flat(got.why))}`);
  }
  assert(wrong.length === 0, `FB4 (${ADR} § 3, sectionEdit(answer, WORDS, locked = true); story AC-6, AC-9): ${wrong.join('; ')}`);
});

test('FB7: installed-firmware record gives its own refusal sentence and offers no safety switch (safety on and off), while another firmware node still gets CH337 and the switch link', () => {
  const { LOCK_CODES, lockSentence, sectionOffersSwitch } = safety('FB7', 'LOCK_CODES', 'lockSentence', 'sectionOffersSwitch');
  const sectionEdit = change('FB7', 'sectionEdit');
  const W = wordsIn();
  const RECORD_WHY = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';
  const wrong = [];

  if (LOCK_CODES.includes('firmware-record')) wrong.push('LOCK_CODES must not include firmware-record');
  if (lockSentence('firmware-record', null, { name: 'installed firmware' }, W) !== null) {
    wrong.push('lockSentence must return null for firmware-record');
  }

  const onRecord = sectionAnswer({
    node: { tapestryKey: 'tk-rec', name: 'installed firmware', address: `39999:${FIRMWARE_AUTHOR}:ordinary-looking`, author: FIRMWARE_AUTHOR, own: true },
    installedRecord: true, fields: 'firmware-node', rename: 'firmware-node', section: null,
  });
  const offRecord = sectionAnswer({
    node: { tapestryKey: 'tk-rec', name: 'installed firmware', address: `39999:${FIRMWARE_AUTHOR}:ordinary-looking`, author: FIRMWARE_AUTHOR, own: true },
    installedRecord: true, fields: 'firmware-record', rename: 'firmware-record', section: null,
  });
  const offRecordCodeOnly = sectionAnswer({
    node: { tapestryKey: 'tk-rec', name: 'installed firmware', address: `39999:${FIRMWARE_AUTHOR}:ordinary-looking`, author: FIRMWARE_AUTHOR, own: true },
    fields: 'firmware-record', rename: 'firmware-record', section: null,
  });
  for (const [label, ans, locked] of [
    ['record with safety on', onRecord, true],
    ['record with safety off', offRecord, false],
    ['record with safety off (code only)', offRecordCodeOnly, false],
  ]) {
    const ed = sectionEdit(ans, W, locked);
    if (!ed || ed.control !== false || flat(ed.why) !== RECORD_WHY) {
      wrong.push(`${label}: want control=false and installed-record sentence; got ${show(ed)}`);
    }
    if (sectionOffersSwitch(ans) !== false) {
      wrong.push(`${label}: sectionOffersSwitch must be false; got ${show(sectionOffersSwitch(ans))}`);
    }
  }

  // Ordinary firmware node (even if its address ends :installed-firmware, Explorer never inspects addresses) still gets CH337 + switch link.
  const otherFw = sectionAnswer({
    node: { tapestryKey: 'tk-fw', name: 'Rover', address: `39999:${FIRMWARE_AUTHOR}:installed-firmware`, author: FIRMWARE_AUTHOR, own: true },
    installedRecord: false, fields: 'firmware-node', rename: 'firmware-node', section: null,
  });
  const fwEd = sectionEdit(otherFw, W, true);
  const CH337 = fill(ONE('CH337'), { name: 'Rover', 'concept key': 'dog' });
  if (!fwEd || fwEd.control !== false || flat(fwEd.why) !== CH337) {
    wrong.push(`other firmware node: want CH337 (${show(CH337)}); got ${show(fwEd)}`);
  }
  if (sectionOffersSwitch(otherFw) !== true) {
    wrong.push(`other firmware node: sectionOffersSwitch must be true; got ${show(sectionOffersSwitch(otherFw))}`);
  }
  assert(wrong.length === 0, `FB7: ${wrong.join('; ')}`);
});

/** PLACE_WORDS: the export when there is one, else the object literal read from explorerChange.js's source. */
function placeWords(id) {
  const m = changeModule();
  if (m.PLACE_WORDS && typeof m.PLACE_WORDS === 'object') return m.PLACE_WORDS;
  const src = read(CHANGE);
  const at = src.indexOf('const PLACE_WORDS = {');
  assert(at !== -1, `${id}: src/lib/explorerChange.js holds no "const PLACE_WORDS = {" and exports no PLACE_WORDS (${ADR} § 7 and Implementation notes)`);
  const from = src.indexOf('{', at);
  const to = src.indexOf(`${NL}};`, from);
  assert(to !== -1, `${id}: PLACE_WORDS in src/lib/explorerChange.js does not close with a line "};"`);
  return vm.runInNewContext(`(${src.slice(from, to + 2)})`);
}

test('FB5: moveSentence for firmware-membership gives CH334; takeOutRefusal for it gives CH336; PLACE_WORDS holds CH336 as the words file does, and no CH242', () => {
  const m = changeModule();
  assert(typeof m.moveSentence === 'function' && typeof m.takeOutRefusal === 'function' && typeof m.answerOf === 'function', 'FB5: explorerChange.js exports moveSentence, takeOutRefusal and answerOf');
  const W = wordsIn();
  const wrong = [];
  const move = m.moveSentence({ kind: 'refused', code: 'firmware-membership' }, { name: 'Rover', set: 'show dogs' }, W);
  const want334 = fill(ONE('CH334'), { name: 'Rover', set: 'show dogs' });
  if (md(move) !== want334) wrong.push(`moveSentence, firmware-membership: CH334, ${show(want334)}; got ${show(move)}`);
  const panel = m.takeOutRefusal(m.answerOf(409, { success: false, code: 'firmware-membership', input: 'node', error: 'x' }), { name: 'Rover', concept: 'dog', conceptKey: 'tk-dog' });
  const want336 = fill(ONE('CH336'), { name: 'Rover', concept: 'dog' });
  if (!panel || md(panel.sentence) !== want336) wrong.push(`takeOutRefusal, firmware-membership: CH336, ${show(want336)}; got ${show(panel && panel.sentence)}`);
  else if (panel.hide !== true || !Array.isArray(panel.ways) || panel.ways.length !== 0) wrong.push(`takeOutRefusal, firmware-membership: the line hides its control, with no way on, as before; got ${show(panel)}`);
  const PW = placeWords('FB5');
  if (PW.CH336 !== ONE('CH336')) wrong.push(`PLACE_WORDS.CH336 is ${show(PW.CH336)}, want the words file's ${show(ONE('CH336'))} (line ${row('CH336').line})`);
  if ('CH242' in PW) wrong.push('PLACE_WORDS holds CH242, which retires');
  assert(wrong.length === 0, `FB5 (${ADR} § 5's table and § 7; story AC-9): ${wrong.join('; ')}`);
});

test('FB6: deleteShown is false for a load-bearing refusal (story 4: the check accepts), false for firmware-node, not-own-node and a refusal with no code, and still true for would-delete and blocked', () => {
  const deleteShown = change('FB6', 'deleteShown');
  const cases = [
    [{ kind: 'refused', code: 'load-bearing' }, false, 'a load-bearing refusal (story 4 re-aims story 3\'s AC-8: the check sends acceptBreaking, so a load-bearing delete arrives as a would-delete)'],
    [{ kind: 'refused', code: 'firmware-node' }, false, 'firmware-node'],
    [{ kind: 'refused', code: 'not-own-node' }, false, 'not-own-node'],
    [{ kind: 'refused' }, false, 'a refusal with no code'],
    [{ kind: 'refused', code: null }, false, 'a refusal whose code is null'],
    [{ kind: 'done', data: { outcome: 'would-delete' } }, true, 'would-delete'],
    [{ kind: 'done', data: { outcome: 'blocked' } }, true, 'blocked'],
  ];
  const wrong = cases.map(([a, want, what]) => { const got = deleteShown(a); return got === want ? null : `${what}: ${want}; got ${show(got)}`; }).filter(Boolean);
  assert(wrong.length === 0, `FB6 (ADR firmware-safety-switch/0004 § 1a, "deleteShown's load-bearing branch goes", re-aiming ${ADR} § 4; RL13 is its pair): ${wrong.join('; ')}`);
});

// ── FW1 to FW3: the words ──────────────────────────────────────────────────────────────────────────────────────────

test('FW1: WORDS holds CH320 to CH358, each equal to the words file\'s row (several strings as a list, in order)', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  const missing = FW1_IDS.filter((id) => !(id in WORDS));
  if (missing.length) wrong.push(`WORDS has no ${missing.join(', ')}`);
  for (const id of FW1_IDS) {
    if (!(id in WORDS)) continue;
    const want = asHeld(id);
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${row(id).line})`);
  }
  assert(wrong.length === 0, `FW1 (${ADR} § 7, and ADR firmware-safety-switch/0004's words CH342 to CH358; story AC-13): ${wrong.join('; ')}`);
});

test('FW2: the words file marks CH71, CH120, CH135, CH162, CH242, CH251 and CH253 retired; WORDS holds none of them; no explorer file names one outside a comment', () => {
  const wrong = [];
  const notRetired = RETIRED.filter((id) => !/^retired\b/.test(row(id).cells['Where it stands'] || ''));
  if (notRetired.length) {
    wrong.push(`the words file's rows ${notRetired.map((id) => `${id} (line ${row(id).line})`).join(', ')} do not read "retired" at the start of their "Where it stands" cell`);
  }
  const { WORDS } = wordsModule();
  const held = RETIRED.filter((id) => id in WORDS);
  if (held.length) wrong.push(`WORDS holds ${held.join(', ')}`);
  const files = [...walk(EXPLORER_UI), ...explorerLibs()];
  assert(files.some((f) => rel(f) === 'src/lib/explorerChange.js') && files.some((f) => rel(f).startsWith('ui/src/pages/explorer/')), `FW2: the scan found ${files.length} files, missing explorerChange.js or the explorer pages`);
  for (const f of files) {
    const found = namesIn(read(f), RETIRED);
    if (found.length) wrong.push(`${rel(f)} names ${found.join(', ')}`);
  }
  assert(wrong.length === 0, `FW2 (${ADR} § 7, "The seven old sentences retire"; story AC-9): ${wrong.join('; ')}`);
});

test('FW3: the switch\'s words are named only in explorerSafety.js, explorerWords.js and FirmwareSafetyGroup.jsx, the lock line\'s also in LockLine.jsx; no other file holds their text', () => {
  const SAFETY_REL = 'src/lib/explorerSafety.js';
  const WORDS_REL = 'src/lib/explorerWords.js';
  const GROUP = 'ui/src/pages/explorer/FirmwareSafetyGroup.jsx';
  const LOCK_LINE = 'ui/src/pages/explorer/LockLine.jsx';
  const SWITCH_IDS = ids(321, 329);
  const FOLLOW_IDS = ['CH330', 'CH331', 'CH340'];
  const allowed = {};
  for (const id of SWITCH_IDS) allowed[id] = [SAFETY_REL, WORDS_REL, GROUP];
  for (const id of FOLLOW_IDS) allowed[id] = [SAFETY_REL, WORDS_REL, GROUP, LOCK_LINE];
  // Each string's pieces between its {slots}, kept when long enough to stand for the string alone.
  const pieces = [...SWITCH_IDS, 'CH330', 'CH331', 'CH340'].flatMap((id) => words(id).flatMap((w) => w.split(/\{[^}]*\}/).map((p) => p.trim()).filter((p) => p.length >= 12)));

  // The scanner can catch a breach: a name in code and a string, never in a comment, and a word typed as text.
  const probe = ['const a = "the instance\'s owner"; // CH322 in a comment', '/* CH323 */ const b = WORDS.CH321;', `const c = 'it reads CH324'; const d = <p>${ONE('CH326')}</p>;`].join(NL);
  const probeNames = namesIn(probe, SWITCH_IDS);
  assert(same(probeNames, ['CH321', 'CH324']), `FW3: the suite's scanner should find CH321 and CH324 in its probe, and not the commented CH322 and CH323; it found ${show(probeNames)}`);
  assert(piecesIn(probe, pieces).includes(ONE('CH326')), `FW3: the suite's scanner should find CH326's words typed in its probe; it found ${show(piecesIn(probe, pieces))}`);

  const sources = [...walk(SRC_DIR), ...walk(UI_SRC)];
  assert(sources.length > 100 && sources.some((f) => rel(f) === WORDS_REL), `FW3: the scan of src/ and ui/src/ found ${sources.length} files, without ${WORDS_REL}`);
  const wrong = [];
  for (const f of sources) {
    const r = rel(f);
    const src = read(f);
    const out = namesIn(src, [...SWITCH_IDS, ...FOLLOW_IDS]).filter((id) => !allowed[id].includes(r));
    if (out.length) wrong.push(`${r} names ${out.join(', ')}`);
    const draws = r.startsWith('ui/src/') || (r.startsWith('src/lib/explorer') && r !== WORDS_REL);
    if (draws) {
      const typed = piecesIn(src, pieces);
      if (typed.length) wrong.push(`${r} holds the words ${typed.map((p) => show(p)).join(', ')} as its own text; they come from WORDS`);
    }
  }
  assert(wrong.length === 0, `FW3 (${ADR} § 1, "The component holds no word of its own", and § 6; story AC-10, AC-13): ${wrong.join('; ')}`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}firmware-safety-switch #3: the safety module, the change helpers' locked input, and the words${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
